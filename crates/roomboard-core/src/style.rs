//! OG11 (déc. 25, DA-1, DA-5) : `SetStyle` — un patch de style appliqué aux éléments qui admettent chaque champ, en une
//! seule étape d'annulation. Les écritures effectives sont calculées d'abord dans une transaction de lecture : aucune
//! transaction d'écriture ni étape quand rien ne change (D38). Un neutre retire le champ, jamais il ne s'écrit (G12).
use yrs::{Any, In, Map, MapRef};

use crate::commands::{Change, CommandError};
use crate::document::Document;
use crate::element::{
    finite_positive, out_string, read_look, read_polygon, valid_link, valid_money, ARROWHEADS,
    END_ARROWHEAD_DEFAULT, FILL_STYLES, LINE_HEIGHT_MAX, LINE_HEIGHT_MIN, LINE_HEIGHT_NEUTRAL,
    RELIEFS, SPACE_MAX, START_ARROWHEAD_DEFAULT, STROKE_STYLES, TEXT_ALIGNS, VARIABILITY_CONSTANT,
};
use crate::fill::{differs, set_or_remove};
use crate::fill_element::FILL_KIND;
use crate::media::MEDIA_KIND;
use crate::model3d::MODEL3D_KIND;
use crate::rich_text::valid_color;
use crate::table::TABLE_KIND;

/// Patch de style : `None` laisse le champ ; `Some(None)` le retire (neutre). `roughness: Some(0)` retire `roughness` et
/// `seed` ; `opacity` dans [0, 100], arrondie, `Some(100.0)` retire `opacity`. Lot 2 (T12) : une pointe égale à son
/// neutre (`none` au début, `arrow` à la fin) retire le champ, jamais elle ne s'écrit ; `link` n'admet que `valid_link`.
#[derive(Debug, Clone, Default, PartialEq)]
pub struct StylePatch {
    pub color: Option<String>,
    pub width: Option<f32>,
    pub fill: Option<Option<String>>,
    pub stroke_style: Option<Option<String>>,
    pub roughness: Option<u8>,
    pub roundness: Option<Option<String>>,
    pub opacity: Option<f64>,
    pub fill_style: Option<Option<String>>,
    pub start_arrowhead: Option<Option<String>>,
    pub end_arrowhead: Option<Option<String>>,
    pub text_align: Option<Option<String>>,
    pub link: Option<Option<String>>,
    /// OG23 : `Some(Some("constant"))` pose la pression constante, `Some(None)` la retire ; traits seuls.
    pub variability: Option<Option<String>>,
    /// OG23 (T10) : `Some(true)` pose « Glisser une copie », `Some(false)` le retire ; traits, formes, textes, images
    /// (genres dont l'aspect est lu) ; tableaux, médias, objets 3D et zones ignorés sans erreur.
    pub drag_copy: Option<bool>,
    /// OG12 (n° 12 c) : `Some(Some(true))` écrit `elbowed`, `Some(None)` et `Some(Some(false))` le retirent ; flèche seulement.
    pub elbowed: Option<Option<bool>>,
    /// OG91 (D2, D5) : interligne du texte, dans [`LINE_HEIGHT_MIN`, `LINE_HEIGHT_MAX`] ; `Some(Some(1.25))` (neutre) et
    /// `Some(None)` retirent la clé ; texte seul.
    pub line_height: Option<Option<f64>>,
    /// OG91 : espace avant le paragraphe, dans [0, `SPACE_MAX`] ; `Some(Some(0.0))` et `Some(None)` retirent la clé.
    pub space_before: Option<Option<f64>>,
    /// OG91 : espace après le paragraphe, même domaine que `space_before`.
    pub space_after: Option<Option<f64>>,
    /// OH68 (D6) : `Some(Some(g))` pose, `Some(None)` retire ; formes remplissables ; `fill` seul le retire.
    pub gradient: Option<Option<Vec<Any>>>,
    /// OT90 : `Some(Some("block" | "slab"))` pose le relief, `Some(None)` le retire ; formes remplissables seules.
    pub relief: Option<Option<String>>,
    /// OT91 : `Some(Some("EUR/coin/200"))` pose la marque de monnaie, `Some(None)` la retire ; formes remplissables seules.
    pub money: Option<Option<String>>,
}

