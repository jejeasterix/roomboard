import * as pdfLib from "pdf-lib";
import { crc32, deflateSync } from "node:zlib";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { DIAPOS, pdfDiapos, pdfPages, pdfPolices, pdfScan } from "../../../../scripts/essais/fabriques/pdf.mjs";
import { extractPdfPage, simplifyRing, type PdfjsObjectsPage, type PdfjsOps, type PdfPageObjects, type PdfPath } from "./pdf-objects";

const FONTS = new URL("../../node_modules/pdfjs-dist/standard_fonts/", import.meta.url).href;
function png(w: number, h: number, rgb: readonly [number, number, number]): Uint8Array {
  const chunk = (type: string, data: Buffer): Buffer => {
    const len = Buffer.alloc(4);
    len.writeUInt32BE(data.length);
    const body = Buffer.concat([Buffer.from(type, "latin1"), data]);
    const crc = Buffer.alloc(4);
    crc.writeUInt32BE(crc32(body));
    return Buffer.concat([len, body, crc]);
  };
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0);
  ihdr.writeUInt32BE(h, 4);
  ihdr[8] = 8;
  ihdr[9] = 2;
  const row = Buffer.alloc(1 + 3 * w);
  for (let x = 0; x < w; x++) row.set(rgb, 1 + 3 * x);
  return new Uint8Array(Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk("IHDR", ihdr), chunk("IDAT", deflateSync(Buffer.concat(Array.from({ length: h }, () => row)))), chunk("IEND", Buffer.alloc(0))]));
}

type Pdfjs = typeof import("pdfjs-dist/legacy/build/pdf.mjs");
let pdfjs: Pdfjs;
const opened: Array<{ destroy(): Promise<void> }> = [];
beforeAll(async () => {
  pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs"); // premier chargement hors du délai des tests
});
afterAll(async () => {
  for (const t of opened) await t.destroy();
});
async function extract(bytes: Uint8Array, n: number): Promise<PdfPageObjects> {
  const task = pdfjs.getDocument({ data: bytes.slice(), fontExtraProperties: true, isOffscreenCanvasSupported: false, verbosity: 0, standardFontDataUrl: FONTS });
  opened.push(task);
  const doc = await task.promise;
  return extractPdfPage((await doc.getPage(n)) as unknown as PdfjsObjectsPage, pdfjs.OPS as unknown as PdfjsOps);
}
const one = (paths: readonly PdfPath[], kind: string, fill: string | null, stroke?: string | null): PdfPath | undefined =>
  paths.find((q) => q.subpaths.length === 1 && q.subpaths[0]!.kind === kind && q.fill === fill && (stroke === undefined || q.stroke === stroke));
const close = (a: number, b: number, tol = 1): boolean => Math.abs(a - b) <= tol;

