import { describe, expect, it } from "vitest";
import type { ElementView } from "../../core/api";
import { hasShadow, paintedBounds, snapshotName } from "./solid-shadow";

describe("OT89 : l'ombre d'un solide déborde de sa boîte", () => {
  it("le nom de l'instantané le dit ; un ancien nom, non", () => {
    expect(hasShadow(snapshotName("Cube.glb", true))).toBe(true);
    expect(snapshotName("Cube.glb", false)).toBe("Cube.glb.png");
    expect([hasShadow("Cube.glb.png"), hasShadow(undefined)]).toEqual([false, false]);
  });

  it("paintedBounds : la boîte s'élargit pour l'ombre, pas pour un ancien solide", () => {
    const solid = (id: string): ElementView => ({ id, kind: "model3d", transform: [1, 0, 0, 1, 10, 20], model3d: { asset: "g", format: "glb", w: 100, h: 200, files: [], yaw: 0, pitch: 0, snapshot: id } });
    const doc = {
      bounds: () => ({ x0: 0, y0: 0, x1: 110, y1: 220 }),
      element: solid,
      asset: (id: string) => ({ name: snapshotName("Cube.glb", id === "neuf") }),
    };
    expect(paintedBounds(doc, ["ancien"])).toEqual({ x0: 0, y0: 0, x1: 110, y1: 220 });
    expect(paintedBounds(doc, ["ancien", "neuf"])).toEqual({ x0: 0, y0: 0, x1: 140, y1: 280 });
    expect(paintedBounds({ ...doc, bounds: () => null }, ["neuf"])).toBeNull();
  });
});
