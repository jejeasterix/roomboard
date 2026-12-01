import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { glbJsonText } from "../../platform/model3d-import";
import { countLine, defaultSolid, readSolid, readSolidBlob, SOLID_KINDS, SOLID_LABELS, solidGlb, solidMesh, solidOutline, solidSilhouette, type SolidKind, type SolidSpec } from "./solids";
import { glb } from "./glb";

const POLY: readonly SolidKind[] = ["cube", "cuboid", "prism", "pyramid"];
const distinct = (a: Float32Array, step: number): number => {
  const s = new Set<string>();
  for (let i = 0; i + step <= a.length; i += step) s.add(Array.from(a.subarray(i, i + step), (n) => n.toFixed(5)).join(","));
  return s.size;
};
const numbers = (line: string): number[] => (line.match(/\d+/g) ?? []).map(Number);
const jsonOf = (bytes: Uint8Array): { asset?: { extras?: { roomboardSolid?: unknown } }; meshes?: { primitives: { attributes: Record<string, number> }[] }[] } =>
  JSON.parse(glbJsonText(bytes) ?? "null");

describe("OH49 — module pur des solides", () => {
  it("OH49 comptes : cube, pavé, prisme, pyramide chiffrés ; cylindre, cône, sphère sans ligne (#11)", () => {
    expect(countLine("cube")).toBe("6 faces · 12 arêtes · 8 sommets");
    expect(countLine("cuboid")).toBe("6 faces · 12 arêtes · 8 sommets");
    expect(countLine("prism")).toBe("5 faces · 9 arêtes · 6 sommets");
    expect(countLine("pyramid")).toBe("5 faces · 8 arêtes · 5 sommets");
    for (const k of ["cylinder", "cone", "sphere"] as const) expect(countLine(k)).toBeNull();
  });
  it("OH49 libellés : sept sortes, dans l'ordre, sans mot interdit", () => {
    expect(SOLID_KINDS).toEqual(["cube", "cuboid", "prism", "pyramid", "cylinder", "cone", "sphere"]);
    expect(SOLID_KINDS.map((k) => SOLID_LABELS[k])).toEqual(["Cube", "Pavé", "Prisme", "Pyramide", "Cylindre", "Cône", "Sphère"]);
  });
  it("OH49 défauts : proportions H2-3, faces unies, arêtes cachées montrées", () => {
    expect(defaultSolid("cube")).toEqual({ v: 1, kind: "cube", size: [1, 1, 1], colored: false, hidden: true });
    expect(defaultSolid("cuboid").size).toEqual([1.6, 1, 0.8]);
    expect(defaultSolid("prism").size[1]).toBe(1.4);
    expect(defaultSolid("pyramid").size[1]).toBe(1.2);
    expect(defaultSolid("cylinder").size).toEqual([1, 1.2, 1]);
    expect(defaultSolid("sphere").size).toEqual([1.2, 1.2, 1.2]);
  });
  for (const kind of POLY) {
    it(`OH49 Euler ${kind} : arêtes = edges/6, sommets distincts, faces par couleur, F − A + S = 2`, () => {
      const m = solidMesh({ ...defaultSolid(kind), colored: true });
      const [f, a, s] = numbers(countLine(kind)!) as [number, number, number];
      expect(m.edges.length / 6).toBe(a);
      expect(distinct(m.positions, 3)).toBe(s);
      expect(distinct(m.faceColors, 3)).toBe(f);
      expect(f - a + s).toBe(2);
    });
  }
  it("OH49 sphère : 64 côtés, moins de 65 536 sommets ; tous les ronds restent adressables en 16 bits", () => {
    for (const kind of ["cylinder", "cone", "sphere"] as const) {
      const m = solidMesh(defaultSolid(kind));
      expect(m.positions.length / 3).toBeLessThan(65536);
      expect(Math.max(...m.indices)).toBeLessThan(m.positions.length / 3);
    }
    const sp = solidMesh(defaultSolid("sphere"));
    // un anneau de 64 côtés : 65 sommets (couture) par ligne de latitude
    expect(sp.positions.length / 3 % 65).toBe(0);
    const cyl = solidMesh(defaultSolid("cylinder"));
    expect(cyl.edges.length / 6).toBe(128); // deux cercles de bord de 64 côtés
  });
  it("OH49 aller-retour : sept sortes, deux réglages variés, relues à l'identique", () => {
    for (const kind of SOLID_KINDS) {
      const variants: SolidSpec[] = [
        defaultSolid(kind),
        { v: 1, kind, size: [2.5, 0.75, 1.25], colored: true, hidden: false },
      ];
      for (const s of variants) expect(readSolid(solidGlb(s))).toEqual(s);
    }
  });
  it("OH49 lecture tolérante : sans extras, v 2, sorte inconnue, taille négative, octets tronqués → null", () => {
    const ok = defaultSolid("cube");
    const wrap = (extra: unknown) => glb({ asset: { version: "2.0", extras: { roomboardSolid: extra } } });
    expect(readSolid(glb({ asset: { version: "2.0" } }))).toBeNull();
    expect(readSolid(wrap({ ...ok, v: 2 }))).toBeNull();
    expect(readSolid(wrap({ ...ok, kind: "torus" }))).toBeNull();
    expect(readSolid(wrap({ ...ok, size: [1, -1, 1] }))).toBeNull();
    expect(readSolid(wrap({ ...ok, size: [1, 1] }))).toBeNull();
    expect(readSolid(wrap({ ...ok, colored: "oui" }))).toBeNull();
    expect(readSolid(wrap(ok))).toEqual(ok);
    expect(readSolid(solidGlb(ok).subarray(0, 30))).toBeNull();
    expect(readSolid(new Uint8Array([1, 2, 3]))).toBeNull();
  });
  it("OH49 solidGlb : extras roomboardSolid, un maillage, COLOR_0 ; ni ce module ni l'écrivain n'importent three", () => {
    const s = defaultSolid("pyramid");
    const j = jsonOf(solidGlb(s));
    expect(j.asset?.extras?.roomboardSolid).toEqual(s);
    expect(j.meshes).toHaveLength(1);
    expect(j.meshes![0]!.primitives[0]!.attributes).toHaveProperty("COLOR_0");
    for (const f of ["./solids.ts", "./glb.ts"]) expect(readFileSync(new URL(f, import.meta.url), "utf8")).not.toMatch(/from "three/);
  });
  it("OH49 silhouette : cylindre deux génératrices (12 nombres), sphère un cercle, cube rien", () => {
    const cyl = solidSilhouette(defaultSolid("cylinder"), { yaw: 0, pitch: 0 });
    expect(cyl.length).toBe(12);
    const other = solidSilhouette(defaultSolid("cylinder"), { yaw: 0.9, pitch: 0.3 });
    expect(Array.from(other)).not.toEqual(Array.from(cyl));
    const sph = solidSilhouette(defaultSolid("sphere"), { yaw: 0.4, pitch: 0.3 });
    expect(sph.length).toBe(64 * 6);
    for (let i = 0; i < sph.length; i += 3) expect(Math.hypot(sph[i]!, sph[i + 1]!, sph[i + 2]!)).toBeCloseTo(0.6, 4);
    expect(solidSilhouette(defaultSolid("cube"), { yaw: 0, pitch: 0 }).length).toBe(0);
  });
  it("OH49 vignettes : sept sortes ont une ligne, le cube a des arêtes cachées, tout reste dans le carré 0..1", () => {
    for (const k of SOLID_KINDS) {
      const o = solidOutline(k);
      expect(o.lines.length).toBeGreaterThan(0);
      for (const n of [...o.lines, ...o.dashed].flat()) {
        expect(n).toBeGreaterThanOrEqual(0);
        expect(n).toBeLessThanOrEqual(1);
      }
    }
    expect(solidOutline("cube").dashed.length).toBeGreaterThan(0);
  });
});

describe("OH49 readSolidBlob : en-tête et bloc JSON seulement", () => {
  /** Blob dont chaque lecture (`arrayBuffer` d'une tranche ou du tout) est relevée par sa taille. */
  function watched(bytes: Uint8Array) {
    const reads: number[] = [];
    const watch = (b: Blob): Blob => {
      const slice = b.slice.bind(b);
      const read = b.arrayBuffer.bind(b);
      Object.assign(b, {
        slice: (start?: number, end?: number, type?: string) => watch(slice(start, end, type)),
        arrayBuffer: () => {
          reads.push(b.size);
          return read();
        },
      });
      return b;
    };
    return { blob: watch(new Blob([bytes as Uint8Array<ArrayBuffer>])), reads };
  }

  it("OH49 un solide : ses réglages, sans lire le fichier entier (20 octets puis le bloc JSON)", async () => {
    const bytes = solidGlb(defaultSolid("cone"));
    const json = glbJsonText(bytes) ?? "";
    const { blob, reads } = watched(bytes);
    expect((await readSolidBlob(blob))?.kind).toBe("cone");
    expect(reads.every((n) => n < bytes.length)).toBe(true);
    expect(reads.reduce((a, n) => a + n, 0)).toBeLessThanOrEqual(20 + new TextEncoder().encode(json).length + 3);
  });

  it("OH49 pas un GLB, GLB tronqué, GLB sans réglages : null", async () => {
    expect(await readSolidBlob(new Blob(["bonjour, pas un fichier glb du tout"]))).toBeNull();
    const bytes = solidGlb(defaultSolid("cube"));
    expect(await readSolidBlob(new Blob([bytes.subarray(0, 30) as Uint8Array<ArrayBuffer>]))).toBeNull();
    expect(await readSolidBlob(new Blob([glb({ asset: { version: "2.0" } }, new Uint8Array(0)) as Uint8Array<ArrayBuffer>]))).toBeNull();
  });
});
