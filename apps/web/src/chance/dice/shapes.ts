// OT76 : forme exacte de chaque dé. Unité : l'arête du dé à six faces. Un dé est un noyau (polyèdre rétréci) entouré d'une
// épaisseur `round` : ses arêtes et ses coins sont arrondis, dans le calcul des chocs comme à l'écran. Les faces plates
// restent à leur place exacte. Le dé à quatre faces a les pointes coupées, comme certains vrais dés : posé, sa pointe du
// dessus est un petit plat qui porte le numéro, le seul visible d'en haut. `reads` : direction qui pointe vers le haut quand le numéro i + 1 se lit. `turns` : rotations
// qui superposent la forme à elle-même ; elles servent à placer la valeur tirée sur la face qui finira dessus.
import type { DieKind } from "./kinds";

export type V3 = readonly [number, number, number];
export type Quat = readonly [x: number, y: number, z: number, w: number];

export const dot = (a: V3, b: V3): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const scale = (a: V3, k: number): V3 => [a[0] * k, a[1] * k, a[2] * k];
export const norm = (a: V3): V3 => scale(a, 1 / Math.hypot(a[0], a[1], a[2]));
export const mulQuat = (a: Quat, b: Quat): Quat => [
  a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1],
  a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0],
  a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3],
  a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2],
];
export function rotate(q: Quat, v: V3): V3 {
  const u: V3 = [q[0], q[1], q[2]];
  const t = scale(cross(u, v), 2);
  const c = cross(u, t);
  return [v[0] + q[3] * t[0] + c[0], v[1] + q[3] * t[1] + c[1], v[2] + q[3] * t[2] + c[2]];
}

export interface DieRead {
  readonly axis: V3;
  /** Haut du chiffre, dans le plan de lecture. */
  readonly up: V3;
}
export interface DieTurn {
  readonly q: Quat;
  /** Numéro (moins un) dont la place est prise par chaque numéro (moins un). */
  readonly to: readonly number[];
}
export interface DieShape {
  readonly kind: DieKind;
  /** Sommets du noyau, x y z à la suite. */
  readonly core: Float64Array;
  vertex(i: number): V3;
  readonly round: number;
  /** `dist` : du centre au plan de la face, arrondi compris. */
  readonly faces: readonly { readonly normal: V3; readonly dist: number; readonly verts: readonly number[] }[];
  /** Normales des faces, sans doublon ni opposée. */
  readonly faceDirs: readonly V3[];
  readonly edges: readonly (readonly [number, number])[];
  /** Directions des arêtes, sans doublon ni opposée. */
  readonly edgeDirs: readonly V3[];
  /** Hauteur du centre quand le dé est posé. */
  readonly height: number;
  /** Rayon de la boule qui contient le dé. */
  readonly reach: number;
  readonly mass: number;
  readonly inertia: V3;
  readonly reads: readonly DieRead[];
  readonly turns: readonly DieTurn[];
}

const PHI = (1 + Math.sqrt(5)) / 2;
const signs = (f: (a: number, b: number) => V3[]): V3[] => [1, -1].flatMap((a) => [1, -1].flatMap((b) => f(a, b)));
const cyc = ([x, y, z]: V3): V3[] => [[x, y, z], [y, z, x], [z, x, y]];
const cube: V3[] = signs((a, b) => [[1, a, b], [-1, a, b]]);

/** Dé à dix faces : trapézoèdre pentagonal ; la hauteur des dix sommets du tour rend chaque cerf-volant plan. */
function kites(tip: number): V3[] {
  const c = Math.cos(Math.PI / 5);
  const h = (tip * (1 - c)) / (1 + c);
  const ring = Array.from({ length: 10 }, (_, k): V3 => [Math.cos((k * Math.PI) / 5), Math.sin((k * Math.PI) / 5), k % 2 === 0 ? h : -h]);
  return [[0, 0, tip], [0, 0, -tip], ...ring];
}

const TIPS: readonly V3[] = [[1, 1, 1], [1, -1, -1], [-1, 1, -1], [-1, -1, 1]];
/** Part de l'arête coupée à chaque pointe du dé à quatre faces. */
const CUT = 0.36;
const cutTips = TIPS.flatMap((p) => TIPS.filter((q) => q !== p).map((q): V3 => [p[0] + (q[0] - p[0]) * CUT, p[1] + (q[1] - p[1]) * CUT, p[2] + (q[2] - p[2]) * CUT]));

