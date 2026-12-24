//! Liaison wasm-bindgen du second module Wasm (R8, DAR1) : conteneur `.roomboard` (`container::Reader`, `container::Writer`,
//! chargé par la page au premier besoin, R10) et feuilles d'un classeur (`sheet::read_book`, C10b, OG92, lues
//! dans un Worker jetable, DAB4) ; pages vectorielles en PDF (`pdf::write_pages`, C12, PF22, Worker jetable). Chaque
//! fonction exposée délègue à une fonction `_inner` sans JsValue, seule testée en natif (hors wasm32, tout appel à JS
//! panique).
//! C13 (DA2) : tableaux `.iwb` et `.ubz` (`BoardReader`, `write_board_xml`), lus et écrits dans un Worker jetable ;
//! `.notebook` lu seulement (lot 2, N2), pages dans l'ordre du manifeste (`notebook_order`, N6).
//! C5 (U30, I17) ; C6b (B17) : calculs de pixels sans état (`image_transparent`, `image_adjust`, `image_flood_fill`) pour le Worker de pixels.
use roomboard_core::format::Parts;
use roomboard_formats::board::{self, BoardList, Dialect};
use roomboard_formats::container::{self, AssetBytes};
use roomboard_formats::flipchart;
use roomboard_formats::pdf::{missing_pages, write_pages, DisplayList, ImageInput};
use roomboard_formats::pixels::{self, Transparent};
use wasm_bindgen::prelude::*;

/// Fichier lu : manifeste, `document.ybin`, puis les assets un par un (`next`, `bytes`) et les avertissements en français
/// (K11). OS12 (H16) : un seul asset est décompressé à la fois, et le fichier n'est pas recopié.
#[wasm_bindgen]
pub struct ContainerReader {
    reader: container::Reader<Vec<u8>>,
    bytes: Vec<u8>,
}

impl ContainerReader {
    /// Le message d'erreur est le `Display` du cœur.
    pub fn open_inner(file: Vec<u8>) -> Result<ContainerReader, String> {
        Ok(ContainerReader {
            reader: container::Reader::new(file).map_err(|e| e.to_string())?,
            bytes: Vec::new(),
        })
    }
}

#[wasm_bindgen]
impl ContainerReader {
    /// Lève une Error au message du cœur (« ce fichier n'est pas un document RoomBoard », « … endommagé : … »).
    pub fn open(file: Vec<u8>) -> Result<ContainerReader, JsError> {
        Self::open_inner(file).map_err(|m| JsError::new(&m))
    }
    pub fn manifest(&self) -> Vec<u8> {
        self.reader.parts().manifest.clone()
    }
    pub fn ybin(&self) -> Vec<u8> {
        self.reader.parts().ybin.clone()
    }
    /// Lit l'asset suivant et rend son empreinte ; ses octets par `bytes`. Rien : tout est lu.
    pub fn next_asset(&mut self) -> Option<String> {
        let (id, bytes) = self.reader.next_asset()?;
        self.bytes = bytes;
        Some(id)
    }
    /// Octets de l'asset que `next_asset` vient de nommer, rendus une fois.
    pub fn bytes(&mut self) -> Vec<u8> {
        std::mem::take(&mut self.bytes)
    }
    /// Complets quand `next_asset` ne rend plus rien.
    pub fn warnings(&self) -> Vec<String> {
        self.reader.warnings().to_vec()
    }
}

/// Écrit un `.roomboard` un asset à la fois (OS12, H16) : les morceaux rendus, mis bout à bout, sont le document. Une
/// Error arrête l'écriture : ce qui a été rendu avant ne vaut rien.
#[wasm_bindgen]
pub struct ContainerWriter(container::Writer);

#[wasm_bindgen]
impl ContainerWriter {
    pub fn open(manifest: Vec<u8>, ybin: Vec<u8>) -> Result<ContainerWriter, JsError> {
        container::Writer::new(&Parts { manifest, ybin })
            .map(ContainerWriter)
            .map_err(|e| JsError::new(&e.to_string()))
    }
    /// Assets dans l'ordre de leurs empreintes, chacun une fois.
    pub fn add(&mut self, id: &str, mime: &str, bytes: &[u8]) -> Result<Vec<u8>, JsError> {
        self.0
            .add(&AssetBytes { id, mime, bytes })
            .map_err(|e| JsError::new(&e.to_string()))
    }
    pub fn finish(self) -> Result<Vec<u8>, JsError> {
        self.0.finish().map_err(|e| JsError::new(&e.to_string()))
    }
}

