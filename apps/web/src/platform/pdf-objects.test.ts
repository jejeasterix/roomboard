import * as pdfLib from "pdf-lib";
import { crc32, deflateSync } from "node:zlib";
import { fileURLToPath } from "node:url";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { DEGRADES, DIAPOS, pdfDegrades, pdfDiapos, pdfPages, pdfPolices, pdfScan } from "../../../../scripts/essais/fabriques/pdf.mjs";
import { colorAt } from "../core/gradient";
import { extractPdfPage, gradientOfIr, paintCodes, simplifyRing, type PdfjsObjectsPage, type PdfjsOps, type PdfPageObjects, type PdfPath } from "./pdf-objects";

// Chemin réel : sous Node, pdf.js lit les polices avec `fs` et ne sait pas lire une URL `file://`.
const FONTS = fileURLToPath(new URL("../../node_modules/pdfjs-dist/standard_fonts/", import.meta.url));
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
  const layers = await doc.getOptionalContentConfig();
  return extractPdfPage((await doc.getPage(n)) as unknown as PdfjsObjectsPage, pdfjs.OPS as unknown as PdfjsOps, (group) => layers.isVisible(group));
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

describe("OH68 : pile de détourage et peintures (T8, D1a, D21)", () => {
  const degrades = (): Promise<Uint8Array> => pdfDegrades(pdfLib, png(20, 20, [40, 120, 200]));
  /** Point (u, v) de l'espace du dégradé mis dans la page par `m`. */
  const onPage = (m: readonly number[], u: number, v: number): [number, number] => [m[0]! * u + m[2]! * v + m[4]!, m[1]! * u + m[3]! * v + m[5]!];
  const round = (v: readonly number[]): number[] => v.map((x) => Math.round(x * 100) / 100);
  const rgb = (c: string): number[] => [1, 3, 5].map((k) => parseInt(c.slice(k, k + 2), 16));
  const op = (name: string, ...args: Array<number | pdfLib.PDFName>): pdfLib.PDFOperator =>
    pdfLib.PDFOperator.of(name as pdfLib.PDFOperatorNames, args.map((a) => (typeof a === "number" ? pdfLib.PDFNumber.of(a) : a)));

  it("OH68 : total, edges, codes (T17)", async () => {
    const d = await pdfLib.PDFDocument.create();
    const pg = d.addPage([612, 792]);
    const G = d.context.register(d.context.flateStream("0.5 g 0 0 612 792 re f", { Type: "XObject", Subtype: "Form", BBox: [0, 0, 612, 792], Group: { S: "Transparency", CS: "DeviceRGB" } }));
    pg.node.newExtGState("GS1", d.context.obj({ Type: "ExtGState", SMask: d.context.obj({ Type: "Mask", S: "Luminosity", G }) }));
    pg.pushOperators(op("q"), op("gs", pdfLib.PDFName.of("GS1")), op("rg", 1, 0, 0), op("re", 10, 10, 100, 100), op("f"), op("Q"), op("rg", 0, 0, 1), op("re", 200, 200, 50, 50), op("f"));
    const p = await extract(await d.save(), 1);
    expect(p.total).toBeGreaterThan(0);
    expect(p.edges).toHaveLength(2);
    expect(p.codes?.pathPaints.length).toBeGreaterThan(0);
  });
  it("OH68 : détourage par texte (D15d) : mode 7, pile mise à jour à ET, anneau = boîte du tronçon", async () => {
    const d = await pdfLib.PDFDocument.create();
    const pg = d.addPage([612, 792]);
    const font = await d.embedFont(pdfLib.StandardFonts.Helvetica);
    const F1 = pg.node.newFontDictionary("F1", font.ref);
    pg.pushOperators(
      op("q"), op("BT"), op("Tf", F1, 24), op("Tr", 7), op("Td", 100, 700), pdfLib.PDFOperator.of("Tj" as pdfLib.PDFOperatorNames, [font.encodeText("Hello")]), op("ET"),
      op("rg", 1, 0, 0), op("re", 50, 600, 300, 150), op("f"), op("Q"),
    );
    const p = await extract(await d.save(), 1);
    const k = p.clipPaths.findIndex((c) => c.text !== undefined);
    expect(k).toBeGreaterThanOrEqual(0);
    const c = p.clipPaths[k]!;
    expect(c.text!.map((i) => p.items[i]!.str).join("")).toContain("Hello");
    expect(c.rings).toHaveLength(1);
    expect(c.rings[0]).toHaveLength(8);
    expect(p.paths.at(-1)!.clip).toContain(k);
  });
  it("OH68 p1 : rectangle à motif de dégradé : gradient linéaire, m en repère page, couleurs #ff0000 → #0000ff, fill = couleur du milieu", async () => {
    const p = await extract(await degrades(), 1);
    const [x, , w] = DEGRADES.rect;
    const q = p.paths.find((s) => s.gradient?.kind === "linear");
    expect(q).toBeDefined();
    const g = q!.gradient!;
    expect([q!.subpaths[0]?.kind, q!.pattern, g.stops[0]?.color, g.stops.at(-1)?.color]).toEqual(["rect", undefined, "#ff0000", "#0000ff"]);
    // Motif sans /Matrix, sur la page : axe (x, 0) → (x + w, 0) de l'espace PDF, donc y = hauteur en repère haut-gauche.
    expect(round([...onPage(g.m, g.x0, g.y0), ...onPage(g.m, g.x1, g.y1)])).toEqual([x, DEGRADES.h, x + w, DEGRADES.h]);
    expect(q!.fill).toBe(colorAt(g, 0.5));
    const [r, gg, b] = rgb(q!.fill!);
    expect([Math.abs(r! - 128) <= 2, gg, Math.abs(b! - 128) <= 2]).toEqual([true, 0, true]);
  });

  it("OH68 p1 : sh radial sous un cercle : un chemin dont les sous-chemins sont le cercle (ellipse), gradient radial", async () => {
    const p = await extract(await degrades(), 1);
    const { cx, cy, r } = DEGRADES.disc;
    const q = p.paths.find((s) => s.gradient?.kind === "radial");
    expect(q && [q.subpaths.length, q.subpaths[0]!.kind, q.clip, q.stroke]).toEqual([1, "ellipse", [0], null]);
    expect(q!.subpaths[0]!.box.map(Math.round)).toEqual([cx - r, DEGRADES.h - cy - r, 2 * r, 2 * r]);
    const g = q!.gradient!;
    expect(round([...onPage(g.m, g.x1, g.y1), g.r1 * Math.hypot(g.m[0], g.m[1])])).toEqual([cx, DEGRADES.h - cy, r]);
    expect([g.stops[0]?.color, q!.fill === colorAt(g, 0.5), p.unsupported.shading, p.clips]).toEqual(["#ffffff", true, 1, 1]);
  });

  it("OH68 p2 : motif pavé : pattern: true, fill = #ff8800 (première couleur du motif)", async () => {
    const p = await extract(await degrades(), 2);
    const q = p.paths.find((s) => s.pattern === true);
    expect(q && [q.fill, q.gradient, q.subpaths[0]!.kind]).toEqual(["#ff8800", undefined, "rect"]);
    expect(p.unsupported.pattern).toBe(1);
  });

  it("OH68 p3 : image : clip = [0], clipPaths[0] un anneau fermé, boîte du cercle ; clips === 1 gardé", async () => {
    const p = await extract(await degrades(), 3);
    const [px, py, pw, ph] = DEGRADES.photo;
    expect([p.images.length, p.images[0]?.clip, p.clipPaths.length, p.clips]).toEqual([1, [0], 1, 1]);
    const c = p.clipPaths[0]!;
    expect([c.evenOdd, c.rings.length, c.subpaths.length, c.subpaths[0]?.kind]).toEqual([false, 1, 1, "ellipse"]);
    expect(c.box.map(Math.round)).toEqual([px, DEGRADES.h - py - ph, pw, ph]);
    const ring = c.rings[0]!;
    const n = ring.length;
    // Anneau fermé sans point de retour ; aplati à 0,25 unité de page : bien plus fin que 8 pas par quart de cercle.
    expect([Math.hypot(ring[0]! - ring[n - 2]!, ring[1]! - ring[n - 1]!) > 0.01, n / 2 > 4 * 8]).toEqual([true, true]);
    const ccx = px + pw / 2;
    const ccy = DEGRADES.h - py - ph / 2;
    for (let i = 0; i < n; i += 2) expect(Math.abs(Math.hypot(ring[i]! - ccx, ring[i + 1]! - ccy) - pw / 2)).toBeLessThan(0.5);
  });

  it("OH68 p4 : W* : evenOdd vrai, deux anneaux", async () => {
    const p = await extract(await degrades(), 4);
    const [lx, ly, lw, lh] = DEGRADES.logo;
    expect([p.images[0]?.clip, p.clipPaths.length, p.clipPaths[0]?.evenOdd, p.clipPaths[0]?.rings.map((r) => r.length)]).toEqual([[0], 1, true, [8, 8]]);
    expect(p.clipPaths[0]!.box.map(Math.round)).toEqual([lx, DEGRADES.h - ly - lh, lw, lh]);
  });

  it("OH68 D21 : motif de dégradé dans une forme XObject : matrice composée avec la base de la forme", async () => {
    const d = await pdfLib.PDFDocument.create();
    const fn = d.context.obj({ FunctionType: 2, Domain: [0, 1], C0: [1, 0, 0], C1: [0, 0, 1], N: 1 });
    const sh = d.context.register(d.context.obj({ ShadingType: 2, ColorSpace: "DeviceRGB", Coords: [0, 0, 100, 0], Function: fn, Extend: [true, true] }));
    const pat = d.context.register(d.context.obj({ Type: "Pattern", PatternType: 2, Shading: sh, Matrix: [1, 0, 0, 1, 5, 0] }));
    // Page 1 : forme de /Matrix [2 0 0 2 10 20] posée sous `1 0 0 1 30 40 cm`, et un `cm` dans la forme avant la peinture.
    const form = d.context.register(d.context.flateStream("q 1 0 0 1 50 0 cm /Pattern cs /P1 scn 0 0 100 100 re f Q", { Type: "XObject", Subtype: "Form", BBox: [0, 0, 300, 300], Matrix: [2, 0, 0, 2, 10, 20], Resources: { Pattern: { P1: pat } } }));
    const p1 = d.addPage([612, 792]);
    p1.node.Resources()!.set(pdfLib.PDFName.of("XObject"), d.context.obj({ X1: form }));
    p1.pushOperators(op("q"), op("cm", 1, 0, 0, 1, 30, 40), op("Do", pdfLib.PDFName.of("X1")), op("Q"));
    // Page 2 : même motif sur la page, sous un `cm` : la base est l'identité de la page, jamais le CTM.
    const p2 = d.addPage([612, 792]);
    p2.node.Resources()!.set(pdfLib.PDFName.of("Pattern"), d.context.obj({ P1: pat }));
    p2.pushOperators(op("q"), op("cm", 1, 0, 0, 1, 0, 100), op("cs", pdfLib.PDFName.of("Pattern")), op("scn", pdfLib.PDFName.of("P1")), op("re", 0, 0, 100, 100), op("f"), op("Q"));
    const bytes = await d.save();
    const inForm = (await extract(bytes, 1)).paths.find((s) => s.gradient !== undefined);
    const onPageOnly = (await extract(bytes, 2)).paths.find((s) => s.gradient !== undefined);
    // Motif → base de la forme (Matrix puis cm de la page : x' = 2x + 40, y' = 2y + 60) → page haut-gauche (y = 792 − y).
    // Avec le CTM courant (cm de la forme compris), e vaudrait 150 ; sans la base de la forme, [1, 0, 0, -1, 5, 792].
    expect(inForm && round(inForm.gradient!.m)).toEqual([2, 0, 0, -2, 50, 732]);
    // Avec le CTM courant, f vaudrait 692.
    expect(onPageOnly && round(onPageOnly.gradient!.m)).toEqual([1, 0, 0, -1, 5, 792]);
  });

  it("OH68 : save / restore rendent la pile ; op = indice de l'opération dans fnArray", async () => {
    const bytes = await rawPage(() => [
      pdfLib.pushGraphicsState(), pdfLib.rectangle(10, 10, 300, 300), pdfLib.clip(), pdfLib.endPath(),
      pdfLib.pushGraphicsState(), pdfLib.rectangle(20, 20, 100, 100), pdfLib.clipEvenOdd(), pdfLib.endPath(),
      fillHex("#ff0000"), pdfLib.rectangle(30, 30, 10, 10), pdfLib.fill(),
      pdfLib.popGraphicsState(),
      fillHex("#00ff00"), pdfLib.rectangle(40, 40, 10, 10), pdfLib.fill(),
      pdfLib.popGraphicsState(),
      fillHex("#0000ff"), pdfLib.rectangle(50, 50, 10, 10), pdfLib.fill(),
    ]);
    const task = pdfjs.getDocument({ data: bytes.slice(), isOffscreenCanvasSupported: false, verbosity: 0, standardFontDataUrl: FONTS });
    opened.push(task);
    const pg = (await (await task.promise).getPage(1)) as unknown as PdfjsObjectsPage;
    const OPS = pdfjs.OPS as unknown as PdfjsOps;
    const p = await extractPdfPage(pg, OPS);
    const { fnArray } = await pg.getOperatorList();
    const byFill = (c: string): PdfPath | undefined => p.paths.find((s) => s.fill === c);
    expect(["#ff0000", "#00ff00", "#0000ff"].map((c) => byFill(c)?.clip)).toEqual([[0, 1], [0], undefined]);
    expect([p.clipPaths.length, p.clipPaths.map((c) => c.evenOdd), p.clips]).toEqual([2, [false, true], 2]);
    expect(p.paths.map((s) => fnArray[s.op])).toEqual(p.paths.map(() => OPS.constructPath));
    expect(new Set(p.paths.map((s) => s.op)).size).toBe(3);
    const codes = paintCodes(OPS);
    expect([codes.path, codes.pathPaints.includes(OPS.fill!), codes.pathPaints.includes(OPS.stroke!), codes.pathPaints.includes(OPS.endPath!)]).toEqual([OPS.constructPath, true, true, false]);
    expect(["paintImageXObject", "paintInlineImageXObject", "paintImageMaskXObject", "shadingFill", "showText", "showSpacedText", "nextLineShowText", "nextLineSetSpacingShowText", "paintSolidColorImageMask"].every((k) => codes.paints.includes(OPS[k]!))).toBe(true);
    expect(codes.paints.includes(OPS.constructPath!)).toBe(false);
  });

  it("OH68 : arrêts « transparent » et non hexadécimaux retirés ; plus de 32 arrêts réduits", () => {
    const I = [1, 0, 0, 1, 0, 0] as const;
    const axial = (stops: unknown[]): unknown => ["RadialAxial", "axial", null, stops, [0, 0], [100, 0], null, null];
    const g = gradientOfIr(axial([[0, "transparent"], [0.001, "#ff0000"], [0.5, "rgb(0, 255, 0)"], [0.999, "#0000ff"], [1, "transparent"]]), I);
    expect(g && [g.kind, g.m, [g.x0, g.y0, g.x1, g.y1], g.stops]).toEqual(["linear", [...I], [0, 0, 100, 0], [{ offset: 0.001, color: "#ff0000" }, { offset: 0.999, color: "#0000ff" }]]);
    // Offsets bornés à [0, 1] et rendus croissants.
    expect(gradientOfIr(axial([[-0.2, "#ff0000"], [0.6, "#00ff00"], [0.4, "#0000ff"], [1.3, "#ffffff"]]), I)?.stops.map((s) => s.offset)).toEqual([0, 0.6, 0.6, 1]);
    const many = Array.from({ length: 40 }, (_, i) => [i / 39, i % 2 === 1 ? "#000000" : "#ffffff"]);
    const r = gradientOfIr(["RadialAxial", "radial", null, many, [10, 20], [30, 40], 0, 50], I);
    expect(r && [r.kind, r.x0, r.y0, r.r0, r.x1, r.y1, r.r1, r.stops.length >= 2 && r.stops.length <= 32]).toEqual(["radial", 10, 20, 0, 30, 40, 50, true]);
    const single = gradientOfIr(axial([[0.3, "#123456"]]), I);
    expect(single?.stops.map((s) => s.color)).toEqual(["#123456", "#123456"]);
    expect([gradientOfIr(axial([[0, "transparent"], [1, "red"]]), I), gradientOfIr(["Mesh", 4, null], I), gradientOfIr(null, I)]).toEqual([null, null, null]);
  });
});

