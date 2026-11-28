import { describe, expect, it } from "vitest";
import type { Command, CoreDocument, CoreFactory, GridView, ShapeElement } from "../../core/api";
import { fakeCore } from "../../core/fake-core";
import { createWasmCore } from "../../core/wasm-core";
import type { Camera } from "../camera";
import type { CloseReason } from "../input/gesture";
import type { KeyLike } from "../input/keys";
import type { InputSample } from "../input/sampler";
import { DEFAULT_ITEM_STYLE, type ItemStyle } from "../item-style";
import { worldPoints } from "./line-points";
import type { TraceHud, TraceHudState } from "../../ui/trace-hud";
import type { ToolContext, TraceTool } from "./tool";
import { createTraceTool, LIMIT_MESSAGE, MAX_TRACE_VERTICES, RING_PX, RING_TOUCH_PX } from "./trace";

// Vrai module Wasm, patron de `render/grid-cache.test.ts` : chargé en Node par `initSync` ; sous
// `ROOMBOARD_WASM_REQUIRED=1`, un `.wasm` absent fait échouer ce fichier au lieu de sauter le vrai cœur (H-12, S6).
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

it("le module wasm est présent quand il est exigé (fermeture et isométrique sur le vrai cœur)", () => {
  if (env["ROOMBOARD_WASM_REQUIRED"] === "1") expect(present).toBe(true);
});

const level = (kind: string, s: number) => ({ kind, spacingX: s, spacingY: s, originX: 0, originY: 0, color: "#cccccc", line: "solid", lineWidth: 1, snap: true, visible: true });
const squares = (s = 40): GridView => ({ visible: true, snap: true, above: false, levels: [level("squares", s)] });
const iso = (s = 40): GridView => ({ visible: true, snap: true, above: false, levels: [level("isometric", s)] });
const rowsGrid = (s = 40): GridView => ({ visible: true, snap: true, above: false, levels: [level("lines", s)] });

interface Opts { readonly core?: CoreFactory; readonly grid?: GridView | null; readonly touch?: boolean; readonly style?: Partial<ItemStyle>; readonly hud?: TraceHud }

function setup(o: Opts = {}) {
  const doc: CoreDocument = (o.core ?? fakeCore).blank();
  const page = doc.pageIds()[0]!;
  if (o.grid !== null) doc.apply({ type: "SetGrid", page, grid: o.grid ?? squares() });
  let shown = page;
  let cam: Camera = { zoom: 1, tx: 0, ty: 0 };
  const mods = { shift: false, alt: false };
  const runs: Command[] = [];
  let inserts = 0;
  let states = 0;
  const ctx: ToolContext = {
    doc,
    page: () => shown,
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
      return doc.insertFragment(src, shown, 0, 0);
    },
    shift: () => mods.shift,
    alt: () => mods.alt,
    pointerType: () => (o.touch === true ? "touch" : "mouse"),
    requestFrame: () => undefined,
    stateChanged: () => {
      states++;
    },
  };
  const tool = createTraceTool(ctx, () => ({ ...DEFAULT_ITEM_STYLE, ...o.style }), o.hud);
  const lines = (): ShapeElement[] =>
    doc.elementIds(page).map((id) => doc.element(id)).filter((e): e is ShapeElement => e?.kind === "shape" && e.shape.shape === "line");
  return {
    doc, page, tool, runs, mods, lines,
    inserts: () => inserts,
    states: () => states,
    setCamera: (c: Camera) => {
      cam = c;
    },
    setPage: (p: string) => {
      shown = p;
    },
  };
}

