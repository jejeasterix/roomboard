import { describe, expect, it } from "vitest";
import type { GridView } from "../../core/api";
import { cellAt, cellCenter, cellLatticeOf, cellOfRing, cellStep, cellsAlong, sameRing } from "./grid-cells";
import { finestLevel, latticeOf } from "./grid-walk";

const level = (kind: string, s: number, snap = true) => ({ kind, spacingX: s, spacingY: s, originX: 0, originY: 0, color: "#cccccc", line: "solid", lineWidth: 1, snap, visible: true });
const grid = (...levels: ReturnType<typeof level>[]): GridView => ({ visible: true, snap: true, above: false, levels });
const H = Math.sqrt(3) / 2;

describe("cases de la grille (OG73, D7)", () => {
  it("carreaux : case (1, 2) de 40, anneau de 4 sommets", () => {
    const l = cellLatticeOf(grid(level("squares", 40)))!;
    expect(cellAt(l, 50, 90)).toEqual({ key: "r:1:2", ring: [40, 80, 80, 80, 80, 120, 40, 120] });
  });
  it("pointé : le carré entre quatre points", () => {
    expect(cellAt(cellLatticeOf(grid(level("dots", 50)))!, 60, 10).key).toBe("r:1:0");
  });
  it("isométrique : deux triangles par maille, sommets sur les nœuds du cœur", () => {
    const l = cellLatticeOf(grid(level("isometric", 40)))!;
    const a = cellAt(l, 40 * H * 0.25, 10);
    const b = cellAt(l, 40 * H * 0.9, 38);
    expect(a.key).toBe("t:0:0:0");
    expect(a.ring).toEqual([0, 0, 40 * H, 20, 0, 40]);
    expect(b.key).toBe("t:0:0:1");
    expect(b.ring.length).toBe(6);
  });
  it("Seyès, lignes, portée, type inconnu, niveau non aimanté : aucune case", () => {
    for (const k of ["seyes", "lines", "music", "axes"]) expect(cellLatticeOf(grid(level(k, 40)))).toBeNull();
    expect(cellLatticeOf(grid(level("squares", 40, false)))).toBeNull();
    expect(cellLatticeOf(null)).toBeNull();
  });
  it("niveau le plus fin parmi les aimantés de type à cases", () => {
    expect(cellLatticeOf(grid(level("squares", 40), level("squares", 10)))).toMatchObject({ sx: 10 });
  });
  it("glisser : cases traversées, sans doublon, dans l'ordre", () => {
    const l = cellLatticeOf(grid(level("squares", 40)))!;
    expect(cellsAlong(l, [10, 10], [150, 10]).map((c) => c.key)).toEqual(["r:0:0", "r:1:0", "r:2:0", "r:3:0"]);
  });
  it("clavier : une case à droite, cinq en bas ; isométrique : centre décalé d'une colonne", () => {
    const l = cellLatticeOf(grid(level("squares", 40)))!;
    const c = cellAt(l, 10, 10);
    expect(cellStep(l, c, "right", 1).key).toBe("r:1:0");
    expect(cellStep(l, c, "down", 5).key).toBe("r:0:5");
    const t = cellLatticeOf(grid(level("isometric", 40)))!;
    const c0 = cellAt(t, 5, 10);
    expect(cellCenter(cellStep(t, c0, "right", 1))[0]).toBeCloseTo(cellCenter(c0)[0] + 40 * H, 6);
  });
  it("anneau relu (f32, ordre inversé) : reconnu ; autre case : non", () => {
    const l = cellLatticeOf(grid(level("squares", 40)))!;
    const ring = cellAt(l, 50, 90).ring;
    const f32 = [...new Float32Array([40, 120, 80, 120, 80, 80, 40, 80])];
    expect(sameRing(ring, f32, 0.04)).toBe(true);
    expect(cellOfRing(l, f32)?.key).toBe("r:1:2");
    expect(cellOfRing(l, [0, 0, 40, 0, 40, 40])).toBeNull();
  });
  it("finestLevel ne lit pas grid.snap ; latticeOf inchangé", () => {
    const g = { ...grid(level("squares", 40)), snap: false };
    expect(finestLevel(g, (x) => x.visible)?.spacingX).toBe(40);
    expect(latticeOf(g)).toBeNull();
  });
});