describe("OJ42 : image déjà décodée par le navigateur (cadre `bitmap` de pdf.js)", () => {
  const OPS = { paintImageXObject: 85 } as unknown as PdfjsOps;
  const pageWith = (img: unknown, reads = 1): PdfjsObjectsPage => ({
    getViewport: () => ({ width: 100, height: 100, transform: [1, 0, 0, -1, 0, 100] }),
    getTextContent: async () => ({ items: [], styles: {} }),
    getOperatorList: async () => ({ fnArray: Array(reads).fill(85), argsArray: Array(reads).fill(["img_1"]) }),
    objs: { has: () => true, get: () => img },
    commonObjs: { has: () => false, get: () => null },
  }) as unknown as PdfjsObjectsPage;
  const g = globalThis as Record<string, unknown>;
  const saved = g.OffscreenCanvas;
  afterAll(() => {
    g.OffscreenCanvas = saved;
  });
  const canvasOf = (rgba: Uint8ClampedArray): void => {
    g.OffscreenCanvas = class {
      getContext = () => ({ drawImage: () => undefined, getImageData: () => ({ data: rgba }) });
      convertToBlob = async () => new Blob([Uint8Array.from([137, 80, 78, 71])]);
    };
  };
  it("pixels opaques : RVB, PNG écrit à la demande par le navigateur ; le cadre reste à pdf.js (jamais fermé ici)", async () => {
    canvasOf(Uint8ClampedArray.from([1, 2, 3, 255, 4, 5, 6, 255]));
    let closed = 0;
    const r = await extractPdfPage(pageWith({ width: 2, height: 1, bitmap: { close: () => closed++ } }), OPS);
    expect(r.images).toHaveLength(1);
    expect([r.images[0]!.pxw, r.images[0]!.pxh, r.images[0]!.channels, [...r.images[0]!.data]]).toEqual([2, 1, 3, [1, 2, 3, 4, 5, 6]]);
    expect([...(await r.images[0]!.png!())!]).toEqual([137, 80, 78, 71]);
    expect(closed).toBe(0);
  });
  it("la même image peinte deux fois (pdf.js rend le même cadre à chaque lecture) : deux images", async () => {
    canvasOf(Uint8ClampedArray.from([1, 2, 3, 255]));
    const r = await extractPdfPage(pageWith({ width: 1, height: 1, bitmap: {} }, 2), OPS);
    expect(r.images.map((i) => [...i.data])).toEqual([[1, 2, 3], [1, 2, 3]]);
    expect(r.unsupported.imageWithoutData).toBeUndefined();
  });
  it("PNG refusé par le navigateur : undefined (l'appelant écrit alors le PNG lui-même)", async () => {
    g.OffscreenCanvas = class {
      getContext = () => ({ drawImage: () => undefined, getImageData: () => ({ data: Uint8ClampedArray.from([1, 2, 3, 255]) }) });
      convertToBlob = async () => {
        throw new Error("refusé");
      };
    };
    const r = await extractPdfPage(pageWith({ width: 1, height: 1, bitmap: {} }), OPS);
    expect(await r.images[0]!.png!()).toBeUndefined();
  });
  it("pixel translucide : RVBA gardé, sans PNG du navigateur", async () => {
    canvasOf(Uint8ClampedArray.from([1, 2, 3, 128]));
    const r = await extractPdfPage(pageWith({ width: 1, height: 1, bitmap: {} }), OPS);
    expect([r.images[0]!.channels, [...r.images[0]!.data], r.images[0]!.png]).toEqual([4, [1, 2, 3, 128], undefined]);
  });
  it("image de plus de 4 millions de pixels : pixels lus, PNG laissé à `encodePng` (mémoire)", async () => {
    g.OffscreenCanvas = class {
      getContext = () => ({ drawImage: () => undefined, getImageData: () => ({ data: new Uint8ClampedArray(2001 * 2001 * 4).fill(255) }) });
    };
    const r = await extractPdfPage(pageWith({ width: 2001, height: 2001, bitmap: {} }), OPS);
    expect([r.images[0]!.channels, r.images[0]!.png]).toEqual([3, undefined]);
  });
  it("toile illisible : image écartée et comptée, aucune exception", async () => {
    g.OffscreenCanvas = class {
      getContext = () => {
        throw new Error("toile refusée");
      };
    };
    const r = await extractPdfPage(pageWith({ width: 2, height: 1, bitmap: {} }), OPS);
    expect([r.images.length, r.unsupported.imageWithoutData]).toEqual([0, 1]);
  });
});

