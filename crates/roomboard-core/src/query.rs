//! Lectures sans écriture (D10, D38) : entrées en coordonnées monde ; points et contours rendus dans le repère local
//! de l'élément (placés par `transform`). Aucune lecture n'ouvre de transaction d'écriture. Les contours viennent du
//! cache du document (`Document::cached_outline`) : calculés une fois par trait, partagés par le rendu, la collision
//! et la gomme d'objet (constat du lot 2 : 194 ms pour 1 000 traits sans cache).

use std::collections::HashSet;

use yrs::{Array, Map, MapRef, Out, ReadTxn};

use crate::commands::{read_shape, read_stroke, similarity_scale, world_to_local_path};
use crate::document::Document;
use crate::element::{
    apply_transform, constant_ink, invert, out_small_int, out_string, read_cell_link, read_group,
    Transform,
};
use crate::fill_element::{read_fill, FILL_KIND};
use crate::geometry::{read_form, shape_edge_hit, world_bounds, world_outline, Form, Geom};
use crate::ink::hit::{dist_to_edges, hit_outline, path_hits_outline, point_in_polygon};
use crate::ink::points::InkPoint;
use crate::linear::{bind_box, read_binding, BindBox, End, Outline, ANCHOR_RATIOS};
use crate::shape::box_polygon;

pub use crate::geometry::Bounds;

/// Le chemin monde de la gomme touche-t-il le trait (contour local `outline` placé par `t`) à `radius` monde près (T63) ?
/// Similitude de facteur s : chemin ramené en local, rayon r / s, exact, sur le contour en cache (T17) sans le recopier
/// (mesure du banc de `hit_test_path` inchangée). Autre matrice (échelle anisotrope, cisaillement), où aucun rayon local
/// n'est exact : le contour est porté en monde et la distance s'y mesure, comme `hit_test` (constat 1 de T60).
pub(crate) fn path_hits_stroke(t: &Transform, outline: &[f32], path: &[f32], radius: f32) -> bool {
    match similarity_scale(t) {
        Some(s) => world_to_local_path(t, path)
            .is_some_and(|lp| path_hits_outline(outline, &lp, (f64::from(radius) / s) as f32)),
        None => path_hits_outline(&world_outline(t, outline), path, radius),
    }
}

/// `fill` (C8, Q13) : touché dedans (pair-impair sur tous ses anneaux) **et** à plus de `tol` de chacun de ses bords ;
/// la bande de part et d'autre d'un trait du bord reste au trait (HC8-4). Jamais `hit_outline`, qui ajoute la bande.
fn fill_hit(t: &Transform, rings: &[Vec<f32>], x: f32, y: f32, tol: f32) -> bool {
    let world: Vec<Vec<f32>> = rings.iter().map(|r| world_outline(t, r)).collect();
    world.iter().filter(|r| point_in_polygon(r, x, y)).count() % 2 == 1
        && world.iter().all(|r| dist_to_edges(r, x, y) > tol)
}

/// (x, y) monde touche-t-il la géométrie à `tol` près (`hit_test`) ?
fn geom_hit(g: &Geom, x: f64, y: f64, tol: f32) -> bool {
    if g.rings.is_empty() {
        hit_outline(
            &world_outline(&g.transform, &g.outline),
            x as f32,
            y as f32,
            tol,
        )
    } else {
        fill_hit(&g.transform, &g.rings, x as f32, y as f32, tol)
    }
}

impl Document {
    pub fn stroke_points(&self, id: &str) -> Option<Vec<InkPoint>> {
        let txn = self.read();
        let (_, e) = self.find_map(&txn, id)?;
        read_stroke(&txn, &e).map(|(_, _, p)| p)
    }

    pub fn outline(&self, id: &str) -> Option<Vec<f32>> {
        let txn = self.read();
        let (_, e) = self.find_map(&txn, id)?;
        let (_, style, pts) = read_stroke(&txn, &e)?;
        Some(
            self.cached_outline(id, &style, &pts, constant_ink(&txn, &e))
                .to_vec(),
        )
    }

    /// Anneaux locaux d'un `fill` (C8, Q12) : `[n, x0, y0, …]` par anneau, extérieur d'abord ; `None` pour tout autre
    /// élément, un `fill` mal formé ou un id inconnu (patron `outline`).
    pub fn fill_rings(&self, id: &str) -> Option<Vec<f32>> {
        let txn = self.read();
        let (_, e) = self.find_map(&txn, id)?;
        let f = read_fill(&txn, &e)?;
        let mut out = Vec::new();
        for r in &f.rings {
            out.push((r.len() / 2) as f32);
            out.extend(r.iter().map(|v| *v as f32));
        }
        Some(out)
    }

    /// Éléments (cartes) de la page, du dessous vers le dessus ; page inconnue : aucun.
    fn page_maps<T: ReadTxn>(&self, txn: &T, page: &str) -> Vec<MapRef> {
        let Some(elements) = self.page_elements(txn, page) else {
            return Vec::new();
        };
        elements
            .iter(txn)
            .filter_map(|o| match o {
                Out::YMap(e) => Some(e),
                _ => None,
            })
            .collect()
    }

    /// Éléments de la page, du dessous vers le dessus ; `strokes_only` : traits seuls (gomme, D12).
    fn geoms(&self, page: &str, strokes_only: bool) -> Vec<Geom> {
        let txn = self.read();
        self.page_maps(&txn, page)
            .into_iter()
            .filter(|e| {
                !strokes_only || out_string(e.get(&txn, "kind")).as_deref() == Some("stroke")
            })
            .filter_map(|e| self.element_geom(&txn, &e))
            .collect()
    }

    /// Élément le plus haut sous (x, y) monde, à `tol` près, `tol` en unités monde
    /// (constat 1 de T60) : le contour est porté en monde et la distance aux arêtes s'y mesure, exacte pour toute
    /// matrice (échelle anisotrope, cisaillement), là où diviser `tol` par un seul facteur d'échelle ne l'est pas. Le
    /// test « dedans » (pair-impair) ne dépend pas du repère.
    /// OG73 (D13) : la collision suit le dessin, quel que soit le rang : les `fill` `cells`, peints sous tout, sont
    /// essayés après tous les autres éléments ; sans cases, l'ordre est celui d'avant.
    pub fn hit_test(&self, page: &str, x: f64, y: f64, tol: f32) -> Option<String> {
        self.top_hit(page, x, y, tol, None)
    }

