import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it, vi } from "vitest";
import { RoughGenerator } from "roughjs/bin/generator";
import type { Bounds, CoreDocument, ElementView, MediaData, Model3dData, GridInput, GridLevel, GridView, ImageElement, TableData, TableElement, TextElement } from "../../core/api";
import { NO_CHANGE } from "../../core/api";
import type { FaceKey } from "../../core/fonts";
import { realCore } from "../../test-support/real-core";
import { orientMatrix } from "../../core/image-params";
import { arrowWings } from "../../core/shapes";
import { catmullRom } from "../../core/shapes";
import { IDENTITY, type Camera } from "../camera";
import { PAGE_BACKGROUND, SURROUND_COLOR, visibleGridRect } from "../page";
import { AUDIO_CARD_FILL, AUDIO_CARD_LABEL, BACKDROP_PLACEHOLDER, MEDIA_BADGE_FILL, MEDIA_PROGRESS_COLOR, BACKDROP_UNREADABLE_LABEL, CROP_VEIL, Canvas2DRenderer, createCanvas2DRenderer, exportPainterOptions, arrowhead, paintCellTexts, paintText, HANDLE_FILL, MODEL3D_CARD_LABEL, paintShape, paintGradient, traceShape, PLACEHOLDER_FILL, SELECTION_COLOR, traceRings, tracePolygons, UNKNOWN_LABEL, FRAME_EDGE, FRAME_PICKED, FRAME_NAME_COLOR, FRAME_CLASH, FRAME_NAME_FONT, FRAME_MASK } from "./canvas2d";
import { decodeGradient } from "../../core/gradient";
import { cellTextFrame } from "../table-geom";
import { layoutRich, offsetAt, TEXT_FONT_FAMILY, type RichLine } from "../text-layout";
import { asCtx, FakeCtx } from "./fake-ctx";
import { TRACE_RING_COLOR } from "./trace-paint";
import { MIN_DOT_PX, MIN_GRID_PX, paintGrid } from "./grid-paint";
import { headWings } from "./sketch";
import type { ImageSource } from "./image-cache";
import type { MediaFrames } from "./media-frames";
import type { ModelFrames } from "./model-frames";
import { EMPTY_OVERLAY } from "./overlay";
import { cellTextBoxes } from "./table-paint";
import type { BackdropPainter, BackdropState, SceneSource } from "./renderer";

class FakePath {
  moves = 0;
  lines = 0;
  closes = 0;
  moveTo(): void { this.moves++; }
  lineTo(): void { this.lines++; }
  closePath(): void { this.closes++; }
}

const square = new Float32Array([0, 0, 10, 0, 10, 10, 0, 10]);

function make(outlines: Record<string, Float32Array | null>) {
  const calls: string[] = [];
  const src: SceneSource = {
    element: (id) =>
      id in outlines
        ? { id, kind: "stroke", transform: [1, 0, 0, 1, 5, 6], style: { color: "#000000", width: 4 } }
        : null,
    outline: (id) => {
      calls.push(id);
      return outlines[id] ?? null;
    },
  };
  const scene = new FakeCtx();
  const live = new FakeCtx();
  const r = new Canvas2DRenderer(asCtx(scene), asCtx(live), src, { makePath: () => new FakePath() as unknown as Path2D });
  return { r, scene, live, calls, src };
}

describe("Canvas2DRenderer (D19, DA2)", () => {
  it("resize : tampons au devicePixelRatio, échelle exacte tampon / CSS", () => {
    const { r, scene, live } = make({});
    r.resize(1001, 500, 1.5);
    expect([scene.canvas.width, scene.canvas.height, live.canvas.width, live.canvas.height]).toEqual([1502, 750, 1502, 750]);
    r.drawScene({ id: "p", elementIds: [] }, IDENTITY, new Set());
    expect(scene.log).toContain(`setTransform ${+(1502 / 1001).toFixed(4)},0,0,1.5,0,0`);
  });

  it("drawScene : pourtour, page blanche, un remplissage par élément à sa transformation", () => {
    const { r, scene } = make({ a: square, b: square });
    r.resize(100, 100, 1);
    r.drawScene({ id: "p", elementIds: ["a", "b"] }, IDENTITY, new Set());
    expect(scene.log.filter((l) => l.startsWith("fillRect"))).toEqual([`fillRect ${SURROUND_COLOR}`, `fillRect ${PAGE_BACKGROUND}`]);
    expect(scene.log.filter((l) => l.startsWith("fill "))).toEqual(["fill #000000", "fill #000000"]);
    expect(scene.log).toContain("transform 1,0,0,1,5,6");
  });

  it("page dessinée jusqu'au bas de la vue", () => {
    // DA4 : la page s'arrête à son cadre ; un cadre plus haut que la vue (6000) est peint jusqu'au bas de la vue, recoupé.
    const { r, scene } = make({});
    r.resize(800, 600, 1);
    r.drawScene({ id: "p", elementIds: [], height: 6000 }, { zoom: 1, tx: 0, ty: -5000 }, new Set());
    const fills = scene.log.filter((l) => l.startsWith("fillRect"));
    expect(scene.rects[fills.indexOf(`fillRect ${PAGE_BACKGROUND}`)]).toEqual([0, 5000, 800, 600]);
  });

  it("drawScene : les éléments masqués (aperçu D38) ne sont pas dessinés", () => {
    const { r, scene } = make({ a: square, b: square });
    r.drawScene({ id: "p", elementIds: ["a", "b"] }, IDENTITY, new Set(["a"]));
    expect(scene.log.filter((l) => l.startsWith("fill "))).toEqual(["fill #000000"]);
  });

  it("Path2D en cache par id, invalidé par Change", () => {
    const { r, calls } = make({ a: square, b: square });
    const page = { id: "p", elementIds: ["a", "b"] };
    r.drawScene(page, IDENTITY, new Set());
    r.drawScene(page, IDENTITY, new Set());
    expect(calls).toEqual(["a", "b"]);
    r.invalidate({ pages: [], ids: ["a"], removed: [], full: false, version: 2 });
    r.drawScene(page, IDENTITY, new Set());
    expect(calls).toEqual(["a", "b", "a"]);
    r.invalidate({ pages: [], ids: [], removed: [], full: true, version: 3 });
    r.drawScene(page, IDENTITY, new Set());
    expect(calls).toEqual(["a", "b", "a", "a", "b"]);
  });

  it("élément sans contour ou inconnu : ignoré sans erreur", () => {
    const { r, scene } = make({ a: null });
    r.drawScene({ id: "p", elementIds: ["a", "inconnu"] }, IDENTITY, new Set());
    expect(scene.log.filter((l) => l.startsWith("fill "))).toEqual([]);
  });

  it("tracePolygons : une paire NaN sépare deux polygones", () => {
    const p = new FakePath();
    tracePolygons(p, new Float32Array([0, 0, 1, 0, 1, 1, Number.NaN, Number.NaN, 5, 5, 6, 5, 6, 6]));
    expect([p.moves, p.lines, p.closes]).toEqual([2, 4, 2]);
  });

  it("drawLive : efface, puis trait vif rempli, sans queue tracée à part (OF44)", () => {
    const { r, live } = make({});
    r.resize(100, 100, 1);
    r.drawLive({ strokes: [{ outline: square, color: "#1e40af" }], erasers: [] }, IDENTITY);
    expect(live.log[0]).toBe("setTransform 1,0,0,1,0,0");
    expect(live.log[1]).toBe("clearRect");
    expect(live.log).toContain("fill #1e40af");
    expect(live.log.filter((l) => l.startsWith("stroke"))).toEqual([]);
  });

  it("drawLive sans aperçu : effacé seulement", () => {
    const { r, live } = make({});
    r.drawLive({ strokes: [], erasers: [] }, IDENTITY);
    expect(live.log).toEqual(["setTransform 1,0,0,1,0,0", "clearRect"]);
  });

  it("gomme partielle : fond de page puis pourtour repeints le long du chemin, largeur 2 × (rayon + demi-épaisseur du stylo)", () => {
    const { r, live } = make({});
    r.resize(100, 100, 1);
    r.drawLive({ strokes: [], erasers: [{ path: new Float32Array([0, 0, 50, 50]), radius: 6, mode: "partial" }] }, IDENTITY);
    expect(live.log.filter((l) => l.startsWith("stroke"))).toEqual([`stroke ${PAGE_BACKGROUND} 16`, `stroke ${SURROUND_COLOR} 16`]);
    expect(live.log.filter((l) => l.startsWith("clip"))).toHaveLength(2);
  });

  it("gomme d'objet : rien de peint (les traits touchés sont masqués de la scène)", () => {
    const { r, live } = make({});
    r.drawLive({ strokes: [], erasers: [{ path: new Float32Array([0, 0, 50, 50]), radius: 6, mode: "object" }] }, IDENTITY);
    expect(live.log.filter((l) => l.startsWith("stroke"))).toEqual([]);
  });

  it("createCanvas2DRenderer : scène opaque, interaction en desynchronized", () => {
    const opts: unknown[] = [];
    const canvas = (): HTMLCanvasElement =>
      ({
        getContext: (_type: string, o: unknown) => {
          opts.push(o);
          return asCtx(new FakeCtx());
        },
      }) as unknown as HTMLCanvasElement;
    createCanvas2DRenderer(canvas(), canvas(), make({}).src);
    expect(opts).toEqual([{ alpha: false }, { desynchronized: true }]);
  });

  it("sans canvas d'interaction (null) : drawLive ne fait rien, resize ne touche que la scène", () => {
    const scene = new FakeCtx();
    const r = new Canvas2DRenderer(asCtx(scene), null, { element: () => null, outline: () => null });
    r.resize(100, 50, 2);
    expect(scene.canvas).toEqual({ width: 200, height: 100 });
    expect(() => r.drawLive({ strokes: [], erasers: [] }, IDENTITY)).not.toThrow();
  });
});

const VIEWS: Record<string, ElementView> = {
  a: { id: "a", kind: "stroke", transform: [1, 0, 0, 1, 5, 6], style: { color: "#000000", width: 4 } },
  r: { id: "r", kind: "shape", transform: [1, 0, 0, 1, 10, 20], style: { color: "#1e40af", width: 4 }, shape: { shape: "rect", w: 200, h: 100, fill: null } },
  e: { id: "e", kind: "shape", transform: [1, 0, 0, 1, 0, 0], style: { color: "#1e40af", width: 4 }, shape: { shape: "ellipse", w: 50, h: 30, fill: "#ff0000" } },
  lab: { id: "lab", kind: "shape", transform: [0, 1, -1, 0, 30, 40], style: { color: "#1e40af", width: 4 }, shape: { shape: "rect", w: 200, h: 100, fill: null, label: "Bonjour" } },
  big: { id: "big", kind: "shape", transform: [2, 0, 0, 1, 10, 20], style: { color: "#1e40af", width: 4 }, shape: { shape: "rect", w: 200, h: 100, fill: null, label: "Bonjour" } },
  f: { id: "f", kind: "shape", transform: [1, 0, 0, 1, 0, 0], style: { color: "#1e40af", width: 4 }, shape: { shape: "arrow", w: 100, h: 0, fill: null } },
  t: { id: "t", kind: "text", transform: [1, 0, 0, 1, 0, 0], style: { color: "#000000", width: 0 }, text: { content: "un deux\ntrois", size: 20, boxWidth: 1000, boxHeight: 50, spans: [{ text: "un deux\ntrois", attrs: {} }] } },
};

function makeViews() {
  const src: SceneSource = { element: (id) => VIEWS[id] ?? null, outline: (id) => (id === "a" ? square : null) };
  const scene = new FakeCtx();
  const r = new Canvas2DRenderer(asCtx(scene), asCtx(new FakeCtx()), src, { makePath: () => new FakePath() as unknown as Path2D });
  const after = (marker: string): string[] => scene.log.slice(scene.log.indexOf(marker));
  return { r, scene, after };
}

describe("Canvas2DRenderer — lot 4 (formes, texte, calque)", () => {
  it("forme : rectangle tracé dans son repère, contour à l'épaisseur du style, sans remplissage", () => {
    const { r, after } = makeViews();
    r.drawScene({ id: "p", elementIds: ["r"] }, IDENTITY, new Set());
    const tail = after("transform 1,0,0,1,10,20");
    expect(tail.slice(0, 4)).toEqual(["transform 1,0,0,1,10,20", "beginPath", "rect", "stroke #1e40af 4"]);
    expect(tail.some((l) => l.startsWith("fill "))).toBe(false);
  });

  it("texte de forme : peint dans le repère de la forme, centré, après le contour", () => {
    const { r, scene } = makeViews();
    r.drawScene({ id: "p", elementIds: ["lab"] }, IDENTITY, new Set());
    const i = scene.log.findIndex((l) => l.startsWith("fillText Bonjour"));
    expect(i).toBeGreaterThan(0);
    expect(scene.log.indexOf("transform 0,1,-1,0,30,40")).toBeGreaterThan(-1);
    expect(scene.log.indexOf("transform 0,1,-1,0,30,40")).toBeLessThan(scene.log.indexOf("stroke #1e40af 4"));
    expect(scene.log.indexOf("stroke #1e40af 4")).toBeLessThan(i);
    // C5 (constat 2) : le texte quitte le repère de la forme ; repère de rotation et translation seules, x = 40 + 5.
    expect(scene.log[i - 1]).toMatch(/^transform 0,1,-1,0,-?[\d.]+,45$/);
  });

  it("texte de forme étirée ×2 : posé sans l'échelle de la forme, boîte de 390 en monde (C5, constat 2)", () => {
    const { r, scene } = makeViews();
    r.drawScene({ id: "p", elementIds: ["big"] }, IDENTITY, new Set());
    const i = scene.log.findIndex((l) => l.startsWith("fillText Bonjour"));
    expect(i).toBeGreaterThan(0);
    expect(scene.log[i - 1]).toMatch(/^transform 1,0,0,1,15,/);
    const open = scene.log.lastIndexOf("save", i);
    expect(scene.log.slice(open, i).some((l) => l.startsWith("transform 2,"))).toBe(false);
  });

  it("texte de forme : fantôme noLabel sans fillText", () => {
    const { r, scene } = makeViews();
    r.drawScene({ id: "p", elementIds: [] }, IDENTITY, new Set(), { ghosts: [{ id: "lab", matrix: [1, 0, 0, 1, 0, 0], noLabel: true }], shapes: [], frame: null, handles: false, band: null });
    expect(scene.log.some((l) => l.startsWith("stroke #1e40af"))).toBe(true);
    expect(scene.log.some((l) => l.startsWith("fillText"))).toBe(false);
  });

  it("forme remplie : ellipse, fill de la couleur de remplissage puis stroke", () => {
    const { r, scene } = makeViews();
    r.drawScene({ id: "p", elementIds: ["e"] }, IDENTITY, new Set());
    const i = scene.log.indexOf("ellipse");
    expect(i).toBeGreaterThan(0);
    expect(scene.log.slice(i + 1, i + 3)).toEqual(["fill #ff0000", "stroke #1e40af 4"]);
  });

  it("flèche : segment puis pointe (deux moveTo, trois lineTo)", () => {
    const { r, after } = makeViews();
    r.drawScene({ id: "p", elementIds: ["f"] }, IDENTITY, new Set());
    const tail = after("transform 1,0,0,1,0,0");
    expect(tail.filter((l) => l === "moveTo")).toHaveLength(2);
    expect(tail.filter((l) => l === "lineTo")).toHaveLength(3);
  });

  it("arrowWings : pointe à ±25° derrière la fin, longueur max(12, 3 × épaisseur)", () => {
    const a = (25 * Math.PI) / 180;
    const head = arrowWings(100, 0, 4);
    expect(head).not.toBeNull();
    const [x1, y1, x2, y2] = head ?? [0, 0, 0, 0];
    expect(x1).toBeCloseTo(100 - 12 * Math.cos(a));
    expect(x2).toBeCloseTo(100 - 12 * Math.cos(a));
    expect(Math.abs(y1)).toBeCloseTo(12 * Math.sin(a));
    expect(y2).toBeCloseTo(-y1);
    expect(Math.hypot(100 - (arrowWings(100, 0, 10)?.[0] ?? 0), arrowWings(100, 0, 10)?.[1] ?? 0)).toBeCloseTo(30);
    expect(arrowWings(0, 0, 4)).toBeNull();
  });

  it("texte : une ligne par fillText, interligne 1,25, police à la taille", () => {
    const { r, scene } = makeViews();
    r.drawScene({ id: "p", elementIds: ["t"] }, IDENTITY, new Set());
    expect(scene.log.filter((l) => l.startsWith("fillText"))).toEqual(["fillText un deux 0,0", "fillText trois 0,25"]);
    expect(scene.font).toBe('20px "Atkinson Hyperlegible", system-ui, sans-serif');
  });

  it("OG91 interligne de l'aspect : lignes écartées, cache par clé", () => {
    let look: unknown = undefined;
    const src: SceneSource = { element: (id) => (id === "t" ? ({ ...(VIEWS["t"] as ElementView), ...(look === undefined ? {} : { look }) } as ElementView) : null), outline: () => null };
    const scene = new FakeCtx();
    const r = new Canvas2DRenderer(asCtx(scene), asCtx(new FakeCtx()), src, { makePath: () => new FakePath() as unknown as Path2D });
    const page = { id: "p", elementIds: ["t"] };
    r.drawScene(page, IDENTITY, new Set());
    expect(scene.log.filter((l) => l.startsWith("fillText"))).toEqual(["fillText un deux 0,0", "fillText trois 0,25"]);
    scene.log.length = 0;
    look = { lineHeight: 2, spaceAfter: 0.5 };
    r.drawScene(page, IDENTITY, new Set());
    expect(scene.log.filter((l) => l.startsWith("fillText"))).toEqual(["fillText un deux 0,0", "fillText trois 0,50"]);
  });

  it("calque d'édition : fantômes, formes, cadre, poignées, rectangle", () => {
    const { r, scene } = makeViews();
    r.drawScene({ id: "p", elementIds: [] }, IDENTITY, new Set(), {
      ghosts: [{ id: "a", matrix: [1, 0, 0, 1, 100, 0] }],
      shapes: [{ shape: "rect", x0: 300, y0: 200, x1: 100, y1: 50, style: { color: "#000000", width: 4 }, fill: null }],
      frame: { x0: 0, y0: 0, x1: 50, y1: 50 },
      handles: true,
      band: { x0: 1, y0: 1, x1: 2, y1: 2 },
    });
    const g = scene.log.indexOf("transform 1,0,0,1,100,0");
    expect(scene.log[g + 1]).toBe("transform 1,0,0,1,5,6");
    expect(scene.log).toContain("transform 1,0,0,1,100,50");
    expect(scene.log.filter((l) => l === "rect")).toHaveLength(1 + 1 + 1 + 8);
    expect(scene.log.filter((l) => l.startsWith("setLineDash"))).toEqual(["setLineDash 4,4", "setLineDash 6,4", "setLineDash "]);
  });

  it("élément masqué : absent de la scène, présent une fois en fantôme", () => {
    const { r, scene } = makeViews();
    r.drawScene({ id: "p", elementIds: ["a"] }, IDENTITY, new Set(["a"]), {
      ...EMPTY_OVERLAY,
      ghosts: [{ id: "a", matrix: [2, 0, 0, 2, 0, 0] }],
    });
    expect(scene.log.filter((l) => l === "transform 1,0,0,1,5,6")).toHaveLength(1);
    expect(scene.log).toContain("transform 2,0,0,2,0,0");
  });

  it("texte : lignes en cache par id, remesurées seulement après invalidate (CL4-1)", () => {
    const { r, scene } = makeViews();
    const page = { id: "p", elementIds: ["t"] };
    r.drawScene(page, IDENTITY, new Set());
    const first = scene.measures;
    expect(first).toBeGreaterThan(0);
    r.drawScene(page, IDENTITY, new Set());
    expect(scene.measures).toBe(first);
    r.invalidate({ pages: [], ids: ["t"], removed: [], full: false, version: 2 });
    r.drawScene(page, IDENTITY, new Set());
    expect(scene.measures).toBeGreaterThan(first);
  });
});

const RICH: TextElement = {
  id: "rt",
  kind: "text",
  transform: [1, 0, 0, 1, 0, 0],
  style: { color: "#000000", width: 0 },
  text: {
    content: "Le chat noir",
    size: 36,
    boxWidth: 1000,
    boxHeight: 60,
    spans: [{ text: "Le ", attrs: {} }, { text: "chat", attrs: { size: 48, bold: true, underline: true, color: "#ff0000" } }, { text: " noir", attrs: {} }],
  },
};

