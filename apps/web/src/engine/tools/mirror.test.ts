import { describe, expect, it } from "vitest";
import type { Bounds, GridLevel, GridView } from "../../core/api";
import { AXIS_MESSAGE, AXIS_REACH_PX, AXIS_REACH_TOUCH_PX, axisLinesOf, hasAxisLines, mirrorMembers, nearestAxis, stepAxis, type AxisLines } from "./mirror";

const level = (kind: string, sx: number, sy = sx, o: Partial<GridLevel> = {}): GridLevel => ({
  kind, spacingX: sx, spacingY: sy, originX: 0, originY: 0, color: "#cccccc", line: "solid", lineWidth: 1, snap: true, visible: true, ...o,
});
const grid = (levels: GridLevel[], visible = true): GridView => ({ visible, snap: true, above: false, levels });
const rect = (x1: number, y1: number): Bounds => ({ x0: 0, y0: 0, x1, y1 });
const LINES: AxisLines = { v: [0, 40, 80, 120], h: [0, 40, 80] };
const box = (x0: number, y0: number, x1: number, y1: number): Bounds => ({ x0, y0, x1, y1 });

describe("mirror : lignes candidates (OG73 L3)", () => {
  it("carreaux 40 : verticales et horizontales dans le rectangle", () => {
    expect(axisLinesOf(grid([level("squares", 40)]), rect(120, 80))).toEqual({ v: [0, 40, 80, 120], h: [0, 40, 80] });
    expect(AXIS_MESSAGE).toBe("Touchez une ligne de la grille");
    expect(AXIS_REACH_TOUCH_PX).toBe(24);
    expect(AXIS_REACH_PX).toBe(12);
  });

  it("isométrique : verticales seules au pas s·√3/2", () => {
    const l = axisLinesOf(grid([level("isometric", 40)]), rect(100, 100));
    const h = (40 * Math.sqrt(3)) / 2;
    expect(l.h).toEqual([]);
    expect(l.v).toHaveLength(3);
    expect(l.v[1]).toBeCloseTo(h, 9);
    expect(l.v[2]).toBeCloseTo(2 * h, 9);
  });

  it("lignes : horizontales seules ; portée : cinq lignes par mesure", () => {
    expect(axisLinesOf(grid([level("lines", 0, 30, { originY: 5 })]), rect(100, 100))).toEqual({ v: [], h: [5, 35, 65, 95] });
    expect(axisLinesOf(grid([level("music", 0, 10)]), rect(100, 120))).toEqual({ v: [], h: [0, 10, 20, 30, 40, 100, 110, 120] });
  });

  it("Seyès : horizontales au quart", () => {
    const l = axisLinesOf(grid([level("seyes", 32, 32)]), rect(64, 16));
    expect(l.v).toEqual([0, 32, 64]);
    expect(l.h).toEqual([0, 8, 16]);
  });

  it("grille invisible, niveau invisible, type inconnu : aucune ligne ; hasAxisLines faux", () => {
    const none = { v: [], h: [] };
    for (const g of [grid([level("squares", 40)], false), grid([level("squares", 40, 40, { visible: false })]), grid([level("zigzag", 40)]), null, undefined]) {
      expect(axisLinesOf(g, rect(120, 80))).toEqual(none);
      expect(hasAxisLines(g)).toBe(false);
    }
    expect(hasAxisLines(grid([level("squares", 40)]))).toBe(true);
    expect(axisLinesOf(grid([level("squares", 0.001)]), rect(1000, 1000))).toEqual(none);
  });

  it("nearestAxis : la plus proche dans la portée ; hors portée : null ; égalité : verticale", () => {
    expect(nearestAxis(LINES, 83, 200, 12)).toEqual({ dir: "v", x: 80 });
    expect(nearestAxis(LINES, 200, 38, 12)).toEqual({ dir: "h", y: 40 });
    expect(nearestAxis(LINES, 20, 20, 12)).toBeNull();
    expect(nearestAxis(LINES, 42, 42, 12)).toEqual({ dir: "v", x: 40 });
    expect(nearestAxis({ v: [], h: [] }, 0, 0, 12)).toBeNull();
  });

  it("stepAxis : ← ← depuis rien : deux lignes à gauche de la ligne du bord droit ; Maj : 5 ; borne", () => {
    expect(stepAxis(LINES, null, box(10, 10, 85, 30), "left", 2)).toEqual({ dir: "v", x: 0 });
    expect(stepAxis(LINES, null, box(10, 10, 41, 30), "left", 1)).toEqual({ dir: "v", x: 0 });
    expect(stepAxis(LINES, { dir: "v", x: 40 }, box(0, 0, 85, 30), "right", 1)).toEqual({ dir: "v", x: 80 });
    expect(stepAxis(LINES, { dir: "v", x: 40 }, box(0, 0, 85, 30), "right", 5)).toEqual({ dir: "v", x: 120 });
    expect(stepAxis(LINES, { dir: "v", x: 40 }, box(0, 0, 85, 30), "left", 5)).toEqual({ dir: "v", x: 0 });
    expect(stepAxis({ v: [], h: [] }, null, box(0, 0, 1, 1), "left", 1)).toBeNull();
  });

  it("stepAxis : ↑ ↓ : horizontales depuis le bord bas ; d'une autre direction : on repart du bord", () => {
    expect(stepAxis(LINES, null, box(0, 0, 10, 78), "up", 1)).toEqual({ dir: "h", y: 40 });
    expect(stepAxis(LINES, null, box(0, 0, 10, 38), "down", 1)).toEqual({ dir: "h", y: 80 });
    expect(stepAxis(LINES, { dir: "v", x: 120 }, box(0, 0, 10, 38), "down", 1)).toEqual({ dir: "h", y: 80 });
    expect(stepAxis(LINES, { dir: "h", y: 0 }, box(0, 0, 10, 78), "down", 1)).toEqual({ dir: "h", y: 40 });
  });

  it("mirrorMembers : fill en matrix, texte en place, tableau en place, genre inconnu omis", () => {
    const kinds: Record<string, string> = { f: "fill", t: "text", g: "table", u: "mystere", s: "shape" };
    const doc = {
      element: (id: string) => (id in kinds ? ({ kind: kinds[id] } as never) : null),
      bounds: (ids: readonly string[]) => (ids[0] === "s" ? null : box(0, 0, 10, 10)),
    };
    expect(mirrorMembers(doc, ["f", "t", "g", "u", "s", "absent"])).toEqual([
      { id: "f", reach: "matrix", bounds: box(0, 0, 10, 10) },
      { id: "t", reach: "place", bounds: box(0, 0, 10, 10) },
      { id: "g", reach: "place", bounds: box(0, 0, 10, 10) },
    ]);
  });
});

