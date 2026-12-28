/** Solides (OH49, M13) : tout ce qui se calcule sans DOM ni three — forme, arêtes, contour vu, comptes, fichier GLB
 *  porteur des réglages (`asset.extras.roomboardSolid`, DA-1 : aucun champ neuf dans le cœur), lecture tolérante, vignettes.
 *  La CLI importe ce module : aucun import de three ici. Repère : y vers le haut, solide centré sur l'origine. */
import { glbJsonText } from "../../platform/model3d-import";
import type { ModelCamera } from "../render/model-frames";
import { glb } from "./glb";

export type SolidKind = "cube" | "cuboid" | "prism" | "pyramid" | "cylinder" | "cone" | "sphere";
export const SOLID_KINDS: readonly SolidKind[] = Object.freeze(["cube", "cuboid", "prism", "pyramid", "cylinder", "cone", "sphere"] as const);

/** `size` : dimensions (x, y, z) dans les proportions de H2-3 ; un rond a pour diamètre `size[0]` et `size[2]`.
 *  `unfold` (M14, cube et pavé) : 0 replié … 1 à plat ; absent = 0, écrit dans le GLB seulement s'il est > 0. */
export interface SolidSpec {
  readonly v: 1;
  readonly kind: SolidKind;
  readonly size: readonly [number, number, number];
  readonly colored: boolean;
  readonly hidden: boolean;
  readonly unfold?: number;
  /** Vue éclatée : écartement 0..1 des pièces. Absent = vue normale ; présent (même 0) = vue éclatée allumée.
   *  Ne coexiste pas avec `unfold` > 0 (le dépliage l'emporte). */
  readonly explode?: number;
  /** Pièces déplacées à la main, seulement en vue éclatée ; seules les pièces bougées sont écrites. */
  readonly pieces?: readonly SolidPiece[];
}

/** Déplacement d'une pièce faite à la main : `i` = index dans l'ordre de `solidPieces`, `move` = translation dans le repère du
 *  solide (unités du solide), `turn` = quaternion unitaire [x, y, z, w] autour du centre de la pièce. */
export interface SolidPiece {
  readonly i: number;
  readonly move: readonly [number, number, number];
  readonly turn: readonly [number, number, number, number];
}

export const SOLID_LABELS: Readonly<Record<SolidKind, string>> = Object.freeze({
  cube: "Cube",
  cuboid: "Pavé",
  prism: "Prisme",
  pyramid: "Pyramide",
  cylinder: "Cylindre",
  cone: "Cône",
  sphere: "Sphère",
});
export const SOLID_BOX = { w: 480, h: 480 } as const;
/** Grand côté de la boîte dans l'instantané ; l'image fait 2 048 px, ombre comprise (OT89). */
export const SOLID_SNAPSHOT_LONG_SIDE = 1575;
export const SOLID_EDGE = "#182946";
/** OT89, 26/12/2026 : violet clair de la charte, comme les dés ; renverse la lavande `#EDE8FD` d'OH49. */
export const SOLID_FACE = "#8B6FEF";
export const SOLID_NO_WEBGL = "Ce poste ne peut pas afficher les solides";
/** M14 (#3) : seuls le cube et le pavé se déplient. */
export const canUnfold = (k: SolidKind): boolean => k === "cube" || k === "cuboid";
export const UNFOLD_ONLY_NOTE = "Seuls le cube et le pavé se déplient.";
/** M14 (H2-1) : pas des flèches dans le panneau. */
export const UNFOLD_STEP = 0.25;
/** M14 (#8, H1-5) : centimètres du patron par unité du solide (cube de 4 cm). */
export const NET_UNIT_CM = 4;
/** M14 (#9) : hauteur d'une languette, en cm. */
const TAB_CM = 0.8;
/** Dépliage borné à [0, 1] ; non fini : 0. */
export const clampUnfold = (t: number): number => (Number.isFinite(t) ? Math.min(1, Math.max(0, t)) : 0);
/** Réglage `unfold` du solide ; absent : 0. */
const unfoldOf = (s: SolidSpec): number => clampUnfold(s.unfold ?? 0);
/** H2-3 : côtés des ronds. */
const SIDES = 64;
const RINGS = 32;
/** `OPEN_COLOR` (`ui/open-color.ts`) nuance 200, recopiées (le moteur n'importe pas l'interface). */
const FACE_TINTS = ["#ffc9c9", "#ffd8a8", "#ffec99", "#b2f2bb", "#99e9f2", "#a5d8ff", "#eebefa"] as const;

const DEFAULT_SIZE: Readonly<Record<SolidKind, readonly [number, number, number]>> = {
  cube: [1, 1, 1],
  cuboid: [1.6, 1, 0.8],
  prism: [1, 1.4, Math.sqrt(3) / 2],
  pyramid: [1, 1.2, 1],
  cylinder: [1, 1.2, 1],
  cone: [1, 1.2, 1],
  sphere: [1.2, 1.2, 1.2],
};

export function defaultSolid(kind: SolidKind): SolidSpec {
  return { v: 1, kind, size: [...DEFAULT_SIZE[kind]], colored: false, hidden: true };
}

const COUNTS: Partial<Record<SolidKind, string>> = {
  cube: "6 faces · 12 arêtes · 8 sommets",
  cuboid: "6 faces · 12 arêtes · 8 sommets",
  prism: "5 faces · 9 arêtes · 6 sommets",
  pyramid: "5 faces · 8 arêtes · 5 sommets",
};
/** #11 : polyèdres seulement. */
export function countLine(kind: SolidKind): string | null {
  return COUNTS[kind] ?? null;
}

export type V3 = readonly [number, number, number];
export type Quat = readonly [number, number, number, number];
export interface SolidMesh {
  positions: Float32Array;
  indices: Uint16Array;
  faceColors: Float32Array;
  edges: Float32Array;
}

const rgb = (hex: string): V3 => [parseInt(hex.slice(1, 3), 16) / 255, parseInt(hex.slice(3, 5), 16) / 255, parseInt(hex.slice(5, 7), 16) / 255];

/** Accumulateur : sommets (position, couleur) et triangles. */
class Builder {
  readonly pos: number[] = [];
  readonly col: number[] = [];
  readonly idx: number[] = [];
  readonly edges: number[] = [];
  vertex(p: V3, c: V3): number {
    this.pos.push(...p);
    this.col.push(...c);
    return this.pos.length / 3 - 1;
  }
  tri(a: number, b: number, c: number): void {
    this.idx.push(a, b, c);
  }
  edge(a: V3, b: V3): void {
    this.edges.push(...a, ...b);
  }
  /** Normale moyenne des triangles pondérée par l'aire (somme des produits vectoriels / aire totale) : de norme 0 (flanc
   *  d'un cylindre) à 1 ; `winding` −1 si les triangles sont tournés vers l'intérieur. */
  meanNormal(winding: 1 | -1): V3 {
    let nx = 0, ny = 0, nz = 0, area = 0;
    for (let t = 0; t + 2 < this.idx.length; t += 3) {
      const a = this.idx[t]! * 3, b = this.idx[t + 1]! * 3, c = this.idx[t + 2]! * 3;
      const ux = this.pos[b]! - this.pos[a]!, uy = this.pos[b + 1]! - this.pos[a + 1]!, uz = this.pos[b + 2]! - this.pos[a + 2]!;
      const vx = this.pos[c]! - this.pos[a]!, vy = this.pos[c + 1]! - this.pos[a + 1]!, vz = this.pos[c + 2]! - this.pos[a + 2]!;
      const cx = uy * vz - uz * vy, cy = uz * vx - ux * vz, cz = ux * vy - uy * vx;
      nx += cx;
      ny += cy;
      nz += cz;
      area += Math.hypot(cx, cy, cz);
    }
    return area === 0 ? [0, 0, 0] : [(winding * nx) / area, (winding * ny) / area, (winding * nz) / area];
  }
  done(): SolidMesh {
    return { positions: new Float32Array(this.pos), indices: new Uint16Array(this.idx), faceColors: new Float32Array(this.col), edges: new Float32Array(this.edges) };
  }
}

