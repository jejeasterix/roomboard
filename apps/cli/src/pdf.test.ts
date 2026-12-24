import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { beforeAll, expect, it } from "vitest";
import { PDF_CUT_MESSAGE, PDF_MISSING_GLYPHS_MESSAGE, PDF_RASTER_MISSING_MESSAGE } from "../../web/src/app/pdf-export";
import { PDF_SCAN_MESSAGE } from "../../web/src/app/pdf-editable";
import { PDF_WRITE_FAILED_MESSAGE } from "../../web/src/app/pdf-overlay-vector";
import { UNREAD_ASSETS_MESSAGE } from "../../web/src/platform/controller";
import { loadPdfLib } from "../../web/src/platform/pdf-load";
import { pdfDegrades, pdfDiapos, pdfScan } from "../../../scripts/essais/fabriques/pdf.mjs";
import { pdfTableaux } from "../../../scripts/essais/fabriques/pdf.mjs";
import { exportPdfFile } from "./exporter";
import { main } from "./main";
import { loadNodePdfjs, NO_RASTER_SUFFIX } from "./pdf-node";
import { INTERRUPTED_MESSAGE, nodeSession } from "./session";
import { describeWasm, memoryIO, pdfFixture, pdfPanickingFormats, pngBytes, readPdfBack, refusingPdfLib, stampOf, tmpDir, WEB_SRC, type Json } from "./testing";

const backdropsOf = async (file: string): Promise<Json[]> => {
  const st = memoryIO();
  expect(await main(["state", file], st)).toBe(0);
  return st.json()[0].pages.map((x: Json) => x.page.backdrop);
};