/** Sommets, rayon de la boule qui les porte (taille vue), arrondi. */
const RAW: Readonly<Record<DieKind, { readonly points: readonly V3[]; readonly size: number; readonly round: number }>> = {
  d4: { points: cutTips, size: 1, round: 0.06 },
  d6: { points: cube, size: Math.sqrt(3) / 2, round: 0.11 },
  d8: { points: cyc([1, 0, 0]).flatMap((p): V3[] => [p, scale(p, -1)]), size: 1.02, round: 0.07 },
  d10: { points: kites(1.12), size: 1, round: 0.07 },
  d12: { points: [...cube, ...signs((a, b) => cyc([0, a / PHI, b * PHI]))], size: 0.93, round: 0.06 },
  d20: { points: signs((a, b) => cyc([0, a, b * PHI])), size: 1.02, round: 0.05 },
};

/** Faces du polyèdre convexe : plans portés par trois sommets, tous les autres d'un seul côté. */
function hullFaces(pts: readonly V3[]): { normal: V3; dist: number; verts: number[] }[] {
  const out: { normal: V3; dist: number; verts: number[] }[] = [];
  for (let i = 0; i < pts.length; i++)
    for (let j = i + 1; j < pts.length; j++)
      for (let k = j + 1; k < pts.length; k++) {
        const c = cross(sub(pts[j]!, pts[i]!), sub(pts[k]!, pts[i]!));
        if (Math.hypot(...c) < 1e-9) continue;
        let n = norm(c);
        if (dot(n, pts[i]!) < 0) n = scale(n, -1);
        const d = dot(n, pts[i]!);
        if (pts.some((p) => dot(n, p) > d + 1e-9) || out.some((f) => dot(f.normal, n) > 1 - 1e-9)) continue;
        const verts = pts.flatMap((p, v) => (dot(n, p) > d - 1e-9 ? [v] : []));
        const u = norm(sub(pts[verts[0]!]!, scale(n, d)));
        const w = cross(n, u);
        verts.sort((a, b) => Math.atan2(dot(pts[a]!, w), dot(pts[a]!, u)) - Math.atan2(dot(pts[b]!, w), dot(pts[b]!, u)));
        out.push({ normal: n, dist: d, verts });
      }
  return out;
}

/** Matrice de rotation (colonnes `x`, `y`, `z`) en quaternion. */
function quatOf(x: V3, y: V3, z: V3): Quat {
  const t = x[0] + y[1] + z[2];
  const q: [number, number, number, number] =
    t > 0
      ? [y[2] - z[1], z[0] - x[2], x[1] - y[0], 1 + t]
      : x[0] > y[1] && x[0] > z[2]
        ? [1 + x[0] - y[1] - z[2], y[0] + x[1], z[0] + x[2], y[2] - z[1]]
        : y[1] > z[2]
          ? [y[0] + x[1], 1 + y[1] - x[0] - z[2], z[1] + y[2], z[0] - x[2]]
          : [z[0] + x[2], z[1] + y[2], 1 + z[2] - x[0] - y[1], x[1] - y[0]];
  const l = Math.hypot(...q);
  return [q[0] / l, q[1] / l, q[2] / l, q[3] / l];
}
const frame = (a: V3, b: V3): [V3, V3, V3] => {
  const y = norm(cross(a, b));
  return [a, y, cross(a, y)];
};
/** Rotation qui mène (a, b) sur (c, d), directions de même angle. */
function turnOf(a: V3, b: V3, c: V3, d: V3): Quat {
  const [f, g] = [frame(a, b), frame(c, d)];
  const col = (i: 0 | 1 | 2): V3 => [0, 1, 2].map((r) => g[0][r]! * f[0][i] + g[1][r]! * f[1][i] + g[2][r]! * f[2][i]) as unknown as V3;
  return quatOf(col(0), col(1), col(2));
}

/** Lecture par numéro : opposées de somme constante, petits et grands numéros mêlés. */
function readsOf(kind: DieKind, pts: readonly V3[], normals: readonly V3[]): DieRead[] {
  const up = (axis: V3): V3 => {
    const far = pts.map((p) => sub(p, scale(axis, dot(p, axis))));
    // Vers un sommet de la face lue.
    const near = pts.map((p) => dot(p, axis));
    const top = Math.max(...near);
    const pick = kind === "d10" ? near.findIndex((d, i) => d > top - 1e-9 && i < 2) : near.findIndex((d) => d > top - 1e-9);
    // Un cube se lit parallèle à ses côtés.
    return kind === "d6" ? (Math.abs(axis[2]) > 0.5 ? [0, 1, 0] : [0, 0, 1]) : norm(far[pick]!);
  };
  if (kind === "d4") return TIPS.map((p) => ({ axis: norm(p), up: up(norm(p)) }));
  if (kind === "d6") {
    const x: V3[] = cyc([1, 0, 0]).sort((a, b) => b[0] - a[0] || b[1] - a[1]); // 1, 2, 3 : sens inverse des aiguilles autour de leur coin
    return [...x, ...[...x].reverse().map((a) => scale(a, -1))].map((axis) => ({ axis, up: up(axis) }));
  }
  const half = normals.filter((n) => Math.abs(n[2]) > 1e-9 ? n[2] > 0 : Math.abs(n[1]) > 1e-9 ? n[1] > 0 : n[0] > 0);
  const n = normals.length;
  const axes: V3[] = [];
  half.forEach((h, i) => {
    axes[i] = i % 2 === 0 ? h : scale(h, -1);
    axes[n - 1 - i] = scale(axes[i]!, -1);
  });
  return axes.map((axis) => ({ axis, up: up(axis) }));
}

