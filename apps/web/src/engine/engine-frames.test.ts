// OI68 (T4) : le moteur et le Cadre — touche W, Cadre A4 au centre de la vue, une étape d'annulation.
import { describe, expect, it } from "vitest";
import type { Change } from "../core/api";
import { fakeCore } from "../core/fake-core";
import type { FrameLoopDeps } from "../proto/frame-loop";
import { createEngine } from "./engine";
import { frameTemplateFor } from "./frame-template";
import { createFrameTool } from "./tools/frame";
import type { KeyLike } from "./input/keys";
import type { GestureTool, SelectionTool } from "./tools/tool";
import type { Renderer } from "./render/renderer";

class Frames implements FrameLoopDeps {
  private next = 1;
  private readonly queue = new Map<number, (ts: number) => void>();
  requestFrame(cb: (ts: number) => void): number {
    const id = this.next++;
    this.queue.set(id, cb);
    return id;
  }
  cancelFrame(id: number): void {
    this.queue.delete(id);
  }
  now(): number {
    return 0;
  }
}
const renderer: Renderer = {
  drawScene() {},
  drawLive() {},
  resize() {},
  invalidate(_c: Change) {},
  setGridPreview() {},
  setImagePreview() {},
  colorAt: () => null,
} as unknown as Renderer;

const key = (k: string, mods: Partial<KeyLike> = {}): KeyLike => ({ key: k, ctrlKey: false, metaKey: false, shiftKey: false, altKey: false, isComposing: false, target: null, ...mods });
const idle = (): GestureTool => ({ begin() {}, extend() {}, frame() {}, close() {}, live: () => ({ strokes: [], erasers: [], hidden: new Set<string>() }), active: () => false, removeLast: () => false, finish() {}, showCursor() {} }) as unknown as GestureTool;

/** Sélection minimale : elle garde les identifiants posés (la vraie vit dans `tools/select.ts`). */
function fakeSelect(): SelectionTool {
  let ids: readonly string[] = [];
  return { ...idle(), selection: () => ids, setSelection: (v: readonly string[]) => void (ids = v), prune() {} } as unknown as SelectionTool;
}

function setup() {
  const doc = fakeCore.blank();
  const engine = createEngine({
    doc,
    renderer,
    frames: new Frames(),
    tools: { pen: idle, eraser: idle, frame: (ctx) => createFrameTool(ctx), select: () => fakeSelect() },
    frameTemplate: () => frameTemplateFor(fakeCore),
  });
  engine.resize(1280, 720, 1);
  return { doc, engine };
}

describe("OI68 moteur : outil Cadre", () => {
  it("OI68 W choisit le Cadre", () => {
    const { engine } = setup();
    expect(engine.key(key("w"))).toBe(true);
    expect(engine.state().tool).toBe("frame");
  });
  it("OI68 placeA4(portrait) : un cadre A4 au centre de la vue, choisi, state().frames[0].label === « Diapo 1 »", () => {
    const { doc, engine } = setup();
    const id = engine.placeA4("portrait");
    expect(id).not.toBeNull();
    const s = engine.state();
    expect(s.frames).toHaveLength(1);
    expect(s.frames?.[0]?.label).toBe("Diapo 1");
    expect(s.frames?.[0]?.a4).toBe("portrait");
    expect(s.selection).toEqual([id]);
    const r = s.frames![0]!.rect;
    expect(r.y1 - r.y0).toBeGreaterThan(r.x1 - r.x0);
    expect(doc.elementIdsOfKind(s.page, "frame")).toHaveLength(1);
  });
  it("OI68 Ctrl+Z une fois retire le cadre posé", () => {
    const { doc, engine } = setup();
    engine.placeA4("landscape");
    expect(engine.state().frames).toHaveLength(1);
    engine.undo();
    expect(engine.state().frames ?? []).toHaveLength(0);
    expect(doc.elementIdsOfKind(engine.state().page, "frame")).toHaveLength(0);
  });
  it("OI68 placeA4 deux fois : le second à droite du premier, sans chevauchement", () => {
    const { engine } = setup();
    engine.placeA4("portrait");
    engine.placeA4("portrait");
    const f = engine.state().frames!;
    expect(f).toHaveLength(2);
    expect(f[1]!.rect.x0).toBeGreaterThanOrEqual(f[0]!.rect.x1);
    expect(f[1]!.label).toBe("Diapo 2");
  });
});

