import { describe, expect, it } from "vitest";
import { FONT_EQUIVALENTS, FONT_REPLACEMENTS, fontReplacedMessage, genreOfGeneric, pdfFontFamily, pickFont } from "./fonts";

describe("table des polices (OG99, D15)", () => {
  it("pdfFontFamily : préfixe ABCDEF+, graisse et style, MT/PS retirés, CamelCase séparé", () => {
    expect(pdfFontFamily("ABCDEF+TimesNewRomanPS-BoldMT")).toEqual({ family: "Times New Roman", genre: "serif" });
    expect(pdfFontFamily("Calibri-Bold")).toEqual({ family: "Calibri", genre: "sans" });
    expect(pdfFontFamily("ArialMT")).toEqual({ family: "Arial", genre: "sans" });
    expect(pdfFontFamily("Arial,Bold")).toEqual({ family: "Arial", genre: "sans" });
    expect(pdfFontFamily("CourierNewPSMT")).toEqual({ family: "Courier New", genre: "mono" });
    expect(pdfFontFamily("ComicSansMS-Italic")).toEqual({ family: "Comic Sans MS", genre: "sans" });
    expect(pdfFontFamily("Lato-Bold")).toEqual({ family: "Lato", genre: "sans" });
    expect(pdfFontFamily("Helvetica-Oblique")).toEqual({ family: "Helvetica", genre: "sans" });
    expect(pdfFontFamily("ArialNarrow")).toEqual({ family: "Arial Narrow", genre: "sans" });
    expect(pdfFontFamily("NimbusMonoPS-Regular")).toEqual({ family: "Nimbus Mono PS", genre: "mono" });
    expect(pdfFontFamily("DejaVuSans-Bold")).toEqual({ family: "DejaVu Sans", genre: "sans" });
    expect(pdfFontFamily("XYZABC+MyriadPro-Regular")).toEqual({ family: "Myriad Pro", genre: null });
  });
  it("genreOfGeneric : repli de pdf.js → genre ; inconnu → null", () => {
    expect([genreOfGeneric("sans-serif"), genreOfGeneric("serif"), genreOfGeneric("monospace"), genreOfGeneric("cursive"), genreOfGeneric(null)]).toEqual(["sans", "serif", "mono", null, null]);
  });
  it("équivalents de même largeur (D15)", () => {
    expect(FONT_EQUIVALENTS.get("Calibri")).toEqual(["Carlito"]);
    expect(FONT_EQUIVALENTS.get("Cambria")).toEqual(["Caladea"]);
    expect(FONT_EQUIVALENTS.get("Arial")).toEqual(["Liberation Sans", "Arimo"]);
    expect(FONT_EQUIVALENTS.get("Helvetica")).toEqual(["Liberation Sans", "Arimo"]);
    expect(FONT_EQUIVALENTS.get("Times New Roman")).toEqual(["Liberation Serif", "Tinos"]);
    expect(FONT_EQUIVALENTS.get("Times")).toEqual(["Liberation Serif", "Tinos"]);
    expect(FONT_EQUIVALENTS.get("Courier New")).toEqual(["Liberation Mono", "Cousine"]);
    expect(FONT_EQUIVALENTS.get("Courier")).toEqual(["Liberation Mono", "Cousine"]);
    expect(FONT_EQUIVALENTS.get("Arial Narrow")).toEqual(["Liberation Sans Narrow"]);
    expect(Object.keys(FONT_REPLACEMENTS).sort()).toEqual(["mono", "sans", "serif"]);
  });
});

describe("pickFont (OG99, D16)", () => {
  const only = (...fs: string[]) => (f: string): boolean => fs.includes(f);
  it("police du PDF installée : gardée, rien de remplacé", () => {
    expect(pickFont("Lato", "sans", only("Lato"))).toEqual({ font: "Lato", same: true, replaced: false });
  });
  it("sinon le premier équivalent installé, de même largeur", () => {
    expect(pickFont("Calibri", "sans", only("Carlito", "Liberation Sans"))).toEqual({ font: "Carlito", same: true, replaced: true });
    expect(pickFont("Times New Roman", "serif", only("Tinos"))).toEqual({ font: "Tinos", same: true, replaced: true });
  });
  it("sinon le premier remplaçant de son genre installé", () => {
    expect(pickFont("Calibri", "sans", only("Liberation Sans"))).toEqual({ font: "Liberation Sans", same: false, replaced: true });
    expect(pickFont("Comic Sans MS", "sans", only("DejaVu Sans"))).toEqual({ font: "DejaVu Sans", same: false, replaced: true });
    expect(pickFont("Courier New", "mono", only("DejaVu Sans Mono"))).toEqual({ font: "DejaVu Sans Mono", same: false, replaced: true });
  });
  it("sinon aucune police (défaut) ; genre inconnu : pas de remplaçant de genre", () => {
    expect(pickFont("Myriad Pro", null, only("Arial"))).toEqual({ font: null, same: false, replaced: true });
    expect(pickFont("Lato", "sans", () => false)).toEqual({ font: null, same: false, replaced: true });
  });
});

describe("fontReplacedMessage (OG99, D17)", () => {
  it("libellés mot pour mot", () => {
    expect(fontReplacedMessage("Calibri", "Carlito", true)).toBe("Police Calibri absente : remplacée par Carlito, de même largeur.");
    expect(fontReplacedMessage("Lato", "Liberation Sans", false)).toBe("Police Lato absente : remplacée par Liberation Sans.");
    expect(fontReplacedMessage("Myriad Pro", null, false)).toBe("Police Myriad Pro absente : remplacée par la police par défaut.");
  });
});
