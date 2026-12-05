/**
 * OH16 (DA-1, D21) : « Redresser les formes ». Reconnaissance pure (sans DOM ni cœur) d'un trait du Stylo : rond, ellipse,
 * carré, rectangle, triangle, flèche ; tout cas douteux rend null (« mieux vaut ne pas redresser »). Géométrie à nous :
 * rééchantillonnage, coins par ShortStraw (Wolin, Eoff et Hammond, 2008), côtés droits, angles (`vertexAngles`), ellipse
 * aux axes de la boîte, flèche = hampe + deux barbes. Ordre : polygone d'abord, ellipse seulement si aucun polygone
 * propre n'a été trouvé, flèche pour un trait ouvert. `straightenCommands` : remplacement en une étape (DA-4).
 */
import type { Command, StrokeStyle } from "../core/api";
import { opacityLook, type Look } from "../core/look";
import type { Pt } from "../core/shapes";
import { vertexAngles } from "./tools/angles";
import { closedRingCommands } from "./tools/compose";

/** Rend le calcul indépendant de la vitesse et de la densité des points. */
export const RESAMPLE_POINTS = 64;
/** Fermé : plus court écart entre le premier et le dernier quart du trait ≤ 20 % de la diagonale de la boîte (un rond
 *  tracé vite ne se ferme jamais tout à fait, T04, ou dépasse, T02 ; un C reste ouvert, T20). */
export const CLOSED_GAP = 0.2;
/** ShortStraw : fenêtre de ± 3 points ; coin aux minima sous 0,95 × la médiane des pailles. */
export const STRAW_WINDOW = 3;
export const STRAW_CORNER = 0.95;
/** Deux coins à moins de 4 % de la longueur du trait : fusionnés (sous la plus petite barbe permise, 5 % du trait). */
export const CORNER_MERGE = 0.04;
/** Côté droit : corde / longueur d'arc ≥ 0,95 (refuse les côtés bombés, cœur T26 ; un quart de cercle fait 0,90). */
export const STRAIGHT_SIDE = 0.95;
/** Rectangle : chaque angle à 90° ± 12° et côtés opposés parallèles à ± 12° (refuse T28, T29) ; inclinaison ≤ 15° (T24, T27). */
export const RIGHT_ANGLE_TOL = 12;
export const MAX_TILT = 15;
/** Ellipse : écart radial moyen ≤ 0,07 et maximal ≤ 0,20 (rayon normalisé aux demi-axes ; un carré fait ≈ 0,15 de moyenne :
 *  ces seuils le refusent, un rond tremblé à 4 % de bruit, T02, passe). */
export const ELLIPSE_MEAN = 0.07;
export const ELLIPSE_MAX = 0.2;
/** Rond ou carré : rapport des côtés ≥ 0,88. */
export const ROUND_RATIO = 0.88;
/** Flèche : hampe ≥ 50 % du trait ; barbes de 10 à 40 % de la hampe, à 15°-60° du retour de la hampe, de part et d'autre. */
export const SHAFT_MIN = 0.5;
export const BARB_MIN = 0.1;
export const BARB_MAX = 0.4;
export const BARB_ANGLE_MIN = 15;
export const BARB_ANGLE_MAX = 60;
/** Au relâché : plus grand côté ≥ 80 px d'écran, plus petit ≥ 24 px ; hampe ≥ 80 px (une lettre écrite ne se redresse pas). */
export const AUTO_MIN_PX = 80;
export const AUTO_MIN_SIDE_PX = 24;

export interface Box { readonly x0: number; readonly y0: number; readonly x1: number; readonly y1: number }
/** Forme reconnue, en unités de page ; ellipse et rectangle aux axes. */
export type Straightened =
  | { readonly kind: "ellipse"; readonly box: Box }
  | { readonly kind: "rect"; readonly box: Box }
  | { readonly kind: "triangle"; readonly ring: readonly [Pt, Pt, Pt] }
  | { readonly kind: "arrow"; readonly from: Pt; readonly to: Pt };

/** `minPx` : taille minimale en px d'écran (0 : aucune, « Convertir en forme ») ; `zoom` : px d'écran par unité de page. */
export interface RecognizeOpts { readonly minPx: number; readonly zoom: number }

const dist = (a: Pt, b: Pt): number => Math.hypot(a[0] - b[0], a[1] - b[1]);

function pathLength(pts: readonly Pt[]): number {
  let len = 0;
  for (let i = 1; i < pts.length; i++) len += dist(pts[i - 1]!, pts[i]!);
  return len;
}

