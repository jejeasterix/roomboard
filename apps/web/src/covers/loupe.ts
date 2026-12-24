// OH13 (DA-1 ; cadrage #24, #27, #28) : géométrie de la loupe, outil de la séance (jamais enregistré, 0368). Px de la scène.
export type LoupeZoom = 2 | 3 | 4;
export interface Loupe { readonly x: number; readonly y: number; readonly r: number; readonly zoom: LoupeZoom }
export const LOUPE_R = Object.freeze({ min: 60, max: 300, default: 120 } as const);
const GRAB = 24;

const clampZoom = (z: number): LoupeZoom => Math.min(4, Math.max(2, Math.round(z))) as LoupeZoom;

export function newLoupe(viewW: number, viewH: number): Loupe {
  return { x: viewW / 2, y: viewH / 2, r: LOUPE_R.default, zoom: 2 };
}
export function zoomStep(z: LoupeZoom, dir: 1 | -1): LoupeZoom {
  return clampZoom(z + dir);
}
export function pinchZoom(z0: LoupeZoom, ratio: number): LoupeZoom {
  return clampZoom(z0 * ratio);
}
export function resizeLoupe(l: Loupe, r: number): Loupe {
  return { ...l, r: Math.min(LOUPE_R.max, Math.max(LOUPE_R.min, r)) };
}
/** `view` (OS13, U3-7) : le centre reste dans la vue ; la loupe ne sort jamais de l'écran. */
export function moveLoupe(l: Loupe, dx: number, dy: number, view?: { readonly x0: number; readonly y0: number; readonly x1: number; readonly y1: number }): Loupe {
  const x = l.x + dx;
  const y = l.y + dy;
  return view === undefined ? { ...l, x, y } : { ...l, x: Math.min(view.x1, Math.max(view.x0, x)), y: Math.min(view.y1, Math.max(view.y0, y)) };
}
export function loupeHandle(l: Loupe): readonly [number, number] {
  return [l.x + l.r * Math.SQRT1_2, l.y + l.r * Math.SQRT1_2];
}
export function loupeZoneAt(l: Loupe, x: number, y: number): "inside" | "edge" | null {
  const [hx, hy] = loupeHandle(l);
  if (Math.hypot(x - hx, y - hy) <= GRAB) return "edge";
  return Math.hypot(x - l.x, y - l.y) <= l.r ? "inside" : null;
}
/** Carré de la toile de scène à recopier : côté 2r / zoom (px CSS) × `ratio` (px de toile par px CSS). */
export function sourceRect(l: Loupe, ratio: number): { readonly sx: number; readonly sy: number; readonly sw: number; readonly sh: number } {
  const side = (2 * l.r) / l.zoom;
  return { sx: (l.x - side / 2) * ratio, sy: (l.y - side / 2) * ratio, sw: side * ratio, sh: side * ratio };
}
