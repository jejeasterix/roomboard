//! OH13 (cadrage #2 à #6, #10, DA-2) : rideau et projecteur par page, racine `covers`, hors annulation.
use roomboard_core::commands::{Command, CommandError};
use roomboard_core::cover::{Curtain, SpotShape, Spotlight, DEFAULT_SHADE};
use roomboard_core::document::Document;
use roomboard_core::format::{load, save, SaveMeta};

const OLD: &[u8] = include_bytes!("fixtures/socle-v1.roomboard");

/// Méta de `compat_socle.rs` (C1) : `manifest.modified = meta.now`, la date doit être celle du fichier ancien.
fn meta() -> SaveMeta {
    SaveMeta {
        app_version: "0.1.0".into(),
        now: "2026-11-20T00:00:00Z".into(),
        created: None,
    }
}

fn first(d: &Document) -> String {
    d.page_ids()[0].clone()
}

fn top(y: f64) -> Curtain {
    Curtain {
        top: Some(y),
        bottom: None,
        left: None,
        right: None,
    }
}

fn spot() -> Spotlight {
    Spotlight {
        shape: SpotShape::Round,
        x: 100.0,
        y: 100.0,
        w: 400.0,
        h: 400.0,
        shade: DEFAULT_SHADE,
    }
}

fn set_curtain(d: &mut Document, p: &str, c: Option<Curtain>) {
    d.apply(Command::SetCurtain {
        page: p.into(),
        curtain: c,
    })
    .expect("rideau");
}

/// Une étape suivie : ajouter une page (patron des tests de `compat_grille_og72.rs`).
fn tracked_step(d: &mut Document) {
    d.apply(Command::add_page(None)).expect("page");
}

/// Test qui distingue les deux patrons (DA-2) : rangé dans la `Y.Map` de la page (comme `SetGrid`), le rideau
/// voyagerait avec le retrait puis la réinsertion suivis de `MovePage` (`reinsert_kept`) ; annuler restaurerait la
/// page d'avant le déplacement, donc le rideau à 100. Rangé dans la racine `covers`, il reste à 700.
#[test]
fn move_page_undo_keeps_pulled_curtain() {
    // (a) de #6.
    let mut d = Document::blank();
    let p = first(&d);
    tracked_step(&mut d);
    set_curtain(&mut d, &p, Some(top(100.0)));
    d.apply(Command::MovePage {
        page: p.clone(),
        to: 1,
    })
    .unwrap();
    assert_eq!(d.page_ids()[1], p, "la page a bougé");
    set_curtain(&mut d, &p, Some(top(700.0)));
    assert!(d.undo());
    assert_eq!(d.page_ids()[0], p, "la page revient à son rang");
    assert_eq!(
        d.page(&p).unwrap().curtain,
        Some(top(700.0)),
        "le rideau garde la position tirée"
    );
    assert!(d.redo());
    assert_eq!(d.page_ids()[1], p);
    assert_eq!(d.page(&p).unwrap().curtain, Some(top(700.0)));
}

#[test]
fn set_curtain_shows_in_page_view_without_undo_step() {
    let mut d = Document::blank();
    let p = first(&d);
    let v0 = d.version();
    set_curtain(&mut d, &p, Some(top(540.0)));
    assert_eq!(d.page(&p).unwrap().curtain, Some(top(540.0)));
    assert!(
        d.version() > v0,
        "la version monte : l'onglet devient modifié (#7)"
    );
    assert!(!d.can_undo(), "aucune étape (#6)");
}

#[test]
fn launched_curtain_has_no_edge() {
    let mut d = Document::blank();
    let p = first(&d);
    let full = Curtain {
        top: None,
        bottom: None,
        left: None,
        right: None,
    };
    set_curtain(&mut d, &p, Some(full.clone()));
    assert_eq!(d.page(&p).unwrap().curtain, Some(full));
}

#[test]
fn same_value_writes_nothing_and_none_removes() {
    let mut d = Document::blank();
    let p = first(&d);
    set_curtain(&mut d, &p, Some(top(10.0)));
    let v = d.version();
    set_curtain(&mut d, &p, Some(top(10.0)));
    assert_eq!(d.version(), v, "même valeur : aucune écriture (D38)");
    set_curtain(&mut d, &p, None);
    assert_eq!(d.page(&p).unwrap().curtain, None);
    let v = d.version();
    set_curtain(&mut d, &p, None);
    assert_eq!(d.version(), v, "rien à retirer : aucune écriture");
}

#[test]
fn bad_cover_and_unknown_page_are_refused() {
    let mut d = Document::blank();
    let p = first(&d);
    let bad_curtain = Curtain {
        top: Some(f64::NAN),
        bottom: None,
        left: None,
        right: None,
    };
    assert_eq!(
        d.apply(Command::SetCurtain {
            page: p.clone(),
            curtain: Some(bad_curtain)
        })
        .err(),
        Some(CommandError::BadCover)
    );
    for s in [
        Spotlight { w: 0.0, ..spot() },
        Spotlight { h: -1.0, ..spot() },
        Spotlight {
            x: f64::INFINITY,
            ..spot()
        },
        Spotlight {
            shade: 0.2,
            ..spot()
        },
        Spotlight {
            shade: 1.01,
            ..spot()
        },
    ] {
        assert_eq!(
            d.apply(Command::SetSpotlight {
                page: p.clone(),
                spotlight: Some(s)
            })
            .err(),
            Some(CommandError::BadCover)
        );
    }
    assert_eq!(
        d.apply(Command::SetCurtain {
            page: "absente".into(),
            curtain: Some(top(1.0))
        })
        .err(),
        Some(CommandError::UnknownPage("absente".into()))
    );
}

