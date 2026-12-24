/**
 * Extraction d'un PDF page par page (OG99, D6, D7, D18, DA1, DA2) : `pdfObjectsJob`, corps du Worker d'extraction (aussi
 * joué en processus par la CLI et les tests) ; `collectPdfObjects`, contrôle des messages reçus ; `createPdfObjectsReader`,
 * client de la page (un Worker jetable par import, `runStream`, délai d'inactivité de 60 s par page) ;
 * `extractPdfObjectsInProcess`, même corps et mêmes contrôles sans Worker. Pré-passe du scan : texte des pages (500 au
 * plus) jusqu'au premier caractère non blanc, un message de vie (`probe`) par page lue, qui réarme le délai ; aucun et une
 * image en page 1 → « scan », rien d'autre n'est extrait.
 * La poignée de main que le worker de pdf.js poste seul à son import (`sourceName`) est ignorée.
 */
import { PDF_MAX_PAGES } from "../core/api";
import { encodeBoardList } from "./board-list";
import { runStream, type WorkerLike } from "./one-shot-worker";
import { encodeBoardImages, pdfPageToBoard, type PdfBoardImage, type PdfFontSeen } from "./pdf-board";
import type { PdfZone } from "./pdf-zones";
import { messageOf } from "./messages";
import { pdfjsBinding, type PdfjsModule } from "./pdf-load";
import { extractPdfPage, type PdfjsObjectsPage, type PdfjsOps } from "./pdf-objects";
import { encryptedInfo, PDF_ENCRYPTED_MESSAGE, PdfEncryptedError, type PdfjsDocument } from "./pdf-render";

export const PDF_OBJECTS_IDLE_MS = 60_000;
export const PDF_OBJECTS_FAILED_MESSAGE = "lecture du PDF interrompue";
/** D6 : polices lues sans DOM (aucune police chargée). OJ42 : les JPEG DeviceRGB sont décodés par le navigateur
 *  (`ImageDecoder`, hors du fil de pdf.js, profil de couleur intégré appliqué comme dans la vue de la page) quand le Worker
 *  l'offre avec une toile hors écran pour lire le cadre ; sinon (Safari sans `ImageDecoder`, Node de la CLI) et pour les JPEG
 *  en gris, CMJN, à masque ou redimensionnés, pdf.js garde son décodeur en JavaScript, comme avant. */
export const PDF_OBJECTS_OPTIONS: Readonly<Record<string, unknown>> = Object.freeze({
  fontExtraProperties: true,
  disableFontFace: true,
  useSystemFonts: false,
  isOffscreenCanvasSupported: false,
  isImageDecoderSupported: typeof ImageDecoder !== "undefined" && typeof OffscreenCanvas !== "undefined",
  isEvalSupported: false,
  useWorkerFetch: false, // sans cela pdf.js lit document.baseURI, absent d'un Worker
  verbosity: 0,
});

/** Ressources de pdf.js (tables de caractères, polices standard, décodeurs) ; `null` : celles du module chargé. */
export interface PdfObjectsUrls {
  readonly cMapUrl: string;
  readonly standardFontDataUrl: string;
  readonly wasmUrl: string;
}
/** Message posté au Worker d'extraction : les octets (copiés, transférés) et les ressources de pdf.js. */
export interface PdfObjectsJob {
  readonly bytes: Uint8Array;
  readonly urls: PdfObjectsUrls | null;
}
/** Une page extraite : flux BoardList codé d'une page, PNG, polices vues, caractères visibles, durée en millisecondes. */
export interface PdfPagePart {
  readonly index: number;
  readonly ops: Float32Array;
  readonly texts: readonly string[];
  readonly images: readonly PdfBoardImage[];
  readonly fonts: readonly PdfFontSeen[];
  readonly visibleChars: number;
  readonly ms: number;
  /** OH68 (T17) : demandes de rendu des zones de la page ; absent : aucune (les parts d'avant gardent leur forme). */
  readonly zones?: readonly PdfZone[];
}
export type PdfObjectsResult = { readonly kind: "scan"; readonly total: number } | { readonly kind: "pages"; readonly total: number; readonly pages: readonly PdfPagePart[] };
export type PdfObjectsMessage =
  | { readonly kind: "start"; readonly total: number; readonly pages: number }
  /** Page `page` de la pré-passe du scan lue : message de vie seul, ignoré par le lecteur (le délai court par page). */
  | { readonly kind: "probe"; readonly page: number }
  | { readonly kind: "scan"; readonly total: number }
  | { readonly kind: "page"; readonly part: PdfPagePart }
  | { readonly kind: "done" }
  | { readonly kind: "error"; readonly code: "encrypted" | "unreadable"; readonly message: string };
/** Module pdf.js chargé, avec sa table des opérateurs (`OPS`) que l'extraction lit. */
export interface PdfjsObjectsModule extends PdfjsModule {
  readonly OPS: PdfjsOps;
}
export interface PdfObjectsReader {
  extract(bytes: Uint8Array, urls: PdfObjectsUrls | null): Promise<PdfObjectsResult>;
}