let clock = 0;
const at = (x: number, y: number, t = clock): InputSample => ({ x, y, pressure: 0.5, tiltX: 0, tiltY: 0, t });
/** Glisser le long de `path` (px d'écran ; monde au zoom 1), 10 échantillons par jambe ; `how` null : doigt resté posé. */
function glide(tool: TraceTool, id: number, path: readonly (readonly [number, number])[], how: CloseReason | null = "end"): void {
  clock += 1000;
  tool.begin(id, [at(path[0]![0], path[0]![1])]);
  for (let k = 1; k < path.length; k++) {
    const [ax, ay] = path[k - 1]!;
    const [bx, by] = path[k]!;
    for (let i = 1; i <= 10; i++) tool.extend(id, [at(ax + ((bx - ax) * i) / 10, ay + ((by - ay) * i) / 10)], []);
  }
  if (how !== null) tool.close(id, how);
}
/** Toucher en (x, y), `dt` ms après le précédent. */
function tap(tool: TraceTool, id: number, x: number, y: number, dt = 1000): void {
  clock += dt;
  tool.begin(id, [at(x, y)]);
  tool.close(id, "end");
}
const verts = (e: ShapeElement | undefined): [number, number][] => (e ? worldPoints(e) : []);
type AddShape = Extract<Command, { type: "AddShape" }>;
const STAIRS_PATH: [number, number][] = [[40, 40], [80, 40], [80, 80], [120, 80], [120, 120], [160, 120], [160, 160], [40, 160], [40, 40]];
const STAIRS: [number, number][] = STAIRS_PATH.slice(0, -1);
const ISO_H = 20 * Math.sqrt(3);
const RHOMBUS_PATH: [number, number][] = [[4 * ISO_H, 160], [4 * ISO_H, 240], [6 * ISO_H, 200], [6 * ISO_H, 120], [4 * ISO_H, 160]];

