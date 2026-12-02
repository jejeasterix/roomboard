import { describe, expect, it } from "vitest";
import type { ElementView } from "../../core/api";
import type { SceneSource } from "./renderer";
import { IDENTITY } from "../camera";
import { Canvas2DRenderer } from "./canvas2d";
import { asCtx, FakeCtx } from "./fake-ctx";
import { imageShape, roundedRectPath } from "./image-shape";
import { RecordingContext2D } from "./record-ctx";

const IMG = "ef".repeat(32);
const BMP = { tag: "bitmap" } as unknown as CanvasImageSource;

describe("forme d'image : géométrie pure (OJ9)", () => {
  it("rectangle sans coins arrondis : quatre sommets, aucun arc", () => {
    expect(roundedRectPath(0, 0, 200, 100, 0).map((s) => s[0])).toEqual(["M", "L", "L", "L", "Z"]);
  });
  it("coins arrondis : quatre courbes de Bézier (k = 0,5523), départ après le rayon", () => {
    const p = roundedRectPath(0, 0, 200, 100, 20);
    expect(p.filter((s) => s[0] === "C")).toHaveLength(4);
    expect(p[0]).toEqual(["M", 20, 0]);
    const c = p.find((s) => s[0] === "C") as readonly ["C", number, number, number, number, number, number];
    expect(c[1]).toBeCloseTo(180 + 20 * 0.5523, 3); // coin haut droit : premier point de contrôle à (180 + k·r, 0)
    expect(c[2]).toBe(0);
    expect(c.slice(5)).toEqual([200, 20]);
  });
  it("rayon borné à la moitié du petit côté", () => {
    const p = roundedRectPath(0, 0, 200, 100, 999);
    expect(p[0]).toEqual(["M", 50, 0]);
  });
  it("sans effets de forme : rien", () => {
    expect(imageShape({}, 200, 100)).toEqual({ clip: null, shadow: [], outline: null });
    expect(imageShape({ filter: "bw", blur: 30 }, 200, 100)).toEqual({ clip: null, shadow: [], outline: null });
  });
  it("coins 100 : rayon = moitié du petit côté ; coins 50 : un quart", () => {
    expect(imageShape({ corners: 100 }, 200, 100).clip?.[0]).toEqual(["M", 50, 0]);
    expect(imageShape({ corners: 50 }, 200, 100).clip?.[0]).toEqual(["M", 25, 0]);
  });
  it("ombre : 8 couches de plus en plus grandes, alpha = force · 0,5 / 8, décalage 0,08 · petit côté à 100", () => {
    const s = imageShape({ shadow: [100, 100] }, 200, 100).shadow;
    expect(s).toHaveLength(8);
    for (const l of s) expect(l.alpha).toBeCloseTo(0.5 / 8);
    const first = s[0]!.path[0] as readonly ["M", number, number];
    const last = s[7]!.path[0] as readonly ["M", number, number];
    // décalage d = 8 ; douceur s = 8 ; première couche agrandie de 1, dernière de 8 : départ du chemin = x - e (+ rayon = e)
    expect(first[1]).toBeCloseTo(8 - 1 + 1);
    expect(last[1]).toBeCloseTo(8 - 8 + 8);
    expect(imageShape({ shadow: [20, 0] }, 200, 100).shadow[0]!.alpha).toBeCloseTo(0.2 * 0.5 / 8);
  });
  it("contour : épaisseur = largeur · petit côté / 400, chemin rentré de la demi-épaisseur, couleur gardée", () => {
    const o = imageShape({ outline: [20, "#e03131"] }, 200, 100).outline;
    expect(o?.width).toBeCloseTo(5);
    expect(o?.color).toBe("#e03131");
    expect(o?.path[0]).toEqual(["M", 2.5, 2.5]);
  });
});

