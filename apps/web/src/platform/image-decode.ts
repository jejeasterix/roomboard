/**
 * Décodage d'une image sans DOM (C6b, B7, B25), partagé par la page (`image-import.ts`, qui le réexporte) et le Worker de
 * pixels : orientation EXIF appliquée, refus au-delà de 100 Mpx (U26), réduction du côté le plus long à `max` (copie
 * d'affichage, `DISPLAY_MAX`) ; `max = Infinity` : l'original à pleine résolution. Les ports viennent de l'appelant (le
 * Worker n'a pas d'`HTMLImageElement` : son `loadSvg` refuse). N'importe ni le moteur, ni l'application, ni le DOM.
 * OG90 : un SVG est pixellisé à la taille que lui donne `headerSize` (D64, celle de la CLI) : un SVG à `viewBox` seul n'a
 * pas de taille propre, et `createImageBitmap` le refuse sans `resizeWidth` ni `resizeHeight`.
 */
import { headerSize, type HeaderKind } from "./image-size";

export type ImageKind = "png" | "jpeg" | HeaderKind;

export const MAX_PIXELS = 100_000_000;
export const DISPLAY_MAX = 4096;
export const TOO_MANY_PIXELS = "image trop grande (plus de 100 millions de pixels)";

export interface DecodedImage {
  readonly bitmap: ImageBitmap;
  /** Taille source orientée (EXIF appliqué), en pixels. */
  readonly w: number;
  readonly h: number;
}

export interface DecodePorts {
  createImageBitmap(src: ImageBitmapSource, opts?: ImageBitmapOptions): Promise<ImageBitmap>;
  /** SVG : `HTMLImageElement` hors DOM sur une URL `blob:` (R13). */
  loadSvg(blob: Blob): Promise<ImageBitmapSource>;
}

export class ImageTooLargeError extends Error {
  constructor() {
    super(TOO_MANY_PIXELS);
    this.name = "ImageTooLargeError";
  }
}

/** Premier Mio : la balise racine d'un SVG y tient (`headerSize`). */
const SVG_HEAD = 1 << 20;

/** Côté le plus long ramené à `max` (jamais agrandi), au moins 1 px. */
function fitted(w: number, h: number, max: number): ImageBitmapOptions {
  const k = Math.min(1, max / Math.max(w, h));
  return { resizeWidth: Math.max(1, Math.round(w * k)), resizeHeight: Math.max(1, Math.round(h * k)), resizeQuality: "high" };
}

/** OG90 : SVG pixellisé une fois, à sa taille D64 ramenée à `max` ; refusé au-delà de 100 Mpx avant toute pixellisation. */
async function decodeSvg(blob: Blob, max: number, ports: DecodePorts): Promise<DecodedImage> {
  const size = headerSize(new Uint8Array(await blob.slice(0, SVG_HEAD).arrayBuffer()), "svg");
  if (size !== null && size.w * size.h > MAX_PIXELS) throw new ImageTooLargeError();
  const source = await ports.loadSvg(blob);
  if (size === null) return decodeSource(source, max, ports);
  return { bitmap: await ports.createImageBitmap(source, fitted(size.w, size.h, max)), w: size.w, h: size.h };
}

/** Décode ; refuse au-delà de 100 Mpx (bitmap fermé) ; côté le plus long au-delà de `max` : bitmap d'affichage réduit. */
export async function decodeImage(blob: Blob, kind: ImageKind, max: number, ports: DecodePorts): Promise<DecodedImage> {
  if (kind === "svg") return decodeSvg(blob, max, ports);
  return decodeSource(blob, max, ports);
}

async function decodeSource(source: ImageBitmapSource, max: number, ports: DecodePorts): Promise<DecodedImage> {
  const full = await ports.createImageBitmap(source, { imageOrientation: "from-image" });
  const w = full.width;
  const h = full.height;
  if (w * h > MAX_PIXELS) {
    full.close();
    throw new ImageTooLargeError();
  }
  const side = Math.max(w, h);
  if (side <= max) return { bitmap: full, w, h };
  try {
    return { bitmap: await ports.createImageBitmap(full, fitted(w, h, max)), w, h };
  } finally {
    full.close();
  }
}
