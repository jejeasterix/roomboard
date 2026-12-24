// OS11 : ce que coûte un geste au moteur, avec les vrais outils et le vrai cœur : scènes peintes, éléments lus, états calculés.
// Et la règle « outil quitté » : rien de lui ne reste à l'écran.
import { describe, expect, it, vi } from "vitest";
import type { Change, CoreDocument, GridView, StrokeStyle } from "../core/api";
import { plainSpans } from "../core/rich-text";
import { realCore } from "../test-support/real-core";
import type { FrameLoopDeps } from "../proto/frame-loop";
import { worldToScreen, type Camera } from "./camera";
import { createEngine, type EngineDeps, type ToolFactories } from "./engine";
import type { DrawTool } from "./input/gesture";
import type { InputSample } from "./input/sampler";
import type { KeyLike } from "./input/keys";
import { linkBadgeBox } from "./render/link-badge";
import { isEmptyOverlay, type EditOverlay } from "./render/overlay";
import type { LiveLayer, PageView, Renderer } from "./render/renderer";
import { createEraserTool } from "./tools/eraser";
import { createFillTool } from "./tools/fill";
import { createFrameTool } from "./tools/frame";
import { createGridZoneTool } from "./tools/grid-zone";
import { createLaserTool } from "./tools/laser";
import { createMathsTool } from "./tools/maths";
import { createPenTool } from "./tools/pen";
import { createPointTool } from "./tools/point";
import { createPolygonTool } from "./tools/polygon";
import { createSelectTool } from "./tools/select";
import { createNoteTool, createShapeTool } from "./tools/shape";
import { createSolidsTool } from "./tools/solids";
import { createTableTool } from "./tools/table";
import { createTextTool, type TextEditorHost, type TextEditSession } from "./tools/text";
import { createTraceTool } from "./tools/trace";
import { MATHS_TOOL_IDS } from "./maths/kind";

const PEN: StrokeStyle = { color: "#000000", width: 4 };
const SQUARE_GRID: GridView = { visible: true, snap: true, above: false, levels: [{ kind: "squares", spacingX: 40, spacingY: 40, originX: 0, originY: 0, color: "#94a3b8", line: "solid", lineWidth: 1, snap: true, visible: true }] };

function setup(extra: Partial<EngineDeps> = {}, linkedShown?: () => { page: string; ids: readonly string[] } | null) {
  const core = realCore.blank();
  const reads: string[] = [];
  /** Le vrai cœur, qui note chaque élément lu et chaque collision. */
  const doc = new Proxy(core, {
    get(t, k) {
      const v = Reflect.get(t, k, t) as unknown;
      if (typeof v !== "function") return v;
      if (k === "element") return (id: string) => (reads.push(id), t.element(id));
      return (v as (...a: unknown[]) => unknown).bind(t);
    },
  }) as CoreDocument;
  let queue: ((t: number) => void)[] = [];
  const frames: FrameLoopDeps = { requestFrame: (cb) => queue.push(cb), cancelFrame: () => (queue = []), now: () => 0 };
  const scenes: { hidden: string[]; overlay: EditOverlay | undefined }[] = [];
  const lives: LiveLayer[] = [];
  const renderer: Renderer = {
    drawScene: (_p: PageView, _c: Camera, hidden, overlay) => void scenes.push({ hidden: [...hidden], overlay }),
    drawLive: (l) => void lives.push(l),
    resize: () => undefined,
    invalidate: (_c: Change) => undefined,
    setGridPreview: () => undefined,
    setImagePreview: () => undefined,
    ...(linkedShown === undefined ? {} : { linkedShown }),
  };
  const measure = (s: string, z: number): number => s.length * z * 0.6;
  const host: TextEditorHost & { text: string } = {
    text: "", open(s: TextEditSession) { host.text = s.initial; }, close() {}, value: () => host.text, spans: () => plainSpans(host.text), format: () => undefined, formatState: () => null,
  };
  const tools: ToolFactories = {
    pen: createPenTool,
    eraser: (ctx) => createEraserTool(ctx),
    select: (ctx) => createSelectTool(ctx),
    shape: createShapeTool,
    text: (ctx, style) => createTextTool(ctx, host, style, measure),
    table: (ctx, style) => createTableTool(ctx, host, { open() {}, close() {}, isOpen: () => false }, style, measure),
    fill: (ctx, color) => createFillTool(ctx, color, measure),
    laser: createLaserTool,
    trace: (ctx, style) => createTraceTool(ctx, style),
    point: (ctx, style) => createPointTool(ctx, style, measure),
    polygon: createPolygonTool,
    note: createNoteTool,
    frame: createFrameTool,
    gridZone: createGridZoneTool,
    solids: createSolidsTool,
    maths: (ctx, kind, opts) => createMathsTool(ctx, kind, opts, measure),
  };
  const engine = createEngine({ doc, renderer, frames, tools, ...extra });
  engine.resize(1280, 720, 1);
  const page = engine.state().page;
  /** Joue les images en attente jusqu'à l'arrêt de la boucle (dix au plus). */
  const paint = (): void => {
    for (let i = 0; i < 10 && queue.length > 0; i++) for (const cb of queue.splice(0)) cb(16);
  };
  const at = (x: number, y: number): InputSample => {
    const [sx, sy] = worldToScreen(engine.camera(), x, y);
    return { x: sx, y: sy, pressure: 0.5, tiltX: 0, tiltY: 0, t: 0 };
  };
  const stroke = (x: number, y: number): string => engine.run({ type: "CommitStroke", page, points: new Float32Array([x, y, 0.5, x + 40, y, 0.5, x + 80, y, 0.5]), style: PEN })?.ids[0] ?? "";
  const rect = (x: number, y: number): string => engine.run({ type: "AddShape", page, shape: "rect", x0: x, y0: y, x1: x + 100, y1: y + 80, style: PEN, fill: "#facc15" })?.ids[0] ?? "";
  return { core, engine, page, reads, scenes, lives, paint, at, stroke, rect };
}
const key = (k: string): KeyLike => ({ key: k, ctrlKey: false, metaKey: false, shiftKey: false, altKey: false, isComposing: false, target: null });

