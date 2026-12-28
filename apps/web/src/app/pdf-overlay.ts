/**
 * Producteur PNG de la superposition (C12, PF21, lot b) : le contenu de chaque page (grille et éléments) dessiné par
 * `paintContent` du rendu Canvas 2D (même code que l'écran, D7) dans une toile de rect × échelle, échelle
 * min(2, 4096 / plus grand côté) px par unité, puis encodé en PNG.
 *
 * Images : l'`ImageSource` du rendu est synchrone, une image pas encore décodée y devient un cadre gris
 * (`canvas2d.ts`, `paintPlaceholder`). Le cache de la scène décode en arrière-plan : ici, les images d'une page sont
 * décodées et attendues avant son dessin, puis fermées, sauf celles de la page suivante (OS12, W2-6 : décodées toutes
 * ensemble, 30 photos de 12 Mpx occupaient 1,5 Go). Un premier passage, dans une toile d'un pixel, dit lesquelles.
 *
 * Onglet fermé pendant l'export : le dessin relit le document Wasm, libéré par `dispose`. Les ids des pages sont lus
 * avant le premier `await`, et `deps.alive()` est relu avant chaque dessin ; faux, plus rien n'est peint (null).
 */
import type { Bounds, CoreDocument } from "../core/api";
import { needsPixels, pixelJobOf, pixelKey } from "../core/image-params";
import type { PixelParams, PixelSize } from "../platform/pixel-runner";
import type { AssetStore } from "../core/asset-store";
import type { BitmapDecoder, BitmapLike, ImageSource } from "../engine/render/image-cache";
import { NOTE_MIME, noteFile, notesOf } from "../engine/render/money-notes";
import type { PageView } from "../engine/render/renderer";
import { typed } from "./container-io";
import type { Overlay, OverlayProducer, OverlayRequest } from "./pdf-export";

export const OVERLAY_MAX_PX = 4096;
export const OVERLAY_MAX_SCALE = 2;

export const overlayScale = (rect: Bounds): number =>
  Math.min(OVERLAY_MAX_SCALE, OVERLAY_MAX_PX / Math.max(rect.x1 - rect.x0, rect.y1 - rect.y0));

/** Le `Canvas2DRenderer` (T5) s'y branche tel quel. */
export interface ContentPainter {
  paintContent(ctx: CanvasRenderingContext2D, page: PageView, rect: Bounds, scale: number): void;
}
export interface ExportCanvas {
  readonly ctx: CanvasRenderingContext2D;
  png(): Promise<Uint8Array>;
  release(): void;
}
/** Cuisson d'un asset aux réglages de pixels d'un élément (OJ9) : PNG pleine résolution, ou null (non cuit). Facultative :
 *  sans elle (CLI, tests) l'export dessine le bitmap brut. */
export type BakeImage = (asset: string, mime: string, blob: Blob, params: PixelParams & PixelSize) => Promise<Blob | null>;
/** Document lu pour planifier les cuissons : `element` absent = rien à cuire. */
export type BakeDoc = Pick<CoreDocument, "citedAssets"> & Partial<Pick<CoreDocument, "element">>;
export interface BakeJob {
  readonly key: string;
  readonly asset: string;
  readonly mime: string;
  readonly params: PixelParams & PixelSize;
}

/** Une cuisson par `pixelKey` pour les images de `ids` qui ont des réglages de pixels. Synchrone : le document est lu avant
 *  le premier `await` (il est libéré à la fermeture de l'onglet). */
function planBakes(doc: BakeDoc, ids: readonly string[]): BakeJob[] {
  if (doc.element === undefined) return [];
  const mimes = new Map(doc.citedAssets().map((a) => [a.id, a.mime] as const));
  const jobs = new Map<string, BakeJob>();
  for (const id of ids) {
    const el = doc.element(id);
    if (el?.kind !== "image" || !needsPixels(el.image)) continue;
    const i = el.image;
    const key = pixelKey(i);
    const mime = mimes.get(i.asset);
    if (jobs.has(key) || mime === undefined || !mime.startsWith("image/")) continue;
    jobs.set(key, {
      key,
      asset: i.asset,
      mime,
      params: { ...pixelJobOf(i), size: [i.w, i.h] },
    });
  }
  return [...jobs.values()];
}

