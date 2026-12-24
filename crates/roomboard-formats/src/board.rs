//! Tableaux interactifs (C13, DA2) : flux plat « BoardList » entre la page et le module `formats`, dans les deux sens
//! (lecture d'un `.iwb` ou d'un `.ubz`, écriture d'une copie). Même patron que `pdf::DisplayList` (C12) : un flux de
//! nombres et un tableau de textes ; le flux témoin `W1` est joué ici et par `apps/web/src/app/board-io.test.ts`
//! (parité du codage, D6). Aucun `Doc` ici (DAU1) : la page traduit la liste en commandes du cœur. Table des codes :
//! `docs/plans/usage-c13-lot1-svg-iwb-ubz-PLAN.md`, « Table des codes du flux BoardList ».
use std::collections::HashMap;
use std::fmt;

mod notebook;
pub mod qt_html;
mod read;
mod write;

pub use notebook::notebook_order;
pub use read::read_svg;
pub use write::{ubz_metadata, write_iwb, write_ubz_pages};

pub const OP_PAGE: f32 = 1.0;
pub const OP_BACKGROUND: f32 = 2.0;
pub const OP_SHAPE: f32 = 3.0;
pub const OP_STROKE: f32 = 4.0;
pub const OP_TEXT: f32 = 5.0;
pub const OP_IMAGE: f32 = 6.0;
pub const OP_GROUP_BEGIN: f32 = 7.0;
pub const OP_GROUP_END: f32 = 8.0;
/// Grille de la page (OG70, G11) : au plus une par page, après `OP_PAGE`.
pub const OP_GRID: f32 = 9.0;
/// Bornes de `SetGrid` (`MAX_GRID_LEVELS`, `MIN_LINE_WIDTH`, `MAX_LINE_WIDTH` du cœur), recopiées : ce module ne parle
/// que le flux plat (DAU1, D6, test `board_module_speaks_only_the_flat_stream`).
pub const MAX_GRID_LEVELS: usize = 16;
const MIN_LINE_WIDTH: f32 = 1.0;
const MAX_LINE_WIDTH: f32 = 8.0;
/// OG89 (DA1) : format de la page courante, seulement juste après `OP_PAGE`, une fois (`10, 1` = portrait, `10, 2` = 4:3
/// d'OH72 ; absent = paysage). Le code 9 est laissé à `OP_GRID` (OG70).
pub const OP_PAGE_FORMAT: f32 = 10.0;
/// OG89 (DA1) : polygone (ligne fermée, rempli ou non), 3 sommets au moins, premier non répété.
pub const OP_POLYGON: f32 = 11.0;
/// OG89 (DA1) : suffixe d'alignement collé aux segments d'un texte (`12, 1` centre, `12, 2` droite) ; jamais en tête.
pub const OP_ALIGN: f32 = 12.0;
/// OG93 : fond image de la page courante (`13, index du chemin dans l'archive`), une fois par page, après le format et
/// la couleur de fond ; la page le pose par `SetBackdrop`.
pub const OP_BACKDROP: f32 = 13.0;
/// OG91 (D23, DA5) : `14, interligne, avant, après` d'un texte, après le suffixe d'alignement, en millièmes entiers
/// (le flux passe par un `Float32Array` : 1,2 brut y deviendrait 1,2000000476837158). Écrit seulement hors du neutre.
pub const OP_SPACING: f32 = 14.0;
/// OH13 (DA-4) : rideau de la page courante, une fois par page : `16, masque, haut, bas, gauche, droite`. Masque des
/// bords présents (1 haut, 2 bas, 4 gauche, 8 droite) ; bord absent écrit 0. Écrit par les lecteurs seulement : l'export
/// (`write.rs`, `encodeBoardList`) ne l'écrit jamais (#14).
pub const OP_CURTAIN: f32 = 16.0;
/// OH13 (DA-4) : projecteur de la page courante, une fois par page : `17, forme (0 rond, 1 rectangle), x, y, w, h,
/// ombre × 1000` (300 à 1000). Lu seulement, comme `OP_CURTAIN`.
pub const OP_SPOTLIGHT: f32 = 17.0;
/// OH68 (D26) : suffixe dégradé d'une forme, juste après elle : `18, type (0 linéaire, 1 radial), m×6, x0, y0, r0, x1,
/// y1, r1, n (2 à 32), (offset, r, g, b)×n` (`BOARD_GRADIENT_OP` de `board-list.ts`). Écrit par le lecteur SMART
/// seulement (OI63, OI74) ; `parse` le lit après une forme ou un polygone (`OP_POLYGON`), l'export (`write.rs`) l'ignore.
pub const OP_GRADIENT: f32 = 18.0;
/// OS5 (R5-3) : opacité, en pourcentage de 1 à 99, écrite devant une forme, un trait, un polygone ou une image.
pub const OP_OPACITY: f32 = 19.0;
/// OH13 : ombre par défaut du projecteur, en millièmes (`DEFAULT_SHADE` de `cover.rs` × 1000, recopiée : ce module ne
/// parle que le flux plat).
pub const DEFAULT_SHADE_MILLI: u32 = 750;
/// OH13 : plus faible ombre du flux, en millièmes (`MIN_SHADE` de `cover.rs` × 1000).
const MIN_SHADE_MILLI: u32 = 300;
/// OH13 (DA-4) : projecteur lu d'un fichier ; cadre `x, y, w, h` en unités de page, `w` et `h` positifs.
#[derive(Debug, Clone, PartialEq)]
pub struct SpotOut {
    pub rect: bool,
    pub x: f32,
    pub y: f32,
    pub w: f32,
    pub h: f32,
    pub shade_milli: u32,
}
/// OG91 (D23) : domaines en millièmes (`LINE_HEIGHT_MIN`, `LINE_HEIGHT_MAX`, `LINE_HEIGHT_NEUTRAL`, `SPACE_MAX` de
/// `core/look.ts` × 1000, recopiés dans `SPACING_MILLI` de `board-list.ts`) ; hors domaine : champ neutre.
const LINE_MILLI_MIN: u32 = 500;
const LINE_MILLI_MAX: u32 = 4000;
const LINE_MILLI_NEUTRAL: u32 = 1250;
const SPACE_MILLI_MAX: u32 = 10_000;
/// Drapeaux d'un segment de texte.
pub const FLAG_BOLD: u32 = 1;
pub const FLAG_ITALIC: u32 = 2;
pub const FLAG_UNDERLINE: u32 = 4;
/// Page RoomBoard : 1 920 de large (`PAGE_WIDTH` de `core/api.ts`), hauteur infinie, 1 080 par défaut (D8).
pub const PAGE_WIDTH: f32 = 1920.0;
pub const PAGE_HEIGHT: f32 = 1080.0;
/// Page portrait (9:16) : hauteur de `PORTRAIT_HEIGHT` du cœur (1920 × 16 / 9).
pub const PORTRAIT_HEIGHT: f32 = PAGE_WIDTH * 16.0 / 9.0;
/// Bornes (D16, U26) : pages ouvertes au plus (comme le PDF), objets par fichier au plus (au-delà : refus).
pub const MAX_PAGES: usize = 500;
pub const MAX_OBJECTS: usize = 100_000;
pub(crate) const MAX_POINTS: u32 = 1_000_000;
pub(crate) const MAX_SPANS: u32 = 10_000;
/// Profondeur de groupes au plus (comme l'arbre XML du lecteur) : au-delà, `BadList`.
const MAX_GROUP_DEPTH: usize = 256;
const MAX_INDEX: u32 = 16_777_216;
/// Préallocation au plus (comme `path` de `pdf.rs`) : un compte annoncé ne réserve pas plus que le flux ne porte.
const PREALLOC: usize = 4096;

pub type Rgb = [u8; 3];
/// Matrice SVG `[a, b, c, d, e, f]` : x' = a·x + c·y + e, y' = b·x + d·y + f (ordre de `Matrix` de `core/api.ts`).
pub type Mat = [f32; 6];
pub const IDENTITY: Mat = [1.0, 0.0, 0.0, 1.0, 0.0, 0.0];

/// Flux échangé avec la page ; `warnings` : avertissements en français de la lecture (vide à l'écriture).
#[derive(Debug, Clone, PartialEq, Default)]
pub struct BoardList {
    pub ops: Vec<f32>,
    pub texts: Vec<String>,
    pub warnings: Vec<String>,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Dialect {
    /// `content.xml` d'un `.iwb` ZIP, ou `.iwb` en SVG brut (IWB/CFF).
    Iwb,
    /// Une page `pageNNN.svg` d'un `.ubz` (OpenBoard).
    Ubz,
    /// Une page `pageN.svg` d'un `.notebook` SMART (lot 2, N5) ; import seul, aucune copie (N2).
    Notebook,
}

impl Dialect {
    pub fn parse(s: &str) -> Option<Dialect> {
        match s {
            "iwb" => Some(Dialect::Iwb),
            "ubz" => Some(Dialect::Ubz),
            "notebook" => Some(Dialect::Notebook),
            _ => None,
        }
    }
}

#[derive(Debug, Clone, PartialEq)]
pub enum BoardError {
    /// XML mal formé, cadre invalide, racine inattendue (refus du fichier).
    Broken(String),
    /// Plus de `MAX_OBJECTS` objets dans un fichier.
    TooBig,
    /// Plus de `MAX_PAGES` pages à écrire.
    TooManyPages,
    /// Flux reçu de la page invalide (écriture).
    BadList(String),
}

impl fmt::Display for BoardError {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            BoardError::Broken(m) => write!(f, "fichier endommagé : {m}"),
            BoardError::TooBig => {
                write!(f, "fichier de tableau trop gros (plus de 100 000 éléments)")
            }
            BoardError::TooManyPages => {
                write!(
                    f,
                    "fichier de tableau trop gros (plus de {MAX_PAGES} pages)"
                )
            }
            BoardError::BadList(m) => write!(f, "liste de tableau invalide : {m}"),
        }
    }
}

impl std::error::Error for BoardError {}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum ShapeKind {
    Rect,
    Ellipse,
    Line,
    Arrow,
    /// OG89 (D11) : rectangle aux coins arrondis, rayon du cœur.
    RoundRect,
}