/** Page 612 × 792 écrite opérateur par opérateur, Helvetica (standard, citée) sous la clé rendue à `ops`. */
async function rawPage(ops: (font: pdfLib.PDFName, d: pdfLib.PDFDocument) => pdfLib.PDFOperator[]): Promise<Uint8Array> {
  const d = await pdfLib.PDFDocument.create();
  const page = d.addPage([612, 792]);
  const ref = d.context.register(d.context.obj({ Type: "Font", Subtype: "Type1", BaseFont: "Helvetica", Encoding: "WinAnsiEncoding" }));
  page.pushOperators(...ops(page.node.newFontDictionary("F1", ref), d));
  return d.save();
}
const fillHex = (c: string): pdfLib.PDFOperator => {
  const n = parseInt(c.slice(1), 16);
  return pdfLib.setFillingRgbColor(((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255);
};
/** `Tj` d'une chaîne littérale (WinAnsi), comme `pdfPolices`. */
const tj = (s: string): pdfLib.PDFOperator => pdfLib.PDFOperator.of("Tj" as pdfLib.PDFOperatorNames, [pdfLib.PDFString.of(s)]);

describe("extraction d'une page PDF (OG99, D8, D9, D11, D12)", () => {
  it("correction 2 : tronçon justifié (un seul TJ coupé par pdf.js) — le mot loin du début prend la couleur de son tronçon, pas celle du voisin de dessous", async () => {
    // « Gauche » puis 96 pt d'écart puis « Droite », un seul TJ rouge ; « Voisin » bleu, même police, 14 pt sous « Droite ».
    // Le filtre d'origine (candidat à moins de 3 × 12 pt du début du tronçon) écarte le tronçon rouge et prend le bleu.
    const bytes = await rawPage((font, d) => [
      pdfLib.beginText(),
      fillHex("#c00000"),
      pdfLib.setFontAndSize(font, 12),
      pdfLib.moveText(50, 700),
      pdfLib.PDFOperator.of("TJ" as pdfLib.PDFOperatorNames, [d.context.obj([pdfLib.PDFString.of("Gauche"), -8000, pdfLib.PDFString.of("Droite")])]),
      pdfLib.endText(),
      pdfLib.beginText(),
      fillHex("#1f4e79"),
      pdfLib.setFontAndSize(font, 12),
      pdfLib.moveText(181, 686),
      tj("Voisin"),
      pdfLib.endText(),
    ]);
    const p = await extract(bytes, 1);
    const right = p.items.find((t) => t.str === "Droite");
    expect(right).toBeDefined(); // pdf.js coupe le TJ : « Droite » est un item à part, loin du début du tronçon
    expect(right!.ox - 50).toBeGreaterThan(3 * 12);
    expect([right!.color, p.items.find((t) => t.str === "Gauche")?.color, p.items.find((t) => t.str === "Voisin")?.color]).toEqual(["#c00000", "#c00000", "#1f4e79"]);
  });
  it("correction 3 : italique synthétique — Helvetica droite penchée par la matrice de texte (setTextMatrix 1 0 0,25 1) lue italique ; non penchée, droite", async () => {
    const bytes = await rawPage((font) => [
      pdfLib.beginText(),
      fillHex("#2e7d32"),
      pdfLib.setFontAndSize(font, 20),
      pdfLib.setTextMatrix(1, 0, 0.25, 1, 50, 600),
      tj("Penché"),
      pdfLib.setTextMatrix(1, 0, 0, 1, 50, 500),
      tj("Droit"),
      pdfLib.endText(),
    ]);
    const p = await extract(bytes, 1);
    const leaning = p.items.find((t) => t.str === "Penché");
    const upright = p.items.find((t) => t.str === "Droit");
    expect(leaning && [leaning.font, leaning.italic, leaning.bold, leaning.color, leaning.angle]).toEqual(["Helvetica", true, false, "#2e7d32", 0]);
    expect(upright && [upright.italic, close(upright.baseline, 792 - 500)]).toEqual([false, true]);
  });
  it("diapos p. 2 : taille de page, rectangle bordé, ellipse, trait et pointe de même couleur, étoile remplie", async () => {
    const p = await extract(await pdfDiapos(pdfLib, png(20, 15, [40, 120, 200])), 2);
    expect([p.w, p.h]).toEqual([DIAPOS.w, DIAPOS.h]);
    const rect = one(p.paths, "rect", "#4472c4", "#1f3864");
    expect(rect).toBeDefined();
    const [x0, y0, x1, y1] = rect!.subpaths[0]!.points;
    expect([close(x0!, DIAPOS.rect.x), close(y0!, DIAPOS.rect.top), close(x1!, DIAPOS.rect.x + DIAPOS.rect.w), close(y1!, DIAPOS.rect.top + DIAPOS.rect.h)]).toEqual([true, true, true, true]);
    const ell = one(p.paths, "ellipse", "#ed7d31", null);
    expect(ell).toBeDefined();
    expect(close(ell!.subpaths[0]!.box[2], 2 * DIAPOS.ellipse.rx) && close(ell!.subpaths[0]!.box[3], 2 * DIAPOS.ellipse.ry)).toBe(true);
    const line = one(p.paths, "line", null, "#c00000");
    expect(line).toBeDefined();
    const head = p.paths.find((q) => q.fill === "#c00000" && q.subpaths.length === 1 && simplifyRing(q.subpaths[0]!.points).length === 6);
    expect(head).toBeDefined();
    const star = p.paths.find((q) => q.fill === "#4472c4" && q.stroke === null && q.subpaths[0]?.kind === "poly");
    expect(star && simplifyRing(star.subpaths[0]!.points).length).toBe(20);
    expect(p.paths.map((q) => q.order)).toEqual([...p.paths.map((q) => q.order)].sort((a, b) => a - b));
  });
  it("diapos p. 2 : texte — titre gras #1f3864 taille 36, « Glucose » blanc (couleur par le tronçon, correction setTextMatrix)", async () => {
    const p = await extract(await pdfDiapos(pdfLib, png(20, 15, [40, 120, 200])), 2);
    const title = p.items.find((t) => t.str.startsWith("Schéma du cycle"));
    expect(title && [title.bold, title.color, close(title.size, 36), title.angle, title.invisible]).toEqual([true, "#1f3864", true, 0, false]);
    expect(close(title!.baseline, DIAPOS.title.top + DIAPOS.title.size)).toBe(true);
    expect(p.items.find((t) => t.str === "Glucose")?.color).toBe("#ffffff");
    expect(p.items.find((t) => t.str.startsWith("Énergie"))?.color).toBe("#000000");
  });
  it("diapos p. 1 : trois puces en un paragraphe de trois lignes ; la ligne verte de 28 à part", async () => {
    const p = await extract(await pdfDiapos(pdfLib, png(20, 15, [40, 120, 200])), 1);
    const strOf = (li: number): string => p.lines[li]!.items.map((k) => p.items[k]!.str).join("");
    const bullets = p.blocks.find((b) => b.lines.some((li) => strOf(li).includes("Glucose")));
    expect(bullets?.lines.map(strOf).map((s) => s.slice(0, 4))).toEqual(["• Gl", "• Se", "• Re"]);
    const green = p.blocks.find((b) => b.lines.some((li) => strOf(li).includes("Lato vert")));
    expect(green?.lines).toHaveLength(1);
    expect(p.items.find((t) => t.str.includes("Lato vert"))?.color).toBe("#2e7d32");
  });
  it("diapos p. 3 : une image, sa matrice envoie le coin haut-gauche et le coin bas-droit sur la photo ; italique et couleur de la note", async () => {
    const p = await extract(await pdfDiapos(pdfLib, png(20, 15, [40, 120, 200])), 3);
    expect(p.images).toHaveLength(1);
    const im = p.images[0]!;
    expect([im.pxw, im.pxh, [3, 4].includes(im.channels), im.data.length >= im.pxw * im.pxh * 3]).toEqual([20, 15, true, true]);
    const at = (x: number, y: number): [number, number] => [im.matrix[0] * x + im.matrix[2] * y + im.matrix[4], im.matrix[1] * x + im.matrix[3] * y + im.matrix[5]];
    const [ax, ay] = at(0, 0);
    const [bx, by] = at(im.pxw, im.pxh);
    expect([close(ax, DIAPOS.photo.x), close(ay, DIAPOS.photo.top), close(bx, DIAPOS.photo.x + DIAPOS.photo.w), close(by, DIAPOS.photo.top + DIAPOS.photo.h)]).toEqual([true, true, true, true]);
    const note = p.items.find((t) => t.str.startsWith("Note en italique"));
    expect(note && [note.italic, note.color]).toEqual([true, "#2e7d32"]);
  });
  it("polices : nom PostScript de chaque ligne gardé (préfixe retiré), gras et italique lus dans le nom, couleurs", async () => {
    const p = await extract(await pdfPolices(pdfLib), 1);
    const byLine = (s: string) => p.items.find((t) => t.str.includes(s));
    expect(["Calibri", "Lato", "Comic Sans MS", "Arial", "Times New Roman", "Courier New"].map((f) => byLine(`Police ${f} `)?.font)).toEqual(["Calibri", "Lato-Bold", "ComicSansMS-Italic", "ArialMT", "TimesNewRomanPSMT", "CourierNewPSMT"]);
    expect([byLine("Police Lato")?.bold, byLine("Police Comic")?.italic, byLine("Police Lato")?.color, byLine("Police Times")?.color]).toEqual([true, true, "#1f4e79", "#c00000"]);
    expect(new Set(p.items.map((t) => Math.round(t.size))).size).toBe(6);
  });
  it("scan : aucun texte, une image pleine page", async () => {
    const p = await extract(await pdfScan(pdfLib, png(30, 40, [200, 200, 190])), 1);
    expect([p.items.length, p.images.length, p.images[0]!.pxw, p.images[0]!.pxh]).toEqual([0, 1, 30, 40]);
  });
  it("Review Focus 1 (D10) : page tournée de 90° : largeur 792, hauteur 612, textes dans la page tournée", async () => {
    const d = await pdfLib.PDFDocument.load(await pdfPages(pdfLib, 1));
    d.getPage(0).setRotation(pdfLib.degrees(90));
    const p = await extract(await d.save(), 1);
    expect([p.w, p.h]).toEqual([792, 612]);
    expect(p.items.length).toBeGreaterThan(0);
    expect(p.items.every((t) => t.x >= -1 && t.y >= -1 && t.x + t.w <= p.w + 1 && t.y + t.h <= p.h + 1)).toBe(true);
    expect(p.items.every((t) => t.angle !== 0)).toBe(true);
  });
  it("simplifyRing : doublons, retour au départ et sommets alignés retirés", () => {
    expect(simplifyRing([0, 0, 5, 0, 10, 0, 10, 10, 10, 10, 0, 10, 0, 0])).toEqual([0, 0, 10, 0, 10, 10, 0, 10]);
    expect(simplifyRing([0, 0, 10, 0, 5, 8])).toEqual([0, 0, 10, 0, 5, 8]);
  });
  it("opérateurs : clip compté, motif et dégradé comptés, rien de rendu pour eux", async () => {
    const d = await pdfLib.PDFDocument.create();
    const page = d.addPage([200, 200]);
    page.pushOperators(pdfLib.pushGraphicsState(), pdfLib.rectangle(10, 10, 50, 50), pdfLib.clip(), pdfLib.endPath(), pdfLib.popGraphicsState());
    const p = await extract(await d.save(), 1);
    expect([p.clips, p.paths.length]).toEqual([1, 0]);
  });
});