describe("Canvas2DRenderer — note (OH16, T4)", () => {
  const LONG = "1\n2\n3\n4\n5\n6\n7\n8";
  const view = (color: string): ElementView => ({ id: "n", kind: "shape", transform: [1, 0, 0, 1, 0, 0], style: { color, width: 2 }, shape: { shape: "rect", w: 200, h: 200, fill: "#fef08a", label: LONG } });
  const fontOf = (v: ElementView): string | undefined => {
    const scene = new FakeCtx();
    new Canvas2DRenderer(asCtx(scene), null, { element: () => v, outline: () => null }).drawScene({ id: "p", elementIds: [v.id] }, IDENTITY, new Set());
    return scene.texts.find((t) => t.text === "1")?.font;
  };
  it("note : texte réduit", () => {
    expect(fontOf(view("#713f12"))).toMatch(/^19px/);
  });
  it("rectangle ordinaire : 24", () => {
    expect(fontOf(view("#000000"))).toMatch(/^24px/);
  });
  it("note : deux rendus successifs ne mesurent le texte qu'une fois ; la hauteur de boîte change la clé", () => {
    let v = view("#713f12");
    const scene = new FakeCtx();
    const r = new Canvas2DRenderer(asCtx(scene), null, { element: () => v, outline: () => null });
    const measures = (): number => scene.measures;
    r.drawScene({ id: "p", elementIds: [v.id] }, IDENTITY, new Set());
    const first = measures();
    expect(first).toBeGreaterThan(0);
    r.drawScene({ id: "p", elementIds: [v.id] }, IDENTITY, new Set());
    expect(measures()).toBe(first);
    v = { ...v, shape: { ...(v as { shape: object }).shape, h: 100 } } as ElementView;
    r.drawScene({ id: "p", elementIds: [v.id] }, IDENTITY, new Set());
    expect(measures()).toBeGreaterThan(first);
  });
});

describe("Canvas2DRenderer — C7 (texte par segments)", () => {
  const draw = (view: ElementView): FakeCtx => {
    const scene = new FakeCtx();
    const r = new Canvas2DRenderer(asCtx(scene), null, { element: (id) => (id === view.id ? view : null), outline: () => null });
    r.drawScene({ id: "p", elementIds: [view.id] }, IDENTITY, new Set());
    return scene;
  };

  it("S5 : un fillText par segment, police et couleur du segment, ligne de base alignée, souligné sous « chat »", () => {
    const scene = draw(RICH);
    const [le, chat, noir] = scene.texts;
    expect(le).toMatchObject({ text: "Le ", x: 0, font: '36px "Atkinson Hyperlegible", system-ui, sans-serif', fill: "#000000", baseline: "top" });
    expect(le?.y).toBeCloseTo(9.6);
    expect(chat).toEqual({ text: "chat", x: 30, y: 0, font: 'bold 48px "Atkinson Hyperlegible", system-ui, sans-serif', fill: "#ff0000", baseline: "top" });
    expect(noir).toMatchObject({ text: " noir", x: 70, fill: "#000000" });
    const underline = scene.rects.at(-1) ?? [];
    expect(underline[0]).toBe(30);
    expect(underline[1]).toBeCloseTo(44.16);
    expect(underline[2]).toBe(40);
    expect(underline[3]).toBe(3);
    expect(scene.log.filter((l) => l === "fillRect #ff0000")).toHaveLength(1);
  });

  it("une ligne d'une seule taille est dessinée comme au socle : même police, même y, aucun souligné", () => {
    const t = VIEWS["t"];
    if (!t) throw new Error("vue t");
    const scene = draw(t);
    expect(scene.texts).toEqual([
      { text: "un deux", x: 0, y: 0, font: '20px "Atkinson Hyperlegible", system-ui, sans-serif', fill: "#000000", baseline: "top" },
      { text: "trois", x: 0, y: 25, font: '20px "Atkinson Hyperlegible", system-ui, sans-serif', fill: "#000000", baseline: "top" },
    ]);
    const tail = scene.log.slice(scene.log.indexOf("transform 1,0,0,1,0,0"));
    expect(tail.some((l) => l.startsWith("fillRect"))).toBe(false);
  });

  it("cache : un changement de segments seul refait la mise en lignes", () => {
    let view: TextElement = RICH;
    const scene = new FakeCtx();
    const r = new Canvas2DRenderer(asCtx(scene), null, { element: () => view, outline: () => null });
    const page = { id: "p", elementIds: ["rt"] };
    r.drawScene(page, IDENTITY, new Set());
    const first = scene.measures;
    r.drawScene(page, IDENTITY, new Set());
    expect(scene.measures).toBe(first);
    view = { ...RICH, text: { ...RICH.text, spans: [{ text: "Le chat noir", attrs: {} }] } };
    r.drawScene(page, IDENTITY, new Set());
    expect(scene.measures).toBeGreaterThan(first);
  });

  it("OH1 (D13) : porte des polices : want pour chaque segment nommé, avec graisse et style ; segment sans police : aucun", () => {
    const wants: FaceKey[] = [];
    const fonts = { want: (f: FaceKey) => void wants.push(f), epoch: () => 0 };
    const view: TextElement = { ...RICH, text: { ...RICH.text, spans: [{ text: "Le ", attrs: {} }, { text: "chat", attrs: { font: "Calibri", bold: true } }, { text: " noir", attrs: { font: "Comic Sans MS", italic: true } }] } };
    const scene = new FakeCtx();
    const r = new Canvas2DRenderer(asCtx(scene), null, { element: () => view, outline: () => null }, { fonts });
    r.drawScene({ id: "p", elementIds: ["rt"] }, IDENTITY, new Set());
    expect(wants).toContainEqual({ family: "Calibri", bold: true, italic: false });
    expect(wants).toContainEqual({ family: "Comic Sans MS", bold: false, italic: true });
    expect(new Set(wants.map((w) => w.family))).toEqual(new Set(["Calibri", "Comic Sans MS"]));
    expect(scene.texts.find((t) => t.text === "chat")?.font).toBe('bold 36px "Calibri", "Carlito", "Atkinson Hyperlegible", system-ui, sans-serif');
    // La porte suit la mise en lignes, pas la peinture : lignes en cache, aucune nouvelle demande.
    const asked = wants.length;
    r.drawScene({ id: "p", elementIds: ["rt"] }, IDENTITY, new Set());
    expect(wants).toHaveLength(asked);
    // Cellules de tableau : même mesure, même porte.
    const cellWants: FaceKey[] = [];
    const table: TableElement = {
      id: "tb",
      kind: "table",
      transform: [1, 0, 0, 1, 10, 20],
      table: { color: "#000000", size: 36, cols: [{ id: "c1", width: 240 }], rows: [{ id: "r1", height: 64 }], cells: [{ row: "r1", col: "c1", text: "Lundi", fill: null, shade: null, spans: [{ text: "Lundi", attrs: { font: "Cambria", bold: true, italic: true } }] }], merges: [] },
    };
    new Canvas2DRenderer(asCtx(new FakeCtx()), null, { element: () => table, outline: () => null }, { fonts: { want: (f: FaceKey) => void cellWants.push(f), epoch: () => 0 } }).drawScene({ id: "p", elementIds: ["tb"] }, IDENTITY, new Set());
    expect(cellWants).toContainEqual({ family: "Cambria", bold: true, italic: true });
  });

  it("OH1 (D13) : l'époque des polices entre dans la clé des trois caches (texte, texte de forme, cellule) : même époque, aucune mesure ; époque changée, mise en lignes refaite", () => {
    const text: TextElement = { ...RICH, text: { ...RICH.text, spans: [{ text: "Le chat noir", attrs: { font: "Calibri" } }] } };
    const label = VIEWS["lab"];
    if (!label) throw new Error("vue lab");
    const table: TableElement = {
      id: "tb",
      kind: "table",
      transform: [1, 0, 0, 1, 10, 20],
      table: { color: "#000000", size: 36, cols: [{ id: "c1", width: 240 }], rows: [{ id: "r1", height: 64 }], cells: [{ row: "r1", col: "c1", text: "Lundi", fill: null, shade: null, spans: [{ text: "Lundi", attrs: { font: "Calibri" } }] }], merges: [] },
    };
    // Une seule clé portant l'époque (patron écarté) laisserait l'étiquette ou la cellule mesurée avec le repli.
    for (const view of [text, label, table]) {
      let epoch = 0;
      const fonts = { want: () => undefined, epoch: () => epoch };
      const scene = new FakeCtx();
      const r = new Canvas2DRenderer(asCtx(scene), null, { element: () => view, outline: () => null }, { fonts, makePath: () => new FakePath() as unknown as Path2D });
      const page = { id: "p", elementIds: [view.id] };
      r.drawScene(page, IDENTITY, new Set());
      const first = scene.measures;
      expect(first, view.kind).toBeGreaterThan(0);
      r.drawScene(page, IDENTITY, new Set());
      expect(scene.measures, view.kind).toBe(first);
      epoch = 1;
      r.drawScene(page, IDENTITY, new Set());
      expect(scene.measures, view.kind).toBeGreaterThan(first);
    }
  });

  it("faux contexte en mode navigateur : une couleur illisible est ignorée, la valeur d'avant reste", () => {
    const strict = new FakeCtx({ browserColors: true });
    strict.fillStyle = "#abc";
    strict.fillStyle = "zzz";
    expect(strict.fillStyle).toBe("#abc");
    strict.fillStyle = "Red";
    expect(strict.fillStyle).toBe("Red");
    const loose = new FakeCtx();
    loose.fillStyle = "zzz";
    expect(loose.fillStyle).toBe("zzz");
  });

  // Discrimine le patron écarté (T12) : `fillStyle = st.color ?? color` laisse au canvas la couleur d'avant quand il
  // ignore « zzz » (acceptée par T15) : fond de page pour « Le », rouge de « chat » pour « noir ».
  it("couleur de segment illisible par le canvas : segment et souligné dans la couleur de l'élément", () => {
    const scene = new FakeCtx({ browserColors: true });
    const view: TextElement = {
      ...RICH,
      text: {
        ...RICH.text,
        spans: [
          { text: "Le ", attrs: { color: "zzz", underline: true } },
          { text: "chat", attrs: { size: 48, bold: true, underline: true, color: "#ff0000" } },
          { text: " noir", attrs: { color: "zzz" } },
        ],
      },
    };
    const r = new Canvas2DRenderer(asCtx(scene), null, { element: () => view, outline: () => null });
    r.drawScene({ id: "p", elementIds: ["rt"] }, IDENTITY, new Set());
    expect(scene.texts.map((t) => t.fill)).toEqual(["#000000", "#ff0000", "#000000"]);
    expect(scene.log.filter((l) => l.startsWith("fillRect")).slice(-2)).toEqual(["fillRect #000000", "fillRect #ff0000"]);
  });

  it("socle : une ligne vide émet encore fillText(\"\") à son y", () => {
    const t = VIEWS["t"];
    if (!t || t.kind !== "text") throw new Error("vue t");
    const scene = draw({ ...t, text: { ...t.text, content: "a\n\nb", spans: [{ text: "a\n\nb", attrs: {} }] } });
    expect(scene.log.filter((l) => l.startsWith("fillText"))).toEqual(["fillText a 0,0", "fillText  0,25", "fillText b 0,50"]);
  });
});

const gridLevel = (kind: string, s: number, color: string): GridLevel => ({
  kind,
  spacingX: s,
  spacingY: s,
  originX: 0,
  originY: 0,
  color,
  line: "solid",
  lineWidth: 1,
  snap: false,
  visible: true,
});
const gridOf = (levels: GridLevel[], above = false): GridInput => ({ visible: true, snap: false, above, levels });

/** Scène du cœur avec une grille, vue 800 × 600 CSS, caméra S5. */
/** Page infinie (DA4) : « au loin sur la page » (y ≈ 1e6) n'existe plus qu'en Infini, la page Page s'arrête à son cadre. */
function gridScene(dpr: number, zoom: number, levels: GridLevel[]) {
  const doc = realCore.blank();
  const p = doc.pageIds()[0] ?? "";
  doc.apply({ type: "SetGrid", page: p, grid: gridOf(levels) });
  doc.apply({ type: "SetPageMode", page: p, mode: "infinite" });
  const scene = new FakeCtx();
  const r = new Canvas2DRenderer(asCtx(scene), null, doc, { makePath: () => new FakePath() as unknown as Path2D });
  r.resize(800, 600, dpr);
  r.drawScene({ id: p, elementIds: doc.elementIds(p), mode: "infinite" }, { zoom, tx: 13.3, ty: -1_000_007 * zoom }, new Set());
  return scene;
}

/** Verticales (x) et horizontales (y) relevées dans les paires moveTo / lineTo. */
function gridSegments(f: FakeCtx): { v: number[]; h: number[] } {
  const v: number[] = [];
  const h: number[] = [];
  for (let i = 0; i + 1 < f.path.length; i++) {
    const a = f.path[i];
    const b = f.path[i + 1];
    if (a?.[0] !== "M" || b?.[0] !== "L") continue;
    if (a[1] === b[1]) v.push(a[1]);
    else if (a[2] === b[2]) h.push(a[2]);
  }
  return { v, h };
}

describe("Canvas2DRenderer — grille (C9)", () => {
  it("épaisseur du niveau (E1) : lineWidth 3 à dpr 1 → trait de 3 pixels", () => {
    const scene = gridScene(1, 1, [{ ...gridLevel("squares", 40, "#7b68ee"), lineWidth: 3 }]);
    expect(scene.log).toContain("stroke #7b68ee 3");
  });

  it("grille (C9, S5 a) : carreaux de 40 du cœur, au loin sur la page, calés sur les pixels", () => {
    const cases = [
      { dpr: 1, x: 13.5, y: 33.5, step: 40, width: 1 },
      { dpr: 1.25, x: 17.5, y: 41.5, step: 50, width: 1 },
      { dpr: 2, x: 27, y: 66, step: 80, width: 2 },
    ];
    for (const c of cases) {
      const scene = gridScene(c.dpr, 1, [gridLevel("squares", 40, "#7b68ee")]);
      const { v, h } = gridSegments(scene);
      expect(v).toEqual(Array.from({ length: 20 }, (_, i) => c.x + c.step * i));
      expect(h).toEqual(Array.from({ length: 15 }, (_, k) => c.y + c.step * k));
      expect(scene.log).toContain(`stroke #7b68ee ${c.width}`);
    }
  });

  it("grille (C9, S5) : tout zoom, tout dpr — calage, épaisseur, au plus 202 verticales et 152 horizontales ; 20 absent à z = 0,15", () => {
    for (const zoom of [0.15, 0.37, 1, 2.5, 8]) {
      for (const dpr of [1, 1.25, 2]) {
        for (const s of [40, 20]) {
          const scene = gridScene(dpr, zoom, [gridLevel("squares", s, "#7b68ee")]);
          const { v, h } = gridSegments(scene);
          const w = Math.max(1, Math.round(dpr));
          if (s === 20 && zoom === 0.15) {
            expect(v.length + h.length).toBe(0);
            continue;
          }
          expect(v.length).toBeGreaterThan(0);
          expect(v.length).toBeLessThanOrEqual(202);
          expect(h.length).toBeLessThanOrEqual(152);
          for (const x of [...v, ...h]) expect(Number.isInteger(w % 2 === 1 ? x - 0.5 : x)).toBe(true);
          expect(scene.log).toContain(`stroke #7b68ee ${w}`);
        }
      }
    }
  });

  it("ordre des couches (G11) : grille après le fond et avant les éléments ; above : après le fantôme, avant le cadre", () => {
    const strokes = (above: boolean): string[] => {
      const doc = realCore.blank();
      const p = doc.pageIds()[0] ?? "";
      const id = doc.apply({ type: "AddShape", page: p, shape: "rect", x0: 100, y0: 100, x1: 200, y1: 200, style: { color: "#000000", width: 4 }, fill: null }).ids[0] ?? "";
      doc.apply({ type: "SetGrid", page: p, grid: gridOf([gridLevel("squares", 40, "#7b68ee")], above) });
      const scene = new FakeCtx();
      const r = new Canvas2DRenderer(asCtx(scene), null, doc, { makePath: () => new FakePath() as unknown as Path2D });
      r.resize(800, 600, 1);
      const overlay = above
        ? { ...EMPTY_OVERLAY, ghosts: [{ id, matrix: [1, 0, 0, 1, 10, 0] as const }], frame: { x0: 110, y0: 100, x1: 210, y1: 200 } }
        : EMPTY_OVERLAY;
      r.drawScene({ id: p, elementIds: [id] }, IDENTITY, above ? new Set([id]) : new Set(), overlay);
      return scene.log.filter((l) => l.startsWith("stroke") || l.startsWith("fillRect"));
    };
    expect(strokes(false)).toEqual([`fillRect ${SURROUND_COLOR}`, `fillRect ${PAGE_BACKGROUND}`, "stroke #7b68ee 1", "stroke #000000 4"]);
    expect(strokes(true)).toEqual([
      `fillRect ${SURROUND_COLOR}`,
      `fillRect ${PAGE_BACKGROUND}`,
      "stroke #000000 4",
      "stroke #7b68ee 1",
      `stroke ${SELECTION_COLOR} 1`,
    ]);
  });

  it("source sans gridLines ou avant resize : aucune grille", () => {
    const { r, scene } = make({});
    r.resize(800, 600, 1);
    r.drawScene({ id: "p", elementIds: [] }, IDENTITY, new Set());
    expect(scene.log.filter((l) => l.startsWith("stroke"))).toEqual([]);
    const doc = realCore.blank();
    const p = doc.pageIds()[0] ?? "";
    doc.apply({ type: "SetGrid", page: p, grid: gridOf([gridLevel("squares", 40, "#7b68ee")]) });
    const fresh = new FakeCtx();
    new Canvas2DRenderer(asCtx(fresh), null, doc).drawScene({ id: p, elementIds: [] }, IDENTITY, new Set());
    expect(fresh.log.filter((l) => l.startsWith("stroke"))).toEqual([]);
  });

  const og73Doc = () => {
    const doc = realCore.blank();
    const p = doc.pageIds()[0] ?? "";
    const rect = doc.apply({ type: "AddShape", page: p, shape: "rect", x0: 100, y0: 100, x1: 200, y1: 200, style: { color: "#000000", width: 4 }, fill: null }).ids[0] ?? "";
    const cells = doc.apply({ type: "Fill", page: p, target: { kind: "cells", id: null, rings: [[120, 120, 160, 120, 160, 160, 120, 160]] }, color: "#dc2626" }).ids[0] ?? "";
    doc.apply({ type: "Restack", ids: [cells], to: 1 });
    doc.apply({ type: "SetGrid", page: p, grid: gridOf([gridLevel("squares", 40, "#7b68ee")]) });
    return { doc, p, rect, cells };
  };
  it("OG73 (D13) : cases coloriées avant la grille et avant les formes, même remontées au sommet ; zone C8 : à son rang", () => {
    const { doc, p, rect, cells } = og73Doc();
    const scene = new FakeCtx();
    const r = new Canvas2DRenderer(asCtx(scene), null, doc, { makePath: () => new FakePath() as unknown as Path2D });
    r.resize(800, 600, 1);
    r.drawScene({ id: p, elementIds: doc.elementIds(p) }, IDENTITY, new Set());
    const log = scene.log.filter((l) => l === "fill #dc2626" || l.startsWith("stroke"));
    expect(log).toEqual(["fill #dc2626", "stroke #7b68ee 1", "stroke #000000 4"]);
    expect(doc.elementIds(p)).toEqual([rect, cells]);
  });
  it("OG73 (D13) : export (paintContent) : même ordre", () => {
    const { doc, p } = og73Doc();
    const out = new FakeCtx();
    const r = new Canvas2DRenderer(asCtx(new FakeCtx()), null, doc, { makePath: () => new FakePath() as unknown as Path2D });
    r.paintContent(asCtx(out), { id: p, elementIds: doc.elementIds(p) }, { x0: 0, y0: 0, x1: 800, y1: 600 }, 1);
    const log = out.log.filter((l) => l === "fill #dc2626" || l.startsWith("stroke"));
    expect(log).toEqual(["fill #dc2626", "stroke #7b68ee 1", "stroke #000000 4"]);
  });
  it("OG73 (D9, D14) : aperçu des cases visées et curseur de case peints dans le calque d'édition", () => {
    const doc = realCore.blank();
    const p = doc.pageIds()[0] ?? "";
    const scene = new FakeCtx();
    const r = new Canvas2DRenderer(asCtx(scene), null, doc);
    r.resize(800, 600, 1);
    const cells = { color: "#16a34a", rings: [[0, 0, 40, 0, 40, 40, 0, 40]], cursor: [40, 0, 80, 0, 80, 40, 40, 40] };
    r.drawScene({ id: p, elementIds: [] }, IDENTITY, new Set(), { ...EMPTY_OVERLAY, cells });
    const i = scene.log.indexOf("fill #16a34a");
    expect(i).toBeGreaterThanOrEqual(0);
    expect(scene.log.indexOf("stroke #6044EB 2")).toBeGreaterThan(i);
  });
  it("OG73 (D9) : « Aucune » : contour en tirets, sans remplissage", () => {
    const doc = realCore.blank();
    const p = doc.pageIds()[0] ?? "";
    const scene = new FakeCtx();
    const r = new Canvas2DRenderer(asCtx(scene), null, doc);
    r.resize(800, 600, 1);
    r.drawScene({ id: p, elementIds: [] }, IDENTITY, new Set(), { ...EMPTY_OVERLAY, cells: { color: null, rings: [[0, 0, 40, 0, 40, 40, 0, 40]], cursor: null } });
    expect(scene.log).toContain("setLineDash 4,4");
    expect(scene.log).toContain(`stroke ${SELECTION_COLOR} 1`);
  });
  it("OG73 : un ensemble de cases saute paintElement mais garde ses badges de lien et de copie", () => {
    const { doc, p, cells } = og73Doc();
    const asked: string[][] = [];
    const src = Object.create(doc, {
      element: { value: (id: string) => { const e = doc.element(id); return e && id === cells ? ({ ...e, look: { link: "x", dragCopy: true } } as unknown as typeof e) : e; } },
      bounds: { value: (ids: string[]) => { asked.push(ids); return null; } },
    }) as typeof doc;
    const scene = new FakeCtx();
    const r = new Canvas2DRenderer(asCtx(scene), null, src, { makePath: () => new FakePath() as unknown as Path2D });
    r.resize(800, 600, 1);
    r.drawScene({ id: p, elementIds: [cells] }, IDENTITY, new Set());
    expect(scene.log.filter((l) => l === "fill #dc2626")).toHaveLength(1);
    expect(asked.filter((a) => a[0] === cells)).toHaveLength(2);
  });
});