const ENCRYPTED: PdfObjectsMessage = { kind: "error", code: "encrypted", message: PDF_ENCRYPTED_MESSAGE };
const PAINT_IMAGE = ["paintImageXObject", "paintImageXObjectRepeat", "paintInlineImageXObject", "paintImageMaskXObject"] as const;
/** Le type local `PdfjsPage` (rendu) ne dit pas ce que l'extraction lit : la page réelle de pdf.js porte les deux. */
const pageOf = async (doc: PdfjsDocument, n: number): Promise<PdfjsObjectsPage & { cleanup?(): unknown }> =>
  (await doc.getPage(n)) as unknown as PdfjsObjectsPage & { cleanup?(): unknown };

/** D18 : aucun caractère non blanc sur les `pages` premières pages et une image peinte en page 1 ; `read(n)` après
 *  chaque page lue. */
async function looksScanned(doc: PdfjsDocument, ops: PdfjsOps, pages: number, read: (n: number) => void): Promise<boolean> {
  for (let n = 1; n <= pages; n++) {
    const tc = await (await pageOf(doc, n)).getTextContent();
    read(n);
    if (tc.items.some((it) => typeof (it as { str?: unknown }).str === "string" && /\S/.test((it as { str: string }).str))) return false;
  }
  const paint = new Set(PAINT_IMAGE.map((k) => ops[k]).filter((v): v is number => v !== undefined));
  return (await (await pageOf(doc, 1)).getOperatorList()).fnArray.some((f) => paint.has(f));
}

/**
 * Corps du Worker d'extraction : `start`, un `probe` par page de la pré-passe, puis une `page` par page (500 au plus) et
 * `done` ; ou `start`, des `probe` puis `scan` ; ou une `error` seule (chiffré, illisible). Les tampons d'une page sont
 * transférés, chacun une fois.
 */
export async function pdfObjectsJob(pdfjs: PdfjsObjectsModule, job: PdfObjectsJob, emit: (m: PdfObjectsMessage, transfer: Transferable[]) => void): Promise<void> {
  const urls = job.urls === null ? {} : { cMapUrl: job.urls.cMapUrl, cMapPacked: true, standardFontDataUrl: job.urls.standardFontDataUrl, wasmUrl: job.urls.wasmUrl };
  const binding = pdfjsBinding(pdfjs, { ...PDF_OBJECTS_OPTIONS, ...urls });
  let doc: PdfjsDocument;
  try {
    doc = await binding.open(job.bytes);
  } catch (e) {
    emit(binding.isPasswordError(e) ? ENCRYPTED : { kind: "error", code: "unreadable", message: messageOf(e) }, []);
    return;
  }
  let sent: Promise<unknown> = Promise.resolve(null);
  try {
    // OS5 (P2-6) : calques masqués par le document, comme la vue de la page ; illisibles : tout est montré.
    const layers = await doc.getOptionalContentConfig?.().catch(() => null);
    const visible = (group: unknown): boolean => layers?.isVisible(group) ?? true;
    const meta = await doc.getMetadata().catch(() => null);
    if (meta !== null && encryptedInfo(meta.info)) {
      emit(ENCRYPTED, []);
      return;
    }
    const total = doc.numPages;
    const pages = Math.min(total, PDF_MAX_PAGES);
    emit({ kind: "start", total, pages }, []);
    if (pages === 0) {
      emit({ kind: "done" }, []);
      return;
    }
    // Jusqu'à 500 pages lues avant la première `page` : sans message, le délai d'inactivité courrait sur toute la pré-passe.
    if (await looksScanned(doc, pdfjs.OPS, pages, (n) => emit({ kind: "probe", page: n }, []))) {
      emit({ kind: "scan", total }, []);
      return;
    }
    // OH29 : les PNG d'une page s'encodent pendant l'extraction de la suivante (deux pages au plus en cours) ; les pages
    // partent dans l'ordre. Une promesse en cours ne rejette jamais : son échec est rendu, puis levé à l'attente suivante.
    const failureOf = (e: unknown): unknown => e ?? new Error(PDF_OBJECTS_FAILED_MESSAGE);
    const settled = async (): Promise<void> => {
      const failure = await sent;
      if (failure !== null) throw failure;
    };
    for (let n = 1; n <= pages; n++) {
      const t0 = performance.now();
      const page = await pageOf(doc, n);
      const board = pdfPageToBoard(await extractPdfPage(page, pdfjs.OPS, visible), n - 1);
      // `ms` : extraction puis encodage de cette page, relevé à la fin de l'encodage (sans l'attente de la page précédente).
      const encoded = encodeBoardImages(board.pixels).then((images) => ({ images, ms: performance.now() - t0 }), (e: unknown) => ({ failure: failureOf(e) }));
      await settled();
      sent = encoded
        .then((r) => {
          if ("failure" in r) return r.failure;
          const data = encodeBoardList([board.page]);
          const part: PdfPagePart = { index: n - 1, ops: data.ops, texts: data.texts, images: [...r.images, ...board.svgs], fonts: board.fonts, visibleChars: board.visibleChars, ms: Math.round(r.ms), ...(board.zones.length > 0 ? { zones: board.zones } : {}) };
          // Un tampon cité deux fois dans `transfer` fait échouer `postMessage` (DataCloneError) : chacun une fois.
          const transfer = new Set<ArrayBuffer>([data.ops.buffer as ArrayBuffer, ...r.images.map((im) => im.bytes.buffer as ArrayBuffer), ...board.svgs.map((im) => im.bytes.buffer as ArrayBuffer)]);
          emit({ kind: "page", part }, [...transfer]);
          page.cleanup?.();
          return null;
        })
        .catch(failureOf);
    }
    await settled();
    emit({ kind: "done" }, []);
  } finally {
    await sent; // une page encore en cours part avant la fermeture du document, jamais après
    await doc.destroy().catch(() => undefined);
  }
}