/// Octets bout à bout découpés par `sizes` ; la somme doit faire le compte .
fn split<'a>(bytes: &'a [u8], sizes: &[u32], what: &str) -> Result<Vec<&'a [u8]>, String> {
    let total: u64 = sizes.iter().map(|&s| u64::from(s)).sum();
    if total != bytes.len() as u64 {
        return Err(format!(
            "{what} incohérentes : {total} octets annoncés, {} reçus",
            bytes.len()
        ));
    }
    let mut at = 0usize;
    Ok(sizes
        .iter()
        .map(|&s| {
            let part = &bytes[at..at + s as usize];
            at += s as usize;
            part
        })
        .collect())
}

/// Pages vectorielles (C12, PF22) : flux d'opérations, textes, polices et images bout à bout ; le PDF écrit.
pub fn write_pdf_pages_inner(
    ops: &[f32],
    texts: Vec<String>,
    fonts: &[u8],
    font_sizes: &[u32],
    images: &[u8],
    image_sizes: &[u32],
) -> Result<Vec<u8>, String> {
    let fonts = split(fonts, font_sizes, "polices")?;
    let images: Vec<ImageInput<'_>> = split(images, image_sizes, "images")?
        .into_iter()
        .map(|bytes| ImageInput { bytes })
        .collect();
    write_pages(
        &DisplayList {
            ops: ops.to_vec(),
            texts,
        },
        &fonts,
        &images,
    )
    .map_err(|e| e.to_string())
}

/// Lève une Error au message de `PdfWriteError` (« liste d'opérations invalide : … », « police 0 illisible… »).
#[wasm_bindgen]
pub fn write_pdf_pages(
    ops: &[f32],
    texts: Vec<String>,
    fonts: &[u8],
    font_sizes: Vec<u32>,
    images: &[u8],
    image_sizes: Vec<u32>,
) -> Result<Vec<u8>, JsError> {
    write_pdf_pages_inner(ops, texts, fonts, &font_sizes, images, &image_sizes)
        .map_err(|m| JsError::new(&m))
}

/// Pages du flux (rangs) dont un texte porte un caractère absent de sa police (OS5, R6-3) : un carré vide dans le PDF.
#[wasm_bindgen]
pub fn pdf_missing_pages(
    ops: &[f32],
    texts: Vec<String>,
    fonts: &[u8],
    font_sizes: Vec<u32>,
) -> Result<Vec<u32>, JsError> {
    let ops = ops.to_vec();
    let fonts = split(fonts, &font_sizes, "polices").map_err(|m| JsError::new(&m))?;
    missing_pages(&DisplayList { ops, texts }, &fonts).map_err(|e| JsError::new(&e.to_string()))
}

/// Tableau lu (C13, D1, D6) : flux BoardList d'un `content.xml`, d'un `.iwb` en SVG brut ou d'une page `.ubz`.
#[wasm_bindgen]
pub struct BoardReader {
    list: BoardList,
}

fn unknown_format(s: &str) -> String {
    format!("format de tableau inconnu : {s}")
}

fn dialect_of(s: &str) -> Result<Dialect, String> {
    Dialect::parse(s).ok_or_else(|| unknown_format(s))
}

impl BoardReader {
    /// `board::read_svg` ; le message d'erreur est le `Display` de `BoardError`.
    pub fn open_inner(xml: &[u8], dialect: &str, first_page: u32) -> Result<BoardReader, String> {
        let d = dialect_of(dialect)?;
        board::read_svg(xml, d, first_page)
            .map(|list| BoardReader { list })
            .map_err(|e| e.to_string())
    }
}