/** `n` points équidistants le long de la ligne brisée (le premier et le dernier compris). */
function resample(pts: readonly Pt[], n: number): Pt[] {
  const total = pathLength(pts);
  if (!(total > 0)) return [];
  const step = total / (n - 1);
  const out: Pt[] = [pts[0]!];
  let acc = 0;
  let prev = pts[0]!;
  for (let i = 1; i < pts.length && out.length < n; i++) {
    let cur = pts[i]!;
    let d = dist(prev, cur);
    while (acc + d >= step && out.length < n) {
      const t = (step - acc) / d;
      const q: Pt = [prev[0] + (cur[0] - prev[0]) * t, prev[1] + (cur[1] - prev[1]) * t];
      out.push(q);
      prev = q;
      d = dist(prev, cur);
      acc = 0;
    }
    acc += d;
    prev = cur;
  }
  while (out.length < n) out.push(pts[pts.length - 1]!);
  return out;
}

function boxOf(pts: readonly Pt[]): Box {
  let [x0, y0, x1, y1] = [Infinity, Infinity, -Infinity, -Infinity];
  for (const [x, y] of pts) {
    x0 = Math.min(x0, x);
    y0 = Math.min(y0, y);
    x1 = Math.max(x1, x);
    y1 = Math.max(y1, y);
  }
  return { x0, y0, x1, y1 };
}

const median = (v: readonly number[]): number => {
  const s = [...v].sort((a, b) => a - b);
  const m = s.length >> 1;
  return s.length % 2 === 1 ? s[m]! : (s[m - 1]! + s[m]!) / 2;
};

/** Corde / longueur du chemin de `pts[i]` à `pts[j]` (cyclique si `j < i`). */
function straightness(pts: readonly Pt[], i: number, j: number): number {
  const n = pts.length;
  let arcLen = 0;
  for (let k = i; k !== j; k = (k + 1) % n) arcLen += dist(pts[k]!, pts[(k + 1) % n]!);
  return arcLen > 0 ? dist(pts[i]!, pts[j]!) / arcLen : 1;
}

/** Coins ShortStraw : minima des pailles sous `STRAW_CORNER` × médiane, par plage contiguë ; `cyclic` : anneau fermé. */
function strawCorners(pts: readonly Pt[], cyclic: boolean): number[] {
  const n = pts.length;
  const w = STRAW_WINDOW;
  const straw = new Array<number>(n).fill(Infinity);
  for (let i = 0; i < n; i++) {
    if (cyclic) straw[i] = dist(pts[(i - w + n) % n]!, pts[(i + w) % n]!);
    else if (i >= w && i < n - w) straw[i] = dist(pts[i - w]!, pts[i + w]!);
  }
  const limit = STRAW_CORNER * median(straw.filter(Number.isFinite));
  const below = straw.map((s) => s < limit);
  const corners: number[] = [];
  // Plages contiguës sous le seuil ; un anneau commence après une valeur au-dessus (aucune plage coupée en deux).
  const start = cyclic ? below.findIndex((b) => !b) : 0;
  if (start < 0) return [];
  let best = -1;
  for (let k = 0; k <= n; k++) {
    const i = (start + k) % n;
    if (k < n && below[i]) {
      if (best < 0 || straw[i]! < straw[best]!) best = i;
    } else if (best >= 0) {
      corners.push(best);
      best = -1;
    }
  }
  corners.sort((a, b) => a - b);
  return corners;
}

/** Retire les coins d'un côté droit (corde / chemin entre les voisins ≥ `STRAIGHT_SIDE`), puis fusionne les coins à
 *  moins de `CORNER_MERGE` du trait (garde la paille la plus courte : le plus aigu). */
function cleanCorners(pts: readonly Pt[], corners: number[], cyclic: boolean, length: number): number[] {
  let out = [...corners];
  let changed = true;
  while (changed && out.length > (cyclic ? 3 : 2)) {
    changed = false;
    for (let k = cyclic ? 0 : 1; k < (cyclic ? out.length : out.length - 1); k++) {
      const prev = out[(k - 1 + out.length) % out.length]!;
      const next = out[(k + 1) % out.length]!;
      if (straightness(pts, prev, next) >= STRAIGHT_SIDE) {
        out.splice(k, 1);
        changed = true;
        break;
      }
    }
  }
  const step = length / (pts.length - (cyclic ? 0 : 1));
  const gap = Math.max(1, Math.round((CORNER_MERGE * length) / step));
  const merged: number[] = [];
  for (const c of out) {
    const last = merged[merged.length - 1];
    if (last !== undefined && c - last <= gap) continue;
    merged.push(c);
  }
  if (cyclic && merged.length > 1 && merged[0]! + pts.length - merged[merged.length - 1]! <= gap) merged.pop();
  return merged;
}

