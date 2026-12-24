/**
 * Mise en lignes du texte (D14, CL4-4, CL4-5, C7) : une seule implémentation (`layoutRich`) pour la hauteur de boîte
 * envoyée au cœur (outil Texte) et pour le rendu (Canvas 2D) ; `layoutText` en est le cas d'un seul segment sans
 * attribut. Coupure gloutonne aux espaces, un mot peut traverser plusieurs segments, mot trop long coupé par graphème.
 */
import type { TextAttrs, TextSpan } from "../core/api";
import { fontStack } from "../core/fonts";
import { LINE_HEIGHT_NEUTRAL, type Look, type TextAlign } from "../core/look";
import { TEXT_ATTR_KEYS } from "../core/rich-text";

export const TEXT_FONT_FAMILY = '"Atkinson Hyperlegible", system-ui, sans-serif';
export const TEXT_SIZES: readonly number[] = [24, 36, 48, 72];
export const DEFAULT_TEXT_SIZE = 36;
export const TEXT_LINE_HEIGHT = LINE_HEIGHT_NEUTRAL;

/** OG91 (D3, D8) : interligne (multiple de la plus grande taille de la ligne) et espaces avant/après un paragraphe (multiples de la taille du texte). */
export interface TextSpacing {
  readonly lineHeight: number;
  readonly spaceBefore: number;
  readonly spaceAfter: number;
}
export const NEUTRAL_SPACING: TextSpacing = Object.freeze({ lineHeight: LINE_HEIGHT_NEUTRAL, spaceBefore: 0, spaceAfter: 0 });

/** Espacement d'un aspect ; les trois neutres : `NEUTRAL_SPACING` lui-même. */
export function spacingOf(look: Look | undefined): TextSpacing {
  const lineHeight = look?.lineHeight ?? LINE_HEIGHT_NEUTRAL;
  const spaceBefore = look?.spaceBefore ?? 0;
  const spaceAfter = look?.spaceAfter ?? 0;
  return lineHeight === LINE_HEIGHT_NEUTRAL && spaceBefore === 0 && spaceAfter === 0 ? NEUTRAL_SPACING : { lineHeight, spaceBefore, spaceAfter };
}
export const DEFAULT_TEXT_BOX_WIDTH = 600;

/** Gras, italique, police d'un segment (C7) ; absente : le style du socle. */
export interface Face {
  readonly bold?: boolean;
  readonly italic?: boolean;
  readonly font?: string;
}

/** `[italic ][bold ]<taille>px <famille>` ; une police nommée passe par la pile unique `fontStack` (OH1, D19) : nom,
 *  équivalents de même largeur, puis `TEXT_FONT_FAMILY` (ou le générique de Georgia et Courier New) ; sans police : inchangé. */
export const textFont = (size: number, face?: Face): string => {
  const f = face?.font;
  const family = f ? fontStack(f, TEXT_FONT_FAMILY) : TEXT_FONT_FAMILY;
  return `${face?.italic ? "italic " : ""}${face?.bold ? "bold " : ""}${size}px ${family}`;
};

/** Largeur d'un texte à une taille et une face, en unités monde (= px CSS de la police à cette taille). */
export type Measure = (text: string, size: number, face?: Face) => number;

/** Mesure par un contexte 2D : la même police que le rendu, puis `measureText`. */
export const measureWith =
  (ctx: CanvasRenderingContext2D): Measure =>
  (text, size, face) => {
    ctx.font = textFont(size, face);
    return ctx.measureText(text).width;
  };

/** Largeur d'un caractère du repli sans contexte 2D, en fraction de la taille (D11). */
export const FALLBACK_CHAR_WIDTH = 0.6;

/** Mesure par `ctx` s'il existe, sinon le repli `0,6 × taille × longueur` : amorces sans toile et CLI (D11). */
export const measureOrFallback = (ctx: CanvasRenderingContext2D | null): Measure =>
  ctx ? measureWith(ctx) : (text, size) => text.length * size * FALLBACK_CHAR_WIDTH;

let cache: { readonly ctor: typeof Intl.Segmenter; readonly seg: Intl.Segmenter } | null = null;

/** Graphèmes (emoji ZWJ, drapeaux, teintes entiers) ; repli par points de code sans Intl.Segmenter. */
export function graphemes(s: string): string[] {
  const ctor = (Intl as { Segmenter?: typeof Intl.Segmenter }).Segmenter;
  if (!ctor) return Array.from(s);
  if (cache?.ctor !== ctor) cache = { ctor, seg: new ctor(undefined, { granularity: "grapheme" }) };
  return Array.from(cache.seg.segment(s), (x) => x.segment);
}

