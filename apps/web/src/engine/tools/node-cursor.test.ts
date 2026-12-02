import { describe, expect, it } from "vitest";
import type { GridView } from "../../core/api";
import { realCore } from "../../test-support/real-core";
import { CURSOR_HOME_PX, createNodeCursor } from "./node-cursor";

const grid = (kind: string, snap = true): GridView => ({
  visible: true,
  snap,
  above: false,
  levels: [{ kind, spacingX: 40, spacingY: 40, originX: 0, originY: 0, color: "#cccccc", line: "solid", lineWidth: 1, snap: true, visible: true }],
});

function setup(g: GridView) {
  const doc = realCore.blank();
  const page = doc.pageIds()[0]!;
  doc.apply({ type: "SetGrid", page, grid: g });
  let changes = 0;
  const nc = createNodeCursor({ doc, page: () => page, camera: () => ({ zoom: 1, tx: 0, ty: 0 }) }, () => {
    changes++;
  });
  return { nc, changes: () => changes };
}

describe("OG73 curseur-nœud commun (D35)", () => {
  it("show au nœud ; sans départ : CURSOR_HOME_PX ; move ×2 → deux nœuds ; hide", () => {
    const s = setup(grid("squares"));
    expect(s.nc.at()).toBeNull();
    s.nc.move("right", 1);
    expect(s.nc.at()).toBeNull();
    s.nc.show([83, 118]);
    expect(s.nc.at()).toEqual([80, 120]);
    expect(s.nc.lattice()).not.toBeNull();
    s.nc.move("right", 1);
    s.nc.move("down", 1);
    expect(s.nc.at()).toEqual([120, 160]);
    s.nc.move("left", 2);
    expect(s.nc.at()).toEqual([40, 160]);
    s.nc.hide();
    expect(s.nc.at()).toBeNull();
    s.nc.show(null);
    expect(s.nc.at()).toEqual([CURSOR_HOME_PX[0], CURSOR_HOME_PX[1]]);
    expect(s.changes()).toBe(5);
  });

  it("isométrique : → puis → suivent le zigzag de la rangée de départ", () => {
    const s = setup(grid("isometric"));
    s.nc.show([0, 0]);
    const y0 = s.nc.at()![1];
    s.nc.move("right", 1);
    const a = s.nc.at()!;
    s.nc.move("right", 1);
    const b = s.nc.at()!;
    expect(a[0]).toBeGreaterThan(0);
    expect(b[0]).toBeGreaterThan(a[0]);
    // Deux pas à droite reviennent à la rangée de départ (zigzag), sans dériver.
    expect(b[1]).toBeCloseTo(y0, 6);
  });

  it("aimant coupé : point brut, maille nulle, pas libre", () => {
    const s = setup(grid("squares", false));
    s.nc.show([83, 118]);
    expect(s.nc.at()).toEqual([83, 118]);
    expect(s.nc.lattice()).toBeNull();
    s.nc.move("right", 1);
    expect(s.nc.at()![0]).toBeGreaterThan(83);
  });
});