describeWasm("S1 — lire un PDF (cli-lot3)", () => {
  // Premier chargement du fichier (pdf.js et son worker, pdf-lib, Wasm du cœur et des formats) fait une fois ici, hors
  // du délai du premier test : sous charge, S1 dépassait 5000 ms en le payant seul (T8).
  // OH44, OH38 : un hook par chargement, chacun son délai de 10 s (patron de pdf-node.test.ts). Réunis dans un seul hook,
  // pdf.js, pdf-lib et le Wasm des formats dépassaient 10 s sous 10 % de CPU.
  beforeAll(async () => {
    await loadNodePdfjs();
  });
  beforeAll(async () => {
    await loadPdfLib();
  });
  beforeAll(async () => {
    await (await nodeSession(memoryIO())).deps.formats();
  });
  it("S1 — convert three.pdf p.roomboard : 3 pages de 1920, fonds pdf-page 0..2, un asset application/pdf ; state three.pdf identique", async () => {
    const dir = tmpDir();
    const three = await pdfFixture(dir);
    const p = join(dir, "p.roomboard");
    const cv = memoryIO();
    expect(await main(["convert", three, p], cv)).toBe(0);
    expect(cv.json()[0]).toMatchObject({ file: p, from: three, pages: 3 });
    expect(cv.stderr).toEqual([]);
    const st = memoryIO();
    expect(await main(["state", p], st)).toBe(0);
    const s = st.json()[0];
    expect(s.pages.map((x: Json) => [x.page.width, x.page.backdrop.kind, x.page.backdrop.page])).toEqual([[1920, "pdf-page", 0], [1920, "pdf-page", 1], [1920, "pdf-page", 2]]);
    expect(s.assets).toHaveLength(1);
    expect(s.assets[0]).toMatchObject({ name: "three.pdf", mime: "application/pdf" });
    expect(s.pages.every((x: Json) => x.page.backdrop.asset === s.assets[0].id)).toBe(true);
    const sp = memoryIO();
    expect(await main(["state", three], sp)).toBe(0);
    expect(sp.json()[0].file).toBe(three);
    expect(sp.json()[0].pages.map((x: Json) => x.page.backdrop)).toEqual(s.pages.map((x: Json) => x.page.backdrop));
  });
  it("S1 — import a.roomboard three.pdf : opened, a non écrit ; dans run, import et tab.open ouvrent des onglets sans fichier", async () => {
    const dir = tmpDir();
    const three = await pdfFixture(dir);
    const a = join(dir, "a.roomboard");
    expect(await main(["new", a], memoryIO())).toBe(0);
    const before = stampOf(a);
    const io = memoryIO();
    expect(await main(["import", a, three], io)).toBe(0);
    expect(io.json()[0]).toMatchObject({ opened: ["three.pdf"], inserted: [], refused: [], failed: [] });
    expect(stampOf(a)).toEqual(before);
    const run = memoryIO([JSON.stringify({ op: "import", files: [three] }), JSON.stringify({ op: "tab.open", file: three }), JSON.stringify({ op: "tab.list" })]);
    expect(await main(["run", a], run)).toBe(0);
    expect(run.json()[2].tabs).toEqual([
      { id: "t1", file: a, active: false },
      { id: "t2", file: null, active: false },
      { id: "t3", file: null, active: true },
    ]);
  });
  it("S1 — run three.pdf --save : code 2, rien d'écrit ; run three.pdf --out p.roomboard : 3 fonds pdf-page", async () => {
    const dir = tmpDir();
    const three = await pdfFixture(dir);
    const before = stampOf(three);
    expect(await main(["run", three, "--save"], memoryIO([]))).toBe(2);
    expect(stampOf(three)).toEqual(before);
    const out = join(dir, "p.roomboard");
    expect(await main(["run", three, "--out", out], memoryIO([]))).toBe(0);
    expect((await backdropsOf(out)).map((b) => b.kind)).toEqual(["pdf-page", "pdf-page", "pdf-page"]);
  });
  it("S1 — 501 pages : code 0, 500 pages, avis « gros.pdf : 500 premières pages importées sur 501 »", { timeout: 120_000 }, async () => {
    const dir = tmpDir();
    const gros = await pdfFixture(dir, "gros.pdf", 501);
    const st = memoryIO();
    expect(await main(["state", gros], st)).toBe(0);
    expect(st.json()[0].pages).toHaveLength(500);
    expect(st.json()[0].notices).toEqual(["gros.pdf : 500 premières pages importées sur 501"]);
  });
  it("S1 — PDF invalide : state code 1 « Ouverture impossible (bad.pdf) : … » ; import : partiel, code 1, a intact", async () => {
    const dir = tmpDir();
    const bad = join(dir, "bad.pdf");
    writeFileSync(bad, "%PDF-1.4\n%%EOF\n");
    const st = memoryIO();
    expect(await main(["state", bad], st)).toBe(1);
    expect(st.errors()[0].error.code).toBe("format");
    expect(st.errors()[0].error.message).toMatch(/^Ouverture impossible \(bad\.pdf\) : /);
    const a = join(dir, "a.roomboard");
    expect(await main(["new", a], memoryIO())).toBe(0);
    const before = stampOf(a);
    const io = memoryIO();
    expect(await main(["import", a, bad], io)).toBe(1);
    expect(io.json()[0]).toMatchObject({ failed: ["bad.pdf"] });
    expect(io.json()[0].notices.join(" ")).toContain("Ouverture impossible (bad.pdf)");
    expect(stampOf(a)).toEqual(before);
  });
  it("S3 — convert three.pdf t.iwb et t.ubz : code 0, avis « fonds PDF non exportés »", async () => {
    const dir = tmpDir();
    const three = await pdfFixture(dir);
    for (const ext of ["iwb", "ubz"]) {
      const io = memoryIO();
      expect(await main(["convert", three, join(dir, `t.${ext}`)], io)).toBe(0);
      expect(io.json()[0].notices.join(" ")).toContain("fonds PDF non exportés");
    }
  });
  it("RF1 — extension en majuscules : COURS.PDF lu comme un PDF", async () => {
    const dir = tmpDir();
    const cours = await pdfFixture(dir, "COURS.PDF");
    expect((await backdropsOf(cours)).map((b) => b.kind)).toEqual(["pdf-page", "pdf-page", "pdf-page"]);
  });
  it("RF2 — pages de tailles mixtes : chaque fond garde la taille de sa page (portrait puis paysage)", async () => {
    const dir = tmpDir();
    const lib = await loadPdfLib();
    const d = await lib.PDFDocument.create();
    d.addPage([612, 792]);
    d.addPage([792, 612]);
    const mixed = join(dir, "mixte.pdf");
    writeFileSync(mixed, await d.save());
    expect((await backdropsOf(mixed)).map((b) => [b.w, b.h])).toEqual([[612, 792], [792, 612]]);
  });
});

