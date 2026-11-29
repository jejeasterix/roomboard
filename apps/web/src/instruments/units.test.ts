import { describe, expect, it } from "vitest";
import type { GridView } from "../core/api";
import { angleLabel, cellOf, lengthLabel, scaleFrom, ticksOf } from "./units";

const level = (o: Partial<GridView["levels"][number]> = {}) => ({ kind: "squares", spacingX: 50, spacingY: 50, originX: 0, originY: 0, color: "#000", line: "solid", lineWidth: 1, snap: true, visible: true, ...o });
const grid = (o: Partial<GridView> = {}, l = level()): GridView => ({ visible: true, snap: true, above: false, levels: [l], ...o });
const A4 = { unit: "mm" as const, perMm: 6.5, width: 1920, height: 1358 };
const FREE = { unit: "cases" as const, perMm: 1920 / 297, width: 1920, height: 1080 };

describe("unités des instruments (OH45, #4)", () => {
  it("cellOf : grille affichée à pas égaux ; cachée ou pas inégaux : null", () => {
    expect(cellOf(grid())).toBe(50);
    expect(cellOf(grid({ visible: false }))).toBeNull();
    expect(cellOf(grid({}, level({ spacingY: 30 })))).toBeNull();
    expect(cellOf(null)).toBeNull();
  });
  it("scaleFrom : A4 en cm ; page à grille en cases (cm au choix) ; sans grille, cm de la règle de l'export", () => {
    expect(scaleFrom(A4, null, null)).toEqual({ unit: "cm", perMm: 6.5, cell: null });
    expect(scaleFrom(FREE, grid(), null)).toEqual({ unit: "cases", perMm: FREE.perMm, cell: 50 });
    expect(scaleFrom(FREE, grid(), "cm").unit).toBe("cm");
    expect(scaleFrom(FREE, null, "cases").unit).toBe("cm");
    expect(scaleFrom(FREE, null, null)).toEqual({ unit: "cm", perMm: FREE.perMm, cell: null });
  });
  it("ticksOf : mm si deux traits sont à 4 px au moins, sinon demi-cm, sinon cm ; chiffres aux cm", () => {
    const s = { unit: "cm" as const, perMm: 6.5, cell: null };
    const fine = ticksOf(150 * 6.5, s, 1);
    expect(fine).toHaveLength(151);
    expect(fine.filter((t) => t.label !== null).map((t) => t.label)).toEqual(Array.from({ length: 16 }, (_, k) => String(k)));
    expect(ticksOf(150 * 6.5, s, 0.5)).toHaveLength(31);
    expect(ticksOf(150 * 6.5, s, 0.1)).toHaveLength(16);
    const cases = ticksOf(200, { unit: "cases", perMm: 6.5, cell: 50 }, 1);
    expect(cases.map((t) => t.label)).toEqual(["0", "1", "2", "3", "4"]);
  });
  it("lengthLabel : « 3,5 cm » au mm près, « 4 cases » ; angleLabel : degrés entiers", () => {
    expect(lengthLabel(35 * 6.5, { unit: "cm", perMm: 6.5, cell: null })).toBe("3,5 cm");
    expect(lengthLabel(200.2 * 6.5, { unit: "cm", perMm: 6.5, cell: null })).toBe("20 cm");
    expect(lengthLabel(200, { unit: "cases", perMm: 6.5, cell: 50 })).toBe("4 cases");
    expect(angleLabel(29.6)).toBe("30°");
  });
});
