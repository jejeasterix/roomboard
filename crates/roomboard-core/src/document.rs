//! Document CRDT (yrs), schéma D2 : racine `meta` {schema}, racine `pages` = tableau de pages `Y.Map`
//! {id, width, height, background, elements: Y.Array de Y.Map}. L'ordre de `elements` est l'ordre d'empilement.
use std::cell::{Cell, RefCell};
use std::collections::{BTreeSet, HashMap};
use std::rc::Rc;

use yrs::types::text::YChange;
use yrs::{
    Any, Array, ArrayPrelim, ArrayRef, Doc, Hook, In, Map, MapPrelim, MapRef, Out, ReadTxn,
    SharedRef, StateVector, Text, Transact, Transaction, TransactionMut,
};

use crate::asset::{is_asset_id, AssetInfo, AssetRef};
use crate::commands::{read_shape, read_text, valid_asset, CommandError};
#[cfg(test)]
use crate::element::ImageView;
use crate::element::{
    backdrop_view, drag_copy_view, finite_positive, look_view, out_f64, out_string, out_transform,
    read_backdrop, read_cell_link, read_group, read_image, read_style, read_unknown, unknown_view,
    ElementView, FillView, PageLayout, PageView, ShapeView, StrokeStyle, TextView,
    DEFAULT_BACKGROUND, FIT_WIDTH, INFINITE_MODE, PAGE_HEIGHT, PAGE_WIDTH, PDF_PAGE_KIND, SCHEMA,
};
use crate::grid::{self, GridLines, GridView};
use crate::history::History;
use crate::ink::outline::{outline as ink_outline, InkStyle};
use crate::ink::points::InkPoint;
use crate::query::Bounds;

/// Plafond des pages d'un PDF importé (U26, PF7) : l'appelant coupe au-delà et le dit.
pub const PDF_MAX_PAGES: usize = 500;

/// Origine des transactions d'un geste local : seules celles-ci s'annulent (D11).
pub const LOCAL: &str = "local";

#[derive(Debug, Clone, PartialEq)]
pub enum DecodeError {
    Update(String),
    Schema { found: Option<f64> },
}

/// Contour local d'un trait en cache (D7, DA7). Les points d'un trait sont immuables (DA4) ; la largeur et le nombre
/// de points gardent quand même l'entrée : un écart force le recalcul.
struct CachedOutline {
    width_bits: u32,
    /// OG23 : pression constante (`variability`) ; un changement de ce champ recalcule le contour.
    constant: bool,
    points: usize,
    outline: Rc<[f32]>,
}

pub struct Document {
    doc: Doc,
    meta: MapRef,
    pages: ArrayRef,
    /// Racine `assets` (K3) : empreinte → `Y.Map{ name, mime, size }`.
    assets: MapRef,
    /// Racine `covers` (OH13, DA-2) : id de page → `Y.Map { curtain?, spotlight? }`, hors de la portée de l'historique.
    covers: MapRef,
    history: History,
    /// Partagée avec `Rescue` : lisible même quand le document reste emprunté.
    version: Rc<Cell<u64>>,
    outlines: RefCell<HashMap<String, CachedOutline>>,
    outline_misses: Cell<u64>,
    element_scans: Cell<u64>,
    places: RefCell<Option<ElementPlaces>>,
    /// Vecteur d'état des recherches précédentes et leur nombre : l'index n'est relevé qu'à la `PLACES_AFTER`-ième.
    places_state: RefCell<Option<(StateVector, u32)>>,
    /// OK25 (m1) : zones quadrillées de la dernière page lue, pour la version du document.
    zones_cache: RefCell<Option<ZonesCache>>,
}

/// Zone quadrillée d'une page (OK25) : id de l'image, grille, repère.
type PageZone = (String, GridView, grid::ZoneFrame);
/// Zones d'une page (id de page, version du document, zones).
type ZonesCache = (String, u64, Rc<Vec<PageZone>>);

/// Recherches sur un même état avant le relevé de l'index (OH29). Un relevé coûte un parcours complet ; trois parcours
/// arrêtés au premier trouvé en coûtent en moyenne un et demi : une commande qui lit deux ou trois éléments garde le
/// parcours, un rendu (une lecture par élément de la page) relève l'index dès la quatrième.
const PLACES_AFTER: u32 = 4;

/// Place d'un élément : sa page, ses rangs, et son repère yrs (OR91, A2). Lire le rang `i` d'un tableau yrs parcourt les
/// `i` premiers éléments : relire une page entière par les rangs coûtait le carré du nombre d'éléments. Le repère retrouve
/// l'élément par son identité ; il rend `None` pour un élément supprimé (jamais une référence morte).
struct Place {
    page_id: Rc<str>,
    page: u32,
    index: u32,
    hook: Hook<MapRef>,
}

/// Places des éléments (OH29) : id → `Place`, relevées en un parcours, pour le vecteur
/// d'état `state` (aucune insertion depuis). Une suppression décale les rangs sans changer le vecteur d'état : chaque
/// place est relue avant d'être servie. `None` : id en double, cherché par le parcours.
struct ElementPlaces {
    state: StateVector,
    at: HashMap<String, Option<Place>>,
}

#[allow(dead_code)] // appelée par commands.rs / format (lot 2)
pub(crate) struct FoundElement {
    pub page_id: String,
    pub elements: ArrayRef,
    pub index: u32,
    pub element: MapRef,
}

/// Racines prises une fois. Une racine vide n'est pas encodée : un document sans asset garde ses octets.
fn roots(doc: &Doc) -> (MapRef, ArrayRef, MapRef) {
    (
        doc.get_or_insert_map("meta"),
        doc.get_or_insert_array("pages"),
        // vocabulaire : clé du document, jamais montrée (la renommer casserait les fichiers)
        doc.get_or_insert_map("assets"),
    )
}

/// Page neuve à `index` : Portrait porte `PORTRAIT_HEIGHT`, 4:3 `FOUR_THREE_HEIGHT`, Infini `mode = "infinite"` ;
/// `None` et Paysage n'écrivent jamais `mode` (absent = Page).
pub(crate) fn insert_page(
    pages: &ArrayRef,
    txn: &mut TransactionMut,
    index: u32,
    layout: Option<PageLayout>,
) -> String {
    let id = yrs::uuid_v4();
    let height = layout.map_or(PAGE_HEIGHT, PageLayout::height);
    let mut fields = vec![
        ("id", In::from(id.clone())),
        ("width", In::from(PAGE_WIDTH)),
        ("height", In::from(height)),
        ("background", In::from(DEFAULT_BACKGROUND)),
        ("elements", In::Array(ArrayPrelim::from(Vec::<In>::new()))),
    ];
    if layout == Some(PageLayout::Infinite) {
        fields.push(("mode", In::from(INFINITE_MODE)));
    }
    pages.insert(txn, index, fields.into_iter().collect::<MapPrelim>());
    id.to_string()
}

/// Métadonnée écrite seulement si absente (K3) : champs scalaires d'un `Y.Map`, jamais `Any::Map` (G4). Un média lié
/// (C14, M30) porte `linked` en plus.
fn write_asset_meta(assets: &MapRef, txn: &mut TransactionMut, a: &AssetRef, linked: Option<&str>) {
    if assets.get(txn, &a.id).is_none() {
        let mut meta = MapPrelim::from([
            ("name", In::from(a.name.as_str())),
            ("mime", In::from(a.mime.as_str())),
            ("size", In::Any(Any::from(a.size))),
        ]);
        if let Some(path) = linked {
            meta.insert("linked".into(), In::from(path));
        }
        assets.insert(txn, a.id.as_str(), meta);
    }
}

impl Document {
    /// Doc neuf, racines prises une fois, `meta.schema` écrit sans origine (hors historique).
    fn bare() -> (Doc, MapRef, ArrayRef, MapRef) {
        let doc = Doc::new();
        let (meta, pages, assets) = roots(&doc);
        {
            let mut txn = doc.transact_mut();
            meta.insert(&mut txn, "schema", f64::from(SCHEMA));
        }
        (doc, meta, pages, assets)
    }

    /// `History` est créée en dernier : rien de ce qui précède ne s'annule (D37).
    fn assemble(doc: Doc, meta: MapRef, pages: ArrayRef, assets: MapRef) -> Self {
        // OH13 (DA-2) : prise ici, jamais passée à `History` ; vide, elle n'est pas encodée.
        let covers = doc.get_or_insert_map("covers");
        let history = History::new(&doc, &pages, &meta, &assets);
        Self {
            doc,
            meta,
            pages,
            assets,
            covers,
            history,
            version: Rc::new(Cell::new(0)),
            outlines: RefCell::new(HashMap::new()),
            outline_misses: Cell::new(0),
            element_scans: Cell::new(0),
            places: RefCell::new(None),
            places_state: RefCell::new(None),
            zones_cache: RefCell::new(None),
        }
    }

    pub fn new() -> Self {
        let (doc, meta, pages, assets) = Self::bare();
        Self::assemble(doc, meta, pages, assets)
    }

    /// Document de démarrage : une page, créée sans origine avant `History` (D37).
    pub fn blank() -> Self {
        Self::blank_with(None)
    }

    /// Document de démarrage dont la page a la disposition `layout` ; rien ne s'annule (D37).
    pub fn blank_with(layout: Option<PageLayout>) -> Self {
        let (doc, meta, pages, assets) = Self::bare();
        {
            let mut txn = doc.transact_mut();
            insert_page(&pages, &mut txn, 0, layout);
        }
        Self::assemble(doc, meta, pages, assets)
    }

    /// Document d'un PDF importé (C12, PF6, DAPF5) : une page par taille `(w, h)` en points (après /Rotate et CropBox),
    /// fond `pdf-page` d'indice i calé sur la largeur, métadonnée de l'asset ; tout est écrit sans origine avant
    /// `History` (D37) : rien ne s'annule. C16 (O16, O17, DA-O2) : `original` (fichier Office converti) est cité par
    /// chaque fond (clé `original`) et sa métadonnée écrite ; il est contrôlé comme l'asset. Refus : `BadAsset`, puis
    /// `BadImage` (0 ou plus de 500 pages, taille non finie ou ≤ 0).
    pub fn from_pdf_pages(
        asset: &AssetRef,
        sizes: &[(f64, f64)],
        original: Option<&AssetRef>,
    ) -> Result<Self, CommandError> {
        if !valid_asset(asset) || original.is_some_and(|o| !valid_asset(o)) {
            return Err(CommandError::BadAsset);
        }
        if sizes.is_empty()
            || sizes.len() > PDF_MAX_PAGES
            || sizes
                .iter()
                .any(|&(w, h)| !finite_positive(w) || !finite_positive(h))
        {
            return Err(CommandError::BadImage);
        }
        let (doc, meta, pages, assets) = Self::bare();
        {
            let mut txn = doc.transact_mut();
            for (i, &(w, h)) in sizes.iter().enumerate() {
                let index = i as u32;
                insert_page(&pages, &mut txn, index, None);
                if let Some(Out::YMap(page)) = pages.get(&txn, index) {
                    let mut fields = vec![
                        // vocabulaire : clé du document, jamais montrée (la renommer casserait les fichiers)
                        ("asset", In::from(asset.id.as_str())),
                        ("kind", In::from(PDF_PAGE_KIND)),
                        ("page", In::Any(Any::from(f64::from(index)))),
                        ("w", In::Any(Any::from(w))),
                        ("h", In::Any(Any::from(h))),
                        ("fit", In::from(FIT_WIDTH)),
                    ];
                    if let Some(o) = original {
                        fields.push(("original", In::from(o.id.as_str())));
                    }
                    page.insert(
                        &mut txn,
                        "backdrop",
                        fields.into_iter().collect::<MapPrelim>(),
                    );
                }
            }
            write_asset_meta(&assets, &mut txn, asset, None);
            if let Some(o) = original {
                write_asset_meta(&assets, &mut txn, o, None);
            }
        }
        Ok(Self::assemble(doc, meta, pages, assets))
    }

