import * as pdfLib from "pdf-lib";
import { fileURLToPath } from "node:url";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { pdfPages, pdfScan } from "../../../../scripts/essais/fabriques/pdf.mjs";
import { decodeBoardList } from "./board-list";
import type { WorkerLike } from "./one-shot-worker";
import {
  collectPdfObjects,
  createPdfObjectsReader,
  extractPdfObjectsInProcess,
  PDF_OBJECTS_FAILED_MESSAGE,
  PDF_OBJECTS_OPTIONS,
  pdfObjectsJob,
  type PdfjsObjectsModule,
  type PdfObjectsJob,
  type PdfObjectsMessage,
  type PdfObjectsResult,
  type PdfPagePart,
} from "./pdf-objects-reader";
import { PdfEncryptedError } from "./pdf-render";

const dir = (name: string): string => fileURLToPath(new URL(`../../node_modules/pdfjs-dist/${name}/`, import.meta.url));
const URLS = { cMapUrl: dir("cmaps"), standardFontDataUrl: dir("standard_fonts"), wasmUrl: dir("wasm") };
const PNG_1PX = Uint8Array.from(atob("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg=="), (c) => c.charCodeAt(0));
let pdfjs: PdfjsObjectsModule;
beforeAll(async () => {
  pdfjs = (await import("pdfjs-dist/legacy/build/pdf.mjs")) as unknown as PdfjsObjectsModule; // hors du délai des tests
});
async function onePage(): Promise<Uint8Array> {
  const d = await pdfLib.PDFDocument.create();
  const p = d.addPage([612, 792]);
  p.drawText("Titre de la page", { x: 72, y: 700, size: 30, font: await d.embedFont(pdfLib.StandardFonts.HelveticaBold) });
  p.drawImage(await d.embedPng(PNG_1PX), { x: 72, y: 400, width: 200, height: 150 });
  return d.save();
}
async function play(bytes: Uint8Array): Promise<PdfObjectsMessage[]> {
  const out: PdfObjectsMessage[] = [];
  await pdfObjectsJob(pdfjs, { bytes, urls: URLS }, (m) => void out.push(m));
  return out;
}
const pageOf = (ms: readonly PdfObjectsMessage[], k = 0): PdfPagePart => (ms.filter((m) => m.kind === "page")[k] as Extract<PdfObjectsMessage, { kind: "page" }>).part;
const PART: PdfPagePart = { index: 0, ops: new Float32Array([1]), texts: [], images: [], fonts: [], visibleChars: 0, ms: 1 };

describe("corps du Worker d'extraction (OG99, D7, D18)", () => {
  it("pdfObjectsJob : deux pages → start (2, 2), deux pages, done ; flux décodable, texte retrouvé", async () => {
    const ms = await play(await pdfPages(pdfLib, 2));
    expect(ms.map((m) => m.kind)).toEqual(["start", "probe", "page", "page", "done"]); // texte en page 1 : pré-passe d'une page
    expect(ms[0]).toEqual({ kind: "start", total: 2, pages: 2 });
    const part = pageOf(ms);
    const pages = decodeBoardList(part.ops, part.texts);
    expect(pages).toHaveLength(1);
    expect(pages[0]!.objects.some((o) => o.kind === "text" && o.spans.map((s) => s.text).join("").includes("RoomBoard page 1"))).toBe(true);
    expect([part.index, pageOf(ms, 1).index, part.visibleChars > 0, part.ms >= 0, part.fonts.map((f) => f.family)]).toEqual([0, 1, true, true, ["Helvetica"]]);
  });
  it("pdfObjectsJob : une page avec image → PNG au chemin images/p1-….png, cité par le flux", async () => {
    const part = pageOf(await play(await onePage()));
    expect(part.images).toHaveLength(1);
    expect(part.images[0]!.path).toMatch(/^images\/p1-[A-Za-z0-9_-]+\.png$/);
    expect(part.texts).toContain(part.images[0]!.path);
  });
  it("D18 : scan (aucun caractère, une image en page 1) → start puis scan, rien d'extrait", async () => {
    expect(await play(await pdfScan(pdfLib, PNG_1PX))).toEqual([{ kind: "start", total: 1, pages: 1 }, { kind: "probe", page: 1 }, { kind: "scan", total: 1 }]);
  });
  it("pré-passe du scan (D18) : un message de vie par page lue, avant la première page extraite (délai d'inactivité compté par page)", async () => {
    const d = await pdfLib.PDFDocument.create();
    for (let i = 0; i < 3; i++) d.addPage([612, 792]);
    d.addPage([612, 792]).drawText("Enfin du texte", { x: 72, y: 700, size: 30, font: await d.embedFont(pdfLib.StandardFonts.Helvetica) });
    const ms = (await play(await d.save())) as Array<{ kind: string; page?: number }>;
    expect(ms.map((m) => (m.kind === "probe" ? `probe ${m.page}` : m.kind))).toEqual(["start", "probe 1", "probe 2", "probe 3", "probe 4", "page", "page", "page", "page", "done"]);
  });
  it("pdfObjectsJob : PDF illisible → error unreadable avec le message de pdf.js", async () => {
    const ms = await play(new TextEncoder().encode("pas un PDF"));
    expect(ms).toHaveLength(1);
    expect(ms[0]).toMatchObject({ kind: "error", code: "unreadable" });
  });
  it("pdfObjectsJob : mot de passe demandé → error encrypted, « PDF chiffré, non pris en charge »", async () => {
    class PasswordException extends Error {}
    const fake = { OPS: {}, PasswordException, getDocument: () => ({ promise: Promise.reject(new PasswordException("x")), destroy: async () => undefined }) } as unknown as PdfjsObjectsModule;
    const out: PdfObjectsMessage[] = [];
    await pdfObjectsJob(fake, { bytes: new Uint8Array(4), urls: null }, (m) => void out.push(m));
    expect(out).toEqual([{ kind: "error", code: "encrypted", message: "PDF chiffré, non pris en charge" }]);
  });
});

