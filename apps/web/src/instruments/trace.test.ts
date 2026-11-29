import { describe, expect, it, vi } from "vitest";
import { arcPoints, circlePoints, closedArcPoints, sectorPoints, segmentPoints, traceTo } from "./trace";

const pts = (a: readonly number[]): [number, number, number][] => Array.from({ length: a.length / 3 }, (_, k) => [a[3 * k]!, a[3 * k + 1]!, a[3 * k + 2]!]);
describe("points des tracés (OH45, DA-4)", () => {
  it("arcPoints : un point tous les 2° au plus, pression constante 0,5, tous sur le cercle, sens des maths", () => {
    const a = pts(arcPoints([0, 0], 100, 0, 60, 1));
    expect(a).toHaveLength(31);
    for (const [x, y, p] of a) {
      expect(Math.hypot(x, y)).toBeCloseTo(100, 6);
      expect(p).toBe(0.5);
    }
    expect(a.at(-1)![1]).toBeLessThan(0);
  });
  it("arcPoints : deux points voisins à 4 px d'écran au plus", () => {
    const a = pts(arcPoints([0, 0], 1000, 0, 90, 2));
    for (let k = 1; k < a.length; k++) expect(Math.hypot(a[k]![0] - a[k - 1]![0], a[k]![1] - a[k - 1]![1]) * 2).toBeLessThanOrEqual(4 + 1e-9);
  });
  it("circlePoints ferme le cercle ; secteur : du centre au centre ; arc fermé : revient au premier point", () => {
    const c = pts(circlePoints([5, 5], 50, 1));
    expect(c[0]![0]).toBeCloseTo(c.at(-1)![0], 6);
    expect(c[0]![1]).toBeCloseTo(c.at(-1)![1], 6);
    const s = pts(sectorPoints([5, 5], 50, 0, 90, 1));
    expect([s[0]![0], s[0]![1]]).toEqual([5, 5]);
    expect(s.at(-1)![0]).toBeCloseTo(5, 6);
    expect(s.at(-1)![1]).toBeCloseTo(5, 6);
    const f = pts(closedArcPoints([5, 5], 50, 0, 90, 1));
    expect(f.at(-1)![0]).toBeCloseTo(f[0]![0], 6);
    expect(f.at(-1)![1]).toBeCloseTo(f[0]![1], 6);
  });
  it("segmentPoints : de a à b, 4 px d'écran au plus entre deux points", () => {
    const s = pts(segmentPoints([0, 0], [100, 0], 1));
    expect(s).toHaveLength(26);
    expect(s.at(-1)!.slice(0, 2)).toEqual([100, 0]);
  });
  it("traceTo : refusé (pipette, rognage, orbite) ou rien à tracer : faux, aucune écriture", () => {
    const commitTrace = vi.fn(() => ({ pages: [], ids: [], removed: [], full: false, version: 1 }));
    expect(traceTo({ commitTrace, traceBlocked: () => true }, [0, 0, 0.5, 1, 1, 0.5])).toBe(false);
    expect(traceTo({ commitTrace, traceBlocked: () => false }, null)).toBe(false);
    expect(commitTrace).not.toHaveBeenCalled();
    expect(traceTo({ commitTrace, traceBlocked: () => false }, [0, 0, 0.5, 1, 1, 0.5])).toBe(true);
    expect(commitTrace).toHaveBeenCalledTimes(1);
  });
});