    pub fn add_page(&mut self) -> String {
        let n = self.page_count();
        self.insert_page_at(n)
    }

    /// Insère une page à `index` ; un indice au-delà de la fin ajoute en dernière position (jamais de panique yrs).
    pub fn insert_page_at(&mut self, index: u32) -> String {
        let index = index.min(self.page_count());
        let id = {
            let mut txn = self.doc.transact_mut_with(LOCAL);
            insert_page(&self.pages, &mut txn, index, None)
        };
        self.bump();
        id
    }

    pub fn page_count(&self) -> u32 {
        let txn = self.doc.transact();
        self.pages.len(&txn)
    }

    pub fn page_ids(&self) -> Vec<String> {
        let txn = self.doc.transact();
        self.pages
            .iter(&txn)
            .filter_map(|o| match o {
                Out::YMap(m) => out_string(m.get(&txn, "id")),
                _ => None,
            })
            .collect()
    }

    /// Vue de page ; un fond illisible donne `backdrop: None`, jamais une page illisible (K9).
    pub fn page(&self, id: &str) -> Option<PageView> {
        let txn = self.doc.transact();
        let (_, m) = self.find_page(&txn, id)?;
        let width = out_f64(m.get(&txn, "width"))?;
        Some(PageView {
            id: id.to_string(),
            width,
            height: out_f64(m.get(&txn, "height"))?,
            background: out_string(m.get(&txn, "background"))?,
            backdrop: read_backdrop(&txn, &m).and_then(|r| backdrop_view(r, width)),
            grid: grid::read(&txn, &m),
            // Valeur inconnue : lue Page, jamais une page illisible (U3).
            mode: match out_string(m.get(&txn, "mode")).as_deref() {
                Some(INFINITE_MODE) => INFINITE_MODE.into(),
                _ => "page".into(),
            },
            curtain: crate::cover::read_curtain(&txn, &self.covers, id),
            spotlight: crate::cover::read_spotlight(&txn, &self.covers, id),
        })
    }

    /// Assets cités par le document (K4, DAK2) : toute chaîne conforme de `pages`, à toute profondeur ; sans doublon,
    /// triés ; métadonnée de `assets` ou défauts, rendus sans écrire (D38).
    pub fn cited_assets(&self) -> Vec<AssetInfo> {
        let txn = self.doc.transact();
        let mut ids = BTreeSet::new();
        collect_out(&txn, &Out::YArray(self.pages.clone()), &mut ids);
        ids.iter().map(|id| self.asset_info(&txn, id)).collect()
    }

    /// Métadonnée d'un asset ; `None` si l'id n'est pas conforme ; défauts si l'entrée est absente ou mal formée.
    pub fn asset(&self, id: &str) -> Option<AssetInfo> {
        if !is_asset_id(id) {
            return None;
        }
        let txn = self.doc.transact();
        Some(self.asset_info(&txn, id))
    }

    /// Défauts champ par champ (K4) : `name` chaîne, `mime` chaîne non vide, `size` nombre fini ≥ 0.
    fn asset_info<T: ReadTxn>(&self, txn: &T, id: &str) -> AssetInfo {
        let mut info = AssetInfo::fallback(id);
        if let Some(Out::YMap(m)) = self.assets.get(txn, id) {
            if let Some(name) = out_string(m.get(txn, "name")) {
                info.name = name;
            }
            if let Some(mime) = out_string(m.get(txn, "mime")).filter(|s| !s.is_empty()) {
                info.mime = mime;
            }
            if let Some(size) = out_f64(m.get(txn, "size")).filter(|v| v.is_finite() && *v >= 0.0) {
                info.size = size;
            }
        }
        info
    }

    /// Métadonnée écrite seulement si absente (K3), dans la transaction de la commande qui cite l'asset : champs
    /// scalaires d'un `Y.Map`, jamais `Any::Map` (G4).
    pub(crate) fn insert_asset_meta(&self, txn: &mut TransactionMut, a: &AssetRef) {
        write_asset_meta(&self.assets, txn, a, None);
    }

    /// Métadonnée d'un média (C14, M30) : celle de `write_asset_meta`, avec `linked` quand le média est lié.
    pub(crate) fn insert_media_asset_meta(
        &self,
        txn: &mut TransactionMut,
        a: &AssetRef,
        linked: Option<&str>,
    ) {
        write_asset_meta(&self.assets, txn, a, linked);
    }

    /// Racine `assets` (C14, M30) : lue et réécrite par `media::linked_assets` et `media::relink_assets`.
    pub(crate) fn assets_root(&self) -> &MapRef {
        &self.assets
    }

    pub fn page_index(&self, id: &str) -> Option<u32> {
        let txn = self.doc.transact();
        self.find_page(&txn, id).map(|(i, _)| i)
    }

    pub fn element_ids(&self, page: &str) -> Vec<String> {
        self.element_kinds(page)
            .into_iter()
            .map(|(id, _)| id)
            .collect()
    }

    /// Ids des éléments de `page` dont le champ `kind` brut vaut `kind`, dans l'ordre de la page, sans lire de vue
    /// (OE23, Q7) : les ids qu'`element_ids` rendrait (un élément sans `id` lisible n'y figure pas, K8). Un élément dont
    /// la vue est `unknown` y figure sous son kind brut ; un élément mal formé dont `element()` rend `None` (image, trait,
    /// forme, texte) y figure aussi : l'appelant confirme chaque candidat par `element(id)` (H4). Page inconnue : vide.
    pub fn element_ids_of_kind(&self, page: &str, kind: &str) -> Vec<String> {
        self.element_kinds(page)
            .into_iter()
            .filter(|(_, k)| k.as_deref() == Some(kind))
            .map(|(id, _)| id)
            .collect()
    }

    /// Ids de `page` et leur `kind` brut (`None` illisible), dans l'ordre de la page, en un parcours (OR91).
    pub fn element_kinds(&self, page: &str) -> Vec<(String, Option<String>)> {
        let txn = self.doc.transact();
        let Some(els) = self.page_elements(&txn, page) else {
            return Vec::new();
        };
        els.iter(&txn)
            .filter_map(|o| match o {
                Out::YMap(e) => {
                    out_string(e.get(&txn, "id")).map(|id| (id, out_string(e.get(&txn, "kind"))))
                }
                _ => None,
            })
            .collect()
    }

    pub fn element(&self, id: &str) -> Option<ElementView> {
        let txn = self.doc.transact();
        let (page_id, e) = &self.find_map(&txn, id)?;
        let group = read_group(&txn, e);
        // personnalisation-3 (D1, D36) : lien publié seulement vers une case existante, jamais sur un tableau (`kind`
        // brut : un tableau illisible vu en `unknown` ne publie rien non plus) ; la valeur reste dans le document.
        let cell = read_cell_link(&txn, e).filter(|l| {
            out_string(e.get(&txn, "kind")).as_deref() != Some(crate::table::TABLE_KIND)
                && self
                    .find_map(&txn, &l[0])
                    .and_then(|(_, t)| crate::table::read_raw(&txn, &t))
                    .is_some_and(|raw| raw.ranks((l[1].as_str(), l[2].as_str())).is_some())
        });
        let view = match out_string(e.get(&txn, "kind")).as_deref() {
            Some("stroke") => Some(ElementView {
                style: Some(read_style(&txn, e)?),
                look: look_view(&txn, e),
                ..ElementView::bare(id, "stroke", out_transform(e.get(&txn, "transform"))?)
            }),
            Some("shape") => {
                let transform = out_transform(e.get(&txn, "transform"))?;
                let s = read_shape(&txn, e)?;
                let bound = |b: Option<crate::linear::BindInput>| {
                    // C1 : cible cherchée sur la page de la ligne ; d'une autre page, la liaison est lue libre.
                    b.filter(|b| self.bound_target(&txn, page_id, &b.id).is_some())
                        .map(|b| crate::element::BindingView {
                            id: b.id,
                            fx: b.fx,
                            fy: b.fy,
                        })
                };
                let points = (!s.points.is_empty()).then(|| s.points.clone());
                let (start, end) = (bound(s.start.clone()), bound(s.end.clone()));
                let gradient = if s.fillable() {
                    crate::gradient::read_gradient(&txn, e)
                } else {
                    None
                };
                Some(ElementView {
                    style: Some(s.style),
                    shape: Some(ShapeView {
                        shape: s.kind.as_str().to_string(),
                        w: s.w,
                        h: s.h,
                        fill: s.fill,
                        points,
                        polygon: s.polygon.then_some(true),
                        start,
                        end,
                        label: crate::label::read_label(&txn, e, s.kind),
                        gradient,
                    }),
                    look: look_view(&txn, e),
                    ..ElementView::bare(id, "shape", transform)
                })
            }
            Some("text") => {
                let transform = out_transform(e.get(&txn, "transform"))?;
                let t = read_text(&txn, e)?;
                let spans = crate::rich_text::read_spans(&txn, &t.text);
                Some(ElementView {
                    style: Some(StrokeStyle {
                        color: t.color,
                        width: 0.0,
                    }),
                    text: Some(TextView {
                        content: t.content,
                        size: t.size,
                        box_width: t.box_width,
                        box_height: t.box_height,
                        spans,
                    }),
                    look: look_view(&txn, e),
                    ..ElementView::bare(id, "text", transform)
                })
            }
            Some("image") => {
                let (transform, image) = read_image(&txn, e)?;
                Some(ElementView {
                    image: Some(image),
                    zone: grid::read(&txn, e),
                    look: look_view(&txn, e),
                    ..ElementView::bare(id, "image", transform)
                })
            }
            Some(crate::table::TABLE_KIND) => Some(match crate::table::read(&txn, e) {
                Some((transform, table)) => ElementView {
                    table: Some(table),
                    look: drag_copy_view(&txn, e),
                    ..ElementView::bare(id, "table", transform)
                },
                // T2 : tableau mal formé → cadre inconnu, jamais `None`.
                None => {
                    let (transform, unknown) = unknown_view(&txn, e)?;
                    ElementView {
                        unknown: Some(unknown),
                        ..ElementView::bare(id, "unknown", transform)
                    }
                }
            }),
            Some(crate::media::MEDIA_KIND) => Some(match crate::media::read_media(&txn, e) {
                Some((transform, media)) => ElementView {
                    media: Some(media),
                    look: drag_copy_view(&txn, e),
                    ..ElementView::bare(id, "media", transform)
                },
                // M7 : média mal formé → cadre inconnu, jamais `None` (repli du tableau, pas de l'image).
                None => {
                    let (transform, unknown) = unknown_view(&txn, e)?;
                    ElementView {
                        unknown: Some(unknown),
                        ..ElementView::bare(id, "unknown", transform)
                    }
                }
            }),
            Some(crate::model3d::MODEL3D_KIND) => {
                Some(match crate::model3d::read_model3d(&txn, e) {
                    Some((transform, model3d)) => ElementView {
                        model3d: Some(model3d),
                        look: drag_copy_view(&txn, e),
                        ..ElementView::bare(id, "model3d", transform)
                    },
                    // X8 : objet 3D mal formé → cadre inconnu, jamais `None` (repli du média, pas de l'image).
                    None => {
                        let (transform, unknown) = unknown_view(&txn, e)?;
                        ElementView {
                            unknown: Some(unknown),
                            ..ElementView::bare(id, "unknown", transform)
                        }
                    }
                })
            }
            Some(crate::fill_element::FILL_KIND) => {
                Some(match crate::fill_element::read_fill(&txn, e) {
                    Some(f) => ElementView {
                        fill: Some(FillView {
                            color: f.color,
                            w: f.w,
                            h: f.h,
                            cells: f.cells.then_some(true),
                        }),
                        // OG73 (L3, D26) : l'opacité écrite par « Cacher » (seul champ que `SetStyle` y pose).
                        look: look_view(&txn, e),
                        ..ElementView::bare(id, "fill", f.transform)
                    },
                    // Q11 : `fill` mal formé → cadre inconnu de sa boîte `w`, `h` (repli du média, pas de l'image).
                    None => {
                        let (transform, unknown) = unknown_view(&txn, e)?;
                        ElementView {
                            unknown: Some(unknown),
                            ..ElementView::bare(id, "unknown", transform)
                        }
                    }
                })
            }
            _ => {
                let (transform, unknown) = read_unknown(&txn, e)?;
                Some(ElementView {
                    unknown: Some(unknown),
                    ..ElementView::bare(id, "unknown", transform)
                })
            }
        };
        view.map(|v| ElementView { group, cell, ..v })
    }

