import * as pdfLib from "pdf-lib";
import { unzlibSync } from "fflate";
import { describe, expect, it } from "vitest";
import { DIAPOS, PARAGRAPHES, pdfDiapos, pdfParagraphes } from "../../../../scripts/essais/fabriques/pdf.mjs";
import type { Gradient } from "../core/api";
import { decodeBoardList, encodeBoardList, type BoardObject } from "./board-list";
import { encodeBoardImages, measuredLineHeight, pdfPageToBoard } from "./pdf-board";
import { validFont } from "../core/rich-text";
import { extractPdfPage, type PdfImage, type PdfjsObjectsPage, type PdfjsOps, type PdfPageObjects, type PdfPath, type PdfTextItem } from "./pdf-objects";
import { beforeAll } from "vitest";
import { pdfTableaux, TABLEAUX } from "../../../../scripts/essais/fabriques/pdf.mjs";
import { NO_PDF_TABLES } from "./pdf-tables";

const ID = [1, 0, 0, 1, 0, 0];
type Text = Extract<BoardObject, { kind: "text" }>;
function item(o: Partial<PdfTextItem> & { readonly str: string; readonly x: number; readonly baseline: number }): PdfTextItem {
  const size = o.size ?? 20;
  return { y: o.baseline - 0.9 * size, w: o.str.length * 0.5 * size, h: 1.1 * size, font: "Helvetica", generic: "sans-serif", size, color: "#000000", bold: false, italic: false, angle: 0, ox: o.x, oy: o.baseline, length: o.str.length * 0.5 * size, invisible: false, ...o };
}
/** Page de `w` × `h` points ; `lines` : indices des tronçons par ligne ; `blocks` : indices des lignes par paragraphe. */
function page(items: PdfTextItem[], lines: number[][], blocks: Array<{ lines: number[]; align?: "left" | "justify" | "center" | "right" }>, extra: Partial<PdfPageObjects> = {}, w = 960, h = 540): PdfPageObjects {
  const L = lines.map((ids) => {
    const ts = ids.map((i) => items[i]!);
    const x = Math.min(...ts.map((t) => t.x));
    return { x, y: Math.min(...ts.map((t) => t.y)), w: Math.max(...ts.map((t) => t.x + t.w)) - x, h: ts[0]!.h, baseline: ts[0]!.baseline, size: ts[0]!.size, angle: ts[0]!.angle, items: ids };
  });
  return { w, h, items, lines: L, blocks: blocks.map((b) => ({ x: 0, y: 0, w: 0, h: 0, size: 20, lines: b.lines, align: b.align ?? "left" })), paths: [], images: [], clipPaths: [], clips: 0, unsupported: {}, ...extra };
}
const path = (o: Partial<PdfPath> & Pick<PdfPath, "subpaths">): PdfPath => ({ op: 0, order: 0, fill: null, stroke: null, width: 1, fillAlpha: 1, strokeAlpha: 1, ...o });
const rect = (x: number, y: number, w: number, h: number) => ({ kind: "rect" as const, points: [x, y, x + w, y + h], closed: true, box: [x, y, w, h] as const });
const texts = (objs: readonly BoardObject[]): Text[] => objs.filter((o): o is Text => o.kind === "text");

