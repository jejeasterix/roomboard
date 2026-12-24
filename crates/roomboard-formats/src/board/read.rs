//! Lecteur SVG commun (C13, D1, D8 à D16) : `content.xml` IWB, `.iwb` en SVG brut, pages `pageNNN.svg` d'OpenBoard,
//! lus en flux BoardList. Deux temps : un arbre par `quick-xml` (aucune DTD ni entité externe résolue, D16), puis le
//! parcours des pages (cadre D8, formes D9, traits D10, texte D11, images D12, groupes D13, fond D14), car les
//! `iwb:element` et `iwb:group` suivent les pages. Ce qui n'est pas lu devient un avertissement par sorte et par page
//! (D15, U2). Aucun script, aucun attribut `on*` n'est rendu : seule la liste sort d'ici.
use std::collections::{BTreeMap, HashMap};

use quick_xml::events::{BytesStart, Event};
use quick_xml::{Reader, XmlVersion};

use super::qt_html::read_qt_html;
use super::{
    apply, compose, encode, rect_of, Align, BoardError, BoardList, Dialect, Gradient, Item, Mat,
    Page, Rgb, ShapeKind, Spacing, Span, IDENTITY, MAX_OBJECTS, MAX_PAGES, MAX_POINTS, MAX_SPANS,
    PAGE_WIDTH,
};
use crate::pdf::ASCENT;

const BLACK: Rgb = [0, 0, 0];
const DEFAULT_SIZE: f32 = 16.0;
const MAX_DEPTH: usize = 256;
/// R5-7 : attributs lus par balise.
const MAX_ATTRS: usize = 256;
const BAD_FRAME: &str = "cadre de page invalide";
/// D12 : rapport hauteur/largeur à partir duquel une page est portrait (Letter 1,29, A4 1,41, 9:16 1,78).
const PORTRAIT_RATIO: f32 = 1.25;
/// OH72 : rapport hauteur/largeur d'une page SMART 4:3 (800 × 600, 1 024 × 768), à 1 % près.
const FOUR_THREE_RATIO: f32 = 0.75;
/// Saut de ligne interne (`tbreak`) : jamais repris par la réduction des blancs.
const LINE: char = '\u{2028}';
const IMAGE_EXTS: [&str; 7] = ["png", "jpg", "jpeg", "gif", "webp", "bmp", "svg"];
const AUDIO_EXTS: [&str; 5] = ["wav", "mp3", "ogg", "oga", "m4a"];

fn broken(m: &str) -> BoardError {
    BoardError::Broken(m.to_string())
}

/// Sortes d'avertissements (D15) ; l'ordre de l'énumération est l'ordre de la liste pour une même page.
#[derive(Debug, Clone, Copy, PartialEq, Eq, PartialOrd, Ord)]
enum Sort {
    Doctype,
    Entity,
    Metadata,
    Script,
    Video,
    Audio,
    Flash,
    Widget,
    Link,
    Locked,
    Revealer,
    Container,
    Replicate,
    Ruler,
    Compass,
    Curtain,
    Axes,
    Curves,
    Arc,
    TextAlign,
    TextReduced,
    RemoteImage,
    ImageFormat,
    HtmlObject,
    UnknownObject,
    BackgroundObject,
    Pattern,
    Hatch,
    Gradient,
    Fill,
    Opacity,
    Unreadable,
}

const LABELS: [(Sort, &str, &str); 32] = [
    (
        Sort::Doctype,
        "déclaration DOCTYPE ignorée",
        "déclarations DOCTYPE ignorées",
    ),
    (
        Sort::Entity,
        "entité inconnue ignorée",
        "entités inconnues ignorées",
    ),
    (
        Sort::Metadata,
        "bloc d'informations du fichier non lu",
        "blocs d'informations du fichier non lus",
    ),
    (Sort::Script, "programme ignoré", "programmes ignorés"),
    (Sort::Video, "vidéo non lue", "vidéos non lues"),
    (Sort::Audio, "son non lu", "sons non lus"),
    (
        Sort::Flash,
        "animation Flash non lue",
        "animations Flash non lues",
    ),
    (
        Sort::Widget,
        "élément interactif non lu",
        "éléments interactifs non lus",
    ),
    (
        Sort::Link,
        "lien perdu (contenu lu)",
        "liens perdus (contenu lu)",
    ),
    (Sort::Locked, "verrou non lu", "verrous non lus"),
    (Sort::Revealer, "révélateur non lu", "révélateurs non lus"),
    (Sort::Container, "conteneur non lu", "conteneurs non lus"),
    (
        Sort::Replicate,
        "duplicateur non lu",
        "duplicateurs non lus",
    ),
    (Sort::Ruler, "règle non lue", "règles non lues"),
    (Sort::Compass, "compas non lu", "compas non lus"),
    (Sort::Curtain, "rideau non lu", "rideaux non lus"),
    (Sort::Axes, "repère d'axes non lu", "repères d'axes non lus"),
    (
        Sort::Curves,
        "courbe approchée par des segments",
        "courbes approchées par des segments",
    ),
    (Sort::Arc, "arc non lu", "arcs non lus"),
    (
        Sort::TextAlign,
        "alignement de texte non lu",
        "alignements de texte non lus",
    ),
    (
        Sort::TextReduced,
        "mise en forme de texte réduite",
        "mises en forme de texte réduites",
    ),
    (
        Sort::RemoteImage,
        "image distante ou hors de l'archive non chargée",
        "images distantes ou hors de l'archive non chargées",
    ),
    (
        Sort::ImageFormat,
        "image d'un format non lu (EMF, WMF…)",
        "images d'un format non lu (EMF, WMF…)",
    ),
    (
        Sort::HtmlObject,
        "élément de page web non lu",
        "éléments de page web non lus",
    ),
    (
        Sort::UnknownObject,
        "élément d'un type non lu",
        "éléments d'un type non lu",
    ),
    (
        Sort::BackgroundObject,
        "élément de fond gardé comme élément",
        "éléments de fond gardés comme éléments",
    ),
    (
        Sort::Pattern,
        "fond à motif non lu (fond laissé vide)",
        "fonds à motif non lus (fonds laissés vides)",
    ),
    (
        Sort::Hatch,
        "hachure rendue par sa couleur moyenne",
        "hachures rendues par leur couleur moyenne",
    ),
    (
        Sort::Gradient,
        "dégradé non lu (première couleur gardée)",
        "dégradés non lus (première couleur gardée)",
    ),
    (
        Sort::Fill,
        "remplissage non lu (laissé vide)",
        "remplissages non lus (laissés vides)",
    ),
    (
        Sort::Opacity,
        "transparence non gardée",
        "transparences non gardées",
    ),
    (
        Sort::Unreadable,
        "élément illisible ignoré",
        "éléments illisibles ignorés",
    ),
];

fn label(sort: Sort, n: u32) -> &'static str {
    let &(_, one, many) = LABELS
        .iter()
        .find(|(s, _, _)| *s == sort)
        .expect("chaque sorte a son libellé");
    if n == 1 {
        one
    } else {
        many
    }
}

/// Avertissements comptés par (page, sorte) ; page 0 : le document entier.
#[derive(Default)]
pub(super) struct Notes {
    counts: BTreeMap<(u32, Sort), u32>,
}

impl Notes {
    fn add(&mut self, page: u32, sort: Sort) {
        *self.counts.entry((page, sort)).or_insert(0) += 1;
    }
    fn lines(&self) -> Vec<String> {
        self.counts
            .iter()
            .map(|(&(page, sort), &n)| {
                if page == 0 {
                    format!("{n} {}", label(sort, n))
                } else {
                    format!("page {page} : {n} {}", label(sort, n))
                }
            })
            .collect()
    }
}

#[derive(Debug, Default)]
pub(super) struct Node {
    /// Nom local (sans préfixe) : `svg:rect` et `rect` se lisent pareil (Becta, 1EdTech, OpenBoard).
    pub(super) name: String,
    /// Attributs par nom local ; un attribut répété garde sa première valeur.
    attrs: Vec<(String, String)>,
    /// Un attribut illisible (entité inconnue, attribut mal formé) : l'objet est sauté et compté (D16).
    bad: bool,
    children: Vec<Child>,
}

#[derive(Debug)]
enum Child {
    Node(Node),
    Text(String),
}

impl Node {
    pub(super) fn attr(&self, k: &str) -> Option<&str> {
        self.attrs
            .iter()
            .find(|(n, _)| n == k)
            .map(|(_, v)| v.as_str())
    }
    pub(super) fn nodes(&self) -> impl Iterator<Item = &Node> {
        self.children.iter().filter_map(|c| match c {
            Child::Node(n) => Some(n),
            Child::Text(_) => None,
        })
    }
}

fn node_of(e: &BytesStart<'_>) -> Node {
    let local = e.local_name();
    let name: &str = local.as_ref();
    let mut n = Node {
        name: name.to_string(),
        ..Node::default()
    };
    let mut attrs = e.attributes();
    attrs.with_checks(false);
    for a in attrs {
        if n.attrs.len() >= MAX_ATTRS {
            n.bad = true;
            break;
        }
        let Ok(a) = a else {
            n.bad = true;
            continue;
        };
        let key_local = a.key.local_name();
        let key: &str = key_local.as_ref();
        let key = key.to_string();
        match a.normalized_value(XmlVersion::Explicit1_0) {
            Ok(v) => {
                if n.attr(&key).is_none() {
                    n.attrs.push((key, v.into_owned()));
                }
            }
            Err(_) => n.bad = true,
        }
    }
    n
}

fn add_child(stack: &mut [Node], child: Child) {
    if let Some(top) = stack.last_mut() {
        top.children.push(child);
    }
}

fn add_text(stack: &mut [Node], s: &str) {
    if s.is_empty() {
        return;
    }
    if let Some(top) = stack.last_mut() {
        if let Some(Child::Text(t)) = top.children.last_mut() {
            t.push_str(s);
        } else {
            top.children.push(Child::Text(s.to_string()));
        }
    }
}

fn predefined(name: &str) -> Option<&'static str> {
    match name {
        "lt" => Some("<"),
        "gt" => Some(">"),
        "amp" => Some("&"),
        "quot" => Some("\""),
        "apos" => Some("'"),
        _ => None,
    }
}

/// Arbre du document ; XML mal formé (balise fermée par une autre, comme `rectangle2.iwb`) : refus du fichier.
pub(super) fn parse_tree(text: &str, notes: &mut Notes) -> Result<Node, BoardError> {
    let mut reader = Reader::from_str(text);
    let mut stack: Vec<Node> = vec![Node::default()];
    loop {
        match reader
            .read_event()
            .map_err(|e| broken(&format!("XML mal formé ({e})")))?
        {
            Event::Start(e) => {
                if stack.len() > MAX_DEPTH {
                    return Err(broken("imbrication trop profonde"));
                }
                stack.push(node_of(&e));
            }
            Event::Empty(e) => {
                let n = node_of(&e);
                add_child(&mut stack, Child::Node(n));
            }
            Event::End(_) => {
                let n = stack
                    .pop()
                    .ok_or_else(|| broken("balise fermante en trop"))?;
                if stack.is_empty() {
                    return Err(broken("balise fermante en trop"));
                }
                add_child(&mut stack, Child::Node(n));
            }
            Event::Text(t) => add_text(&mut stack, &t.xml10_content()),
            Event::CData(t) => add_text(&mut stack, &t.xml10_content()),
            Event::GeneralRef(r) => {
                if r.is_char_ref() {
                    match r.resolve_char_ref() {
                        Ok(Some(ch)) => add_text(&mut stack, ch.encode_utf8(&mut [0; 4])),
                        _ => notes.add(0, Sort::Entity),
                    }
                } else {
                    match predefined(&r.into_inner()) {
                        Some(s) => add_text(&mut stack, s),
                        None => notes.add(0, Sort::Entity),
                    }
                }
            }
            Event::DocType(_) => notes.add(0, Sort::Doctype),
            Event::Eof => break,
            _ => {}
        }
    }
    if stack.len() != 1 {
        return Err(broken("balise non fermée"));
    }
    let root = stack.pop().unwrap_or_default();
    root.children
        .into_iter()
        .find_map(|c| match c {
            Child::Node(n) => Some(n),
            Child::Text(_) => None,
        })
        .ok_or_else(|| broken("aucun élément"))
}

/// Cadre d'une page (D8) : `viewBox` (ou `viewbox`), sinon `0 0 width height`, sinon `0 0 1920 1080`.
struct Frame {
    x: f32,
    y: f32,
    w: f32,
    h: f32,
}

impl Frame {
    /// D12 : portrait si hauteur ≥ 1,25 × largeur, hors `.notebook` (SMART garde 800 de large et prolonge la page vers
    /// le bas : une page prolongée reste paysage, débordement visible).
    fn portrait(&self, dialect: Dialect) -> bool {
        dialect != Dialect::Notebook && self.h >= PORTRAIT_RATIO * self.w
    }

    /// OH72 : page SMART 4:3 (800 × 600) gardée à son format ; une page prolongée vers le bas reste paysage (D12).
    fn four_three(&self, dialect: Dialect) -> bool {
        dialect == Dialect::Notebook
            && (self.h / self.w - FOUR_THREE_RATIO).abs() <= 0.01 * FOUR_THREE_RATIO
    }

    /// Échelle `1920 / largeur` et décalage `-x, -y` vers la page RoomBoard.
    fn base(&self) -> Mat {
        let s = PAGE_WIDTH / self.w;
        [s, 0.0, 0.0, s, -self.x * s, -self.y * s]
    }
}

fn frame_of(svg: &Node) -> Result<Frame, BoardError> {
    let f = if let Some(vb) = svg.attr("viewBox").or_else(|| svg.attr("viewbox")) {
        let v = numbers(vb).ok_or_else(|| broken(BAD_FRAME))?;
        if v.len() != 4 {
            return Err(broken(BAD_FRAME));
        }
        Frame {
            x: v[0],
            y: v[1],
            w: v[2],
            h: v[3],
        }
    } else if let (Some(w), Some(h)) = (
        svg.attr("width").and_then(length),
        svg.attr("height").and_then(length),
    ) {
        Frame {
            x: 0.0,
            y: 0.0,
            w,
            h,
        }
    } else {
        Frame {
            x: 0.0,
            y: 0.0,
            w: PAGE_WIDTH,
            h: super::PAGE_HEIGHT,
        }
    };
    if f.w.is_finite()
        && f.h.is_finite()
        && f.x.is_finite()
        && f.y.is_finite()
        && f.w > 0.0
        && f.h > 0.0
        && f.base().iter().all(|v| v.is_finite())
        && (f.h * PAGE_WIDTH / f.w).is_finite()
    {
        Ok(f)
    } else {
        Err(broken(BAD_FRAME))
    }
}

/// Style hérité (SVG) : attributs et déclarations de `style="…"`.
#[derive(Debug, Clone, Default)]
struct Style {
    fill: Option<String>,
    fill_opacity: Option<String>,
    stroke: Option<String>,
    stroke_width: Option<String>,
    stroke_opacity: Option<String>,
    font_size: Option<String>,
    font_family: Option<String>,
    font_weight: Option<String>,
    font_style: Option<String>,
    text_decoration: Option<String>,
    text_align: Option<String>,
    /// OI63 : couleur d'un arrêt de dégradé.
    stop_color: Option<String>,
    /// OS5 (R5-3) : `opacity` de l'élément et de ses groupes, multipliées ; nulle : ignorée, SMART écrit `opacity="0"`
    /// sur du texte visible.
    opacity: Option<f32>,
}

impl Style {
    fn set(&mut self, k: &str, v: &str) {
        if v.trim() == "inherit" {
            return;
        }
        let v = Some(v.trim().to_string());
        match k.trim() {
            "fill" => self.fill = v,
            "fill-opacity" => self.fill_opacity = v,
            "stroke" => self.stroke = v,
            "stroke-width" => self.stroke_width = v,
            "stroke-opacity" => self.stroke_opacity = v,
            "font-size" => self.font_size = v,
            "font-family" => self.font_family = v,
            "font-weight" => self.font_weight = v,
            "font-style" => self.font_style = v,
            "text-decoration" => self.text_decoration = v,
            "text-align" => self.text_align = v,
            "stop-color" => self.stop_color = v,
            "opacity" => self.opacity = Some(alpha(v.as_deref())).filter(|a| *a > 0.0),
            _ => {}
        }
    }
    fn inherit(&self, n: &Node) -> Style {
        let mut s = self.clone();
        s.opacity = None;
        for (k, v) in &n.attrs {
            s.set(k, v);
        }
        if let Some(css) = n.attr("style") {
            for decl in css.split(';') {
                if let Some((k, v)) = decl.split_once(':') {
                    s.set(k, v);
                }
            }
        }
        if let Some(outer) = self.opacity {
            s.opacity = Some(outer * s.opacity.unwrap_or(1.0));
        }
        s
    }
}

/// SMART (N7) : `justification` vaut `text-align` quand l'élément ne déclare pas `text-align` (attribut ou `style`).
fn justify(s: &mut Style, n: &Node) {
    let own = Style::default().inherit(n).text_align.is_some();
    if let Some(j) = n.attr("justification").filter(|_| !own) {
        s.text_align = Some(j.trim().to_string());
    }
}

/// D10 : `center` → centre ; `right`, `end` → droite ; absent, vide, `left`, `start` → neutre ; toute autre valeur
/// (`justify`…) → neutre et non lue (`true`). Lecture tolérante : minuscules ASCII, blancs autour retirés.
fn align_of(v: Option<&str>) -> (Align, bool) {
    let Some(v) = v else {
        return (Align::Start, false);
    };
    match v.trim().to_ascii_lowercase().as_str() {
        "" | "left" | "start" => (Align::Start, false),
        "center" => (Align::Center, false),
        "right" | "end" => (Align::Right, false),
        _ => (Align::Start, true),
    }
}

/// D10 : un descendant (`tspan`…) qui déclare son propre `text-align`, différent de celui de la boîte : le cœur aligne
/// la boîte entière, ce choix n'est pas lu.
fn child_align_differs(n: &Node, boxed: Align) -> bool {
    n.nodes().any(|k| {
        Style::default()
            .inherit(k)
            .text_align
            .as_deref()
            .is_some_and(|a| align_of(Some(a)) != (boxed, false))
            || child_align_differs(k, boxed)
    })
}

#[derive(Clone)]
struct Ctx {
    m: Mat,
    style: Style,
    no: u32,
    /// Enfant direct de la page (fond d'une page `.ubz`, D14).
    top: bool,
    /// OG93 : dans le calque `background` d'une page SMART (fond image).
    under: bool,
}

/// `iwb:element` (par `ref`) et `iwb:group` du document IWB, lus avant les pages.
#[derive(Default)]
struct Refs {
    attrs: HashMap<String, Vec<(String, String)>>,
    groups: Vec<Vec<String>>,
}

impl Refs {
    fn value(&self, id: &str, key: &str) -> Option<&str> {
        self.attrs
            .get(id)?
            .iter()
            .find(|(k, _)| k == key)
            .map(|(_, v)| v.as_str())
    }
    fn flag(&self, id: &str, key: &str) -> bool {
        self.value(id, key) == Some("true")
    }
}

fn add_ref(refs: &mut Refs, e: &Node) {
    if let Some(r) = e.attr("ref") {
        refs.attrs
            .entry(r.to_string())
            .or_default()
            .extend(e.attrs.iter().filter(|(k, _)| k != "ref").cloned());
    }
}

fn refs_of(root: &Node, notes: &mut Notes) -> Refs {
    let mut refs = Refs::default();
    for n in root.nodes() {
        match n.name.as_str() {
            "element" => add_ref(&mut refs, n),
            "group" => {
                let mut ids = Vec::new();
                for e in n.nodes().filter(|e| e.name == "element") {
                    add_ref(&mut refs, e);
                    if let Some(r) = e.attr("ref") {
                        ids.push(r.to_string());
                    }
                }
                refs.groups.push(ids);
            }
            "meta" | "metadata" => notes.add(0, Sort::Metadata),
            _ => {}
        }
    }
    refs
}

fn pages_of<'a>(n: &'a Node, out: &mut Vec<&'a Node>) {
    for k in n.nodes() {
        match k.name.as_str() {
            "page" => out.push(k),
            "pageset" => pages_of(k, out),
            _ => {}
        }
    }
}

/// `iwb:group` : membres de premier niveau de la page, réunis à la place du premier (ordre de la page gardé).
fn group_top(out: &mut Vec<(Option<String>, Item)>, ids: &[String]) {
    let idx: Vec<usize> = out
        .iter()
        .enumerate()
        .filter(|(_, (id, _))| id.as_ref().is_some_and(|i| ids.contains(i)))
        .map(|(k, _)| k)
        .collect();
    if idx.len() < 2 {
        return;
    }
    let first = idx[0];
    let mut members: Vec<Item> = Vec::with_capacity(idx.len());
    for &k in idx.iter().rev() {
        members.push(out.remove(k).1);
    }
    members.reverse();
    out.insert(first, (None, Item::Group(members)));
}

/// Tout nombre de l'objet est fini (produits et sommes de nombres finis compris).
fn finite(it: &Item) -> bool {
    let ok = |v: &[f32]| v.iter().all(|x| x.is_finite());
    let shaded = |g: &Option<Gradient>| {
        g.as_ref()
            .is_none_or(|g| ok(&g.m) && ok(&g.geo) && g.stops.iter().all(|s| s.0.is_finite()))
    };
    match it {
        Item::Shape {
            m,
            x0,
            y0,
            x1,
            y1,
            width,
            gradient,
            ..
        } => ok(m) && ok(&[*x0, *y0, *x1, *y1, *width]) && shaded(gradient),
        Item::Stroke {
            m, width, points, ..
        } => ok(m) && width.is_finite() && points.iter().all(|p| ok(p)),
        Item::Polygon {
            m,
            width,
            points,
            gradient,
            ..
        } => ok(m) && width.is_finite() && points.iter().all(|p| ok(p)) && shaded(gradient),
        Item::Text {
            m,
            x,
            y,
            w,
            h,
            size,
            spans,
            ..
        } => {
            ok(m)
                && ok(&[*x, *y, *w, *h, *size])
                && spans.iter().all(|s| s.size.is_none_or(f32::is_finite))
        }
        Item::Image { m, x, y, w, h, .. } => ok(m) && ok(&[*x, *y, *w, *h]),
        Item::Group(items) => items.iter().all(finite),
        Item::Faded(_, it) => finite(it),
    }
}

/// Attribut absent : `default` ; présent mais illisible : l'objet est illisible.
struct Bad;
type Got = Result<Option<Item>, Bad>;
type Out = Vec<(Option<String>, Item)>;

fn length_attr(n: &Node, k: &str, default: f32) -> Result<f32, Bad> {
    match n.attr(k) {
        None => Ok(default),
        Some(v) => length(v).ok_or(Bad),
    }
}

/// Premier nombre d'une liste (`x="10 20 30"` d'un texte), 0 si absent.
fn first(n: &Node, k: &str) -> Result<f32, Bad> {
    match n.attr(k) {
        None => Ok(0.0),
        // R5-8 : liste de longueurs (nombre nu, `px`, `pt`), comme les autres positions.
        Some(v) => v
            .split(|c: char| c.is_whitespace() || c == ',')
            .filter(|t| !t.is_empty())
            .map(length)
            .collect::<Option<Vec<f32>>>()
            .and_then(|l| l.first().copied())
            .ok_or(Bad),
    }
}

fn numbers(s: &str) -> Option<Vec<f32>> {
    s.split(|c: char| c.is_whitespace() || c == ',')
        .filter(|t| !t.is_empty())
        .map(|t| t.parse::<f32>().ok().filter(|v| v.is_finite()))
        .collect()
}

/// Longueur en pixels : nombre nu ou `px` ; `pt` × 4/3 ; toute autre unité : illisible.
fn length(s: &str) -> Option<f32> {
    let s = s.trim();
    let (v, pt) = if let Some(n) = s.strip_suffix("px") {
        (n, false)
    } else if let Some(n) = s.strip_suffix("pt") {
        (n, true)
    } else {
        (s, false)
    };
    v.trim()
        .parse::<f32>()
        .ok()
        .map(|x| if pt { x * 4.0 / 3.0 } else { x })
        .filter(|x| x.is_finite())
}

fn font_px(s: &str) -> Option<f32> {
    length(s).filter(|v| *v > 0.0)
}

fn family(s: &str) -> String {
    s.split(',')
        .next()
        .unwrap_or("")
        .trim()
        .trim_matches(|c| c == '\'' || c == '"')
        .to_string()
}

fn is_bold(v: &str) -> bool {
    v == "bold" || v == "bolder" || v.parse::<u32>().is_ok_and(|w| w >= 600)
}

