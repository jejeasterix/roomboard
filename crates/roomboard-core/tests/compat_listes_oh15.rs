//! OH15 (DA-1, DA-2) : listes de noms du tableau dans `meta.nameLists`. Un ancien fichier (sans liste) se relit vide et
//! se réenregistre à l'identique ; un fichier avec listes fait l'aller-retour ; `SetNameLists` est une étape ; un refus
//! n'écrit rien et ne cite aucun nom ; copier une page ou des éléments n'emporte aucune liste.
use roomboard_core::commands::{Command, CommandError};
use roomboard_core::document::Document;
use roomboard_core::format::{load, save, SaveMeta};
use roomboard_core::name_lists::NameListInput;

const OLD: &[u8] = include_bytes!("fixtures/grille-og72.roomboard");
const SOCLE: &[u8] = include_bytes!("fixtures/socle-v1.roomboard");

fn meta() -> SaveMeta {
    meta_at("2026-11-29T00:00:00Z")
}

/// Date d'écriture de chaque ancien fichier (`compat_grille_og72.rs`, `compat_socle.rs`) : réenregistré avec la sienne.
fn meta_at(now: &str) -> SaveMeta {
    SaveMeta {
        app_version: "0.1.0".into(),
        now: now.into(),
        created: None,
    }
}

fn list(id: &str, title: &str, names: &[&str]) -> NameListInput {
    NameListInput {
        id: id.into(),
        title: title.into(),
        names: names.iter().map(|s| s.to_string()).collect(),
    }
}

fn set(d: &mut Document, lists: Vec<NameListInput>) -> Result<u64, CommandError> {
    d.apply(Command::SetNameLists { lists }).map(|c| c.version)
}

#[test]
fn old_fixture_without_lists_resaves_identically() {
    for (bytes, now) in [
        (OLD, "2026-11-29T00:00:00Z"),
        (SOCLE, "2026-11-20T00:00:00Z"),
    ] {
        let d = load(bytes).expect("load");
        assert!(d.name_lists().is_empty());
        assert!(
            save(&d, &meta_at(now)).expect("resave") == bytes,
            "ancien fichier réenregistré à l'identique"
        );
    }
}

#[test]
fn lists_round_trip_with_duplicates_and_accents() {
    let mut d = Document::blank();
    let lists = vec![
        list(
            "a",
            "Classe",
            &["Alice", "Bruno", "Chloé", "Lucas", "Lucas"],
        ),
        list("b", "CM2 B", &["Zoé", "Élodie 🙂"]),
    ];
    set(&mut d, lists).expect("listes");
    let file = save(&d, &meta()).expect("save");
    let back = load(&file).expect("load");
    let v = back.name_lists();
    assert_eq!(v.len(), 2);
    assert_eq!(
        v[0].names,
        vec!["Alice", "Bruno", "Chloé", "Lucas", "Lucas"]
    );
    assert_eq!((v[1].id.as_str(), v[1].title.as_str()), ("b", "CM2 B"));
    assert!(
        save(&back, &meta()).expect("resave") == file,
        "octets stables au rechargement"
    );
}

#[test]
fn set_name_lists_is_one_step_same_is_none_empty_removes() {
    let mut d = Document::blank();
    let v0 = d.version();
    let v1 = set(&mut d, vec![list("a", "Classe", &["Alice"])]).expect("liste");
    assert_eq!(v1, v0 + 1);
    assert!(d.can_undo());
    assert_eq!(
        set(&mut d, vec![list("a", "Classe", &["Alice"])]).expect("même"),
        v1,
        "mêmes listes : aucune étape"
    );
    assert!(d.undo());
    assert!(d.name_lists().is_empty(), "annuler retire la liste");
    assert!(d.redo());
    assert_eq!(d.name_lists()[0].names, vec!["Alice"]);
    set(&mut d, vec![]).expect("vide");
    assert!(d.name_lists().is_empty());
}

#[test]
fn refusals_write_nothing_and_name_nobody() {
    let mut d = Document::blank();
    let v = d.version();
    let long = "é".repeat(81);
    let many: Vec<String> = (0..201).map(|i| format!("N{i}")).collect();
    let bad = vec![
        vec![list("a", "", &["Zoé-secret", ""])],
        vec![list("a", "", &[long.as_str()])],
        vec![list("a", "", &["Zoé-secret\nX"])],
        vec![NameListInput {
            id: "a".into(),
            title: String::new(),
            names: many,
        }],
        vec![list("a", &"t".repeat(61), &["Zoé-secret"])],
        vec![list("a", "", &["Zoé-secret"]), list("a", "", &["Y"])],
        vec![list("", "", &["Zoé-secret"])],
        (0..21).map(|i| list(&format!("l{i}"), "", &[])).collect(),
    ];
    for lists in bad {
        let e = d.apply(Command::SetNameLists { lists }).expect_err("refus");
        assert_eq!(e, CommandError::BadNames);
        assert!(
            !e.to_string().contains("Zoé"),
            "le message ne cite aucun nom"
        );
    }
    assert_eq!(d.version(), v);
    assert!(!d.can_undo());
    let ok = "é".repeat(80);
    set(&mut d, vec![list("a", &"t".repeat(60), &[ok.as_str()])]).expect("80 caractères acceptés");
}

#[test]
fn extract_and_extract_page_carry_no_lists() {
    let mut d = Document::blank();
    set(&mut d, vec![list("a", "Classe", &["Alice"])]).expect("liste");
    let p = d.page_ids()[0].clone();
    assert!(d.extract(&p, &[]).expect("extract").name_lists().is_empty());
    assert!(d
        .extract_page(&p)
        .expect("extract_page")
        .name_lists()
        .is_empty());
}

#[test]
fn page_commands_keep_lists() {
    let mut d = Document::blank();
    set(&mut d, vec![list("a", "Classe", &["Alice"])]).expect("liste");
    let p = d.page_ids()[0].clone();
    d.apply(Command::add_page(Some(p))).expect("page");
    assert_eq!(
        d.name_lists()[0].names,
        vec!["Alice"],
        "une page ajoutée ne touche pas aux listes"
    );
}
