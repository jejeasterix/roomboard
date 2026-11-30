/**
 * OH47 (M5, DA-2) : outil Polygone. Ici, la géométrie des anneaux et le réglage de l'outil ; `createPolygonTool` (T4)
 * vient à la suite. Un polygone est une ligne fermée ordinaire du cœur, écrite par `writeClosedRing` (DA-1) ; aucune
 * sorte nouvelle. Polygone régulier : le glisser trace le premier côté A→B, la figure se construit sur la gauche
 * visuelle du sens du glisser (de gauche à droite : au-dessus), comme « Polygone régulier » de GeoGebra (#5).
 * Triangles isocèle et rectangle : un cadre de l'appui au doigt (#6).
 */
import type { Pt } from "../../core/shapes";
import { inEditable, type KeyLike } from "../input/keys";

export const MIN_SIDES = 3;
export const MAX_SIDES = 12;
export type TriangleKind = "equilateral" | "isosceles" | "right";
/** OH47 (#9) : réglage de session de l'outil ; `triangle` ne compte qu'à 3 côtés. */
export interface PolygonOpts { readonly sides: number; readonly triangle: TriangleKind }
export const DEFAULT_POLYGON: PolygonOpts = Object.freeze({ sides: 3, triangle: "equilateral" });

/** Nombre de côtés entier, borné à 3-12. */
export const clampSides = (n: number): number => Math.min(MAX_SIDES, Math.max(MIN_SIDES, Math.round(n)));
/** − et + (#8, #11) : `d` côtés de plus, bornés ; le même objet si rien ne change. */
export function stepSides(o: PolygonOpts, d: number): PolygonOpts {
  const sides = clampSides(o.sides + d);
  return sides === o.sides ? o : { ...o, sides };
}
/** Triangle tracé par un cadre (isocèle, rectangle) plutôt que par son premier côté. */
export const framed = (o: PolygonOpts): boolean => o.sides === 3 && o.triangle !== "equilateral";

/** Polygone régulier de `n` côtés (borné 3-12) dont A→B est le premier côté, sur la gauche visuelle de A→B : y vers le
 *  bas, chaque côté suivant tourne de 360°/n dans le sens inverse des aiguilles à l'écran. Sommets dans l'ordre, A d'abord. */
export function regularRing(a: Pt, b: Pt, n: number): Pt[] {
  const k = clampSides(n);
  const t = (2 * Math.PI) / k;
  const c = Math.cos(t);
  const s = Math.sin(t);
  const out: Pt[] = [a, b];
  let dx = b[0] - a[0];
  let dy = b[1] - a[1];
  let p: Pt = b;
  for (let i = 2; i < k; i++) {
    [dx, dy] = [dx * c + dy * s, -dx * s + dy * c];
    p = [p[0] + dx, p[1] + dy];
    out.push(p);
  }
  return out;
}
/** Triangle isocèle dans le cadre A (appui) – C (doigt) : base sur le bord horizontal de l'appui, sommet au milieu du
 *  bord du doigt. */
export function isoscelesRing(a: Pt, c: Pt): Pt[] {
  return [[a[0], a[1]], [c[0], a[1]], [(a[0] + c[0]) / 2, c[1]]];
}
/** Triangle rectangle dans le cadre A – C : angle droit au coin de l'appui, côtés le long du cadre. */
export function rightRing(a: Pt, c: Pt): Pt[] {
  return [[a[0], a[1]], [c[0], a[1]], [a[0], c[1]]];
}
/** Anneau du réglage `o` pour l'appui A et le doigt B. */
export function ringOf(o: PolygonOpts, a: Pt, b: Pt): Pt[] {
  if (o.sides === 3 && o.triangle === "isosceles") return isoscelesRing(a, b);
  if (o.sides === 3 && o.triangle === "right") return rightRing(a, b);
  return regularRing(a, b, o.sides);
}
/** − et + de l'outil (#11) : +1 pour « + » (Maj permise : AZERTY, pavé numérique) et « = » (même touche en QWERTY) ;
 *  −1 pour « - » et « − ». Ni Ctrl, Cmd ni Alt (Ctrl+= reste l'indice du texte, OH46), hors IME, hors champ, touche
 *  non déjà prise. */
export function polygonSidesKey(e: KeyLike): -1 | 1 | null {
  if (e.isComposing || e.ctrlKey || e.metaKey || e.altKey || e.defaultPrevented === true || inEditable(e.target)) return null;
  if (e.key === "+" || e.key === "=") return 1;
  if (e.key === "-" || e.key === "−") return -1;
  return null;
}
