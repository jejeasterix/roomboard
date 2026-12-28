import { SHADOW_MARGIN, snapshotName } from "../engine/render/solid-shadow";
import { RELIEF_REACH } from "../engine/render/relief";
import { decodePDFRawStream, degrees, PDFArray, PDFDict, PDFDocument, PDFName, PDFObjectCopier, PDFPage, PDFRawStream, PDFStream, rgb, StandardFonts } from "pdf-lib";
import { describe, expect, it, vi } from "vitest";
import type { Bounds, CurtainView, ElementView, SpotlightView } from "../core/api";
import { realCore } from "../test-support/real-core";
import { frameTemplateFor } from "../engine/frame-template";
import { addFrame } from "../engine/frames";
import {
  exportPdf,
  pageColorOf,
  PDF_OUTSIDE_FRAMES_MESSAGE,
  PDF_RASTER_MESSAGE,
  placement,
  viewBox,
  type ExportBackdrop,
  type ExportDeps,
  type ExportResult,
  type ExportSource,
  type OverlayProducer,
  type OverlayRequest,
  type PdfLib,
} from "./pdf-export";

const A = "ab".repeat(32);
const B = "cd".repeat(32);
const bytesOf = (b64: string): Uint8Array => Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
const PNG_1PX = bytesOf("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==");
const PNG_2PX = bytesOf("iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAYAAABytg0kAAAAFElEQVR4nGP4z8DwHwyBNBAwNAAAR0sIeRPxYNAAAAAASUVORK5CYII=");
const rectOf = (w: number, h: number): Bounds => ({ x0: 0, y0: 0, x1: 1920, y1: (h * 1920) / w });

async function sourcePdf(o: { pages?: number; rotate?: number; rotates?: readonly number[]; crop?: readonly [number, number, number, number]; label?: string } = {}): Promise<Uint8Array> {
  const d = await PDFDocument.create();
  const font = await d.embedFont(StandardFonts.Helvetica);
  const n = o.rotates?.length ?? o.pages ?? 3;
  for (let i = 1; i <= n; i++) {
    const p = d.addPage([612, 792]);
    p.drawText(`${o.label ?? "RoomBoard page"} ${i}`, { x: 72, y: 700, size: 24, font });
    const r = o.rotates?.[i - 1] ?? o.rotate;
    if (r !== undefined) p.setRotation(degrees(r));
    if (o.crop !== undefined) p.setCropBox(...o.crop);
  }
  return d.save();
}
interface FakePage {
  readonly backdrop?: Partial<ExportBackdrop> | null;
  readonly elements?: number;
  readonly bounds?: Bounds;
  readonly grid?: boolean;
  /** DA4 : champs du cadre (`PageView` du cœur) ; absents : 1920 × 1080, Page. */
  readonly mode?: string;
  readonly height?: number;
  /** OI75 : couleur de la page (`PageView.background`) ; absente : le blanc d'avant. */
  readonly background?: string;
}
function source(pages: readonly FakePage[]): ExportSource {
  const at = (id: string): FakePage | undefined => pages[Number(id.slice(1).split("e")[0])];
  return {
    pageIds: () => pages.map((_, i) => `p${i}`),
    elementIds: (id) => Array.from({ length: at(id)?.elements ?? 0 }, (_, k) => `${id}e${k}`),
    bounds: (ids) => (ids[0] === undefined ? null : (at(ids[0])?.bounds ?? { x0: 100, y0: 100, x1: 200, y1: 200 })),
    page: (id) => {
      const p = at(id);
      if (p === undefined) return null;
      const backdrop = p.backdrop === undefined || p.backdrop === null ? null : { asset: A, kind: "pdf-page", page: 0, rect: rectOf(612, 792), ...p.backdrop };
      return { backdrop, grid: p.grid === true ? { visible: true } : null, width: 1920, height: p.height ?? 1080, mode: p.mode ?? "page", ...(p.background === undefined ? {} : { background: p.background }) };
    },
  };
}
const store = (files: Record<string, Uint8Array>) => ({ get: (id: string) => (files[id] === undefined ? undefined : new Blob([new Uint8Array(files[id])])) });
const pngProducer = (seen: OverlayRequest[] = []): OverlayProducer => ({
  pages: async (reqs) => {
    seen.push(...reqs);
    return reqs.map(() => ({ kind: "png" as const, bytes: PNG_1PX }));
  },
});
/** Page dont la copie lève, après avoir copié ses ressources (dernière entrée du dictionnaire de page). */
const boobyTrap = (d: PDFDocument): PDFDict => {
  const b = PDFDict.withContext(d.context);
  b.clone = () => {
    throw new Error("objet abîmé");
  };
  return b;
};
const lib = (o: { refuse?: boolean; damaged?: readonly number[] } = {}): PdfLib & { loads: () => number } => {
  const load = vi.fn(async (bytes: Uint8Array, opts?: Parameters<typeof PDFDocument.load>[1]) => {
    if (o.refuse === true) throw new Error("Failed to parse PDF document (line:0 col:0 offset=0): No PDF header found");
    const d = await PDFDocument.load(bytes, opts);
    for (const i of o.damaged ?? []) d.getPages()[i]?.node.set(PDFName.of("Booby"), boobyTrap(d));
    return d;
  });
  const PDF = { create: (opts?: Parameters<typeof PDFDocument.create>[0]) => PDFDocument.create(opts), load } as unknown as PdfLib["PDFDocument"];
  return { PDFDocument: PDF, PDFObjectCopier, PDFName, PDFPage, degrees, rgb, loads: () => load.mock.calls.length };
};
/** Dépendances d'un export : la page d'origine se recopie, jamais en image (patron écarté (2), U34). */
const deps = (o: { lib?: PdfLib; overlay?: OverlayProducer } & Partial<ExportDeps> = {}): ExportDeps => ({
  loadPdfLib: async () => o.lib ?? lib(),
  overlay: o.overlay ?? pngProducer(),
  alive: () => true,
  rasterPage: async () => {
    throw new Error("rasterPage appelé : la page d'origine devait être recopiée");
  },
  ...o,
});
async function done(p: Promise<ExportResult | null>): Promise<ExportResult> {
  const r = await p;
  if (r === null) throw new Error("export arrêté");
  return r;
}
async function xobjects(bytes: Uint8Array): Promise<string[][]> {
  const d = await PDFDocument.load(bytes);
  return d.getPages().map((p) => {
    const xo = p.node.Resources()?.lookupMaybe(PDFName.of("XObject"), PDFDict);
    return xo === undefined ? [] : xo.keys().map((k) => String(xo.lookup(k, PDFStream).dict.get(PDFName.of("Subtype"))));
  });
}
/** Nombre d'objets police du PDF (un par ressource partagée si les pages sont recopiées d'un seul bloc). */
async function fontObjects(bytes: Uint8Array): Promise<number> {
  const d = await PDFDocument.load(bytes);
  let n = 0;
  for (const [, o] of d.context.enumerateIndirectObjects()) if (o instanceof PDFDict && o.get(PDFName.of("Type")) === PDFName.of("Font")) n++;
  return n;
}
async function sizes(bytes: Uint8Array): Promise<number[][]> {
  return (await PDFDocument.load(bytes)).getPages().map((p) => [p.getWidth(), p.getHeight()].map((v) => Math.round(v * 1000) / 1000));
}
async function openPdfjs(bytes: Uint8Array) {
  const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
  const task = pdfjs.getDocument({ data: bytes.slice() });
  return { pdfjs, doc: await task.promise, close: () => task.destroy() };
}
async function texts(bytes: Uint8Array): Promise<string[]> {
  const { doc, close } = await openPdfjs(bytes);
  const out: string[] = [];
  for (let i = 1; i <= doc.numPages; i++) {
    const c = await (await doc.getPage(i)).getTextContent();
    out.push(c.items.map((it) => ("str" in it ? it.str : "")).join(""));
  }
  await close();
  return out;
}
type Matrix = readonly [number, number, number, number, number, number];
const compose = (m: Matrix, n: Matrix): Matrix => [
  m[0] * n[0] + m[2] * n[1],
  m[1] * n[0] + m[3] * n[1],
  m[0] * n[2] + m[2] * n[3],
  m[1] * n[2] + m[3] * n[3],
  m[0] * n[4] + m[2] * n[5] + m[4],
  m[1] * n[4] + m[3] * n[5] + m[5],
];
const r3 = (v: number): number => Math.round(v * 1000) / 1000 + 0;
/**
 * Images dessinées sur chaque page, vues par pdf.js comme l'écran les voit (`pdf-render.ts`, viewport à l'échelle 1) :
 * taille en pixels, coins haut gauche, haut droit, bas droit de l'image dans le viewport (points, origine en haut à gauche).
 */
