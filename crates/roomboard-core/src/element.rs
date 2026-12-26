//! Valeurs du schéma D2 : constantes, vues, conversions entre les valeurs yrs (`Out`, `Any`) et les types Rust.
use std::sync::Arc;

use yrs::{Any, In, Map, MapRef, Number, Out, ReadTxn};

use crate::asset::is_asset_id;
use crate::grid::GridView;
use crate::image::{ImageParams, TransparentView};
use crate::media::MediaView;
use crate::query::Bounds;
use crate::rich_text::TextSpanView;
use crate::table::TableView;

pub const SCHEMA: u32 = 1;
pub const PAGE_WIDTH: f64 = 1920.0;
pub const PAGE_HEIGHT: f64 = 1080.0;
/// Hauteur d'une page Portrait (décision 3) : largeur gardée, rapport 9:16.
pub const PORTRAIT_HEIGHT: f64 = 1920.0 * 16.0 / 9.0;
/// Hauteur d'une page 4:3 (OH72, page SMART) : largeur gardée, rapport 4:3.
pub const FOUR_THREE_HEIGHT: f64 = 1920.0 * 3.0 / 4.0;
/// Seule valeur de `mode` écrite par cette version (page infinie).
pub const INFINITE_MODE: &str = "infinite";
pub const DEFAULT_BACKGROUND: &str = "#ffffff";

/// Transformation affine [a, b, c, d, e, f] : x' = a·x + c·y + e ; y' = b·x + d·y + f (D4).
pub type Transform = [f64; 6];
pub const IDENTITY: Transform = [1.0, 0.0, 0.0, 1.0, 0.0, 0.0];

#[derive(Debug, Clone, PartialEq, serde::Serialize)]
pub struct StrokeStyle {
    pub color: String,
    pub width: f32,
}

/// Types d'élément que ce cœur sait lire (C10a : `table`, C14 : `media`, C15 : `model3d`, C8 : `fill`) ; tout autre
/// `kind` est gardé et rendu comme élément inconnu (U3, K8).
pub const KNOWN_KINDS: [&str; 8] = [
    "stroke", "shape", "text", "image", "table", "media", "model3d", "fill",
];
/// Boîte d'un élément inconnu sans `w`, `h` lisibles (K8, HK7).
pub const UNKNOWN_BOX: f64 = 100.0;
/// Seul ajustement de fond écrit par cette version : largeur de la page (K6, HK1).
pub const FIT_WIDTH: &str = "width";
/// Genre du fond d'une page venue d'un PDF (C12, PF5) : `page` y désigne la page d'origine, à partir de 0.
pub const PDF_PAGE_KIND: &str = "pdf-page";

/// Disposition d'une page (décisions 3, 4, 6) : Paysage, Portrait et 4:3 (OH72) sont des pages (`mode` absent, hauteur
/// 1080, `PORTRAIT_HEIGHT` ou `FOUR_THREE_HEIGHT`) ; Infini écrit `mode = "infinite"` et garde la hauteur.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum PageLayout {
    Landscape,
    Portrait,
    FourThree,
    Infinite,
}

impl PageLayout {
    pub fn parse(s: &str) -> Option<PageLayout> {
        match s {
            "landscape" => Some(PageLayout::Landscape),
            "portrait" => Some(PageLayout::Portrait),
            "four-three" => Some(PageLayout::FourThree),
            "infinite" => Some(PageLayout::Infinite),
            _ => None,
        }
    }

    pub fn as_str(self) -> &'static str {
        match self {
            PageLayout::Landscape => "landscape",
            PageLayout::Portrait => "portrait",
            PageLayout::FourThree => "four-three",
            PageLayout::Infinite => "infinite",
        }
    }

    /// Hauteur écrite d'une page neuve ou changée de disposition ; Infini part de 1 080 (décision 6).
    pub fn height(self) -> f64 {
        match self {
            PageLayout::Portrait => PORTRAIT_HEIGHT,
            PageLayout::FourThree => FOUR_THREE_HEIGHT,
            PageLayout::Landscape | PageLayout::Infinite => PAGE_HEIGHT,
        }
    }
}

#[derive(Debug, Clone, PartialEq, serde::Serialize)]
pub struct PageView {
    pub id: String,
    pub width: f64,
    pub height: f64,
    pub background: String,
    pub backdrop: Option<BackdropView>,
    /// Grille de page (U31, C9) ; `None` sans champ `grid` lisible (G4).
    pub grid: Option<GridView>,
    /// `"page"` ou `"infinite"` ; champ `mode` absent ou inconnu : `"page"` (U3).
    pub mode: String,
    /// OH13 (#9) : rideau de la page (racine `covers`) ; `None` sans champ lisible, clé absente de la vue (C2).
    #[serde(skip_serializing_if = "Option::is_none")]
    pub curtain: Option<crate::cover::Curtain>,
    /// OH13 (#9) : projecteur de la page (racine `covers`) ; `None` sans champ lisible, clé absente de la vue (C2).
    #[serde(skip_serializing_if = "Option::is_none")]
    pub spotlight: Option<crate::cover::Spotlight>,
}

/// Fond de page (U6, K6, K9) : valeurs brutes, `rect` calculé par le cœur (DAK4).
#[derive(Debug, Clone, PartialEq, serde::Serialize)]
pub struct BackdropView {
    pub asset: String,
    pub kind: String,
    /// Indice de page à partir de 0 d'un fond `pdf-page` (C12, PF5) ; `None` absent ou illisible.
    pub page: Option<u32>,
    pub w: Option<f64>,
    pub h: Option<f64>,
    pub fit: String,
    pub rect: Option<Bounds>,
    /// C16 (O16, O17) : empreinte de l'original Office d'un fond `pdf-page` converti ; `None` absent ou non conforme.
    pub original: Option<String>,
}

