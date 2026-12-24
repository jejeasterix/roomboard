import { describe, expect, it, vi } from "vitest";
import type { Command } from "../core/api";
import { realCore } from "../test-support/real-core";
import { FORMULA_ASSET_NAME } from "./formula-file";
import { placeFormula, type FormulaTarget } from "./pose";

function target() {
  const doc = realCore.blank();
  const page = doc.pageIds()[0]!;
  const batches: Command[][] = [];
  const selected: string[][] = [];
  const t: FormulaTarget = {
    doc,
    page,
    assets: { put: vi.fn(async () => "a".repeat(64)) },
    run: (cmd) => { batches.push([cmd]); return doc.apply(cmd); },
    replaceElement: vi.fn((id: string, add: Command) => {
      const made = doc.apply(add).ids[0]!;
      doc.apply({ type: "Delete", ids: [id] });
      return made;
    }),
    wanted: () => true,
    select: (ids) => void selected.push([...ids]),
  };
  return { doc, page, t, batches, selected };
}
const rendered = { png: new Uint8Array([0x89, 0x50]), w: 400, h: 200 };

describe("poser une formule (OH46 M4, #26, #28)", () => {
  it("neuve : asset formule.png, un AddImage (une étape), choisie", async () => {
    const { doc, page, t, batches, selected } = target();
    const id = await placeFormula(t, rendered, { kind: "new", at: [500, 300] });
    expect(batches).toHaveLength(1);
    expect(batches[0]![0]).toMatchObject({ type: "AddImage", page, w: 400, h: 200, asset: { name: FORMULA_ASSET_NAME, mime: "image/png", size: 2 } });
    expect(doc.element(id!)?.kind).toBe("image");
    expect(selected).toEqual([[id]]);
  });

  it("modifier : remplacée par le moteur (une étape), même matrice, la nouvelle est choisie", async () => {
    const { doc, page, t, batches, selected } = target();
    const old = (await placeFormula(t, rendered, { kind: "new", at: [500, 300] }))!;
    const matrix = doc.element(old)!.transform;
    batches.length = 0;
    const id = await placeFormula(t, { ...rendered, w: 600 }, { kind: "edit", id: old });
    expect(batches).toEqual([]);
    expect(t.replaceElement).toHaveBeenCalledWith(old, expect.objectContaining({ type: "AddImage", page, w: 600, h: 200, matrix }));
    expect(selected.at(-1)).toEqual([id]);
  });

  it("OS6 : éditeur quitté pendant l'écriture de l'image : rien n'est posé", async () => {
    const { t, batches } = target();
    expect(await placeFormula({ ...t, wanted: () => false }, rendered, { kind: "new", at: [0, 0] })).toBeNull();
    expect(batches).toEqual([]);
  });

  it("modifier une formule disparue entre-temps : rien n'est écrit", async () => {
    const { t, batches } = target();
    expect(await placeFormula(t, rendered, { kind: "edit", id: "absent" })).toBeNull();
    expect(batches).toEqual([]);
  });
});
