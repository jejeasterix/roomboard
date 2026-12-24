// OJ81 : un trait écrit au-dessus de la scène se peint seul sur la scène déjà peinte, au lieu de la scène entière
// (fond, fond PDF, images, tous les traits). Mêmes opérations que la scène entière pour ce trait ; scène entière dès
// que quoi que ce soit d'autre a changé.
import { describe, expect, it } from "vitest";
import type { Change, ElementView } from "../../core/api";
import { IDENTITY } from "../camera";
import { Canvas2DRenderer } from "./canvas2d";
import { asCtx, FakeCtx } from "./fake-ctx";
import { FRAME_KIND, isFrameView } from "../frames";
import { EMPTY_OVERLAY } from "./overlay";
import type { PageView, SceneSource } from "./renderer";

const fakePath = (): Path2D => ({ moveTo() {}, lineTo() {}, closePath() {} }) as unknown as Path2D;
const square = new Float32Array([0, 0, 10, 0, 10, 10, 0, 10]);
/** Cadre de diapositive de (200, 200) à (500, 400). */
const frame = { id: "f", kind: "unknown", transform: [1, 0, 0, 1, 200, 200], unknown: { sourceKind: FRAME_KIND, w: 300, h: 200 } } as unknown as ElementView;
const stroke = (id: string, extra: Partial<ElementView> = {}): ElementView =>
  ({ id, kind: "stroke", transform: [1, 0, 0, 1, 5, 6], style: { color: "#112233", width: 4 }, ...extra }) as ElementView;

function make(views: Record<string, ElementView>) {
  const src: SceneSource = { element: (id) => views[id] ?? null, outline: () => square };
  const scene = new FakeCtx();
  const r = new Canvas2DRenderer(asCtx(scene), asCtx(new FakeCtx()), src, { makePath: fakePath });
  r.resize(200, 100, 2);
  return { r, scene, views };
}

const added = (...ids: string[]): Change => ({ pages: ["p"], ids, removed: [], full: false, version: 2 });
const page = (...ids: string[]): PageView => ({ id: "p", elementIds: ids });
const cam = { zoom: 2, tx: 10, ty: -4 };

/** Journal d'un seul `drawScene`. */
function draw(c: ReturnType<typeof make>, p: PageView, camera = cam, hidden: ReadonlySet<string> = new Set(), overlay = EMPTY_OVERLAY): string[] {
  c.scene.log.length = 0;
  c.r.drawScene(p, camera, hidden, overlay);
  return [...c.scene.log];
}
const full = (log: readonly string[]): boolean => log.some((l) => l.startsWith("fillRect"));

