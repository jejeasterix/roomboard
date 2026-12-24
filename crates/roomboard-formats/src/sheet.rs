//! Classeur en tableaux (U35, F22 à F24, C10b, DAB4, OG92) : `calamine` (MIT). `.xlsx` / `.xlsm` lus en flux avec
//! leurs styles (fond plein, gras, italique, souligné, couleur du texte, alignement), fusions et largeurs de colonnes
//! (`sheet_cols`) ; `.xls` et `.ods` en valeurs (fusions du `.xls` gardées). Valeurs des formules : celles en cache,
//! RoomBoard ne calcule pas. Garde contre une bombe ZIP : toute entrée de l'archive refusée au-delà de 64 Mio
//! décompressés déclarés, et leur somme au-delà de 256 Mio (PC3). Chaque feuille de calcul visible et non vide, dans
//! l'ordre, 20 au plus (`MAX_SHEETS`) ; par feuille, 64 lignes gardées à partir de la première non vide, 64 colonnes à
//! partir de la première non vide parmi elles, la suite comptée pour le message (F22) ; rectangle utilisé ; fusions
//! gardées si entièrement dedans ; valeurs calculées en texte français (F24) ; textes coupés à 2 000 caractères. Servie
//! dans un Worker jetable par `roomboard-formats-wasm` (un `panic` n'atteint pas l'instance qui enregistre, DAB4).
use std::io::Cursor;

use calamine::{DataRef, Dimensions, ExcelDateTime, Reader, SheetVisible, Xlsx};
use roomboard_core::format::zip;
use roomboard_core::table::MAX_TABLE_LINES;

/// Taille décompressée déclarée au-delà de laquelle une partie lue en entier est refusée (F22).
pub const MAX_PART_BYTES: u64 = 64 * 1024 * 1024;
/// Caractères gardés d'une cellule (F22, HB-13), suivis de « … ».
pub const MAX_CELL_CHARS: usize = 2000;
pub const EMPTY_SHEET: &str = "le classeur est vide";
pub const TOO_BIG: &str = "classeur trop gros pour un import en valeurs";

/// Feuille lue : `rows × cols` textes en rangées bout à bout ; `merges` = `[rang de ligne, rang de colonne, lignes,
/// colonnes]` ; `source_rows × source_cols` = lignes et colonnes non vides comptées sur toute la feuille (F22).
/// OG92 : `name` = nom de la feuille ; `first_col` = colonne du fichier de la première gardée ; `widths` = largeur de
/// chaque colonne gardée en pixels d'Excel (vide : non lue) ; `looks` = styles des cases, par rang croissant.
#[derive(Debug, Clone, PartialEq)]
pub struct Sheet {
    pub name: String,
    pub rows: u32,
    pub cols: u32,
    pub cells: Vec<String>,
    pub merges: Vec<[u32; 4]>,
    pub source_rows: u32,
    pub source_cols: u32,
    pub cut_cells: bool,
    pub first_col: u32,
    pub widths: Vec<f64>,
    pub looks: Vec<CellLook>,
}

#[derive(Debug, Clone, PartialEq)]
pub enum SheetError {
    TooBig,
    Empty,
    Unreadable(String),
}

impl std::fmt::Display for SheetError {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        match self {
            SheetError::TooBig => f.write_str(TOO_BIG),
            SheetError::Empty => f.write_str(EMPTY_SHEET),
            SheetError::Unreadable(m) => write!(f, "classeur illisible : {m}"),
        }
    }
}

impl std::error::Error for SheetError {}

fn unreadable(e: impl std::fmt::Display) -> SheetError {
    SheetError::Unreadable(e.to_string())
}

/// Somme des tailles décompressées déclarées par toutes les entrées de l'archive (PC3) : quatre parties pleines.
pub const MAX_TOTAL_BYTES: u64 = 4 * MAX_PART_BYTES;

/// Garde F22 (PC3) : chaque entrée de l'archive déclare au plus 64 Mio décompressés, et toutes ensemble au plus
/// 256 Mio, **quel que soit son nom** : `calamine` suit `_rels/.rels` (`xlsx/mod.rs:296-340`), les parties lues en
/// entier peuvent donc être hors de `xl/`. Lu sur le répertoire central, sans rien décompresser.
fn guard(bytes: &[u8]) -> Result<(), SheetError> {
    guard_within(bytes, MAX_PART_BYTES, MAX_TOTAL_BYTES)
}

fn guard_within(bytes: &[u8], part_max: u64, total_max: u64) -> Result<(), SheetError> {
    let mut zip = zip::ZipArchive::new(Cursor::new(bytes)).map_err(unreadable)?;
    let mut total: u64 = 0;
    for i in 0..zip.len() {
        let size = zip.by_index_raw(i).map_err(unreadable)?.size();
        total = total.saturating_add(size);
        if size > part_max || total > total_max {
            return Err(SheetError::TooBig);
        }
    }
    Ok(())
}

/// Nombre en texte (F24) : 15 chiffres significatifs au plus, zéros de fin retirés, virgule décimale, sans séparateur ;
/// sous 1e-9 en valeur absolue, notation scientifique, mêmes 15 chiffres (R6-7).
pub fn number_text(v: f64) -> String {
    if v == 0.0 {
        return "0".to_string();
    }
    if !v.is_finite() {
        return v.to_string();
    }
    // R6-7 : un résidu de calcul (5,55E-17) s'écrirait sur plus de 30 caractères.
    if v.abs() < 1e-9 {
        let sci = format!("{v:.14e}");
        let (mantissa, e) = sci.split_once('e').unwrap_or((sci.as_str(), "0"));
        let mantissa = mantissa.trim_end_matches('0').trim_end_matches('.');
        return format!("{}E{e}", mantissa.replace('.', ","));
    }
    let exp = v.abs().log10().floor() as i32;
    if exp >= 15 {
        // Entier d'au moins 16 chiffres : 15 significatifs, puis des zéros jusqu'aux unités ; l'exposant est relu après
        // l'arrondi (9,999…e15 devient 1e16).
        let sci = format!("{v:.14e}");
        let (mantissa, e) = sci.split_once('e').unwrap_or((sci.as_str(), "0"));
        let zeros = e.parse::<usize>().unwrap_or(0).saturating_sub(14);
        let digits: String = mantissa.chars().filter(char::is_ascii_digit).collect();
        let sign = if v < 0.0 { "-" } else { "" };
        return format!("{sign}{digits}{}", "0".repeat(zeros));
    }
    let decimals = (14 - exp).max(0) as usize;
    let mut s = format!("{v:.decimals$}");
    if s.contains('.') {
        let kept = s.trim_end_matches('0').trim_end_matches('.').len();
        s.truncate(kept);
    }
    if s == "-0" {
        s = "0".to_string();
    }
    s.replace('.', ",")
}

/// Date, date et heure, heure seule (`:SS` si non nulles) ; durée `H:MM:SS` (F24).
fn datetime_text(d: &ExcelDateTime) -> String {
    if d.is_duration() {
        let total = (d.as_f64() * 86_400.0).round() as i64;
        let (sign, t) = if total < 0 {
            ("-", -total)
        } else {
            ("", total)
        };
        return format!("{sign}{}:{:02}:{:02}", t / 3600, (t / 60) % 60, t % 60);
    }
    let (y, mo, day, h, mi, s, _) = d.to_ymd_hms_milli();
    let time = if s != 0 {
        format!("{h:02}:{mi:02}:{s:02}")
    } else {
        format!("{h:02}:{mi:02}")
    };
    if (0.0..1.0).contains(&d.as_f64()) {
        return time;
    }
    let date = format!("{day:02}/{mo:02}/{y:04}");
    if h == 0 && mi == 0 && s == 0 {
        date
    } else {
        format!("{date} {time}")
    }
}

/// Date ISO (`t="d"`) : même forme que les dates sérielles (PC4) ; forme inconnue : telle quelle.
fn iso_text(s: &str) -> String {
    let digits = |p: &str, n: usize| p.len() == n && p.bytes().all(|b| b.is_ascii_digit());
    let date = |d: &str| -> Option<String> {
        let mut it = d.split('-');
        let (y, m, dd) = (it.next()?, it.next()?, it.next()?);
        (it.next().is_none() && digits(y, 4) && digits(m, 2) && digits(dd, 2))
            .then(|| format!("{dd}/{m}/{y}"))
    };
    let time = |t: &str| -> Option<String> {
        let t = t.split(['.', 'Z', '+']).next()?;
        let mut it = t.split(':');
        let (h, mi) = (it.next()?, it.next()?);
        let sec = it.next().unwrap_or("00");
        (it.next().is_none() && digits(h, 2) && digits(mi, 2) && digits(sec, 2)).then(|| {
            if sec == "00" {
                format!("{h}:{mi}")
            } else {
                format!("{h}:{mi}:{sec}")
            }
        })
    };
    let out = match s.split_once('T') {
        Some((d, t)) => date(d)
            .zip(time(t))
            .map(|(d, t)| if t == "00:00" { d } else { format!("{d} {t}") }),
        None if s.contains(':') => time(s),
        None => date(s),
    };
    out.unwrap_or_else(|| s.to_string())
}

