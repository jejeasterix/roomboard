/**
 * OG91 (D28) : reflux du paragraphe fabriqué (`pdfParagraphes`) par la vraie extraction pdf.js, mesuré avec les métriques
 * Helvetica de pdf-lib (celles qui ont posé le PDF). Garde les deux côtés de D28 : des lignes qu'une mise en lignes à W
 * redonne exactement refluent ; des lignes qu'elle ne redonne pas (un mot de la ligne suivante tient à W) restent en repli.
 */
import * as pdfLib from "pdf-lib";
import { beforeAll, describe, expect, it } from "vitest";
import { PARAGRAPHES, pdfParagraphes } from "../../../../scripts/essais/fabriques/pdf.mjs";
import type { Measure } from "../engine/text-layout";
import type { BoardObject } from "../platform/board-list";
import { pdfPageToBoard, TEXT_WIDTH } from "../platform/pdf-board";
import { extractPdfPage, type PdfjsObjectsPage, type PdfjsOps } from "../platform/pdf-objects";
import { softenJustified } from "./pdf-editable";

type TextObject = Extract<BoardObject, { kind: "text" }>;

/** Lignes d'avant le correctif : coupées à la main, « ligne » tient encore sur la première à 300 pt (288,11). */
const NOT_GREEDY = [
  "Le texte fidele garde la largeur exacte de chaque",
  "ligne du paragraphe justifie, afin que le recoupage",
  "reste possible quand on modifie le bloc importe de",
  "la page.",
];

let measure: Measure;
beforeAll(async () => {
  const helvetica = await (await pdfLib.PDFDocument.create()).embedFont(pdfLib.StandardFonts.Helvetica);
  measure = (text, size) => helvetica.widthOfTextAtSize(text, size);
});

async function imported(lines?: readonly string[]): Promise<{ before: TextObject; after: TextObject }> {
  const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
  const task = pdfjs.getDocument({ data: await pdfParagraphes(pdfLib, lines), fontExtraProperties: true, isOffscreenCanvasSupported: false, verbosity: 0 });
  try {
    const doc = await task.promise;
    const p = await extractPdfPage((await doc.getPage(1)) as unknown as PdfjsObjectsPage, pdfjs.OPS as unknown as PdfjsOps);
    const page = pdfPageToBoard(p, 0).page;
    const text = (objs: readonly BoardObject[]): TextObject => objs.find((o): o is TextObject => o.kind === "text")!;
    return { before: text(page.objects), after: text(softenJustified([page], measure)[0]!.objects) };
  } finally {
    await task.destroy();
  }
}

const content = (t: TextObject): string => t.spans.map((sp) => sp.text).join("");

describe("OG91 D28 : paragraphe fabriqué, métriques Helvetica", () => {
  it("les lignes de PARAGRAPHES refluent à W : justifié, sans retour à la ligne", async () => {
    const { before, after } = await imported();
    expect(before.align).toBe("justify");
    expect([after.align, content(after).includes("\n"), after.boxWidth]).toEqual(["justify", false, Math.ceil(before.boxWidth * 100 - 1e-6) / 100]);
    expect(content(after).split(" ").filter((w) => w !== "")).toEqual(PARAGRAPHES.lines.join(" ").split(" "));
  });
  it("des lignes qu'une mise en lignes à W ne redonne pas restent en repli (lignes coupées, neutre)", async () => {
    const { before, after } = await imported(NOT_GREEDY);
    expect(before.align).toBe("justify");
    expect(after.align).toBeUndefined();
    expect(content(after).split("\n").map((l) => l.trim())).toEqual(NOT_GREEDY);
    expect(after.boxWidth).toBe(Math.round((before.boxWidth * TEXT_WIDTH + before.size) * 100) / 100);
  });
});
