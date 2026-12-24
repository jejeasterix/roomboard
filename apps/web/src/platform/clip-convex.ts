import { insidePoly, type Pt } from "../instruments/model";

/** Double de l'aire signée d'un anneau x, y à plat. */
export const area2 = (r: readonly number[]): number => {
  let a = 0;
  for (let i = 0, n = r.length / 2; i < n; i++) {
    const j = (i + 1) % n;
    a += r[2 * i]! * r[2 * j + 1]! - r[2 * j]! * r[2 * i + 1]!;
  }
  return a;
};

/** Vrai si l'anneau ne fait qu'un tour : le sens en x change au plus deux fois (un pentagramme : quatre). */
function singleTurn(ring: readonly number[]): boolean {
  const signs: number[] = [];
  for (let i = 0, n = ring.length / 2; i < n; i++) {
    const dx = ring[2 * ((i + 1) % n)]! - ring[2 * i]!;
    if (Math.abs(dx) >= 1e-9) signs.push(Math.sign(dx));
  }
  return signs.filter((s, i) => s !== signs[(i + 1) % signs.length]).length <= 2;
}

/** Anneau x, y à plat, ≥ 3 sommets, sans sommet rentrant (colinéaires admis), en un seul tour. */
export function isConvex(ring: readonly number[]): boolean {
  const n = ring.length / 2;
  if (n < 3) return false;
  let sign = 0;
  for (let i = 0; i < n; i++) {
    const [ax, ay, bx, by, cx, cy] = [
      ring[2 * i]!,
      ring[2 * i + 1]!,
      ring[2 * ((i + 1) % n)]!,
      ring[2 * ((i + 1) % n) + 1]!,
      ring[2 * ((i + 2) % n)]!,
      ring[2 * ((i + 2) % n) + 1]!,
    ];
    const z = (bx - ax) * (cy - by) - (by - ay) * (cx - bx);
    if (Math.abs(z) < 1e-9) continue;
    if (sign === 0) sign = Math.sign(z);
    else if (Math.sign(z) !== sign) return false;
  }
  return sign !== 0 && singleTurn(ring);
}

/** Côté intérieur de l'arête (a → b) d'un convexe de sens `s` (signe de l'aire). */
const side = (s: number, ax: number, ay: number, bx: number, by: number, x: number, y: number): number =>
  s * ((bx - ax) * (y - ay) - (by - ay) * (x - ax));

/** Sutherland-Hodgman : sujet quelconque coupé par un convexe ; rend [] si vide. */
export function clipPolygon(ring: readonly number[], convex: readonly number[]): number[] {
  const s = Math.sign(area2(convex));
  let out = [...ring];
  const n = convex.length / 2;
  for (let i = 0; i < n && out.length >= 6; i++) {
    const ax = convex[2 * i]!,
      ay = convex[2 * i + 1]!,
      bx = convex[2 * ((i + 1) % n)]!,
      by = convex[2 * ((i + 1) % n) + 1]!;
    const input = out;
    out = [];
    const m = input.length / 2;
    for (let k = 0; k < m; k++) {
      const px = input[2 * k]!,
        py = input[2 * k + 1]!,
        qx = input[2 * ((k + 1) % m)]!,
        qy = input[2 * ((k + 1) % m) + 1]!;
      const dp = side(s, ax, ay, bx, by, px, py),
        dq = side(s, ax, ay, bx, by, qx, qy);
      if (dp >= 0) out.push(px, py);
      if (dp >= 0 !== dq >= 0) {
        const t = dp / (dp - dq);
        out.push(px + (qx - px) * t, py + (qy - py) * t);
      }
    }
  }
  return out.length >= 6 ? out : [];
}

/** Liang-Barsky / Cyrus-Beck : morceaux de la polyligne gardés dans le convexe. */
export function clipPolyline(points: readonly number[], convex: readonly number[]): number[][] {
  const s = Math.sign(area2(convex));
  const n = convex.length / 2;
  const pieces: number[][] = [];
  let cur: number[] | null = null;
  for (let k = 0; k + 3 < points.length; k += 2) {
    const px = points[k]!,
      py = points[k + 1]!,
      qx = points[k + 2]!,
      qy = points[k + 3]!;
    let t0 = 0,
      t1 = 1;
    for (let i = 0; i < n && t0 <= t1; i++) {
      const ax = convex[2 * i]!,
        ay = convex[2 * i + 1]!,
        bx = convex[2 * ((i + 1) % n)]!,
        by = convex[2 * ((i + 1) % n) + 1]!;
      const dp = side(s, ax, ay, bx, by, px, py),
        dq = side(s, ax, ay, bx, by, qx, qy);
      if (dp < 0 && dq < 0) {
        t0 = 2;
        break;
      }
      if (dp < 0) t0 = Math.max(t0, dp / (dp - dq));
      else if (dq < 0) t1 = Math.min(t1, dp / (dp - dq));
    }
    if (t0 > t1) {
      cur = null;
      continue;
    }
    const a = [px + (qx - px) * t0, py + (qy - py) * t0],
      b = [px + (qx - px) * t1, py + (qy - py) * t1];
    if (cur === null || t0 > 0) {
      cur = [a[0]!, a[1]!];
      pieces.push(cur);
    }
    cur.push(b[0]!, b[1]!);
    if (t1 < 1) cur = null;
  }
  return pieces.filter((p) => p.length >= 4);
}

/** Pair-impair d'`insidePoly` sur l'anneau à plat (x, y, x, y…), sans allocation. */
function insideFlat(r: readonly number[], x: number, y: number): boolean {
  let inside = false;
  const n = r.length >> 1;
  for (let i = 0, j = n - 1; i < n; j = i++) {
    const xi = r[2 * i]!, yi = r[2 * i + 1]!, xj = r[2 * j]!, yj = r[2 * j + 1]!;
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

export function insideRings(rings: readonly (readonly number[])[], evenOdd: boolean, x: number, y: number): boolean {
  let hits = 0;
  for (const r of rings) {
    if (!insideFlat(r, x, y)) continue;
    if (!evenOdd) return true;
    hits++;
  }
  return hits % 2 === 1;
}