/** Scène dont la source compte les appels de gridLines (S4) : vue 800 × 600 CSS, dpr 1, caméra S5 descendue de `dy` px. */
/** Page infinie (DA4), comme `gridScene` : la vue va au loin (y ≈ 1e6). */
function cachedScene(levels: GridLevel[] = [gridLevel("squares", 40, "#7b68ee")]) {
  const doc = realCore.blank();
  const p = doc.pageIds()[0] ?? "";
  doc.apply({ type: "SetGrid", page: p, grid: gridOf(levels) });
  doc.apply({ type: "SetPageMode", page: p, mode: "infinite" });
  const gridLines = vi.fn((page: string, rect: Bounds, minStep: number, minDotStep: number) => doc.gridLines(page, rect, minStep, minDotStep));
  const gridLinesOf = vi.fn((page: string, grid: GridView, rect: Bounds, minStep: number, minDotStep: number) =>
    doc.gridLinesOf(page, grid, rect, minStep, minDotStep),
  );
  const src: SceneSource = { element: (id) => doc.element(id), outline: (id) => doc.outline(id), gridLines, gridLinesOf };
  const scene = new FakeCtx();
  const r = new Canvas2DRenderer(asCtx(scene), null, src, { makePath: () => new FakePath() as unknown as Path2D });
  r.resize(800, 600, 1);
  const cam = (dy = 0, zoom = 1): Camera => ({ zoom, tx: 13.3, ty: -1_000_007 * zoom - dy });
  const draw = (c: Camera, page = p): void => {
    scene.path.length = 0;
    scene.log.length = 0;
    r.drawScene({ id: page, elementIds: [], mode: doc.page(page)?.mode ?? "page" }, c, new Set());
  };
  return { doc, p, r, scene, gridLines, gridLinesOf, cam, draw };
}

/** Segments d'un rendu sans cache : lignes du cœur pour la seule vue, peintes directement. */
function uncached(doc: CoreDocument, p: string, c: Camera): { v: number[]; h: number[] } {
  const f = new FakeCtx();
  const rect = visibleGridRect(c, 800, 600, null);
  const lines = rect ? doc.gridLines(p, rect, MIN_GRID_PX / c.zoom, MIN_DOT_PX / c.zoom) : null;
  if (lines) paintGrid(asCtx(f), lines, c, 1, 1, 1);
  return gridSegments(f);
}

describe("Canvas2DRenderer — cache de la grille (C9 éditeur, E3, S4)", () => {
  it("S4 : dix images de même caméra → un seul appel au cœur", () => {
    const { gridLines, cam, draw } = cachedScene();
    for (let i = 0; i < 10; i++) draw(cam());
    expect(gridLines).toHaveBeenCalledTimes(1);
  });

  it("S4 : défilement de 50 px → toujours un appel, segments d'un rendu sans cache ; au-delà de la marge → 2 ; zoom → 3", () => {
    const { doc, p, scene, gridLines, cam, draw } = cachedScene();
    draw(cam());
    draw(cam(50));
    expect(gridLines).toHaveBeenCalledTimes(1);
    expect(gridSegments(scene)).toEqual(uncached(doc, p, cam(50)));
    draw(cam(400));
    expect(gridLines).toHaveBeenCalledTimes(2);
    expect(gridSegments(scene)).toEqual(uncached(doc, p, cam(400)));
    draw(cam(400, 1.25));
    expect(gridLines).toHaveBeenCalledTimes(3);
    expect(gridSegments(scene)).toEqual(uncached(doc, p, cam(400, 1.25)));
  });

  it("S4, Review Focus 2 : ligne sur le haut de la vue après défilement : présente, comme sans cache", () => {
    const { doc, p, scene, gridLines, cam, draw } = cachedScene();
    draw(cam());
    draw(cam(33)); // haut de vue à y = 1 000 040, une ligne
    expect(gridLines).toHaveBeenCalledTimes(1);
    const segs = gridSegments(scene);
    expect(segs).toEqual(uncached(doc, p, cam(33)));
    expect(segs.h[0]).toBe(0.5);
  });

  it("S4 : invalidate d'une autre page → aucun appel ; de la page ou full → un appel neuf ; resize → un appel neuf", () => {
    const { p, r, gridLines, cam, draw } = cachedScene();
    draw(cam());
    r.invalidate({ ...NO_CHANGE, pages: ["autre"] });
    draw(cam());
    expect(gridLines).toHaveBeenCalledTimes(1);
    r.invalidate({ ...NO_CHANGE, pages: [p] });
    draw(cam());
    expect(gridLines).toHaveBeenCalledTimes(2);
    r.invalidate({ ...NO_CHANGE, full: true });
    draw(cam());
    expect(gridLines).toHaveBeenCalledTimes(3);
    r.resize(800, 600, 1);
    draw(cam());
    expect(gridLines).toHaveBeenCalledTimes(4);
  });

  it("S4 : SetGrid puis invalidate : les lignes peintes suivent la nouvelle grille ; page changée : un appel, null gardé", () => {
    const { doc, p, r, scene, gridLines, cam, draw } = cachedScene();
    draw(cam());
    r.invalidate(doc.apply({ type: "SetGrid", page: p, grid: gridOf([gridLevel("squares", 80, "#7b68ee")]) }));
    draw(cam());
    expect(gridSegments(scene)).toEqual(uncached(doc, p, cam()));
    expect(gridSegments(scene).v.length).toBe(10);
    const q = doc.apply({ type: "AddPage", after: p, mode: "infinite" }).pages[0] ?? "";
    const before = gridLines.mock.calls.length;
    draw(cam(), q);
    draw(cam(), q);
    expect(gridLines.mock.calls.length).toBe(before + 1);
    expect(scene.log.filter((l) => l.startsWith("stroke"))).toEqual([]);
  });

  it("S4, DAE1 : setGridPreview → gridLinesOf appelé avec le brouillon, gridLines non ; null → aucune grille ; fin → grille du document", () => {
    const { p, r, scene, gridLines, gridLinesOf, cam, draw } = cachedScene();
    const draft = gridOf([{ ...gridLevel("squares", 80, "#94a3b8"), lineWidth: 3 }]);
    r.setGridPreview({ page: p, grid: draft });
    draw(cam());
    expect(gridLines).not.toHaveBeenCalled();
    expect(gridLinesOf).toHaveBeenCalledTimes(1);
    expect(gridLinesOf.mock.calls[0]?.[1]).toBe(draft);
    expect(scene.log).toContain("stroke #94a3b8 3");
    expect(gridSegments(scene).v.length).toBe(10);
    draw(cam(50));
    expect(gridLinesOf).toHaveBeenCalledTimes(1);
    r.setGridPreview({ page: p, grid: null });
    draw(cam());
    expect(scene.log.filter((l) => l.startsWith("stroke"))).toEqual([]);
    r.setGridPreview(null);
    draw(cam());
    expect(gridLines).toHaveBeenCalledTimes(1);
    expect(scene.log).toContain("stroke #7b68ee 1");
  });

  it("aperçu posé pour une autre page : la page montrée garde sa grille", () => {
    const { r, scene, gridLines, gridLinesOf, cam, draw } = cachedScene();
    r.setGridPreview({ page: "autre", grid: null });
    draw(cam());
    expect(gridLinesOf).not.toHaveBeenCalled();
    expect(gridLines).toHaveBeenCalledTimes(1);
    expect(scene.log).toContain("stroke #7b68ee 1");
  });
});

describe("images et éléments inconnus (R16, U3)", () => {
  const IMG = "ef".repeat(32);
  const image: ElementView = { id: "i", kind: "image", transform: [1, 0, 0, 1, 5, 6], image: { asset: IMG, w: 200, h: 100 } };
  function sceneOf(el: ElementView, images?: ImageSource, hidden: ReadonlySet<string> = new Set(), overlay = EMPTY_OVERLAY) {
    const scene = new FakeCtx();
    const src: SceneSource = { element: (id) => (id === el.id ? el : null), outline: () => null };
    const r = new Canvas2DRenderer(asCtx(scene), null, src, images ? { images } : {});
    r.resize(100, 100, 1);
    r.drawScene({ id: "p", elementIds: [el.id] }, IDENTITY, hidden, overlay);
    return scene;
  }

  it("image : bitmap dessiné dans sa boîte (0, 0)-(w, h), sous la transformation de l'élément", () => {
    const bmp = { tag: "bitmap" } as unknown as CanvasImageSource;
    const bitmap = vi.fn((a: string) => (a === IMG ? bmp : null));
    const scene = sceneOf(image, { bitmap });
    expect(bitmap).toHaveBeenCalledWith(IMG);
    expect(scene.images).toEqual([{ img: bmp, x: 0, y: 0, w: 200, h: 100 }]);
    expect(scene.log).toContain("transform 1,0,0,1,5,6");
  });

  it("image en décodage ou absente : cadre gris de sa taille, aucun drawImage", () => {
    const scene = sceneOf(image, { bitmap: () => null });
    expect(scene.images).toEqual([]);
    expect(scene.rects).toContainEqual([0, 0, 200, 100]);
    expect(scene.log).toContain(`fillRect ${PLACEHOLDER_FILL}`);
  });

  it("sans source d'images (contrat Wasm, tests) : cadre gris", () => {
    const scene = sceneOf(image);
    expect(scene.images).toEqual([]);
    expect(scene.rects).toContainEqual([0, 0, 200, 100]);
  });

  it("élément inconnu : cadre gris et libellé « élément non pris en charge »", () => {
    const unknown: ElementView = { id: "u", kind: "unknown", transform: [1, 0, 0, 1, 0, 0], unknown: { sourceKind: "pdf-page", w: 50, h: 40 } };
    const scene = sceneOf(unknown);
    expect(scene.rects).toContainEqual([0, 0, 50, 40]);
    expect(scene.texts.map((t) => t.text)).toContain(UNKNOWN_LABEL);
  });

  it("fantôme d'une image : dessiné par paintElement avec la matrice provisoire (R17)", () => {
    const bmp = { tag: "bitmap" } as unknown as CanvasImageSource;
    const scene = sceneOf(image, { bitmap: () => bmp }, new Set(["i"]), { ...EMPTY_OVERLAY, ghosts: [{ id: "i", matrix: [1, 0, 0, 1, 30, 0] }] });
    expect(scene.images).toHaveLength(1);
    expect(scene.log).toContain("transform 1,0,0,1,30,0");
  });

  /** Rendu de `el` avec un aperçu d'image posé avant la scène. */
  function previewed(el: ElementView, images: ImageSource, preview: Parameters<Canvas2DRenderer["setImagePreview"]>[0]) {
    const scene = new FakeCtx();
    const src: SceneSource = { element: (id) => (id === el.id ? el : null), outline: () => null };
    const r = new Canvas2DRenderer(asCtx(scene), null, src, { images });
    r.resize(100, 100, 1);
    r.setImagePreview(preview);
    r.drawScene({ id: "p", elementIds: [el.id] }, IDENTITY, new Set());
    return { scene, r };
  }

  it("image sans réglage : drawImage à 5 arguments, journal inchangé", () => {
    const bmp = { tag: "bitmap" } as unknown as CanvasImageSource;
    const scene = sceneOf(image, { bitmap: () => bmp });
    expect(scene.log).toContain("drawImage 0,0,200,100");
    expect(scene.images[0]?.src).toBeUndefined();
  });

  it("image rognée, retournée, tournée : rognage par clip, drawImage à 5 arguments de l'image entière, matrice d'orientation (I23)", () => {
    const i = { asset: IMG, w: 200, h: 100, crop: [20, 10, 100, 50] as const, flipX: true, quarterTurns: 1 };
    const el: ElementView = { id: "i", kind: "image", transform: [1, 0, 0, 1, 0, 0], image: i };
    const half = { tag: "copie réduite", width: 100, height: 50 } as unknown as CanvasImageSource;
    const scene = sceneOf(el, { bitmap: () => half });
    expect(scene.images).toEqual([{ img: half, x: -20, y: -10, w: 200, h: 100 }]);
    expect(scene.log).toContain("clip");
    expect(orientMatrix(i)).toEqual([0, -1, -1, 0, 50, 100]);
    expect(scene.log).toContain("transform 0,-1,-1,0,50,100");
  });

  it("image tournée sans bitmap : cadre gris de la boîte affichée", () => {
    const el: ElementView = { id: "i", kind: "image", transform: [1, 0, 0, 1, 0, 0], image: { asset: IMG, w: 200, h: 100, quarterTurns: 1 } };
    const scene = sceneOf(el, { bitmap: () => null });
    expect(scene.rects).toContainEqual([0, 0, 100, 200]);
  });

  it("bitmapOf préféré quand la source le fournit ; aperçu : réglages et matrice de l'aperçu, drapeau preview", () => {
    const bmp = { tag: "retouchée" } as unknown as CanvasImageSource;
    const bitmapOf = vi.fn((_el: ImageElement, _preview?: boolean) => bmp);
    const { scene, r } = previewed(image, { bitmap: () => null, bitmapOf }, { id: "i", params: { brightness: 10 }, matrix: [1, 0, 0, 1, 30, 0] });
    expect(bitmapOf).toHaveBeenCalledWith({ ...image, transform: [1, 0, 0, 1, 30, 0], image: { asset: IMG, w: 200, h: 100, brightness: 10 } }, true);
    expect(scene.log).toContain("transform 1,0,0,1,30,0");
    expect(scene.images[0]?.img).toBe(bmp);
    r.setImagePreview(null);
    r.drawScene({ id: "p", elementIds: ["i"] }, IDENTITY, new Set());
    expect(bitmapOf).toHaveBeenLastCalledWith(image, false);
  });

  it("T21 (I33) : drawScene encadre ses images de beginScene et endScene, fantômes compris", () => {
    const order: string[] = [];
    const images: ImageSource = {
      bitmap: () => null,
      bitmapOf: (el) => {
        order.push(`bitmapOf ${el.id}`);
        return null;
      },
      beginScene: () => order.push("begin"),
      endScene: () => order.push("end"),
    };
    sceneOf(image, images, new Set(["i"]), { ...EMPTY_OVERLAY, ghosts: [{ id: "i", matrix: [1, 0, 0, 1, 30, 0] }] });
    expect(order).toEqual(["begin", "bitmapOf i", "end"]);
  });

  it("cadre de rognage : voile hors du cadre (evenodd), cadre, huit poignées (I28)", () => {
    const bmp = { tag: "bitmap" } as unknown as CanvasImageSource;
    const { scene } = previewed(image, { bitmap: () => bmp }, { id: "i", params: {}, matrix: [1, 0, 0, 1, 5, 6], frame: { x0: 10, y0: 10, x1: 60, y1: 40 } });
    expect(scene.log).toContain(`fill ${CROP_VEIL}`);
    expect(scene.log.filter((l) => l === `fill ${HANDLE_FILL}`)).toHaveLength(8);
  });

  it("invalidate : les éléments retirés sont oubliés par la source d'images (I19)", () => {
    const forget = vi.fn();
    const src: SceneSource = { element: () => null, outline: () => null };
    const r = new Canvas2DRenderer(asCtx(new FakeCtx()), null, src, { images: { bitmap: () => null, forget } });
    r.invalidate({ ...NO_CHANGE, ids: ["a"], removed: ["b"] });
    expect(forget).toHaveBeenCalledWith(["b"]);
  });
});

describe("Canvas2DRenderer — tableau (C10a)", () => {
  const TABLE: TableElement = {
    id: "tb",
    kind: "table",
    transform: [1, 0, 0, 1, 10, 20],
    table: {
      color: "#000000",
      size: 36,
      cols: [{ id: "c1", width: 240 }, { id: "c2", width: 240 }],
      rows: [{ id: "r1", height: 64 }],
      cells: [
        { row: "r1", col: "c1", text: "Lundi", fill: null, shade: null, spans: [{ text: "Lundi", attrs: {} }] },
        { row: "r1", col: "c2", text: "", fill: "#fef08a", shade: null, spans: [{ text: "", attrs: {} }] },
      ],
      merges: [],
    },
  };
  function draw(els: ElementView[]) {
    const scene = new FakeCtx();
    const src: SceneSource = { element: (id) => els.find((e) => e.id === id) ?? null, outline: () => null };
    const r = new Canvas2DRenderer(asCtx(scene), null, src, {});
    r.resize(100, 100, 1);
    const page = { id: "p", elementIds: els.map((e) => e.id) };
    r.drawScene(page, IDENTITY, new Set());
    return { r, scene, page };
  }

  it("S5 : une case à fond d'image, rendue par le peintre d'export, appelle drawImage", () => {
    const ASSET = "b".repeat(64);
    const bmp = { width: 10, height: 10 } as unknown as CanvasImageSource;
    const images = { bitmap: (a: string) => (a === ASSET ? bmp : null) } as unknown as ImageSource;
    const el: TableElement = { ...TABLE, table: { ...TABLE.table, cells: [{ row: "r1", col: "c2", text: "", fill: null, shade: null, spans: [], bg: ASSET }] } };
    const scene = new FakeCtx();
    const src: SceneSource = { element: (id) => (id === el.id ? el : null), outline: () => null };
    const r = new Canvas2DRenderer(asCtx(scene), null, src, exportPainterOptions(images));
    r.resize(100, 100, 1);
    r.drawScene({ id: "p", elementIds: [el.id] }, IDENTITY, new Set());
    expect(scene.images.length).toBe(1);
  });

  it("fonds et traits sous la matrice du tableau, puis le texte dans la cellule (découpe, coin intérieur)", () => {
    const { scene } = draw([TABLE]);
    expect(scene.log).toContain("transform 1,0,0,1,10,20");
    expect(scene.rects).toContainEqual([240, 0, 240, 64]);
    const i = scene.log.indexOf("transform 1,0,0,1,8,8");
    expect(i).toBeGreaterThan(scene.log.indexOf("clip"));
    expect(scene.log.indexOf("fillText Lundi 0,0")).toBeGreaterThan(i);
  });

  it("mêmes fillText qu'un texte d'un segment (B1) : police, couleur, ligne de base", () => {
    const text: TextElement = {
      id: "tx",
      kind: "text",
      transform: [1, 0, 0, 1, 0, 0],
      style: { color: "#000000", width: 0 },
      text: { content: "Lundi", size: 36, boxWidth: 224, boxHeight: 45, spans: [{ text: "Lundi", attrs: {} }] },
    };
    const a = draw([TABLE]).scene.texts;
    const b = draw([text]).scene.texts;
    expect(a).toEqual(b);
    expect(a).toEqual([{ text: "Lundi", x: 0, y: 0, font: '36px "Atkinson Hyperlegible", system-ui, sans-serif', fill: "#000000", baseline: "top" }]);
  });

  it("cellules par segments (C7b, R17) : le segment gras rouge est peint avec sa police et sa couleur", () => {
    const rich: TableElement = {
      ...TABLE,
      table: { ...TABLE.table, cells: [{ row: "r1", col: "c1", text: "Le chat", fill: null, shade: null, spans: [{ text: "Le ", attrs: {} }, { text: "chat", attrs: { bold: true, color: "#dc2626" } }] }] },
    };
    const texts = draw([rich]).scene.texts;
    expect(texts).toContainEqual(expect.objectContaining({ text: "chat", font: 'bold 36px "Atkinson Hyperlegible", system-ui, sans-serif', fill: "#dc2626" }));
    expect(texts).toContainEqual(expect.objectContaining({ text: "Le ", fill: "#000000" }));
  });

  it("cellules par segments (C7b, R17) : mêmes textes, autres segments : lignes recalculées sans invalidate (clé du cache)", () => {
    let el: TableElement = TABLE;
    const scene = new FakeCtx();
    const src: SceneSource = { element: () => el, outline: () => null };
    const r = new Canvas2DRenderer(asCtx(scene), null, src, {});
    r.resize(100, 100, 1);
    const page = { id: "p", elementIds: ["tb"] };
    r.drawScene(page, IDENTITY, new Set());
    el = { ...TABLE, table: { ...TABLE.table, cells: [{ row: "r1", col: "c1", text: "Lundi", fill: null, shade: null, spans: [{ text: "Lundi", attrs: { bold: true } }] }] } };
    r.drawScene(page, IDENTITY, new Set());
    expect(scene.texts.at(-1)).toMatchObject({ text: "Lundi", font: 'bold 36px "Atkinson Hyperlegible", system-ui, sans-serif' });
  });

  it("cache des lignes de cellules : remesuré seulement après invalidate (Change)", () => {
    const { r, scene, page } = draw([TABLE]);
    const first = scene.measures;
    expect(first).toBeGreaterThan(0);
    r.drawScene(page, IDENTITY, new Set());
    expect(scene.measures).toBe(first);
    r.invalidate({ pages: [], ids: ["tb"], removed: [], full: false, version: 2 });
    r.drawScene(page, IDENTITY, new Set());
    expect(scene.measures).toBeGreaterThan(first);
  });
});