describe("page extraite → flux BoardList (OG99, D9 à D13)", () => {
  it("D10 : échelle 1920 / largeur ; A4 portrait (h/w ≥ 1,25), 16:9 paysage", () => {
    expect(pdfPageToBoard(page([], [], [], {}, 612, 792), 0).page.portrait).toBe(true);
    expect(pdfPageToBoard(page([], [], [], {}, 960, 540), 0).page.portrait).toBeUndefined();
    const r = pdfPageToBoard(page([], [], [], { paths: [path({ subpaths: [rect(10, 20, 30, 40)], fill: "#ff0000" })] }), 0);
    expect(r.page.objects[0]).toMatchObject({ kind: "shape", shape: "rect", x0: 20, y0: 40, x1: 80, y1: 120, fill: "#ff0000" });
  });
  it("D9 : un paragraphe de deux lignes → un texte, lignes séparées par \\n, segments famille, taille × échelle, couleur, gras, italique", () => {
    const items = [item({ str: "Bonjour", x: 100, baseline: 200, font: "TimesNewRomanPS-BoldMT", bold: true, color: "#c00000" }), item({ str: "le monde", x: 100, baseline: 225, font: "ABCDEF+Lato-Italic", italic: true })];
    const r = pdfPageToBoard(page(items, [[0], [1]], [{ lines: [0, 1] }]), 0);
    const [t] = texts(r.page.objects);
    expect(t!.spans).toEqual([
      { text: "Bonjour\n", attrs: { bold: true, color: "#c00000", size: 40, font: "Times New Roman" } },
      { text: "le monde", attrs: { italic: true, color: "#000000", size: 40, font: "Lato" } },
    ]);
    expect(r.fonts).toEqual([{ family: "Times New Roman", genre: "serif" }, { family: "Lato", genre: "sans" }]);
  });
  it("D9 : haut de boîte = ligne de base − 0,76 × taille ; largeur = 1,06 × w + taille ; hauteur = lignes × taille × 1,25", () => {
    const r = pdfPageToBoard(page([item({ str: "Bonjour", x: 100, baseline: 200, w: 70 })], [[0]], [{ lines: [0] }]), 0);
    const [t] = texts(r.page.objects);
    expect([t!.x, t!.y, t!.boxWidth, t!.boxHeight, t!.size, t!.m]).toEqual([200, 369.6, 188.4, 50, 40, ID]);
  });
  it("D9 : un blanc de plus de 1,5 × la taille coupe la ligne en deux textes", () => {
    const items = [item({ str: "Gauche", x: 100, baseline: 200, w: 60 }), item({ str: " ", x: 160, baseline: 200, w: 200 }), item({ str: "Droite", x: 360, baseline: 200, w: 60 })];
    const r = pdfPageToBoard(page(items, [[0, 1, 2]], [{ lines: [0] }]), 0);
    expect(texts(r.page.objects).map((t) => t.spans.map((s) => s.text).join(""))).toEqual(["Gauche", "Droite"]);
  });
  it("D9 : titre seul centré sur la page → align center ; paragraphe justify → aucun alignement ; right gardé", () => {
    const items = [item({ str: "Corps", x: 50, baseline: 300, w: 100 }), item({ str: "Titre", x: 430, baseline: 100, w: 100 }), item({ str: "Droite", x: 700, baseline: 400, w: 100 }), item({ str: "Droite 2", x: 700, baseline: 425, w: 100 })];
    const r = pdfPageToBoard(page(items, [[0], [1], [2], [3]], [{ lines: [0], align: "justify" }, { lines: [1] }, { lines: [2, 3], align: "right" }]), 0);
    const [corps, titre, droite] = texts(r.page.objects);
    expect([corps!.align, titre!.align, droite!.align]).toEqual([undefined, "center", "right"]);
    expect(titre!.x).toBeCloseTo(960 - (200 * 1.06 + 40) / 2, 5);
  });
  it("OJ38 : ligne seule collée à la marge droite (symétrique de la marge gauche) → align right, bord droit gardé ; ligne à gauche ou au milieu : inchangée", () => {
    // Marge gauche 50 (« Corps ») : la marge droite est à 910 ; « Droite » finit à 910, « Plein » commence à 50 et finit à 910.
    const items = [item({ str: "Corps", x: 50, baseline: 300, w: 100 }), item({ str: "Droite", x: 810, baseline: 100, w: 100 }), item({ str: "Plein", x: 50, baseline: 400, w: 860 }), item({ str: "Court", x: 700, baseline: 500, w: 100 })];
    const r = pdfPageToBoard(page(items, [[0], [1], [2], [3]], [{ lines: [0] }, { lines: [1] }, { lines: [2] }, { lines: [3] }]), 0);
    const [corps, droite, plein, court] = texts(r.page.objects);
    expect([corps!.align, droite!.align, plein!.align, court!.align]).toEqual([undefined, "right", undefined, undefined]);
    expect(droite!.x + droite!.boxWidth).toBeCloseTo(910 * 2, 5); // page de 960 mise à 1920 (échelle 2)
  });
  it("OJ38 : ligne seule d'une colonne de droite (une autre ligne commence au même bord gauche) : pas alignée à droite", () => {
    const items = [item({ str: "Corps", x: 50, baseline: 300, w: 100 }), item({ str: "Colonne", x: 500, baseline: 100, w: 410 }), item({ str: "Suite", x: 500, baseline: 400, w: 300 })];
    const r = pdfPageToBoard(page(items, [[0], [1], [2]], [{ lines: [0] }, { lines: [1] }, { lines: [2] }]), 0);
    expect(texts(r.page.objects).map((t) => t.align)).toEqual([undefined, undefined, undefined]);
  });
  it("D9 : texte invisible (mode 3) ignoré, ni posé ni compté dans visibleChars", () => {
    const items = [item({ str: "vu", x: 100, baseline: 200 }), item({ str: "caché par une reconnaissance", x: 100, baseline: 300, invisible: true })];
    const r = pdfPageToBoard(page(items, [[0], [1]], [{ lines: [0] }, { lines: [1] }]), 0);
    expect(texts(r.page.objects).map((t) => t.spans[0]!.text)).toEqual(["vu"]);
    expect(r.visibleChars).toBe(2);
  });
  it("D9 : texte tourné de 90° : un texte, matrice de rotation, coin à la ligne de base − 0,76 × taille", () => {
    const items = [item({ str: "Vertical", x: 100, baseline: 300, ox: 100, oy: 300, angle: Math.PI / 2, length: 80 })];
    const [t] = texts(pdfPageToBoard(page(items, [[0]], [{ lines: [0] }]), 0).page.objects);
    expect(t!.m.map((v) => Math.round(v * 1000) / 1000)).toEqual([0, 1, -1, 0, 200 + 0.76 * 40, 600]);
    expect([t!.x, t!.y, t!.boxWidth, t!.boxHeight]).toEqual([0, 0, 209.6, 50]);
  });
  it("D12 : rectangle, ellipse, trait, flèche (trait + pointe pleine de même couleur), polygone rempli, tracé seul, sous-chemins en groupe", () => {
    const tri = { kind: "poly" as const, points: [100, 95, 114, 100, 100, 105], closed: true, box: [100, 95, 14, 10] as const };
    const paths = [
      path({ order: 1, subpaths: [{ kind: "ellipse", points: [0, 0, 20, 10], closed: true, box: [0, 0, 20, 10] }], fill: "#00ff00" }),
      path({ order: 2, subpaths: [{ kind: "line", points: [0, 100, 100, 100], closed: false, box: [0, 100, 100, 0] }], stroke: "#c00000", width: 3 }),
      path({ order: 3, subpaths: [tri], fill: "#c00000" }),
      path({ order: 4, subpaths: [{ kind: "line", points: [0, 200, 50, 200], closed: false, box: [0, 200, 50, 0] }], stroke: "#000000" }),
      path({ order: 5, subpaths: [{ kind: "poly", points: [0, 0, 10, 0, 5, 9], closed: true, box: [0, 0, 10, 9] }], fill: "#4472c4" }),
      path({ order: 6, subpaths: [{ kind: "curve", points: [0, 0, 5, 5, 10, 0], closed: false, box: [0, 0, 10, 5] }], stroke: "#333333" }),
      path({ order: 7, subpaths: [rect(0, 0, 5, 5), rect(10, 0, 5, 5)], fill: "#111111" }),
    ];
    const objs = pdfPageToBoard(page([], [], [], { paths }), 0).page.objects;
    const kinds = objs.map((o) => (o.kind === "shape" ? o.shape : o.kind));
    expect(kinds).toEqual(["ellipse", "arrow", "line", "polygon", "stroke", "group"]);
    expect(objs[1]).toMatchObject({ kind: "shape", shape: "arrow", x0: 0, y0: 200, x1: 228, y1: 200, color: "#c00000", width: 6, fill: null });
    expect(objs[4]).toMatchObject({ kind: "stroke", color: "#333333", points: [0, 0, 0.5, 10, 10, 0.5, 20, 0, 0.5] });
    const g5 = objs[5];
    expect(g5?.kind === "group" ? g5.children.length : 0).toBe(2);
  });
  it("D12 : remplissage puis contour du même tracé → un seul objet, fond et contour", () => {
    const paths = [path({ order: 1, subpaths: [rect(10, 10, 20, 20)], fill: "#ffff00" }), path({ order: 2, subpaths: [rect(10, 10, 20, 20)], stroke: "#000000", width: 2 })];
    const objs = pdfPageToBoard(page([], [], [], { paths }), 0).page.objects;
    expect(objs).toHaveLength(1);
    expect(objs[0]).toMatchObject({ kind: "shape", shape: "rect", fill: "#ffff00", color: "#000000", width: 4 });
  });
  it("D12 : rectangle blanc pleine page ignoré ; rectangle bleu pleine page → fond de la page", () => {
    const white = pdfPageToBoard(page([], [], [], { paths: [path({ subpaths: [rect(0, 0, 960, 540)], fill: "#ffffff" })] }), 0).page;
    expect([white.background, white.objects.length]).toEqual([null, 0]);
    const blue = pdfPageToBoard(page([], [], [], { paths: [path({ subpaths: [rect(0, 0, 960, 540)], fill: "#1f3864" })] }), 0).page;
    expect([blue.background, blue.objects.length]).toEqual(["#1f3864", 0]);
  });
  it("D11 : image : matrice × échelle, x = y = 0, w × h en pixels, PNG lisible au chemin images/p<n>-<clé>.png", async () => {
    const im: PdfImage = { op: 0, order: 1, key: "img_p1_1", matrix: [20, 0, 0, 15, 42, 99], pxw: 2, pxh: 1, channels: 3, data: Uint8Array.from([1, 2, 3, 4, 5, 6]) };
    const r = pdfPageToBoard(page([], [], [], { images: [im] }), 2);
    expect(r.page.objects[0]).toEqual({ kind: "image", m: [40, 0, 0, 30, 84, 198], x: 0, y: 0, w: 2, h: 1, path: "images/p3-img_p1_1.png" });
    const images = await encodeBoardImages(r.pixels);
    expect(images.map((i) => i.path)).toEqual(["images/p3-img_p1_1.png"]);
    expect([...images[0]!.bytes.subarray(1, 4)].map((c) => String.fromCharCode(c)).join("")).toBe("PNG");
    expect(unzlibSync(images[0]!.bytes.subarray(41, images[0]!.bytes.length - 16)).length).toBe(7);
  });
  it("OJ42 : un PNG déjà préparé par le navigateur est posé tel quel ; s'il a échoué, `encodePng` reprend", async () => {
    const im: PdfImage = { op: 0, order: 1, key: "img_p1_1", matrix: [20, 0, 0, 15, 42, 99], pxw: 2, pxh: 1, channels: 3, data: Uint8Array.from([1, 2, 3, 4, 5, 6]) };
    const ready = Uint8Array.from([137, 80, 78, 71, 9]);
    const withPng = await encodeBoardImages(pdfPageToBoard(page([], [], [], { images: [{ ...im, png: async () => ready }] }), 0).pixels);
    expect(withPng[0]!.bytes).toBe(ready);
    const failed = await encodeBoardImages(pdfPageToBoard(page([], [], [], { images: [{ ...im, png: async () => undefined }] }), 0).pixels);
    expect(unzlibSync(failed[0]!.bytes.subarray(41, failed[0]!.bytes.length - 16)).length).toBe(7);
  });
  it("Review Focus 2 (D11) : la même image dessinée deux fois → un seul PNG, deux images au même chemin", () => {
    const base: PdfImage = { op: 0, order: 1, key: "img/1", matrix: [10, 0, 0, 10, 0, 0], pxw: 1, pxh: 1, channels: 4, data: Uint8Array.from([0, 0, 0, 255]) };
    const r = pdfPageToBoard(page([], [], [], { images: [base, { ...base, order: 2, matrix: [10, 0, 0, 10, 50, 0] }] }), 0);
    expect(r.pixels).toHaveLength(1);
    expect(r.page.objects.map((o) => (o.kind === "image" ? o.path : ""))).toEqual(["images/p1-img_1.png", "images/p1-img_1.png"]);
  });
  it("D13 : formes et images dans l'ordre du PDF, textes au-dessus", () => {
    const im: PdfImage = { op: 0, order: 1, key: "a", matrix: [1, 0, 0, 1, 0, 0], pxw: 1, pxh: 1, channels: 1, data: Uint8Array.from([0]) };
    const r = pdfPageToBoard(page([item({ str: "T", x: 0, baseline: 50 })], [[0]], [{ lines: [0] }], { images: [im], paths: [path({ order: 0, subpaths: [rect(0, 0, 5, 5)], fill: "#000000" }), path({ order: 2, subpaths: [rect(9, 9, 5, 5)], fill: "#000000" })] }), 0);
    expect(r.page.objects.map((o) => o.kind)).toEqual(["shape", "image", "shape", "text"]);
  });
  it("Review Focus 3 (D4) : police au nom interdit ou trop long nettoyée (sans \" \\ ; { }, 48 caractères au plus)", () => {
    const items = [item({ str: "a", x: 0, baseline: 50, font: 'Bad"Fo;nt{x}' }), item({ str: "b", x: 0, baseline: 150, font: "A".repeat(60) })];
    const [a, b] = texts(pdfPageToBoard(page(items, [[0], [1]], [{ lines: [0] }, { lines: [1] }]), 0).page.objects);
    expect(a!.spans[0]!.attrs.font).toBe("BadFontx");
    expect(b!.spans[0]!.attrs.font!.length).toBe(48);
  });
  it("Review Focus 3 (D4, valid_font du cœur) : caractère de contrôle (BaseFont Shift-JIS, U+0082) retiré, 48 points de code entiers au plus : police acceptée, paragraphe gardé", () => {
    const items = [
      item({ str: "a", x: 0, baseline: 50, font: "\u0082l\u0082r\u0083S\u0083V" }),
      item({ str: "b", x: 0, baseline: 150, font: "a" + "\u{1F600}".repeat(60) }),
      item({ str: "c", x: 0, baseline: 250, font: "\u0082\u0083" }),
    ];
    const all = texts(pdfPageToBoard(page(items, [[0], [1], [2]], [{ lines: [0] }, { lines: [1] }, { lines: [2] }]), 0).page.objects);
    expect(all.map((t) => t.spans.map((s) => s.text).join(""))).toEqual(["a", "b", "c"]);
    const fonts = all.map((t) => t.spans[0]!.attrs.font);
    const lone = /[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/;
    for (const f of fonts) if (f !== undefined) expect([f, validFont(f), lone.test(f), Array.from(f).length <= 48]).toEqual([f, true, false, true]);
    expect(fonts[0]).toBeDefined();
  });
  it("T5 : items \" \" de la largeur d'un écart (pdf.js 6.5, 96 pt dans un TJ) : jamais un texte posé seul, ni en tête, ni en queue", () => {
    const items = [item({ str: " ", x: 20, baseline: 200, w: 96 }), item({ str: "Gauche", x: 116, baseline: 200, w: 60 }), item({ str: " ", x: 176, baseline: 200, w: 96 }), item({ str: "Droite", x: 272, baseline: 200, w: 60 }), item({ str: " ", x: 332, baseline: 200, w: 96 }), item({ str: " ", x: 100, baseline: 300, w: 96 })];
    const r = pdfPageToBoard(page(items, [[0, 1, 2, 3, 4], [5]], [{ lines: [0] }, { lines: [1] }]), 0);
    expect(texts(r.page.objects).map((t) => t.spans.map((s) => s.text).join(""))).toEqual(["Gauche", "Droite"]);
    expect(r.visibleChars).toBe(12);
  });
  it("D9 : paragraphe fait d'espaces seulement : aucun texte", () => {
    const r = pdfPageToBoard(page([item({ str: "   ", x: 0, baseline: 50 })], [[0]], [{ lines: [0] }]), 0);
    expect(texts(r.page.objects)).toEqual([]);
  });
  it("intégration : diapos p. 2 (pdf.js réel) — titre, rectangle, ellipse, flèche, polygone ; le flux encodé se relit (mêmes sortes, mêmes textes)", async () => {
    const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
    const png1 = Uint8Array.from(atob("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg=="), (c) => c.charCodeAt(0));
    const task = pdfjs.getDocument({ data: await pdfDiapos(pdfLib, png1), fontExtraProperties: true, isOffscreenCanvasSupported: false, verbosity: 0 });
    try {
      const doc = await task.promise;
      const p = await extractPdfPage((await doc.getPage(2)) as unknown as PdfjsObjectsPage, pdfjs.OPS as unknown as PdfjsOps);
      const r = pdfPageToBoard(p, 1);
      const kinds = r.page.objects.map((o) => (o.kind === "shape" ? o.shape : o.kind));
      expect(["rect", "ellipse", "arrow", "polygon", "text"].every((k) => (kinds as string[]).includes(k))).toBe(true);
      const title = texts(r.page.objects).find((t) => t.spans[0]!.text.startsWith("Schéma du cycle"));
      expect(title && [title.spans[0]!.attrs.bold, title.spans[0]!.attrs.color, title.size]).toEqual([true, "#1f3864", Math.round(DIAPOS.title.size * (1920 / DIAPOS.w) * 100) / 100]);
      const data = encodeBoardList([r.page]);
      const back = decodeBoardList(data.ops, data.texts)[0]!; // flux en Float32 : on compare la forme, pas les décimales
      expect(back.objects.map((o) => o.kind)).toEqual(r.page.objects.map((o) => o.kind));
      expect(texts(back.objects).map((t) => t.spans.map((sp) => sp.text).join(""))).toEqual(texts(r.page.objects).map((t) => t.spans.map((sp) => sp.text).join("")));
    } finally {
      await task.destroy();
    }
  });
});

type TableObj = Extract<BoardObject, { kind: "table" }>;
describe("OS18 : très grand bloc de texte", () => {
  it("200 000 tronçons d'apparences alternées sur une ligne : aucune pile débordée", () => {
    const items = Array.from({ length: 200_000 }, (_, i) => item({ str: "a", x: i, baseline: 100, size: i % 2 === 0 ? 10 : 11 }));
    // La ligne est donnée toute faite : l'aide `page` étale elle-même ses tronçons dans `Math.min`.
    const line = { x: 0, y: 90, w: 200_000, h: 11, baseline: 100, size: 10, angle: 0, items: items.map((_, i) => i) };
    const r = pdfPageToBoard(page(items, [], [{ lines: [0] }], { lines: [line] }), 0);
    expect(texts(r.page.objects)).toHaveLength(1);
  }, 30_000);
  it("OS76 : 200 000 lignes : aucune pile débordée", () => {
    const items = [item({ str: "a", x: 10, baseline: 100 })];
    const line = { x: 10, y: 82, w: 10, h: 22, baseline: 100, size: 20, angle: 0, items: [0] };
    const lines = Array.from({ length: 200_000 }, () => line);
    expect(() => pdfPageToBoard(page(items, [], [], { lines }), 0, () => NO_PDF_TABLES)).not.toThrow();
  }, 60_000);
});

const tablesIn = (objs: readonly BoardObject[]): TableObj[] => objs.filter((o): o is TableObj => o.kind === "table");
const r2 = (v: number): number => Math.round(v * 100) / 100;
const lineSub = (x0: number, y0: number, x1: number, y1: number) => ({ kind: "line" as const, points: [x0, y0, x1, y1], closed: false, box: [Math.min(x0, x1), Math.min(y0, y1), Math.abs(x1 - x0), Math.abs(y1 - y0)] as const });
/** Grille 2 × 2 de cases 100 × 24 au coin (72, 100) d'une page 612 × 792 : un chemin par trait, ordres first, first + 1… */
function grid2(first: number): PdfPath[] {
  const out: PdfPath[] = [];
  for (const y of [100, 124, 148]) out.push(path({ order: first + out.length, stroke: "#000000", width: 0.75, subpaths: [lineSub(72, y, 272, y)] }));
  for (const x of [72, 172, 272]) out.push(path({ order: first + out.length, stroke: "#000000", width: 0.75, subpaths: [lineSub(x, 100, x, 148)] }));
  return out;
}
const S612 = 1920 / 612;

describe("OH67 : tableaux dans la page (D15, D17, D20, D21, D34)", () => {
  it("OH67 D20, D21 : grille synthétique → un objet table à l'ordre de son premier trait, entre la forme d'avant et celle d'après ; tronçon repris retiré des textes", () => {
    const before = path({ order: 0, fill: "#ff0000", subpaths: [rect(300, 300, 20, 20)] });
    const after = path({ order: 50, fill: "#00ff00", subpaths: [rect(300, 400, 20, 20)] });
    const items = [item({ str: "Gaz", x: 75, baseline: 112.12, size: 12 }), item({ str: "Hors", x: 400, baseline: 112.12, size: 12 })];
    const r = pdfPageToBoard(page(items, [[0], [1]], [{ lines: [0] }, { lines: [1] }], { paths: [before, ...grid2(1), after] }, 612, 792), 0);
    expect(r.page.objects.map((o) => (o.kind === "shape" ? o.fill : o.kind))).toEqual(["#ff0000", "table", "#00ff00", "text"]);
    const [t] = tablesIn(r.page.objects);
    // T13 : pas tirés des positions arrondies (r2(172 S) − r2(72 S)…), non arrondis un à un.
    const stepsOf = (v: readonly number[]): number[] => v.slice(1).map((x, k) => r2(r2(x * S612) - r2(v[k]! * S612)));
    expect([t!.cols, t!.rows, t!.m]).toEqual([stepsOf([72, 172, 272]), stepsOf([100, 124, 148]), [1, 0, 0, 1, r2(72 * S612), r2(100 * S612)]]);
    expect([t!.color, t!.width]).toEqual(["#000000", r2(0.75 * S612)]);
    expect(t!.cells).toEqual([{ row: 0, col: 0, spans: [{ text: "Gaz", attrs: { color: "#000000", size: r2(12 * S612), font: "Helvetica" } }], fill: null }]);
    expect(texts(r.page.objects).map((x) => x.spans.map((sp) => sp.text).join(""))).toEqual(["Hors"]);
  });
  it("OH67 D15 : tableau sans texte : taille de 12 pt mise à l'échelle ; cases à fond seul gardées ; le fond est repris", () => {
    const fond = path({ order: 0, fill: "#d9e2f3", subpaths: [rect(72, 100, 200, 24)] });
    const r = pdfPageToBoard(page([], [], [], { paths: [fond, ...grid2(1)] }, 612, 792), 0);
    expect(r.page.objects).toHaveLength(1);
    const [t] = tablesIn(r.page.objects);
    expect(t!.size).toBe(r2(12 * S612));
    expect(t!.cells).toEqual([{ row: 0, col: 0, spans: [], fill: "#d9e2f3" }, { row: 0, col: 1, spans: [], fill: "#d9e2f3" }]);
  });
  it("OH67 T13 : hauteurs et largeurs tirées des positions du PDF arrondies : la ligne i reste au centième de sa place, sans dérive cumulée", () => {
    // 11 lignes de 24 pt sur une page de 612 : un pas vaut 75,2941… ; arrondi pas à pas (75,29), la ligne 11 serait 0,045 trop haut.
    const ys = Array.from({ length: 12 }, (_, i) => 100 + 24 * i);
    const xs = [72, 172, 272];
    const paths = [
      ...ys.map((y, k) => path({ order: 1 + k, stroke: "#000000", width: 0.75, subpaths: [lineSub(72, y, 272, y)] })),
      ...xs.map((x, k) => path({ order: 20 + k, stroke: "#000000", width: 0.75, subpaths: [lineSub(x, 100, x, ys[11]!)] })),
    ];
    const r = pdfPageToBoard(page([item({ str: "Gaz", x: 75, baseline: 112.12, size: 12 })], [[0]], [{ lines: [0] }], { paths }, 612, 792), 0);
    const [t] = tablesIn(r.page.objects);
    expect(t!.rows).toHaveLength(11);
    const placed = (o: number, steps: readonly number[], i: number): number => o + steps.slice(0, i).reduce((a, b) => a + b, 0);
    ys.forEach((y, i) => expect(Math.abs(placed(t!.m[5], t!.rows, i) - y * S612)).toBeLessThanOrEqual(0.0051));
    xs.forEach((x, i) => expect(Math.abs(placed(t!.m[4], t!.cols, i) - x * S612)).toBeLessThanOrEqual(0.0051));
  });
  it("OH67 D11 : police vue seulement dans une case : rendue dans les polices de la page", () => {
    const r = pdfPageToBoard(page([item({ str: "Gaz", x: 75, baseline: 112.12, size: 12, font: "Calibri" })], [[0]], [{ lines: [0] }], { paths: grid2(1) }, 612, 792), 0);
    expect(tablesIn(r.page.objects)).toHaveLength(1);
    expect(r.fonts.map((f) => f.family)).toEqual(["Calibri"]);
  });
});

describe("OH67 : pdf.js réel (D17, D34, S1, S4)", () => {
  let tab: PdfPageObjects[] = [];
  let diapos: PdfPageObjects[] = [];
  beforeAll(async () => {
    const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
    const read = async (bytes: Uint8Array, nums: number[]): Promise<PdfPageObjects[]> => {
      const task = pdfjs.getDocument({ data: bytes, fontExtraProperties: true, isOffscreenCanvasSupported: false, verbosity: 0 });
      try {
        const doc = await task.promise;
        const out: PdfPageObjects[] = [];
        for (const n of nums) out.push(await extractPdfPage((await doc.getPage(n)) as unknown as PdfjsObjectsPage, pdfjs.OPS as unknown as PdfjsOps));
        return out;
      } finally {
        await task.destroy();
      }
    };
    const png1 = Uint8Array.from(atob("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg=="), (c) => c.charCodeAt(0));
    tab = await read(await pdfTableaux(pdfLib), [1, 2, 3, 4]);
    diapos = await read(await pdfDiapos(pdfLib, png1), [2, 4]);
  }, 60_000);
  it("OH67 D34 : pages douteuses (tableaux p. 2 et 4, diapos p. 2 et 4) : sortie et flux identiques à la page sans reconnaissance", () => {
    for (const [p, i] of [[tab[1]!, 1], [tab[3]!, 3], [diapos[0]!, 1], [diapos[1]!, 3]] as const) {
      const a = pdfPageToBoard(p, i);
      const b = pdfPageToBoard(p, i, () => NO_PDF_TABLES);
      expect(a).toEqual(b);
      expect(encodeBoardList([a.page])).toEqual(encodeBoardList([b.page]));
    }
  });
  it("OH67 S1 : tableaux p. 1 → un objet table 4 × 5 : « Gaz » gras sur son fond, « Débit » à droite ; plus aucun trait ni texte de la grille", () => {
    const r = pdfPageToBoard(tab[0]!, 0);
    const S = 1920 / TABLEAUX.w;
    const tables = tablesIn(r.page.objects);
    expect(tables).toHaveLength(1);
    const t = tables[0]!;
    t.cols.forEach((w, j) => expect(w).toBeCloseTo(TABLEAUX.cols[j]! * S, 0));
    expect(t.rows).toHaveLength(5);
    expect(t.m[4]).toBeCloseTo(TABLEAUX.x * S, 0);
    expect(t.m[5]).toBeCloseTo(TABLEAUX.top * S, 0);
    const at = (row: number, col: number) => t.cells.find((c) => c.row === row && c.col === col);
    expect(at(0, 0)!.spans.map((sp) => sp.text).join("")).toBe("Gaz");
    expect(at(0, 0)!.spans[0]!.attrs.bold).toBe(true);
    expect(at(0, 0)!.fill).toBe(TABLEAUX.fill);
    expect([1, 2, 3, 4].map((row) => at(row, 3)!.ha)).toEqual(["right", "right", "right", "right"]);
    expect(t.size).toBe(r2(TABLEAUX.size * S));
    expect(r.page.objects.filter((o) => o.kind === "shape")).toEqual([]);
    expect(texts(r.page.objects).map((x) => x.spans.map((sp) => sp.text).join(""))).toEqual([TABLEAUX.titre.text]);
    expect(r.fonts.some((f) => f.family === "Helvetica")).toBe(true);
  });
  it("OH67 D17 : le flux de la page 1 se relit : un objet table, mêmes cases, mêmes textes, mêmes fonds", () => {
    const r = pdfPageToBoard(tab[0]!, 0);
    const d = encodeBoardList([r.page]);
    const back = decodeBoardList(d.ops, d.texts)[0]!;
    expect(back.objects.map((o) => o.kind)).toEqual(r.page.objects.map((o) => o.kind));
    const shape = (t: TableObj) => t.cells.map((c) => [c.row, c.col, c.spans.map((sp) => sp.text).join(""), c.fill, c.ha ?? null]);
    expect(shape(tablesIn(back.objects)[0]!)).toEqual(shape(tablesIn(r.page.objects)[0]!));
  });
});

describe("OG91 : interligne mesuré et paragraphe justifié (D26, D28)", () => {
  const lines3 = (gap: number, extra: Partial<PdfTextItem> = {}) => [0, 1, 2].map((i) => item({ str: `ligne ${i}`, x: 100, baseline: 200 + gap * i, w: 200, ...extra }));
  it("OG91 3 lignes à écart 1,2 × taille", () => {
    const [t] = texts(pdfPageToBoard(page(lines3(24), [[0], [1], [2]], [{ lines: [0, 1, 2] }]), 0).page.objects);
    expect([t!.lineHeight, t!.boxHeight, t!.size]).toEqual([1.2, 144, 40]);
  });
  it("OG91 écart 1,25 et une ligne : aucun champ", () => {
    const two = texts(pdfPageToBoard(page(lines3(25).slice(0, 2), [[0], [1]], [{ lines: [0, 1] }]), 0).page.objects)[0]!;
    expect([two.lineHeight, two.boxHeight]).toEqual([undefined, 100]);
    const one = texts(pdfPageToBoard(page(lines3(25).slice(0, 1), [[0]], [{ lines: [0] }]), 0).page.objects)[0]!;
    expect([one.lineHeight, one.boxHeight]).toEqual([undefined, 50]);
  });
  it("OG91 médiane et bornes", () => {
    expect(measuredLineHeight([0, 24, 48, 100], 1, 20)).toBe(1.2);
    expect(measuredLineHeight([0, 200], 1, 20)).toBe(4);
    expect(measuredLineHeight([0, 1], 1, 20)).toBe(0.5);
    expect(measuredLineHeight([5], 1, 20)).toBeUndefined();
  });
  it("OG91 (D28) paragraphe justifié de 3 lignes", () => {
    const items = lines3(24).map((t, i) => ({ ...t, x: 100 + 0 * i }));
    const [t] = texts(pdfPageToBoard(page(items, [[0], [1], [2]], [{ lines: [0, 1, 2], align: "justify" }]), 0).page.objects);
    expect([t!.align, t!.boxWidth, t!.spans.map((sp) => sp.text).join("").split("\n").length]).toEqual(["justify", 400, 3]);
  });
  it("OG91 justifié de 2 lignes : règle d'OG99 (aucun alignement)", () => {
    const [t] = texts(pdfPageToBoard(page(lines3(24).slice(0, 2), [[0], [1]], [{ lines: [0, 1], align: "justify" }]), 0).page.objects);
    expect(t!.align).toBeUndefined();
  });
  it("OG91 intégration pdf.js : pdfParagraphes", async () => {
    const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
    const task = pdfjs.getDocument({ data: await pdfParagraphes(pdfLib), fontExtraProperties: true, isOffscreenCanvasSupported: false, verbosity: 0 });
    try {
      const doc = await task.promise;
      const p = await extractPdfPage((await doc.getPage(1)) as unknown as PdfjsObjectsPage, pdfjs.OPS as unknown as PdfjsOps);
      const [t] = texts(pdfPageToBoard(p, 0).page.objects);
      expect(t!.align).toBe("justify");
      expect(t!.lineHeight).toBe(1.2);
      expect(t!.spans.map((sp) => sp.text).join("").split("\n")).toHaveLength(PARAGRAPHES.lines.length);
      expect(t!.boxWidth).toBeCloseTo((PARAGRAPHES.width * 1920) / 612, -1);
    } finally {
      await task.destroy();
    }
  });
});

const GRAD: Gradient = { kind: "linear", m: [1, 0, 0, 1, 10, 20], x0: 0, y0: 0, r0: 0, x1: 1, y1: 0, r1: 0, stops: [{ offset: 0, color: "#ff0000" }, { offset: 1, color: "#0000ff" }] };
const RADIAL: Gradient = { kind: "radial", m: [100, 0, 0, 100, 0, 0], x0: 0.5, y0: 0.5, r0: 0, x1: 0.5, y1: 0.5, r1: 0.5, stops: [{ offset: 0, color: "#ffffff" }, { offset: 1, color: "#000000" }] };
const ellipse = (x: number, y: number, w: number, h: number) => ({ kind: "ellipse" as const, points: [x, y, x + w, y + h], closed: true, box: [x, y, w, h] as const });

describe("OH68 : dégradés natifs vers la page (D9, D15c, D28)", () => {
  it("OH68 : rect à dégradé → shape rect avec gradient en repère tableau (m = échelle ∘ m PDF)", () => {
    const r = pdfPageToBoard(page([], [], [], { paths: [path({ subpaths: [rect(10, 20, 30, 40)], fill: "#800080", gradient: GRAD })] }), 0);
    expect(r.page.objects).toHaveLength(1);
    expect(r.page.objects[0]).toMatchObject({ kind: "shape", shape: "rect", x0: 20, y0: 40, x1: 80, y1: 120, fill: "#800080", gradient: { ...GRAD, m: [2, 0, 0, 2, 20, 40] } });
  });
  it("OH68 : ellipse à dégradé radial → shape ellipse, fill = couleur à 0,5", () => {
    const r = pdfPageToBoard(page([], [], [], { paths: [path({ subpaths: [ellipse(100, 100, 50, 50)], fill: "#808080", gradient: RADIAL })] }), 0);
    expect(r.page.objects[0]).toMatchObject({ kind: "shape", shape: "ellipse", fill: "#808080", gradient: { kind: "radial" } });
  });
  it("OH68 D15c : deux contours disjoints → groupe de deux formes, même gradient", () => {
    const r = pdfPageToBoard(page([], [], [], { paths: [path({ subpaths: [rect(10, 10, 30, 30), rect(100, 10, 30, 30)], fill: "#800080", gradient: GRAD })] }), 0);
    const g = r.page.objects[0] as Extract<BoardObject, { kind: "group" }>;
    expect(g.kind).toBe("group");
    expect(g.children).toHaveLength(2);
    const grads = g.children.map((c) => (c as { gradient?: Gradient }).gradient);
    expect(grads[0]).toEqual({ ...GRAD, m: [2, 0, 0, 2, 20, 40] });
    expect(grads[1]).toEqual(grads[0]);
  });
  it("OH68 D15c : contour à trou → objets d'avant, sans gradient (T17)", () => {
    const r = pdfPageToBoard(page([], [], [], { paths: [path({ subpaths: [rect(10, 10, 200, 200), rect(50, 50, 40, 40)], fill: "#800080", gradient: GRAD })] }), 0);
    // T17 : le dégradé à trou devient une zone ; les objets d'avant, sans gradient, sont sa forme de remplacement (D19).
    expect(r.page.objects).toMatchObject([{ kind: "image", path: "zones/p1-z1.png" }]);
    const fb = r.zones[0]!.fallback;
    expect(fb).toHaveLength(2);
    expect(fb.every((c) => !("gradient" in c))).toBe(true);
  });
  it("OH68 D9 : rectangle pleine page à dégradé → backdrop images/p1-fond.svg, background = dernière couleur, aucune forme, svgs[0] commence par <svg", () => {
    const r = pdfPageToBoard(page([], [], [], { paths: [path({ subpaths: [rect(0, 0, 960, 540)], fill: "#800080", gradient: { ...GRAD, m: [960, 0, 0, 540, 0, 0] } })] }), 0);
    expect(r.page.backdrop).toBe("images/p1-fond.svg");
    expect(r.page.background).toBe("#0000ff");
    expect(r.page.objects).toEqual([]);
    expect(r.svgs).toHaveLength(1);
    expect(r.svgs[0]!.path).toBe("images/p1-fond.svg");
    expect(new TextDecoder().decode(r.svgs[0]!.bytes).startsWith("<svg")).toBe(true);
  });
  it("OH68 Review Focus 5 : deux dégradés pleine page → un seul backdrop, le second en forme", () => {
    const full = (order: number) => path({ order, subpaths: [rect(0, 0, 960, 540)], fill: "#800080", gradient: GRAD });
    const r = pdfPageToBoard(page([], [], [], { paths: [full(1), full(2)] }), 0);
    expect(r.page.backdrop).toBe("images/p1-fond.svg");
    expect(r.svgs).toHaveLength(1);
    expect(r.page.objects).toHaveLength(1);
    expect(r.page.objects[0]).toMatchObject({ kind: "shape", shape: "rect", gradient: { kind: "linear" } });
  });
  it("OH68 D28 : triangle à dégradé près du bout d'un trait : pas absorbé en flèche ; rect à motif pleine page : pas de fond plein", () => {
    const line = path({ order: 1, subpaths: [{ kind: "line", points: [100, 100, 200, 100], closed: false, box: [100, 100, 100, 0] }], stroke: "#000000", width: 1 });
    const tri = path({ order: 2, subpaths: [{ kind: "poly", points: [200, 95, 210, 100, 200, 105], closed: true, box: [200, 95, 10, 10] }], fill: "#000000", gradient: GRAD });
    const r = pdfPageToBoard(page([], [], [], { paths: [line, tri] }), 0);
    expect(r.page.objects.map((o) => (o.kind === "shape" ? o.shape : o.kind))).toEqual(["line", "polygon"]);
    expect(r.page.objects[1]).toHaveProperty("gradient");
    const pat = pdfPageToBoard(page([], [], [], { paths: [path({ subpaths: [rect(0, 0, 960, 540)], fill: "#ff8800", pattern: true })] }), 0);
    expect(pat.page.background).toBeNull();
    expect(pat.page.objects).toHaveLength(1);
  });
});

describe("OH68 : dégradés en bandes (D17)", () => {
  it("OH68 D17 : page à bandes → une forme à dégradé à la place des bandes, à leur rang", () => {
    const clip = { subpaths: [rect(100, 100, 320, 200)], rings: [[100, 100, 420, 100, 420, 300, 100, 300]], evenOdd: false, box: [100, 100, 320, 200] as const };
    const h2 = (v: number) => Math.round(v).toString(16).padStart(2, "0");
    const bands = Array.from({ length: 16 }, (_, k) => path({ op: 10 + k, order: 2 + k, subpaths: [rect(100 + 20 * k, 100, 20, 200)], fill: `#${h2(255 - 17 * k)}00${h2(17 * k)}`, width: 0, clip: [0] }));
    const before = path({ order: 1, subpaths: [rect(10, 10, 20, 20)], fill: "#00ff00" });
    const after = path({ order: 18, subpaths: [rect(500, 10, 20, 20)], fill: "#ffff00" });
    const r = pdfPageToBoard(page([], [], [], { paths: [before, ...bands, after], clipPaths: [clip], clips: 1 }), 0);
    expect(r.page.objects).toHaveLength(3);
    expect(r.page.objects[0]).toMatchObject({ kind: "shape", fill: "#00ff00" });
    expect(r.page.objects[1]).toMatchObject({ kind: "shape", shape: "rect", x0: 200, y0: 200, x1: 840, y1: 600, gradient: { kind: "linear" } });
    expect(r.page.objects[2]).toMatchObject({ kind: "shape", fill: "#ffff00" });
  });
  it("OH68 D17 : fond pleine page en rectangles emboîtés (LibreOffice) → backdrop, aucune bande posée", () => {
    const full = { subpaths: [rect(0, 0, 960, 540)], rings: [[0, 0, 960, 0, 960, 540, 0, 540]], evenOdd: false, box: [0, 0, 960, 540] as const };
    const h2 = (v: number) => Math.round(v).toString(16).padStart(2, "0");
    const n = 70;
    const bands = Array.from({ length: n }, (_, k) => path({ op: k, order: k, subpaths: [rect(0, 0, 960, (540 * (n - k)) / n)], fill: `#${h2(0x1f + ((0x9d - 0x1f) * k) / (n - 1))}${h2(0x38 + ((0xc3 - 0x38) * k) / (n - 1))}${h2(0x64 + ((0xe6 - 0x64) * k) / (n - 1))}`, width: 0, clip: [0] }));
    const r = pdfPageToBoard(page([], [], [], { paths: bands, clipPaths: [full], clips: 1 }), 0);
    expect(r.page.backdrop).toBe("images/p1-fond.svg");
    expect(r.page.objects).toEqual([]);
  });
});

describe("OH68 T15 : détourage à l'import (D10, D15, coupe 2 de D34)", () => {
  const square = { subpaths: [], rings: [[0, 0, 50, 0, 50, 50, 0, 50]], evenOdd: false, box: [0, 0, 50, 50] as const };
  it("OH68 D15 : rect coupé par un convexe → polygone coupé ; trait → morceaux ; texte jamais coupé", () => {
    const trait = { kind: "poly" as const, points: [-10, 10, 40, 10, 40, 80, 10, 80, 10, 20], closed: false, box: [-10, 10, 50, 70] as const };
    const r = pdfPageToBoard(
      page([item({ str: "Titre", x: 100, baseline: 140 })], [[0]], [{ lines: [0] }], {
        paths: [path({ order: 0, subpaths: [rect(25, 25, 50, 50)], fill: "#ff0000", clip: [0] }), path({ order: 1, subpaths: [trait], stroke: "#0000ff", clip: [0] })],
        clipPaths: [square],
        clips: 1,
      }),
      0,
    );
    const [shape, line] = r.page.objects;
    expect(shape).toMatchObject({ kind: "polygon", fill: "#ff0000" });
    const P = (shape as Extract<BoardObject, { kind: "polygon" }>).points;
    expect(Math.min(...P)).toBeCloseTo(50, 6);
    expect(Math.max(...P)).toBeCloseTo(100, 6);
    expect(line).toMatchObject({ kind: "group" });
    const pieces = (line as Extract<BoardObject, { kind: "group" }>).children;
    expect(pieces.map((o) => o.kind)).toEqual(["stroke", "stroke"]);
    expect(texts(r.page.objects).map((t) => t.spans.map((s) => s.text).join(""))).toEqual(["Titre"]);
  });
  it("OH68 D10 : image sous un cercle → objet image, pixels hors du contour à alpha 0, centre intact", () => {
    const n = 64;
    const ring = Array.from({ length: n }, (_, i) => [10 + 9 * Math.cos((2 * Math.PI * i) / n), 10 + 9 * Math.sin((2 * Math.PI * i) / n)]).flat();
    const disc = { subpaths: [], rings: [ring], evenOdd: false, box: [1, 1, 18, 18] as const };
    const im: PdfImage = { op: 0, order: 0, key: "img", matrix: [1, 0, 0, 1, 0, 0], pxw: 20, pxh: 20, channels: 3, data: new Uint8Array(20 * 20 * 3).fill(120), clip: [0] };
    const r = pdfPageToBoard(page([], [], [], { images: [im], clipPaths: [disc], clips: 1 }, 1920, 1080), 0); // échelle 1 : pas d'agrandissement
    expect(r.page.objects).toMatchObject([{ kind: "image", w: 20, h: 20 }]);
    const px = r.pixels[0]!;
    expect(px.channels).toBe(4);
    expect(px.data[3]).toBe(0);
    expect(Array.from(px.data.subarray(4 * (10 * 20 + 10), 4 * (10 * 20 + 10) + 4))).toEqual([120, 120, 120, 255]);
  });
  const imGrid = (): PdfImage => ({ op: 0, order: 0, key: "img", matrix: [1, 0, 0, 1, 0, 0], pxw: 20, pxh: 20, channels: 3, data: new Uint8Array(20 * 20 * 3).fill(120), clip: [0] });
  const ringOf = (cx: number, cy: number, r: number) => Array.from({ length: 64 }, (_, i) => [cx + r * Math.cos((2 * Math.PI * i) / 64), cy + r * Math.sin((2 * Math.PI * i) / 64)]).flat();
  const run = (ring: number[], box: readonly [number, number, number, number]) =>
    pdfPageToBoard(page([], [], [], { images: [imGrid()], clipPaths: [{ subpaths: [], rings: [ring], evenOdd: false, box }], clips: 1 }, 1920, 1080), 0);
  it("OH68 : triangle disjoint de l'image → aucune image posée", () => {
    const r = run([100, 100, 140, 100, 120, 140], [100, 100, 40, 40]);
    expect(r.page.objects).toEqual([]);
    expect(r.pixels).toEqual([]);
  });
  it("OH68 : ellipse disjointe de l'image → aucune image posée", () => {
    const ring = Array.from({ length: 64 }, (_, i) => [200 + 30 * Math.cos((2 * Math.PI * i) / 64), 100 + 10 * Math.sin((2 * Math.PI * i) / 64)]).flat();
    const r = run(ring, [170, 90, 60, 20]);
    expect(r.page.objects).toEqual([]);
  });
  it("OH68 : cercle qui recoupe l'image → image gardée", () => {
    const r = run(ringOf(22, 10, 9), [13, 1, 18, 18]);
    expect(r.page.objects).toMatchObject([{ kind: "image" }]);
  });
});

describe("pointes de flèche (P2-7)", () => {
  it("chaque contour plein n'est simplifié qu'une fois, quel que soit le nombre de traits", () => {
    let reads = 0;
    const blob = Array.from({ length: 8 }, (_, i) => [500 + 10 * Math.cos(i), 300 + 10 * Math.sin(i)]).flat();
    const sub = { kind: "poly" as const, closed: true, box: [490, 290, 20, 20] as const, get points() { reads++; return blob; } };
    const lines = Array.from({ length: 50 }, (_, i) => path({ subpaths: [{ kind: "line", points: [0, i, 100, i], closed: false, box: [0, i, 100, 0] }], stroke: "#000000" }));
    const count = (strokes: PdfPath[]): number => {
      reads = 0;
      pdfPageToBoard(page([], [], [], { paths: [path({ subpaths: [sub], fill: "#000000" }), ...strokes] }), 0);
      return reads;
    };
    expect(count(lines)).toBe(count(lines.slice(0, 1)));
  });
});
