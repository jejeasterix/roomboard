//! OS4 (H3) : enregistrement d'un document sans jamais détruire la version d'avant. Le contenu part dans un fichier
//! temporaire du même dossier, synchronisé, puis renommé sur la cible (même règle que `writeAtomic` de la CLI, D3).
//! Repli sur place quand le dossier refuse un nouveau fichier ou que le renommage est refusé : l'ancien contenu est
//! gardé en mémoire et remis si l'écriture échoue.
use std::collections::HashMap;
use std::fmt;
use std::fs::{self, File, OpenOptions};
use std::io::{self, ErrorKind, Read, Seek, SeekFrom, Write};
use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicU64, Ordering};
use std::sync::{Mutex, MutexGuard, PoisonError};

#[derive(Debug)]
pub enum SaveError {
    /// La cible réelle n'est pas dans la portée donnée par la boîte de fichiers.
    NotAllowed,
    Io(io::Error),
    /// Repli sur place : l'écriture a échoué, et l'ancien contenu n'a pas pu être remis.
    Damaged(io::Error),
}

impl fmt::Display for SaveError {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            SaveError::NotAllowed => write!(f, "fichier non accordé"),
            SaveError::Io(e) => write!(f, "{e}"),
            SaveError::Damaged(e) => write!(
                f,
                "{e} ; le fichier d'origine est abîmé, enregistrez une copie ailleurs"
            ),
        }
    }
}

/// Fichier réellement écrit : un lien symbolique reste un lien, sa cible (même absente) est écrite.
fn real_target(path: &Path) -> io::Result<PathBuf> {
    match path.canonicalize() {
        Ok(c) => Ok(c),
        Err(e) if e.kind() == ErrorKind::NotFound => match fs::read_link(path) {
            Ok(link) => Ok(path.parent().unwrap_or(Path::new("")).join(link)),
            Err(_) => Ok(path.to_path_buf()),
        },
        Err(e) => Err(e),
    }
}

/// Nom court et indépendant de celui du document : un nom de document déjà à la longueur maximale reste enregistrable.
fn temp_beside(target: &Path) -> PathBuf {
    static SEQ: AtomicU64 = AtomicU64::new(0);
    let n = SEQ.fetch_add(1, Ordering::Relaxed);
    target.with_file_name(format!(".roomboard-{}-{n}.tmp", std::process::id()))
}

/// Un temporaire laissé par un arrêt brutal (même numéro de processus réattribué) est sauté, jamais écrasé.
fn create_temp(target: &Path) -> io::Result<(PathBuf, File)> {
    loop {
        let tmp = temp_beside(target);
        match OpenOptions::new().write(true).create_new(true).open(&tmp) {
            Ok(f) => return Ok((tmp, f)),
            Err(e) if e.kind() == ErrorKind::AlreadyExists => {}
            Err(e) => return Err(e),
        }
    }
}

/// `sync_all`, sauf sur un système de fichiers qui ne connaît pas cette opération (certains partages).
fn sync(f: &File) -> io::Result<()> {
    match f.sync_all() {
        Err(e) if matches!(e.kind(), ErrorKind::Unsupported | ErrorKind::InvalidInput) => Ok(()),
        r => r,
    }
}

/// Réécrit `f` depuis le début, sans le vider d'abord : ses blocs restent à lui, l'ancien contenu peut donc y revenir.
fn overwrite(f: &mut File, mut from: impl Read) -> io::Result<()> {
    f.seek(SeekFrom::Start(0))?;
    let len = io::copy(&mut from, f)?;
    f.set_len(len)?;
    sync(f)
}

/// Repli : recopie `tmp` sur place ; en échec, remet l'ancien contenu.
fn in_place(target: &Path, tmp: &Path) -> Result<(), SaveError> {
    let new = File::open(tmp).map_err(SaveError::Io)?;
    let old = fs::read(target).map_err(SaveError::Io)?;
    let mut f = OpenOptions::new()
        .write(true)
        .open(target)
        .map_err(SaveError::Io)?;
    in_place_with(&mut f, &old, |f| overwrite(f, new))
}