describe("Canvas2DRenderer — tableau (C10b)", () => {
  const els: ElementView[] = [];
  const ZT: TableElement = {
    id: "tz",
    kind: "table",
    transform: [1, 0, 0, 1, 0, 0],
    table: {
      color: "#000000",
      size: 36,
      cols: [{ id: "c1", width: 240 }, { id: "c2", width: 240 }],
      rows: [{ id: "r1", height: 64 }, { id: "r2", height: 64 }],
      cells: [
        { row: "r1", col: "c1", text: "Lundi mardi mercredi jeudi", fill: null, shade: null, spans: [{ text: "Lundi mardi mercredi jeudi", attrs: {} }] },
        { row: "r2", col: "c1", text: "réponse", fill: null, shade: "#94a3b8", spans: [{ text: "réponse", attrs: {} }] },
      ],
      merges: [{ row: "r1", col: "c1", rows: 1, cols: 2 }],
    },
  };
  function draw() {
    const scene = new FakeCtx();
    const src: SceneSource = { element: (id) => els.find((e) => e.id === id) ?? null, outline: () => null };
    const r = new Canvas2DRenderer(asCtx(scene), null, src, {});
    r.resize(100, 100, 1);
    const page = { id: "p", elementIds: ["tz"] };
    r.drawScene(page, IDENTITY, new Set());
    return { r, scene, page };
  }

  it("texte d'une zone mis en lignes à la largeur réunie (une ligne) ; cellule ombrée : aucun fillText (F11)", () => {
    els.splice(0, els.length, ZT);
    const { scene } = draw();
    expect(scene.texts.map((t) => t.text)).toEqual(["Lundi mardi mercredi jeudi"]);
  });

  it("zone défaite : le cache est remesuré sans invalidate (la clé suit la largeur des boîtes)", () => {
    els.splice(0, els.length, ZT);
    const { r, scene, page } = draw();
    const first = scene.measures;
    els.splice(0, els.length, { ...ZT, table: { ...ZT.table, merges: [] } });
    r.drawScene(page, IDENTITY, new Set());
    expect(scene.measures).toBeGreaterThan(first);
    expect(scene.texts.filter((t) => t.text !== "réponse").length).toBeGreaterThan(1);
  });
});

describe("Canvas2DRenderer — fond de page (C6a)", () => {
  it("drawScene : le fond reçu (#bfdbfe) est peint au lieu du blanc (DA4)", () => {
    const { r, scene } = make({});
    r.resize(100, 100, 1);
    r.drawScene({ id: "p", elementIds: [], background: "#bfdbfe" }, IDENTITY, new Set());
    expect(scene.log.filter((l) => l.startsWith("fillRect"))).toEqual([`fillRect ${SURROUND_COLOR}`, "fillRect #bfdbfe"]);
  });

  it("gomme partielle : le fond retenu du dernier drawScene est repeint (D20)", () => {
    const { r, live } = make({});
    r.resize(100, 100, 1);
    r.drawScene({ id: "p", elementIds: [], background: "#bfdbfe" }, IDENTITY, new Set());
    r.drawLive({ strokes: [], erasers: [{ path: new Float32Array([0, 0, 50, 50]), radius: 6, mode: "partial" }] }, IDENTITY);
    expect(live.log.filter((l) => l.startsWith("stroke"))).toEqual(["stroke #bfdbfe 16", `stroke ${SURROUND_COLOR} 16`]);
  });

  it("gomme partielle : fond « rouge » ignoré par le canvas, la bande reprend le blanc retenu (point 1)", () => {
    const scene = new FakeCtx({ browserColors: true });
    const live = new FakeCtx();
    const src: SceneSource = { element: () => null, outline: () => null };
    const r = new Canvas2DRenderer(asCtx(scene), asCtx(live), src, { makePath: () => new FakePath() as unknown as Path2D });
    r.resize(100, 100, 1);
    r.drawScene({ id: "p", elementIds: [], background: "rouge" }, IDENTITY, new Set());
    r.drawLive({ strokes: [], erasers: [{ path: new Float32Array([0, 0, 50, 50]), radius: 6, mode: "partial" }] }, IDENTITY);
    expect(scene.log.filter((l) => l.startsWith("fillRect"))).toEqual([`fillRect ${SURROUND_COLOR}`, `fillRect ${PAGE_BACKGROUND}`]);
    expect(live.log.filter((l) => l.startsWith("stroke"))).toEqual([`stroke ${PAGE_BACKGROUND} 16`, `stroke ${SURROUND_COLOR} 16`]);
  });
});

describe("Canvas2DRenderer — fond de page (C12)", () => {
  const PDF = { id: "ab".repeat(32), name: "a.pdf", mime: "application/pdf", size: 3 };
  const PNG = { id: "cd".repeat(32), name: "a.png", mime: "image/png", size: 3 };
  const pdfDoc = (): CoreDocument => realCore.fromPdfPages(PDF, [{ w: 612, h: 792 }]);
  const pageOf = (doc: CoreDocument, ids: string[] = []) => {
    const id = doc.pageIds()[0] ?? "";
    return { id, elementIds: ids, backdrop: doc.page(id)?.backdrop ?? null };
  };
  const painter = (state: "attente" | "pret" | "echec", calls: unknown[][] = []): BackdropPainter => ({
    paint: (ctx, b, camera, view) => {
      (ctx as unknown as FakeCtx).log.push("peintre");
      calls.push([b.kind, b.page, camera, view]);
      return state;
    },
  });

  it("fond pdf-page : placeholder sur rect, puis le peintre ; sous la grille et les éléments (PF14, G11)", () => {
    const doc = pdfDoc();
    const p = doc.pageIds()[0] ?? "";
    const id = doc.apply({ type: "AddShape", page: p, shape: "rect", x0: 100, y0: 100, x1: 200, y1: 200, style: { color: "#000000", width: 4 }, fill: null }).ids[0] ?? "";
    doc.apply({ type: "SetGrid", page: p, grid: gridOf([gridLevel("squares", 40, "#7b68ee")]) });
    const scene = new FakeCtx();
    const r = new Canvas2DRenderer(asCtx(scene), null, doc, { makePath: () => new FakePath() as unknown as Path2D, backdrop: painter("pret") });
    r.resize(800, 600, 1);
    r.drawScene(pageOf(doc, [id]), IDENTITY, new Set());
    expect(scene.log.filter((l) => l.startsWith("fillRect") || l.startsWith("stroke") || l === "peintre")).toEqual([
      `fillRect ${SURROUND_COLOR}`,
      `fillRect ${PAGE_BACKGROUND}`,
      `fillRect ${BACKDROP_PLACEHOLDER}`,
      "peintre",
      "stroke #7b68ee 1",
      "stroke #000000 4",
    ]);
    expect(scene.rects[2]).toEqual([0, 0, 1920, (792 * 1920) / 612]);
  });

  it("le peintre reçoit le fond, la caméra et la vue (largeur et hauteur CSS, dpr) (PF13)", () => {
    const doc = pdfDoc();
    const calls: unknown[][] = [];
    const r = new Canvas2DRenderer(asCtx(new FakeCtx()), null, doc, { backdrop: painter("attente", calls) });
    r.resize(800, 600, 2);
    const cam = { zoom: 0.5, tx: 10, ty: 20 };
    r.drawScene(pageOf(doc), cam, new Set());
    expect(calls).toEqual([["pdf-page", 0, cam, { w: 800, h: 600, dpr: 2 }]]);
  });

  it("onBackdrop : état du peintre après chaque scène ; page sans fond : chaîne vide (PF15)", () => {
    const states: BackdropState[] = [];
    const doc = pdfDoc();
    const r = new Canvas2DRenderer(asCtx(new FakeCtx()), null, doc, { backdrop: painter("attente"), onBackdrop: (s) => void states.push(s) });
    r.resize(800, 600, 1);
    r.drawScene(pageOf(doc), IDENTITY, new Set());
    r.drawScene({ id: "x", elementIds: [] }, IDENTITY, new Set());
    r.drawScene({ id: "x", elementIds: [], backdrop: null }, IDENTITY, new Set());
    expect(states).toEqual(["attente", "", ""]);
  });

  it("fond pdf-page en échec (sans peintre, ou peintre en échec) : placeholder et libellé « page PDF illisible » (Review Focus 5)", () => {
    for (const backdrop of [undefined, painter("echec")]) {
      const doc = pdfDoc();
      const scene = new FakeCtx();
      const states: BackdropState[] = [];
      const r = new Canvas2DRenderer(asCtx(scene), null, doc, { ...(backdrop ? { backdrop } : {}), onBackdrop: (s) => void states.push(s) });
      r.resize(800, 600, 1);
      r.drawScene(pageOf(doc), IDENTITY, new Set());
      expect(scene.texts.map((t) => t.text)).toContain(BACKDROP_UNREADABLE_LABEL);
      expect(states).toEqual(["echec"]);
    }
    expect(BACKDROP_UNREADABLE_LABEL).toBe("page PDF illisible");
  });

  it("libellé « illisible » : police, couleur et ligne de base encadrées par save / restore (relecture T16)", () => {
    const doc = pdfDoc();
    const scene = new FakeCtx();
    const r = new Canvas2DRenderer(asCtx(scene), null, doc, { backdrop: painter("echec") });
    r.resize(800, 600, 1);
    r.drawScene(pageOf(doc), IDENTITY, new Set());
    const at = scene.log.findIndex((l) => l.startsWith(`fillText ${BACKDROP_UNREADABLE_LABEL}`));
    expect(at).toBeGreaterThan(0);
    const save = scene.log.lastIndexOf("save", at);
    expect(save).toBeGreaterThanOrEqual(0);
    expect(scene.log.slice(save, at)).not.toContain("restore");
    expect(scene.log[at + 1]).toBe("restore");
  });

  it("fond image : bitmap étiré sur rect, avant la grille ; non décodé : placeholder seul, attente (effet de bord C12)", () => {
    const doc = realCore.blank();
    const p = doc.pageIds()[0] ?? "";
    doc.apply({ type: "SetBackdrop", page: p, backdrop: { asset: PNG, w: 1000, h: 500, fit: "width" } });
    const bmp = { width: 1000, height: 500 } as unknown as CanvasImageSource;
    const states: BackdropState[] = [];
    const scene = new FakeCtx();
    const r = new Canvas2DRenderer(asCtx(scene), null, doc, { images: { bitmap: (a) => (a === PNG.id ? bmp : null) }, onBackdrop: (s) => void states.push(s) });
    r.resize(800, 600, 1);
    r.drawScene(pageOf(doc), IDENTITY, new Set());
    expect(scene.images).toEqual([{ img: bmp, x: 0, y: 0, w: 1920, h: 960 }]);
    const blind = new FakeCtx();
    const r2 = new Canvas2DRenderer(asCtx(blind), null, doc, { images: { bitmap: () => null }, onBackdrop: (s) => void states.push(s) });
    r2.resize(800, 600, 1);
    r2.drawScene(pageOf(doc), IDENTITY, new Set());
    expect(blind.images).toEqual([]);
    expect(blind.log).toContain(`fillRect ${BACKDROP_PLACEHOLDER}`);
    expect(states).toEqual(["pret", "attente"]);
  });

  it("fond sans rect (w ou h illisibles) : rien dessiné, echec ; genre inconnu (version plus récente) : placeholder seul, état vide", () => {
    const states: BackdropState[] = [];
    const scene = new FakeCtx();
    const r = new Canvas2DRenderer(asCtx(scene), null, realCore.blank(), { backdrop: painter("pret"), onBackdrop: (s) => void states.push(s) });
    r.resize(800, 600, 1);
    const base = { asset: PDF.id, page: 0, w: 612, h: 792, fit: "width", original: null };
    r.drawScene({ id: "p", elementIds: [], backdrop: { ...base, kind: "pdf-page", rect: null } }, IDENTITY, new Set());
    r.drawScene({ id: "p", elementIds: [], backdrop: { ...base, kind: "video", rect: { x0: 0, y0: 0, x1: 1920, y1: 2000 } } }, IDENTITY, new Set());
    expect(states).toEqual(["echec", ""]);
    expect(scene.log.filter((l) => l === `fillRect ${BACKDROP_PLACEHOLDER}`)).toHaveLength(1);
    expect(scene.log).not.toContain("peintre");
  });
});

describe("Canvas2DRenderer — paintContent (C12)", () => {
  const shapeDoc = () => {
    const doc = realCore.blank();
    const p = doc.pageIds()[0] ?? "";
    const id = doc.apply({ type: "AddShape", page: p, shape: "rect", x0: 100, y0: 100, x1: 200, y1: 200, style: { color: "#000000", width: 4 }, fill: null }).ids[0] ?? "";
    return { doc, p, id };
  };

  it("rect projeté à l'échelle et découpé ; éléments dessinés ; ni pourtour, ni fond blanc, ni fond de page (PF21)", () => {
    const { doc, p, id } = shapeDoc();
    const calls: unknown[] = [];
    const r = new Canvas2DRenderer(asCtx(new FakeCtx()), null, doc, { makePath: () => new FakePath() as unknown as Path2D, backdrop: { paint: () => (calls.push(1), "pret") } });
    const out = new FakeCtx();
    r.paintContent(asCtx(out), { id: p, elementIds: [id], backdrop: null }, { x0: 0, y0: 0, x1: 1920, y1: 2715 }, 0.5);
    expect(out.log.slice(0, 5)).toEqual(["save", "setTransform 0.5,0,0,0.5,0,0", "beginPath", "rect", "clip"]);
    expect(out.log.at(-1)).toBe("restore");
    expect(out.log).toContain("stroke #000000 4");
    expect(out.log.filter((l) => l.startsWith("fillRect"))).toEqual([]);
    expect(calls).toEqual([]);
  });

  it("rect décalé : translation de -x0 × scale, -y0 × scale", () => {
    const { doc, p, id } = shapeDoc();
    const out = new FakeCtx();
    new Canvas2DRenderer(asCtx(new FakeCtx()), null, doc, { makePath: () => new FakePath() as unknown as Path2D }).paintContent(asCtx(out), { id: p, elementIds: [id] }, { x0: 100, y0: 50, x1: 300, y1: 250 }, 2);
    expect(out.log[1]).toBe("setTransform 2,0,0,2,-200,-100");
  });

  it("grille de la page : sous les éléments, sur eux si above (G11)", () => {
    for (const above of [false, true]) {
      const { doc, p, id } = shapeDoc();
      doc.apply({ type: "SetGrid", page: p, grid: gridOf([gridLevel("squares", 40, "#7b68ee")], above) });
      const out = new FakeCtx();
      new Canvas2DRenderer(asCtx(new FakeCtx()), null, doc, { makePath: () => new FakePath() as unknown as Path2D }).paintContent(asCtx(out), { id: p, elementIds: [id] }, { x0: 0, y0: 0, x1: 1920, y1: 1080 }, 1);
      const strokes = out.log.filter((l) => l.startsWith("stroke"));
      expect(strokes, String(above)).toEqual(above ? ["stroke #000000 4", "stroke #7b68ee 1"] : ["stroke #7b68ee 1", "stroke #000000 4"]);
    }
  });
});

describe("Canvas2DRenderer — média (C14)", () => {
  const VID = "aa".repeat(32);
  const POSTER = "bb".repeat(32);
  const mediaData = (o: Partial<MediaData> = {}): MediaData => ({
    asset: VID, mediaType: "video", w: 300, h: 150, duration: 10, poster: POSTER, trimStart: 0, trimEnd: null, loop: false, volume: 1, ...o,
  });
  const el = (o: Partial<MediaData> = {}): ElementView => ({ id: "m", kind: "media", transform: [1, 0, 0, 1, 5, 6], media: mediaData(o) });
  function sceneOf(e: ElementView, opts: { images?: ImageSource; media?: MediaFrames; forExport?: boolean; assetName?: (a: string) => string | null } = {}) {
    const scene = new FakeCtx();
    const src: SceneSource = { element: (id) => (id === e.id ? e : null), outline: () => null };
    const r = new Canvas2DRenderer(asCtx(scene), null, src, opts);
    r.resize(100, 100, 1);
    r.drawScene({ id: "p", elementIds: [e.id] }, IDENTITY, new Set());
    return scene;
  }
  const frame = { tag: "frame" } as unknown as CanvasImageSource;
  const poster = { tag: "poster" } as unknown as CanvasImageSource;
  const images: ImageSource = { bitmap: (a) => (a === POSTER ? poster : null) };
  const frames = (f: CanvasImageSource | null, playing: boolean, time = 0): MediaFrames => ({ frame: () => f, progress: () => ({ time, playing }) });

  it("vidéo en lecture : image du lecteur dans (0,0)-(w,h), aucun badge", () => {
    const scene = sceneOf(el(), { images, media: frames(frame, true) });
    expect(scene.images).toEqual([{ img: frame, x: 0, y: 0, w: 300, h: 150 }]);
    expect(scene.log).not.toContain(`fillRect ${MEDIA_BADGE_FILL}`);
  });

  it("vidéo sans image : poster du cache, badge", () => {
    const scene = sceneOf(el(), { images, media: frames(null, false) });
    expect(scene.images).toEqual([{ img: poster, x: 0, y: 0, w: 300, h: 150 }]);
    expect(scene.log).toContain(`fillRect ${MEDIA_BADGE_FILL}`);
    expect(scene.rects).toContainEqual([8, 150 - 8 - 25, 25, 25]);
    expect(scene.log).toContain("fill #ffffff");
  });

  it("sans poster ni lecteur : cadre gris de sa taille", () => {
    const scene = sceneOf(el({ poster: null }), { images });
    expect(scene.images).toEqual([]);
    expect(scene.rects).toContainEqual([0, 0, 300, 150]);
    expect(scene.log).toContain(`fillRect ${PLACEHOLDER_FILL}`);
  });

  it("sans MediaFrames (export PDF, M34) : poster", () => {
    const scene = sceneOf(el(), { images });
    expect(scene.images).toEqual([{ img: poster, x: 0, y: 0, w: 300, h: 150 }]);
  });

  it("son : carte « Son », barre à la position du rognage", () => {
    const a = el({ mediaType: "audio", poster: null, trimStart: 2, trimEnd: 6 });
    const scene = sceneOf(a, { media: frames(null, true, 4) });
    expect(scene.log).toContain(`fillRect ${AUDIO_CARD_FILL}`);
    expect(scene.texts.map((t) => t.text)).toContain(AUDIO_CARD_LABEL);
    expect(scene.log).toContain(`fillRect ${MEDIA_PROGRESS_COLOR}`);
    expect(scene.rects.at(-1)).toEqual([0, 150 - 6, 150, 6]);
  });

  it("R7 : la carte du son affiche le nom du média quand il est connu", () => {
    const a = el({ mediaType: "audio", poster: null });
    const scene = sceneOf(a, { assetName: (id) => (id === VID ? "chanson.mp3" : null) });
    expect(scene.texts.map((t) => t.text)).toEqual(["chanson.mp3"]);
  });

  it("R7 : export (forExport) : aucun badge « lecture », ni sur le poster ni sur la carte", () => {
    const v = sceneOf(el(), { images, forExport: true });
    expect(v.log).not.toContain(`fillRect ${MEDIA_BADGE_FILL}`);
    const a = sceneOf(el({ mediaType: "audio", poster: null }), { forExport: true });
    expect(a.log).not.toContain(`fillRect ${MEDIA_BADGE_FILL}`);
    expect(a.texts.map((t) => t.text)).toEqual([AUDIO_CARD_LABEL]);
  });
});

describe("Canvas2DRenderer — badge de lien (T37)", () => {
  const linked: ElementView = {
    id: "l", kind: "shape", transform: [1, 0, 0, 1, 10, 20], style: { color: "#1e40af", width: 4 }, look: { link: "https://exemple.fr" },
    shape: { shape: "rect", w: 200, h: 100, fill: null },
  };
  const paint = (forExport: boolean): string[] => {
    const scene = new FakeCtx();
    const src: SceneSource = { element: (id) => (id === "l" ? linked : null), outline: () => null, bounds: () => ({ x0: 10, y0: 20, x1: 210, y1: 120 }) };
    const r = new Canvas2DRenderer(asCtx(scene), null, src, { forExport });
    r.resize(400, 300, 1);
    r.drawScene({ id: "p", elementIds: ["l"] }, IDENTITY, new Set());
    return scene.log;
  };
  it("à l'écran : le badge est peint (pastille blanche)", () => {
    expect(paint(false)).toContain("fill #ffffff");
  });
  it("à l'export (miniatures, PDF) : aucun badge", () => {
    expect(paint(true)).not.toContain("fill #ffffff");
  });
});

