//! OS10 (revue OR90 : R1-2, R2-3, R4-3) : le fichier enregistré ne garde rien de ce qui a été supprimé ou annulé dans la
//! séance ; la séance, elle, garde son annulation. Preuve par recherche d'octets dans `document.ybin` décompressé.
use roomboard_core::asset::AssetRef;
use roomboard_core::commands::Command;
use roomboard_core::document::Document;
use roomboard_core::element::{Look, IDENTITY};
use roomboard_core::format::{self, SaveMeta};
use roomboard_core::media::MediaType;
use roomboard_core::name_lists::NameListInput;
use yrs::updates::decoder::Decode;
use yrs::{Doc, ReadTxn, StateVector, Transact, Update};

fn meta() -> SaveMeta {
    SaveMeta {
        app_version: "0.1.3".into(),
        now: "2026-12-24T00:00:00Z".into(),
        created: None,
    }
}

/// `document.ybin` relu dans le fichier écrit.
fn saved(d: &Document) -> Vec<u8> {
    let file = format::save(d, &meta()).expect("enregistrement");
    format::open(&file).expect("ouverture").parts.ybin
}

fn has(bytes: &[u8], needle: &str) -> bool {
    bytes.windows(needle.len()).any(|w| w == needle.as_bytes())
}

fn write(d: &mut Document, id: Option<&str>, content: &str) -> String {
    let page = d.page_ids()[0].clone();
    d.apply(Command::SetText {
        page,
        id: id.map(String::from),
        x: 10.0,
        y: 20.0,
        content: content.into(),
        color: "#000000".into(),
        size: 36.0,
        box_width: 600.0,
        box_height: 45.0,
        spans: None,
        look: Look::default(),
    })
    .expect("texte")
    .ids[0]
        .clone()
}

fn contents(d: &Document) -> Vec<String> {
    d.page_ids()
        .iter()
        .flat_map(|p| d.element_ids(p))
        .filter_map(|id| d.element(&id)?.text.map(|t| t.content))
        .collect()
}

#[test]
fn deleted_text_leaves_the_file_but_not_the_session() {
    let mut d = Document::blank();
    write(&mut d, None, "Bonjour");
    let id = write(&mut d, None, "SECRET-ELEVE");
    assert!(has(&saved(&d), "SECRET-ELEVE"), "présent : enregistré");
    d.apply(Command::Delete { ids: vec![id] }).expect("retrait");
    let ybin = saved(&d);
    assert!(!has(&ybin, "SECRET"), "supprimé : absent du fichier");
    assert!(has(&ybin, "Bonjour"));
    // Enregistrer ne touche pas la séance.
    assert!(d.undo());
    assert_eq!(contents(&d), ["Bonjour", "SECRET-ELEVE"]);
    assert!(has(&saved(&d), "SECRET-ELEVE"), "rendu : enregistré");
}

#[test]
fn undone_edited_and_moved_content_leaves_the_file() {
    let mut d = Document::blank();
    let id = write(&mut d, None, "Note : AAAA-AVANT");
    write(&mut d, Some(&id), "Note : douze");
    write(&mut d, None, "BBBB-ANNULE");
    d.undo();
    let page = d.page_ids()[0].clone();
    let copy = d
        .apply(Command::DuplicatePage { page })
        .expect("copie")
        .pages[0]
        .clone();
    d.apply(Command::MovePage {
        page: d.page_ids()[1].clone(),
        to: 0,
    })
    .expect("page déplacée");
    let last = d.page_ids()[1].clone();
    d.apply(Command::RemovePage { page: last })
        .expect("page retirée");
    let ybin = saved(&d);
    assert!(!has(&ybin, "AAAA") && !has(&ybin, "BBBB"));
    let n = ybin.windows(5).filter(|w| w == b"douze").count();
    assert_eq!(n, 1, "une page retirée et une déplacée : une seule copie");
    assert!(!copy.is_empty());
}

#[test]
fn removed_name_list_leaves_the_file() {
    let list = || NameListInput {
        id: "l1".into(),
        title: "Classe".into(),
        names: vec!["Alice-Martin".into()],
    };
    let mut d = Document::blank();
    let lists = vec![list()];
    d.apply(Command::SetNameLists { lists }).expect("liste");
    assert!(has(&saved(&d), "Alice-Martin"));
    let mut undone = Document::from_update_v1(&d.encode_v1()).expect("copie");
    d.apply(Command::SetNameLists { lists: vec![] })
        .expect("vidé");
    assert!(!has(&saved(&d), "Alice"));
    let lists = vec![NameListInput {
        names: vec!["Bob-Durand".into()],
        ..list()
    }];
    undone
        .apply(Command::SetNameLists { lists })
        .expect("autre liste");
    undone.undo();
    let ybin = saved(&undone);
    assert!(has(&ybin, "Alice-Martin") && !has(&ybin, "Bob"));
}

/// Le nom du fichier d'une image retirée part avec elle ; celui d'une image gardée reste.
#[test]
fn removed_image_takes_its_file_name_away() {
    let mut d = Document::blank();
    let page = d.page_ids()[0].clone();
    let mut add = |c: &str, name: &str| {
        d.apply(Command::AddImage {
            page: page.clone(),
            asset: AssetRef {
                id: c.repeat(64),
                name: name.into(),
                mime: "image/png".into(),
                size: 10.0,
            },
            w: 100.0,
            h: 100.0,
            matrix: IDENTITY,
        })
        .expect("image")
        .ids[0]
            .clone()
    };
    let gone = add("a", "photo-de-Alice.png");
    add("b", "carte.png");
    d.apply(Command::Delete { ids: vec![gone] })
        .expect("retrait");
    let file = format::save(&d, &meta()).expect("enregistrement");
    assert!(!has(&saved(&d), "Alice"));
    let back = format::load(&file).expect("relecture");
    let names: Vec<String> = back.cited_assets().into_iter().map(|a| a.name).collect();
    assert_eq!(names, ["carte.png"]);
    // Dans la séance, l'annulation rend l'image et son nom.
    d.undo();
    assert!(has(&saved(&d), "photo-de-Alice.png"));
}

