import { describe, expect, it } from "vitest";
import { MAX_LINE_POINTS, sampleCurve, type Axes } from "./curve-sample";

/** Repère : origine (500, 400), une unité = 50 ; page 0..1000 × 0..800. */
const AXES: Axes = { originX: 500, originY: 400, spacingX: 50, spacingY: 50 };
const CLIP = { x0: 0, y0: 0, x1: 1000, y1: 800 };
const fn = (g: (x: number) => number) => (xs: Float64Array) => Float64Array.from(xs, g);
const pts = (piece: readonly number[]) => Array.from({ length: piece.length / 2 }, (_, i) => [piece[2 * i]!, piece[2 * i + 1]!] as const);
/** Valeur du repère au point monde. */
const rep = (X: number, Y: number) => [(X - 500) / 50, (400 - Y) / 50] as const;

describe("sampleCurve (OK16, M15)", () => {
  it("droite 2x + 1 : un morceau, deux points, du bord gauche au bord du haut", () => {
    const pieces = sampleCurve(fn((x) => 2 * x + 1), AXES, CLIP);
    expect(pieces).toHaveLength(1);
    const p = pts(pieces[0]!);
    expect(p.length).toBe(2);
    for (const [X, Y] of p) {
      const [x, y] = rep(X, Y);
      expect(y).toBeCloseTo(2 * x + 1, 6);
      expect(Y).toBeGreaterThanOrEqual(-1e-6);
      expect(Y).toBeLessThanOrEqual(800 + 1e-6);
    }
  });
  it("parabole x² − 3 : un morceau, chaque point sur la courbe, écart au tracé sous 0,5 unité de page", () => {
    const pieces = sampleCurve(fn((x) => x * x - 3), AXES, CLIP);
    expect(pieces).toHaveLength(1);
    const p = pts(pieces[0]!);
    for (const [X, Y] of p) expect(rep(X, Y)[1]).toBeCloseTo(rep(X, Y)[0] ** 2 - 3, 3); // bouts coupés au bord : interpolés
    for (let i = 1; i < p.length; i++) {
      const [a, b] = [p[i - 1]!, p[i]!];
      const xm = (a[0] + b[0]) / 2;
      const ym = (400 - ((((xm - 500) / 50) ** 2 - 3) * 50));
      // Écart perpendiculaire au tracé (l'écart vertical, divisé par √(1 + pente²)).
      const slope = (2 * (xm - 500)) / 50;
      expect(Math.abs((a[1] + b[1]) / 2 - ym) / Math.hypot(1, slope)).toBeLessThan(0.5);
    }
    expect(p.length).toBeLessThan(200);
  });
  it("1/x : deux morceaux, coupés en 0, aucun segment ne traverse l'asymptote", () => {
    const pieces = sampleCurve(fn((x) => (x === 0 ? NaN : 1 / x)), AXES, CLIP);
    expect(pieces).toHaveLength(2);
    for (const piece of pieces) {
      const xs = pts(piece).map(([X]) => X);
      expect(Math.min(...xs) < 500 && Math.max(...xs) > 500).toBe(false);
    }
  });
  it("√x : commence en x = 0 (bord du domaine trouvé)", () => {
    const pieces = sampleCurve(fn((x) => (x < 0 ? NaN : Math.sqrt(x))), AXES, CLIP);
    expect(pieces).toHaveLength(1);
    const [X0, Y0] = pts(pieces[0]!)[0]!;
    expect(X0).toBeCloseTo(500, 1);
    expect(Y0).toBeCloseTo(400, 1);
  });
  it("hors de la page partout : aucun morceau ; morceaux de MAX_LINE_POINTS points au plus", () => {
    expect(sampleCurve(fn(() => 100), AXES, CLIP)).toEqual([]);
    const wiggly = sampleCurve(fn((x) => 3 * Math.sin(20 * x)), AXES, CLIP);
    expect(wiggly.length).toBeGreaterThan(1);
    for (const piece of wiggly) expect(piece.length / 2).toBeLessThanOrEqual(MAX_LINE_POINTS);
    for (let i = 1; i < wiggly.length; i++) expect(wiggly[i]!.slice(0, 2)).toEqual(wiggly[i - 1]!.slice(-2));
  });
});
