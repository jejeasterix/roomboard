/**
 * Page extraite → page du flux BoardList (OG99, D9 à D13, DA2) : échelle 1920 / largeur de page (comme le fond actuel),
 * portrait si hauteur / largeur ≥ 1,25 ; formes et images dans l'ordre du PDF, textes au-dessus ; un texte par paragraphe,
 * lignes gardées par `\n`, coupé en morceaux là où un blanc dépasse 1,5 × la taille ; images en PNG, un fichier par image
 * du PDF. Pur : aucun DOM ; joué dans le Worker d'extraction et en processus par la CLI. Port de `pdf2rb.mjs` (prototype
 * OG58), sans le détour par le `.iwb`. Polygones de plus de 514 sommets : réduits à la pose (`placePolygon`).
 * OH67 : tableaux reconnus (`findPdfTables`) posés en objets `table` ; leurs sous-chemins et tronçons quittent la page.
 */
import { PAGE_WIDTH, type Gradient, type Matrix, type TextAttrs, type TextSpan } from "../core/api";
import { colorAt, gradientSvg, toUnit } from "../core/gradient";
import { genreOfGeneric, pdfFontFamily, type FontGenre } from "../core/fonts";
import { LINE_HEIGHT_MAX, LINE_HEIGHT_MIN } from "../core/look";
import { validFont } from "../core/rich-text";
import { composeMatrix, IDENTITY_MATRIX as ID } from "../core/shapes";
import { cropPixels, cutPixels, imageCut } from "./pdf-clip";
import type { BoardListPage, BoardObject } from "./board-list";
import { simplifyRing, type PdfImage, type PngWriter, type PdfPageObjects, type PdfPath, type PdfTextBlock, type PdfTextLine } from "./pdf-objects";
import { cutObjects, hasHole, onlySub, sameGeometry, subpathObjects } from "./pdf-board-shapes";
import { findSteppedGradients } from "./pdf-steps";
import { findPdfTables, type PdfTable, type PdfTables } from "./pdf-tables";
import { findZones, pageClips, zoneImage, zoneOrder, type PdfZone } from "./pdf-zones";
import { encodePng } from "./png-encode";

export interface PdfFontSeen {
  readonly family: string;
  readonly genre: FontGenre | null;
}
export interface PdfBoardImage {
  readonly path: string;
  readonly bytes: Uint8Array;
}
/** OH29 : pixels d'une image de la page, encodés en PNG à part (`encodeBoardImages`), pendant la page suivante. */
export interface PdfBoardPixels {
  readonly path: string;
  readonly w: number;
  readonly h: number;
  readonly channels: 1 | 3 | 4;
  readonly data: Uint8Array;
  /** OJ42 : PNG écrit par le navigateur, posé tel quel ; absent ou undefined rendu : `encodePng`. */
  readonly png?: PngWriter;
}
export interface PdfBoardPage {
  readonly page: BoardListPage;
  readonly pixels: readonly PdfBoardPixels[];
  /** OH68 (D9) : fonds en dégradé de la page, SVG déjà écrits (`images/p<n>-fond.svg`), au plus un. */
  readonly svgs: readonly PdfBoardImage[];
  readonly fonts: readonly PdfFontSeen[];
  readonly visibleChars: number;
  /** OH68 (T17) : demandes de rendu des zones de repli ; l'image `zones/p<n>-z<k>.png` est posée à leur rang. */
  readonly zones: readonly PdfZone[];
}
/** D10 (règle d'OG89) : page portrait au-delà de ce rapport hauteur / largeur. */
export const PORTRAIT_RATIO = 1.25;
/** D9 (H2-1) : haut de boîte = ligne de base − 0,76 × taille ; largeur = 1,06 × largeur + taille. */
export const TEXT_TOP = 0.76;
export const TEXT_WIDTH = 1.06;
/** D9 : un blanc de plus de 1,5 × la taille coupe la ligne. */
export const PIECE_GAP = 1.5;
/** OH67 (D15) : taille d'un tableau sans texte, 12 pt mis à l'échelle. */
const EMPTY_TABLE_SIZE = 12;
/** `TEXT_LINE_HEIGHT` du cœur (`engine/text-layout.ts:13`), recopié : le Worker n'embarque pas le moteur de rendu. */
const LINE_HEIGHT = 1.25;
const BLANK = /^\s*$/;
const r2 = (v: number): number => Math.round(v * 100) / 100;
/** D4 : `font` que `valid_font` du cœur accepte (`validFont`) : sans `" \ ; { }` ni caractère de contrôle (Cc : BaseFont
 *  en octets Shift-JIS → U+0082…), 48 points de code au plus, jamais une moitié de paire ; sinon police par défaut. */
