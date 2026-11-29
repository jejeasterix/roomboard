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
  it("clavier : une case à droite, cinq en bas ; isométrique : deux pas à droite, une colonne", () => {
    const l = cellLatticeOf(grid(level("squares", 40)))!;
    const c = cellAt(l, 10, 10);
    expect(cellStep(l, c, "right", 1).key).toBe("r:1:0");
    expect(cellStep(l, c, "down", 5).key).toBe("r:0:5");
    const t = cellLatticeOf(grid(level("isometric", 40)))!;
    const c0 = cellAt(t, 5, 10);
    expect(cellCenter(cellStep(t, c0, "right", 2))[0]).toBeCloseTo(cellCenter(c0)[0] + 40 * H, 6);
  });
  it("OG73 T21 : isométrique : → atteint les deux sens de triangle, ← revient ; chaque pas vers une case voisine", () => {
    const t = cellLatticeOf(grid(level("isometric", 40)))!;
    const c0 = cellAt(t, 5, 10);
    expect(c0.key).toBe("t:0:0:0");
    const right: string[] = [];
    let c = c0;
    for (let k = 0; k < 4; k++) {
      const next = cellStep(t, c, "right", 1);
      // Voisine : un côté commun (deux sommets partagés).
      const shared = next.ring.filter((_, i) => i % 2 === 0).filter((x, i) => c.ring.some((_, j) => j % 2 === 0 && Math.abs(c.ring[j]! - x) < 1e-9 && Math.abs(c.ring[j + 1]! - next.ring[2 * i + 1]!) < 1e-9));
      expect(shared).toHaveLength(2);
      right.push(next.key);
      c = next;
    }
    expect(right).toEqual(["t:0:0:1", "t:1:0:0", "t:1:0:1", "t:2:0:0"]);
    for (let k = 0; k < 4; k++) c = cellStep(t, c, "left", 1);
    expect(c).toEqual(c0);
    expect(cellStep(t, c0, "right", 3).key).toBe("t:1:0:1");
    expect(cellStep(t, c0, "left", 1).key).toBe("t:-1:0:1");
    // Les anneaux sont ceux de `cellAt` au centre de la case atteinte.
    const far = cellStep(t, c0, "right", 3);
    const gx = (far.ring[0]! + far.ring[2]! + far.ring[4]!) / 3;
    const gy = (far.ring[1]! + far.ring[3]! + far.ring[5]!) / 3;
    expect(cellAt(t, gx, gy)).toEqual(far);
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