describe("OS11 : coût d'un geste au moteur", () => {
  it("E1-2, L2-6 : l'appui de la Sélection ne lit que l'élément touché, pas la page", () => {
    const s = setup({}, () => ({ page: s.page, ids: [] }));
    for (let i = 0; i < 40; i++) s.stroke(100 + (i % 8) * 120, 100 + Math.floor(i / 8) * 60);
    const target = s.stroke(200, 700);
    s.engine.setTool("select");
    s.paint();
    s.reads.length = 0;
    s.engine.sink.begin(1, "select", [s.at(240, 700)], "mouse");
    s.engine.sink.close(1, "end");
    expect(s.engine.state().selection).toEqual([target]);
    expect([...new Set(s.reads)]).toEqual([target]);
  });

  it("E1-2 : le badge d'un lien montré s'ouvre toujours ; la liste d'une autre page n'est pas crue", () => {
    const openLink = vi.fn();
    let shown: { page: string; ids: readonly string[] } | null = null;
    const s = setup({ openLink }, () => shown);
    const a = s.rect(300, 300);
    s.engine.setTool("select");
    s.engine.select([a]);
    s.engine.setLink("https://example.org");
    const badge = linkBadgeBox(s.core.bounds([a])!, s.engine.camera());
    const tap = (): void => {
      s.engine.sink.begin(1, "select", [{ x: badge.x + 8, y: badge.y + 8, pressure: 0.5, tiltX: 0, tiltY: 0, t: 0 }], "touch");
      s.engine.sink.close(1, "end");
    };
    shown = { page: s.page, ids: [a] };
    tap();
    shown = { page: "autre", ids: [] };
    tap();
    shown = null;
    tap();
    expect(openLink).toHaveBeenCalledTimes(3);
  });

  it("L2-6 : un groupe et ses membres restent pris entiers à l'appui", () => {
    const s = setup();
    const [a, b] = [s.rect(300, 300), s.rect(600, 300)];
    s.engine.select([a, b]);
    s.engine.group();
    s.engine.setTool("select");
    s.engine.select([]);
    s.engine.sink.begin(1, "select", [s.at(350, 340)], "mouse");
    s.engine.sink.close(1, "end");
    expect([...s.engine.state().selection].sort()).toEqual([a, b].sort());
  });

  it("E1-3 : page portrait : ni défilement ni pincement ne lisent la mise en page ; le haut changé est relu une fois", () => {
    let top = 100;
    const fitTop = vi.fn(() => top);
    const s = setup({ fitTop });
    s.engine.setPageMode("portrait");
    s.engine.pageScroll();
    fitTop.mockClear();
    s.engine.onCamera(() => void s.engine.pageScroll());
    for (let i = 0; i < 5; i++) s.engine.view.panBy(0, -20);
    for (let i = 0; i < 5; i++) s.engine.view.zoomAt(400, 300, 1.05);
    s.engine.wheel({ x: 10, y: 10, deltaX: 0, deltaY: 40, ctrlKey: false });
    expect(fitTop).not.toHaveBeenCalled();
    top = 40;
    s.engine.topChanged();
    expect(s.engine.pageScroll()?.top).toBe(40);
    top = 60;
    s.engine.resize(1280, 800, 1);
    expect(s.engine.pageScroll()?.top).toBe(60);
  });

  it("E1-4 : un abonné qui redemande l'état reçoit celui qui est émis ; après un changement, un état neuf", () => {
    const s = setup();
    const a = s.rect(300, 300);
    s.engine.setTool("select");
    const same: boolean[] = [];
    const off = s.engine.onState((e) => void same.push(s.engine.state() === e, s.engine.state() === e));
    s.engine.select([a]);
    expect(same.length).toBeGreaterThan(0);
    expect(same.every(Boolean)).toBe(true);
    off();
    expect(s.engine.state().selection).toEqual([a]);
    // Un abonné qui change la sélection : ceux d'après, et lui-même, lisent l'état neuf.
    let once = true;
    const seen: (readonly string[])[] = [];
    s.engine.onState(() => {
      if (!once) return;
      once = false;
      s.engine.select([]);
      seen.push(s.engine.state().selection);
    });
    s.engine.select([a]);
    expect(seen).toEqual([[]]);
  });

  it("U3-2 : sans angle montré, `angleMarks` ne lit rien", () => {
    const s = setup();
    s.stroke(100, 100);
    const ids = vi.spyOn(s.core, "elementIds");
    expect(s.engine.angleMarks()).toEqual([]);
    expect(ids).not.toHaveBeenCalled();
  });

  it("E2-4 : survol avec la Flèche : la scène n'est repeinte que si la cible change", () => {
    const s = setup();
    s.rect(300, 300);
    s.engine.setTool("arrow");
    s.paint();
    const over = (x: number, y: number): void => {
      const p = s.at(x, y);
      s.engine.hover(p.x, p.y);
      s.paint();
    };
    s.scenes.length = 0;
    for (let i = 0; i < 6; i++) over(900 + i * 10, 800);
    expect(s.scenes).toHaveLength(0);
    over(350, 340);
    expect(s.scenes).toHaveLength(1);
    expect(s.scenes[0]?.overlay?.bind).toBeTruthy();
    over(352, 341);
    expect(s.scenes).toHaveLength(1);
    over(900, 800);
    expect(s.scenes).toHaveLength(2);
    expect(s.scenes[1]?.overlay?.bind ?? null).toBeNull();
  });

  it("E3-4 : contact signalé : vrai du premier appui au dernier relâché, abandon de page compris", () => {
    const s = setup();
    const ends = vi.fn();
    s.engine.onContactEnd(ends);
    s.engine.sink.begin(1, "pen", [s.at(100, 100)], "pen");
    s.engine.sink.begin(2, "pen", [s.at(300, 100)], "pen");
    expect(s.engine.inContact()).toBe(true);
    s.engine.sink.close(1, "end");
    expect(ends).not.toHaveBeenCalled();
    s.engine.sink.close(2, "end");
    expect(ends).toHaveBeenCalledTimes(1);
    expect(s.engine.inContact()).toBe(false);
    s.engine.sink.begin(3, "pen", [s.at(100, 100)], "pen");
    s.engine.addPage();
    expect(s.engine.inContact()).toBe(false);
    expect(ends).toHaveBeenCalledTimes(2);
    // Page changée sans contact : rien ne vient de finir (le fond PDF de la page neuve n'attend pas).
    s.engine.prevPage();
    expect(ends).toHaveBeenCalledTimes(2);
  });
});

