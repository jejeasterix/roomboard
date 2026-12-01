import { describe, expect, it, vi } from "vitest";
import type { CoreDocument, TextSpan } from "../core/api";
import { createAssetStore } from "../core/asset-store";
import { fakeCore } from "../core/fake-core";
import type { PdfEngine, PdfFile, TileBitmap } from "../engine/render/pdf-port";
import { encodeBoardList, type BoardListPage, type BoardObject } from "../platform/board-list";
import type { PdfObjectsResult, PdfPagePart } from "../platform/pdf-objects-reader";
import { PdfEncryptedError } from "../platform/pdf-render";
import { encodePng } from "../platform/png-encode";
import { boardWarningsMessage } from "./board-files";
import { skippedMessage } from "./board-io";
import { pdfFirstPagesMessage } from "./pdf-convert";
import { PDF_SCAN_MESSAGE, readEditablePdf, REFLOW_WIDTHS, softenJustified, withFonts, type EditablePdfDeps } from "./pdf-editable";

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
  it("OI77 (D12) : PDF_SCAN_MESSAGE n'affirme plus que le texte ne peut pas devenir modifiable", () => {
    expect(PDF_SCAN_MESSAGE).toBe("Ce PDF est une image scannée. Il est importé tel quel : le bouton « Reconnaître le texte » peut lire son texte.");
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
  it("D19 : sans rendu de zone : forme de remplacement posée, avis « page 1 : 1 motif affiché en couleur unie »", async () => {
    const zoneImage: BoardObject = { kind: "image", m: [0.5, 0, 0, 0.5, 200, 200], x: 0, y: 0, w: 800, h: 400, path: "zones/p1-z1.png" };
    const rect: BoardObject = { kind: "shape", shape: "rect", m: ID, x0: 200, y0: 200, x1: 600, y1: 400, color: "#ff8800", width: 1, fill: "#ff8800" };
    const zone = { page: 1, path: "zones/p1-z1.png", keep: [5], total: 10, edges: [1, 2] as const, box: [100, 100, 200, 100] as const, scale: 4, codes: { path: 91, paints: [85], pathPaints: [22] }, fallback: [rect] };
    const page: BoardListPage = { background: null, objects: [zoneImage, ...textPage().objects] };
    const r = await readEditablePdf(file(), deps({ kind: "pages", total: 1, pages: [part(page, { zones: [zone] })] }));
    const kinds = r.doc.pageIds().flatMap((p) => r.doc.elementIds(p).map((id) => r.doc.element(id)?.kind));
    expect(kinds).toEqual(["shape", "text"]);
    expect(r.doc.citedAssets()).toEqual([]);
    expect(r.warnings).toEqual([boardWarningsMessage("cours.pdf", ["page 1 : 1 motif affiché en couleur unie"])]);
  });
  it("D18 : zones rendues : média PNG posé à la place de la forme de remplacement, aucun avis", async () => {
    const zoneImage: BoardObject = { kind: "image", m: [0.5, 0, 0, 0.5, 200, 200], x: 0, y: 0, w: 800, h: 400, path: "zones/p1-z1.png" };
    const rect: BoardObject = { kind: "shape", shape: "rect", m: ID, x0: 200, y0: 200, x1: 600, y1: 400, color: "#ff8800", width: 1, fill: "#ff8800" };
    const zone = { page: 1, path: "zones/p1-z1.png", keep: [5], total: 10, edges: [1, 2] as const, box: [100, 100, 200, 100] as const, scale: 4, codes: { path: 91, paints: [85], pathPaints: [22] }, fallback: [rect] };
    const page: BoardListPage = { background: null, objects: [zoneImage, ...textPage().objects] };
    const f = file();
    const close = vi.fn();
    const rendered: string[] = [];
    const zones = vi.fn(async (_pdf: Blob) => ({ render: async (z: { path: string }) => (rendered.push(z.path), new Blob([PNG_1PX as BlobPart], { type: "image/png" })), close }));
    const r = await readEditablePdf(f, deps({ kind: "pages", total: 1, pages: [part(page, { zones: [zone] })] }, { zones }));
    const kinds = r.doc.pageIds().flatMap((p) => r.doc.elementIds(p).map((id) => r.doc.element(id)?.kind));
    expect(kinds).toEqual(["image", "text"]);
    expect(r.doc.citedAssets()).toHaveLength(1);
    expect(r.warnings).toEqual([]);
    expect([zones.mock.calls.map((c) => c[0]), rendered, close.mock.calls.length]).toEqual([[f.blob], ["zones/p1-z1.png"], 1]);
  });
  it("D18 : un rendu null : remplacement et avis", async () => {
    const img = (k: number): BoardObject => ({ kind: "image", m: [0.5, 0, 0, 0.5, 200 * k, 200], x: 0, y: 0, w: 800, h: 400, path: `zones/p1-z${k}.png` });
    const rect: BoardObject = { kind: "shape", shape: "rect", m: ID, x0: 200, y0: 200, x1: 600, y1: 400, color: "#ff8800", width: 1, fill: "#ff8800" };
    const zone = (k: number) => ({ page: 1, path: `zones/p1-z${k}.png`, keep: [5], total: 10, edges: [1, 2] as const, box: [100, 100, 200, 100] as const, scale: 4, codes: { path: 91, paints: [85], pathPaints: [22] }, fallback: [rect] });
    const page: BoardListPage = { background: null, objects: [img(1), img(2), ...textPage().objects] };
    const close = vi.fn();
    const zones = async () => ({ render: async (z: { path: string }) => (z.path.endsWith("z2.png") ? null : new Blob([PNG_1PX as BlobPart], { type: "image/png" })), close });
    const r = await readEditablePdf(file(), deps({ kind: "pages", total: 1, pages: [part(page, { zones: [zone(1), zone(2)] })] }, { zones }));
    const kinds = r.doc.pageIds().flatMap((p) => r.doc.elementIds(p).map((id) => r.doc.element(id)?.kind));
    expect(kinds).toEqual(["image", "shape", "text"]);
    expect(r.doc.citedAssets()).toHaveLength(1);
    expect(r.warnings).toEqual([boardWarningsMessage("cours.pdf", ["page 1 : 1 motif affiché en couleur unie"])]);
    expect(close).toHaveBeenCalledTimes(1);
  });
  it("D19 : part sans zones : inchangé", async () => {
    const page: BoardListPage = { background: null, objects: [{ kind: "image", m: ID, x: 0, y: 0, w: 1, h: 1, path: "images/p1-a.png" }] };
    const r = await readEditablePdf(file(), deps({ kind: "pages", total: 1, pages: [part(page, { images: [{ path: "images/p1-a.png", bytes: PNG_1PX }] })] }));
    expect(r.doc.citedAssets()).toHaveLength(1);
    expect(r.warnings).toEqual([]);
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

// OG91 (D28, DA6) : reflux vérifié d'un bloc justifié ; mesure de test : 10 par caractère, taille 20.
const m10 = (s: string): number => s.length * 10;
const justText = (lines: readonly string[], w: number): BoardObject => ({
  kind: "text", m: ID, x: 10, y: 10, boxWidth: w, boxHeight: 72, size: 20, color: "#000000", align: "justify", lineHeight: 1.2,
  spans: [{ text: lines.join("\n"), attrs: { size: 20 } }],
});
const onPage = (...objects: BoardObject[]): BoardListPage => ({ background: null, objects });
const firstOf = (pages: readonly BoardListPage[]): BoardObject => pages[0]!.objects[0]!;

describe("OG91 : reflux vérifié d'un paragraphe justifié à l'import (D28, DA6)", () => {
  it("OG91 reflux à W : lignes du PDF redonnées → un segment sans retour, largeur W, justifié et interligne gardés", () => {
    expect(REFLOW_WIDTHS).toEqual([1, 1.01, 1.02, 1.03]);
    const o = firstOf(softenJustified([onPage(justText(["aa bb cc", "dd ee ff", "gg"], 80))], m10));
    expect(o).toEqual({ ...justText([], 80), spans: [{ text: "aa bb cc dd ee ff gg", attrs: { size: 20 } }] });
  });
  it("OG91 reflux à W × 1,03 : première largeur essayée qui redonne les lignes, arrondie au centième au-dessus", () => {
    const o = firstOf(softenJustified([onPage(justText(["aaa bb cc", "dd ee ff", "gg"], 88))], m10));
    expect(o).toEqual({ ...justText([], 90.64), spans: [{ text: "aaa bb cc dd ee ff gg", attrs: { size: 20 } }] });
  });
  it("OG91 repli : aucune largeur ne redonne les lignes → lignes coupées gardées, largeur d'OG99, alignement neutre", () => {
    const o = firstOf(softenJustified([onPage(justText(["aa", "bb cc dd"], 80))], m10));
    const { align: _a, ...rest } = justText(["aa", "bb cc dd"], 104.8) as Extract<BoardObject, { kind: "text" }>;
    expect(o).toEqual(rest);
    expect("align" in o).toBe(false);
  });
  it("OG91 sans mesure (CLI) : repli ; non justifiés et groupes", () => {
    const centered: BoardObject = { ...textPage().objects[0]!, align: "center" } as BoardObject;
    const plain = textPage().objects[0]!;
    const page = onPage({ kind: "group", children: [justText(["aa bb cc", "dd ee ff", "gg"], 80), centered] }, plain);
    const none = softenJustified([page], undefined)[0]!.objects;
    const { align: _a, ...fallback } = justText(["aa bb cc", "dd ee ff", "gg"], 104.8) as Extract<BoardObject, { kind: "text" }>;
    expect(none).toEqual([{ kind: "group", children: [fallback, centered] }, plain]);
    const measured = softenJustified([page], m10)[0]!.objects;
    expect(measured).toEqual([{ kind: "group", children: [{ ...justText([], 80), spans: [{ text: "aa bb cc dd ee ff gg", attrs: { size: 20 } }] }, centered] }, plain]);
  });
  it("OG91 readEditablePdf : avec la mesure de la page, texte reflué et justifié ; sans, lignes coupées et alignement neutre", async () => {
    const result: PdfObjectsResult = { kind: "pages", total: 1, pages: [part(onPage(justText(["aa bb cc", "dd ee ff", "gg"], 80)))] };
    const textOf = (doc: CoreDocument) => {
      const v = doc.pageIds().flatMap((p) => doc.elementIds(p).map((id) => doc.element(id)))[0];
      if (v?.kind !== "text") throw new Error("texte attendu");
      return { text: v.text.spans.map((s) => s.text).join(""), look: v.look, boxWidth: v.text.boxWidth };
    };
    const withMeasure = await readEditablePdf(file(), deps(result, { measureText: m10 }));
    expect(textOf(withMeasure.doc)).toEqual({ text: "aa bb cc dd ee ff gg", look: { textAlign: "justify", lineHeight: 1.2 }, boxWidth: 80 });
    const without = await readEditablePdf(file(), deps(result));
    expect(textOf(without.doc)).toEqual({ text: "aa bb cc\ndd ee ff\ngg", look: { lineHeight: 1.2 }, boxWidth: 104.8 });
  });
  it("OH68 D9 : part avec images/p1-fond.svg : fond image de la page posé (asset image/svg+xml)", async () => {
    const svg = new TextEncoder().encode('<svg xmlns="http://www.w3.org/2000/svg" width="1920" height="1080" viewBox="0 0 1920 1080"><rect width="1920" height="1080" fill="#336699"/></svg>');
    const page: BoardListPage = { ...textPage(), backdrop: "images/p1-fond.svg" };
    const r = await readEditablePdf(file(), deps({ kind: "pages", total: 1, pages: [part(page, { images: [{ path: "images/p1-fond.svg", bytes: svg }] })] }));
    const backdrop = r.doc.page(r.doc.pageIds()[0]!)?.backdrop;
    expect(backdrop?.kind).toBe("image");
    const asset = r.doc.citedAssets()[0];
    expect([asset?.mime, r.assets.get(asset?.id ?? "")?.type]).toEqual(["image/svg+xml", "image/svg+xml"]);
  });
});
