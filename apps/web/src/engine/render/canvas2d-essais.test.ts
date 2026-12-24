// OS17 : essais de fluidité du rendu 2D (B1, B3, B4 d'OR90). Éteints, les opérations sont celles d'avant ; allumés, seuls
// changent ce qui est effacé, où l'opacité est posée et le genre de toile de scène, jamais ce qui est peint.
import { describe, expect, it } from "vitest";
import type { ElementView } from "../../core/api";
import { IDENTITY } from "../camera";
import { Canvas2DRenderer } from "./canvas2d";
import { asCtx, FakeCtx } from "./fake-ctx";
import { NO_TRIALS, type LiveLayer, type PageView, type RenderTrials, type SceneSource } from "./renderer";

const fakePath = (): Path2D => ({ moveTo() {}, lineTo() {}, closePath() {} }) as unknown as Path2D;
const square = new Float32Array([0, 0, 10, 0, 10, 10, 0, 10]);
const image = { id: "w", kind: "stroke", transform: [1, 0, 0, 1, 0, 0], style: { color: "#000000", width: 4 } } as unknown as ElementView;
const PAGE: PageView = { id: "p", elementIds: ["w"] };
const STROKE: LiveLayer = { strokes: [{ outline: square, color: "#1e40af" }], erasers: [] };
const EMPTY: LiveLayer = { strokes: [], erasers: [] };

/** Faux contexte avec la transformation courante, un style de toile et l'opacité lue à chaque remplissage. */
function liveCtx() {
  const ctx = new FakeCtx();
  const alphas: number[] = [];
  let m = { a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 };
  const set = ctx.setTransform.bind(ctx);
  const fill = ctx.fill.bind(ctx);
  const cleared: string[] = [];
  Object.assign(ctx, {
    clearRect(x: number, y: number, w: number, h: number) {
      cleared.push([x, y, w, h].join(","));
    },
    setTransform(a: number, b: number, c: number, d: number, e: number, f: number) {
      m = { a, b, c, d, e, f };
      set(a, b, c, d, e, f);
    },
    getTransform: () => m,
    fill(rule?: CanvasFillRule) {
      alphas.push(ctx.globalAlpha);
      fill(rule);
    },
  });
  const style = { opacity: "" };
  Object.assign(ctx.canvas, { style });
  return { ctx, alphas, style, cleared };
}

function make(flags: Partial<RenderTrials> = {}) {
  const trials = { ...NO_TRIALS, ...flags };
  const live = liveCtx();
  const scenes = [new FakeCtx()];
  const swaps: boolean[] = [];
  let webLive = false;
  const src: SceneSource = { element: () => image, outline: () => square };
  const r = new Canvas2DRenderer(asCtx(scenes[0]!), asCtx(live.ctx), src, {
    makePath: fakePath,
    webHoles: { live: () => webLive },
    swapScene: (alpha) => {
      swaps.push(alpha);
      scenes.push(new FakeCtx());
      return asCtx(scenes.at(-1)!);
    },
    trials: () => trials,
  });
  r.resize(200, 100, 2);
  const drawLive = (layer: LiveLayer): string[] => {
    live.cleared.length = 0;
    r.drawLive(layer, IDENTITY);
    return [...live.cleared];
  };
  return { r, trials, live, scenes, swaps, drawLive, web: (on: boolean) => (webLive = on) };
}

const clear = (x: number, y: number, w: number, h: number): string[] => [[x, y, w, h].join(",")];
const ALL = clear(0, 0, 400, 200);

describe("B1 : effacement limité au trait", () => {
  it("éteint : toute la toile à chaque image", () => {
    const c = make();
    for (const l of [STROKE, STROKE, EMPTY, EMPTY]) expect(c.drawLive(l)).toEqual(ALL);
  });

  it("allumé : la boîte du trait d'avant, élargie de 2 px ; une toile vide n'est plus touchée", () => {
    const c = make({ liveBox: true });
    expect(c.drawLive(STROKE)).toEqual(ALL); // contenu inconnu
    expect(c.drawLive(STROKE)).toEqual(clear(-2, -2, 24, 24));
    expect(c.drawLive(EMPTY)).toEqual(clear(-2, -2, 24, 24));
    expect(c.drawLive(EMPTY)).toEqual([]);
  });

  it("allumé : gomme ou taille changée, puis essai éteint : toute la toile", () => {
    const c = make({ liveBox: true });
    c.drawLive({ strokes: [], erasers: [{ path: new Float32Array([0, 0, 5, 5]), radius: 6, mode: "partial" }] });
    expect(c.drawLive(STROKE)).toEqual(ALL);
    c.r.resize(200, 100, 2);
    expect(c.drawLive(STROKE)).toEqual(ALL);
    c.trials.liveBox = false;
    expect(c.drawLive(STROKE)).toEqual(ALL);
  });
});

describe("B4 : opacité peinte", () => {
  const HALF: LiveLayer = { ...STROKE, opacity: 50 };

  it("éteint : opacité CSS sur la toile, trait peint opaque", () => {
    const c = make();
    c.drawLive(HALF);
    expect(c.live.style.opacity).toBe("0.5");
    expect(c.live.alphas).toEqual([1]);
  });

  it("allumé : aucune opacité CSS, trait peint à 0,5, puis le contexte revient à 1", () => {
    const c = make({ inkAlpha: true });
    c.drawLive(HALF);
    expect(c.live.style.opacity).toBe("");
    expect(c.live.alphas).toEqual([0.5]);
    expect(c.live.ctx.globalAlpha).toBe(1);
  });
});

describe("B3 : fond opaque", () => {
  const paint = (c: ReturnType<typeof make>): void => c.r.drawScene(PAGE, IDENTITY, new Set());

  it("éteint : jamais d'autre toile", () => {
    const c = make();
    paint(c);
    expect(c.swaps).toEqual([]);
  });

  it("allumé : toile sans alpha, avec alpha tant qu'un cadre web vit, et retour quand l'essai s'éteint", () => {
    const c = make({ opaqueScene: true });
    paint(c);
    paint(c);
    expect(c.swaps).toEqual([false]);
    c.web(true);
    paint(c);
    c.web(false);
    paint(c);
    c.trials.opaqueScene = false;
    paint(c);
    expect(c.swaps).toEqual([false, true, false, true]);
  });

  it("allumé : la toile neuve reçoit la taille et la même peinture que sans l'essai", () => {
    const off = make();
    paint(off);
    const on = make({ opaqueScene: true });
    paint(on);
    const fresh = on.scenes.at(-1)!;
    expect([fresh.canvas.width, fresh.canvas.height]).toEqual([400, 200]);
    expect(fresh.log).toEqual(off.scenes[0]!.log);
  });
});
