/**
 * Producteur vectoriel de la superposition (C12, PF22, DAPF4, lot c) : `paintContent` (même code que l'écran, D7)
 * enregistré par `RecordingContext2D`, une page `krilla` par requête (taille = boîte vue, échelle = points par unité),
 * écrite dans un Worker jetable du module `formats` (`write_pdf_pages`, `runOnce`). Même interface que le producteur PNG
 * (`pdf-overlay.ts`) : ids lus avant le premier `await`, `deps.alive()` relu avant chaque dessin. Images citées passées
 * en PNG ou JPEG, les autres converties en PNG ; Liberation Sans en quatre faces (HPF1-5). Page sans dessin : null
 * (pdf-lib refuse d'embarquer une page vide). `fallbackOverlay` garde le PNG en repli (PC14).
 *
 * Jamais d'instance du module `formats` gardée dans la page (à l'inverse de `createPageCodec`) : une panique de `krilla`
 * casserait celle qui enregistre les `.roomboard` (HR6). Un Worker neuf par export, arrêté après la réponse.
 */
import type { CoreDocument } from "../core/api";
import type { AssetStore } from "../core/asset-store";
import type { ImageSource } from "../engine/render/image-cache";
import { NOTE_MIME, noteFile, notesOf } from "../engine/render/money-notes";
import { Canvas2DRenderer, exportPainterOptions } from "../engine/render/canvas2d";
import { RecordingContext2D, RecordingPath, type RecordedList } from "../engine/render/record-ctx";
import type { PdfJob } from "../platform/container";
import { kindOfMime, probeSize } from "../platform/image-import";
import { runOnce, type WorkerLike } from "../platform/one-shot-worker";
import { typed } from "./container-io";
import type { Overlay, OverlayProducer } from "./pdf-export";
import { bakeAll, type BakeDoc, type BakeImage, type ContentPainter } from "./pdf-overlay";
import { pixelKey } from "../core/image-params";

export const PDF_WORKER_TIMEOUT_MS = 60_000;
export const PDF_WRITE_FAILED_MESSAGE = "écriture du PDF interrompue";
/** Faces 0 normal, 1 gras, 2 italique, 3 gras italique (table de T11), servies sous `./pdfjs/standard_fonts/` (T3). */
export const PDF_FONT_FILES = ["LiberationSans-Regular.ttf", "LiberationSans-Bold.ttf", "LiberationSans-Italic.ttf", "LiberationSans-BoldItalic.ttf"] as const;

/** `missing` (OS5, R6-3) : appelé avec les rangs des pages à caractère absent de la police, s'il y en a. */
export type PdfWriter = (list: RecordedList, fonts: readonly Uint8Array[], images: readonly Uint8Array[], missing?: (pages: readonly number[]) => void) => Promise<Uint8Array>;

export interface VectorOverlayDeps {
  readonly doc: BakeDoc & Pick<CoreDocument, "elementIds">;
  /** OJ9 : cuit les réglages de pixels d'une image (PNG pleine résolution) ; absent : bitmap brut. */
  readonly bake?: BakeImage;
  readonly assets: Pick<AssetStore, "get">;
  /** Faux dès que l'onglet est fermé : plus aucun dessin (il relirait le document libéré). */
  alive(): boolean;
  /** Vrai contexte : couleurs normalisées et `measureText` (mêmes lignes qu'à l'écran). */
  readonly measure: Pick<CanvasRenderingContext2D, "fillStyle" | "font" | "measureText">;
  painter(ctx: CanvasRenderingContext2D, images: ImageSource): ContentPainter;
  fonts(): Promise<readonly Uint8Array[]>;
  /** Image d'un autre type que PNG ou JPEG convertie en PNG (décodage du navigateur). */
  toPng(blob: Blob, mime: string): Promise<Uint8Array>;
  readonly write: PdfWriter;
}

const cat = (xs: readonly Uint8Array[]): Uint8Array => {
  const out = new Uint8Array(xs.reduce((n, x) => n + x.length, 0));
  let at = 0;
  for (const x of xs) {
    out.set(x, at);
    at += x.length;
  }
  return out;
};

/** Écriture dans un Worker jetable (patron C10b, `runOnce`) ; réponse `{ bytes }` ou `{ error }`. Octets copiés : la
 *  liste de l'appelant n'est pas détachée par le transfert. */
export function workerPdfWriter(spawn: () => WorkerLike): PdfWriter {
  return (list, fonts, images, missing) => {
    const job: PdfJob = {
      ops: list.ops.slice(),
      texts: [...list.texts],
      fonts: cat(fonts),
      fontSizes: Uint32Array.from(fonts.map((f) => f.length)),
      images: cat(images),
      imageSizes: Uint32Array.from(images.map((i) => i.length)),
    };
    return runOnce(
      spawn,
      job,
      [job.ops.buffer, job.fonts.buffer, job.images.buffer],
      PDF_WORKER_TIMEOUT_MS,
      (d) => {
        const r = typeof d === "object" && d !== null ? (d as { bytes?: unknown; missing?: unknown; error?: unknown }) : {};
        if (r.bytes instanceof Uint8Array) {
          if (Array.isArray(r.missing) && r.missing.length > 0) missing?.(r.missing as number[]);
          return r.bytes;
        }
        throw new Error(typeof r.error === "string" ? r.error : PDF_WRITE_FAILED_MESSAGE);
      },
      PDF_WRITE_FAILED_MESSAGE,
    );
  };
}

/** Peintre du contenu pour la superposition vectorielle (cli-lot3, D37) : celui de l'écran, chemins enregistrés
 *  (`RecordingPath`, aucun `Path2D`) ; seule définition, l'amorce de la page et la CLI l'appellent. */
