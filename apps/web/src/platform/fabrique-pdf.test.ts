import * as pdfLib from "pdf-lib";
import { crc32, deflateSync } from "node:zlib";
import { PDFDict, PDFDocument, PDFName, PDFStream, StandardFonts } from "pdf-lib";
import { describe, expect, it } from "vitest";
import { DIAPOS, pdfDense, pdfDiapos, pdfPages, pdfPolices, pdfScan, readPdf } from "../../../../scripts/essais/fabriques/pdf.mjs";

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
