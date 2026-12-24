/**
 * Tableaux interactifs côté page (C13, DA2, D6, D7, D8b, D18) : flux BoardList du module `formats` ↔ commandes du cœur.
 * Lecture : `decodeBoardList` contrôle le flux (même règle que `board::parse` du Rust, flux témoin W1 commun), puis
 * `buildBoardDocument` applique les commandes existantes sur un document jetable et rend une copie sans historique
 * (`saveParts` → `loadParts`, comme l'export PDF). Écriture : `boardListOf` lit l'onglet (vues du cœur, points locaux
 * placés par `transform`) et code le flux que `write_board_xml` écrit. Aucune commande de cœur neuve ; aucun DOM.
 * OG89 : polygone (D6, DA2), coins (D11), alignement (D10), portrait (D12), par commandes existantes ; OH72 : page 4:3.
 * Table des codes : `docs/plans/usage-c13-lot1-svg-iwb-ubz-PLAN.md`, « Table des codes du flux BoardList ».
 */
import { DEFAULT_BACKGROUND, PAGE_WIDTH, type AssetRef, type Change, type Command, type CoreDocument, type Gradient, type CoreFactory, type ElementView, type Matrix, type TextSpan } from "../core/api";
import type { AssetStore } from "../core/asset-store";
import { plainSpans } from "../core/rich-text";
import { labelMatrix, labelPlacement, labelSizeOf } from "../core/shape-label";
import { layoutRich, measureOrFallback, richBoxHeight } from "../engine/text-layout";
import { insetBottom, TABLE_LINE_WIDTH, TABLE_PADDING } from "../engine/table-geom";
import { colorAt, encodeGradient, gradientFrame, toUnit } from "../core/gradient";
import { applyMatrix, composeMatrix, det, flattenPath, isSegment, lineGeomOf, linePath, MAX_INNER_POINTS, scaledWidth } from "../core/shapes";
import { encodeBoardList, type BoardListData, type BoardListPage, type BoardObject, type FadedObject } from "../platform/board-list";
import { normalBoardPath, type BoardDialect, type BoardPart, type BoardReadOptions, type BoardSourceFormat } from "../platform/board-reader";
import type { ImageKind } from "../platform/image-decode";
import { IMAGE_MIME, sniffImage, type ImageDecoder } from "../platform/image-import";
import type { OlfPart, ZipFile } from "../platform/zip-read";
import { MISSING_LABEL, SKIPPED_LABEL } from "./board-files";
import { typed } from "./container-io";

/** Dialectes que le module `formats` lit et écrit. */
export type BoardFormat = "iwb" | "ubz";
/** C13 (N5) : format lu à l'import (plus large que le format d'export). */
export type { BoardSourceFormat };
/** Codec du flux BoardList et ses bornes : `platform/board-list.ts` (OF13, D6), réexportés ici pour leurs importeurs. */
export { BOARD_BAD_LIST_PREFIX, BOARD_OP, decodeBoardList, encodeBoardList, hexOf, MAX_GROUP_DEPTH, MAX_POINTS, MAX_SPANS, rgbOf, type BoardListData, type BoardListPage, type BoardObject } from "../platform/board-list";
/** Ports de l'espace de travail (amorce : Worker ZIP en mode `board`, Worker jetable du module `formats`). */
export interface BoardPorts {
  unzip(blob: Blob): Promise<readonly { readonly path: string; readonly blob: Blob }[]>;
  /** C13 lot 3 : conteneur Bamboo d'un `.flipchart` lu par le Worker ZIP en mode `bamboo` (bornes de `BAMBOO_LIMITS`). */
  unbamboo(blob: Blob): Promise<readonly { readonly path: string; readonly blob: Blob }[]>;
  zip(files: readonly ZipFile[]): Promise<Uint8Array>;
  /** C13 lot 3 : paperboard lu en entier par `FlipchartReader` (une seule partie, toutes les pages). */
  readFlipchart(entries: readonly { readonly path: string; readonly bytes: Uint8Array }[]): Promise<BoardPart>;
  read(files: readonly Uint8Array[], dialect: BoardDialect, opts?: BoardReadOptions): Promise<readonly BoardPart[]>;
  /** C13 lot 2 : `content.json` d'un `.olf` lu dans le Worker ZIP (jamais de `JSON.parse` sur la page). */
  readOlf(json: Blob): Promise<OlfPart>;
  write(list: { readonly ops: Float32Array; readonly texts: readonly string[] }, format: BoardFormat): Promise<readonly ZipFile[]>;
}

export interface BoardBuildDeps {
  makeAssets(): AssetStore;
  readonly decode: ImageDecoder;
  /** Manifeste de la copie sans historique (`saveParts`). */
  readonly now: string;
  readonly appVersion: string;
  /** OG99 (D25) : attente rendue entre deux pages posées (la page reste fluide) ; absent : aucune. */
  yieldPage?(): Promise<void>;
}

export const skippedMessage = (page: number, n: number): string => `page ${page} : ${n} ${SKIPPED_LABEL[n > 1 ? 1 : 0]}`;
export const missingImagesMessage = (page: number, n: number): string => `page ${page} : ${n} ${MISSING_LABEL[n > 1 ? 1 : 0]}`;

const IMAGE_KIND_OF_EXT: Readonly<Record<string, ImageKind>> = { png: "png", jpg: "jpeg", jpeg: "jpeg", gif: "gif", webp: "webp", bmp: "bmp", svg: "svg" };
const extOf = (path: string): string => {
  const b = path.slice(path.lastIndexOf("/") + 1);
  const i = b.lastIndexOf(".");
  return i > 0 ? b.slice(i + 1).toLowerCase() : "";
};

