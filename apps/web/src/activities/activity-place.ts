// Pose et remplacement d'une activité : une image `activite.png` dont les octets sont la carte PNG qui porte les
// réglages (`iTXt` `roomboard-activite`, DA-1). Mêmes commandes que l'élément web, par `placeCarrier`/`replaceCarrier`.
import type { Matrix } from "../core/api";
import { withPngText } from "../platform/png-text";
import { placeCarrier, replaceCarrier, type Carrier, type CarrierDeps } from "../web/web-place";
import { ACTIVITY_ASSET_NAME, ACTIVITY_KEY, encodeActivity, type Activity } from "./activity-file";

export const ACTIVITY_W = 960;
export const ACTIVITY_H = 600;
export const VIEW_SHARE = 0.8;
/** Plancher du cadre : 480 × 300 px CSS (la moitié de 960 × 600), en dessous le jeu n'est plus jouable. */
export const ACTIVITY_MIN_SHARE = 0.5;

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

export interface PageBounds { x0: number; y0: number; x1: number; y1: number }

/** Boîte d'une activité neuve centrée en `center` (monde). `screen` : la vue en px écran ; `zoom` : celui de la caméra.
 * Le cadre fait 960 × 600 px CSS, réduit (même rapport) pour ne pas passer 80 % de la vue à l'écran ; il est posé à
 * l'échelle 1 / zoom, car web-frames le dessine en `w` × `h` px CSS sous `cssMatrix(cam, matrix)` : à la pose, 1 px du
 * jeu vaut 1 px à l'écran (cibles de 48 px, texte de 28 px tels quels), quel que soit le zoom. Vue nulle : pleine.
 * `page` (monde) : cadre de la page cible ; le cadre est ramené dans la page (réduit si elle est plus petite, puis
 * décalé), jamais à cheval sur son bord. Absent ou nul (page infinie) : aucune borne. `view` (monde) : partie du tableau laissée libre
 * par les barres ; le cadre est posé, et réduit au besoin, dans la partie de la page qui s'y trouve, si elle contient au moins le cadre
 * au plancher ; sinon la page seule borne. Jamais sous 480 × 300 px CSS : au besoin, posé hors de la vue ou de la page. */
export function activityBox(center: { x: number; y: number }, screen: { w: number; h: number }, zoom = 1, page: PageBounds | null = null, view: PageBounds | null = null): { w: number; h: number; matrix: Matrix } {
  let k = screen.w > 0 && screen.h > 0 ? Math.min(1, (screen.w * VIEW_SHARE) / ACTIVITY_W, (screen.h * VIEW_SHARE) / ACTIVITY_H) : 1;
  const s = zoom > 0 && Number.isFinite(zoom) ? 1 / zoom : 1;
  const bounded = page !== null && page.x1 > page.x0 && page.y1 > page.y0;
  let r: PageBounds = { x0: -Infinity, y0: -Infinity, x1: Infinity, y1: Infinity };
  if (bounded) {
    r = page;
    if (view !== null) {
      const v = { x0: Math.max(page.x0, view.x0), y0: Math.max(page.y0, view.y0), x1: Math.min(page.x1, view.x1), y1: Math.min(page.y1, view.y1) };
      // La zone libre de la vue ne sert que si elle contient au moins le cadre au plancher : sinon elle l'écraserait.
      if (v.x1 - v.x0 >= ACTIVITY_W * ACTIVITY_MIN_SHARE * s - 1e-9 && v.y1 - v.y0 >= ACTIVITY_H * ACTIVITY_MIN_SHARE * s - 1e-9) r = v;
    }
    k = Math.min(k, (r.x1 - r.x0) / (ACTIVITY_W * s), (r.y1 - r.y0) / (ACTIVITY_H * s));
  }
  k = Math.max(k, ACTIVITY_MIN_SHARE);
  const w = ACTIVITY_W * k;
  const h = ACTIVITY_H * k;
  // Plus grand que la zone (plancher) : calé sur son angle haut gauche, quitte à déborder à droite et en bas.
  const x = bounded ? Math.max(r.x0, Math.min(center.x - (w * s) / 2, r.x1 - w * s)) : center.x - (w * s) / 2;
  const y = bounded ? Math.max(r.y0, Math.min(center.y - (h * s) / 2, r.y1 - h * s)) : center.y - (h * s) / 2;
  return { w, h, matrix: [s, 0, 0, s, x, y] };
}