let words: { readonly ctor: typeof Intl.Segmenter; readonly seg: Intl.Segmenter } | null = null;
/** Caractère d'un mot du repli (D26) : lettre, chiffre ou marque Unicode. */
const WORD_CHAR = /[\p{L}\p{N}\p{M}]/u;

/**
 * Mot qui contient le rang `offset` (unités UTF-16) : [début, fin) d'un segment UAX 29 « word-like » (`Intl.Segmenter`,
 * granularité `word`) ; null sur une espace, une ponctuation ou hors du texte (D6). Sans `Intl.Segmenter` : suite
 * maximale de lettres, chiffres et marques, par points de code (D26).
 */
export function wordAt(content: string, offset: number): readonly [number, number] | null {
  if (!Number.isInteger(offset) || offset < 0 || offset >= content.length) return null;
  const ctor = (Intl as { Segmenter?: typeof Intl.Segmenter }).Segmenter;
  if (ctor) {
    if (words?.ctor !== ctor) words = { ctor, seg: new ctor(undefined, { granularity: "word" }) };
    const s = words.seg.segment(content).containing(offset);
    return s !== undefined && s.isWordLike === true ? [s.index, s.index + s.segment.length] : null;
  }
  const points: { readonly at: number; readonly ch: string }[] = [];
  for (const ch of Array.from(content)) points.push({ at: (points.at(-1)?.at ?? 0) + (points.at(-1)?.ch.length ?? 0), ch });
  const k = points.findIndex((p) => p.at <= offset && offset < p.at + p.ch.length);
  const isWord = (i: number): boolean => WORD_CHAR.test(points[i]?.ch ?? "");
  if (k < 0 || !isWord(k)) return null;
  let a = k;
  let b = k;
  while (a > 0 && isWord(a - 1)) a--;
  while (b + 1 < points.length && isWord(b + 1)) b++;
  const last = points[b];
  return [points[a]?.at ?? 0, (last?.at ?? 0) + (last?.ch.length ?? 0)];
}

/** OH46 (#7) : exposant ou indice d'un segment. */
export type TextScript = "super" | "sub";

/** Style résolu d'un segment (T3) : `color` null = couleur de l'élément, `font` null = police du socle, `script` null = ni
 *  exposant ni indice. `size` reste la taille nominale (hauteur de ligne, ligne de base) ; la taille mesurée et dessinée
 *  est `shownSize`. */
export interface SegmentStyle {
  readonly size: number;
  readonly bold: boolean;
  readonly italic: boolean;
  readonly underline: boolean;
  readonly font: string | null;
  readonly color: string | null;
  readonly script: TextScript | null;
}
export interface RichSegment {
  readonly text: string;
  readonly style: SegmentStyle;
  readonly x: number;
  readonly width: number;
}
export interface RichLine {
  readonly segments: readonly RichSegment[];
  readonly top: number;
  readonly height: number;
  /** Plus grande taille de la ligne (taille du `\n` ou de l'élément pour une ligne vide). */
  readonly size: number;
}

/** OH46 (#7, H5) : taille affichée d'un exposant ou d'un indice (multiple de la taille nominale), montée de la ligne de
 *  base d'un exposant et descente d'un indice (multiples de la taille nominale). */
export const SCRIPT_SCALE = 0.62;
export const SUPER_RISE = 0.36;
export const SUB_DROP = 0.16;

/** Taille mesurée et dessinée d'un segment : la seule que lisent `widthOf`, `toLine`, `offsetAt`, `paintText` et la zone
 *  de saisie. La hauteur de ligne et le décalage de ligne de base restent sur `size` (nominale). */
export const shownSize = (s: SegmentStyle): number => (s.script === null ? s.size : s.size * SCRIPT_SCALE);

export const styleOf = (attrs: TextAttrs, base: { readonly size: number }): SegmentStyle => ({
  size: attrs.size ?? base.size,
  bold: attrs.bold === true,
  italic: attrs.italic === true,
  underline: attrs.underline === true,
  font: attrs.font ?? null,
  color: attrs.color ?? null,
  script: attrs.script ?? null,
});

/** Mêmes clés que `TextAttrs` (`sameAttrs` de `rich-text.ts`), valeurs résolues. */
const sameStyle = (a: SegmentStyle, b: SegmentStyle): boolean => TEXT_ATTR_KEYS.every((k) => a[k] === b[k]);