async function imageDraws(bytes: Uint8Array): Promise<{ readonly px: number[]; readonly corners: number[][]; readonly view: number[] }[][]> {
  const { pdfjs, doc, close } = await openPdfjs(bytes);
  const out: { px: number[]; corners: number[][]; view: number[] }[][] = [];
  for (let i = 1; i <= doc.numPages; i++) {
    const page = await doc.getPage(i);
    const vp = page.getViewport({ scale: 1 });
    const ops = await page.getOperatorList();
    const stack: Matrix[] = [];
    let ctm: Matrix = [1, 0, 0, 1, 0, 0];
    const draws: { px: number[]; corners: number[][]; view: number[] }[] = [];
    ops.fnArray.forEach((fn, k) => {
      const args = ops.argsArray[k] as unknown[];
      if (fn === pdfjs.OPS.save) stack.push(ctm);
      else if (fn === pdfjs.OPS.restore) ctm = stack.pop() ?? [1, 0, 0, 1, 0, 0];
      else if (fn === pdfjs.OPS.transform) ctm = compose(ctm, args as unknown as Matrix);
      else if (fn === pdfjs.OPS.paintImageXObject) {
        const at = (u: number, v: number): number[] => vp.convertToViewportPoint(ctm[0] * u + ctm[2] * v + ctm[4], ctm[1] * u + ctm[3] * v + ctm[5]).map(r3);
        draws.push({ px: [Number(args[1]), Number(args[2])], corners: [at(0, 1), at(1, 1), at(1, 0)], view: [r3(vp.width), r3(vp.height)] });
      }
    });
    out.push(draws);
  }
  await close();
  return out;
}
/** Une image qui couvre exactement la page vue, haut gauche en haut à gauche (aucune rotation ni décalage). */
const covering = (px: number, w: number, h: number) => ({ px: [px, px], corners: [[0, 0], [w, 0], [w, h]], view: [w, h] });
const pdfPages = (n: number, extra: (i: number) => Partial<FakePage> = () => ({})): FakePage[] =>
  Array.from({ length: n }, (_, i) => ({ backdrop: { page: i }, ...extra(i) }));

