/**
 * OH68 (D17, DA3) : dégradé écrit en bandes pleines sous un même détourage (LibreOffice : ~128 bandes) → un seul dégradé.
 * Module pur, patron `findPdfTables` : rend ce qu'il reconnaît et les chemins qu'il consomme.
 * Le modèle (linéaire : bandes qui avancent ; radial : contours emboîtés) n'est qu'une proposition : il n'est retenu que si
 * l'échantillonnage du détourage (grille 32 × 32, vérité = dernière bande qui couvre le point) le confirme. Une bande ne
 * compte que dans le détourage (les bandes de LibreOffice le débordent). Échec : rien consommé.
 */
import type { Gradient, GradientStop, Matrix } from "../core/api";
import { colorAt, encodeGradient, reduceStops, validGradient } from "../core/gradient";
import { invertMatrix } from "../core/shapes";
import { insidePoly } from "../instruments/model";
import { rgbOf } from "./board-list";
import type { PdfClip, PdfPageObjects, PdfPath, PdfSubpath } from "./pdf-objects";

export const STEP_MIN = 8, STEP_GRID = 32, STEP_MEAN = 6, STEP_MAX = 24, STEP_JUMP = 32;
export interface SteppedGradient { readonly order: number; readonly op: number; readonly clip: number; readonly gradient: Gradient; readonly paths: readonly number[] }
export interface SteppedGradients { readonly gradients: readonly SteppedGradient[]; readonly consumed: ReadonlySet<number> }
export const NO_STEPPED_GRADIENTS: SteppedGradients = { gradients: [], consumed: new Set() };

type Pt = [number, number];
type Box = readonly [number, number, number, number];
const ID: Matrix = [1, 0, 0, 1, 0, 0];

/** Sommets d'un sous-chemin : rectangle → 4 coins, ellipse → 24 points de son bord, sinon ses sommets. */
export function ringOf(sub: PdfSubpath): Pt[] {
  const P = sub.points;
  if (sub.kind === "rect") return [[P[0]!, P[1]!], [P[2]!, P[1]!], [P[2]!, P[3]!], [P[0]!, P[3]!]];
  if (sub.kind === "ellipse") {
    const cx = (P[0]! + P[2]!) / 2, cy = (P[1]! + P[3]!) / 2, rx = (P[2]! - P[0]!) / 2, ry = (P[3]! - P[1]!) / 2;
    return Array.from({ length: 24 }, (_, k) => [cx + rx * Math.cos((k * Math.PI) / 12), cy + ry * Math.sin((k * Math.PI) / 12)] as Pt);
  }
  const ring: Pt[] = [];
  for (let k = 0; k + 1 < P.length; k += 2) ring.push([P[k]!, P[k + 1]!]);
  return ring;
}

const gap = (c: string, d: string): number => {
  const x = rgbOf(c), y = rgbOf(d);
  return Math.max(Math.abs(x[0] - y[0]), Math.abs(x[1] - y[1]), Math.abs(x[2] - y[2]));
};
const eligible = (q: PdfPath): boolean =>
  q.fill !== null && q.stroke === null && q.gradient === undefined && q.pattern !== true && q.fillAlpha === 1 && q.subpaths.length > 0 && (q.clip?.length ?? 0) > 0;

/** Suites de chemins consécutifs pleins sans trait, même détourage, voisins à moins de `STEP_JUMP`, pas tous égaux. */
function runs(paths: readonly PdfPath[]): number[][] {
  const out: number[][] = [];
  let run: number[] = [];
  let key = "";
  const flush = (): void => {
    if (run.length >= STEP_MIN && run.some((i) => paths[i]!.fill !== paths[run[0]!]!.fill)) out.push(run);
    run = [];
  };
  paths.forEach((q, i) => {
    if (!eligible(q)) return flush();
    const k = q.clip!.join(",");
    const prev = run.length > 0 ? paths[run[run.length - 1]!]! : null;
    if (prev === null || k !== key || gap(prev.fill!, q.fill!) > STEP_JUMP) {
      flush();
      key = k;
    }
    run.push(i);
  });
  flush();
  return out;
}

