/** Géométrie des formes côté page (D13) : coins normalisés, pointe de flèche, matrices ; le polygone de collision et les bornes sont au cœur (`shape.rs`). */
// OG12 : chemin et courbe, miroir de crates/roomboard-core/src/linear.rs ; courbe (curveCatmullRomCubicApproxPoints,
// packages/math/src/curve.ts) et écart (getBindingGap, packages/element/src/binding.ts) adaptés d'Excalidraw,
// Copyright (c) 2020 Excalidraw, licence MIT.
import { elbowedOf, roundnessOf, type Look } from "./look";
import type { Matrix, ShapeData, ShapeKind } from "./api";

export const MAX_INNER_POINTS = 512;
export const CURVE_STEPS = 16;
export const CURVE_TENSION = 0.5;
export const ANCHOR_RATIOS: readonly (readonly [number, number])[] = [[0.5, 0], [1, 0.5], [0.5, 1], [0, 0.5]];
export type Pt = readonly [number, number];

export function linePath(w: number, h: number, inner: readonly number[] = []): Pt[] {
  const out: Pt[] = [[0, 0]];
  for (let i = 0; i + 1 < inner.length; i += 2) out.push([inner[i]!, inner[i + 1]!]);
  out.push([w, h]);
  return out;
}

export function catmullRom(pts: readonly Pt[]): [Pt, Pt, Pt, Pt][] {
  const n = pts.length;
  const out: [Pt, Pt, Pt, Pt][] = [];
  for (let i = 0; i < n - 1; i++) {
    const p0 = pts[Math.max(i - 1, 0)]!;
    const p1 = pts[i]!;
    const p2 = pts[Math.min(i + 1, n - 1)]!;
    const p3 = pts[Math.min(i + 2, n - 1)]!;
    const t1 = [(p2[0] - p0[0]) * CURVE_TENSION, (p2[1] - p0[1]) * CURVE_TENSION];
    const t2 = [(p3[0] - p1[0]) * CURVE_TENSION, (p3[1] - p1[1]) * CURVE_TENSION];
    out.push([p1, [p1[0] + t1[0]! / 3, p1[1] + t1[1]! / 3], [p2[0] - t2[0]! / 3, p2[1] - t2[1]! / 3], p2]);
  }
  return out;
}

export function flattenPath(pts: readonly Pt[], curve: boolean): Pt[] {
  if (!curve || pts.length < 3) return [...pts];
  const out: Pt[] = [pts[0]!];
  for (const [a, b, c, d] of catmullRom(pts)) {
    for (let k = 1; k <= CURVE_STEPS; k++) {
      const t = k / CURVE_STEPS;
      const u = 1 - t;
      const w0 = u * u * u, w1 = 3 * u * u * t, w2 = 3 * u * t * t, w3 = t * t * t;
      out.push([w0 * a[0] + w1 * b[0] + w2 * c[0] + w3 * d[0], w0 * a[1] + w1 * b[1] + w2 * c[1] + w3 * d[1]]);
    }
  }
  return out;
}

/** `closed` (OG12 lot 2a) : ligne fermée, fermeture implicite ; absent = ouverte. */
export interface LineGeom { readonly inner: readonly number[]; readonly curve: boolean; readonly closed?: boolean }
/** Chemin d'une forme lue (miroir de `read_shape`) : courbe = `roundness: "round"` sur ligne ou flèche non coudée et non
 *  fermée ; fermée = `polygon: true` sur une ligne. */
export function lineGeomOf(s: ShapeData, look?: Look): LineGeom {
  const seg = isSegment(s.shape);
  const elbow = s.shape === "arrow" && elbowedOf(look);
  const closed = isClosedShape(s);
  return { inner: seg ? (s.points ?? []) : [], curve: seg && !elbow && !closed && roundnessOf(look) === "round", ...(closed ? { closed } : {}) };
}

