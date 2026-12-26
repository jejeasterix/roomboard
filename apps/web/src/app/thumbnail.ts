/**
 * Vignette d'une ressource (C4, D12) : PNG de 128 px au plus grand côté, rendue par le peintre d'export
 * (`paintContent`, même code de dessin que l'écran) sur une toile d'export, libérée aussitôt. Objets : la boîte de
 * leurs éléments ; grille : une fenêtre monde de 320 × 320 (la grille est peinte par `paintContent`, D12). Miniature de
 * page (DA7) : `renderPageThumb`, au cadre de la page.
 */
import { PDF_PAGE_KIND, type BackdropView, type Bounds, type CoreDocument } from "../core/api";
import type { AssetStore } from "../core/asset-store";
import { PAGE_BACKGROUND, pageFrame } from "../engine/page";
import type { BitmapDecoder, ImageSource } from "../engine/render/image-cache";
import type { TileBitmap } from "../engine/render/pdf-port";
import { notesOf } from "../engine/render/money-notes";
import { paintedBounds } from "../engine/render/relief";
import type { PageView } from "../engine/render/renderer";
import { pageExportRect } from "./pdf-export";
import { bakeAll, loadImageSource, type BakeImage, type ContentPainter, type ExportCanvas } from "./pdf-overlay";

export const THUMB_MAX = 128;
export const GRID_THUMB_WORLD = 320;

export interface ThumbDeps {
  canvas(w: number, h: number): ExportCanvas;
  painter(ctx: CanvasRenderingContext2D, doc: CoreDocument, images: ImageSource): ContentPainter;
  readonly decode: BitmapDecoder;
  /** OJ9 : cuisson des réglages de pixels, utilisée par `renderPageImage` seulement (les miniatures restent brutes). */
  readonly bake?: BakeImage;
}

/** `max` : grand côté ; OT79 : plus grand pour la face d'un dé. */
export function thumbSize(box: Bounds, max = THUMB_MAX): { readonly w: number; readonly h: number; readonly scale: number } | null {
  const bw = box.x1 - box.x0;
  const bh = box.y1 - box.y0;
  const side = Math.max(bw, bh);
  if (!(side > 0) || !Number.isFinite(side)) return null;
  const scale = max / side;
  return { w: Math.max(1, Math.round(bw * scale)), h: Math.max(1, Math.round(bh * scale)), scale };
}

export async function renderThumbnail(doc: CoreDocument, assets: AssetStore, kind: "fragment" | "grid", deps: ThumbDeps, max = THUMB_MAX): Promise<Blob | null> {
  const pageId = doc.pageIds()[0];
  if (pageId === undefined) return null;
  const view = { id: pageId, elementIds: doc.elementIds(pageId) } satisfies PageView;
  const rect: Bounds | null =
    kind === "grid" ? { x0: 0, y0: 0, x1: GRID_THUMB_WORLD, y1: GRID_THUMB_WORLD } : paintedBounds(doc, doc.elementIds(pageId));
  if (rect === null) return null;
  const size = thumbSize(rect, max);
  if (size === null) return null;
  const notes = await notesOf(doc, view.elementIds);
  const images = await loadImageSource(doc, assets, deps.decode, undefined, notes);
  const canvas = deps.canvas(size.w, size.h);
  try {
    canvas.ctx.fillStyle = "#ffffff";
    canvas.ctx.fillRect(0, 0, size.w, size.h);
    deps.painter(canvas.ctx, doc, images).paintContent(canvas.ctx, view, rect, size.scale);
    return new Blob([(await canvas.png()) as BlobPart], { type: "image/png" });
  } finally {
    canvas.release();
    images.dispose();
  }
}

/** personnalisation-1b (Q20) : échelle de « Cette page » : 1920 × 1080 → 3840 × 2160, net sur un écran à 200 %. */
export const PAGE_IMAGE_SCALE = 2;