/// OS5 (R5-1) : les 148 noms de couleur de SVG et CSS.
const NAMED: [(&str, u32); 148] = [
    ("aliceblue", 0xf0f8ff),
    ("antiquewhite", 0xfaebd7),
    ("aqua", 0x00ffff),
    ("aquamarine", 0x7fffd4),
    ("azure", 0xf0ffff),
    ("beige", 0xf5f5dc),
    ("bisque", 0xffe4c4),
    ("black", 0x000000),
    ("blanchedalmond", 0xffebcd),
    ("blue", 0x0000ff),
    ("blueviolet", 0x8a2be2),
    ("brown", 0xa52a2a),
    ("burlywood", 0xdeb887),
    ("cadetblue", 0x5f9ea0),
    ("chartreuse", 0x7fff00),
    ("chocolate", 0xd2691e),
    ("coral", 0xff7f50),
    ("cornflowerblue", 0x6495ed),
    ("cornsilk", 0xfff8dc),
    ("crimson", 0xdc143c),
    ("cyan", 0x00ffff),
    ("darkblue", 0x00008b),
    ("darkcyan", 0x008b8b),
    ("darkgoldenrod", 0xb8860b),
    ("darkgray", 0xa9a9a9),
    ("darkgreen", 0x006400),
    ("darkgrey", 0xa9a9a9),
    ("darkkhaki", 0xbdb76b),
    ("darkmagenta", 0x8b008b),
    ("darkolivegreen", 0x556b2f),
    ("darkorange", 0xff8c00),
    ("darkorchid", 0x9932cc),
    ("darkred", 0x8b0000),
    ("darksalmon", 0xe9967a),
    ("darkseagreen", 0x8fbc8f),
    ("darkslateblue", 0x483d8b),
    ("darkslategray", 0x2f4f4f),
    ("darkslategrey", 0x2f4f4f),
    ("darkturquoise", 0x00ced1),
    ("darkviolet", 0x9400d3),
    ("deeppink", 0xff1493),
    ("deepskyblue", 0x00bfff),
    ("dimgray", 0x696969),
    ("dimgrey", 0x696969),
    ("dodgerblue", 0x1e90ff),
    ("firebrick", 0xb22222),
    ("floralwhite", 0xfffaf0),
    ("forestgreen", 0x228b22),
    ("fuchsia", 0xff00ff),
    ("gainsboro", 0xdcdcdc),
    ("ghostwhite", 0xf8f8ff),
    ("gold", 0xffd700),
    ("goldenrod", 0xdaa520),
    ("gray", 0x808080),
    ("green", 0x008000),
    ("greenyellow", 0xadff2f),
    ("grey", 0x808080),
    ("honeydew", 0xf0fff0),
    ("hotpink", 0xff69b4),
    ("indianred", 0xcd5c5c),
    ("indigo", 0x4b0082),
    ("ivory", 0xfffff0),
    ("khaki", 0xf0e68c),
    ("lavender", 0xe6e6fa),
    ("lavenderblush", 0xfff0f5),
    ("lawngreen", 0x7cfc00),
    ("lemonchiffon", 0xfffacd),
    ("lightblue", 0xadd8e6),
    ("lightcoral", 0xf08080),
    ("lightcyan", 0xe0ffff),
    ("lightgoldenrodyellow", 0xfafad2),
    ("lightgray", 0xd3d3d3),
    ("lightgreen", 0x90ee90),
    ("lightgrey", 0xd3d3d3),
    ("lightpink", 0xffb6c1),
    ("lightsalmon", 0xffa07a),
    ("lightseagreen", 0x20b2aa),
    ("lightskyblue", 0x87cefa),
    ("lightslategray", 0x778899),
    ("lightslategrey", 0x778899),
    ("lightsteelblue", 0xb0c4de),
    ("lightyellow", 0xffffe0),
    ("lime", 0x00ff00),
    ("limegreen", 0x32cd32),
    ("linen", 0xfaf0e6),
    ("magenta", 0xff00ff),
    ("maroon", 0x800000),
    ("mediumaquamarine", 0x66cdaa),
    ("mediumblue", 0x0000cd),
    ("mediumorchid", 0xba55d3),
    ("mediumpurple", 0x9370db),
    ("mediumseagreen", 0x3cb371),
    ("mediumslateblue", 0x7b68ee),
    ("mediumspringgreen", 0x00fa9a),
    ("mediumturquoise", 0x48d1cc),
    ("mediumvioletred", 0xc71585),
    ("midnightblue", 0x191970),
    ("mintcream", 0xf5fffa),
    ("mistyrose", 0xffe4e1),
    ("moccasin", 0xffe4b5),
    ("navajowhite", 0xffdead),
    ("navy", 0x000080),
    ("oldlace", 0xfdf5e6),
    ("olive", 0x808000),
    ("olivedrab", 0x6b8e23),
    ("orange", 0xffa500),
    ("orangered", 0xff4500),
    ("orchid", 0xda70d6),
    ("palegoldenrod", 0xeee8aa),
    ("palegreen", 0x98fb98),
    ("paleturquoise", 0xafeeee),
    ("palevioletred", 0xdb7093),
    ("papayawhip", 0xffefd5),
    ("peachpuff", 0xffdab9),
    ("peru", 0xcd853f),
    ("pink", 0xffc0cb),
    ("plum", 0xdda0dd),
    ("powderblue", 0xb0e0e6),
    ("purple", 0x800080),
    ("rebeccapurple", 0x663399),
    ("red", 0xff0000),
    ("rosybrown", 0xbc8f8f),
    ("royalblue", 0x4169e1),
    ("saddlebrown", 0x8b4513),
    ("salmon", 0xfa8072),
    ("sandybrown", 0xf4a460),
    ("seagreen", 0x2e8b57),
    ("seashell", 0xfff5ee),
    ("sienna", 0xa0522d),
    ("silver", 0xc0c0c0),
    ("skyblue", 0x87ceeb),
    ("slateblue", 0x6a5acd),
    ("slategray", 0x708090),
    ("slategrey", 0x708090),
    ("snow", 0xfffafa),
    ("springgreen", 0x00ff7f),
    ("steelblue", 0x4682b4),
    ("tan", 0xd2b48c),
    ("teal", 0x008080),
    ("thistle", 0xd8bfd8),
    ("tomato", 0xff6347),
    ("turquoise", 0x40e0d0),
    ("violet", 0xee82ee),
    ("wheat", 0xf5deb3),
    ("white", 0xffffff),
    ("whitesmoke", 0xf5f5f5),
    ("yellow", 0xffff00),
    ("yellowgreen", 0x9acd32),
];

/// Couleur SVG : `#rgb`, `#rrggbb`, `#rrggbbaa`, `rgb(r,g,b)`, `rgba(r,g,b,a)` (entiers ou pourcentages), nom.
fn color_of(s: &str) -> Option<Rgb> {
    let s = s.trim();
    if let Some(h) = s.strip_prefix('#') {
        if !h.is_ascii() {
            return None;
        }
        return match h.len() {
            3 => {
                let d = |i: usize| u8::from_str_radix(&h[i..i + 1], 16).ok().map(|x| x * 17);
                Some([d(0)?, d(1)?, d(2)?])
            }
            6 | 8 => Some([
                u8::from_str_radix(&h[0..2], 16).ok()?,
                u8::from_str_radix(&h[2..4], 16).ok()?,
                u8::from_str_radix(&h[4..6], 16).ok()?,
            ]),
            _ => None,
        };
    }
    if s.eq_ignore_ascii_case("currentcolor") {
        return Some(BLACK); // valeur de départ de `color`, que ces formats n'écrivent pas
    }
    let list = |head: &str| s.strip_prefix(head).and_then(|r| r.strip_suffix(')'));
    let (rgb, rgba) = (list("rgb("), list("rgba("));
    if let Some(inner) = rgb.or(rgba) {
        let parts: Vec<&str> = inner.split(',').map(str::trim).collect();
        if parts.len() != if rgba.is_some() { 4 } else { 3 } {
            return None;
        }
        let comp = |p: &str| -> Option<u8> {
            let v = match p.strip_suffix('%') {
                Some(pc) => pc.trim().parse::<f32>().ok()? * 2.55,
                None => p.parse::<f32>().ok()?,
            };
            v.is_finite().then(|| v.round().clamp(0.0, 255.0) as u8)
        };
        return Some([comp(parts[0])?, comp(parts[1])?, comp(parts[2])?]);
    }
    NAMED
        .iter()
        .find(|(n, _)| n.eq_ignore_ascii_case(s))
        .map(|&(_, c)| [(c >> 16) as u8, (c >> 8) as u8, c as u8])
}

/// OS5 (R5-3) : opacité écrite, nombre ou pourcentage, bornée à [0, 1] ; absente ou illisible : 1.
fn alpha(v: Option<&str>) -> f32 {
    let read = |v: &str| match v.trim().strip_suffix('%') {
        Some(p) => p.trim().parse::<f32>().ok().map(|p| p / 100.0),
        None => v.trim().parse::<f32>().ok(),
    };
    v.and_then(read)
        .filter(|a| a.is_finite())
        .map_or(1.0, |a| a.clamp(0.0, 1.0))
}

/// Opacité d'une peinture : `fill-opacity` ou `stroke-opacity`, et celle de sa couleur (`rgba(…)`, `#rrggbbaa`).
fn paint_alpha(color: Option<&str>, opacity: Option<&str>) -> f32 {
    let color = color.unwrap_or("").trim();
    let hex = color
        .strip_prefix('#')
        .filter(|h| h.len() == 8)
        .and_then(|h| u8::from_str_radix(h.get(6..)?, 16).ok());
    let list = color
        .strip_prefix("rgba(")
        .and_then(|c| c.strip_suffix(')'))
        .and_then(|c| c.split(',').nth(3));
    hex.map_or_else(|| alpha(list), |a| f32::from(a) / 255.0) * alpha(opacity)
}

/// Couleur `c` d'opacité `a` posée sur le blanc de la page (un fond de page est opaque).
fn over_white(c: Rgb, a: f32) -> Rgb {
    c.map(|v| (f32::from(v) * a + 255.0 * (1.0 - a)).round() as u8)
}

/// Remplissage SVG : absent = noir ; `none`, `transparent` ou opacité 0 : aucun ; non compris (OS5, R5-1) : aucun, jamais
/// noir, et l'appelant le dit (`unread_fill`).
fn fill_of(s: &Style) -> Option<Rgb> {
    if fill_alpha(s) == 0.0 {
        return None;
    }
    match s.fill.as_deref() {
        None => Some(BLACK),
        Some(v) => color_of(v),
    }
}

fn fill_alpha(s: &Style) -> f32 {
    paint_alpha(s.fill.as_deref(), s.fill_opacity.as_deref())
}

/// Opacité du remplissage d'un `rect` qui devient le fond de la page.
fn page_alpha(s: &Style) -> f32 {
    fill_alpha(s) * s.opacity.unwrap_or(1.0)
}

fn stroke_alpha(s: &Style) -> f32 {
    paint_alpha(s.stroke.as_deref(), s.stroke_opacity.as_deref())
}

/// Le texte ou l'un de ses `tspan` est peint en transparence.
fn faded_text(n: &Node, s: &Style) -> bool {
    page_alpha(s) < 1.0
        || n.children
            .iter()
            .any(|c| matches!(c, Child::Node(k) if faded_text(k, &s.inherit(k))))
}

/// Remplissage demandé que `color_of` ne comprend pas (`url(…)`, `hsl(…)`, nom inconnu).
fn unread_fill(s: &Style) -> bool {
    let asked = |v: &str| v != "none" && v != "transparent" && color_of(v).is_none();
    fill_alpha(s) > 0.0 && s.fill.as_deref().is_some_and(asked)
}

/// Contour peint : couleur comprise, ni opacité ni épaisseur nulle.
fn painted_stroke(s: &Style) -> Option<Rgb> {
    let width = s.stroke_width.as_deref().and_then(length).unwrap_or(1.0);
    s.stroke
        .as_deref()
        .and_then(color_of)
        .filter(|_| stroke_alpha(s) > 0.0 && width > 0.0)
}

/// D9 : contour absent, `none`, d'épaisseur 0 ou d'opacité 0 → couleur du remplissage, épaisseur 1.
fn outline(s: &Style, fill: Option<Rgb>) -> (Rgb, f32) {
    match painted_stroke(s) {
        Some(c) => (c, s.stroke_width.as_deref().and_then(length).unwrap_or(1.0)),
        None => (fill.unwrap_or(BLACK), 1.0),
    }
}

/// OS5 (R5-1) : ni remplissage ni contour, dits tous les deux : la forme ne se voit pas, elle n'est pas un contour noir.
fn invisible(s: &Style) -> bool {
    (off(&s.fill) || fill_alpha(s) == 0.0) && unseen_stroke(s)
}

fn off(v: &Option<String>) -> bool {
    matches!(v.as_deref(), Some("none" | "transparent"))
}

/// Contour écrit invisible : `none`, d'épaisseur 0 ou d'opacité 0 (absent : non, voir D9).
fn unseen_stroke(s: &Style) -> bool {
    let flat = s.stroke_width.as_deref().and_then(length) == Some(0.0);
    off(&s.stroke) || flat || stroke_alpha(s) == 0.0
}

/// OS5 (R5-3) : opacité d'un objet lu, en pourcentage. RoomBoard n'en a qu'une par objet : celle du remplissage s'il y en
/// a un, sinon celle du contour ; `true` : le contour en avait une autre, visible (couleur différente).
fn opacity_of(s: &Style, it: &Item) -> (u8, bool) {
    let fill = match it {
        Item::Shape { fill, .. } | Item::Polygon { fill, .. } => *fill,
        Item::Image { .. } => return (percent(s.opacity.unwrap_or(1.0)), false),
        _ => None,
    };
    let (inner, edge) = (fill_alpha(s), stroke_alpha(s));
    let whole = s.opacity.unwrap_or(1.0);
    match (fill, painted_stroke(s)) {
        (None, Some(_)) => (percent(whole * edge), false),
        (Some(f), Some(c)) => (
            percent(whole * inner),
            c != f && percent(inner) != percent(edge),
        ),
        (_, None) if inner > 0.0 => (percent(whole * inner), false),
        (_, None) => (percent(whole), false), // contour de D9, seul
    }
}

/// 1 à 100 : une opacité lue nulle ne passe pas ici (rien n'est peint).
fn percent(a: f32) -> u8 {
    (a * 100.0).round().clamp(1.0, 100.0) as u8
}

/// `it` d'opacité `o` ; un groupe (sous-chemins d'un `path`) la donne à chacun de ses objets.
fn faded(it: Item, o: u8) -> Item {
    match it {
        _ if o >= 100 => it,
        Item::Group(items) => Item::Group(items.into_iter().map(|i| faded(i, o)).collect()),
        it => Item::Faded(o, Box::new(it)),
    }
}

fn rot(deg: f32) -> Mat {
    let (s, c) = deg.to_radians().sin_cos();
    [c, s, -s, c, 0.0, 0.0]
}

/// Attribut `transform` : `matrix`, `translate`, `scale`, `rotate` (avec centre), `skewX`, `skewY`, de gauche à droite.
fn parse_transform(s: &str) -> Option<Mat> {
    let mut m = IDENTITY;
    let mut rest = s.trim();
    while !rest.is_empty() {
        let open = rest.find('(')?;
        let close = rest.find(')')?;
        if close < open {
            return None;
        }
        let name = rest[..open].trim();
        let args = numbers(&rest[open + 1..close])?;
        let t: Mat = match (name, args.as_slice()) {
            ("matrix", [a, b, c, d, e, g]) => [*a, *b, *c, *d, *e, *g],
            ("translate", [x]) => [1.0, 0.0, 0.0, 1.0, *x, 0.0],
            ("translate", [x, y]) => [1.0, 0.0, 0.0, 1.0, *x, *y],
            ("scale", [k]) => [*k, 0.0, 0.0, *k, 0.0, 0.0],
            ("scale", [x, y]) => [*x, 0.0, 0.0, *y, 0.0, 0.0],
            ("rotate", [a]) => rot(*a),
            ("rotate", [a, cx, cy]) => compose(
                &compose(&[1.0, 0.0, 0.0, 1.0, *cx, *cy], &rot(*a)),
                &[1.0, 0.0, 0.0, 1.0, -cx, -cy],
            ),
            ("skewX", [a]) => [1.0, 0.0, a.to_radians().tan(), 1.0, 0.0, 0.0],
            ("skewY", [a]) => [1.0, a.to_radians().tan(), 0.0, 1.0, 0.0, 0.0],
            _ => return None,
        };
        m = compose(&m, &t);
        rest = rest[close + 1..].trim_start_matches(|c: char| c == ',' || c.is_whitespace());
    }
    m.iter().all(|v| v.is_finite()).then_some(m)
}

fn transform_of(n: &Node) -> Option<Mat> {
    match n.attr("transform") {
        None => Some(IDENTITY),
        Some(t) => parse_transform(t),
    }
}

/// Image de l'archive : chemin relatif sans schéma (`http:`, `data:`, `file:`, `C:`), ni `/`, ni `..`, ni ancre.
fn is_local(href: &str) -> bool {
    let h = href.trim();
    if h.is_empty() || h.starts_with('/') || h.starts_with('\\') || h.starts_with('#') {
        return false;
    }
    if let Some(i) = h.find(':') {
        let scheme = &h[..i];
        if scheme
            .chars()
            .next()
            .is_some_and(|c| c.is_ascii_alphabetic())
            && scheme
                .chars()
                .all(|c| c.is_ascii_alphanumeric() || "+.-".contains(c))
        {
            return false;
        }
    }
    !h.replace('\\', "/").split('/').any(|s| s == "..")
}

fn ext_of(href: &str) -> String {
    href.rsplit(['/', '\\'])
        .next()
        .and_then(|b| b.rsplit_once('.'))
        .map(|(_, e)| e.to_ascii_lowercase())
        .unwrap_or_default()
}

fn normalize_href(href: &str) -> String {
    href.trim()
        .replace('\\', "/")
        .trim_start_matches("./")
        .to_string()
}

fn is_flash(n: &Node) -> bool {
    ext_of(n.attr("href").unwrap_or("")) == "swf"
        || n.attr("type").is_some_and(|t| t.contains("flash"))
}

/// Texte du premier descendant `name` (HTML de Qt dans `itemTextContent`, déjà désenveloppé du XML).
fn inner_text(n: &Node, name: &str) -> Option<String> {
    for k in n.nodes() {
        if k.name == name {
            return Some(
                k.children
                    .iter()
                    .filter_map(|c| match c {
                        Child::Text(t) => Some(t.as_str()),
                        Child::Node(_) => None,
                    })
                    .collect(),
            );
        }
        if let Some(t) = inner_text(k, name) {
            return Some(t);
        }
    }
    None
}

/// Mise en forme d'un segment ; `size`, `color` : seulement ceux d'un `tspan` (ceux de l'élément sont l'élément).
#[derive(Debug, Clone, Default, PartialEq)]
struct Look {
    bold: bool,
    italic: bool,
    underline: bool,
    size: Option<f32>,
    color: Option<Rgb>,
    font: Option<String>,
}

fn own_look(base: &Look, n: &Node) -> Look {
    let s = Style::default().inherit(n);
    let mut l = base.clone();
    if let Some(w) = &s.font_weight {
        l.bold = is_bold(w);
    }
    if let Some(v) = &s.font_style {
        l.italic = v == "italic" || v == "oblique";
    }
    if let Some(v) = &s.text_decoration {
        l.underline = v.contains("underline");
    }
    if let Some(v) = s.font_size.as_deref().and_then(font_px) {
        l.size = Some(v);
    }
    if let Some(v) = s.fill.as_deref().and_then(color_of) {
        l.color = Some(v);
    }
    if let Some(v) = &s.font_family {
        l.font = Some(family(v));
    }
    l
}

/// `line_y` (SMART, OG93) : `y` de la dernière ligne vue ; un `tspan` d'un autre `y` ouvre une ligne (SMART place
/// chaque ligne par son `y`, sans `tbreak`).
fn collect(
    n: &Node,
    look: usize,
    looks: &mut Vec<Look>,
    out: &mut Vec<(char, usize)>,
    mut line_y: Option<&mut Option<f32>>,
) {
    for c in &n.children {
        match c {
            Child::Text(t) => out.extend(t.chars().map(|ch| (ch, look))),
            Child::Node(k) => match k.name.as_str() {
                "tspan" => {
                    let l = own_look(&looks[look], k);
                    looks.push(l);
                    let idx = looks.len() - 1;
                    // Le saut prend la mise en forme de la ligne qu'il ouvre : il ne coupe pas le segment.
                    if let (Some(last), Some(y)) =
                        (line_y.as_deref_mut(), k.attr("y").and_then(length))
                    {
                        if last.is_some_and(|l| l != y) {
                            out.push((LINE, idx));
                        }
                        *last = Some(y);
                    }
                    collect(k, idx, looks, out, line_y.as_deref_mut());
                }
                "tbreak" => out.push((LINE, look)),
                "a" => collect(k, look, looks, out, line_y.as_deref_mut()),
                _ => {}
            },
        }
    }
}

/// OI9 : `fill="url(#id)"` → `id`.
fn pattern_ref(s: &Style) -> Option<&str> {
    let v = s
        .fill
        .as_deref()?
        .trim()
        .strip_prefix("url(")?
        .strip_suffix(')')?;
    v.trim().trim_matches(['"', '\'']).strip_prefix('#')
}

/// OI79 : couleur moyenne d'une hachure SMART (`pattern` vide : `st_hbstyle`, `st_hbfgcolor` pour l'encre,
/// `st_hbbkcolor` pour le fond). Les styles suivent `HatchStyle` de GDI+ : 6 à 17 sont des trames de 5 à 90 % d'encre
/// (17, fond noir à pois d'`ia-113`, confirmé par sa vignette) ; les autres sont des traits ou des grilles, comptés à 25 %.
fn hatch_color(p: &Node) -> Option<Rgb> {
    let style: u32 = p.attr("st_hbstyle")?.trim().parse().ok()?;
    let ink = color_of(p.attr("st_hbfgcolor")?)?;
    let paper = color_of(p.attr("st_hbbkcolor")?)?;
    // Styles 6 à 17 : 5 à 90 % d'encre ; autres : 25 %.
    const COVER: [f32; 12] = [
        0.05, 0.10, 0.20, 0.25, 0.30, 0.40, 0.50, 0.60, 0.70, 0.75, 0.80, 0.90,
    ];
    let cover = style
        .checked_sub(6)
        .and_then(|i| COVER.get(i as usize))
        .copied()
        .unwrap_or(0.25);
    let mix =
        |i: usize| (f32::from(ink[i]) * cover + f32::from(paper[i]) * (1.0 - cover)).round() as u8;
    Some([mix(0), mix(1), mix(2)])
}

/// OI9 : motifs d'une page SMART, par `id` ; OI63 : dégradés (`linearGradient`, `radialGradient`) aussi, à part.
fn patterns_of<'a>(
    n: &'a Node,
    out: &mut HashMap<&'a str, &'a Node>,
    gradients: &mut HashMap<&'a str, &'a Node>,
) {
    for k in n.nodes() {
        let map = match k.name.as_str() {
            "pattern" => &mut *out,
            "linearGradient" | "radialGradient" => &mut *gradients,
            _ => {
                patterns_of(k, out, gradients);
                continue;
            }
        };
        if let Some(id) = k.attr("id") {
            map.entry(id).or_insert(k);
        }
    }
}

/// OI63 : épaisseur du contour d'une forme à dégradé sans trait (`GRADIENT_HAIRLINE` de `pdf-board-shapes.ts`).
const GRADIENT_HAIRLINE: f32 = 0.05;

/// OI63 : dégradé SVG d'une forme `(x, y, w, h)` placée par `m` → `Gradient` du flux (repère du tableau). Unités de la
/// boîte (défaut) ou de l'espace de la forme (`userSpaceOnUse`, sans `%`), `gradientTransform` lu ; 2 à 32 arrêts,
/// offsets ramenés dans [0, 1] et croissants. Autre forme : `None` (avis).
fn gradient_of(n: &Node, m: &Mat, (x, y, w, h): (f32, f32, f32, f32)) -> Option<Gradient> {
    let user = n.attr("gradientUnits").map(str::trim) == Some("userSpaceOnUse");
    // En `userSpaceOnUse`, un défaut non nul est un pourcentage de la vue : refusé comme un `%` écrit.
    let num = |k: &str, default: f32| -> Option<f32> {
        let Some(v) = n.attr(k) else {
            return (!user || default == 0.0).then_some(default);
        };
        match v.trim().strip_suffix('%') {
            Some(_) if user => None,
            Some(pc) => pc.trim().parse::<f32>().ok().map(|p| p / 100.0),
            None => length(v),
        }
        .filter(|v| v.is_finite())
    };
    let radial = n.name == "radialGradient";
    let geo = if radial {
        let (cx, cy, r) = (num("cx", 0.5)?, num("cy", 0.5)?, num("r", 0.5)?);
        let fx = n.attr("fx").map_or(Some(cx), |_| num("fx", 0.0))?;
        let fy = n.attr("fy").map_or(Some(cy), |_| num("fy", 0.0))?;
        [fx, fy, 0.0, cx, cy, r]
    } else {
        [
            num("x1", 0.0)?,
            num("y1", 0.0)?,
            0.0,
            num("x2", 1.0)?,
            num("y2", 0.0)?,
            0.0,
        ]
    };
    if radial && geo[5] <= 0.0 {
        return None;
    }
    let space = if user {
        *m
    } else {
        compose(m, &[w, 0.0, 0.0, h, x, y])
    };
    let local = match n.attr("gradientTransform") {
        None => IDENTITY,
        Some(t) => parse_transform(t)?,
    };
    let mut stops = Vec::new();
    let mut last = 0.0_f32;
    for k in n.nodes().filter(|k| k.name == "stop") {
        let offset = match k.attr("offset").map(str::trim) {
            None => 0.0,
            Some(v) => match v.strip_suffix('%') {
                Some(pc) => pc.trim().parse::<f32>().ok()? / 100.0,
                None => v.parse::<f32>().ok()?,
            },
        };
        if !offset.is_finite() {
            return None;
        }
        last = offset.clamp(last, 1.0);
        stops.push((last, stop_color(k)?));
    }
    (2..=32).contains(&stops.len()).then(|| Gradient {
        radial,
        m: compose(&space, &local),
        geo,
        stops,
    })
}

