// OT76 : mouvement de quelques dés rigides sur une table (gravité, rebonds, frottement, chocs entre eux et contre les bords).
// Impulsions répétées à pas fixe : même départ, même arrivée. Un dé est un noyau convexe épaissi (`shapes.ts`) : contre un
// plan, ses sommets suffisent ; entre deux dés, l'axe de moindre recouvrement (faces, puis paires d'arêtes). Un dé posé
// SUR un autre n'est pas un état voulu (`throw.ts` écarte ces jets) : un seul point de contact par paire suffit donc.
import type { DieShape, Quat, V3 } from "./shapes";

export const STEP = 1 / 240;
/** Un pas sur deux est gardé : 120 poses par seconde. */
export const KEEP = 2;
export const FRAME = STEP * KEEP;
const GRAVITY = 44;
const PASSES = 8;
/** Vitesse d'approche sous laquelle un choc ne rebondit plus. */
const DEAD = 1.4;
const NEAR = 0.004;
const BOUNCE = { table: 0.42, edge: 0.55, die: 0.5 } as const;
/** Bords et dés presque lisses : un dé appuyé glisse et se pose à plat au lieu de rester penché. */
const GRIP = { table: 0.38, edge: 0.03, die: 0.03 } as const;
/** Pas sans mouvement avant de déclarer un dé posé : à plat, ou en équilibre (il peut encore basculer). */
const CALM = 14;
const POISED = 90;
export type Hit = keyof typeof BOUNCE;

export interface Pose {
  readonly pos: V3;
  readonly quat: Quat;
}
export interface Body extends Pose {
  readonly shape: DieShape;
  readonly velocity: V3;
  readonly spin: V3;
  /** Dé posé qui ne bouge pas : les autres rebondissent dessus. */
  readonly still?: boolean;
}
/** Rectangle de la table, y vers le haut. */
export interface Rect {
  readonly x0: number;
  readonly y0: number;
  readonly x1: number;
  readonly y1: number;
}
export interface World {
  readonly edge: Rect;
  /** Fenêtres et barres : des blocs sans fin en hauteur, sentis par un dé une fois qu'il en est sorti. */
  readonly boxes: readonly Rect[];
}
export interface Impact {
  readonly t: number;
  readonly on: Hit;
  readonly die: number;
  /** 0 à 1. */
  readonly strength: number;
}
export interface Motion {
  /** Par pose gardée puis par dé : x y z, puis quaternion x y z w. */
  readonly frames: Float32Array;
  readonly count: number;
  readonly impacts: readonly Impact[];
  /** Faux : encore en mouvement au bout de `limit`. */
  readonly settled: boolean;
}

interface Dyn {
  readonly shape: DieShape;
  readonly n: number;
  readonly still: boolean;
  readonly im: number;
  p: [number, number, number];
  q: [number, number, number, number];
  v: [number, number, number];
  w: [number, number, number];
  /** Rotation, lignes à la suite. */
  readonly r: Float64Array;
  /** Inverse de l'inertie dans le repère de la table. */
  readonly ii: Float64Array;
  /** Sommets du noyau dans le repère de la table. */
  readonly pts: Float64Array;
  readonly free: boolean[];
  quiet: number;
  /** Points d'appui sur la table à ce pas. */
  feet: number;
  lastHit: number;
}
interface Contact {
  readonly a: Dyn;
  readonly b: Dyn | null;
  readonly on: Hit;
  /** Vers `a`. */
  readonly n: V3;
  readonly ra: V3;
  readonly rb: V3;
  readonly gap: number;
  readonly want: number;
  readonly mn: number;
  jn: number;
  readonly jt: [number, number, number];
}

