// OT76 : un jet entier, calculé avant d'être montré. Les valeurs sont déjà tirées (`rollDice`) : le mouvement est calculé
// sans numéro, puis chaque dé est dessiné tourné d'une des rotations qui le superposent à lui-même, choisie pour que la
// face qui finira dessus porte la valeur tirée. Rien n'est corrigé en fin de jet. Un mouvement qui finit mal (de travers,
// sur un autre, hors de l'écran, sous une fenêtre, trop long) est jeté sans être vu ; un autre part d'un autre hasard.
import { randomInt, type RandomSource } from "../random";
import type { DieKind } from "./kinds";
import { FRAME, simulate, type Body, type Impact, type Pose, type Rect } from "./physics";
import { mulQuat, norm, rotate, shapeOf, type Quat, type V3 } from "./shapes";
export type { Impact, Pose, Rect };

/** Table vue de dessus, centrée sur l'écran, y vers le haut ; `px` : pixels CSS par unité. L'œil est décalé vers le bas :
 *  la table se confond avec l'écran et le côté avant des dés se voit. */
export interface TableView {
  readonly w: number;
  readonly h: number;
  readonly px: number;
  readonly eye: V3;
}
/** `free` : part de l'écran que ni barre ni fenêtre ne couvre. */
export function tableFor(cssW: number, cssH: number, kinds: readonly DieKind[], free = 1): TableView {
  // Peu de dés : plus gros, pour le fond de la salle ; beaucoup, ou un écran encombré : de la place pour rouler.
  const room = kinds.reduce((a, k) => a + shapeOf(k).reach ** 2, 0);
  const px = Math.max(24, (Math.min(cssW, cssH, 0.9 * Math.sqrt(cssW * cssH * free)) * 0.168) / room ** 0.25);
  const [w, h] = [cssW / px, cssH / px];
  const high = 2.5 * Math.max(h, w * 0.62);
  return { w, h, px, eye: [0, -0.32 * high, high] };
}
/** Point de la table où l'on voit `p`. */
export function project(t: TableView, p: V3): { x: number; y: number } {
  const k = t.eye[2] / (t.eye[2] - p[2]);
  return { x: t.eye[0] + (p[0] - t.eye[0]) * k, y: t.eye[1] + (p[1] - t.eye[1]) * k };
}
/** Contour vu d'un dé, en unités de la table. */
export function outline(t: TableView, kind: DieKind, pose: Pose): Rect {
  const s = shapeOf(kind);
  const box = { x0: Infinity, y0: Infinity, x1: -Infinity, y1: -Infinity };
  for (let i = 0; i < s.core.length / 3; i++) {
    const v = rotate(pose.quat, s.vertex(i));
    const p = project(t, [v[0] + pose.pos[0], v[1] + pose.pos[1], v[2] + pose.pos[2]]);
    box.x0 = Math.min(box.x0, p.x - s.round);
    box.x1 = Math.max(box.x1, p.x + s.round);
    box.y0 = Math.min(box.y0, p.y - s.round);
    box.y1 = Math.max(box.y1, p.y + s.round);
  }
  return box;
}
const meets = (a: Rect, b: Rect): boolean => a.x1 > b.x0 && a.x0 < b.x1 && a.y1 > b.y0 && a.y0 < b.y1;

/** Numéro lu sur un dé dans cette pose. */
export function topFace(kind: DieKind, quat: Quat): number {
  let [best, at] = [-Infinity, 0];
  shapeOf(kind).reads.forEach((r, i) => {
    const z = rotate(quat, r.axis)[2];
    if (z > best) [best, at] = [z, i];
  });
  return at + 1;
}

export interface Launch {
  /** Main : point de la table d'où partent les dés. */
  readonly from: { readonly x: number; readonly y: number };
  /** Vitesse du doigt au lâcher, unités par seconde ; absente : un lancer vers le plus de place. */
  readonly velocity?: { readonly x: number; readonly y: number };
  /** Un dé posé qui saute sur place ou presque. */
  readonly hop?: boolean;
}
export interface ThrowRequest {
  /** `start` : pose déjà vue à l'écran (dé posé, dé tenu) ; le jet en part sans saut. */
  readonly dice: readonly { readonly kind: DieKind; readonly face: number; readonly start?: Pose }[];
  readonly still?: readonly { readonly kind: DieKind; readonly pose: Pose }[];
  readonly table: TableView;
  readonly boxes: readonly Rect[];
  /** Places à laisser libres à l'arrêt (le bandeau du résultat), que les dés traversent. */
  readonly keep?: readonly Rect[];
  readonly launch: Launch;
  readonly random: RandomSource;
}
export interface ThrowPlan {
  readonly frames: Float32Array;
  readonly dice: readonly { readonly kind: DieKind; readonly face: number; readonly turn: Quat; readonly eased: boolean }[];
  readonly duration: number;
  readonly impacts: readonly Impact[];
  /** Mouvements calculés, celui-ci compris. */
  readonly tries: number;
}

