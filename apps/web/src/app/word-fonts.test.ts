import { readFileSync } from "node:fs";
import { strToU8, zipSync } from "fflate";
import { describe, expect, it } from "vitest";
import { docxFonts, pdfFontNames, prudentFontAvailable, wordFontLines, wordFontNotices } from "./word-fonts";

const W = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"';
const docx = (parts: Record<string, string>): Uint8Array => zipSync(Object.fromEntries(Object.entries(parts).map(([k, v]) => [k, strToU8(v)])));
const run = (font: string, text = "x"): string => `<w:r><w:rPr><w:rFonts w:ascii="${font}" w:hAnsi="${font}"/></w:rPr><w:t>${text}</w:t></w:r>`;

describe("OI9 : polices d'un document Word", () => {
  it("lit les polices des passages, des styles employés (basedOn compris) et du thème ; pas un style inutilisé", () => {
    const bytes = docx({
      "word/document.xml": `<w:document ${W}><w:body><w:p><w:pPr><w:pStyle w:val="Titre"/></w:pPr>${run("Perpetua")}${run("Albertus &amp; Co")}</w:p></w:body></w:document>`,
      "word/styles.xml": `<w:styles ${W}><w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:asciiTheme="minorHAnsi" w:hAnsiTheme="minorHAnsi"/></w:rPr></w:rPrDefault></w:docDefaults>
        <w:style w:type="paragraph" w:styleId="Base"><w:rPr><w:rFonts w:ascii="Garamond"/></w:rPr></w:style>
        <w:style w:type="paragraph" w:styleId="Titre"><w:basedOn w:val="Base"/><w:rPr><w:rFonts w:asciiTheme="majorHAnsi"/></w:rPr></w:style>
        <w:style w:type="paragraph" w:styleId="Inutile"><w:rPr><w:rFonts w:ascii="Tahoma"/></w:rPr></w:style></w:styles>`,
      "word/theme/theme1.xml": `<a:theme><a:majorFont><a:latin typeface="Cambria"/></a:majorFont><a:minorFont><a:latin typeface="Calibri"/></a:minorFont></a:theme>`,
      "word/media/image1.png": "pas lu",
    });
    expect(docxFonts(bytes)).toEqual(["Perpetua", "Albertus & Co", "Calibri", "Cambria", "Garamond"]);
  });

  it("relecture : la police du thème passe avant w:ascii ; guillemets simples, entités numériques, w:default=\"true\"", () => {
    const bytes = docx({
      "word/document.xml": `<w:document ${W}><w:body><w:p><w:r><w:rPr><w:rFonts w:ascii="Calibri" w:asciiTheme="minorHAnsi"/></w:rPr></w:r><w:r><w:rPr><w:rFonts w:ascii='Caf&#233; Sans'/></w:rPr></w:r></w:p></w:body></w:document>`,
      "word/styles.xml": `<w:styles ${W}><w:style w:type="paragraph" w:default="true" w:styleId="N"><w:rPr><w:rFonts w:ascii="Garamond"/></w:rPr></w:style></w:styles>`,
      "word/theme/theme1.xml": `<a:theme><a:minorFont><a:latin typeface="Aptos"/></a:minorFont></a:theme>`,
    });
    expect(docxFonts(bytes)).toEqual(["Aptos", "Café Sans", "Garamond"]);
    // Entité hors d'Unicode : ignorée, jamais une erreur qui ferait perdre tous les avis.
    const bad = docx({ "word/document.xml": `<w:document ${W}><w:r><w:rPr><w:rFonts w:ascii="X&#x110000;Y"/></w:rPr></w:r></w:document>` });
    expect(docxFonts(bad)).toEqual(["XY"]);
  });

  it("lit les noms des /BaseFont d'un PDF, préfixe de sous-ensemble et #xx décodés", () => {
    const pdf = strToU8("<< /BaseFont /BAAAAA+LiberationSerif-Bold >> << /BaseFont/CAAAAA+LiberationSerif >> << /BaseFont /Comic#20Neue >> /BaseFont/CAAAAA+LiberationSerif");
    expect(pdfFontNames(pdf)).toEqual(["LiberationSerif-Bold", "LiberationSerif", "Comic Neue"]);
  });

  it("une ligne par police absente : équivalent de même largeur présent dans le PDF, sinon une police proche", () => {
    const none = (): boolean => false;
    expect(wordFontLines(["Times New Roman", "Perpetua"], ["Liberation Serif"], none)).toEqual([
      "Police Times New Roman absente : remplacée par Liberation Serif, de même largeur.",
      "Police Perpetua absente : remplacée par une police proche.",
    ]);
    expect(wordFontLines(["Perpetua"], ["Liberation Serif", "Noto Sans"], none)).toEqual(["Police Perpetua absente : remplacée par une police proche."]);
    // Disponible, ou embarquée dans le PDF (nom entier ou famille) : aucun avis.
    expect(wordFontLines(["Perpetua", "Arial"], ["Perpetua"], (f) => f === "Arial")).toEqual([]);
    expect(wordFontLines(["Calibri", "Calibri Light", "Gill Sans MT"], ["Calibri-Light", "Calibri-Bold", "GillSansMT"], none)).toEqual([]);
    // Relecture : jamais « de même largeur » par un suffixe de graisse ; une police de symboles n'est jamais la remplaçante.
    expect(wordFontLines(["Arial Black"], ["LiberationSans"], none)).toEqual(["Police Arial Black absente : remplacée par une police proche."]);
    // Seconde relecture : une puce (numbering.xml) ou une face d'une police demandée n'est jamais dite la remplaçante.
    const proche = ["Police Aptos absente : remplacée par une police proche."];
    expect(wordFontLines(["Arial", "Aptos"], ["ArialMT", "OpenSymbol"], (f) => f === "Arial")).toEqual(proche);
    expect(wordFontLines(["Arial", "Aptos"], ["ArialMT", "CourierNewPSMT"], (f) => f === "Arial")).toEqual(proche);
    expect(wordFontLines(["Calibri Light", "Aptos"], ["Calibri-Light"], none)).toEqual(proche);
  });

  it("règle prudente : avis pour toute police hors des polices courantes, même dite présente", () => {
    const available = prudentFontAvailable(() => true);
    expect(available("Times New Roman")).toBe(true);
    expect(available("Perpetua")).toBe(false);
    expect(prudentFontAvailable((f) => f !== "Arial")("Arial")).toBe(false);
  });

  it("vrai fichier (Apache POI, IllustrativeCases.docx) : Albertus Medium et Perpetua absentes, dites remplacées", async () => {
    const bytes = readFileSync(new URL("../fixtures/IllustrativeCases.docx", import.meta.url));
    const fonts = docxFonts(new Uint8Array(bytes));
    expect(fonts).toEqual(expect.arrayContaining(["Times New Roman", "Albertus Medium", "Perpetua"]));
    const pdf = new Blob([strToU8("/BaseFont/BAAAAA+LiberationSerif-Bold /BaseFont/EAAAAA+NotoSans-Regular")]);
    const lines = await wordFontNotices(new Blob([bytes]), pdf, (f) => f === "Liberation Serif" || f === "Noto Sans");
    expect(lines).toEqual(expect.arrayContaining(["Police Albertus Medium absente : remplacée par une police proche.", "Police Perpetua absente : remplacée par une police proche."]));
  });

  it("document illisible (.doc, ZIP abîmé) : aucun avis, rien ne lève", async () => {
    expect(await wordFontNotices(new Blob([strToU8("pas un zip")]), new Blob([]), () => false)).toEqual([]);
  });
});