const ANNOTATE = [
  { type: "AddShape", page: "$page:1", shape: "rect", x0: 100, y0: 100, x1: 500, y1: 300, style: { color: "#dc2626", width: 6 }, fill: null },
  { type: "SetText", page: "$page:1", id: null, x: 200, y: 400, content: "Annotation CLI", color: "#000000", size: 48, boxWidth: 800, boxHeight: 60 },
].map((o) => JSON.stringify(o));

/** three.pdf converti en p.roomboard, page 2 annotée (rectangle, « Annotation CLI »), enregistré. */
async function annotatedBoard(dir: string): Promise<{ three: string; p: string }> {
  const three = await pdfFixture(dir);
  const p = join(dir, "p.roomboard");
  expect(await main(["convert", three, p], memoryIO())).toBe(0);
  expect(await main(["run", p, "--save"], memoryIO(ANNOTATE))).toBe(0);
  return { three, p };
}

describeWasm("S2 à S4 — écrire un PDF (cli-lot3)", () => {
  it("S2 — export p.roomboard p.pdf : kind pdf, 3 pages, annoté ; relu : « RoomBoard page 2 » et « Annotation CLI » en page 2, /Form en page 2 seule", async () => {
    const dir = tmpDir();
    const { p } = await annotatedBoard(dir);
    const out = join(dir, "p.pdf");
    const io = memoryIO();
    expect(await main(["export", p, out], io)).toBe(0);
    expect(io.json()).toEqual([{ file: out, kind: "pdf", pages: 3, annotated: true }]);
    expect(io.stderr).toEqual([]);
    const back = await readPdfBack(out);
    expect(back.pages).toBe(3);
    expect(back.texts[1]).toContain("RoomBoard page 2");
    expect(back.texts[1]).toContain("Annotation CLI");
    expect(back.overlays).toEqual([[], ["/Form"], []]);
  });
  it("S3 — aller-retour : convert p.pdf back.roomboard : 3 pages à fond pdf-page", async () => {
    const dir = tmpDir();
    const { p } = await annotatedBoard(dir);
    const out = join(dir, "p.pdf");
    expect(await main(["export", p, out], memoryIO())).toBe(0);
    const back = join(dir, "back.roomboard");
    const cv = memoryIO();
    expect(await main(["convert", out, back], cv)).toBe(0);
    expect(cv.json()[0]).toMatchObject({ file: back, from: out, pages: 3 });
    const st = memoryIO();
    expect(await main(["state", back], st)).toBe(0);
    expect(st.json()[0].pages.map((x: Json) => [x.page.backdrop.kind, x.page.backdrop.page])).toEqual([["pdf-page", 0], ["pdf-page", 1], ["pdf-page", 2]]);
  });
  it("S3 — document sans fond PDF : export a.pdf, 1 page de 842 pt, annotated faux", async () => {
    const dir = tmpDir();
    const a = join(dir, "a.roomboard");
    expect(await main(["new", a], memoryIO())).toBe(0);
    expect(await main(["run", a, "--save"], memoryIO([JSON.stringify({ type: "AddShape", page: "$page:0", shape: "rect", x0: 100, y0: 100, x1: 300, y1: 200, style: { color: "#1e40af", width: 4 }, fill: null })]))).toBe(0);
    const out = join(dir, "a.pdf");
    const io = memoryIO();
    expect(await main(["export", a, out], io)).toBe(0);
    expect(io.json()).toEqual([{ file: out, kind: "pdf", pages: 1, annotated: false }]);
    const lib = await loadPdfLib();
    expect((await lib.PDFDocument.load(readFileSync(out))).getPage(0).getWidth()).toBe(842);
  });
  it("S3 — refus d'usage : --ids, --page, --name vers .pdf : 2 ; convert p.pdf p.PDF : 2 ; new z.pdf : 2, rien d'écrit", async () => {
    const dir = tmpDir();
    const { p } = await annotatedBoard(dir);
    for (const flags of [["--ids", "x"], ["--page", "x"], ["--name", "n"], ["--all"], ["--grid"]]) {
      expect(await main(["export", p, join(dir, "x.pdf"), ...flags], memoryIO()), flags.join(" ")).toBe(2);
    }
    expect(existsSync(join(dir, "x.pdf"))).toBe(false);
    const out = join(dir, "p.pdf");
    expect(await main(["export", p, out], memoryIO())).toBe(0);
    const before = stampOf(out);
    expect(await main(["convert", out, join(dir, "p.PDF")], memoryIO())).toBe(2);
    expect(stampOf(out)).toEqual(before);
    expect(await main(["new", join(dir, "z.pdf")], memoryIO())).toBe(2);
    expect(existsSync(join(dir, "z.pdf"))).toBe(false);
  });
  it("S4 — pdf-lib refuse le PDF d'origine : code 1, message de D39, aucun fichier", async () => {
    const dir = tmpDir();
    // Sans annotation : aucune superposition krilla, que `refusingPdfLib` refuserait aussi (`pdf-export.ts:258`) ;
    // seul le PDF d'origine passe par `load`, refusé : `rasterMissing`.
    const three = await pdfFixture(dir);
    const p = join(dir, "p.roomboard");
    expect(await main(["convert", three, p], memoryIO())).toBe(0);
    const out = join(dir, "refus.pdf");
    const io = memoryIO([], {}, WEB_SRC, { pdfLib: refusingPdfLib() });
    expect(await main(["export", p, out], io)).toBe(1);
    expect(io.errors()[0].error).toEqual({ code: "command", message: `${PDF_RASTER_MISSING_MESSAGE}${NO_RASTER_SUFFIX}` });
    expect(existsSync(out)).toBe(false);
  });
  it("S4 — panique de write_pdf_pages : code 1, rien d'écrit ; dans la session, plus aucun save (D29)", async () => {
    const dir = tmpDir();
    const { p } = await annotatedBoard(dir);
    const out = join(dir, "panique.pdf");
    const io = memoryIO([], {}, WEB_SRC, { formats: pdfPanickingFormats() });
    expect(await main(["export", p, out], io)).toBe(1);
    expect(io.errors()[0].error.message).toBe(`Export impossible : superposition vectorielle impossible (${PDF_WRITE_FAILED_MESSAGE})${NO_RASTER_SUFFIX}`);
    expect(existsSync(out)).toBe(false);
    const s = await nodeSession(memoryIO([], {}, WEB_SRC, { formats: pdfPanickingFormats() }));
    const tab = (await s.open(p)).session;
    await expect(exportPdfFile(s, out)).rejects.toMatchObject({ code: "command" });
    expect(s.deps.interrupted()).toBe(true);
    const after = join(dir, "apres.roomboard");
    await expect(s.save(tab, after)).rejects.toMatchObject({ message: INTERRUPTED_MESSAGE });
    expect(existsSync(after)).toBe(false);
  });
  it("S4 — image GIF annotée (H24) : code 1, « image/gif » dans le message, rien d'écrit", async () => {
    const s = await nodeSession(memoryIO());
    const tab = s.newTab().session;
    const gif = new Blob([new Uint8Array([0x47, 0x49, 0x46, 0x38, 0x39, 0x61, 1, 0, 1, 0, 0, 0, 0])], { type: "image/gif" });
    const id = await tab.assets.put(gif);
    await s.exec(JSON.stringify({ type: "AddImage", page: "$page:0", asset: { id, name: "a.gif", mime: "image/gif", size: gif.size }, w: 40, h: 40, matrix: [1, 0, 0, 1, 100, 100] }));
    const out = join(tmpDir(), "gif.pdf");
    await expect(exportPdfFile(s, out)).rejects.toMatchObject({ code: "command", message: expect.stringContaining("image/gif") });
    expect(existsSync(out)).toBe(false);
  });
  it("D41 — image du document non lue : UNREAD_ASSETS_MESSAGE, code 1, rien d'écrit", async () => {
    const s = await nodeSession(memoryIO());
    const tab = s.newTab().session;
    tab.doc.apply({ type: "AddImage", page: tab.doc.pageIds()[0]!, asset: { id: "ab".repeat(32), name: "a.png", mime: "image/png", size: 3 }, w: 10, h: 10, matrix: [1, 0, 0, 1, 0, 0] });
    const out = join(tmpDir(), "x.pdf");
    await expect(exportPdfFile(s, out)).rejects.toMatchObject({ code: "command", exit: 1, message: UNREAD_ASSETS_MESSAGE });
    expect(existsSync(out)).toBe(false);
  });
  it("S4 — formats : .pdf lu et écrit ; convert a.roomboard x.docx : 2 (l'import d'un .docx : office.test.ts, cli-lot4)", async () => {
    const dir = tmpDir();
    const f = memoryIO();
    expect(await main(["formats"], f)).toBe(0);
    expect(f.json()[0].formats).toContainEqual(expect.objectContaining({ ext: ".pdf", read: true, write: true, readLot: 3, writeLot: 3 }));
    const a = join(dir, "a.roomboard");
    expect(await main(["new", a], memoryIO())).toBe(0);
    expect(await main(["convert", a, join(dir, "x.docx")], memoryIO())).toBe(2);
  });
  it("RF3 — convert d'un PDF vers un PDF (H33) : 3 pages, texte et superposition d'origine gardés", async () => {
    const dir = tmpDir();
    const { p } = await annotatedBoard(dir);
    const first = join(dir, "p.pdf");
    expect(await main(["export", p, first], memoryIO())).toBe(0);
    const second = join(dir, "y.pdf");
    const cv = memoryIO();
    expect(await main(["convert", first, second], cv)).toBe(0);
    expect(cv.json()[0]).toMatchObject({ file: second, from: first, pages: 3 });
    const back = await readPdfBack(second);
    expect(back.pages).toBe(3);
    expect(back.texts[1]).toContain("Annotation CLI");
    expect(back.overlays).toEqual([[], ["/Form"], []]);
  });
  it("RF4 — contenu hors des pages PDF : code 0, avis PDF_CUT_MESSAGE dans notices (H27)", async () => {
    const dir = tmpDir();
    const three = await pdfFixture(dir);
    const p = join(dir, "p.roomboard");
    expect(await main(["convert", three, p], memoryIO())).toBe(0);
    expect(await main(["run", p, "--save"], memoryIO([JSON.stringify({ type: "AddShape", page: "$page:0", shape: "rect", x0: 100, y0: 3000, x1: 300, y1: 3100, style: { color: "#000000", width: 4 }, fill: null })]))).toBe(0);
    const io = memoryIO();
    expect(await main(["export", p, join(dir, "cut.pdf")], io)).toBe(0);
    expect(io.json()[0].notices).toEqual([PDF_CUT_MESSAGE]);
  });
  it("OS5 (R6-3) — caractère absent de la police : code 0, avis dans notices ; espace fine des milliers : aucun avis", async () => {
    const dir = tmpDir();
    for (const [content, notices] of [["✓ fait", [PDF_MISSING_GLYPHS_MESSAGE]], ["1\u202f234 €", undefined]] as const) {
      const p = join(dir, "t.roomboard");
      const set = { type: "SetText", page: "$page:0", id: null, x: 100, y: 100, content, color: "#000000", size: 36, boxWidth: 600, boxHeight: 50 };
      expect(await main(["run", "--new", "--out", p], memoryIO([JSON.stringify(set)]))).toBe(0);
      const io = memoryIO();
      expect(await main(["export", p, join(dir, "t.pdf")], io)).toBe(0);
      expect(io.json()[0].notices).toEqual(notices);
    }
  });
  it("RF5 — op export vers .pdf dans run : une ligne kind pdf ; avec « page » : code 2", async () => {
    const dir = tmpDir();
    const { p } = await annotatedBoard(dir);
    const out = join(dir, "op.pdf");
    const run = memoryIO([JSON.stringify({ op: "export", to: out })]);
    expect(await main(["run", p], run)).toBe(0);
    expect(run.json()[0]).toMatchObject({ op: 1, ok: true, file: out, kind: "pdf", pages: 3, annotated: true });
    const bad = memoryIO([JSON.stringify({ op: "export", to: join(dir, "x.pdf"), page: "$page:0" })]);
    expect(await main(["run", p], bad)).toBe(2);
    expect(existsSync(join(dir, "x.pdf"))).toBe(false);
  });
});

