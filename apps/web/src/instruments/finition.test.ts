import { describe, expect, it } from "vitest";
import { IDENTITY } from "../engine/camera";
import { DEFAULT_PREFS, LABEL_END_PAD_PX, labelBeside, padLabel, type PaintPart, type PaintView } from "./model";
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
  it("labelBeside : le libellé ne touche jamais la ligne, à tout angle", () => {
    const w = 40, h = 13, gap = 6;
    for (let deg = 0; deg < 360; deg += 15) {
      const dir: [number, number] = [Math.cos((deg * Math.PI) / 180), -Math.sin((deg * Math.PI) / 180)];
      const [cx, cy] = labelBeside([300, 300], dir, w, h, gap);
      const dist = Math.abs((cx - 300) * -dir[1] + (cy - 300) * dir[0]);
      const half = (w / 2) * Math.abs(dir[1]) + (h / 2) * Math.abs(dir[0]);
      expect(dist).toBeGreaterThanOrEqual(half + gap - 1e-9);
    }
    expect(labelBeside([0, 0], [1, 0], 40, 13, 6)[1]).toBeLessThan(0);
  });
  it("rapporteur : la marque s'arrête avant les chiffres intérieurs", () => {
    const R = 400;
    expect(markEndRadius(R, 1)).toBeLessThanOrEqual(R - (46 + 7));
    expect(markEndRadius(40, 1)).toBeGreaterThanOrEqual(0.72 * 40);
    const p = PROTRACTOR.create({ id: "p", page: "p", at: [0, 0] }, scale, DEFAULT_PREFS);
    expect(p.size).toBeGreaterThan(0);
  });
});