/** Normale de Newell contre le sens centre → face : la face retournée si elle regarde vers l'intérieur. */
function facingOut(f: readonly V3[], centre: V3): readonly V3[] {
  let nx = 0, ny = 0, nz = 0;
  for (let k = 0; k < f.length; k++) {
    const p = f[k]!, q = f[(k + 1) % f.length]!;
    nx += (p[1] - q[1]) * (p[2] + q[2]);
    ny += (p[2] - q[2]) * (p[0] + q[0]);
    nz += (p[0] - q[0]) * (p[1] + q[1]);
  }
  const out = f.reduce((s, p) => s + (p[0] - centre[0]) * nx + (p[1] - centre[1]) * ny + (p[2] - centre[2]) * nz, 0);
  return out < 0 ? [...f].reverse() : f;
}

/** Face convexe : sommets propres (arêtes vives), triangulée en éventail, sens trigonométrique vu de l'extérieur. */
function polyhedron(faces: readonly (readonly V3[])[], tint: (i: number) => V3): SolidMesh {
  const b = new Builder();
  const all = faces.flat();
  const centre: V3 = [0, 1, 2].map((k) => all.reduce((s, p) => s + p[k]!, 0) / all.length) as unknown as V3;
  const seen = new Set<string>();
  const key = (p: V3): string => p.map((n) => n.toFixed(6)).join(",");
  faces.forEach((f0, i) => {
    const f = facingOut(f0, centre);
    const ids = f.map((p) => b.vertex(p, tint(i)));
    for (let k = 1; k + 1 < f.length; k++) b.tri(ids[0]!, ids[k]!, ids[k + 1]!);
    for (let k = 0; k < f.length; k++) {
      const p = f[k]!, q = f[(k + 1) % f.length]!;
      const e = [key(p), key(q)].sort().join("|");
      if (!seen.has(e)) {
        seen.add(e);
        b.edge(p, q);
      }
    }
  });
  return b.done();
}

/** Faces du cube ou du pavé (demi-côtés x, y, z), dans l'ordre de M13 (une teinte par face) :
 *  droite (x+), gauche (x−), haut (y+), bas (y−), avant (z+), arrière (z−). */
function boxFaces(x: number, y: number, z: number): V3[][] {
  const v = (a: number, b: number, c: number): V3 => [a * x, b * y, c * z];
  return [
    [v(1, -1, -1), v(1, 1, -1), v(1, 1, 1), v(1, -1, 1)],
    [v(-1, -1, -1), v(-1, 1, -1), v(-1, 1, 1), v(-1, -1, 1)],
    [v(-1, 1, -1), v(1, 1, -1), v(1, 1, 1), v(-1, 1, 1)],
    [v(-1, -1, -1), v(1, -1, -1), v(1, -1, 1), v(-1, -1, 1)],
    [v(-1, -1, 1), v(1, -1, 1), v(1, 1, 1), v(-1, 1, 1)],
    [v(-1, -1, -1), v(1, -1, -1), v(1, 1, -1), v(-1, 1, -1)],
  ];
}

/** Rotation de `a` radians autour de l'axe x (0) ou y (1) passant par `c`. */
function turn(p: V3, axis: 0 | 1, c: V3, a: number): V3 {
  const cs = Math.cos(a), sn = Math.sin(a);
  const dx = p[0] - c[0], dy = p[1] - c[1], dz = p[2] - c[2];
  return axis === 0 ? [p[0], c[1] + dy * cs - dz * sn, c[2] + dy * sn + dz * cs] : [c[0] + dx * cs + dz * sn, p[1], c[2] - dx * sn + dz * cs];
}

/** M14 (#2) : faces du cube ou du pavé dépliées à `t` (0 replié, 1 à plat), **chacune avec ses quatre sommets** (jamais
 *  partagés : une arête coupée a deux places), tournées vers l'extérieur comme repliées, dans l'ordre de `boxFaces`.
 *  Arrière fixe ; haut, bas, gauche, droite pendus à l'arrière ; avant pendu au haut : à 1, croix latine dans z = −côté/2. */
function unfoldedFaces(size: readonly [number, number, number], t: number): V3[][] {
  const x = size[0] / 2, y = size[1] / 2, z = size[2] / 2;
  type Hinge = readonly [axis: 0 | 1, c: V3, sign: 1 | -1];
  const top: Hinge = [0, [0, y, -z], -1];
  const chains: readonly (readonly Hinge[])[] = [
    [[1, [x, 0, -z], 1]],
    [[1, [-x, 0, -z], -1]],
    [top],
    [[0, [0, -y, -z], 1]],
    [[0, [0, y, z], -1], top], // sa charnière avec le haut, puis celle du haut
    [],
  ];
  const a = (t * Math.PI) / 2;
  return boxFaces(x, y, z).map((f, i) => facingOut(f, [0, 0, 0]).map((p) => chains[i]!.reduce((q, [axis, c, sign]) => turn(q, axis, c, sign * a), p)));
}

/** M14 : forme dépliée, face par face (quatre sommets, deux triangles, quatre arêtes chacune ; aucune arête dédoublonnée). */
function unfoldedMesh(size: readonly [number, number, number], t: number, tint: (i: number) => V3): SolidMesh {
  const b = new Builder();
  unfoldedFaces(size, t).forEach((f, i) => {
    const ids = f.map((p) => b.vertex(p, tint(i)));
    for (let k = 1; k + 1 < f.length; k++) b.tri(ids[0]!, ids[k]!, ids[k + 1]!);
    f.forEach((p, k) => b.edge(p, f[(k + 1) % f.length]!));
  });
  return b.done();
}

const ring = (n: number, rx: number, rz: number, y: number): V3[] =>
  Array.from({ length: n }, (_, i) => [rx * Math.cos((2 * Math.PI * i) / n), y, rz * Math.sin((2 * Math.PI * i) / n)] as const);

/** Flanc d'un cylindre (anneau haut `top`) ou d'un cône (`top` nul : une pointe en haut) : sommets partagés (lisse). */
function flank(b: Builder, bottom: readonly V3[], top: readonly V3[] | null, h: number, c: V3): void {
  const lo = bottom.map((p) => b.vertex(p, c));
  const hi = top ? top.map((p) => b.vertex(p, c)) : [b.vertex([0, h, 0], c)];
  for (let i = 0; i < SIDES; i++) {
    const j = (i + 1) % SIDES;
    if (top) {
      b.tri(lo[i]!, hi[j]!, hi[i]!);
      b.tri(lo[i]!, lo[j]!, hi[j]!);
    } else {
      b.tri(lo[i]!, lo[j]!, hi[0]!);
    }
  }
}

/** Disque (centre + cercle `pts` à la hauteur `y`), tourné vers le haut si `up`. */
function cap(b: Builder, pts: readonly V3[], y: number, up: boolean, c: V3): void {
  const centre = b.vertex([0, y, 0], c);
  const ids = pts.map((p) => b.vertex(p, c));
  for (let i = 0; i < SIDES; i++) {
    const j = (i + 1) % SIDES;
    if (up) b.tri(centre, ids[j]!, ids[i]!);
    else b.tri(centre, ids[i]!, ids[j]!);
  }
}

/** Arêtes du cercle `pts`. */
function circle(b: Builder, pts: readonly V3[]): void {
  pts.forEach((p, i) => b.edge(p, pts[(i + 1) % pts.length]!));
}

function cylinderMesh(sx: number, sy: number, sz: number, tint: (i: number) => V3, cone: boolean): SolidMesh {
  const b = new Builder();
  const rx = sx / 2, rz = sz / 2, h = sy / 2;
  const bottom = ring(SIDES, rx, rz, -h);
  const top = cone ? null : ring(SIDES, rx, rz, h);
  flank(b, bottom, top, h, tint(0));
  cap(b, bottom, -h, false, tint(1));
  if (top) cap(b, top, h, true, tint(2));
  circle(b, bottom);
  if (top) circle(b, top);
  return b.done();
}

