// OH45 (#14, #19, #23, #24) : Compas. Point d'accroche : la pointe sèche. La mine est à `size` le long de u ; la
// charnière au-dessus du milieu des branches ; la tête au-dessus de la charnière. Aucun bord ne guide le Stylo : le
// compas trace par son crayon (la couche accumule l'angle, `arcOfSweep`) ou par Entrée (le cercle).
import {
  TARGET_PX, arcWorld, baseInstrument, dirOf, normDeg, screenPath, toWorld,
  type Geo, type HitShape, type Instrument, type InstrumentScale, type KindDef, type PaintPart, type PaintView, type Pt,
} from "./model";
import { arcPoints, circlePoints } from "./trace";
import { lengthLabel, mmToWorld } from "./units";

export const COMPASS_DEFAULT_MM = 40;
export const COMPASS_MIN_MM = 5;
export const COMPASS_MAX_MM = 400;
const HINGE_MIN_PX = 64;
const R_PX = TARGET_PX / 2;
const DRAW_PX = 8;

export const clampRadius = (r: number, scale: InstrumentScale): number => Math.min(mmToWorld(scale, COMPASS_MAX_MM), Math.max(mmToWorld(scale, COMPASS_MIN_MM), r));
export const pencilOf = (i: Instrument): Pt => toWorld(i, i.size, 0);
const rise = (i: Instrument, geo: Geo): number => Math.max(i.size * 0.5, HINGE_MIN_PX / geo.zoom);
export const hingeOf = (i: Instrument, geo: Geo): Pt => toWorld(i, i.size / 2, -rise(i, geo));
export const headOf = (i: Instrument, geo: Geo): Pt => toWorld(i, i.size / 2, -rise(i, geo) - TARGET_PX / geo.zoom);

/** Écart d'angle signé de `prev` à `next`, dans ]−180, 180] : la couche l'ajoute à chaque mouvement du crayon. */
export const sweepStep = (prev: number, next: number): number => {
  const d = normDeg(next - prev + 180) - 180;
  return d === -180 ? 180 : d;
};

/** Arc tracé par le crayon depuis l'angle de départ de `i0` ; un tour ou plus : le cercle, fermé, en un seul trait. */
export function arcOfSweep(i0: Instrument, sweep: number, zoom: number): number[] | null {
  if (Math.abs(sweep) < 1) return null;
  const s = Math.max(-360, Math.min(360, sweep));
  return arcPoints([i0.x, i0.y], i0.size, i0.angle, i0.angle + s, zoom);
}

function hitShapes(i: Instrument, geo: Geo): HitShape[] {
  const r = R_PX / geo.zoom;
  return [
    { zone: "point", kind: "disc", c: [i.x, i.y], r },
    { zone: "pencil", kind: "disc", c: pencilOf(i), r },
    { zone: "hinge", kind: "disc", c: hingeOf(i, geo), r },
    { zone: "head", kind: "disc", c: headOf(i, geo), r },
  ];
}

function paint(i: Instrument, view: PaintView): PaintPart[] {
  const { camera: cam, dpr, zoom } = view;
  const p: Pt = [i.x, i.y];
  const h = hingeOf(i, view);
  const disc = (c: Pt): string => screenPath(cam, arcWorld(c, DRAW_PX / zoom, 0, 360, 15), true, false, dpr);
  const out: PaintPart[] = [
    { tag: "path", d: screenPath(cam, [p, h, pencilOf(i)], false, false, dpr), cls: "mark" },
    { tag: "path", d: screenPath(cam, [h, headOf(i, view)], false, false, dpr), cls: "mark" },
    { tag: "path", d: disc(p), cls: "handle" },
    { tag: "path", d: disc(h), cls: "handle" },
    { tag: "path", d: disc(headOf(i, view)), cls: "handle" },
    { tag: "path", d: disc(pencilOf(i)), cls: "handle" },
  ];
  if (view.chosen) out.push({ tag: "path", d: screenPath(cam, [p, pencilOf(i)], false, false, dpr), cls: "outline" });
  return out;
}

export const COMPASS: KindDef = {
  kind: "compass",
  label: "Compas",
  create: (b, scale, prefs) => baseInstrument("compass", b, mmToWorld(scale, COMPASS_DEFAULT_MM), prefs),
  edges: () => [],
  hitShapes,
  measure: (i, scale) => lengthLabel(i.size, scale),
  adjust(i, dir, scale) {
    const step = scale.unit === "cases" && scale.cell !== null ? scale.cell : mmToWorld(scale, 5);
    return { ...i, size: clampRadius(i.size + dir * step, scale) };
  },
  drag(i0, zone, from, to, ctx) {
    if (zone !== "hinge") return i0;
    const [ux, uy] = dirOf(i0.angle);
    const r = clampRadius(i0.size + 2 * ((to[0] - from[0]) * ux + (to[1] - from[1]) * uy), ctx.scale);
    const m = ctx.magnet(i0.x + r * ux, i0.y + r * uy);
    if (m === null) return { ...i0, size: r };
    const dx = m[0] - i0.x;
    const dy = m[1] - i0.y;
    return { ...i0, size: clampRadius(Math.hypot(dx, dy), ctx.scale), angle: normDeg((Math.atan2(-dy, dx) * 180) / Math.PI) };
  },
  trace: (i, geo) => circlePoints([i.x, i.y], i.size, geo.zoom),
  paint,
};
