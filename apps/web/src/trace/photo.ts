// OH17 (O18) : géométrie de la Photo d'une zone, outil de la séance (rien n'est écrit avant le choix d'une destination).
// Cadre en px de la scène ; l'image est peinte par le chemin vectoriel de l'écran (`engine.paintMagnified`, même peintre
// que l'export en PDF et les miniatures de pages), à `PHOTO_SCALE` px par px de la scène.
import type { Bounds, Matrix } from "../core/api";
import { screenToWorld, type Camera } from "../engine/camera";
import { OBJECT_BAR_GAP } from "../ui/island-place";

export interface PhotoFrame { readonly x: number; readonly y: number; readonly w: number; readonly h: number }
export interface View { readonly w: number; readonly h: number }

/** Plus petit côté du cadre (px de la scène) : un tap ne prend pas une photo d'un point. */
export const PHOTO_MIN = 24;
/** Pas des flèches (px de la scène). */
export const PHOTO_STEP = 10;
/** Deux pixels d'image par pixel de la scène : nette sur un écran à 200 % (comme « Cette page », `PAGE_IMAGE_SCALE`). */
export const PHOTO_SCALE = 2;
/** Grand côté de l'image borné : 4096 px, sous la limite des toiles des trois moteurs. */
export const PHOTO_MAX_SIDE = 4096;
/** « Sur cette page » : la photo se pose décalée de 24 px de la scène, pour qu'on la voie au-dessus de la zone. */
export const PHOTO_SHIFT = 24;

const clamp = (v: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, v));

export function dragFrame(a: readonly [number, number], b: readonly [number, number], view: View): PhotoFrame {
  const x0 = clamp(Math.min(a[0], b[0]), 0, view.w);
  const y0 = clamp(Math.min(a[1], b[1]), 0, view.h);
  const x1 = clamp(Math.max(a[0], b[0]), 0, view.w);
  const y1 = clamp(Math.max(a[1], b[1]), 0, view.h);
  return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
}

export function fullFrame(view: View): PhotoFrame {
  return { x: 0, y: 0, w: view.w, h: view.h };
}

/** Cadre déplacé de (dx, dy), gardé dans la scène. */
export function moveFrame(f: PhotoFrame, dx: number, dy: number, view: View): PhotoFrame {
  return { ...f, x: clamp(f.x + dx, 0, Math.max(0, view.w - f.w)), y: clamp(f.y + dy, 0, Math.max(0, view.h - f.h)) };
}

/** Flèches : déplacent ; Maj+flèches : → et ↓ agrandissent, ← et ↑ réduisent. Null : touche non prise. */
export function frameKey(f: PhotoFrame, key: string, shift: boolean, view: View): PhotoFrame | null {
  const d = key === "ArrowRight" ? [1, 0] : key === "ArrowLeft" ? [-1, 0] : key === "ArrowDown" ? [0, 1] : key === "ArrowUp" ? [0, -1] : null;
  if (d === null) return null;
  if (!shift) return moveFrame(f, d[0]! * PHOTO_STEP, d[1]! * PHOTO_STEP, view);
  return {
    ...f,
    w: clamp(f.w + d[0]! * PHOTO_STEP, Math.min(PHOTO_MIN, f.w), view.w - f.x),
    h: clamp(f.h + d[1]! * PHOTO_STEP, Math.min(PHOTO_MIN, f.h), view.h - f.y),
  };
}

export function isPhotoFrame(f: PhotoFrame): boolean {
  return f.w >= PHOTO_MIN && f.h >= PHOTO_MIN;
}

/** Taille de l'image en pixels et échelle (px d'image par px de la scène). */
export function photoPixels(f: PhotoFrame): { readonly w: number; readonly h: number; readonly scale: number } {
  const scale = Math.min(PHOTO_SCALE, PHOTO_MAX_SIDE / Math.max(f.w, f.h, 1));
  return { w: Math.max(1, Math.round(f.w * scale)), h: Math.max(1, Math.round(f.h * scale)), scale };
}

export function worldFrame(f: PhotoFrame, cam: Camera): Bounds {
  const [x0, y0] = screenToWorld(cam, f.x, f.y);
  const [x1, y1] = screenToWorld(cam, f.x + f.w, f.y + f.h);
  return { x0, y0, x1, y1 };
}

/** Matrice d'une image de `px` pixels posée sur `world` (même taille que la zone), décalée de `shift` (unités du monde). */
export function photoPlacement(world: Bounds, px: { readonly w: number; readonly h: number }, shift: number): Matrix {
  return [(world.x1 - world.x0) / px.w, 0, 0, (world.y1 - world.y0) / px.h, world.x0 + shift, world.y0 + shift];
}

/** Écart entre le cadre et la barre des choix, et marge au bord de la scène (px) : celui de la barre de l'élément. */
const BAR_GAP = OBJECT_BAR_GAP;

/** Coin haut gauche de la barre des choix (px de la scène) : calée sur le bord gauche du cadre (centrée, elle débordait sur
 *  le panneau d'options à gauche de la scène), sous le cadre, sinon au-dessus, sinon dans son bas. */
export function barSpot(f: PhotoFrame, bar: View, view: View): { readonly x: number; readonly y: number } {
  const x = clamp(f.x, BAR_GAP, Math.max(BAR_GAP, view.w - bar.w - BAR_GAP));
  const below = f.y + f.h + BAR_GAP;
  if (below + bar.h + BAR_GAP <= view.h) return { x, y: below };
  const above = f.y - BAR_GAP - bar.h;
  if (above >= BAR_GAP) return { x, y: above };
  return { x, y: Math.max(BAR_GAP, f.y + f.h - bar.h - BAR_GAP) };
}
