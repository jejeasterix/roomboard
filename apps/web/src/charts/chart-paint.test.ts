import { describe, expect, it } from "vitest";
import { barLayout, niceTicks, pieSlices, PIE_COLORS, BAR_COLOR } from "./chart-paint";

describe("niceTicks (OK16)", () => {
  it("graduations rondes qui couvrent les valeurs, zéro compris", () => {
    expect(niceTicks(0, 8)).toEqual([0, 2, 4, 6, 8]);
    expect(niceTicks(0, 13)).toEqual([0, 5, 10, 15]);
    expect(niceTicks(-12, 30)).toEqual([-20, -10, 0, 10, 20, 30]);
    expect(niceTicks(0, 0)).toEqual([0, 1]);
    expect(niceTicks(0, Infinity)).toEqual([0, 1]);
    expect(niceTicks(0, 0.7)).toEqual([0, 0.2, 0.4, 0.6, 0.8]);
    expect(niceTicks(0, 1024.5)).toEqual([0, 250, 500, 750, 1000, 1250]);
  });
});

describe("barLayout (OK16)", () => {
  it("hauteurs proportionnelles, barres posées sur le zéro, dans la zone", () => {
    const plot = { x: 40, y: 20, w: 400, h: 200 };
    const l = barLayout([5, 10, -5], plot);
    const zero = l.zeroY;
    expect(l.ticks).toEqual([-5, 0, 5, 10]);
    const [a, b, c] = l.bars;
    expect(a!.y + a!.h).toBeCloseTo(zero);
    expect(b!.h).toBeCloseTo(2 * a!.h);
    expect(c!.y).toBeCloseTo(zero);
    expect(c!.h).toBeCloseTo(a!.h);
    for (const bar of l.bars) {
      expect(bar.x).toBeGreaterThanOrEqual(plot.x);
      expect(bar.x + bar.w).toBeLessThanOrEqual(plot.x + plot.w);
      expect(bar.y).toBeGreaterThanOrEqual(plot.y - 1e-9);
      expect(bar.y + bar.h).toBeLessThanOrEqual(plot.y + plot.h + 1e-9);
    }
    expect(l.bars.every((x) => x.w <= 64)).toBe(true);
  });
});

describe("pieSlices (OK16, décision 7)", () => {
  it("valeurs > 0 seulement, angles qui font le tour, départ en haut, couleurs de la charte", () => {
    const s = pieSlices([1, 0, 3, -2]);
    expect(s.map((x) => x.index)).toEqual([0, 2]);
    expect(s[0]!.start).toBeCloseTo(-Math.PI / 2);
    expect(s[1]!.end).toBeCloseTo(-Math.PI / 2 + 2 * Math.PI);
    expect(s[0]!.end - s[0]!.start).toBeCloseTo(Math.PI / 2);
    expect(s.map((x) => x.part)).toEqual([0.25, 0.75]);
    expect(s[0]!.color).toBe(PIE_COLORS[0]);
    expect(s[1]!.color).toBe(PIE_COLORS[1]);
    expect(pieSlices([0, -1])).toEqual([]);
  });
  it("couleurs : violet de la charte d'abord", () => {
    expect(BAR_COLOR).toBe("#6044EB");
    expect(PIE_COLORS[0]).toBe("#6044EB");
    expect(new Set(PIE_COLORS).size).toBe(PIE_COLORS.length);
  });
});

describe("OS15 (E3-8)", () => {
  it("un écart dénormalisé ne boucle pas", () => {
    expect(niceTicks(0, 5e-324)).toEqual([0, 1]);
    expect(niceTicks(-5e-323, 0)).toEqual([0, 1]);
  });
});
