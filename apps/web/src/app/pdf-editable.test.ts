import { describe, expect, it, vi } from "vitest";
import type { CoreDocument, TextSpan } from "../core/api";
import { createAssetStore } from "../core/asset-store";
import { fakeCore } from "../core/fake-core";
import type { BoardObject } from "../platform/board-list";
import type { PdfEngine, PdfFile, TileBitmap } from "../engine/render/pdf-port";
import { encodeBoardList, type BoardListPage } from "../platform/board-list";
import type { PdfObjectsResult, PdfPagePart } from "../platform/pdf-objects-reader";
import { PdfEncryptedError } from "../platform/pdf-render";
import { encodePng } from "../platform/png-encode";
import { boardWarningsMessage } from "./board-files";
import { skippedMessage } from "./board-io";
import { pdfFirstPagesMessage } from "./pdf-convert";
import { PDF_SCAN_MESSAGE, readEditablePdf, withFonts, type EditablePdfDeps } from "./pdf-editable";

const ID = [1, 0, 0, 1, 0, 0] as const;
const PNG_1PX = Uint8Array.from(atob("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg=="), (c) => c.charCodeAt(0));
const textPage = (font?: string, text = "Titre"): BoardListPage => ({
  background: null,
  objects: [{ kind: "text", m: ID, x: 100, y: 100, boxWidth: 400, boxHeight: 60, size: 48, color: "#000000", spans: [{ text, attrs: { size: 48, ...(font === undefined ? {} : { font }) } }] }],
});
function part(page: BoardListPage, o: Partial<PdfPagePart> = {}): PdfPagePart {
  const d = encodeBoardList([page]);
  return { index: 0, ops: d.ops, texts: d.texts, images: [], fonts: [], visibleChars: 5, ms: 7, ...o };
}
function fakePdf(pages = 1): PdfEngine & { opened: number } {
  const e = {
    opened: 0,
    async open(): Promise<PdfFile> {
      e.opened++;
      return { pageCount: pages, pageSize: async () => ({ w: 612, h: 792 }), renderTile: async () => ({}) as TileBitmap, destroy: () => {} };
    },
  };
  return e;
}
function deps(result: PdfObjectsResult | Error, o: Partial<Omit<EditablePdfDeps, "extract">> & { pdf?: PdfEngine } = {}) {
  return {
    core: fakeCore,
    pdf: fakePdf(),
    makeAssets: () => createAssetStore(),
    extract: vi.fn(async (_b: Uint8Array): Promise<PdfObjectsResult> => {
      if (result instanceof Error) throw result;
      return result;
    }),
    installed: (f: string): boolean => f === "Carlito" || f === "Lato",
    now: () => "2026-11-28T00:00:00.000Z",
    ...o,
  };
}
const file = (name = "cours.pdf") => ({ name, blob: new Blob([new Uint8Array([37, 80, 68, 70, 45])]) });
const spansOf = (doc: CoreDocument): TextSpan[] =>
  doc.pageIds().flatMap((p) => doc.elementIds(p).flatMap((id) => {
    const v = doc.element(id);
    return v?.kind === "text" ? [...v.text.spans] : [];
  }));

