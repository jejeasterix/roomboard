import { describe, expect, it } from "vitest";
import type { ElementView, Matrix, ShapeData } from "../../core/api";
import type { Pt } from "../../core/shapes";
import { sectorRing } from "../maths/fractions";
import { Canvas2DRenderer, paintShape } from "./canvas2d";
import { asCtx, FakeCtx } from "./fake-ctx";
import { OP, RecordingContext2D } from "./record-ctx";
import { paintedBounds, paintRelief, paintRunShadow, RELIEF_REACH, reliefOf, reliefRuns, ReliefSprites, SPRITE_BYTES_MAX } from "./relief";
import { EMPTY_OVERLAY } from "./overlay";
import { SHADOW_MARGIN, snapshotName } from "./solid-shadow";

const I: Matrix = [1, 0, 0, 1, 0, 0];
const style = { color: "#1e1e1e", width: 2 };
const unit: ShapeData = { shape: "rect", w: 48, h: 48, fill: "#ffd43b" };
const at = (x: number, y: number): Matrix => [1, 0, 0, 1, x, y];
const block = (id: string, x: number, y: number, group?: string[], shape = unit): ElementView =>
  ({ id, kind: "shape", transform: at(x, y), style, shape, look: { relief: "block" }, ...(group ? { group } : {}) }) as unknown as ElementView;
const recorder = (): RecordingContext2D => {
  const r = new RecordingContext2D({ fillStyle: "#000000", font: "", measureText: () => ({ width: 0 }) as TextMetrics });
  r.page(200, 200);
  return r;
};
/** Contexte qui connaît sa matrice, comme un navigateur : sans elle, aucune copie d'écran. */
class ScreenCtx extends FakeCtx {
  m = [1, 0, 0, 1, 0, 0];
  constructor(w = 1000, h = 1000) {
    super();
    this.canvas.width = w;
    this.canvas.height = h;
  }
  getTransform(): DOMMatrix {
    const [a, b, c, d, e, f] = this.m;
    return { a, b, c, d, e, f } as DOMMatrix;
  }
}

describe("reliefOf : quelles formes ont un volume", () => {
  it("une forme à fond marquée ; ni sans marque, ni sans fond, ni dessinée à main levée, ni hachurée", () => {
    expect(reliefOf(unit, { relief: "block" })).toBe("block");
    expect(reliefOf(unit, undefined)).toBeNull();
    expect(reliefOf(unit, {})).toBeNull();
    expect(reliefOf({ ...unit, fill: null }, { relief: "block" })).toBeNull();
    expect(reliefOf(unit, { relief: "block", roughness: 1 })).toBeNull();
    expect(reliefOf(unit, { relief: "block", fillStyle: "hachure" })).toBeNull();
    expect(reliefOf(unit, { relief: "block", opacity: 50 })).toBeNull();
    expect(reliefOf({ shape: "line", w: 10, h: 10, fill: "#fff" }, { relief: "slab" })).toBeNull();
  });
  it("sans marque, le dessin plat d'avant, à l'appel près", () => {
    const f = new FakeCtx();
    paintShape(asCtx(f), unit, style);
    expect(f.log.filter((l) => /^(fill|stroke|gradient|transform)/.test(l))).toEqual(["fill #ffd43b", "stroke #1e1e1e 2"]);
  });
});

