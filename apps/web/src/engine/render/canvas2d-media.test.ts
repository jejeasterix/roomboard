// OS73 (H8, L1-9, A5) : une vidéo qui avance ne repeint que sa boîte, par le code de la scène entière découpé à cette
// boîte : tout ce qui la recouvre est repeint dans l'ordre. Un trait loin d'elle n'est pas peint.
import { describe, expect, it } from "vitest";
import type { Bounds, Change, ElementView } from "../../core/api";
import { Canvas2DRenderer } from "./canvas2d";
import { asCtx, FakeCtx } from "./fake-ctx";
import { FRAME_KIND } from "../frames";
import { EMPTY_OVERLAY } from "./overlay";
import type { PageView, SceneSource } from "./renderer";

const fakePath = (): Path2D => ({ moveTo() {}, lineTo() {}, closePath() {} }) as unknown as Path2D;
const square = new Float32Array([0, 0, 10, 0, 10, 10, 0, 10]);
const stroke = (id: string, color: string, look?: object): ElementView =>
  ({ id, kind: "stroke", transform: [1, 0, 0, 1, 0, 0], style: { color, width: 4 }, ...(look ? { look } : {}) }) as ElementView;
const video = (id: string, transform: number[] = [1, 0, 0, 1, 10, 10]): ElementView =>
  ({ id, kind: "media", transform, media: { asset: id, mediaType: "video", w: 40, h: 20, duration: 10, trimStart: 0, trimEnd: null, loop: false, volume: 100, poster: null } }) as unknown as ElementView;
const frame = { id: "cadre", kind: "unknown", transform: [1, 0, 0, 1, 0, 0], unknown: { sourceKind: FRAME_KIND, w: 30, h: 80 } } as unknown as ElementView;

const boxes: Record<string, Bounds> = {
  v: { x0: 10, y0: 10, x1: 50, y1: 30 },
  v2: { x0: 30, y0: 20, x1: 70, y1: 40 },
  dessus: { x0: 20, y0: 15, x1: 30, y1: 25 },
  loin: { x0: 150, y0: 80, x1: 160, y1: 90 },
  lien: { x0: 150, y0: 60, x1: 160, y1: 70 },
  neuf: { x0: 100, y0: 70, x1: 110, y1: 80 },
  cadre: { x0: 0, y0: 0, x1: 30, y1: 80 },
};
const views: Record<string, ElementView> = {
  v: video("v"),
  v2: video("v2", [1, 0, 0, 1, 30, 20]),
  dessus: stroke("dessus", "#111111"),
  loin: stroke("loin", "#222222"),
  lien: stroke("lien", "#333333", { link: "https://exemple.org" }),
  neuf: stroke("neuf", "#444444"),
  cadre: frame,
};

function make() {
  const reads: string[] = [];
  const src: SceneSource = {
    element: (id) => (reads.push(id), views[id] ?? null),
    outline: () => square,
    bounds: (ids) => boxes[ids[0] ?? ""] ?? null,
  };
  const scene = new FakeCtx();
  // Le faux contexte ne note pas les coordonnées de `rect` : elles le sont ici, avec leur place dans le journal.
  const traced: { at: number; rect: string }[] = [];
  scene.rect = ((...a: number[]) => {
    traced.push({ at: scene.log.length, rect: a.join(",") });
    scene.log.push("rect");
  }) as () => void;
  const r = new Canvas2DRenderer(asCtx(scene), asCtx(new FakeCtx()), src, { makePath: fakePath });
  r.resize(200, 100, 1);
  return { r, scene, traced, reads };
}
const page = (...ids: string[]): PageView => ({ id: "p", elementIds: ids });
const cam = { zoom: 1, tx: 0, ty: 0 };
const added = (...ids: string[]): Change => ({ pages: ["p"], ids, removed: [], full: false, version: 2 });