/** Entrée du ZIP citée par `path` : à l'identique, sinon sans tenir compte de la casse (ZIP écrits sous Windows). */
export function mediaOf(media: ReadonlyMap<string, Blob>, path: string): Blob | undefined {
  const p = normalBoardPath(path);
  const exact = media.get(p);
  if (exact !== undefined) return exact;
  const lower = p.toLowerCase();
  for (const [k, v] of media) if (normalBoardPath(k).toLowerCase() === lower) return v;
  return undefined;
}

const finite = (...v: number[]): boolean => v.every((x) => Number.isFinite(x));
const positive = (x: number): boolean => Number.isFinite(x) && x > 0;
/** Matrice que le cœur accepte (`valid_matrix` : six nombres finis, |dét| ≥ 1e-12). */
const validMatrix = (m: Matrix): boolean => finite(...m) && Math.abs(det(m)) >= 1e-12;
const isIdentity = (m: Matrix): boolean => m[0] === 1 && m[1] === 0 && m[2] === 0 && m[3] === 1 && m[4] === 0 && m[5] === 0;
/** Échelle uniforme positive sans rotation : repliée dans la géométrie (taille de texte, épaisseur lisibles à l'édition). */
const uniform = (m: Matrix): number | null => (m[1] === 0 && m[2] === 0 && m[0] > 0 && Math.abs(m[0] - m[3]) <= 1e-6 * m[0] ? m[0] : null);

interface PageNotes {
  skipped: number;
  missing: number;
}
interface Ctx {
  readonly draft: CoreDocument;
  readonly page: string;
  readonly media: ReadonlyMap<string, Blob>;
  readonly assets: AssetStore;
  /** Magasin jetable : calcule l'empreinte et garde le Blob jusqu'à l'acceptation de la commande. */
  readonly scratch: AssetStore;
  readonly decode: ImageDecoder;
  readonly notes: PageNotes;
}

/** D8b : une commande refusée malgré les contrôles compte comme objet illisible, jamais comme un échec du fichier. */
function run(ctx: Ctx, cmd: Command): Change | null {
  try {
    return ctx.draft.apply(cmd);
  } catch {
    ctx.notes.skipped++;
    return null;
  }
}

/** Retire `ids` du document jetable ; déjà absents : rien. */
function dropQuietly(ctx: Ctx, ids: readonly string[]): void {
  try {
    ctx.draft.apply({ type: "Delete", ids });
  } catch {
    // déjà absent
  }
}

/** Pose `cmd`, puis compose `m` (Transform : m ∘ placement de la commande) ; matrice refusée : objet retiré, compté. */
function placed(ctx: Ctx, cmd: Command, m: Matrix | null): string[] {
  const ch = run(ctx, cmd);
  if (ch === null) return [];
  const ids = [...ch.ids];
  if (m === null || isIdentity(m) || ids.length === 0) return ids;
  if (run(ctx, { type: "Transform", ids, matrix: m }) !== null) return ids;
  dropQuietly(ctx, ids);
  return [];
}

/** OH68 (D27) : dégradé du flux (repère du tableau) ramené au carré unité de la forme posée, puis `SetStyle` (fill = couleur
 *  à 0,5, repli si le dégradé disparaît). Refus du cœur : forme gardée en couleur unie, comptée illisible (`run`). */
function applyGradient(ctx: Ctx, id: string, g: Gradient): void {
  const el = ctx.draft.element(id);
  if (el?.kind !== "shape") return;
  const unit = toUnit(g, composeMatrix(el.transform, gradientFrame(el.shape)));
  if (unit === null) {
    ctx.notes.skipped++;
    return;
  }
  run(ctx, { type: "SetStyle", ids: [id], patch: { fill: colorAt(g, 0.5), gradient: encodeGradient(unit) } });
}

/** Image de l'archive lue (type, dimensions) et son asset ; absente : `missing`, illisible : `skipped`, et null. */
async function loadImage(ctx: Ctx, path: string, valid: boolean): Promise<{ asset: AssetRef; w: number; h: number } | null> {
  const blob = mediaOf(ctx.media, path);
  // Nom sans extension d'image (`.ird`, `.ek1056` d'un paperboard) : format lu sur la signature, comme le Worker.
  const kind = IMAGE_KIND_OF_EXT[extOf(path)] ?? (blob === undefined ? null : sniffImage(new Uint8Array(await blob.slice(0, 4096).arrayBuffer()), path));
  if (kind === undefined || kind === null || blob === undefined) {
    ctx.notes.missing++;
    return null;
  }
  if (!valid) {
    ctx.notes.skipped++;
    return null;
  }
  const mime = IMAGE_MIME[kind];
  const file = typed(blob, mime);
  let w: number;
  let h: number;
  try {
    const d = await ctx.decode(file, kind);
    w = d.w;
    h = d.h;
    d.bitmap.close();
  } catch {
    ctx.notes.skipped++;
    return null;
  }
  if (!positive(w) || !positive(h)) {
    ctx.notes.skipped++;
    return null;
  }
  const id = await ctx.scratch.put(file); // empreinte seule : l'asset n'entre dans le magasin que si la commande est acceptée
  return { asset: { id, name: path.slice(path.lastIndexOf("/") + 1), mime, size: file.size }, w, h };
}

async function placeImage(ctx: Ctx, o: Extract<BoardObject, { kind: "image" }>): Promise<string[]> {
  const img = await loadImage(ctx, o.path, validMatrix(o.m) && finite(o.x, o.y) && positive(o.w) && positive(o.h));
  if (img === null) return [];
  const { asset, w, h } = img;
  const ids = placed(ctx, { type: "AddImage", page: ctx.page, asset, w, h, matrix: composeMatrix(o.m, [o.w / w, 0, 0, o.h / h, o.x, o.y]) }, null);
  if (ids.length > 0) ctx.assets.adopt(asset.id, ctx.scratch.get(asset.id)!);
  return ids;
}

