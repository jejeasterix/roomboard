import { describe, expect, it } from "vitest";
import type { Gradient } from "../core/api";
import { pdfPageToBoard } from "./pdf-board";
import type { PdfClip, PdfImage, PdfPageObjects, PdfPath, PdfTextItem } from "./pdf-objects";
import { colorAt } from "../core/gradient";
import { findSteppedGradients } from "./pdf-steps";
import { findZones, ZONE_GROUP_MIN, ZONE_MAX_PX, ZONE_SCALE, zoneFallbackMessage } from "./pdf-zones";

const W = 960, H = 540, S = 1920 / W;
const rect = (x: number, y: number, w: number, h: number) => ({ kind: "rect" as const, points: [x, y, x + w, y + h], closed: true, box: [x, y, w, h] as const });
const rectClip = (x: number, y: number, w: number, h: number): PdfClip => ({ subpaths: [rect(x, y, w, h)], rings: [[x, y, x + w, y, x + w, y + h, x, y + h]], evenOdd: false, box: [x, y, w, h] });
const ringClip = (ring: number[], box: readonly [number, number, number, number]): PdfClip => ({ subpaths: [], rings: [ring], evenOdd: false, box });
const path = (o: Partial<PdfPath> & Pick<PdfPath, "subpaths">): PdfPath => ({ op: 0, order: 0, fill: "#000000", stroke: null, width: 0, fillAlpha: 1, strokeAlpha: 1, ...o });
const image = (k: number, x: number, y: number, clip?: number[]): PdfImage => ({ op: 100 + k, order: k, key: `im${k}`, matrix: [10, 0, 0, 10, x, y], pxw: 1, pxh: 1, channels: 3, data: new Uint8Array([200, 100, 50]), ...(clip !== undefined ? { clip } : {}) });
const page = (extra: Partial<PdfPageObjects>): PdfPageObjects => ({
  w: W, h: H, items: [], lines: [], blocks: [], paths: [], images: [], clipPaths: [], clips: 0, unsupported: {},
  total: 1000, edges: [1, 2], codes: { path: 91, paints: [85], pathPaints: [22] }, ...extra,
});
const GRAD: Gradient = { kind: "linear", m: [1, 0, 0, 1, 0, 0], x0: 100, y0: 0, r0: 0, x1: 300, y1: 0, r1: 0, stops: [{ offset: 0, color: "#ff0000" }, { offset: 1, color: "#0000ff" }] };
const h2 = (v: number): string => Math.round(v).toString(16).padStart(2, "0");

