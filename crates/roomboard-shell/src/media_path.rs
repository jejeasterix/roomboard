//! OS9 (H11) : chemin d'un média lié, écrit dans un document peut-être reçu. Sous Windows, ouvrir `\\serveur\partage\…`
//! joint ce serveur et lui présente le compte de la session : le texte du chemin est jugé avant tout accès au disque.

#[derive(Debug, PartialEq, Eq)]
enum Root {
    Drive(char),
    /// Serveur et partage, en minuscules.
    Share(String, String),
}

/// Racine Windows d'un chemin absolu ; `None` pour toute autre forme : relative, périphérique, `..` (Windows le résout
/// après coup : `//?/C:/../UNC/serveur/…` joint un serveur), préfixe `\\?\` écrit autrement que par Windows.
fn root_of(path: &str) -> Option<Root> {
    let p = path.replace('/', "\\");
    if p.split('\\').any(|c| c == "..") {
        return None;
    }
    let drive = |s: &str| {
        let b = s.as_bytes();
        (b.len() >= 3 && b[0].is_ascii_alphabetic() && &b[1..3] == b":\\")
            .then(|| Root::Drive(b[0].to_ascii_uppercase() as char))
    };
    let share = |s: &str| {
        let mut parts = s.split('\\');
        let (server, name) = (parts.next()?, parts.next()?);
        (!matches!(server, "" | "." | "?") && !name.is_empty())
            .then(|| Root::Share(server.to_lowercase(), name.to_lowercase()))
    };
    if let Some(rest) = path.strip_prefix(r"\\?\") {
        match rest.strip_prefix(r"UNC\").filter(|_| !path.contains('/')) {
            Some(unc) => share(unc),
            None => drive(rest),
        }
    } else if let Some(rest) = p.strip_prefix(r"\\") {
        share(rest)
    } else {
        drive(&p)
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Access {
    /// Disque local, ou même racine que l'un des `trusted`.
    Open,
    /// Serveur nommé clairement, qu'aucun geste n'a joint : à demander.
    Ask,
    /// Forme de chemin qu'aucun lien légitime ne porte : jamais ouverte.
    Refused,
}

/// Accès à `path` sans joindre un serveur nouveau ; `trusted` : le document ouvert, les fichiers déjà ouverts par un geste.
pub fn access<'a>(
    path: &str,
    trusted: impl IntoIterator<Item = &'a str>,
    local_drive: impl Fn(char) -> bool,
) -> Access {
    let Some(root) = root_of(path) else {
        return Access::Refused;
    };
    if matches!(root, Root::Drive(d) if local_drive(d))
        || trusted
            .into_iter()
            .any(|t| root_of(t).as_ref() == Some(&root))
    {
        Access::Open
    } else {
        Access::Ask
    }
}

/// Vrai si ouvrir la lettre `d` ne joint aucun serveur : disque de cette machine, ou lettre absente (clé retirée).
#[cfg(windows)]
pub fn local_drive(d: char) -> bool {
    use windows::{core::HSTRING, Win32::Storage::FileSystem::GetDriveTypeW};
    const ABSENT: u32 = 1;
    const REMOVABLE: u32 = 2;
    const FIXED: u32 = 3;
    const CDROM: u32 = 5;
    const RAMDISK: u32 = 6;
    // SAFETY : la chaîne vit pendant l'appel.
    let kind = unsafe { GetDriveTypeW(&HSTRING::from(format!("{d}:\\"))) };
    matches!(kind, ABSENT | REMOVABLE | FIXED | CDROM | RAMDISK)
}

#[cfg(test)]
mod tests {
    use super::*;

    /// `C:` et `E:` locaux, `Z:` réseau.
    fn judge(path: &str, trusted: &[&str]) -> Access {
        access(path, trusted.iter().copied(), |d| matches!(d, 'C' | 'E'))
    }

    #[test]
    fn local_drives_open_without_gesture() {
        for p in [r"C:\cours\a.mp4", "e:/films/a.mp4", r"\\?\C:\cours\a.mp4"] {
            assert_eq!(judge(p, &[]), Access::Open, "{p}");
        }
    }

    #[test]
    fn unknown_server_is_asked_first() {
        for p in [
            r"\\127.0.0.1\absent\a.mp4",
            "//serveur/partage/a.mp4",
            r"\/serveur\partage\a.mp4",
            r"\\serveur@8080\partage\a.mp4",
            r"\\?\UNC\serveur\partage\a.mp4",
            r"Z:\a.mp4",
        ] {
            assert_eq!(judge(p, &[]), Access::Ask, "{p}");
            assert_eq!(judge(p, &[r"C:\cours\t.roomboard"]), Access::Ask, "{p}");
        }
    }

    #[test]
    fn disguised_paths_are_never_opened() {
        for p in [
            "//?/C:/../UNC/pirate/p/a.mp4",
            r"\\?/C:/../UNC/pirate/p/a.mp4",
            r"\\?\C:\..\UNC\pirate\p\a.mp4",
            "//?/UNC/pirate/p/a.mp4",
            "//?/C:/a.mp4",
            r"\\?\unc\pirate\p\a.mp4",
            r"\\?\UNC\pirate/p\x\a.mp4",
            r"\\.\UNC\pirate\p\a.mp4",
            r"\\?\GLOBALROOT\Device\Mup\pirate\p\a.mp4",
            r"\??\UNC\pirate\p\a.mp4",
            r"\\ecole\cours\..\..\pirate\p\a.mp4",
            r"C:\..\a.mp4",
            r"\a.mp4",
            r"C:a.mp4",
            "a.mp4",
            "",
        ] {
            assert_eq!(
                judge(p, &[r"\\ecole\cours\t.roomboard"]),
                Access::Refused,
                "{p}"
            );
        }
    }

    #[test]
    fn root_already_joined_by_a_gesture_is_kept() {
        let doc = r"\\?\UNC\Ecole\Cours\t.roomboard";
        assert_eq!(judge(r"\\ecole\cours\films\a.mp4", &[doc]), Access::Open);
        assert_eq!(judge(r"Z:\films\a.mp4", &[r"z:\t.roomboard"]), Access::Open);
        for p in [
            r"\\ecole\autre\a.mp4",
            r"\\ecole\cours2\a.mp4",
            r"\\ecole.pirate.example\cours\a.mp4",
        ] {
            assert_eq!(judge(p, &[doc]), Access::Ask, "{p}");
        }
    }

    /// Disque système et lettre absente (clé retirée) : ouvrir ne joint aucun serveur.
    #[cfg(windows)]
    #[test]
    fn system_and_absent_letters_are_local() {
        assert!(local_drive('C'));
        let absent = ('D'..='Z')
            .rev()
            .find(|d| !std::path::Path::new(&format!("{d}:\\")).exists());
        assert!(local_drive(absent.expect("une lettre libre")));
    }
}