/** Exécute les cuissons une à une (le Worker n'en fait qu'une à la fois) ; un échec ou un refus laisse l'image brute,
 *  avec un avis en console. */
async function runBakes(jobs: readonly BakeJob[], assets: Pick<AssetStore, "get">, bake: BakeImage | undefined): Promise<Map<string, Blob>> {
  const out = new Map<string, Blob>();
  if (bake === undefined) return out;
  for (const j of jobs) {
    const blob = assets.get(j.asset);
    if (blob === undefined) continue;
    try {
      const png = await bake(j.asset, j.mime, typed(blob, j.mime), j.params);
      if (png !== null) out.set(j.key, png);
    } catch (e) {
      console.warn(`RoomBoard : réglages de l'image ${j.asset} non appliqués à l'export (${e instanceof Error ? e.message : String(e)})`);
    }
  }
  return out;
}

/** Planifie puis exécute les cuissons des images de `ids` ; vide sans `bake`. */
export async function bakeAll(doc: BakeDoc, ids: readonly string[], assets: Pick<AssetStore, "get">, bake: BakeImage | undefined): Promise<Map<string, Blob>> {
  if (bake === undefined) return new Map();
  return runBakes(planBakes(doc, ids), assets, bake);
}

export interface PngOverlayDeps {
  readonly doc: BakeDoc & Pick<CoreDocument, "elementIds">;
  readonly bake?: BakeImage;
  readonly assets: Pick<AssetStore, "get">;
  readonly decode: BitmapDecoder;
  /** Faux dès que l'onglet est fermé : plus aucun dessin (il relirait le document libéré). */
  alive(): boolean;
  canvas(w: number, h: number): ExportCanvas;
  painter(ctx: CanvasRenderingContext2D, images: ImageSource): ContentPainter;
}

/** Types des images citées, par id d'asset ; lu avant le premier `await` (le document est libéré à la fermeture). */
const citedImages = (doc: Pick<CoreDocument, "citedAssets">): ReadonlyMap<string, string> =>
  new Map(doc.citedAssets().filter((a) => a.mime.startsWith("image/")).map((a) => [a.id, a.mime] as const));

/** Images par clé : id d'asset, ou `pixelKey` d'une version cuite (OJ9), l'asset brut à défaut. */
const sourceOf = (baked: ReadonlyMap<string, Blob>, at: (key: string) => BitmapLike | null): ImageSource => ({
  bitmap: at,
  ...(baked.size === 0 ? {} : { bitmapOf: (el: { readonly image: Parameters<typeof pixelKey>[0] }) => at(pixelKey(el.image)) ?? at(el.image.asset) }),
});

/** Décode dans `pool` les clés qui n'y sont pas ; un échec laisse le cadre gris (ou l'image brute, pour une version cuite). */
async function decodeInto(
  pool: Map<string, BitmapLike>,
  keys: Iterable<string>,
  from: { readonly cited: ReadonlyMap<string, string>; readonly baked: ReadonlyMap<string, Blob>; readonly assets: Pick<AssetStore, "get">; readonly decode: BitmapDecoder; alive?(): boolean },
): Promise<void> {
  for (const key of keys) {
    const png = from.baked.get(key);
    const note = noteFile(key); // OT91
    const mime = png !== undefined ? "image/png" : note !== undefined ? NOTE_MIME : from.cited.get(key);
    const blob = png ?? note ?? from.assets.get(key);
    if (pool.has(key) || mime === undefined || blob === undefined || from.alive?.() === false) continue;
    try {
      pool.set(key, await from.decode(typed(blob, mime)));
    } catch (e) {
      console.warn(`RoomBoard : image ${key} non exportée (${e instanceof Error ? e.message : String(e)})`);
    }
  }
}

