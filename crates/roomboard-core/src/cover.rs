//! OH13 (cadrage #2, #3, #5, #10, DA-2) : rideau et projecteur d'une page, rangés dans la racine `covers` (`Y.Map`
//! id de page → `Y.Map { curtain?, spotlight? }`), hors de la portée de l'historique ; toute écriture passe par une
//! transaction sans origine. Lecture tolérante (U3, G4) : un champ illisible donne `None`, jamais une page illisible.
use yrs::types::AsPrelim;
use yrs::{Map, MapPrelim, MapRef, Out, ReadTxn, TransactionMut};

use crate::commands::CommandError;
use crate::element::{finite_positive, out_f64, out_string};

pub const MIN_SHADE: f64 = 0.3;
pub const MAX_SHADE: f64 = 1.0;
pub const DEFAULT_SHADE: f64 = 0.75;
const CURTAIN: &str = "curtain";
const SPOTLIGHT: &str = "spotlight";
const EDGES: [&str; 4] = ["top", "bottom", "left", "right"];

/// Rideau : bords en unités de page ; `None` = bord de l'écran. Zone couverte = le rectangle entre les quatre bords.
#[derive(Debug, Clone, PartialEq, serde::Serialize)]
pub struct Curtain {
    pub top: Option<f64>,
    pub bottom: Option<f64>,
    pub left: Option<f64>,
    pub right: Option<f64>,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, serde::Serialize)]
#[serde(rename_all = "lowercase")]
pub enum SpotShape {
    Round,
    Rect,
}

/// Projecteur : cadre `x, y, w, h` (coin haut gauche, unités de page), ombre de 0,3 à 1.
#[derive(Debug, Clone, PartialEq, serde::Serialize)]
pub struct Spotlight {
    pub shape: SpotShape,
    pub x: f64,
    pub y: f64,
    pub w: f64,
    pub h: f64,
    pub shade: f64,
}

impl Curtain {
    fn edges(&self) -> [Option<f64>; 4] {
        [self.top, self.bottom, self.left, self.right]
    }
}

fn entry<T: ReadTxn>(txn: &T, covers: &MapRef, page: &str) -> Option<MapRef> {
    match covers.get(txn, page) {
        Some(Out::YMap(m)) => Some(m),
        _ => None,
    }
}

pub(crate) fn read_curtain<T: ReadTxn>(txn: &T, covers: &MapRef, page: &str) -> Option<Curtain> {
    let Some(Out::YMap(c)) = entry(txn, covers, page)?.get(txn, CURTAIN) else {
        return None;
    };
    let edge = |k: &str| out_f64(c.get(txn, k)).filter(|v| v.is_finite());
    Some(Curtain {
        top: edge("top"),
        bottom: edge("bottom"),
        left: edge("left"),
        right: edge("right"),
    })
}

pub(crate) fn read_spotlight<T: ReadTxn>(
    txn: &T,
    covers: &MapRef,
    page: &str,
) -> Option<Spotlight> {
    let Some(Out::YMap(s)) = entry(txn, covers, page)?.get(txn, SPOTLIGHT) else {
        return None;
    };
    let finite = |k: &str| out_f64(s.get(txn, k)).filter(|v| v.is_finite());
    let positive = |k: &str| out_f64(s.get(txn, k)).filter(|v| finite_positive(*v));
    Some(Spotlight {
        // Valeur inconnue : lue rond, gardée telle quelle (U3) : rien n'est réécrit à la lecture.
        shape: match out_string(s.get(txn, "shape")).as_deref() {
            Some("rect") => SpotShape::Rect,
            _ => SpotShape::Round,
        },
        x: finite("x")?,
        y: finite("y")?,
        w: positive("w")?,
        h: positive("h")?,
        shade: out_f64(s.get(txn, "shade"))
            .filter(|v| (MIN_SHADE..=MAX_SHADE).contains(v))
            .unwrap_or(DEFAULT_SHADE),
    })
}

pub(crate) fn validate_curtain(c: &Curtain) -> Result<(), CommandError> {
    if c.edges().iter().flatten().all(|v| v.is_finite()) {
        Ok(())
    } else {
        Err(CommandError::BadCover)
    }
}

pub(crate) fn validate_spotlight(s: &Spotlight) -> Result<(), CommandError> {
    let ok = s.x.is_finite()
        && s.y.is_finite()
        && finite_positive(s.w)
        && finite_positive(s.h)
        && (MIN_SHADE..=MAX_SHADE).contains(&s.shade);
    if ok {
        Ok(())
    } else {
        Err(CommandError::BadCover)
    }
}

