//! Largeurs de colonnes d'une feuille `.xlsx` (OG92), que `calamine` ne lit pas : chemin de la feuille par
//! `_rels/.rels`, `workbook.xml` et ses relations, puis `<sheetFormatPr>` et `<cols>` du XML de la feuille, lu en flux
//! jusqu'à `<sheetData>` (la suite n'est jamais décompressée). Largeurs rendues en pixels d'Excel à 96 ppp
//! (`trunc(largeur × 7 + 0,5)`, la largeur du fichier comptant déjà la marge). Toute lecture ratée : aucune largeur,
//! le classeur s'importe aux colonnes par défaut (jamais un refus).
use std::io::{BufReader, Cursor, Read};

use quick_xml::events::{BytesStart, Event};
use quick_xml::{Reader, XmlVersion};
use roomboard_core::format::zip::ZipArchive;

/// Largeur par défaut d'une colonne d'Excel (8,43 caractères) en pixels.
pub const DEFAULT_COL_PX: f64 = 64.0;
/// Taille gardée d'une partie lue en entier (`_rels/.rels`, `workbook.xml`, ses relations).
const MAX_SMALL_PART: u64 = 4 * 1024 * 1024;

/// Colonnes d'une feuille : plages `[min, max]` (rangs depuis 0) et leur largeur en pixels, largeur par défaut.
#[derive(Debug, Clone, PartialEq)]
pub struct ColWidths {
    pub ranges: Vec<(u32, u32, f64)>,
    pub default_px: f64,
}

impl ColWidths {
    /// Largeur en pixels de la colonne `c` (rang depuis 0).
    pub fn px(&self, c: u32) -> f64 {
        self.ranges
            .iter()
            .find(|(lo, hi, _)| (*lo..=*hi).contains(&c))
            .map_or(self.default_px, |r| r.2)
    }
}

fn px_of(width: f64) -> Option<f64> {
    (width.is_finite() && width >= 0.0).then(|| (width * 7.0 + 0.5).trunc())
}

fn attr(e: &BytesStart<'_>, name: &str) -> Option<String> {
    let mut attrs = e.attributes();
    attrs.with_checks(false);
    attrs.flatten().find_map(|a| {
        (a.key.local_name().as_ref() == name)
            .then(|| a.normalized_value(XmlVersion::Explicit1_0).ok())
            .flatten()
            .map(|v| v.into_owned())
    })
}

fn read_small<R: Read + std::io::Seek>(zip: &mut ZipArchive<R>, path: &str) -> Option<String> {
    let mut f = zip.by_name(path).ok()?;
    if f.size() > MAX_SMALL_PART {
        return None;
    }
    let mut s = String::new();
    f.read_to_string(&mut s).ok()?;
    Some(s)
}

