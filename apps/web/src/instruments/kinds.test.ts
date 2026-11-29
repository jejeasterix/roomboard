import { describe, expect, it } from "vitest";
import { INSTRUMENT_KINDS } from "./kinds";
import { DEFAULT_PREFS, INSTRUMENT_KIND_LIST } from "./model";

const scale = { unit: "cm" as const, perMm: 2, cell: null };
describe("registre des sortes (OH45, DA-5)", () => {
  it("quatre sortes, libellés français, clé = kind", () => {
    expect(Object.keys(INSTRUMENT_KINDS)).toEqual([...INSTRUMENT_KIND_LIST]);
    expect(INSTRUMENT_KIND_LIST.map((k) => INSTRUMENT_KINDS[k].label)).toEqual(["Règle", "Équerre", "Rapporteur", "Compas"]);
    for (const k of INSTRUMENT_KIND_LIST) expect(INSTRUMENT_KINDS[k].kind).toBe(k);
  });
  it("tailles par défaut : règle 15 cm, équerre 10 cm (45°) ou 8 cm (30° et 60°), rapporteur 6 cm, compas 4 cm", () => {
    const b = { id: "x", page: "p", at: [1, 2] as const };
    expect(INSTRUMENT_KINDS.ruler.create(b, scale, DEFAULT_PREFS).size).toBe(300);
    expect(INSTRUMENT_KINDS["set-square"].create(b, scale, DEFAULT_PREFS).size).toBe(200);
    expect(INSTRUMENT_KINDS["set-square"].create(b, scale, { ...DEFAULT_PREFS, square: "30-60" }).size).toBe(160);
    expect(INSTRUMENT_KINDS.protractor.create(b, scale, DEFAULT_PREFS).size).toBe(120);
    const c = INSTRUMENT_KINDS.compass.create(b, scale, DEFAULT_PREFS);
    expect([c.size, c.x, c.y, c.angle, c.page]).toEqual([80, 1, 2, 0, "p"]);
  });
});
