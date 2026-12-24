/**
 * Conteneur `.roomboard` avec assets, servi dans la page (R10, DAR1) : second module Wasm (`roomboard-formats-wasm`),
 * chargé au premier besoin par le `load` reçu et gardé jusqu'au rechargement (HR6). Port asynchrone, `Blob` en entrée :
 * un Worker pourra le servir sans changer les appelants. Module qui ne se charge pas : `CodecUnavailableError` (repli R7).
 */
import type { SheetBinding } from "./sheet-reader";
import type { WorkerReply } from "./one-shot-worker";

export interface ContainerAsset {
  readonly id: string;
  readonly mime: string;
  readonly blob: Blob;
}

export interface ContainerContents {
  readonly manifest: Uint8Array;
  readonly ybin: Uint8Array;
  /** Triés par empreinte (ordre du conteneur). */
  readonly assets: ReadonlyArray<readonly [string, Blob]>;
  /** Entrées `assets/` ignorées, en français (K11). */
  readonly warnings: readonly string[];
}

export interface ContainerCodec {
  /** Lève `CodecUnavailableError` si le module ne se charge pas ; une Error au message du cœur si le fichier est refusé. */
  read(file: Blob): Promise<ContainerContents>;
  /** Manifeste et `document.ybin` de `saveParts`, puis les assets ; lève si une empreinte ne correspond pas. */
  write(manifest: Uint8Array, ybin: Uint8Array, assets: readonly ContainerAsset[]): Promise<Uint8Array>;
}

export class CodecUnavailableError extends Error {
  constructor(cause: unknown) {
    super(`module des images indisponible : ${cause instanceof Error ? cause.message : String(cause)}`);
    this.name = "CodecUnavailableError";
  }
}

/** Forme du lecteur généré par wasm-bindgen (`ContainerReader`). */
export interface ReaderBinding {
  manifest(): Uint8Array;
  ybin(): Uint8Array;
  asset_count(): number;
  asset_id(i: number): string | undefined;
  asset_bytes(i: number): Uint8Array | undefined;
  warnings(): string[];
  free(): void;
}

/** Forme du module généré (`apps/web/src/wasm-formats/roomboard_formats_wasm.js`), après son initialisation. */
export interface FormatsBinding {
  readonly ContainerReader: { open(file: Uint8Array): ReaderBinding };
  write_container(
    manifest: Uint8Array,
    ybin: Uint8Array,
    ids: string[],
    mimes: string[],
    sizes: Uint32Array,
    bytes: Uint8Array,
  ): Uint8Array;
}

/** Module `formats` avec la lecture des classeurs (C10b, F28) : servi seulement dans le Worker de `sheet-worker.ts`. */
export interface SheetFormatsBinding extends FormatsBinding {
  readonly SheetReader: { open(bytes: Uint8Array): SheetBinding };
}

/** Vrai si le module chargé expose `SheetReader` (module construit après C10b). */
export function hasSheetReader(m: FormatsBinding): m is SheetFormatsBinding {
  return typeof (m as Partial<SheetFormatsBinding>).SheetReader?.open === "function";
}

/** Module `formats` avec l'écrivain PDF vectoriel (C12, PF22, krilla) : servi seulement dans `pdf-vector-worker.ts`. */
export interface PdfFormatsBinding extends FormatsBinding {
  write_pdf_pages(ops: Float32Array, texts: string[], fonts: Uint8Array, font_sizes: Uint32Array, images: Uint8Array, image_sizes: Uint32Array): Uint8Array;
  /** OS5 (R6-3) : pages (rangs) à caractère absent de la police, écrit en carré vide ; absente d'un module d'avant. */
  pdf_missing_pages?(ops: Float32Array, texts: string[], fonts: Uint8Array, font_sizes: Uint32Array): Uint32Array;
}

/** Vrai si le module chargé expose `write_pdf_pages` (module construit après C12) ; faux : PNG en repli (PC14). */
export function hasPdfWriter(m: FormatsBinding): m is PdfFormatsBinding {
  return typeof (m as Partial<PdfFormatsBinding>).write_pdf_pages === "function";
}

/** Message reçu par le corps du Worker d'écriture PDF (`pdfJobReply`, cli-lot3, D38) : listes et octets concaténés. */
export interface PdfJob {
  readonly ops: Float32Array;
  readonly texts: string[];
  readonly fonts: Uint8Array;
  readonly fontSizes: Uint32Array;
  readonly images: Uint8Array;
  readonly imageSizes: Uint32Array;
}
export const PDF_WRITER_MISSING_MESSAGE = "module de l'écrivain PDF indisponible";

/**
 * Corps du Worker d'écriture PDF (cli-lot3, D38, DA13) : `{ bytes, missing }` (tampon transféré) ou `{ error }`. Une panique Wasm
 * (`RuntimeError`) est relancée (D29) : la coquille du Worker la rend en `{ error }`, `inlineWorker` en `onerror`.
 */
export function pdfJobReply(mod: FormatsBinding, job: PdfJob): WorkerReply {
  try {
    if (!hasPdfWriter(mod)) throw new Error(PDF_WRITER_MISSING_MESSAGE);
    // OS5 : lettres et accents séparés (collage depuis macOS) réunis : la police a « é », pas toujours l'accent seul.
    const texts = job.texts.map((t) => t.normalize("NFC"));
    const bytes = mod.write_pdf_pages(job.ops, texts, job.fonts, job.fontSizes, job.images, job.imageSizes);
    const missing = Array.from(mod.pdf_missing_pages?.(job.ops, texts, job.fonts, job.fontSizes) ?? []);
    return { data: { bytes, missing }, transfer: [bytes.buffer as ArrayBuffer] };
  } catch (err) {
    if (err instanceof WebAssembly.RuntimeError) throw err; // D29 : la panique remonte (coquille ou inlineWorker)
    return { data: { error: err instanceof Error ? err.message : String(err) }, transfer: [] };
  }
}

