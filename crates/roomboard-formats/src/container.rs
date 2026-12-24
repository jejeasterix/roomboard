//! Conteneur `.roomboard` avec assets (U4, K11, K12, DAK1) : n'écrit et ne lit que les entrées
//! `assets/<sha256>.<ext>` ; le manifeste et `document.ybin` passent par le cœur (`format::write_parts`,
//! `format::open`), jamais recopiés ici.
use std::cell::RefCell;
use std::collections::{BTreeMap, BTreeSet};
use std::io::{self, Seek, SeekFrom, Write};
use std::rc::Rc;

use roomboard_core::asset::is_asset_id;
use roomboard_core::format::{self, FormatError, Parts};
use sha2::{Digest, Sha256};

// vocabulaire : nom du dossier de l'archive, jamais montré
pub const ASSETS_DIR: &str = "assets/";

/// Taille décompressée maximale d'une entrée `assets/` : 512 Mio. Au-delà, l'entrée est ignorée avec un avertissement
/// « trop gros », sans erreur.
pub const MAX_ASSET_BYTES: u64 = 512 * 1024 * 1024;

/// Taille décompressée maximale de toutes les entrées `assets/` d'un fichier : 2 Gio, la moitié de la mémoire d'un module
/// Wasm. Avec `MAX_ASSET_BYTES`, la lecture ne remplit jamais la mémoire d'une bombe de décompression (OS10, R6-2).
pub const MAX_ASSETS_BYTES: u64 = 2 * 1024 * 1024 * 1024;

/// (type MIME, extension, stored) : « stored » pour les contenus déjà compressés (K12).
const TYPES: [(&str, &str, bool); 14] = [
    ("image/png", "png", true),
    ("image/jpeg", "jpg", true),
    ("image/gif", "gif", true),
    ("image/webp", "webp", true),
    ("image/bmp", "bmp", false),
    ("image/x-icon", "ico", false),
    ("image/vnd.microsoft.icon", "ico", false),
    ("image/svg+xml", "svg", false),
    ("image/avif", "avif", true),
    ("image/heic", "heic", true),
    ("image/tiff", "tif", false),
    ("application/pdf", "pdf", true),
    ("video/mp4", "mp4", true),
    ("video/webm", "webm", true),
];

#[derive(Debug, Clone, Copy)]
pub struct AssetBytes<'a> {
    pub id: &'a str,
    pub mime: &'a str,
    pub bytes: &'a [u8],
}

#[derive(Debug, Clone, PartialEq)]
pub struct Unpacked {
    pub parts: Parts,
    /// Triés par empreinte.
    pub assets: Vec<(String, Vec<u8>)>,
    /// Entrées `assets/` ignorées, en français (K11, HK3).
    pub warnings: Vec<String>,
}

/// Empreinte SHA-256 en hexadécimal minuscule (64 caractères).
pub fn sha256_hex(bytes: &[u8]) -> String {
    Sha256::digest(bytes)
        .iter()
        .map(|b| format!("{b:02x}"))
        .collect()
}

/// Extension et méthode d'une entrée ; `bin` et deflate pour un type inconnu.
pub fn extension(mime: &str) -> (&'static str, bool) {
    TYPES
        .iter()
        .find(|(m, _, _)| *m == mime)
        .map_or(("bin", false), |(_, ext, stored)| (*ext, *stored))
}

fn corrupt<E: std::fmt::Display>(e: E) -> FormatError {
    FormatError::Corrupt(e.to_string())
}

/// Octets écrits et pas encore rendus. L'écrivain ne revient que sur l'en-tête de l'entrée qu'il ferme : tout ce qui
/// précède est définitif et peut partir. Un retour plus loin est une erreur, jamais un fichier faux.
#[derive(Default)]
struct Tail {
    /// Octets déjà rendus.
    sent: u64,
    kept: Vec<u8>,
    /// Position d'écriture, comptée depuis le début du fichier.
    at: u64,
}

#[derive(Clone, Default)]
struct Out(Rc<RefCell<Tail>>);

impl Out {
    /// Rend ce qui est écrit, sauf les `keep` derniers octets.
    fn take(&self, keep: usize) -> Vec<u8> {
        let mut t = self.0.borrow_mut();
        let cut = t.kept.len().saturating_sub(keep);
        let rest = t.kept.split_off(cut);
        t.sent += cut as u64;
        std::mem::replace(&mut t.kept, rest)
    }
}

impl Write for Out {
    fn write(&mut self, bytes: &[u8]) -> io::Result<usize> {
        let mut t = self.0.borrow_mut();
        let from = (t.at - t.sent) as usize; // `seek` ne descend jamais sous `sent`
        let over = bytes.len().min(t.kept.len() - from);
        t.kept[from..from + over].copy_from_slice(&bytes[..over]);
        t.kept.extend_from_slice(&bytes[over..]);
        t.at += bytes.len() as u64;
        Ok(bytes.len())
    }
    fn flush(&mut self) -> io::Result<()> {
        Ok(())
    }
}