#[wasm_bindgen]
impl BoardReader {
    /// Lève une Error : « fichier endommagé : … », « fichier de tableau trop gros (plus de 100 000 éléments) »,
    /// « format de tableau inconnu : … ».
    pub fn open(xml: &[u8], dialect: &str, first_page: u32) -> Result<BoardReader, JsError> {
        Self::open_inner(xml, dialect, first_page).map_err(|m| JsError::new(&m))
    }
    pub fn ops(&self) -> Vec<f32> {
        self.list.ops.clone()
    }
    pub fn texts(&self) -> Vec<String> {
        self.list.texts.clone()
    }
    pub fn warnings(&self) -> Vec<String> {
        self.list.warnings.clone()
    }
}

/// Paperboard `.flipchart` lu (C13 lot 3) : entrées `.in`, `.io`, `.ir` et `version` du conteneur Bamboo, images par
/// leur seul nom (octets vides, DA4 : `flipchartSources`).
#[wasm_bindgen]
pub struct FlipchartReader {
    list: BoardList,
}

impl FlipchartReader {
    /// Entrée i = `data[ends[i-1]..ends[i]]` ; bornes incohérentes : « fichier endommagé : … ».
    pub fn open_inner(
        names: &[String],
        data: &[u8],
        ends: &[u32],
    ) -> Result<FlipchartReader, String> {
        let bad = || "fichier endommagé : bornes des entrées invalides".to_string();
        if names.len() != ends.len() {
            return Err(bad());
        }
        let mut entries: Vec<(&str, &[u8])> = Vec::with_capacity(names.len());
        let mut start = 0usize;
        for (name, &end) in names.iter().zip(ends) {
            let end = end as usize;
            let bytes = data.get(start..end).ok_or_else(bad)?;
            entries.push((name.as_str(), bytes));
            start = end;
        }
        flipchart::read(&entries, 1)
            .map(|list| FlipchartReader { list })
            .map_err(|e| e.to_string())
    }
}

#[wasm_bindgen]
impl FlipchartReader {
    /// Lève une Error : « fichier endommagé : … » ou « fichier de tableau trop gros (plus de 100 000 éléments) ».
    pub fn open(names: Vec<String>, data: &[u8], ends: &[u32]) -> Result<FlipchartReader, JsError> {
        Self::open_inner(&names, data, ends).map_err(|m| JsError::new(&m))
    }
    pub fn ops(&self) -> Vec<f32> {
        self.list.ops.clone()
    }
    pub fn texts(&self) -> Vec<String> {
        self.list.texts.clone()
    }
    pub fn warnings(&self) -> Vec<String> {
        self.list.warnings.clone()
    }
}

/// Ordre des pages d'un `.notebook` (C13 lot 2, N6) : `href` de la ressource `pages` de `imsmanifest.xml`, lus par le
/// Rust (D16) ; aucune ressource `pages` : liste vide (repli sur l'ordre des noms, `notebookOrder` de `board-reader.ts`).
pub fn notebook_order_inner(manifest: &[u8]) -> Result<Vec<String>, String> {
    board::notebook_order(manifest).map_err(|e| e.to_string())
}

/// Lève une Error au message de `BoardError` (« fichier endommagé : … »).
#[wasm_bindgen]
pub fn notebook_order(manifest: &[u8]) -> Result<Vec<String>, JsError> {
    notebook_order_inner(manifest).map_err(|m| JsError::new(&m))
}

/// Copie au format (C13, D18) : `[chemin, xml, …]` ; `iwb` : `content.xml` ; `ubz` : `page001.svg`… puis `metadata.rdf`.
pub fn write_board_xml_inner(
    ops: &[f32],
    texts: Vec<String>,
    format: &str,
) -> Result<Vec<String>, String> {
    let d = dialect_of(format)?;
    // Import seul (N2) : aucune copie `.notebook`, refus avant la copie des opérations.
    if d == Dialect::Notebook {
        return Err(unknown_format(format));
    }
    let list = BoardList {
        ops: ops.to_vec(),
        texts,
        warnings: Vec::new(),
    };
    match d {
        Dialect::Iwb => Ok(vec![
            "content.xml".to_string(),
            board::write_iwb(&list).map_err(|e| e.to_string())?,
        ]),
        Dialect::Ubz => {
            let pages = board::write_ubz_pages(&list).map_err(|e| e.to_string())?;
            let mut out = Vec::with_capacity(2 * pages.len() + 2);
            let count = pages.len();
            for (i, xml) in pages.into_iter().enumerate() {
                out.push(format!("page{:03}.svg", i + 1));
                out.push(xml);
            }
            out.push("metadata.rdf".to_string());
            out.push(board::ubz_metadata(count));
            Ok(out)
        }
        // Garde-fou : déjà refusé plus haut, avant la copie.
        Dialect::Notebook => Err(unknown_format(format)),
    }
}

