//! Géométrie d'un élément (OG40, candidat C de l'audit du 2026-11-21) : un seul aiguillage par type d'élément
//! (`read_form`), d'où se lisent sa boîte locale et son contour local ; boîte et contour monde d'un contour local ;
//! union de boîtes. Lu par la collision et les bornes (`query.rs`), la boîte d'accroche des liaisons (`linear.rs`), les
//! murs du pot (`zone.rs`) et le bord du pot (`fill.rs`) : chacun garde sa règle propre (HC8-1 : image et texte ferment
//! par leur boîte ; HG6 : accroche d'une forme sans l'épaisseur du trait), seule la lecture est commune.

use std::rc::Rc;

use yrs::{Map, MapRef, ReadTxn};

use crate::commands::{read_shape, read_stroke, read_text, ShapeFields};
use crate::document::Document;
use crate::element::{
    apply_transform, constant_ink, out_string, out_transform, read_image, unknown_view,
    StrokeStyle, Transform, FRAME_KIND,
};
use crate::fill_element::{read_fill, FillFields, FILL_KIND};
use crate::ink::hit::dist_to_edges;
use crate::ink::points::InkPoint;
use crate::media::{read_media, MEDIA_KIND};
use crate::model3d::{read_model3d, MODEL3D_KIND};
use crate::shape::{box_polygon, shape_polygon};
use crate::table::{self, TABLE_KIND};

#[derive(Debug, Clone, Copy, PartialEq, serde::Serialize, serde::Deserialize)]
pub struct Bounds {
    pub x0: f64,
    pub y0: f64,
    pub x1: f64,
    pub y1: f64,
}

impl Bounds {
    pub(crate) fn union(self, o: Bounds) -> Bounds {
        Bounds {
            x0: self.x0.min(o.x0),
            y0: self.y0.min(o.y0),
            x1: self.x1.max(o.x1),
            y1: self.y1.max(o.y1),
        }
    }

    pub(crate) fn contains(&self, o: &Bounds) -> bool {
        o.x0 >= self.x0 && o.y0 >= self.y0 && o.x1 <= self.x1 && o.y1 <= self.y1
    }

    /// Boîte des points, `None` sans point.
    pub(crate) fn of_points(points: impl IntoIterator<Item = (f64, f64)>) -> Option<Bounds> {
        points
            .into_iter()
            .map(|(x, y)| Bounds {
                x0: x,
                y0: y,
                x1: x,
                y1: y,
            })
            .reduce(Bounds::union)
    }
}

/// Sommets finis d'un contour à plat (paires x, y), en f64 ; les sommets non finis (séparateurs) sont sautés.
pub(crate) fn finite_points(poly: &[f32]) -> impl Iterator<Item = (f64, f64)> + '_ {
    poly.as_chunks::<2>()
        .0
        .iter()
        .filter(|c| c[0].is_finite() && c[1].is_finite())
        .map(|c| (f64::from(c[0]), f64::from(c[1])))
}

/// Boîte monde d'un contour local ; les sommets non finis (séparateurs éventuels) sont ignorés.
pub(crate) fn world_bounds(t: &Transform, poly: &[f32]) -> Option<Bounds> {
    Bounds::of_points(finite_points(poly).map(|(x, y)| apply_transform(t, x, y)))
}

/// Contour local porté en monde ; les sommets non finis (séparateurs) sont recopiés tels quels, pour que la règle
/// pair-impair et la distance aux arêtes les traitent comme dans le repère local.
pub(crate) fn world_outline(t: &Transform, poly: &[f32]) -> Vec<f32> {
    let mut out = Vec::with_capacity(poly.len());
    for c in poly.as_chunks::<2>().0 {
        if c[0].is_finite() && c[1].is_finite() {
            let (x, y) = apply_transform(t, f64::from(c[0]), f64::from(c[1]));
            out.extend([x as f32, y as f32]);
        } else {
            out.extend(c);
        }
    }
    out
}

/// Distance du point (monde) au tracé `shape_polygon(geom, 0.0)` de la forme placée par `t`, au plus `tol` +
/// demi-épaisseur × échelle de la matrice (similitude : son facteur ; sinon racine du déterminant) : `edge_hit` et
/// `hit_test_solid`.
pub(crate) fn shape_edge_hit(s: &ShapeFields, t: &Transform, x: f64, y: f64, tol: f32) -> bool {
    let scale = (t[0] * t[3] - t[1] * t[2]).abs().sqrt();
    let band = f64::from(tol) + f64::from(s.style.width) / 2.0 * scale;
    let outline = world_outline(t, &shape_polygon(&s.geom(), 0.0));
    f64::from(dist_to_edges(&outline, x as f32, y as f32)) <= band
}

/// Forme lue d'un élément : ce que les aiguillages par type d'élément en tirent.
pub(crate) enum Form {
    Stroke {
        transform: Transform,
        style: StrokeStyle,
        points: Vec<InkPoint>,
        constant: bool,
    },
    Shape {
        transform: Transform,
        shape: ShapeFields,
    },
    Fill(FillFields),
    /// Boîte (0, 0)-(w, h) : texte, image, tableau, média, objet 3D, et boîte inconnue (élément inconnu, K8, ou
    /// tableau, média, objet 3D, `fill` mal formé, T2, M7, X10, Q11) ; `anonymous` : texte et image, qui gardent leur
    /// géométrie sans `id` lisible.
    Boxed {
        transform: Transform,
        w: f64,
        h: f64,
        anonymous: bool,
    },
}

/// Boîte inconnue d'un élément (repli d'un tableau, d'un média, d'un objet 3D ou d'un `fill` mal formé, K8).
fn unknown_box<T: ReadTxn>(txn: &T, e: &MapRef) -> Option<Form> {
    let (transform, u) = unknown_view(txn, e)?;
    Some(Form::Boxed {
        transform,
        w: u.w,
        h: u.h,
        anonymous: false,
    })
}

fn boxed((transform, w, h): (Transform, f64, f64), anonymous: bool) -> Form {
    Form::Boxed {
        transform,
        w,
        h,
        anonymous,
    }
}