/// Valeur calculée d'une cellule en texte (F24) ; formats d'affichage jamais appliqués.
pub fn value_text(v: &DataRef<'_>) -> String {
    match v {
        DataRef::Empty => String::new(),
        DataRef::String(s) => s.replace("\r\n", "\n"),
        DataRef::SharedString(s) => s.replace("\r\n", "\n"),
        DataRef::Int(i) => i.to_string(),
        DataRef::Float(f) => number_text(*f),
        DataRef::Bool(b) => (if *b { "VRAI" } else { "FAUX" }).to_string(),
        DataRef::DateTime(d) => datetime_text(d),
        DataRef::DateTimeIso(s) => iso_text(s),
        DataRef::DurationIso(s) => s.clone(),
        DataRef::Error(e) => e.to_string(),
    }
}

fn cut_text(s: String) -> (String, bool) {
    match s.char_indices().nth(MAX_CELL_CHARS) {
        Some((i, _)) => (format!("{}…", &s[..i]), true),
        None => (s, false),
    }
}

/// Style d'une case gardé (OG92) : fond plein, texte gras, italique, souligné, de couleur (noir écarté : le texte
/// prend alors la couleur du tableau), alignement (`ALIGN_CENTER`, `ALIGN_RIGHT`, 0 = gauche). Couleurs `0xRRGGBB`.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Default)]
pub struct Look {
    pub fill: Option<u32>,
    pub color: Option<u32>,
    pub bold: bool,
    pub italic: bool,
    pub underline: bool,
    pub align: u8,
}

pub const ALIGN_CENTER: u8 = 1;
pub const ALIGN_RIGHT: u8 = 2;

/// Style d'une case de la grille gardée : `at` = rang dans `cells`.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct CellLook {
    pub at: u32,
    pub look: Look,
}

fn rgb(c: calamine::Color) -> u32 {
    (u32::from(c.red) << 16) | (u32::from(c.green) << 8) | u32::from(c.blue)
}

/// Style d'Excel → `Look` ; rien de visible gardé : `None`. Seul le fond plein compte (motifs ignorés).
fn look_of(s: &calamine::Style) -> Option<Look> {
    use calamine::{FillPattern, HorizontalAlignment as H};
    let mut l = Look::default();
    if let Some(f) = &s.font {
        l.bold = f.is_bold();
        l.italic = f.is_italic();
        l.underline = f.has_underline();
        l.color = f.color.filter(|c| !c.is_black()).map(rgb);
    }
    if let Some(f) = s.fill.as_ref().filter(|f| f.pattern == FillPattern::Solid) {
        l.fill = f.get_color().map(rgb);
    }
    if let Some(a) = &s.alignment {
        l.align = match a.horizontal {
            H::Center | H::CenterContinuous => ALIGN_CENTER,
            H::Right => ALIGN_RIGHT,
            _ => 0,
        };
    }
    (l != Look::default()).then_some(l)
}

/// Alignement d'Excel pour l'alignement « Standard » : nombres, dates et durées à droite, vrai/faux et erreurs au
/// centre, texte à gauche (0).
fn general_align(v: &DataRef<'_>) -> u8 {
    match v {
        DataRef::Int(_)
        | DataRef::Float(_)
        | DataRef::DateTime(_)
        | DataRef::DateTimeIso(_)
        | DataRef::DurationIso(_) => ALIGN_RIGHT,
        DataRef::Bool(_) | DataRef::Error(_) => ALIGN_CENTER,
        _ => 0,
    }
}

/// Style d'une case et son alignement « Standard » appliqué à sa valeur (OG92).
fn with_general(look: Option<Look>, general: bool, v: &DataRef<'_>) -> Option<Look> {
    let align = if general { general_align(v) } else { 0 };
    if align == 0 {
        return look;
    }
    Some(Look {
        align,
        ..look.unwrap_or_default()
    })
}

/// Texte reçu : rang depuis la première ligne gardée, colonne absolue, texte, style.
struct Kept {
    off: u32,
    col: u32,
    text: String,
    look: Option<Look>,
}

/// Cellules reçues dans l'ordre du fichier : fenêtre de 64 × 64 tenue en mémoire constante (une colonne plus à gauche
/// resserre la fenêtre), le reste seulement compté. Le rectangle suit les valeurs ; une case vide n'y entre que pour
/// son style (OG92), si elle tombe dans la fenêtre déjà ouverte.
struct Acc {
    first_row: Option<u32>,
    last_row: u32,
    min_col: u32,
    max_col: u32,
    win_min: Option<u32>,
    kept: Vec<Kept>,
    /// Cases vides stylées `(ligne, colonne, style)`, positions du fichier (OG92).
    styled: Vec<(u32, u32, Look)>,
    cut_cells: bool,
}

/// Cases vides stylées gardées au plus : deux fenêtres de large sur 64 lignes.
const MAX_STYLED: usize = (MAX_TABLE_LINES * MAX_TABLE_LINES * 2) as usize;

impl Acc {
    fn new() -> Acc {
        Acc {
            first_row: None,
            last_row: 0,
            min_col: u32::MAX,
            max_col: 0,
            win_min: None,
            kept: Vec::new(),
            styled: Vec::new(),
            cut_cells: false,
        }
    }

    fn push(&mut self, r: u32, c: u32, text: String, look: Option<Look>) {
        if text.is_empty() {
            self.push_look(r, c, look);
            return;
        }
        let r0 = *self.first_row.get_or_insert(r);
        let Some(off) = r.checked_sub(r0) else {
            return;
        };
        self.last_row = self.last_row.max(r);
        self.min_col = self.min_col.min(c);
        self.max_col = self.max_col.max(c);
        if off >= MAX_TABLE_LINES {
            return;
        }
        let lo = self.win_min.map_or(c, |m| m.min(c));
        if self.win_min != Some(lo) {
            self.win_min = Some(lo);
            self.kept.retain(|k| k.col < lo + MAX_TABLE_LINES);
        }
        if c >= lo + MAX_TABLE_LINES {
            return;
        }
        let (text, cut) = cut_text(text);
        self.cut_cells |= cut;
        self.kept.push(Kept {
            off,
            col: c,
            text,
            look,
        });
    }

    /// Case vide stylée : gardée à part, positions absolues, puis triée au `finish`. Avant la première valeur, seules
    /// celles de la ligne en cours peuvent tomber dans le rectangle (sa première ligne) ; ensuite, celles des 64
    /// lignes et des colonnes que la fenêtre peut encore couvrir, `MAX_STYLED` au plus.
    fn push_look(&mut self, r: u32, c: u32, look: Option<Look>) {
        let Some(look) = look else {
            return;
        };
        match (self.first_row, self.win_min) {
            (Some(r0), Some(lo)) => {
                let near = r.checked_sub(r0).is_some_and(|o| o < MAX_TABLE_LINES)
                    && c + MAX_TABLE_LINES > lo;
                if near && self.styled.len() < MAX_STYLED {
                    self.styled.push((r, c, look));
                }
            }
            _ => {
                if self.styled.last().is_some_and(|s| s.0 != r) {
                    self.styled.clear();
                }
                if self.styled.len() < MAX_STYLED {
                    self.styled.push((r, c, look));
                }
            }
        }
    }

    fn finish(self, name: &str, merges: &[Dimensions]) -> Result<Sheet, SheetError> {
        let (Some(r0), Some(c0)) = (self.first_row, self.win_min) else {
            return Err(SheetError::Empty);
        };
        // `kept` ne porte que des textes, tous dans la fenêtre : le rectangle est leur boîte.
        let rows = self.kept.iter().map(|k| k.off).max().unwrap_or(0) + 1;
        let cols = self.kept.iter().map(|k| k.col - c0).max().unwrap_or(0) + 1;
        let mut cells = vec![String::new(); (rows * cols) as usize];
        let mut looks: std::collections::BTreeMap<u32, Look> = std::collections::BTreeMap::new();
        for &(r, c, look) in &self.styled {
            if r >= r0 && r - r0 < rows && c >= c0 && c - c0 < cols {
                looks.insert((r - r0) * cols + (c - c0), look);
            }
        }
        for k in self.kept {
            let at = k.off * cols + (k.col - c0);
            cells[at as usize] = k.text;
            // La case du texte décide de son style (une case vide stylée au même rang ne vient que d'un fichier faux).
            match k.look {
                Some(l) => looks.insert(at, l),
                None => looks.remove(&at),
            };
        }
        let mut kept: Vec<[u32; 4]> = Vec::new();
        for d in merges {
            let ((sr, sc), (er, ec)) = (d.start, d.end);
            if sr < r0 || sc < c0 || er < sr || ec < sc || er >= r0 + rows || ec >= c0 + cols {
                continue;
            }
            let m = [sr - r0, sc - c0, er - sr + 1, ec - sc + 1];
            let overlaps = |o: &[u32; 4]| {
                m[0] < o[0] + o[2] && o[0] < m[0] + m[2] && m[1] < o[1] + o[3] && o[1] < m[1] + m[3]
            };
            if m[2] * m[3] < 2 || kept.iter().any(overlaps) {
                continue;
            }
            kept.push(m);
        }
        Ok(Sheet {
            name: name.to_string(),
            rows,
            cols,
            cells,
            merges: kept,
            source_rows: self.last_row - r0 + 1,
            source_cols: self.max_col - self.min_col + 1,
            cut_cells: self.cut_cells,
            first_col: c0,
            widths: Vec::new(),
            looks: looks
                .into_iter()
                .map(|(at, look)| CellLook { at, look })
                .collect(),
        })
    }
}

/// Classeur lu (OG92) : feuilles gardées dans l'ordre du fichier ; `source_sheets` = feuilles visibles du fichier
/// (pour le message de troncature au-delà de `MAX_SHEETS`).
#[derive(Debug, Clone, PartialEq)]
pub struct Book {
    pub sheets: Vec<Sheet>,
    pub source_sheets: u32,
    /// Vrai si des feuilles visibles restent non lues au-delà de `MAX_SHEETS`.
    pub cut_sheets: bool,
}

