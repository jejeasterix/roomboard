// OS11 (CL4-1 tenue), par défaut depuis OU33 : pendant un geste d'édition, le contenu de la scène est peint une fois, puis une copie de la scène d'avant le
// calque sert à chaque image ; le calque est peint par-dessus, aux mêmes opérations. Tout ce qui change le contenu jette la copie.
import { describe, expect, it } from "vitest";
import type { Bounds, Change, ElementView, GridLines } from "../../core/api";
import type { Camera } from "../camera";
import { Canvas2DRenderer } from "./canvas2d";
import { asCtx, FakeCtx } from "./fake-ctx";
import { EMPTY_OVERLAY, type EditOverlay } from "./overlay";
import { NO_TRIALS, type PageView, type SceneSource } from "./renderer";

const fakePath = (): Path2D => ({ moveTo() {}, lineTo() {}, closePath() {} }) as unknown as Path2D;
const square = new Float32Array([0, 0, 10, 0, 10, 10, 0, 10]);
const stroke = (id: string, extra: object = {}): ElementView => ({ id, kind: "stroke", transform: [1, 0, 0, 1, 5, 6], style: { color: `#0000${id.repeat(2)}`, width: 4 }, ...extra }) as unknown as ElementView;
const VIEWS: Record<string, ElementView> = { a: stroke("a"), b: stroke("b", { look: { link: "https://example.org" } }), c: stroke("c") };
/** OU33 : page chargée (600 éléments, dont trois lus) : en dessous, chaque scène reste entière. */
const PAD = Array.from({ length: 597 }, (_, i) => `x${i}`);
const PAGE: PageView = { id: "p", elementIds: [...PAD, "a", "b", "c"] };
const CAM: Camera = { zoom: 2, tx: 10, ty: -4 };
const NONE: ReadonlySet<string> = new Set();
const ghost = (dx: number): EditOverlay => ({ ...EMPTY_OVERLAY, ghosts: [{ id: "c", matrix: [1, 0, 0, 1, dx, 0] }], frame: { x0: dx, y0: 0, x1: dx + 10, y1: 10 } });
const band = (w: number): EditOverlay => ({ ...EMPTY_OVERLAY, band: { x0: 0, y0: 0, x1: w, y1: 20 } });

function make(o: { above?: boolean; layer?: boolean; preview?: () => boolean } = {}) {
  const lines = { above: true, levels: [{ kind: "squares", segments: new Float32Array([0, 0, 50, 0]), dots: new Float32Array(0), color: "#cccccc", alpha: 1, line: "solid", lineWidth: 1 }] } as unknown as GridLines;
  const src: SceneSource = {
    element: (id) => VIEWS[id] ?? null,
    outline: () => square,
    bounds: (): Bounds => ({ x0: 5, y0: 6, x1: 15, y1: 16 }),
    ...(o.above === true ? { gridLines: () => lines } : {}),
  };
  const scene = new FakeCtx();
  const layers: FakeCtx[] = [];
  const r = new Canvas2DRenderer(asCtx(scene), asCtx(new FakeCtx()), src, {
    makePath: fakePath,
    trials: () => ({ ...NO_TRIALS, gesturePreview: (o.preview ?? (() => true))() }),
    makeLayer: (w, h) => {
      if (o.layer === false) return null;
      const c = new FakeCtx();
      c.canvas.width = w;
      c.canvas.height = h;
      layers.push(c);
      return asCtx(c);
    },
  });
  r.resize(200, 100, 2);
  const draw = (overlay: EditOverlay, hidden: ReadonlySet<string> = NONE, page = PAGE, camera = CAM): string[] => {
    scene.log.length = 0;
    r.drawScene(page, camera, hidden, overlay);
    return [...scene.log];
  };
  return { r, draw, layers };
}
/** Le contenu a été peint (pourtour rempli) ; sinon la copie a servi. */
const full = (log: readonly string[]): boolean => log.some((l) => l.startsWith("fillRect"));