    pub fn schema(&self) -> Option<f64> {
        let txn = self.doc.transact();
        out_f64(self.meta.get(&txn, "schema"))
    }

    pub fn version(&self) -> u64 {
        self.version.get()
    }

    /// Poignée de secours, à prendre tant que le document va bien.
    pub fn rescue(&self) -> Rescue {
        Rescue {
            doc: self.doc.clone(),
            version: Rc::clone(&self.version),
        }
    }

    pub fn undo(&mut self) -> bool {
        let done = self.history.undo();
        if done {
            self.retain_present_outlines();
            self.bump();
        }
        done
    }

    pub fn redo(&mut self) -> bool {
        let done = self.history.redo();
        if done {
            self.retain_present_outlines();
            self.bump();
        }
        done
    }

    pub fn can_undo(&self) -> bool {
        self.history.can_undo()
    }

    pub fn can_redo(&self) -> bool {
        self.history.can_redo()
    }

    /// État complet en mise à jour binaire v1 depuis un vecteur d'état vide (D24).
    pub fn encode_v1(&self) -> Vec<u8> {
        crate::decode::encode_v1(&self.doc.transact())
    }

    /// État à écrire dans un fichier (OS10) : celui qu'un rechargement donnerait. L'historique de la séance retient le contenu
    /// de tout ce qui a été supprimé ou annulé ; une copie relue, sans historique, le laisse au ramasse-miettes de yrs. Les
    /// métadonnées des fichiers joints que plus rien ne cite (nom d'une image retirée, chemin d'un média) partent aussi. Les
    /// identifiants du document vivant sont gardés, à la différence d'une recopie dans un `Doc` neuf
    /// (`encode_v1_without_name_lists`) : le fichier et la séance restent deux états du même document. Pour un futur
    /// collaboratif : le retrait d'une métadonnée, lui, est une suppression ; fusionner ce fichier dans une séance qui a annulé
    /// la suppression de l'image y rendrait l'image sans son nom.
    pub fn encode_v1_compacted(&self) -> Result<Vec<u8>, DecodeError> {
        let copy = Self::from_update_v1(&self.encode_v1())?;
        let cited: BTreeSet<String> = copy.cited_assets().into_iter().map(|a| a.id).collect();
        {
            let mut txn = copy.doc.transact_mut();
            let unused: Vec<String> = copy
                .assets
                .keys(&txn)
                .filter(|k| !cited.contains(*k))
                .map(String::from)
                .collect();
            for id in unused {
                copy.assets.remove(&mut txn, &id);
            }
        }
        Ok(copy.encode_v1())
    }

    /// Décode un état v1 ; `History` est recréée après : rien de chargé ne s'annule (D37).
    pub fn from_update_v1(bytes: &[u8]) -> Result<Self, DecodeError> {
        let doc = Doc::new();
        let (meta, pages, assets) = roots(&doc);
        doc.get_or_insert_map("covers"); // typée avant le contrôle d'`apply`, comme les trois autres
        crate::decode::apply(&doc, bytes).map_err(DecodeError::Update)?;
        let found = {
            let txn = doc.transact();
            out_f64(meta.get(&txn, "schema"))
        };
        if found != Some(f64::from(SCHEMA)) {
            return Err(DecodeError::Schema { found });
        }
        Ok(Self::assemble(doc, meta, pages, assets))
    }