impl ShapeKind {
    fn code(self) -> f32 {
        match self {
            ShapeKind::Rect => 0.0,
            ShapeKind::Ellipse => 1.0,
            ShapeKind::Line => 2.0,
            ShapeKind::Arrow => 3.0,
            ShapeKind::RoundRect => 4.0,
        }
    }
    fn of(code: u32) -> Option<ShapeKind> {
        match code {
            0 => Some(ShapeKind::Rect),
            1 => Some(ShapeKind::Ellipse),
            2 => Some(ShapeKind::Line),
            3 => Some(ShapeKind::Arrow),
            4 => Some(ShapeKind::RoundRect),
            _ => None,
        }
    }
}

/// OG89 (D10) : alignement d'un texte ; `Start` neutre (jamais écrit dans le flux).
#[derive(Debug, Clone, Copy, PartialEq, Eq, Default)]
pub enum Align {
    #[default]
    Start,
    Center,
    Right,
    /// OG91 (D23) : `12, 3` du flux ; les lecteurs `.iwb`, `.notebook`, `.flipchart` ne le produisent pas.
    Justify,
}

/// OG91 (D23) : interligne (`None` = neutre 1,25) et espaces avant et après un paragraphe, en multiples de la taille ;
/// `Default` = neutre, jamais écrit dans le flux.
#[derive(Debug, Clone, Copy, PartialEq, Default)]
pub struct Spacing {
    pub line_height: Option<f32>,
    pub before: f32,
    pub after: f32,
}

/// Segment de texte ; `None` : la valeur de l'élément (taille, couleur) ou la police du socle.
#[derive(Debug, Clone, PartialEq, Default)]
pub struct Span {
    pub text: String,
    pub bold: bool,
    pub italic: bool,
    pub underline: bool,
    pub size: Option<f32>,
    pub color: Option<Rgb>,
    pub font: Option<String>,
}

/// OI63 : dégradé d'une forme (`OP_GRADIENT`) ; `m` : espace du dégradé → repère du tableau (comme le `m` des objets),
/// `geo` = `x0, y0, r0, x1, y1, r1`, arrêts `(offset, couleur)` dans l'ordre.
#[derive(Debug, Clone, PartialEq)]
pub struct Gradient {
    pub radial: bool,
    pub m: Mat,
    pub geo: [f32; 6],
    pub stops: Vec<(f32, Rgb)>,
}

/// Objet d'une page, en coordonnées locales placées par `m`.
#[derive(Debug, Clone, PartialEq)]
pub enum Item {
    Shape {
        kind: ShapeKind,
        m: Mat,
        x0: f32,
        y0: f32,
        x1: f32,
        y1: f32,
        color: Rgb,
        width: f32,
        fill: Option<Rgb>,
        /// OI63 : dégradé du remplissage (lecteur SMART seulement) ; `fill` reste la couleur de repli.
        gradient: Option<Gradient>,
    },
    Stroke {
        m: Mat,
        color: Rgb,
        width: f32,
        points: Vec<[f32; 3]>,
    },
    /// OG89 (D4) : polygone, 3 sommets au moins, le premier n'est pas répété à la fin.
    Polygon {
        m: Mat,
        color: Rgb,
        width: f32,
        fill: Option<Rgb>,
        points: Vec<[f32; 2]>,
        /// OI74 : dégradé du remplissage (`path` SMART), suffixe `OP_GRADIENT` après les sommets ; `fill` : repli.
        gradient: Option<Gradient>,
    },
    Text {
        m: Mat,
        x: f32,
        y: f32,
        w: f32,
        h: f32,
        size: f32,
        color: Rgb,
        spans: Vec<Span>,
        align: Align,
        spacing: Spacing,
    },
    Image {
        m: Mat,
        x: f32,
        y: f32,
        w: f32,
        h: f32,
        href: String,
    },
    Group(Vec<Item>),
    /// OS5 (R5-3) : objet d'opacité 1 à 99 %, lu seulement (jamais écrit à l'export).
    Faded(u8, Box<Item>),
}

/// Type d'un niveau de grille : code = rang dans `GRID_KINDS` du cœur (`squares`, `lines`, `dots`).
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum GridKind {
    Squares = 0,
    Lines = 1,
    Dots = 2,
}

/// Trait d'un niveau de grille : `solid`, `dashed`, `dotted` du cœur.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum GridLine {
    Solid = 0,
    Dashed = 1,
    Dotted = 2,
}

/// Niveau de grille, en unités de page RoomBoard ; épaisseur en pixels d'écran, de 1 à 8 (E1).
#[derive(Debug, Clone, PartialEq)]
pub struct GridLevel {
    pub kind: GridKind,
    pub spacing: [f32; 2],
    pub origin: [f32; 2],
    pub color: Rgb,
    pub line: GridLine,
    pub line_width: f32,
    pub snap: bool,
    pub visible: bool,
}

/// Grille de page (U31) : `SetGrid` côté page.
#[derive(Debug, Clone, PartialEq)]
pub struct Grid {
    pub visible: bool,
    pub snap: bool,
    pub above: bool,
    pub levels: Vec<GridLevel>,
}

#[derive(Debug, Clone, PartialEq, Default)]
pub struct Page {
    pub background: Option<Rgb>,
    /// OG93 : fond image, chemin dans l'archive (comme `Item::Image::href`).
    pub backdrop: Option<String>,
    pub grid: Option<Grid>,
    /// OG89 (D12) : page portrait (9:16) ; faux = paysage.
    pub portrait: bool,
    /// OH72 : page 4:3 (1 920 × 1 440) ; jamais avec `portrait`.
    pub four_three: bool,
    /// OH13 (DA-4) : rideau lu, bords haut, bas, gauche, droite (`None` = bord de l'écran) ; jamais écrit à l'export.
    pub curtain: Option<[Option<f32>; 4]>,
    /// OH13 (DA-4) : projecteur lu ; jamais écrit à l'export.
    pub spotlight: Option<SpotOut>,
    pub items: Vec<Item>,
}

/// `a ∘ b` : applique `b` puis `a` (`composeMatrix` de `core/shapes.ts`).
pub fn compose(a: &Mat, b: &Mat) -> Mat {
    [
        a[0] * b[0] + a[2] * b[1],
        a[1] * b[0] + a[3] * b[1],
        a[0] * b[2] + a[2] * b[3],
        a[1] * b[2] + a[3] * b[3],
        a[0] * b[4] + a[2] * b[5] + a[4],
        a[1] * b[4] + a[3] * b[5] + a[5],
    ]
}

pub fn apply(m: &Mat, x: f32, y: f32) -> (f32, f32) {
    (m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5])
}

/// Rectangle d'un polygone fermé de 4 sommets (5 si le dernier répète le premier), côtés alignés sur les axes
/// (N7, N12) ; `None` sinon. Tolérance 1e-3 ; rectangle plat (largeur ou hauteur nulle) refusé.
pub fn rect_of(points: &[[f32; 2]]) -> Option<[f32; 4]> {
    const EPS: f32 = 1e-3;
    let same = |a: [f32; 2], b: [f32; 2]| (a[0] - b[0]).abs() <= EPS && (a[1] - b[1]).abs() <= EPS;
    let p = match points.len() {
        4 => points,
        5 if same(points[0], points[4]) => &points[..4],
        _ => return None,
    };
    if !p.iter().all(|q| q[0].is_finite() && q[1].is_finite()) {
        return None;
    }
    let horiz = |a: [f32; 2], b: [f32; 2]| (a[1] - b[1]).abs() <= EPS;
    let vert = |a: [f32; 2], b: [f32; 2]| (a[0] - b[0]).abs() <= EPS;
    let edges = [(p[0], p[1]), (p[1], p[2]), (p[2], p[3]), (p[3], p[0])];
    let alt_a = edges.iter().enumerate().all(
        |(i, &(a, b))| {
            if i % 2 == 0 {
                horiz(a, b)
            } else {
                vert(a, b)
            }
        },
    );
    let alt_b = edges.iter().enumerate().all(
        |(i, &(a, b))| {
            if i % 2 == 0 {
                vert(a, b)
            } else {
                horiz(a, b)
            }
        },
    );
    if !(alt_a || alt_b) {
        return None;
    }
    let (x0, x1) = p
        .iter()
        .fold((f32::MAX, f32::MIN), |(l, h), q| (l.min(q[0]), h.max(q[0])));
    let (y0, y1) = p
        .iter()
        .fold((f32::MAX, f32::MIN), |(l, h), q| (l.min(q[1]), h.max(q[1])));
    (x1 - x0 > EPS && y1 - y0 > EPS).then_some([x0, y0, x1, y1])
}

struct Encoder {
    ops: Vec<f32>,
    texts: Vec<String>,
    index: HashMap<String, usize>,
}

