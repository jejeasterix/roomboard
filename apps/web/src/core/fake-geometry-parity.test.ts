// OH74 : parité de géométrie entre le faux cœur (`fake-core.ts`) et le vrai module Wasm (`geometry.rs`, OG40).
// Le faux cœur garde ses copies de `bind_box` (`bindBoxOf`), `world_outline` (`worldPolygon`), `edge_hit`, `bounds` et
// `snap_box` ; ce test joue la même scène sur les deux cœurs et compare chaque requête qui les lit. Le vrai cœur fait foi.
// Sous `verifier.sh` (ROOMBOARD_WASM_REQUIRED=1), un `.wasm` absent fait échouer ce test au lieu de le sauter.
import { describe, expect, it } from "vitest";
import type { AssetRef, Bounds, Command, CoreDocument, CoreFactory, Matrix, ShapeKind } from "./api";
import { rotationMatrix } from "./arrange";
import { fakeCore } from "./fake-core";
import { IDENTITY_MATRIX } from "./shapes";
import { createWasmCore } from "./wasm-core";

interface NodeFs { existsSync(p: URL): boolean; readFileSync(p: URL): Uint8Array }
const fs = (await import(/* @vite-ignore */ `node:${"fs"}`)) as NodeFs;
const env = (globalThis as { process?: { env: Record<string, string | undefined> } }).process?.env ?? {};
const wasmFile = new URL("../wasm/roomboard_wasm_bg.wasm", import.meta.url);
const present = fs.existsSync(wasmFile);

type WasmJs = typeof import("../wasm/roomboard_wasm");
async function loadWasm(): Promise<CoreFactory> {
  const href = new URL("../wasm/roomboard_wasm.js", import.meta.url).href;
  const mod = (await import(/* @vite-ignore */ href)) as WasmJs;
  mod.initSync({ module: fs.readFileSync(wasmFile) });
  return createWasmCore(mod);
}
const real: CoreFactory | null = present ? await loadWasm() : null;

it("le module wasm est présent quand il est exigé", () => {
  if (env["ROOMBOARD_WASM_REQUIRED"] === "1") expect(present).toBe(true);
});

const style = { color: "#1e40af", width: 6 };
const png: AssetRef = { id: "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad", name: "photo.png", mime: "image/png", size: 3 };
const turn = (deg: number, cx: number, cy: number): Matrix => rotationMatrix(cx, cy, deg);
const shear: Matrix = [1, 0, 0.4, 1, 0, 0];
const square = (x: number, y: number, n: number): number[] => [x, y, x + n, y, x + n, y + n, x, y + n];

/** Une scène qui touche chaque branche des copies : formes tournées et cisaillées (contour boîte, ellipse, losange,
 *  ligne, flèche, ligne fermée), texte, groupe, tableau, image, média, 3D, cases coloriées (OG73) et forme remplie.
 *  Seule la branche `unknown` manque : elle ne s'atteint que par `load` d'un fichier. */
interface Scene { readonly doc: CoreDocument; readonly page: string; readonly ids: readonly string[]; readonly group: readonly string[] }
function scene(f: CoreFactory): Scene {
  const doc = f.blank("infinite");
  const page = doc.pageIds()[0];
  if (page === undefined) throw new Error("aucune page");
  const ids: string[] = [];
  const add = (c: Command): string => {
    const id = doc.apply(c).ids[0];
    if (id === undefined) throw new Error(`aucun id pour ${c.type}`);
    ids.push(id);
    return id;
  };
  const shape = (shape: ShapeKind, x0: number, y0: number, x1: number, y1: number, extra: Partial<Command & { type: "AddShape" }> = {}): string =>
    add({ type: "AddShape", page, shape, x0, y0, x1, y1, style, fill: null, ...extra });
  const rect = shape("rect", 100, 100, 260, 200);
  doc.apply({ type: "Transform", ids: [rect], matrix: turn(30, 180, 150) });
  const ell = shape("ellipse", 400, 100, 520, 260);
  doc.apply({ type: "Transform", ids: [ell], matrix: turn(-50, 460, 180) });
  const dia = shape("diamond", 650, 120, 790, 220);
  doc.apply({ type: "Transform", ids: [dia], matrix: shear });
  shape("line", 100, 400, 300, 470, { points: [180, 360, 240, 500] });
  const arrow = shape("arrow", 400, 400, 560, 520);
  doc.apply({ type: "Transform", ids: [arrow], matrix: turn(15, 480, 460) });
  const closed = shape("rect", 650, 380, 780, 480);
  doc.apply({ type: "ShapeToPolygon", id: closed });
  doc.apply({ type: "Transform", ids: [closed], matrix: turn(70, 715, 430) });
  shape("rect", 100, 650, 220, 760, { fill: "#fef08a" });
  const text = add({ type: "SetText", page, id: null, x: 650, y: 650, content: "Bonjour", color: "#000000", size: 24, boxWidth: 140, boxHeight: 60 });
  doc.apply({ type: "Transform", ids: [text], matrix: turn(20, 720, 680) });
  const gA = shape("rect", 100, 900, 180, 960);
  const gB = add({ type: "SetText", page, id: null, x: 200, y: 900, content: "Groupe", color: "#000000", size: 20, boxWidth: 90, boxHeight: 40 });
  doc.apply({ type: "Group", ids: [gA, gB] });
  doc.apply({ type: "Transform", ids: [gA, gB], matrix: turn(-35, 190, 930) });
  const table = add({ type: "AddTable", page, x: 400, y: 880, cols: 3, rows: 2, colWidth: 50, rowHeight: 30, color: "#000000", size: 16 });
  doc.apply({ type: "Transform", ids: [table], matrix: turn(10, 475, 910) });
  add({ type: "AddImage", page, asset: png, w: 120, h: 80, matrix: [0.9063, -0.4226, 0.4226, 0.9063, 650, 900] });
  add({ type: "AddMedia", page, asset: png, linked: null, mediaType: "video", w: 160, h: 90, duration: 3, poster: null, matrix: [0.9, 0.2, -0.2, 0.9, 900, 120] });
  add({ type: "AddModel3d", page, asset: { id: "ef".repeat(32), name: "a.glb", mime: "model/gltf-binary", size: 3 }, format: "glb", files: [], w: 150, h: 70, yaw: 0, pitch: 0, snapshot: null, matrix: [0.8, -0.3, 0.3, 0.8, 880, 640] });
  // Cases sur 80 × 120 : une largeur et une hauteur inversées se voient.
  add({ type: "Fill", page, target: { kind: "cells", id: null, rings: [square(900, 400, 40), square(940, 400, 40), square(900, 440, 40), square(900, 480, 40)] }, color: "#dc2626" });
  return { doc, page, ids, group: [gA, gB] };
}