    /// Premier élément non creux sous (x, y) monde (gomme, OH51, H18) : `hit_test`, sauf qu'une forme remplissable sans
    /// fond n'arrête la recherche que si le point est sur son trait (`edge_hit` à `edge` près) ; dans son intérieur, la
    /// recherche continue vers le dessous.
    pub fn hit_test_solid(
        &self,
        page: &str,
        x: f64,
        y: f64,
        tol: f32,
        edge: f32,
    ) -> Option<String> {
        self.top_hit(page, x, y, tol, Some(edge))
    }

    /// `hit_test` (`edge` absent) et `hit_test_solid` : géométries lues du dessus, arrêt au premier élément trouvé ; les
    /// ensembles de cases (OG73, D13), gardés au passage, sont essayés ensuite, du haut vers le bas.
    fn top_hit(&self, page: &str, x: f64, y: f64, tol: f32, edge: Option<f32>) -> Option<String> {
        let txn = self.read();
        let mut cells = Vec::new();
        self.page_maps(&txn, page)
            .iter()
            .rev()
            .find_map(|e| {
                let g = self.element_geom(&txn, e)?;
                if g.cells {
                    cells.push(g);
                    return None;
                }
                let hollow = || {
                    edge.is_some_and(|edge| {
                        read_shape(&txn, e).is_some_and(|s| {
                            s.fillable()
                                && s.fill.is_none()
                                && !shape_edge_hit(&s, &g.transform, x, y, edge)
                        })
                    })
                };
                (geom_hit(&g, x, y, tol) && !hollow()).then_some(g.id)
            })
            .or_else(|| {
                cells
                    .into_iter()
                    .find(|g| geom_hit(g, x, y, tol))
                    .map(|g| g.id)
            })
    }

    /// Traits touchés par un chemin (gomme d'objet, aperçu D38), dans l'ordre d'empilement ; chemin et `radius` en
    /// unités monde (T63), comme `Erase`.
    pub fn hit_test_path(&self, page: &str, path: &[f32], radius: f32) -> Vec<String> {
        self.geoms(page, true)
            .into_iter()
            .filter(|g| path_hits_stroke(&g.transform, &g.outline, path, radius))
            .map(|g| g.id)
            .collect()
    }

    /// Éléments entièrement inclus dans le rectangle monde (D15).
    pub fn ids_in_rect(&self, page: &str, rect: Bounds) -> Vec<String> {
        self.geoms(page, false)
            .into_iter()
            .filter(|g| g.world_bounds().is_some_and(|b| rect.contains(&b)))
            .map(|g| g.id)
            .collect()
    }

    /// Boîte monde du contour d'un élément déjà en main, sans recherche par `id` (cases liées d'un tableau).
    pub(crate) fn element_bounds<T: ReadTxn>(&self, txn: &T, e: &MapRef) -> Option<Bounds> {
        self.element_geom(txn, e)?.world_bounds()
    }

    /// Union des boîtes monde que `rule` donne aux éléments `ids` ; ids inconnus ignorés, `None` si aucun.
    fn union_of<T: ReadTxn>(
        &self,
        txn: &T,
        ids: &[String],
        rule: impl Fn(&MapRef) -> Option<Bounds>,
    ) -> Option<Bounds> {
        ids.iter()
            .filter_map(|id| self.find_map(txn, id))
            .filter_map(|(_, e)| rule(&e))
            .reduce(Bounds::union)
    }

    /// Boîte monde englobant les contours des éléments ; ids inconnus ignorés, `None` si aucun.
    pub fn bounds(&self, ids: &[String]) -> Option<Bounds> {
        let txn = self.read();
        self.union_of(&txn, ids, |e| self.element_bounds(&txn, e))
    }

    /// Boîte d'accroche d'un élément : une forme compte sa boîte géométrique, sans l'épaisseur du trait.
    /// Jamais recopiée dans ses appelants : `read_form` y pèserait deux fois dans le module Wasm.
    #[inline(never)]
    fn element_snap_box<T: ReadTxn>(&self, txn: &T, e: &MapRef) -> Option<Bounds> {
        match read_form(txn, e)? {
            Form::Shape { transform, shape } => {
                world_bounds(&transform, &box_polygon(shape.w, shape.h))
            }
            form => self.form_geom(txn, e, form)?.world_bounds(),
        }
    }

    /// Boîte d'accroche (G7, HG6) : comme `bounds`, mais une forme compte sa boîte géométrique (0, 0)-(w, h) placée par
    /// sa transformation, sans l'épaisseur du trait ; texte, image, élément inconnu : leur boîte ; trait : son contour.
    pub fn snap_box(&self, ids: &[String]) -> Option<Bounds> {
        let txn = self.read();
        self.union_of(&txn, ids, |e| self.element_snap_box(&txn, e))
    }

    /// OT70 : boîtes d'accroche des objets de la page qui touchent `view`, repères d'alignement d'un geste qui emporte
    /// `moving`. Un groupe compte pour une boîte. Écartés : traits à main levée et remplissages (hors d'un groupe qui a
    /// un objet), objets cachés (opacité 0), ce qui bouge avec le geste (groupe entamé, objet logé dans un tableau
    /// déplacé, ligne liée à un objet déplacé). Un trait libre n'est jamais lu au-delà de son genre et de son groupe.
    /// Les cadres, sans forme pour le cœur, sont ajoutés par la page.
    pub fn guide_boxes(&self, page: &str, view: Bounds, moving: &[String]) -> Vec<Bounds> {
        /// Un groupe, ou un objet seul (`id` absent).
        struct Unit {
            id: Option<String>,
            members: Vec<MapRef>,
            object: bool,
            moves: bool,
        }
        let txn = self.read();
        let moving: HashSet<&str> = moving.iter().map(String::as_str).collect();
        let has = |id: Option<String>| id.is_some_and(|id| moving.contains(id.as_str()));
        let mut units: Vec<Unit> = Vec::new();
        for e in self.page_maps(&txn, page) {
            let kind = out_string(e.get(&txn, "kind"));
            let ink = matches!(kind.as_deref(), Some(k) if k == "stroke" || k == FILL_KIND);
            let id = read_group(&txn, &e).map(|mut g| g.swap_remove(0));
            if ink && id.is_none() {
                continue;
            }
            let moves = has(out_string(e.get(&txn, "id")))
                || has(read_cell_link(&txn, &e).map(|[table, _, _]| table))
                || has(read_binding(&txn, &e, End::Start).map(|b| b.id))
                || has(read_binding(&txn, &e, End::End).map(|b| b.id));
            let hidden = out_small_int(e.get(&txn, "opacity"), 100.0) == Some(0.0);
            // Les membres d'un groupe se suivent presque toujours : le dernier d'abord.
            let at = match &id {
                Some(_) => units.iter().rposition(|u| u.id == id),
                None => None,
            };
            let at = at.unwrap_or_else(|| {
                units.push(Unit {
                    id,
                    members: Vec::new(),
                    object: false,
                    moves: false,
                });
                units.len() - 1
            });
            let unit = &mut units[at];
            unit.moves |= moves;
            if !hidden {
                unit.object |= !ink;
                unit.members.push(e);
            }
        }
        units
            .iter()
            .filter(|u| u.object && !u.moves)
            .filter_map(|u| {
                u.members
                    .iter()
                    .filter_map(|e| self.element_snap_box(&txn, e))
                    .reduce(Bounds::union)
            })
            .filter(|b| b.x1 >= view.x0 && b.x0 <= view.x1 && b.y1 >= view.y0 && b.y0 <= view.y1)
            .collect()
    }
}