/// Lève une Error au message de `BoardError` (« liste de tableau invalide : … ») ou « format de tableau inconnu : … ».
#[wasm_bindgen]
pub fn write_board_xml(
    ops: &[f32],
    texts: Vec<String>,
    format: &str,
) -> Result<Vec<String>, JsError> {
    write_board_xml_inner(ops, texts, format).map_err(|m| JsError::new(&m))
}

/// Couleur rendue transparente (C5, I17) : `px` RGBA modifié sur place ; le message d'erreur est le `Display` de
/// `PixelError`.
pub fn image_transparent_inner(
    px: &mut [u8],
    w: u32,
    h: u32,
    t: &Transparent,
) -> Result<(), String> {
    pixels::transparent_color(px, w, h, t).map_err(|e| e.to_string())
}

/// OG23 (T10) : baguette depuis le point touché `seed` (pixels de `px`) ; seule la zone jointe à ce point s'efface.
pub fn image_transparent_seed_inner(
    px: &mut [u8],
    w: u32,
    h: u32,
    t: &Transparent,
    seed: (u32, u32),
) -> Result<(), String> {
    pixels::transparent_color_from(px, w, h, t, Some(seed)).map_err(|e| e.to_string())
}

pub fn image_adjust_inner(px: &mut [u8], brightness: i8, contrast: i8) {
    pixels::adjust(px, brightness, contrast);
}

pub fn image_flood_fill_inner(
    px: &mut [u8],
    w: u32,
    h: u32,
    seed: (u32, u32),
    tolerance: u8,
    paint: Option<[u8; 3]>,
) -> Result<u32, String> {
    pixels::flood_fill(px, w, h, seed, tolerance, paint).map_err(|e| e.to_string())
}

/// C5 (I17) : sans état ; `px` revient modifié côté JS (copie rendue par wasm-bindgen).
#[wasm_bindgen]
#[allow(clippy::too_many_arguments)]
pub fn image_transparent(
    px: &mut [u8],
    w: u32,
    h: u32,
    r: u8,
    g: u8,
    b: u8,
    tolerance: u8,
    soft: u8,
    contiguous: bool,
) -> Result<(), JsError> {
    let t = Transparent {
        rgb: [r, g, b],
        tolerance,
        soft,
        contiguous,
    };
    image_transparent_inner(px, w, h, &t).map_err(|m| JsError::new(&m))
}

/// OG23 (T10) : sans état, comme `image_transparent`, depuis le point (`x`, `y`) du bitmap ; le mode contigu est ignoré.
#[wasm_bindgen]
#[allow(clippy::too_many_arguments)]
pub fn image_transparent_seed(
    px: &mut [u8],
    w: u32,
    h: u32,
    r: u8,
    g: u8,
    b: u8,
    tolerance: u8,
    soft: u8,
    x: u32,
    y: u32,
) -> Result<(), JsError> {
    let t = Transparent {
        rgb: [r, g, b],
        tolerance,
        soft,
        contiguous: false,
    };
    image_transparent_seed_inner(px, w, h, &t, (x, y)).map_err(|m| JsError::new(&m))
}

#[wasm_bindgen]
pub fn image_adjust(px: &mut [u8], brightness: i8, contrast: i8) {
    image_adjust_inner(px, brightness, contrast);
}