/// Carte neuve sous `key` de l'entrée de la page (entrée créée au besoin), remplie ensuite valeur par valeur : même
/// contenu qu'une `MapPrelim` posée d'un coup, sans table de hachage à construire (taille du module Wasm).
fn new_field(txn: &mut TransactionMut, covers: &MapRef, page: &str, key: &str) -> MapRef {
    let e = match entry(txn, covers, page) {
        Some(e) => e,
        None => covers.insert(txn, page, MapPrelim::default()),
    };
    e.insert(txn, key, MapPrelim::default())
}

/// Retire un champ de l'entrée ; une entrée vidée est retirée.
fn remove_field(txn: &mut TransactionMut, covers: &MapRef, page: &str, key: &str) {
    if let Some(m) = entry(txn, covers, page) {
        m.remove(txn, key);
        if m.len(txn) == 0 {
            covers.remove(txn, page);
        }
    }
}

/// Valeur demandée par `SetCurtain` ou `SetSpotlight` (`None` retire) : une seule commande pour les deux champs.
pub(crate) enum Cover<'a> {
    Curtain(Option<&'a Curtain>),
    Spotlight(Option<&'a Spotlight>),
}

impl Cover<'_> {
    /// `BadCover` si la valeur posée est invalide ; retirer est toujours valide.
    pub(crate) fn validate(&self) -> Result<(), CommandError> {
        match self {
            Cover::Curtain(Some(c)) => validate_curtain(c),
            Cover::Spotlight(Some(s)) => validate_spotlight(s),
            _ => Ok(()),
        }
    }

    /// Vrai si la lecture tolérante rend déjà la valeur demandée (D38, U3).
    pub(crate) fn is_current<T: ReadTxn>(&self, txn: &T, covers: &MapRef, page: &str) -> bool {
        match self {
            Cover::Curtain(c) => read_curtain(txn, covers, page).as_ref() == *c,
            Cover::Spotlight(s) => read_spotlight(txn, covers, page).as_ref() == *s,
        }
    }

    pub(crate) fn write(&self, txn: &mut TransactionMut, covers: &MapRef, page: &str) {
        match *self {
            Cover::Curtain(None) => remove_field(txn, covers, page, CURTAIN),
            Cover::Spotlight(None) => remove_field(txn, covers, page, SPOTLIGHT),
            // Bord absent : clé absente (bord de l'écran).
            Cover::Curtain(Some(c)) => {
                let m = new_field(txn, covers, page, CURTAIN);
                for (k, v) in EDGES.into_iter().zip(c.edges()) {
                    if let Some(v) = v {
                        m.insert(txn, k, v);
                    }
                }
            }
            Cover::Spotlight(Some(s)) => {
                let m = new_field(txn, covers, page, SPOTLIGHT);
                let shape = match s.shape {
                    SpotShape::Round => "round",
                    SpotShape::Rect => "rect",
                };
                m.insert(txn, "shape", shape);
                let frame = [s.x, s.y, s.w, s.h, s.shade];
                for (k, v) in ["x", "y", "w", "h", "shade"].into_iter().zip(frame) {
                    m.insert(txn, k, v);
                }
            }
        }
    }
}

/// Vrai si la page a une entrée `covers` : lu avant d'ouvrir une transaction, sans entrée aucune transaction de plus
/// (`copy::tests::duplicate_page_new_ids_after_source` compte une transaction par duplication).
pub(crate) fn has_entry<T: ReadTxn>(txn: &T, covers: &MapRef, page: &str) -> bool {
    entry(txn, covers, page).is_some()
}

/// `DuplicatePage` (#10) : recopie l'entrée de `from` sous `to` ; faux sans entrée (aucune écriture).
pub(crate) fn copy_entry(txn: &mut TransactionMut, covers: &MapRef, from: &str, to: &str) -> bool {
    let Some(m) = entry(txn, covers, from) else {
        return false;
    };
    let prelim = m.as_prelim(txn);
    covers.insert(txn, to, prelim);
    true
}

/// Accès bruts pour les tests d'intégration (U3) : valeur de `shape` écrite par un autre écrivain.
#[doc(hidden)]
pub mod testing {
    use yrs::{In, Map, Out};

    use crate::document::Document;
    use crate::element::out_string;

    pub fn set_raw_shape(d: &Document, page: &str, shape: &str) {
        let covers = d.covers_ref().clone();
        let mut txn = d.transact_untracked();
        if let Some(Out::YMap(e)) = covers.get(&txn, page) {
            if let Some(Out::YMap(s)) = e.get(&txn, super::SPOTLIGHT) {
                s.insert(&mut txn, "shape", In::from(shape));
            }
        }
    }

    pub fn raw_shape(d: &Document, page: &str) -> Option<String> {
        let txn = d.read();
        let Some(Out::YMap(e)) = d.covers_ref().get(&txn, page) else {
            return None;
        };
        let Some(Out::YMap(s)) = e.get(&txn, super::SPOTLIGHT) else {
            return None;
        };
        out_string(s.get(&txn, "shape"))
    }
}