/// Image (U5, K5 ; C5, I8) : `w`, `h` = taille source en pixels ; boîte locale = boîte affichée (`display_size`).
/// Réglages (U29) : absents quand ils sont neutres (I4), lus tolérants (`image::read_params`).
#[derive(Debug, Clone, Default, PartialEq, serde::Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ImageView {
    pub asset: String,
    pub w: f64,
    pub h: f64,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub crop: Option<[u32; 4]>,
    #[serde(skip_serializing_if = "std::ops::Not::not")]
    pub flip_x: bool,
    #[serde(skip_serializing_if = "std::ops::Not::not")]
    pub flip_y: bool,
    #[serde(skip_serializing_if = "crate::image::is_zero_u8")]
    pub quarter_turns: u8,
    #[serde(skip_serializing_if = "crate::image::is_zero_i8")]
    pub brightness: i8,
    #[serde(skip_serializing_if = "crate::image::is_zero_i8")]
    pub contrast: i8,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub transparent: Option<TransparentView>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub effects: Option<f64>,
    /// C6b (B12) : asset d'avant le premier remplissage au pot, pour « Rétablir l'original » ; absent sinon (ou illisible, U3).
    #[serde(skip_serializing_if = "Option::is_none")]
    pub source_asset: Option<String>,
}

impl ImageView {
    /// Boîte affichée (I8) : `(bw, bh)` en pixels source.
    pub fn display_size(&self) -> (f64, f64) {
        crate::image::display_size(self.w, self.h, self.crop, self.quarter_turns)
    }

    /// Réglages (C5), sous la forme comparée par `SetImageParams`.
    pub fn params(&self) -> ImageParams {
        ImageParams {
            crop: self.crop,
            flip_x: self.flip_x,
            flip_y: self.flip_y,
            quarter_turns: self.quarter_turns,
            brightness: self.brightness,
            contrast: self.contrast,
            transparent: self.transparent.clone(),
            effects: self.effects.map_or(0, |v| v as u64),
        }
    }
}

/// `kind` d'un cadre (OI68) : gardé comme inconnu, sans forme pour le cœur (ni toucher, ni boîte, ni mur du pot).
pub const FRAME_KIND: &str = "frame";

/// Élément d'un `kind` inconnu (U3, K8) : dessiné comme un cadre ; `source_kind` = le `kind` lu.
#[derive(Debug, Clone, PartialEq, serde::Serialize)]
#[serde(rename_all = "camelCase")]
pub struct UnknownView {
    pub source_kind: String,
    pub w: f64,
    pub h: f64,
    /// Nom d'un cadre (OI68) : chaîne non vide de la clé `label`, absent sinon.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub label: Option<String>,
}

/// Élément `fill` (C8, Q12) : couleur et boîte ; les anneaux passent par `Document::fill_rings`, jamais par la vue.
#[derive(Debug, Clone, PartialEq, serde::Serialize)]
pub struct FillView {
    pub color: String,
    pub w: f64,
    pub h: f64,
    /// OG73 (D5) : `Some(true)` pour un ensemble de cases coloriées ; tout autre `fill` reste sans le champ.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub cells: Option<bool>,
}

#[derive(Debug, Clone, PartialEq, serde::Serialize)]
pub struct ElementView {
    pub id: String,
    pub kind: String,
    pub transform: Transform,
    /// Présent pour `stroke`, `shape`, `text` ; absent pour `image` et `unknown` (K8).
    #[serde(skip_serializing_if = "Option::is_none")]
    pub style: Option<StrokeStyle>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub shape: Option<ShapeView>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub text: Option<TextView>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub image: Option<ImageView>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub unknown: Option<UnknownView>,
    /// Tableau (C10a, T13) ; absent pour tout autre `kind`.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub table: Option<TableView>,
    /// Média (C14, M2) ; absent pour tout autre `kind`.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub media: Option<MediaView>,
    /// Objet 3D (C15, X2) ; absent pour tout autre `kind`.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub model3d: Option<crate::model3d::Model3dView>,
    /// Zone remplie au pot (C8, Q12) ; absent pour tout autre `kind`.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub fill: Option<FillView>,
    /// OK25 (C8 de la grille, D1, D2) : grille d'une zone quadrillée, portée par une image (clé `grid`, lue comme la grille
    /// de page) ; absent pour tout autre élément.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub zone: Option<crate::grid::GridView>,
    /// Chemin de groupes (C3, Z1), du plus extérieur au plus intérieur ; absent sans groupe lisible.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub group: Option<Vec<String>>,
    /// Case qui loge l'objet (personnalisation-3, D1) : `[tableId, rowId, colId]` ; absent sans lien lisible, sans case
    /// existante, et sur un tableau (D36).
    #[serde(skip_serializing_if = "Option::is_none")]
    pub cell: Option<[String; 3]>,
    /// Aspect facultatif (OG11) de `stroke`, `shape`, `text` et `image` ; `table`, `media` et `model3d` n'y portent que
    /// `dragCopy` (OG23) ; absent (omis du JSON) quand il est neutre.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub look: Option<Look>,
}

