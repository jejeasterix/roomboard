//! OT34 (C1) : copies de reprise de la coque. Chaque RoomBoard ouvert a son dossier `<base>/<instance>/`, avec un verrou du
//! système (`verrou`) tenu jusqu'à sa mort, même brutale : une instance dont le verrou se prend est morte, ses copies
//! peuvent être proposées ; celles d'une instance vivante ne se voient pas. Une copie est un dossier : `document`, un fichier
//! par média (nommé par son empreinte), `cible` (chemin et état du fichier de l'enseignant, écrits par la coque seule).
//! La page ne nomme jamais un chemin : une copie (`<instance>/<numéro>`) et un nom de fichier contrôlés ici.
use std::fs::{self, File, OpenOptions};
use std::io::{self, ErrorKind};
use std::path::{Path, PathBuf};
use std::sync::{Mutex, PoisonError};
use std::time::{Duration, SystemTime, UNIX_EPOCH};

use crate::save::{self, Draft, SaveError};

/// Durée de garde d'une copie que personne n'a reprise, comptée depuis sa dernière écriture.
pub const KEEP: Duration = Duration::from_secs(7 * 24 * 3600);
/// Fichier écrit en dernier : une copie sans lui n'a jamais été complète.
pub const DOCUMENT: &str = "document";
const TARGET: &str = "cible";
const LOCK: &str = "verrou";

/// Copie d'un RoomBoard qui n'est plus là.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Copy {
    pub id: String,
    /// Dernière écriture, en millisecondes depuis 1970.
    pub saved: u64,
    pub bytes: u64,
}

struct Instance {
    name: String,
    /// Tenu, jamais lu : le système rend le verrou à la fermeture du fichier.
    _lock: File,
}

pub struct Recovery {
    base: PathBuf,
    own: String,
    /// La nôtre, puis les mortes que nous avons prises : aucune autre fenêtre ne les propose tant que nous vivons.
    held: Mutex<Vec<Instance>>,
}

fn refused() -> SaveError {
    SaveError::NotAllowed
}

/// Dossier lisible par ce seul compte (Windows : le dossier de données l'est déjà).
fn private_dir(path: &Path) -> io::Result<()> {
    let mut b = fs::DirBuilder::new();
    b.recursive(true);
    #[cfg(unix)]
    std::os::unix::fs::DirBuilderExt::mode(&mut b, 0o700);
    b.create(path)
}

fn lock_file(path: &Path) -> io::Result<File> {
    OpenOptions::new()
        .create(true)
        .truncate(false)
        .write(true)
        .open(path)
}

/// Vrai pour un nom écrit par nous : lettres sans accent, chiffres et tirets, 40 au plus. Jamais `.`, `..` ni un séparateur.
fn plain(name: &str) -> bool {
    !name.is_empty()
        && name.len() <= 40
        && name.bytes().all(|b| b.is_ascii_alphanumeric() || b == b'-')
}

fn media(name: &str) -> bool {
    name.len() == 64
        && name
            .bytes()
            .all(|b| b.is_ascii_digit() || (b'a'..=b'f').contains(&b))
}

/// État d'un fichier : taille et date de modification. Deux états égaux : personne ne l'a réécrit entre-temps.
pub fn stamp(path: &Path) -> io::Result<String> {
    let m = fs::metadata(path)?;
    let at = m
        .modified()?
        .duration_since(UNIX_EPOCH)
        .unwrap_or_default()
        .as_nanos();
    Ok(format!("{}-{at}", m.len()))
}

impl Recovery {
    /// Prépare le dossier de cette instance. `Err` : aucune copie ne sera écrite, RoomBoard démarre quand même.
    pub fn open(base: PathBuf) -> io::Result<Recovery> {
        private_dir(&base)?;
        let _all = Self::all(&base)?;
        let at = SystemTime::now()
            .duration_since(UNIX_EPOCH)
            .unwrap_or_default()
            .as_millis();
        let own = format!("{}-{at}", std::process::id());
        let dir = base.join(&own);
        private_dir(&dir)?;
        let lock = lock_file(&dir.join(LOCK))?;
        lock.try_lock().map_err(io::Error::from)?;
        let held = Mutex::new(vec![Instance {
            name: own.clone(),
            _lock: lock,
        }]);
        Ok(Recovery { base, own, held })
    }

