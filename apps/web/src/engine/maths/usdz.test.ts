import { describe, expect, it } from "vitest";
import { defaultSolid, SOLID_KINDS, solidMesh, type SolidSpec } from "./solids";
import { solidUsda, solidUsdz, storedZip, USDZ_METERS_PER_UNIT } from "./usdz";

const enc = new TextEncoder();
const dec = new TextDecoder();

function crc32(d: Uint8Array): number {
  let c = ~0;
  for (const b of d) {
    c ^= b;
    for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (0xedb88320 & -(c & 1));
  }
  return ~c >>> 0;
}

interface Entry { name: string; data: Uint8Array; dataStart: number; crc: number; method: number; flags: number; extraLen: number; localOffset: number }

/** Relit un zip écrit par storedZip : en-têtes locaux, répertoire central, fin d'archive, avec leurs recoupements. */
function readZip(z: Uint8Array): Entry[] {
  const v = new DataView(z.buffer, z.byteOffset, z.byteLength);
  const eocd = z.length - 22;
  expect(v.getUint32(eocd, true)).toBe(0x06054b50);
  const count = v.getUint16(eocd + 10, true);
  expect(v.getUint16(eocd + 8, true)).toBe(count);
  const cdSize = v.getUint32(eocd + 12, true);
  const cdOff = v.getUint32(eocd + 16, true);
  expect(cdOff + cdSize).toBe(eocd);
  const out: Entry[] = [];
  let p = cdOff;
  for (let i = 0; i < count; i++) {
    expect(v.getUint32(p, true)).toBe(0x02014b50);
    const method = v.getUint16(p + 10, true);
    const crc = v.getUint32(p + 16, true);
    const csize = v.getUint32(p + 20, true);
    const usize = v.getUint32(p + 24, true);
    const nl = v.getUint16(p + 28, true), el = v.getUint16(p + 30, true), cl = v.getUint16(p + 32, true);
    const lo = v.getUint32(p + 42, true);
    const name = dec.decode(z.subarray(p + 46, p + 46 + nl));
    expect(csize).toBe(usize);
    expect(v.getUint32(lo, true)).toBe(0x04034b50);
    const flags = v.getUint16(lo + 6, true);
    expect(v.getUint16(lo + 8, true)).toBe(method);
    expect(v.getUint32(lo + 14, true)).toBe(crc);
    expect(v.getUint32(lo + 18, true)).toBe(csize);
    expect(v.getUint32(lo + 22, true)).toBe(usize);
    const lnl = v.getUint16(lo + 26, true), lel = v.getUint16(lo + 28, true);
    expect(lnl).toBe(nl);
    // Heure 00:00:00 et date 1980-01-01 (0x21), mêmes champs dans les deux en-têtes : central 12/14, local 10/12.
    expect([v.getUint16(p + 12, true), v.getUint16(p + 14, true)]).toEqual([0, 0x21]);
    expect([v.getUint16(lo + 10, true), v.getUint16(lo + 12, true)]).toEqual([0, 0x21]);
    const start = lo + 30 + lnl + lel;
    out.push({ name, data: z.subarray(start, start + usize), dataStart: start, crc, method, flags, extraLen: lel, localOffset: lo });
    p += 46 + nl + el + cl;
  }
  expect(p).toBe(eocd);
  return out;
}

const bytes = (n: number, seed: number): Uint8Array => Uint8Array.from({ length: n }, (_, i) => (i * 31 + seed) & 255);

