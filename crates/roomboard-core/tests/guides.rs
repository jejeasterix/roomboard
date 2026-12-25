//! OT70 : `guide_boxes`, repères d'alignement d'un geste : objets de la page qui touchent la vue, un groupe pour une
//! boîte ; ni trait à main levée, ni objet caché, ni rien qui bouge avec le geste.
use roomboard_core::commands::Command;
use roomboard_core::document::Document;
use roomboard_core::element::{Look, StrokeStyle};
use roomboard_core::linear::{BindInput, LineInit};
use roomboard_core::query::Bounds;
use roomboard_core::shape::ShapeKind;
use roomboard_core::style::StylePatch;

const VIEW: Bounds = Bounds {
    x0: 0.0,
    y0: 0.0,
    x1: 1000.0,
    y1: 800.0,
};

fn pen() -> StrokeStyle {
    StrokeStyle {
        color: "#000000".into(),
        width: 4.0,
    }
}

fn doc() -> (Document, String) {
    let mut d = Document::new();
    d.apply(Command::AddPage {
        after: None,
        mode: None,
    })
    .expect("page");
    let p = d.page_ids()[0].clone();
    (d, p)
}

fn add(d: &mut Document, p: &str, kind: ShapeKind, b: [f64; 4], line: LineInit) -> String {
    let [x0, y0, x1, y1] = b;
    d.apply(Command::AddShape {
        page: p.into(),
        shape: kind,
        x0,
        y0,
        x1,
        y1,
        style: pen(),
        fill: None,
        look: Look::default(),
        line,
    })
    .expect("forme")
    .ids[0]
        .clone()
}

fn rect(d: &mut Document, p: &str, b: [f64; 4]) -> String {
    add(d, p, ShapeKind::Rect, b, LineInit::default())
}

fn stroke(d: &mut Document, p: &str, x: f32, y: f32) -> String {
    // x, y, pression.
    let points = (0..10u8)
        .flat_map(|i| [x + f32::from(i) * 10.0, y, 0.5])
        .collect();
    d.apply(Command::CommitStroke {
        page: p.into(),
        points,
        style: pen(),
        look: Look::default(),
        cell: None,
    })
    .expect("trait")
    .ids[0]
        .clone()
}

fn boxes(d: &Document, p: &str, moving: &[&String]) -> Vec<[f64; 4]> {
    let ids: Vec<String> = moving.iter().map(|s| (*s).clone()).collect();
    d.guide_boxes(p, VIEW, &ids)
        .iter()
        .map(|b| [b.x0, b.y0, b.x1, b.y1])
        .collect()
}

#[test]
fn objects_in_view_without_ink_nor_the_moved_one() {
    let (mut d, p) = doc();
    let a = rect(&mut d, &p, [100.0, 100.0, 200.0, 180.0]);
    rect(&mut d, &p, [300.0, 100.0, 400.0, 180.0]);
    rect(&mut d, &p, [2000.0, 100.0, 2100.0, 180.0]);
    stroke(&mut d, &p, 500.0, 500.0);
    // Boîte géométrique, sans l'épaisseur du trait ; hors de la vue, trait et objet déplacé : écartés.
    assert_eq!(boxes(&d, &p, &[&a]), vec![[300.0, 100.0, 400.0, 180.0]]);
    assert!(d.guide_boxes("absente", VIEW, &[]).is_empty());
}

#[test]
fn a_group_is_one_box_and_moves_whole() {
    let (mut d, p) = doc();
    let a = rect(&mut d, &p, [100.0, 100.0, 200.0, 180.0]);
    let b = rect(&mut d, &p, [300.0, 300.0, 400.0, 380.0]);
    d.apply(Command::Group {
        ids: vec![a.clone(), b],
    })
    .expect("groupe");
    assert_eq!(boxes(&d, &p, &[]), vec![[100.0, 100.0, 400.0, 380.0]]);
    assert!(boxes(&d, &p, &[&a]).is_empty());
}

#[test]
fn a_group_of_ink_alone_is_ink_and_a_mixed_one_counts_its_ink() {
    let (mut d, p) = doc();
    let s = stroke(&mut d, &p, 100.0, 100.0);
    let t = stroke(&mut d, &p, 100.0, 200.0);
    d.apply(Command::Group { ids: vec![s, t] }).expect("groupe");
    assert!(boxes(&d, &p, &[]).is_empty());
    let u = stroke(&mut d, &p, 500.0, 500.0);
    let r = rect(&mut d, &p, [300.0, 520.0, 400.0, 600.0]);
    d.apply(Command::Group { ids: vec![u, r] }).expect("groupe");
    let got = boxes(&d, &p, &[]);
    assert_eq!(got.len(), 1);
    assert!(got[0][2] > 580.0 && got[0][1] < 501.0, "{got:?}");
}

#[test]
fn a_hidden_object_is_no_guide() {
    let (mut d, p) = doc();
    let a = rect(&mut d, &p, [100.0, 100.0, 200.0, 180.0]);
    d.apply(Command::SetStyle {
        ids: vec![a],
        patch: StylePatch {
            opacity: Some(0.0),
            ..Default::default()
        },
    })
    .expect("caché");
    assert!(boxes(&d, &p, &[]).is_empty());
}

#[test]
fn a_bound_arrow_follows_its_object() {
    let (mut d, p) = doc();
    let a = rect(&mut d, &p, [100.0, 100.0, 200.0, 180.0]);
    let bound = LineInit {
        start: Some(BindInput {
            id: a.clone(),
            fx: 1.0,
            fy: 0.5,
        }),
        ..Default::default()
    };
    add(
        &mut d,
        &p,
        ShapeKind::Arrow,
        [200.0, 140.0, 500.0, 300.0],
        bound,
    );
    assert!(boxes(&d, &p, &[&a]).is_empty());
    assert_eq!(boxes(&d, &p, &[]).len(), 2);
}
