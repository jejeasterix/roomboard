import { describe, expect, it, vi } from "vitest";
import { machineFontAvailable, parseFcList } from "./fonts-node";

describe("OI9 : polices de la machine (CLI)", () => {
  it("lit fc-list : noms séparés par des virgules, casse et blancs ignorés", () => {
    expect([...parseFcList("DejaVu Sans,DejaVu Sans Condensed\nLiberation Serif\n\nA\\,B\n")]).toEqual(["dejavusans", "dejavusanscondensed", "liberationserif", "a,b"]);
  });
  it("disponible = listée par fc-list ou livrée (Carlito) ; liste lue une fois", () => {
    const list = vi.fn(() => "Liberation Serif\nPerpetua\n");
    const available = machineFontAvailable(list);
    expect([available("Perpetua"), available("liberation serif"), available("Carlito"), available("Albertus Medium")]).toEqual([true, true, true, false]);
    expect(list).toHaveBeenCalledTimes(1);
  });
  it("sans fc-list : règle prudente (polices courantes seules)", () => {
    const available = machineFontAvailable(() => null);
    expect([available("Times New Roman"), available("Perpetua")]).toEqual([true, false]);
  });
});
