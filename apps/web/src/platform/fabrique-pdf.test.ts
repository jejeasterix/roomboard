import * as pdfLib from "pdf-lib";
import { crc32, deflateSync } from "node:zlib";
import { PDFDict, PDFDocument, PDFName, PDFStream, StandardFonts } from "pdf-lib";
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { DEGRADES, DIAPOS, pdfDegrades, pdfDense, pdfDiapos, pdfPages, pdfPolices, POLICES_LARGEURS, pdfPolicesLargeurs, pdfScan, readPdf } from "../../../../scripts/essais/fabriques/pdf.mjs";
import { extractPdfPage, type PdfjsObjectsPage, type PdfjsOps } from "./pdf-objects";
import { ttfFace } from "../../../../scripts/essais/fabriques/ttf.mjs";

const FONTS = new URL("../../node_modules/pdfjs-dist/standard_fonts/", import.meta.url).href;

describe("fabriques PDF (cli-lot3, D43)", () => {
  it("fabriques PDF — pdfPages : 3 pages 612 × 792 ; readPdf : 3 pages, « RoomBoard page i » sur la page i, aucune superposition, tampon non détaché", async () => {
    const bytes = await pdfPages({ PDFDocument, StandardFonts });
    const size = bytes.byteLength;
    const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
    const r = await readPdf(bytes, { pdfjs, PDFDocument, PDFName, PDFDict, PDFStream, standardFontDataUrl: FONTS });
    expect(r.pages).toBe(3);
    expect(r.texts.map((t, i) => t.includes(`RoomBoard page ${i + 1}`))).toEqual([true, true, true]);
    expect(r.overlays).toEqual([[], [], []]);
    expect(bytes.byteLength).toBe(size);
    expect((await PDFDocument.load(bytes)).getPage(0).getSize()).toEqual({ width: 612, height: 792 });
  });
  it("fabriques PDF — pdfPages(lib, 501, « P ») : 501 pages, libellé donné", async () => {
    const bytes = await pdfPages({ PDFDocument, StandardFonts }, 501, "P");
    expect((await PDFDocument.load(bytes)).getPageCount()).toBe(501);
    const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
    const one = await pdfPages({ PDFDocument, StandardFonts }, 1, "P");
    expect((await readPdf(one, { pdfjs, PDFDocument, PDFName, PDFDict, PDFStream, standardFontDataUrl: FONTS })).texts[0]).toContain("P 1");
  });
});

/** PNG RVB 8 bits `w × h` d'une seule couleur (essai seulement). */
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
  const raw = Buffer.concat(Array.from({ length: h }, () => row));
  return new Uint8Array(Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk("IHDR", ihdr), chunk("IDAT", deflateSync(raw)), chunk("IEND", Buffer.alloc(0))]));
}
const libs = async () => ({ pdfjs: await import("pdfjs-dist/legacy/build/pdf.mjs"), PDFDocument, PDFName, PDFDict, PDFStream, standardFontDataUrl: FONTS });

describe("fabriques PDF d'OG99 (D27)", () => {
  it("pdfDiapos : 4 pages 792 × 445,5, un titre par page, la photo en page 3 seule", async () => {
    const bytes = await pdfDiapos(pdfLib, png(200, 150, [40, 120, 200]));
    const doc = await PDFDocument.load(bytes);
    expect(doc.getPageCount()).toBe(4);
    expect(doc.getPage(0).getSize()).toEqual({ width: DIAPOS.w, height: DIAPOS.h });
    const r = await readPdf(bytes, await libs());
    expect(r.texts.map((t, i) => t.includes(["La respiration cellulaire", "Schéma du cycle", "Photo et légende", "Tableau des échanges"][i]!))).toEqual([true, true, true, true]);
    expect(r.texts[2]).toContain("Note en italique vert.");
    expect(r.overlays.map((o) => o.includes("/Image"))).toEqual([false, false, true, false]);
  });
  it("pdfPolices : six polices citées par leur nom, aucune incluse (ni FontFile ni FontFile2)", async () => {
    const bytes = await pdfPolices(pdfLib);
    const page = (await PDFDocument.load(bytes)).getPage(0);
    const fonts = page.node.Resources()!.lookup(PDFName.of("Font"), PDFDict);
    const dicts = fonts.keys().map((k) => fonts.lookup(k, PDFDict));
    expect(dicts.map((d) => String(d.get(PDFName.of("BaseFont"))))).toEqual(["/Calibri", "/Lato-Bold", "/ComicSansMS-Italic", "/ArialMT", "/TimesNewRomanPSMT", "/CourierNewPSMT"]);
    expect(dicts.every((d) => d.get(PDFName.of("FontDescriptor")) === undefined)).toBe(true);
    const r = await readPdf(bytes, await libs());
    expect(r.texts[0]).toContain("Police Calibri");
    expect(r.texts[0]).toContain("Police Courier New");
  });
  it("pdfScan : une page, aucun texte, une image", async () => {
    const bytes = await pdfScan(pdfLib, png(30, 40, [200, 200, 190]));
    const r = await readPdf(bytes, await libs());
    expect([r.pages, r.texts[0], r.overlays[0]]).toEqual([1, "", ["/Image"]]);
  });
  it("pdfDense : une page 612 × 792, 60 lignes de texte sur deux colonnes", async () => {
    const bytes = await pdfDense(pdfLib);
    expect((await PDFDocument.load(bytes)).getPage(0).getSize()).toEqual({ width: 612, height: 792 });
    const r = await readPdf(bytes, await libs());
    expect((r.texts[0]!.match(/texte dense de la page/g) ?? []).length).toBe(60);
    expect(r.texts[0]).toContain("Colonne 2, ligne 30");
  });
});