impl ElementView {
    /// Vue sans champ propre ; chaque branche de `Document::element` complète le sien.
    pub(crate) fn bare(id: &str, kind: &str, transform: Transform) -> ElementView {
        ElementView {
            id: id.to_string(),
            kind: kind.to_string(),
            transform,
            style: None,
            shape: None,
            text: None,
            image: None,
            unknown: None,
            table: None,
            media: None,
            model3d: None,
            fill: None,
            zone: None,
            group: None,
            cell: None,
            look: None,
        }
    }
}

#[derive(Debug, Clone, PartialEq, serde::Serialize)]
pub struct ShapeView {
    pub shape: String,
    pub w: f64,
    pub h: f64,
    pub fill: Option<String>,
    /// OG12 (DA-1) : points intérieurs locaux à plat ; absent = segment du socle.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub points: Option<Vec<f64>>,
    /// OG12 lot 2a (n° 34) : ligne fermée, fermeture implicite du dernier sommet vers le départ ; absent = ouverte.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub polygon: Option<bool>,
    /// OG12 (DA-2) : liaisons lisibles vers un objet présent ; absentes sinon (lecture tolérante, n° 9).
    #[serde(skip_serializing_if = "Option::is_none")]
    pub start: Option<BindingView>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub end: Option<BindingView>,
    /// OG33 (lot 2b, choix 8) : texte d'un rectangle, d'un losange ou d'une ellipse ; absent : aucun ; jamais vide.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub label: Option<String>,
    /// OH68 (D3) : dégradé lisible, à plat ; absent : aucun (ou illisible, gardé dans le fichier).
    #[serde(
        skip_serializing_if = "Option::is_none",
        serialize_with = "crate::gradient::ser_flat"
    )]
    pub gradient: Option<Vec<Any>>,
}

/// OG12 lot 2a (n° 34, U3) : clé `polygon` de premier niveau d'une ligne ; seul `true` la ferme, toute autre valeur se
/// lit ouverte et reste telle quelle.
pub(crate) fn read_polygon<T: ReadTxn>(txn: &T, e: &MapRef) -> bool {
    matches!(e.get(txn, "polygon"), Some(Out::Any(Any::Bool(true))))
}

/// Liaison d'une extrémité dans la vue : id de l'objet et rapport de sa boîte.
#[derive(Debug, Clone, PartialEq, serde::Serialize)]
pub struct BindingView {
    pub id: String,
    pub fx: f64,
    pub fy: f64,
}

/// Texte d'un élément (D14) ; le contenu vient du `Y.Text` de l'élément.
#[derive(Debug, Clone, PartialEq, serde::Serialize)]
#[serde(rename_all = "camelCase")]
pub struct TextView {
    pub content: String,
    pub size: f32,
    pub box_width: f64,
    pub box_height: f64,
    /// Segments (C7, T8) : attributs normalisés, embeds sautés ; un seul segment sans attribut pour un texte du socle.
    pub spans: Vec<TextSpanView>,
}

/// `m ∘ t` : applique `t` puis `m` (Transform du lot 4, CL4-8).
pub fn compose(m: &Transform, t: &Transform) -> Transform {
    [
        m[0] * t[0] + m[2] * t[1],
        m[1] * t[0] + m[3] * t[1],
        m[0] * t[2] + m[2] * t[3],
        m[1] * t[2] + m[3] * t[3],
        m[0] * t[4] + m[2] * t[5] + m[4],
        m[1] * t[4] + m[3] * t[5] + m[5],
    ]
}

pub fn apply_transform(t: &Transform, x: f64, y: f64) -> (f64, f64) {
    (t[0] * x + t[2] * y + t[4], t[1] * x + t[3] * y + t[5])
}

pub fn invert(t: &Transform) -> Option<Transform> {
    let det = t[0] * t[3] - t[1] * t[2];
    // NaN explicite : un déterminant NaN (rang 1 à 1e200, inf - inf) est refusé.
    if det.is_nan() || det.abs() < 1e-12 {
        return None;
    }
    let (a, b, c, d) = (t[3] / det, -t[1] / det, -t[2] / det, t[0] / det);
    let e = -(a * t[4] + c * t[5]);
    let f = -(b * t[4] + d * t[5]);
    Some([a, b, c, d, e, f])
}

pub(crate) fn any_f64(a: &Any) -> Option<f64> {
    match a {
        Any::Number(Number::Float(f)) => Some(*f),
        Any::Number(Number::Int(i)) => Some(*i as f64),
        _ => None,
    }
}

pub(crate) fn out_f64(o: Option<Out>) -> Option<f64> {
    match o {
        Some(Out::Any(a)) => any_f64(&a),
        _ => None,
    }
}

pub(crate) fn out_string(o: Option<Out>) -> Option<String> {
    match o {
        Some(Out::Any(Any::String(s))) => Some(s.to_string()),
        _ => None,
    }
}

#[allow(dead_code)] // appelée par commands.rs / format (lot 2)
pub(crate) fn out_bytes(o: Option<Out>) -> Option<Arc<[u8]>> {
    match o {
        Some(Out::Any(Any::Buffer(b))) => Some(b),
        _ => None,
    }
}

#[allow(dead_code)] // appelée par commands.rs / format (lot 2)
pub(crate) fn transform_to_any(t: &Transform) -> Any {
    Any::Array(t.iter().map(|v| Any::from(*v)).collect::<Vec<Any>>().into())
}

