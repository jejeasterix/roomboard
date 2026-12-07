// OK16 (M15) : points d'une courbe y = f(x) dans le repère d'une page, en unités de la page. Pas de 2 unités, affiné là
// où la pente est forte (6 passes au plus) et aux bords du domaine (√x commence en 0) ; coupée aux valeurs impossibles
// (NaN), aux sorties de la bande [haut, bas] de la page et aux sauts d'un bord à l'autre (asymptote de 1/x) ; simplifiée
// (Douglas-Peucker, 0,1 unité), puis découpée en lignes de `MAX_LINE_POINTS` points au plus (512 intérieurs, limite du
// cœur, `linear.rs`). Pur, sans DOM : `f` évalue un lot d'abscisses du repère (le cœur, `evaluate_expression_at`).
import type { Bounds } from "../core/api";

export interface Axes { readonly originX: number; readonly originY: number; readonly spacingX: number; readonly spacingY: number }
export type Evaluate = (xs: Float64Array) => Float64Array;

export const MAX_LINE_POINTS = 514;
const STEP = 2;
const STEEP_PASSES = 6;
const EDGE_PASSES = 24;
const TOLERANCE = 0.1;

/** Abscisses (page) et ordonnées (page, NaN : impossible), affinées. */
function samples(f: Evaluate, a: Axes, clip: Bounds): { X: number[]; Y: number[] } {
  const toY = (xs: readonly number[]): number[] => {
    const v = f(Float64Array.from(xs, (X) => (X - a.originX) / a.spacingX));
    return Array.from(v, (y) => (Number.isFinite(y) ? a.originY - y * a.spacingY : NaN));
  };
  let X: number[] = [];
  for (let x = clip.x0; x < clip.x1; x += STEP) X.push(x);
  X.push(clip.x1);
  let Y = toY(X);
  const inBand = (y: number): boolean => y >= clip.y0 && y <= clip.y1;
  for (let pass = 0; pass < EDGE_PASSES; pass++) {
    const mids: number[] = [];
    const at: number[] = [];
    for (let i = 0; i + 1 < X.length; i++) {
      const [ya, yb, gap] = [Y[i]!, Y[i + 1]!, X[i + 1]! - X[i]!];
      const edge = Number.isNaN(ya) !== Number.isNaN(yb) && gap > 1e-4;
      const steep = pass < STEEP_PASSES && !Number.isNaN(ya) && !Number.isNaN(yb) && Math.abs(yb - ya) > 4 * STEP && gap > STEP / 64 && (inBand(ya) || inBand(yb));
      if (edge || steep) {
        mids.push((X[i]! + X[i + 1]!) / 2);
        at.push(i);
      }
    }
    if (mids.length === 0) break;
    const my = toY(mids);
    const nx: number[] = [];
    const ny: number[] = [];
    let k = 0;
    for (let i = 0; i < X.length; i++) {
      nx.push(X[i]!);
      ny.push(Y[i]!);
      if (at[k] === i) {
        nx.push(mids[k]!);
        ny.push(my[k]!);
        k++;
      }
    }
    X = nx;
    Y = ny;
  }
  return { X, Y };
}

/** Morceaux visibles (points à plat) : segments coupés à la bande ; saut d'un bord à l'autre : aucun segment. */
function pieces(X: readonly number[], Y: readonly number[], clip: Bounds): number[][] {
  const out: number[][] = [];
  let cur: number[] = [];
  const flush = (): void => {
    if (cur.length >= 4) out.push(cur);
    cur = [];
  };
  for (let i = 0; i + 1 < X.length; i++) {
    const [xa, ya, xb, yb] = [X[i]!, Y[i]!, X[i + 1]!, Y[i + 1]!];
    if (Number.isNaN(ya) || Number.isNaN(yb) || (ya < clip.y0 && yb > clip.y1) || (yb < clip.y0 && ya > clip.y1)) {
      flush();
      continue;
    }
    let t0 = 0;
    let t1 = 1;
    for (const edge of [clip.y0, clip.y1]) {
      if (ya === yb) continue;
      const t = (edge - ya) / (yb - ya);
      const enters = edge === clip.y0 ? yb > ya : yb < ya;
      if (enters) t0 = Math.max(t0, t);
      else t1 = Math.min(t1, t);
    }
    if ((ya === yb && (ya < clip.y0 || ya > clip.y1)) || t0 > t1) {
      flush();
      continue;
    }
    const pt = (t: number): [number, number] => [xa + (xb - xa) * t, ya + (yb - ya) * t];
    if (t0 > 0) flush();
    if (cur.length === 0) cur.push(...pt(t0));
    cur.push(...pt(t1));
    if (t1 < 1) flush();
  }
  flush();
  return out;
}

/** Douglas-Peucker sur des points à plat. */
function simplify(p: readonly number[]): number[] {
  const n = p.length / 2;
  const keep = new Uint8Array(n);
  keep[0] = 1;
  keep[n - 1] = 1;
  const stack: [number, number][] = [[0, n - 1]];
  while (stack.length > 0) {
    const [a, b] = stack.pop()!;
    const [ax, ay, bx, by] = [p[2 * a]!, p[2 * a + 1]!, p[2 * b]!, p[2 * b + 1]!];
    const len = Math.hypot(bx - ax, by - ay) || 1;
    let far = -1;
    let dist = TOLERANCE;
    for (let i = a + 1; i < b; i++) {
      const d = Math.abs((bx - ax) * (ay - p[2 * i + 1]!) - (ax - p[2 * i]!) * (by - ay)) / len;
      if (d > dist) {
        dist = d;
        far = i;
      }
    }
    if (far >= 0) {
      keep[far] = 1;
      stack.push([a, far], [far, b]);
    }
  }
  return Array.from(keep).flatMap((k, i) => (k ? [p[2 * i]!, p[2 * i + 1]!] : []));
}

/** Lignes de `MAX_LINE_POINTS` points au plus ; deux lignes voisines partagent leur point de jonction. */
function split(p: readonly number[]): number[][] {
  const out: number[][] = [];
  for (let i = 0; i < p.length / 2 - 1; i += MAX_LINE_POINTS - 1) out.push(p.slice(2 * i, 2 * Math.min(p.length / 2, i + MAX_LINE_POINTS)));
  return out;
}

export function sampleCurve(f: Evaluate, axes: Axes, clip: Bounds): number[][] {
  const { X, Y } = samples(f, axes, clip);
  return pieces(X, Y, clip).flatMap((p) => split(simplify(p)));
}