/** Trait : le vrai cœur prend son contour dessiné (épaisseur variable, `ink::outline`), le faux une bande d'épaisseur
 *  fixe (`strokeHalfWidth`) ; écart assumé, tenu par `strokeBoxes` plutôt que par l'égalité. */
const strokePoints = (): Float32Array => {
  const out: number[] = [];
  for (let i = 0; i <= 20; i++) out.push(400 + i * 8, 700 + 30 * Math.sin(i / 3), 0.5);
  return new Float32Array(out);
};
const strokeBox = (f: CoreFactory, m: Matrix): Bounds | null => {
  const doc = f.blank("infinite");
  const page = doc.pageIds()[0] ?? "";
  const id = doc.apply({ type: "CommitStroke", page, points: strokePoints(), style }).ids[0] ?? "";
  doc.apply({ type: "Transform", ids: [id], matrix: m });
  return doc.bounds([id]);
};

const near = (a: Bounds | null, b: Bounds | null): void => {
  if (a === null || b === null) return void expect(a).toEqual(b);
  for (const k of ["x0", "y0", "x1", "y1"] as const) expect(a[k]).toBeCloseTo(b[k], 3);
};
/** Points d'essai : une grille décalée (aucun point sur un bord droit exact), sur toute la scène ou autour d'une boîte
 *  (élargie de 12) ; le pas reste petit près des éléments et la grille entière garde le test loin du délai de vitest. */
const grid = (x0: number, y0: number, x1: number, y1: number, step: number): [number, number][] => {
  const out: [number, number][] = [];
  for (let x = x0 + 0.37; x < x1; x += step) for (let y = y0 + 0.73; y < y1; y += step * 1.03) out.push([x, y]);
  return out;
};
const scenePoints = grid(80, 70, 1100, 1050, 15.1);
const around = (b: Bounds | null): [number, number][] => (b === null ? [] : grid(b.x0 - 12, b.y0 - 12, b.x1 + 12, b.y1 + 12, 7.1));
/** Écarts relevés par `check` (« faux=… vrai=… »), au plus dix montrés ; la liste vide est la parité. */
const sameOn = (points: readonly [number, number][], check: (x: number, y: number) => string | null): void => {
  const diff: string[] = [];
  for (const [x, y] of points) {
    const d = check(x, y);
    if (d !== null) diff.push(`(${x.toFixed(1)}, ${y.toFixed(1)}) ${d}`);
  }
  expect(diff.slice(0, 10)).toEqual([]);
};

