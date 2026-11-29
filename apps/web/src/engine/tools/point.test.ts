import { describe, expect, it } from "vitest";
import type { Command, CoreDocument, CoreFactory, GridView, ShapeElement, TextElement } from "../../core/api";
import { AXES_KIND } from "../../core/api";
import { fakeCore } from "../../core/fake-core";
import { createWasmCore } from "../../core/wasm-core";
import type { Camera } from "../camera";
import type { KeyLike } from "../input/keys";
import type { InputSample } from "../input/sampler";
import { DEFAULT_ITEM_STYLE } from "../item-style";
import { axesLevel, axesOf } from "../repere";
import { createPointTool, ORIGIN_HANDLE_PX, POINT_DISC } from "./point";
import type { ToolContext } from "./tool";

// Vrai module Wasm, patron de `trace.test.ts` : le groupe composé dans un extrait doit survivre à l'insertion sur les
// deux cœurs.
interface NodeFs { existsSync(p: URL): boolean; readFileSync(p: URL): Uint8Array }
const fs = (await import(/* @vite-ignore */ `node:${"fs"}`)) as NodeFs;
const env = (globalThis as { process?: { env: Record<string, string | undefined> } }).process?.env ?? {};
const wasmFile = new URL("../../wasm/roomboard_wasm_bg.wasm", import.meta.url);
const present = fs.existsSync(wasmFile);
type WasmJs = typeof import("../../wasm/roomboard_wasm");
async function loadWasm(): Promise<CoreFactory> {
  const href = new URL("../../wasm/roomboard_wasm.js", import.meta.url).href;
  const mod = (await import(/* @vite-ignore */ href)) as WasmJs;
  mod.initSync({ module: fs.readFileSync(wasmFile) });
  return createWasmCore(mod);
}
const wasmCore: CoreFactory | null = present ? await loadWasm() : null;

it("le module wasm est présent quand il est exigé (Point sur le vrai cœur)", () => {
  if (env["ROOMBOARD_WASM_REQUIRED"] === "1") expect(present).toBe(true);
});

const squares = (axes: boolean, snap = true): GridView => ({
  visible: true,
  snap,
  above: false,
  levels: [
    { kind: "squares", spacingX: 40, spacingY: 40, originX: 0, originY: 0, color: "#cccccc", line: "solid", lineWidth: 1, snap: true, visible: true },
    ...(axes ? [axesLevel([400, 400], 40, "#182946")] : []),
  ],
});

function setup(core: CoreFactory, o: { grid?: GridView | null; touch?: boolean; zoom?: number } = {}) {
  const doc: CoreDocument = core.blank();
  const page = doc.pageIds()[0]!;
  if (o.grid !== null) doc.apply({ type: "SetGrid", page, grid: o.grid ?? squares(true) });
  const cam: Camera = { zoom: o.zoom ?? 1, tx: 0, ty: 0 };
  const runs: Command[] = [];
  let inserts = 0;
  let frames = 0;
  const ctx: ToolContext = {
    doc,
    page: () => page,
    camera: () => cam,
    run: (cmd) => {
      runs.push(cmd);
      try {
        return doc.apply(cmd);
      } catch {
        return null;
      }
    },
    insert: (src) => {
      inserts++;
      return doc.insertFragment(src, page, 0, 0);
    },
    pointerType: () => (o.touch === true ? "touch" : "mouse"),
    requestFrame: () => {
      frames++;
    },
  };
  const tool = createPointTool(ctx, () => ({ ...DEFAULT_ITEM_STYLE, color: "#e03131", fontSize: 20 }));
  const els = () => doc.elementIds(page).map((id) => doc.element(id));
  const texts = (): TextElement[] => els().filter((e): e is TextElement => e?.kind === "text");
  const discs = (): ShapeElement[] => els().filter((e): e is ShapeElement => e?.kind === "shape" && e.shape.shape === "ellipse");
  return { doc, page, tool, runs, texts, discs, inserts: () => inserts, frames: () => frames };
}

