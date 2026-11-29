// OH45 (#5, #14, #19, #21) : Équerre. Point d'accroche : le sommet de l'angle droit. Repère local : côté a (gradué) le
// long de u, côté b vers −v (au-dessus du côté a à 0°). 45° : côtés de `size` ; 30° et 60° : `size·√3` et `size`.
import { worldToScreen } from "../engine/camera";
import {
  GUIDE_REACH_IN_PX, TARGET_PX, arcWorld, baseInstrument, dirOf, normDeg, normalOf, padLabel, screenPath, squareAngle, toWorld,
  type Edge, type Geo, type HitShape, type Instrument, type KindDef, type PaintPart, type PaintView, type Pt,
} from "./model";
import { segmentPoints } from "./trace";
import { angleLabel, mmToWorld, ticksOf } from "./units";

export const SQUARE_45_MM = 100;
export const SQUARE_30_60_MM = 80;
const HANDLE_R_PX = TARGET_PX / 2;
const HANDLE_DRAW_PX = 10;
const LABEL_PX = 28;
const TICK_PX: Readonly<Record<0 | 1 | 2, number>> = { 0: 16, 1: 11, 2: 7 };

export const legsOf = (i: Instrument): readonly [number, number] => (i.square === "45" ? [i.size, i.size] : [i.size * Math.sqrt(3), i.size]);

/** Cercle inscrit, repère local : centre (r, −r). */
function incircle(i: Instrument): { readonly r: number; readonly c: Pt } {
  const [A, B] = legsOf(i);
  const r = (A + B - Math.hypot(A, B)) / 2;
  return { r, c: [r, -r] };
}

/** Poignée de rotation : sur la droite du centre inscrit au sommet aigu du côté a, aux 6/10. */
export function squareHandleOf(i: Instrument, _geo: Geo): Pt {
  const [A] = legsOf(i);
  const { c } = incircle(i);
  return toWorld(i, c[0] + 0.6 * (A - c[0]), c[1] + 0.6 * (0 - c[1]));
}

function edges(i: Instrument, _geo: Geo): Edge[] {
  const [A, B] = legsOf(i);
  const o = toWorld(i, 0, 0);
  const a = toWorld(i, A, 0);
  const b = toWorld(i, 0, -B);
  const [ux, uy] = dirOf(i.angle);
  const [vx, vy] = normalOf(i.angle);
  // Normale de l'hypoténuse, dehors : (B·u − A·v) / H dans le repère local (côté opposé au sommet de l'angle droit).
  const H = Math.hypot(A, B);
  const hn: Pt = [(B * ux - A * vx) / H, (B * uy - A * vy) / H];
  return [
    { kind: "segment", id: `${i.id}:leg-a`, a: o, b: a, n: [vx, vy] },
    { kind: "segment", id: `${i.id}:leg-b`, a: o, b, n: [-ux, -uy] },
    { kind: "segment", id: `${i.id}:hyp`, a, b, n: hn },
  ];
}

function hitShapes(i: Instrument, geo: Geo): HitShape[] {
  const [A, B] = legsOf(i);
  const { r, c } = incircle(i);
  const k = Math.max(0, (r - GUIDE_REACH_IN_PX / geo.zoom) / r);
  const inset = ([lu, lv]: Pt): Pt => toWorld(i, c[0] + k * (lu - c[0]), c[1] + k * (lv - c[1]));
  return [
    { zone: "body", kind: "poly", pts: [inset([0, 0]), inset([A, 0]), inset([0, -B])] },
    { zone: "rotate", kind: "disc", c: squareHandleOf(i, geo), r: HANDLE_R_PX / geo.zoom },
  ];
}

function paint(i: Instrument, view: PaintView): PaintPart[] {
  const { camera: cam, dpr, zoom } = view;
  const sharp = squareAngle(i.angle);
  const [A, B] = legsOf(i);
  const tri = [toWorld(i, 0, 0), toWorld(i, A, 0), toWorld(i, 0, -B)];
  const out: PaintPart[] = [{ tag: "path", d: screenPath(cam, tri, true, sharp, dpr), cls: "body" }];
  for (const t of ticksOf(A, view.scale, zoom)) {
    out.push({ tag: "path", d: screenPath(cam, [toWorld(i, t.at, 0), toWorld(i, t.at, -TICK_PX[t.level] / zoom)], false, sharp, dpr), cls: "tick" });
    if (t.label === null) continue;
    const [wx, wy] = toWorld(i, padLabel(t.at, A, zoom), -LABEL_PX / zoom);
    const [x, y] = worldToScreen(cam, wx, wy);
    out.push({ tag: "text", x, y, text: t.label, rotate: -i.angle, cls: "label" });
  }
  for (const e of edges(i, view)) {
    if (e.kind === "segment" && e.id === view.guidedEdge) out.push({ tag: "path", d: screenPath(cam, [e.a, e.b], false, false, dpr), cls: "edge-guided" });
  }
  out.push({ tag: "path", d: screenPath(cam, arcWorld(squareHandleOf(i, view), HANDLE_DRAW_PX / zoom, 0, 360, 15), true, false, dpr), cls: "handle" });
  if (view.chosen) out.push({ tag: "path", d: screenPath(cam, tri, true, sharp, dpr), cls: "outline" });
  return out;
}

export const SET_SQUARE: KindDef = {
  kind: "set-square",
  label: "Équerre",
  create: (b, scale, prefs) => baseInstrument("set-square", b, mmToWorld(scale, prefs.square === "45" ? SQUARE_45_MM : SQUARE_30_60_MM), prefs),
  edges,
  hitShapes,
  measure: (i) => angleLabel(Math.round(normDeg(i.angle)) % 360),
  adjust(i, _dir, scale) {
    const square = i.square === "45" ? "30-60" : "45";
    return { ...i, square, size: mmToWorld(scale, square === "45" ? SQUARE_45_MM : SQUARE_30_60_MM) };
  },
  trace(i, geo) {
    const e = edges(i, geo)[i.edge % 3]!;
    return e.kind === "segment" ? segmentPoints(e.a, e.b, geo.zoom) : null;
  },
  paint,
};