/// `Some(Some(x))` non fini ou hors de `[lo, hi]`.
fn out_of_range(v: Option<Option<f64>>, lo: f64, hi: f64) -> bool {
    matches!(v, Some(Some(x)) if !(x.is_finite() && (lo..=hi).contains(&x)))
}

/// `Some(Some(s))` hors de `allowed`.
fn outside(v: &Option<Option<String>>, allowed: &[&str]) -> bool {
    matches!(v, Some(Some(s)) if !allowed.contains(&s.as_str()))
}

impl StylePatch {
    /// Tout le patch est validé avant la moindre lecture ; rend l'opacité arrondie.
    fn validate(&self) -> Result<Option<u8>, CommandError> {
        let bad = Err(CommandError::BadStyle);
        if self.color.as_deref().is_some_and(|c| !valid_color(c)) {
            return bad;
        }
        if self.width.is_some_and(|w| !finite_positive(f64::from(w))) {
            return bad;
        }
        if matches!(&self.fill, Some(Some(c)) if !valid_color(c)) {
            return bad;
        }
        if matches!(&self.gradient, Some(Some(g)) if !crate::gradient::valid_gradient(g)) {
            return bad;
        }
        if matches!(&self.stroke_style, Some(Some(s)) if !STROKE_STYLES.contains(&s.as_str())) {
            return bad;
        }
        if self.roughness.is_some_and(|r| r > 2) {
            return bad;
        }
        if matches!(&self.roundness, Some(Some(s)) if s != "round") {
            return bad;
        }
        if outside(&self.fill_style, &FILL_STYLES)
            || outside(&self.start_arrowhead, &ARROWHEADS)
            || outside(&self.end_arrowhead, &ARROWHEADS)
            || outside(&self.text_align, &TEXT_ALIGNS)
            || matches!(&self.link, Some(Some(l)) if !valid_link(l))
            || outside(&self.variability, &[VARIABILITY_CONSTANT])
            || outside(&self.relief, &RELIEFS)
            || matches!(&self.money, Some(Some(m)) if !valid_money(m))
            || out_of_range(self.line_height, LINE_HEIGHT_MIN, LINE_HEIGHT_MAX)
            || out_of_range(self.space_before, 0.0, SPACE_MAX)
            || out_of_range(self.space_after, 0.0, SPACE_MAX)
        {
            return bad;
        }
        match self.opacity {
            None => Ok(None),
            Some(o) if o.is_finite() && (0.0..=100.0).contains(&o) => Ok(Some(o.round() as u8)),
            Some(_) => bad,
        }
    }
}

/// Écriture d'une pointe : son neutre `default` retire le champ (DA-5).
fn head(v: &Option<String>, default: &str) -> Option<In> {
    v.as_deref().filter(|s| *s != default).map(In::from)
}

/// Nombre écrit comme `style_fields` et `look_fields` (`Any` d'un `f64`).
fn num(x: f64) -> In {
    In::Any(Any::from(x))
}

/// Graine neuve (`apply`) : FNV-1a des octets d'un `uuid_v4` de yrs.
pub(crate) fn random_seed() -> u32 {
    let u = yrs::uuid_v4();
    u.as_bytes().iter().fold(0x811c_9dc5_u32, |h, b| {
        (h ^ u32::from(*b)).wrapping_mul(0x0100_0193)
    })
}