// OG23 (écart PDF du plan) : un trait transparent n'écrit aucun opérateur de tracé ; le fond reste. Le même rectangle
// à trait opaque en écrit un (témoin : sans la garde de `record-ctx.ts`, le trait transparent passerait aussi).
describeWasm("PDF : trait transparent (OG23)", () => {
  const opsOf = async (color: string): Promise<{ fnArray: number[]; OPS: Record<string, number> }> => {
    const dir = tmpDir();
    const a = join(dir, "t.roomboard");
    expect(await main(["new", a], memoryIO())).toBe(0);
    const add = { type: "AddShape", page: "$page:0", shape: "rect", x0: 100, y0: 100, x1: 300, y1: 200, style: { color, width: 6 }, fill: "#fef08a" };
    expect(await main(["run", a, "--save"], memoryIO([JSON.stringify(add)]))).toBe(0);
    const out = join(dir, "t.pdf");
    expect(await main(["export", a, out], memoryIO())).toBe(0);
    await loadNodePdfjs();
    const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
    const doc = await pdfjs.getDocument({ data: new Uint8Array(readFileSync(out)), verbosity: 0 }).promise;
    const list = await (await doc.getPage(1)).getOperatorList();
    await doc.cleanup();
    const OPS = pdfjs.OPS as unknown as Record<string, number>;
    // pdf.js replie un chemin dans `constructPath`, l'opérateur de peinture en premier argument : on lit les deux.
    const args = list.argsArray as unknown[][];
    const fnArray = list.fnArray.flatMap((f, i) => (f === OPS["constructPath"] && typeof args[i]?.[0] === "number" ? [f, args[i][0] as number] : [f]));
    return { fnArray, OPS };
  };
  const strokes = (OPS: Record<string, number>): number[] =>
    ["stroke", "closeStroke", "fillStroke", "eoFillStroke", "closeFillStroke", "closeEOFillStroke"].map((k) => OPS[k] ?? -1);
  it("PDF : rectangle à trait transparent sans tracé ; fond jaune rempli ; trait opaque : un tracé", { timeout: 30_000 }, async () => {
    const clear = await opsOf("transparent");
    expect(clear.fnArray.some((f) => f === clear.OPS["fill"] || f === clear.OPS["eoFill"])).toBe(true);
    expect(clear.fnArray.filter((f) => strokes(clear.OPS).includes(f))).toEqual([]);
    const solid = await opsOf("#1e40af");
    expect(solid.fnArray.some((f) => strokes(solid.OPS).includes(f))).toBe(true);
  });
});