function draw(c: ReturnType<typeof make>, p: PageView, camera = cam, hidden: ReadonlySet<string> = new Set(), overlay = EMPTY_OVERLAY): string[] {
  c.scene.log.length = 0;
  c.scene.rects.length = 0;
  c.traced.length = 0;
  c.r.drawScene(p, camera, hidden, overlay);
  return [...c.scene.log];
}
/** Image suivante de la vidéo : le lecteur demande son redessin. */
function tick(c: ReturnType<typeof make>, p: PageView, camera = cam, hidden: ReadonlySet<string> = new Set(), overlay = EMPTY_OVERLAY): string[] {
  c.r.repaintMedia();
  return draw(c, p, camera, hidden, overlay);
}
/** Remplissages de traits (le blanc est le badge « lecture » d'une vidéo arrêtée). */
const fills = (log: readonly string[]): string[] => log.filter((l) => l.startsWith("fill #") && l !== "fill #ffffff");
/** Rectangles de la découpe : ceux tracés avant le premier `clip`. */
const clipped = (c: ReturnType<typeof make>): string[] => c.traced.filter((t) => t.at < c.scene.log.indexOf("clip")).map((t) => t.rect);
/** Boîtes des vidéos peintes (cadre gris de 40 × 20, faute d'image). */
const videos = (c: ReturnType<typeof make>): number => c.scene.rects.filter((r) => r.join(",") === "0,0,40,20").length;
/** La découpe d'une boîte s'ouvre par `save` ; une scène entière par sa remise à zéro de la vue. */
const full = (log: readonly string[]): boolean => log[0] === "setTransform 1,0,0,1,0,0";

