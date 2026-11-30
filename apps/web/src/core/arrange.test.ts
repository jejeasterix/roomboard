// OG23 (DA-2) : `planArrange`, portage de `plan` (crates/roomboard-core/src/arrange.rs) ; mêmes cas que
// `crates/roomboard-core/tests/arrange.rs`, joués sur des unités nues.
import { describe, expect, it } from "vitest";
import type { Bounds } from "./api";
import { ARRANGE_HOWS, arrangeUnknown, isArrangeHow, planArrange, mirrorPlan, planRotate, planRotateAbout, splitCellGuests, reachOfKind, rotationMatrix, rotationOf, type ArrangeUnit, type Reach } from "./arrange";

const box = (x0: number, y0: number, x1: number, y1: number): Bounds => ({ x0, y0, x1, y1 });
const one = (id: string, b: Bounds, reach: Reach = "matrix"): ArrangeUnit => ({ members: [{ id, reach, bounds: b }] });

describe("planArrange (OG23)", () => {
  it("align-left : chaque unité au bord gauche de la sélection, pas nul omis", () => {
    const plan = planArrange([one("a", box(40, 0, 90, 50)), one("b", box(200, 100, 250, 150)), one("c", box(120, 200, 170, 250))], "align-left");
    expect(plan).toEqual([["b", [1, 0, 0, 1, -160, 0]], ["c", [1, 0, 0, 1, -80, 0]]]);
  });

  it("align : une seule unité, aucun pas ; unité sans membre : rien", () => {
    expect(planArrange([one("a", box(0, 0, 10, 10))], "align-right")).toEqual([]);
    expect(planArrange([one("a", box(0, 0, 10, 10)), { members: [] }], "align-left")).toEqual([]);
    expect(planArrange([], "flip-h")).toEqual([]);
  });

  it("align-center, align-bottom : centre et bord de la sélection", () => {
    const units = [one("a", box(0, 0, 100, 20)), one("b", box(150, 50, 170, 60))];
    expect(planArrange(units, "align-center")).toEqual([["a", [1, 0, 0, 1, 35, 0]], ["b", [1, 0, 0, 1, -75, 0]]]);
    expect(planArrange(units, "align-bottom")).toEqual([["a", [1, 0, 0, 1, 0, 40]]]);
  });

  it("répartir : écarts égaux, les extrêmes restent ; moins de trois unités : rien", () => {
    const units = [one("a", box(0, 0, 100, 10)), one("c", box(300, 0, 400, 10)), one("b", box(150, 0, 170, 10))];
    expect(planArrange(units, "distribute-h")).toEqual([["b", [1, 0, 0, 1, 40, 0]]]);
    expect(planArrange(units.slice(0, 2), "distribute-h")).toEqual([]);
  });

  it("répartir des boîtes qui se chevauchent : par les centres, les deux extrêmes immobiles", () => {
    const units = [one("a", box(0, 0, 100, 20)), one("b", box(20, 30, 140, 50)), one("c", box(150, 60, 250, 80))];
    expect(planArrange(units, "distribute-h")).toEqual([["b", [1, 0, 0, 1, 45, 0]]]);
  });

  it("flip-h : matrice de miroir pour un trait ou une forme, place seule pour un texte", () => {
    const plan = planArrange([one("r", box(0, 0, 100, 50)), one("t", box(300, 0, 400, 30), "place")], "flip-h");
    expect(plan).toEqual([["r", [-1, 0, 0, 1, 400, 0]], ["t", [1, 0, 0, 1, -300, 0]]]);
  });

  it("quart de tour : rotate-cw autour du centre, un `place` centré ne bouge pas", () => {
    expect(planArrange([one("r", box(0, 0, 200, 100))], "rotate-cw")).toEqual([["r", [0, 1, -1, 0, 150, -50]]]);
    expect(planArrange([one("r", box(0, 0, 200, 100))], "rotate-ccw")).toEqual([["r", [0, -1, 1, 0, 50, 150]]]);
    expect(planArrange([one("t", box(0, 0, 200, 100), "place")], "rotate-cw")).toEqual([]);
  });

  it("une unité de groupe bouge en bloc : tous ses membres du même pas", () => {
    const group: ArrangeUnit = { members: [{ id: "a", reach: "matrix", bounds: box(300, 0, 350, 50) }, { id: "b", reach: "matrix", bounds: box(400, 100, 450, 150) }] };
    expect(planArrange([group, one("c", box(100, 200, 150, 250))], "align-left")).toEqual([["a", [1, 0, 0, 1, -200, 0]], ["b", [1, 0, 0, 1, -200, 0]]]);
  });

  it("noms : douze dispositions lues, message d'une inconnue", () => {
    expect(ARRANGE_HOWS).toHaveLength(12);
    expect(ARRANGE_HOWS.every(isArrangeHow)).toBe(true);
    expect(isArrangeHow("spin")).toBe(false);
    expect(arrangeUnknown("spin")).toBe("disposition inconnue : spin");
  });
});

