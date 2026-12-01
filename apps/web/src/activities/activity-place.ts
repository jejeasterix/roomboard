// Pose et remplacement d'une activité : une image `activite.png` dont les octets sont la carte PNG qui porte les
// réglages (`iTXt` `roomboard-activite`, DA-1). Mêmes commandes que l'élément web, par `placeCarrier`/`replaceCarrier`.
import type { Matrix } from "../core/api";
import { withPngText } from "../platform/png-text";
import { placeCarrier, replaceCarrier, type Carrier, type CarrierDeps } from "../web/web-place";
import { ACTIVITY_ASSET_NAME, ACTIVITY_KEY, encodeActivity, type Activity } from "./activity-file";

export const ACTIVITY_W = 960;
export const ACTIVITY_H = 600;
export const VIEW_SHARE = 0.8;

export interface ActivityPlaceDeps extends CarrierDeps {
  card(a: Activity, w: number, h: number): Promise<Uint8Array>;
}

/** PNG porteur : carte + `iTXt` `roomboard-activite` ; nom `activite.png`. */
export async function activityCarrier(d: Pick<ActivityPlaceDeps, "card">, a: Activity, w: number, h: number): Promise<Carrier> {
  const png = withPngText(await d.card(a, w, h), ACTIVITY_KEY, encodeActivity(a));
  return { blob: new Blob([png as BlobPart], { type: "image/png" }), name: ACTIVITY_ASSET_NAME };
}

export async function placeActivity(d: ActivityPlaceDeps, page: string, a: Activity, matrix: Matrix, w: number, h: number): Promise<string | null> {
  return placeCarrier(d, page, await activityCarrier(d, a, w, h), matrix, w, h);
}

/** Même boîte, même rang ; l'activité d'avant disparaît dans la même étape d'annulation. */
export function replaceActivity(d: ActivityPlaceDeps, id: string, a: Activity): Promise<string | null> {
  return replaceCarrier(d, id, (w, h) => activityCarrier(d, a, w, h));
}

/** Boîte d'une activité neuve centrée en `center` : 960 × 600, réduite pour ne pas passer 80 % de la vue ; vue nulle : pleine. */
export function activityBox(center: { x: number; y: number }, view: { w: number; h: number }): { w: number; h: number; matrix: Matrix } {
  const k = view.w > 0 && view.h > 0 ? Math.min(1, (view.w * VIEW_SHARE) / ACTIVITY_W, (view.h * VIEW_SHARE) / ACTIVITY_H) : 1;
  const w = ACTIVITY_W * k;
  const h = ACTIVITY_H * k;
  return { w, h, matrix: [1, 0, 0, 1, center.x - w / 2, center.y - h / 2] };
}