/** OG93 : fond image d'une page, calé sur la largeur de la page (`fit: "width"`, seul accepté par le cœur). */
async function placeBackdrop(ctx: Ctx, path: string): Promise<void> {
  const img = await loadImage(ctx, path, true);
  if (img === null) return;
  const { asset, w, h } = img;
  if (run(ctx, { type: "SetBackdrop", page: ctx.page, backdrop: { asset, w, h, fit: "width" } }) !== null) ctx.assets.adopt(asset.id, ctx.scratch.get(asset.id)!);
}

/** D7 : sommets acceptés par `SetLinePoints` pour une ligne fermée (512 intérieurs + 2 bouts, `linear.rs:25`). */
const MAX_POLYGON_VERTICES = MAX_INNER_POINTS + 2;

/** Boîte [x0, y0, x1, y1] de sommets à plat (x, y). */
function boxOf(points: readonly number[]): [number, number, number, number] {
  let x0 = Infinity;
  let y0 = Infinity;
  let x1 = -Infinity;
  let y1 = -Infinity;
  for (let i = 0; i + 1 < points.length; i += 2) {
    x0 = Math.min(x0, points[i]!);
    x1 = Math.max(x1, points[i]!);
    y0 = Math.min(y0, points[i + 1]!);
    y1 = Math.max(y1, points[i + 1]!);
  }
  return [x0, y0, x1, y1];
}

/** D7 : paquets de la pré-passe linéaire (au plus 2 × 2 048 + 1 sommets entrent dans Ramer-Douglas-Peucker). */
const PREPASS_BUCKETS = 2048;

/** D7 : pré-passe O(n) de `reducePolygon`, pour `n` > 2 × `buckets` sommets. `buckets` paquets consécutifs ; de chacun,
 *  son premier sommet et celui qui est le plus loin de la corde (premier du paquet → premier du suivant) ; puis le dernier
 *  sommet. Sous-suite des sommets reçus, ordre et premier sommet gardés, au plus 2 × `buckets` + 1 sommets. Sans elle, un
 *  zigzag ou des dents de scie ne perdent qu'un sommet par découpe et relisent toute la corde à chaque fois. */
function bucketVertices(points: readonly number[], n: number, buckets: number): number[] {
  const out: number[] = [];
  for (let j = 0; j < buckets; j++) {
    const s = Math.floor((j * (n - 1)) / buckets);
    const e = Math.floor(((j + 1) * (n - 1)) / buckets);
    const ax = points[2 * s]!;
    const ay = points[2 * s + 1]!;
    const dx = points[2 * e]! - ax;
    const dy = points[2 * e + 1]! - ay;
    const len = Math.hypot(dx, dy);
    let far = -1;
    let dmax = -1;
    for (let i = s + 1; i < e; i++) {
      const x = points[2 * i]! - ax;
      const y = points[2 * i + 1]! - ay;
      const d = len === 0 ? Math.hypot(x, y) : Math.abs(dy * x - dx * y) / len;
      if (d > dmax) {
        dmax = d;
        far = i;
      }
    }
    out.push(ax, ay);
    if (far >= 0) out.push(points[2 * far]!, points[2 * far + 1]!);
  }
  out.push(points[2 * n - 2]!, points[2 * n - 1]!);
  return out;
}

/** D7 (H2-1) : au plus `max` sommets (x, y à plat), premier sommet gardé, sous-suite des sommets reçus.
 *  Pré-passe linéaire par paquets au-delà de 2 × `PREPASS_BUCKETS` sommets, puis Ramer-Douglas-Peucker itératif (pile
 *  explicite, jamais de récursion : jusqu'à `MAX_POINTS` sommets), tolérance partant de 0,25 et doublée tant qu'il reste
 *  plus de `max` sommets ; moins de 3 sommets gardés ou tolérance au-delà de la diagonale de la boîte : repli sur un pas
 *  régulier. Ne lève jamais. */
function reducePolygon(points: readonly number[], max: number): number[] {
  const given = points.length >> 1;
  if (given <= max) return points.slice(0, 2 * given);
  const src = given > 2 * PREPASS_BUCKETS ? bucketVertices(points, given, PREPASS_BUCKETS) : points;
  const n = src.length >> 1;
  if (n <= max) return src.slice(0, 2 * n);
  const X = (i: number): number => src[2 * i]!;
  const Y = (i: number): number => src[2 * i + 1]!;
  const [x0, y0, x1, y1] = boxOf(src);
  const diagonal = Math.hypot(x1 - x0, y1 - y0);
  const keep = new Uint8Array(n);
  const stack: number[] = [];
  for (let tol = 0.25; tol <= diagonal; tol *= 2) {
    keep.fill(0);
    keep[0] = 1;
    keep[n - 1] = 1;
    let kept = 2;
    stack.length = 0;
    stack.push(0, n - 1);
    while (stack.length > 0 && kept <= max) {
      const b = stack.pop()!;
      const a = stack.pop()!;
      const dx = X(b) - X(a);
      const dy = Y(b) - Y(a);
      const len = Math.hypot(dx, dy);
      let far = -1;
      let dmax = tol;
      for (let i = a + 1; i < b; i++) {
        const d = len === 0 ? Math.hypot(X(i) - X(a), Y(i) - Y(a)) : Math.abs(dy * (X(i) - X(a)) - dx * (Y(i) - Y(a))) / len;
        if (d > dmax) {
          dmax = d;
          far = i;
        }
      }
      if (far >= 0) {
        keep[far] = 1;
        kept++;
        stack.push(a, far, far, b);
      }
    }
    if (kept <= max) {
      if (kept >= 3) {
        const out: number[] = [];
        for (let i = 0; i < n; i++) if (keep[i] === 1) out.push(X(i), Y(i));
        return out;
      }
      break; // deux sommets : la tolérance a tout absorbé, le pas régulier garde une forme
    }
  }
  const out: number[] = [];
  for (let k = 0; k < max; k++) {
    const i = Math.floor((k * n) / max);
    out.push(X(i), Y(i));
  }
  return out;
}