function paint(image: object, params: { preview?: object; look?: object } = {}): FakeCtx & { alphas: number[] } {
  const el: ElementView = { id: "i", kind: "image", transform: [1, 0, 0, 1, 5, 6], image: { asset: IMG, w: 200, h: 100, ...image }, ...(params.look ? { look: params.look } : {}) } as ElementView;
  class Spy extends FakeCtx {
    readonly alphas: number[] = [];
    override fill(): void {
      this.alphas.push(this.globalAlpha);
      super.fill();
    }
  }
  const scene = new Spy();
  const src: SceneSource = { element: (id) => (id === el.id ? el : null), outline: () => null };
  const r = new Canvas2DRenderer(asCtx(scene), null, src, { images: { bitmap: () => BMP } });
  r.resize(100, 100, 1);
  if (params.preview !== undefined) r.setImagePreview({ id: "i", matrix: [1, 0, 0, 1, 5, 6], params: params.preview } as never);
  r.drawScene({ id: "p", elementIds: [el.id] }, IDENTITY, new Set());
  return scene;
}
const plain = ["setTransform 1,0,0,1,0,0", "fillRect #f5f5f8", "setTransform 1,0,0,1,0,0", "fillRect #ffffff", "save", "transform 1,0,0,1,5,6", "drawImage 0,0,200,100", "restore"];
const cropped = ["setTransform 1,0,0,1,0,0", "fillRect #f5f5f8", "setTransform 1,0,0,1,0,0", "fillRect #ffffff", "save", "transform 1,0,0,1,5,6", "save", "transform 0,-1,-1,0,50,100", "beginPath", "rect", "clip", "drawImage -20,-10,200,100", "restore", "restore"];

