//! Logique de la coque testable sans Tauri (lot 5b, CL5b-13, CL5b-14) : fichiers accordés à la page (dépôt,
//! lancement), lecture bornée par morceaux, fichiers passés au lancement. Égalité stricte de chemins canoniques de
//! fichiers : jamais un dossier, jamais une recherche par préfixe (contrairement à la portée de tauri-plugin-fs).
use std::collections::{HashMap, HashSet};
use std::fmt;
use std::fs::File;
use std::io::{Read, Seek, SeekFrom};
use std::path::{Path, PathBuf};
use std::sync::Mutex;

pub mod annotation;
pub mod bloc;
pub mod capture;
pub mod links;
pub mod media_path;
pub mod media_serve;
pub mod office;
pub mod originals;
pub mod recents;
pub mod recovery;
pub mod save;

/// Taille maximale d'un morceau lu par `read_granted` (8 Mio).
pub const MAX_CHUNK: u64 = 8 * 1024 * 1024;
/// Extensions associées à RoomBoard (sans point, comparées sans tenir compte de la casse).
pub const ASSOCIATED_EXTENSIONS: &[&str] = &["roomboard", "rbitem", "rbpack"];
/// Extensions des médias (audio, vidéo) qu'on peut lier sans les copier.
pub const MEDIA_EXTENSIONS: &[&str] = &[
    "mp4", "m4v", "m4a", "mov", "webm", "mp3", "wav", "ogg", "oga", "ogv",
];
/// Taille des morceaux lus pour l'empreinte d'un média lié (8 Mio).
pub const HASH_CHUNK: usize = 8 * 1024 * 1024;

#[derive(Debug, PartialEq, Eq)]
pub enum ReadError {
    NotGranted,
    TooLarge,
    NotMedia,
    SizeMismatch,
    Io(String),
}

impl fmt::Display for ReadError {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            ReadError::NotGranted => write!(f, "fichier non accordé"),
            ReadError::TooLarge => write!(f, "lecture trop grande (8 Mio au plus)"),
            ReadError::NotMedia => write!(f, "extension de média attendue"),
            ReadError::SizeMismatch => write!(f, "taille différente"),
            ReadError::Io(e) => write!(f, "lecture impossible : {e}"),
        }
    }
}

/// Ensemble des chemins canoniques de fichiers ordinaires que la page peut lire.
#[derive(Default)]
pub struct GrantedPaths {
    paths: Mutex<HashSet<PathBuf>>,
    /// OS14 : médias que le schéma `asset` sert : chemin tel que la page l'écrit, et canonique → canonique.
    media: Mutex<HashMap<String, PathBuf>>,
    /// OS9 : médias liés déjà ouverts, et documents accordés (`remember`).
    opened: Mutex<HashSet<String>>,
}

impl GrantedPaths {
    /// Accorde les fichiers ordinaires de `paths` et rend leurs chemins canoniques ; dossiers et absents ignorés.
    pub fn grant<I: IntoIterator<Item = PathBuf>>(&self, paths: I) -> Vec<PathBuf> {
        let mut set = self.paths.lock().unwrap_or_else(|e| e.into_inner());
        let mut kept = Vec::new();
        for p in paths {
            let Ok(c) = p.canonicalize() else { continue };
            if !c.is_file() {
                continue;
            }
            set.insert(c.clone());
            kept.push(c.clone());
            // OS18 (D2 d'OS9) : un document est aussi connu par le chemin qu'on a nommé : sous Windows, la forme canonique
            // d'un lecteur réseau est `\\?\UNC\…`, où `Z:` ne se reconnaît plus.
            if is_document(&p) {
                self.remember(&p);
                self.remember(&c); // OS76 : un média nommé par le partage d'un document ouvert par `Z:`
            }
        }
        kept
    }

    /// OS76 : `a` et `b` nomment le même fichier (`Z:\…` et `\\?\UNC\…` d'un lecteur réseau). Ce sont les cibles de deux
    /// onglets, donc deux fichiers déjà lus après un geste (boîte, dépôt, double-clic), jamais un chemin écrit dans un
    /// document ; la boîte « Ouvrir » ne passe pas par `grant`, d'où aucun accord exigé ici.
    pub fn same_file(&self, a: &Path, b: &Path) -> bool {
        let open = |p: &Path| self.access(p, None) != media_path::Access::Refused;
        if !(open(a) && open(b)) {
            return false;
        }
        let (Ok(x), Ok(y)) = (a.canonicalize(), b.canonicalize()) else {
            return false;
        };
        // OS75 : `C:\…` et `\\localhost\C$\…` gardent deux formes canoniques ; Windows dit s'il s'agit d'un seul fichier.
        // Entre deux chemins locaux, rien ne change : un disque cloné y porte la même identité que son original.
        #[cfg(windows)]
        return x == y || ((is_share(&x) || is_share(&y)) && same_windows_file(&x, &y));
        #[cfg(not(windows))]
        {
            x == y
        }
    }

