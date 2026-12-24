//! Format natif `.roomboard` (D24, D25, DA3) : ZIP { manifest.json, document.ybin = état Yrs complet en v1 },
//! dossier `assets/` écrit par `roomboard-formats` (K1). Dates des entrées ZIP fixes (1980-01-01) ; l'heure et la version de
//! l'application viennent de l'appelant. `formatVersion` = disposition du conteneur ; `schema` = schéma du document.
use std::io::{Cursor, Read, Seek, Write};

use serde::{Deserialize, Serialize};
use zip::write::SimpleFileOptions;
use zip::{CompressionMethod, DateTime, ZipArchive, ZipWriter};

use crate::document::{DecodeError, Document};
use crate::element::SCHEMA;
use crate::query::Bounds;

pub use zip;

pub const FORMAT: &str = "roomboard";
pub const FORMAT_VERSION: u32 = 1;
pub const EXTENSION: &str = "roomboard";
pub const MIME: &str = "application/x-roomboard";
// vocabulaire : nom de fichier ou type technique, jamais montré
pub const MANIFEST: &str = "manifest.json";
pub const DOCUMENT: &str = "document.ybin";

/// Valeurs de `kind` connues (U8) : absent ou `"document"` = document `.roomboard` ; `"fragment"` = objet `.rbitem` ;
/// `"grid"` = grille `.rbitem` (C4, U31 : document d'une page, sans élément, qui porte la seule grille).
pub const KIND_DOCUMENT: &str = "document";
pub const KIND_FRAGMENT: &str = "fragment";
pub const KIND_GRID: &str = "grid";
pub const FRAGMENT_EXTENSION: &str = "rbitem";
pub const FRAGMENT_MIME: &str = "application/x-roomboard-item";

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Manifest {
    pub format: String,
    pub format_version: u32,
    pub schema: u32,
    pub app_version: String,
    pub created: String,
    pub modified: String,
    /// Type du fichier (U8) : absent ou `"document"` = document ; `"fragment"` = objet `.rbitem` ; jamais écrit pour
    /// un document (mêmes octets qu'avant C3).
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub kind: Option<String>,
    /// Nom d'un fragment (Z6).
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub name: Option<String>,
    /// Boîte monde des objets d'un fragment (Z6, Z7).
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub bounds: Option<Bounds>,
}

#[derive(Debug, Clone, PartialEq)]
pub struct SaveMeta {
    pub app_version: String,
    /// RFC 3339, fourni par la page (le cœur n'a pas d'horloge).
    pub now: String,
    /// Date de création d'un fichier rouvert ; `None` = nouveau fichier.
    pub created: Option<String>,
}

#[derive(Debug, Clone, PartialEq)]
pub enum FormatError {
    NotRoomboard,
    NewerVersion {
        found: u32,
        supported: u32,
    },
    Corrupt(String),
    /// Enregistrement refusé : `document.ybin` dépasserait la borne de lecture (R20).
    TooLarge {
        max: u64,
    },
    /// `kind` inconnu de cette version (U8).
    UnknownKind {
        found: String,
    },
    /// Type connu mais pas celui attendu (PC7) : `found` choisit le message (ce que le fichier est), `expected` le dit
    /// aux tests et aux appelants.
    WrongKind {
        expected: &'static str,
        found: &'static str,
    },
}

impl std::fmt::Display for FormatError {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        match self {
            FormatError::NotRoomboard => write!(f, "ce fichier n'est pas un document RoomBoard"),
            FormatError::NewerVersion { found, supported } => write!(
                f,
                "document créé par une version plus récente de RoomBoard (version {found}, celle-ci lit jusqu'à la {supported})"
            ),
            FormatError::Corrupt(m) => write!(f, "document RoomBoard endommagé : {m}"),
            FormatError::TooLarge { max } => write!(
                f,
                "document trop gros pour être rouvert (plus de {} Mio) : rien n'est écrit, retirez du contenu",
                max / (1024 * 1024)
            ),
            // D26 : un `.rbpack` ouvert comme document ou objet a un message à lui.
            FormatError::UnknownKind { found } if found == "pack" => write!(
                f,
                "ce fichier est un paquet RoomBoard (.rbpack) : importez-le dans la bibliothèque"
            ),
            FormatError::UnknownKind { found } => write!(
                f,
                "type de fichier RoomBoard inconnu (« {found} ») : pris en charge dans une prochaine version"
            ),
            // Message choisi sur ce que le fichier est (`found`), jamais sur ce qui était attendu (C4).
            FormatError::WrongKind { found, .. } if *found == KIND_GRID => write!(
                f,
                "ce fichier est une grille RoomBoard : déposez-la sur une page"
            ),
            FormatError::WrongKind { found, .. } if *found == KIND_DOCUMENT => write!(
                f,
                "ce fichier est un tableau RoomBoard (.roomboard), pas un élément : ouvrez-le ou insérez ses pages"
            ),
            FormatError::WrongKind { .. } => write!(
                f,
                "ce fichier est un élément RoomBoard (.rbitem) : déposez-le ou importez-le sur une page"
            ),
        }
    }
}

impl std::error::Error for FormatError {}

/// Échec d'écriture de l'archive, qui vit en mémoire : il n'arrive pas en pratique. Message fixe (OG35) : mettre en
/// texte `ZipError` ou `io::Error` ajouterait leur `Display` au module Wasm.
const WRITE_FAILED: &str = "écriture de l'archive impossible";

fn zip_err(_: zip::result::ZipError) -> FormatError {
    FormatError::Corrupt(WRITE_FAILED.into())
}

fn io_err(_: std::io::Error) -> FormatError {
    FormatError::Corrupt(WRITE_FAILED.into())
}

pub fn load(bytes: &[u8]) -> Result<Document, FormatError> {
    load_with_manifest(bytes).map(|(doc, _)| doc)
}

/// Taille maximale du manifeste lu (R20) : 1 Mio.
pub const MAX_MANIFEST_BYTES: u64 = 1024 * 1024;
/// Taille maximale de `document.ybin` lu (R20) : 256 Mio.
pub const MAX_DOCUMENT_BYTES: u64 = 256 * 1024 * 1024;

/// Échec d'une lecture bornée (R20).
#[derive(Debug, Clone, PartialEq)]
pub enum BoundedReadError {
    /// Plus de `max` octets.
    TooLarge,
    Io(String),
}