/** Anneaux `r0` à `r1` (sur `RINGS`) de la sphère : sommets puis triangles, dans `b` ; rend les points de chaque anneau. */
function sphereRows(b: Builder, sx: number, sy: number, sz: number, c: V3, r0: number, r1: number): V3[][] {
  const grid: number[][] = [];
  const pts: V3[][] = [];
  for (let r = r0; r <= r1; r++) {
    const phi = (Math.PI * r) / RINGS;
    const row: number[] = [];
    const rowPts: V3[] = [];
    for (let s = 0; s <= SIDES; s++) {
      const th = (2 * Math.PI * s) / SIDES;
      const p: V3 = [(sx / 2) * Math.sin(phi) * Math.cos(th), (sy / 2) * Math.cos(phi), (sz / 2) * Math.sin(phi) * Math.sin(th)];
      row.push(b.vertex(p, c));
      rowPts.push(p);
    }
    grid.push(row);
    pts.push(rowPts);
  }
  for (let r = r0; r < r1; r++)
    for (let s = 0; s < SIDES; s++) {
      const row = grid[r - r0]!, next = grid[r - r0 + 1]!;
      const a = row[s]!, bb = row[s + 1]!, cc = next[s]!, d = next[s + 1]!;
      if (r > 0) b.tri(a, cc, bb);
      if (r < RINGS - 1) b.tri(bb, cc, d);
    }
  return pts;
}

function sphereMesh(sx: number, sy: number, sz: number, c: V3): SolidMesh {
  const b = new Builder();
  sphereRows(b, sx, sy, sz, c, 0, RINGS);
  return b.done();
}

/** Faces planes des polyèdres, dans l'ordre de `solidMesh` ; null pour les ronds. */
function polyFaces(s: SolidSpec): V3[][] | null {
  const x = s.size[0] / 2, y = s.size[1] / 2, z = s.size[2] / 2;
  switch (s.kind) {
    case "cube":
    case "cuboid":
      return boxFaces(x, y, z);
    case "prism": {
      const t = (a: number, c: number, level: number): V3 => [a * x, level * y, c * z];
      const [l0, r0, k0] = [t(-1, 1, -1), t(1, 1, -1), t(0, -1, -1)];
      const [l1, r1, k1] = [t(-1, 1, 1), t(1, 1, 1), t(0, -1, 1)];
      return [[l0, r0, k0], [l1, r1, k1], [l0, r0, r1, l1], [r0, k0, k1, r1], [k0, l0, l1, k1]];
    }
    case "pyramid": {
      const base: V3[] = [[-x, -y, -z], [x, -y, -z], [x, -y, z], [-x, -y, z]];
      const apex: V3 = [0, y, 0];
      return [base, ...base.map((p, i) => [p, base[(i + 1) % 4]!, apex])];
    }
    default:
      return null;
  }
}

/** Forme du solide : sommets, triangles, couleur par sommet (une teinte par face si `colored`, sinon `SOLID_FACE`),
 *  arêtes en segments `[x1 y1 z1 x2 y2 z2]` (polyèdres : toutes ; ronds : cercles de bord ; le contour vu : `solidSilhouette`). */
export function solidMesh(s: SolidSpec): SolidMesh {
  if (isSpread(s)) return explodedMesh(s);
  const [sx, sy, sz] = s.size;
  const plain = rgb(SOLID_FACE);
  const tint = (i: number): V3 => (s.colored ? rgb(FACE_TINTS[i % FACE_TINTS.length]!) : plain);
  const x = sx / 2, y = sy / 2, z = sz / 2;
  switch (s.kind) {
    case "cube":
    case "cuboid": {
      const t = unfoldOf(s);
      return t > 0 ? unfoldedMesh(s.size, t, tint) : polyhedron(boxFaces(x, y, z), tint);
    }
    case "prism":
    case "pyramid":
      return polyhedron(polyFaces(s)!, tint);
    case "cylinder":
      return cylinderMesh(sx, sy, sz, tint, false);
    case "cone":
      return cylinderMesh(sx, sy, sz, tint, true);
    case "sphere":
      return sphereMesh(sx, sy, sz, tint(0));
  }
}

/** Fichier GLB du solide : un maillage (POSITION, COLOR_0, indices 16 bits) et les réglages dans `asset.extras.roomboardSolid`. */
export function solidGlb(s: SolidSpec): Uint8Array {
  const m = solidMesh(s);
  const n = m.positions.length / 3;
  const pad = (m.indices.byteLength + 3) & ~3;
  const bin = new Uint8Array(m.positions.byteLength + m.faceColors.byteLength + pad);
  bin.set(new Uint8Array(m.positions.buffer), 0);
  bin.set(new Uint8Array(m.faceColors.buffer), m.positions.byteLength);
  bin.set(new Uint8Array(m.indices.buffer, m.indices.byteOffset, m.indices.byteLength), m.positions.byteLength + m.faceColors.byteLength);
  const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < m.positions.length; i++) {
    lo[i % 3] = Math.min(lo[i % 3]!, m.positions[i]!);
    hi[i % 3] = Math.max(hi[i % 3]!, m.positions[i]!);
  }
  const t = unfoldOf(s);
  const pieces = isExploded(s) ? validPieces(s.kind, s.pieces) : [];
  const spec: SolidSpec = {
    v: 1, kind: s.kind, size: [s.size[0], s.size[1], s.size[2]], colored: s.colored, hidden: s.hidden,
    ...(t > 0 ? { unfold: t } : {}),
    ...(isExploded(s) ? { explode: clampExplode(s.explode ?? 0), ...(pieces.length > 0 ? { pieces } : {}) } : {}),
  };
  return glb(
    {
      asset: { version: "2.0", generator: "RoomBoard solides", extras: { roomboardSolid: spec } },
      scene: 0,
      scenes: [{ nodes: [0] }],
      nodes: [{ mesh: 0 }],
      meshes: [{ primitives: [{ attributes: { POSITION: 0, COLOR_0: 1 }, indices: 2, mode: 4 }] }],
      accessors: [
        { bufferView: 0, componentType: 5126, count: n, type: "VEC3", min: lo, max: hi },
        { bufferView: 1, componentType: 5126, count: n, type: "VEC3" },
        { bufferView: 2, componentType: 5123, count: m.indices.length, type: "SCALAR" },
      ],
      bufferViews: [
        { buffer: 0, byteOffset: 0, byteLength: m.positions.byteLength },
        { buffer: 0, byteOffset: m.positions.byteLength, byteLength: m.faceColors.byteLength },
        { buffer: 0, byteOffset: m.positions.byteLength + m.faceColors.byteLength, byteLength: m.indices.byteLength },
      ],
      buffers: [{ byteLength: bin.length }],
    },
    bin,
  );
}

/** Réglages lus dans un GLB ; `null` pour tout ce qui n'est pas un solide valide (relief ordinaire, v inconnue, fichier abîmé). */
export function readSolid(bytes: Uint8Array): SolidSpec | null {
  let r: unknown;
  try {
    const text = glbJsonText(bytes);
    if (text === null) return null;
    r = (JSON.parse(text) as { asset?: { extras?: { roomboardSolid?: unknown } } } | null)?.asset?.extras?.roomboardSolid;
  } catch {
    return null;
  }
  if (typeof r !== "object" || r === null) return null;
  const o = r as Record<string, unknown>;
  const size = o["size"];
  if (o["v"] !== 1 || typeof o["kind"] !== "string" || !(SOLID_KINDS as readonly string[]).includes(o["kind"])) return null;
  if (!Array.isArray(size) || size.length !== 3 || !size.every((n) => typeof n === "number" && Number.isFinite(n) && n > 0 && n <= 1e6)) return null;
  if (typeof o["colored"] !== "boolean" || typeof o["hidden"] !== "boolean") return null;
  const base: SolidSpec = { v: 1, kind: o["kind"] as SolidKind, size: [size[0], size[1], size[2]], colored: o["colored"], hidden: o["hidden"] };
  // M14 : `unfold` hors de ]0, 1] ou non fini → absent (lu comme 0), pour qu'un solide de M13 se relise à l'identique.
  const u = o["unfold"];
  if (typeof u === "number" && Number.isFinite(u) && u > 0 && u <= 1) return { ...base, unfold: u }; // le dépliage l'emporte sur l'écartement
  // Vue éclatée : `explode` hors de [0, 1] ou mal formé → absent (vue normale), pièces comprises ; `pieces` mal formé → absent.
  const e = o["explode"];
  if (typeof e !== "number" || !Number.isFinite(e) || e < 0 || e > 1) return base;
  const pieces = readPieces(base.kind, o["pieces"]);
  return { ...base, explode: e, ...(pieces !== null && pieces.length > 0 ? { pieces } : {}) };
}

