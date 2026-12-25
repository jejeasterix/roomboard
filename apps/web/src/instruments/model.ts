// OH45 (DA-1 ; cadrage #1, #5, #10, #13, #14, #18) : modèle pur des instruments. Ni DOM ni moteur : géométrie en
// unités de la page, angles en degrés dans le sens des maths (inverse des aiguilles à l'écran, y vers le bas).
// Repère local d'un instrument : origine au point d'accroche (x, y), u = dirOf(angle), v = u tourné d'un quart de tour
// vers le bas de l'écran ; à 0°, u et v sont les axes de la page.
import { worldToScreen, type Camera } from "../engine/camera";
import { alignLine, lineWidthPx } from "../engine/render/grid-paint";
import { ROTATE_STEP_DEG, rotateAngle } from "../engine/tools/handles";

export type InstrumentKind = "ruler" | "set-square" | "protractor" | "compass";
export const INSTRUMENT_KIND_LIST: readonly InstrumentKind[] = Object.freeze(["ruler", "set-square", "protractor", "compass"]);
export type Pt = readonly [number, number];
export type SquareShape = "45" | "30-60";
export type TraceShape = "arc" | "sector" | "closed-arc";
export type MeasureUnit = "cm" | "cases";

export interface Instrument {
  readonly id: string;
  readonly kind: InstrumentKind;
  readonly page: string;
  /** Point d'accroche (pivot), unités de la page : zéro de la règle, sommet de l'angle droit, centre, pointe sèche. */
  readonly x: number;
  readonly y: number;
  /** Degrés, sens des maths, [0, 360). */
  readonly angle: number;
  /** Mesure principale, unités de la page : longueur, petit côté, rayon. */
  readonly size: number;
  /** Bord marqué (Entrée), index dans `edges()`. */
  readonly edge: number;
  readonly square: SquareShape;
  readonly half: boolean;
  /** Rapporteur : marque en degrés entiers. */
  readonly mark: number;
  readonly shape: TraceShape;
  /** null : l'unité de la page. */
  readonly unit: MeasureUnit | null;
}
export interface InstrumentPrefs {
  readonly snap: boolean;
  readonly square: SquareShape;
  readonly half: boolean;
  readonly shape: TraceShape;
  readonly unit: MeasureUnit | null;
}
export const DEFAULT_PREFS: InstrumentPrefs = Object.freeze({ snap: true, square: "45", half: true, shape: "arc", unit: null });
export interface InstrumentScale { readonly unit: MeasureUnit; readonly perMm: number; readonly cell: number | null }
export interface Geo { readonly zoom: number; readonly scale: InstrumentScale }
export type Edge =
  | { readonly kind: "segment"; readonly id: string; readonly a: Pt; readonly b: Pt; readonly n: Pt }
  | { readonly kind: "arc"; readonly id: string; readonly c: Pt; readonly r: number; readonly from: number; readonly to: number };
export interface EdgeHit { readonly instrument: string; readonly edge: Edge; readonly distance: number }
export type Zone = "body" | "rotate" | "end-a" | "end-b" | "mark" | "hinge" | "pencil" | "head" | "point";
export type HitShape =
  | { readonly zone: Zone; readonly kind: "poly"; readonly pts: readonly Pt[] }
  | { readonly zone: Zone; readonly kind: "disc"; readonly c: Pt; readonly r: number };
export interface DragCtx extends Geo {
  readonly snap: boolean;
  /** Aimant de la grille (`magnet.ts`) ; null : rien n'accroche. */
  magnet(x: number, y: number): Pt | null;
}
export interface PaintView extends Geo {
  readonly camera: Camera;
  readonly dpr: number;
  readonly chosen: boolean;
  /** Id du bord éclairé (trait guidé en cours), ou null. */
  readonly guidedEdge: string | null;
}
export type PaintClass = "body" | "tick" | "label" | "handle" | "edge-guided" | "outline" | "mark";
export type PaintPart =
  | { readonly tag: "path"; readonly d: string; readonly cls: PaintClass }
  | { readonly tag: "text"; readonly x: number; readonly y: number; readonly text: string; readonly rotate: number; readonly cls: PaintClass };