export const SHAPE_KINDS: readonly ShapeKind[] = ["rect", "ellipse", "diamond", "line", "arrow"];
export const isShapeKind = (s: string): s is ShapeKind => (SHAPE_KINDS as readonly string[]).includes(s);
export const isSegment = (k: ShapeKind): boolean => k === "line" || k === "arrow";
/** OG12 lot 2a : ligne fermée (`polygon: true` sur une ligne). */
export const isClosedShape = (v: ShapeData): boolean => v.shape === "line" && v.polygon === true;
/** OG12 lot 2a : formes à boîte (rectangle, ellipse, losange), convertibles en ligne fermée par `ShapeToPolygon`. */
export const isBoxShape = (k: ShapeKind): boolean => k === "rect" || k === "ellipse" || k === "diamond";
/** OG12 lot 2a : formes à fond : rectangle, ellipse, losange et ligne fermée. */
export const isFillable = (s: ShapeData): boolean => isBoxShape(s.shape) || isClosedShape(s);
export const IDENTITY_MATRIX: Matrix = [1, 0, 0, 1, 0, 0];
export const translateMatrix = (dx: number, dy: number): Matrix => [1, 0, 0, 1, dx, dy];
export const isIdentity = (m: Matrix): boolean =>
  m[0] === 1 && m[1] === 0 && m[2] === 0 && m[3] === 1 && m[4] === 0 && m[5] === 0;
export interface ShapeGeometry {
  readonly tx: number;
  readonly ty: number;
  readonly w: number;
  readonly h: number;
}

export function normalizeShape(kind: ShapeKind, x0: number, y0: number, x1: number, y1: number): ShapeGeometry {
  if (isSegment(kind)) return { tx: x0, ty: y0, w: x1 - x0, h: y1 - y0 };
  return { tx: Math.min(x0, x1), ty: Math.min(y0, y1), w: Math.abs(x1 - x0), h: Math.abs(y1 - y0) };
}

/**
 * Pointe de flèche (D13), `arrow_wings` du cœur, appelé aussi par le rendu (`canvas2d.ts`) : extrémités des deux
 * ailes, longueur max(12, 3 × épaisseur) à ±25° derrière la fin du segment ; null pour un segment nul.
 */
export function arrowWings(w: number, h: number, width: number): [number, number, number, number] | null {
  if (Math.hypot(w, h) < 1e-9) return null;
  const l = Math.max(12, 3 * width);
  const back = Math.atan2(-h, -w);
  const a = (25 * Math.PI) / 180;
  return [w + l * Math.cos(back + a), h + l * Math.sin(back + a), w + l * Math.cos(back - a), h + l * Math.sin(back - a)];
}

export const boxPolygon = (w: number, h: number): number[] => [0, 0, w, 0, w, h, 0, h];

export function applyMatrix(m: Matrix, x: number, y: number): [number, number] {
  return [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]];
}

export const det = (m: Matrix): number => m[0] * m[3] - m[1] * m[2];
/** Épaisseur d'un trait placé par `m` (points mis en monde) : × √|dét|. */
export const scaledWidth = (width: number, m: Matrix): number => width * Math.sqrt(Math.abs(det(m)));

/** `m ∘ t` : applique `t` puis `m` (`element::compose` du cœur). */
export function composeMatrix(m: Matrix, t: Matrix): Matrix {
  return [
    m[0] * t[0] + m[2] * t[1],
    m[1] * t[0] + m[3] * t[1],
    m[0] * t[2] + m[2] * t[3],
    m[1] * t[2] + m[3] * t[3],
    m[0] * t[4] + m[2] * t[5] + m[4],
    m[1] * t[4] + m[3] * t[5] + m[5],
  ];
}

/** Inverse de `m` (`element::invert` du cœur) : null si le déterminant est NaN ou de valeur absolue < 1e-12. */
export function invertMatrix(m: Matrix): Matrix | null {
  const det = m[0] * m[3] - m[1] * m[2];
  if (Number.isNaN(det) || Math.abs(det) < 1e-12) return null;
  const a = m[3] / det;
  const b = -m[1] / det;
  const c = -m[2] / det;
  const d = m[0] / det;
  return [a, b, c, d, -(a * m[4] + c * m[5]), -(b * m[4] + d * m[5])];
}
