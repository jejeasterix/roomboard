// Texte riche par plages côté page (C7, cadrage T4 à T7) : seule copie TS des règles du cœur
// (`crates/roomboard-core/src/rich_text.rs`), pour l'outil Texte ; depuis OI81-L4, aucun test ne la compare au cœur.
// Différence en points de code (`Array.from`), positions de FormatText en unités UTF-16.
import type { ImportedCellLook, TextAttrs, TextAttrsPatch, TextSpan } from "./api";

/** Clés des attributs d'un segment (`TextAttrs`), partagées avec le style résolu de `text-layout.ts`. */
// vocabulaire : identifiant technique ou directive de sécurité, jamais montré
export const TEXT_ATTR_KEYS = ["bold", "italic", "underline", "color", "size", "font", "script"] as const;

export const plainSpans = (content: string): TextSpan[] => [{ text: content, attrs: {} }];

export const sameAttrs = (a: TextAttrs, b: TextAttrs): boolean => TEXT_ATTR_KEYS.every((k) => a[k] === b[k]);

interface Char {
  readonly ch: string;
  readonly attrs: TextAttrs;
}

const charsOf = (spans: readonly TextSpan[]): Char[] => spans.flatMap((s) => Array.from(s.text, (ch) => ({ ch, attrs: s.attrs })));

/** Voisins aux attributs égaux fusionnés ; aucun caractère : un segment vide sans attribut (comme `read_spans`). */
function spansOf(chars: readonly Char[]): TextSpan[] {
  const out: TextSpan[] = [];
  for (const c of chars) {
    const last = out[out.length - 1];
    if (last && sameAttrs(last.attrs, c.attrs)) out[out.length - 1] = { text: last.text + c.ch, attrs: last.attrs };
    else out.push({ text: c.ch, attrs: c.attrs });
  }
  return out.length === 0 ? plainSpans("") : out;
}

/**
 * Segments après `SetText` (T4, T5) : plus long préfixe commun, puis plus long suffixe commun des restes, en points de
 * code ; le milieu neuf prend les attributs du caractère qui le précède, aucun en tête.
 */
export function editSpans(spans: readonly TextSpan[], content: string): TextSpan[] {
  const old = charsOf(spans);
  const fresh = Array.from(content);
  let p = 0;
  while (p < old.length && p < fresh.length && old[p]?.ch === fresh[p]) p++;
  const room = Math.min(old.length, fresh.length) - p;
  let s = 0;
  while (s < room && old[old.length - 1 - s]?.ch === fresh[fresh.length - 1 - s]) s++;
  const inherited: TextAttrs = p === 0 ? {} : (old[p - 1]?.attrs ?? {});
  const middle = fresh.slice(p, fresh.length - s).map((ch) => ({ ch, attrs: inherited }));
  return spansOf([...old.slice(0, p), ...middle, ...old.slice(old.length - s)]);
}

/** Curseur `caret` (unités UTF-16 du nouveau contenu, borné au contenu) en points de code. */
const caretCodePoints = (content: string, caret: number): number => Array.from(content.slice(0, Math.min(Math.max(0, caret), content.length))).length;

/**
 * Plus long suffixe commun borné par le curseur (`s ≤ longueur − curseur`, en points de code), puis plus long préfixe
 * commun des restes (C7b, R3) : la différence ne passe jamais à gauche du curseur relu après la frappe. Rend [p, s].
 */
function anchoredEnds(old: readonly string[], fresh: readonly string[], caretCp: number): readonly [number, number] {
  const maxS = Math.min(old.length, fresh.length - caretCp);
  let s = 0;
  while (s < maxS && old[old.length - 1 - s] === fresh[fresh.length - 1 - s]) s++;
  const room = Math.min(old.length, fresh.length) - s;
  let p = 0;
  while (p < room && old[p] === fresh[p]) p++;
  return [p, s];
}

/**
 * Segments après une frappe relue du DOM (C7b, R3) : différence ancrée au curseur (`anchoredEnds`) ; le milieu neuf
 * prend les attributs du caractère qui le précède, aucun en tête (règle T5 du cœur). `caret` en unités UTF-16 du
 * nouveau contenu. Le cœur peut placer le même texte autrement : sans effet, l'état voulu envoyé fixe les attributs.
 */
