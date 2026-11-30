// OH13 (DA-1 ; cadrage #3, #23, #26, H2-8) : géométrie du projecteur, sans DOM. Cadre en unités de page.
import { SPOT_SHADE, type Bounds, type SpotlightView } from "../core/api";
import { screenToWorld, worldToScreen, type Camera } from "../engine/camera";
import type { Rect } from "../ui/island-place";

export const SPOT_DEFAULT = 400;
export const SPOT_MIN = 40;
export const SPOT_FACTOR = 1.1;
export const SPOT_STEP_PX = 20;
export const SPOT_BIG_STEP_PX = 100;
const GRAB = 24;
/** F1 : cible de la poignée de déplacement (px). */
export const SPOT_MOVE_PX = 48;
/** F1 : le centre de la zone éclairée reste à cette distance (px d'écran) en dedans de la vue. */
export const SPOT_KEEP_PX = 32;
const clamp = (v: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, v));

export function newSpotlight(cam: Camera, viewW: number, viewH: number): SpotlightView {
  const [cx, cy] = screenToWorld(cam, viewW / 2, viewH / 2);
  return { shape: "round", x: cx - SPOT_DEFAULT / 2, y: cy - SPOT_DEFAULT / 2, w: SPOT_DEFAULT, h: SPOT_DEFAULT, shade: SPOT_SHADE.default };
}

export function spotScreen(s: SpotlightView, cam: Camera): Bounds {
  const [x0, y0] = worldToScreen(cam, s.x, s.y);
  const [x1, y1] = worldToScreen(cam, s.x + s.w, s.y + s.h);
  return { x0, y0, x1, y1 };
}

/** Poignée : rond, point à 45° en bas à droite ; rectangle, coin bas droit (#26). */
export function handleOf(s: SpotlightView, cam: Camera): readonly [number, number] {
  const b = spotScreen(s, cam);
  if (s.shape === "rect") return [b.x1, b.y1];
  const r = (b.x1 - b.x0) / 2;
  return [(b.x0 + b.x1) / 2 + r * Math.SQRT1_2, (b.y0 + b.y1) / 2 + r * Math.SQRT1_2];
}

function inside(s: SpotlightView, cam: Camera, x: number, y: number): boolean {
  const b = spotScreen(s, cam);
  if (s.shape === "rect") return x >= b.x0 && x <= b.x1 && y >= b.y0 && y <= b.y1;
  const r = (b.x1 - b.x0) / 2;
  return Math.hypot(x - (b.x0 + b.x1) / 2, y - (b.y0 + b.y1) / 2) <= r;
}

export function zoneAt(s: SpotlightView, cam: Camera, x: number, y: number): "inside" | "edge" | null {
  const [hx, hy] = handleOf(s, cam);
  if (Math.hypot(x - hx, y - hy) <= GRAB) return "edge";
  return inside(s, cam, x, y) ? "inside" : null;
}

/** Vrai dans l'ombre (hors de la zone éclairée) : l'écriture y est refusée (#17). */
export function shadedAt(s: SpotlightView, cam: Camera, x: number, y: number): boolean {
  return !inside(s, cam, x, y);
}

/** Déplacé de (dx, dy) unités de page ; `within` (unités de page, `spotBounds`) borne son centre (F1). */
export function moveBy(s: SpotlightView, dx: number, dy: number, within?: Bounds): SpotlightView {
  if (within === undefined) return { ...s, x: s.x + dx, y: s.y + dy };
  const cx = clamp(s.x + dx + s.w / 2, within.x0, within.x1);
  const cy = clamp(s.y + dy + s.h / 2, within.y0, within.y1);
  return { ...s, x: cx - s.w / 2, y: cy - s.h / 2 };
}

