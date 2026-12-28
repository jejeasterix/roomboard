import { describe, expect, it } from "vitest";
import type { CoreDocument, TextElement } from "../../core/api";
import { realCore } from "../../test-support/real-core";
import { composeInsert } from "../tools/compose";
import { addCenteredText, centerOf, DEFAULT_MATHS, isMathsTool, lineHeight, MATHS_TOOL_IDS, unitOf, unitsOf } from "./kind";
import { MATHS_KINDS, normalizeMaths } from "./registry";

const measure = (s: string, size: number): number => s.length * size * 0.6;
const STYLE = { color: "#1e1e1e", width: 2 };

describe("OH48 contrat des sortes (DA-1, #6)", () => {
  it("OH48 kind : cinq ids, dans l'ordre du cadrage ; isMathsTool les reconnaît seuls", () => {
    expect(MATHS_TOOL_IDS).toEqual(["times-table", "number-line", "fractions", "base-ten", "money"]);
    expect(MATHS_TOOL_IDS.every(isMathsTool)).toBe(true);
    expect(isMathsTool("polygon")).toBe(false);
  });
  it("OH48 kind : réglages de départ du #6", () => {
    expect(DEFAULT_MATHS).toEqual({
      timesTable: { n: 0 },
      numberLine: { start: 0, end: 10, step: 1, minor: false, numbers: true },
      fractions: { parts: 4, shape: "bar", write: false },
      baseTen: { block: "unit" },
      money: { mark: "EUR/coin/100" },
    });
  });
  it("OH48 kind : unitsOf : un groupe extérieur (membres dans l'ordre de la page) et les éléments libres ; unitOf", () => {
    const doc = realCore.blank();
    const page = doc.pageIds()[0]!;
    const add = (x: number): string => doc.apply({ type: "AddShape", page, shape: "rect", x0: x, y0: 0, x1: x + 10, y1: 10, style: STYLE, fill: null }).ids[0]!;
    const a = add(0);
    const b = add(20);
    const c = add(40);
    doc.apply({ type: "Group", ids: [a, c] });
    const units = unitsOf(doc, page);
    expect(units).toHaveLength(2);
    expect(units.find((u) => u.length === 2)?.slice().sort()).toEqual([a, c].sort());
    expect(units.find((u) => u.length === 1)).toEqual([b]);
    expect(unitOf(doc, page, c).slice().sort()).toEqual([a, c].sort());
    expect(unitOf(doc, page, b)).toEqual([b]);
  });
  it("OH48 kind : addCenteredText : centré sur cx, boîte du Point, alignement centré ; opacité 0 écrite", () => {
    const doc = realCore.blank();
    const page = doc.pageIds()[0]!;
    const ctx = { doc, insert: (src: CoreDocument) => doc.insertFragment(src, page, 0, 0) };
    const ch = composeInsert(ctx, page, (add, fp) => {
      const a = addCenteredText(add, fp, 500, 100, "12", 32, "#1e1e1e", measure);
      const b = addCenteredText(add, fp, 700, 100, "13", 32, "#1e1e1e", measure, 0);
      return a === null || b === null ? null : [a, b];
    })!;
    const [ta, tb] = ch.ids.map((id) => doc.element(id) as TextElement);
    const w = Math.ceil(measure("12", 32) + 16);
    expect(ta!.text.boxWidth).toBe(w);
    expect(ta!.text.boxHeight).toBe(lineHeight(32));
    expect(ta!.transform[4] + w / 2).toBeCloseTo(500, 6);
    expect(ta!.transform[5]).toBeCloseTo(100, 6);
    expect(ta!.look?.textAlign).toBe("center");
    expect(ta!.look?.opacity).toBeUndefined();
    expect(tb!.look?.opacity).toBe(0);
    expect(centerOf(doc, [ta!.id])![0]).toBeCloseTo(500, 0);
  });
  it("OH48 registre : une ligne par sorte branchée ; normalizeMaths rend les mêmes réglages", () => {
    expect(Object.keys(MATHS_KINDS)).toEqual(["times-table", "number-line", "fractions", "base-ten", "money"]);
    expect(normalizeMaths(DEFAULT_MATHS)).toBe(DEFAULT_MATHS);
  });
});