fn in_place_with(
    f: &mut File,
    old: &[u8],
    write: impl FnOnce(&mut File) -> io::Result<()>,
) -> Result<(), SaveError> {
    write(f).map_err(|e| match overwrite(f, old) {
        Ok(()) => SaveError::Io(e),
        Err(_) => SaveError::Damaged(e),
    })
}

/// OS9 : vrai si `target` est sous un dossier que la page gère elle-même (`Documents/RoomBoard/Ressources`, `Fonds`), les
/// mêmes que la portée de `capabilities/default.json` ; comme elle, un nom caché est exclu hors de Windows.
pub fn in_own_folders(target: &Path, documents: &Path) -> bool {
    let (Some(name), Some(parent)) = (target.file_name(), target.parent()) else {
        return false;
    };
    let Ok(parent) = parent.canonicalize() else {
        return false;
    };
    let hidden = |n: &std::ffi::OsStr| !cfg!(windows) && n.to_string_lossy().starts_with('.');
    ["Ressources", "Fonds"].iter().any(|own| {
        documents
            .join("RoomBoard")
            .join(own)
            .canonicalize()
            .is_ok_and(|root| {
                parent
                    .strip_prefix(root)
                    .is_ok_and(|rel| !rel.iter().any(hidden) && !hidden(name))
            })
    })
}

/// Enregistre `bytes` à `path`. `in_scope` (portée fs de la boîte de fichiers) juge la cible réelle avant toute écriture.
pub fn save_document(
    path: &Path,
    bytes: &[u8],
    in_scope: impl FnOnce(&Path) -> bool,
) -> Result<(), SaveError> {
    save_with(path, bytes, in_scope, replace)
}

fn save_with(
    path: &Path,
    bytes: &[u8],
    in_scope: impl FnOnce(&Path) -> bool,
    replace: impl FnOnce(&Path, &Path, bool) -> io::Result<()>,
) -> Result<(), SaveError> {
    let mut draft = Draft::open(path, in_scope)?;
    draft.write(bytes)?;
    draft.commit_with(replace)
}

/// Met `tmp` à la place de `target`, avec les droits de l'ancien fichier s'il existe.
fn replace(tmp: &Path, target: &Path, exists: bool) -> io::Result<()> {
    if exists {
        fs::set_permissions(tmp, fs::metadata(target)?.permissions())?;
    }
    fs::rename(tmp, target)
}

/// Fichier en cours d'écriture (OS12, H16) : reçu en un ou plusieurs morceaux dans un temporaire, mis à la place de la cible
/// par `commit`. Abandonné, il ne laisse rien et la cible est intacte.
pub struct Draft {
    /// Absente : fichier provisoire, sans place décidée (`Draft::scratch`).
    target: Option<Target>,
    tmp: PathBuf,
    /// Fermé avant le renommage et avant le retrait (Windows les refuse sur un fichier ouvert).
    file: Option<File>,
    len: u64,
}

struct Target {
    path: PathBuf,
    exists: bool,
    /// Le dossier de la cible refuse un fichier neuf : le temporaire est ailleurs, la seule écriture possible est sur place.
    aside: bool,
}