/// Pot sur une image (C6b, B17) : `clear` efface la zone (`r`, `g`, `b` ignorés), sinon peinture opaque ; rend le
/// nombre de pixels changés ; `px` revient modifié côté JS.
#[wasm_bindgen]
#[allow(clippy::too_many_arguments)]
pub fn image_flood_fill(
    px: &mut [u8],
    w: u32,
    h: u32,
    x: u32,
    y: u32,
    tolerance: u8,
    r: u8,
    g: u8,
    b: u8,
    clear: bool,
) -> Result<u32, JsError> {
    let paint = (!clear).then_some([r, g, b]);
    image_flood_fill_inner(px, w, h, (x, y), tolerance, paint).map_err(|m| JsError::new(&m))
}

/// Classeur (C10b, F23, OG92) : feuilles gardées, une courante (la première à l'ouverture, `select` en change) ;
/// grille de textes, fusions en quadruplets, dimensions de la source, nom, largeurs et styles de la feuille courante.
#[wasm_bindgen]
pub struct SheetReader {
    book: roomboard_formats::sheet::Book,
    at: usize,
}

/// Bit de présence d'une couleur dans `looks` (`0x1RRGGBB`) ; 0 : aucune.
pub const LOOK_COLOR_SET: u32 = 0x0100_0000;

impl SheetReader {
    /// `sheet::read_book` ; le message d'erreur est le `Display` de `SheetError`.
    pub fn open_inner(bytes: &[u8]) -> Result<SheetReader, String> {
        roomboard_formats::sheet::read_book(bytes)
            .map(|book| SheetReader { book, at: 0 })
            .map_err(|e| e.to_string())
    }

    fn sheet(&self) -> &roomboard_formats::sheet::Sheet {
        &self.book.sheets[self.at]
    }
}