/** OI68 (T5) : même moteur, la fausse sélection gardée pour la poser à la main. */
function setupSel() {
  const doc = fakeCore.blank();
  let sel: SelectionTool = fakeSelect();
  const engine = createEngine({
    doc,
    renderer,
    frames: new Frames(),
    tools: { pen: idle, eraser: idle, frame: (ctx) => createFrameTool(ctx), select: () => (sel = fakeSelect()) },
    frameTemplate: () => frameTemplateFor(fakeCore),
  });
  engine.resize(1280, 720, 1);
  const page = engine.state().page;
  const rectIn = (r: { x0: number; y0: number; x1: number; y1: number }): string => {
    const cx = (r.x0 + r.x1) / 2;
    const cy = (r.y0 + r.y1) / 2;
    return engine.run({ type: "AddShape", page, shape: "rect", x0: cx - 20, y0: cy - 20, x1: cx + 20, y1: cy + 20, style: { color: "#000000", width: 4 }, fill: null })?.ids[0] ?? "";
  };
  return { doc, engine, page, rectIn, select: (ids: readonly string[]) => sel.setSelection(ids) };
}

describe("OI68 moteur : sélection, ordre et copie des cadres (T5)", () => {
  it("OI68 Ctrl+↑ sur Diapo 1 : elle devient Diapo 2 (un Restack) ; au bout : touche prise, rien", () => {
    const { doc, engine, page, rectIn, select } = setupSel();
    const a = engine.placeA4("portrait")!;
    const b = engine.placeA4("portrait")!;
    const r = rectIn(engine.state().frames![0]!.rect);
    expect(doc.elementIds(page)).toEqual([a, b, r]);
    select([a]);
    expect(engine.key(key("ArrowUp", { ctrlKey: true }))).toBe(true);
    // Un cran parmi les cadres : au-dessus de b, toujours sous le contenu (D6).
    expect(doc.elementIds(page)).toEqual([b, a, r]);
    expect(engine.state().frames!.map((f) => f.id)).toEqual([b, a]);
    expect(engine.state().frames![1]!.label).toBe("Diapo 2");
    const v = doc.version();
    expect(engine.key(key("ArrowUp", { ctrlKey: true }))).toBe(true);
    expect(doc.version()).toBe(v);
    expect(doc.elementIds(page)).toEqual([b, a, r]);
  });

  it("OI68 duplication d'un cadre : un lot, copie à droite du dernier cadre, ses formes copiées, Ctrl+Z une fois tout retiré", () => {
    const { doc, engine, page, rectIn, select } = setupSel();
    const a = engine.placeA4("portrait")!;
    rectIn(engine.state().frames![0]!.rect);
    expect(doc.elementIds(page)).toHaveLength(2);
    select([a]);
    expect(engine.duplicateSelection()).toBe(true);
    const f = engine.state().frames!;
    expect(f).toHaveLength(2);
    expect(f[1]!.rect.x0).toBeGreaterThanOrEqual(f[0]!.rect.x1);
    expect(doc.elementIds(page)).toHaveLength(4);
    // D8 : la copie choisie est le cadre seul ; sa forme suit au glisser.
    expect(engine.state().selection).toEqual([f[1]!.id]);
    engine.undo();
    expect(engine.state().frames).toHaveLength(1);
    expect(doc.elementIds(page)).toHaveLength(2);
  });

  it("OI68 insertFragment d'un extrait de cadre sur lui-même : décalé, dernière diapo", () => {
    const { doc, engine, page, rectIn } = setupSel();
    const a = engine.placeA4("landscape")!;
    const r = rectIn(engine.state().frames![0]!.rect);
    const frag = doc.extract(page, [a, r]);
    try {
      const change = engine.insertFragment(frag, 0, 0);
      expect(change).not.toBeNull();
    } finally {
      frag.free();
    }
    const f = engine.state().frames!;
    expect(f).toHaveLength(2);
    expect(f[0]!.id).toBe(a);
    expect(f[1]!.label).toBe("Diapo 2");
    expect(f[1]!.rect.x0).toBeGreaterThanOrEqual(f[0]!.rect.x1);
    // La forme copiée suit son cadre : son centre tombe dans la copie.
    const ids = doc.elementIds(page);
    const copy = ids.find((id) => id !== a && id !== r && id !== f[1]!.id)!;
    const b = doc.bounds([copy])!;
    const cx = (b.x0 + b.x1) / 2;
    expect(cx).toBeGreaterThan(f[1]!.rect.x0);
    expect(cx).toBeLessThan(f[1]!.rect.x1);
    engine.undo();
    expect(doc.elementIds(page)).toEqual([a, r]);
  });

  it("OI68 selectionWithMembers : cadre + membres", () => {
    const { engine, rectIn, select } = setupSel();
    const a = engine.placeA4("portrait")!;
    const r = rectIn(engine.state().frames![0]!.rect);
    rectIn({ x0: 5000, y0: 5000, x1: 5100, y1: 5100 });
    select([a]);
    expect(engine.selectionWithMembers()).toEqual([a, r]);
    expect(engine.state().selection).toEqual([a]);
  });
});