function place(d: Dyn): void {
  const [x, y, z, w] = d.q;
  const r = d.r;
  r[0] = 1 - 2 * (y * y + z * z); r[1] = 2 * (x * y - z * w); r[2] = 2 * (x * z + y * w);
  r[3] = 2 * (x * y + z * w); r[4] = 1 - 2 * (x * x + z * z); r[5] = 2 * (y * z - x * w);
  r[6] = 2 * (x * z - y * w); r[7] = 2 * (y * z + x * w); r[8] = 1 - 2 * (x * x + y * y);
  const c = d.shape.core;
  for (let i = 0; i < c.length; i += 3) {
    const [a, b, e] = [c[i]!, c[i + 1]!, c[i + 2]!];
    d.pts[i] = d.p[0] + r[0]! * a + r[1]! * b + r[2]! * e;
    d.pts[i + 1] = d.p[1] + r[3]! * a + r[4]! * b + r[5]! * e;
    d.pts[i + 2] = d.p[2] + r[6]! * a + r[7]! * b + r[8]! * e;
  }
  if (d.still) return;
  const [ix, iy, iz] = d.shape.inertia;
  for (let i = 0; i < 3; i++)
    for (let j = 0; j < 3; j++) d.ii[i * 3 + j] = (r[i * 3]! * r[j * 3]!) / ix + (r[i * 3 + 1]! * r[j * 3 + 1]!) / iy + (r[i * 3 + 2]! * r[j * 3 + 2]!) / iz;
}
const turned = (d: Dyn, v: V3): V3 => {
  const r = d.r;
  return [r[0]! * v[0] + r[1]! * v[1] + r[2]! * v[2], r[3]! * v[0] + r[4]! * v[1] + r[5]! * v[2], r[6]! * v[0] + r[7]! * v[1] + r[8]! * v[2]];
};
/** Vitesse du point `ra` de `a` par rapport au point `rb` de `b`. */
function slip(c: Contact): [number, number, number] {
  const { a, b, ra, rb } = c;
  const [v, w] = [a.v, a.w];
  const out: [number, number, number] = [v[0] + w[1] * ra[2] - w[2] * ra[1], v[1] + w[2] * ra[0] - w[0] * ra[2], v[2] + w[0] * ra[1] - w[1] * ra[0]];
  if (b !== null) {
    out[0] -= b.v[0] + b.w[1] * rb[2] - b.w[2] * rb[1];
    out[1] -= b.v[1] + b.w[2] * rb[0] - b.w[0] * rb[2];
    out[2] -= b.v[2] + b.w[0] * rb[1] - b.w[1] * rb[0];
  }
  return out;
}
function push(d: Dyn, r: V3, x: number, y: number, z: number): void {
  if (d.im === 0) return;
  d.v[0] += x * d.im;
  d.v[1] += y * d.im;
  d.v[2] += z * d.im;
  const [tx, ty, tz] = [r[1] * z - r[2] * y, r[2] * x - r[0] * z, r[0] * y - r[1] * x];
  const m = d.ii;
  d.w[0] += m[0]! * tx + m[1]! * ty + m[2]! * tz;
  d.w[1] += m[3]! * tx + m[4]! * ty + m[5]! * tz;
  d.w[2] += m[6]! * tx + m[7]! * ty + m[8]! * tz;
}
/** Mobilité d'un point de `d` dans la direction `n`. */
function give(d: Dyn, r: V3, nx: number, ny: number, nz: number): number {
  if (d.im === 0) return 0;
  const [cx, cy, cz] = [r[1] * nz - r[2] * ny, r[2] * nx - r[0] * nz, r[0] * ny - r[1] * nx];
  const m = d.ii;
  return d.im + cx * (m[0]! * cx + m[1]! * cy + m[2]! * cz) + cy * (m[3]! * cx + m[4]! * cy + m[5]! * cz) + cz * (m[6]! * cx + m[7]! * cy + m[8]! * cz);
}
function contact(a: Dyn, b: Dyn | null, on: Hit, n: V3, ra: V3, rb: V3, gap: number): Contact {
  const mn = 1 / (give(a, ra, n[0], n[1], n[2]) + (b === null ? 0 : give(b, rb, n[0], n[1], n[2])));
  const c: Contact = { a, b, on, n, ra, rb, gap, want: 0, mn, jn: 0, jt: [0, 0, 0] };
  const s = slip(c);
  const vn = s[0] * n[0] + s[1] * n[1] + s[2] * n[2];
  // Pas encore touché : seule la vitesse qui ferait traverser est retirée.
  return { ...c, want: vn < -DEAD && gap <= -vn * STEP ? -vn * BOUNCE[on] : gap > 0 ? -gap / STEP : 0 };
}

