//! OI68 T1 : un cadre (`kind: "frame"`) est un élément inconnu que le cœur garde, déplace, supprime et nomme, sans lui
//! donner de forme (ni toucher, ni boîte, ni mur du pot) ; la fixture `cadre-modele.rbitem` est le gabarit de création.
use std::path::PathBuf;

use roomboard_core::commands::{Command, CommandError};
use roomboard_core::document::Document;
use roomboard_core::element::{Look, StrokeStyle};
use roomboard_core::format::{load, load_fragment, save, save_fragment, SaveMeta};
use roomboard_core::linear::LineInit;
use roomboard_core::query::Bounds;
use roomboard_core::shape::ShapeKind;
use yrs::{Any, Array, ArrayPrelim, Doc, In, Map, MapPrelim, ReadTxn, StateVector, Transact};

fn meta() -> SaveMeta {
    SaveMeta {
        app_version: "0.1.0".into(),
        now: "2026-11-30T00:00:00Z".into(),
        created: None,
    }
}

fn regenerate() -> bool {
    std::env::var("ROOMBOARD_REGENERER_FIXTURES").as_deref() == Ok("1")
}

/// Une page `p1` 1920 × 1080 et trois éléments de `kind` donné : libre 1 × 1, A4 portrait, A4 paysage.
fn frame_ybin(kind: &str) -> Vec<u8> {
    let doc = Doc::with_client_id(9);
    let meta = doc.get_or_insert_map("meta");
    let pages = doc.get_or_insert_array("pages");
    {
        let mut txn = doc.transact_mut();
        meta.insert(&mut txn, "schema", 1.0);
        let transform: Vec<Any> = [1.0, 0.0, 0.0, 1.0, 0.0, 0.0]
            .into_iter()
            .map(Any::from)
            .collect();
        let mut els = Vec::new();
        for (id, w, h) in [
            ("cadre", 1.0, 1.0),
            ("cadre-a4-portrait", 210.0, 297.0),
            ("cadre-a4-paysage", 297.0, 210.0),
        ] {
            els.push(In::Map(MapPrelim::from([
                ("id", In::from(id)),
                ("kind", In::from(kind)),
                ("transform", In::Any(Any::Array(transform.clone().into()))),
                ("w", In::from(w)),
                ("h", In::from(h)),
            ])));
        }
        let page = MapPrelim::from([
            ("id", In::from("p1")),
            ("width", In::from(1920.0)),
            ("height", In::from(1080.0)),
            ("background", In::from("#ffffff")),
            ("elements", In::Array(ArrayPrelim::from(els))),
        ]);
        pages.push_back(&mut txn, page);
    }
    let txn = doc.transact();
    txn.encode_state_as_update_v1(&StateVector::default())
}

fn cadre_bytes() -> Vec<u8> {
    let path = PathBuf::from(env!("CARGO_MANIFEST_DIR")).join("tests/fixtures/cadre-modele.rbitem");
    if regenerate() {
        let doc = Document::from_update_v1(&frame_ybin("frame")).expect("état");
        std::fs::write(&path, save_fragment(&doc, &meta(), "Cadre").expect("save"))
            .expect("écriture");
    }
    std::fs::read(&path).expect(
        "fixture cadre-modele.rbitem absente : ROOMBOARD_REGENERER_FIXTURES=1 cargo test -p roomboard-core --test cadres -- --test-threads=1",
    )
}

/// Document blanc portant un élément de `kind` donné (`frame` ou `hologram`), posé par `insert_fragment`, étiré par `Transform`.
fn posed(kind: &str) -> (Document, String, String) {
    let src = Document::from_update_v1(&frame_ybin(kind)).expect("état");
    let src_page = src.page_ids()[0].clone();
    let one = src
        .extract(&src_page, &["cadre".to_string()])
        .expect("extract");
    let mut d = Document::blank();
    let page = d.page_ids()[0].clone();
    let ids = d
        .insert_fragment(&one, &page, 0.0, 0.0)
        .expect("insert")
        .ids;
    let id = ids[0].clone();
    d.apply(Command::Transform {
        ids: vec![id.clone()],
        matrix: [400.0, 0.0, 0.0, 300.0, 100.0, 100.0],
    })
    .expect("transform");
    (d, page, id)
}

fn pen() -> StrokeStyle {
    StrokeStyle {
        color: "#000000".into(),
        width: 4.0,
    }
}

fn label_of(d: &Document, id: &str) -> Option<String> {
    d.element(id)
        .expect("élément")
        .unknown
        .expect("unknown")
        .label
}

fn set_label(d: &mut Document, id: &str, label: &str) -> Result<(), CommandError> {
    d.apply(Command::SetShapeLabel {
        id: id.into(),
        label: label.into(),
    })
    .map(|_| ())
}

