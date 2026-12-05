/**
 * OH16 (cadrage § 6 bis, S5) : jeu de 30 traits d'essai de « Redresser les formes », générés à graine fixe (mêmes points
 * à chaque essai). Triplets x, y, pression en unités de page, comme `l.all` du Stylo au relâché. Lu par
 * `straighten.test.ts` (attendus au relâché et par « Convertir en forme ») et par l'essai navigateur (6 traits rejoués).
 */
import type { Pt } from "../core/shapes";

/** Résultat lisible d'une reconnaissance : forme et variante, ou « trait » (rien de reconnu). */
export type TraitOutcome = "ellipse-ronde" | "ellipse" | "rectangle-carre" | "rectangle" | "triangle" | "fleche" | "trait";

export interface Trait {
  readonly id: string;
  readonly label: string;
  /** Triplets x, y, pression (0,5), unités de page. */
  readonly points: readonly number[];
  /** Au relâché (Stylo, case cochée, zoom 1). */
  readonly auto: TraitOutcome;
  /** Par « Convertir en forme » (aucune taille minimale). */
  readonly convert: TraitOutcome;
}

/** mulberry32 : pseudo-aléatoire à graine fixe. */
export function seeded(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const STEP = 4;
const JITTER = 1.5;

/** Points denses le long d'une ligne brisée (pas de 4 unités), bougé de ±1,5 unité : la main ne trace jamais droit. */
function trace(path: readonly Pt[], seed: number, jitter = JITTER): number[] {
  const rnd = seeded(seed);
  const out: number[] = [];
  const push = (x: number, y: number): void => {
    out.push(x + (rnd() * 2 - 1) * jitter, y + (rnd() * 2 - 1) * jitter, 0.5);
  };
  for (let i = 0; i + 1 < path.length; i++) {
    const [ax, ay] = path[i]!;
    const [bx, by] = path[i + 1]!;
    const n = Math.max(1, Math.ceil(Math.hypot(bx - ax, by - ay) / STEP));
    for (let k = 0; k < n; k++) push(ax + ((bx - ax) * k) / n, ay + ((by - ay) * k) / n);
  }
  const last = path[path.length - 1]!;
  push(last[0], last[1]);
  return out;
}

/** Arc d'ellipse (centre, demi-axes, départ, balayage signé en radians), en ligne brisée fine ; `wobble` : bruit radial. */
function arc(cx: number, cy: number, rx: number, ry: number, start: number, sweep: number, wobble?: (t: number) => number): Pt[] {
  const n = Math.max(8, Math.ceil((Math.abs(sweep) * Math.max(rx, ry)) / STEP));
  const out: Pt[] = [];
  for (let k = 0; k <= n; k++) {
    const t = start + (sweep * k) / n;
    const f = 1 + (wobble?.(t) ?? 0);
    out.push([cx + rx * f * Math.cos(t), cy + ry * f * Math.sin(t)]);
  }
  return out;
}

const rotate = (pts: readonly Pt[], deg: number, c: Pt): Pt[] => {
  const a = (deg * Math.PI) / 180;
  const [cos, sin] = [Math.cos(a), Math.sin(a)];
  return pts.map(([x, y]) => [c[0] + (x - c[0]) * cos - (y - c[1]) * sin, c[1] + (x - c[0]) * sin + (y - c[1]) * cos]);
};

/** Bruit lisse : trois sinusoïdes de phases tirées, amplitude totale `amp`. */
function smoothNoise(seed: number, amp: number): (t: number) => number {
  const rnd = seeded(seed);
  const ph = [rnd(), rnd(), rnd()].map((p) => p * 2 * Math.PI);
  return (t) => (amp / 3) * (Math.sin(3 * t + ph[0]!) + Math.sin(5 * t + ph[1]!) + Math.sin(7 * t + ph[2]!));
}

/** Rectangle de coin (x, y), parcouru depuis `from` (0 : coin haut gauche ; 0,5 : milieu du côté haut), sens horaire ou non. */
function rectPath(x: number, y: number, w: number, h: number, from: number, clockwise: boolean): Pt[] {
  const c: Pt[] = [[x, y], [x + w, y], [x + w, y + h], [x, y + h]];
  const ring = clockwise ? c : [c[0]!, c[3]!, c[2]!, c[1]!];
  if (from === 0) return [...ring, ring[0]!];
  const a = ring[0]!;
  const b = ring[1]!;
  const mid: Pt = [a[0] + (b[0] - a[0]) * from, a[1] + (b[1] - a[1]) * from];
  return [mid, b, ring[2]!, ring[3]!, a, mid];
}

/** Carré à coins arrondis (rayon `r`), départ au milieu du côté haut, sens horaire. */
function roundedSquare(x: number, y: number, s: number, r: number): Pt[] {
  const q = Math.PI / 2;
  return [
    [x + s / 2, y],
    ...arc(x + s - r, y + r, r, r, -q, q),
    ...arc(x + s - r, y + s - r, r, r, 0, q),
    ...arc(x + r, y + s - r, r, r, q, q),
    ...arc(x + r, y + r, r, r, 2 * q, q),
    [x + s / 2, y],
  ];
}

/** Polygone régulier fermé (ou étoile : `inner` > 0), départ en haut. */
function regular(cx: number, cy: number, r: number, n: number, inner = 0): Pt[] {
  const out: Pt[] = [];
  const k = inner > 0 ? 2 * n : n;
  for (let i = 0; i <= k; i++) {
    const t = -Math.PI / 2 + (2 * Math.PI * i) / k;
    const rr = inner > 0 && i % 2 === 1 ? inner : r;
    out.push([cx + rr * Math.cos(t), cy + rr * Math.sin(t)]);
  }
  return out;
}

/** Flèche A→B, barbes de 25 % de la hampe à ±35° ; `closed` : pointe fermée A→B→C→D→B ; sinon A→B→C→B→D. */
function arrowPath(a: Pt, b: Pt, closed: boolean): Pt[] {
  const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const back = Math.atan2(a[1] - b[1], a[0] - b[0]);
  const barb = (deg: number): Pt => {
    const t = back + (deg * Math.PI) / 180;
    return [b[0] + 0.25 * len * Math.cos(t), b[1] + 0.25 * len * Math.sin(t)];
  };
  const c = barb(35);
  const d = barb(-35);
  return closed ? [a, b, c, d, b] : [a, b, c, b, d];
}

const Q = Math.PI / 2;

function heart(cx: number, cy: number, k: number): Pt[] {
  const out: Pt[] = [];
  for (let i = 0; i <= 160; i++) {
    const t = (2 * Math.PI * i) / 160;
    const x = 16 * Math.sin(t) ** 3;
    const y = 13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t);
    out.push([cx + k * x, cy - k * y]);
  }
  return out;
}

