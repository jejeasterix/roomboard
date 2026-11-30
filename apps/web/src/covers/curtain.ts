// OH13 (DA-1 ; cadrage #2, #22, #25) : géométrie du rideau, sans DOM. Monde = unités de page ; écran = px de la scène.
import type { Bounds, CurtainView } from "../core/api";
import { screenToWorld, worldToScreen, type Camera } from "../engine/camera";
import type { Rect } from "../ui/island-place";

export type Edge = "top" | "bottom" | "left" | "right";
export const TAB_ORDER: readonly Edge[] = Object.freeze(["top", "right", "bottom", "left"]);
export const GRAB_PX = 24;
export const STEP_PX = 20;
export const BIG_STEP_PX = 100;
export const HANDLE_PX = 48;
export const EDGE_INSET_PX = 8;
export const FULL_CURTAIN: CurtainView = Object.freeze({ top: null, bottom: null, left: null, right: null });

const vertical = (e: Edge): boolean => e === "top" || e === "bottom";

/** Rectangle couvert en px de la scène ; bord absent = bord de la vue ; vide : null. */
export function coveredRect(c: CurtainView, cam: Camera, view: Bounds): Bounds | null {
  const sx = (v: number | null, d: number): number => (v === null ? d : worldToScreen(cam, v, 0)[0]);
  const sy = (v: number | null, d: number): number => (v === null ? d : worldToScreen(cam, 0, v)[1]);
  const r = {
    x0: Math.max(view.x0, sx(c.left, view.x0)),
    y0: Math.max(view.y0, sy(c.top, view.y0)),
    x1: Math.min(view.x1, sx(c.right, view.x1)),
    y1: Math.min(view.y1, sy(c.bottom, view.y1)),
  };
  return r.x1 > r.x0 && r.y1 > r.y0 ? r : null;
}

/** Bord sous (x, y) : à `GRAB_PX` au plus de sa ligne, n'importe où le long de la zone couverte. */
export function edgeAt(c: CurtainView, cam: Camera, view: Bounds, x: number, y: number): Edge | null {
  const r = coveredRect(c, cam, view);
  if (r === null) return null;
  const alongX = x >= r.x0 - GRAB_PX && x <= r.x1 + GRAB_PX;
  const alongY = y >= r.y0 - GRAB_PX && y <= r.y1 + GRAB_PX;
  if (alongX && Math.abs(y - r.y0) <= GRAB_PX) return "top";
  if (alongX && Math.abs(y - r.y1) <= GRAB_PX) return "bottom";
  if (alongY && Math.abs(x - r.x0) <= GRAB_PX) return "left";
  if (alongY && Math.abs(x - r.x1) <= GRAB_PX) return "right";
  return null;
}

/** Bord posé en `world` (unités de page), arrêté au bord opposé s'il existe. */
export function dragEdge(c: CurtainView, edge: Edge, world: number): CurtainView {
  const lim = (v: number): number => {
    if (edge === "top" && c.bottom !== null) return Math.min(v, c.bottom);
    if (edge === "bottom" && c.top !== null) return Math.max(v, c.top);
    if (edge === "left" && c.right !== null) return Math.min(v, c.right);
    if (edge === "right" && c.left !== null) return Math.max(v, c.left);
    return v;
  };
  return { ...c, [edge]: lim(world) };
}

/** Position du bord en unités de page ; absent : le bord de la vue. */
export function edgeWorld(c: CurtainView, edge: Edge, cam: Camera, view: Bounds): number {
  const v = c[edge];
  if (v !== null) return v;
  const [x0, y0] = screenToWorld(cam, view.x0, view.y0);
  const [x1, y1] = screenToWorld(cam, view.x1, view.y1);
  return edge === "top" ? y0 : edge === "bottom" ? y1 : edge === "left" ? x0 : x1;
}

/** Pas du clavier : `px` d'écran le long de l'axe du bord. */
export function stepEdge(c: CurtainView, edge: Edge, px: number, cam: Camera, view: Bounds): CurtainView {
  return dragEdge(c, edge, edgeWorld(c, edge, cam, view) + px / cam.zoom);
}

export function arrowStep(edge: Edge, key: string, big: boolean): number | null {
  const step = big ? BIG_STEP_PX : STEP_PX;
  if (vertical(edge)) return key === "ArrowDown" ? step : key === "ArrowUp" ? -step : null;
  return key === "ArrowRight" ? step : key === "ArrowLeft" ? -step : null;
}

const crosses = (a: Rect, b: Rect): boolean => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

/** Centre de la poignée du bord `edge` (#25) : au milieu de la partie visible du bord, glissée le long de lui jusqu'au
 *  premier endroit libre des obstacles ; un bord à l'écran garde sa poignée `EDGE_INSET_PX` en dedans. */
export function handleSpot(edge: Edge, r: Bounds, view: Bounds, obstacles: readonly Rect[]): { readonly x: number; readonly y: number } {
  const half = HANDLE_PX / 2;
  const inset = EDGE_INSET_PX + half;
  const line =
    edge === "top" ? (r.y0 <= view.y0 ? view.y0 + inset : r.y0)
    : edge === "bottom" ? (r.y1 >= view.y1 ? view.y1 - inset : r.y1)
    : edge === "left" ? (r.x0 <= view.x0 ? view.x0 + inset : r.x0)
    : r.x1 >= view.x1 ? view.x1 - inset : r.x1;
  const [lo, hi] = vertical(edge) ? [r.x0 + half, r.x1 - half] : [r.y0 + half, r.y1 - half];
  const mid = (lo + hi) / 2;
  const at = (t: number) => (vertical(edge) ? { x: t, y: line } : { x: line, y: t });
  const free = (t: number): boolean => {
    const p = at(t);
    return !obstacles.some((o) => crosses({ x: p.x - half, y: p.y - half, w: HANDLE_PX, h: HANDLE_PX }, o));
  };
  const along = (): { readonly x: number; readonly y: number } | null => {
    for (let d = 0; mid - d >= lo || mid + d <= hi; d += GRAB_PX) {
      if (mid + d <= hi && free(mid + d)) return at(mid + d);
      if (d > 0 && mid - d >= lo && free(mid - d)) return at(mid - d);
    }
    return null;
  };
  const found = along();
  if (found !== null) return found;
  // #25 : plus aucune place le long du bord du haut (îlots bout à bout) : la poignée descend sous eux.
  if (edge === "top") {
    let y = line;
    for (let again = true; again; ) {
      again = false;
      for (const o of obstacles) {
        if (crosses({ x: lo - half, y: y - half, w: hi - lo + HANDLE_PX, h: HANDLE_PX }, o) && o.y + o.h + inset > y) {
          y = o.y + o.h + inset;
          again = true;
        }
      }
    }
    if (y <= r.y1 - half) return { x: mid, y };
  }
  return at(mid);
}
