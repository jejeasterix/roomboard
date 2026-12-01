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
export const SOLID_SNAPSHOT_LONG_SIDE = 2048;
export const SOLID_EDGE = "#182946";
export const SOLID_FACE = "#EDE8FD";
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

type V3 = readonly [number, number, number];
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

function cylinderMesh(sx: number, sy: number, sz: number, tint: (i: number) => V3, cone: boolean): SolidMesh {
  const b = new Builder();
  const rx = sx / 2, rz = sz / 2, h = sy / 2;
  const bottom = ring(SIDES, rx, rz, -h);
  const top = cone ? null : ring(SIDES, rx, rz, h);
  // Flanc : sommets partagés (lisse), un anneau haut (ou la pointe) et un anneau bas.
  const lo = bottom.map((p) => b.vertex(p, tint(0)));
  const hi = top ? top.map((p) => b.vertex(p, tint(0))) : [b.vertex([0, h, 0], tint(0))];
  for (let i = 0; i < SIDES; i++) {
    const j = (i + 1) % SIDES;
    if (top) {
      b.tri(lo[i]!, hi[j]!, hi[i]!);
      b.tri(lo[i]!, lo[j]!, hi[j]!);
    } else {
      b.tri(lo[i]!, lo[j]!, hi[0]!);
    }
  }
  const cap = (pts: readonly V3[], y: number, up: boolean, c: V3): void => {
    const centre = b.vertex([0, y, 0], c);
    const ids = pts.map((p) => b.vertex(p, c));
    for (let i = 0; i < SIDES; i++) {
      const j = (i + 1) % SIDES;
      if (up) b.tri(centre, ids[j]!, ids[i]!);
      else b.tri(centre, ids[i]!, ids[j]!);
    }
  };
  cap(bottom, -h, false, tint(1));
  if (top) cap(top, h, true, tint(2));
  const circle = (pts: readonly V3[]): void => pts.forEach((p, i) => b.edge(p, pts[(i + 1) % pts.length]!));
  circle(bottom);
  if (top) circle(top);
  return b.done();
}

function sphereMesh(sx: number, sy: number, sz: number, c: V3): SolidMesh {
  const b = new Builder();
  const grid: number[][] = [];
  for (let r = 0; r <= RINGS; r++) {
    const phi = (Math.PI * r) / RINGS;
    const row: number[] = [];
    for (let s = 0; s <= SIDES; s++) {
      const th = (2 * Math.PI * s) / SIDES;
      row.push(b.vertex([(sx / 2) * Math.sin(phi) * Math.cos(th), (sy / 2) * Math.cos(phi), (sz / 2) * Math.sin(phi) * Math.sin(th)], c));
    }
    grid.push(row);
  }
  for (let r = 0; r < RINGS; r++)
    for (let s = 0; s < SIDES; s++) {
      const a = grid[r]![s]!, bb = grid[r]![s + 1]!, cc = grid[r + 1]![s]!, d = grid[r + 1]![s + 1]!;
      if (r > 0) b.tri(a, cc, bb);
      if (r < RINGS - 1) b.tri(bb, cc, d);
    }
  return b.done();
}

/** Forme du solide : sommets, triangles, couleur par sommet (une teinte par face si `colored`, sinon `SOLID_FACE`),
 *  arêtes en segments `[x1 y1 z1 x2 y2 z2]` (polyèdres : toutes ; ronds : cercles de bord ; le contour vu : `solidSilhouette`). */
export function solidMesh(s: SolidSpec): SolidMesh {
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
    case "prism": {
      const t = (a: number, c: number, level: number): V3 => [a * x, level * y, c * z];
      const [l0, r0, k0] = [t(-1, 1, -1), t(1, 1, -1), t(0, -1, -1)];
      const [l1, r1, k1] = [t(-1, 1, 1), t(1, 1, 1), t(0, -1, 1)];
      return polyhedron([[l0, r0, k0], [l1, r1, k1], [l0, r0, r1, l1], [r0, k0, k1, r1], [k0, l0, l1, k1]], tint);
    }
    case "pyramid": {
      const base: V3[] = [[-x, -y, -z], [x, -y, -z], [x, -y, z], [-x, -y, z]];
      const apex: V3 = [0, y, 0];
      return polyhedron([base, ...base.map((p, i) => [p, base[(i + 1) % 4]!, apex])], tint);
    }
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
  const spec: SolidSpec = { v: 1, kind: s.kind, size: [s.size[0], s.size[1], s.size[2]], colored: s.colored, hidden: s.hidden, ...(t > 0 ? { unfold: t } : {}) };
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
  return typeof u === "number" && Number.isFinite(u) && u > 0 && u <= 1 ? { ...base, unfold: u } : base;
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

/** Contour vu (segments `[x1 y1 z1 x2 y2 z2]`) : deux génératrices du cylindre et du cône, cercle de la sphère ; rien pour un polyèdre.
 *  La caméra regarde l'origine depuis `(sin yaw cos pitch, sin pitch, cos yaw cos pitch)` (convention de `model-frames`). */
export function solidSilhouette(s: SolidSpec, cam: ModelCamera): Float32Array {
  const [sx, sy, sz] = s.size;
  const { yaw, pitch } = cam;
  const cp = Math.cos(pitch), sp = Math.sin(pitch);
  const c: V3 = [Math.sin(yaw) * cp, sp, Math.cos(yaw) * cp];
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

const fix = (n: number): number => Math.round(n * 1e4) / 1e4 + 0;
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