/// Forme d'un élément par son `kind` ; `None` pour un trait, une forme, un texte ou une image mal formés. Tableau,
/// média, objet 3D, `fill` mal formés et `kind` inconnu, absent ou non textuel : la boîte inconnue.
pub(crate) fn read_form<T: ReadTxn>(txn: &T, e: &MapRef) -> Option<Form> {
    let kind = out_string(e.get(txn, "kind"));
    match kind.as_deref() {
        Some("stroke") => {
            let (transform, style, points) = read_stroke(txn, e)?;
            Some(Form::Stroke {
                transform,
                style,
                points,
                constant: constant_ink(txn, e),
            })
        }
        // OI68 : un cadre n'a aucune forme (ni toucher, ni boîte, ni mur du pot) ; le cœur le garde comme inconnu.
        Some(FRAME_KIND) => None,
        Some(k @ ("shape" | "text" | "image")) => read_known_box(txn, e, k),
        Some(k) if k == FILL_KIND => read_fill(txn, e)
            .map(Form::Fill)
            .or_else(|| unknown_box(txn, e)),
        k => k
            .and_then(|k| read_known_box(txn, e, k))
            .or_else(|| unknown_box(txn, e)),
    }
}

/// Forme ou élément à boîte connu (accroche, bord du pot) ; `None` pour un trait, un `fill`, un élément inconnu ou mal
/// formé, sans que leurs points ou leurs anneaux soient lus.
pub(crate) fn read_box_form<T: ReadTxn>(txn: &T, e: &MapRef) -> Option<Form> {
    read_known_box(txn, e, out_string(e.get(txn, "kind"))?.as_str())
}

fn read_known_box<T: ReadTxn>(txn: &T, e: &MapRef, kind: &str) -> Option<Form> {
    match kind {
        "shape" => {
            let shape = read_shape(txn, e)?;
            let transform = out_transform(e.get(txn, "transform"))?;
            Some(Form::Shape { transform, shape })
        }
        "text" => {
            let t = read_text(txn, e)?;
            let transform = out_transform(e.get(txn, "transform"))?;
            Some(boxed((transform, t.box_width, t.box_height), true))
        }
        // C5 (I8) : boîte affichée (rognage, quarts de tour).
        "image" => read_image(txn, e).map(|(t, i)| {
            let (w, h) = i.display_size();
            boxed((t, w, h), true)
        }),
        k if k == TABLE_KIND => {
            table::read_raw(txn, e).map(|t| boxed((t.transform, t.width(), t.height()), false))
        }
        k if k == MEDIA_KIND => read_media(txn, e).map(|(t, m)| boxed((t, m.w, m.h), false)),
        k if k == MODEL3D_KIND => read_model3d(txn, e).map(|(t, m)| boxed((t, m.w, m.h), false)),
        _ => None,
    }
}

impl Form {
    pub(crate) fn transform(&self) -> &Transform {
        match self {
            Form::Stroke { transform, .. }
            | Form::Shape { transform, .. }
            | Form::Boxed { transform, .. } => transform,
            Form::Fill(f) => &f.transform,
        }
    }

    /// Un trait, une forme, un texte, une image sans `id` lisible gardent une géométrie (id vide) ; tout autre élément
    /// n'en a pas (K8).
    pub(crate) fn needs_id(&self) -> bool {
        match self {
            Form::Stroke { .. } | Form::Shape { .. } => false,
            Form::Boxed { anonymous, .. } => !anonymous,
            Form::Fill(_) => true,
        }
    }
}

/// Géométrie locale pour la collision et les bornes : contour en cache (trait), polygone avec l'épaisseur du trait
/// (forme), anneau extérieur et anneaux (`fill`, Q13), boîte (texte, image, tableau, média, objet 3D, élément inconnu).
pub(crate) struct Geom {
    pub id: String,
    pub transform: Transform,
    pub outline: Rc<[f32]>,
    /// Anneaux locaux d'un `fill` (C8, Q13), extérieur d'abord ; vide pour tout autre genre.
    pub rings: Vec<Vec<f32>>,
    /// OG73 (D13) : `fill` marqué `cells` (cases coloriées, peintes sous tout) ; faux pour tout autre élément.
    pub cells: bool,
}

impl Geom {
    /// Boîte monde du contour.
    pub(crate) fn world_bounds(&self) -> Option<Bounds> {
        world_bounds(&self.transform, &self.outline)
    }
}

impl Document {
    /// Géométrie d'un élément ; aucune sans forme lisible, ni sans `id` lisible quand la forme l'exige (K8).
    pub(crate) fn element_geom<T: ReadTxn>(&self, txn: &T, e: &MapRef) -> Option<Geom> {
        self.form_geom(txn, e, read_form(txn, e)?)
    }

    /// `element_geom` d'une forme déjà lue de `e`.
    pub(crate) fn form_geom<T: ReadTxn>(&self, txn: &T, e: &MapRef, form: Form) -> Option<Geom> {
        let raw_id = out_string(e.get(txn, "id"));
        let id = if form.needs_id() {
            raw_id?
        } else {
            raw_id.unwrap_or_default()
        };
        let (outline, rings) = match &form {
            Form::Stroke {
                style,
                points,
                constant,
                ..
            } => (
                self.cached_outline(&id, style, points, *constant),
                Vec::new(),
            ),
            Form::Shape { shape, .. } => (
                shape_polygon(&shape.geom(), shape.style.width).into(),
                Vec::new(),
            ),
            Form::Fill(f) => {
                let rings = f.rings_f32();
                // OG73 (B1) : un ensemble de cases a pour boîte celle de tous ses anneaux, (0, 0)-(w, h) en local
                // (`fill_fields`), et non sa première case ; la collision, elle, suit les anneaux (`fill_hit`).
                let outline = if f.cells {
                    box_polygon(f.w, f.h)
                } else {
                    rings.first()?.clone()
                };
                (outline.into(), rings)
            }
            Form::Boxed { w, h, .. } => (box_polygon(*w, *h).into(), Vec::new()),
        };
        Some(Geom {
            id,
            transform: *form.transform(),
            outline,
            rings,
            cells: matches!(&form, Form::Fill(f) if f.cells),
        })
    }
}