/** Plus court écart entre un point du premier quart du trait et un point du dernier quart : un rond qui dépasse sa
 *  fermeture (T02) ou qui ne la rejoint pas (T04) se referme là. */
function closure(open: readonly Pt[]): { readonly i: number; readonly j: number; readonly gap: number } {
  const n = open.length;
  const q = Math.floor(n / 4);
  let best = { i: 0, j: n - 1, gap: Infinity };
  for (let i = 0; i < q; i++) {
    for (let j = n - q; j < n; j++) {
      const gap = dist(open[i]!, open[j]!);
      if (gap < best.gap) best = { i, j, gap };
    }
  }
  return best;
}

/** Anneau d'un trait fermé : de `i` à `j` (dépassement coupé), refermé, rééchantillonné. */
function ringOf(open: readonly Pt[], i: number, j: number): Pt[] {
  const loop = open.slice(i, j + 1);
  loop.push(loop[0]!);
  const ring = resample(loop, RESAMPLE_POINTS + 1);
  ring.pop();
  return ring;
}

/** Inclinaison moyenne (degrés, ]-45, 45]) des côtés par rapport aux axes : moyenne des angles quadruplés (un côté à
 *  +44° et un à -44°, presque d'équerre, ne se compensent pas). */
function meanTilt(v: readonly Pt[]): number {
  let [sx, sy] = [0, 0];
  for (let k = 0; k < v.length; k++) {
    const [a, b] = [v[k]!, v[(k + 1) % v.length]!];
    const t = 4 * Math.atan2(b[1] - a[1], b[0] - a[0]);
    sx += Math.cos(t);
    sy += Math.sin(t);
  }
  return (Math.atan2(sy, sx) * 180) / Math.PI / 4;
}

const angleBetween = (u: Pt, v: Pt): number => {
  const c = (u[0] * v[0] + u[1] * v[1]) / (Math.hypot(u[0], u[1]) * Math.hypot(v[0], v[1]));
  return (Math.acos(Math.max(-1, Math.min(1, c))) * 180) / Math.PI;
};

/** Écart (degrés) en deçà duquel un côté de triangle presque horizontal ou vertical est ramené à 0° ou 90°. */
export const AXIS_SNAP = 4;

/** Un côté à ≤ `AXIS_SNAP` d'un axe devient exactement horizontal (ordonnées moyennées) ou vertical (abscisses moyennées).
 *  Deux côtés tombant sur le même axe : triangle plat ou étrange, rien n'est touché. */
function snapToAxes(v: readonly [Pt, Pt, Pt]): [Pt, Pt, Pt] {
  const out: [number, number][] = v.map((p) => [p[0], p[1]]);
  const hor: number[] = [];
  const ver: number[] = [];
  for (let k = 0; k < 3; k++) {
    const [a, b] = [v[k]!, v[(k + 1) % 3]!];
    const tilt = (Math.atan2(Math.abs(b[1] - a[1]), Math.abs(b[0] - a[0])) * 180) / Math.PI; // 0 : horizontal, 90 : vertical
    if (tilt <= AXIS_SNAP) hor.push(k);
    else if (90 - tilt <= AXIS_SNAP) ver.push(k);
  }
  if (hor.length === 1) {
    const [i, j] = [hor[0]!, (hor[0]! + 1) % 3];
    const y = (out[i]![1] + out[j]![1]) / 2;
    out[i]![1] = y;
    out[j]![1] = y;
  }
  if (ver.length === 1) {
    const [i, j] = [ver[0]!, (ver[0]! + 1) % 3];
    const x = (out[i]![0] + out[j]![0]) / 2;
    out[i]![0] = x;
    out[j]![0] = x;
  }
  return [out[0]!, out[1]!, out[2]!];
}

type PolygonVerdict = { readonly shape: Straightened } | { readonly clean: boolean };

/** Polygone de l'anneau : triangle, ou rectangle presque aux axes ; `clean` : un polygone à côtés droits a été vu mais
 *  refusé (losange, pentagone, étoile, rectangle penché…) : il reste un trait, l'ellipse n'est pas essayée. */