describe("contrôle des messages (OG99, D7)", () => {
  it("collectPdfObjects : poignée de main de pdf.js ignorée ; start, page, done → pages", () => {
    const c = collectPdfObjects();
    expect([c.onPart({ sourceName: "worker", targetName: "main", action: "ready", data: null }), c.onPart({ kind: "start", total: 3, pages: 1 }), c.onPart({ kind: "page", part: PART }), c.onPart({ kind: "done" })]).toEqual(["more", "more", "more", "done"]);
    expect(c.result()).toEqual({ kind: "pages", total: 3, pages: [PART] });
  });
  it("OH68 : part avec zones transmise et contrôlée", () => {
    const zone = { page: 1, path: "zones/p1-z1.png", keep: [4], total: 10, edges: [1, 2], box: [0, 0, 10, 10], scale: 4, codes: { path: 91, paints: [85], pathPaints: [22] }, fallback: [] };
    const c = collectPdfObjects();
    c.onPart({ kind: "start", total: 1, pages: 1 });
    c.onPart({ kind: "page", part: { ...PART, zones: [zone] } });
    c.onPart({ kind: "done" });
    expect(c.result()).toEqual({ kind: "pages", total: 1, pages: [{ ...PART, zones: [zone] }] });
    const bad = collectPdfObjects();
    bad.onPart({ kind: "start", total: 1, pages: 1 });
    expect(() => bad.onPart({ kind: "page", part: { ...PART, zones: [{ path: 3 }] } })).toThrow();
    expect(() => collectPdfObjects().onPart({ kind: "start", total: 1, pages: 1 }) && undefined).not.toThrow();
  });
  it("collectPdfObjects : start puis scan → scan", () => {
    const c = collectPdfObjects();
    c.onPart({ kind: "start", total: 2, pages: 2 });
    expect(c.onPart({ kind: "scan", total: 2 })).toBe("done");
    expect(c.result()).toEqual({ kind: "scan", total: 2 });
  });
  it("collectPdfObjects : error encrypted → PdfEncryptedError ; unreadable → son message ; page mal formée → échec de lecture", () => {
    expect(() => collectPdfObjects().onPart({ kind: "error", code: "encrypted", message: "x" })).toThrow(PdfEncryptedError);
    expect(() => collectPdfObjects().onPart({ kind: "error", code: "unreadable", message: "Invalid PDF structure." })).toThrow("Invalid PDF structure.");
    const c = collectPdfObjects();
    c.onPart({ kind: "start", total: 1, pages: 1 });
    expect(() => c.onPart({ kind: "page", part: { ...PART, ops: [1] } })).toThrow(PDF_OBJECTS_FAILED_MESSAGE);
    expect(() => collectPdfObjects().onPart({ kind: "page", part: PART })).toThrow(PDF_OBJECTS_FAILED_MESSAGE); // page avant start
  });
  it("collectPdfObjects : message de vie de la pré-passe (probe) ignoré après start ; avant start → échec de lecture", () => {
    const c = collectPdfObjects();
    expect([c.onPart({ kind: "start", total: 2, pages: 2 }), c.onPart({ kind: "probe", page: 1 }), c.onPart({ kind: "probe", page: 2 }), c.onPart({ kind: "scan", total: 2 })]).toEqual(["more", "more", "more", "done"]);
    expect(c.result()).toEqual({ kind: "scan", total: 2 });
    expect(() => collectPdfObjects().onPart({ kind: "probe", page: 1 })).toThrow(PDF_OBJECTS_FAILED_MESSAGE);
  });
  it("collectPdfObjects : résultat demandé avant la fin → échec de lecture", () => {
    const c = collectPdfObjects();
    c.onPart({ kind: "start", total: 1, pages: 1 });
    expect(() => c.result()).toThrow(PDF_OBJECTS_FAILED_MESSAGE);
  });
});