describe("OS5 : résultats faux de l'import modifiable (revue OR90, P2-2 à P2-6)", () => {
  const visible = (p: PdfPageObjects): string[] => p.items.filter((t) => !t.invisible && t.str.trim() !== "").map((t) => t.str);
  const save = pdfLib.pushGraphicsState;
  const restore = pdfLib.popGraphicsState;
  const text = (font: pdfLib.PDFName, x: number, y: number, s: string): pdfLib.PDFOperator[] => [pdfLib.beginText(), pdfLib.setFontAndSize(font, 12), pdfLib.setTextMatrix(1, 0, 0, 1, x, y), tj(s), pdfLib.endText()];

  it("P2-2 : peinture sans chemin : ignorée, la suite est extraite", async () => {
    const bytes = await rawPage(() => [pdfLib.fill(), fillHex("#ff0000"), pdfLib.rectangle(30, 30, 10, 10), pdfLib.fill()]);
    expect((await extract(bytes, 1)).paths.map((q) => q.fill)).toEqual(["#ff0000"]);
  });

  it("P2-3, D11 : image 1 bit (/ImageMask) posée, peinte de la couleur de remplissage", async () => {
    const bytes = await rawPage((_f, d) => {
      const im = d.context.register(d.context.flateStream(new Uint8Array(8).fill(0x0f), { Type: "XObject", Subtype: "Image", Width: 8, Height: 8, ImageMask: true, BitsPerComponent: 1 }));
      return [fillHex("#ff0000"), save(), pdfLib.concatTransformationMatrix(80, 0, 0, 80, 100, 100), pdfLib.drawObject(d.getPage(0).node.newXObject("Im", im)), restore()];
    });
    const [im, ...rest] = (await extract(bytes, 1)).images;
    expect([im?.pxw, im?.pxh, im?.channels, rest.length]).toEqual([8, 8, 4, 0]);
    expect([Array.from(im!.data.subarray(0, 4)), Array.from(im!.data.subarray(28, 32))]).toEqual([[255, 0, 0, 255], [255, 0, 0, 0]]);
  });

  it("P2-4 : 3 Tr, police et couleur posés entre q et Q ne débordent pas sur le texte qui suit", async () => {
    const bytes = await rawPage((font) => [
      pdfLib.beginText(), pdfLib.setFontAndSize(font, 12), pdfLib.endText(),
      save(), pdfLib.beginText(), pdfLib.setFontAndSize(font, 30), pdfLib.setTextRenderingMode(pdfLib.TextRenderingMode.Invisible), pdfLib.setTextMatrix(1, 0, 0, 1, 72, 700), tj("cache"), pdfLib.endText(), restore(),
      fillHex("#ff0000"), pdfLib.beginText(), pdfLib.setTextMatrix(1, 0, 0, 1, 72, 650), tj("visible"), pdfLib.endText(),
    ]);
    const p = await extract(bytes, 1);
    expect(visible(p)).toEqual(["visible"]);
    expect(p.items.find((t) => t.str === "visible")).toMatchObject({ size: 12, color: "#ff0000" });
  });

  it("P2-5 : champs de formulaire : cadre au Rect du champ, valeur saisie lue ; l'annotation suivante repart de l'état initial", async () => {
    const d = await pdfLib.PDFDocument.create();
    const page = d.addPage([612, 792]);
    page.drawText("Nom :", { x: 260, y: 510, size: 12 });
    for (const [k, y] of [500, 300].entries()) {
      const f = d.getForm().createTextField(`champ${k}`);
      f.setText(k === 0 ? "Bonjour" : "Au revoir");
      f.addToPage(page, { x: 300, y, width: 200, height: 30, borderWidth: 1, borderColor: pdfLib.rgb(1, 0, 0), textColor: pdfLib.rgb(0, 0, 1) });
    }
    const p = await extract(await d.save(), 1);
    const frames = p.paths.filter((q) => q.stroke === "#ff0000").map((q) => q.subpaths[0]!.box.map(Math.round));
    expect(frames.map((b) => [Math.abs(b[0]! - 300) <= 1, Math.abs(b[1]! - 262) <= 1 || Math.abs(b[1]! - 462) <= 1])).toEqual([[true, true], [true, true]]);
    expect(visible(p).sort()).toEqual(["Au revoir", "Bonjour", "Nom :"]);
    // La valeur saisie est un texte à part, pas la suite de « Nom : ».
    expect(p.lines.map((l) => l.items.map((k) => p.items[k]!.str).join("")).sort()).toEqual(["Au revoir", "Bonjour", "Nom :"]);
    const value = p.items.find((t) => t.str === "Bonjour")!;
    expect(value.color).toBe("#0000ff");
    expect([value.x > 300 && value.x < 310, value.y > 262 && value.y + value.h < 292 + 6]).toEqual([true, true]);
  });

  it("P2-6 : calque masqué : ni forme, ni image, ni texte ; un texte visible au même endroit reste", async () => {
    const d = await pdfLib.PDFDocument.create();
    const page = d.addPage([612, 792]);
    const layer = (Name: string): pdfLib.PDFRef => d.context.register(d.context.obj({ Type: "OCG", Name: pdfLib.PDFString.of(Name) }));
    const [off, on] = [layer("Corrigé"), layer("Énoncé")];
    d.catalog.set(pdfLib.PDFName.of("OCProperties"), d.context.obj({ OCGs: [off, on], D: { OFF: [off], Order: [off, on] } }));
    const font = page.node.newFontDictionary("F1", d.context.register(d.context.obj({ Type: "Font", Subtype: "Type1", BaseFont: "Helvetica", Encoding: "WinAnsiEncoding" })));
    const mask = d.context.register(d.context.flateStream(new Uint8Array(8), { Type: "XObject", Subtype: "Image", Width: 8, Height: 8, ImageMask: true, BitsPerComponent: 1 }));
    const im = page.node.newXObject("Im", mask);
    page.node.Resources()!.set(pdfLib.PDFName.of("Properties"), d.context.obj({ MC0: off, MC1: on }));
    const inLayer = (mc: string, ops: pdfLib.PDFOperator[]): pdfLib.PDFOperator[] => [
      pdfLib.PDFOperator.of("BDC" as pdfLib.PDFOperatorNames, [pdfLib.PDFName.of("OC"), pdfLib.PDFName.of(mc)]), ...ops, pdfLib.endMarkedContent(),
    ];
    page.pushOperators(
      ...inLayer("MC0", [
        fillHex("#ff0000"), pdfLib.rectangle(30, 30, 10, 10), pdfLib.fill(), ...text(font, 72, 700, "42"),
        save(), pdfLib.concatTransformationMatrix(80, 0, 0, 80, 100, 100), pdfLib.drawObject(im), restore(),
        pdfLib.PDFOperator.of("BMC" as pdfLib.PDFOperatorNames, [pdfLib.PDFName.of("Span")]), ...text(font, 72, 600, "secret"), pdfLib.endMarkedContent(),
      ]),
      ...inLayer("MC1", [fillHex("#0000ff"), pdfLib.rectangle(60, 30, 10, 10), pdfLib.fill(), ...text(font, 72, 700, "....")]),
      ...text(font, 72, 500, "hors calque"),
    );
    const p = await extract(await d.save(), 1);
    expect(p.paths.map((q) => q.fill)).toEqual(["#0000ff"]);
    expect(p.images.length).toBe(0);
    expect(visible(p)).toEqual(["....", "hors calque"]);
  });

  it("P2-6 : même texte, même place sur deux calques : le visible reste, quel que soit l'ordre", async () => {
    for (const [first, second, shown] of [["Exercice 1", "Exercice 1", 1], ["Exercice 1", "Exercice 1", 0], ["4", "42", 1], ["Exercice 1 : corrige", "Exercice 1", 1]] as const) {
      const d = await pdfLib.PDFDocument.create();
      const page = d.addPage([612, 792]);
      const groups = ["A", "B"].map((n) => d.context.register(d.context.obj({ Type: "OCG", Name: pdfLib.PDFString.of(n) })));
      d.catalog.set(pdfLib.PDFName.of("OCProperties"), d.context.obj({ OCGs: groups, D: { OFF: [groups[1 - shown]!] } }));
      const font = page.node.newFontDictionary("F1", d.context.register(d.context.obj({ Type: "Font", Subtype: "Type1", BaseFont: "Helvetica", Encoding: "WinAnsiEncoding" })));
      page.node.Resources()!.set(pdfLib.PDFName.of("Properties"), d.context.obj({ MC0: groups[0]!, MC1: groups[1]! }));
      page.pushOperators(...[first, second].flatMap((t, k) => [pdfLib.PDFOperator.of("BDC" as pdfLib.PDFOperatorNames, [pdfLib.PDFName.of("OC"), pdfLib.PDFName.of(`MC${k}`)]), ...text(font, 72, 700, t), pdfLib.endMarkedContent()]));
      expect(visible(await extract(await d.save(), 1)), `${first} | ${second}`).toEqual([[first, second][shown]]);
    }
  });

  it.each([0, 0.01, 3])("P2-6 : calque masqué d'un seul tenant dessiné d'abord, décalé de %s pt, visible en TJ coupé : rien n'est perdu", async (shift) => {
    const d = await pdfLib.PDFDocument.create();
    const page = d.addPage([612, 792]);
    const groups = ["A", "B"].map((n) => d.context.register(d.context.obj({ Type: "OCG", Name: pdfLib.PDFString.of(n) })));
    d.catalog.set(pdfLib.PDFName.of("OCProperties"), d.context.obj({ OCGs: groups, D: { OFF: [groups[0]!] } }));
    const font = page.node.newFontDictionary("F1", d.context.register(d.context.obj({ Type: "Font", Subtype: "Type1", BaseFont: "Helvetica", Encoding: "WinAnsiEncoding" })));
    page.node.Resources()!.set(pdfLib.PDFName.of("Properties"), d.context.obj({ MC0: groups[0]!, MC1: groups[1]! }));
    const cut = d.context.obj([pdfLib.PDFString.of("Exercice"), -900, pdfLib.PDFString.of("1")]) as pdfLib.PDFArray;
    const inLayer = (mc: string, x: number, show: pdfLib.PDFOperator): pdfLib.PDFOperator[] => [
      pdfLib.PDFOperator.of("BDC" as pdfLib.PDFOperatorNames, [pdfLib.PDFName.of("OC"), pdfLib.PDFName.of(mc)]),
      pdfLib.beginText(), pdfLib.setFontAndSize(font, 12), pdfLib.setTextMatrix(1, 0, 0, 1, x, 700), show, pdfLib.endText(), pdfLib.endMarkedContent(),
    ];
    page.pushOperators(...inLayer("MC0", 72 + shift, tj("Exercice 1")), ...inLayer("MC1", 72, pdfLib.PDFOperator.of("TJ" as pdfLib.PDFOperatorNames, [cut])));
    expect(visible(await extract(await d.save(), 1))).toEqual(["Exercice", "1"]);
  });

  // « 42 » commence à 57,6 pt en Courier (pdf.js coupe à l'espace), à 51,36 pt en Helvetica (un seul morceau).
  it.each([["Courier", 129.6], ["Helvetica", 123.36]])("P2-6 : %s, texte masqué dessiné après, sur un mot du texte visible : toujours masqué", async (BaseFont, x) => {
    const d = await pdfLib.PDFDocument.create();
    const page = d.addPage([612, 792]);
    const off = d.context.register(d.context.obj({ Type: "OCG", Name: pdfLib.PDFString.of("A") }));
    d.catalog.set(pdfLib.PDFName.of("OCProperties"), d.context.obj({ OCGs: [off], D: { OFF: [off] } }));
    const font = page.node.newFontDictionary("F1", d.context.register(d.context.obj({ Type: "Font", Subtype: "Type1", BaseFont, Encoding: "WinAnsiEncoding" })));
    page.node.Resources()!.set(pdfLib.PDFName.of("Properties"), d.context.obj({ MC0: off }));
    page.pushOperators(
      ...text(font, 72, 700, "Reponse 42"),
      pdfLib.PDFOperator.of("BDC" as pdfLib.PDFOperatorNames, [pdfLib.PDFName.of("OC"), pdfLib.PDFName.of("MC0")]), ...text(font, x, 700, "42"), pdfLib.endMarkedContent(),
    );
    expect(visible(await extract(await d.save(), 1))).toEqual(["Reponse 42"]);
  });

  it.each([["masqué d'abord", 0, ["42"]], ["visible d'abord", 1, ["Reponse 42 cm"]]] as const)("P2-6 : ligne de deux Tj réunie par pdf.js, « 42 » sur l'autre calque (%s) : chacun garde le sien", async (_n, order, shown) => {
    const d = await pdfLib.PDFDocument.create();
    const page = d.addPage([612, 792]);
    const off = d.context.register(d.context.obj({ Type: "OCG", Name: pdfLib.PDFString.of("A") }));
    d.catalog.set(pdfLib.PDFName.of("OCProperties"), d.context.obj({ OCGs: [off], D: { OFF: [off] } }));
    const font = page.node.newFontDictionary("F1", d.context.register(d.context.obj({ Type: "Font", Subtype: "Type1", BaseFont: "Helvetica", Encoding: "WinAnsiEncoding" })));
    page.node.Resources()!.set(pdfLib.PDFName.of("Properties"), d.context.obj({ MC0: off }));
    const line = [pdfLib.beginText(), pdfLib.setFontAndSize(font, 12), pdfLib.setTextMatrix(1, 0, 0, 1, 72, 700), tj("Reponse 42 "), tj("cm"), pdfLib.endText()];
    const alone = text(font, 123.36, 700, "42");
    const hidden = (ops: pdfLib.PDFOperator[]): pdfLib.PDFOperator[] => [pdfLib.PDFOperator.of("BDC" as pdfLib.PDFOperatorNames, [pdfLib.PDFName.of("OC"), pdfLib.PDFName.of("MC0")]), ...ops, pdfLib.endMarkedContent()];
    page.pushOperators(...(order === 0 ? [...hidden(line), ...alone] : [...line, ...hidden(alone)]));
    expect(visible(await extract(await d.save(), 1))).toEqual(shown);
  });

  it.each([["masqué d'abord", 0], ["visible d'abord", 1]] as const)("OS18 : TJ coupé puis réuni, « 42 » sur l'autre calque (%s) : chacun garde le sien", async (_n, order) => {
    const d = await pdfLib.PDFDocument.create();
    const page = d.addPage([612, 792]);
    const off = d.context.register(d.context.obj({ Type: "OCG", Name: pdfLib.PDFString.of("A") }));
    d.catalog.set(pdfLib.PDFName.of("OCProperties"), d.context.obj({ OCGs: [off], D: { OFF: [off] } }));
    const font = page.node.newFontDictionary("F1", d.context.register(d.context.obj({ Type: "Font", Subtype: "Type1", BaseFont: "Helvetica", Encoding: "WinAnsiEncoding" })));
    page.node.Resources()!.set(pdfLib.PDFName.of("Properties"), d.context.obj({ MC0: off }));
    const split = pdfLib.PDFOperator.of("TJ" as pdfLib.PDFOperatorNames, [d.context.obj([pdfLib.PDFString.of("Nom"), -1000, pdfLib.PDFString.of("Reponse 42 ")])]);
    const line = [pdfLib.beginText(), pdfLib.setFontAndSize(font, 12), pdfLib.setTextMatrix(1, 0, 0, 1, 72, 700), split, tj("cm"), pdfLib.endText()];
    const hidden = (ops: pdfLib.PDFOperator[]): pdfLib.PDFOperator[] => [pdfLib.PDFOperator.of("BDC" as pdfLib.PDFOperatorNames, [pdfLib.PDFName.of("OC"), pdfLib.PDFName.of("MC0")]), ...ops, pdfLib.endMarkedContent()];
    const alone = text(font, 160.69, 700, "42");
    page.pushOperators(...(order === 0 ? [...hidden(line), ...alone] : [...line, ...hidden(alone)]));
    const shown = visible(await extract(await d.save(), 1));
    expect(shown.filter((s) => s.trim() === "42")).toHaveLength(order === 0 ? 1 : 0);
  });

  it("P2-5 : coche ZapfDingbats du texte de la page lue « ✔ »", async () => {
    const d = await pdfLib.PDFDocument.create();
    const page = d.addPage([612, 792]);
    const font = page.node.newFontDictionary("F1", d.context.register(d.context.obj({ Type: "Font", Subtype: "Type1", BaseFont: "ZapfDingbats" })));
    page.pushOperators(...text(font, 72, 700, "4%H"));
    expect(visible(await extract(await d.save(), 1))).toEqual(["✔☎★"]);
  });

  it("P2-5 : annotation : pas d'espace pour un écart de plus de 1,2 em, ni en double", async () => {
    const d = await pdfLib.PDFDocument.create();
    const page = d.addPage([612, 792]);
    const annot = (Rect: number[], content: string): void => {
      const N = d.context.register(d.context.stream(content, { Type: "XObject", Subtype: "Form", BBox: [0, 0, 400, 20], Resources: { Font: { F: { Type: "Font", Subtype: "Type1", BaseFont: "Helvetica" } } } }));
      page.node.addAnnot(d.context.register(d.context.obj({ Type: "Annot", Subtype: "Stamp", Rect, F: 4, AP: { N } })));
    };
    annot([100, 700, 500, 720], "BT /F 12 Tf 4 4 Td (Nom) Tj 200 0 Td (Paul) Tj ET");
    annot([100, 600, 500, 620], "BT /F 12 Tf 4 4 Td [(Bon) -400 ( jour)] TJ ET");
    annot([100, 500, 500, 520], "BT /F 12 Tf 4 4 Td (Le ) Tj 24 0 Td (soir) Tj ET");
    annot([100, 400, 500, 420], "BT /F 12 Tf 4 4 Td (Bon ) Tj [-400 (jour)] TJ ET");
    expect(visible(await extract(await d.save(), 1))).toEqual(["Nom", "Paul", "Bon jour", "Le ", "soir", "Bon jour"]);
  });

  it("P2-5 : case cochée en ZapfDingbats lue « ✔ » ; mots écartés sans espace écrite : séparés", async () => {
    const d = await pdfLib.PDFDocument.create();
    const page = d.addPage([612, 792]);
    const annot = (Rect: number[], content: string, BaseFont: string): void => {
      const N = d.context.register(d.context.stream(content, { Type: "XObject", Subtype: "Form", BBox: [0, 0, 200, 20], Resources: { Font: { F: { Type: "Font", Subtype: "Type1", BaseFont } } } }));
      page.node.addAnnot(d.context.register(d.context.obj({ Type: "Annot", Subtype: "Stamp", Rect, F: 4, AP: { N } })));
    };
    annot([100, 700, 300, 720], "BT /F 12 Tf 4 4 Td (4) Tj ET", "ZapfDingbats");
    annot([100, 600, 300, 620], "BT /F 12 Tf 4 4 Td [(Bon) -400 (jour)] TJ 60 0 Td (Paul) Tj ET", "Helvetica");
    const p = await extract(await d.save(), 1);
    expect(p.lines.map((l) => l.items.map((k) => p.items[k]!.str).join(""))).toEqual(["✔", "Bon jour Paul"]);
  });

  it("P2-3 : même masque posé deux fois : une seule clé d'image", async () => {
    const bytes = await rawPage((_f, d) => {
      const im = d.context.register(d.context.flateStream(new Uint8Array(8), { Type: "XObject", Subtype: "Image", Width: 8, Height: 8, ImageMask: true, BitsPerComponent: 1 }));
      const name = d.getPage(0).node.newXObject("Im", im);
      return [100, 300].flatMap((x) => [save(), pdfLib.concatTransformationMatrix(80, 0, 0, 80, x, 100), pdfLib.drawObject(name), restore()]);
    });
    const keys = (await extract(bytes, 1)).images.map((i) => i.key);
    expect([keys.length, new Set(keys).size]).toEqual([2, 1]);
  });
});