    #[allow(dead_code)] // appelée par commands.rs / format (lot 2)
    pub(crate) fn transact_local(&self) -> TransactionMut<'_> {
        self.doc.transact_mut_with(LOCAL)
    }

    /// Transaction sans origine (C14, M30) : hors historique, ne fait pas d'étape.
    pub(crate) fn transact_untracked(&self) -> TransactionMut<'_> {
        self.doc.transact_mut()
    }

    #[allow(dead_code)] // appelée par commands.rs / format (lot 2)
    pub(crate) fn read(&self) -> Transaction<'_> {
        self.doc.transact()
    }

    pub(crate) fn bump(&mut self) -> u64 {
        self.version.set(self.version.get() + 1);
        self.version.get()
    }

    /// Contour local d'un trait, calculé une fois par (id, largeur, nombre de points) puis servi depuis le cache :
    /// rendu, collision et gomme d'objet voient le même polygone (DA7) sans le recalculer à chaque image (D38).
    pub(crate) fn cached_outline(
        &self,
        id: &str,
        style: &StrokeStyle,
        pts: &[InkPoint],
        constant: bool,
    ) -> Rc<[f32]> {
        let width_bits = style.width.to_bits();
        // Sans `id` lisible (fichier abîmé), la clé vide serait partagée entre des traits différents : pas de cache.
        let cached = !id.is_empty();
        if let Some(c) = self.outlines.borrow().get(id).filter(|_| cached) {
            if c.width_bits == width_bits && c.constant == constant && c.points == pts.len() {
                return Rc::clone(&c.outline);
            }
        }
        self.outline_misses.set(self.outline_misses.get() + 1);
        let ink = InkStyle {
            width: style.width,
            constant,
        };
        let outline: Rc<[f32]> = ink_outline(pts, &ink).into();
        if !cached {
            return outline;
        }
        self.outlines.borrow_mut().insert(
            id.to_string(),
            CachedOutline {
                width_bits,
                constant,
                points: pts.len(),
                outline: Rc::clone(&outline),
            },
        );
        outline
    }

    /// Oublie les contours des ids retirés par une commande (mémoire bornée aux traits présents ; un trait rendu par
    /// annuler est recalculé une fois).
    pub(crate) fn forget_outlines(&self, removed: &[String]) {
        let mut cache = self.outlines.borrow_mut();
        for id in removed {
            cache.remove(id);
        }
    }

    /// Après annuler ou rétablir : ne garde que les contours des traits encore présents (mémoire bornée).
    fn retain_present_outlines(&self) {
        let present: std::collections::HashSet<String> = self
            .page_ids()
            .iter()
            .flat_map(|p| self.element_ids(p))
            .collect();
        self.outlines
            .borrow_mut()
            .retain(|id, _| present.contains(id));
    }

    /// Contours calculés depuis la création du document (mesure du cache).
    pub fn outline_cache_misses(&self) -> u64 {
        self.outline_misses.get()
    }

    /// Parcours complets des pages faits par la recherche d'un élément (mesure de l'index des places, OH29).
    pub fn element_scans(&self) -> u64 {
        self.element_scans.get()
    }

    /// Contours actuellement en cache.
    pub fn outline_cache_len(&self) -> usize {
        self.outlines.borrow().len()
    }

    #[cfg(test)]
    pub(crate) fn history(&self) -> &History {
        &self.history
    }

    /// Racine `assets` (K3).
    pub(crate) fn assets_ref(&self) -> &MapRef {
        &self.assets
    }

    /// Racine `covers` (OH13) : jamais dans `History` (DA-2).
    pub(crate) fn covers_ref(&self) -> &MapRef {
        &self.covers
    }

    #[allow(dead_code)] // appelée par commands.rs / format (lot 2)
    pub(crate) fn pages_ref(&self) -> &ArrayRef {
        &self.pages
    }

    /// Racine `meta` : `meta.grid` est la grille des pages neuves (OG72, G10).
    pub(crate) fn meta_ref(&self) -> &MapRef {
        &self.meta
    }

    pub(crate) fn find_page<T: ReadTxn>(&self, txn: &T, id: &str) -> Option<(u32, MapRef)> {
        self.pages.iter(txn).enumerate().find_map(|(i, o)| match o {
            Out::YMap(m) if out_string(m.get(txn, "id")).as_deref() == Some(id) => {
                Some((i as u32, m))
            }
            _ => None,
        })
    }

    pub(crate) fn page_elements<T: ReadTxn>(&self, txn: &T, page: &str) -> Option<ArrayRef> {
        let (_, m) = self.find_page(txn, page)?;
        match m.get(txn, "elements") {
            Some(Out::YArray(a)) => Some(a),
            _ => None,
        }
    }

    /// Élément d'id `id` : le premier trouvé en parcourant les pages dans l'ordre. OH29 : servi par l'index des places
    /// quand le document n'a pas changé depuis `PLACES_AFTER` recherches (rendu, cadre de la sélection : une page dense
    /// relue à chaque image) ; une commande qui écrit entre deux recherches garde le parcours.
    pub(crate) fn find_element<T: ReadTxn>(&self, txn: &T, id: &str) -> Option<FoundElement> {
        self.through_index(
            txn,
            id,
            |p| self.placed_element(txn, id, p.page, p.index),
            |f| f,
        )
    }

    /// L'élément d'id `id` et sa page, sans son rang (OR91, A2) : celui de `find_element`, en temps constant une fois
    /// l'index relevé. Pour les lectures ; une écriture qui a besoin du rang garde `find_element`.
    pub(crate) fn find_map<T: ReadTxn>(&self, txn: &T, id: &str) -> Option<(Rc<str>, MapRef)> {
        self.through_index(
            txn,
            id,
            |p| {
                let e = p.hook.get(txn)?;
                (out_string(e.get(txn, "id")).as_deref() == Some(id))
                    .then(|| (Rc::clone(&p.page_id), e))
            },
            |f| (f.page_id.into(), f.element),
        )
    }

    /// Recherche par l'index des places s'il vaut pour l'état lu, sinon par le parcours. `at` relit une place, et rend
    /// `None` quand elle est à relever (élément supprimé, rangs décalés : le vecteur d'état ne bouge pas) : le relevé est
    /// alors refait une fois. Un id en double est cherché par le parcours (premier trouvé).
    fn through_index<T: ReadTxn, R>(
        &self,
        txn: &T,
        id: &str,
        at: impl Fn(&Place) -> Option<R>,
        scanned: impl Fn(FoundElement) -> R,
    ) -> Option<R> {
        let scan = || self.scan_element(txn, id).map(&scanned);
        if !self.index_ready(txn) {
            return scan();
        }
        for again in [true, false] {
            let served = match self.places.borrow().as_ref().and_then(|p| p.at.get(id)) {
                None => return None,
                Some(None) => None,
                Some(Some(place)) => match at(place) {
                    Some(r) => return Some(r),
                    None => Some(()),
                },
            };
            if served.is_none() || !again {
                break;
            }
            let state = txn.state_vector();
            self.places.replace(Some(self.index_places(txn, state)));
        }
        scan()
    }

    /// L'index vaut-il pour l'état lu ? Il n'est relevé qu'à la `PLACES_AFTER`-ième recherche sur un même état.
    fn index_ready<T: ReadTxn>(&self, txn: &T) -> bool {
        let state = txn.state_vector();
        if self
            .places
            .borrow()
            .as_ref()
            .is_some_and(|p| p.state == state)
        {
            return true;
        }
        let lookups = {
            let mut seen = self.places_state.borrow_mut();
            match seen.as_mut() {
                Some((s, n)) if *s == state => {
                    *n += 1;
                    *n
                }
                _ => {
                    *seen = Some((state.clone(), 1));
                    1
                }
            }
        };
        if lookups < PLACES_AFTER {
            return false;
        }
        self.places.replace(Some(self.index_places(txn, state)));
        true
    }

    /// L'élément au rang `index` de la page de rang `page`, s'il porte bien l'id `id`.
    fn placed_element<T: ReadTxn>(
        &self,
        txn: &T,
        id: &str,
        page: u32,
        index: u32,
    ) -> Option<FoundElement> {
        let Some(Out::YMap(pm)) = self.pages.get(txn, page) else {
            return None;
        };
        let Some(Out::YArray(els)) = pm.get(txn, "elements") else {
            return None;
        };
        let Some(Out::YMap(e)) = els.get(txn, index) else {
            return None;
        };
        (out_string(e.get(txn, "id")).as_deref() == Some(id)).then(|| FoundElement {
            page_id: out_string(pm.get(txn, "id")).unwrap_or_default(),
            elements: els,
            index,
            element: e,
        })
    }

    /// Relevé des places en un parcours ; un id vu deux fois n'a pas de place.
    fn index_places<T: ReadTxn>(&self, txn: &T, state: StateVector) -> ElementPlaces {
        self.element_scans.set(self.element_scans.get() + 1);
        let mut at: HashMap<String, Option<Place>> = HashMap::new();
        for (p, page) in self.pages.iter(txn).enumerate() {
            let Out::YMap(pm) = page else { continue };
            let Some(Out::YArray(els)) = pm.get(txn, "elements") else {
                continue;
            };
            let page_id: Rc<str> = out_string(pm.get(txn, "id")).unwrap_or_default().into();
            for (i, o) in els.iter(txn).enumerate() {
                if let Out::YMap(e) = o {
                    if let Some(id) = out_string(e.get(txn, "id")) {
                        at.entry(id)
                            .and_modify(|v| *v = None)
                            .or_insert(Some(Place {
                                page_id: Rc::clone(&page_id),
                                page: p as u32,
                                index: i as u32,
                                hook: e.hook(),
                            }));
                    }
                }
            }
        }
        ElementPlaces { state, at }
    }

    /// Parcours complet des pages, dans l'ordre : le premier élément d'id `id`.
    fn scan_element<T: ReadTxn>(&self, txn: &T, id: &str) -> Option<FoundElement> {
        self.element_scans.set(self.element_scans.get() + 1);
        for page in self.pages.iter(txn) {
            let Out::YMap(pm) = page else { continue };
            let Some(Out::YArray(els)) = pm.get(txn, "elements") else {
                continue;
            };
            let page_id = out_string(pm.get(txn, "id")).unwrap_or_default();
            for (i, o) in els.iter(txn).enumerate() {
                if let Out::YMap(e) = o {
                    if out_string(e.get(txn, "id")).as_deref() == Some(id) {
                        return Some(FoundElement {
                            page_id,
                            elements: els.clone(),
                            index: i as u32,
                            element: e,
                        });
                    }
                }
            }
        }
        None
    }

    /// Cadre qui borne la grille et l'accroche (T7, décision 9) : `None` si la page est inconnue ; `Some(None)` en
    /// Infini (sans borne) ; en Page, `(0, 0) → (width, max(height, backdrop.rect.y1))`, la règle de `pageFrame`
    /// (`engine/page.ts`).
    fn page_clip(&self, page: &str) -> Option<Option<Bounds>> {
        let v = self.page(page)?;
        if v.mode == INFINITE_MODE {
            return Some(None);
        }
        let bottom = v
            .backdrop
            .as_ref()
            .and_then(|b| b.rect)
            .map_or(0.0, |r| r.y1)
            .max(v.height);
        Some(Some(Bounds {
            x0: 0.0,
            y0: 0.0,
            x1: v.width,
            y1: bottom,
        }))
    }

    /// Grille et cadre d'une page (`page_clip`) ; `None` si la page est inconnue ou sans grille lisible.
    fn page_grid(&self, page: &str) -> Option<(GridView, Option<Bounds>)> {
        let clip = self.page_clip(page)?;
        let txn = self.doc.transact();
        let (_, m) = self.find_page(&txn, page)?;
        Some((grid::read(&txn, &m)?, clip))
    }

    /// Zones quadrillées de la page (OK25, D5), de la plus haute à la plus basse, avec leur id. Une zone cachée
    /// (opacité 0, « Cacher ») n'aimante pas. Relevées une fois par page et par version du document (m1 de la relecture :
    /// `snap_point` est appelé à chaque mouvement du pointeur).
    fn zones(&self, page: &str) -> Rc<Vec<PageZone>> {
        // Clé : la version du document, jamais le vecteur d'état, qu'une annulation (suppressions seules) ne change pas.
        if let Some((p, v, z)) = self.zones_cache.borrow().as_ref() {
            if p == page && *v == self.version.get() {
                return Rc::clone(z);
            }
        }
        let txn = self.doc.transact();
        let mut out = Vec::new();
        for o in self
            .page_elements(&txn, page)
            .iter()
            .flat_map(|els| els.iter(&txn))
        {
            let Out::YMap(e) = o else { continue };
            if out_string(e.get(&txn, "kind")).as_deref() != Some("image")
                || out_f64(e.get(&txn, "opacity")) == Some(0.0)
            {
                continue;
            }
            let Some(g) = grid::read(&txn, &e) else {
                continue;
            };
            let Some((t, i)) = read_image(&txn, &e) else {
                continue;
            };
            let (bw, bh) = i.display_size();
            if let Some(f) = grid::ZoneFrame::new(&t, bw, bh) {
                out.push((out_string(e.get(&txn, "id")).unwrap_or_default(), g, f));
            }
        }
        out.reverse();
        let z = Rc::new(out);
        *self.zones_cache.borrow_mut() =
            Some((page.to_string(), self.version.get(), Rc::clone(&z)));
        z
    }

    /// Point aimanté (G6, OK25 D5) : la zone la plus haute qui contient le point gagne (son aimant seul, borné à elle) ;
    /// hors de toute zone, la grille de la page. `None` sans grille, magnétisme coupé ou aucun niveau qui accroche.
    fn snap_at(
        &self,
        zones: &[PageZone],
        skip: &[String],
        page: Option<&(GridView, Option<Bounds>)>,
        p: (f64, f64),
    ) -> Option<(f64, f64)> {
        match zones
            .iter()
            .find(|(id, _, f)| !skip.contains(id) && f.contains(p))
        {
            Some((_, g, f)) => f.snap(g, p),
            None => page.and_then(|(g, clip)| grid::snap_point(g, *clip, p)),
        }
    }

    /// Point aimanté de la page (G6) et de ses zones quadrillées (OK25) ; `None` sans aimant qui accroche.
    pub fn snap_point(&self, page: &str, x: f64, y: f64) -> Option<(f64, f64)> {
        let zones = self.zones(page);
        self.snap_at(&zones, &[], self.page_grid(page).as_ref(), (x, y))
    }

    /// Déplacement aimanté (G7), toujours calculé depuis le déplacement brut ; brut sans aimant ou sans boîte. Chaque
    /// candidat est aimanté là où il tombe ; les zones déplacées sont écartées (OK25, D6).
    pub fn snap_delta(&self, page: &str, ids: &[String], dx: f64, dy: f64) -> (f64, f64) {
        let pg = self.page_grid(page);
        let zones = self.zones(page);
        if pg.is_none() && zones.iter().all(|(id, _, _)| ids.contains(id)) {
            return (dx, dy);
        }
        let Some(b) = self.snap_box(ids) else {
            return (dx, dy);
        };
        grid::snap_delta_with(b, (dx, dy), |c| self.snap_at(&zones, ids, pg.as_ref(), c))
    }

    /// Lignes visibles d'une grille non enregistrée sur la page (C9 éditeur, DAE1) : même `grid::lines` que la grille
    /// enregistrée (DAG1), bornée au même cadre (`page_clip`, T7) ; rien n'est écrit. `None` : page inconnue ou grille
    /// invisible.
    pub fn grid_lines_of(
        &self,
        page: &str,
        grid: &GridView,
        rect: Bounds,
        min_step: f64,
        min_dot_step: f64,
    ) -> Option<GridLines> {
        let clip = self.page_clip(page)?;
        grid::lines(grid, clip, rect, min_step, min_dot_step)
    }

    /// Lignes visibles de la grille de la page (G9) ; `None` sans grille ou grille invisible.
    pub fn grid_lines(
        &self,
        page: &str,
        rect: Bounds,
        min_step: f64,
        min_dot_step: f64,
    ) -> Option<GridLines> {
        let (g, _) = self.page_grid(page)?;
        self.grid_lines_of(page, &g, rect, min_step, min_dot_step)
    }
}

fn collect_any(a: &Any, acc: &mut BTreeSet<String>) {
    match a {
        Any::String(s) if is_asset_id(s) => {
            acc.insert(s.to_string());
        }
        Any::Array(items) => items.iter().for_each(|i| collect_any(i, acc)),
        Any::Map(m) => m.values().for_each(|v| collect_any(v, acc)),
        _ => {}
    }
}

/// Parcours générique (K4) : `Y.Map`, `Y.Array`, valeurs `Any`, embeds et attributs des `Y.Text` ; le texte lui-même
/// (morceaux `Any::String` insérés) n'est pas balayé.
pub(crate) fn collect_out<T: ReadTxn>(txn: &T, o: &Out, acc: &mut BTreeSet<String>) {
    match o {
        Out::Any(a) => collect_any(a, acc),
        Out::YMap(m) => {
            for (_, v) in m.iter(txn) {
                collect_out(txn, &v, acc);
            }
        }
        Out::YArray(a) => {
            for v in a.iter(txn) {
                collect_out(txn, &v, acc);
            }
        }
        Out::YText(t) => {
            for d in t.diff(txn, YChange::identity) {
                if !matches!(d.insert, Out::Any(Any::String(_))) {
                    collect_out(txn, &d.insert, acc);
                }
                if let Some(attrs) = d.attributes {
                    attrs.values().for_each(|v| collect_any(v, acc));
                }
            }
        }
        _ => {}
    }
}

/// OS8 : le même document yrs, hors de l'emprunt de `Document`. En Wasm, une panique ne rend jamais l'emprunt en cours : le
/// `Document` est perdu, ses données non.
pub struct Rescue {
    doc: Doc,
    version: Rc<Cell<u64>>,
}

impl Rescue {
    /// Document neuf au contenu de la dernière transaction finie, historique vide, version au-dessus de l'ancienne (un onglet
    /// modifié le reste). `None` : panique au milieu d'une écriture, yrs garde son verrou.
    pub fn open(&self) -> Option<Document> {
        let bytes = {
            let txn = self.doc.try_transact().ok()?;
            crate::decode::encode_v1(&txn)
        };
        let d = Document::from_update_v1(&bytes).ok()?;
        d.version.set(self.version.get() + 1);
        Some(d)
    }
}