#[test]
fn cadre_modele_lu_comme_fragment() {
    let (d, _) = load_fragment(&cadre_bytes()).expect("fragment");
    let page = d.page_ids()[0].clone();
    assert_eq!(
        d.element_ids(&page),
        ["cadre", "cadre-a4-portrait", "cadre-a4-paysage"]
    );
    for (id, w, h) in [
        ("cadre", 1.0, 1.0),
        ("cadre-a4-portrait", 210.0, 297.0),
        ("cadre-a4-paysage", 297.0, 210.0),
    ] {
        let v = d.element(id).expect("vue");
        assert_eq!(v.kind, "unknown");
        let u = v.unknown.expect("unknown");
        assert_eq!(
            (u.source_kind.as_str(), u.w, u.h, u.label),
            ("frame", w, h, None)
        );
    }
}

#[test]
fn cadre_sans_forme_pour_le_coeur() {
    let (mut d, page, id) = posed("frame");
    assert_eq!(d.bounds(std::slice::from_ref(&id)), None);
    assert_eq!(d.hit_test(&page, 200.0, 200.0, 4.0), None);
    let all = Bounds {
        x0: 0.0,
        y0: 0.0,
        x1: 2000.0,
        y1: 2000.0,
    };
    assert!(!d.ids_in_rect(&page, all).contains(&id));
    let rect = d
        .apply(Command::AddShape {
            page: page.clone(),
            shape: ShapeKind::Rect,
            x0: 150.0,
            y0: 150.0,
            x1: 250.0,
            y1: 250.0,
            style: pen(),
            fill: None,
            look: Look::default(),
            line: LineInit::default(),
        })
        .expect("rectangle")
        .ids[0]
        .clone();
    assert_eq!(d.hit_test(&page, 200.0, 200.0, 4.0), Some(rect));
}

// `zone_cells` n'existe qu'avec la fonction `zone` (activée par roomboard-wasm) : `--features zone`.
#[cfg(feature = "zone")]
#[test]
fn pot_ignore_le_cadre_mais_pas_un_autre_inconnu() {
    let d = Document::from_update_v1(&frame_ybin("frame")).expect("état");
    assert_eq!(d.zone_cells("p1", 2.0), 0);
    let h = Document::from_update_v1(&frame_ybin("hologram")).expect("état");
    assert!(h.zone_cells("p1", 2.0) > 0);
}

#[test]
fn set_shape_label_accepte_un_cadre() {
    let (mut d, _, id) = posed("frame");
    set_label(&mut d, &id, "Fractions").expect("nom");
    assert_eq!(label_of(&d, &id), Some("Fractions".to_string()));
    let v = d.version();
    set_label(&mut d, &id, "Fractions").expect("même texte");
    assert_eq!(d.version(), v);
    set_label(&mut d, &id, "").expect("vide");
    assert_eq!(label_of(&d, &id), None);
    assert!(d.undo());
    assert_eq!(label_of(&d, &id), Some("Fractions".to_string()));
}

#[test]
fn set_shape_label_refuse_un_autre_inconnu() {
    let (mut d, _, id) = posed("hologram");
    assert!(matches!(
        set_label(&mut d, &id, "x"),
        Err(CommandError::BadShape)
    ));
}

#[test]
fn cadre_suit_transform_restack_delete() {
    let (mut d, _, id) = posed("frame");
    assert_eq!(
        d.element(&id).expect("vue").transform,
        [400.0, 0.0, 0.0, 300.0, 100.0, 100.0]
    );
    d.apply(Command::Restack {
        ids: vec![id.clone()],
        to: 0,
    })
    .expect("restack");
    d.apply(Command::Delete {
        ids: vec![id.clone()],
    })
    .expect("delete");
    assert!(d.element(&id).is_none());
}

#[test]
fn aller_retour_cadre() {
    let (mut d, _, id) = posed("frame");
    set_label(&mut d, &id, "Fractions").expect("nom");
    let bytes = save(&d, &meta()).expect("save");
    let back = load(&bytes).expect("load");
    assert_eq!(back.element(&id), d.element(&id));
    // Le premier fichier sort d'un document vivant (historique, ids de client) : c'est la lecture puis la réécriture
    // qui doivent être stables, comme pour `element-inconnu.roomboard`.
    let once = save(&back, &meta()).expect("resave");
    let again = load(&once).expect("load");
    assert_eq!(again.element(&id), d.element(&id));
    assert!(save(&again, &meta()).expect("resave") == once);
    let fixture = cadre_bytes();
    let (f, _) = load_fragment(&fixture).expect("fragment");
    assert!(save_fragment(&f, &meta(), "Cadre").expect("resave") == fixture);
}
