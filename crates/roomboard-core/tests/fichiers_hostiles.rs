//! OS10 : un fichier abîmé ou fabriqué est refusé, ou lu sans gel ni panique (revue OR90 : H12 à H15, R2-2).
use std::io::{Cursor, Write};
use std::time::Instant;

use roomboard_core::commands::{Command, EraseMode};
use roomboard_core::document::Document;
use roomboard_core::element::{Look, StrokeStyle};
use roomboard_core::format::{self, zip::ZipWriter, FormatError, DOCUMENT, MANIFEST};
use roomboard_core::linear::{elbow_route, ElbowEnd, LineInit};
use roomboard_core::shape::ShapeKind;
use yrs::{
    Any, Array, ArrayPrelim, Doc, In, Map, MapPrelim, MapRef, ReadTxn, StateVector, Text,
    TextPrelim, Transact,
};

fn encode(doc: &Doc) -> Vec<u8> {
    doc.transact()
        .encode_state_as_update_v1(&StateVector::default())
}

/// `.roomboard` valide autour d'un `document.ybin` quelconque.
fn file_of(ybin: &[u8]) -> Vec<u8> {
    let manifest = br#"{"format":"roomboard","formatVersion":1,"schema":1,"appVersion":"0.1.3","created":"c","modified":"m"}"#;
    let mut w = ZipWriter::new(Cursor::new(Vec::new()));
    for (name, bytes) in [(MANIFEST, manifest.as_slice()), (DOCUMENT, ybin)] {
        w.start_file(name, format::entry_options(false))
            .expect("entrée");
        w.write_all(bytes).expect("écriture");
    }
    w.finish().expect("fin").into_inner()
}

/// État d'un document d'une page `p1` qui porte `elements`.
fn state_of(elements: Vec<MapPrelim>) -> Vec<u8> {
    let doc = Doc::with_client_id(7);
    let meta = doc.get_or_insert_map("meta");
    let pages = doc.get_or_insert_array("pages");
    {
        let mut txn = doc.transact_mut();
        meta.insert(&mut txn, "schema", 1.0);
        let elements: Vec<In> = elements.into_iter().map(In::Map).collect();
        pages.push_back(
            &mut txn,
            MapPrelim::from([
                ("id", In::from("p1")),
                ("width", In::from(1920.0)),
                ("height", In::from(1080.0)),
                ("background", In::from("#ffffff")),
                ("elements", In::Array(ArrayPrelim::from(elements))),
            ]),
        );
    }
    encode(&doc)
}

fn identity() -> In {
    let t: Vec<Any> = [1.0, 0.0, 0.0, 1.0, 0.0, 0.0]
        .into_iter()
        .map(Any::from)
        .collect();
    In::Any(Any::Array(t.into()))
}

fn style() -> StrokeStyle {
    StrokeStyle {
        color: "#000000".into(),
        width: 4.0,
    }
}

fn assert_corrupt(file: &[u8]) {
    let e = format::load(file).err();
    assert!(matches!(e, Some(FormatError::Corrupt(_))), "{e:?}");
}

/// H14 : des valeurs emboîtées sur deux millions de niveaux (`[[[…]]]`, 4 Mo, quelques Ko compressés).
#[test]
fn nested_values_are_refused() {
    let doc = Doc::with_client_id(1);
    let m = doc.get_or_insert_map("meta");
    {
        let mut t = doc.transact_mut();
        m.insert(&mut t, "schema", 1.0);
        m.insert(&mut t, "x", Any::Array(vec![Any::Null].into()));
    }
    let ybin = encode(&doc);
    // [117, 1, 126] : tableau d'un élément nul.
    let at = ybin
        .windows(3)
        .position(|w| w == [117, 1, 126])
        .expect("témoin");
    // Tableaux (117, longueur 1), puis tables (118, longueur 1, clé vide).
    for level in [&[117u8, 1][..], &[118, 1, 0][..]] {
        let mut bomb = ybin[..at].to_vec();
        for _ in 0..2_000_000 {
            bomb.extend_from_slice(level);
        }
        bomb.push(126);
        bomb.extend_from_slice(&ybin[at + 3..]);
        assert_corrupt(&file_of(&bomb));
    }
}

