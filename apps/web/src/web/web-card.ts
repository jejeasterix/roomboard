// Carte d'une page web ou d'un bloc de code : l'image qui porte le contenu (PNG `iTXt`) et que le tableau montre tant que
// le cadre vivant n'est pas là (aspect de `paintPlaceholder`, canvas2d.ts). Jetons de docs/design/charte.md.
import { encodePng } from "../platform/png-encode";
import { blockTitle, type WebContent } from "./web-file";

export const CARD_MAX_SIDE = 1280;
export const ADDRESS_MAX = 60;
export const PAGE_LABEL = "Page web";
export const CODE_LABEL = "Bloc de code";
const CARD_FILL = "#FAFAFE"; // --rf-gray-100
const CARD_STROKE = "#E0E0E8"; // --rf-gray-300
const CARD_TEXT = "#333333"; // --rf-gray-800
const CARD_HEADING = "#182946"; // --rf-navy-500

export interface CardLayout {
  readonly label: string;
  readonly title: string;
  readonly address: string;
  readonly fill: string;
  readonly stroke: string;
  readonly heading: string;
  readonly text: string;
}

/** Adresse sans le schéma, rognée à `ADDRESS_MAX` caractères (points de suspension compris). */
export function shortAddress(url: string): string {
  const bare = url.replace(/^https:\/\//, "");
  const chars = [...bare];
  return chars.length <= ADDRESS_MAX ? bare : `${chars.slice(0, ADDRESS_MAX - 1).join("")}…`;
}

/** Libellé, titre et adresse raccourcie de la carte ; pur. `w` et `h` ne changent que le dessin. */
export function cardLayout(c: WebContent, _w: number, _h: number): CardLayout {
  const colors = { fill: CARD_FILL, stroke: CARD_STROKE, heading: CARD_HEADING, text: CARD_TEXT };
  if (c.type === "page") return { label: PAGE_LABEL, title: c.title === "" ? PAGE_LABEL : c.title, address: shortAddress(c.url), ...colors };
  return { label: CODE_LABEL, title: blockTitle(c), address: "", ...colors };
}

function makeCanvas(w: number, h: number): { ctx: CanvasRenderingContext2D; read(): ImageData } {
  const canvas = typeof OffscreenCanvas === "function" ? new OffscreenCanvas(w, h) : Object.assign(document.createElement("canvas"), { width: w, height: h });
  const ctx = canvas.getContext("2d") as CanvasRenderingContext2D | null;
  if (ctx === null) throw new Error("dessin indisponible");
  return { ctx, read: () => ctx.getImageData(0, 0, w, h) };
}

/** PNG de la carte (sans le contenu : `withPngText` l'ajoute) ; plus grand côté ≤ `CARD_MAX_SIDE`. */
export async function drawWebCard(c: WebContent, w: number, h: number): Promise<Uint8Array> {
  const k = Math.min(1, CARD_MAX_SIDE / Math.max(w, h));
  const pw = Math.max(1, Math.round(w * k));
  const ph = Math.max(1, Math.round(h * k));
  const lay = cardLayout(c, w, h);
  const { ctx, read } = makeCanvas(pw, ph);
  ctx.fillStyle = lay.fill;
  ctx.fillRect(0, 0, pw, ph);
  ctx.strokeStyle = lay.stroke;
  ctx.lineWidth = 2;
  ctx.strokeRect(1, 1, pw - 2, ph - 2);
  const pad = Math.max(8, Math.round(Math.min(pw, ph) * 0.05));
  const size = Math.max(10, Math.round(Math.min(pw, ph) * 0.07));
  ctx.textBaseline = "top";
  ctx.fillStyle = lay.text;
  ctx.font = `${size}px system-ui, sans-serif`;
  ctx.fillText(lay.label, pad, pad, pw - 2 * pad);
  ctx.fillStyle = lay.heading;
  ctx.font = `600 ${Math.round(size * 1.4)}px system-ui, sans-serif`;
  ctx.fillText(lay.title, pad, pad + size * 2, pw - 2 * pad);
  if (lay.address !== "") {
    ctx.fillStyle = lay.text;
    ctx.font = `${size}px system-ui, sans-serif`;
    ctx.fillText(lay.address, pad, pad + size * 4, pw - 2 * pad);
  }
  const img = read();
  return encodePng(pw, ph, 4, new Uint8Array(img.data.buffer, img.data.byteOffset, img.data.byteLength));
}