/// Lit au plus `max` octets de `r` (`take(max + 1)`) : au-delà, `TooLarge`, sans jamais remplir la mémoire d'une bombe
/// de décompression. Lecture bornée du projet (R20), sur `read_capped` : `roomboard_formats::container` l'appelle,
/// `read_entry` appelle `read_capped` directement.
pub fn read_bounded(r: impl Read, max: u64) -> Result<Vec<u8>, BoundedReadError> {
    read_capped(r, max).map_err(|e| match e {
        Some(e) => BoundedReadError::Io(e.to_string()),
        None => BoundedReadError::TooLarge,
    })
}

/// Lecture bornée de `read_bounded`, erreur d'entrée-sortie gardée brute (`None` : plus de `max` octets). `read_entry`
/// l'appelle pour ne pas mettre en texte une erreur qu'il ignore (OG35, taille du module Wasm).
fn read_capped(r: impl Read, max: u64) -> Result<Vec<u8>, Option<std::io::Error>> {
    let mut out = Vec::new();
    r.take(max.saturating_add(1)).read_to_end(&mut out)?;
    if out.len() as u64 > max {
        return Err(None);
    }
    Ok(out)
}

/// Entrée `name` lue au plus à `max` octets ; absente : `Ok(None)` ; illisible (CRC, flux coupé) ou trop grosse :
/// `Corrupt`.
fn read_entry<T: AsRef<[u8]>>(
    archive: &mut ZipArchive<Cursor<T>>,
    name: &str,
    max: u64,
) -> Result<Option<Vec<u8>>, FormatError> {
    let unreadable = || FormatError::Corrupt(format!("{name} illisible"));
    let file = match archive.by_name(name) {
        Ok(file) => file,
        Err(zip::result::ZipError::FileNotFound) => return Ok(None),
        Err(_) => return Err(unreadable()),
    };
    match read_capped(file, max) {
        Ok(bytes) => Ok(Some(bytes)),
        Err(None) => Err(FormatError::Corrupt(format!(
            "{name} trop gros : plus de {max} octets"
        ))),
        Err(Some(_)) => Err(unreadable()),
    }
}

/// Les deux entrées du `.roomboard` que seul le cœur écrit et lit (K2) : manifeste JSON et état Yrs v1.
#[derive(Debug, Clone, PartialEq)]
pub struct Parts {
    pub manifest: Vec<u8>,
    pub ybin: Vec<u8>,
}

/// Archive ouverte, manifeste déjà contrôlé, deux entrées lues (K2, arbitrage I1). `T` : octets prêtés, ou possédés par
/// un lecteur qui rend les fichiers un par un (OS12).
pub struct Opened<T> {
    pub archive: ZipArchive<Cursor<T>>,
    pub manifest: Manifest,
    pub parts: Parts,
}

/// Options de toute entrée écrite : date DOS fixe (1980-01-01 00:00), jamais l'heure courante (D25) ; `stored` pour
/// un contenu déjà compressé (K12), deflate sinon.
pub fn entry_options(stored: bool) -> SimpleFileOptions {
    let method = if stored {
        CompressionMethod::Stored
    } else {
        CompressionMethod::Deflated
    };
    SimpleFileOptions::default()
        .compression_method(method)
        .last_modified_time(DateTime::default())
}

/// Manifeste et `document.ybin` de `doc`, sans contenu supprimé (`encode_v1_compacted`) : `schema` recopié de `meta.schema`, heure venue de `meta` (D24).
pub fn save_parts(doc: &Document, meta: &SaveMeta) -> Result<Parts, FormatError> {
    save_parts_with_limit(doc, meta, MAX_DOCUMENT_BYTES)
}

/// `save_parts` avec une borne paramétrable (tests : 256 Mio ne se fabriquent pas dans un test).
fn save_parts_with_limit(
    doc: &Document,
    meta: &SaveMeta,
    max_document: u64,
) -> Result<Parts, FormatError> {
    let schema = doc
        .schema()
        .ok_or_else(|| FormatError::Corrupt("meta.schema absent".into()))? as u32;
    let manifest = Manifest {
        format: FORMAT.into(),
        format_version: FORMAT_VERSION,
        schema,
        app_version: meta.app_version.clone(),
        created: meta.created.clone().unwrap_or_else(|| meta.now.clone()),
        modified: meta.now.clone(),
        kind: None,
        name: None,
        bounds: None,
    };
    let json =
        serde_json::to_vec_pretty(&manifest).map_err(|e| FormatError::Corrupt(e.to_string()))?;
    // Un état que l'on ne sait pas relire donnerait un fichier qui ne s'ouvre pas : l'enregistrement est refusé.
    let ybin = doc
        .encode_v1_compacted()
        .map_err(|_| FormatError::Corrupt("état du document illisible, rien n'est écrit".into()))?;
    // R20 : au-delà de la borne de lecture, le fichier enregistré ne se rouvrirait plus.
    if ybin.len() as u64 > max_document {
        return Err(FormatError::TooLarge { max: max_document });
    }
    Ok(Parts {
        manifest: json,
        ybin,
    })
}

/// Écrivain d'archive ouvert, rendu par `write_parts`.
pub type ArchiveWriter<W> = ZipWriter<W>;

/// Ouvre une archive neuve dans `to` et y écrit `manifest.json` puis `document.ybin` ; l'écrivain est rendu ouvert pour que le
/// conteneur ajoute ses entrées `assets/` (arbitrage B1).
pub fn write_parts<W: Write + Seek>(to: W, parts: &Parts) -> Result<ArchiveWriter<W>, FormatError> {
    let mut w = ZipWriter::new(to);
    w.start_file(MANIFEST, entry_options(false))
        .map_err(zip_err)?;
    w.write_all(&parts.manifest).map_err(io_err)?;
    w.start_file(DOCUMENT, entry_options(false))
        .map_err(zip_err)?;
    w.write_all(&parts.ybin).map_err(io_err)?;
    Ok(w)
}

/// Enregistre `doc` (sortie inchangée depuis le socle).
pub fn save(doc: &Document, meta: &SaveMeta) -> Result<Vec<u8>, FormatError> {
    let w = write_parts(Cursor::new(Vec::new()), &save_parts(doc, meta)?)?;
    Ok(w.finish().map_err(zip_err)?.into_inner())
}