/// Écritures du patch pour un élément de genre `kind` (forme `shape`), champs inapplicables sautés (DA-1, déc. 25).
/// `seed` : `Some(graine)` à écrire avec le tracé, `None` si le tracé ne demande pas de graine neuve.
fn writes_for(
    kind: &str,
    shape: Option<&str>,
    polygon: bool,
    p: &StylePatch,
    opacity: Option<u8>,
    seed: Option<u32>,
) -> Vec<(&'static str, Option<In>)> {
    let is_shape = kind == "shape";
    // OG12 lot 2a : fond admis sur une forme pleine et sur une ligne fermée ; `roundness` inapplicable à la ligne
    // fermée (H5) comme au losange.
    let filled = is_shape && (matches!(shape, Some("rect" | "ellipse" | "diamond")) || polygon);
    let mut w = Vec::new();
    if let Some(c) = &p.color {
        // H17 : la couleur de l'élément seule ; les couleurs posées sur une partie du texte restent.
        if matches!(kind, "stroke" | "shape" | "text") {
            w.push(("color", Some(In::from(c.as_str()))));
        }
    }
    if let Some(x) = p.width {
        if matches!(kind, "stroke" | "shape") {
            w.push(("width", Some(num(f64::from(x)))));
        }
    }
    if let Some(f) = &p.fill {
        if filled {
            w.push(("fill", f.as_deref().map(In::from)));
        }
    }
    if filled {
        match (&p.gradient, &p.fill) {
            (Some(g), _) => w.push((
                "gradient",
                g.as_ref().map(|g| In::Any(Any::Array(g.clone().into()))),
            )),
            (None, Some(_)) => w.push(("gradient", None)),
            (None, None) => {}
        }
    }
    if let Some(s) = &p.stroke_style {
        if is_shape {
            w.push(("strokeStyle", s.as_deref().map(In::from)));
        }
    }
    if let Some(r) = p.roughness {
        if is_shape {
            if r == 0 {
                w.push(("roughness", None));
                w.push(("seed", None));
            } else {
                w.push(("roughness", Some(num(f64::from(r)))));
                if let Some(s) = seed {
                    w.push(("seed", Some(num(f64::from(s)))));
                }
            }
        }
    }
    if let Some(s) = &p.roundness {
        if is_shape && !polygon && matches!(shape, Some("rect" | "line" | "arrow")) {
            w.push(("roundness", s.as_deref().map(In::from)));
        }
    }
    if let Some(o) = opacity {
        // OG73 (L3, D26) : « Cacher » vaut aussi pour le remplissage de zone ou d'ensemble de cases (`fill`), dont c'est le
        // seul champ d'aspect admis ; sa couleur passe par le Pot.
        if matches!(kind, "stroke" | "shape" | "text" | "image") || kind == FILL_KIND {
            w.push(("opacity", (o < 100).then(|| num(f64::from(o)))));
        }
    }
    if let Some(f) = &p.fill_style {
        if filled {
            w.push(("fillStyle", f.as_deref().map(In::from)));
        }
    }
    if let Some(r) = &p.relief {
        if filled {
            w.push(("relief", r.as_deref().map(In::from)));
        }
    }
    if let Some(m) = &p.money {
        if filled {
            w.push(("money", m.as_deref().map(In::from)));
        }
    }
    if is_shape && shape == Some("arrow") {
        if let Some(e) = p.elbowed {
            w.push((
                "elbowed",
                (e == Some(true)).then(|| In::Any(Any::Bool(true))),
            ));
        }
        if let Some(h) = &p.start_arrowhead {
            w.push(("startArrowhead", head(h, START_ARROWHEAD_DEFAULT)));
        }
        if let Some(h) = &p.end_arrowhead {
            w.push(("endArrowhead", head(h, END_ARROWHEAD_DEFAULT)));
        }
    }
    if kind == "text" {
        if let Some(a) = &p.text_align {
            w.push(("textAlign", a.as_deref().map(In::from)));
        }
        // OG91 (D4) : un neutre retire la clé, jamais il ne s'écrit.
        if let Some(x) = p.line_height {
            w.push((
                "lineHeight",
                x.filter(|v| *v != LINE_HEIGHT_NEUTRAL).map(num),
            ));
        }
        for (key, x) in [
            ("spaceBefore", p.space_before),
            ("spaceAfter", p.space_after),
        ] {
            if let Some(x) = x {
                w.push((key, x.filter(|v| *v != 0.0).map(num)));
            }
        }
    }
    if let Some(l) = &p.link {
        // Trait, forme, texte, image ; jamais le remplissage de zone (`fill`), dont l'aspect ne porte que l'opacité (OG73 L3).
        if matches!(kind, "stroke" | "shape" | "text" | "image") {
            w.push(("link", l.as_deref().map(In::from)));
        }
    }
    if let Some(v) = &p.variability {
        if kind == "stroke" {
            w.push(("variability", v.as_deref().map(In::from)));
        }
    }
    if let Some(b) = p.drag_copy {
        // Décision 29 : tout objet (trait, forme, texte, image, tableau, média, objet 3D) ; jamais le remplissage de zone.
        if matches!(kind, "stroke" | "shape" | "text" | "image")
            || kind == TABLE_KIND
            || kind == MEDIA_KIND
            || kind == MODEL3D_KIND
        {
            w.push(("dragCopy", b.then_some(In::Any(Any::Bool(true)))));
        }
    }
    w
}