/// Chemin `group` lisible (Z1) : tableau non vide de chaînes. Absent, vide ou mal formé = sans groupe ; la valeur reste
/// telle quelle dans le document (jamais réécrite à la lecture).
pub(crate) fn read_group<T: ReadTxn>(txn: &T, e: &MapRef) -> Option<Vec<String>> {
    match e.get(txn, "group") {
        Some(Out::Any(Any::Array(items))) if !items.is_empty() => items
            .iter()
            .map(|a| match a {
                Any::String(s) => Some(s.to_string()),
                _ => None,
            })
            .collect(),
        _ => None,
    }
}

/// Valeur écrite du champ `group` : `Any::Array` de chaînes, remplacé en bloc (U7).
pub(crate) fn group_to_any(path: &[String]) -> Any {
    Any::Array(
        path.iter()
            .map(|s| Any::String(s.as_str().into()))
            .collect(),
    )
}

/// Lien de case (personnalisation-3, D1) : `[tableId, rowId, colId]`, trois chaînes non vides. Absent ou mal formé =
/// objet libre ; la valeur reste telle quelle dans le document (U3, jamais réécrite à la lecture).
pub(crate) fn read_cell_link<T: ReadTxn>(txn: &T, e: &MapRef) -> Option<[String; 3]> {
    let Some(Out::Any(Any::Array(items))) = e.get(txn, "cell") else {
        return None;
    };
    if items.len() != 3 {
        return None;
    }
    let mut out: [String; 3] = Default::default();
    for (slot, a) in out.iter_mut().zip(items.iter()) {
        match a {
            Any::String(s) if !s.is_empty() => *slot = s.to_string(),
            _ => return None,
        }
    }
    Some(out)
}

/// Valeur écrite du champ `cell` : `Any::Array` de trois chaînes, remplacé en bloc (U3, jamais `Any::Map`).
pub(crate) fn cell_link_to_any(link: &[String; 3]) -> Any {
    Any::Array(
        link.iter()
            .map(|s| Any::String(s.as_str().into()))
            .collect(),
    )
}

pub(crate) fn out_transform(o: Option<Out>) -> Option<Transform> {
    match o {
        Some(Out::Any(Any::Array(items))) if items.len() == 6 => {
            let mut t = [0.0; 6];
            for (slot, a) in t.iter_mut().zip(items.iter()) {
                *slot = any_f64(a)?;
            }
            Some(t)
        }
        _ => None,
    }
}

/// Style d'un trait, rangé en champs du `Y.Map` de l'élément (`color`, `width`, `tool`) : jamais en `Any::Map`,
/// que yrs encode dans l'ordre d'itération d'un `HashMap` à graine aléatoire, reconstruit à chaque chargement
/// (octets différents d'un rechargement à l'autre, contraire à D25).
pub(crate) fn style_fields(s: &StrokeStyle) -> [(&'static str, In); 3] {
    [
        ("color", In::from(s.color.as_str())),
        ("width", In::Any(Any::from(f64::from(s.width)))),
        ("tool", In::from("pen")),
    ]
}

pub(crate) fn read_style<T: ReadTxn>(txn: &T, e: &MapRef) -> Option<StrokeStyle> {
    Some(StrokeStyle {
        color: out_string(e.get(txn, "color"))?,
        width: out_f64(e.get(txn, "width"))? as f32,
    })
}

/// Aspect facultatif (OG11, déc. 24), noms d'Excalidraw : scalaires du `Y.Map` de l'élément (jamais `Any::Map`, D25).
/// Absent = neutre, et un neutre n'est jamais écrit (DA-5) : à l'inverse de `style_fields`, `look_fields` ne rend que
/// les champs non neutres, sans quoi un trait ancien recoupé ou recopié gagnerait des clés.
#[derive(Debug, Clone, Default, PartialEq, serde::Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Look {
    #[serde(skip_serializing_if = "Option::is_none")]
    pub stroke_style: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub roughness: Option<u8>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub seed: Option<u32>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub roundness: Option<String>,
    /// 0..=99 ; 100 est le neutre (arbitrage 0..100), jamais gardé.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub opacity: Option<u8>,
    /// Lot 2 (T12) : `hachure` ou `cross-hatch` ; le plein est le neutre.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub fill_style: Option<String>,
    /// Pointe de début : le neutre lu est `none`, jamais gardé ni écrit.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub start_arrowhead: Option<String>,
    /// Pointe de fin : le neutre lu est `arrow`, jamais gardé ni écrit (un fichier ancien garde ses octets).
    #[serde(skip_serializing_if = "Option::is_none")]
    pub end_arrowhead: Option<String>,
    /// `center` ou `right` ; la gauche est le neutre.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub text_align: Option<String>,
    /// Lien `http://`, `https://` ou `mailto:` de 2 048 caractères au plus (`valid_link`).
    #[serde(skip_serializing_if = "Option::is_none")]
    pub link: Option<String>,
    /// OG23 : `constant` (épaisseur constante, la pression n'amincit pas) ; la pression variable est le neutre.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub variability: Option<String>,
    /// OG23 (T10) : `true` = glisser l'objet en pose une copie (l'original reste) ; seul `true` est lu et écrit
    /// (booléen), déplacer est le neutre.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub drag_copy: Option<bool>,
    /// OG12 (n° 2) : flèche coudée ; `true` seul s'écrit, jamais `false` (neutre).
    #[serde(skip_serializing_if = "Option::is_none")]
    pub elbowed: Option<bool>,
    /// OG91 (D3) : interligne, multiple de la plus grande taille de la ligne, dans
    /// [`LINE_HEIGHT_MIN`, `LINE_HEIGHT_MAX`] ; [`LINE_HEIGHT_NEUTRAL`] est le neutre, jamais gardé.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub line_height: Option<f64>,
    /// OG91 (D3) : espace avant le paragraphe, multiple de la taille du texte, dans ]0, [`SPACE_MAX`]] ; 0 est le neutre.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub space_before: Option<f64>,
    /// OG91 (D3) : espace après le paragraphe, même domaine que `space_before`.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub space_after: Option<f64>,
    /// OT90 : `block` (bloc à flancs) ou `slab` (part épaisse vue de dessus) sur une forme à fond ; plat est le neutre.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub relief: Option<String>,
    /// OT91 : marque d'une pièce ou d'un billet, `EUR/coin/200` (`valid_money`), sur une forme à fond.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub money: Option<String>,
}