/** Module `formats` avec les calculs de pixels (C5, I17) : servi seulement dans le Worker de `pixel-worker.ts`. */
export interface PixelFormatsBinding extends FormatsBinding {
  image_transparent(px: Uint8Array, w: number, h: number, r: number, g: number, b: number, tolerance: number, soft: number, contiguous: boolean): void;
  image_adjust(px: Uint8Array, brightness: number, contrast: number): void;
  /** OG23 (T10) : baguette depuis le point (`x`, `y`) du bitmap ; absente d'un module d'avant T10 (`image_transparent`). */
  image_transparent_seed?(px: Uint8Array, w: number, h: number, r: number, g: number, b: number, tolerance: number, soft: number, x: number, y: number): void;
  /** C6b (B17) : `clear` efface la zone (`r`, `g`, `b` ignorés) ; rend le nombre de pixels changés. */
  image_flood_fill(px: Uint8Array, w: number, h: number, x: number, y: number, tolerance: number, r: number, g: number, b: number, clear: boolean): number;
}

/** Vrai si le module chargé expose les calculs de pixels (module construit après C5). */
export function hasPixels(m: FormatsBinding): m is PixelFormatsBinding {
  const p = m as Partial<PixelFormatsBinding>;
  return typeof p.image_transparent === "function" && typeof p.image_adjust === "function" && typeof p.image_flood_fill === "function";
}

/** Forme du lecteur de tableaux généré par wasm-bindgen (`BoardReader` de `roomboard-formats-wasm`, C13). */
export interface BoardBinding {
  ops(): Float32Array;
  texts(): string[];
  warnings(): string[];
  free(): void;
}

/** Module `formats` avec les tableaux `.iwb`, `.ubz` et `.notebook` (C13, DA2) : servi seulement dans `board-worker.ts`. */
export interface BoardFormatsBinding extends FormatsBinding {
  readonly BoardReader: { open(xml: Uint8Array, dialect: string, firstPage: number): BoardBinding };
  write_board_xml(ops: Float32Array, texts: string[], format: string): string[];
  /** Ordre des pages d'un `.notebook` lu dans `imsmanifest.xml` (lot 2, N6) ; lève « fichier endommagé : … ». */
  notebook_order(manifest: Uint8Array): string[];
}

/** Module `formats` avec le lecteur de paperboards `.flipchart` (C13 lot 3) : entrées i = `data[ends[i-1]..ends[i]]`. */
export interface FlipchartBinding extends FormatsBinding {
  readonly FlipchartReader: { open(names: string[], data: Uint8Array, ends: Uint32Array): BoardBinding };
}

/** Vrai si le module chargé expose `FlipchartReader` (module construit après C13 lot 3). */
export function hasFlipchartReader(m: FormatsBinding): m is FlipchartBinding {
  return typeof (m as Partial<FlipchartBinding>).FlipchartReader?.open === "function";
}

/** Vrai si le module chargé expose le lecteur, l'écrivain et l'ordre des tableaux (module construit après C13 lot 2). */
export function hasBoardReader(m: FormatsBinding): m is BoardFormatsBinding {
  const b = m as Partial<BoardFormatsBinding>;
  return typeof b.BoardReader?.open === "function" && typeof b.write_board_xml === "function" && typeof b.notebook_order === "function";
}

export function createPageCodec(load: () => Promise<FormatsBinding>): ContainerCodec {
  let loading: Promise<FormatsBinding> | null = null;
  const binding = async (): Promise<FormatsBinding> => {
    loading ??= load();
    try {
      return await loading;
    } catch (e) {
      loading = null; // un nouvel essai au prochain besoin
      throw new CodecUnavailableError(e);
    }
  };
  return {
    async read(file) {
      const mod = await binding();
      const reader = mod.ContainerReader.open(new Uint8Array(await file.arrayBuffer()));
      try {
        const assets: Array<readonly [string, Blob]> = [];
        for (let i = 0; i < reader.asset_count(); i++) {
          const id = reader.asset_id(i);
          const bytes = reader.asset_bytes(i);
          // wasm-bindgen rend un tableau neuf sur un ArrayBuffer à lui : le Blob le prend sans copie.
          if (id !== undefined && bytes !== undefined) assets.push([id, new Blob([bytes as Uint8Array<ArrayBuffer>])] as const);
        }
        return { manifest: reader.manifest(), ybin: reader.ybin(), assets, warnings: reader.warnings() };
      } finally {
        reader.free();
      }
    },
    async write(manifest, ybin, assets) {
      const mod = await binding();
      const chunks = await Promise.all(assets.map(async (a) => new Uint8Array(await a.blob.arrayBuffer())));
      const bytes = new Uint8Array(chunks.reduce((n, c) => n + c.byteLength, 0));
      let at = 0;
      for (const c of chunks) {
        bytes.set(c, at);
        at += c.byteLength;
      }
      return mod.write_container(
        manifest,
        ybin,
        assets.map((a) => a.id),
        assets.map((a) => a.mime),
        Uint32Array.from(chunks, (c) => c.byteLength),
        bytes,
      );
    },
  };
}