describe("Canvas2DRenderer : contenu gardé pendant un geste d'édition (OS11)", () => {
  it.each([["glisser", ghost, new Set(["c"])], ["bande", band, NONE]] as const)("%s : contenu peint aux deux premières images, plus ensuite", (_n, over, hidden) => {
    const { draw, layers } = make();
    expect([1, 2, 3, 4, 5].map((k) => full(draw(over(k), hidden)))).toEqual([true, true, false, false, false]);
    expect(layers).toHaveLength(1);
    expect([layers[0]!.canvas.width, layers[0]!.canvas.height]).toEqual([400, 200]);
  });

  it.each([[false], [true]])("la copie est posée d'abord, puis le calque aux opérations de la scène entière (grille au-dessus : %s)", (above) => {
    const c = make({ above });
    for (const k of [1, 2]) c.draw(ghost(k), new Set(["c"]));
    const fast = c.draw(ghost(7), new Set(["c"]));
    const whole = make({ above }).draw(ghost(7), new Set(["c"]));
    const at = fast.findIndex((l) => l.startsWith("drawImage"));
    expect(at).toBeGreaterThanOrEqual(0);
    const over = fast.slice(fast.indexOf("restore", at) + 2); // après la copie et la vue rendue
    expect(over.length).toBeGreaterThan(5);
    expect(whole.slice(-over.length)).toEqual(over);
    expect(whole.length).toBeGreaterThan(over.length);
  });

  it("jetée par une écriture, une arrivée, une taille, un aperçu, une vue, une page ou des masqués différents", () => {
    const change: Change = { pages: ["p"], ids: ["a"], removed: [], full: false, version: 2 };
    const cases: Record<string, (c: ReturnType<typeof make>) => string[]> = {
      écriture: (c) => (c.r.invalidate(change), c.draw(band(9))),
      arrivée: (c) => (c.r.repaint(), c.draw(band(9))),
      taille: (c) => (c.r.resize(300, 100, 2), c.draw(band(9))),
      grille: (c) => (c.r.setGridPreview(null), c.draw(band(9))),
      image: (c) => (c.r.setImagePreview(null), c.draw(band(9))),
      vue: (c) => c.draw(band(9), NONE, PAGE, { ...CAM, tx: 11 }),
      fond: (c) => c.draw(band(9), NONE, { ...PAGE, background: "#fef3c7" }),
      liste: (c) => c.draw(band(9), NONE, { ...PAGE, elementIds: [...PAGE.elementIds] }),
      masqués: (c) => c.draw(band(9), new Set(["a"])),
    };
    for (const [nom, act] of Object.entries(cases)) {
      const c = make();
      for (const k of [1, 2, 3]) c.draw(band(k));
      expect(full(c.draw(band(4))), nom).toBe(false);
      expect(full(act(c)), nom).toBe(true);
      expect(c.layers[0]!.canvas.width, `${nom} : mémoire rendue`).toBe(0);
    }
  });

  it("geste fini : la copie sert une dernière fois, sa mémoire est rendue ; un trait s'y peint ensuite seul", () => {
    const { r, draw, layers } = make();
    for (const k of [1, 2, 3]) draw(band(k));
    expect(full(draw(EMPTY_OVERLAY))).toBe(false);
    expect(layers[0]!.canvas.width).toBe(0);
    VIEWS["d"] = stroke("d", { transform: [1, 0, 0, 1, 80, 60] });
    r.invalidate({ pages: ["p"], ids: ["d"], removed: [], full: false, version: 3 });
    const log = draw(EMPTY_OVERLAY, NONE, { ...PAGE, elementIds: [...PAGE.elementIds, "d"] });
    delete VIEWS["d"];
    expect(log.some((l) => l.startsWith("drawImage"))).toBe(false);
  });

  it("sans calque, aucune copie ; toile refusée : chaque scène est entière", () => {
    const a = make();
    for (let k = 0; k < 4; k++) expect(full(a.draw(EMPTY_OVERLAY))).toBe(true);
    expect(a.layers).toHaveLength(0);
    const b = make({ layer: false });
    for (let k = 0; k < 4; k++) expect(full(b.draw(band(k + 1)))).toBe(true);
  });

  it("essai éteint : chaque scène est entière, aucune copie ; éteint en plein geste : la copie est jetée", () => {
    const off = make({ preview: () => false });
    for (let k = 0; k < 5; k++) expect(full(off.draw(band(k + 1)))).toBe(true);
    expect(off.layers).toHaveLength(0);
    let on = true;
    const c = make({ preview: () => on });
    for (const k of [1, 2, 3]) c.draw(band(k));
    on = false;
    expect(full(c.draw(band(4)))).toBe(true);
    expect(c.layers[0]!.canvas.width).toBe(0);
  });

  // OU33 : chaque scène entière d'un tableau chargé se voit (70 ms à 1 500 traits au PC) : une seule au début du geste.
  it.each([["glisser", ghost, new Set(["c"])], ["bande", band, NONE]] as const)("OU33 · %s sur une page déjà montrée : une seule scène entière, la copie dès la première image", (_n, over, hidden) => {
    const { draw, layers } = make();
    draw(EMPTY_OVERLAY);
    expect([1, 2, 3].map((k) => full(draw(over(k), hidden)))).toEqual([true, false, false]);
    expect(layers).toHaveLength(1);
  });

  it("OU33 · gomme du stylet, un cadre de sélection montré : chaque élément touché masque de plus, aucune copie prise pour rien", () => {
    const { draw, layers } = make();
    const frame = { ...EMPTY_OVERLAY, frame: { x0: 0, y0: 0, x1: 10, y1: 10 }, handles: true };
    draw(frame);
    draw(frame, new Set(["a"]));
    draw(frame, new Set(["a", "b"]));
    expect(layers).toHaveLength(0);
  });

  it("OU33 · page de moins de 600 éléments : la copie coûterait plus qu'elle ne rend, chaque scène est entière", () => {
    const { draw, layers } = make();
    const light = { ...PAGE, elementIds: PAGE.elementIds.slice(1) };
    draw(EMPTY_OVERLAY, NONE, light);
    for (const k of [1, 2, 3]) expect(full(draw(ghost(k), new Set(["c"]), light))).toBe(true);
    expect(layers).toHaveLength(0);
  });

  it("OU33 · un cadre de sélection au repos ne prend pas de copie à sa première image", () => {
    const { draw, layers } = make();
    draw(EMPTY_OVERLAY);
    draw({ ...EMPTY_OVERLAY, frame: { x0: 0, y0: 0, x1: 10, y1: 10 }, handles: true });
    expect(layers).toHaveLength(0);
  });

  it("OU33 · zoom pendant le geste : scènes entières, aucune copie prise tant que la vue bouge, puis une seule", () => {
    const { draw, layers } = make();
    draw(EMPTY_OVERLAY);
    draw(ghost(1), new Set(["c"]));
    expect(layers).toHaveLength(1);
    for (const tx of [11, 12, 13]) expect(full(draw(ghost(2), new Set(["c"]), PAGE, { ...CAM, tx }))).toBe(true);
    expect(layers).toHaveLength(1);
    const last = { ...CAM, tx: 13 };
    expect([3, 4].map((k) => full(draw(ghost(k), new Set(["c"]), PAGE, last)))).toEqual([true, false]);
    expect(layers).toHaveLength(2);
  });

  it("OU33 · trait écrit par une autre main pendant le geste : une scène entière qui le porte, puis la copie neuve", () => {
    const { r, draw, layers } = make();
    draw(EMPTY_OVERLAY);
    draw(ghost(1), new Set(["c"]));
    VIEWS["d"] = stroke("d");
    r.invalidate({ pages: ["p"], ids: ["d"], removed: [], full: false, version: 3 });
    const more = { ...PAGE, elementIds: [...PAGE.elementIds, "d"] };
    const log = draw(ghost(2), new Set(["c"]), more);
    expect(log.some((l) => l.startsWith("fill #0000dd"))).toBe(true);
    expect(full(draw(ghost(3), new Set(["c"]), more))).toBe(false);
    delete VIEWS["d"];
    expect(layers.map((l) => l.canvas.width)).toEqual([0, 400]);
  });

  it("OU33 · redessin demandé à chaque image (objet 3D qui tourne) : aucune copie inutile", () => {
    const { r, draw, layers } = make();
    draw(EMPTY_OVERLAY);
    for (const k of [1, 2, 3, 4]) {
      r.repaint();
      expect(full(draw(ghost(k), new Set(["c"])))).toBe(true);
    }
    expect(layers).toHaveLength(0);
  });

  it("OU33 · geste abandonné (annulation au milieu) : la page entière revient, la mémoire est rendue", () => {
    const { draw, layers } = make();
    const rest = draw(EMPTY_OVERLAY);
    for (const k of [1, 2, 3]) draw(ghost(k), new Set(["c"]));
    expect(draw(EMPTY_OVERLAY)).toEqual(rest);
    expect(layers[0]!.canvas.width).toBe(0);
  });

  describe("OU33 · vidéo en lecture pendant le geste", () => {
    const video = { id: "v", kind: "media", transform: [1, 0, 0, 1, 5, 6], media: { asset: "v", mediaType: "video", w: 10, h: 10, duration: 10, trimStart: 0, trimEnd: null, loop: false, volume: 100, poster: null } } as unknown as ElementView;
    const page = { ...PAGE, elementIds: ["v", ...PAGE.elementIds] };
    const playing = () => {
      VIEWS["v"] = video;
      const c = make();
      c.draw(EMPTY_OVERLAY, NONE, page);
      c.draw(ghost(1), new Set(["c"]), page);
      return c;
    };

    it("sa boîte est repeinte dans la copie, avec ce qui la recouvre, sans l'objet tenu ; la scène reste posée d'un coup", () => {
      const { r, draw, layers } = playing();
      layers[0]!.log.length = 0;
      r.repaintMedia();
      expect(full(draw(ghost(2), new Set(["c"]), page))).toBe(false);
      expect(layers).toHaveLength(1);
      const log = layers[0]!.log;
      expect(log.filter((l) => l === "clip").length).toBeGreaterThan(0);
      expect(log.some((l) => l.startsWith("fill #0000aa"))).toBe(true);
      expect(log.some((l) => l.startsWith("fill #0000cc"))).toBe(false);
      layers[0]!.log.length = 0;
      draw(ghost(3), new Set(["c"]), page);
      expect(layers[0]!.log).toEqual([]);
    });

    it("une exception pendant cette peinture : la copie, vidée, ne sert plus", () => {
      const { r, draw, layers } = playing();
      const fill = layers[0]!.fill;
      layers[0]!.fill = () => {
        throw new Error("bitmap fermé");
      };
      r.repaintMedia();
      expect(() => draw(ghost(2), new Set(["c"]), page)).toThrow("bitmap fermé");
      layers[0]!.fill = fill;
      expect(full(draw(ghost(3), new Set(["c"]), page))).toBe(true);
    });
  });
});
