//! OT34 (S5) : derniers documents ouverts ou enregistrés, dix au plus, le plus récent d'abord. La liste appartient à la
//! coque : la page demande l'ajout d'un chemin que l'utilisateur vient de choisir (portée vérifiée par l'appelant), et ne
//! rouvre qu'un chemin déjà dans la liste. Un chemin par ligne ; relue avant chaque changement (deux RoomBoard ouverts).
use std::fs;
use std::path::{Path, PathBuf};
use std::sync::{Mutex, PoisonError};

use crate::save::{self, SaveError};

pub const MAX: usize = 10;

#[derive(Debug, PartialEq, Eq)]
pub enum Found {
    /// Dans la liste, et le fichier est là.
    Ready,
    /// Le dossier est là, pas le fichier : retiré de la liste.
    Gone,
    /// Le dossier lui-même ne répond pas (clé retirée, réseau coupé) : gardé.
    Away,
    /// Jamais choisi par l'utilisateur.
    Unknown,
}

pub struct Recents {
    file: PathBuf,
    /// OV80 : la liste d'avant la connexion Google.
    aside: PathBuf,
    turn: Mutex<()>,
}

impl Recents {
    pub fn new(file: PathBuf, aside: PathBuf) -> Recents {
        Recents {
            file,
            aside,
            turn: Mutex::new(()),
        }
    }

    /// Liste illisible ou absente : vide.
    pub fn list(&self) -> Vec<String> {
        let text = fs::read_to_string(&self.file).unwrap_or_default();
        text.lines()
            .filter(|l| !l.is_empty())
            .take(MAX)
            .map(str::to_owned)
            .collect()
    }

    fn change(&self, f: impl FnOnce(&mut Vec<String>)) -> Result<(), SaveError> {
        let _turn = self.turn.lock().unwrap_or_else(PoisonError::into_inner);
        let mut all = self.list();
        f(&mut all);
        all.truncate(MAX);
        if let Some(dir) = self.file.parent() {
            fs::create_dir_all(dir).map_err(SaveError::Io)?;
        }
        save::save_document(&self.file, all.join("\n").as_bytes(), |_| true)
    }

    pub fn add(&self, path: &Path) -> Result<(), SaveError> {
        let Some(path) = path.to_str().filter(|p| !p.contains('\n')) else {
            return Ok(()); // nom que la liste ne sait pas écrire : le document s'ouvre, il n'y figure pas
        };
        self.change(|all| {
            all.retain(|p| p != path);
            all.insert(0, path.to_owned());
        })
    }

    pub fn clear(&self) -> Result<(), SaveError> {
        self.change(Vec::clear)
    }

    /// OV80 : la liste d'avant la connexion Google, mise de côté ; vide comprise.
    pub fn stash(&self) -> Result<(), SaveError> {
        let all = self.list().join("\n");
        if let Some(dir) = self.aside.parent() {
            fs::create_dir_all(dir).map_err(SaveError::Io)?;
        }
        save::save_document(&self.aside, all.as_bytes(), |_| true)
    }

    /// OV80 : à la déconnexion, elle reprend sa place. Impossible à lire ou à écrire : la liste est vidée, jamais laissée
    /// au collègue (OV82). `Err` : elle est encore là. Rejouable : la copie reste, la connexion suivante l'écrase.
    pub fn restore(&self) -> Result<(), SaveError> {
        let before = fs::read_to_string(&self.aside).unwrap_or_default();
        self.change(|all| {
            *all = before
                .lines()
                .filter(|l| !l.is_empty())
                .map(str::to_owned)
                .collect()
        })
        .or_else(|e| fs::remove_file(&self.file).map_err(|_| e))
    }

