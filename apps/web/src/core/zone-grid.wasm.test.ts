// OK25 (T3) : zone quadrillée sur le vrai module Wasm — commande, vue, aimant limité à la zone, lignes, annulation.
import { describe, expect, it } from "vitest";
import { realCore } from "../test-support/real-core";
import type { GridView } from "./api";

const grid = (step: number): GridView => ({
  visible: true, snap: true, above: false,
  levels: [{ kind: "squares", spacingX: step, spacingY: step, originX: 0, originY: 0, color: "#94a3b8", line: "solid", lineWidth: 1, snap: true, visible: true }],
});

describe("zone quadrillée, vrai module (OK25)", () => {
  it("SetZoneGrid : vue `zone`, aimant dedans, grille de page dehors, Ctrl+Z", () => {
    const doc = realCore.blank();
    const page = doc.pageIds()[0]!;
    doc.apply({ type: "SetGrid", page, grid: grid(100) });
    const id = doc.apply({ type: "AddImage", page, asset: { id: "a".repeat(64), name: "zone-quadrillee.png", mime: "image/png", size: 9 }, w: 400, h: 300, matrix: [1, 0, 0, 1, 100, 100] }).ids[0]!;
    const el0 = doc.element(id);
    expect(el0?.kind === "image" && el0.zone).toBeFalsy();
    doc.apply({ type: "SetZoneGrid", id, grid: grid(40) });
    const el = doc.element(id);
    expect(el?.kind === "image" ? el.zone : null).toEqual(grid(40));
    expect(doc.snapPoint(page, 158, 183)).toEqual([140, 180]);
    expect(doc.snapPoint(page, 640, 40)).toEqual([600, 0]);
    expect(doc.snapDelta(page, [id], 63, 7)).toEqual([100, 0]);
    doc.undo();
    const back = doc.element(id);
    expect(back?.kind === "image" ? back.zone : "x").toBeUndefined();
    expect(doc.snapPoint(page, 158, 183)).toEqual([200, 200]);
  });
  it("zoneLines : lignes dans la zone, mêmes cases agrandie deux fois ; invisible : null", () => {
    const doc = realCore.blank();
    const a = doc.zoneLines(grid(40), [1, 0, 0, 1, 100, 100], 400, 300, 0, 0);
    expect((a?.levels[0]?.segments.length ?? 0) / 4).toBe(19);
    const b = doc.zoneLines(grid(40), [2, 0, 0, 2, 100, 100], 200, 150, 0, 0);
    expect(b?.levels[0]?.segments).toEqual(a?.levels[0]?.segments);
    expect(doc.zoneLines({ ...grid(40), visible: false }, [1, 0, 0, 1, 0, 0], 10, 10, 0, 0)).toBeNull();
  });
  it("SetZoneGrid sur un id inconnu : refus", () => {
    const doc = realCore.blank();
    expect(() => doc.apply({ type: "SetZoneGrid", id: "nulle-part", grid: grid(40) })).toThrow();
  });
});