describe("OH1 T12 : pdfPolicesLargeurs", () => {
  it("OH1 (D38, D27 a) : pdfPolicesLargeurs : Widths des faces livrées, aucune police incluse ; ligne Calibri : largeur pdf.js = avances Carlito à 0,5 % ; en Liberation Sans elle dépasse la boîte d'OG99 d'au moins 3 %", async () => {
    const read = (f: string) => new Uint8Array(readFileSync(new URL(`../../public/fonts/${f}`, import.meta.url)));
    const faces = Object.fromEntries(POLICES_LARGEURS.map((f) => [f.fichier, read(f.fichier)]));
    const bytes = await pdfPolicesLargeurs(pdfLib, faces);
    const page = (await PDFDocument.load(bytes)).getPage(0);
    const fonts = page.node.Resources()!.lookup(PDFName.of("Font"), PDFDict);
    const dicts = fonts.keys().map((k) => fonts.lookup(k, PDFDict));
    expect(dicts.map((d) => String(d.get(PDFName.of("BaseFont"))))).toEqual(POLICES_LARGEURS.map((f) => `/${f.base}`));
    for (const d of dicts) {
      expect(d.get(PDFName.of("Widths"))).toBeDefined();
      const fd = d.lookup(PDFName.of("FontDescriptor"), PDFDict);
      expect([fd.get(PDFName.of("FontFile")), fd.get(PDFName.of("FontFile2")), fd.get(PDFName.of("FontFile3"))]).toEqual([undefined, undefined, undefined]);
    }
    const cal = POLICES_LARGEURS.find((f) => f.family === "Calibri")!;
    const sum = (b: Uint8Array, text: string, size: number) => {
      const t = ttfFace(b);
      return ([...text].reduce((s, c) => s + t.advance(c.codePointAt(0)!), 0) * size) / t.unitsPerEm;
    };
    const carlito = sum(faces[cal.fichier]!, cal.text, cal.size);
    const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
    const task = pdfjs.getDocument({ data: new Uint8Array(bytes), verbosity: 0, standardFontDataUrl: FONTS });
    const doc = await task.promise;
    const items = (await (await doc.getPage(1)).getTextContent()).items.filter((it): it is { str: string; width: number } & typeof it => "str" in it);
    const line = items.find((it) => it.str === cal.text)!;
    expect(Math.abs(line.width / carlito - 1)).toBeLessThan(0.005);
    const liberation = sum(read("liberation/LiberationSans-Regular.ttf"), cal.text, cal.size);
    expect(liberation).toBeGreaterThanOrEqual(1.03 * (1.06 * carlito + cal.size));
    await task.destroy();
  });
});

describe("OH68 pdfDegrades (T1)", () => {
  it("OH68 pdfDegrades : 4 pages, dégradé, motif et deux détourages lus par pdf.js", async () => {
    const bytes = await pdfDegrades(pdfLib, png(64, 64, [200, 80, 40]));
    const doc = await PDFDocument.load(bytes);
    expect(doc.getPageCount()).toBe(4);
    expect(doc.getPage(0).getSize()).toEqual({ width: DEGRADES.w, height: DEGRADES.h });
    const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
    const task = pdfjs.getDocument({ data: bytes.slice(), fontExtraProperties: true, isOffscreenCanvasSupported: false, verbosity: 0, standardFontDataUrl: FONTS });
    const pdf = await task.promise;
    const page = async (n: number) => extractPdfPage((await pdf.getPage(n)) as unknown as PdfjsObjectsPage, pdfjs.OPS as unknown as PdfjsOps);
    const [p1, p2, p3, p4] = [await page(1), await page(2), await page(3), await page(4)];
    expect(p1.unsupported["pattern"]).toBeGreaterThanOrEqual(1);
    expect(p1.unsupported["shading"]).toBeGreaterThanOrEqual(1);
    expect(p2.unsupported["pattern"]).toBeGreaterThanOrEqual(1);
    for (const p of [p3, p4]) {
      expect(p.clips).toBeGreaterThanOrEqual(1);
      expect(p.images.length).toBe(1);
    }
    await task.destroy();
  });
});