/// Reliefs lisibles (OT90) ; plat est le neutre (champ absent).
pub const RELIEFS: [&str; 2] = ["block", "slab"];

/// Marque de monnaie (OT91) : code ISO 4217, `coin` ou `note`, valeur entière dans la plus petite unité (neuf chiffres
/// au plus). La liste des monnaies dessinées vit dans l'interface.
pub(crate) fn valid_money(s: &str) -> bool {
    let mut parts = s.split('/');
    let (Some(code), Some(kind), Some(value), None) =
        (parts.next(), parts.next(), parts.next(), parts.next())
    else {
        return false;
    };
    code.len() == 3
        && code.bytes().all(|b| b.is_ascii_uppercase())
        && matches!(kind, "coin" | "note")
        && (1..=9).contains(&value.len())
        && !value.starts_with('0')
        && value.bytes().all(|b| b.is_ascii_digit())
}

/// Styles de trait lisibles ; le trait plein est le neutre (champ absent).
pub const STROKE_STYLES: [&str; 2] = ["dashed", "dotted"];

/// Remplissages lisibles ; le plein est le neutre (champ absent).
pub const FILL_STYLES: [&str; 2] = ["hachure", "cross-hatch"];

/// Pointes lisibles, aux deux bouts ; le neutre est `none` au début et `arrow` à la fin (jamais écrit).
pub const ARROWHEADS: [&str; 9] = [
    "none",
    "arrow",
    "triangle",
    "triangle_outline",
    "bar",
    "circle",
    "circle_outline",
    "diamond",
    "diamond_outline",
];
pub const START_ARROWHEAD_DEFAULT: &str = "none";
pub const END_ARROWHEAD_DEFAULT: &str = "arrow";

/// Alignements lisibles ; la gauche est le neutre (champ absent). OG91 (D6) : `justify` admis.
pub const TEXT_ALIGNS: [&str; 3] = ["center", "right", "justify"];

/// OG91 (D5) : domaine de l'interligne, bornes comprises ; le neutre (règle d'avant OG91) n'est jamais écrit.
pub const LINE_HEIGHT_MIN: f64 = 0.5;
pub const LINE_HEIGHT_MAX: f64 = 4.0;
pub const LINE_HEIGHT_NEUTRAL: f64 = 1.25;
/// OG91 (D5) : borne haute des espaces avant et après un paragraphe ; 0 est le neutre.
pub const SPACE_MAX: f64 = 10.0;

/// Interligne gardé : fini, dans le domaine, différent du neutre.
fn line_height_kept(v: Option<f64>) -> Option<f64> {
    v.filter(|x| {
        x.is_finite()
            && (LINE_HEIGHT_MIN..=LINE_HEIGHT_MAX).contains(x)
            && *x != LINE_HEIGHT_NEUTRAL
    })
}

/// Espace gardé : fini, `> 0` et `≤ SPACE_MAX`.
fn space_kept(v: Option<f64>) -> Option<f64> {
    v.filter(|x| x.is_finite() && *x > 0.0 && *x <= SPACE_MAX)
}

/// Seule valeur lue de `variability` (OG23) ; absent = pression variable, le neutre.
pub const VARIABILITY_CONSTANT: &str = "constant";

/// Longueur maximale d'un lien, en caractères (compté en points de code).
pub const LINK_MAX_CHARS: usize = 2048;

/// Lien admis (H5) : `http://`, `https://` ou `mailto:`, casse exacte, 2 048 caractères au plus, sans blanc, sans
/// `"`, `<`, `>`, `\` ni caractère de contrôle (la chaîne arrive brute à l'ouverture système).
/// Tout autre schéma (`javascript:`, `data:`, `ftp:`…) est refusé à l'écriture et lu neutre.
pub fn valid_link(s: &str) -> bool {
    ["http://", "https://", "mailto:"]
        .iter()
        .any(|p| s.starts_with(p))
        && s.chars().count() <= LINK_MAX_CHARS
        && !s
            .chars()
            .any(|c| c.is_whitespace() || c.is_control() || matches!(c, '"' | '<' | '>' | '\\'))
}

/// Pointe de domaine différente du neutre `default`, sinon `None`.
fn arrowhead(v: &Option<String>, default: &str) -> Option<String> {
    v.clone()
        .filter(|s| ARROWHEADS.contains(&s.as_str()) && s != default)
}