#[cfg(test)]
mod characterization {
    //! Caractérisation (OG40) : fige, avant le refactor, ce que rendent les cinq aiguillages par type d'élément
    //! (`element_geom` et ses lecteurs : `hit_test`, `hit_test_path`, `ids_in_rect`, `bounds` ; `snap_box` ;
    //! `bind_box` et `bind_target` ; `edge_hit` ; `wall_of` par `zone_walls`). Une valeur qui bouge est un changement de
    //! comportement : le refactor ne réécrit aucune empreinte.
    use std::fmt::Write as _;

    use yrs::{Any, Array, In, Map, MapPrelim};

    use super::Bounds;
    use crate::asset::AssetRef;
    use crate::commands::Command;
    use crate::document::Document;
    use crate::element::{transform_to_any, Look, StrokeStyle, Transform};
    use crate::linear::{bind_box, LineInit};
    use crate::media::MediaType;
    use crate::model3d::{Model3dFormat, DEFAULT_PITCH, DEFAULT_YAW};
    use crate::shape::ShapeKind;

    const PNG: &str = "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad";
    const WEBM: &str = "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855";
    /// Rotation de 36,87° (similitude) et matrice anisotrope cisaillée.
    const ROT: Transform = [0.8, 0.6, -0.6, 0.8, 0.0, 0.0];
    const SKEW: Transform = [1.5, 0.0, 0.3, 0.7, 0.0, 0.0];

    fn pen(width: f32) -> StrokeStyle {
        StrokeStyle {
            color: "#000000".into(),
            width,
        }
    }

    fn asset(id: &str, name: &str, mime: &str) -> AssetRef {
        AssetRef {
            id: id.into(),
            name: name.into(),
            mime: mime.into(),
            size: 100.0,
        }
    }

    fn moved(m: Transform, x: f64, y: f64) -> Transform {
        [m[0], m[1], m[2], m[3], x, y]
    }

    fn shape(d: &mut Document, p: &str, kind: ShapeKind, at: (f64, f64), fill: bool) -> String {
        let (x, y) = at;
        d.apply(Command::AddShape {
            page: p.into(),
            shape: kind,
            x0: x,
            y0: y,
            x1: x + 160.0,
            y1: y + 100.0,
            style: pen(6.0),
            fill: fill.then(|| "#ff0000".into()),
            look: Look::default(),
            line: if kind.is_segment() {
                LineInit {
                    points: vec![x + 60.0, y + 90.0, x + 120.0, y + 20.0],
                    ..LineInit::default()
                }
            } else {
                LineInit::default()
            },
        })
        .expect("forme")
        .ids[0]
            .clone()
    }

    fn place(d: &mut Document, id: &str, m: Transform) {
        d.apply(Command::Transform {
            ids: vec![id.into()],
            matrix: m,
        })
        .expect("matrice");
    }

    pub(super) fn raw(d: &Document, p: &str, fields: Vec<(&str, In)>) {
        let elements = {
            let txn = d.read();
            d.page_elements(&txn, p).expect("page")
        };
        let mut txn = d.transact_local();
        elements.push_back(&mut txn, MapPrelim::from_iter(fields));
    }

    fn set_key(d: &Document, id: &str, key: &str, v: Option<In>) {
        let e = {
            let txn = d.read();
            d.find_element(&txn, id).expect("élément").element
        };
        let mut txn = d.transact_local();
        match v {
            Some(v) => {
                e.insert(&mut txn, key, v);
            }
            None => {
                e.remove(&mut txn, key);
            }
        }
    }

    fn stroke(d: &mut Document, p: &str, x: f32, y: f32) -> String {
        let pts: Vec<f32> = (0..=20)
            .flat_map(|i| {
                let t = i as f32 / 20.0;
                [x + t * 180.0, y + (t * 6.0).sin() * 40.0 + 40.0, 0.5]
            })
            .collect();
        d.apply(Command::CommitStroke {
            page: p.into(),
            points: pts,
            style: pen(5.0),
            look: Look::default(),
            cell: None,
        })
        .expect("trait")
        .ids[0]
            .clone()
    }

