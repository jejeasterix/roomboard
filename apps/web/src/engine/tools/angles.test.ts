import { describe, expect, it } from "vitest";
import { realCore } from "../../test-support/real-core";
import type { Pt } from "../../core/shapes";
import { cornersOf, vertexAngles } from "./angles";
import { regularRing } from "./polygon";

const PEN = { color: "#000000", width: 4 };
const degs = (pts: readonly Pt[]): number[] => vertexAngles(pts).map((a) => a.deg);
const shape = (cmd: Record<string, unknown>) => {
  const doc = realCore.blank();
  const page = doc.pageIds()[0]!;
  const id = doc.apply({ type: "AddShape", page, style: PEN, fill: null, ...cmd } as never).ids[0]!;
  return { doc, id };
};

describe("OH47 angles aux sommets (M6, #17)", () => {
  it("OH47 vertexAngles : triangle équilatéral, trois fois 60°", () => {
    expect(degs(regularRing([0, 0], [100, 0], 3))).toEqual([60, 60, 60]);
  });
  it("OH47 vertexAngles : carré, quatre fois 90°, quel que soit le sens de parcours", () => {
    expect(degs([[0, 0], [100, 0], [100, 100], [0, 100]])).toEqual([90, 90, 90, 90]);
    expect(degs([[0, 100], [100, 100], [100, 0], [0, 0]])).toEqual([90, 90, 90, 90]);
  });
  it("OH47 vertexAngles : triangle rectangle 90°, 45°, 45°", () => {
    expect(degs([[0, 0], [100, 0], [0, 100]])).toEqual([90, 45, 45]);
  });
  it("OH47 vertexAngles : forme en L, un angle rentrant de 270°", () => {
    expect(degs([[0, 0], [200, 0], [200, 100], [100, 100], [100, 200], [0, 200]])).toEqual([90, 90, 90, 270, 90, 90]);
  });
  it("OH47 vertexAngles : direction vers l'intérieur sur la bissectrice", () => {
    const a = vertexAngles([[0, 0], [100, 0], [100, 100], [0, 100]])[0]!;
    expect(a.at).toEqual([0, 0]);
    expect(a.inward[0]).toBeCloseTo(Math.SQRT1_2, 6);
    expect(a.inward[1]).toBeCloseTo(Math.SQRT1_2, 6);
    const l = vertexAngles([[0, 0], [200, 0], [200, 100], [100, 100], [100, 200], [0, 200]])[3]!;
    expect(l.inward[0]).toBeCloseTo(-Math.SQRT1_2, 6);
    expect(l.inward[1]).toBeCloseTo(-Math.SQRT1_2, 6);
  });
  // Review Focus 2 (cadrage #17) : lignes fermées du Tracé ou modifiées à la main.
  it("OH47 vertexAngles : doublon sauté, sommet plat à 180°, direction vers l'intérieur", () => {
    const got = vertexAngles([[0, 0], [50, 0], [100, 0], [100, 0], [100, 100], [0, 100], [0, 0]]);
    expect(got.map((a) => a.deg)).toEqual([90, 180, 90, 90, 90]);
    const flat = got[1]!;
    expect(flat.inward[0]).toBeCloseTo(0, 6);
    expect(flat.inward[1]).toBeCloseTo(1, 6);
    expect(got.every((a) => Number.isFinite(a.deg) && Number.isFinite(a.inward[0]) && Number.isFinite(a.inward[1]))).toBe(true);
    expect(vertexAngles([[0, 0], [50, 0], [100, 0]])).toEqual([]);
    expect(vertexAngles([[0, 0], [10, 10]])).toEqual([]);
  });
  it("OH47 cornersOf : rectangle (4 coins, tourné compris), losange (4 pointes)", () => {
    const r = shape({ shape: "rect", x0: 0, y0: 0, x1: 100, y1: 50 });
    const pts = cornersOf(r.doc.element(r.id)!)!;
    expect(pts).toHaveLength(4);
    expect(degs(pts)).toEqual([90, 90, 90, 90]);
    r.doc.apply({ type: "Rotate", ids: [r.id], angle: 30 });
    expect(degs(cornersOf(r.doc.element(r.id)!)!)).toEqual([90, 90, 90, 90]);
    const d = shape({ shape: "diamond", x0: 0, y0: 0, x1: 100, y1: 60 });
    const dp = cornersOf(d.doc.element(d.id)!)!;
    expect(dp.map(([x, y]) => [Math.round(x), Math.round(y)])).toEqual([[50, 0], [100, 30], [50, 60], [0, 30]]);
  });
  it("OH47 cornersOf : ligne fermée (tous ses sommets) ; ellipse, ligne ouverte, flèche : null", () => {
    const c = shape({ shape: "rect", x0: 0, y0: 0, x1: 100, y1: 100 });
    c.doc.apply({ type: "ShapeToPolygon", id: c.id });
    c.doc.apply({ type: "SetLinePoints", id: c.id, points: [0, 0, 100, 0, 0, 100], start: null, end: null });
    expect(degs(cornersOf(c.doc.element(c.id)!)!)).toEqual([90, 45, 45]);
    for (const k of ["ellipse", "line", "arrow"]) {
      const s = shape({ shape: k, x0: 0, y0: 0, x1: 100, y1: 60 });
      expect(cornersOf(s.doc.element(s.id)!)).toBeNull();
    }
  });
});