/// `format`, puis `formatVersion`, puis `schema` (D24).
pub fn check_manifest(raw: &[u8]) -> Result<Manifest, FormatError> {
    let manifest: Manifest = serde_json::from_slice(raw)
        .map_err(|e| FormatError::Corrupt(format!("manifeste illisible : {e}")))?;
    if manifest.format != FORMAT {
        return Err(FormatError::NotRoomboard);
    }
    if manifest.format_version > FORMAT_VERSION {
        return Err(FormatError::NewerVersion {
            found: manifest.format_version,
            supported: FORMAT_VERSION,
        });
    }
    if manifest.schema > SCHEMA {
        return Err(FormatError::NewerVersion {
            found: manifest.schema,
            supported: SCHEMA,
        });
    }
    // Type connu seulement : document, fragment et grille passent tous (`roomboard-formats` les ouvre par `open`) ;
    // le refus du mauvais type se fait à la lecture (`expect_kind`).
    match manifest.kind.as_deref() {
        None | Some(KIND_DOCUMENT) | Some(KIND_FRAGMENT) | Some(KIND_GRID) => {}
        Some(other) => {
            // Borné : la valeur vient d'un fichier non fiable et finit dans un message.
            return Err(FormatError::UnknownKind {
                found: other.chars().take(64).collect(),
            });
        }
    }
    Ok(manifest)
}

/// Type d'un manifeste déjà contrôlé par `check_manifest` : `kind` absent = document (U8).
pub fn kind_of(m: &Manifest) -> &'static str {
    match m.kind.as_deref() {
        Some(KIND_FRAGMENT) => KIND_FRAGMENT,
        Some(KIND_GRID) => KIND_GRID,
        _ => KIND_DOCUMENT,
    }
}

/// Le manifeste dit-il le type attendu ? Sinon `WrongKind`, avec le type trouvé.
fn expect_kind(m: &Manifest, expected: &'static str) -> Result<(), FormatError> {
    let found = kind_of(m);
    if found == expected {
        Ok(())
    } else {
        Err(FormatError::WrongKind { expected, found })
    }
}

/// Type d'un manifeste seul (C4) : `format`, versions et `kind` contrôlés comme à l'ouverture.
pub fn manifest_kind(raw: &[u8]) -> Result<&'static str, FormatError> {
    Ok(kind_of(&check_manifest(raw)?))
}

/// Type d'un conteneur entier (C4, repli sans le module des formats) : mêmes contrôles et bornes que `open`.
pub fn container_kind(bytes: &[u8]) -> Result<&'static str, FormatError> {
    Ok(kind_of(&open(bytes)?.manifest))
}

/// Ouvre l'archive, contrôle le manifeste **avant** de chercher `document.ybin`, puis lit `document.ybin` ; bornes R20.
pub fn open<T: AsRef<[u8]>>(bytes: T) -> Result<Opened<T>, FormatError> {
    open_with_limits(bytes, MAX_MANIFEST_BYTES, MAX_DOCUMENT_BYTES)
}

/// `open` avec des bornes paramétrables (tests : un `document.ybin` de 256 Mio ne se fabrique pas dans un test).
fn open_with_limits<T: AsRef<[u8]>>(
    bytes: T,
    max_manifest: u64,
    max_document: u64,
) -> Result<Opened<T>, FormatError> {
    // Copie interrompue : en-tête de la première entrée (le manifeste) présent, répertoire central perdu.
    let head = bytes.as_ref();
    let ours = head.starts_with(b"PK\x03\x04")
        && head
            .get(30..)
            .is_some_and(|b| b.starts_with(MANIFEST.as_bytes()));
    let mut archive = ZipArchive::new(Cursor::new(bytes)).map_err(|_| {
        if ours {
            FormatError::Corrupt("fichier incomplet".into())
        } else {
            FormatError::NotRoomboard
        }
    })?;
    let raw = read_entry(&mut archive, MANIFEST, max_manifest)?.ok_or(FormatError::NotRoomboard)?;
    let manifest = check_manifest(&raw)?;
    let ybin = read_entry(&mut archive, DOCUMENT, max_document)?
        .ok_or_else(|| FormatError::Corrupt(format!("{DOCUMENT} absent")))?;
    Ok(Opened {
        archive,
        manifest,
        parts: Parts {
            manifest: raw,
            ybin,
        },
    })
}

/// Décode les deux moitiés : manifeste contrôlé, migration, décodage, accord du schéma (D24 : désaccord = `Corrupt`).
/// Un fragment est refusé (`WrongKind`).
pub fn load_parts(manifest: &[u8], ybin: &[u8]) -> Result<(Document, Manifest), FormatError> {
    load_resource_parts(manifest, ybin, KIND_DOCUMENT)
}

/// Suite de `load_parts` pour un manifeste déjà contrôlé : migration, décodage, accord du schéma.
fn decode_checked(manifest: Manifest, ybin: &[u8]) -> Result<(Document, Manifest), FormatError> {
    let (manifest, ybin) = migrate(manifest, ybin.to_vec())?;
    let doc = Document::from_update_v1(&ybin).map_err(|e| match e {
        DecodeError::Update(m) => FormatError::Corrupt(format!("état illisible : {m}")),
        DecodeError::Schema { found } => FormatError::Corrupt(format!(
            "schéma du document {found:?} différent du manifeste ({})",
            manifest.schema
        )),
    })?;
    if doc.schema() != Some(f64::from(manifest.schema)) {
        return Err(FormatError::Corrupt(
            "schéma du document différent du manifeste".into(),
        ));
    }
    Ok((doc, manifest))
}

/// Lit un `.roomboard` : `open` (manifeste contrôlé une fois), type document exigé, puis décodage.
pub fn load_with_manifest(bytes: &[u8]) -> Result<(Document, Manifest), FormatError> {
    load_resource(bytes, KIND_DOCUMENT)
}

/// Manifeste et `document.ybin` d'une ressource (Z6, C4) : `kind` = `KIND_FRAGMENT` ou `KIND_GRID`, `name`, `bounds`
/// des éléments de la page unique (aucune pour une grille sans élément) ; `created` = maintenant (une ressource n'a pas
/// d'historique d'enregistrement).
pub fn save_resource_parts(
    doc: &Document,
    meta: &SaveMeta,
    kind: &'static str,
    name: &str,
) -> Result<Parts, FormatError> {
    let label = match kind {
        KIND_FRAGMENT => "fragment",
        KIND_GRID => "grille",
        other => {
            return Err(FormatError::Corrupt(format!(
                "type de ressource inconnu : {other}"
            )))
        }
    };
    let pages = doc.page_ids();
    if pages.len() != 1 {
        return Err(FormatError::Corrupt(format!(
            "{label} de {} pages : une seule attendue",
            pages.len()
        )));
    }
    let schema = doc
        .schema()
        .ok_or_else(|| FormatError::Corrupt("meta.schema absent".into()))? as u32;
    let manifest = Manifest {
        format: FORMAT.into(),
        format_version: FORMAT_VERSION,
        schema,
        app_version: meta.app_version.clone(),
        created: meta.created.clone().unwrap_or_else(|| meta.now.clone()),
        modified: meta.now.clone(),
        kind: Some(kind.into()),
        name: Some(name.into()),
        // Une boîte non finie (transformation infinie, NaN) ne s'écrit pas : le JSON ne la relirait pas.
        bounds: doc
            .bounds(&doc.element_ids(&pages[0]))
            .filter(|b| [b.x0, b.y0, b.x1, b.y1].iter().all(|v| v.is_finite())),
    };
    let json =
        serde_json::to_vec_pretty(&manifest).map_err(|e| FormatError::Corrupt(e.to_string()))?;
    Ok(Parts {
        manifest: json,
        // OH15 (DA-1) : jamais les listes de noms ; le document entier les garde (`save_parts`).
        ybin: doc.encode_v1_without_name_lists(),
    })
}