impl Encoder {
    /// Texte interné à sa première apparition (même règle que `encodeBoardList` de `board-io.ts`).
    fn text(&mut self, s: &str) -> f32 {
        if let Some(&k) = self.index.get(s) {
            return k as f32;
        }
        let k = self.texts.len();
        self.texts.push(s.to_string());
        self.index.insert(s.to_string(), k);
        k as f32
    }
    fn rgb(&mut self, c: Rgb) {
        self.ops.extend(c.iter().map(|&v| f32::from(v)));
    }
    fn bool(&mut self, b: bool) {
        self.ops.push(f32::from(u8::from(b)));
    }
    fn grid(&mut self, g: &Grid) {
        self.ops.push(OP_GRID);
        self.bool(g.visible);
        self.bool(g.snap);
        self.bool(g.above);
        self.ops.push(g.levels.len() as f32);
        for l in &g.levels {
            self.ops.push(l.kind as u8 as f32);
            self.ops.extend_from_slice(&l.spacing);
            self.ops.extend_from_slice(&l.origin);
            self.rgb(l.color);
            self.ops.push(l.line as u8 as f32);
            self.ops.push(l.line_width);
            self.bool(l.snap);
            self.bool(l.visible);
        }
    }
    /// Fond optionnel : drapeau puis couleur (zéros si absent).
    fn fill(&mut self, fill: Option<Rgb>) {
        match fill {
            Some(f) => {
                self.ops.push(1.0);
                self.rgb(f);
            }
            None => self.ops.extend_from_slice(&[0.0, 0.0, 0.0, 0.0]),
        }
    }
    fn gradient(&mut self, g: &Gradient) {
        self.ops.push(OP_GRADIENT);
        self.bool(g.radial);
        self.ops.extend_from_slice(&g.m);
        self.ops.extend_from_slice(&g.geo);
        self.ops.push(g.stops.len() as f32);
        for (offset, color) in &g.stops {
            self.ops.push(*offset);
            self.rgb(*color);
        }
    }
    fn item(&mut self, it: &Item) {
        match it {
            Item::Shape {
                kind,
                m,
                x0,
                y0,
                x1,
                y1,
                color,
                width,
                fill,
                gradient,
            } => {
                self.ops.push(OP_SHAPE);
                self.ops.push(kind.code());
                self.ops.extend_from_slice(m);
                self.ops.extend_from_slice(&[*x0, *y0, *x1, *y1]);
                self.rgb(*color);
                self.ops.push(*width);
                self.fill(*fill);
                if let Some(g) = gradient {
                    self.gradient(g);
                }
            }
            Item::Stroke {
                m,
                color,
                width,
                points,
            } => {
                self.ops.push(OP_STROKE);
                self.ops.extend_from_slice(m);
                self.rgb(*color);
                self.ops.push(*width);
                self.ops.push(points.len() as f32);
                for p in points {
                    self.ops.extend_from_slice(p);
                }
            }
            Item::Polygon {
                m,
                color,
                width,
                fill,
                points,
                gradient,
            } => {
                self.ops.push(OP_POLYGON);
                self.ops.extend_from_slice(m);
                self.rgb(*color);
                self.ops.push(*width);
                self.fill(*fill);
                self.ops.push(points.len() as f32);
                for p in points {
                    self.ops.extend_from_slice(p);
                }
                if let Some(g) = gradient {
                    self.gradient(g);
                }
            }
            Item::Text {
                m,
                x,
                y,
                w,
                h,
                size,
                color,
                spans,
                align,
                spacing,
            } => {
                self.ops.push(OP_TEXT);
                self.ops.extend_from_slice(m);
                self.ops.extend_from_slice(&[*x, *y, *w, *h, *size]);
                self.rgb(*color);
                self.ops.push(spans.len() as f32);
                for s in spans {
                    // Le texte d'un segment est interné avant sa police (table des codes).
                    let t = self.text(&s.text);
                    let flags = u32::from(s.bold) * FLAG_BOLD
                        + u32::from(s.italic) * FLAG_ITALIC
                        + u32::from(s.underline) * FLAG_UNDERLINE;
                    self.ops
                        .extend_from_slice(&[t, flags as f32, s.size.unwrap_or(0.0)]);
                    match s.color {
                        Some(c) => self.rgb(c),
                        None => self.ops.extend_from_slice(&[-1.0, -1.0, -1.0]),
                    }
                    let f = match &s.font {
                        Some(f) => self.text(f),
                        None => -1.0,
                    };
                    self.ops.push(f);
                }
                match align {
                    Align::Start => {}
                    Align::Center => self.ops.extend_from_slice(&[OP_ALIGN, 1.0]),
                    Align::Right => self.ops.extend_from_slice(&[OP_ALIGN, 2.0]),
                    Align::Justify => self.ops.extend_from_slice(&[OP_ALIGN, 3.0]),
                }
                if *spacing != Spacing::default() {
                    let milli = |v: f32| (v * 1000.0).round();
                    self.ops.extend_from_slice(&[
                        OP_SPACING,
                        spacing.line_height.map_or(LINE_MILLI_NEUTRAL as f32, milli),
                        milli(spacing.before),
                        milli(spacing.after),
                    ]);
                }
            }
            Item::Image {
                m,
                x,
                y,
                w,
                h,
                href,
            } => {
                self.ops.push(OP_IMAGE);
                self.ops.extend_from_slice(m);
                self.ops.extend_from_slice(&[*x, *y, *w, *h]);
                let k = self.text(href);
                self.ops.push(k);
            }
            Item::Group(items) => {
                self.ops.push(OP_GROUP_BEGIN);
                for i in items {
                    self.item(i);
                }
                self.ops.push(OP_GROUP_END);
            }
            Item::Faded(o, it) => {
                self.ops.extend_from_slice(&[OP_OPACITY, f32::from(*o)]);
                self.item(it);
            }
        }
    }
}

/// Flux d'un tableau (lecture d'un fichier) ; `warnings` vide, rempli par le lecteur.
pub fn encode(pages: &[Page]) -> BoardList {
    let mut e = Encoder {
        ops: Vec::new(),
        texts: Vec::new(),
        index: HashMap::new(),
    };
    for p in pages {
        e.ops.push(OP_PAGE);
        // DA1 : avant le fond (2) et la grille (9 d'OG70).
        if p.portrait {
            e.ops.extend_from_slice(&[OP_PAGE_FORMAT, 1.0]);
        } else if p.four_three {
            e.ops.extend_from_slice(&[OP_PAGE_FORMAT, 2.0]);
        }
        if let Some(bg) = p.background {
            e.ops.push(OP_BACKGROUND);
            e.rgb(bg);
        }
        if let Some(href) = &p.backdrop {
            e.ops.push(OP_BACKDROP);
            let k = e.text(href);
            e.ops.push(k);
        }
        if let Some(g) = &p.grid {
            e.grid(g);
        }
        // OH13 (DA-4) : après la grille, avant les objets.
        if let Some(c) = &p.curtain {
            let mask = c
                .iter()
                .enumerate()
                .fold(0u32, |m, (k, v)| if v.is_some() { m | (1 << k) } else { m });
            e.ops.push(OP_CURTAIN);
            e.ops.push(mask as f32);
            e.ops.extend(c.iter().map(|v| v.unwrap_or(0.0)));
        }
        if let Some(s) = &p.spotlight {
            e.ops.extend_from_slice(&[
                OP_SPOTLIGHT,
                f32::from(u8::from(s.rect)),
                s.x,
                s.y,
                s.w,
                s.h,
                s.shade_milli as f32,
            ]);
        }
        for it in &p.items {
            e.item(it);
        }
    }
    BoardList {
        ops: e.ops,
        texts: e.texts,
        warnings: Vec::new(),
    }
}

fn bad(m: String) -> BoardError {
    BoardError::BadList(m)
}

/// Curseur de `pdf.rs` (`Reader`) : chaque nombre est contrôlé avant usage, aucune préallocation au-delà de 4 096.
struct Cursor<'a> {
    v: &'a [f32],
    i: usize,
    texts: &'a [String],
}

impl Cursor<'_> {
    fn done(&self) -> bool {
        self.i >= self.v.len()
    }
    fn num(&mut self) -> Result<f32, BoardError> {
        let x = *self
            .v
            .get(self.i)
            .ok_or_else(|| bad(format!("flux coupé à {}", self.i)))?;
        self.i += 1;
        if x.is_finite() {
            Ok(x)
        } else {
            Err(bad(format!("nombre non fini à {}", self.i - 1)))
        }
    }
    fn int(&mut self, max: u32) -> Result<u32, BoardError> {
        let x = self.num()?;
        if x < 0.0 || x.fract() != 0.0 || f64::from(x) > f64::from(max) {
            return Err(bad(format!(
                "entier de 0 à {max} attendu à {}, lu {x}",
                self.i - 1
            )));
        }
        Ok(x as u32)
    }
    fn mat(&mut self) -> Result<Mat, BoardError> {
        let mut m = [0.0; 6];
        for v in &mut m {
            *v = self.num()?;
        }
        Ok(m)
    }
    fn rgb(&mut self) -> Result<Rgb, BoardError> {
        Ok([
            self.int(255)? as u8,
            self.int(255)? as u8,
            self.int(255)? as u8,
        ])
    }
    fn bool(&mut self) -> Result<bool, BoardError> {
        Ok(self.int(1)? == 1)
    }
    /// Lit −1 exactement (marque d'absence).
    fn absent(&mut self) -> Result<(), BoardError> {
        let x = self.num()?;
        if x == -1.0 {
            Ok(())
        } else {
            Err(bad(format!(
                "marque d'absence −1 attendue à {}, lu {x}",
                self.i - 1
            )))
        }
    }
    /// Consomme le nombre suivant s'il vaut exactement `code` (suffixe ou format de page, DA1).
    fn take(&mut self, code: f32) -> bool {
        if self.v.get(self.i) == Some(&code) {
            self.i += 1;
            true
        } else {
            false
        }
    }
    fn negative_ahead(&self) -> bool {
        self.v.get(self.i).is_some_and(|&x| x < 0.0)
    }
    /// −1, −1, −1 : absente.
    fn opt_rgb(&mut self) -> Result<Option<Rgb>, BoardError> {
        if self.negative_ahead() {
            self.absent()?;
            self.absent()?;
            self.absent()?;
            return Ok(None);
        }
        Ok(Some(self.rgb()?))
    }
    fn text(&mut self) -> Result<String, BoardError> {
        let k = self.int(MAX_INDEX)? as usize;
        self.texts
            .get(k)
            .cloned()
            .ok_or_else(|| bad(format!("texte {k} absent")))
    }
    /// −1 : absent.
    fn fill(&mut self) -> Result<Option<Rgb>, BoardError> {
        if self.int(1)? == 1 {
            return Ok(Some(self.rgb()?));
        }
        self.num()?;
        self.num()?;
        self.num()?;
        Ok(None)
    }
    fn opt_text(&mut self) -> Result<Option<String>, BoardError> {
        if self.negative_ahead() {
            self.absent()?;
            return Ok(None);
        }
        Ok(Some(self.text()?))
    }
}

fn shape(c: &mut Cursor<'_>) -> Result<Item, BoardError> {
    let code = c.int(4)?;
    let kind = ShapeKind::of(code).ok_or_else(|| bad(format!("forme inconnue {code}")))?;
    let m = c.mat()?;
    let (x0, y0, x1, y1) = (c.num()?, c.num()?, c.num()?, c.num()?);
    let color = c.rgb()?;
    let width = c.num()?;
    let fill = c.fill()?;
    let gradient = if c.take(OP_GRADIENT) {
        Some(gradient(c)?)
    } else {
        None
    };
    Ok(Item::Shape {
        kind,
        m,
        x0,
        y0,
        x1,
        y1,
        color,
        width,
        fill,
        gradient,
    })
}

