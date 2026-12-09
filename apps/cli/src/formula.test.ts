import { describe, expect, it } from "vitest";
import { createAssetStore } from "../../web/src/core/asset-store";
import { withFormulaSource } from "../../web/src/formula/formula-file";
import { formulaSources, stateOf } from "./state";
import { WEB_SRC } from "./testing";
import { loadCore } from "./wasm-node";

/** PNG 1 × 1 RVBA minimal. */
const PNG = Uint8Array.from(atob("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg=="), (c) => c.charCodeAt(0));

describe("CLI : formule posée (OH46 M4, DA-3)", () => {
  it("state : l'image d'une formule porte `formula` (sa source, lue dans le PNG) ; une image ordinaire non", async () => {
    const doc = (await loadCore(WEB_SRC)).blank();
    const assets = createAssetStore();
    const page = doc.pageIds()[0]!;
    const f = await assets.put(new Blob([withFormulaSource(PNG, "\\frac12")], { type: "image/png" }));
    const p = await assets.put(new Blob([PNG], { type: "image/png" }));
    const idF = doc.apply({ type: "AddImage", page, asset: { id: f, name: "formule.png", mime: "image/png", size: 1 }, w: 1, h: 1, matrix: [1, 0, 0, 1, 0, 0] }).ids[0]!;
    const idP = doc.apply({ type: "AddImage", page, asset: { id: p, name: "photo.png", mime: "image/png", size: 1 }, w: 1, h: 1, matrix: [1, 0, 0, 1, 9, 9] }).ids[0]!;
    const formulas = await formulaSources(doc, assets);
    expect([...formulas]).toEqual([[f, "\\frac12"]]);
    const els = stateOf(doc, null, { formulas }).pages[0]!.elements;
    expect(els.find((e) => e.id === idF)).toMatchObject({ kind: "image", formula: "\\frac12" });
    expect(els.find((e) => e.id === idP)).not.toHaveProperty("formula");
  });

  it("sans `formulas` (lecture d'avant) : état inchangé", async () => {
    const doc = (await loadCore(WEB_SRC)).blank();
    expect(stateOf(doc, null)).toEqual(stateOf(doc, null, { formulas: new Map() }));
  });
});