describe("simplifyRing sur un très long tracé (P2-7)", () => {
  it("une passe : sommets alignés retirés sans repartir du début", () => {
    const n = 60_000;
    const pts: number[] = [];
    for (let i = 0; i < n; i++) pts.push(1000 * Math.cos((Math.PI * i) / n), 1000 * Math.sin((Math.PI * i) / n));
    for (let i = 0; i <= n; i++) pts.push(-1000 + (2000 * i) / n, -5);
    const t0 = performance.now();
    const out = simplifyRing(pts);
    expect(performance.now() - t0).toBeLessThan(1000);
    expect(out.length / 2).toBeLessThanOrEqual(n + 3);
  });
  it("le raccord : sommets alignés au départ et à la fin retirés aussi", () => {
    expect(simplifyRing([5, 0, 10, 0, 10, 10, 0, 10, 0, 0, 2, 0])).toEqual([10, 0, 10, 10, 0, 10, 0, 0]);
  });
});

describe("très longue ligne de texte", () => {
  it("200 000 tronçons sur une ligne : boîte calculée sans déborder la pile", async () => {
    const items = Array.from({ length: 200_000 }, (_, i) => ({ str: "a", fontName: "F1", transform: [10, 0, 0, 10, 2 * i, 100], width: 1, height: 10 }));
    const none = { has: () => false, get: () => null };
    const page: PdfjsObjectsPage = {
      getViewport: () => ({ width: 400_000, height: 792, transform: [1, 0, 0, -1, 0, 792] }),
      getTextContent: () => Promise.resolve({ items, styles: {} }),
      getOperatorList: () => Promise.resolve({ fnArray: [], argsArray: [] }),
      objs: none,
      commonObjs: none,
    };
    const p = await extractPdfPage(page, {});
    expect(p.lines.map((l) => [l.x, l.w, l.size, l.items.length])).toEqual([[0, 399_999, 10, 200_000]]);
  }, 30_000); // 1,2 s au calme ; la suite complète chargée dépasse les 5 s par défaut.
});
