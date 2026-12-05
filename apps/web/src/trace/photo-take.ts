// OH17 (O18) : prise de la Photo d'une zone et ses trois destinations. La zone est peinte par le peintre de l'écran
// (`engine.paintMagnified` → `paintView` : fond, fond de page, puis `paintContent`, celui de l'export en PDF et des
// miniatures) ; aucune commande neuve du cœur : `AddPage`, `AddImage`.
import type { Bounds, Change, Command, PageLayout } from "../core/api";
import type { Camera } from "../engine/camera";
import { PHOTO_SHIFT, photoPixels, photoPlacement, worldFrame, type PhotoFrame } from "./photo";
import type { PhotoDestination } from "../ui/PhotoLayer";

/** Ce que l'App dit après le choix (bulle d'information), en mots de tous les jours. */
export const PHOTO_SAID = Object.freeze({
  page: "Photo posée sur cette page.",
  "new-page": "Photo posée sur une nouvelle page.",
  copy: "Photo copiée : collez-la où vous voulez.",
  failed: "La photo n'a pas pu être prise.",
  copyFailed: "La photo n'a pas pu être copiée.",
});
const PHOTO_ASSET_NAME = "photo.png";

export interface PhotoTakeDeps {
  camera(): Camera;
  /** Page montrée. */
  page(): string;
  /** Toile de `w` × `h` pixels peinte par `paint` ; PNG, ou null si `paint` a refusé. */
  image(w: number, h: number, paint: (ctx: CanvasRenderingContext2D) => boolean): Promise<Blob | null>;
  /** Peintre de l'écran : la page montrée, pour le rectangle de la scène `rect`, à `scale` px par px de la scène. */
  paint(ctx: CanvasRenderingContext2D, rect: Bounds, scale: number): boolean;
  putAsset(blob: Blob): Promise<string>;
  run(cmd: Command): Change | null;
  /** Format de la page montrée, repris par la nouvelle page. */
  layout(): PageLayout | null;
  showPage(id: string): void;
  select(ids: readonly string[]): void;
  /** Presse-papiers : appelé pendant le geste, avec la promesse de l'image (WebKit refuse une écriture hors du geste). */
  copy(blob: Promise<Blob>): Promise<void>;
}

export async function takePhoto(dest: PhotoDestination, frame: PhotoFrame, d: PhotoTakeDeps): Promise<string> {
  const px = photoPixels(frame);
  const rect: Bounds = { x0: frame.x, y0: frame.y, x1: frame.x + frame.w, y1: frame.y + frame.h };
  // Aucune attente avant l'écriture au presse-papiers : elle doit partir dans le geste (règle de `platform/clipboard.ts`).
  const made = Promise.resolve()
    .then(() => d.image(px.w, px.h, (ctx) => d.paint(ctx, rect, px.scale)))
    .catch(() => null);
  if (dest === "copy") {
    try {
      await d.copy(made.then((b) => b ?? Promise.reject(new Error("photo non prise"))));
      return PHOTO_SAID.copy;
    } catch {
      return (await made) === null ? PHOTO_SAID.failed : PHOTO_SAID.copyFailed;
    }
  }
  const blob = await made;
  if (blob === null) return PHOTO_SAID.failed;
  const cam = d.camera();
  const world = worldFrame(frame, cam);
  const shown = d.page();
  let page = shown;
  if (dest === "new-page") {
    const mode = d.layout();
    const added = d.run({ type: "AddPage", after: shown, ...(mode !== null ? { mode } : {}) })?.pages[0];
    if (added === undefined) return PHOTO_SAID.failed;
    page = added;
  }
  const id = await d.putAsset(blob);
  const matrix = photoPlacement(world, px, dest === "page" ? PHOTO_SHIFT / cam.zoom : 0);
  const change = d.run({ type: "AddImage", page, asset: { id, name: PHOTO_ASSET_NAME, mime: "image/png", size: blob.size }, w: px.w, h: px.h, matrix });
  if (change === null || change.ids.length === 0) return PHOTO_SAID.failed;
  if (page !== shown) d.showPage(page);
  d.select(change.ids);
  return PHOTO_SAID[dest];
}