/// Manifeste et `document.ybin` d'un fragment (Z6) : mêmes octets qu'avant C4.
pub fn save_fragment_parts(
    doc: &Document,
    meta: &SaveMeta,
    name: &str,
) -> Result<Parts, FormatError> {
    save_resource_parts(doc, meta, KIND_FRAGMENT, name)
}

/// Ressource complète sans asset (mêmes options de date fixe que `save`).
pub fn save_resource(
    doc: &Document,
    meta: &SaveMeta,
    kind: &'static str,
    name: &str,
) -> Result<Vec<u8>, FormatError> {
    let w = write_parts(
        Cursor::new(Vec::new()),
        &save_resource_parts(doc, meta, kind, name)?,
    )?;
    Ok(w.finish().map_err(zip_err)?.into_inner())
}

/// `.rbitem` complet sans asset.
pub fn save_fragment(doc: &Document, meta: &SaveMeta, name: &str) -> Result<Vec<u8>, FormatError> {
    save_resource(doc, meta, KIND_FRAGMENT, name)
}

/// Lit une ressource depuis ses deux moitiés ; un autre type est refusé (`WrongKind`).
pub fn load_resource_parts(
    manifest: &[u8],
    ybin: &[u8],
    kind: &'static str,
) -> Result<(Document, Manifest), FormatError> {
    let m = check_manifest(manifest)?;
    expect_kind(&m, kind)?;
    decode_checked(m, ybin)
}

/// Lit un fragment depuis ses deux moitiés ; un document est refusé (`WrongKind`).
pub fn load_fragment_parts(
    manifest: &[u8],
    ybin: &[u8],
) -> Result<(Document, Manifest), FormatError> {
    load_resource_parts(manifest, ybin, KIND_FRAGMENT)
}

/// Lit une ressource sans asset (repli quand le module des formats manque) ; un autre type est refusé (`WrongKind`).
pub fn load_resource(
    bytes: &[u8],
    kind: &'static str,
) -> Result<(Document, Manifest), FormatError> {
    let opened = open(bytes)?;
    expect_kind(&opened.manifest, kind)?;
    decode_checked(opened.manifest, &opened.parts.ybin)
}

/// Lit un `.rbitem` sans asset (repli quand le module des formats manque) ; un document est refusé (`WrongKind`).
pub fn load_fragment(bytes: &[u8]) -> Result<(Document, Manifest), FormatError> {
    load_resource(bytes, KIND_FRAGMENT)
}