describe("paintRelief : dessin", () => {
  it("à l'export : aplats, transparence et dégradé, jamais une image", () => {
    const r = recorder();
    paintRelief(r as unknown as CanvasRenderingContext2D, unit, style, { relief: "block" }, "block", I, "all");
    const { images, drawn, ops } = r.encode();
    expect(images).toEqual([]);
    expect(drawn[0]).toBeGreaterThan(8);
    expect([...ops]).toContain(OP.fill);
  });
  it("le dessus garde la couleur exacte de la forme (une part prise reste #4dabf7)", () => {
    const f = new FakeCtx();
    paintRelief(asCtx(f), { ...unit, fill: "#4dabf7" }, style, undefined, "slab", I, "body");
    const fills = f.log.filter((l) => l.startsWith("fill "));
    // Un seul aplat, à la couleur exacte ; ensuite les arêtes seules, posées sur le bord.
    expect(fills[0]).toBe("fill #4dabf7");
    expect(fills.slice(1).every((l) => l.startsWith("fill rgba("))).toBe(true);
  });
  it("vue de dessus : aucun flanc sur une part ; un bloc a ses deux flancs", () => {
    const count = (kind: "block" | "slab"): number => {
      const f = new FakeCtx();
      paintRelief(asCtx(f), unit, style, undefined, kind, I, "body");
      return f.log.filter((l) => l === "fill #ffd43b").length;
    };
    expect(count("slab")).toBe(1);
    expect(count("block")).toBe(3);
  });
  it("l'ombre tombe en bas à droite de la page, même sur une forme tournée d'un quart de tour", () => {
    const shift = (m: Matrix): number[] => {
      const f = new FakeCtx();
      paintRelief(asCtx(f), unit, style, undefined, "slab", m, "all");
      const c = f.path.slice(0, 4); // première couche : le contour, déplacé sans élargir
      const [x, y] = [c.reduce((a, p) => a + p[1], 0) / 4 - 24, c.reduce((a, p) => a + p[2], 0) / 4 - 24];
      return [m[0] * x + m[2] * y, m[1] * x + m[3] * y].map((v) => Math.round(v));
    };
    expect(shift([0, 1, -1, 0, 0, 0])).toEqual(shift(I));
    expect(shift(I).every((v) => v > 0)).toBe(true);
  });
  it("arêtes : claires en haut et à gauche, sombres en bas et à droite, dans la page", () => {
    const bands = (m: Matrix): string[] => {
      const f = new FakeCtx();
      paintRelief(asCtx(f), unit, style, undefined, "slab", m, "body");
      return f.log.filter((l) => l.startsWith("fill rgba(")).sort();
    };
    expect(bands(I).filter((l) => l.includes("255"))).toHaveLength(2);
    expect(bands(I).filter((l) => l.includes("rgba(0, 0, 0"))).toHaveLength(2);
    expect(bands([0, 1, -1, 0, 0, 0])).toEqual(bands(I));
  });
  it("les parts d'un disque restent égales : même surface peinte, exactement celle du secteur", () => {
    const area = (i: number): number => {
      const ring = sectorRing([150, 150], 150, i, 8);
      const [ox, oy] = ring[0]!;
      const pts = ring.map(([x, y]) => [x - ox, y - oy] as const);
      const last = pts.at(-1)!;
      const f = new FakeCtx();
      paintRelief(asCtx(f), { shape: "line", polygon: true, w: last[0], h: last[1], points: pts.slice(1, -1).flat(), fill: "#ffffff" }, { color: "#1e1e1e", width: 3 }, undefined, "slab", I, "body");
      const p = f.path.slice(0, pts.length);
      return Math.abs(p.reduce((a, [, x, y], k) => a + x * p[(k + 1) % p.length]![2] - y * p[(k + 1) % p.length]![1], 0)) / 2;
    };
    const areas = Array.from({ length: 8 }, (_, i) => area(i));
    for (const a of areas) expect(a).toBeCloseTo(areas[0]!, 3);
    expect(areas[0]).toBeCloseTo((8 * 150 * 150 * Math.sin((2 * Math.PI) / 64)) / 2, 0);
  });
});

