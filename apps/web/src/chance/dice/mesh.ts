// OT76 : surface arrondie d'un dé, en triangles, avec la place de chaque point dans l'image des numéros (une case par
// numéro). Faces plates à leur place exacte, arêtes et coins en portions de cylindre et de boule. Une face
// sans numéro (les grandes faces du dé à quatre faces) prend le bord, nu, de la case voisine.
import type { DieKind } from "./kinds";
import { cross, dot, norm, scale, shapeOf, sub, type V3 } from "./shapes";

export interface DieMesh {
  readonly positions: Float32Array;
  readonly normals: Float32Array;
  readonly uvs: Float32Array;
  /** Case (numéro moins un) de chaque point. */
  readonly reads: Uint8Array;
}
export function atlasGrid(n: number): { cols: number; rows: number } {
  const cols = Math.ceil(Math.sqrt(n));
  return { cols, rows: Math.ceil(n / cols) };
}
/** Demi-côté d'une case, en unités du dé. */
export function cellHalf(kind: DieKind): number {
  const s = shapeOf(kind);
  const f = s.faces.find((x) => dot(x.normal, s.reads[0]!.axis) > 1 - 1e-9)!;
  return Math.max(...f.verts.map((v) => Math.hypot(...sub(s.vertex(v), scale(f.normal, f.dist - s.round))))) + s.round;
}

const add = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const between = (a: V3, b: V3, t: number): V3 => {
  const w = Math.acos(Math.min(1, Math.max(-1, dot(a, b))));
  return w < 1e-6 ? a : norm(add(scale(a, Math.sin(w * (1 - t))), scale(b, Math.sin(w * t))));
};
const ACROSS = 6;
const RINGS = 3;

export function dieMesh(kind: DieKind): DieMesh {
  const s = shapeOf(kind);
  const half = cellHalf(kind);
  const { cols, rows } = atlasGrid(s.reads.length);
  const side = s.reads.map((r) => cross(r.up, r.axis));
  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const reads: number[] = [];
  const nearest = (d: V3): number => s.reads.reduce((best, r, i) => (dot(r.axis, d) > dot(s.reads[best]!.axis, d) ? i : best), 0);
  const readOfFace = s.faces.map((f) => nearest(f.normal));
  const clamp = (x: number): number => Math.min(1, Math.max(0, x));
  type P = readonly [core: V3, normal: V3];
  const tri = (read: number, a: P, b: P, c: P): void => {
    const pos = [a, b, c].map(([p, n]) => add(p, scale(n, s.round))) as [V3, V3, V3];
    const out = dot(cross(sub(pos[1], pos[0]), sub(pos[2], pos[0])), add(add(a[1], b[1]), c[1])) >= 0;
    for (const i of out ? [0, 1, 2] : [0, 2, 1]) {
      const p = pos[i]!;
      positions.push(...p);
      normals.push(...[a, b, c][i]![1]);
      reads.push(read);
      const u = clamp(dot(p, side[read]!) / (2 * half) + 0.5);
      const v = clamp(dot(p, s.reads[read]!.up) / (2 * half) + 0.5);
      uvs.push(((read % cols) + u) / cols, 1 - (Math.floor(read / cols) + 1 - v) / rows);
    }
  };
  const mid = (a: V3, b: V3): V3 => scale(add(a, b), 0.5);
  s.faces.forEach((f, fi) => {
    const n = f.normal;
    const centre: P = [scale(n, f.dist - s.round), n];
    f.verts.forEach((v, j) => {
      const here = s.vertex(v);
      const read = readOfFace[fi]!;
      const before = s.vertex(f.verts[(j + f.verts.length - 1) % f.verts.length]!);
      const after = s.vertex(f.verts[(j + 1) % f.verts.length]!);
      tri(read, centre, [mid(before, here), n], [here, n]);
      tri(read, centre, [here, n], [mid(here, after), n]);
    });
  });
  const facesOf = (v: number): number[] => s.faces.flatMap((f, i) => (f.verts.includes(v) ? [i] : []));
  for (const [a, b] of s.edges) {
    const [f, g] = facesOf(a).filter((i) => s.faces[i]!.verts.includes(b)) as [number, number];
    const ends = [s.vertex(a), s.vertex(b)] as const;
    const m = mid(...ends);
    for (let k = 0; k < ACROSS; k++) {
      const [n0, n1] = [k, k + 1].map((x) => between(s.faces[f]!.normal, s.faces[g]!.normal, x / ACROSS)) as [V3, V3];
      const read = readOfFace[k < ACROSS / 2 ? f : g]!;
      for (const p of ends) {
        tri(read, [p, n0], [m, n0], [m, n1]);
        tri(read, [p, n0], [m, n1], [p, n1]);
      }
    }
  }
  for (let v = 0; v < s.core.length / 3; v++) {
    const p = s.vertex(v);
    const top = norm(p);
    for (const f of facesOf(v))
      for (const g of facesOf(v)) {
        if (g <= f || s.faces[f]!.verts.filter((x) => s.faces[g]!.verts.includes(x)).length < 2) continue;
        for (let k = 0; k < ACROSS; k++) {
          const [n0, n1] = [k, k + 1].map((x) => between(s.faces[f]!.normal, s.faces[g]!.normal, x / ACROSS)) as [V3, V3];
          const read = readOfFace[k < ACROSS / 2 ? f : g]!;
          for (let r = 0; r < RINGS; r++) {
            const [a0, a1, b0, b1] = [between(top, n0, r / RINGS), between(top, n1, r / RINGS), between(top, n0, (r + 1) / RINGS), between(top, n1, (r + 1) / RINGS)];
            tri(read, [p, a0], [p, b0], [p, b1]);
            if (r > 0) tri(read, [p, a0], [p, b1], [p, a1]);
          }
        }
      }
  }
  return { positions: Float32Array.from(positions), normals: Float32Array.from(normals), uvs: Float32Array.from(uvs), reads: Uint8Array.from(reads) };
}
