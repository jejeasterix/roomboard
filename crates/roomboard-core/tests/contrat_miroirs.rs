//! OJ70 : contrat des miroirs TS/Rust. Les mêmes cas (`tests/fixtures/contrat-miroirs.json`) sont rejoués côté page par
//! `apps/web/src/core/contrat-miroirs.test.ts` ; si un côté change seul, l'un des deux tests rougit.
use roomboard_core::element::{compose, invert};
use roomboard_core::gradient::{gradient_from_parts, valid_gradient};
use roomboard_core::shape::{arrow_wings, normalize, ShapeKind};
use serde_json::Value;
use yrs::Any;

fn cases() -> Value {
    let path = std::path::Path::new(env!("CARGO_MANIFEST_DIR"))
        .join("tests/fixtures/contrat-miroirs.json");
    serde_json::from_str(&std::fs::read_to_string(path).expect("fichier de cas")).expect("JSON")
}

/// Nombre du fichier : un nombre JSON, ou `{"f64": "nan" | "inf" | "-inf"}` (JSON ne sait pas les écrire).
fn num(v: &Value) -> Option<f64> {
    match v {
        Value::Number(n) => n.as_f64(),
        Value::Object(o) => match o.get("f64")?.as_str()? {
            "nan" => Some(f64::NAN),
            "inf" => Some(f64::INFINITY),
            "-inf" => Some(f64::NEG_INFINITY),
            _ => None,
        },
        _ => None,
    }
}

fn nums(v: &Value) -> Vec<f64> {
    v.as_array()
        .expect("tableau")
        .iter()
        .map(|x| num(x).expect("nombre"))
        .collect()
}

/// Entrée brute du fichier → `Any` positionnel du cœur (chaîne ou nombre ; autre chose : le cas est invalide).
fn any_of(v: &Value) -> Any {
    match v {
        Value::String(s) => Any::String(s.as_str().into()),
        other => Any::from(num(other).expect("nombre")),
    }
}

fn near(a: f64, b: f64, tol: f64, what: &str) {
    if !a.is_finite() || !b.is_finite() {
        // NaN = NaN, inf = inf (même signe) : le fichier peut écrire une sortie non finie.
        assert!(
            a.to_bits() == b.to_bits() || (a.is_nan() && b.is_nan()),
            "{what} : {a} ≠ {b}"
        );
        return;
    }
    assert!(
        (a - b).abs() <= tol * (1.0 + b.abs()),
        "{what} : {a} ≠ {b} (tolérance {tol})"
    );
}

/// Sortie attendue : `null` dans le fichier = le calcul refuse (`None`) ; sinon les valeurs, à la tolérance près.
fn expect_out(got: Option<&[f64]>, out: &Value, tol: f64, what: &str) {
    match (got, out.is_null()) {
        (None, true) => {}
        (Some(g), false) => near_all(g, &nums(out), tol, what),
        (g, _) => panic!("{what} : obtenu {g:?}, attendu {out}"),
    }
}

fn near_all(a: &[f64], b: &[f64], tol: f64, what: &str) {
    assert_eq!(a.len(), b.len(), "{what} : longueurs");
    for (k, (x, y)) in a.iter().zip(b).enumerate() {
        near(*x, *y, tol, &format!("{what}[{k}]"));
    }
}

/// Genres connus du cœur, listés par un `match` sans `_` : une variante de plus empêche de compiler ici.
fn known_kinds() -> Vec<&'static str> {
    [
        ShapeKind::Rect,
        ShapeKind::Ellipse,
        ShapeKind::Diamond,
        ShapeKind::Line,
        ShapeKind::Arrow,
    ]
    .into_iter()
    .map(|k| match k {
        ShapeKind::Rect
        | ShapeKind::Ellipse
        | ShapeKind::Diamond
        | ShapeKind::Line
        | ShapeKind::Arrow => k.as_str(),
    })
    .collect()
}

#[test]
fn les_sections_ne_sont_pas_vides() {
    let c = cases();
    for k in [
        "gradient_valid",
        "gradient_parts",
        "gradient_parts_rust_only",
        "shape_kinds",
        "normalize",
        "arrow_wings",
        "compose",
        "invert",
    ] {
        assert!(!c[k].as_array().expect(k).is_empty(), "section vide : {k}");
    }
}

#[test]
fn valid_gradient_suit_le_fichier_de_cas() {
    let c = cases();
    for case in c["gradient_valid"].as_array().unwrap() {
        let raw = case["raw"].as_array();
        let got = raw.is_some_and(|r| valid_gradient(&r.iter().map(any_of).collect::<Vec<_>>()));
        assert_eq!(got, case["valid"].as_bool().unwrap(), "{}", case["name"]);
    }
}