describe("export PDF annoté (PF20, PF21)", () => {
  it("pages d'origine sans contenu : recopiées telles quelles, aucune superposition demandée, texte gardé", async () => {
    const produce = vi.fn(async () => []);
    const r = await done(exportPdf(source(pdfPages(3)), store({ [A]: await sourcePdf() }), deps({ overlay: { pages: produce } })));
    expect([r.pages, r.cut, r.annotated, r.rasterized]).toEqual([3, false, true, false]);
    expect(produce).not.toHaveBeenCalled();
    expect(await xobjects(r.bytes)).toEqual([[], [], []]);
    expect(await texts(r.bytes)).toEqual(["RoomBoard page 1", "RoomBoard page 2", "RoomBoard page 3"]);
  });

  it("S1 : un trait en page 2 : une image superposée en page 2 seulement, texte « RoomBoard page 2 » gardé", async () => {
    const seen: OverlayRequest[] = [];
    const r = await done(exportPdf(source(pdfPages(3, (i) => (i === 1 ? { elements: 1 } : {}))), store({ [A]: await sourcePdf() }), deps({ overlay: pngProducer(seen) })));
    expect(seen).toEqual([{ pageId: "p1", rect: rectOf(612, 792), box: { w: 612, h: 792 } }]);
    expect(await xobjects(r.bytes)).toEqual([[], ["/Image"], []]);
    expect((await texts(r.bytes))[1]).toBe("RoomBoard page 2");
  });

  it("OI77 (D16) : page scannée lue (cache + lignes de texte, aucun trait) : la superposition qui recouvre la page d'origine est demandée, une seule image par-dessus", async () => {
    const seen: OverlayRequest[] = [];
    const r = await done(exportPdf(source([{ backdrop: { page: 0 }, elements: 4 }]), store({ [A]: await sourcePdf({ pages: 1 }) }), deps({ overlay: pngProducer(seen) })));
    expect(seen).toEqual([{ pageId: "p0", rect: rectOf(612, 792), box: { w: 612, h: 792 } }]);
    expect(await xobjects(r.bytes)).toEqual([["/Image"]]);
  });

  it("page tournée de 90° : boîte vue 792 × 612, superposition dans la boîte vue, texte gardé (Review Focus 1)", async () => {
    const seen: OverlayRequest[] = [];
    const doc = source([{ backdrop: { page: 0, rect: rectOf(792, 612) }, elements: 1, bounds: { x0: 10, y0: 10, x1: 20, y1: 20 } }]);
    const r = await done(exportPdf(doc, store({ [A]: await sourcePdf({ pages: 1, rotate: 90 }) }), deps({ overlay: pngProducer(seen) })));
    expect(seen[0]?.box).toEqual({ w: 792, h: 612 });
    expect(await xobjects(r.bytes)).toEqual([["/Image"]]);
    expect(await texts(r.bytes)).toEqual(["RoomBoard page 1"]);
    expect(r.cut).toBe(false);
  });

  it("page sans fond PDF : page neuve de 842 pt, hauteur max(1080, bas du contenu) × 842 / 1920 ; pas « annoté » (PF20, HPF2-3)", async () => {
    const seen: OverlayRequest[] = [];
    const r = await done(exportPdf(source([{}, { elements: 2, bounds: { x0: 0, y0: 0, x1: 300, y1: 2000 } }]), store({}), deps({ overlay: pngProducer(seen) })));
    expect(await sizes(r.bytes)).toEqual([
      [842, 473.625],
      [842, Math.round(((2000 * 842) / 1920) * 1000) / 1000],
    ]);
    expect(seen).toEqual([{ pageId: "p1", rect: { x0: 0, y0: 0, x1: 1920, y1: 2000 }, box: { w: 842, h: (2000 * 842) / 1920 } }]);
    expect([r.annotated, r.cut]).toEqual([false, false]);
  });

  it("OI75 : page neuve de couleur : rectangle plein de la couleur de la page sous la superposition (une image transparente laisse voir la couleur) ; page blanche ou recopiée : rien de plus", async () => {
    const pdf = await sourcePdf({ pages: 1 });
    const r = await done(exportPdf(source([{ background: "#1d4ed8", elements: 1 }, { background: "#ffffff", elements: 1 }, {}, { background: "#1d4ed8", backdrop: {} }]), store({ [A]: pdf }), deps()));
    const out = await PDFDocument.load(r.bytes);
    const ops = out.getPages().map((pg) => {
      const c = pg.node.Contents();
      const streams = c === undefined ? [] : c instanceof PDFArray ? c.asArray().map((x) => out.context.lookup(x)) : [c];
      return streams.map((x) => (x instanceof PDFRawStream ? new TextDecoder().decode(decodePDFRawStream(x).decode()) : "")).join("\n");
    });
    // 0x1d / 255 = 0,114 ; 0x4e / 255 = 0,306 ; 0xd8 / 255 = 0,847 ; rectangle 842 × 473,625 rempli (pdf-lib : m, l, h, f)
    // avant l'image de la superposition.
    expect(ops[0]).toMatch(/0\.11\d* 0\.30\d* 0\.84\d* rg[\s\S]*0 0 m\n0 473\.625 l\n842 473\.625 l\n842 0 l\nh\nf\n[\s\S]*Do/);
    for (const k of [1, 2, 3]) expect(ops[k], `page ${k}`).not.toMatch(/\nh\nf\n/); // aucun rectangle plein
  });

  it("OI75 : pageColorOf : écritures de l'écran (tryParseColor) ; blanc, transparent, nom CSS, absent : null", () => {
    expect(pageColorOf("#1d4ed8")).toEqual({ rgb: [0x1d / 255, 0x4e / 255, 0xd8 / 255], opacity: 1 });
    expect(pageColorOf("#00F")).toEqual({ rgb: [0, 0, 1], opacity: 1 });
    expect(pageColorOf("#ff000080")).toEqual({ rgb: [1, 0, 0], opacity: 0x80 / 255 });
    expect(pageColorOf("rgb(255, 0, 0)")).toEqual({ rgb: [1, 0, 0], opacity: 1 });
    for (const c of ["#ffffff", "#FFF", "#ffffffff", "#12345600", "transparent", "navy", "", undefined]) expect(pageColorOf(c), String(c)).toBeNull();
  });

  it("contenu sous la page PDF : cut ; contenu dans la page : pas cut (PF20, Review Focus 4)", async () => {
    const pdf = await sourcePdf({ pages: 1 });
    const out = await done(exportPdf(source([{ backdrop: { page: 0 }, elements: 1, bounds: { x0: 100, y0: 2400, x1: 200, y1: 2600 } }]), store({ [A]: pdf }), deps()));
    const inside = await done(exportPdf(source([{ backdrop: { page: 0 }, elements: 1 }]), store({ [A]: pdf }), deps()));
    expect([out.cut, inside.cut]).toEqual([true, false]);
  });

  it("page au-delà du PDF d'origine (page 7 d'un PDF de 3) : page neuve, aucune erreur (PC7, Review Focus 5)", async () => {
    const r = await done(exportPdf(source([{ backdrop: { page: 7 } }]), store({ [A]: await sourcePdf() }), deps()));
    // DA4 : page neuve au cadre de `pageFrame`, étendu au bas du fond (612 × 792 à 1920 de large), comme à l'écran.
    expect(await sizes(r.bytes)).toEqual([[842, Math.round(((792 * 842) / 612) * 1000) / 1000]]);
    expect(r.annotated).toBe(false);
  });

  it("deux sources (pages insérées) : chacune chargée une fois ; pages dans l'ordre du document (PF20, S4)", async () => {
    const l = lib();
    const doc = source([{ backdrop: { page: 0 } }, { backdrop: { asset: B, page: 0 } }, { backdrop: { page: 1 } }]);
    const r = await done(exportPdf(doc, store({ [A]: await sourcePdf(), [B]: await sourcePdf({ pages: 1, label: "Autre page" }) }), deps({ lib: l })));
    expect(l.loads()).toBe(2);
    expect(await texts(r.bytes)).toEqual(["RoomBoard page 1", "Autre page 1", "RoomBoard page 2"]);
  });

  it("superposition en page PDF (lot c) : posée comme page embarquée (/Form) ; mêmes octets chargés une fois (S5)", async () => {
    const overlay = await PDFDocument.create();
    // pdf-lib refuse d'embarquer une page sans flux de contenu (MissingPageContentsEmbeddingError) : un trait par page.
    for (let k = 0; k < 2; k++) overlay.addPage([612, 792]).drawRectangle({ x: 10, y: 10, width: 5, height: 5 });
    const bytes = await overlay.save();
    const l = lib();
    const producer: OverlayProducer = { pages: async (reqs) => reqs.map((_, k) => ({ kind: "pdf" as const, bytes, index: k })) };
    const r = await done(exportPdf(source(pdfPages(2, () => ({ elements: 1 }))), store({ [A]: await sourcePdf({ pages: 2 }) }), deps({ lib: l, overlay: producer })));
    expect(await xobjects(r.bytes)).toEqual([["/Form"], ["/Form"]]);
    expect(l.loads()).toBe(2);
  });

  it("police partagée par 3 pages d'origine : recopiée une seule fois dans la sortie (copyPages groupé)", async () => {
    const r = await done(exportPdf(source(pdfPages(3)), store({ [A]: await sourcePdf({ pages: 3 }) }), deps()));
    expect(await fontObjects(r.bytes)).toBe(1);
  });

  it("une page abîmée sur trois : les deux autres sont recopiées, police une seule fois, la police de la page abîmée n'est pas restée orpheline, la page abîmée passe en image", async () => {
    const raster = vi.fn(async (_asset: string, _index: number) => ({ png: PNG_2PX, w: 612, h: 792 }));
    const r = await done(exportPdf(source(pdfPages(3)), store({ [A]: await sourcePdf({ pages: 3 }) }), deps({ lib: lib({ damaged: [0] }), rasterPage: raster })));
    expect([r.pages, r.rasterized, raster.mock.calls.map((c) => c[1])]).toEqual([3, true, [0]]);
    expect(await texts(r.bytes)).toEqual(["", "RoomBoard page 2", "RoomBoard page 3"]);
    expect(await fontObjects(r.bytes)).toBe(1);
  });

  it("superpositions vectorielles de pages partageant une police : police embarquée une seule fois (embedPages groupé)", async () => {
    const overlay = await sourcePdf({ pages: 3 });
    const producer: OverlayProducer = { pages: async (reqs) => reqs.map((_, k) => ({ kind: "pdf" as const, bytes: overlay, index: k })) };
    const r = await done(exportPdf(source([{ elements: 1 }, { elements: 1 }, { elements: 1 }]), store({}), deps({ overlay: producer })));
    expect(await fontObjects(r.bytes)).toBe(1);
  });

  it("octets stables : deux exports du même document donnent les mêmes octets (PC16)", async () => {
    const pdf = await sourcePdf();
    const run = async () => (await done(exportPdf(source(pdfPages(3, (i) => (i === 1 ? { elements: 1 } : {}))), store({ [A]: pdf }), deps()))).bytes;
    expect(Array.from(await run())).toEqual(Array.from(await run()));
  });

  it("PDF refusé par pdf-lib mais ouvert par pdf.js : pages d'origine en image sous l'annotation, avis, aucun refus (PF20)", async () => {
    const l = lib({ refuse: true });
    const seen: OverlayRequest[] = [];
    const raster = vi.fn(async (_asset: string, index: number) => (index < 3 ? { png: PNG_2PX, w: 612, h: 792 } : null));
    const doc = source(pdfPages(3, (i) => (i === 1 ? { elements: 1 } : {})));
    const r = await done(exportPdf(doc, store({ [A]: await sourcePdf() }), deps({ lib: l, overlay: pngProducer(seen), rasterPage: raster })));
    expect([r.pages, r.cut, r.annotated, r.rasterized]).toEqual([3, false, true, true]);
    expect(PDF_RASTER_MESSAGE).toBe("PDF d'origine non recopié : pages en image");
    expect(raster.mock.calls).toEqual([
      [A, 0],
      [A, 1],
      [A, 2],
    ]);
    expect(l.loads()).toBe(1);
    expect(seen).toEqual([{ pageId: "p1", rect: rectOf(612, 792), box: { w: 612, h: 792 } }]);
    // Page en image d'abord (2 px), superposition ensuite (1 px) : l'annotation reste au-dessus.
    expect(await imageDraws(r.bytes)).toEqual([[covering(2, 612, 792)], [covering(2, 612, 792), covering(1, 612, 792)], [covering(2, 612, 792)]]);
  });

  it("PDF que pdf-lib charge mais dont getPageCount lève (en-tête seul) : compté comme un refus, repli en image (PF20)", async () => {
    const junk = new TextEncoder().encode("%PDF-1.7\nn'importe quoi");
    const raster = vi.fn(async (_asset: string, index: number) => (index === 0 ? { png: PNG_2PX, w: 612, h: 792 } : null));
    const r = await done(exportPdf(source(pdfPages(1)), store({ [A]: junk }), deps({ rasterPage: raster })));
    expect([r.pages, r.rasterized]).toEqual([1, true]);
    expect(raster).toHaveBeenCalledTimes(1);
  });

  it("PDF chargé par pdf-lib mais à 0 page : compté comme un refus, repli en image, pas une page neuve (PF20)", async () => {
    // pdf-lib gonfle lui-même un document vide à 1 page : le « 0 page » vient d'un `load` qui rend un arbre vide.
    const base = lib();
    const l: PdfLib = { ...base, PDFDocument: { create: base.PDFDocument.create, load: async () => ({ getPageCount: () => 0 }) } as unknown as PdfLib["PDFDocument"] };
    const raster = vi.fn(async () => ({ png: PNG_2PX, w: 612, h: 792 }));
    const r = await done(exportPdf(source(pdfPages(1)), store({ [A]: await sourcePdf() }), deps({ lib: l, rasterPage: raster })));
    expect([r.pages, r.rasterized, raster.mock.calls.length]).toEqual([1, true, 1]);
    expect(await sizes(r.bytes)).toEqual([[612, 792]]);
  });

  it("copyPages qui lève sur un PDF chargé mais abîmé : repli en image, pas « Export impossible » (PF20)", async () => {
    const base = lib();
    const damaged = { getPageCount: () => 3 };
    const l: PdfLib = { ...base, PDFDocument: { ...base.PDFDocument, create: base.PDFDocument.create, load: async () => damaged } as unknown as PdfLib["PDFDocument"] };
    const raster = vi.fn(async () => ({ png: PNG_2PX, w: 612, h: 792 }));
    const r = await done(exportPdf(source(pdfPages(1)), store({ [A]: await sourcePdf() }), deps({ lib: l, rasterPage: raster })));
    expect([r.pages, r.rasterized, raster.mock.calls.length]).toEqual([1, true, 1]);
  });

  it("repli en image où rasterPage rend null : page blanche signalée par rasterMissing, jamais muette ; PC7 inchangé", async () => {
    const r = await done(exportPdf(source(pdfPages(1)), store({ [A]: await sourcePdf() }), deps({ lib: lib({ refuse: true }), rasterPage: async () => null })));
    expect([r.pages, r.rasterized, r.rasterMissing]).toEqual([1, false, true]);
    const ok = await done(exportPdf(source([{ backdrop: { page: 7 } }]), store({ [A]: await sourcePdf() }), deps()));
    expect(ok.rasterMissing).toBe(false);
  });

  it("onglet fermé pendant l'export : arrêt propre (null), document jamais relu après la libération (DAPF3, PF19)", async () => {
    let closed = false;
    let readsAfter = 0;
    const base = source(pdfPages(2, () => ({ elements: 1 })));
    const freed = <T extends unknown[], R>(f: (...a: T) => R) => (...a: T): R => {
      if (closed) {
        readsAfter++;
        throw new Error("null pointer passed to rust");
      }
      return f(...a);
    };
    const doc: ExportSource = { pageIds: freed(base.pageIds), elementIds: freed(base.elementIds), bounds: freed(base.bounds), page: freed(base.page) };
    const produce = vi.fn(async () => []);
    const pdf = await sourcePdf({ pages: 2 });
    const close = async (): Promise<PdfLib> => {
      closed = true; // `dispose` de l'onglet pendant le chargement de pdf-lib (board-session.ts:363)
      return lib();
    };
    const r = await exportPdf(doc, store({ [A]: pdf }), deps({ loadPdfLib: close, overlay: { pages: produce }, alive: () => !closed }));
    expect(r).toBeNull();
    expect(readsAfter).toBe(0);
    expect(produce).not.toHaveBeenCalled();
  });
});