let clock = 0;
const at = (x: number, y: number): InputSample => ({ x, y, pressure: 0.5, tiltX: 0, tiltY: 0, t: (clock += 50) });
type Tool = ReturnType<typeof setup>["tool"];
function tap(tool: Tool, x: number, y: number): void {
  tool.begin(1, [at(x, y)]);
  tool.close(1, "end");
}
function drag(tool: Tool, from: readonly [number, number], to: readonly [number, number]): void {
  tool.begin(1, [at(from[0], from[1])]);
  for (let i = 1; i <= 8; i++) tool.extend(1, [at(from[0] + ((to[0] - from[0]) * i) / 8, from[1] + ((to[1] - from[1]) * i) / 8)], []);
  tool.close(1, "end");
}
const key = (k: string, more: Partial<KeyLike> = {}): KeyLike => ({ key: k, shiftKey: false, ctrlKey: false, metaKey: false, altKey: false, isComposing: false, target: null, ...more }) as KeyLike;
/** Centre de la boîte d'un élément (monde). */
const centre = (e: ShapeElement): readonly [number, number] => {
  const m = e.transform;
  return [m[4] + e.shape.w / 2, m[5] + e.shape.h / 2];
};

const cores: [string, CoreFactory | null][] = [["faux cœur", fakeCore], ["vrai cœur", wasmCore]];