/// Clés `Y.Map` des champs d'aspect recopiés sur les morceaux d'un trait gommé (les trois champs de paragraphe de
/// [`Look`] n'en sont pas).
pub(crate) const LOOK_KEYS: [&str; 13] = [
    "strokeStyle",
    "roughness",
    "seed",
    "roundness",
    "opacity",
    "fillStyle",
    "startArrowhead",
    "endArrowhead",
    "textAlign",
    "link",
    "variability",
    "dragCopy",
    "elbowed",
];

impl Look {
    pub fn is_neutral(&self) -> bool {
        self.sanitized() == Look::default()
    }

    /// Valeurs du domaine seulement : une valeur hors domaine devient `None` (lue neutre, gardée dans le `Y.Map`).
    pub fn sanitized(&self) -> Look {
        let roughness = self.roughness.filter(|r| (1..=2).contains(r));
        Look {
            stroke_style: self
                .stroke_style
                .clone()
                .filter(|s| STROKE_STYLES.contains(&s.as_str())),
            roughness,
            seed: self.seed.filter(|_| roughness.is_some()),
            roundness: self.roundness.clone().filter(|s| s == "round"),
            opacity: self.opacity.filter(|o| *o < 100),
            fill_style: self
                .fill_style
                .clone()
                .filter(|s| FILL_STYLES.contains(&s.as_str())),
            start_arrowhead: arrowhead(&self.start_arrowhead, START_ARROWHEAD_DEFAULT),
            end_arrowhead: arrowhead(&self.end_arrowhead, END_ARROWHEAD_DEFAULT),
            text_align: self
                .text_align
                .clone()
                .filter(|s| TEXT_ALIGNS.contains(&s.as_str())),
            link: self.link.clone().filter(|s| valid_link(s)),
            variability: self
                .variability
                .clone()
                .filter(|s| s == VARIABILITY_CONSTANT),
            drag_copy: self.drag_copy.filter(|b| *b),
            elbowed: self.elbowed.filter(|b| *b),
            line_height: line_height_kept(self.line_height),
            space_before: space_kept(self.space_before),
            space_after: space_kept(self.space_after),
            relief: self
                .relief
                .clone()
                .filter(|s| RELIEFS.contains(&s.as_str())),
            money: self.money.clone().filter(|s| valid_money(s)),
        }
    }
}

/// Champs écrits de `l` : seulement les non neutres (DA-5), dans un ordre fixe ; `variability` seulement pour un trait
/// (`stroke`), comme `StylePatch`.
pub(crate) fn look_fields(l: &Look, stroke: bool) -> Vec<(&'static str, In)> {
    let l = l.sanitized();
    let mut v = Vec::new();
    if let Some(s) = &l.stroke_style {
        v.push(("strokeStyle", In::from(s.as_str())));
    }
    if let Some(r) = l.roughness {
        v.push(("roughness", In::Any(Any::from(f64::from(r)))));
    }
    if let Some(s) = l.seed {
        v.push(("seed", In::Any(Any::from(f64::from(s)))));
    }
    if let Some(s) = &l.roundness {
        v.push(("roundness", In::from(s.as_str())));
    }
    if let Some(o) = l.opacity {
        v.push(("opacity", In::Any(Any::from(f64::from(o)))));
    }
    let strings = [
        ("fillStyle", &l.fill_style),
        ("startArrowhead", &l.start_arrowhead),
        ("endArrowhead", &l.end_arrowhead),
        ("textAlign", &l.text_align),
        ("link", &l.link),
        ("variability", &l.variability),
    ];
    for (key, s) in strings {
        if key == "variability" && !stroke {
            continue;
        }
        if let Some(s) = s {
            v.push((key, In::from(s.as_str())));
        }
    }
    if l.drag_copy == Some(true) {
        v.push(("dragCopy", In::Any(Any::Bool(true))));
    }
    if l.elbowed == Some(true) {
        v.push(("elbowed", In::Any(Any::Bool(true))));
    }
    let numbers = [
        ("lineHeight", l.line_height),
        ("spaceBefore", l.space_before),
        ("spaceAfter", l.space_after),
    ];
    for (key, x) in numbers {
        if let Some(x) = x {
            v.push((key, In::Any(Any::from(x))));
        }
    }
    v
}

/// Entier fini de `0..=max`, sinon `None`.
pub(crate) fn out_small_int(v: Option<Out>, max: f64) -> Option<f64> {
    out_f64(v).filter(|x| x.is_finite() && x.fract() == 0.0 && *x >= 0.0 && *x <= max)
}

/// Aspect lu (déc. 24) : toute valeur hors domaine est lue `None`, jamais réécrite à la lecture (G12).
pub(crate) fn read_look<T: ReadTxn>(txn: &T, e: &MapRef) -> Look {
    Look {
        stroke_style: out_string(e.get(txn, "strokeStyle")),
        roughness: out_small_int(e.get(txn, "roughness"), 2.0).map(|x| x as u8),
        seed: out_small_int(e.get(txn, "seed"), f64::from(u32::MAX)).map(|x| x as u32),
        roundness: out_string(e.get(txn, "roundness")),
        opacity: out_small_int(e.get(txn, "opacity"), 100.0).map(|x| x as u8),
        fill_style: out_string(e.get(txn, "fillStyle")),
        start_arrowhead: out_string(e.get(txn, "startArrowhead")),
        end_arrowhead: out_string(e.get(txn, "endArrowhead")),
        text_align: out_string(e.get(txn, "textAlign")),
        link: out_string(e.get(txn, "link")),
        variability: out_string(e.get(txn, "variability")),
        drag_copy: matches!(e.get(txn, "dragCopy"), Some(Out::Any(Any::Bool(true))))
            .then_some(true),
        elbowed: match e.get(txn, "elbowed") {
            Some(Out::Any(Any::Bool(b))) => Some(b),
            _ => None,
        },
        line_height: out_f64(e.get(txn, "lineHeight")),
        space_before: out_f64(e.get(txn, "spaceBefore")),
        space_after: out_f64(e.get(txn, "spaceAfter")),
        relief: out_string(e.get(txn, "relief")),
        money: out_string(e.get(txn, "money")),
    }
    .sanitized()
}