const MAX_PIECES = 64;
/** Plus grande composante d'un déplacement de pièce, en unités du solide. */
export const PIECE_MOVE_MAX = 10;
const isNum3 = (a: unknown, n: number): a is number[] => Array.isArray(a) && a.length === n && a.every((v) => typeof v === "number" && Number.isFinite(v));
/** Quaternion renormalisé (laissé tel quel s'il est déjà unitaire à 1e-9 près : relecture idempotente) ; null si la norme est nulle. */
export function unitQuat(q: readonly number[]): Quat | null {
  const n = Math.hypot(q[0]!, q[1]!, q[2]!, q[3]!);
  if (!(n > 1e-12) || !Number.isFinite(n)) return null;
  return Math.abs(n - 1) <= 1e-9 ? [q[0]!, q[1]!, q[2]!, q[3]!] : [q[0]! / n, q[1]! / n, q[2]! / n, q[3]! / n];
}
/** Une pièce contrôlée : index existant et pas déjà vu (`seen` l'enregistre), déplacement borné, rotation non nulle (renormalisée) ; null sinon. */
function checkPiece(kind: SolidKind, raw: unknown, seen: Set<number>): SolidPiece | null {
  if (typeof raw !== "object" || raw === null) return null;
  const { i, move, turn } = raw as Record<string, unknown>;
  if (typeof i !== "number" || !Number.isInteger(i) || i < 0 || i >= pieceCount(kind) || seen.has(i)) return null;
  if (!isNum3(move, 3) || move.some((v) => Math.abs(v) > PIECE_MOVE_MAX) || !isNum3(turn, 4)) return null;
  const q = unitQuat(turn);
  if (q === null) return null;
  seen.add(i);
  return { i, move: [move[0]!, move[1]!, move[2]!], turn: q };
}
/** `pieces` lu : null si le champ est mal formé (jamais une partie seulement). */
function readPieces(kind: SolidKind, raw: unknown): readonly SolidPiece[] | null {
  if (!Array.isArray(raw) || raw.length > MAX_PIECES) return null;
  const out: SolidPiece[] = [];
  const seen = new Set<number>();
  for (const r of raw as unknown[]) {
    const p = checkPiece(kind, r, seen);
    if (p === null) return null;
    out.push(p);
  }
  return out;
}
/** Pièces écrites : celles dont l'index existe et dont les valeurs sont bornées, sans doublon (les autres sont ignorées). */
function validPieces(kind: SolidKind, ps: readonly SolidPiece[] | undefined): SolidPiece[] {
  const seen = new Set<number>();
  const out: SolidPiece[] = [];
  for (const raw of ps ?? []) {
    const p = checkPiece(kind, raw, seen);
    if (p === null) continue;
    out.push(p);
    if (out.length >= MAX_PIECES) break;
  }
  return out;
}

/** OH49 (relecture) : réglages d'un solide lus dans l'en-tête (20 octets) puis le seul bloc JSON d'un GLB, jamais le
 *  fichier entier ni son bloc binaire ; null si ce n'est pas un GLB porteur de réglages. */
export async function readSolidBlob(blob: Blob): Promise<SolidSpec | null> {
  if (blob.size < 20) return null;
  const head = new Uint8Array(await blob.slice(0, 20).arrayBuffer());
  const v = new DataView(head.buffer, head.byteOffset, head.byteLength);
  if (v.getUint32(0, true) !== 0x46546c67 || v.getUint32(16, true) !== 0x4e4f534a) return null;
  const len = v.getUint32(12, true);
  if (20 + len > blob.size) return null;
  const json = new Uint8Array(await blob.slice(20, 20 + len).arrayBuffer());
  const bytes = new Uint8Array(20 + len);
  bytes.set(head);
  bytes.set(json, 20);
  return readSolid(bytes);
}

/** Arêtes partagées par deux triangles des pièces rondes d'un solide éclaté : par arête, ses deux bouts puis la normale (non
 *  normée) de chacun des deux triangles, 12 nombres. Ne dépend pas de la caméra : calculé une fois par solide (`EDGE_CACHE`). */
function roundPieceEdges(s: SolidSpec): Float32Array {
  const out: number[] = [];
  const key = (a: Float32Array, i: number): string => `${a[i * 3]!.toFixed(4)},${a[i * 3 + 1]!.toFixed(4)},${a[i * 3 + 2]!.toFixed(4)}`;
  for (const { mesh: m } of solidPieces(s)) {
    const p = m.positions;
    const seen = new Map<string, { n: V3; a: number; b: number } | null>();
    for (let t = 0; t + 2 < m.indices.length; t += 3) {
      const [i, j, k] = [m.indices[t]!, m.indices[t + 1]!, m.indices[t + 2]!];
      const u = [p[j * 3]! - p[i * 3]!, p[j * 3 + 1]! - p[i * 3 + 1]!, p[j * 3 + 2]! - p[i * 3 + 2]!];
      const w = [p[k * 3]! - p[i * 3]!, p[k * 3 + 1]! - p[i * 3 + 1]!, p[k * 3 + 2]! - p[i * 3 + 2]!];
      const n: V3 = [u[1]! * w[2]! - u[2]! * w[1]!, u[2]! * w[0]! - u[0]! * w[2]!, u[0]! * w[1]! - u[1]! * w[0]!];
      for (const [a, b] of [[i, j], [j, k], [k, i]] as const) {
        const ka = key(p, a), kb = key(p, b);
        if (ka === kb) continue;
        const e = ka < kb ? `${ka}|${kb}` : `${kb}|${ka}`;
        const prev = seen.get(e);
        if (prev === undefined) seen.set(e, { n, a, b });
        else if (prev !== null) {
          out.push(p[prev.a * 3]!, p[prev.a * 3 + 1]!, p[prev.a * 3 + 2]!, p[prev.b * 3]!, p[prev.b * 3 + 1]!, p[prev.b * 3 + 2]!, ...prev.n, ...n);
          seen.set(e, null);
        }
      }
    }
  }
  return new Float32Array(out);
}

/** Arêtes des pièces rondes par solide (le même objet tant qu'il ne change pas de forme). Le contour est redemandé à chaque
 *  image pendant une rotation : sans ce cache, une sphère éclatée coûtait plus d'une image (relecture OJ7-R). */
const EDGE_CACHE = new WeakMap<SolidSpec, Float32Array>();

/** Contour des pièces rondes d'un solide éclaté (écartées ou déplacées) vu de la direction `c` : les arêtes du maillage de chaque
 *  pièce dont les deux triangles voisins ne regardent pas du même côté (génératrices du flanc, bord de la demi-sphère), donc un trait
 *  par bord vif et non une ligne par facette. Rien pour un polyèdre (ses arêtes sont déjà tout son contour). */
function pieceSilhouette(s: SolidSpec, c: V3): Float32Array {
  if (s.kind !== "cylinder" && s.kind !== "cone" && s.kind !== "sphere") return new Float32Array(0);
  let edges = EDGE_CACHE.get(s);
  if (edges === undefined) {
    edges = roundPieceEdges(s);
    EDGE_CACHE.set(s, edges);
  }
  const side = (x: number, y: number, z: number): number => {
    const d = x * c[0] + y * c[1] + z * c[2];
    return Math.abs(d) < 1e-9 ? 0 : Math.sign(d);
  };
  const out: number[] = [];
  for (let e = 0; e + 11 < edges.length; e += 12) {
    // Bord vif : l'un des deux triangles regarde la caméra, l'autre non.
    if (side(edges[e + 6]!, edges[e + 7]!, edges[e + 8]!) * side(edges[e + 9]!, edges[e + 10]!, edges[e + 11]!) < 0) {
      for (let q = 0; q < 6; q++) out.push(edges[e + q]!);
    }
  }
  return new Float32Array(out);
}

/** Contour vu (segments `[x1 y1 z1 x2 y2 z2]`) : deux génératrices du cylindre et du cône, cercle de la sphère ; rien pour un polyèdre.
 *  Solide éclaté dont les pièces sont écartées ou déplacées : le contour de chaque pièce ronde (`pieceSilhouette`).
 *  La caméra regarde l'origine depuis `(sin yaw cos pitch, sin pitch, cos yaw cos pitch)` (convention de `model-frames`). */
