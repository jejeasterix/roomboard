// OH21 (décision 0340) : essais de l'analyseur de littéraux Rust de l'essai du vocabulaire.
// Le contrôle des fichiers réels est dans `vocabulaire.test.ts` ; ici, seulement l'outil.
import { describe, expect, it } from "vitest";
import { extraireTextesRust } from "./vocabulaire-rust";

const textes = (source: string): string[] => extraireTextesRust(source, "x.rs").map((t) => t.texte);

describe("l'essai du vocabulaire : analyseur de littéraux Rust", () => {
  it("lit une chaîne simple, avec sa ligne et sans dispense", () => {
    expect(extraireTextesRust(`fn a() {\n    let s = "objet 3D";\n}`, "x.rs")).toEqual([
      { fichier: "x.rs", texte: "objet 3D", ligne: 2, dispense: null },
    ]);
  });

  it("lit les chaînes brutes, avec ou sans dièses, guillemets compris", () => {
    expect(textes(`let a = r"des objets"; let b = r#"un "objet" 3D"#; let c = r##"x"# objet"##;`)).toEqual([
      "des objets",
      'un "objet" 3D',
      'x"# objet',
    ]);
  });

  it("décode les échappements et les chaînes sur plusieurs lignes", () => {
    expect(textes(`let a = "un\\tobjet\\n\\u{e9}\\x41\\\\ \\"q\\"";`)).toEqual(['un objet éA\\ "q"']);
    expect(textes(`let a = "premier \\\n        second";`)).toEqual(["premier second"]);
  });

  it("ignore tous les commentaires : //, ///, //!, /* */ (imbriqués) et doc", () => {
    const src = `//! "objet"\n/// "objet"\n// "objet"\n/* "objet" /* "objet" */ "objet" */\nlet a = "reste"; // "objet"`;
    expect(textes(src)).toEqual(["reste"]);
  });

  it("ne confond pas apostrophe, durée de vie et caractère avec une chaîne", () => {
    const src = `fn f<'a>(x: &'a str) -> &'a str { let c = '"'; let d = '\\''; let e = 'é'; let s = "ok"; x }`;
    expect(textes(src)).toEqual(["ok"]);
  });

  it("ignore un bloc #[cfg(test)], une fonction #[test] et un élément #[cfg(test)] terminé par un point-virgule", () => {
    const src = [
      `fn a() { let s = "avant"; }`,
      `#[cfg(test)]`,
      `mod tests { use super::*; #[test] fn t() { let s = "objet"; if x { let _ = "objet"; } } }`,
      `#[test]`,
      `fn seul() { let s = "objet"; }`,
      `#[cfg(test)] const T: [&str; 1] = ["objet"];`,
      `#[cfg(all(test, unix))] fn u() { let s = "objet"; }`,
      `fn b() { let s = "après"; }`,
    ].join("\n");
    expect(textes(src)).toEqual(["avant", "après"]);
  });

  it("ne saute que l'élément visé : champ, variante et bras de match marqués #[cfg(test)]", () => {
    expect(textes(`struct S { #[cfg(test)] essai: u8, b: u8 } fn f() -> String { "un".into() }`)).toEqual(["un"]);
    expect(textes(`enum E { A, #[cfg(test)] B } impl E { fn nom(&self) -> &str { "deux" } }`)).toEqual(["deux"]);
    expect(textes(`fn f(n: u8) -> &str { match n { #[cfg(test)] 0 => "objet", 1 => "trois", _ => "quatre" } }`)).toEqual(["trois", "quatre"]);
  });

  it("ne saute que le code d'essai : cfg(any(test, …)) et cfg(not(any(test, …))) restent lus", () => {
    expect(textes(`#[cfg(any(test, feature = "demo"))] fn a() { let s = "un"; }`)).toEqual(["un"]);
    expect(textes(`#[cfg(not(any(test, feature = "x")))] fn a() { let s = "deux"; }`)).toEqual(["deux"]);
    expect(textes(`#[cfg(all(test, feature = "x"))] fn a() { let s = "objet"; }`)).toEqual([]);
  });

  it("#![cfg(test)] en tête de fichier saute tout le fichier ; dans un module, seulement ce qui suit n'est pas perdu", () => {
    expect(textes(`#![cfg(test)]\nfn a() { let s = "objet"; }`)).toEqual([]);
    expect(textes(`mod m { #![cfg(test)] }\nfn a() { let s = "vu"; }`)).toEqual(["vu"]);
  });

  it("garde le code compilé hors essai : #[cfg(not(test))] est lu", () => {
    expect(textes(`#[cfg(not(test))]\nfn a() { let s = "objet"; }`)).toEqual(["objet"]);
  });

  it("ignore les chaînes des attributs", () => {
    const src = `#[wasm_bindgen(js_name = "objet")]\n#[serde(rename = "objet")]\n#![allow(clippy::all)]\nfn a() { let s = "vu"; }`;
    expect(textes(src)).toEqual(["vu"]);
  });

  it("ignore les journaux, les arrêts et les contrôles : jamais montrés", () => {
    const src = [
      `panic!("objet"); assert!(ok, "objet"); assert_eq!(a, b, "objet"); debug_assert!(ok, "objet");`,
      `unreachable!("objet"); todo!("objet"); println!("objet"); eprintln!("objet"); dbg!("objet");`,
      `log::warn!("objet"); tracing::info!("objet"); x.expect("objet");`,
      `console::log_1(&"objet".into());`,
      `let s = "vu";`,
    ].join("\n");
    expect(textes(src)).toEqual(["vu"]);
  });

  it("lit write!, format! et Err(...) : ce sont les textes montrés", () => {
    const src = `write!(f, "page inconnue : {id}")?; let m = format!("objet {n}"); Err("objet inconnu".into())`;
    expect(textes(src)).toEqual(["page inconnue : {}", "objet {}", "objet inconnu"]);
  });

  it("ignore les octets, extern, env! et include_str! : pas des textes", () => {
    const src = `let a = b"objet"; let b = br#"objet"#; extern "C" fn f() {} let v = env!("OBJET"); let t = include_str!("objet.txt"); let s = "vu";`;
    expect(textes(src)).toEqual(["vu"]);
  });

  it("remplace le nom d'un argument de format par {} et garde les accolades doublées", () => {
    expect(textes(`let m = format!("{objet} et {0:>5} fin {{objet}}");`)).toEqual(["{} et {} fin {objet}"]);
  });

  it("accepte une dispense avec raison sur la ligne d'avant, et seulement elle", () => {
    const src = `// vocabulaire : identifiant de stockage, jamais montré\nlet a = "objet";\nlet b = "autre";`;
    expect(extraireTextesRust(src, "x.rs").map((t) => [t.texte, t.dispense])).toEqual([
      ["objet", "identifiant de stockage, jamais montré"],
      ["autre", null],
    ]);
  });

  it("repère une dispense sans raison", () => {
    const src = `// vocabulaire :\nlet a = "objet";\n// vocabulaire :   \nlet b = "x";`;
    expect(extraireTextesRust(src, "x.rs").map((t) => t.dispense)).toEqual(["", ""]);
  });

  it("une dispense dans une chaîne ou une doc ne compte pas", () => {
    const src = `/// vocabulaire : doc\nlet a = "objet";`;
    expect(extraireTextesRust(src, "x.rs").map((t) => t.dispense)).toEqual([null]);
  });
});
