// OG23 (DA-2) : noms des dispositions ; OG33, OG73, OH47 : aperçu de la rotation et du miroir, sur des unités nues.
// Le plan des dispositions (`plan`) est joué par le cœur (crates/roomboard-core/tests/arrange.rs).
import { describe, expect, it } from "vitest";
import type { Bounds } from "./api";
import { ARRANGE_HOWS, isArrangeHow, mirrorPlan, planRotate, planRotateAbout, splitCellGuests, reachOfKind, rotationMatrix, rotationOf, type ArrangeUnit, type Reach } from "./arrange";

const box = (x0: number, y0: number, x1: number, y1: number): Bounds => ({ x0, y0, x1, y1 });
const one = (id: string, b: Bounds, reach: Reach = "matrix"): ArrangeUnit => ({ members: [{ id, reach, bounds: b }] });

describe("ARRANGE_HOWS (OG23)", () => {
  it("noms : douze dispositions lues", () => {
    expect(ARRANGE_HOWS).toHaveLength(12);
    expect(ARRANGE_HOWS.every(isArrangeHow)).toBe(true);
    expect(isArrangeHow("spin")).toBe(false);
  });
});

// OG33 (lot 2b) : `rotation` et `plan_rotate` du cœur, portés ligne à ligne.
describe("OG33 rotation", () => {
  it("rotationMatrix(cx, cy, 90) égale la matrice rotate-cw du cœur, à l'exact", () => {
    const u = [one("a", box(0, 0, 200, 50))];
    // rotate-cw du cœur autour du centre (100, 25) : [0, 1, -1, 0, cx + cy, cy - cx].
    const cw: [number, number, number, number, number, number] = [0, 1, -1, 0, 125, -75];
    expect(rotationMatrix(100, 25, 90)).toEqual(cw);
    expect(planRotate(u, 90)).toEqual([["a", cw]]);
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
