import { describe, expect, it } from "vitest";
import { IDENTITY } from "../engine/camera";
import { DEFAULT_PREFS, LABEL_END_PAD_PX, boxOfShapes, bubbleSpot, padLabel, type PaintPart, type PaintView } from "./model";
import { PROTRACTOR, markEndRadius } from "./protractor";
import { RULER, handleOf, thickness } from "./ruler";

const scale = { unit: "cm" as const, perMm: 6.5, cell: null };
const geo = { zoom: 1, scale };
const view: PaintView = { ...geo, camera: IDENTITY, dpr: 2, chosen: false, guidedEdge: null };

describe("Finition visuelle OH45", () => {
  it("padLabel : un libellé de bout reste à l'intérieur, les autres ne bougent pas", () => {
    expect(padLabel(0, 975, 1)).toBe(LABEL_END_PAD_PX);
    expect(padLabel(975, 975, 1)).toBe(975 - LABEL_END_PAD_PX);
    expect(padLabel(0, 975, 2)).toBe(LABEL_END_PAD_PX / 2);
    expect(padLabel(400, 975, 1)).toBe(400);
  });
  it("règle : le « 0 » et le dernier chiffre sont posés à au moins la marge des bouts", () => {
    const r = RULER.create({ id: "r", page: "p", at: [100, 200] }, scale, DEFAULT_PREFS);
    const labels = RULER.paint(r, view).filter((p): p is Extract<PaintPart, { tag: "text" }> => p.tag === "text");
    expect(labels[0]!.text).toBe("0");
    expect(labels[0]!.x - 100).toBeGreaterThanOrEqual(LABEL_END_PAD_PX);
    const last = labels[labels.length - 1]!;
    expect(100 + r.size - last.x).toBeGreaterThanOrEqual(LABEL_END_PAD_PX);
  });
  it("règle : la poignée de rotation est sous la rangée des chiffres, hors graduations", () => {
    const r = RULER.create({ id: "r", page: "p", at: [100, 200] }, scale, DEFAULT_PREFS);
    const [, hy] = handleOf(r, geo);
    expect(hy - 200 - 10).toBeGreaterThanOrEqual(28 + 7 + 4);
    expect(thickness(scale, 1) - (hy - 200) - 10).toBeGreaterThanOrEqual(10);
  });
  it("bubbleSpot : la bulle est hors de la boîte de l'instrument et dans la fenêtre", () => {
    const win = { x: 0, y: 0, w: 1000, h: 700 };
    const w = 40, h = 16;
    const overlap = (c: readonly [number, number], b: { x0: number; y0: number; x1: number; y1: number }) =>
      c[0] + w / 2 > b.x0 && c[0] - w / 2 < b.x1 && c[1] + h / 2 > b.y0 && c[1] - h / 2 < b.y1;
    const inside = (c: readonly [number, number]) => c[0] - w / 2 >= 0 && c[0] + w / 2 <= 1000 && c[1] - h / 2 >= 0 && c[1] + h / 2 <= 700;
    for (const b of [
      { x0: 300, y0: 100, x1: 700, y1: 300 },
      { x0: 300, y0: 400, x1: 700, y1: 690 },
      { x0: 0, y0: 0, x1: 1000, y1: 300 },
      { x0: 10, y0: 200, x1: 990, y1: 690 },
    ]) {
      const c = bubbleSpot(b, w, h, win, 8);
      expect(overlap(c, b)).toBe(false);
      expect(inside(c)).toBe(true);
    }
    expect(bubbleSpot({ x0: 300, y0: 100, x1: 700, y1: 300 }, w, h, win, 8)[1]).toBeGreaterThan(300);
    expect(bubbleSpot({ x0: 300, y0: 400, x1: 700, y1: 690 }, w, h, win, 8)[1]).toBeLessThan(400);
  });
  it("boxOfShapes : boîte englobante des zones, disques compris", () => {
    expect(boxOfShapes([{ zone: "body", kind: "poly", pts: [[0, 0], [10, 5]] }, { zone: "rotate", kind: "disc", c: [20, 20], r: 4 }])).toEqual({ x0: 0, y0: 0, x1: 24, y1: 24 });
  });
  it("rapporteur : la marque s'arrête avant les chiffres intérieurs", () => {
    const R = 400;
    expect(markEndRadius(R, 1)).toBeLessThanOrEqual(R - (46 + 7));
    expect(markEndRadius(40, 1)).toBeGreaterThanOrEqual(0.72 * 40);
    const p = PROTRACTOR.create({ id: "p", page: "p", at: [0, 0] }, scale, DEFAULT_PREFS);
    expect(p.size).toBeGreaterThan(0);
  });
});