impl Draft {
    /// `in_scope` juge la cible réelle avant toute écriture.
    pub fn open(path: &Path, in_scope: impl FnOnce(&Path) -> bool) -> Result<Draft, SaveError> {
        let target = real_target(path).map_err(SaveError::Io)?;
        if !in_scope(&target) {
            return Err(SaveError::NotAllowed);
        }
        // Un fichier protégé en écriture reste refusé : le renommage, lui, passerait outre.
        let exists = match OpenOptions::new().write(true).open(&target) {
            Ok(_) => true,
            Err(e) if e.kind() == ErrorKind::NotFound => false,
            Err(e) => return Err(SaveError::Io(e)),
        };
        let (made, aside) = match create_temp(&target) {
            Err(e) if exists && e.kind() == ErrorKind::PermissionDenied => {
                (create_temp(&std::env::temp_dir().join("roomboard")), true)
            }
            made => (made, false),
        };
        let (tmp, file) = made.map_err(SaveError::Io)?;
        Ok(Draft {
            target: Some(Target {
                path: target,
                exists,
                aside,
            }),
            tmp,
            file: Some(file),
            len: 0,
        })
    }

    /// Fichier provisoire de `dir` (vidéo en cours d'enregistrement) : sa place est demandée à la fin (`store`).
    pub fn scratch(dir: &Path) -> Result<Draft, SaveError> {
        fs::create_dir_all(dir).map_err(SaveError::Io)?;
        let (tmp, file) = create_temp(&dir.join("video")).map_err(SaveError::Io)?;
        Ok(Draft {
            target: None,
            tmp,
            file: Some(file),
            len: 0,
        })
    }

    /// Range le contenu à `path`, avec le même remplacement sûr. En échec, ce fichier-ci reste et l'essai se refait. Recopié
    /// (il prend les droits de son nouveau dossier) ; faute de place, déplacé : sur le même disque, il n'en faut aucune.
    fn store(
        &mut self,
        path: &Path,
        in_scope: impl Fn(&Path) -> bool,
        copy: impl FnOnce(&mut File, &mut File) -> io::Result<u64>,
    ) -> Result<(), SaveError> {
        let mut to = Draft::open(path, &in_scope)?;
        let mut from = File::open(&self.tmp).map_err(SaveError::Io)?;
        let file = to.file.as_mut().expect("ouvert jusqu'à `commit`");
        match copy(&mut from, file) {
            Ok(_) => return to.commit(),
            Err(e) if matches!(e.kind(), ErrorKind::StorageFull | ErrorKind::QuotaExceeded) => {}
            Err(e) => return Err(SaveError::Io(e)),
        }
        drop((from, to)); // le morceau recopié rend sa place
        if let Some(file) = self.file.take() {
            sync(&file).map_err(SaveError::Io)?;
        }
        let target = Draft::open(path, &in_scope)?.target.take();
        let target = target.expect("cible jugée par `open`");
        replace(&self.tmp, &target.path, target.exists).map_err(SaveError::Io)
    }

    /// Un morceau est écrit en entier ou pas du tout : après un refus, ce qui précède reste bon.
    pub fn write(&mut self, bytes: &[u8]) -> Result<(), SaveError> {
        let Some(file) = self.file.as_mut() else {
            return Err(SaveError::Io(io::Error::other("fichier déjà fini")));
        };
        if let Err(e) = file.write_all(bytes) {
            let _ = file
                .set_len(self.len)
                .and_then(|()| file.seek(SeekFrom::Start(self.len)));
            return Err(SaveError::Io(e));
        }
        self.len += bytes.len() as u64;
        Ok(())
    }

    pub fn commit(self) -> Result<(), SaveError> {
        self.commit_with(replace)
    }

    fn commit_with(
        mut self,
        replace: impl FnOnce(&Path, &Path, bool) -> io::Result<()>,
    ) -> Result<(), SaveError> {
        if let Some(file) = self.file.take() {
            sync(&file).map_err(SaveError::Io)?;
        }
        let Some(target) = &self.target else {
            return Err(SaveError::Io(io::Error::other("aucune place choisie")));
        };
        if target.aside {
            return in_place(&target.path, &self.tmp);
        }
        match replace(&self.tmp, &target.path, target.exists) {
            Ok(()) => Ok(()),
            // Cible tenue par un autre programme (Windows : antivirus, synchronisation) ou droits impossibles à recopier
            // (partage monté au nom d'un autre) : elle reste modifiable sur place.
            Err(_) if target.exists => in_place(&target.path, &self.tmp),
            Err(e) => Err(SaveError::Io(e)),
        }
    }
}

