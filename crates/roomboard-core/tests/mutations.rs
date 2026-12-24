//! OS10 : le lecteur `.roomboard` face à des fichiers abîmés ou fabriqués, par mutations à graine fixe. Un fichier est
//! refusé, ou bien il s'ouvre, se lit, se modifie, s'annule et s'enregistre sans panique ni gel.
//! Bornes et recherche longue : `aide/hasard.rs`.

use roomboard_core::arrange::ArrangeHow;
use roomboard_core::commands::{Command, EraseMode};
use roomboard_core::document::Document;
use roomboard_core::element::{Look, StrokeStyle};
use roomboard_core::fill::FillTarget;
use roomboard_core::format::{self, SaveMeta};
use roomboard_core::linear::{BindInput, LineInit, LinkDir};
use roomboard_core::query::Bounds;
use roomboard_core::rich_text::TextAttr;
use roomboard_core::shape::ShapeKind;
use roomboard_core::style::StylePatch;
use roomboard_core::table::TableAxis;
use yrs::updates::decoder::Decode;
use yrs::{
    Any, Array, ArrayPrelim, Doc, In, Map, MapPrelim, Number, Out, ReadTxn, StateVector, Text,
    TextPrelim, Transact, Update,
};

#[path = "aide/hasard.rs"]
mod hasard;
use hasard::{mutate_bytes, run, Rng};

const FIXTURES: [&[u8]; 9] = [
    include_bytes!("fixtures/socle-v1.roomboard"),
    include_bytes!("fixtures/image-c5.roomboard"),
    include_bytes!("fixtures/image-c6b-brut.roomboard"),
    include_bytes!("fixtures/pdf-c12.roomboard"),
    include_bytes!("fixtures/tableau-4x3.roomboard"),
    include_bytes!("fixtures/tableau-fusion-ombrage.roomboard"),
    include_bytes!("fixtures/grille-og72.roomboard"),
    include_bytes!("fixtures/grille-pr12.roomboard"),
    include_bytes!("fixtures/element-inconnu.roomboard"),
];

fn style() -> StrokeStyle {
    StrokeStyle {
        color: "#112233".into(),
        width: 4.0,
    }
}

/// Document qui porte un élément de chaque genre éditable, une ligne liée, un groupe et une étape annulée.
fn rich() -> Document {
    let mut d = Document::blank();
    let page = d.page_ids()[0].clone();
    let shape = |d: &mut Document, shape, x: f64, look: Look, line| {
        d.apply(Command::AddShape {
            page: page.clone(),
            shape,
            x0: x,
            y0: 100.0,
            x1: x + 120.0,
            y1: 180.0,
            style: style(),
            fill: Some("#ff0000".into()),
            look,
            line,
        })
        .expect("forme")
        .ids[0]
            .clone()
    };
    let rect = shape(
        &mut d,
        ShapeKind::Rect,
        100.0,
        Look::default(),
        LineInit::default(),
    );
    let elbowed = Look {
        elbowed: Some(true),
        ..Look::default()
    };
    let bound = LineInit {
        start: Some(BindInput {
            id: rect.clone(),
            fx: 1.0,
            fy: 0.5,
        }),
        ..LineInit::default()
    };
    shape(&mut d, ShapeKind::Arrow, 220.0, elbowed, bound);
    let line = shape(
        &mut d,
        ShapeKind::Line,
        500.0,
        Look::default(),
        LineInit::default(),
    );
    d.apply(Command::CommitStroke {
        page: page.clone(),
        points: vec![0.0, 0.0, 0.5, 50.0, 40.0, 0.7, 90.0, 10.0, 0.2],
        style: style(),
        look: Look::default(),
        cell: None,
    })
    .expect("trait");
    set_text(&mut d, &page, None, "Le chat 🐱 noir").expect("texte");
    d.apply(Command::AddTable {
        page: page.clone(),
        x: 700.0,
        y: 300.0,
        cols: 3,
        rows: 3,
        col_width: 80.0,
        row_height: 40.0,
        color: "#000000".into(),
        size: 20.0,
    })
    .expect("tableau");
    d.apply(Command::Group {
        ids: vec![rect, line],
    })
    .expect("groupe");
    d.apply(Command::AddPage {
        after: None,
        mode: None,
    })
    .expect("page");
    d.undo();
    d
}