/** Aire signée (formule du lacet) et centre de gravité d'un anneau. */
function areaCentre(ring: readonly Pt[]): { readonly a: number; readonly x: number; readonly y: number } {
  let a = 0, x = 0, y = 0;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i]!, [xj, yj] = ring[j]!;
    const c = xj * yi - xi * yj;
    a += c;
    x += (xi + xj) * c;
    y += (yi + yj) * c;
  }
  return Math.abs(a) < 1e-12 ? { a: 0, x: 0, y: 0 } : { a: a / 2, x: x / (3 * a), y: y / (3 * a) };
}
/** Anneau coupé à une boîte (Sutherland–Hodgman). */
function cutToBox(ring: readonly Pt[], [bx, by, bw, bh]: Box): Pt[] {
  const sides: Array<(p: Pt) => number> = [(p) => p[0] - bx, (p) => bx + bw - p[0], (p) => p[1] - by, (p) => by + bh - p[1]];
  let out: Pt[] = [...ring];
  for (const f of sides) {
    if (out.length === 0) break;
    const next: Pt[] = [];
    out.forEach((a, i) => {
      const b = out[(i + 1) % out.length]!;
      const fa = f(a), fb = f(b);
      if (fa >= 0) next.push(a);
      if (fa >= 0 !== fb >= 0) {
        const t = fa / (fa - fb);
        next.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
      }
    });
    out = next;
  }
  return out;
}
/** Centre de la part d'une bande dans la boîte du détourage ; hors de la boîte : null (la bande ne propose rien). */
function centreIn(rings: readonly Pt[][], box: Box): Pt | null {
  let a = 0, x = 0, y = 0;
  for (const r of rings) {
    const c = areaCentre(cutToBox(r, box));
    const w = Math.abs(c.a);
    a += w;
    x += c.x * w;
    y += c.y * w;
  }
  return a < 1e-9 ? null : [x / a, y / a];
}
/** Aire du plus grand contour d'une bande (son bord extérieur) ; ellipse : π·rx·ry exact. */
function outerArea(q: PdfPath, rings: readonly Pt[][]): number {
  return Math.max(...q.subpaths.map((s, k) => (s.kind === "ellipse" ? (Math.PI * s.box[2] * s.box[3]) / 4 : Math.abs(areaCentre(rings[k]!).a))));
}
const inRings = (rings: readonly Pt[][], x: number, y: number): boolean => {
  let n = 0;
  for (const r of rings) if (r.length >= 3 && insidePoly(r, x, y)) n++;
  return n % 2 === 1;
};
const clamp01 = (v: number): number => Math.min(1, Math.max(0, v));
const sortStops = (s: GradientStop[]): GradientStop[] => reduceStops([...s].sort((a, b) => a.offset - b.offset));

interface Model { readonly gradient: Gradient; readonly t: (x: number, y: number) => number }

/** Proposition : centres qui avancent → linéaire ; centres confondus → radial autour de la plus petite bande. */
function propose(paths: readonly PdfPath[], run: readonly number[], rings: readonly Pt[][][], clip: PdfClip): Model | null {
  const box = clip.box;
  const centres = run.map((_, k) => centreIn(rings[k]!, box));
  const seen = run.map((_, k) => k).filter((k) => centres[k] !== null);
  if (seen.length < 2) return null;
  const a = centres[seen[0]!]!, b = centres[seen[seen.length - 1]!]!;
  const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const fillOf = (k: number): string => paths[run[k]!]!.fill!;
  if (len > 0.01 * Math.hypot(box[2], box[3])) {
    const dx = (b[0] - a[0]) / len, dy = (b[1] - a[1]) / len;
    const proj = clip.rings.flatMap((r) => Array.from({ length: Math.floor(r.length / 2) }, (_, k) => r[2 * k]! * dx + r[2 * k + 1]! * dy));
    if (proj.length === 0) return null;
    const tmin = Math.min(...proj), tmax = Math.max(...proj), span = tmax - tmin;
    if (!(span > 1e-9)) return null;
    const cx = box[0] + box[2] / 2, cy = box[1] + box[3] / 2, c0 = cx * dx + cy * dy;
    const x0 = cx + dx * (tmin - c0), y0 = cy + dy * (tmin - c0), x1 = cx + dx * (tmax - c0), y1 = cy + dy * (tmax - c0);
    const stops = seen.map((k) => ({ offset: clamp01((centres[k]![0] * dx + centres[k]![1] * dy - tmin) / span), color: fillOf(k) }));
    const gradient: Gradient = { kind: "linear", m: ID, x0, y0, r0: 0, x1, y1, r1: 0, stops: sortStops(stops) };
    return { gradient, t: (x, y) => (x * dx + y * dy - tmin) / span };
  }
  // Radial : t = √(aire / (π·hw·hh)) au bord extérieur de chaque bande ; l'arrêt se pose au milieu de son anneau.
  const hw = box[2] / 2, hh = box[3] / 2;
  if (!(hw > 0 && hh > 0)) return null;
  const areas = run.map((i, k) => outerArea(paths[i]!, rings[k]!));
  const smallest = areas.indexOf(Math.min(...areas));
  const centre = centres[smallest] ?? null;
  if (centre === null) return null;
  const radii = areas.map((ar) => Math.sqrt(ar / (Math.PI * hw * hh)));
  const R = Math.max(...radii);
  if (!(R > 0)) return null;
  const sorted = [...radii].sort((u, v) => v - u);
  const stops = radii.map((r, k) => {
    const inner = sorted.find((v) => v < r) ?? 0;
    return { offset: clamp01((r + inner) / 2 / R), color: fillOf(k) };
  });
  const m: Matrix = [hw * R, 0, 0, hh * R, centre[0], centre[1]];
  const inv = invertMatrix(m);
  if (inv === null) return null;
  const gradient: Gradient = { kind: "radial", m, x0: 0, y0: 0, r0: 0, x1: 0, y1: 0, r1: 1, stops: sortStops(stops) };
  return { gradient, t: (x, y) => Math.hypot(inv[0] * x + inv[2] * y + inv[4], inv[1] * x + inv[3] * y + inv[5]) };
}