#[test]
fn gradient_from_parts_suit_le_fichier_de_cas() {
    let c = cases();
    let parts = |case: &Value| {
        let colors: Vec<String> = case["colors"]
            .as_array()
            .unwrap()
            .iter()
            .map(|s| s.as_str().unwrap().to_owned())
            .collect();
        gradient_from_parts(&nums(&case["nums"]), &colors)
    };
    for case in c["gradient_parts"].as_array().unwrap() {
        let got = parts(case);
        match case["bridge"].as_str().unwrap() {
            // Le pont accepte, contenu relu à l'identique.
            "accepts" => {
                let want: Vec<Any> = case["raw"].as_array().unwrap().iter().map(any_of).collect();
                assert_eq!(got, Some(want), "{}", case["name"]);
            }
            // Le pont refuse la forme.
            "refuses" => assert_eq!(got, None, "{}", case["name"]),
            // Le pont laisse passer, `valid_gradient` refuse ensuite (NaN, couleur vide).
            "passes_then_invalid" => {
                assert!(got.is_some_and(|g| !valid_gradient(&g)), "{}", case["name"])
            }
            other => panic!("bridge inconnu : {other}"),
        }
    }
    // Garde-fous du pont que la page ne produit jamais : Rust seul.
    for case in c["gradient_parts_rust_only"].as_array().unwrap() {
        assert_eq!(parts(case), None, "{}", case["name"]);
    }
}

#[test]
fn formes_suivent_le_fichier_de_cas() {
    let c = cases();
    let tol = c["tolerance"].as_f64().unwrap();
    let mut listed: Vec<&str> = c["shape_kinds"]
        .as_array()
        .unwrap()
        .iter()
        .filter(|k| k["parsed"].as_bool().unwrap())
        .map(|k| k["name"].as_str().unwrap())
        .collect();
    let mut known = known_kinds();
    listed.sort_unstable();
    known.sort_unstable();
    assert_eq!(
        listed, known,
        "un genre de forme n'est pas dans le fichier de cas (ou l'inverse)"
    );
    for k in c["shape_kinds"].as_array().unwrap() {
        let kind = ShapeKind::parse(k["name"].as_str().unwrap());
        assert_eq!(
            kind.is_some(),
            k["parsed"].as_bool().unwrap(),
            "parse {}",
            k["name"]
        );
        if let Some(kind) = kind {
            assert_eq!(
                kind.is_segment(),
                k["segment"].as_bool().unwrap(),
                "segment {}",
                k["name"]
            );
            assert_eq!(kind.as_str(), k["name"].as_str().unwrap());
        }
    }
    for n in c["normalize"].as_array().unwrap() {
        let kind = ShapeKind::parse(n["kind"].as_str().unwrap()).expect("genre");
        let (x0, y0, x1, y1) = (
            num(&n["x0"]).unwrap(),
            num(&n["y0"]).unwrap(),
            num(&n["x1"]).unwrap(),
            num(&n["y1"]).unwrap(),
        );
        let (tx, ty, w, h) = normalize(kind, x0, y0, x1, y1);
        near_all(
            &[tx, ty, w, h],
            &nums(&n["out"]),
            tol,
            &format!("normalize {n}"),
        );
    }
    for a in c["arrow_wings"].as_array().unwrap() {
        let got = arrow_wings(
            num(&a["w"]).unwrap(),
            num(&a["h"]).unwrap(),
            num(&a["width"]).unwrap() as f32,
        );
        expect_out(
            got.as_ref().map(|g| &g[..]),
            &a["out"],
            tol,
            &format!("arrow_wings {a}"),
        );
    }
}

#[test]
fn matrices_suivent_le_fichier_de_cas() {
    let c = cases();
    let tol = c["tolerance"].as_f64().unwrap();
    let six = |v: &Value| -> [f64; 6] { nums(v).try_into().expect("6 nombres") };
    for t in c["compose"].as_array().unwrap() {
        near_all(
            &compose(&six(&t["m"]), &six(&t["t"])),
            &nums(&t["out"]),
            tol,
            &format!("compose {t}"),
        );
    }
    for t in c["invert"].as_array().unwrap() {
        let got = invert(&six(&t["m"]));
        expect_out(
            got.as_ref().map(|g| &g[..]),
            &t["out"],
            tol,
            &format!("invert {t}"),
        );
    }
}