    /// Un élément de chaque type, sur une grille de cases de 300 × 220, dont des matrices tournées ou cisaillées, des
    /// éléments mal formés (repli sur la boîte inconnue ou aucune géométrie) et des éléments sans `id`.
    fn fixture() -> (Document, String, Vec<String>) {
        let mut d = Document::blank();
        let p = d.page_ids()[0].clone();
        let mut ids = Vec::new();
        let cell = |i: usize| (40.0 + (i % 5) as f64 * 300.0, 40.0 + (i / 5) as f64 * 220.0);

        ids.push(stroke(&mut d, &p, 40.0, 40.0));
        let rotated = stroke(&mut d, &p, 340.0, 40.0);
        place(&mut d, &rotated, moved(ROT, 200.0, -200.0));
        ids.push(rotated);
        ids.push(shape(&mut d, &p, ShapeKind::Rect, cell(2), false));
        ids.push(shape(&mut d, &p, ShapeKind::Ellipse, cell(3), true));
        let diamond = shape(&mut d, &p, ShapeKind::Diamond, cell(4), false);
        place(&mut d, &diamond, moved(SKEW, -300.0, 10.0));
        ids.push(diamond);
        ids.push(shape(&mut d, &p, ShapeKind::Line, cell(5), false));
        ids.push(shape(&mut d, &p, ShapeKind::Arrow, cell(6), false));
        let closed = shape(&mut d, &p, ShapeKind::Line, cell(7), false);
        set_key(&d, &closed, "polygon", Some(In::Any(Any::Bool(true))));
        ids.push(closed);
        let filled_closed = shape(&mut d, &p, ShapeKind::Line, cell(8), true);
        set_key(
            &d,
            &filled_closed,
            "polygon",
            Some(In::Any(Any::Bool(true))),
        );
        ids.push(filled_closed);
        let rect_rot = shape(&mut d, &p, ShapeKind::Rect, cell(9), true);
        place(&mut d, &rect_rot, moved(ROT, 300.0, -800.0));
        ids.push(rect_rot);

        let (tx, ty) = cell(10);
        ids.push(
            d.apply(Command::SetText {
                page: p.clone(),
                id: None,
                x: tx,
                y: ty,
                content: "Bonjour".into(),
                color: "#000000".into(),
                size: 24.0,
                box_width: 180.0,
                box_height: 60.0,
                spans: None,
                look: Look::default(),
            })
            .expect("texte")
            .ids[0]
                .clone(),
        );
        let (ix, iy) = cell(11);
        let image = d
            .apply(Command::AddImage {
                page: p.clone(),
                asset: asset(PNG, "photo.png", "image/png"),
                w: 200.0,
                h: 120.0,
                matrix: [0.6, 0.0, 0.0, 0.6, ix, iy],
            })
            .expect("image")
            .ids[0]
            .clone();
        set_key(&d, &image, "quarterTurns", Some(In::Any(Any::from(1.0))));
        ids.push(image);
        let (bx, by) = cell(12);
        ids.push(
            d.apply(Command::AddTable {
                page: p.clone(),
                x: bx,
                y: by,
                cols: 2,
                rows: 3,
                col_width: 100.0,
                row_height: 40.0,
                color: "#000000".into(),
                size: 18.0,
            })
            .expect("tableau")
            .ids[0]
                .clone(),
        );
        let (mx, my) = cell(13);
        ids.push(
            d.apply(Command::AddMedia {
                page: p.clone(),
                asset: asset(WEBM, "clip.webm", "video/webm"),
                linked: None,
                media_type: MediaType::Video,
                w: 320.0,
                h: 180.0,
                duration: 3.0,
                poster: None,
                matrix: [0.5, 0.0, 0.0, 0.5, mx, my],
            })
            .expect("média")
            .ids[0]
                .clone(),
        );
        let (ox, oy) = cell(14);
        ids.push(
            d.apply(Command::AddModel3d {
                page: p.clone(),
                asset: asset(PNG, "chaise.glb", "model/gltf-binary"),
                format: Model3dFormat::Glb,
                files: Vec::new(),
                w: 400.0,
                h: 300.0,
                yaw: DEFAULT_YAW,
                pitch: DEFAULT_PITCH,
                snapshot: None,
                matrix: moved(SKEW, ox, oy),
            })
            .expect("objet 3D")
            .ids[0]
                .clone(),
        );
        let (fx, fy) = cell(15);
        ids.push(
            d.insert_fill(
                &p,
                &[
                    vec![
                        fx,
                        fy,
                        fx + 200.0,
                        fy,
                        fx + 200.0,
                        fy + 150.0,
                        fx,
                        fy + 150.0,
                    ],
                    vec![
                        fx + 50.0,
                        fy + 50.0,
                        fx + 50.0,
                        fy + 90.0,
                        fx + 90.0,
                        fy + 90.0,
                    ],
                ],
                "#facc15",
            )
            .expect("fill")
            .ids[0]
                .clone(),
        );

        // Mal formés et inconnus.
        let at = |i: usize| {
            let (x, y) = cell(i);
            In::Any(transform_to_any(&[1.0, 0.0, 0.0, 1.0, x, y]))
        };
        let num = |v: f64| In::Any(Any::from(v));
        raw(
            &d,
            &p,
            vec![
                ("id", "u-widget".into()),
                ("kind", "widget".into()),
                ("transform", at(16)),
                ("w", num(120.0)),
                ("h", num(80.0)),
            ],
        );
        raw(
            &d,
            &p,
            vec![
                ("id", "u-nobox".into()),
                ("kind", "widget".into()),
                ("transform", at(17)),
            ],
        );
        raw(
            &d,
            &p,
            vec![
                ("id", "u-nokind".into()),
                ("transform", at(18)),
                ("w", num(60.0)),
                ("h", num(30.0)),
            ],
        );
        raw(
            &d,
            &p,
            vec![
                ("id", "bad-table".into()),
                ("kind", "table".into()),
                ("transform", at(19)),
                ("w", num(50.0)),
                ("h", num(40.0)),
            ],
        );
        raw(
            &d,
            &p,
            vec![
                ("id", "bad-fill".into()),
                ("kind", "fill".into()),
                ("transform", at(20)),
                ("w", num(70.0)),
                ("h", num(20.0)),
            ],
        );
        raw(
            &d,
            &p,
            vec![
                ("id", "bad-media".into()),
                ("kind", "media".into()),
                ("transform", at(21)),
            ],
        );
        raw(
            &d,
            &p,
            vec![
                ("id", "bad-model".into()),
                ("kind", "model3d".into()),
                ("transform", at(22)),
                ("w", num(90.0)),
                ("h", num(90.0)),
            ],
        );
        raw(
            &d,
            &p,
            vec![
                ("id", "bad-text".into()),
                ("kind", "text".into()),
                ("transform", at(23)),
                ("boxWidth", num(50.0)),
            ],
        );
        raw(
            &d,
            &p,
            vec![
                ("id", "bad-shape".into()),
                ("kind", "shape".into()),
                ("transform", at(24)),
                ("shape", "rectangle".into()),
            ],
        );
        raw(
            &d,
            &p,
            vec![
                ("kind", "widget".into()),
                ("transform", at(25)),
                ("w", num(40.0)),
                ("h", num(40.0)),
            ],
        );
        for i in [
            "u-widget",
            "u-nobox",
            "u-nokind",
            "bad-table",
            "bad-fill",
            "bad-media",
            "bad-model",
            "bad-text",
            "bad-shape",
        ] {
            ids.push(i.into());
        }
        // Sans `id` : un trait et une image (géométrie d'id vide), posés en dernier.
        let anon_stroke = stroke(&mut d, &p, 340.0, 1180.0);
        set_key(&d, &anon_stroke, "id", None);
        let (ax, ay) = cell(27);
        let anon_image = d
            .apply(Command::AddImage {
                page: p.clone(),
                asset: asset(PNG, "photo.png", "image/png"),
                w: 100.0,
                h: 100.0,
                matrix: [1.0, 0.0, 0.0, 1.0, ax, ay],
            })
            .expect("image")
            .ids[0]
            .clone();
        set_key(&d, &anon_image, "id", None);
        ids.push("absent".into());
        (d, p, ids)
    }

    fn fnv(s: &str) -> u64 {
        s.bytes().fold(0xcbf2_9ce4_8422_2325, |h, b| {
            (h ^ u64::from(b)).wrapping_mul(0x0100_0000_01b3)
        })
    }

    fn grid() -> impl Iterator<Item = (f64, f64)> {
        (0..200).flat_map(|j| {
            (0..200).map(move |i| (f64::from(i) * 8.0 + 1.5, f64::from(j) * 8.0 - 3.5))
        })
    }