    pub fn find(&self, path: &str) -> Result<Found, SaveError> {
        if !self.list().iter().any(|p| p == path) {
            return Ok(Found::Unknown);
        }
        let file = Path::new(path);
        if file.is_file() {
            return Ok(Found::Ready);
        }
        if !file.parent().is_some_and(Path::is_dir) {
            return Ok(Found::Away);
        }
        self.change(|all| all.retain(|p| p != path))?;
        Ok(Found::Gone)
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn setup(name: &str) -> (PathBuf, Recents) {
        let d =
            std::env::temp_dir().join(format!("roomboard-recents-{name}-{}", std::process::id()));
        let _ = fs::remove_dir_all(&d);
        fs::create_dir_all(&d).expect("dossier");
        let r = Recents::new(
            d.join("données").join("recents"),
            d.join("données").join("avant"),
        );
        (d, r)
    }

    #[test]
    fn ten_at_most_newest_first_without_double() {
        let (d, r) = setup("dix");
        assert!(r.list().is_empty());
        for i in 0..12 {
            r.add(&d.join(format!("{i}.roomboard"))).expect("ajout");
        }
        r.add(&d.join("5.roomboard")).expect("ajout");
        let names: Vec<_> = r
            .list()
            .iter()
            .map(|p| {
                Path::new(p)
                    .file_stem()
                    .unwrap()
                    .to_str()
                    .unwrap()
                    .to_owned()
            })
            .collect();
        assert_eq!(names, ["5", "11", "10", "9", "8", "7", "6", "4", "3", "2"]);
        r.clear().expect("vidée");
        assert!(r.list().is_empty());
        let _ = fs::remove_dir_all(d);
    }

    #[test]
    fn the_list_from_before_the_sign_in_comes_back_and_no_file_is_touched() {
        let (d, r) = setup("avant");
        let [mine, theirs] = ["avant.roomboard", "pendant.roomboard"].map(|n| d.join(n));
        fs::write(&theirs, b"x").expect("fichier");
        r.add(&mine).expect("ajout");
        r.stash().expect("mise de côté");
        r.add(&theirs).expect("ajout");
        r.restore().expect("remise");
        r.restore().expect("rejouée");
        assert_eq!(r.list(), [mine.to_str().unwrap()]);
        assert!(theirs.is_file());
        // Liste vide avant la connexion : vide après.
        r.clear().expect("vidée");
        r.stash().expect("mise de côté");
        r.add(&theirs).expect("ajout");
        r.restore().expect("remise");
        assert!(r.list().is_empty());
        let _ = fs::remove_dir_all(d);
    }

    #[test]
    fn a_list_that_cannot_come_back_is_emptied_not_left_to_the_next_teacher() {
        let (d, r) = setup("illisible");
        let theirs = d.join("pendant.roomboard");
        r.add(&theirs).expect("ajout");
        r.restore().expect("copie disparue : vidée");
        assert!(r.list().is_empty());
        r.stash().expect("mise de côté");
        r.add(&theirs).expect("ajout");
        fs::write(d.join("données").join("avant"), [0xff, 0xfe]).expect("abîmée");
        r.restore().expect("copie illisible : vidée");
        assert!(r.list().is_empty());
        let _ = fs::remove_dir_all(d);
    }

    #[test]
    fn only_a_listed_file_is_ready_and_a_missing_one_leaves() {
        let (d, r) = setup("trouve");
        let here = d.join("ici.roomboard");
        let gone = d.join("parti.roomboard");
        let away = d.join("cle").join("loin.roomboard");
        fs::write(&here, b"x").expect("fichier");
        for p in [&here, &gone, &away] {
            r.add(p).expect("ajout");
        }
        let find = |p: &Path| r.find(p.to_str().unwrap()).expect("cherché");
        assert_eq!(find(&here), Found::Ready);
        assert_eq!(find(&d.join("secret.roomboard")), Found::Unknown);
        assert_eq!(find(&gone), Found::Gone);
        assert_eq!(find(&away), Found::Away);
        assert_eq!(r.list().len(), 2, "seul le disparu est retiré");
        let _ = fs::remove_dir_all(d);
    }
}