/// Couleur d'un arrêt de dégradé : `stop-color` absent : noir (défaut SVG) ; illisible : `None`.
fn stop_color(k: &Node) -> Option<Rgb> {
    Style::default()
        .inherit(k)
        .stop_color
        .as_deref()
        .map_or(Some(BLACK), color_of)
}

/// OI74 : couleur du premier arrêt d'un dégradé (repli d'un dégradé illisible).
fn first_stop(n: &Node) -> Option<Rgb> {
    stop_color(n.nodes().find(|k| k.name == "stop")?)
}

/// OI74 : boîte `(x, y, w, h)` de points ; aucun point : `None`.
fn bounds<'p>(pts: impl Iterator<Item = &'p [f32; 2]> + Clone) -> Option<(f32, f32, f32, f32)> {
    pts.clone().next()?;
    let (x0, x1) = minmax(pts.clone().map(|p| p[0]));
    let (y0, y1) = minmax(pts.map(|p| p[1]));
    Some((x0, y0, x1 - x0, y1 - y0))
}

/// `outline` ; OI63 : dégradé sans contour écrit : trait très fin de la première couleur (`GRADIENT_HAIRLINE` de
/// l'import PDF).
fn gradient_outline(s: &Style, fill: Option<Rgb>, gradient: Option<&Gradient>) -> (Rgb, f32) {
    let (color, width) = outline(s, fill);
    if gradient.is_some() && fill == Some(color) && s.stroke.as_deref().is_none_or(|v| v == "none")
    {
        (color, GRADIENT_HAIRLINE)
    } else {
        (color, width)
    }
}

/// SMART : `width` et `height` à `100%` (fond de page, couleur ou image).
fn full_page(n: &Node) -> bool {
    let full = |k: &str| n.attr(k).map(str::trim) == Some("100%");
    full("width") && full("height")
}

/// Justifications des paragraphes SMART (`tspan justification`), dans l'ordre du texte.
fn justifications<'a>(n: &'a Node, out: &mut Vec<&'a str>) {
    for k in n.nodes() {
        if let Some(j) = k.attr("justification") {
            out.push(j);
        }
        justifications(k, out);
    }
}

/// Blancs XML réduits à une espace ; aucune espace en tête, en fin, ni autour d'un saut de ligne (sans `xml:space`).
fn squeeze(chars: Vec<(char, usize)>) -> Vec<(char, usize)> {
    let mut out: Vec<(char, usize)> = Vec::with_capacity(chars.len());
    for (ch, k) in chars {
        if ch == LINE {
            while matches!(out.last(), Some((' ', _))) {
                out.pop();
            }
            out.push((LINE, k));
            continue;
        }
        if ch.is_whitespace() {
            if !matches!(out.last(), None | Some((' ', _)) | Some((LINE, _))) {
                out.push((' ', k));
            }
            continue;
        }
        out.push((ch, k));
    }
    while matches!(out.last(), Some((' ', _))) {
        out.pop();
    }
    out
}

fn spans_of(chars: Vec<(char, usize)>, looks: &[Look], preserve: bool) -> Vec<Span> {
    let chars = if preserve { chars } else { squeeze(chars) };
    let mut spans: Vec<Span> = Vec::new();
    let mut last: Option<usize> = None;
    for (ch, k) in chars {
        let ch = if ch == LINE { '\n' } else { ch };
        let same = last.is_some_and(|l| looks[l] == looks[k]);
        match spans.last_mut() {
            Some(s) if same => s.text.push(ch),
            _ => {
                let l = &looks[k];
                spans.push(Span {
                    text: ch.to_string(),
                    bold: l.bold,
                    italic: l.italic,
                    underline: l.underline,
                    size: l.size,
                    color: l.color,
                    font: l.font.clone(),
                });
            }
        }
        last = Some(k);
    }
    spans
}

/// Boîte d'un texte sans largeur ni hauteur : 0,6 × taille par caractère de la plus longue ligne, 1,2 × taille par ligne.
fn estimate(spans: &[Span], size: f32) -> (f32, f32) {
    let text: String = spans.iter().map(|s| s.text.as_str()).collect();
    let lines: Vec<&str> = text.split('\n').collect();
    let longest = lines.iter().map(|l| l.chars().count()).max().unwrap_or(0) as f32;
    (
        (longest * size * 0.6).max(size),
        lines.len() as f32 * size * 1.2,
    )
}

/// Trait à pression d'OpenBoard (HU1-1) : un `g` de quadrilatères ; ligne médiane, pression = largeur locale / maximale.
fn pressure_stroke(n: &Node, c: &Ctx) -> Option<(Item, f32)> {
    let polys: Vec<&Node> = n.nodes().collect();
    if polys.is_empty() || polys.iter().any(|p| p.name != "polygon" || p.bad) {
        return None;
    }
    let mut quads: Vec<Vec<f32>> = Vec::with_capacity(polys.len());
    for p in &polys {
        let v = numbers(p.attr("points")?)?;
        if v.len() != 8 {
            return None;
        }
        quads.push(v);
    }
    let color = polys[0]
        .attr("fill")
        .or(c.style.fill.as_deref())
        .and_then(color_of)
        .unwrap_or(BLACK);
    let mut pts: Vec<(f32, f32, f32)> = Vec::with_capacity(quads.len() + 1);
    for (i, q) in quads.iter().enumerate() {
        if i == 0 {
            pts.push((
                (q[0] + q[6]) / 2.0,
                (q[1] + q[7]) / 2.0,
                (q[0] - q[6]).hypot(q[1] - q[7]),
            ));
        }
        pts.push((
            (q[2] + q[4]) / 2.0,
            (q[3] + q[5]) / 2.0,
            (q[2] - q[4]).hypot(q[3] - q[5]),
        ));
    }
    let max = pts.iter().fold(0.0f32, |a, p| a.max(p.2));
    if max <= 0.0 || !max.is_finite() {
        return None;
    }
    // OS5 (R5-3) : surligneur : OpenBoard écrit `fill-opacity` sur chaque polygone.
    let style = c.style.inherit(polys[0]);
    let stroke = Item::Stroke {
        m: c.m,
        color,
        width: max,
        points: pts.iter().map(|&(x, y, w)| [x, y, w / max]).collect(),
    };
    Some((stroke, page_alpha(&style)))
}

/// Éléments connus qui ne dessinent rien : `Some(Some(sorte))` à dire, `Some(None)` muets ; `None` : type inconnu.
fn ignored(n: &Node, dialect: Dialect) -> Option<Option<Sort>> {
    Some(match n.name.as_str() {
        "flash" if dialect == Dialect::Notebook => Some(Sort::Flash),
        "video" => Some(if is_flash(n) {
            Sort::Flash
        } else {
            Sort::Video
        }),
        "audio" => Some(Sort::Audio),
        // vocabulaire : identifiant technique ou directive de sécurité, jamais montré
        "script" => Some(Sort::Script),
        "ruler" => Some(Sort::Ruler),
        "compass" => Some(Sort::Compass),
        "curtain" => Some(Sort::Curtain),
        "axes" => Some(Sort::Axes),
        // vocabulaire : nom de balise du fichier lu, jamais montré
        "object" | "embed" | "widget" | "w3cWidget" | "appleWidget" => Some(if is_flash(n) {
            Sort::Flash
        } else {
            Sort::Widget
        }),
        "metadata" | "meta" => Some(Sort::Metadata),
        "title" | "desc" | "defs" | "style" | "tbreak" | "tspan" | "page" | "pageset" => None,
        _ => return None,
    })
}

fn minmax(v: impl Iterator<Item = f32>) -> (f32, f32) {
    v.fold((f32::MAX, f32::MIN), |(lo, hi), x| (lo.min(x), hi.max(x)))
}

/// Feuilles d'un objet : un `path` rend un `Item::Group` d'un trait par sous-chemin, chacun compte pour `MAX_OBJECTS` (U26).
fn leaves(item: &Item) -> usize {
    match item {
        Item::Group(items) => items.iter().map(leaves).sum(),
        _ => 1,
    }
}

/// Contour sans le point de fermeture que `flush` (`Z`) ajoute (D4).
fn open_ring(pts: &[[f32; 2]]) -> &[[f32; 2]] {
    match pts {
        [first, .., last] if first == last => &pts[..pts.len() - 1],
        _ => pts,
    }
}

/// Trois sommets distincts au moins (arrêt au troisième : linéaire).
fn three_distinct(ring: &[[f32; 2]]) -> bool {
    let mut seen: Vec<[f32; 2]> = Vec::with_capacity(3);
    for p in ring {
        if !seen.contains(p) {
            seen.push(*p);
            if seen.len() == 3 {
                return true;
            }
        }
    }
    false
}

/// Aire signée (formule du lacet), en f64 ; le dernier sommet rejoint le premier.
fn area(ring: &[[f32; 2]]) -> f64 {
    let n = ring.len();
    (0..n)
        .map(|i| {
            let (a, b) = (ring[i], ring[(i + 1) % n]);
            f64::from(a[0]) * f64::from(b[1]) - f64::from(b[0]) * f64::from(a[1])
        })
        .sum::<f64>()
        / 2.0
}

/// Rectangle d'axes (`rect_of`) en `Item::Shape` de genre `Rect`, ou `None` si `pts` n'en est pas un.
fn axis_rect(
    pts: &[[f32; 2]],
    m: Mat,
    (color, width): (Rgb, f32),
    fill: Option<Rgb>,
    gradient: Option<&Gradient>,
) -> Option<Item> {
    rect_of(pts).map(|[x0, y0, x1, y1]| Item::Shape {
        kind: ShapeKind::Rect,
        m,
        x0,
        y0,
        x1,
        y1,
        color,
        width,
        fill,
        gradient: gradient.cloned(),
    })
}

/// D9 : contour fermé rempli. Rectangle d'axes (`rect_of`) : même objet qu'un `<rect>` de même style ; contour
/// dégénéré (moins de 3 sommets distincts, |aire| ≤ 1e-3) : `None`, il reste un trait ; sinon polygone rempli.
fn filled(
    pts: &[[f32; 2]],
    m: Mat,
    (color, width): (Rgb, f32),
    fill: Rgb,
    gradient: Option<&Gradient>,
) -> Option<Item> {
    if let Some(rect) = axis_rect(pts, m, (color, width), Some(fill), gradient) {
        return Some(rect);
    }
    let ring = open_ring(pts);
    if !three_distinct(ring) || area(ring).abs() <= 1e-3 {
        return None;
    }
    Some(Item::Polygon {
        m,
        color,
        width,
        fill: Some(fill),
        points: ring.to_vec(),
        gradient: gradient.cloned(),
    })
}

struct State<'a> {
    frame: &'a Frame,
    dialect: Dialect,
    refs: &'a Refs,
    notes: &'a mut Notes,
    objects: usize,
    /// OG93 : fond image de la page en cours (`.notebook`).
    backdrop: Option<String>,
    /// OH13 (#13) : rideau de la page en cours.
    curtain: Option<[Option<f32>; 4]>,
    /// OI9 : motifs (`pattern id`) de la page en cours (`.notebook`), le premier d'un `id` gagne ; un motif lu est
    /// retiré : lu une fois par page au plus (coût linéaire, même cité par mille `rect`).
    patterns: HashMap<&'a str, &'a Node>,
    /// OI9 : lecture d'un motif en cours (un motif cité depuis un motif n'est pas lu : avis ; une hachure, OI79, si).
    in_pattern: bool,
    /// OI63 : dégradés de la page en cours (`.notebook`), par `id`, le premier gagne.
    gradients: HashMap<&'a str, &'a Node>,
}

impl<'a> State<'a> {
    fn count(&mut self) -> Result<(), BoardError> {
        self.objects += 1;
        if self.objects > MAX_OBJECTS {
            Err(BoardError::TooBig)
        } else {
            Ok(())
        }
    }

    fn flags(&mut self, id: &str, no: u32) {
        for (key, sort) in [
            ("locked", Sort::Locked),
            ("revealer", Sort::Revealer),
            ("container", Sort::Container),
            ("replicate", Sort::Replicate),
        ] {
            if self.refs.flag(id, key) {
                self.notes.add(no, sort);
            }
        }
    }

    /// Rectangle qui couvre la page (tolérance 2 unités de page), dans les coordonnées RoomBoard.
    fn covers(&self, m: &Mat, x: f32, y: f32, w: f32, h: f32) -> bool {
        let pts = [
            apply(m, x, y),
            apply(m, x + w, y),
            apply(m, x, y + h),
            apply(m, x + w, y + h),
        ];
        let (x0, x1) = minmax(pts.iter().map(|p| p.0));
        let (y0, y1) = minmax(pts.iter().map(|p| p.1));
        let page_h = self.frame.h * PAGE_WIDTH / self.frame.w;
        x0 <= 2.0 && y0 <= 2.0 && x1 >= PAGE_WIDTH - 2.0 && y1 >= page_h - 2.0
    }

    /// OH13 (#13) : `ub:curtain` d'OpenBoard (`x`, `y` = centre, `width`, `height`, matrice de scène) → bords du
    /// rideau ; un bord à 2 unités au plus du bord de page devient « bord de l'écran ». Second rideau, rideau tourné
    /// ou illisible : avis « rideau non lu ».
    fn curtain_of(&mut self, n: &Node, c: &Ctx) {
        let dims = (|| {
            Some((
                length_attr(n, "x", 0.0).ok()?,
                length_attr(n, "y", 0.0).ok()?,
                length_attr(n, "width", 0.0).ok()?,
                length_attr(n, "height", 0.0).ok()?,
            ))
        })();
        let turned = c.m[1].abs() > 1e-6 || c.m[2].abs() > 1e-6;
        let Some((cx, cy, w, h)) = dims.filter(|d| d.2 > 0.0 && d.3 > 0.0) else {
            self.notes.add(c.no, Sort::Curtain);
            return;
        };
        if turned || self.curtain.is_some() {
            self.notes.add(c.no, Sort::Curtain);
            return;
        }
        let (ax, ay) = apply(&c.m, cx - w / 2.0, cy - h / 2.0);
        let (bx, by) = apply(&c.m, cx + w / 2.0, cy + h / 2.0);
        let (x0, x1, y0, y1) = (ax.min(bx), ax.max(bx), ay.min(by), ay.max(by));
        let page_h = self.frame.h * PAGE_WIDTH / self.frame.w;
        let low = |v: f32| if v <= 2.0 { None } else { Some(v) };
        let high = |v: f32, lim: f32| if v >= lim - 2.0 { None } else { Some(v) };
        let edges = [low(y0), high(y1, page_h), low(x0), high(x1, PAGE_WIDTH)];
        // R5-5 : la matrice de scène peut faire déborder un bord fini.
        if edges.iter().flatten().any(|v| !v.is_finite()) {
            self.notes.add(c.no, Sort::Curtain);
            return;
        }
        self.curtain = Some(edges);
    }

    fn page(&mut self, node: &'a Node, base: &Style, no: u32) -> Result<Page, BoardError> {
        let ctx = Ctx {
            m: self.frame.base(),
            style: base.inherit(node),
            no,
            top: true,
            under: false,
        };
        let mut out: Out = Vec::new();
        let mut background = None;
        self.backdrop = None;
        self.curtain = None;
        self.patterns.clear();
        self.gradients.clear();
        if self.dialect == Dialect::Notebook {
            patterns_of(node, &mut self.patterns, &mut self.gradients);
        }
        self.children(node, &ctx, &mut out, &mut background)?;
        for ids in &self.refs.groups {
            group_top(&mut out, ids);
        }
        Ok(Page {
            curtain: self.curtain.take(),
            spotlight: None,
            background,
            backdrop: self.backdrop.take(),
            grid: None,
            portrait: self.frame.portrait(self.dialect),
            four_three: self.frame.four_three(self.dialect),
            items: out.into_iter().map(|(_, i)| i).collect(),
        })
    }

    fn children(
        &mut self,
        n: &Node,
        c: &Ctx,
        out: &mut Out,
        bg: &mut Option<Rgb>,
    ) -> Result<(), BoardError> {
        for k in n.nodes() {
            self.element(k, c, out, bg)?;
        }
        Ok(())
    }

    fn element(
        &mut self,
        n: &Node,
        c: &Ctx,
        out: &mut Out,
        bg: &mut Option<Rgb>,
    ) -> Result<(), BoardError> {
        if n.bad {
            self.notes.add(c.no, Sort::Unreadable);
            return Ok(());
        }
        let Some(local) = transform_of(n) else {
            self.notes.add(c.no, Sort::Unreadable);
            return Ok(());
        };
        let mut style = c.style.inherit(n);
        if self.dialect == Dialect::Notebook {
            justify(&mut style, n);
        }
        let mut ctx = Ctx {
            m: compose(&c.m, &local),
            style,
            no: c.no,
            top: c.top,
            under: c.under,
        };
        let id = n.attr("id").map(str::to_string);
        if let Some(i) = &id {
            self.flags(i, c.no);
        }
        let filled = matches!(
            n.name.as_str(),
            "rect" | "circle" | "ellipse" | "polygon" | "path"
        );
        // OI79, OS5 (R5-1) : hachure : la forme pleine de sa couleur moyenne, avec un avis seulement si elle a rempli une
        // forme ou le fond (ni `fill-opacity` nul, ni forme illisible, ni fond déjà posé).
        let hatch = pattern_ref(&ctx.style)
            .filter(|_| filled && self.dialect == Dialect::Notebook)
            .and_then(|id| self.patterns.get(id))
            .and_then(|p| hatch_color(p));
        if let Some([r, g, b]) = hatch {
            ctx.style.fill = Some(format!("#{r:02x}{g:02x}{b:02x}"));
        }
        let had_bg = bg.is_some();
        let got: Got = match n.name.as_str() {
            _ if filled && invisible(&ctx.style) => Ok(None),
            // OS14 : un trait n'a pas de surface : contour écrit invisible, rien à voir. Un `polyline` ne disparaît que si
            // son fond est lui aussi écrit invisible ; sinon il reste un trait (D9).
            "line" if unseen_stroke(&ctx.style) => Ok(None),
            "polyline" if invisible(&ctx.style) => Ok(None),
            "g" => return self.group(n, &ctx, id, out, bg),
            "a" => {
                let href = n.attr("href").unwrap_or("");
                self.notes.add(
                    c.no,
                    if AUDIO_EXTS.contains(&ext_of(href).as_str()) {
                        Sort::Audio
                    } else {
                        Sort::Link
                    },
                );
                return self.children(n, &ctx, out, bg);
            }
            "switch" => return self.children(n, &ctx, out, bg),
            "rect"
                if self.dialect == Dialect::Notebook
                    && pattern_ref(&ctx.style).is_some()
                    && self.gradient_ref(&ctx).is_none() =>
            {
                return self.pattern(&ctx, out, bg);
            }
            "rect" => {
                let first_child = out.is_empty();
                self.rect(n, &ctx, id.as_deref(), first_child, bg)
            }
            "circle" | "ellipse" => self.ellipse(n, &ctx),
            "line" => self.line(n, &ctx, id.as_deref()),
            "polyline" | "polygon" => self.poly(n, &ctx),
            "path" => self.path(n, &ctx),
            "text" | "textarea" => self.text(n, &ctx),
            "image" => self.image(n, &ctx, id.as_deref()),
            "foreignObject" => self.foreign(n, &ctx),
            "curtain" => {
                self.curtain_of(n, &ctx);
                Ok(None)
            }
            _ => {
                match ignored(n, self.dialect) {
                    Some(Some(sort)) => self.notes.add(c.no, sort),
                    Some(None) => {}
                    None => self.notes.add(c.no, Sort::UnknownObject),
                }
                Ok(None)
            }
        };
        if filled && (matches!(got, Ok(Some(_))) || (!had_bg && bg.is_some())) {
            if hatch.is_some() && fill_of(&ctx.style).is_some() {
                self.notes.add(c.no, Sort::Hatch);
            } else if unread_fill(&ctx.style) && self.gradient_ref(&ctx).is_none() {
                self.notes.add(c.no, Sort::Fill);
            }
        }
        match got {
            Ok(Some(item)) if !finite(&item) => self.notes.add(c.no, Sort::Unreadable),
            Ok(Some(item)) => {
                let item = if filled || matches!(n.name.as_str(), "line" | "polyline" | "image") {
                    let (o, other) = opacity_of(&ctx.style, &item);
                    if other {
                        self.notes.add(c.no, Sort::Opacity);
                    }
                    faded(item, o)
                } else {
                    if faded_text(n, &ctx.style) {
                        self.notes.add(c.no, Sort::Opacity); // texte : gardé opaque, lisible
                    }
                    item
                };
                if self.dialect == Dialect::Iwb
                    && !matches!(n.name.as_str(), "rect" | "image")
                    && id
                        .as_deref()
                        .is_some_and(|i| self.refs.flag(i, "background"))
                {
                    self.notes.add(c.no, Sort::BackgroundObject);
                }
                self.objects += leaves(&item).saturating_sub(1);
                self.count()?;
                out.push((id, item));
            }
            Ok(None) => {}
            Err(Bad) => self.notes.add(c.no, Sort::Unreadable),
        }
        Ok(())
    }

    fn group(
        &mut self,
        n: &Node,
        c: &Ctx,
        id: Option<String>,
        out: &mut Out,
        bg: &mut Option<Rgb>,
    ) -> Result<(), BoardError> {
        if self.dialect == Dialect::Ubz {
            if let Some((stroke, alpha)) = pressure_stroke(n, c) {
                if alpha == 0.0 {
                    return Ok(());
                }
                let stroke = faded(stroke, percent(alpha));
                if !finite(&stroke) {
                    self.notes.add(c.no, Sort::Unreadable);
                    return Ok(());
                }
                self.count()?;
                out.push((id, stroke));
                return Ok(());
            }
        }
        // OG93 : calques d'une page SMART (`g class="foreground"`, `"background"`) : leurs enfants sont des objets de
        // la page, pas un groupe ; `g class="group"` (groupe fait dans SMART) reste un groupe.
        let layer = n.attr("class").map(str::trim);
        if self.dialect == Dialect::Notebook
            && c.top
            && matches!(layer, Some("foreground" | "background"))
        {
            // Un `rect` couvrant n'est le fond qu'en tête de page ou du calque de fond : en tête du premier plan, c'est
            // un objet (comme avant OG93, où le calque était un groupe).
            let under = layer == Some("background");
            let layer_ctx = Ctx {
                under,
                top: under,
                ..c.clone()
            };
            return self.children(n, &layer_ctx, out, bg);
        }
        let inner_ctx = Ctx {
            top: false,
            ..c.clone()
        };
        let mut inner: Out = Vec::new();
        self.children(n, &inner_ctx, &mut inner, bg)?;
        if !inner.is_empty()
            && self.dialect == Dialect::Iwb
            && id
                .as_deref()
                .is_some_and(|i| self.refs.flag(i, "background"))
        {
            self.notes.add(c.no, Sort::BackgroundObject);
        }
        match inner.len() {
            0 => {}
            1 => {
                if let Some((_, item)) = inner.pop() {
                    out.push((id, item));
                }
            }
            _ => out.push((id, Item::Group(inner.into_iter().map(|(_, i)| i).collect()))),
        }
        Ok(())
    }

    /// OI9 : fond réel d'une page SMART : `rect` rempli par `url(#motif)`. Le contenu du motif se lit comme le calque
    /// de fond, dans le repère du `rect` (`patternUnits="userSpaceOnUse"`) : une image qui couvre la page devient le
    /// fond image, le reste des objets à leur place. Motif absent, vide, déjà lu ou cité depuis un motif : avis, fond vide.
    /// La hachure (OI79) ne passe pas ici : l'aiguillage du `rect` la rend par sa couleur moyenne.
    fn pattern(&mut self, c: &Ctx, out: &mut Out, bg: &mut Option<Rgb>) -> Result<(), BoardError> {
        // Cité depuis un motif : avis, sans retirer le motif cité (le fond qui le cite ensuite le garde).
        let found = pattern_ref(&c.style)
            .filter(|_| !self.in_pattern)
            .and_then(|id| self.patterns.remove(id));
        let Some(p) = found else {
            self.notes.add(c.no, Sort::Pattern);
            return Ok(());
        };
        let mut style = c.style.clone();
        style.fill = None;
        let ctx = Ctx {
            style,
            top: true,
            under: true,
            ..c.clone()
        };
        let seen = |st: &Self, out: &Out, bg: &Option<Rgb>| {
            let warned = st.notes.counts.get(&(c.no, Sort::Pattern)).copied();
            (out.len(), st.backdrop.is_some(), bg.is_some(), warned)
        };
        let before = seen(self, out, bg);
        self.in_pattern = true;
        let read = self.children(p, &ctx, out, bg);
        self.in_pattern = false;
        read?;
        // Rien lu et aucun avis donné en dedans (motif qui se cite) : un seul avis.
        if before == seen(self, out, bg) {
            self.notes.add(c.no, Sort::Pattern);
        }
        Ok(())
    }