export interface PoseBase { readonly id: string; readonly page: string; readonly at: Pt }
export interface KindDef {
  readonly kind: InstrumentKind;
  readonly label: string;
  create(b: PoseBase, scale: InstrumentScale, prefs: InstrumentPrefs): Instrument;
  /** Bords qui guident le Stylo (#10) ; id `${instrument.id}:<nom>`. */
  edges(i: Instrument, geo: Geo): readonly Edge[];
  hitShapes(i: Instrument, geo: Geo): readonly HitShape[];
  /** Texte de la bulle (#19) ; `zone` : la zone du geste en cours, null au repos ou au clavier. */
  measure(i: Instrument, scale: InstrumentScale, zone: Zone | null): string;
  /** + et − (#30). */
  adjust(i: Instrument, dir: 1 | -1, scale: InstrumentScale): Instrument;
  /** Zones propres à la sorte ; corps, pointe et poignées de rotation sont communs (`dragInstrument`). */
  drag?(i0: Instrument, zone: Zone, from: Pt, to: Pt, ctx: DragCtx): Instrument;
  /** Entrée : points monde x, y, p ; null : rien à tracer. */
  trace(i: Instrument, geo: Geo): readonly number[] | null;
  paint(i: Instrument, view: PaintView): readonly PaintPart[];
}

/** Bande de capture d'un bord (#10), px d'écran : 16 dedans, 24 dehors. */
export const GUIDE_REACH_IN_PX = 16;
export const GUIDE_REACH_OUT_PX = 24;
/** Cible minimale d'une zone de prise (#5). */
export const TARGET_PX = 48;
/** Calage (#18) : à moins de 3° d'un multiple de 15°. */
export const SNAP_TOLERANCE_DEG = 3;
/** Priorité d'un appui (#5) : poignée ou pastille, puis bout, puis corps (la bande de tracé est laissée à la page). */
export const ZONE_PRIORITY: Readonly<Record<Zone, number>> = Object.freeze({ rotate: 0, mark: 0, hinge: 0, pencil: 0, head: 0, point: 0, "end-a": 1, "end-b": 1, body: 2 });

const RAD = Math.PI / 180;
export const normDeg = (a: number): number => ((a % 360) + 360) % 360;
export const dirOf = (deg: number): Pt => [Math.cos(deg * RAD), -Math.sin(deg * RAD)];
export const normalOf = (deg: number): Pt => {
  const [ux, uy] = dirOf(deg);
  return [-uy, ux];
};
/** Angle (sens des maths) de la direction (dx, dy) de la page. */
export const angleOf = (dx: number, dy: number): number => normDeg((Math.atan2(-dy, dx) * 180) / Math.PI);

export function toWorld(i: Pick<Instrument, "x" | "y" | "angle">, lu: number, lv: number): Pt {
  const [ux, uy] = dirOf(i.angle);
  return [i.x + lu * ux - lv * uy, i.y + lu * uy + lv * ux];
}
export function toLocal(i: Pick<Instrument, "x" | "y" | "angle">, x: number, y: number): Pt {
  const [ux, uy] = dirOf(i.angle);
  const dx = x - i.x;
  const dy = y - i.y;
  return [dx * ux + dy * uy, -dx * uy + dy * ux];
}
export function localRect(i: Pick<Instrument, "x" | "y" | "angle">, u0: number, v0: number, u1: number, v1: number): Pt[] {
  return [toWorld(i, u0, v0), toWorld(i, u1, v0), toWorld(i, u1, v1), toWorld(i, u0, v1)];
}
/** Points d'un arc de centre `c` (monde), de `from` à `to` degrés (sens des maths), un point tous les `stepDeg`. */
export function arcWorld(c: Pt, r: number, from: number, to: number, stepDeg = 2): Pt[] {
  const n = Math.max(1, Math.ceil(Math.abs(to - from) / stepDeg));
  const out: Pt[] = [];
  for (let k = 0; k <= n; k++) {
    const [dx, dy] = dirOf(from + ((to - from) * k) / n);
    out.push([c[0] + r * dx, c[1] + r * dy]);
  }
  return out;
}

export function baseInstrument(kind: InstrumentKind, b: PoseBase, size: number, prefs: InstrumentPrefs): Instrument {
  return { id: b.id, kind, page: b.page, x: b.at[0], y: b.at[1], angle: 0, size, edge: 0, square: prefs.square, half: prefs.half, mark: 0, shape: prefs.shape, unit: prefs.unit };
}

export function snapAngle(deg: number, on: boolean): number {
  const a = normDeg(deg);
  if (!on) return a;
  const k = Math.round(a / ROTATE_STEP_DEG) * ROTATE_STEP_DEG;
  return Math.abs(a - k) <= SNAP_TOLERANCE_DEG ? normDeg(k) : a;
}