/** Contacts d'un dé avec le plan `n · x = d` ; rend la profondeur. */
function plane(a: Dyn, on: Hit, n: V3, d: number, out: Contact[]): number {
  const round = a.shape.round;
  if (n[0] * a.p[0] + n[1] * a.p[1] + n[2] * a.p[2] - d > a.shape.reach + NEAR + 0.2) return 0;
  let deep = 0;
  for (let i = 0; i < a.pts.length; i += 3) {
    const [x, y, z] = [a.pts[i]!, a.pts[i + 1]!, a.pts[i + 2]!];
    const gap = n[0] * x + n[1] * y + n[2] * z - d - round;
    const vz = n[0] * a.v[0] + n[1] * a.v[1] + n[2] * a.v[2];
    if (gap > NEAR + Math.max(0, -vz) * STEP) continue;
    deep = Math.max(deep, -gap);
    out.push(contact(a, null, on, n, [x - n[0] * round - a.p[0], y - n[1] * round - a.p[1], z - n[2] * round - a.p[2]], [0, 0, 0], gap));
  }
  return deep;
}

const low = { v: 0, x: 0, y: 0, z: 0 };
/** Point extrême de `pts` le long de `n` (signe `s` : 1 le plus bas, -1 le plus haut) ; moyenne des ex æquo. */
function extreme(pts: Float64Array, x: number, y: number, z: number, s: 1 | -1): typeof low {
  let best = Infinity;
  for (let i = 0; i < pts.length; i += 3) {
    const v = s * (x * pts[i]! + y * pts[i + 1]! + z * pts[i + 2]!);
    if (v < best) best = v;
  }
  let [k, ax, ay, az] = [0, 0, 0, 0];
  for (let i = 0; i < pts.length; i += 3)
    if (s * (x * pts[i]! + y * pts[i + 1]! + z * pts[i + 2]!) < best + 0.02) {
      k++;
      ax += pts[i]!;
      ay += pts[i + 1]!;
      az += pts[i + 2]!;
    }
  return { v: s * best, x: ax / k, y: ay / k, z: az / k };
}
function reachAlong(pts: Float64Array, x: number, y: number, z: number, s: 1 | -1): number {
  let best = Infinity;
  for (let i = 0; i < pts.length; i += 3) {
    const v = s * (x * pts[i]! + y * pts[i + 1]! + z * pts[i + 2]!);
    if (v < best) best = v;
  }
  return s * best;
}

/** Choc de deux dés ; normale vers `a`. */
function pair(a: Dyn, b: Dyn, apart: Map<number, V3>, out: Contact[]): number {
  const dx = a.p[0] - b.p[0];
  const dy = a.p[1] - b.p[1];
  const dz = a.p[2] - b.p[2];
  const both = a.shape.reach + b.shape.reach;
  if (dx * dx + dy * dy + dz * dz > both * both) return 0;
  const thick = a.shape.round + b.shape.round;
  let best = -Infinity;
  let n: V3 = [0, 0, 1];
  // Le plan qui séparait les deux dés au pas d'avant les sépare presque toujours encore.
  const key = a.n * 64 + b.n;
  const last = apart.get(key);
  const consider = (x: number, y: number, z: number, bias: number): boolean => {
    if (x * dx + y * dy + z * dz < 0) {
      x = -x;
      y = -y;
      z = -z;
    }
    const gap = reachAlong(a.pts, x, y, z, 1) - reachAlong(b.pts, x, y, z, -1);
    if (gap > thick + NEAR) {
      apart.set(key, [x, y, z]);
      return false;
    }
    if (gap > best + bias) {
      best = gap;
      n = [x, y, z];
    }
    return true;
  };
  if (last !== undefined && !consider(last[0], last[1], last[2], Infinity)) return 0;
  const far = Math.hypot(dx, dy, dz);
  if (!consider(dx / far, dy / far, dz / far, Infinity)) return 0;
  for (const d of [a, b])
    for (const f of d.shape.faceDirs) {
      const w = turned(d, f);
      if (!consider(w[0], w[1], w[2], 0)) return 0;
    }
  const eb = b.shape.edgeDirs.map((e) => turned(b, e));
  for (const e of a.shape.edgeDirs) {
    const u = turned(a, e);
    for (const w of eb) {
      const x = u[1] * w[2] - u[2] * w[1];
      const y = u[2] * w[0] - u[0] * w[2];
      const z = u[0] * w[1] - u[1] * w[0];
      const l = Math.hypot(x, y, z);
      if (l > 1e-4 && !consider(x / l, y / l, z / l, 0.004)) return 0;
    }
  }
  const pa = extreme(a.pts, n[0], n[1], n[2], 1);
  const pb = extreme(b.pts, n[0], n[1], n[2], -1);
  const [x, y, z] = [(pa.x + pb.x) / 2, (pa.y + pb.y) / 2, (pa.z + pb.z) / 2];
  const gap = best - thick;
  out.push(contact(a, b, "die", n, [x - a.p[0], y - a.p[1], z - a.p[2]], [x - b.p[0], y - b.p[1], z - b.p[2]], gap));
  if (gap < 0) {
    const k = (-0.4 * gap) / (a.im + b.im);
    for (const c of [0, 1, 2] as const) {
      a.p[c] += n[c] * k * a.im;
      b.p[c] -= n[c] * k * b.im;
    }
  }
  return -gap;
}