const distinctVertices = (p: readonly number[]): number => new Set(Array.from({ length: p.length >> 1 }, (_, i) => `${p[2 * i]},${p[2 * i + 1]}`)).size;

/** D6, DA2 : polygone = AddShape rect (boîte des points monde, style, fond) → ShapeToPolygon → SetLinePoints (points
 *  monde, sans liaison), sur le document jetable. Garde-fou de la page (le lecteur Rust ne les émet pas, D9) : moins de
 *  3 sommets distincts ou boîte plate → illisible. Toute la pose (réduction comprise) sous un seul try/catch : une
 *  étape refusée retire l'objet et compte un illisible (D8b), jamais un échec du fichier. Écart assumé à `run` et
 *  `placed` : ils compteraient un illisible par étape refusée et ne couvrent pas une exception du calcul. */
function placePolygon(ctx: Ctx, o: Extract<BoardObject, { kind: "polygon" }>): string[] {
  let id: string | null = null;
  try {
    const p = o.points;
    if (!validMatrix(o.m) || p.length < 6 || p.length % 2 !== 0 || !p.every((v) => Number.isFinite(v)) || !positive(o.width)) throw new Error("polygone illisible");
    const raw: number[] = new Array<number>(p.length);
    for (let i = 0; i < p.length; i += 2) {
      const [x, y] = applyMatrix(o.m, p[i]!, p[i + 1]!);
      raw[i] = x;
      raw[i + 1] = y;
    }
    const world = reducePolygon(raw, MAX_POLYGON_VERTICES);
    if (distinctVertices(world) < 3) throw new Error("polygone dégénéré");
    const [x0, y0, x1, y1] = boxOf(world);
    if (!(x1 - x0 > 0 && y1 - y0 > 0)) throw new Error("polygone plat");
    const style = { color: o.color, width: scaledWidth(o.width, o.m) };
    id = ctx.draft.apply({ type: "AddShape", page: ctx.page, shape: "rect", x0, y0, x1, y1, style, fill: o.fill }).ids[0] ?? null;
    if (id === null) throw new Error("forme non posée");
    ctx.draft.apply({ type: "ShapeToPolygon", id });
    ctx.draft.apply({ type: "SetLinePoints", id, points: world, start: null, end: null });
    return [id];
  } catch {
    if (id !== null) dropQuietly(ctx, [id]);
    ctx.notes.skipped++;
    return [];
  }
}

type BoardTable = Extract<BoardObject, { kind: "table" }>;
/** D14 : écart d'épaisseur au-delà duquel le trait du PDF devient une bordure de case. T13 : 0,005 (le centième de
 *  `r2`) au lieu de 0,25 : le trait de 0,9 pt d'Impress (2,18) était peint à 2, plus mince que le PDF (diapo-tableau p. 1 :
 *  SSIM 0,99699 sous l'avant 0,99703, porté par les seuls traits). */
const BORDER_DIFF = 0.005;

/** OH67 (D19, H13) : repli d'un tableau refusé par le cœur, par les chemins de `place`, dans le repère du tableau (`m`) :
 *  fonds de case en rectangles pleins, un trait par bord hors zone fusionnée, un texte par case à sa boîte intérieure,
 *  avec ses segments et son alignement horizontal. */
function tableFallback(o: BoardTable): BoardObject[] {
  const xs = [0];
  for (const w of o.cols) xs.push(xs.at(-1)! + w);
  const ys = [0];
  for (const h of o.rows) ys.push(ys.at(-1)! + h);
  const nc = o.cols.length;
  const nr = o.rows.length;
  const zone = new Array<number>(nr * nc).fill(-1);
  o.merges.forEach((g, k) => {
    for (let r = g.row; r < g.row + g.rows; r++) for (let c = g.col; c < g.col + g.cols; c++) zone[r * nc + c] = k;
  });
  const same = (r0: number, c0: number, r1: number, c1: number): boolean => r1 < nr && c1 < nc && zone[r0 * nc + c0]! >= 0 && zone[r0 * nc + c0] === zone[r1 * nc + c1];
  const rect = (c: { readonly row: number; readonly col: number }): [number, number, number, number] => {
    const g = o.merges.find((x) => x.row === c.row && x.col === c.col);
    return [xs[c.col]!, ys[c.row]!, xs[c.col + (g?.cols ?? 1)]!, ys[c.row + (g?.rows ?? 1)]!];
  };
  const out: BoardObject[] = [];
  for (const c of o.cells) {
    if (c.fill === null) continue;
    const [x0, y0, x1, y1] = rect(c);
    out.push({ kind: "shape", shape: "rect", m: o.m, x0, y0, x1, y1, color: c.fill, width: 1, fill: c.fill });
  }
  const line = (x0: number, y0: number, x1: number, y1: number): void => {
    out.push({ kind: "shape", shape: "line", m: o.m, x0, y0, x1, y1, color: o.color, width: o.width, fill: null });
  };
  for (let r = 0; r <= nr; r++) for (let c = 0; c < nc; c++) if (!(r > 0 && same(r - 1, c, r, c))) line(xs[c]!, ys[r]!, xs[c + 1]!, ys[r]!);
  for (let c = 0; c <= nc; c++) for (let r = 0; r < nr; r++) if (!(c > 0 && same(r, c - 1, r, c))) line(xs[c]!, ys[r]!, xs[c]!, ys[r + 1]!);
  // m2 (relecture OH67) : la marge du tableau, comme `cellInnerBox` ; absente : TABLE_PADDING.
  const ins = o.inset ?? { left: TABLE_PADDING, top: TABLE_PADDING };
  for (const c of o.cells) {
    if (c.spans.length === 0) continue;
    const [x0, y0, x1, y1] = rect(c);
    out.push({
      kind: "text", m: o.m, x: x0 + ins.left, y: y0 + ins.top, boxWidth: Math.max(1, x1 - x0 - ins.left - TABLE_PADDING), boxHeight: Math.max(1, y1 - y0 - ins.top - insetBottom(ins.top)),
      size: o.size, color: c.spans[0]!.attrs.color ?? o.color, spans: c.spans, ...(c.ha !== undefined ? { align: c.ha } : {}),
    });
  }
  return out;
}