export function solidSilhouette(s: SolidSpec, cam: ModelCamera): Float32Array {
  const { yaw, pitch } = cam;
  const cp = Math.cos(pitch), sp = Math.sin(pitch);
  const c: V3 = [Math.sin(yaw) * cp, sp, Math.cos(yaw) * cp];
  // Pièces écartées ou déplacées : le contour du solide entier flotterait entre elles ; chaque pièce ronde garde le sien.
  if (isSpread(s)) return pieceSilhouette(s, c);
  const [sx, sy, sz] = s.size;
  if (s.kind === "cylinder") {
    const rx = sx / 2, rz = sz / 2, h = sy / 2;
    const th = Math.atan2(-rz * Math.sin(yaw), rx * Math.cos(yaw));
    const out: number[] = [];
    for (const t of [th, th + Math.PI]) {
      const px = rx * Math.cos(t), pz = rz * Math.sin(t);
      out.push(px, -h, pz, px, h, pz);
    }
    return new Float32Array(out);
  }
  if (s.kind === "cone") {
    const r = sx / 2, h = sy / 2;
    const q = (-r / sy) * Math.tan(pitch);
    if (Math.abs(q) >= 1 || cp < 1e-6) return new Float32Array(0);
    const a = Math.asin(q);
    const out: number[] = [];
    for (const t of [a - yaw, Math.PI - a - yaw]) out.push(r * Math.cos(t), -h, r * Math.sin(t), 0, h, 0);
    return new Float32Array(out);
  }
  if (s.kind === "sphere") {
    const r = sx / 2;
    const u: V3 = [Math.cos(yaw), 0, -Math.sin(yaw)];
    const w: V3 = [c[1] * u[2] - c[2] * u[1], c[2] * u[0] - c[0] * u[2], c[0] * u[1] - c[1] * u[0]];
    const pt = (i: number): V3 => {
      const t = (2 * Math.PI * i) / SIDES;
      return [0, 1, 2].map((k) => r * (Math.cos(t) * u[k]! + Math.sin(t) * w[k]!)) as unknown as V3;
    };
    const out: number[] = [];
    for (let i = 0; i < SIDES; i++) out.push(...pt(i), ...pt(i + 1));
    return new Float32Array(out);
  }
  return new Float32Array(0);
}

type OutlineSeg = [number, number, number, number];
export interface SolidOutline {
  lines: OutlineSeg[];
  dashed: OutlineSeg[];
}

const poly = (pts: readonly (readonly [number, number])[], closed = false): OutlineSeg[] =>
  pts.slice(0, closed ? undefined : -1).map((p, i) => {
    const q = pts[(i + 1) % pts.length]!;
    return [p[0], p[1], q[0], q[1]] as OutlineSeg;
  });
const arc = (cx: number, cy: number, rx: number, ry: number, from: number, to: number, n = 16): [number, number][] =>
  Array.from({ length: n + 1 }, (_, i) => {
    const t = from + ((to - from) * i) / n;
    return [cx + rx * Math.cos(t), cy + ry * Math.sin(t)] as [number, number];
  });
/** Bas de l'ellipse = devant (y vers le bas) : t de 0 à π ; haut = derrière. */
const front = (cx: number, cy: number, rx: number, ry: number): OutlineSeg[] => poly(arc(cx, cy, rx, ry, 0, Math.PI));
const back = (cx: number, cy: number, rx: number, ry: number): OutlineSeg[] => poly(arc(cx, cy, rx, ry, Math.PI, 2 * Math.PI));
const seg = (a: number, b: number, c: number, d: number): OutlineSeg => [a, b, c, d];

function box(x0: number, y0: number, x1: number, y1: number, dx: number, dy: number): SolidOutline {
  return {
    lines: [
      seg(x0, y0, x1, y0), seg(x1, y0, x1, y1), seg(x1, y1, x0, y1), seg(x0, y1, x0, y0),
      seg(x0 + dx, y0 - dy, x1 + dx, y0 - dy), seg(x1 + dx, y0 - dy, x1 + dx, y1 - dy),
      seg(x0, y0, x0 + dx, y0 - dy), seg(x1, y0, x1 + dx, y0 - dy), seg(x1, y1, x1 + dx, y1 - dy),
    ],
    dashed: [seg(x0 + dx, y0 - dy, x0 + dx, y1 - dy), seg(x0 + dx, y1 - dy, x1 + dx, y1 - dy), seg(x0, y1, x0 + dx, y1 - dy)],
  };
}

/** Vignette (carré 0..1, y vers le bas) : dessin plat au trait, arêtes cachées en `dashed` (H2-7). */
export function solidOutline(kind: SolidKind): SolidOutline {
  switch (kind) {
    case "cube":
      return box(0.1, 0.4, 0.6, 0.9, 0.3, 0.3);
    case "cuboid":
      return box(0.05, 0.45, 0.65, 0.85, 0.3, 0.25);
    case "prism": {
      const [l, r, k, l1, r1, k1] = [[0.12, 0.45], [0.7, 0.45], [0.45, 0.2], [0.12, 0.85], [0.7, 0.85], [0.45, 0.6]] as const;
      return {
        lines: [seg(...l, ...r), seg(...r, ...k), seg(...k, ...l), seg(...l, ...l1), seg(...r, ...r1), seg(...l1, ...r1)],
        dashed: [seg(...k, ...k1), seg(...k1, ...l1), seg(...k1, ...r1)],
      };
    }
    case "pyramid": {
      const [a, b, c, d, s] = [[0.1, 0.85], [0.6, 0.85], [0.9, 0.65], [0.4, 0.65], [0.5, 0.1]] as const;
      return {
        lines: [seg(...a, ...b), seg(...b, ...c), seg(...s, ...a), seg(...s, ...b), seg(...s, ...c)],
        dashed: [seg(...c, ...d), seg(...d, ...a), seg(...s, ...d)],
      };
    }
    case "cylinder":
      return {
        lines: [...poly(arc(0.5, 0.22, 0.32, 0.12, 0, 2 * Math.PI, 24)), seg(0.18, 0.22, 0.18, 0.78), seg(0.82, 0.22, 0.82, 0.78), ...front(0.5, 0.78, 0.32, 0.12)],
        dashed: back(0.5, 0.78, 0.32, 0.12),
      };
    case "cone":
      return { lines: [seg(0.5, 0.08, 0.16, 0.76), seg(0.5, 0.08, 0.84, 0.76), ...front(0.5, 0.76, 0.34, 0.13)], dashed: back(0.5, 0.76, 0.34, 0.13) };
    case "sphere":
      return { lines: [...poly(arc(0.5, 0.5, 0.4, 0.4, 0, 2 * Math.PI, 32)), ...front(0.5, 0.5, 0.4, 0.13)], dashed: back(0.5, 0.5, 0.4, 0.13) };
  }
}

/** M14 : segment du patron `[x1, y1, x2, y2]` en cm, origine en haut à gauche, y vers le bas. */
export type Seg = readonly [number, number, number, number];
/** M14 (#7 à #9) : patron à plat. `cut` : coupes (trait plein) ; `fold` : plis (tirets), pieds des languettes compris ;
 *  `tabs` : languettes en trait plein, trois traits chacune dans l'ordre pied → bout, bout, bout → pied ;
 *  `w` × `h` : encombrement en cm, languettes comprises ; `label` : légende de la page. */
export interface SolidNet {
  readonly cut: readonly Seg[];
  readonly fold: readonly Seg[];
  readonly tabs: readonly Seg[];
  readonly w: number;
  readonly h: number;
  readonly label: string;
}

/** Évite −0 (qui se lit « −0 » en JSON et se distingue de 0 aux comparaisons strictes). */
const noNegZero = (n: number): number => n + 0;
const fix = (n: number): number => noNegZero(Math.round(n * 1e4) / 1e4);
const placeKey = (ps: readonly (readonly number[])[]): string => ps.map((p) => p.map(fix).join(",")).sort().join("|");
const cmText = (n: number): string => `${String(Math.round(n * NET_UNIT_CM * 100) / 100).replace(".", ",")} cm`;