impl Seek for Out {
    fn seek(&mut self, to: SeekFrom) -> io::Result<u64> {
        let mut t = self.0.borrow_mut();
        let end = t.sent + t.kept.len() as u64;
        let at = match to {
            SeekFrom::Start(n) => Some(n),
            SeekFrom::Current(d) => t.at.checked_add_signed(d),
            SeekFrom::End(d) => end.checked_add_signed(d),
        };
        match at {
            Some(n) if (t.sent..=end).contains(&n) => {
                t.at = n;
                Ok(n)
            }
            _ => Err(io::Error::other("retour sur des octets déjà partis")),
        }
    }
}

/// Place gardée derrière une entrée ouverte : son en-tête (30 octets, un nom de 76 au plus, un champ de 20 au plus).
const HEADER_ROOM: usize = 1024;

/// Écrit un `.roomboard` un fichier à la fois (OS12, H16) : la mémoire suit le plus gros fichier, plus la somme. Les
/// morceaux rendus par `add` puis `finish`, mis bout à bout, sont le document.
pub struct Writer {
    zip: format::ArchiveWriter<Out>,
    out: Out,
    last: String,
    total: u64,
}

impl Writer {
    pub fn new(parts: &Parts) -> Result<Writer, FormatError> {
        let out = Out::default();
        Ok(Writer {
            zip: format::write_parts(out.clone(), parts)?,
            out,
            last: String::new(),
            total: 0,
        })
    }

    /// Ajoute un fichier, dans l'ordre des empreintes ; empreinte recalculée : un écart refuse l'enregistrement (arbitrage
    /// I2), jamais un fichier qui perdrait l'asset à la relecture. Même règle pour ce que `read` ignorerait (trop gros).
    pub fn add(&mut self, a: &AssetBytes<'_>) -> Result<Vec<u8>, FormatError> {
        if !is_asset_id(a.id) {
            return Err(corrupt(format!("empreinte de fichier invalide : {}", a.id)));
        }
        if a.id <= self.last.as_str() {
            return Err(corrupt(format!("fichier {} hors de l'ordre", a.id)));
        }
        let len = a.bytes.len() as u64;
        self.total += len;
        if len > MAX_ASSET_BYTES || self.total > MAX_ASSETS_BYTES {
            return Err(corrupt("contenu trop gros pour être relu"));
        }
        if sha256_hex(a.bytes) != a.id {
            return Err(corrupt(format!(
                "le contenu du fichier {} ne correspond pas à son empreinte",
                a.id
            )));
        }
        let (ext, stored) = extension(a.mime);
        self.zip
            .start_file(
                format!("{ASSETS_DIR}{}.{ext}", a.id),
                format::entry_options(stored),
            )
            .map_err(corrupt)?;
        // L'entrée d'avant est fermée : elle part, avant que celle-ci n'occupe la mémoire à son tour.
        let ready = self.out.take(HEADER_ROOM);
        if stored {
            let room = a.bytes.len() + HEADER_ROOM;
            self.out.0.borrow_mut().kept.reserve_exact(room);
        }
        self.zip.write_all(a.bytes).map_err(corrupt)?;
        a.id.clone_into(&mut self.last);
        Ok(ready)
    }

    pub fn finish(self) -> Result<Vec<u8>, FormatError> {
        self.zip.finish().map_err(corrupt)?;
        Ok(self.out.take(0))
    }
}