/** Bitmaps de toutes les images citées et des billets `notes` (`notesOf`), décodés d'avance (vignettes : une seule page). */
export async function loadImageSource(
  doc: Pick<CoreDocument, "citedAssets">,
  assets: Pick<AssetStore, "get">,
  decode: BitmapDecoder,
  baked: ReadonlyMap<string, Blob> = new Map(),
  notes: readonly string[] = [],
): Promise<ImageSource & { dispose(): void }> {
  const cited = citedImages(doc);
  const pool = new Map<string, BitmapLike>();
  await decodeInto(pool, [...cited.keys(), ...baked.keys(), ...notes], { cited, baked, assets, decode });
  return {
    ...sourceOf(baked, (key) => pool.get(key) ?? null),
    dispose() {
      for (const b of pool.values()) b.close?.();
      pool.clear();
    },
  };
}

export function createPngOverlay(deps: PngOverlayDeps): OverlayProducer {
  /** Clés que le dessin de la page demande : le même dessin, dans une toile d'un pixel, sans aucune image. */
  const imagesOf = (r: OverlayRequest, page: PageView, baked: ReadonlyMap<string, Blob>): Set<string> => {
    const asked = new Set<string>();
    const c = deps.canvas(1, 1);
    try {
      deps.painter(c.ctx, sourceOf(baked, (key) => (asked.add(key), null))).paintContent(c.ctx, page, r.rect, overlayScale(r.rect));
    } finally {
      c.release();
    }
    return asked;
  };
  return {
    async pages(requests) {
      const cited = citedImages(deps.doc);
      const views = requests.map((r) => ({ r, page: { id: r.pageId, elementIds: deps.doc.elementIds(r.pageId), ...(r.plainNotes ? { plainNotes: r.plainNotes } : {}) } satisfies PageView }));
      const notes = notesOf(deps.doc, views.flatMap((v) => v.page.elementIds));
      const baked = await bakeAll(deps.doc, views.flatMap((v) => v.page.elementIds), deps.assets, deps.bake);
      await notes;
      const pool = new Map<string, BitmapLike>();
      try {
        const needs = views.map(({ r, page }) => (deps.alive() ? imagesOf(r, page, baked) : new Set<string>()));
        const out: (Overlay | null)[] = [];
        for (const [k, { r, page }] of views.entries()) {
          await decodeInto(pool, needs[k]!, { cited, baked, assets: deps.assets, decode: deps.decode, alive: () => deps.alive() });
          if (!deps.alive()) {
            out.push(null);
            continue;
          }
          const scale = overlayScale(r.rect);
          const w = Math.max(1, Math.round((r.rect.x1 - r.rect.x0) * scale));
          const h = Math.max(1, Math.round((r.rect.y1 - r.rect.y0) * scale));
          const c = deps.canvas(w, h);
          try {
            deps.painter(c.ctx, sourceOf(baked, (key) => pool.get(key) ?? null)).paintContent(c.ctx, page, r.rect, scale);
            out.push({ kind: "png", bytes: await c.png() });
          } finally {
            c.release();
          }
          for (const [key, bitmap] of pool) {
            if (needs[k + 1]?.has(key) === true) continue;
            bitmap.close?.();
            pool.delete(key);
          }
        }
        return out;
      } finally {
        for (const bitmap of pool.values()) bitmap.close?.();
      }
    },
  };
}

/** Toile du navigateur : `toBlob("image/png")`, libérée en remettant sa taille à 0 (mémoire de l'iPad). */
export function browserExportCanvas(w: number, h: number): ExportCanvas {
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (ctx === null) throw new Error("canvas 2D indisponible");
  return {
    ctx,
    png: () =>
      new Promise<Uint8Array>((ok, ko) =>
        canvas.toBlob((b) => (b === null ? ko(new Error("PNG impossible")) : void b.arrayBuffer().then((a) => ok(new Uint8Array(a)), ko)), "image/png"),
      ),
    release() {
      canvas.width = 0;
      canvas.height = 0;
    },
  };
}