/** Face mesurée et dessinée ; undefined pour le style du socle (même police, même mesure qu'au socle). */
export const faceOf = (s: SegmentStyle): Face | undefined =>
  s.bold || s.italic || s.font !== null ? { bold: s.bold, italic: s.italic, ...(s.font !== null ? { font: s.font } : {}) } : undefined;

interface Piece {
  readonly text: string;
  readonly style: SegmentStyle;
}

/** Concatène en fusionnant les voisins de même style (un seul segment sans attribut = une seule mesure, comme au socle). */
function append(pieces: readonly Piece[], more: readonly Piece[]): Piece[] {
  const out = [...pieces];
  for (const p of more) {
    if (p.text === "") continue;
    const last = out[out.length - 1];
    if (last && sameStyle(last.style, p.style)) out[out.length - 1] = { text: last.text + p.text, style: last.style };
    else out.push(p);
  }
  return out;
}

const textOf = (pieces: readonly Piece[]): string => pieces.map((p) => p.text).join("");

function trimEnd(pieces: readonly Piece[]): Piece[] {
  const out = [...pieces];
  for (let last = out[out.length - 1]; last; last = out[out.length - 1]) {
    const t = last.text.trimEnd();
    if (t !== "") {
      out[out.length - 1] = { text: t, style: last.style };
      break;
    }
    out.pop();
  }
  return out;
}

const widthOf = (pieces: readonly Piece[], measure: Measure): number =>
  pieces.reduce((w, p) => w + measure(p.text, shownSize(p.style), faceOf(p.style)), 0);

const graphemePieces = (pieces: readonly Piece[]): Piece[] => pieces.flatMap((p) => graphemes(p.text).map((g) => ({ text: g, style: p.style })));

/** Morceaux de [a, b) (unités UTF-16 du paragraphe) ; les bornes tombent aux espaces, jamais dans une paire. */
function slicePieces(pieces: readonly Piece[], a: number, b: number): Piece[] {
  const out: Piece[] = [];
  let at = 0;
  for (const p of pieces) {
    const s = Math.max(a, at);
    const e = Math.min(b, at + p.text.length);
    if (s < e) out.push({ text: p.text.slice(s - at, e - at), style: p.style });
    at += p.text.length;
  }
  return out;
}

interface Paragraph {
  readonly pieces: readonly Piece[];
  /** Taille du `\n` qui termine le paragraphe ; null pour le dernier. */
  readonly end: number | null;
}

function paragraphs(spans: readonly TextSpan[], base: { readonly size: number }): Paragraph[] {
  const out: Paragraph[] = [];
  let current: Piece[] = [];
  for (const span of spans) {
    const style = styleOf(span.attrs, base);
    span.text.split("\n").forEach((part, i) => {
      if (i > 0) {
        out.push({ pieces: current, end: style.size });
        current = [];
      }
      current = append(current, [{ text: part, style }]);
    });
  }
  out.push({ pieces: current, end: null });
  return out;
}

/** La boucle de `layoutText` du socle, sur des morceaux stylés : mêmes coupures pour un seul segment sans attribut. */
function breakParagraph(pieces: readonly Piece[], boxWidth: number, measure: Measure): Piece[][] {
  const out: Piece[][] = [];
  let line: Piece[] = [];
  let at = 0;
  for (const token of textOf(pieces).split(/(\s+)/)) {
    const range = slicePieces(pieces, at, at + token.length);
    at += token.length;
    if (token === "") continue;
    const candidate = append(line, range);
    if (line.length === 0 || widthOf(trimEnd(candidate), measure) <= boxWidth) {
      line = candidate;
    } else {
      out.push(trimEnd(line));
      line = /^\s+$/.test(token) ? [] : range;
    }
    if (widthOf(trimEnd(line), measure) <= boxWidth) continue;
    // Mot plus large que la boîte : coupé par graphème (jamais au milieu d'un emoji). OS15 (E1-8) : avance par rang, sans
    // reconstruire ni mesurer tout le reste à chaque ligne (un mot très long sans espace coûtait le carré de sa longueur).
    const points = graphemePieces(line);
    let end = points.length;
    while (end > 0 && points[end - 1]!.text.trim() === "") end--;
    let from = 0;
    const over = (n: number): boolean => widthOf(append([], points.slice(from, from + n)), measure) > boxWidth;
    while (end - from > 1) {
      // sondes doublées, puis recherche dichotomique : la largeur croît avec le préfixe
      let n = Math.min(2, end - from);
      while (!over(n) && n < end - from) n = Math.min(2 * n, end - from);
      if (!over(n)) break;
      let lo = 1;
      let hi = n - 1;
      while (lo < hi) {
        const mid = Math.ceil((lo + hi) / 2);
        if (over(mid)) hi = mid - 1;
        else lo = mid;
      }
      out.push(append([], points.slice(from, from + lo)));
      from += lo;
    }
    if (from > 0) line = append([], points.slice(from));
  }
  out.push(trimEnd(line));
  return out;
}