/// OI63 : corps du suffixe `OP_GRADIENT`, après le code (même lecture que `gradient()` de `board-list.ts`).
fn gradient(c: &mut Cursor<'_>) -> Result<Gradient, BoardError> {
    let radial = c.int(1)? == 1;
    let m = c.mat()?;
    let mut geo = [0.0; 6];
    for v in &mut geo {
        *v = c.num()?;
    }
    let n = c.int(32)?;
    if n < 2 {
        return Err(bad(format!("dégradé de {n} arrêt (2 au moins)")));
    }
    let mut stops = Vec::with_capacity(n as usize);
    for _ in 0..n {
        stops.push((c.num()?, c.rgb()?));
    }
    Ok(Gradient {
        radial,
        m,
        geo,
        stops,
    })
}

fn stroke(c: &mut Cursor<'_>) -> Result<Item, BoardError> {
    let m = c.mat()?;
    let color = c.rgb()?;
    let width = c.num()?;
    let n = c.int(MAX_POINTS)?;
    let mut points = Vec::with_capacity((n as usize).min(PREALLOC));
    for _ in 0..n {
        points.push([c.num()?, c.num()?, c.num()?]);
    }
    Ok(Item::Stroke {
        m,
        color,
        width,
        points,
    })
}

fn polygon(c: &mut Cursor<'_>) -> Result<Item, BoardError> {
    let at = c.i;
    let m = c.mat()?;
    let color = c.rgb()?;
    let width = c.num()?;
    let fill = c.fill()?;
    let n = c.int(MAX_POINTS)?;
    if n < 3 {
        return Err(bad(format!("polygone de {n} sommets à {at} (3 au moins)")));
    }
    let mut points = Vec::with_capacity((n as usize).min(PREALLOC));
    for _ in 0..n {
        points.push([c.num()?, c.num()?]);
    }
    let gradient = if c.take(OP_GRADIENT) {
        Some(gradient(c)?)
    } else {
        None
    };
    Ok(Item::Polygon {
        m,
        color,
        width,
        fill,
        points,
        gradient,
    })
}

fn text(c: &mut Cursor<'_>) -> Result<Item, BoardError> {
    let m = c.mat()?;
    let (x, y, w, h, size) = (c.num()?, c.num()?, c.num()?, c.num()?, c.num()?);
    let color = c.rgb()?;
    let n = c.int(MAX_SPANS)?;
    let mut spans = Vec::with_capacity((n as usize).min(PREALLOC));
    for _ in 0..n {
        let text = c.text()?;
        let flags = c.int(FLAG_BOLD | FLAG_ITALIC | FLAG_UNDERLINE)?;
        let z = c.num()?;
        if z < 0.0 {
            return Err(bad(format!("taille de segment négative à {}", c.i - 1)));
        }
        let color = c.opt_rgb()?;
        let font = c.opt_text()?;
        spans.push(Span {
            text,
            bold: flags & FLAG_BOLD != 0,
            italic: flags & FLAG_ITALIC != 0,
            underline: flags & FLAG_UNDERLINE != 0,
            size: (z > 0.0).then_some(z),
            color,
            font,
        });
    }
    let align = if c.take(OP_ALIGN) {
        match c.int(3)? {
            1 => Align::Center,
            2 => Align::Right,
            3 => Align::Justify,
            a => return Err(bad(format!("alignement {a} refusé à {}", c.i - 1))),
        }
    } else {
        Align::Start
    };
    // D23 : trois entiers du flux (sinon « liste de tableau invalide ») ; hors domaine, le champ reste neutre.
    let spacing = if c.take(OP_SPACING) {
        let (line, before, after) = (c.int(MAX_INDEX)?, c.int(MAX_INDEX)?, c.int(MAX_INDEX)?);
        let space = |v: u32| {
            if (1..=SPACE_MILLI_MAX).contains(&v) {
                v as f32 / 1000.0
            } else {
                0.0
            }
        };
        Spacing {
            line_height: ((LINE_MILLI_MIN..=LINE_MILLI_MAX).contains(&line)
                && line != LINE_MILLI_NEUTRAL)
                .then_some(line as f32 / 1000.0),
            before: space(before),
            after: space(after),
        }
    } else {
        Spacing::default()
    };
    Ok(Item::Text {
        m,
        x,
        y,
        w,
        h,
        size,
        color,
        spans,
        align,
        spacing,
    })
}

fn image(c: &mut Cursor<'_>) -> Result<Item, BoardError> {
    let m = c.mat()?;
    let (x, y, w, h) = (c.num()?, c.num()?, c.num()?, c.num()?);
    let href = c.text()?;
    Ok(Item::Image {
        m,
        x,
        y,
        w,
        h,
        href,
    })
}

fn grid(c: &mut Cursor<'_>) -> Result<Grid, BoardError> {
    let (visible, snap, above) = (c.bool()?, c.bool()?, c.bool()?);
    let n = c.int(MAX_GRID_LEVELS as u32)?;
    let mut levels = Vec::with_capacity(n as usize);
    for _ in 0..n {
        let kind = [GridKind::Squares, GridKind::Lines, GridKind::Dots][c.int(2)? as usize];
        let spacing = [c.num()?, c.num()?];
        if spacing.iter().any(|&v| v <= 0.0) {
            return Err(bad(format!("pas de grille nul ou négatif à {}", c.i - 1)));
        }
        let origin = [c.num()?, c.num()?];
        let color = c.rgb()?;
        let line = [GridLine::Solid, GridLine::Dashed, GridLine::Dotted][c.int(2)? as usize];
        let line_width = c.num()?;
        if !(MIN_LINE_WIDTH..=MAX_LINE_WIDTH).contains(&line_width) {
            return Err(bad(format!(
                "épaisseur de grille hors de 1 à 8 à {}",
                c.i - 1
            )));
        }
        let (snap, visible) = (c.bool()?, c.bool()?);
        levels.push(GridLevel {
            kind,
            spacing,
            origin,
            color,
            line,
            line_width,
            snap,
            visible,
        });
    }
    Ok(Grid {
        visible,
        snap,
        above,
        levels,
    })
}

fn push(pages: &mut [Page], stack: &mut [Vec<Item>], item: Item) -> Result<(), BoardError> {
    if let Some(top) = stack.last_mut() {
        top.push(item);
        return Ok(());
    }
    pages
        .last_mut()
        .ok_or_else(|| bad("élément avant la première page".to_string()))?
        .items
        .push(item);
    Ok(())
}

/// Flux contrôlé en entier avant tout usage (écriture d'une copie) ; tout défaut : `BadList`.
pub fn parse(list: &BoardList) -> Result<Vec<Page>, BoardError> {
    let mut c = Cursor {
        v: &list.ops,
        i: 0,
        texts: &list.texts,
    };
    let mut pages: Vec<Page> = Vec::new();
    let mut stack: Vec<Vec<Item>> = Vec::new();
    while !c.done() {
        let at = c.i;
        match c.int(19)? {
            1 => {
                if !stack.is_empty() {
                    return Err(bad(format!("groupe ouvert à la page suivante ({at})")));
                }
                let mut page = Page::default();
                if c.take(OP_PAGE_FORMAT) {
                    match c.int(2)? {
                        1 => page.portrait = true,
                        2 => page.four_three = true,
                        _ => return Err(bad(format!("format de page 0 refusé à {}", c.i - 1))),
                    }
                }
                pages.push(page);
            }
            2 => {
                let bg = c.rgb()?;
                pages
                    .last_mut()
                    .ok_or_else(|| bad("fond avant la première page".to_string()))?
                    .background = Some(bg);
            }
            3 => {
                let it = shape(&mut c)?;
                push(&mut pages, &mut stack, it)?;
            }
            4 => {
                let it = stroke(&mut c)?;
                push(&mut pages, &mut stack, it)?;
            }
            5 => {
                let it = text(&mut c)?;
                push(&mut pages, &mut stack, it)?;
            }
            6 => {
                let it = image(&mut c)?;
                push(&mut pages, &mut stack, it)?;
            }
            7 => {
                if pages.is_empty() {
                    return Err(bad("groupe avant la première page".to_string()));
                }
                if stack.len() >= MAX_GROUP_DEPTH {
                    return Err(bad(format!("groupes imbriqués trop profonds ({at})")));
                }
                stack.push(Vec::new());
            }
            8 => {
                let items = stack
                    .pop()
                    .ok_or_else(|| bad(format!("fin de groupe sans début ({at})")))?;
                push(&mut pages, &mut stack, Item::Group(items))?;
            }
            9 => {
                let g = grid(&mut c)?;
                let page = pages
                    .last_mut()
                    .ok_or_else(|| bad("grille avant la première page".to_string()))?;
                if page.grid.replace(g).is_some() {
                    return Err(bad(format!("deuxième grille sur la page ({at})")));
                }
            }
            10 => {
                return Err(bad(format!(
                    "format de page ailleurs que juste après une page ({at})"
                )))
            }
            11 => {
                let it = polygon(&mut c)?;
                push(&mut pages, &mut stack, it)?;
            }
            13 => {
                let href = c.text()?;
                let page = pages
                    .last_mut()
                    .ok_or_else(|| bad("fond image avant la première page".to_string()))?;
                if page.backdrop.replace(href).is_some() {
                    return Err(bad(format!("deux fonds image sur une page ({at})")));
                }
            }
            16 => {
                let mask = c.int(15)?;
                let mut edges = [None; 4];
                for (k, slot) in edges.iter_mut().enumerate() {
                    let v = c.num()?;
                    if mask & (1 << k) != 0 {
                        *slot = Some(v);
                    }
                }
                let page = pages
                    .last_mut()
                    .ok_or_else(|| bad("rideau avant la première page".to_string()))?;
                if page.curtain.replace(edges).is_some() {
                    return Err(bad(format!("deux rideaux sur une page ({at})")));
                }
            }
            17 => {
                let rect = c.int(1)? == 1;
                let (x, y, w, h) = (c.num()?, c.num()?, c.num()?, c.num()?);
                let shade_milli = c.int(1000)?;
                if w <= 0.0 || h <= 0.0 || shade_milli < MIN_SHADE_MILLI {
                    return Err(bad(format!("projecteur invalide à {at}")));
                }
                let page = pages
                    .last_mut()
                    .ok_or_else(|| bad("projecteur avant la première page".to_string()))?;
                let spot = SpotOut {
                    rect,
                    x,
                    y,
                    w,
                    h,
                    shade_milli,
                };
                if page.spotlight.replace(spot).is_some() {
                    return Err(bad(format!("deux projecteurs sur une page ({at})")));
                }
            }
            19 => {
                let o = c.int(99)? as u8;
                let it = match c.int(17)? {
                    _ if o == 0 => return Err(bad(format!("opacité nulle à {at}"))),
                    3 => shape(&mut c)?,
                    4 => stroke(&mut c)?,
                    6 => image(&mut c)?,
                    11 => polygon(&mut c)?,
                    code => return Err(bad(format!("opacité devant le code {code} à {at}"))),
                };
                push(&mut pages, &mut stack, Item::Faded(o, Box::new(it)))?;
            }
            // OP_ALIGN (12) et OP_SPACING (14) ne sont que des suffixes de texte, jamais en tête.
            code => return Err(bad(format!("code inconnu {code} à {at}"))),
        }
    }
    if !stack.is_empty() {
        return Err(bad("groupe non fermé".to_string()));
    }
    Ok(pages)
}

