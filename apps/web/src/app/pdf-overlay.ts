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

/** Bitmaps des images citées (type `image/*` seulement), décodés d'avance ; un échec laisse le cadre gris. */
export async function loadImageSource(
  doc: Pick<CoreDocument, "citedAssets">,
  assets: Pick<AssetStore, "get">,
  decode: BitmapDecoder,
  baked: ReadonlyMap<string, Blob> = new Map(),
): Promise<ImageSource & { dispose(): void }> {
  const cited = doc.citedAssets().filter((a) => a.mime.startsWith("image/"));
  const done = new Map<string, BitmapLike>();
  for (const a of cited) {
    const blob = assets.get(a.id);
    if (blob === undefined) continue;
    try {
      done.set(a.id, await decode(typed(blob, a.mime)));
    } catch (e) {
      console.warn(`RoomBoard : image ${a.id} non exportée (${e instanceof Error ? e.message : String(e)})`);
    }
  }
  // OJ9 : versions cuites (PNG pleine résolution), par `pixelKey` ; un échec de décodage laisse le brut.
  const cooked = new Map<string, BitmapLike>();
  for (const [key, png] of baked) {
    try {
      cooked.set(key, await decode(typed(png, "image/png")));
    } catch (e) {
      console.warn(`RoomBoard : image cuite non exportée (${e instanceof Error ? e.message : String(e)})`);
    }
  }
  return {
    bitmap: (id) => done.get(id) ?? null,
    ...(cooked.size === 0 ? {} : { bitmapOf: (el: { readonly image: Parameters<typeof pixelKey>[0] }) => cooked.get(pixelKey(el.image)) ?? done.get(el.image.asset) ?? null }),
    dispose() {
      for (const b of [...done.values(), ...cooked.values()]) b.close?.();
      done.clear();
      cooked.clear();
    },
  };
}

/** Images par clé : id d'asset, ou `pixelKey` d'une version cuite (OJ9), l'asset brut à défaut. */
const sourceOf = (baked: ReadonlyMap<string, Blob>, at: (key: string) => BitmapLike | null): ImageSource => ({
  bitmap: at,
  ...(baked.size === 0 ? {} : { bitmapOf: (el: { readonly image: Parameters<typeof pixelKey>[0] }) => at(pixelKey(el.image)) ?? at(el.image.asset) }),
});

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
  const decodeInto = async (pool: Map<string, BitmapLike>, keys: ReadonlySet<string>, cited: ReadonlyMap<string, string>, baked: ReadonlyMap<string, Blob>): Promise<void> => {
    for (const key of keys) {
      const png = baked.get(key);
      const mime = png === undefined ? cited.get(key) : "image/png";
      const blob = png ?? deps.assets.get(key);
      if (pool.has(key) || mime === undefined || blob === undefined || !deps.alive()) continue;
      try {
        pool.set(key, await deps.decode(typed(blob, mime)));
      } catch (e) {
        console.warn(`RoomBoard : image ${key} non exportée (${e instanceof Error ? e.message : String(e)})`);
      }
    }
  };
  return {
    async pages(requests) {
      // Lu avant le premier `await` : le document est libéré à la fermeture de l'onglet.
      const cited = new Map(deps.doc.citedAssets().filter((a) => a.mime.startsWith("image/")).map((a) => [a.id, a.mime] as const));
      const views = requests.map((r) => ({ r, page: { id: r.pageId, elementIds: deps.doc.elementIds(r.pageId) } satisfies PageView }));
      const baked = await bakeAll(deps.doc, views.flatMap((v) => v.page.elementIds), deps.assets, deps.bake);
      const pool = new Map<string, BitmapLike>();
      try {
        const needs = views.map(({ r, page }) => (deps.alive() ? imagesOf(r, page, baked) : new Set<string>()));
        const out: (Overlay | null)[] = [];
        for (const [k, { r, page }] of views.entries()) {
          await decodeInto(pool, needs[k]!, cited, baked);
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
