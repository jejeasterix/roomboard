//! OH68 (T4) : clé `gradient` des formes remplissables, tableau positionnel `Any::Array` (D3, D5, D6, DA1).
use roomboard_core::commands::{Command, CommandError};
use roomboard_core::document::Document;
use roomboard_core::element::{Look, StrokeStyle};
use roomboard_core::fill::FillTarget;
use roomboard_core::format::{load, save, SaveMeta};
use roomboard_core::shape::ShapeKind;
use roomboard_core::style::StylePatch;
use yrs::updates::decoder::Decode;
use yrs::{
    Any, Array, ArrayRef, Doc, In, Map, MapRef, Out, ReadTxn, StateVector, Transact, Update,
};

fn blank() -> Document {
    Document::blank()
}

fn first_page(d: &Document) -> String {
    d.page_ids()[0].clone()
}

fn pen() -> StrokeStyle {
    StrokeStyle {
        color: "#000000".into(),
        width: 4.0,
    }
}

fn add_kind(d: &mut Document, shape: ShapeKind, fill: Option<&str>) -> String {
    let page = first_page(d);
    d.apply(Command::AddShape {
        page,
        shape,
        x0: 0.0,
        y0: 0.0,
        x1: 100.0,
        y1: 50.0,
        style: pen(),
        fill: fill.map(str::to_string),
        look: Look::default(),
        line: roomboard_core::linear::LineInit::default(),
    })
    .expect("forme")
    .ids[0]
        .clone()
}

fn add_rect(d: &mut Document) -> String {
    add_kind(d, ShapeKind::Rect, None)
}

fn s(x: &str) -> Any {
    Any::String(x.into())
}

fn f(x: f64) -> Any {
    Any::from(x)
}

/// Dégradé linéaire valide à deux arrêts (matrice identité, repère unité).
fn grad() -> Vec<Any> {
    let mut g = vec![s("linear")];
    for v in [1.0, 0.0, 0.0, 1.0, 0.0, 0.0, 0.0, 0.0, 0.0, 1.0, 0.0, 0.0] {
        g.push(f(v));
    }
    g.extend([f(0.0), s("#ff0000"), f(1.0), s("#0000ff")]);
    g
}

fn patch(g: Vec<Any>, fill: &str) -> StylePatch {
    StylePatch {
        gradient: Some(Some(g)),
        fill: Some(Some(fill.into())),
        ..Default::default()
    }
}

fn set_style(
    d: &mut Document,
    id: &str,
    p: StylePatch,
) -> Result<roomboard_core::commands::Change, CommandError> {
    d.apply(Command::SetStyle {
        ids: vec![id.to_string()],
        patch: p,
    })
}

fn view_gradient(d: &Document, id: &str) -> Option<Vec<Any>> {
    d.element(id)
        .and_then(|e| e.shape)
        .and_then(|sh| sh.gradient)
}

fn meta() -> SaveMeta {
    SaveMeta {
        app_version: "0.1.0".into(),
        now: "2026-11-30T00:00:00Z".into(),
        created: None,
    }
}

fn raw_doc(d: &Document) -> (Doc, ArrayRef) {
    let raw = Doc::new();
    let pages = raw.get_or_insert_array("pages");
    raw.transact_mut()
        .apply_update(Update::decode_v1(&d.encode_v1()).expect("décodage"))
        .expect("application");
    (raw, pages)
}

fn find_raw<T: ReadTxn>(txn: &T, pages: &ArrayRef, id: &str) -> Option<MapRef> {
    for p in pages.iter(txn) {
        let Out::YMap(page) = p else { continue };
        let Some(Out::YArray(els)) = page.get(txn, "elements") else {
            continue;
        };
        for e in els.iter(txn) {
            let Out::YMap(e) = e else { continue };
            if matches!(e.get(txn, "id"), Some(Out::Any(Any::String(s))) if &*s == id) {
                return Some(e);
            }
        }
    }
    None
}

fn raw_has(d: &Document, id: &str, key: &str) -> bool {
    let (raw, pages) = raw_doc(d);
    let txn = raw.transact();
    let e = find_raw(&txn, &pages, id).expect("élément brut");
    e.get(&txn, key).is_some()
}

fn with_raw_field(d: &Document, id: &str, key: &str, v: In) -> Document {
    let (raw, pages) = raw_doc(d);
    {
        let mut txn = raw.transact_mut();
        let e = find_raw(&txn, &pages, id).expect("élément brut");
        e.insert(&mut txn, key, v);
    }
    let bytes = raw
        .transact()
        .encode_state_as_update_v1(&StateVector::default());
    Document::from_update_v1(&bytes).expect("relecture")
}

#[test]
fn set_style_gradient_writes_one_step_and_view_shows_it() {
    let mut d = blank();
    let id = add_rect(&mut d);
    let c = set_style(&mut d, &id, patch(grad(), "#800080")).expect("style");
    assert_eq!(c.ids, vec![id.clone()]);
    assert_eq!(view_gradient(&d, &id), Some(grad()));
    assert_eq!(
        d.element(&id).unwrap().shape.unwrap().fill.as_deref(),
        Some("#800080")
    );
    assert!(d.undo());
    assert_eq!(view_gradient(&d, &id), None);
}