describe("OH68 T17 : zones de repli (D15b, D15c, D16, D17, D18, D19)", () => {
  it("D16 : 70 images sous un détourage → une zone, keep = leurs op, images consommées", () => {
    const ims = Array.from({ length: 70 }, (_, k) => image(k, 100 + 10 * (k % 10), 100 + 10 * Math.floor(k / 10), [0]));
    const r = findZones(page({ images: ims, clipPaths: [rectClip(100, 100, 100, 70)], clips: 1 }), 0, S);
    expect(r.zones).toHaveLength(1); // une zone par peinture en donnerait 70
    expect(r.zones[0]).toMatchObject({ page: 1, path: "zones/p1-z1.png", total: 1000, edges: [1, 2], box: [100, 100, 100, 70] });
    expect(r.zones[0]!.keep).toEqual(ims.map((im) => im.op));
    expect([...r.images].sort((a, b) => a - b)).toEqual(ims.map((_, k) => k));
    expect(r.paths.size).toBe(0);
    // Seuil : 64 peintures sous un même détourage ne font pas de zone.
    expect(ZONE_GROUP_MIN).toBe(65);
    expect(findZones(page({ images: ims.slice(0, 64), clipPaths: [rectClip(100, 100, 100, 70)], clips: 1 }), 0, S).zones).toEqual([]);
  });

  it("D17 avant D16 : 128 bandes LibreOffice sous un détourage → une forme à dégradé (pdfPageToBoard), aucune zone image", () => {
    const bands = Array.from({ length: 128 }, (_, k) => path({ op: 10 + k, order: k, subpaths: [rect(100 + 2.5 * k, 90, 2.5, 220)], fill: `#${h2(255 - 2 * k)}00${h2(2 * k)}`, clip: [0] }));
    const p = page({ paths: bands, clipPaths: [rectClip(100, 100, 320, 200)], clips: 1 });
    const steps = findSteppedGradients(p);
    expect(steps.consumed.size).toBe(128);
    // Sans l'ensemble des bandes consommées, le seuil de D16 (2) ferait des 128 bandes une zone : c'est le mauvais patron.
    expect(findZones(p, 0, S).zones).toHaveLength(1);
    expect(findZones(p, 0, S, steps.consumed).zones).toEqual([]);
    const r = pdfPageToBoard(p, 0);
    expect(r.zones).toEqual([]);
    expect(r.page.objects).toHaveLength(1);
    expect(r.page.objects[0]).toMatchObject({ kind: "shape", shape: "rect", x0: 200, y0: 200, x1: 840, y1: 600, gradient: { kind: "linear" } });
  });

  it("D19 : motif pavé → zone, fallback = rect #ff8800", () => {
    const q = path({ op: 5, order: 0, subpaths: [rect(100, 100, 200, 100)], fill: "#ff8800", pattern: true });
    const r = findZones(page({ paths: [q] }), 1, S);
    expect(r.zones).toHaveLength(1);
    expect(r.zones[0]).toMatchObject({ page: 2, path: "zones/p2-z1.png", keep: [5] });
    expect(r.zones[0]!.fallback).toEqual([expect.objectContaining({ kind: "shape", shape: "rect", x0: 200, y0: 200, x1: 600, y1: 400, fill: "#ff8800" })]);
    expect(r.zones[0]!.fallback[0]).not.toHaveProperty("gradient");
    expect([...r.paths]).toEqual([0]);
  });

  it("D15c : dégradé à trou → zone", () => {
    const q = path({ op: 7, subpaths: [rect(100, 100, 200, 200), rect(150, 150, 50, 50)], fill: "#800080", gradient: GRAD });
    expect(findZones(page({ paths: [q] }), 0, S).zones).toHaveLength(1);
    expect(findZones(page({ paths: [{ ...q, subpaths: [rect(100, 100, 200, 200)] }] }), 0, S).zones).toEqual([]);
  });

  it("D15b : deux non convexes → zone", () => {
    const a = ringClip([0, 0, 200, 0, 200, 100, 100, 100, 100, 200, 0, 200], [0, 0, 200, 200]);
    const b = ringClip([0, 0, 200, 0, 200, 200, 100, 200, 100, 100, 0, 100], [0, 0, 200, 200]);
    const q = path({ op: 3, subpaths: [rect(10, 10, 180, 180)], fill: "#00ff00", clip: [0, 1] });
    const r = findZones(page({ paths: [q], clipPaths: [a, b], clips: 2 }), 0, S);
    expect(r.zones).toHaveLength(1);
    expect(r.zones[0]!.box).toEqual([10, 10, 180, 180]);
  });

  it("D18 : boîte ∩ détourage, échelle min(2 s, 2048 / côté) ; image du flux au rang de la peinture", () => {
    const q = path({ op: 4, order: 1, subpaths: [rect(0, 0, 400, 400)], fill: "#ff8800", pattern: true, clip: [0] });
    const before = path({ op: 2, order: 0, subpaths: [rect(500, 10, 20, 20)], fill: "#00ff00" });
    const p = page({ paths: [before, q], clipPaths: [rectClip(100, 100, 50, 50)], clips: 1 });
    const z = findZones(p, 0, S).zones[0]!;
    expect(z.box).toEqual([100, 100, 50, 50]);
    expect(z.scale).toBe(Math.min(ZONE_SCALE * S, ZONE_MAX_PX / 50));
    const r = pdfPageToBoard(p, 0);
    expect(r.zones).toHaveLength(1);
    expect(r.page.objects).toHaveLength(2);
    expect(r.page.objects[1]).toEqual({ kind: "image", m: [S / z.scale, 0, 0, S / z.scale, 100 * S, 100 * S], x: 0, y: 0, w: Math.ceil(50 * z.scale), h: Math.ceil(50 * z.scale), path: "zones/p1-z1.png" });
    const big = findZones(page({ paths: [path({ subpaths: [rect(0, 0, W, H)], fill: "#ff8800", pattern: true })] }), 0, S).zones[0]!;
    expect(big.scale).toBe(ZONE_MAX_PX / W);
  });

  it("D19 : forme de remplacement = conversion d'aujourd'hui, coupée au détourage convexe (T15)", () => {
    const q = path({ op: 4, subpaths: [rect(0, 0, 400, 400)], fill: "#ff8800", pattern: true, clip: [0] });
    const fb = findZones(page({ paths: [q], clipPaths: [rectClip(100, 100, 50, 50)], clips: 1 }), 0, S).zones[0]!.fallback;
    expect(fb).toMatchObject([{ kind: "polygon", fill: "#ff8800" }]);
    const P = (fb[0] as Extract<(typeof fb)[number], { kind: "polygon" }>).points;
    expect(Math.min(...P)).toBeCloseTo(100 * S, 6);
    expect(Math.max(...P)).toBeCloseTo(150 * S, 6);
  });
  it("D19 : remplissage puis contour du même tracé (D12) → un seul objet de remplacement", () => {
    const fill = path({ op: 4, order: 0, subpaths: [rect(100, 100, 50, 50)], fill: "#ff8800", pattern: true });
    const line = path({ op: 5, order: 1, subpaths: [rect(100, 100, 50, 50)], fill: null, stroke: "#000000", width: 3, smask: true });
    const fb = findZones(page({ paths: [fill, line] }), 0, S).zones[0]!.fallback;
    expect(fb).toEqual([expect.objectContaining({ kind: "shape", shape: "rect", fill: "#ff8800", color: "#000000", width: 3 * S })]);
  });
  it("D19 : images d'une zone (motif LibreOffice en tuiles) → repli = les images d'aujourd'hui, pixels gardés, pas une couleur moyenne", () => {
    const ims = Array.from({ length: 70 }, (_, k) => image(k, 100 + 10 * (k % 10), 100 + 10 * Math.floor(k / 10), [0]));
    const r = pdfPageToBoard(page({ images: ims, clipPaths: [rectClip(100, 100, 100, 70)], clips: 1 }), 0);
    expect(r.zones).toHaveLength(1);
    const fb = r.zones[0]!.fallback;
    expect(fb).toHaveLength(70);
    expect(fb.every((o) => o.kind === "image" && o.path.startsWith("images/p1-"))).toBe(true);
    const cited = new Set(fb.map((o) => (o.kind === "image" ? o.path : "")));
    expect([...cited].every((path) => r.pixels.some((px) => px.path === path))).toBe(true);
  });
  it("D15d : texte en mode 7 qui détoure un dégradé : peinture consommée, tronçon visible à colorAt(0,5)", () => {
    const it0: PdfTextItem = { x: 100, y: 80, w: 120, h: 24, str: "Hello", font: "Helvetica", generic: "sans-serif", size: 24, color: "#000000", bold: false, italic: false, angle: 0, ox: 100, oy: 100, length: 120, baseline: 100, invisible: false };
    const textClip: PdfClip = { subpaths: [], rings: [[100, 80, 220, 80, 220, 104, 100, 104]], evenOdd: false, box: [100, 80, 120, 24], text: [0] };
    const q = path({ op: 9, order: 0, subpaths: [rect(0, 0, 400, 300)], fill: colorAt(GRAD, 0.5), gradient: GRAD, clip: [0] });
    const p = page({
      items: [it0], lines: [{ x: 100, y: 80, w: 120, h: 24, baseline: 100, size: 24, angle: 0, items: [0] }], blocks: [{ x: 100, y: 80, w: 120, h: 24, size: 24, lines: [0], align: "left" }],
      paths: [q], clipPaths: [textClip], clips: 1,
    });
    const z = findZones(p, 0, S);
    expect(z.zones).toEqual([]);
    expect([...z.paths]).toEqual([0]);
    const r = pdfPageToBoard(p, 0);
    expect(r.zones).toEqual([]);
    expect(r.page.objects.map((o) => o.kind)).toEqual(["text"]); // aucune forme, aucune image : jamais rastérisé
    expect(r.page.objects[0]).toMatchObject({ kind: "text", color: colorAt(GRAD, 0.5) });
  });
  it("masque doux → zone", () => {
    const q = path({ op: 9, subpaths: [rect(100, 100, 50, 50)], fill: "#123456", smask: true });
    expect(findZones(page({ paths: [q] }), 0, S).zones).toHaveLength(1);
    const im = { ...image(0, 300, 300), smask: true as const };
    expect(findZones(page({ images: [im] }), 0, S).zones).toHaveLength(1);
  });

  it("ligne horizontale seule sous masque doux : boîte élargie de la demi-largeur du trait, élément gardé (zone et repli)", () => {
    const seg = { kind: "line" as const, points: [100, 200, 400, 200], closed: false, box: [100, 200, 300, 0] as const };
    const q = path({ op: 9, subpaths: [seg], fill: null, stroke: "#000000", width: 4, smask: true });
    const r = pdfPageToBoard(page({ paths: [q] }), 0);
    expect(r.zones).toHaveLength(1);
    const [x, y, w, h] = r.zones[0]!.box;
    expect([x, y, w, h]).toEqual([98, 198, 304, 4]);
    expect(r.zones[0]!.fallback).toHaveLength(1);
  });
  it("ligne de largeur 0 sous masque doux : élément gardé, zone d'au moins 1 px", () => {
    const seg = { kind: "line" as const, points: [100, 200, 400, 200], closed: false, box: [100, 200, 300, 0] as const };
    const q = path({ op: 9, subpaths: [seg], fill: null, stroke: "#000000", width: 0, smask: true });
    const r = pdfPageToBoard(page({ paths: [q] }), 0);
    expect(r.zones).toHaveLength(1);
    const z = r.zones[0]!;
    expect(z.box[3]).toBeGreaterThan(0);
    expect(Math.ceil(z.box[3] * z.scale)).toBeGreaterThanOrEqual(1);
    expect(z.fallback).toHaveLength(1);
  });
  it("trait épais sous masque doux : la zone n'est pas rognée au bord du tracé", () => {
    const q = path({ op: 9, subpaths: [rect(100, 100, 50, 50)], fill: null, stroke: "#000000", width: 10, smask: true });
    const z = findZones(page({ paths: [q] }), 0, S).zones;
    expect(z).toHaveLength(1);
    expect(z[0]!.box).toEqual([95, 95, 60, 60]);
  });

  it("image entièrement hors de son détourage (rognage vide) : aucun élément posé, aucun pixel", () => {
    for (const clip of [rectClip(300.2, 300, 0.2, 10), rectClip(0, 0, 50, 50)]) {
      const r = pdfPageToBoard(page({ images: [image(0, 300, 300, [0])], clipPaths: [clip], clips: 1 }), 0);
      expect(r.page.objects.filter((o) => o.kind === "image")).toEqual([]);
      expect(r.pixels).toEqual([]);
    }
  });

  it("D19 : avis groupé par page", () => {
    expect(zoneFallbackMessage(1, 1)).toBe("page 1 : 1 motif affiché en couleur unie");
    expect(zoneFallbackMessage(3, 2)).toBe("page 3 : 2 motifs affichés en couleur unie");
  });
});
