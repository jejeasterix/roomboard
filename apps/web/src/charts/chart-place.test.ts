import { describe, expect, it } from "vitest";
import { placeChart } from "./chart-place";

const PAGE = { x0: 0, y0: 0, x1: 1920, y1: 1080 };
const inside = (p: { x: number; y: number; scale: number }) => p.x >= 0 && p.y >= 0 && p.x + 720 * p.scale <= 1920 && p.y + 480 * p.scale <= 1080;
const covers = (p: { x: number; y: number; scale: number }, t: { x0: number; y0: number; x1: number; y1: number }) =>
  p.x < t.x1 && p.x + 720 * p.scale > t.x0 && p.y < t.y1 && p.y + 480 * p.scale > t.y0;

describe("OT36 C23 : le diagramme se pose dans la page", () => {
  it("à droite du tableau quand la place y est (comme avant)", () => {
    expect(placeChart({ x0: 100, y0: 100, x1: 600, y1: 400 }, PAGE, 720, 480)).toEqual({ x: 624, y: 100, scale: 1 });
  });
  it.each([
    ["au milieu, à droite", { x0: 1100, y0: 100, x1: 1600, y1: 400 }],
    ["en bas à droite", { x0: 1300, y0: 700, x1: 1900, y1: 1050 }],
    ["large, en haut", { x0: 100, y0: 40, x1: 1800, y1: 500 }],
    ["large, au centre", { x0: 500, y0: 300, x1: 1500, y1: 780 }],
  ])("tableau %s : dans la page, sans le couvrir", (_n, t) => {
    const p = placeChart(t, PAGE, 720, 480);
    expect(inside(p)).toBe(true);
    expect(covers(p, t)).toBe(false);
  });
  it("tableau qui prend toute la page : dans la page quand même", () => {
    expect(inside(placeChart(PAGE, PAGE, 720, 480))).toBe(true);
  });
  it("page sans cadre (infinie) : à droite", () => {
    expect(placeChart({ x0: 5000, y0: 10, x1: 6000, y1: 20 }, null, 720, 480)).toEqual({ x: 6024, y: 10, scale: 1 });
  });
});
