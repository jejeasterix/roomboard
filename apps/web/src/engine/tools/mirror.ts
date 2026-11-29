/**
 * Miroir sur la grille (OG73 L3, D21, D24, D25) : lignes candidates de l'axe, ligne la plus proche, pas au clavier,
 * membres à retourner. Module pur ; la règle de réflexion est `mirrorPlan` (core/arrange.ts).
 */
import { GRID_KINDS, type Bounds, type CoreDocument, type GridView } from "../../core/api";
import { reachOfKind, type ArrangeMember, type MirrorAxis } from "../../core/arrange";
import { axesOf } from "../repere";
import { finestLevel, ISO_H, type Dir } from "./grid-walk";

export type Axis = MirrorAxis;
/** Lignes candidates, croissantes : verticales (abscisses) et horizontales (ordonnées). */
export interface AxisLines { readonly v: readonly number[]; readonly h: readonly number[] }

/** Portée de la touche d'une ligne, en pixels d'écran : doigt, puis souris. */
export const AXIS_REACH_TOUCH_PX = 24;
export const AXIS_REACH_PX = 12;
export const AXIS_MESSAGE = "Touchez une ligne de la grille";

const MAX_LINES = 2048;
const EPS = 1e-9;
const NONE: AxisLines = { v: [], h: [] };

function family(origin: number, pitch: number, lo: number, hi: number, offsets: readonly number[] = [0], period: number = pitch): number[] {
  if (!(pitch > 0) || !(period > 0) || !Number.isFinite(lo) || !Number.isFinite(hi) || hi < lo) return [];
  const tol = EPS * Math.max(1, Math.abs(lo), Math.abs(hi));
  const k0 = Math.floor((lo - origin) / period) - 1;
  const k1 = Math.ceil((hi - origin) / period) + 1;
  if ((k1 - k0 + 1) * offsets.length > 4 * MAX_LINES) return [];
  const out: number[] = [];
  for (let k = k0; k <= k1; k++) {
    for (const o of offsets) {
      const c = origin + k * period + o;
      if (c >= lo - tol && c <= hi + tol) out.push(c);
    }
  }
  return out.length > MAX_LINES ? [] : out;
}

/** Grille visible, niveau visible d'un type connu au pas le plus fin ; sinon aucune ligne. */
function levelOf(grid: GridView | null | undefined) {
  if (!grid || !grid.visible) return null;
  return finestLevel(grid, (l) => l.visible && (GRID_KINDS as readonly string[]).includes(l.kind));
}

export function hasAxisLines(grid: GridView | null | undefined): boolean {
  return levelOf(grid) !== null;
}

export function axisLinesOf(grid: GridView | null | undefined, rect: Bounds): AxisLines {
  const l = levelOf(grid);
  if (l === null) return NONE;
  const { kind, spacingX: sx, spacingY: sy, originX: ox, originY: oy } = l;
  const vs = (pitch: number): number[] => family(ox, pitch, rect.x0, rect.x1);
  const hs = (pitch: number): number[] => family(oy, pitch, rect.y0, rect.y1);
  const lines: AxisLines =
    kind === "isometric" ? { v: vs(sx * ISO_H), h: [] }
    : kind === "lines" ? { v: [], h: hs(sy) }
    : kind === "music" ? { v: [], h: family(oy, sy, rect.y0, rect.y1, [0, sy, 2 * sy, 3 * sy, 4 * sy], 10 * sy) }
    : { v: vs(sx), h: hs(kind === "seyes" ? sy / 4 : sy) };
  // OG73 L4 (D24, D29) : les deux axes d'un Repère visible sont des lignes candidates (dans `rect`, triés, sans doublon).
  const a = axesOf(grid);
  if (a === null || !a.visible) return lines;
  const plus = (xs: readonly number[], c: number, lo: number, hi: number): readonly number[] =>
    c < lo || c > hi || xs.some((x) => Math.abs(x - c) <= EPS * Math.max(1, Math.abs(c))) ? xs : [...xs, c].sort((p, q) => p - q);
  return { v: plus(lines.v, a.originX, rect.x0, rect.x1), h: plus(lines.h, a.originY, rect.y0, rect.y1) };
}

const nearestIndex = (xs: readonly number[], t: number): number => {
  let best = 0;
  for (let i = 1; i < xs.length; i++) if (Math.abs(xs[i]! - t) < Math.abs(xs[best]! - t)) best = i;
  return best;
};

/** Ligne la plus proche de (x, y) à `reach` près ; à égalité, la verticale. */
export function nearestAxis(lines: AxisLines, x: number, y: number, reach: number): Axis | null {
  const iv = lines.v.length > 0 ? nearestIndex(lines.v, x) : -1;
  const ih = lines.h.length > 0 ? nearestIndex(lines.h, y) : -1;
  const dv = iv >= 0 ? Math.abs(lines.v[iv]! - x) : Number.POSITIVE_INFINITY;
  const dh = ih >= 0 ? Math.abs(lines.h[ih]! - y) : Number.POSITIVE_INFINITY;
  if (dv <= reach && dv <= dh) return { dir: "v", x: lines.v[iv]! };
  if (dh <= reach) return { dir: "h", y: lines.h[ih]! };
  return null;
}

/** Pas au clavier : ← → vers les verticales, ↑ ↓ vers les horizontales, `n` lignes ; bornée aux extrémités. */
export function stepAxis(lines: AxisLines, from: Axis | null, box: Bounds, dir: Dir, n: number): Axis | null {
  const vertical = dir === "left" || dir === "right";
  const xs = vertical ? lines.v : lines.h;
  if (xs.length === 0) return null;
  const sgn = dir === "left" || dir === "up" ? -1 : 1;
  const wanted = vertical ? "v" : "h";
  const ref = from !== null && from.dir === wanted ? (from.dir === "v" ? from.x : from.y) : vertical ? box.x1 : box.y1;
  const i = Math.min(xs.length - 1, Math.max(0, nearestIndex(xs, ref) + sgn * n));
  return vertical ? { dir: "v", x: xs[i]! } : { dir: "h", y: xs[i]! };
}

/** Membres à retourner : `fill` en matrice (D21, anneaux reflétés), sinon la portée du genre ; sans portée (genre inconnu) : omis. */
export function mirrorMembers(doc: Pick<CoreDocument, "element" | "bounds">, ids: readonly string[]): ArrangeMember[] {
  return ids.flatMap((id) => {
    const v = doc.element(id);
    if (v === null) return [];
    const reach = v.kind === "fill" ? "matrix" : reachOfKind(v.kind);
    if (reach === null) return [];
    const bounds = doc.bounds([id]);
    return bounds === null ? [] : [{ id, reach, bounds }];
  });
}