const SHORTEST = 1.4;
const LONGEST = 3.2;
const MAX_TRIES = 90;
/** Temps mis, en plein vol, à passer de la pose vue à la rotation du jet. */
const EASE = 0.18;
const NONE: Quat = [0, 0, 0, 1];
const FLAT = Math.cos(Math.PI / 400);

/** Nombres de 0 à 1 tirés d'une seule graine (mulberry32) : un jet se rejoue à l'identique. */
function dealer(seed: number): (a: number, b: number) => number {
  let s = seed >>> 0;
  return (a, b) => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return a + (b - a) * (((t ^ (t >>> 14)) >>> 0) / 2 ** 32);
  };
}
const slerpFromNone = (q: Quat, t: number): Quat => {
  const s: Quat = q[3] < 0 ? [-q[0], -q[1], -q[2], -q[3]] : q;
  const half = Math.acos(Math.min(1, s[3]));
  if (half < 1e-6) return s;
  const k = Math.sin(half * t) / Math.sin(half);
  return [s[0] * k, s[1] * k, s[2] * k, Math.cos(half * t)];
};

/** Pose d'un dé du jet à l'instant `t`, numéros compris. */
export function poseAt(p: ThrowPlan, die: number, t: number): Pose {
  const n = p.dice.length;
  const last = p.frames.length / (n * 7) - 1;
  const at = Math.min(last, Math.max(0, t / FRAME));
  const i = Math.floor(at);
  const k = at - i;
  const f = p.frames;
  const a = (i * n + die) * 7;
  const b = (Math.min(last, i + 1) * n + die) * 7;
  const mix = (c: number): number => f[a + c]! + (f[b + c]! - f[a + c]!) * k;
  const same = f[a + 3]! * f[b + 3]! + f[a + 4]! * f[b + 4]! + f[a + 5]! * f[b + 5]! + f[a + 6]! * f[b + 6]! < 0 ? -1 : 1;
  const q = [3, 4, 5, 6].map((c) => f[a + c]! * (1 - k) + f[b + c]! * same * k);
  const l = Math.hypot(...q);
  const d = p.dice[die]!;
  const ease = d.eased ? Math.min(1, t / EASE) : 1;
  const body: Quat = [q[0]! / l, q[1]! / l, q[2]! / l, q[3]! / l];
  return { pos: [mix(0), mix(1), mix(2)], quat: mulQuat(body, slerpFromNone(d.turn, ease * ease * (3 - 2 * ease))) };
}

/** Places des dés tenus dans la main : en rond sans se toucher, autour de `at` ramené dans la table. */
export function handful(table: TableView, kinds: readonly DieKind[], at: { readonly x: number; readonly y: number }, turn: number): { x: number; y: number }[] {
  const n = kinds.length;
  const wide = Math.max(...kinds.map((k) => shapeOf(k).reach)) + 0.05;
  const ring = n === 1 ? 0 : wide / Math.sin(Math.PI / n);
  const [mx, my] = [Math.max(0, table.w / 2 - ring - wide - 0.4), Math.max(0, table.h / 2 - ring - wide - 0.4)];
  const [x, y] = [Math.min(mx, Math.max(-mx, at.x)), Math.min(my, Math.max(-my, at.y))];
  return kinds.map((_, i) => ({ x: x + ring * Math.cos(turn + (i * 2 * Math.PI) / n), y: y + ring * Math.sin(turn + (i * 2 * Math.PI) / n) }));
}

/** Dé `i` tourné de `angle` dans la main, chacun autour de son axe. */
export function tumble(q: Quat, i: number, angle: number): Quat {
  const a = norm([Math.cos(i * 2.4), Math.sin(i * 2.4), 0.5 + 0.3 * Math.cos(i)]);
  const s = Math.sin(angle / 2);
  return norm4(mulQuat([a[0] * s, a[1] * s, a[2] * s, Math.cos(angle / 2)], q));
}