export function editSpansAt(spans: readonly TextSpan[], content: string, caret: number): TextSpan[] {
  const old = charsOf(spans);
  const fresh = Array.from(content);
  const [p, s] = anchoredEnds(old.map((c) => c.ch), fresh, caretCodePoints(content, caret));
  const inherited: TextAttrs = p === 0 ? {} : (old[p - 1]?.attrs ?? {});
  const middle = fresh.slice(p, fresh.length - s).map((ch) => ({ ch, attrs: inherited }));
  return spansOf([...old.slice(0, p), ...middle, ...old.slice(old.length - s)]);
}

/** Milieu neuf d'`editSpansAt` dans le nouveau contenu, [début, fin) en unités UTF-16 (vide pour un effacement). */
export function insertedRange(old: string, content: string, caret: number): readonly [number, number] {
  const fresh = Array.from(content);
  const [p, s] = anchoredEnds(Array.from(old), fresh, caretCodePoints(content, caret));
  const start = fresh.slice(0, p).join("").length;
  return [start, start + fresh.slice(p, fresh.length - s).join("").length];
}

/** Une clé à `undefined` vaut une clé absente (T7) : serde-wasm-bindgen la lirait comme `null`, donc comme un retrait. */
export function cleanPatch(patch: TextAttrsPatch): TextAttrsPatch {
  return Object.fromEntries(Object.entries(patch).filter(([, v]) => v !== undefined)) as TextAttrsPatch;
}

const COLOR = /^(#([0-9a-fA-F]{3}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})|[A-Za-z]{3,20})$/;
/** T15 : `#rgb`, `#rrggbb`, `#rrggbbaa`, ou un nom CSS de 3 à 20 lettres ASCII (`valid_color` du cœur). */
export const validColor = (c: string): boolean => COLOR.test(c);

/** OG92 : attributs du texte entier d'une case importée (seuls ceux posés), pour la liaison et la mesure. */
export function lookTextAttrs(l: ImportedCellLook): TextAttrs {
  return {
    ...(l.bold === true ? { bold: true as const } : {}),
    ...(l.italic === true ? { italic: true as const } : {}),
    ...(l.underline === true ? { underline: true as const } : {}),
    ...(l.color !== undefined ? { color: l.color } : {}),
  };
}
/** T15 : 1 à 48 points de code, sans `"`, `\`, `;`, `{`, `}` ni caractère de contrôle Unicode (Cc, dont `\n`, `\r`,
 *  `\f`) : `valid_font` du cœur (T11, T12). */
export function validFont(f: string): boolean {
  const n = Array.from(f).length;
  return n >= 1 && n <= 48 && !/["\\;{}]|\p{Cc}/u.test(f);
}
export function patched(attrs: TextAttrs, patch: TextAttrsPatch): TextAttrs {
  const out: Record<string, unknown> = { ...attrs };
  for (const [k, v] of Object.entries(patch)) {
    if (v === null || v === false || v === undefined) delete out[k];
    else out[k] = k === "size" && typeof v === "number" ? Math.fround(v) : v;
  }
  return out as TextAttrs;
}

/** Patch posé sur les caractères dont l'unité UTF-16 de début est dans [start, start + len) ; bornes déjà vérifiées. */
export function formatSpans(spans: readonly TextSpan[], start: number, len: number, patch: TextAttrsPatch): TextSpan[] {
  let at = 0;
  const chars = charsOf(spans).map((c) => {
    const inside = at >= start && at < start + len;
    at += c.ch.length;
    return inside ? { ch: c.ch, attrs: patched(c.attrs, patch) } : c;
  });
  return spansOf(chars);
}

export const sameSpans = (a: readonly TextSpan[], b: readonly TextSpan[]): boolean =>
  a.length === b.length &&
  a.every((s, i) => {
    const t = b[i];
    return t !== undefined && s.text === t.text && sameAttrs(s.attrs, t.attrs);
  });

/** Concaténation des textes des segments. */
export const spansText = (spans: readonly TextSpan[]): string => spans.map((s) => s.text).join("");

/** `text` à la place de [start, end) (unités UTF-16, bornes vérifiées par l'appelant), avec les attributs `attrs`
 *  (collage, Entrée : C7b, R12). */
export function spliceSpans(spans: readonly TextSpan[], start: number, end: number, text: string, attrs: TextAttrs): TextSpan[] {
  let at = 0;
  const before: Char[] = [];
  const after: Char[] = [];
  for (const c of charsOf(spans)) {
    if (at < start) before.push(c);
    else if (at >= end) after.push(c);
    at += c.ch.length;
  }
  return spansOf([...before, ...Array.from(text, (ch) => ({ ch, attrs })), ...after]);
}