    /// Un seul RoomBoard à la fois crée son dossier ou cherche des morts : un dossier neuf, pas encore verrouillé, n'est
    /// jamais pris pour celui d'un mort.
    fn all(base: &Path) -> io::Result<File> {
        let f = lock_file(&base.join(LOCK))?;
        f.lock()?;
        Ok(f)
    }

    pub fn own(&self) -> &str {
        &self.own
    }

    fn dir_of(&self, copy: &str) -> Result<PathBuf, SaveError> {
        let (owner, name) = copy.split_once('/').ok_or_else(refused)?;
        let held = self.held.lock().unwrap_or_else(PoisonError::into_inner);
        if !plain(name) || !held.iter().any(|i| i.name == owner) {
            return Err(refused());
        }
        Ok(self.base.join(owner).join(name))
    }

    fn file_of(&self, copy: &str, name: &str) -> Result<PathBuf, SaveError> {
        if name != DOCUMENT && !media(name) {
            return Err(refused());
        }
        Ok(self.dir_of(copy)?.join(name))
    }

    /// Fichier de la copie à écrire par morceaux ; l'ancien reste entier jusqu'à `Draft::commit`.
    pub fn write(&self, copy: &str, name: &str) -> Result<Draft, SaveError> {
        let path = self.file_of(copy, name)?;
        private_dir(&self.dir_of(copy)?).map_err(SaveError::Io)?;
        Draft::open(&path, |p| p.file_name() == path.file_name())
    }

    pub fn read(
        &self,
        copy: &str,
        name: &str,
        offset: u64,
        len: u64,
    ) -> Result<Vec<u8>, SaveError> {
        use std::io::{Read, Seek, SeekFrom};
        let mut f = File::open(self.file_of(copy, name)?).map_err(SaveError::Io)?;
        f.seek(SeekFrom::Start(offset)).map_err(SaveError::Io)?;
        let mut out = Vec::new();
        f.take(len.min(crate::MAX_CHUNK))
            .read_to_end(&mut out)
            .map_err(SaveError::Io)?;
        Ok(out)
    }

    /// Retient le fichier de l'enseignant et son état à la dernière lecture ou écriture par RoomBoard. L'appelant a vérifié
    /// que ce chemin a été choisi par l'utilisateur.
    pub fn set_target(&self, copy: &str, path: &Path, stamp: &str) -> Result<(), SaveError> {
        let dir = self.dir_of(copy)?;
        private_dir(&dir).map_err(SaveError::Io)?;
        let path = path.to_str().filter(|p| !p.contains('\n'));
        let text = format!("{stamp}\n{}", path.ok_or_else(refused)?);
        save::save_document(&dir.join(TARGET), text.as_bytes(), |_| true)
    }

    /// Le fichier de l'enseignant, s'il est resté tel que RoomBoard l'a laissé.
    pub fn target(&self, copy: &str) -> Option<PathBuf> {
        let text = fs::read_to_string(self.dir_of(copy).ok()?.join(TARGET)).ok()?;
        let (before, path) = text.split_once('\n')?;
        let path = PathBuf::from(path);
        (stamp(&path).ok()? == before).then_some(path)
    }

    /// Prend les copies des instances mortes. Les trop vieilles, et celles qui n'ont jamais été complètes, sont retirées.
    pub fn orphans(&self) -> io::Result<Vec<Copy>> {
        let _all = Self::all(&self.base)?;
        for entry in fs::read_dir(&self.base)?.flatten() {
            let Some(name) = entry.file_name().to_str().map(str::to_owned) else {
                continue;
            };
            let mut held = self.held.lock().unwrap_or_else(PoisonError::into_inner);
            if !plain(&name) || held.iter().any(|i| i.name == name) || !entry.path().is_dir() {
                continue;
            }
            // Dossier en cours de retrait par un autre, ou verrou tenu par un vivant : laissé.
            let Ok(lock) = lock_file(&entry.path().join(LOCK)) else {
                continue;
            };
            if lock.try_lock().is_ok() {
                held.push(Instance { name, _lock: lock });
            }
        }
        let names: Vec<String> = {
            let held = self.held.lock().unwrap_or_else(PoisonError::into_inner);
            held.iter()
                .map(|i| i.name.clone())
                .filter(|n| *n != self.own)
                .collect()
        };
        let mut found = Vec::new();
        for owner in names {
            let mut left = 0;
            for entry in fs::read_dir(self.base.join(&owner))
                .into_iter()
                .flatten()
                .flatten()
            {
                let Some(name) = entry.file_name().to_str().map(str::to_owned) else {
                    continue;
                };
                if !plain(&name) || !entry.path().is_dir() {
                    continue;
                }
                let id = format!("{owner}/{name}");
                match describe(&entry.path()) {
                    Some((at, bytes)) if at.elapsed().unwrap_or_default() < KEEP => {
                        let saved = at.duration_since(UNIX_EPOCH).unwrap_or_default();
                        left += 1;
                        found.push(Copy {
                            id,
                            saved: saved.as_millis() as u64,
                            bytes,
                        });
                    }
                    _ => {
                        let _ = remove(&entry.path());
                    }
                }
            }
            if left == 0 {
                self.release(&owner);
            }
        }
        found.sort_by(|a, b| b.saved.cmp(&a.saved).then_with(|| a.id.cmp(&b.id)));
        Ok(found)
    }