/** OH67 (D18, DA3) : `ImportTable` (textes bruts, hauteurs, fusions), ids relus par `element`, puis largeurs, segments,
 *  alignements, fonds et bordure par les commandes existantes. Refus du cœur : tableau retiré, repli (D19) ; forme
 *  impossible (aucune ligne, taille ou épaisseur nulle, matrice refusée) : objet illisible (D8b). */
async function placeTable(ctx: Ctx, o: BoardTable): Promise<string[]> {
  const nc = o.cols.length;
  const nr = o.rows.length;
  if (!validMatrix(o.m) || nc === 0 || nr === 0 || !o.cols.every(positive) || !o.rows.every(positive) || !positive(o.size) || !positive(o.width)) {
    ctx.notes.skipped++;
    return [];
  }
  const cells = new Array<string>(nr * nc).fill("");
  for (const c of o.cells) cells[c.row * nc + c.col] = c.spans.map((sp) => sp.text).join("");
  let id: string | null = null;
  try {
    id = ctx.draft.apply({ type: "ImportTable", page: ctx.page, matrix: o.m, colWidth: o.cols[0]!, rowHeights: o.rows, cols: nc, cells, merges: o.merges.map((g) => [g.row, g.col, g.rows, g.cols] as const), color: o.color, size: o.size }).ids[0] ?? null;
    if (id === null) throw new Error("tableau non posé");
    const el = ctx.draft.element(id);
    if (el?.kind !== "table") throw new Error("tableau illisible");
    const colIds = el.table.cols.map((c) => c.id);
    const rowIds = el.table.rows.map((r) => r.id);
    const widths = o.cols.flatMap((w, j) => (w === o.cols[0] ? [] : [[colIds[j]!, w] as const]));
    if (widths.length > 0) ctx.draft.apply({ type: "SetTableLineSizes", id, cols: widths, rows: [] });
    const whole = { from: { row: rowIds[0]!, col: colIds[0]! }, to: { row: rowIds[nr - 1]!, col: colIds[nc - 1]! } };
    for (const c of o.cells) {
      const at = { row: rowIds[c.row]!, col: colIds[c.col]! };
      const content = cells[c.row * nc + c.col]!;
      if (content !== "") ctx.draft.apply({ type: "SetTableCell", id, ...at, content, spans: c.spans });
      if (c.ha !== undefined) ctx.draft.apply({ type: "SetTableLook", id, from: at, to: at, look: { key: "ha", value: c.ha } });
      if (c.va !== undefined) ctx.draft.apply({ type: "SetTableLook", id, from: at, to: at, look: { key: "va", value: c.va } });
      if (c.fill !== null) ctx.draft.apply({ type: "SetTableFill", id, ...at, fill: c.fill });
    }
    // T13 : une marge pour tout le tableau (une SetTableLook), cases vides comprises : le texte se pose à sa place du PDF.
    if (o.inset !== undefined) {
      ctx.draft.apply({ type: "SetTableLook", id, ...whole, look: { key: "inset", value: o.inset } });
    }
    if (Math.abs(o.width - TABLE_LINE_WIDTH) > BORDER_DIFF) {
      ctx.draft.apply({ type: "SetTableLook", id, ...whole, look: { key: "border", value: [o.color, Math.min(32, o.width), "solid"] as const } });
    }
    return [id];
  } catch {
    if (id !== null) dropQuietly(ctx, [id]);
    const ids: string[] = [];
    for (const f of tableFallback(o)) ids.push(...(await place(ctx, f)));
    return ids;
  }
}

/** Ids écrits pour `o` (tous les objets d'un groupe) ; un groupe de deux unités au moins devient `Group` (D13). */
async function place(ctx: Ctx, o: FadedObject): Promise<string[]> {
  const ids = await placeOpaque(ctx, o);
  // OS5 (R5-3) : surligneur, forme transparente.
  if (o.opacity !== undefined && ids.length > 0) run(ctx, { type: "SetStyle", ids, patch: { opacity: o.opacity } });
  return ids;
}