/**
 * Page entière en PNG (personnalisation-1b, Q20, Q29) : cadre (0, 0, largeur × hauteur de la page) à l'échelle
 * `scale` ; couleur de la page, fond `image` sur son rect, puis grille et objets par le peintre d'export
 * (`paintContent`, même code de dessin que l'écran). Un fond `pdf-page` n'est pas repris. Null : page inconnue.
 */
export async function renderPageImage(doc: CoreDocument, assets: AssetStore, pageId: string, scale: number, deps: ThumbDeps): Promise<Blob | null> {
  const page = doc.page(pageId);
  if (page === null) return null;
  const w = Math.max(1, Math.round(page.width * scale));
  const h = Math.max(1, Math.round(page.height * scale));
  const ids = doc.elementIds(pageId);
  const notes = notesOf(doc, ids);
  const images = await loadImageSource(doc, assets, deps.decode, await bakeAll(doc, ids, assets, deps.bake), await notes);
  const canvas = deps.canvas(w, h);
  try {
    const ctx = canvas.ctx;
    // Blanc d'abord : une couleur que la toile refuse laisse le blanc, pas le noir d'une toile neuve.
    ctx.fillStyle = "#ffffff";
    ctx.fillStyle = page.background;
    ctx.fillRect(0, 0, w, h);
    const b = page.backdrop;
    if (b !== null && b.kind === "image" && b.rect !== null) {
      const bmp = images.bitmap(b.asset);
      if (bmp !== null) ctx.drawImage(bmp, b.rect.x0 * scale, b.rect.y0 * scale, (b.rect.x1 - b.rect.x0) * scale, (b.rect.y1 - b.rect.y0) * scale);
    }
    const view = { id: pageId, elementIds: ids } satisfies PageView;
    deps.painter(ctx, doc, images).paintContent(ctx, view, { x0: 0, y0: 0, x1: page.width, y1: page.height }, scale);
    return new Blob([(await canvas.png()) as BlobPart], { type: "image/png" });
  } finally {
    canvas.release();
    images.dispose();
  }
}

/**
 * OI75 : page d'un PDF rendue en entier pour une miniature (pdf.js de la page). Le peintre de tuiles de l'écran
 * (`BackdropPainter`) ne fait que demander ses tuiles : appelé une fois, il rendait « attente » et la miniature restait
 * sans la page. `scale` : pixels par point ; `w` × `h` : taille du rendu en pixels. Null : PDF absent ou illisible.
 * OI86 : le bitmap appartient au fournisseur (cache `createThumbPdfPages`) : la miniature le peint sans le fermer.
 */
export interface ThumbPdfPages {
  page(asset: string, index: number, scale: number, w: number, h: number): Promise<TileBitmap | null>;
}

/** OI75 : rendu attendu d'un fond `pdf-page` pour une miniature de `width` pixels (`scale` : pixels par unité monde).
 *  OI86 : fond rendu au moins à la largeur de la miniature : sur une page infinie, le contenu posé hors du fond élargit le
 *  cadre sans changer la clé du cache des fonds ; un fond plus large que le cadre garde sa netteté. `paintBackdrop` le
 *  met à l'échelle. */
async function pdfBackdropBitmap(b: BackdropView, width: number, scale: number, pages: ThumbPdfPages | undefined): Promise<TileBitmap | null> {
  const r = b.rect;
  if (pages === undefined || b.kind !== PDF_PAGE_KIND || r === null || b.page === null || b.w === null || !(b.w > 0) || !(r.x1 > r.x0)) return null;
  const w = Math.max(width, Math.ceil((r.x1 - r.x0) * scale));
  const h = Math.max(1, Math.ceil(((r.y1 - r.y0) * w) / (r.x1 - r.x0)));
  return pages.page(b.asset, b.page, w / b.w, w, h).catch(() => null);
}

/** OI86 : attend `p`, ou rend null dès que `signal` est annulé (le rendu partagé continue pour la demande suivante). */
function untilAborted<T>(p: Promise<T | null>, signal: AbortSignal | undefined): Promise<T | null> {
  if (signal === undefined) return p;
  return new Promise((ok) => {
    const stop = (): void => ok(null);
    signal.addEventListener("abort", stop, { once: true });
    void p.then(ok, () => ok(null)).finally(() => signal.removeEventListener("abort", stop));
  });
}