describe("placement de la superposition (/Rotate, CropBox)", () => {
  const cb = { x: 10, y: 20, width: 600, height: 800 };
  it("coin et rotation pour /Rotate 0, 90, 180, 270 sur une CropBox décalée ; angles ramenés au quart (Review Focus 1)", () => {
    expect([0, 90, 180, 270, -90, 450].map((r) => placement(cb, r))).toEqual([
      { x: 10, y: 20, rotate: 0 },
      { x: 610, y: 20, rotate: 90 },
      { x: 610, y: 820, rotate: 180 },
      { x: 10, y: 820, rotate: 270 },
      { x: 10, y: 820, rotate: 270 },
      { x: 610, y: 20, rotate: 90 },
    ]);
  });
  it("boîte vue : largeur et hauteur échangées à 90° et 270°", () => {
    expect([0, 90, 180, 270].map((r) => viewBox(cb, r))).toEqual([
      { w: 600, h: 800 },
      { w: 800, h: 600 },
      { w: 600, h: 800 },
      { w: 800, h: 600 },
    ]);
  });
  it("vue par pdf.js comme à l'écran : la superposition couvre la page vue, haut gauche en haut à gauche, pour /Rotate 0, 90, 180, 270 et CropBox décalée", async () => {
    const rotates = [0, 90, 180, 270];
    const crop = [30, 40, 500, 700] as const;
    const view = (r: number): readonly [number, number] => (r % 180 === 0 ? [500, 700] : [700, 500]);
    const doc = source(rotates.map((r, i) => ({ backdrop: { page: i, rect: rectOf(...view(r)) }, elements: 1 })));
    const seen: OverlayRequest[] = [];
    const r = await done(exportPdf(doc, store({ [A]: await sourcePdf({ rotates, crop }) }), deps({ overlay: pngProducer(seen) })));
    expect(seen.map((q) => [q.box.w, q.box.h])).toEqual(rotates.map(view));
    expect(await imageDraws(r.bytes)).toEqual(rotates.map((q) => [covering(1, ...view(q))]));
    expect(await texts(r.bytes)).toEqual(["RoomBoard page 1", "RoomBoard page 2", "RoomBoard page 3", "RoomBoard page 4"]);
  });
});