    /// OS9 (H11) : ce que coûte l'ouverture de `path`, écrit dans le document `doc`, sans jamais toucher au chemin. Hors de
    /// Windows, aucun chemin ne joint de serveur par son seul texte.
    pub fn access(&self, path: &Path, doc: Option<&str>) -> media_path::Access {
        #[cfg(windows)]
        return self.judge(path, doc, media_path::local_drive);
        #[cfg(not(windows))]
        {
            let _ = (path, doc);
            media_path::Access::Open
        }
    }

    #[cfg(any(windows, test))]
    fn judge(
        &self,
        path: &Path,
        doc: Option<&str>,
        local_drive: impl Fn(char) -> bool,
    ) -> media_path::Access {
        let opened = self.opened.lock().unwrap_or_else(|e| e.into_inner());
        let trusted = opened.iter().map(String::as_str).chain(doc);
        media_path::access(&path.to_string_lossy(), trusted, local_drive)
    }

    /// OS9 (H11) : média ouvert par un geste, chemin tel que la page le connaît (`Z:\\…`, pas sa forme canonique) : sa racine
    /// ne sera plus demandée.
    pub fn remember(&self, path: &Path) {
        let mut opened = self.opened.lock().unwrap_or_else(|e| e.into_inner());
        opened.insert(path.to_string_lossy().into_owned());
    }

    /// OS14 : `canonical` devient lisible par le schéma `asset`, sous ce nom et sous `as_written`, celui de la page.
    pub fn allow_media(&self, as_written: &Path, canonical: &Path) {
        let mut media = self.media.lock().unwrap_or_else(|e| e.into_inner());
        for name in [as_written, canonical] {
            media.insert(name.to_string_lossy().into_owned(), canonical.to_path_buf());
        }
    }

    /// OS14 : égalité stricte de texte, aucun accès au disque.
    fn media(&self, asked: &str) -> Option<PathBuf> {
        let media = self.media.lock().unwrap_or_else(|e| e.into_inner());
        media.get(asked).cloned()
    }

    fn is_granted(&self, canonical: &Path) -> bool {
        self.paths
            .lock()
            .unwrap_or_else(|e| e.into_inner())
            .contains(canonical)
    }

    /// Chemin canonique de `path` s'il est accordé (égalité stricte, aucune recherche par préfixe).
    pub fn granted_path(&self, path: &Path) -> Option<PathBuf> {
        let c = path.canonicalize().ok()?;
        self.is_granted(&c).then_some(c)
    }

    /// Accorde `path` s'il ne l'est pas encore et que `in_scope` (portée fs du sélecteur de fichiers) le permet ;
    /// n'élargit jamais l'accord au-delà. Le chemin est résolu une seule fois : `in_scope` et l'accord voient le même
    /// chemin canonique, qui est rendu s'il est accordé à l'issue.
    pub fn grant_if_in_scope(
        &self,
        path: &Path,
        in_scope: impl FnOnce(&Path) -> bool,
    ) -> Option<PathBuf> {
        let c = path.canonicalize().ok()?;
        if self.is_granted(&c) {
            return Some(c);
        }
        if !in_scope(&c) {
            return None;
        }
        self.grant([c]).pop()
    }

    /// Retire l'accord de `path` (O35) : chemin canonique s'il se résout encore, et chemin reçu ; vrai si l'un des deux
    /// était accordé.
    pub fn revoke(&self, path: &Path) -> bool {
        let mut set = self.paths.lock().unwrap_or_else(|e| e.into_inner());
        let canonical = path.canonicalize().ok().is_some_and(|c| set.remove(&c));
        let raw = set.remove(path);
        canonical || raw
    }
}

