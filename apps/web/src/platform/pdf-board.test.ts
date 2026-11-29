import * as pdfLib from "pdf-lib";
import { unzlibSync } from "fflate";
import { describe, expect, it } from "vitest";
import { DIAPOS, PARAGRAPHES, pdfDiapos, pdfParagraphes } from "../../../../scripts/essais/fabriques/pdf.mjs";
import { decodeBoardList, encodeBoardList, type BoardObject } from "./board-list";
import { encodeBoardImages, measuredLineHeight, pdfPageToBoard } from "./pdf-board";
import { validFont } from "../core/rich-text";
import { extractPdfPage, type PdfImage, type PdfjsObjectsPage, type PdfjsOps, type PdfPageObjects, type PdfPath, type PdfTextItem } from "./pdf-objects";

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
  return { w, h, items, lines: L, blocks: blocks.map((b) => ({ x: 0, y: 0, w: 0, h: 0, size: 20, lines: b.lines, align: b.align ?? "left" })), paths: [], images: [], clips: 0, unsupported: {}, ...extra };
}
const path = (o: Partial<PdfPath> & Pick<PdfPath, "subpaths">): PdfPath => ({ order: 0, fill: null, stroke: null, width: 1, fillAlpha: 1, strokeAlpha: 1, ...o });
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
    const im: PdfImage = { order: 1, key: "img_p1_1", matrix: [20, 0, 0, 15, 42, 99], pxw: 2, pxh: 1, channels: 3, data: Uint8Array.from([1, 2, 3, 4, 5, 6]) };
    const r = pdfPageToBoard(page([], [], [], { images: [im] }), 2);
    expect(r.page.objects[0]).toEqual({ kind: "image", m: [40, 0, 0, 30, 84, 198], x: 0, y: 0, w: 2, h: 1, path: "images/p3-img_p1_1.png" });
    const images = await encodeBoardImages(r.pixels);
    expect(images.map((i) => i.path)).toEqual(["images/p3-img_p1_1.png"]);
    expect([...images[0]!.bytes.subarray(1, 4)].map((c) => String.fromCharCode(c)).join("")).toBe("PNG");
    expect(unzlibSync(images[0]!.bytes.subarray(41, images[0]!.bytes.length - 16)).length).toBe(7);
  });
  it("Review Focus 2 (D11) : la même image dessinée deux fois → un seul PNG, deux images au même chemin", () => {
    const base: PdfImage = { order: 1, key: "img/1", matrix: [10, 0, 0, 10, 0, 0], pxw: 1, pxh: 1, channels: 4, data: Uint8Array.from([0, 0, 0, 255]) };
    const r = pdfPageToBoard(page([], [], [], { images: [base, { ...base, order: 2, matrix: [10, 0, 0, 10, 50, 0] }] }), 0);
    expect(r.pixels).toHaveLength(1);
    expect(r.page.objects.map((o) => (o.kind === "image" ? o.path : ""))).toEqual(["images/p1-img_1.png", "images/p1-img_1.png"]);
  });
  it("D13 : formes et images dans l'ordre du PDF, textes au-dessus", () => {
    const im: PdfImage = { order: 1, key: "a", matrix: [1, 0, 0, 1, 0, 0], pxw: 1, pxh: 1, channels: 1, data: Uint8Array.from([0]) };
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
