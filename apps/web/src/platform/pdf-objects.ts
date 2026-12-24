/**
 * Extraction d'une page PDF (OG99, D8, D9, D11, D12, DA2) : texte (`getTextContent`) et opérateurs (`getOperatorList`)
 * de pdf.js → tronçons de texte, lignes, paragraphes, chemins classés et images, en points PDF, repère haut-gauche (y vers
 * le bas), après la rotation de la page. Pur : aucun DOM, pdf.js passé par l'appelant (Worker de la page, processus de la
 * CLI). Port de `pdfjs-extraire.mjs` (prototype OG58) avec ses trois corrections : `setTextMatrix` reçu en
 * `[Float32Array(6)]` (pdf.js 6), couleur d'un tronçon de texte par le tronçon dessiné le plus proche sur la même ligne,
 * italique synthétique (biais |c| > 0,1·|d|). Fragments contigus de même style que pdf.js 6.5 sépare (espace de 0,6 em
 * pile) recollés en un tronçon. Dégradés, motifs, détourages, transparences : comptés (D14). OH68 (T8) : la pile de
 * détourage (`clipPaths`, aplatie à 0,25 unité de page), la peinture courante (dégradé lu dans l'IR de pdf.js, motif pavé)
 * et l'indice d'opération de chaque peinture sont gardés ; leur conversion se fait plus loin.
 */
import { PAGE_WIDTH, type Gradient, type GradientStop, type Matrix } from "../core/api";
import { colorAt, GRADIENT_STOPS_MAX, reduceStops } from "../core/gradient";
import { applyMatrix, composeMatrix, IDENTITY_MATRIX as IDENTITY } from "../core/shapes";

export interface PdfjsTextItem { readonly str: string; readonly transform: readonly number[]; readonly width: number; readonly height: number; readonly fontName: string;
  /** OS5 (P2-5) : rang de l'annotation qui porte ce tronçon (fait ici) ; absent : texte de la page. */
  readonly annotation?: number }
export interface PdfjsTextStyle { readonly fontFamily?: string; readonly ascent?: number; readonly descent?: number }
export interface PdfjsTextContent { readonly items: readonly unknown[]; readonly styles: Readonly<Record<string, PdfjsTextStyle>> }
export interface PdfjsObjs { has(id: string): boolean; get(id: string, callback?: (o: unknown) => void): unknown }
export interface PdfjsObjectsPage {
  getViewport(p: { scale: number }): { readonly width: number; readonly height: number; readonly transform: readonly number[] };
  getTextContent(): Promise<PdfjsTextContent>;
  getOperatorList(): Promise<{ readonly fnArray: readonly number[]; readonly argsArray: readonly (readonly unknown[] | null | undefined)[] }>;
  readonly objs: PdfjsObjs;
  readonly commonObjs: PdfjsObjs;
}
export type PdfjsOps = Readonly<Record<string, number>>;
export interface PdfTextItem { readonly x: number; readonly y: number; readonly w: number; readonly h: number; readonly str: string; readonly font: string; readonly generic: string | null; readonly size: number; readonly color: string | null; readonly bold: boolean; readonly italic: boolean; readonly angle: number; readonly ox: number; readonly oy: number; readonly length: number; readonly baseline: number; readonly invisible: boolean }
export interface PdfTextLine { readonly x: number; readonly y: number; readonly w: number; readonly h: number; readonly baseline: number; readonly size: number; readonly angle: number; readonly items: readonly number[] }
export interface PdfTextBlock { readonly x: number; readonly y: number; readonly w: number; readonly h: number; readonly size: number; readonly lines: readonly number[]; readonly align: "left" | "justify" | "center" | "right" }
export type PdfSubpathKind = "rect" | "line" | "poly" | "ellipse" | "curve";
export interface PdfSubpath { readonly kind: PdfSubpathKind; readonly points: readonly number[]; readonly closed: boolean; readonly box: readonly [number, number, number, number] }
/** Détourage (`W`, `W*`) : sous-chemins classés, anneaux aplatis à 0,25 unité de page, boîte des anneaux, en points page. */
/** `text` (OH68 D15d) : détourage posé par du texte en mode 4 à 7, indices des tronçons (`items`) qui le forment. */
export interface PdfClip { readonly subpaths: readonly PdfSubpath[]; readonly rings: readonly (readonly number[])[]; readonly evenOdd: boolean; readonly box: readonly [number, number, number, number]; readonly text?: readonly number[] }
/** `op` : indice dans `fnArray` ; `gradient.m` : espace du dégradé → page ; `clip` : indices dans `clipPaths`, extérieur d'abord. */
export interface PdfPath { readonly op: number; readonly order: number; readonly subpaths: readonly PdfSubpath[]; readonly fill: string | null; readonly stroke: string | null; readonly width: number; readonly fillAlpha: number; readonly strokeAlpha: number; readonly gradient?: Gradient; readonly pattern?: true; readonly smask?: true; readonly clip?: readonly number[] }
/** OJ42 : écrit le PNG d'une image par le navigateur (à la demande, hors du fil) ; rend undefined s'il échoue ou si l'appel est répété. */
export type PngWriter = () => Promise<Uint8Array | undefined>;
export interface PdfImage { readonly op: number; readonly order: number; readonly key: string; readonly matrix: Matrix; readonly pxw: number; readonly pxh: number; readonly channels: 1 | 3 | 4; readonly data: Uint8Array; readonly png?: PngWriter; readonly smask?: true; readonly clip?: readonly number[] }
export interface PdfPageObjects { readonly w: number; readonly h: number; readonly items: readonly PdfTextItem[]; readonly lines: readonly PdfTextLine[]; readonly blocks: readonly PdfTextBlock[]; readonly paths: readonly PdfPath[]; readonly images: readonly PdfImage[]; readonly clipPaths: readonly PdfClip[]; readonly clips: number; readonly unsupported: Readonly<Record<string, number>>;
  /** OH68 (T17) : longueur de `fnArray`, codes de ses deux bouts, codes des peintures (contrôle de la liste rejouée par T18).
   *  Facultatifs : les pages fabriquées par les tests gardent leur forme ; absents, une zone n'est jamais rendue. */
  readonly total?: number; readonly edges?: readonly [number, number]; readonly codes?: PdfPaintCodes }
/** Codes pdf.js : `path` (`constructPath`), `pathPaints` (peintures d'un chemin), `paints` (images, masques, `sh`, texte). */
export interface PdfPaintCodes { readonly path: number; readonly paints: readonly number[]; readonly pathPaints: readonly number[] }

