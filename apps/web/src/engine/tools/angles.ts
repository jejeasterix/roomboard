/**
 * OH47 (M6, #17, DA-5) : angles aux sommets d'une forme, en coordonnées de page (transformation appliquée). Lignes
 * fermées, rectangles et losanges ; jamais l'ellipse ni une ligne ouverte (une ligne fermée n'est jamais courbe :
 * `lineGeomOf`, core/shapes.ts:56-61). Angle intérieur arrondi au degré ; l'orientation de l'anneau vient du signe de
 * l'aire (`twiceArea`). Données du calque `ui/AngleLayer.tsx`, jamais du canevas.
 */
import type { ElementView } from "../../core/api";
import { applyMatrix, boxPolygon, isClosedShape, type Pt } from "../../core/shapes";
import { twiceArea } from "./grid-walk";
import { worldPoints } from "./line-points";

export interface VertexAngle {
  /** Sommet, unités de page. */
  readonly at: Pt;
  /** Direction unitaire vers l'intérieur, sur la bissectrice. */
  readonly inward: Pt;
  /** Angle intérieur arrondi au degré. */
  readonly deg: number;
}
/** Marque d'angle d'un élément (calque des angles). */
export interface AngleMark extends VertexAngle { readonly id: string }

const EPS = 1e-9;
const far = (p: Pt, q: Pt): boolean => Math.hypot(p[0] - q[0], p[1] - q[1]) > EPS;

/** Sommets en page : ligne fermée (tous ses points), rectangle (4 coins), losange (4 pointes) ; null sinon. */
export function cornersOf(v: ElementView): Pt[] | null {
  if (v.kind !== "shape") return null;
  const s = v.shape;
  if (isClosedShape(s)) return worldPoints(v);
  if (s.shape === "rect") {
    const b = boxPolygon(s.w, s.h);
    return [0, 2, 4, 6].map((k) => applyMatrix(v.transform, b[k]!, b[k + 1]!));
  }
  if (s.shape === "diamond") {
    const local: Pt[] = [[s.w / 2, 0], [s.w, s.h / 2], [s.w / 2, s.h], [0, s.h / 2]];
    return local.map(([x, y]) => applyMatrix(v.transform, x, y));
  }
  return null;
}

/** Sommets sans doublon consécutif, fermeture comprise (le dernier ne répète pas le premier). */
function distinct(pts: readonly Pt[]): Pt[] {
  const out: Pt[] = [];
  for (const p of pts) {
    const q = out[out.length - 1];
    if (q === undefined || far(p, q)) out.push(p);
  }
  while (out.length > 1 && !far(out[0]!, out[out.length - 1]!)) out.pop();
  return out;
}

/** Angle intérieur de chaque sommet distinct ; moins de 3 sommets ou aire nulle : aucun. */
export function vertexAngles(pts: readonly Pt[]): VertexAngle[] {
  const ring = distinct(pts);
  const area = twiceArea(ring);
  if (ring.length < 3 || Math.abs(area) <= EPS) return [];
  const sign = Math.sign(area);
  return ring.map((p, i) => {
    const prev = ring[(i - 1 + ring.length) % ring.length]!;
    const next = ring[(i + 1) % ring.length]!;
    const lu = Math.hypot(prev[0] - p[0], prev[1] - p[1]);
    const lv = Math.hypot(next[0] - p[0], next[1] - p[1]);
    const u: Pt = [(prev[0] - p[0]) / lu, (prev[1] - p[1]) / lu];
    const w: Pt = [(next[0] - p[0]) / lv, (next[1] - p[1]) / lv];
    const theta = (Math.acos(Math.max(-1, Math.min(1, u[0] * w[0] + u[1] * w[1]))) * 180) / Math.PI;
    // Tournant de (p − prev) vers (next − p) du signe de l'aire : sommet saillant ; sinon rentrant.
    const turn = (p[0] - prev[0]) * (next[1] - p[1]) - (p[1] - prev[1]) * (next[0] - p[0]);
    const convex = turn * sign >= 0;
    const bx = u[0] + w[0];
    const by = u[1] + w[1];
    const lb = Math.hypot(bx, by);
    // Côtés alignés (180°) : normale de (p − prev) du côté de l'intérieur (gauche si l'aire est positive).
    const inward: Pt = lb > 1e-6
      ? (convex ? [bx / lb, by / lb] : [-bx / lb, -by / lb])
      : [(-(p[1] - prev[1]) / lu) * sign, ((p[0] - prev[0]) / lu) * sign];
    return { at: p, inward, deg: Math.round(convex ? theta : 360 - theta) };
  });
}