async function placeOpaque(ctx: Ctx, o: BoardObject): Promise<string[]> {
  switch (o.kind) {
    case "table":
      return placeTable(ctx, o);
    case "group": {
      const ids: string[] = [];
      let units = 0;
      for (const c of o.children) {
        const got = await place(ctx, c);
        if (got.length > 0) {
          ids.push(...got);
          units++;
        }
      }
      if (units >= 2) {
        try {
          ctx.draft.apply({ type: "Group", ids });
        } catch {
          // groupe refusé : les objets restent, seuls
        }
      }
      return ids;
    }
    case "shape": {
      if (!validMatrix(o.m) || !finite(o.x0, o.y0, o.x1, o.y1) || !positive(o.width)) {
        ctx.notes.skipped++;
        return [];
      }
      const s = uniform(o.m);
      const at = (x: number, y: number): [number, number] => (s === null ? [x, y] : applyMatrix(o.m, x, y));
      const [x0, y0] = at(o.x0, o.y0);
      const [x1, y1] = at(o.x1, o.y1);
      const style = { color: o.color, width: s === null ? o.width : o.width * s };
      const look = o.round === true && o.shape === "rect" ? { look: { roundness: "round" as const } } : {};
      const ids = placed(ctx, { type: "AddShape", page: ctx.page, shape: o.shape, x0, y0, x1, y1, style, fill: o.fill, ...look }, s === null ? o.m : null);
      if (o.gradient !== undefined && ids[0] !== undefined) applyGradient(ctx, ids[0], o.gradient);
      return ids;
    }
    case "stroke": {
      const p = o.points;
      if (!validMatrix(o.m) || p.length === 0 || p.length % 3 !== 0 || !p.every((v) => Number.isFinite(v)) || !positive(o.width)) {
        ctx.notes.skipped++;
        return [];
      }
      const world = new Float32Array(p.length);
      for (let i = 0; i < p.length; i += 3) {
        const [x, y] = applyMatrix(o.m, p[i]!, p[i + 1]!);
        world[i] = x;
        world[i + 1] = y;
        world[i + 2] = p[i + 2]!;
      }
      const style = { color: o.color, width: scaledWidth(o.width, o.m) };
      return placed(ctx, { type: "CommitStroke", page: ctx.page, points: world, style }, null);
    }
    case "text": {
      const content = o.spans.map((sp) => sp.text).join("");
      if (content === "") return [];
      if (!validMatrix(o.m) || !finite(o.x, o.y) || !positive(o.size) || !positive(o.boxWidth) || !positive(o.boxHeight)) {
        ctx.notes.skipped++;
        return [];
      }
      const s = uniform(o.m);
      const k = s ?? 1;
      const [x, y] = s === null ? [o.x, o.y] : applyMatrix(o.m, o.x, o.y);
      const spans: TextSpan[] = o.spans.map((sp) => (s === null || sp.attrs.size === undefined ? sp : { text: sp.text, attrs: { ...sp.attrs, size: sp.attrs.size * k } }));
      // OG91 (D25) : alignement, interligne et espaces de l'objet, posés s'ils sont définis ; aucun `look` sinon.
      const look = { ...(o.align !== undefined ? { textAlign: o.align } : {}), ...(o.lineHeight !== undefined ? { lineHeight: o.lineHeight } : {}), ...(o.spaceBefore !== undefined ? { spaceBefore: o.spaceBefore } : {}), ...(o.spaceAfter !== undefined ? { spaceAfter: o.spaceAfter } : {}) };
      const cmd: Command = { type: "SetText", page: ctx.page, id: null, x, y, content, color: o.color, size: o.size * k, boxWidth: o.boxWidth * k, boxHeight: o.boxHeight * k, spans, ...(Object.keys(look).length > 0 ? { look } : {}) };
      return placed(ctx, cmd, s === null ? o.m : null);
    }
    case "polygon": {
      const ids = placePolygon(ctx, o);
      if (o.gradient !== undefined && ids[0] !== undefined) applyGradient(ctx, ids[0], o.gradient);
      return ids;
    }
    case "image":
      return placeImage(ctx, o);
  }
}

/** D7 : document jetable, commandes existantes, puis copie sans historique ; avertissements D8b et images absentes. */
export async function buildBoardDocument(
  core: CoreFactory,
  pages: readonly BoardListPage[],
  media: ReadonlyMap<string, Blob>,
  deps: BoardBuildDeps,
): Promise<{ doc: CoreDocument; assets: AssetStore; warnings: string[] }> {
  const assets = deps.makeAssets();
  const scratch = deps.makeAssets();
  const draft = core.blank();
  const warnings: string[] = [];
  try {
    let page = draft.pageIds()[0];
    if (page === undefined) throw new Error("document vierge sans page");
    for (const [i, p] of pages.entries()) {
      const mode = p.portrait === true ? "portrait" : p.fourThree === true ? "four-three" : null;
      if (i > 0) {
        const prev: string = page;
        draft.apply({ type: "AddPage", after: prev, ...(mode !== null ? { mode } : {}) });
        const ids = draft.pageIds();
        page = ids[ids.indexOf(prev) + 1] ?? prev;
      } else if (mode !== null) {
        // D12, OH72 : la première page existe déjà (`blank`) ; les suivantes naissent à leur format par `AddPage.mode`.
        draft.apply({ type: "SetPageMode", page, mode });
      }
      const notes: PageNotes = { skipped: 0, missing: 0 };
      const ctx: Ctx = { draft, page, media, assets, scratch, decode: deps.decode, notes };
      if (p.background !== null) run(ctx, { type: "Fill", page, target: { kind: "background" }, color: p.background });
      if (p.backdrop !== undefined) await placeBackdrop(ctx, p.backdrop);
      // OG70 (G11) : grille d'un `.flipchart` ; refusée par le cœur : comptée comme objet illisible (D8b).
      if (p.grid !== undefined) run(ctx, { type: "SetGrid", page, grid: p.grid });
      // OH13 (DA-4) : rideau et projecteur lus, posés sur le brouillon (la copie finale n'a pas d'historique) ; refusés
      // par le cœur : comptés comme objet illisible (D8b).
      if (p.curtain !== undefined) run(ctx, { type: "SetCurtain", page, curtain: p.curtain });
      if (p.spotlight !== undefined) run(ctx, { type: "SetSpotlight", page, spotlight: p.spotlight });
      for (const o of p.objects) await place(ctx, o);
      if (notes.skipped > 0) warnings.push(skippedMessage(i + 1, notes.skipped));
      if (notes.missing > 0) warnings.push(missingImagesMessage(i + 1, notes.missing));
      await deps.yieldPage?.();
    }
    const [manifest, ybin] = draft.saveParts(deps.now, deps.appVersion);
    return { doc: core.loadParts(manifest, ybin), assets, warnings };
  } finally {
    draft.free();
  }
}

