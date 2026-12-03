//! OI25-R : « fichier non accordé » pour un fichier sous `Documents\RoomBoard\Ressources` (essai par CDP, PC, 30/11).
//!
//! `link_media` et `convert_office` (main.rs) passent tous deux par `GrantedPaths::grant_if_in_scope`, avec pour
//! portée `app.fs_scope().is_allowed`. Cette portée d'exécution du greffon fs part vide (tauri-plugin-fs 2.7.1,
//! lib.rs, `Scope::new(.., allow: Vec::new())`) : la portée `fs:scope` de la capacité (`$DOCUMENT/RoomBoard/Ressources/**`)
//! n'y entre pas, elle ne vaut que pour les commandes du greffon. Seule la boîte de choix y ajoute un fichier
//! (tauri-plugin-dialog 2.8.4, commands.rs, `allow_file` sur le chemin choisi), et Tauri y range aussi la forme
//! canonique du chemin (`push_pattern`) puis canonicalise le chemin testé (`is_allowed`).
//!
//! Ces tests jouent chaque hypothèse avec un modèle de cette portée : l'ensemble des chemins canoniques choisis dans la
//! boîte. Les formes propres à Windows (`\\?\`, casse) ne tournent que sous Windows ; aucune CI Windows n'existe.
use roomboard_shell::GrantedPaths;
use std::collections::HashSet;
use std::fs;
use std::path::{Path, PathBuf};

fn dir(name: &str) -> PathBuf {
    let d = std::env::temp_dir().join(format!("rb-oi25-{}-{name}", std::process::id()));
    let _ = fs::remove_dir_all(&d);
    fs::create_dir_all(&d).unwrap();
    d
}

/// Portée d'exécution après la boîte de choix : chemins canoniques des fichiers choisis (modèle de `tauri::fs::Scope`).
fn picked(paths: &[&Path]) -> impl Fn(&Path) -> bool {
    let set: HashSet<PathBuf> = paths.iter().map(|p| p.canonicalize().unwrap()).collect();
    move |p: &Path| set.contains(&p.canonicalize().unwrap())
}

/// `Documents/RoomBoard/Ressources/clip.mp4` sous `home`, rendu avec son dossier `Ressources`.
fn ressources_file(home: &Path) -> PathBuf {
    let r = home.join("Documents").join("RoomBoard").join("Ressources");
    fs::create_dir_all(&r).unwrap();
    let f = r.join("clip.mp4");
    fs::write(&f, b"m").unwrap();
    f
}

/// Cause : l'essai par CDP appelait `link_media` sur un fichier jamais choisi dans la boîte. Portée d'exécution vide,
/// fichier jamais accordé : refus, quelle que soit la forme du chemin.
#[test]
fn ressources_file_never_picked_is_refused() {
    let f = ressources_file(&dir("never"));
    let g = GrantedPaths::default();
    assert_eq!(g.grant_if_in_scope(&f, picked(&[])), None);
}

/// Parcours réel : le même fichier choisi dans la boîte est accordé, sous le chemin canonique.
#[test]
fn ressources_file_picked_in_dialog_is_granted() {
    let f = ressources_file(&dir("picked"));
    let g = GrantedPaths::default();
    assert_eq!(
        g.grant_if_in_scope(&f, picked(&[&f])),
        Some(f.canonicalize().unwrap())
    );
    assert!(g.granted_path(&f).is_some());
}

/// Choisir un fichier n'accorde pas son voisin du même dossier (aucun dossier accordé en bloc).
#[test]
fn picking_one_file_does_not_grant_its_neighbour() {
    let f = ressources_file(&dir("neighbour"));
    let other = f.with_file_name("autre.mp4");
    fs::write(&other, b"o").unwrap();
    let g = GrantedPaths::default();
    assert_eq!(g.grant_if_in_scope(&other, picked(&[&f])), None);
}

/// Séparateurs doublés, `.` et `..` : les deux côtés comparent la forme canonique.
#[test]
fn mixed_forms_of_the_picked_path_are_granted() {
    let home = dir("forms");
    let f = ressources_file(&home);
    let messy = home
        .join("Documents")
        .join(".")
        .join("RoomBoard")
        .join("Ressources")
        .join("..")
        .join("Ressources")
        .join("clip.mp4");
    let doubled = PathBuf::from(f.to_string_lossy().replace("Ressources/", "Ressources//"));
    let g = GrantedPaths::default();
    assert!(g.grant_if_in_scope(&messy, picked(&[&f])).is_some());
    assert!(g.grant_if_in_scope(&doubled, picked(&[&messy])).is_some());
}

/// `Documents` redirigé par OneDrive, ou joint par une jonction : la boîte rend un chemin, la page en envoie un autre
/// vers le même fichier. Sous Unix, un lien symbolique de dossier joue la jonction ; les deux sens sont accordés.
#[cfg(unix)]
#[test]
fn onedrive_redirected_documents_is_granted_both_ways() {
    let home = dir("onedrive");
    let real = ressources_file(&home.join("OneDrive"));
    std::os::unix::fs::symlink(
        home.join("OneDrive").join("Documents"),
        home.join("Documents"),
    )
    .unwrap();
    let via_link = home
        .join("Documents")
        .join("RoomBoard")
        .join("Ressources")
        .join("clip.mp4");
    let g = GrantedPaths::default();
    assert_eq!(
        g.grant_if_in_scope(&via_link, picked(&[&real])),
        Some(real.canonicalize().unwrap())
    );
    let g = GrantedPaths::default();
    assert!(g.grant_if_in_scope(&real, picked(&[&via_link])).is_some());
    assert!(g.granted_path(&via_link).is_some());
}

/// Windows seulement (aucune CI Windows : à lancer par `cargo test -p roomboard-shell --test portee_oi25` sur le PC).
/// `\\?\C:\…` face à `C:\…`, casse différente, séparateurs mêlés : `canonicalize` rend la même forme des deux côtés.
#[cfg(windows)]
#[test]
fn verbatim_case_and_separators_are_granted_on_windows() {
    let f = ressources_file(&dir("windows"));
    let plain = f.to_string_lossy().trim_start_matches(r"\\?\").to_string();
    let verbatim = PathBuf::from(format!(r"\\?\{plain}"));
    let upper = PathBuf::from(plain.to_uppercase());
    let slashes = PathBuf::from(plain.replace('\\', "/"));
    for (asked, chosen) in [
        (&verbatim, PathBuf::from(&plain)),
        (&PathBuf::from(&plain), verbatim.clone()),
        (&upper, PathBuf::from(&plain)),
        (&slashes, verbatim.clone()),
    ] {
        let g = GrantedPaths::default();
        assert!(
            g.grant_if_in_scope(asked, picked(&[&chosen])).is_some(),
            "{} refusé, choisi {}",
            asked.display(),
            chosen.display()
        );
    }
}

/// Une seule aide de portée : `link_media` et `convert_office` appellent `grant_if_in_scope` avec la portée fs
/// d'exécution (src-tauri hors du workspace : prouvé par lecture de main.rs).
#[test]
fn link_media_and_convert_office_share_one_scope_check() {
    const MAIN_RS: &str = include_str!("../../../apps/desktop/src-tauri/src/main.rs");
    for c in ["fn link_media(", "fn convert_office("] {
        let body = MAIN_RS.split(c).nth(1).expect(c);
        let body = &body[..body.find("\n}\n").expect("fin de fonction")];
        assert!(
            body.contains(".grant_if_in_scope(") && body.contains(".fs_scope().is_allowed("),
            "{c} ne passe pas par grant_if_in_scope et fs_scope"
        );
    }
}
