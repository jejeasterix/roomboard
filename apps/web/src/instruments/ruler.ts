// OH45 (#5, #14, #19, #20, #24) : Règle. Point d'accroche : le zéro, au bout gauche du bord gradué. Repère local : u le
// long de la règle, v vers le bord lisse ; épaisseur max(2 cm, 80 px d'écran) : ≥ 48 px de corps entre les deux bandes
// de 16 px laissées au Stylo. Bords : gradué (v = 0, index 0) et lisse (v = T, index 1), tous deux guident le Stylo.
import { worldToScreen } from "../engine/camera";
import {
  GUIDE_REACH_IN_PX, TARGET_PX, arcWorld, baseInstrument, dirOf, localRect, normDeg, normalOf, padLabel, screenPath, squareAngle, toWorld,
  type Edge, type Geo, type HitShape, type Instrument, type InstrumentScale, type KindDef, type PaintPart, type PaintView, type Pt,
} from "./model";
import { segmentPoints } from "./trace";
import { angleLabel, lengthLabel, mmToWorld, ticksOf } from "./units";

export const RULER_DEFAULT_MM = 150;
export const RULER_MIN_MM = 30;
export const RULER_MAX_MM = 600;
export const RULER_THICK_MM = 20;
export const RULER_THICK_MIN_PX = 80;
const END_IN_PX = 36;
const END_OUT_PX = 12;
const HANDLE_R_PX = TARGET_PX / 2;
const HANDLE_DRAW_PX = 10;
const LABEL_PX = 28;
const TICK_PX: Readonly<Record<0 | 1 | 2, number>> = { 0: 16, 1: 11, 2: 7 };

export const thickness = (scale: InstrumentScale, zoom: number): number => Math.max(mmToWorld(scale, RULER_THICK_MM), RULER_THICK_MIN_PX / zoom);

/** Longueur bornée de 3 à 60 cm ; en cm, au mm près ; en cases, telle quelle (un pas = une case). */
export function clampLength(len: number, scale: InstrumentScale): number {
  const lo = mmToWorld(scale, RULER_MIN_MM);
  const hi = mmToWorld(scale, RULER_MAX_MM);
  const r = scale.unit === "cases" ? len : Math.round(len / scale.perMm) * scale.perMm;
  return Math.min(hi, Math.max(lo, r));
}

/** Poignée de rotation : au bout droit, côté lisse, hors du bout et des bandes. */
export function handleOf(i: Instrument, geo: Geo): Pt {
  const z = geo.zoom;
  return toWorld(i, i.size - (END_IN_PX + HANDLE_R_PX + 12) / z, thickness(geo.scale, z) - 30 / z);
}

const neg = ([x, y]: Pt): Pt => [-x, -y];

function edges(i: Instrument, geo: Geo): Edge[] {
  const T = thickness(geo.scale, geo.zoom);
  const n = normalOf(i.angle);
  return [
    { kind: "segment", id: `${i.id}:graduated`, a: toWorld(i, 0, 0), b: toWorld(i, i.size, 0), n: neg(n) },
    { kind: "segment", id: `${i.id}:smooth`, a: toWorld(i, 0, T), b: toWorld(i, i.size, T), n },
  ];
}

function hitShapes(i: Instrument, geo: Geo): HitShape[] {
  const z = geo.zoom;
  const T = thickness(geo.scale, z);
  const band = GUIDE_REACH_IN_PX / z;
  const L = i.size;
  return [
    { zone: "body", kind: "poly", pts: localRect(i, 0, band, L, T - band) },
    { zone: "end-a", kind: "poly", pts: localRect(i, -END_OUT_PX / z, band, END_IN_PX / z, T - band) },
    { zone: "end-b", kind: "poly", pts: localRect(i, L - END_IN_PX / z, band, L + END_OUT_PX / z, T - band) },
    { zone: "rotate", kind: "disc", c: handleOf(i, geo), r: HANDLE_R_PX / z },
  ];
}

function paint(i: Instrument, view: PaintView): PaintPart[] {
  const { camera: cam, dpr, zoom } = view;
  const sharp = squareAngle(i.angle);
  const T = thickness(view.scale, zoom);
  const L = i.size;
  const out: PaintPart[] = [{ tag: "path", d: screenPath(cam, localRect(i, 0, 0, L, T), true, sharp, dpr), cls: "body" }];
  for (const t of ticksOf(L, view.scale, zoom)) {
    out.push({ tag: "path", d: screenPath(cam, [toWorld(i, t.at, 0), toWorld(i, t.at, TICK_PX[t.level] / zoom)], false, sharp, dpr), cls: "tick" });
    if (t.label === null) continue;
    const [wx, wy] = toWorld(i, padLabel(t.at, L, zoom), LABEL_PX / zoom);
    const [x, y] = worldToScreen(cam, wx, wy);
    out.push({ tag: "text", x, y, text: t.label, rotate: -i.angle, cls: "label" });
  }
  for (const e of edges(i, view)) {
    if (e.kind === "segment" && e.id === view.guidedEdge) out.push({ tag: "path", d: screenPath(cam, [e.a, e.b], false, false, dpr), cls: "edge-guided" });
  }
  out.push({ tag: "path", d: screenPath(cam, arcWorld(handleOf(i, view), HANDLE_DRAW_PX / zoom, 0, 360, 15), true, false, dpr), cls: "handle" });
  if (view.chosen) out.push({ tag: "path", d: screenPath(cam, localRect(i, 0, 0, L, T), true, sharp, dpr), cls: "outline" });
  return out;
}

export const RULER: KindDef = {
  kind: "ruler",
  label: "Règle",
  create: (b, scale, prefs) => baseInstrument("ruler", b, mmToWorld(scale, RULER_DEFAULT_MM), prefs),
  edges,
  hitShapes,
  measure: (i, scale, zone) => (zone === "end-a" || zone === "end-b" ? lengthLabel(i.size, scale) : angleLabel(Math.round(normDeg(i.angle)) % 180)),
  adjust(i, dir, scale) {
    const step = scale.unit === "cases" && scale.cell !== null ? scale.cell : mmToWorld(scale, 10);
    return { ...i, size: clampLength(i.size + dir * step, scale) };
  },
  drag(i0, zone, from, to, ctx) {
    const [ux, uy] = dirOf(i0.angle);
    const dx = to[0] - from[0];
    const dy = to[1] - from[1];
    if (zone === "end-b") {
      const ex = i0.x + i0.size * ux + dx;
      const ey = i0.y + i0.size * uy + dy;
      const [mx, my] = ctx.magnet(ex, ey) ?? [ex, ey];
      return { ...i0, size: clampLength((mx - i0.x) * ux + (my - i0.y) * uy, ctx.scale) };
    }
    if (zone === "end-a") {
      const sx = i0.x + dx;
      const sy = i0.y + dy;
      const [mx, my] = ctx.magnet(sx, sy) ?? [sx, sy];
      const size = clampLength(i0.size - ((mx - i0.x) * ux + (my - i0.y) * uy), ctx.scale);
      const shift = i0.size - size;
      return { ...i0, x: i0.x + shift * ux, y: i0.y + shift * uy, size };
    }
    return i0;
  },
  trace(i, geo) {
    const e = edges(i, geo)[i.edge % 2]!;
    return e.kind === "segment" ? segmentPoints(e.a, e.b, geo.zoom) : null;
  },
  paint,
};