export function vectorPainter(doc: CoreDocument): VectorOverlayDeps["painter"] {
  return (ctx, images) => new Canvas2DRenderer(ctx, null, doc, exportPainterOptions(images, { makePath: () => new RecordingPath() as unknown as Path2D }));
}

/** Jeton d'une image citée : `drawImage` l'enregistre tel quel, ses octets sont lus après le dessin. Taille naturelle
 *  lue dans l'en-tête (`probeSize`, comme l'import) : un fond de case la lit comme celle d'un bitmap pour « couvrir »
 *  (personnalisation-3, C1) ; absente si l'en-tête est illisible. */
interface Token {
  readonly asset: string;
  readonly mime: string;
  readonly width?: number;
  readonly height?: number;
}

export function createVectorOverlay(deps: VectorOverlayDeps): OverlayProducer {
  return {
    async pages(requests) {
      // Ids et images citées lus avant le premier `await` (comme le producteur PNG) ; tailles lues dans les en-têtes ;
      // puis le dessin de chaque page, `alive()` relu.
      const views = requests.map((r) => ({ r, page: { id: r.pageId, elementIds: deps.doc.elementIds(r.pageId), ...(r.plainNotes ? { plainNotes: r.plainNotes } : {}) } }));
      const notes = notesOf(deps.doc, views.flatMap((v) => v.page.elementIds));
      const cited: { readonly id: string; readonly mime: string; readonly blob: Blob }[] = [];
      for (const a of deps.doc.citedAssets()) {
        const blob = a.mime.startsWith("image/") ? deps.assets.get(a.id) : undefined;
        if (blob !== undefined) cited.push({ id: a.id, mime: a.mime, blob });
      }
      const baked = await bakeAll(deps.doc, views.flatMap((v) => v.page.elementIds), deps.assets, deps.bake);
      const tokens = new Map<string, Token>();
      // Version cuite : jeton de clé `pixelKey` (jamais un id d'asset), octets = le PNG cuit.
      for (const [key, png] of baked) {
        const size = await probeSize(png, "png");
        tokens.set(key, size === null ? { asset: key, mime: "image/png" } : { asset: key, mime: "image/png", width: size.w, height: size.h });
      }
      for (const c of cited) {
        const kind = kindOfMime(c.mime);
        const size = kind === null ? null : await probeSize(c.blob, kind);
        tokens.set(c.id, size === null ? { asset: c.id, mime: c.mime } : { asset: c.id, mime: c.mime, width: size.w, height: size.h });
      }
      for (const key of await notes) tokens.set(key, { asset: key, mime: NOTE_MIME });
      const tokenOf = (id: string): CanvasImageSource | null => (tokens.get(id) as unknown as CanvasImageSource | undefined) ?? null;
      const images: ImageSource = {
        bitmap: tokenOf,
        ...(baked.size === 0 ? {} : { bitmapOf: (el) => tokenOf(pixelKey(el.image)) ?? tokenOf(el.image.asset) }),
      };
      const rec = new RecordingContext2D(deps.measure);
      const ctx = rec as unknown as CanvasRenderingContext2D;
      const painter = deps.painter(ctx, images);
      for (const { r, page } of views) {
        rec.page(r.box.w, r.box.h);
        if (deps.alive()) painter.paintContent(ctx, page, r.rect, r.box.w / (r.rect.x1 - r.rect.x0));
      }
      const list = rec.encode();
      if (list.drawn.every((n) => n === 0)) return requests.map(() => null);
      const bytes: Uint8Array[] = [];
      for (const t of list.images as readonly Token[]) {
        const blob = baked.get(t.asset) ?? noteFile(t.asset) ?? deps.assets.get(t.asset);
        if (blob === undefined) throw new Error(`image ${t.asset} absente`);
        bytes.push(t.mime === "image/png" || t.mime === "image/jpeg" ? new Uint8Array(await blob.arrayBuffer()) : await deps.toPng(typed(blob, t.mime), t.mime));
      }
      let missing: readonly number[] = [];
      const pdf = await deps.write(list, await deps.fonts(), bytes, (pages) => void (missing = pages));
      return requests.map((_, k): Overlay | null => ((list.drawn[k] ?? 0) === 0 ? null : { kind: "pdf", bytes: pdf, index: k, ...(missing.includes(k) ? { missing: true as const } : {}) }));
    },
  };
}

/** Vecteur d'abord, PNG en repli (PC14) : écrivain absent, panique, délai, image illisible ; OS5 (R6-3) : PNG aussi pour
 *  les seules pages dont un caractère (✓, ∈, emoji) manque à la police du PDF. */
export function fallbackOverlay(primary: OverlayProducer, secondary: OverlayProducer): OverlayProducer {
  return {
    async pages(requests) {
      try {
        const done = await primary.pages(requests);
        const at = done.flatMap((o, k) => (o?.kind === "pdf" && o.missing ? [k] : []));
        if (at.length === 0) return done;
        const images = await secondary.pages(at.map((k) => requests[k]!)).catch((e: unknown) => {
          // vocabulaire : journal de la console, jamais montré à l'utilisateur
          console.warn(`RoomBoard : image de repli impossible, superposition vectorielle gardée (${e instanceof Error ? e.message : String(e)})`);
          return null;
        });
        if (images === null) return done; // image impossible : le PDF garde ses carrés vides, et l'avis le dit
        return done.map((o, k) => (at.includes(k) ? (images[at.indexOf(k)] ?? null) : o));
      } catch (e) {
        // vocabulaire : journal de la console, jamais montré à l'utilisateur
        console.warn(`RoomBoard : superposition vectorielle impossible, image à la place (${e instanceof Error ? e.message : String(e)})`);
        return secondary.pages(requests);
      }
    },
  };
}
