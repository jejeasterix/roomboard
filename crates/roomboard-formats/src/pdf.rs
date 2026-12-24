//! Écrivain PDF vectoriel (C12, PF22, DAPF4) : une liste d'affichage enregistrée par la page (`RecordingContext2D`,
//! même `paintContent` que l'écran, D7) devient un PDF par `krilla`. Flux de nombres et tableau de textes (PC12) ; table
//! des codes : `docs/plans/usage-c12-pdf-PLAN.md`, tâche T11. Tout est validé par `parse` avant d'ouvrir une page :
//! `Surface` de krilla exige une pile vide à sa destruction. Rust pur, testé en natif ; servi par le module `formats`.
use std::fmt;

use krilla::color::rgb;
use krilla::geom::{Path, PathBuilder, Point, Size, Transform};
use krilla::image::Image;
use krilla::num::NormalizedF32;
use krilla::page::PageSettings;
use krilla::paint::{
    Fill, FillRule, LineCap, LineJoin, LinearGradient, Paint, RadialGradient, SpreadMethod, Stop,
    Stroke, StrokeDash,
};
use krilla::surface::Surface;
use krilla::text::{Font, TextDirection};
use krilla::{Data, Document, SerializeSettings};
use ttf_parser::Face;

/// Hauteur au-dessus de la ligne de base de Liberation Sans (hhea ascender 1854 / 2048) : `textBaseline = "top"`.
pub const ASCENT: f32 = 0.905;
const MAX_SEGMENTS: usize = 1_000_000;
const MAX_DASH: usize = 64;
/// Arrêts d'un dégradé (code 9) : de 2 à 32 (core : `GRADIENT_STOPS_MAX`).
const MAX_STOPS: usize = 32;

pub struct DisplayList {
    pub ops: Vec<f32>,
    pub texts: Vec<String>,
}

pub struct ImageInput<'a> {
    pub bytes: &'a [u8],
}

#[derive(Debug, Clone, PartialEq)]
pub enum PdfWriteError {
    BadList(String),
    BadFont(usize),
    BadImage(usize),
    Write(String),
}

impl fmt::Display for PdfWriteError {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            PdfWriteError::BadList(m) => write!(f, "liste d'opérations invalide : {m}"),
            PdfWriteError::BadFont(i) => write!(f, "police {i} illisible ou absente"),
            PdfWriteError::BadImage(i) => {
                write!(f, "image {i} illisible ou absente (PNG ou JPEG attendu)")
            }
            PdfWriteError::Write(m) => write!(f, "écriture du PDF impossible : {m}"),
        }
    }
}

impl std::error::Error for PdfWriteError {}

#[derive(Debug, Clone, Copy, PartialEq)]
pub(crate) struct Rgba {
    r: u8,
    g: u8,
    b: u8,
    a: f32,
}

#[derive(Debug, Clone, PartialEq)]
pub(crate) enum Seg {
    Move(f32, f32),
    Line(f32, f32),
    Cubic([f32; 6]),
    Close,
}

#[derive(Debug, Clone, PartialEq)]
pub(crate) enum Op {
    Save,
    Restore,
    Fill {
        m: [f32; 6],
        color: Rgba,
        even_odd: bool,
        path: Vec<Seg>,
    },
    Stroke {
        m: [f32; 6],
        color: Rgba,
        width: f32,
        cap: usize,
        join: usize,
        dash: Vec<f32>,
        dash_offset: f32,
        path: Vec<Seg>,
    },
    Clip {
        m: [f32; 6],
        even_odd: bool,
        path: Vec<Seg>,
    },
    /// OH68 (D24) : remplissage dégradé ; `geo` = x0, y0, r0, x1, y1, r1 (canvas), sous la matrice `m`.
    Gradient {
        m: [f32; 6],
        radial: bool,
        geo: [f32; 6],
        stops: Vec<(f32, Rgba)>,
        even_odd: bool,
        path: Vec<Seg>,
    },
    Text {
        m: [f32; 6],
        color: Rgba,
        size: f32,
        x: f32,
        y: f32,
        top: bool,
        text: usize,
        face: usize,
    },
    Image {
        m: [f32; 6],
        image: usize,
        x: f32,
        y: f32,
        w: f32,
        h: f32,
        alpha: f32,
    },
}

#[derive(Debug, Clone, PartialEq)]
pub(crate) struct PageOps {
    pub w: f32,
    pub h: f32,
    pub ops: Vec<Op>,
}

fn bad(m: String) -> PdfWriteError {
    PdfWriteError::BadList(m)
}

struct Reader<'a> {
    v: &'a [f32],
    i: usize,
}