impl Default for Document {
    fn default() -> Self {
        Self::new()
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::element::Look;

    /// OS8 : la poignée de secours lit la dernière écriture finie, jamais une écriture en cours.
    #[test]
    fn rescue_opens_the_last_finished_write() {
        let mut d = Document::blank();
        let r = d.rescue();
        let p = d.add_page();
        let back = r.open().expect("rouvert");
        assert_eq!(back.page_ids(), d.page_ids());
        assert!(back.version() > d.version() && !back.can_undo());
        let txn = d.transact_local();
        d.pages_ref().len(&txn);
        assert!(r.open().is_none(), "écriture en cours : {p}");
    }

    #[test]
    fn new_document_has_no_page() {
        assert_eq!(Document::new().page_count(), 0);
    }

    #[test]
    fn add_page_increments_count() {
        let mut d = Document::new();
        d.add_page();
        d.add_page();
        assert_eq!(d.page_count(), 2);
    }

    #[test]
    fn blank_has_one_page() {
        assert_eq!(Document::blank().page_count(), 1);
    }

    #[test]
    fn blank_page_is_not_undoable() {
        let mut d = Document::blank();
        assert!(!d.can_undo());
        assert!(!d.undo());
        assert_eq!(d.page_count(), 1);
    }

    #[test]
    fn new_document_cannot_undo_schema() {
        let mut d = Document::new();
        assert!(!d.undo());
        assert_eq!(d.schema(), Some(1.0));
    }

    #[test]
    fn page_has_id_and_default_size() {
        let d = Document::blank();
        let id = d.page_ids()[0].clone();
        assert_eq!(id.len(), 36);
        let p = d.page(&id).expect("page");
        assert_eq!((p.width, p.height), (1920.0, 1080.0));
        assert_eq!(p.background, "#ffffff");
    }

    #[test]
    fn page_ids_are_distinct() {
        let mut d = Document::blank();
        d.add_page();
        let ids = d.page_ids();
        assert_eq!(ids.len(), 2);
        assert_ne!(ids[0], ids[1]);
    }

    #[test]
    fn add_page_is_undoable_and_redoable() {
        let mut d = Document::blank();
        d.add_page();
        assert!(d.undo());
        assert_eq!(d.page_count(), 1);
        assert!(d.redo());
        assert_eq!(d.page_count(), 2);
    }

    #[test]
    fn each_local_transaction_is_one_step() {
        let mut d = Document::blank();
        d.add_page();
        d.add_page();
        assert!(d.undo());
        assert_eq!(d.page_count(), 2);
    }

    #[test]
    fn insert_page_at_out_of_bounds_appends() {
        let mut d = Document::blank();
        let first = d.page_ids()[0].clone();
        let last = d.insert_page_at(99);
        assert_eq!(d.page_ids(), vec![first, last]);
    }

    #[test]
    fn insert_page_at_keeps_order() {
        let mut d = Document::blank();
        let last = d.add_page();
        let mid = d.insert_page_at(1);
        assert_eq!(d.page_ids()[1], mid);
        assert_eq!(d.page_ids()[2], last);
        assert_eq!(d.page_index(&last), Some(2));
    }

    #[test]
    fn version_increases_on_change_and_undo() {
        let mut d = Document::blank();
        assert_eq!(d.version(), 0);
        d.add_page();
        assert_eq!(d.version(), 1);
        d.undo();
        assert_eq!(d.version(), 2);
        d.undo();
        assert_eq!(d.version(), 2);
    }

    #[test]
    fn element_ids_of_unknown_page_is_empty() {
        let d = Document::blank();
        assert!(d.element_ids("nope").is_empty());
        assert!(d.element("nope").is_none());
    }

    #[test]
    fn encode_decode_keeps_pages() {
        let mut d = Document::blank();
        d.add_page();
        let e = Document::from_update_v1(&d.encode_v1()).expect("décodage");
        assert_eq!(e.page_ids(), d.page_ids());
        assert_eq!(e.schema(), Some(1.0));
    }

    #[test]
    fn decoded_document_has_no_history() {
        let mut d = Document::blank();
        d.add_page();
        let mut e = Document::from_update_v1(&d.encode_v1()).expect("décodage");
        assert!(!e.can_undo());
        assert!(!e.undo());
        assert_eq!(e.page_count(), 2);
    }

    #[test]
    fn decode_rejects_garbage() {
        assert!(matches!(
            Document::from_update_v1(&[0xff, 0x00, 0x13]),
            Err(DecodeError::Update(_))
        ));
    }

    #[test]
    fn decode_rejects_other_schema() {
        let doc = Doc::new();
        let meta = doc.get_or_insert_map("meta");
        meta.insert(&mut doc.transact_mut(), "schema", 2.0);
        let bytes = doc
            .transact()
            .encode_state_as_update_v1(&StateVector::default());
        assert!(matches!(
            Document::from_update_v1(&bytes),
            Err(DecodeError::Schema { found: Some(f) }) if f == 2.0
        ));
    }

    fn stroke(d: &mut Document, page: &str, y: f32) -> String {
        let points: Vec<f32> = (0..=20)
            .flat_map(|i| [100.0 + i as f32 * 10.0, y, 0.5])
            .collect();
        d.apply(crate::commands::Command::CommitStroke {
            page: page.to_string(),
            points,
            style: crate::element::StrokeStyle {
                color: "#000000".into(),
                width: 4.0,
            },
            look: Look::default(),
            cell: None,
        })
        .expect("commit")
        .ids[0]
            .clone()
    }

    /// Second patron écarté (T17) : une clé par id seul rendrait l'ancien contour à une autre largeur ou à un autre
    /// nombre de points. L'entrée garde les deux ; un écart force le recalcul, exact au bit près.
    #[test]
    fn cached_outline_recomputes_when_width_or_point_count_differ() {
        use crate::ink::outline::{outline as ink_outline, InkStyle};
        let bits = |v: &[f32]| v.iter().map(|x| x.to_bits()).collect::<Vec<u32>>();
        let mut d = Document::blank();
        let p = d.page_ids()[0].clone();
        let a = stroke(&mut d, &p, 100.0);
        let pts = d.stroke_points(&a).expect("points");
        let thin = StrokeStyle {
            color: "#000000".into(),
            width: 4.0,
        };
        let thick = StrokeStyle {
            color: "#000000".into(),
            width: 12.0,
        };
        let m = d.outline_cache_misses();
        let o4 = d.cached_outline(&a, &thin, &pts, false);
        assert_eq!(d.outline_cache_misses(), m + 1);
        let o4_again = d.cached_outline(&a, &thin, &pts, false);
        assert_eq!(d.outline_cache_misses(), m + 1, "même clé : servi du cache");
        assert_eq!(bits(&o4_again), bits(&o4));
        let o12 = d.cached_outline(&a, &thick, &pts, false);
        assert_eq!(d.outline_cache_misses(), m + 2, "autre largeur : recalcul");
        assert_eq!(
            bits(&o12),
            bits(&ink_outline(
                &pts,
                &InkStyle {
                    width: 12.0,
                    constant: false
                }
            ))
        );
        let short = &pts[..pts.len() - 5];
        let o_short = d.cached_outline(&a, &thick, short, false);
        assert_eq!(
            d.outline_cache_misses(),
            m + 3,
            "autre nombre de points : recalcul"
        );
        assert_eq!(
            bits(&o_short),
            bits(&ink_outline(
                short,
                &InkStyle {
                    width: 12.0,
                    constant: false
                }
            ))
        );
        assert_eq!(d.outline_cache_len(), 1, "une entrée par id");
    }

    /// Le cache ne se vide pas à l'annulation (patron écarté : `outlines.clear()` de la liaison à chaque annuler ou
    /// rétablir) : un trait que l'étape ne touche pas n'est jamais recalculé.
    #[test]
    fn undo_and_redo_keep_untouched_outlines() {
        let mut d = Document::blank();
        let p = d.page_ids()[0].clone();
        let a = stroke(&mut d, &p, 100.0);
        assert!(d.outline(&a).is_some());
        let m = d.outline_cache_misses();
        let b = stroke(&mut d, &p, 300.0);
        assert!(d.undo());
        assert!(d.outline(&a).is_some());
        assert!(d.outline(&b).is_none(), "b annulé");
        assert_eq!(
            d.outline_cache_misses(),
            m,
            "annuler : a n'est pas recalculé"
        );
        assert!(d.redo());
        assert!(d.outline(&a).is_some());
        assert!(d.outline(&b).is_some());
        assert_eq!(
            d.outline_cache_misses(),
            m + 1,
            "rétablir : seul b est calculé, une fois"
        );
    }

    /// Annuler ou rétablir ne laisse pas dans le cache le contour d'un trait qui n'existe plus.
    #[test]
    fn undo_drops_the_outline_of_the_undone_stroke() {
        let mut d = Document::blank();
        let p = d.page_ids()[0].clone();
        let a = stroke(&mut d, &p, 100.0);
        assert!(d.outline(&a).is_some());
        assert_eq!(d.outline_cache_len(), 1);
        assert!(d.undo());
        assert_eq!(d.outline_cache_len(), 0, "trait annulé : plus en cache");
        assert!(d.redo());
        assert!(d.outline(&a).is_some());
        assert_eq!(d.outline_cache_len(), 1);
    }

    #[test]
    fn invert_undoes_a_translation_and_scale() {
        let t = [2.0, 0.0, 0.0, 2.0, 10.0, 20.0];
        let i = crate::element::invert(&t).expect("inversible");
        let (x, y) = crate::element::apply_transform(&t, 3.0, 4.0);
        let (bx, by) = crate::element::apply_transform(&i, x, y);
        assert!((bx - 3.0).abs() < 1e-9 && (by - 4.0).abs() < 1e-9);
    }

    use yrs::{Any, In, MapPrelim};

    const ABC: &str = "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad";

    /// Pousse un élément brut sur la première page, hors historique (fichier lu, pas un geste).
    fn push_raw(d: &Document, fields: Vec<(&str, In)>) {
        let els = {
            let txn = d.read();
            d.page_elements(&txn, &d.page_ids()[0]).expect("éléments")
        };
        els.push_back(
            &mut d.doc.transact_mut(),
            fields.into_iter().collect::<MapPrelim>(),
        );
    }

    fn translate(x: f64, y: f64) -> In {
        In::Any(crate::element::transform_to_any(&[
            1.0, 0.0, 0.0, 1.0, x, y,
        ]))
    }

    #[test]
    fn image_view_reads_fields_without_style() {
        let d = Document::blank();
        push_raw(
            &d,
            vec![
                ("id", In::from("i1")),
                ("kind", In::from("image")),
                ("transform", translate(10.0, 20.0)),
                ("asset", In::from(ABC)),
                ("w", In::Any(Any::from(640.0))),
                ("h", In::Any(Any::from(480.0))),
            ],
        );
        let v = d.element("i1").expect("vue");
        assert_eq!(v.kind, "image");
        assert_eq!(v.style, None);
        assert_eq!(
            v.image,
            Some(ImageView {
                asset: ABC.into(),
                w: 640.0,
                h: 480.0,
                ..ImageView::default()
            })
        );
        assert_eq!(
            d.hit_test(&d.page_ids()[0], 20.0, 30.0, 0.0),
            Some("i1".into())
        );
    }

    #[test]
    fn malformed_image_has_no_view() {
        let d = Document::blank();
        push_raw(
            &d,
            vec![
                ("id", In::from("i2")),
                ("kind", In::from("image")),
                ("transform", translate(0.0, 0.0)),
                ("asset", In::from(ABC.to_uppercase().as_str())),
                ("w", In::Any(Any::from(10.0))),
                ("h", In::Any(Any::from(10.0))),
            ],
        );
        assert_eq!(d.element("i2"), None);
    }

    #[test]
    fn element_without_id_has_no_geometry() {
        let d = Document::blank();
        push_raw(&d, vec![("kind", In::from("hologram"))]);
        let p = d.page_ids()[0].clone();
        assert_eq!(d.hit_test(&p, 50.0, 50.0, 0.0), None);
        assert!(d
            .ids_in_rect(
                &p,
                crate::query::Bounds {
                    x0: -1.0,
                    y0: -1.0,
                    x1: 500.0,
                    y1: 500.0
                }
            )
            .is_empty());
    }

    /// OE23 (Q7, H4, K8) : ids filtrés par le `kind` brut, dans l'ordre de la page ; un tableau mal formé y figure, un
    /// élément sans `id` lisible non ; page inconnue : vide.
    #[test]
    fn element_ids_of_kind_reads_raw_kind_in_page_order() {
        let d = Document::blank();
        push_raw(
            &d,
            vec![("id", In::from("s1")), ("kind", In::from("stroke"))],
        );
        push_raw(
            &d,
            vec![("id", In::from("t1")), ("kind", In::from("table"))],
        );
        push_raw(&d, vec![("kind", In::from("table"))]);
        push_raw(
            &d,
            vec![("id", In::from("h1")), ("kind", In::from("hologram"))],
        );
        push_raw(
            &d,
            vec![("id", In::from("t2")), ("kind", In::from("table"))],
        );
        let p = d.page_ids()[0].clone();
        assert_eq!(d.element_ids(&p), vec!["s1", "t1", "h1", "t2"]);
        assert_eq!(d.element_ids_of_kind(&p, "table"), vec!["t1", "t2"]);
        assert_eq!(d.element_ids_of_kind(&p, "stroke"), vec!["s1"]);
        assert_eq!(d.element_ids_of_kind(&p, "hologram"), vec!["h1"]);
        assert!(d.element_ids_of_kind(&p, "unknown").is_empty());
        assert!(d.element_ids_of_kind(&p, "fill").is_empty());
        assert!(d.element_ids_of_kind("page-inconnue", "table").is_empty());
        let some = |id: &str, kind: &str| (id.to_string(), Some(kind.to_string()));
        assert_eq!(
            d.element_kinds(&p),
            vec![
                some("s1", "stroke"),
                some("t1", "table"),
                some("h1", "hologram"),
                some("t2", "table")
            ]
        );
        assert!(d.element_kinds("page-inconnue").is_empty());
    }

    use std::sync::Arc;

    use crate::asset::AssetInfo;
    use yrs::{Text, TextPrelim};

    const EMPTY: &str = "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855";
    const ZERO: &str = "0000000000000000000000000000000000000000000000000000000000000000";
    const TWO: &str = "2222222222222222222222222222222222222222222222222222222222222222";
    const THREE: &str = "3333333333333333333333333333333333333333333333333333333333333333";

    /// Patron écarté (K4, DAK2) : lire seulement le champ `asset` des images et du fond. Ici aucun élément n'est une
    /// image : les ids sont rangés dans un `Y.Map` imbriqué, un `Any::Array`, un `Any::Map` lu, un attribut et un
    /// embed de `Y.Text` ; ce lecteur-là rendrait une liste vide.
    #[test]
    fn cited_assets_scans_any_depth() {
        let d = Document::blank();
        let nested = MapPrelim::from([(
            "deep",
            In::Array(ArrayPrelim::from(vec![
                In::from(ZERO),
                In::from("pas-un-asset"),
            ])),
        )]);
        push_raw(
            &d,
            vec![
                ("id", In::from("u1")),
                ("kind", In::from("model3d")),
                ("nested", In::Map(nested)),
                (
                    "refs",
                    In::Any(Any::Array(vec![Any::from(ABC), Any::from(ABC)].into())),
                ),
                (
                    "legacy",
                    In::Any(Any::Map(Arc::new(HashMap::from([(
                        "src".to_string(),
                        Any::from(EMPTY),
                    )])))),
                ),
                ("content", In::from(TextPrelim::new(""))),
            ],
        );
        let text = {
            let txn = d.read();
            let found = d.find_element(&txn, "u1").expect("u1");
            match found.element.get(&txn, "content") {
                Some(Out::YText(t)) => t,
                _ => panic!("texte"),
            }
        };
        {
            let mut txn = d.doc.transact_mut();
            let other = "1111111111111111111111111111111111111111111111111111111111111111";
            text.insert(&mut txn, 0, other); // le texte lui-même n'est pas balayé
            let attrs = HashMap::from([(Arc::from("href"), Any::from(TWO))]);
            text.insert_with_attributes(&mut txn, 64, "lien", attrs);
            let embed = Any::Map(Arc::new(HashMap::from([(
                "src".to_string(),
                Any::from(THREE),
            )])));
            text.insert_embed(&mut txn, 68, embed);
        }
        let before = d.encode_v1();
        let ids: Vec<String> = d.cited_assets().into_iter().map(|a| a.id).collect();
        assert_eq!(
            ids,
            vec![
                ZERO.to_string(),
                TWO.to_string(),
                THREE.to_string(),
                ABC.to_string(),
                EMPTY.to_string(),
            ]
        );
        assert!(d.encode_v1() == before, "une lecture n'écrit rien");
    }

    #[test]
    fn cited_assets_malformed_meta_falls_back_without_writing() {
        let d = Document::blank();
        push_raw(
            &d,
            vec![
                ("id", In::from("u1")),
                ("kind", In::from("x")),
                ("a", In::from(ABC)),
                ("b", In::from(EMPTY)),
                ("c", In::from(ZERO)),
            ],
        );
        {
            let mut txn = d.doc.transact_mut();
            d.assets.insert(&mut txn, ABC, "pas une map");
            d.assets.insert(
                &mut txn,
                EMPTY,
                MapPrelim::from([
                    ("name", In::from("fond.jpg")),
                    ("mime", In::from("")),
                    ("size", In::from("12")),
                ]),
            );
            d.assets.insert(
                &mut txn,
                "CLE-NON-CONFORME",
                MapPrelim::from([("name", In::from("x"))]),
            );
        }
        let before = d.encode_v1();
        let cited = d.cited_assets();
        assert_eq!(cited[0], AssetInfo::fallback(ZERO));
        assert_eq!(cited[1], AssetInfo::fallback(ABC));
        assert_eq!(
            cited[2],
            AssetInfo {
                name: "fond.jpg".into(),
                ..AssetInfo::fallback(EMPTY)
            }
        );
        assert_eq!(
            cited.len(),
            3,
            "une clé non conforme de `assets` n'est jamais citée"
        );
        assert_eq!(d.asset("CLE-NON-CONFORME"), None);
        assert_eq!(d.asset(ZERO), Some(AssetInfo::fallback(ZERO)));
        assert!(d.encode_v1() == before, "une lecture n'écrit rien");
    }

    fn first_page_map(d: &Document) -> (String, MapRef) {
        let p = d.page_ids()[0].clone();
        let page = {
            let txn = d.read();
            d.find_page(&txn, &p).expect("page").1
        };
        (p, page)
    }

    #[test]
    fn unreadable_backdrop_keeps_page_readable() {
        let d = Document::blank();
        let (p, page) = first_page_map(&d);
        let set = |v: In| page.insert(&mut d.doc.transact_mut(), "backdrop", v);
        set(In::Map(MapPrelim::from([
            ("kind", In::from("image")),
            ("w", In::from(10.0)),
            ("h", In::from(10.0)),
        ])));
        assert_eq!(d.page(&p).expect("page lisible").backdrop, None);
        set(In::from("pas une map"));
        assert_eq!(d.page(&p).expect("page lisible").backdrop, None);
        set(In::Map(MapPrelim::from([
            ("asset", In::from(ABC.to_uppercase().as_str())),
            ("kind", In::from("image")),
        ])));
        assert_eq!(d.page(&p).expect("page lisible").backdrop, None);
        set(In::Map(MapPrelim::from([
            ("asset", In::from(ABC)),
            ("kind", In::from("pdf-page")),
            ("fit", In::from("contain")),
            ("w", In::from(1000.0)),
            ("h", In::from(500.0)),
        ])));
        let b = d
            .page(&p)
            .expect("page")
            .backdrop
            .expect("fond d'une version plus récente");
        assert_eq!((b.kind.as_str(), b.fit.as_str()), ("pdf-page", "contain"));
        assert_eq!(b.rect.map(|r| r.y1), Some(960.0));
        set(In::Map(MapPrelim::from([
            ("asset", In::from(ABC)),
            ("kind", In::from("image")),
        ])));
        let b = d.page(&p).expect("page").backdrop.expect("fond sans boîte");
        assert_eq!((b.w, b.h, b.rect), (None, None, None));
    }

    /// Le fond suit la largeur lue de la page (page à hauteur infinie), pas la largeur par défaut ni la hauteur : une
    /// image haute dépasse la hauteur de la page au lieu d'y être contenue.
    #[test]
    fn backdrop_rect_follows_page_width_not_height() {
        let d = Document::blank();
        let (p, page) = first_page_map(&d);
        {
            let mut txn = d.doc.transact_mut();
            page.insert(&mut txn, "width", 960.0);
            page.insert(
                &mut txn,
                "backdrop",
                MapPrelim::from([
                    ("asset", In::from(ABC)),
                    ("kind", In::from("image")),
                    ("w", In::from(500.0)),
                    ("h", In::from(1000.0)),
                    ("fit", In::from("width")),
                ]),
            );
        }
        let v = d.page(&p).expect("page");
        assert_eq!((v.width, v.height), (960.0, 1080.0));
        assert_eq!(
            v.backdrop.and_then(|b| b.rect),
            Some(crate::query::Bounds {
                x0: 0.0,
                y0: 0.0,
                x1: 960.0,
                y1: 1920.0
            })
        );
    }

    /// I3 (constat `architecture-constats.md:10`) : chaque `kind` de `KNOWN_KINDS` a une vue de son `kind` (jamais
    /// `unknown`) et une boîte ; un `kind` ajouté sans fabrique fait paniquer ce test.
    #[test]
    fn every_known_kind_has_view_and_geom() {
        use crate::asset::AssetRef;
        use crate::commands::Command;
        use crate::element::{StrokeStyle, KNOWN_KINDS};
        use crate::shape::ShapeKind;
        let mut d = Document::blank();
        let p = d.page_ids()[0].clone();
        let pen = StrokeStyle {
            color: "#000000".into(),
            width: 4.0,
        };
        for kind in KNOWN_KINDS {
            if kind == crate::fill_element::FILL_KIND {
                let id = d
                    .insert_fill(&p, &[vec![0.0, 0.0, 50.0, 0.0, 0.0, 40.0]], "#facc15")
                    .expect("fill")
                    .ids[0]
                    .clone();
                assert_eq!(
                    d.element(&id).map(|v| v.kind),
                    Some(kind.to_string()),
                    "vue de {kind}"
                );
                assert!(d.bounds(&[id]).is_some(), "boîte de {kind}");
                continue;
            }
            let cmd = match kind {
                "stroke" => Command::CommitStroke {
                    page: p.clone(),
                    points: vec![10.0, 10.0, 0.5, 60.0, 60.0, 0.5],
                    style: pen.clone(),
                    look: Look::default(), cell: None },
                "shape" => Command::AddShape {
                    page: p.clone(),
                    shape: ShapeKind::Rect,
                    x0: 0.0,
                    y0: 0.0,
                    x1: 50.0,
                    y1: 40.0,
                    style: pen.clone(),
                    fill: None,
                    look: Look::default(),
                 line: crate::linear::LineInit::default(), },
                "text" => Command::SetText {
                    page: p.clone(),
                    id: None,
                    x: 0.0,
                    y: 0.0,
                    content: "a".into(),
                    color: "#000000".into(),
                    size: 36.0,
                    box_width: 600.0,
                    box_height: 45.0,
                    spans: None,
                    look: Look::default(),
                },
                "image" => Command::AddImage {
                    page: p.clone(),
                    asset: AssetRef {
                        id: "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad".into(),
                        name: "a.png".into(),
                        mime: "image/png".into(),
                        size: 3.0,
                    },
                    w: 64.0,
                    h: 48.0,
                    matrix: [1.0, 0.0, 0.0, 1.0, 0.0, 0.0],
                },
                "table" => Command::AddTable {
                    page: p.clone(),
                    x: 0.0,
                    y: 0.0,
                    cols: 2,
                    rows: 2,
                    col_width: 240.0,
                    row_height: 64.0,
                    color: "#000000".into(),
                    size: 36.0,
                },
                "media" => Command::AddMedia {
                    page: p.clone(),
                    asset: AssetRef {
                        id: "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad".into(),
                        name: "a.webm".into(),
                        mime: "video/webm".into(),
                        size: 3.0,
                    },
                    linked: None,
                    media_type: crate::media::MediaType::Video,
                    w: 320.0,
                    h: 180.0,
                    duration: 2.5,
                    poster: None,
                    matrix: [1.0, 0.0, 0.0, 1.0, 0.0, 0.0],
                },
                "model3d" => Command::AddModel3d {
                    page: p.clone(),
                    asset: AssetRef {
                        id: "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad".into(),
                        name: "a.glb".into(),
                        mime: "model/gltf-binary".into(),
                        size: 3.0,
                    },
                    format: crate::model3d::Model3dFormat::Glb,
                    files: vec![],
                    w: 640.0,
                    h: 480.0,
                    yaw: crate::model3d::DEFAULT_YAW,
                    pitch: crate::model3d::DEFAULT_PITCH,
                    snapshot: None,
                    matrix: [1.0, 0.0, 0.0, 1.0, 0.0, 0.0],
                },
                other => panic!("kind sans fabrique : {other} (ajouter sa commande ici, son bras dans element() et read_form)"),
            };
            let id = d.apply(cmd).expect(kind).ids[0].clone();
            assert_eq!(
                d.element(&id).map(|v| v.kind),
                Some(kind.to_string()),
                "vue de {kind}"
            );
            assert!(d.bounds(&[id]).is_some(), "boîte de {kind}");
        }
    }

    fn square_fill(d: &mut Document, p: &str) -> String {
        d.insert_fill(
            p,
            &[
                vec![100.0, 100.0, 500.0, 100.0, 500.0, 500.0, 100.0, 500.0],
                vec![250.0, 250.0, 250.0, 270.0, 270.0, 270.0, 270.0, 250.0],
            ],
            "#facc15",
        )
        .expect("fill")
        .ids[0]
            .clone()
    }

    /// Q11, Q12 : vue `fill` (couleur, boîte), sans anneaux ; transform au coin de la boîte.
    #[test]
    fn fill_view_has_color_and_box() {
        let mut d = Document::blank();
        let p = d.page_ids()[0].clone();
        let id = square_fill(&mut d, &p);
        let v = d.element(&id).expect("vue");
        assert_eq!(v.kind, "fill");
        assert_eq!(v.transform, [1.0, 0.0, 0.0, 1.0, 100.0, 100.0]);
        assert_eq!(
            v.fill,
            Some(crate::element::FillView {
                color: "#facc15".into(),
                w: 400.0,
                h: 400.0,
                cells: None
            })
        );
    }

    /// Q11 : contours illisibles : cadre inconnu de sa boîte `w × h`, `source_kind` « fill », jamais invisible.
    #[test]
    fn malformed_fill_is_unknown_with_its_box() {
        let mut d = Document::blank();
        let p = d.page_ids()[0].clone();
        let id = square_fill(&mut d, &p);
        {
            let txn = d.read();
            let e = d.find_element(&txn, &id).expect("élément").element;
            drop(txn);
            let mut txn = d.doc.transact_mut();
            e.insert(&mut txn, "contours", "illisible");
        }
        let v = d.element(&id).expect("vue");
        assert_eq!(v.kind, "unknown");
        let u = v.unknown.expect("cadre");
        assert_eq!((u.source_kind.as_str(), u.w, u.h), ("fill", 400.0, 400.0));
        assert!(d.bounds(&[id]).is_some());
    }

    /// S3, U3 : dix rechargements gardent les octets et la vue d'un `fill`.
    #[test]
    fn fill_reload_keeps_bytes() {
        use crate::format::{load, save, SaveMeta};
        let meta = SaveMeta {
            app_version: "0.1.0".into(),
            now: "2026-11-21T00:00:00Z".into(),
            created: None,
        };
        let mut d = Document::blank();
        let p = d.page_ids()[0].clone();
        let id = square_fill(&mut d, &p);
        let file = save(&d, &meta).expect("save");
        for i in 0..10 {
            let r = load(&file).expect("load");
            assert_eq!(r.element(&id), d.element(&id), "vue au rechargement {i}");
            assert_eq!(r.fill_rings(&id), d.fill_rings(&id));
            assert!(
                save(&r, &meta).expect("resave") == file,
                "octets au rechargement {i}"
            );
        }
    }

    fn pdf_asset() -> AssetRef {
        AssetRef {
            id: ABC.into(),
            name: "cours.pdf".into(),
            mime: "application/pdf".into(),
            size: 1234.0,
        }
    }

    /// Empreinte conforme (SHA-256 du vide) d'un original Office.
    const ORIGINAL: &str = "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855";

    fn docx_asset() -> AssetRef {
        AssetRef {
            id: ORIGINAL.into(),
            name: "cours.docx".into(),
            mime: "application/vnd.openxmlformats-officedocument.wordprocessingml.document".into(),
            size: 4321.0,
        }
    }

    fn originals_of(d: &Document) -> Vec<Option<String>> {
        d.page_ids()
            .iter()
            .map(|id| d.page(id).and_then(|p| p.backdrop).and_then(|b| b.original))
            .collect()
    }

    /// C16 (O16, O17, S5) : chaque fond porte `original` ; PDF et original cités, métadonnées écrites ; un PDF seul
    /// garde `original: None` (O18) ; rien à annuler.
    #[test]
    fn from_pdf_pages_with_original_cites_it_on_every_page() {
        let d = Document::from_pdf_pages(&pdf_asset(), &SIZES[..2], Some(&docx_asset()))
            .expect("document");
        assert_eq!(
            originals_of(&d),
            vec![Some(ORIGINAL.to_string()), Some(ORIGINAL.to_string())]
        );
        assert_eq!(d.cited_assets(), vec![pdf_asset(), docx_asset()]);
        assert_eq!((d.version(), d.can_undo()), (0, false));
        let plain = Document::from_pdf_pages(&pdf_asset(), &SIZES[..1], None).expect("pdf");
        assert_eq!(originals_of(&plain), vec![None]);
    }

    /// O17 : un original non conforme est refusé comme l'asset (`BadAsset`), avant les tailles.
    #[test]
    fn from_pdf_pages_refuses_bad_original_as_bad_asset() {
        let mut bad = docx_asset();
        bad.mime = String::new();
        assert_eq!(
            Document::from_pdf_pages(&pdf_asset(), &[], Some(&bad)).err(),
            Some(CommandError::BadAsset)
        );
    }

    /// HO2-10 (Review Focus 4) : encodé puis relu, l'original reste ; « Insérer des pages » d'un document converti
    /// l'emporte dans le document hôte.
    #[test]
    fn insert_pages_and_encode_carry_the_original() {
        let d = Document::from_pdf_pages(&pdf_asset(), &SIZES[..1], Some(&docx_asset()))
            .expect("document");
        let back = Document::from_update_v1(&d.encode_v1()).expect("relu");
        assert_eq!(originals_of(&back), vec![Some(ORIGINAL.to_string())]);
        let mut host = Document::blank();
        let first = host.page_ids()[0].clone();
        host.insert_pages(&d, &first).expect("insertion");
        assert_eq!(originals_of(&host), vec![None, Some(ORIGINAL.to_string())]);
        assert_eq!(
            host.cited_assets()
                .into_iter()
                .map(|a| a.id)
                .collect::<Vec<_>>(),
            vec![ABC.to_string(), ORIGINAL.to_string()]
        );
        // La métadonnée de l'original (nom, mime, taille) suit aussi, pas seulement son empreinte.
        assert_eq!(host.cited_assets(), vec![pdf_asset(), docx_asset()]);
    }

    const SIZES: [(f64, f64); 3] = [(612.0, 792.0), (792.0, 612.0), (595.0, 842.0)];

    /// C12 (PF4 à PF6, S1) : une page par taille, 1920 × 1080, fond `pdf-page` d'indice i calé sur la largeur ; asset
    /// cité une fois, métadonnée écrite ; rien à annuler, version 0.
    #[test]
    fn from_pdf_pages_builds_one_backdrop_page_per_size() {
        let mut d = Document::from_pdf_pages(&pdf_asset(), &SIZES, None).expect("document");
        let ids = d.page_ids();
        assert_eq!(ids.len(), 3);
        for (i, (id, (w, h))) in ids.iter().zip(SIZES).enumerate() {
            let p = d.page(id).expect("page");
            assert_eq!((p.width, p.height), (1920.0, 1080.0));
            let b = p.backdrop.expect("fond");
            assert_eq!(
                (
                    b.asset.as_str(),
                    b.kind.as_str(),
                    b.page,
                    b.w,
                    b.h,
                    b.fit.as_str()
                ),
                (
                    ABC,
                    PDF_PAGE_KIND,
                    Some(i as u32),
                    Some(w),
                    Some(h),
                    "width"
                )
            );
            assert_eq!(
                b.rect.map(|r| (r.x0, r.y0, r.x1, r.y1)),
                Some((0.0, 0.0, 1920.0, h * 1920.0 / w))
            );
        }
        assert_eq!(d.cited_assets(), vec![pdf_asset()]);
        assert_eq!((d.version(), d.can_undo()), (0, false));
        assert!(!d.undo());
        assert_eq!(d.page_count(), 3);
    }

    /// PF6, PF7 : `BadAsset` d'abord (même règle que `SetBackdrop`), puis `BadImage` : 0 page, plus de 500, taille
    /// nulle, négative ou non finie ; 500 pages passent.
    #[test]
    fn from_pdf_pages_refuses_bad_asset_then_bad_sizes() {
        let mut bad = pdf_asset();
        bad.id = ABC.to_uppercase();
        assert_eq!(
            Document::from_pdf_pages(&bad, &[], None).err(),
            Some(CommandError::BadAsset)
        );
        let a = pdf_asset();
        for sizes in [
            vec![],
            vec![(612.0, 792.0); PDF_MAX_PAGES + 1],
            vec![(612.0, 0.0)],
            vec![(-1.0, 792.0)],
            vec![(f64::NAN, 792.0)],
            vec![(612.0, f64::INFINITY)],
        ] {
            assert_eq!(
                Document::from_pdf_pages(&a, &sizes, None).err(),
                Some(CommandError::BadImage),
                "{} tailles",
                sizes.len()
            );
        }
        let full = Document::from_pdf_pages(&a, &vec![(612.0, 792.0); PDF_MAX_PAGES], None)
            .expect("500 pages");
        assert_eq!(full.page_count(), 500);
    }

    /// PF17, PF18, S4 : encodé puis relu, fonds et asset restent ; « Insérer des pages » recopie fonds et indices.
    #[test]
    fn pdf_backdrops_survive_encode_and_insert_pages() {
        let d = Document::from_pdf_pages(&pdf_asset(), &SIZES[..2], None).expect("document");
        let backdrops = |x: &Document| {
            x.page_ids()
                .iter()
                .map(|id| {
                    x.page(id)
                        .and_then(|p| p.backdrop)
                        .map(|b| (b.kind, b.page))
                })
                .collect::<Vec<_>>()
        };
        let want = vec![
            Some((PDF_PAGE_KIND.to_string(), Some(0))),
            Some((PDF_PAGE_KIND.to_string(), Some(1))),
        ];
        let back = Document::from_update_v1(&d.encode_v1()).expect("relu");
        assert_eq!(backdrops(&back), want);
        assert_eq!(back.cited_assets(), vec![pdf_asset()]);
        let mut host = Document::blank();
        let first = host.page_ids()[0].clone();
        host.insert_pages(&d, &first).expect("insertion");
        assert_eq!(&backdrops(&host)[1..], &want[..]);
        assert_eq!(
            host.cited_assets()
                .iter()
                .map(|a| a.id.as_str())
                .collect::<Vec<_>>(),
            vec![ABC]
        );
    }

    /// Grille d'un seul niveau de carreaux de pas `s`, visible et aimantée (tests `grid_clip_*`, T7).
    fn squares_grid(s: f64) -> GridView {
        GridView {
            visible: true,
            snap: true,
            above: false,
            levels: vec![crate::grid::GridLevelView {
                kind: "squares".into(),
                spacing_x: s,
                spacing_y: s,
                origin_x: 0.0,
                origin_y: 0.0,
                color: "#000000".into(),
                line: "solid".into(),
                line_width: 1.0,
                snap: true,
                visible: true,
            }],
        }
    }

    /// Abscisses des verticales, ordonnées des horizontales, et boîte de tous les segments.
    fn grid_xy(l: &GridLines) -> (Vec<f64>, Vec<f64>, Bounds) {
        let (mut v, mut h) = (Vec::new(), Vec::new());
        let mut b = Bounds {
            x0: f64::INFINITY,
            y0: f64::INFINITY,
            x1: f64::NEG_INFINITY,
            y1: f64::NEG_INFINITY,
        };
        for lv in &l.levels {
            for s in lv.segments.as_chunks::<4>().0 {
                if s[0] == s[2] {
                    v.push(s[0]);
                } else if s[1] == s[3] {
                    h.push(s[1]);
                }
                b.x0 = b.x0.min(s[0]).min(s[2]);
                b.y0 = b.y0.min(s[1]).min(s[3]);
                b.x1 = b.x1.max(s[0]).max(s[2]);
                b.y1 = b.y1.max(s[1]).max(s[3]);
            }
        }
        (v, h, b)
    }

    /// Document à une page paysage neuve (1920 × 1080, sans fond) ; rend son id.
    fn landscape_doc() -> (Document, String) {
        let mut d = Document::new();
        d.apply(crate::commands::Command::AddPage {
            after: None,
            mode: None,
        })
        .expect("page");
        let p = d.page_ids()[0].clone();
        (d, p)
    }

    fn infinite_page(d: &mut Document, p: &str) {
        d.apply(crate::commands::Command::SetPageMode {
            page: p.into(),
            mode: PageLayout::Infinite,
        })
        .expect("mode infini");
    }

    /// T7, décision 9 : en Page, les lignes s'arrêtent au cadre `(0, 0) → (1920, 1080)` d'une page paysage, même
    /// demandées loin dessous (aucune ligne y > 1080) ; le patron « largeur seule » les prolongeait sans fin.
    #[test]
    fn grid_clip_page_lines_stop_at_frame() {
        let (d, p) = landscape_doc();
        let g = squares_grid(40.0);
        let r = Bounds {
            x0: -500.0,
            y0: -500.0,
            x1: 2500.0,
            y1: 3000.0,
        };
        let (v, h, b) = grid_xy(&d.grid_lines_of(&p, &g, r, 0.0, 0.0).expect("visible"));
        assert_eq!((v.first(), v.last()), (Some(&0.0), Some(&1920.0)));
        assert_eq!((h.first(), h.last()), (Some(&0.0), Some(&1080.0)));
        assert_eq!((b.x0, b.y0, b.x1, b.y1), (0.0, 0.0, 1920.0, 1080.0));
        let far = Bounds {
            x0: -13.3,
            y0: 1_000_007.0,
            x1: 786.7,
            y1: 1_000_607.0,
        };
        assert_eq!(
            d.grid_lines_of(&p, &g, far, 0.0, 0.0)
                .map(|l| l.levels.len()),
            Some(0),
            "rien sous le cadre"
        );
    }

    /// T7, H17 : en Infini, aucune borne : lignes aux x < 0 et y < 0, et loin sous 1080.
    #[test]
    fn grid_clip_infinite_lines_at_negative_coords() {
        let (mut d, p) = landscape_doc();
        infinite_page(&mut d, &p);
        let g = squares_grid(100.0);
        let r = Bounds {
            x0: -500.0,
            y0: -500.0,
            x1: 500.0,
            y1: 500.0,
        };
        let (v, h, b) = grid_xy(&d.grid_lines_of(&p, &g, r, 0.0, 0.0).expect("visible"));
        assert_eq!((v.first(), v.last()), (Some(&-500.0), Some(&500.0)));
        assert_eq!((h.first(), h.last()), (Some(&-500.0), Some(&500.0)));
        assert_eq!((b.x0, b.y0, b.x1, b.y1), (-500.0, -500.0, 500.0, 500.0));
        let far = Bounds {
            x0: 0.0,
            y0: 1_000_000.0,
            x1: 100.0,
            y1: 1_000_100.0,
        };
        let (_, h, _) = grid_xy(&d.grid_lines_of(&p, &g, far, 0.0, 0.0).expect("visible"));
        assert_eq!(h, vec![1_000_000.0, 1_000_100.0]);
    }

    /// T7, H17 : en Infini, l'accroche n'a pas de borne : (-500, -500) reste en place ; en Page elle reste au cadre.
    #[test]
    fn grid_clip_infinite_snap_at_negative_point() {
        let (mut d, p) = landscape_doc();
        d.apply(crate::commands::Command::SetGrid {
            page: p.clone(),
            grid: Some(squares_grid(100.0)),
        })
        .expect("grille");
        assert_eq!(d.snap_point(&p, -510.0, 5_010.0), Some((0.0, 1000.0)));
        infinite_page(&mut d, &p);
        assert_eq!(d.snap_point(&p, -510.0, -490.0), Some((-500.0, -500.0)));
        assert_eq!(d.snap_point(&p, -510.0, 5_010.0), Some((-500.0, 5_000.0)));
    }

    /// T7 : un fond PDF qui descend jusqu'à 2715 allonge le cadre : `max(height, backdrop.rect.y1)`, la règle de
    /// `pageFrame` ; lignes jusqu'à 2715, aucune au-delà.
    #[test]
    fn grid_clip_pdf_backdrop_extends_frame() {
        let d =
            Document::from_pdf_pages(&pdf_asset(), &[(1920.0, 2715.0)], None).expect("document");
        let p = d.page_ids()[0].clone();
        let r = Bounds {
            x0: 0.0,
            y0: 0.0,
            x1: 1920.0,
            y1: 5000.0,
        };
        let (_, h, b) = grid_xy(
            &d.grid_lines_of(&p, &squares_grid(15.0), r, 0.0, 0.0)
                .expect("visible"),
        );
        assert_eq!(h.last(), Some(&2715.0));
        assert_eq!(b.y1, 2715.0);
    }

    /// Place d'un élément : id de sa page et rang.
    type Place = Option<(String, u32)>;

    /// Place que rend `find_element`, et celle du parcours complet de référence.
    fn places(d: &Document, id: &str) -> (Place, Place) {
        let txn = d.read();
        let of = |f: Option<FoundElement>| f.map(|f| (f.page_id, f.index));
        (of(d.find_element(&txn, id)), of(d.scan_element(&txn, id)))
    }

    /// OH29 : une page dense relue à chaque image (cadre de la sélection, fantômes du glisser) ne refait pas le
    /// parcours de toute la page à chaque élément.
    #[test]
    fn find_element_repeated_lookups_walk_the_pages_once() {
        let mut d = Document::blank();
        let p = d.page_ids()[0].clone();
        let ids: Vec<String> = (0..40)
            .map(|i| stroke(&mut d, &p, i as f32 * 10.0))
            .collect();
        let s0 = d.element_scans();
        for _ in 0..3 {
            for id in &ids {
                assert_eq!(d.element(id).map(|v| v.id), Some(id.clone()));
            }
        }
        assert!(d.bounds(&ids).is_some());
        assert!(
            d.element_scans() - s0 <= u64::from(PLACES_AFTER),
            "{} parcours complets",
            d.element_scans() - s0
        );
    }

    /// OH29 : la place servie est toujours celle du parcours complet (premier trouvé), après suppression, nouvel
    /// ordre, page ajoutée, annuler, et avec un id en double ajouté sans historique.
    #[test]
    fn find_element_places_match_the_full_walk() {
        let mut d = Document::blank();
        let p = d.page_ids()[0].clone();
        let mut ids: Vec<String> = (0..12)
            .map(|i| stroke(&mut d, &p, i as f32 * 10.0))
            .collect();
        let same = |d: &Document, ids: &[String]| {
            for id in ids.iter().map(String::as_str).chain(["absent"]) {
                let (got, want) = places(d, id);
                assert_eq!(got, want, "{id}");
                // OR91 (A2) : même élément par son repère que par le parcours.
                let txn = d.read();
                let of = |e: MapRef| e.hook();
                assert_eq!(
                    d.find_map(&txn, id).map(|(p, e)| (p.to_string(), of(e))),
                    d.scan_element(&txn, id).map(|f| (f.page_id, of(f.element))),
                    "{id}"
                );
            }
        };
        same(&d, &ids);
        d.apply(crate::commands::Command::Delete {
            ids: vec![ids[2].clone()],
        })
        .expect("suppression");
        same(&d, &ids);
        d.apply(crate::commands::Command::Restack {
            ids: vec![ids[0].clone()],
            to: 9,
        })
        .expect("ordre");
        same(&d, &ids);
        d.apply(crate::commands::Command::AddPage {
            after: Some(p.clone()),
            mode: None,
        })
        .expect("page");
        let q = d.page_ids()[1].clone();
        ids.push(stroke(&mut d, &q, 50.0));
        same(&d, &ids);
        assert!(d.undo());
        same(&d, &ids);
        // id en double, d'abord en fin de page puis en tête : le premier trouvé l'emporte, comme le parcours.
        push_raw(&d, vec![("id", In::Any(Any::from(ids[5].as_str())))]);
        same(&d, &ids);
        let els = {
            let txn = d.read();
            d.page_elements(&txn, &p).expect("éléments")
        };
        els.insert(
            &mut d.doc.transact_mut(),
            0,
            vec![("id", In::Any(Any::from(ids[7].as_str())))]
                .into_iter()
                .collect::<MapPrelim>(),
        );
        same(&d, &ids);
        assert_eq!(places(&d, &ids[7]).0, Some((p.clone(), 0)));
    }

    /// R3-6 (OR90) : deux traits sans `id` lisible ne partagent pas un contour.
    #[test]
    fn cached_outline_without_id_is_not_shared() {
        let d = Document::blank();
        let style = StrokeStyle {
            color: "#000000".into(),
            width: 4.0,
        };
        let line = |y: f32| {
            [0.0f32, 50.0, 100.0].map(|x| InkPoint {
                x,
                y,
                pressure: 0.5,
            })
        };
        let a = d.cached_outline("", &style, &line(0.0), false);
        let b = d.cached_outline("", &style, &line(500.0), false);
        assert_ne!(a[..], b[..], "contour du premier trait rendu au second");
    }
}