describe("OJ10 storedZip", () => {
  it("CRC-32 de « 123456789 » = 0xCBF43926 (vecteur connu) dans l'en-tête", () => {
    const z = storedZip([{ name: "a.txt", data: enc.encode("123456789") }]);
    expect(readZip(z)[0]!.crc).toBe(0xcbf43926);
  });
  it("signature PK\\x03\\x04, méthode 0, sans chiffrement ni descripteur, données alignées sur 64, 1 fichier", () => {
    const z = storedZip([{ name: "solide.usda", data: bytes(1000, 1) }]);
    expect([...z.subarray(0, 4)]).toEqual([0x50, 0x4b, 0x03, 0x04]);
    const [e] = readZip(z);
    expect(e!.method).toBe(0);
    expect(e!.flags & 0b1001).toBe(0);
    expect(e!.dataStart % 64).toBe(0);
    expect(e!.extraLen).toBeGreaterThanOrEqual(4);
    expect(new DataView(z.buffer).getUint16(e!.localOffset + 30 + 11, true)).toBe(0x1986);
    expect(e!.data).toEqual(bytes(1000, 1));
    expect(e!.crc).toBe(crc32(bytes(1000, 1)));
  });
  it("3 fichiers de tailles variées (vide, 1, 777) : chaque début de données multiple de 64, contenus et CRC justes", () => {
    const files = [
      { name: "un.usda", data: bytes(777, 3) },
      { name: "deux/b.bin", data: bytes(1, 9) },
      { name: "trois.txt", data: new Uint8Array(0) },
    ];
    const es = readZip(storedZip(files));
    expect(es.map((e) => e.name)).toEqual(files.map((f) => f.name));
    for (const [i, e] of es.entries()) {
      expect(e.dataStart % 64).toBe(0);
      expect(e.data).toEqual(files[i]!.data);
      expect(e.crc).toBe(crc32(files[i]!.data));
    }
  });
});

const SPECS: readonly [string, (k: (typeof SOLID_KINDS)[number]) => SolidSpec][] = [
  ["défaut", (k) => defaultSolid(k)],
  ["couleurs", (k) => ({ ...defaultSolid(k), colored: true })],
  ["éclaté", (k) => ({ ...defaultSolid(k), explode: 0.5, colored: true })],
  ["éclaté, pièce déplacée", (k) => ({ ...defaultSolid(k), explode: 0.5, colored: true, pieces: [{ i: 0, move: [0.3, 0.2, 0], turn: [0, 0, 0, 1] }] })],
  ["éclaté, pièce tournée", (k) => ({ ...defaultSolid(k), explode: 0.5, colored: true, pieces: [{ i: 0, move: [0, 0, 0], turn: [0, Math.SQRT1_2, 0, Math.SQRT1_2] }] })],
  ["déplié (cube et pavé ; ignoré ailleurs)", (k) => ({ ...defaultSolid(k), colored: true, unfold: 1 })],
];

interface ParsedMesh { counts: number; indices: number[]; points: number[][]; material: string }
function parseMeshes(usda: string): ParsedMesh[] {
  return [...usda.matchAll(/def Mesh "[^"]*" \([\s\S]*?\n    \}\n/g)].map(([blk]) => {
    const arr = (re: RegExp): string => re.exec(blk)![1]!;
    return {
      counts: arr(/int\[\] faceVertexCounts = \[([^\]]*)\]/).split(",").map((s) => Number(s.trim())).every((n) => n === 3) ? arr(/int\[\] faceVertexCounts = \[([^\]]*)\]/).split(",").length : -1,
      indices: arr(/int\[\] faceVertexIndices = \[([^\]]*)\]/).split(",").map(Number),
      points: [...arr(/point3f\[\] points = \[(.*)\]/).matchAll(/\(([^)]*)\)/g)].map((m) => m[1]!.split(",").map(Number)),
      material: arr(/rel material:binding = <([^>]*)>/),
    };
  });
}
const translateY = (usda: string): number => Number(/xformOp:translate = \(0, ([^,]*), 0\)/.exec(usda)![1]);