describe("mirror : axes du Repère (OG73 L4, D24, D29)", () => {
  it("OG73 repère : les axes du Repère sont des lignes candidates", () => {
    const axes = level("axes", 40, 40, { originX: 100, originY: 60, snap: false, lineWidth: 2 });
    // Carreaux 40 et repère hors des lignes : x = 100 et y = 60 s'ajoutent, triés, sans doublon.
    expect(axisLinesOf(grid([level("squares", 40), axes]), rect(120, 80))).toEqual({ v: [0, 40, 80, 100, 120], h: [0, 40, 60, 80] });
    // Repère sur une ligne : aucun doublon ; hors du rectangle : ignoré.
    const onLine = level("axes", 40, 40, { originX: 40, originY: 200 });
    expect(axisLinesOf(grid([level("squares", 40), onLine]), rect(120, 80))).toEqual({ v: [0, 40, 80, 120], h: [0, 40, 80] });
    // Niveau du repère caché : rien de plus ; isométrique : l'axe des ordonnées s'ajoute aussi aux horizontales.
    expect(axisLinesOf(grid([level("squares", 40), { ...axes, visible: false }]), rect(120, 80))).toEqual({ v: [0, 40, 80, 120], h: [0, 40, 80] });
    expect(axisLinesOf(grid([level("isometric", 40), axes]), rect(120, 80)).h).toEqual([60]);
  });
});