describe("OR90 (W2-7) : styles.xml hostile", () => {
  it("balises jamais fermées : lecture en temps linéaire", () => {
    for (const open of ['<w:style w:styleId="a">', "<w:docDefaults>", "<w:rFonts "]) {
      const bytes = docx({ "word/document.xml": `<w:document ${W}/>`, "word/styles.xml": open.repeat(60_000) });
      const t = performance.now();
      expect(docxFonts(bytes)).toEqual([]);
      expect(performance.now() - t).toBeLessThan(1000);
    }
  }, 120_000);

  it("nom de balise prolongé répété (`<w:styleA`) : `>` n'est pas cherché à chaque fois", () => {
    const bytes = docx({ "word/document.xml": `<w:document ${W}/>`, "word/styles.xml": `${"<w:styleA".repeat(300_000)}>` });
    const t = performance.now();
    expect(docxFonts(bytes)).toEqual([]);
    expect(performance.now() - t).toBeLessThan(3000);
  }, 120_000);

  it("16 000 styles w:default chaînés par basedOn : lecture linéaire", () => {
    const styles = Array.from(
      { length: 16000 },
      (_, i) => `<w:style w:styleId="s${i}" w:default="1"><w:basedOn w:val="s${i + 1}"/><w:rPr><w:rFonts w:ascii="Arial"/></w:rPr></w:style>`,
    ).join("");
    const docx = zipSync({ "word/styles.xml": strToU8(`<w:styles>${styles}</w:styles>`) });
    const t = performance.now();
    expect(docxFonts(docx)).toEqual(["Arial"]);
    expect(performance.now() - t).toBeLessThan(3000);
  }, 120000);
});