describe("rectangle d'une page neuve et cadre de page (DA4, T9)", () => {
  const image = (rect: Bounds): Partial<ExportBackdrop> => ({ kind: "image", page: null, rect });

  it("infini : rectangle du contenu ; vide : 1920 × 1080", async () => {
    const seen: OverlayRequest[] = [];
    const content = { x0: -400, y0: -100, x1: 600, y1: 400 };
    const doc = source([
      { mode: "infinite", elements: 1, bounds: content },
      { mode: "infinite" },
      { mode: "infinite", elements: 1, bounds: content, backdrop: image({ x0: 0, y0: 0, x1: 1000, y1: 800 }) },
    ]);
    const r = await done(exportPdf(doc, store({}), deps({ overlay: pngProducer(seen) })));
    expect(seen.map((q) => [q.pageId, q.rect])).toEqual([
      ["p0", content],
      ["p2", { x0: -400, y0: -100, x1: 1000, y1: 800 }],
    ]);
    expect(await sizes(r.bytes)).toEqual([
      [842, (500 * 842) / 1000],
      [842, 473.625],
      [842, Math.round(((900 * 842) / 1400) * 1000) / 1000],
    ]);
    expect(seen[0]?.box).toEqual({ w: 842, h: (500 * 842) / 1000 });
  });

  it("OT90 : l'ombre d'un objet en relief élargit une page infinie ; un objet qui tient dans la page n'en change pas le format", async () => {
    const seen: OverlayRequest[] = [];
    const at = (y1: number): Bounds => ({ x0: 0, y0: y1 - 48, x1: 48, y1 });
    const base = source([{ mode: "infinite", elements: 1, bounds: at(48) }, { elements: 1, bounds: at(1075) }, { elements: 1, bounds: at(2000) }]);
    const unit = { kind: "shape", transform: [1, 0, 0, 1, 0, 0], style: { color: "#1e1e1e", width: 2 }, shape: { shape: "rect", w: 48, h: 48, fill: "#ffd43b" }, look: { relief: "block" } };
    const doc: ExportSource = { ...base, pageIds: () => base.pageIds(), elementIds: (p) => base.elementIds(p), bounds: (i) => base.bounds(i), page: (p) => base.page(p), element: () => unit as never };
    await done(exportPdf(doc, store({}), deps({ overlay: pngProducer(seen) })));
    expect(seen.map((q) => q.rect)).toEqual([
      { x0: 0, y0: 0, x1: 48 + RELIEF_REACH[0], y1: 48 + RELIEF_REACH[1] },
      { x0: 0, y0: 0, x1: 1920, y1: 1080 },
      { x0: 0, y0: 0, x1: 1920, y1: 2000 + RELIEF_REACH[1] },
    ]);
  });

  it("OU88 : l'ombre d'un solide élargit une page infinie, jamais un cadre fixe, même déjà dépassé", async () => {
    const seen: OverlayRequest[] = [];
    const at = (y1: number): Bounds => ({ x0: 0, y0: y1 - 200, x1: 100, y1 });
    const base = source([{ mode: "infinite", elements: 1, bounds: at(200) }, { elements: 1, bounds: at(1100) }]);
    const solid = { kind: "model3d", transform: [1, 0, 0, 1, 0, 0], model3d: { w: 100, h: 200, snapshot: "n" } };
    const doc: ExportSource = { ...base, pageIds: () => base.pageIds(), elementIds: (p) => base.elementIds(p), bounds: (i) => base.bounds(i), page: (p) => base.page(p), element: (id) => ({ ...solid, transform: [1, 0, 0, 1, 0, id.startsWith("p1") ? 900 : 0] }) as never, asset: () => ({ name: snapshotName("Cube.glb", true) }) };
    await done(exportPdf(doc, store({}), deps({ overlay: pngProducer(seen) })));
    expect(seen.map((q) => q.rect)).toEqual([
      { x0: 0, y0: 0, x1: 100 * (1 + SHADOW_MARGIN), y1: 200 * (1 + SHADOW_MARGIN) },
      { x0: 0, y0: 0, x1: 1920, y1: 1100 },
    ]);
  });

  it("OT91 : un billet au vrai dessin sort en dessin schématique quand la règle d'impression le refuse, et l'export le dit", async () => {
    const note = (k: number, x: number): { el: unknown; box: Bounds } => ({
      el: { kind: "shape", transform: [k, 0, 0, k, x, 0], style: { color: "#1e1e1e", width: 2 }, shape: { shape: "rect", w: 360, h: 186, fill: "#e9ecef", label: "5 €\nspécimen" }, look: { relief: "slab", money: "EUR/note/500" } },
      box: { x0: x, y0: 0, x1: x + 360 * k, y1: 186 * k },
    });
    // Page de 1 920 unités sur 297 mm : un billet posé est à 46 %.
    const cases: ReadonlyArray<readonly [ReturnType<typeof note>, boolean]> = [
      [note(1, 0), false], [note(1.6, 0), false], [note(2, 0), true], [note(2.6, 0), true], [note(2.8, 0), false],
      [note(1.6, 1500), true], // coupé par le bord : plus d'un tiers de la surface
      [note(1, 1700), false], // coupé, mais petit
      [note(2, 5000), false], // hors de la page
      [{ ...note(1.6, 0), box: { x0: -1.6, y0: -1.6, x1: 577.6, y1: 299.2 } }, false], // contre le bord : le trait déborde, pas le billet
    ];
    for (const [i, [n, plain]] of cases.entries()) {
      const seen: OverlayRequest[] = [];
      const base = source([{ elements: 1, bounds: n.box }]);
      const doc: ExportSource = { ...base, element: () => n.el as never };
      const r = await done(exportPdf(doc, store({}), deps({ overlay: pngProducer(seen) })));
      expect([...(seen[0]!.plainNotes ?? [])], `cas ${i}`).toEqual(plain ? ["p0e0"] : []);
      expect(r.plainNotes ?? false, `cas ${i}`).toBe(plain);
    }
  });

  it("OT91 : un billet coupé par un cadre est refusé au-delà d'un tiers, page ordinaire ou fond PDF", async () => {
    // Largeur qui imprime le billet à 70 % (page de 297 mm) ou à 60 % (PDF de 216 mm) : permis entier, trop grand coupé.
    for (const [pdf, w] of [[false, 540], [true, 640]] as const) {
      const d = realCore.blank();
      const p = d.pageIds()[0]!;
      addFrame(d, frameTemplateFor(realCore), p, "landscape", { x0: 200, y0: 200, x1: 1400, y1: 200 + 1200 / Math.SQRT2 }, { steps: 0 });
      const id = d.apply({ type: "AddShape", page: p, shape: "rect", x0: 1060, y0: 220, x1: 1060 + w, y1: 220 + (w * 62) / 120, style: { color: "#1e1e1e", width: 2 }, fill: "#e9ecef" }).ids[0]!;
      d.apply({ type: "SetShapeLabel", id, label: "5 €\nspécimen" });
      d.apply({ type: "SetStyle", ids: [id], patch: { relief: "slab", money: "EUR/note/500" } });
      const seen: OverlayRequest[] = [];
      const doc: ExportSource = { pageIds: () => d.pageIds(), elementIds: (q) => d.elementIds(q), bounds: (i) => d.bounds(i), element: (i) => d.element(i), elementIdsOfKind: (q, k) => d.elementIdsOfKind(q, k),
        page: (q) => ({ ...d.page(q)!, backdrop: pdf ? { asset: A, kind: "pdf-page", page: 0, rect: rectOf(842, 595) } : null }) };
      const r = await done(exportPdf(doc, store({ [A]: await sourcePdf({ pages: 1 }) }), { ...deps({ overlay: pngProducer(seen) }), wholePages: true }));
      expect([...(seen[0]!.plainNotes ?? [])], `fond PDF : ${pdf}`).toEqual([id]);
      expect(r.plainNotes).toBe(true);
      d.free();
    }
  });

  it("page : règle actuelle, à partir de pageFrame (cadre étendu vers le bas par le fond, puis jusqu'au contenu)", async () => {
    const seen: OverlayRequest[] = [];
    const doc = source([
      { elements: 1, bounds: { x0: 0, y0: 0, x1: 300, y1: 1200 }, backdrop: image({ x0: 0, y0: 0, x1: 1920, y1: 1500 }) },
      { mode: "page", elements: 1, bounds: { x0: 0, y0: 0, x1: 300, y1: 2000 } },
    ]);
    await done(exportPdf(doc, store({}), deps({ overlay: pngProducer(seen) })));
    expect(seen.map((q) => q.rect)).toEqual([
      { x0: 0, y0: 0, x1: 1920, y1: 1500 },
      { x0: 0, y0: 0, x1: 1920, y1: 2000 },
    ]);
  });
});

