//! OH68 (D3, D5, DA1) : dégradé d'une forme, tableau positionnel `Any::Array`
//! `[kind, a, b, c, d, e, f, x0, y0, r0, x1, y1, r1, o₁, "#c₁", …]` ; le cœur ne fait que contrôler, lire et écrire.
use yrs::{Any, Map, MapRef, Out, ReadTxn};

use crate::commands::valid_matrix;
use crate::element::any_f64;
use crate::image::parse_rgb_hex;

pub const GRADIENT_HEAD: usize = 13;
pub const GRADIENT_STOPS_MIN: usize = 2;
pub const GRADIENT_STOPS_MAX: usize = 32;
pub const GRADIENT_COORD_MAX: f64 = 10_000.0;

/// D5 : 2 à 32 arrêts, offsets dans [0, 1] croissants, `#rrggbb` minuscules, matrice valide, coordonnées finies
/// et |v| ≤ 10 000, rayons ≥ 0 dont un > 0 pour un radial.
pub fn valid_gradient(g: &[Any]) -> bool {
    let n = g.len();
    let stops = GRADIENT_HEAD + 2 * GRADIENT_STOPS_MIN..=GRADIENT_HEAD + 2 * GRADIENT_STOPS_MAX;
    if !stops.contains(&n) || !(n - GRADIENT_HEAD).is_multiple_of(2) {
        return false;
    }
    let radial = match &g[0] {
        Any::String(s) if &**s == "linear" => false,
        Any::String(s) if &**s == "radial" => true,
        _ => return false,
    };
    let Some(v) = g[1..GRADIENT_HEAD]
        .iter()
        .map(any_f64)
        .collect::<Option<Vec<f64>>>()
    else {
        return false;
    };
    if !valid_matrix(&[v[0], v[1], v[2], v[3], v[4], v[5]]) {
        return false;
    }
    let geo = &v[6..12];
    if geo
        .iter()
        .any(|x| !(x.is_finite() && x.abs() <= GRADIENT_COORD_MAX))
    {
        return false;
    }
    if radial && (geo[2] < 0.0 || geo[5] < 0.0 || (geo[2] == 0.0 && geo[5] == 0.0)) {
        return false;
    }
    let mut last = 0.0;
    for pair in g[GRADIENT_HEAD..].chunks(2) {
        let Some(o) = any_f64(&pair[0]) else {
            return false;
        };
        if !(o.is_finite() && (0.0..=1.0).contains(&o) && o >= last) {
            return false;
        }
        last = o;
        if !matches!(&pair[1], Any::String(c) if parse_rgb_hex(c).is_some()) {
            return false;
        }
    }
    true
}

/// Pont (T5) : `nums` = `[0 linéaire | 1 radial, a…f, x0, y0, r0, x1, y1, r1, o₁, o₂, …]`, `colors` = une couleur par
/// offset ; forme fausse : `None` (« style invalide »). Le contenu est contrôlé ensuite par `valid_gradient`.
pub fn gradient_from_parts(nums: &[f64], colors: &[String]) -> Option<Vec<Any>> {
    let kind = match nums.first()? {
        k if *k == 0.0 => "linear",
        k if *k == 1.0 => "radial",
        _ => return None,
    };
    if nums.len() < GRADIENT_HEAD || nums.len() - GRADIENT_HEAD != colors.len() {
        return None;
    }
    let mut g = Vec::with_capacity(GRADIENT_HEAD + 2 * colors.len());
    g.push(Any::String(kind.into()));
    g.extend(nums[1..GRADIENT_HEAD].iter().map(|x| Any::from(*x)));
    for (o, c) in nums[GRADIENT_HEAD..].iter().zip(colors) {
        g.push(Any::from(*o));
        g.push(Any::String(c.as_str().into()));
    }
    Some(g)
}

/// Lecture tolérante (D5, U3) : illisible = absent, gardé tel quel dans le fichier.
pub(crate) fn read_gradient<T: ReadTxn>(txn: &T, e: &MapRef) -> Option<Vec<Any>> {
    match e.get(txn, "gradient") {
        Some(Out::Any(Any::Array(a))) if valid_gradient(&a) => Some(a.to_vec()),
        _ => None,
    }
}

/// Vue (D3) : nombres et chaînes à plat, sans le `Serialize` générique d'`Any` (budget Wasm, D34).
pub(crate) fn ser_flat<S: serde::Serializer>(
    g: &Option<Vec<Any>>,
    s: S,
) -> Result<S::Ok, S::Error> {
    use serde::ser::SerializeSeq;
    let g = g.as_deref().unwrap_or(&[]);
    let mut q = s.serialize_seq(Some(g.len()))?;
    for a in g {
        match a {
            Any::String(t) => q.serialize_element(&**t)?,
            other => q.serialize_element(&any_f64(other).unwrap_or(f64::NAN))?,
        }
    }
    q.end()
}
