import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { glbJsonText } from "../../platform/model3d-import";
import {
  canUnfold,
  countLine,
  clampPieceMove,
  defaultSolid,
  explodeReach,
  NET_UNIT_CM,
  pickPiece,
  readSolid,
  readSolidBlob,
  SOLID_KINDS,
  SOLID_LABELS,
  solidFrame,
  solidGlb,
  solidMesh,
  solidPieces,
  solidNet,
  solidOutline,
  solidSilhouette,
  UNFOLD_ONLY_NOTE,
  UNFOLD_STEP,
  viewScale,
  type Seg,
  type SolidKind,
  type SolidSpec,
} from "./solids";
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
  it("silhouette en vue éclatée : les pièces rondes écartées ou déplacées gardent un contour fin (bords vifs, pas chaque facette) ; à 0 sans pièce, inchangé", () => {
    const cam = { yaw: 0.4, pitch: 0.3 };
    for (const kind of ["cylinder", "cone", "sphere"] as const) {
      const s = defaultSolid(kind);
      const base = solidSilhouette(s, cam);
      expect(base.length, kind).toBeGreaterThan(0);
      expect(Array.from(solidSilhouette({ ...s, explode: 0 }, cam)), kind).toEqual(Array.from(base));
      for (const spread of [{ ...s, explode: 0.5 }, { ...s, explode: 0, pieces: [{ i: 0, move: [0.1, 0, 0] as [number, number, number], turn: [0, 0, 0, 1] as [number, number, number, number] }] }]) {
        const n = solidSilhouette(spread, cam).length / 6;
        // Cylindre et cône : leurs deux génératrices, ni plus ni moins ; sphère : le bord de chaque demi-sphère, borné.
        if (kind === "sphere") expect(n, kind).toBeGreaterThan(0);
        else expect(n, kind).toBe(2);
        expect(n, kind).toBeLessThanOrEqual(2 * 64);
        // Même vue, même contour (arêtes gardées d'un appel à l'autre, OJ7-R) ; autre vue, contour recalculé.
        expect(Array.from(solidSilhouette(spread, cam)), kind).toEqual(Array.from(solidSilhouette(spread, cam)));
        if (kind !== "sphere") {
          const other = solidSilhouette(spread, { yaw: 2.2, pitch: 0.1 });
          expect(other.length / 6, kind).toBe(2);
          // Le côté est recalculé à chaque vue : les génératrices d'une autre vue ne sont pas celles de la première.
          expect(Array.from(other), kind).not.toEqual(Array.from(solidSilhouette(spread, cam)));
        }
      }
    }
    expect(solidSilhouette({ ...defaultSolid("cube"), explode: 0.5 }, cam).length).toBe(0);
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

describe("OH49 M14 — patrons", () => {
  type P = readonly [number, number, number];
  type Q = readonly [number, number];
  const sha = (b: Uint8Array): string => createHash("sha256").update(b).digest("hex").slice(0, 16);
  const r = (n: number, d = 3): string => (Math.round(n * 10 ** d) / 10 ** d + 0).toFixed(d);
  const k3 = (p: P): string => p.map((n) => r(n, 4)).join(",");
  const k2 = (a: Q, b: Q): string => [a, b].map((p) => `${r(p[0])},${r(p[1])}`).sort().join("|");
  const kSeg = (g: Seg): string => k2([g[0], g[1]], [g[2], g[3]]);
  const pts = (a: Float32Array): P[] => Array.from({ length: a.length / 3 }, (_, i): P => [a[3 * i]!, a[3 * i + 1]!, a[3 * i + 2]!]);
  const segs = (a: Float32Array): [P, P][] =>
    Array.from({ length: a.length / 6 }, (_, i): [P, P] => [[a[6 * i]!, a[6 * i + 1]!, a[6 * i + 2]!], [a[6 * i + 3]!, a[6 * i + 4]!, a[6 * i + 5]!]]);
  const span = (ps: readonly (readonly number[])[], k: number): number => Math.max(...ps.map((p) => p[k]!)) - Math.min(...ps.map((p) => p[k]!));
  const normal = (f: readonly P[]): P => {
    const [a, b, c] = [f[0]!, f[1]!, f[2]!];
    const u: P = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v: P = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
    const n: P = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    const l = Math.hypot(...n);
    return [n[0] / l, n[1] / l, n[2] / l];
  };
  /** Contrat de `solidNet` (DA-1, H1-3) : la forme à 1 vue de face, en cm, tournée d'un quart si plus haute que large,
   *  origine en haut à gauche. Une seule source : `solidMesh`, jamais un dessin à part. */
  const netMap = (s: SolidSpec): ((p: P) => Q) => {
    const front = (p: P): Q => [p[0] * NET_UNIT_CM, -p[1] * NET_UNIT_CM];
    const all = pts(solidMesh({ ...s, unfold: 1 }).positions).map(front);
    const tall = span(all, 1) > span(all, 0);
    const turn = (q: Q): Q => (tall ? [q[1], -q[0]] : q);
    const x0 = Math.min(...all.map((q) => turn(q)[0])), y0 = Math.min(...all.map((q) => turn(q)[1]));
    return (p) => {
      const q = turn(front(p));
      return [q[0] - x0, q[1] - y0];
    };
  };
  const meshKeys = (s: SolidSpec): string[] => {
    const at = netMap(s);
    return segs(solidMesh({ ...s, unfold: 1 }).edges).map(([a, b]) => k2(at(a), at(b)));
  };
  const inside = (gs: readonly Seg[], w: number, h: number): void => {
    for (const g of gs)
      for (const [x, y] of [[g[0], g[1]], [g[2], g[3]]] as const) {
        expect(x).toBeGreaterThanOrEqual(-1e-6);
        expect(x).toBeLessThanOrEqual(w + 1e-6);
        expect(y).toBeGreaterThanOrEqual(-1e-6);
        expect(y).toBeLessThanOrEqual(h + 1e-6);
      }
  };

  it("OH49 M14 GLB replié : solidGlb(defaultSolid(\"cube\")) identique à M13", () => {
    // Empreintes relevées sur e22b918e (feat/oh49-espace, M13), solids.ts non modifié ; OT89 : refaites pour la teinte neuve, seule
    // différence (le cube en couleurs, qui ne la porte pas, garde la sienne).
    const got = [
      ...SOLID_KINDS.map((k) => solidGlb(defaultSolid(k))),
      solidGlb({ ...defaultSolid("cube"), colored: true, hidden: false }),
      solidGlb({ ...defaultSolid("cuboid"), unfold: 0 }),
    ].map(sha);
    expect(got).toEqual([
      "2b708803749e0591", // cube
      "46e84e9cc21103ad", // pavé
      "e9fd6b93d2a5d3b0", // prisme
      "78f494c4404936e9", // pyramide
      "e792795b8630c2fd", // cylindre
      "110ce0a81b8ae204", // cône
      "bce03620c78adc7f", // sphère
      "0f9879e15a0629cb", // cube en couleurs, arêtes cachées masquées
      "46e84e9cc21103ad", // pavé, unfold 0 : comme le pavé
    ]);
  });

  it("OH49 M14 lecture : unfold 0,5 relu ; absent, −1, 2, NaN, \"x\" lus comme 0 (absent du spec)", () => {
    const ok = defaultSolid("cube");
    const wrap = (extra: unknown) => glb({ asset: { version: "2.0", extras: { roomboardSolid: extra } } });
    expect(readSolid(wrap({ ...ok, unfold: 0.5 }))).toEqual({ ...ok, unfold: 0.5 });
    expect(readSolid(wrap({ ...ok, unfold: 1 }))).toEqual({ ...ok, unfold: 1 });
    expect(readSolid(solidGlb({ ...ok, unfold: 0.5 }))).toEqual({ ...ok, unfold: 0.5 });
    expect(jsonOf(solidGlb({ ...ok, unfold: 0.5 })).asset?.extras?.roomboardSolid).toEqual({ ...ok, unfold: 0.5 });
    for (const bad of [undefined, 0, -1, 2, NaN, "x", Infinity]) {
      const got = readSolid(wrap({ ...ok, unfold: bad }));
      expect(got).toEqual(ok);
      expect(got).not.toHaveProperty("unfold");
    }
    expect(Object.keys(jsonOf(solidGlb({ ...ok, unfold: 0 })).asset?.extras?.roomboardSolid ?? {})).toEqual(["v", "kind", "size", "colored", "hidden"]);
  });

  it("OH49 M14 canUnfold : vrai pour cube et pavé seulement", () => {
    expect(SOLID_KINDS.filter((k) => canUnfold(k))).toEqual(["cube", "cuboid"]);
    expect(UNFOLD_ONLY_NOTE).toBe("Seuls le cube et le pavé se déplient.");
    expect(UNFOLD_STEP).toBe(0.25);
    expect(NET_UNIT_CM).toBe(4);
  });

  it("OH49 M14 forme à 1 : six faces dans le plan z = −côté/2, boîte 3 × 4 côtés (croix)", () => {
    for (const [kind, w, h] of [["cube", 3, 4], ["cuboid", 1.6 + 2 * 0.8, 2 * (1 + 0.8)]] as const) {
      const s = defaultSolid(kind);
      const m = solidMesh({ ...s, unfold: 1 });
      const p = pts(m.positions);
      expect(p).toHaveLength(24);
      expect(m.indices).toHaveLength(36);
      expect(m.edges.length / 6).toBe(24);
      for (const q of [...p, ...segs(m.edges).flat()]) expect(q[2]).toBeCloseTo(-s.size[2] / 2, 5);
      expect(span(p, 0)).toBeCloseTo(w, 5);
      expect(span(p, 1)).toBeCloseTo(h, 5);
    }
  });

  it("OH49 M14 forme à 0,5 : face arrière fixe, faces voisines tournées de 45°, arêtes face par face", () => {
    const m = solidMesh({ ...defaultSolid("cube"), colored: true, unfold: 0.5 });
    const p = pts(m.positions);
    expect(p).toHaveLength(24);
    const faces = [0, 1, 2, 3, 4, 5].map((f) => p.slice(4 * f, 4 * f + 4));
    // Arrière fixe : seule face restée dans z = −0,5, aux quatre coins du solide replié.
    const back = faces.filter((f) => f.every((q) => Math.abs(q[2] + 0.5) < 1e-6));
    expect(back).toHaveLength(1);
    expect(new Set(back[0]!.map(k3))).toEqual(new Set(([[-1, -1], [1, -1], [1, 1], [-1, 1]] as const).map(([a, b]): string => k3([a / 2, b / 2, -0.5]))));
    // Haut, bas, gauche, droite : 45° ; avant (pendu au haut) : 90° ; arrière : 0°.
    const tilt = faces.map((f) => r(Math.abs(normal(f)[2]), 4)).sort();
    expect(tilt).toEqual(["0.0000", ...Array<string>(4).fill(r(Math.SQRT1_2, 4)), "1.0000"]);
    // Chaque face porte ses quatre sommets (une couleur) et ses quatre arêtes : 24 traits, pas d'arête partagée.
    for (const f of [0, 1, 2, 3, 4, 5]) expect(distinct(m.faceColors.subarray(12 * f, 12 * f + 12), 3)).toBe(1);
    const e = segs(m.edges);
    expect(e).toHaveLength(24);
    e.forEach(([a, b], i) => {
      const own = new Set(faces[Math.floor(i / 4)]!.map(k3));
      expect(own.has(k3(a)) && own.has(k3(b))).toBe(true);
    });
    // Les 5 charnières sont tracées deux fois au même endroit (une par face) ; les 14 bords libres une fois.
    const n = new Map<string, number>();
    for (const [a, b] of e) {
      const k = [k3(a), k3(b)].sort().join("|");
      n.set(k, (n.get(k) ?? 0) + 1);
    }
    expect([...n.values()].filter((c) => c === 2)).toHaveLength(5);
    expect([...n.values()].filter((c) => c === 1)).toHaveLength(14);
    expect(new Set(p.map(k3)).size).toBe(14);
  });

  it("OH49 M14 forme à 0 : solidMesh identique à celui sans unfold", () => {
    for (const kind of SOLID_KINDS)
      for (const colored of [false, true]) {
        const s: SolidSpec = { ...defaultSolid(kind), colored };
        expect(solidMesh({ ...s, unfold: 0 })).toEqual(solidMesh(s));
      }
    for (const kind of SOLID_KINDS.filter((k) => !canUnfold(k))) expect(solidMesh({ ...defaultSolid(kind), unfold: 1 })).toEqual(solidMesh(defaultSolid(kind)));
    expect(solidMesh({ ...defaultSolid("cube"), unfold: 0 }).edges.length / 6).toBe(12);
  });

  it("OH49 M14 patron du cube : 16 × 12 cm, 14 coupes, 5 plis, légende « Patron du cube · arête 4 cm »", () => {
    const s = defaultSolid("cube");
    const net = solidNet(s, false)!;
    expect(net.label).toBe("Patron du cube · arête 4 cm");
    expect(net.w).toBeCloseTo(16, 6);
    expect(net.h).toBeCloseTo(12, 6);
    expect(net.cut).toHaveLength(14);
    expect(net.fold).toHaveLength(5);
    expect(net.tabs).toHaveLength(0);
    inside([...net.cut, ...net.fold], 16, 12);
    for (const g of [...net.cut, ...net.fold]) expect(Math.hypot(g[2] - g[0], g[3] - g[1])).toBeCloseTo(4, 6);
    // Une source (DA-1) : les traits sont ceux de la forme dépliée à 1 ; les plis, ceux qu'elle trace deux fois.
    const keys = meshKeys(s);
    expect(new Set([...net.cut, ...net.fold].map(kSeg))).toEqual(new Set(keys));
    expect(new Set(net.fold.map(kSeg))).toEqual(new Set(keys.filter((k, i) => keys.indexOf(k) !== i)));
  });

  it("OH49 M14 languettes du cube : 7 languettes de 0,8 cm à 45°, chaque pied devenu pli, tout dans 29,7 × 16,7 cm", () => {
    const s = defaultSolid("cube");
    const bare = solidNet(s, false)!, net = solidNet(s, true)!;
    expect(net.label).toBe(bare.label);
    expect(net.tabs).toHaveLength(7 * 3); // côté, bout, côté
    expect(net.cut).toHaveLength(14 - 7);
    expect(net.fold).toHaveLength(5 + 7);
    const all = [...net.cut, ...net.fold, ...net.tabs];
    inside(all, net.w, net.h);
    expect(Math.min(...all.flatMap((g) => [g[0], g[2]]))).toBeCloseTo(0, 6);
    expect(Math.min(...all.flatMap((g) => [g[1], g[3]]))).toBeCloseTo(0, 6);
    expect(Math.max(...all.flatMap((g) => [g[0], g[2]]))).toBeCloseTo(net.w, 6);
    expect(Math.max(...all.flatMap((g) => [g[1], g[3]]))).toBeCloseTo(net.h, 6);
    expect(net.w).toBeLessThanOrEqual(29.7);
    expect(net.h).toBeLessThanOrEqual(16.7);
    // Le patron nu se retrouve, décalé de la marge des languettes.
    const faceSegs = [...net.cut, ...net.fold];
    const dx = Math.min(...faceSegs.flatMap((g) => [g[0], g[2]])), dy = Math.min(...faceSegs.flatMap((g) => [g[1], g[3]]));
    const home = (g: Seg): Seg => [g[0] - dx, g[1] - dy, g[2] - dx, g[3] - dy];
    expect(new Set(faceSegs.map((g) => kSeg(home(g))))).toEqual(new Set([...bare.cut, ...bare.fold].map(kSeg)));
    // Arête du solide replié de chaque trait (même ordre des traits à 1 et presque replié).
    const at = netMap(s);
    const near0 = segs(solidMesh({ ...s, unfold: 1e-9 }).edges);
    const foldedOf = new Map(segs(solidMesh({ ...s, unfold: 1 }).edges).map(([a, b], i) => [k2(at(a), at(b)), [k3(near0[i]![0]), k3(near0[i]![1])].sort().join("|")]));
    const cell = (x: number, y: number): string => `${Math.floor(x / NET_UNIT_CM)},${Math.floor(y / NET_UNIT_CM)}`;
    const flat = pts(solidMesh({ ...s, unfold: 1 }).positions);
    const faceCells = new Set([0, 1, 2, 3, 4, 5].map((f) => {
      const c = at([0, 1, 2].map((k) => flat.slice(4 * f, 4 * f + 4).reduce((t, q) => t + q[k]!, 0) / 4) as unknown as P);
      return cell(c[0], c[1]);
    }));
    expect(faceCells.size).toBe(6);
    const bareCut = new Set(bare.cut.map(kSeg)), folds = new Set(net.fold.map((g) => kSeg(home(g))));
    const feet: string[] = [];
    for (let i = 0; i < 7; i++) {
      const [a, top, b] = [net.tabs[3 * i]!, net.tabs[3 * i + 1]!, net.tabs[3 * i + 2]!].map(home) as [Seg, Seg, Seg];
      // A → A' → B' → B
      expect([a[2], a[3]].map((n) => r(n))).toEqual([top[0], top[1]].map((n) => r(n)));
      expect([top[2], top[3]].map((n) => r(n))).toEqual([b[0], b[1]].map((n) => r(n)));
      const foot: Seg = [a[0], a[1], b[2], b[3]];
      const len = Math.hypot(foot[2] - foot[0], foot[3] - foot[1]);
      const ux = (foot[2] - foot[0]) / len, uy = (foot[3] - foot[1]) / len, sx = a[2] - a[0], sy = a[3] - a[1];
      expect(Math.abs(sx * uy - sy * ux)).toBeCloseTo(0.8, 6); // 0,8 cm de haut
      expect(sx * ux + sy * uy).toBeCloseTo(0.8, 6); // côté à 45°
      expect(Math.hypot(top[2] - top[0], top[3] - top[1])).toBeCloseTo(len - 1.6, 6);
      expect(bareCut.has(kSeg(foot))).toBe(true); // pied : bord de coupe du patron nu…
      expect(folds.has(kSeg(foot))).toBe(true); // … devenu pli
      expect(faceCells.has(cell((top[0] + top[2]) / 2, (top[1] + top[3]) / 2))).toBe(false); // vers l'extérieur
      feet.push(foldedOf.get(kSeg(foot))!);
    }
    // Une languette par paire : sept arêtes du solide replié, et l'autre place de chacune reste une coupe.
    expect(new Set(feet).size).toBe(7);
    expect(new Set(net.cut.map((g) => foldedOf.get(kSeg(home(g)))))).toEqual(new Set(feet));
  });

  it("OH49 M14 patron du pavé : 14,4 × 12,8 cm, légende « Patron du pavé · 6,4 cm × 4 cm × 3,2 cm », grand côté horizontal", () => {
    const s = defaultSolid("cuboid");
    const net = solidNet(s, false)!;
    expect(net.label).toBe("Patron du pavé · 6,4 cm × 4 cm × 3,2 cm");
    expect(net.w).toBeCloseTo(14.4, 6);
    expect(net.h).toBeCloseTo(12.8, 6);
    expect(net.cut).toHaveLength(14);
    expect(net.fold).toHaveLength(5);
    inside([...net.cut, ...net.fold], net.w, net.h);
    const keys = meshKeys(s);
    expect(new Set([...net.cut, ...net.fold].map(kSeg))).toEqual(new Set(keys));
    const t = solidNet(s, true)!;
    expect(t.tabs).toHaveLength(21);
    expect(t.w).toBeGreaterThan(t.h);
    expect(t.w).toBeLessThanOrEqual(29.7);
    expect(t.h).toBeLessThanOrEqual(16.7);
    inside([...t.cut, ...t.fold, ...t.tabs], t.w, t.h);
  });

  it("OH49 M14 solidNet hors cube et pavé : null", () => {
    const others = SOLID_KINDS.filter((k) => !canUnfold(k));
    expect(others).toHaveLength(5);
    for (const k of others) {
      expect(solidNet(defaultSolid(k), true)).toBeNull();
      expect(solidNet(defaultSolid(k), false)).toBeNull();
    }
  });
});

describe("OH-vue-éclatée — pièces, écartement, prise", () => {
  const PIECES: Record<SolidKind, string[]> = {
    cube: ["Droite", "Gauche", "Dessus", "Dessous", "Avant", "Arrière"],
    cuboid: ["Droite", "Gauche", "Dessus", "Dessous", "Avant", "Arrière"],
    prism: ["Base 1", "Base 2", "Face 1", "Face 2", "Face 3"],
    pyramid: ["Base", "Face 1", "Face 2", "Face 3", "Face 4"],
    cylinder: ["Disque du dessus", "Disque du dessous", "Surface qui s'enroule"],
    cone: ["Disque", "Surface qui s'enroule"],
    sphere: ["Moitié du dessus", "Moitié du dessous"],
  };
  const closed = (k: SolidKind): SolidSpec => defaultSolid(k);
  const norm = (v: readonly number[]): number => Math.hypot(...v);

  it("découpe : nombre et noms des pièces des sept solides", () => {
    for (const kind of SOLID_KINDS) expect(solidPieces(closed(kind)).map((p) => p.name), kind).toEqual(PIECES[kind]);
  });

  it("explode absent ou 0 sans pièces : maillage et GLB identiques, octet pour octet, sur les sept solides", () => {
    for (const kind of SOLID_KINDS) {
      const s = { ...closed(kind), colored: true };
      const a = solidMesh(s);
      for (const b of [solidMesh({ ...s, explode: 0 })]) {
        expect(Buffer.from(b.positions.buffer).equals(Buffer.from(a.positions.buffer)), kind).toBe(true);
        expect(Buffer.from(b.indices.buffer).equals(Buffer.from(a.indices.buffer)), kind).toBe(true);
        expect(Buffer.from(b.edges.buffer).equals(Buffer.from(a.edges.buffer)), kind).toBe(true);
        expect(Buffer.from(b.faceColors.buffer).equals(Buffer.from(a.faceColors.buffer)), kind).toBe(true);
      }
      // le GLB : même fichier octet pour octet (seul l'en-tête de réglages porte `explode`, le maillage binaire est le même)
      const glbA = solidGlb(s), glbB = solidGlb({ ...s, explode: 0 });
      const binOf = (g: Uint8Array): Buffer => {
        const dv = new DataView(g.buffer, g.byteOffset, g.byteLength);
        const jsonLen = dv.getUint32(12, true);
        return Buffer.from(g.subarray(20 + jsonLen + 8));
      };
      expect(binOf(glbB).equals(binOf(glbA)), kind).toBe(true);
    }
  });

  it("explode 0,5 : chaque pièce s'écarte le long de sa normale ; le flanc du cylindre reste au centre", () => {
    for (const kind of SOLID_KINDS) {
      const s = { ...closed(kind), explode: 0.5 };
      const reach = explodeReach(s);
      expect(reach).toBeCloseTo(0.6 * 0.5 * norm(s.size), 6);
      for (const p of solidPieces(s)) {
        if (kind === "cylinder" && p.name === "Surface qui s'enroule") {
          expect(norm(p.offset)).toBe(0);
          continue;
        }
        expect(norm(p.normal), `${kind} ${p.name}`).toBeCloseTo(1, 6);
        expect(norm(p.offset), `${kind} ${p.name}`).toBeCloseTo(0.5 * reach, 5);
        for (let k = 0; k < 3; k++) expect(p.offset[k]).toBeCloseTo(p.normal[k]! * 0.5 * reach, 6);
      }
    }
    const cone = solidPieces({ ...closed("cone"), explode: 1 });
    expect(cone.find((p) => p.name === "Disque")!.offset[1]).toBeLessThan(0);
    expect(cone.find((p) => p.name === "Surface qui s'enroule")!.offset[1]).toBeGreaterThan(0);
    const cyl = solidPieces({ ...closed("cylinder"), explode: 1 });
    expect(cyl[0]!.offset[1]).toBeGreaterThan(0);
    expect(cyl[1]!.offset[1]).toBeLessThan(0);
    const ball = solidPieces({ ...closed("sphere"), explode: 1 });
    expect(ball[0]!.offset[1]).toBeGreaterThan(0);
    expect(ball[1]!.offset[1]).toBeLessThan(0);
  });

  it("solidMesh éclaté : somme des pièces, sommets propres, arêtes de chaque pièce", () => {
    for (const kind of SOLID_KINDS) {
      const s = { ...closed(kind), explode: 0.7 };
      const ps = solidPieces(s);
      const m = solidMesh(s);
      expect(m.positions.length, kind).toBe(ps.reduce((n, p) => n + p.mesh.positions.length, 0));
      expect(m.indices.length, kind).toBe(ps.reduce((n, p) => n + p.mesh.indices.length, 0));
      expect(m.edges.length, kind).toBe(ps.reduce((n, p) => n + p.mesh.edges.length, 0));
      expect(Math.max(...m.indices), kind).toBeLessThan(m.positions.length / 3);
    }
    expect(solidMesh({ ...closed("cube"), explode: 0.5 }).edges.length / 6).toBe(24);
  });

  it("cube éclaté à 1 : la pièce « Avant » est écartée vers +z, tournée et déplacée par `pieces`", () => {
    const s: SolidSpec = { ...closed("cube"), explode: 1 };
    const front = solidPieces(s).find((p) => p.name === "Avant")!;
    expect(front.normal[2]).toBeCloseTo(1, 6);
    expect(front.centre[2]).toBeCloseTo(0.5, 6);
    const zs = Array.from(front.mesh.positions).filter((_, i) => i % 3 === 2);
    for (const z of zs) expect(z).toBeCloseTo(0.5 + front.offset[2], 5);
    const i = PIECES.cube.indexOf("Avant");
    const half = Math.SQRT1_2;
    const moved = solidPieces({ ...s, pieces: [{ i, move: [1, 0, 0], turn: [0, 0, half, half] }] })[i]!;
    expect(moved.move).toEqual([1, 0, 0]);
    expect(moved.turn).toEqual([0, 0, half, half]);
    // quart de tour autour de z : la face reste dans son plan z, déplacée de 1 en x
    const xs = Array.from(moved.mesh.positions).filter((_, k) => k % 3 === 0);
    expect(Math.min(...xs)).toBeCloseTo(0.5, 5);
    expect(Math.max(...xs)).toBeCloseTo(1.5, 5);
    for (const z of Array.from(moved.mesh.positions).filter((_, k) => k % 3 === 2)) expect(z).toBeCloseTo(0.5 + front.offset[2], 5);
  });

  it("cadre : fermé = sphère englobante ; éclaté = rayon × (1 + 0,6 × explode), indépendant de `pieces`", () => {
    for (const kind of SOLID_KINDS) {
      const s = closed(kind);
      const r = 0.5 * norm(s.size);
      expect(solidFrame(s).radius).toBeCloseTo(r, 9);
      expect(solidFrame({ ...s, explode: 0 }).radius).toBeCloseTo(r, 9);
      expect(solidFrame({ ...s, explode: 1 }).radius).toBeCloseTo(r * 1.6, 9);
      expect(solidFrame({ ...s, explode: 1, pieces: [{ i: 0, move: [2, 0, 0], turn: [0, 0, 0, 1] }] }).radius).toBeCloseTo(r * 1.6, 9);
      expect(solidFrame(s).centre).toEqual([0, 0, 0]);
    }
  });

  it("borne de move : le centre de la pièce reste dans le rayon du cadre", () => {
    const s: SolidSpec = { ...closed("cube"), explode: 0.5 };
    const i = PIECES.cube.indexOf("Avant");
    const r = solidFrame(s).radius;
    const m = clampPieceMove(s, i, [9, 9, 9]);
    const c = solidPieces(s)[i]!;
    expect(norm([c.centre[0] + c.offset[0] + m[0], c.centre[1] + c.offset[1] + m[1], c.centre[2] + c.offset[2] + m[2]])).toBeLessThanOrEqual(r + 1e-9);
    expect(clampPieceMove(s, i, [0.01, 0, 0])).toEqual([0.01, 0, 0]);
    expect(clampPieceMove(s, i, [NaN, 0, 0])).toEqual([0, 0, 0]);
  });

  describe("GLB et lecture tolérante", () => {
    const base = closed("cube");
    const wrap = (extra: Record<string, unknown>): Uint8Array => {
      const g = glb(
        { asset: { version: "2.0", extras: { roomboardSolid: { v: 1, kind: "cube", size: [1, 1, 1], colored: false, hidden: true, ...extra } } }, scenes: [] },
        new Uint8Array(0),
      );
      return g;
    };
    const piece = { i: 4, move: [0.5, 0, 0], turn: [0, 0, 0, 1] };
    it("un fichier ancien se relit à l'identique, sans champ neuf", () => {
      expect(readSolid(solidGlb(base))).toEqual(base);
      expect(Object.keys(jsonOf(solidGlb(base)).asset?.extras?.roomboardSolid ?? {})).toEqual(["v", "kind", "size", "colored", "hidden"]);
    });
    it("explode 0 est écrit et relu (vue éclatée allumée à 0)", () => {
      const s = { ...base, explode: 0 };
      expect(readSolid(solidGlb(s))).toEqual(s);
    });
    it("explode et pieces font l'aller-retour", () => {
      const s: SolidSpec = { ...base, explode: 0.4, pieces: [{ i: 4, move: [0.5, 0, 0], turn: [0, 0, Math.SQRT1_2, Math.SQRT1_2] }] };
      expect(readSolid(solidGlb(s))).toEqual(s);
    });
    it("explode hors bornes ou mal formé : ignoré, avec ses pièces", () => {
      for (const bad of [-0.1, 1.5, NaN, "x", null]) {
        const got = readSolid(wrap({ explode: bad, pieces: [piece] }));
        expect(got).toEqual(base);
      }
    });
    it("pièces sans écartement : ignorées", () => {
      expect(readSolid(wrap({ pieces: [piece] }))).toEqual(base);
    });
    it("pièces mal formées : champ ignoré, écartement gardé", () => {
      const keep = { ...base, explode: 0.5 };
      const bads: unknown[] = [
        [{ ...piece, i: 6 }], [{ ...piece, i: 1.5 }], [{ ...piece, i: -1 }], [{ ...piece, move: [11, 0, 0] }], [{ ...piece, move: [0, 0] }],
        [{ ...piece, turn: [0, 0, 0, 0] }], [{ ...piece, turn: [0, 0, 0] }], [{ ...piece, move: [NaN, 0, 0] }], "x", [piece, piece],
        Array.from({ length: 65 }, () => piece),
      ];
      for (const bad of bads) expect(readSolid(wrap({ explode: 0.5, pieces: bad })), JSON.stringify(bad).slice(0, 40)).toEqual(keep);
    });
    it("quaternion renormalisé à la lecture", () => {
      const got = readSolid(wrap({ explode: 0.5, pieces: [{ ...piece, turn: [0, 0, 2, 0] }] }));
      expect(got?.pieces?.[0]?.turn).toEqual([0, 0, 1, 0]);
    });
    it("exclusivité : unfold et explode ensemble, on garde unfold", () => {
      expect(readSolid(wrap({ unfold: 0.5, explode: 0.5, pieces: [piece] }))).toEqual({ ...base, unfold: 0.5 });
      const w = readSolid(solidGlb({ ...base, unfold: 0.5, explode: 0.5 }));
      expect(w).toEqual({ ...base, unfold: 0.5 });
    });
  });

  describe("pickPiece", () => {
    const cam = { yaw: 0, pitch: 0 };
    it("cube éclaté vu de face, point au centre : « Avant »", () => {
      const s: SolidSpec = { ...closed("cube"), explode: 1 };
      const got = pickPiece(s, cam, 1, 20, { x: 0.5, y: 0.5 });
      expect(solidPieces(s)[got!]!.name).toBe("Avant");
    });
    it("hors de toute pièce : null ; dessus visible depuis le haut", () => {
      const s: SolidSpec = { ...closed("cube"), explode: 1 };
      expect(pickPiece(s, cam, 1, 20, { x: 0.01, y: 0.01 })).toBeNull();
      const top = pickPiece(s, { yaw: 0, pitch: 1.2 }, 1, 20, { x: 0.5, y: 0.5 });
      expect(solidPieces(s)[top!]!.name).toBe("Dessus");
    });
    it("une pièce déplacée se prend à sa nouvelle place", () => {
      const i = PIECES.cube.indexOf("Avant");
      const s: SolidSpec = { ...closed("cube"), explode: 1, pieces: [{ i, move: [0, 0, 0], turn: [0, 0, 0, 1] }] };
      const away: SolidSpec = { ...s, pieces: [{ i, move: [0.9, 0, 0], turn: [0, 0, 0, 1] }] };
      expect(pickPiece(away, cam, 1, 20, { x: 0.5, y: 0.5 })).not.toBe(i);
      // à sa nouvelle place : le point au-dessus du centre déplacé prend la pièce (déplacement en unités du solide, plan de l'écran)
      const shift = 0.5 + 0.9 / viewScale(away, 1);
      expect(pickPiece(away, cam, 1, 20, { x: shift, y: 0.5 })).toBe(i);
      expect(pickPiece(s, cam, 1, 20, { x: shift, y: 0.5 })).not.toBe(i);
    });
    it("sphère éclatée vue de face : une des deux moitiés au centre", () => {
      const s: SolidSpec = { ...closed("sphere"), explode: 0.3 };
      expect(pickPiece(s, cam, 1, 20, { x: 0.5, y: 0.4 })).not.toBeNull();
    });
  });
});