fn set_text(
    d: &mut Document,
    page: &str,
    id: Option<String>,
    content: &str,
) -> Option<Vec<String>> {
    d.apply(Command::SetText {
        page: page.into(),
        id,
        x: 300.0,
        y: 500.0,
        content: content.into(),
        color: "#000000".into(),
        size: 36.0,
        box_width: 600.0,
        box_height: 45.0,
        spans: None,
        look: Look::default(),
    })
    .ok()
    .map(|c| c.ids)
}

fn read_all(d: &Document) {
    let view = Bounds {
        x0: 0.0,
        y0: 0.0,
        x1: 1920.0,
        y1: 1080.0,
    };
    for p in d.page_ids() {
        let _ = (d.page(&p), d.element_kinds(&p), d.ids_in_rect(&p, view));
        let ids = d.element_ids(&p);
        for id in &ids {
            let _ = d.element(id);
            let _ = (d.outline(id), d.stroke_points(id), d.fill_rings(id));
            let _ = d.edge_hit(id, 100.0, 100.0, 3.0);
        }
        let _ = (d.bounds(&ids), d.snap_box(&ids));
        for (x, y) in [(100.0, 100.0), (740.0, 320.0), (-1.0e6, 1.0e9)] {
            let _ = d.hit_test(&p, x, y, 5.0);
            let _ = d.hit_test_solid(&p, x, y, 5.0, 2.0);
            let _ = d.bind_target(&p, x, y, 5.0);
            let _ = d.snap_point(&p, x, y);
        }
        let _ = d.snap_delta(&p, &ids, 3.0, 4.0);
        let _ = d.grid_lines(&p, view, 4.0, 8.0);
        let _ = d.extract(&p, &ids);
        #[cfg(feature = "zone")]
        let _ = d.zone_cells(&p, 2.0);
    }
    let _ = (d.cited_assets(), d.name_lists());
}

/// Chaque commande peut refuser ; aucune ne panique.
fn edit_all(d: &mut Document) {
    let Some(page) = d.page_ids().first().cloned() else {
        return;
    };
    for id in d.element_ids(&page) {
        let one = vec![id.clone()];
        let mut cmds = vec![
            Command::Transform {
                ids: one.clone(),
                matrix: [0.5, 0.1, -0.1, 2.0, 10.0, 20.0],
            },
            Command::Rotate {
                ids: one.clone(),
                angle: 1.0,
            },
            Command::SetStyle {
                ids: one.clone(),
                patch: StylePatch {
                    width: Some(7.0),
                    elbowed: Some(Some(true)),
                    ..StylePatch::default()
                },
            },
            Command::FormatText {
                id: id.clone(),
                start: 1,
                len: 3,
                attrs: vec![TextAttr::Bold(true)],
                box_height: None,
            },
            Command::InsertTableLine {
                id: id.clone(),
                axis: TableAxis::Row,
                at: 1,
            },
            Command::SetTableSizes {
                id: id.clone(),
                col_width: 50.0,
                row_height: 30.0,
            },
            Command::SetLinePoints {
                id: id.clone(),
                points: vec![0.0, 0.0, 10.0, 10.0, 40.0, 0.0],
                start: None,
                end: None,
            },
            Command::AddLinked {
                id: id.clone(),
                dir: LinkDir::Right,
            },
            Command::SetShapeLabel {
                id: id.clone(),
                label: "Étiquette".into(),
            },
            Command::Fill {
                page: page.clone(),
                target: FillTarget::Inside { id: id.clone() },
                color: Some("#00ff00".into()),
            },
            Command::ShapeToPolygon { id: id.clone() },
            Command::Restack {
                ids: one.clone(),
                to: 0,
            },
        ];
        if let Some(t) = d.element(&id).and_then(|e| e.table) {
            for (r, c) in t.rows.iter().zip(&t.cols).take(2) {
                cmds.push(Command::SetTableCell {
                    id: id.clone(),
                    row: r.id.clone(),
                    col: c.id.clone(),
                    content: "case".into(),
                    row_height: Some(90.0),
                    spans: None,
                });
            }
        }
        for c in cmds {
            let _ = d.apply(c);
        }
        let _ = set_text(d, &page, Some(id), "Autre texte");
    }
    let _ = d.apply(Command::Fill {
        page: page.clone(),
        target: FillTarget::Zone {
            x: 300.0,
            y: 300.0,
            tol: 2.0,
        },
        color: Some("#00ff00".into()),
    });
    let ids = d.element_ids(&page);
    for how in [
        ArrangeHow::AlignLeft,
        ArrangeHow::DistributeH,
        ArrangeHow::FlipV,
    ] {
        let _ = d.apply(Command::Arrange {
            ids: ids.clone(),
            how,
        });
    }
    for mode in [EraseMode::Partial, EraseMode::Object] {
        let _ = d.apply(Command::Erase {
            page: page.clone(),
            path: vec![0.0, 0.0, 400.0, 300.0, 900.0, 320.0],
            radius: 10.0,
            mode,
        });
    }
    let _ = d.apply(Command::DuplicatePage { page: page.clone() });
    let _ = d.apply(Command::MovePage {
        page: page.clone(),
        to: 1,
    });
    let _ = d.apply(Command::Ungroup { ids });
    let _ = d.apply(Command::RemovePage { page });
    while d.undo() {}
    while d.redo() {}
}