/// OG23 : le trait `e` est à pression constante (`variability: "constant"` ; toute autre valeur est lue variable).
pub(crate) fn constant_ink<T: ReadTxn>(txn: &T, e: &MapRef) -> bool {
    out_string(e.get(txn, "variability")).is_some_and(|s| s == VARIABILITY_CONSTANT)
}

/// Vue de l'aspect : `None` quand il est neutre (omis du JSON).
pub(crate) fn look_view<T: ReadTxn>(txn: &T, e: &MapRef) -> Option<Look> {
    Some(read_look(txn, e)).filter(|l| !l.is_neutral())
}

/// OG23 (T22) : vue de l'aspect d'un tableau, d'un média ou d'un objet 3D : seul `dragCopy` (décision 29) y est lu, aucun
/// autre champ d'aspect n'apparaît là où il n'existait pas ; `None` sans bascule.
pub(crate) fn drag_copy_view<T: ReadTxn>(txn: &T, e: &MapRef) -> Option<Look> {
    let drag_copy = read_look(txn, e).drag_copy?;
    Some(Look {
        drag_copy: Some(drag_copy),
        ..Look::default()
    })
}

pub(crate) fn finite_positive(v: f64) -> bool {
    v.is_finite() && v > 0.0
}

/// Géométrie que le polygone (f32) et la liaison tiennent (constat 3 de T60) : chaque valeur reste finie en f32.
pub(crate) fn fits_f32(values: &[f64]) -> bool {
    values.iter().all(|v| (*v as f32).is_finite())
}

/// Image (K5) : transform et vue ; `None` si l'élément n'en est pas une ou est mal formé (asset non conforme, boîte ≤ 0).
/// Un réglage illisible ne rend jamais `None` (C5, U3) : il est lu comme absent.
pub(crate) fn read_image<T: ReadTxn>(txn: &T, e: &MapRef) -> Option<(Transform, ImageView)> {
    if out_string(e.get(txn, "kind"))? != "image" {
        return None;
    }
    let transform = out_transform(e.get(txn, "transform"))?;
    // vocabulaire : clé du document, jamais montrée (la renommer casserait les fichiers)
    let asset = out_string(e.get(txn, "asset")).filter(|a| is_asset_id(a))?;
    let w = out_f64(e.get(txn, "w")).filter(|v| finite_positive(*v))?;
    let h = out_f64(e.get(txn, "h")).filter(|v| finite_positive(*v))?;
    let p = crate::image::read_params(txn, e, w, h);
    Some((
        transform,
        ImageView {
            asset,
            w,
            h,
            crop: p.crop,
            flip_x: p.flip_x,
            flip_y: p.flip_y,
            quarter_turns: p.quarter_turns,
            brightness: p.brightness,
            contrast: p.contrast,
            transparent: p.transparent,
            effects: (p.effects != 0).then_some(p.effects as f64),
            source_asset: out_string(e.get(txn, "sourceAsset")).filter(|a| is_asset_id(a)),
        },
    ))
}

/// Élément inconnu (K8) : transform et vue ; `None` pour un `kind` connu. `kind` absent ou non textuel : `""`.
pub(crate) fn read_unknown<T: ReadTxn>(txn: &T, e: &MapRef) -> Option<(Transform, UnknownView)> {
    let kind = out_string(e.get(txn, "kind")).unwrap_or_default();
    if KNOWN_KINDS.contains(&kind.as_str()) {
        return None;
    }
    unknown_view(txn, e)
}

/// Vue « inconnu » de tout élément (K8), aussi le repli d'un tableau mal formé (C10a, T2) : `source_kind` = le `kind`
/// lu (`""` sans `kind` textuel) ; sans `transform` lisible : identité, rien n'est écrit ; boîte `w`, `h` s'ils sont tous
/// deux finis > 0, sinon 100 × 100. Toujours `Some`.
pub(crate) fn unknown_view<T: ReadTxn>(txn: &T, e: &MapRef) -> Option<(Transform, UnknownView)> {
    let source_kind = out_string(e.get(txn, "kind")).unwrap_or_default();
    let (w, h) = match (out_f64(e.get(txn, "w")), out_f64(e.get(txn, "h"))) {
        (Some(w), Some(h)) if finite_positive(w) && finite_positive(h) => (w, h),
        _ => (UNKNOWN_BOX, UNKNOWN_BOX),
    };
    Some((
        out_transform(e.get(txn, "transform")).unwrap_or(IDENTITY),
        UnknownView {
            source_kind,
            w,
            h,
            label: crate::label::label_of(txn, e),
        },
    ))
}

/// Champs bruts du fond d'une page (K9) ; `None` si la page n'a pas de champ `backdrop`.
pub(crate) struct RawBackdrop {
    pub asset: Option<String>,
    pub kind: Option<String>,
    pub page: Option<f64>,
    pub w: Option<f64>,
    pub h: Option<f64>,
    pub fit: Option<String>,
    pub original: Option<String>,
}