/// Le chemin d'un média lié (qui porte souvent un nom de personne) part avec le média ; celui d'un média gardé reste.
#[test]
fn removed_linked_media_takes_its_path_away() {
    let mut d = Document::blank();
    let page = d.page_ids()[0].clone();
    let mut add = |c: &str, path: &str| {
        d.apply(Command::AddMedia {
            page: page.clone(),
            asset: AssetRef {
                id: c.repeat(64),
                name: "film.mp4".into(),
                mime: "video/mp4".into(),
                size: 10.0,
            },
            linked: Some(path.into()),
            media_type: MediaType::Video,
            w: 320.0,
            h: 180.0,
            duration: 2.5,
            poster: None,
            matrix: IDENTITY,
        })
        .expect("média")
        .ids[0]
            .clone()
    };
    let gone = add("a", "/home/alice/film.mp4");
    add("b", "/partage/cours.mp4");
    d.apply(Command::Delete { ids: vec![gone] })
        .expect("retrait");
    let ybin = saved(&d);
    assert!(!has(&ybin, "alice") && has(&ybin, "/partage/cours.mp4"));
}

/// Un fichier écrit avant cette version (état complet, suppressions comprises) est nettoyé au premier enregistrement.
#[test]
fn an_older_file_is_cleaned_by_its_next_save() {
    let mut d = Document::blank();
    let id = write(&mut d, None, "SECRET-ELEVE");
    write(&mut d, None, "Bonjour");
    d.apply(Command::Delete { ids: vec![id] }).expect("retrait");
    let old = format::Parts {
        manifest: format::save_parts(&d, &meta()).expect("parts").manifest,
        ybin: d.encode_v1(),
    };
    assert!(
        has(&old.ybin, "SECRET"),
        "témoin : l'ancien format le garde"
    );
    let (back, _) = format::load_parts(&old.manifest, &old.ybin).expect("ancien fichier");
    assert_eq!(contents(&back), ["Bonjour"]);
    assert!(!has(&saved(&back), "SECRET"));
}

/// D25 : les octets ne changent plus d'un enregistrement ni d'un rechargement au suivant.
#[test]
fn saved_state_is_stable() {
    let mut d = Document::blank();
    let id = write(&mut d, None, "Un");
    write(&mut d, None, "Deux");
    d.apply(Command::Delete { ids: vec![id] }).expect("retrait");
    let first = saved(&d);
    assert!(saved(&d) == first);
    let back = format::load(&format::save(&d, &meta()).expect("save")).expect("load");
    assert!(saved(&back) == first);
}

/// Le collaboratif viendra (`socle-cadrage.md`) : le fichier garde les identifiants du document vivant. Un poste qui part
/// du fichier et la séance d'origine, modifiés chacun de leur côté, se rejoignent sans doublon ni retour du contenu retiré.
#[test]
fn file_and_session_still_merge() {
    let mut live = Document::blank();
    let id = write(&mut live, None, "Retiré");
    write(&mut live, None, "Commun");
    live.apply(Command::Delete { ids: vec![id] })
        .expect("retrait");
    let file = format::save(&live, &meta()).expect("save");
    let mut peer = format::load(&file).expect("autre poste");
    write(&mut peer, None, "Ajout du poste");
    write(&mut live, None, "Ajout de la séance");
    let merge = |a: &Document, b: &Document| {
        let doc = Doc::new();
        for x in [a, b] {
            doc.transact_mut()
                .apply_update(Update::decode_v1(&x.encode_v1()).expect("état"))
                .expect("fusion");
        }
        let bytes = doc
            .transact()
            .encode_state_as_update_v1(&StateVector::default());
        contents(&Document::from_update_v1(&bytes).expect("fusionné"))
    };
    let (ab, ba) = (merge(&live, &peer), merge(&peer, &live));
    assert_eq!(ab, ba);
    let mut sorted = ab;
    sorted.sort();
    assert_eq!(sorted, ["Ajout de la séance", "Ajout du poste", "Commun"]);
}

/// Aller-retour de tous les fichiers de test : mêmes pages, mêmes éléments, mêmes fichiers joints cités.
#[test]
fn every_fixture_survives_a_save() {
    let views = |d: &Document| {
        let pages: Vec<_> = d.page_ids().iter().map(|p| d.page(p)).collect();
        let ids = d.page_ids().into_iter().flat_map(|p| d.element_ids(&p));
        let elements: Vec<_> = ids
            .map(|id| (d.element(&id), d.stroke_points(&id), d.fill_rings(&id)))
            .collect();
        format!(
            "{pages:?} {elements:?} {:?} {:?}",
            d.cited_assets(),
            d.name_lists()
        )
    };
    let dir = concat!(env!("CARGO_MANIFEST_DIR"), "/tests/fixtures");
    let mut n = 0;
    for entry in std::fs::read_dir(dir).expect("fixtures") {
        let path = entry.expect("entrée").path();
        if path.extension().is_none_or(|e| e != "roomboard") {
            continue;
        }
        let bytes = std::fs::read(&path).expect("lecture");
        let d = format::load(&bytes).expect("load");
        let back = format::load(&format::save(&d, &meta()).expect("save")).expect("relu");
        assert_eq!(views(&back), views(&d), "{}", path.display());
        n += 1;
    }
    assert!(n >= 10, "{n} fichiers");
}
