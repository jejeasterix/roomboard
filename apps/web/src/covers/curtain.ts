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

const clamp = (v: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, v));

/** La vue en unités de page. */
export function viewWorld(cam: Camera, view: Bounds): Bounds {
  const [x0, y0] = screenToWorld(cam, view.x0, view.y0);
  const [x1, y1] = screenToWorld(cam, view.x1, view.y1);
  return { x0, y0, x1, y1 };
}

/** Cadre du rideau en px de la scène, chaque bord ramené dans la vue : jamais nul, vide (largeur ou hauteur nulle) quand
 *  rien n'est couvert. Les poignées s'y posent : elles restent montées et saisissables même rideau tiré au bord (F1). */
export function curtainFrame(c: CurtainView, cam: Camera, view: Bounds): Bounds {
  const sx = (v: number | null, d: number): number => clamp(v === null ? d : worldToScreen(cam, v, 0)[0], view.x0, view.x1);
  const sy = (v: number | null, d: number): number => clamp(v === null ? d : worldToScreen(cam, 0, v)[1], view.y0, view.y1);
  const x0 = sx(c.left, view.x0);
  const y0 = sy(c.top, view.y0);
  return { x0, y0, x1: Math.max(x0, sx(c.right, view.x1)), y1: Math.max(y0, sy(c.bottom, view.y1)) };
}

/** Rectangle couvert en px de la scène ; bord absent = bord de la vue ; vide : null (la garde ne refuse rien). */
export function coveredRect(c: CurtainView, cam: Camera, view: Bounds): Bounds | null {
  const r = curtainFrame(c, cam, view);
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

/** Bord posé en `world` (unités de page), ramené dans `within` (la vue en unités de page, F1) s'il est donné, puis arrêté
 *  au bord opposé s'il existe. */
export function dragEdge(c: CurtainView, edge: Edge, world: number, within?: Bounds): CurtainView {
  const inView = (v: number): number => (within === undefined ? v : vertical(edge) ? clamp(v, within.y0, within.y1) : clamp(v, within.x0, within.x1));
  const lim = (v: number): number => {
    if (edge === "top" && c.bottom !== null) return Math.min(v, c.bottom);
    if (edge === "bottom" && c.top !== null) return Math.max(v, c.top);
    if (edge === "left" && c.right !== null) return Math.min(v, c.right);
    if (edge === "right" && c.left !== null) return Math.max(v, c.left);
    return v;
  };
  return { ...c, [edge]: lim(inView(world)) };
}

/** Position du bord en unités de page ; absent : le bord de la vue. */
export function edgeWorld(c: CurtainView, edge: Edge, cam: Camera, view: Bounds): number {
  const v = c[edge];
  if (v !== null) return v;
  const w = viewWorld(cam, view);
  return edge === "top" ? w.y0 : edge === "bottom" ? w.y1 : edge === "left" ? w.x0 : w.x1;
}

/** Pas du clavier : `px` d'écran le long de l'axe du bord, arrêté au bord de la vue (F1 : ↓ répété s'y arrête). */
export function stepEdge(c: CurtainView, edge: Edge, px: number, cam: Camera, view: Bounds): CurtainView {
  return dragEdge(c, edge, edgeWorld(c, edge, cam, view) + px / cam.zoom, viewWorld(cam, view));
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
  // Un bord à un bord de la vue, ou au-delà (F1 : rideau tiré jusqu'au bout), garde sa poignée `inset` en dedans ; deux
  // bords parallèles plus proches qu'une poignée (rideau vide ou mince) écartent les leurs : chacune reste à portée.
  const inside = (v: number, lo: number, hi: number): number => (v <= lo ? lo + inset : v >= hi ? hi - inset : v);
  const pair = (a: number, b: number, lo: number, hi: number): readonly [number, number] => {
    const [p, q] = [inside(a, lo, hi), inside(b, lo, hi)];
    if (q - p >= HANDLE_PX) return [p, q];
    const m = clamp((p + q) / 2, lo + inset + half, hi - inset - half);
    return [m - half, m + half];
  };
  const [near, far] = vertical(edge) ? pair(r.y0, r.y1, view.y0, view.y1) : pair(r.x0, r.x1, view.x0, view.x1);
  const line = edge === "top" || edge === "left" ? near : far;
  const [lo, hi] = vertical(edge) ? [r.x0 + half, r.x1 - half] : [r.y0 + half, r.y1 - half];
  const mid = (lo + hi) / 2;
  // Le long du bord, la poignée reste entière dans la vue (rideau vide collé à un bord : `lo` > `hi`).
  const along = (t: number): number => (vertical(edge) ? clamp(t, view.x0 + half, view.x1 - half) : clamp(t, view.y0 + half, view.y1 - half));
  const at = (t: number) => (vertical(edge) ? { x: along(t), y: line } : { x: line, y: along(t) });
  const free = (t: number): boolean => {
    const p = at(t);
    return !obstacles.some((o) => crosses({ x: p.x - half, y: p.y - half, w: HANDLE_PX, h: HANDLE_PX }, o));
  };
  const first = (): { readonly x: number; readonly y: number } | null => {
    for (let d = 0; mid - d >= lo || mid + d <= hi; d += GRAB_PX) {
      if (mid + d <= hi && free(mid + d)) return at(mid + d);
      if (d > 0 && mid - d >= lo && free(mid - d)) return at(mid - d);
    }
    return null;
  };
  const found = first();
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