/** Languette (#9) : trapèze de `TAB_CM` vers l'extérieur de la face de centre `c`, côtés à 45°. */
function tabOf(a: readonly [number, number], b: readonly [number, number], c: readonly [number, number]): Seg[] {
  const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const ux = (b[0] - a[0]) / len, uy = (b[1] - a[1]) / len;
  const away = (c[0] - (a[0] + b[0]) / 2) * -uy + (c[1] - (a[1] + b[1]) / 2) * ux > 0 ? -1 : 1;
  const nx = -uy * away, ny = ux * away;
  const a2 = [a[0] + TAB_CM * (nx + ux), a[1] + TAB_CM * (ny + uy)] as const, b2 = [b[0] + TAB_CM * (nx - ux), b[1] + TAB_CM * (ny - uy)] as const;
  return [[a[0], a[1], a2[0], a2[1]], [a2[0], a2[1], b2[0], b2[1]], [b2[0], b2[1], b[0], b[1]]];
}

/** M14 (DA-1, H1-3) : patron du cube ou du pavé, **projection de la forme dépliée à 1** (`unfoldedFaces`, même source que
 *  `solidMesh`) vue de face, en cm (`NET_UNIT_CM`), tournée d'un quart si elle est plus haute que large. Une arête tracée
 *  deux fois au même endroit est un pli ; aux deux places d'une même arête coupée, une languette sur la première
 *  rencontrée (son pied devient un pli) quand `tabs`. `null` hors cube et pavé. */
export function solidNet(s: SolidSpec, tabs: boolean): SolidNet | null {
  if (!canUnfold(s.kind)) return null;
  type P2 = readonly [number, number];
  const folded = unfoldedFaces(s.size, 0);
  let flat = unfoldedFaces(s.size, 1).map((f) => f.map((p): P2 => [p[0] * NET_UNIT_CM, -p[1] * NET_UNIT_CM]));
  const ext = (k: 0 | 1): number => Math.max(...flat.flat().map((p) => p[k])) - Math.min(...flat.flat().map((p) => p[k]));
  if (ext(1) > ext(0)) flat = flat.map((f) => f.map(([u, v]): P2 => [v, -u]));
  const edges = flat.flatMap((f, i) => {
    const c: P2 = [f.reduce((t, p) => t + p[0], 0) / f.length, f.reduce((t, p) => t + p[1], 0) / f.length];
    return f.map((a, k) => {
      const b = f[(k + 1) % f.length]!;
      return { a, b, c, at: placeKey([a, b]), id: placeKey([folded[i]![k]!, folded[i]![(k + 1) % f.length]!]) };
    });
  });
  const cut: Seg[] = [], fold: Seg[] = [], tab: Seg[] = [];
  const drawn = new Set<string>(), tabbed = new Set<string>();
  for (const e of edges) {
    if (drawn.has(e.at)) continue;
    drawn.add(e.at);
    const line: Seg = [e.a[0], e.a[1], e.b[0], e.b[1]];
    if (edges.some((o) => o !== e && o.at === e.at)) fold.push(line);
    else if (tabs && !tabbed.has(e.id)) {
      tabbed.add(e.id);
      fold.push(line);
      tab.push(...tabOf(e.a, e.b, e.c));
    } else cut.push(line);
  }
  const all = [...cut, ...fold, ...tab];
  const xs = all.flatMap((g) => [g[0], g[2]]), ys = all.flatMap((g) => [g[1], g[3]]);
  const x0 = Math.min(...xs), y0 = Math.min(...ys);
  const place = (g: Seg): Seg => [fix(g[0] - x0), fix(g[1] - y0), fix(g[2] - x0), fix(g[3] - y0)];
  const label = s.kind === "cube" ? `Patron du cube · arête ${cmText(s.size[0])}` : `Patron du pavé · ${s.size.map(cmText).join(" × ")}`;
  return { cut: cut.map(place), fold: fold.map(place), tabs: tab.map(place), w: fix(Math.max(...xs) - x0), h: fix(Math.max(...ys) - y0), label };
}

// ---------------------------------------------------------------------------------------------------------------------
// Vue éclatée : pièces, cadre, prise
// ---------------------------------------------------------------------------------------------------------------------

/** Écartement borné à [0, 1] ; non fini : 0. */
export const clampExplode = clampUnfold;
/** Écartement où s'arrête la bascule « Vue éclatée » quand on l'allume. */
export const EXPLODE_ON = 0.5;
/** Pas des flèches sur la réglette « Écartement ». */
export const EXPLODE_STEP = 0.05;
/** Vue éclatée allumée : `explode` présent (même 0) et pas de dépliage. */
export const isExploded = (s: SolidSpec): boolean => s.explode !== undefined && unfoldOf(s) === 0;
/** Vue éclatée avec des pièces écartées ou déplacées (écartement 0 sans pièce : le solide reste entier). */
export const isSpread = (s: SolidSpec): boolean => isExploded(s) && (clampExplode(s.explode ?? 0) > 0 || (s.pieces?.length ?? 0) > 0);

/** Nombre de pièces de la vue éclatée. Un élève de primaire compte « 2 faces planes et 1 face courbe » pour le cylindre, « 1 face
 *  plane et 1 face courbe » pour le cône : le flanc est une seule pièce. La boule n'a qu'une face courbe : la couper en deux moitiés
 *  montre qu'elle est creuse sans inventer de face. */
export function pieceCount(kind: SolidKind): number {
  return { cube: 6, cuboid: 6, prism: 5, pyramid: 5, cylinder: 3, cone: 2, sphere: 2 }[kind];
}

/** Rayon de la sphère englobante du solide fermé : la demi-diagonale de sa boîte. */
const closedRadius = (s: SolidSpec): number => 0.5 * Math.hypot(s.size[0], s.size[1], s.size[2]);
/** Distance d'écartement maximale (écartement 1) : 0,6 × le rayon du solide fermé. */
export const explodeReach = (s: SolidSpec): number => 0.6 * closedRadius(s);

/** Cadre de la caméra : centre de la boîte du solide fermé et rayon de cadrage. Éclaté : rayon fermé × (1 + 0,6 × explode), sans marge,
 *  indépendant de `pieces` (la vue ne saute pas quand on bouge une pièce) ; fermé : la sphère englobante. */
export function solidFrame(s: SolidSpec): { centre: V3; radius: number } {
  const e = isExploded(s) ? clampExplode(s.explode ?? 0) : 0;
  return { centre: [0, 0, 0], radius: closedRadius(s) * (1 + 0.6 * e) };
}

/** Une pièce de la vue éclatée : contrat lu par la réalité augmentée (OJ10). `centre` et `normal` sont ceux de la pièce fermée (normale
 *  moyenne pondérée par l'aire, normalisée ; nulle pour le flanc du cylindre, qui reste au centre) ; `offset` = `normal` × explode ×
 *  `explodeReach` ; `move` et `turn` viennent de `pieces` (identité sinon) ; `mesh` : sommets déjà placés — offset, puis `turn` autour
 *  de `centre + offset`, puis `move` — dans le repère du solide, sommets propres et arêtes de la pièce seule. L'ordre est celui de `pieces[].i`. */
export interface SolidPieceGeom {
  readonly name: string;
  readonly centre: V3;
  readonly normal: V3;
  readonly offset: V3;
  readonly move: V3;
  readonly turn: Quat;
  readonly mesh: SolidMesh;
}

interface PieceBase {
  readonly name: string;
  readonly mesh: SolidMesh;
  readonly normal: V3;
  readonly centre: V3;
}

/** Pièce : normale moyenne (nulle sous 1e-6, la pièce ne bouge pas), centre de la boîte de ses sommets. */
function makePiece(name: string, b: Builder, winding: 1 | -1): PieceBase {
  const mean = b.meanNormal(winding);
  const n = Math.hypot(...mean);
  const normal: V3 = n < 1e-6 ? [0, 0, 0] : [mean[0] / n, mean[1] / n, mean[2] / n];
  const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < b.pos.length; i++) {
    lo[i % 3] = Math.min(lo[i % 3]!, b.pos[i]!);
    hi[i % 3] = Math.max(hi[i % 3]!, b.pos[i]!);
  }
  return { name, mesh: b.done(), normal, centre: [(lo[0]! + hi[0]!) / 2, (lo[1]! + hi[1]!) / 2, (lo[2]! + hi[2]!) / 2] };
}

