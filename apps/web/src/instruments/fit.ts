// OT36 (C24) : un instrument s'ouvre entier à l'écran, hors des barres ; plus grand que la place, il y est centré.
import { worldToScreen, type Camera } from "../engine/camera";
import type { Edge, HitShape, Pt } from "./model";

export interface ScreenRect { readonly x: number; readonly y: number; readonly w: number; readonly h: number }
/** Marge entre l'instrument et le bord de la place libre (px). */
export const FIT_GAP = 8;

/** Place libre d'une scène `area` : chaque barre ou panneau rogne le côté qui coûte le moins de surface. */
export function freeRect(area: { readonly w: number; readonly h: number }, bars: readonly ScreenRect[]): ScreenRect {
  let left = 0;
  let top = 0;
  let right = area.w;
  let bottom = area.h;
  for (const b of bars) {
    if (b.x >= right || b.x + b.w <= left || b.y >= bottom || b.y + b.h <= top) continue; // déjà hors de la place
    const h = Math.max(0, bottom - top);
    const w = Math.max(0, right - left);
    const cuts = [
      { lost: (b.y + b.h - top) * w, cut: (): void => void (top = b.y + b.h) },
      { lost: (bottom - b.y) * w, cut: (): void => void (bottom = b.y) },
      { lost: (b.x + b.w - left) * h, cut: (): void => void (left = b.x + b.w) },
      { lost: (right - b.x) * h, cut: (): void => void (right = b.x) },
    ];
    cuts.reduce((a, c) => (c.lost < a.lost ? c : a)).cut();
  }
  return { x: left, y: top, w: Math.max(0, right - left), h: Math.max(0, bottom - top) };
}

/** Décalage (unités de la page) qui met dans `free` tout ce qu'on voit et saisit de l'instrument ; trop grand pour elle,
 *  dans la scène `area` entière (centré dans une place étroite, il sortirait de l'écran). */
export function fitShift(camera: Camera, edges: readonly Edge[], hits: readonly HitShape[], free: ScreenRect, area: { readonly w: number; readonly h: number }): Pt {
  const xs: number[] = [];
  const ys: number[] = [];
  const point = (p: Pt, r = 0): void => {
    const [x, y] = worldToScreen(camera, p[0], p[1]);
    const k = r * camera.zoom;
    xs.push(x - k, x + k);
    ys.push(y - k, y + k);
  };
  for (const e of edges) {
    if (e.kind === "segment") {
      point(e.a);
      point(e.b);
    } else point(e.c, e.r);
  }
  for (const h of hits) {
    if (h.kind === "disc") point(h.c, h.r);
    else for (const p of h.pts) point(p);
  }
  if (xs.length === 0) return [0, 0];
  const axis = (lo: number, hi: number, freeAt: number, freeSpan: number, whole: number): number => {
    const [at, span] = hi - lo > freeSpan - 2 * FIT_GAP ? [0, whole] : [freeAt, freeSpan];
    if (hi - lo > span - 2 * FIT_GAP) return at + span / 2 - (lo + hi) / 2;
    return Math.max(0, at + FIT_GAP - lo) + Math.min(0, at + span - FIT_GAP - hi);
  };
  return [axis(Math.min(...xs), Math.max(...xs), free.x, free.w, area.w) / camera.zoom, axis(Math.min(...ys), Math.max(...ys), free.y, free.h, area.h) / camera.zoom];
}
