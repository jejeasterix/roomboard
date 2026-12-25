import { describe, expect, it } from "vitest";
import { DIE_KINDS, DIE_ORDER, type DieKind } from "./kinds";
import { dot, rotate, shapeOf } from "./shapes";

const SOLIDS: Readonly<Record<DieKind, readonly [vertices: number, edges: number, turns: number]>> = {
  d4: [12, 18, 12], d6: [8, 12, 24], d8: [6, 12, 24], d10: [12, 20, 10], d12: [20, 30, 60], d20: [12, 30, 60],
};

describe("OT76 : formes exactes des dés", () => {
  it.each(DIE_ORDER)("%s : sommets, arêtes et faces du solide (Euler) ; toutes les faces où il se pose à la même distance (d4 : pointes coupées)", (k) => {
    const s = shapeOf(k);
    const [v, e] = SOLIDS[k];
    expect([s.core.length / 3, s.edges.length, s.faces.length]).toEqual([v, e, k === "d4" ? 8 : DIE_KINDS[k].faces.length]);
    expect(s.faces.filter((f) => Math.abs(f.dist - s.height) < 1e-9)).toHaveLength(DIE_KINDS[k].faces.length);
    expect(v - e + s.faces.length).toBe(2);
    for (const f of s.faces) for (const i of f.verts) expect(dot(f.normal, s.vertex(i)) + s.round).toBeCloseTo(f.dist, 9);
  });
  it.each(DIE_ORDER)("%s : ses rotations le superposent à lui-même et mènent chaque numéro à chaque place : faces également probables", (k) => {
    const s = shapeOf(k);
    expect(s.turns).toHaveLength(SOLIDS[k][2]);
    const n = s.reads.length;
    for (const t of s.turns) {
      expect([...t.to].sort((a, b) => a - b)).toEqual(Array.from({ length: n }, (_, i) => i));
      s.reads.forEach((r, i) => expect(dot(rotate(t.q, r.axis), s.reads[t.to[i]!]!.axis)).toBeCloseTo(1, 9));
    }
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) expect(s.turns.filter((t) => t.to[i] === j)).toHaveLength(SOLIDS[k][2] / n);
  });
  it.each(["d6", "d8", "d10", "d12", "d20"] as const)("%s : deux faces opposées font toujours le nombre de faces plus un", (k) => {
    const s = shapeOf(k);
    s.reads.forEach((r, i) => {
      const j = s.reads.findIndex((o) => dot(o.axis, r.axis) < -1 + 1e-9);
      expect(i + 1 + (j + 1)).toBe(s.reads.length + 1);
    });
  });
  it("d6 : 1, 2 et 3 dans le sens inverse des aiguilles autour de leur coin", () => {
    const [a, b, c] = shapeOf("d6").reads.map((r) => r.axis) as unknown as [number[], number[], number[]];
    expect(a[0]! * (b[1]! * c[2]! - b[2]! * c[1]!) - a[1]! * (b[0]! * c[2]! - b[2]! * c[0]!) + a[2]! * (b[0]! * c[1]! - b[1]! * c[0]!)).toBeCloseTo(1, 9);
  });
  it("d4 : un numéro par pointe, sur son plat, lu quand la grande face opposée est sur la table", () => {
    const s = shapeOf("d4");
    for (const r of s.reads) expect(Math.min(...s.faces.map((f) => dot(f.normal, r.axis)))).toBeCloseTo(-1, 9);
  });
  it("inertie du cube de côté 1 : un sixième de la masse sur chaque axe", () => {
    for (const i of shapeOf("d6").inertia) expect(i / shapeOf("d6").mass).toBeCloseTo(1 / 6, 9);
  });
});