const ROUND_NAMES: Partial<Record<SolidKind, readonly string[]>> = {
  cylinder: ["Disque du dessus", "Disque du dessous", "Surface qui s'enroule"],
  cone: ["Disque", "Surface qui s'enroule"],
  sphere: ["Moitié du dessus", "Moitié du dessous"],
};
const BOX_NAMES = ["Droite", "Gauche", "Dessus", "Dessous", "Avant", "Arrière"];
const faceNames = (kind: SolidKind): string[] => {
  switch (kind) {
    case "cube":
    case "cuboid":
      return BOX_NAMES;
    case "prism":
      return ["Base 1", "Base 2", "Face 1", "Face 2", "Face 3"];
    default:
      return ["Base", "Face 1", "Face 2", "Face 3", "Face 4"];
  }
};

/** Noms des pièces, dans l'ordre de `pieces[].i` (sans construire les maillages). */
export function pieceNames(kind: SolidKind): readonly string[] {
  return ROUND_NAMES[kind] ?? faceNames(kind);
}

/** Cylindre ou cône, une pièce : le flanc (sommets partagés, arêtes des cercles de bord) ou un disque (centre + cercle). */
function roundPiece(sx: number, sy: number, sz: number, c: V3, cone: boolean, part: "flank" | "bottom" | "top"): Builder {
  const b = new Builder();
  const rx = sx / 2, rz = sz / 2, h = sy / 2;
  const bottom = ring(SIDES, rx, rz, -h);
  const top = cone ? null : ring(SIDES, rx, rz, h);
  if (part === "flank") {
    flank(b, bottom, top, h, c);
    circle(b, bottom);
    if (top) circle(b, top);
    return b;
  }
  const up = part === "top";
  const pts = up ? top! : bottom;
  cap(b, pts, up ? h : -h, up, c);
  circle(b, pts);
  return b;
}

/** Une moitié de la boule, coupée à l'équateur ; le cercle de coupe est tracé en arête. */
function halfSphere(sx: number, sy: number, sz: number, c: V3, upper: boolean): Builder {
  const b = new Builder();
  const pts = sphereRows(b, sx, sy, sz, c, upper ? 0 : RINGS / 2, upper ? RINGS / 2 : RINGS);
  const cut = pts[upper ? pts.length - 1 : 0]!;
  for (let k = 0; k < SIDES; k++) b.edge(cut[k]!, cut[k + 1]!);
  return b;
}

/** Pièces du solide fermé, dans l'ordre de `pieces[].i` ; ne dépendent que de la forme, des dimensions et de la couleur : la dernière
 *  construction est gardée (le surlignage, `clampPieceMove` et `solidMesh` éclaté la redemandent à chaque image). Les maillages rendus
 *  sont en lecture seule pour tous les appelants (`solidPieces` en copie les sommets et arêtes). */
let lastPieces: { key: string; pieces: PieceBase[] } | null = null;
function basePieces(s: SolidSpec): PieceBase[] {
  const key = `${s.kind}|${s.size.join(",")}|${s.colored}`;
  if (lastPieces?.key !== key) lastPieces = { key, pieces: buildPieces(s) };
  return lastPieces.pieces;
}
function buildPieces(s: SolidSpec): PieceBase[] {
  const [sx, sy, sz] = s.size;
  const plain = rgb(SOLID_FACE);
  const tint = (i: number): V3 => (s.colored ? rgb(FACE_TINTS[i % FACE_TINTS.length]!) : plain);
  const faces = polyFaces(s);
  if (faces !== null) {
    const all = faces.flat();
    const centre: V3 = [0, 1, 2].map((k) => all.reduce((t, p) => t + p[k]!, 0) / all.length) as unknown as V3;
    const names = faceNames(s.kind);
    return faces.map((f0, i) => {
      const f = facingOut(f0, centre);
      const b = new Builder();
      const ids = f.map((p) => b.vertex(p, tint(i)));
      for (let k = 1; k + 1 < f.length; k++) b.tri(ids[0]!, ids[k]!, ids[k + 1]!);
      f.forEach((p, k) => b.edge(p, f[(k + 1) % f.length]!));
      return makePiece(names[i]!, b, 1);
    });
  }
  switch (s.kind) {
    case "cylinder":
      return [
        makePiece(ROUND_NAMES.cylinder![0]!, roundPiece(sx, sy, sz, tint(2), false, "top"), 1),
        makePiece(ROUND_NAMES.cylinder![1]!, roundPiece(sx, sy, sz, tint(1), false, "bottom"), 1),
        makePiece(ROUND_NAMES.cylinder![2]!, roundPiece(sx, sy, sz, tint(0), false, "flank"), -1),
      ];
    case "cone":
      return [
        makePiece(ROUND_NAMES.cone![0]!, roundPiece(sx, sy, sz, tint(1), true, "bottom"), 1),
        makePiece(ROUND_NAMES.cone![1]!, roundPiece(sx, sy, sz, tint(0), true, "flank"), -1),
      ];
    default:
      return [
        makePiece(ROUND_NAMES.sphere![0]!, halfSphere(sx, sy, sz, tint(0), true), -1),
        makePiece(ROUND_NAMES.sphere![1]!, halfSphere(sx, sy, sz, tint(0), false), -1),
      ];
  }
}

/** Rotation du vecteur `v` par le quaternion unitaire `q` = [x, y, z, w]. */
function rotate(q: Quat, v: V3): V3 {
  const [qx, qy, qz, qw] = q;
  const tx = 2 * (qy * v[2] - qz * v[1]), ty = 2 * (qz * v[0] - qx * v[2]), tz = 2 * (qx * v[1] - qy * v[0]);
  return [v[0] + qw * tx + (qy * tz - qz * ty), v[1] + qw * ty + (qz * tx - qx * tz), v[2] + qw * tz + (qx * ty - qy * tx)];
}

/** Pièces de la vue éclatée de `s` (écartement absent lu comme 0, `pieces` appliqués tels quels) : voir `SolidPieceGeom`. */
export function solidPieces(s: SolidSpec): SolidPieceGeom[] {
  const k = clampExplode(s.explode ?? 0) * explodeReach(s);
  return basePieces(s).map((base, i) => {
    const rec = s.pieces?.find((p) => p.i === i);
    const move: V3 = rec?.move ?? [0, 0, 0];
    const turn: Quat = rec === undefined ? [0, 0, 0, 1] : (unitQuat(rec.turn) ?? [0, 0, 0, 1]);
    const offset: V3 = [base.normal[0] * k, base.normal[1] * k, base.normal[2] * k];
    const pivot: V3 = [base.centre[0] + offset[0], base.centre[1] + offset[1], base.centre[2] + offset[2]];
    const place = (a: Float32Array): Float32Array => {
      const out = new Float32Array(a.length);
      for (let j = 0; j + 2 < a.length; j += 3) {
        const r = rotate(turn, [a[j]! + offset[0] - pivot[0], a[j + 1]! + offset[1] - pivot[1], a[j + 2]! + offset[2] - pivot[2]]);
        out[j] = pivot[0] + r[0] + move[0];
        out[j + 1] = pivot[1] + r[1] + move[1];
        out[j + 2] = pivot[2] + r[2] + move[2];
      }
      return out;
    };
    return {
      name: base.name,
      centre: base.centre,
      normal: base.normal,
      offset,
      move,
      turn,
      mesh: { positions: place(base.mesh.positions), indices: base.mesh.indices, faceColors: base.mesh.faceColors, edges: place(base.mesh.edges) },
    };
  });
}

/** Maillage de la vue éclatée : les maillages des pièces mis bout à bout (sommets propres, arêtes non dédoublonnées). */
function explodedMesh(s: SolidSpec): SolidMesh {
  const ps = solidPieces(s);
  const count = (f: (m: SolidMesh) => number): number => ps.reduce((n, p) => n + f(p.mesh), 0);
  const positions = new Float32Array(count((m) => m.positions.length));
  const faceColors = new Float32Array(positions.length);
  const indices = new Uint16Array(count((m) => m.indices.length));
  const edges = new Float32Array(count((m) => m.edges.length));
  let vp = 0, ip = 0, ep = 0;
  for (const { mesh: m } of ps) {
    positions.set(m.positions, vp);
    faceColors.set(m.faceColors, vp);
    for (let i = 0; i < m.indices.length; i++) indices[ip + i] = m.indices[i]! + vp / 3;
    edges.set(m.edges, ep);
    vp += m.positions.length;
    ip += m.indices.length;
    ep += m.edges.length;
  }
  return { positions, indices, faceColors, edges };
}