/// Feuilles gardées au plus (OG92) : une page chacune.
pub const MAX_SHEETS: usize = 20;

/// Feuilles de calcul visibles dans l'ordre (à défaut la première de calcul, puis la première).
fn visible_sheets(meta: &[calamine::Sheet]) -> Vec<String> {
    use calamine::SheetType;
    let work = |s: &&calamine::Sheet| s.typ == SheetType::WorkSheet;
    let names: Vec<String> = meta
        .iter()
        .filter(work)
        .filter(|s| matches!(s.visible, SheetVisible::Visible))
        .map(|s| s.name.clone())
        .collect();
    if !names.is_empty() {
        return names;
    }
    meta.iter()
        .find(work)
        .or_else(|| meta.first())
        .map(|s| vec![s.name.clone()])
        .unwrap_or_default()
}

/// Feuilles non vides gardées, jusqu'à `MAX_SHEETS` ; toutes vides : `Empty`.
fn collect(
    names: &[String],
    mut read: impl FnMut(&str) -> Result<Sheet, SheetError>,
) -> Result<Book, SheetError> {
    let mut sheets = Vec::new();
    let mut cut_sheets = false;
    for name in names {
        if sheets.len() == MAX_SHEETS {
            cut_sheets = true;
            break;
        }
        match read(name) {
            Ok(s) => sheets.push(s),
            Err(SheetError::Empty) => {}
            Err(e) => return Err(e),
        }
    }
    if sheets.is_empty() {
        return Err(SheetError::Empty);
    }
    Ok(Book {
        sheets,
        source_sheets: u32::try_from(names.len()).unwrap_or(u32::MAX),
        cut_sheets,
    })
}

fn read_xlsx_sheet(
    wb: &mut Xlsx<Cursor<&[u8]>>,
    bytes: &[u8],
    name: &str,
) -> Result<Sheet, SheetError> {
    let merges = wb.merge_cells_by_sheet_name(name).map_err(unreadable)?;
    let mut acc = Acc::new();
    {
        let mut reader = wb.worksheet_cells_reader(name).map_err(unreadable)?;
        // Par style : `Look` gardé et alignement « Standard » (aucun alignement horizontal choisi).
        let mut cache: Vec<Option<(Option<Look>, bool)>> = vec![None; reader.styles().len()];
        while let Some((cell, style)) = reader.next_cell_with_style_id().map_err(unreadable)? {
            let (r, c) = cell.get_position();
            let text = value_text(cell.get_value());
            let (look, general) = match cache.get(style) {
                Some(Some(l)) => *l,
                Some(None) => {
                    let st = reader.styles().get(style);
                    let general = st
                        .and_then(|x| x.alignment.as_ref())
                        .is_none_or(|a| a.horizontal == calamine::HorizontalAlignment::General);
                    let l = (st.and_then(look_of), general);
                    cache[style] = Some(l);
                    l
                }
                None => (None, true),
            };
            acc.push(r, c, text, with_general(look, general, cell.get_value()));
        }
    }
    let mut sheet = acc.finish(name, &merges)?;
    if let Some(w) = crate::sheet_cols::read_col_widths(bytes, name) {
        sheet.widths = (sheet.first_col..sheet.first_col + sheet.cols)
            .map(|c| w.px(c))
            .collect();
    }
    Ok(sheet)
}

/// `.xlsx` / `.xlsm` : valeurs, styles, fusions et largeurs de chaque feuille visible (F23, OG92).
fn read_xlsx(bytes: &[u8]) -> Result<Book, SheetError> {
    let mut wb: Xlsx<_> = Xlsx::new(Cursor::new(bytes)).map_err(unreadable)?;
    let names = visible_sheets(wb.sheets_metadata());
    collect(&names, |name| read_xlsx_sheet(&mut wb, bytes, name))
}

/// Valeur d'un `Range` (`.xls`, `.ods`) vue comme celle du flux `.xlsx`.
fn data_ref(d: &calamine::Data) -> DataRef<'_> {
    use calamine::Data;
    match d {
        Data::Int(i) => DataRef::Int(*i),
        Data::Float(f) => DataRef::Float(*f),
        Data::String(s) => DataRef::SharedString(s),
        Data::Bool(b) => DataRef::Bool(*b),
        Data::DateTime(t) => DataRef::DateTime(*t),
        Data::DateTimeIso(s) => DataRef::DateTimeIso(s.clone()),
        Data::DurationIso(s) => DataRef::DurationIso(s.clone()),
        Data::Error(e) => DataRef::Error(e.clone()),
        Data::Empty => DataRef::Empty,
    }
}

/// Feuille d'un `Range` en valeurs (`.xls`, `.ods`, OG92) : même fenêtre que le flux.
fn range_sheet(
    name: &str,
    range: &calamine::Range<calamine::Data>,
    merges: &[Dimensions],
) -> Result<Sheet, SheetError> {
    let mut acc = Acc::new();
    let (sr, sc) = range.start().unwrap_or((0, 0));
    for (r, c, v) in range.used_cells() {
        let v = data_ref(v);
        let text = value_text(&v);
        acc.push(
            sr + r as u32,
            sc + c as u32,
            text,
            with_general(None, true, &v),
        );
    }
    acc.finish(name, merges)
}

/// `.xls` (Excel 97-2003) en valeurs, fusions comprises (OG92).
// R6-6, risque accepté : pas de garde mémoire sur un `.xls`. `calamine` bâtit les plages à l'ouverture, avant tout
// plafond possible ici ; un fichier hostile fait abandonner le Worker jetable du classeur, rien d'autre.
fn read_xls(bytes: &[u8]) -> Result<Book, SheetError> {
    let mut wb: calamine::Xls<_> = calamine::Xls::new(Cursor::new(bytes)).map_err(unreadable)?;
    let names = visible_sheets(wb.sheets_metadata());
    collect(&names, |name| {
        let range = wb.worksheet_range(name).map_err(unreadable)?;
        let merges = wb.merge_cells_by_sheet_name(name).unwrap_or_default();
        range_sheet(name, &range, &merges)
    })
}

/// Cases pleines qu'un `.ods` peut déclarer (répétitions comprises) avant d'être refusé : `calamine` développe chaque
/// répétition en mémoire (jusqu'à 100 M de cases), un fichier de quelques octets pourrait y réserver des Go.
pub const MAX_ODS_CELLS: u64 = 4_000_000;
/// R6-6 : `calamine` alloue tout le rectangle entre les cases valuées d'une feuille, lignes et colonnes vides comprises,
/// colonnes comptées depuis la colonne 0 ; somme de ces rectangles au plus (large : 20 colonnes et une case en ligne
/// 1 048 576 restent lues).
const MAX_ODS_AREA: u64 = 10 * MAX_ODS_CELLS;

/// Garde d'un `.ods` (OG92), après la garde ZIP de `read_book` : `content.xml` lu en flux, sans rien garder : somme, pour chaque case
/// valuée (`office:value-type`), de ses répétitions de colonne × celles de sa ligne ; au-delà de `MAX_ODS_CELLS`,
/// `TooBig`, comme au-delà de `MAX_ODS_AREA` pour les rectangles occupés. Les répétitions de cases vides (fin de feuille
/// d'un tableur) ne comptent pas.
fn ods_guard(bytes: &[u8]) -> Result<(), SheetError> {
    use quick_xml::events::Event;
    let mut zip = zip::ZipArchive::new(Cursor::new(bytes)).map_err(unreadable)?;
    let part = zip.by_name("content.xml").map_err(unreadable)?;
    let mut reader = quick_xml::Reader::from_reader(std::io::BufReader::new(part));
    let mut buf = Vec::new();
    let repeat = |e: &quick_xml::events::BytesStart<'_>, key: &str| -> (u64, bool) {
        let mut n = 1u64;
        let mut valued = false;
        for a in e.attributes().flatten() {
            let k = a.key.as_ref();
            if k == key {
                n = a.value.parse().unwrap_or(1);
            } else if k == "office:value-type" {
                valued = true;
            }
        }
        (n.max(1), valued)
    };
    let (mut rows, mut total) = (1u64, 0u64);
    // Feuille en cours : ligne et colonne suivantes, rectangle [ligne min, ligne max[ × [0, colonne max[.
    let (mut next_row, mut col, mut areas) = (0u64, 0u64, 0u64);
    let mut used: Option<[u64; 3]> = None;
    let area = |u: Option<[u64; 3]>| u.map_or(0, |[r0, r1, c1]| (r1 - r0).saturating_mul(c1));
    loop {
        buf.clear();
        match reader.read_event_into(&mut buf) {
            Ok(Event::Start(e) | Event::Empty(e)) => match e.name().as_ref() {
                "table:table" => {
                    areas = areas.saturating_add(area(used.take()));
                    next_row = 0;
                }
                "table:table-row" => {
                    rows = repeat(&e, "table:number-rows-repeated").0;
                    next_row = next_row.saturating_add(rows);
                    col = 0;
                }
                "table:table-cell" | "table:covered-table-cell" => {
                    let (cols, valued) = repeat(&e, "table:number-columns-repeated");
                    col = col.saturating_add(cols);
                    if valued {
                        total = total.saturating_add(rows.saturating_mul(cols));
                        let u = used.get_or_insert([next_row - rows.min(next_row), next_row, col]);
                        u[1] = u[1].max(next_row);
                        u[2] = u[2].max(col);
                        if total > MAX_ODS_CELLS || areas.saturating_add(area(used)) > MAX_ODS_AREA
                        {
                            return Err(SheetError::TooBig);
                        }
                    }
                }
                _ => {}
            },
            Ok(Event::Eof) => return Ok(()),
            Err(e) => return Err(unreadable(e)),
            _ => {}
        }
    }
}