describe("export PDF : rideau et projecteur (OH13, #14)", () => {
  it("OH13 (#14) : une page à rideau et projecteur s'exporte au même PDF, avec les mêmes demandes de dessin, que sans eux", async () => {
    const curtain: CurtainView = { top: 270, bottom: 810, left: null, right: null };
    const spotlight: SpotlightView = { shape: "rect", x: 100, y: 50, w: 400, h: 300, shade: 0.6 };
    const base = source(pdfPages(2, () => ({ elements: 1 })));
    // Source bâtie comme celle de l'onglet fermé (`:340`) : mêmes fonctions, la vue de page porte en plus rideau et projecteur.
    const covered: ExportSource = {
      pageIds: base.pageIds,
      elementIds: base.elementIds,
      bounds: base.bounds,
      page: (id) => {
        const v = base.page(id);
        return v === null ? null : Object.assign({}, v, { curtain, spotlight });
      },
    };
    expect(covered.page("p0")).toMatchObject({ curtain, spotlight });
    const pdf = await sourcePdf({ pages: 2 });
    const seenBare: OverlayRequest[] = [];
    const seenCovered: OverlayRequest[] = [];
    const bare = await done(exportPdf(base, store({ [A]: pdf }), deps({ overlay: pngProducer(seenBare) })));
    const covers = await done(exportPdf(covered, store({ [A]: pdf }), deps({ overlay: pngProducer(seenCovered) })));
    expect(seenBare.length).toBeGreaterThan(0);
    expect(seenCovered).toEqual(seenBare);
    expect({ ...covers, bytes: null }).toEqual({ ...bare, bytes: null });
    expect(covers.bytes).toEqual(bare.bytes);
  });
});

/** OI68 : cadre d'une fausse page ; `a4` : vue 210 × 297 (ou 297 × 210) mise à l'échelle par `transform`, comme le gabarit. */
interface FakeFrame {
  readonly rect: Bounds;
  readonly a4?: "portrait" | "landscape";
}
interface FramedPage {
  readonly frames?: readonly FakeFrame[];
  readonly items?: readonly Bounds[];
  readonly background?: string;
  /** Fond `pdf-page` (page 0 de l'asset A). */
  readonly pdf?: boolean;
}
/** Document à cadres : cadres d'abord dans la pile (sous le contenu, D6), ordre de la pile = ordre des diapos ; le cœur ne
 *  rend aucune boîte pour un cadre (D27). */