/** F1 : où peut aller le centre de la zone éclairée : la vue moins `SPOT_KEEP_PX`, en unités de page. */
export function spotBounds(cam: Camera, view: Bounds): Bounds {
  const [x0, y0] = screenToWorld(cam, view.x0 + SPOT_KEEP_PX, view.y0 + SPOT_KEEP_PX);
  const [x1, y1] = screenToWorld(cam, view.x1 - SPOT_KEEP_PX, view.y1 - SPOT_KEEP_PX);
  return { x0, y0, x1, y1 };
}

const crosses = (a: Rect, b: Rect): boolean => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

/** F1 : centre de la poignée de déplacement, au bord de la zone éclairée : le premier point entier dans la vue et libre des
 *  obstacles (px de la scène), diagonales d'abord (celle du bas à droite est à la poignée de taille), puis milieux des
 *  côtés ; aucun : le premier, ramené dans la vue (projecteur plus grand que la vue, ou sorti par la caméra). */
export function moveGripOf(s: SpotlightView, cam: Camera, view: Bounds, obstacles: readonly Rect[]): readonly [number, number] {
  const b = spotScreen(s, cam);
  const [cx, cy] = [(b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2];
  const [rx, ry] = [(b.x1 - b.x0) / 2, (b.y1 - b.y0) / 2];
  const d = s.shape === "rect" ? 1 : Math.SQRT1_2;
  const spots: readonly (readonly [number, number])[] = [
    [cx - rx * d, cy - ry * d],
    [cx + rx * d, cy - ry * d],
    [cx - rx * d, cy + ry * d],
    [cx, b.y0],
    [cx, b.y1],
    [b.x0, cy],
    [b.x1, cy],
  ];
  const half = SPOT_MOVE_PX / 2;
  const fits = ([x, y]: readonly [number, number]): boolean =>
    x - half >= view.x0 && x + half <= view.x1 && y - half >= view.y0 && y + half <= view.y1 &&
    !obstacles.some((o) => crosses({ x: x - half, y: y - half, w: SPOT_MOVE_PX, h: SPOT_MOVE_PX }, o));
  const hit = spots.find(fits);
  if (hit !== undefined) return hit;
  const [x, y] = spots[0]!;
  return [clamp(x, view.x0 + half, view.x1 - half), clamp(y, view.y0 + half, view.y1 - half)];
}

export function resizeTo(s: SpotlightView, wx: number, wy: number): SpotlightView {
  if (s.shape === "rect") return { ...s, w: Math.max(SPOT_MIN, wx - s.x), h: Math.max(SPOT_MIN, wy - s.y) };
  const cx = s.x + s.w / 2;
  const cy = s.y + s.h / 2;
  const d = Math.max(SPOT_MIN, 2 * Math.hypot(wx - cx, wy - cy));
  return { ...s, x: cx - d / 2, y: cy - d / 2, w: d, h: d };
}

export function scaleSpot(s: SpotlightView, f: number): SpotlightView {
  const r6 = (v: number): number => Math.round(v * 1e6) / 1e6;
  const w = r6(Math.max(SPOT_MIN, s.w * f));
  const h = r6(Math.max(SPOT_MIN, s.h * f));
  return { ...s, x: r6(s.x + (s.w - w) / 2), y: r6(s.y + (s.h - h) / 2), w, h };
}

export function resizeAxis(s: SpotlightView, dw: number, dh: number): SpotlightView {
  if (s.shape !== "rect") return s;
  return { ...s, w: Math.max(SPOT_MIN, s.w + dw), h: Math.max(SPOT_MIN, s.h + dh) };
}

export function toggleShape(s: SpotlightView): SpotlightView {
  if (s.shape === "round") return { ...s, shape: "rect" };
  const d = Math.min(s.w, s.h);
  return { ...s, shape: "round", x: s.x + (s.w - d) / 2, y: s.y + (s.h - d) / 2, w: d, h: d };
}

export function withShade(s: SpotlightView, v: number): SpotlightView {
  const r = Math.round(v * 20) / 20;
  return { ...s, shade: Math.min(SPOT_SHADE.max, Math.max(SPOT_SHADE.min, r)) };
}
