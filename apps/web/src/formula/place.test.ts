import { describe, expect, it } from "vitest";
import type { AssetRef } from "../core/api";
import { FORMULA_SCALE, newFormulaCommand } from "./place";

const asset: AssetRef = { id: "sha", name: "formule.png", mime: "image/png", size: 10 };

describe("pose d'une formule (OH46 M4, #26, #28)", () => {
  it("image ×4 centrée sur le point touché, à sa taille d'écran", () => {
    const cmd = newFormulaCommand("p1", asset, 400, 200, [1000, 500]);
    expect(FORMULA_SCALE).toBe(4);
    expect(cmd).toEqual({ type: "AddImage", page: "p1", asset, w: 400, h: 200, matrix: [0.25, 0, 0, 0.25, 950, 475] });
  });
});