    /// Rend le verrou d'une instance vide et retire son dossier (Windows refuse de retirer un fichier ouvert).
    fn release(&self, owner: &str) {
        self.held
            .lock()
            .unwrap_or_else(PoisonError::into_inner)
            .retain(|i| i.name != owner);
        let _ = fs::remove_dir_all(self.base.join(owner));
    }

    pub fn remove(&self, copy: &str) -> Result<(), SaveError> {
        match remove(&self.dir_of(copy)?) {
            Err(e) if e.kind() != ErrorKind::NotFound => Err(SaveError::Io(e)),
            _ => Ok(()),
        }
    }

    /// Fin normale : le dossier de cette instance part s'il ne garde aucune copie complète.
    pub fn close(&self) {
        let dir = self.base.join(&self.own);
        let kept = fs::read_dir(&dir)
            .into_iter()
            .flatten()
            .flatten()
            .any(|e| describe(&e.path()).is_some());
        if !kept {
            self.release(&self.own);
        }
    }
}

/// Date de la dernière écriture et taille totale ; `None` : jamais complète.
fn describe(dir: &Path) -> Option<(SystemTime, u64)> {
    let at = fs::metadata(dir.join(DOCUMENT)).ok()?.modified().ok()?;
    let files = fs::read_dir(dir).ok()?.flatten();
    Some((
        at,
        files.filter_map(|f| Some(f.metadata().ok()?.len())).sum(),
    ))
}

/// `document` d'abord : un retrait interrompu ne laisse pas une copie qui se proposerait à moitié vide.
fn remove(dir: &Path) -> io::Result<()> {
    match fs::remove_file(dir.join(DOCUMENT)) {
        Err(e) if e.kind() != ErrorKind::NotFound => return Err(e),
        _ => {}
    }
    fs::remove_dir_all(dir)
}

#[cfg(test)]
mod tests {
    use super::*;

    const HASH: &str = "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa";

    fn base(name: &str) -> PathBuf {
        let d =
            std::env::temp_dir().join(format!("roomboard-reprise-{name}-{}", std::process::id()));
        let _ = fs::remove_dir_all(&d);
        d
    }

    fn put(r: &Recovery, copy: &str, name: &str, bytes: &[u8]) {
        let mut d = r.write(copy, name).expect("ouvert");
        d.write(bytes).expect("écrit");
        d.commit().expect("rangé");
    }

    /// Une instance morte : son dossier reste, son verrou est rendu (ce que fait le système à la mort du processus).
    fn dead(b: &Path, bytes: &[u8]) -> String {
        std::thread::sleep(Duration::from_millis(2)); // un nom d'instance par milliseconde
        let r = Recovery::open(b.to_path_buf()).expect("ouverte");
        let copy = format!("{}/1", r.own());
        put(&r, &copy, HASH, b"photo");
        put(&r, &copy, DOCUMENT, bytes);
        copy
    }

    #[test]
    fn a_dead_instance_leaves_its_copy_and_a_living_one_hides_it() {
        let b = base("morte");
        let alive = Recovery::open(b.clone()).expect("vivante");
        put(&alive, &format!("{}/1", alive.own()), DOCUMENT, b"vivant");
        let copy = dead(&b, b"trait");
        let next = Recovery::open(b.clone()).expect("suivante");
        let found = next.orphans().expect("liste");
        assert_eq!(found.len(), 1, "{found:?}");
        assert_eq!((found[0].id.as_str(), found[0].bytes), (copy.as_str(), 10));
        assert_eq!(next.read(&copy, DOCUMENT, 0, 99).expect("lue"), b"trait");
        assert_eq!(next.read(&copy, HASH, 2, 2).expect("lue"), b"ot");
        assert!(
            alive.orphans().expect("liste").is_empty(),
            "prise par `next`, elle ne se propose pas deux fois"
        );
        next.remove(&copy).expect("retirée");
        assert!(next.orphans().expect("liste").is_empty());
        assert!(!b.join(copy.split('/').next().unwrap()).exists());
        let _ = fs::remove_dir_all(b);
    }