function bodies(r: ThrowRequest, pick: (a: number, b: number) => number): Body[] {
  const { table, launch } = r;
  const { from } = launch;
  let dir: readonly [number, number];
  let speed: number;
  const v = launch.velocity;
  const hand = v === undefined ? 0 : Math.hypot(v.x, v.y);
  if (v !== undefined && hand > 1) {
    speed = Math.min(30, Math.max(5, hand));
    dir = [v.x / hand, v.y / hand];
  } else {
    // Vers un point de la table, plutôt loin.
    let [tx, ty] = [0, 0];
    for (let i = 0; i < 4; i++) {
      const [x, y] = [pick(-table.w / 2, table.w / 2), pick(-table.h / 2, table.h / 2)];
      if (Math.hypot(x - from.x, y - from.y) > Math.hypot(tx - from.x, ty - from.y) || i === 0) [tx, ty] = [x, y];
    }
    const l = Math.max(0.01, Math.hypot(tx - from.x, ty - from.y));
    dir = [(tx - from.x) / l, (ty - from.y) / l];
    speed = launch.hop === true ? pick(5, 9) : Math.min(24, Math.max(13, l * 2.4)) * pick(0.85, 1.15);
  }
  const hands = handful(table, r.dice.map((d) => d.kind), from, pick(0, 2 * Math.PI));
  return r.dice.map((d, i): Body => {
    const shape = shapeOf(d.kind);
    const quat = norm4([pick(-1, 1), pick(-1, 1), pick(-1, 1), pick(-1, 1)]);
    const pose: Pose = d.start ?? { pos: [hands[i]!.x, hands[i]!.y, pick(4.2, 5.6)], quat };
    const k = speed * pick(0.85, 1.15);
    const turn = launch.hop === true ? pick(7, 13) : pick(8, 18);
    // Roulé dans le sens du lancer, plus un tour au hasard.
    const extra = norm([pick(-1, 1), pick(-1, 1), pick(-1, 1)]);
    return {
      shape,
      ...pose,
      velocity: [dir[0] * k + pick(-1.5, 1.5), dir[1] * k + pick(-1.5, 1.5), pose.pos[2] < 2 ? pick(11, 14) : pick(-3, 3)],
      spin: [-dir[1] * k * 0.6 + extra[0] * turn, dir[0] * k * 0.6 + extra[1] * turn, extra[2] * turn],
    };
  });
}
const norm4 = (q: Quat): Quat => {
  const l = Math.hypot(...q);
  return l < 1e-6 ? NONE : [q[0] / l, q[1] / l, q[2] / l, q[3] / l];
};

/** Cherche un jet valable, un mouvement par tour : l'appelant rend la main ou renonce entre deux. null : aucun trouvé. */
export function* throwTries(r: ThrowRequest): Generator<undefined, ThrowPlan | null> {
  const { table } = r;
  const still = (r.still ?? []).map((s): Body => ({ shape: shapeOf(s.kind), ...s.pose, velocity: [0, 0, 0], spin: [0, 0, 0], still: true }));
  // Bords un peu en retrait : le haut d'un dé posé contre un bord reste à l'écran.
  const tall = 2 * Math.max(...r.dice.map((d) => shapeOf(d.kind).height));
  const k = 1 - tall / table.eye[2];
  const lift = (tall * -table.eye[1]) / table.eye[2];
  const edge: Rect = { x0: (-table.w / 2) * k, x1: (table.w / 2) * k, y0: (-table.h / 2) * k, y1: (table.h / 2) * k - lift };
  const n = r.dice.length;
  /** Posé à plat sur la table, tout entier à l'écran, à côté des fenêtres. */
  const lands = (i: number, pose: Pose): boolean => {
    const { kind } = r.dice[i]!;
    const s = shapeOf(kind);
    if (rotate(pose.quat, s.reads[topFace(kind, pose.quat) - 1]!.axis)[2] < FLAT || Math.abs(pose.pos[2] - s.height) > 0.015) return false;
    const seen = outline(table, kind, pose);
    return seen.x0 >= -table.w / 2 && seen.x1 <= table.w / 2 && seen.y0 >= -table.h / 2 && seen.y1 <= table.h / 2 && ![...r.boxes, ...(r.keep ?? [])].some((b) => meets(seen, b));
  };
  for (let tries = 1; tries <= MAX_TRIES; tries++) {
    if (tries > 1) yield;
    const pick = dealer(randomInt(2 ** 32, r.random));
    const m = simulate({ edge, boxes: r.boxes }, [...bodies(r, pick), ...still], LONGEST, (i, pose) => !lands(i, pose));
    const duration = (m.count - 1) * FRAME;
    if (!m.settled || duration < (r.launch.hop === true ? 0.7 : SHORTEST)) continue;
    const dice: ThrowPlan["dice"][number][] = [];
    for (let i = 0; i < n; i++) {
      const d = r.dice[i]!;
      const at = ((m.count - 1) * n + i) * 7;
      const f = m.frames.subarray(at, at + 7);
      const pose: Pose = { pos: [f[0]!, f[1]!, f[2]!], quat: [f[3]!, f[4]!, f[5]!, f[6]!] };
      if (!lands(i, pose)) break;
      const top = topFace(d.kind, pose.quat);
      const fits = shapeOf(d.kind).turns.filter((t) => t.to[d.face - 1] === top - 1);
      const turn = d.start === undefined ? fits[Math.floor(pick(0, fits.length))]! : fits.reduce((a, b) => (Math.abs(b.q[3]) > Math.abs(a.q[3]) ? b : a));
      dice.push({ kind: d.kind, face: d.face, turn: turn.q, eased: d.start !== undefined });
    }
    if (dice.length === n) return { frames: m.frames.slice(), dice, duration, impacts: m.impacts, tries };
  }
  return null;
}

/** Le même calcul d'un seul trait. */
export function planThrow(r: ThrowRequest): ThrowPlan | null {
  const tries = throwTries(r);
  for (;;) {
    const next = tries.next();
    if (next.done === true) return next.value;
  }
}
