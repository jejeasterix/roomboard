// Carte d'une page web ou d'un bloc de code : l'image qui porte le contenu (PNG `iTXt`) et que le tableau montre tant que
// le cadre vivant n'est pas là (aspect de `paintPlaceholder`, canvas2d.ts). Jetons de docs/design/charte.md.
import { qrMatrix } from "../engine/qr";
import { encodePng } from "../platform/png-encode";
import { blockTitle, type WebContent } from "./web-file";
import { siteVerdict } from "./web-sites";

export const CARD_MAX_SIDE = 1280;
export const ADDRESS_MAX = 60;
export const PAGE_LABEL = "Page web";
export const CODE_LABEL = "Bloc de code";
export const REFUSE_NOTE = "Ce site ne se laisse pas afficher dans le tableau.";
const CARD_FILL = "#FAFAFE"; // --rf-gray-100
export const CARD_STROKE = "#E0E0E8"; // --rf-gray-300
export const CARD_TEXT = "#333333"; // --rf-gray-800
export const CARD_HEADING = "#182946"; // --rf-navy-500

export interface CardLayout {
  readonly label: string;
  readonly title: string;
  readonly address: string;
  /** Une phrase d'explication (site qui refuse d'être affiché) ; vide sinon. */
  readonly note: string;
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

/** Nom du site : l'hôte de l'adresse sans « www. » ; l'adresse brute si elle ne se lit pas. */
export function siteName(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, "") || url;
  } catch {
    return url;
  }
}

/** Libellé, titre et adresse raccourcie de la carte ; pur. */
/** Titre montré d'une page : le sien, sinon le nom du site. */
export function pageTitle(c: { url: string; title: string }): string {
  return c.title === "" ? siteName(c.url) : c.title;
}

export function cardLayout(c: WebContent): CardLayout {
  const colors = { fill: CARD_FILL, stroke: CARD_STROKE, heading: CARD_HEADING, text: CARD_TEXT };
  if (c.type === "page") return { label: PAGE_LABEL, title: pageTitle(c), address: shortAddress(c.url), note: siteVerdict(c.url) === "refuse" ? REFUSE_NOTE : "", ...colors };
  return { label: CODE_LABEL, title: blockTitle(c), address: "", note: "", ...colors };
}

export const QR_QUIET = 4; // modules de silence autour du QR (norme)
export const QR_SHARE = 0.3; // part de la hauteur de la carte
export const QR_MIN_CELL = 2; // en dessous, le QR serait illisible : carte sans QR

export interface QrLayout {
  readonly modules: readonly (readonly boolean[])[];
  /** Côté d'un module en pixels entiers. */
  readonly cell: number;
  /** Coin haut-gauche du carré blanc (silence compris) et son côté, en pixels entiers. */
  readonly x: number;
  readonly y: number;
  readonly side: number;
}

/** Place du QR de l'adresse : à droite, ≈ 30 % de la hauteur, modules de pixels entiers, silence de 4 modules ; null pour un
 *  bloc de code, une adresse trop longue ou une carte trop petite. */
export function qrLayout(c: WebContent, pw: number, ph: number): QrLayout | null {
  if (c.type !== "page") return null;
  const modules = qrMatrix(c.url);
  if (modules === null) return null;
  const span = modules.length + 2 * QR_QUIET;
  const cell = Math.floor((ph * QR_SHARE) / span);
  if (cell < QR_MIN_CELL) return null;
  const side = cell * span;
  const pad = Math.max(8, Math.round(Math.min(pw, ph) * 0.05));
  const x = pw - pad - side;
  if (x < pad) return null;
  return { modules, cell, x, y: Math.max(pad, Math.round((ph - side) / 2)), side };
}

export function makeCanvas(w: number, h: number): { ctx: CanvasRenderingContext2D; read(): ImageData } {
  const canvas = typeof OffscreenCanvas === "function" ? new OffscreenCanvas(w, h) : Object.assign(document.createElement("canvas"), { width: w, height: h });
  const ctx = canvas.getContext("2d") as CanvasRenderingContext2D | null;
  if (ctx === null) throw new Error("dessin indisponible");
  return { ctx, read: () => ctx.getImageData(0, 0, w, h) };
}