function solve(cs: readonly Contact[]): void {
  for (let pass = 0; pass < PASSES; pass++)
    for (const c of cs) {
      const { a, b, n } = c;
      let s = slip(c);
      const vn = s[0] * n[0] + s[1] * n[1] + s[2] * n[2];
      const jn = Math.max(0, c.jn + (c.want - vn) * c.mn);
      let k = jn - c.jn;
      c.jn = jn;
      if (k !== 0) {
        push(a, c.ra, n[0] * k, n[1] * k, n[2] * k);
        if (b !== null) push(b, c.rb, -n[0] * k, -n[1] * k, -n[2] * k);
      }
      s = slip(c);
      const v2 = s[0] * n[0] + s[1] * n[1] + s[2] * n[2];
      const [tx, ty, tz] = [s[0] - n[0] * v2, s[1] - n[1] * v2, s[2] - n[2] * v2];
      const speed = Math.hypot(tx, ty, tz);
      if (speed < 1e-6) continue;
      const mt = 1 / (give(a, c.ra, tx / speed, ty / speed, tz / speed) + (b === null ? 0 : give(b, c.rb, tx / speed, ty / speed, tz / speed)));
      const j: [number, number, number] = [c.jt[0] - tx * mt, c.jt[1] - ty * mt, c.jt[2] - tz * mt];
      const most = GRIP[c.on] * c.jn;
      const size = Math.hypot(j[0], j[1], j[2]);
      k = size > most ? most / size : 1;
      const [px, py, pz] = [j[0] * k - c.jt[0], j[1] * k - c.jt[1], j[2] * k - c.jt[2]];
      c.jt[0] += px;
      c.jt[1] += py;
      c.jt[2] += pz;
      push(a, c.ra, px, py, pz);
      if (b !== null) push(b, c.rb, -px, -py, -pz);
    }
}

