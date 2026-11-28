// OH21 (décision 0340) : lecture des textes montrés écrits en Rust, pour l'essai du vocabulaire.
// Un petit analyseur de littéraux (pas une expression régulière sur la ligne) : il saute les commentaires, les attributs,
// le code d'essai (`#[cfg(test)]`, `#[test]`), les journaux et les arrêts (`panic!`, `assert!`, `.expect(…)`), les octets.
// Limites connues : un texte porté par un attribut (`#[error("…")]` de thiserror) n'est pas lu ; tout `{nom}` d'une chaîne est lu comme un
// argument de format (`{}`), même hors `format!`.
import { readdirSync } from "node:fs";
import { join } from "node:path";

export interface Texte {
  readonly fichier: string;
  readonly texte: string;
  readonly ligne: number;
  /** null : pas de dispense ; "" : dispense sans raison ; sinon la raison. */
  readonly dispense: string | null;
}

interface Jeton {
  readonly genre: "id" | "p" | "s";
  readonly v: string;
  readonly ligne: number;
}

export const normaliser = (s: string): string => s.replace(/\s+/g, " ").trim();
const DISPENSE = /^\s*\/\/\s*vocabulaire\s*:(.*?)\s*$/;
const ECHAPPEMENTS: Readonly<Record<string, string>> = { n: "\n", r: "\r", t: "\t", "0": "\0", "\\": "\\", '"': '"', "'": "'" };
const ESPACE = /\s/;
const DEBUT_ID = /[\p{L}_]/u;
const SUITE_ID = /[\p{L}\p{N}_]/u;

/** Macros dont les chaînes ne sont jamais montrées : arrêts, contrôles, journaux, constantes de compilation. */
const MACROS_MUETTES: ReadonlySet<string> = new Set([
  "panic", "assert", "assert_eq", "assert_ne", "debug_assert", "debug_assert_eq", "debug_assert_ne",
  "unreachable", "unimplemented", "todo", "println", "eprintln", "print", "eprint", "dbg",
  "trace", "debug", "info", "warn", "error",
  "env", "option_env", "include_str", "include_bytes", "include", "cfg", "stringify", "compile_error", "module_path", "file",
]);
/** Appels dont les arguments ne sont jamais montrés : arrêt sur `Option`/`Result`, console du navigateur. */
const APPELS_MUETS: ReadonlySet<string> = new Set([
  "expect", "expect_err", "log_1", "log_2", "warn_1", "warn_2", "error_1", "error_2", "debug_1", "info_1",
]);
const OUVRANTS: Readonly<Record<string, string>> = { "(": ")", "[": "]", "{": "}" };

function decoder(corps: string): string {
  let sortie = "";
  for (let i = 0; i < corps.length; i++) {
    const c = corps[i] as string;
    if (c !== "\\") {
      sortie += c;
      continue;
    }
    const suite = corps[++i] ?? "";
    if (suite === "\n" || (suite === "\r" && corps[i + 1] === "\n")) {
      while (i + 1 < corps.length && ESPACE.test(corps[i + 1] as string)) i++;
    } else if (suite === "u" && corps[i + 1] === "{") {
      const fin = corps.indexOf("}", i);
      sortie += String.fromCodePoint(Number.parseInt(corps.slice(i + 2, fin).replaceAll("_", ""), 16));
      i = fin;
    } else if (suite === "x") {
      sortie += String.fromCharCode(Number.parseInt(corps.slice(i + 1, i + 3), 16));
      i += 2;
    } else sortie += ECHAPPEMENTS[suite] ?? suite;
  }
  return sortie;
}