/// `.ods` (OpenDocument) en valeurs (OG92) ; `calamine` n'y lit pas les fusions.
fn read_ods(bytes: &[u8]) -> Result<Book, SheetError> {
    ods_guard(bytes)?;
    let mut wb: calamine::Ods<_> = calamine::Ods::new(Cursor::new(bytes)).map_err(unreadable)?;
    let names = visible_sheets(wb.sheets_metadata());
    collect(&names, |name| {
        let range = wb.worksheet_range(name).map_err(unreadable)?;
        range_sheet(name, &range, &[])
    })
}

/// En-tête d'un fichier composé (CFB) : `.xls`.
const CFB_MAGIC: [u8; 8] = [0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1];

/// ZIP d'OpenDocument : entrée `mimetype` d'un classeur.
fn is_ods(bytes: &[u8]) -> bool {
    let Ok(mut zip) = zip::ZipArchive::new(Cursor::new(bytes)) else {
        return false;
    };
    if let Ok(mut f) = zip.by_name("mimetype") {
        let mut head = [0u8; 64];
        let n = std::io::Read::read(&mut f, &mut head).unwrap_or(0);
        return head[..n].starts_with(b"application/vnd.oasis.opendocument.spreadsheet");
    }
    false
}

/// Classeur entier (OG92) : reconnu par son contenu (`.xls` par l'en-tête CFB, `.ods` par son `mimetype`, sinon
/// `.xlsx` / `.xlsm`). Garde contre une bombe ZIP avant toute lecture d'une archive.
pub fn read_book(bytes: &[u8]) -> Result<Book, SheetError> {
    if bytes.starts_with(&CFB_MAGIC) {
        return read_xls(bytes);
    }
    guard(bytes)?;
    if is_ods(bytes) {
        return read_ods(bytes);
    }
    read_xlsx(bytes)
}

/// Première feuille gardée de `read_book` (essais).
#[cfg(test)]
fn read_first_sheet(bytes: &[u8]) -> Result<Sheet, SheetError> {
    read_book(bytes).map(|b| b.sheets.into_iter().next().expect("au moins une feuille"))
}

#[cfg(test)]
mod tests {
    use std::io::{Cursor, Write};
    use std::path::PathBuf;

    use super::zip::write::SimpleFileOptions;
    use super::zip::{CompressionMethod, ZipWriter};
    use calamine::{CellErrorType, DataRef, ExcelDateTime, ExcelDateTimeType};

    use super::*;

    const NS: &str = "http://schemas.openxmlformats.org/spreadsheetml/2006/main";
    const REL: &str = "http://schemas.openxmlformats.org/officeDocument/2006/relationships";
    const PKG: &str = "http://schemas.openxmlformats.org/package/2006/relationships";

