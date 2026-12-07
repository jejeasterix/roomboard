import { describe, expect, it } from "vitest";
import { CHART_ASSET_NAME, CHART_KEY, decodeChart, encodeChart, sameChart, type ChartSpec } from "./chart-file";

const spec: ChartSpec = { v: 1, table: "t1", type: "barres", titre: "Élèves", noms: ["Rouge", "Bleu"], valeurs: [5, 8] };

describe("chart-file (OK16, DA-1)", () => {
  it("noms fixes", () => {
    expect(CHART_KEY).toBe("roomboard-diagramme");
    expect(CHART_ASSET_NAME).toBe("diagramme.png");
  });
  it("aller-retour", () => {
    expect(decodeChart(encodeChart(spec))).toEqual(spec);
    expect(decodeChart(encodeChart({ ...spec, type: "camembert" }))?.type).toBe("camembert");
  });
  it("refuse ce qui n'est pas un diagramme lisible (une version plus récente garde son image)", () => {
    for (const bad of ["", "{", "null", "[]", JSON.stringify({ ...spec, v: 2 }), JSON.stringify({ ...spec, type: "courbe" }),
      JSON.stringify({ ...spec, noms: ["a"] }), JSON.stringify({ ...spec, valeurs: ["5", 8] }), JSON.stringify({ ...spec, valeurs: [Infinity, 1] }),
      JSON.stringify({ ...spec, table: 3 }), JSON.stringify({ ...spec, titre: 1 })]) {
      expect(decodeChart(bad)).toBeNull();
    }
  });
  it("sameChart compare titre, noms et valeurs", () => {
    expect(sameChart(spec, { titre: "Élèves", noms: ["Rouge", "Bleu"], valeurs: [5, 8] })).toBe(true);
    expect(sameChart(spec, { titre: "Élèves", noms: ["Rouge", "Bleu"], valeurs: [5, 9] })).toBe(false);
    expect(sameChart(spec, { titre: "", noms: ["Rouge", "Bleu"], valeurs: [5, 8] })).toBe(false);
    expect(sameChart(spec, { titre: "Élèves", noms: ["Rouge", "Vert"], valeurs: [5, 8] })).toBe(false);
  });
});
