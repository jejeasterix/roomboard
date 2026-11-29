// OH45 (#14, #19, #22) : Rapporteur. Point d'accroche : le centre. Demi-cercle au-dessus de la base (angles de `angle`
// à `angle + 180`, sens des maths) ou cercle entier. Marque : degrés entiers depuis `angle`. Bords : l'arc et la base.
import { worldToScreen } from "../engine/camera";
import { MIN_GRID_PX } from "../engine/render/grid-paint";
import {
  GUIDE_REACH_IN_PX, TARGET_PX, angleOf, arcWorld, baseInstrument, dirOf, normDeg, normalOf, screenPath, toWorld,
  type Edge, type Geo, type HitShape, type Instrument, type KindDef, type PaintPart, type PaintView, type Pt,
} from "./model";
import { arcPoints, closedArcPoints, sectorPoints } from "./trace";
import { angleLabel, mmToWorld } from "./units";

export const PROTRACTOR_MM = 60;
export const MARK_RADIUS = 0.72;
const RING_PX = 32;
const HANDLE_R_PX = TARGET_PX / 2;
const HANDLE_DRAW_PX = 10;
const TICK_PX = { 1: 7, 5: 11, 10: 16 } as const;
const RAD = Math.PI / 180;
const INNER_LABEL_PX = 46;
const MARK_CLEAR_PX = 58;

/** Rayon où s'arrête la ligne de la marque : avant la rangée de chiffres intérieurs, jamais en deçà de la poignée. */
export const markEndRadius = (R: number, zoom: number): number => Math.max(MARK_RADIUS * R + HANDLE_DRAW_PX / zoom, R - MARK_CLEAR_PX / zoom);

const spanOf = (i: Instrument): number => (i.half ? 180 : 360);
const centerOf = (i: Instrument): Pt => [i.x, i.y];
const at = (i: Instrument, deg: number, r: number): Pt => {
  const [dx, dy] = dirOf(i.angle + deg);
  return [i.x + r * dx, i.y + r * dy];
};
export const markOf = (i: Instrument): Pt => at(i, i.mark, MARK_RADIUS * i.size);

function edges(i: Instrument, _geo: Geo): Edge[] {
  const from = normDeg(i.angle);
  const arc: Edge = { kind: "arc", id: `${i.id}:arc`, c: centerOf(i), r: i.size, from, to: from + spanOf(i) };
  if (!i.half) return [arc];
  return [arc, { kind: "segment", id: `${i.id}:base`, a: toWorld(i, -i.size, 0), b: toWorld(i, i.size, 0), n: normalOf(i.angle) }];
}

function hitShapes(i: Instrument, geo: Geo): HitShape[] {
  const z = geo.zoom;
  const band = GUIDE_REACH_IN_PX / z;
  const outer = i.size - band;
  const inner = Math.max(0, outer - RING_PX / z);
  const a0 = i.angle;
  const span = spanOf(i);
  const ring = [...arcWorld(centerOf(i), outer, a0, a0 + span), ...arcWorld(centerOf(i), inner, a0, a0 + span).reverse()];
  const d = i.half && inner > 0 ? Math.asin(Math.min(1, band / inner)) / RAD : 0;
  const body = arcWorld(centerOf(i), inner, a0 + d, a0 + span - d);
  return [
    { zone: "mark", kind: "disc", c: markOf(i), r: HANDLE_R_PX / z },
    { zone: "rotate", kind: "poly", pts: ring },
    { zone: "body", kind: "poly", pts: body },
  ];
}

function paint(i: Instrument, view: PaintView): PaintPart[] {
  const { camera: cam, dpr, zoom } = view;
  const span = spanOf(i);
  const R = i.size;
  const outline = arcWorld(centerOf(i), R, i.angle, i.angle + span);
  const out: PaintPart[] = [{ tag: "path", d: screenPath(cam, outline, true, false, dpr), cls: "body" }];
  const step = R * zoom * RAD >= MIN_GRID_PX ? 1 : 5 * R * zoom * RAD >= MIN_GRID_PX ? 5 : 10;
  const last = i.half ? 180 : 359;
  for (let deg = 0; deg <= last; deg += step) {
    const len = deg % 10 === 0 ? TICK_PX[10] : deg % 5 === 0 ? TICK_PX[5] : TICK_PX[1];
    out.push({ tag: "path", d: screenPath(cam, [at(i, deg, R), at(i, deg, R - len / zoom)], false, false, dpr), cls: "tick" });
    if (deg % 10 !== 0) continue;
    for (const [value, r] of [[deg, R - 30 / zoom], [(span - deg) % 360, R - INNER_LABEL_PX / zoom]] as const) {
      const [wx, wy] = at(i, deg, r);
      const [x, y] = worldToScreen(cam, wx, wy);
      out.push({ tag: "text", x, y, text: String(value), rotate: 90 - (i.angle + deg), cls: "label" });
    }
  }
  out.push({ tag: "path", d: screenPath(cam, [centerOf(i), at(i, i.mark, markEndRadius(R, zoom))], false, false, dpr), cls: "mark" });
  out.push({ tag: "path", d: screenPath(cam, arcWorld(markOf(i), HANDLE_DRAW_PX / zoom, 0, 360, 15), true, false, dpr), cls: "handle" });
  for (const e of edges(i, view)) {
    if (e.id !== view.guidedEdge) continue;
    const line = e.kind === "segment" ? [e.a, e.b] : arcWorld(e.c, e.r, e.from, e.to);
    out.push({ tag: "path", d: screenPath(cam, line, false, false, dpr), cls: "edge-guided" });
  }
  if (view.chosen) out.push({ tag: "path", d: screenPath(cam, outline, true, false, dpr), cls: "outline" });
  return out;
}

export const PROTRACTOR: KindDef = {
  kind: "protractor",
  label: "Rapporteur",
  create: (b, scale, prefs) => baseInstrument("protractor", b, mmToWorld(scale, PROTRACTOR_MM), prefs),
  edges,
  hitShapes,
  measure: (i, _scale, zone) => (zone === "rotate" ? angleLabel(Math.round(normDeg(i.angle)) % 360) : angleLabel(i.mark)),
  adjust(i, dir) {
    return { ...i, mark: i.half ? Math.min(180, Math.max(0, i.mark + dir)) : normDeg(i.mark + dir) };
  },
  drag(i0, zone, _from, to) {
    if (zone !== "mark") return i0;
    const rel = normDeg(angleOf(to[0] - i0.x, to[1] - i0.y) - i0.angle);
    const mark = i0.half ? (rel <= 180 ? rel : rel > 270 ? 0 : 180) : rel;
    return { ...i0, mark: Math.round(mark) % 360 };
  },
  trace(i, geo) {
    if (i.mark === 0) return null;
    const a0 = i.angle;
    const a1 = i.angle + i.mark;
    const c = centerOf(i);
    if (i.shape === "sector") return sectorPoints(c, i.size, a0, a1, geo.zoom);
    if (i.shape === "closed-arc") return closedArcPoints(c, i.size, a0, a1, geo.zoom);
    return arcPoints(c, i.size, a0, a1, geo.zoom);
  },
  paint,
};
