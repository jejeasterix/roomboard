//! Garde de compatibilité (OH62) : `grille-og72.roomboard` a été écrit une fois par le code de `main` 253675b1 (avant
//! OH62) : une fiche PDF A4 et une page blanche, `ApplyGrid` sur les deux avec `new_pages` (le même pas de 73,14 unités,
//! 8 mm de la fiche, partout et dans `meta.grid`). Il ne se régénère pas. Le format ne change pas : le fichier se lit tel
//! quel, se réenregistre à l'identique, et une page ajoutée reprend `meta.grid` tel qu'il est écrit.
use roomboard_core::commands::Command;
use roomboard_core::format::{load, save, SaveMeta};

const FIXTURE: &[u8] = include_bytes!("fixtures/grille-og72.roomboard");
const OLD_STEP: f64 = 73.142_315_347_928_64;

fn meta() -> SaveMeta {
    SaveMeta {
        app_version: "0.1.0".into(),
        now: "2026-11-29T00:00:00Z".into(),
        created: None,
    }
}

fn step(d: &roomboard_core::document::Document, page: &str) -> f64 {
    d.page(page).and_then(|v| v.grid).expect("grille").levels[0].spacing_x
}

#[test]
fn grid_og72_fixture_reads_as_written_and_new_apply_converts() {
    let mut d = load(FIXTURE).expect("load");
    let pages = d.page_ids();
    assert_eq!(pages.len(), 2);
    for p in &pages {
        assert_eq!(step(&d, p), OLD_STEP, "pas lu tel qu'écrit");
    }
    assert!(
        save(&d, &meta()).expect("resave") == FIXTURE,
        "fichier d'avant OH62 réenregistré à l'identique"
    );
    let n = d.apply(Command::add_page(None)).expect("page").pages[0].clone();
    assert_eq!(step(&d, &n), OLD_STEP, "meta.grid repris tel qu'écrit");
    assert!(d.undo());
    // Un nouvel « Appliquer à » depuis la fiche A4 convertit la page blanche : 8 mm sur 297 mm de 1920 unités.
    let g = d.page(&pages[0]).and_then(|v| v.grid);
    let mut g = g.expect("grille");
    g.levels[0].color = "#000000".into();
    d.apply(Command::ApplyGrid {
        pages: pages.clone(),
        grid: Some(g),
        new_pages: true,
        from: pages[0].clone(),
    })
    .expect("grille");
    assert_eq!(step(&d, &pages[0]), OLD_STEP);
    assert!((step(&d, &pages[1]) - 8.0 * 1920.0 / 297.0).abs() < 1e-9);
}