/** Fond de page (PF14) peint une fois, à son rectangle (H16) : bitmap d'un fond `image`, page rendue d'un fond `pdf-page`
 *  (`pdfBitmap`, OI75). */
function paintBackdrop(ctx: CanvasRenderingContext2D, b: BackdropView, images: ImageSource, rect: Bounds, scale: number, pdfBitmap: TileBitmap | null): void {
  const r = b.rect;
  const bmp = b.kind === "image" ? images.bitmap(b.asset) : pdfBitmap;
  if (r === null || !bmp) return;
  ctx.save();
  ctx.setTransform(scale, 0, 0, scale, -rect.x0 * scale, -rect.y0 * scale);
  ctx.drawImage(bmp, r.x0, r.y0, r.x1 - r.x0, r.y1 - r.y0);
  ctx.restore();
}

/**
 * Miniature d'une page (DA7), `width` en pixels du tampon (le panneau passe sa largeur CSS × devicePixelRatio : traits
 * nets). Rectangle : Page → son cadre (`pageFrame`) ; Infini → boîte du contenu ∪ fond (`pageExportRect`, règle de
 * l'export PDF) ; page infinie vide → 1920 × 1080 (16:9), fond de page. Même peintre que l'écran (`paintContent`).
 * OI75 : un fond `pdf-page` est rendu par `pdfPages` quand il est donné (la page de l'espace de travail le donne).
 * OI86 : `signal` annulé (page modifiée de nouveau) : null, sans attendre le fond ni peindre.
 */
export async function renderPageThumb(
  doc: CoreDocument,
  assets: AssetStore,
  pageId: string,
  width: number,
  deps: ThumbDeps & { pdfPages?: ThumbPdfPages; alive?: () => boolean },
  signal?: AbortSignal,
): Promise<ImageBitmap | Blob | null> {
  // OR90 (W1-8) : `alive` faux (onglet fermé pendant une attente) : le document libéré n'est plus lu.
  const aborted = (): boolean => signal?.aborted === true || deps.alive?.() === false;
  const page = doc.page(pageId);
  if (page === null || !(width > 0) || aborted()) return null;
  const ids = doc.elementIds(pageId);
  const frame = pageFrame(page);
  const rect = frame ?? pageExportRect(null, paintedBounds(doc, ids), page.backdrop?.rect ?? null);
  const w = Math.max(1, Math.round(width));
  const scale = w / (rect.x1 - rect.x0);
  const h = Math.max(1, Math.round((rect.y1 - rect.y0) * scale));
  const view: PageView = { id: pageId, elementIds: ids, background: page.background, backdrop: page.backdrop, width: page.width, height: page.height, mode: page.mode };
  const notes = await notesOf(doc, ids);
  if (aborted()) return null;
  const images = await loadImageSource(doc, assets, deps.decode, undefined, notes);
  const pdfBitmap = page.backdrop && !aborted() ? await untilAborted(pdfBackdropBitmap(page.backdrop, w, scale, deps.pdfPages), signal) : null;
  if (aborted()) {
    images.dispose();
    return null;
  }
  const canvas = deps.canvas(w, h);
  try {
    canvas.ctx.fillStyle = PAGE_BACKGROUND;
    canvas.ctx.fillStyle = page.background || PAGE_BACKGROUND;
    canvas.ctx.fillRect(0, 0, w, h);
    if (page.backdrop) paintBackdrop(canvas.ctx, page.backdrop, images, rect, scale, pdfBitmap);
    deps.painter(canvas.ctx, doc, images).paintContent(canvas.ctx, view, rect, scale);
    return new Blob([(await canvas.png()) as BlobPart], { type: "image/png" });
  } finally {
    canvas.release();
    images.dispose();
  }
}
