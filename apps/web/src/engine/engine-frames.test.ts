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