function polygonOf(ring: readonly Pt[]): PolygonVerdict {
  const length = pathLength([...ring, ring[0]!]);
  const corners = cleanCorners(ring, strawCorners(ring, true), true, length);
  if (corners.length < 3) return { clean: false };
  for (let k = 0; k < corners.length; k++) {
    if (straightness(ring, corners[k]!, corners[(k + 1) % corners.length]!) < STRAIGHT_SIDE) return { clean: false };
  }
  const v = corners.map((i) => ring[i]!);
  if (v.length === 3) return { shape: { kind: "triangle", ring: snapToAxes([v[0]!, v[1]!, v[2]!]) } };
  if (v.length !== 4) return { clean: true };
  const angles = vertexAngles(v);
  if (angles.length !== 4 || angles.some((a) => Math.abs(a.deg - 90) > RIGHT_ANGLE_TOL)) return { clean: true };
  const side = (k: number): Pt => [v[(k + 1) % 4]![0] - v[k]![0], v[(k + 1) % 4]![1] - v[k]![1]];
  for (const k of [0, 1]) {
    const a = angleBetween(side(k), side(k + 2));
    if (Math.abs(180 - a) > RIGHT_ANGLE_TOL) return { clean: true };
  }
  const mean = meanTilt(v);
  if (Math.abs(mean) > MAX_TILT) return { clean: true };
  // Remis aux axes : anneau tourné de -inclinaison autour de son centre, boîte, puis centre retourné (taille gardée).
  const a = (-mean * Math.PI) / 180;
  const [cos, sin] = [Math.cos(a), Math.sin(a)];
  const c = ring.reduce<[number, number]>((s, p) => [s[0] + p[0] / ring.length, s[1] + p[1] / ring.length], [0, 0]);
  const turned = ring.map(([x, y]): Pt => [c[0] + (x - c[0]) * cos - (y - c[1]) * sin, c[1] + (x - c[0]) * sin + (y - c[1]) * cos]);
  const b = boxOf(turned);
  const [mx, my] = [(b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2];
  const [cx, cy] = [c[0] + (mx - c[0]) * cos + (my - c[1]) * sin, c[1] - (mx - c[0]) * sin + (my - c[1]) * cos];
  return { shape: { kind: "rect", box: squared(cx, cy, b.x1 - b.x0, b.y1 - b.y0) } };
}

/** Boîte centrée en (cx, cy) ; côtés de rapport ≥ `ROUND_RATIO` : carré (moyenne des côtés). */
function squared(cx: number, cy: number, w: number, h: number): Box {
  const even = Math.min(w, h) / Math.max(w, h) >= ROUND_RATIO;
  const [hw, hh] = even ? [(w + h) / 4, (w + h) / 4] : [w / 2, h / 2];
  return { x0: cx - hw, y0: cy - hh, x1: cx + hw, y1: cy + hh };
}

/** Ellipse aux axes de la boîte de l'anneau, si l'écart radial normalisé tient sous les seuils. */
function ellipseOf(ring: readonly Pt[]): Straightened | null {
  const b = boxOf(ring);
  const [cx, cy, rx, ry] = [(b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2, (b.x1 - b.x0) / 2, (b.y1 - b.y0) / 2];
  if (!(rx > 0 && ry > 0)) return null;
  let sum = 0;
  let max = 0;
  for (const [x, y] of ring) {
    const e = Math.abs(Math.hypot((x - cx) / rx, (y - cy) / ry) - 1);
    sum += e;
    max = Math.max(max, e);
  }
  if (sum / ring.length > ELLIPSE_MEAN || max > ELLIPSE_MAX) return null;
  return { kind: "ellipse", box: squared(cx, cy, 2 * rx, 2 * ry) };
}

/** Flèche dont la hampe est le premier segment de `pts` (de la queue à la pointe) ; null sinon. */
function arrowFrom(pts: readonly Pt[], length: number): Straightened | null {
  const corners = cleanCorners(pts, [0, ...strawCorners(pts, false), pts.length - 1], false, length);
  if (corners.length < 3) return null;
  const tip = corners[1]!;
  const from = pts[0]!;
  const to = pts[tip]!;
  const shaft = dist(from, to);
  if (shaft < SHAFT_MIN * length || straightness(pts, 0, tip) < STRAIGHT_SIDE) return null;
  const back: Pt = [from[0] - to[0], from[1] - to[1]];
  let left = false;
  let right = false;
  for (const i of corners.slice(2)) {
    const p = pts[i]!;
    const d = dist(p, to);
    if (d < BARB_MIN * shaft || d > BARB_MAX * shaft) continue;
    const u: Pt = [p[0] - to[0], p[1] - to[1]];
    const a = angleBetween(back, u);
    if (a < BARB_ANGLE_MIN || a > BARB_ANGLE_MAX) continue;
    if (back[0] * u[1] - back[1] * u[0] > 0) left = true;
    else right = true;
  }
  // Tout le reste du trait reste près de la pointe : rien d'autre n'est dessiné après la tête.
  for (let i = tip; i < pts.length; i++) if (dist(pts[i]!, to) > BARB_MAX * shaft * 1.15) return null;
  return left && right ? { kind: "arrow", from, to } : null;
}

/** Triplets x, y, pression (unités de page) → forme reconnue, ou null : le trait reste un trait. */
export function recognizeStroke(points: readonly number[], opts: RecognizeOpts): Straightened | null {
  const raw: Pt[] = [];
  for (let i = 0; i + 1 < points.length; i += 3) {
    const p: Pt = [points[i]!, points[i + 1]!];
    if (!Number.isFinite(p[0]) || !Number.isFinite(p[1])) return null;
    if (raw.length === 0 || dist(raw[raw.length - 1]!, p) > 0) raw.push(p);
  }
  if (raw.length < 5) return null;
  const box = boxOf(raw);
  const [w, h] = [box.x1 - box.x0, box.y1 - box.y0];
  const diag = Math.hypot(w, h);
  if (!(diag > 0)) return null;
  const open = resample(raw, RESAMPLE_POINTS);
  const length = pathLength(open);
  const close = closure(open);
  const closed = close.gap <= CLOSED_GAP * diag;
  const small = (big: number, little: number): boolean => opts.minPx > 0 && (big * opts.zoom < opts.minPx || little * opts.zoom < AUTO_MIN_SIDE_PX);
  if (closed) {
    if (small(Math.max(w, h), Math.min(w, h))) return null;
    const ring = ringOf(open, close.i, close.j);
    const poly = polygonOf(ring);
    if ("shape" in poly) return poly.shape;
    return poly.clean ? null : ellipseOf(ring);
  }
  const arrow = arrowFrom(open, length) ?? arrowFrom([...open].reverse(), length);
  if (arrow === null || arrow.kind !== "arrow") return null;
  if (opts.minPx > 0 && dist(arrow.from, arrow.to) * opts.zoom < opts.minPx) return null;
  return arrow;
}

/** Une commande, ou une commande des ids que la commande d'avant vient de créer (`Engine.runAll`). */
export type RunItem = Command | ((created: readonly string[]) => Command);

/** Trait à remplacer : id, page, style et aspect du trait, rang dans la pile lu avant toute commande. */
export interface StrokeToReplace {
  readonly id: string;
  readonly page: string;
  readonly style: StrokeStyle;
  readonly look?: Look;
  readonly rank: number;
}

/** DA-4 : [AddShape…, Delete du trait, Restack de la forme au rang du trait] (ajout d'abord : un refus du cœur n'écrit
 *  rien, `engine.ts` replaceElement ; `Delete` ne rend aucun id, la fonction de `Restack` lit donc l'id de la forme) ; style : couleur, épaisseur et opacité du
 *  trait, plein, sans fond, angles droits ; flèche à pointe de fin (le défaut, jamais écrit) ; triangle = ligne fermée. */
export function straightenCommands(stroke: StrokeToReplace, s: Straightened): RunItem[] {
  const look = opacityLook(stroke.look?.opacity ?? 100);
  const withLook = look ? { look } : {};
  const restack = (c: readonly string[]): Command => ({ type: "Restack", ids: [c[0] ?? ""], to: stroke.rank });
  const del: Command = { type: "Delete", ids: [stroke.id] };
  // « Glisser une copie » suit le trait sur la forme posée : `AddShape` ne le porte pas, un `SetStyle` sur la forme
  // créée suit l'ajout (le cœur l'admet sur une forme, style.rs drag_copy) ; Restack lit toujours l'id de la forme.
  const drag = (items: readonly RunItem[]): RunItem[] => {
    if (stroke.look?.dragCopy !== true) return [...items];
    const [first, ...rest] = items;
    return [first!, (created) => ({ type: "SetStyle", ids: [created[0] ?? ""], patch: { dragCopy: true } }), ...rest];
  };
  if (s.kind === "triangle") return drag([...closedRingCommands(stroke.page, s.ring, stroke.style, null, look), del, restack]);
  const [x0, y0, x1, y1] = s.kind === "arrow" ? [s.from[0], s.from[1], s.to[0], s.to[1]] : [s.box.x0, s.box.y0, s.box.x1, s.box.y1];
  const add: Command = { type: "AddShape", page: stroke.page, shape: s.kind, x0, y0, x1, y1, style: stroke.style, fill: null, ...withLook };
  return drag([add, del, restack]);
}