describe("Canvas2DRenderer — badge de copie (OG23, T11)", () => {
  const copyable: ElementView = {
    id: "c", kind: "shape", transform: [1, 0, 0, 1, 100, 120], style: { color: "#1e40af", width: 4 }, look: { dragCopy: true },
    shape: { shape: "rect", w: 200, h: 100, fill: null },
  };
  const paint = (forExport: boolean): string[] => {
    const scene = new FakeCtx();
    const src: SceneSource = { element: (id) => (id === "c" ? copyable : null), outline: () => null, bounds: () => ({ x0: 100, y0: 120, x1: 300, y1: 220 }) };
    const r = new Canvas2DRenderer(asCtx(scene), null, src, { forExport });
    r.resize(400, 300, 1);
    r.drawScene({ id: "p", elementIds: ["c"] }, IDENTITY, new Set());
    return scene.log;
  };
  it("à l'écran : le badge de copie est peint", () => {
    expect(paint(false)).toContain("fill #ffffff");
  });
  it("badge de copie absent à l'export", () => {
    expect(paint(true)).not.toContain("fill #ffffff");
  });
  it("OG73 badge : copyBadges peint le badge copie d'un objet sans dragCopy, une seule fois s'il l'a déjà", () => {
    const count = (el: ElementView, badges: readonly string[], forExport = false): number => {
      const scene = new FakeCtx();
      const src: SceneSource = { element: (id) => (id === "c" ? el : null), outline: () => null, bounds: () => ({ x0: 100, y0: 120, x1: 300, y1: 220 }) };
      const r = new Canvas2DRenderer(asCtx(scene), null, src, { forExport });
      r.resize(400, 300, 1);
      r.drawScene({ id: "p", elementIds: ["c"] }, IDENTITY, new Set(), { ...EMPTY_OVERLAY, copyBadges: badges });
      return scene.log.filter((l) => l === "fill #ffffff").length;
    };
    const plain: ElementView = { ...copyable, look: {} };
    const none = count(plain, []);
    const once = count(copyable, []);
    expect(once).toBeGreaterThan(none);
    expect(count(plain, ["c"])).toBe(once);
    expect(count(copyable, ["c"])).toBe(once);
    expect(count(plain, ["c"], true)).toBe(none);
  });
});