/// Écrit `parts` puis les assets triés par empreinte, chacun une fois (`Writer`).
pub fn write(parts: &Parts, assets: &[AssetBytes<'_>]) -> Result<Vec<u8>, FormatError> {
    let mut sorted: BTreeMap<&str, AssetBytes<'_>> = BTreeMap::new();
    for a in assets {
        // Doublon : le plus petit type MIME gagne, quel que soit l'ordre reçu.
        sorted
            .entry(a.id)
            .and_modify(|cur| {
                if a.mime < cur.mime {
                    *cur = *a;
                }
            })
            .or_insert(*a);
    }
    let mut w = Writer::new(parts)?;
    let mut file = Vec::new();
    for a in sorted.values() {
        file.extend(w.add(a)?);
    }
    file.extend(w.finish()?);
    Ok(file)
}

/// Lit un `.roomboard` : `format::open` (manifeste contrôlé avant `document.ybin`), puis les seules entrées
/// `assets/<id>.<ext>` ; empreinte recalculée ; écart, nom invalide, sous-dossier ou doublon : ignoré avec un
/// avertissement ; autres entrées ignorées (HK9).
pub fn read(file: &[u8]) -> Result<Unpacked, FormatError> {
    read_limited(file, MAX_ASSET_BYTES, MAX_ASSETS_BYTES)
}

/// `read` avec une limite par entrée (`max`) et une limite pour toutes (`total`) paramétrables (tests).
#[doc(hidden)]
pub fn read_limited(file: &[u8], max: u64, total: u64) -> Result<Unpacked, FormatError> {
    let mut r = Reader::with_limits(file, max, total)?;
    let mut assets: Vec<_> = std::iter::from_fn(|| r.next_asset()).collect();
    assets.sort();
    Ok(Unpacked {
        parts: r.opened.parts,
        assets,
        warnings: r.warnings,
    })
}

/// Lecture d'un `.roomboard` un fichier à la fois (OS12, H16), dans l'ordre de l'archive. `total` compte chaque octet
/// rendu par la décompression, entrées rejetées ensuite comprises (une entrée illisible ne garde rien et ne compte pas :
/// des images abîmées n'écartent pas les bonnes) ; au premier dépassement, le reste est ignoré d'un bloc.
pub struct Reader<T> {
    opened: format::Opened<T>,
    names: std::vec::IntoIter<String>,
    seen: BTreeSet<String>,
    warnings: Vec<String>,
    max: u64,
    total: u64,
    left: u64,
}

impl<T: AsRef<[u8]>> Reader<T> {
    pub fn new(file: T) -> Result<Self, FormatError> {
        Self::with_limits(file, MAX_ASSET_BYTES, MAX_ASSETS_BYTES)
    }

    fn with_limits(file: T, max: u64, total: u64) -> Result<Self, FormatError> {
        let opened = format::open(file)?;
        let names: Vec<String> = opened
            .archive
            .file_names()
            .filter_map(|n| n.ok().map(|n| n.into_owned()))
            .filter(|n| n.starts_with(ASSETS_DIR))
            .collect();
        Ok(Reader {
            opened,
            names: names.into_iter(),
            seen: BTreeSet::new(),
            warnings: Vec::new(),
            max,
            total,
            left: total,
        })
    }

    pub fn parts(&self) -> &Parts {
        &self.opened.parts
    }

    /// Entrées ignorées jusqu'ici, en français ; complet quand `next_asset` a rendu `None`.
    pub fn warnings(&self) -> &[String] {
        &self.warnings
    }

    /// Fichier suivant et son empreinte ; `None` : tout est lu.
    pub fn next_asset(&mut self) -> Option<(String, Vec<u8>)> {
        let (max, total) = (self.max, self.total);
        while let Some(name) = self.names.next() {
            let rest = &name[ASSETS_DIR.len()..];
            let id = rest.split_once('.').map_or(rest, |(id, _)| id);
            if rest.is_empty() {
                continue; // entrée de dossier `assets/` : pas un asset, rien à signaler
            }
            if rest.contains('/') || !is_asset_id(id) {
                self.warnings
                    .push(format!("entrée ignorée : {name} (nom de fichier invalide)"));
                continue;
            }
            let read = match self.opened.archive.by_name(&name) {
                Ok(f) => format::read_bounded(f, max.min(self.left)),
                Err(e) => Err(format::BoundedReadError::Io(e.to_string())),
            };
            let bytes = match read {
                Ok(b) => b,
                Err(format::BoundedReadError::TooLarge) if self.left < max => {
                    self.warnings.push(format!(
                        "fichiers ignorés à partir de {name} (contenu total trop gros : plus de {total} octets)"
                    ));
                    self.names = Vec::new().into_iter();
                    return None;
                }
                Err(format::BoundedReadError::TooLarge) => {
                    self.left -= max;
                    self.warnings.push(format!(
                        "fichier ignoré : {name} (trop gros : plus de {max} octets)"
                    ));
                    continue;
                }
                Err(format::BoundedReadError::Io(e)) => {
                    self.warnings
                        .push(format!("fichier ignoré : {name} (illisible : {e})"));
                    continue;
                }
            };
            self.left -= bytes.len() as u64;
            if sha256_hex(&bytes) != id {
                self.warnings.push(format!(
                    "fichier ignoré : {name} (contenu différent de son empreinte)"
                ));
                continue;
            }
            if !self.seen.insert(id.to_string()) {
                self.warnings
                    .push(format!("fichier ignoré : {name} (empreinte en double)"));
                continue;
            }
            return Some((id.to_string(), bytes));
        }
        None
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use roomboard_core::document::Document;

    /// Distingue le patron interdit « fragment refusé dès le contrôle du manifeste » : `read` passe par
    /// `format::open` pour tout conteneur ; un `.rbitem` qui porte une image se lit avec son asset, puis se décode en
    /// fragment (le refus du mauvais type vient après, dans le cœur).
    #[test]
    fn fragment_with_image_is_read() {
        let meta = format::SaveMeta {
            app_version: "0.1.0".into(),
            now: "2026-11-16T12:00:00Z".into(),
            created: None,
        };
        let parts =
            format::save_fragment_parts(&Document::blank(), &meta, "Image").expect("fragment");
        let png = [0x89u8, b'P', b'N', b'G', 1, 2, 3];
        let id = sha256_hex(&png);
        let file = write(
            &parts,
            &[AssetBytes {
                id: &id,
                mime: "image/png",
                bytes: &png,
            }],
        )
        .expect("écriture");
        let u = read(&file).expect("lecture d'un fragment avec image");
        assert_eq!(u.assets, vec![(id, png.to_vec())]);
        assert!(u.warnings.is_empty(), "{:?}", u.warnings);
        let (_, m) =
            format::load_fragment_parts(&u.parts.manifest, &u.parts.ybin).expect("fragment");
        assert_eq!(m.kind.as_deref(), Some(format::KIND_FRAGMENT));
        assert_eq!(m.name.as_deref(), Some("Image"));
    }
}