describe("OS11 : outil quitté, rien de lui ne reste à l'écran", () => {
  const TOOLS: readonly DrawTool[] = ["pen", "eraser", "select", "rect", "ellipse", "diamond", "line", "arrow", "table", "text", "fill", "laser", "trace", "point", "polygon", "sticky-note", "frame", "solids", "grid-zone", ...MATHS_TOOL_IDS];

  it.each(TOOLS)("%s : survolé, touché, manié au clavier, puis quitté pour le Stylo", (tool) => {
    const s = setup();
    s.rect(300, 300);
    s.engine.run({ type: "SetGrid", page: s.page, grid: SQUARE_GRID });
    s.engine.setTool(tool);
    const p = s.at(350, 340);
    s.engine.hover(p.x, p.y);
    s.paint();
    s.engine.sink.begin(1, tool, [p], "touch");
    s.paint();
    s.engine.sink.close(1, "end");
    s.paint();
    for (const k of ["ArrowRight", "ArrowDown", " "]) s.engine.key(key(k));
    s.paint();
    s.engine.setTool("pen");
    s.paint();
    const last = s.scenes.at(-1);
    expect(last?.hidden).toEqual([]);
    expect(isEmptyOverlay(last!.overlay!)).toBe(true);
    // Le laser et l'encre éphémère s'éteignent d'eux-mêmes ; aucun autre outil ne laisse de trace vive.
    if (tool !== "laser") expect(s.lives.at(-1)).toMatchObject({ strokes: [], erasers: [] });
  });
});