/// Flux témoin W1, partagé par les tests de ce module, de `read.rs`, de `write.rs` (et recopié dans `board-io.test.ts`).
#[cfg(test)]
pub(crate) mod fixtures {
    use super::*;

    pub const W1_OPS: &[f32] = &[
        1.0, 2.0, 0.0, 0.0, 0.0, //
        3.0, 0.0, 1.0, 0.0, 0.0, 1.0, 0.0, 0.0, 10.0, 20.0, 110.0, 70.0, 255.0, 0.0, 0.0, 4.0, 1.0,
        0.0, 0.0, 255.0, //
        4.0, 1.0, 0.0, 0.0, 1.0, 0.0, 0.0, 0.0, 128.0, 0.0, 3.0, 2.0, 0.0, 0.0, 1.0, 10.0, 10.0,
        0.5, //
        5.0, 1.0, 0.0, 0.0, 1.0, 100.0, 200.0, 0.0, 0.0, 300.0, 50.0, 24.0, 0.0, 0.0, 0.0, 2.0,
        0.0, 1.0, 0.0, -1.0, -1.0, -1.0, -1.0, 1.0, 0.0, 32.0, 255.0, 0.0, 0.0, 2.0, //
        6.0, 1.0, 0.0, 0.0, 1.0, 0.0, 0.0, 5.0, 5.0, 64.0, 32.0, 3.0, //
        7.0, //
        3.0, 2.0, 1.0, 0.0, 0.0, 1.0, 0.0, 0.0, 0.0, 0.0, 50.0, 0.0, 0.0, 0.0, 0.0, 2.0, 0.0, 0.0,
        0.0, 0.0, //
        3.0, 3.0, 1.0, 0.0, 0.0, 1.0, 0.0, 0.0, 0.0, 10.0, 50.0, 10.0, 0.0, 0.0, 0.0, 2.0, 0.0,
        0.0, 0.0, 0.0, //
        8.0, //
        1.0,
    ];

    pub fn w1_texts() -> Vec<String> {
        ["Bonjour ", "monde", "Liberation Sans", "images/a.png"]
            .iter()
            .map(|s| s.to_string())
            .collect()
    }

    pub fn w1_list() -> BoardList {
        BoardList {
            ops: W1_OPS.to_vec(),
            texts: w1_texts(),
            warnings: Vec::new(),
        }
    }

    pub fn w1_pages() -> Vec<Page> {
        let black = [0, 0, 0];
        vec![
            Page {
                curtain: None,
                spotlight: None,
                background: Some(black),
                backdrop: None,
                grid: None,
                portrait: false,
                four_three: false,
                items: vec![
                    Item::Shape {
                        kind: ShapeKind::Rect,
                        m: IDENTITY,
                        x0: 10.0,
                        y0: 20.0,
                        x1: 110.0,
                        y1: 70.0,
                        color: [255, 0, 0],
                        width: 4.0,
                        fill: Some([0, 0, 255]),
                        gradient: None,
                    },
                    Item::Stroke {
                        m: IDENTITY,
                        color: [0, 128, 0],
                        width: 3.0,
                        points: vec![[0.0, 0.0, 1.0], [10.0, 10.0, 0.5]],
                    },
                    Item::Text {
                        m: [1.0, 0.0, 0.0, 1.0, 100.0, 200.0],
                        x: 0.0,
                        y: 0.0,
                        w: 300.0,
                        h: 50.0,
                        size: 24.0,
                        color: black,
                        spans: vec![
                            Span {
                                text: "Bonjour ".to_string(),
                                bold: true,
                                ..Span::default()
                            },
                            Span {
                                text: "monde".to_string(),
                                size: Some(32.0),
                                color: Some([255, 0, 0]),
                                font: Some("Liberation Sans".to_string()),
                                ..Span::default()
                            },
                        ],
                        align: Align::Start,
                        spacing: Spacing::default(),
                    },
                    Item::Image {
                        m: IDENTITY,
                        x: 5.0,
                        y: 5.0,
                        w: 64.0,
                        h: 32.0,
                        href: "images/a.png".to_string(),
                    },
                    Item::Group(vec![
                        Item::Shape {
                            kind: ShapeKind::Line,
                            m: IDENTITY,
                            x0: 0.0,
                            y0: 0.0,
                            x1: 50.0,
                            y1: 0.0,
                            color: black,
                            width: 2.0,
                            fill: None,
                            gradient: None,
                        },
                        Item::Shape {
                            kind: ShapeKind::Arrow,
                            m: IDENTITY,
                            x0: 0.0,
                            y0: 10.0,
                            x1: 50.0,
                            y1: 10.0,
                            color: black,
                            width: 2.0,
                            fill: None,
                            gradient: None,
                        },
                    ]),
                ],
            },
            Page::default(),
        ]
    }

    /// Flux témoin W2 (OG89, DA1), recopié dans `apps/web/src/platform/board-list.test.ts` : page 1 portrait (polygone
    /// rouge à contour noir, rectangle arrondi bleu sans fond, texte centré, texte à droite), page 2 paysage vide.
    pub const W2_OPS: &[f32] = &[
        1.0, 10.0, 1.0, //
        11.0, 1.0, 0.0, 0.0, 1.0, 0.0, 0.0, 0.0, 0.0, 0.0, 1.0, 1.0, 255.0, 0.0, 0.0, 3.0, 0.0,
        0.0, 100.0, 0.0, 50.0, 80.0, //
        3.0, 4.0, 1.0, 0.0, 0.0, 1.0, 0.0, 0.0, 10.0, 10.0, 110.0, 60.0, 0.0, 0.0, 255.0, 2.0, 0.0,
        0.0, 0.0, 0.0, //
        5.0, 1.0, 0.0, 0.0, 1.0, 0.0, 0.0, 0.0, 100.0, 200.0, 40.0, 24.0, 0.0, 0.0, 0.0, 1.0, 0.0,
        0.0, 0.0, -1.0, -1.0, -1.0, -1.0, 12.0, 1.0, //
        5.0, 1.0, 0.0, 0.0, 1.0, 0.0, 0.0, 0.0, 200.0, 200.0, 40.0, 24.0, 0.0, 0.0, 0.0, 1.0, 1.0,
        0.0, 0.0, -1.0, -1.0, -1.0, -1.0, 12.0, 2.0, //
        1.0,
    ];

    pub fn w2_texts() -> Vec<String> {
        ["Titre", "Droite"].iter().map(|s| s.to_string()).collect()
    }

    pub fn w2_list() -> BoardList {
        BoardList {
            ops: W2_OPS.to_vec(),
            texts: w2_texts(),
            warnings: Vec::new(),
        }
    }

    pub fn w2_pages() -> Vec<Page> {
        let text = |y: f32, s: &str, align: Align| Item::Text {
            m: IDENTITY,
            x: 0.0,
            y,
            w: 200.0,
            h: 40.0,
            size: 24.0,
            color: [0, 0, 0],
            spans: vec![Span {
                text: s.to_string(),
                ..Span::default()
            }],
            align,
            spacing: Spacing::default(),
        };
        vec![
            Page {
                curtain: None,
                spotlight: None,
                background: None,
                backdrop: None,
                grid: None,
                portrait: true,
                four_three: false,
                items: vec![
                    Item::Polygon {
                        m: IDENTITY,
                        color: [0, 0, 0],
                        width: 1.0,
                        fill: Some([255, 0, 0]),
                        points: vec![[0.0, 0.0], [100.0, 0.0], [50.0, 80.0]],
                        gradient: None,
                    },
                    Item::Shape {
                        kind: ShapeKind::RoundRect,
                        m: IDENTITY,
                        x0: 10.0,
                        y0: 10.0,
                        x1: 110.0,
                        y1: 60.0,
                        color: [0, 0, 255],
                        width: 2.0,
                        fill: None,
                        gradient: None,
                    },
                    text(100.0, "Titre", Align::Center),
                    text(200.0, "Droite", Align::Right),
                ],
            },
            Page::default(),
        ]
    }

    /// Morceaux des flux de la grammaire DA1 (recopiés dans `board-list.test.ts`).
    pub const TEXT: &[f32] = &[
        5.0, 1.0, 0.0, 0.0, 1.0, 0.0, 0.0, 0.0, 0.0, 10.0, 10.0, 16.0, 0.0, 0.0, 0.0, 1.0, 0.0,
        0.0, 0.0, -1.0, -1.0, -1.0, -1.0,
    ];
    pub const TEXT0: &[f32] = &[
        5.0, 1.0, 0.0, 0.0, 1.0, 0.0, 0.0, 0.0, 0.0, 10.0, 10.0, 16.0, 0.0, 0.0, 0.0, 0.0,
    ];
    pub const RECT: &[f32] = &[
        3.0, 0.0, 1.0, 0.0, 0.0, 1.0, 0.0, 0.0, 0.0, 0.0, 10.0, 10.0, 0.0, 0.0, 0.0, 1.0, 0.0, 0.0,
        0.0, 0.0,
    ];
    pub const POLY_HEAD: &[f32] = &[
        11.0, 1.0, 0.0, 0.0, 1.0, 0.0, 0.0, 0.0, 0.0, 0.0, 1.0, 0.0, 0.0, 0.0, 0.0,
    ];

