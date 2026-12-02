// OI68 (T4) : le moteur et le Cadre — touche W, Cadre A4 au centre de la vue, une étape d'annulation.
import { describe, expect, it } from "vitest";
import type { Change } from "../core/api";
import { realCore } from "../test-support/real-core";
import type { FrameLoopDeps } from "../proto/frame-loop";
import { screenToWorld, worldToScreen } from "./camera";
import { createEngine } from "./engine";
import { frameTemplateFor } from "./frame-template";
import { FRAME_NAME_PX } from "./frames";
import { createFrameTool } from "./tools/frame";
import type { KeyLike } from "./input/keys";
import type { GestureTool, SelectionTool, ToolContext } from "./tools/tool";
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
  flush(): void {
    const q = [...this.queue.entries()];
    this.queue.clear();
    for (const [, cb] of q) cb(0);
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
  const doc = realCore.blank();
  const engine = createEngine({
    doc,
    renderer,
    frames: new Frames(),
    tools: { pen: idle, eraser: idle, frame: (ctx) => createFrameTool(ctx), select: () => fakeSelect() },
    frameTemplate: () => frameTemplateFor(realCore),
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
  it("OI68 page Infini : Ajuster la page cadre aussi un cadre seul (frameAwareBounds), même loin de l'origine", () => {
    const { doc, engine } = setup();
    expect(engine.setPageMode("infinite")).toBe(true);
    const id = engine.placeA4("landscape");
    expect(id).not.toBeNull();
    doc.apply({ type: "Transform", ids: [id!], matrix: [1, 0, 0, 1, 20000, 15000] });
    const f = engine.state().frames![0]!.rect;
    expect(f.x0).toBeGreaterThan(10000);
    engine.fitPage();
    const [x0, y0] = worldToScreen(engine.camera(), f.x0, f.y0);
    const [x1, y1] = worldToScreen(engine.camera(), f.x1, f.y1);
    for (const x of [x0, x1]) expect(x).toBeGreaterThanOrEqual(-1), expect(x).toBeLessThanOrEqual(1281);
    for (const y of [y0, y1]) expect(y).toBeGreaterThanOrEqual(-1), expect(y).toBeLessThanOrEqual(721);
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

/** Boîte monde de la vue (`w` × `h` px d'écran) sous la caméra du moteur. */
function viewBox(engine: ReturnType<typeof setup>["engine"], w: number, h: number) {
  const [x0, y0] = screenToWorld(engine.camera(), 0, 0);
  const [x1, y1] = screenToWorld(engine.camera(), w, h);
  return { x0, y0, x1, y1 };
}

// Essai navigateur (défaut 1) : un A4 à taille réelle sortait de la vue, son nom avec. Décision : le A4 tient dans la vue
// (80 % de sa plus petite dimension), proportions A4 exactes, toujours reconnu A4 (sa taille propre reste 210 × 297).
describe("OI68 Cadre A4 à l'échelle de la vue", () => {
  for (const [W, H] of [[1280, 720], [820, 1180]] as const) {
    for (const o of ["portrait", "landscape"] as const) {
      it(`OI68 Cadre A4 ${o} dans une vue ${W} × ${H} : tient dans 80 % de la vue, centré, rapport A4 exact, reconnu A4`, () => {
        const { engine } = setup();
        engine.resize(W, H, 1);
        expect(engine.placeA4(o)).not.toBeNull();
        const f = engine.state().frames![0]!;
        const v = viewBox(engine, W, H);
        const vw = v.x1 - v.x0;
        const vh = v.y1 - v.y0;
        const fw = f.rect.x1 - f.rect.x0;
        const fh = f.rect.y1 - f.rect.y0;
        expect(fw / fh).toBeCloseTo(o === "portrait" ? 210 / 297 : 297 / 210, 9);
        expect(fw).toBeLessThanOrEqual(0.8 * vw + 1e-6);
        expect(fh).toBeLessThanOrEqual(0.8 * vh + 1e-6);
        expect(Math.max(fw / (0.8 * vw), fh / (0.8 * vh))).toBeCloseTo(1, 6);
        expect((f.rect.x0 + f.rect.x1) / 2).toBeCloseTo((v.x0 + v.x1) / 2, 6);
        expect((f.rect.y0 + f.rect.y1) / 2).toBeCloseTo((v.y0 + v.y1) / 2, 6);
        expect(f.a4).toBe(o);
      });
    }
  }
});

// Essai navigateur (défaut 2) : après un A4, l'outil repassait en Sélection. Décision : l'outil Cadre reste, le cadre posé
// est choisi (comme après un cadre dessiné).
describe("OI68 Cadre A4 : l'outil Cadre reste choisi", () => {
  it("OI68 Entrée puis Maj+Entrée : l'outil Cadre reste, chaque cadre posé est choisi", () => {
    const { engine } = setup();
    engine.key(key("w"));
    expect(engine.key(key("Enter"))).toBe(true);
    let s = engine.state();
    expect(s.tool).toBe("frame");
    expect(s.selection).toEqual([s.frames![0]!.id]);
    expect(engine.key(key("Enter", { shiftKey: true }))).toBe(true);
    s = engine.state();
    expect(s.tool).toBe("frame");
    expect(s.frames).toHaveLength(2);
    expect(s.selection).toEqual([s.frames![1]!.id]);
  });
  it("OI68 bouton « Cadre A4 portrait » : l'outil Cadre reste, le cadre posé est choisi", () => {
    const { engine } = setup();
    engine.key(key("w"));
    const id = engine.placeA4("portrait");
    expect(engine.state().tool).toBe("frame");
    expect(engine.state().selection).toEqual([id]);
  });
});

// Essai navigateur (défaut 4) : le double toucher sur le nom n'ouvrait pas le champ. La barre de l'élément se pose 8 px
// au-dessus de la sélection et de ses zones gardées (`placeObjectBar`) ; la bande du nom n'en était pas : la barre la
// couvrait, le second toucher tombait sur la barre.
describe("OI68 barre de l'élément et bande du nom", () => {
  it("OI68 cadre choisi : la bande du nom est une zone gardée (selectionKeepOut)", () => {
    const { engine } = setup();
    engine.placeA4("portrait");
    const f = engine.state().frames![0]!.rect;
    const [x0, y0] = worldToScreen(engine.camera(), f.x0, f.y0);
    const [x1] = worldToScreen(engine.camera(), f.x1, f.y0);
    const keep = engine.selectionKeepOut();
    const band = keep.some((r) => r.x <= x0 + 1e-6 && r.x + r.w >= x1 - 1e-6 && r.y <= y0 - FRAME_NAME_PX + 1e-6 && r.y + r.h >= y0 - 1e-6);
    expect(band).toBe(true);
  });
  it("OI68 cadre choisi seul : selectionBounds est le rectangle du cadre (D39), la barre de l'élément a une place", () => {
    const { engine } = setup();
    engine.placeA4("portrait");
    const s = engine.state();
    expect(s.selection).toHaveLength(1);
    expect(s.selectionBounds).toEqual(s.frames![0]!.rect);
  });
});

/** OI68 (T5) : même moteur, la fausse sélection gardée pour la poser à la main. */
function setupSel() {
  const doc = realCore.blank();
  let sel: SelectionTool = fakeSelect();
  let toolCtx: ToolContext | null = null;
  const engine = createEngine({
    doc,
    renderer,
    frames: new Frames(),
    tools: { pen: idle, eraser: idle, frame: (ctx) => createFrameTool(ctx), select: (c) => ((toolCtx = c), (sel = fakeSelect())) },
    frameTemplate: () => frameTemplateFor(realCore),
  });
  engine.resize(1280, 720, 1);
  const page = engine.state().page;
  const rectIn = (r: { x0: number; y0: number; x1: number; y1: number }): string => {
    const cx = (r.x0 + r.x1) / 2;
    const cy = (r.y0 + r.y1) / 2;
    return engine.run({ type: "AddShape", page, shape: "rect", x0: cx - 20, y0: cy - 20, x1: cx + 20, y1: cy + 20, style: { color: "#000000", width: 4 }, fill: null })?.ids[0] ?? "";
  };
  return { doc, engine, page, rectIn, select: (ids: readonly string[]) => sel.setSelection(ids), ctx: () => toolCtx! };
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

describe("OI68 moteur : mettre dans un cadre, retirer, renommer (T7)", () => {
  const shape = (engine: ReturnType<typeof setupSel>["engine"], page: string, x: number, y = 0): string =>
    engine.run({ type: "AddShape", page, shape: "rect", x0: x, y0: y, x1: x + 40, y1: y + 40, style: { color: "#000000", width: 4 }, fill: null })?.ids[0] ?? "";

  it("OI68 wrapInFrame : un cadre entoure 3 formes (+32), une étape, Ctrl+Z l'efface", () => {
    const { doc, engine, page, select } = setupSel();
    const ids = [shape(engine, page, 0), shape(engine, page, 100, 10), shape(engine, page, 50, 200)];
    select(ids);
    expect(engine.state().canWrap).toBe(true);
    const v = doc.version();
    const id = engine.wrapInFrame();
    expect(id).not.toBeNull();
    const f = engine.state().frames!;
    expect(f).toHaveLength(1);
    const bb = doc.bounds(ids)!;
    expect(f[0]!.rect).toEqual({ x0: bb.x0 - 32, y0: bb.y0 - 32, x1: bb.x1 + 32, y1: bb.y1 + 32 });
    expect(engine.state().selection).toEqual([id]);
    expect(doc.version()).toBeGreaterThan(v);
    engine.undo();
    expect(engine.state().frames ?? []).toHaveLength(0);
    expect(doc.elementIds(page)).toEqual(ids);
  });

  it("OI68 wrapInFrame sur cadres seuls : null", () => {
    const { engine, select } = setupSel();
    const a = engine.placeA4("portrait")!;
    select([a]);
    expect(engine.state().canWrap).toBe(false);
    expect(engine.wrapInFrame()).toBeNull();
    expect(engine.state().frames).toHaveLength(1);
  });

  it("OI68 wrapInFrame refusé s'il ferait chevaucher un cadre : avis, rien d'écrit", () => {
    const { doc, engine, page, select } = setupSel();
    const a = engine.placeA4("portrait")!;
    const fr = engine.state().frames![0]!.rect;
    const r = shape(engine, page, fr.x1 + 5, (fr.y0 + fr.y1) / 2);
    select([r]);
    const v = doc.version();
    expect(engine.wrapInFrame()).toBeNull();
    expect(doc.version()).toBe(v);
    expect(engine.state().error).toBe("Deux cadres ne peuvent pas se chevaucher.");
    expect(engine.state().frames!.map((f) => f.id)).toEqual([a]);
  });

  it("OI68 unwrapFromFrame : la forme passe à droite du cadre, n'est plus membre", () => {
    const { doc, engine, page, rectIn, select } = setupSel();
    engine.placeA4("portrait");
    const f = engine.state().frames![0]!;
    const r = rectIn(f.rect);
    select([r]);
    expect(engine.state().inFrame).toBe(true);
    expect(engine.unwrapFromFrame()).toBe(true);
    const b = doc.bounds([r])!;
    expect(b.x0).toBeGreaterThanOrEqual(f.rect.x1);
    expect(engine.state().inFrame).toBe(false);
    expect(doc.elementIds(page)).toContain(r);
    engine.undo();
    expect(doc.bounds([r])!.x0).toBeLessThan(f.rect.x1);
  });

  it("OI68 unwrapFromFrame sans membre choisi : faux, rien d'écrit", () => {
    const { doc, engine, page, select } = setupSel();
    const r = shape(engine, page, 9000);
    select([r]);
    const v = doc.version();
    expect(engine.unwrapFromFrame()).toBe(false);
    expect(doc.version()).toBe(v);
  });

  it("OI68 Entrée sur un cadre seul ouvre frameNaming ; renameFrame(« Fractions ») : une étape", () => {
    const { doc, engine, select } = setupSel();
    const a = engine.placeA4("portrait")!;
    select([a]);
    engine.setTool("select");
    select([a]);
    expect(engine.state().frameSelected).toBe(true);
    expect(engine.key(key("Enter"))).toBe(true);
    const n = engine.state().frameNaming;
    expect(n?.id).toBe(a);
    expect(n?.label).toBe("Diapo 1");
    const v = doc.version();
    expect(engine.renameFrame(a, "Fractions\ndu jour")).toBe(true);
    expect(engine.state().frames![0]!.label).toBe("Fractions du jour");
    expect(engine.state().frameNaming ?? null).toBeNull();
    expect(doc.version()).toBe(v + 1);
    engine.undo();
    expect(engine.state().frames![0]!.label).toBe("Diapo 1");
  });

  it("OI68 renameFrame vide : retour au nom automatique ; inchangé : aucune étape", () => {
    const { doc, engine } = setupSel();
    const a = engine.placeA4("portrait")!;
    engine.renameFrame(a, "Fractions");
    expect(engine.renameFrame(a, "")).toBe(true);
    expect(engine.state().frames![0]!.label).toBe("Diapo 1");
    const v = doc.version();
    expect(engine.renameFrame(a, "")).toBe(true);
    expect(doc.version()).toBe(v);
  });

  it("OI68 double toucher sur le nom (editText) ouvre frameNaming ; closeFrameName le ferme sans écrire", () => {
    const { doc, engine, ctx } = setupSel();
    const a = engine.placeA4("portrait")!;
    ctx().editText?.(a);
    expect(engine.state().frameNaming?.id).toBe(a);
    const v = doc.version();
    engine.closeFrameName();
    expect(engine.state().frameNaming ?? null).toBeNull();
    expect(doc.version()).toBe(v);
  });

  it("OI68 frameNaming : le point d'écran suit le coin haut gauche du cadre", () => {
    const { engine, select } = setupSel();
    const a = engine.placeA4("portrait")!;
    select([a]);
    expect(engine.openFrameName()).toBe(true);
    const at = engine.state().frameNaming!.at;
    expect(Number.isFinite(at.x) && Number.isFinite(at.y)).toBe(true);
  });
});

describe("OI68 moteur : copie d'un cadre vide et ordre au clavier (T7)", () => {
  it("OI68 dupliquer un cadre SANS membre : accepté, copie à droite, Ctrl+Z la retire", () => {
    const { engine, select } = setupSel();
    const a = engine.placeA4("portrait")!;
    select([a]);
    expect(engine.duplicateSelection()).toBe(true);
    const f = engine.state().frames!;
    expect(f).toHaveLength(2);
    expect(f[1]!.rect.x0).toBeGreaterThanOrEqual(f[0]!.rect.x1);
    engine.undo();
    expect(engine.state().frames).toHaveLength(1);
  });

  it("OI68 Ctrl+Maj+↑ sur un cadre : dernier des diapos, toujours sous le contenu ; Ctrl+Maj+↓ : première", () => {
    const { doc, engine, page, rectIn, select } = setupSel();
    const a = engine.placeA4("portrait")!;
    const b = engine.placeA4("portrait")!;
    const r = rectIn(engine.state().frames![0]!.rect);
    expect(doc.elementIds(page)).toEqual([a, b, r]);
    select([a]);
    expect(engine.key(key("ArrowUp", { ctrlKey: true, shiftKey: true }))).toBe(true);
    expect(doc.elementIds(page)).toEqual([b, a, r]);
    select([a]);
    expect(engine.key(key("ArrowDown", { ctrlKey: true, shiftKey: true }))).toBe(true);
    expect(doc.elementIds(page)).toEqual([a, b, r]);
  });
});

describe("OI68 moteur : présentation des cadres (T10)", () => {
  function capture() {
    const drawn: Array<Parameters<Renderer["drawScene"]>[3]> = [];
    const rec = { ...renderer, drawScene: (_p: unknown, _c: unknown, _h: unknown, o: Parameters<Renderer["drawScene"]>[3]) => void drawn.push(o) } as unknown as Renderer;
    const doc = realCore.blank();
    const frames = new Frames();
    const engine = createEngine({ doc, renderer: rec, frames, tools: { pen: idle, eraser: idle, frame: (ctx) => createFrameTool(ctx), select: () => fakeSelect() }, frameTemplate: () => frameTemplateFor(realCore) });
    engine.resize(1280, 720, 1);
    return { engine, drawn, tick: () => frames.flush() };
  }
  it("OI68 presentFrame(true, id) : overlay framesHidden et frameMask = rect ; false : retiré", () => {
    const { engine, drawn, tick } = capture();
    const id = engine.placeA4("portrait")!;
    const rect = engine.slideFrames().find((f) => f.id === id)!.rect;
    engine.presentFrame(true, id);
    tick();
    const last = drawn[drawn.length - 1];
    expect(last?.framesHidden).toBe(true);
    expect(last?.frameMask).toEqual(rect);
    engine.presentFrame(false, null);
    tick();
    const after = drawn[drawn.length - 1];
    expect(after?.framesHidden).toBeUndefined();
    expect(after?.frameMask ?? null).toBeNull();
  });
  it("OI68 slideFrames() : cadres de la page montrée dans l'ordre ; fitBounds(rect) ajuste la caméra", () => {
    const { engine } = capture();
    engine.placeA4("portrait");
    engine.placeA4("landscape");
    expect(engine.slideFrames().map((f) => f.label)).toEqual(["Diapo 1", "Diapo 2"]);
    const r = engine.slideFrames()[1]!.rect;
    engine.fitBounds(r);
    const c = engine.camera();
    const w = (r.x1 - r.x0) * c.zoom;
    const h = (r.y1 - r.y0) * c.zoom;
    expect(Math.max(w / 1280, h / 720)).toBeGreaterThan(0.5);
    expect(w).toBeLessThanOrEqual(1280);
    expect(h).toBeLessThanOrEqual(720);
    expect(c.tx + r.x0 * c.zoom).toBeCloseTo(1280 - (c.tx + r.x1 * c.zoom), 3);
  });
});