/** La décision : grille 32 × 32 dans le détourage, vérité = dernière bande qui couvre le point (aucune : écart plein). */
function confirmed(paths: readonly PdfPath[], run: readonly number[], rings: readonly Pt[][][], clip: PdfClip, model: Model): boolean {
  const clipRings = clip.rings.map((r) => Array.from({ length: Math.floor(r.length / 2) }, (_, k) => [r[2 * k]!, r[2 * k + 1]!] as Pt));
  const inClip = (x: number, y: number): boolean => {
    let n = 0;
    for (const r of clipRings) if (r.length >= 3 && insidePoly(r, x, y)) n++;
    return clip.evenOdd ? n % 2 === 1 : n > 0;
  };
  const [bx, by, bw, bh] = clip.box;
  let sum = 0, count = 0;
  for (let i = 0; i < STEP_GRID; i++)
    for (let j = 0; j < STEP_GRID; j++) {
      const x = bx + ((i + 0.5) * bw) / STEP_GRID, y = by + ((j + 0.5) * bh) / STEP_GRID;
      if (!inClip(x, y)) continue;
      let truth: string | null = null;
      for (let k = run.length - 1; k >= 0 && truth === null; k--) if (inRings(rings[k]!, x, y)) truth = paths[run[k]!]!.fill;
      const e = truth === null ? 255 : gap(truth, colorAt(model.gradient, model.t(x, y)));
      if (e > STEP_MAX) return false;
      sum += e;
      count++;
    }
  return count > 0 && sum / count <= STEP_MEAN;
}

/** Dégradés en bandes de la page et les chemins qu'ils consomment ; aucun : `NO_STEPPED_GRADIENTS`. */
export function findSteppedGradients(p: PdfPageObjects): SteppedGradients {
  const gradients: SteppedGradient[] = [];
  const consumed = new Set<number>();
  for (const run of runs(p.paths)) {
    const first = p.paths[run[0]!]!;
    const clip = first.clip![first.clip!.length - 1]!; // détourage le plus intérieur de la pile
    const cp = p.clipPaths[clip];
    if (cp === undefined || cp.subpaths.length === 0 || !cp.rings.some((r) => r.length >= 6)) continue;
    const rings = run.map((i) => p.paths[i]!.subpaths.map(ringOf));
    const model = propose(p.paths, run, rings, cp);
    if (model === null || !validGradient(encodeGradient(model.gradient))) continue;
    if (!confirmed(p.paths, run, rings, cp, model)) continue;
    gradients.push({ order: first.order, op: first.op, clip, gradient: model.gradient, paths: run });
    for (const i of run) consumed.add(i);
  }
  return gradients.length === 0 ? NO_STEPPED_GRADIENTS : { gradients, consumed };
}