/** `first` puis `second` (convention PDF [a b c d e f] : x' = a·x + c·y + e). */
const then = (first: Matrix, second: Matrix): Matrix => composeMatrix(second, first);
const at = applyMatrix;
const r2 = (v: number): number => Math.round(v * 100) / 100;
const num = (v: unknown, d: number): number => (typeof v === "number" && Number.isFinite(v) ? v : d);
/** Six nombres finis (un `Array` ou le `Float32Array` de pdf.js 6), sinon null. */
function matrixOf(v: unknown): Matrix | null {
  if (!(Array.isArray(v) || ArrayBuffer.isView(v))) return null;
  const n = v as ArrayLike<unknown>;
  if (!(n.length >= 6)) return null;
  for (let i = 0; i < 6; i++) if (typeof n[i] !== "number" || !Number.isFinite(n[i])) return null;
  const m = n as ArrayLike<number>;
  return [m[0]!, m[1]!, m[2]!, m[3]!, m[4]!, m[5]!];
}
const hexColor = (v: unknown, keep: string): string => (typeof v === "string" && /^#[0-9a-f]{6}$/i.test(v) ? v.toLowerCase() : keep);

interface FontInfo {
  readonly name: string;
  readonly bold: boolean;
  readonly italic: boolean;
  readonly generic: string | null;
  readonly ascent: number;
  readonly descent: number;
}
const BOLD = /bold|black|heavy|semibold|demi|-bd\b|bd$|-b$/;
const ITALIC = /ital|oblique|slant|-it\b|kursiv|\bit$/;

/** Nom PostScript (préfixe `ABCDEF+` retiré), graisse et style lus dans le nom, repli générique et hauteurs de pdf.js. */
function fontInfoOf(page: PdfjsObjectsPage, styles: PdfjsTextContent["styles"], id: string, cache: Map<string, FontInfo>): FontInfo {
  const known = cache.get(id);
  if (known !== undefined) return known;
  type FontObject = { readonly name?: unknown; readonly bold?: unknown; readonly italic?: unknown; readonly ascent?: unknown; readonly descent?: unknown };
  let f: FontObject | null = null;
  try {
    f = page.commonObjs.has(id) ? (page.commonObjs.get(id) as FontObject | null) : null;
  } catch {
    f = null;
  }
  const style = styles[id];
  const raw = typeof f?.name === "string" && f.name !== "" ? f.name : (style?.fontFamily ?? id);
  const name = raw.replace(/^[A-Z]{6}\+/, "");
  const low = name.toLowerCase();
  const ascent = num(style?.ascent ?? f?.ascent, 0.9) /* police d'une annotation : absente de `styles` */;
  const info: FontInfo = {
    name,
    bold: BOLD.test(low) || f?.bold === true,
    italic: ITALIC.test(low) || f?.italic === true,
    generic: typeof style?.fontFamily === "string" ? style.fontFamily : null,
    ascent: ascent > 0 ? ascent : 0.9,
    descent: num(style?.descent ?? f?.descent, -0.2),
  };
  cache.set(id, info);
  return info;
}

interface RawSub {
  readonly pts: number[];
  readonly segs: ("L" | "C" | "Q")[];
  closed: boolean;
}
const CURVE_STEPS = 8;

/** Codes `DrawOPS` de pdf.js 6 (0 moveTo, 1 lineTo, 2 curveTo, 3 quadraticCurveTo, 4 closePath), mis dans la page par `m`. */
function subpathsOf(flat: ArrayLike<number>, m: Matrix, closeAll: boolean): RawSub[] {
  const subs: RawSub[] = [];
  let cur: RawSub | null = null;
  let i = 0;
  const P = (k: number): [number, number] => at(m, flat[k]!, flat[k + 1]!);
  while (i < flat.length) {
    const c = flat[i++];
    if (c === 0) {
      cur = { pts: [...P(i)], segs: [], closed: false };
      subs.push(cur);
      i += 2;
    } else if (c === 1 && cur !== null) {
      cur.pts.push(...P(i));
      cur.segs.push("L");
      i += 2;
    } else if (c === 2 && cur !== null) {
      cur.pts.push(...P(i), ...P(i + 2), ...P(i + 4));
      cur.segs.push("C");
      i += 6;
    } else if (c === 3 && cur !== null) {
      cur.pts.push(...P(i), ...P(i + 2));
      cur.segs.push("Q");
      i += 4;
    } else if (c === 4 && cur !== null) cur.closed = true;
    else break;
  }
  if (closeAll) for (const s of subs) s.closed = true;
  return subs.filter((s) => s.pts.length >= 4);
}

function boxOf(pts: readonly number[]): [number, number, number, number] {
  let x0 = Infinity;
  let y0 = Infinity;
  let x1 = -Infinity;
  let y1 = -Infinity;
  for (let i = 0; i + 1 < pts.length; i += 2) {
    x0 = Math.min(x0, pts[i]!);
    x1 = Math.max(x1, pts[i]!);
    y0 = Math.min(y0, pts[i + 1]!);
    y1 = Math.max(y1, pts[i + 1]!);
  }
  return [x0, y0, x1 - x0, y1 - y0];
}

/** Sommets d'un anneau (x, y à plat) sans doublons consécutifs, sans retour au départ, sans sommet aligné sur ses voisins
 *  (un rectangle de LibreOffice part du milieu d'un côté : 6 points → 4). */
export function simplifyRing(points: readonly number[]): number[] {
  const p: Array<[number, number]> = [];
  for (let i = 0; i + 1 < points.length; i += 2) {
    const q: [number, number] = [points[i]!, points[i + 1]!];
    const last = p[p.length - 1];
    if (last === undefined || Math.hypot(q[0] - last[0], q[1] - last[1]) > 0.01) p.push(q);
  }
  if (p.length > 1 && Math.hypot(p[0]![0] - p[p.length - 1]![0], p[0]![1] - p[p.length - 1]![1]) < 0.01) p.pop();
  // Une passe en pile (P2-7) : retirer un sommet ne change que ses deux voisins.
  const aligned = (a: readonly [number, number], b: readonly [number, number], c: readonly [number, number]): boolean =>
    Math.abs((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])) < 0.01;
  let left = p.length;
  const kept: Array<[number, number]> = [];
  for (const q of p) {
    while (left > 3 && kept.length >= 2 && aligned(kept[kept.length - 2]!, kept[kept.length - 1]!, q)) {
      kept.pop();
      left--;
    }
    kept.push(q);
  }
  // Le raccord : dernier et premier sommets.
  let head = 0;
  while (left > 3) {
    const last = kept[kept.length - 1]!;
    if (aligned(kept[kept.length - 2]!, last, kept[head]!)) kept.pop();
    else if (aligned(last, kept[head]!, kept[head + 1]!)) head++;
    else break;
    left--;
  }
  return kept.slice(head).flat();
}

const axisAligned = (ring: readonly number[]): boolean => {
  const n = ring.length / 2;
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    const dx = Math.abs(ring[2 * i]! - ring[2 * j]!);
    const dy = Math.abs(ring[2 * i + 1]! - ring[2 * j + 1]!);
    if (dx >= 0.05 && dy >= 0.05) return false;
  }
  return true;
};

/** Ellipse : 4 Bézier fermées dont les ancres tombent au milieu des côtés du cadre (tolérance 3 % du grand côté). */
function isEllipse(pts: readonly number[], box: readonly [number, number, number, number]): boolean {
  const [x, y, w, h] = box;
  if (w <= 0 || h <= 0) return false;
  const anchors = [0, 3, 6, 9].map((k) => [pts[2 * k]!, pts[2 * k + 1]!] as const);
  const mids = [[x + w / 2, y], [x + w, y + h / 2], [x + w / 2, y + h], [x, y + h / 2]] as const;
  const tol = Math.max(0.5, 0.03 * Math.max(w, h));
  return mids.every(([mx, my]) => anchors.some(([ax, ay]) => Math.hypot(ax - mx, ay - my) < tol));
}

/** Pas d'une courbe pour l'écart `tol` (M : plus grande seconde différence, déjà pondérée). */
const stepsFor = (x: number): number => Math.min(256, Math.max(1, Math.ceil(Math.sqrt(x))));
/** Courbes aplaties en `CURVE_STEPS` segments (D12) ; avec `tol`, en assez de segments pour s'écarter d'au plus `tol`. */
function flatten(sub: RawSub, tol?: number): number[] {
  const p = sub.pts;
  const out = [p[0]!, p[1]!];
  let k = 2;
  for (const s of sub.segs) {
    const ax = out[out.length - 2]!;
    const ay = out[out.length - 1]!;
    if (s === "L") {
      out.push(p[k]!, p[k + 1]!);
      k += 2;
    } else if (s === "C") {
      const [c1x, c1y, c2x, c2y, ex, ey] = [p[k]!, p[k + 1]!, p[k + 2]!, p[k + 3]!, p[k + 4]!, p[k + 5]!];
      const M = Math.max(Math.hypot(ax - 2 * c1x + c2x, ay - 2 * c1y + c2y), Math.hypot(c1x - 2 * c2x + ex, c1y - 2 * c2y + ey));
      const steps = tol === undefined ? CURVE_STEPS : stepsFor((0.75 * M) / tol);
      for (let n = 1; n <= steps; n++) {
        const t = n / steps;
        const u = 1 - t;
        out.push(u ** 3 * ax + 3 * u * u * t * c1x + 3 * u * t * t * c2x + t ** 3 * ex, u ** 3 * ay + 3 * u * u * t * c1y + 3 * u * t * t * c2y + t ** 3 * ey);
      }
      k += 6;
    } else {
      const [cx, cy, ex, ey] = [p[k]!, p[k + 1]!, p[k + 2]!, p[k + 3]!];
      const steps = tol === undefined ? CURVE_STEPS : stepsFor(Math.hypot(ax - 2 * cx + ex, ay - 2 * cy + ey) / (4 * tol));
      for (let n = 1; n <= steps; n++) {
        const t = n / steps;
        const u = 1 - t;
        out.push(u * u * ax + 2 * u * t * cx + t * t * ex, u * u * ay + 2 * u * t * cy + t * t * ey);
      }
      k += 4;
    }
  }
  return out;
}