describe("forme d'image : dessin (OJ9)", () => {
  it("sans effects : suite d'opérations identique à celle d'avant (journal de référence)", () => {
    expect(paint({}).log).toEqual(plain);
    expect(paint({ crop: [20, 10, 100, 50], flipX: true, quarterTurns: 1 }).log).toEqual(cropped);
  });
  it("effets de pixels seuls : même journal que sans effets (le dessin ne les applique pas)", () => {
    expect(paint({ effects: { filter: "sepia", saturation: 20, blur: 10 } }).log).toEqual(plain);
  });
  it("coins : clip arrondi (quatre courbes) avant l'image, restauré après", () => {
    const log = paint({ effects: { corners: 40 } }).log;
    const draw = log.indexOf("drawImage 0,0,200,100");
    const clip = log.indexOf("clip");
    expect(clip).toBeGreaterThan(-1);
    expect(clip).toBeLessThan(draw);
    expect(log.slice(0, clip).filter((l) => l === "bezierCurveTo")).toHaveLength(4);
    expect(log.slice(draw)).toEqual(["drawImage 0,0,200,100", "restore", "restore"]);
  });
  it("ombre : 8 remplissages noirs avant l'image, alpha de chaque couche, alpha confiné par save/restore", () => {
    const s = paint({ effects: { shadow: [60, 50] } });
    const draw = s.log.indexOf("drawImage 0,0,200,100");
    const before = s.log.slice(0, draw);
    expect(before.filter((l) => l === "fill #000000")).toHaveLength(8);
    expect(s.log.slice(draw).some((l) => l.startsWith("fill"))).toBe(false);
    expect(s.alphas).toHaveLength(8);
    for (const a of s.alphas) expect(a).toBeCloseTo((0.6 * 0.5) / 8);
    // l'alpha des couches est confiné par save/restore : un `restore` sépare le dernier remplissage de l'image
    expect(s.log.slice(s.log.lastIndexOf("fill #000000"), draw)).toContain("restore");
  });
  it("ombre : clip evenodd (boîte de l'image exclue) avant les 8 remplissages, dans le même save/restore", () => {
    const log = paint({ effects: { shadow: [60, 50] } }).log;
    const clip = log.indexOf("clip evenodd");
    const fills = log.map((l, i) => [l, i] as const).filter(([l]) => l === "fill #000000").map(([, i]) => i);
    expect(clip).toBeGreaterThan(-1);
    expect(fills).toHaveLength(8);
    expect(fills[0]!).toBeGreaterThan(clip);
    expect(log[log.lastIndexOf("save", clip)]).toBe("save");
    expect(log.slice(log.lastIndexOf("save", clip), fills[7]!)).not.toContain("restore");
    expect(log.slice(fills[7]!).indexOf("restore")).toBeGreaterThan(-1);
    expect(log.indexOf("restore", clip)).toBeLessThan(log.indexOf("drawImage 0,0,200,100"));
  });
  it("ombre avec coins arrondis : le trou du clip evenodd suit le chemin arrondi de l'image", () => {
    const log = paint({ effects: { corners: 40, shadow: [60, 50] } }).log;
    const clip = log.indexOf("clip evenodd");
    expect(clip).toBeGreaterThan(-1);
    expect(log.slice(log.lastIndexOf("beginPath", clip), clip).filter((l) => l === "bezierCurveTo")).toHaveLength(4);
  });
  it("ombre d'une image à demi cachée : l'opacité de l'élément s'applique aussi aux couches", () => {
    const s = paint({ effects: { shadow: [60, 50] } }, { look: { opacity: 50 } });
    expect(s.alphas).toHaveLength(8);
    for (const a of s.alphas) expect(a).toBeCloseTo((0.5 * 0.6 * 0.5) / 8);
  });
  it("contour : un trait après l'image, couleur et épaisseur du contour", () => {
    const log = paint({ effects: { outline: [8, "#1971c2"] } }).log;
    const draw = log.indexOf("drawImage 0,0,200,100");
    const strokes = log.map((l, i) => [l, i] as const).filter(([l]) => l.startsWith("stroke"));
    expect(strokes).toHaveLength(1);
    expect(strokes[0]![1]).toBeGreaterThan(draw);
    expect(strokes[0]![0]).toBe("stroke #1971c2 2");
  });
  it("image rognée avec coins : le clip arrondi enveloppe le rognage", () => {
    const log = paint({ crop: [20, 10, 100, 50], flipX: true, quarterTurns: 1, effects: { corners: 30 } }).log;
    expect(log.filter((l) => l === "clip")).toHaveLength(2);
    expect(log.indexOf("clip")).toBeLessThan(log.indexOf("transform 0,-1,-1,0,50,100"));
  });
  it("aperçu : les effets du brouillon (`withImagePreview`) sont dessinés à la place de ceux du document", () => {
    const log = paint({ effects: { corners: 10 } }, { preview: { effects: { outline: [4, "#2f9e44"] } } }).log;
    expect(log.some((l) => l === "stroke #2f9e44 1")).toBe(true);
    expect(log).not.toContain("clip");
  });
  it("export vectoriel : l'enregistreur accepte une image aux trois effets de forme sans lever", () => {
    const el: ElementView = { id: "i", kind: "image", transform: [1, 0, 0, 1, 5, 6], image: { asset: IMG, w: 200, h: 100, effects: { corners: 30, shadow: [50, 40], outline: [6, "#e03131"] } } } as ElementView;
    const src: SceneSource = { element: () => el, outline: () => null };
    const real = { fillStyle: "#000000", font: "", measureText: () => ({ width: 0 }) as TextMetrics };
    const rec = new RecordingContext2D(real as never);
    rec.page(842, 473.625);
    new Canvas2DRenderer(asCtx(new FakeCtx()), null, src, { images: { bitmap: () => BMP } }).paintContent(
      rec as unknown as CanvasRenderingContext2D, { id: "p", elementIds: ["i"] }, { x0: 0, y0: 0, x1: 1920, y1: 1080 }, 842 / 1920,
    );
    const l = rec.encode();
    expect(l.images).toEqual([BMP]);
    expect(l.drawn[0]).toBeGreaterThanOrEqual(10); // 8 couches + trait + image
  });
});
