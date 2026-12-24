/**
 * Aides de conversion d'un chemin ou d'une image extraits en objets du flux (OG99, D12 ; OH68 T15, T17), partagées par
 * `pdf-board.ts` et `pdf-zones.ts` : module feuille, sans import de l'un ni de l'autre (garde des couches OF13).
 */
import type { Gradient } from "../core/api";
import { insidePoly } from "../instruments/model";
import { applyMatrix, IDENTITY_MATRIX as ID } from "../core/shapes";
import { clipPolygon, clipPolyline } from "./clip-convex";
import type { BoardObject } from "./board-list";
import type { PdfImage, PdfPath, PdfSubpath } from "./pdf-objects";
import { ringOf } from "./pdf-steps";

/** Sous-chemin unique d'un chemin, sinon `undefined`. */
export const onlySub = (q: PdfPath): PdfSubpath | undefined => (q.subpaths.length === 1 ? q.subpaths[0] : undefined);

export const sameGeometry = (a: PdfPath, b: PdfPath): boolean => {
  const x = onlySub(a);
  const y = onlySub(b);
  return x !== undefined && y !== undefined && x.kind === y.kind && x.points.length === y.points.length && x.box.every((v, k) => Math.abs(v - y.box[k]!) < 0.01);
};

/** OH68 (D15c) : un contour dont tous les sommets sont dans un autre (un trou). */
export function hasHole(subs: readonly PdfSubpath[]): boolean {
  const rings = subs.map(ringOf);
  return rings.some((outer, i) => outer.length >= 3 && rings.some((inner, j) => j !== i && inner.length > 0 && inner.every(([x, y]) => insidePoly(outer, x, y))));
}

/** Largeur (unités PDF) du contour d'un dégradé sans contour source : la plus fine que le cœur accepte (> 0), pour que
 *  le contour, tracé avec le dégradé, n'épaississe pas la forme (SSIM de `degrades.pdf` p. 1). */
const GRADIENT_HAIRLINE = 0.05;

export function subpathObjects(sub: PdfSubpath, fill: string | null, stroke: string | null, width: number, s: number, tip: readonly [number, number] | null, gradient: Gradient | null = null): BoardObject[] {
  const grad = gradient !== null && fill !== null ? { gradient } : {};
  // Dégradé sans contour source : le cœur refuse une largeur 0 (`SetStyle`), d'où un contour de largeur minimale à la
  // couleur du premier arrêt ; le rendu (`paintShape`) le trace avec le dégradé, il se fond. Aplat : couleur du remplissage.
  const color = stroke ?? (gradient !== null && fill !== null ? gradient.stops[0]?.color ?? fill : fill) ?? "#000000";
  const w = (stroke === null && gradient !== null && fill !== null ? GRADIENT_HAIRLINE : Math.max(width, 0.5)) * s;
  const P = sub.points.map((v) => v * s);
  switch (sub.kind) {
    case "rect":
    case "ellipse":
      return [{ kind: "shape", shape: sub.kind, m: ID, x0: P[0]!, y0: P[1]!, x1: P[2]!, y1: P[3]!, color, width: w, fill, ...grad }];
    case "line": {
      if (stroke === null) return [];
      const end = tip ?? [sub.points[2]!, sub.points[3]!];
      return [{ kind: "shape", shape: tip === null ? "line" : "arrow", m: ID, x0: P[0]!, y0: P[1]!, x1: end[0] * s, y1: end[1] * s, color: stroke, width: w, fill: null }];
    }
    default: {
      if (fill !== null && P.length >= 6) {
        const n = P.length;
        const pts = Math.hypot(P[0]! - P[n - 2]!, P[1]! - P[n - 1]!) < 0.01 ? P.slice(0, -2) : P; // premier sommet non répété
        return pts.length >= 6 ? [{ kind: "polygon", m: ID, color, width: w, fill, points: pts, ...grad }] : [];
      }
      if (stroke === null || P.length < 4) return [];
      const ring = sub.closed ? [...P, P[0]!, P[1]!] : P;
      const points: number[] = [];
      for (let k = 0; k + 1 < ring.length; k += 2) points.push(ring[k]!, ring[k + 1]!, 0.5);
      return [{ kind: "stroke", m: ID, color: stroke, width: w, points }];
    }
  }
}

/** Sommets d'un sous-chemin (x, y à plat, page) : rectangle en 4 coins, ellipse en 48 sommets. */
export function subVertices(sub: PdfSubpath): number[] {
  const [x0, y0, x1, y1] = sub.points as [number, number, number, number];
  if (sub.kind === "rect") return [x0, y0, x1, y0, x1, y1, x0, y1];
  if (sub.kind === "ellipse") {
    const cx = (x0 + x1) / 2,
      cy = (y0 + y1) / 2,
      rx = Math.abs(x1 - x0) / 2,
      ry = Math.abs(y1 - y0) / 2;
    return Array.from({ length: 48 }, (_, i) => [cx + rx * Math.cos((Math.PI * i) / 24), cy + ry * Math.sin((Math.PI * i) / 24)]).flat();
  }
  return [...sub.points];
}
const polySub = (points: number[], closed: boolean, line = false): PdfSubpath => {
  const xs = points.filter((_, i) => i % 2 === 0),
    ys = points.filter((_, i) => i % 2 === 1);
  // `reduce`, pas `Math.min(...xs)` : la limite d'arguments du moteur (P2-7).
  const x = xs.reduce((a, b) => Math.min(a, b), Infinity),
    y = ys.reduce((a, b) => Math.min(a, b), Infinity);
  const w = xs.reduce((a, b) => Math.max(a, b), -Infinity) - x,
    h = ys.reduce((a, b) => Math.max(a, b), -Infinity) - y;
  return { kind: line && points.length === 4 ? "line" : "poly", points, closed, box: [x, y, w, h] };
};
/** OH68 T15 (D15) : chemin sous un détourage convexe, coupé et resté modifiable — surfaces par `clipPolygon` (rectangle,
 *  ellipse : leurs sommets, polygone ensuite, dégradé gardé), contours par `clipPolyline` ; anneau vide : rien. */
export function cutObjects(q: PdfPath, ring: readonly number[], fill: string | null, stroke: string | null, width: number, s: number, gradient: Gradient | null): BoardObject[] {
  const out: BoardObject[] = [];
  if (ring.length < 6) return out;
  for (const sub of q.subpaths) {
    const pts = subVertices(sub);
    if (fill !== null && pts.length >= 6) {
      const cut = clipPolygon(pts, ring);
      if (cut.length >= 6) out.push(...subpathObjects(polySub(cut, true), fill, null, width, s, null, gradient));
    }
    if (stroke !== null && pts.length >= 4) {
      const line = sub.closed && sub.kind !== "line" ? [...pts, pts[0]!, pts[1]!] : pts;
      for (const piece of clipPolyline(line, ring)) out.push(...subpathObjects(polySub(piece, false, sub.kind === "line"), null, stroke, width, s, null));
    }
  }
  return out;
}
/** Coins de l'image dans la page (pixels → page, `im.matrix`). */
export const imageCorners = (im: PdfImage): number[] => [applyMatrix(im.matrix, 0, 0), applyMatrix(im.matrix, im.pxw, 0), applyMatrix(im.matrix, im.pxw, im.pxh), applyMatrix(im.matrix, 0, im.pxh)].flat();