    /// DA1 : flux acceptés.
    pub fn w2_accepted() -> Vec<Vec<f32>> {
        vec![
            W2_OPS.to_vec(),
            vec![1.0, 10.0, 1.0, 2.0, 0.0, 0.0, 0.0],
            [&[1.0][..], TEXT0, &[12.0, 1.0]].concat(),
        ]
    }

    /// DA1 : flux fautifs (`BadList`), dans l'ordre du cadrage.
    pub fn w2_refused() -> Vec<Vec<f32>> {
        let mut shape5 = RECT.to_vec();
        shape5[1] = 5.0;
        vec![
            vec![10.0, 1.0],
            vec![1.0, 2.0, 0.0, 0.0, 0.0, 10.0, 1.0],
            [&[1.0][..], RECT, &[10.0, 1.0]].concat(),
            vec![1.0, 10.0, 1.0, 10.0, 1.0],
            vec![1.0, 10.0, 0.0],
            vec![1.0, 10.0, 3.0],
            vec![1.0, 12.0, 1.0],
            vec![1.0, 7.0, 8.0, 12.0, 1.0],
            [&[1.0][..], RECT, &[12.0, 1.0]].concat(),
            [&[1.0][..], TEXT, &[12.0, 1.0, 12.0, 2.0]].concat(),
            [&[1.0][..], TEXT, &[12.0, 0.0]].concat(),
            [&[1.0][..], &shape5[..]].concat(),
            [&[1.0][..], POLY_HEAD, &[0.0]].concat(),
            [&[1.0][..], POLY_HEAD, &[1.0, 0.0, 0.0]].concat(),
            [&[1.0][..], POLY_HEAD, &[2.0, 0.0, 0.0, 10.0, 0.0]].concat(),
            [&[1.0][..], POLY_HEAD, &[1_000_001.0]].concat(),
        ]
    }

    /// Flux témoin W3 (OG91, DA5), recopié dans `apps/web/src/platform/board-list.test.ts` : une page paysage, texte
    /// « Titre » justifié (interligne 1,2, espace après 0,5), texte « Droite » centré (espace avant 1). Interligne et
    /// espaces en millièmes entiers (D23) : 1,2 reste 1,2 après le `Float32Array` de la page.
    pub const W3_OPS: &[f32] = &[
        1.0, //
        5.0, 1.0, 0.0, 0.0, 1.0, 0.0, 0.0, 0.0, 100.0, 200.0, 40.0, 24.0, 0.0, 0.0, 0.0, 1.0, 0.0,
        0.0, 0.0, -1.0, -1.0, -1.0, -1.0, 12.0, 3.0, 14.0, 1200.0, 0.0, 500.0, //
        5.0, 1.0, 0.0, 0.0, 1.0, 0.0, 0.0, 0.0, 200.0, 200.0, 40.0, 24.0, 0.0, 0.0, 0.0, 1.0, 1.0,
        0.0, 0.0, -1.0, -1.0, -1.0, -1.0, 12.0, 1.0, 14.0, 1250.0, 1000.0, 0.0,
    ];

    pub fn w3_list() -> BoardList {
        BoardList {
            ops: W3_OPS.to_vec(),
            texts: w2_texts(),
            warnings: Vec::new(),
        }
    }

    pub fn w3_pages() -> Vec<Page> {
        let text = |y: f32, s: &str, align: Align, spacing: Spacing| Item::Text {
            m: IDENTITY,
            x: 0.0,
            y,
            w: 200.0,
            h: 40.0,
            size: 24.0,
            color: [0, 0, 0],
            spans: vec![Span {
                text: s.to_string(),
                ..Span::default()
            }],
            align,
            spacing,
        };
        vec![Page {
            items: vec![
                text(
                    100.0,
                    "Titre",
                    Align::Justify,
                    Spacing {
                        line_height: Some(1.2),
                        before: 0.0,
                        after: 0.5,
                    },
                ),
                text(
                    200.0,
                    "Droite",
                    Align::Center,
                    Spacing {
                        line_height: None,
                        before: 1.0,
                        after: 0.0,
                    },
                ),
            ],
            ..Page::default()
        }]
    }

    /// DA5 : flux acceptés (recopiés dans `board-list.test.ts`).
    pub fn w3_accepted() -> Vec<Vec<f32>> {
        vec![
            W3_OPS.to_vec(),
            [&[1.0][..], TEXT, &[12.0, 3.0]].concat(),
            [&[1.0][..], TEXT, &[14.0, 1250.0, 0.0, 0.0]].concat(),
            [&[1.0][..], TEXT0, &[14.0, 9000.0, 20000.0, 0.0]].concat(),
            [&[1.0][..], TEXT, &[12.0, 2.0, 14.0, 500.0, 10000.0, 1.0]].concat(),
        ]
    }

    /// DA5 : flux fautifs (`BadList`), dans l'ordre du plan.
    pub fn w3_refused() -> Vec<Vec<f32>> {
        vec![
            [&[1.0][..], TEXT, &[12.0, 4.0]].concat(),
            [&[1.0][..], TEXT, &[14.0, 1.5, 0.0, 0.0]].concat(),
            [&[1.0][..], TEXT, &[14.0, 1250.0, 0.0]].concat(),
            [&[1.0][..], TEXT, &[14.0, -1.0, 0.0, 0.0]].concat(),
            vec![1.0, 14.0, 1250.0, 0.0, 0.0],
            [&[1.0][..], TEXT, &[14.0, 1250.0, 0.0, 0.0, 12.0, 1.0]].concat(),
            [
                &[1.0][..],
                TEXT,
                &[14.0, 1250.0, 0.0, 0.0, 14.0, 1250.0, 0.0, 0.0],
            ]
            .concat(),
            [&[1.0][..], RECT, &[14.0, 1250.0, 0.0, 0.0]].concat(),
        ]
    }
}

#[cfg(test)]
mod tests {
    use super::fixtures::*;
    use super::*;

    /// Flux témoin C1 (OH13) : page à rideau (haut 270, bas 810) et projecteur rectangle ; page nue. Recopié dans
    /// `board-io.test.ts` : parité du décodage des codes 16 et 17 (DA-4).
    pub(crate) const C1_OPS: &[f32] = &[
        1.0, 16.0, 3.0, 270.0, 810.0, 0.0, 0.0, 17.0, 1.0, 100.0, 50.0, 400.0, 300.0,
        600.0, //
        1.0,
    ];

    #[test]
    fn covers_stream_round_trip() {
        let pages = vec![
            Page {
                curtain: Some([Some(270.0), Some(810.0), None, None]),
                spotlight: Some(SpotOut {
                    rect: true,
                    x: 100.0,
                    y: 50.0,
                    w: 400.0,
                    h: 300.0,
                    shade_milli: 600,
                }),
                ..Page::default()
            },
            Page::default(),
        ];
        let l = encode(&pages);
        assert_eq!(l.ops, C1_OPS);
        assert_eq!(parse(&l).unwrap(), pages);
    }

    #[test]
    fn covers_stream_refuses_bad_values() {
        for ops in [
            vec![16.0, 0.0, 0.0, 0.0, 0.0, 0.0], // rideau avant la première page
            vec![17.0, 0.0, 0.0, 0.0, 10.0, 10.0, 750.0], // projecteur avant la première page
            vec![1.0, 16.0, 16.0, 0.0, 0.0, 0.0, 0.0], // masque > 15
            vec![
                1.0, 16.0, 0.0, 0.0, 0.0, 0.0, 0.0, 16.0, 0.0, 0.0, 0.0, 0.0, 0.0,
            ], // deux rideaux
            vec![1.0, 17.0, 0.0, 0.0, 0.0, 0.0, 10.0, 750.0], // w = 0
            vec![1.0, 17.0, 2.0, 0.0, 0.0, 10.0, 10.0, 750.0], // forme 2
            vec![1.0, 17.0, 0.0, 0.0, 0.0, 10.0, 10.0, 200.0], // ombre < 300
            vec![
                1.0, 17.0, 0.0, 0.0, 0.0, 10.0, 10.0, 750.0, 17.0, 0.0, 0.0, 0.0, 10.0, 10.0, 750.0,
            ], // deux projecteurs
        ] {
            let l = BoardList {
                ops: ops.clone(),
                texts: Vec::new(),
                warnings: Vec::new(),
            };
            assert!(parse(&l).is_err(), "{ops:?}");
        }
    }

    #[test]
    fn covers_stream_absent_edge_is_written_zero_and_read_none() {
        let p = Page {
            curtain: Some([None, None, None, Some(1500.0)]),
            ..Page::default()
        };
        let l = encode(std::slice::from_ref(&p));
        assert_eq!(l.ops, vec![1.0, 16.0, 8.0, 0.0, 0.0, 0.0, 1500.0]);
        assert_eq!(parse(&l).unwrap(), vec![p]);
    }

    /// Flux témoin W1, joué aussi par `board-io.test.ts` (T5) : parité du codage (D6).
    #[test]
    fn golden_w1_parses_to_the_expected_pages() {
        assert_eq!(parse(&w1_list()).expect("W1"), w1_pages());
    }

    #[test]
    fn encode_of_w1_pages_gives_w1_back() {
        let l = encode(&w1_pages());
        assert_eq!(l.ops, W1_OPS.to_vec());
        assert_eq!(l.texts, w1_texts());
        assert!(l.warnings.is_empty());
    }

    /// W2 (OG89, DA1), joué aussi par `board-list.test.ts` : parité du codage.
    #[test]
    fn golden_w2_parses_to_the_expected_pages() {
        assert_eq!(parse(&w2_list()).expect("W2"), w2_pages());
    }

    #[test]
    fn encode_of_w2_pages_gives_w2_back() {
        let l = encode(&w2_pages());
        assert_eq!(l.ops, W2_OPS.to_vec());
        assert_eq!(l.texts, w2_texts());
    }