const isStrings = (v: unknown): v is string[] => Array.isArray(v) && v.every((s) => typeof s === "string");
const count = (v: unknown): v is number => typeof v === "number" && Number.isInteger(v) && v >= 0;
function partOf(v: unknown): PdfPagePart | null {
  const p = v as Partial<Record<keyof PdfPagePart, unknown>> | null;
  if (p === null || typeof p !== "object") return null;
  const images = p.images;
  const fonts = p.fonts;
  const ok =
    count(p.index) &&
    p.ops instanceof Float32Array &&
    isStrings(p.texts) &&
    count(p.visibleChars) &&
    typeof p.ms === "number" &&
    Array.isArray(images) &&
    images.every((im) => typeof (im as PdfBoardImage | null)?.path === "string" && (im as PdfBoardImage).bytes instanceof Uint8Array) &&
    Array.isArray(fonts) &&
    fonts.every((f) => typeof (f as PdfFontSeen | null)?.family === "string") &&
    (p.zones === undefined || (Array.isArray(p.zones) && p.zones.every((z) => z !== null && typeof z === "object" && typeof (z as PdfZone).path === "string")));
  return ok ? (p as unknown as PdfPagePart) : null;
}

/** Contrôle des messages, dans l'ordre : `start`, des `page`, puis `done` ; ou `start` puis `scan` ; ou `error`. Un
 *  `probe` après `start` est ignoré (« more » : `runStream` réarme le délai). */
export function collectPdfObjects(): { onPart(d: unknown): "more" | "done"; result(): PdfObjectsResult } {
  let total: number | null = null;
  let scan = false;
  let finished = false;
  const pages: PdfPagePart[] = [];
  const fail = (): never => {
    throw new Error(PDF_OBJECTS_FAILED_MESSAGE);
  };
  return {
    onPart(d) {
      if (d !== null && typeof d === "object" && "sourceName" in d) return "more"; // poignée de main du worker de pdf.js
      const m = d as { kind?: unknown; total?: unknown; pages?: unknown; part?: unknown; code?: unknown; message?: unknown } | null;
      switch (m?.kind) {
        case "start":
          if (total !== null || !count(m.total) || !count(m.pages)) return fail();
          total = m.total;
          return "more";
        case "probe":
          if (total === null || !count((m as { page?: unknown }).page)) return fail();
          return "more";
        case "page": {
          const part = partOf(m.part);
          if (total === null || part === null) return fail();
          pages.push(part);
          return "more";
        }
        case "scan":
          if (total === null) return fail();
          scan = true;
          finished = true;
          return "done";
        case "done":
          if (total === null) return fail();
          finished = true;
          return "done";
        case "error":
          if (m.code === "encrypted") throw new PdfEncryptedError();
          throw new Error(typeof m.message === "string" && m.message !== "" ? m.message : PDF_OBJECTS_FAILED_MESSAGE);
        default:
          return fail();
      }
    },
    result() {
      if (!finished || total === null) return fail();
      return scan ? { kind: "scan", total } : { kind: "pages", total, pages };
    },
  };
}

/** Client de la page : un Worker neuf par import (`spawn`), arrêté par `runStream` ; jamais gardé entre deux imports. */
export function createPdfObjectsReader(spawn: () => WorkerLike, idleMs: number = PDF_OBJECTS_IDLE_MS): PdfObjectsReader {
  return {
    async extract(bytes, urls) {
      const copy = bytes.slice(); // le tampon de l'appelant n'est jamais détaché
      const c = collectPdfObjects();
      await runStream(spawn, { bytes: copy, urls } satisfies PdfObjectsJob, [copy.buffer as ArrayBuffer], idleMs, (d) => c.onPart(d), PDF_OBJECTS_FAILED_MESSAGE);
      return c.result();
    },
  };
}

/** Même corps et mêmes contrôles sans Worker (CLI, tests) : parité Worker / processus (DA2). */
export async function extractPdfObjectsInProcess(pdfjs: PdfjsObjectsModule, bytes: Uint8Array, urls: PdfObjectsUrls | null = null): Promise<PdfObjectsResult> {
  const c = collectPdfObjects();
  let done = false;
  await pdfObjectsJob(pdfjs, { bytes: bytes.slice(), urls }, (m) => {
    if (!done && c.onPart(m) === "done") done = true;
  });
  return c.result();
}