impl Drop for Draft {
    fn drop(&mut self) {
        self.file = None;
        let _ = fs::remove_file(&self.tmp); // déjà renommé : absent
    }
}

/// Fichier attendant un morceau, ou en cours d'écriture dans un autre fil (chemin de son temporaire).
enum Slot {
    Ready(Draft),
    Busy(PathBuf),
}

impl Slot {
    /// Retire le temporaire, celui d'un morceau en cours d'écriture compris (Windows l'efface quand il est refermé, au plus
    /// tard à la fin du processus).
    fn discard(self) {
        if let Slot::Busy(tmp) = self {
            let _ = fs::remove_file(tmp);
        }
    }
}

/// Fichiers que la page envoie par morceaux, par numéro. Un morceau refusé laisse le fichier tel qu'avant lui : la page
/// l'abandonne (document) ou garde ce qui précède (vidéo).
#[derive(Default)]
pub struct Drafts {
    open: Mutex<HashMap<u64, Slot>>,
    next: AtomicU64,
}

impl Drafts {
    fn all(&self) -> MutexGuard<'_, HashMap<u64, Slot>> {
        self.open.lock().unwrap_or_else(PoisonError::into_inner)
    }

    pub fn add(&self, draft: Draft) -> u64 {
        let id = self.next.fetch_add(1, Ordering::Relaxed);
        self.all().insert(id, Slot::Ready(draft));
        id
    }

    /// Sort le fichier `id` et garde sa place : l'écriture ne retient pas les autres, `abandon` et `clear` la voient.
    fn take(&self, id: u64) -> Result<Draft, SaveError> {
        let mut all = self.all();
        match all.remove(&id) {
            Some(Slot::Ready(draft)) => {
                all.insert(id, Slot::Busy(draft.tmp.clone()));
                Ok(draft)
            }
            busy => {
                all.extend(busy.map(|b| (id, b)));
                Err(SaveError::Io(io::Error::other("enregistrement abandonné")))
            }
        }
    }

    pub fn write(&self, id: u64, bytes: &[u8]) -> Result<(), SaveError> {
        let mut draft = self.take(id)?;
        let done = draft.write(bytes);
        self.put_back(id, draft);
        done
    }

    /// Abandonné entre-temps : la place n'est plus là, le fichier est retiré.
    fn put_back(&self, id: u64, draft: Draft) {
        let mut all = self.all();
        if all.remove(&id).is_some() {
            all.insert(id, Slot::Ready(draft));
        }
    }

    /// Range à `path` le fichier provisoire `id`, retiré ensuite ; en échec, il reste pour un autre essai.
    pub fn save_scratch(
        &self,
        id: u64,
        path: &Path,
        in_scope: impl Fn(&Path) -> bool,
    ) -> Result<(), SaveError> {
        let mut draft = self.take(id)?;
        let done = draft.store(path, in_scope, io::copy);
        if done.is_err() {
            self.put_back(id, draft);
        } else {
            self.all().remove(&id);
        }
        done
    }

    pub fn commit(&self, id: u64) -> Result<(), SaveError> {
        let done = self.take(id)?.commit();
        self.all().remove(&id);
        done
    }

    pub fn abandon(&self, id: u64) {
        let slot = self.all().remove(&id);
        slot.into_iter().for_each(Slot::discard);
    }

    /// L'application se ferme : aucun temporaire ne reste.
    pub fn clear(&self) {
        let all = std::mem::take(&mut *self.all());
        all.into_values().for_each(Slot::discard);
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn dir(name: &str) -> PathBuf {
        let d = std::env::temp_dir().join(format!("roomboard-save-{name}-{}", std::process::id()));
        let _ = fs::remove_dir_all(&d);
        fs::create_dir_all(&d).expect("dossier");
        d.canonicalize().expect("canonique")
    }

    fn names(d: &Path) -> Vec<String> {
        let mut v: Vec<String> = fs::read_dir(d)
            .expect("lecture")
            .map(|e| {
                e.expect("entrée")
                    .file_name()
                    .to_string_lossy()
                    .into_owned()
            })
            .collect();
        v.sort();
        v
    }

    fn refused() -> io::Error {
        io::Error::from(ErrorKind::PermissionDenied)
    }

    #[test]
    fn writes_new_file_and_replaces_old_without_leftover() {
        let d = dir("neuf");
        let p = d.join("Leçon 3.roomboard");
        save_document(&p, b"un", |_| true).expect("neuf");
        save_document(&p, b"deux, plus long", |_| true).expect("remplacé");
        assert_eq!(fs::read(&p).expect("lu"), b"deux, plus long");
        assert_eq!(names(&d), ["Leçon 3.roomboard"]);
        fs::remove_dir_all(&d).expect("retiré");
    }

    /// La portée juge la cible réelle, avant toute écriture.
    #[test]
    fn out_of_scope_writes_nothing() {
        let d = dir("portee");
        let p = d.join("a.roomboard");
        fs::write(&p, b"ancien").expect("ancien");
        let mut seen = None;
        let r = save_document(&p, b"neuf", |t| {
            seen = Some(t.to_path_buf());
            false
        });
        assert!(matches!(r, Err(SaveError::NotAllowed)));
        assert_eq!(seen, Some(p.clone()));
        assert_eq!(fs::read(&p).expect("lu"), b"ancien");
        assert_eq!(names(&d), ["a.roomboard"]);
        fs::remove_dir_all(&d).expect("retiré");
    }

    #[test]
    fn own_folders_are_the_library_and_the_backgrounds_only() {
        let d = dir("ressources");
        let own = d.join("RoomBoard").join("Ressources");
        fs::create_dir_all(own.join("Maths")).expect("dossiers");
        fs::create_dir_all(d.join("RoomBoard").join("Ressources2")).expect("dossiers");
        assert!(in_own_folders(&own.join("a.rbitem"), &d));
        assert!(in_own_folders(&own.join("Maths").join("a.rbitem"), &d));
        for out in [
            own.join("..").join("a.rbitem"),
            own.join("Maths").join("..").join("..").join("a.rbitem"),
            own.join("absent").join("a.rbitem"),
            d.join("RoomBoard").join("Ressources2").join("a.rbitem"),
            d.join("RoomBoard").join("Fonds").join("a.png"),
            d.join("a.rbitem"),
        ] {
            assert!(!in_own_folders(&out, &d), "{}", out.display());
        }
        #[cfg(unix)]
        {
            assert!(!in_own_folders(&own.join(".cache"), &d));
            std::os::unix::fs::symlink(&d, own.join("sortie")).expect("lien");
            assert!(!in_own_folders(&own.join("sortie").join("a.rbitem"), &d));
        }
        fs::remove_dir_all(&d).expect("retiré");
    }

    /// Au moment du renommage, l'ancien fichier est encore entier et le nouveau contenu est déjà complet à côté.
    #[test]
    fn old_file_is_whole_until_the_rename() {
        let d = dir("entier");
        let p = d.join("a.roomboard");
        fs::write(&p, b"ancien").expect("ancien");
        save_with(
            &p,
            b"neuf",
            |_| true,
            |tmp, to, exists| {
                assert_eq!(fs::read(to).expect("cible"), b"ancien");
                assert_eq!(fs::read(tmp).expect("temporaire"), b"neuf");
                replace(tmp, to, exists)
            },
        )
        .expect("enregistré");
        assert_eq!(fs::read(&p).expect("lu"), b"neuf");
        fs::remove_dir_all(&d).expect("retiré");
    }

    /// Fichier tenu par un autre programme (Windows), ou droits refusés sur le temporaire (partage monté au nom d'un
    /// autre) : écriture sur place, aucun reste.
    #[test]
    fn refused_rename_falls_back_in_place() {
        let d = dir("renommage");
        let p = d.join("a.roomboard");
        fs::write(&p, b"ancien, plus long").expect("ancien");
        save_with(&p, b"neuf", |_| true, |_, _, _| Err(refused())).expect("sur place");
        assert_eq!(fs::read(&p).expect("lu"), b"neuf");
        assert_eq!(names(&d), ["a.roomboard"]);
        // Fichier neuf : rien à remplacer, l'échec est dit et rien ne reste.
        let q = d.join("b.roomboard");
        assert!(matches!(
            save_with(&q, b"neuf", |_| true, |_, _, _| Err(refused())),
            Err(SaveError::Io(_))
        ));
        assert_eq!(names(&d), ["a.roomboard"]);
        fs::remove_dir_all(&d).expect("retiré");
    }

    /// OS12 (H16) : l'ancien fichier reste entier jusqu'au dernier morceau ; abandonné, rien ne reste.
    #[test]
    fn pieces_replace_the_file_only_at_the_end() {
        let d = dir("morceaux");
        let p = d.join("a.roomboard");
        fs::write(&p, b"ancien").expect("ancien");
        let all = Drafts::default();
        let open = || all.add(Draft::open(&p, |_| true).expect("ouvert"));
        let (kept, lost) = (open(), open());
        all.write(kept, b"un, ").expect("morceau");
        all.write(lost, b"perdu").expect("morceau");
        all.write(kept, b"deux").expect("morceau");
        assert_eq!(fs::read(&p).expect("lu"), b"ancien");
        all.abandon(lost);
        assert!(all.write(lost, b"trop tard").is_err());
        all.commit(kept).expect("enregistré");
        assert_eq!(fs::read(&p).expect("lu"), b"un, deux");
        open();
        all.clear();
        assert_eq!(names(&d), ["a.roomboard"]);
        fs::remove_dir_all(&d).expect("retiré");
    }

    /// OS12 (E3-6) : la vidéo s'écrit à part ; rangée où l'utilisateur le dit, elle survit à un échec et part après.
    #[test]
    fn a_scratch_file_is_kept_until_it_is_saved() {
        let d = dir("video");
        let (cache, p) = (d.join("cache"), d.join("Tableau.webm"));
        let all = Drafts::default();
        let id = all.add(Draft::scratch(&cache).expect("ouvert"));
        all.write(id, b"une ").expect("morceau");
        all.write(id, b"heure").expect("morceau");
        assert!(matches!(
            all.save_scratch(id, &p, |_| false),
            Err(SaveError::NotAllowed)
        ));
        let nowhere = d.join("absent").join("a.webm");
        assert!(all.save_scratch(id, &nowhere, |_| true).is_err());
        assert_eq!(names(&cache).len(), 1, "gardée après deux échecs");
        all.save_scratch(id, &p, |_| true).expect("rangée");
        assert_eq!(fs::read(&p).expect("lu"), b"une heure");
        assert!(names(&cache).is_empty());
        assert_eq!(names(&d), ["Tableau.webm", "cache"]);
        fs::remove_dir_all(&d).expect("retiré");
    }

    /// Plus de place pour une copie sur le même disque : la vidéo est déplacée, même sur un fichier qui existe déjà.
    #[test]
    fn a_scratch_file_moves_when_there_is_no_room_for_a_copy() {
        let d = dir("sans-place");
        let (cache, p) = (d.join("cache"), d.join("Tableau.webm"));
        fs::write(&p, b"ancienne").expect("ancienne");
        let mut draft = Draft::scratch(&cache).expect("ouvert");
        draft.write(b"une heure").expect("morceau");
        let full = |_: &mut File, to: &mut File| {
            to.write_all(b"une")?;
            Err(io::Error::from(ErrorKind::StorageFull))
        };
        assert!(matches!(
            draft.store(&p, |_| false, full),
            Err(SaveError::NotAllowed)
        ));
        draft.store(&p, |_| true, full).expect("déplacée");
        assert_eq!(fs::read(&p).expect("lu"), b"une heure");
        drop(draft);
        assert_eq!(names(&d), ["Tableau.webm", "cache"]);
        assert!(names(&cache).is_empty());
        fs::remove_dir_all(&d).expect("retiré");
    }

    /// Disque plein au milieu d'un morceau : ce qui précède reste, sans le bout de trop.
    #[cfg(target_os = "linux")]
    #[test]
    fn a_refused_piece_leaves_the_previous_ones() {
        let d = dir("plein");
        let mut draft = Draft::scratch(&d).expect("ouvert");
        draft.write(b"bon").expect("morceau");
        // Refus obtenu par un descripteur en lecture seule.
        let good = draft.file.replace(File::open(&draft.tmp).expect("lecture"));
        assert!(draft.write(b"refus").is_err());
        draft.file = good;
        draft.write(b", puis bon").expect("morceau");
        assert_eq!(fs::read(&draft.tmp).expect("lu"), b"bon, puis bon");
        drop(draft);
        fs::remove_dir_all(&d).expect("retiré");
    }

    /// OS12 : abandon, puis fermeture, pendant qu'un morceau s'écrit dans un autre fil : aucun temporaire ne reste.
    #[test]
    fn a_piece_in_flight_leaves_nothing_behind() {
        let d = dir("envol");
        let p = d.join("a.roomboard");
        fs::write(&p, b"ancien").expect("ancien");
        let all = Drafts::default();
        let open = || all.add(Draft::open(&p, |_| true).expect("ouvert"));
        // Ce que fait `write` autour de l'écriture, arrêté au milieu.
        let (id, other) = (open(), open());
        let mut piece = all.take(id).expect("en vol");
        piece.write(b"tard").expect("écrit");
        all.abandon(id);
        assert_eq!(
            names(&d).len(),
            2,
            "retiré tout de suite, l'autre fichier reste"
        );
        assert!(all.write(id, b"x").is_err());
        drop(piece);
        let piece = all.take(other).expect("en vol");
        assert!(all.write(other, b"x").is_err(), "un morceau à la fois");
        all.clear();
        assert_eq!(
            names(&d),
            ["a.roomboard"],
            "retiré sans attendre l'écriture"
        );
        drop(piece);
        // Fermeture pendant la fin : le remplacement échoue, l'ancien fichier est intact.
        let id = open();
        let last = all.take(id).expect("en vol");
        all.clear();
        assert!(last.commit().is_err());
        assert_eq!(fs::read(&p).expect("lu"), b"ancien");
        assert_eq!(names(&d), ["a.roomboard"]);
        fs::remove_dir_all(&d).expect("retiré");
    }

    /// Temporaire laissé par un arrêt brutal : sauté, gardé, et l'enregistrement passe.
    #[test]
    fn leftover_temp_is_skipped() {
        let d = dir("reste");
        let p = d.join("a.roomboard");
        let next = temp_beside(&p).to_string_lossy().into_owned();
        // Les tests partagent le compteur : une plage de restes couvre les numéros pris en parallèle.
        let n: u64 = next
            .rsplit('-')
            .next()
            .and_then(|s| s.strip_suffix(".tmp"))
            .and_then(|s| s.parse().ok())
            .expect("numéro");
        for k in n..n + 50 {
            fs::write(
                d.join(format!(".roomboard-{}-{k}.tmp", std::process::id())),
                b"reste",
            )
            .expect("reste");
        }
        save_document(&p, b"neuf", |_| true).expect("enregistré");
        assert_eq!(fs::read(&p).expect("lu"), b"neuf");
        assert_eq!(names(&d).len(), 51);
        fs::remove_dir_all(&d).expect("retiré");
    }

    /// Repli coupé en route (disque plein) : l'ancien contenu revient.
    #[test]
    fn failed_in_place_write_restores_old_content() {
        let d = dir("remise");
        let p = d.join("a.roomboard");
        fs::write(&p, b"ancien").expect("ancien");
        let mut f = OpenOptions::new().write(true).open(&p).expect("ouvert");
        let r = in_place_with(&mut f, b"ancien", |f| {
            f.write_all(b"nouveau c")?;
            Err(io::Error::from(ErrorKind::StorageFull))
        });
        assert!(matches!(r, Err(SaveError::Io(e)) if e.kind() == ErrorKind::StorageFull));
        assert_eq!(fs::read(&p).expect("lu"), b"ancien");
        fs::remove_dir_all(&d).expect("retiré");
    }

    #[cfg(unix)]
    mod unix {
        use super::*;
        use std::os::unix::fs::{symlink, PermissionsExt};

        fn chmod(p: &Path, mode: u32) {
            fs::set_permissions(p, fs::Permissions::from_mode(mode)).expect("droits");
        }

        /// `root` ignore les droits : les deux essais de droits n'y diraient rien.
        fn is_root() -> bool {
            // SAFETY: `geteuid` n'a aucune précondition.
            unsafe { libc::geteuid() == 0 }
        }

        #[test]
        fn symlink_stays_a_link_and_scope_sees_the_real_file() {
            let d = dir("lien");
            let real = d.join("vrai.roomboard");
            fs::write(&real, b"ancien").expect("ancien");
            chmod(&real, 0o640);
            let link = d.join("lien.roomboard");
            symlink("vrai.roomboard", &link).expect("lien");
            save_document(&link, b"neuf", |t| t == real).expect("enregistré");
            assert!(link.is_symlink());
            assert_eq!(fs::read(&real).expect("lu"), b"neuf");
            assert_eq!(
                fs::metadata(&real).expect("droits").permissions().mode() & 0o777,
                0o640
            );
            // Lien vers un fichier absent : la cible est créée, le lien reste.
            let dangling = d.join("vide.roomboard");
            symlink("absent.roomboard", &dangling).expect("lien");
            save_document(&dangling, b"cree", |t| t == d.join("absent.roomboard")).expect("créé");
            assert!(dangling.is_symlink());
            assert_eq!(fs::read(d.join("absent.roomboard")).expect("lu"), b"cree");
            fs::remove_dir_all(&d).expect("retiré");
        }

        #[test]
        fn folder_without_create_right_is_written_in_place() {
            if is_root() {
                return;
            }
            let d = dir("ferme");
            let p = d.join("a.roomboard");
            fs::write(&p, b"ancien, plus long").expect("ancien");
            chmod(&d, 0o555);
            let r = save_document(&p, b"neuf", |_| true);
            chmod(&d, 0o755);
            r.expect("sur place");
            assert_eq!(fs::read(&p).expect("lu"), b"neuf");
            assert_eq!(names(&d), ["a.roomboard"]);
            fs::remove_dir_all(&d).expect("retiré");
        }

        #[test]
        fn read_only_file_is_refused() {
            if is_root() {
                return;
            }
            let d = dir("protege");
            let p = d.join("a.roomboard");
            fs::write(&p, b"ancien").expect("ancien");
            chmod(&p, 0o444);
            assert!(matches!(
                save_document(&p, b"neuf", |_| true),
                Err(SaveError::Io(_))
            ));
            assert_eq!(fs::read(&p).expect("lu"), b"ancien");
            assert_eq!(names(&d), ["a.roomboard"]);
            fs::remove_dir_all(&d).expect("retiré");
        }
    }
}