    fn name(ids: &[String], id: &str) -> String {
        ids.iter()
            .position(|i| i == id)
            .map_or_else(|| format!("<{id}>"), |n| format!("#{n}"))
    }

    fn by_id(d: &Document, ids: &[String]) -> String {
        let mut r = String::new();
        for (n, id) in ids.iter().enumerate() {
            let one = std::slice::from_ref(id);
            let bb = {
                let txn = d.read();
                d.find_element(&txn, id)
                    .and_then(|f| bind_box(&txn, &f.element))
            };
            writeln!(
                r,
                "#{n} bounds={:?} snap={:?} bind={:?}",
                d.bounds(one),
                d.snap_box(one),
                bb.map(|b| (b.t, b.w, b.h, b.outline, b.gap))
            )
            .expect("écrit");
            let edges = grid().filter(|(x, y)| d.edge_hit(id, *x, *y, 3.0)).count();
            if edges > 0 {
                writeln!(r, "#{n} edge_hit={edges}").expect("écrit");
            }
        }
        writeln!(r, "union={:?}", d.bounds(ids)).expect("écrit");
        writeln!(r, "snap_union={:?}", d.snap_box(ids)).expect("écrit");
        r
    }

    /// Sur la grille : élément rendu (nommé par son rang, les `id` sont tirés au hasard) et détail ; décompte par élément
    /// et empreinte de toute la suite.
    fn picks(ids: &[String], what: impl Fn(f64, f64) -> Option<(String, String)>) -> String {
        let mut seq = String::new();
        let mut counts = std::collections::BTreeMap::<String, usize>::new();
        for (x, y) in grid() {
            match what(x, y) {
                Some((id, detail)) => {
                    let n = name(ids, &id);
                    writeln!(seq, "{n} {detail}").expect("écrit");
                    *counts.entry(n).or_default() += 1;
                }
                None => seq.push_str("-\n"),
            }
        }
        format!("{counts:?} fnv={:016x}", fnv(&seq))
    }

    #[test]
    fn per_element_boxes_are_unchanged() {
        let (d, _p, ids) = fixture();
        let got = by_id(&d, &ids);
        assert_eq!(got, BY_ID, "\n{got}");
    }

    #[test]
    fn hit_test_and_bind_target_grids_are_unchanged() {
        let (d, p, ids) = fixture();
        let hits = picks(&ids, |x, y| {
            d.hit_test(&p, x, y, 3.0).map(|id| (id, String::new()))
        });
        let binds = picks(&ids, |x, y| {
            d.bind_target(&p, x, y, 4.0).map(|b| {
                (
                    b.id,
                    format!("{:?} {} {:?}", b.fixed, b.on_outline, b.anchors),
                )
            })
        });
        let mut rects = String::new();
        for r in [
            (0.0, 0.0, 2000.0, 2000.0),
            (0.0, 0.0, 400.0, 300.0),
            (300.0, 0.0, 1000.0, 500.0),
            (-500.0, -500.0, 900.0, 1200.0),
        ] {
            let got = d.ids_in_rect(
                &p,
                Bounds {
                    x0: r.0,
                    y0: r.1,
                    x1: r.2,
                    y1: r.3,
                },
            );
            let names: Vec<String> = got.iter().map(|i| name(&ids, i)).collect();
            writeln!(rects, "{names:?}").expect("écrit");
        }
        let paths = [
            vec![40.0, 80.0, 220.0, 80.0],
            vec![300.0, 0.0, 300.0, 1200.0, 600.0, 1300.0],
            vec![0.0, 1200.0, 1600.0, 1220.0],
        ];
        for path in &paths {
            let got: Vec<String> = d
                .hit_test_path(&p, path, 6.0)
                .iter()
                .map(|i| name(&ids, i))
                .collect();
            writeln!(rects, "path {got:?}").expect("écrit");
        }
        let got = format!("hits {hits}\nbinds {binds}\n{rects}");
        assert_eq!(got, GRIDS, "\n{got}");
    }

    #[cfg(feature = "zone")]
    #[test]
    fn zone_walls_are_unchanged() {
        let (d, p, _ids) = fixture();
        let mut r = String::new();
        for w in d.zone_walls(&p) {
            let lens: Vec<usize> = w.rings.iter().map(Vec::len).collect();
            writeln!(
                r,
                "{:?} eo={} rings={lens:?} fnv={:016x}",
                w.bounds,
                w.even_odd,
                fnv(&format!("{:?}", w.rings))
            )
            .expect("écrit");
        }
        assert_eq!(r, WALLS, "\n{r}");
    }

    /// Parité (OG40, audit C) : là où le mur suit le contour de collision (trait, forme remplie, `fill`), `wall_of` et
    /// `element_geom` donnent le même contour monde ; les autres murs sont voulus différents (anneau d'une forme non
    /// remplie, bande d'une ligne fermée, boîte d'un élément à boîte).
    #[cfg(feature = "zone")]
    #[test]
    fn wall_and_query_outlines_agree() {
        use crate::geometry::{read_form, world_outline, Form};
        let (d, p, _ids) = fixture();
        let txn = d.read();
        let elements = d.page_elements(&txn, &p).expect("page");
        let mut checked = [0; 3];
        for o in elements.iter(&txn) {
            let yrs::Out::YMap(e) = o else { continue };
            let Some(form) = read_form(&txn, &e) else {
                continue;
            };
            let (Some(g), Some(w)) = (d.element_geom(&txn, &e), d.wall_of(&txn, &e, &form)) else {
                continue;
            };
            let world = world_outline(&g.transform, &g.outline);
            match form {
                Form::Stroke { .. } => {
                    let finite: Vec<f32> = world
                        .as_chunks::<2>()
                        .0
                        .iter()
                        .filter(|c| c[0].is_finite() && c[1].is_finite())
                        .flatten()
                        .copied()
                        .collect();
                    assert_eq!(w.rings.concat(), finite);
                    checked[0] += 1;
                }
                Form::Shape { shape, .. } if shape.fill.is_some() => {
                    assert_eq!(w.rings, vec![world]);
                    checked[1] += 1;
                }
                Form::Fill(_) => {
                    let rings: Vec<Vec<f32>> = g
                        .rings
                        .iter()
                        .map(|r| world_outline(&g.transform, r))
                        .collect();
                    assert_eq!(w.rings, rings);
                    assert_eq!(w.rings[0], world);
                    checked[2] += 1;
                }
                _ => {}
            }
        }
        assert_eq!(checked, [3, 3, 1]);
    }

