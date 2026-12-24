//! Fichiers abîmés (OS8, revue OR90 § 6, trou 1) : un `.roomboard` coupé ou dont un octet a changé est refusé ou lu, jamais
//! une panique. Dans la page, une panique du cœur casse tous les tableaux ouverts.
use std::panic::{catch_unwind, AssertUnwindSafe};

use roomboard_core::commands::Command;
use roomboard_core::document::Document;
use roomboard_core::format::{self, Parts, SaveMeta};
use roomboard_core::query::Bounds;
use roomboard_formats::container::{self, sha256_hex, AssetBytes};

/// Documents écrits par RoomBoard : traits, formes, texte, grille, images, PDF, tableaux.
const FILES: [(&str, &[u8]); 9] = [
    (
        "socle",
        include_bytes!("../../roomboard-core/tests/fixtures/socle-v1.roomboard"),
    ),
    (
        "grille",
        include_bytes!("../../roomboard-core/tests/fixtures/grille-og72.roomboard"),
    ),
    (
        "image",
        include_bytes!("../../roomboard-core/tests/fixtures/image-c5.roomboard"),
    ),
    (
        "image retouchée",
        include_bytes!("../../roomboard-core/tests/fixtures/image-c6b-brut.roomboard"),
    ),
    (
        "pdf",
        include_bytes!("../../roomboard-core/tests/fixtures/pdf-c12.roomboard"),
    ),
    (
        "tableau",
        include_bytes!("../../roomboard-core/tests/fixtures/tableau-4x3.roomboard"),
    ),
    (
        "fusion",
        include_bytes!("../../roomboard-core/tests/fixtures/tableau-fusion-ombrage.roomboard"),
    ),
    (
        "inconnu",
        include_bytes!("../../roomboard-core/tests/fixtures/element-inconnu.roomboard"),
    ),
    (
        "groupes",
        include_bytes!("../../roomboard-core/tests/fixtures/fragment-v1.rbitem"),
    ),
];

fn meta() -> SaveMeta {
    SaveMeta {
        app_version: "0.1.0".into(),
        now: "2026-12-24T00:00:00Z".into(),
        created: None,
    }
}

fn parts_of(name: &str, file: &[u8]) -> Parts {
    container::read(file)
        .unwrap_or_else(|e| panic!("{name} : {e}"))
        .parts
}

/// Ce que la page fait d'un document ouvert : tout lire, tout peindre, viser, écrire un trait, annuler, enregistrer.
fn use_it(mut d: Document) {
    for p in d.page_ids() {
        let ids = d.element_ids(&p);
        let _ = (
            d.page(&p),
            d.element_kinds(&p),
            d.bounds(&ids),
            d.snap_box(&ids),
        );
        for id in &ids {
            let _ = (d.element(id), d.outline(id), d.fill_rings(id));
        }
        let all = Bounds {
            x0: -1e4,
            y0: -1e4,
            x1: 1e4,
            y1: 1e4,
        };
        let _ = (
            d.hit_test(&p, 100.0, 100.0, 8.0),
            d.ids_in_rect(&p, all),
            d.snap_point(&p, 3.0, 3.0),
        );
        let _ = d.apply(Command::Transform {
            ids: ids.clone(),
            matrix: [1.0, 0.0, 0.0, 1.0, 5.0, 5.0],
        });
        let _ = d.apply(Command::DuplicatePage { page: p.clone() });
        let _ = d.apply(Command::Delete { ids });
    }
    while d.undo() {}
    let _ = (d.cited_assets(), format::save_parts(&d, &meta()));
}

fn no_panic(what: &str, open: impl FnOnce() -> Option<Document>) -> bool {
    let done = catch_unwind(AssertUnwindSafe(|| open().map(use_it).is_some()));
    done.unwrap_or_else(|_| panic!("panique : {what}"))
}

/// Joue `case` sur chaque fichier dans son propre fil.
fn on_each_file(case: fn(&str, &[u8])) {
    std::thread::scope(|s| {
        for (name, file) in FILES {
            s.spawn(move || case(name, file));
        }
    });
}

#[test]
fn intact_files_open() {
    on_each_file(|name, file| {
        let p = parts_of(name, file);
        assert!(
            format::load_parts(&p.manifest, &p.ybin).is_ok()
                || format::load_fragment_parts(&p.manifest, &p.ybin).is_ok(),
            "{name}"
        );
    });
}

/// Le ZIP coupé (copie interrompue, clé retirée) ou un octet changé : la somme de contrôle arrête presque tout.
#[test]
fn a_cut_or_altered_container_never_panics() {
    let image = b"\x89PNG\r\n\x1a\n octets".to_vec();
    let id = sha256_hex(&image);
    let file = container::write(
        &parts_of("tableau", FILES[5].1),
        &[AssetBytes {
            id: &id,
            mime: "image/png",
            bytes: &image,
        }],
    )
    .expect("écrit");
    let open = |f: &[u8]| {
        let u = container::read(f).ok()?;
        Some(format::load_parts(&u.parts.manifest, &u.parts.ybin).ok()?.0)
    };
    assert!(no_panic("fichier entier", || open(&file)));
    for n in 0..file.len() {
        assert!(
            !no_panic(&format!("coupé à {n}"), || open(&file[..n])),
            "fichier coupé à {n} ouvert sans rien dire"
        );
    }
    for i in 0..file.len() {
        for x in [0x01, 0xff] {
            let mut f = file.clone();
            f[i] ^= x;
            no_panic(&format!("octet {i} ^ {x:#x}"), || open(&f));
        }
    }
}

/// `document.ybin` abîmé sans le ZIP pour l'arrêter : yrs décode des octets quelconques, puis le cœur lit ce qui en sort.
/// Limite connue : `^ 0x02` à l'octet 1756 du tableau change un `Y.Text` en `Y.Array` ; yrs 0.28.2 lit alors sans fin un
/// tableau qui porte une chaîne accentuée (`BlockIter::slice`). La somme de contrôle du ZIP l'arrête, sauf fichier fabriqué.
#[test]
fn a_cut_or_altered_document_never_panics() {
    on_each_file(|name, file| {
        let p = parts_of(name, file);
        let open = |ybin: &[u8]| {
            format::load_parts(&p.manifest, ybin)
                .or_else(|_| format::load_fragment_parts(&p.manifest, ybin))
                .ok()
                .map(|d| d.0)
        };
        for n in 0..p.ybin.len() {
            no_panic(&format!("{name}, document coupé à {n}"), || {
                open(&p.ybin[..n])
            });
        }
        for i in 0..p.ybin.len() {
            for x in [0x01, 0x80, 0xff] {
                let mut y = p.ybin.clone();
                y[i] ^= x;
                no_panic(&format!("{name}, octet {i} ^ {x:#x}"), || open(&y));
            }
        }
    });
}
