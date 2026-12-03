import { describe, expect, it } from "vitest";
import { ANCHOR_RATIOS, isClosedShape, isBoxShape, applyMatrix, arrowWings, boxPolygon, composeMatrix, CURVE_STEPS, flattenPath, invertMatrix, isShapeKind, linePath, normalizeShape } from "./shapes";

describe("shapes (miroir de shape.rs)", () => {
  it("normalizeShape : rectangle et ellipse au coin haut-gauche, tailles positives", () => {
    expect(normalizeShape("rect", 300, 200, 100, 50)).toEqual({ tx: 100, ty: 50, w: 200, h: 150 });
    expect(normalizeShape("ellipse", 10, 10, 30, 5)).toEqual({ tx: 10, ty: 5, w: 20, h: 5 });
  });

  it("normalizeShape : ligne et flèche gardent le départ et le sens", () => {
    expect(normalizeShape("arrow", 300, 200, 100, 50)).toEqual({ tx: 300, ty: 200, w: -200, h: -150 });
  });

  it("boxPolygon : les quatre coins de la boîte", () => {
    expect(boxPolygon(600, 45)).toEqual([0, 0, 600, 0, 600, 45, 0, 45]);
  });

  it("composeMatrix(m, t) applique t puis m", () => {
    const t = [1, 0, 0, 1, 100, 100] as const;
    const m = [2, 0, 0, 2, 0, 0] as const;
    expect(composeMatrix([1, 0, 0, 1, 10, 0], composeMatrix(m, t))).toEqual([2, 0, 0, 2, 210, 200]);
    expect(applyMatrix([2, 0, 0, 2, 10, 0], 3, 4)).toEqual([16, 8]);
  });

  it("isShapeKind : les quatre noms seulement", () => {
    expect(["rect", "ellipse", "line", "arrow", "triangle"].map(isShapeKind)).toEqual([true, true, true, true, false]);
  });
});

// Constat 4 de T60 : les ailes sont celles de `arrowWings`, que le rendu dessine.
describe("arrowWings : pointe de flèche (T60)", () => {
  it("arrowWings : ailes à ±25° derrière la fin, longueur max(12, 3 × épaisseur)", () => {
    const [x1, y1, x2, y2] = arrowWings(100, 0, 4) ?? [];
    const l = 12;
    const a = (25 * Math.PI) / 180;
    expect(x1).toBeCloseTo(100 - l * Math.cos(a), 9);
    expect(y1).toBeCloseTo(-l * Math.sin(a), 9);
    expect(x2).toBeCloseTo(100 - l * Math.cos(a), 9);
    expect(y2).toBeCloseTo(l * Math.sin(a), 9);
    const [, , u, v] = arrowWings(0, 50, 10) ?? [];
    expect(Math.hypot((u ?? 0) - 0, (v ?? 0) - 50)).toBeCloseTo(30, 9);
    const [p, q, r, s] = arrowWings(-200, -150, 4) ?? [];
    expect(Math.hypot((p ?? 0) + 200, (q ?? 0) + 150)).toBeCloseTo(12, 9);
    expect(Math.hypot((r ?? 0) + 200, (s ?? 0) + 150)).toBeCloseTo(12, 9);
    expect(arrowWings(0, 0, 4)).toBeNull();
  });
});

describe("invertMatrix (C10a, miroir de element::invert)", () => {
  it("invertMatrix : m ∘ m⁻¹ = identité ; non inversible ou NaN : null", () => {
    const m = [2, 0.5, -1, 3, 100, 50] as const;
    const inv = invertMatrix(m);
    expect(inv).not.toBeNull();
    const id = composeMatrix(m, inv ?? m);
    [1, 0, 0, 1, 0, 0].forEach((v, i) => expect(id[i]).toBeCloseTo(v, 12));
    expect(invertMatrix([1, 2, 2, 4, 0, 0])).toBeNull();
    expect(invertMatrix([Number.NaN, 0, 0, 1, 0, 0])).toBeNull();
  });
});

describe("OG12 : chemin et courbe (miroir de linear.rs)", () => {
  it("flattenPath : deux points tels quels, trois points en 2 × 16 pas passant par le point intérieur", () => {
    expect(flattenPath(linePath(100, 0), true)).toEqual([[0, 0], [100, 0]]);
    const f = flattenPath(linePath(100, 0, [50, -80]), true);
    expect(f.length).toBe(1 + 2 * CURVE_STEPS);
    expect(f.some(([x, y]) => Math.abs(x - 50) < 1e-9 && Math.abs(y + 80) < 1e-9)).toBe(true);
  });
  it("ANCHOR_RATIOS : haut, droite, bas, gauche", () => {
    expect(ANCHOR_RATIOS).toEqual([[0.5, 0], [1, 0.5], [0.5, 1], [0, 0.5]]);
  });
});

describe("OG12 lot 2a : formes à boîte et ligne fermée", () => {
  it("isClosedShape, isBoxShape", () => {
    expect(isClosedShape({ shape: "line", w: 0, h: 50, fill: null, polygon: true })).toBe(true);
    expect(isClosedShape({ shape: "line", w: 0, h: 50, fill: null })).toBe(false);
    expect(["rect", "ellipse", "diamond", "line", "arrow"].map((k) => isBoxShape(k as never))).toEqual([true, true, true, false, false]);
  });
});