function spiral(cx: number, cy: number): Pt[] {
  const out: Pt[] = [];
  for (let t = 0; t <= 6 * Math.PI; t += 0.05) out.push([cx + (8 + 9 * t) * Math.cos(t), cy + (8 + 9 * t) * Math.sin(t)]);
  return out;
}

/** Boucles d'un « e » cursif répété (trochoïde) : trait ouvert qui se recoupe. */
function loops(x: number, y: number): Pt[] {
  const out: Pt[] = [];
  for (let t = 0; t <= 6 * Math.PI; t += 0.05) out.push([x + 22 * t - 40 * Math.sin(t), y + 40 * Math.cos(t)]);
  return out;
}

function sCurve(cx: number, cy: number, r: number): Pt[] {
  return [...arc(cx, cy - r, r, r, -0.2, -(3 * Q) - 0.4), ...arc(cx, cy + r, r, r, -Q, 3 * Q + 0.2)];
}

const T = (id: string, label: string, path: readonly Pt[], seed: number, auto: TraitOutcome, convert: TraitOutcome = auto, jitter = JITTER): Trait =>
  Object.freeze({ id, label, points: Object.freeze(trace(path, seed, jitter)), auto, convert });

/** Les 30 traits du cadrage (§ 6 bis, T30 ajouté par la revue de design) ; T01-T14 et T30 deviennent une forme, T15-T29 restent un trait (T25 : convertible). */
export const TRAITS: readonly Trait[] = Object.freeze([
  T("T01", "cercle propre Ø 200, départ en haut, sens horaire", arc(300, 300, 100, 100, -Q, 2 * Math.PI), 1, "ellipse-ronde"),
  T("T02", "cercle tremblé (bruit 4 %), fermeture qui dépasse de 10 %", arc(300, 300, 100, 100, 0.3, 2.2 * Math.PI, smoothNoise(2, 0.04)), 2, "ellipse-ronde"),
  T("T03", "ellipse 300 × 150", arc(300, 300, 150, 75, 0, 2 * Math.PI), 3, "ellipse"),
  T("T04", "cercle ouvert, écart 12 % du diamètre", arc(300, 300, 100, 100, -Q, 2 * Math.PI - 2 * Math.asin(0.12)), 4, "ellipse-ronde"),
  T("T05", "carré 200, coins arrondis (rayon 15 % du côté)", roundedSquare(200, 200, 200, 30), 5, "rectangle-carre"),
  T("T06", "rectangle 320 × 160", rectPath(100, 100, 320, 160, 0, true), 6, "rectangle"),
  T("T07", "rectangle sens inverse, départ au milieu d'un côté", rectPath(100, 100, 300, 180, 0.5, false), 7, "rectangle"),
  T("T08", "rectangle penché de 8°", rotate(rectPath(100, 100, 300, 170, 0, true), 8, [250, 185]), 8, "rectangle"),
  T("T09", "triangle équilatéral", regular(300, 300, 130, 3), 9, "triangle"),
  T("T10", "triangle rectangle", [[100, 100], [100, 320], [260, 320], [100, 100]], 10, "triangle"),
  T("T11", "triangle quelconque, départ qui dépasse", [[88, 318], [100, 300], [320, 280], [180, 120], [100, 300], [112, 298]], 11, "triangle"),
  T("T12", "flèche vers la droite, pointe A→B→C→B→D", arrowPath([100, 300], [360, 300], false), 12, "fleche"),
  T("T13", "flèche oblique vers le haut à gauche", arrowPath([380, 380], [160, 160], false), 13, "fleche"),
  T("T14", "flèche à pointe fermée (A→B→C→D→B)", arrowPath([100, 200], [360, 260], true), 14, "fleche"),
  T("T15", "ligne droite", [[100, 100], [350, 140]], 15, "trait"),
  T("T16", "zigzag à 5 pointes", [[100, 300], [125, 240], [150, 300], [175, 240], [200, 300], [225, 240], [250, 300], [275, 240], [300, 300], [325, 240], [350, 300]], 16, "trait"),
  T("T17", "spirale", spiral(300, 300), 17, "trait"),
  T("T18", "gribouillis en boucles (« e » cursif)", loops(100, 300), 18, "trait"),
  T("T19", "« S »", sCurve(300, 300, 60), 19, "trait"),
  T("T20", "arc en C de 270°", arc(300, 300, 100, 100, Q / 2, 3 * Q), 20, "trait"),
  T("T21", "coche", [[100, 260], [150, 310], [280, 150]], 21, "trait"),
  T("T22", "étoile à 5 branches", regular(300, 300, 130, 5, 52), 22, "trait"),
  T("T23", "pentagone", regular(300, 300, 130, 5), 23, "trait"),
  T("T24", "rectangle penché de 30°", rotate(rectPath(100, 100, 300, 150, 0, true), 30, [250, 175]), 24, "trait"),
  T("T25", "rond de 30 (un « o » écrit)", arc(300, 300, 15, 15, -Q, 2 * Math.PI), 25, "trait", "ellipse-ronde", 0.4),
  T("T26", "cœur", heart(300, 300, 9), 26, "trait"),
  T("T27", "losange (carré tourné de 45°)", rotate(rectPath(200, 200, 200, 200, 0, true), 45, [300, 300]), 27, "trait"),
  T("T28", "parallélogramme à angles de 70° et 110°", [[100, 300], [340, 300], [340 + 140 * Math.cos((70 * Math.PI) / 180), 300 - 140 * Math.sin((70 * Math.PI) / 180)], [100 + 140 * Math.cos((70 * Math.PI) / 180), 300 - 140 * Math.sin((70 * Math.PI) / 180)], [100, 300]], 28, "trait"),
  T("T29", "trapèze isocèle à angles de base de 70°", [[100, 300], [360, 300], [360 - 140 / Math.tan((70 * Math.PI) / 180), 160], [100 + 140 / Math.tan((70 * Math.PI) / 180), 160], [100, 300]], 29, "trait"),
  T("T30", "triangle dont la base penche de 2°", [[250, 100], [100, 300], [400, 300 + 300 * Math.tan((2 * Math.PI) / 180)], [250, 100]], 30, "triangle"),
]);