/** Fermé : `closePath` reçu, ou dernier point revenu sur le premier (l'ellipse de pdf-lib n'a pas de `closePath`). */
function classify(sub: RawSub): PdfSubpath {
  const box = boxOf(sub.pts);
  const corners = [box[0], box[1], box[0] + box[2], box[1] + box[3]];
  const n = sub.pts.length;
  const back = n >= 6 && Math.hypot(sub.pts[0]! - sub.pts[n - 2]!, sub.pts[1]! - sub.pts[n - 1]!) < 0.01;
  const closed = sub.closed || back;
  if (sub.segs.every((s) => s === "L")) {
    const ring = simplifyRing(sub.pts);
    if (closed && ring.length === 8 && axisAligned(ring)) return { kind: "rect", points: corners, closed: true, box };
    if (n === 4) return { kind: "line", points: sub.pts.slice(), closed: false, box };
    return { kind: "poly", points: closed ? ring : sub.pts.slice(), closed, box };
  }
  if (closed && sub.segs.length === 4 && sub.segs.every((s) => s === "C") && isEllipse(sub.pts, box)) return { kind: "ellipse", points: corners, closed: true, box };
  return { kind: "curve", points: flatten(sub), closed, box };
}

interface Pixels {
  readonly w: number;
  readonly h: number;
  readonly channels: 1 | 3 | 4;
  readonly data: Uint8Array;
  /** OJ42 : écrit le PNG de ces pixels par le navigateur (image décodée par lui) ; rend undefined s'il échoue. */
  readonly png?: PngWriter;
}
/** Attente d'une image que pdf.js n'a pas encore livrée (`objs.get` avec rappel), au plus 1,5 s. */
const IMAGE_WAIT_MS = 1500;

async function objectOf(page: PdfjsObjectsPage, id: string): Promise<unknown> {
  for (const store of [page.objs, page.commonObjs]) {
    try {
      if (store.has(id)) return store.get(id);
    } catch {
      // magasin suivant
    }
  }
  return new Promise((resolve) => {
    const timer = setTimeout(() => resolve(null), IMAGE_WAIT_MS);
    try {
      page.objs.get(id, (o) => {
        clearTimeout(timer);
        resolve(o);
      });
    } catch {
      clearTimeout(timer);
      resolve(null);
    }
  });
}

/** Données d'image de pdf.js (`kind` 1 gris 1 bit, 2 RVB, 3 RVBA) → pixels 8 bits ; toute autre forme : null. */
function pixelsOf(v: unknown): Pixels | null {
  const img = v as { width?: unknown; height?: unknown; kind?: unknown; data?: unknown } | null;
  const w = num(img?.width, 0);
  const h = num(img?.height, 0);
  const d = img?.data;
  if (!(w > 0 && h > 0) || !(d instanceof Uint8Array || d instanceof Uint8ClampedArray)) return null;
  const bytes = new Uint8Array(d.buffer, d.byteOffset, d.byteLength);
  if (img?.kind === 3 || bytes.length === w * h * 4) return { w, h, channels: 4, data: bytes.subarray(0, w * h * 4) };
  if (img?.kind === 2 || bytes.length === w * h * 3) return { w, h, channels: 3, data: bytes.subarray(0, w * h * 3) };
  if (img?.kind === 1) {
    const out = new Uint8Array(w * h);
    const bpr = (w + 7) >> 3;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) out[y * w + x] = (bytes[y * bpr + (x >> 3)]! >> (7 - (x & 7))) & 1 ? 255 : 0;
    return { w, h, channels: 1, data: out };
  }
  if (bytes.length === w * h) return { w, h, channels: 1, data: bytes };
  return null;
}

/** Au-delà de ce nombre de pixels, la toile n'est pas gardée pour écrire le PNG par le navigateur (mémoire) : `encodePng`. */
const PNG_NATIF_MAX_PX = 4_000_000;

/** Image déjà décodée par le navigateur (`ImageDecoder`, via pdf.js : JPEG) → pixels 8 bits ; null : lecture impossible.
 *  Le cadre reste à pdf.js (il le ressert à chaque lecture de la même image et le ferme au nettoyage de la page).
 *  Opaque (cas d'un JPEG) : RVB, comme la voie de pdf.js sans `ImageDecoder`, avec de quoi écrire le PNG par le navigateur. */
function bitmapPixels(bitmap: CanvasImageSource, w: number, h: number): Pixels | null {
  try {
    const canvas = new OffscreenCanvas(w, h);
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    if (ctx === null) return null;
    ctx.drawImage(bitmap, 0, 0, w, h);
    const rgba = ctx.getImageData(0, 0, w, h).data;
    const rgb = new Uint8Array(w * h * 3);
    for (let i = 0, j = 0; i < rgba.length; i += 4, j += 3) {
      if (rgba[i + 3] !== 255) return { w, h, channels: 4, data: new Uint8Array(rgba.buffer, rgba.byteOffset, rgba.byteLength) };
      rgb[j] = rgba[i]!;
      rgb[j + 1] = rgba[i + 1]!;
      rgb[j + 2] = rgba[i + 2]!;
    }
    // La toile est rendue dès le premier appel : ses octets se libèrent sans attendre la fin de la page.
    let held: OffscreenCanvas | null = canvas;
    const png: PngWriter = async () => {
      const c = held;
      held = null;
      try {
        return c === null ? undefined : new Uint8Array(await (await c.convertToBlob({ type: "image/png" })).arrayBuffer());
      } catch {
        return undefined;
      }
    };
    return { w, h, channels: 3, data: rgb, ...(w * h <= PNG_NATIF_MAX_PX ? { png } : {}) };
  } catch {
    return null;
  }
}

/** Image de pdf.js : pixels, ou cadre décodé par le navigateur (`bitmap`) lu dans une toile hors écran. */
async function imagePixels(v: unknown): Promise<Pixels | null> {
  const img = v as { width?: unknown; height?: unknown; bitmap?: unknown } | null;
  if (img?.bitmap === undefined || img.bitmap === null) return pixelsOf(v);
  const w = num(img.width, 0);
  const h = num(img.height, 0);
  return w > 0 && h > 0 ? bitmapPixels(img.bitmap as CanvasImageSource, w, h) : null;
}

/** Masque de pochoir (1 bit) peint de la couleur de remplissage `color` ; bit à 1 : transparent (D11). */
function maskPixels(v: unknown, color: string): Pixels | null {
  const img = v as { width?: unknown; height?: unknown; data?: unknown } | null;
  const w = num(img?.width, 0);
  const h = num(img?.height, 0);
  const d = img?.data;
  if (!(w > 0 && h > 0) || !(d instanceof Uint8Array || d instanceof Uint8ClampedArray)) return null;
  const c = parseInt(color.slice(1), 16);
  const out = new Uint8Array(w * h * 4);
  const bpr = (w + 7) >> 3;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const bit = (d[y * bpr + (x >> 3)]! >> (7 - (x & 7))) & 1;
      const k = (y * w + x) * 4;
      out[k] = (c >> 16) & 255;
      out[k + 1] = (c >> 8) & 255;
      out[k + 2] = c & 255;
      out[k + 3] = bit ? 0 : 255;
    }
  }
  return { w, h, channels: 4, data: out };
}