/// H14, seconde voie : des `Y.Map` emboîtés, que yrs lit sans récursion mais que le cœur parcourt.
#[test]
fn nested_shared_types_are_refused() {
    let doc = Doc::with_client_id(1);
    let meta = doc.get_or_insert_map("meta");
    let pages = doc.get_or_insert_array("pages");
    {
        let mut t = doc.transact_mut();
        meta.insert(&mut t, "schema", 1.0);
        let mut m: MapRef = pages.push_back(&mut t, MapPrelim::default());
        for _ in 0..100_000 {
            m = m.insert(&mut t, "x", MapPrelim::default());
        }
    }
    let file = file_of(&encode(&doc));
    std::mem::forget(doc);
    assert_corrupt(&file);
}

/// H14, même voie par les textes : un `Y.Text` porte aussi des types partagés, que `Text::diff` rend et que le cœur ouvre.
#[test]
fn shared_types_nested_through_texts_are_refused() {
    let doc = Doc::with_client_id(1);
    let meta = doc.get_or_insert_map("meta");
    let pages = doc.get_or_insert_array("pages");
    {
        let mut t = doc.transact_mut();
        meta.insert(&mut t, "schema", 1.0);
        let mut m: MapRef = pages.push_back(&mut t, MapPrelim::default());
        for _ in 0..100_000 {
            let text = m.insert(&mut t, "content", TextPrelim::new(""));
            m = text.insert_embed(&mut t, 0, MapPrelim::default());
        }
    }
    let file = file_of(&encode(&doc));
    std::mem::forget(doc);
    assert_corrupt(&file);
}

/// Types partagés que RoomBoard n'écrit jamais (XML, genre indéfini) : leurs parcours dans yrs sont récursifs, sans borne.
#[test]
fn foreign_shared_types_are_refused() {
    let ybin = state_of(vec![MapPrelim::from([(
        "content",
        In::Map(MapPrelim::default()),
    )])]);
    // Le type partagé suit sa clé : 1 = table, 4 = fragment XML, 6 = texte XML, 15 = indéfini.
    let key = b"\x07content\x01";
    let at = ybin
        .windows(key.len())
        .position(|w| w == key)
        .expect("clé content");
    for kind in [4, 6, 15] {
        let mut ybin = ybin.clone();
        ybin[at + key.len() - 1] = kind;
        assert_corrupt(&file_of(&ybin));
    }
}

/// Une racine inconnue (version plus récente) n'empêche pas d'ouvrir le document : le cœur ne la parcourt pas.
#[test]
fn an_unknown_root_still_opens() {
    let doc = Doc::with_client_id(1);
    let meta = doc.get_or_insert_map("meta");
    let later = doc.get_or_insert_map("plus-tard");
    {
        let mut t = doc.transact_mut();
        meta.insert(&mut t, "schema", 1.0);
        later.insert(&mut t, "x", MapPrelim::from([("y", 1.0)]));
    }
    assert!(format::load(&file_of(&encode(&doc))).is_ok());
}

/// 17 millions de valeurs nulles : 17 Ko compressés, 16 octets de mémoire chacune.
#[test]
fn too_many_values_are_refused() {
    let doc = Doc::with_client_id(1);
    let m = doc.get_or_insert_map("meta");
    {
        let mut t = doc.transact_mut();
        m.insert(&mut t, "schema", 1.0);
        m.insert(&mut t, "x", Any::Array(vec![Any::Null; 17_000_000].into()));
    }
    assert_corrupt(&file_of(&encode(&doc)));
}

/// Même borne pour les valeurs écrites en JSON (attributs et objets d'un texte).
#[test]
fn too_much_json_is_refused() {
    let doc = Doc::with_client_id(1);
    let m = doc.get_or_insert_map("meta");
    {
        let mut t = doc.transact_mut();
        m.insert(&mut t, "schema", 1.0);
        let text = m.insert(&mut t, "x", TextPrelim::new(""));
        text.insert_embed(&mut t, 0, Any::Array(vec![Any::Null; 4_000_000].into()));
    }
    assert_corrupt(&file_of(&encode(&doc)));
}