    #[test]
    fn a_stop_while_writing_keeps_the_previous_document() {
        let b = base("coupee");
        let copy = {
            let r = Recovery::open(b.clone()).expect("ouverte");
            let copy = format!("{}/1", r.own());
            put(&r, &copy, DOCUMENT, b"avant");
            let mut d = r.write(&copy, DOCUMENT).expect("ouvert");
            d.write(b"apr").expect("morceau");
            std::mem::forget(d); // arrêt brutal : ni rangé, ni nettoyé
            copy
        };
        let next = Recovery::open(b.clone()).expect("suivante");
        assert_eq!(next.orphans().expect("liste").len(), 1);
        assert_eq!(next.read(&copy, DOCUMENT, 0, 99).expect("lue"), b"avant");
        let _ = fs::remove_dir_all(b);
    }

    #[test]
    fn old_and_never_finished_copies_are_removed() {
        let b = base("vieille");
        let copy = dead(&b, b"vieux");
        let old = SystemTime::now() - KEEP - Duration::from_secs(60);
        let doc = b.join(&copy).join(DOCUMENT);
        let f = OpenOptions::new().write(true).open(doc).expect("document");
        f.set_modified(old).expect("date");
        drop(f);
        {
            std::thread::sleep(Duration::from_millis(2));
            let r = Recovery::open(b.clone()).expect("ouverte");
            put(&r, &format!("{}/1", r.own()), HASH, b"media seul");
        }
        std::thread::sleep(Duration::from_millis(2));
        let next = Recovery::open(b.clone()).expect("suivante");
        assert!(next.orphans().expect("liste").is_empty());
        let left: Vec<_> = fs::read_dir(&b).expect("base").flatten().collect();
        assert_eq!(
            left.len(),
            2,
            "le verrou commun et notre dossier : {left:?}"
        );
        let _ = fs::remove_dir_all(b);
    }

    #[test]
    fn the_page_names_neither_a_path_nor_another_instance() {
        let b = base("noms");
        let r = Recovery::open(b.clone()).expect("ouverte");
        let own = r.own().to_string();
        for copy in [
            "1".to_string(),
            "autre/1".into(),
            format!("{own}/.."),
            format!("{own}/a/b"),
            format!("{own}/"),
            format!("{own}/a\\b"),
        ] {
            assert!(
                matches!(r.write(&copy, DOCUMENT), Err(SaveError::NotAllowed)),
                "{copy}"
            );
            assert!(r.remove(&copy).is_err(), "{copy}");
        }
        for name in ["cible", "verrou", "../x", "document.exe", &HASH[1..]] {
            assert!(
                matches!(
                    r.write(&format!("{own}/1"), name),
                    Err(SaveError::NotAllowed)
                ),
                "{name}"
            );
        }
        let _ = fs::remove_dir_all(b);
    }

    #[test]
    fn the_target_is_given_back_only_if_the_file_did_not_change() {
        let b = base("cible");
        let r = Recovery::open(b.clone()).expect("ouverte");
        let copy = format!("{}/1", r.own());
        let file = b.join("cours.roomboard");
        fs::write(&file, b"lundi").expect("fichier");
        r.set_target(&copy, &file, &stamp(&file).expect("état"))
            .expect("retenue");
        assert_eq!(r.target(&copy).as_deref(), Some(file.as_path()));
        fs::write(&file, b"mardi, plus long").expect("fichier");
        assert_eq!(r.target(&copy), None, "réécrit ailleurs");
        fs::remove_file(&file).expect("retiré");
        assert_eq!(r.target(&copy), None, "disparu");
        let _ = fs::remove_dir_all(b);
    }

    #[test]
    fn a_normal_end_leaves_nothing() {
        let b = base("fin");
        let r = Recovery::open(b.clone()).expect("ouverte");
        let copy = format!("{}/1", r.own());
        put(&r, &copy, DOCUMENT, b"x");
        r.close();
        assert!(b.join(&copy).exists(), "une copie complète reste");
        r.remove(&copy).expect("retirée");
        r.close();
        assert!(!b.join(r.own()).exists());
        let _ = fs::remove_dir_all(b);
    }
}