interface Run {
  readonly fontId: string;
  readonly ox: number;
  readonly oy: number;
  readonly adv: number;
  readonly scale: number;
  readonly ang: number;
  readonly color: string;
  readonly invisible: boolean;
  /** Caractères dessinés, et calque masqué (OS5, P2-6) : départagent deux textes posés au même endroit. */
  readonly str: string;
  readonly hidden: boolean;
}
/** Dernier tronçon de texte posé, non arrondi (recollement des fragments, `textOf`). */
interface TextTail {
  readonly fontId: string;
  readonly box: { readonly x: number; readonly y: number; readonly w: number; readonly h: number };
  readonly ox: number;
  readonly oy: number;
  readonly ux: number;
  readonly uy: number;
  readonly length: number;
  readonly gap: boolean;
}
/** Peinture de remplissage courante posée par `scn` (motif de dégradé ou motif pavé) ; null : couleur unie. */
type Paint = { readonly kind: "gradient"; readonly g: Gradient } | { readonly kind: "pattern"; readonly color: string } | null;
interface Graphic {
  ctm: Matrix;
  fill: string;
  stroke: string;
  lw: number;
  fa: number;
  sa: number;
  /** Indices dans `clipPaths`, extérieur d'abord (remplacé, jamais modifié en place : `save` copie `g` à plat). */
  clip: readonly number[];
  paint: Paint;
  /** OH68 (T17) : masque doux (`SMask` non nul) posé par `gs`, gardé jusqu'au `restore`. */
  smask: boolean;
  /** Repère de base du flux courant (ISO 32000-1 § 8.7.3, D21) : identité sur la page, CTM d'entrée d'une forme XObject. */
  base: Matrix;
  /** OS5 (P2-4) : état du texte (ISO 32000-1 § 9.3), sauvé et rendu par `q` et `Q` comme le reste. */
  fontId: string | null;
  fsz: number;
  leading: number;
  cs: number;
  ws: number;
  hs: number;
  rmode: number;
}
/** Écart, en em, à partir duquel deux mots d'une annotation sont séparés. */
const ANNOTATION_SPACE = 0.2;
/** Codes ZapfDingbats qui ne suivent pas la règle `U+2700 + code - 0x20` (table de la police standard). */
const DINGBAT_ODD: Readonly<Record<number, number>> = { 0x25: 0x260e, 0x2a: 0x261b, 0x2b: 0x261e, 0x48: 0x2605, 0x6c: 0x25cf, 0x6e: 0x25a0, 0x73: 0x25b2, 0x74: 0x25bc, 0x75: 0x25c6, 0x77: 0x25d7 };
/** pdf.js laisse le code (« 4 ») dans le texte d'une police ZapfDingbats : rendu en Unicode (« ✔ ») ; un dingbat déjà
 *  Unicode est gardé ; codes au-delà de 0x7E laissés tels quels. */
const dingbat = (s: string): string => s.replace(/[!-~]/g, (c) => String.fromCodePoint(DINGBAT_ODD[c.charCodeAt(0)] ?? 0x2700 + c.charCodeAt(0) - 0x20));
const START: Graphic = {
  ctm: IDENTITY, fill: "#000000", stroke: "#000000", lw: 1, fa: 1, sa: 1, clip: [], paint: null, base: IDENTITY, smask: false,
  fontId: null, fsz: 1, leading: 0, cs: 0, ws: 0, hs: 1, rmode: 0,
};

const FILL_OPS = ["fill", "eoFill", "fillStroke", "eoFillStroke", "closeFillStroke", "closeEOFillStroke", "rawFillPath"] as const;
const STROKE_OPS = ["stroke", "closeStroke", "fillStroke", "eoFillStroke", "closeFillStroke", "closeEOFillStroke"] as const;
const PAINT_OPS = [
  "paintImageXObject", "paintImageXObjectRepeat", "paintInlineImageXObject", "paintImageMaskXObject", "paintImageMaskXObjectRepeat",
  "paintSolidColorImageMask", "shadingFill", "showText", "showSpacedText", "nextLineShowText", "nextLineSetSpacingShowText",
] as const;
const codesOf = (ops: PdfjsOps, names: readonly string[]): number[] => [...new Set(names.map((n) => ops[n] ?? -1).filter((v) => v >= 0))];

/** Codes des opérations qui peignent (T17, T18) : un chemin, et le reste (images, masques, `sh`, texte). */
export function paintCodes(ops: PdfjsOps): PdfPaintCodes {
  return { path: ops.constructPath ?? -1, paints: codesOf(ops, PAINT_OPS), pathPaints: codesOf(ops, [...FILL_OPS, ...STROKE_OPS]) };
}

const pointOf = (v: unknown): [number, number] | null => {
  if (!(Array.isArray(v) || ArrayBuffer.isView(v))) return null;
  const p = v as ArrayLike<unknown>;
  return typeof p[0] === "number" && Number.isFinite(p[0]) && typeof p[1] === "number" && Number.isFinite(p[1]) ? [p[0], p[1]] : null;
};
/** IR `["RadialAxial", "axial" | "radial", bbox, colorStops, p0, p1, r0, r1]` de pdf.js → dégradé de matrice `m`
 *  (espace du dégradé → page) ; arrêts `#rrggbb` seuls, offsets bornés à [0, 1] et croissants, un seul arrêt doublé,
 *  réduits sous `GRADIENT_STOPS_MAX`. Aucun arrêt, `"Mesh"` ou autre forme : null. */
export function gradientOfIr(ir: unknown, m: Matrix): Gradient | null {
  if (!Array.isArray(ir) || ir[0] !== "RadialAxial" || (ir[1] !== "axial" && ir[1] !== "radial")) return null;
  const p0 = pointOf(ir[4]);
  const p1 = pointOf(ir[5]);
  if (p0 === null || p1 === null) return null;
  const stops: GradientStop[] = [];
  let last = 0;
  for (const s of Array.isArray(ir[3]) ? (ir[3] as unknown[]) : []) {
    if (!Array.isArray(s) || typeof s[0] !== "number" || !Number.isFinite(s[0])) continue;
    const color = hexColor(s[1], "");
    if (color === "") continue;
    last = Math.max(last, Math.min(1, Math.max(0, s[0])));
    stops.push({ offset: last, color });
  }
  if (stops.length === 0) return null;
  if (stops.length === 1) stops.push(stops[0]!);
  const radial = ir[1] === "radial";
  return {
    kind: radial ? "radial" : "linear", m,
    x0: p0[0], y0: p0[1], r0: radial ? num(ir[6], 0) : 0, x1: p1[0], y1: p1[1], r1: radial ? num(ir[7], 0) : 0,
    stops: reduceStops(stops, GRADIENT_STOPS_MAX),
  };
}