/// H15 : un `Y.Text` qui porte une valeur, comptée par `len` mais que yrs ne sait pas retirer.
#[test]
fn set_text_replaces_an_unreadable_text() {
    let mut ybin = state_of(vec![MapPrelim::from([
        ("id", In::from("e1")),
        ("kind", In::from("text")),
        ("transform", identity()),
        ("color", In::from("#000000")),
        ("size", In::from(36.0)),
        ("boxWidth", In::from(600.0)),
        ("boxHeight", In::from(45.0)),
        ("content", In::Array(ArrayPrelim::from([1.0]))),
    ])]);
    // Le type partagé suit sa clé : 0 = tableau, 2 = texte.
    let key = b"\x07content\x00";
    let at = ybin
        .windows(key.len())
        .position(|w| w == key)
        .expect("clé content");
    ybin[at + key.len() - 1] = 2;
    let mut d = format::load(&file_of(&ybin)).expect("document lisible");
    d.apply(Command::SetText {
        page: "p1".into(),
        id: Some("e1".into()),
        x: 0.0,
        y: 0.0,
        content: "Bonjour".into(),
        color: "#000000".into(),
        size: 36.0,
        box_width: 600.0,
        box_height: 45.0,
        spans: None,
        look: Look::default(),
    })
    .expect("saisie validée");
    let text = d.element("e1").and_then(|e| e.text).expect("texte");
    assert_eq!(text.content, "Bonjour");
    assert!(d.undo() && d.redo());
}

/// H12 : les deux bouts d'une flèche coudée à moins de 1e-9 l'un de l'autre.
#[test]
fn elbowed_arrow_with_nearly_equal_ends_does_not_panic() {
    let free = |p| ElbowEnd { p, normal: None };
    let r = elbow_route(free((0.0, 0.0)), free((1e-12, 0.0)));
    assert_eq!(r, vec![(0.0, 0.0), (1e-12, 0.0)]);
    let mut d = Document::blank();
    let page = d.page_ids()[0].clone();
    let _ = d.apply(Command::AddShape {
        page,
        shape: ShapeKind::Arrow,
        x0: 0.0,
        y0: 0.0,
        x1: 1e-12,
        y1: 0.0,
        style: style(),
        fill: None,
        look: Look {
            elbowed: Some(true),
            ..Look::default()
        },
        line: LineInit::default(),
    });
}

/// H13 : un trait dont deux points sont très éloignés, gommé près de l'un d'eux.
#[test]
fn partial_erase_of_a_stroke_with_a_distant_point_stays_cheap() {
    for far in [1.0e8f32, 1.0e30] {
        let mut d = Document::blank();
        let p = d.page_ids()[0].clone();
        d.apply(Command::CommitStroke {
            page: p.clone(),
            points: vec![0.0, 0.0, 0.5, 100.0, 0.0, 0.5, far, 0.0, 0.5],
            style: style(),
            look: Look::default(),
            cell: None,
        })
        .expect("trait");
        let t = Instant::now();
        let c = d
            .apply(Command::Erase {
                page: p,
                path: vec![50.0, -20.0, 50.0, 20.0],
                radius: 5.0,
                mode: EraseMode::Partial,
            })
            .expect("gomme");
        assert_eq!(c.removed.len(), 1, "le trait est coupé près de la gomme");
        assert!(t.elapsed().as_secs() < 2, "{far} : {:?}", t.elapsed());
    }
}

/// R2-2 : un tableau de 3 000 × 3 000 cases, bien au-delà des 64 lignes qu'une commande accepte.
#[test]
fn oversized_table_reads_as_unknown() {
    let lines = |prefix: &str, key: &'static str| {
        let v: Vec<In> = (0..3000)
            .map(|i| {
                In::Map(MapPrelim::from([
                    ("id", In::from(format!("{prefix}{i}"))),
                    (key, In::from(10.0)),
                ]))
            })
            .collect();
        In::Array(ArrayPrelim::from(v))
    };
    let ybin = state_of(vec![MapPrelim::from([
        ("id", In::from("t1")),
        ("kind", In::from("table")),
        ("transform", identity()),
        ("cols", lines("c", "width")),
        ("rows", lines("r", "height")),
        ("cells", In::Map(MapPrelim::default())),
    ])]);
    let d = format::load(&file_of(&ybin)).expect("document lisible");
    let t = Instant::now();
    let e = d.element("t1").expect("l'élément reste là");
    assert!(e.table.is_none(), "lu comme un élément inconnu");
    assert!(t.elapsed().as_secs() < 1, "{:?}", t.elapsed());
}