impl Reader<'_> {
    fn num(&mut self) -> Result<f32, PdfWriteError> {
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
    fn count(&mut self, max: usize) -> Result<usize, PdfWriteError> {
        let x = self.num()?;
        if x < 0.0 || x.fract() != 0.0 || f64::from(x) > max as f64 {
            return Err(bad(format!(
                "entier de 0 à {max} attendu à {}, lu {x}",
                self.i - 1
            )));
        }
        Ok(x as usize)
    }
    fn m(&mut self) -> Result<[f32; 6], PdfWriteError> {
        let mut m = [0.0; 6];
        for s in &mut m {
            *s = self.num()?;
        }
        Ok(m)
    }
    fn color(&mut self) -> Result<Rgba, PdfWriteError> {
        let c = |x: f32| x.round().clamp(0.0, 255.0) as u8;
        Ok(Rgba {
            r: c(self.num()?),
            g: c(self.num()?),
            b: c(self.num()?),
            a: self.num()?.clamp(0.0, 1.0),
        })
    }
    fn path(&mut self) -> Result<Vec<Seg>, PdfWriteError> {
        let n = self.count(MAX_SEGMENTS)?;
        let mut out = Vec::with_capacity(n.min(4096));
        for _ in 0..n {
            out.push(match self.count(3)? {
                0 => Seg::Move(self.num()?, self.num()?),
                1 => Seg::Line(self.num()?, self.num()?),
                2 => {
                    let mut c = [0.0; 6];
                    for s in &mut c {
                        *s = self.num()?;
                    }
                    Seg::Cubic(c)
                }
                _ => Seg::Close,
            });
        }
        Ok(out)
    }
}

/// Flux lu et validé (codes, tailles, indices de texte, de police et d'image) avant toute écriture.
pub(crate) fn parse(
    list: &DisplayList,
    fonts: usize,
    images: usize,
) -> Result<Vec<PageOps>, PdfWriteError> {
    let mut r = Reader { v: &list.ops, i: 0 };
    let mut pages: Vec<PageOps> = Vec::new();
    while r.i < list.ops.len() {
        let at = r.i;
        let code = r.count(9)?;
        if code == 1 {
            let (w, h) = (r.num()?, r.num()?);
            // Nombres finis (`num`) : `<= 0` couvre tout refus.
            if w <= 0.0 || h <= 0.0 {
                return Err(bad(format!("taille de page {w} × {h}")));
            }
            pages.push(PageOps {
                w,
                h,
                ops: Vec::new(),
            });
            continue;
        }
        let op = match code {
            2 => Op::Save,
            3 => Op::Restore,
            4 => Op::Fill {
                m: r.m()?,
                color: r.color()?,
                even_odd: r.count(1)? == 1,
                path: r.path()?,
            },
            5 => {
                let (m, color, width) = (r.m()?, r.color()?, r.num()?.max(0.0));
                let (cap, join) = (r.count(2)?, r.count(2)?);
                let n = r.count(MAX_DASH)?;
                let mut dash = Vec::with_capacity(n);
                for _ in 0..n {
                    dash.push(r.num()?.max(0.0));
                }
                let dash_offset = r.num()?;
                Op::Stroke {
                    m,
                    color,
                    width,
                    cap,
                    join,
                    dash,
                    dash_offset,
                    path: r.path()?,
                }
            }
            6 => Op::Clip {
                m: r.m()?,
                even_odd: r.count(1)? == 1,
                path: r.path()?,
            },
            7 => {
                let (m, color, size, x, y) = (r.m()?, r.color()?, r.num()?, r.num()?, r.num()?);
                let top = r.count(1)? == 0;
                let (text, face) = (r.count(usize::MAX)?, r.count(3)?);
                if size <= 0.0 || text >= list.texts.len() {
                    return Err(bad(format!("texte {text} absent ou taille {size} à {at}")));
                }
                if face >= fonts {
                    return Err(PdfWriteError::BadFont(face));
                }
                Op::Text {
                    m,
                    color,
                    size,
                    x,
                    y,
                    top,
                    text,
                    face,
                }
            }
            8 => {
                let (m, image) = (r.m()?, r.count(usize::MAX)?);
                let (x, y, w, h, alpha) = (
                    r.num()?,
                    r.num()?,
                    r.num()?,
                    r.num()?,
                    r.num()?.clamp(0.0, 1.0),
                );
                if image >= images {
                    return Err(PdfWriteError::BadImage(image));
                }
                Op::Image {
                    m,
                    image,
                    x,
                    y,
                    w,
                    h,
                    alpha,
                }
            }
            9 => {
                let (m, radial, geo) = (r.m()?, r.count(1)? == 1, r.m()?);
                let n = r.count(MAX_STOPS)?;
                if n < 2 {
                    return Err(bad(format!("dégradé de {n} arrêt à {at}, 2 au moins")));
                }
                let mut stops = Vec::with_capacity(n);
                for _ in 0..n {
                    stops.push((r.num()?, r.color()?));
                }
                Op::Gradient {
                    m,
                    radial,
                    geo,
                    stops,
                    even_odd: r.count(1)? == 1,
                    path: r.path()?,
                }
            }
            _ => return Err(bad(format!("code {code} inconnu à {at}"))),
        };
        pages
            .last_mut()
            .ok_or_else(|| bad(format!("opération {code} avant la première page")))?
            .ops
            .push(op);
    }
    Ok(pages)
}