// OG33 (lot 2b) : `rotation` et `plan_rotate` du cœur, portés ligne à ligne.
describe("OG33 rotation", () => {
  it("rotationMatrix(cx, cy, 90) égale la matrice rotate-cw de planArrange, à l'exact", () => {
    const u = [one("a", box(0, 0, 200, 50))];
    const cw = planArrange(u, "rotate-cw")[0]?.[1];
    expect(rotationMatrix(100, 25, 90)).toEqual(cw);
    expect(planRotate(u, 90)).toEqual(planArrange(u, "rotate-cw"));
  });
  it("planRotate d'un texte seul : translation nulle omise ; angle nul modulo 360 : rien", () => {
    expect(planRotate([one("t", box(0, 0, 100, 30), "place")], 45)).toEqual([]);
    expect(planRotate([one("a", box(0, 0, 10, 10))], 360)).toEqual([]);
    expect(planRotate([one("a", box(0, 0, 10, 10))], -720)).toEqual([]);
  });
  it("rotation quasi nulle (matrice arrondie à l'identité) : rien à faire, ni étape ni matrice pleine (C5, D38)", () => {
    const u = [one("a", box(0, 0, 10, 10))];
    for (const deg of [1e-14, -1e-13, -1e-20]) {
      expect(planRotate(u, deg)).toEqual([]);
      expect(rotationOf(u, deg)).toBeNull();
    }
  });
  it("texte seul 100 x 30 en (200, 0), tourné sur son centre : translation résiduelle omise, à chaque degré (C5)", () => {
    const u = [one("t", box(200, 0, 300, 30), "place")];
    const moved = Array.from({ length: 359 }, (_, i) => i + 1).filter((deg) => planRotate(u, deg).length > 0);
    expect(moved).toEqual([]);
  });
  it("reachOfKind : portée du cœur, fill jamais bougé", () => {
    expect(reachOfKind("shape")).toBe("matrix");
    expect(reachOfKind("text")).toBe("place");
    expect(reachOfKind("fill")).toBeNull();
  });
});

describe("mirrorPlan (OG73)", () => {
  it("OG73 : mirrorPlan vertical x = 100 : rectangle → [-1,0,0,1,200,0] ; texte : translation de son centre", () => {
    const units = [one("r", box(0, 0, 40, 20)), one("t", box(10, 0, 30, 10), "place")];
    expect(mirrorPlan(units, { dir: "v", x: 100 })).toEqual([["r", [-1, 0, 0, 1, 200, 0]], ["t", [1, 0, 0, 1, 160, 0]]]);
  });

  it("OG73 : mirrorPlan horizontal ; axe par le centre d'un texte : rien pour lui", () => {
    expect(mirrorPlan([one("r", box(0, 0, 40, 20))], { dir: "h", y: 50 })).toEqual([["r", [1, 0, 0, -1, 0, 100]]]);
    expect(mirrorPlan([one("t", box(10, 0, 30, 10), "place")], { dir: "v", x: 20 })).toEqual([]);
  });
});

describe("OH47 rotation autour d'un point (DA-3, #24, #25)", () => {
  it("OH47 planRotateAbout : 90° autour de (200, 0) : matrice pleine aux membres matrix, translation du centre aux membres place", () => {
    const units: ArrangeUnit[] = [one("a", box(0, 0, 100, 50)), one("t", box(0, 0, 20, 20), "place")];
    const plan = planRotateAbout(units, 90, 200, 0);
    expect(plan).toEqual([["a", [0, 1, -1, 0, 200, -200]], ["t", [1, 0, 0, 1, 180, -200]]]);
    expect(plan[0]![1]).toEqual(rotationMatrix(200, 0, 90));
  });
  it("OH47 planRotateAbout : angle nul modulo 360 : rien ; un membre place centré sur le point ne bouge pas", () => {
    expect(planRotateAbout([one("a", box(0, 0, 10, 10))], 0, 5, 5)).toEqual([]);
    expect(planRotateAbout([one("a", box(0, 0, 10, 10))], -360, 5, 5)).toEqual([]);
    expect(planRotateAbout([one("t", box(0, 0, 10, 10), "place")], 90, 5, 5)).toEqual([]);
  });
  it("OH47 splitCellGuests : l'élément logé dans un tableau choisi avec lui en sort ; logé ailleurs ou seul, il reste", () => {
    const t = { id: "t", reach: "place" as const, bounds: box(0, 0, 100, 100) };
    const r = { id: "r", reach: "matrix" as const, bounds: box(10, 10, 20, 20) };
    const s = { id: "s", reach: "matrix" as const, bounds: box(30, 30, 40, 40) };
    const tableOf = (id: string): string | null => (id === "r" ? "t" : id === "s" ? "autre" : null);
    expect(splitCellGuests([t, r, s], tableOf)).toEqual({ members: [t, s], guests: [["r", "t"]] });
    expect(splitCellGuests([r], tableOf)).toEqual({ members: [r], guests: [] });
  });
});