describe("Tracé sur grille : gestes et écriture (OG71 T5)", () => {
  it("S1 : un L au doigt, puis Terminer : une ligne ouverte de 3 sommets, une étape (D3, D11)", () => {
    const s = setup({ touch: true });
    glide(s.tool, 1, [[40, 40], [160, 40], [160, 120]]);
    expect(s.runs).toEqual([]);
    s.tool.finish();
    expect(s.runs.map((r) => r.type)).toEqual(["AddShape"]);
    expect(s.runs[0]).toMatchObject({ shape: "line", x0: 40, y0: 40, x1: 160, y1: 120, points: [160, 40], fill: null });
    expect(verts(s.lines()[0])).toEqual([[40, 40], [160, 40], [160, 120]]);
    s.doc.undo();
    expect(s.lines()).toHaveLength(0);
  });

  it("D11 : nœuds alignés fusionnés ; un retour en arrière efface", () => {
    const s = setup({ touch: true });
    glide(s.tool, 1, [[40, 40], [200, 40], [120, 40]]);
    s.tool.finish();
    expect(s.runs[0]).toMatchObject({ x0: 40, y0: 40, x1: 120, y1: 40 });
    expect((s.runs[0] as AddShape).points).toBeUndefined();
  });

  it("D11 : un pas diagonal entre deux échantillons est découpé au coin, la direction en cours prolongée", () => {
    const s = setup({ touch: true });
    s.tool.begin(1, [at(40, 40)]);
    s.tool.extend(1, [at(120, 40)], []);
    s.tool.extend(1, [at(200, 120)], []);
    s.tool.close(1, "end");
    s.tool.finish();
    expect(s.runs[0]).toMatchObject({ x0: 40, y0: 40, x1: 200, y1: 120, points: [200, 40] });
  });

  for (const [name, core] of [["faux cœur", fakeCore], ["vrai cœur", wasmCore]] as const) {
    it.skipIf(core === null)(`S2 (${name}, H-12) : escalier revenu au premier sommet : ligne fermée remplie du fond courant, un sommet par coin, une étape (D4, D7, D15)`, () => {
      const s = setup({ core: core!, touch: true, style: { background: "#ff0000" } });
      glide(s.tool, 1, STAIRS_PATH);
      expect(s.runs).toEqual([]);
      expect(s.inserts()).toBe(1);
      const [l] = s.lines();
      expect(l?.shape.polygon).toBe(true);
      expect(l?.shape.fill).toBe("#ff0000");
      expect(verts(l)).toEqual(STAIRS);
      expect(s.tool.drafting()).toBe(false);
      s.doc.undo();
      expect(s.lines()).toHaveLength(0);
    });
  }

  it("S3 : toucher nœud après nœud ; diagonale droite ; reprise après un déplacement de vue (revue 1) ; Retirer ; changer d'outil pose la forme ouverte (D12, D14, D16, D17)", () => {
    const s = setup({ touch: true });
    tap(s.tool, 1, 40, 40);
    tap(s.tool, 2, 120, 40);
    tap(s.tool, 3, 160, 80);
    tap(s.tool, 4, 160, 160);
    s.setCamera({ zoom: 2, tx: -100, ty: 0 });
    tap(s.tool, 5, 2 * 240 - 100, 2 * 160);
    expect(s.tool.live().overlay?.shapes[0]?.x1).toBe(240);
    expect(s.tool.removeLast()).toBe(true);
    s.tool.leave?.("tool");
    expect(s.runs).toHaveLength(1);
    expect(s.runs[0]).toMatchObject({ x0: 40, y0: 40, x1: 160, y1: 160, points: [120, 40, 160, 80] });
  });

  it("D13 : sans grille, au doigt un geste sous 8 px est un toucher (sommet au contact) ; à la souris, 5 px font un glisser (sommet au relâché)", () => {
    const t = setup({ grid: null, touch: true });
    tap(t.tool, 1, 40, 40);
    t.tool.begin(2, [at(100, 50)]);
    t.tool.extend(2, [at(106, 54)], []);
    t.tool.close(2, "end");
    t.tool.finish();
    expect(t.runs[0]).toMatchObject({ x0: 40, y0: 40, x1: 100, y1: 50 });
    const m = setup({ grid: null });
    tap(m.tool, 1, 40, 40);
    m.tool.begin(2, [at(100, 50)]);
    m.tool.extend(2, [at(104, 53)], []);
    m.tool.close(2, "end");
    m.tool.finish();
    expect(m.runs[0]).toMatchObject({ x0: 40, y0: 40, x1: 104, y1: 53 });
  });

  it("S7 : double toucher sur le dernier sommet : fin ouverte ; ailleurs : un sommet, pas de fin (D16) ; un geste levé sur son nœud reste un toucher (D13)", () => {
    const s = setup({ touch: true });
    tap(s.tool, 1, 40, 40);
    tap(s.tool, 2, 120, 40);
    tap(s.tool, 3, 120, 120);
    tap(s.tool, 4, 200, 200);
    tap(s.tool, 5, 200, 200, 120);
    expect(s.runs).toEqual([]);
    expect(s.tool.drafting()).toBe(true);
    clock += 1000;
    s.tool.begin(6, [at(200, 200)]);
    s.tool.extend(6, [at(210, 205)], []);
    s.tool.close(6, "end");
    tap(s.tool, 7, 203, 198, 120);
    expect(s.runs.map((r) => r.type)).toEqual(["AddShape"]);
    expect(verts(s.lines()[0])).toEqual([[40, 40], [120, 40], [120, 120], [200, 200]]);
  });

  it("S7 : une ligne de deux points se pose ; un sommet seul n'écrit rien (D3)", () => {
    const s = setup({ touch: true });
    tap(s.tool, 1, 40, 40);
    s.tool.finish();
    expect(s.runs).toEqual([]);
    tap(s.tool, 2, 40, 40);
    tap(s.tool, 3, 160, 40);
    s.tool.finish();
    expect(s.runs).toEqual([expect.objectContaining({ type: "AddShape", x0: 40, y0: 40, x1: 160, y1: 40 })]);
    expect("points" in s.runs[0]!).toBe(false);
  });

  it("D6 : un aller-retour sur une même ligne ne ferme pas et n'écrit rien", () => {
    const s = setup({ touch: true });
    glide(s.tool, 1, [[40, 40], [120, 40], [40, 40]]);
    expect(s.inserts()).toBe(0);
    expect(s.runs).toEqual([]);
    expect(s.tool.drafting()).toBe(true);
  });

  it("D15 : un glisser qui passe sur le premier sommet sans s'y lever ne ferme pas", () => {
    const s = setup({ touch: true });
    glide(s.tool, 1, [[40, 40], [120, 40], [120, 120], [40, 120], [40, 40], [40, 0]]);
    expect(s.inserts()).toBe(0);
    s.tool.finish();
    expect(verts(s.lines()[0])).toEqual([[40, 40], [120, 40], [120, 120], [40, 120], [40, 0]]);
  });

  it("D7 : style courant ; forme ouverte sans fond, aspect « sharp » même si Angles est « round »", () => {
    const s = setup({ touch: true, style: { background: "#00ff00", roundness: "round", color: "#123456", width: 8 } });
    glide(s.tool, 1, [[40, 40], [160, 40], [160, 120]]);
    s.tool.finish();
    expect(s.runs[0]).toMatchObject({ style: { color: "#123456", width: 8 }, fill: null });
    expect((s.runs[0] as AddShape).look?.roundness).not.toBe("round");
  });

  it("D6, H-11 : au-delà de 514 sommets, le point de plus est refusé", () => {
    const s = setup({ grid: null });
    for (let i = 0; i < MAX_TRACE_VERTICES + 3; i++) tap(s.tool, i + 1, 20 * i, (i % 2) * 20);
    s.tool.finish();
    expect((s.runs[0] as AddShape).points).toHaveLength((MAX_TRACE_VERTICES - 2) * 2);
  });

  it("H-10 (revue 2) : un abort (paume, second doigt) retire les sommets du geste et garde le tracé ouvert ; un cancel garde les sommets reçus", () => {
    const s = setup({ touch: true });
    glide(s.tool, 1, [[40, 40], [120, 40]]);
    glide(s.tool, 2, [[120, 40], [120, 160]], "abort");
    expect(s.tool.drafting()).toBe(true);
    glide(s.tool, 3, [[120, 40], [200, 40], [200, 80]], "cancel");
    s.tool.finish();
    expect(verts(s.lines()[0])).toEqual([[40, 40], [200, 40], [200, 80]]);
    const t = setup({ touch: true });
    glide(t.tool, 1, [[40, 40], [120, 40]], "abort");
    expect(t.tool.drafting()).toBe(false);
  });

  it("D16, H-13 (revue 3) : changer de page termine la forme ouverte sur la page d'ouverture", () => {
    const s = setup({ touch: true });
    glide(s.tool, 1, [[40, 40], [160, 40]]);
    const other = s.doc.apply({ type: "AddPage", after: s.page }).pages[0]!;
    s.setPage(other);
    s.tool.leave?.("page");
    expect(s.runs.find((r) => r.type === "AddShape")).toMatchObject({ page: s.page });
    expect(s.tool.drafting()).toBe(false);
  });

  it("S8 (revue 5) : aimant coupé le temps d'Alt : sommets libres, segment droit au relâché, Maj à 15° (D27)", () => {
    const s = setup({ touch: true });
    s.mods.alt = true;
    glide(s.tool, 1, [[43, 47], [143, 97]]);
    s.mods.shift = true;
    glide(s.tool, 2, [[143, 97], [243, 120]]);
    s.mods.alt = false;
    s.mods.shift = false;
    glide(s.tool, 3, [[243, 120], [283, 160]]);
    s.tool.finish();
    const v = verts(s.lines()[0]);
    expect(v.slice(0, 2)).toEqual([[43, 47], [143, 97]]);
    const deg = (Math.atan2(v[2]![1] - 97, v[2]![0] - 143) * 180) / Math.PI;
    expect(Math.abs(deg / 15 - Math.round(deg / 15))).toBeLessThan(1e-6);
    expect(v[v.length - 1]).toEqual([280, 160]);
  });

  it("S8 : page sans grille : un toucher pose un sommet au point brut", () => {
    const s = setup({ grid: null, touch: true });
    tap(s.tool, 1, 41, 43);
    tap(s.tool, 2, 97, 101);
    s.tool.finish();
    expect(s.runs[0]).toMatchObject({ x0: 41, y0: 43, x1: 97, y1: 101 });
  });

  it("D22, D23 : calque : anneau de 12 px au survol, 28 px au doigt avec pastille témoin ; élastique ; halo sur le premier sommet", () => {
    const m = setup();
    m.tool.hover?.(43, 38);
    expect(m.tool.live().overlay?.trace).toEqual({ ring: { x: 40, y: 40, r: RING_PX }, witness: null, halo: null, elastic: null });
    tap(m.tool, 1, 40, 40);
    tap(m.tool, 2, 120, 40);
    tap(m.tool, 3, 120, 120);
    m.tool.hover?.(42, 41);
    expect(m.tool.live().overlay?.trace).toMatchObject({ halo: { x: 40, y: 40 }, elastic: [120, 120, 40, 40] });
    const t = setup({ touch: true });
    t.tool.begin(1, [at(45, 35)]);
    expect(t.tool.live().overlay?.trace).toEqual({ ring: { x: 40, y: 40, r: RING_TOUCH_PX }, witness: { x: 45, y: 35 }, halo: null, elastic: null });
  });

  it("D17 : Retirer avec un seul sommet abandonne le tracé ; état publié au premier sommet et à l'abandon", () => {
    const s = setup({ touch: true });
    tap(s.tool, 1, 40, 40);
    expect(s.states()).toBe(1);
    expect(s.tool.removeLast()).toBe(true);
    expect(s.tool.drafting()).toBe(false);
    expect(s.states()).toBe(2);
    expect(s.tool.removeLast()).toBe(false);
  });

  it("D25 (lignes, x libre) : le glisser suit la ligne sans découper ; l'écriture reste une étape", () => {
    const s = setup({ grid: rowsGrid(), touch: true });
    glide(s.tool, 1, [[40, 40], [160, 40]]);
    s.tool.finish();
    expect(s.runs.map((r) => r.type)).toEqual(["AddShape"]);
  });

  describe.skipIf(wasmCore === null)("S6 : isométrique sur le vrai cœur", () => {
    it("losange 2 × 2 le long de b2 et de b1 − b2 : 4 sommets, chacun sur un nœud, forme fermée (D11)", () => {
      const s = setup({ core: wasmCore!, grid: iso(40), touch: true });
      glide(s.tool, 1, RHOMBUS_PATH);
      const [l] = s.lines();
      expect(l?.shape.polygon).toBe(true);
      const v = verts(l);
      expect(v).toHaveLength(4);
      RHOMBUS_PATH.slice(0, -1).forEach(([x, y], i) => {
        expect(v[i]![0]).toBeCloseTo(x, 6);
        expect(v[i]![1]).toBeCloseTo(y, 6);
      });
    });
  });
});