impl Document {
    /// `SetStyle` (T2) : validation, puis plan des écritures effectives (lecture), puis une seule `transact_local`.
    /// La graine est tirée par `new_seed` seulement quand le tracé passe à 1 ou 2 depuis un autre niveau : au même
    /// niveau, aucune graine neuve (`actionProperties.tsx:783` d'Excalidraw).
    pub(crate) fn cmd_set_style(
        &mut self,
        ids: &[String],
        patch: &StylePatch,
        mut new_seed: impl FnMut() -> u32,
    ) -> Result<Change, CommandError> {
        let opacity = patch.validate()?;
        let mut plan: Vec<(MapRef, &'static str, Option<In>)> = Vec::new();
        let mut pages: Vec<String> = Vec::new();
        let mut touched: Vec<String> = Vec::new();
        let mut reroute: Vec<(String, MapRef)> = Vec::new();
        // C1 : cibles possibles touchées (ni ligne ni flèche : elles rompraient leurs propres liaisons dans `follow`).
        let mut targets: Vec<String> = Vec::new();
        {
            let txn = self.read();
            for id in ids {
                let found = self
                    .find_element(&txn, id)
                    .ok_or_else(|| CommandError::UnknownElement(id.clone()))?;
                let e = found.element;
                let kind = out_string(e.get(&txn, "kind")).unwrap_or_default();
                let shape = out_string(e.get(&txn, "shape"));
                let polygon = shape.as_deref() == Some("line") && read_polygon(&txn, &e);
                let seed = match patch.roughness {
                    Some(r @ 1..=2) if kind == "shape" => {
                        let l = read_look(&txn, &e);
                        (l.roughness != Some(r)).then(&mut new_seed)
                    }
                    _ => None,
                };
                let mut any = false;
                for (key, v) in writes_for(&kind, shape.as_deref(), polygon, patch, opacity, seed) {
                    if differs(&txn, &e, key, v.as_ref()) {
                        plan.push((e.clone(), key, v));
                        any = true;
                    }
                }
                // OG12 (n° 12 c) : changer de type coudé vide les points intérieurs dans la même étape (quitter : les
                // deux extrémités restent ; entrer : T4 reroute).
                let switched = patch.elbowed.is_some_and(|want| {
                    kind == "shape"
                        && shape.as_deref() == Some("arrow")
                        && (read_look(&txn, &e).elbowed == Some(true)) != (want == Some(true))
                });
                if switched && differs(&txn, &e, "points", None) {
                    plan.push((e.clone(), "points", None));
                    any = true;
                }
                if switched && patch.elbowed == Some(Some(true)) {
                    reroute.push((found.page_id.clone(), e.clone()));
                }
                let segment = kind == "shape"
                    && shape
                        .as_deref()
                        .and_then(crate::shape::ShapeKind::parse)
                        .is_some_and(|k| k.is_segment());
                if any && !segment && !targets.contains(id) {
                    targets.push(id.clone());
                }
                if any && !touched.contains(id) {
                    touched.push(id.clone());
                    if !pages.contains(&found.page_id) {
                        pages.push(found.page_id.clone());
                    }
                }
            }
        }
        if plan.is_empty() {
            return Ok(self.unchanged());
        }
        {
            let mut txn = self.transact_local();
            for (map, key, v) in plan {
                set_or_remove(&map, &mut txn, key, v);
            }
            // OG12 (n° 12 c) : passer à coudée reroute dans la même étape.
            for (page, e) in &reroute {
                crate::linear::reroute(self, &mut txn, page, e);
            }
            // C1 : épaisseur (écart) ou boîte d'une cible changée : ses lignes liées suivent dans la même étape.
            if !targets.is_empty() {
                crate::linear::follow(self, &mut txn, &targets, None);
            }
        }
        Ok(self.done(Change {
            pages,
            ids: touched,
            ..Default::default()
        }))
    }
}