describe("OJ10 solidUsda", () => {
  for (const kind of SOLID_KINDS) {
    for (const [label, make] of SPECS) {
      it(`${kind}, ${label} : en-tête, triangles, indices, matériaux, sol, nombres propres`, () => {
        const s = make(kind);
        const usda = solidUsda(s);
        expect(usda.startsWith("#usda 1.0\n")).toBe(true);
        expect(usda).toContain('defaultPrim = "Solide"');
        expect(usda).toContain('upAxis = "Y"');
        expect(usda).toContain(`metersPerUnit = ${USDZ_METERS_PER_UNIT}`);
        expect(USDZ_METERS_PER_UNIT).toBe(0.1);
        expect(usda).toContain('def Xform "Solide"');
        expect(usda).toContain("xformOpOrder");
        expect(usda).toContain('uniform token subdivisionScheme = "none"');
        // La visionneuse ne dessine que l'avant des triangles : chaque triangle est écrit des deux côtés, sans doubleSided.
        expect(usda).not.toContain("doubleSided");
        expect(usda).toContain('prepend apiSchemas = ["MaterialBindingAPI"]');
        expect(usda).toContain('def Scope "Materiaux"');
        expect(usda).toContain('uniform token info:id = "UsdPreviewSurface"');
        expect(usda).not.toMatch(/NaN|Infinity|undefined/);
        expect(usda).not.toMatch(/-0(?![.\d])/);
        const meshes = parseMeshes(usda);
        const tri = solidMesh(s).indices.length / 3;
        expect(meshes.reduce((n, m) => n + m.indices.length / 3, 0)).toBe(2 * tri);
        for (const m of meshes) {
          // Seconde moitié : mêmes points recopiés, triangles retournés sur la copie.
          const np = m.points.length / 2, nt = m.indices.length / 6;
          expect(m.points.slice(np)).toEqual(m.points.slice(0, np));
          for (let t = 0; t < nt; t++) {
            const [a, b, c] = m.indices.slice(3 * t, 3 * t + 3);
            expect(m.indices.slice(3 * (t + nt), 3 * (t + nt) + 3)).toEqual([a! + np, c! + np, b! + np]);
          }
          expect(m.counts).toBe(m.indices.length / 3);
          expect(Math.max(...m.indices)).toBeLessThan(m.points.length);
          expect(Math.min(...m.indices)).toBeGreaterThanOrEqual(0);
          expect(usda).toContain(`def Material "${m.material.split("/").pop()}"`);
        }
        expect(new Set(meshes.map((m) => m.material)).size).toBe(meshes.length);
        expect((usda.match(/def Material "/g) ?? []).length).toBe(meshes.length);
        const minY = Math.min(...meshes.flatMap((m) => m.points.map((p) => p[1]!)));
        expect(minY + translateY(usda)).toBeCloseTo(0, 4);
      });
    }
  }
  it("cube coloré fermé : 6 matériaux ; cube sans couleur : 1", () => {
    expect(parseMeshes(solidUsda({ ...defaultSolid("cube"), colored: true }))).toHaveLength(6);
    expect(parseMeshes(solidUsda({ ...defaultSolid("cube"), colored: false }))).toHaveLength(1);
  });
  it("couleur sRGB convertie en linéaire : #EDE8FD (237, 232, 253) donne (0.84687, 0.80695, 0.98225)", () => {
    expect(solidUsda({ ...defaultSolid("cube"), colored: false })).toContain("color3f inputs:diffuseColor = (0.84687, 0.80695, 0.98225)");
    expect(solidUsda(defaultSolid("cube"))).toContain("float inputs:roughness = 0.6");
    expect(solidUsda(defaultSolid("cube"))).toContain("float inputs:metallic = 0");
  });
});

describe("OJ10 solidUsdz", () => {
  it("premier et seul fichier « solide.usda », aligné sur 64, contenu = solidUsda", () => {
    const s = { ...defaultSolid("cuboid"), colored: true };
    const es = readZip(solidUsdz(s));
    expect(es).toHaveLength(1);
    expect(es[0]!.name).toBe("solide.usda");
    expect(es[0]!.dataStart % 64).toBe(0);
    expect(dec.decode(es[0]!.data)).toBe(solidUsda(s));
  });
});