    const BY_ID: &str = concat!(
        "#0 bounds=Some(Bounds { x0: 37.52260732650757, y0: 38.63642120361328, x1: 222.4958953857422, y1: 121.18853759765625 }) snap=Some(Bounds { x0: 37.52260732650757, y0: 38.63642120361328, x1: 222.4958953857422, y1: 121.18853759765625 }) bind=None\n",
        "#1 bounds=Some(Bounds { x0: 421.50006370544435, y0: 65.50006635189057, x1: 577.1970275878906, y1: 169.5497688293457 }) snap=Some(Bounds { x0: 421.50006370544435, y0: 65.50006635189057, x1: 577.1970275878906, y1: 169.5497688293457 }) bind=None\n",
        "#2 bounds=Some(Bounds { x0: 637.0, y0: 37.0, x1: 803.0, y1: 143.0 }) snap=Some(Bounds { x0: 640.0, y0: 40.0, x1: 800.0, y1: 140.0 }) bind=Some(([1.0, 0.0, 0.0, 1.0, 640.0, 40.0], 160.0, 100.0, Box, 8.0))\n",
        "#2 edge_hit=98\n",
        "#3 bounds=Some(Bounds { x0: 937.0, y0: 37.0, x1: 1103.0, y1: 143.0 }) snap=Some(Bounds { x0: 940.0, y0: 40.0, x1: 1100.0, y1: 140.0 }) bind=Some(([1.0, 0.0, 0.0, 1.0, 940.0, 40.0], 160.0, 100.0, Ellipse, 8.0))\n",
        "#3 edge_hit=79\n",
        "#4 bounds=Some(Bounds { x0: 1578.509417295456, y0: 35.523580002784726, x1: 1835.490577697754, y1: 110.47641983032226 }) snap=Some(Bounds { x0: 1572.0, y0: 38.0, x1: 1842.0, y1: 108.0 }) bind=Some(([1.5, 0.0, 0.3, 0.7, 1572.0, 38.0], 160.0, 100.0, Diamond, 8.0))\n",
        "#4 edge_hit=4\n",
        "#5 bounds=Some(Bounds { x0: 35.83974838256836, y0: 255.83974838256836, x1: 204.02491760253906, y1: 364.0249252319336 }) snap=Some(Bounds { x0: 40.0, y0: 260.0, x1: 200.0, y1: 360.0 }) bind=None\n",
        "#6 bounds=Some(Bounds { x0: 335.83974838256836, y0: 255.83974838256836, x1: 504.02491760253906, y1: 364.0249252319336 }) snap=Some(Bounds { x0: 340.0, y0: 260.0, x1: 500.0, y1: 360.0 }) bind=None\n",
        "#7 bounds=Some(Bounds { x0: 631.3908929824829, y0: 251.64037895202637, x1: 792.5484008789063, y1: 354.9591369628906 }) snap=Some(Bounds { x0: 640.0, y0: 260.0, x1: 800.0, y1: 360.0 }) bind=None\n",
        "#7 edge_hit=82\n",
        "#8 bounds=Some(Bounds { x0: 931.3908929824829, y0: 251.64037895202637, x1: 1092.5484008789063, y1: 354.9591369628906 }) snap=Some(Bounds { x0: 940.0, y0: 260.0, x1: 1100.0, y1: 360.0 }) bind=None\n",
        "#8 edge_hit=85\n",
        "#9 bounds=Some(Bounds { x0: 1071.8, y0: 147.8, x1: 1268.2, y1: 332.2 }) snap=Some(Bounds { x0: 1076.0, y0: 152.0, x1: 1264.0, y1: 328.0 }) bind=Some(([0.8, 0.6, -0.6, 0.8, 1136.0, 152.0], 160.0, 100.0, Box, 8.0))\n",
        "#9 edge_hit=100\n",
        "#10 bounds=Some(Bounds { x0: 40.0, y0: 480.0, x1: 220.0, y1: 540.0 }) snap=Some(Bounds { x0: 40.0, y0: 480.0, x1: 220.0, y1: 540.0 }) bind=Some(([1.0, 0.0, 0.0, 1.0, 40.0, 480.0], 180.0, 60.0, Box, 5.0))\n",
        "#11 bounds=Some(Bounds { x0: 340.0, y0: 480.0, x1: 412.0, y1: 600.0 }) snap=Some(Bounds { x0: 340.0, y0: 480.0, x1: 412.0, y1: 600.0 }) bind=Some(([0.6, 0.0, 0.0, 0.6, 340.0, 480.0], 120.0, 200.0, Box, 5.0))\n",
        "#12 bounds=Some(Bounds { x0: 640.0, y0: 480.0, x1: 840.0, y1: 600.0 }) snap=Some(Bounds { x0: 640.0, y0: 480.0, x1: 840.0, y1: 600.0 }) bind=Some(([1.0, 0.0, 0.0, 1.0, 640.0, 480.0], 200.0, 120.0, Box, 5.0))\n",
        "#13 bounds=Some(Bounds { x0: 940.0, y0: 480.0, x1: 1100.0, y1: 570.0 }) snap=Some(Bounds { x0: 940.0, y0: 480.0, x1: 1100.0, y1: 570.0 }) bind=Some(([0.5, 0.0, 0.0, 0.5, 940.0, 480.0], 320.0, 180.0, Box, 5.0))\n",
        "#14 bounds=Some(Bounds { x0: 1240.0, y0: 480.0, x1: 1930.0, y1: 690.0 }) snap=Some(Bounds { x0: 1240.0, y0: 480.0, x1: 1930.0, y1: 690.0 }) bind=Some(([1.5, 0.0, 0.3, 0.7, 1240.0, 480.0], 400.0, 300.0, Box, 5.0))\n",
        "#15 bounds=Some(Bounds { x0: 40.0, y0: 700.0, x1: 240.0, y1: 850.0 }) snap=Some(Bounds { x0: 40.0, y0: 700.0, x1: 240.0, y1: 850.0 }) bind=None\n",
        "#16 bounds=Some(Bounds { x0: 340.0, y0: 700.0, x1: 460.0, y1: 780.0 }) snap=Some(Bounds { x0: 340.0, y0: 700.0, x1: 460.0, y1: 780.0 }) bind=None\n",
        "#17 bounds=Some(Bounds { x0: 640.0, y0: 700.0, x1: 740.0, y1: 800.0 }) snap=Some(Bounds { x0: 640.0, y0: 700.0, x1: 740.0, y1: 800.0 }) bind=None\n",
        "#18 bounds=Some(Bounds { x0: 940.0, y0: 700.0, x1: 1000.0, y1: 730.0 }) snap=Some(Bounds { x0: 940.0, y0: 700.0, x1: 1000.0, y1: 730.0 }) bind=None\n",
        "#19 bounds=Some(Bounds { x0: 1240.0, y0: 700.0, x1: 1290.0, y1: 740.0 }) snap=Some(Bounds { x0: 1240.0, y0: 700.0, x1: 1290.0, y1: 740.0 }) bind=None\n",
        "#20 bounds=Some(Bounds { x0: 40.0, y0: 920.0, x1: 110.0, y1: 940.0 }) snap=Some(Bounds { x0: 40.0, y0: 920.0, x1: 110.0, y1: 940.0 }) bind=None\n",
        "#21 bounds=Some(Bounds { x0: 340.0, y0: 920.0, x1: 440.0, y1: 1020.0 }) snap=Some(Bounds { x0: 340.0, y0: 920.0, x1: 440.0, y1: 1020.0 }) bind=None\n",
        "#22 bounds=Some(Bounds { x0: 640.0, y0: 920.0, x1: 730.0, y1: 1010.0 }) snap=Some(Bounds { x0: 640.0, y0: 920.0, x1: 730.0, y1: 1010.0 }) bind=None\n",
        "#23 bounds=None snap=None bind=None\n",
        "#24 bounds=None snap=None bind=None\n",
        "#25 bounds=None snap=None bind=None\n",
        "union=Some(Bounds { x0: 35.83974838256836, y0: 35.523580002784726, x1: 1930.0, y1: 1020.0 })\n",
        "snap_union=Some(Bounds { x0: 37.52260732650757, y0: 38.0, x1: 1930.0, y1: 1020.0 })\n",
    );
    const GRIDS: &str = concat!(
        "hits {\"#0\": 41, \"#1\": 39, \"#10\": 184, \"#11\": 150, \"#12\": 390, \"#13\": 251, \"#14\": 1061, \"#15\": 411, \"#16\": 176, \"#17\": 169, \"#18\": 44, \"#19\": 42, \"#2\": 294, \"#20\": 27, \"#21\": 182, \"#22\": 144, \"#3\": 237, \"#4\": 4, \"#5\": 57, \"#6\": 56, \"#7\": 96, \"#8\": 93, \"#9\": 302, \"<>\": 211} fnv=7aa070ee09c25f7a\n",
        "binds {\"#10\": 207, \"#11\": 159, \"#12\": 416, \"#13\": 272, \"#14\": 1068, \"#2\": 294, \"#3\": 222, \"#4\": 2, \"#9\": 286} fnv=19807bbc9cebb3ca\n",
        "[\"#0\", \"#1\", \"#2\", \"#3\", \"#4\", \"#5\", \"#6\", \"#7\", \"#8\", \"#9\", \"#10\", \"#11\", \"#12\", \"#13\", \"#14\", \"#15\", \"#16\", \"#17\", \"#18\", \"#19\", \"#20\", \"#21\", \"#22\", \"<>\", \"<>\"]\n",
        "[\"#0\"]\n",
        "[\"#1\", \"#2\", \"#6\", \"#7\"]\n",
        "[\"#0\", \"#1\", \"#2\", \"#5\", \"#6\", \"#7\", \"#10\", \"#11\", \"#12\", \"#15\", \"#16\", \"#17\", \"#20\", \"#21\", \"#22\"]\n",
        "path [\"#0\"]\n",
        "path [\"<>\"]\n",
        "path [\"<>\"]\n",
    );
    #[cfg(feature = "zone")]
    const WALLS: &str = concat!(
        "Bounds { x0: 37.522605895996094, y0: 38.63642120361328, x1: 222.4958953857422, y1: 121.18853759765625 } eo=false rings=[104] fnv=f85ebc5d417a5496\n",
        "Bounds { x0: 421.50006103515625, y0: 65.50006866455078, x1: 577.197021484375, y1: 169.54977416992188 } eo=false rings=[104] fnv=de95afc0210ba8e9\n",
        "Bounds { x0: 637.0, y0: 37.0, x1: 803.0, y1: 143.0 } eo=true rings=[8, 8] fnv=ec2814a550bfb6a7\n",
        "Bounds { x0: 937.0, y0: 37.0, x1: 1103.0, y1: 143.0 } eo=false rings=[128] fnv=2a4e32e9d154a603\n",
        "Bounds { x0: 1578.5093994140625, y0: 35.52357864379883, x1: 1835.4906005859375, y1: 110.4764175415039 } eo=true rings=[8, 8] fnv=e61ebf3dea38f53f\n",
        "Bounds { x0: 35.83974838256836, y0: 255.83975219726563, x1: 204.02491760253906, y1: 364.0249328613281 } eo=false rings=[16] fnv=8e4a2b1c17c1ed87\n",
        "Bounds { x0: 335.8397521972656, y0: 255.83975219726563, x1: 504.02490234375, y1: 364.0249328613281 } eo=false rings=[24] fnv=26f7c9f922e6578e\n",
        "Bounds { x0: 635.8397216796875, y0: 255.83975219726563, x1: 804.1339721679688, y1: 364.1340026855469 } eo=false rings=[8, 8, 8, 8] fnv=cb23f8a7ca85e4c1\n",
        "Bounds { x0: 931.390869140625, y0: 251.640380859375, x1: 1092.54833984375, y1: 354.9591369628906 } eo=false rings=[8] fnv=e9fb873fb1f002e5\n",
        "Bounds { x0: 1071.800048828125, y0: 147.8000030517578, x1: 1268.199951171875, y1: 332.20001220703125 } eo=false rings=[8] fnv=76b75b9a33285882\n",
        "Bounds { x0: 40.0, y0: 480.0, x1: 220.0, y1: 540.0 } eo=false rings=[8] fnv=8702f159c65b6007\n",
        "Bounds { x0: 340.0, y0: 480.0, x1: 412.0, y1: 600.0 } eo=false rings=[8] fnv=f75d77f14912cc69\n",
        "Bounds { x0: 640.0, y0: 480.0, x1: 840.0, y1: 600.0 } eo=false rings=[8] fnv=e26352db0d5e4dc9\n",
        "Bounds { x0: 940.0, y0: 480.0, x1: 1100.0, y1: 570.0 } eo=false rings=[8] fnv=1f89f902a6367ed1\n",
        "Bounds { x0: 1240.0, y0: 480.0, x1: 1930.0, y1: 690.0 } eo=false rings=[8] fnv=cac533ff72b88e83\n",
        "Bounds { x0: 40.0, y0: 700.0, x1: 240.0, y1: 850.0 } eo=true rings=[8, 6] fnv=9353768167adeb95\n",
        "Bounds { x0: 340.0, y0: 700.0, x1: 460.0, y1: 780.0 } eo=false rings=[8] fnv=0e9fd199f6623d99\n",
        "Bounds { x0: 640.0, y0: 700.0, x1: 740.0, y1: 800.0 } eo=false rings=[8] fnv=761abdecfdae3695\n",
        "Bounds { x0: 940.0, y0: 700.0, x1: 1000.0, y1: 730.0 } eo=false rings=[8] fnv=b8c8437169dbd179\n",
        "Bounds { x0: 1240.0, y0: 700.0, x1: 1290.0, y1: 740.0 } eo=false rings=[8] fnv=fed5d4cdedc51207\n",
        "Bounds { x0: 40.0, y0: 920.0, x1: 110.0, y1: 940.0 } eo=false rings=[8] fnv=e9937ae41c176853\n",
        "Bounds { x0: 340.0, y0: 920.0, x1: 440.0, y1: 1020.0 } eo=false rings=[8] fnv=1c96224d16236309\n",
        "Bounds { x0: 640.0, y0: 920.0, x1: 730.0, y1: 1010.0 } eo=false rings=[8] fnv=392d15a08e6379b1\n",
        "Bounds { x0: 337.5226135253906, y0: 1178.636474609375, x1: 522.4959106445313, y1: 1261.1884765625 } eo=false rings=[104] fnv=83aadfca500628ff\n",
    );
}