/** D18 : ce que la copie n'écrit pas, compté par sorte ; ordre des avertissements = ordre de cette table. */
const EXPORT_LABELS: ReadonlyArray<readonly [string, string, string]> = [
  ["table", "tableau non exporté", "tableaux non exportés"],
  ["media", "vidéo ou son non exporté", "vidéos ou sons non exportés"],
  ["model3d", "modèle 3D non exporté", "modèles 3D non exportés"],
  ["fill", "zone remplie au pot non exportée", "zones remplies au pot non exportées"],
  ["unknown", "élément inconnu non exporté", "éléments inconnus non exportés"],
  ["backdrop", "fond PDF non exporté", "fonds PDF non exportés"],
  ["backdropImage", "fond image non exporté", "fonds image non exportés"],
  ["params", "réglage d'image non exporté (image d'origine écrite)", "réglages d'image non exportés (images d'origine écrites)"],
  ["gradient", "dégradé exporté en couleur unie", "dégradés exportés en couleur unie"],
  ["arrow", "flèche écrite en ligne (.ubz)", "flèches écrites en lignes (.ubz)"],
  ["bent", "flèche à plusieurs points écrite sans pointe", "flèches à plusieurs points écrites sans pointe"],
  ["closedFill", "losange ou forme libre rempli exporté sans fond", "losanges ou formes libres remplis exportés sans fond"],
  ["outside", "élément hors du cadre de la page (à gauche, en haut ou à droite)", "éléments hors du cadre de la page (à gauche, en haut ou à droite)"],
];
const EXT_OF_MIME: Readonly<Record<string, string>> = { "image/png": "png", "image/jpeg": "jpg", "image/gif": "gif", "image/webp": "webp", "image/bmp": "bmp", "image/svg+xml": "svg" };
const PARAM_KEYS = ["crop", "flipX", "flipY", "quarterTurns", "brightness", "contrast", "transparent", "effects"] as const;

function objectOf(
  doc: CoreDocument,
  el: ElementView,
  assets: Pick<AssetStore, "get">,
  files: Map<string, Blob>,
  add: (key: string) => void,
  format: BoardFormat,
): BoardObject | null {
  const m = el.transform;
  switch (el.kind) {
    case "stroke": {
      const pts = doc.points(el.id);
      if (pts === null) {
        add("unknown");
        return null;
      }
      return { kind: "stroke", m, color: el.style.color, width: el.style.width, points: Array.from(pts) };
    }
    case "shape": {
      // D25 : le flux écrit la couleur `fill` ; le dégradé n'est pas exporté.
      if (el.shape.gradient !== undefined) add("gradient");
      const g = lineGeomOf(el.shape, el.look);
      const flatStroke = (pts: ReadonlyArray<readonly [number, number]>): BoardObject => {
        // C4a : la polyligne n'a pas de fond ; un intérieur rempli est perdu, et l'avis le dit.
        if (el.shape.fill !== null) add("closedFill");
        return { kind: "stroke", m, color: el.style.color, width: el.style.width, points: pts.flatMap(([x, y]) => [x, y, 0.5]) };
      };
      // OG12 lot 2a : le losange et la ligne fermée s'écrivent en polyligne fermée (dernier point = premier).
      if (el.shape.shape === "diamond") {
        const { w, h } = el.shape;
        return flatStroke([[w / 2, 0], [w, h / 2], [w / 2, h], [0, h / 2], [w / 2, 0]]);
      }
      if (g.closed === true) {
        const ring = linePath(el.shape.w, el.shape.h, g.inner);
        return flatStroke([...ring, ring[0]!]);
      }
      // Une courbe à deux points est droite : seuls les points intérieurs font une polyligne.
      if (isSegment(el.shape.shape) && g.inner.length > 0) {
        const flat = flattenPath(linePath(el.shape.w, el.shape.h, g.inner), g.curve);
        if (el.shape.shape === "arrow") add("bent");
        return { kind: "stroke", m, color: el.style.color, width: el.style.width, points: flat.flatMap(([x, y]) => [x, y, 0.5]) };
      }
      if (format === "ubz" && el.shape.shape === "arrow") add("arrow");
      return { kind: "shape", shape: el.shape.shape, m, x0: 0, y0: 0, x1: el.shape.w, y1: el.shape.h, color: el.style.color, width: el.style.width, fill: el.shape.fill };
    }
    case "text":
      return { kind: "text", m, x: 0, y: 0, boxWidth: el.text.boxWidth, boxHeight: el.text.boxHeight, size: el.text.size, color: el.style.color, spans: el.text.spans };
    case "image": {
      const blob = assets.get(el.image.asset);
      if (blob === undefined) {
        add("unknown");
        return null;
      }
      const mime = blob.type !== "" ? blob.type : (doc.asset(el.image.asset)?.mime ?? "");
      const path = `images/${el.image.asset}.${EXT_OF_MIME[mime] ?? "bin"}`;
      files.set(path, blob);
      if (PARAM_KEYS.some((k) => el.image[k] !== undefined)) add("params");
      return { kind: "image", m, x: 0, y: 0, w: el.image.w, h: el.image.h, path };
    }
    case "table":
    case "media":
    case "model3d":
    case "fill":
    case "unknown":
      add(el.kind);
      return null;
  }
}