/// Forme canonique d'un chemin qui passe par un partage.
#[cfg(any(windows, test))]
fn is_share(canonical: &Path) -> bool {
    canonical.to_string_lossy().starts_with(r"\\?\UNC\")
}

/// OS75 : identité d'un fichier selon Windows. La taille et la date d'écriture s'ajoutent au volume et au numéro : une copie
/// d'un disque cloné, modifiée depuis, partage ceux-ci avec son original.
#[cfg(any(windows, test))]
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
struct FileIdentity {
    volume: u32,
    index: u64,
    size: u64,
    written: u64,
}

#[cfg(any(windows, test))]
fn same_identity(a: FileIdentity, b: FileIdentity) -> bool {
    // Zéro ou tout à 1 : le serveur ne donne pas d'identité.
    a.volume != 0 && a.index != 0 && a.index != u64::MAX && a == b
}

#[cfg(windows)]
fn file_identity(f: &File) -> Option<FileIdentity> {
    use std::os::windows::io::AsRawHandle;
    use windows::Win32::{
        Foundation::HANDLE,
        Storage::FileSystem::{GetFileInformationByHandle, BY_HANDLE_FILE_INFORMATION},
    };
    let wide = |high: u32, low: u32| u64::from(high) << 32 | u64::from(low);
    let mut i = BY_HANDLE_FILE_INFORMATION::default();
    // SAFETY : `f` garde la poignée ouverte, `i` vit pendant l'appel.
    unsafe { GetFileInformationByHandle(HANDLE(f.as_raw_handle()), &mut i) }.ok()?;
    Some(FileIdentity {
        volume: i.dwVolumeSerialNumber,
        index: wide(i.nFileIndexHigh, i.nFileIndexLow),
        size: wide(i.nFileSizeHigh, i.nFileSizeLow),
        written: wide(
            i.ftLastWriteTime.dwHighDateTime,
            i.ftLastWriteTime.dwLowDateTime,
        ),
    })
}

/// Les deux fichiers restent ouverts pendant la comparaison (aucun numéro réattribué), sans droit de lecture demandé.
#[cfg(windows)]
fn same_windows_file(a: &Path, b: &Path) -> bool {
    use std::os::windows::fs::OpenOptionsExt;
    let open = |p: &Path| std::fs::OpenOptions::new().access_mode(0).open(p).ok();
    let (Some(x), Some(y)) = (open(a), open(b)) else {
        return false;
    };
    matches!((file_identity(&x), file_identity(&y)), (Some(i), Some(j)) if same_identity(i, j))
}

fn io(e: std::io::Error) -> ReadError {
    ReadError::Io(e.to_string())
}

/// Lit au plus `len` octets à partir de `offset` dans un fichier accordé ; ouvre le chemin canonique vérifié, pas
/// le chemin reçu.
pub fn read_granted(
    g: &GrantedPaths,
    path: &Path,
    offset: u64,
    len: u64,
) -> Result<Vec<u8>, ReadError> {
    if len > MAX_CHUNK {
        return Err(ReadError::TooLarge);
    }
    let c = g.granted_path(path).ok_or(ReadError::NotGranted)?;
    let mut f = File::open(&c).map_err(io)?;
    f.seek(SeekFrom::Start(offset)).map_err(io)?;
    let mut buf = Vec::new();
    f.take(len).read_to_end(&mut buf).map_err(io)?;
    Ok(buf)
}

/// Taille d'un fichier accordé.
pub fn size_granted(g: &GrantedPaths, path: &Path) -> Result<u64, ReadError> {
    let c = g.granted_path(path).ok_or(ReadError::NotGranted)?;
    std::fs::metadata(&c).map(|m| m.len()).map_err(io)
}

/// Vrai si l'extension de `path` est celle d'un média, sans tenir compte de la casse.
pub fn has_media_extension(path: &Path) -> bool {
    path.extension()
        .and_then(|e| e.to_str())
        .is_some_and(|e| MEDIA_EXTENSIONS.iter().any(|x| x.eq_ignore_ascii_case(e)))
}

/// Empreinte SHA-256 (hexadécimal minuscule) d'un média accordé, lue par morceaux de `HASH_CHUNK` ; ouvre le chemin
/// canonique vérifié, pas le chemin reçu.
pub fn sha256_granted(g: &GrantedPaths, path: &Path) -> Result<String, ReadError> {
    use sha2::{Digest, Sha256};
    let c = g.granted_path(path).ok_or(ReadError::NotGranted)?;
    if !has_media_extension(&c) {
        return Err(ReadError::NotMedia);
    }
    let mut f = File::open(&c).map_err(io)?;
    let mut hasher = Sha256::new();
    let mut buf = vec![0u8; HASH_CHUNK];
    loop {
        let n = f.read(&mut buf).map_err(io)?;
        if n == 0 {
            break;
        }
        hasher.update(&buf[..n]);
    }
    Ok(hasher
        .finalize()
        .iter()
        .map(|b| format!("{b:02x}"))
        .collect())
}

/// Chemin canonique d'un média lié retrouvé : fichier ordinaire, extension de média, même taille que celle notée.
pub fn check_linked_media(path: &Path, size: u64) -> Result<PathBuf, ReadError> {
    let c = path.canonicalize().map_err(io)?;
    let meta = std::fs::metadata(&c).map_err(io)?;
    if !meta.is_file() {
        return Err(ReadError::Io("fichier ordinaire attendu".into()));
    }
    if !has_media_extension(&c) {
        return Err(ReadError::NotMedia);
    }
    if meta.len() != size {
        return Err(ReadError::SizeMismatch);
    }
    Ok(c)
}

/// OS14 : document que l'application enregistre sur place quand le système le lui fait ouvrir.
pub fn is_document(path: &Path) -> bool {
    path.extension()
        .is_some_and(|e| e.eq_ignore_ascii_case("roomboard"))
}

/// Arguments du lancement (sans le programme) dont l'extension est associée ; options (`-…`) ignorées.
pub fn launch_paths<I: IntoIterator<Item = String>>(args: I, extensions: &[&str]) -> Vec<PathBuf> {
    args.into_iter()
        .filter(|a| !a.starts_with('-'))
        .map(PathBuf::from)
        .filter(|p| {
            p.extension()
                .and_then(|e| e.to_str())
                .is_some_and(|e| extensions.iter().any(|x| x.eq_ignore_ascii_case(e)))
        })
        .collect()
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::fs;

    fn dir(name: &str) -> PathBuf {
        let d = std::env::temp_dir().join(format!("rb-shell-{}-{name}", std::process::id()));
        let _ = fs::remove_dir_all(&d);
        fs::create_dir_all(&d).unwrap();
        d
    }

    /// OS9 (H11) : un média ouvert par un geste fait connaître sa racine, telle que la page l'écrit ; elle seule.
    #[test]
    fn remembered_media_root_is_not_asked_again() {
        use media_path::Access;
        let g = GrantedPaths::default();
        let judge = |p: &str| g.judge(Path::new(p), None, |d| d == 'C');
        assert_eq!(judge(r"Z:\a.mp4"), Access::Ask);
        g.remember(Path::new(r"Z:\a.mp4"));
        assert_eq!(judge(r"Z:\b.mp4"), Access::Open);
        assert_eq!(judge(r"\\ecole\cours\a.mp4"), Access::Ask);
    }

    /// OS18 (D2 d'OS9) : un document ouvert par le système garde le chemin sous lequel il a été nommé (`Z:\\…`), que la forme
    /// canonique d'un lecteur réseau (`\\?\UNC\…`) ne dit plus ; un autre fichier accordé, non.
    #[test]
    fn a_granted_document_is_known_by_the_path_it_was_named_by() {
        let d = dir("named");
        let (doc, video) = (d.join(".").join("t.RoomBoard"), d.join("a.mp4"));
        fs::write(&doc, b"x").unwrap();
        fs::write(&video, b"x").unwrap();
        let g = GrantedPaths::default();
        assert_eq!(g.grant([doc.clone(), video]).len(), 2);
        // OS76 : et par sa forme canonique : sous Windows, un média nommé par le partage d'un document ouvert par `Z:`.
        let named = HashSet::from([
            doc.to_string_lossy().into_owned(),
            doc.canonicalize().unwrap().to_string_lossy().into_owned(),
        ]);
        assert_eq!(*g.opened.lock().unwrap(), named);
    }

    #[test]
    fn two_names_of_one_file_are_the_same_file() {
        let d = dir("same");
        let (a, b) = (d.join("a.roomboard"), d.join("b.roomboard"));
        fs::write(&a, b"x").unwrap();
        fs::write(&b, b"x").unwrap();
        let g = GrantedPaths::default();
        assert!(g.same_file(&a, &d.join(".").join("a.roomboard")));
        assert!(!g.same_file(&a, &b));
        assert!(!g.same_file(&a, &d.join("absent.roomboard")));
    }

    /// OS75 : `C:\…`, `\\localhost\C$\…` et `\\?\UNC\localhost\C$\…` nomment un seul fichier ; deux fichiers distincts de
    /// même contenu, non. Écrit sur la sortie d'erreur directe (que libtest ne capture pas) s'il a joué ou s'est sauté.
    #[cfg(windows)]
    #[test]
    fn a_file_named_through_localhost_is_the_same_file() {
        use std::io::Write;
        let d = dir("same-unc");
        let (a, b) = (d.join("a.roomboard"), d.join("b.roomboard"));
        fs::write(&a, b"x").unwrap();
        fs::write(&b, b"x").unwrap();
        let full = d.canonicalize().unwrap();
        let full = full.to_string_lossy();
        let (drive, rest) = full.trim_start_matches(r"\\?\").split_once(':').unwrap();
        let share =
            |server: &str, name: &str| PathBuf::from(format!(r"{server}\{drive}${rest}\{name}"));
        if let Err(e) = fs::metadata(share(r"\\localhost", "a.roomboard")) {
            let _ = writeln!(
                std::io::stderr(),
                r"OS75 SAUTÉ : le partage \\localhost\{drive}$ ne répond pas ({e})"
            );
            return;
        }
        let g = GrantedPaths::default();
        // Deux noms locaux d'un même contenu sur le disque (lien physique) restent distincts, comme avant.
        let link = d.join("lien").join("a.roomboard");
        fs::create_dir_all(link.parent().unwrap()).unwrap();
        fs::hard_link(&a, &link).unwrap();
        assert!(!g.same_file(&a, &link));
        for server in [r"\\localhost", r"\\?\UNC\localhost"] {
            let (ua, ub) = (share(server, "a.roomboard"), share(server, "b.roomboard"));
            assert!(g.same_file(&a, &ua), "{}", ua.display());
            assert!(g.same_file(&ua, &a), "{}", ua.display());
            assert!(!g.same_file(&a, &ub), "{}", ub.display());
            assert!(!g.same_file(&b, &ua), "{}", ua.display());
        }
        let _ = writeln!(
            std::io::stderr(),
            r"OS75 JOUÉ : partage \\localhost\{drive}$, même fichier reconnu"
        );
    }

    #[test]
    fn only_a_canonical_unc_path_is_a_share() {
        assert!(is_share(Path::new(r"\\?\UNC\localhost\C$\a.roomboard")));
        assert!(!is_share(Path::new(r"\\?\C:\a.roomboard")));
    }

    /// OS75 : un partage qui ne donne pas d'identité fiable ne fait jamais un « même fichier ».
    #[test]
    fn only_a_reliable_identity_makes_two_files_the_same() {
        let id = FileIdentity {
            volume: 7,
            index: 42,
            size: 1,
            written: 9,
        };
        assert!(same_identity(id, id));
        for other in [
            FileIdentity { volume: 8, ..id },
            FileIdentity { index: 43, ..id },
            FileIdentity { size: 2, ..id },
            FileIdentity { written: 10, ..id },
        ] {
            assert!(!same_identity(id, other), "{other:?}");
        }
        for unreliable in [
            FileIdentity { volume: 0, ..id },
            FileIdentity { index: 0, ..id },
            FileIdentity {
                index: u64::MAX,
                ..id
            },
        ] {
            assert!(!same_identity(unreliable, unreliable), "{unreliable:?}");
        }
    }

    #[test]
    fn grant_if_in_scope_grants_only_what_scope_allows() {
        let d = dir("scope");
        let f = d.join("a.docx");
        fs::write(&f, b"x").unwrap();
        let g = GrantedPaths::default();
        assert!(g.grant_if_in_scope(&f, |_| false).is_none());
        assert!(g.granted_path(&f).is_none());
        assert!(g.grant_if_in_scope(&f, |_| true).is_some());
        assert!(g.granted_path(&f).is_some());
    }

    #[cfg(unix)]
    #[test]
    fn grant_if_in_scope_tests_the_canonical_path_and_grants_that_same_path() {
        let d = dir("scope-link");
        let real = d.join("real.docx");
        fs::write(&real, b"x").unwrap();
        let link = d.join("link.docx");
        std::os::unix::fs::symlink(&real, &link).unwrap();
        let canonical = real.canonicalize().unwrap();
        let g = GrantedPaths::default();
        let mut seen = None;
        let got = g.grant_if_in_scope(&link, |p| {
            seen = Some(p.to_path_buf());
            true
        });
        assert_eq!(seen, Some(canonical.clone()));
        assert_eq!(got, Some(canonical));
    }

    #[test]
    fn grant_if_in_scope_skips_scope_when_already_granted() {
        let d = dir("scope-done");
        let f = d.join("a.docx");
        fs::write(&f, b"x").unwrap();
        let g = GrantedPaths::default();
        g.grant([f.clone()]);
        assert!(g.grant_if_in_scope(&f, |_| unreachable!()).is_some());
    }

    #[test]
    fn granted_file_reads_range() {
        let d = dir("range");
        let f = d.join("a.roomboard");
        fs::write(&f, b"0123456789").unwrap();
        let g = GrantedPaths::default();
        assert_eq!(g.grant([f.clone()]).len(), 1);
        assert_eq!(read_granted(&g, &f, 2, 3).unwrap(), b"234");
        assert_eq!(read_granted(&g, &f, 8, 10).unwrap(), b"89");
    }

    #[test]
    fn ungranted_file_is_refused() {
        let d = dir("refused");
        let f = d.join("b.roomboard");
        fs::write(&f, b"x").unwrap();
        assert_eq!(
            read_granted(&GrantedPaths::default(), &f, 0, 1),
            Err(ReadError::NotGranted)
        );
    }

    /// Distingue le patron interdit (portée par dossier de tauri-plugin-fs, `scope_dropped_paths`) : un dossier
    /// déposé n'est jamais accordé, et rien de ce qu'il contient ne devient lisible.
    #[test]
    fn directory_is_never_granted() {
        let d = dir("folder");
        let inner = d.join("c.roomboard");
        fs::write(&inner, b"x").unwrap();
        let g = GrantedPaths::default();
        assert!(g.grant([d.clone()]).is_empty());
        assert_eq!(read_granted(&g, &inner, 0, 1), Err(ReadError::NotGranted));
        assert_eq!(size_granted(&g, &inner), Err(ReadError::NotGranted));
    }

    /// Distingue une comparaison par préfixe de chaîne : le nom d'un fichier accordé, prolongé, n'est pas accordé.
    #[test]
    fn granted_name_is_not_a_prefix() {
        let d = dir("prefix");
        let f = d.join("h.roomboard");
        fs::write(&f, b"ok").unwrap();
        let longer = d.join("h.roomboard.secret");
        fs::write(&longer, b"s").unwrap();
        let g = GrantedPaths::default();
        g.grant([f.clone()]);
        assert_eq!(read_granted(&g, &longer, 0, 1), Err(ReadError::NotGranted));
    }

    #[test]
    fn chunk_over_limit_is_refused() {
        let d = dir("chunk");
        let f = d.join("d.roomboard");
        fs::write(&f, b"x").unwrap();
        let g = GrantedPaths::default();
        g.grant([f.clone()]);
        assert_eq!(
            read_granted(&g, &f, 0, MAX_CHUNK + 1),
            Err(ReadError::TooLarge)
        );
        assert_eq!(read_granted(&g, &f, 0, MAX_CHUNK).unwrap(), b"x");
    }

    #[test]
    fn offset_past_end_reads_empty() {
        let d = dir("past");
        let f = d.join("e.roomboard");
        fs::write(&f, b"abc").unwrap();
        let g = GrantedPaths::default();
        g.grant([f.clone()]);
        assert!(read_granted(&g, &f, 10, 5).unwrap().is_empty());
    }

    #[test]
    fn dotdot_path_resolves_to_the_granted_file() {
        let d = dir("dotdot");
        fs::create_dir_all(d.join("x")).unwrap();
        let f = d.join("f.roomboard");
        fs::write(&f, b"ok").unwrap();
        let g = GrantedPaths::default();
        g.grant([f.clone()]);
        assert_eq!(
            read_granted(&g, &d.join("x").join("..").join("f.roomboard"), 0, 2).unwrap(),
            b"ok"
        );
    }

    #[cfg(unix)]
    #[test]
    fn symlink_to_ungranted_file_is_refused() {
        let d = dir("link");
        let secret = d.join("secret.txt");
        fs::write(&secret, b"s").unwrap();
        let granted = d.join("g.roomboard");
        fs::write(&granted, b"g").unwrap();
        let g = GrantedPaths::default();
        g.grant([granted.clone()]);
        let link = d.join("l.roomboard");
        std::os::unix::fs::symlink(&secret, &link).unwrap();
        assert_eq!(read_granted(&g, &link, 0, 1), Err(ReadError::NotGranted));
    }

    /// Distingue un ensemble de chemins reçus (non canoniques) : un lien accordé puis redirigé vers un autre fichier
    /// ne donne pas accès à sa nouvelle cible ; seul le fichier canonique accordé reste lisible.
    #[cfg(unix)]
    #[test]
    fn retargeted_symlink_is_refused() {
        let d = dir("retarget");
        let doc = d.join("doc.roomboard");
        fs::write(&doc, b"d").unwrap();
        let secret = d.join("secret.txt");
        fs::write(&secret, b"s").unwrap();
        let link = d.join("link.roomboard");
        std::os::unix::fs::symlink(&doc, &link).unwrap();
        let g = GrantedPaths::default();
        assert_eq!(g.grant([link.clone()]), vec![doc.canonicalize().unwrap()]);
        fs::remove_file(&link).unwrap();
        std::os::unix::fs::symlink(&secret, &link).unwrap();
        assert_eq!(read_granted(&g, &link, 0, 1), Err(ReadError::NotGranted));
        assert_eq!(read_granted(&g, &doc, 0, 1).unwrap(), b"d");
    }

    #[test]
    fn size_granted_reports_length() {
        let d = dir("size");
        let f = d.join("g.roomboard");
        fs::write(&f, b"12345").unwrap();
        let g = GrantedPaths::default();
        g.grant([f.clone()]);
        assert_eq!(size_granted(&g, &f), Ok(5));
        assert_eq!(
            size_granted(&GrantedPaths::default(), &f),
            Err(ReadError::NotGranted)
        );
    }

    #[test]
    fn missing_path_is_not_granted() {
        let d = dir("missing");
        let g = GrantedPaths::default();
        assert!(g.grant([d.join("absent.roomboard")]).is_empty());
        assert_eq!(g.granted_path(&d.join("absent.roomboard")), None);
    }

    /// C16 (O35) : le PDF converti, accordé le temps de sa lecture, ne l'est plus après `revoke` ; un chemin jamais
    /// accordé rend faux.
    #[test]
    fn revoke_removes_the_grant() {
        let d = dir("revoke");
        let f = d.join("source.pdf");
        fs::write(&f, b"%PDF-").unwrap();
        let g = GrantedPaths::default();
        g.grant([f.clone()]);
        assert!(g.revoke(&f));
        assert_eq!(read_granted(&g, &f, 0, 1), Err(ReadError::NotGranted));
        assert!(!g.revoke(&f));
        assert!(!g.revoke(&d.join("absent.pdf")));
    }

    #[test]
    fn launch_paths_keeps_associated_extensions() {
        let args = [
            "--flag",
            "/x/Cours.RoomBoard",
            "/x/photo.png",
            "/x/b.roomboard",
            "/x/objet.RBITEM",
            "/x/Fractions.rbpack",
        ]
        .map(String::from);
        assert_eq!(
            launch_paths(args, ASSOCIATED_EXTENSIONS),
            vec![
                PathBuf::from("/x/Cours.RoomBoard"),
                PathBuf::from("/x/b.roomboard"),
                PathBuf::from("/x/objet.RBITEM"),
                PathBuf::from("/x/Fractions.rbpack")
            ]
        );
    }

    #[test]
    fn tauri_conf_associations_match_associated_extensions() {
        let raw = include_str!("../../../apps/desktop/src-tauri/tauri.conf.json");
        let conf: serde_json::Value = serde_json::from_str(raw).expect("tauri.conf.json lisible");
        let mut exts: Vec<String> = conf["bundle"]["fileAssociations"]
            .as_array()
            .expect("fileAssociations")
            .iter()
            .flat_map(|a| a["ext"].as_array().cloned().unwrap_or_default())
            .filter_map(|e| e.as_str().map(String::from))
            .collect();
        exts.sort();
        let mut expected: Vec<String> = ASSOCIATED_EXTENSIONS
            .iter()
            .map(|s| s.to_string())
            .collect();
        expected.sort();
        assert_eq!(exts, expected);
        let pack = conf["bundle"]["fileAssociations"]
            .as_array()
            .unwrap()
            .iter()
            .find(|a| a["ext"][0] == "rbpack")
            .expect("association rbpack");
        assert_eq!(pack["mimeType"], "application/x-roomboard-pack");
        assert_eq!(pack["name"], "Paquet RoomBoard");
    }

    #[test]
    fn capabilities_grant_library_folder_only() {
        let raw = include_str!("../../../apps/desktop/src-tauri/capabilities/default.json");
        let caps: serde_json::Value = serde_json::from_str(raw).expect("default.json lisible");
        let perms = caps["permissions"].as_array().expect("permissions");
        // Moindre privilège (C5, C8) : exactement ces permissions fs, ni `fs:default`, ni `fs:allow-home-*`, ni
        // `fs:allow-exists` (jamais appelée), et une seule portée fs. OS9 : ni `fs:allow-write-file`, `save_document` écrit.
        let mut names: Vec<&str> = perms
            .iter()
            .filter_map(|p| p.as_str())
            .filter(|p| p.starts_with("fs:"))
            .collect();
        names.sort_unstable();
        assert_eq!(
            names,
            vec![
                "fs:allow-mkdir",
                "fs:allow-read-dir",
                "fs:allow-read-file",
                "fs:allow-remove",
            ]
        );
        let scopes: Vec<&serde_json::Value> = perms
            .iter()
            .filter(|p| {
                p["identifier"]
                    .as_str()
                    .is_some_and(|i| i.starts_with("fs:"))
            })
            .collect();
        assert_eq!(scopes.len(), 1, "une seule entrée fs objet");
        let scope = scopes[0];
        assert_eq!(scope["identifier"], "fs:scope");
        let allow: Vec<&str> = scope["allow"]
            .as_array()
            .expect("allow")
            .iter()
            .filter_map(|a| a["path"].as_str())
            .collect();
        assert_eq!(
            allow,
            vec![
                "$DOCUMENT/RoomBoard/Ressources",
                "$DOCUMENT/RoomBoard/Ressources/**",
                "$DOCUMENT/RoomBoard/Fonds",
                "$DOCUMENT/RoomBoard/Fonds/**"
            ]
        );
    }

    #[test]
    fn sha256_granted_hashes_in_chunks() {
        use sha2::{Digest, Sha256};
        let d = dir("sha");
        let big = d.join("a.webm");
        let data: Vec<u8> = (0..HASH_CHUNK + 3).map(|i| (i % 251) as u8).collect();
        fs::write(&big, &data).unwrap();
        let abc = d.join("b.mp3");
        fs::write(&abc, b"abc").unwrap();
        let g = GrantedPaths::default();
        g.grant([big.clone(), abc.clone()]);
        let want: String = Sha256::digest(&data)
            .iter()
            .map(|b| format!("{b:02x}"))
            .collect();
        assert_eq!(sha256_granted(&g, &big).unwrap(), want);
        assert_eq!(
            sha256_granted(&g, &abc).unwrap(),
            "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad"
        );
    }

    #[test]
    fn sha256_granted_refuses_ungranted_and_non_media() {
        let d = dir("sharef");
        let v = d.join("a.webm");
        fs::write(&v, b"x").unwrap();
        let t = d.join("a.txt");
        fs::write(&t, b"x").unwrap();
        let g = GrantedPaths::default();
        assert_eq!(sha256_granted(&g, &v), Err(ReadError::NotGranted));
        g.grant([t.clone()]);
        assert_eq!(sha256_granted(&g, &t), Err(ReadError::NotMedia));
    }

    #[test]
    fn check_linked_media_needs_media_extension_and_same_size() {
        let d = dir("check");
        let v = d.join("a.mp4");
        fs::write(&v, b"12345").unwrap();
        let t = d.join("a.txt");
        fs::write(&t, b"12345").unwrap();
        assert_eq!(
            check_linked_media(&v, 5).unwrap(),
            v.canonicalize().unwrap()
        );
        assert_eq!(check_linked_media(&v, 6), Err(ReadError::SizeMismatch));
        assert_eq!(check_linked_media(&t, 5), Err(ReadError::NotMedia));
        assert!(matches!(
            check_linked_media(&d.join("absent.mp4"), 5),
            Err(ReadError::Io(_))
        ));
    }

    #[test]
    fn media_extensions_ignore_case() {
        assert!(has_media_extension(Path::new("/x/A.WEBM")));
        assert!(has_media_extension(Path::new("b.Mp4")));
        assert!(!has_media_extension(Path::new("c.txt")));
        assert!(!has_media_extension(Path::new("webm")));
    }

    /// OI25-R : « fichier non accordé » sous `Documents\RoomBoard\Ressources` venait de l'essai par CDP (fichier jamais
    /// choisi). Prémisse et sources : docs/essais/oi25r-portee-fichiers.md. Portée d'exécution modélisée (pas Tauri) :
    /// chemins canoniques choisis dans la boîte, comme `tauri::fs::Scope` (`push_pattern`, `is_allowed`).
    mod oi25 {
        use super::*;

        fn picked(chosen: &Path) -> impl Fn(&Path) -> bool {
            let c = chosen.canonicalize().unwrap();
            move |p: &Path| p.canonicalize().unwrap() == c
        }

        /// Dossier partagé choisi (`allow_directory`, récursif) : tout chemin canonique dessous.
        fn picked_folder(folder: &Path) -> impl Fn(&Path) -> bool {
            let root = folder.canonicalize().unwrap();
            move |p: &Path| p.canonicalize().unwrap().starts_with(&root)
        }

        fn clip(d: &Path) -> PathBuf {
            let f = d.join("clip.mp4");
            fs::write(&f, b"m").unwrap();
            f
        }

        /// La cause : un fichier jamais choisi (ici un autre l'est) est refusé.
        #[test]
        fn never_picked_file_is_refused() {
            let f = clip(&dir("oi25-never"));
            let other = f.with_file_name("choisi.mp4");
            fs::write(&other, b"o").unwrap();
            assert_eq!(
                GrantedPaths::default().grant_if_in_scope(&f, picked(&other)),
                None
            );
        }

        /// Le parcours réel : le fichier choisi est accordé sous son chemin canonique, `.` et `..` compris.
        #[test]
        fn picked_file_is_granted_in_any_form() {
            let d = dir("oi25-picked");
            let f = clip(&d);
            let messy = d
                .join(".")
                .join("..")
                .join(d.file_name().unwrap())
                .join("clip.mp4");
            let g = GrantedPaths::default();
            assert_eq!(
                g.grant_if_in_scope(&messy, picked(&f)),
                Some(f.canonicalize().unwrap())
            );
            assert!(GrantedPaths::default()
                .grant_if_in_scope(&f, picked(&messy))
                .is_some());
        }

        /// Dossier partagé choisi : un fichier dessous est accordé, un fichier hors du dossier ne l'est pas.
        #[test]
        fn shared_folder_grants_only_files_below_it() {
            let d = dir("oi25-shared");
            let shared = d.join("Partage").join("x");
            fs::create_dir_all(&shared).unwrap();
            let inside = clip(&shared);
            let outside = clip(&d);
            let g = GrantedPaths::default();
            assert!(g
                .grant_if_in_scope(&inside, picked_folder(&d.join("Partage")))
                .is_some());
            assert_eq!(
                g.grant_if_in_scope(&outside, picked_folder(&d.join("Partage"))),
                None
            );
        }

        /// Jonction ou lien vers `Documents` : un lien de dossier Unix la joue ; les deux sens. (OneDrive déplace le dossier
        /// sans lien : la boîte rend déjà le chemin `OneDrive\Documents`.)
        #[cfg(unix)]
        #[test]
        fn redirected_documents_is_granted_both_ways() {
            let d = dir("oi25-onedrive");
            let real_dir = d.join("OneDrive").join("Documents");
            fs::create_dir_all(&real_dir).unwrap();
            let real = clip(&real_dir);
            std::os::unix::fs::symlink(&real_dir, d.join("Documents")).unwrap();
            let via_link = d.join("Documents").join("clip.mp4");
            let g = GrantedPaths::default();
            assert_eq!(
                g.grant_if_in_scope(&via_link, picked(&real)),
                Some(real.canonicalize().unwrap())
            );
            let g = GrantedPaths::default();
            assert!(g.grant_if_in_scope(&real, picked(&via_link)).is_some());
            assert!(g.granted_path(&via_link).is_some());
        }

        /// Windows seulement, aucune CI Windows : `cargo test -p roomboard-shell oi25` sur le PC. `\\?\C:\…` face à
        /// `C:\…`, casse, `/` et `\` mêlés : `canonicalize` rend la même forme des deux côtés.
        #[cfg(windows)]
        #[test]
        fn verbatim_case_and_separators_are_granted_on_windows() {
            let f = clip(&dir("oi25-windows"));
            let plain = f.to_string_lossy().trim_start_matches(r"\\?\").to_string();
            let verbatim = PathBuf::from(format!(r"\\?\{plain}"));
            let upper = PathBuf::from(plain.to_uppercase());
            let slashes = PathBuf::from(plain.replace('\\', "/"));
            let plain = PathBuf::from(plain);
            for (asked, chosen) in [
                (&verbatim, &plain),
                (&plain, &verbatim),
                (&upper, &plain),
                (&slashes, &verbatim),
            ] {
                assert!(
                    GrantedPaths::default()
                        .grant_if_in_scope(asked, picked(chosen))
                        .is_some(),
                    "{} refusé, choisi {}",
                    asked.display(),
                    chosen.display()
                );
            }
        }
    }
}