function framedSource(pages: readonly FramedPage[]): ExportSource {
  const at = (id: string): FramedPage | undefined => pages[Number(/^p(\d+)/.exec(id)?.[1] ?? -1)];
  const frameIds = (page: string): string[] => (at(page)?.frames ?? []).map((_, k) => `${page}f${k}`);
  const itemIds = (page: string): string[] => (at(page)?.items ?? []).map((_, k) => `${page}i${k}`);
  const part = (id: string): { frame?: FakeFrame; item?: Bounds } => {
    const m = /^p\d+([fi])(\d+)$/.exec(id);
    if (m === null) return {};
    const k = Number(m[2]);
    return m[1] === "f" ? { frame: at(id)?.frames?.[k] } : { item: at(id)?.items?.[k] };
  };
  return {
    pageIds: () => pages.map((_, i) => `p${i}`),
    elementIds: (page) => [...frameIds(page), ...itemIds(page)],
    elementIdsOfKind: (page, kind) => (kind === "frame" ? frameIds(page) : []),
    element: (id): ElementView | null => {
      const { frame: f, item } = part(id);
      if (item !== undefined) return { id, kind: "unknown", transform: [1, 0, 0, 1, 0, 0], unknown: { sourceKind: "autre", w: 1, h: 1 } };
      if (f === undefined) return null;
      const [w, h] = f.a4 === "portrait" ? [210, 297] : f.a4 === "landscape" ? [297, 210] : [f.rect.x1 - f.rect.x0, f.rect.y1 - f.rect.y0];
      return { id, kind: "unknown", transform: [(f.rect.x1 - f.rect.x0) / w, 0, 0, (f.rect.y1 - f.rect.y0) / h, f.rect.x0, f.rect.y0], unknown: { sourceKind: "frame", w, h } };
    },
    bounds: (ids) => {
      let out: Bounds | null = null;
      for (const id of ids) {
        const b = part(id).item;
        if (b !== undefined) out = out === null ? b : { x0: Math.min(out.x0, b.x0), y0: Math.min(out.y0, b.y0), x1: Math.max(out.x1, b.x1), y1: Math.max(out.y1, b.y1) };
      }
      return out;
    },
    page: (id) => {
      const p = at(id);
      if (p === undefined) return null;
      const backdrop = p.pdf === true ? { asset: A, kind: "pdf-page", page: 0, rect: rectOf(612, 792) } : null;
      return { backdrop, grid: null, width: 1920, height: 1080, mode: "page", ...(p.background === undefined ? {} : { background: p.background }) };
    },
  };
}
/** MediaBox [x, y, largeur, hauteur] de chaque page, relue du PDF produit. */
async function mediaBoxes(bytes: Uint8Array): Promise<number[][]> {
  return (await PDFDocument.load(bytes)).getPages().map((p) => {
    const b = p.getMediaBox();
    return [b.x, b.y, b.width, b.height];
  });
}
/** Pages relues attendues à 0,01 pt près, coin en (0, 0). */
function expectPages(got: readonly number[][], want: readonly (readonly [number, number])[]): void {
  expect(got.length, "nombre de pages").toBe(want.length);
  for (const [i, w] of want.entries()) {
    const g = got[i] ?? [];
    expect([g[0], g[1]], `page ${i + 1} : origine`).toEqual([0, 0]);
    expect(Math.abs((g[2] ?? NaN) - w[0]), `page ${i + 1} : largeur ${g[2]} au lieu de ${w[0]}`).toBeLessThanOrEqual(0.01);
    expect(Math.abs((g[3] ?? NaN) - w[1]), `page ${i + 1} : hauteur ${g[3]} au lieu de ${w[1]}`).toBeLessThanOrEqual(0.01);
  }
}
const PORTRAIT: readonly [number, number] = [595.28, 841.89];
const LANDSCAPE: readonly [number, number] = [841.89, 595.28];
/** A4 en unités monde (4 par mm) : portrait à gauche, paysage à droite. */
const A4_LEFT: FakeFrame = { rect: { x0: 0, y0: 0, x1: 840, y1: 1188 }, a4: "portrait" };
const A4_RIGHT: FakeFrame = { rect: { x0: 3000, y0: 0, x1: 4188, y1: 840 }, a4: "landscape" };

