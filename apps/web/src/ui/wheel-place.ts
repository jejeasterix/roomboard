// OT88 : place de la grande roue sur le tableau, sans DOM : le plus grand disque qui ne couvre aucune zone prise.
import type { Box } from "./island-place";
import type { WindowRect } from "./tool-window";

export interface Disc {
  /** Centre et rayon, en px du tableau. */
  readonly x: number;
  readonly y: number;
  readonly r: number;
}
/** Vide gardé autour du disque (px). */
export const DISC_GAP = 8;
const STEP = 8;
/** Rayons tenus pour égaux au plus grand : le disque se met alors au milieu de la place libre. */
const NEAR = 0.985;

export function largestDisc(area: Box, zones: readonly WindowRect[]): Disc {
  const room = (x: number, y: number): number => {
    let r = Math.min(x, area.w - x, y, area.h - y);
    for (const z of zones) r = Math.min(r, Math.hypot(Math.max(z.x - x, 0, x - z.x - z.w), Math.max(z.y - y, 0, y - z.y - z.h)));
    return r;
  };
  const spots: Disc[] = [];
  for (let y = STEP; y < area.h; y += STEP) for (let x = STEP; x < area.w; x += STEP) spots.push({ x, y, r: room(x, y) });
  const best = spots.reduce((a, s) => Math.max(a, s.r), 0);
  const good = spots.filter((s) => s.r >= best * NEAR);
  if (best <= 0) return { x: area.w / 2, y: area.h / 2, r: 0 };
  const mean = (of: (s: Disc) => number): number => good.reduce((a, s) => a + of(s), 0) / good.length;
  const [mx, my] = [mean((s) => s.x), mean((s) => s.y)];
  const at = good.reduce((a, s) => (Math.hypot(s.x - mx, s.y - my) < Math.hypot(a.x - mx, a.y - my) ? s : a));
  return { ...at, r: Math.max(0, at.r - DISC_GAP) };
}
