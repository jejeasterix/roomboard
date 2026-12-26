import { describe, expect, it } from "vitest";
import type { WindowRect } from "./tool-window";
import { DISC_GAP, largestDisc, type Disc } from "./wheel-place";

const AREA = { w: 1280, h: 800 };
const BARS: WindowRect[] = [{ x: 16, y: 16, w: 1248, h: 56 }, { x: 16, y: 80, w: 120, h: 160 }, { x: 16, y: 728, w: 432, h: 56 }];
const WINDOW: WindowRect = { x: 852, y: 88, w: 412, h: 340 };
const gap = (d: Disc, z: WindowRect): number => Math.hypot(Math.max(z.x - d.x, 0, d.x - z.x - z.w), Math.max(z.y - d.y, 0, d.y - z.y - z.h)) - d.r;

describe("largestDisc (OT88)", () => {
  it("tableau vide : au milieu, bord à bord", () => {
    expect(largestDisc(AREA, [])).toEqual({ x: 640, y: 400, r: 400 - DISC_GAP });
  });
  it("ne couvre ni barre ni fenêtre, et reste grand", () => {
    const d = largestDisc(AREA, [...BARS, WINDOW]);
    for (const z of [...BARS, WINDOW]) expect(gap(d, z)).toBeGreaterThanOrEqual(DISC_GAP - 1e-6);
    expect(d.r).toBeGreaterThan(300);
  });
  it("de la place à revendre en largeur : au milieu de la place libre, pas collé à la fenêtre", () => {
    const wall = { x: 1200, y: 0, w: 80, h: 800 };
    const d = largestDisc({ w: 1280, h: 400 }, [wall]);
    expect(Math.abs(d.x - 600)).toBeLessThanOrEqual(8);
  });
  it("tableau plein ou pas encore mesuré : rayon nul, jamais négatif", () => {
    expect(largestDisc(AREA, [{ x: 0, y: 0, w: 1280, h: 800 }]).r).toBe(0);
    expect(largestDisc({ w: 0, h: 0 }, []).r).toBe(0);
  });
});