/** `extra` (OG91, justifié) : largeur ajoutée à chaque morceau, rang pour rang ; absent : largeurs naturelles. */
function toLine(pieces: readonly Piece[], top: number, emptySize: number, measure: Measure, lineHeight: number, extra?: readonly number[]): RichLine {
  let x = 0;
  const segments = pieces.map((p, i): RichSegment => {
    const width = measure(p.text, shownSize(p.style), faceOf(p.style)) + (extra?.[i] ?? 0);
    const s = { text: p.text, style: p.style, x, width };
    x += width;
    return s;
  });
  const size = pieces.length === 0 ? emptySize : Math.max(...pieces.map((p) => p.style.size));
  return { segments, top, height: size * lineHeight, size };
}

/** OG91 (D6, D7) : ligne recoupée en mots et blancs (concaténation = texte de la ligne) ; l'écart au bord droit, somme
 *  des largeurs naturelles des morceaux déduite, est réparti à parts égales sur les espaces qui suivent le premier mot
 *  (le dernier morceau d'un blanc porte sa part). null : aucun blanc à étirer, ou la ligne remplit déjà la boîte. */
function justified(pieces: readonly Piece[], boxWidth: number, measure: Measure): { pieces: Piece[]; extra: number[] } | null {
  const out: Piece[] = [];
  const stretches: boolean[] = [];
  let at = 0;
  let word = false;
  // Comme `text-align: justify` de la zone de saisie : chaque espace (U+0020, U+00A0) porte sa part. Tabulation et blancs de tête : non étirés, écart au CSS non mesuré.
  for (const token of textOf(pieces).split(/([ \u00A0])/)) {
    const range = slicePieces(pieces, at, at + token.length);
    at += token.length;
    if (token === "") continue;
    const blank = token === " " || token === "\u00A0";
    range.forEach((p, i) => {
      out.push(p);
      stretches.push(blank && word && i === range.length - 1);
    });
    if (!blank) word = true;
  }
  const n = stretches.filter(Boolean).length;
  const stretch = boxWidth - widthOf(out, measure);
  if (n === 0 || stretch <= 0) return null;
  return { pieces: out, extra: stretches.map((s) => (s ? stretch / n : 0)) };
}

/** Lignes d'un texte riche (T9) : hauteur = plus grande taille × 1,25 ; ligne vide = taille du `\n`, sinon de l'élément. */
export function layoutRich(
  spans: readonly TextSpan[],
  base: { readonly size: number },
  boxWidth: number,
  measure: Measure,
  spacing: TextSpacing = NEUTRAL_SPACING,
  align: TextAlign = "left",
): RichLine[] {
  const lines: RichLine[] = [];
  let top = 0;
  let first = true;
  for (const para of paragraphs(spans, base)) {
    // D8 : espace après le paragraphe précédent + avant celui-ci, jamais aux bords ; une ligne repliée n'est pas un paragraphe.
    if (!first) top += (spacing.spaceAfter + spacing.spaceBefore) * base.size;
    first = false;
    const broken = breakParagraph(para.pieces, boxWidth, measure);
    broken.forEach((pieces, i) => {
      const empty = i === broken.length - 1 && para.end !== null ? para.end : base.size;
      // D7 : comme en CSS, la dernière ligne d'un paragraphe ne s'étire pas ; les coupures restent celles de la gauche.
      const just = align === "justify" && i < broken.length - 1 ? justified(pieces, boxWidth, measure) : null;
      const line = just === null ? toLine(pieces, top, empty, measure, spacing.lineHeight) : toLine(just.pieces, top, empty, measure, spacing.lineHeight, just.extra);
      lines.push(line);
      top += line.height;
    });
  }
  return lines;
}

/** Bout de la ligne (fin de son dernier segment, 0 si vide), sans décalage d'alignement. */
export function lineEnd(line: RichLine): number {
  const last = line.segments[line.segments.length - 1];
  return last === undefined ? 0 : last.x + last.width;
}

/** OG79 : largeur de boîte d'un texte logé : sa ligne mise en lignes la plus longue (sans décalage d'alignement), plus un
 *  huitième de sa taille (une police mesurée un peu plus large ailleurs ne la replie pas), arrondie au-dessus ; les
 *  coupures restent celles de `boxWidth` (chaque ligne y tient). `null` si la boîte n'est pas plus large. */