describe("export PDF par cadre (OI68, D20-D22, DA5)", () => {
  it("OI68 deux cadres A4 : 2 pages, 841,89 × 595,28 puis 595,28 × 841,89 (ordre des diapos, tolérance 0,01)", async () => {
    // Paysage d'abord dans la pile mais à droite : l'ordre suit les diapos, jamais la position.
    const r = await done(exportPdf(framedSource([{ frames: [A4_RIGHT, A4_LEFT], items: [{ x0: 100, y0: 100, x1: 200, y1: 1500 }] }]), store({}), deps()));
    expect(r.pages).toBe(2);
    expectPages(await mediaBoxes(r.bytes), [LANDSCAPE, PORTRAIT]);
  });

  it("OI68 cadres posés par addFrame : le document s'exporte tel quel, A4 exact, ordre des diapos", async () => {
    const doc = realCore.blank();
    const page = doc.pageIds()[0] ?? "";
    const tally = { steps: 0 };
    addFrame(doc, frameTemplateFor(realCore), page, "landscape", A4_RIGHT.rect, tally);
    addFrame(doc, frameTemplateFor(realCore), page, "portrait", A4_LEFT.rect, tally);
    const seen: OverlayRequest[] = [];
    const r = await done(exportPdf(doc, store({}), deps({ overlay: pngProducer(seen) })));
    expectPages(await mediaBoxes(r.bytes), [LANDSCAPE, PORTRAIT]);
    expect(seen.map((q) => q.rect)).toEqual([A4_RIGHT.rect, A4_LEFT.rect]);
    doc.free();
  });

  it("OI68 cadre A4 étiré sans garder ses proportions : page aux proportions du cadre (842 × 500,15), plus A4", async () => {
    // Vue 210 × 297 du gabarit portrait, échelles x 2000/210 et y 1188/297 : ce n'est plus un A4.
    const stretched: FakeFrame = { rect: { x0: 0, y0: 0, x1: 2000, y1: 1188 }, a4: "portrait" };
    const r = await done(exportPdf(framedSource([{ frames: [stretched], items: [{ x0: 100, y0: 100, x1: 200, y1: 200 }] }]), store({}), deps()));
    expectPages(await mediaBoxes(r.bytes), [[842, (842 * 1188) / 2000]]);
  });

  it("OI68 cadre libre 400 × 300 : page 842 × 631,5", async () => {
    const r = await done(exportPdf(framedSource([{ frames: [{ rect: { x0: 100, y0: 100, x1: 500, y1: 400 } }], items: [{ x0: 150, y0: 150, x1: 250, y1: 250 }] }]), store({}), deps()));
    expectPages(await mediaBoxes(r.bytes), [[842, 631.5]]);
  });

  it("OI68 requêtes de superposition : rect = rect de chaque cadre (jamais étendu jusqu'au contenu), une image par page", async () => {
    const seen: OverlayRequest[] = [];
    const f0 = { x0: 0, y0: 0, x1: 800, y1: 600 };
    const f1 = { x0: 1000, y0: 0, x1: 1400, y1: 300 };
    // Membre de f0 (centre dedans) qui dépasse le bas du cadre : coupé au bord, la page ne s'allonge pas.
    const doc = framedSource([{ frames: [{ rect: f0 }, { rect: f1 }, A4_RIGHT], items: [{ x0: 100, y0: 400, x1: 300, y1: 2000 }] }]);
    const r = await done(exportPdf(doc, store({}), deps({ overlay: pngProducer(seen) })));
    expect(seen).toEqual([
      { pageId: "p0", rect: f0, box: { w: 842, h: 631.5 } },
      { pageId: "p0", rect: f1, box: { w: 842, h: 631.5 } },
      { pageId: "p0", rect: A4_RIGHT.rect, box: { w: LANDSCAPE[0], h: LANDSCAPE[1] } },
    ]);
    expect(await xobjects(r.bytes)).toEqual([["/Image"], ["/Image"], ["/Image"]]);
  });

  it("OI68 couleur de page : peinte à la taille de chaque cadre (clé = page et cadre)", async () => {
    const r = await done(exportPdf(framedSource([{ background: "#1d4ed8", frames: [A4_LEFT, { rect: { x0: 1000, y0: 0, x1: 1400, y1: 300 } }] }]), store({}), deps()));
    const out = await PDFDocument.load(r.bytes);
    const ops = out.getPages().map((pg) => {
      const c = pg.node.Contents();
      const streams = c === undefined ? [] : c instanceof PDFArray ? c.asArray().map((x) => out.context.lookup(x)) : [c];
      return streams.map((x) => (x instanceof PDFRawStream ? new TextDecoder().decode(decodePDFRawStream(x).decode()) : "")).join("\n");
    });
    expect(ops[0]).toMatch(/0\.11\d* 0\.30\d* 0\.84\d* rg[\s\S]*0 0 m\n0 841\.89 l\n595\.28 841\.89 l\n595\.28 0 l\nh\nf\n/);
    expect(ops[1]).toMatch(/0\.11\d* 0\.30\d* 0\.84\d* rg[\s\S]*0 0 m\n0 631\.5 l\n842 631\.5 l\n842 0 l\nh\nf\n/);
  });

  it("OI68 élément hors des cadres : outsideFrames vrai ; tout dedans : faux", async () => {
    const frame = { rect: { x0: 0, y0: 0, x1: 400, y1: 300 } };
    const inside = { x0: 10, y0: 10, x1: 50, y1: 50 };
    const astride = { x0: 300, y0: 200, x1: 600, y1: 350 }; // centre (450, 275) dehors
    const member = { x0: 300, y0: 200, x1: 450, y1: 350 }; // centre (375, 275) dedans, dépasse : coupé, pas « hors »
    const out = await done(exportPdf(framedSource([{ frames: [frame], items: [inside, astride] }]), store({}), deps()));
    const all = await done(exportPdf(framedSource([{ frames: [frame], items: [inside, member] }]), store({}), deps()));
    const none = await done(exportPdf(framedSource([{ items: [{ x0: 5000, y0: 5000, x1: 5100, y1: 5100 }] }]), store({}), deps()));
    expect([out.outsideFrames, all.outsideFrames, none.outsideFrames]).toEqual([true, false, false]);
    expect(PDF_OUTSIDE_FRAMES_MESSAGE).toBe("du contenu hors des cadres n'est pas exporté");
  });

  it("OI68 wholePages : 1 page comme avant", async () => {
    const seen: OverlayRequest[] = [];
    const doc = framedSource([{ frames: [A4_RIGHT, A4_LEFT], items: [{ x0: 100, y0: 100, x1: 200, y1: 200 }, { x0: 9000, y0: 100, x1: 9100, y1: 200 }] }]);
    const r = await done(exportPdf(doc, store({}), deps({ overlay: pngProducer(seen), wholePages: true })));
    expect([r.pages, r.outsideFrames]).toEqual([1, false]);
    expect(await sizes(r.bytes)).toEqual([[842, 473.625]]);
    expect(seen).toEqual([{ pageId: "p0", rect: { x0: 0, y0: 0, x1: 1920, y1: 1080 }, box: { w: 842, h: 473.625 } }]);
  });

  it("OI68 page sans cadre : octets de requêtes et tailles identiques à avant", async () => {
    const b = { x0: 0, y0: 0, x1: 300, y1: 2000 };
    const before: OverlayRequest[] = [];
    const now: OverlayRequest[] = [];
    const old = await done(exportPdf(source([{}, { elements: 2, bounds: b }]), store({}), deps({ overlay: pngProducer(before) })));
    const r = await done(exportPdf(framedSource([{}, { items: [b, b] }]), store({}), deps({ overlay: pngProducer(now) })));
    expect(now).toEqual(before);
    expect(now).toEqual([{ pageId: "p1", rect: { x0: 0, y0: 0, x1: 1920, y1: 2000 }, box: { w: 842, h: (2000 * 842) / 1920 } }]);
    expect(await sizes(r.bytes)).toEqual(await sizes(old.bytes));
    expect(r.bytes).toEqual(old.bytes);
    expect([r.pages, r.cut, r.annotated, r.outsideFrames, old.outsideFrames]).toEqual([2, false, false, false, false]);
  });

  it("OI68 page à fond pdf-page : cadres ignorés", async () => {
    const seen: OverlayRequest[] = [];
    const doc = framedSource([{ pdf: true, frames: [A4_LEFT, { rect: { x0: 1000, y0: 0, x1: 1400, y1: 300 } }], items: [{ x0: 5000, y0: 100, x1: 5100, y1: 200 }] }]);
    const r = await done(exportPdf(doc, store({ [A]: await sourcePdf({ pages: 1 }) }), deps({ overlay: pngProducer(seen) })));
    expect([r.pages, r.annotated, r.outsideFrames]).toEqual([1, true, false]);
    expect(await sizes(r.bytes)).toEqual([[612, 792]]);
    expect(seen).toEqual([{ pageId: "p0", rect: rectOf(612, 792), box: { w: 612, h: 792 } }]);
  });

  it("OI68 document mêlé : pages dans l'ordre du document, cadres dans l'ordre des diapos", async () => {
    const doc = framedSource([{ items: [{ x0: 0, y0: 0, x1: 10, y1: 10 }] }, { frames: [A4_RIGHT, A4_LEFT] }, { pdf: true, frames: [A4_LEFT] }]);
    const r = await done(exportPdf(doc, store({ [A]: await sourcePdf({ pages: 1 }) }), deps()));
    expectPages(await mediaBoxes(r.bytes), [[842, 473.625], LANDSCAPE, PORTRAIT, [612, 792]]);
  });
});

describe("OS5 (W2-2) : page d'origine reprise par deux pages (page dupliquée)", () => {
  it("chaque page exportée ne porte que sa superposition, polices partagées", async () => {
    // pdf-lib écrit `/Contents` en tableau : cas d'un PDF annoté déjà exporté par RoomBoard.
    const doc = source([{ backdrop: {}, elements: 1 }, { backdrop: {}, elements: 1 }]);
    const r = await done(exportPdf(doc, store({ [A]: await sourcePdf({ pages: 1 }) }), deps()));
    const streams = (await PDFDocument.load(r.bytes)).getPages().map((p) => (p.node.Contents() as PDFArray).asArray().map(String));
    expect(streams.map((s) => s.length)).toEqual([4, 4]); // q, page d'origine, Q, une superposition
    expect(streams[0]!.filter((s) => streams[1]!.includes(s)).length).toBeLessThan(4);
    expect(streams[0]![3]).not.toBe(streams[1]![3]);
    expect(await fontObjects(r.bytes)).toBe(1);
  });
});