/** Écart signé au bord (positif dehors) et vrai si le point tombe dans l'étendue du bord. */
export function edgeOffset(e: Edge, x: number, y: number): { readonly d: number; readonly within: boolean } {
  if (e.kind === "segment") {
    const bx = e.b[0] - e.a[0];
    const by = e.b[1] - e.a[1];
    const len2 = bx * bx + by * by;
    const t = len2 === 0 ? 0 : ((x - e.a[0]) * bx + (y - e.a[1]) * by) / len2;
    return { d: (x - e.a[0]) * e.n[0] + (y - e.a[1]) * e.n[1], within: t >= 0 && t <= 1 };
  }
  const rel = normDeg(angleOf(x - e.c[0], y - e.c[1]) - e.from);
  return { d: Math.hypot(x - e.c[0], y - e.c[1]) - e.r, within: rel <= e.to - e.from + 1e-9 };
}

/** Projection bornée à la longueur du bord (#10). */
export function projectOn(e: Edge, x: number, y: number): Pt {
  if (e.kind === "segment") {
    const bx = e.b[0] - e.a[0];
    const by = e.b[1] - e.a[1];
    const len2 = bx * bx + by * by;
    const t = len2 === 0 ? 0 : Math.min(1, Math.max(0, ((x - e.a[0]) * bx + (y - e.a[1]) * by) / len2));
    return [e.a[0] + t * bx, e.a[1] + t * by];
  }
  const span = e.to - e.from;
  let rel = normDeg(angleOf(x - e.c[0], y - e.c[1]) - e.from);
  if (rel > span) rel = rel - span < 360 - rel ? span : 0;
  const [dx, dy] = dirOf(e.from + rel);
  return [e.c[0] + e.r * dx, e.c[1] + e.r * dy];
}

/** Bord le plus proche dans sa bande ; à égalité, le dernier de la liste (l'instrument du dessus). */
export function nearestEdge(list: readonly { readonly id: string; readonly edges: readonly Edge[] }[], x: number, y: number, reachIn: number, reachOut: number): EdgeHit | null {
  let best: EdgeHit | null = null;
  for (const it of list) {
    for (const edge of it.edges) {
      const { d, within } = edgeOffset(edge, x, y);
      if (!within || d < -reachIn || d > reachOut) continue;
      const distance = Math.abs(d);
      if (best === null || distance <= best.distance) best = { instrument: it.id, edge, distance };
    }
  }
  return best;
}