#[cfg(test)]
mod malformed_and_anonymous {
    //! Complément de la caractérisation (relecture OG40) : trait et image mal formés n'ont aucune géométrie (ni boîte
    //! inconnue) ; forme et texte sans `id` gardent la leur, sous l'id vide. Valeurs relevées sur le code d'avant OG40.
    use yrs::{Any, In};

    use super::characterization::raw;
    use super::Bounds;
    use crate::document::Document;
    use crate::element::transform_to_any;
    use crate::linear::bind_box;

    fn at(x: f64, y: f64) -> In {
        In::Any(transform_to_any(&[1.0, 0.0, 0.0, 1.0, x, y]))
    }

    fn num(v: f64) -> In {
        In::Any(Any::from(v))
    }

    fn doc() -> (Document, String) {
        let d = Document::blank();
        let p = d.page_ids()[0].clone();
        raw(
            &d,
            &p,
            vec![
                ("id", "bad-stroke".into()),
                ("kind", "stroke".into()),
                ("transform", at(100.0, 100.0)),
                ("w", num(50.0)),
                ("h", num(50.0)),
            ],
        );
        raw(
            &d,
            &p,
            vec![
                ("id", "bad-image".into()),
                ("kind", "image".into()),
                ("transform", at(300.0, 100.0)),
                ("w", num(50.0)),
                ("h", num(50.0)),
            ],
        );
        raw(
            &d,
            &p,
            vec![
                ("kind", "shape".into()),
                ("shape", "rect".into()),
                ("transform", at(500.0, 100.0)),
                ("w", num(80.0)),
                ("h", num(40.0)),
                ("color", "#000000".into()),
                ("width", num(2.0)),
            ],
        );
        raw(
            &d,
            &p,
            vec![
                ("kind", "text".into()),
                ("transform", at(700.0, 100.0)),
                ("color", "#000000".into()),
                ("size", num(20.0)),
                ("boxWidth", num(90.0)),
                ("boxHeight", num(30.0)),
                ("content", In::from(yrs::TextPrelim::new("abc"))),
            ],
        );
        (d, p)
    }