/// Cible d'accroche (OG12, n° 17, 18) : objet accrochable, rapport de sa boîte, sur le contour ou dedans, et ses quatre
/// ancres monde (milieux des côtés, sans écart).
#[derive(Debug, Clone, PartialEq, serde::Serialize)]
#[serde(rename_all = "camelCase")]
pub struct BindHit {
    pub id: String,
    pub fixed: [f64; 2],
    pub on_outline: bool,
    pub anchors: [[f64; 2]; 4],
}

/// Point du contour le plus proche de `q` (local), sa distance locale, et `q` dedans.
fn nearest_outline(b: &BindBox, q: (f64, f64)) -> ((f64, f64), f64, bool) {
    // OG12 lot 2a (n° 33) : losange, point le plus proche sur ses quatre arêtes.
    if b.outline == Outline::Diamond {
        let (cx, cy) = (b.w / 2.0, b.h / 2.0);
        let v = [(cx, 0.0), (b.w, cy), (cx, b.h), (0.0, cy)];
        let mut best = (v[0], f64::INFINITY);
        for i in 0..4 {
            let (a, c) = (v[i], v[(i + 1) % 4]);
            let (ex, ey) = (c.0 - a.0, c.1 - a.1);
            let t = (((q.0 - a.0) * ex + (q.1 - a.1) * ey) / (ex * ex + ey * ey)).clamp(0.0, 1.0);
            let p = (a.0 + t * ex, a.1 + t * ey);
            let dist = (q.0 - p.0).hypot(q.1 - p.1);
            if dist < best.1 {
                best = (p, dist);
            }
        }
        let inside = (q.0 - cx).abs() / cx + (q.1 - cy).abs() / cy <= 1.0;
        return (best.0, best.1, inside);
    }
    if b.outline == Outline::Ellipse {
        let (cx, cy) = (b.w / 2.0, b.h / 2.0);
        let r = (((q.0 - cx) / cx).powi(2) + ((q.1 - cy) / cy).powi(2)).sqrt();
        let p = if r < 1e-12 {
            (cx, 0.0)
        } else {
            (cx + (q.0 - cx) / r, cy + (q.1 - cy) / r)
        };
        return (p, (q.0 - p.0).hypot(q.1 - p.1), r <= 1.0);
    }
    let inside = (0.0..=b.w).contains(&q.0) && (0.0..=b.h).contains(&q.1);
    let p = if inside {
        let d = [q.1, b.w - q.0, b.h - q.1, q.0];
        match (0..4).min_by(|i, j| d[*i].total_cmp(&d[*j])).unwrap_or(0) {
            0 => (q.0, 0.0),
            1 => (b.w, q.1),
            2 => (q.0, b.h),
            _ => (0.0, q.1),
        }
    } else {
        (q.0.clamp(0.0, b.w), q.1.clamp(0.0, b.h))
    };
    (p, (q.0 - p.0).hypot(q.1 - p.1), inside)
}

