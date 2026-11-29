import { describe, expect, it } from "vitest";
import { AXES_KIND, GRID_KINDS, type GridLevel, type GridView } from "../core/api";
import { axesLevel, axesOf, coordText, coordsOf, nextPointName, pointLabel, withOrigin } from "./repere";

const level = (kind: string, over: Partial<GridLevel> = {}): GridLevel => ({
  kind, spacingX: 40, spacingY: 40, originX: 0, originY: 0, color: "#000000", line: "solid", lineWidth: 1, snap: false, visible: true, ...over,
});
const view = (levels: GridLevel[]): GridView => ({ visible: true, snap: false, above: false, levels });

describe("repere (OG73 T17)", () => {
  it("axesOf : premier niveau axes ; aucun : null", () => {
    const a = level(AXES_KIND, { originX: 10 });
    const b = level(AXES_KIND, { originX: 20 });
    expect(axesOf(view([level("squares"), a, b]))).toBe(a);
    expect(axesOf(view([level("squares")]))).toBeNull();
    expect(axesOf(null)).toBeNull();
    expect(axesOf(undefined)).toBeNull();
  });

  it("coordsOf : y vers le haut", () => {
    const a = level(AXES_KIND, { originX: 100, originY: 200, spacingX: 40, spacingY: 20 });
    expect(coordsOf(a, 180, 160)).toEqual([2, 2]);
    expect(coordsOf(a, 60, 240)).toEqual([-1, -2]);
    expect(coordsOf(a, 100, 200)).toEqual([0, 0]);
  });

  it("coordText : 2 ; −1 ; 0,5 ; −0,25 ; jamais −0 ; arrondi au centième", () => {
    expect(coordText(2)).toBe("2");
    expect(coordText(-1)).toBe("−1");
    expect(coordText(0.5)).toBe("0,5");
    expect(coordText(-0.25)).toBe("−0,25");
    expect(coordText(-0)).toBe("0");
    expect(coordText(-0.001)).toBe("0");
    expect(coordText(1.2345)).toBe("1,23");
    expect(coordText(2.999)).toBe("3");
  });

  it("pointLabel : « A (2 ; 3) », « B (−1 ; 0) », sans repère « A »", () => {
    expect(pointLabel("A", [2, 3])).toBe("A (2 ; 3)");
    expect(pointLabel("B", [-1, 0])).toBe("B (−1 ; 0)");
    expect(pointLabel("A", null)).toBe("A");
  });

  it("nextPointName : [] → A ; [« A (2 ; 3) »] → B ; « Alice » ne prend pas A ; « A1 » pris → suite ; A…Z pris → A1", () => {
    expect(nextPointName([])).toBe("A");
    expect(nextPointName(["A (2 ; 3)"])).toBe("B");
    expect(nextPointName(["Alice"])).toBe("A");
    expect(nextPointName(["A", "B", "C"])).toBe("D");
    const all = Array.from({ length: 26 }, (_, i) => String.fromCharCode(65 + i));
    expect(nextPointName(all)).toBe("A1");
    expect(nextPointName([...all, "A1"])).toBe("B1");
    expect(nextPointName([...all, ...all.map((c) => `${c}1`)])).toBe("A2");
  });

  it("axesLevel : snap faux, lineWidth 2", () => {
    const l = axesLevel([120, 80], 40, "#112233");
    expect(l).toEqual({ kind: AXES_KIND, spacingX: 40, spacingY: 40, originX: 120, originY: 80, color: "#112233", line: "solid", lineWidth: 2, snap: false, visible: true });
  });

  it("withOrigin : seul le niveau axes change", () => {
    const sq = level("squares");
    const ax = axesLevel([0, 0], 40, "#112233");
    const g = view([sq, ax]);
    const h = withOrigin(g, 60, 90);
    expect(h.levels[0]).toBe(sq);
    expect(h.levels[1]).toEqual({ ...ax, originX: 60, originY: 90 });
    expect(h.visible).toBe(g.visible);
    expect(withOrigin(view([sq]), 1, 2)).toEqual(view([sq]));
  });

  it("AXES_KIND hors de GRID_KINDS", () => {
    expect(AXES_KIND).toBe("axes");
    expect((GRID_KINDS as readonly string[]).includes(AXES_KIND)).toBe(false);
  });
});