    /// DA1 : mêmes flux acceptés et fautifs que `board-list.test.ts` (Review Focus 4).
    #[test]
    fn w2_grammar_accepts_and_refuses_like_the_page() {
        let list = |ops: Vec<f32>| BoardList {
            ops,
            texts: w2_texts(),
            warnings: Vec::new(),
        };
        for ops in w2_accepted() {
            assert!(parse(&list(ops.clone())).is_ok(), "{ops:?}");
        }
        for ops in w2_refused() {
            match parse(&list(ops.clone())) {
                Err(e @ BoardError::BadList(_)) => {
                    assert!(
                        e.to_string().starts_with("liste de tableau invalide : "),
                        "{e}"
                    )
                }
                other => panic!("{ops:?} : {other:?}"),
            }
        }
        let p = parse(&list(vec![1.0, 10.0, 1.0, 2.0, 0.0, 0.0, 0.0])).expect("portrait et fond");
        assert!(p[0].portrait && p[0].background == Some([0, 0, 0]));
        // OH72 : `10, 2` = page 4:3 ; 0 et 3 refusés (plus haut, avec les flux invalides).
        let p = parse(&list(vec![1.0, 10.0, 2.0, 2.0, 0.0, 0.0, 0.0])).expect("4:3 et fond");
        assert!(p[0].four_three && !p[0].portrait && p[0].background == Some([0, 0, 0]));
        let t =
            parse(&list([&[1.0][..], TEXT0, &[12.0, 1.0]].concat())).expect("texte vide centré");
        assert!(matches!(
            &t[0].items[..],
            [Item::Text { spans, align: Align::Center, .. }] if spans.is_empty()
        ));
    }

    /// W3 (OG91, DA5), joué aussi par `board-list.test.ts` : justifié et espacement relus, puis réécrits aux mêmes
    /// nombres (millièmes entiers, jamais les `f32` bruts : `14, 1.2, 0, 0.5` ferait échouer la parité).
    #[test]
    fn og91_golden_w3_parses_and_encodes_back() {
        assert_eq!(parse(&w3_list()).expect("W3"), w3_pages());
        let l = encode(&w3_pages());
        assert_eq!(l.ops, W3_OPS.to_vec());
        assert_eq!(l.texts, w2_texts());
        assert!(l.warnings.is_empty());
    }

    /// DA5 : mêmes flux acceptés et fautifs que `board-list.test.ts` ; bornes du domaine gardées.
    #[test]
    fn og91_w3_grammar_like_the_page() {
        let list = |ops: Vec<f32>| BoardList {
            ops,
            texts: w2_texts(),
            warnings: Vec::new(),
        };
        for ops in w3_accepted() {
            assert!(parse(&list(ops.clone())).is_ok(), "{ops:?}");
        }
        for ops in w3_refused() {
            match parse(&list(ops.clone())) {
                Err(e @ BoardError::BadList(_)) => {
                    assert!(
                        e.to_string().starts_with("liste de tableau invalide : "),
                        "{e}"
                    )
                }
                other => panic!("{ops:?} : {other:?}"),
            }
        }
        let p = parse(&list(
            [&[1.0][..], TEXT, &[12.0, 2.0, 14.0, 500.0, 10000.0, 1.0]].concat(),
        ))
        .expect("bornes");
        assert!(matches!(
            &p[0].items[..],
            [Item::Text { align: Align::Right, spacing, .. }]
                if *spacing == Spacing { line_height: Some(0.5), before: 10.0, after: 0.001 }
        ));
        let j = parse(&list([&[1.0][..], TEXT, &[12.0, 3.0]].concat())).expect("justifié");
        assert!(matches!(
            &j[0].items[..],
            [Item::Text { align: Align::Justify, spacing, .. }] if *spacing == Spacing::default()
        ));
    }

    /// D23 : une valeur hors domaine est omise (champ neutre), jamais une erreur : le texte reste ; le neutre explicite
    /// `14, 1250, 0, 0` se relit neutre et se réécrit sans suffixe.
    #[test]
    fn og91_spacing_out_of_domain_omitted_text_kept() {
        let list = |ops: Vec<f32>| BoardList {
            ops,
            texts: w2_texts(),
            warnings: Vec::new(),
        };
        for tail in [
            &[14.0, 9000.0, 20000.0, 0.0][..],
            &[14.0, 499.0, 0.0, 10001.0][..],
            &[14.0, 4001.0, 0.0, 0.0][..],
        ] {
            let p = parse(&list([&[1.0][..], TEXT0, tail].concat())).expect("hors domaine : omis");
            assert!(
                matches!(&p[0].items[..], [Item::Text { spacing, .. }] if *spacing == Spacing::default()),
                "{tail:?}"
            );
        }
        let p = parse(&list(
            [&[1.0][..], TEXT, &[14.0, 1250.0, 0.0, 0.0]].concat(),
        ))
        .expect("neutre");
        assert_eq!(encode(&p).ops, [&[1.0][..], TEXT].concat());
    }

    /// OG93 : fond image d'une page (`13, index du chemin`), après le format et la couleur de fond ; relu à l'identique ;
    /// avant toute page, index hors des textes, ou deux fois sur une page : refus.
    #[test]
    fn backdrop_is_written_after_the_background_and_read_back() {
        let page = Page {
            curtain: None,
            spotlight: None,
            background: Some([1, 2, 3]),
            backdrop: Some("images/fond.png".into()),
            grid: None,
            portrait: true,
            four_three: false,
            items: Vec::new(),
        };
        let l = encode(std::slice::from_ref(&page));
        assert_eq!(l.ops, vec![1.0, 10.0, 1.0, 2.0, 1.0, 2.0, 3.0, 13.0, 0.0]);
        assert_eq!(l.texts, vec!["images/fond.png".to_string()]);
        assert_eq!(parse(&l).expect("relu"), vec![page]);
        let texts = vec!["a".to_string()];
        for ops in [
            vec![13.0, 0.0],
            vec![1.0, 13.0, 1.0],
            vec![1.0, 13.0, 0.0, 13.0, 0.0],
        ] {
            let l = BoardList {
                ops: ops.clone(),
                texts: texts.clone(),
                warnings: Vec::new(),
            };
            assert!(matches!(parse(&l), Err(BoardError::BadList(_))), "{ops:?}");
        }
    }

    /// D3 : une page et un texte neutres s'écrivent comme aujourd'hui (aucun code neuf) ; W1 reste couvert par
    /// `encode_of_w1_pages_gives_w1_back`.
    #[test]
    fn neutral_page_and_text_write_no_new_code() {
        assert_eq!(encode(&[Page::default()]).ops, vec![1.0]);
        let page = Page {
            curtain: None,
            spotlight: None,
            background: None,
            backdrop: None,
            grid: None,
            portrait: false,
            four_three: false,
            items: vec![Item::Text {
                m: IDENTITY,
                x: 0.0,
                y: 0.0,
                w: 10.0,
                h: 10.0,
                size: 16.0,
                color: [0, 0, 0],
                spans: Vec::new(),
                align: Align::Start,
                spacing: Spacing::default(),
            }],
        };
        assert_eq!(encode(&[page]).ops, [&[1.0][..], TEXT0].concat());
    }

    /// Curseur de `pdf.rs` : chaque nombre contrôlé avant usage. Les deux derniers flux ne sont refusés que par un
    /// curseur qui contrôle aussi les marques d'absence (−1, −1, −1 pour une couleur, −1 pour une police).
    #[test]
    fn bad_streams_are_bad_list() {
        let texts = w1_texts();
        let text_head = [
            1.0, 5.0, 1.0, 0.0, 0.0, 1.0, 0.0, 0.0, 0.0, 0.0, 10.0, 10.0, 12.0, 0.0, 0.0, 0.0, 1.0,
            0.0, 0.0, 0.0,
        ];
        let mixed_color = [&text_head[..], &[-1.0, 5.0, 5.0, -1.0]].concat();
        let odd_font = [&text_head[..], &[-1.0, -1.0, -1.0, -0.5]].concat();
        for ops in [
            &[13.0][..],
            &[3.0, 0.0][..],
            &[1.0, 7.0][..],
            &[1.0, 8.0][..],
            &[1.0, 2.0, 256.0, 0.0, 0.0][..],
            &[
                1.0, 6.0, 1.0, 0.0, 0.0, 1.0, 0.0, 0.0, 0.0, 0.0, 1.0, 1.0, 9.0,
            ][..],
            &[1.0, 4.0, 1.0, 0.0, 0.0, 1.0, 0.0, f32::NAN][..],
            &[1.0, 3.0, 7.0][..],
            &[
                1.0,
                4.0,
                1.0,
                0.0,
                0.0,
                1.0,
                0.0,
                0.0,
                0.0,
                0.0,
                0.0,
                1.0,
                1_000_000.0,
            ][..],
            &mixed_color[..],
            &odd_font[..],
        ] {
            let l = BoardList {
                ops: ops.to_vec(),
                texts: texts.clone(),
                warnings: Vec::new(),
            };
            assert!(matches!(parse(&l), Err(BoardError::BadList(_))), "{ops:?}");
        }
    }

    #[test]
    fn dialect_parse_knows_board_dialects() {
        assert_eq!(Dialect::parse("iwb"), Some(Dialect::Iwb));
        assert_eq!(Dialect::parse("ubz"), Some(Dialect::Ubz));
        assert_eq!(Dialect::parse("notebook"), Some(Dialect::Notebook));
        assert_eq!(Dialect::parse("pdf"), None);
        assert_eq!(Dialect::parse("olf"), None);
        assert_eq!(Dialect::parse("flipchart"), None);
    }

    fn near(got: Option<[f32; 4]>, want: [f32; 4]) -> bool {
        got.is_some_and(|g| g.iter().zip(want).all(|(a, b)| (a - b).abs() <= 1e-3))
    }

    #[test]
    fn rect_of_reads_four_and_five_point_rectangles() {
        let r = [[0.0, 0.0], [10.0, 0.0], [10.0, 5.0], [0.0, 5.0]];
        let want = [0.0, 0.0, 10.0, 5.0];
        assert_eq!(rect_of(&r), Some(want));
        assert_eq!(rect_of(&[r[0], r[1], r[2], r[3], r[0]]), Some(want));
        assert_eq!(rect_of(&[r[3], r[2], r[1], r[0]]), Some(want));
        // Premier côté vertical.
        assert_eq!(rect_of(&[r[1], r[2], r[3], r[0]]), Some(want));
        // Tolérance 1e-3, pas `==` : sommets bruités et 5e point presque égal au premier.
        let noisy = [
            [0.0, 0.0],
            [10.0, 0.0005],
            [10.0005, 5.0],
            [0.0, 5.0004],
            [0.0004, -0.0003],
        ];
        assert!(near(rect_of(&noisy), want), "{:?}", rect_of(&noisy));
        assert!(
            near(rect_of(&noisy[..4]), want),
            "{:?}",
            rect_of(&noisy[..4])
        );
    }