/** D18, « hors du cadre » : un point qui fixe l'objet écrit, placé par `m`, a x < 0, y < 0 ou x > `PAGE_WIDTH`. Ce sont
 *  les coordonnées du fichier qui comptent, pas le contour : `bounds` ajoute la demi-épaisseur du trait, et un trait
 *  posé en x = 0 en sortirait. */
function outsideFrame(o: BoardObject): boolean {
  const box = (m: Matrix, x0: number, y0: number, x1: number, y1: number): Array<readonly [number, number]> => [
    applyMatrix(m, x0, y0),
    applyMatrix(m, x1, y0),
    applyMatrix(m, x0, y1),
    applyMatrix(m, x1, y1),
  ];
  let pts: Array<readonly [number, number]>;
  switch (o.kind) {
    case "group":
      return o.children.some(outsideFrame);
    case "shape":
      pts = o.shape === "line" || o.shape === "arrow" ? [applyMatrix(o.m, o.x0, o.y0), applyMatrix(o.m, o.x1, o.y1)] : box(o.m, o.x0, o.y0, o.x1, o.y1);
      break;
    case "stroke":
    case "polygon": {
      const step = o.kind === "stroke" ? 3 : 2;
      pts = [];
      for (let i = 0; i + 1 < o.points.length; i += step) pts.push(applyMatrix(o.m, o.points[i]!, o.points[i + 1]!));
      break;
    }
    case "text":
      pts = box(o.m, o.x, o.y, o.x + o.boxWidth, o.y + o.boxHeight);
      break;
    case "image":
      pts = box(o.m, o.x, o.y, o.x + o.w, o.y + o.h);
      break;
    case "table":
      pts = box(o.m, 0, 0, o.cols.reduce((a, b) => a + b, 0), o.rows.reduce((a, b) => a + b, 0));
      break;
  }
  return pts.some(([x, y]) => x < 0 || y < 0 || x > PAGE_WIDTH);
}

/** D18 : onglet → flux BoardList, images `images/<empreinte>.<ext>` (triées) et avertissements ; groupes rebâtis depuis
 *  `element.group` (extérieur d'abord). */
export async function boardListOf(doc: CoreDocument, assets: Pick<AssetStore, "get">, format: BoardFormat): Promise<{ list: BoardListData; files: ZipFile[]; warnings: string[] }> {
  const counts = new Map<string, number>();
  const add = (key: string): void => {
    counts.set(key, (counts.get(key) ?? 0) + 1);
  };
  const files = new Map<string, Blob>();
  const pages: BoardListPage[] = [];
  for (const pid of doc.pageIds()) {
    const view = doc.page(pid);
    if (view?.backdrop) add(view.backdrop.kind === "image" ? "backdropImage" : "backdrop");
    const root: BoardObject[] = [];
    const levels: BoardObject[][] = [root];
    const open: string[] = [];
    const close = (): void => {
      const children = levels.pop()!;
      open.pop();
      levels.at(-1)!.push({ kind: "group", children });
    };
    for (const id of doc.elementIds(pid)) {
      const el = doc.element(id);
      if (el === null) {
        add("unknown");
        continue;
      }
      const o = objectOf(doc, el, assets, files, add, format);
      if (o === null) continue;
      const path = el.group ?? [];
      let k = 0;
      while (k < open.length && k < path.length && open[k] === path[k]) k++;
      while (open.length > k) close();
      for (const g of path.slice(k)) {
        open.push(g);
        levels.push([]);
      }
      levels.at(-1)!.push(o);
      // OG33 (choix 8) : le texte d'une forme s'écrit en boîte de texte ; C5 : posée sans l'échelle de la forme
      // (`labelPlacement`, même calcul qu'à l'écran et dans la zone d'édition).
      if (el.kind === "shape" && el.shape.label !== undefined) {
        const place = labelPlacement(el.shape, el.transform);
        if (place !== null) {
          const box = place.box;
          // Même mise en page qu'à l'écran (`layoutRich` dans `box.w`) ; sans canevas, mesure de repli (0,6 × taille par caractère).
          const spans = plainSpans(el.shape.label);
          // D30 : taille réduite d'une note calculée avec la mesure de repli ; celle des autres formats peut différer de l'écran.
          const measure = measureOrFallback(null);
          const size = labelSizeOf(el, el.shape.label, box, measure);
          const boxHeight = richBoxHeight(layoutRich(spans, { size }, box.w, measure));
          levels.at(-1)!.push({ kind: "text", m: labelMatrix(place, boxHeight), x: 0, y: 0, boxWidth: box.w, boxHeight, size, color: el.style.color, spans });
        }
      }
      if (outsideFrame(o)) add("outside");
    }
    while (open.length > 0) close();
    const bg = view?.background ?? DEFAULT_BACKGROUND;
    pages.push({ background: bg.toLowerCase() === DEFAULT_BACKGROUND ? null : bg, objects: root });
  }
  const zipFiles: ZipFile[] = [];
  for (const path of [...files.keys()].sort()) zipFiles.push({ path, bytes: new Uint8Array(await files.get(path)!.arrayBuffer()) });
  const warnings = EXPORT_LABELS.filter(([key]) => counts.has(key)).map(([key, one, many]) => {
    const n = counts.get(key)!;
    return `${n} ${n > 1 ? many : one}`;
  });
  return { list: encodeBoardList(pages), files: zipFiles, warnings };
}