describe.each(cores)("OG73 outil Point (%s)", (_name, core) => {
  const it2 = core === null ? it.skip : it;
  const c = core ?? fakeCore;

  it2("toucher (482, 278) : disque au nœud (480, 280) et texte « A (2 ; 3) », groupés, une étape", () => {
    const s = setup(c);
    const v0 = s.doc.version();
    tap(s.tool, 482, 278);
    expect(s.inserts()).toBe(1);
    expect(s.discs()).toHaveLength(1);
    const d = s.discs()[0]!;
    expect(centre(d)).toEqual([480, 280]);
    expect(d.shape.w).toBe(POINT_DISC);
    expect(d.shape.fill).toBe("#e03131");
    expect(d.style.color).toBe("#e03131");
    const t = s.texts()[0]!;
    expect(t.text.content).toBe("A (2 ; 3)");
    expect(t.text.size).toBe(20);
    expect(t.transform[4]).toBe(488);
    expect(t.transform[5]).toBe(280 - 8 - 20);
    expect(d.group?.[0]).toBeDefined();
    expect(t.group?.[0]).toBe(d.group?.[0]);
    expect(s.doc.version()).toBeGreaterThan(v0);
    s.doc.undo();
    expect(s.discs()).toHaveLength(0);
    expect(s.texts()).toHaveLength(0);
  });

  it2("second point (360, 400) : « B (−1 ; 0) »", () => {
    const s = setup(c);
    tap(s.tool, 482, 278);
    tap(s.tool, 361, 402);
    expect(s.texts().map((t) => t.text.content).sort()).toEqual(["A (2 ; 3)", "B (−1 ; 0)"]);
  });

  it2("sans repère : « A » seul", () => {
    const s = setup(c, { grid: squares(false) });
    tap(s.tool, 482, 278);
    expect(s.texts().map((t) => t.text.content)).toEqual(["A"]);
    expect(centre(s.discs()[0]!)).toEqual([480, 280]);
  });

  it2("glisser la poignée d'origine d'une case : un SetGrid, seul le niveau axes change ; les points gardent leur texte", () => {
    const s = setup(c);
    tap(s.tool, 482, 278);
    const before = s.doc.page(s.page)!.grid!;
    s.runs.length = 0;
    drag(s.tool, [403, 398], [443, 401]);
    expect(s.runs.map((r) => r.type)).toEqual(["SetGrid"]);
    const g = s.doc.page(s.page)!.grid!;
    expect(axesOf(g)).toMatchObject({ originX: 440, originY: 400 });
    expect(g.levels.filter((l) => l.kind !== AXES_KIND)).toEqual(before.levels.filter((l) => l.kind !== AXES_KIND));
    expect(s.texts().map((t) => t.text.content)).toEqual(["A (2 ; 3)"]);
    expect(s.discs()).toHaveLength(1);
    s.doc.undo();
    expect(axesOf(s.doc.page(s.page)!.grid)).toMatchObject({ originX: 400, originY: 400 });
    expect(s.discs()).toHaveLength(1);
  });

  it2("toucher la poignée sans glisser : rien", () => {
    const s = setup(c, { touch: true });
    const v0 = s.doc.version();
    tap(s.tool, 410, 392);
    expect(s.runs).toEqual([]);
    expect(s.inserts()).toBe(0);
    expect(s.doc.version()).toBe(v0);
    expect(ORIGIN_HANDLE_PX).toBe(48);
  });

  it2("clavier : → montre le curseur, → → , Entrée pose « A » ; Maj+Entrée pose l'origine ; Échap cache", () => {
    const s = setup(c);
    // Caméra à zoom 1 : le curseur naît au nœud de (320, 240).
    expect(s.tool.key(key("ArrowRight"))).toBe(true);
    expect(s.tool.live().overlay?.trace?.ring).toMatchObject({ x: 320, y: 240 });
    s.tool.key(key("ArrowRight"));
    s.tool.key(key("ArrowRight"));
    expect(s.tool.key(key("Enter"))).toBe(true);
    // Curseur (400, 240), origine (400, 400) : x = 0, y = 4.
    expect(s.texts().map((t) => t.text.content)).toEqual(["A (0 ; 4)"]);
    expect(centre(s.discs()[0]!)).toEqual([400, 240]);
    s.tool.key(key("ArrowLeft"));
    expect(s.tool.key(key("Enter", { shiftKey: true }))).toBe(true);
    expect(axesOf(s.doc.page(s.page)!.grid)).toMatchObject({ originX: 360, originY: 240 });
    expect(s.texts().map((t) => t.text.content)).toEqual(["A (0 ; 4)"]);
    expect(s.tool.key(key("Escape"))).toBe(true);
    expect(s.tool.live().overlay?.trace).toBeUndefined();
    expect(s.tool.key(key("Enter"))).toBe(false);
    expect(s.tool.key(key("Escape"))).toBe(false);
  });

  it2("cancel, abort : rien", () => {
    const s = setup(c);
    for (const how of ["cancel", "abort"] as const) {
      s.tool.begin(1, [at(482, 278)]);
      s.tool.close(1, how);
      s.tool.begin(1, [at(402, 402)]);
      s.tool.extend(1, [at(450, 402)], []);
      s.tool.close(1, how);
    }
    expect(s.runs).toEqual([]);
    expect(s.inserts()).toBe(0);
    expect(s.tool.active()).toBe(false);
  });

  it2("OH71 aimant coupé : glisser la poignée ou Maj+Entrée posent l'origine sur un nœud de la grille", () => {
    const s = setup(c, { grid: squares(true, false) });
    drag(s.tool, [402, 398], [455, 371]);
    expect(axesOf(s.doc.page(s.page)!.grid)).toMatchObject({ originX: 440, originY: 360 });
    s.tool.key(key("ArrowRight"));
    s.tool.key(key("ArrowRight"));
    s.tool.key(key("Enter", { shiftKey: true }));
    // Curseur brut (320, 240) puis un pas libre : l'origine va au nœud le plus proche.
    const a = axesOf(s.doc.page(s.page)!.grid)!;
    expect([a.originX % 40, a.originY % 40]).toEqual([0, 0]);
  });

  it2("OH71 Entrée tenue : un seul point (la répétition ne pose rien)", () => {
    const s = setup(c);
    s.tool.key(key("ArrowRight"));
    expect(s.tool.key(key("Enter"))).toBe(true);
    expect(s.tool.key(key("Enter", { repeat: true }))).toBe(true);
    expect(s.tool.key(key("Enter", { repeat: true }))).toBe(true);
    expect(s.texts()).toHaveLength(1);
  });

  it2("aimant coupé : point au point brut, coordonnées au centième", () => {
    const s = setup(c, { grid: squares(true, false) });
    tap(s.tool, 482, 278);
    expect(centre(s.discs()[0]!)).toEqual([482, 278]);
    expect(s.texts()[0]!.text.content).toBe("A (2,05 ; 3,05)");
  });

  it2("live : anneau et pastille au doigt ; poignée d'origine peinte", () => {
    const s = setup(c, { touch: true });
    expect(s.tool.live().overlay?.origin).toMatchObject({ x: 400, y: 400, active: false });
    s.tool.begin(1, [at(482, 278)]);
    const o = s.tool.live().overlay!;
    expect(o.trace?.ring).toMatchObject({ x: 480, y: 280 });
    expect(o.trace?.witness).toMatchObject({ x: 482, y: 278 });
    s.tool.close(1, "end");
    s.tool.begin(1, [at(402, 402)]);
    s.tool.extend(1, [at(445, 402)], []);
    expect(s.tool.live().overlay?.origin).toMatchObject({ x: 440, y: 400, active: true });
    s.tool.close(1, "cancel");
    expect(s.tool.live().overlay?.origin).toMatchObject({ x: 400, y: 400, active: false });
  });
});
