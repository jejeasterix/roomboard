import { describe, expect, it, vi } from "vitest";
import type { Bounds, Change, Command, ElementView, StrokeStyle } from "../core/api";
import { rotationMatrix } from "../core/arrange";
import { BAD_COVER_MESSAGE } from "../core/api";
import type { Look, TextAlign } from "../core/look";
import { realCore } from "../test-support/real-core";
import { paramsOf, turnShown } from "../core/image-params";
import type { FrameLoopDeps } from "../proto/frame-loop";
import { fitFor, fitWidth, screenToWorld, worldToScreen, type Camera } from "./camera";
import { CoreLostError } from "../core/panic";
import { ACTING_MS, createEngine, ENGINE_FRAME_HISTORY, KEPT_STROKE_MESSAGE, NO_SHAPE_MESSAGE, pageShortcut, scrollShortcut, WHEEL_ZOOM_SPEED, type EngineDeps, type SolidHooks, type ToolFactories } from "./engine";
import { DEFAULT_ITEM_STYLE, type InkFade, type ItemStyle } from "./item-style";
import type { CloseReason } from "./input/gesture";
import type { KeyLike } from "./input/keys";
import { linkBadgeBox } from "./render/link-badge";
import type { InputSample } from "./input/sampler";
import { DEFAULT_CAMERA, type ModelCamera } from "./render/model-frames";
import { EMPTY_OVERLAY, type EditOverlay } from "./render/overlay";
import type { GridPreview, ImagePreview, LiveLayer, PageView, Renderer } from "./render/renderer";
import { DEFAULT_TEXT_SIZE, type TextSpacing } from "./text-layout";
import { stageTags } from "../app/stage-tags";
import { createEraserTool } from "./tools/eraser";
import { createFillTool } from "./tools/fill";
import { createPointTool } from "./tools/point";
import type { PolygonOpts } from "./tools/polygon";
import type { MathsTool, PolygonTool } from "./tools/tool";
import { shadeCounts, TIMES_TABLE } from "./maths/times-table";
import { composeInsert } from "./tools/compose";
import { BASE_TEN, BLOCK_COLORS, blockKind } from "./maths/base-ten";
import { cellLook } from "./table-geom";
import { DEFAULT_MATHS, unitsOf, type BlockKind, type MathsOpts, type MathsToolId } from "./maths/kind";
import { DEFAULT_ELASTIC } from "./elastic";
import { createChartLinks } from "../charts/chart-links";
import { createAssetStore } from "../core/asset-store";
import { defaultSolid, type SolidKind, type SolidSpec } from "./maths/solids";
import { createLaserTool } from "./tools/laser";
import { createPenTool } from "./tools/pen";
import { TRAITS } from "./straighten-traits";
import { createSelectTool } from "./tools/select";
import { FRAME_TEMPLATE_IDS, frameTemplateFor } from "./frame-template";
import { createGridZoneTool } from "./tools/grid-zone";
import { moveHandlePoint } from "./tools/handles";
import { createNoteTool, createShapeTool } from "./tools/shape";
import { worldPoints } from "./tools/line-points";
import type { TableCellState } from "./table-geom";
import { createTableTool, type TablePicker } from "./tools/table";
import { plainSpans } from "../core/rich-text";
import type { FormatState } from "./rich-edit";
import { createTextTool, type TextEditorHost, type TextEditSession, type TextStyle, type TextTool } from "./tools/text";
import { NO_LIVE, type GestureTool, type TableTool, type ToolContext } from "./tools/tool";
import { DEFAULT_PREFS } from "../instruments/model";
import { createInstrumentStore } from "../instruments/store";
import { scaleOf } from "../instruments/units";
import type { ActivityRef } from "../activities/activity-file";

class Frames implements FrameLoopDeps {
  private next = 1;
  private readonly queue = new Map<number, (ts: number) => void>();
  t = 0;
  requestFrame(cb: (ts: number) => void): number {
    const id = this.next++;
    this.queue.set(id, cb);
    return id;
  }
  cancelFrame(id: number): void {
    this.queue.delete(id);
  }
  now(): number {
    return this.t;
  }
  pending(): number {
    return this.queue.size;
  }
  tick(): void {
    this.t += 16;
    const cbs = [...this.queue.values()];
    this.queue.clear();
    for (const cb of cbs) cb(this.t);
  }
}

class FakeRenderer implements Renderer {
  readonly scenes: { page: PageView; camera: Camera; hidden: string[] }[] = [];
  readonly lives: LiveLayer[] = [];
  readonly sizes: number[][] = [];
  readonly changes: Change[] = [];
  readonly overlays: (EditOverlay | undefined)[] = [];
  drawScene(page: PageView, camera: Camera, hidden: ReadonlySet<string>, overlay?: EditOverlay): void {
    this.scenes.push({ page, camera, hidden: [...hidden] });
    this.overlays.push(overlay);
  }
  drawLive(live: LiveLayer): void {
    this.lives.push(live);
  }
  resize(width: number, height: number, dpr: number): void {
    this.sizes.push([width, height, dpr]);
  }
  invalidate(change: Change): void {
    this.changes.push(change);
  }
  repaints = 0;
  repaint(): void {
    this.repaints++;
  }
  mediaRepaints = 0;
  repaintMedia(): void {
    this.mediaRepaints++;
  }
  readonly previews: (GridPreview | null)[] = [];
  setGridPreview(p: GridPreview | null): void {
    this.previews.push(p);
  }
  readonly imagePreviews: (ImagePreview | null)[] = [];
  setImagePreview(p: ImagePreview | null): void {
    this.imagePreviews.push(p);
  }
  /** OG23 (T8) : couleur rendue à chaque lecture de la pipette, et points demandés. */
  color: string | null = "#abcdef";
  readonly asked: [number, number][] = [];
  colorAt(x: number, y: number): string | null {
    this.asked.push([x, y]);
    return this.color;
  }
}

const PEN: StrokeStyle = { color: "#000000", width: 4 };
const sample: InputSample = { x: 1, y: 2, pressure: 0.5, tiltX: 0, tiltY: 0, t: 0 };

interface FakeTool extends GestureTool {
  hide(ids: string[]): void;
}

/** Faux outil : journalise ; le faux stylo écrit un trait au relâché "end" (comme T21). */
function fakeTool(name: "pen" | "eraser", log: string[], ctx: ToolContext): FakeTool {
  const active = new Set<number>();
  let hidden: ReadonlySet<string> = new Set<string>();
  return {
    hide(ids) {
      hidden = new Set(ids);
    },
    begin(id) {
      active.add(id);
      log.push(`${name}.begin ${id}`);
    },
    extend(id) {
      log.push(`${name}.extend ${id}`);
    },
    frame() {
      log.push(`${name}.frame`);
    },
    close(id: number, how: CloseReason) {
      active.delete(id);
      log.push(`${name}.close ${id} ${how}`);
      if (name === "pen" && how === "end") {
        ctx.run({ type: "CommitStroke", page: ctx.page(), points: new Float32Array([10, 10, 0.5, 20, 20, 0.5]), style: PEN });
      }
    },
    live: () => ({ strokes: [], erasers: [], hidden }),
    active: () => active.size > 0,
  };
}

function setup(extra: Pick<EngineDeps, "fitTop" | "fitRooms" | "pageMode" | "charts"> = {}) {
  const doc = realCore.blank();
  const frames = new Frames();
  const renderer = new FakeRenderer();
  const log: string[] = [];
  const made = new Map<string, FakeTool>();
  const tools: ToolFactories = {
    pen: (ctx) => {
      const t = fakeTool("pen", log, ctx);
      made.set("pen", t);
      return t;
    },
    eraser: (ctx) => {
      const t = fakeTool("eraser", log, ctx);
      made.set("eraser", t);
      return t;
    },
  };
  const engine = createEngine({ doc, renderer, frames, tools, ...extra });
  const tool = (n: string): FakeTool => {
    const t = made.get(n);
    if (!t) throw new Error(`outil absent : ${n}`);
    return t;
  };
  return { doc, frames, renderer, log, engine, tool };
}

const key = (k: string, mods: Partial<Omit<KeyLike, "key">> = {}): KeyLike => ({
  key: k,
  ctrlKey: false,
  metaKey: false,
  shiftKey: false,
  altKey: false,
  isComposing: false,
  target: null,
  ...mods,
});

describe("createEngine", () => {
  it("OG41 gomme : un annuler rend traits et objets (D5, effet de bord 3)", () => {
    const doc = realCore.blank();
    const frames = new Frames();
    const engine = createEngine({ doc, renderer: new FakeRenderer(), frames, tools: { pen: (ctx) => fakeTool("pen", [], ctx), eraser: (ctx) => createEraserTool(ctx) } });
    engine.resize(1280, 720, 1);
    const page = engine.state().page;
    const rect = engine.run({ type: "AddShape", page, shape: "rect", x0: 100, y0: 100, x1: 300, y1: 200, style: PEN, fill: "#facc15" })?.ids[0] ?? "";
    engine.run({ type: "CommitStroke", page, points: new Float32Array([400, 50, 0.5, 400, 150, 0.5, 400, 250, 0.5]), style: PEN });
    const cam = engine.camera();
    const at = (x: number, y: number): InputSample => {
      const [sx, sy] = worldToScreen(cam, x, y);
      return { x: sx, y: sy, pressure: 0.5, tiltX: 0, tiltY: 0, t: 0 };
    };
    engine.sink.begin(1, "eraser", [at(50, 150)]);
    engine.sink.extend(1, [at(450, 150)], []);
    engine.sink.close(1, "end");
    expect(doc.element(rect)).toBeNull();
    engine.undo();
    expect(doc.element(rect)?.kind).toBe("shape");
    expect(doc.elementIdsOfKind(page, "stroke")).toHaveLength(1);
    engine.redo();
    expect(doc.element(rect)).toBeNull();
  });

  it("OJ85 (déc. 4) : gomme « objet entier » — état publié, lu par la gomme ; un annuler rend le trait entier", () => {
    const doc = realCore.blank();
    const engine = createEngine({ doc, renderer: new FakeRenderer(), frames: new Frames(), tools: { pen: (ctx) => fakeTool("pen", [], ctx), eraser: (ctx) => createEraserTool(ctx) } });
    engine.resize(1280, 720, 1);
    expect(engine.state().eraserWhole).toBe(false);
    engine.setEraserWhole(true);
    expect(engine.state().eraserWhole).toBe(true);
    const page = engine.state().page;
    const line = engine.run({ type: "CommitStroke", page, points: new Float32Array([100, 150, 0.5, 400, 150, 0.5, 700, 150, 0.5]), style: PEN })?.ids[0] ?? "";
    const cam = engine.camera();
    const at = (x: number, y: number): InputSample => {
      const [sx, sy] = worldToScreen(cam, x, y);
      return { x: sx, y: sy, pressure: 0.5, tiltX: 0, tiltY: 0, t: 0 };
    };
    engine.sink.begin(1, "eraser", [at(400, 100)]);
    engine.sink.extend(1, [at(400, 200)], []);
    engine.sink.close(1, "end");
    expect(doc.elementIds(page)).toEqual([]);
    engine.undo();
    expect(doc.elementIds(page)).toEqual([line]);
    engine.setEraserWhole(false);
    expect(engine.state().eraserWhole).toBe(false);
  });

  it("OH16 S3 : Stylo réel, case cochée, rectangle tracé : rectangle ; Ctrl+Z : le trait revient ; Ctrl+Y : le rectangle ; second Ctrl+Z : rien", () => {
    const doc = realCore.blank();
    const engine = createEngine({ doc, renderer: new FakeRenderer(), frames: new Frames(), tools: { pen: createPenTool, eraser: (ctx) => createEraserTool(ctx) } });
    engine.resize(1280, 720, 1);
    engine.setItemStyle({ straighten: true });
    const page = engine.state().page;
    const cam = engine.camera();
    const pts = TRAITS.find((t) => t.id === "T06")?.points ?? [];
    const samples: InputSample[] = [];
    for (let i = 0; i + 1 < pts.length; i += 3) {
      const [x, y] = worldToScreen(cam, pts[i] ?? 0, pts[i + 1] ?? 0);
      samples.push({ x, y, pressure: 0.5, tiltX: 0, tiltY: 0, t: 0 });
    }
    engine.sink.begin(1, "pen", samples.slice(0, 1));
    engine.sink.extend(1, samples.slice(1), []);
    engine.sink.close(1, "end");
    const kinds = (): string[] => doc.elementIds(page).map((id) => doc.element(id)?.kind ?? "?");
    const shapeOf = (): string | undefined => {
      const v = doc.element(doc.elementIds(page)[0] ?? "");
      return v?.kind === "shape" ? v.shape.shape : undefined;
    };
    expect(kinds()).toEqual(["shape"]);
    expect(shapeOf()).toBe("rect");
    engine.undo();
    expect(kinds()).toEqual(["stroke"]);
    engine.redo();
    expect(kinds()).toEqual(["shape"]);
    expect(shapeOf()).toBe("rect");
    engine.undo();
    expect(kinds()).toEqual(["stroke"]);
    engine.undo();
    expect(kinds()).toEqual([]);
  });

  describe("OH16 Convertir en forme", () => {
    const ALT_SHIFT_F = key("Ï", { altKey: true, shiftKey: true, code: "KeyF" });
    function convertSetup() {
      const doc = realCore.blank();
      const engine = createEngine({ doc, renderer: new FakeRenderer(), frames: new Frames(), tools: { pen: createPenTool, eraser: (ctx) => createEraserTool(ctx), select: (ctx) => createSelectTool(ctx) } });
      engine.resize(1280, 720, 1);
      const page = engine.state().page;
      const trait = (id: string, dx = 0): string => {
        const pts = [...(TRAITS.find((t) => t.id === id)?.points ?? [])];
        for (let i = 0; i < pts.length; i += 3) pts[i] = (pts[i] ?? 0) + dx;
        return doc.apply({ type: "CommitStroke", page, points: new Float32Array(pts), style: PEN }).ids[0] ?? "";
      };
      const text = (): string =>
        doc.apply({ type: "SetText", page, id: null, x: 900, y: 600, content: "Texte", color: "#000000", size: 36, boxWidth: 200, boxHeight: 50 }).ids[0] ?? "";
      return { doc, engine, page, trait, text };
    }

    it("OH16 S4 : deux traits (rond T01, triangle T09) et un texte entre eux, choisis ensemble : une étape, ellipse et ligne fermée aux rangs des traits, texte à sa place ; un Ctrl+Z rend les deux traits", () => {
      const { doc, engine, page, trait, text } = convertSetup();
      const round = trait("T01");
      const words = text();
      const tri = trait("T09");
      const before = doc.elementIds(page);
      expect(before).toEqual([round, words, tri]);
      engine.select([round, tri]);
      expect(engine.state().toShape).toBe(true);
      expect(engine.convertToShapes()).toBe(2);
      const after = doc.elementIds(page);
      expect(after).toHaveLength(3);
      // Rangs gardés : la forme du rond en bas, le texte au milieu, la forme du triangle en haut.
      expect(after[1]).toBe(words);
      const low = doc.element(after[0] ?? "");
      const high = doc.element(after[2] ?? "");
      expect(low?.kind === "shape" ? low.shape.shape : low?.kind).toBe("ellipse");
      expect(high?.kind).toBe("shape");
      expect(high?.kind === "shape" ? high.shape.shape : "").not.toBe("ellipse");
      expect(doc.elementIdsOfKind(page, "stroke")).toEqual([]);
      expect(engine.state().error).toBeNull();
      // Une seule étape : un annuler rend les deux traits, avec leurs ids, à leurs rangs.
      engine.undo();
      expect(doc.elementIds(page)).toEqual(before);
    });

    it("OH16 S4 : spirale T17 choisie : Alt+Maj+F garde le trait, message « Aucune forme reconnue : le trait reste un trait. », toShape faux", () => {
      const { doc, engine, page, trait } = convertSetup();
      const spiral = trait("T17");
      engine.select([spiral]);
      expect(engine.state().toShape).toBe(false);
      const version = doc.version();
      expect(engine.key(ALT_SHIFT_F)).toBe(true);
      expect(doc.version()).toBe(version);
      expect(doc.elementIds(page)).toEqual([spiral]);
      expect(doc.element(spiral)?.kind).toBe("stroke");
      expect(NO_SHAPE_MESSAGE).toBe("Aucune forme reconnue : le trait reste un trait.");
      expect(engine.state().error).toBe(NO_SHAPE_MESSAGE);
    });

    it("OH16 S4 : carré tracé choisi : Alt+Maj+F : rectangle carré au même rang, sélection = la forme", () => {
      const { doc, engine, page, trait, text } = convertSetup();
      const square = trait("T05");
      const words = text();
      engine.select([square]);
      expect(engine.key(ALT_SHIFT_F)).toBe(true);
      const after = doc.elementIds(page);
      expect(after).toHaveLength(2);
      expect(after[1]).toBe(words);
      const shape = doc.element(after[0] ?? "");
      if (shape?.kind !== "shape") throw new Error("forme absente");
      expect(shape.shape.shape).toBe("rect");
      const b = doc.bounds([shape.id]);
      if (b === null) throw new Error("boîte absente");
      expect(Math.abs((b.x1 - b.x0) - (b.y1 - b.y0))).toBeLessThan(1);
      expect(engine.state().selection).toEqual([shape.id]);
    });

    it("OH16 convert : « Glisser une copie » du trait passe à la forme posée", () => {
      const { doc, engine, page, trait } = convertSetup();
      const round = trait("T01");
      doc.apply({ type: "SetStyle", ids: [round], patch: { dragCopy: true } });
      engine.select([round]);
      expect(engine.convertToShapes()).toBe(1);
      const shape = doc.element(doc.elementIds(page)[0] ?? "");
      expect(shape?.kind).toBe("shape");
      expect(shape?.look?.dragCopy).toBe(true);
      // Un triangle (ligne fermée, trois commandes) garde aussi le réglage.
      const tri = trait("T09", 600);
      doc.apply({ type: "SetStyle", ids: [tri], patch: { dragCopy: true } });
      engine.select([tri]);
      expect(engine.convertToShapes()).toBe(1);
      expect(doc.element(doc.elementIds(page)[1] ?? "")?.look?.dragCopy).toBe(true);
    });

    it("OH16 convert : Alt+Maj+F tenue (repeat) ne relance pas la conversion", () => {
      const { doc, engine, page, trait } = convertSetup();
      const round = trait("T01");
      engine.select([round]);
      const version = doc.version();
      engine.key(key("Ï", { altKey: true, shiftKey: true, code: "KeyF", repeat: true }));
      expect(doc.version()).toBe(version);
      expect(doc.element(doc.elementIds(page)[0] ?? "")?.kind).toBe("stroke");
    });

    it("OH16 convert : un rond agrandi ×2 (matrice d'échelle) donne une forme d'épaisseur double", () => {
      const { doc, engine, page, trait } = convertSetup();
      const round = trait("T01");
      doc.apply({ type: "Transform", ids: [round], matrix: [2, 0, 0, 2, 0, 0] });
      engine.select([round]);
      expect(engine.convertToShapes()).toBe(1);
      const shape = doc.element(doc.elementIds(page)[0] ?? "");
      if (shape?.kind !== "shape") throw new Error("forme absente");
      expect(shape.style.width).toBeCloseTo(PEN.width * 2, 3);
    });

    // Choix T3 : un trait d'un groupe, logé dans une case ou porteur d'un lien reste tel quel (le groupe se couperait, la
    // case ou le lien se perdraient), avec un message juste : jamais « Aucune forme reconnue » pour un carré reconnu.
    it("OH16 convert : groupe, case, lien gardés", () => {
      const grouped = convertSetup();
      const a = grouped.trait("T05");
      const b = grouped.trait("T05", 600);
      grouped.doc.apply({ type: "Group", ids: [a, b] });
      grouped.engine.select([a, b]);
      expect(grouped.engine.state().toShape).toBe(false);
      let version = grouped.doc.version();
      expect(grouped.engine.key(ALT_SHIFT_F)).toBe(true);
      expect(grouped.doc.version()).toBe(version);
      expect(grouped.doc.element(a)?.group).toBeDefined();
      expect(grouped.doc.element(b)?.group).toEqual(grouped.doc.element(a)?.group);
      expect(grouped.engine.state().error).toBe(KEPT_STROKE_MESSAGE);
      expect(KEPT_STROKE_MESSAGE).not.toBe(NO_SHAPE_MESSAGE);

      const celled = convertSetup();
      const table = celled.doc.apply({ type: "AddTable", page: celled.page, x: 0, y: 0, cols: 1, rows: 1, colWidth: 1900, rowHeight: 1000, color: "#000000", size: 36 }).ids[0] ?? "";
      const tv = celled.doc.element(table);
      if (tv?.kind !== "table") throw new Error("tableau absent");
      const inCell = celled.trait("T05");
      celled.doc.apply({ type: "PlaceInCell", ids: [inCell], matrix: [1, 0, 0, 1, 0, 0], cell: [table, tv.table.rows[0]!.id, tv.table.cols[0]!.id], sizes: [] });
      expect(celled.doc.element(inCell)?.cell).toBeDefined();
      celled.engine.select([inCell]);
      expect(celled.engine.state().toShape).toBe(false);
      version = celled.doc.version();
      expect(celled.engine.key(ALT_SHIFT_F)).toBe(true);
      expect(celled.doc.version()).toBe(version);
      expect(celled.doc.element(inCell)?.cell).toBeDefined();
      expect(celled.engine.state().error).toBe(KEPT_STROKE_MESSAGE);

      const linked = convertSetup();
      const withLink = linked.trait("T05");
      linked.doc.apply({ type: "SetStyle", ids: [withLink], patch: { link: "https://exemple.fr/" } });
      expect(linked.doc.element(withLink)?.look?.link).toBe("https://exemple.fr/");
      linked.engine.select([withLink]);
      expect(linked.engine.state().toShape).toBe(false);
      version = linked.doc.version();
      expect(linked.engine.key(ALT_SHIFT_F)).toBe(true);
      expect(linked.doc.version()).toBe(version);
      expect(linked.doc.element(withLink)?.kind).toBe("stroke");
      expect(linked.engine.state().error).toBe(KEPT_STROKE_MESSAGE);
    });

    it("OH16 toShape : faux avec un rectangle dans la sélection", () => {
      const { doc, engine, page, trait } = convertSetup();
      const square = trait("T05");
      const rect = doc.apply({ type: "AddShape", page, shape: "rect", x0: 1400, y0: 100, x1: 1600, y1: 300, style: PEN, fill: null }).ids[0] ?? "";
      engine.select([square]);
      expect(engine.state().toShape).toBe(true);
      engine.select([square, rect]);
      expect(engine.state().toShape).toBe(false);
      engine.select([]);
      expect(engine.state().toShape).toBe(false);
    });
  });

  it("OG41 gomme : un appui dans le vide n'écrit rien, ni version ni étape d'annulation (D38)", () => {
    const doc = realCore.blank();
    const engine = createEngine({ doc, renderer: new FakeRenderer(), frames: new Frames(), tools: { pen: (ctx) => fakeTool("pen", [], ctx), eraser: (ctx) => createEraserTool(ctx) } });
    engine.resize(1280, 720, 1);
    const version = doc.version();
    const canUndo = engine.state().canUndo;
    engine.sink.begin(1, "eraser", [{ x: 600, y: 300, pressure: 0.5, tiltX: 0, tiltY: 0, t: 0 }]);
    engine.sink.close(1, "end");
    expect(doc.version()).toBe(version);
    expect(engine.state().canUndo).toBe(canUndo);
    expect(doc.canUndo()).toBe(false);
  });

  it("redraw : une scène de plus à l'image suivante (bitmap arrivé)", () => {
    const { engine, frames, renderer } = setup();
    engine.resize(800, 600, 1);
    frames.tick();
    const n = renderer.scenes.length;
    engine.redraw();
    frames.tick();
    expect(renderer.scenes.length).toBe(n + 1);
  });

  it("démarre sur la première page : rien à annuler, aucune erreur, outil stylo", () => {
    const { doc, engine } = setup();
    expect(engine.state()).toMatchObject({
      tool: "pen",
      canUndo: false,
      canRedo: false,
      elementCount: 0,
      error: null,
    });
    expect(engine.state().page).toBe(doc.pageIds()[0]);
  });

  it("resize : rendu redimensionné, caméra ajustée à la page une seule fois", () => {
    const { engine, renderer } = setup();
    engine.resize(1280, 720, 2);
    const fitted = engine.camera();
    expect(fitted.zoom).toBeCloseTo(688 / 1080); // OT35 : page entière
    engine.view.panBy(10, 0);
    engine.resize(1000, 700, 2);
    expect(engine.camera().tx).toBeCloseTo(fitted.tx + 10);
    expect(renderer.sizes).toEqual([
      [1280, 720, 2],
      [1000, 700, 2],
    ]);
  });

  it("sink : le geste va à l'outil demandé par le routeur, la boucle d'image démarre", () => {
    const { engine, log, frames } = setup();
    engine.sink.begin(1, "eraser", [sample]);
    engine.sink.extend(1, [sample], []);
    expect(log).toEqual(["eraser.begin 1", "eraser.extend 1"]);
    expect(frames.pending()).toBe(1);
  });

  it("OG25 : sink.resize va à l'outil du geste ; geste inconnu : rien", () => {
    const log: string[] = [];
    const tools: ToolFactories = {
      pen: (ctx) => fakeTool("pen", log, ctx),
      eraser: (ctx) => ({ ...fakeTool("eraser", log, ctx), resize: (id: number, r: number) => void log.push(`eraser.resize ${id} ${r}`) }),
    };
    const engine = createEngine({ doc: realCore.blank(), renderer: new FakeRenderer(), frames: new Frames(), tools });
    engine.sink.begin(-1, "eraser", [sample]);
    engine.sink.resize?.(-1, 70);
    engine.sink.resize?.(5, 70);
    expect(log).toEqual(["eraser.begin -1", "eraser.resize -1 70"]);
  });

  it("une image : frame des outils, scène si sale, couche vive, onLiveDrawn", () => {
    const { engine, renderer, frames, log } = setup();
    const drawn: number[] = [];
    engine.onLiveDrawn((now) => drawn.push(now));
    engine.sink.begin(1, "pen", [sample]);
    frames.tick();
    expect(log).toEqual(["pen.begin 1", "pen.frame", "pen.frame", "eraser.frame"]); // OT35 : Stylo et Surligneur, même fabrique
    expect(renderer.scenes).toHaveLength(1);
    expect(renderer.lives).toHaveLength(1);
    expect(drawn).toEqual([16]);
    frames.tick();
    expect(renderer.scenes).toHaveLength(1);
    expect(renderer.lives).toHaveLength(2);
  });

  it("fin du geste : une écriture, scène redessinée avec l'élément, état émis, boucle arrêtée", () => {
    const { engine, renderer, frames } = setup();
    const states: boolean[] = [];
    engine.onState((s) => states.push(s.canUndo));
    engine.sink.begin(1, "pen", [sample]);
    frames.tick();
    engine.sink.close(1, "end");
    expect(states).toEqual([true]);
    expect(engine.state().elementCount).toBe(1);
    expect(renderer.changes).toHaveLength(1);
    frames.tick();
    expect(renderer.scenes.at(-1)?.page.elementIds).toHaveLength(1);
    expect(frames.pending()).toBe(0);
  });

  it("Err(LastPage) attrapé : run rend null, message dans l'état, rien ne lève", () => {
    const { engine } = setup();
    const errors: (string | null)[] = [];
    engine.onState((s) => errors.push(s.error));
    let result: Change | null | undefined;
    expect(() => {
      result = engine.run({ type: "RemovePage", page: engine.state().page });
    }).not.toThrow();
    expect(result).toBeNull();
    expect(errors).toEqual(["la dernière page ne se supprime pas"]);
    expect(engine.state().error).toBe("la dernière page ne se supprime pas");
  });

  it("l'erreur s'efface à la commande réussie suivante", () => {
    const { engine } = setup();
    engine.run({ type: "RemovePage", page: engine.state().page });
    const ok = engine.run({ type: "CommitStroke", page: engine.state().page, points: new Float32Array([1, 1, 0.5]), style: PEN });
    expect(ok?.ids).toHaveLength(1);
    expect(engine.state().error).toBeNull();
  });

  it("Ctrl+Z annule, Ctrl+Y et Ctrl+Maj+Z rétablissent ; invalidation complète", () => {
    const { engine, renderer } = setup();
    engine.sink.begin(1, "pen", [sample]);
    engine.sink.close(1, "end");
    expect(engine.key(key("z", { ctrlKey: true }))).toBe(true);
    expect(engine.state()).toMatchObject({ elementCount: 0, canUndo: false, canRedo: true });
    expect(renderer.changes.at(-1)?.full).toBe(true);
    expect(engine.key(key("y", { ctrlKey: true }))).toBe(true);
    expect(engine.state().elementCount).toBe(1);
    engine.key(key("z", { ctrlKey: true }));
    expect(engine.key(key("Z", { ctrlKey: true, shiftKey: true }))).toBe(true);
    expect(engine.state().elementCount).toBe(1);
  });

  it("OT33 : Ctrl+A choisit tous les éléments de la page, depuis un autre outil aussi ; la page voisine est laissée", () => {
    const doc = realCore.blank();
    const engine = createEngine({ doc, renderer: new FakeRenderer(), frames: new Frames(), tools: { pen: createPenTool, eraser: (ctx) => createEraserTool(ctx), select: (ctx) => createSelectTool(ctx) } });
    const page = doc.pageIds()[0]!;
    const add = (x: number): string => doc.apply({ type: "AddShape", page, shape: "rect", x0: x, y0: 0, x1: x + 40, y1: 40, style: PEN, fill: null }).ids[0]!;
    const ids = [add(0), add(100), add(5000)];
    engine.setTool("pen");
    expect(engine.key(key("a", { ctrlKey: true }))).toBe(true);
    expect(engine.state().tool).toBe("select");
    expect([...engine.selectionWithMembers()].sort()).toEqual([...ids].sort());
  });

  it("OT33 : Ctrl+A prend aussi les cadres (diapos)", () => {
    const doc = realCore.blank();
    const engine = createEngine({ doc, renderer: new FakeRenderer(), frames: new Frames(), tools: { pen: createPenTool, eraser: (ctx) => createEraserTool(ctx), select: (ctx) => createSelectTool(ctx) } });
    const page = engine.state().page;
    const tpl = frameTemplateFor(realCore);
    doc.insertFragment(tpl.extract(tpl.pageIds()[0]!, [FRAME_TEMPLATE_IDS.free]), page, 0, 0);
    const frame = doc.elementIdsOfKind(page, "frame")[0]!;
    doc.apply({ type: "Transform", ids: [frame], matrix: [400, 0, 0, 300, 100, 100] });
    const rect = doc.apply({ type: "AddShape", page, shape: "rect", x0: 700, y0: 0, x1: 740, y1: 40, style: PEN, fill: null }).ids[0]!;
    expect(engine.key(key("a", { ctrlKey: true }))).toBe(true);
    expect([...engine.selectionWithMembers()].sort()).toEqual([frame, rect].sort());
  });

  it("OT33 : Ctrl+A sur une page vide est pris (le navigateur ne surligne pas l'interface) et ne change pas d'outil", () => {
    const engine = createEngine({ doc: realCore.blank(), renderer: new FakeRenderer(), frames: new Frames(), tools: { pen: createPenTool, eraser: (ctx) => createEraserTool(ctx), select: (ctx) => createSelectTool(ctx) } });
    engine.setTool("pen");
    expect(engine.key(key("a", { ctrlKey: true }))).toBe(true);
    expect(engine.state().tool).toBe("pen");
  });

  it("Ctrl+Z sur un document neuf : rien, aucune erreur, la page initiale reste (D37)", () => {
    const { engine, doc } = setup();
    expect(engine.key(key("z", { ctrlKey: true }))).toBe(true);
    expect(doc.pageIds()).toHaveLength(1);
    expect(engine.state().error).toBeNull();
  });

  it("molette : défilement ; Ctrl+molette : zoom autour du pointeur", () => {
    const { engine } = setup();
    engine.wheel({ x: 0, y: 0, deltaX: 10, deltaY: 100, ctrlKey: false });
    expect(engine.camera()).toEqual({ zoom: 1, tx: -10, ty: -100 });
    engine.wheel({ x: 50, y: 50, deltaX: 0, deltaY: -100, ctrlKey: true });
    expect(engine.camera().zoom).toBeCloseTo(Math.exp(100 * WHEEL_ZOOM_SPEED));
  });

  it("masquage d'aperçu : la scène est redessinée quand l'ensemble masqué change", () => {
    const { engine, renderer, frames, tool } = setup();
    engine.sink.begin(1, "eraser", [sample]);
    frames.tick();
    tool("eraser").hide(["x"]);
    frames.tick();
    expect(renderer.scenes.map((s) => s.hidden)).toEqual([[], ["x"]]);
    frames.tick();
    expect(renderer.scenes).toHaveLength(2);
  });

  it("view : pincement et défilement déplacent la caméra et redessinent la scène", () => {
    const { engine, renderer, frames } = setup();
    engine.view.zoomAt(0, 0, 2);
    engine.view.panBy(5, 5);
    frames.tick();
    expect(engine.camera()).toEqual({ zoom: 2, tx: 5, ty: 5 });
    expect(renderer.scenes.at(-1)?.camera).toEqual({ zoom: 2, tx: 5, ty: 5 });
    expect(frames.pending()).toBe(0);
  });

  it("dispose : les gestes en cours sont fermés sans écriture (abort), la boucle s'arrête", () => {
    const { engine, log, frames } = setup();
    engine.sink.begin(1, "pen", [sample]);
    engine.dispose();
    expect(log).toContain("pen.close 1 abort");
    expect(frames.pending()).toBe(0);
  });

  it("outil main : setTool('hand') dans l'état et dans tool()", () => {
    const { engine } = setup();
    const seen: string[] = [];
    engine.onState((s) => seen.push(s.tool));
    engine.setTool("hand");
    expect(engine.tool()).toBe("hand");
    expect(seen).toEqual(["hand"]);
  });

  it("espace : keydown tient la vue (panHeld), keyup la rend ; les deux demandent preventDefault", () => {
    const { engine } = setup();
    expect(engine.panHeld()).toBe(false);
    expect(engine.key(key(" "))).toBe(true);
    expect(engine.panHeld()).toBe(true);
    expect(engine.key(key(" "))).toBe(true);
    expect(engine.keyUp(key(" "))).toBe(true);
    expect(engine.panHeld()).toBe(false);
    expect(engine.keyUp(key(" "))).toBe(false);
    expect(engine.keyUp(key("z"))).toBe(false);
  });

  it("espace dans un champ de saisie : rien, la touche reste au champ", () => {
    const { engine } = setup();
    expect(engine.key(key(" ", { target: { tagName: "INPUT" } }))).toBe(false);
    expect(engine.panHeld()).toBe(false);
    expect(engine.keyUp(key(" ", { target: { tagName: "INPUT" } }))).toBe(false);
  });

  it("releaseKeys : espace relâché à la perte du focus", () => {
    const { engine } = setup();
    engine.key(key(" "));
    engine.releaseKeys();
    expect(engine.panHeld()).toBe(false);
  });

  it("caméra par page : chaque page garde sa vue", () => {
    const { doc, engine } = setup();
    const p1 = engine.state().page;
    expect(engine.run({ type: "AddPage", after: p1 })).not.toBeNull();
    const p2 = doc.pageIds().find((id) => id !== p1) ?? "";
    engine.resize(1280, 720, 1);
    engine.view.panBy(100, 0);
    const cam1: Camera = engine.camera();
    expect(engine.showPage(p2)).toBe(true);
    expect(engine.state().page).toBe(p2);
    expect(engine.camera()).toEqual(whole(1280, 720));
    engine.view.zoomAt(0, 0, 2);
    const cam2 = engine.camera();
    expect(engine.showPage(p1)).toBe(true);
    expect(engine.camera()).toEqual(cam1);
    expect(engine.showPage(p2)).toBe(true);
    expect(engine.camera()).toEqual(cam2);
  });

  it("showPage d'une page inconnue : false, rien ne change", () => {
    const { engine } = setup();
    const before = engine.state();
    const cam = engine.camera();
    expect(engine.showPage("inconnue")).toBe(false);
    expect(engine.state()).toEqual(before);
    expect(engine.camera()).toBe(cam);
  });

  it("showPage ferme les gestes en cours sans écriture (abort) et redessine la page montrée", () => {
    const { doc, engine, log, frames, renderer } = setup();
    const p1 = engine.state().page;
    engine.run({ type: "AddPage", after: p1 });
    const p2 = doc.pageIds().find((id) => id !== p1) ?? "";
    engine.sink.begin(1, "pen", [sample]);
    expect(engine.showPage(p2)).toBe(true);
    expect(log).toContain("pen.close 1 abort");
    frames.tick();
    expect(renderer.scenes.at(-1)?.page.id).toBe(p2);
    expect(doc.elementIds(p1)).toEqual([]);
  });

  it("frameDurations plafonné à 3 600 images (ENGINE_FRAME_HISTORY)", () => {
    const { engine, frames } = setup();
    expect(ENGINE_FRAME_HISTORY).toBe(3600);
    engine.sink.begin(1, "pen", [sample]);
    for (let i = 0; i < 3700; i++) frames.tick();
    expect(engine.frameDurations()).toHaveLength(3600);
  });

  it("addPage : insère après la page montrée et la montre", () => {
    const { doc, engine } = setup();
    const p1 = engine.state().page;
    expect(engine.addPage()).toBe(true);
    const [, p2] = doc.pageIds();
    expect(engine.state()).toMatchObject({ page: p2, pageIndex: 1, pageCount: 2 });
    expect(engine.prevPage()).toBe(true);
    expect(engine.state().page).toBe(p1);
    expect(engine.addPage()).toBe(true);
    const ids = doc.pageIds();
    expect(ids).toHaveLength(3);
    expect(ids[2]).toBe(p2);
    expect(engine.state()).toMatchObject({ page: ids[1], pageIndex: 1 });
  });

  it("removePage de la page montrée : la précédente est montrée (CL4-9)", () => {
    const { doc, engine } = setup();
    engine.addPage();
    engine.addPage();
    const [p1, p2, p3] = doc.pageIds();
    engine.showPage(p2 ?? "");
    expect(engine.removePage()).toBe(true);
    expect(doc.pageIds()).toEqual([p1, p3]);
    expect(engine.state()).toMatchObject({ page: p1, pageIndex: 0, pageCount: 2, error: null });
  });

  it("removePage de la première page : la nouvelle première est montrée", () => {
    const { doc, engine } = setup();
    const p1 = engine.state().page;
    engine.addPage();
    engine.showPage(p1);
    expect(engine.removePage()).toBe(true);
    expect(engine.state().page).toBe(doc.pageIds()[0]);
    expect(engine.state().pageCount).toBe(1);
  });

  it("removePage sur la dernière page : refus dans l'état, rien ne change (D37)", () => {
    const { engine } = setup();
    const p = engine.state().page;
    expect(engine.removePage()).toBe(false);
    expect(engine.state()).toMatchObject({ page: p, pageCount: 1, error: "la dernière page ne se supprime pas" });
  });

  it("annuler l'ajout montre la page précédente, rétablir la remontre", () => {
    const { doc, engine } = setup();
    const p1 = engine.state().page;
    engine.addPage();
    const p2 = engine.state().page;
    engine.undo();
    expect(doc.pageIds()).toEqual([p1]);
    expect(engine.state()).toMatchObject({ page: p1, pageIndex: 0, pageCount: 1, error: null });
    engine.redo();
    expect(engine.state()).toMatchObject({ page: p2, pageIndex: 1, pageCount: 2 });
  });

  it("annuler le retrait remontre la page avec ses éléments", () => {
    const { engine } = setup();
    engine.addPage();
    const p2 = engine.state().page;
    engine.run({ type: "CommitStroke", page: p2, points: new Float32Array([10, 10, 0.5, 20, 20, 0.5]), style: PEN });
    engine.removePage();
    expect(engine.state().page).not.toBe(p2);
    engine.undo();
    expect(engine.state()).toMatchObject({ page: p2, elementCount: 1 });
  });

  it("retirer une page garde sa caméra : annuler le retrait rend sa vue", () => {
    const { engine } = setup();
    engine.resize(1280, 720, 1);
    engine.addPage();
    engine.view.panBy(40, 0);
    const cam = engine.camera();
    engine.removePage();
    engine.undo();
    expect(engine.camera()).toEqual(cam);
  });

  it("nextPage et prevPage s'arrêtent aux bords", () => {
    const { engine } = setup();
    expect(engine.nextPage()).toBe(false);
    expect(engine.prevPage()).toBe(false);
    engine.addPage();
    expect(engine.nextPage()).toBe(false);
    expect(engine.prevPage()).toBe(true);
    expect(engine.prevPage()).toBe(false);
    expect(engine.nextPage()).toBe(true);
    expect(engine.state()).toMatchObject({ pageIndex: 1, pageCount: 2, selection: [], selectionBounds: null });
  });

  it("nextOrAdd sur la dernière page ajoute une page au mode du profil, Ctrl+Z la retire", () => {
    const { doc, engine } = setup({ pageMode: () => "portrait" });
    expect(engine.nextOrAdd()).toBe(true);
    expect(doc.pageIds()).toHaveLength(2);
    expect(engine.state()).toMatchObject({ pageIndex: 1, pageCount: 2, pageLayout: "portrait", pageMode: "page" });
    engine.undo();
    expect(doc.pageIds()).toHaveLength(1);
  });

  it("nextOrAdd ailleurs : page suivante", () => {
    const { doc, engine } = setup();
    engine.addPage();
    engine.prevPage();
    expect(engine.nextOrAdd()).toBe(true);
    expect(engine.state()).toMatchObject({ pageIndex: 1, pageCount: 2 });
    expect(doc.pageIds()).toHaveLength(2);
  });

  it("movePage garde la page montrée", () => {
    const { doc, engine } = setup();
    const p1 = engine.state().page;
    engine.addPage();
    engine.addPage();
    engine.showPage(p1);
    expect(engine.movePage(p1, 2)).toBe(true);
    expect(doc.pageIds()[2]).toBe(p1);
    expect(engine.state()).toMatchObject({ page: p1, pageIndex: 2 });
  });

  it("duplicatePage montre la copie", () => {
    const { doc, engine } = setup();
    const p1 = engine.state().page;
    expect(engine.duplicatePage()).toBe(true);
    const ids = doc.pageIds();
    expect(ids).toHaveLength(2);
    expect(engine.state().page).toBe(ids[1]);
    expect(engine.state().page).not.toBe(p1);
  });

  it("setPageMode portrait : fitPage en largeur, haut de page en haut (OG24)", () => {
    const { engine } = setup();
    engine.resize(1000, 800, 1);
    expect(engine.state().pageLayout).toBe("landscape");
    expect(engine.setPageMode("portrait")).toBe(true);
    expect(engine.state().pageLayout).toBe("portrait");
    engine.fitPage();
    const cam = engine.camera();
    // OG24 (H4 renversée par Jérôme) : la page remplit la largeur ; son bas sort de la vue, l'ascenseur y mène
    expect(cam).toEqual(fitWidth(1000, 800, 1920, 0.95, 16));
    expect(cam.zoom * ((1920 * 16) / 9)).toBeGreaterThan(800);
  });

  describe("ascenseur du portrait (OG24)", () => {
    const portrait = () => {
      const s = setup({ fitTop: () => 100 });
      s.engine.resize(1000, 800, 1);
      s.engine.setPageMode("portrait");
      return s;
    };
    const pageBottom = (c: Camera): number => c.ty + ((1920 * 16) / 9) * c.zoom;
    it("ajustée : haut de page, une part de la page visible", () => {
      const { engine } = portrait();
      const s = engine.pageScroll()!;
      expect(s.at).toBe(0);
      expect(s.top).toBe(100);
      expect(s.span).toBe(800 - 100 - 16);
      expect(s.visible).toBeGreaterThan(0.2);
      expect(s.visible).toBeLessThan(0.5);
    });
    it("paysage et infini : aucun ascenseur", () => {
      const { engine } = setup();
      engine.resize(1000, 800, 1);
      expect(engine.pageScroll()).toBeNull();
      expect(engine.scrollPageBy(100)).toBe(false);
      engine.setPageMode("infinite");
      expect(engine.pageScroll()).toBeNull();
    });
    it("scrollPageTo(1) : bas de page à 16 px du bas ; scrollPageTo(0) : haut de page sous les îlots", () => {
      const { engine } = portrait();
      expect(engine.scrollPageTo(1)).toBe(true);
      expect(pageBottom(engine.camera())).toBeCloseTo(800 - 16, 6);
      expect(engine.pageScroll()!.at).toBeCloseTo(1, 6);
      engine.scrollPageTo(0);
      expect(engine.camera().ty).toBeCloseTo(100, 6);
    });
    it("scrollPageBy borné à la page ; zoom et décalage horizontal gardés", () => {
      const { engine } = portrait();
      const before = engine.camera();
      engine.scrollPageBy(1e6);
      expect(pageBottom(engine.camera())).toBeCloseTo(800 - 16, 6);
      expect(engine.camera()).toMatchObject({ zoom: before.zoom, tx: before.tx });
      engine.scrollPageBy(-1e6);
      expect(engine.camera().ty).toBeCloseTo(100, 6);
      expect(engine.scrollPageBy(-10)).toBe(false);
    });
    it("molette en portrait : défilement vertical borné, horizontal libre ; Ctrl+molette zoome", () => {
      const { engine } = portrait();
      const before = engine.camera();
      engine.wheel({ x: 0, y: 0, deltaX: 0, deltaY: -500, ctrlKey: false });
      expect(engine.camera()).toEqual(before);
      engine.wheel({ x: 0, y: 0, deltaX: 30, deltaY: 1e6, ctrlKey: false });
      expect(pageBottom(engine.camera())).toBeCloseTo(800 - 16, 6);
      expect(engine.camera().tx).toBeCloseTo(before.tx - 30, 6);
      engine.wheel({ x: 500, y: 400, deltaX: 0, deltaY: -100, ctrlKey: true });
      expect(engine.camera().zoom).toBeGreaterThan(before.zoom);
    });
    it("scrollShortcut : flèches, Maj+flèches, Début, Fin ; rien hors portrait ni dans un champ", () => {
      const { engine } = portrait();
      const k = (key: string, o: Partial<KeyLike> = {}): KeyLike => ({ key, ctrlKey: false, metaKey: false, shiftKey: false, altKey: false, isComposing: false, target: null, ...o });
      expect(scrollShortcut(k("ArrowUp"), engine)).toBe(false);
      expect(scrollShortcut(k("ArrowDown"), engine)).toBe(true);
      const line = 100 - engine.camera().ty;
      expect(line).toBeGreaterThan(40);
      expect(scrollShortcut(k("ArrowDown", { shiftKey: true }), engine)).toBe(true);
      expect(100 - engine.camera().ty).toBeGreaterThan(line * 4);
      expect(scrollShortcut(k("End"), engine)).toBe(true);
      expect(engine.pageScroll()!.at).toBeCloseTo(1, 6);
      expect(scrollShortcut(k("Home"), engine)).toBe(true);
      expect(engine.pageScroll()!.at).toBe(0);
      expect(scrollShortcut(k("ArrowDown", { target: { tagName: "TEXTAREA" } }), engine)).toBe(false);
      expect(scrollShortcut(k("ArrowDown", { target: { tagName: "INPUT", type: "range" } }), engine)).toBe(false);
      expect(scrollShortcut(k("End", { target: { tagName: "SELECT" } }), engine)).toBe(false);
      expect(scrollShortcut(k("ArrowDown", { altKey: true }), engine)).toBe(false);
      expect(scrollShortcut(k("ArrowDown", { metaKey: true }), engine)).toBe(false);
      expect(scrollShortcut(k("ArrowDown", { isComposing: true }), engine)).toBe(false);
      expect(scrollShortcut(k("ArrowDown", { ctrlKey: true }), engine)).toBe(false);
      expect(scrollShortcut(k("PageDown"), engine)).toBe(false);
      expect(engine.pageScroll()!.at).toBe(0);
      engine.setPageMode("landscape");
      expect(scrollShortcut(k("ArrowDown"), engine)).toBe(false);
    });
  });

  it("pageMode / pageLayout dans l'état", () => {
    const { engine } = setup();
    expect(engine.state()).toMatchObject({ pageMode: "page", pageLayout: "landscape" });
    engine.setPageMode("infinite");
    expect(engine.state()).toMatchObject({ pageMode: "infinite", pageLayout: "infinite" });
  });

  const keyEv = (key: string, o: Partial<KeyLike> & { repeat?: boolean } = {}) =>
    ({ key, ctrlKey: false, metaKey: false, shiftKey: false, altKey: false, isComposing: false, target: null, ...o });

  it("PageDown tenu sur la dernière page : une seule page", () => {
    const { doc, engine } = setup();
    expect(pageShortcut(keyEv("PageDown"), engine)).toBe(true);
    expect(pageShortcut(keyEv("PageDown", { repeat: true }), engine)).toBe(false);
    expect(pageShortcut(keyEv("PageDown", { repeat: true }), engine)).toBe(false);
    expect(doc.pageIds()).toHaveLength(2);
    expect(pageShortcut(keyEv("PageUp"), engine)).toBe(true);
    expect(pageShortcut(keyEv("PageDown", { repeat: true }), engine)).toBe(true);
    expect(doc.pageIds()).toHaveLength(2);
  });

  it("Ctrl+M ajoute, Ctrl+Maj+D duplique, Ctrl+Maj+P ouvre la barre latérale", () => {
    const { doc, engine } = setup();
    const toggle = vi.fn();
    expect(pageShortcut(keyEv("m", { ctrlKey: true }), engine, toggle)).toBe(true);
    expect(pageShortcut(keyEv("D", { ctrlKey: true, shiftKey: true }), engine, toggle)).toBe(true);
    expect(doc.pageIds()).toHaveLength(3);
    expect(pageShortcut(keyEv("P", { ctrlKey: true, shiftKey: true }), engine, toggle)).toBe(true);
    expect(toggle).toHaveBeenCalledWith("pages");
    // Lot 2 : Ctrl+Maj+L, sans effet au lot 1, ouvre l'onglet Calques (cadrage, décision 22).
    expect(pageShortcut(keyEv("L", { ctrlKey: true, shiftKey: true }), engine, toggle)).toBe(true);
    expect(toggle).toHaveBeenLastCalledWith("calques");
  });

  it("dans un champ de saisie, PageDown et Ctrl+M ne font rien de la page", () => {
    const { doc, engine } = setup();
    const input = { tagName: "INPUT" };
    expect(pageShortcut(keyEv("PageDown", { target: input }), engine)).toBe(false);
    expect(pageShortcut(keyEv("m", { ctrlKey: true, target: input }), engine)).toBe(false);
    expect(pageShortcut(keyEv("PageDown", { isComposing: true }), engine)).toBe(false);
    expect(doc.pageIds()).toHaveLength(1);
  });

  function editSetup() {
    const doc = realCore.blank();
    const frames = new Frames();
    const renderer = new FakeRenderer();
    const leaves: string[] = [];
    let select: ReturnType<typeof createSelectTool> | null = null;
    const tools: ToolFactories = {
      pen: (ctx) => fakeTool("pen", [], ctx),
      eraser: (ctx) => fakeTool("eraser", [], ctx),
      select: (ctx) => {
        const s = createSelectTool(ctx);
        const leave = s.leave?.bind(s);
        select = { ...s, leave: (r) => { leaves.push(`select ${r}`); leave?.(r); } };
        return select;
      },
      shape: (ctx, kind, style) => createShapeTool(ctx, kind, style),
    };
    const engine = createEngine({ doc, renderer, frames, tools });
    const page = engine.state().page;
    const rect = (x0: number, y0: number, x1: number, y1: number): string =>
      doc.apply({ type: "AddShape", page, shape: "rect", x0, y0, x1, y1, style: PEN, fill: null }).ids[0] ?? "";
    const sel = () => {
      if (!select) throw new Error("outil Sélection absent");
      return select;
    };
    return { doc, frames, renderer, engine, page, rect, sel, leaves };
  }

  it("outils d'édition absents : outils inertes, sélection vide", () => {
    const { engine } = setup();
    engine.setTool("select");
    expect(() => {
      engine.sink.begin(1, "select", [sample]);
      engine.sink.close(1, "end");
      engine.sink.begin(2, "text", [sample]);
      engine.sink.close(2, "end");
    }).not.toThrow();
    expect(engine.state()).toMatchObject({ tool: "select", selection: [], selectionBounds: null });
  });

  it("le geste d'une forme va à l'outil de la forme : une AddShape au relâché", () => {
    const { engine, doc, page } = editSetup();
    engine.sink.begin(1, "ellipse", [{ ...sample, x: 10, y: 10 }]);
    engine.sink.extend(1, [{ ...sample, x: 110, y: 60 }], []);
    engine.sink.close(1, "end");
    const id = doc.elementIds(page)[0] ?? "";
    expect(doc.element(id)).toMatchObject({ kind: "shape", shape: { shape: "ellipse", w: 100, h: 50 } });
  });

  it("calque d'édition : passé à drawScene, scène redessinée quand il change", () => {
    const { engine, frames, renderer, rect, sel } = editSetup();
    const a = rect(100, 100, 200, 200);
    sel().setSelection([a]);
    engine.view.panBy(0, 0);
    frames.tick();
    expect(renderer.overlays.at(-1)).toMatchObject({ handles: true, frame: { x0: 98, y0: 98, x1: 202, y1: 202 } });
    const n = renderer.scenes.length;
    sel().setSelection([]);
    engine.sink.begin(1, "select", [{ ...sample, x: 500, y: 500 }]);
    frames.tick();
    expect(renderer.scenes.length).toBe(n + 1);
    expect(renderer.overlays.at(-1)).toMatchObject({ band: { x0: 500, y0: 500, x1: 500, y1: 500 } });
    expect(renderer.overlays.at(-1)).not.toBe(EMPTY_OVERLAY);
  });

  it("Suppr supprime la sélection en une étape ; annuler la rend", () => {
    const { engine, doc, page, rect, sel } = editSetup();
    const a = rect(100, 100, 200, 200);
    const b = rect(400, 100, 500, 200);
    sel().setSelection([a, b]);
    expect(engine.key(key("Delete"))).toBe(true);
    expect(doc.elementIds(page)).toEqual([]);
    expect(engine.state().selection).toEqual([]);
    engine.undo();
    expect(doc.elementIds(page)).toEqual([a, b]);
  });

  it("Suppr ou Échap sans sélection : touche laissée à la page ; Suppr dans un champ : rien", () => {
    const { engine, doc, page, rect, sel } = editSetup();
    expect(engine.key(key("Delete"))).toBe(false);
    expect(engine.key(key("Escape"))).toBe(false);
    const a = rect(100, 100, 200, 200);
    sel().setSelection([a]);
    expect(engine.key(key("Delete", { target: { tagName: "TEXTAREA" } }))).toBe(false);
    expect(doc.elementIds(page)).toEqual([a]);
  });

  it("Échap vide la sélection sans écrire", () => {
    const { engine, doc, rect, sel } = editSetup();
    const a = rect(100, 100, 200, 200);
    sel().setSelection([a]);
    const v = doc.version();
    expect(engine.key(key("Escape"))).toBe(true);
    expect(engine.state().selection).toEqual([]);
    expect(doc.version()).toBe(v);
  });

  describe("flèches du clavier et lettres des outils", () => {

  const bounds = (e: { state(): { selectionBounds: unknown } }) => e.state().selectionBounds as { x0: number; y0: number };
    it("la flèche déplace la sélection de 1 px, Maj de 5 px, une étape d'annulation par appui", () => {
      const { engine, rect, sel } = editSetup();
      const a = rect(100, 100, 200, 200);
      sel().setSelection([a]);
      const x0 = bounds(engine).x0;
      const y0 = bounds(engine).y0;
      expect(engine.key(key("ArrowRight"))).toBe(true);
      expect(bounds(engine).x0).toBe(x0 + 1);
      expect(engine.key(key("ArrowDown", { shiftKey: true }))).toBe(true);
      expect(bounds(engine).y0).toBe(y0 + 5);
      engine.undo();
      expect(bounds(engine).y0).toBe(y0);
      expect(bounds(engine).x0).toBe(x0 + 1);
      engine.undo();
      expect(bounds(engine).x0).toBe(x0);
    });
    it("sans sélection, dans un champ ou avec Ctrl : la touche passe", () => {
      const { engine, doc, rect, sel } = editSetup();
      expect(engine.key(key("ArrowLeft"))).toBe(false);
      const a = rect(100, 100, 200, 200);
      sel().setSelection([a]);
      const v = doc.version();
      expect(engine.key(key("ArrowLeft", { target: { tagName: "TEXTAREA" } }))).toBe(false);
      expect(engine.key(key("ArrowLeft", { ctrlKey: true }))).toBe(false);
      expect(doc.version()).toBe(v);
    });

    it("une lettre libre change l'outil ; S et G ne le changent pas ; un champ garde la lettre", () => {
      const { engine } = editSetup();
      expect(engine.key(key("r"))).toBe(true);
      expect(engine.state().tool).toBe("rect");
      expect(engine.key(key("h"))).toBe(true);
      expect(engine.state().tool).toBe("hand");
      expect(engine.key(key("4"))).toBe(true);
      expect(engine.state().tool).toBe("ellipse");
      expect(engine.key(key("s"))).toBe(false);
      expect(engine.state().tool).toBe("ellipse");
      expect(engine.key(key("r", { target: { tagName: "INPUT", type: "text" } }))).toBe(false);
      expect(engine.state().tool).toBe("ellipse");
    });

  });
  it("changer d'outil ou de page fait quitter l'outil (leave) et vide la sélection", () => {
    const { engine, rect, sel, leaves } = editSetup();
    const a = rect(100, 100, 200, 200);
    engine.setTool("select");
    sel().setSelection([a]);
    engine.setTool("pen");
    expect(leaves).toContain("select tool");
    expect(engine.state().selection).toEqual([]);
    sel().setSelection([a]);
    engine.addPage();
    expect(leaves).toContain("select page");
    expect(engine.state().selection).toEqual([]);
  });

  it("Maj suivie : ctx.shift() vrai entre keydown et keyup, faux après releaseKeys ; la touche n'est pas prise", () => {
    let seen: ToolContext | null = null;
    const doc = realCore.blank();
    const engine = createEngine({
      doc,
      renderer: new FakeRenderer(),
      frames: new Frames(),
      tools: {
        pen: (ctx) => {
          seen = ctx;
          return fakeTool("pen", [], ctx);
        },
        eraser: (ctx) => fakeTool("eraser", [], ctx),
      },
    });
    const shift = (): boolean => (seen as ToolContext | null)?.shift?.() === true;
    expect(engine.key(key("Shift", { shiftKey: true }))).toBe(false);
    expect(shift()).toBe(true);
    expect(engine.keyUp(key("Shift"))).toBe(false);
    expect(shift()).toBe(false);
    engine.key(key("Shift", { shiftKey: true }));
    engine.releaseKeys();
    expect(shift()).toBe(false);
  });

  it("ctx.requestFrame() redessine la scène (outil à l'arrêt)", () => {
    let seen: ToolContext | null = null;
    const frames = new Frames();
    const renderer = new FakeRenderer();
    createEngine({
      doc: realCore.blank(),
      renderer,
      frames,
      tools: {
        pen: (ctx) => {
          seen = ctx;
          return fakeTool("pen", [], ctx);
        },
        eraser: (ctx) => fakeTool("eraser", [], ctx),
      },
    });
    frames.tick();
    const n = renderer.scenes.length;
    (seen as ToolContext | null)?.requestFrame?.();
    frames.tick();
    expect(renderer.scenes.length).toBe(n + 1);
  });

  it("état : sélection et boîte de la sélection ; un geste de sélection émet l'état", () => {
    const { engine, rect } = editSetup();
    const a = rect(100, 100, 200, 200);
    const states: number[] = [];
    engine.onState((s) => states.push(s.selection.length));
    engine.sink.begin(1, "select", [{ ...sample, x: 150, y: 150 }]);
    engine.sink.close(1, "end");
    expect(states).toEqual([1]);
    expect(engine.state()).toMatchObject({ selection: [a], selectionBounds: { x0: 98, y0: 98, x1: 202, y1: 202 } });
  });

  /** Page paysage entière sous `top`, sans îlot (OT35). */
  const whole = (w: number, h: number, top = 16): Camera => fitFor("landscape", w, h, { x0: 0, y0: 0, x1: 1920, y1: 1080 }, null, top);

  it("OT35 (C7) : second appui sur « Ajuster » : pleine largeur avec ascenseur ; troisième : entière ; vue déplacée : entière d'abord", () => {
    const { engine } = setup();
    engine.resize(1000, 400, 1);
    expect(engine.camera()).toEqual(whole(1000, 400));
    expect(engine.pageScroll()).toBeNull();
    engine.toggleFit();
    expect(engine.camera()).toEqual(fitWidth(1000, 400));
    expect(engine.pageScroll()).not.toBeNull();
    engine.toggleFit();
    expect(engine.camera()).toEqual(whole(1000, 400));
    engine.view.panBy(30, 0);
    engine.toggleFit();
    expect(engine.camera()).toEqual(whole(1000, 400));
  });
  it("OT35 (C7) : la pleine largeur vaut pour les autres pages de l'onglet ; un point écrit garde ses coordonnées", () => {
    const { engine, doc } = setup();
    engine.resize(1000, 400, 1);
    const first = engine.state().page;
    engine.addPage();
    engine.toggleFit();
    engine.showPage(first);
    expect(engine.camera()).toEqual(fitWidth(1000, 400));
    expect(doc.page(first)).toMatchObject({ width: 1920, height: 1080 });
  });
  it("OT35 (C7) : une page défilée en pleine largeur suit le retour à la page entière ; une page zoomée à la main reste", () => {
    const { engine } = setup();
    engine.resize(1000, 400, 1);
    const [a] = [engine.state().page];
    engine.toggleFit();
    engine.scrollPageBy(60);
    engine.addPage();
    const b = engine.state().page;
    engine.view.zoomAt(10, 10, 2);
    const zoomed = engine.camera();
    engine.addPage();
    engine.toggleFit();
    expect(engine.camera()).toEqual(whole(1000, 400));
    engine.showPage(a);
    expect(engine.camera()).toEqual(whole(1000, 400));
    engine.showPage(b);
    expect(engine.camera()).toEqual(zoomed);
  });
  it("OT57 (OT35) : en pleine largeur, une page défilée suit la fenêtre : nouvelle largeur, même endroit de la page en haut", () => {
    const { engine } = setup();
    engine.resize(1000, 400, 1);
    engine.toggleFit();
    engine.scrollPageBy(60);
    const topOf = (): number => (fitWidth(1000, 400).ty - engine.camera().ty) / engine.camera().zoom;
    const read = topOf();
    expect(read).toBeGreaterThan(0);
    engine.resize(800, 400, 1);
    expect(engine.camera().zoom).toBeCloseTo(fitWidth(800, 400).zoom, 9);
    expect(topOf()).toBeCloseTo(read, 6);
    engine.view.zoomAt(10, 10, 2);
    const kept = engine.camera();
    engine.resize(1000, 400, 1);
    expect(engine.camera().zoom).toBe(kept.zoom);
  });
  it("OT35 (C7) : la présentation montre la page entière même en pleine largeur (4:3) ; la fenêtre change, la pleine largeur suit", () => {
    const { engine } = setup();
    engine.setPageMode("four-three");
    engine.resize(1920, 1080, 1);
    engine.toggleFit();
    expect(1440 * engine.camera().zoom).toBeGreaterThan(1080);
    engine.resize(960, 540, 1);
    expect(engine.camera()).toEqual(fitWidth(960, 540));
    engine.fitPage(true);
    expect(1440 * engine.camera().zoom + engine.camera().ty).toBeLessThanOrEqual(540);
  });
  it("OT35 (C7) : annuler puis rétablir un changement de mode recadre la page entière", () => {
    const { engine } = setup();
    engine.resize(1000, 400, 1);
    engine.setPageMode("portrait");
    const portrait = engine.camera();
    engine.undo();
    expect(engine.camera()).toEqual(whole(1000, 400));
    engine.redo();
    expect(engine.camera()).toEqual(portrait);
  });
  it("OT35 (C7) : page entière : la fenêtre ou les barres changent, elle reste entière ; déplacée à la main, elle ne bouge plus", () => {
    let room = { x0: 16, y0: 16, x1: 984, y1: 384 };
    const { engine } = setup({ fitRooms: () => [room] });
    engine.resize(1000, 400, 1);
    room = { x0: 16, y0: 100, x1: 984, y1: 384 };
    expect(engine.topChanged()).toBe(true);
    expect(engine.camera()).toMatchObject({ ty: 100, zoom: 284 / 1080 });
    engine.view.panBy(5, 0);
    const kept = engine.camera();
    room = { x0: 16, y0: 200, x1: 984, y1: 384 };
    expect(engine.topChanged()).toBe(false);
    engine.resize(1200, 500, 1);
    expect(engine.camera()).toEqual(kept);
  });

  it("page jamais vue : montrée entière (OT35)", () => {
    const { engine } = setup();
    engine.resize(1000, 400, 1);
    expect(engine.camera()).toEqual(whole(1000, 400));
  });

  it("fitPage recadre après un zoom", () => {
    const { engine } = setup();
    engine.resize(1000, 400, 1);
    engine.view.zoomAt(10, 10, 2);
    engine.fitPage();
    expect(engine.camera()).toEqual(whole(1000, 400));
  });

  it("OF83 : fitTop pose le haut de la page sous les îlots, à l'ouverture, sur une page neuve et après « ajuster »", () => {
    let top = 152;
    const { engine } = setup({ fitTop: () => top });
    engine.resize(1920, 1080, 1);
    expect(engine.camera()).toEqual(whole(1920, 1080, 152));
    engine.addPage();
    expect(engine.camera().ty).toBe(152);
    top = 170;
    engine.view.zoomAt(10, 10, 2);
    engine.fitPage();
    expect(engine.camera()).toEqual(whole(1920, 1080, 170));
  });

  it("OS76 : viewUntouched : vrai après un ajustement, gardé par un redimensionnement, faux après un zoom", () => {
    const { engine } = setup();
    engine.resize(1000, 400, 1);
    engine.fitPage();
    engine.resize(1920, 1080, 1);
    expect(engine.viewUntouched()).toBe(true);
    engine.view.zoomAt(10, 10, 2);
    expect(engine.viewUntouched()).toBe(false);
    engine.fitBounds({ x0: 0, y0: 0, x1: 100, y1: 100 });
    expect(engine.viewUntouched()).toBe(true);
  });

  it("onCamera : pan, zoom, page, ajustement", () => {
    const { engine } = setup();
    engine.resize(1000, 400, 1);
    engine.addPage();
    const got: Camera[] = [];
    const off = engine.onCamera((c) => got.push(c));
    engine.view.panBy(5, 5);
    engine.view.zoomAt(0, 0, 2);
    engine.prevPage();
    engine.fitPage();
    expect(got.length).toBe(4);
    off();
    engine.view.panBy(1, 1);
    expect(got.length).toBe(4);
  });

  it("setPenStyle : le trait suivant prend la couleur et l'épaisseur", () => {
    // le faux stylo ignore le style : la forme lit le même `style` du moteur (getter partagé avec le stylo)
    const { engine, doc, page } = editSetup();
    const draw = (): unknown => {
      engine.sink.begin(1, "rect", [{ ...sample, x: 10, y: 10 }]);
      engine.sink.extend(1, [{ ...sample, x: 110, y: 60 }], []);
      engine.sink.close(1, "end");
      const ids = doc.elementIds(page);
      return JSON.stringify(doc.element(ids[ids.length - 1] ?? ""));
    };
    engine.setPenStyle({ color: "#dc2626", width: 6 });
    const ok = draw();
    expect(ok).toContain("#dc2626");
    expect(ok).toContain("6");
    engine.setPenStyle({ color: "", width: 7 });
    engine.setPenStyle({ color: "#00ff00", width: Number.NaN });
    const kept = draw();
    expect(kept).toContain("#dc2626");
    expect(kept).not.toContain("#00ff00");
  });

  it("Ctrl+Z après Suppr resélectionne les éléments rendus (CL5b-12)", () => {
    const { engine, rect, sel } = editSetup();
    const a = rect(100, 100, 200, 200);
    const b = rect(400, 100, 500, 200);
    sel().setSelection([a, b]);
    expect(engine.key(key("Delete"))).toBe(true);
    expect(engine.state().selection).toEqual([]);
    engine.key(key("z", { ctrlKey: true }));
    expect([...engine.state().selection].sort()).toEqual([a, b].sort());
  });

  it("deleteElements (Couper) : comme Suppr, Ctrl+Z resélectionne les éléments rendus", () => {
    const { engine, rect, sel } = editSetup();
    const a = rect(100, 100, 200, 200);
    const b = rect(400, 100, 500, 200);
    sel().setSelection([a, b]);
    engine.deleteElements([a, b]);
    expect(engine.state().selection).toEqual([]);
    engine.undo();
    expect([...engine.state().selection].sort()).toEqual([a, b].sort());
  });

  it("Ctrl+Z après Suppr puis un autre geste : pas de resélection", () => {
    const { engine, rect, sel } = editSetup();
    const a = rect(100, 100, 200, 200);
    sel().setSelection([a]);
    engine.key(key("Delete"));
    rect(600, 600, 700, 700);
    engine.run({ type: "AddShape", page: engine.state().page, shape: "rect", x0: 1, y0: 1, x1: 9, y1: 9, style: PEN, fill: null });
    engine.key(key("z", { ctrlKey: true }));
    engine.key(key("z", { ctrlKey: true }));
    expect(engine.state().selection).toEqual([]);
  });

  it("previewGrid (DAE1) : aperçu posé sur la page montrée, scène redessinée, rien d'écrit ; endGridPreview l'ôte une fois", () => {
    const { doc, engine, renderer, frames } = setup();
    engine.resize(800, 600, 1);
    frames.tick();
    const p = engine.state().page;
    const v = doc.version();
    const n = renderer.scenes.length;
    const g = { visible: true, snap: false, above: false, levels: [] };
    engine.previewGrid(g);
    frames.tick();
    expect(renderer.previews).toEqual([{ page: p, grid: g }]);
    expect(renderer.scenes.length).toBe(n + 1);
    expect(doc.version()).toBe(v);
    expect(engine.state().canUndo).toBe(false);
    engine.endGridPreview();
    engine.endGridPreview();
    frames.tick();
    expect(renderer.previews).toEqual([{ page: p, grid: g }, null]);
    expect(renderer.scenes.length).toBe(n + 2);
  });

  it("OG69 (G3, G5) : gridTooFine suit le zoom ; toggleMagnet bascule grid.snap en une étape, et pose une grille cachée sur une page sans grille (OT37)", () => {
    const { doc, engine } = setup();
    engine.resize(800, 600, 1);
    const page = engine.state().page;
    const level = { kind: "squares", spacingX: 4, spacingY: 4, originX: 0, originY: 0, color: "#000000", line: "solid", lineWidth: 1, snap: true, visible: true };
    const fine = { visible: true, snap: true, above: false, levels: [level] };
    // Pas de 4 : sous les 4 px de l'écran au zoom d'ajustement (< 1), vu à 4 px au zoom 1.
    expect(engine.camera().zoom).toBeLessThan(1);
    expect(engine.gridTooFine(fine)).toBe(true);
    expect(engine.gridTooFine({ ...fine, levels: [{ ...level, spacingX: 80, spacingY: 80 }] })).toBe(false);
    expect(engine.gridTooFine(null)).toBe(false);
    expect(engine.state().magnet).toBeUndefined();
    // OT37 : page sans grille : une grille cachée, au pas par défaut, qui aimante ; l'éteindre ne montre rien.
    expect(engine.toggleMagnet()).toBe(true);
    expect(engine.state().magnet).toBe(true);
    expect(doc.page(page)?.grid).toMatchObject({ visible: false, snap: true, levels: [{ kind: "squares", spacingX: 40, spacingY: 40, snap: true }] });
    expect(doc.snapPoint(page, 43, 78)).toEqual([40, 80]);
    expect(engine.toggleMagnet()).toBe(true);
    expect(doc.page(page)?.grid).toMatchObject({ visible: false, snap: false });
    engine.run({ type: "SetGrid", page, grid: { ...fine, levels: [{ ...level, spacingX: 40, spacingY: 40 }] } });
    expect(engine.state().magnet).toBe(true);
    const v = doc.version();
    expect(engine.toggleMagnet()).toBe(true);
    expect([engine.state().magnet, doc.version()]).toEqual([false, v + 1]);
  });

  it("switchTo coupe l'aperçu (E8) : page changée → setGridPreview(null), une seule fois", () => {
    const { engine, renderer } = setup();
    const p = engine.state().page;
    engine.previewGrid(null);
    expect(engine.addPage()).toBe(true);
    expect(renderer.previews).toEqual([{ page: p, grid: null }, null]);
    engine.endGridPreview();
    expect(renderer.previews).toHaveLength(2);
  });

  it("OG41 (DA2) selectionKeepOut : vide sans sélection ; rectangle seul : 8 poignées, 4 « + » et la poignée de rotation (OG33), px de la scène", () => {
    const doc = realCore.blank();
    const engine = createEngine({ doc, renderer: new FakeRenderer(), frames: new Frames(), tools: { pen: (ctx) => fakeTool("pen", [], ctx), eraser: (ctx) => fakeTool("eraser", [], ctx), select: (ctx) => createSelectTool(ctx) } });
    engine.resize(1280, 720, 1);
    expect(engine.selectionKeepOut()).toEqual([]);
    const page = engine.state().page;
    const id = engine.run({ type: "AddShape", page, shape: "rect", x0: 100, y0: 100, x1: 300, y1: 200, style: PEN, fill: null })?.ids[0] ?? "";
    engine.select([id]);
    const b = engine.state().selectionBounds!;
    const [sx, sy] = worldToScreen(engine.camera(), b.x0, b.y0);
    const keep = engine.selectionKeepOut();
    expect(keep).toHaveLength(13);
    expect(keep).toContainEqual({ x: sx - 12, y: sy - 12, w: 24, h: 24 });
    const [rx, ry] = worldToScreen(engine.camera(), b.x1, b.y1);
    expect(keep.some((r) => r.x + r.w / 2 > rx && r.y + r.h / 2 > ry)).toBe(true);
  });
});

describe("createEngine — Alt (C9)", () => {
  it("Alt suivie (C9, G8) : ctx.alt() vrai entre keydown et keyup, faux après releaseKeys ; la touche n'est pas prise", () => {
    let seen: ToolContext | null = null;
    const engine = createEngine({
      doc: realCore.blank(),
      renderer: new FakeRenderer(),
      frames: new Frames(),
      tools: {
        pen: (ctx) => {
          seen = ctx;
          return fakeTool("pen", [], ctx);
        },
        eraser: (ctx) => fakeTool("eraser", [], ctx),
      },
    });
    const alt = (): boolean => (seen as ToolContext | null)?.alt?.() === true;
    expect(alt()).toBe(false);
    expect(engine.key(key("Alt", { altKey: true }))).toBe(false);
    expect(alt()).toBe(true);
    expect(engine.keyUp(key("Alt"))).toBe(false);
    expect(alt()).toBe(false);
    engine.key(key("Alt", { altKey: true }));
    engine.releaseKeys();
    expect(alt()).toBe(false);
  });
});

/** Faux outil Tableau : journalise ; `setCell` change la cellule publiée et prévient le moteur (stateChanged). */
function fakeTableTool(ctx: ToolContext, log: string[]) {
  let cell: TableCellState | null = null;
  let clears = false;
  let ranges = false;
  let fmt: FormatState | null = null;
  const tool: TableTool = {
    begin: () => {
      log.push("table.begin");
    },
    extend: () => undefined,
    frame: () => undefined,
    close: () => undefined,
    live: () => NO_LIVE,
    active: () => false,
      typing: () => false,
    cell: () => (cell === null ? null : { id: cell.id, row: "r", col: "c" }),
    cellState: () => cell,
    act: (a) => {
      log.push(`act ${a}`);
    },
    look: (l) => {
      log.push(`look ${l.key}`);
    },
    fill: (c) => {
      log.push(`fill ${String(c)}`);
    },
    clearCell: () => {
      log.push("clear");
      return clears;
    },
    clearRange: () => {
      log.push("clearRange");
      return ranges;
    },
    prune: () => {
      log.push("prune");
    },
    navigate: () => false,
    compositionStart: () => undefined,
    compositionEnd: () => undefined,
    requestCommit: () => undefined,
    checkpoint: () => false,
    format: (a) => {
      log.push(`table.format ${a.type}`);
    },
    formatState: () => fmt,
    formatChanged: () => ctx.stateChanged?.(),
  };
  return {
    tool,
    setFormat(f: FormatState | null): void {
      fmt = f;
      ctx.stateChanged?.();
    },
    setCell(c: TableCellState | null): void {
      cell = c;
      ctx.stateChanged?.();
    },
    setClears(v: boolean): void {
      clears = v;
    },
    setRanges(v: boolean): void {
      ranges = v;
    },
  };
}

describe("panique du cœur (OS8)", () => {
  const panic = (): never => { throw new WebAssembly.RuntimeError("unreachable"); };
  const lost = (): never => { throw new CoreLostError(null); };
  it.each([["commande", "apply"], ["annulation", "undo"]] as const)("%s : l'erreur part vers la page ; rouvert, le document est repeint et les boutons relus ; perdu, rien n'est relu", (_, call) => {
    const { doc, engine } = setup();
    const page = doc.pageIds()[0]!;
    engine.addPage();
    const act = (): unknown => (call === "undo" ? engine.undo() : engine.addPage());
    let states = 0;
    engine.onState(() => { states += 1; });
    const spy = vi.spyOn(doc, call).mockImplementationOnce(panic);
    expect(act).toThrow(WebAssembly.RuntimeError);
    expect(states).toBeGreaterThan(0);
    expect(engine.state().error).toBeNull(); // « unreachable » n'est pas un message pour l'utilisateur
    states = 0;
    spy.mockImplementationOnce(lost);
    expect(act).toThrow(CoreLostError);
    expect(states).toBe(0);
    expect(doc.pageIds()).toContain(page);
  });
});

function setupTable() {
  const doc = realCore.blank();
  const frames = new Frames();
  const renderer = new FakeRenderer();
  const log: string[] = [];
  const holder: { t?: ReturnType<typeof fakeTableTool> } = {};
  const tools: ToolFactories = {
    pen: (ctx) => fakeTool("pen", log, ctx),
    eraser: (ctx) => fakeTool("eraser", log, ctx),
    table: (ctx) => {
      holder.t = fakeTableTool(ctx, log);
      return holder.t.tool;
    },
  };
  const engine = createEngine({ doc, renderer, frames, tools });
  const table = holder.t;
  if (table === undefined) throw new Error("outil Tableau non créé");
  return { doc, engine, log, table };
}

describe("moteur — outil Tableau (C10a, contrat T4)", () => {
  it("PR 74 : Alt+E et Alt+→ hors de l'outil Tableau : aucune action ; avec l'outil Tableau : prises", () => {
    const { engine, log, table } = setupTable();
    table.setCell(CELL);
    engine.setTool("pen");
    const alt = (code: string, k: string): KeyLike => ({ key: k, code, ctrlKey: false, metaKey: false, shiftKey: false, altKey: true, isComposing: false, target: null });
    expect(engine.key(alt("KeyE", "e"))).toBe(false);
    engine.key(alt("ArrowRight", "ArrowRight"));
    expect(log.some((l) => l.startsWith("act "))).toBe(false);
    engine.setTool("table");
    expect(engine.key(alt("KeyE", "e"))).toBe(true);
    expect(log).toContain("act header-toggle");
  });
  const CELL: TableCellState = { id: "t", row: 0, col: 1, rows: 3, cols: 4 };
  it("S11 : Ctrl+Maj+↑ avec l'outil Tableau et une case : row-up", () => {
    const { engine, log, table } = setupTable();
    table.setCell(CELL);
    engine.setTool("table");
    expect(engine.key({ key: "ArrowUp", code: "ArrowUp", ctrlKey: true, metaKey: false, shiftKey: true, altKey: false, isComposing: false, target: null })).toBe(true);
    expect(log).toContain("act row-up");
  });

  it("S11 (négatif) : hors de l'outil Tableau, Ctrl+Maj+↑ ne va pas à la table, même case active (il reste au premier plan)", () => {
    const { engine, log, table } = setupTable();
    table.setCell(CELL);
    engine.key({ key: "ArrowUp", code: "ArrowUp", ctrlKey: true, metaKey: false, shiftKey: true, altKey: false, isComposing: false, target: null });
    expect(log).not.toContain("act row-up");
    engine.setTool("table");
    engine.key({ key: "ArrowUp", code: "ArrowUp", ctrlKey: true, metaKey: false, shiftKey: true, altKey: false, isComposing: false, target: null });
    expect(log).toContain("act row-up");
  });

  it("D15 : tableLook relaie à l'outil Tableau ; Alt+Maj+C avec une case : ha-next", () => {
    const { engine, log, table } = setupTable();
    engine.setTool("table");
    engine.tableLook({ key: "va", value: "bottom" });
    expect(log).toContain("look va");
    table.setCell(CELL);
    expect(engine.key({ key: "C", code: "KeyC", ctrlKey: false, metaKey: false, shiftKey: true, altKey: true, isComposing: false, target: null })).toBe(true);
    expect(log).toContain("act ha-next");
  });

  it("Alt+I sans cellule active : la touche passe ; avec une cellule : cell-image", () => {
    const { engine, log, table } = setupTable();
    engine.setTool("table");
    const alt = (code: string) => ({ key: code.slice(3).toLowerCase(), code, ctrlKey: false, metaKey: false, shiftKey: false, altKey: true, isComposing: false, target: null });
    expect(engine.key(alt("KeyI"))).toBe(false);
    expect(log).not.toContain("act cell-image");
    table.setCell(CELL);
    expect(engine.key(alt("KeyI"))).toBe(true);
    expect(log).toContain("act cell-image");
  });

  it("tableCell : publié par l'outil ; stateChanged émet un état", () => {
    const { engine, table } = setupTable();
    const seen: (TableCellState | null)[] = [];
    engine.onState((s) => seen.push(s.tableCell));
    expect(engine.state().tableCell).toBeNull();
    table.setCell(CELL);
    expect(seen[seen.length - 1]).toEqual(CELL);
    expect(engine.state().tableCell).toEqual(CELL);
  });

  it("prune de l'outil Tableau après chaque commande et chaque annuler / rétablir (I1)", () => {
    const { doc, engine, log } = setupTable();
    engine.run({ type: "AddPage", after: doc.pageIds()[0] ?? null });
    expect(log.filter((l) => l === "prune")).toHaveLength(1);
    engine.undo();
    engine.redo();
    expect(log.filter((l) => l === "prune")).toHaveLength(3);
  });

  it("Suppr avec l'outil Tableau (T7) : pris si l'outil vide une cellule, sinon rien ; autre outil : clearCell jamais appelé", () => {
    const { engine, log, table } = setupTable();
    engine.setTool("table");
    table.setClears(true);
    expect(engine.key(key("Delete"))).toBe(true);
    table.setClears(false);
    expect(engine.key(key("Backspace"))).toBe(false);
    expect(log.filter((l) => l === "clear")).toHaveLength(2);
    engine.setTool("pen");
    expect(engine.key(key("Delete"))).toBe(false);
    expect(log.filter((l) => l === "clear")).toHaveLength(2);
  });

  it("tableAction, tableFill : délégués à l'outil Tableau", () => {
    const { engine, log } = setupTable();
    engine.tableAction("row-insert");
    engine.tableAction("uniform");
    engine.tableFill("#fef08a");
    engine.tableFill(null);
    expect(log.filter((l) => l.startsWith("act") || l.startsWith("fill"))).toEqual(["act row-insert", "act uniform", "fill #fef08a", "fill null"]);
  });

  it("geste avec l'outil Tableau : begin reçu par l'outil", () => {
    const { engine, log } = setupTable();
    engine.setTool("table");
    engine.sink.begin(1, "table", [sample]);
    expect(log).toContain("table.begin");
  });

  it("sans fabrique table : outil inerte, tableCell null, actions et Suppr sans effet", () => {
    const { engine } = setup();
    engine.setTool("table");
    expect(engine.state().tableCell).toBeNull();
    engine.tableAction("uniform");
    engine.tableFill(null);
    expect(engine.key(key("Delete"))).toBe(false);
  });
});

function setupRealTable() {
  const doc = realCore.blank();
  const frames = new Frames();
  const renderer = new FakeRenderer();
  const log: string[] = [];
  const host: TextEditorHost & { text: string } = {
    text: "",
    open(s: TextEditSession) {
      host.text = s.initial;
    },
    close() {},
    value: () => host.text,
    spans: () => plainSpans(host.text),
    format: () => undefined,
    formatState: () => null,
  };
  let pick: ((c: number, r: number) => void) | null = null;
  const picker: TablePicker = {
    open: (_at, p) => {
      pick = p;
    },
    close: () => {
      pick = null;
    },
    isOpen: () => pick !== null,
  };
  const holder: { t?: TableTool } = {};
  const tools: ToolFactories = {
    pen: (ctx) => fakeTool("pen", log, ctx),
    eraser: (ctx) => fakeTool("eraser", log, ctx),
    table: (ctx, style) => {
      holder.t = createTableTool(ctx, host, picker, style, (s) => s.length * 10);
      return holder.t;
    },
  };
  const engine = createEngine({ doc, renderer, frames, tools });
  const tool = holder.t;
  if (tool === undefined) throw new Error("outil Tableau non créé");
  engine.setTool("table");
  /** Clic au point monde (caméra identité) puis choix cols × rows dans la grille. */
  const create = (x: number, y: number, cols: number, rows: number): void => {
    engine.sink.begin(1, "table", [{ ...sample, x, y }]);
    engine.sink.close(1, "end");
    const p = pick;
    pick = null;
    p?.(cols, rows);
  };
  return { doc, engine, host, tool, create };
}

describe("moteur et outil Tableau (C10a, S2)", () => {
  it("Ctrl+Z qui retire la ligne de la cellule active : tableCell null (I1)", () => {
    const { engine, tool, create } = setupRealTable();
    create(100, 200, 2, 1);
    expect(engine.state().tableCell).toMatchObject({ row: 0, col: 0, rows: 1, cols: 2 });
    tool.navigate("next");
    tool.navigate("next");
    tool.requestCommit();
    expect(engine.state().tableCell).toMatchObject({ row: 1, col: 0, rows: 2 });
    expect(engine.key(key("z", { ctrlKey: true }))).toBe(true);
    expect(engine.state().tableCell).toBeNull();
  });

  it("Suppr, outil Tableau, cellule active : vide la cellule, une étape ; outil Sélection : Suppr à la sélection", () => {
    const { doc, engine, host, tool, create } = setupRealTable();
    create(100, 200, 2, 2);
    host.text = "xy";
    tool.requestCommit();
    const v = doc.version();
    expect(engine.key(key("Delete"))).toBe(true);
    expect(doc.version()).toBe(v + 1);
    engine.setTool("select");
    expect(engine.state().tableCell).toBeNull();
    expect(engine.key(key("Delete"))).toBe(false);
  });

  it("− Ligne par engine.tableAction : la cellule active passe à la voisine, l'état suit", () => {
    const { engine, tool, create } = setupRealTable();
    create(100, 200, 1, 3);
    tool.navigate("next");
    tool.requestCommit();
    engine.tableAction("row-remove");
    expect(engine.state().tableCell).toMatchObject({ row: 1, col: 0, rows: 2 });
  });
});

describe("moteur — C10b (F29, F14)", () => {
  const tableEl = (id: string, merged: boolean, shades: number): ElementView => ({
    id,
    kind: "table",
    transform: [1, 0, 0, 1, 0, 0],
    table: {
      color: "#000000",
      size: 36,
      cols: [{ id: "c1", width: 100 }, { id: "c2", width: 100 }],
      rows: [{ id: "r1", height: 64 }],
      cells: Array.from({ length: shades }, (_, i) => ({ row: "r1", col: `c${i + 1}`, text: "", fill: null, shade: "#94a3b8", spans: [{ text: "", attrs: {} }] })),
      merges: merged ? [{ row: "r1", col: "c1", rows: 1, cols: 2 }] : [],
    },
  });

  it("tableMerges, tableShades : comptés sur tous les tableaux de la page montrée, quel que soit l'outil (F29, S1)", () => {
    const { doc, engine } = setup();
    const page = doc.pageIds()[0] ?? "";
    const els = new Map<string, ElementView>([["a", tableEl("a", true, 2)], ["b", tableEl("b", false, 1)]]);
    const realIds = doc.elementIds.bind(doc);
    const realEl = doc.element.bind(doc);
    doc.elementIds = (p) => (p === page ? [...realIds(p), ...els.keys()] : realIds(p));
    const realKind = doc.elementIdsOfKind.bind(doc);
    doc.elementIdsOfKind = (p, k) => (p === page && k === "table" ? [...realKind(p, k), ...els.keys()] : realKind(p, k));
    doc.element = (id) => els.get(id) ?? realEl(id);
    engine.run({ type: "AddPage", after: page });
    expect([engine.state().tableMerges, engine.state().tableShades]).toEqual([1, 3]);
    engine.setTool("pen");
    expect([engine.state().tableMerges, engine.state().tableShades]).toEqual([1, 3]);
    els.delete("b");
    engine.run({ type: "AddPage", after: page });
    expect([engine.state().tableMerges, engine.state().tableShades]).toEqual([1, 2]);
  });

  it("S12 : tableOpens : compte les caches ouverts de la page montrée (boucle tableCounts)", () => {
    const { doc, engine } = setup();
    const page = doc.pageIds()[0] ?? "";
    const base = tableEl("a", false, 2);
    const el: ElementView = base.kind === "table" ? { ...base, table: { ...base.table, cells: base.table.cells.map((c, i) => (i === 0 ? { ...c, open: true as const } : c)) } } : base;
    const realIds = doc.elementIds.bind(doc);
    const realEl = doc.element.bind(doc);
    doc.elementIds = (p) => (p === page ? [...realIds(p), "a"] : realIds(p));
    const realKind = doc.elementIdsOfKind.bind(doc);
    doc.elementIdsOfKind = (p, k) => (p === page && k === "table" ? [...realKind(p, k), "a"] : realKind(p, k));
    doc.element = (id) => (id === "a" ? el : realEl(id));
    engine.run({ type: "AddPage", after: page });
    expect([engine.state().tableShades, engine.state().tableOpens]).toEqual([2, 1]);
  });

  it("C4 (HS7) : tableOpens : une case « ouverte » sans ombrage n'est pas un cache ouvert", () => {
    const { doc, engine } = setup();
    const page = doc.pageIds()[0] ?? "";
    const base = tableEl("a", false, 2);
    if (base.kind !== "table") throw new Error("tableau");
    const first = base.table.cells[0];
    if (first === undefined) throw new Error("case");
    const cells = [...base.table.cells.map((c, i) => (i === 0 ? { ...c, open: true as const } : c)), { ...first, row: "zz", col: "zz", shade: null, open: true as const }];
    const el: ElementView = { ...base, table: { ...base.table, cells } };
    const realIds = doc.elementIds.bind(doc);
    const realEl = doc.element.bind(doc);
    doc.elementIds = (p) => (p === page ? [...realIds(p), "a"] : realIds(p));
    const realKind = doc.elementIdsOfKind.bind(doc);
    doc.elementIdsOfKind = (p, k) => (p === page && k === "table" ? [...realKind(p, k), "a"] : realKind(p, k));
    doc.element = (id) => (id === "a" ? el : realEl(id));
    engine.run({ type: "AddPage", after: page });
    expect([engine.state().tableShades, engine.state().tableOpens]).toEqual([2, 1]);
  });

  it("OE23 (Q7) : tableMerges, tableShades : seule la vue des candidats « table » est lue, jamais celle d'un trait", () => {
    const { doc, engine } = setup();
    const page = doc.pageIds()[0] ?? "";
    const stroke = doc.apply({ type: "CommitStroke", page, points: new Float32Array([10, 10, 0.5, 20, 20, 0.5]), style: PEN }).ids[0] ?? "";
    const table = doc.apply({ type: "AddTable", page, x: 100, y: 200, cols: 2, rows: 1, colWidth: 100, rowHeight: 64, color: "#000000", size: 36 }).ids[0] ?? "";
    const read = vi.spyOn(doc, "element");
    expect([engine.state().tableMerges, engine.state().tableShades]).toEqual([0, 0]);
    const ids = read.mock.calls.map(([id]) => id);
    expect(ids).toContain(table);
    expect(ids).not.toContain(stroke);
  });

  it("OE23 (H4) : un candidat « table » dont la vue n'est pas un tableau (mal formé, vue unknown) ne compte pas", () => {
    const { doc, engine } = setup();
    const page = doc.pageIds()[0] ?? "";
    const views = new Map<string, ElementView>([
      ["a", tableEl("a", true, 2)],
      ["m", { id: "m", kind: "unknown", transform: [1, 0, 0, 1, 0, 0], unknown: { sourceKind: "table", w: 10, h: 10 } }],
    ]);
    const realEl = doc.element.bind(doc);
    doc.elementIdsOfKind = (p, k) => (p === page && k === "table" ? [...views.keys()] : []);
    doc.element = (id) => views.get(id) ?? realEl(id);
    engine.run({ type: "AddPage", after: page });
    expect([engine.state().tableMerges, engine.state().tableShades]).toEqual([1, 2]);
  });

  it("textStyle : couleur du stylo, taille par défaut (cible d'import, F21)", () => {
    const { engine } = setup();
    engine.setPenStyle({ color: "#1d4ed8", width: 4 });
    expect(engine.textStyle()).toEqual({ color: "#1d4ed8", size: DEFAULT_TEXT_SIZE });
  });

  it("Échap avec l'outil Tableau (PC18) : pris si l'outil retire une plage ; sinon rien ; autre outil : jamais appelé", () => {
    const { engine, log, table } = setupTable();
    engine.setTool("table");
    table.setRanges(true);
    expect(engine.key(key("Escape"))).toBe(true);
    table.setRanges(false);
    expect(engine.key(key("Escape"))).toBe(false);
    engine.setTool("pen");
    expect(engine.key(key("Escape"))).toBe(false);
    expect(log.filter((l) => l === "clearRange")).toHaveLength(2);
  });
});

/** Faux outil Texte (C7b) : journalise les actions de format ; `setFormat` change l'état publié et prévient le moteur. */
function fakeTextTool(ctx: ToolContext, log: string[]) {
  let fmt: FormatState | null = null;
  const tool: TextTool = {
    begin: () => undefined,
    extend: () => undefined,
    frame: () => undefined,
    close: () => undefined,
    live: () => NO_LIVE,
    active: () => false,
    editing: () => null,
    composing: () => false,
    compositionStart: () => undefined,
    compositionEnd: () => undefined,
    requestCommit: () => undefined,
    checkpoint: () => false,
    format: (a) => {
      log.push(`text.format ${a.type}`);
    },
    formatState: () => fmt,
    formatChanged: () => ctx.stateChanged?.(),
    edit: () => false,
    openLabel: (id) => {
      log.push(`text.openLabel ${id}`);
      return true;
    },
  };
  return {
    tool,
    setFormat(f: FormatState | null): void {
      fmt = f;
      ctx.stateChanged?.();
    },
  };
}

function setupFormat() {
  const doc = realCore.blank();
  const frames = new Frames();
  const renderer = new FakeRenderer();
  const log: string[] = [];
  const holder: { text?: ReturnType<typeof fakeTextTool>; table?: ReturnType<typeof fakeTableTool> } = {};
  const tools: ToolFactories = {
    pen: (ctx) => fakeTool("pen", log, ctx),
    eraser: (ctx) => fakeTool("eraser", log, ctx),
    text: (ctx) => {
      holder.text = fakeTextTool(ctx, log);
      return holder.text.tool;
    },
    table: (ctx) => {
      holder.table = fakeTableTool(ctx, log);
      return holder.table.tool;
    },
  };
  const engine = createEngine({ doc, renderer, frames, tools });
  const { text, table } = holder;
  if (text === undefined || table === undefined) throw new Error("outils non créés");
  return { engine, log, text, table };
}

describe("moteur — barre de format (C7b, DAR4)", () => {
  const BOLD: FormatState = { bold: true, italic: false, underline: false, size: 36, color: "default", script: null };

  it("textFormat(a) : relayé à l'outil Texte ou Tableau actif ; autre outil : rien", () => {
    const { engine, log } = setupFormat();
    engine.setTool("text");
    engine.textFormat({ type: "bold" });
    engine.setTool("table");
    engine.textFormat({ type: "italic" });
    engine.setTool("pen");
    engine.textFormat({ type: "underline" });
    expect(log.filter((l) => l.includes(".format"))).toEqual(["text.format bold", "table.format italic"]);
  });

  it("state().textFormat : celui de l'outil actif ; stateChanged republie ; autre outil : null", () => {
    const { engine, text, table } = setupFormat();
    const seen: (FormatState | null)[] = [];
    engine.onState((s) => seen.push(s.textFormat));
    engine.setTool("text");
    text.setFormat(BOLD);
    expect(seen.at(-1)).toEqual(BOLD);
    expect(engine.state().textFormat).toEqual(BOLD);
    engine.setTool("table");
    expect(engine.state().textFormat).toBeNull();
    table.setFormat({ ...BOLD, bold: false });
    expect(engine.state().textFormat).toEqual({ ...BOLD, bold: false });
    engine.setTool("pen");
    expect(engine.state().textFormat).toBeNull();
  });

  it("sans fabrique text ni table : textFormat null, action sans effet", () => {
    const { engine } = setup();
    engine.setTool("text");
    expect(engine.state().textFormat).toBeNull();
    expect(() => engine.textFormat({ type: "bold" })).not.toThrow();
  });
});

describe("moteur — pot (C6a)", () => {
  const inert: GestureTool = { begin() {}, extend() {}, frame() {}, close() {}, live: () => NO_LIVE, active: () => false };

  it("drawScene reçoit le fond de la page montrée (DA4)", () => {
    const { doc, engine, frames, renderer } = setup();
    engine.redraw();
    frames.tick();
    expect(renderer.scenes.at(-1)?.page.background).toBe("#ffffff");
    const page = doc.page.bind(doc);
    doc.page = (id) => {
      const p = page(id);
      return p === null ? null : { ...p, background: "#bfdbfe" };
    };
    engine.redraw();
    frames.tick();
    expect(renderer.scenes.at(-1)?.page.background).toBe("#bfdbfe");
  });

  it("drawScene reçoit largeur, hauteur et mode de la page montrée (T10 : plus de Page 1920 × 1080 par défaut)", () => {
    const { doc, engine, frames, renderer } = setup();
    const page = doc.page.bind(doc);
    doc.page = (id) => {
      const p = page(id);
      return p === null ? null : { ...p, width: 1080, height: 1920, mode: "page" };
    };
    engine.redraw();
    frames.tick();
    expect(renderer.scenes.at(-1)?.page).toMatchObject({ width: 1080, height: 1920, mode: "page" });
  });

  it("setPageMode réajuste la caméra par fitPage (T10)", () => {
    const { engine } = setup();
    const fit = vi.spyOn(engine, "fitPage");
    expect(engine.setPageMode("infinite")).toBe(true);
    expect(fit).toHaveBeenCalledTimes(1);
  });

  it("setPageMode au mode déjà actif : pas de recadrage (T18)", () => {
    const { engine } = setup();
    engine.resize(1000, 800, 1);
    const fit = vi.spyOn(engine, "fitPage");
    expect(engine.setPageMode("landscape")).toBe(true);
    expect(fit).not.toHaveBeenCalled();
    expect(engine.setPageMode("infinite")).toBe(true);
    expect(fit).toHaveBeenCalledTimes(1);
    expect(engine.setPageMode("infinite")).toBe(true);
    expect(fit).toHaveBeenCalledTimes(1);
  });

  it("fitPage : page paysage au fond PDF A4 (cadre plus haut que large) cadrée par la largeur ; page portrait choisie : largeur aussi (décision 10, T18 ; OG24)", () => {
    const pdf = realCore.fromPdfPages({ id: "ab".repeat(32), name: "a.pdf", mime: "application/pdf", size: 3 }, [{ w: 595, h: 842 }]);
    const mk = (doc: typeof pdf) => createEngine({ doc, renderer: new FakeRenderer(), frames: new Frames(), tools: { pen: (ctx) => fakeTool("pen", [], ctx), eraser: (ctx) => fakeTool("eraser", [], ctx) } });
    const view = pdf.page(pdf.pageIds()[0]!)!;
    expect(view.height).toBeLessThan(view.width);
    expect(view.backdrop?.rect?.y1).toBeGreaterThan(view.width);
    const e = mk(pdf);
    e.resize(1000, 800, 1);
    expect(e.camera()).toEqual(fitWidth(1000, 800));
    const { engine } = setup();
    engine.resize(1000, 800, 1);
    engine.setPageMode("portrait");
    const portrait = fitFor("portrait", 1000, 800, { x0: 0, y0: 0, x1: 1920, y1: (1920 * 16) / 9 }, null, 16);
    expect(engine.camera().zoom).toBeCloseTo(portrait.zoom, 6);
  });

  it("page paysage au fond PDF A4 : affichée portrait, elle a l'ascenseur ; bas du fond à 16 px du bas (OG27, P2 de la PR 68)", () => {
    const pdf = realCore.fromPdfPages({ id: "ab".repeat(32), name: "a.pdf", mime: "application/pdf", size: 3 }, [{ w: 595, h: 842 }]);
    const e = createEngine({ doc: pdf, renderer: new FakeRenderer(), frames: new Frames(), tools: { pen: (ctx) => fakeTool("pen", [], ctx), eraser: (ctx) => fakeTool("eraser", [], ctx) }, fitTop: () => 100 });
    e.resize(1000, 800, 1);
    expect(e.state().pageLayout).toBe("portrait");
    expect(e.camera()).toEqual(fitWidth(1000, 800, 1920, 0.95, 100));
    const s = e.pageScroll()!;
    expect(s).not.toBeNull();
    expect(s.at).toBe(0);
    expect(e.scrollPageTo(1)).toBe(true);
    const view = pdf.page(pdf.pageIds()[0]!)!;
    const cam = e.camera();
    expect(cam.ty + view.backdrop!.rect!.y1 * cam.zoom).toBeCloseTo(800 - 16, 6);
  });

  describe("îlot du haut déplacé : ajustement et ascenseur recalés (OG27)", () => {
    const moving = () => {
      let top = 100;
      const s = setup({ fitTop: () => top });
      s.engine.resize(1000, 800, 1);
      s.engine.setPageMode("portrait");
      s.engine.fitPage();
      return { ...s, setTop: (t: number) => (top = t) };
    };
    it("vue encore ajustée : réajustée sous le nouveau haut, l'ascenseur suit", () => {
      const { engine, setTop } = moving();
      setTop(40);
      expect(engine.topChanged()).toBe(true);
      expect(engine.camera()).toEqual(fitWidth(1000, 800, 1920, 0.95, 40));
      expect(engine.pageScroll()).toMatchObject({ at: 0, top: 40, span: 800 - 40 - 16 });
    });
    it("vue défilée : caméra gardée, l'ascenseur relit ses bornes", () => {
      const { engine, setTop } = moving();
      engine.scrollPageBy(200);
      const before = engine.camera();
      const at = engine.pageScroll()!.at;
      setTop(40);
      expect(engine.topChanged()).toBe(false);
      expect(engine.camera()).toEqual(before);
      expect(engine.pageScroll()!.top).toBe(40);
      expect(engine.pageScroll()!.at).not.toBe(at);
    });
    it("page quittée encore ajustée : réajustée à son retour", () => {
      const { engine, setTop } = moving();
      const p1 = engine.state().page;
      engine.addPage();
      setTop(40);
      engine.topChanged();
      engine.showPage(p1);
      expect(engine.camera()).toEqual(fitWidth(1000, 800, 1920, 0.95, 40));
    });
    it("vue ajustée : seul le haut se décale ; zoom gardé après un redimensionnement (HL3-6)", () => {
      const { engine, setTop } = moving();
      engine.resize(1400, 800, 1);
      const before = engine.camera();
      setTop(40);
      expect(engine.topChanged()).toBe(true);
      expect(engine.camera()).toEqual({ ...before, ty: before.ty - 60 });
    });
    it("Infini : rien (l'ajustement suit le contenu, aucun ascenseur)", () => {
      const { engine, setTop } = moving();
      engine.setPageMode("infinite");
      engine.fitPage();
      const before = engine.camera();
      setTop(40);
      expect(engine.topChanged()).toBe(false);
      expect(engine.camera()).toBe(before);
    });
    it("4:3 (OH72) : vue ajustée, réajustée en entier sous le nouveau haut (zoom compris), le bas reste visible", () => {
      const { engine, setTop } = moving();
      engine.setPageMode("four-three");
      engine.fitPage();
      const frame = { x0: 0, y0: 0, x1: 1920, y1: 1440 };
      for (const top of [40, 300]) {
        setTop(top);
        expect(engine.topChanged()).toBe(true);
        const c = engine.camera();
        expect(c).toEqual(fitFor("four-three", 1000, 800, frame, null, top));
        expect(1440 * c.zoom + c.ty).toBeLessThanOrEqual(800);
      }
    });
    it("haut inchangé : rien", () => {
      const { engine } = moving();
      const before = engine.camera();
      expect(engine.topChanged()).toBe(false);
      expect(engine.camera()).toBe(before);
    });
  });

  it("setFillColor : défaut rouge, couleur valide gardée, invalide ignorée, null = « Aucune » ; le stylo ne change pas (D16)", () => {
    const { engine } = setup();
    expect(engine.state().fillColor).toBe("#dc2626");
    engine.setFillColor("#facc15");
    expect(engine.state().fillColor).toBe("#facc15");
    engine.setFillColor("");
    engine.setFillColor("pas une couleur !");
    expect(engine.state().fillColor).toBe("#facc15");
    engine.setFillColor(null);
    expect(engine.state().fillColor).toBeNull();
    expect(engine.textStyle().color).toBe("#000000");
  });

  it("fabrique fill : reçoit la couleur courante ; setTool(fill) : outil Pot actif", () => {
    const got: { color?: () => string | null } = {};
    const engine = createEngine({
      doc: realCore.blank(),
      renderer: new FakeRenderer(),
      frames: new Frames(),
      tools: {
        pen: () => inert,
        eraser: () => inert,
        fill: (_ctx, c) => {
          got.color = c;
          return { ...inert, key: () => false };
        },
      },
    });
    engine.setFillColor("#16a34a");
    expect(got.color?.()).toBe("#16a34a");
    engine.setTool("fill");
    expect(engine.state().tool).toBe("fill");
  });

  it("C6b fabrique fill : tolérance 5 par défaut, arrondie et bornée à 0-100, lue par l'outil (B10)", () => {
    const got: { tolerance?: () => number } = {};
    const engine = createEngine({
      doc: realCore.blank(),
      renderer: new FakeRenderer(),
      frames: new Frames(),
      tools: {
        pen: () => inert,
        eraser: () => inert,
        fill: (_ctx, _c, t) => {
          got.tolerance = t;
          return { ...inert, key: () => false };
        },
      },
    });
    expect([engine.state().fillTolerance, got.tolerance?.()]).toEqual([5, 5]);
    engine.setFillTolerance(12.6);
    expect(got.tolerance?.()).toBe(13);
    engine.setFillTolerance(250);
    expect(engine.state().fillTolerance).toBe(100);
    engine.setFillTolerance(-3);
    expect(engine.state().fillTolerance).toBe(0);
    engine.setFillTolerance(Number.NaN);
    expect(engine.state().fillTolerance).toBe(0);
  });
});

describe("moteur — C3", () => {
  function c3() {
    const doc = realCore.blank();
    const tools: ToolFactories = {
      pen: (ctx) => fakeTool("pen", [], ctx),
      eraser: (ctx) => fakeTool("eraser", [], ctx),
      select: (ctx) => createSelectTool(ctx),
    };
    const engine = createEngine({ doc, renderer: new FakeRenderer(), frames: new Frames(), tools });
    const page = engine.state().page;
    const rect = (x: number): string =>
      doc.apply({ type: "AddShape", page, shape: "rect", x0: x, y0: 100, x1: x + 50, y1: 150, style: PEN, fill: null }).ids[0] ?? "";
    const ctrl = (key: string, shiftKey = false): KeyLike => ({ key, ctrlKey: true, metaKey: false, shiftKey, altKey: false, isComposing: false, target: null });
    return { doc, engine, page, rect, ctrl };
  }
  /** Sélection posée par un vrai geste de rectangle de l'outil Sélection. */
  const band = (engine: ReturnType<typeof createEngine>, x0: number, x1: number): void => {
    engine.setTool("select");
    engine.sink.begin(1, "select", [{ ...sample, x: x0, y: 50 }]);
    engine.sink.extend(1, [{ ...sample, x: x1, y: 250 }], []);
    engine.sink.close(1, "end");
  };

  it("état : unités et groupe de la sélection", () => {
    const { engine, rect } = c3();
    rect(100);
    rect(300);
    expect(engine.state()).toMatchObject({ selectionUnits: 0, selectionGrouped: false });
    band(engine, 50, 400);
    expect(engine.state()).toMatchObject({ selectionUnits: 2, selectionGrouped: false });
  });
  it("group() : une étape, sélection gardée, une seule unité ensuite", () => {
    const { engine, doc, rect } = c3();
    const a = rect(100);
    const b = rect(300);
    band(engine, 50, 400);
    expect(engine.group()).toBe(true);
    expect(engine.state()).toMatchObject({ selection: [a, b], selectionUnits: 1, selectionGrouped: true });
    expect(doc.element(a)?.group).toEqual(doc.element(b)?.group);
    engine.undo();
    expect(doc.element(a)?.group).toBeUndefined();
  });
  it("group() sous deux unités : faux, aucune écriture", () => {
    const { engine, doc, rect } = c3();
    rect(100);
    band(engine, 50, 200);
    const v = doc.version();
    expect(engine.group()).toBe(false);
    expect(doc.version()).toBe(v);
  });
  it("ungroup() : sans groupe faux ; avec groupe une étape", () => {
    const { engine, rect } = c3();
    rect(100);
    rect(300);
    band(engine, 50, 400);
    expect(engine.ungroup()).toBe(false);
    engine.group();
    expect(engine.ungroup()).toBe(true);
    expect(engine.state()).toMatchObject({ selectionUnits: 2, selectionGrouped: false });
  });
  it("Ctrl+G groupe, Ctrl+Maj+G dégroupe ; la touche est prise même sans effet", () => {
    const { engine, rect, ctrl } = c3();
    rect(100);
    rect(300);
    expect(engine.key(ctrl("g"))).toBe(true); // rien de sélectionné : pris, sans effet
    band(engine, 50, 400);
    expect(engine.key(ctrl("g"))).toBe(true);
    expect(engine.state().selectionGrouped).toBe(true);
    expect(engine.key(ctrl("G", true))).toBe(true);
    expect(engine.state().selectionGrouped).toBe(false);
  });
  it("insertFragment : outil Sélection, objets insérés sélectionnés, une étape", () => {
    const { engine, doc, page, rect } = c3();
    const s = realCore.blank();
    const sp = s.pageIds()[0]!;
    const x = s.apply({ type: "AddShape", page: sp, shape: "rect", x0: 0, y0: 0, x1: 10, y1: 10, style: PEN, fill: null }).ids[0]!;
    rect(100);
    engine.setTool("pen");
    const c = engine.insertFragment(s.extract(sp, [x]), 24, 24);
    expect(c?.ids).toHaveLength(1);
    expect(engine.state()).toMatchObject({ tool: "select", selection: c?.ids });
    expect(doc.elementIds(page)).toHaveLength(2);
    engine.undo();
    expect(doc.elementIds(page)).toHaveLength(1);
  });
  it("insertFragment : l'écriture de l'outil quitté (texte ouvert validé) passe avant l'insertion, Annuler retire l'insertion", () => {
    const doc = realCore.blank();
    let armed = false;
    const tools: ToolFactories = {
      pen: (ctx) => ({
        ...fakeTool("pen", [], ctx),
        leave: () => {
          if (!armed) return;
          armed = false;
          ctx.run({ type: "AddShape", page: ctx.page(), shape: "rect", x0: 500, y0: 500, x1: 510, y1: 510, style: PEN, fill: null });
        },
      }),
      eraser: (ctx) => fakeTool("eraser", [], ctx),
      select: (ctx) => createSelectTool(ctx),
    };
    const engine = createEngine({ doc, renderer: new FakeRenderer(), frames: new Frames(), tools });
    const page = engine.state().page;
    const s = realCore.blank();
    const sp = s.pageIds()[0]!;
    const x = s.apply({ type: "AddShape", page: sp, shape: "rect", x0: 0, y0: 0, x1: 10, y1: 10, style: PEN, fill: null }).ids[0]!;
    engine.setTool("pen");
    armed = true; // à la sortie de l'outil, il écrit (comme un texte ouvert qu'on valide)
    const c = engine.insertFragment(s.extract(sp, [x]), 24, 24);
    expect(doc.elementIds(page)).toHaveLength(2);
    engine.undo();
    expect(doc.elementIds(page)).toHaveLength(1); // l'insertion est annulée, pas l'écriture de l'outil
    expect(doc.elementIds(page)).not.toContain(c?.ids[0]);
  });
  it("insertFragment refusé : null, erreur dans l'état, outil inchangé", () => {
    const { engine } = c3();
    engine.setTool("pen");
    const s = realCore.blank();
    const sp = s.pageIds()[0]!;
    const x = s.apply({ type: "AddShape", page: sp, shape: "rect", x0: 0, y0: 0, x1: 10, y1: 10, style: PEN, fill: null }).ids[0]!;
    expect(engine.insertFragment(s.extract(sp, [x]), Number.NaN, 0)).toBeNull();
    expect(engine.state()).toMatchObject({ tool: "pen", error: "matrice invalide (six nombres finis, inversible)" });
  });
  it("insertPages : après la page montrée, la première insérée est montrée ; Annuler les retire", () => {
    const { engine, doc, page } = c3();
    const s = realCore.blank();
    s.apply({ type: "AddPage", after: s.pageIds()[0]! });
    const c = engine.insertPages(s);
    expect(c?.pages).toHaveLength(2);
    expect(doc.pageIds()).toEqual([page, ...(c?.pages ?? [])]);
    expect(engine.state().page).toBe(c?.pages[0]);
    engine.undo();
    expect(doc.pageIds()).toEqual([page]);
    expect(engine.state().page).toBe(page);
  });
});

describe("moteur — fond de page (C12)", () => {
  it("drawScene reçoit le fond lu dans doc.page(id), page par page ; page sans fond : null (PF14, PF29)", () => {
    const doc = realCore.fromPdfPages({ id: "ab".repeat(32), name: "a.pdf", mime: "application/pdf", size: 3 }, [{ w: 612, h: 792 }, { w: 612, h: 792 }]);
    const frames = new Frames();
    const renderer = new FakeRenderer();
    const engine = createEngine({ doc, renderer, frames, tools: { pen: (ctx) => fakeTool("pen", [], ctx), eraser: (ctx) => fakeTool("eraser", [], ctx) } });
    engine.resize(800, 600, 1);
    frames.tick();
    expect(renderer.scenes.at(-1)?.page.backdrop).toMatchObject({ kind: "pdf-page", page: 0 });
    engine.nextPage();
    frames.tick();
    expect(renderer.scenes.at(-1)?.page.backdrop).toMatchObject({ kind: "pdf-page", page: 1 });
    const blank = setup();
    blank.engine.resize(800, 600, 1);
    blank.frames.tick();
    expect(blank.renderer.scenes.at(-1)?.page.backdrop).toBeNull();
  });
});

describe("moteur — C5 (retouche d'image)", () => {
  const ASSET = { id: "ab".repeat(32), name: "a.png", mime: "image/png", size: 3 };
  function c5() {
    const doc = realCore.blank();
    const renderer = new FakeRenderer();
    const colorAt = vi.fn((_a: string, _x: number, _y: number): string | null => "#ffffff");
    const tools: ToolFactories = { pen: (ctx) => fakeTool("pen", [], ctx), eraser: (ctx) => fakeTool("eraser", [], ctx), select: (ctx) => createSelectTool(ctx) };
    const engine = createEngine({ doc, renderer, frames: new Frames(), tools, images: { colorAt } });
    const page = engine.state().page;
    const id = doc.apply({ type: "AddImage", page, asset: ASSET, w: 200, h: 150, matrix: [1, 0, 0, 1, 100, 100] }).ids[0] ?? "";
    const drag = (a: readonly [number, number], b: readonly [number, number], pointer = 2): void => {
      engine.sink.begin(pointer, "select", [{ ...sample, x: a[0], y: a[1] }]);
      engine.sink.extend(pointer, [{ ...sample, x: b[0], y: b[1] }], []);
      engine.sink.close(pointer, "end");
    };
    engine.setTool("select");
    drag([50, 50], [350, 300], 1);
    const image = () => {
      const el = doc.element(id);
      if (el?.kind !== "image") throw new Error("image absente");
      return el;
    };
    const rect = (): string => doc.apply({ type: "AddShape", page, shape: "rect", x0: 400, y0: 100, x1: 450, y1: 150, style: PEN, fill: null }).ids[0] ?? "";
    return { doc, engine, renderer, colorAt, page, id, drag, image, rect, ctrl: (k: string) => key(k, { ctrlKey: true }) };
  }

  it("C6b I31 : un remplissage d'image écrit pendant un brouillon du panneau : brouillon jeté, aperçu retiré", () => {
    const { engine, renderer, id, page } = c5();
    const edit = engine.editImage(id)!;
    edit.preview({ brightness: 50 });
    expect(renderer.imagePreviews.at(-1)).not.toBeNull();
    engine.run({ type: "Fill", page, target: { kind: "image", id, asset: { id: "cd".repeat(32), name: "a.png", mime: "image/png", size: 9 } }, color: "#facc15" });
    expect(renderer.imagePreviews.at(-1)).toBeNull();
  });

  it("Alt+→ pendant le rognage d'une image : la sélection ne change pas (OG33 lot 2b)", () => {
    const { engine, doc, page, id, rect } = c5();
    const b = rect();
    const arrow = doc.apply({ type: "AddShape", page, shape: "arrow", x0: 0, y0: 0, x1: 10, y1: 0, style: PEN, fill: null }).ids[0] ?? "";
    const a = doc.apply({ type: "AddShape", page, shape: "rect", x0: 100, y0: 400, x1: 200, y1: 450, style: PEN, fill: null }).ids[0] ?? "";
    doc.apply({ type: "SetLinePoints", id: arrow, points: [0, 0, 10, 0], start: { id: a, fx: 0.5, fy: 0.5 }, end: { id: b, fx: 0.5, fy: 0.5 } });
    engine.select([a]);
    const edit = engine.editImage(id)!;
    edit.startCrop();
    expect(edit.mode()).toBe("crop");
    const before = engine.state().selection;
    expect(engine.key(key("ArrowRight", { altKey: true }))).not.toBe(true);
    expect(engine.state().selection).toEqual(before);
    expect(edit.mode()).toBe("crop");
  });

  it("C5 selectionImage : l'image sélectionnée seule ; null à deux objets", () => {
    const { engine, id, drag, rect } = c5();
    expect(engine.state().selectionImage).toBe(id);
    rect();
    drag([50, 50], [500, 300], 3);
    expect(engine.state().selection).toHaveLength(2);
    expect(engine.state().selectionImage).toBeNull();
  });
  describe("OK25 zone quadrillée", () => {
    function zoneEngine() {
      const doc = realCore.blank();
      const placed: [string, unknown][] = [];
      const tools: ToolFactories = { pen: (ctx) => fakeTool("pen", [], ctx), eraser: (ctx) => fakeTool("eraser", [], ctx), select: (ctx) => createSelectTool(ctx), gridZone: (ctx) => createGridZoneTool(ctx) };
      const engine = createEngine({ doc, renderer: new FakeRenderer(), frames: new Frames(), tools, zones: { place: (t, at) => void placed.push([t, at]) } });
      return { engine, doc, placed };
    }
    it("modèle de séance : « Grands carreaux » d'abord, un id connu change, un inconnu est ignoré", () => {
      const { engine } = zoneEngine();
      expect(engine.state().zoneTemplate).toBe("grands-carreaux");
      engine.setZoneTemplate("pointe");
      expect(engine.state().zoneTemplate).toBe("pointe");
      engine.setZoneTemplate("repere");
      engine.setZoneTemplate("inconnu");
      expect(engine.state().zoneTemplate).toBe("pointe");
    });
    it("Entrée de l'outil : une zone du modèle choisi, au centre de la vue", () => {
      const { engine, placed } = zoneEngine();
      engine.setTool("grid-zone");
      engine.setZoneTemplate("seyes");
      expect(engine.key(key("Enter"))).toBe(true);
      expect(placed).toHaveLength(1);
      expect(placed[0]![0]).toBe("seyes");
    });
    it("zone choisie seule : ni « Image » ni « Reconnaître le texte » (selectionImage nul)", () => {
      const { engine, doc } = zoneEngine();
      const page = engine.state().page;
      const id = doc.apply({ type: "AddImage", page, asset: ASSET, w: 200, h: 150, matrix: [1, 0, 0, 1, 100, 100] }).ids[0] ?? "";
      doc.apply({ type: "SetZoneGrid", id, grid: { visible: true, snap: true, above: false, levels: [{ kind: "dots", spacingX: 20, spacingY: 20, originX: 0, originY: 0, color: "#94a3b8", line: "solid", lineWidth: 1, snap: true, visible: true }] } });
      engine.select([id]);
      expect(engine.state().selectionImage).toBeNull();
    });
  });
  describe("OI69 élément web", () => {
    const content = { v: 1, type: "page", url: "https://exemple.fr/", title: "" } as const;
    type CodeContent = { v: 1; type: "code"; html: string; css: string; js: string; settings: [] };
    function webEngine(entry: { content: typeof content | CodeContent; trusted: boolean; activity?: ActivityRef } | null | undefined, play?: (id: string) => boolean) {
      const doc = realCore.blank();
      let known = entry;
      const listeners = new Set<() => void>();
      const web = {
        peek: vi.fn(() => known),
        load: vi.fn(async () => {
          known = entry === undefined ? null : entry;
          for (const fn of listeners) fn();
          return known;
        }),
        onChange: (fn: () => void) => {
          listeners.add(fn);
          return () => void listeners.delete(fn);
        },
      };
      const tools: ToolFactories = { pen: (ctx) => fakeTool("pen", [], ctx), eraser: (ctx) => fakeTool("eraser", [], ctx), select: (ctx) => createSelectTool(ctx) };
      const engine = createEngine({ doc, renderer: new FakeRenderer(), frames: new Frames(), tools, web, ...(play === undefined ? {} : { play }) });
      const page = engine.state().page;
      const id = doc.apply({ type: "AddImage", page, asset: ASSET, w: 200, h: 150, matrix: [1, 0, 0, 1, 100, 100] }).ids[0] ?? "";
      engine.select([id]);
      return { engine, doc, id, web, page, fire: () => { for (const fn of listeners) fn(); } };
    }
    it("selectionWeb rempli et selectionImage nul sur une image web", () => {
      const { engine, id } = webEngine({ content, trusted: true });
      expect(engine.state().selectionWeb).toEqual({ id, type: "page", trusted: true });
      expect(engine.state().selectionImage).toBeNull();
    });
    it("image ordinaire inchangée : selectionImage rempli, selectionWeb nul", () => {
      const { engine, id } = webEngine(null);
      expect(engine.state().selectionWeb).toBeNull();
      expect(engine.state().selectionImage).toBe(id);
    });
    it("octets pas encore lus : load demandé, puis un nouvel état quand l'index prévient", () => {
      const { engine, web, fire } = webEngine(undefined);
      expect(web.load).toHaveBeenCalledWith(ASSET.id, ASSET.name);
      const seen: unknown[] = [];
      engine.onState((st) => seen.push(st.selectionWeb));
      fire();
      expect(seen).toHaveLength(1);
    });
    const blocActivite: CodeContent = { v: 1, type: "code", html: "", css: "", js: "", settings: [] };
    const refConnue = { etat: "connue", modele: "quiz", version: 1, titre: "Quiz", code: true } as unknown as ActivityRef;
    const refInconnue: ActivityRef = { etat: "inconnue", modele: "futur", version: 1 };
    it("Entrée sur une activité seule choisie : play", () => {
      const play = vi.fn(() => true);
      const { engine, id } = webEngine({ content: blocActivite, trusted: true, activity: refConnue }, play);
      expect(engine.key(key("Enter"))).toBe(true);
      expect(play).toHaveBeenCalledWith(id);
    });
    it("Entrée : play rend faux → comportement d'avant", () => {
      const play = vi.fn(() => false);
      const { engine } = webEngine({ content: blocActivite, trusted: true, activity: refConnue }, play);
      expect(engine.key(key("Enter"))).toBe(false);
      expect(play).toHaveBeenCalledTimes(1);
    });
    it("Entrée sur un bloc de code ordinaire : play jamais appelé", () => {
      const play = vi.fn(() => true);
      const { engine } = webEngine({ content: blocActivite, trusted: true }, play);
      engine.key(key("Enter"));
      expect(play).not.toHaveBeenCalled();
    });
    it("selectionWeb d'une activité : type activite", () => {
      const { engine, id } = webEngine({ content: blocActivite, trusted: true, activity: refConnue });
      expect(engine.state().selectionWeb).toEqual({ id, type: "activite", trusted: true, modele: "quiz" });
      expect(engine.state().selectionImage).toBeNull();
    });
    it("activité inconnue : trusted faux", () => {
      const { engine, id } = webEngine({ content: blocActivite, trusted: false, activity: refInconnue });
      expect(engine.state().selectionWeb).toEqual({ id, type: "activite", trusted: false, modele: "futur" });
    });
    it("sans index : aucune image n'est reconnue", () => {
      const { engine, id } = c5();
      expect(engine.state().selectionWeb ?? null).toBeNull();
      expect(engine.state().selectionImage).toBe(id);
    });
    it("runAll : une commande peut dépendre de l'id créé juste avant, une seule étape d'annulation", () => {
      const { engine, doc, page } = webEngine(null);
      const before = doc.elementIds(page).length;
      engine.runAll([{ type: "AddImage", page, asset: ASSET, w: 10, h: 10, matrix: [1, 0, 0, 1, 0, 0] }, (created) => ({ type: "SetStyle", ids: created, patch: { link: "https://exemple.fr/" } })]);
      const ids = doc.elementIds(page);
      expect(ids).toHaveLength(before + 1);
      expect(doc.element(ids.at(-1) ?? "")?.look?.link).toBe("https://exemple.fr/");
      engine.undo();
      expect(doc.elementIds(page)).toHaveLength(before);
    });
  });
  it("C5 editImage : null pour un id qui n'est pas une image de la page", () => {
    const { engine, rect } = c5();
    expect(engine.editImage(rect())).toBeNull();
    expect(engine.editImage("nulle-part")).toBeNull();
  });
  it("C5 geometry (Tourner ⟳) : une étape, centre gardé, boîte 150 × 200", () => {
    const { engine, doc, id, page, image } = c5();
    const edit = engine.editImage(id)!;
    expect(edit.geometry(turnShown(paramsOf(image().image), 1))).toBe(true);
    expect(image().image.quarterTurns).toBe(1);
    expect(doc.bounds([id])).toEqual({ x0: 125, y0: 75, x1: 275, y1: 275 });
    engine.undo();
    expect(image().image.quarterTurns).toBeUndefined();
    expect(doc.elementIds(page)).toEqual([id]);
  });
  it("C5 brouillon des pixels gardé par une écriture géométrique (I27), pas par une autre écriture", () => {
    const { engine, renderer, id, image } = c5();
    const edit = engine.editImage(id)!;
    edit.preview({ brightness: 50 });
    expect(renderer.imagePreviews.at(-1)).toEqual({ id, params: { brightness: 50 }, matrix: [1, 0, 0, 1, 100, 100] });
    edit.geometry(turnShown({}, 1));
    expect(image().image.brightness).toBeUndefined();
    expect(renderer.imagePreviews.at(-1)).toMatchObject({ id, params: { quarterTurns: 1, brightness: 50 } });
    expect(edit.keepsDraft(engine.state().version)).toBe(true);
    engine.undo();
    expect(edit.keepsDraft(engine.state().version)).toBe(false);
  });
  it("C5 commit : pixels du brouillon, géométrie du document, une étape ; aperçu retiré", () => {
    const { engine, renderer, id, image } = c5();
    const edit = engine.editImage(id)!;
    edit.geometry(turnShown({}, 1));
    edit.preview({ brightness: 50 });
    expect(edit.commit({ brightness: 50 })).toBe(true);
    expect(paramsOf(image().image)).toEqual({ quarterTurns: 1, brightness: 50 });
    expect(renderer.imagePreviews.at(-1)).toBeNull();
    engine.undo();
    expect(paramsOf(image().image)).toEqual({ quarterTurns: 1 });
  });
  it("T21 (I31) : Rétablir sans rien à rétablir n'écrit rien : le brouillon des pixels reste en aperçu", () => {
    const { engine, renderer, id } = c5();
    const edit = engine.editImage(id)!;
    edit.preview({ brightness: 50 });
    const v = engine.state().version;
    engine.redo();
    expect(engine.state().version).toBe(v);
    expect(renderer.imagePreviews.at(-1)).toEqual({ id, params: { brightness: 50 }, matrix: [1, 0, 0, 1, 100, 100] });
  });
  it("C5 rognage : image entière en aperçu, poignée sud-est tirée, Valider le rognage garde les pixels en place", () => {
    const { engine, renderer, id, image, drag } = c5();
    const edit = engine.editImage(id)!;
    edit.startCrop();
    expect(edit.mode()).toBe("crop");
    expect(renderer.imagePreviews.at(-1)).toEqual({ id, params: {}, matrix: [1, 0, 0, 1, 100, 100], frame: { x0: 0, y0: 0, x1: 200, y1: 150 } });
    drag([300, 250], [260, 220]);
    expect(renderer.imagePreviews.at(-1)?.frame).toEqual({ x0: 0, y0: 0, x1: 160, y1: 120 });
    expect(edit.finishCrop(true)).toBe(true);
    expect(image().image.crop).toEqual([0, 0, 160, 120]);
    expect(image().transform).toEqual([1, 0, 0, 1, 100, 100]);
    expect([edit.mode(), engine.state().selection]).toEqual(["idle", [id]]);
  });
  it("C5 fermer la séance : l'emplacement d'aperçu de l'image est jeté dans le cache (m4)", () => {
    const dropPreview = vi.fn();
    const doc = realCore.blank();
    const tools: ToolFactories = { pen: (ctx) => fakeTool("pen", [], ctx), eraser: (ctx) => fakeTool("eraser", [], ctx), select: (ctx) => createSelectTool(ctx) };
    const engine = createEngine({ doc, renderer: new FakeRenderer(), frames: new Frames(), tools, images: { colorAt: () => null, dropPreview } });
    const id = doc.apply({ type: "AddImage", page: engine.state().page, asset: ASSET, w: 200, h: 150, matrix: [1, 0, 0, 1, 100, 100] }).ids[0] ?? "";
    engine.editImage(id)!.close();
    expect(dropPreview).toHaveBeenCalledWith(id);
  });
  it("C5 Entrée valide le rognage", () => {
    const { engine, id, image, drag } = c5();
    const edit = engine.editImage(id)!;
    edit.startCrop();
    drag([300, 250], [260, 220]);
    expect(engine.key(key("Enter"))).toBe(true);
    expect(image().image.crop).toEqual([0, 0, 160, 120]);
  });
  it("T37 Ctrl+K pendant le rognage : avalé, l'éditeur de lien ne s'ouvre pas", () => {
    const { engine, id, ctrl } = c5();
    engine.editImage(id)!.startCrop();
    expect(engine.key(ctrl("k"))).toBe(true);
    expect(engine.state().linkEditing).toBeNull();
  });
  it("C5 annuler après Tourner avec brouillon : aperçu sans brouillon, matrice du document (I31)", () => {
    const { engine, renderer, id } = c5();
    const edit = engine.editImage(id)!;
    edit.preview({ brightness: 50 });
    edit.geometry(turnShown({}, 1));
    expect(renderer.imagePreviews.at(-1)).toMatchObject({ params: { quarterTurns: 1, brightness: 50 } });
    engine.undo();
    expect(renderer.imagePreviews.at(-1)).toBeNull();
  });
  it("C5 déplacer l'image à l'outil Sélection avec brouillon : brouillon jeté, aperçu retiré (I31)", () => {
    const { engine, renderer, id, drag } = c5();
    const edit = engine.editImage(id)!;
    edit.preview({ brightness: 50 });
    expect(renderer.imagePreviews.at(-1)).not.toBeNull();
    drag([200, 200], [260, 230]);
    expect(renderer.imagePreviews.at(-1)).toBeNull();
  });
  it("C5 Entrée pendant le rognage sur un bouton : n'écrit pas le rognage", () => {
    const { engine, id, image, drag } = c5();
    const edit = engine.editImage(id)!;
    edit.startCrop();
    drag([300, 250], [260, 220]);
    expect(engine.key(key("Enter", { target: { tagName: "BUTTON" } }))).toBe(false);
    expect(image().image.crop).toBeUndefined();
    expect(edit.mode()).toBe("crop");
    expect(engine.key(key("Enter", { target: { tagName: "INPUT" } }))).toBe(false);
    expect(edit.mode()).toBe("crop");
  });
  it("C5 Ctrl+D pendant le rognage : pris sans effet, rien n'est dupliqué", () => {
    const { engine, doc, page, id } = c5();
    const edit = engine.editImage(id)!;
    edit.startCrop();
    const n = doc.elementIds(page).length;
    expect(engine.key(key("d", { ctrlKey: true }))).toBe(true);
    expect(doc.elementIds(page)).toHaveLength(n);
    expect(edit.mode()).toBe("crop");
  });
  it("C5 Échap sort du rognage sans écrire", () => {
    const { engine, doc, id } = c5();
    const edit = engine.editImage(id)!;
    edit.startCrop();
    const v = doc.version();
    expect(engine.key(key("Escape"))).toBe(true);
    expect([edit.mode(), doc.version(), engine.state().selection]).toEqual(["idle", v, [id]]);
  });
  it("C5 Suppr sous le cadre ne supprime pas", () => {
    const { engine, doc, id, page } = c5();
    const edit = engine.editImage(id)!;
    edit.startCrop();
    expect(engine.key(key("Delete"))).toBe(true);
    expect(engine.key(key("Backspace"))).toBe(true);
    expect([doc.elementIds(page), edit.mode()]).toEqual([[id], "crop"]);
  });
  it("C5 Ctrl+Z sort du rognage puis annule", () => {
    const { engine, id, image, ctrl } = c5();
    const edit = engine.editImage(id)!;
    edit.geometry(turnShown({}, 1));
    edit.startCrop();
    expect(engine.key(ctrl("z"))).toBe(true);
    expect(edit.mode()).toBe("idle");
    expect(image().image.quarterTurns).toBeUndefined();
  });
  it("C5 pipette : hors de l'image elle reste armée ; sur l'image, couleur du pixel source d'origine", async () => {
    const { engine, id, colorAt, drag } = c5();
    const edit = engine.editImage(id)!;
    const picked = edit.pick();
    expect(edit.mode()).toBe("pick");
    drag([20, 20], [20, 20]);
    expect(edit.mode()).toBe("pick");
    drag([110, 105], [110, 105]);
    await expect(picked).resolves.toBe("#ffffff");
    expect(colorAt).toHaveBeenCalledWith(ASSET.id, 10, 5);
    expect(edit.mode()).toBe("idle");
  });
  it("C5 pipette : Échap ou second appel la désarment (null)", async () => {
    const { engine, id } = c5();
    const edit = engine.editImage(id)!;
    const a = edit.pick();
    expect(engine.key(key("Escape"))).toBe(true);
    await expect(a).resolves.toBeNull();
    const b = edit.pick();
    await expect(edit.pick()).resolves.toBeNull();
    await expect(b).resolves.toBeNull();
    expect(edit.mode()).toBe("idle");
  });
  it("C5 restore : tous les réglages retirés, une étape", () => {
    const { engine, id, image } = c5();
    const edit = engine.editImage(id)!;
    edit.commit({ brightness: 20 });
    edit.geometry({ flipX: true });
    expect(edit.restore()).toBe(true);
    expect(paramsOf(image().image)).toEqual({});
    engine.undo();
    expect(paramsOf(image().image)).toEqual({ flipX: true, brightness: 20 });
  });
  it("C6b restore : la commande porte restore: true (B11)", () => {
    const { engine, doc, id } = c5();
    const apply = vi.spyOn(doc, "apply");
    engine.editImage(id)!.restore();
    expect(apply.mock.calls.at(-1)?.[0]).toMatchObject({ type: "SetImageParams", id, params: {}, restore: true });
  });
  it("C5 report : message dans l'état sans écriture", () => {
    const { engine, doc } = c5();
    const v = doc.version();
    engine.report("retouches de l'image non affichées : x");
    expect([engine.state().error, doc.version()]).toEqual(["retouches de l'image non affichées : x", v]);
  });

  it("OG25 gesturesToTools : vrai retouche au repos, faux pendant le rognage, vrai après", () => {
    const { engine, id } = c5();
    expect(engine.gesturesToTools()).toBe(true);
    const edit = engine.editImage(id)!;
    expect(engine.gesturesToTools()).toBe(true);
    edit.startCrop();
    expect(engine.gesturesToTools()).toBe(false);
    edit.finishCrop(false);
    expect(engine.gesturesToTools()).toBe(true);
  });
});

describe("moteur : séance d'orbite (C15, X23)", () => {
  function c15() {
    const doc = realCore.blank();
    const renderer = new FakeRenderer();
    const log: string[] = [];
    const tools: ToolFactories = { pen: (ctx) => fakeTool("pen", log, ctx), eraser: (ctx) => fakeTool("eraser", log, ctx), select: (ctx) => createSelectTool(ctx) };
    const frames = new Frames();
    const engine = createEngine({ doc, renderer, frames, tools });
    engine.resize(800, 600, 1);
    frames.tick();
    const page = engine.state().page;
    const id = doc.apply({ type: "AddShape", page, shape: "rect", x0: 100, y0: 100, x1: 200, y1: 200, style: PEN, fill: null }).ids[0] ?? "";
    const views: ModelCamera[] = [];
    const commits: ModelCamera[] = [];
    const closed = vi.fn();
    const open = () => engine.orbitModel(id, { view: DEFAULT_CAMERA, onView: (v) => views.push(v), onCommit: (v) => commits.push(v), closed });
    /** Échantillon à l'écran du point de page (wx, wy), selon la caméra courante. */
    const at = (wx: number, wy: number): InputSample => {
      const [x, y] = worldToScreen(engine.camera(), wx, wy);
      return { ...sample, x, y };
    };
    return { engine, doc, page, frames, renderer, log, id, views, commits, closed, open, at };
  }

  it("orbitModel : null pour un id absent de la page", () => {
    const { engine } = c15();
    expect(engine.orbitModel("nulle-part", { view: DEFAULT_CAMERA, onView: () => {}, onCommit: () => {} })).toBeNull();
  });
  it("les gestes vont à la séance, pas à l'outil ; onView puis onCommit au relâché ; une scène redemandée", () => {
    const { engine, frames, renderer, log, views, commits, open, at } = c15();
    expect(open()).not.toBeNull();
    const n = renderer.scenes.length;
    const s0 = at(150, 150); // appui sur l'objet de la séance
    engine.sink.begin(1, "pen", [s0]);
    engine.sink.extend(1, [{ ...s0, x: s0.x + 50 }], []);
    engine.sink.close(1, "end");
    expect(log.filter((l) => /^pen\.(begin|extend|close)/.test(l))).toEqual([]);
    expect(views.length).toBeGreaterThan(0);
    expect(commits).toHaveLength(1);
    expect(commits[0]!.yaw).toBeCloseTo(Math.PI / 6 + 0.5, 12);
    frames.tick();
    expect(renderer.scenes.length).toBeGreaterThan(n);
  });
  it("C1 : un appui à côté de l'objet (zone vide) ferme la séance et le geste va à l'outil courant", () => {
    const { engine, log, closed, commits, open, at } = c15();
    open();
    engine.sink.begin(3, "pen", [at(500, 500)]);
    engine.sink.close(3, "end");
    expect(closed).toHaveBeenCalledTimes(1);
    expect(log).toContain("pen.begin 3");
    expect(log).toContain("pen.close 3 end");
    expect(commits).toEqual([]);
    engine.sink.begin(4, "pen", [at(150, 150)]); // séance fermée : même sur l'objet, l'outil reçoit le geste
    expect(log).toContain("pen.begin 4");
  });
  it("mineur C15 (C1) : pincement dont le premier doigt tombe à côté de l'objet : la séance reste, l'outil ne reçoit rien", () => {
    const { engine, log, closed, open, at } = c15();
    open();
    const s0 = at(500, 500);
    engine.sink.begin(7, "pen", [s0]);
    engine.sink.extend(7, [{ ...s0, x: s0.x + 2 }], []); // le doigt bouge un peu avant le second
    engine.sink.close(7, "abort"); // le routeur passe au pincement
    expect(closed).not.toHaveBeenCalled();
    expect(log.filter((l) => /^pen\.(begin|extend|close)/.test(l))).toEqual([]);
    engine.sink.begin(8, "pen", [at(150, 150)]); // la séance garde les gestes sur l'objet
    expect(log.filter((l) => /^pen\.begin/.test(l))).toEqual([]);
  });
  it("mineur C15 (C1) : un glissé à côté de l'objet ferme la séance dès qu'il dépasse le seuil ; l'outil reçoit tous les points", () => {
    const { engine, log, closed, open, at } = c15();
    open();
    const s0 = at(500, 500);
    engine.sink.begin(9, "pen", [s0]);
    expect(closed).not.toHaveBeenCalled();
    engine.sink.extend(9, [{ ...s0, x: s0.x + 30 }], []);
    expect(closed).toHaveBeenCalledTimes(1);
    engine.sink.extend(9, [{ ...s0, x: s0.x + 60 }], []);
    engine.sink.close(9, "end");
    // premier point à `begin`, les suivants à `extend` (un outil ne lit que le premier point de `begin`)
    expect(log.filter((l) => /^pen\.(begin|extend|close) 9/.test(l))).toEqual(["pen.begin 9", "pen.extend 9", "pen.extend 9", "pen.close 9 end"]);
  });
  it("mineur C15 (C1, relecture) : rectangle de sélection à côté de l'objet, un seul pas au-delà du seuil : la sélection le suit", () => {
    const { engine, doc, page, frames, open, at } = c15();
    const other = doc.apply({ type: "AddShape", page, shape: "rect", x0: 300, y0: 300, x1: 400, y1: 400, style: PEN, fill: null }).ids[0]!;
    engine.setTool("select");
    open();
    engine.sink.begin(10, "select", [at(250, 250)]);
    engine.sink.extend(10, [at(450, 450)], []);
    frames.tick();
    engine.sink.close(10, "end");
    expect(engine.state().selection).toEqual([other]);
  });
  it("C1 : un appui sur un autre élément (pas l'objet de la séance) ferme aussi la séance", () => {
    const { engine, doc, page, log, closed, open, at } = c15();
    doc.apply({ type: "AddShape", page, shape: "rect", x0: 300, y0: 300, x1: 400, y1: 400, style: PEN, fill: null });
    open();
    engine.sink.begin(5, "pen", [at(350, 350)]);
    engine.sink.close(5, "end");
    expect(closed).toHaveBeenCalledTimes(1);
    expect(log).toContain("pen.begin 5");
  });
  it("C1 : un appui sur l'objet de la séance la garde ouverte (l'outil ne reçoit rien)", () => {
    const { engine, log, closed, open, at } = c15();
    open();
    engine.sink.begin(6, "pen", [at(150, 150)]);
    engine.sink.close(6, "end");
    expect(closed).not.toHaveBeenCalled();
    expect(log.filter((l) => /^pen\.(begin|close)/.test(l))).toEqual([]);
  });
  it("Échap ferme la séance : closed appelé, le geste suivant va à l'outil", () => {
    const { engine, log, closed, open } = c15();
    open();
    expect(engine.key(key("Escape"))).toBe(true);
    expect(closed).toHaveBeenCalledTimes(1);
    engine.sink.begin(2, "pen", [sample]);
    expect(log).toContain("pen.begin 2");
  });
  it("changer de page ferme la séance", () => {
    const { engine, closed, open } = c15();
    open();
    expect(engine.addPage()).toBe(true);
    expect(closed).toHaveBeenCalledTimes(1);
  });
  it("une seconde séance ferme la première ; dispose ferme la séance ouverte", () => {
    const { engine, closed, open } = c15();
    open();
    open();
    expect(closed).toHaveBeenCalledTimes(1);
    engine.dispose();
    expect(closed).toHaveBeenCalledTimes(2);
  });

  it("OG25 gesturesToTools : faux tant qu'une orbite est ouverte", () => {
    const { engine, open } = c15();
    expect(engine.gesturesToTools()).toBe(true);
    const o = open();
    expect(engine.gesturesToTools()).toBe(false);
    o?.close();
    expect(engine.gesturesToTools()).toBe(true);
  });
});

describe("moteur — style courant, Dupliquer, Supprimer (OG11 T9)", () => {
  function styleSetup(deps: Partial<Pick<EngineDeps, "itemStyle" | "penStyle" | "openLink">> = {}) {
    const doc = realCore.blank();
    const frames = new Frames();
    const renderer = new FakeRenderer();
    let select: ReturnType<typeof createSelectTool> | null = null;
    let selectCtx: ToolContext | null = null;
    const tools: ToolFactories = {
      pen: (ctx) => fakeTool("pen", [], ctx),
      eraser: (ctx) => fakeTool("eraser", [], ctx),
      select: (ctx) => {
        selectCtx = ctx;
        select = createSelectTool(ctx);
        return select;
      },
      shape: (ctx, kind, style) => createShapeTool(ctx, kind, style),
    };
    const engine = createEngine({ doc, renderer, frames, tools, ...deps });
    const page = engine.state().page;
    let n = 0;
    const addRect = (): string => {
      const x = 100 + 200 * n++;
      return doc.apply({ type: "AddShape", page, shape: "rect", x0: x, y0: 100, x1: x + 50, y1: 150, style: PEN, fill: null }).ids[0] ?? "";
    };
    const sel = () => {
      if (!select) throw new Error("outil Sélection absent");
      return select;
    };
    const colorOf = (id: string): string | undefined => {
      const el = doc.element(id);
      return el?.kind === "shape" ? el.style.color : undefined;
    };
    const lookOf = (id: string): Record<string, unknown> | undefined => {
      const el = doc.element(id) as { look?: Record<string, unknown> } | null;
      return el?.look;
    };
    /** Rectangle tracé de (10, 10) à (110, 60) ; deux images pendant le geste ; graines vues dans l'aperçu. */
    const drawRect = (): { seeds: unknown[]; id: string } => {
      const seeds: unknown[] = [];
      const seen = (): void => {
        const o = renderer.overlays[renderer.overlays.length - 1];
        const s = o?.shapes[0] as { seed?: unknown } | undefined;
        if (s !== undefined) seeds.push(s.seed);
      };
      engine.sink.begin(1, "rect", [{ ...sample, x: 10, y: 10 }]);
      engine.sink.extend(1, [{ ...sample, x: 80, y: 40 }], []);
      frames.tick();
      seen();
      engine.sink.extend(1, [{ ...sample, x: 110, y: 60 }], []);
      frames.tick();
      seen();
      engine.sink.close(1, "end");
      const ids = doc.elementIds(page);
      return { seeds, id: ids[ids.length - 1] ?? "" };
    };
    /** OG73 (D22) : contexte remis à l'outil Sélection (`ctx.reflect`). */
    const toolCtx = (): ToolContext => {
      if (!selectCtx) throw new Error("contexte de la Sélection absent");
      return selectCtx;
    };
    return { doc, frames, renderer, engine, page, addRect, sel, colorOf, lookOf, drawRect, toolCtx };
  }

  describe("OG73 symétrique (D21, D22, D26)", () => {
    const squares = (visible = true) => ({
      visible,
      snap: false,
      above: false,
      levels: [{ kind: "squares", spacingX: 40, spacingY: 40, originX: 0, originY: 0, color: "#000000", line: "solid", lineWidth: 1, snap: false, visible: true }],
    });
    const transformOf = (doc: ReturnType<typeof realCore.blank>, id: string): readonly number[] =>
      (doc.element(id) as { transform?: readonly number[] } | null)?.transform ?? [];
    const near = (a: number, b: number): void => expect(Math.abs(a - b)).toBeLessThan(1e-6);

    it("OG73 symétrique : reflect d'un rectangle par x = 300 : une copie miroir, choisie, une étape (undo retire la copie)", () => {
      const { doc, engine, page, addRect, sel, toolCtx } = styleSetup();
      const a = addRect();
      sel().setSelection([a]);
      const before = doc.bounds([a])!;
      expect(toolCtx().reflect?.([a], { dir: "v", x: 300 })).toBe(true);
      const ids = doc.elementIds(page);
      expect(ids).toHaveLength(2);
      const copy = ids.find((id) => id !== a) ?? "";
      expect(engine.state().selection).toEqual([copy]);
      const after = doc.bounds([copy])!;
      near(after.x0, 600 - before.x1);
      near(after.x1, 600 - before.x0);
      near(after.y0, before.y0);
      near(after.y1, before.y1);
      // Une forme prend la matrice de réflexion entière (D21) : elle est inversée, pas seulement déplacée.
      expect(transformOf(doc, copy)[0] ?? 0).toBeLessThan(0);
      // L'original ne bouge pas.
      expect(doc.bounds([a])).toEqual(before);
      engine.undo();
      expect(doc.elementIds(page)).toEqual([a]);
      expect(doc.element(copy)).toBeNull();
    });

    it("OG73 T21 symétrique : deux rectangles reliés par une flèche liée : la copie reste liée aux copies, reflétée une fois", () => {
      const { doc, page, toolCtx } = styleSetup();
      const ink = { color: "#000000", width: 2 };
      const rect = (x0: number, x1: number): string => doc.apply({ type: "AddShape", page, shape: "rect", x0, y0: 0, x1, y1: 40, style: ink, fill: null }).ids[0] ?? "";
      const a = rect(0, 40);
      const b = rect(100, 140);
      const arrow = doc.apply({ type: "AddShape", page, shape: "arrow", x0: 0, y0: 0, x1: 10, y1: 0, style: ink, fill: null }).ids[0] ?? "";
      doc.apply({ type: "SetLinePoints", id: arrow, points: [40, 20, 100, 20], start: { id: a, fx: 1, fy: 0.5 }, end: { id: b, fx: 0, fy: 0.5 } });
      const before = new Set(doc.elementIds(page));
      expect(toolCtx().reflect?.([a, b, arrow], { dir: "v", x: 200 })).toBe(true);
      const fresh = doc.elementIds(page).filter((id) => !before.has(id));
      expect(fresh).toHaveLength(3);
      const [a2, b2, arrow2] = fresh as [string, string, string];
      const v = doc.element(arrow2);
      if (v?.kind !== "shape") throw new Error("flèche attendue");
      // Liée aux copies, pas aux originaux, ni déliée (une Transform de la flèche seule la délie).
      expect(v.shape.start?.id).toBe(a2);
      expect(v.shape.end?.id).toBe(b2);
      // Reflétée une fois : du côté miroir de l'axe x = 200 (deux fois, elle reviendrait du côté des originaux).
      const box = doc.bounds([arrow2]);
      expect(box !== null && box.x0 >= 200).toBe(true);
      expect(doc.bounds([a2])).toMatchObject({ x0: 359, x1: 401 }); // 360 à 400, plus la demi-épaisseur du trait
    });
    it("OG73 symétrique : tableau et rectangle choisis à rebours de la pile : le tableau n'est pas inversé, seule sa place suit", () => {
      const { doc, engine, page, addRect, sel, toolCtx } = styleSetup();
      const rect = addRect();
      const table = doc.apply({ type: "AddTable", page, x: 100, y: 200, cols: 2, rows: 1, colWidth: 100, rowHeight: 64, color: "#000000", size: 36 }).ids[0] ?? "";
      // Sélection à rebours de la pile : l'appariement des copies se fait par rang dans la pile, pas dans la sélection.
      sel().setSelection([table, rect]);
      const tb = doc.bounds([table])!;
      const rb = doc.bounds([rect])!;
      expect(toolCtx().reflect?.([table, rect], { dir: "v", x: 400 })).toBe(true);
      const copies = engine.state().selection;
      expect(copies).toHaveLength(2);
      const tCopy = copies.find((id) => doc.element(id)?.kind === "table") ?? "";
      const rCopy = copies.find((id) => doc.element(id)?.kind === "shape") ?? "";
      const tAfter = doc.bounds([tCopy])!;
      near(tAfter.x0, 800 - tb.x1);
      near(tAfter.x1, 800 - tb.x0);
      near(tAfter.y0, tb.y0);
      expect(transformOf(doc, tCopy)[0] ?? 1).toBeGreaterThan(0);
      const rAfter = doc.bounds([rCopy])!;
      near(rAfter.x0, 800 - rb.x1);
      near(rAfter.x1, 800 - rb.x0);
      expect(transformOf(doc, rCopy)[0] ?? 0).toBeLessThan(0);
      engine.undo();
      expect(doc.elementIds(page)).toEqual([rect, table]);
    });

    // OH71 : reste d'OG73 (« un tableau choisi avec un dessin posé dessus est déplacé deux fois »). Le dessin est retourné avant
    // que la place du tableau ne bouge : l'emport (D6) ne le déplace pas une seconde fois. Rejoué aussi sur le vrai cœur.
    it("OH71 symétrique : tableau choisi avec un rectangle logé dans sa case : la copie du rectangle est retournée une seule fois", () => {
      const { doc, engine, page, sel, toolCtx } = styleSetup();
      const table = doc.apply({ type: "AddTable", page, x: 100, y: 200, cols: 2, rows: 1, colWidth: 200, rowHeight: 200, color: "#000000", size: 36 }).ids[0] ?? "";
      const rect = doc.apply({ type: "AddShape", page, shape: "rect", x0: 0, y0: 0, x1: 50, y1: 50, style: PEN, fill: null }).ids[0] ?? "";
      const tv = doc.element(table);
      if (tv?.kind !== "table") throw new Error("tableau absent");
      doc.apply({ type: "PlaceInCell", ids: [rect], matrix: [1, 0, 0, 1, 140, 260], cell: [table, tv.table.rows[0]!.id, tv.table.cols[0]!.id], sizes: [] });
      expect(doc.element(rect)?.cell).toBeDefined();
      sel().setSelection([table, rect]);
      const rb = doc.bounds([rect])!;
      // Axe qui traverse le tableau (100 à 500) : le rectangle retourné (310 à 360) reste dans la boîte du tableau.
      expect(toolCtx().reflect?.([table, rect], { dir: "v", x: 250 })).toBe(true);
      const copies = engine.state().selection;
      const rCopy = copies.find((id) => doc.element(id)?.kind === "shape") ?? "";
      const rAfter = doc.bounds([rCopy])!;
      near(rAfter.x0, 500 - rb.x1);
      near(rAfter.x1, 500 - rb.x0);
      near(rAfter.y0, rb.y0);
    });

    it("OG73 symétrique : setSelectionHidden(true) : opacité 0, une étape ; selectionHidden vrai ; (false) : look absent", () => {
      const { engine, addRect, sel, lookOf } = styleSetup();
      const a = addRect();
      sel().setSelection([a]);
      expect(engine.state().selectionHidden).toBe(false);
      expect(engine.setSelectionHidden(true)).toBe(true);
      expect(lookOf(a)?.opacity).toBe(0);
      expect(engine.state().selectionHidden).toBe(true);
      engine.undo();
      expect(lookOf(a)?.opacity).toBeUndefined();
      engine.redo();
      expect(lookOf(a)?.opacity).toBe(0);
      expect(engine.setSelectionHidden(false)).toBe(true);
      expect(lookOf(a)?.opacity).toBeUndefined();
      expect(engine.state().selectionHidden).toBe(false);
    });

    it("OG73 symétrique : état : mirrorable faux grille invisible ; hideable faux avec un tableau", () => {
      const { doc, engine, page, addRect, sel } = styleSetup();
      const a = addRect();
      expect(engine.state().mirrorable).toBe(false);
      expect(engine.state().hideable).toBe(false);
      sel().setSelection([a]);
      expect(engine.state().mirrorable).toBe(false);
      expect(engine.state().hideable).toBe(true);
      engine.run({ type: "SetGrid", page, grid: squares(true) });
      sel().setSelection([a]);
      expect(engine.state().mirrorable).toBe(true);
      engine.run({ type: "SetGrid", page, grid: squares(false) });
      sel().setSelection([a]);
      expect(engine.state().mirrorable).toBe(false);
      const table = doc.apply({ type: "AddTable", page, x: 100, y: 300, cols: 1, rows: 1, colWidth: 100, rowHeight: 64, color: "#000000", size: 36 }).ids[0] ?? "";
      sel().setSelection([a, table]);
      expect(engine.state().hideable).toBe(false);
      expect(engine.state().mirroring).toBe(false);
    });
  });

  it("setItemStyle : une étape sur la sélection, et style courant", () => {
    const { engine, doc, addRect, sel, colorOf } = styleSetup();
    const a = addRect();
    const b = addRect();
    sel().setSelection([a, b]);
    const v = doc.version();
    engine.setItemStyle({ color: "#1d4ed8" });
    expect(colorOf(a)).toBe("#1d4ed8");
    expect(colorOf(b)).toBe("#1d4ed8");
    expect(engine.itemStyle().color).toBe("#1d4ed8");
    expect(engine.state().itemStyle?.color).toBe("#1d4ed8");
    expect(doc.version()).toBeGreaterThan(v);
    // Une seule étape : un Annuler rend les deux éléments à leur couleur (deux étapes laisseraient `a` en bleu).
    engine.undo();
    expect(colorOf(a)).toBe("#000000");
    expect(colorOf(b)).toBe("#000000");
  });

  it("arrange align-left : une étape", () => {
    const { engine, doc, addRect, sel } = styleSetup();
    const ids = [addRect(), addRect(), addRect()];
    sel().setSelection(ids);
    const before = ids.map((id) => doc.bounds([id]));
    expect(engine.arrange("align-left")).toBe(true);
    const xs = ids.map((id) => doc.bounds([id])?.x0);
    expect(new Set(xs).size).toBe(1);
    engine.undo();
    expect(ids.map((id) => doc.bounds([id]))).toEqual(before);
  });

  it("arrange sans sélection : faux", () => {
    const { engine } = styleSetup();
    expect(engine.arrange("align-left")).toBe(false);
  });

  it("arrange : groupe en bloc", () => {
    const { engine, doc, addRect, sel } = styleSetup();
    const a = addRect();
    const b = addRect();
    const c = addRect();
    sel().setSelection([a, b]);
    engine.group();
    sel().setSelection([a, c]);
    const before = [a, b, c].map((id) => doc.bounds([id])!);
    expect(engine.arrange("align-right")).toBe(true);
    const after = [a, b, c].map((id) => doc.bounds([id])!);
    expect(after[0]!.x0 - before[0]!.x0).toBe(after[1]!.x0 - before[1]!.x0);
    expect(after[0]!.x0).not.toBe(before[0]!.x0);
  });

  it("flèche : une Transform, une étape", () => {
    const { engine, doc, addRect, sel } = styleSetup();
    const a = addRect();
    sel().setSelection([a]);
    const x0 = doc.bounds([a])!.x0;
    const y0 = doc.bounds([a])!.y0;
    expect(engine.key(key("ArrowRight"))).toBe(true);
    expect(doc.bounds([a])!.x0).toBe(x0 + 1);
    engine.view.zoomAt(0, 0, 2);
    expect(engine.key(key("ArrowDown", { shiftKey: true }))).toBe(true);
    expect(doc.bounds([a])!.y0).toBe(y0 + 5);
    engine.undo();
    engine.undo();
    expect(doc.bounds([a])!.x0).toBe(x0);
    expect(doc.bounds([a])!.y0).toBe(y0);
  });

  it("flèche avec le focus sur un contrôle de l'interface : la sélection ne bouge pas, la touche passe (T17)", () => {
    const { engine, doc, addRect, sel } = styleSetup();
    const a = addRect();
    sel().setSelection([a]);
    const x0 = doc.bounds([a])!.x0;
    for (const target of [{ tagName: "BUTTON" }, { tagName: "INPUT", type: "range" }, { tagName: "DIV", getAttribute: (n: string) => (n === "role" ? "radio" : null) }, { tagName: "DIV", getAttribute: (n: string) => (n === "role" ? "gridcell" : null) }]) {
      expect(engine.key(key("ArrowRight", { target }))).toBe(false);
    }
    expect(engine.key(key("ArrowRight", { defaultPrevented: true }))).toBe(false);
    expect(doc.bounds([a])!.x0).toBe(x0);
    // Focus sur la scène : la flèche déplace.
    expect(engine.key(key("ArrowRight", { target: { tagName: "CANVAS" } }))).toBe(true);
    expect(doc.bounds([a])!.x0).toBe(x0 + 1);
  });

  it("flèche sans sélection : la touche passe", () => {
    const { engine } = styleSetup();
    expect(engine.key(key("ArrowLeft"))).toBe(false);
    expect(engine.key(key("H", { shiftKey: true, code: "KeyH" }))).toBe(false);
  });

  it("Maj+H retourne", () => {
    const { engine, doc, page, addRect, sel } = styleSetup();
    const r = addRect();
    const f = doc.apply({ type: "AddShape", page, shape: "arrow", x0: 300, y0: 100, x1: 400, y1: 150, style: PEN, fill: null }).ids[0] ?? "";
    sel().setSelection([r, f]);
    expect(engine.key(key("H", { shiftKey: true, code: "KeyH" }))).toBe(true);
    // Miroir horizontal autour du centre de la sélection : la flèche (à droite) passe à gauche du rectangle.
    expect(doc.bounds([f])!.x1).toBeLessThan(doc.bounds([r])!.x0);
  });

  it("style courant : transparent jamais gardé", () => {
    const seen: string[] = [];
    const { engine, addRect, sel, colorOf } = styleSetup();
    engine.onItemStyle((s) => seen.push(s.color));
    const a = addRect();
    const b = addRect();
    sel().setSelection([a, b]);
    engine.setItemStyle({ color: "transparent" });
    expect(colorOf(a)).toBe("transparent");
    expect(colorOf(b)).toBe("transparent");
    expect(engine.itemStyle().color).toBe("#000000");
    expect(seen).not.toContain("transparent");
  });

  it("arrowType sur une sélection mixte : SetStyle des seules flèches", () => {
    const { engine, doc, addRect, sel } = styleSetup();
    const r = addRect();
    const page = engine.state().page;
    const a = doc.apply({ type: "AddShape", page, shape: "arrow", x0: 10, y0: 10, x1: 90, y1: 60, style: PEN, fill: null }).ids[0] ?? "";
    sel().setSelection([r, a]);
    // On lit les commandes envoyées pour `roundness`/`elbowed` sur une flèche.
    const sent: Command[] = [];
    const apply = doc.apply.bind(doc);
    vi.spyOn(doc, "apply").mockImplementation((c) => { sent.push(c); return apply(c); });
    engine.setItemStyle({ arrowType: "round" });
    expect(sent).toEqual([{ type: "SetStyle", ids: [a], patch: { roundness: "round", elbowed: null } }]);
    sent.length = 0;
    engine.setItemStyle({ arrowType: "elbow" });
    expect(sent).toEqual([{ type: "SetStyle", ids: [a], patch: { roundness: null, elbowed: true } }]);
    sent.length = 0;
    const v = doc.version();
    engine.setItemStyle({ arrowBinding: false });
    expect(sent).toEqual([]);
    expect(doc.version()).toBe(v);
    expect(engine.itemStyle().arrowBinding).toBe(false);
  });

  it("setItemStyle sans sélection : style courant seul, rien d'écrit", () => {
    const { engine, doc } = styleSetup();
    const v = doc.version();
    engine.setItemStyle({ opacity: 40 });
    expect(engine.itemStyle().opacity).toBe(40);
    expect(doc.version()).toBe(v);
    expect(engine.state().canUndo).toBe(false);
  });

  it("setPenStyle garde la transparence (fusion, S2.4)", () => {
    const { engine } = styleSetup();
    engine.setItemStyle({ opacity: 40, strokeStyle: "dashed" });
    engine.setPenStyle({ color: "#dc2626", width: 4 });
    expect(engine.itemStyle()).toMatchObject({ color: "#dc2626", width: 4, opacity: 40, strokeStyle: "dashed" });
  });

  it("setPenStyle (préréglage) n'écrit pas la sélection", () => {
    const { engine, doc, addRect, sel, colorOf } = styleSetup();
    const a = addRect();
    sel().setSelection([a]);
    const v = doc.version();
    engine.setPenStyle({ color: "#dc2626", width: 6 });
    expect(colorOf(a)).toBe("#000000");
    expect(doc.version()).toBe(v);
    expect(engine.itemStyle()).toMatchObject({ color: "#dc2626", width: 6 });
  });

  it("choisir un outil garde le style courant", () => {
    const { engine, lookOf, drawRect } = styleSetup();
    engine.setItemStyle({ color: "#1d4ed8", opacity: 40, strokeStyle: "dashed" });
    engine.setTool("pen");
    expect(engine.itemStyle()).toMatchObject({ color: "#1d4ed8", opacity: 40, strokeStyle: "dashed" });
    engine.setTool("rect");
    expect(engine.itemStyle()).toMatchObject({ color: "#1d4ed8", opacity: 40, strokeStyle: "dashed" });
    const { id } = drawRect();
    expect(lookOf(id)).toMatchObject({ strokeStyle: "dashed", opacity: 40 });
  });

  it("style courant de départ : deps.itemStyle, sinon penStyle fusionné au défaut", () => {
    const given = { ...DEFAULT_ITEM_STYLE, strokeStyle: "dotted" as const, opacity: 60 };
    expect(styleSetup({ itemStyle: given }).engine.itemStyle()).toEqual(given);
    expect(styleSetup({ penStyle: { color: "#dc2626", width: 6 } }).engine.itemStyle()).toEqual({
      ...DEFAULT_ITEM_STYLE,
      color: "#dc2626",
      width: 6,
    });
    expect(styleSetup().engine.itemStyle()).toEqual(DEFAULT_ITEM_STYLE);
  });

  it("onItemStyle : prévenu à setItemStyle et setPenStyle ; désabonnement", () => {
    const { engine } = styleSetup();
    const got: ItemStyle[] = [];
    const off = engine.onItemStyle((s) => got.push(s));
    engine.setItemStyle({ opacity: 40 });
    engine.setPenStyle({ color: "#dc2626", width: 4 });
    expect(got).toHaveLength(2);
    expect(got[1]).toMatchObject({ color: "#dc2626", opacity: 40 });
    off();
    engine.setItemStyle({ opacity: 50 });
    expect(got).toHaveLength(2);
  });

  it("duplicateSelection +10/+10, copie sélectionnée, une étape", () => {
    const { engine, doc, addRect, sel } = styleSetup();
    const a = addRect();
    sel().setSelection([a]);
    expect(engine.duplicateSelection()).toBe(true);
    const s = engine.state().selection;
    expect(s).toHaveLength(1);
    const copy = s[0] ?? "";
    expect(copy).not.toBe(a);
    const ta = doc.element(a)?.transform ?? [];
    const tc = doc.element(copy)?.transform ?? [];
    expect(tc[4]).toBe((ta[4] ?? Number.NaN) + 10);
    expect(tc[5]).toBe((ta[5] ?? Number.NaN) + 10);
    expect(engine.state().elementCount).toBe(2);
    engine.undo();
    expect(doc.element(copy)).toBeNull();
    expect(engine.state().elementCount).toBe(1);
  });

  describe("OH47 rotation autour du centre et angles (DA-3, #19, #25 à #27)", () => {
    type M6 = readonly number[];
    const transformOf = (doc: ReturnType<typeof realCore.blank>, id: string): readonly number[] =>
      (doc.element(id) as { transform?: readonly number[] } | null)?.transform ?? [];
    const near = (a: number, b: number): void => expect(Math.abs(a - b)).toBeLessThan(1e-6);
    const at = (m: M6, x: number, y: number): [number, number] => [(m[0] ?? 1) * x + (m[2] ?? 0) * y + (m[4] ?? 0), (m[1] ?? 0) * x + (m[3] ?? 1) * y + (m[5] ?? 0)];
    const corners = (b: Bounds): Array<[number, number]> => [[b.x0, b.y0], [b.x1, b.y0], [b.x1, b.y1], [b.x0, b.y1]];
    const turnedBox = (b: Bounds, m: M6): Bounds => {
      const p = corners(b).map(([x, y]) => at(m, x, y));
      return { x0: Math.min(...p.map((q) => q[0])), y0: Math.min(...p.map((q) => q[1])), x1: Math.max(...p.map((q) => q[0])), y1: Math.max(...p.map((q) => q[1])) };
    };
    const nearBox = (got: Bounds | null, want: Bounds): void => {
      expect(got).not.toBeNull();
      near(got!.x0, want.x0); near(got!.y0, want.y0); near(got!.x1, want.x1); near(got!.y1, want.y1);
    };
    const shifted = (b: Bounds, dx: number, dy: number): Bounds => ({ x0: b.x0 + dx, y0: b.y0 + dy, x1: b.x1 + dx, y1: b.y1 + dy });
    const mid = (b: Bounds): [number, number] => [(b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2];
    /** Commandes envoyées au cœur (l'écriture n'est pas changée). */
    const spyCommands = (doc: ReturnType<typeof realCore.blank>): Command[] => {
      const sent: Command[] = [];
      const apply = doc.apply.bind(doc);
      vi.spyOn(doc, "apply").mockImplementation((c) => { sent.push(c); return apply(c); });
      return sent;
    };
    const IMAGE = { id: "ab".repeat(32), name: "a.png", mime: "image/png", size: 3 };
    const VIDEO = { id: "cd".repeat(32), name: "a.mp4", mime: "video/mp4", size: 3 };
    /** Tableau 100..500 × 200..400 (centre (300, 300)) et un rectangle logé dans sa première case (140..190 × 260..310). */
    const tableWithGuest = (doc: ReturnType<typeof realCore.blank>, page: string): { table: string; rect: string } => {
      const table = doc.apply({ type: "AddTable", page, x: 100, y: 200, cols: 2, rows: 1, colWidth: 200, rowHeight: 200, color: "#000000", size: 36 }).ids[0] ?? "";
      const rect = doc.apply({ type: "AddShape", page, shape: "rect", x0: 0, y0: 0, x1: 50, y1: 50, style: PEN, fill: null }).ids[0] ?? "";
      const tv = doc.element(table);
      if (tv?.kind !== "table") throw new Error("tableau absent");
      doc.apply({ type: "PlaceInCell", ids: [rect], matrix: [1, 0, 0, 1, 140, 260], cell: [table, tv.table.rows[0]!.id, tv.table.cols[0]!.id], sizes: [] });
      expect(doc.element(rect)?.cell?.[0]).toBe(table);
      return { table, rect };
    };

    it("OH47 rotateAbout : rectangle de 90° autour de (400, 150), une étape (undo rend la place)", () => {
      const { doc, engine, page, addRect, sel, toolCtx } = styleSetup();
      const a = addRect();
      sel().setSelection([a]);
      const before = doc.bounds([a])!;
      expect(toolCtx().rotateAbout?.([a], 90, [400, 150], false)).toBe(true);
      expect(doc.elementIds(page)).toEqual([a]);
      // Autour du centre (400, 150), pas autour de la boîte (la `Rotate` du cœur laisserait le carré à sa place).
      nearBox(doc.bounds([a]), turnedBox(before, rotationMatrix(400, 150, 90)));
      engine.undo();
      expect(doc.bounds([a])).toEqual(before);
    });

    it("OH47 rotateAbout : garder : une copie tournée, l'original en place, copie choisie, une étape", () => {
      const { doc, engine, page, addRect, sel, toolCtx } = styleSetup();
      const a = addRect();
      sel().setSelection([a]);
      const before = doc.bounds([a])!;
      expect(toolCtx().rotateAbout?.([a], 90, [400, 150], true)).toBe(true);
      const ids = doc.elementIds(page);
      expect(ids).toHaveLength(2);
      const copy = ids.find((id) => id !== a) ?? "";
      expect(engine.state().selection).toEqual([copy]);
      nearBox(doc.bounds([copy]), turnedBox(before, rotationMatrix(400, 150, 90)));
      expect(doc.bounds([a])).toEqual(before);
      engine.undo();
      expect(doc.elementIds(page)).toEqual([a]);
    });

    it("OH47 rotateAbout : image (matrice) et média (place) : le média glisse sans tourner, l'image tourne, un seul lot", () => {
      const { doc, engine, page, sel, toolCtx } = styleSetup();
      const img = doc.apply({ type: "AddImage", page, asset: IMAGE, w: 200, h: 150, matrix: [1, 0, 0, 1, 100, 100] }).ids[0] ?? "";
      const media = doc.apply({ type: "AddMedia", page, asset: VIDEO, linked: null, mediaType: "video", w: 160, h: 90, duration: 1, poster: null, matrix: [1, 0, 0, 1, 400, 300] }).ids[0] ?? "";
      sel().setSelection([img, media]);
      const ib = doc.bounds([img])!;
      const mb = doc.bounds([media])!;
      const m = rotationMatrix(400, 150, 90);
      expect(toolCtx().rotateAbout?.([img, media], 90, [400, 150], false)).toBe(true);
      // Image : la matrice pleine (elle tourne).
      expect(transformOf(doc, img)[1]).toBeCloseTo(1, 9);
      nearBox(doc.bounds([img]), turnedBox(ib, m));
      // Média : sa place seule suit (il ne tourne pas), son centre va au centre tourné.
      expect(transformOf(doc, media)[0]).toBe(1);
      expect(transformOf(doc, media)[1]).toBe(0);
      const [cx, cy] = at(m, ...mid(mb));
      const ma = doc.bounds([media])!;
      near(mid(ma)[0], cx); near(mid(ma)[1], cy);
      engine.undo();
      expect(doc.bounds([img])).toEqual(ib);
      expect(doc.bounds([media])).toEqual(mb);
    });

    it("OH47 rotateAbout : deux rectangles reliés par une flèche liée : liaisons gardées, flèche tournée une seule fois (T21)", () => {
      const { doc, engine, page, toolCtx } = styleSetup();
      const ink = { color: "#000000", width: 2 };
      const rect = (x0: number, x1: number): string => doc.apply({ type: "AddShape", page, shape: "rect", x0, y0: 0, x1, y1: 40, style: ink, fill: null }).ids[0] ?? "";
      const a = rect(0, 40);
      const b = rect(100, 140);
      const arrow = doc.apply({ type: "AddShape", page, shape: "arrow", x0: 0, y0: 0, x1: 10, y1: 0, style: ink, fill: null }).ids[0] ?? "";
      doc.apply({ type: "SetLinePoints", id: arrow, points: [40, 20, 100, 20], start: { id: a, fx: 1, fy: 0.5 }, end: { id: b, fx: 0, fy: 0.5 } });
      const ab = doc.bounds([arrow])!;
      const bb = doc.bounds([b])!;
      const m = rotationMatrix(200, 200, 90);
      expect(toolCtx().rotateAbout?.([a, b, arrow], 90, [200, 200], false)).toBe(true);
      const v = doc.element(arrow);
      if (v?.kind !== "shape") throw new Error("flèche attendue");
      // Une `Transform` par membre délierait la flèche (Transform de la flèche seule) ou la tournerait deux fois.
      expect(v.shape.start?.id).toBe(a);
      expect(v.shape.end?.id).toBe(b);
      const [cx, cy] = at(m, ...mid(ab));
      near(mid(doc.bounds([arrow])!)[0], cx); near(mid(doc.bounds([arrow])!)[1], cy);
      nearBox(doc.bounds([b]), turnedBox(bb, m));
      engine.undo();
      expect(doc.bounds([arrow])).toEqual(ab);
    });

    /** C1 : rectangle R, texte T (membre « place »), flèche liée aux deux. La `Transform` matrice [R, flèche] délie le bout
     *  vers T (rupture : cible absente de la commande, linear.rs) ; mettre les `Transform` « place » avant n'y change rien. */
    const boundToText = (s: ReturnType<typeof styleSetup>) => {
      const { doc, page } = s;
      const ink = { color: "#000000", width: 2 };
      const r = doc.apply({ type: "AddShape", page, shape: "rect", x0: 0, y0: 0, x1: 40, y1: 40, style: ink, fill: null }).ids[0] ?? "";
      const t = doc.apply({ type: "SetText", page, id: null, x: 100, y: 0, content: "T", color: "#000000", size: 36, boxWidth: 200, boxHeight: 50 }).ids[0] ?? "";
      const arrow = doc.apply({ type: "AddShape", page, shape: "arrow", x0: 0, y0: 0, x1: 10, y1: 0, style: ink, fill: null }).ids[0] ?? "";
      doc.apply({ type: "SetLinePoints", id: arrow, points: [40, 20, 100, 20], start: { id: r, fx: 1, fy: 0.5 }, end: { id: t, fx: 0, fy: 0.5 } });
      const line = (id: string) => {
        const v = doc.element(id);
        if (v?.kind !== "shape") throw new Error("flèche attendue");
        return v;
      };
      return { r, t, arrow, line };
    };

    it("C1 rotateAbout : flèche liée à un rectangle et à un texte, autour d'un centre : liaisons gardées, le bout suit le texte, une étape", () => {
      const s = styleSetup();
      const { doc, engine, toolCtx } = s;
      const { r, t, arrow, line } = boundToText(s);
      const endBefore = worldPoints(line(arrow)).at(-1)!;
      const tb = doc.bounds([t])!;
      const ab = doc.bounds([arrow])!;
      expect(toolCtx().rotateAbout?.([r, t, arrow], 90, [200, 200], false)).toBe(true);
      const v = line(arrow);
      expect(v.shape.start?.id).toBe(r);
      expect(v.shape.end?.id).toBe(t);
      // Le texte glisse sans tourner : le bout lié suit son ancre, du même déplacement que sa boîte.
      const ta = doc.bounds([t])!;
      const endAfter = worldPoints(v).at(-1)!;
      near(endAfter[0], endBefore[0] + mid(ta)[0] - mid(tb)[0]);
      near(endAfter[1], endBefore[1] + mid(ta)[1] - mid(tb)[1]);
      engine.undo();
      expect(doc.bounds([arrow])).toEqual(ab);
      expect(doc.bounds([t])).toEqual(tb);
      expect(line(arrow).shape.end?.id).toBe(t);
    });

    it("C1 rotateAbout garder : la copie de la flèche reste liée aux copies du rectangle et du texte, l'original intact", () => {
      const s = styleSetup();
      const { doc, engine, page, toolCtx } = s;
      const { r, t, arrow, line } = boundToText(s);
      const endBefore = worldPoints(line(arrow)).at(-1)!;
      const tb = doc.bounds([t])!;
      expect(toolCtx().rotateAbout?.([r, t, arrow], 90, [200, 200], true)).toBe(true);
      const fresh = doc.elementIds(page).filter((id) => ![r, t, arrow].includes(id));
      expect(fresh).toHaveLength(3);
      const kindOf = (id: string): string => {
        const v = doc.element(id);
        return v?.kind === "shape" ? v.shape.shape : (v?.kind ?? "");
      };
      const copyRect = fresh.find((id) => kindOf(id) === "rect") ?? "";
      const copyText = fresh.find((id) => kindOf(id) === "text") ?? "";
      const copyArrow = fresh.find((id) => kindOf(id) === "arrow") ?? "";
      const cv = line(copyArrow);
      expect(cv.shape.start?.id).toBe(copyRect);
      expect(cv.shape.end?.id).toBe(copyText);
      const ct = doc.bounds([copyText])!;
      const endAfter = worldPoints(cv).at(-1)!;
      near(endAfter[0], endBefore[0] + mid(ct)[0] - mid(tb)[0]);
      near(endAfter[1], endBefore[1] + mid(ct)[1] - mid(tb)[1]);
      expect(line(arrow).shape.end?.id).toBe(t);
      engine.undo();
      expect(doc.elementIds(page)).toEqual([r, t, arrow]);
    });

    it("C1 reflect : copie miroir d'une flèche liée à un rectangle et à un texte : la copie reste liée aux deux copies", () => {
      const s = styleSetup();
      const { doc, page, toolCtx } = s;
      const { r, t, arrow, line } = boundToText(s);
      expect(toolCtx().reflect?.([r, t, arrow], { dir: "v", x: 400 })).toBe(true);
      const fresh = doc.elementIds(page).filter((id) => ![r, t, arrow].includes(id));
      const kindOf = (id: string): string => {
        const v = doc.element(id);
        return v?.kind === "shape" ? v.shape.shape : (v?.kind ?? "");
      };
      const cv = line(fresh.find((id) => kindOf(id) === "arrow") ?? "");
      expect(cv.shape.start?.id).toBe(fresh.find((id) => kindOf(id) === "rect"));
      expect(cv.shape.end?.id).toBe(fresh.find((id) => kindOf(id) === "text"));
    });

    it("OH47 rotateAbout : tableau choisi avec un rectangle logé dans sa case : rien ne bouge deux fois, le rectangle reste dans sa case", () => {
      const { doc, engine, page, sel, toolCtx } = styleSetup();
      const { table, rect } = tableWithGuest(doc, page);
      sel().setSelection([table, rect]);
      const tb = doc.bounds([table])!;
      const rb = doc.bounds([rect])!;
      // Centre (300, 600) : le centre du tableau (300, 300) va en (600, 600), le tableau glisse de (300, 300) sans tourner.
      expect(toolCtx().rotateAbout?.([table, rect], 90, [300, 600], false)).toBe(true);
      nearBox(doc.bounds([table]), shifted(tb, 300, 300));
      expect(transformOf(doc, table)[0]).toBe(1);
      // Le rectangle suit son tableau (emport), de la même translation, une seule fois, et reste dans sa case.
      nearBox(doc.bounds([rect]), shifted(rb, 300, 300));
      expect(doc.element(rect)?.cell?.[0]).toBe(table);
      engine.undo();
      expect(doc.bounds([table])).toEqual(tb);
      expect(doc.bounds([rect])).toEqual(rb);
      expect(doc.element(rect)?.cell?.[0]).toBe(table);
      // Garder : la copie du rectangle est logée dans la copie du tableau, décalée une seule fois ; les originaux restent.
      const old = new Set(doc.elementIds(page));
      expect(toolCtx().rotateAbout?.([table, rect], 90, [300, 600], true)).toBe(true);
      const fresh = doc.elementIds(page).filter((id) => !old.has(id));
      expect(fresh).toHaveLength(2);
      const tCopy = fresh.find((id) => doc.element(id)?.kind === "table") ?? "";
      const rCopy = fresh.find((id) => doc.element(id)?.kind === "shape") ?? "";
      nearBox(doc.bounds([tCopy]), shifted(tb, 300, 300));
      nearBox(doc.bounds([rCopy]), shifted(rb, 300, 300));
      expect(doc.element(rCopy)?.cell?.[0]).toBe(tCopy);
      expect(doc.bounds([table])).toEqual(tb);
      expect(doc.bounds([rect])).toEqual(rb);
      engine.undo();
      expect(doc.elementIds(page)).toEqual([table, rect]);
    });

    it("OH47 touches : Alt+T avec centre : 15° autour du centre, une étape ; sans centre : Rotate comme avant", () => {
      const { doc, engine, page, addRect, sel } = styleSetup();
      const a = addRect();
      engine.select([a]);
      sel().setCenter?.({ page, x: 400, y: 150 });
      const before = doc.bounds([a])!;
      const sent = spyCommands(doc);
      expect(engine.key(key("†", { altKey: true, code: "KeyT" }))).toBe(true);
      expect(sent).toEqual([{ type: "Transform", ids: [a], matrix: rotationMatrix(400, 150, 15) }]);
      engine.undo();
      expect(doc.bounds([a])).toEqual(before);
      sent.length = 0;
      expect(engine.key(key("ˇ", { altKey: true, shiftKey: true, code: "KeyT" }))).toBe(true);
      expect(sent).toEqual([{ type: "Transform", ids: [a], matrix: rotationMatrix(400, 150, -15) }]);
      engine.undo();
      expect(doc.bounds([a])).toEqual(before);
      // Sans centre : la `Rotate` du cœur, comme avant (GC10).
      sel().setCenter?.(null);
      sent.length = 0;
      expect(engine.key(key("†", { altKey: true, code: "KeyT" }))).toBe(true);
      expect(sent).toEqual([{ type: "Rotate", ids: [a], angle: 15 }]);
    });

    it("OH47 touches : Maj+R avec centre : 90° autour du centre (pas d'Arrange) ; Alt+Maj+R : −90° ; sans centre : Arrange rotate-cw écrit comme avant", () => {
      const { doc, engine, page, addRect, sel } = styleSetup();
      const a = addRect();
      engine.select([a]);
      sel().setCenter?.({ page, x: 400, y: 150 });
      const before = doc.bounds([a])!;
      const sent = spyCommands(doc);
      expect(engine.key(key("R", { shiftKey: true, code: "KeyR" }))).toBe(true);
      expect(sent).toEqual([{ type: "Transform", ids: [a], matrix: rotationMatrix(400, 150, 90) }]);
      nearBox(doc.bounds([a]), turnedBox(before, rotationMatrix(400, 150, 90)));
      engine.undo();
      expect(doc.bounds([a])).toEqual(before);
      sent.length = 0;
      expect(engine.key(key("‰", { altKey: true, shiftKey: true, code: "KeyR" }))).toBe(true);
      expect(sent).toEqual([{ type: "Transform", ids: [a], matrix: rotationMatrix(400, 150, -90) }]);
      engine.undo();
      sel().setCenter?.(null);
      sent.length = 0;
      expect(engine.key(key("R", { shiftKey: true, code: "KeyR" }))).toBe(true);
      expect(sent).toEqual([{ type: "Arrange", ids: [a], how: "rotate-cw" }]);
    });

    it("OH47 touches : garder allumé : Maj+R pose une copie tournée ; Alt+T aussi", () => {
      const { doc, engine, page, addRect, sel } = styleSetup();
      const a = addRect();
      engine.select([a]);
      sel().setCenter?.({ page, x: 400, y: 150 });
      expect(engine.state().keepOriginal).toBe(false);
      engine.setKeepOriginal(true);
      expect(engine.state().keepOriginal).toBe(true);
      const before = doc.bounds([a])!;
      expect(engine.key(key("R", { shiftKey: true, code: "KeyR" }))).toBe(true);
      const ids = doc.elementIds(page);
      expect(ids).toHaveLength(2);
      const copy = ids.find((id) => id !== a) ?? "";
      expect(engine.state().selection).toEqual([copy]);
      nearBox(doc.bounds([copy]), turnedBox(before, rotationMatrix(400, 150, 90)));
      expect(doc.bounds([a])).toEqual(before);
      engine.undo();
      expect(doc.elementIds(page)).toEqual([a]);
      engine.select([a]);
      expect(engine.key(key("†", { altKey: true, code: "KeyT" }))).toBe(true);
      const turned = doc.elementIds(page).find((id) => id !== a) ?? "";
      expect(doc.elementIds(page)).toHaveLength(2);
      expect(transformOf(doc, turned)[1]).toBeCloseTo(Math.sin(Math.PI / 12), 9);
      const [cx, cy] = at(rotationMatrix(400, 150, 15), ...mid(before));
      near(mid(doc.bounds([turned])!)[0], cx); near(mid(doc.bounds([turned])!)[1], cy);
      expect(doc.bounds([a])).toEqual(before);
      engine.undo();
      expect(doc.elementIds(page)).toEqual([a]);
    });

    it("OH47 touches : bulle demandée après chaque rotation au clavier (showAngle), jamais après Aligner", () => {
      const { engine, page, addRect, sel } = styleSetup();
      const a = addRect();
      const b = addRect();
      engine.select([a, b]);
      const shown = vi.fn();
      sel().showAngle = shown;
      expect(engine.key(key("†", { altKey: true, code: "KeyT" }))).toBe(true);
      expect(shown).toHaveBeenCalledTimes(1);
      expect(engine.key(key("R", { shiftKey: true, code: "KeyR" }))).toBe(true);
      expect(shown).toHaveBeenCalledTimes(2);
      sel().setCenter?.({ page, x: 400, y: 150 });
      expect(engine.key(key("†", { altKey: true, code: "KeyT" }))).toBe(true);
      expect(shown).toHaveBeenCalledTimes(3);
      expect(engine.key(key("R", { shiftKey: true, code: "KeyR" }))).toBe(true);
      expect(shown).toHaveBeenCalledTimes(4);
      // Aligner à gauche : le document change, la bulle n'est pas demandée.
      expect(engine.key(key("ArrowLeft", { altKey: true, shiftKey: true }))).toBe(true);
      expect(shown).toHaveBeenCalledTimes(4);
    });

    it("OH47 angles : toggleAngles montre puis masque ; ellipse seule : faux ; angleMarks d'un rectangle : quatre 90°", () => {
      const { doc, engine, page, addRect } = styleSetup();
      const a = addRect();
      const e = doc.apply({ type: "AddShape", page, shape: "ellipse", x0: 400, y0: 400, x1: 480, y1: 460, style: PEN, fill: null }).ids[0] ?? "";
      const version = doc.version();
      engine.select([a]);
      expect(engine.state().angleable).toBe(true);
      expect(engine.state().anglesShown).toBe(false);
      expect(engine.toggleAngles()).toBe(true);
      expect(engine.state().anglesShown).toBe(true);
      const marks = engine.angleMarks();
      expect(marks.map((m) => Math.round(m.deg))).toEqual([90, 90, 90, 90]);
      expect(marks.every((m) => m.id === a)).toBe(true);
      expect(engine.toggleAngles()).toBe(true);
      expect(engine.state().anglesShown).toBe(false);
      expect(engine.angleMarks()).toEqual([]);
      engine.select([e]);
      expect(engine.state().angleable).toBe(false);
      expect(engine.toggleAngles()).toBe(false);
      expect(engine.angleMarks()).toEqual([]);
      // État de session : aucune écriture, aucune étape d'annulation.
      expect(doc.version()).toBe(version);
    });

    it("OH47 angles : élément supprimé puis annulation", () => {
      const { doc, engine, addRect } = styleSetup();
      const a = addRect();
      engine.select([a]);
      expect(engine.toggleAngles()).toBe(true);
      expect(engine.angleMarks()).toHaveLength(4);
      expect(engine.deleteSelection()).toBe(true);
      expect(engine.angleMarks()).toEqual([]);
      expect(engine.state().anglesShown).toBe(false);
      engine.undo();
      // L'élément revient sans ses angles : l'identifiant est sorti de l'ensemble au `prune`.
      expect(doc.element(a)).not.toBeNull();
      expect(engine.angleMarks()).toEqual([]);
      engine.select([a]);
      expect(engine.state().anglesShown).toBe(false);
    });

    it("OH47 centre : centerMode bascule le mode ; removeCenter retire ; état publié (centerPosed, center, centering)", () => {
      const { engine, addRect } = styleSetup();
      const a = addRect();
      expect(engine.state().centerPosed).toBe(false);
      expect(engine.state().center ?? null).toBeNull();
      expect(engine.state().centering).toBe(false);
      engine.select([a]);
      expect(engine.centerMode()).toBe(true);
      expect(engine.state().centering).toBe(true);
      expect(engine.state().centerPosed).toBe(true);
      expect(engine.state().center).not.toBeNull();
      // Entrée ferme le mode, le centre reste.
      expect(engine.key(key("Enter", { code: "Enter" }))).toBe(true);
      expect(engine.state().centering).toBe(false);
      expect(engine.state().centerPosed).toBe(true);
      // Bascule : rouvre puis referme.
      expect(engine.centerMode()).toBe(true);
      expect(engine.state().centering).toBe(true);
      expect(engine.centerMode()).toBe(true);
      expect(engine.state().centering).toBe(false);
      expect(engine.removeCenter()).toBe(true);
      expect(engine.state().centerPosed).toBe(false);
      expect(engine.state().center ?? null).toBeNull();
      expect(engine.removeCenter()).toBe(false);
    });
  });

  describe("OG73 aimant (D19, D20)", () => {
    type LevelKind = "squares" | "isometric" | "lines";
    const level = (kind: LevelKind, spacing: number) => ({
      kind, spacingX: spacing, spacingY: spacing, originX: 0, originY: 0, color: "#000000", line: "solid", lineWidth: 1, snap: true, visible: true,
    });
    /** Page de `styleSetup` munie d'une grille d'un niveau ; `snap` : aimant de la grille. */
    function magnetSetup(kind: LevelKind, spacing: number, snap = true) {
      const s = styleSetup();
      s.engine.run({ type: "SetGrid", page: s.page, grid: { visible: true, snap, above: false, levels: [level(kind, spacing)] } });
      expect(s.engine.state().magnet).toBe(snap);
      const corner = (id: string): [number, number] => {
        const b = s.doc.snapBox([id])!;
        return [b.x0, b.y0];
      };
      const rectAt = (x: number, y: number): string =>
        s.doc.apply({ type: "AddShape", page: s.page, shape: "rect", x0: x, y0: y, x1: x + 50, y1: y + 50, style: PEN, fill: null }).ids[0] ?? "";
      return { ...s, corner, rectAt };
    }
    /** Une touche : vrai, une seule commande écrite (une étape). */
    function press(s: ReturnType<typeof magnetSetup>, k: string, mods: Partial<Omit<KeyLike, "key">> = {}): void {
      const v = s.doc.version();
      expect(s.engine.key(key(k, mods))).toBe(true);
      expect(s.doc.version()).toBe(v + 1);
    }

    it("OG73 aimant : flèche → une case (50) ; Maj+↓ : cinq cases (250) ; une Transform, une étape chacune", () => {
      const s = magnetSetup("squares", 50);
      const a = s.addRect();
      s.sel().setSelection([a]);
      expect(s.corner(a)).toEqual([100, 100]);
      press(s, "ArrowRight");
      expect(s.corner(a)).toEqual([150, 100]);
      press(s, "ArrowDown", { shiftKey: true });
      expect(s.corner(a)).toEqual([150, 350]);
      press(s, "ArrowLeft");
      press(s, "ArrowUp");
      expect(s.corner(a)).toEqual([100, 300]);
      s.engine.undo();
      s.engine.undo();
      s.engine.undo();
      expect(s.corner(a)).toEqual([150, 100]);
      s.engine.undo();
      expect(s.corner(a)).toEqual([100, 100]);
    });

    it("OG73 aimant : aimant coupé (grid.snap faux) : 1 px et 5 px, comme avant ; Alt tenue : 1 px", () => {
      const off = magnetSetup("squares", 50, false);
      const a = off.addRect();
      off.sel().setSelection([a]);
      press(off, "ArrowRight");
      expect(off.corner(a)).toEqual([101, 100]);
      press(off, "ArrowDown", { shiftKey: true });
      expect(off.corner(a)).toEqual([101, 105]);
      const alt = magnetSetup("squares", 50);
      const b = alt.addRect();
      alt.sel().setSelection([b]);
      expect(alt.engine.key(key("Alt"))).toBe(false);
      press(alt, "ArrowRight");
      expect(alt.corner(b)).toEqual([101, 100]);
      alt.engine.releaseKeys();
      press(alt, "ArrowRight");
      expect(alt.corner(b)).toEqual([150, 100]);
    });

    it("OG73 aimant : Ctrl+D aimanté : copie à (+50, +50), choisie, une étape ; aimant coupé : (+10, +10)", () => {
      const s = magnetSetup("squares", 50);
      const a = s.addRect();
      s.sel().setSelection([a]);
      press(s, "d", { ctrlKey: true });
      const sel = s.engine.state().selection;
      expect(sel).toHaveLength(1);
      const copy = sel[0] ?? "";
      expect(copy).not.toBe(a);
      expect(s.corner(copy)).toEqual([150, 150]);
      expect(s.corner(a)).toEqual([100, 100]);
      s.engine.undo();
      expect(s.doc.element(copy)).toBeNull();
      const off = magnetSetup("squares", 50, false);
      const b = off.addRect();
      off.sel().setSelection([b]);
      press(off, "d", { ctrlKey: true });
      expect(off.corner(off.engine.state().selection[0] ?? "")).toEqual([110, 110]);
    });

    it("OG73 aimant : après Ctrl+D, → → déplace la copie de deux cases, coins sur les nœuds", () => {
      const s = magnetSetup("squares", 50);
      const a = s.rectAt(103, 97);
      s.sel().setSelection([a]);
      press(s, "ArrowRight");
      expect(s.corner(a)).toEqual([150, 100]);
      press(s, "d", { ctrlKey: true });
      const copy = s.engine.state().selection[0] ?? "";
      expect(copy).not.toBe(a);
      expect(s.corner(copy)).toEqual([200, 150]);
      press(s, "ArrowRight");
      press(s, "ArrowRight");
      expect(s.corner(copy)).toEqual([300, 150]);
      expect(s.corner(a)).toEqual([150, 100]);
    });

    it("OG73 aimant : lignes aimantées : → 1 px, ↓ ligne voisine", () => {
      const s = magnetSetup("lines", 40);
      const a = s.rectAt(100, 240);
      s.sel().setSelection([a]);
      press(s, "ArrowRight");
      expect(s.corner(a)).toEqual([101, 240]);
      press(s, "ArrowRight", { shiftKey: true });
      expect(s.corner(a)).toEqual([106, 240]);
      press(s, "ArrowDown");
      expect(s.corner(a)).toEqual([106, 280]);
      press(s, "ArrowUp", { shiftKey: true });
      expect(s.corner(a)).toEqual([106, 80]);
    });

    it("OG73 aimant : isométrique : → → ← ← en zigzag depuis la rangée de départ, ↓ d'un pas, Ctrl+D droite puis bas", () => {
      // Le patron écarté, un pas fixe (s·√3/2, 0) puis `snapDelta`, tombe à mi-chemin de deux nœuds : jamais ce zigzag.
      const sp = 40;
      const h = (sp * Math.sqrt(3)) / 2;
      const s = magnetSetup("isometric", sp);
      const a = s.rectAt(0, 0);
      s.sel().setSelection([a]);
      const at = (x: number, y: number): void => {
        const [cx, cy] = s.corner(a);
        expect(cx).toBeCloseTo(x, 6);
        expect(cy).toBeCloseTo(y, 6);
      };
      press(s, "ArrowRight");
      at(h, sp / 2);
      press(s, "ArrowRight");
      at(2 * h, 0);
      press(s, "ArrowLeft");
      at(h, sp / 2);
      press(s, "ArrowLeft");
      at(0, 0);
      press(s, "ArrowDown");
      at(0, sp);
      press(s, "d", { ctrlKey: true });
      const [cx, cy] = s.corner(s.engine.state().selection[0] ?? "");
      expect(cx).toBeCloseTo(h, 6);
      expect(cy).toBeCloseTo(sp + sp / 2 + sp, 6);
    });

    it("OG73 aimant : isométrique : après l'annulation d'un ↓, → repart de la rangée lue, jamais d'une rangée périmée", () => {
      const sp = 40;
      const h = (sp * Math.sqrt(3)) / 2;
      const s = magnetSetup("isometric", sp);
      const a = s.rectAt(0, 0);
      s.sel().setSelection([a]);
      press(s, "ArrowDown");
      s.engine.undo();
      expect(s.corner(a)).toEqual([0, 0]);
      press(s, "ArrowRight");
      const [cx, cy] = s.corner(a);
      expect(cx).toBeCloseTo(h, 6);
      expect(cy).toBeCloseTo(sp / 2, 6);
    });
  });

  describe("Glisser une copie (OG23, T11)", () => {
    const withCopyProp = () => {
      const s = styleSetup();
      const a = s.addRect();
      s.doc.apply({ type: "SetStyle", ids: [a], patch: { dragCopy: true } });
      s.sel().setSelection([a]);
      return { ...s, a };
    };

    it("dragCopy : copie sans la propriété, sélectionnée", () => {
      const { engine, doc, a } = withCopyProp();
      expect(engine.duplicate([a], 200, 0, true)).toBe(true);
      const copy = engine.state().selection[0] ?? "";
      expect(copy).not.toBe(a);
      expect(doc.element(copy)?.look?.dragCopy).toBeUndefined();
      expect(doc.element(a)?.look?.dragCopy).toBe(true);
      expect(doc.element(copy)?.transform?.[4]).toBe((doc.element(a)?.transform?.[4] ?? Number.NaN) + 200);
    });

    it("Ctrl+D garde dragCopy", () => {
      const { engine, doc } = withCopyProp();
      expect(engine.duplicateSelection()).toBe(true);
      const copy = engine.state().selection[0] ?? "";
      expect(doc.element(copy)?.look?.dragCopy).toBe(true);
    });

    it("setDragCopy : une étape, hors style courant", () => {
      const { engine, doc, addRect, sel } = styleSetup();
      const a = addRect();
      sel().setSelection([a]);
      const before = engine.itemStyle();
      expect(engine.setDragCopy(true)).toBe(true);
      expect(doc.element(a)?.look?.dragCopy).toBe(true);
      expect(engine.itemStyle()).toEqual(before);
      engine.undo();
      expect(doc.element(a)?.look?.dragCopy).toBeUndefined();
    });

    it("glisser encore l'original : 3 objets, Ctrl+Z : 2", () => {
      const { engine, a } = withCopyProp();
      engine.duplicate([a], 200, 0, true);
      engine.select([a]);
      engine.duplicate([a], 400, 0, true);
      expect(engine.state().elementCount).toBe(3);
      engine.undo();
      expect(engine.state().elementCount).toBe(2);
    });
  });

  describe("Disposition (T15)", () => {
    const three = () => {
      const s = styleSetup();
      const [a, b, c] = [s.addRect(), s.addRect(), s.addRect()] as [string, string, string];
      const order = (): readonly string[] => s.doc.elementIds(s.engine.state().page);
      return { ...s, a, b, c, order };
    };
    it("bringToFront une étape, ordre lu", () => {
      const { engine, doc, a, b, c, order, sel } = three();
      sel().setSelection([a]);
      const v = doc.version();
      expect(engine.bringToFront()).toBe(true);
      expect(order()).toEqual([b, c, a]);
      expect(doc.version()).toBe(v + 1);
      engine.undo();
      expect(order()).toEqual([a, b, c]);
    });
    it("sendToBack, reorder up, reorder down : un rang à la fois", () => {
      const { engine, a, b, c, order, sel } = three();
      sel().setSelection([c]);
      expect(engine.sendToBack()).toBe(true);
      expect(order()).toEqual([c, a, b]);
      expect(engine.reorder("up")).toBe(true);
      expect(order()).toEqual([a, c, b]);
      expect(engine.reorder("down")).toBe(true);
      expect(order()).toEqual([c, a, b]);
    });
    it("déjà au bout ou sans sélection : faux, aucune étape", () => {
      const { engine, doc, a, c, sel } = three();
      sel().setSelection([c]);
      let v = doc.version();
      expect(engine.bringToFront()).toBe(false);
      expect(engine.reorder("up")).toBe(false);
      sel().setSelection([a]);
      expect(engine.reorder("down")).toBe(false);
      sel().setSelection([]);
      expect(engine.sendToBack()).toBe(false);
      expect(doc.version()).toBe(v);
    });
    it("bloc de deux objets : l'ordre relatif est gardé", () => {
      const { engine, a, b, c, order, sel } = three();
      sel().setSelection([a, b]);
      expect(engine.reorder("up")).toBe(true);
      expect(order()).toEqual([c, a, b]);
    });
    it("Avancer saute un groupe voisin entier, sans le couper (stepTarget d'OG4)", () => {
      const { engine, doc, a, b, c, order, sel } = three();
      doc.apply({ type: "Group", ids: [b, c] });
      sel().setSelection([a]);
      expect(engine.reorder("up")).toBe(true);
      expect(order()).toEqual([b, c, a]);
    });
    it("Ctrl+Maj+↑ premier plan, Ctrl+↓ recule", () => {
      const { engine, a, b, c, order, sel } = three();
      sel().setSelection([a]);
      expect(engine.key(key("ArrowUp", { ctrlKey: true, shiftKey: true }))).toBe(true);
      expect(order()).toEqual([b, c, a]);
      expect(engine.key(key("ArrowDown", { ctrlKey: true }))).toBe(true);
      expect(order()).toEqual([b, a, c]);
    });
  });

  it("duplicateSelection sans sélection : faux, rien d'écrit", () => {
    const { engine, doc } = styleSetup();
    const v = doc.version();
    expect(engine.duplicateSelection()).toBe(false);
    expect(doc.version()).toBe(v);
  });

  it("Ctrl+D duplique", () => {
    const { engine, addRect, sel } = styleSetup();
    sel().setSelection([addRect()]);
    expect(engine.key(key("d", { ctrlKey: true }))).toBe(true);
    expect(engine.state().elementCount).toBe(2);
  });

  it("T18 Ctrl+K avec un seul élément : ouvre l'éditeur de lien (linkEditing), rien d'écrit", () => {
    const { engine, doc, addRect, sel } = styleSetup();
    const a = addRect();
    sel().setSelection([a]);
    const v = doc.version();
    expect(engine.state().linkEditing).toBeNull();
    expect(engine.key(key("k", { ctrlKey: true }))).toBe(true);
    expect(engine.state().linkEditing).toBe(a);
    expect(doc.version()).toBe(v);
  });

  it("T18 Ctrl+K avec deux éléments ou aucun : rien, la touche passe", () => {
    const { engine, addRect, sel } = styleSetup();
    expect(engine.key(key("k", { ctrlKey: true }))).toBe(false);
    sel().setSelection([addRect(), addRect()]);
    expect(engine.key(key("k", { ctrlKey: true }))).toBe(false);
    expect(engine.state().linkEditing).toBeNull();
  });

  it("T18 setLink : un SetStyle { link }, une étape, n'entre pas dans le style courant", () => {
    const { engine, doc, addRect, sel, lookOf } = styleSetup();
    const a = addRect();
    sel().setSelection([a]);
    engine.key(key("k", { ctrlKey: true }));
    const v = doc.version();
    expect(engine.setLink("https://example.org")).toBe(true);
    expect(lookOf(a)?.["link"]).toBe("https://example.org");
    expect(doc.version()).toBe(v + 1);
    expect(engine.state().linkEditing).toBeNull();
    expect("link" in engine.itemStyle()).toBe(false);
    engine.undo();
    expect(lookOf(a)?.["link"]).toBeUndefined();
  });

  it("T18 setLink(null) retire le lien ; javascript: refusé par le cœur, rien d'écrit", () => {
    const { engine, doc, addRect, sel, lookOf } = styleSetup();
    const a = addRect();
    sel().setSelection([a]);
    engine.setLink("mailto:a@example.org");
    const v = doc.version();
    expect(engine.setLink("javascript:alert(1)")).toBe(false);
    expect(doc.version()).toBe(v);
    expect(lookOf(a)?.["link"]).toBe("mailto:a@example.org");
    expect(engine.setLink(null)).toBe(true);
    expect(lookOf(a)?.["link"]).toBeUndefined();
  });

  it("T18 toucher du badge avec l'outil Sélection : ouvre le lien une fois ; glisser ou autre outil : rien", () => {
    const openLink = vi.fn();
    const { engine, doc, addRect, sel } = styleSetup({ openLink });
    const a = addRect();
    sel().setSelection([a]);
    expect(engine.setLink("https://example.org")).toBe(true);
    expect(openLink).not.toHaveBeenCalled();
    sel().setSelection([]);
    const badge = linkBadgeBox(doc.bounds([a])!, engine.camera());
    const at = (dx = 0, dy = 0) => [{ x: badge.x + 8 + dx, y: badge.y + 8 + dy, pressure: 0.5, tiltX: 0, tiltY: 0, t: 0 }];
    engine.setTool("pen");
    engine.sink.begin(1, "pen", at(), "touch");
    engine.sink.close(1, "end");
    expect(openLink).not.toHaveBeenCalled();
    engine.setTool("select");
    engine.sink.begin(2, "select", at(), "touch");
    engine.sink.extend(2, at(30, 30), []);
    engine.sink.close(2, "end");
    engine.sink.begin(3, "select", at(), "touch");
    engine.sink.close(3, "cancel");
    expect(openLink).not.toHaveBeenCalled();
    // Dans la zone de 44 px, hors du dessin de 16 px.
    engine.sink.begin(4, "select", at(18, -18), "touch");
    engine.sink.close(4, "end");
    expect(openLink.mock.calls).toEqual([["https://example.org"]]);
  });

  it("T18 Échap ferme l'éditeur de lien sans vider la sélection", () => {
    const { engine, addRect, sel } = styleSetup();
    const a = addRect();
    sel().setSelection([a]);
    engine.key(key("k", { ctrlKey: true }));
    engine.closeLink();
    expect(engine.state().linkEditing).toBeNull();
    expect(engine.state().selection).toEqual([a]);
  });

  it("setItemStyle : style courant déjà égal, la sélection est quand même écrite", () => {
    const blue = "#1d4ed8";
    const { engine, addRect, sel, colorOf } = styleSetup({ itemStyle: { ...DEFAULT_ITEM_STYLE, color: blue } });
    const a = addRect();
    sel().setSelection([a]);
    expect(colorOf(a)).toBe("#000000");
    engine.setItemStyle({ color: blue });
    expect(colorOf(a)).toBe(blue);
  });

  it("setItemStyle : champ invalide avec sélection : aucune commande", () => {
    const { engine, doc, addRect, sel } = styleSetup();
    sel().setSelection([addRect()]);
    const v = doc.version();
    engine.setItemStyle({ opacity: 150 });
    expect(doc.version()).toBe(v);
    expect(engine.itemStyle().opacity).toBe(DEFAULT_ITEM_STYLE.opacity);
  });

  it("adoptItemStyle : style adopté tel quel, sélection intacte, rien d'écrit, pas d'écho à onItemStyle", () => {
    const { engine, doc, addRect, sel, colorOf } = styleSetup();
    const a = addRect();
    sel().setSelection([a]);
    const seen: ItemStyle[] = [];
    engine.onItemStyle((st) => seen.push(st));
    const v = doc.version();
    engine.adoptItemStyle({ ...DEFAULT_ITEM_STYLE, color: "#1d4ed8", opacity: 40 });
    expect(engine.itemStyle()).toMatchObject({ color: "#1d4ed8", opacity: 40 });
    expect(engine.state().selection).toEqual([a]);
    expect(colorOf(a)).toBe("#000000");
    expect(doc.version()).toBe(v);
    expect(seen).toEqual([]);
  });

  it("Ctrl+D sans sélection : pris (preventDefault, comme Excalidraw), rien d'écrit", () => {
    const { engine, doc } = styleSetup();
    const v = doc.version();
    expect(engine.key(key("d", { ctrlKey: true }))).toBe(true);
    expect(doc.version()).toBe(v);
  });

  it("deleteSelection : une étape, faux sans sélection, Annuler resélectionne", () => {
    const { engine, addRect, sel } = styleSetup();
    const a = addRect();
    sel().setSelection([a]);
    expect(engine.deleteSelection()).toBe(true);
    expect(engine.state().elementCount).toBe(0);
    expect(engine.deleteSelection()).toBe(false);
    engine.undo();
    expect(engine.state().selection).toEqual([a]);
  });

  it("seed tiré au début du geste : aperçu et objet posé", () => {
    const { engine, lookOf, drawRect } = styleSetup();
    engine.setTool("rect");
    engine.setItemStyle({ roughness: 1 });
    const { seeds, id } = drawRect();
    expect(seeds).toHaveLength(2);
    expect(typeof seeds[0]).toBe("number");
    // Même graine sur toutes les images du geste et sur l'objet posé (tirée à l'ouverture, jamais au relâché).
    expect(seeds[1]).toBe(seeds[0]);
    expect(lookOf(id)?.["seed"]).toBe(seeds[0]);
  });

  it("forme au style neutre : aucun look écrit", () => {
    const { engine, lookOf, drawRect } = styleSetup();
    engine.setTool("rect");
    const { id } = drawRect();
    expect(lookOf(id)).toBeUndefined();
  });
});

describe("moteur — ordre des objets (lot 2)", () => {
  function stack() {
    const doc = realCore.blank();
    const tools: ToolFactories = {
      pen: (ctx) => fakeTool("pen", [], ctx),
      eraser: (ctx) => fakeTool("eraser", [], ctx),
      select: (ctx) => createSelectTool(ctx),
    };
    const engine = createEngine({ doc, renderer: new FakeRenderer(), frames: new Frames(), tools });
    const page = engine.state().page;
    const rect = (x: number): string =>
      doc.apply({ type: "AddShape", page, shape: "rect", x0: x, y0: 100, x1: x + 50, y1: 150, style: PEN, fill: null }).ids[0] ?? "";
    const ctrl = (key: string, shiftKey = false): KeyLike => ({ key, ctrlKey: true, metaKey: false, shiftKey, altKey: false, isComposing: false, target: null });
    return { doc, engine, page, rect, ctrl };
  }
  it("select(ids) : outil Sélection, sélection posée, état émis ; select([]) la vide", () => {
    const { engine, rect } = stack();
    const a = rect(0);
    engine.setTool("pen");
    engine.select([a]);
    expect(engine.tool()).toBe("select");
    expect(engine.state().selection).toEqual([a]);
    engine.select([]);
    expect(engine.state().selection).toEqual([]);
  });
  it("bringToFront() : une étape, un seul Annuler rend l'ordre ; déjà au premier plan : faux", () => {
    const { engine, doc, page, rect } = stack();
    const a = rect(0);
    const b = rect(100);
    const c = rect(200);
    engine.select([a]);
    expect(engine.bringToFront()).toBe(true);
    expect(doc.elementIds(page)).toEqual([b, c, a]);
    const v = doc.version();
    expect(engine.bringToFront()).toBe(false);
    expect(doc.version()).toBe(v);
    engine.undo();
    expect(doc.elementIds(page)).toEqual([a, b, c]);
  });
  it("sendToBack() : la sélection descend au rang 0, ordre relatif gardé ; sans sélection : faux", () => {
    const { engine, doc, page, rect } = stack();
    const a = rect(0);
    const b = rect(100);
    const c = rect(200);
    expect(engine.sendToBack()).toBe(false);
    engine.select([b, c]);
    expect(engine.sendToBack()).toBe(true);
    expect(doc.elementIds(page)).toEqual([b, c, a]);
    expect(engine.sendToBack()).toBe(false); // déjà à l'arrière-plan : aucune étape
    engine.undo();
    expect(doc.elementIds(page)).toEqual([a, b, c]);
  });
  it("restack(ids, to) : relayé au cœur ; refus (rang hors bornes) : faux, erreur dans l'état", () => {
    const { engine, doc, page, rect } = stack();
    const a = rect(0);
    const b = rect(100);
    expect(engine.restack([a], 1)).toBe(true);
    expect(doc.elementIds(page)).toEqual([b, a]);
    expect(engine.restack([a], 5)).toBe(false);
    expect(engine.state().error).not.toBeNull();
  });
  it("Ctrl+↑ / Ctrl+↓ : un rang ; Ctrl+Maj+↑ / ↓ : extrémités ; touche prise seulement avec une sélection", () => {
    const { engine, doc, page, rect, ctrl } = stack();
    const a = rect(0);
    const b = rect(100);
    const c = rect(200);
    expect(engine.key(ctrl("ArrowUp"))).toBe(false);
    engine.select([a]);
    expect(engine.key(ctrl("ArrowUp"))).toBe(true);
    expect(doc.elementIds(page)).toEqual([b, a, c]);
    expect(engine.key(ctrl("ArrowUp", true))).toBe(true);
    expect(doc.elementIds(page)).toEqual([b, c, a]);
    expect(engine.key(ctrl("ArrowDown"))).toBe(true);
    expect(doc.elementIds(page)).toEqual([b, a, c]);
    expect(engine.key(ctrl("ArrowDown", true))).toBe(true);
    expect(doc.elementIds(page)).toEqual([a, b, c]);
  });
  it("Ctrl+Maj+L : ouvre l'onglet Calques (pageShortcut), Ctrl+Maj+P : Pages", () => {
    const seen: string[] = [];
    const eng = { prevPage: () => false, nextPage: () => false, nextOrAdd: () => false, addPage: () => false, duplicatePage: () => false };
    const ev = (key: string): KeyLike => ({ key, ctrlKey: true, metaKey: false, shiftKey: true, altKey: false, isComposing: false, target: null });
    expect(pageShortcut(ev("L"), eng, (t) => seen.push(t))).toBe(true);
    expect(pageShortcut(ev("P"), eng, (t) => seen.push(t))).toBe(true);
    expect(seen).toEqual(["calques", "pages"]);
    expect(pageShortcut(ev("L"), eng)).toBe(false);
  });
});

describe("moteur — style courant du texte et alignement en saisie (T31)", () => {
  function build(editingId: string | null) {
    const doc = realCore.blank();
    const applied: unknown[] = [];
    const real = doc.apply.bind(doc);
    doc.apply = ((c: never) => { applied.push(c); return real(c); }) as typeof doc.apply;
    const log: string[] = [];
    const styles: { text?: () => TextStyle; table?: () => TextStyle } = {};
    const base = fakeTextTool({ stateChanged: () => undefined } as ToolContext, log).tool;
    const tools: ToolFactories = {
      pen: (ctx) => fakeTool("pen", log, ctx),
      eraser: (ctx) => fakeTool("eraser", log, ctx),
      table: (ctx, style) => { styles.table = style; return fakeTableTool(ctx, log).tool; },
      text: (_ctx, style) => ({ ...(styles.text = style, base), editing: () => (editingId === null ? null : ({ id: editingId, page: "p", matrix: [1, 0, 0, 1, 0, 0], boxWidth: 600, color: "#000000", size: 36, initial: "x", spans: plainSpans("x") } as TextEditSession)) }),
    };
    const engine = createEngine({ doc, renderer: new FakeRenderer(), frames: new Frames(), tools });
    return { engine, applied, styles };
  }
  it("police et taille choisies sans texte : style courant, aucune commande, textStyle les porte", () => {
    const { engine, applied, styles } = build(null);
    engine.setTool("text");
    engine.setItemStyle({ font: "Georgia", fontSize: 48 });
    expect(applied).toEqual([]);
    expect(engine.itemStyle()).toMatchObject({ font: "Georgia", fontSize: 48 });
    expect(styles.text?.()).toMatchObject({ size: 48, font: "Georgia" });
  });
  it("T32 : l'outil Tableau et l'import gardent la taille par défaut et aucune police", () => {
    const { engine, styles } = build(null);
    engine.setItemStyle({ font: "Georgia", fontSize: 48, textAlign: "center" });
    expect(styles.table?.()).toEqual({ color: "#000000", size: DEFAULT_TEXT_SIZE, textAlign: "center" });
    expect(engine.textStyle()).toEqual({ color: "#000000", size: DEFAULT_TEXT_SIZE, textAlign: "center" });
  });
  it("texte rouvert en saisie : Droite écrit un SetStyle sur ce texte", () => {
    const { engine, applied } = build("t1");
    engine.setTool("text");
    engine.setItemStyle({ textAlign: "right" });
    expect(applied).toContainEqual({ type: "SetStyle", ids: ["t1"], patch: { textAlign: "right" } });
  });
  it("texte neuf en saisie : Droite ne change que le style courant", () => {
    const { engine, applied } = build(null);
    engine.setTool("text");
    engine.setItemStyle({ textAlign: "right" });
    expect(applied).toEqual([]);
    expect(engine.itemStyle().textAlign).toBe("right");
  });
});

describe("moteur — plusieurs commandes en une étape d'annulation (T37)", () => {
  function texts() {
    const { doc, engine, renderer } = setup();
    const page = engine.state().page;
    const add = (x: number, content: string): string =>
      doc.apply({ type: "SetText", page, id: null, x, y: 10, content, color: "#000000", size: 36, boxWidth: 200, boxHeight: 50 }).ids[0] ?? "";
    const ids = [add(0, "un"), add(300, "deux"), add(600, "trois")];
    const lenOf = (id: string): number => {
      const el = doc.element(id);
      return el?.kind === "text" ? el.text.content.length : 0;
    };
    const fmt = (attrs: { font?: string | null; size?: number }) =>
      ids.map((id) => ({ type: "FormatText" as const, id, start: 0, len: lenOf(id), attrs }));
    const fontOf = (id: string): string | undefined => {
      const el = doc.element(id);
      return el?.kind === "text" ? el.text.spans[0]?.attrs.font : undefined;
    };
    const sizeOf = (id: string): number | undefined => {
      const el = doc.element(id);
      return el?.kind === "text" ? el.text.spans[0]?.attrs.size : undefined;
    };
    return { doc, engine, renderer, ids, fmt, fontOf, sizeOf };
  }
  it("runAll Police : un seul annuler les rétablit tous, un seul rétablir les refait", () => {
    const { engine, ids, fmt, fontOf } = texts();
    expect(engine.runAll(fmt({ font: "Georgia" }))).not.toBeNull();
    for (const id of ids) expect(fontOf(id)).toBe("Georgia");
    engine.undo();
    for (const id of ids) expect(fontOf(id)).toBeUndefined();
    engine.redo();
    for (const id of ids) expect(fontOf(id)).toBe("Georgia");
    engine.undo();
    for (const id of ids) expect(fontOf(id)).toBeUndefined();
  });
  it("runAll Taille : un seul annuler les rétablit tous", () => {
    const { engine, ids, fmt, sizeOf } = texts();
    engine.runAll(fmt({ size: 48 }));
    for (const id of ids) expect(sizeOf(id)).toBe(48);
    engine.undo();
    for (const id of ids) expect(sizeOf(id)).not.toBe(48);
  });
  it("runAll n'efface pas l'étape d'avant : un second annuler défait l'écriture précédente", () => {
    const { doc, engine, ids, fmt, fontOf } = texts();
    engine.runAll(fmt({ font: "Georgia" }));
    engine.runAll(fmt({ font: "Courier New" }));
    engine.undo();
    for (const id of ids) expect(fontOf(id)).toBe("Georgia");
    engine.undo();
    for (const id of ids) expect(fontOf(id)).toBeUndefined();
    expect(doc.canUndo()).toBe(true);
  });
  it("rétablir sans rien à rétablir ne jette pas la pile : un annuler défait encore tout le lot", () => {
    const { engine, ids, fmt, fontOf } = texts();
    engine.runAll(fmt({ font: "Georgia" }));
    engine.redo();
    engine.undo();
    for (const id of ids) expect(fontOf(id)).toBeUndefined();
  });
  it("un annuler de trop (pile vide) ne jette pas la pile de rétablir : un rétablir refait tout le lot", () => {
    const { doc, engine } = setup();
    const page = engine.state().page;
    const add = (x: number) => ({ type: "SetText" as const, page, id: null, x, y: 10, content: "t", color: "#000000", size: 36, boxWidth: 200, boxHeight: 50 });
    engine.runAll([add(0), add(300), add(600)]);
    expect(doc.elementIds(page).length).toBe(3);
    engine.undo();
    expect(doc.elementIds(page).length).toBe(0);
    engine.undo();
    engine.redo();
    expect(doc.elementIds(page).length).toBe(3);
  });
  it("une écriture hors commit puis une écriture par commit : les piles sont jetées, l'annuler retombe sur une étape", () => {
    const { doc, engine, ids, fmt, fontOf } = texts();
    const page = engine.state().page;
    engine.runAll(fmt({ font: "Georgia" }));
    doc.apply({ type: "SetText", page, id: null, x: 0, y: 400, content: "hors", color: "#000000", size: 36, boxWidth: 200, boxHeight: 50 });
    engine.run({ type: "SetText", page, id: null, x: 0, y: 500, content: "via", color: "#000000", size: 36, boxWidth: 200, boxHeight: 50 });
    const count = doc.elementIds(page).length;
    engine.undo();
    expect(doc.elementIds(page).length).toBe(count - 1);
    engine.undo();
    expect(doc.elementIds(page).length).toBe(count - 2);
    for (const id of ids) expect(fontOf(id)).toBe("Georgia");
  });
  it("runAll refusé au milieu : écritures gardées, scène invalidée, un annuler défait la première", () => {
    const { engine, renderer, ids, fmt, fontOf } = texts();
    const cmds = [...fmt({ font: "Georgia" }).slice(0, 1), { type: "FormatText" as const, id: "absent", start: 0, len: 1, attrs: { font: "Georgia" } }];
    const seen = renderer.changes.length;
    expect(engine.runAll(cmds)).toBeNull();
    expect(engine.state().error).not.toBeNull();
    expect(fontOf(ids[0] ?? "")).toBe("Georgia");
    expect(renderer.changes.length).toBeGreaterThan(seen);
    engine.undo();
    expect(fontOf(ids[0] ?? "")).toBeUndefined();
  });
  it("runAll d'une seule commande ou d'une liste vide : comme run, sans erreur", () => {
    const { engine, ids, fmt, fontOf } = texts();
    expect(engine.runAll([])).toBeNull();
    engine.runAll(fmt({ font: "Georgia" }).slice(0, 1));
    engine.undo();
    expect(fontOf(ids[0] ?? "")).toBeUndefined();
  });
});

describe("OG23 T8 : pipette de scène", () => {
  it("pickColor : un toucher, Échap annule", async () => {
    const { engine, renderer, log } = setup();
    const p = engine.pickColor();
    expect(engine.state().picking).toBe(true);
    engine.sink.begin(1, "pen", [{ ...sample, x: 7, y: 9 }]);
    engine.sink.close(1, "end");
    expect(await p).toBe("#abcdef");
    expect(renderer.asked).toEqual([[7, 9]]);
    expect(log).toEqual([]); // le toucher lu n'atteint aucun outil
    expect(engine.state().picking).toBe(false);
    // le toucher suivant redevient un geste ordinaire
    engine.sink.begin(2, "pen", [sample]);
    engine.sink.close(2, "end");
    expect(log).toContain("pen.begin 2");
    // Échap annule
    const q = engine.pickColor();
    expect(engine.key(key("Escape"))).toBe(true);
    expect(await q).toBeNull();
    expect(engine.state().picking).toBe(false);
    // un second appel résout le premier à null
    const a = engine.pickColor();
    const b = engine.pickColor();
    expect(await a).toBeNull();
    expect(engine.state().picking).toBe(true);
    renderer.color = null;
    engine.sink.begin(3, "pen", [sample]);
    expect(await b).toBeNull();
  });
});

describe("moteur — OG12 T11 : Modifier les points, objet relié, Ctrl, doigt tardif, survol", () => {
  it("Alt+T tourne la sélection de 15°, une étape ; sans sélection : la touche passe", () => {
    const { engine, rect, doc } = og12();
    const id = rect(100, 100, 200, 200);
    expect(engine.key(key("†", { altKey: true, code: "KeyT" }))).toBe(false);
    engine.select([id]);
    expect(engine.key(key("†", { altKey: true, code: "KeyT" }))).toBe(true);
    expect(doc.element(id)!.transform[1]).toBeCloseTo(Math.sin(Math.PI / 12), 9);
    doc.undo();
    expect([...doc.element(id)!.transform.slice(0, 4)]).toEqual([1, 0, 0, 1]);
    expect(engine.key(key("ˇ", { altKey: true, shiftKey: true, code: "KeyT" }))).toBe(true);
    expect(doc.element(id)!.transform[1]).toBeCloseTo(-Math.sin(Math.PI / 12), 9);
  });
  function og12() {
    const doc = realCore.blank();
    const frames = new Frames();
    const renderer = new FakeRenderer();
    let select: ReturnType<typeof createSelectTool> | null = null;
    let seen: ToolContext | null = null;
    const textLog: string[] = [];
    const tools: ToolFactories = {
      pen: (ctx) => {
        seen = ctx;
        return fakeTool("pen", [], ctx);
      },
      eraser: (ctx) => fakeTool("eraser", [], ctx),
      select: (ctx) => {
        select = createSelectTool(ctx);
        return select;
      },
      shape: (ctx, kind, style) => createShapeTool(ctx, kind, style),
      text: (ctx) => fakeTextTool(ctx, textLog).tool,
    };
    const engine = createEngine({ doc, renderer, frames, tools });
    const page = engine.state().page;
    const rect = (x0: number, y0: number, x1: number, y1: number): string =>
      doc.apply({ type: "AddShape", page, shape: "rect", x0, y0, x1, y1, style: PEN, fill: null }).ids[0] ?? "";
    /** Ligne (ou flèche) de trois points : (100, 100), (150, 50), (200, 100). */
    const line = (shape: "line" | "arrow" = "line"): string => {
      const id = doc.apply({ type: "AddShape", page, shape, x0: 100, y0: 100, x1: 200, y1: 100, style: PEN, fill: null }).ids[0] ?? "";
      doc.apply({ type: "SetLinePoints", id, points: [100, 100, 150, 50, 200, 100], start: null, end: null });
      return id;
    };
    const ctx = (): ToolContext => {
      if (seen === null) throw new Error("contexte absent");
      return seen;
    };
    const sel = () => {
      if (!select) throw new Error("outil Sélection absent");
      return select;
    };
    const pointsOf = (id: string): [number, number][] => {
      const v = doc.element(id);
      return v?.kind === "shape" ? worldPoints(v) : [];
    };
    const tap = (pointerId: number, x: number, y: number, t = 0): void => {
      engine.sink.begin(pointerId, "select", [{ ...sample, x, y, t }]);
      engine.sink.close(pointerId, "end");
    };
    return { doc, frames, renderer, engine, page, rect, line, ctx, sel, pointsOf, tap, textLog };
  }

  /** OG41 (DA2) : carré écran de demi-côté `half` centré sur le point monde (wx, wy). */
  const keepSq = (cam: Camera, wx: number, wy: number, half: number) => {
    const [x, y] = worldToScreen(cam, wx, wy);
    return { x: x - half, y: y - half, w: 2 * half, h: 2 * half };
  };
  it("OG41 (DA2) selectionKeepOut : flèche seule, ses poignées de points, jamais les poignées de son cadre", () => {
    const { engine, line } = og12();
    const id = line("arrow");
    engine.select([id]);
    const cam = engine.camera();
    const b = engine.state().selectionBounds!;
    const keep = engine.selectionKeepOut();
    expect(keep).toContainEqual(keepSq(cam, 100, 100, 12));
    expect(keep).toContainEqual(keepSq(cam, 200, 100, 12));
    expect(keep).not.toContainEqual(keepSq(cam, b.x0, b.y0, 12));
    expect(keep).not.toContainEqual(keepSq(cam, b.x1, b.y0, 12));
  });
  it("OG41 (DA2) selectionKeepOut : « Modifier les points » suit le calque peint (éditeur), pas celui de l'outil Sélection", () => {
    const { engine, line } = og12();
    const id = line("arrow");
    engine.select([id]);
    const before = engine.selectionKeepOut();
    expect(before).not.toContainEqual(keepSq(engine.camera(), 150, 50, 12));
    expect(engine.editLinePoints()).toBe(true);
    expect(engine.selectionKeepOut()).toContainEqual(keepSq(engine.camera(), 150, 50, 12));
  });
  it("OG41 (DA2) selectionKeepOut : après un appui au doigt, badge de lien de l'élément choisi, cible de 44 px", () => {
    const { engine, doc, rect } = og12();
    const id = rect(100, 100, 300, 200);
    engine.setTool("pen");
    engine.sink.begin(1, "pen", [{ ...sample, x: 900, y: 600 }], "touch");
    engine.sink.close(1, "end");
    engine.setTool("select");
    engine.select([id]);
    expect(engine.setLink("https://example.org")).toBe(true);
    const lb = linkBadgeBox(doc.bounds([id])!, engine.camera());
    const keep = engine.selectionKeepOut();
    expect(keep).toContainEqual({ x: lb.x + lb.size / 2 - 22, y: lb.y + lb.size / 2 - 22, w: 44, h: 44 });
  });
  it("Ctrl+Entrée : Modifier les points sur la flèche seule sélectionnée ; l'outil reste Sélection, la sélection est gardée", () => {
    const { engine, line } = og12();
    const id = line("arrow");
    engine.select([id]);
    expect(engine.key(key("Enter", { ctrlKey: true }))).toBe(true);
    expect(engine.state()).toMatchObject({ lineEditing: id, tool: "select", selection: [id], linePointsSelected: 0 });
    expect(engine.key(key("Escape"))).toBe(true);
    expect(engine.state()).toMatchObject({ lineEditing: null, tool: "select", selection: [id] });
  });

  it("Entrée sur une forme : son texte (OG33, choix 9)", () => {
    const { engine, rect, textLog } = og12();
    const id = rect(300, 300, 400, 350);
    engine.select([id]);
    expect(engine.key(key("Enter"))).toBe(true);
    expect(textLog).toEqual([`text.openLabel ${id}`]);
    expect(engine.state().tool).toBe("text");
  });

  it("Entrée sur un losange de 60 px, trop étroit pour un texte : rien ne change, la touche passe (C5, constat 1)", () => {
    const { engine, doc, page, textLog } = og12();
    const id = doc.apply({ type: "AddShape", page, shape: "diamond", x0: 300, y0: 300, x1: 360, y1: 360, style: { color: "#000000", width: 4 }, fill: null }).ids[0] ?? "";
    engine.select([id]);
    expect(engine.key(key("Enter"))).toBe(false);
    expect(textLog).toEqual([]);
    expect(engine.state().tool).toBe("select");
  });

  it("Entrée sur ce losange agrandi ×4 : la boîte se prend en monde, son texte s'ouvre (C5, constat 4)", () => {
    const { engine, doc, page, textLog } = og12();
    const id = doc.apply({ type: "AddShape", page, shape: "diamond", x0: 0, y0: 0, x1: 60, y1: 60, style: { color: "#000000", width: 4 }, fill: null }).ids[0] ?? "";
    doc.apply({ type: "Transform", ids: [id], matrix: [4, 0, 0, 4, 0, 0] });
    engine.select([id]);
    expect(engine.key(key("Enter"))).toBe(true);
    expect(textLog).toEqual([`text.openLabel ${id}`]);
    expect(engine.state().tool).toBe("text");
  });

  it("Entrée sur une ligne : la touche passe ; Entrée sur un bouton qui a le focus : le bouton agit, le texte de la forme ne s'ouvre pas", () => {
    const { engine, rect, line, textLog } = og12();
    engine.select([line()]);
    expect(engine.key(key("Enter"))).toBe(false);
    engine.select([rect(300, 300, 400, 350)]);
    expect(engine.key(key("Enter", { target: { tagName: "BUTTON" } }))).toBe(false);
    expect(textLog).toEqual([]);
  });

  it("Ctrl+Entrée : flèche coudée, rien ; sans sélection unique, la touche passe", () => {
    const { engine, doc, line, rect } = og12();
    const id = line("arrow");
    doc.apply({ type: "SetStyle", ids: [id], patch: { elbowed: true } });
    engine.select([id]);
    expect(engine.key(key("Enter", { ctrlKey: true }))).toBe(false);
    expect(engine.state().lineEditing).toBeNull();
    engine.select([rect(300, 300, 400, 400), rect(500, 500, 600, 600)]);
    expect(engine.key(key("Enter", { ctrlKey: true }))).toBe(false);
    expect(engine.editLinePoints()).toBe(false);
    expect(engine.state().lineEditing).toBeNull();
  });

  it("Ctrl+Entrée sur un rectangle : ligne fermée et « Modifier les points »", () => {
    const { engine, doc, rect } = og12();
    const id = rect(300, 300, 400, 350);
    engine.select([id]);
    expect(engine.key(key("Enter", { ctrlKey: true }))).toBe(true);
    const v = doc.element(id)!;
    expect(v.kind === "shape" && v.shape.shape === "line" && v.shape.polygon === true).toBe(true);
    expect(engine.state().lineEditing).toBe(id);
    expect(doc.undo()).not.toBeNull();
    expect((doc.element(id) as { shape: { shape: string } }).shape.shape).toBe("rect");
  });

  it("la conversion passe par commit : un lot runAll d'avant s'annule encore en une étape (C4b)", () => {
    const { engine, doc, rect } = og12();
    const id = rect(300, 300, 400, 350);
    const page = engine.state().page;
    const add = (x: number) => ({ type: "SetText" as const, page, id: null, x, y: 10, content: "t", color: "#000000", size: 36, boxWidth: 200, boxHeight: 50 });
    const n0 = doc.elementIds(page).length;
    engine.runAll([add(0), add(300), add(600)]);
    engine.select([id]);
    expect(engine.editLinePoints()).toBe(true);
    engine.undo(); // la conversion
    expect((doc.element(id) as { shape: { shape: string } }).shape.shape).toBe("rect");
    expect(doc.elementIds(page).length).toBe(n0 + 3);
    engine.undo(); // tout le lot, d'un geste
    expect(doc.elementIds(page).length).toBe(n0);
  });

  it("conversion refusée par le cœur : l'erreur arrive à l'état (C4b)", () => {
    const { engine, doc, rect } = og12();
    const id = rect(300, 300, 400, 350);
    engine.select([id]);
    vi.spyOn(doc, "apply").mockImplementation(() => { throw new Error("refus"); });
    expect(engine.editLinePoints()).toBe(false);
    expect(engine.state().error).toBe("refus");
  });

  it("Ctrl+Entrée sur un rectangle refusé par le cœur : ni éditeur, ni étape", () => {
    const { engine, doc, rect } = og12();
    const id = rect(300, 300, 400, 350);
    engine.select([id]);
    const before = doc.version();
    vi.spyOn(doc, "apply").mockImplementation(() => { throw new Error("refus"); });
    expect(engine.editLinePoints()).toBe(false);
    expect(engine.state().lineEditing).toBeNull();
    expect(doc.version()).toBe(before);
  });

  it("lineEdit : en édition, un appui sur une poignée va à l'éditeur, Suppr retire le point choisi, Échap sort", () => {
    const { engine, doc, line, pointsOf, tap } = og12();
    const id = line();
    engine.select([id]);
    expect(engine.editLinePoints()).toBe(true);
    // Glisser du point intérieur : l'éditeur le déplace seul (l'outil Sélection déplacerait toute la ligne).
    const v0 = doc.version();
    engine.sink.begin(1, "select", [{ ...sample, x: 150, y: 50 }]);
    engine.sink.extend(1, [{ ...sample, x: 150, y: 80 }], []);
    engine.sink.close(1, "end");
    expect(doc.version()).toBe(v0 + 1);
    expect(pointsOf(id)).toEqual([[100, 100], [150, 80], [200, 100]]);
    expect(engine.state()).toMatchObject({ lineEditing: id, linePointsSelected: 1 });
    // Suppr retire le point choisi (une SetLinePoints), la ligne reste : ce n'est pas la suppression de la sélection.
    expect(engine.key(key("Delete"))).toBe(true);
    expect(doc.element(id)).not.toBeNull();
    expect(pointsOf(id)).toEqual([[100, 100], [200, 100]]);
    expect(doc.version()).toBe(v0 + 2);
    expect(engine.state()).toMatchObject({ lineEditing: id, linePointsSelected: 0, selection: [id] });
    tap(2, 100, 100); // toucher d'un bout : point choisi
    expect(engine.state().linePointsSelected).toBe(1);
    expect(engine.key(key("Escape"))).toBe(true);
    expect(engine.state()).toMatchObject({ lineEditing: null, selection: [id], tool: "select" });
    expect(doc.element(id)).not.toBeNull();
    // Bouton « Retirer le point » : sur une ligne de deux points, la ligne part et l'édition se ferme.
    engine.editLinePoints();
    tap(3, 100, 100);
    expect(engine.removeLinePoints()).toBe(true);
    expect(doc.element(id)).toBeNull();
    expect(engine.state()).toMatchObject({ lineEditing: null, selection: [] });
    expect(engine.removeLinePoints()).toBe(false);
  });

  it("C3 : chaque geste de l'éditeur republie l'état — toucher un point publie linePoints = 1 et montre « Retirer le point »", () => {
    // `engine.state()` est recalculé à la demande : seul l'état publié (`onState`) est ce que lisent `#stage` et le panneau.
    const { engine, doc, page, pointsOf, tap } = og12();
    const id = doc.apply({ type: "AddShape", page, shape: "line", x0: 100, y0: 100, x1: 250, y1: 50, style: PEN, fill: null }).ids[0] ?? "";
    doc.apply({ type: "SetLinePoints", id, points: [100, 100, 150, 50, 200, 100, 250, 50], start: null, end: null });
    let last = engine.state();
    engine.onState((s) => (last = s));
    const removeShown = (): boolean => last.lineEditing !== null && last.lineEditing !== undefined && (last.linePointsSelected ?? 0) > 0; // condition du bouton `point-remove` (OptionsPanel)
    engine.select([id]);
    expect(engine.editLinePoints()).toBe(true);
    expect(stageTags(last).linePoints).toBe("0");
    expect(removeShown()).toBe(false);
    // Toucher (sans mouvement) d'un point : aucun changement du document ni de la sélection, l'état est republié.
    tap(1, 200, 100);
    expect(stageTags(last)).toMatchObject({ lineEdit: id, linePoints: "1" });
    expect(removeShown()).toBe(true);
    // Suppr retire ce point, une étape ; l'état publié revient à 0.
    const v0 = doc.version();
    expect(engine.key(key("Delete"))).toBe(true);
    expect(doc.version()).toBe(v0 + 1);
    expect(pointsOf(id)).toEqual([[100, 100], [150, 50], [250, 50]]);
    expect(stageTags(last).linePoints).toBe("0");
    expect(removeShown()).toBe(false);
    // Tirer un point : le point tiré reste choisi dans l'état publié.
    engine.sink.begin(2, "select", [{ ...sample, x: 150, y: 50 }]);
    engine.sink.extend(2, [{ ...sample, x: 150, y: 80 }], []);
    engine.sink.close(2, "end");
    expect(doc.version()).toBe(v0 + 2);
    expect(stageTags(last).linePoints).toBe("1");
    expect(removeShown()).toBe(true);
    // Le bouton retire ce point, une étape.
    expect(engine.removeLinePoints()).toBe(true);
    expect(doc.version()).toBe(v0 + 3);
    expect(pointsOf(id)).toEqual([[100, 100], [250, 50]]);
    expect(stageTags(last)).toMatchObject({ lineEdit: id, linePoints: "0" });
    // Toucher d'un bout : choisi et publié.
    tap(3, 100, 100);
    expect(stageTags(last).linePoints).toBe("1");
  });

  it("en édition : le calque montre les poignées de l'éditeur, sans le cadre de l'outil Sélection", () => {
    const { engine, frames, renderer, line } = og12();
    const id = line();
    engine.select([id]);
    engine.view.panBy(0, 0);
    frames.tick();
    const before = renderer.overlays.at(-1)?.points?.length ?? 0;
    engine.editLinePoints();
    engine.view.panBy(0, 0);
    frames.tick();
    const during = renderer.overlays.at(-1)?.points ?? [];
    // Trois points et leurs deux milieux (éditeur) ; jamais les poignées de Sélection en double.
    expect(during.length).toBeGreaterThan(0);
    expect(new Set(during.map((p) => JSON.stringify(p))).size).toBe(during.length);
    expect(before).toBeGreaterThan(0);
  });

  it("toucher hors de l'objet en édition : sortie ; changer d'outil : sortie ; double toucher d'une ligne : entrée", () => {
    const { engine, line, tap } = og12();
    const id = line();
    engine.select([id]);
    engine.editLinePoints();
    tap(1, 500, 500);
    expect(engine.state().lineEditing).toBeNull();
    engine.select([id]);
    engine.editLinePoints();
    engine.setTool("pen");
    expect(engine.state().lineEditing).toBeNull();
    engine.select([id]);
    tap(2, 125, 75, 0); // sur le segment (100, 100)-(150, 50)
    tap(3, 125, 75, 120);
    expect(engine.state()).toMatchObject({ lineEditing: id, tool: "select", selection: [id] });
    engine.exitLineEdit();
    expect(engine.state().lineEditing).toBeNull();
  });

  it("en édition : la ligne supprimée sort de l'édition ; annuler la rend sans rouvrir l'édition", () => {
    const { engine, doc, line } = og12();
    const id = line();
    engine.select([id]);
    engine.editLinePoints();
    engine.deleteElements([id]);
    expect(engine.state().lineEditing).toBeNull();
    engine.undo();
    expect(doc.element(id)).not.toBeNull();
    expect(engine.state().lineEditing).toBeNull();
  });

  it("Alt+Maj+→ sur un rectangle seul : AddLinked, la copie devient la sélection ; sur deux objets, la touche passe", () => {
    const { engine, doc, page, rect } = og12();
    const a = rect(100, 100, 200, 200);
    engine.select([a]);
    expect(engine.key(key("ArrowRight", { altKey: true, shiftKey: true }))).toBe(true);
    const ids = doc.elementIds(page);
    expect(ids).toHaveLength(3);
    const sel = engine.state().selection;
    expect(sel).toHaveLength(1);
    const copy = doc.element(sel[0] ?? "");
    expect(sel[0]).not.toBe(a);
    expect(copy).toMatchObject({ kind: "shape", shape: { shape: "rect" } });
    expect(doc.bounds([sel[0] ?? ""])!.x0).toBeGreaterThan(200);
    const b = rect(100, 400, 200, 500);
    engine.select([a, b]);
    // Fusion OG12 × OG23 : sur deux objets, la touche n'est plus libre, elle va à Aligner à droite (OG23) ; aucun AddLinked.
    expect(engine.key(key("ArrowRight", { altKey: true, shiftKey: true }))).toBe(true);
    expect(engine.addLinked("down")).toBe(false);
    expect(doc.elementIds(page)).toHaveLength(4);
  });

  it("Alt+→ choisit l'objet relié ; sans objet relié, la touche passe", () => {
    const { engine, doc, page, rect } = og12();
    const a = rect(100, 100, 200, 200);
    const b = rect(400, 100, 500, 200);
    const arrow = doc.apply({ type: "AddShape", page, shape: "arrow", x0: 0, y0: 0, x1: 10, y1: 0, style: PEN, fill: null }).ids[0] ?? "";
    doc.apply({ type: "SetLinePoints", id: arrow, points: [0, 0, 10, 0], start: { id: a, fx: 0.5, fy: 0.5 }, end: { id: b, fx: 0.5, fy: 0.5 } });
    engine.select([a]);
    expect(engine.key(key("ArrowRight", { altKey: true }))).toBe(true);
    expect(engine.state().selection).toEqual([b]);
    expect(engine.key(key("ArrowRight", { altKey: true }))).toBe(false);
    expect(engine.state().selection).toEqual([b]);
    expect(engine.key(key("ArrowLeft", { altKey: true }))).toBe(true);
    expect(engine.state().selection).toEqual([a]);
    // Deux objets choisis, ou aucun : la touche passe.
    engine.select([a, b]);
    expect(engine.key(key("ArrowRight", { altKey: true }))).toBe(false);
    expect(engine.state().selection).toEqual([a, b]);
  });

  it("Alt+→ vers un nœud groupé choisit le groupe entier ; depuis un groupe, elle suit le lien de l'un de ses membres (C3)", () => {
    const { engine, doc, page, rect } = og12();
    const link = (from: string, to: string): void => {
      const arrow = doc.apply({ type: "AddShape", page, shape: "arrow", x0: 0, y0: 0, x1: 10, y1: 0, style: PEN, fill: null }).ids[0] ?? "";
      doc.apply({ type: "SetLinePoints", id: arrow, points: [0, 0, 10, 0], start: { id: from, fx: 0.5, fy: 0.5 }, end: { id: to, fx: 0.5, fy: 0.5 } });
    };
    const a = rect(100, 100, 200, 200);
    const b = rect(400, 100, 500, 200);
    const c = rect(400, 300, 500, 400);
    const d = rect(700, 100, 800, 200);
    engine.select([b, c]);
    expect(engine.group()).toBe(true);
    link(a, b);
    link(b, d);
    engine.select([a]);
    expect(engine.key(key("ArrowRight", { altKey: true }))).toBe(true);
    expect([...engine.state().selection].sort()).toEqual([b, c].sort());
    expect(engine.key(key("ArrowRight", { altKey: true }))).toBe(true);
    expect(engine.state().selection).toEqual([d]);
  });
  it("Alt+Maj+→ : la touche reste à l'objet relié (l'assertion de la sélection suit le test précédent)", () => {
    const { engine, doc, page, rect } = og12();
    const a = rect(100, 100, 200, 200);
    engine.select([a]);
    expect(engine.key(key("ArrowRight", { altKey: true, shiftKey: true }))).toBe(true);
    expect(doc.elementIds(page)).toHaveLength(3);
    expect(engine.state().selection).not.toContain(a);
  });
  it("Alt+Maj+flèche (fusion OG12 × OG23) : séance « Modifier les points » et rectangle seul à OG12, sinon Aligner", () => {
    const { engine, doc, page, rect, line } = og12();
    const sent: Command[] = [];
    const apply = doc.apply.bind(doc);
    vi.spyOn(doc, "apply").mockImplementation((c) => { sent.push(c); return apply(c); });
    const altShift = (k: string) => key(k, { altKey: true, shiftKey: true });
    // Pendant une séance d'édition de points : le geste d'OG12 prime, jamais d'Arrange ; la séance reste ouverte.
    const l = line();
    engine.select([l]);
    expect(engine.editLinePoints()).toBe(true);
    engine.key(altShift("ArrowLeft"));
    expect(sent.map((c) => c.type)).not.toContain("Arrange");
    expect(engine.state().lineEditing).toBe(l);
    engine.exitLineEdit();
    // Un seul rectangle : l'objet relié d'OG12, pas d'Arrange.
    const a = rect(100, 100, 200, 200);
    engine.select([a]);
    sent.length = 0;
    expect(engine.key(altShift("ArrowDown"))).toBe(true);
    expect(sent.map((c) => c.type)).toEqual(["AddLinked"]);
    // Hors de ces contextes (deux objets) : Aligner d'OG23.
    const b = rect(300, 400, 350, 450);
    engine.select([a, b]);
    sent.length = 0;
    expect(engine.key(altShift("ArrowLeft"))).toBe(true);
    expect(sent).toEqual([{ type: "Arrange", ids: [a, b], how: "align-left" }]);
    expect(doc.bounds([b])!.x0).toBe(doc.bounds([a])!.x0);
    expect(doc.elementIds(page)).toHaveLength(5);
  });

  it("flèche pendant « Modifier les points » : la sélection ne bouge pas (OG23 × OG12)", () => {
    const { engine, doc, line } = og12();
    const l = line();
    engine.select([l]);
    expect(engine.editLinePoints()).toBe(true);
    const before = doc.bounds([l])!;
    const sent: Command[] = [];
    const apply = doc.apply.bind(doc);
    vi.spyOn(doc, "apply").mockImplementation((c) => { sent.push(c); return apply(c); });
    for (const k of ["ArrowRight", "ArrowDown"]) {
      engine.key(key(k));
      engine.key(key(k, { shiftKey: true }));
    }
    expect(sent).toEqual([]);
    expect(doc.bounds([l])).toEqual(before);
    expect(engine.state().lineEditing).toBe(l);
  });

  it("Ctrl tenu : ctx.ctrl() vrai jusqu'au keyUp et à la perte du focus ; la touche n'est pas prise", () => {
    const { engine, ctx } = og12();
    const ctrl = (): boolean => ctx().ctrl?.() === true;
    expect(ctrl()).toBe(false);
    expect(engine.key(key("Control", { ctrlKey: true }))).toBe(false);
    expect(ctrl()).toBe(true);
    expect(engine.keyUp(key("Control"))).toBe(false);
    expect(ctrl()).toBe(false);
    engine.key(key("Meta", { metaKey: true }));
    expect(ctrl()).toBe(true);
    engine.releaseKeys();
    expect(ctrl()).toBe(false);
  });

  it("contexte des outils : Liaison des flèches lue du style courant, type du pointeur du geste en cours", () => {
    const { engine, ctx } = og12();
    expect(ctx().bindingEnabled?.()).toBe(true);
    engine.setItemStyle({ arrowBinding: false });
    expect(ctx().bindingEnabled?.()).toBe(false);
    engine.sink.begin(1, "pen", [sample], "touch");
    expect(ctx().pointerType?.()).toBe("touch");
    engine.sink.close(1, "end");
    engine.sink.begin(2, "pen", [sample], "pen");
    expect(ctx().pointerType?.()).toBe("pen");
    engine.sink.close(2, "end");
  });

  it("doigt tardif : setTouchModifier(true) vaut Maj pour l'outil (un redimensionnement au doigt garde les proportions)", () => {
    const resized = (held: boolean): Bounds => {
      const { engine, doc, rect } = og12();
      const a = rect(100, 100, 200, 200);
      engine.select([a]);
      engine.setTouchModifier(held);
      const b0 = doc.bounds([a])!;
      engine.sink.begin(1, "select", [{ ...sample, x: b0.x1, y: b0.y1 }], "touch");
      engine.sink.extend(1, [{ ...sample, x: b0.x1 + 100, y: b0.y1 + 20 }], []);
      engine.sink.close(1, "end");
      return doc.bounds([a])!;
    };
    const free = resized(false);
    const kept = resized(true);
    expect(Math.abs(free.x1 - free.x0 - (free.y1 - free.y0))).toBeGreaterThan(20);
    expect(kept.x1 - kept.x0).toBeCloseTo(kept.y1 - kept.y0, 0);
  });

  it("bindHint publié quand le calque surligne une cible (outil Flèche, survol d'un rectangle)", () => {
    const { engine, frames, rect } = og12();
    const a = rect(100, 100, 200, 200);
    engine.setTool("arrow");
    expect(engine.state().bindHint).toBeNull();
    const states: (string | null | undefined)[] = [];
    engine.onState((s) => states.push(s.bindHint));
    engine.hover(196, 150);
    frames.tick();
    expect(engine.state().bindHint).toBe(a);
    expect(states).toContain(a);
    engine.hover(600, 500);
    frames.tick();
    expect(engine.state().bindHint).toBeNull();
  });

  it("survol : la boucle ne démarre que si l'outil a un hover (OG12 C2)", () => {
    const { engine, frames } = og12();
    engine.setTool("select");
    frames.tick();
    const spy = vi.spyOn(frames, "requestFrame");
    engine.hover(10, 10);
    expect(spy).not.toHaveBeenCalled();
    engine.setTool("arrow");
    frames.tick();
    spy.mockClear();
    engine.hover(10, 10);
    expect(spy).toHaveBeenCalled();
  });
});

describe("moteur — OG90 : édition d'un texte depuis l'outil Sélection", () => {
  function og90() {
    const doc = realCore.blank();
    const frames = new Frames();
    const renderer = new FakeRenderer();
    const opened: TextEditSession[] = [];
    const host: TextEditorHost & { text: string } = {
      text: "",
      open(s: TextEditSession) {
        opened.push(s);
        host.text = s.initial;
      },
      close() {},
      value: () => host.text,
      spans: () => plainSpans(host.text),
      format: () => undefined,
      formatState: () => null,
    };
    const holder: { text?: TextTool } = {};
    const tools: ToolFactories = {
      pen: (ctx) => fakeTool("pen", [], ctx),
      eraser: (ctx) => fakeTool("eraser", [], ctx),
      select: (ctx) => createSelectTool(ctx),
      shape: (ctx, kind, style) => createShapeTool(ctx, kind, style),
      text: (ctx, style) => {
        holder.text = createTextTool(ctx, host, style, (s) => s.length * 10);
        return holder.text;
      },
    };
    const engine = createEngine({ doc, renderer, frames, tools });
    const page = engine.state().page;
    const text = (): string =>
      doc.apply({ type: "SetText", page, id: null, x: 100, y: 200, content: "Bonjour", color: "#000000", size: 48, boxWidth: 600, boxHeight: 60 }).ids[0] ?? "";
    const tap = (pointerId: number, wx: number, wy: number, t: number): void => {
      const [x, y] = worldToScreen(engine.camera(), wx, wy);
      engine.sink.begin(pointerId, "select", [{ ...sample, x, y, t }]);
      engine.sink.close(pointerId, "end");
    };
    const textTool = (): TextTool => {
      if (holder.text === undefined) throw new Error("outil Texte absent");
      return holder.text;
    };
    return { doc, engine, page, host, opened, text, tap, textTool };
  }

  it("Entrée sur un seul texte sélectionné : son édition ; validée : retour à Sélection, le texte sélectionné", () => {
    const { engine, doc, host, opened, text, textTool } = og90();
    const id = text();
    engine.setTool("select");
    engine.select([id]);
    expect(engine.key(key("Enter"))).toBe(true);
    expect(engine.state().tool).toBe("text");
    expect(textTool().editing()?.id).toBe(id);
    expect(opened).toHaveLength(1);
    host.text = "Salut";
    textTool().requestCommit();
    expect(doc.element(id)).toMatchObject({ kind: "text", text: { content: "Salut" } });
    expect(engine.state()).toMatchObject({ tool: "select", selection: [id] });
  });

  it("Entrée : rien sur une forme, sur deux objets ou sans sélection (la touche passe)", () => {
    const { engine, doc, page, text, opened } = og90();
    const id = text();
    const rect = doc.apply({ type: "AddShape", page, shape: "rect", x0: 0, y0: 0, x1: 10, y1: 10, style: PEN, fill: null }).ids[0] ?? "";
    engine.setTool("select");
    for (const sel of [[], [rect], [id, rect]]) {
      engine.select(sel);
      expect(engine.key(key("Enter")), sel.join()).toBe(false);
    }
    expect(opened).toEqual([]);
    expect(engine.state().tool).toBe("select");
  });

  it("double-clic sur un texte avec l'outil Sélection : son édition, comme l'outil Texte", () => {
    const { engine, text, tap, textTool } = og90();
    const id = text();
    engine.setTool("select");
    tap(1, 150, 220, 0);
    tap(2, 152, 221, 150);
    expect(engine.state().tool).toBe("text");
    expect(textTool().editing()?.id).toBe(id);
    textTool().requestCommit();
    expect(engine.state()).toMatchObject({ tool: "select", selection: [id] });
  });

  it("page changée pendant la saisie : validée, outil Sélection, aucune sélection venue de l'autre page (relecture)", () => {
    const { engine, doc, text, textTool } = og90();
    const id = text();
    const p1 = engine.state().page;
    engine.run({ type: "AddPage", after: p1 });
    const p2 = doc.pageIds().find((p) => p !== p1) ?? "";
    engine.setTool("select");
    engine.select([id]);
    engine.key(key("Enter"));
    expect(engine.showPage(p2)).toBe(true);
    expect(textTool().editing()).toBeNull();
    expect(engine.state()).toMatchObject({ page: p2, tool: "select", selection: [] });
    expect(engine.key(key("Delete"))).toBe(false);
    expect(doc.element(id)).not.toBeNull();
  });

  it("Entrée déjà prise par un contrôle (defaultPrevented, role=button) : rien n'est ouvert (relecture)", () => {
    const { engine, text, opened } = og90();
    const id = text();
    engine.setTool("select");
    engine.select([id]);
    expect(engine.key(key("Enter", { defaultPrevented: true }))).toBe(false);
    expect(engine.key({ ...key("Enter"), target: { tagName: "DIV", getAttribute: (n: string) => (n === "role" ? "button" : null) } })).toBe(false);
    expect(opened).toEqual([]);
    expect(engine.state().tool).toBe("select");
  });

  it("texte d'un groupe : double-clic, puis validation : le groupe entier reste sélectionné (relecture)", () => {
    const { engine, doc, page, text, tap, textTool } = og90();
    const id = text();
    const rect = doc.apply({ type: "AddShape", page, shape: "rect", x0: 0, y0: 0, x1: 10, y1: 10, style: PEN, fill: null }).ids[0] ?? "";
    doc.apply({ type: "Group", ids: [id, rect] });
    engine.setTool("select");
    tap(1, 150, 220, 0);
    expect([...engine.state().selection].sort()).toEqual([id, rect].sort());
    tap(2, 152, 221, 150);
    expect(textTool().editing()?.id).toBe(id);
    textTool().requestCommit();
    expect(engine.state().tool).toBe("select");
    expect([...engine.state().selection].sort()).toEqual([id, rect].sort());
  });

  it("outil changé pendant l'édition : la saisie validée, l'outil choisi reste", () => {
    const { engine, text, textTool } = og90();
    const id = text();
    engine.setTool("select");
    engine.select([id]);
    engine.key(key("Enter"));
    engine.setTool("pen");
    expect(textTool().editing()).toBeNull();
    expect(engine.state().tool).toBe("pen");
  });
});

describe("OH12 : ce qui s'efface seul", () => {
  const sample = (x: number, y: number) => ({ x, y, pressure: 0.5, tiltX: 0, tiltY: 0, t: 0 });
  function laserEngine() {
    const frames = new Frames();
    const renderer = new FakeRenderer();
    const doc = realCore.blank();
    const engine = createEngine({ doc, renderer, frames, tools: { pen: (ctx) => fakeTool("pen", [], ctx), eraser: (ctx) => createEraserTool(ctx), laser: (ctx) => createLaserTool(ctx) } });
    engine.resize(1280, 720, 1);
    frames.tick();
    return { frames, renderer, doc, engine };
  }
  it("la boucle s'arrête après le fondu", () => {
    const { frames, renderer, doc, engine } = laserEngine();
    const version = doc.version();
    engine.setTool("laser");
    engine.sink.begin(1, "laser", [sample(100, 100)]);
    engine.sink.extend(1, [sample(200, 100)], []);
    engine.sink.close(1, "end");
    frames.tick();
    expect(renderer.lives.at(-1)!.strokes.length).toBeGreaterThan(0);
    for (let i = 0; i < 80 && frames.pending() > 0; i++) frames.tick();
    expect(frames.pending()).toBe(0);
    expect(renderer.lives.at(-1)!.strokes).toHaveLength(0);
    expect(doc.version()).toBe(version);
    expect(engine.state().canUndo).toBe(false);
  });
  it("changer de page efface aussitôt le laser", () => {
    const { frames, renderer, engine } = laserEngine();
    void engine.addPage();
    void engine.prevPage();
    frames.tick();
    engine.setTool("laser");
    engine.sink.begin(1, "laser", [sample(100, 100)]);
    frames.tick();
    void engine.nextPage();
    frames.tick();
    expect(renderer.lives.at(-1)!.strokes).toHaveLength(0);
  });
  it("laser tenu immobile puis déplacé : la boucle s'arrête, puis repart au point suivant", () => {
    const { frames, renderer, engine } = laserEngine();
    engine.setTool("laser");
    engine.sink.begin(1, "laser", [sample(100, 100)]);
    for (let i = 0; i < 80 && frames.pending() > 0; i++) frames.tick();
    expect(frames.pending()).toBe(0);
    expect(renderer.lives.at(-1)!.strokes).toHaveLength(0);
    engine.sink.extend(1, [sample(200, 100)], []);
    expect(frames.pending()).toBeGreaterThan(0);
    frames.tick();
    expect(renderer.lives.at(-1)!.strokes.length).toBeGreaterThan(0);
  });

  function penEngine(inkFade: InkFade, ephemeralInk?: boolean) {
    const frames = new Frames();
    const renderer = new FakeRenderer();
    const doc = realCore.blank();
    const engine = createEngine({
      doc,
      renderer,
      frames,
      itemStyle: { ...DEFAULT_ITEM_STYLE, inkFade },
      ...(ephemeralInk === undefined ? {} : { ephemeralInk }),
      tools: { pen: createPenTool, eraser: (ctx) => createEraserTool(ctx) },
    });
    engine.resize(1280, 720, 1);
    frames.tick();
    const draw = (id = 1): void => {
      engine.sink.begin(id, "pen", [sample(100, 100)]);
      engine.sink.extend(id, [sample(120, 100), sample(140, 110), sample(160, 120), sample(180, 120)], []);
      engine.sink.close(id, "end");
    };
    return { frames, renderer, doc, engine, draw };
  }
  it("stylo éphémère de la session : ni version ni annulation, l'encre s'efface puis la boucle s'arrête", () => {
    vi.useFakeTimers();
    try {
    const { frames, renderer, doc, engine, draw } = penEngine("3", true);
    const version = doc.version();
    draw();
    frames.tick();
    expect(renderer.lives.at(-1)!.strokes).toHaveLength(1);
    expect(doc.version()).toBe(version);
    expect(engine.state().canUndo).toBe(false);
    for (let i = 0; i < 300 && frames.pending() > 0; i++) frames.tick();
    // T9 (I1) : la boucle s'arrête pendant l'attente ; le réveil du moteur la relance au début du fondu.
    frames.t += 3000;
    vi.advanceTimersByTime(3000);
    for (let i = 0; i < 300 && frames.pending() > 0; i++) frames.tick();
    expect(frames.pending()).toBe(0);
    expect(renderer.lives.at(-1)!.strokes).toHaveLength(0);
    expect(doc.version()).toBe(version);
    expect(engine.state().canUndo).toBe(false);
    } finally {
      vi.useRealTimers();
    }
  });
  it("OT57 (OT35) : l'encre éphémère ne pâlit pas pendant un trait de surligneur : l'opacité va au trait, pas à la couche", () => {
    const { frames, renderer, engine, draw } = penEngine("3", true);
    draw();
    frames.tick();
    const ink = renderer.lives.at(-1)!.strokes[0]!.color;
    engine.sink.begin(2, "highlighter", [sample(100, 300)]);
    engine.sink.extend(2, [sample(200, 300), sample(300, 300)], []);
    frames.tick();
    const live = renderer.lives.at(-1)!;
    expect(live.opacity).toBeUndefined();
    expect(live.strokes.map((x) => x.color)).toContain(ink);
    expect(live.strokes.find((x) => x.color !== ink)?.color).toMatch(/^rgba\(250, 204, 21, 0\.\d+\)$/);
    engine.dispose();
  });
  it("T9 (I1) : aucune image pendant l'attente de 3 s ; le réveil relance le fondu, puis la boucle s'arrête", () => {
    vi.useFakeTimers();
    try {
      const { frames, renderer, draw } = penEngine("3", true);
      draw();
      for (let i = 0; i < 5 && frames.pending() > 0; i++) frames.tick();
      expect(frames.pending()).toBe(0);
      expect(renderer.lives.at(-1)!.strokes).toHaveLength(1);
      vi.advanceTimersByTime(2000);
      expect(frames.pending()).toBe(0);
      frames.t = 3000;
      vi.advanceTimersByTime(1000);
      expect(frames.pending()).toBeGreaterThan(0);
      for (let i = 0; i < 300 && frames.pending() > 0; i++) frames.tick();
      expect(frames.pending()).toBe(0);
      expect(renderer.lives.at(-1)!.strokes).toHaveLength(0);
      expect(vi.getTimerCount()).toBe(0);
    } finally {
      vi.useRealTimers();
    }
  });
  it("T9 (M1) : clearFading efface aussitôt l'encre en attente et annule le réveil", () => {
    vi.useFakeTimers();
    try {
      const { frames, renderer, engine, draw } = penEngine("10", true);
      draw();
      for (let i = 0; i < 5 && frames.pending() > 0; i++) frames.tick();
      expect(vi.getTimerCount()).toBe(1);
      engine.clearFading();
      expect(vi.getTimerCount()).toBe(0);
      for (let i = 0; i < 5 && frames.pending() > 0; i++) frames.tick();
      expect(renderer.lives.at(-1)!.strokes).toHaveLength(0);
    } finally {
      vi.useRealTimers();
    }
  });
  it("sans ephemeralInk (annotation du bureau) : le même style écrit le trait", () => {
    const { doc, engine, draw } = penEngine("3");
    const version = doc.version();
    draw();
    expect(doc.version()).not.toBe(version);
    expect(engine.state().canUndo).toBe(true);
  });
  it("« au trait suivant » : l'encre reste sans tenir la boucle, puis s'efface au geste suivant", () => {
    const { frames, renderer, engine, draw } = penEngine("next", true);
    draw();
    for (let i = 0; i < 20 && frames.pending() > 0; i++) frames.tick();
    expect(frames.pending()).toBe(0);
    expect(renderer.lives.at(-1)!.strokes).toHaveLength(1);
    engine.setTool("eraser");
    engine.sink.begin(2, "eraser", [sample(900, 600)]);
    engine.sink.close(2, "end");
    for (let i = 0; i < 80 && frames.pending() > 0; i++) frames.tick();
    expect(frames.pending()).toBe(0);
    expect(renderer.lives.at(-1)!.strokes).toHaveLength(0);
  });
});

describe("OG71 : moteur et Tracé sur grille", () => {
  function traceSetup() {
    const doc = realCore.blank();
    const page = doc.pageIds()[0]!;
    const log: string[] = [];
    const flags = { drafting: false, cursor: false };
    let traceCtx: ToolContext | null = null;
    const tools: ToolFactories = {
      pen: (ctx) => fakeTool("pen", log, ctx),
      eraser: (ctx) => fakeTool("eraser", log, ctx),
      trace: (ctx) => {
        traceCtx = ctx;
        return {
          begin() {},
          extend() {},
          frame() {},
          close() {},
          live: () => NO_LIVE,
          active: () => false,
          leave: (r) => {
            log.push(`trace.leave ${r}`);
          },
          key: (e) => {
            log.push(`trace.key ${e.key}`);
            return e.key === " " && flags.cursor;
          },
          drafting: () => flags.drafting,
          removeLast: () => {
            log.push("trace.removeLast");
            return true;
          },
          finish: () => {
            log.push("trace.finish");
          },
          showCursor: () => {
            log.push("trace.showCursor");
          },
        };
      },
    };
    const engine = createEngine({ doc, renderer: new FakeRenderer(), frames: new Frames(), tools });
    const stroke = (): void => {
      engine.run({ type: "CommitStroke", page, points: new Float32Array([10, 10, 0.5, 20, 20, 0.5]), style: PEN });
    };
    return { doc, page, engine, log, flags, stroke, ctx: (): ToolContext => traceCtx! };
  }

  it("touche 9 : outil trace, curseur-nœud montré (D18, D30)", () => {
    const { engine, log } = traceSetup();
    expect(engine.key(key("9"))).toBe(true);
    expect(engine.state().tool).toBe("trace");
    expect(log).toContain("trace.showCursor");
  });

  it("espace et curseur-nœud (D31) : pris par le Tracé avant l'espace de déplacement ; sans curseur, la vue se déplace comme avant ; hors Tracé, jamais offert", () => {
    const { engine, flags, log } = traceSetup();
    engine.setTool("trace");
    expect(engine.key(key(" "))).toBe(true);
    expect(engine.panHeld()).toBe(true);
    engine.keyUp(key(" "));
    flags.cursor = true;
    expect(engine.key(key(" "))).toBe(true);
    expect(engine.panHeld()).toBe(false);
    engine.setTool("pen");
    log.length = 0;
    engine.key(key(" "));
    expect(log.filter((l) => l.startsWith("trace.key"))).toEqual([]);
  });

  it("Annuler pendant le tracé (D17, revue 4) : Ctrl+Z et le bouton retirent un point, le document ne bouge pas ; Rétablir pris sans effet, sa pile intacte", () => {
    const { doc, page, engine, flags, log, stroke } = traceSetup();
    stroke();
    stroke();
    engine.undo();
    expect(doc.elementIds(page)).toHaveLength(1);
    expect(engine.state().canRedo).toBe(true);
    engine.setTool("trace");
    flags.drafting = true;
    engine.undo();
    expect(engine.key(key("z", { ctrlKey: true }))).toBe(true);
    expect(log.filter((l) => l === "trace.removeLast")).toHaveLength(2);
    expect(doc.elementIds(page)).toHaveLength(1);
    engine.redo();
    expect(engine.key(key("y", { ctrlKey: true }))).toBe(true);
    expect(doc.elementIds(page)).toHaveLength(1);
    expect(engine.state().canRedo).toBe(true);
    flags.drafting = false;
    engine.redo();
    expect(doc.elementIds(page)).toHaveLength(2);
  });

  it("bouton Annuler actif pendant un tracé ouvert, même sur un document vide (D17)", () => {
    const { engine, flags } = traceSetup();
    engine.setTool("trace");
    expect(engine.state().canUndo).toBe(false);
    flags.drafting = true;
    expect(engine.state().canUndo).toBe(true);
  });

  it("ctx.insert (D5) : l'extrait entre en une étape, l'outil Tracé reste actif, aucune sélection", () => {
    const { doc, page, engine, ctx } = traceSetup();
    engine.setTool("trace");
    const frag = doc.extract(page, []);
    try {
      frag.apply({ type: "AddShape", page: frag.pageIds()[0]!, shape: "rect", x0: 0, y0: 0, x1: 40, y1: 40, style: PEN, fill: null });
      expect(ctx().insert?.(frag)?.ids).toHaveLength(1);
    } finally {
      frag.free();
    }
    expect(engine.state().tool).toBe("trace");
    expect(engine.state().selection).toEqual([]);
    expect(doc.elementIds(page)).toHaveLength(1);
    engine.undo();
    expect(doc.elementIds(page)).toHaveLength(0);
  });

  it("changer d'outil quitte le Tracé (D16 : leave « tool »)", () => {
    const { engine, log } = traceSetup();
    engine.setTool("trace");
    engine.setTool("pen");
    expect(log).toContain("trace.leave tool");
  });
});

describe("moteur — OH45 (DA-2) : étapes hors document", () => {
  const side = (log: string[], name: string, page: string) => ({ page, undo: () => void log.push(`${name}.undo`), redo: () => void log.push(`${name}.redo`) });
  const stroke = (engine: ReturnType<typeof setup>["engine"]): void => {
    engine.sink.begin(1, "pen", [sample]);
    engine.sink.close(1, "end");
  };
  it("OH45 (DA-2) : pose, trait, déplacement : Ctrl+Z trois fois dans l'ordre réel, Ctrl+Y trois fois", () => {
    const { engine } = setup();
    const log: string[] = [];
    const page = engine.state().page;
    engine.pushSideStep(side(log, "pose", page));
    stroke(engine);
    engine.pushSideStep(side(log, "move", page));
    expect(engine.state()).toMatchObject({ elementCount: 1, canUndo: true, canRedo: false });
    engine.undo();
    expect(log).toEqual(["move.undo"]);
    expect(engine.state().elementCount).toBe(1);
    engine.undo();
    expect(engine.state().elementCount).toBe(0);
    expect(log).toEqual(["move.undo"]);
    engine.undo();
    expect(log).toEqual(["move.undo", "pose.undo"]);
    expect(engine.state().canUndo).toBe(false);
    engine.redo();
    expect(log.at(-1)).toBe("pose.redo");
    engine.redo();
    expect(engine.state().elementCount).toBe(1);
    engine.redo();
    expect(log.at(-1)).toBe("move.redo");
    expect(engine.state().canRedo).toBe(false);
  });
  it("OH45 (DA-2) : une étape d'instrument masque Rétablir du cœur jusqu'à la prochaine écriture", () => {
    const { engine } = setup();
    const log: string[] = [];
    const page = engine.state().page;
    stroke(engine);
    engine.undo();
    expect(engine.state()).toMatchObject({ elementCount: 0, canRedo: true });
    engine.pushSideStep(side(log, "move", page));
    expect(engine.state().canRedo).toBe(false);
    engine.redo();
    expect(engine.state().elementCount).toBe(0);
    expect(log).toEqual([]);
    engine.undo();
    expect(log).toEqual(["move.undo"]);
    expect(engine.state().canRedo).toBe(true);
    engine.redo();
    expect(log).toEqual(["move.undo", "move.redo"]);
    expect(engine.state().canRedo).toBe(false);
    engine.redo();
    expect(engine.state().elementCount).toBe(0);
    stroke(engine);
    expect(engine.state().elementCount).toBe(1);
  });
  it("OH45 (DA-2) : trait gardé, trait annulé, règle déplacée deux fois : Ctrl+Y ne refait jamais le trait annulé", () => {
    const { engine, doc } = setup();
    const log: string[] = [];
    const page = engine.state().page;
    stroke(engine);
    stroke(engine);
    engine.undo();
    expect(engine.state()).toMatchObject({ elementCount: 1, canRedo: true });
    engine.pushSideStep(side(log, "move1", page));
    engine.pushSideStep(side(log, "move2", page));
    for (let i = 0; i < 3; i++) engine.redo();
    expect(engine.state().elementCount).toBe(1);
    expect(log).toEqual([]);
    engine.undo();
    engine.undo();
    expect(log).toEqual(["move2.undo", "move1.undo"]);
    for (let i = 0; i < 4; i++) engine.redo();
    expect(log).toEqual(["move2.undo", "move1.undo", "move1.redo", "move2.redo"]);
    expect(doc.elementIds(page)).toHaveLength(1);
    expect(engine.state().canRedo).toBe(false);
  });
  it("OH45 (DA-2, #9) : Annuler une étape d'une autre page montre d'abord cette page", () => {
    const { engine, doc } = setup();
    const log: string[] = [];
    const first = engine.state().page;
    engine.addPage();
    const second = doc.pageIds()[1]!;
    while (engine.state().pageIndex > 0) engine.prevPage();
    engine.pushSideStep(side(log, "pose", first));
    engine.nextPage();
    expect(engine.state().page).toBe(second);
    engine.undo();
    expect(log).toEqual(["pose.undo"]);
    expect(engine.state().page).toBe(first);
  });
  it("OH45 (DA-2) : une écriture hors commit jette les étapes d'instrument", () => {
    const { engine, doc } = setup();
    const log: string[] = [];
    engine.pushSideStep(side(log, "pose", engine.state().page));
    doc.apply({ type: "CommitStroke", page: engine.state().page, points: new Float32Array([0, 0, 0.5, 9, 9, 0.5]), style: PEN });
    expect(() => engine.undo()).not.toThrow();
    expect(() => engine.redo()).not.toThrow();
    expect(log).toEqual([]);
  });
  it("OH45 (DA-2) : sur un document vide, une seule étape d'instrument rend Annuler actif et émet l'état", () => {
    const { engine } = setup();
    const seen: boolean[] = [];
    engine.onState((s) => void seen.push(s.canUndo));
    expect(engine.state().canUndo).toBe(false);
    engine.pushSideStep(side([], "pose", engine.state().page));
    expect(engine.state().canUndo).toBe(true);
    expect(seen.at(-1)).toBe(true);
  });
  // Défaut de l'essai S1 : `moveLot` ne recalait que le lot juste sous le trait défait ; les étapes d'instrument plus bas
  // (largeur 0, même version du document) restaient à l'ancienne version et la continuité jetait les deux piles.
  it("OH45 (DA-2, S1) : quatre étapes d'instrument sous un trait : Ctrl+Z cinq fois les défait toutes, Ctrl+Y cinq fois les refait", () => {
    const { engine } = setup();
    const log: string[] = [];
    const page = engine.state().page;
    for (const name of ["pose", "move", "turn", "grow"]) engine.pushSideStep(side(log, name, page));
    stroke(engine);
    engine.undo();
    expect(engine.state().elementCount).toBe(0);
    for (let i = 0; i < 4; i++) engine.undo();
    expect(log).toEqual(["grow.undo", "turn.undo", "move.undo", "pose.undo"]);
    expect(engine.state().canUndo).toBe(false);
    for (let i = 0; i < 4; i++) engine.redo();
    expect(log.slice(4)).toEqual(["pose.redo", "move.redo", "turn.redo", "grow.redo"]);
    expect(engine.state().elementCount).toBe(0);
    engine.redo();
    expect(engine.state()).toMatchObject({ elementCount: 1, canRedo: false });
  });
  it("OH45 (DA-2) : deux étapes d'instrument entre deux traits : défaites puis refaites dans l'ordre, les deux traits compris", () => {
    const { engine } = setup();
    const log: string[] = [];
    const page = engine.state().page;
    stroke(engine);
    engine.pushSideStep(side(log, "a", page));
    engine.pushSideStep(side(log, "b", page));
    stroke(engine);
    for (let i = 0; i < 3; i++) engine.undo();
    expect(engine.state().elementCount).toBe(1);
    expect(log).toEqual(["b.undo", "a.undo"]);
    engine.undo();
    expect(engine.state()).toMatchObject({ elementCount: 0, canUndo: false });
    engine.redo();
    expect(engine.state().elementCount).toBe(1);
    engine.redo();
    engine.redo();
    expect(log.slice(2)).toEqual(["a.redo", "b.redo"]);
    engine.redo();
    expect(engine.state()).toMatchObject({ elementCount: 2, canRedo: false });
  });
  it("OH45 (DA-2, S1) : magasin réel sur le moteur réel : pose, déplacement, rotation au doigt, allongement, trait ; cinq Ctrl+Z puis cinq Ctrl+Y", () => {
    const { engine } = setup();
    const page = engine.state().page;
    const store = createInstrumentStore({ engine, prefs: DEFAULT_PREFS, savePrefs: () => undefined });
    const posed = store.pose("ruler", page, [640, 400], scaleOf(null, null));
    store.apply(posed.id, { ...posed, x: 300, y: 560 });
    const moved = store.get(posed.id)!;
    // Rotation au doigt, chemin de la couche : `update` pendant le geste, `settle` depuis l'état du toucher à la levée.
    store.update(posed.id, { ...moved, angle: 15 });
    store.update(posed.id, { ...moved, angle: 30 });
    store.settle(posed.id, moved);
    const turned = store.get(posed.id)!;
    store.apply(posed.id, { ...turned, size: (turned.size * 4) / 3 });
    const grown = store.get(posed.id)!;
    stroke(engine);
    engine.undo();
    expect(engine.state().elementCount).toBe(0);
    expect(store.get(posed.id)).toEqual(grown);
    engine.undo();
    expect(store.get(posed.id)).toEqual(turned);
    engine.undo();
    expect(store.get(posed.id)).toEqual(moved);
    engine.undo();
    expect(store.get(posed.id)).toEqual(posed);
    engine.undo();
    expect(store.all()).toHaveLength(0);
    expect(engine.state().canUndo).toBe(false);
    engine.redo();
    engine.redo();
    expect(store.get(posed.id)).toEqual(moved);
    engine.redo();
    expect(store.get(posed.id)).toEqual(turned);
    engine.redo();
    expect(store.get(posed.id)).toEqual(grown);
    engine.redo();
    expect(engine.state()).toMatchObject({ elementCount: 1, canRedo: false });
  });
});

describe("moteur — OH13 (DA-2, #17) : rideau hors annulation, garde d'écriture", () => {
  const TOP = { top: 400, bottom: null, left: null, right: null };
  type Setup = ReturnType<typeof setup>;
  const stroke = (engine: Setup["engine"], id = 1): void => {
    engine.sink.begin(id, "pen", [sample]);
    engine.sink.extend(id, [sample], []);
    engine.sink.close(id, "end");
  };
  const curtainOf = (engine: Setup["engine"], doc: Setup["doc"]) => doc.page(engine.state().page)?.curtain ?? null;
  const strokeCmd = (page: string, x: number): Command => ({
    type: "CommitStroke",
    page,
    points: new Float32Array([x, 10, 0.5, x + 10, 20, 0.5]),
    style: PEN,
  });
  it("OH13 trait, rideau, Ctrl+Z : le trait part, le rideau reste ; Ctrl+Y rend le trait", () => {
    const { engine, doc } = setup();
    stroke(engine);
    expect(engine.writeCover({ type: "SetCurtain", page: engine.state().page, curtain: TOP })).toBe(true);
    engine.undo();
    expect(engine.state().elementCount).toBe(0);
    expect(curtainOf(engine, doc)).toEqual(TOP);
    expect(engine.state().canUndo).toBe(false);
    engine.redo();
    expect(engine.state().elementCount).toBe(1);
    expect(curtainOf(engine, doc)).toEqual(TOP);
  });
  it("OH13 deux traits, rideau entre eux : deux Ctrl+Z défont les deux traits, pas un de plus", () => {
    const { engine } = setup();
    stroke(engine);
    engine.writeCover({ type: "SetCurtain", page: engine.state().page, curtain: TOP });
    stroke(engine, 2);
    engine.undo();
    engine.undo();
    expect(engine.state()).toMatchObject({ elementCount: 0, canUndo: false });
  });
  // Discrimine : sous `run`, le rideau pousse un lot de largeur 1 au-dessus du lot de 3 ; sans ré-ancrage,
  // `lotWidthFor` jette les piles. Dans les deux cas, Ctrl+Z ne défait qu'un trait sur trois.
  it("OH13 lot de trois traits, rideau, Ctrl+Z : les trois partent d'un geste ; Ctrl+Y les rend d'un geste", () => {
    const { engine } = setup();
    const page = engine.state().page;
    engine.runAll([0, 100, 200].map((x) => strokeCmd(page, x)));
    expect(engine.state().elementCount).toBe(3);
    expect(engine.writeCover({ type: "SetCurtain", page, curtain: TOP })).toBe(true);
    engine.undo();
    expect(engine.state().elementCount).toBe(0);
    engine.redo();
    expect(engine.state().elementCount).toBe(3);
  });
  // Discrimine : la pile à refaire aussi est ré-ancrée (sous `run`, `trackSteps` la vide ; ré-ancrer la seule pile
  // d'annulation la laisse à la version d'avant).
  it("OH13 lot de trois traits, Ctrl+Z, rideau, Ctrl+Y : les trois reviennent d'un geste", () => {
    const { engine } = setup();
    const page = engine.state().page;
    engine.runAll([0, 100, 200].map((x) => strokeCmd(page, x)));
    engine.undo();
    expect(engine.state().elementCount).toBe(0);
    expect(engine.writeCover({ type: "SetSpotlight", page, spotlight: null })).toBe(true);
    expect(engine.writeCover({ type: "SetCurtain", page, curtain: TOP })).toBe(true);
    engine.redo();
    expect(engine.state().elementCount).toBe(3);
  });
  // Discrimine : sous `run`, le lot du rideau couvre l'étape d'instrument ; sans ré-ancrage, `sideOnTop` ne la voit plus.
  it("OH13 étape d'instrument, rideau, Ctrl+Z : l'étape d'instrument est défaite", () => {
    const { engine } = setup();
    const log: string[] = [];
    const page = engine.state().page;
    engine.pushSideStep({ page, undo: () => void log.push("move.undo"), redo: () => void log.push("move.redo") });
    engine.writeCover({ type: "SetCurtain", page, curtain: TOP });
    expect(engine.state().canUndo).toBe(true);
    engine.undo();
    expect(log).toEqual(["move.undo"]);
    engine.redo();
    expect(log).toEqual(["move.undo", "move.redo"]);
  });
  it("OH13 écrire le rideau monte la version (onglet modifié), canUndo inchangé (#7)", () => {
    const { engine } = setup();
    const v = engine.state().version;
    engine.writeCover({ type: "SetCurtain", page: engine.state().page, curtain: TOP });
    expect(engine.state().version).toBeGreaterThan(v);
    expect(engine.state().canUndo).toBe(false);
  });
  it("OH13 refus du cœur : faux, message dans l'état, rien d'écrit", () => {
    const { engine, doc } = setup();
    const v = engine.state().version;
    expect(engine.writeCover({ type: "SetCurtain", page: engine.state().page, curtain: { ...TOP, top: Number.NaN } })).toBe(false);
    expect(engine.state().error).toBe(BAD_COVER_MESSAGE);
    expect(engine.state().version).toBe(v);
    expect(curtainOf(engine, doc)).toBeNull();
  });
  it("OH13 garde : stylo refusé sur la zone couverte (appui, prolongement, relâché), laser passe sans la consulter (#17, #18)", () => {
    const { engine, log } = setup();
    const guard = vi.fn((_x: number, _y: number) => true);
    engine.setCoverGuard(guard);
    stroke(engine);
    expect(guard).toHaveBeenCalledWith(sample.x, sample.y);
    expect(engine.state().elementCount).toBe(0);
    expect(log.filter((l) => l.startsWith("pen."))).toEqual([]);
    guard.mockClear();
    engine.sink.begin(2, "laser", [sample]);
    engine.sink.extend(2, [sample], []);
    engine.sink.close(2, "end");
    expect(guard).not.toHaveBeenCalled();
    engine.setCoverGuard(null);
    stroke(engine, 3);
    expect(engine.state().elementCount).toBe(1);
  });
  it("OH13 garde : zone découverte (garde fausse), le trait s'écrit", () => {
    const { engine } = setup();
    engine.setCoverGuard(() => false);
    stroke(engine);
    expect(engine.state().elementCount).toBe(1);
  });
  // Verrou : la garde ne capte aucun appui ; la molette agit sur la zone couverte (#17).
  it("OH13 garde : la molette défile et zoome sur la zone couverte", () => {
    const { engine } = setup();
    engine.setCoverGuard(() => true);
    engine.wheel({ x: 0, y: 0, deltaX: 10, deltaY: 100, ctrlKey: false });
    expect(engine.camera()).toEqual({ zoom: 1, tx: -10, ty: -100 });
  });
});

describe("moteur — OH45 (DA-3, DA-4) : trait guidé et tracé dédié", () => {
  const at = (x: number, y: number): InputSample => ({ x, y, pressure: 0.5, tiltX: 0, tiltY: 0, t: 0 });
  type Stroke = Extract<Command, { type: "CommitStroke" }>;
  function realPen(inkFade: InkFade = "off", ephemeralInk?: boolean) {
    const frames = new Frames();
    const renderer = new FakeRenderer();
    const doc = realCore.blank();
    const engine = createEngine({
      doc,
      renderer,
      frames,
      itemStyle: { ...DEFAULT_ITEM_STYLE, inkFade },
      ...(ephemeralInk === undefined ? {} : { ephemeralInk }),
      tools: { pen: createPenTool, eraser: (ctx) => createEraserTool(ctx) },
    });
    engine.resize(1280, 720, 1);
    frames.tick();
    const apply = vi.spyOn(doc, "apply");
    const strokes = (): Stroke[] => apply.mock.calls.map(([c]) => c).filter((c): c is Stroke => c.type === "CommitStroke");
    const wavy = (id = 1, tool: "pen" | "eraser" = "pen"): void => {
      engine.sink.begin(id, tool, [at(100, 110)], "touch");
      engine.sink.extend(id, [at(140, 96), at(180, 112), at(220, 94), at(260, 108)], [at(280, 90)]);
      engine.sink.close(id, "end");
    };
    return { doc, engine, strokes, wavy };
  }
  it("OH45 (DA-3) : sans source, ou source qui rend null : mêmes points, à l'octet", () => {
    const a = realPen();
    a.wavy();
    const b = realPen();
    b.engine.setStrokeGuide(() => null);
    b.wavy();
    expect(a.strokes()).toHaveLength(1);
    expect([...b.strokes()[0]!.points]).toEqual([...a.strokes()[0]!.points]);
  });
  it("OH45 (DA-3) : source posée : chaque point projeté, guide demandé une fois, done une fois", () => {
    const { engine, strokes } = realPen();
    const done = vi.fn();
    const seen: string[] = [];
    engine.setStrokeGuide((id, s, type) => {
      seen.push(`${id}:${type}:${s.x},${s.y}`);
      return { project: (p) => ({ ...p, y: 100 }), done };
    });
    engine.sink.begin(1, "pen", [at(100, 110)], "touch");
    expect(engine.guided(1)).toBe(true);
    engine.sink.extend(1, [at(140, 96), at(180, 112)], [at(200, 90)]);
    engine.sink.close(1, "end");
    expect(engine.guided(1)).toBe(false);
    expect(done).toHaveBeenCalledTimes(1);
    expect(seen).toEqual(["1:touch:100,110"]);
    const pts = strokes()[0]!.points;
    const y = screenToWorld(engine.camera(), 0, 100)[1];
    for (let k = 1; k < pts.length; k += 3) expect(pts[k]).toBeCloseTo(y, 3);
  });
  it("OH45 (DA-3) : trait guidé abandonné (second doigt) : done appelé, rien d'écrit", () => {
    const { engine, strokes } = realPen();
    const done = vi.fn();
    engine.setStrokeGuide(() => ({ project: (p) => p, done }));
    engine.sink.begin(1, "pen", [at(100, 110)], "touch");
    engine.sink.close(1, "abort");
    expect(done).toHaveBeenCalledTimes(1);
    expect(engine.guided(1)).toBe(false);
    expect(strokes()).toHaveLength(0);
  });
  it("OH45 (DA-3) : la gomme près d'un bord n'est pas guidée", () => {
    const { engine, wavy } = realPen();
    const source = vi.fn(() => ({ project: (p: InputSample) => p }));
    engine.setStrokeGuide(source);
    wavy(1, "eraser");
    expect(source).not.toHaveBeenCalled();
    expect(engine.guided(1)).toBe(false);
  });
  it("OH45 (DA-3, #8) : trait guidé en encre éphémère : il reste éphémère, aucune CommitStroke, aucune étape", () => {
    const { engine, strokes, wavy } = realPen("3", true);
    const done = vi.fn();
    engine.setStrokeGuide(() => ({ project: (p) => ({ ...p, y: 100 }), done }));
    wavy();
    expect(done).toHaveBeenCalledTimes(1);
    expect(strokes()).toHaveLength(0);
    expect(engine.state().canUndo).toBe(false);
  });
  it("OH45 (DA-3) : outil quitté pendant un trait guidé : le bord s'éteint une seule fois", () => {
    const { engine } = realPen();
    const done = vi.fn();
    engine.setStrokeGuide(() => ({ project: (p) => p, done }));
    engine.sink.begin(1, "pen", [at(100, 110)], "touch");
    engine.setTool("eraser");
    expect(done).toHaveBeenCalledTimes(1);
    expect(engine.guided(1)).toBe(false);
    engine.sink.close(1, "end");
    expect(done).toHaveBeenCalledTimes(1);
  });
  it("OH45 (DA-4) : commitTrace : une CommitStroke au style du Stylo, une étape, encre ordinaire même en éphémère", () => {
    const { engine, strokes, doc } = realPen("3", true);
    engine.setItemStyle({ color: "#1d4ed8", width: 6 });
    const v = doc.version();
    expect(engine.commitTrace([0, 0, 0.5, 10, 0, 0.5, 20, 0, 0.5])).not.toBeNull();
    expect(doc.version()).not.toBe(v);
    expect(strokes()).toHaveLength(1);
    expect(strokes()[0]).toMatchObject({ page: engine.state().page, style: { color: "#1d4ed8", width: 6 } });
    expect(strokes()[0]).not.toHaveProperty("cell");
    expect([...strokes()[0]!.points]).toEqual([0, 0, 0.5, 10, 0, 0.5, 20, 0, 0.5]);
    expect(engine.traceStyle()).toEqual({ color: "#1d4ed8", width: 6 });
    expect(engine.state().canUndo).toBe(true);
    engine.undo();
    expect(engine.state().elementCount).toBe(0);
  });
  it("OH45 (DA-4, #12) : pipette armée : traceBlocked vrai, commitTrace refusé ; un seul point : refusé", () => {
    const { engine, strokes } = realPen();
    void engine.pickColor();
    expect(engine.traceBlocked()).toBe(true);
    expect(engine.commitTrace([0, 0, 0.5, 10, 0, 0.5])).toBeNull();
    engine.cancelPick();
    expect(engine.traceBlocked()).toBe(false);
    expect(engine.commitTrace([0, 0, 0.5])).toBeNull();
    expect(strokes()).toHaveLength(0);
    expect(engine.commitTrace([0, 0, 0.5, 10, 0, 0.5])).not.toBeNull();
  });
});

describe("moteur — OG91 : espace entre les lignes et les paragraphes depuis le panneau", () => {
  function og91() {
    const doc = realCore.blank();
    const frames = new Frames();
    const renderer = new FakeRenderer();
    const restyled: [TextSpacing, TextAlign][] = [];
    const host: TextEditorHost & { text: string } = {
      text: "",
      open(s: TextEditSession) {
        host.text = s.initial;
      },
      close() {},
      value: () => host.text,
      spans: () => plainSpans(host.text),
      format: () => undefined,
      formatState: () => null,
      restyle(spacing, align) {
        restyled.push([spacing, align]);
      },
    };
    const tools: ToolFactories = {
      pen: (ctx) => fakeTool("pen", [], ctx),
      eraser: (ctx) => fakeTool("eraser", [], ctx),
      select: (ctx) => createSelectTool(ctx),
      shape: (ctx, kind, style) => createShapeTool(ctx, kind, style),
      text: (ctx, style) => createTextTool(ctx, host, style, (s) => s.length * 10),
    };
    const engine = createEngine({ doc, renderer, frames, tools });
    const page = engine.state().page;
    // taille 20, deux paragraphes : 2 × 20 × 1,25 = 50
    const text = (look?: Look): string =>
      doc.apply({ type: "SetText", page, id: null, x: 100, y: 200, content: "a\nb", color: "#000000", size: 20, boxWidth: 600, boxHeight: 50, ...(look ? { look } : {}) }).ids[0] ?? "";
    const view = (id: string): { look?: Look; height: number } => {
      const v = doc.element(id);
      if (v?.kind !== "text") throw new Error("pas un texte");
      return { ...(v.look !== undefined ? { look: v.look } : {}), height: v.text.boxHeight };
    };
    return { doc, engine, text, view, restyled };
  }

  it("OG91 Aéré : interligne et hauteur en une étape", () => {
    const { engine, text, view } = og91();
    const id = text();
    engine.setTool("select");
    engine.select([id]);
    engine.setItemStyle({ lineHeight: 1.75 });
    expect(view(id)).toEqual({ look: { lineHeight: 1.75 }, height: 70 });
    engine.undo();
    expect(view(id)).toEqual({ height: 50 });
  });

  it("OG91 Moyen retire l'espace avant ; Aucun rend la hauteur d'origine", () => {
    const { engine, text, view } = og91();
    const id = text({ spaceBefore: 0.5 });
    engine.setTool("select");
    engine.select([id]);
    engine.setItemStyle({ spaceAfter: 1 });
    expect(view(id)).toEqual({ look: { spaceAfter: 1 }, height: 70 });
    engine.setItemStyle({ spaceAfter: 0 });
    expect(view(id)).toEqual({ height: 50 });
  });

  it("OG91 saisie ouverte : la zone suit l'interligne, aucune commande", () => {
    const { doc, engine, restyled } = og91();
    engine.setTool("text");
    engine.sink.begin(1, "text", [{ ...sample, x: 50, y: 50, t: 0 }]);
    const before = doc.version();
    engine.setItemStyle({ lineHeight: 2.5 });
    expect(restyled).toEqual([[{ lineHeight: 2.5, spaceBefore: 0, spaceAfter: 0 }, "left"]]);
    expect(doc.version()).toBe(before);
  });
});

describe("OG73 Pot : clavier", () => {
  const lvl = { kind: "squares", spacingX: 40, spacingY: 40, originX: 0, originY: 0, color: "#cccccc", line: "solid", lineWidth: 1, snap: true, visible: true };
  function potEngine(withFill: boolean) {
    const doc = realCore.blank();
    const tools: ToolFactories = {
      pen: (ctx) => fakeTool("pen", [], ctx),
      eraser: (ctx) => createEraserTool(ctx),
      ...(withFill ? { fill: (ctx, color) => createFillTool(ctx, color, (t) => t.length * 10) } : {}),
    };
    const engine = createEngine({ doc, renderer: new FakeRenderer(), frames: new Frames(), tools });
    engine.resize(1280, 720, 1);
    const page = engine.state().page;
    doc.apply({ type: "SetGrid", page, grid: { visible: true, snap: true, above: false, levels: [lvl] } });
    engine.setTool("fill");
    return { doc, engine, page };
  }
  it("OG73 Pot : flèche puis Espace jouent la case avant l'espace de déplacement", () => {
    const { doc, engine, page } = potEngine(true);
    expect(engine.key(key("ArrowRight"))).toBe(true);
    expect(engine.key(key(" "))).toBe(true);
    expect(engine.panHeld()).toBe(false);
    expect(doc.elementIdsOfKind(page, "fill")).toHaveLength(1);
    engine.undo();
    expect(doc.elementIdsOfKind(page, "fill")).toHaveLength(0);
  });
  it("OG73 Pot : Pot inerte : Espace reste l'espace tenu", () => {
    const { engine } = potEngine(false);
    expect(engine.key(key("ArrowRight"))).toBe(false);
    expect(engine.key(key(" "))).toBe(true);
    expect(engine.panHeld()).toBe(true);
  });
});

describe("OG73 Point : clavier", () => {
  const lvl = { kind: "squares", spacingX: 40, spacingY: 40, originX: 0, originY: 0, color: "#cccccc", line: "solid", lineWidth: 1, snap: true, visible: true };
  function pointEngine(withPoint: boolean) {
    const doc = realCore.blank();
    const tools: ToolFactories = {
      pen: (ctx) => fakeTool("pen", [], ctx),
      eraser: (ctx) => createEraserTool(ctx),
      ...(withPoint ? { point: (ctx, style) => createPointTool(ctx, style) } : {}),
    };
    const engine = createEngine({ doc, renderer: new FakeRenderer(), frames: new Frames(), tools });
    engine.resize(1280, 720, 1);
    const page = engine.state().page;
    doc.apply({ type: "SetGrid", page, grid: { visible: true, snap: true, above: false, levels: [lvl] } });
    engine.setTool("point");
    return { doc, engine, page };
  }
  it("OG73 Point : touches du Point avant l'espace de déplacement : flèche puis Entrée posent un point, une étape", () => {
    const { doc, engine, page } = pointEngine(true);
    expect(engine.state().tool).toBe("point");
    expect(engine.key(key("ArrowRight"))).toBe(true);
    expect(engine.key(key("Enter"))).toBe(true);
    expect(doc.elementIdsOfKind(page, "text")).toHaveLength(1);
    expect(doc.elementIdsOfKind(page, "shape")).toHaveLength(1);
    engine.undo();
    expect(doc.elementIdsOfKind(page, "text")).toHaveLength(0);
    expect(doc.elementIdsOfKind(page, "shape")).toHaveLength(0);
  });
  it("OH71 Point : la poignée d'origine n'est peinte qu'avec l'outil Point", () => {
    const doc = realCore.blank();
    const renderer = new FakeRenderer();
    const frames = new Frames();
    const tools: ToolFactories = { pen: (ctx) => fakeTool("pen", [], ctx), eraser: (ctx) => createEraserTool(ctx), point: (ctx, style) => createPointTool(ctx, style) };
    const engine = createEngine({ doc, renderer, frames, tools });
    engine.resize(1280, 720, 1);
    const page = engine.state().page;
    const axes = { ...lvl, kind: "axes", snap: false, lineWidth: 2, originX: 400, originY: 400 };
    doc.apply({ type: "SetGrid", page, grid: { visible: true, snap: true, above: false, levels: [lvl, axes] } });
    engine.setTool("pen");
    frames.tick();
    expect(renderer.overlays.at(-1)?.origin).toBeUndefined();
    engine.setTool("point");
    frames.tick();
    expect(renderer.overlays.at(-1)?.origin).toMatchObject({ x: 400, y: 400 });
  });
  it("OG73 Point : Point inerte : la flèche n'est pas prise", () => {
    const { engine } = pointEngine(false);
    expect(engine.key(key("ArrowRight"))).toBe(false);
  });
});

describe("OH47 polygone et élastique (moteur)", () => {
  function polygonEngine() {
    const seen: { ctx?: Parameters<NonNullable<ToolFactories["polygon"]>>[0]; style?: () => ItemStyle; opts?: () => PolygonOpts; traceStyle?: () => ItemStyle } = {};
    const keys: KeyLike[] = [];
    const doc = realCore.blank();
    const frames = new Frames();
    const tools: ToolFactories = {
      pen: (ctx) => fakeTool("pen", [], ctx),
      eraser: (ctx) => createEraserTool(ctx),
      polygon: (ctx, style, opts) => {
        seen.ctx = ctx;
        seen.style = style;
        seen.opts = opts;
        const t: PolygonTool = { begin() {}, extend() {}, frame() {}, close() {}, live: () => ({ strokes: [], erasers: [], hidden: new Set<string>() }), active: () => false, key: (e) => (keys.push(e), e.key === "Enter") };
        return t;
      },
      trace: (ctx, style) => {
        seen.traceStyle = style;
        return { ...(fakeTool("pen", [], ctx) as object), key: () => false, drafting: () => false, removeLast: () => false, finish() {}, showCursor() {} } as never;
      },
    };
    const engine = createEngine({ doc, renderer: new FakeRenderer(), frames, tools });
    return { engine, seen, keys };
  }
  it("OH47 moteur : F choisit le Polygone ; + et − changent le nombre de côtés (3 à 12) ; Ctrl+= non pris", () => {
    const { engine, seen } = polygonEngine();
    expect(engine.key(key("f"))).toBe(true);
    expect(engine.state().tool).toBe("polygon");
    engine.key(key("+"));
    engine.key(key("+"));
    expect(seen.opts?.().sides).toBe(5);
    expect(engine.state().polygon?.sides).toBe(5);
    for (let i = 0; i < 10; i++) engine.key(key("-"));
    expect(seen.opts?.().sides).toBe(3);
    expect(engine.key(key("=", { ctrlKey: true }))).toBe(false);
    expect(engine.state().polygon?.sides).toBe(3);
  });
  it("OH47 moteur : setPolygon borne les côtés et publie l'état", () => {
    const { engine } = polygonEngine();
    engine.setPolygon({ sides: 40, triangle: "right" });
    expect(engine.state().polygon).toEqual({ sides: 12, triangle: "right" });
  });
  it("OH47 moteur : Entrée avec le Polygone va à l'outil (key), avant le déplacement de la vue", () => {
    const { engine, keys } = polygonEngine();
    engine.setTool("polygon");
    expect(engine.key(key("Enter"))).toBe(true);
    expect(keys.map((k) => k.key)).toContain("Enter");
  });
  it("OH48 moteur : viewWidth = largeur visible en unités de page", () => {
    const { engine, seen } = polygonEngine();
    engine.resize(800, 600, 1);
    engine.view.zoomAt(100, 100, 2);
    expect(seen.ctx?.viewWidth?.()).toBeCloseTo(800 / engine.camera().zoom, 5);
  });
  it("OH47 moteur : viewCenter = centre de la vue en unités de page", () => {
    const { engine, seen } = polygonEngine();
    engine.resize(800, 600, 1);
    engine.view.zoomAt(100, 100, 2);
    engine.view.panBy(37, -21);
    expect(seen.ctx?.viewCenter?.()).toEqual(screenToWorld(engine.camera(), 400, 300));
  });
  it("OH47 moteur : élastique : le Tracé reçoit traceStyleOf ; setElastic(null) rend le style courant", () => {
    const { engine, seen } = polygonEngine();
    engine.setElastic("#2f9e44");
    expect(seen.traceStyle?.()).toMatchObject({ color: "#2f9e44", width: 8, background: null });
    expect(engine.state().elastic).toBe("#2f9e44");
    engine.setElastic(null);
    expect(seen.traceStyle?.()).toEqual(engine.state().itemStyle);
    expect(DEFAULT_ELASTIC).toBe("#e03131");
  });
});

describe("OH48 outil Maths (moteur, DA-1)", () => {
  function mathsEngine() {
    const seen: { ctx?: ToolContext; kind?: () => MathsToolId; opts?: () => MathsOpts; aims: string[][]; keys: string[]; leaves: number } = { aims: [], keys: [], leaves: 0 };
    const doc = realCore.blank();
    const tools: ToolFactories = {
      pen: (ctx) => fakeTool("pen", [], ctx),
      eraser: (ctx) => fakeTool("eraser", [], ctx),
      select: (ctx) => createSelectTool(ctx),
      maths: (ctx, kind, opts) => {
        seen.ctx = ctx;
        seen.kind = kind;
        seen.opts = opts;
        const t: MathsTool = {
          begin() {}, extend() {}, frame() {}, close() {}, live: () => NO_LIVE, active: () => false,
          leave: () => void seen.leaves++,
          key: (e) => (seen.keys.push(e.key), e.key === "Enter"),
          aim: (ids) => void seen.aims.push([...ids]),
        };
        return t;
      },
    };
    const engine = createEngine({ doc, renderer: new FakeRenderer(), frames: new Frames(), tools });
    return { engine, seen, doc, page: doc.pageIds()[0]! };
  }
  it("OH48 M11 moteur : X choisit la Table de multiplication ; + sept fois : table de 7 ; − ramène à 10 × 10 (#10, #11, #16)", () => {
    const { engine } = mathsEngine();
    expect(engine.key(key("x"))).toBe(true);
    expect(engine.state().tool).toBe("times-table");
    for (let i = 0; i < 7; i++) engine.key(key("+"));
    expect(engine.state().maths?.timesTable.n).toBe(7);
    for (let i = 0; i < 9; i++) engine.key(key("-"));
    expect(engine.state().maths?.timesTable.n).toBe(0);
    expect(engine.key(key("=", { ctrlKey: true }))).toBe(false);
  });
  it("OH48 moteur : les cinq ids pointent la même instance, quittée une seule fois par changement d'outil (R4)", () => {
    const { engine, seen } = mathsEngine();
    engine.setTool("number-line");
    expect(seen.leaves).toBe(1);
    expect(seen.kind?.()).toBe("number-line");
    engine.setTool("fractions");
    expect(seen.leaves).toBe(2);
    expect(seen.kind?.()).toBe("fractions");
  });
  it("OH48 moteur : #30 : la sélection est lue avant que la Sélection ne la vide, puis donnée à aim", () => {
    const { engine, seen, page } = mathsEngine();
    const id = engine.run({ type: "AddShape", page, shape: "rect", x0: 0, y0: 0, x1: 50, y1: 50, style: PEN, fill: null })!.ids[0]!;
    engine.select([id]);
    expect(engine.state().selection).toEqual([id]);
    engine.setTool("money");
    expect(seen.aims.at(-1)).toEqual([id]);
    expect(engine.state().selection).toEqual([]);
  });
  it("OH48 moteur : setMaths publie les réglages (normalizeMaths) ; opts() les lit", () => {
    const { engine, seen } = mathsEngine();
    expect(engine.state().maths).toEqual(DEFAULT_MATHS);
    engine.setMaths({ ...DEFAULT_MATHS, money: { mark: "EUR/coin/200" } });
    expect(engine.state().maths?.money.mark).toBe("EUR/coin/200");
    expect(seen.opts?.().money.mark).toBe("EUR/coin/200");
  });
  it("OH48 moteur : Entrée et flèches vont à l'outil Maths avant l'espace de déplacement ; autre outil : non", () => {
    const { engine, seen } = mathsEngine();
    engine.setTool("money");
    expect(engine.key(key("Enter"))).toBe(true);
    engine.key(key("ArrowRight"));
    expect(seen.keys).toEqual(["Enter", "ArrowRight"]);
    engine.setTool("pen");
    engine.key(key("Enter"));
    expect(seen.keys).toHaveLength(2);
  });
  it("OH48 moteur : selectPosed choisit les ids et passe à la Sélection (#9)", () => {
    const { engine, seen, page } = mathsEngine();
    const id = engine.run({ type: "AddShape", page, shape: "rect", x0: 0, y0: 0, x1: 50, y1: 50, style: PEN, fill: null })!.ids[0]!;
    engine.setTool("money");
    seen.ctx?.selectPosed?.([id]);
    expect(engine.state().tool).toBe("select");
    expect(engine.state().selection).toEqual([id]);
  });
});

describe("OH48 M11 Tout cacher et clavier du Tableau (moteur, #14, #15, DA-4)", () => {
  function tableEngine() {
    const doc = realCore.blank();
    const page = doc.pageIds()[0]!;
    const host: TextEditorHost & { text: string; typing: boolean } = {
      text: "", typing: false, open(s: TextEditSession) { host.text = s.initial; host.typing = true; }, close() { host.typing = false; }, value: () => host.text, spans: () => plainSpans(host.text), format: () => undefined, formatState: () => null,
    };
    const picker: TablePicker = { open() {}, close() {}, isOpen: () => false };
    const tools: ToolFactories = {
      pen: (ctx) => fakeTool("pen", [], ctx),
      eraser: (ctx) => fakeTool("eraser", [], ctx),
      select: (ctx) => createSelectTool(ctx),
      table: (ctx, style) => createTableTool(ctx, host, picker, style, (s) => s.length * 10),
    };
    const [renderer, frames] = [new FakeRenderer(), new Frames()];
    const engine = createEngine({ doc, renderer, frames, tools });
    const env = { doc, page, opts: { ...DEFAULT_MATHS, timesTable: { n: 7 } }, measure: (s: string, z: number) => s.length * z * 0.6 };
    // insertFragment du moteur : une étape, la table posée devient la sélection (outil Sélection).
    const id = composeInsert({ doc, insert: (src) => engine.insertFragment(src, 0, 0) }, page, (add, fp, frag) => TIMES_TABLE.build(add, fp, [600, 500], env, frag))!.ids[0]!;
    const table = () => {
      const e = doc.element(id);
      if (e?.kind !== "table") throw new Error("tableau");
      return e.table;
    };
    const open = (r: number, c: number): boolean => cellLook(table(), table().rows[r]!.id, table().cols[c]!.id).open;
    return { engine, doc, id, table, open, host, renderer, frames };
  }
  it("OH48 M11 moteur : un tableau ombré choisi : « Tout cacher » ferme toutes les cases ombrées en une étape ; « Tout montrer » les rouvre", () => {
    const s = tableEngine();
    expect(s.engine.state().selection).toEqual([s.id]);
    expect(s.engine.state()).toMatchObject({ cellsToHide: true, cellsToShow: false });
    expect(s.engine.tableShadeAll(false)).toBe(true);
    expect(shadeCounts(s.table())).toEqual({ open: 0, closed: 10 });
    expect(s.engine.state()).toMatchObject({ cellsToHide: false, cellsToShow: true });
    s.engine.undo();
    expect(shadeCounts(s.table())).toEqual({ open: 10, closed: 0 });
    s.engine.tableShadeAll(false);
    expect(s.engine.tableShadeAll(true)).toBe(true);
    expect(shadeCounts(s.table())).toEqual({ open: 10, closed: 0 });
  });
  it("OT57 : outil Tableau, une case active : deux doigts prennent la table ; saisie d'une case ouverte : la page", () => {
    const s = tableEngine();
    s.engine.resize(1280, 720, 1);
    s.engine.setTool("table");
    const at = (x: number, y: number): [number, number] => [...worldToScreen(s.engine.camera(), x, y)];
    const [a, b] = [at(530, 455), at(620, 455)]; // `a` : « 7 × k », case non ombrée
    const press = (how: "abort" | "end"): void => {
      s.engine.sink.begin(1, "table", [{ ...sample, x: a[0], y: a[1] }]);
      s.engine.sink.close(1, how);
    };
    press("abort");
    s.frames.tick();
    expect(s.renderer.overlays.at(-1)!.grips ?? []).not.toEqual([]);
    expect(s.engine.objectPinch.begin(a, b)).toBe(true);
    s.engine.objectPinch.move([a[0] + 30, a[1]], [b[0] + 30, b[1]]);
    s.frames.tick();
    // Les poignées de la case resteraient à l'ancienne place.
    expect(s.renderer.overlays.at(-1)).toMatchObject({ grips: [], target: null });
    s.engine.objectPinch.end(false);
    for (let i = 0; i < 2 && !s.host.typing; i++) press("end");
    expect(s.host.typing).toBe(true);
    expect(s.engine.objectPinch.begin(a, b)).toBe(false);
  });
  it("OH48 M11 moteur : rien de choisi : ni « Tout cacher » ni « Tout montrer »", () => {
    const s = tableEngine();
    s.engine.select([]);
    expect(s.engine.state()).toMatchObject({ cellsToHide: false, cellsToShow: false });
    expect(s.engine.tableShadeAll(false)).toBe(false);
  });
  it("OH48 M11 clavier : Entrée sur le tableau choisi : outil Tableau, première case ombrée, saisie fermée ; ↓ ↓ Espace : « 21 » caché, une étape", () => {
    const s = tableEngine();
    expect(s.engine.key(key("Enter"))).toBe(true);
    expect(s.engine.state().tool).toBe("table");
    expect(s.engine.state().tableCell).toMatchObject({ row: 0, col: 1 });
    expect(s.engine.state().textFormat).toBeNull();
    s.engine.key(key("ArrowDown"));
    s.engine.key(key("ArrowDown"));
    expect(s.engine.state().tableCell).toMatchObject({ row: 2, col: 1 });
    expect(s.engine.key(key(" "))).toBe(true);
    expect(s.open(2, 1)).toBe(false);
    expect(s.open(1, 1)).toBe(true);
    s.engine.undo();
    expect(s.open(2, 1)).toBe(true);
  });
  it("OH48 M11 clavier : Espace sur une case non ombrée garde le déplacement de la vue (Review Focus 4) ; Alt+→ élargit toujours", () => {
    const s = tableEngine();
    s.engine.key(key("Enter"));
    s.engine.key(key("ArrowLeft"));
    expect(s.engine.state().tableCell).toMatchObject({ row: 0, col: 0 });
    const v = s.doc.version();
    expect(s.engine.key(key(" "))).toBe(true);
    expect(s.doc.version()).toBe(v);
    s.engine.key(key("ArrowRight"));
    const w = s.table().cols[1]!.width;
    s.engine.key(key("ArrowRight", { altKey: true }));
    expect(s.table().cols[1]!.width).toBeGreaterThan(w);
  });
});

describe("OH48 M10 Casser, Faire une dizaine (moteur, #32, DA-5)", () => {
  function blocksEngine() {
    const doc = realCore.blank();
    const page = doc.pageIds()[0]!;
    const tools: ToolFactories = { pen: (ctx) => fakeTool("pen", [], ctx), eraser: (ctx) => fakeTool("eraser", [], ctx), select: (ctx) => createSelectTool(ctx) };
    const engine = createEngine({ doc, renderer: new FakeRenderer(), frames: new Frames(), tools });
    const pose = (block: BlockKind, at: readonly [number, number]): string[] => {
      const env = { doc, page, opts: { ...DEFAULT_MATHS, baseTen: { block } }, measure: (s: string, z: number) => s.length * z * 0.6 };
      return [...composeInsert({ doc, insert: (src) => engine.insertFragment(src, 0, 0) }, page, (add, fp, frag) => BASE_TEN.build(add, fp, [at[0], at[1]], env, frag))!.ids];
    };
    return { engine, doc, page, pose };
  }
  it("OH48 M10 moteur : une dizaine choisie : Casser, dix unités jaunes, une étape ; la sélection les garde et propose Faire une dizaine", () => {
    const s = blocksEngine();
    const ten = s.pose("ten", [300, 400]);
    expect(s.engine.state()).toMatchObject({ blocksBreak: true, blocksGroup: null });
    expect(s.engine.breakBlocks()).toBe(true);
    expect(blockKind(s.doc, [ten[0]!])).toBe("unit");
    expect([...s.engine.state().selection].sort()).toEqual([...ten].sort());
    expect(s.engine.state()).toMatchObject({ blocksBreak: false, blocksGroup: "ten" });
    s.engine.undo();
    expect(blockKind(s.doc, ten)).toBe("ten");
    expect(s.doc.element(ten[0]!)).toMatchObject({ shape: { fill: BLOCK_COLORS.ten } });
  });
  it("OH48 M10 moteur : dix unités choisies : Faire une dizaine, une étape ; la sélection est la dizaine", () => {
    const s = blocksEngine();
    const units = Array.from({ length: 10 }, (_, i) => s.pose("unit", [100 + 70 * i, 300])[0]!);
    s.engine.select(units);
    expect(s.engine.state().blocksGroup).toBe("ten");
    expect(s.engine.groupBlocks()).toBe(true);
    expect(blockKind(s.doc, units)).toBe("ten");
    expect(s.engine.state()).toMatchObject({ blocksBreak: true, blocksGroup: null });
    s.engine.undo();
    expect(units.every((id) => blockKind(s.doc, [id]) === "unit")).toBe(true);
  });
  it("OH48 M10 centaine : posée, cassée, refaite : une étape chacune (Review Focus 1, G9)", () => {
    const s = blocksEngine();
    const h = s.pose("hundred", [900, 500]);
    expect(s.engine.state().blocksBreak).toBe(true);
    expect(s.engine.breakBlocks()).toBe(true);
    expect(s.engine.state().blocksGroup).toBe("hundred");
    expect(s.engine.groupBlocks()).toBe(true);
    expect(blockKind(s.doc, h)).toBe("hundred");
    s.engine.undo();
    expect(unitsOf(s.doc, s.page).filter((u) => blockKind(s.doc, u) === "ten")).toHaveLength(10);
    s.engine.undo();
    expect(blockKind(s.doc, h)).toBe("hundred");
    s.engine.undo();
    expect(s.doc.elementIds(s.page)).toHaveLength(0);
  });
});

describe("OH49 moteur : remplacer un élément, outil Solides (cadrage #10 corrigé par le plan)", () => {
  type Matrix6 = [number, number, number, number, number, number];
  const M: Matrix6 = [1, 0, 0, 1, 50, 60];
  const asset = (c: string) => ({ id: c.repeat(64), name: "Cube.glb", mime: "model/gltf-binary", size: 3 });
  const addModel = (page: string, c: string, over: Partial<{ w: number; yaw: number; pitch: number; matrix: Matrix6 }> = {}): Command => ({
    type: "AddModel3d", page, asset: asset(c), format: "glb", files: [], w: over.w ?? 480, h: 480,
    yaw: over.yaw ?? 0.5, pitch: over.pitch ?? 0.3, snapshot: null, matrix: M,
  });
  function three() {
    const s = setup();
    const page = s.engine.state().page;
    const rect = (x: number) => s.doc.apply({ type: "AddShape", page, shape: "rect", x0: x, y0: 0, x1: x + 10, y1: 10, style: PEN, fill: null }).ids[0] ?? "";
    const a = rect(0);
    const m = s.doc.apply(addModel(page, "a")).ids[0] ?? "";
    const c = rect(100);
    return { ...s, page, a, m, c };
  }

  it("OH49 replaceElement : la case et les lignes attachées passent au nouvel id, dans la même étape", () => {
    const s = setup();
    const page = s.engine.state().page;
    const table = s.doc.apply({ type: "AddTable", page, x: 0, y: 0, cols: 1, rows: 1, colWidth: 700, rowHeight: 700, color: "#000000", size: 36 }).ids[0] ?? "";
    const tv = s.doc.element(table);
    if (tv?.kind !== "table") throw new Error("tableau absent");
    const m = s.doc.apply(addModel(page, "a")).ids[0] ?? "";
    s.doc.apply({ type: "PlaceInCell", ids: [m], matrix: M, cell: [table, tv.table.rows[0]!.id, tv.table.cols[0]!.id], sizes: [] });
    const line = s.doc.apply({ type: "AddShape", page, shape: "arrow", x0: 900, y0: 900, x1: 290, y1: 300, style: PEN, fill: null, end: { id: m, fx: 0.5, fy: 0.5 } }).ids[0] ?? "";
    const endOf = () => {
      const v = s.doc.element(line);
      return v?.kind === "shape" ? v.shape.end : undefined;
    };
    const cell = s.doc.element(m)?.cell;
    expect(cell).toBeDefined();
    expect(endOf()?.id).toBe(m);
    const next = s.engine.replaceElement(m, addModel(page, "b")) ?? "";
    expect(s.doc.element(next)?.cell).toEqual(cell);
    expect(endOf()).toEqual({ id: next, fx: 0.5, fy: 0.5 });
    s.engine.undo();
    expect(s.doc.element(m)?.cell).toEqual(cell);
    expect(endOf()?.id).toBe(m);
  });

  it("OH49 replaceElement : même rang (milieu de trois), même matrice, même vue ; un annuler rend l'ancien id", () => {
    const { engine, doc, page, a, m, c } = three();
    const next = engine.replaceElement(m, addModel(page, "b"));
    expect(next).not.toBeNull();
    expect(next).not.toBe(m);
    expect(doc.elementIds(page)).toEqual([a, next, c]);
    const v = doc.element(next ?? "");
    expect(v?.transform).toEqual(M);
    expect(v?.kind === "model3d" ? [v.model3d.yaw, v.model3d.pitch, v.model3d.asset] : null).toEqual([0.5, 0.3, "b".repeat(64)]);
    expect(doc.element(m)).toBeNull();
    engine.undo();
    expect(doc.elementIds(page)).toEqual([a, m, c]);
  });

  it("OH49 replaceElement : refus du cœur (boîte invalide) → null, rien d'écrit, version inchangée", () => {
    const { engine, doc, page, a, m, c } = three();
    const v0 = doc.version();
    expect(engine.replaceElement(m, addModel(page, "b", { w: -1 }))).toBeNull();
    expect(doc.version()).toBe(v0);
    expect(doc.elementIds(page)).toEqual([a, m, c]);
  });

  it("OH49 replaceElement : id inconnu → null, rien d'écrit", () => {
    const { engine, doc, page } = three();
    const v0 = doc.version();
    expect(engine.replaceElement("nulle-part", addModel(page, "b"))).toBeNull();
    expect(doc.version()).toBe(v0);
  });

  it("OH49 outil Solides : Entrée passe par l'outil et pose la sorte choisie au centre de la vue ; solidOf lu par le contexte", () => {
    const doc = realCore.blank();
    const frames = new Frames();
    const renderer = new FakeRenderer();
    const log: string[] = [];
    const posed: [SolidKind, readonly [number, number]][] = [];
    const spec: SolidSpec = defaultSolid("pyramid");
    let seen: ToolContext | null = null;
    const tools: ToolFactories = {
      pen: (ctx) => fakeTool("pen", log, ctx),
      eraser: (ctx) => fakeTool("eraser", log, ctx),
      solids: (ctx) => {
        seen = ctx;
        return { ...fakeTool("pen", log, ctx), key: (e: KeyLike) => (e.key === "Enter" ? (ctx.poseSolid?.(ctx.viewCenter?.() ?? [0, 0]), true) : false) };
      },
    };
    const engine = createEngine({
      doc, renderer, frames, tools,
      solids: { of: (id) => (id === "s1" ? spec : null), pose: (k, at) => posed.push([k, at]), view: () => {}, orbit: () => {} },
    });
    engine.resize(800, 600, 1);
    frames.tick();
    expect(engine.solidKind()).toBe("cube");
    engine.setSolidKind("pyramid");
    expect(engine.solidKind()).toBe("pyramid");
    expect(engine.state().solidKind).toBe("pyramid");
    engine.setTool("solids");
    expect(engine.key(key("Enter"))).toBe(true);
    const ctx = seen as ToolContext | null;
    expect(posed).toEqual([["pyramid", ctx?.viewCenter?.()]]);
    expect(ctx?.solidOf?.("s1")).toBe(spec);
    expect(ctx?.solidOf?.("autre")).toBeNull();
  });

  it("OH49 outil Solides : sans fabrique ni crochets, Entrée n'est pas prise et rien ne casse", () => {
    const { engine, frames } = setup();
    engine.resize(800, 600, 1);
    frames.tick();
    engine.setTool("solids");
    expect(engine.key(key("Enter"))).toBe(false);
  });
});

describe("OH49 moteur : solide choisi seul, au doigt et au clavier (cadrage #5, #7)", () => {
  const SPEC = { kind: "cube" } as unknown as SolidSpec;
  const DEG = Math.PI / 180;
  type Matrix6 = [number, number, number, number, number, number];
  const model = (page: string, over: Partial<{ w: number; yaw: number; pitch: number; matrix: Matrix6 }> = {}): Command => ({
    type: "AddModel3d", page, asset: { id: "a".repeat(64), name: "Cube.glb", mime: "model/gltf-binary", size: 3 }, format: "glb", files: [],
    w: over.w ?? 480, h: over.w ?? 480, yaw: over.yaw ?? 0.5, pitch: over.pitch ?? 0.3, snapshot: null, matrix: over.matrix ?? ([1, 0, 0, 1, 50, 60] as Matrix6),
  });
  /** Un relief de la page ; `solid` : la session le dit solide (`of` non nul). `view` écrit la vue dans le document. */
  function solo(solid = true, over: Partial<{ w: number; yaw: number; pitch: number; matrix: Matrix6 }> = {}, lazy = false) {
    const doc = realCore.blank();
    const frames = new Frames();
    const tools: ToolFactories = { pen: (ctx) => fakeTool("pen", [], ctx), eraser: (ctx) => fakeTool("eraser", [], ctx), select: (ctx) => createSelectTool(ctx) };
    const orbits: Array<{ id: string; first: readonly InputSample[] }> = [];
    const views: Array<{ id: string; v: ModelCamera }> = [];
    const queued: Array<{ id: string; v: ModelCamera }> = [];
    /** Écrit les `n` premières vues en attente (toutes par défaut). */
    const flush = (n = queued.length): void => {
      for (const q of queued.splice(0, n)) doc.apply({ type: "SetModel3dView", id: q.id, yaw: q.v.yaw, pitch: q.v.pitch, snapshot: null });
    };
    let m = "";
    const solids: SolidHooks = {
      of: (id) => (solid && id === m ? SPEC : null),
      pose: () => {},
      view: (id, v) => {
        views.push({ id, v });
        // `lazy` : comme la session, la vue est écrite plus tard (après le rendu de l'instantané), par `flush`.
        if (lazy) queued.push({ id, v });
        else doc.apply({ type: "SetModel3dView", id, yaw: v.yaw, pitch: v.pitch, snapshot: null });
      },
      orbit: (id, first) => {
        orbits.push({ id, first: [...first] });
      },
    };
    const renderer = new FakeRenderer();
    const engine = createEngine({ doc, renderer, frames, tools, solids });
    engine.resize(800, 600, 1);
    frames.tick();
    const page = engine.state().page;
    m = doc.apply(model(page, over)).ids[0] ?? "";
    engine.setTool("select");
    const at = (wx: number, wy: number): InputSample => {
      const [x, y] = worldToScreen(engine.camera(), wx, wy);
      return { ...sample, x, y };
    };
    const mid = (): InputSample => {
      const b = doc.bounds([m]);
      return at(((b?.x0 ?? 0) + (b?.x1 ?? 0)) / 2, ((b?.y0 ?? 0) + (b?.y1 ?? 0)) / 2);
    };
    /** Un toucher au milieu du relief : il devient l'élément choisi. */
    const pick = (): void => {
      engine.sink.begin(9, "select", [mid()]);
      engine.sink.close(9, "end");
    };
    const box = () => doc.bounds([m]);
    const yawPitch = (): [number, number] => {
      const e = doc.element(m);
      return e !== null && e.kind === "model3d" ? [e.model3d.yaw, e.model3d.pitch] : [NaN, NaN];
    };
    const flushFrame = (): void => frames.tick();
    /** Dernière scène peinte : éléments masqués, fantômes, cadre de sélection. */
    const shown = () => ({ hidden: renderer.scenes.at(-1)!.hidden, ghosts: renderer.overlays.at(-1)!.ghosts.map((g) => g.id), frame: renderer.overlays.at(-1)!.frame });
    return { doc, engine, page, m: () => m, orbits, views, at, mid, pick, box, yawPitch, flush, flushFrame, shown };
  }
  const right = (s: InputSample, dx: number): InputSample => ({ ...s, x: s.x + dx });

  it("OH49 un toucher sur un solide le choisit sans ouvrir l'orbite (three non chargé)", () => {
    const s = solo();
    const v0 = s.doc.version();
    s.pick();
    expect(s.orbits).toHaveLength(0);
    // Choisi seul : la flèche le tourne (preuve du choix sans lire l'état interne de la sélection).
    s.engine.key(key("ArrowRight"));
    expect(s.views).toHaveLength(1);
    expect(s.doc.version()).toBeGreaterThan(v0);
  });

  it("OH49 appui + glisser sur un solide : rien sous le seuil, `orbit` au seuil avec les points, aucun déplacement ; rejeu à l'ouverture, une étape au relâché", () => {
    const s = solo();
    const c = s.mid();
    const b0 = s.box();
    s.engine.sink.begin(1, "select", [c]);
    s.engine.sink.extend(1, [right(c, 3)], []);
    expect(s.orbits).toHaveLength(0);
    s.engine.sink.extend(1, [right(c, 60)], []);
    expect(s.orbits.map((o) => o.id)).toEqual([s.m()]);
    expect(s.orbits[0]?.first[0]).toEqual(c);
    expect(s.box()).toEqual(b0);
    // La session ouvre l'orbite plus tard (three chargé) : les points reçus avant sont rejoués.
    const seen: ModelCamera[] = [];
    const commits: ModelCamera[] = [];
    const start: ModelCamera = { yaw: 0.5, pitch: 0.3 };
    s.engine.orbitModel(s.m(), { view: start, onView: (v) => seen.push(v), onCommit: (v) => commits.push(v) });
    expect(seen.length).toBeGreaterThan(0);
    const replayed = seen.at(-1)?.yaw;
    expect(replayed).not.toBe(start.yaw);
    s.engine.sink.extend(1, [right(c, 120)], []);
    expect(seen.at(-1)?.yaw).not.toBe(replayed);
    s.engine.sink.close(1, "end");
    expect(commits).toHaveLength(1);
    expect(s.box()).toEqual(b0);
    expect(s.orbits).toHaveLength(1);
  });

  it("glissé d'une pièce : le doigt est ramené dans le repère de l'élément (tourné d'un quart de tour, étiré)", () => {
    // x local → page +y (×2), y local → page −x (×1) : quart de tour et échelle 2 × 1
    const s = solo(true, { matrix: [0, 2, -1, 0, 700, 60] });
    s.pick();
    const moves: number[][] = [];
    s.engine.orbitModel(s.m(), {
      view: { yaw: 0.5, pitch: 0.3 }, onView: () => {}, onCommit: () => {},
      grab: () => ({ move: (...a: number[]) => { moves.push(a); }, commit: () => {}, cancel: () => {} }),
    });
    const c = s.mid();
    s.engine.sink.begin(1, "select", [c]);
    s.engine.sink.extend(1, [{ ...c, y: c.y + 30 }], []);
    s.engine.sink.close(1, "end");
    expect(moves.length).toBeGreaterThan(0);
    const [fx, fy, px, py] = moves.reduce((acc, m) => acc.map((v, i) => v + m[i]!), [0, 0, 0, 0]);
    const zoom = s.engine.camera().zoom;
    // doigt vers le bas de l'écran = vers +x de l'élément : ex = 30 px, ey = 0 ; hauteur d'image = h·sy px = 480 × 1 × zoom
    expect(px).toBeCloseTo(30, 4);
    expect(py).toBeCloseTo(0, 4);
    expect(fx).toBeCloseTo(30 / (480 * zoom), 6);
    expect(fy).toBeCloseTo(0, 6);
  });

  it("OH49 relâché avant l'ouverture de l'orbite : rien d'écrit, le solide reste choisi", () => {
    const s = solo();
    const c = s.mid();
    const b0 = s.box();
    const v0 = s.doc.version();
    s.engine.sink.begin(1, "select", [c]);
    s.engine.sink.extend(1, [right(c, 60)], []);
    s.engine.sink.close(1, "end");
    expect(s.orbits).toHaveLength(1);
    const commits: ModelCamera[] = [];
    const seen: ModelCamera[] = [];
    // L'orbite demandée n'a plus de raison d'être : le moteur ne l'ouvre pas (la session libère alors le modèle).
    expect(s.engine.orbitModel(s.m(), { view: { yaw: 0.5, pitch: 0.3 }, onView: (v) => seen.push(v), onCommit: (v) => commits.push(v) })).toBeNull();
    expect(s.engine.gesturesToTools()).toBe(true);
    expect(seen).toHaveLength(0);
    expect(commits).toHaveLength(0);
    expect(s.box()).toEqual(b0);
    expect(s.doc.version()).toBe(v0);
    // Un nouveau glisser redemande l'orbite, qui s'ouvre cette fois.
    s.engine.sink.begin(2, "select", [c]);
    s.engine.sink.extend(2, [right(c, 60)], []);
    expect(s.orbits).toHaveLength(2);
    expect(s.engine.orbitModel(s.m(), { view: { yaw: 0.5, pitch: 0.3 }, onView: (v) => seen.push(v), onCommit: (v) => commits.push(v) })).not.toBeNull();
    s.engine.sink.close(2, "end");
    expect(commits).toHaveLength(1);
  });

  it("OH49 après une rotation au doigt (orbite ouverte), un appui sur la poignée « Déplacer » ferme l'orbite et déplace", () => {
    const s = solo();
    const c = s.mid();
    s.engine.sink.begin(1, "select", [c]);
    s.engine.sink.extend(1, [right(c, 60)], []);
    const closed = vi.fn();
    s.engine.orbitModel(s.m(), { view: { yaw: 0.5, pitch: 0.3 }, onView: () => {}, onCommit: () => {}, closed });
    s.engine.sink.close(1, "end");
    expect(s.engine.gesturesToTools()).toBe(false);
    const b0 = s.box();
    const [hx, hy] = moveHandlePoint(b0!, s.engine.camera().zoom);
    const h = s.at(hx, hy);
    s.engine.sink.begin(2, "select", [h]);
    s.engine.sink.extend(2, [right(h, 60)], []);
    s.engine.sink.close(2, "end");
    expect(closed).toHaveBeenCalledTimes(1);
    expect(s.engine.gesturesToTools()).toBe(true);
    expect(s.box()?.x0).toBeCloseTo((b0?.x0 ?? 0) + 60 / s.engine.camera().zoom, 6);
    expect(s.orbits).toHaveLength(1);
  });

  it("OT57 deux doigts sur un solide jamais choisi : aperçu sans écriture ni cadre, puis déplacé et agrandi en une étape ; abandonné : rien", () => {
    const s = solo();
    const c = s.mid();
    const p = (dx: number, dy = 0): readonly [number, number] => [c.x + dx, c.y + dy];
    const b0 = s.box();
    const w0 = (b0?.x1 ?? 0) - (b0?.x0 ?? 0);
    const v0 = s.doc.version();
    expect(s.engine.objectPinch.begin(p(-40), p(40))).toBe(true);
    s.engine.objectPinch.move(p(-80, 30), p(80, 30));
    s.flushFrame();
    expect(s.doc.version()).toBe(v0);
    expect(s.shown()).toEqual({ hidden: [s.m()], ghosts: [s.m()], frame: null });
    s.engine.objectPinch.end(true);
    expect((s.box()?.x1 ?? 0) - (s.box()?.x0 ?? 0)).toBeCloseTo((w0 * 2) / 1.05, 3);
    expect(s.orbits).toHaveLength(0);
    s.engine.undo();
    expect(s.box()).toEqual(b0);
    const v1 = s.doc.version();
    s.engine.objectPinch.begin(p(-40), p(40));
    s.engine.objectPinch.move(p(-80), p(80));
    s.engine.objectPinch.end(false);
    expect(s.doc.version()).toBe(v1);
  });
  it("OT57 : page changée pendant le geste : aucun fantôme sur la nouvelle, rien d'écrit", () => {
    const s = solo();
    const c = s.mid();
    s.engine.objectPinch.begin([c.x - 40, c.y], [c.x + 40, c.y]);
    s.engine.objectPinch.move([c.x - 80, c.y], [c.x + 80, c.y]);
    s.engine.addPage();
    const v = s.doc.version();
    s.flushFrame();
    expect(s.shown().ghosts).toEqual([]);
    s.engine.objectPinch.end(true);
    expect(s.doc.version()).toBe(v);
  });
  it("OT57 : « Modifier les points », la pipette et le rideau laissent le geste à la page", () => {
    const s = solo();
    const c = s.mid();
    const a: readonly [number, number] = [c.x - 40, c.y];
    const b: readonly [number, number] = [c.x + 40, c.y];
    s.engine.setCoverGuard((x) => x > c.x);
    expect(s.engine.objectPinch.begin(a, b)).toBe(false);
    s.engine.setCoverGuard(null);
    void s.engine.pickColor();
    expect(s.engine.objectPinch.begin(a, b)).toBe(false);
  });

  it("OH49 relief importé (pas un solide) : le glisser le déplace, aucune orbite (GC2)", () => {
    const s = solo(false);
    const c = s.mid();
    const b0 = s.box();
    s.engine.sink.begin(1, "select", [c]);
    s.engine.sink.extend(1, [right(c, 60)], []);
    s.engine.sink.close(1, "end");
    expect(s.orbits).toHaveLength(0);
    expect(s.box()?.x0).toBeGreaterThan(b0?.x0 ?? 0);
  });

  it("OH49 → → : `yaw` +15° puis +30° en deux appels, une étape chacun ; ↑ : `pitch` −15°", () => {
    const s = solo();
    s.pick();
    s.engine.key(key("ArrowRight"));
    s.engine.key(key("ArrowRight"));
    expect(s.views.map((w) => w.v.yaw)).toEqual([expect.closeTo(0.5 + 15 * DEG, 6), expect.closeTo(0.5 + 30 * DEG, 6)]);
    expect(s.views.every((w) => w.id === s.m())).toBe(true);
    s.engine.key(key("ArrowUp"));
    expect(s.views.at(-1)?.v.pitch).toBeCloseTo(0.3 - 15 * DEG, 6);
    expect(s.views.at(-1)?.v.yaw).toBeCloseTo(0.5 + 30 * DEG, 6);
  });

  it("OH49 ↓ ×7 depuis 20° : borné à 85° ; ← depuis −170° : 175°", () => {
    const s = solo(true, { yaw: -170 * DEG, pitch: 20 * DEG });
    s.pick();
    for (let i = 0; i < 7; i++) s.engine.key(key("ArrowDown"));
    expect(s.yawPitch()[1]).toBeCloseTo(85 * DEG, 6);
    s.engine.key(key("ArrowLeft"));
    expect(s.yawPitch()[0]).toBeCloseTo(175 * DEG, 6);
  });

  it("OH49 + : taille × 1,25 autour du centre (Transform, une étape) ; − : ÷ 1,25 ; au plafond : aucune étape", () => {
    const s = solo();
    s.pick();
    const b0 = s.box();
    const w0 = (b0?.x1 ?? 0) - (b0?.x0 ?? 0);
    const cx0 = ((b0?.x0 ?? 0) + (b0?.x1 ?? 0)) / 2;
    expect(s.engine.key(key("+"))).toBe(true);
    const b1 = s.box();
    expect((b1?.x1 ?? 0) - (b1?.x0 ?? 0)).toBeCloseTo(w0 * 1.25, 3);
    expect(((b1?.x0 ?? 0) + (b1?.x1 ?? 0)) / 2).toBeCloseTo(cx0, 3);
    s.engine.undo();
    expect(s.box()).toEqual(b0);
    expect(s.engine.key(key("-"))).toBe(true);
    const b2 = s.box();
    expect((b2?.x1 ?? 0) - (b2?.x0 ?? 0)).toBeCloseTo(w0 / 1.25, 3);
    const big = solo(true, { w: 1600 });
    big.pick();
    const v = big.doc.version();
    expect(big.engine.key(key("+"))).toBe(true);
    expect(big.doc.version()).toBe(v);
    expect(big.engine.state().tool).toBe("select");
  });

  it("OH49 0 : revenir de face, la Gomme n'est pas choisie ; Maj+→ : déplacé de 5", () => {
    const s = solo();
    s.pick();
    const b0 = s.box();
    expect(s.engine.key(key("0"))).toBe(true);
    expect(s.views.at(-1)?.v).toEqual({ yaw: 0, pitch: 0 });
    expect(s.engine.state().tool).toBe("select");
    s.engine.key(key("ArrowRight", { shiftKey: true }));
    expect(s.box()?.x0).toBeCloseTo((b0?.x0 ?? 0) + 5, 6);
    expect(s.views).toHaveLength(1);
  });

  it("OH49 → → → rapides, vue écrite plus tard (session) : chaque appui part de la dernière vue demandée", () => {
    const s = solo(true, {}, true);
    s.pick();
    s.engine.key(key("ArrowRight"));
    s.engine.key(key("ArrowRight"));
    s.engine.key(key("ArrowRight"));
    expect(s.views.map((w) => w.v.yaw)).toEqual([0.5 + 15 * DEG, 0.5 + 30 * DEG, 0.5 + 45 * DEG].map((y) => expect.closeTo(y, 6)));
    // La première écrite, les deux autres pas encore : l'appui suivant part toujours de la dernière demandée.
    s.flush(1);
    s.engine.key(key("ArrowRight"));
    expect(s.views.at(-1)?.v.yaw).toBeCloseTo(0.5 + 60 * DEG, 6);
    s.flush();
    expect(s.yawPitch()[0]).toBeCloseTo(0.5 + 60 * DEG, 6);
    s.engine.key(key("ArrowUp"));
    expect(s.views.at(-1)?.v).toEqual({ yaw: expect.closeTo(0.5 + 60 * DEG, 6), pitch: expect.closeTo(0.3 - 15 * DEG, 6) });
  });

  it("OH49 0 d'un clavier AZERTY (Maj+à, `Digit0`) ou du pavé numérique : revenir de face, sans la Gomme", () => {
    for (const k of [key("0", { shiftKey: true, code: "Digit0" }), key("à", { code: "Digit0" }), key("0", { code: "Numpad0" })]) {
      const s = solo();
      s.pick();
      expect(s.engine.key(k)).toBe(true);
      expect(s.views.at(-1)?.v).toEqual({ yaw: 0, pitch: 0 });
      expect(s.engine.state().tool).toBe("select");
    }
    const s = solo(false);
    s.pick();
    s.engine.key(key("à", { code: "Digit0" }));
    expect(s.views).toHaveLength(0);
  });

  it("OH49 un toucher après un glisser relâché avant l'orbite ne la fait pas ouvrir", () => {
    const s = solo();
    const c = s.mid();
    s.engine.sink.begin(1, "select", [c]);
    s.engine.sink.extend(1, [right(c, 60)], []);
    s.engine.sink.close(1, "end");
    s.engine.sink.begin(2, "select", [c]);
    s.engine.sink.close(2, "end");
    expect(s.engine.orbitModel(s.m(), { view: { yaw: 0.5, pitch: 0.3 }, onView: () => {}, onCommit: () => {} })).toBeNull();
    expect(s.engine.gesturesToTools()).toBe(true);
  });

  it("OH49 sans solide choisi seul : 0 choisit la Gomme, → déplace de 1, aucune vue écrite", () => {
    const s = solo(false);
    s.pick();
    const b0 = s.box();
    s.engine.key(key("ArrowRight"));
    expect(s.box()?.x0).toBeCloseTo((b0?.x0 ?? 0) + 1, 6);
    s.engine.key(key("0"));
    expect(s.engine.state().tool).toBe("eraser");
    expect(s.views).toHaveLength(0);
  });
});

describe("OH16 S2 clavier", () => {
  it("OH16 S2 clavier : Maj+N choisit la Note ; Entrée : une note au centre, outil Texte ouvert sur elle ; Échap : outil Sélection, note choisie ; Ctrl+Z retire le texte puis la note", () => {
    const doc = realCore.blank();
    const log: string[] = [];
    let tctx: ToolContext | undefined;
    const tools: ToolFactories = {
      pen: (ctx) => fakeTool("pen", [], ctx),
      eraser: (ctx) => createEraserTool(ctx),
      select: (ctx) => createSelectTool(ctx),
      note: (ctx, style) => createNoteTool(ctx, style),
      text: (ctx) => {
        tctx = ctx;
        const t = fakeTextTool(ctx, log).tool;
        // L'écriture réelle pose le texte de la forme ; ici, une étape de texte en place du clavier.
        return { ...t, openLabel: (id) => (log.push(`text.openLabel ${id}`), ctx.run({ type: "SetShapeLabel", id, label: "Bonjour" }), true) };
      },
    };
    const engine = createEngine({ doc, renderer: new FakeRenderer(), frames: new Frames(), tools });
    engine.resize(1280, 720, 1);
    const page = engine.state().page;
    expect(engine.key(key("N", { shiftKey: true }))).toBe(true);
    expect(engine.state().tool).toBe("sticky-note");
    expect(engine.key(key("Enter"))).toBe(true);
    const ids = doc.elementIds(page);
    expect(ids).toHaveLength(1);
    const id = ids[0] ?? "";
    const v = doc.element(id);
    expect(v?.kind === "shape" && v.shape.shape === "rect" && v.shape.fill === "#fef08a").toBe(true);
    expect(log).toEqual([`text.openLabel ${id}`]);
    expect(engine.state().tool).toBe("text");
    tctx?.labelDone?.(id);
    expect(engine.state().tool).toBe("select");
    expect(engine.state().selection).toEqual([id]);
    engine.undo();
    expect(doc.elementIds(page)).toEqual([id]);
    engine.undo();
    expect(doc.elementIds(page)).toEqual([]);
  });
});

describe("OH16 note choisie : changer de teinte", () => {
  it("OH16 : setItemStyle({ noteColor }) sur une note choisie : fond et trait du couple, une étape d'annulation ; une note reste une note", () => {
    const doc = realCore.blank();
    const engine = createEngine({ doc, renderer: new FakeRenderer(), frames: new Frames(), tools: { pen: createPenTool, eraser: (ctx) => createEraserTool(ctx), select: (ctx) => createSelectTool(ctx) } });
    engine.resize(1280, 720, 1);
    const page = engine.state().page;
    const mk = (x0: number): string => doc.apply({ type: "AddShape", page, shape: "rect", x0, y0: 0, x1: x0 + 200, y1: 200, style: { color: "#713f12", width: 2 }, fill: "#fef08a" }).ids[0] ?? "";
    const [a, b] = [mk(0), mk(300)];
    const plain = doc.apply({ type: "AddShape", page, shape: "rect", x0: 600, y0: 0, x1: 800, y1: 200, style: { color: "#000000", width: 2 }, fill: null }).ids[0] ?? "";
    engine.setTool("select");
    engine.select([a, b]);
    const read = (id: string) => { const v = doc.element(id); return v?.kind === "shape" ? [v.shape.fill, v.style.color] : null; };
    engine.setItemStyle({ noteColor: "rose" });
    expect(read(a)).toEqual(["#fecdd3", "#881337"]);
    expect(read(b)).toEqual(["#fecdd3", "#881337"]);
    engine.undo();
    expect(read(a)).toEqual(["#fef08a", "#713f12"]);
    expect(read(b)).toEqual(["#fef08a", "#713f12"]);
    engine.select([a, plain]);
    engine.setItemStyle({ noteColor: "vert" });
    expect(read(plain)).toEqual([null, "#000000"]);
  });
});

describe("OJ81 : trait écrit, scène peinte seulement pour lui", () => {
  it("un trait écrit au relâché : Change d'un seul id neuf, rien de retiré ni d'entier (contrat de `appendStrokes`)", () => {
    const { engine, renderer, frames } = setup();
    engine.setTool("pen");
    engine.sink.begin(1, "pen", [sample], "pen");
    frames.tick();
    engine.sink.close(1, "end");
    const c = renderer.changes.at(-1);
    expect(c?.ids.length).toBe(1);
    expect(c?.removed).toEqual([]);
    expect(c?.full).toBe(false);
    expect(renderer.repaints).toBe(0);
  });

  it("redraw (bitmap, tuile, média arrivés) : la prochaine scène est entière", () => {
    const { engine, renderer } = setup();
    engine.redraw();
    expect(renderer.repaints).toBe(1);
  });

  it("OS73 · redrawMedia (image d'un lecteur) : repaintMedia seul, une scène, la loupe avertie", () => {
    const { engine, renderer, frames } = setup();
    const redrawn = vi.fn();
    engine.onRedraw(redrawn);
    frames.tick();
    const scenes = renderer.scenes.length;
    engine.redrawMedia();
    frames.tick();
    expect(renderer.mediaRepaints).toBe(1);
    expect(renderer.repaints).toBe(0);
    expect(renderer.scenes.length).toBe(scenes + 1);
    expect(redrawn).toHaveBeenCalledTimes(1);
  });
});

describe("OK16 · diagramme lié à un tableau (M16, DA-2)", () => {
  function chartSetup() {
    const doc0 = realCore.blank();
    const assets = createAssetStore();
    let pngs = 0;
    const charts = createChartLinks({ doc: doc0, assets, png: (spec) => { pngs++; return new TextEncoder().encode(JSON.stringify(spec)); } });
    const doc = doc0;
    const frames = new Frames();
    const engine = createEngine({ doc, renderer: new FakeRenderer(), frames, tools: { pen: (ctx) => fakeTool("pen", [], ctx), eraser: (ctx) => fakeTool("eraser", [], ctx), select: (ctx) => createSelectTool(ctx) }, charts });
    engine.resize(1280, 720, 1);
    const page = engine.state().page;
    const table = engine.run({ type: "AddTable", page, x: 100, y: 200, cols: 2, rows: 3, colWidth: 100, rowHeight: 40, color: "#000000", size: 16 })?.ids[0] ?? "";
    const el = doc.element(table);
    const t = el?.kind === "table" ? el.table : null;
    const cell = (r: number, c: number, content: string) => engine.run({ type: "SetTableCell", id: table, row: t!.rows[r]!.id, col: t!.cols[c]!.id, content });
    [["Couleur", "Élèves"], ["Rouge", "5"], ["Bleu", "8"]].forEach((line, r) => line.forEach((text, c) => cell(r, c, text)));
    const chartIds = () => doc.elementIds(page).filter((id) => doc.element(id)?.kind === "image");
    const specOf = (id: string) => {
      const e = doc.element(id);
      return e?.kind === "image" ? charts.peek(e.image.asset) : undefined;
    };
    return { doc, engine, page, table, cell, chartIds, specOf, pngs: () => pngs };
  }

  it("tableau choisi seul : selectionTable ; « Diagramme » pose des barres à droite, choisies", () => {
    const { engine, table, chartIds, specOf, doc } = chartSetup();
    engine.select([table]);
    expect(engine.state().selection).toEqual([table]);
    expect(engine.state().selectionTable).toBe(table);
    expect(engine.makeChart()).toBe(true);
    const [id] = chartIds();
    expect(specOf(id!)).toMatchObject({ table, type: "barres", titre: "Élèves", noms: ["Rouge", "Bleu"], valeurs: [5, 8] });
    expect(engine.state().selection).toEqual([id]);
    expect(engine.state().selectionChart).toEqual({ id, type: "barres" });
    expect(engine.state().selectionImage).toBeNull();
    const e = doc.element(id!);
    expect(e?.transform[4]).toBe(100 + 200 + 24);
    expect(e?.transform[5]).toBe(200);
  });

  it("changer un nombre : le diagramme suit dans la même étape ; Ctrl+Z ramène les deux, Rétablir aussi", () => {
    const { engine, table, cell, chartIds, specOf } = chartSetup();
    engine.select([table]);
    engine.makeChart();
    cell(2, 1, "12");
    expect(chartIds()).toHaveLength(1);
    expect(specOf(chartIds()[0]!)?.valeurs).toEqual([5, 12]);
    engine.undo();
    expect(specOf(chartIds()[0]!)?.valeurs).toEqual([5, 8]);
    engine.undo();
    expect(chartIds()).toHaveLength(0);
    engine.redo();
    engine.redo();
    expect(specOf(chartIds()[0]!)?.valeurs).toEqual([5, 12]);
  });

  it("le diagramme suivi garde son id, son groupe et son aspect (relecture, constat 1) ; le pot ne le repeint pas", () => {
    const { engine, table, cell, chartIds, specOf, doc } = chartSetup();
    engine.select([table]);
    engine.makeChart();
    const id = chartIds()[0]!;
    engine.run({ type: "Group", ids: [table, id] });
    engine.run({ type: "SetStyle", ids: [id], patch: { opacity: 50 } } as unknown as Command);
    const group = doc.element(id)?.group;
    cell(2, 1, "12");
    expect(chartIds()).toEqual([id]);
    expect(specOf(id)?.valeurs).toEqual([5, 12]);
    expect(doc.element(id)?.group).toEqual(group);
    expect(doc.element(id)?.look).toMatchObject({ opacity: 50 });
  });

  it("écriture sans effet sur les nombres (déplacer le tableau) : aucun nouveau PNG", () => {
    const { engine, table, chartIds, pngs } = chartSetup();
    engine.select([table]);
    engine.makeChart();
    const id = chartIds()[0];
    const before = pngs();
    engine.run({ type: "Transform", ids: [table], matrix: [1, 0, 0, 1, 10, 0] } as unknown as Command);
    expect(pngs()).toBe(before);
    expect(chartIds()[0]).toBe(id);
  });

  it("Camembert : même place, une étape ; tableau effacé : le diagramme reste, figé", () => {
    const { engine, table, chartIds, specOf, doc, cell } = chartSetup();
    engine.select([table]);
    engine.makeChart();
    const first = chartIds()[0]!;
    const m = doc.element(first)?.transform;
    expect(engine.setChartType("camembert")).toBe(true);
    const second = chartIds()[0]!;
    expect(specOf(second)?.type).toBe("camembert");
    expect(doc.element(second)?.transform).toEqual(m);
    expect(engine.state().selectionChart).toEqual({ id: second, type: "camembert" });
    engine.undo();
    expect(specOf(chartIds()[0]!)?.type).toBe("barres");
    engine.run({ type: "Delete", ids: [table] });
    expect(chartIds()).toHaveLength(1);
    expect(() => cell(1, 1, "3")).not.toThrow();
  });
});

describe("OS15 (E1-6, E1-7)", () => {
  const boot = (extra: Partial<Parameters<typeof createEngine>[0]> = {}) => {
    const doc = realCore.blank();
    const frames = new Frames();
    const engine = createEngine({ doc, renderer: new FakeRenderer(), frames, tools: { pen: (ctx) => fakeTool("pen", [], ctx), eraser: (ctx) => fakeTool("eraser", [], ctx) }, ...extra });
    return { doc, engine, frames, page: engine.state().page };
  };

  it("E1-6 : un suivi refusé par le cœur laisse l'écriture réussie : pas de null, pas d'erreur", () => {
    const follow = () => [{ type: "SetShapeLabel", id: "absent", label: "x" } as Command];
    const { doc, engine, page } = boot({ curves: { follow } });
    const c = engine.run({ type: "CommitStroke", page, points: new Float32Array([10, 10, 0.5, 20, 20, 0.5]), style: PEN });
    expect(c?.ids).toHaveLength(1);
    expect(engine.state().error).toBeNull();
    expect(doc.elementIds(page)).toHaveLength(1);
  });

  it("E1-6 : suivi à deux commandes, la seconde refusée : un seul annuler défait le tout, rétablir le refait", () => {
    let page = "";
    const follow = () => [
      { type: "CommitStroke", page, points: new Float32Array([30, 30, 0.5, 40, 40, 0.5]), style: PEN } as Command,
      { type: "SetShapeLabel", id: "absent", label: "x" } as Command,
    ];
    const booted = boot({ curves: { follow } });
    const { doc, engine } = booted;
    page = booted.page;
    const c = engine.run({ type: "CommitStroke", page, points: new Float32Array([10, 10, 0.5, 20, 20, 0.5]), style: PEN });
    expect(c).not.toBeNull();
    expect(engine.state().error).toBeNull();
    expect(doc.elementIds(page)).toHaveLength(2);
    engine.undo();
    expect(doc.elementIds(page)).toHaveLength(0);
    engine.redo();
    expect(doc.elementIds(page)).toHaveLength(2);
  });

  it("E1-7 : dispose rend les abonnements (web, diagrammes, redessin) et la pipette", async () => {
    const off: string[] = [];
    const web = { peek: () => undefined, load: async () => null, onChange: () => () => void off.push("web") };
    const charts = { onChange: () => () => void off.push("charts"), follow: () => [] };
    const { engine } = boot({ web: web as never, charts: charts as never });
    const redrawn = vi.fn();
    engine.onRedraw(redrawn);
    const picked = engine.pickColor();
    engine.dispose();
    expect(off.sort()).toEqual(["charts", "web"]);
    expect(await picked).toBeNull();
    engine.redraw();
    expect(redrawn).not.toHaveBeenCalled();
  });
});

describe("OS13 (U1-5) : onWrite", () => {
  it("annonce les pages de chaque écriture, page non montrée comprise ; annuler annonce « full »", () => {
    const { doc, engine } = setup();
    engine.addPage();
    const pages = doc.pageIds();
    const seen: Change[] = [];
    const stop = engine.onWrite((c) => seen.push(c));
    const from = engine.state().page;
    const level = { kind: "squares", spacingX: 40, spacingY: 40, originX: 0, originY: 0, color: "#94a3b8", line: "solid", lineWidth: 1, snap: true, visible: true } as const;
    engine.run({ type: "ApplyGrid", pages, grid: { visible: true, snap: true, above: false, levels: [level] }, newPages: false, from });
    const style = { kind: "pen", color: "#000000", width: 2, opacity: 1 } as never;
    const id = engine.run({ type: "AddShape", page: pages[0]!, shape: "rect", x0: 0, y0: 0, x1: 10, y1: 10, style, fill: null } as never)?.ids[0]!;
    engine.run({ type: "Delete", ids: [id] });
    engine.undo();
    expect(seen.map((c) => c.full)).toEqual([false, false, false, true]);
    expect(seen[0]!.pages).toEqual(expect.arrayContaining([...pages]));
    expect(seen[1]!.pages).toEqual([pages[0]]);
    expect(seen[2]!.pages).toEqual([pages[0]]);
    stop();
    engine.redo();
    expect(seen).toHaveLength(4);
  });
});

describe("OT35 (S3) : surligneur", () => {
  it("un trait ordinaire, large et transparent, enregistré puis relu ; aucun champ neuf", () => {
    const doc = realCore.blank();
    const engine = createEngine({ doc, renderer: new FakeRenderer(), frames: new Frames(), tools: { pen: createPenTool, eraser: (ctx) => createEraserTool(ctx) } });
    engine.resize(1280, 720, 1);
    engine.setItemStyle({ color: "#dc2626", width: 2, highlightColor: "#f472b6" });
    engine.setTool("highlighter");
    expect(engine.state().tool).toBe("highlighter");
    engine.sink.begin(1, "highlighter", [{ ...sample, x: 200, y: 200 }]);
    engine.sink.extend(1, [{ ...sample, x: 400, y: 210 }], []);
    engine.sink.close(1, "end");
    const id = doc.elementIds(engine.state().page)[0]!;
    const el = doc.element(id)!;
    expect(el).toMatchObject({ kind: "stroke", style: { color: "#f472b6", width: 40 }, look: { opacity: 40, variability: "constant" } });
    expect(Object.keys(el.look ?? {}).sort()).toEqual(["opacity", "variability"]);
    expect(engine.itemStyle()).toMatchObject({ color: "#dc2626", width: 2 });
  });
});

describe("OT73 moteur : deux doigts en Sélection, outil temporaire", () => {
  function board() {
    const doc = realCore.blank();
    const frames = new Frames();
    const renderer = new FakeRenderer();
    const engine = createEngine({ doc, renderer, frames, tools: { pen: (ctx) => fakeTool("pen", [], ctx), eraser: (ctx) => fakeTool("eraser", [], ctx), select: (ctx) => createSelectTool(ctx) } });
    engine.resize(1280, 720, 1);
    const page = engine.state().page;
    const rect = (x: number, y: number, w = 200, h = 200): string => doc.apply({ type: "AddShape", page, shape: "rect", x0: x, y0: y, x1: x + w, y1: y + h, style: PEN, fill: "#facc15" }).ids[0]!;
    const px = (x: number, y: number): [number, number] => [...worldToScreen(engine.camera(), x, y)];
    const at = (x: number, y: number): InputSample => ({ ...sample, x: px(x, y)[0], y: px(x, y)[1] });
    engine.setTool("select");
    /** Un doigt de la Sélection va de `a` à `b`, puis un second se pose en `c` (comme le routeur : question, abandon, deux doigts). */
    const joined = (a: [number, number], b: [number, number], c: [number, number], late = true): boolean | null => {
      engine.sink.begin(1, "select", [at(...a)], "touch");
      engine.sink.extend(1, [at(...b)], []);
      if (!engine.objectPinch.yields!(1, px(...c), late)) return null;
      engine.sink.close(1, "abort");
      return engine.objectPinch.begin(px(...b), px(...c));
    };
    const ghost = (): Matrix6 => { frames.tick(); return renderer.overlays.at(-1)!.ghosts[0]!.matrix as Matrix6; };
    return { doc, engine, rect, px, joined, ghost, page };
  }
  type Matrix6 = [number, number, number, number, number, number];

  it("l'objet manié est choisi, même sans avoir bougé ; un seul annuler ; geste abandonné : la sélection d'avant", () => {
    const s = board();
    const [a, b] = [s.rect(400, 300), s.rect(1200, 300)];
    s.engine.select([b]);
    expect(s.engine.objectPinch.begin(s.px(450, 400), s.px(550, 400))).toBe(true);
    s.engine.objectPinch.end(false);
    expect(s.engine.state().selection).toEqual([b]);
    s.engine.objectPinch.begin(s.px(450, 400), s.px(550, 400));
    s.engine.objectPinch.end(true);
    expect(s.engine.state().selection).toEqual([a]);
    const v = s.doc.element(a)!.transform;
    s.engine.objectPinch.begin(s.px(450, 400), s.px(550, 400));
    s.engine.objectPinch.move(s.px(500, 450), s.px(500, 650));
    s.engine.objectPinch.end(true);
    expect(s.doc.element(a)!.transform).not.toEqual(v);
    s.engine.undo();
    expect(s.doc.element(a)!.transform).toEqual(v);
  });
  it("un autre outil : la page garde le geste sur une forme", () => {
    const s = board();
    s.rect(400, 300);
    s.engine.setTool("pen");
    expect(s.engine.objectPinch.begin(s.px(450, 400), s.px(550, 400))).toBe(false);
  });
  it("second doigt tardif près de l'objet tiré : il reste sous le doigt, sans saut ; loin, le geste ne cède pas", () => {
    const s = board();
    s.rect(400, 300);
    expect(s.joined([450, 350], [650, 380], [720, 380])).toBe(true);
    const m = s.ghost();
    expect([m[0], Math.round(m[4]), Math.round(m[5])]).toEqual([1, 200, 30]);
    s.engine.objectPinch.end(false);
    expect(s.joined([450, 350], [650, 380], [1500, 900])).toBeNull();
    s.engine.sink.close(1, "end");
  });
  it("cadre de sélection commencé : la page, même si le second doigt touche un objet ; doigt posé sans bouger : l'objet", () => {
    const s = board();
    s.rect(400, 300);
    expect(s.joined([380, 700], [390, 480], [450, 480])).toBe(false);
    expect(s.joined([390, 400], [390, 400], [450, 400])).toBe(true);
    s.engine.objectPinch.end(false);
  });
  it("une poignée tirée garde le doigt tardif pour Maj", () => {
    const s = board();
    s.engine.select([s.rect(400, 300)]);
    expect(s.joined([601, 501], [650, 560], [500, 400])).toBeNull();
  });
  it("après un geste tardif, deux doigts posés sans que la Sélection ait tenu quoi que ce soit (stylet vu) repartent de zéro", () => {
    const s = board();
    const a = s.rect(400, 300);
    expect(s.joined([380, 700], [390, 480], [450, 480])).toBe(false); // cadre commencé : la page
    expect(s.engine.objectPinch.begin(s.px(450, 400), s.px(550, 400))).toBe(true);
    s.engine.objectPinch.end(false);
    expect(s.joined([450, 350], [650, 380], [720, 380])).toBe(true);
    s.engine.objectPinch.end(false);
    const at = s.doc.element(a)!.transform;
    expect(s.engine.objectPinch.begin(s.px(450, 400), s.px(550, 400))).toBe(true);
    s.engine.objectPinch.end(true);
    expect(s.doc.element(a)!.transform).toEqual(at);
  });
  it("objet tiré par sa poignée « Déplacer » : le second doigt ne le fait pas revenir en arrière", () => {
    const s = board();
    const a = s.rect(400, 300);
    s.doc.apply({ type: "SetStyle", ids: [a], patch: { dragCopy: true } });
    s.engine.select([a]);
    const z = s.engine.camera().zoom;
    const [hx, hy] = moveHandlePoint(s.doc.bounds([a])!, z);
    expect(s.joined([hx, hy], [hx + 200, hy], [830, 400])).toBeNull();
    s.engine.sink.close(1, "end");
    expect(s.doc.bounds([a])!.x0).toBeCloseTo(598, 0);
    s.engine.undo();
    s.engine.select([a]);
    expect(s.joined([hx, hy], [hx + 200, hy], [700, 400])).toBe(true); // second doigt sur l'objet : pris où il est
    expect(Math.round(s.ghost()[4])).toBe(200);
    s.engine.objectPinch.end(false);
  });
  it("une flèche liée à un texte choisi avec elle garde sa liaison quand tout tourne", () => {
    const s = board();
    const box = s.rect(400, 300);
    const text = s.doc.apply({ type: "SetText", page: s.page, id: null, x: 900, y: 380, content: "Mot", size: 32, color: "#000000", boxWidth: 120, boxHeight: 40 }).ids[0]!;
    const arrow = s.doc.apply({ type: "AddShape", page: s.page, shape: "arrow", x0: 600, y0: 400, x1: 900, y1: 400, style: PEN, fill: null, start: { id: box, fx: 1, fy: 0.5 }, end: { id: text, fx: 0, fy: 0.5 } } as unknown as Command).ids[0]!;
    const ends = (): unknown[] => { const v = s.doc.element(arrow)!; return v.kind === "shape" ? [v.shape.start?.id, v.shape.end?.id] : []; };
    const before = ends();
    s.engine.select([box, text, arrow]);
    s.engine.objectPinch.begin(s.px(450, 400), s.px(550, 400));
    s.engine.objectPinch.move(s.px(500, 350), s.px(500, 450));
    s.engine.objectPinch.end(true);
    expect(before).toEqual([box, text]);
    expect(ends()).toEqual(before);
  });
  it("outil temporaire : publié après 120 ms, retiré tout de suite, jamais pour un toucher bref ; `tool` ne change pas", () => {
    vi.useFakeTimers();
    const s = board();
    s.engine.setTool("pen");
    const seen: unknown[] = [];
    s.engine.onState((e) => seen.push([e.tool, e.acting]));
    s.engine.setActing("hand");
    vi.advanceTimersByTime(ACTING_MS - 1);
    s.engine.setActing(null);
    vi.advanceTimersByTime(1000);
    expect(seen).toEqual([]);
    s.engine.setActing("eraser");
    vi.advanceTimersByTime(ACTING_MS);
    s.engine.setActing(null);
    expect(seen).toEqual([["pen", "eraser"], ["pen", null]]);
    vi.useRealTimers();
  });
});