#[wasm_bindgen]
impl SheetReader {
    /// Lève une Error : « le classeur est vide », « classeur trop gros pour un import en valeurs »,
    /// « classeur illisible : … ».
    pub fn open(bytes: &[u8]) -> Result<SheetReader, JsError> {
        Self::open_inner(bytes).map_err(|m| JsError::new(&m))
    }
    /// OG92 : feuilles gardées (au moins une).
    pub fn count(&self) -> u32 {
        self.book.sheets.len() as u32
    }
    /// OG92 : feuille courante ; un rang hors des feuilles est ramené à la dernière.
    pub fn select(&mut self, i: u32) {
        self.at = (i as usize).min(self.book.sheets.len() - 1);
    }
    /// OG92 : feuilles visibles du fichier ; vrai si certaines restent non lues (au-delà de `MAX_SHEETS`).
    pub fn source_sheets(&self) -> u32 {
        self.book.source_sheets
    }
    pub fn cut_sheets(&self) -> bool {
        self.book.cut_sheets
    }
    pub fn name(&self) -> String {
        self.sheet().name.clone()
    }
    pub fn rows(&self) -> u32 {
        self.sheet().rows
    }
    pub fn cols(&self) -> u32 {
        self.sheet().cols
    }
    pub fn cells(&self) -> Vec<String> {
        self.sheet().cells.clone()
    }
    /// `[ligne, colonne, lignes, colonnes]` bout à bout.
    pub fn merges(&self) -> Vec<u32> {
        self.sheet().merges.iter().flatten().copied().collect()
    }
    pub fn source_rows(&self) -> u32 {
        self.sheet().source_rows
    }
    pub fn source_cols(&self) -> u32 {
        self.sheet().source_cols
    }
    pub fn cut_cells(&self) -> bool {
        self.sheet().cut_cells
    }
    /// OG92 : largeur de chaque colonne en pixels d'Excel ; vide si non lue.
    pub fn widths(&self) -> Vec<f64> {
        self.sheet().widths.clone()
    }
    /// OG92 : styles en quadruplets `[rang, drapeaux, fond, couleur]` ; drapeaux : 1 gras, 2 italique, 4 souligné,
    /// 8 centré, 16 à droite (ceux d'`ImportTable`) ; couleurs `LOOK_COLOR_SET | 0xRRGGBB`, 0 : aucune.
    pub fn looks(&self) -> Vec<u32> {
        use roomboard_core::table::look_flag_bits::*;
        use roomboard_formats::sheet::{ALIGN_CENTER, ALIGN_RIGHT};
        let color = |c: Option<u32>| c.map_or(0, |v| LOOK_COLOR_SET | v);
        let bit = |on: bool, b: u32| if on { b } else { 0 };
        self.sheet()
            .looks
            .iter()
            .flat_map(|l| {
                let k = l.look;
                let flags = bit(k.bold, BOLD)
                    | bit(k.italic, ITALIC)
                    | bit(k.underline, UNDERLINE)
                    | bit(k.align == ALIGN_CENTER, CENTER)
                    | bit(k.align == ALIGN_RIGHT, RIGHT);
                [l.at, flags, color(k.fill), color(k.color)]
            })
            .collect()
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use roomboard_core::document::Document;
    use roomboard_core::format::{self, SaveMeta};
    use roomboard_formats::container::sha256_hex;

    fn meta() -> SaveMeta {
        SaveMeta {
            app_version: "0.1.0".into(),
            now: "2026-11-20T00:00:00Z".into(),
            created: None,
        }
    }

    fn doc() -> Document {
        let mut d = Document::blank();
        d.add_page();
        d
    }

    #[test]
    fn write_pdf_pages_inner_splits_fonts_and_images() {
        let font: &[u8] =
            include_bytes!("../../roomboard-formats/tests/fixtures/LiberationSans-Regular.ttf");
        let ops = [
            1.0, 100.0, 100.0, 7.0, 1.0, 0.0, 0.0, 1.0, 0.0, 0.0, 0.0, 0.0, 0.0, 1.0, 12.0, 5.0,
            5.0, 0.0, 0.0, 0.0,
        ];
        let pdf =
            write_pdf_pages_inner(&ops, vec!["a".into()], font, &[font.len() as u32], &[], &[])
                .expect("PDF");
        assert!(pdf.starts_with(b"%PDF-"));
        let err = write_pdf_pages_inner(&ops, vec!["a".into()], font, &[3], &[], &[])
            .expect_err("tailles fausses");
        assert!(err.starts_with("polices incohérentes"), "{err}");
        let err = write_pdf_pages_inner(
            &ops,
            vec!["a".into()],
            font,
            &[font.len() as u32],
            b"abc",
            &[2],
        )
        .expect_err("images");
        assert!(err.starts_with("images incohérentes"), "{err}");
        let err = write_pdf_pages_inner(&ops, vec!["a".into()], &[], &[], &[], &[])
            .expect_err("police absente");
        assert_eq!(err, "police 0 illisible ou absente");
    }

    #[test]
    fn reader_gives_parts_then_each_asset_once() {
        let parts = format::save_parts(&doc(), &meta()).expect("parts");
        let png = b"\x89PNG\r\n\x1a\nfaux".to_vec();
        let id = sha256_hex(&png);
        let asset = AssetBytes {
            id: &id,
            mime: "image/png",
            bytes: &png,
        };
        let file = container::write(&parts, &[asset]).expect("écrit");
        let mut r = ContainerReader::open_inner(file).expect("lu");
        assert_eq!((r.manifest(), r.ybin()), (parts.manifest, parts.ybin));
        assert_eq!((r.next_asset(), r.bytes()), (Some(id), png));
        assert_eq!((r.next_asset(), r.bytes()), (None, Vec::new()));
        assert!(r.warnings().is_empty());
    }

    #[test]
    fn garbage_is_not_roomboard() {
        assert_eq!(
            ContainerReader::open_inner(b"pas un zip".to_vec()).err(),
            Some("ce fichier n'est pas un document RoomBoard".to_string())
        );
    }

    #[test]
    fn sheet_reader_open_inner_reads_the_fixture_and_refuses_garbage() {
        let r = SheetReader::open_inner(include_bytes!(
            "../../roomboard-formats/tests/fixtures/valeurs.xlsx"
        ))
        .expect("lecture");
        assert_eq!(
            (
                r.rows(),
                r.cols(),
                r.source_rows(),
                r.source_cols(),
                r.cut_cells()
            ),
            (64, 6, 70, 6, false)
        );
        assert_eq!(r.merges(), vec![1, 0, 1, 2]);
        assert_eq!(r.cells()[2], "3,5");
        let Err(e) = SheetReader::open_inner(&[0x50, 0x4b, 3, 4, 1, 2, 3]) else {
            panic!("refus attendu");
        };
        assert!(e.starts_with("classeur illisible"), "{e}");
    }

    /// OG92 : feuilles de `tableur.xlsx` par `select`, nom, largeurs, styles en quadruplets ; `.xls` en valeurs.
    #[test]
    fn sheet_reader_selects_each_sheet_with_its_looks() {
        let mut r = SheetReader::open_inner(include_bytes!(
            "../../roomboard-formats/tests/fixtures/tableur.xlsx"
        ))
        .expect("lecture");
        assert_eq!(
            (r.count(), r.source_sheets(), r.cut_sheets()),
            (2, 2, false)
        );
        assert_eq!((r.name(), r.rows(), r.cols()), ("Notes".to_string(), 5, 3));
        assert_eq!(r.widths(), vec![159.0, 75.0, 103.0]);
        let looks = r.looks();
        assert_eq!(&looks[0..4], &[0, 1 | 8, LOOK_COLOR_SET | 0xddebf7, 0]);
        r.select(1);
        assert_eq!(
            (r.name(), r.cells()[1].clone()),
            ("Absences".to_string(), "Absences".to_string())
        );
        r.select(9);
        assert_eq!(r.name(), "Absences");
        let x = SheetReader::open_inner(include_bytes!(
            "../../roomboard-formats/tests/fixtures/tableur.xls"
        ))
        .expect("xls");
        assert_eq!(
            (x.count(), x.cells()[0].clone()),
            (2, "Relevé de notes".to_string())
        );
        // En valeurs : seuls les alignements « Standard » des nombres (à droite), ni fond ni gras.
        assert!(x.looks().as_chunks::<4>().0.iter().all(|[_, f, fill, _]| *f
            == roomboard_core::table::look_flag_bits::RIGHT
            && *fill == 0));
    }

    /// OG23 (T10) : 3 × 1 blanc, rouge, blanc ; départ (2, 0) : seul le pixel de droite s'efface.
    #[test]
    fn image_transparent_seed_inner_clears_from_the_point() {
        let t = roomboard_formats::pixels::Transparent {
            rgb: [255, 255, 255],
            tolerance: 10,
            soft: 0,
            contiguous: false,
        };
        let mut px = vec![255, 255, 255, 255, 220, 38, 38, 255, 255, 255, 255, 255];
        image_transparent_seed_inner(&mut px, 3, 1, &t, (2, 0)).expect("calcul");
        assert_eq!((px[3], px[7], px[11]), (255, 255, 0));
        assert!(image_transparent_seed_inner(&mut px, 2, 1, &t, (0, 0)).is_err());
    }

    #[test]
    fn image_transparent_inner_clears_white_and_refuses_bad_size() {
        let t = roomboard_formats::pixels::Transparent {
            rgb: [255, 255, 255],
            tolerance: 10,
            soft: 0,
            contiguous: false,
        };
        let mut px = vec![255, 255, 255, 255, 0, 0, 0, 255];
        image_transparent_inner(&mut px, 2, 1, &t).expect("calcul");
        assert_eq!(px, vec![255, 255, 255, 0, 0, 0, 0, 255]);
        assert_eq!(
            image_transparent_inner(&mut px, 3, 1, &t),
            Err("image incohérente (4 × largeur × hauteur octets attendus)".to_string())
        );
    }

    #[test]
    fn image_adjust_and_flood_fill_inner() {
        let mut px = vec![100, 100, 100, 50];
        image_adjust_inner(&mut px, 50, 0);
        assert_eq!(px, vec![228, 228, 228, 50]);
        let mut px = vec![10, 10, 10, 255, 10, 10, 10, 255];
        assert_eq!(
            image_flood_fill_inner(&mut px, 2, 1, (0, 0), 0, Some([1, 2, 3])),
            Ok(2)
        );
        assert_eq!(px, vec![1, 2, 3, 255, 1, 2, 3, 255]);
        assert_eq!(
            image_flood_fill_inner(&mut px, 2, 1, (0, 0), 0, None),
            Ok(2)
        );
        assert_eq!(px, vec![0; 8], "effacer : transparent");
    }

    #[test]
    fn board_reader_open_inner_refuses_unknown_dialect() {
        let e = BoardReader::open_inner(b"<svg/>", "pdf", 1)
            .err()
            .expect("refus");
        assert_eq!(e, "format de tableau inconnu : pdf");
    }

    #[test]
    fn board_reader_open_inner_says_broken_files_in_french() {
        let e = BoardReader::open_inner(b"<iwb><svg:svg", "iwb", 1)
            .err()
            .expect("refus");
        assert!(e.starts_with("fichier endommagé : "), "{e}");
    }

    #[test]
    fn board_write_inner_refuses_bad_lists_and_unknown_formats() {
        let e = write_board_xml_inner(&[9.0], Vec::new(), "iwb").expect_err("refus");
        assert!(e.starts_with("liste de tableau invalide : "), "{e}");
        let e = write_board_xml_inner(&[1.0], Vec::new(), "pdf").expect_err("refus");
        assert_eq!(e, "format de tableau inconnu : pdf");
    }

    /// Import seul (N2) : aucune copie `.notebook`, même pour une liste vide qu'un écrivain voisin accepterait ; le
    /// message garde le préfixe connu de `boardErrorMessage` (`board-reader.ts`).
    #[test]
    fn write_board_xml_refuses_notebook() {
        let e = write_board_xml_inner(&[], vec![], "notebook").expect_err("refus");
        assert!(e.starts_with("format de tableau inconnu : "), "{e}");
        assert_eq!(e, "format de tableau inconnu : notebook");
    }

    /// C13 lot 2 (N6) : `.notebook` lu par la liaison existante, ordre des pages lu par le Rust (D16).
    mod board_notebook {
        use super::super::*;

        /// `Dialect::parse` connaît `notebook` (T3) : `BoardReader.open` lit une page sans changement de la liaison.
        #[test]
        fn board_reader_opens_notebook_dialect() {
            let svg = br##"<svg xmlns="http://www.w3.org/2000/svg" width="800" height="600"><rect x="10" y="10" width="100" height="50" fill="red"/></svg>"##;
            let r = BoardReader::open_inner(svg, "notebook", 2).expect("page notebook");
            assert!(!r.ops().is_empty());
        }

        /// Patron écarté : l'ordre des noms (`page0`, `page1`). La liaison rend l'ordre de la ressource `pages`, et un
        /// manifeste illisible lève au préfixe connu de `boardErrorMessage` (le Worker retombe alors sur l'ordre reçu).
        #[test]
        fn notebook_order_binding_reads_the_manifest() {
            let xml = br#"<manifest><resources><resource identifier="pages"><file href="page1.svg"/><file href="page0.svg"/></resource></resources></manifest>"#;
            assert_eq!(
                notebook_order_inner(xml),
                Ok(vec!["page1.svg".to_string(), "page0.svg".to_string()])
            );
            let e = notebook_order_inner(b"\xff").expect_err("manifeste non UTF-8");
            assert!(e.starts_with("fichier endommagé : "), "{e}");
        }
    }
    mod flipchart_reader {
        use super::*;

        #[test]
        fn flipchart_reader_opens_entries_by_ends() {
            // Entrée i = data[ends[i-1]..ends[i]] : le chemin et les octets de chaque entrée arrivent au lecteur.
            let names = vec!["7.in".to_string(), "version".to_string()];
            let e = FlipchartReader::open_inner(&names, b"zz1", &[2, 3])
                .err()
                .expect("index illisible");
            assert!(
                e.starts_with("fichier endommagé : index du paperboard 7.in illisible"),
                "{e}"
            );
            let e = FlipchartReader::open_inner(&[], b"", &[])
                .err()
                .expect("aucune entrée");
            assert_eq!(e, "fichier endommagé : index du paperboard absent");
        }

        #[test]
        fn flipchart_reader_refuses_bad_ends() {
            let names = vec!["a".to_string(), "b".to_string()];
            for ends in [&[1u32][..], &[2, 1], &[1, 9], &[1, 2, 2]] {
                let e = FlipchartReader::open_inner(&names, b"abc", ends)
                    .err()
                    .expect("bornes refusées");
                assert!(e.starts_with("fichier endommagé : "), "{e}");
            }
        }
    }
}