    #[test]
    fn malformed_stroke_and_image_have_no_geometry() {
        let (d, p) = doc();
        for (id, x) in [("bad-stroke", 125.0), ("bad-image", 325.0)] {
            let one = [id.to_string()];
            assert_eq!(d.bounds(&one), None, "{id}");
            assert_eq!(d.snap_box(&one), None, "{id}");
            let txn = d.read();
            let e = d.find_element(&txn, id).expect("élément").element;
            assert!(bind_box(&txn, &e).is_none(), "{id}");
            drop(txn);
            assert_eq!(d.hit_test(&p, x, 125.0, 3.0), None, "{id}");
        }
    }

    #[test]
    fn shape_and_text_without_id_keep_their_geometry() {
        let (d, p) = doc();
        assert_eq!(d.hit_test(&p, 501.0, 120.0, 3.0), Some(String::new()));
        assert_eq!(d.hit_test(&p, 745.0, 115.0, 3.0), Some(String::new()));
        let all = Bounds {
            x0: 0.0,
            y0: 0.0,
            x1: 2000.0,
            y1: 2000.0,
        };
        assert_eq!(d.ids_in_rect(&p, all), vec![String::new(), String::new()]);
    }

    #[cfg(feature = "zone")]
    #[test]
    fn walls_skip_malformed_and_anonymous_boxes() {
        let (d, p) = doc();
        let walls: Vec<(Bounds, bool)> = d
            .zone_walls(&p)
            .into_iter()
            .map(|w| (w.bounds, w.even_odd))
            .collect();
        let ring = Bounds {
            x0: 499.0,
            y0: 99.0,
            x1: 581.0,
            y1: 141.0,
        };
        assert_eq!(walls, vec![(ring, true)]);
    }
}
