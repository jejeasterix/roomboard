/** OT79 : image d'une face de dé : lue comme toute image déposée, réduite, réécrite légère. L'original n'est jamais gardé. */
import { browserExportCanvas } from "./pdf-overlay";
import { decodeImage, HEAD_BYTES, ImageTooLargeError, sniffImage } from "../platform/image-import";

export const FACE_SIDES: readonly number[] = [512, 384, 256];
export const FACE_BYTES = 300_000;

export interface SmallImage {
  readonly blob: Blob;
  readonly w: number;
  readonly h: number;
}
const encode = (c: HTMLCanvasElement, type: string): Promise<Blob | null> => new Promise((ok) => c.toBlob(ok, type, 0.86));

/** null : pas une image lisible ; au-delà de 100 Mpx : l'erreur de l'import. */
export async function shrinkImage(blob: Blob, name: string): Promise<SmallImage | null> {
  const kind = sniffImage(new Uint8Array(await blob.slice(0, HEAD_BYTES).arrayBuffer()), name);
  if (kind === null) return null;
  let smallest: SmallImage | null = null;
  for (const side of FACE_SIDES) {
    let bitmap: ImageBitmap;
    try {
      ({ bitmap } = await decodeImage(blob, kind, side));
    } catch (e) {
      if (e instanceof ImageTooLargeError) throw e;
      return null;
    }
    const [w, h] = [bitmap.width, bitmap.height];
    const canvas = browserExportCanvas(w, h);
    try {
      canvas.ctx.drawImage(bitmap, 0, 0);
      // Safari n'écrit pas de WebP : `toBlob` rend alors un PNG, plus lourd ; la taille suivante le réduit.
      const out = await encode(canvas.ctx.canvas as HTMLCanvasElement, "image/webp");
      if (out === null) return null;
      smallest = { blob: out, w, h };
      if (out.size <= FACE_BYTES) return smallest;
    } finally {
      bitmap.close();
      canvas.release();
    }
  }
  return smallest;
}