    #[test]
    fn rect_of_refuses_slanted_flat_and_short() {
        let diamond = [[5.0, 0.0], [10.0, 5.0], [5.0, 10.0], [0.0, 5.0]];
        assert_eq!(rect_of(&diamond), None);
        assert_eq!(rect_of(&[[0.0, 0.0], [10.0, 0.0], [10.0, 5.0]]), None);
        let r = [[0.0, 0.0], [10.0, 0.0], [10.0, 5.0], [0.0, 5.0]];
        assert_eq!(rect_of(&[r[0], r[1], r[2], r[3], [3.0, 3.0]]), None);
        assert_eq!(rect_of(&[r[0], r[1], r[2], r[3], r[0], r[1]]), None);
        // Côtés croisés (alignés deux à deux mais non consécutifs).
        assert_eq!(rect_of(&[r[0], r[1], r[3], r[2]]), None);
        let flat = [[0.0, 0.0], [10.0, 0.0], [10.0, 0.0], [0.0, 0.0]];
        assert_eq!(rect_of(&flat), None);
        let thin = [[0.0, 0.0], [10.0, 0.0], [10.0, 0.0005], [0.0, 0.0005]];
        assert_eq!(rect_of(&thin), None);
        assert_eq!(
            rect_of(&[[0.0, 0.0], [f32::NAN, 0.0], [10.0, 5.0], [0.0, 5.0]]),
            None
        );
        assert_eq!(rect_of(&[]), None);
    }

    #[test]
    fn errors_display_in_french() {
        assert_eq!(
            BoardError::Broken("cadre de page invalide".into()).to_string(),
            "fichier endommagé : cadre de page invalide"
        );
        assert_eq!(
            BoardError::TooBig.to_string(),
            "fichier de tableau trop gros (plus de 100 000 éléments)"
        );
        assert_eq!(
            BoardError::BadList("x".into()).to_string(),
            "liste de tableau invalide : x"
        );
    }

    #[test]
    fn compose_applies_right_then_left() {
        let scale = [2.0, 0.0, 0.0, 2.0, 0.0, 0.0];
        let shift = [1.0, 0.0, 0.0, 1.0, 10.0, 5.0];
        assert_eq!(compose(&scale, &shift), [2.0, 0.0, 0.0, 2.0, 20.0, 10.0]);
        assert_eq!(apply(&compose(&scale, &shift), 1.0, 1.0), (22.0, 12.0));
    }

    /// Patron écarté (DAU1, D6) : un `Doc` ou une commande du cœur dans `formats`, ou une sérialisation JSON. Le module
    /// `board` (lecteur, écrivain, texte de Qt compris) n'échange que le flux plat ; la page traduit.
    #[test]
    fn board_module_speaks_only_the_flat_stream() {
        let forbidden = [concat!("roomboard", "_core"), concat!("ser", "de")];
        for (file, src) in [
            ("board.rs", include_str!("board.rs")),
            ("board/read.rs", include_str!("board/read.rs")),
            ("board/write.rs", include_str!("board/write.rs")),
            ("board/qt_html.rs", include_str!("board/qt_html.rs")),
            ("board/notebook.rs", include_str!("board/notebook.rs")),
        ] {
            for f in forbidden {
                assert!(
                    !src.contains(f),
                    "{file} contient « {f} » : la page traduit le flux (DAU1, D6)"
                );
            }
        }
    }

    #[test]
    fn group_depth_is_bounded() {
        let mut ops = vec![1.0];
        ops.extend(std::iter::repeat_n(7.0, 20000));
        ops.extend(std::iter::repeat_n(8.0, 20000));
        let l = BoardList {
            ops,
            texts: Vec::new(),
            warnings: Vec::new(),
        };
        assert!(matches!(parse(&l), Err(BoardError::BadList(_))));
        let mut ops = vec![1.0];
        ops.extend(std::iter::repeat_n(7.0, 256));
        ops.extend(std::iter::repeat_n(8.0, 256));
        let l = BoardList {
            ops,
            texts: Vec::new(),
            warnings: Vec::new(),
        };
        assert!(parse(&l).is_ok());
    }

    /// Flux témoin G1 (OG70), joué aussi par `board-io.test.ts` : une page à grille de deux niveaux, puis une page nue.
    const G1_OPS: &[f32] = &[
        1.0, 9.0, 1.0, 1.0, 0.0, 2.0, //
        0.0, 40.0, 40.0, 0.0, 0.0, 200.0, 200.0, 200.0, 0.0, 1.0, 1.0, 1.0, //
        2.0, 80.0, 60.0, 10.0, 20.0, 0.0, 0.0, 255.0, 2.0, 2.0, 0.0, 0.0, //
        1.0,
    ];

    fn g1_pages() -> Vec<Page> {
        let grid = Grid {
            visible: true,
            snap: true,
            above: false,
            levels: vec![
                GridLevel {
                    kind: GridKind::Squares,
                    spacing: [40.0, 40.0],
                    origin: [0.0, 0.0],
                    color: [200, 200, 200],
                    line: GridLine::Solid,
                    line_width: 1.0,
                    snap: true,
                    visible: true,
                },
                GridLevel {
                    kind: GridKind::Dots,
                    spacing: [80.0, 60.0],
                    origin: [10.0, 20.0],
                    color: [0, 0, 255],
                    line: GridLine::Dotted,
                    line_width: 2.0,
                    snap: false,
                    visible: false,
                },
            ],
        };
        vec![
            Page {
                grid: Some(grid),
                ..Page::default()
            },
            Page::default(),
        ]
    }

    fn ops(v: &[f32]) -> BoardList {
        BoardList {
            ops: v.to_vec(),
            texts: Vec::new(),
            warnings: Vec::new(),
        }
    }

    #[test]
    fn golden_g1_grid_round_trips() {
        assert_eq!(parse(&ops(G1_OPS)).expect("G1"), g1_pages());
        assert_eq!(encode(&g1_pages()).ops, G1_OPS.to_vec());
    }

    /// OH72 : une page 4:3 s'écrit `10, 2` juste après la page, et se relit à l'identique.
    #[test]
    fn four_three_page_round_trips() {
        let pages = vec![Page {
            four_three: true,
            ..Page::default()
        }];
        assert_eq!(encode(&pages).ops, vec![1.0, 10.0, 2.0]);
        assert_eq!(parse(&ops(&[1.0, 10.0, 2.0])).expect("4:3"), pages);
    }

    /// OI74 : un polygone à dégradé porte le suffixe `OP_GRADIENT` après ses sommets (`polygon()` de `board-list.ts`)
    /// et se relit à l'identique.
    #[test]
    fn gradient_polygon_round_trips() {
        let g = Gradient {
            radial: true,
            m: [2.0, 0.0, 0.0, 3.0, 4.0, 5.0],
            geo: [0.5, 0.5, 0.0, 0.5, 0.5, 0.5],
            stops: vec![(0.0, [0, 255, 0]), (1.0, [255, 255, 255])],
        };
        let pages = vec![Page {
            items: vec![Item::Polygon {
                m: IDENTITY,
                color: [0, 0, 0],
                width: 2.0,
                fill: Some([0, 255, 0]),
                points: vec![[0.0, 0.0], [10.0, 0.0], [5.0, 5.0]],
                gradient: Some(g),
            }],
            ..Page::default()
        }];
        let list = encode(&pages);
        let at = list
            .ops
            .iter()
            .rposition(|v| *v == OP_GRADIENT)
            .expect("suffixe");
        assert_eq!(list.ops[at - 1], 5.0, "après le dernier sommet");
        assert_eq!(parse(&list).expect("polygone à dégradé"), pages);
    }

    /// OG70 × OG89 : le format de page (10) précède la grille (9) ; `encode` et `parse` restent réciproques.
    #[test]
    fn portrait_page_with_grid_round_trips() {
        let mut pages = g1_pages();
        pages[0].portrait = true;
        let ops = [&[1.0, 10.0, 1.0][..], &G1_OPS[1..]].concat();
        assert_eq!(encode(&pages).ops, ops);
        assert_eq!(parse(&self::ops(&ops)).expect("portrait et grille"), pages);
        // Grille avant le format : le format n'est plus « juste après la page ».
        let swapped = [&G1_OPS[..30], &[10.0, 1.0][..], &G1_OPS[30..]].concat();
        assert!(matches!(
            parse(&self::ops(&swapped)),
            Err(BoardError::BadList(_))
        ));
    }

    #[test]
    fn bad_grids_are_refused() {
        let level = |kind: f32, sx: f32, line: f32, width: f32| {
            vec![
                1.0, 9.0, 1.0, 1.0, 0.0, 1.0, kind, sx, 40.0, 0.0, 0.0, 0.0, 0.0, 0.0, line, width,
                1.0, 1.0,
            ]
        };
        assert!(parse(&ops(&level(0.0, 40.0, 0.0, 1.0))).is_ok());
        for bad_list in [
            level(3.0, 40.0, 0.0, 1.0),
            level(0.0, 0.0, 0.0, 1.0),
            level(0.0, 40.0, 3.0, 1.0),
            level(0.0, 40.0, 0.0, 9.0),
            level(0.0, 40.0, 0.0, 0.5),
            vec![9.0, 0.0, 0.0, 0.0, 0.0],
            vec![1.0, 9.0, 0.0, 0.0, 0.0, 0.0, 9.0, 0.0, 0.0, 0.0, 0.0],
            vec![1.0, 9.0, 0.0, 0.0, 0.0, 17.0],
            vec![1.0, 9.0, 2.0, 0.0, 0.0, 0.0],
        ] {
            assert!(
                matches!(parse(&ops(&bad_list)), Err(BoardError::BadList(_))),
                "{bad_list:?}"
            );
        }
    }
}