/** PNG de la carte (sans le contenu : `withPngText` l'ajoute) ; plus grand côté ≤ `CARD_MAX_SIDE`. */
export interface CardOptions {
  /** Image choisie par l'utilisateur : elle remplace la carte (l'adresse reste dans le bloc `iTXt`). */
  readonly image?: ImageBitmap;
  /** QR de l'adresse ; vrai par défaut pour une page sans image choisie. */
  readonly qr?: boolean;
}

export async function drawWebCard(c: WebContent, w: number, h: number, opts: CardOptions = {}): Promise<Uint8Array> {
  const k = Math.min(1, CARD_MAX_SIDE / Math.max(w, h));
  const pw = Math.max(1, Math.round(w * k));
  const ph = Math.max(1, Math.round(h * k));
  const lay = cardLayout(c);
  const { ctx, read } = makeCanvas(pw, ph);
  if (opts.image !== undefined) {
    ctx.fillStyle = lay.fill;
    ctx.fillRect(0, 0, pw, ph);
    const k2 = Math.min(pw / opts.image.width, ph / opts.image.height);
    const dw = Math.max(1, Math.round(opts.image.width * k2));
    const dh = Math.max(1, Math.round(opts.image.height * k2));
    ctx.drawImage(opts.image, Math.round((pw - dw) / 2), Math.round((ph - dh) / 2), dw, dh);
    const shot = read();
    return encodePng(pw, ph, 4, new Uint8Array(shot.data.buffer, shot.data.byteOffset, shot.data.byteLength));
  }
  ctx.fillStyle = lay.fill;
  ctx.fillRect(0, 0, pw, ph);
  ctx.strokeStyle = lay.stroke;
  ctx.lineWidth = 2;
  ctx.strokeRect(1, 1, pw - 2, ph - 2);
  const pad = Math.max(8, Math.round(Math.min(pw, ph) * 0.05));
  const qrBox = opts.qr === false ? null : qrLayout(c, pw, ph);
  const textW = (qrBox === null ? pw : qrBox.x) - 2 * pad;
  const size = Math.max(10, Math.round(Math.min(pw, ph) * 0.07));
  ctx.textBaseline = "top";
  ctx.fillStyle = lay.text;
  ctx.font = `${size}px system-ui, sans-serif`;
  ctx.fillText(lay.label, pad, pad, textW);
  ctx.fillStyle = lay.heading;
  ctx.font = `600 ${Math.round(size * 1.4)}px system-ui, sans-serif`;
  ctx.fillText(lay.title, pad, pad + size * 2, textW);
  if (lay.address !== "") {
    ctx.fillStyle = lay.text;
    ctx.font = `${size}px system-ui, sans-serif`;
    ctx.fillText(lay.address, pad, pad + size * 4, textW);
  }
  if (lay.note !== "") {
    ctx.fillStyle = lay.heading;
    let line = "";
    let y = pad + size * 5.5;
    for (const word of lay.note.split(" ")) {
      const next = line === "" ? word : `${line} ${word}`;
      if (line !== "" && ctx.measureText(next).width > textW) {
        ctx.fillText(line, pad, y, textW);
        y += size * 1.4;
        line = word;
      } else line = next;
    }
    ctx.fillText(line, pad, y, textW);
  }
  if (qrBox !== null) {
    ctx.fillStyle = "#FFFFFF";
    ctx.fillRect(qrBox.x, qrBox.y, qrBox.side, qrBox.side);
    ctx.fillStyle = "#000000";
    qrBox.modules.forEach((row, r) => row.forEach((dark, col) => {
      if (dark) ctx.fillRect(qrBox.x + (QR_QUIET + col) * qrBox.cell, qrBox.y + (QR_QUIET + r) * qrBox.cell, qrBox.cell, qrBox.cell);
    }));
  }
  const img = read();
  return encodePng(pw, ph, 4, new Uint8Array(img.data.buffer, img.data.byteOffset, img.data.byteLength));
}