describe("Tracé sur grille : clavier (OG71 T6)", () => {
  const k = (key: string, o: Partial<KeyLike> = {}): KeyLike => ({ key, ctrlKey: false, metaKey: false, shiftKey: false, altKey: false, isComposing: false, target: null, ...o });

  it("S4 : curseur-nœud, flèches (Maj : 5 cases), Espace, Retour arrière, retour au premier sommet, Entrée : forme fermée en une étape (D30)", () => {
    const s = setup();
    s.tool.showCursor();
    expect(s.tool.live().overlay?.trace?.ring).toEqual({ x: 320, y: 240, r: RING_PX });
    expect(s.tool.key(k(" "))).toBe(true);
    expect(s.tool.key(k("ArrowRight", { shiftKey: true }))).toBe(true);
    s.tool.key(k(" "));
    s.tool.key(k("ArrowDown"));
    s.tool.key(k(" "));
    expect(s.tool.key(k("Backspace"))).toBe(true);
    s.tool.key(k("ArrowDown"));
    s.tool.key(k(" "));
    s.tool.key(k("ArrowLeft", { shiftKey: true }));
    s.tool.key(k(" "));
    s.tool.key(k("ArrowUp"));
    s.tool.key(k("ArrowUp"));
    expect(s.tool.key(k("Enter"))).toBe(true);
    expect(s.runs).toEqual([]);
    expect(s.inserts()).toBe(1);
    expect(verts(s.lines()[0])).toEqual([[320, 240], [520, 240], [520, 320], [320, 320]]);
    s.doc.undo();
    expect(s.lines()).toHaveLength(0);
  });

  it("D30 : sans grille, pas de 10 unités (Maj : 50) ; la première flèche montre le curseur sans le déplacer", () => {
    const s = setup({ grid: null });
    expect(s.tool.key(k("ArrowRight"))).toBe(true);
    expect(s.tool.live().overlay?.trace?.ring).toMatchObject({ x: 320, y: 240 });
    s.tool.key(k("ArrowRight"));
    s.tool.key(k("ArrowDown", { shiftKey: true }));
    expect(s.tool.live().overlay?.trace?.ring).toMatchObject({ x: 330, y: 290 });
  });

  it("D31 : Espace sans curseur n'est pas pris ; rien dans un champ ni avec Ctrl ; Entrée et Retour arrière sans tracé : non pris", () => {
    const s = setup();
    expect(s.tool.key(k(" "))).toBe(false);
    expect(s.tool.key(k("ArrowLeft", { target: { tagName: "INPUT", type: "text" } }))).toBe(false);
    expect(s.tool.key(k("ArrowLeft", { ctrlKey: true }))).toBe(false);
    expect(s.tool.key(k("Enter"))).toBe(false);
    expect(s.tool.key(k("Backspace"))).toBe(false);
  });

  it("S7, D30 : Échap termine ouvert ; sans tracé, Échap cache le curseur, puis n'est plus pris", () => {
    const s = setup();
    s.tool.showCursor();
    s.tool.key(k(" "));
    s.tool.key(k("ArrowRight"));
    s.tool.key(k(" "));
    expect(s.tool.key(k("Escape"))).toBe(true);
    expect(s.runs[0]).toMatchObject({ type: "AddShape", x0: 320, y0: 240, x1: 360, y1: 240 });
    expect(s.tool.key(k("Escape"))).toBe(true);
    expect(s.tool.live().overlay).toBeUndefined();
    expect(s.tool.key(k("Escape"))).toBe(false);
  });

  it("D30 : Entrée hors du premier sommet termine ouvert ; le curseur disparaît au premier geste de pointeur", () => {
    const s = setup();
    s.tool.showCursor();
    s.tool.key(k(" "));
    s.tool.key(k("ArrowRight"));
    s.tool.key(k(" "));
    expect(s.tool.key(k("Enter"))).toBe(true);
    expect(s.runs).toHaveLength(1);
    expect(s.inserts()).toBe(0);
    tap(s.tool, 9, 40, 40);
    expect(s.tool.key(k(" "))).toBe(false);
  });
});