/// Lecture, édition, puis enregistrement : ce que RoomBoard écrit se relit toujours.
fn exercise(mut d: Document) {
    read_all(&d);
    edit_all(&mut d);
    read_all(&d);
    let meta = SaveMeta {
        app_version: "0.1.3".into(),
        now: "n".into(),
        created: None,
    };
    let file = format::save(&d, &meta).expect("enregistrement");
    let back = format::load(&file).expect("relecture");
    assert_eq!(back.page_ids(), d.page_ids());
}

fn hostile_scalar(r: &mut Rng) -> Any {
    let numbers = [
        0.0,
        -1.0,
        1e-320,
        1e-12,
        0.5,
        65.0,
        1e9,
        1e18,
        3.5e38,
        1e300,
        -1e300,
        f64::MAX,
        f64::NAN,
        f64::INFINITY,
    ];
    match r.below(8) {
        0 => Any::Null,
        1 => Any::Bool(true),
        2 => Any::from(["", ":", "#zzzzzz", "e\u{301}🐱\u{0}", "p1"][r.below(5)]),
        3 => Any::Number(Number::Int([i64::MIN, -1, i64::MAX][r.below(3)])),
        _ => Any::from(*r.pick(&numbers)),
    }
}

/// Une valeur hostile pour un champ : simple, liste de nombres, octets, ou type partagé d'un autre genre.
fn hostile(r: &mut Rng, seen: &[Any]) -> In {
    let scalar = hostile_scalar(r);
    match r.below(12) {
        0..=3 => In::Any(scalar),
        // Une valeur du même document, à une place qui n'est pas la sienne (id, matrice, points…).
        4 | 5 if !seen.is_empty() => In::Any(r.pick(seen).clone()),
        6 => {
            let n = r.below(9);
            In::Any(Any::Array((0..n).map(|_| hostile_scalar(r)).collect()))
        }
        7 => {
            let n = r.below(40);
            In::Any(Any::Buffer((0..n).map(|_| r.below(256) as u8).collect()))
        }
        8 => In::Map(MapPrelim::from([("id", In::Any(scalar))])),
        9 => In::Array(ArrayPrelim::from(vec![In::Any(scalar)])),
        _ => In::from(TextPrelim::new("texte à la place")),
    }
}

/// Un élément d'une matrice, d'une liste de points ou d'une table, remplacé par une valeur hostile ; le reste est gardé :
/// la valeur passe les contrôles de forme et atteint le calcul.
fn tweak(r: &mut Rng, old: &Any) -> Option<Any> {
    match old {
        Any::Array(items) if !items.is_empty() => {
            let mut items = items.to_vec();
            let at = r.below(items.len());
            items[at] = hostile_scalar(r);
            Some(Any::Array(items.into()))
        }
        Any::Buffer(b) if !b.is_empty() => {
            let mut b = b.to_vec();
            for _ in 0..1 + r.below(4) {
                let at = r.below(b.len());
                b[at] = r.below(256) as u8;
            }
            Some(Any::Buffer(b.into()))
        }
        _ => None,
    }
}