/** Découpe un source Rust en identifiants, signes et chaînes (les commentaires, les caractères et les octets disparaissent). */
function decouper(source: string): Jeton[] {
  const jetons: Jeton[] = [];
  let ligne = 1;
  let i = 0;
  const avancer = (jusque: number): void => {
    for (; i < jusque; i++) if (source[i] === "\n") ligne++;
  };
  while (i < source.length) {
    const c = source[i] as string;
    if (ESPACE.test(c)) {
      avancer(i + 1);
    } else if (source.startsWith("//", i)) {
      const fin = source.indexOf("\n", i);
      avancer(fin < 0 ? source.length : fin);
    } else if (source.startsWith("/*", i)) {
      let profondeur = 0;
      let j = i;
      do {
        if (source.startsWith("/*", j)) {
          profondeur++;
          j += 2;
        } else if (source.startsWith("*/", j)) {
          profondeur--;
          j += 2;
        } else j++;
      } while (profondeur > 0 && j < source.length);
      avancer(j);
    } else if (c === '"' || (DEBUT_ID.test(c) && /^(?:b|c)?r#*"|^(?:b|c)"/.test(source.slice(i, i + 12)))) {
      const prefixe = /^(?:b|c)?r?/.exec(source.slice(i, i + 3))?.[0] ?? "";
      const brute = prefixe.endsWith("r");
      let j = i + prefixe.length;
      const diezes = brute ? (/^#*/.exec(source.slice(j))?.[0].length ?? 0) : 0;
      j += diezes + 1;
      const debut = j;
      let fin: number;
      if (brute) {
        fin = source.indexOf(`"${"#".repeat(diezes)}`, j);
        if (fin < 0) fin = source.length;
      } else {
        for (; j < source.length && source[j] !== '"'; j++) if (source[j] === "\\") j++;
        fin = j;
      }
      const corps = source.slice(debut, fin);
      if (!prefixe.startsWith("b")) jetons.push({ genre: "s", v: brute ? corps : decoder(corps), ligne });
      avancer(Math.min(source.length, fin + 1 + diezes));
    } else if (c === "'" || (c === "b" && source[i + 1] === "'")) {
      const debut = c === "b" ? i + 1 : i;
      if (source[debut + 1] === "\\") {
        const fin = source.indexOf("'", debut + 3);
        avancer(fin < 0 ? source.length : fin + 1);
      } else {
        const car = String.fromCodePoint(source.codePointAt(debut + 1) ?? 0);
        if (source[debut + 1 + car.length] === "'") avancer(debut + 2 + car.length);
        else avancer(debut + 1);
      }
    } else if (DEBUT_ID.test(c)) {
      let j = i + 1;
      if (c === "r" && source[j] === "#" && DEBUT_ID.test(source[j + 1] ?? "")) j++;
      while (j < source.length && SUITE_ID.test(source[j] as string)) j++;
      jetons.push({ genre: "id", v: source.slice(i, j), ligne });
      avancer(j);
    } else if (/\p{N}/u.test(c)) {
      let j = i + 1;
      while (j < source.length && SUITE_ID.test(source[j] as string)) j++;
      avancer(j);
    } else {
      jetons.push({ genre: "p", v: c, ligne });
      avancer(i + 1);
    }
  }
  return jetons;
}

/** Indice du jeton qui suit le groupe ouvert en `debut` (le jeton à `debut` est l'ouvrant). */
function finDuGroupe(jetons: readonly Jeton[], debut: number): number {
  let profondeur = 0;
  for (let i = debut; i < jetons.length; i++) {
    const j = jetons[i] as Jeton;
    if (j.genre !== "p") continue;
    if (j.v in OUVRANTS) profondeur++;
    else if (j.v === ")" || j.v === "]" || j.v === "}") if (--profondeur === 0) return i + 1;
  }
  return jetons.length;
}

/** Fin de l'élément qui commence en `debut` : après son `;`, sa `,` ou son bloc `{…}` de plus haut niveau, avant la fermante du bloc qui le contient. */
function finDeLElement(jetons: readonly Jeton[], debut: number): number {
  let i = debut;
  while (i < jetons.length) {
    const j = jetons[i] as Jeton;
    if (j.genre === "p" && (j.v === ")" || j.v === "]" || j.v === "}")) return i;
    if (j.genre === "p" && (j.v === ";" || j.v === ",")) return i + 1;
    if (j.genre === "p" && j.v === "{") return finDuGroupe(jetons, i);
    i = j.genre === "p" && j.v in OUVRANTS ? finDuGroupe(jetons, i) : i + 1;
  }
  return i;
}

/** Vrai pour `#[test]` et pour `#[cfg(…)]` où `test` n'est sous aucun `not(` ni `any(` : `cfg(test)`, `cfg(all(test, unix))`. */
function attributDEssai(dedans: readonly Jeton[]): boolean {
  const premier = dedans[0];
  if (premier?.genre === "id" && premier.v === "test" && dedans.length === 1) return true;
  if (premier?.genre !== "id" || premier.v !== "cfg") return false;
  const groupes: string[] = [];
  for (const [k, j] of dedans.entries()) {
    if (j.v === "(") groupes.push(dedans[k - 1]?.v ?? "");
    else if (j.v === ")") groupes.pop();
    else if (j.genre === "id" && j.v === "test" && groupes.every((g) => g === "cfg" || g === "all")) return true;
  }
  return false;
}

/** Gabarit de `format!` : remplace chaque argument `{objet}` par `{}` (le nom d'une variable n'est pas montré), garde les accolades doublées (`{{` et `}}` sont du texte). */
function sansArguments(texte: string): string {
  return texte.replaceAll("{{", "\u0001").replaceAll("}}", "\u0002").replace(/\{[^{}]*\}/g, "{}").replaceAll("\u0001", "{").replaceAll("\u0002", "}");
}

/** Chaînes montrées d'un source Rust : hors commentaires, attributs, code d'essai, journaux, arrêts et octets. */
export function extraireTextesRust(source: string, fichier: string): Texte[] {
  const jetons = decouper(source);
  const lignes = source.split("\n");
  const textes: Texte[] = [];
  let i = 0;
  let essai = false;
  let enTete = true;
  while (i < jetons.length) {
    const j = jetons[i] as Jeton;
    const suivant = jetons[i + 1];
    if (j.genre === "p" && j.v === "#" && (suivant?.v === "[" || (suivant?.v === "!" && jetons[i + 2]?.v === "["))) {
      const ouvrant = suivant.v === "[" ? i + 1 : i + 2;
      const fin = finDuGroupe(jetons, ouvrant);
      if (attributDEssai(jetons.slice(ouvrant + 1, fin - 1))) {
        if (suivant.v === "!") {
          if (enTete) return textes;
        } else essai = true;
      }
      i = fin;
      continue;
    }
    enTete = false;
    if (essai) {
      essai = false;
      i = finDeLElement(jetons, i);
      continue;
    }
    if (j.genre === "id" && suivant?.v === "!" && OUVRANTS[jetons[i + 2]?.v ?? ""] !== undefined && MACROS_MUETTES.has(j.v)) {
      i = finDuGroupe(jetons, i + 2);
      continue;
    }
    if (j.genre === "id" && APPELS_MUETS.has(j.v) && suivant?.v === "(") {
      i = finDuGroupe(jetons, i + 1);
      continue;
    }
    if (j.genre === "id" && j.v === "extern" && suivant?.genre === "s") {
      i += 2;
      continue;
    }
    if (j.genre === "s") {
      const texte = normaliser(sansArguments(j.v));
      if (texte !== "") {
        const avant = j.ligne > 1 ? DISPENSE.exec(lignes[j.ligne - 2] ?? "") : null;
        textes.push({ fichier, texte, ligne: j.ligne, dispense: avant === null ? null : (avant[1] ?? "").trim() });
      }
    }
    i++;
  }
  return textes;
}

const DOSSIERS_IGNORES: ReadonlySet<string> = new Set(["tests", "benches", "examples", "target", "node_modules", "pkg"]);

/** Sources Rust lues : `src/` de chaque crate et de la coque Tauri, sans `tests/`, sans `tests.rs`, triés. */
export function fichiersRust(racine: string, dossiers: readonly string[]): string[] {
  const sortie: string[] = [];
  const parcourir = (dossier: string): void => {
    for (const entree of readdirSync(dossier, { withFileTypes: true })) {
      const chemin = join(dossier, entree.name);
      if (entree.isDirectory()) {
        if (!DOSSIERS_IGNORES.has(entree.name)) parcourir(chemin);
      } else if (entree.name.endsWith(".rs") && entree.name !== "tests.rs") sortie.push(chemin);
    }
  };
  for (const d of dossiers) parcourir(join(racine, d));
  return sortie.sort();
}