fn tf(m: &[f32; 6]) -> Transform {
    Transform::from_row(m[0], m[1], m[2], m[3], m[4], m[5])
}

fn apply(m: &[f32; 6], x: f32, y: f32) -> (f32, f32) {
    (m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5])
}

/// Chemin local ; `pre` : points transformés à l'avance (découpe). `None` : chemin vide.
fn build(segs: &[Seg], pre: Option<&[f32; 6]>) -> Option<Path> {
    let at = |x: f32, y: f32| pre.map_or((x, y), |m| apply(m, x, y));
    let mut pb = PathBuilder::new();
    for s in segs {
        match *s {
            Seg::Move(x, y) => {
                let (x, y) = at(x, y);
                pb.move_to(x, y);
            }
            Seg::Line(x, y) => {
                let (x, y) = at(x, y);
                pb.line_to(x, y);
            }
            Seg::Cubic([x1, y1, x2, y2, x, y]) => {
                let ((x1, y1), (x2, y2), (x, y)) = (at(x1, y1), at(x2, y2), at(x, y));
                pb.cubic_to(x1, y1, x2, y2, x, y);
            }
            Seg::Close => pb.close(),
        }
    }
    pb.finish()
}

fn rule(even_odd: bool) -> FillRule {
    if even_odd {
        FillRule::EvenOdd
    } else {
        FillRule::NonZero
    }
}

fn opacity(a: f32) -> NormalizedF32 {
    NormalizedF32::new(a).unwrap_or(NormalizedF32::ONE)
}

fn fill(c: Rgba, even_odd: bool) -> Fill {
    Fill {
        paint: rgb::Color::new(c.r, c.g, c.b).into(),
        opacity: opacity(c.a),
        rule: rule(even_odd),
    }
}