describe("Canvas2DRenderer — trait ajouté peint seul (OJ81)", () => {
  it("un trait écrit au-dessus : seul ce trait est peint, aux opérations de la scène entière", () => {
    const c = make({ a: stroke("a"), b: stroke("b") });
    draw(c, page("a"));
    c.r.invalidate(added("b"));
    const fast = draw(c, page("a", "b"));
    expect(full(fast)).toBe(false);
    expect(fast.filter((l) => l.startsWith("fill "))).toEqual(["fill #112233"]);
    // Référence : la scène entière des deux traits ; ses dernières opérations sont celles du trait b, sous la même vue.
    const ref = make({ a: stroke("a"), b: stroke("b") });
    const whole = draw(ref, page("a", "b"));
    expect(whole.slice(-fast.length + 1)).toEqual(fast.slice(1));
    // Vue du trait : celle de la scène entière (zoom 2 au dpr 2 → 4 ; translation 10, -4 → 20, -8).
    expect(fast[0]).toBe("setTransform 4,0,0,4,20,-8");
    expect(whole).toContain(fast[0]);
  });

  it("deux écritures de suite : chacune peinte seule ; la scène suivante sans écriture est entière", () => {
    const c = make({ a: stroke("a"), b: stroke("b"), d: stroke("d") });
    draw(c, page("a"));
    c.r.invalidate(added("b"));
    expect(full(draw(c, page("a", "b")))).toBe(false);
    c.r.invalidate(added("d"));
    expect(full(draw(c, page("a", "b", "d")))).toBe(false);
    expect(full(draw(c, page("a", "b", "d")))).toBe(true);
  });

  it("deux traits écrits avant la même image : peints tous deux, dans l'ordre", () => {
    const c = make({ a: stroke("a"), b: stroke("b", { style: { color: "#aa0000", width: 4 } } as Partial<ElementView>), d: stroke("d") });
    draw(c, page("a"));
    c.r.invalidate(added("b"));
    c.r.invalidate(added("d"));
    expect(draw(c, page("a", "b", "d")).filter((l) => l.startsWith("fill "))).toEqual(["fill #aa0000", "fill #112233"]);
  });

  it.each([
    ["la vue a bougé", (c: ReturnType<typeof make>) => draw(c, page("a", "b"), { ...cam, tx: 11 })],
    ["un élément est masqué", (c: ReturnType<typeof make>) => draw(c, page("a", "b"), cam, new Set(["a"]))],
    ["un habillage d'édition est montré", (c: ReturnType<typeof make>) => draw(c, page("a", "b"), cam, new Set(), { ...EMPTY_OVERLAY, band: { x0: 0, y0: 0, x1: 5, y1: 5 } })],
    ["autre page", (c: ReturnType<typeof make>) => draw(c, { id: "q", elementIds: ["a", "b"] })],
    ["autre fond de page", (c: ReturnType<typeof make>) => draw(c, { ...page("a", "b"), background: "#ffeedd" })],
    ["nouvelle taille", (c: ReturnType<typeof make>) => (c.r.resize(300, 100, 2), draw(c, page("a", "b")))],
    ["un redessin entier est demandé", (c: ReturnType<typeof make>) => (c.r.repaint(), draw(c, page("a", "b")))],
    ["aperçu d'image", (c: ReturnType<typeof make>) => (c.r.setImagePreview(null), draw(c, page("a", "b")))],
    ["aperçu de grille", (c: ReturnType<typeof make>) => (c.r.setGridPreview(null), draw(c, page("a", "b")))],
  ])("scène entière quand %s", (_why, act) => {
    const c = make({ a: stroke("a"), b: stroke("b") });
    draw(c, page("a"));
    c.r.invalidate(added("b"));
    expect(full(act(c))).toBe(true);
  });

  it.each([
    ["l'écriture touche un élément déjà peint", { pages: ["p"], ids: ["a", "b"], removed: [], full: false, version: 2 }],
    ["l'écriture retire un élément", { pages: ["p"], ids: ["b"], removed: ["x"], full: false, version: 2 }],
    ["l'écriture est entière", { pages: ["p"], ids: ["b"], removed: [], full: true, version: 2 }],
    ["l'écriture ne nomme aucun élément", { pages: ["p"], ids: [], removed: [], full: false, version: 2 }],
  ] as const)("scène entière quand %s", (_why, change) => {
    const c = make({ a: stroke("a"), b: stroke("b") });
    draw(c, page("a"));
    c.r.invalidate(added("b"));
    c.r.invalidate(change);
    expect(full(draw(c, page("a", "b")))).toBe(true);
  });

  it("scène entière quand l'élément neuf n'est pas le dernier peint (inséré dessous)", () => {
    const c = make({ a: stroke("a"), b: stroke("b") });
    draw(c, page("a"));
    c.r.invalidate(added("b"));
    expect(full(draw(c, page("b", "a")))).toBe(true);
  });

  it("scène entière quand l'élément paru n'a pas été écrit (aucun Change)", () => {
    const c = make({ a: stroke("a"), b: stroke("b") });
    draw(c, page("a"));
    expect(full(draw(c, page("a", "b")))).toBe(true);
  });

  it("scène entière quand l'élément neuf n'est pas un trait, ou porte un lien", () => {
    for (const neuf of [{ id: "b", kind: "fill", transform: [1, 0, 0, 1, 0, 0], fill: { color: "#00ff00" } } as unknown as ElementView, stroke("b", { look: { link: "https://exemple.fr" } } as Partial<ElementView>)]) {
      const c = make({ a: stroke("a"), b: neuf });
      draw(c, page("a"));
      c.r.invalidate(added("b"));
      expect(full(draw(c, page("a", "b")))).toBe(true);
    }
  });

  it("scène entière quand quelque chose est peint au-dessus des éléments (grille au-dessus)", () => {
    const c = make({ a: stroke("a"), b: stroke("b") });
    const grid = { visible: true, snap: false, above: true, levels: [] } as unknown as PageView["grid"];
    draw(c, { ...page("a"), grid });
    c.r.invalidate(added("b"));
    expect(full(draw(c, { ...page("a", "b"), grid }))).toBe(true);
  });

  it("OR91 : marque du centre de rotation montrée : trait loin d'elle peint seul ; trait qui la touche, marque bougée ou parue : scène entière", () => {
    const at = (x: number, y = 30) => ({ ...EMPTY_OVERLAY, center: { x, y, active: false } });
    const run = (base: typeof EMPTY_OVERLAY, next: typeof EMPTY_OVERLAY): boolean => {
      const views: Record<string, ElementView> = { a: stroke("a"), b: stroke("b") };
      const scene = new FakeCtx();
      const src: SceneSource = { element: (id) => views[id] ?? null, outline: () => square, bounds: () => ({ x0: 5, y0: 6, x1: 15, y1: 16 }) };
      const c = { r: new Canvas2DRenderer(asCtx(scene), asCtx(new FakeCtx()), src, { makePath: fakePath }), scene, views };
      c.r.resize(200, 100, 2);
      draw(c, page("a"), cam, new Set(), base);
      c.r.invalidate(added("b"));
      return full(draw(c, page("a", "b"), cam, new Set(), next));
    };
    expect(run(at(60), at(60))).toBe(false);
    expect(run(at(20, 12), at(20, 12))).toBe(true); // anneau de 12 px à zoom 2 : il touche le trait
    expect(run(at(60), at(61))).toBe(true);
    expect(run(EMPTY_OVERLAY, at(60))).toBe(true);
    expect(run(at(60), EMPTY_OVERLAY)).toBe(true);
  });

  it("export : toujours la scène entière", () => {
    const views = { a: stroke("a"), b: stroke("b") };
    const scene = new FakeCtx();
    const r = new Canvas2DRenderer(asCtx(scene), null, { element: (id) => views[id as "a"] ?? null, outline: () => square }, { makePath: fakePath, forExport: true });
    r.resize(200, 100, 2);
    r.drawScene(page("a"), IDENTITY, new Set());
    r.invalidate(added("b"));
    scene.log.length = 0;
    r.drawScene(page("a", "b"), IDENTITY, new Set());
    expect(full(scene.log)).toBe(true);
  });

  it.each([
    ["un élément y était masqué", (c: ReturnType<typeof make>) => draw(c, page("a"), cam, new Set(["a"]))],
    ["un habillage d'édition y était peint", (c: ReturnType<typeof make>) => draw(c, page("a"), cam, new Set(), { ...EMPTY_OVERLAY, band: { x0: 0, y0: 0, x1: 5, y1: 5 } })],
  ])("scène entière quand, dans la scène de base, %s", (_why, base) => {
    const c = make({ a: stroke("a"), b: stroke("b") });
    base(c);
    c.r.invalidate(added("b"));
    expect(full(draw(c, page("a", "b")))).toBe(true);
  });

  /** Scène avec `a` (et un cadre), puis trait `b` de boîte `box` : la seconde scène est-elle entière ? Vue à zoom 1, sans décalage. */
  const withAbove = (views: Record<string, ElementView>, box: readonly [number, number, number, number], overlay = EMPTY_OVERLAY): { whole: boolean; log: string[] } => {
    const all = { ...views, b: stroke("b") };
    const boxes: Record<string, readonly [number, number, number, number]> = { a: [100, 100, 140, 140], b: box };
    const scene = new FakeCtx();
    const src: SceneSource = {
      element: (id) => (all as Record<string, ElementView>)[id] ?? null,
      outline: () => square,
      bounds: ([id]) => { const k = boxes[id ?? ""]; return k === undefined ? null : { x0: k[0], y0: k[1], x1: k[2], y1: k[3] }; },
    };
    const c = { r: new Canvas2DRenderer(asCtx(scene), asCtx(new FakeCtx()), src, { makePath: fakePath }), scene, views: all };
    c.r.resize(800, 600, 1);
    const ids = Object.keys(views);
    draw(c, page(...ids), IDENTITY, new Set(), overlay);
    c.r.invalidate(added("b"));
    const log = draw(c, page(...ids, "b"), IDENTITY, new Set(), overlay);
    return { whole: full(log), log };
  };

  it("OR91 (A4) : badge (lien, copie) dans la scène : trait à l'écart peint seul, trait sous le badge : scène entière", () => {
    for (const [look, x] of [[{ link: "https://exemple.fr" }, 150], [{ dragCopy: true }, 80]] as const) {
      const a = { a: stroke("a", { look } as Partial<ElementView>) };
      expect(withAbove(a, [300, 300, 320, 320]).whole).toBe(false);
      expect(withAbove(a, [x, 80, x + 10, 95]).whole).toBe(true);
    }
  });

  it("OR91 (A4) : page à cadre : trait dedans (découpé) ou dehors peint seul ; sur le bord ou sous le nom : scène entière", () => {
    const f = { f: frame };
    expect(isFrameView(frame)).toBe(true);
    const dedans = withAbove(f, [220, 220, 240, 240]);
    expect(dedans.whole).toBe(false);
    expect(dedans.log).toContain("clip");
    const dehors = withAbove(f, [600, 400, 620, 420]);
    expect(dehors.whole).toBe(false);
    expect(dehors.log).not.toContain("clip");
    expect(withAbove(f, [190, 220, 210, 240]).whole).toBe(true); // bord gauche
    expect(withAbove(f, [220, 180, 240, 190]).whole).toBe(true); // nom, au-dessus du cadre
  });

  it("OR91 (A4) : présentation : trait dans le cadre montré peint seul, trait sur le voile : scène entière", () => {
    const f = { f: frame };
    const show = { ...EMPTY_OVERLAY, framesHidden: true, frameMask: { x0: 200, y0: 200, x1: 500, y1: 400 } };
    expect(withAbove(f, [220, 220, 240, 240], show).whole).toBe(false);
    expect(withAbove(f, [190, 220, 210, 240], show).whole).toBe(true);
    expect(withAbove(f, [600, 400, 620, 420], show).whole).toBe(true);
  });

  it("scène entière quand le trait neuf est copiable (badge peint au-dessus de tout)", () => {
    const c = make({ a: stroke("a"), b: stroke("b", { look: { dragCopy: true } } as Partial<ElementView>) });
    draw(c, page("a"));
    c.r.invalidate(added("b"));
    expect(full(draw(c, page("a", "b")))).toBe(true);
  });

  it("scène entière interrompue : le trait suivant ne se peint pas sur une toile à moitié peinte", () => {
    const views: Record<string, ElementView> = { a: stroke("a"), b: stroke("b") };
    let fail = false;
    const scene = new FakeCtx();
    const src: SceneSource = {
      element: (id) => {
        if (fail) throw new Error("lecture impossible");
        return views[id] ?? null;
      },
      outline: () => square,
    };
    const r = new Canvas2DRenderer(asCtx(scene), null, src, { makePath: fakePath });
    r.resize(200, 100, 2);
    r.drawScene(page("a"), cam, new Set());
    fail = true;
    expect(() => r.drawScene(page("a"), cam, new Set())).toThrow();
    fail = false;
    r.invalidate(added("b"));
    scene.log.length = 0;
    r.drawScene(page("a", "b"), cam, new Set());
    expect(full(scene.log)).toBe(true);
  });
});