    fn rect(
        &mut self,
        n: &Node,
        c: &Ctx,
        id: Option<&str>,
        first_child: bool,
        bg: &mut Option<Rgb>,
    ) -> Got {
        let shader = self.painted_gradient(c);
        let full = full_page(n);
        if self.dialect == Dialect::Notebook && full && shader.is_none() {
            if bg.is_none() {
                *bg = fill_of(&c.style).map(|f| over_white(f, page_alpha(&c.style)));
                if bg.is_none() && unread_fill(&c.style) {
                    self.notes.add(c.no, Sort::Fill);
                }
            }
            return Ok(None);
        }
        // OI63 : `rect` pleine page à dégradé : la page SMART (`frame`) en forme.
        let (x, y, w, h) = if shader.is_some() && full {
            (self.frame.x, self.frame.y, self.frame.w, self.frame.h)
        } else {
            (
                length_attr(n, "x", 0.0)?,
                length_attr(n, "y", 0.0)?,
                length_attr(n, "width", 0.0)?,
                length_attr(n, "height", 0.0)?,
            )
        };
        if w < 0.0 || h < 0.0 {
            return Err(Bad);
        }
        let gradient = match shader.map(|g| gradient_of(g, &c.m, (x, y, w, h))) {
            None => None,
            Some(Some(g)) => Some(g),
            Some(None) => {
                self.notes.add(c.no, Sort::Pattern);
                return Ok(None);
            }
        };
        let fill = match &gradient {
            Some(g) => g.stops.first().map(|s| s.1),
            None => fill_of(&c.style),
        };
        let wants_bg = gradient.is_none()
            && match self.dialect {
                Dialect::Iwb => id.is_some_and(|i| self.refs.flag(i, "background")),
                Dialect::Ubz | Dialect::Notebook => {
                    c.top && first_child && bg.is_none() && fill.is_some()
                }
            };
        if wants_bg {
            if let Some(color) = fill.filter(|_| self.covers(&c.m, x, y, w, h)) {
                *bg = Some(over_white(color, page_alpha(&c.style)));
                return Ok(None);
            }
            if self.dialect == Dialect::Iwb {
                self.notes.add(c.no, Sort::BackgroundObject);
            }
        }
        // D11 : coins arrondis lus ; le rayon est celui du cœur, pas celui du fichier (H1-1).
        let kind = if n.attr("rx").and_then(length).unwrap_or(0.0) > 0.0
            || n.attr("ry").and_then(length).unwrap_or(0.0) > 0.0
        {
            ShapeKind::RoundRect
        } else {
            ShapeKind::Rect
        };
        let (color, width) = gradient_outline(&c.style, fill, gradient.as_ref());
        Ok(Some(Item::Shape {
            kind,
            m: c.m,
            x0: x,
            y0: y,
            x1: x + w,
            y1: y + h,
            color,
            width,
            fill,
            gradient,
        }))
    }

    /// OI63 : dégradé cité par `fill="url(#id)"` d'un `.notebook`.
    fn gradient_ref(&self, c: &Ctx) -> Option<&'a Node> {
        let id = pattern_ref(&c.style).filter(|_| self.dialect == Dialect::Notebook)?;
        self.gradients.get(id).copied()
    }

    /// OI79 : dégradé cité qui remplit vraiment (`fill-opacity` nul : rien à remplir, dégradé ou non). Pas dans
    /// `gradient_ref` : l'aiguillage du `rect` s'en sert pour séparer dégradé et motif.
    fn painted_gradient(&self, c: &Ctx) -> Option<&'a Node> {
        self.gradient_ref(c).filter(|_| fill_alpha(&c.style) > 0.0)
    }

    /// OI74 : remplissage d'une forme SMART de boîte `bbox` (calculée seulement s'il y a un dégradé) : dégradé cité et
    /// lu, sa première couleur en repli ; dégradé illisible : avis et couleur du premier arrêt (aucune s'il est illisible),
    /// jamais le noir de `fill_of` ; sinon `fill_of`. Le `rect` garde le repli d'OI63 (avis « fond à motif », rien posé) :
    /// son dégradé illisible est surtout un fond de page, qu'une couleur inventée masquerait.
    fn paint(
        &mut self,
        c: &Ctx,
        bbox: impl FnOnce() -> Option<(f32, f32, f32, f32)>,
    ) -> (Option<Rgb>, Option<Gradient>) {
        let Some(shader) = self.painted_gradient(c) else {
            return (fill_of(&c.style), None);
        };
        match bbox().and_then(|b| gradient_of(shader, &c.m, b)) {
            Some(g) => (g.stops.first().map(|s| s.1), Some(g)),
            None => {
                self.notes.add(c.no, Sort::Gradient);
                (first_stop(shader), None)
            }
        }
    }

    fn ellipse(&mut self, n: &Node, c: &Ctx) -> Got {
        let (cx, cy) = (length_attr(n, "cx", 0.0)?, length_attr(n, "cy", 0.0)?);
        let (rx, ry) = if n.name == "circle" {
            let r = length_attr(n, "r", 0.0)?;
            (r, r)
        } else {
            (length_attr(n, "rx", 0.0)?, length_attr(n, "ry", 0.0)?)
        };
        if rx < 0.0 || ry < 0.0 {
            return Err(Bad);
        }
        let (fill, gradient) = self.paint(c, || Some((cx - rx, cy - ry, 2.0 * rx, 2.0 * ry)));
        let (color, width) = gradient_outline(&c.style, fill, gradient.as_ref());
        Ok(Some(Item::Shape {
            kind: ShapeKind::Ellipse,
            m: c.m,
            x0: cx - rx,
            y0: cy - ry,
            x1: cx + rx,
            y1: cy + ry,
            color,
            width,
            fill,
            gradient,
        }))
    }

    fn line(&mut self, n: &Node, c: &Ctx, id: Option<&str>) -> Got {
        let (x1, y1, x2, y2) = (
            length_attr(n, "x1", 0.0)?,
            length_attr(n, "y1", 0.0)?,
            length_attr(n, "x2", 0.0)?,
            length_attr(n, "y2", 0.0)?,
        );
        let arrow = id.is_some_and(|i| self.refs.value(i, "stroke-lineshape-end") == Some("arrow"));
        let (color, width) = outline(&c.style, fill_of(&c.style));
        let kind = if arrow {
            ShapeKind::Arrow
        } else {
            ShapeKind::Line
        };
        Ok(Some(Item::Shape {
            kind,
            m: c.m,
            x0: x1,
            y0: y1,
            x1: x2,
            y1: y2,
            color,
            width,
            fill: None,
            gradient: None,
        }))
    }

    /// D9 : `<polygon>` rempli → `filled` ; non rempli, dégénéré, ou `<polyline>` (jamais rempli, H2-2) : un trait.
    fn poly(&mut self, n: &Node, c: &Ctx) -> Got {
        let v = numbers(n.attr("points").unwrap_or("")).ok_or(Bad)?;
        if v.len() < 2 || v.len() / 2 > MAX_POINTS as usize {
            return Err(Bad);
        }
        let pts: &[[f32; 2]] = v.as_chunks::<2>().0;
        let closed = n.name == "polygon";
        // OI74 : `polygon` rempli par `url(#dégradé)` comme un `path` ; `polyline` jamais rempli.
        let (fill, gradient) = if closed {
            self.paint(c, || bounds(pts.iter()))
        } else {
            (fill_of(&c.style), None)
        };
        if let Some(f) = fill.filter(|_| closed) {
            let edge = gradient_outline(&c.style, fill, gradient.as_ref());
            if let Some(item) = filled(pts, c.m, edge, f, gradient.as_ref()) {
                return Ok(Some(item));
            }
        }
        // Trait (ouvert ou dégénéré) : épaisseur de `outline`, jamais le trait très fin d'une forme à dégradé.
        let (color, width) = outline(&c.style, fill);
        let mut points: Vec<[f32; 3]> = pts.iter().map(|&[x, y]| [x, y, 1.0]).collect();
        if closed {
            if let Some(&p) = points.first() {
                points.push(p);
            }
        }
        // R5-5 : la borne compte le point de fermeture.
        if points.len() > MAX_POINTS as usize {
            return Err(Bad);
        }
        Ok(Some(Item::Stroke {
            m: c.m,
            color,
            width,
            points,
        }))
    }

    /// `path` (N7, D8 : les trois dialectes) : un objet par sous-chemin ; fermé rempli → `filled` ; fermé d'axes non
    /// rempli → `rect` ; un arc : chemin non lu (F2, M6).
    fn path(&mut self, n: &Node, c: &Ctx) -> Got {
        let read = path_subpaths(n.attr("d").unwrap_or("")).ok_or(Bad)?;
        if read.arc {
            self.notes.add(c.no, Sort::Arc);
            return Ok(None);
        }
        if read.subs.is_empty() {
            return Ok(None);
        }
        let (fill, gradient) = self.paint(c, || bounds(read.subs.iter().flat_map(|(p, _)| p)));
        // Forme remplie : trait très fin si dégradé sans contour ; trait (sous-chemin ouvert ou dégénéré) : `outline`.
        let edge = gradient_outline(&c.style, fill, gradient.as_ref());
        let (color, width) = outline(&c.style, fill);
        let mut items: Vec<Item> = Vec::with_capacity(read.subs.len());
        for (pts, closed) in read.subs {
            if closed {
                let shape = match fill {
                    Some(f) => filled(&pts, c.m, edge, f, gradient.as_ref()),
                    None => axis_rect(&pts, c.m, (color, width), None, None),
                };
                if let Some(item) = shape {
                    items.push(item);
                    continue;
                }
            }
            items.push(Item::Stroke {
                m: c.m,
                color,
                width,
                points: pts.iter().map(|p| [p[0], p[1], 1.0]).collect(),
            });
        }
        if read.curves {
            self.notes.add(c.no, Sort::Curves);
        }
        Ok(match items.len() {
            0 => None,
            1 => items.pop(),
            _ => Some(Item::Group(items)),
        })
    }

    fn text(&mut self, n: &Node, c: &Ctx) -> Got {
        let size = c
            .style
            .font_size
            .as_deref()
            .and_then(font_px)
            .unwrap_or(DEFAULT_SIZE);
        let color = c.style.fill.as_deref().and_then(color_of).unwrap_or(BLACK);
        let smart = self.dialect == Dialect::Notebook;
        // OG93 : SMART écrit la justification sur chaque paragraphe (`tspan justification`) ; le premier vaut pour la
        // boîte quand le `text` n'en déclare pas.
        let mut paragraphs = Vec::new();
        if smart {
            justifications(n, &mut paragraphs);
        }
        let boxed = c
            .style
            .text_align
            .as_deref()
            .or(paragraphs.first().copied());
        let (align, unread) = align_of(boxed);
        if unread
            || child_align_differs(n, align)
            || paragraphs
                .iter()
                .any(|p| align_of(Some(p)) != (align, false))
        {
            self.notes.add(c.no, Sort::TextAlign);
        }
        let base = Look {
            bold: c.style.font_weight.as_deref().is_some_and(is_bold),
            italic: c
                .style
                .font_style
                .as_deref()
                .is_some_and(|v| v == "italic" || v == "oblique"),
            underline: c
                .style
                .text_decoration
                .as_deref()
                .is_some_and(|v| v.contains("underline")),
            size: None,
            color: None,
            font: c.style.font_family.as_deref().map(family),
        };
        let mut looks = vec![base];
        let mut chars = Vec::new();
        let mut line_y = None;
        collect(n, 0, &mut looks, &mut chars, smart.then_some(&mut line_y));
        let spans = spans_of(chars, &looks, n.attr("space") == Some("preserve"));
        if spans.len() > MAX_SPANS as usize {
            return Err(Bad);
        }
        if spans.iter().all(|s| s.text.trim().is_empty()) {
            return Ok(None);
        }
        // OG93 : taille d'un texte SMART : celle de son premier segment (SMART ne la donne qu'aux `tspan`).
        let size = match spans.first().and_then(|s| s.size) {
            Some(first) if smart && c.style.font_size.is_none() => first,
            _ => size,
        };
        let (x, y) = (first(n, "x")?, first(n, "y")?);
        // OG93 : boîte d'un texte SMART : `editwidth` × `editheight` à l'origine de son `transform`.
        let edit = |k: &str| {
            n.attr(k)
                .filter(|_| smart)
                .and_then(length)
                .filter(|v| *v > 0.0)
        };
        let (ew, eh) = estimate(&spans, size);
        let (x, y, w, h) = if let Some(edit_w) = edit("editwidth") {
            // Les lignes de SMART sont déjà coupées : une police de repli plus large ne doit pas les replier. La boîte
            // s'élargit à la ligne la plus longue estimée, autour de son point d'alignement.
            let w = edit_w.max(ew);
            let x = match align {
                Align::Start | Align::Justify => x,
                Align::Center => x - (w - edit_w) / 2.0,
                Align::Right => x - (w - edit_w),
            };
            (x, y, w, edit("editheight").unwrap_or(eh))
        } else {
            let top = if n.name == "text" {
                y - size * ASCENT
            } else {
                y
            };
            let given = |k: &str, est: f32| {
                n.attr(k)
                    .and_then(length)
                    .filter(|v| *v > 0.0)
                    .unwrap_or(est)
            };
            (x, top, given("width", ew), given("height", eh))
        };
        Ok(Some(Item::Text {
            m: c.m,
            x,
            y,
            w,
            h,
            size,
            color,
            spans,
            align,
            spacing: Spacing::default(),
        }))
    }

    fn image(&mut self, n: &Node, c: &Ctx, id: Option<&str>) -> Got {
        let raw = n.attr("href").unwrap_or("");
        let decoded;
        let href = if self.dialect == Dialect::Notebook {
            decoded = percent_decode(raw);
            decoded.trim()
        } else {
            raw.trim()
        };
        if !is_local(href) {
            self.notes.add(c.no, Sort::RemoteImage);
            return Ok(None);
        }
        if !IMAGE_EXTS.contains(&ext_of(href).as_str()) {
            self.notes.add(c.no, Sort::ImageFormat);
            return Ok(None);
        }
        // OG93 : fond image SMART : image à 100 % (comme le `rect` de fond), ou image du calque de fond qui couvre la
        // page ; le premier seulement, les suivants restent des objets.
        if self.dialect == Dialect::Notebook && self.backdrop.is_none() && full_page(n) {
            return self.page_image(href, c);
        }
        let (x, y, w, h) = (
            length_attr(n, "x", 0.0)?,
            length_attr(n, "y", 0.0)?,
            length_attr(n, "width", 0.0)?,
            length_attr(n, "height", 0.0)?,
        );
        if w <= 0.0 || h <= 0.0 {
            return Err(Bad);
        }
        if id.is_some_and(|i| self.refs.flag(i, "background")) {
            self.notes.add(c.no, Sort::BackgroundObject);
        }
        if c.under && self.backdrop.is_none() && self.covers(&c.m, x, y, w, h) {
            return self.page_image(href, c);
        }
        Ok(Some(Item::Image {
            m: c.m,
            x,
            y,
            w,
            h,
            href: normalize_href(href),
        }))
    }

    /// Fond image de la page, opaque dans RoomBoard : une opacité est dite.
    fn page_image(&mut self, href: &str, c: &Ctx) -> Got {
        self.backdrop = Some(normalize_href(href));
        if c.style.opacity.is_some_and(|o| o < 1.0) {
            self.notes.add(c.no, Sort::Opacity);
        }
        Ok(None)
    }

    /// Texte d'OpenBoard (`foreignObject ub:type="text"`, D11) ; tout autre `foreignObject` (HTML) : jamais rendu.
    fn foreign(&mut self, n: &Node, c: &Ctx) -> Got {
        if n.attr("type") != Some("text") {
            self.notes.add(c.no, Sort::HtmlObject);
            return Ok(None);
        }
        let html = n
            .attr("itemTextContent")
            .map(str::to_string)
            .or_else(|| inner_text(n, "itemTextContent"))
            .unwrap_or_default();
        let qt = read_qt_html(&html);
        if qt.reduced {
            self.notes.add(c.no, Sort::TextReduced);
        }
        if qt.spans.iter().all(|s| s.text.trim().is_empty()) {
            return Ok(None);
        }
        // R5-5 : même borne que `svg:text` ; au-delà, `parse` refuserait tout le fichier.
        if qt.spans.len() > MAX_SPANS as usize {
            return Err(Bad);
        }
        let size = qt.size.unwrap_or(DEFAULT_SIZE);
        let (ew, eh) = estimate(&qt.spans, size);
        let (x, y) = (first(n, "x")?, first(n, "y")?);
        let w = n
            .attr("width")
            .and_then(length)
            .filter(|v| *v > 0.0)
            .unwrap_or(ew);
        let h = n
            .attr("height")
            .and_then(length)
            .filter(|v| *v > 0.0)
            .unwrap_or(eh);
        Ok(Some(Item::Text {
            m: c.m,
            x,
            y,
            w,
            h,
            size,
            color: qt.color.unwrap_or(BLACK),
            spans: qt.spans,
            align: qt.align,
            spacing: Spacing::default(),
        }))
    }
}

/// Sous-chemin : points (le premier répété s'il est fermé) et fermé ?
type Subpath = (Vec<[f32; 2]>, bool);

/// `d` lu (N7) : sous-chemins, courbes vues ; `arc` : un arc `A` vu, le chemin entier n'est pas lu (F2).
struct PathRead {
    subs: Vec<Subpath>,
    curves: bool,
    arc: bool,
}

fn flush(cur: &mut Vec<[f32; 2]>, out: &mut Vec<Subpath>, done: &mut usize, closed: bool) {
    if cur.len() >= 2 {
        *done += cur.len();
        out.push((std::mem::take(cur), closed));
    } else {
        cur.clear();
    }
}

fn flatten(cur: &mut Vec<[f32; 2]>, f: impl Fn(f32) -> [f32; 2]) {
    for k in 1..=8 {
        cur.push(f(k as f32 / 8.0));
    }
}

/// Sous-chemins d'un attribut `d` (N7) : `M L H V Z` absolus et relatifs exacts ; `C S Q T` aplaties en 8 segments ;
/// `A` : arrêt, chemin non lu. `None` : illisible (commande inconnue, nombre manquant, non fini, plus de `MAX_POINTS`).
fn path_subpaths(d: &str) -> Option<PathRead> {
    let toks = path_tokens(d)?;
    let mut out: Vec<Subpath> = Vec::new();
    let mut cur: Vec<[f32; 2]> = Vec::new();
    let mut done = 0usize;
    let (mut x, mut y, mut sx, mut sy) = (0f32, 0f32, 0f32, 0f32);
    // Dernier point de contrôle, pour `S` (après `C`/`S`) et `T` (après `Q`/`T`).
    let (mut last_c, mut last_q): (Option<[f32; 2]>, Option<[f32; 2]>) = (None, None);
    let mut curves = false;
    let mut i = 0;
    let mut cmd = b'M';
    while i < toks.len() {
        if let PathTok::Cmd(c) = toks[i] {
            cmd = c;
            i += 1;
            match c.to_ascii_uppercase() {
                b'Z' => {
                    if let (Some(&f), Some(&l)) = (cur.first(), cur.last()) {
                        if f != l {
                            cur.push(f);
                        }
                    }
                    flush(&mut cur, &mut out, &mut done, true);
                    (x, y) = (sx, sy);
                    (last_c, last_q) = (None, None);
                    continue;
                }
                b'A' => {
                    return Some(PathRead {
                        subs: Vec::new(),
                        curves,
                        arc: true,
                    })
                }
                _ => {}
            }
        }
        let rel = cmd.is_ascii_lowercase();
        let (bx, by) = if rel { (x, y) } else { (0.0, 0.0) };
        let up = cmd.to_ascii_uppercase();
        let need = match up {
            b'M' | b'L' | b'T' => 2,
            b'H' | b'V' => 1,
            b'C' => 6,
            b'S' | b'Q' => 4,
            _ => return None,
        };
        let mut a = [0f32; 6];
        for (k, v) in a.iter_mut().enumerate().take(need) {
            match toks.get(i + k) {
                Some(PathTok::Num(n)) => *v = *n,
                _ => return None,
            }
        }
        i += need;
        if up != b'M' && cur.is_empty() {
            cur.push([x, y]);
        }
        let p0 = [x, y];
        let (mut nc, mut nq) = (None, None);
        match up {
            b'M' => {
                flush(&mut cur, &mut out, &mut done, false);
                (x, y) = (bx + a[0], by + a[1]);
                (sx, sy) = (x, y);
                cur.push([x, y]);
                cmd = if rel { b'l' } else { b'L' };
            }
            b'L' => {
                (x, y) = (bx + a[0], by + a[1]);
                cur.push([x, y]);
            }
            b'H' => {
                x = bx + a[0];
                cur.push([x, y]);
            }
            b'V' => {
                y = by + a[0];
                cur.push([x, y]);
            }
            b'C' | b'S' => {
                curves = true;
                let (c1, c2, p3) = if up == b'C' {
                    (
                        [bx + a[0], by + a[1]],
                        [bx + a[2], by + a[3]],
                        [bx + a[4], by + a[5]],
                    )
                } else {
                    let r = last_c.map_or(p0, |c| [2.0 * x - c[0], 2.0 * y - c[1]]);
                    (r, [bx + a[0], by + a[1]], [bx + a[2], by + a[3]])
                };
                flatten(&mut cur, |t| {
                    let u = 1.0 - t;
                    let w = [u * u * u, 3.0 * u * u * t, 3.0 * u * t * t, t * t * t];
                    [
                        w[0] * p0[0] + w[1] * c1[0] + w[2] * c2[0] + w[3] * p3[0],
                        w[0] * p0[1] + w[1] * c1[1] + w[2] * c2[1] + w[3] * p3[1],
                    ]
                });
                nc = Some(c2);
                (x, y) = (p3[0], p3[1]);
            }
            _ => {
                curves = true;
                let (c1, p2) = if up == b'Q' {
                    ([bx + a[0], by + a[1]], [bx + a[2], by + a[3]])
                } else {
                    (
                        last_q.map_or(p0, |c| [2.0 * x - c[0], 2.0 * y - c[1]]),
                        [bx + a[0], by + a[1]],
                    )
                };
                flatten(&mut cur, |t| {
                    let u = 1.0 - t;
                    [
                        u * u * p0[0] + 2.0 * u * t * c1[0] + t * t * p2[0],
                        u * u * p0[1] + 2.0 * u * t * c1[1] + t * t * p2[1],
                    ]
                });
                nq = Some(c1);
                (x, y) = (p2[0], p2[1]);
            }
        }
        (last_c, last_q) = (nc, nq);
        if !(x.is_finite() && y.is_finite()) || done + cur.len() > MAX_POINTS as usize {
            return None;
        }
    }
    flush(&mut cur, &mut out, &mut done, false);
    Some(PathRead {
        subs: out,
        curves,
        arc: false,
    })
}

#[derive(Clone, Copy)]
enum PathTok {
    Cmd(u8),
    Num(f32),
}

/// Jetons d'un `d` : commandes et nombres (`10-5` = deux nombres, `1.5.5` = 1.5 puis .5, exposants, virgules et
/// blancs) ; jamais `numbers()`, qui découpe sur les seuls séparateurs. `None` : caractère ou nombre illisible.
fn path_tokens(d: &str) -> Option<Vec<PathTok>> {
    let b = d.as_bytes();
    let mut out = Vec::new();
    let mut nums = 0usize;
    let mut i = 0;
    while i < b.len() {
        let c = b[i];
        if c.is_ascii_whitespace() || c == b',' {
            i += 1;
            continue;
        }
        if b"MmLlHhVvCcSsQqTtAaZz".contains(&c) {
            out.push(PathTok::Cmd(c));
            i += 1;
            continue;
        }
        let start = i;
        if c == b'+' || c == b'-' {
            i += 1;
        }
        let mut dot = false;
        while i < b.len() && (b[i].is_ascii_digit() || (b[i] == b'.' && !dot)) {
            dot |= b[i] == b'.';
            i += 1;
        }
        if i < b.len() && (b[i] == b'e' || b[i] == b'E') {
            let save = i;
            i += 1;
            if i < b.len() && (b[i] == b'+' || b[i] == b'-') {
                i += 1;
            }
            if i < b.len() && b[i].is_ascii_digit() {
                while i < b.len() && b[i].is_ascii_digit() {
                    i += 1;
                }
            } else {
                i = save;
            }
        }
        if i == start {
            return None;
        }
        let v: f32 = std::str::from_utf8(&b[start..i]).ok()?.parse().ok()?;
        if !v.is_finite() {
            return None;
        }
        // Chaque nombre donne au moins un demi-point : au-delà, `MAX_POINTS` est dépassé, inutile de tout lire.
        nums += 1;
        if nums > 2 * MAX_POINTS as usize {
            return None;
        }
        out.push(PathTok::Num(v));
    }
    match out.first() {
        None | Some(PathTok::Cmd(b'M' | b'm')) => Some(out),
        _ => None,
    }
}

/// `%XX` décodés en UTF-8 (N7, `href` SMART) ; `+` gardé ; une séquence invalide est gardée telle quelle.
fn percent_decode(s: &str) -> String {
    let b = s.as_bytes();
    let mut out = Vec::with_capacity(b.len());
    let mut i = 0;
    while i < b.len() {
        if b[i] == b'%' && i + 2 < b.len() {
            if let (Some(h), Some(l)) = (
                (b[i + 1] as char).to_digit(16),
                (b[i + 2] as char).to_digit(16),
            ) {
                out.push((h * 16 + l) as u8);
                i += 3;
                continue;
            }
        }
        out.push(b[i]);
        i += 1;
    }
    String::from_utf8(out).unwrap_or_else(|_| s.to_string())
}