/// Fond rangé en champs d'un `Y.Map` (jamais `Any::Map`, G4) ; une autre valeur donne des champs vides (K9).
pub(crate) fn read_backdrop<T: ReadTxn>(txn: &T, page: &MapRef) -> Option<RawBackdrop> {
    Some(match page.get(txn, "backdrop")? {
        Out::YMap(b) => RawBackdrop {
            // vocabulaire : clé du document, jamais montrée (la renommer casserait les fichiers)
            asset: out_string(b.get(txn, "asset")),
            kind: out_string(b.get(txn, "kind")),
            page: out_f64(b.get(txn, "page")),
            w: out_f64(b.get(txn, "w")),
            h: out_f64(b.get(txn, "h")),
            fit: out_string(b.get(txn, "fit")),
            original: out_string(b.get(txn, "original")),
        },
        _ => RawBackdrop {
            asset: None,
            kind: None,
            page: None,
            w: None,
            h: None,
            fit: None,
            original: None,
        },
    })
}

/// Indice de page lisible (PF5) : entier ≥ 0 tenant en u32 ; sinon `None`.
pub(crate) fn page_index(v: Option<f64>) -> Option<u32> {
    let v = v?;
    (v.is_finite() && v >= 0.0 && v.fract() == 0.0 && v <= f64::from(u32::MAX)).then_some(v as u32)
}

/// Vue du fond (K6, K9, DAK4) : `None` sans asset conforme ; `rect` calé sur la largeur de la page (page à hauteur
/// infinie : coin en (0, 0), hauteur = h × largeur / w) dès que `w`, `h` et la largeur de page sont finis > 0 et la hauteur calculée finie, quel que soit `fit`.
pub(crate) fn backdrop_view(r: RawBackdrop, page_width: f64) -> Option<BackdropView> {
    let asset = r.asset.filter(|a| is_asset_id(a))?;
    let w = r.w.filter(|v| finite_positive(*v));
    let h = r.h.filter(|v| finite_positive(*v));
    let page_width = Some(page_width).filter(|v| finite_positive(*v));
    let rect = match (w, h, page_width) {
        (Some(w), Some(h), Some(page_width)) => {
            let y1 = h * page_width / w;
            y1.is_finite().then_some(Bounds {
                x0: 0.0,
                y0: 0.0,
                x1: page_width,
                y1,
            })
        }
        _ => None,
    };
    Some(BackdropView {
        asset,
        kind: r.kind.unwrap_or_default(),
        page: page_index(r.page),
        w,
        h,
        fit: r.fit.unwrap_or_default(),
        rect,
        original: r.original.filter(|o| is_asset_id(o)),
    })
}

#[cfg(test)]
mod backdrop_tests {
    use super::*;

    fn raw(w: f64, h: f64) -> RawBackdrop {
        RawBackdrop {
            asset: Some("ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad".into()),
            kind: Some("image".into()),
            page: None,
            w: Some(w),
            h: Some(h),
            fit: Some("width".into()),
            original: None,
        }
    }

    /// C16 (O17) : `original` gardé s'il est une empreinte conforme ; sinon `None`, le fond reste lisible.
    #[test]
    fn backdrop_view_keeps_only_a_conforming_original() {
        let sha = "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855";
        let mut r = raw(1000.0, 500.0);
        r.original = Some(sha.into());
        assert_eq!(
            backdrop_view(r, 1920.0).and_then(|v| v.original).as_deref(),
            Some(sha)
        );
        for bad in ["E3B0C442", "../x", ""] {
            let mut r = raw(1000.0, 500.0);
            r.original = Some(bad.into());
            let v = backdrop_view(r, 1920.0).expect("fond lisible");
            assert_eq!(v.original, None, "{bad}");
        }
    }

    #[test]
    fn backdrop_view_without_usable_page_width_has_no_rect() {
        for width in [0.0, -5.0, f64::NAN, f64::INFINITY] {
            let v = backdrop_view(raw(1000.0, 500.0), width).expect("vue");
            assert_eq!(v.rect, None, "largeur de page {width}");
        }
        let ok = backdrop_view(raw(1000.0, 500.0), 1920.0).expect("vue");
        assert_eq!(ok.rect.map(|r| r.y1), Some(960.0));
    }

    #[test]
    fn backdrop_view_with_overflowing_height_has_no_rect() {
        let v = backdrop_view(raw(1e-300, 1e10), 1920.0).expect("vue");
        assert_eq!(v.rect, None);
        assert_eq!((v.w, v.h), (Some(1e-300), Some(1e10)));
    }

    /// C12 (PF5, Review Focus 5) : `page` lisible = entier ≥ 0 tenant en u32 ; sinon `None` (fond en « page PDF
    /// illisible »), jamais une erreur.
    #[test]
    fn backdrop_page_is_a_whole_non_negative_number() {
        let with = |p: Option<f64>| {
            let mut r = raw(612.0, 792.0);
            r.page = p;
            backdrop_view(r, 1920.0).expect("vue").page
        };
        assert_eq!(with(Some(0.0)), Some(0));
        assert_eq!(with(Some(2.0)), Some(2));
        for bad in [
            Some(1.5),
            Some(-1.0),
            Some(f64::NAN),
            Some(f64::INFINITY),
            Some(4_294_967_296.0),
            None,
        ] {
            assert_eq!(with(bad), None, "{bad:?}");
        }
    }
}
