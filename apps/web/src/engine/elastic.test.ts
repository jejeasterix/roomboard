import { describe, expect, it } from "vitest";
import { OPEN_COLOR } from "../ui/open-color";
import { DEFAULT_ITEM_STYLE } from "./item-style";
import { DEFAULT_ELASTIC, ELASTIC_COLORS, ELASTIC_WIDTH, traceStyleOf } from "./elastic";

describe("OH47 élastique (M17, #31 à #33)", () => {
  it("OH47 ELASTIC_COLORS : six couleurs nommées, nuance 800 d'open-color, sans le violet de l'accent", () => {
    expect(ELASTIC_COLORS.map((c) => c.label)).toEqual(["Rouge", "Orange", "Jaune", "Vert", "Bleu", "Violet"]);
    expect(ELASTIC_COLORS.map((c) => c.color)).toEqual([OPEN_COLOR[2]![4], OPEN_COLOR[13]![4], OPEN_COLOR[12]![4], OPEN_COLOR[10]![4], OPEN_COLOR[7]![4], OPEN_COLOR[4]![4]]);
    expect(ELASTIC_COLORS.map((c) => c.color.toLowerCase())).not.toContain("#6044eb");
    expect(DEFAULT_ELASTIC).toBe("#e03131");
  });
  it("OH47 traceStyleOf : sans élastique, le style courant tel quel", () => {
    const item = { ...DEFAULT_ITEM_STYLE, color: "#123456", width: 2, background: "#ffec99" };
    expect(traceStyleOf(item, null)).toBe(item);
  });
  it("OH47 traceStyleOf : élastique : sa couleur, épais (8), sans fond, net, trait plein ; le reste gardé", () => {
    const item = { ...DEFAULT_ITEM_STYLE, color: "#123456", width: 2, background: "#ffec99", roughness: 1 as const, strokeStyle: "dashed" as const, opacity: 60 };
    expect(traceStyleOf(item, "#2f9e44")).toEqual({ ...item, color: "#2f9e44", width: ELASTIC_WIDTH, background: null, roughness: 0, strokeStyle: "solid" });
    expect(ELASTIC_WIDTH).toBe(8);
  });
});