/// Une opération ; `levels` : découpes poussées par niveau de `save` (un `restore` les retire).
fn draw(
    s: &mut Surface<'_>,
    op: &Op,
    levels: &mut Vec<usize>,
    fonts: &[(Font, Face<'_>)],
    images: &[Image],
    texts: &[String],
) {
    match op {
        Op::Save => levels.push(0),
        Op::Restore => {
            if levels.len() > 1 {
                for _ in 0..levels.pop().unwrap_or(0) {
                    s.pop();
                }
            }
        }
        Op::Fill {
            m,
            color,
            even_odd,
            path,
        } => {
            if let Some(path) = build(path, None) {
                s.push_transform(&tf(m));
                s.set_stroke(None);
                s.set_fill(Some(fill(*color, *even_odd)));
                s.draw_path(&path);
                s.pop();
            }
        }
        Op::Stroke {
            m,
            color,
            width,
            cap,
            join,
            dash,
            dash_offset,
            path,
        } => {
            // Matrice poussée, chemin local : sous une échelle non uniforme, l'épaisseur et la jointure suivent la
            // matrice comme au canvas (jamais de points transformés à l'avance pour un trait).
            if let Some(path) = build(path, None) {
                s.push_transform(&tf(m));
                s.set_fill(None);
                s.set_stroke(Some(Stroke {
                    paint: rgb::Color::new(color.r, color.g, color.b).into(),
                    width: *width,
                    miter_limit: 10.0,
                    line_cap: match cap {
                        1 => LineCap::Round,
                        2 => LineCap::Square,
                        _ => LineCap::Butt,
                    },
                    line_join: match join {
                        1 => LineJoin::Round,
                        2 => LineJoin::Bevel,
                        _ => LineJoin::Miter,
                    },
                    opacity: opacity(color.a),
                    dash: (!dash.is_empty()).then(|| StrokeDash {
                        array: dash.clone(),
                        offset: *dash_offset,
                    }),
                }));
                s.draw_path(&path);
                s.pop();
            }
        }
        // Dégradé natif (krilla : axial ou radial, `Pad` comme le canvas) ; matrice poussée et chemin local comme
        // `Op::Fill` : la géométrie du dégradé suit la même matrice que le chemin (jamais de points transformés à l'avance).
        Op::Gradient {
            m,
            radial,
            geo,
            stops,
            even_odd,
            path,
        } => {
            if let Some(path) = build(path, None) {
                let stops: Vec<Stop> = stops
                    .iter()
                    .map(|(o, c)| Stop {
                        offset: NormalizedF32::new(o.clamp(0.0, 1.0))
                            .unwrap_or(NormalizedF32::ZERO),
                        color: rgb::Color::new(c.r, c.g, c.b).into(),
                        opacity: opacity(c.a),
                    })
                    .collect();
                let paint: Paint = if *radial {
                    RadialGradient {
                        fx: geo[0],
                        fy: geo[1],
                        fr: geo[2].max(0.0),
                        cx: geo[3],
                        cy: geo[4],
                        cr: geo[5].max(0.0),
                        transform: Transform::identity(),
                        spread_method: SpreadMethod::Pad,
                        stops,
                        anti_alias: false,
                    }
                    .into()
                } else {
                    LinearGradient {
                        x1: geo[0],
                        y1: geo[1],
                        x2: geo[3],
                        y2: geo[4],
                        transform: Transform::identity(),
                        spread_method: SpreadMethod::Pad,
                        stops,
                        anti_alias: false,
                    }
                    .into()
                };
                s.push_transform(&tf(m));
                s.set_stroke(None);
                s.set_fill(Some(Fill {
                    paint,
                    opacity: NormalizedF32::ONE,
                    rule: rule(*even_odd),
                }));
                s.draw_path(&path);
                s.pop();
            }
        }
        // Découpe vide : ignorée (le canvas découperait tout) ; cas sans effet visible à l'export.
        Op::Clip { m, even_odd, path } => {
            if let Some(path) = build(path, Some(m)) {
                s.push_clip_path(&path, &rule(*even_odd));
                if let Some(n) = levels.last_mut() {
                    *n += 1;
                }
            }
        }
        Op::Text {
            m,
            color,
            size,
            x,
            y,
            top,
            text,
            face,
        } => {
            if let (Some((font, map)), Some(t)) = (fonts.get(*face), texts.get(*text)) {
                let t = &writable(t, map);
                s.push_transform(&tf(m));
                s.set_stroke(None);
                s.set_fill(Some(fill(*color, false)));
                let base = if *top { *y + size * ASCENT } else { *y };
                s.draw_text(
                    Point::from_xy(*x, base),
                    font.clone(),
                    *size,
                    t,
                    false,
                    TextDirection::Auto,
                );
                s.pop();
            }
        }
        Op::Image {
            m,
            image,
            x,
            y,
            w,
            h,
            alpha,
        } => {
            if let (Some(img), Some(size)) = (images.get(*image), Size::from_wh(*w, *h)) {
                let (e, f) = apply(m, *x, *y);
                s.push_transform(&Transform::from_row(m[0], m[1], m[2], m[3], e, f));
                let fade = *alpha < 1.0;
                if fade {
                    s.push_opacity(opacity(*alpha));
                }
                s.draw_image(img.clone(), size);
                if fade {
                    s.pop();
                }
                s.pop();
            }
        }
    }
}

pub fn write_pages(
    list: &DisplayList,
    fonts: &[&[u8]],
    images: &[ImageInput<'_>],
) -> Result<Vec<u8>, PdfWriteError> {
    write_pages_with(list, fonts, images, SerializeSettings::default())
}

/// OS5 (R6-3) : texte écrit avec la police `map` : espace qu'elle n'a pas (fine insécable des milliers) → espace simple,
/// trait d'union insécable → « - », caractère sans dessin (liant, sélecteur de variante) → retiré. Un `.notdef` serait
/// un carré vide.
fn writable(t: &str, map: &Face<'_>) -> String {
    t.chars()
        .filter_map(|c| match c {
            c if map.glyph_index(c).is_some() => Some(c),
            c if c.is_whitespace() => Some(' '),
            '\u{2010}' | '\u{2011}' => Some('-'),
            '\u{ad}'
            | '\u{200b}'..='\u{200f}'
            | '\u{202a}'..='\u{202e}'
            | '\u{2060}'..='\u{2069}'
            | '\u{fe00}'..='\u{fe0f}'
            | '\u{feff}' => None,
            c => Some(c),
        })
        .collect()
}

fn face(font: &[u8], i: usize) -> Result<Face<'_>, PdfWriteError> {
    Face::parse(font, 0).map_err(|_| PdfWriteError::BadFont(i))
}

/// OS5 (R6-3) : rangs des pages dont un texte porte un caractère que sa police n'a pas (✓, ∈, emoji) : `write_pages`
/// l'écrirait en carré vide ; l'appelant prend une image de la page, ou le dit.
pub fn missing_pages(list: &DisplayList, fonts: &[&[u8]]) -> Result<Vec<u32>, PdfWriteError> {
    let maps = (fonts.iter().enumerate())
        .map(|(i, f)| face(f, i))
        .collect::<Result<Vec<_>, _>>()?;
    let lacks = |op: &Op| match op {
        Op::Text { text, face, .. } => (list.texts.get(*text).zip(maps.get(*face)))
            .is_some_and(|(t, m)| writable(t, m).chars().any(|c| m.glyph_index(c).is_none())),
        _ => false,
    };
    let pages = parse(list, fonts.len(), usize::MAX)?;
    Ok((0u32..)
        .zip(&pages)
        .filter(|(_, p)| p.ops.iter().any(lacks))
        .map(|(k, _)| k)
        .collect())
}

/// `write_pages` sous des réglages de sérialisation donnés (les tests lisent le flux de contenu non compressé).
fn write_pages_with(
    list: &DisplayList,
    fonts: &[&[u8]],
    images: &[ImageInput<'_>],
    settings: SerializeSettings,
) -> Result<Vec<u8>, PdfWriteError> {
    let pages = parse(list, fonts.len(), images.len())?;
    if pages.is_empty() {
        return Err(bad("aucune page".into()));
    }
    let fonts = fonts
        .iter()
        .enumerate()
        .map(|(i, f)| {
            let font = Font::new(Data::from(f.to_vec()), 0).ok_or(PdfWriteError::BadFont(i))?;
            Ok((font, face(f, i)?))
        })
        .collect::<Result<Vec<_>, _>>()?;
    let images = images
        .iter()
        .enumerate()
        .map(|(i, im)| {
            Image::from_png(Data::from(im.bytes.to_vec()), true)
                .or_else(|_| Image::from_jpeg(Data::from(im.bytes.to_vec()), true))
                .map_err(|_| PdfWriteError::BadImage(i))
        })
        .collect::<Result<Vec<_>, _>>()?;
    let mut doc = Document::new_with(settings);
    for p in &pages {
        let settings = PageSettings::from_wh(p.w, p.h)
            .ok_or_else(|| bad(format!("taille de page {} × {}", p.w, p.h)))?;
        let mut page = doc.start_page_with(settings);
        let mut s = page.surface();
        let mut levels: Vec<usize> = vec![0];
        for op in &p.ops {
            draw(&mut s, op, &mut levels, &fonts, &images, &list.texts);
        }
        for n in levels.drain(..) {
            for _ in 0..n {
                s.pop();
            }
        }
        s.finish();
        page.finish();
    }
    doc.finish()
        .map_err(|e| PdfWriteError::Write(format!("{e:?}")))
}

#[cfg(test)]
mod tests {
    use super::*;

    const FONT: &[u8] = include_bytes!("../tests/fixtures/LiberationSans-Regular.ttf");
    const PNG_1PX: [u8; 70] = [
        137, 80, 78, 71, 13, 10, 26, 10, 0, 0, 0, 13, 73, 72, 68, 82, 0, 0, 0, 1, 0, 0, 0, 1, 8, 6,
        0, 0, 0, 31, 21, 196, 137, 0, 0, 0, 13, 73, 68, 65, 84, 120, 218, 99, 100, 248, 207, 80,
        15, 0, 3, 134, 1, 128, 90, 52, 125, 107, 0, 0, 0, 0, 73, 69, 78, 68, 174, 66, 96, 130,
    ];
    const G1: [f32; 29] = [
        1.0, 200.0, 100.0, 4.0, 1.0, 0.0, 0.0, 1.0, 0.0, 0.0, 255.0, 0.0, 0.0, 1.0, 0.0, 5.0, 0.0,
        10.0, 20.0, 1.0, 40.0, 20.0, 1.0, 40.0, 60.0, 1.0, 10.0, 60.0, 3.0,
    ];
    const ID: [f32; 6] = [1.0, 0.0, 0.0, 1.0, 0.0, 0.0];

    fn list(ops: &[f32], texts: &[&str]) -> DisplayList {
        DisplayList {
            ops: ops.to_vec(),
            texts: texts.iter().map(|t| t.to_string()).collect(),
        }
    }
    fn is_pdf(b: &[u8]) -> bool {
        b.starts_with(b"%PDF-") && b.windows(5).any(|w| w == b"%%EOF")
    }
    fn has(b: &[u8], s: &str) -> bool {
        b.windows(s.len()).any(|w| w == s.as_bytes())
    }

    /// OS5 (R6-3) : pages à caractère absent de la police nommées ; espaces rares et caractères sans dessin écrits sans
    /// `.notdef`.
    #[test]
    fn pages_with_missing_glyphs_are_named() {
        let texts = [
            "été → √2 ≤ α",
            "✓ fait",
            "\u{feff}1\u{202f}234\u{2009}m\u{200b}\u{2069}",
            "x ∈ ℝ",
            "😀",
        ];
        let mut ops = Vec::new();
        for k in 0..texts.len() {
            ops.extend([1.0, 300.0, 200.0, 7.0]);
            ops.extend(ID);
            ops.extend([0.0, 0.0, 0.0, 1.0, 24.0, 10.0, 10.0, 0.0, k as f32, 0.0]);
        }
        let l = list(&ops, &texts);
        assert_eq!(missing_pages(&l, &[FONT]), Ok(vec![1, 3, 4]));
        assert!(is_pdf(&write_pages(&l, &[FONT], &[]).expect("PDF")));
        let map = Face::parse(FONT, 0).expect("police");
        assert!(
            map.glyph_index('\u{202f}').is_none(),
            "la police n'a pas l'espace fine"
        );
        assert_eq!(writable(texts[2], &map), "1 234 m");
        assert_eq!(
            missing_pages(&l, &[&[1, 2]]),
            Err(PdfWriteError::BadFont(0))
        );
    }

    /// Flux témoin G1, joué aussi par `record-ctx.test.ts` (T12) : parité du codage.
    #[test]
    fn golden_stream_g1_parses_to_one_red_rect() {
        let pages = parse(&list(&G1, &[]), 0, 0).expect("G1");
        let red = Rgba {
            r: 255,
            g: 0,
            b: 0,
            a: 1.0,
        };
        let path = vec![
            Seg::Move(10.0, 20.0),
            Seg::Line(40.0, 20.0),
            Seg::Line(40.0, 60.0),
            Seg::Line(10.0, 60.0),
            Seg::Close,
        ];
        assert_eq!(
            pages,
            vec![PageOps {
                w: 200.0,
                h: 100.0,
                ops: vec![Op::Fill {
                    m: ID,
                    color: red,
                    even_odd: false,
                    path
                }]
            }]
        );
        assert!(is_pdf(
            &write_pages(&list(&G1, &[]), &[], &[]).expect("PDF")
        ));
    }

    #[test]
    fn bad_streams_are_bad_list() {
        for ops in [
            &[9.0][..],
            &[1.0, 200.0][..],
            &[4.0, 1.0][..],
            &[1.0, 0.0, 100.0][..],
            &[1.0, 10.0, 10.0, 2.5][..],
            &[1.0, 10.0, f32::NAN][..],
        ] {
            assert!(
                matches!(
                    write_pages(&list(ops, &[]), &[], &[]),
                    Err(PdfWriteError::BadList(_))
                ),
                "{ops:?}"
            );
        }
        assert!(matches!(
            write_pages(&list(&[], &[]), &[], &[]),
            Err(PdfWriteError::BadList(_))
        ));
    }

    #[test]
    fn text_needs_its_font_and_image_its_index() {
        let mut text = vec![1.0, 100.0, 100.0, 7.0];
        text.extend(ID);
        text.extend([0.0, 0.0, 0.0, 1.0, 12.0, 10.0, 10.0, 0.0, 0.0, 1.0]);
        assert_eq!(
            parse(&list(&text, &["a"]), 1, 0).err(),
            Some(PdfWriteError::BadFont(1))
        );
        let mut image = vec![1.0, 100.0, 100.0, 8.0];
        image.extend(ID);
        image.extend([0.0, 0.0, 0.0, 10.0, 10.0, 1.0]);
        assert_eq!(
            parse(&list(&image, &[]), 0, 0).err(),
            Some(PdfWriteError::BadImage(0))
        );
    }

    #[test]
    fn fill_stroke_and_clip_write_a_pdf() {
        let mut ops = G1.to_vec();
        ops.extend([2.0, 6.0]);
        ops.extend(ID);
        ops.extend([
            0.0, 4.0, 0.0, 0.0, 0.0, 1.0, 100.0, 0.0, 1.0, 100.0, 50.0, 3.0,
        ]);
        ops.push(5.0);
        ops.extend([2.0, 0.0, 0.0, 2.0, 5.0, 5.0]);
        ops.extend([
            0.0, 0.0, 255.0, 0.5, 4.0, 1.0, 1.0, 2.0, 6.0, 4.0, 0.0, 3.0, 0.0, 0.0, 0.0, 2.0, 10.0,
            0.0, 20.0, 10.0, 30.0, 30.0, 3.0,
        ]);
        ops.extend([3.0, 1.0, 50.0, 50.0]);
        let pdf = write_pages(&list(&ops, &[]), &[], &[]).expect("PDF");
        assert!(is_pdf(&pdf));
    }

    /// Patron écarté (T11) : transformer les points d'un trait à l'avance changerait son épaisseur sous une échelle non
    /// uniforme (et fausserait la jointure). Le trait garde son chemin local sous sa matrice (`cm`) ; seule la découpe,
    /// qui doit survivre au `pop` de la matrice jusqu'au `restore`, est transformée à l'avance.
    #[test]
    fn stroke_path_stays_local_under_its_matrix_and_clip_is_pretransformed() {
        let mut ops = vec![1.0, 100.0, 100.0, 2.0, 6.0, 2.0, 0.0, 0.0, 2.0, 0.0, 0.0];
        ops.extend([
            0.0, 4.0, 0.0, 1.0, 1.0, 1.0, 13.0, 1.0, 1.0, 13.0, 17.0, 3.0,
        ]);
        ops.extend([5.0, 3.0, 0.0, 0.0, 1.0, 0.0, 0.0]);
        ops.extend([
            0.0, 0.0, 0.0, 1.0, 2.0, 0.0, 0.0, 0.0, 0.0, 2.0, 0.0, 10.0, 10.0, 1.0, 20.0, 10.0, 3.0,
        ]);
        let plain = SerializeSettings {
            compress_content_streams: false,
            ..SerializeSettings::default()
        };
        let pdf = write_pages_with(&list(&ops, &[]), &[], &[], plain).expect("PDF");
        assert!(is_pdf(&pdf));
        // Flux réel de krilla (vérifié) : la matrice est composée avec le retournement de la page (`1 0 0 -1 0 h`),
        // `q 3 0 0 -1 0 100 cm … 2 w 10 10 m 20 10 l S Q` ; la découpe est écrite en points de page retournés.
        // Trait : chemin local, matrice poussée, largeur d'origine.
        assert!(
            !has(&pdf, "30 10 m") && !has(&pdf, "60 10 l") && !has(&pdf, "30 90 m"),
            "chemin du trait transformé à l'avance"
        );
        assert!(
            has(&pdf, "10 10 m") && has(&pdf, "20 10 l"),
            "chemin du trait non local"
        );
        assert!(has(&pdf, "3 0 0 -1 0 100 cm"), "matrice du trait absente");
        assert!(has(&pdf, "2 w"), "largeur du trait");
        // Découpe : points transformés à l'avance (échelle 2) puis retournés, aucun `cm` à l'échelle 2.
        assert!(
            has(&pdf, "2 98 m") && has(&pdf, "26 98 l") && has(&pdf, "26 66 l"),
            "découpe non transformée"
        );
        assert!(
            !has(&pdf, "13 17 l") && !has(&pdf, "2 0 0 -2 0 100 cm"),
            "découpe laissée locale"
        );
    }

    /// Une erreur tardive dans le flux (police absente sur la seconde page, après une découpe ouverte sur la première)
    /// est rendue avant toute page : jamais de retour après `start_page_with` (la `Surface` de krilla vérifie sa pile).
    #[test]
    fn late_bad_op_is_refused_before_any_page_opens() {
        let mut ops = vec![1.0, 100.0, 100.0, 2.0, 6.0];
        ops.extend(ID);
        ops.extend([0.0, 2.0, 0.0, 0.0, 0.0, 1.0, 50.0, 50.0]);
        ops.extend(&G1[3..]);
        ops.extend([1.0, 100.0, 100.0, 7.0]);
        ops.extend(ID);
        ops.extend([0.0, 0.0, 0.0, 1.0, 12.0, 10.0, 10.0, 0.0, 0.0, 0.0]);
        assert_eq!(
            write_pages(&list(&ops, &["a"]), &[], &[]).err(),
            Some(PdfWriteError::BadFont(0))
        );
    }

    #[test]
    fn text_and_image_write_a_pdf() {
        let mut ops = vec![1.0, 300.0, 200.0, 7.0];
        ops.extend(ID);
        ops.extend([0.0, 0.0, 0.0, 1.0, 24.0, 10.0, 10.0, 0.0, 0.0, 0.0, 8.0]);
        ops.extend(ID);
        ops.extend([0.0, 20.0, 60.0, 50.0, 50.0, 0.5]);
        let pdf = write_pages(
            &list(&ops, &["RoomBoard vectoriel"]),
            &[FONT],
            &[ImageInput { bytes: &PNG_1PX }],
        )
        .expect("PDF");
        assert!(is_pdf(&pdf));
    }

    #[test]
    fn unbalanced_restore_and_dangling_save_do_not_panic() {
        let mut ops = vec![1.0, 100.0, 100.0, 3.0, 3.0, 2.0, 2.0, 6.0];
        ops.extend(ID);
        ops.extend([0.0, 2.0, 0.0, 0.0, 0.0, 1.0, 50.0, 50.0]);
        ops.extend(&G1[3..]);
        assert!(is_pdf(
            &write_pages(&list(&ops, &[]), &[], &[]).expect("PDF")
        ));
    }

    #[test]
    fn unreadable_font_or_image_is_named() {
        assert_eq!(
            write_pages(&list(&G1, &[]), &[b"pas une police"], &[]).err(),
            Some(PdfWriteError::BadFont(0))
        );
        assert_eq!(
            write_pages(
                &list(&G1, &[]),
                &[],
                &[ImageInput {
                    bytes: b"pas une image"
                }]
            )
            .err(),
            Some(PdfWriteError::BadImage(0))
        );
        assert_eq!(
            PdfWriteError::BadFont(2).to_string(),
            "police 2 illisible ou absente"
        );
    }

    /// Flux témoin G2 (OH68 T7), joué aussi par `record-ctx.test.ts` : page 100 × 100, linéaire (0, 0) → (100, 0)
    /// rouge → bleu sur le rectangle de la page.
    const G2: [f32; 43] = [
        1.0, 100.0, 100.0, 9.0, 1.0, 0.0, 0.0, 1.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 100.0, 0.0, 0.0,
        2.0, 0.0, 255.0, 0.0, 0.0, 1.0, 1.0, 0.0, 0.0, 255.0, 1.0, 0.0, 5.0, 0.0, 0.0, 0.0, 1.0,
        100.0, 0.0, 1.0, 100.0, 100.0, 1.0, 0.0, 100.0, 3.0,
    ];
    fn plain() -> SerializeSettings {
        SerializeSettings {
            compress_content_streams: false,
            ..SerializeSettings::default()
        }
    }

    #[test]
    fn golden_stream_g2_parses_to_one_gradient_fill() {
        let pages = parse(&list(&G2, &[]), 0, 0).expect("G2");
        let (red, blue) = (
            Rgba {
                r: 255,
                g: 0,
                b: 0,
                a: 1.0,
            },
            Rgba {
                r: 0,
                g: 0,
                b: 255,
                a: 1.0,
            },
        );
        let path = vec![
            Seg::Move(0.0, 0.0),
            Seg::Line(100.0, 0.0),
            Seg::Line(100.0, 100.0),
            Seg::Line(0.0, 100.0),
            Seg::Close,
        ];
        assert_eq!(
            pages,
            vec![PageOps {
                w: 100.0,
                h: 100.0,
                ops: vec![Op::Gradient {
                    m: ID,
                    radial: false,
                    geo: [0.0, 0.0, 0.0, 100.0, 0.0, 0.0],
                    stops: vec![(0.0, red), (1.0, blue)],
                    even_odd: false,
                    path
                }]
            }]
        );
    }

    /// Patron écarté (T7) : un remplissage plein à la couleur du milieu perdrait le dégradé. Le PDF porte un dégradé
    /// natif (axial pour le linéaire, radial pour le radial), aux couleurs d'arrêt du canvas, prolongé aux bouts (`Pad`).
    #[test]
    fn gradient_fill_writes_axial_and_radial_shadings() {
        let pdf = write_pages_with(&list(&G2, &[]), &[], &[], plain()).expect("PDF linéaire");
        assert!(is_pdf(&pdf));
        assert!(has(&pdf, "/ShadingType 2"), "dégradé axial absent");
        assert!(!has(&pdf, "/ShadingType 3"));
        assert!(!has(&pdf, " rg"), "remplissage plein à la place du dégradé");
        // Flux réel de krilla (vérifié) : arrêts rouge → bleu du canvas, points du canvas, prolongé aux deux bouts.
        assert!(has(&pdf, "/C0[1 0 0]/C1[0 0 1]"), "couleurs d'arrêt");
        assert!(has(&pdf, "/Coords[0 0 100 0]") && has(&pdf, "/Extend[true true]"));
        let mut radial = G2.to_vec();
        radial[10] = 1.0;
        radial[11..17].copy_from_slice(&[50.0, 50.0, 0.0, 50.0, 50.0, 50.0]);
        let pdf = write_pages_with(&list(&radial, &[]), &[], &[], plain()).expect("PDF radial");
        assert!(is_pdf(&pdf));
        assert!(has(&pdf, "/ShadingType 3"), "dégradé radial absent");
        // Cercle de départ (offset 0) puis cercle d'arrivée, comme `createRadialGradient(x0, y0, r0, x1, y1, r1)`.
        assert!(has(&pdf, "/Coords[50 50 0 50 50 50]") && has(&pdf, "/C0[1 0 0]/C1[0 0 1]"));
        assert!(!has(&pdf, "/ShadingType 2"));
    }

    /// Patron écarté (T7) : transformer le chemin à l'avance (`build(path, Some(m))`) le mettrait en points de page alors
    /// que la géométrie du dégradé resterait locale. La matrice est poussée (`cm`), comme pour `Op::Fill` : chemin et
    /// dégradé suivent la même matrice, que krilla compose aussi dans la matrice du motif.
    #[test]
    fn gradient_path_stays_local_under_its_matrix() {
        let mut ops = G2.to_vec();
        ops[4..10].copy_from_slice(&[2.0, 0.0, 0.0, 2.0, 0.0, 0.0]);
        ops[29..].copy_from_slice(&[
            5.0, 0.0, 0.0, 0.0, 1.0, 10.0, 0.0, 1.0, 10.0, 10.0, 1.0, 0.0, 10.0, 3.0,
        ]);
        let pdf = write_pages_with(&list(&ops, &[]), &[], &[], plain()).expect("PDF");
        assert!(is_pdf(&pdf));
        // Flux réel de krilla (vérifié) : `q 2 0 0 -2 0 100 cm /Pattern cs /p0 scn 0 0 m 10 0 l 10 10 l …` et motif
        // `/Matrix[2 0 0 -2 0 100]` : chemin et dégradé sous la même matrice composée au retournement de la page.
        assert!(
            has(&pdf, "2 0 0 -2 0 100 cm"),
            "matrice du dégradé non poussée"
        );
        assert!(
            has(&pdf, "/Matrix[2 0 0 -2 0 100]"),
            "dégradé hors de la matrice du chemin"
        );
        assert!(
            has(&pdf, "10 10 l") && !has(&pdf, "20 20 l") && !has(&pdf, "20 80 l"),
            "chemin du dégradé transformé à l'avance"
        );
    }

    #[test]
    fn bad_gradient_streams_are_bad_list() {
        let mut one = G2[..17].to_vec();
        one.extend([1.0, 0.0, 255.0, 0.0, 0.0, 1.0, 0.0]);
        one.extend(&G2[29..]);
        let mut many = G2.to_vec();
        many[17] = 33.0;
        let mut none = G2[..17].to_vec();
        none.extend([0.0, 0.0]);
        none.extend(&G2[29..]);
        let mut kind = G2.to_vec();
        kind[10] = 2.0;
        let mut offset = G2.to_vec();
        offset[18] = f32::NAN;
        for ops in [one, many, none, kind, offset, G2[..20].to_vec()] {
            assert!(
                matches!(
                    write_pages(&list(&ops, &[]), &[], &[]),
                    Err(PdfWriteError::BadList(_))
                ),
                "{ops:?}"
            );
        }
    }
}