#[test]
fn same_gradient_twice_is_no_step() {
    let mut d = blank();
    let id = add_rect(&mut d);
    set_style(&mut d, &id, patch(grad(), "#800080")).expect("style");
    let c = set_style(&mut d, &id, patch(grad(), "#800080")).expect("même");
    assert!(c.ids.is_empty(), "même patch : aucune étape");
    // Après enregistrement et réouverture (Float(1.0) peut revenir en Int(1)).
    let mut r = load(&save(&d, &meta()).expect("save")).expect("load");
    let c = set_style(&mut r, &id, patch(grad(), "#800080")).expect("même rouvert");
    assert!(
        c.ids.is_empty(),
        "même patch après réouverture : aucune étape"
    );
}

#[test]
fn fill_without_gradient_removes_it_in_the_same_step_and_undo_restores() {
    let mut d = blank();
    let id = add_rect(&mut d);
    set_style(&mut d, &id, patch(grad(), "#800080")).expect("style");
    let c = set_style(
        &mut d,
        &id,
        StylePatch {
            fill: Some(Some("#00ff00".into())),
            ..Default::default()
        },
    )
    .expect("fill seul");
    assert_eq!(c.ids, vec![id.clone()]);
    assert_eq!(view_gradient(&d, &id), None);
    assert!(!raw_has(&d, &id, "gradient"));
    assert!(d.undo());
    assert_eq!(view_gradient(&d, &id), Some(grad()));
    assert_eq!(
        d.element(&id).unwrap().shape.unwrap().fill.as_deref(),
        Some("#800080")
    );
}

#[test]
fn pot_inside_removes_gradient() {
    let mut d = blank();
    let id = add_rect(&mut d);
    set_style(&mut d, &id, patch(grad(), "#ff0000")).expect("style");
    let page = first_page(&d);
    let c = d
        .apply(Command::Fill {
            page,
            target: FillTarget::Inside { id: id.clone() },
            color: Some("#ff0000".into()),
        })
        .expect("pot");
    assert_eq!(c.ids, vec![id.clone()], "une étape, même couleur");
    assert_eq!(view_gradient(&d, &id), None);
    assert!(d.undo());
    assert_eq!(view_gradient(&d, &id), Some(grad()));
}

#[test]
fn bad_gradient_is_bad_style() {
    let mut d = blank();
    let id = add_rect(&mut d);
    let with = |i: usize, v: Any| {
        let mut g = grad();
        g[i] = v;
        g
    };
    let bads: Vec<Vec<Any>> = vec![
        grad()[..15].to_vec(),
        with(15, s("#ABC")),
        with(0, s("conic")),
        with(7, f(10_001.0)),
        {
            let mut g = with(0, s("radial"));
            g[9] = f(0.0);
            g[12] = f(0.0);
            g
        },
    ];
    for g in bads {
        assert_eq!(
            set_style(&mut d, &id, patch(g, "#800080")),
            Err(CommandError::BadStyle)
        );
    }
    assert_eq!(view_gradient(&d, &id), None);
    assert!(d.undo(), "seul l'ajout est annulable");
    assert!(!d.can_undo());
}

#[test]
fn gradient_ignored_on_open_line_and_text() {
    let mut d = blank();
    let line = add_kind(&mut d, ShapeKind::Line, None);
    let page = first_page(&d);
    let text = d
        .apply(Command::SetText {
            page,
            id: None,
            x: 500.0,
            y: 500.0,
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
    for id in [&line, &text] {
        let c = set_style(&mut d, id, patch(grad(), "#800080")).expect("ignoré");
        assert!(c.ids.is_empty(), "aucune étape sur {id}");
        assert!(!raw_has(&d, id, "gradient"));
    }
}

#[test]
fn unreadable_gradient_reads_absent_and_is_kept() {
    let mut d = blank();
    let id = add_rect(&mut d);
    let d2 = with_raw_field(&d, &id, "gradient", In::Any(Any::from("x")));
    assert_eq!(view_gradient(&d2, &id), None);
    let r = load(&save(&d2, &meta()).expect("save")).expect("load");
    assert!(raw_has(&r, &id, "gradient"));
    assert_eq!(view_gradient(&r, &id), None);
}

#[test]
fn gradient_reload_keeps_bytes() {
    let mut d = blank();
    let id = add_rect(&mut d);
    set_style(&mut d, &id, patch(grad(), "#800080")).expect("style");
    let ybin = d.encode_v1();
    let file = save(&d, &meta()).expect("save");
    for i in 0..30 {
        let r = load(&file).expect("load");
        assert!(r.encode_v1() == ybin, "ybin différent au rechargement {i}");
        assert!(
            save(&r, &meta()).expect("resave") == file,
            "fichier différent au rechargement {i}"
        );
        assert_eq!(view_gradient(&r, &id), Some(grad()));
    }
}

#[test]
fn polygon_keeps_gradient_after_shape_to_polygon() {
    let mut d = blank();
    let id = add_rect(&mut d);
    set_style(&mut d, &id, patch(grad(), "#800080")).expect("style");
    d.apply(Command::ShapeToPolygon { id: id.clone() })
        .expect("polygone");
    assert_eq!(view_gradient(&d, &id), Some(grad()));
}

#[test]
fn resize_keeps_gradient() {
    let mut d = blank();
    let id = add_rect(&mut d);
    set_style(&mut d, &id, patch(grad(), "#800080")).expect("style");
    d.apply(Command::Transform {
        ids: vec![id.clone()],
        matrix: [2.0, 0.0, 0.0, 2.0, 0.0, 0.0],
    })
    .expect("échelle");
    assert_eq!(view_gradient(&d, &id), Some(grad()));
}
