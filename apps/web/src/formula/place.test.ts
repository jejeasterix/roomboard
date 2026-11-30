import { describe, expect, it } from "vitest";
import type { AssetRef, Matrix } from "../core/api";
import { FORMULA_SCALE, newFormulaCommand, replaceFormulaCommands } from "./place";

const asset: AssetRef = { id: "sha", name: "formule.png", mime: "image/png", size: 10 };

describe("pose d'une formule (OH46 M4, #26, #28)", () => {
  it("image ×4 centrée sur le point touché, à sa taille d'écran", () => {
    const cmd = newFormulaCommand("p1", asset, 400, 200, [1000, 500]);
    expect(FORMULA_SCALE).toBe(4);
    expect(cmd).toEqual({ type: "AddImage", page: "p1", asset, w: 400, h: 200, matrix: [0.25, 0, 0, 0.25, 950, 475] });
  });

  it("modifier : retire l'ancienne, pose la nouvelle au même coin et à la même échelle, à son rang ; une seule liste", () => {
    const old: Matrix = [0.5, 0, 0, 0.5, 100, 60];
    const cmds = replaceFormulaCommands({ id: "f", transform: old }, ["a", "f", "b", "c"], "p1", asset, 400, 200);
    expect(cmds).toEqual([
      { type: "Delete", ids: ["f"] },
      { type: "AddImage", page: "p1", asset, w: 400, h: 200, matrix: [0.5, 0, 0, 0.5, 100, 60] },
      // La nouvelle arrive en haut : ce qui était au-dessus de l'ancienne remonte d'un rang, la formule reprend le sien.
      { type: "Restack", ids: ["b", "c"], to: 2 },
    ]);
  });

  it("modifier la formule du haut de la pile : aucun Restack", () => {
    const cmds = replaceFormulaCommands({ id: "f", transform: [0.25, 0, 0, 0.25, 0, 0] }, ["a", "f"], "p1", asset, 40, 20);
    expect(cmds.map((c) => c.type)).toEqual(["Delete", "AddImage"]);
  });
});