describe("reliefRuns : un groupe porte une seule ombre", () => {
  const order = (els: ElementView[]): string[] => {
    const out: string[] = [];
    reliefRuns(els.map((el) => ({ el, pre: null })), (run) => out.push(`ombre ${run.map((r) => r.el.id).join("")}`), ({ el }, part) => out.push(`${el.id} ${part}`));
    return out;
  };
  it("blocs groupés : l'ombre commune, puis les corps du haut à gauche au bas à droite", () => {
    expect(order([block("b", 0, 48, ["g"]), block("a", 0, 0, ["g"])])).toEqual(["ombre ba", "a body", "b body"]);
  });
  it("parts groupées : l'ordre de la page est gardé", () => {
    const part = (id: string, x: number): ElementView => ({ ...block(id, x, 0, ["g"]), look: { relief: "slab" } }) as ElementView;
    expect(order([part("b", 48), part("a", 0)])).toEqual(["ombre ba", "b body", "a body"]);
  });
  it("une unité posée sur une centaine, puis groupée, reste devant : l'ordre de la page est gardé", () => {
    expect(order([block("a", 0, 0, ["g"]), block("b", 48, 0, ["g"]), block("u", 10, 10, ["g"]), block("c", 0, 48, ["g"])]).slice(1)).toEqual(["a body", "b body", "u body", "c body"]);
  });
  it("formes libres ou groupes différents : chacune son ombre ; un groupe à cheval sur deux cadres : une ombre par cadre", () => {
    expect(order([block("a", 0, 0), block("b", 0, 48), block("c", 0, 96, ["g"]), block("d", 0, 144, ["h"])])).toEqual(["a all", "b all", "c all", "d all"]);
    const out: string[] = [];
    reliefRuns([0, 48, 96, 144].map((y) => ({ el: block(`${y}`, 0, y, ["g"]), pre: null })), (run) => out.push(run.map((r) => r.el.id).join("+")), () => undefined, ({ el }) => (el.transform[5] < 96 ? "A" : ""));
    expect(out).toEqual(["0+48", "96+144"]);
  });
  it("une dizaine tournée garde chaque dessus devant le flanc de sa voisine, à tout angle", () => {
    for (const deg of [0, 20, 135, 185, 200, 315]) {
      const [c, n] = [Math.cos((deg * Math.PI) / 180), Math.sin((deg * Math.PI) / 180)];
      const els = [0, 1, 2, 3].map((i) => ({ ...block(`${i}`, 0, 0, ["g"]), transform: [c, n, -n, c, -n * 48 * i, c * 48 * i] }) as unknown as ElementView);
      const depth = (e: string): number => 8 * els[Number(e[0])]!.transform[4] + 10 * els[Number(e[0])]!.transform[5];
      const seen = order(els).slice(1).map(depth);
      expect(seen, `${deg}°`).toEqual([...seen].sort((a, b) => a - b));
    }
  });
  it("disque à cheval sur un cadre, ou part cachée : toutes les ombres d'abord, aucune sur une part voisine", () => {
    const part = (id: string, x: number, opacity?: number): ElementView => ({ ...block(id, x, 0, ["g"]), look: { relief: "slab", ...(opacity === undefined ? {} : { opacity }) } }) as ElementView;
    const out: string[] = [];
    reliefRuns([part("a", 0), part("b", 48), part("c", 96, 0), part("d", 144)].map((el) => ({ el, pre: null })), (run) => out.push(`ombre ${run.map((r) => r.el.id).join("")}`), ({ el }) => out.push(el.id), ({ el }) => (el.id === "b" ? "A" : ""));
    expect(out).toEqual(["ombre acd", "ombre b", "a", "b", "c", "d"]);
  });
  it("l'ombre d'un groupe est un seul remplissage par couche : pas de tache aux joints", () => {
    const f = new FakeCtx();
    paintRunShadow(asCtx(f), [0, 48, 96].map((y, i) => ({ el: block(`u${i}`, 0, y, ["g"]), pre: null })), null);
    const fills = f.log.filter((l) => l.startsWith("fill "));
    expect(fills).toHaveLength(5);
    expect(f.path).toHaveLength(5 * 3 * 4);
  });
});