export function fittedTextWidth(t: { readonly spans: readonly TextSpan[]; readonly size: number; readonly boxWidth: number }, measure: Measure): number | null {
  let w = 0;
  for (const line of layoutRich(t.spans, { size: t.size }, t.boxWidth, measure)) w = Math.max(w, lineEnd(line));
  const fit = Math.ceil(w + t.size / 8);
  return fit < t.boxWidth ? fit : null;
}

/** OJ38 : part de son élargissement qu'une boîte reprend vers la gauche pour garder son ancre : tout à droite, la moitié centrée, rien sinon. */
export const anchorFraction = (align: TextAlign | undefined): number => (align === "right" ? 1 : align === "center" ? 0.5 : 0);

/** Décalage horizontal d'une ligne dans sa boîte (OG11 ; D15, DS6) : seul calcul de l'alignement, lu par le dessin
 *  (`paintText`) et par la collision du texte (`offsetAt`). Droite : `boxWidth - largeur` ; centre : la moitié. */
export function lineShift(line: RichLine, boxWidth: number, align: TextAlign): number {
  // OG91 (D7) : une ligne justifiée remplit la boîte, la dernière reste à gauche : aucun décalage.
  if (align === "justify") return 0;
  const rest = align === "left" || line.segments.length === 0 ? 0 : boxWidth - lineEnd(line);
  return align === "right" ? rest : align === "center" ? rest / 2 : 0;
}

/**
 * Caractère sous un point local de la boîte (C6a, D6) : rang UTF-16, dans le contenu (`spans` bout à bout), du graphème
 * dont la case [x, x + largeur) × [haut de ligne, haut + hauteur) contient (lx, ly). Mêmes lignes que le dessin
 * (`layoutRich`) : chaque ligne est retrouvée dans le contenu à partir de la fin de la précédente (seules des espaces ou
 * un saut de ligne les séparent). null hors des caractères : marge, après la fin d'une ligne, sous la dernière.
 * `align` (D15) : la ligne est décalée de `lineShift`, comme au dessin ; absent : gauche (texte libre inchangé).
 */
export function offsetAt(spans: readonly TextSpan[], base: { readonly size: number }, boxWidth: number, measure: Measure, lx: number, ly: number, align: TextAlign = "left", spacing: TextSpacing = NEUTRAL_SPACING): number | null {
  if (!Number.isFinite(lx) || !Number.isFinite(ly) || lx < 0 || ly < 0) return null;
  const content = spans.map((s) => s.text).join("");
  let cursor = 0;
  for (const line of layoutRich(spans, base, boxWidth, measure, spacing, align)) {
    const text = line.segments.map((s) => s.text).join("");
    const found = text === "" ? cursor : content.indexOf(text, cursor);
    const start = found < 0 ? cursor : found;
    cursor = start + text.length;
    if (ly < line.top || ly >= line.top + line.height) continue;
    // D15 : la ligne est dessinée décalée de `lineShift` ; le point est ramené dans son repère (avant : hors du texte).
    const px = lx - lineShift(line, boxWidth, align);
    let at = start;
    for (const seg of line.segments) {
      const face = faceOf(seg.style);
      const shown = shownSize(seg.style);
      let k = 0;
      for (const g of graphemes(seg.text)) {
        const x0 = seg.x + measure(seg.text.slice(0, k), shown, face);
        // OG91 (D12) : le dernier graphème couvre jusqu'au bout du segment (un blanc étiré se touche sur toute sa largeur).
        const x1 = k + g.length === seg.text.length ? seg.x + seg.width : seg.x + measure(seg.text.slice(0, k + g.length), shown, face);
        if (px >= x0 && px < x1) return at + k;
        k += g.length;
      }
      at += seg.text.length;
    }
    return null;
  }
  return null;
}

export function layoutText(content: string, size: number, boxWidth: number, measure: Measure): string[] {
  return layoutRich([{ text: content, attrs: {} }], { size }, boxWidth, measure).map((l) => l.segments.map((s) => s.text).join(""));
}

export const textBoxHeight = (lines: number, size: number): number => Math.max(1, lines) * size * TEXT_LINE_HEIGHT;

/** Hauteur de boîte d'un texte riche : bas de la dernière ligne (espaces de paragraphes compris ; 0 sans ligne). */
export const richBoxHeight = (lines: readonly RichLine[]): number => {
  const last = lines[lines.length - 1];
  return last === undefined ? 0 : last.top + last.height;
};