/** `doomed` : vrai si un dé arrêté à cette place rend le jet inutile ; le calcul s'arrête là, sans `settled`. */
export function simulate(world: World, bodies: readonly Body[], limit: number, doomed?: (die: number, pose: Pose) => boolean): Motion {
  const apart = new Map<number, V3>();
  const all = bodies.map((b, n): Dyn => {
    const still = b.still === true;
    const d: Dyn = {
      shape: b.shape, n, still, im: still ? 0 : 1 / b.shape.mass, p: [...b.pos], q: [...b.quat], v: [...b.velocity], w: [...b.spin],
      r: new Float64Array(9), ii: new Float64Array(9), pts: new Float64Array(b.shape.core.length), free: world.boxes.map(() => false), quiet: 0, feet: 0, lastHit: -1,
    };
    place(d);
    return d;
  });
  const moving = all.filter((d) => !d.still);
  const steps = Math.round(limit / STEP);
  const frames = new Float32Array((Math.floor(steps / KEEP) + 1) * moving.length * 7);
  const impacts: Impact[] = [];
  let count = 0;
  const keep = (): void => {
    moving.forEach((d, i) => {
      frames.set(d.p, (count * moving.length + i) * 7);
      frames.set(d.q, (count * moving.length + i) * 7 + 3);
    });
    count++;
  };
  const { edge } = world;
  const sides: readonly (readonly [V3, number])[] = [[[1, 0, 0], edge.x0], [[-1, 0, 0], -edge.x1], [[0, 1, 0], edge.y0], [[0, -1, 0], -edge.y1]];
  keep();
  for (let s = 1; s <= steps; s++) {
    const t = s * STEP;
    const cs: Contact[] = [];
    for (const d of moving) {
      d.v[2] -= GRAVITY * STEP;
      const before = cs.length;
      const deep = plane(d, "table", [0, 0, 1], 0, cs);
      d.feet = cs.length - before;
      // Contre la table seulement, le frottement de roulement calme le dé.
      if (d.feet > 0) for (const c of [0, 1, 2] as const) d.w[c] *= 1 - 2.2 * STEP;
      d.p[2] += deep * 0.4;
      for (const [n, o] of sides) {
        const e = plane(d, "edge", n, o, cs) * 0.4;
        d.p[0] += n[0] * e;
        d.p[1] += n[1] * e;
      }
      world.boxes.forEach((b, i) => {
        const gaps = [b.x0 - d.p[0], d.p[0] - b.x1, b.y0 - d.p[1], d.p[1] - b.y1];
        const g = Math.max(...gaps);
        if (g > d.shape.reach) d.free[i] = true;
        if (!d.free[i] || g > d.shape.reach + 0.2 || g < -0.6) return;
        const side = gaps.indexOf(g);
        const [n, o]: [V3, number] = side === 0 ? [[-1, 0, 0], -b.x0] : side === 1 ? [[1, 0, 0], b.x1] : side === 2 ? [[0, -1, 0], -b.y0] : [[0, 1, 0], b.y1];
        const e = plane(d, "edge", n, o, cs) * 0.4;
        d.p[0] += n[0] * e;
        d.p[1] += n[1] * e;
      });
    }
    for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) if (!(all[i]!.still && all[j]!.still)) pair(all[i]!, all[j]!, apart, cs);
    solve(cs);
    // Un choc par dé et par 25 ms, le plus fort.
    for (const c of cs) {
      if (c.want <= 0) continue;
      const speed = c.want / BOUNCE[c.on];
      const who = c.a.still ? c.b! : c.a;
      if (t - who.lastHit < 0.025) continue;
      who.lastHit = t;
      impacts.push({ t, on: c.on, die: moving.indexOf(who), strength: Math.min(1, speed / 26) });
    }
    let calm = true;
    for (const d of moving) {
      for (const c of [0, 1, 2] as const) d.p[c] += d.v[c] * STEP;
      const [x, y, z, w] = d.q;
      const h = STEP / 2;
      const [a, b, e] = d.w;
      const q: [number, number, number, number] = [x + h * (a * w + b * z - e * y), y + h * (b * w + e * x - a * z), z + h * (e * w + a * y - b * x), w - h * (a * x + b * y + e * z)];
      const l = 1 / Math.hypot(q[0], q[1], q[2], q[3]);
      d.q = [q[0] * l, q[1] * l, q[2] * l, q[3] * l];
      place(d);
      const still = Math.hypot(d.v[0], d.v[1], d.v[2]) < 0.35 && Math.hypot(a, b, e) < 0.35;
      d.quiet = still ? d.quiet + 1 : 0;
      const long = d.feet >= 3 ? CALM : POISED;
      if (d.quiet < long) calm = false;
      else if (d.quiet === long && doomed?.(moving.indexOf(d), { pos: d.p, quat: d.q }) === true) return { frames, count, impacts, settled: false };
    }
    if (s % KEEP === 0) keep();
    if (calm) return { frames: frames.subarray(0, count * moving.length * 7), count, impacts, settled: true };
  }
  return { frames, count, impacts, settled: false };
}
