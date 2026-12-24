import { describe, expect, it } from "vitest";
import { clipPolygon, clipPolyline, insideRings, isConvex } from "./clip-convex";

const sq = (x0: number, y0: number, x1: number, y1: number): number[] => [x0, y0, x1, y0, x1, y1, x0, y1];
const area = (r: readonly number[]): number => {
  let a = 0;
  for (let i = 0, n = r.length / 2; i < n; i++) {
    const j = (i + 1) % n;
    a += r[2 * i]! * r[2 * j + 1]! - r[2 * j]! * r[2 * i + 1]!;
  }
  return Math.abs(a / 2);
};

describe("isConvex", () => {
  it("accepte un carré, dans les deux sens", () => {
    expect(isConvex(sq(0, 0, 10, 10))).toBe(true);
    expect(isConvex([0, 0, 0, 10, 10, 10, 10, 0])).toBe(true);
  });
  it("refuse un L", () => {
    expect(isConvex([0, 0, 10, 0, 10, 5, 5, 5, 5, 10, 0, 10])).toBe(false);
  });
});

describe("clipPolygon", () => {
  it("carré ∩ carré décalé = carré de recouvrement", () => {
    const r = clipPolygon(sq(0, 0, 10, 10), sq(5, 5, 15, 15));
    expect(area(r)).toBeCloseTo(25, 6);
  });
  it("sujet non convexe (L) par un carré", () => {
    const l = [0, 0, 10, 0, 10, 5, 5, 5, 5, 10, 0, 10];
    expect(area(clipPolygon(l, sq(0, 0, 10, 10)))).toBeCloseTo(75, 6);
  });
  it("aucun recouvrement : vide", () => {
    expect(clipPolygon(sq(0, 0, 1, 1), sq(5, 5, 6, 6))).toEqual([]);
  });
});

describe("clipPolyline", () => {
  it("trait qui traverse : un morceau aux bords", () => {
    const p = clipPolyline([-5, 5, 15, 5], sq(0, 0, 10, 10));
    expect(p).toEqual([[0, 5, 10, 5]]);
  });
  it("trait qui sort puis rentre : un seul morceau sur un convexe quand il reste dedans", () => {
    const p = clipPolyline([2, 2, 5, 5, 8, 2], sq(0, 0, 10, 10));
    expect(p).toEqual([[2, 2, 5, 5, 8, 2]]);
  });
  it("trait dehors : vide", () => {
    expect(clipPolyline([20, 20, 30, 30], sq(0, 0, 10, 10))).toEqual([]);
  });
});

describe("insideRings", () => {
  it("carré à trou en pair-impair : le point du trou est dehors", () => {
    const rings = [sq(0, 0, 10, 10), sq(4, 4, 6, 6)];
    expect(insideRings(rings, true, 5, 5)).toBe(false);
    expect(insideRings(rings, true, 1, 1)).toBe(true);
    expect(insideRings(rings, false, 5, 5)).toBe(true);
  });
});

describe("insideRings sur anneaux à plat", () => {
  it("même verdict qu'insidePoly, pair-impair et non-zéro, sur une étoile et un carré", async () => {
    const { insidePoly } = await import("../instruments/model");
    const star = Array.from({ length: 40 }, (_, i) => { const a = (2 * Math.PI * i) / 40, r = 10 + 5 * Math.cos(5 * a); return [20 + r * Math.cos(a), 20 + r * Math.sin(a)]; }).flat();
    const square = [12, 12, 28, 12, 28, 28, 12, 28];
    const pts = (r: number[]): [number, number][] => Array.from({ length: r.length / 2 }, (_, i) => [r[2 * i]!, r[2 * i + 1]!]);
    for (let x = 0; x <= 40; x += 0.7) for (let y = 0; y <= 40; y += 0.9) {
      const a = insidePoly(pts(star), x, y), b = insidePoly(pts(square), x, y);
      expect(insideRings([star, square], true, x, y)).toBe(a !== b);
      expect(insideRings([star, square], false, x, y)).toBe(a || b);
    }
  });
});

describe("isConvex, un seul tour (P1-7)", () => {
  it("refuse un pentagramme (tous les virages du même côté, deux tours)", () => {
    const star = [0, 144, 288, 72, 216].flatMap((d) => [Math.cos((d * Math.PI) / 180), Math.sin((d * Math.PI) / 180)]);
    expect(isConvex(star)).toBe(false);
  });
  it("garde un rectangle dont les côtés verticaux ont un bruit d'arrondi", () => {
    expect(isConvex([0, 0, 10, 0, 10 + 1e-13, 10, 1e-13, 10, -1e-13, 5])).toBe(true);
  });
});