#[test]
fn spotlight_round_trip_and_both_together() {
    let mut d = Document::blank();
    let p = first(&d);
    d.apply(Command::SetSpotlight {
        page: p.clone(),
        spotlight: Some(spot()),
    })
    .unwrap();
    set_curtain(&mut d, &p, Some(top(200.0)));
    let v = d.page(&p).unwrap();
    assert_eq!((v.curtain, v.spotlight), (Some(top(200.0)), Some(spot())));
    let bytes = save(&d, &meta()).unwrap();
    let back = load(&bytes).unwrap();
    let v = back.page(&p).unwrap();
    assert_eq!(
        (v.curtain, v.spotlight),
        (Some(top(200.0)), Some(spot())),
        "enregistré, rouvert, relu (#4)"
    );
}

#[test]
fn old_file_opens_without_covers_and_resaves_identically() {
    let d = load(OLD).expect("fichier ancien");
    for p in d.page_ids() {
        let v = d.page(&p).unwrap();
        assert_eq!((v.curtain, v.spotlight), (None, None));
    }
    assert!(
        save(&d, &meta()).unwrap() == OLD,
        "racine `covers` vide : non encodée"
    );
}

#[test]
fn undo_never_touches_covers() {
    // (c) de #6 : trait (ici une page ajoutée, étape suivie), rideau tiré, annuler : l'étape part, le rideau reste.
    let mut d = Document::blank();
    let p = first(&d);
    tracked_step(&mut d);
    set_curtain(&mut d, &p, Some(top(300.0)));
    assert!(d.undo());
    assert_eq!(d.page_ids().len(), 1);
    assert_eq!(d.page(&p).unwrap().curtain, Some(top(300.0)));
    assert!(d.redo());
    assert_eq!(d.page(&p).unwrap().curtain, Some(top(300.0)));
}

#[test]
fn remove_page_undo_brings_curtain_back() {
    // (b) de #6 et #10 : entrée gardée, ignorée tant que la page n'existe pas.
    let mut d = Document::blank();
    tracked_step(&mut d);
    let p = d.page_ids()[1].clone();
    set_curtain(&mut d, &p, Some(top(50.0)));
    d.apply(Command::RemovePage { page: p.clone() }).unwrap();
    assert!(d.page(&p).is_none());
    assert!(d.undo());
    assert_eq!(d.page(&p).unwrap().curtain, Some(top(50.0)));
}

#[test]
fn duplicate_page_copies_covers() {
    let mut d = Document::blank();
    let p = first(&d);
    set_curtain(&mut d, &p, Some(top(400.0)));
    d.apply(Command::SetSpotlight {
        page: p.clone(),
        spotlight: Some(spot()),
    })
    .unwrap();
    let ch = d.apply(Command::DuplicatePage { page: p.clone() }).unwrap();
    let copy = ch.pages[0].clone();
    assert_ne!(copy, p);
    assert_eq!(ch.version, d.version(), "Change.version = dernière version");
    let v = d.page(&copy).unwrap();
    assert_eq!((v.curtain, v.spotlight), (Some(top(400.0)), Some(spot())));
    set_curtain(&mut d, &copy, None);
    assert_eq!(
        d.page(&p).unwrap().curtain,
        Some(top(400.0)),
        "copie indépendante"
    );
}

#[test]
fn duplicate_page_undo_redo_reattaches_covers() {
    let mut d = Document::blank();
    let p = first(&d);
    set_curtain(&mut d, &p, Some(top(400.0)));
    let ch = d.apply(Command::DuplicatePage { page: p.clone() }).unwrap();
    let copy = ch.pages[0].clone();
    assert!(d.undo());
    assert!(d.page(&copy).is_none());
    assert_eq!(d.page(&p).unwrap().curtain, Some(top(400.0)));
    assert!(d.redo());
    assert_eq!(d.page(&copy).unwrap().curtain, Some(top(400.0)));
    assert_eq!(d.page(&p).unwrap().curtain, Some(top(400.0)));
}

#[test]
fn duplicate_page_without_covers_stays_one_transaction() {
    // Le test `duplicate_page_*` de copy.rs compte une transaction : sans entrée, aucune écriture de plus.
    let mut d = Document::blank();
    let p = first(&d);
    let v0 = d.version();
    d.apply(Command::DuplicatePage { page: p }).unwrap();
    assert_eq!(d.version(), v0 + 1);
}

#[test]
fn unknown_spot_shape_reads_round_and_is_kept() {
    // Review Focus 2 : U3. La valeur brute est posée par un autre écrivain (accès de test de la crate).
    let mut d = Document::blank();
    let p = first(&d);
    d.apply(Command::SetSpotlight {
        page: p.clone(),
        spotlight: Some(Spotlight {
            shape: SpotShape::Rect,
            ..spot()
        }),
    })
    .unwrap();
    roomboard_core::cover::testing::set_raw_shape(&d, &p, "star");
    assert_eq!(
        d.page(&p).unwrap().spotlight.unwrap().shape,
        SpotShape::Round
    );
    let back = load(&save(&d, &meta()).unwrap()).unwrap();
    assert_eq!(
        roomboard_core::cover::testing::raw_shape(&back, &p).as_deref(),
        Some("star")
    );
}
