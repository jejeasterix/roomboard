import { describe, expect, it } from "vitest";
import { FONT_EQUIVALENTS, FONT_REPLACEMENTS, fontNotices, fontReplacedMessage, fontStack, genreOfGeneric, isShipped, pdfFontFamily, pickFont, SHIPPED_FACES, shippedFace } from "./fonts";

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

const F = '"Atkinson Hyperlegible", system-ui, sans-serif';

describe("faces livrées et pile CSS (OH1, D5, D10, D19)", () => {
  it("SHIPPED_FACES : 26 faces, 7 familles, fichiers uniques sous carlito, caladea, liberation, gelasio, comic-relief", () => {
    expect(SHIPPED_FACES).toHaveLength(26);
    expect(new Set(SHIPPED_FACES.map((f) => f.file)).size).toBe(26);
    expect([...new Set(SHIPPED_FACES.map((f) => f.family))]).toEqual(["Carlito", "Caladea", "Liberation Sans", "Liberation Serif", "Liberation Mono", "Gelasio", "Comic Relief"]);
    expect(SHIPPED_FACES.filter((f) => f.family === "Comic Relief").map((f) => [f.bold, f.italic, f.file])).toEqual([[false, false, "comic-relief/ComicRelief-Regular.ttf"], [true, false, "comic-relief/ComicRelief-Bold.ttf"]]);
    expect(SHIPPED_FACES.find((f) => f.family === "Liberation Mono" && f.bold && f.italic)?.file).toBe("liberation/LiberationMono-BoldItalic.ttf");
  });
  it("équivalents ajoutés (D5) : Comic Sans MS → Comic Relief, Georgia → Gelasio ; table d'OG99 intacte", () => {
    expect(FONT_EQUIVALENTS.get("Comic Sans MS")).toEqual(["Comic Relief"]);
    expect(FONT_EQUIVALENTS.get("Georgia")).toEqual(["Gelasio"]);
    expect(FONT_EQUIVALENTS.get("Calibri")).toEqual(["Carlito"]);
    expect(pdfFontFamily("ComicRelief-Bold")).toEqual({ family: "Comic Relief", genre: "sans" });
    expect(pdfFontFamily("Gelasio-Italic")).toEqual({ family: "Gelasio", genre: "serif" });
  });
  it("fontStack : une ligne par équivalence, le repli de l'appelant, générique de Georgia et Courier New", () => {
    expect(fontStack("Calibri", F)).toBe(`"Calibri", "Carlito", ${F}`);
    expect(fontStack("Cambria", F)).toBe(`"Cambria", "Caladea", ${F}`);
    expect(fontStack("Arial", F)).toBe(`"Arial", "Liberation Sans", "Arimo", ${F}`);
    expect(fontStack("Helvetica", F)).toBe(`"Helvetica", "Liberation Sans", "Arimo", ${F}`);
    expect(fontStack("Times New Roman", F)).toBe(`"Times New Roman", "Liberation Serif", "Tinos", ${F}`);
    expect(fontStack("Times", F)).toBe(`"Times", "Liberation Serif", "Tinos", ${F}`);
    expect(fontStack("Courier New", F)).toBe('"Courier New", "Liberation Mono", "Cousine", monospace');
    expect(fontStack("Courier", F)).toBe(`"Courier", "Liberation Mono", "Cousine", ${F}`);
    expect(fontStack("Comic Sans MS", F)).toBe(`"Comic Sans MS", "Comic Relief", ${F}`);
    expect(fontStack("Georgia", F)).toBe('"Georgia", "Gelasio", serif');
    expect(fontStack("Arial Narrow", F)).toBe(`"Arial Narrow", "Liberation Sans Narrow", ${F}`);
    expect(fontStack("Carlito", F)).toBe(`"Carlito", ${F}`);
    expect(fontStack("Myriad Pro", F)).toBe(`"Myriad Pro", ${F}`);
  });
  it.each([...FONT_EQUIVALENTS.entries()])("équivalence %s : fontStack, shippedFace et fontNotices la suivent (D15, D19)", (name, equivalents) => {
    const tail = name === "Georgia" ? "serif" : name === "Courier New" ? "monospace" : F;
    expect(fontStack(name, F)).toBe([`"${name}"`, ...equivalents.map((e) => `"${e}"`), tail].join(", "));
    const shipped = equivalents.find((e) => isShipped(e));
    expect(shippedFace({ family: name, bold: false, italic: false })?.family ?? null).toBe(shipped ?? null);
    expect(fontNotices([name], (f) => isShipped(f))).toEqual([
      shipped === undefined ? `Police ${name} absente : remplacée par la police par défaut.` : `Police ${name} absente : remplacée par ${shipped}, de même largeur.`,
    ]);
  });
  it("fontStack : un générique CSS reçu comme famille reste un mot-clé, sans guillemets (Review Focus 1)", () => {
    expect(fontStack("serif", F)).toBe(`serif, ${F}`);
    expect(fontStack(" Sans-Serif ", F)).toBe(`Sans-Serif, ${F}`);
    expect(fontStack("monospace", F)).toBe(`monospace, ${F}`);
  });
  it("fontStack : clé sans casse ni espaces, guillemets et barres retirés, nom vide → repli seul (Review Focus 1, 2)", () => {
    expect(fontStack(" calibri ", F)).toBe(`"calibri", "Carlito", ${F}`);
    expect(fontStack("comic sans ms", F)).toBe(`"comic sans ms", "Comic Relief", ${F}`);
    expect(fontStack('"Bad\\Name"', F)).toBe(`"BadName", ${F}`);
    expect(fontStack("   ", F)).toBe(F);
  });
  it("isShipped et shippedFace : face exacte, italique absent → droite (H1-8), famille ou équivalent, sinon null", () => {
    expect([isShipped("Carlito"), isShipped("carlito"), isShipped("Liberation Sans"), isShipped("Calibri"), isShipped("Liberation Sans Narrow"), isShipped("")]).toEqual([true, true, true, false, false, false]);
    expect(shippedFace({ family: "Calibri", bold: false, italic: false })).toEqual({ family: "Carlito", bold: false, italic: false, file: "carlito/Carlito-Regular.ttf" });
    expect(shippedFace({ family: "Calibri", bold: true, italic: true })?.file).toBe("carlito/Carlito-BoldItalic.ttf");
    expect(shippedFace({ family: "Cambria", bold: true, italic: false })?.file).toBe("caladea/Caladea-Bold.ttf");
    expect(shippedFace({ family: "helvetica", bold: false, italic: false })?.file).toBe("liberation/LiberationSans-Regular.ttf");
    expect(shippedFace({ family: "Times New Roman", bold: false, italic: true })?.file).toBe("liberation/LiberationSerif-Italic.ttf");
    expect(shippedFace({ family: "Courier New", bold: true, italic: false })?.file).toBe("liberation/LiberationMono-Bold.ttf");
    expect(shippedFace({ family: "Georgia", bold: false, italic: true })?.file).toBe("gelasio/Gelasio-Italic.ttf");
    expect(shippedFace({ family: "Comic Sans MS", bold: false, italic: true })?.file).toBe("comic-relief/ComicRelief-Regular.ttf");
    expect(shippedFace({ family: "Comic Sans MS", bold: true, italic: true })?.file).toBe("comic-relief/ComicRelief-Bold.ttf");
    expect(shippedFace({ family: "Carlito", bold: true, italic: false })?.file).toBe("carlito/Carlito-Bold.ttf");
    for (const family of ["Arial Narrow", "Verdana", "Myriad Pro", "", "sans-serif"]) expect(shippedFace({ family, bold: false, italic: false }), family).toBeNull();
  });
  it("fontNotices : une ligne par famille non disponible, équivalent disponible ou police par défaut ; doublons, génériques et vides ignorés", () => {
    const shipped = (f: string): boolean => isShipped(f);
    expect(fontNotices(["Comic Sans MS", "Calibri", "Times New Roman", "Arial", "Cambria", "Georgia", "Courier New"], shipped)).toEqual([
      "Police Comic Sans MS absente : remplacée par Comic Relief, de même largeur.",
      "Police Calibri absente : remplacée par Carlito, de même largeur.",
      "Police Times New Roman absente : remplacée par Liberation Serif, de même largeur.",
      "Police Arial absente : remplacée par Liberation Sans, de même largeur.",
      "Police Cambria absente : remplacée par Caladea, de même largeur.",
      "Police Georgia absente : remplacée par Gelasio, de même largeur.",
      "Police Courier New absente : remplacée par Liberation Mono, de même largeur.",
    ]);
    expect(fontNotices(["Arial", "Calibri"], (f) => f === "Arial" || shipped(f))).toEqual(["Police Calibri absente : remplacée par Carlito, de même largeur."]);
    expect(fontNotices(["Blackadder ITC"], shipped)).toEqual(["Police Blackadder ITC absente : remplacée par la police par défaut."]);
    expect(fontNotices(["Arial Narrow"], (f) => f === "Liberation Sans Narrow")).toEqual(["Police Arial Narrow absente : remplacée par Liberation Sans Narrow, de même largeur."]);
    expect(fontNotices(["Calibri", "calibri", " Calibri "], shipped)).toEqual(["Police Calibri absente : remplacée par Carlito, de même largeur."]);
    expect(fontNotices(["sans-serif", "serif", "monospace", "cursive", "system-ui", "", "   ", "Carlito"], shipped)).toEqual([]);
  });
});