/** Déplacement `move` de la pièce `i` ramené dans les bornes : composantes de ±`PIECE_MOVE_MAX` au plus, et le centre de la pièce
 *  reste dans le rayon du cadre. Non fini ou pièce inconnue : aucun déplacement. */
export function clampPieceMove(s: SolidSpec, i: number, move: readonly number[]): V3 {
  const p = solidPieces({ ...s, pieces: undefined })[i];
  if (p === undefined || !isNum3(move, 3)) return [0, 0, 0];
  const m = move.map((v) => Math.min(PIECE_MOVE_MAX, Math.max(-PIECE_MOVE_MAX, v))) as unknown as V3;
  const f = solidFrame(s);
  const at = [0, 1, 2].map((k) => p.centre[k]! + p.offset[k]! + m[k]! - f.centre[k]!);
  const d = Math.hypot(...at);
  if (d <= f.radius) return m;
  const r = f.radius / d;
  return [0, 1, 2].map((k) => at[k]! * r + f.centre[k]! - p.centre[k]! - p.offset[k]!) as unknown as V3;
}

/** Champ de vue vertical des solides, en degrés (OH49 : étroit, moins de perspective : un cube de face reste carré) ; `SOLID_FIELD_OF_VIEW` de `model-view-three.ts` le reprend. */
export const SOLID_FOV_DEG = 20;

/** Repère de la caméra d'orbite (celle de `orbitPose`, qui regarde le centre du cadre, haut = y) : droite et haut de l'écran, dans le repère du solide. */
export function viewBasis(cam: ModelCamera): { right: V3; up: V3 } {
  const cp = Math.cos(cam.pitch), sp = Math.sin(cam.pitch), sy = Math.sin(cam.yaw), cy = Math.cos(cam.yaw);
  const fw: V3 = [-cp * sy, -sp, -cp * cy];
  const rn = Math.hypot(fw[2], fw[0]) || 1;
  const right: V3 = [-fw[2] / rn, 0, fw[0] / rn];
  const up: V3 = [right[1] * fw[2] - right[2] * fw[1], right[2] * fw[0] - right[0] * fw[2], right[0] * fw[1] - right[1] * fw[0]];
  return { right, up };
}

/** Demi-champ vertical `half` et demi-champ `fit` du côté le plus étroit de l'image (la sphère du cadre y tient), en radians. */
function fitAngle(aspect: number, fovDeg: number): { half: number; fit: number } {
  const half = (fovDeg * Math.PI) / 360;
  return { half, fit: aspect >= 1 ? half : Math.atan(Math.tan(half) * aspect) };
}

/** Unités du solide par hauteur d'image, au plan du centre du cadre : `2 d tan(fov/2)` avec la distance de `orbitPose`. */
export function viewScale(s: SolidSpec, aspect: number, fovDeg = SOLID_FOV_DEG): number {
  const { half, fit } = fitAngle(aspect, fovDeg);
  return (2 * solidFrame(s).radius * Math.tan(half)) / Math.sin(fit);
}

/** Déplacement du solide (unités du solide) d'un glisser de (`fx`, `fy`) hauteurs d'image, plan de l'écran, y vers le bas. */
export function dragToMove(s: SolidSpec, cam: ModelCamera, aspect: number, fx: number, fy: number): V3 {
  const { right, up } = viewBasis(cam);
  const k = viewScale(s, aspect);
  return [0, 1, 2].map((i) => noNegZero(right[i]! * fx * k - up[i]! * fy * k)) as unknown as V3;
}

/** Quaternion de la rotation de `angle` radians autour de l'axe unitaire `axis`. */
export function quatAxisAngle(axis: V3, angle: number): Quat {
  const sn = Math.sin(angle / 2);
  return [noNegZero(axis[0] * sn), noNegZero(axis[1] * sn), noNegZero(axis[2] * sn), Math.cos(angle / 2)];
}
/** `a` après `b` (produit de Hamilton `a·b`), renormalisé. */
export function quatMul(a: Quat, b: Quat): Quat {
  const q: Quat = [
    a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1],
    a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0],
    a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3],
    a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2],
  ];
  return unitQuat(q) ?? [0, 0, 0, 1];
}

/** `pieces` avec la pièce `i` mise à `move` / `turn` (remplacée ou ajoutée) ; une pièce revenue en place (déplacement nul, aucune
 *  rotation) est retirée : seules les pièces bougées sont écrites. */
export function withPiece(pieces: readonly SolidPiece[] | undefined, i: number, move: V3, turn: Quat): SolidPiece[] {
  const rest = (pieces ?? []).filter((p) => p.i !== i);
  const still = move.every((v) => Math.abs(v) < 1e-9) && Math.abs(turn[0]) < 1e-9 && Math.abs(turn[1]) < 1e-9 && Math.abs(turn[2]) < 1e-9;
  const moved: SolidPiece = { i, move: [noNegZero(move[0]), noNegZero(move[1]), noNegZero(move[2])], turn: [noNegZero(turn[0]), noNegZero(turn[1]), noNegZero(turn[2]), turn[3]] };
  return still ? rest : [...rest, moved].sort((p, q) => p.i - q.i);
}

/** Pièce touchée en `p` (coordonnées normalisées de l'image rendue, 0..1, y vers le bas), la plus proche de la caméra ; null si aucune.
 *  Même caméra que `orbitPose` (recul pour que la sphère du cadre tienne dans le champ `fovDeg`, regard sur le centre du cadre). */
export function pickPiece(s: SolidSpec, cam: ModelCamera, aspect: number, fovDeg: number, p: { x: number; y: number }): number | null {
  const f = solidFrame(s);
  const { half, fit } = fitAngle(aspect, fovDeg);
  const d = f.radius / Math.sin(fit);
  const cp = Math.cos(cam.pitch);
  const eye: V3 = [d * cp * Math.sin(cam.yaw), d * Math.sin(cam.pitch), d * cp * Math.cos(cam.yaw)];
  const fw: V3 = [-eye[0] / d, -eye[1] / d, -eye[2] / d];
  const { right, up } = viewBasis(cam);
  const [rx, ry, rz] = right, [ux, uy, uz] = up;
  const th = Math.tan(half);
  const project = (v: V3): { x: number; y: number; w: number } | null => {
    const dx = v[0] - f.centre[0] - eye[0], dy = v[1] - f.centre[1] - eye[1], dz = v[2] - f.centre[2] - eye[2];
    const z = dx * fw[0] + dy * fw[1] + dz * fw[2];
    if (z <= 1e-9) return null;
    const x = dx * rx + dy * ry + dz * rz, y = dx * ux + dy * uy + dz * uz;
    return { x: (x / (z * th * aspect) + 1) / 2, y: (1 - y / (z * th)) / 2, w: 1 / z };
  };
  let best: number | null = null;
  let bestZ = Infinity;
  solidPieces(s).forEach((piece, index) => {
    const pos = piece.mesh.positions, idx = piece.mesh.indices;
    const pts = new Map<number, ReturnType<typeof project>>();
    const at = (v: number): ReturnType<typeof project> => {
      if (!pts.has(v)) pts.set(v, project([pos[v * 3]!, pos[v * 3 + 1]!, pos[v * 3 + 2]!]));
      return pts.get(v)!;
    };
    for (let t = 0; t + 2 < idx.length; t += 3) {
      const a = at(idx[t]!), b = at(idx[t + 1]!), c = at(idx[t + 2]!);
      if (a === null || b === null || c === null) continue;
      const den = (b.y - c.y) * (a.x - c.x) + (c.x - b.x) * (a.y - c.y);
      if (Math.abs(den) < 1e-14) continue;
      const l1 = ((b.y - c.y) * (p.x - c.x) + (c.x - b.x) * (p.y - c.y)) / den;
      const l2 = ((c.y - a.y) * (p.x - c.x) + (a.x - c.x) * (p.y - c.y)) / den;
      const l3 = 1 - l1 - l2;
      if (l1 < 0 || l2 < 0 || l3 < 0) continue;
      const z = 1 / (l1 * a.w + l2 * b.w + l3 * c.w); // 1/z varie linéairement à l'écran
      if (z < bestZ) {
        bestZ = z;
        best = index;
      }
    }
  });
  return best;
}