/** `visible` (OS5, P2-6) : calque du PDF (groupe de contenu optionnel) montré par la configuration du document. */
export async function extractPdfPage(page: PdfjsObjectsPage, ops: PdfjsOps, visible: (group: unknown) => boolean = () => true): Promise<PdfPageObjects> {
  const vp = page.getViewport({ scale: 1 });
  const VT = matrixOf(vp.transform) ?? IDENTITY;
  const tc = await page.getTextContent();
  const list = await page.getOperatorList();
  const op = (name: string): number => ops[name] ?? -1;
  const O = {
    save: op("save"), restore: op("restore"), transform: op("transform"),
    formBegin: op("paintFormXObjectBegin"), formEnd: op("paintFormXObjectEnd"),
    fillRGB: op("setFillRGBColor"), strokeRGB: op("setStrokeRGBColor"), fillN: op("setFillColorN"), strokeN: op("setStrokeColorN"), shading: op("shadingFill"),
    lineWidth: op("setLineWidth"), gstate: op("setGState"), clip: op("clip"), eoClip: op("eoClip"), path: op("constructPath"),
    beginText: op("beginText"), endText: op("endText"), font: op("setFont"), charSpacing: op("setCharSpacing"), wordSpacing: op("setWordSpacing"),
    hScale: op("setHScale"), leading: op("setLeading"), renderMode: op("setTextRenderingMode"), moveText: op("moveText"),
    leadingMoveText: op("setLeadingMoveText"), textMatrix: op("setTextMatrix"), nextLine: op("nextLine"),
    showText: op("showText"), showSpaced: op("showSpacedText"), nextLineShow: op("nextLineShowText"), nextLineSpacingShow: op("nextLineSetSpacingShowText"),
    image: op("paintImageXObject"), imageRepeat: op("paintImageXObjectRepeat"), inline: op("paintInlineImageXObject"),
    mask: op("paintImageMaskXObject"), maskRepeat: op("paintImageMaskXObjectRepeat"), solidMask: op("paintSolidColorImageMask"),
    beginMarked: op("beginMarkedContent"), beginMarkedProps: op("beginMarkedContentProps"), endMarked: op("endMarkedContent"),
    beginAnnotation: op("beginAnnotation"), endAnnotation: op("endAnnotation"),
  };
  const paint = (names: readonly string[]): ReadonlySet<number> => new Set(codesOf(ops, names));
  const FILL = paint(FILL_OPS);
  const STROKE = paint(STROKE_OPS);
  /** Peintures sautées dans un calque masqué ; un chemin garde son détourage, un texte son avance. */
  const HIDEABLE: ReadonlySet<number> = new Set([O.shading, O.image, O.imageRepeat, O.inline, O.mask, O.maskRepeat, O.solidMask]);
  const CLOSE = paint(["closeStroke", "closeFillStroke", "closeEOFillStroke"]);
  /** Tolérance d'aplatissement d'un détourage : 0,25 unité de page (largeur de la page = `PAGE_WIDTH`). */
  const clipTol = (0.25 * vp.width) / PAGE_WIDTH;

  let g: Graphic = { ...START };
  const stack: Graphic[] = [];
  let Tm: Matrix = IDENTITY;
  let Tlm: Matrix = IDENTITY;
  /** Contenus balisés ouverts : faux, calque masqué (comme `contentVisible` de pdf.js). */
  const marked: boolean[] = [];
  let hidden = false;
  /** OS5 (P2-5) : dans l'apparence d'une annotation, dont `getTextContent` ne rend pas le texte : tronçons faits ici. */
  let annotation = false;
  let annotations = 0;
  const annotationItems: PdfjsTextItem[] = [];
  let lastEnd: { readonly annotation: number; readonly x: number; readonly y: number; readonly spaced: boolean } | null = null;
  const runs: Run[] = [];
  /** OH68 (D15d) : passages de texte en mode 4 à 7 du bloc `BT … ET` courant (indices dans `runs`) : détourage posé à `ET`. */
  let textClipRuns: number[] = [];
  const paths: PdfPath[] = [];
  const images: PdfImage[] = [];
  const clipPaths: PdfClip[] = [];
  const unsupported: Record<string, number> = {};
  let clips = 0;
  /** `clip` (false) ou `eoClip` (true) reçu : pdf.js 6 le fait suivre de `constructPath`, dont le chemin est le détourage. */
  let pendingClip: boolean | null = null;
  let order = 0;
  let anonymous = 0;
  const count = (k: string): void => void (unsupported[k] = (unsupported[k] ?? 0) + 1);
  const toPage = (): Matrix => then(g.ctm, VT);
  const show = (glyphs: unknown): void => {
    const { fontId, fsz, cs, ws, hs, rmode } = g;
    if (fontId === null || !Array.isArray(glyphs)) return;
    const start = then(Tm, g.ctm);
    let adv = 0;
    let str = "";
    /** Espace due à un recul de `TJ`, posée seulement si aucun des deux côtés n'en a déjà une. */
    let spaced = false;
    for (const gl of glyphs as unknown[]) {
      if (typeof gl === "number") {
        adv += (-gl / 1000) * fsz * hs;
        if (annotation && gl < -1000 * ANNOTATION_SPACE) spaced = true;
        continue;
      }
      const o = gl as { width?: unknown; isSpace?: unknown; unicode?: unknown } | null;
      adv += ((num(o?.width, 0) / 1000) * fsz + cs + (o?.isSpace === true ? ws : 0)) * hs;
      // Jamais `fontChar` : police standard chargée, pdf.js y met un caractère privé (U+E0xx).
      if (typeof o?.unicode !== "string") continue;
      const written = str === "" && lastEnd?.annotation === annotations && lastEnd.spaced;
      if (spaced && !written && !/\s$/.test(str) && !/^\s/.test(o.unicode)) str += " ";
      spaced = false;
      str += o.unicode;
    }
    if (spaced && !/\s$/.test(str)) str += " ";
    const scale = Math.hypot(start[0], start[1]);
    const invisible = rmode === 3 || hidden;
    runs.push({ fontId, ox: start[4], oy: start[5], adv, scale, ang: Math.atan2(start[1], start[0]), color: g.fill, invisible, str, hidden });
    if (annotation && !invisible) {
      // Mot suivant de la même ligne, posé plus loin sans espace écrite : une espace, comme `getTextContent`.
      const gap = lastEnd === null || lastEnd.annotation !== annotations || Math.abs(start[5] - lastEnd.y) > 0.2 * fsz * scale ? 0 : start[4] - lastEnd.x;
      // Au-delà de 1,2 em, les tronçons ne sont plus joints en une ligne : pas d'espace.
      const apart = gap > ANNOTATION_SPACE * fsz * scale && gap <= 1.2 * fsz * scale;
      const word = apart && !lastEnd!.spaced && !/^\s/.test(str) ? ` ${str}` : str;
      annotationItems.push({ str: word, transform: then([fsz * hs, 0, 0, fsz, 0, 0], start), width: Math.abs(adv) * scale, height: 0, fontName: fontId, annotation: annotations });
      lastEnd = { annotation: annotations, x: start[4] + Math.abs(adv) * scale, y: start[5], spaced: /\s$/.test(str) };
    }
    if (rmode >= 4 && rmode <= 7) textClipRuns.push(runs.length - 1);
    Tm = then([1, 0, 0, 1, adv, 0], Tm);
  };
  const clipOf = (): { smask?: true; clip?: readonly number[] } => ({ ...(g.smask ? { smask: true as const } : {}), ...(g.clip.length > 0 ? { clip: g.clip } : {}) });
  const addImage = (k: number, key: string, px: Pixels): void => {
    images.push({ op: k, order: order++, key, matrix: then([1 / px.w, 0, 0, -1 / px.h, 0, 1], toPage()), pxw: px.w, pxh: px.h, channels: px.channels, data: px.data, ...(px.png === undefined ? {} : { png: px.png }), ...clipOf() });
  };
  const addClip = (a: readonly unknown[], evenOdd: boolean): void => {
    const raw = a[1];
    const flat = (Array.isArray(raw) ? raw[0] : raw) as ArrayLike<number> | null | undefined;
    if (flat === null || flat === undefined || typeof flat.length !== "number") return;
    const subs = subpathsOf(flat, toPage(), true);
    if (subs.length === 0) return;
    const rings = subs.map((s) => {
      const r = flatten(s, clipTol);
      const n = r.length;
      return n >= 4 && Math.hypot(r[0]! - r[n - 2]!, r[1]! - r[n - 1]!) < 0.01 ? r.slice(0, -2) : r;
    });
    clipPaths.push({ subpaths: subs.map(classify), rings, evenOdd, box: boxOf(rings.flat()) });
    g.clip = [...g.clip, clipPaths.length - 1];
  };
  /** Peinture d'un `scn` / `SCN` : IR `["Shading", id, matrice]` (motif de dégradé, matrice composée avec la base du flux,
   *  jamais avec le CTM : D21) ou `["TilingPattern", couleur, liste, …]` ; `keep` : couleur gardée si le dégradé est illisible. */
  const paintOf = async (a: readonly unknown[], keep: string): Promise<{ paint: Paint; color: string } | null> => {
    if (a[0] === "Shading") {
      const ir = typeof a[1] === "string" ? await objectOf(page, a[1]) : null;
      const grad = gradientOfIr(ir, then(then(matrixOf(a[2]) ?? IDENTITY, g.base), VT));
      return grad !== null ? { paint: { kind: "gradient", g: grad }, color: colorAt(grad, 0.5) } : { paint: { kind: "pattern", color: keep }, color: keep };
    }
    if (a[0] !== "TilingPattern") return null;
    let color = hexColor(a[1], "");
    const list = a[2] as { readonly fnArray?: unknown; readonly argsArray?: unknown } | null | undefined;
    const fns = Array.isArray(list?.fnArray) ? (list.fnArray as unknown[]) : [];
    const args = Array.isArray(list?.argsArray) ? (list.argsArray as unknown[]) : [];
    for (let i = 0; color === "" && i < fns.length; i++) if (fns[i] === O.fillRGB) color = hexColor((args[i] as readonly unknown[] | null | undefined)?.[0], "");
    if (color === "") color = "#808080";
    return { paint: { kind: "pattern", color }, color };
  };
  const pageRect: PdfSubpath = { kind: "rect", points: [0, 0, vp.width, vp.height], closed: true, box: [0, 0, vp.width, vp.height] };
  const paintPath = (a: readonly unknown[], k: number): void => {
    const code = a[0];
    const raw = a[1];
    const flat = (Array.isArray(raw) ? raw[0] : raw) as ArrayLike<number> | null | undefined;
    // `null` (OS5, P2-2) : peinture sans chemin courant, rien à peindre.
    if (typeof code !== "number" || flat === undefined || flat === null || typeof flat.length !== "number") return;
    if (code === O.clip || code === O.eoClip) {
      clips++; // détourage passé comme peinture du chemin : compté, jamais rendu (D14)
      return;
    }
    const doFill = FILL.has(code);
    const doStroke = STROKE.has(code);
    if ((!doFill && !doStroke) || hidden) return;
    const m = toPage();
    const subs = subpathsOf(flat, m, CLOSE.has(code));
    if (subs.length === 0) return;
    const sc = Math.sqrt(Math.abs(m[0] * m[3] - m[1] * m[2])) || 1;
    const look = doFill && g.paint?.kind === "gradient" ? { gradient: g.paint.g } : doFill && g.paint?.kind === "pattern" ? { pattern: true as const } : {};
    paths.push({ op: k, order: order++, subpaths: subs.map(classify), fill: doFill ? g.fill : null, stroke: doStroke ? g.stroke : null, width: r2(g.lw * sc), fillAlpha: g.fa, strokeAlpha: g.sa, ...look, ...clipOf() });
  };

  /** Passage à la ligne de texte : `Tlm` décalé de (dx, dy), `Tm` repart de là. */
  const moveLine = (dx: number, dy: number): void => {
    Tlm = then([1, 0, 0, 1, dx, dy], Tlm);
    Tm = Tlm;
  };
  for (let k = 0; k < list.fnArray.length; k++) {
    const fn = list.fnArray[k]!;
    const a = list.argsArray[k] ?? [];
    if (hidden && HIDEABLE.has(fn)) continue;
    switch (fn) {
      case O.beginMarked:
      case O.beginMarkedProps:
        marked.push(fn !== O.beginMarkedProps || a[0] !== "OC" || visible(a[1]));
        hidden = marked.includes(false);
        break;
      case O.endMarked:
        marked.pop();
        hidden = marked.includes(false);
        break;
      case O.beginAnnotation: {
        // [id, rect, transform, matrix, …] : état initial, puis repère de l'apparence (`beginAnnotation` de pdf.js).
        const ctm = then(matrixOf(a[3]) ?? IDENTITY, matrixOf(a[2]) ?? IDENTITY);
        stack.length = 0;
        g = { ...START, ctm, base: ctm };
        annotation = true;
        annotations++;
        break;
      }
      case O.endAnnotation:
        stack.length = 0;
        g = { ...START };
        annotation = false;
        break;
      case O.save:
        stack.push({ ...g });
        break;
      case O.restore:
      case O.formEnd:
        g = stack.pop() ?? g;
        break;
      case O.transform: {
        const m = matrixOf(a);
        if (m !== null) g.ctm = then(m, g.ctm);
        break;
      }
      case O.formBegin: {
        stack.push({ ...g });
        const m = matrixOf(a[0]);
        if (m !== null) g.ctm = then(m, g.ctm);
        g.base = g.ctm;
        break;
      }
      case O.fillRGB:
        g.fill = hexColor(a[0], g.fill);
        g.paint = null;
        break;
      case O.strokeRGB:
        g.stroke = hexColor(a[0], g.stroke);
        break;
      case O.fillN: {
        count("pattern");
        const p = await paintOf(a, g.fill);
        if (p !== null) {
          g.paint = p.paint;
          g.fill = p.color;
        }
        break;
      }
      case O.strokeN: {
        const p = await paintOf(a, g.stroke);
        if (p !== null) g.stroke = p.color; // D20 : couleur du milieu du dégradé, ou celle du motif
        break;
      }
      case O.shading: {
        count("shading");
        const ir = typeof a[0] === "string" ? await objectOf(page, a[0]) : null;
        const grad = gradientOfIr(ir, toPage());
        const top = g.clip.at(-1);
        const subpaths = top !== undefined ? clipPaths[top]!.subpaths : [pageRect];
        // `sh` peint la zone détourée : le détourage le plus intérieur, ou toute la page ; maillage (IR "Mesh") : gris de motif.
        const look = grad !== null ? { fill: colorAt(grad, 0.5), gradient: grad } : Array.isArray(ir) && ir[0] === "Mesh" ? { fill: "#808080", pattern: true as const } : null;
        if (look !== null) paths.push({ op: k, order: order++, subpaths, stroke: null, width: 0, fillAlpha: g.fa, strokeAlpha: g.sa, ...look, ...clipOf() });
        break;
      }
      case O.lineWidth:
        g.lw = num(a[0], g.lw);
        break;
      case O.gstate:
        for (const pair of Array.isArray(a[0]) ? (a[0] as unknown[]) : []) {
          if (!Array.isArray(pair)) continue;
          const [key, v] = pair as [unknown, unknown];
          if (key === "LW") g.lw = num(v, g.lw);
          else if (key === "CA") g.sa = num(v, g.sa);
          else if (key === "ca") g.fa = num(v, g.fa);
          else if (key === "SMask") {
            g.smask = Boolean(v);
            if (v) count("softMask");
          }
        }
        break;
      case O.clip:
      case O.eoClip:
        clips++;
        pendingClip = fn === O.eoClip;
        break;
      case O.path:
        paintPath(a, k);
        if (pendingClip !== null) addClip(a, pendingClip);
        pendingClip = null;
        break;
      case O.beginText:
        Tm = IDENTITY;
        Tlm = IDENTITY;
        textClipRuns = [];
        break;
      case O.endText:
        // D15d : le texte des modes 4 à 7 s'ajoute au détourage à `ET` ; anneaux posés après `textOf` (boîtes des tronçons).
        if (textClipRuns.length > 0) {
          clips++;
          clipPaths.push({ subpaths: [], rings: [], evenOdd: false, box: [0, 0, 0, 0], text: textClipRuns });
          g.clip = [...g.clip, clipPaths.length - 1];
        }
        textClipRuns = [];
        break;
      case O.font:
        g.fontId = typeof a[0] === "string" ? a[0] : null;
        g.fsz = num(a[1], 1);
        break;
      case O.charSpacing:
        g.cs = num(a[0], 0);
        break;
      case O.wordSpacing:
        g.ws = num(a[0], 0);
        break;
      case O.hScale:
        g.hs = num(a[0], 100) / 100;
        break;
      case O.leading:
        g.leading = num(a[0], 0);
        break;
      case O.renderMode:
        g.rmode = num(a[0], 0);
        break;
      case O.moveText:
        moveLine(num(a[0], 0), num(a[1], 0));
        break;
      case O.leadingMoveText:
        g.leading = -num(a[1], 0);
        moveLine(num(a[0], 0), num(a[1], 0));
        break;
      case O.textMatrix: {
        // Correction 1 du prototype : pdf.js 6 passe `[Float32Array(6)]`, plus anciennement six nombres.
        const m = matrixOf(a.length === 1 ? a[0] : a);
        if (m !== null) {
          Tm = m;
          Tlm = m;
        }
        break;
      }
      case O.nextLine:
        moveLine(0, -g.leading);
        break;
      case O.showText:
      case O.showSpaced:
        show(a[0]);
        break;
      case O.nextLineShow:
        moveLine(0, -g.leading);
        show(a[0]);
        break;
      case O.nextLineSpacingShow:
        g.ws = num(a[0], g.ws);
        g.cs = num(a[1], g.cs);
        moveLine(0, -g.leading);
        show(a[2]);
        break;
      case O.image:
      case O.imageRepeat: {
        const id = typeof a[0] === "string" ? a[0] : null;
        const px = id === null ? null : await imagePixels(await objectOf(page, id));
        if (id !== null && px !== null) addImage(k, id, px);
        else count("imageWithoutData");
        break;
      }
      case O.inline: {
        const px = await imagePixels(a[0]);
        if (px !== null) addImage(k, `inline-${++anonymous}`, px);
        break;
      }
      case O.mask:
      case O.maskRepeat: {
        // OS5 (P2-3) : pdf.js 6 passe l'identifiant du masque dans `data`, plus ses octets.
        const id = (a[0] as { data?: unknown } | null | undefined)?.data;
        const px = maskPixels(typeof id === "string" ? await objectOf(page, id) : a[0], g.fill);
        if (px !== null) addImage(k, typeof id === "string" ? `${id}-${g.fill}` : `mask-${++anonymous}`, px);
        else count("imageWithoutData");
        break;
      }
      case O.solidMask: {
        const m = toPage();
        const [x0, y0] = at(m, 0, 0);
        const [x1, y1] = at(m, 1, 1);
        const box: [number, number, number, number] = [Math.min(x0, x1), Math.min(y0, y1), Math.abs(x1 - x0), Math.abs(y1 - y0)];
        paths.push({ op: k, order: order++, subpaths: [{ kind: "rect", points: [box[0], box[1], box[0] + box[2], box[1] + box[3]], closed: true, box }], fill: g.fill, stroke: null, width: 0, fillAlpha: g.fa, strokeAlpha: g.sa, ...clipOf() });
        break;
      }
      default:
        break;
    }
  }
  const { items, lines, blocks, owner } = textOf(page, annotationItems.length === 0 ? tc : { ...tc, items: [...tc.items, ...annotationItems] }, runs, VT);
  // D15d : passages → tronçons ; anneaux = boîtes des tronçons. Aucun tronçon retrouvé : détourage vide (ignoré).
  for (const [k, c] of clipPaths.entries()) {
    if (c.text === undefined) continue;
    const ids = [...new Set(c.text.map((r) => owner.get(runs[r]!)).filter((v): v is number => v !== undefined))];
    const rings = ids.map((i) => {
      const t = items[i]!;
      return [t.x, t.y, t.x + t.w, t.y, t.x + t.w, t.y + t.h, t.x, t.y + t.h];
    });
    clipPaths[k] = ids.length === 0 ? { subpaths: [], rings: [], evenOdd: false, box: [0, 0, 0, 0] } : { subpaths: [], rings, evenOdd: false, box: boxOf(rings.flat()), text: ids };
  }
  const total = list.fnArray.length;
  const edges: [number, number] = [list.fnArray[0] ?? -1, list.fnArray[total - 1] ?? -1];
  return { w: r2(vp.width), h: r2(vp.height), items, lines, blocks, paths, images, clipPaths, clips, unsupported, total, edges, codes: paintCodes(ops) };
}