// Sans module, le bloc n'est pas déclaré du tout : `describe.skipIf` exécuterait quand même son corps, donc `scene(null)`.
if (real === null) it.skip("parité de géométrie sautée : module wasm absent (src/wasm/roomboard_wasm_bg.wasm, construit par scripts/verifier.sh)", () => {});
else describe("parité de géométrie : faux cœur et vrai module", () => {
  const fake = scene(fakeCore);
  const wasm = scene(real);
  const index = (s: Scene, id: string | null): number | null => (id === null ? null : s.ids.indexOf(id));

  it("même scène, même nombre d'éléments", () => {
    expect(fake.ids.length).toBe(wasm.ids.length);
    expect(fake.doc.elementIds(fake.page).length).toBe(wasm.doc.elementIds(wasm.page).length);
  });

  it("bounds : chaque élément, le groupe et la scène entière (worldPolygon)", () => {
    fake.ids.forEach((id, i) => near(fake.doc.bounds([id]), wasm.doc.bounds([wasm.ids[i]!])));
    near(fake.doc.bounds(fake.group), wasm.doc.bounds(wasm.group));
    near(fake.doc.bounds(fake.ids), wasm.doc.bounds(wasm.ids));
  });

  it("snapBox : chaque élément, le groupe et la scène entière", () => {
    fake.ids.forEach((id, i) => near(fake.doc.snapBox([id]), wasm.doc.snapBox([wasm.ids[i]!])));
    near(fake.doc.snapBox(fake.group), wasm.doc.snapBox(wasm.group));
    near(fake.doc.snapBox(fake.ids), wasm.doc.snapBox(wasm.ids));
  });

  it("edgeHit : chaque élément sur la grille, deux tolérances", () => {
    for (const tol of [0, 4]) {
      fake.ids.forEach((id, i) => {
        const other = wasm.ids[i] ?? "";
        sameOn(around(wasm.doc.bounds([other])), (x, y) => {
          const a = fake.doc.edgeHit(id, x, y, tol);
          return a === wasm.doc.edgeHit(other, x, y, tol) ? null : `élément ${i} tol ${tol} faux=${a}`;
        });
      });
    }
  });

  it("hitTest et hitTestSolid sur la grille (worldPolygon, cases coloriées en dernier)", () => {
    sameOn(scenePoints, (x, y) => {
      const a = [index(fake, fake.doc.hitTest(fake.page, x, y, 3)), index(fake, fake.doc.hitTestSolid(fake.page, x, y, 3, 4))];
      const b = [index(wasm, wasm.doc.hitTest(wasm.page, x, y, 3)), index(wasm, wasm.doc.hitTestSolid(wasm.page, x, y, 3, 4))];
      return a[0] === b[0] && a[1] === b[1] ? null : `hit/solid faux=${a} vrai=${b}`;
    });
  });

  it("bindTarget sur la grille (bindBoxOf) : cible, point fixé, sur le contour, ancres", () => {
    const far = (p: readonly number[], q: readonly number[] | undefined): boolean =>
      q === undefined || Math.abs(p[0]! - q[0]!) > 1e-3 || Math.abs(p[1]! - q[1]!) > 1e-3;
    sameOn(wasm.ids.flatMap((id) => around(wasm.doc.bounds([id]))), (x, y) => {
      const a = fake.doc.bindTarget(fake.page, x, y, 8);
      const b = wasm.doc.bindTarget(wasm.page, x, y, 8);
      const ia = a === null ? null : index(fake, a.id);
      const ib = b === null ? null : index(wasm, b.id);
      if (ia !== ib || a?.onOutline !== b?.onOutline) return `faux=${ia}/${a?.onOutline} vrai=${ib}/${b?.onOutline}`;
      if (a && b && far(a.fixed, b.fixed)) return `fixé ${a.fixed} ≠ ${b.fixed}`;
      if (a && b && (a.anchors.length !== b.anchors.length || a.anchors.some((p, k) => far(p, b.anchors[k])))) return `ancres ${a.anchors} ≠ ${b.anchors}`;
      return null;
    });
  });

  it("trait (écart assumé) : la boîte du faux cœur contient celle du vrai, à une demi-épaisseur au plus", () => {
    for (const m of [IDENTITY_MATRIX, turn(40, 480, 700), [2, 0, 0, 2, 0, 0]] as Matrix[]) {
      const a = strokeBox(fakeCore, m);
      const b = strokeBox(real, m);
      if (a === null || b === null) throw new Error("trait sans boîte");
      const h = (style.width / 2) * Math.sqrt(Math.abs(m[0] * m[3] - m[1] * m[2]));
      for (const [lo, hi] of [[a.x0, b.x0], [a.y0, b.y0], [b.x1, a.x1], [b.y1, a.y1]] as const) {
        expect(hi - lo).toBeGreaterThanOrEqual(-1e-3);
        expect(hi - lo).toBeLessThanOrEqual(h + 1e-3);
      }
    }
  });

  it("idsInRect : rectangles qui coupent la scène", () => {
    const rects: Bounds[] = [
      { x0: 0, y0: 0, x1: 1200, y1: 1200 },
      { x0: 0, y0: 0, x1: 600, y1: 600 },
      { x0: 50, y0: 850, x1: 320, y1: 1020 },
      { x0: 600, y0: 0, x1: 1200, y1: 560 },
      { x0: 380, y0: 620, x1: 1200, y1: 1100 },
    ];
    for (const r of rects) {
      const a = fake.doc.idsInRect(fake.page, r).map((id) => index(fake, id));
      const b = wasm.doc.idsInRect(wasm.page, r).map((id) => index(wasm, id));
      expect(b.length).toBeGreaterThan(0);
      expect(a).toEqual(b);
    }
  });
});