impl Document {
    /// Requête voisine de `hit_test` (OG12, n° 17) : mêmes lecteurs de boîte, par `bind_box` (objets accrochables seuls) ;
    /// le plus petit objet qui contient le point passe devant le plus proche du contour (à `tol` monde près) s'il est plus
    /// petit que lui ; près du contour, le rapport est projeté sur le contour.
    pub fn bind_target(&self, page: &str, x: f64, y: f64, tol: f32) -> Option<BindHit> {
        struct Cand {
            area: f64,
            dist: f64,
            contains: bool,
            near: bool,
            hit: BindHit,
        }
        let txn = self.read();
        let elements = self.page_elements(&txn, page)?;
        let mut cands: Vec<Cand> = Vec::new();
        for o in elements.iter(&txn) {
            let Out::YMap(e) = o else { continue };
            let Some(b) = bind_box(&txn, &e) else {
                continue;
            };
            let Some(inv) = invert(&b.t) else { continue };
            let q = apply_transform(&inv, x, y);
            let scale = (b.t[0] * b.t[3] - b.t[1] * b.t[2]).abs().sqrt().max(1e-12);
            let (p, d_local, contains) = nearest_outline(&b, q);
            let near = d_local * scale <= f64::from(tol);
            if !near && !contains {
                continue;
            }
            let fixed = if near {
                [p.0 / b.w, p.1 / b.h]
            } else {
                [q.0 / b.w, q.1 / b.h]
            };
            let anchors = ANCHOR_RATIOS.map(|r| {
                let (ax, ay) = apply_transform(&b.t, r[0] * b.w, r[1] * b.h);
                [ax, ay]
            });
            cands.push(Cand {
                area: b.w * b.h * scale * scale,
                dist: d_local * scale,
                contains,
                near,
                hit: BindHit {
                    id: b.id.clone(),
                    fixed,
                    on_outline: near,
                    anchors,
                },
            });
        }
        let inside = cands
            .iter()
            .filter(|c| c.contains)
            .min_by(|a, b| a.area.total_cmp(&b.area));
        let nearest = cands
            .iter()
            .filter(|c| c.near)
            .min_by(|a, b| a.dist.total_cmp(&b.dist));
        let pick = match (inside, nearest) {
            (Some(i), Some(n)) => {
                if i.area < n.area || i.hit.id == n.hit.id {
                    i
                } else {
                    n
                }
            }
            (Some(i), None) => i,
            (None, Some(n)) => n,
            (None, None) => return None,
        };
        Some(pick.hit.clone())
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::commands::{Command, EraseMode};
    use crate::element::Look;
    use crate::element::StrokeStyle;
    use crate::ink::outline::{outline as ink_outline, InkStyle};

    fn pen() -> StrokeStyle {
        StrokeStyle {
            color: "#000000".into(),
            width: 4.0,
        }
    }

    /// a : horizontale y = 100, x de 100 à 500 ; b (au-dessus) : verticale x = 300, y de 50 à 150.
    fn setup() -> (Document, String, String, String) {
        let mut d = Document::blank();
        let p = d.page_ids()[0].clone();
        let a: Vec<f32> = (0..=40)
            .flat_map(|i| [100.0 + i as f32 * 10.0, 100.0, 0.5])
            .collect();
        let b: Vec<f32> = (0..=10)
            .flat_map(|i| [300.0, 50.0 + i as f32 * 10.0, 0.5])
            .collect();
        let ia = d
            .apply(Command::CommitStroke {
                page: p.clone(),
                points: a,
                style: pen(),
                look: Look::default(),
                cell: None,
            })
            .expect("a")
            .ids[0]
            .clone();
        let ib = d
            .apply(Command::CommitStroke {
                page: p.clone(),
                points: b,
                style: pen(),
                look: Look::default(),
                cell: None,
            })
            .expect("b")
            .ids[0]
            .clone();
        (d, p, ia, ib)
    }

    #[test]
    fn hit_test_returns_topmost() {
        let (d, p, _a, b) = setup();
        assert_eq!(d.hit_test(&p, 300.0, 100.0, 2.0), Some(b));
    }

    #[test]
    fn hit_test_misses_empty_area() {
        let (d, p, _a, _b) = setup();
        assert_eq!(d.hit_test(&p, 900.0, 900.0, 6.0), None);
    }

    #[test]
    fn hit_test_path_lists_touched() {
        let (d, p, a, _b) = setup();
        assert_eq!(
            d.hit_test_path(&p, &[150.0, 90.0, 150.0, 110.0], 3.0),
            vec![a]
        );
    }

    #[test]
    fn hit_test_on_unknown_page_is_empty() {
        let (d, _p, _a, _b) = setup();
        assert_eq!(d.hit_test("nope", 300.0, 100.0, 2.0), None);
        assert!(d
            .hit_test_path("nope", &[150.0, 90.0, 150.0, 110.0], 3.0)
            .is_empty());
    }

    #[test]
    fn ids_in_rect_requires_full_inclusion() {
        let (d, p, a, b) = setup();
        let all = d.ids_in_rect(
            &p,
            Bounds {
                x0: 0.0,
                y0: 0.0,
                x1: 1000.0,
                y1: 1000.0,
            },
        );
        assert_eq!(all, vec![a, b.clone()]);
        assert_eq!(
            d.ids_in_rect(
                &p,
                Bounds {
                    x0: 250.0,
                    y0: 0.0,
                    x1: 350.0,
                    y1: 200.0
                }
            ),
            vec![b]
        );
        assert!(d
            .ids_in_rect(
                &p,
                Bounds {
                    x0: 0.0,
                    y0: 0.0,
                    x1: 350.0,
                    y1: 120.0
                }
            )
            .is_empty());
    }

    #[test]
    fn bounds_covers_strokes() {
        let (d, _p, a, _b) = setup();
        let bx = d.bounds(&[a]).expect("boîte");
        assert!(bx.x0 <= 100.0 && bx.x1 >= 495.0, "{bx:?}");
        assert!(bx.y0 < 100.0 && bx.y1 > 100.0, "{bx:?}");
        assert!(
            bx.x0 > 80.0 && bx.x1 < 520.0 && bx.y0 > 80.0 && bx.y1 < 120.0,
            "boîte trop large : {bx:?}"
        );
        assert_eq!(d.bounds(&[]), None);
    }

    #[test]
    fn outline_and_points_are_local() {
        let (d, _p, a, _b) = setup();
        let pts = d.stroke_points(&a).expect("points");
        assert_eq!((pts[0].x, pts[0].y), (0.0, 0.0));
        let o = d.outline(&a).expect("contour");
        let finite: Vec<&[f32; 2]> = o
            .as_chunks::<2>()
            .0
            .iter()
            .filter(|c| c[0].is_finite())
            .collect();
        assert!(!finite.is_empty());
        assert!(
            finite.iter().all(|c| c[0] > -20.0 && c[0] < 420.0),
            "contour hors du repère local"
        );
    }

    #[test]
    fn reads_open_no_write_transaction() {
        let (d, p, a, b) = setup();
        let n = crate::commands::tests::writes(&d);
        let _ = d.stroke_points(&a);
        let _ = d.outline(&a);
        let _ = d.hit_test(&p, 300.0, 100.0, 2.0);
        let _ = d.hit_test_path(&p, &[150.0, 90.0, 150.0, 110.0], 3.0);
        let _ = d.ids_in_rect(
            &p,
            Bounds {
                x0: 0.0,
                y0: 0.0,
                x1: 1000.0,
                y1: 1000.0,
            },
        );
        let _ = d.bounds(&[a, b]);
        assert_eq!(n.since(), 0);
    }

    #[test]
    fn hit_test_path_computes_each_outline_once() {
        let (d, p, a, _b) = setup();
        let before = d.outline_cache_misses();
        let path = [150.0, 90.0, 150.0, 110.0];
        assert_eq!(d.hit_test_path(&p, &path, 3.0), vec![a.clone()]);
        assert_eq!(
            d.outline_cache_misses() - before,
            2,
            "un calcul par trait au premier appel"
        );
        for _ in 0..5 {
            assert_eq!(d.hit_test_path(&p, &path, 3.0), vec![a.clone()]);
        }
        assert_eq!(
            d.outline_cache_misses() - before,
            2,
            "aucun recalcul aux appels suivants (aperçu D38 à chaque image)"
        );
    }

    #[test]
    fn outline_hit_test_and_bounds_share_the_cache() {
        let (d, p, a, b) = setup();
        let o = d.outline(&a).expect("contour");
        let _ = d.outline(&b);
        let m = d.outline_cache_misses();
        assert_eq!(m, 2);
        let _ = d.hit_test(&p, 300.0, 100.0, 2.0);
        let _ = d.ids_in_rect(
            &p,
            Bounds {
                x0: 0.0,
                y0: 0.0,
                x1: 1000.0,
                y1: 1000.0,
            },
        );
        let _ = d.bounds(&[a.clone(), b]);
        assert_eq!(
            d.outline_cache_misses(),
            m,
            "rendu, collision et boîte lisent le même cache"
        );
        let pts = d.stroke_points(&a).expect("points");
        let exact = ink_outline(
            &pts,
            &InkStyle {
                width: 4.0,
                constant: false,
            },
        );
        let bits = |v: &[f32]| v.iter().map(|x| x.to_bits()).collect::<Vec<u32>>();
        assert_eq!(
            bits(&o),
            bits(&exact),
            "le cache rend le contour exact (bit à bit)"
        );
    }

    #[test]
    fn cache_follows_partial_erase_and_undo_redo() {
        let (mut d, p, a, _b) = setup();
        let left_probe = [150.0, 90.0, 150.0, 110.0];
        let cut_probe = [200.0, 95.0, 200.0, 105.0];
        assert_eq!(d.hit_test_path(&p, &left_probe, 3.0), vec![a.clone()]);
        assert_eq!(d.hit_test_path(&p, &cut_probe, 1.0), vec![a.clone()]);
        let ch = d
            .apply(Command::Erase {
                page: p.clone(),
                path: vec![200.0, 80.0, 200.0, 120.0],
                radius: 5.0,
                mode: EraseMode::Partial,
            })
            .expect("gomme partielle");
        assert_eq!(ch.removed, vec![a.clone()]);
        assert_eq!(ch.ids.len(), 2, "a coupé en deux morceaux");
        let left = d.hit_test_path(&p, &left_probe, 3.0);
        assert_eq!(left.len(), 1);
        assert!(
            ch.ids.contains(&left[0]),
            "le morceau gauche, jamais l'ancien trait : {left:?}"
        );
        assert!(
            d.hit_test_path(&p, &cut_probe, 1.0).is_empty(),
            "plus rien sous la coupe"
        );
        assert!(d.undo());
        assert_eq!(d.hit_test_path(&p, &left_probe, 3.0), vec![a.clone()]);
        assert_eq!(
            d.hit_test_path(&p, &cut_probe, 1.0),
            vec![a.clone()],
            "annuler : le trait entier revient"
        );
        assert!(d.redo());
        assert!(
            d.hit_test_path(&p, &cut_probe, 1.0).is_empty(),
            "rétablir : la coupe revient"
        );
    }

    #[test]
    fn removed_ids_leave_the_cache() {
        let (mut d, p, a, _b) = setup();
        let _ = d.hit_test_path(&p, &[0.0, 0.0, 1000.0, 1000.0], 3.0);
        assert_eq!(d.outline_cache_len(), 2);
        d.apply(Command::Delete { ids: vec![a] })
            .expect("suppression");
        assert_eq!(d.outline_cache_len(), 1);
    }

    #[test]
    fn object_erase_uses_the_cache() {
        let (mut d, p, a, _b) = setup();
        let path = vec![150.0, 90.0, 150.0, 110.0];
        let _ = d.hit_test_path(&p, &path, 3.0);
        let m = d.outline_cache_misses();
        let ch = d
            .apply(Command::Erase {
                page: p.clone(),
                path,
                radius: 3.0,
                mode: EraseMode::Object,
            })
            .expect("gomme d'objet");
        assert_eq!(ch.removed, vec![a]);
        assert_eq!(
            d.outline_cache_misses(),
            m,
            "la commande reprend les contours de l'aperçu"
        );
    }

    /// Mesure (relecture T12, cache T17) : premier appel (contours calculés) et suivant (servis par le cache) ;
    /// `cargo test -p roomboard-core --release --lib -- --ignored --nocapture hit_test_path_cost` affiche les temps.
    #[test]
    #[ignore = "mesure de coût, lancée à la main"]
    fn hit_test_path_cost_for_thousand_strokes() {
        let mut d = Document::blank();
        let p = d.page_ids()[0].clone();
        for i in 0..1000 {
            let y = (i % 50) as f32 * 20.0;
            let pts: Vec<f32> = (0..20)
                .flat_map(|k| [k as f32 * 5.0, y + k as f32, 0.5])
                .collect();
            d.apply(Command::CommitStroke {
                page: p.clone(),
                points: pts,
                style: pen(),
                look: Look::default(),
                cell: None,
            })
            .expect("commit");
        }
        let start = std::time::Instant::now();
        let hits = d.hit_test_path(&p, &[50.0, 0.0, 50.0, 1000.0], 5.0);
        let first = start.elapsed();
        let start = std::time::Instant::now();
        let again = d.hit_test_path(&p, &[60.0, 0.0, 60.0, 1000.0], 5.0);
        eprintln!(
            "hit_test_path, 1000 traits : premier appel {first:?} ({} touchés), suivant {:?} ({} touchés)",
            hits.len(),
            start.elapsed(),
            again.len()
        );
    }

    use crate::shape::ShapeKind;

    fn rect_at(d: &mut Document, p: &str, c: [f64; 4]) -> String {
        d.apply(Command::AddShape {
            page: p.into(),
            shape: ShapeKind::Rect,
            x0: c[0],
            y0: c[1],
            x1: c[2],
            y1: c[3],
            style: pen(),
            fill: None,
            look: Look::default(),
            line: crate::linear::LineInit::default(),
        })
        .expect("rect")
        .ids[0]
            .clone()
    }

    #[test]
    fn hit_test_finds_shape_interior() {
        let mut d = Document::blank();
        let p = d.page_ids()[0].clone();
        let id = rect_at(&mut d, &p, [600.0, 600.0, 800.0, 700.0]);
        assert_eq!(
            d.hit_test(&p, 700.0, 650.0, 1.0),
            Some(id),
            "intérieur sans remplissage (CL4-7)"
        );
        assert_eq!(d.hit_test(&p, 900.0, 650.0, 1.0), None);
    }

    fn scaled(d: &mut Document, p: &str, kind: ShapeKind, c: [f64; 4], m: Transform) -> String {
        let id = d
            .apply(Command::AddShape {
                page: p.into(),
                shape: kind,
                x0: c[0],
                y0: c[1],
                x1: c[2],
                y1: c[3],
                style: pen(),
                fill: None,
                look: Look::default(),
                line: crate::linear::LineInit::default(),
            })
            .expect("forme")
            .ids[0]
            .clone();
        d.apply(Command::Transform {
            ids: vec![id.clone()],
            matrix: m,
        })
        .expect("échelle");
        id
    }

    /// Constat 1 de T60 : `tol` est en unités monde. Le patron écarté (point ramené en
    /// local, `tol` appliquée en local) prendrait le clic à 20 du bord à ×4 et raterait la ligne à 2,9 à ×0,05.
    #[test]
    fn hit_test_tolerance_is_in_world_units_under_scale() {
        let mut d = Document::blank();
        let p = d.page_ids()[0].clone();
        let big = scaled(
            &mut d,
            &p,
            ShapeKind::Rect,
            [0.0, 0.0, 100.0, 50.0],
            [4.0, 0.0, 0.0, 4.0, 0.0, 0.0],
        );
        assert_eq!(d.hit_test(&p, 412.0, 100.0, 6.0), Some(big.clone()));
        assert_eq!(d.hit_test(&p, 428.0, 100.0, 6.0), None, "20 du bord à ×4");
        d.apply(Command::Delete { ids: vec![big] })
            .expect("retrait");
        let thin = scaled(
            &mut d,
            &p,
            ShapeKind::Line,
            [0.0, 0.0, 1000.0, 0.0],
            [0.05, 0.0, 0.0, 0.05, 0.0, 0.0],
        );
        assert_eq!(
            d.hit_test(&p, 25.0, 3.0, 6.0),
            Some(thin.clone()),
            "ligne à ×0,05 prise à 2,9"
        );
        assert_eq!(d.hit_test(&p, 25.0, 10.0, 6.0), None);
        d.apply(Command::Delete { ids: vec![thin] })
            .expect("retrait");
        let flat = scaled(
            &mut d,
            &p,
            ShapeKind::Rect,
            [0.0, 0.0, 100.0, 50.0],
            [4.0, 0.0, 0.0, 0.25, 0.0, 0.0],
        );
        assert_eq!(
            d.hit_test(&p, 200.0, 18.0, 6.0),
            Some(flat.clone()),
            "anisotrope : 5 au-dessus du bord monde"
        );
        assert_eq!(
            d.hit_test(&p, 428.0, 6.0, 6.0),
            None,
            "anisotrope : 20 à droite"
        );
    }

    /// Trait horizontal y = 0, x de 100 à 500 (un point tous les 10), épaisseur 4, puis la matrice `m`.
    fn scaled_stroke(m: Transform) -> (Document, String, String) {
        let mut d = Document::blank();
        let p = d.page_ids()[0].clone();
        let pts: Vec<f32> = (0..=40)
            .flat_map(|i| [100.0 + i as f32 * 10.0, 0.0, 0.5])
            .collect();
        let id = d
            .apply(Command::CommitStroke {
                page: p.clone(),
                points: pts,
                style: pen(),
                look: Look::default(),
                cell: None,
            })
            .expect("trait")
            .ids[0]
            .clone();
        d.apply(Command::Transform {
            ids: vec![id.clone()],
            matrix: m,
        })
        .expect("échelle");
        (d, p, id)
    }

    /// T63 : le rayon de `hit_test_path` et de la gomme (d'objet et partielle) est en unités monde, l'épaisseur du trait
    /// suit sa matrice. Le patron écarté (chemin ramené en local, rayon appliqué en local) mordrait à 20 du trait à ×4
    /// (5 en local) et raterait le trait à 4 à ×0,05 (80 en local).
    #[test]
    fn eraser_radius_is_in_world_units_under_scale() {
        let cases: [(Transform, f32, f32, f32); 2] = [
            ([4.0, 0.0, 0.0, 4.0, 0.0, 0.0], 1200.0, 9.0, 20.0),
            ([0.05, 0.0, 0.0, 0.05, 0.0, 0.0], 15.0, 4.0, 6.0),
        ];
        for (m, x, near, far) in cases {
            for (y, touched) in [(near, true), (far, false)] {
                let (d, p, id) = scaled_stroke(m);
                let want = if touched { vec![id.clone()] } else { vec![] };
                assert_eq!(
                    d.hit_test_path(&p, &[x, y], 5.0),
                    want,
                    "hit_test_path ×{} à {y}",
                    m[0]
                );
                for mode in [EraseMode::Object, EraseMode::Partial] {
                    let (mut d, p, id) = scaled_stroke(m);
                    let c = d
                        .apply(Command::Erase {
                            page: p,
                            path: vec![x, y],
                            radius: 5.0,
                            mode,
                        })
                        .expect("gomme");
                    let want = if touched { vec![id] } else { vec![] };
                    assert_eq!(c.removed, want, "Erase ×{} à {y}", m[0]);
                }
            }
        }
    }

    /// T63 : sous une matrice anisotrope, aucun rayon local n'est exact ; `hit_test_path` mesure en monde, sur le contour
    /// porté en monde (comme `hit_test`). Trait à [4, 0, 0, 0,25] : demi-épaisseur monde verticale ≤ 0,5. Diviser le rayon
    /// par la racine du déterminant (1) ou par la plus grande valeur singulière raterait le trait à 5 ; la gomme partielle
    /// coupe avec la plus petite demi-épaisseur monde (0,25 × 2) : touché à 5, pas à 5,6.
    #[test]
    fn eraser_measures_in_world_under_anisotropic_scale() {
        let m = [4.0, 0.0, 0.0, 0.25, 0.0, 0.0];
        let (d, p, id) = scaled_stroke(m);
        assert_eq!(d.hit_test_path(&p, &[1200.0, 5.0], 5.0), vec![id.clone()]);
        assert_eq!(
            d.hit_test_path(&p, &[1200.0, 5.6], 5.0),
            Vec::<String>::new()
        );
        for (y, touched) in [(5.0, true), (5.6, false)] {
            let (mut d, p, id) = scaled_stroke(m);
            let c = d
                .apply(Command::Erase {
                    page: p,
                    path: vec![1200.0, y],
                    radius: 5.0,
                    mode: EraseMode::Partial,
                })
                .expect("gomme");
            assert_eq!(c.removed.is_empty(), !touched, "partielle à {y}");
            if touched {
                assert_eq!(c.removed, vec![id]);
            }
        }
    }

    /// T65 : la gomme partielle sous échelle anisotrope ramène les morceaux en local par `inv` ; leur position MONDE
    /// reste celle du trait d'origine (un oubli de `inv` les porterait à ×4 en x). Trait monde x de 400 à 2000, gommé
    /// en 1200 (rayon 5) : le morceau de gauche finit près de 1195, celui de droite commence près de 1205.
    #[test]
    fn partial_erase_keeps_pieces_in_place_under_anisotropic_scale() {
        let (mut d, p, id) = scaled_stroke([4.0, 0.0, 0.0, 0.25, 0.0, 0.0]);
        let c = d
            .apply(Command::Erase {
                page: p,
                path: vec![1200.0, 0.0],
                radius: 5.0,
                mode: EraseMode::Partial,
            })
            .expect("gomme");
        assert_eq!(c.removed, vec![id]);
        assert_eq!(c.ids.len(), 2, "deux morceaux");
        let mut bs: Vec<Bounds> = c
            .ids
            .iter()
            .map(|i| d.bounds(std::slice::from_ref(i)).expect("bornes"))
            .collect();
        bs.sort_by(|a, b| a.x0.partial_cmp(&b.x0).unwrap());
        let (left, right) = (&bs[0], &bs[1]);
        assert!((left.x0 - 400.0).abs() < 10.0, "{left:?}");
        assert!((left.x1 - 1195.0).abs() < 10.0, "{left:?}");
        assert!((right.x0 - 1205.0).abs() < 10.0, "{right:?}");
        assert!((right.x1 - 2000.0).abs() < 10.0, "{right:?}");
    }

    /// Constats 4 et 5 de T60 : la pointe de flèche est prise et bornée, l'ellipse n'est plus sa boîte.
    #[test]
    fn hit_test_and_bounds_follow_arrow_head_and_ellipse() {
        let mut d = Document::blank();
        let p = d.page_ids()[0].clone();
        let one = [1.0, 0.0, 0.0, 1.0, 0.0, 0.0];
        let arrow = scaled(&mut d, &p, ShapeKind::Arrow, [0.0, 0.0, 100.0, 0.0], one);
        assert_eq!(d.hit_test(&p, 90.0, 4.5, 0.1), Some(arrow.clone()));
        let b = d.bounds(std::slice::from_ref(&arrow)).expect("bornes");
        assert!(
            b.y1 > 5.0 && b.y1 < 5.2 && b.y0 < -5.0 && b.y0 > -5.2,
            "{b:?}"
        );
        d.apply(Command::Delete { ids: vec![arrow] })
            .expect("retrait");
        let ellipse = scaled(&mut d, &p, ShapeKind::Ellipse, [0.0, 0.0, 100.0, 50.0], one);
        assert_eq!(d.hit_test(&p, 1.0, 1.0, 1.0), None, "coin de la boîte");
        assert_eq!(d.hit_test(&p, 50.0, 25.0, 1.0), Some(ellipse.clone()));
        assert_eq!(
            d.bounds(&[ellipse]),
            Some(Bounds {
                x0: -2.0,
                y0: -2.0,
                x1: 102.0,
                y1: 52.0
            })
        );
    }

    #[test]
    fn ids_in_rect_and_bounds_include_shapes() {
        let mut d = Document::blank();
        let p = d.page_ids()[0].clone();
        let id = rect_at(&mut d, &p, [600.0, 600.0, 800.0, 700.0]);
        assert_eq!(
            d.bounds(std::slice::from_ref(&id)),
            Some(Bounds {
                x0: 598.0,
                y0: 598.0,
                x1: 802.0,
                y1: 702.0
            })
        );
        assert_eq!(
            d.ids_in_rect(
                &p,
                Bounds {
                    x0: 590.0,
                    y0: 590.0,
                    x1: 810.0,
                    y1: 710.0
                }
            ),
            vec![id]
        );
        assert!(d
            .ids_in_rect(
                &p,
                Bounds {
                    x0: 600.0,
                    y0: 600.0,
                    x1: 810.0,
                    y1: 710.0
                }
            )
            .is_empty());
    }

    #[test]
    fn hit_test_path_ignores_shapes() {
        let mut d = Document::blank();
        let p = d.page_ids()[0].clone();
        rect_at(&mut d, &p, [600.0, 600.0, 800.0, 700.0]);
        assert!(d
            .hit_test_path(&p, &[600.0, 650.0, 800.0, 650.0], 10.0)
            .is_empty());
    }

    #[test]
    fn bounds_follow_transform() {
        let mut d = Document::blank();
        let p = d.page_ids()[0].clone();
        let id = rect_at(&mut d, &p, [600.0, 600.0, 800.0, 700.0]);
        d.apply(Command::Transform {
            ids: vec![id.clone()],
            matrix: [2.0, 0.0, 0.0, 2.0, 0.0, 0.0],
        })
        .expect("échelle");
        assert_eq!(
            d.bounds(&[id]),
            Some(Bounds {
                x0: 1196.0,
                y0: 1196.0,
                x1: 1604.0,
                y1: 1404.0
            })
        );
    }

    #[test]
    fn hit_test_and_bounds_include_text() {
        let mut d = Document::blank();
        let p = d.page_ids()[0].clone();
        let id = d
            .apply(Command::SetText {
                page: p.clone(),
                id: None,
                x: 100.0,
                y: 200.0,
                content: "Bonjour".into(),
                color: "#000000".into(),
                size: 36.0,
                box_width: 600.0,
                box_height: 45.0,
                spans: None,
                look: Look::default(),
            })
            .expect("texte")
            .ids[0]
            .clone();
        assert_eq!(d.hit_test(&p, 300.0, 220.0, 1.0), Some(id.clone()));
        assert_eq!(
            d.bounds(&[id]),
            Some(Bounds {
                x0: 100.0,
                y0: 200.0,
                x1: 700.0,
                y1: 245.0
            })
        );
    }

    fn fill_doc() -> (Document, String, String, String) {
        let mut d = Document::blank();
        let p = d.page_ids()[0].clone();
        let pts: Vec<f32> = (0..=40)
            .flat_map(|i| [100.0 + i as f32 * 10.0, 100.0, 0.5])
            .collect();
        let s = d
            .apply(Command::CommitStroke {
                page: p.clone(),
                points: pts,
                style: pen(),
                look: Look::default(),
                cell: None,
            })
            .expect("trait")
            .ids[0]
            .clone();
        let f = d
            .insert_fill(
                &p,
                &[
                    vec![100.0, 100.0, 500.0, 100.0, 500.0, 500.0, 100.0, 500.0],
                    vec![250.0, 250.0, 250.0, 270.0, 270.0, 270.0, 270.0, 250.0],
                ],
                "#facc15",
            )
            .expect("fill")
            .ids[0]
            .clone();
        (d, p, s, f)
    }

    /// Q13, HC8-4, effet de bord 2 : `fill` touché dedans à plus de `tol` du bord ; trou et bande du bord non ; le trait
    /// du bord, dessous, reste touché ; la gomme d'objet ne vise pas le `fill`. Sous `hit_outline` (« dedans ou à `tol`
    /// d'une arête »), les trois dernières collisions rendraient le `fill`.
    #[test]
    fn fill_is_hit_inside_far_from_edges_only() {
        let (d, p, s, f) = fill_doc();
        assert_eq!(d.hit_test(&p, 300.0, 300.0, 6.0), Some(f.clone()));
        assert_eq!(d.hit_test(&p, 300.0, 102.0, 6.0), Some(s.clone()));
        assert_eq!(d.hit_test(&p, 103.0, 300.0, 6.0), None);
        assert_eq!(d.hit_test(&p, 97.0, 300.0, 6.0), None);
        assert_eq!(d.hit_test(&p, 260.0, 260.0, 6.0), None);
        assert_eq!(d.hit_test(&p, 247.0, 260.0, 6.0), None);
        assert_eq!(
            d.hit_test_path(&p, &[300.0, 300.0, 310.0, 300.0], 6.0),
            Vec::<String>::new()
        );
    }

    /// Q12, Q13 : bornes = anneau extérieur ; anneaux locaux `[n, x, y, …]`, extérieur d'abord ; `None` pour un trait.
    #[test]
    fn fill_bounds_and_rings_are_local() {
        let (d, _, s, f) = fill_doc();
        assert_eq!(
            d.bounds(std::slice::from_ref(&f)),
            Some(Bounds {
                x0: 100.0,
                y0: 100.0,
                x1: 500.0,
                y1: 500.0
            })
        );
        assert_eq!(
            d.fill_rings(&f),
            Some(vec![
                4.0, 0.0, 0.0, 400.0, 0.0, 400.0, 400.0, 0.0, 400.0, 4.0, 150.0, 150.0, 150.0,
                170.0, 170.0, 170.0, 170.0, 150.0,
            ])
        );
        assert_eq!(d.fill_rings(&s), None);
        assert_eq!(d.fill_rings("inconnu"), None);
    }

    /// OG73 (B1) : la boîte d'un ensemble de cases (bornes, rectangle de sélection, accroche) couvre tous ses anneaux,
    /// pas sa seule première case ; la collision vise toujours la case touchée, jamais le vide entre deux cases.
    #[test]
    fn cells_bounds_cover_every_ring() {
        use crate::fill::FillTarget;
        let mut d = Document::blank();
        let p = d.page_ids()[0].clone();
        let sq = |x: f64, y: f64| vec![x, y, x + 40.0, y, x + 40.0, y + 40.0, x, y + 40.0];
        let c = d
            .apply(Command::Fill {
                page: p.clone(),
                target: FillTarget::Cells {
                    id: None,
                    rings: vec![sq(100.0, 100.0), sq(500.0, 400.0)],
                },
                color: Some("#dc2626".into()),
            })
            .expect("cases")
            .ids[0]
            .clone();
        let b = d.bounds(std::slice::from_ref(&c)).expect("bornes");
        assert_eq!([b.x0, b.y0, b.x1, b.y1], [100.0, 100.0, 540.0, 440.0]);
        let around = |x0: f64, y0: f64, x1: f64, y1: f64| Bounds { x0, y0, x1, y1 };
        assert!(d
            .ids_in_rect(&p, around(90.0, 90.0, 150.0, 150.0))
            .is_empty());
        assert_eq!(
            d.ids_in_rect(&p, around(90.0, 90.0, 550.0, 450.0)),
            vec![c.clone()]
        );
        assert_eq!(d.hit_test(&p, 120.0, 120.0, 2.0), Some(c.clone()));
        assert_eq!(d.hit_test(&p, 300.0, 250.0, 2.0), None);
    }

    /// OG73 (B1) après OG40 : la boîte d'accroche (`snap_box`, qui lit `form_geom` sans passer par `element_geom`)
    /// d'un ensemble de cases couvre aussi tous ses anneaux, comme `bounds`, et non sa première case.
    #[test]
    fn cells_snap_box_covers_every_ring() {
        use crate::fill::FillTarget;
        let mut d = Document::blank();
        let p = d.page_ids()[0].clone();
        let sq = |x: f64, y: f64| vec![x, y, x + 40.0, y, x + 40.0, y + 40.0, x, y + 40.0];
        let c = d
            .apply(Command::Fill {
                page: p.clone(),
                target: FillTarget::Cells {
                    id: None,
                    rings: vec![sq(100.0, 100.0), sq(500.0, 400.0)],
                },
                color: Some("#dc2626".into()),
            })
            .expect("cases")
            .ids[0]
            .clone();
        let ids = std::slice::from_ref(&c);
        let s = d.snap_box(ids).expect("accroche");
        assert_eq!([s.x0, s.y0, s.x1, s.y1], [100.0, 100.0, 540.0, 440.0]);
        assert_eq!(Some(s), d.bounds(ids));
    }

    /// OG73 (D13, effet de bord 13) : la collision suit le dessin, quel que soit le rang. Ensemble de cases remonté au
    /// sommet par `Restack` (comme une copie, un collage ou « Premier plan ») : le rectangle dessous reste touché ;
    /// hors du rectangle, la case l'est ; une zone C8 au sommet est touchée avant le rectangle, comme avant. Sous le
    /// seul rang 0 de la création, (150, 150) rendrait l'ensemble.
    #[test]
    fn cells_hit_test_tries_cells_last() {
        use crate::fill::FillTarget;
        let mut d = Document::blank();
        let p = d.page_ids()[0].clone();
        let r = rect_at(&mut d, &p, [100.0, 100.0, 300.0, 300.0]);
        let rings: Vec<Vec<f64>> = [80.0, 160.0, 240.0]
            .iter()
            .flat_map(|y| {
                [80.0, 160.0, 240.0]
                    .iter()
                    .map(move |x| vec![*x, *y, x + 80.0, *y, x + 80.0, y + 80.0, *x, y + 80.0])
            })
            .collect();
        let c = d
            .apply(Command::Fill {
                page: p.clone(),
                target: FillTarget::Cells { id: None, rings },
                color: Some("#dc2626".into()),
            })
            .expect("cases")
            .ids[0]
            .clone();
        assert_eq!(d.element_ids(&p), vec![c.clone(), r.clone()]);
        assert_eq!(d.hit_test(&p, 150.0, 150.0, 2.0), Some(r.clone()));
        d.apply(Command::Restack {
            ids: vec![c.clone()],
            to: 1,
        })
        .expect("au sommet");
        assert_eq!(d.element_ids(&p), vec![r.clone(), c.clone()]);
        assert_eq!(d.hit_test(&p, 150.0, 150.0, 2.0), Some(r.clone()));
        assert_eq!(d.hit_test(&p, 90.0, 200.0, 2.0), Some(c.clone()));
        let z = d
            .insert_fill(
                &p,
                &[vec![200.0, 200.0, 280.0, 200.0, 280.0, 280.0, 200.0, 280.0]],
                "#facc15",
            )
            .expect("zone")
            .ids[0]
            .clone();
        assert_eq!(d.hit_test(&p, 250.0, 250.0, 2.0), Some(z));
        assert_eq!(d.hit_test(&p, 150.0, 150.0, 2.0), Some(r));
        assert_eq!(d.hit_test(&p, 90.0, 200.0, 2.0), Some(c));
    }
}