/** Faux HUD : garde chaque état montré (null : caché). */
function fakeHud() {
  const log: (TraceHudState | null)[] = [];
  const hud: TraceHud = {
    show: (s) => {
      log.push(s);
    },
    hide: () => {
      log.push(null);
    },
  };
  return { hud, log, last: (): TraceHudState | null | undefined => log[log.length - 1] };
}

describe("Tracé sur grille : boutons flottants et étiquette (OG71 T7)", () => {
  it("D24 : HUD au dernier sommet ; Terminer dès deux sommets, Retirer dès un", () => {
    const h = fakeHud();
    const s = setup({ touch: true, hud: h.hud });
    tap(s.tool, 1, 40, 40);
    expect(h.last()).toEqual({ at: [40, 40], canFinish: false, canRemove: true, label: null });
    tap(s.tool, 2, 120, 40);
    expect(h.last()).toMatchObject({ at: [120, 40], canFinish: true, canRemove: true });
  });

  it("D25 : « 3 cases » sur le segment en cours pendant le glisser ; « 2,83 cases » sur l'élastique diagonal", () => {
    const h = fakeHud();
    const s = setup({ touch: true, hud: h.hud });
    glide(s.tool, 1, [[40, 40], [160, 40]], null);
    expect(h.last()?.label).toEqual({ text: "3 cases", at: [100, 40] });
    s.tool.close(1, "end");
    const m = setup({ hud: h.hud });
    tap(m.tool, 1, 40, 40);
    m.tool.hover?.(120, 120);
    expect(h.last()?.label).toEqual({ text: "2,83 cases", at: [80, 80] });
  });

  it("S2, D26 : fermeture : « Aire : 6 cases · Périmètre : 12 cases » au centre de la boîte, sans boutons, jusqu'au prochain contact ; changer d'outil cache le HUD", () => {
    const h = fakeHud();
    const s = setup({ touch: true, hud: h.hud });
    glide(s.tool, 1, STAIRS_PATH);
    expect(h.last()).toEqual({ at: null, canFinish: false, canRemove: false, label: { text: "Aire : 6 cases · Périmètre : 12 cases", at: [100, 100] } });
    tap(s.tool, 2, 400, 400);
    expect(h.last()).toMatchObject({ at: [400, 400], label: null });
    s.tool.leave?.("tool");
    expect(h.last()).toBeNull();
  });

  it("D25 : lignes (x libre) : aucune étiquette ; D26 : forme qui se croise : périmètre seul", () => {
    const h = fakeHud();
    const r = setup({ grid: rowsGrid(), hud: h.hud });
    tap(r.tool, 1, 40, 40);
    r.tool.hover?.(160, 40);
    expect(h.last()?.label).toBeNull();
    const b = setup({ touch: true, hud: h.hud });
    for (const [i, [x, y]] of ([[40, 40], [160, 40], [40, 120], [120, 120], [40, 40]] as const).entries()) tap(b.tool, i + 1, x, y);
    expect(h.last()?.label?.text).toBe("Périmètre : 11,43 cases");
  });

  it("D24 (revue 1) : la vue bouge : HUD caché, replacé à l'arrêt", () => {
    const h = fakeHud();
    const s = setup({ touch: true, hud: h.hud });
    tap(s.tool, 1, 40, 40);
    s.setCamera({ zoom: 1, tx: 30, ty: 0 });
    s.tool.frame();
    expect(h.last()).toBeNull();
    s.tool.frame();
    expect(h.last()).toMatchObject({ at: [70, 40] });
  });

  it("D6 : « Limite de points atteinte »", () => {
    const h = fakeHud();
    const s = setup({ grid: null, hud: h.hud });
    for (let i = 0; i < MAX_TRACE_VERTICES + 1; i++) tap(s.tool, i + 1, 20 * i, (i % 2) * 20);
    expect(h.last()?.label?.text).toBe(LIMIT_MESSAGE);
  });

  describe.skipIf(wasmCore === null)("S6 : étiquette isométrique (vrai cœur)", () => {
    it("« Aire : 8 triangles · Périmètre : 8 cases »", () => {
      const h = fakeHud();
      const s = setup({ core: wasmCore!, grid: iso(40), touch: true, hud: h.hud });
      glide(s.tool, 1, RHOMBUS_PATH);
      expect(h.last()?.label?.text).toBe("Aire : 8 triangles · Périmètre : 8 cases");
    });
  });
});