describe("ReliefSprites : copies d'écran", () => {
  const make = (layers: FakeCtx[]) => (w: number, h: number) => {
    const l = new FakeCtx();
    l.canvas.width = w;
    l.canvas.height = h;
    layers.push(l);
    return asCtx(l);
  };
  const paint = (s: ReliefSprites, c: FakeCtx, shape = unit): void => s.paint(asCtx(c), shape, style, { relief: "block" }, "block", I, "all");
  it("peinte directement la première fois, copiée la deuxième, réutilisée ensuite, au pixel entier", () => {
    const layers: FakeCtx[] = [];
    const s = new ReliefSprites(make(layers));
    const c = new ScreenCtx();
    paint(s, c);
    expect([layers.length, c.images.length]).toEqual([0, 0]);
    for (const [x, y] of [[100.4, 50.6], [300.2, 80.1]] as const) {
      c.m = [1, 0, 0, 1, x, y];
      paint(s, c);
    }
    expect([layers.length, c.images.length]).toEqual([1, 2]);
    for (const i of c.images) expect([i.x, i.y].every(Number.isInteger)).toBe(true);
  });
  it("OT91 : un visage a ses propres copies ; la même forme sans visage n'en prend pas une", () => {
    const layers: FakeCtx[] = [];
    const s = new ReliefSprites(make(layers));
    const c = new ScreenCtx();
    let painted = 0;
    const face = { key: "EUR/coin/200", edge: true, paint: () => void painted++ };
    for (const f of [face, face, null, null, face, null]) s.paint(asCtx(c), unit, style, { relief: "slab" }, "slab", I, "all", f);
    expect([layers.length, painted, c.images.length]).toEqual([2, 2, 4]);
  });
  it("OT93 : l'ombre d'une pièce trouée laisse le trou libre, dans chaque couche, seule ou dans un groupe", () => {
    let fills: Pt[][][] = [];
    let path: Pt[][] = [];
    const ctx = new Proxy(asCtx(new FakeCtx()), { get: (o, k) => k === "beginPath" ? () => void (path = []) : k === "moveTo" ? (x: number, y: number) => void path.push([[x, y]]) : k === "lineTo" ? (x: number, y: number) => void path.at(-1)!.push([x, y]) : k === "fill" ? () => void fills.push(path) : Reflect.get(o, k) });
    const ring = (r: number): Pt[] => [[50 - r, 50 - r], [50 + r, 50 - r], [50 + r, 50 + r], [50 - r, 50 + r]];
    const face = { key: "x", edge: false, hole: () => ring(12), paint: () => undefined };
    const coin: ShapeData = { ...unit, shape: "ellipse", w: 100, h: 100 };
    /** Tours de `rings` autour d'un point : 0, le remplissage ne le couvre pas. */
    const winding = (rings: Pt[][], [px, py]: Pt): number => rings.flatMap((r) => r.map((p, i) => [p, r[(i + 1) % r.length]!] as const)).reduce((n, [[x, y], [u, v]]) => {
      const side = (u - x) * (py - y) - (px - x) * (v - y);
      return n + (y <= py && v > py && side > 0 ? 1 : y > py && v <= py && side < 0 ? -1 : 0);
    }, 0);
    for (const cast of [
      () => paintRelief(ctx, coin, style, { relief: "slab" }, "slab", I, "all", face),
      () => paintRunShadow(ctx, [0, 200].map((x) => ({ el: block(`c${x}`, x, 0, ["g"], coin), pre: null })), null, () => face),
    ]) {
      fills = [];
      cast();
      expect(fills).toHaveLength(5);
      for (const f of fills) {
        for (const p of [[50, 50], [40, 40], [60, 60]] as const) expect(winding(f, p), p.join()).toBe(0);
        expect(winding(f, [50, 80])).not.toBe(0);
      }
    }
  });
  it("la copie contient tout ce qui est peint : part à angle aigu, forme tournée, forme étirée", () => {
    const ring = sectorRing([0, 0], 150, 11, 12);
    const last = ring.at(-1)!;
    const part: ShapeData = { shape: "line", polygon: true, w: last[0], h: last[1], points: ring.slice(1, -1).flat(), fill: "#4dabf7" };
    for (const [shape, kind] of [[part, "slab"], [unit, "block"]] as const) for (const m of [I, [0, 1, -1, 0, 0, 0], [0.7, 0.7, -0.7, 0.7, 0, 0], [3, 0, 0, 1, 0, 0]] as Matrix[]) {
      const layers: FakeCtx[] = [];
      const s = new ReliefSprites(make(layers));
      const c = new ScreenCtx();
      c.m = [...m];
      for (let i = 0; i < 2; i++) s.paint(asCtx(c), shape, style, { relief: kind }, kind, m, "all");
      const l = layers[0]!;
      const [a, b, d, e, x0, y0] = (l.log.find((t) => t.startsWith("setTransform")) ?? "").slice(13).split(",").map(Number) as [number, number, number, number, number, number];
      for (const [, x, y] of l.path) {
        const [px, py] = [a * x + d * y + x0, b * x + e * y + y0];
        expect(px >= 0 && py >= 0 && px <= l.canvas.width && py <= l.canvas.height, `${kind} ${m.join()} : ${px}, ${py}`).toBe(true);
      }
    }
  });
  it("une autre couleur ou un autre zoom a sa copie ; hors de l'écran, rien n'est peint", () => {
    const layers: FakeCtx[] = [];
    const s = new ReliefSprites(make(layers));
    const c = new ScreenCtx();
    for (let i = 0; i < 2; i++) for (const shape of [unit, { ...unit, fill: "#4dabf7" }]) for (const z of [1, 2]) {
      c.m = [z, 0, 0, z, 0, 0];
      paint(s, c, shape);
    }
    expect(layers.length).toBe(4);
    const n = c.images.length;
    c.m = [1, 0, 0, 1, 5000, 0];
    paint(s, c);
    expect(c.images.length).toBe(n);
  });
  it("deux groupes pareils partagent la copie de leur ombre, où qu'ils soient", () => {
    const layers: FakeCtx[] = [];
    const s = new ReliefSprites(make(layers));
    const c = new ScreenCtx();
    const run = (x: number) => [0, 48].map((y, i) => ({ el: block(`u${x}${i}`, x, y, [`g${x}`]), pre: null }));
    for (const x of [0, 100.3, 300]) paintRunShadow(asCtx(c), run(x), s);
    expect([layers.length, c.images.length]).toEqual([1, 2]);
  });
  it("la mémoire reste sous sa limite, les plus anciennes copies sont rendues", () => {
    const layers: FakeCtx[] = [];
    const s = new ReliefSprites(make(layers));
    const c = new ScreenCtx(4000, 4000);
    for (let i = 0; i < 40; i++) for (let k = 0; k < 2; k++) paint(s, c, { ...unit, w: 900 + i, h: 900 });
    expect(layers.length).toBe(40);
    expect(s.size.bytes).toBeLessThanOrEqual(SPRITE_BYTES_MAX);
    expect(s.size.sprites).toBeLessThan(40);
    expect(layers[0]!.canvas.width).toBe(0);
    expect(layers.at(-1)!.canvas.width).toBeGreaterThan(900);
  });
});