/// Éléments `name` d'un petit XML : chaque fois, la fonction reçoit l'élément ouvert.
fn each_element(xml: &str, name: &str, mut f: impl FnMut(&BytesStart<'_>)) {
    let mut reader = Reader::from_str(xml);
    loop {
        match reader.read_event() {
            Ok(Event::Start(e) | Event::Empty(e)) if e.local_name().as_ref() == name => f(&e),
            Ok(Event::Eof) | Err(_) => return,
            _ => {}
        }
    }
}

/// `base` (dossier, `/` final ou vide) joint à `target` ; `/` en tête : depuis la racine ; `..` remonte.
fn join(base: &str, target: &str) -> String {
    let mut parts: Vec<&str> = if target.starts_with('/') {
        Vec::new()
    } else {
        base.split('/').filter(|p| !p.is_empty()).collect()
    };
    for p in target.split('/') {
        match p {
            "" | "." => {}
            ".." => {
                parts.pop();
            }
            p => parts.push(p),
        }
    }
    parts.join("/")
}

fn dir_of(path: &str) -> &str {
    path.rfind('/').map_or("", |i| &path[..=i])
}

/// Cible de la relation `id` (ou du type qui finit par `kind` si `id` est vide) dans un fichier de relations.
fn rel_target(rels: &str, id: &str, kind: &str) -> Option<String> {
    let mut out = None;
    each_element(rels, "Relationship", |e| {
        let hit = if id.is_empty() {
            attr(e, "Type").is_some_and(|t| t.ends_with(kind))
        } else {
            attr(e, "Id").as_deref() == Some(id)
        };
        if hit && out.is_none() {
            out = attr(e, "Target");
        }
    });
    out
}

/// Chemin dans l'archive de la feuille nommée `sheet`.
fn sheet_path<R: Read + std::io::Seek>(zip: &mut ZipArchive<R>, sheet: &str) -> Option<String> {
    let book = read_small(zip, "_rels/.rels")
        .and_then(|r| rel_target(&r, "", "/officeDocument"))
        .map_or_else(|| "xl/workbook.xml".to_string(), |t| join("", &t));
    let dir = dir_of(&book).to_string();
    let rels_path = format!("{dir}_rels/{}.rels", &book[dir.len()..]);
    let workbook = read_small(zip, &book)?;
    let mut rid = None;
    each_element(&workbook, "sheet", |e| {
        if rid.is_none() && attr(e, "name").as_deref() == Some(sheet) {
            rid = attr(e, "id");
        }
    });
    let rels = read_small(zip, &rels_path)?;
    rel_target(&rels, &rid?, "").map(|t| join(&dir, &t))
}

/// Largeurs de la feuille `sheet` ; `None` si la feuille, son XML ou ses colonnes ne se lisent pas.
pub fn read_col_widths(bytes: &[u8], sheet: &str) -> Option<ColWidths> {
    let mut zip = ZipArchive::new(Cursor::new(bytes)).ok()?;
    let path = sheet_path(&mut zip, sheet)?;
    let part = zip.by_name(&path).ok()?;
    let mut reader = Reader::from_reader(BufReader::new(part));
    let mut buf = Vec::new();
    let mut out = ColWidths {
        ranges: Vec::new(),
        default_px: DEFAULT_COL_PX,
    };
    loop {
        buf.clear();
        match reader.read_event_into(&mut buf) {
            Ok(Event::Start(e) | Event::Empty(e)) => match e.local_name().as_ref() {
                "sheetFormatPr" => {
                    if let Some(px) = attr(&e, "defaultColWidth")
                        .and_then(|w| w.parse::<f64>().ok())
                        .and_then(px_of)
                    {
                        out.default_px = px;
                    }
                }
                "col" => {
                    let n = |k: &str| attr(&e, k).and_then(|v| v.parse::<u32>().ok());
                    let w = attr(&e, "width").and_then(|w| w.parse::<f64>().ok());
                    if let (Some(lo), Some(hi), Some(px)) = (n("min"), n("max"), w.and_then(px_of))
                    {
                        if lo >= 1 && hi >= lo {
                            out.ranges.push((lo - 1, hi - 1, px));
                        }
                    }
                }
                "sheetData" => break,
                _ => {}
            },
            Ok(Event::Eof) => break,
            Err(_) => return None,
            _ => {}
        }
    }
    Some(out)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn join_resolves_relative_absolute_and_parent_paths() {
        assert_eq!(
            join("xl/", "worksheets/sheet1.xml"),
            "xl/worksheets/sheet1.xml"
        );
        assert_eq!(join("xl/", "/xl/worksheets/s.xml"), "xl/worksheets/s.xml");
        assert_eq!(
            join("xl/sub/", "../worksheets/s.xml"),
            "xl/worksheets/s.xml"
        );
        assert_eq!(join("", "xl/workbook.xml"), "xl/workbook.xml");
    }

    #[test]
    fn excel_widths_become_pixels() {
        assert_eq!(px_of(9.140625), Some(64.0));
        assert_eq!(px_of(20.0), Some(140.0));
        assert_eq!(px_of(f64::NAN), None);
        let w = ColWidths {
            ranges: vec![(0, 0, 140.0), (2, 4, 30.0)],
            default_px: 64.0,
        };
        assert_eq!(
            [w.px(0), w.px(1), w.px(3), w.px(9)],
            [140.0, 64.0, 30.0, 64.0]
        );
    }

    #[test]
    fn garbage_has_no_widths() {
        assert_eq!(read_col_widths(b"pas un zip", "F"), None);
    }
}
