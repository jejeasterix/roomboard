//! OS9 (H11) : chemin d'un média lié, écrit dans un document peut-être reçu. Sous Windows, ouvrir `\\serveur\partage\…`
//! joint ce serveur et lui présente le compte de la session : le texte du chemin est jugé avant tout accès au disque.

#[derive(Debug, PartialEq, Eq)]
enum Root {
    Drive(char),
    /// Serveur et partage, en minuscules.
    Share(String, String),
}

/// Racine Windows d'un chemin absolu ; `None` pour toute autre forme (relative, périphérique, `..` sous un partage).
fn root_of(path: &str) -> Option<Root> {
    let p = path.replace('/', "\\");
    let drive = |s: &str| {
        let b = s.as_bytes();
        (b.len() >= 3 && b[0].is_ascii_alphabetic() && &b[1..3] == b":\\")
            .then(|| Root::Drive(b[0].to_ascii_uppercase() as char))
    };
    let share = |s: &str| {
        let mut parts = s.split('\\');
        let (server, name) = (parts.next()?, parts.next()?);
        let plain = !matches!(server, "" | "." | "?") && !name.is_empty();
        (plain && !s.split('\\').any(|c| c == ".."))
            .then(|| Root::Share(server.to_lowercase(), name.to_lowercase()))
    };
    if let Some(rest) = p.strip_prefix(r"\\?\") {
        match rest.get(..4) {
            Some(unc) if unc.eq_ignore_ascii_case(r"UNC\") => share(&rest[4..]),
            _ => drive(rest),
        }
    } else if let Some(rest) = p.strip_prefix(r"\\") {
        share(rest)
    } else {
        drive(&p)
    }
}

/// Vrai si `path` s'ouvre sans joindre un serveur nouveau : lecteur local, ou même racine que l'un des `trusted`
/// (le document ouvert, les fichiers déjà accordés par un geste).
pub fn may_open<'a>(
    path: &str,
    trusted: impl IntoIterator<Item = &'a str>,
    local_drive: impl Fn(char) -> bool,
) -> bool {
    let Some(root) = root_of(path) else {
        return false;
    };
    matches!(root, Root::Drive(d) if local_drive(d))
        || trusted
            .into_iter()
            .any(|t| root_of(t).as_ref() == Some(&root))
}

/// Vrai si la lettre `d` désigne un disque de cette machine (jamais un lecteur réseau).
#[cfg(windows)]
pub fn local_drive(d: char) -> bool {
    use windows::{core::HSTRING, Win32::Storage::FileSystem::GetDriveTypeW};
    const REMOVABLE: u32 = 2;
    const FIXED: u32 = 3;
    const CDROM: u32 = 5;
    const RAMDISK: u32 = 6;
    // SAFETY : la chaîne vit pendant l'appel.
    let kind = unsafe { GetDriveTypeW(&HSTRING::from(format!("{d}:\\"))) };
    matches!(kind, REMOVABLE | FIXED | CDROM | RAMDISK)
}

#[cfg(test)]
mod tests {
    use super::*;

    /// `C:` et `E:` locaux, `Z:` réseau.
    fn open(path: &str, trusted: &[&str]) -> bool {
        may_open(path, trusted.iter().copied(), |d| matches!(d, 'C' | 'E'))
    }

    #[test]
    fn local_drives_open_without_gesture() {
        for p in [r"C:\cours\a.mp4", "e:/films/a.mp4", r"\\?\C:\cours\a.mp4"] {
            assert!(open(p, &[]), "{p}");
        }
    }

    #[test]
    fn unknown_server_is_refused_whatever_the_spelling() {
        for p in [
            r"\\127.0.0.1\absent\a.mp4",
            "//serveur/partage/a.mp4",
            r"\/serveur\partage\a.mp4",
            r"\\serveur@8080\partage\a.mp4",
            r"\\?\UNC\serveur\partage\a.mp4",
            r"\\?\unc\serveur\partage\a.mp4",
            "//?/UNC/serveur/partage/a.mp4",
            r"\\.\UNC\serveur\partage\a.mp4",
            r"\\?\GLOBALROOT\Device\Mup\serveur\partage\a.mp4",
            r"\??\UNC\serveur\partage\a.mp4",
            r"Z:\a.mp4",
            r"\a.mp4",
            r"C:a.mp4",
            "a.mp4",
            "",
        ] {
            assert!(!open(p, &[]), "{p}");
            assert!(!open(p, &[r"C:\cours\t.roomboard"]), "{p}");
        }
    }

    #[test]
    fn root_already_joined_by_a_gesture_is_kept() {
        let doc = r"\\?\UNC\Ecole\Cours\t.roomboard";
        assert!(open(r"\\ecole\cours\films\a.mp4", &[doc]));
        assert!(open(r"Z:\films\a.mp4", &[r"z:\t.roomboard"]));
        assert!(!open(r"\\ecole\autre\a.mp4", &[doc]));
        assert!(!open(r"\\ecole\cours2\a.mp4", &[doc]));
        assert!(!open(r"\\ecole.pirate.example\cours\a.mp4", &[doc]));
        assert!(!open(r"\\ecole\cours\..\..\pirate\p\a.mp4", &[doc]));
    }
}