describe("exportPainterOptions (C14, R7, M34)", () => {
  it("rendu d'export : forExport, jamais de lecteurs de média ni de nom (poster, pas de badge)", () => {
    const images = {} as ImageSource;
    const o = exportPainterOptions(images);
    expect(o).toEqual({ images, forExport: true });
    expect("media" in o).toBe(false);
  });
  it("le makePath du producteur vectoriel passe, forExport reste posé", () => {
    const makePath = (): Path2D => ({}) as Path2D;
    expect(exportPainterOptions({} as ImageSource, { makePath })).toMatchObject({ forExport: true, makePath });
  });
  it("mineur C14 : main.ts câble chaque peintre d'export (PNG, PDF vectoriel, vignettes) sur exportPainterOptions", () => {
    // cli-lot3 : le peintre du PDF vectoriel vit dans `vectorPainter` (pdf-overlay-vector.ts), que main.ts appelle.
    const main = readFileSync(join(__dirname, "../../main.ts"), "utf8");
    const vector = readFileSync(join(__dirname, "../../app/pdf-overlay-vector.ts"), "utf8");
    expect(main).toContain("painter: vectorPainter(doc)");
    const painters = [main, vector].flatMap((src) => {
      const found = [...src.matchAll(/new Canvas2DRenderer\(ctx, null, doc, ([A-Za-z]+)\(/g)].map((m) => m[1]);
      expect(src.match(/new Canvas2DRenderer\(/g)?.length).toBe(found.length);
      return found;
    });
    expect(painters).toEqual(["exportPainterOptions", "exportPainterOptions", "exportPainterOptions"]);
  });
});

describe("Canvas2DRenderer — élément web en trou (OI69, T12)", () => {
  const IMG = "ef".repeat(32);
  const bmp = { tag: "bitmap" } as unknown as CanvasImageSource;
  const web: ElementView = { id: "w", kind: "image", transform: [1, 0, 0, 1, 5, 6], image: { asset: IMG, w: 200, h: 100 } };
  const other: ElementView = { id: "o", kind: "image", transform: [1, 0, 0, 1, 0, 0], image: { asset: IMG, w: 50, h: 40 } };
  class HoleCtx extends FakeCtx {
    private op = "source-over";
    get globalCompositeOperation(): string { return this.op; }
    set globalCompositeOperation(v: string) { this.op = v; this.log.push(`composite ${v}`); }
  }
  function sceneOf(els: ElementView[], opts: { webHoles?: { live(id: string): boolean }; forExport?: boolean } = {}) {
    const scene = new HoleCtx();
    const src: SceneSource = { element: (id) => els.find((e) => e.id === id) ?? null, outline: () => null };
    const r = new Canvas2DRenderer(asCtx(scene), null, src, { images: { bitmap: () => bmp }, ...opts });
    r.resize(100, 100, 1);
    r.drawScene({ id: "p", elementIds: els.map((e) => e.id) }, IDENTITY, new Set());
    return scene;
  }

  it("élément web en trou (destination-out sur sa boîte)", () => {
    const scene = sceneOf([web, other], { webHoles: { live: (id) => id === "w" } });
    const i = scene.log.indexOf("composite destination-out");
    expect(i).toBeGreaterThan(-1);
    expect(scene.rects).toContainEqual([0, 0, 200, 100]);
    // la boîte du trou est vidée, jamais redessinée ; l'élément au-dessus se dessine normalement
    expect(scene.images).toEqual([{ img: bmp, x: 0, y: 0, w: 50, h: 40 }]);
    expect(scene.log.indexOf("composite source-over", i)).toBeGreaterThan(i);
    expect(scene.log.lastIndexOf("composite destination-out")).toBeLessThan(scene.log.lastIndexOf("drawImage 0,0,50,40"));
  });

  it("sans WebHoles : rendu inchangé", () => {
    const sans = sceneOf([web, other]);
    const mort = sceneOf([web, other], { webHoles: { live: () => false } });
    expect(sans.log.some((l) => l.startsWith("composite"))).toBe(false);
    expect(sans.images).toHaveLength(2);
    expect(mort.log).toEqual(sans.log);
  });

  it("rendu d'export : la carte reste dessinée, aucun trou", () => {
    const scene = sceneOf([web], { webHoles: { live: () => true }, forExport: true });
    expect(scene.log.some((l) => l.startsWith("composite"))).toBe(false);
    expect(scene.images).toHaveLength(1);
  });
});

describe("Canvas2DRenderer — objet 3D (C15, X25)", () => {
  const GLB = "cc".repeat(32);
  const SNAP = "dd".repeat(32);
  const data = (o: Partial<Model3dData> = {}): Model3dData => ({ asset: GLB, format: "glb", w: 640, h: 480, files: [], yaw: Math.PI / 6, pitch: Math.PI / 9, snapshot: SNAP, ...o });
  const el = (o: Partial<Model3dData> = {}): ElementView => ({ id: "o", kind: "model3d", transform: [1, 0, 0, 1, 5, 6], model3d: data(o) });
  function sceneOf(e: ElementView, opts: { images?: ImageSource; models?: ModelFrames; assetName?: (a: string) => string | null } = {}) {
    const scene = new FakeCtx();
    const src: SceneSource = { element: (id) => (id === e.id ? e : null), outline: () => null };
    const r = new Canvas2DRenderer(asCtx(scene), null, src, opts);
    r.resize(100, 100, 1);
    r.drawScene({ id: "p", elementIds: [e.id] }, IDENTITY, new Set());
    return scene;
  }
  const frame = { tag: "rendu" } as unknown as CanvasImageSource;
  const snap = { tag: "instantane" } as unknown as CanvasImageSource;
  const images: ImageSource = { bitmap: (a) => (a === SNAP ? snap : null) };

  it("séance ouverte : image du rendu partagé dans (0,0)-(w,h)", () => {
    const scene = sceneOf(el(), { images, models: { frame: (id) => (id === "o" ? frame : null) } });
    expect(scene.images).toEqual([{ img: frame, x: 0, y: 0, w: 640, h: 480 }]);
  });

  it("sans image du rendu : instantané du cache, même boîte (pas de saut au relâché)", () => {
    const scene = sceneOf(el(), { images, models: { frame: () => null } });
    expect(scene.images).toEqual([{ img: snap, x: 0, y: 0, w: 640, h: 480 }]);
  });

  it("OT89 : image avec son ombre, vivante ou instantané : elle déborde à droite et en bas, l'élément garde sa boîte ; export pareil", () => {
    const named = (name: string) => (id: string) => (id === SNAP ? { name } : null);
    const paint = (name: string, opts: Parameters<typeof sceneOf>[1]) => {
      const scene = new FakeCtx();
      const src: SceneSource = { element: () => el(), outline: () => null, asset: named(name) };
      const r = new Canvas2DRenderer(asCtx(scene), null, src, opts);
      r.resize(100, 100, 1);
      r.drawScene({ id: "p", elementIds: ["o"] }, IDENTITY, new Set());
      return scene.images;
    };
    const wide = { x: 0, y: 0, w: 640 * 1.3, h: 480 * 1.3 };
    expect(paint("Cube.glb.ombre.png", { images })).toEqual([{ img: snap, ...wide }]);
    expect(paint("Cube.glb.ombre.png", exportPainterOptions(images))).toEqual([{ img: snap, ...wide }]);
    // Ancien solide tourné : l'image vivante déborde déjà, son instantané pas encore.
    expect(paint("Cube.glb.png", { images, models: { frame: () => frame, shadowed: () => true } })).toEqual([{ img: frame, ...wide }]);
    expect(paint("Cube.glb.png", { images })).toEqual([{ img: snap, x: 0, y: 0, w: 640, h: 480 }]);
  });

  it("ni rendu ni instantané : carte grise « Objet 3D » et le nom", () => {
    const scene = sceneOf(el({ snapshot: null }), { images, assetName: () => "cube.glb" });
    expect(scene.images).toEqual([]);
    expect(scene.log).toContain(`fillRect ${PLACEHOLDER_FILL}`);
    expect(scene.log.join("\n")).toContain(MODEL3D_CARD_LABEL);
    expect(scene.log.join("\n")).toContain("cube.glb");
  });

  it("rendu d'export : instantané, jamais le port", () => {
    const scene = sceneOf(el(), exportPainterOptions(images));
    expect(scene.images).toEqual([{ img: snap, x: 0, y: 0, w: 640, h: 480 }]);
  });
});


describe("Canvas2DRenderer — fill (C8, Q15)", () => {
  it("C8 fill : chemin des anneaux en cache par id, rempli en pair-impair à sa couleur", () => {
    const rings = new Float32Array([4, 0, 0, 10, 0, 10, 10, 0, 10, 4, 3, 3, 3, 6, 6, 6, 6, 3]);
    let reads = 0;
    const src: SceneSource = {
      element: (id) => (id === "f" ? { id, kind: "fill", transform: [1, 0, 0, 1, 5, 6], fill: { color: "#facc15", w: 10, h: 10 } } : null),
      outline: () => null,
      fillRings: (id) => {
        reads++;
        return id === "f" ? rings : null;
      },
    };
    const scene = new FakeCtx();
    const paths: FakePath[] = [];
    const r = new Canvas2DRenderer(asCtx(scene), asCtx(new FakeCtx()), src, {
      makePath: () => {
        const p = new FakePath();
        paths.push(p);
        return p as unknown as Path2D;
      },
    });
    const fill = vi.spyOn(scene, "fill");
    r.resize(100, 100, 1);
    r.drawScene({ id: "p", elementIds: ["f"] }, IDENTITY, new Set());
    r.drawScene({ id: "p", elementIds: ["f"] }, IDENTITY, new Set());
    expect(reads).toBe(1);
    expect(paths).toHaveLength(1);
    expect([paths[0]?.moves, paths[0]?.lines, paths[0]?.closes]).toEqual([2, 6, 2]);
    expect(fill.mock.calls.filter((c) => (c as unknown[])[1] === "evenodd")).toHaveLength(2);
    expect(scene.log).toContain("fill #facc15");
  });

  it("C8 fill : sans anneaux lisibles, rien n'est dessiné", () => {
    const src: SceneSource = {
      element: (id) => ({ id, kind: "fill", transform: [1, 0, 0, 1, 0, 0], fill: { color: "#facc15", w: 10, h: 10 } }),
      outline: () => null,
      fillRings: () => null,
    };
    const scene = new FakeCtx();
    const r = new Canvas2DRenderer(asCtx(scene), asCtx(new FakeCtx()), src, { makePath: () => new FakePath() as unknown as Path2D });
    r.resize(100, 100, 1);
    r.drawScene({ id: "p", elementIds: ["f"] }, IDENTITY, new Set());
    expect(scene.log).not.toContain("fill #facc15");
  });

  it("C8 traceRings : un sous-chemin fermé par anneau ; compte illisible ou anneau tronqué : lecture arrêtée", () => {
    const p = new FakePath();
    traceRings(p, [3, 0, 0, 1, 0, 0, 1, 2.5, 9, 9]);
    expect([p.moves, p.lines, p.closes]).toEqual([1, 2, 1]);
    const q = new FakePath();
    traceRings(q, [4, 0, 0, 1, 0]);
    expect([q.moves, q.lines, q.closes]).toEqual([0, 0, 0]);
  });
});

describe("C11a : rendu transparent (P14)", () => {
  const page = { id: "p", elementIds: [] };
  const src: SceneSource = { element: () => null, outline: () => null };
  it("transparent : clearRect, ni pourtour ni fond peints", () => {
    const scene = new FakeCtx();
    const r = new Canvas2DRenderer(asCtx(scene), asCtx(new FakeCtx()), src, { makePath: () => new FakePath() as unknown as Path2D, transparent: true });
    r.resize(800, 600, 1);
    r.drawScene(page, IDENTITY, new Set());
    expect(scene.log).toContain("clearRect");
    expect(scene.log).not.toContain(`fillRect ${SURROUND_COLOR}`);
    expect(scene.log.some((l) => l.startsWith("fillRect") && l.includes(PAGE_BACKGROUND))).toBe(false);
  });
  it("transparent : l'aperçu de la gomme partielle ne peint ni fond ni pourtour (pas de traînée sur le bureau)", () => {
    const live = new FakeCtx();
    const r = new Canvas2DRenderer(asCtx(new FakeCtx()), asCtx(live), src, { makePath: () => new FakePath() as unknown as Path2D, transparent: true });
    r.resize(100, 100, 1);
    r.drawScene(page, IDENTITY, new Set());
    r.drawLive({ strokes: [], erasers: [{ path: new Float32Array([0, 0, 50, 50]), radius: 6, mode: "partial" }] }, IDENTITY);
    expect(live.log.filter((l) => l.startsWith("stroke"))).toEqual([]);
  });
  it("opaque : l'aperçu de la gomme partielle repeint toujours fond puis pourtour", () => {
    const live = new FakeCtx();
    const r = new Canvas2DRenderer(asCtx(new FakeCtx()), asCtx(live), src, { makePath: () => new FakePath() as unknown as Path2D });
    r.resize(100, 100, 1);
    r.drawScene(page, IDENTITY, new Set());
    r.drawLive({ strokes: [], erasers: [{ path: new Float32Array([0, 0, 50, 50]), radius: 6, mode: "partial" }] }, IDENTITY);
    expect(live.log.filter((l) => l.startsWith("stroke"))).toEqual([`stroke ${PAGE_BACKGROUND} 16`, `stroke ${SURROUND_COLOR} 16`]);
  });
  it("défaut : pourtour puis fond peints, aucun clearRect (rendu inchangé)", () => {
    const scene = new FakeCtx();
    const r = new Canvas2DRenderer(asCtx(scene), asCtx(new FakeCtx()), src, { makePath: () => new FakePath() as unknown as Path2D });
    r.resize(800, 600, 1);
    r.drawScene(page, IDENTITY, new Set());
    expect(scene.log).toContain(`fillRect ${SURROUND_COLOR}`);
    expect(scene.log).not.toContain("clearRect");
  });
  it("createCanvas2DRenderer : scène alpha seulement si transparent", () => {
    const asked: unknown[] = [];
    const canvas = (ctx: FakeCtx) => ({ getContext: (_k: string, o?: unknown) => { asked.push(o); return asCtx(ctx); } }) as unknown as HTMLCanvasElement;
    createCanvas2DRenderer(canvas(new FakeCtx()), canvas(new FakeCtx()), src, { transparent: true });
    createCanvas2DRenderer(canvas(new FakeCtx()), canvas(new FakeCtx()), src);
    expect(asked[0]).toEqual({ alpha: true });
    expect(asked[2]).toEqual({ alpha: false });
  });
  it("createCanvas2DRenderer : scène alpha aussi quand des trous de scène sont demandés (OI69, T12)", () => {
    const asked: unknown[] = [];
    const canvas = (ctx: FakeCtx) => ({ getContext: (_k: string, o?: unknown) => { asked.push(o); return asCtx(ctx); } }) as unknown as HTMLCanvasElement;
    createCanvas2DRenderer(canvas(new FakeCtx()), canvas(new FakeCtx()), src, { webHoles: { live: () => false } });
    expect(asked[0]).toEqual({ alpha: true });
  });
});

// OG11 (T8) : trace complète d'un contexte — chaque appel avec ses arguments, chaque propriété affectée avec sa valeur.
// `FakeCtx.log` ne voit ni `globalAlpha`, ni `lineCap`, ni les coordonnées : un relevé sur lui ne prouverait pas
// « au pixel près ». `bezierCurveTo` est ajouté, `quadraticCurveTo` et `roundRect` non (comme `RecordingContext2D`).
class CurveCtx extends FakeCtx {
  bezierCurveTo(): void { this.log.push("bezierCurveTo"); }
}
type Call = readonly unknown[];
function tracing(): { ctx: CanvasRenderingContext2D; calls: Call[]; base: CurveCtx } {
  const base = new CurveCtx();
  const calls: Call[] = [];
  const norm = (v: unknown): unknown => (Array.isArray(v) ? [...(v as unknown[])] : typeof v === "object" && v !== null ? "<obj>" : v);
  const ctx = new Proxy(base, {
    get(t, k) {
      const v: unknown = Reflect.get(t, k, t);
      if (typeof v !== "function" || typeof k !== "string") return v;
      return (...a: unknown[]) => {
        calls.push([k, ...a.map(norm)]);
        return (v as (...x: unknown[]) => unknown).apply(t, a);
      };
    },
    set(t, k, v) {
      if (typeof k === "string") calls.push([`${k}=`, norm(v)]);
      return Reflect.set(t, k, v, t);
    },
  });
  return { ctx: ctx as unknown as CanvasRenderingContext2D, calls, base };
}
const withLook = (look: unknown): SceneSource => ({
  element: (id) => {
    const v = VIEWS[id];
    return v === undefined ? null : ({ ...v, ...(look === undefined ? {} : { look }) } as ElementView);
  },
  outline: (id) => (id === "a" ? square : null),
});
const BOX: Bounds = { x0: 0, y0: 0, x1: 400, y1: 300 };
/** `paintContent` (export, même `paintElement` que l'écran) des éléments `ids`, aspect `look` posé sur chacun. */
function traceContent(ids: string[], look?: unknown): Call[] {
  const r = new Canvas2DRenderer(asCtx(new FakeCtx()), asCtx(new FakeCtx()), withLook(look), { makePath: () => new FakePath() as unknown as Path2D });
  const t = tracing();
  r.paintContent(t.ctx, { id: "p", elementIds: ids }, BOX, 1);
  return t.calls;
}
/** Calque d'édition seul (aperçu d'une forme) sur la scène. */
function traceOverlay(shape: Record<string, unknown>): Call[] {
  const t = tracing();
  const r = new Canvas2DRenderer(t.ctx, asCtx(new FakeCtx()), withLook(undefined), { makePath: () => new FakePath() as unknown as Path2D });
  r.resize(400, 300, 1);
  t.calls.length = 0;
  r.drawScene({ id: "p", elementIds: [] }, IDENTITY, new Set(), { ...EMPTY_OVERLAY, shapes: [shape as never] });
  return t.calls;
}

// Relevé sur `main` AVANT toute modification de canvas2d.ts (console.log(JSON.stringify(...)) une fois, recopié tel quel).
const ARCHITECTE_RECT_MAIN: readonly Call[] = [
  ["save"],
  ["setTransform",1,0,0,1,-0,-0], // -rect.x0 * scale : -0 (JSON.stringify l’efface)
  ["beginPath"],
  ["rect",0,0,400,300],
  ["clip"],
  ["save"],
  ["transform",1,0,0,1,10,20],
  ["beginPath"],
  ["rect",0,0,200,100],
  ["strokeStyle=","#1e40af"],
  ["lineWidth=",4],
  ["lineCap=","round"],
  ["lineJoin=","round"],
  ["stroke"],
  ["restore"],
  ["restore"],
];
const ARCHITECTE_SCENE_MAIN: readonly Call[] = [
  ["save"],
  ["setTransform",1,0,0,1,-0,-0], // -rect.x0 * scale : -0 (JSON.stringify l’efface)
  ["beginPath"],
  ["rect",0,0,400,300],
  ["clip"],
  ["save"],
  ["transform",1,0,0,1,5,6],
  ["fillStyle=","#000000"],
  ["fill","<obj>","nonzero"],
  ["restore"],
  ["save"],
  ["transform",1,0,0,1,0,0],
  ["beginPath"],
  ["ellipse",25,15,25,15,0,0,6.283185307179586],
  ["fillStyle=","#ff0000"],
  ["fill"],
  ["strokeStyle=","#1e40af"],
  ["lineWidth=",4],
  ["lineCap=","round"],
  ["lineJoin=","round"],
  ["stroke"],
  ["restore"],
  ["save"],
  ["transform",1,0,0,1,0,0],
  ["beginPath"],
  ["moveTo",0,0],
  ["lineTo",100,0],
  ["moveTo",89.1243065555602,-5.071419140888394],
  ["lineTo",100,0],
  ["lineTo",89.1243065555602,5.071419140888391],
  ["strokeStyle=","#1e40af"],
  ["lineWidth=",4],
  ["lineCap=","round"],
  ["lineJoin=","round"],
  ["stroke"],
  ["restore"],
  ["save"],
  ["transform",1,0,0,1,0,0],
  ["font=","20px \"Atkinson Hyperlegible\", system-ui, sans-serif"],
  ["measureText","un"],
  ["font=","20px \"Atkinson Hyperlegible\", system-ui, sans-serif"],
  ["measureText","un"],
  ["font=","20px \"Atkinson Hyperlegible\", system-ui, sans-serif"],
  ["measureText","un"],
  ["font=","20px \"Atkinson Hyperlegible\", system-ui, sans-serif"],
  ["measureText","un deux"],
  ["font=","20px \"Atkinson Hyperlegible\", system-ui, sans-serif"],
  ["measureText","un deux"],
  ["font=","20px \"Atkinson Hyperlegible\", system-ui, sans-serif"],
  ["measureText","un deux"],
  ["font=","20px \"Atkinson Hyperlegible\", system-ui, sans-serif"],
  ["measureText","trois"],
  ["font=","20px \"Atkinson Hyperlegible\", system-ui, sans-serif"],
  ["measureText","trois"],
  ["textBaseline=","top"],
  ["font=","20px \"Atkinson Hyperlegible\", system-ui, sans-serif"],
  ["fillStyle=","#000000"],
  ["fillText","un deux",0,0],
  ["font=","20px \"Atkinson Hyperlegible\", system-ui, sans-serif"],
  ["fillStyle=","#000000"],
  ["fillText","trois",0,25],
  ["restore"],
  ["restore"],
];
// Aperçu relevé de nouveau après la fusion d'OG4 (fond de page de `main` changé par OG4, non touché par OG11).
const ARCHITECTE_APERCU_MAIN: readonly Call[] = [
  ["setTransform",1,0,0,1,0,0],
  ["fillStyle=","#ffffff"],
  ["fillStyle=","#ffffff"],
  ["fillStyle=","#f5f5f8"],
  ["fillRect",0,0,400,300],
  ["setTransform",1,0,0,1,0,0],
  ["fillStyle=","#ffffff"],
  ["fillRect",0,0,400,300],
  ["save"],
  ["transform",1,0,0,1,100,50],
  ["beginPath"],
  ["rect",0,0,200,150],
  ["strokeStyle=","#000000"],
  ["lineWidth=",4],
  ["lineCap=","round"],
  ["lineJoin=","round"],
  ["stroke"],
  ["restore"],
];

describe("OG11 (T8) — rendu net inchangé", () => {
  it("architecte au pixel près : mêmes appels qu'avant (rectangle, scène, aperçu), aspect absent ou neutre", () => {
    const preview = { shape: "rect", x0: 300, y0: 200, x1: 100, y1: 50, style: { color: "#000000", width: 4 }, fill: null };
    // Aspect absent, vide ou à ses valeurs neutres (opacité 100) : exactement la suite d'appels de main.
    for (const look of [undefined, {}, { opacity: 100 }]) {
      expect(traceContent(["r"], look)).toEqual(ARCHITECTE_RECT_MAIN);
      expect(traceContent(["a", "e", "f", "t"], look)).toEqual(ARCHITECTE_SCENE_MAIN);
      expect(traceOverlay(look === undefined ? preview : { ...preview, look, seed: 0 })).toEqual(ARCHITECTE_APERCU_MAIN);
    }
    expect(ARCHITECTE_RECT_MAIN.length).toBeGreaterThan(0);
  });
});

const RECT_R = { shape: "rect" as const, w: 200, h: 100, fill: null };
const PEN_R = { color: "#1e40af", width: 4 };
const named = (calls: readonly Call[], name: string): Call[] => calls.filter((c) => c[0] === name);
/** Appels entre le `save` de l'élément (après la découpe de `paintContent`) et son `restore`. */
const elementPart = (calls: readonly Call[]): Call[] => calls.slice(calls.findIndex((c) => c[0] === "clip") + 1, -1);

describe("OG11 (T8) — tirets, alpha, angles, roughjs", () => {
  it("architecte au pixel près : paintShape exporté, aspect absent ou vide, graine 0 — la suite de main", () => {
    const inner = ARCHITECTE_RECT_MAIN.slice(ARCHITECTE_RECT_MAIN.findIndex((c) => c[0] === "transform") + 1, -2);
    expect(inner.length).toBeGreaterThan(0);
    const a = tracing();
    paintShape(a.ctx, RECT_R, PEN_R);
    expect(a.calls).toEqual(inner);
    const b = tracing();
    paintShape(b.ctx, RECT_R, PEN_R, {}, 0);
    expect(b.calls).toEqual(inner);
  });

  it("tirets, alpha, angles en Bézier : setLineDash [8, 12], globalAlpha 0,5 dans le save/restore de l'élément, jamais roundRect ni quadraticCurveTo", () => {
    const calls = traceContent(["r"], { strokeStyle: "dashed", roundness: "round", opacity: 50 });
    const part = elementPart(calls);
    expect(part[0]).toEqual(["save"]);
    expect(part[part.length - 1]).toEqual(["restore"]);
    expect(part).toContainEqual(["globalAlpha=", 0.5]);
    expect(part).toContainEqual(["setLineDash", [8, 12]]);
    const dash = part.findIndex((c) => c[0] === "setLineDash" && (c[1] as number[]).length > 0);
    const stroke = part.findIndex((c) => c[0] === "stroke");
    expect(dash).toBeGreaterThan(-1);
    expect(stroke).toBeGreaterThan(dash);
    expect(calls.some((c) => c[0] === "roundRect" || c[0] === "quadraticCurveTo" || c[0] === "rect" && c[3] === 200)).toBe(false);
    expect(named(part, "bezierCurveTo")).toHaveLength(4);
    // Coins à min(0,25 · min(w, h), 32) = 25 : le premier côté va de (25, 0) à (175, 0).
    expect(named(part, "moveTo")[0]).toEqual(["moveTo", 25, 0]);
    expect(named(part, "lineTo")[0]).toEqual(["lineTo", 175, 0]);
  });

  it("pointillés : setLineDash [0, 6 + w] ; alpha posé aussi sur un trait et un texte (dans leur save/restore)", () => {
    expect(elementPart(traceContent(["r"], { strokeStyle: "dotted" }))).toContainEqual(["setLineDash", [0, 10]]);
    for (const id of ["a", "t"]) {
      const part = elementPart(traceContent([id], { opacity: 40 }));
      expect(part[0]).toEqual(["save"]);
      expect(part).toContainEqual(["globalAlpha=", 0.4]);
      expect(part[part.length - 1]).toEqual(["restore"]);
    }
  });

  it("aperçu et objet posé : même empreinte (graine du geste)", () => {
    const look = { roughness: 1 as const, seed: 7 };
    const a = tracing();
    paintShape(a.ctx, RECT_R, { color: "#000000", width: 4 }, look, 7);
    const curves = named(a.calls, "bezierCurveTo");
    expect(curves.length).toBeGreaterThan(0);
    const preview = traceOverlay({ shape: "rect", x0: 0, y0: 0, x1: 200, y1: 100, style: { color: "#000000", width: 4 }, fill: null, look, seed: 7 });
    expect(named(preview, "bezierCurveTo")).toEqual(curves);
    expect(named(elementPart(traceContent(["r"], look)), "bezierCurveTo")).toEqual(curves);
    const other = tracing();
    paintShape(other.ctx, RECT_R, { color: "#000000", width: 4 }, { roughness: 1, seed: 8 }, 8);
    expect(named(other.calls, "bezierCurveTo")).not.toEqual(curves);
  });

  it("graine absente : seedOf(id) de l'élément ; aperçu : alpha de son aspect", async () => {
    const { seedOf } = await import("./sketch");
    const a = tracing();
    paintShape(a.ctx, RECT_R, PEN_R, { roughness: 2 }, seedOf("r"));
    expect(named(elementPart(traceContent(["r"], { roughness: 2 })), "bezierCurveTo")).toEqual(named(a.calls, "bezierCurveTo"));
    const preview = traceOverlay({ shape: "rect", x0: 0, y0: 0, x1: 200, y1: 100, style: { color: "#000000", width: 4 }, fill: null, look: { opacity: 50 } });
    expect(preview).toContainEqual(["globalAlpha=", 0.5]);
  });

  /** Motif de tirets en vigueur à chaque `stroke` (suivi des `setLineDash`). */
  const dashAtStrokes = (calls: readonly Call[]): number[][] => {
    let cur: number[] = [];
    const out: number[][] = [];
    for (const c of calls) {
      if (c[0] === "setLineDash") cur = c[1] as number[];
      else if (c[0] === "stroke") out.push(cur);
    }
    return out;
  };

  it("flèche en tirets : pointe pleine (ailes sans tirets, fût en tirets), net et roughjs", () => {
    const arrow = { shape: "arrow" as const, w: 100, h: 0, fill: null };
    const net = tracing();
    paintShape(net.ctx, arrow, PEN_R, { strokeStyle: "dashed" }, 0);
    expect(dashAtStrokes(net.calls)).toEqual([[8, 12], []]);
    const rough = tracing();
    paintShape(rough.ctx, arrow, PEN_R, { strokeStyle: "dashed", roughness: 1 }, 5);
    expect(dashAtStrokes(rough.calls)).toEqual([[8, 12], [], []]);
    const dotted = tracing();
    paintShape(dotted.ctx, arrow, PEN_R, { strokeStyle: "dotted", roughness: 1 }, 5);
    expect(dashAtStrokes(dotted.calls)).toEqual([[0, 10], [0, 9], [0, 9]]);
    // Trait plein : un seul tracé pour le fût et les ailes, comme au socle.
    const solid = tracing();
    paintShape(solid.ctx, arrow, PEN_R);
    expect(named(solid.calls, "stroke")).toHaveLength(1);
  });

  it("roughjs en cache : une génération par élément entre deux rendus ; un changement d'aspect la rappelle", () => {
    const spy = vi.spyOn(RoughGenerator.prototype, "rectangle");
    try {
      let look: unknown = { roughness: 1 };
      const src: SceneSource = {
        element: (id) => ({ ...VIEWS[id], look }) as ElementView,
        outline: () => null,
      };
      const r = new Canvas2DRenderer(asCtx(new FakeCtx()), asCtx(new FakeCtx()), src, { makePath: () => new FakePath() as unknown as Path2D });
      const page = { id: "p", elementIds: ["r"] };
      r.paintContent(tracing().ctx, page, BOX, 1);
      r.paintContent(tracing().ctx, page, BOX, 1);
      expect(spy).toHaveBeenCalledTimes(1);
      look = { roughness: 2 };
      r.paintContent(tracing().ctx, page, BOX, 1);
      expect(spy).toHaveBeenCalledTimes(2);
      r.invalidate({ ids: ["r"], removed: [], full: false } as never);
      r.paintContent(tracing().ctx, page, BOX, 1);
      expect(spy).toHaveBeenCalledTimes(3);
    } finally {
      spy.mockRestore();
    }
  });

  it("opacité du trait vif : style.opacity du canvas d'interaction, remise à \"\" sans opacité", () => {
    const { r, live } = make({});
    const style = { opacity: "" };
    Object.assign(live.canvas, { style });
    r.resize(100, 100, 1);
    r.drawLive({ strokes: [{ outline: square, color: "#1e40af" }], erasers: [], opacity: 50 } as never, IDENTITY);
    expect(style.opacity).toBe("0.5");
    r.drawLive({ strokes: [], erasers: [] }, IDENTITY);
    expect(style.opacity).toBe("");
    r.drawLive({ strokes: [{ outline: square, color: "#1e40af" }], erasers: [], opacity: 100 } as never, IDENTITY);
    expect(style.opacity).toBe("");
  });
});

describe("pointes, hachures et alignement (OG11, lot 2)", () => {
  const pen = { color: "#112233", width: 4 };
  const arrow = { shape: "arrow" as const, w: 100, h: 0, fill: null };
  const paint = (look: Parameters<typeof paintShape>[3], s: Parameters<typeof paintShape>[1] = arrow): FakeCtx => {
    const c = new FakeCtx();
    paintShape(asCtx(c), s, pen, look);
    return c;
  };
  const count = (c: FakeCtx, name: string): number => c.log.filter((l) => l.startsWith(name)).length;

  it("pointe aucune : le fût seul", () => {
    const c = paint({ endArrowhead: "none" });
    expect(c.path).toEqual([["M", 0, 0], ["L", 100, 0]]);
    expect(count(c, "stroke")).toBe(1);
  });
  it("pointe flèche par défaut : inchangée (un seul tracé fût + ailes)", () => {
    const c = paint(undefined);
    expect(count(c, "stroke")).toBe(1);
    expect(c.path.length).toBe(5);
  });
  it("pointe triangle pleine", () => {
    const c = paint({ endArrowhead: "triangle" });
    expect(c.log.some((l) => l.startsWith("fill "))).toBe(true);
    expect(c.log).toContain("closePath");
  });
  it("pointe triangle creux : fermé, sans remplissage", () => {
    const c = paint({ endArrowhead: "triangle_outline" });
    expect(c.log).toContain("closePath");
    expect(count(c, "fill")).toBe(0);
  });
  it("pointes aux deux bouts : ailes aussi côté départ", () => {
    const c = new FakeCtx();
    arrowhead(asCtx(c), "arrow", 0, 0, 100, 0, 4);
    const [, w1, w2] = [c.path[0], c.path[0], c.path[2]];
    expect(c.path[1]).toEqual(["L", 0, 0]);
    expect((w1 as [string, number, number])[1]).toBeGreaterThan(0);
    expect((w2 as [string, number, number])[1]).toBeGreaterThan(0);
    const both = paint({ startArrowhead: "triangle", endArrowhead: "triangle" });
    expect(count(both, "fill ")).toBe(2);
  });
  it("hachures en Architecte : un fond avec fillStyle passe par roughjs (traits fins, pas de rect net)", () => {
    const c = new FakeCtx();
    (c as unknown as { bezierCurveTo: () => void }).bezierCurveTo = () => c.log.push("bezierCurveTo");
    paintShape(asCtx(c), { shape: "rect", w: 100, h: 50, fill: "#fef08a" }, pen, { fillStyle: "hachure" });
    expect(count(c, "rect")).toBe(0);
    expect(c.log.some((l) => l.startsWith("stroke #fef08a 2"))).toBe(true);
  });
  it("texte centré", () => {
    const c = new FakeCtx();
    const line: RichLine = { top: 0, height: 45, size: 36, segments: [{ text: "Bonjour", x: 0, width: 70, style: { size: 36, bold: false, italic: false, underline: false, font: null, color: null, script: null } }] };
    paintText(asCtx(c), [line], "#000000", 200, "center");
    expect(c.texts[0]?.x).toBe(65);
    const r = new FakeCtx();
    paintText(asCtx(r), [line], "#000000", 200, "right");
    expect(r.texts[0]?.x).toBe(130);
    const l = new FakeCtx();
    paintText(asCtx(l), [line], "#000000");
    expect(l.texts[0]?.x).toBe(0);
  });
});

/** Même cas que `webgl2.test.ts` « cadre de page (T9) » : cadre 1920 × 1080 vu à z = 0,05 (96 × 54 px en (10, 20)). */
describe("Canvas2DRenderer — cadre de page (DA4, T9)", () => {
  const pageView = (mode?: string) => ({ id: "p", elementIds: [], width: 1920, height: 1080, backdrop: null, ...(mode === undefined ? {} : { mode }) });
  const far: Camera = { zoom: 0.05, tx: 10, ty: 20 };
  const partial = { strokes: [], erasers: [{ path: new Float32Array([0, 0, 100, 0]), radius: 6, mode: "partial" as const }] };

  it("infini : aucun pourtour, fond sur toute la vue", () => {
    const { r, scene, live } = make({});
    r.resize(200, 100, 2);
    r.drawScene(pageView("infinite"), far, new Set());
    expect(scene.log.filter((l) => l.startsWith("fillRect"))).toEqual([`fillRect ${PAGE_BACKGROUND}`]);
    expect(scene.rects[0]).toEqual([0, 0, 400, 200]);
    r.drawLive(partial, far);
    expect(live.log.filter((l) => l.startsWith("stroke"))).toEqual([`stroke ${PAGE_BACKGROUND} 16`]);
  });

  it("infini : la couleur de fond de la page couvre toute la vue", () => {
    const { r, scene } = make({});
    r.resize(200, 100, 1);
    r.drawScene({ ...pageView("infinite"), background: "#bfdbfe" }, far, new Set());
    expect(scene.log.filter((l) => l.startsWith("fillRect"))).toEqual(["fillRect #bfdbfe"]);
    expect(scene.rects[0]).toEqual([0, 0, 200, 100]);
  });

  it("page : pourtour sous le cadre 1080", () => {
    const { r, scene, live } = make({});
    r.resize(200, 100, 1);
    r.drawScene(pageView(), far, new Set());
    expect(scene.log.filter((l) => l.startsWith("fillRect"))).toEqual([`fillRect ${SURROUND_COLOR}`, `fillRect ${PAGE_BACKGROUND}`]);
    expect(scene.rects[1]).toEqual([0, 0, 1920, 1080]);
    r.drawLive(partial, far);
    expect(live.log.filter((l) => l.startsWith("stroke"))).toEqual([`stroke ${PAGE_BACKGROUND} 16`, `stroke ${SURROUND_COLOR} 16`]);
  });
});

describe("Canvas2DRenderer.colorAt (OG23, T8)", () => {
  it("colorAt : #rrggbb, null hors tampon", () => {
    const scene = new FakeCtx();
    const asked: number[][] = [];
    let px = [255, 128, 0, 255];
    (scene as unknown as { getImageData: unknown }).getImageData = (x: number, y: number, w: number, h: number) => {
      asked.push([x, y, w, h]);
      return { data: new Uint8ClampedArray(px) };
    };
    const r = new Canvas2DRenderer(asCtx(scene), null, { element: () => null, outline: () => null });
    r.resize(100, 50, 2);
    expect(r.colorAt(10.4, 5)).toBe("#ff8000");
    expect(asked[0]).toEqual([21, 10, 1, 1]);
    expect(r.colorAt(-1, 5)).toBeNull();
    expect(r.colorAt(100, 5)).toBeNull();
    expect(r.colorAt(5, 50)).toBeNull();
    expect(asked).toHaveLength(1);
    px = [10, 20, 30, 0];
    expect(r.colorAt(5, 5)).toBeNull();
  });
});

/** Contexte factice qui note aussi les courbes et les arcs (T6, OG12). */
class PathCtx extends FakeCtx {
  readonly calls: string[] = [];
  readonly arcs: number[][] = [];
  bezierCurveTo(a: number, b: number, c: number, d: number, e: number, f: number): void { this.calls.push(`bezier ${[a, b, c, d, e, f].join(",")}`); }
  arc(x: number, y: number, r: number): void { this.arcs.push([x, y, r]); this.calls.push(`arc ${x},${y},${r}`); }
  override moveTo(x = 0, y = 0): void { super.moveTo(x, y); this.calls.push(`move ${x},${y}`); }
  override lineTo(x = 0, y = 0): void { super.lineTo(x, y); this.calls.push(`line ${x},${y}`); }
  override rect(x = 0, y = 0, w = 0, h = 0): void { super.rect(); this.calls.push(`rect ${x},${y},${w},${h}`); }
  override fill(): void { super.fill(); this.calls.push("fill"); }
  override stroke(): void { super.stroke(); this.calls.push("stroke"); }
}

describe("canvas2d : lignes à points, pointes neuves, calque d'édition (OG12 T6)", () => {
  const line = { shape: "line" as const, w: 100, h: 0, fill: null, points: [50, -80] };
  it("traceShape : polyligne par moveTo et lineTo", () => {
    const c = new PathCtx();
    traceShape(asCtx(c), line, 2);
    expect(c.calls).toEqual(["move 0,0", "line 50,-80", "line 100,0"]);
  });
  it("traceShape : courbe en deux bezierCurveTo (contrôles de catmullRom)", () => {
    const c = new PathCtx();
    traceShape(asCtx(c), line, 2, false, { roundness: "round" });
    const exp = catmullRom([[0, 0], [50, -80], [100, 0]]).map(([, c1, c2, p]) => `bezier ${[...c1, ...c2, ...p].join(",")}`);
    expect(exp).toHaveLength(2);
    expect(c.calls).toEqual(["move 0,0", ...exp]);
  });
  it("arrowhead bar : segment perpendiculaire de longueur max(12, 3 × w) centré sur la pointe", () => {
    const c = new PathCtx();
    expect(arrowhead(asCtx(c), "bar", 100, 0, 0, 0, 4)).toBe(true);
    expect(c.calls).toEqual(["move 100,6", "line 100,-6"]);
  });
  it("arrowhead circle : disque plein de rayon max(4, 1,5 × w) un rayon en arrière", () => {
    const c = new PathCtx();
    expect(arrowhead(asCtx(c), "circle", 100, 0, 0, 0, 4, "#112233")).toBe(true);
    expect(c.arcs).toEqual([[94, 0, 6]]);
    expect(c.calls).toContain("fill");
    const o = new PathCtx();
    expect(arrowhead(asCtx(o), "circle_outline", 100, 0, 0, 0, 4)).toBe(true);
    expect(o.arcs).toEqual([[94, 0, 6]]);
    expect(o.calls).not.toContain("fill");
  });
  it("pointe losange : quatre sommets, fermée ; pleine remplie", () => {
    // w = 4 : L = max(6, 8) = 8, demi-largeur 4,8 ; pointe en (100, 0), fût venant de la gauche.
    const c = new PathCtx();
    expect(arrowhead(asCtx(c), "diamond", 100, 0, 0, 0, 4, "#112233")).toBe(true);
    expect(c.calls.slice(0, 4)).toEqual(["move 100,0", "line 92,4.8", "line 84,0", "line 92,-4.8"]);
    expect(c.log).toContain("closePath");
    expect(c.calls).toContain("fill");
    const o = new PathCtx();
    expect(arrowhead(asCtx(o), "diamond_outline", 100, 0, 0, 0, 4)).toBe(true);
    expect(o.log).toContain("closePath");
    expect(o.calls).not.toContain("fill");
  });
  it("flèche à points : les ailes suivent le dernier segment", () => {
    const c = new PathCtx();
    traceShape(asCtx(c), { ...line, shape: "arrow" }, 4);
    const w = headWings(100, 0, 50, -80, 4)!;
    expect(c.calls).toEqual(["move 0,0", "line 50,-80", "line 100,0", `move ${w[0]},${w[1]}`, "line 100,0", `line ${w[2]},${w[3]}`]);
  });
  it("paintShape : pointe de début barre sur le premier segment d'une flèche à points", () => {
    const c = new PathCtx();
    paintShape(asCtx(c), { ...line, shape: "arrow" }, { color: "#000000", width: 4 }, { startArrowhead: "bar" });
    // Orientée par le premier segment (0, 0) → (50, -80), non par la corde vers (100, 0).
    const d = Math.hypot(50, 80);
    expect(c.calls).toContain(`move ${(-80 / d) * 6},${(-50 / d) * 6}`);
  });
  it("paintShape : sans points ni aspect, mêmes appels qu'avant (segment)", () => {
    const c = new PathCtx();
    paintShape(asCtx(c), { shape: "line", w: 10, h: 5, fill: null }, { color: "#000000", width: 2 });
    expect(c.calls.filter((l) => l.startsWith("move") || l.startsWith("line"))).toEqual(["move 0,0", "line 10,5"]);
  });
  it("calque : poignées de points, surlignage avec 4 ancres, quatre « + »", () => {
    const c = new PathCtx();
    const el = { id: "t", kind: "shape" as const, transform: [1, 0, 0, 1, 10, 20] as const, style: { color: "#000000", width: 2 }, shape: { shape: "rect" as const, w: 80, h: 40, fill: null } };
    const src = { element: (id: string) => (id === "t" ? el : null), outline: () => null } as unknown as SceneSource;
    const r = new Canvas2DRenderer(asCtx(c), asCtx(new FakeCtx()), src, { makePath: () => new FakePath() as unknown as Path2D });
    r.drawScene({ id: "p", elementIds: [] }, IDENTITY, new Set(), {
      ...EMPTY_OVERLAY,
      points: [{ x: 0, y: 0, kind: "point", selected: false }, { x: 50, y: 0, kind: "point", selected: true }, { x: 25, y: 0, kind: "mid", selected: false }],
      bind: { id: "t", anchors: [[1, 2], [3, 4], [5, 6], [7, 8]] },
      links: [{ dir: "up", x: 1, y: 1 }, { dir: "right", x: 2, y: 2 }, { dir: "down", x: 3, y: 3 }, { dir: "left", x: 4, y: 4 }],
    });
    // 3 poignées + 4 ancres + 4 « + » = 11 disques ; OG71 (D32) : le milieu est un « + » de 28 px, comme les copies liées.
    expect(c.arcs).toHaveLength(11);
    expect(c.arcs.filter((a) => a[2] === 5)).toHaveLength(2);
    expect(c.arcs.filter((a) => a[2] === 4)).toHaveLength(4);
    expect(c.arcs.filter((a) => a[2] === 14)).toHaveLength(1 + 4);
  });
  it("OG71 (D32) : poignée de milieu dessinée en « + » : disque de 28 px, signe de 12 px", () => {
    const c = new PathCtx();
    const src = { element: () => null, outline: () => null } as unknown as SceneSource;
    const r = new Canvas2DRenderer(asCtx(c), asCtx(new FakeCtx()), src, { makePath: () => new FakePath() as unknown as Path2D });
    r.drawScene({ id: "p", elementIds: [] }, IDENTITY, new Set(), { ...EMPTY_OVERLAY, points: [{ x: 25, y: 0, kind: "mid", selected: false }] });
    expect(c.arcs).toEqual([[25, 0, 14]]);
    expect(c.calls).toEqual(expect.arrayContaining(["move 19,0", "line 31,0", "move 25,-6", "line 25,6"]));
  });
  it("OG71 (D22) : le calque du Tracé est peint par paintTrace, au-dessus du chrome", () => {
    const c = new PathCtx();
    const src = { element: () => null, outline: () => null } as unknown as SceneSource;
    const r = new Canvas2DRenderer(asCtx(c), asCtx(new FakeCtx()), src, { makePath: () => new FakePath() as unknown as Path2D });
    r.drawScene({ id: "p", elementIds: [] }, IDENTITY, new Set(), { ...EMPTY_OVERLAY, trace: { ring: { x: 10, y: 20, r: 12 }, witness: null, halo: null, elastic: null } });
    expect(c.arcs).toContainEqual([10, 20, 12]);
  });
  it("OG73 axe : overlay.axis tracé, 2 px écran, TRACE_RING_COLOR", () => {
    class AxisCtx extends PathCtx {
      override stroke(): void {
        super.stroke();
        const me = this as unknown as { strokeStyle: unknown; lineWidth: unknown };
        this.calls.push(`styled ${String(me.strokeStyle)} ${String(me.lineWidth)}`);
      }
    }
    const c = new AxisCtx();
    const src = { element: () => null, outline: () => null } as unknown as SceneSource;
    const r = new Canvas2DRenderer(asCtx(c), asCtx(new FakeCtx()), src, { makePath: () => new FakePath() as unknown as Path2D });
    r.drawScene({ id: "p", elementIds: [] }, { ...IDENTITY, zoom: 2 }, new Set(), { ...EMPTY_OVERLAY, axis: [280, -100, 280, 400] });
    const i = c.calls.indexOf("move 280,-100");
    expect(i).toBeGreaterThanOrEqual(0);
    expect(c.calls[i + 1]).toBe("line 280,400");
    expect(c.calls.slice(i)).toContain(`styled ${TRACE_RING_COLOR} 1`);
  });
  it("OT70 : repères d'alignement : liseré blanc de 4 px d'écran sous un trait violet de 2 px, 12 px de plus à chaque bout, à tout zoom", () => {
    class GuideCtx extends PathCtx {
      override stroke(): void {
        super.stroke();
        const me = this as unknown as { strokeStyle: unknown; lineWidth: unknown };
        this.calls.push(`styled ${String(me.strokeStyle)} ${String(me.lineWidth)}`);
      }
    }
    const c = new GuideCtx();
    const src = { element: () => null, outline: () => null } as unknown as SceneSource;
    const r = new Canvas2DRenderer(asCtx(c), asCtx(new FakeCtx()), src, { makePath: () => new FakePath() as unknown as Path2D });
    r.drawScene({ id: "p", elementIds: [] }, { ...IDENTITY, zoom: 2 }, new Set(), { ...EMPTY_OVERLAY, guides: [[400, 150, 400, 700]] });
    expect(c.calls.filter((x) => x === "move 400,144")).toHaveLength(2);
    expect(c.calls).toContain("line 400,706");
    expect(c.calls.filter((x) => x.startsWith("styled"))).toEqual(["styled #ffffff 2", `styled ${TRACE_RING_COLOR} 1`]);
  });
  it("OG73 Point : poignée d'origine du Repère : anneau de 12 px écran (24 px), plein puis tracé", () => {
    const c = new PathCtx();
    const src = { element: () => null, outline: () => null } as unknown as SceneSource;
    const r = new Canvas2DRenderer(asCtx(c), asCtx(new FakeCtx()), src, { makePath: () => new FakePath() as unknown as Path2D });
    r.drawScene({ id: "p", elementIds: [] }, { ...IDENTITY, zoom: 2 }, new Set(), { ...EMPTY_OVERLAY, origin: { x: 400, y: 300, active: false } });
    const i = c.calls.indexOf("arc 400,300,6");
    expect(i).toBeGreaterThanOrEqual(0);
    expect(c.calls.slice(i, i + 3)).toEqual(["arc 400,300,6", "fill", "stroke"]);
  });
  it("OH47 centre de rotation : anneau de la poignée d'origine (12 px écran), puis sa croix ; sans center, aucun anneau", () => {
    const c = new PathCtx();
    const src = { element: () => null, outline: () => null } as unknown as SceneSource;
    const r = new Canvas2DRenderer(asCtx(c), asCtx(new FakeCtx()), src, { makePath: () => new FakePath() as unknown as Path2D });
    r.drawScene({ id: "p", elementIds: [] }, { ...IDENTITY, zoom: 2 }, new Set(), { ...EMPTY_OVERLAY, center: { x: 400, y: 300, active: true } });
    const i = c.calls.indexOf("arc 400,300,6");
    expect(i).toBeGreaterThanOrEqual(0);
    expect(c.calls.slice(i, i + 3)).toEqual(["arc 400,300,6", "fill", "stroke"]);
    const after = c.calls.slice(i + 3);
    expect(after.filter((k) => k.startsWith("move")).length).toBeGreaterThanOrEqual(2);
    expect(after.filter((k) => k.startsWith("line")).length).toBeGreaterThanOrEqual(2);
    const none = new PathCtx();
    new Canvas2DRenderer(asCtx(none), asCtx(new FakeCtx()), src, { makePath: () => new FakePath() as unknown as Path2D })
      .drawScene({ id: "p", elementIds: [] }, { ...IDENTITY, zoom: 2 }, new Set(), EMPTY_OVERLAY);
    expect(none.calls).not.toContain("arc 400,300,6");
  });
  it("calque : une image accrochable est surlignée par sa boîte d'accroche (OG12 C2)", () => {
    const c = new PathCtx();
    const el = { id: "i", kind: "image" as const, transform: [1, 0, 0, 1, 10, 20] as const };
    const src = { element: (id: string) => (id === "i" ? el : null), outline: () => null, bounds: () => ({ x0: 10, y0: 20, x1: 110, y1: 80 }) } as unknown as SceneSource;
    const r = new Canvas2DRenderer(asCtx(c), asCtx(new FakeCtx()), src, { makePath: () => new FakePath() as unknown as Path2D });
    r.drawScene({ id: "p", elementIds: [] }, IDENTITY, new Set(), { ...EMPTY_OVERLAY, bind: { id: "i", anchors: [[1, 2], [3, 4], [5, 6], [7, 8]] } });
    expect(c.calls).toContain("rect 10,20,100,60");
    expect(c.calls).toContain("stroke");
  });
});

describe("OJ39 : glisser un grand tableau", () => {
  const cell = (row: string, col: string, text: string) => ({ row, col, text, fill: null, shade: null, spans: [{ text, attrs: {} }] });
  /** 6 × 6 cases ; la lecture du cœur rend un tableau neuf à chaque appel, comme `element()` du vrai cœur. */
  const grid = (): TableElement => ({
    id: "tb",
    kind: "table",
    transform: [1, 0, 0, 1, 10, 20],
    table: {
      color: "#000000", size: 36, merges: [],
      cols: Array.from({ length: 6 }, (_, i) => ({ id: `c${i}`, width: 240 })),
      rows: Array.from({ length: 6 }, (_, i) => ({ id: `r${i}`, height: 64 })),
      cells: Array.from({ length: 36 }, (_, i) => cell(`r${Math.floor(i / 6)}`, `c${i % 6}`, `x${i}`)),
    },
  });
  const overlay = (dx: number) => ({ ...EMPTY_OVERLAY, ghosts: [{ id: "tb", matrix: [1, 0, 0, 1, dx, 0] as const }] });

  it("le tableau glissé n'est lu qu'une fois ; relu après un changement ; le dessin reste le même à chaque pas", () => {
    let reads = 0;
    const src: SceneSource = { element: () => (reads++, grid()), outline: () => null };
    const scene = new FakeCtx();
    const r = new Canvas2DRenderer(asCtx(scene), null, src, { makePath: () => new FakePath() as unknown as Path2D });
    const page = { id: "p", elementIds: ["tb"] };
    r.drawScene(page, IDENTITY, new Set(["tb"]), overlay(5));
    const readsFirst = reads;
    const texts = scene.log.filter((l) => l.startsWith("fillText"));
    expect(texts).toHaveLength(36);
    for (const dx of [15, 25, 35]) {
      scene.log.length = 0;
      r.drawScene(page, IDENTITY, new Set(["tb"]), overlay(dx));
      expect(scene.log.filter((l) => l.startsWith("fillText"))).toEqual(texts);
      expect(scene.log).toContain(`transform 1,0,0,1,${dx},0`);
    }
    // Le glisser est fini (plus de fantôme) : la lecture est oubliée ; un `Change` oublie aussi celle du glisser en cours.
    expect(reads).toBe(readsFirst);
    r.drawScene(page, IDENTITY, new Set(), EMPTY_OVERLAY);
    const idle = reads;
    r.drawScene(page, IDENTITY, new Set(["tb"]), overlay(5));
    expect(reads).toBe(idle + 1);
    const before = reads;
    r.invalidate({ ...NO_CHANGE, ids: ["tb"] });
    r.drawScene(page, IDENTITY, new Set(["tb"]), overlay(15));
    expect(reads).toBeGreaterThan(before);
  });

  it("une case réécrite après un changement est repeinte avec son nouveau texte, même en fantôme", () => {
    let word = "avant";
    const src: SceneSource = { element: () => ({ ...grid(), table: { ...grid().table, cells: [cell("r0", "c0", word)] } }), outline: () => null };
    const scene = new FakeCtx();
    const r = new Canvas2DRenderer(asCtx(scene), null, src, { makePath: () => new FakePath() as unknown as Path2D });
    const page = { id: "p", elementIds: ["tb"] };
    r.drawScene(page, IDENTITY, new Set(["tb"]), overlay(5));
    expect(scene.log.filter((l) => l.startsWith("fillText")).join()).toContain("avant");
    word = "apres";
    r.invalidate({ ...NO_CHANGE, ids: ["tb"] });
    scene.log.length = 0;
    r.drawScene(page, IDENTITY, new Set(["tb"]), overlay(15));
    expect(scene.log.filter((l) => l.startsWith("fillText")).join()).toContain("apres");
  });
});

describe("paintCellTexts (D15, S8 ; même peintre pour l'écran et le PDF)", () => {
  it("D15 : case centrée au milieu : texte décalé dans le cadre ; sans alignement : coin intérieur, comme avant", () => {
    const t: TableData = {
      color: "#000000", size: 36, merges: [],
      cols: [{ id: "a", width: 240 }, { id: "b", width: 240 }], rows: [{ id: "r", height: 164 }],
      cells: [
        { row: "r", col: "a", text: "ab", fill: null, shade: null, spans: [{ text: "ab", attrs: {} }], ha: "center", va: "middle" },
        { row: "r", col: "b", text: "ab", fill: null, shade: null, spans: [{ text: "ab", attrs: {} }] },
      ],
    };
    const m = (s: string) => s.length * 10;
    const ctx = new FakeCtx();
    const boxes = cellTextBoxes(t);
    const lines = boxes.map((b) => layoutRich(b.spans, { size: 36 }, b.w, m));
    paintCellTexts(asCtx(ctx), t, boxes, lines);
    expect(ctx.log).toContain("transform 1,0,0,1,8,59.5");
    expect(ctx.log).toContain("transform 1,0,0,1,248,8");
    expect(ctx.texts.map((x) => x.x)).toEqual([102, 0]);
    // Collision (G11) : le point posé 5 après le « a » dessiné (8 + 102, 59,5) est sur « a » par le même cadre.
    const f = cellTextFrame(t, { row: 0, col: 0 }, 45);
    expect(offsetAt(t.cells[0]!.spans, { size: 36 }, f.w, m, 8 + 102 + 5 - f.x, 59.5 + 5 - f.y, f.ha)).toBe(0);
  });
});

describe("canvas2d : losange et ligne fermée (OG12 lot 2a)", () => {
  const pen = { color: "#000000", width: 2 };
  it("losange : quatre sommets, chemin fermé, fond", () => {
    const f = new FakeCtx();
    paintShape(asCtx(f), { shape: "diamond", w: 100, h: 60, fill: "#ff0000" }, pen);
    expect(f.path).toEqual([["M", 50, 0], ["L", 100, 30], ["L", 50, 60], ["L", 0, 30]]);
    expect(f.log).toContain("closePath");
    expect(f.log.some((l) => l.startsWith("fill "))).toBe(true);
  });
  it("ligne fermée remplie : chemin fermé, fill avant stroke", () => {
    const f = new FakeCtx();
    paintShape(asCtx(f), { shape: "line", w: 0, h: 50, fill: "#ff0000", points: [100, 0, 100, 50], polygon: true }, pen);
    expect(f.path).toEqual([["M", 0, 0], ["L", 100, 0], ["L", 100, 50], ["L", 0, 50]]);
    const closeAt = f.log.indexOf("closePath");
    expect(closeAt).toBeGreaterThan(-1);
    const fillAt = f.log.findIndex((l) => l.startsWith("fill "));
    expect(fillAt).toBeGreaterThan(closeAt);
    expect(fillAt).toBeLessThan(f.log.map((l) => l.startsWith("stroke ")).lastIndexOf(true));
  });
  it("ligne ouverte : ni fond ni fermeture", () => {
    const f = new FakeCtx();
    paintShape(asCtx(f), { shape: "line", w: 100, h: 0, fill: "#ff0000", points: [50, 40] }, pen);
    expect(f.log).not.toContain("closePath");
    expect(f.log.some((l) => l.startsWith("fill "))).toBe(false);
  });
});

describe("OG33 lot 2b : poignée de rotation", () => {
  const edit = {
    ghosts: [{ id: "a", matrix: [1, 0, 0, 1, 100, 0] as const }],
    shapes: [{ shape: "rect" as const, x0: 300, y0: 200, x1: 100, y1: 50, style: { color: "#000000", width: 4 }, fill: null }],
    frame: { x0: 0, y0: 0, x1: 50, y1: 50 },
    handles: true,
    band: { x0: 1, y0: 1, x1: 2, y1: 2 },
  };
  it("poignée de rotation : noResize : cadre sans ses huit poignées de taille", () => {
    const { r, scene } = makeViews();
    r.drawScene({ id: "p", elementIds: [] }, IDENTITY, new Set(), { ...edit, noResize: true });
    expect(scene.log.filter((l) => l === "rect")).toHaveLength(1 + 1 + 1);
  });
  it("poignée de rotation : peinte avec rotate, jamais sans poignées", () => {
    const paint = (o: Partial<typeof edit> & { rotate?: boolean }): number => {
      const { r, scene } = makeViews();
      r.drawScene({ id: "p", elementIds: [] }, IDENTITY, new Set(), { ...edit, ...o });
      return scene.log.length;
    };
    expect(paint({ rotate: true })).toBeGreaterThan(paint({}));
    expect(paint({ rotate: true, handles: false })).toBe(paint({ handles: false }));
  });
});

describe("Canvas2DRenderer — axes du repère (OG73 T17)", () => {
  const AXES = "#aa0000";
  const axesScene = (over: { visible?: boolean; above?: boolean; levelVisible?: boolean } = {}) => {
    const doc = realCore.blank();
    const p = doc.pageIds()[0] ?? "";
    doc.apply({ type: "AddShape", page: p, shape: "rect", x0: 100, y0: 100, x1: 200, y1: 200, style: { color: "#000000", width: 4 }, fill: null });
    const ax: GridLevel = { ...gridLevel("axes", 40, AXES), lineWidth: 2, visible: over.levelVisible ?? true };
    doc.apply({ type: "SetGrid", page: p, grid: { visible: over.visible ?? true, snap: false, above: over.above ?? false, levels: [gridLevel("squares", 40, "#7b68ee"), ax] } });
    const scene = new FakeCtx();
    const r = new Canvas2DRenderer(asCtx(scene), null, doc, { makePath: () => new FakePath() as unknown as Path2D });
    r.resize(800, 600, 1);
    return { doc, p, scene, r };
  };
  const order = (f: FakeCtx) => f.log.filter((l) => l.startsWith("stroke"));

  it("OG73 T17 axes : peints après la grille du dessous et avant les éléments", () => {
    const { doc, p, scene, r } = axesScene();
    r.drawScene({ id: p, elementIds: doc.elementIds(p) }, IDENTITY, new Set());
    const o = order(scene);
    const g = o.indexOf("stroke #7b68ee 1");
    const a = o.indexOf(`stroke ${AXES} 2`);
    const e = o.indexOf("stroke #000000 4");
    expect(g).toBeGreaterThanOrEqual(0);
    expect(a).toBeGreaterThan(g);
    expect(e).toBeGreaterThan(a);
  });

  it("OH71 axes : la grille donnée par la page de la scène est lue telle quelle, sans `page()` de plus (PF29)", () => {
    const { doc, p, scene } = axesScene();
    let reads = 0;
    const src = { ...doc, element: (id: string) => doc.element(id), outline: (id: string) => doc.outline(id), page: (id: string) => (reads++, doc.page(id)) } as unknown as typeof doc;
    const r = new Canvas2DRenderer(asCtx(scene), null, src, { makePath: () => new FakePath() as unknown as Path2D });
    r.resize(800, 600, 1);
    const grid = doc.page(p)?.grid ?? null;
    reads = 0;
    r.drawScene({ id: p, elementIds: doc.elementIds(p), grid }, IDENTITY, new Set());
    expect(order(scene)).toContain(`stroke ${AXES} 2`);
    expect(reads).toBe(0);
  });

  it("OG73 T17 axes : grille au-dessus : axes après les éléments", () => {
    const { doc, p, scene, r } = axesScene({ above: true });
    r.drawScene({ id: p, elementIds: doc.elementIds(p) }, IDENTITY, new Set());
    const o = order(scene);
    expect(o.indexOf(`stroke ${AXES} 2`)).toBeGreaterThan(o.indexOf("stroke #000000 4"));
    expect(o.indexOf(`stroke ${AXES} 2`)).toBeGreaterThan(o.indexOf("stroke #7b68ee 1"));
  });

  it("OG73 T17 axes : grille invisible ou niveau invisible : aucun axe", () => {
    for (const over of [{ visible: false }, { levelVisible: false }]) {
      const { doc, p, scene, r } = axesScene(over);
      r.drawScene({ id: p, elementIds: doc.elementIds(p) }, IDENTITY, new Set());
      expect(scene.log).not.toContain(`stroke ${AXES} 2`);
    }
  });

  it("OG73 T17 axes : export (paintContent) : mêmes axes, l'aperçu de la galerie passe avant la grille du document", () => {
    const { doc, p, r } = axesScene();
    const out = new FakeCtx();
    r.paintContent(asCtx(out), { id: p, elementIds: doc.elementIds(p) }, { x0: 0, y0: 0, x1: 800, y1: 600 }, 1);
    expect(out.log).toContain(`stroke ${AXES} 2`);
    r.setGridPreview({ page: p, grid: gridOf([gridLevel("squares", 40, "#7b68ee")]) });
    const noAxes = new FakeCtx();
    r.paintContent(asCtx(noAxes), { id: p, elementIds: doc.elementIds(p) }, { x0: 0, y0: 0, x1: 800, y1: 600 }, 1);
    expect(noAxes.log).not.toContain(`stroke ${AXES} 2`);
  });
});

describe("OG91 texte justifié au dessin", () => {
  it("OG91 (D13) souligné continu d'une ligne justifiée : blancs étirés compris", () => {
    const measure = (s: string, size: number): number => (s.length * size) / 2;
    const lines = layoutRich([{ text: "aa bb cc dd ee", attrs: { underline: true } }], { size: 20 }, 85, measure, undefined, "justify");
    const c = new FakeCtx();
    paintText(asCtx(c), lines, "#000000", 85, "justify");
    expect(c.rects.slice(0, 5).map(([x, , w]) => [x, w])).toEqual([[0, 20], [20, 12.5], [32.5, 20], [52.5, 12.5], [65, 20]]);
  });
});

describe("OH46 : exposant et indice dessinés (M1, #7)", () => {
  const bySize = (s: string, size: number): number => s.length * size;
  /** « x » puis « 2 » en exposant ou en indice, taille 36 : une ligne en haut 0, de taille 36. */
  const drawn = (script: "super" | "sub", underline = false): FakeCtx => {
    const c = new FakeCtx();
    const lines = layoutRich([{ text: "x", attrs: {} }, { text: "2", attrs: underline ? { script, underline } : { script } }], { size: 36 }, 1000, bySize);
    expect([lines[0]?.top, lines[0]?.size]).toEqual([0, 36]);
    paintText(asCtx(c), lines, "#000000");
    return c;
  };

  it("OH46 : exposant dessiné plus petit et plus haut", () => {
    const c = drawn("super");
    expect(c.texts.map((t) => t.text)).toEqual(["x", "2"]);
    expect(c.texts[0]?.y).toBe(0);
    expect(c.texts[0]?.font).toContain("36px");
    expect(c.texts[1]?.font).toContain("22.32px");
    expect(c.texts[1]?.x).toBe(36);
    expect(c.texts[1]?.y).toBeCloseTo(-2.016, 9);
  });

  it("OH46 : indice", () => {
    const c = drawn("sub", true);
    expect(c.texts[1]?.font).toContain("22.32px");
    expect(c.texts[1]?.y).toBeCloseTo(16.704, 9);
    // Souligné à la taille affichée, sous l'indice.
    const [x, y, w, h] = c.rects[0] ?? [];
    expect(x).toBe(36);
    expect(y).toBeCloseTo(16.704 + 22.32 * 0.92, 9);
    expect(w).toBeCloseTo(22.32, 9);
    expect(h).toBeCloseTo(22.32 / 16, 9);
  });
});

describe("Canvas2DRenderer — dégradé (OH68, D22)", () => {
  const GL = ["linear", 1, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0, 0, 0, "#ff0000", 1, "#0000ff"] as const;
  const GR = ["radial", 1, 0, 0, 1, 0, 0, 0.5, 0.5, 0, 0.5, 0.5, 0.5, 0, "#ff0000", 0.5, "#00ff00", 1, "#0000ff"] as const;
  const shape = (gradient: unknown, extra: object = {}) => ({ shape: "rect" as const, w: 200, h: 100, fill: "#336699", gradient, ...extra }) as never;
  const run = (s: never, look?: object) => {
    const f = new FakeCtx();
    paintShape(asCtx(f), s, PEN_R, look);
    return f;
  };
  const fromSave = (f: FakeCtx): string[] => f.log.slice(f.log.indexOf("save"));

  it("OH68 dégradé : rect linéaire : save, clip, transform boîte × m, gradient linear, fillRect, restore, puis stroke", () => {
    const f = run(shape(GL));
    expect(fromSave(f)).toEqual(["save", "clip", "transform 200,0,0,100,0,0", "gradient linear 0,0,1,0", "fillRect gradient-linear", "restore", "stroke #1e40af 4"]);
    expect(f.log).not.toContain("fill #336699");
  });

  it("OH68 dégradé : contour importé sans contour source (couleur du 1er arrêt) : tracé avec le dégradé, repère local", () => {
    const f = new FakeCtx();
    paintShape(asCtx(f), shape(GL), { color: "#FF0000", width: 0.5 });
    expect(f.log.slice(-2)).toEqual(["gradient linear 0,0,200,0", "stroke gradient-linear 0.5"]);
  });

  it("OH68 dégradé : contour réel (couleur hors arrêt) : garde sa couleur, aucun dégradé au trait", () => {
    const f = run(shape(GL));
    expect(f.log.at(-1)).toBe("stroke #1e40af 4");
    expect(f.log.filter((l) => l.startsWith("gradient"))).toHaveLength(1);
  });

  it("OH68 dégradé : radial sans contour source : trait au dégradé radial", () => {
    const f = new FakeCtx();
    paintShape(asCtx(f), shape(GR), { color: "#ff0000", width: 0.5 });
    expect(f.log.at(-1)).toBe("stroke gradient-radial 0.5");
  });

  it("OH68 dégradé : forme sans dégradé de la couleur d'un arrêt : trait uni inchangé", () => {
    const f = new FakeCtx();
    paintShape(asCtx(f), { shape: "rect", w: 200, h: 100, fill: "#336699" } as never, { color: "#ff0000", width: 0.5 });
    expect(f.log.at(-1)).toBe("stroke #ff0000 0.5");
  });

  it("OH68 dégradé : radial : createRadialGradient(x0, y0, r0, x1, y1, r1), arrêts dans l'ordre", () => {
    const f = new FakeCtx();
    let made: unknown;
    const orig = f.createRadialGradient.bind(f);
    f.createRadialGradient = (...a: [number, number, number, number, number, number]) => (made = orig(...a));
    paintShape(asCtx(f), shape(GR), PEN_R);
    expect(f.log).toContain("gradient radial 0.5,0.5,0,0.5,0.5,0.5");
    expect((made as { stops: unknown }).stops).toEqual([[0, "#ff0000"], [0.5, "#00ff00"], [1, "#0000ff"]]);
  });

  it("OH68 dégradé : rugosité 1 : aucun createLinearGradient, remplissage à la couleur fill", () => {
    const t = tracing();
    paintShape(t.ctx, shape(GL), PEN_R, { roughness: 1, seed: 3 });
    expect(t.calls.some((c) => c[0] === "createLinearGradient" || c[0] === "createRadialGradient")).toBe(false);
    expect(t.calls).toContainEqual(["fillStyle=", "#336699"]);
  });

  it("OH68 dégradé : repli couleur unie : linéaire p0 = p1 ou m de dét. 0 → fill #… seul", () => {
    const same = ["linear", 1, 0, 0, 1, 0, 0, 0.3, 0.3, 0, 0.3, 0.3, 0, 0, "#ff0000", 1, "#0000ff"];
    const f = run(shape(same));
    expect(f.log.some((l) => l.startsWith("gradient"))).toBe(false);
    expect(f.log).toContain("fill #336699");
    const sing = ["linear", 1, 1, 1, 1, 0, 0, 0, 0, 0, 1, 0, 0, 0, "#ff0000", 1, "#0000ff"];
    const g = run(shape(sing));
    expect(g.log.some((l) => l.startsWith("gradient"))).toBe(false);
    expect(g.log).toContain("fill #336699");
    const h = run(shape(undefined));
    expect(h.log).toContain("fill #336699");
  });

  it("OH68 dégradé : ligne fermée : repère = boîte des sommets", () => {
    const s = { shape: "line" as const, w: 100, h: 50, fill: "#336699", polygon: true as const, points: [100, 0, 100, 50, 0, 50], gradient: GL } as never;
    const f = run(s);
    expect(f.log).toContain("transform 100,0,0,50,0,0");
    expect(f.log).toContain("fillRect gradient-linear");
  });

  it("OH68 dégradé : le calque d'édition garde le dégradé de la forme", () => {
    const f = new FakeCtx();
    paintShape(asCtx(f), shape(GL), PEN_R);
    expect(paintGradient(asCtx(new FakeCtx()), decodeGradient(GL as never)!, [200, 0, 0, 100, 0, 0])).toBe(true);
    expect(f.log).toContain("fillRect gradient-linear");
  });
});

describe("OI68 cadres : coupe, habillage, rien à l'export", () => {
  const frameView = (id: string, x: number, label?: string): ElementView => ({
    id, kind: "unknown", transform: [1, 0, 0, 1, x, 0], unknown: { sourceKind: "frame", w: 100, h: 100, ...(label !== undefined ? { label } : {}) },
  }) as unknown as ElementView;
  const stroke = (id: string, color: string): ElementView => ({ id, kind: "stroke", transform: [1, 0, 0, 1, 0, 0], style: { color, width: 4 } }) as ElementView;
  const boxes: Record<string, Bounds> = { inside: { x0: 10, y0: 10, x1: 30, y1: 30 }, astride: { x0: 90, y0: 10, x1: 190, y1: 30 }, outside: { x0: 300, y0: 10, x1: 320, y1: 30 } };
  const els: ElementView[] = [frameView("f", 0), stroke("inside", "#111111"), stroke("astride", "#222222"), stroke("outside", "#333333")];
  function draw(opts: { overlay?: Parameters<Canvas2DRenderer["drawScene"]>[3]; zoom?: number; forExport?: boolean; content?: boolean; list?: ElementView[] } = {}) {
    const list = opts.list ?? els;
    const scene = new FakeCtx();
    const src: SceneSource = {
      element: (id) => list.find((e) => e.id === id) ?? null,
      outline: () => square,
      bounds: (ids) => boxes[ids[0] ?? ""] ?? null,
    };
    const r = new Canvas2DRenderer(asCtx(scene), null, src, { makePath: () => new FakePath() as unknown as Path2D, ...(opts.forExport === true ? { forExport: true } : {}) });
    r.resize(400, 400, 1);
    const page = { id: "p", elementIds: list.map((e) => e.id) };
    if (opts.content === true) r.paintContent(asCtx(scene), page, { x0: 0, y0: 0, x1: 400, y1: 400 }, 1);
    else r.drawScene(page, { zoom: opts.zoom ?? 1, tx: 0, ty: 0 }, new Set(), opts.overlay);
    return scene;
  }
  /** Nombre de `clip` encore ouverts à la ligne `i` du journal (save/restore équilibrés). */
  const clips = (log: readonly string[], i: number): number => {
    const open: number[] = [];
    for (let k = 0; k < i; k++) {
      const l = log[k];
      if (l === "save") open.push(0);
      else if (l === "restore") open.pop();
      else if (l === "clip") open[open.length - 1] = (open[open.length - 1] ?? 0) + 1;
    }
    return open.reduce((a, b) => a + b, 0);
  };
  const clipped = (log: readonly string[], i: number, base = 0): boolean => clips(log, i) > base;

  it("OI68 un cadre n'est jamais peint en remplaçant gris (aucun fillRect PLACEHOLDER_FILL)", () => {
    const scene = draw({ list: [frameView("f", 0)] });
    expect(scene.log).not.toContain(`fillRect ${PLACEHOLDER_FILL}`);
    expect(scene.texts.some((t) => t.text === UNKNOWN_LABEL)).toBe(false);
  });

  it("OI68 un membre est peint sous un clip au rectangle du cadre ; un élément au centre dehors sans clip", () => {
    const { log } = draw();
    expect(clipped(log, log.indexOf("fill #111111"))).toBe(true);
    expect(clipped(log, log.indexOf("fill #222222"))).toBe(false); // centre (140, 20) hors du cadre 0-100
    expect(clipped(log, log.indexOf("fill #333333"))).toBe(false);
  });

  it("OI68 habillage : bord FRAME_EDGE à 1 px d'écran et nom « Diapo 1 » de taille constante quand il tient", () => {
    for (const zoom of [1, 2, 4]) {
      const scene = draw({ zoom });
      expect(scene.log).toContain(`stroke ${FRAME_EDGE} 1`);
      const name = scene.texts.find((t) => t.text === "Diapo 1");
      expect(name).toBeDefined();
      expect(name?.font).toBe(FRAME_NAME_FONT);
      expect(name?.fill).toBe(FRAME_NAME_COLOR);
      expect(name?.y).toBeLessThan(0 + 1e-9); // au-dessus du coin haut gauche (y écran 0)
    }
  });

  it("OI68 nom du cadre : la pile de polices des autres textes du canevas (Inter n'est pas chargée), repli sans empattements", () => {
    const name = draw().texts.find((t) => t.text === "Diapo 1");
    expect(name?.font).toBe(`500 14px ${TEXT_FONT_FAMILY}`);
    expect(name?.font.trim().endsWith("sans-serif")).toBe(true);
  });

  it("OI68 présentation : ni bord ni nom, masque FRAME_MASK hors du cadre montré (jamais à l'export)", () => {
    const scene = draw({ overlay: { ...EMPTY_OVERLAY, framesHidden: true, frameMask: { x0: 0, y0: 0, x1: 100, y1: 100 } } });
    expect(scene.log).not.toContain(`stroke ${FRAME_EDGE} 1`);
    expect(scene.texts.find((t) => t.text === "Diapo 1")).toBeUndefined();
    expect(scene.log.some((l) => l.includes(FRAME_MASK))).toBe(true);
    const plain = draw({ overlay: { ...EMPTY_OVERLAY, framesHidden: true } });
    expect(plain.log.some((l) => l.includes(FRAME_MASK))).toBe(false);
  });
  it("OI68 nom propre du cadre et coupe par « … » à la largeur du cadre à l'écran", () => {
    const scene = draw({ zoom: 0.25, list: [frameView("f", 0, "Une très longue diapositive")] });
    const t = scene.texts.find((x) => x.text.endsWith("…"));
    expect(t).toBeDefined();
    expect((t?.text.length ?? 0) * 10).toBeLessThanOrEqual(25); // cadre de 100 u à zoom 0,25 : 25 px (10 px par signe du faux contexte)
  });

  it("OI68 cadre choisi (picked) : FRAME_PICKED à 2 px ; clash : FRAME_CLASH", () => {
    const picked = draw({ overlay: { ...EMPTY_OVERLAY, picked: ["f"] } });
    expect(picked.log).toContain(`stroke ${FRAME_PICKED} 2`);
    expect(picked.log).not.toContain(`stroke ${FRAME_EDGE} 1`);
    const clash = draw({ overlay: { ...EMPTY_OVERLAY, clash: { x0: 50, y0: 0, x1: 150, y1: 100 } } });
    expect(clash.log).toContain(`stroke ${FRAME_CLASH} 2`);
  });

  it("OI68 framesHidden : ni bord ni nom", () => {
    const scene = draw({ overlay: { ...EMPTY_OVERLAY, framesHidden: true } });
    expect(scene.log).not.toContain(`stroke ${FRAME_EDGE} 1`);
    expect(scene.texts.some((t) => t.text === "Diapo 1")).toBe(false);
  });

  it("OI68 export (forExport) : ni bord ni nom, mais membre coupé", () => {
    const scene = draw({ forExport: true });
    expect(scene.log).not.toContain(`stroke ${FRAME_EDGE} 1`);
    expect(scene.texts.some((t) => t.text === "Diapo 1")).toBe(false);
  });

  it("OI68 paintContent : ni bord, ni nom, ni remplaçant ; membre coupé", () => {
    const { log, texts } = draw({ content: true });
    expect(log).not.toContain(`fillRect ${PLACEHOLDER_FILL}`);
    expect(log).not.toContain(`stroke ${FRAME_EDGE} 1`);
    expect(texts).toEqual([]);
    expect(clipped(log, log.indexOf("fill #111111"), 1)).toBe(true); // 1 : le clip de paintContent lui-même
    expect(clipped(log, log.indexOf("fill #222222"), 1)).toBe(false);
  });

  it("OI68 sans cadre dans la page : rendu identique (aucun clip de membre)", () => {
    const plain = [stroke("inside", "#111111")];
    const { log } = draw({ list: plain });
    expect(clipped(log, log.indexOf("fill #111111"))).toBe(false);
  });
});

describe("OS15 (E3-9)", () => {
  it("changer de page libère les contours de la page quittée", () => {
    const { r, calls } = make({ a: square, b: square });
    r.drawScene({ id: "p1", elementIds: ["a"] }, IDENTITY, new Set());
    r.drawScene({ id: "p1", elementIds: ["a"] }, IDENTITY, new Set());
    expect(calls).toEqual(["a"]);
    r.drawScene({ id: "p2", elementIds: ["b"] }, IDENTITY, new Set());
    r.drawScene({ id: "p1", elementIds: ["a"] }, IDENTITY, new Set());
    expect(calls).toEqual(["a", "b", "a"]);
  });
});