describe("Canvas2DRenderer — image suivante d'une vidéo (OS73)", () => {
  it("S1, S2 : découpe à la boîte ; le trait posé dessus est repeint après la vidéo, le trait loin ne l'est pas", () => {
    const c = make();
    const p = page("v", "dessus", "loin");
    draw(c, p);
    const log = tick(c, p);
    // Boîte (10, 10)-(50, 30) élargie de 2 px d'écran, au pixel entier.
    expect(clipped(c)).toEqual(["8,8,44,24"]);
    expect(fills(log)).toEqual(["fill #111111"]);
    expect(log.indexOf("fill #111111")).toBeGreaterThan(log.indexOf("fill #ffffff"));
  });

  it("les opérations dans la boîte sont celles de la scène entière", () => {
    const c = make();
    const p = page("v", "dessus");
    const whole = draw(c, p);
    const log = tick(c, p);
    // Après la découpe (save, setTransform, beginPath, rect, clip), puis restore à la fin.
    expect(log.slice(log.indexOf("clip") + 1, -1)).toEqual(whole);
  });

  it("les images suivantes ne relisent pas les traits loin de la vidéo (relecture, M1)", () => {
    const c = make();
    const p = page("v", "loin");
    draw(c, p);
    tick(c, p);
    c.reads.length = 0;
    tick(c, p);
    expect(c.reads).not.toContain("loin");
    // Un trait écrit puis peint seul : lui seul est lu à l'image suivante.
    c.r.invalidate(added("neuf"));
    draw(c, page("v", "loin", "neuf"));
    c.reads.length = 0;
    tick(c, page("v", "loin", "neuf"));
    expect(c.reads).not.toContain("loin");
    expect(c.reads).toContain("neuf");
  });

  it("toile à échelle réduite : la marge du tri suit les px du tampon (relecture, m1)", () => {
    const c = make();
    c.r.resize(200, 100, 0.5);
    // La découpe va jusqu'au px 27 du tampon (54 px CSS) : un trait à x = 54,5 doit être peint.
    boxes["bord"] = { x0: 54.5, y0: 12, x1: 60, y1: 20 };
    views["bord"] = stroke("bord", "#555555");
    const p = page("v", "bord");
    draw(c, p);
    expect(fills(tick(c, p))).toContain("fill #555555");
  });

  it("vidéo tournée : la découpe est la boîte englobante de ses coins (S3)", () => {
    const c = make();
    boxes["tournee"] = { x0: 60, y0: 30, x1: 90, y1: 90 };
    views["tournee"] = video("tournee", [0, 1, -1, 0, 90, 30]);
    const p = page("tournee");
    draw(c, p);
    tick(c, p);
    expect(clipped(c)).toEqual(["58,28,34,64"]);
  });

  it("une exception pendant la peinture ne laisse pas la découpe posée (relecture, m2)", () => {
    const c = make();
    draw(c, page("v", "dessus"));
    let widths = 0;
    let w = c.scene.canvas.width;
    Object.defineProperty(c.scene.canvas, "width", { get: () => w, set: (v: number) => ((w = v), widths++), configurable: true });
    c.scene.fill = () => {
      throw new Error("bitmap fermé");
    };
    expect(() => tick(c, page("v", "dessus"))).toThrow("bitmap fermé");
    expect(widths).toBe(1);
    // La toile vient d'être vidée : la scène suivante est entière, pas la seule boîte.
    c.scene.fill = () => undefined;
    expect(full(tick(c, page("v", "dessus")))).toBe(true);
  });

  it("un trait déplacé sur la vidéo après avoir été écarté est repeint (la boîte gardée est oubliée)", () => {
    const c = make();
    const p = page("v", "loin");
    const before = boxes["loin"]!;
    draw(c, p);
    tick(c, p);
    boxes["loin"] = boxes["dessus"]!;
    c.r.invalidate(added("loin"));
    expect(full(tick(c, p))).toBe(true);
    expect(fills(tick(c, p))).toContain("fill #222222");
    boxes["loin"] = before;
  });

  it("un trait à lien loin de la vidéo reste lu : son badge n'est pas perdu", () => {
    const c = make();
    const p = page("v", "lien");
    draw(c, p);
    expect(fills(tick(c, p))).toContain("fill #333333");
    expect(c.r.linkedShown()).toEqual({ page: "p", ids: ["lien"] });
  });

  it("S3 : deux vidéos qui se chevauchent, coupées par un cadre : les deux boîtes, une seule passe", () => {
    const c = make();
    const p = page("cadre", "v", "v2");
    draw(c, p);
    const log = tick(c, p);
    expect(log.length).toBeGreaterThan(0);
    expect(clipped(c)).toEqual(["8,8,44,24", "28,18,44,24"]);
    expect(c.traced.some((t) => t.rect === "0,0,30,80")).toBe(true);
    expect(videos(c)).toBe(2);
  });

  it("S4 : vidéo hors de la vue (défilée) : rien n'est peint", () => {
    const c = make();
    const p = page("v");
    draw(c, p, { ...cam, tx: -500 });
    expect(tick(c, p, { ...cam, tx: -500 })).toEqual([]);
  });

  it("S6 : trait relâché pendant la lecture, loin de la vidéo : peint seul, sans toucher à la vidéo", () => {
    const c = make();
    draw(c, page("v"));
    c.r.invalidate(added("neuf"));
    const alone = draw(c, page("v", "neuf"));
    expect(alone.some((l) => l.startsWith("fillRect"))).toBe(false);
    expect(fills(alone)).toEqual(["fill #444444"]);
  });

  it("trait relâché et image de la vidéo dans la même image : le trait seul, puis la boîte", () => {
    const c = make();
    draw(c, page("v"));
    c.r.invalidate(added("neuf"));
    const log = tick(c, page("v", "neuf"));
    expect(fills(log)).toEqual(["fill #444444"]);
    expect(clipped(c)).toEqual(["8,8,44,24"]);
  });

  it("l'image suivante, sans demande, est entière (le drapeau ne reste pas)", () => {
    const c = make();
    draw(c, page("v"));
    tick(c, page("v"));
    expect(draw(c, page("v")).includes("clip")).toBe(false);
  });

  it.each([
    ["la vue défile", (c: ReturnType<typeof make>) => tick(c, page("v", "dessus"), { ...cam, tx: 1 })],
    ["le zoom change", (c: ReturnType<typeof make>) => tick(c, page("v", "dessus"), { ...cam, zoom: 2 })],
    ["la page change", (c: ReturnType<typeof make>) => tick(c, { id: "q", elementIds: ["v", "dessus"] })],
    ["un élément est masqué", (c: ReturnType<typeof make>) => tick(c, page("v", "dessus"), cam, new Set(["dessus"]))],
    ["un geste d'édition est montré", (c: ReturnType<typeof make>) => tick(c, page("v", "dessus"), cam, new Set(), { ...EMPTY_OVERLAY, band: { x0: 0, y0: 0, x1: 5, y1: 5 } })],
    ["un redessin entier est demandé aussi", (c: ReturnType<typeof make>) => (c.r.repaint(), tick(c, page("v", "dessus")))],
    ["une écriture touche un élément peint", (c: ReturnType<typeof make>) => (c.r.invalidate(added("dessus")), tick(c, page("v", "dessus")))],
  ])("S4 : scène entière quand %s", (_why, act) => {
    const c = make();
    draw(c, page("v", "dessus"));
    expect(full(act(c))).toBe(true);
  });
});