function build(kind: DieKind): DieShape {
  const raw = RAW[kind];
  const far = Math.max(...raw.points.map((p) => Math.hypot(...p)));
  const sharp = raw.points.map((p) => scale(p, raw.size / far));
  const hull = hullFaces(sharp);
  const height = Math.min(...hull.map((f) => f.dist));
  // Noyau : chaque plan reculé de l'arrondi ; un sommet est au croisement de trois de ses plans.
  const pts = sharp.map((_, v): V3 => {
    const [f, g, h] = hull.filter((x) => x.verts.includes(v)) as [(typeof hull)[0], (typeof hull)[0], (typeof hull)[0]];
    const gh = cross(g.normal, h.normal);
    const sum = [scale(gh, f.dist - raw.round), scale(cross(h.normal, f.normal), g.dist - raw.round), scale(cross(f.normal, g.normal), h.dist - raw.round)];
    return scale([0, 1, 2].map((c) => sum.reduce((a, x) => a + x[c]!, 0)) as unknown as V3, 1 / dot(f.normal, gh));
  });
  const edges: [number, number][] = [];
  for (const f of hull) f.verts.forEach((a, i) => {
    const b = f.verts[(i + 1) % f.verts.length]!;
    if (a < b) edges.push([a, b]);
  });
  const single = (l: readonly V3[]): V3[] => l.filter((d, i) => !l.slice(0, i).some((e) => Math.abs(dot(e, d)) > 1 - 1e-9));
  const edgeDirs = single(edges.map(([a, b]) => norm(sub(pts[b]!, pts[a]!))));
  const faceDirs = single(hull.map((f) => f.normal));
  // Masse et inertie du solide aux arêtes vives : tétraèdres (centre, éventail de chaque face).
  let mass = 0;
  const second: [number, number, number] = [0, 0, 0];
  for (const f of hull)
    for (let i = 1; i + 1 < f.verts.length; i++) {
      const t = [sharp[f.verts[0]!]!, sharp[f.verts[i]!]!, sharp[f.verts[i + 1]!]!] as const;
      const v = Math.abs(dot(t[0], cross(t[1], t[2]))) / 6;
      mass += v;
      for (const c of [0, 1, 2] as const) {
        const [p, q, r] = [t[0][c], t[1][c], t[2][c]];
        second[c] += (v / 10) * (p * p + q * q + r * r + p * q + q * r + p * r);
      }
    }
  const reads = readsOf(kind, sharp, hull.map((f) => f.normal));
  const a0 = reads[0]!.axis;
  const v0 = norm(sharp.find((p) => Math.abs(dot(norm(p), a0)) < 1 - 1e-6)!);
  const l0 = Math.hypot(...sharp.find((p) => Math.abs(dot(norm(p), a0)) < 1 - 1e-6)!);
  const turns: DieTurn[] = [];
  for (const r of reads)
    for (const p of sharp) {
      if (Math.abs(Math.hypot(...p) - l0) > 1e-9 || Math.abs(dot(norm(p), r.axis) - dot(v0, a0)) > 1e-9) continue;
      const q = turnOf(a0, v0, r.axis, norm(p));
      const to = reads.map((o) => reads.findIndex((x) => dot(x.axis, rotate(q, o.axis)) > 1 - 1e-9));
      const kept = sharp.every((s) => sharp.some((o) => Math.hypot(...sub(o, rotate(q, s))) < 1e-9));
      if (kept && !to.includes(-1)) turns.push({ q, to });
    }
  return {
    kind,
    core: Float64Array.from(pts.flat()),
    vertex: (i) => pts[i]!,
    round: raw.round,
    faces: hull,
    faceDirs,
    edges,
    edgeDirs,
    height,
    reach: Math.max(...pts.map((p) => Math.hypot(...p))) + raw.round,
    mass,
    inertia: [second[1] + second[2], second[0] + second[2], second[0] + second[1]],
    reads,
    turns,
  };
}

const built = new Map<DieKind, DieShape>();
export function shapeOf(kind: DieKind): DieShape {
  let s = built.get(kind);
  if (s === undefined) built.set(kind, (s = build(kind)));
  return s;
}
