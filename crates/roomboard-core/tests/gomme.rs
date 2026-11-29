//! OH51 (H18) : `hit_test_solid`, premier élément non creux sous le point. Une forme remplissable sans fond ne compte
//! que sur son trait (`edge_hit` à `edge` près) ; dans son intérieur, la requête rend l'élément plein posé dessous.
use roomboard_core::commands::Command;
use roomboard_core::document::Document;
use roomboard_core::element::{Look, StrokeStyle};
use roomboard_core::linear::LineInit;
use roomboard_core::shape::ShapeKind;

fn shape(d: &mut Document, p: &str, kind: ShapeKind, c: [f64; 4], fill: Option<&str>) -> String {
    d.apply(Command::AddShape {
        page: p.to_string(),
        shape: kind,
        x0: c[0],
        y0: c[1],
        x1: c[2],
        y1: c[3],
        style: StrokeStyle {
            color: "#000000".into(),
            width: 4.0,
        },
        fill: fill.map(str::to_string),
        look: Look::default(),
        line: LineInit::default(),
    })
    .expect("forme")
    .ids[0]
        .clone()
}

fn setup() -> (Document, String) {
    let d = Document::blank();
    let p = d.page_ids()[0].clone();
    (d, p)
}

#[test]
fn solid_under_hollow_frame_is_reached() {
    let (mut d, p) = setup();
    let under = shape(
        &mut d,
        &p,
        ShapeKind::Rect,
        [150.0, 150.0, 250.0, 250.0],
        Some("#facc15"),
    );
    let frame = shape(
        &mut d,
        &p,
        ShapeKind::Rect,
        [100.0, 100.0, 300.0, 300.0],
        None,
    );
    // `hit_test` rend le cadre, `hit_test_solid` la forme pleine dessous.
    assert_eq!(
        d.hit_test(&p, 200.0, 200.0, 0.0).as_deref(),
        Some(frame.as_str())
    );
    assert_eq!(
        d.hit_test_solid(&p, 200.0, 200.0, 0.0, 12.0).as_deref(),
        Some(under.as_str())
    );
    // Sur le trait du cadre (à `edge` près) : le cadre.
    assert_eq!(
        d.hit_test_solid(&p, 108.0, 200.0, 0.0, 12.0).as_deref(),
        Some(frame.as_str())
    );
    // Dans le cadre, hors de la forme pleine : rien.
    assert_eq!(d.hit_test_solid(&p, 130.0, 200.0, 0.0, 6.0), None);
}

#[test]
fn hollow_frames_stack_and_filled_shapes_stay_solid() {
    let (mut d, p) = setup();
    let under = shape(
        &mut d,
        &p,
        ShapeKind::Ellipse,
        [150.0, 150.0, 250.0, 250.0],
        None,
    );
    shape(
        &mut d,
        &p,
        ShapeKind::Rect,
        [100.0, 100.0, 300.0, 300.0],
        None,
    );
    shape(
        &mut d,
        &p,
        ShapeKind::Diamond,
        [50.0, 50.0, 350.0, 350.0],
        None,
    );
    // Deux cadres creux au-dessus d'une ellipse creuse : au centre, aucun trait, rien de plein.
    assert_eq!(d.hit_test_solid(&p, 200.0, 200.0, 0.0, 6.0), None);
    // Sur le trait de l'ellipse (sommet gauche), elle compte.
    assert_eq!(
        d.hit_test_solid(&p, 151.0, 200.0, 0.0, 6.0).as_deref(),
        Some(under.as_str())
    );
    let full = shape(
        &mut d,
        &p,
        ShapeKind::Rect,
        [180.0, 180.0, 220.0, 220.0],
        Some("#ff0000"),
    );
    let top = shape(
        &mut d,
        &p,
        ShapeKind::Rect,
        [0.0, 0.0, 400.0, 400.0],
        Some("#00ff00"),
    );
    // Une forme pleine au premier plan arrête la requête, comme `hit_test`.
    assert_eq!(
        d.hit_test_solid(&p, 200.0, 200.0, 0.0, 6.0).as_deref(),
        Some(top.as_str())
    );
    d.apply(Command::Delete { ids: vec![top] }).expect("delete");
    assert_eq!(
        d.hit_test_solid(&p, 200.0, 200.0, 0.0, 6.0).as_deref(),
        Some(full.as_str())
    );
}

#[test]
fn open_line_and_arrow_are_never_hollow() {
    let (mut d, p) = setup();
    let line = shape(
        &mut d,
        &p,
        ShapeKind::Line,
        [0.0, 100.0, 400.0, 100.0],
        None,
    );
    assert_eq!(
        d.hit_test_solid(&p, 200.0, 101.0, 0.0, 6.0).as_deref(),
        Some(line.as_str())
    );
    assert_eq!(
        d.hit_test_solid(&p, 200.0, 101.0, 0.0, 6.0),
        d.hit_test(&p, 200.0, 101.0, 0.0)
    );
    assert_eq!(d.hit_test_solid("inconnue", 200.0, 101.0, 0.0, 6.0), None);
}