/// Lit un `content.xml` IWB, un `.iwb` en SVG brut (`dialect` Iwb) ou une page `pageNNN.svg` (Ubz) ; `first_page`
/// numérote les avertissements (1 pour un `.iwb` ; rang de la page pour un `.ubz`).
pub fn read_svg(xml: &[u8], dialect: Dialect, first_page: u32) -> Result<BoardList, BoardError> {
    let body = xml.strip_prefix(&[0xEF, 0xBB, 0xBF][..]).unwrap_or(xml);
    let text = std::str::from_utf8(body).map_err(|_| broken("texte non UTF-8"))?;
    let mut notes = Notes::default();
    let root = parse_tree(text, &mut notes)?;
    let svg: &Node = match root.name.as_str() {
        "svg" => &root,
        "iwb" => root
            .nodes()
            .find(|n| n.name == "svg")
            .ok_or_else(|| broken("aucune balise svg"))?,
        other => return Err(broken(&format!("racine inattendue <{other}>"))),
    };
    let frame = frame_of(svg)?;
    let refs = if root.name == "iwb" {
        refs_of(&root, &mut notes)
    } else {
        Refs::default()
    };
    let mut nodes: Vec<&Node> = Vec::new();
    pages_of(svg, &mut nodes);
    if nodes.is_empty() {
        nodes.push(svg);
    }
    let total = nodes.len();
    let base = Style::default().inherit(svg);
    let pages = {
        let mut st = State {
            frame: &frame,
            dialect,
            refs: &refs,
            notes: &mut notes,
            objects: 0,
            backdrop: None,
            curtain: None,
            patterns: HashMap::new(),
            in_pattern: false,
            gradients: HashMap::new(),
        };
        let mut pages = Vec::with_capacity(total.min(MAX_PAGES));
        for (i, node) in nodes.iter().take(MAX_PAGES).enumerate() {
            pages.push(st.page(node, &base, first_page + i as u32)?);
        }
        pages
    };
    let mut list = encode(&pages);
    let mut warnings = Vec::new();
    if total > MAX_PAGES {
        warnings.push(format!("{MAX_PAGES} premières pages importées sur {total}"));
    }
    warnings.extend(notes.lines());
    list.warnings = warnings;
    Ok(list)
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::board::parse;

    const S2: Mat = [2.0, 0.0, 0.0, 2.0, 0.0, 0.0];

    fn iwb(body: &str, extra: &str) -> String {
        format!(
            r#"<?xml version="1.0" encoding="UTF-8"?><iwb xmlns:iwb="http://www.becta.org.uk/iwb" xmlns:svg="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" version="1.0"><svg:svg viewbox="0 0 960 540"><svg:pageset><svg:page id="p1">{body}</svg:page></svg:pageset></svg:svg>{extra}</iwb>"#
        )
    }

    fn read(xml: &str, dialect: Dialect, first_page: u32) -> (Vec<Page>, Vec<String>) {
        let l = read_svg(xml.as_bytes(), dialect, first_page).expect("lecture");
        (parse(&l).expect("liste"), l.warnings)
    }

    fn items(xml: &str) -> Vec<Item> {
        read(xml, Dialect::Iwb, 1).0.remove(0).items
    }

    #[test]
    fn shapes_are_read_in_page_units_with_viewbox_lowercase() {
        let body = r#"<svg:rect id="r" x="10" y="20" width="100" height="50" fill="red" stroke="black" stroke-width="2"/><svg:circle cx="50" cy="60" r="10" fill="none" stroke="blue"/><svg:line id="l" x1="0" y1="0" x2="30" y2="40" stroke="green" stroke-width="3"/><svg:polyline points="1,2 3,4 5,6" stroke="black" stroke-width="4" fill="none"/>"#;
        let got = items(&iwb(
            body,
            r#"<iwb:element ref="l" stroke-lineshape-end="arrow"/>"#,
        ));
        assert_eq!(
            got,
            vec![
                Item::Shape {
                    kind: ShapeKind::Rect,
                    m: S2,
                    x0: 10.0,
                    y0: 20.0,
                    x1: 110.0,
                    y1: 70.0,
                    color: [0, 0, 0],
                    width: 2.0,
                    fill: Some([255, 0, 0]),
                    gradient: None
                },
                Item::Shape {
                    kind: ShapeKind::Ellipse,
                    m: S2,
                    x0: 40.0,
                    y0: 50.0,
                    x1: 60.0,
                    y1: 70.0,
                    color: [0, 0, 255],
                    width: 1.0,
                    fill: None,
                    gradient: None
                },
                Item::Shape {
                    kind: ShapeKind::Arrow,
                    m: S2,
                    x0: 0.0,
                    y0: 0.0,
                    x1: 30.0,
                    y1: 40.0,
                    color: [0, 128, 0],
                    width: 3.0,
                    fill: None,
                    gradient: None
                },
                Item::Stroke {
                    m: S2,
                    color: [0, 0, 0],
                    width: 4.0,
                    points: vec![[1.0, 2.0, 1.0], [3.0, 4.0, 1.0], [5.0, 6.0, 1.0]]
                },
            ]
        );
    }

    #[test]
    fn frame_rules_and_bad_frames() {
        let m_of = |attrs: &str| -> Result<Mat, String> {
            let xml = format!(
                r#"<svg xmlns="http://www.w3.org/2000/svg" {attrs}><rect width="1" height="1"/></svg>"#
            );
            let l = read_svg(xml.as_bytes(), Dialect::Ubz, 1).map_err(|e| e.to_string())?;
            match &parse(&l).expect("liste")[0].items[0] {
                Item::Shape { m, .. } => Ok(*m),
                other => panic!("{other:?}"),
            }
        };
        assert_eq!(m_of(r#"width="800" height="600""#).expect("taille")[0], 2.4);
        assert_eq!(m_of("").expect("défaut"), IDENTITY);
        assert_eq!(
            m_of(r#"viewBox="10 20 960 540""#).expect("décalé"),
            [2.0, 0.0, 0.0, 2.0, -20.0, -40.0]
        );
        assert_eq!(
            m_of(r#"viewBox="0 0 0 600""#).expect_err("refus"),
            "fichier endommagé : cadre de page invalide"
        );
        assert_eq!(
            m_of(r#"viewBox="0 0 abc 1""#).expect_err("refus"),
            "fichier endommagé : cadre de page invalide"
        );
    }

    /// Review Focus 2 : forme de `7-11 Maths 3.iwb` (CDATA, espaces, `tbreak`, retour).
    #[test]
    fn text_whitespace_cdata_tbreak_and_baseline() {
        let body = "<svg:textarea x=\"10\" y=\"20\" width=\"300\" height=\"80\" font-size=\"30\" fill=\"rgb(128,0,128)\" font-weight=\"bold\"><![CDATA[Magic  Square]]>   <svg:tbreak/>\n    suite </svg:textarea><svg:text x=\"5\" y=\"100\" font-size=\"20\">Ligne</svg:text>";
        let got = items(&iwb(body, ""));
        assert_eq!(
            got[0],
            Item::Text {
                m: S2,
                x: 10.0,
                y: 20.0,
                w: 300.0,
                h: 80.0,
                size: 30.0,
                color: [128, 0, 128],
                spans: vec![Span {
                    text: "Magic Square\nsuite".into(),
                    bold: true,
                    ..Span::default()
                }],
                align: Align::Start,
                spacing: Spacing::default(),
            }
        );
        match &got[1] {
            Item::Text { y, w, h, spans, .. } => {
                assert!((y - (100.0 - 20.0 * ASCENT)).abs() < 1e-4, "{y}");
                assert!(
                    (w - 60.0).abs() < 1e-3 && (h - 24.0).abs() < 1e-3,
                    "{w} {h}"
                );
                assert_eq!(
                    spans,
                    &vec![Span {
                        text: "Ligne".into(),
                        ..Span::default()
                    }]
                );
            }
            other => panic!("{other:?}"),
        }
    }

    #[test]
    fn tspan_spans_keep_only_their_own_attributes() {
        let body = r##"<svg:textarea x="0" y="0" font-size="24" fill="black" xml:space="preserve"><svg:tspan font-weight="bold">Bonjour </svg:tspan><svg:tspan font-size="32" fill="#ff0000" font-family="'Liberation Sans', sans-serif">monde</svg:tspan></svg:textarea>"##;
        match &items(&iwb(body, ""))[0] {
            Item::Text {
                size, color, spans, ..
            } => {
                assert_eq!((*size, *color), (24.0, [0, 0, 0]));
                assert_eq!(
                    spans,
                    &vec![
                        Span {
                            text: "Bonjour ".into(),
                            bold: true,
                            ..Span::default()
                        },
                        Span {
                            text: "monde".into(),
                            size: Some(32.0),
                            color: Some([255, 0, 0]),
                            font: Some("Liberation Sans".into()),
                            ..Span::default()
                        },
                    ]
                );
            }
            other => panic!("{other:?}"),
        }
    }

    /// Review Focus 1 : `iwb:group` et `iwb:element` après les pages.
    #[test]
    fn iwb_refs_after_pages_group_and_flags() {
        let body = r#"<svg:rect id="a" width="1" height="1"/><svg:rect id="b" width="1" height="1"/><svg:rect id="c" width="1" height="1"/>"#;
        let extra = r#"<iwb:group><iwb:element ref="a"/><iwb:element ref="b"/></iwb:group><iwb:element ref="c" locked="true"/>"#;
        let (pages, warnings) = read(&iwb(body, extra), Dialect::Iwb, 1);
        let it = &pages[0].items;
        assert_eq!(it.len(), 2);
        assert!(matches!(&it[0], Item::Group(g) if g.len() == 2));
        assert!(matches!(
            &it[1],
            Item::Shape {
                kind: ShapeKind::Rect,
                ..
            }
        ));
        assert_eq!(warnings, vec!["page 1 : 1 verrou non lu".to_string()]);
    }

    #[test]
    fn svg_g_nested_groups_and_single_member_flattened() {
        let body = r#"<svg:g><svg:rect width="1" height="1"/><svg:g><svg:rect width="1" height="1"/><svg:rect width="1" height="1"/></svg:g></svg:g><svg:g transform="translate(10,0)"><svg:rect width="1" height="1"/></svg:g>"#;
        let got = items(&iwb(body, ""));
        assert_eq!(got.len(), 2);
        match &got[0] {
            Item::Group(g) => {
                assert!(matches!(&g[0], Item::Shape { .. }));
                assert!(matches!(&g[1], Item::Group(inner) if inner.len() == 2));
            }
            other => panic!("{other:?}"),
        }
        assert!(matches!(&got[1], Item::Shape { m, .. } if *m == [2.0, 0.0, 0.0, 2.0, 20.0, 0.0]));
    }

    #[test]
    fn background_iwb_flag_and_ubz_first_rect() {
        let body = r#"<svg:rect id="bg" x="0" y="0" width="960" height="540" fill="blue"/><svg:rect id="half" x="0" y="0" width="100" height="100" fill="red"/>"#;
        let extra = r#"<iwb:element ref="bg" background="true"/><iwb:element ref="half" background="true"/>"#;
        let (pages, warnings) = read(&iwb(body, extra), Dialect::Iwb, 1);
        assert_eq!(pages[0].background, Some([0, 0, 255]));
        assert_eq!(pages[0].items.len(), 1);
        assert_eq!(
            warnings,
            vec!["page 1 : 1 élément de fond gardé comme élément".to_string()]
        );
        let ubz = r##"<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1280 720"><rect x="0" y="0" width="1280" height="720" fill="#000000"/><rect x="0" y="0" width="1280" height="720" fill="#ffffff"/></svg>"##;
        let (pages, warnings) = read(ubz, Dialect::Ubz, 1);
        assert_eq!(pages[0].background, Some([0, 0, 0]));
        assert_eq!(pages[0].items.len(), 1);
        assert!(warnings.is_empty());
    }

    #[test]
    fn not_read_kinds_become_warnings_per_page() {
        let body = r##"<svg:video xlink:href="videos/a.mpg" x="0" y="0" width="10" height="10"/><svg:video xlink:href="flash/a.swf" x="0" y="0" width="10" height="10"/><svg:a xlink:href="audio/son.wav"><svg:rect width="5" height="5"/></svg:a><svg:a xlink:href="#cible"><svg:text x="0" y="20">lien</svg:text></svg:a><svg:script>alert(1)</svg:script><svg:rect width="5" height="5" rx="2" onload="alert(2)"/><svg:polygon points="0,0 10,0 5,5"/><svg:image xlink:href="http://exemple.invalid/x.png" x="0" y="0" width="5" height="5"/><svg:image xlink:href="data:image/png;base64,AAAA" x="0" y="0" width="5" height="5"/><svg:image xlink:href="images/x.emf" x="0" y="0" width="5" height="5"/><svg:foreignObject><div/></svg:foreignObject><svg:path d="M0 0 L10 10"/>"##;
        let l = read_svg(iwb(body, "").as_bytes(), Dialect::Iwb, 1).expect("lecture");
        assert_eq!(
            l.warnings,
            [
                "page 1 : 1 programme ignoré",
                "page 1 : 1 vidéo non lue",
                "page 1 : 1 son non lu",
                "page 1 : 1 animation Flash non lue",
                "page 1 : 1 lien perdu (contenu lu)",
                "page 1 : 2 images distantes ou hors de l'archive non chargées",
                "page 1 : 1 image d'un format non lu (EMF, WMF…)",
                "page 1 : 1 élément de page web non lu",
            ]
            .map(String::from)
        );
        assert_eq!(parse(&l).expect("liste")[0].items.len(), 5);
        assert!(!l.texts.iter().any(|t| t.contains("alert")));
    }

    /// S5 : DOCTYPE avec entité externe ; rien n'est lu du système de fichiers.
    #[test]
    fn doctype_and_external_entity_are_never_resolved() {
        let xml = "<?xml version=\"1.0\"?>\n<!DOCTYPE iwb [<!ENTITY e SYSTEM \"file:///etc/passwd\">]>\n<iwb xmlns:svg=\"http://www.w3.org/2000/svg\" version=\"1.0\"><svg:svg viewbox=\"0 0 1920 1080\"><svg:pageset><svg:page><svg:text x=\"0\" y=\"40\">avant &e; après &#233;&amp;</svg:text></svg:page></svg:pageset></svg:svg></iwb>";
        let l = read_svg(xml.as_bytes(), Dialect::Iwb, 1).expect("lecture");
        assert_eq!(
            l.warnings,
            vec![
                "1 déclaration DOCTYPE ignorée".to_string(),
                "1 entité inconnue ignorée".to_string()
            ]
        );
        match &parse(&l).expect("liste")[0].items[0] {
            Item::Text { spans, .. } => assert_eq!(spans[0].text, "avant après é&"),
            other => panic!("{other:?}"),
        }
        assert!(!l.texts.iter().any(|t| t.contains("root")));
    }

    #[test]
    fn unreadable_attribute_skips_its_object_only() {
        let (pages, warnings) = read(
            &iwb(
                r#"<svg:rect fill="&e;" width="1" height="1"/><svg:rect width="2" height="2"/>"#,
                "",
            ),
            Dialect::Iwb,
            1,
        );
        assert_eq!(pages[0].items.len(), 1);
        assert_eq!(
            warnings,
            vec!["page 1 : 1 élément illisible ignoré".to_string()]
        );
    }

    /// Forme de `rectangle2.iwb` : `<svg:page>` fermé par `</svg:pageset>`.
    #[test]
    fn malformed_xml_is_refused() {
        let xml = r#"<iwb xmlns:svg="http://www.w3.org/2000/svg"><svg:svg viewbox="0 0 10 10"><svg:pageset><svg:page><svg:rect/></svg:pageset></svg:svg></iwb>"#;
        let e = read_svg(xml.as_bytes(), Dialect::Iwb, 1)
            .expect_err("refus")
            .to_string();
        assert!(e.starts_with("fichier endommagé : XML mal formé"), "{e}");
    }

    #[test]
    fn first_500_pages_are_read_and_said() {
        let xml = format!(
            r#"<iwb xmlns:svg="http://www.w3.org/2000/svg"><svg:svg viewbox="0 0 10 10"><svg:pageset>{}</svg:pageset></svg:svg></iwb>"#,
            "<svg:page/>".repeat(501)
        );
        let (pages, warnings) = read(&xml, Dialect::Iwb, 1);
        assert_eq!(pages.len(), 500);
        assert_eq!(warnings[0], "500 premières pages importées sur 501");
    }

    #[test]
    fn more_than_100000_objects_is_refused() {
        let xml = iwb(&r#"<svg:rect width="1" height="1"/>"#.repeat(100_001), "");
        assert!(matches!(
            read_svg(xml.as_bytes(), Dialect::Iwb, 1),
            Err(BoardError::TooBig)
        ));
    }

    /// HU1-1 : trait à pression d'OpenBoard, outil, numéro de page reçu.
    #[test]
    fn ubz_pressure_stroke_and_tools_on_page_3() {
        let xml = r##"<svg xmlns="http://www.w3.org/2000/svg" xmlns:ub="http://uniboard.mnemis.com/document" viewBox="0 0 1920 1080"><g fill="#ffffff"><polygon points="100,100 200,100 200,110 100,110"/><polygon points="200,98 300,98 300,112 200,112"/></g><ub:ruler x="10" y="10" width="100" height="20"/></svg>"##;
        let (pages, warnings) = read(xml, Dialect::Ubz, 3);
        let k = 10.0f32 / 14.0;
        assert_eq!(
            pages[0].items,
            vec![Item::Stroke {
                m: IDENTITY,
                color: [255, 255, 255],
                width: 14.0,
                points: vec![[100.0, 105.0, k], [200.0, 105.0, k], [300.0, 105.0, 1.0]]
            }]
        );
        assert_eq!(warnings, vec!["page 3 : 1 règle non lue".to_string()]);
    }

    /// Review Focus 3.
    #[test]
    fn colors_of_the_suite() {
        assert_eq!(color_of("red"), Some([255, 0, 0]));
        assert_eq!(color_of("Grey"), Some([128, 128, 128]));
        assert_eq!(color_of("pink"), Some([255, 192, 203]));
        assert_eq!(color_of("rgb(0,255,0)"), Some([0, 255, 0]));
        assert_eq!(color_of("rgb(100%,0%,0%)"), Some([255, 0, 0]));
        assert_eq!(color_of("#f00"), Some([255, 0, 0]));
        assert_eq!(color_of("#ff0000"), Some([255, 0, 0]));
        assert_eq!(color_of("nonsense"), None);
        assert_eq!(color_of("#é00"), None);
    }

    /// Review Focus 4 : forme de `repeat_attributes.iwb`.
    #[test]
    fn repeated_attribute_first_wins() {
        assert!(
            matches!(&items(&iwb(r#"<svg:rect x="1" x="5" width="2" height="2"/>"#, ""))[0], Item::Shape { x0, .. } if *x0 == 1.0)
        );
    }

    #[test]
    fn transforms_compose_left_to_right() {
        let r = parse_transform("rotate(180,-85,-85)").expect("rotation");
        for (a, b) in r.iter().zip([-1.0, 0.0, 0.0, -1.0, -170.0, -170.0]) {
            assert!((a - b).abs() < 1e-3, "{r:?}");
        }
        let t = parse_transform("rotate(90) translate(105,25)").expect("composée");
        for (a, b) in t.iter().zip([0.0, 1.0, -1.0, 0.0, -25.0, 105.0]) {
            assert!((a - b).abs() < 1e-3, "{t:?}");
        }
        assert_eq!(parse_transform("bogus(1)"), None);
        assert_eq!(parse_transform("translate(1,2"), None);
    }

    #[test]
    fn text_align_other_than_start_is_said() {
        let aligns = |body: &str| -> (Vec<Align>, Vec<String>) {
            let (pages, warnings) = read(&iwb(body, ""), Dialect::Iwb, 1);
            let a = pages[0]
                .items
                .iter()
                .map(|i| match i {
                    Item::Text { align, .. } => *align,
                    other => panic!("{other:?}"),
                })
                .collect();
            (a, warnings)
        };
        let (a, w) = aligns(
            r#"<svg:textarea x="0" y="0" text-align="center">a</svg:textarea><svg:textarea x="0" y="0" style="text-align: right">b</svg:textarea><svg:textarea x="0" y="0" text-align=" End ">c</svg:textarea><svg:textarea x="0" y="0" text-align=" Center ">d</svg:textarea><svg:textarea x="0" y="0" text-align="left">e</svg:textarea><svg:textarea x="0" y="0" text-align="start">f</svg:textarea>"#,
        );
        assert_eq!(
            a,
            vec![
                Align::Center,
                Align::Right,
                Align::Right,
                Align::Center,
                Align::Start,
                Align::Start
            ]
        );
        assert!(w.is_empty(), "{w:?}");
        let (a, w) = aligns(r#"<svg:textarea x="0" y="0" text-align="justify">a</svg:textarea>"#);
        assert_eq!(a, vec![Align::Start]);
        assert_eq!(w, vec!["page 1 : 1 alignement de texte non lu".to_string()]);
        // D10 : `text-align` d'un `tspan` différent de la boîte : non lu, signalé une fois par texte.
        let (a, w) = aligns(
            r#"<svg:textarea x="0" y="0" text-align="center"><svg:tspan text-align="right">a</svg:tspan><svg:tspan text-align="left">b</svg:tspan></svg:textarea><svg:textarea x="0" y="0" text-align="center"><svg:tspan text-align="center">c</svg:tspan></svg:textarea>"#,
        );
        assert_eq!(a, vec![Align::Center, Align::Center]);
        assert_eq!(w, vec!["page 1 : 1 alignement de texte non lu".to_string()]);
    }

    fn one_unreadable(body: &str) {
        let (pages, warnings) = read(&iwb(body, ""), Dialect::Iwb, 1);
        assert!(pages[0].items.is_empty(), "{body}");
        assert_eq!(
            warnings,
            vec!["page 1 : 1 élément illisible ignoré".to_string()]
        );
    }

    #[test]
    fn non_finite_results_make_the_object_unreadable() {
        one_unreadable(
            r#"<svg:g transform="scale(1e20)"><svg:g transform="scale(1e20)"><svg:rect width="1" height="1"/></svg:g></svg:g>"#,
        );
        one_unreadable(r#"<svg:rect x="3e38" width="3e38" height="10"/>"#);
        one_unreadable(
            r#"<svg:line x1="0" y1="0" x2="1" y2="1" stroke-width="1" transform="scale(1e30) scale(1e30)"/>"#,
        );
        // les voisins lisibles restent lus
        let (pages, _) = read(
            &iwb(
                r#"<svg:rect x="3e38" width="3e38" height="10"/><svg:rect width="2" height="2"/>"#,
                "",
            ),
            Dialect::Iwb,
            1,
        );
        assert_eq!(pages[0].items.len(), 1);
    }

    #[test]
    fn view_box_whose_scale_overflows_is_refused() {
        let xml = r#"<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1e-38 1"><rect width="1" height="1"/></svg>"#;
        assert!(matches!(
            read_svg(xml.as_bytes(), Dialect::Iwb, 1),
            Err(BoardError::Broken(_))
        ));
    }

    #[test]
    fn background_flag_warns_for_every_kind() {
        let body = r#"<svg:text id="t" x="0" y="20">abc</svg:text>"#;
        let extra = r#"<iwb:element ref="t" background="true"/>"#;
        let (pages, warnings) = read(&iwb(body, extra), Dialect::Iwb, 1);
        assert_eq!(pages[0].items.len(), 1);
        assert_eq!(
            warnings,
            vec!["page 1 : 1 élément de fond gardé comme élément".to_string()]
        );
    }

    #[test]
    fn background_flag_on_a_group_warns() {
        let body = r#"<svg:g id="g"><svg:rect width="2" height="2"/><svg:rect width="3" height="3"/></svg:g>"#;
        let extra = r#"<iwb:element ref="g" background="true"/>"#;
        let (pages, warnings) = read(&iwb(body, extra), Dialect::Iwb, 1);
        assert_eq!(pages[0].items.len(), 1);
        assert_eq!(
            warnings,
            vec!["page 1 : 1 élément de fond gardé comme élément".to_string()]
        );
    }

    #[test]
    fn too_deep_nesting_is_refused() {
        let xml = format!("<svg>{}{}</svg>", "<g>".repeat(300), "</g>".repeat(300));
        let e = read_svg(xml.as_bytes(), Dialect::Iwb, 1).expect_err("refus");
        assert!(e.to_string().contains("imbrication trop profonde"), "{e}");
    }

    #[test]
    fn too_many_points_or_spans_skip_the_object_only() {
        let pts = "0 0 ".repeat(crate::board::MAX_POINTS as usize + 1);
        let body = format!(r#"<svg:polyline points="{pts}"/><svg:rect width="2" height="2"/>"#);
        let (pages, warnings) = read(&iwb(&body, ""), Dialect::Iwb, 1);
        assert_eq!(pages[0].items.len(), 1);
        assert_eq!(
            warnings,
            vec!["page 1 : 1 élément illisible ignoré".to_string()]
        );
        let spans = r#"<svg:tspan font-weight="bold">a</svg:tspan><svg:tspan>b</svg:tspan>"#
            .repeat(crate::board::MAX_SPANS as usize / 2 + 1);
        let body = format!(r#"<svg:text x="0" y="10">{spans}</svg:text>"#);
        one_unreadable(&body);
    }

    #[test]
    fn href_dot_slash_prefixes_are_all_removed() {
        assert_eq!(normalize_href("./././a\\b.png"), "a/b.png");
    }

    /// Cadre 800 × 600 d'une page `.notebook` : échelle 1920 / 800.
    const S24: Mat = [2.4, 0.0, 0.0, 2.4, 0.0, 0.0];

    fn notebook(body: &str) -> String {
        format!(
            r#"<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="800" height="600" viewBox="0 0 800 600">{body}</svg>"#
        )
    }

    fn nb(body: &str) -> (Vec<Page>, Vec<String>) {
        read(&notebook(body), Dialect::Notebook, 1)
    }

    fn rect_item(
        x0: f32,
        y0: f32,
        x1: f32,
        y1: f32,
        color: Rgb,
        width: f32,
        fill: Option<Rgb>,
    ) -> Item {
        Item::Shape {
            kind: ShapeKind::Rect,
            m: S24,
            x0,
            y0,
            x1,
            y1,
            color,
            width,
            fill,
            gradient: None,
        }
    }

    fn stroke_item(points: &[[f32; 2]], color: Rgb, width: f32) -> Item {
        Item::Stroke {
            m: S24,
            color,
            width,
            points: points.iter().map(|p| [p[0], p[1], 1.0]).collect(),
        }
    }

    /// S1 : rectangle en `path` rempli. Chemin de référence `rect` : même objet qu'un `<rect>` de même style ; le
    /// patron `poly` en ferait un trait fermé averti « remplissage de polygone non lu ».
    #[test]
    fn notebook_closed_axis_path_becomes_filled_rect() {
        let (pages, warnings) =
            nb(r##"<path d="M10 20 L110 20 L110 70 L10 70 z" fill="#ff0000"/>"##);
        assert_eq!(
            pages[0].items,
            vec![rect_item(
                10.0,
                20.0,
                110.0,
                70.0,
                [255, 0, 0],
                1.0,
                Some([255, 0, 0])
            )]
        );
        assert!(warnings.is_empty(), "{warnings:?}");
        let (same, _) = nb(r##"<rect x="10" y="20" width="100" height="50" fill="#ff0000"/>"##);
        assert_eq!(pages[0].items, same[0].items);
        // Sens inverse, commandes relatives, retour explicite au départ avant `z`, contour lu comme pour `rect`.
        let (pages, warnings) = nb(
            r##"<path d="m110 70 h-100 v-50 h100 L110 70 z" fill="#ff0000" stroke="#0000ff" stroke-width="3"/>"##,
        );
        assert_eq!(
            pages[0].items,
            vec![rect_item(
                10.0,
                20.0,
                110.0,
                70.0,
                [0, 0, 255],
                3.0,
                Some([255, 0, 0])
            )]
        );
        assert!(warnings.is_empty(), "{warnings:?}");
    }

    #[test]
    fn notebook_open_path_is_a_stroke_with_relative_commands() {
        let (pages, warnings) =
            nb(r##"<path d="m10 10 l5 0 h5 v5" fill="none" stroke="#000000" stroke-width="2"/>"##);
        assert_eq!(
            pages[0].items,
            vec![stroke_item(
                &[[10.0, 10.0], [15.0, 10.0], [20.0, 10.0], [20.0, 15.0]],
                [0, 0, 0],
                2.0
            )]
        );
        assert!(warnings.is_empty(), "{warnings:?}");
    }

    /// Patron à ne pas reprendre : `numbers()` rendrait `10-5` et `.5.5` illisibles.
    #[test]
    fn path_numbers_without_separators() {
        let (pages, warnings) = nb(r#"<path d="M10-5L.5.5" fill="none"/>"#);
        assert_eq!(
            pages[0].items,
            vec![stroke_item(&[[10.0, -5.0], [0.5, 0.5]], [0, 0, 0], 1.0)]
        );
        assert!(warnings.is_empty(), "{warnings:?}");
        // Exposants et paires implicites après `M` (lignes).
        let (pages, _) = nb(r#"<path d="M0,0 1e1,2 l-5E-1 0" fill="none"/>"#);
        assert_eq!(
            pages[0].items,
            vec![stroke_item(
                &[[0.0, 0.0], [10.0, 2.0], [9.5, 2.0]],
                [0, 0, 0],
                1.0
            )]
        );
    }

    fn points_of(it: &Item) -> Vec<[f32; 2]> {
        match it {
            Item::Stroke { points, .. } => points.iter().map(|p| [p[0], p[1]]).collect(),
            other => panic!("{other:?}"),
        }
    }

    fn near2(a: [f32; 2], b: [f32; 2]) -> bool {
        (a[0] - b[0]).abs() < 1e-4 && (a[1] - b[1]).abs() < 1e-4
    }

    #[test]
    fn path_curves_are_flattened_and_warned() {
        let (pages, warnings) = nb(r#"<path d="M0 0 C0 10 10 10 10 0" fill="none"/>"#);
        let p = points_of(&pages[0].items[0]);
        assert_eq!(p.len(), 9);
        assert!(
            near2(p[0], [0.0, 0.0]) && near2(p[4], [5.0, 7.5]) && near2(p[8], [10.0, 0.0]),
            "{p:?}"
        );
        assert_eq!(
            warnings,
            vec!["page 1 : 1 courbe approchée par des segments".to_string()]
        );
        // `S` reflète le dernier point de contrôle ; `Q` quadratique ; un avertissement par objet.
        let (pages, warnings) = nb(
            r#"<path d="M0 0 C0 10 10 10 10 0 S20 -10 20 0" fill="none"/><path d="M0 0 Q5 10 10 0" fill="none"/>"#,
        );
        let p = points_of(&pages[0].items[0]);
        assert_eq!(p.len(), 17);
        assert!(
            near2(p[12], [15.0, -7.5]) && near2(p[16], [20.0, 0.0]),
            "{p:?}"
        );
        let q = points_of(&pages[0].items[1]);
        assert_eq!(q.len(), 9);
        assert!(near2(q[4], [5.0, 5.0]), "{q:?}");
        assert_eq!(
            warnings,
            vec!["page 1 : 2 courbes approchées par des segments".to_string()]
        );
    }

    /// Arbitrage F2 : un chemin qui contient un arc ne donne aucun objet (pas de segment de remplacement).
    #[test]
    fn path_arc_is_warned_not_flattened() {
        let (pages, warnings) = nb(r#"<path d="M0 0 A5 5 0 0 1 10 0" fill="none"/>"#);
        assert!(pages[0].items.is_empty(), "{:?}", pages[0].items);
        assert_eq!(warnings, vec!["page 1 : 1 arc non lu".to_string()]);
        // Arc relatif aux drapeaux collés, après un segment : tout le chemin est laissé ; le voisin reste lu.
        let (pages, warnings) = nb(
            r#"<path d="M0 0 L5 5 a5 5 0 0110 0" fill="none"/><path d="M0 0 A1 1 0 0 1 2 2"/><line x1="0" y1="0" x2="1" y2="1" stroke="black"/>"#,
        );
        assert_eq!(pages[0].items.len(), 1);
        assert!(matches!(
            &pages[0].items[0],
            Item::Shape {
                kind: ShapeKind::Line,
                ..
            }
        ));
        assert_eq!(warnings, vec!["page 1 : 2 arcs non lus".to_string()]);
    }

    #[test]
    fn path_two_subpaths_make_a_group() {
        let (pages, warnings) = nb(
            r##"<path d="M0 0 L10 0 M20 20 L30 20 L30 30 L20 30 Z" fill="#00ff00" stroke="#000000"/>"##,
        );
        assert_eq!(
            pages[0].items,
            vec![Item::Group(vec![
                stroke_item(&[[0.0, 0.0], [10.0, 0.0]], [0, 0, 0], 1.0),
                rect_item(20.0, 20.0, 30.0, 30.0, [0, 0, 0], 1.0, Some([0, 255, 0])),
            ])]
        );
        assert!(warnings.is_empty(), "{warnings:?}");
    }

    /// D9 : sous-chemin fermé rempli → polygone rempli, sans le point de fermeture ; plusieurs contours → groupe (H1-4).
    #[test]
    fn path_closed_non_rect_fill_is_a_filled_polygon() {
        let (pages, warnings) = nb(r##"<path d="M0 0 L10 0 L5 5 Z" fill="#ff0000"/>"##);
        assert_eq!(
            pages[0].items,
            vec![Item::Polygon {
                m: S24,
                color: [255, 0, 0],
                width: 1.0,
                fill: Some([255, 0, 0]),
                points: vec![[0.0, 0.0], [10.0, 0.0], [5.0, 5.0]],
                gradient: None,
            }]
        );
        assert!(warnings.is_empty(), "{warnings:?}");
        let (pages, warnings) =
            nb(r##"<path d="M0 0 L10 0 L5 5 Z" fill="none" stroke="#ff0000"/>"##);
        assert_eq!(
            pages[0].items,
            vec![stroke_item(
                &[[0.0, 0.0], [10.0, 0.0], [5.0, 5.0], [0.0, 0.0]],
                [255, 0, 0],
                1.0
            )]
        );
        assert!(warnings.is_empty(), "{warnings:?}");
        let (pages, _) =
            nb(r##"<path d="M0 0 L10 0 L5 5 Z M20 0 L30 0 L25 5 Z" fill="#ff0000"/>"##);
        assert!(
            matches!(&pages[0].items[..], [Item::Group(g)] if g.len() == 2 && g.iter().all(|i| matches!(i, Item::Polygon { .. }))),
            "{:?}",
            pages[0].items
        );
    }

    /// D9 : `<polygon>` rempli → polygone rempli dans les trois dialectes ; d'axes → même objet qu'un `<rect>`.
    #[test]
    fn filled_polygon_is_read_in_all_dialects() {
        let tri = |m: Mat, color: Rgb| Item::Polygon {
            m,
            color,
            width: 1.0,
            fill: Some([255, 0, 0]),
            points: vec![[0.0, 0.0], [10.0, 0.0], [5.0, 5.0]],
            gradient: None,
        };
        let (pages, warnings) = read(
            &iwb(
                r##"<svg:polygon points="0,0 10,0 5,5" fill="#ff0000" stroke="#000000"/>"##,
                "",
            ),
            Dialect::Iwb,
            1,
        );
        assert_eq!(pages[0].items, vec![tri(S2, [0, 0, 0])]);
        assert!(warnings.is_empty(), "{warnings:?}");
        let ubz = r##"<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 960 540"><polygon points="0,0 10,0 5,5" fill="#ff0000" stroke="#000000"/></svg>"##;
        let (pages, warnings) = read(ubz, Dialect::Ubz, 1);
        assert_eq!(pages[0].items, vec![tri(S2, [0, 0, 0])]);
        assert!(warnings.is_empty(), "{warnings:?}");
        let (pages, warnings) = nb(r##"<polygon points="0,0 10,0 5,5" fill="#ff0000"/>"##);
        assert_eq!(pages[0].items, vec![tri(S24, [255, 0, 0])]);
        assert!(warnings.is_empty(), "{warnings:?}");
        let (pages, _) = nb(r##"<polygon points="10,20 110,20 110,70 10,70" fill="#ff0000"/>"##);
        let (same, _) = nb(r##"<rect x="10" y="20" width="100" height="50" fill="#ff0000"/>"##);
        assert_eq!(pages[0].items, same[0].items);
    }

    /// D9 : contour rempli dégénéré (moins de 3 sommets distincts, aire nulle) : un trait, sans avis (rien n'est perdu).
    #[test]
    fn degenerate_filled_polygon_stays_a_stroke() {
        let (pages, warnings) = nb(
            r##"<polygon points="0,0 100,0 200,0" fill="#ff0000"/><path d="M0 0 L100 100 Z" fill="#ff0000"/>"##,
        );
        assert_eq!(
            pages[0].items,
            vec![
                stroke_item(
                    &[[0.0, 0.0], [100.0, 0.0], [200.0, 0.0], [0.0, 0.0]],
                    [255, 0, 0],
                    1.0
                ),
                stroke_item(&[[0.0, 0.0], [100.0, 100.0], [0.0, 0.0]], [255, 0, 0], 1.0),
            ]
        );
        assert!(warnings.is_empty(), "{warnings:?}");
    }

    /// D11 : `rx` ou `ry` > 0 → rectangle arrondi (rayon du cœur à la pose), sans avis.
    #[test]
    fn rounded_rect_is_read() {
        let got = items(&iwb(
            r##"<svg:rect x="10" y="20" width="100" height="50" rx="8" fill="#ff0000" stroke="#000000"/><svg:rect width="5" height="5" ry="2" fill="none" stroke="#000000"/><svg:rect width="5" height="5" rx="0" fill="none" stroke="#000000"/>"##,
            "",
        ));
        let kinds: Vec<ShapeKind> = got
            .iter()
            .map(|i| match i {
                Item::Shape { kind, .. } => *kind,
                other => panic!("{other:?}"),
            })
            .collect();
        assert_eq!(
            kinds,
            vec![ShapeKind::RoundRect, ShapeKind::RoundRect, ShapeKind::Rect]
        );
        let (_, warnings) = read(
            &iwb(r#"<svg:rect width="5" height="5" rx="2"/>"#, ""),
            Dialect::Iwb,
            1,
        );
        assert!(warnings.is_empty(), "{warnings:?}");
    }

    /// D12, H1-2 : rapport ≥ 1,25 → portrait ; `.iwb` : toutes les pages (un seul cadre) ; `.ubz` : sa page.
    #[test]
    fn tall_frame_gives_portrait_pages() {
        let iwb2 = |vb: &str| {
            format!(
                r#"<iwb xmlns:svg="http://www.w3.org/2000/svg"><svg:svg viewbox="{vb}"><svg:pageset><svg:page/><svg:page/></svg:pageset></svg:svg></iwb>"#
            )
        };
        let portrait = |xml: &str, d: Dialect| -> Vec<bool> {
            read(xml, d, 1).0.iter().map(|p| p.portrait).collect()
        };
        assert_eq!(
            portrait(&iwb2("0 0 600 1000"), Dialect::Iwb),
            vec![true, true]
        );
        assert_eq!(
            portrait(&iwb2("0 0 1000 1250"), Dialect::Iwb),
            vec![true, true]
        );
        assert_eq!(
            portrait(&iwb2("0 0 1000 1249"), Dialect::Iwb),
            vec![false, false]
        );
        assert_eq!(
            portrait(&iwb2("0 0 1920 1080"), Dialect::Iwb),
            vec![false, false]
        );
        // Copie RoomBoard débordant jusqu'à y = 2 400 : portrait, toutes pages (H1-2, Review Focus).
        assert_eq!(
            portrait(&iwb2("0 0 1920 2400"), Dialect::Iwb),
            vec![true, true]
        );
        let ubz = |w: u32, h: u32| {
            format!(
                r#"<svg xmlns="http://www.w3.org/2000/svg" width="{w}" height="{h}"><rect width="1" height="1" fill="none" stroke="black"/></svg>"#
            )
        };
        assert_eq!(portrait(&ubz(595, 842), Dialect::Ubz), vec![true]);
        assert_eq!(portrait(&ubz(1280, 720), Dialect::Ubz), vec![false]);
    }

    /// D12 : SMART garde 800 de large et prolonge la page vers le bas : jamais portrait (`History_Ancient_Egypt…`).
    #[test]
    fn notebook_tall_page_stays_landscape() {
        let xml = r#"<svg xmlns="http://www.w3.org/2000/svg" width="800" height="1105" viewBox="0 0 800 1105"><rect width="5" height="5" fill="none" stroke="black"/></svg>"#;
        assert!(!read(xml, Dialect::Notebook, 1).0[0].portrait);
        let xml = r#"<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 1000"></svg>"#;
        assert!(!read(xml, Dialect::Notebook, 1).0[0].portrait);
    }

    /// OH72 : une page SMART 4:3 (800 × 600, soit 1 920 × 1 440) s'importe en page 4:3 ; une page prolongée
    /// (800 × 1 105) et les autres dialectes n'y passent pas.
    #[test]
    fn notebook_four_three_page_keeps_its_format() {
        let page = |vb: &str, d: Dialect| {
            let xml = format!(r#"<svg xmlns="http://www.w3.org/2000/svg" viewBox="{vb}"></svg>"#);
            let p = &read(&xml, d, 1).0[0];
            (p.four_three, p.portrait)
        };
        assert_eq!(page("0 0 800 600", Dialect::Notebook), (true, false));
        assert_eq!(page("0 0 1024 768", Dialect::Notebook), (true, false));
        assert_eq!(page("0 0 800 1105", Dialect::Notebook), (false, false));
        assert_eq!(page("0 0 800 450", Dialect::Notebook), (false, false));
        assert_eq!(page("0 0 800 600", Dialect::Ubz), (false, false));
    }

    #[test]
    fn path_garbage_is_unreadable() {
        let (pages, warnings) = nb(
            r#"<path d="M x"/><path d="L0 0 L1 1"/><path d="M0 0 L1"/><path d="M0 0 L1e39 0"/><path d="M0 0 Z 5 5"/><rect width="2" height="2"/>"#,
        );
        assert_eq!(pages[0].items.len(), 1);
        assert_eq!(
            warnings,
            vec!["page 1 : 5 éléments illisibles ignorés".to_string()]
        );
    }

    #[test]
    fn path_with_too_many_points_is_unreadable() {
        let d = format!(
            "M0 0{}",
            " C0 0 0 0 0 0".repeat(crate::board::MAX_POINTS as usize / 8 + 1)
        );
        let (pages, warnings) = nb(&format!(r#"<path d="{d}" fill="none"/>"#));
        assert!(pages[0].items.is_empty());
        assert_eq!(
            warnings,
            vec!["page 1 : 1 élément illisible ignoré".to_string()]
        );
    }

    /// Dernier point du trait unique d'un `path` ouvert `fill="none"` (tests des commandes relatives).
    fn last_point(d: &str) -> ([f32; 2], Vec<String>) {
        let (pages, warnings) = nb(&format!(
            r##"<path d="{d}" fill="none" stroke="#000000"/>"##
        ));
        match &pages[0].items[..] {
            [Item::Stroke { points, .. }] => {
                let p = points.last().unwrap();
                ([p[0], p[1]], warnings)
            }
            other => panic!("{other:?}"),
        }
    }

    #[test]
    fn path_relative_curves_and_smooth_commands() {
        assert_eq!(last_point("M0 0 c1 1 2 2 3 3").0, [3.0, 3.0]);
        assert_eq!(last_point("M1 1 c1 1 2 2 3 3 s1 1 2 2").0, [6.0, 6.0]);
        assert_eq!(last_point("M10 10 q5 5 10 0").0, [20.0, 10.0]);
        assert_eq!(last_point("M10 10 q5 5 10 0 t10 0").0, [30.0, 10.0]);
        assert_eq!(last_point("M10 10 Q15 15 20 10 T40 10").0, [40.0, 10.0]);
        assert_eq!(last_point("M0 0 C1 1 2 2 3 3 S5 5 9 9").0, [9.0, 9.0]);
    }

    #[test]
    fn path_implicit_repetition_of_c() {
        let (p, warnings) = last_point("M0 0 C0 0 0 0 5 5 0 0 0 0 9 9");
        assert_eq!(p, [9.0, 9.0]);
        assert_eq!(
            warnings,
            vec!["page 1 : 1 courbe approchée par des segments".to_string()]
        );
    }

    /// U26 : la borne d'objets compte les traits d'un `path`, pas le `path` seul.
    #[test]
    fn path_with_more_than_max_objects_subpaths_is_too_big() {
        let d = "M0 0L1 1".repeat(crate::board::MAX_OBJECTS + 1);
        let xml = notebook(&format!(r#"<path d="{d}" fill="none"/>"#));
        assert!(matches!(
            read_svg(xml.as_bytes(), Dialect::Notebook, 1),
            Err(BoardError::TooBig)
        ));
    }

    /// La tokenisation s'arrête à la borne : plus de `2 * MAX_POINTS` nombres ne peuvent pas tenir en `MAX_POINTS` points.
    #[test]
    fn path_tokens_stop_past_the_point_bound() {
        let d = format!(
            "M0 0{}",
            " 1".repeat(2 * crate::board::MAX_POINTS as usize + 1)
        );
        assert!(path_tokens(&d).is_none());
        let ok = format!("M0 0{}", " 1".repeat(1000));
        assert_eq!(path_tokens(&ok).map(|t| t.len()), Some(1003));
    }

    /// D8 : `path` lu dans les trois dialectes (fin de l'arbitrage F1) ; courbes aplaties et avouées (H2-6).
    #[test]
    fn iwb_and_ubz_paths_are_read() {
        let (pages, warnings) = read(&iwb(r#"<svg:path d="M0 0 L10 10"/>"#, ""), Dialect::Iwb, 1);
        assert_eq!(
            pages[0].items,
            vec![Item::Stroke {
                m: S2,
                color: [0, 0, 0],
                width: 1.0,
                points: vec![[0.0, 0.0, 1.0], [10.0, 10.0, 1.0]]
            }]
        );
        assert!(warnings.is_empty(), "{warnings:?}");
        let ubz = r##"<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1920 1080"><path d="M0 0 L10 10" fill="none" stroke="#000000"/><path d="M0 0 C0 10 10 10 10 0 Z" fill="#00ff00"/></svg>"##;
        let (pages, warnings) = read(ubz, Dialect::Ubz, 1);
        assert_eq!(pages[0].items.len(), 2);
        assert!(
            matches!(&pages[0].items[1], Item::Polygon { fill: Some([0, 255, 0]), points, .. } if points.len() == 9),
            "{:?}",
            pages[0].items
        );
        assert_eq!(
            warnings,
            vec!["page 1 : 1 courbe approchée par des segments".to_string()]
        );
    }

    #[test]
    fn notebook_full_size_rect_is_background() {
        let (pages, warnings) = nb(
            r##"<rect width="100%" height="100%" fill="#00ff00"/><rect x="0" y="0" width="100%" height="100%" fill="#0000ff"/>"##,
        );
        assert_eq!(pages[0].background, Some([0, 255, 0]));
        assert!(pages[0].items.is_empty(), "{:?}", pages[0].items);
        assert!(warnings.is_empty(), "{warnings:?}");
    }

    /// Comparaisons de dialecte de T3 : en `Notebook`, pas de trait à pression (propre à OpenBoard), premier `rect`
    /// couvrant = fond comme en `.ubz`, aucun avertissement de fond IWB.
    #[test]
    fn notebook_dialect_checks_follow_ubz_background_not_pressure() {
        let (pages, warnings) = nb(
            r##"<g fill="#ffffff"><polygon points="100,100 200,100 200,110 100,110"/><polygon points="200,98 300,98 300,112 200,112"/></g>"##,
        );
        assert_eq!(
            pages[0].items,
            vec![Item::Group(vec![
                rect_item(
                    100.0,
                    100.0,
                    200.0,
                    110.0,
                    [255, 255, 255],
                    1.0,
                    Some([255, 255, 255])
                ),
                rect_item(
                    200.0,
                    98.0,
                    300.0,
                    112.0,
                    [255, 255, 255],
                    1.0,
                    Some([255, 255, 255])
                ),
            ])]
        );
        assert!(warnings.is_empty(), "{warnings:?}");
        let (pages, warnings) = nb(
            r##"<rect x="0" y="0" width="800" height="600" fill="#123456"/><rect width="5" height="5" fill="#ff0000"/>"##,
        );
        assert_eq!(pages[0].background, Some([0x12, 0x34, 0x56]));
        assert_eq!(pages[0].items.len(), 1);
        assert!(warnings.is_empty(), "{warnings:?}");
        let (pages, warnings) = nb(r##"<rect width="5" height="5" fill="#ff0000"/>"##);
        assert_eq!(pages[0].background, None);
        assert_eq!(pages[0].items.len(), 1);
        assert!(warnings.is_empty(), "{warnings:?}");
    }

    #[test]
    fn notebook_xbk_transform_is_ignored() {
        let (pages, _) = nb(
            r##"<rect x="0" y="0" width="10" height="10" fill="#ff0000" transform="translate(10,0)" xbk_transform="translate(999,0)"/>"##,
        );
        match &pages[0].items[..] {
            [Item::Shape { m, .. }] => assert!((m[4] - 24.0).abs() < 1e-3 && m[5] == 0.0, "{m:?}"),
            other => panic!("{other:?}"),
        }
    }

    #[test]
    fn notebook_justification_is_text_align() {
        let aligns = |pages: &[Page]| -> Vec<Align> {
            pages[0]
                .items
                .iter()
                .map(|i| match i {
                    Item::Text { align, .. } => *align,
                    other => panic!("{other:?}"),
                })
                .collect()
        };
        let (pages, warnings) = nb(
            r#"<text x="0" y="20" justification="center">a</text><text x="0" y="40" justification="Right">b</text>"#,
        );
        assert_eq!(aligns(&pages), vec![Align::Center, Align::Right]);
        assert!(warnings.is_empty(), "{warnings:?}");
        let (pages, warnings) = nb(
            r#"<text x="0" y="20" justification="left">a</text><text x="0" y="40" text-align="left" justification="right">b</text>"#,
        );
        assert_eq!(aligns(&pages), vec![Align::Start, Align::Start]);
        assert!(warnings.is_empty(), "{warnings:?}");
        let (pages, warnings) = nb(r#"<text x="0" y="20" justification="justify">a</text>"#);
        assert_eq!(aligns(&pages), vec![Align::Start]);
        assert_eq!(
            warnings,
            vec!["page 1 : 1 alignement de texte non lu".to_string()]
        );
        // Propre au dialecte SMART.
        let (pages, warnings) = read(
            &iwb(
                r#"<svg:textarea x="0" y="0" justification="center">a</svg:textarea>"#,
                "",
            ),
            Dialect::Iwb,
            1,
        );
        assert_eq!(aligns(&pages), vec![Align::Start]);
        assert!(warnings.is_empty(), "{warnings:?}");
    }

    /// S1 : texte gras à `tspan` imbriqués.
    #[test]
    fn notebook_tspans_nested_keep_bold() {
        let (pages, _) =
            nb(r#"<text x="0" y="20"><tspan font-weight="bold">a<tspan>b</tspan></tspan></text>"#);
        match &pages[0].items[..] {
            [Item::Text { spans, .. }] => assert_eq!(
                spans,
                &vec![Span {
                    text: "ab".into(),
                    bold: true,
                    ..Span::default()
                }]
            ),
            other => panic!("{other:?}"),
        }
    }

    fn href_of(it: &Item) -> &str {
        match it {
            Item::Image { href, .. } => href,
            other => panic!("{other:?}"),
        }
    }

    /// S1 et S3 : `%XX` décodés avant les contrôles (`%2e%2e` reste hors de l'archive) ; `+` gardé ; SMART seul.
    #[test]
    fn notebook_image_href_is_percent_decoded() {
        let img =
            |h: &str| format!(r#"<image xlink:href="{h}" x="0" y="0" width="10" height="10"/>"#);
        let (pages, warnings) = nb(&format!(
            "{}{}{}",
            img("images/a%20b[1].png"),
            img("images/a+b.png"),
            img("images/%2e%2e/%2E%2E/x.png")
        ));
        let it = &pages[0].items;
        assert_eq!(it.len(), 2);
        assert_eq!(href_of(&it[0]), "images/a b[1].png");
        assert_eq!(href_of(&it[1]), "images/a+b.png");
        assert_eq!(
            warnings,
            vec!["page 1 : 1 image distante ou hors de l'archive non chargée".to_string()]
        );
        let (pages, _) = read(
            &iwb(
                r#"<svg:image xlink:href="images/a%20b.png" x="0" y="0" width="10" height="10"/>"#,
                "",
            ),
            Dialect::Iwb,
            1,
        );
        assert_eq!(href_of(&pages[0].items[0]), "images/a%20b.png");
    }

    #[test]
    fn percent_decode_keeps_short_and_invalid_sequences() {
        assert_eq!(percent_decode("a%20b"), "a b");
        assert_eq!(percent_decode("%C3%A9t%C3%A9"), "été");
        assert_eq!(percent_decode("fin%2"), "fin%2");
        assert_eq!(percent_decode("fin%"), "fin%");
        assert_eq!(percent_decode("%zz%2g"), "%zz%2g");
        assert_eq!(percent_decode("a+b"), "a+b");
        // UTF-8 invalide : chaîne gardée telle quelle.
        assert_eq!(percent_decode("x%FF.png"), "x%FF.png");
    }

    /// S1 : Flash dit comme tel ; les autres objets SMART restent d'un type non lu.
    #[test]
    fn notebook_flash_is_warned() {
        let (pages, warnings) = nb(
            r#"<flash x="0" y="0" width="10" height="10"/><scrollingText/><hr/><persistenceData/>"#,
        );
        assert!(pages[0].items.is_empty());
        assert_eq!(
            warnings,
            vec![
                "page 1 : 1 animation Flash non lue".to_string(),
                "page 1 : 3 éléments d'un type non lu".to_string()
            ]
        );
    }

    /// S3 : DTD externe, entité inconnue et script : lecture faite, rien de résolu ni de rendu.
    #[test]
    fn notebook_doctype_script_and_external_entity() {
        let xml = format!(
            "<?xml version=\"1.0\"?>\n<!DOCTYPE svg SYSTEM \"file:///etc/passwd\">\n{}",
            notebook(r#"<script>alert(1)</script><text x="0" y="20">avant &e; après</text>"#)
        );
        let l = read_svg(xml.as_bytes(), Dialect::Notebook, 1).expect("lecture");
        assert_eq!(
            l.warnings,
            [
                "1 déclaration DOCTYPE ignorée",
                "1 entité inconnue ignorée",
                "page 1 : 1 programme ignoré"
            ]
            .map(String::from)
        );
        assert!(!l
            .texts
            .iter()
            .any(|t| t.contains("alert") || t.contains("root")));
        match &parse(&l).expect("liste")[0].items[..] {
            [Item::Text { spans, .. }] => assert_eq!(spans[0].text, "avant après"),
            other => panic!("{other:?}"),
        }
    }

    /// OG93 : texte SMART fabriqué sur le patron du corpus (`Maths_Shape_behind_the_box`) : boîte `editwidth` ×
    /// `editheight` à l'origine du `transform`, un paragraphe par `tspan justification`, une ligne par `y` des
    /// `tspan` feuilles, taille des segments.
    const SMART_TEXT: &str = r##"<text transform="translate(30,417)" editwidth="146.00" editheight="89.36"><tspan justification="center" bullet="0"><tspan><tspan x="24.50" y="22.14" textLength="97.37" font-family="Sassoon" font-size="24.17" font-weight="bold" fill="#000000">it has no</tspan></tspan></tspan><tspan justification="center" bullet="0"><tspan><tspan x="30.00" y="53.18" font-family="Sassoon" font-size="24.17" font-weight="bold" fill="#000000">straight </tspan></tspan><tspan><tspan x="46.00" y="84.23" font-family="Sassoon" font-size="24.17" font-weight="bold" fill="#000000">sides</tspan></tspan></tspan></text>"##;

    #[test]
    fn notebook_text_box_lines_size_and_justification() {
        let (pages, warnings) = nb(SMART_TEXT);
        assert!(warnings.is_empty(), "{warnings:?}");
        assert_eq!(
            pages[0].items,
            vec![Item::Text {
                m: compose(&S24, &[1.0, 0.0, 0.0, 1.0, 30.0, 417.0]),
                x: 0.0,
                y: 0.0,
                w: 146.0,
                h: 89.36,
                size: 24.17,
                color: BLACK,
                spans: vec![Span {
                    text: "it has no\nstraight\nsides".into(),
                    bold: true,
                    size: Some(24.17),
                    color: Some(BLACK),
                    font: Some("Sassoon".into()),
                    ..Span::default()
                }],
                align: Align::Center,
                spacing: Spacing::default(),
            }]
        );
    }

    /// OG93 : deux segments sur la même ligne (même `y`) restent sur une ligne ; deux justifications différentes :
    /// la première vaut pour la boîte, l'écart est dit.
    #[test]
    fn notebook_text_same_line_runs_and_mixed_justification() {
        let (pages, warnings) = nb(
            r##"<text editwidth="200" editheight="40"><tspan justification="right"><tspan><tspan x="0" y="20" font-size="20">a </tspan><tspan x="10" y="20" font-size="20" font-weight="bold">b</tspan></tspan></tspan><tspan justification="left"><tspan><tspan x="0" y="44" font-size="20">c</tspan></tspan></tspan></text>"##,
        );
        match &pages[0].items[..] {
            [Item::Text {
                spans, align, size, ..
            }] => {
                let text: String = spans.iter().map(|s| s.text.as_str()).collect();
                assert_eq!(text, "a b\nc");
                assert_eq!(*align, Align::Right);
                assert_eq!(*size, 20.0);
            }
            other => panic!("{other:?}"),
        }
        assert_eq!(
            warnings,
            vec!["page 1 : 1 alignement de texte non lu".to_string()]
        );
    }

    /// OG93 : le calque `foreground` de SMART n'est pas un groupe : ses enfants sont des objets de la page ; un
    /// `g class="group"` (groupe fait dans SMART) reste un groupe ; hors du dialecte SMART, le calque reste un groupe.
    #[test]
    fn notebook_layers_are_not_groups() {
        let body = r##"<g class="foreground"><rect x="1" y="1" width="5" height="5" fill="#ff0000"/><g class="group"><rect x="10" y="10" width="5" height="5" fill="#00ff00"/><rect x="20" y="20" width="5" height="5" fill="#0000ff"/></g><ellipse cx="50" cy="50" rx="5" ry="5" fill="#000000"/></g>"##;
        let (pages, warnings) = nb(body);
        assert!(warnings.is_empty(), "{warnings:?}");
        assert!(
            matches!(&pages[0].items[..], [Item::Shape { .. }, Item::Group(g), Item::Shape { .. }] if g.len() == 2),
            "{:?}",
            pages[0].items
        );
        let (pages, _) = read(
            &format!(
                r#"<svg xmlns="http://www.w3.org/2000/svg" width="800" height="600">{}</svg>"#,
                body
            ),
            Dialect::Ubz,
            1,
        );
        assert!(
            matches!(&pages[0].items[..], [Item::Group(g)] if g.len() == 3),
            "{:?}",
            pages[0].items
        );
    }

    /// OG93 : fond image d'une page SMART : image du calque `background` qui couvre la page, ou image à 100 % ;
    /// une image qui couvre la page hors du calque de fond reste un objet modifiable.
    #[test]
    fn notebook_background_image_is_the_page_backdrop() {
        let (pages, warnings) = nb(
            r##"<rect width="100%" height="100%" fill="#ffff80"/><g class="background"><image x="0" y="0" width="800" height="600" xlink:href="images/fond%201.png"/></g><g class="foreground"><image x="10" y="10" width="80" height="60" xlink:href="images/a.png"/></g>"##,
        );
        assert!(warnings.is_empty(), "{warnings:?}");
        assert_eq!(pages[0].background, Some([0xff, 0xff, 0x80]));
        assert_eq!(pages[0].backdrop.as_deref(), Some("images/fond 1.png"));
        assert!(
            matches!(&pages[0].items[..], [Item::Image { href, .. }] if href == "images/a.png"),
            "{:?}",
            pages[0].items
        );
        let (pages, warnings) =
            nb(r##"<image width="100%" height="100%" xlink:href="images/f.jpg"/>"##);
        assert!(warnings.is_empty(), "{warnings:?}");
        assert_eq!(pages[0].backdrop.as_deref(), Some("images/f.jpg"));
        assert!(pages[0].items.is_empty(), "{:?}", pages[0].items);
        let (pages, _) =
            nb(r##"<image x="0" y="0" width="800" height="600" xlink:href="images/f.jpg"/>"##);
        assert_eq!(pages[0].backdrop, None);
        assert_eq!(pages[0].items.len(), 1);
        // Image de fond distante ou d'un format non lu : avis de l'image, aucun fond.
        let (pages, warnings) = nb(
            r##"<g class="background"><image width="800" height="600" xlink:href="http://exemple.org/f.png"/></g>"##,
        );
        assert_eq!(pages[0].backdrop, None);
        assert_eq!(warnings.len(), 1, "{warnings:?}");
    }

    /// OI9 : forme réelle du fond SMART (140 vrais `.notebook`) : `rect` rempli par `url(#motif)`, motif qui contient
    /// l'image. L'image devient le fond de la page, jamais un rectangle noir plein.
    #[test]
    fn notebook_pattern_fill_is_the_page_backdrop() {
        let body = r##"<g class="protected"><defs><pattern id="TopLeftPattern" patternUnits="userSpaceOnUse" x="0" y="0" width="0" height="0"><g class="group"><image transform="rotate(0.00,400.00,300.00)" x="0.00" y="0.00" width="800.00" height="600.00" xlink:href="images/image1.jpeg"/></g></pattern></defs><rect fill="url(#TopLeftPattern)" stroke="none" x="0" y="0" width="800" height="600"/></g><g class="foreground"><text><tspan><tspan x="1" y="28" font-size="28" fill="#000000">Satire</tspan></tspan></text></g>"##;
        let (pages, warnings) = nb(body);
        assert!(warnings.is_empty(), "{warnings:?}");
        assert_eq!(pages[0].backdrop.as_deref(), Some("images/image1.jpeg"));
        assert_eq!(pages[0].background, None);
        assert!(
            matches!(&pages[0].items[..], [Item::Text { .. }]),
            "{:?}",
            pages[0].items
        );
    }

    /// OI63 : fond SMART réel (131 pages d'OH89, `ia-045`) : `rect` pleine page rempli par `url(#dégradé)`. Il devient une
    /// forme pleine page à dégradé (repère du tableau), jamais l'avis « fond à motif ».
    #[test]
    fn notebook_gradient_rect_is_a_gradient_shape() {
        let body = r##"<defs><linearGradient id="56" x1="0%" y1="0%" x2="0%" y2="100%" st_lgmode="1"><stop offset="0%" style="stop-color:rgb(125,158,192);stop-opacity:1.000000"/><stop offset="100%" style="stop-color:rgb(192,192,192);stop-opacity:1.000000"/></linearGradient></defs><rect x="0" y="0" width="100%" height="100%" style="fill:url(#56)"/>"##;
        let (pages, warnings) = nb(body);
        assert!(warnings.is_empty(), "{warnings:?}");
        assert_eq!(pages[0].background, None);
        let k = PAGE_WIDTH / 800.0;
        assert_eq!(
            pages[0].items,
            vec![Item::Shape {
                kind: ShapeKind::Rect,
                m: [k, 0.0, 0.0, k, 0.0, 0.0],
                x0: 0.0,
                y0: 0.0,
                x1: 800.0,
                y1: 600.0,
                color: [125, 158, 192],
                width: GRADIENT_HAIRLINE,
                fill: Some([125, 158, 192]),
                gradient: Some(Gradient {
                    radial: false,
                    m: [800.0 * k, 0.0, 0.0, 600.0 * k, 0.0, 0.0],
                    geo: [0.0, 0.0, 0.0, 0.0, 1.0, 0.0],
                    stops: vec![(0.0, [125, 158, 192]), (1.0, [192, 192, 192])],
                }),
            }]
        );
    }

    /// OS5 (R5-1) : un remplissage que le lecteur ne comprend pas n'est jamais noir : vide, avec un avis ; une hachure
    /// SMART prend sa couleur moyenne sur toute forme ; les noms de couleur SVG et `rgba(…)` sont lus.
    #[test]
    fn unreadable_fill_is_never_black() {
        let hatch = r##"<defs><pattern id="P" st_hbfgcolor="#000000" st_hbbkcolor="#ffffff" st_hbstyle="12"/></defs>"##;
        for body in [
            r##"<ellipse cx="60" cy="45" rx="50" ry="25" fill="url(#P)" stroke="#ff0000"/>"##,
            r##"<polygon points="0,0 50,0 25,40" fill="url(#P)" stroke="#ff0000"/>"##,
            r##"<path d="M 0 0 L 50 0 L 25 40 Z" fill="url(#P)" stroke="#ff0000"/>"##,
        ] {
            let (pages, warnings) = nb(&format!("{hatch}{body}"));
            assert!(
                matches!(&pages[0].items[..], [Item::Shape { fill, .. } | Item::Polygon { fill, .. }] if *fill == Some([128, 128, 128])),
                "{body} : {:?}",
                pages[0].items
            );
            assert_eq!(
                warnings,
                ["page 1 : 1 hachure rendue par sa couleur moyenne"]
            );
        }
        let one = |attrs: &str| {
            let body = format!(r##"<svg:rect width="10" height="10" {attrs}/>"##);
            let (mut pages, warnings) = read(&iwb(&body, ""), Dialect::Iwb, 1);
            (pages.remove(0).items, warnings)
        };
        for attrs in [
            r#"fill="hsl(10,20%,30%)""#,
            r##"fill="url(#g)""##,
            r#"fill="bogus""#,
        ] {
            let (got, warnings) = one(attrs);
            assert!(
                matches!(&got[..], [Item::Shape { fill: None, .. }]),
                "{attrs} : {got:?}"
            );
            assert_eq!(
                warnings,
                ["page 1 : 1 remplissage non lu (laissé vide)"],
                "{attrs}"
            );
        }
        for (attrs, want) in [
            (r#"fill="lightblue""#, [173, 216, 230]),
            (r#"fill="DarkRed""#, [139, 0, 0]),
            (r#"fill="rgba(1,2,3,1)""#, [1, 2, 3]),
            (r#"fill="currentColor""#, [0, 0, 0]),
        ] {
            let (got, warnings) = one(attrs);
            assert!(
                matches!(&got[..], [Item::Shape { fill: Some(c), .. }] if *c == want),
                "{attrs} : {got:?}"
            );
            assert!(warnings.is_empty(), "{attrs} : {warnings:?}");
        }
        for attrs in [
            r#"fill="none" stroke="none""#,
            r#"fill="red" fill-opacity="0" stroke="none""#,
            r#"fill="none" stroke="red" stroke-width="0""#,
        ] {
            assert!(one(attrs).0.is_empty(), "forme invisible : {attrs}");
        }
    }

    /// OS14 : un trait (`line`, `polyline`) au contour invisible n'est pas un trait noir ; un texte peint en transparence,
    /// gardé opaque, le dit.
    #[test]
    fn invisible_lines_and_faded_text() {
        for attrs in [
            r#"stroke="none""#,
            r##"stroke="#ff000000""##,
            r#"stroke="red" stroke-opacity="0""#,
            r#"stroke="red" stroke-width="0""#,
        ] {
            for body in [
                format!(r#"<svg:line x2="50" {attrs}/>"#),
                format!(r#"<svg:polyline points="0,0 50,0 50,20" fill="none" {attrs}/>"#),
            ] {
                let (pages, _) = read(&iwb(&body, ""), Dialect::Iwb, 1);
                assert!(pages[0].items.is_empty(), "{body}");
            }
        }
        // Sans `fill="none"`, le `polyline` reste un trait (D9).
        for fill in ["", r#"fill="url(#absent)""#] {
            let body = format!(r#"<svg:polyline points="0,0 50,0 50,20" stroke="none" {fill}/>"#);
            let (pages, _) = read(&iwb(&body, ""), Dialect::Iwb, 1);
            assert_eq!(pages[0].items.len(), 1, "{body}");
        }
        for body in [
            r#"<svg:text x="0" y="20"><svg:tspan fill-opacity="0.5">a</svg:tspan></svg:text>"#,
            r#"<svg:text x="0" y="20"><svg:tspan><svg:tspan opacity="0.5">a</svg:tspan></svg:tspan></svg:text>"#,
        ] {
            let (_, warnings) = read(&iwb(body, ""), Dialect::Iwb, 1);
            assert_eq!(warnings, ["page 1 : 1 transparence non gardée"], "{body}");
        }
        for attrs in [
            r#"fill="red" fill-opacity="0.5""#,
            r##"fill="#ff000080""##,
            r#"fill="rgba(255,0,0,0.5)""#,
        ] {
            let body = format!(r#"<svg:text x="0" y="20" {attrs}>a</svg:text>"#);
            let (_, warnings) = read(&iwb(&body, ""), Dialect::Iwb, 1);
            assert_eq!(warnings, ["page 1 : 1 transparence non gardée"], "{attrs}");
        }
    }

    /// OS5 (R5-3) : l'opacité écrite par le fichier est lue (surligneur d'OpenBoard : `polygon` à `fill-opacity`, trait à
    /// `stroke-opacity`, groupe de polygones) ; une seule opacité par objet : celle du fond, avec un avis si le contour en
    /// montrait une autre.
    #[test]
    fn opacity_is_read() {
        let fade = |body: &str| {
            let (pages, warnings) = read(&iwb(body, ""), Dialect::Iwb, 1);
            let got = match &pages[0].items[..] {
                [Item::Faded(o, _)] => *o,
                [_] => 100,
                other => panic!("{body} : {other:?}"),
            };
            (got, warnings.len())
        };
        for (attrs, want) in [
            (r#"fill="red" fill-opacity="0.5""#, (50, 0)),
            (r#"fill="red" fill-opacity="50%""#, (50, 0)),
            (r#"fill="rgba(255,0,0,0.25)""#, (25, 0)),
            (r##"fill="#ffff0080""##, (50, 0)),
            (r#"fill="red" opacity="0.5" fill-opacity="0.5""#, (25, 0)),
            (r#"fill="none" stroke="red" stroke-opacity="0.3""#, (30, 0)),
            // OpenBoard : contour de la couleur du fond, d'opacité retouchée contre l'anticrénelage.
            (
                r##"fill="#ffff00" fill-opacity="0.50" stroke="#ffff00" stroke-width="1" stroke-opacity="0.08""##,
                (50, 0),
            ),
            (r#"fill="red" fill-opacity="0.5" stroke="blue""#, (50, 1)),
            (r#"fill="red" stroke="blue" stroke-opacity="0.5""#, (100, 1)),
            (r#"fill="red" opacity="0""#, (100, 0)),
            (r#"fill="red" fill-opacity="0""#, (100, 0)), // contour seul (D9)
            (r#"fill="red" fill-opacity="1""#, (100, 0)),
        ] {
            let body = format!(r#"<svg:polygon points="0,0 50,0 25,40" {attrs}/>"#);
            assert_eq!(fade(&body), want, "{attrs}");
        }
        assert_eq!(
            fade(r#"<svg:polyline points="0,0 50,0" stroke="red" stroke-opacity="0.5"/>"#),
            (50, 0)
        );
        assert_eq!(
            fade(r#"<svg:line x2="50" stroke="red" stroke-opacity="0.5"/>"#),
            (50, 0)
        );
        assert_eq!(
            fade(r#"<svg:g opacity="0.5"><svg:text x="0" y="20">a</svg:text></svg:g>"#),
            (100, 1),
            "texte gardé opaque, dit"
        );
        let (pages, warnings) =
            nb(r#"<image width="100%" height="100%" opacity="0.3" xlink:href="images/a.png"/>"#);
        assert!(pages[0].backdrop.is_some());
        assert_eq!(warnings, ["page 1 : 1 transparence non gardée"]);
        let quad =
            r##"<svg:polygon points="0,0 10,0 10,4 0,4" fill="#ffff00" fill-opacity="0.5"/>"##;
        let xml = iwb(&format!(r#"<svg:g opacity="0.5">{quad}{quad}</svg:g>"#), "");
        let list = read_svg(xml.as_bytes(), Dialect::Iwb, 1).expect("lecture");
        assert!(
            matches!(&items(&xml)[..], [Item::Group(g)] if g.iter().all(|i| matches!(i, Item::Faded(25, _)))),
            "opacité du groupe multipliée"
        );
        assert_eq!(
            parse(&list).map(|p| encode(&p).ops),
            Ok(list.ops),
            "code 19 relu et réécrit"
        );
    }

    /// OI79 : `rect` à dégradé avec `fill-opacity` nul : vide (contour seul), comme un `rect` uni ; pleine page : aucun
    /// fond, aucune forme.
    #[test]
    fn notebook_gradient_rect_with_zero_fill_opacity_is_empty() {
        let defs = r##"<defs><linearGradient id="g"><stop offset="0" stop-color="#ff0000"/><stop offset="1" stop-color="#0000ff"/></linearGradient></defs>"##;
        let (pages, warnings) = nb(&format!(
            r##"{defs}<rect x="10" y="20" width="100" height="50" fill="url(#g)" fill-opacity="0" stroke="#000000"/>"##
        ));
        assert!(warnings.is_empty(), "{warnings:?}");
        assert!(
            matches!(
                &pages[0].items[..],
                [Item::Shape {
                    fill: None,
                    gradient: None,
                    color: [0, 0, 0],
                    width: 1.0,
                    ..
                }]
            ),
            "{:?}",
            pages[0].items
        );
        let (pages, warnings) = nb(&format!(
            r##"{defs}<rect x="0" y="0" width="100%" height="100%" style="fill:url(#g);fill-opacity:0"/>"##
        ));
        assert!(warnings.is_empty(), "{warnings:?}");
        assert!(pages[0].items.is_empty(), "{:?}", pages[0].items);
        assert_eq!(pages[0].background, None);
    }

    /// OI63 : `rect` partiel à dégradé radial (attributs par défaut, `stop-color` en attribut), à sa place.
    #[test]
    fn notebook_radial_gradient_rect_keeps_its_box() {
        let body = r##"<defs><radialGradient id="g"><stop offset="0.25" stop-color="#ff0000"/><stop offset="1" stop-color="#0000ff"/></radialGradient></defs><rect x="10" y="20" width="100" height="50" fill="url(#g)" stroke="#000000" stroke-width="2"/>"##;
        let (pages, warnings) = nb(body);
        assert!(warnings.is_empty(), "{warnings:?}");
        let k = PAGE_WIDTH / 800.0;
        let [Item::Shape {
            x0,
            y0,
            x1,
            y1,
            color,
            fill,
            gradient: Some(g),
            ..
        }] = &pages[0].items[..]
        else {
            panic!("{:?}", pages[0].items);
        };
        assert_eq!((*x0, *y0, *x1, *y1), (10.0, 20.0, 110.0, 70.0));
        assert_eq!((*color, *fill), ([0, 0, 0], Some([255, 0, 0])));
        assert!(g.radial);
        assert_eq!(g.m, [100.0 * k, 0.0, 0.0, 50.0 * k, 10.0 * k, 20.0 * k]);
        assert_eq!(g.geo, [0.5, 0.5, 0.0, 0.5, 0.5, 0.5]);
        assert_eq!(g.stops, vec![(0.25, [255, 0, 0]), (1.0, [0, 0, 255])]);
    }

    /// OI63 : `userSpaceOnUse` : coordonnées écrites lues dans l'espace de la forme ; `x2` absent (100 % de la vue) :
    /// avis, jamais un dégradé faux.
    #[test]
    fn notebook_user_space_gradient() {
        let stops =
            r##"<stop offset="0" stop-color="#ff0000"/><stop offset="1" stop-color="#0000ff"/>"##;
        let body = format!(
            r##"<defs><linearGradient id="g" gradientUnits="userSpaceOnUse" x1="10" y1="0" x2="110" y2="0" gradientTransform="translate(5,0)">{stops}</linearGradient></defs><rect x="10" y="20" width="100" height="50" fill="url(#g)"/>"##
        );
        let (pages, warnings) = nb(&body);
        assert!(warnings.is_empty(), "{warnings:?}");
        let k = PAGE_WIDTH / 800.0;
        let [Item::Shape {
            gradient: Some(g), ..
        }] = &pages[0].items[..]
        else {
            panic!("{:?}", pages[0].items);
        };
        assert_eq!(g.m, [k, 0.0, 0.0, k, 5.0 * k, 0.0]);
        assert_eq!(g.geo, [10.0, 0.0, 0.0, 110.0, 0.0, 0.0]);
        let body = format!(
            r##"<defs><linearGradient id="g" gradientUnits="userSpaceOnUse">{stops}</linearGradient></defs><rect x="10" y="20" width="100" height="50" fill="url(#g)"/>"##
        );
        let (pages, warnings) = nb(&body);
        assert!(pages[0].items.is_empty(), "{:?}", pages[0].items);
        assert_eq!(warnings.len(), 1, "{warnings:?}");
    }

    /// OI63 : dégradé illisible (un seul arrêt) : avis, jamais un rectangle noir.
    #[test]
    fn notebook_unreadable_gradient_is_warned() {
        let body = r##"<defs><linearGradient id="g"><stop offset="0" stop-color="#ff0000"/></linearGradient></defs><rect x="0" y="0" width="100%" height="100%" style="fill:url(#g)"/>"##;
        let (pages, warnings) = nb(body);
        assert!(pages[0].items.is_empty(), "{:?}", pages[0].items);
        assert_eq!(pages[0].background, None);
        assert_eq!(
            warnings,
            vec!["page 1 : 1 fond à motif non lu (fond laissé vide)".to_string()]
        );
    }

    /// OI79 : hachure SMART (`pattern` vide, `st_hbstyle`, fichier `ia-113`, style 17 = 90 % d'encre) : le cœur n'a pas
    /// de motif à pois ; elle devient sa couleur moyenne (fond de page, ou `rect` plein à sa place), avec un avis.
    /// `fill-opacity` nul : aucun remplissage (contour seul, D9), sans avis ; `rect` illisible ou fond déjà posé : aucun
    /// avis « hachure ».
    #[test]
    fn notebook_hatch_is_its_average_color() {
        let defs = r##"<defs><pattern class="st_pattern" id="4000003" patternUnits="userSpaceOnUse" x="0" y="0" width="0" height="0" st_hbfgcolor="#000000" st_hbbkcolor="#ffffff" st_hbstyle="17"/></defs>"##;
        let hatched = vec!["page 1 : 1 hachure rendue par sa couleur moyenne".to_string()];
        let (pages, warnings) = nb(&format!(
            r##"{defs}<rect x="0" y="0" width="100%" height="100%" style="fill:url(#4000003)"/>"##
        ));
        assert!(pages[0].items.is_empty(), "{:?}", pages[0].items);
        assert_eq!(pages[0].background, Some([26, 26, 26]));
        assert_eq!(warnings, hatched);
        let (pages, warnings) = nb(&format!(
            r##"<rect x="0" y="0" width="100%" height="100%" fill="#ffffff"/>{defs}<rect x="10" y="20" width="100" height="50" fill="url(#4000003)"/>"##
        ));
        assert_eq!(warnings, hatched);
        assert_eq!(pages[0].background, Some([255, 255, 255]));
        assert!(
            matches!(
                &pages[0].items[..],
                [Item::Shape {
                    x0: 10.0,
                    y0: 20.0,
                    x1: 110.0,
                    y1: 70.0,
                    fill: Some([26, 26, 26]),
                    gradient: None,
                    ..
                }]
            ),
            "{:?}",
            pages[0].items
        );
        let (pages, warnings) = nb(&format!(
            r##"{defs}<rect x="10" y="20" width="100" height="50" fill="url(#4000003)" fill-opacity="0" stroke="#000000"/>"##
        ));
        assert!(warnings.is_empty(), "{warnings:?}");
        assert!(
            matches!(
                &pages[0].items[..],
                [Item::Shape {
                    fill: None,
                    color: [0, 0, 0],
                    ..
                }]
            ),
            "{:?}",
            pages[0].items
        );
        for body in [
            format!(r##"{defs}<rect x="0" y="0" width="-100" height="50" fill="url(#4000003)"/>"##),
            format!(
                r##"<rect x="0" y="0" width="100%" height="100%" fill="#ffffff"/>{defs}<rect x="0" y="0" width="100%" height="100%" style="fill:url(#4000003)"/>"##
            ),
        ] {
            let (_, warnings) = nb(&body);
            assert!(
                !warnings.iter().any(|w| w.contains("hachure")),
                "{body} {warnings:?}"
            );
        }
    }

    /// OI74 : `ellipse` SMART remplie par `url(#dégradé)` : forme à dégradé dans sa boîte, jamais noire.
    #[test]
    fn notebook_gradient_ellipse_is_a_gradient_shape() {
        let body = r##"<defs><linearGradient id="g" x1="0%" y1="0%" x2="100%" y2="0%"><stop offset="0" stop-color="#ff0000"/><stop offset="1" stop-color="#0000ff"/></linearGradient></defs><ellipse cx="60" cy="45" rx="50" ry="25" style="fill:url(#g)"/>"##;
        let (pages, warnings) = nb(body);
        assert!(warnings.is_empty(), "{warnings:?}");
        let k = PAGE_WIDTH / 800.0;
        assert_eq!(
            pages[0].items,
            vec![Item::Shape {
                kind: ShapeKind::Ellipse,
                m: [k, 0.0, 0.0, k, 0.0, 0.0],
                x0: 10.0,
                y0: 20.0,
                x1: 110.0,
                y1: 70.0,
                color: [255, 0, 0],
                width: GRADIENT_HAIRLINE,
                fill: Some([255, 0, 0]),
                gradient: Some(Gradient {
                    radial: false,
                    m: [100.0 * k, 0.0, 0.0, 50.0 * k, 10.0 * k, 20.0 * k],
                    geo: [0.0, 0.0, 0.0, 1.0, 0.0, 0.0],
                    stops: vec![(0.0, [255, 0, 0]), (1.0, [0, 0, 255])],
                }),
            }]
        );
    }

    /// OI74 : `path` SMART rempli par `url(#dégradé)` : polygone à dégradé dans la boîte du chemin entier ; un
    /// sous-chemin fermé d'axes devient un `rect` à dégradé, avec le même dégradé ; contour écrit gardé.
    #[test]
    fn notebook_gradient_path_is_a_gradient_polygon() {
        let body = r##"<defs><radialGradient id="g"><stop offset="0" stop-color="#00ff00"/><stop offset="1" stop-color="#ffffff"/></radialGradient></defs><path d="M10 20 L110 20 L60 70 z M200 20 L300 20 L300 70 L200 70 z" fill="url(#g)" stroke="#000000" stroke-width="2"/>"##;
        let (pages, warnings) = nb(body);
        assert!(warnings.is_empty(), "{warnings:?}");
        let k = PAGE_WIDTH / 800.0;
        let g = Gradient {
            radial: true,
            m: [290.0 * k, 0.0, 0.0, 50.0 * k, 10.0 * k, 20.0 * k],
            geo: [0.5, 0.5, 0.0, 0.5, 0.5, 0.5],
            stops: vec![(0.0, [0, 255, 0]), (1.0, [255, 255, 255])],
        };
        let [Item::Group(items)] = &pages[0].items[..] else {
            panic!("{:?}", pages[0].items);
        };
        let [Item::Polygon {
            color,
            width,
            fill,
            gradient: Some(g1),
            ..
        }, Item::Shape {
            kind: ShapeKind::Rect,
            fill: f2,
            gradient: Some(g2),
            ..
        }] = &items[..]
        else {
            panic!("{items:?}");
        };
        assert_eq!((*color, *width, *fill), ([0, 0, 0], 2.0, Some([0, 255, 0])));
        assert_eq!(*f2, Some([0, 255, 0]));
        assert_eq!((g1, g2), (&g, &g));
    }

    /// OI74 : `polygon` SMART rempli par `url(#dégradé)` : polygone à dégradé dans sa boîte, comme un `path`.
    #[test]
    fn notebook_gradient_polygon_is_a_gradient_polygon() {
        let body = r##"<defs><linearGradient id="g"><stop offset="0" stop-color="#ff0000"/><stop offset="1" stop-color="#0000ff"/></linearGradient></defs><polygon points="10,20 110,20 60,70" fill="url(#g)"/>"##;
        let (pages, warnings) = nb(body);
        assert!(warnings.is_empty(), "{warnings:?}");
        let k = PAGE_WIDTH / 800.0;
        let [Item::Polygon {
            fill,
            width,
            gradient: Some(g),
            ..
        }] = &pages[0].items[..]
        else {
            panic!("{:?}", pages[0].items);
        };
        assert_eq!((*fill, *width), (Some([255, 0, 0]), GRADIENT_HAIRLINE));
        assert_eq!(g.m, [100.0 * k, 0.0, 0.0, 50.0 * k, 10.0 * k, 20.0 * k]);
    }

    /// OI74 : sous-chemin ouvert d'un `path` à dégradé : trait de l'épaisseur d'`outline` (1), jamais le trait très fin ;
    /// `fill-opacity` nul : aucun remplissage ; chemin vide : rien, sans avis.
    #[test]
    fn notebook_gradient_path_edges() {
        let defs = r##"<defs><linearGradient id="g"><stop offset="0" stop-color="#ff0000"/><stop offset="1" stop-color="#0000ff"/></linearGradient></defs>"##;
        let (pages, warnings) = nb(&format!(
            r##"{defs}<path d="M10 20 L110 20 L60 70 z M200 20 L300 20" fill="url(#g)"/>"##
        ));
        assert!(warnings.is_empty(), "{warnings:?}");
        let [Item::Group(items)] = &pages[0].items[..] else {
            panic!("{:?}", pages[0].items);
        };
        assert!(
            matches!(&items[..], [Item::Polygon { width, .. }, Item::Stroke { width: 1.0, color: [255, 0, 0], .. }] if *width == GRADIENT_HAIRLINE),
            "{items:?}"
        );
        let (pages, warnings) = nb(&format!(
            r##"{defs}<ellipse cx="60" cy="45" rx="50" ry="25" fill="url(#g)" fill-opacity="0" stroke="#000000"/>"##
        ));
        assert!(warnings.is_empty(), "{warnings:?}");
        assert!(
            matches!(
                &pages[0].items[..],
                [Item::Shape {
                    fill: None,
                    gradient: None,
                    width: 1.0,
                    ..
                }]
            ),
            "{:?}",
            pages[0].items
        );
        let (pages, warnings) = nb(&format!(r##"{defs}<path d="" fill="url(#g)"/>"##));
        assert!(
            pages[0].items.is_empty() && warnings.is_empty(),
            "{:?} {warnings:?}",
            pages[0].items
        );
    }

    /// OI74 : dégradé illisible sur `ellipse`, `path` ou `polygon` (un seul arrêt, `userSpaceOnUse` sans coordonnées) : avis, couleur
    /// du premier arrêt, jamais noir ; sans arrêt lisible : forme sans remplissage.
    #[test]
    fn notebook_unreadable_gradient_on_shapes_keeps_first_stop() {
        let one =
            r##"<linearGradient id="g"><stop offset="0" stop-color="#ff0000"/></linearGradient>"##;
        let user = r##"<linearGradient id="g" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#ff0000"/><stop offset="1" stop-color="#0000ff"/></linearGradient>"##;
        for defs in [one, user] {
            for shape in [
                r##"<ellipse cx="60" cy="45" rx="50" ry="25" fill="url(#g)"/>"##,
                r##"<path d="M10 20 L110 20 L60 70 z" fill="url(#g)"/>"##,
                r##"<polygon points="10,20 110,20 60,70" fill="url(#g)"/>"##,
            ] {
                let body = format!("<defs>{defs}</defs>{shape}");
                let (pages, warnings) = nb(&body);
                assert_eq!(
                    warnings,
                    vec!["page 1 : 1 dégradé non lu (première couleur gardée)".to_string()],
                    "{body}"
                );
                match &pages[0].items[..] {
                    [Item::Shape {
                        fill,
                        gradient: None,
                        ..
                    }
                    | Item::Polygon {
                        fill,
                        gradient: None,
                        ..
                    }] => assert_eq!(*fill, Some([255, 0, 0]), "{body}"),
                    other => panic!("{body} {other:?}"),
                }
            }
        }
        let body = r##"<defs><linearGradient id="g"><stop offset="0" stop-color="bleu?"/></linearGradient></defs><ellipse cx="60" cy="45" rx="50" ry="25" fill="url(#g)" stroke="#000000"/>"##;
        let (pages, warnings) = nb(body);
        assert_eq!(warnings.len(), 1, "{warnings:?}");
        assert!(
            matches!(
                &pages[0].items[..],
                [Item::Shape {
                    fill: None,
                    gradient: None,
                    color: [0, 0, 0],
                    ..
                }]
            ),
            "{:?}",
            pages[0].items
        );
    }

    /// OI9 : image du motif plus petite que la page : objet à sa taille et à sa place ; formes du motif : objets.
    #[test]
    fn notebook_pattern_content_keeps_its_size_and_place() {
        let body = r##"<g class="protected"><defs><pattern id="P"><image x="0" y="-1" width="400" height="300" xlink:href="images/a.png"/><path d="M10 10 L50 10 L50 50 z" fill="#ffffff" stroke="#000000"/></pattern></defs><rect fill="url(#P)" x="0" y="0" width="795" height="631"/></g>"##;
        let (pages, warnings) = nb(body);
        assert!(warnings.is_empty(), "{warnings:?}");
        assert_eq!(pages[0].backdrop, None);
        let flat = format!("{:?}", pages[0].items);
        assert!(flat.contains("images/a.png"), "{flat}");
        assert!(!flat.contains("Shape { kind: Rect"), "{flat}");
    }

    /// OI9 : motif absent, vide ou qui se cite lui-même : avis, fond laissé vide, jamais un rectangle noir.
    #[test]
    fn notebook_unreadable_pattern_is_warned_never_black() {
        for body in [
            r##"<rect fill="url(#absent)" x="0" y="0" width="800" height="600"/>"##,
            r##"<defs><pattern id="P"></pattern></defs><rect fill="url(#P)" x="0" y="0" width="800" height="600"/>"##,
            r##"<defs><pattern id="P"><rect fill="url(#P)" x="0" y="0" width="10" height="10"/></pattern></defs><rect fill="url(#P)" x="0" y="0" width="800" height="600"/>"##,
            r##"<defs><pattern id="P"><desc/></pattern></defs><rect fill="url(#P)" x="0" y="0" width="800" height="600"/>"##,
        ] {
            let (pages, warnings) = nb(body);
            assert!(pages[0].items.is_empty(), "{body} {:?}", pages[0].items);
            assert_eq!(pages[0].background, None, "{body}");
            assert_eq!(pages[0].backdrop, None, "{body}");
            assert_eq!(
                warnings,
                vec!["page 1 : 1 fond à motif non lu (fond laissé vide)".to_string()],
                "{body}"
            );
        }
    }

    /// OI9 (seconde relecture) : un motif Q cité depuis un motif P n'est pas lu là (avis), et reste au fond qui le cite.
    #[test]
    fn notebook_pattern_cited_from_a_pattern_stays_for_the_page() {
        let defs = r##"<defs><pattern id="P"><rect fill="url(#Q)" x="0" y="0" width="10" height="10"/><image x="1" y="1" width="5" height="5" xlink:href="images/p.png"/></pattern><pattern id="Q"><image x="0" y="0" width="800" height="600" xlink:href="images/q.png"/></pattern></defs>"##;
        let body = format!(
            r##"{defs}<rect fill="url(#P)" x="0" y="0" width="20" height="20"/><rect fill="url(#Q)" x="0" y="0" width="800" height="600"/>"##
        );
        let (pages, warnings) = nb(&body);
        assert_eq!(pages[0].backdrop.as_deref(), Some("images/q.png"));
        assert_eq!(
            warnings,
            vec!["page 1 : 1 fond à motif non lu (fond laissé vide)".to_string()]
        );
    }

    /// OI9 (relecture) : un motif cité par mille `rect` n'est lu qu'une fois par page (coût linéaire) ; les autres
    /// citations donnent l'avis, jamais un rectangle noir.
    #[test]
    fn notebook_pattern_is_read_once_per_page() {
        let image = r##"<image x="5" y="5" width="10" height="10" xlink:href="images/a.png"/>"##;
        let rects = r##"<rect fill="url(#P)" x="0" y="0" width="20" height="20"/>"##.repeat(1000);
        let (pages, warnings) = nb(&format!(
            r#"<defs><pattern id="P">{image}</pattern></defs>{rects}"#
        ));
        assert_eq!(pages[0].items.len(), 1, "{:?}", pages[0].items);
        assert_eq!(
            warnings,
            vec!["page 1 : 999 fonds à motif non lus (fonds laissés vides)".to_string()]
        );
    }

    /// OG93 : une ligne SMART plus longue que `editwidth` (police de repli plus large) élargit la boîte au lieu d'être
    /// repliée ; centrée, la boîte garde son centre ; à droite, son bord droit.
    #[test]
    fn notebook_text_box_widens_to_its_longest_line() {
        let text = |j: &str| {
            format!(
                r##"<text editwidth="100" editheight="60"><tspan justification="{j}"><tspan><tspan x="0" y="50" font-size="50">The Bottle</tspan></tspan></tspan></text>"##
            )
        };
        let boxes: Vec<(f32, f32)> = ["left", "center", "right"]
            .iter()
            .map(|j| match &nb(&text(j)).0[0].items[..] {
                [Item::Text { x, w, .. }] => (*x, *w),
                other => panic!("{other:?}"),
            })
            .collect();
        assert_eq!(boxes, vec![(0.0, 300.0), (-100.0, 300.0), (-200.0, 300.0)]);
    }

    /// OG93 (relecture) : un `rect` qui couvre la page en tête du calque de premier plan reste un objet ; en tête du
    /// calque de fond, il est la couleur de fond.
    #[test]
    fn notebook_covering_rect_is_background_only_in_the_background_layer() {
        let rect = r##"<rect x="0" y="0" width="800" height="600" fill="#123456"/>"##;
        let (pages, _) = nb(&format!(r#"<g class="foreground">{rect}</g>"#));
        assert_eq!(pages[0].background, None);
        assert_eq!(pages[0].items.len(), 1);
        let (pages, _) = nb(&format!(r#"<g class="background">{rect}</g>"#));
        assert_eq!(pages[0].background, Some([0x12, 0x34, 0x56]));
        assert!(pages[0].items.is_empty());
    }

    fn ubz_page(body: &str) -> String {
        format!(
            r##"<svg xmlns="http://www.w3.org/2000/svg" xmlns:ub="http://uniboard.mnemis.com/document" viewBox="0 0 1920 1080">{body}</svg>"##
        )
    }

    #[test]
    fn ub_curtain_is_read_as_page_curtain() {
        let (pages, warnings) = read(
            &ubz_page(r#"<ub:curtain x="960" y="540" width="1920" height="540"/>"#),
            Dialect::Ubz,
            1,
        );
        assert_eq!(
            pages[0].curtain,
            Some([Some(270.0), Some(810.0), None, None])
        );
        assert!(
            !warnings.iter().any(|w| w.contains("rideau")),
            "{warnings:?}"
        );
    }

    #[test]
    fn ub_curtain_full_page_has_no_edge() {
        let (pages, _) = read(
            &ubz_page(r#"<ub:curtain x="960" y="540" width="1921" height="1081"/>"#),
            Dialect::Ubz,
            1,
        );
        assert_eq!(pages[0].curtain, Some([None, None, None, None]));
    }

    #[test]
    fn ub_curtain_second_one_is_warned() {
        let body = r#"<ub:curtain x="960" y="540" width="1920" height="540"/><ub:curtain x="100" y="100" width="50" height="50"/>"#;
        let (pages, warnings) = read(&ubz_page(body), Dialect::Ubz, 1);
        assert_eq!(
            pages[0].curtain,
            Some([Some(270.0), Some(810.0), None, None])
        );
        assert_eq!(warnings, vec!["page 1 : 1 rideau non lu".to_string()]);
    }

    #[test]
    fn ub_curtain_turned_is_warned() {
        let (pages, warnings) = read(
            &ubz_page(
                r#"<ub:curtain x="960" y="540" width="400" height="300" transform="rotate(10)"/>"#,
            ),
            Dialect::Ubz,
            1,
        );
        assert_eq!(pages[0].curtain, None);
        assert_eq!(warnings, vec!["page 1 : 1 rideau non lu".to_string()]);
    }

    /// R5-4 : Qt écrit l'alignement en attribut (`<p align="center">`) : lu pour la boîte entière.
    #[test]
    fn qt_align_attribute_is_read() {
        let one = |p: &str| -> (Align, bool) {
            let html = format!("&lt;body&gt;{p}&lt;/body&gt;");
            let xml = ubz_page(&format!(
                r#"<foreignObject ub:type="text" x="0" y="0" width="100" height="20"><itemTextContent>{html}</itemTextContent></foreignObject>"#
            ));
            let (pages, warnings) = read(&xml, Dialect::Ubz, 1);
            let Item::Text { align, .. } = &pages[0].items[0] else {
                panic!("texte attendu");
            };
            (
                *align,
                warnings
                    .join(" ")
                    .contains("mise en forme de texte réduite"),
            )
        };
        assert_eq!(
            one(r#"&lt;p align="center"&gt;a&lt;/p&gt;"#),
            (Align::Center, false)
        );
        assert_eq!(
            one(r#"&lt;p align="right"&gt;a&lt;/p&gt;"#),
            (Align::Right, false)
        );
        assert_eq!(
            one(r#"&lt;p align="justify"&gt;a&lt;/p&gt;"#),
            (Align::Justify, false)
        );
        assert_eq!(
            one(r#"&lt;p align="center"&gt;a&lt;/p&gt;&lt;p&gt;b&lt;/p&gt;"#),
            (Align::Center, true)
        );
    }

    /// R5-5 : un objet que `parse` refuserait saute seul, le fichier reste lu.
    #[test]
    fn out_of_bounds_objects_skip_the_object_only() {
        let rect = r#"<rect x="5" y="5" width="2" height="2" fill="none" stroke="black"/>"#;
        let mut bad = Vec::new();
        let mut ok = |name: &str, body: &str, dialect: Dialect| {
            let xml = ubz_page(&format!("{body}{rect}"));
            let l = read_svg(xml.as_bytes(), dialect, 1).expect("lecture");
            match parse(&l) {
                Ok(p) if p[0].items.len() == 1 && p[0].curtain.is_none() => {}
                Ok(p) => bad.push(format!("{name} : {} objets", p[0].items.len())),
                Err(e) => bad.push(format!("{name} : {e}")),
            }
        };
        let runs = "&lt;b&gt;a&lt;/b&gt;b".repeat(MAX_SPANS as usize / 2 + 1);
        ok(
            "segments",
            &format!(
                r#"<foreignObject ub:type="text" x="0" y="0" width="100" height="20"><itemTextContent>&lt;body&gt;&lt;p&gt;{runs}&lt;/p&gt;&lt;/body&gt;</itemTextContent></foreignObject>"#
            ),
            Dialect::Ubz,
        );
        ok(
            "rideau",
            r#"<g transform="scale(10)"><curtain x="3e38" y="3e38" width="10" height="10"/></g>"#,
            Dialect::Ubz,
        );
        ok(
            "dégradé",
            r##"<linearGradient id="g"><stop offset="0" stop-color="#ff0000"/><stop offset="1" stop-color="#0000ff"/></linearGradient><ellipse cx="0" cy="0" rx="2e38" ry="1" fill="url(#g)"/>"##,
            Dialect::Notebook,
        );
        ok(
            "sommets",
            &format!(
                r#"<polygon fill="none" stroke="black" points="{}"/>"#,
                "0 0 ".repeat(MAX_POINTS as usize)
            ),
            Dialect::Ubz,
        );
        assert!(bad.is_empty(), "{bad:#?}");
    }

    /// R5-7 : attributs d'une balise bornés (recherche des doublons en O(n²)) ; au-delà, l'objet saute.
    #[test]
    fn too_many_attributes_skip_the_object() {
        let many: String = (0..MAX_ATTRS).map(|k| format!(r#" a{k}="1""#)).collect();
        let xml = ubz_page(&format!(
            r#"<rect{many} x="1" y="1" width="2" height="2" stroke="black"/><rect x="5" y="5" width="2" height="2" stroke="black"/>"#
        ));
        let (pages, _) = read(&xml, Dialect::Ubz, 1);
        assert_eq!(pages[0].items.len(), 1);
    }

    /// R5-8 : `x`, `y` d'un texte avec unité, lus comme ceux d'un `rect`.
    #[test]
    fn text_position_with_unit_is_read() {
        let xml = ubz_page(
            r#"<text x="10px" y="30pt">a</text><foreignObject ub:type="text" x="12px" y="3pt" width="100" height="20"><itemTextContent>b</itemTextContent></foreignObject>"#,
        );
        let (pages, warnings) = read(&xml, Dialect::Ubz, 1);
        assert_eq!(pages[0].items.len(), 2, "{warnings:?}");
    }
}