describeWasm("OG99 — PDF modifiable dans la CLI (D30)", () => {
  beforeAll(async () => {
    await loadNodePdfjs(); // premier chargement hors du délai des tests (T8 de cli-lot3)
    await import("pdfjs-dist/legacy/build/pdf.mjs");
    await (await nodeSession(memoryIO())).deps.formats();
  });
  const diapos = async (dir: string): Promise<string> => {
    const p = join(dir, "diapos.pdf");
    writeFileSync(p, await pdfDiapos(await loadPdfLib(), pngBytes(20, 15)));
    return p;
  };
  it("OG99 S3 — convert diapos.pdf --pdf editable : textes à segments, formes, image, aucun fond ; sans --pdf : fonds pdf-page", async () => {
    const dir = tmpDir();
    const src = await diapos(dir);
    const out = join(dir, "d.roomboard");
    const cv = memoryIO();
    expect(await main(["convert", src, out, "--pdf", "editable"], cv)).toBe(0);
    expect(cv.json()[0]).toMatchObject({ file: out, from: src, pages: 4 });
    expect(cv.stderr).toEqual([]);
    const st = memoryIO();
    expect(await main(["state", out], st)).toBe(0);
    const s = st.json()[0];
    expect(s.pages.every((p: Json) => p.page.backdrop === null)).toBe(true);
    const kinds = s.pages[1].elements.map((e: Json) => (e.kind === "shape" ? (e.shape.polygon === true ? "polygone" : e.shape.shape) : e.kind));
    expect(["text", "rect", "ellipse", "arrow", "polygone"].every((k) => kinds.includes(k))).toBe(true);
    const title = s.pages[1].elements.find((e: Json) => e.kind === "text" && String(e.text.content).startsWith("Schéma du cycle"));
    expect(title.text.spans[0].attrs).toMatchObject({ bold: true, color: "#1f3864", font: "Helvetica" });
    expect(s.pages[2].elements.some((e: Json) => e.kind === "image")).toBe(true);
    const page = join(dir, "p.roomboard");
    expect(await main(["convert", src, page], memoryIO())).toBe(0);
    expect((await backdropsOf(page)).map((b: Json) => b.kind)).toEqual(["pdf-page", "pdf-page", "pdf-page", "pdf-page"]);
  });
  it("OG99 — state scan.pdf --pdf editable : avis du scan, fond pdf-page ; import --pdf editable : onglet ouvert", async () => {
    const dir = tmpDir();
    const scan = join(dir, "scan.pdf");
    writeFileSync(scan, await pdfScan(await loadPdfLib(), pngBytes(30, 40)));
    const io = memoryIO();
    expect(await main(["state", scan, "--pdf", "editable"], io)).toBe(0);
    const s = io.json()[0];
    expect([s.notices, s.pages.map((p: Json) => p.page.backdrop.kind)]).toEqual([[PDF_SCAN_MESSAGE], ["pdf-page"]]);
    const a = join(dir, "a.roomboard");
    expect(await main(["new", a], memoryIO())).toBe(0);
    const im = memoryIO();
    expect(await main(["import", a, await diapos(dir), "--pdf", "editable"], im)).toBe(0);
    expect(im.json()[0]).toMatchObject({ opened: ["diapos.pdf"], inserted: [], refused: [], failed: [] });
  });
  it("OG99 — --pdf d'une autre valeur : code 2, rien d'écrit ; run ne prend pas --pdf", async () => {
    const dir = tmpDir();
    const src = await diapos(dir);
    const out = join(dir, "x.roomboard");
    const io = memoryIO();
    expect(await main(["convert", src, out, "--pdf", "autre"], io)).toBe(2);
    expect(io.stderr.join(" ")).toContain("--pdf : « editable » ou « page » attendu, lu « autre »");
    expect(existsSync(out)).toBe(false);
    expect(await main(["run", "--new", "--pdf", "editable"], memoryIO())).toBe(2);
  });
});