describe("lecture modifiable d'un PDF (OG99, D16 à D18, D24 à D26)", () => {
  it("D24 : une page modifiable par part, onglet « cours.roomboard », aucun fond de page ; octets du fichier extraits", async () => {
    const d = deps({ kind: "pages", total: 2, pages: [part(textPage()), part(textPage(undefined, "Deux"), { index: 1 })] });
    const r = await readEditablePdf(file(), d);
    expect(r.doc.pageIds()).toHaveLength(2);
    expect(r.doc.pageIds().map((id) => r.doc.page(id)?.backdrop ?? null)).toEqual([null, null]);
    expect([r.tabName, r.warnings]).toEqual(["cours.roomboard", []]);
    expect([...d.extract.mock.calls[0]![0]]).toEqual([37, 80, 68, 70, 45]);
    expect(spansOf(r.doc).map((s) => s.text)).toEqual(["Titre", "Deux"]);
  });
  it("D16, D17 : Calibri absente → Carlito posée (le document garde la police posée), avis dans le message unique", async () => {
    const d = deps({ kind: "pages", total: 1, pages: [part(textPage("Calibri"), { fonts: [{ family: "Calibri", genre: "sans" }] })] });
    const r = await readEditablePdf(file(), d);
    expect(spansOf(r.doc)[0]!.attrs.font).toBe("Carlito");
    expect(r.warnings).toEqual([boardWarningsMessage("cours.pdf", ["Police Calibri absente : remplacée par Carlito, de même largeur."])]);
  });
  it("D16 : police installée gardée sans avis ; aucune police posable → segment sans police, « … par la police par défaut. »", async () => {
    const kept = await readEditablePdf(file(), deps({ kind: "pages", total: 1, pages: [part(textPage("Lato"), { fonts: [{ family: "Lato", genre: "sans" }] })] }));
    expect([spansOf(kept.doc)[0]!.attrs.font, kept.warnings]).toEqual(["Lato", []]);
    const none = await readEditablePdf(file(), deps({ kind: "pages", total: 1, pages: [part(textPage("Myriad Pro"), { fonts: [{ family: "Myriad Pro", genre: null }] })] }));
    expect(spansOf(none.doc)[0]!.attrs.font).toBeUndefined();
    expect(none.warnings).toEqual([boardWarningsMessage("cours.pdf", ["Police Myriad Pro absente : remplacée par la police par défaut."])]);
  });
  it("PDF_SCAN_MESSAGE (D18) : scan → ouvert tel quel par readPdfFile (fond pdf-page), avis du scan en tête", async () => {
    const pdf = fakePdf(2);
    const r = await readEditablePdf(file(), deps({ kind: "scan", total: 2 }, { pdf }));
    expect(r.doc.pageIds().map((id) => r.doc.page(id)?.backdrop?.kind)).toEqual(["pdf-page", "pdf-page"]);
    expect([r.warnings, pdf.opened]).toEqual([[PDF_SCAN_MESSAGE], 1]);
  });
  it("D18 : aucun texte visible et au moins une image (texte invisible d'une reconnaissance) → scan ; dessin seul → modifiable", async () => {
    const img = part({ background: null, objects: [] }, { visibleChars: 0, images: [{ path: "images/p1-a.png", bytes: PNG_1PX }] });
    const scan = await readEditablePdf(file(), deps({ kind: "pages", total: 1, pages: [img] }));
    expect(scan.warnings[0]).toBe(PDF_SCAN_MESSAGE);
    const drawing = part({ background: null, objects: [{ kind: "shape", shape: "rect", m: ID, x0: 0, y0: 0, x1: 10, y1: 10, color: "#000000", width: 1, fill: null }] }, { visibleChars: 0 });
    const r = await readEditablePdf(file(), deps({ kind: "pages", total: 1, pages: [drawing] }));
    expect([r.warnings, r.doc.elementIds(r.doc.pageIds()[0]!).length, r.doc.page(r.doc.pageIds()[0]!)?.backdrop ?? null]).toEqual([[], 1, null]);
  });
  it("Review Focus 4 (D24) : chiffré, illisible, sans page → mêmes messages que le mode page, rien d'ouvert", async () => {
    await expect(readEditablePdf(file(), deps(new PdfEncryptedError()))).rejects.toThrow("cours.pdf : PDF chiffré, non pris en charge");
    await expect(readEditablePdf(file(), deps(new Error("Invalid PDF structure.")))).rejects.toThrow("Ouverture impossible (cours.pdf) : Invalid PDF structure.");
    await expect(readEditablePdf(file(), deps({ kind: "pages", total: 0, pages: [] }))).rejects.toThrow("Ouverture impossible (cours.pdf) : PDF sans page");
  });
  it("D24 : 501 pages → avis « cours.pdf : 500 premières pages importées sur 501 », avant celui des polices", async () => {
    const r = await readEditablePdf(file(), deps({ kind: "pages", total: 501, pages: [part(textPage("Calibri"), { fonts: [{ family: "Calibri", genre: "sans" }] })] }));
    expect(r.warnings).toEqual([pdfFirstPagesMessage("cours.pdf", 501), boardWarningsMessage("cours.pdf", ["Police Calibri absente : remplacée par Carlito, de même largeur."])]);
  });
  it("plus de 100 000 éléments (budget du fichier) : message propre au PDF modifiable, en mots de tous les jours, qui renvoie à « Garder la page telle quelle »", async () => {
    const t = textPage().objects[0]!;
    const big = part({ ...textPage(), objects: Array.from({ length: 50_001 }, () => t) });
    const err = await readEditablePdf(file(), deps({ kind: "pages", total: 2, pages: [big, { ...big, index: 1 }] })).then(
      () => null,
      (e: unknown) => e as Error,
    );
    expect(err?.message).toBe("Ouverture impossible (cours.pdf) : Ce PDF contient trop d'éléments pour devenir modifiable. Importez-le avec « Garder la page telle quelle ».");
  });
  it("D25, D26 : yieldPage une fois par page ; mesures pdf-extraction et pdf-pose par page ; busy enveloppe toute la lecture", async () => {
    const order: string[] = [];
    const yieldPage = vi.fn(async () => void order.push("attente"));
    const measure = vi.fn((name: string, ms: number) => void order.push(`${name} ${ms >= 0}`));
    const busy = async <T,>(run: () => Promise<T>): Promise<T> => {
      order.push("début");
      try {
        return await run();
      } finally {
        order.push("fin");
      }
    };
    await readEditablePdf(file(), deps({ kind: "pages", total: 2, pages: [part(textPage(), { ms: 11 }), part(textPage(), { index: 1, ms: 13 })] }, { yieldPage, measure, busy }));
    expect(order).toEqual(["début", "pdf-extraction p1 true", "pdf-extraction p2 true", "pdf-pose p1 true", "attente", "pdf-pose p2 true", "attente", "fin"]);
    expect(measure.mock.calls.slice(0, 2)).toEqual([["pdf-extraction p1", 11], ["pdf-extraction p2", 13]]);
  });
  it("D5 : flux mal formé → « Ouverture impossible (cours.pdf) : liste de tableau invalide : … »", async () => {
    const broken = { ...part(textPage()), ops: Float32Array.of(99) };
    await expect(readEditablePdf(file(), deps({ kind: "pages", total: 1, pages: [broken] }))).rejects.toThrow(/^Ouverture impossible \(cours\.pdf\) : liste de tableau invalide : /);
  });
  it("images : PNG des parts posés, asset image/png au magasin", async () => {
    const page: BoardListPage = { background: null, objects: [{ kind: "image", m: ID, x: 0, y: 0, w: 1, h: 1, path: "images/p1-a.png" }] };
    const r = await readEditablePdf(file(), deps({ kind: "pages", total: 1, pages: [part(page, { images: [{ path: "images/p1-a.png", bytes: PNG_1PX }] })] }));
    const asset = r.doc.citedAssets()[0];
    expect([asset?.mime, r.assets.get(asset?.id ?? "")?.type]).toEqual(["image/png", "image/png"]);
  });
  // OH29 : le PNG d'une part vient de l'encodeur de l'extraction (valide, sans orientation) : sa taille est lue dans
  // l'en-tête ; décodé à la pose puis au rendu, une photo l'était deux fois.
  it("images : taille du PNG lue dans son en-tête, aucun décodage à la pose", async () => {
    const png = await encodePng(3, 2, 3, new Uint8Array(18));
    const page: BoardListPage = { background: null, objects: [{ kind: "image", m: ID, x: 0, y: 0, w: 3, h: 2, path: "images/p1-a.png" }] };
    const r = await readEditablePdf(file(), deps({ kind: "pages", total: 1, pages: [part(page, { images: [{ path: "images/p1-a.png", bytes: png }] })] }));
    const p = r.doc.pageIds()[0]!;
    const v = r.doc.element(r.doc.elementIds(p)[0]!);
    expect(v?.kind === "image" ? [v.image.w, v.image.h] : null).toEqual([3, 2]);
  });
  it("images : au-delà de 100 Mpx lus dans l'en-tête, image écartée et comptée illisible, comme au décodage", async () => {
    const png = await encodePng(1, 1, 3, new Uint8Array(3));
    new DataView(png.buffer).setUint32(16, 10_001); // IHDR : 10 001 × 10 001
    new DataView(png.buffer).setUint32(20, 10_001);
    const page: BoardListPage = { background: null, objects: [{ kind: "image", m: ID, x: 0, y: 0, w: 10_001, h: 10_001, path: "images/p1-a.png" }] };
    const r = await readEditablePdf(file(), deps({ kind: "pages", total: 1, pages: [part(page, { images: [{ path: "images/p1-a.png", bytes: png }] })] }));
    expect(r.doc.elementIds(r.doc.pageIds()[0]!)).toEqual([]);
    expect(r.warnings).toEqual([boardWarningsMessage("cours.pdf", [skippedMessage(1, 1)])]);
  });
  it("withFonts : une police vue sur plusieurs pages n'a qu'un avis ; groupes parcourus", () => {
    const grouped: BoardListPage = { background: null, objects: [{ kind: "group", children: textPage("Calibri").objects }] };
    const r = withFonts([grouped, textPage("Calibri")], [{ family: "Calibri", genre: "sans" }, { family: "Calibri", genre: "sans" }], (f) => f === "Carlito");
    expect(r.lines).toEqual(["Police Calibri absente : remplacée par Carlito, de même largeur."]);
    const g = r.pages[0]!.objects[0]!;
    const child = g.kind === "group" ? g.children[0] : undefined;
    expect(child?.kind === "text" ? child.spans[0]!.attrs.font : null).toBe("Carlito");
  });
  it("OH67 (D11) : withFonts réécrit aussi les polices des cases d'un tableau, un seul avis", () => {
    const table: BoardObject = { kind: "table", m: [1, 0, 0, 1, 0, 0], cols: [200, 200], rows: [60], color: "#000000", width: 2, size: 24, merges: [], cells: [{ row: 0, col: 0, spans: [{ text: "Gaz", attrs: { size: 24, font: "Calibri" } }], fill: null }] };
    const r = withFonts([{ background: null, objects: [table] }], [{ family: "Calibri", genre: "sans" }], (f) => f === "Carlito");
    const out = r.pages[0]!.objects[0]!;
    expect(out.kind === "table" ? out.cells[0]!.spans[0]!.attrs.font : null).toBe("Carlito");
    expect(r.lines).toHaveLength(1);
  });
});