fn mutate_fields(ybin: &[u8], r: &mut Rng) -> Vec<u8> {
    let doc = Doc::with_client_id(99);
    for name in ["meta", "assets", "covers"] {
        doc.get_or_insert_map(name);
    }
    let pages = doc.get_or_insert_array("pages");
    let mut t = doc.transact_mut();
    t.apply_update(Update::decode_v1(ybin).expect("état"))
        .expect("mise à jour");
    // Toutes les tables du document, et les valeurs simples vues en chemin.
    let mut maps = Vec::new();
    let mut seen = Vec::new();
    let mut todo = vec![Out::YArray(pages)];
    while let Some(o) = todo.pop() {
        match o {
            Out::YArray(a) => todo.extend(a.iter(&t)),
            Out::YMap(m) => {
                todo.extend(m.iter(&t).map(|(_, v)| v));
                maps.push(m);
            }
            Out::Any(a) => seen.push(a),
            _ => {}
        }
    }
    for _ in 0..1 + r.below(6) {
        let m = r.pick(&maps).clone();
        let mut fields: Vec<(String, Out)> = m.iter(&t).map(|(k, v)| (k.to_string(), v)).collect();
        fields.sort_by(|a, b| a.0.cmp(&b.0));
        if fields.is_empty() {
            continue;
        }
        let (key, old) = r.pick(&fields).clone();
        let new = match &old {
            Out::Any(a) if r.below(2) == 0 => tweak(r, a).map(In::Any),
            _ => None,
        };
        let new = new.unwrap_or_else(|| hostile(r, &seen));
        let placed = m.insert(&mut t, key, new);
        // Un texte peut aussi porter une valeur ou un type partagé.
        if let (Out::YText(text), true) = (&placed, r.below(2) == 0) {
            match hostile(r, &seen) {
                In::Any(a) => {
                    text.insert_embed(&mut t, 3, a);
                }
                shared => {
                    text.insert_embed(&mut t, 3, MapPrelim::from([("id", shared)]));
                }
            }
        }
    }
    drop(t);
    let t = doc.transact();
    t.encode_state_as_update_v1(&StateVector::default())
}

fn seeds() -> Vec<(Vec<u8>, Vec<u8>)> {
    let meta = SaveMeta {
        app_version: "0.1.3".into(),
        now: "n".into(),
        created: None,
    };
    let own = format::save(&rich(), &meta).expect("document riche");
    std::iter::repeat_n(own.as_slice(), 6)
        .chain(FIXTURES)
        .map(|f| {
            let p = format::open(f).expect("fichier de départ").parts;
            (p.manifest, p.ybin)
        })
        .collect()
}

/// Champs aberrants dans un état bien formé : ils passent le décodage et atteignent les lectures et les commandes.
#[test]
fn hostile_fields_never_panic() {
    let seeds = seeds();
    run("champs", |r| {
        let (manifest, ybin) = r.pick(&seeds);
        let ybin = mutate_fields(ybin, r);
        if let Ok((d, _)) = format::load_parts(manifest, &ybin) {
            exercise(d);
        }
    });
}

/// Octets de `document.ybin` changés après décompression : le contrôle CRC du ZIP n'écarte rien.
#[test]
fn damaged_state_never_panics() {
    let seeds = seeds();
    run("état", |r| {
        let (manifest, ybin) = r.pick(&seeds);
        if let Ok((d, _)) = format::load_parts(manifest, &mutate_bytes(ybin, r)) {
            exercise(d);
        }
    });
}

/// Octets de l'archive entière : troncature, en-tête, répertoire central, flux compressé.
#[test]
fn damaged_archive_never_panics() {
    run("archive", |r| {
        let file = mutate_bytes(r.pick(&FIXTURES), r);
        if let Ok(d) = format::load(&file) {
            read_all(&d);
        }
    });
}