describeWasm("OH67 — tableaux d'un PDF dans la CLI (D24)", () => {
  // OH44 : un chargement par hook, hors du délai des tests.
  beforeAll(async () => {
    await loadNodePdfjs();
  });
  beforeAll(async () => {
    await import("pdfjs-dist/legacy/build/pdf.mjs");
  });
  beforeAll(async () => {
    await (await nodeSession(memoryIO())).deps.formats();
  });
  beforeAll(async () => {
    await loadPdfLib();
  });
  const stateOf = async (file: string): Promise<Json> => {
    const st = memoryIO();
    expect(await main(["state", file, "--pdf", "editable"], st)).toBe(0);
    return st.json()[0];
  };
  const tablesOf = (s: Json, i: number): Json[] => s.pages[i].elements.filter((e: Json) => e.kind === "table");
  it("OH67 S1 — state tableaux.pdf --pdf editable : page 1 = un tableau 4 × 5 qui contient « Gaz » ; pages 2 et 4 sans tableau", async () => {
    const src = join(tmpDir(), "tableaux.pdf");
    writeFileSync(src, await pdfTableaux(await loadPdfLib()));
    const s = await stateOf(src);
    expect(tablesOf(s, 0)).toHaveLength(1);
    const t = tablesOf(s, 0)[0].table;
    expect([t.cols.length, t.rows.length]).toEqual([4, 5]);
    expect(t.cells.some((c: Json) => c.text === "Gaz")).toBe(true);
    expect([tablesOf(s, 1), tablesOf(s, 3)]).toEqual([[], []]);
  });
  it("OH68 D19 : state --pdf editable sur pdfDegrades : p2 un shape rect fill #ff8800, aucune image zones/, avis « motif affiché en couleur unie » ; code 0", async () => {
    const src = join(tmpDir(), "degrades.pdf");
    writeFileSync(src, await pdfDegrades(await loadPdfLib(), pngBytes(20, 20)));
    const st = memoryIO();
    expect(await main(["state", src, "--pdf", "editable"], st)).toBe(0);
    const s = st.json()[0];
    const els: Json[] = s.pages[1].elements;
    expect(els.filter((e: Json) => e.kind === "shape" && e.shape.shape === "rect" && e.shape.fill === "#ff8800")).toHaveLength(1);
    expect(els.filter((e: Json) => e.kind === "image")).toEqual([]);
    expect(JSON.stringify(s).includes("zones/")).toBe(false);
    expect(`${st.stderr.join(" ")} ${JSON.stringify(s)}`).toContain("page 2 : 1 motif affiché en couleur unie");
  });
  it("OH67 S4 — state diapos.pdf --pdf editable : page 4 garde ses 8 traits et ses textes (garde de fidélité, D28), aucun tableau", async () => {
    const src = join(tmpDir(), "diapos.pdf");
    writeFileSync(src, await pdfDiapos(await loadPdfLib(), pngBytes(20, 15)));
    const s = await stateOf(src);
    const els = s.pages[3].elements;
    expect(tablesOf(s, 3)).toEqual([]);
    expect(els.filter((e: Json) => e.kind === "shape" && e.shape.shape === "line")).toHaveLength(8);
    const words = els.filter((e: Json) => e.kind === "text").map((e: Json) => String(e.text.content)).join(" ");
    expect(["Gaz", "Entrée", "Sortie", "O2", "CO2", "oui", "non"].every((w) => words.includes(w))).toBe(true);
  });
});
