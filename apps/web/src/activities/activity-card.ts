// Carte de l'activité (DA-7) : la vue imprimable peinte au canvas, en PNG ; c'est l'image porteuse et la carte de repli.
import { encodePng } from "../platform/png-encode";
import { CARD_HEADING, CARD_STROKE, CARD_TEXT, makeCanvas } from "../web/web-card";
import type { Activity } from "./activity-file";
import { CATALOG, type Catalog } from "./catalog";
import { vueImprimable, type Vue } from "./printable";

export const ACTIVITY_CARD_MAX_SIDE = 2048;
export const ACTIVITY_CARD_SCALE = 2;
export const CASE_COLOR = "#6044EB";
const SOFT = "#666666";
const RADIUS = 12;

/** Taille du PNG : deux fois la boîte, 2 048 points au plus de côté. */
export function cardSize(w: number, h: number): { pw: number; ph: number } {
  const k = Math.min(ACTIVITY_CARD_SCALE, ACTIVITY_CARD_MAX_SIDE / Math.max(1, w, h));
  return { pw: Math.max(1, Math.round(w * k)), ph: Math.max(1, Math.round(h * k)) };
}

/** Peint la vue dans le repère de la boîte (`vue.largeur` × `vue.hauteur`) : fond blanc, filet, textes, cases, lignes. */
export function paintVue(ctx: CanvasRenderingContext2D, vue: Vue): void {
  ctx.fillStyle = "#FFFFFF";
  ctx.beginPath();
  ctx.roundRect(0, 0, vue.largeur, vue.hauteur, RADIUS);
  ctx.fill();
  ctx.strokeStyle = CARD_STROKE;
  ctx.lineWidth = 1;
  ctx.strokeRect(0.5, 0.5, vue.largeur - 1, vue.hauteur - 1);
  ctx.textBaseline = "alphabetic";
  for (const t of vue.traces) {
    if (t.k === "texte") {
      ctx.fillStyle = t.ton === "titre" ? CARD_HEADING : t.ton === "doux" ? SOFT : CARD_TEXT;
      ctx.font = `${t.gras ? "600 " : ""}${t.taille}px system-ui, sans-serif`;
      ctx.fillText(t.texte, t.x, t.y);
    } else if (t.k === "case") {
      ctx.strokeStyle = CASE_COLOR;
      ctx.lineWidth = 1.5;
      ctx.strokeRect(t.x, t.y, t.cote, t.cote);
    } else {
      ctx.strokeStyle = CARD_STROKE;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(t.x1, t.y);
      ctx.lineTo(t.x2, t.y);
      ctx.stroke();
    }
  }
}

/** PNG de la carte (sans le contenu : `withPngText` ajoute `roomboard-activite`). */
export async function drawActivityCard(a: Activity, w: number, h: number, cat: Catalog = CATALOG): Promise<Uint8Array> {
  const { pw, ph } = cardSize(w, h);
  const { ctx, read } = makeCanvas(pw, ph);
  ctx.scale(pw / w, ph / h);
  paintVue(ctx, vueImprimable(a, w, h, cat));
  const img = read();
  return encodePng(pw, ph, 4, new Uint8Array(img.data.buffer, img.data.byteOffset, img.data.byteLength));
}