/// Migration (D24) : appelée pour toute version ≤ la version connue. Rien à migrer en v1 ; une version < 1 n'a
/// jamais existé : `Corrupt`.
pub fn migrate(manifest: Manifest, ybin: Vec<u8>) -> Result<(Manifest, Vec<u8>), FormatError> {
    if manifest.format_version < 1 || manifest.schema < 1 {
        return Err(FormatError::Corrupt(format!(
            "version inconnue : format {}, schéma {}",
            manifest.format_version, manifest.schema
        )));
    }
    Ok((manifest, ybin))
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::element::Look;
    use yrs::{Doc, Map, ReadTxn, StateVector, Transact};

    fn meta() -> SaveMeta {
        SaveMeta {
            app_version: "0.1.0".into(),
            now: "2026-11-16T12:00:00Z".into(),
            created: None,
        }
    }

    fn zip_of(entries: &[(&str, &[u8])]) -> Vec<u8> {
        let mut w = ZipWriter::new(Cursor::new(Vec::new()));
        for (name, bytes) in entries {
            w.start_file(*name, entry_options(false)).expect("entrée");
            w.write_all(bytes).expect("écriture");
        }
        w.finish().expect("fin").into_inner()
    }

    fn manifest_json(format: &str, format_version: u32, schema: u32) -> Vec<u8> {
        serde_json::to_vec(&Manifest {
            format: format.into(),
            format_version,
            schema,
            app_version: "0.1.0".into(),
            created: "c".into(),
            modified: "m".into(),
            kind: None,
            name: None,
            bounds: None,
        })
        .expect("json")
    }

    fn manifest_with_kind(kind: &str) -> Vec<u8> {
        let mut m: serde_json::Value =
            serde_json::from_slice(&manifest_json("roomboard", 1, 1)).expect("json");
        m["kind"] = serde_json::Value::String(kind.into());
        serde_json::to_vec(&m).expect("json")
    }

    fn one_rect() -> Document {
        let mut d = Document::blank();
        let p = d.page_ids()[0].clone();
        d.apply(crate::commands::Command::AddShape {
            page: p,
            shape: crate::shape::ShapeKind::Rect,
            x0: 10.0,
            y0: 20.0,
            x1: 110.0,
            y1: 70.0,
            style: crate::element::StrokeStyle {
                color: "#000000".into(),
                width: 4.0,
            },
            fill: None,
            look: Look::default(),
            line: crate::linear::LineInit::default(),
        })
        .expect("forme");
        d
    }

    #[test]
    fn manifest_without_kind_is_document() {
        let ybin = Document::blank().encode_v1();
        assert!(load_parts(&manifest_json("roomboard", 1, 1), &ybin).is_ok());
        assert!(load_parts(&manifest_with_kind("document"), &ybin).is_ok());
    }

    /// Distingue le patron interdit « `kind: "document"` écrit dans tout manifeste » (G8) : un document garde les
    /// octets d'avant C3, sans `kind`, `name` ni `bounds`.
    #[test]
    fn document_manifest_has_no_kind_field() {
        let parts = save_parts(&with_strokes(), &meta()).expect("parts");
        let text = String::from_utf8(parts.manifest).expect("utf8");
        assert!(
            !text.contains("\"kind\"")
                && !text.contains("\"name\"")
                && !text.contains("\"bounds\""),
            "{text}"
        );
        let bytes = save(&Document::blank(), &meta()).expect("save");
        let o = open(&bytes).expect("open");
        assert_eq!(o.manifest.kind, None);
    }

    /// Distingue le patron interdit « fragment refusé dans `check_manifest` » : `roomboard-formats` lit tout conteneur
    /// par `open`, document ou fragment ; seul un `kind` inconnu y est refusé.
    #[test]
    fn fragment_manifest_opens_without_error() {
        let m = check_manifest(&manifest_with_kind(KIND_FRAGMENT)).expect("fragment connu");
        assert_eq!(m.kind.as_deref(), Some(KIND_FRAGMENT));
        let bytes = save_fragment(&one_rect(), &meta(), "Sélection").expect("fragment");
        let o = open(&bytes).expect("open d'un fragment");
        assert_eq!(o.manifest.kind.as_deref(), Some(KIND_FRAGMENT));
        assert!(check_manifest(&manifest_with_kind(KIND_DOCUMENT)).is_ok());
    }

    #[test]
    fn unknown_kind_is_refused() {
        let ybin = Document::blank().encode_v1();
        for k in ["pack", "autre"] {
            let e = load_parts(&manifest_with_kind(k), &ybin).err();
            assert_eq!(e, Some(FormatError::UnknownKind { found: k.into() }));
            assert_eq!(load_fragment_parts(&manifest_with_kind(k), &ybin).err(), e);
            assert_eq!(check_manifest(&manifest_with_kind(k)).err(), e);
            let z = zip_of(&[(MANIFEST, &manifest_with_kind(k)), (DOCUMENT, &ybin)]);
            assert_eq!(open(&z).err(), e);
            assert_eq!(load(&z).err(), e);
            assert_eq!(load_fragment(&z).err(), e);
        }
        assert_eq!(
            FormatError::UnknownKind {
                found: "autre".into()
            }
            .to_string(),
            "type de fichier RoomBoard inconnu (« autre ») : pris en charge dans une prochaine version"
        );
        // C4 (D3) : `grid` est connu ; lu comme document ou objet, c'est le mauvais type, pas un type inconnu.
        assert!(check_manifest(&manifest_with_kind(KIND_GRID)).is_ok());
        assert_eq!(
            load_parts(&manifest_with_kind(KIND_GRID), &ybin).err(),
            Some(FormatError::WrongKind {
                expected: KIND_DOCUMENT,
                found: KIND_GRID
            })
        );
    }

    #[test]
    fn fragment_is_not_a_document() {
        let bytes = save_fragment(&one_rect(), &meta(), "Sélection").expect("fragment");
        assert_eq!(
            load(&bytes).err(),
            Some(FormatError::WrongKind {
                expected: KIND_DOCUMENT,
                found: KIND_FRAGMENT
            })
        );
        let parts = save_fragment_parts(&one_rect(), &meta(), "Sélection").expect("parts");
        assert_eq!(
            load_parts(&parts.manifest, &parts.ybin).err(),
            Some(FormatError::WrongKind {
                expected: KIND_DOCUMENT,
                found: KIND_FRAGMENT
            })
        );
        assert_eq!(
            FormatError::WrongKind {
                expected: KIND_DOCUMENT,
                found: KIND_FRAGMENT
            }
            .to_string(),
            "ce fichier est un élément RoomBoard (.rbitem) : déposez-le ou importez-le sur une page"
        );
    }

    #[test]
    fn document_is_not_a_fragment() {
        let bytes = save(&Document::blank(), &meta()).expect("save");
        assert_eq!(
            load_fragment(&bytes).err(),
            Some(FormatError::WrongKind {
                expected: KIND_FRAGMENT,
                found: KIND_DOCUMENT
            })
        );
        let parts = save_parts(&Document::blank(), &meta()).expect("parts");
        assert_eq!(
            load_fragment_parts(&parts.manifest, &parts.ybin).err(),
            Some(FormatError::WrongKind {
                expected: KIND_FRAGMENT,
                found: KIND_DOCUMENT
            })
        );
        assert_eq!(
            FormatError::WrongKind {
                expected: KIND_FRAGMENT,
                found: KIND_DOCUMENT
            }
            .to_string(),
            "ce fichier est un tableau RoomBoard (.roomboard), pas un élément : ouvrez-le ou insérez ses pages"
        );
    }

    #[test]
    fn fragment_round_trip_keeps_name_bounds_and_elements() {
        let d = one_rect();
        let bytes = save_fragment(&d, &meta(), "Sélection").expect("fragment");
        let (f, m) = load_fragment(&bytes).expect("lecture");
        assert_eq!(m.kind.as_deref(), Some(KIND_FRAGMENT));
        assert_eq!(m.name.as_deref(), Some("Sélection"));
        let ids = d.element_ids(&d.page_ids()[0]);
        assert_eq!(m.bounds, d.bounds(&ids));
        assert!(m.bounds.is_some());
        assert_eq!(f.element_ids(&f.page_ids()[0]), ids);
        let parts = save_fragment_parts(&d, &meta(), "Sélection").expect("parts");
        assert!(load_fragment_parts(&parts.manifest, &parts.ybin).is_ok());
    }

    #[test]
    fn fragment_with_infinite_transform_writes_no_bounds_and_reads_back() {
        let d = one_rect();
        let id = d.element_ids(&d.page_ids()[0])[0].clone();
        {
            let mut txn = d.transact_local();
            let f = d.find_element(&txn, &id).expect("élément");
            f.element.insert(
                &mut txn,
                "transform",
                crate::element::transform_to_any(&[f64::INFINITY, 0.0, 0.0, 1.0, 0.0, 0.0]),
            );
        }
        let bytes = save_fragment(&d, &meta(), "Sélection").expect("fragment");
        let (_, m) = load_fragment(&bytes).expect("relecture");
        assert_eq!(m.bounds, None);
    }

    #[test]
    fn unknown_kind_found_is_truncated_on_a_char_boundary() {
        let ybin = Document::blank().encode_v1();
        let long = "é".repeat(500);
        match load_parts(&manifest_with_kind(&long), &ybin).err() {
            Some(FormatError::UnknownKind { found }) => {
                assert_eq!(found.chars().count(), 64);
                assert!(long.starts_with(&found));
            }
            other => panic!("attendu UnknownKind, obtenu {other:?}"),
        }
    }

    #[test]
    fn fragment_save_is_deterministic() {
        let d = one_rect();
        assert_eq!(
            save_fragment(&d, &meta(), "x").expect("1"),
            save_fragment(&d, &meta(), "x").expect("2")
        );
    }

    #[test]
    fn fragment_parts_need_one_page() {
        let mut d = Document::blank();
        d.add_page();
        assert!(matches!(
            save_fragment_parts(&d, &meta(), "x"),
            Err(FormatError::Corrupt(_))
        ));
    }

    #[test]
    fn save_then_load_keeps_pages() {
        let mut d = Document::blank();
        d.add_page();
        let e = load(&save(&d, &meta()).expect("save")).expect("load");
        assert_eq!(e.page_ids(), d.page_ids());
    }

    #[test]
    fn manifest_fields_are_written() {
        let (_, m) =
            load_with_manifest(&save(&Document::blank(), &meta()).expect("save")).expect("load");
        assert_eq!(m.format, "roomboard");
        assert_eq!((m.format_version, m.schema), (1, 1));
        assert_eq!(m.app_version, "0.1.0");
        assert_eq!(
            (m.created.as_str(), m.modified.as_str()),
            ("2026-11-16T12:00:00Z", "2026-11-16T12:00:00Z")
        );
    }

    #[test]
    fn created_is_kept_when_given() {
        let m = SaveMeta {
            created: Some("2026-01-01T00:00:00Z".into()),
            ..meta()
        };
        let (_, man) =
            load_with_manifest(&save(&Document::blank(), &m).expect("save")).expect("load");
        assert_eq!(man.created, "2026-01-01T00:00:00Z");
        assert_eq!(man.modified, "2026-11-16T12:00:00Z");
    }

    #[test]
    fn manifest_json_is_camel_case() {
        let bytes = save(&Document::blank(), &meta()).expect("save");
        let mut a = ZipArchive::new(Cursor::new(bytes.as_slice())).expect("zip");
        let mut s = String::new();
        a.by_name(MANIFEST)
            .expect("manifeste")
            .read_to_string(&mut s)
            .expect("lecture");
        assert!(
            s.contains("\"formatVersion\"") && s.contains("\"appVersion\""),
            "{s}"
        );
    }

    #[test]
    fn loaded_document_cannot_undo() {
        let mut d = Document::blank();
        d.add_page();
        let e = load(&save(&d, &meta()).expect("save")).expect("load");
        assert!(!e.can_undo());
    }

    #[test]
    fn garbage_is_not_roomboard() {
        assert_eq!(load(b"pas un zip").err(), Some(FormatError::NotRoomboard));
    }

    #[test]
    fn zip_without_manifest_is_not_roomboard() {
        assert_eq!(
            load(&zip_of(&[("autre.txt", b"x")])).err(),
            Some(FormatError::NotRoomboard)
        );
    }

    #[test]
    fn other_format_name_is_not_roomboard() {
        let z = zip_of(&[(MANIFEST, &manifest_json("flipx", 1, 1)), (DOCUMENT, b"")]);
        assert_eq!(load(&z).err(), Some(FormatError::NotRoomboard));
    }

    #[test]
    fn newer_format_version_is_refused() {
        let z = zip_of(&[
            (MANIFEST, &manifest_json("roomboard", 2, 1)),
            (DOCUMENT, b""),
        ]);
        let err = load(&z).err().expect("refus");
        assert_eq!(
            err,
            FormatError::NewerVersion {
                found: 2,
                supported: 1
            }
        );
        assert!(err.to_string().contains("plus récente"));
    }

    #[test]
    fn newer_schema_is_refused() {
        let z = zip_of(&[
            (MANIFEST, &manifest_json("roomboard", 1, 7)),
            (DOCUMENT, b""),
        ]);
        assert_eq!(
            load(&z).err(),
            Some(FormatError::NewerVersion {
                found: 7,
                supported: 1
            })
        );
    }

    #[test]
    fn format_version_zero_is_corrupt() {
        let z = zip_of(&[
            (MANIFEST, &manifest_json("roomboard", 0, 1)),
            (DOCUMENT, &Document::blank().encode_v1()),
        ]);
        assert!(matches!(load(&z).err(), Some(FormatError::Corrupt(_))));
    }

    #[test]
    fn missing_document_is_corrupt() {
        let z = zip_of(&[(MANIFEST, &manifest_json("roomboard", 1, 1))]);
        assert!(matches!(load(&z).err(), Some(FormatError::Corrupt(_))));
    }

    #[test]
    fn corrupt_ybin_is_corrupt() {
        let z = zip_of(&[
            (MANIFEST, &manifest_json("roomboard", 1, 1)),
            (DOCUMENT, &[0xff, 0x01, 0x02]),
        ]);
        assert!(matches!(load(&z).err(), Some(FormatError::Corrupt(_))));
    }

    #[test]
    fn schema_mismatch_is_corrupt() {
        let doc = Doc::new();
        let m = doc.get_or_insert_map("meta");
        m.insert(&mut doc.transact_mut(), "schema", 2.0);
        let ybin = doc
            .transact()
            .encode_state_as_update_v1(&StateVector::default());
        let z = zip_of(&[
            (MANIFEST, &manifest_json("roomboard", 1, 1)),
            (DOCUMENT, &ybin),
        ]);
        assert!(matches!(load(&z).err(), Some(FormatError::Corrupt(_))));
    }

    fn with_strokes() -> Document {
        use crate::commands::Command;
        use crate::element::StrokeStyle;
        let mut d = Document::blank();
        let p = d.page_ids()[0].clone();
        for (k, w) in [2.0_f32, 4.0, 6.5].into_iter().enumerate() {
            let pts: Vec<f32> = (0..20)
                .flat_map(|i| [i as f32 * 5.0, 10.0 + k as f32 * 30.0, 0.5])
                .collect();
            d.apply(Command::CommitStroke {
                page: p.clone(),
                points: pts,
                style: StrokeStyle {
                    color: format!("#00{k}"),
                    width: w,
                },
                look: Look::default(),
                cell: None,
            })
            .expect("trait");
        }
        d
    }

    #[test]
    fn save_is_deterministic() {
        let d = Document::blank();
        assert_eq!(save(&d, &meta()).expect("1"), save(&d, &meta()).expect("2"));
        let d = with_strokes();
        assert_eq!(save(&d, &meta()).expect("1"), save(&d, &meta()).expect("2"));
    }

    /// Garde D25 : chaque rechargement reconstruit les valeurs yrs ; un `Any::Map` (HashMap std, graine aléatoire)
    /// s'y réencoderait dans un autre ordre. Trente rechargements d'un document à traits donnent les mêmes octets.
    #[test]
    fn reload_with_strokes_keeps_bytes() {
        let d = with_strokes();
        let ybin = d.encode_v1();
        let file = save(&d, &meta()).expect("save");
        for i in 0..30 {
            let reloaded = load(&file).expect("load");
            assert!(
                reloaded.encode_v1() == ybin,
                "ybin différent au rechargement {i}"
            );
            assert!(
                save(&reloaded, &meta()).expect("resave") == file,
                "fichier différent au rechargement {i}"
            );
        }
    }

    /// Garde D25 : deux enregistrements dans la même fenêtre DOS de 2 s donnent les mêmes octets même avec une
    /// horloge ; seule la date relue de chaque entrée prouve qu'aucune heure courante n'entre dans le fichier.
    #[test]
    fn zip_entries_have_fixed_date() {
        let mut d = Document::blank();
        d.add_page();
        let bytes = save(&d, &meta()).expect("save");
        let mut a = ZipArchive::new(Cursor::new(bytes.as_slice())).expect("zip");
        assert_eq!(a.len(), 2, "manifest.json et document.ybin seulement");
        for i in 0..a.len() {
            let f = a.by_index(i).expect("entrée");
            let date = f.last_modified();
            assert!(
                date == Some(DateTime::default()),
                "{} daté {}, attendu 1980-01-01 00:00:00",
                f.name().map(|n| n.to_string()).unwrap_or_default(),
                date.map(|x| x.to_string())
                    .unwrap_or_else(|| "sans date".into())
            );
        }
    }

    #[test]
    fn save_is_write_parts_of_save_parts() {
        let d = with_strokes();
        let parts = save_parts(&d, &meta()).expect("parts");
        let via = write_parts(Cursor::new(Vec::new()), &parts)
            .expect("écrivain")
            .finish()
            .expect("fin")
            .into_inner();
        assert!(via == save(&d, &meta()).expect("save"));
    }

    #[test]
    fn load_parts_reads_save_parts() {
        let d = with_strokes();
        let parts = save_parts(&d, &meta()).expect("parts");
        let (e, m) = load_parts(&parts.manifest, &parts.ybin).expect("load_parts");
        assert_eq!(e.page_ids(), d.page_ids());
        assert!(e.encode_v1() == d.encode_v1());
        assert_eq!((m.format_version, m.schema), (1, 1));
    }

    #[test]
    fn open_gives_checked_manifest_and_both_parts() {
        let d = with_strokes();
        let file = save(&d, &meta()).expect("save");
        let o = open(&file).expect("open");
        assert_eq!(o.parts, save_parts(&d, &meta()).expect("parts"));
        assert_eq!(o.manifest.format, FORMAT);
        assert_eq!(o.archive.len(), 2);
    }

    /// Arbitrage I1 : le manifeste est contrôlé avant de chercher `document.ybin` ; jamais `Corrupt` ici.
    #[test]
    fn newer_format_version_without_document_is_newer() {
        let z = zip_of(&[(MANIFEST, &manifest_json("roomboard", 2, 1))]);
        let newer = Some(FormatError::NewerVersion {
            found: 2,
            supported: 1,
        });
        assert_eq!(load(&z).err(), newer);
        assert_eq!(open(&z).err(), newer);
    }

    #[test]
    fn load_parts_checks_manifest_first() {
        assert_eq!(
            load_parts(&manifest_json("roomboard", 2, 1), b"").err(),
            Some(FormatError::NewerVersion {
                found: 2,
                supported: 1
            })
        );
        assert_eq!(
            load_parts(&manifest_json("flipx", 1, 1), b"").err(),
            Some(FormatError::NotRoomboard)
        );
        assert!(matches!(
            load_parts(b"{", b"").err(),
            Some(FormatError::Corrupt(_))
        ));
        assert!(matches!(
            load_parts(&manifest_json("roomboard", 1, 1), &[0xff, 0x01]).err(),
            Some(FormatError::Corrupt(_))
        ));
    }

    #[test]
    fn entry_options_sets_method_and_fixed_date() {
        let mut w = ZipWriter::new(Cursor::new(Vec::new()));
        w.start_file("a.png", entry_options(true)).expect("a");
        w.write_all(&[7u8; 300]).expect("écriture a");
        w.start_file("b.svg", entry_options(false)).expect("b");
        w.write_all(&[7u8; 300]).expect("écriture b");
        let bytes = w.finish().expect("fin").into_inner();
        let mut a = ZipArchive::new(Cursor::new(bytes.as_slice())).expect("zip");
        for (name, method) in [
            ("a.png", CompressionMethod::Stored),
            ("b.svg", CompressionMethod::Deflated),
        ] {
            let f = a.by_name(name).expect("entrée");
            assert_eq!(f.compression(), method, "{name}");
            assert!(f.last_modified() == Some(DateTime::default()), "{name}");
        }
    }

    #[test]
    fn read_bounded_keeps_up_to_max() {
        assert_eq!(read_bounded(&[1u8, 2, 3][..], 3), Ok(vec![1, 2, 3]));
        assert_eq!(
            read_bounded(&[1u8, 2, 3, 4][..], 3),
            Err(BoundedReadError::TooLarge)
        );
        assert_eq!(read_bounded(&[0u8; 0][..], 0), Ok(vec![]));
    }

    #[test]
    fn oversized_manifest_is_corrupt() {
        let mut big = manifest_json(FORMAT, FORMAT_VERSION, SCHEMA);
        big.resize(MAX_MANIFEST_BYTES as usize + 1, b' ');
        let file = zip_of(&[(MANIFEST, &big[..]), (DOCUMENT, &[0u8; 0][..])]);
        assert_eq!(
            open(&file).err(),
            Some(FormatError::Corrupt(format!(
                "{MANIFEST} trop gros : plus de {MAX_MANIFEST_BYTES} octets"
            )))
        );
    }

    #[test]
    fn oversized_document_is_corrupt() {
        let m = manifest_json(FORMAT, FORMAT_VERSION, SCHEMA);
        let file = zip_of(&[(MANIFEST, &m[..]), (DOCUMENT, &[0u8; 11][..])]);
        assert_eq!(
            open_with_limits(&file, MAX_MANIFEST_BYTES, 10).err(),
            Some(FormatError::Corrupt(format!(
                "{DOCUMENT} trop gros : plus de 10 octets"
            )))
        );
        assert!(open_with_limits(&file, MAX_MANIFEST_BYTES, 11).is_ok());
    }

    #[test]
    fn limits_are_one_and_256_mib() {
        assert_eq!(MAX_MANIFEST_BYTES, 1_048_576);
        assert_eq!(MAX_DOCUMENT_BYTES, 268_435_456);
    }

    fn has(hay: &[u8], needle: &[u8]) -> bool {
        hay.windows(needle.len()).any(|w| w == needle)
    }

    /// `doc` avec une liste de noms « Alice » (OH15).
    fn with_names(mut d: Document) -> Document {
        d.cmd_set_name_lists(&[crate::name_lists::NameListInput {
            id: "l1".into(),
            title: "Classe".into(),
            names: vec!["Alice".into()],
        }])
        .expect("listes");
        d
    }

    /// OH15 (DA-1) : distingue « `meta.nameLists` effacée d'une copie » (la clé reste en pierre tombale) et « octets du
    /// ZIP fouillés » (entrée deflate, rien n'y est lisible) : on fouille le `document.ybin` en clair, témoin `save_parts`.
    #[test]
    fn resources_never_carry_name_lists() {
        let key = crate::name_lists::NAME_LISTS_KEY.as_bytes();
        let frag = with_names(one_rect());
        let grid = with_names(Document::blank());
        let doc = save_parts(&frag, &meta()).expect("document");
        assert!(
            has(&doc.ybin, key) && has(&doc.ybin, b"Alice"),
            "témoin : le document garde ses listes"
        );
        let frag_file = save_fragment(&frag, &meta(), "Sélection").expect("fragment");
        let grid_file = save_resource(&grid, &meta(), KIND_GRID, "Grille").expect("grille");
        let all = [
            save_fragment_parts(&frag, &meta(), "Sélection").expect("fragment"),
            open(&frag_file).expect("open").parts,
            save_resource_parts(&grid, &meta(), KIND_GRID, "Grille").expect("grille"),
            open(&grid_file).expect("open").parts,
        ];
        for (i, p) in all.iter().enumerate() {
            for needle in [key, b"Alice".as_slice()] {
                assert!(
                    !has(&p.ybin, needle) && !has(&p.manifest, needle),
                    "ressource {i} : listes écrites"
                );
            }
        }
        assert_eq!(frag.name_lists().len(), 1, "source intacte");
        let bytes = save_fragment(&frag, &meta(), "x").expect("fragment");
        assert!(
            bytes == save_fragment(&frag, &meta(), "x").expect("fragment"),
            "octets stables"
        );
        let (back, _) = load_fragment(&bytes).expect("relu");
        let page = |d: &Document| d.element_ids(&d.page_ids()[0]);
        assert_eq!(page(&back), page(&frag), "éléments gardés");
        assert!(back.name_lists().is_empty());
        let bytes = save_resource(&grid, &meta(), KIND_GRID, "g").expect("grille");
        let (g, _) = load_resource(&bytes, KIND_GRID).expect("relue");
        assert_eq!(g.page_ids().len(), 1);
        // Annuler et vider : la clé n'est plus vivante, mais l'état encodé garde l'élément supprimé et ses noms.
        let set = |d: &mut Document, names: Vec<String>| {
            let lists = if names.is_empty() {
                vec![]
            } else {
                vec![crate::name_lists::NameListInput {
                    id: "l1".into(),
                    title: "Classe".into(),
                    names,
                }]
            };
            d.apply(crate::commands::Command::SetNameLists { lists })
                .expect("listes");
        };
        let mut undone = Document::blank();
        set(&mut undone, vec!["Alice".into()]);
        assert!(undone.undo(), "annuler");
        let mut emptied = Document::blank();
        set(&mut emptied, vec!["Alice".into()]);
        set(&mut emptied, vec![]);
        for (label, d) in [("annuler", &undone), ("vider", &emptied)] {
            assert!(d.name_lists().is_empty(), "{label} : aucune liste vue");
            assert!(
                has(&d.encode_v1(), b"Alice"),
                "{label} : témoin, l'état complet garde les noms supprimés"
            );
            let parts = [
                save_fragment_parts(d, &meta(), "Sélection").expect("fragment"),
                save_resource_parts(d, &meta(), KIND_GRID, "Grille").expect("grille"),
            ];
            for (i, p) in parts.iter().enumerate() {
                for needle in [key, b"Alice".as_slice()] {
                    assert!(
                        !has(&p.ybin, needle) && !has(&p.manifest, needle),
                        "{label}, ressource {i} : listes écrites"
                    );
                }
            }
        }
    }

    /// Sans liste, une ressource garde ses octets (D25) : `document.ybin` = état complet.
    #[test]
    fn resource_without_name_lists_keeps_its_bytes() {
        let d = one_rect();
        let p = save_fragment_parts(&d, &meta(), "x").expect("fragment");
        assert!(p.ybin == d.encode_v1());
        let b = Document::blank();
        let g = save_resource_parts(&b, &meta(), KIND_GRID, "g").expect("grille");
        assert!(g.ybin == b.encode_v1());
    }

    /// R4-5 (OR90) : un document abîmé est dit endommagé, ni « absent » ni « pas un document ».
    #[test]
    fn damaged_file_is_reported_as_damaged() {
        let bytes = save(&with_strokes(), &meta()).expect("save");
        let cut = load(&bytes[..bytes.len() / 2]).err();
        assert!(
            matches!(cut, Some(FormatError::Corrupt(_))),
            "coupé : {cut:?}"
        );
        // Dernier octet des données de `document.ybin` faussé : CRC faux.
        let mut z = zip::ZipArchive::new(Cursor::new(&bytes[..])).expect("zip");
        let e = z.by_name(DOCUMENT).expect("entrée");
        let at = (e.data_start().expect("début") + e.compressed_size() - 1) as usize;
        drop(e);
        let mut broken = bytes.clone();
        broken[at] ^= 0xff;
        let got = load(&broken).err();
        assert!(
            matches!(&got, Some(FormatError::Corrupt(m)) if m.contains("illisible")),
            "CRC : {got:?}"
        );
    }

    /// R4-6 (OR90) : ce qui ne se rouvrirait pas n'est pas écrit.
    #[test]
    fn save_refuses_a_document_too_big_to_reopen() {
        let d = with_strokes();
        let len = save_parts(&d, &meta()).expect("parts").ybin.len() as u64;
        assert!(save_parts_with_limit(&d, &meta(), len).is_ok());
        let got = save_parts_with_limit(&d, &meta(), len - 1).err();
        assert!(
            matches!(got, Some(FormatError::TooLarge { .. })),
            "enregistré : {got:?}"
        );
    }
}