    /// Feuille d'un classeur fabriqué : nom, état, contenu de `<sheetData>`, fusions (`"A4:B4"`).
    struct Ws<'a> {
        name: &'a str,
        hidden: bool,
        data: String,
        merges: &'a [&'a str],
    }

    /// Classeur `.xlsx` minimal (F32) : relations, styles (0 général, 1 date 14, 2 durée 46, 3 date et heure 22,
    /// 4 heure 20), chaînes partagées, une partie par feuille.
    fn xlsx(sheets: &[Ws<'_>], shared: &[&str]) -> Vec<u8> {
        xlsx_with(sheets, shared, STYLES, &[])
    }

    const STYLES: &str = r#"<cellXfs count="5"><xf numFmtId="0"/><xf numFmtId="14" applyNumberFormat="1"/><xf numFmtId="46" applyNumberFormat="1"/><xf numFmtId="22" applyNumberFormat="1"/><xf numFmtId="20" applyNumberFormat="1"/></cellXfs>"#;

    /// OG92 : même classeur, corps de `styles.xml` donné, et pour chaque feuille de rang `i` un début de feuille
    /// (`heads[i]`, avant `<sheetData>` : `<sheetFormatPr>`, `<cols>`).
    fn xlsx_with(sheets: &[Ws<'_>], shared: &[&str], styles: &str, heads: &[&str]) -> Vec<u8> {
        let mut w = ZipWriter::new(Cursor::new(Vec::new()));
        let o = SimpleFileOptions::default().compression_method(CompressionMethod::Deflated);
        let mut put = |name: &str, body: String| {
            w.start_file(name, o).expect("entrée");
            w.write_all(body.as_bytes()).expect("écriture");
        };
        // Parties déclarées une à une (OG92) : LibreOffice, qui convertit `tableur.xlsx`, les exige.
        const SML: &str = "application/vnd.openxmlformats-officedocument.spreadsheetml";
        let parts: String = (1..=sheets.len())
            .map(|i| format!(r#"<Override PartName="/xl/worksheets/sheet{i}.xml" ContentType="{SML}.worksheet+xml"/>"#))
            .collect();
        put(
            "[Content_Types].xml",
            format!(
                r#"<?xml version="1.0" encoding="UTF-8"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="{SML}.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="{SML}.styles+xml"/><Override PartName="/xl/sharedStrings.xml" ContentType="{SML}.sharedStrings+xml"/>{parts}</Types>"#
            ),
        );
        put(
            "_rels/.rels",
            format!(
                r#"<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="{PKG}"><Relationship Id="rId1" Type="{REL}/officeDocument" Target="xl/workbook.xml"/></Relationships>"#
            ),
        );
        let list: String = sheets
            .iter()
            .enumerate()
            .map(|(i, s)| {
                let state = if s.hidden { r#" state="hidden""# } else { "" };
                format!(
                    r#"<sheet name="{}" sheetId="{}"{state} r:id="rId{}"/>"#,
                    s.name,
                    i + 1,
                    i + 1
                )
            })
            .collect();
        put(
            "xl/workbook.xml",
            format!(
                r#"<?xml version="1.0" encoding="UTF-8"?><workbook xmlns="{NS}" xmlns:r="{REL}"><sheets>{list}</sheets></workbook>"#
            ),
        );
        let rels: String = (1..=sheets.len())
            .map(|i| format!(r#"<Relationship Id="rId{i}" Type="{REL}/worksheet" Target="worksheets/sheet{i}.xml"/>"#))
            .collect();
        put(
            "xl/_rels/workbook.xml.rels",
            format!(
                r#"<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="{PKG}">{rels}<Relationship Id="rIdS" Type="{REL}/styles" Target="styles.xml"/><Relationship Id="rIdT" Type="{REL}/sharedStrings" Target="sharedStrings.xml"/></Relationships>"#
            ),
        );
        put(
            "xl/styles.xml",
            format!(
                r#"<?xml version="1.0" encoding="UTF-8"?><styleSheet xmlns="{NS}">{styles}</styleSheet>"#
            ),
        );
        let si: String = shared
            .iter()
            .map(|s| format!("<si><t>{s}</t></si>"))
            .collect();
        put(
            "xl/sharedStrings.xml",
            format!(
                r#"<?xml version="1.0" encoding="UTF-8"?><sst xmlns="{NS}" count="{n}" uniqueCount="{n}">{si}</sst>"#,
                n = shared.len()
            ),
        );
        for (i, s) in sheets.iter().enumerate() {
            let merges = if s.merges.is_empty() {
                String::new()
            } else {
                let refs: String = s
                    .merges
                    .iter()
                    .map(|m| format!(r#"<mergeCell ref="{m}"/>"#))
                    .collect();
                format!(
                    r#"<mergeCells count="{}">{refs}</mergeCells>"#,
                    s.merges.len()
                )
            };
            put(
                &format!("xl/worksheets/sheet{}.xml", i + 1),
                format!(
                    r#"<?xml version="1.0" encoding="UTF-8"?><worksheet xmlns="{NS}">{}<sheetData>{}</sheetData>{merges}</worksheet>"#,
                    heads.get(i).copied().unwrap_or(""),
                    s.data
                ),
            );
        }
        w.finish().expect("fin").into_inner()
    }

    fn shared(r: &str, i: usize) -> String {
        format!(r#"<c r="{r}" t="s"><v>{i}</v></c>"#)
    }
    fn num(r: &str, v: &str, style: u32) -> String {
        format!(r#"<c r="{r}" s="{style}"><v>{v}</v></c>"#)
    }
    fn inline(r: &str, t: &str) -> String {
        format!(r#"<c r="{r}" t="inlineStr"><is><t>{t}</t></is></c>"#)
    }
    fn row(n: u32, cells: &[String]) -> String {
        format!(r#"<row r="{n}">{}</row>"#, cells.concat())
    }
    /// Lettre de colonne (0 → A) ; au-delà de Z : AA, AB…
    fn letters(i: usize) -> String {
        if i < 26 {
            ((b'A' + i as u8) as char).to_string()
        } else {
            format!("{}{}", letters(i / 26 - 1), letters(i % 26))
        }
    }
    fn one(data: String, merges: &[&str]) -> Vec<u8> {
        xlsx(
            &[Ws {
                name: "F",
                hidden: false,
                data,
                merges,
            }],
            &[],
        )
    }

    /// `valeurs.xlsx` (F32, S4).
    fn valeurs() -> Vec<u8> {
        let mut data = row(
            3,
            &[
                shared("A3", 0),
                num("B3", "42", 0),
                num("C3", "3.5", 0),
                num("D3", "46346", 1),
                r#"<c r="E3" t="b"><v>1</v></c>"#.to_string(),
                r#"<c r="F3" t="e"><v>#DIV/0!</v></c>"#.to_string(),
            ],
        );
        data.push_str(&row(
            4,
            &[
                shared("A4", 1),
                inline("B4", "caché"),
                inline("C4", "L4C3"),
                inline("D4", "L4C4"),
                inline("E4", "L4C5"),
                inline("F4", "L4C6"),
            ],
        ));
        for r in 5..=72u32 {
            let cells: Vec<String> = (0..6)
                .map(|c| inline(&format!("{}{r}", letters(c)), &format!("L{r}C{}", c + 1)))
                .collect();
            data.push_str(&row(r, &cells));
        }
        xlsx(
            &[
                Ws {
                    name: "Cachée",
                    hidden: true,
                    data: row(1, &[inline("A1", "secret")]),
                    merges: &[],
                },
                Ws {
                    name: "Valeurs",
                    hidden: false,
                    data,
                    merges: &["A4:B4"],
                },
            ],
            &["texte", "Fusion"],
        )
    }

    fn fixture() -> PathBuf {
        PathBuf::from(env!("CARGO_MANIFEST_DIR")).join("tests/fixtures/valeurs.xlsx")
    }

    /// S4, F23, F32 : la fixture fabriquée ; régénérée par `ROOMBOARD_REGENERER_FIXTURES=1`.
    #[test]
    fn valeurs_fixture_reads_64_rows_and_its_values() {
        if std::env::var("ROOMBOARD_REGENERER_FIXTURES").as_deref() == Ok("1") {
            std::fs::create_dir_all(fixture().parent().expect("dossier")).expect("dossier");
            std::fs::write(fixture(), valeurs()).expect("écriture");
        }
        let bytes = std::fs::read(fixture()).expect(
            "fixture valeurs.xlsx absente : ROOMBOARD_REGENERER_FIXTURES=1 cargo test -p roomboard-formats valeurs",
        );
        let s = read_first_sheet(&bytes).expect("lecture");
        assert_eq!(
            (s.rows, s.cols, s.source_rows, s.source_cols, s.cut_cells),
            (64, 6, 70, 6, false)
        );
        assert_eq!(
            &s.cells[0..6],
            ["texte", "42", "3,5", "20/11/2026", "VRAI", "#DIV/0!"]
        );
        assert_eq!(&s.cells[6..8], ["Fusion", "caché"]);
        assert_eq!(s.merges, vec![[1, 0, 1, 2]]);
        assert!(
            !s.cells.iter().any(|c| c == "secret"),
            "feuille cachée jamais lue"
        );
        assert_eq!(s.cells[63 * 6], "L66C1");
    }

    /// OG92 : styles d'Excel (polices, fonds, alignements) ; xf 1 gras rouge centré sur fond jaune, xf 2 fond bleu
    /// (thème 4, teinte retirée), xf 3 italique souligné aligné à droite, xf 4 motif non plein (ignoré), xf 5 texte noir.
    const LOOK_STYLES: &str = r#"<fonts count="4"><font><sz val="11"/></font><font><b/><color rgb="FFC00000"/></font><font><i/><u/></font><font><color rgb="FF000000"/></font></fonts><fills count="5"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FFFFEEAA"/></patternFill></fill><fill><patternFill patternType="solid"><fgColor rgb="FFDDEBF7"/></patternFill></fill><fill><patternFill patternType="darkGrid"><fgColor rgb="FF00FF00"/></patternFill></fill></fills><cellXfs count="6"><xf fontId="0" fillId="0"/><xf fontId="1" fillId="2" applyFont="1" applyFill="1" applyAlignment="1"><alignment horizontal="center"/></xf><xf fontId="0" fillId="3" applyFill="1"/><xf fontId="2" fillId="0" applyFont="1" applyAlignment="1"><alignment horizontal="right"/></xf><xf fontId="0" fillId="4" applyFill="1"/><xf fontId="3" fillId="0" applyFont="1"/></cellXfs>"#;

    fn styled(r: &str, t: &str, style: u32) -> String {
        format!(r#"<c r="{r}" s="{style}" t="inlineStr"><is><t>{t}</t></is></c>"#)
    }
    fn blank(r: &str, style: u32) -> String {
        format!(r#"<c r="{r}" s="{style}"/>"#)
    }

    /// OG92 : fond plein, gras, couleur, italique, souligné, alignement ; motif non plein et texte noir écartés ; une
    /// case vide stylée dans le rectangle garde son fond ; hors du rectangle, elle est ignorée.
    #[test]
    fn cell_looks_are_read_and_mapped() {
        let data = [
            row(
                1,
                &[
                    styled("A1", "Titre", 1),
                    blank("B1", 2),
                    styled("C1", "x", 4),
                ],
            ),
            row(
                2,
                &[styled("A2", "a", 5), styled("B2", "b", 3), blank("H2", 2)],
            ),
        ]
        .concat();
        let bytes = xlsx_with(
            &[Ws {
                name: "F",
                hidden: false,
                data,
                merges: &[],
            }],
            &[],
            LOOK_STYLES,
            &[],
        );
        let s = read_first_sheet(&bytes).expect("lecture");
        assert_eq!((s.rows, s.cols), (2, 3), "le rectangle suit les valeurs");
        let title = Look {
            fill: Some(0xffeeaa),
            color: Some(0xc00000),
            bold: true,
            align: ALIGN_CENTER,
            ..Look::default()
        };
        let blue = Look {
            fill: Some(0xddebf7),
            ..Look::default()
        };
        let b = Look {
            italic: true,
            underline: true,
            align: ALIGN_RIGHT,
            ..Look::default()
        };
        assert_eq!(
            s.looks,
            vec![
                CellLook { at: 0, look: title },
                CellLook { at: 1, look: blue },
                CellLook { at: 4, look: b },
            ]
        );
    }

    /// OG92 : largeurs de `<cols>` et largeur par défaut de `<sheetFormatPr>` en pixels, pour les colonnes gardées.
    #[test]
    fn column_widths_are_read_in_pixels() {
        let data = row(
            1,
            &[inline("B1", "b"), inline("C1", "c"), inline("E1", "e")],
        );
        let head = r#"<sheetFormatPr defaultColWidth="10.7109375"/><cols><col min="1" max="2" width="20.7109375" customWidth="1"/><col min="4" max="5" width="3.7109375" customWidth="1"/></cols>"#;
        let bytes = xlsx_with(
            &[Ws {
                name: "Largeurs",
                hidden: false,
                data,
                merges: &[],
            }],
            &[],
            STYLES,
            &[head],
        );
        let s = read_first_sheet(&bytes).expect("lecture");
        assert_eq!((s.first_col, s.cols), (1, 4));
        assert_eq!(s.widths, vec![145.0, 75.0, 26.0, 26.0]);
        let plain = read_first_sheet(&one(row(1, &[inline("A1", "a")]), &[])).expect("lecture");
        assert_eq!(
            plain.widths,
            vec![64.0],
            "sans <cols> : largeur d'Excel par défaut"
        );
    }

    fn named(name: &str, hidden: bool, data: String) -> Ws<'_> {
        Ws {
            name,
            hidden,
            data,
            merges: &[],
        }
    }

    /// OG92 : chaque feuille visible et non vide, dans l'ordre du fichier, avec son nom ; cachée ou vide : sautée.
    #[test]
    fn every_visible_non_empty_sheet_is_read_in_order() {
        let bytes = xlsx(
            &[
                named("Notes", false, row(1, &[inline("A1", "n")])),
                named("Cachée", true, row(1, &[inline("A1", "secret")])),
                named("Vide", false, String::new()),
                named("Absences", false, row(2, &[inline("B2", "a")])),
            ],
            &[],
        );
        let b = read_book(&bytes).expect("lecture");
        assert_eq!(
            b.sheets
                .iter()
                .map(|s| (s.name.as_str(), s.cells[0].as_str()))
                .collect::<Vec<_>>(),
            vec![("Notes", "n"), ("Absences", "a")]
        );
        assert_eq!((b.source_sheets, b.cut_sheets), (3, false));
    }

    /// OG92 : au-delà de 20 feuilles non vides, la suite n'est pas lue et le classeur le dit.
    #[test]
    fn sheets_beyond_twenty_are_cut() {
        let names: Vec<String> = (1..=22).map(|i| format!("F{i}")).collect();
        let sheets: Vec<Ws<'_>> = names
            .iter()
            .map(|n| named(n, false, row(1, &[inline("A1", n)])))
            .collect();
        let b = read_book(&xlsx(&sheets, &[])).expect("lecture");
        assert_eq!(
            (b.sheets.len(), b.source_sheets, b.cut_sheets),
            (MAX_SHEETS, 22, true)
        );
        assert_eq!(b.sheets[19].name, "F20");
    }

    /// OG92 : toutes les feuilles vides : « le classeur est vide ».
    #[test]
    fn a_book_of_empty_sheets_is_empty() {
        let bytes = xlsx(
            &[
                named("A", false, String::new()),
                named("B", false, String::new()),
            ],
            &[],
        );
        assert_eq!(read_book(&bytes), Err(SheetError::Empty));
    }

    fn fixtures(name: &str) -> PathBuf {
        PathBuf::from(env!("CARGO_MANIFEST_DIR"))
            .join("tests/fixtures")
            .join(name)
    }

    /// Styles de `tableur.xlsx` : xf 1 titre gras centré sur fond bleu, xf 2 en-tête gras sur fond jaune, xf 3 date,
    /// xf 4 texte rouge sur fond rose.
    const TABLEUR_STYLES: &str = r#"<fonts count="3"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font><font><sz val="11"/><color rgb="FFC00000"/><name val="Calibri"/></font></fonts><fills count="5"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FFDDEBF7"/></patternFill></fill><fill><patternFill patternType="solid"><fgColor rgb="FFFFF2CC"/></patternFill></fill><fill><patternFill patternType="solid"><fgColor rgb="FFFCE4D6"/></patternFill></fill></fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf/></cellStyleXfs><cellXfs count="5"><xf fontId="0" fillId="0"/><xf fontId="1" fillId="2" applyFont="1" applyFill="1" applyAlignment="1"><alignment horizontal="center"/></xf><xf fontId="1" fillId="3" applyFont="1" applyFill="1"/><xf numFmtId="14" fontId="0" fillId="0" applyNumberFormat="1"/><xf fontId="2" fillId="4" applyFont="1" applyFill="1"/></cellXfs>"#;

    /// `tableur.xlsx` (OG92, critère de l'étude OG58) : « Notes » (titre fusionné, en-têtes, trois élèves, une formule
    /// avec sa valeur en cache, colonnes de largeurs différentes), « Absences », une feuille cachée.
    fn tableur() -> Vec<u8> {
        let notes = [
            row(
                1,
                &[
                    styled("A1", "Relevé de notes", 1),
                    blank("B1", 1),
                    blank("C1", 1),
                ],
            ),
            row(
                2,
                &[
                    styled("A2", "Élève", 2),
                    styled("B2", "Note", 2),
                    styled("C2", "Date", 2),
                ],
            ),
            row(
                3,
                &[
                    inline("A3", "Alice"),
                    num("B3", "15.5", 0),
                    num("C3", "46346", 3),
                ],
            ),
            row(
                4,
                &[
                    inline("A4", "Bruno"),
                    num("B4", "9", 4),
                    num("C4", "46347", 3),
                ],
            ),
            row(
                5,
                &[
                    inline("A5", "Chloé"),
                    r#"<c r="B5"><f>B3+1</f><v>16.5</v></c>"#.to_string(),
                    num("C5", "46348", 3),
                ],
            ),
        ]
        .concat();
        let absences = [
            row(1, &[styled("A1", "Élève", 2), styled("B1", "Absences", 2)]),
            row(2, &[inline("A2", "Alice"), num("B2", "2", 0)]),
            row(3, &[inline("A3", "Bruno"), num("B3", "0", 0)]),
        ]
        .concat();
        let cols = r#"<cols><col min="1" max="1" width="22.7109375" customWidth="1"/><col min="2" max="2" width="10.7109375" customWidth="1"/><col min="3" max="3" width="14.7109375" customWidth="1"/></cols>"#;
        xlsx_with(
            &[
                Ws {
                    name: "Notes",
                    hidden: false,
                    data: notes,
                    merges: &["A1:C1"],
                },
                named("Absences", false, absences),
                named("Calcul", true, row(1, &[inline("A1", "interne")])),
            ],
            &[],
            TABLEUR_STYLES,
            &[cols, cols],
        )
    }

    /// OG92 : `tableur.xlsx` régénéré par `ROOMBOARD_REGENERER_FIXTURES=1` ; `tableur.xls` et `tableur.ods` en sont des
    /// conversions locales (`scripts/fixtures/classeurs.sh`). Deux feuilles, trois fonds, le gras, fusion du titre,
    /// largeurs ; `.xls` et `.ods` lus en valeurs, mêmes textes.
    #[test]
    fn tableur_fixtures_read_in_every_format() {
        if std::env::var("ROOMBOARD_REGENERER_FIXTURES").as_deref() == Ok("1") {
            std::fs::write(fixtures("tableur.xlsx"), tableur()).expect("écriture");
        }
        let xlsx = read_book(&std::fs::read(fixtures("tableur.xlsx")).expect("tableur.xlsx"))
            .expect("xlsx");
        assert_eq!(
            xlsx.sheets
                .iter()
                .map(|s| s.name.as_str())
                .collect::<Vec<_>>(),
            vec!["Notes", "Absences"]
        );
        let notes = &xlsx.sheets[0];
        let fills: std::collections::BTreeSet<u32> =
            notes.looks.iter().filter_map(|l| l.look.fill).collect();
        assert_eq!(fills.len(), 3, "trois fonds : {fills:x?}");
        assert!(notes.looks.iter().any(|l| l.look.bold));
        assert_eq!(notes.merges, vec![[0, 0, 1, 3]]);
        assert_eq!(notes.widths.len(), notes.cols as usize);
        assert!(
            notes.widths[0] > notes.widths[1],
            "première colonne plus large"
        );
        for f in ["tableur.xls", "tableur.ods"] {
            let b = read_book(&std::fs::read(fixtures(f)).expect(f)).expect(f);
            assert_eq!(
                b.sheets.iter().map(|s| s.name.as_str()).collect::<Vec<_>>(),
                vec!["Notes", "Absences"],
                "{f}"
            );
            assert_eq!(b.sheets[0].cells, notes.cells, "{f} : mêmes valeurs");
            assert!(
                b.sheets[0]
                    .looks
                    .iter()
                    .all(|l| l.look.fill.is_none() && !l.look.bold),
                "{f} : en valeurs, sans fond ni gras"
            );
        }
    }

    /// OJ69 (RUSTSEC-2026-0628) : le cas de l'avis. Dans `tableur.xls`, la position de chaque feuille (champ `lbPlyPos`
    /// de l'enregistrement BoundSheet8, 0x0085) est remplacée par une valeur au-delà du flux : `calamine` 0.38 paniquait
    /// (« range start index 2147483647 out of range »), 0.39 refuse le fichier.
    #[test]
    fn xls_with_a_sheet_position_past_the_stream_is_refused() {
        let mut b = std::fs::read(fixtures("tableur.xls")).expect("tableur.xls");
        let mut patched = 0;
        for i in 0..b.len() - 8 {
            let len = usize::from(u16::from_le_bytes([b[i + 2], b[i + 3]]));
            if b[i..i + 2] == [0x85, 0x00] && (10..=40).contains(&len) {
                b[i + 4..i + 8].copy_from_slice(&0x7FFF_FFFFu32.to_le_bytes());
                patched += 1;
            }
        }
        assert_eq!(patched, 3, "trois feuilles dans tableur.xls");
        assert!(
            matches!(read_book(&b), Err(SheetError::Unreadable(m)) if m.contains("lbPlyPos")),
            "refus attendu, par la position de feuille"
        );
    }

    /// OG92 (relecture) : case vide stylée à gauche de la première valeur (coin d'un emploi du temps) ou à gauche de la
    /// fenêtre ouverte : son fond est gardé.
    #[test]
    fn empty_styled_cells_left_of_the_values_keep_their_fill() {
        let data = [
            row(
                1,
                &[
                    blank("A1", 2),
                    styled("B1", "Lundi", 0),
                    styled("C1", "Mardi", 0),
                ],
            ),
            row(2, &[styled("A2", "Matin", 0)]),
        ]
        .concat();
        let s = read_first_sheet(&xlsx_with(
            &[named("E", false, data)],
            &[],
            LOOK_STYLES,
            &[],
        ))
        .expect("coin");
        assert_eq!((s.rows, s.cols, s.cells[0].as_str()), (2, 3, ""));
        assert_eq!(
            s.looks.first().map(|l| (l.at, l.look.fill)),
            Some((0, Some(0xddebf7)))
        );
        let data = [
            row(1, &[styled("B1", "Titre", 0)]),
            row(2, &[blank("A2", 2)]),
            row(3, &[styled("A3", "y", 0)]),
        ]
        .concat();
        let s = read_first_sheet(&xlsx_with(
            &[named("G", false, data)],
            &[],
            LOOK_STYLES,
            &[],
        ))
        .expect("gauche");
        assert_eq!((s.rows, s.cols), (3, 2));
        assert!(
            s.looks
                .iter()
                .any(|l| l.at == 2 && l.look.fill == Some(0xddebf7)),
            "{:?}",
            s.looks
        );
    }

    /// OG92 (relecture) : nombres et dates à droite, vrai/faux au centre quand l'alignement est « Standard » ; un
    /// alignement choisi l'emporte.
    #[test]
    fn general_alignment_follows_the_value() {
        let data = row(
            1,
            &[
                inline("A1", "t"),
                num("B1", "4", 0),
                num("C1", "46346", 1),
                r#"<c r="D1" t="b"><v>1</v></c>"#.to_string(),
                r#"<c r="E1" s="3"><v>5</v></c>"#.to_string(),
            ],
        );
        let s = read_first_sheet(&xlsx_with(
            &[named("A", false, data)],
            &[],
            LOOK_STYLES,
            &[],
        ))
        .expect("lecture");
        let at = |i: u32| s.looks.iter().find(|l| l.at == i).map(|l| l.look.align);
        // C1 : nombre au style 1 (centré choisi) : le choix l'emporte sur « Standard ».
        assert_eq!(
            [at(0), at(1), at(2), at(3), at(4)],
            [
                None,
                Some(ALIGN_RIGHT),
                Some(ALIGN_CENTER),
                Some(ALIGN_CENTER),
                Some(ALIGN_RIGHT)
            ]
        );
    }

    /// `.ods` minimal dont `content.xml` est donné.
    fn ods(content: &str) -> Vec<u8> {
        let mut w = ZipWriter::new(Cursor::new(Vec::new()));
        let stored = SimpleFileOptions::default().compression_method(CompressionMethod::Stored);
        w.start_file("mimetype", stored).expect("entrée");
        w.write_all(b"application/vnd.oasis.opendocument.spreadsheet")
            .expect("écriture");
        w.start_file("META-INF/manifest.xml", SimpleFileOptions::default())
            .expect("entrée");
        w.write_all(br#"<?xml version="1.0" encoding="UTF-8"?><manifest:manifest xmlns:manifest="urn:oasis:names:tc:opendocument:xmlns:manifest:1.0"><manifest:file-entry manifest:full-path="/" manifest:media-type="application/vnd.oasis.opendocument.spreadsheet"/><manifest:file-entry manifest:full-path="content.xml" manifest:media-type="text/xml"/></manifest:manifest>"#).expect("écriture");
        w.start_file("content.xml", SimpleFileOptions::default())
            .expect("entrée");
        w.write_all(content.as_bytes()).expect("écriture");
        w.finish().expect("fin").into_inner()
    }

    /// OG92 (relecture) : `.ods` de quelques octets qui déclare des millions de cases répétées : « trop gros », avant
    /// que `calamine` ne les développe ; répétitions de cases vides (fin de feuille) : lu.
    #[test]
    fn ods_with_millions_of_repeated_cells_is_too_big() {
        const HEAD: &str = r#"<?xml version="1.0" encoding="UTF-8"?><office:document-content xmlns:office="urn:oasis:names:tc:opendocument:xmlns:office:1.0" xmlns:table="urn:oasis:names:tc:opendocument:xmlns:table:1.0" xmlns:text="urn:oasis:names:tc:opendocument:xmlns:text:1.0"><office:body><office:spreadsheet><table:table table:name="F">"#;
        const TAIL: &str =
            "</table:table></office:spreadsheet></office:body></office:document-content>";
        let bomb = format!(
            r#"{HEAD}<table:table-row table:number-rows-repeated="10000"><table:table-cell table:number-columns-repeated="1000" office:value-type="float" office:value="1"><text:p>1</text:p></table:table-cell></table:table-row>{TAIL}"#
        );
        assert_eq!(read_book(&ods(&bomb)), Err(SheetError::TooBig));
        let tail = format!(
            r#"{HEAD}<table:table-row><table:table-cell office:value-type="string"><text:p>a</text:p></table:table-cell></table:table-row><table:table-row table:number-rows-repeated="1048575"><table:table-cell table:number-columns-repeated="1024"/></table:table-row>{TAIL}"#
        );
        let b = read_book(&ods(&tail)).expect("fin de feuille vide");
        assert_eq!(b.sheets[0].cells, vec!["a"]);
    }

    /// F24, HB-8, HB-17 : nombres à virgule et 15 chiffres, dates françaises (1900 et 1904), heures, durées, booléens,
    /// erreurs par leur code, texte tel quel (`\r\n` → `\n`).
    #[test]
    fn values_are_french_text() {
        use ExcelDateTimeType::{DateTime, TimeDelta};
        for (v, want) in [
            (42.0, "42"),
            (3.5, "3,5"),
            (0.1 + 0.2, "0,3"),
            (1.0 / 3.0, "0,333333333333333"),
            (-2.5, "-2,5"),
            (1e20, "100000000000000000000"),
            (123_456_789_012_345_680.0, "123456789012346000"),
            (-123_456_789_012_345_680.0, "-123456789012346000"),
            (1.234_567_890_123_456_8e15, "1234567890123460"),
            (0.0, "0"),
            (123_456_789.123_456, "123456789,123456"),
            // R6-7 : sous 1e-9, notation scientifique à 15 chiffres au plus.
            (0.1 + 0.2 - 0.3, "5,55111512312578E-17"),
            (-1.6e-19, "-1,6E-19"),
            // Tous les chiffres significatifs restent : 15 au plus.
            (1.234_567_890_123_45e-12, "1,23456789012345E-12"),
            (1e-10, "1E-10"),
            (1e-9, "0,000000001"),
        ] {
            assert_eq!(number_text(v), want, "{v}");
        }
        let dt = |v: f64, t: ExcelDateTimeType, b: bool| {
            value_text(&DataRef::DateTime(ExcelDateTime::new(v, t, b)))
        };
        assert_eq!(dt(46346.0, DateTime, false), "20/11/2026");
        assert_eq!(dt(46346.5, DateTime, false), "20/11/2026 12:00");
        assert_eq!(
            dt(46346.0 + 45296.0 / 86400.0, DateTime, false),
            "20/11/2026 12:34:56"
        );
        assert_eq!(dt(0.5, DateTime, false), "12:00");
        assert_eq!(dt(1.5 + 1.0 / 86400.0, TimeDelta, false), "36:00:01");
        assert_eq!(dt(44884.0, DateTime, true), "20/11/2026");
        assert_eq!(value_text(&DataRef::Bool(true)), "VRAI");
        assert_eq!(value_text(&DataRef::Bool(false)), "FAUX");
        assert_eq!(value_text(&DataRef::Error(CellErrorType::Name)), "#NAME?");
        assert_eq!(value_text(&DataRef::Int(-7)), "-7");
        assert_eq!(value_text(&DataRef::String("a\r\nb".into())), "a\nb");
        assert_eq!(value_text(&DataRef::SharedString("x")), "x");
        assert_eq!(
            value_text(&DataRef::DateTimeIso("2026-11-20T08:05:00".into())),
            "20/11/2026 08:05"
        );
        assert_eq!(
            value_text(&DataRef::DateTimeIso("2026-11-20".into())),
            "20/11/2026"
        );
        assert_eq!(
            value_text(&DataRef::DateTimeIso("10:30:15".into())),
            "10:30:15"
        );
        assert_eq!(value_text(&DataRef::DurationIso("PT1H".into())), "PT1H");
        assert_eq!(value_text(&DataRef::Empty), "");
    }

    /// F23, HB-14 : première feuille visible ; toutes cachées : la première.
    #[test]
    fn first_visible_sheet_is_read() {
        let ws = |name, hidden, t: &str| Ws {
            name,
            hidden,
            data: row(1, &[inline("A1", t)]),
            merges: &[],
        };
        let b = xlsx(
            &[
                ws("a", true, "caché"),
                ws("b", false, "vu"),
                ws("c", false, "autre"),
            ],
            &[],
        );
        assert_eq!(read_first_sheet(&b).expect("lecture").cells, vec!["vu"]);
        let b = xlsx(&[ws("a", true, "premier"), ws("b", true, "second")], &[]);
        assert_eq!(
            read_first_sheet(&b).expect("lecture").cells,
            vec!["premier"]
        );
    }

    /// F23, HB-15 : lignes et colonnes vides de tête et de queue retirées ; une cellule vide (chaîne vide) ne compte pas.
    #[test]
    fn used_rectangle_drops_empty_edges() {
        let data = [
            row(5, &[inline("C5", "a"), inline("D5", "b"), inline("H5", "")]),
            row(6, &[inline("D6", "c")]),
            row(9, &[inline("C9", "")]),
        ]
        .concat();
        let s = read_first_sheet(&one(data, &[])).expect("lecture");
        assert_eq!((s.rows, s.cols, s.source_rows, s.source_cols), (2, 2, 2, 2));
        assert_eq!(s.cells, vec!["a", "b", "", "c"]);
    }

    /// F22 : 70 colonnes non vides : 64 gardées, 70 comptées.
    #[test]
    fn wide_sheet_is_cut_at_64_columns_and_counted() {
        let cells: Vec<String> = (0..70)
            .map(|c| inline(&format!("{}1", letters(c)), "x"))
            .collect();
        let s = read_first_sheet(&one(row(1, &cells), &[])).expect("lecture");
        assert_eq!(
            (s.rows, s.cols, s.source_rows, s.source_cols),
            (1, 64, 1, 70)
        );
    }

    /// F22, HB-13 : texte coupé à 2 000 caractères, suivi de « … », signalé une fois.
    #[test]
    fn long_text_is_cut_at_2000_chars() {
        let long = "é".repeat(2001);
        let s = read_first_sheet(&one(
            row(1, &[inline("A1", &long), inline("B1", "court")]),
            &[],
        ))
        .expect("lecture");
        assert!(s.cut_cells);
        assert_eq!(s.cells[0].chars().count(), 2001);
        assert!(s.cells[0].ends_with('…'));
        assert_eq!(s.cells[1], "court");
    }

    /// HB-16 : une fusion qui dépasse le rectangle gardé (au-delà de la 64e ligne) est retirée ; une dedans reste.
    #[test]
    fn merges_outside_the_kept_rectangle_are_dropped() {
        let data: String = (1..=70u32)
            .map(|r| {
                row(
                    r,
                    &[inline(&format!("A{r}"), "x"), inline(&format!("B{r}"), "y")],
                )
            })
            .collect();
        let s = read_first_sheet(&one(data, &["A1:B1", "A64:A65"])).expect("lecture");
        assert_eq!(s.merges, vec![[0, 0, 1, 2]]);
    }

    /// F28 : feuille sans valeur : `Empty`, message « la première feuille est vide ».
    #[test]
    fn empty_sheet_is_empty() {
        let e = read_first_sheet(&one(String::new(), &[])).expect_err("vide");
        assert_eq!(e, SheetError::Empty);
        assert_eq!(e.to_string(), EMPTY_SHEET);
    }

    /// F22, Review Focus 4 : une partie lue en entier qui déclare plus de 64 Mio décompressés : refus avant `calamine`.
    #[test]
    fn declared_zip_bomb_is_refused() {
        let mut w = ZipWriter::new(Cursor::new(Vec::new()));
        let o = SimpleFileOptions::default().compression_method(CompressionMethod::Stored);
        w.start_file("xl/sharedStrings.xml", o).expect("entrée");
        let chunk = vec![b' '; 1 << 20];
        for _ in 0..64 {
            w.write_all(&chunk).expect("écriture");
        }
        w.write_all(b" ").expect("écriture");
        let bytes = w.finish().expect("fin").into_inner();
        let e = read_first_sheet(&bytes).expect_err("bombe");
        assert_eq!(e, SheetError::TooBig);
        assert_eq!(e.to_string(), TOO_BIG);
    }

    /// Classeur dont `_rels/.rels` désigne `data/workbook.xml` (chemin non standard, suivi par `calamine`), avec ses
    /// chaînes partagées dans `data/sharedStrings.xml`, écrites telles quelles (`Stored`).
    fn relocated(shared_body: &[u8]) -> Vec<u8> {
        let mut w = ZipWriter::new(Cursor::new(Vec::new()));
        let o = SimpleFileOptions::default().compression_method(CompressionMethod::Stored);
        let mut put = |name: &str, body: &[u8]| {
            w.start_file(name, o).expect("entrée");
            w.write_all(body).expect("écriture");
        };
        put(
            "[Content_Types].xml",
            br#"<?xml version="1.0" encoding="UTF-8"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/></Types>"#,
        );
        put(
            "_rels/.rels",
            format!(
                r#"<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="{PKG}"><Relationship Id="rId1" Type="{REL}/officeDocument" Target="data/workbook.xml"/></Relationships>"#
            )
            .as_bytes(),
        );
        put(
            "data/workbook.xml",
            format!(
                r#"<?xml version="1.0" encoding="UTF-8"?><workbook xmlns="{NS}" xmlns:r="{REL}"><sheets><sheet name="F" sheetId="1" r:id="rId1"/></sheets></workbook>"#
            )
            .as_bytes(),
        );
        put(
            "data/_rels/workbook.xml.rels",
            format!(
                r#"<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="{PKG}"><Relationship Id="rId1" Type="{REL}/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rIdT" Type="{REL}/sharedStrings" Target="sharedStrings.xml"/></Relationships>"#
            )
            .as_bytes(),
        );
        put(
            "data/worksheets/sheet1.xml",
            format!(
                r#"<?xml version="1.0" encoding="UTF-8"?><worksheet xmlns="{NS}"><sheetData>{}</sheetData></worksheet>"#,
                row(1, &[shared("A1", 0)])
            )
            .as_bytes(),
        );
        put("data/sharedStrings.xml", shared_body);
        w.finish().expect("fin").into_inner()
    }

    /// F22, PC3 (constat T13) : la garde ne lit pas les noms des parties ; `calamine` suit `_rels/.rels` jusqu'à
    /// `data/`, où une partie de 64 Mio + 1 déclarés est refusée comme sous `xl/`.
    #[test]
    fn zip_bomb_under_a_non_standard_path_is_refused() {
        let small = format!(
            r#"<?xml version="1.0" encoding="UTF-8"?><sst xmlns="{NS}" count="1" uniqueCount="1"><si><t>déplacé</t></si></sst>"#
        );
        let s = read_first_sheet(&relocated(small.as_bytes())).expect("chemin non standard suivi");
        assert_eq!(s.cells, vec!["déplacé"]);
        let mut big = small.into_bytes();
        big.resize(MAX_PART_BYTES as usize + 1, b' ');
        let e = read_first_sheet(&relocated(&big)).expect_err("bombe sous data/");
        assert_eq!(e, SheetError::TooBig);
    }

    /// PC3 (constat T13) : chaque entrée bornée, puis leur somme, quels que soient leurs noms.
    #[test]
    fn declared_sizes_are_bounded_one_by_one_and_summed() {
        let mut w = ZipWriter::new(Cursor::new(Vec::new()));
        let o = SimpleFileOptions::default().compression_method(CompressionMethod::Stored);
        for name in ["a/un.bin", "b/deux.xml"] {
            w.start_file(name, o).expect("entrée");
            w.write_all(&[b' '; 600]).expect("écriture");
        }
        let bytes = w.finish().expect("fin").into_inner();
        assert_eq!(guard_within(&bytes, 600, 1200), Ok(()));
        assert_eq!(guard_within(&bytes, 599, 1200), Err(SheetError::TooBig));
        assert_eq!(guard_within(&bytes, 600, 1199), Err(SheetError::TooBig));
    }

    /// DAB4, S4 : en-tête ZIP puis octets corrompus : `Unreadable`, jamais de panique en natif.
    #[test]
    fn corrupted_zip_is_unreadable() {
        let mut bytes = vec![0x50, 0x4b, 0x03, 0x04];
        bytes.extend((0..200u32).map(|i| (i * 37 % 251) as u8));
        let e = read_first_sheet(&bytes).expect_err("corrompu");
        assert!(matches!(e, SheetError::Unreadable(_)));
        assert!(e.to_string().starts_with("classeur illisible"), "{e}");
    }

    /// F32 : les trois `.xlsx` d'exemple, s'ils existent (`~/telechargements-roomboard/`) ; lancé à la main :
    /// `cargo test -p roomboard-formats real_examples -- --ignored`.
    #[test]
    #[ignore]
    fn real_examples_read_within_bounds() {
        let dir = PathBuf::from(std::env::var("HOME").unwrap_or_default())
            .join("telechargements-roomboard");
        let Ok(entries) = std::fs::read_dir(&dir) else {
            return;
        };
        for e in entries.flatten() {
            let p = e.path();
            if p.extension().and_then(|x| x.to_str()) != Some("xlsx") {
                continue;
            }
            let s = read_first_sheet(&std::fs::read(&p).expect("lecture"))
                .expect("première feuille sans erreur");
            assert!(s.rows <= 64 && s.cols <= 64, "{}", p.display());
            assert_eq!(s.cells.len(), (s.rows * s.cols) as usize);
        }
    }

    /// R6-6 : peu de cases valuées mais un rectangle immense entre elles (lignes vides développées par `calamine`).
    #[test]
    fn ods_with_a_huge_area_between_valued_cells_is_too_big() {
        const HEAD: &str = r#"<?xml version="1.0" encoding="UTF-8"?><office:document-content xmlns:office="urn:oasis:names:tc:opendocument:xmlns:office:1.0" xmlns:table="urn:oasis:names:tc:opendocument:xmlns:table:1.0" xmlns:text="urn:oasis:names:tc:opendocument:xmlns:text:1.0"><office:body><office:spreadsheet><table:table table:name="F">"#;
        const TAIL: &str =
            "</table:table></office:spreadsheet></office:body></office:document-content>";
        let cell = r#"<table:table-cell office:value-type="float" office:value="1"><text:p>1</text:p></table:table-cell>"#;
        let row = format!("<table:table-row>{}</table:table-row>", cell.repeat(17));
        let gap = |n: u32| {
            format!(
                r#"<table:table-row table:number-rows-repeated="{n}"><table:table-cell table:number-columns-repeated="17"/></table:table-row>"#
            )
        };
        let book = |n: u32| read_book(&ods(&format!("{HEAD}{row}{}{row}{TAIL}", gap(n))));
        assert_eq!(book(3_000_000).map(|_| ()), Err(SheetError::TooBig));
        assert!(book(1_000).is_ok());
    }

    /// PR 236 : 20 colonnes et une case tout en bas restent lues ; les colonnes vides à gauche comptent, `calamine` les
    /// empile depuis la colonne 0.
    #[test]
    fn ods_area_counts_from_column_zero() {
        const HEAD: &str = r#"<?xml version="1.0" encoding="UTF-8"?><office:document-content xmlns:office="urn:oasis:names:tc:opendocument:xmlns:office:1.0" xmlns:table="urn:oasis:names:tc:opendocument:xmlns:table:1.0" xmlns:text="urn:oasis:names:tc:opendocument:xmlns:text:1.0"><office:body><office:spreadsheet><table:table table:name="F">"#;
        const TAIL: &str =
            "</table:table></office:spreadsheet></office:body></office:document-content>";
        let cell = r#"<table:table-cell office:value-type="float" office:value="1"><text:p>1</text:p></table:table-cell>"#;
        let skip = |n: u32| format!(r#"<table:table-cell table:number-columns-repeated="{n}"/>"#);
        let row = |cells: String| format!("<table:table-row>{cells}</table:table-row>");
        let gap = r#"<table:table-row table:number-rows-repeated="1048574"><table:table-cell/></table:table-row>"#;
        let read = |first: String, last: String| {
            read_book(&ods(&format!(
                "{HEAD}{}{gap}{}{TAIL}",
                row(first),
                row(last)
            )))
            .map(|_| ())
        };
        assert_eq!(read(cell.repeat(20), cell.to_string()), Ok(()));
        let far = format!("{}{cell}", skip(100));
        assert_eq!(read(far.clone(), far), Err(SheetError::TooBig));
    }
}