describe("scène", () => {
  const scene = (els: readonly ElementView[], forExport: boolean): { ctx: ScreenCtx; layers: number } => {
    const ctx = new ScreenCtx();
    let layers = 0;
    const layer = (): CanvasRenderingContext2D => (layers++, asCtx(new FakeCtx()));
    const r = new Canvas2DRenderer(asCtx(ctx), null, { element: (id: string) => els.find((e) => e.id === id) ?? null } as never, { forExport, makeLayer: layer, makePath: () => ({}) as Path2D });
    r.resize(800, 600, 1);
    r.drawScene({ id: "p", elementIds: els.map((e) => e.id) }, { zoom: 1, tx: 0, ty: 0 }, new Set(), EMPTY_OVERLAY);
    return { ctx, layers };
  };
  it("à l'écran les unités d'une même couleur partagent une copie ; à l'export, aucune image", () => {
    const units = Array.from({ length: 5 }, (_, i) => block(`u${i}`, 100 * i, 0));
    const screen = scene(units, false);
    expect([screen.layers, screen.ctx.images.length]).toEqual([1, 4]);
    const out = scene(units, true);
    expect([out.layers, out.ctx.images.length]).toEqual([0, 0]);
  });
});

describe("paintedBounds : bord d'export", () => {
  const doc = (els: ElementView[]) => ({
    element: (id: string) => els.find((e) => e.id === id) ?? null,
    bounds: (ids: readonly string[]) => {
      const m = els.filter((e) => ids.includes(e.id)).map((e) => e.transform);
      return { x0: Math.min(...m.map((t) => t[4])), y0: Math.min(...m.map((t) => t[5])), x1: Math.max(...m.map((t) => t[4] + 48)), y1: Math.max(...m.map((t) => t[5] + 48)) };
    },
  });
  it("élargit vers la droite et le bas pour une forme en relief, jamais pour une forme plate", () => {
    const a = block("a", 10, 10);
    const flat = { ...a, id: "b", look: undefined } as ElementView;
    expect(paintedBounds(doc([a]), ["a"])).toEqual({ x0: 10, y0: 10, x1: 58 + RELIEF_REACH[0], y1: 58 + RELIEF_REACH[1] });
    expect(paintedBounds(doc([flat]), ["b"])).toEqual({ x0: 10, y0: 10, x1: 58, y1: 58 });
    expect(paintedBounds(doc([a]), [])).toBeNull();
  });
  it("OU88 : une forme en relief et un solide ombré sur la même page : les deux débords comptent", () => {
    const solid = { id: "s", kind: "model3d", transform: [1, 0, 0, 1, 200, 10], model3d: { asset: "g", format: "glb", w: 100, h: 200, files: [], yaw: 0, pitch: 0, snapshot: "n" } } as ElementView;
    const both = { ...doc([block("a", 10, 400), solid]), bounds: (ids: readonly string[]) => (ids.length === 1 ? { x0: 10, y0: 400, x1: 58, y1: 448 } : { x0: 10, y0: 10, x1: 300, y1: 448 }), asset: () => ({ name: snapshotName("Cube.glb", true) }) };
    expect(paintedBounds(both, ["a", "s"])).toEqual({ x0: 10, y0: 10, x1: 200 + 100 * (1 + SHADOW_MARGIN), y1: 448 + RELIEF_REACH[1] });
  });
});
