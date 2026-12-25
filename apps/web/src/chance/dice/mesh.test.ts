import { describe, expect, it } from "vitest";
import { DIE_ORDER } from "./kinds";
import { atlasGrid, dieMesh } from "./mesh";
import { cross, dot, shapeOf, sub, type V3 } from "./shapes";

const at = (a: Float32Array, i: number): V3 => [a[i * 3]!, a[i * 3 + 1]!, a[i * 3 + 2]!];

describe("OT76 : surface dessinée des dés", () => {
  it.each(DIE_ORDER)("%s : surface fermée, tournée vers le dehors, un peu plus petite que le solide aux arêtes vives", (k) => {
    const m = dieMesh(k);
    let volume = 0;
    for (let t = 0; t < m.positions.length / 9; t++) {
      const [a, b, c] = [at(m.positions, t * 3), at(m.positions, t * 3 + 1), at(m.positions, t * 3 + 2)];
      const n = cross(sub(b, a), sub(c, a));
      expect(dot(n, at(m.normals, t * 3))).toBeGreaterThan(-1e-9);
      volume += dot(a, cross(b, c)) / 6;
    }
    expect(volume / shapeOf(k).mass).toBeLessThan(1);
    expect(volume / shapeOf(k).mass).toBeGreaterThan(0.86);
  });
  it.each(DIE_ORDER)("%s : chaque numéro a sa case de l'image, et le milieu de sa lecture tombe au milieu de la case", (k) => {
    const m = dieMesh(k);
    const s = shapeOf(k);
    const { cols, rows } = atlasGrid(s.reads.length);
    s.reads.forEach((r, i) => {
      const [cx, cy] = [((i % cols) + 0.5) / cols, 1 - (Math.floor(i / cols) + 0.5) / rows];
      let near = Infinity;
      for (let v = 0; v < m.reads.length; v++) {
        if (m.reads[v] !== i) continue;
        const [u, w] = [m.uvs[v * 2]!, m.uvs[v * 2 + 1]!];
        expect(Math.abs(u - cx)).toBeLessThanOrEqual(0.5 / cols + 1e-6);
        expect(Math.abs(w - cy)).toBeLessThanOrEqual(0.5 / rows + 1e-6);
        const p = at(m.positions, v);
        if (Math.hypot(...cross(p, r.axis)) < 1e-6) near = Math.min(near, Math.hypot(u - cx, w - cy));
      }
      expect(near).toBeLessThan(1e-6);
    });
  });
});