export function insidePoly(pts: readonly Pt[], x: number, y: number): boolean {
  let inside = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const [xi, yi] = pts[i]!;
    const [xj, yj] = pts[j]!;
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

export function zoneAt(shapes: readonly HitShape[], x: number, y: number): Zone | null {
  let best: Zone | null = null;
  for (const s of shapes) {
    const hit = s.kind === "disc" ? Math.hypot(x - s.c[0], y - s.c[1]) <= s.r : insidePoly(s.pts, x, y);
    if (hit && (best === null || ZONE_PRIORITY[s.zone] < ZONE_PRIORITY[best])) best = s.zone;
  }
  return best;
}

/** OT57 : (x, y) sur une zone de prise, ou à `reach` au plus (mêmes unités que les formes). */
export function nearShapes(shapes: readonly HitShape[], x: number, y: number, reach: number): boolean {
  const toSide = ([ax, ay]: Pt, [bx, by]: Pt): number => {
    const [dx, dy] = [bx - ax, by - ay];
    const len2 = dx * dx + dy * dy;
    const t = len2 === 0 ? 0 : Math.min(1, Math.max(0, ((x - ax) * dx + (y - ay) * dy) / len2));
    return Math.hypot(x - ax - t * dx, y - ay - t * dy);
  };
  return shapes.some((s) =>
    s.kind === "disc" ? Math.hypot(x - s.c[0], y - s.c[1]) <= s.r + reach : insidePoly(s.pts, x, y) || s.pts.some((p, i) => toSide(p, s.pts[(i + 1) % s.pts.length]!) <= reach));
}

/** Geste d'une zone, toujours depuis l'état de départ `i0` : corps et pointe déplacent (aimantés), poignée, tête et
 *  crayon tournent autour du point d'accroche (calés si `ctx.snap`) ; les autres zones vont à la sorte. */
export function dragInstrument(def: Pick<KindDef, "drag">, i0: Instrument, zone: Zone, from: Pt, to: Pt, ctx: DragCtx): Instrument {
  if (zone === "body" || zone === "point") {
    const nx = i0.x + to[0] - from[0];
    const ny = i0.y + to[1] - from[1];
    const [mx, my] = ctx.magnet(nx, ny) ?? [nx, ny];
    return { ...i0, x: mx, y: my };
  }
  if (zone === "rotate" || zone === "head" || zone === "pencil") {
    const turn = rotateAngle(i0.x, i0.y, from[0], from[1], to[0], to[1], false);
    return { ...i0, angle: snapAngle(i0.angle - turn, ctx.snap) };
  }
  return def.drag?.(i0, zone, from, to, ctx) ?? i0;
}

/** Deux doigts sur le même instrument (#13) : pivot au milieu des doigts, rotation et déplacement, aucun agrandissement. */
export function twoFinger(i0: Instrument, a0: Pt, b0: Pt, a1: Pt, b1: Pt, snap: boolean): Instrument {
  const m0: Pt = [(a0[0] + b0[0]) / 2, (a0[1] + b0[1]) / 2];
  const m1: Pt = [(a1[0] + b1[0]) / 2, (a1[1] + b1[1]) / 2];
  const turn = ((Math.atan2(b1[1] - a1[1], b1[0] - a1[0]) - Math.atan2(b0[1] - a0[1], b0[0] - a0[0])) * 180) / Math.PI;
  const angle = snapAngle(i0.angle - turn, snap);
  const t = (i0.angle - angle) * RAD;
  const dx = i0.x - m0[0];
  const dy = i0.y - m0[1];
  return { ...i0, angle, x: m1[0] + dx * Math.cos(t) - dy * Math.sin(t), y: m1[1] + dx * Math.sin(t) + dy * Math.cos(t) };
}

/** Netteté (design § 10) : coordonnée CSS d'un trait de `lineWidthPx(dpr)` px physiques posée sur la grille des pixels. */
export const crisp = (v: number, dpr: number): number => alignLine(v * dpr, lineWidthPx(dpr)) / dpr;
export const squareAngle = (deg: number): boolean => Math.abs(normDeg(deg) % 90) < 1e-9;

/** Chemin SVG en px d'écran de points monde ; `sharp` (angle multiple de 90°) : coordonnées posées par `crisp`. */
export function screenPath(cam: Camera, pts: readonly Pt[], closed: boolean, sharp: boolean, dpr: number): string {
  const parts = pts.map(([x, y], k) => {
    const [sx, sy] = worldToScreen(cam, x, y);
    const px = sharp ? crisp(sx, dpr) : sx;
    const py = sharp ? crisp(sy, dpr) : sy;
    return `${k === 0 ? "M" : "L"}${px.toFixed(2)} ${py.toFixed(2)}`;
  });
  return parts.join(" ") + (closed ? " Z" : "");
}

/** Marge intérieure (px d'écran) entre un chiffre de graduation et le bout de l'instrument. */
export const LABEL_END_PAD_PX = 14;

/** Abscisse d'un libellé de graduation : ramenée à l'intérieur des bouts, pour que « 0 » et le dernier chiffre ne soient pas mordus. */
export const padLabel = (at: number, len: number, zoom: number): number => {
  const pad = LABEL_END_PAD_PX / zoom;
  return Math.min(len - pad, Math.max(pad, at));
};

export interface Box { readonly x0: number; readonly y0: number; readonly x1: number; readonly y1: number }

/** Boîte englobante (mêmes unités que les formes) des zones d'un instrument. */
export function boxOfShapes(shapes: readonly HitShape[]): Box {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  const add = (x: number, y: number): void => { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); };
  for (const s of shapes) {
    if (s.kind === "poly") for (const [x, y] of s.pts) add(x, y);
    else { add(s.c[0] - s.r, s.c[1] - s.r); add(s.c[0] + s.r, s.c[1] + s.r); }
  }
  return { x0, y0, x1, y1 };
}

/** Centre (px d'écran) d'une bulle de mesure de w×h posée hors de la boîte `box` de l'instrument, à `gap` px : dessous
 *  d'abord (les graduations sont du côté haut au départ), sinon dessus, à droite, à gauche ; toujours dans `win`. */
export function bubbleSpot(box: Box, w: number, h: number, win: { readonly x: number; readonly y: number; readonly w: number; readonly h: number }, gap: number): Pt {
  const cl = (v: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, v));
  const cx = cl((box.x0 + box.x1) / 2, win.x + w / 2, win.x + win.w - w / 2);
  const cy = cl((box.y0 + box.y1) / 2, win.y + h / 2, win.y + win.h - h / 2);
  const fits = ([x, y]: Pt): boolean => x - w / 2 >= win.x && x + w / 2 <= win.x + win.w && y - h / 2 >= win.y && y + h / 2 <= win.y + win.h;
  const spots: Pt[] = [
    [cx, box.y1 + gap + h / 2],
    [cx, box.y0 - gap - h / 2],
    [box.x1 + gap + w / 2, cy],
    [box.x0 - gap - w / 2, cy],
  ];
  return spots.find(fits) ?? spots[0]!;
}