function textOf(page: PdfjsObjectsPage, tc: PdfjsTextContent, runs: readonly Run[], VT: Matrix): { items: PdfTextItem[]; lines: PdfTextLine[]; blocks: PdfTextBlock[]; owner: Map<Run, number> } {
  /** Passage dessiné → indice du tronçon qui le reprend (D15d). */
  const owner = new Map<Run, number>();
  const fonts = new Map<string, FontInfo>();
  const items: PdfTextItem[] = [];
  /** Dernier tronçon posé, non arrondi : pdf.js 6.5 coupe une ligne à chaque espace de 0,6 em pile (Courier : comparaison
   *  flottante avec `spaceInFlowMax`) ; le fragment suivant, contigu et de même style, y est recollé. */
  let tail: TextTail | null = null;
  /** OS5 (P2-5) : annotation de chaque tronçon (0 : la page) : une valeur saisie ne se joint pas au texte voisin. */
  const sources: number[] = [];
  const sourceOf = (l: PdfTextLine): number => sources[l.items[0]!]!;
  /** OS5 (P2-6) : page à calque masqué : un passage d'un autre texte, au même endroit, passe après. */
  const layered = runs.some((r) => r.hidden);
  const plain = (v: string): string => v.normalize("NFKC").replace(/[\s\p{Cf}]/gu, "");
  /** Place du dernier tronçon de chaque passage : un tronçon de plus, pas plus loin, vient d'un autre passage. */
  const reached = new Map<Run, number>();
  const other = (r: Run, str: string, along: number): boolean => {
    const [p, q] = [plain(r.str), plain(str)];
    return (!p.includes(q) && !q.includes(p)) || along <= (reached.get(r) ?? -Infinity);
  };
  /** Passage retenu pour le morceau précédent : à égalité, il l'emporte (TJ coupé sur un calque visible). Sur une page à
   *  calque masqué, il le reste tant que le texte qu'il n'a pas encore rendu contient la suite, plus loin. */
  let previous: Run | null = null;
  /** Longueur (`plain`) du texte de chaque passage déjà rendue par des morceaux. */
  const rendered = new Map<Run, number>();
  for (const raw of tc.items) {
    const it = raw as Partial<PdfjsTextItem> | null;
    if (typeof it?.str !== "string" || it.str === "" || typeof it.fontName !== "string") continue;
    const tr = matrixOf(it.transform);
    if (tr === null) continue;
    const [a, b, c, d, e, f] = tr;
    const fi = fontInfoOf(page, tc.styles, it.fontName, fonts);
    const size = Math.hypot(a, b) || num(it.height, 0);
    if (!(size > 0)) continue;
    // Correction 2 du prototype : le tronçon dessiné de même police le plus proche sur la même ligne, avant l'item.
    let best: Run | null = null;
    let bd = Infinity;
    let far = 0;
    /** Place du morceau dans la suite de `previous`, page à calque masqué. */
    let kept: number | null = null;
    for (const r of runs) {
      if (r.fontId !== it.fontName || !Number.isFinite(r.ox)) continue;
      const dx = e - r.ox;
      const dy = f - r.oy;
      const along = dx * Math.cos(r.ang) + dy * Math.sin(r.ang);
      const perp = Math.abs(-dx * Math.sin(r.ang) + dy * Math.cos(r.ang));
      if (perp > 1.5 || along < -1.5 || (along > r.adv * Math.abs(r.scale || 1) + 1.5 && along > Math.abs(r.adv) + 1.5)) continue;
      const differs = layered && other(r, it.str, along);
      if (layered && !differs && r === previous && rendered.has(r) && plain(r.str).includes(plain(it.str), rendered.get(r))) kept = along;
      const dd = perp * 10 + Math.abs(along) + (differs ? 20 : 0);
      if (dd < bd || (dd === bd && r === previous)) {
        bd = dd;
        best = r;
        far = along;
      }
    }
    if (kept !== null) {
      best = previous;
      far = kept;
    }
    if (best !== null) {
      reached.set(best, far);
      const found = plain(best.str).indexOf(plain(it.str), rendered.get(best));
      // Morceau réuni par pdf.js, introuvable d'un tenant : le passage est tenu pour lu en entier.
        rendered.set(best, found >= 0 ? found + plain(it.str).length : plain(best.str).length);
    }
    previous = best;
    if (best === null) {
      for (const r of runs) {
        if (r.fontId !== it.fontName || Math.abs(r.oy - f) >= 1.5) continue;
        const dd = Math.hypot(r.ox - e, r.oy - f);
        if (dd < bd) {
          bd = dd;
          best = r;
        }
      }
    }
    const base = at(VT, e, f);
    const dirX = VT[0] * a + VT[2] * b;
    const dirY = VT[1] * a + VT[3] * b;
    const dl = Math.hypot(dirX, dirY) || 1;
    const ux = dirX / dl;
    const uy = dirY / dl;
    const turned = Math.atan2(uy, ux);
    const angle = Math.abs(turned) < 1e-3 ? 0 : turned;
    const length = num(it.width, 0);
    const desc = Math.abs(fi.descent);
    const end = [base[0] + ux * length, base[1] + uy * length] as const;
    const top = [base[0] + uy * fi.ascent * size, base[1] - ux * fi.ascent * size] as const;
    const box =
      angle === 0
        ? { x: Math.min(base[0], end[0]), y: base[1] - fi.ascent * size, w: Math.abs(end[0] - base[0]), h: (fi.ascent + desc) * size }
        : (() => {
            const xs = [base[0], end[0], top[0]];
            const ys = [base[1], end[1], top[1]];
            return { x: Math.min(...xs), y: Math.min(...ys), w: Math.max(...xs) - Math.min(...xs), h: Math.max(...ys) - Math.min(...ys) };
          })();
    const str = /dingbats/i.test(fi.name) ? dingbat(it.str) : it.str;
    const color = best?.color ?? null;
    const invisible = best?.invisible ?? false;
    const italic = fi.italic || (Math.abs(b) < 1e-3 && Math.abs(c) > 0.1 * Math.abs(d)); // correction 3 : biais de la matrice
    // Espace plus large que celle que pdf.js garde dans un item (`spaceInFlowMax`, 0,6 em) : un écart voulu, jamais recollé.
    const gap = str.trim() === "" && length > 0.6 * size + 0.05;
    const last = items[items.length - 1];
    const source = it.annotation ?? 0;
    if (
      tail !== null && source === sources[items.length - 1] && last !== undefined && !tail.gap && !gap && tail.fontId === it.fontName && Math.abs(last.size - r2(size)) < 0.01 &&
      Math.abs(last.angle - angle) < 1e-6 && last.color === color && last.invisible === invisible && last.italic === italic &&
      Math.hypot(base[0] - (tail.ox + tail.ux * tail.length), base[1] - (tail.oy + tail.uy * tail.length)) < Math.max(0.5, 0.05 * size)
    ) {
      const prev: TextTail = tail;
      const x0 = Math.min(prev.box.x, box.x);
      const y0 = Math.min(prev.box.y, box.y);
      const merged = { x: x0, y: y0, w: Math.max(prev.box.x + prev.box.w, box.x + box.w) - x0, h: Math.max(prev.box.y + prev.box.h, box.y + box.h) - y0 };
      const len = (base[0] - prev.ox) * prev.ux + (base[1] - prev.oy) * prev.uy + length;
      tail = { ...prev, box: merged, length: len };
      items[items.length - 1] = { ...last, x: r2(merged.x), y: r2(merged.y), w: r2(merged.w), h: r2(merged.h), str: last.str + str, length: r2(len) };
      if (best !== null) owner.set(best, items.length - 1);
      continue;
    }
    tail = { fontId: it.fontName, box, ox: base[0], oy: base[1], ux, uy, length, gap };
    sources.push(source);
    items.push({
      x: r2(box.x), y: r2(box.y), w: r2(box.w), h: r2(box.h), str, font: fi.name, generic: fi.generic, size: r2(size),
      color, bold: fi.bold, italic, angle, ox: r2(base[0]), oy: r2(base[1]), length: r2(length), baseline: r2(base[1]), invisible,
    });
    if (best !== null) owner.set(best, items.length - 1);
  }

  // `reduce`, pas `Math.min(...tableau)` : une très longue ligne dépasse la limite d'arguments du moteur (P2-7).
  const least = (ns: readonly number[]): number => ns.reduce((m, n) => Math.min(m, n), Infinity);
  const most = (ns: readonly number[]): number => ns.reduce((m, n) => Math.max(m, n), -Infinity);
  const lineOf = (seg: readonly number[]): PdfTextLine => {
    const ts = seg.map((i) => items[i]!);
    const x = least(ts.map((t) => t.x));
    const y = least(ts.map((t) => t.y));
    const r = most(ts.map((t) => t.x + t.w));
    const bt = most(ts.map((t) => t.y + t.h));
    return { x: r2(x), y: r2(y), w: r2(r - x), h: r2(bt - y), baseline: ts[0]!.baseline, size: most(ts.map((t) => t.size)), angle: ts[0]!.angle, items: [...seg] };
  };
  const flatIds = items.map((_, i) => i).filter((i) => items[i]!.angle === 0).sort((i, j) => items[i]!.baseline - items[j]!.baseline || items[i]!.x - items[j]!.x);
  const used = new Set<number>();
  const lines: PdfTextLine[] = [];
  for (const i of flatIds) {
    if (used.has(i)) continue;
    const t = items[i]!;
    const seg = [i];
    used.add(i);
    let right = t.x + t.w;
    for (const j of flatIds) {
      if (used.has(j)) continue;
      const u = items[j]!;
      if (sources[j] !== sources[i]) continue;
      if (Math.abs(u.baseline - t.baseline) > Math.max(1, 0.3 * Math.min(t.size, u.size))) continue;
      if (u.x < right - 1 || u.x - right > 1.2 * Math.max(t.size, u.size)) continue;
      seg.push(j);
      used.add(j);
      right = Math.max(right, u.x + u.w);
    }
    lines.push(lineOf(seg));
  }
  for (const i of items.keys()) if (items[i]!.angle !== 0) lines.push(lineOf([i])); // texte tourné : une ligne par tronçon
  lines.sort((p, q) => p.y - q.y || p.x - q.x);

  const blocks: PdfTextBlock[] = [];
  const taken = new Set<number>();
  for (let i = 0; i < lines.length; i++) {
    if (taken.has(i)) continue;
    const grp = [i];
    taken.add(i);
    while (lines[i]!.angle === 0) {
      const last = lines[grp[grp.length - 1]!]!;
      let next = -1;
      let nd = Infinity;
      const bx = least(grp.map((k) => lines[k]!.x)); // bord gauche du paragraphe, fixe pendant la recherche
      for (let j = 0; j < lines.length; j++) {
        if (taken.has(j)) continue;
        const n = lines[j]!;
        if (n.angle !== 0 || sourceOf(n) !== sourceOf(last)) continue;
        const dy = n.baseline - last.baseline;
        if (dy <= 0 || dy > 2 * Math.max(last.size, n.size)) continue;
        if (Math.abs(n.size - last.size) > 1.2) continue;
        if (grp.length >= 2) {
          const prev = last.baseline - lines[grp[grp.length - 2]!]!.baseline;
          if (dy > 1.12 * prev + 0.5) continue; // interligne plus grand : nouveau paragraphe
          if (n.x - bx > 0.8 * n.size && last.x - bx < 0.5 * n.size) continue; // retrait de première ligne
        } else if (dy > 1.6 * Math.max(last.size, n.size)) continue;
        const overlap = Math.min(last.x + last.w, n.x + n.w) - Math.max(last.x, n.x);
        if (overlap < 0.3 * Math.min(last.w, n.w)) continue;
        const left = Math.abs(n.x - last.x) < 2 || (grp.length === 1 && n.x - last.x < 3 * last.size && n.x >= last.x - 2) || (grp.length === 1 && last.x - n.x < 3 * last.size && last.x >= n.x - 2);
        const rightAligned = Math.abs(n.x + n.w - (last.x + last.w)) < 2;
        const centered = Math.abs(n.x + n.w / 2 - (last.x + last.w / 2)) < 2;
        if (!(left || rightAligned || centered)) continue;
        if (dy < nd) {
          nd = dy;
          next = j;
        }
      }
      if (next < 0) break;
      grp.push(next);
      taken.add(next);
    }
    const L = grp.map((k) => lines[k]!);
    const x = least(L.map((l) => l.x));
    const y = least(L.map((l) => l.y));
    const r = most(L.map((l) => l.x + l.w));
    const bt = most(L.map((l) => l.y + l.h));
    let align: PdfTextBlock["align"] = "left";
    if (L.length > 1) {
      const mid = L.slice(0, -1);
      const sameL = mid.every((l) => Math.abs(l.x - x) < 2.5 || l === L[0]);
      const sameR = mid.every((l) => Math.abs(l.x + l.w - r) < 2.5);
      const ctr = L.every((l) => Math.abs(l.x + l.w / 2 - (x + r) / 2) < 3);
      if (sameL && sameR && mid.length >= 2) align = "justify";
      else if (ctr && !sameL) align = "center";
      else if (!sameL && sameR) align = "right";
    }
    blocks.push({ x: r2(x), y: r2(y), w: r2(r - x), h: r2(bt - y), size: L[0]!.size, lines: grp, align });
  }
  return { items, lines, blocks, owner };
}