describe("Tracé sur grille : défauts de relecture (OG71 T12)", () => {
  const k = (key: string, o: Partial<KeyLike> = {}): KeyLike => ({ key, ctrlKey: false, metaKey: false, shiftKey: false, altKey: false, isComposing: false, target: null, ...o });

  it("n° 1 : souris posée sur la scène, touche 9 puis trois → : l'anneau, l'élastique et Espace suivent le curseur-nœud ; un survol qui change de nœud reprend le curseur", () => {
    const s = setup();
    s.tool.hover?.(43, 38);
    s.tool.showCursor(); // touche 9 : l'outil choisi au clavier montre le curseur-nœud au survol
    for (let i = 0; i < 3; i++) s.tool.key(k("ArrowRight"));
    expect(s.tool.live().overlay?.trace?.ring).toMatchObject({ x: 160, y: 40 });
    s.tool.key(k(" "));
    s.tool.key(k("ArrowDown"));
    expect(s.tool.live().overlay?.trace).toMatchObject({ ring: { x: 160, y: 80 }, elastic: [160, 40, 160, 80] });
    s.tool.hover?.(83, 122);
    expect(s.tool.live().overlay?.trace?.ring).toMatchObject({ x: 80, y: 120 });
    s.tool.key(k(" "));
    s.tool.finish();
    expect(s.runs).toHaveLength(1);
    expect(s.runs[0]).toMatchObject({ type: "AddShape", x0: 160, y0: 40, x1: 80, y1: 120 });
  });

  it("n° 6 : Ctrl+Z retire la forme fermée et son étiquette « Aire · Périmètre »", () => {
    const h = fakeHud();
    const s = setup({ touch: true, hud: h.hud });
    glide(s.tool, 1, STAIRS_PATH);
    expect(h.last()?.label?.text).toBe("Aire : 6 cases · Périmètre : 12 cases");
    s.tool.frame(); // image suivante, document inchangé : l'étiquette reste
    expect(h.last()?.label?.text).toBe("Aire : 6 cases · Périmètre : 12 cases");
    s.doc.undo();
    s.tool.frame();
    expect(h.last()).toBeNull();
    s.doc.redo();
    s.tool.frame();
    expect(h.last()).toBeNull();
  });

  it("n° 7 : au clavier, Espace sur le premier sommet : l'aperçu reste ouvert (halo seul) ; Échap et Terminer écrivent cette ligne ouverte ; Entrée ferme", () => {
    const square = (s: ReturnType<typeof setup>): void => {
      s.tool.showCursor();
      s.tool.key(k(" "));
      s.tool.key(k("ArrowRight", { shiftKey: true }));
      s.tool.key(k(" "));
      s.tool.key(k("ArrowDown"));
      s.tool.key(k(" "));
      s.tool.key(k("ArrowLeft", { shiftKey: true }));
      s.tool.key(k(" "));
      s.tool.key(k("ArrowUp"));
      s.tool.key(k(" "));
    };
    const open = { type: "AddShape", shape: "line", x0: 320, y0: 240, x1: 320, y1: 240, points: [520, 240, 520, 280, 320, 280], fill: null };
    const e = setup({ style: { background: "#ff0000" } });
    square(e);
    const preview = e.tool.live().overlay;
    expect(preview?.shapes[0]?.polygon).toBeUndefined();
    expect(preview?.shapes[0]?.fill).toBeNull();
    expect(preview?.trace?.halo).toEqual({ x: 320, y: 240 });
    expect(e.tool.key(k("Escape"))).toBe(true);
    expect(e.runs).toEqual([expect.objectContaining(open)]);
    expect(e.inserts()).toBe(0);
    const f = setup({ style: { background: "#ff0000" } });
    square(f);
    f.tool.finish();
    expect(f.runs).toEqual([expect.objectContaining(open)]);
    const n = setup({ style: { background: "#ff0000" } });
    square(n);
    expect(n.tool.key(k("Enter"))).toBe(true);
    expect(n.inserts()).toBe(1);
    expect(verts(n.lines()[0])).toEqual([[320, 240], [520, 240], [520, 280], [320, 280]]);
  });

  describe.skipIf(wasmCore === null)("lignes et portée (vrai cœur)", () => {
    it("n° 3 : un glisser vertical tremblant au doigt (± 2 px) sur quatre lignes : un seul côté vertical, aucune marche", () => {
      const s = setup({ core: wasmCore!, grid: rowsGrid(), touch: true });
      glide(s.tool, 1, [[40, 40], [42, 60], [38, 80], [41, 100], [39, 120], [42, 140], [38, 160], [42, 170]]);
      s.tool.finish();
      expect(s.runs).toHaveLength(1);
      expect(verts(s.lines()[0])).toEqual([[40, 40], [40, 160]]);
    });

    it("n° 3 : un vrai pas de côté (au-delà du seuil) entre deux lignes reste une marche", () => {
      const s = setup({ core: wasmCore!, grid: rowsGrid(), touch: true });
      glide(s.tool, 1, [[40, 40], [40, 120], [100, 120], [100, 200]]);
      s.tool.finish();
      expect(verts(s.lines()[0])).toEqual([[40, 40], [40, 120], [100, 120], [100, 200]]);
    });

    it("n° 4 : fermeture au pointeur à moins de 12 px du premier sommet (24 px au doigt), halo compris ; le point posé devient exactement le premier", () => {
      const m = setup({ core: wasmCore!, grid: rowsGrid() });
      glide(m.tool, 1, [[40, 40], [160, 40], [160, 120], [43, 120], [43, 41]], null);
      expect(m.tool.live().overlay?.trace?.halo).toEqual({ x: 40, y: 40 });
      m.tool.close(1, "end");
      expect(m.tool.drafting()).toBe(false);
      const [l] = m.lines();
      expect(l?.shape.polygon).toBe(true);
      expect(verts(l)).toEqual([[40, 40], [160, 40], [160, 120], [40, 120]]);
      const t = setup({ core: wasmCore!, grid: rowsGrid(), touch: true });
      for (const [i, [x, y]] of ([[40, 40], [160, 40], [100, 120], [58, 44]] as const).entries()) tap(t.tool, i + 1, x, y);
      expect(t.tool.drafting()).toBe(false);
      const [c] = t.lines();
      expect(c?.shape.polygon).toBe(true);
      expect(verts(c)).toEqual([[40, 40], [160, 40], [100, 120]]);
      const far = setup({ core: wasmCore!, grid: rowsGrid() });
      for (const [i, [x, y]] of ([[40, 40], [160, 40], [100, 120], [58, 44]] as const).entries()) tap(far.tool, i + 1, x, y);
      expect(far.tool.drafting()).toBe(true); // souris : 18 px, hors de portée
    });
  });
});