const fontName = (family: string): string | null => {
  const f = Array.from(family.replace(/["\\;{}]|\p{Cc}/gu, "").trim()).slice(0, 48).join("").trim();
  return f !== "" && validFont(f) ? f : null;
};

/** Flèche (D12) : trait de 2 points + triangle plein de la couleur du trait, un sommet près de son bout ; la pointe est
 *  le sommet le plus loin du départ ; le triangle est absorbé. */
function arrowTips(paths: readonly PdfPath[]): { readonly absorbed: Set<number>; readonly tip: Map<number, readonly [number, number]> } {
  const absorbed = new Set<number>();
  const tip = new Map<number, readonly [number, number]>();
  // Chaque contour n'est simplifié qu'une fois, pas à chaque trait (P2-7).
  const rings = new Map<number, readonly number[]>();
  paths.forEach((q, i) => {
    const sub = onlySub(q);
    if (sub?.kind !== "line" || q.stroke === null || q.gradient !== undefined) return;
    const [sx, sy, ex, ey] = sub.points as [number, number, number, number];
    for (let j = 0; j < paths.length; j++) {
      const t = paths[j]!;
      if (j === i || absorbed.has(j) || t.fill !== q.stroke || t.subpaths.length !== 1 || t.gradient !== undefined || t.pattern === true) continue;
      const tri = rings.get(j) ?? simplifyRing(t.subpaths[0]!.points);
      rings.set(j, tri);
      if (tri.length !== 6) continue;
      const vs = [0, 1, 2].map((k) => [tri[2 * k]!, tri[2 * k + 1]!] as const);
      const near = Math.min(...vs.map(([x, y]) => Math.hypot(x - ex, y - ey)));
      if (near >= Math.max(8, q.width * 6)) continue;
      const far = vs.reduce((best, v) => (Math.hypot(v[0] - sx, v[1] - sy) > Math.hypot(best[0] - sx, best[1] - sy) ? v : best));
      absorbed.add(j);
      tip.set(i, far);
      return;
    }
  });
  return { absorbed, tip };
}


/** D12 : rectangle d'axes blanc pleine page : ignoré (rendu « blanc ») ; d'une autre couleur : fond de la page. */
function fullPageColor(q: PdfPath, p: PdfPageObjects): string | null {
  const sub = onlySub(q);
  if (q.gradient !== undefined || q.pattern === true) return null; // OH68 (D28)
  if (sub?.kind !== "rect" || q.fill === null || q.stroke !== null) return null;
  return sub.box[2] >= 0.98 * p.w && sub.box[3] >= 0.98 * p.h ? q.fill : null;
}


interface Look {
  readonly font: string | null;
  readonly size: number;
  readonly color: string;
  readonly bold: boolean;
  readonly italic: boolean;
}
interface Piece {
  readonly x: number;
  w: number;
  readonly baseline: number;
  readonly items: number[];
}
const sameLook = (a: Look, b: Look): boolean => a.font === b.font && a.size === b.size && a.color === b.color && a.bold === b.bold && a.italic === b.italic;
const attrsOf = (l: Look): TextAttrs => ({ ...(l.bold ? { bold: true as const } : {}), ...(l.italic ? { italic: true as const } : {}), color: l.color, size: l.size, ...(l.font !== null ? { font: l.font } : {}) });
/** Taille la plus fréquente ; à égalité, la première rencontrée. */
function mostFrequent(sizes: readonly number[]): number {
  const n = new Map<number, number>();
  for (const v of sizes) n.set(v, (n.get(v) ?? 0) + 1);
  let best = sizes[0] ?? 0;
  for (const v of sizes) if ((n.get(v) ?? 0) > (n.get(best) ?? 0)) best = v;
  return best;
}

/** D9 : une ligne coupée là où un blanc dépasse 1,5 × la taille ; tronçons invisibles laissés. */
function piecesOf(p: PdfPageObjects, line: PdfTextLine): Piece[] {
  const ids = line.items.filter((k) => !p.items[k]!.invisible).sort((a, b) => p.items[a]!.x - p.items[b]!.x);
  const out: Piece[] = [];
  let cut = true;
  for (const k of ids) {
    const t = p.items[k]!;
    const prev = out[out.length - 1];
    if (BLANK.test(t.str)) {
      if (t.w > PIECE_GAP * t.size) cut = true;
      else prev?.items.push(k);
      continue;
    }
    const pt = prev === undefined ? undefined : p.items[prev.items[prev.items.length - 1]!];
    if (!cut && prev !== undefined && pt !== undefined && t.x - (pt.x + pt.w) <= PIECE_GAP * Math.max(t.size, pt.size)) {
      prev.items.push(k);
      prev.w = Math.max(prev.w, t.x + t.w - prev.x);
    } else out.push({ x: t.x, w: t.w, baseline: line.baseline, items: [k] });
    cut = false;
  }
  return out;
}

function spansOf(p: PdfPageObjects, piece: { readonly items: readonly number[] }, s: number, seen: Map<string, PdfFontSeen>): Array<{ text: string; look: Look }> {
  const spans: Array<{ text: string; look: Look }> = [];
  let color = "#000000";
  for (const k of piece.items) {
    const t = p.items[k]!;
    if (t.invisible || t.str === "") continue;
    if (t.color !== null) color = t.color;
    const fam = pdfFontFamily(t.font);
    const font = fontName(fam.family);
    if (font !== null && !seen.has(font)) seen.set(font, { family: font, genre: fam.genre ?? genreOfGeneric(t.generic) });
    const look: Look = { font, size: r2(t.size * s), color, bold: t.bold, italic: t.italic };
    const last = spans[spans.length - 1];
    if (last !== undefined && (sameLook(last.look, look) || BLANK.test(t.str))) last.text += t.str;
    else spans.push({ text: t.str, look });
  }
  return spans;
}

/** OG91 (D26) : interligne d'un bloc = médiane des écarts de lignes de base × échelle ÷ taille, au millième, borné ;
 *  moins de 2 lignes : `undefined`. */
export function measuredLineHeight(baselines: readonly number[], s: number, size: number): number | undefined {
  if (baselines.length < 2 || !(size > 0)) return undefined;
  const gaps = baselines.slice(1).map((b, i) => b - baselines[i]!).sort((a, b) => a - b);
  const mid = gaps.length >> 1;
  const median = gaps.length % 2 === 1 ? gaps[mid]! : (gaps[mid - 1]! + gaps[mid]!) / 2;
  const v = Math.round(((median * s) / size) * 1000) / 1000;
  return Math.min(LINE_HEIGHT_MAX, Math.max(LINE_HEIGHT_MIN, v));
}

/** `Math.max(...tableau)` déborde la pile sur un très grand tableau. */
const largest = (a: readonly number[]): number => a.reduce((m, v) => Math.max(m, v), -Infinity);

function textOf(p: PdfPageObjects, pieces: readonly Piece[], align: PdfTextBlock["align"], s: number, seen: Map<string, PdfFontSeen>): BoardObject | null {
  const ls = pieces.map((q) => ({ q, spans: spansOf(p, q, s, seen) })).filter((l) => l.spans.some((sp) => !BLANK.test(sp.text)));
  if (ls.length === 0) return null;
  ls.sort((a, b) => a.q.baseline - b.q.baseline);
  const spans: TextSpan[] = [];
  ls.forEach((l, k) => l.spans.forEach((sp, j) => spans.push({ text: k < ls.length - 1 && j === l.spans.length - 1 ? `${sp.text}\n` : sp.text, attrs: attrsOf(sp.look) })));
  const size = mostFrequent(ls.flatMap((l) => l.spans.map((sp) => sp.look.size)));
  const firstSize = largest(ls[0]!.spans.map((sp) => sp.look.size));
  const x = ls.reduce((n, l) => Math.min(n, l.q.x), Infinity) * s;
  const w = largest(ls.map((l) => l.q.x + l.q.w)) * s - x;
  // D28 : paragraphe justifié de 3 lignes ou plus : largeur exacte des lignes, marqué « justify » ; sinon règle d'OG99.
  const justify = align === "justify" && ls.length >= 3;
  const boxWidth = justify ? w : w * TEXT_WIDTH + size;
  const bx = align === "center" ? x + w / 2 - boxWidth / 2 : align === "right" ? x + w - boxWidth : x;
  // D26 : interligne mesuré (2 lignes ou plus) ; hauteur = Σ (plus grande taille de la ligne × interligne).
  const lh = measuredLineHeight(ls.map((l) => l.q.baseline), s, size);
  const lineHeight = lh !== undefined && lh !== LINE_HEIGHT ? lh : undefined;
  const boxHeight = lh === undefined ? ls.length * size * LINE_HEIGHT : ls.reduce((n, l) => n + largest(l.spans.map((sp) => sp.look.size)) * lh, 0);
  return {
    kind: "text", m: ID, x: r2(bx), y: r2(ls[0]!.q.baseline * s - TEXT_TOP * firstSize), boxWidth: r2(boxWidth), boxHeight: r2(boxHeight), size,
    color: ls[0]!.spans[0]!.look.color, spans, ...(align === "center" || align === "right" ? { align } : justify ? { align: "justify" as const } : {}),
    ...(lineHeight !== undefined ? { lineHeight } : {}),
  };
}

/** D9 : texte tourné : un texte par tronçon, matrice de rotation, coin haut-gauche à la ligne de base − 0,76 × taille. */
function turnedOf(p: PdfPageObjects, piece: Piece, s: number, seen: Map<string, PdfFontSeen>): BoardObject | null {
  const spans = spansOf(p, piece, s, seen);
  if (!spans.some((sp) => !BLANK.test(sp.text))) return null;
  const t = p.items[piece.items[0]!]!;
  const size = mostFrequent(spans.map((sp) => sp.look.size));
  const cos = Math.cos(t.angle);
  const sin = Math.sin(t.angle);
  const m: Matrix = [cos, sin, -sin, cos, t.ox * s + TEXT_TOP * size * sin, t.oy * s - TEXT_TOP * size * cos];
  return { kind: "text", m, x: 0, y: 0, boxWidth: r2(t.length * s * TEXT_WIDTH + size), boxHeight: r2(size * LINE_HEIGHT), size, color: spans[0]!.look.color, spans: spans.map((sp) => ({ text: sp.text, attrs: attrsOf(sp.look) })) };
}

function textObjects(p: PdfPageObjects, s: number, skip: ReadonlySet<number> = new Set(), seen: Map<string, PdfFontSeen> = new Map()): { objects: BoardObject[]; fonts: PdfFontSeen[]; visible: number } {
  // OH67 (D21) : tronçons repris par un tableau retirés des lignes avant le groupement ; un bloc vidé disparaît.
  const pieces = p.lines.map((l) => piecesOf(p, skip.size === 0 ? l : { ...l, items: l.items.filter((k) => !skip.has(k)) }));
  const minX = p.lines.length === 0 ? 0 : p.lines.reduce((m, l) => Math.min(m, l.x), Infinity);
  const groups: Array<{ pieces: Piece[]; align: PdfTextBlock["align"] }> = [];
  for (const b of p.blocks) {
    const ls = b.lines.map((li) => pieces[li] ?? []);
    if (ls.some((ps) => ps.length > 1)) {
      for (const ps of ls) for (const q of ps) groups.push({ pieces: [q], align: "left" });
      continue;
    }
    const g = ls.flat();
    const one = g.length === 1 ? g[0] : undefined;
    const centered = one !== undefined && Math.abs(one.x + one.w / 2 - p.w / 2) < 0.02 * p.w && one.x > minX + 0.05 * p.w;
    // OJ38 : ligne seule dont le bord droit est à la marge droite (symétrique de la marge gauche, la plus à gauche de la page) sans
    // commencer à cette marge : alignée à droite, son bord droit reste là quand on la réécrit.
    // Une autre ligne qui commence au même bord gauche (colonne de droite, retrait) l'en écarte : sa boîte s'élargirait vers elle.
    const righted =
      one !== undefined && !centered && Math.abs(one.x + one.w - (p.w - minX)) < 0.02 * p.w && one.x > minX + 0.1 * p.w && p.lines.filter((l) => Math.abs(l.x - one.x) < 0.01 * p.w).length <= 1;
    groups.push({ pieces: g, align: centered ? "center" : righted ? "right" : b.align });
  }
  const objects: BoardObject[] = [];
  for (const g of groups) {
    const first = g.pieces[0];
    if (first === undefined) continue;
    const o = p.items[first.items[0]!]!.angle !== 0 ? turnedOf(p, first, s, seen) : textOf(p, g.pieces, g.align, s, seen);
    if (o !== null) objects.push(o);
  }
  const visible = p.items.reduce((n, t) => (t.invisible ? n : n + t.str.replace(/\s/g, "").length), 0);
  return { objects, fonts: [...seen.values()], visible };
}

/** OH67 (D10, D11, D15, D16) : tableau reconnu → objet `table` du flux : frontières × `s`, coin par `m`, segments de
 *  chaque case par `spansOf` (lignes jointes par `\n` comme `textOf`), taille la plus fréquente des segments. */
function tableObject(p: PdfPageObjects, t: PdfTable, s: number, seen: Map<string, PdfFontSeen>): BoardObject {
  const sizes: number[] = [];
  const cells = t.cells.flatMap((c) => {
    const ls = c.lines.map((items) => spansOf(p, { items }, s, seen)).filter((l) => l.some((sp) => !BLANK.test(sp.text)));
    const spans: TextSpan[] = [];
    ls.forEach((l, k) =>
      l.forEach((sp, j) => {
        sizes.push(sp.look.size);
        spans.push({ text: k < ls.length - 1 && j === l.length - 1 ? `${sp.text}\n` : sp.text, attrs: attrsOf(sp.look) });
      }),
    );
    if (spans.length === 0 && c.fill === null) return [];
    return [{ row: c.row, col: c.col, spans, fill: c.fill, ...(c.ha !== undefined ? { ha: c.ha } : {}), ...(c.va !== undefined ? { va: c.va } : {}) }];
  });
  // T13 : positions du PDF arrondies d'abord, pas tirés d'elles : la ligne i reste au centième de sa place (arrondir
  // chaque pas à part cumule l'erreur : −0,039 unité à la 9e ligne de pdfTableaux p. 6).
  const steps = (v: readonly number[]): number[] => {
    const at = v.map((x) => r2(x * s));
    return at.slice(1).map((x, k) => r2(x - at[k]!));
  };
  return {
    kind: "table", m: [1, 0, 0, 1, r2(t.xs[0]! * s), r2(t.ys[0]! * s)], cols: steps(t.xs), rows: steps(t.ys), color: t.stroke,
    width: r2(Math.max(t.width, 0.5) * s), size: sizes.length === 0 ? r2(EMPTY_TABLE_SIZE * s) : mostFrequent(sizes), merges: t.merges, cells,
    // T13 : marge du tableau (déjà en unités de page), posée sur toutes ses cases par `placeTable`.
    ...(t.inset !== null ? { inset: t.inset } : {}),
  };
}

export function pdfPageToBoard(p: PdfPageObjects, index: number, find: (p: PdfPageObjects) => PdfTables = findPdfTables): PdfBoardPage {
  const s = PAGE_WIDTH / p.w;
  // OH68 (D17, DA3) : dégradés en bandes reconnus avant les tableaux ; détourage à trou écarté (sa forme perdrait le
  // dégradé, D15c). Bandes vidées, indices gardés ; la forme du détourage prend la place de la première, à son rang.
  const steps = findSteppedGradients(p).gradients.filter((g) => !hasHole(p.clipPaths[g.clip]!.subpaths));
  // OH68 (T17) : ordre fixe bandes → zones → tableaux ; les bandes consommées ne comptent jamais pour les zones (D16).
  // OH68 T15 : un détourage qui contient toute la page ne coupe rien de visible (la page rogne déjà) : écarté. OI74 : verdicts
  // calculés une fois pour la page, partagés avec les zones.
  const clips = pageClips(p);
  const files = new Map<string, string>();
  const pixels: PdfBoardPixels[] = [];
  /** Image de la page → objet du flux (D10, D14, T15), pixels ajoutés à `pixels` ; null : rien de visible. Sert aussi au
   *  repli des zones (D19 : la conversion d'aujourd'hui). */
  const imageObject = (im: PdfImage): BoardObject | null => {
    // OH68 T15 (D10, D14, coupe 2 de D34) : image détourée découpée dans ses pixels (alpha 0 hors du contour, en pixels
    // source), ou rognée si le détourage est un rectangle d'axes de ses pixels ; elle reste une image modifiable.
    const v = clips.image(im);
    if (v.kind === "convex" && v.ring.length < 6) return null;
    const cut = imageCut(v, im);
    if (cut?.clip?.length === 0) return null; // entièrement hors de son détourage : aucun élément, pas d'image fantôme
    if (cut !== null) {
      const path = `images/p${index + 1}-${im.key.replace(/[^A-Za-z0-9_-]/g, "_")}-d${im.order}.png`;
      if (cut.crop !== undefined) {
        const [cx, cy, cw, ch] = cut.crop;
        pixels.push({ path, ...cropPixels({ w: im.pxw, h: im.pxh, channels: im.channels, data: im.data }, cut.crop) });
        return { kind: "image", m: composeMatrix([s, 0, 0, s, 0, 0], composeMatrix(im.matrix, [1, 0, 0, 1, cx, cy])), x: 0, y: 0, w: cw, h: ch, path };
      } else {
        // Masque posé à la taille vue (au plus 1 024 px de côté) : une petite image agrandie garde un contour net.
        const seen = Math.min(Math.hypot(im.matrix[0], im.matrix[1]), Math.hypot(im.matrix[2], im.matrix[3])) * s;
        const k = Math.max(1, Math.min(Math.floor(seen), Math.floor(1024 / Math.max(im.pxw, im.pxh))));
        const rings = (cut.clip ?? []).map((r) => r.map((c) => c * k));
        const big = cutPixels({ w: im.pxw, h: im.pxh, channels: im.channels, data: im.data }, rings, v.kind === "rings" ? v.evenOdd : false, k);
        // Rien de visible dans le masque (image entièrement hors d'un détourage non rectangulaire) : aucune image fantôme.
        let visible = false;
        for (let a = 3; a < big.data.length && !visible; a += 4) visible = big.data[a]! !== 0;
        if (!visible) return null;
        pixels.push({ path, ...big });
        return { kind: "image", m: composeMatrix([s, 0, 0, s, 0, 0], composeMatrix(im.matrix, [1 / k, 0, 0, 1 / k, 0, 0])), x: 0, y: 0, w: big.w, h: big.h, path };
      }
    }
    let path = files.get(im.key);
    if (path === undefined) {
      path = `images/p${index + 1}-${im.key.replace(/[^A-Za-z0-9_-]/g, "_")}.png`;
      files.set(im.key, path);
      pixels.push({ path, w: im.pxw, h: im.pxh, channels: im.channels, data: im.data, ...(im.png === undefined ? {} : { png: im.png }) });
    }
    return { kind: "image", m: composeMatrix([s, 0, 0, s, 0, 0], im.matrix), x: 0, y: 0, w: im.pxw, h: im.pxh, path };
  };
  const zoned = findZones(p, index, s, new Set(steps.flatMap((g) => g.paths)), (i) => {
    const o = imageObject(p.images[i]!);
    return o === null ? [] : [o];
  }, clips);
  const banded = new Map<number, PdfPath | null>();
  for (const g of steps)
    g.paths.forEach((i, k) => banded.set(i, k > 0 ? null : { op: g.op, order: g.order, subpaths: p.clipPaths[g.clip]!.subpaths, fill: colorAt(g.gradient, 0.5), stroke: null, width: 0, fillAlpha: 1, strokeAlpha: 1, gradient: g.gradient }));
  const unbanded = banded.size === 0 && zoned.paths.size === 0 ? p : { ...p, paths: p.paths.map((q, i) => (banded.has(i) || zoned.paths.has(i) ? { ...q, subpaths: [] } : q)) };
  const found = find(unbanded);
  // OH67 (D3, DA4) : sous-chemins repris par un tableau retirés ; un chemin vidé garde son indice (aucune paire neuve, D34).
  const cut =
    found.subpaths.size === 0
      ? unbanded.paths
      : unbanded.paths.map((q, i) => {
          const gone = found.subpaths.get(i);
          return gone === undefined ? q : { ...q, subpaths: q.subpaths.filter((_, k) => !gone.has(k)) };
        });
  const paths = banded.size === 0 ? cut : cut.map((q, i) => banded.get(i) ?? q);
  const drawn: Array<{ readonly order: number; readonly o: BoardObject }> = [];
  let background: string | null = null;
  const arrows = arrowTips(paths);
  const svgs: PdfBoardImage[] = [];
  let backdrop: string | undefined;
  for (let i = 0; i < paths.length; i++) {
    if (arrows.absorbed.has(i)) continue;
    const q = paths[i]!;
    if (q.subpaths.length === 0) continue;
    let stroke = q.stroke;
    let width = q.width;
    const next = paths[i + 1];
    // D12 : remplissage puis contour du même tracé (LibreOffice) : un seul objet.
    if (q.fill !== null && q.stroke === null && next !== undefined && !arrows.absorbed.has(i + 1) && next.fill === null && next.stroke !== null && sameGeometry(q, next)) {
      stroke = next.stroke;
      width = next.width;
      i++;
    }
    // OH68 (D15c) : dégradé gardé en repère du tableau ; un contour dans un autre : objets d'avant (T17).
    let gb: Gradient | null = q.gradient === undefined ? null : { ...q.gradient, m: composeMatrix([s, 0, 0, s, 0, 0], q.gradient.m) };
    if (gb !== null && hasHole(q.subpaths)) gb = null;
    const only = onlySub(q);
    // OH68 (D9) : dégradé pleine page → fond image SVG, un seul par page (Review Focus 5).
    if (gb !== null && backdrop === undefined && stroke === null && only?.kind === "rect" && only.box[2] >= 0.98 * p.w && only.box[3] >= 0.98 * p.h) {
      const H = p.h * s;
      const unit = toUnit(gb, [PAGE_WIDTH, 0, 0, H, 0, 0]);
      if (unit !== null) {
        backdrop = `images/p${index + 1}-fond.svg`;
        svgs.push({ path: backdrop, bytes: new TextEncoder().encode(gradientSvg(unit, PAGE_WIDTH, H)) });
        background = gb.stops.at(-1)!.color;
        continue;
      }
    }
    const full = fullPageColor(q, p);
    if (full !== null) {
      if (full !== "#ffffff") background = full;
      continue;
    }
    // OH68 T15 (D15, coupe 2 de D34) : convexe → coupé ; non convexe, zone → inchangé (T17). Dégradé `sh` déjà au détourage.
    const v = clips.path(q);
    const objs = v.kind === "convex" ? cutObjects(q, v.ring, q.fill, stroke, width, s, gb) : q.subpaths.flatMap((sub) => subpathObjects(sub, q.fill, stroke, width, s, arrows.tip.get(i) ?? null, gb));
    if (objs.length === 1) drawn.push({ order: q.order, o: objs[0]! });
    else if (objs.length > 1) drawn.push({ order: q.order, o: { kind: "group", children: objs } });
  }
  const seen = new Map<string, PdfFontSeen>();
  // OH67 (D20) : un tableau prend l'ordre du premier sous-chemin qu'il consomme.
  for (const tb of found.tables) drawn.push({ order: tb.order, o: tableObject(p, tb, s, seen) });
  for (const z of zoned.zones) drawn.push({ order: zoneOrder(p, z), o: zoneImage(z, s) });
  for (const [ii, im] of p.images.entries()) {
    if (zoned.images.has(ii)) continue;
    const o = imageObject(im);
    if (o !== null) drawn.push({ order: im.order, o });
  }
  drawn.sort((a, b) => a.order - b.order);
  // OH68 (D15d) : tronçons d'un détourage par texte recolorés et visibles ; jamais rastérisés.
  const items = zoned.texts.size === 0 ? p.items : p.items.map((it, i) => {
    const c = zoned.texts.get(i);
    return c === undefined ? it : { ...it, color: c, invisible: false };
  });
  const t = textObjects(items === p.items ? p : { ...p, items }, s, found.items, seen);
  const page: BoardListPage = { background, ...(p.h / p.w >= PORTRAIT_RATIO ? { portrait: true as const } : {}), objects: [...drawn.map((d) => d.o), ...t.objects], ...(backdrop !== undefined ? { backdrop } : {}) };
  return { page, pixels, svgs, fonts: t.fonts, visibleChars: t.visible, zones: zoned.zones };
}

/** PNG des images d'une page, une à une (une seule image en cours de compression : mémoire bornée), dans l'ordre reçu.
 *  La compression native se fait hors du fil du Worker : la page suivante s'extrait pendant ce temps. */
export async function encodeBoardImages(pixels: readonly PdfBoardPixels[]): Promise<PdfBoardImage[]> {
  const images: PdfBoardImage[] = [];
  for (const im of pixels) images.push({ path: im.path, bytes: (await im.png?.()) ?? (await encodePng(im.w, im.h, im.channels, im.data)) });
  return images;
}