describe("client du Worker et parité processus (OG99, DA1, DA2)", () => {
  it("createPdfObjectsReader : un Worker par appel, octets copiés et transférés, Worker arrêté", async () => {
    const posted: Array<{ m: unknown; t: Transferable[] }> = [];
    const terminate = vi.fn();
    const spawn = (): WorkerLike => {
      const w: WorkerLike = {
        onmessage: null,
        onerror: null,
        postMessage: (m, t) => {
          posted.push({ m, t });
          queueMicrotask(() => {
            for (const data of [{ sourceName: "worker", action: "ready" }, { kind: "start", total: 1, pages: 1 }, { kind: "page", part: PART }, { kind: "done" }]) w.onmessage?.({ data });
          });
        },
        terminate,
      };
      return w;
    };
    const bytes = new Uint8Array([1, 2, 3]);
    const reader = createPdfObjectsReader(spawn);
    expect(await reader.extract(bytes, URLS)).toEqual({ kind: "pages", total: 1, pages: [PART] });
    await reader.extract(bytes, null);
    const job = posted[0]!.m as PdfObjectsJob;
    expect([job.bytes === bytes, [...job.bytes], job.urls, posted[0]!.t.length, posted.length, terminate.mock.calls.length]).toEqual([false, [1, 2, 3], URLS, 1, 2, 2]);
  });
  it("createPdfObjectsReader : pré-passe plus longue que le délai, un message de vie par page : délai réarmé, scan rendu", async () => {
    const w = {
      onmessage: null as ((e: { data: unknown }) => void) | null,
      onerror: null as ((e: unknown) => void) | null,
      postMessage() {
        const send = (data: unknown, at: number): void => void setTimeout(() => w.onmessage?.({ data }), at);
        send({ kind: "start", total: 8, pages: 8 }, 0);
        for (let n = 1; n <= 8; n++) send({ kind: "probe", page: n }, 40 * n);
        send({ kind: "scan", total: 8 }, 40 * 9);
      },
      terminate: () => undefined,
    };
    expect(await createPdfObjectsReader(() => w as unknown as WorkerLike, 200).extract(new Uint8Array(4), null)).toEqual({ kind: "scan", total: 8 });
  });
  it("parité (DA2) : le corps joué comme un Worker et extractPdfObjectsInProcess rendent le même résultat", async () => {
    const bytes = await pdfPages(pdfLib, 2);
    const spawn = (): WorkerLike => {
      const w: WorkerLike = {
        onmessage: null,
        onerror: null,
        postMessage: (m) => void pdfObjectsJob(pdfjs, m as PdfObjectsJob, (data) => w.onmessage?.({ data })).catch((e: unknown) => w.onerror?.(e)),
        terminate() {},
      };
      return w;
    };
    const shape = (r: PdfObjectsResult): unknown => (r.kind === "scan" ? r : { ...r, pages: r.pages.map((p) => ({ ...p, ms: 0, ops: Array.from(p.ops) })) });
    expect(shape(await createPdfObjectsReader(spawn).extract(bytes, URLS))).toEqual(shape(await extractPdfObjectsInProcess(pdfjs, bytes, URLS)));
  });
  it("extractPdfObjectsInProcess : PDF illisible → son message ; mot de passe → PdfEncryptedError", async () => {
    await expect(extractPdfObjectsInProcess(pdfjs, new TextEncoder().encode("pas un PDF"))).rejects.toThrow(/./);
    class PasswordException extends Error {}
    const fake = { OPS: {}, PasswordException, getDocument: () => ({ promise: Promise.reject(new PasswordException("x")), destroy: async () => undefined }) } as unknown as PdfjsObjectsModule;
    await expect(extractPdfObjectsInProcess(fake, new Uint8Array(4))).rejects.toBeInstanceOf(PdfEncryptedError);
  });
  it("pdf.js reçoit useWorkerFetch false : dans un Worker il lirait `document` (essai navigateur OG99 T11)", () => {
    expect(PDF_OBJECTS_OPTIONS.useWorkerFetch).toBe(false);
  });
  it("OJ42 : pdf.js décode les JPEG par le navigateur seulement si ce Worker a `ImageDecoder` et une toile hors écran", async () => {
    const options = async (): Promise<unknown> => {
      vi.resetModules();
      return (await import("./pdf-objects-reader")).PDF_OBJECTS_OPTIONS.isImageDecoderSupported;
    };
    try {
      vi.stubGlobal("ImageDecoder", class {});
      vi.stubGlobal("OffscreenCanvas", class {});
      expect(await options()).toBe(true);
      vi.stubGlobal("OffscreenCanvas", undefined);
      expect(await options()).toBe(false);
      vi.stubGlobal("OffscreenCanvas", class {});
      vi.stubGlobal("ImageDecoder", undefined);
      expect(await options()).toBe(false);
    } finally {
      vi.unstubAllGlobals();
      vi.resetModules();
    }
  });
});
