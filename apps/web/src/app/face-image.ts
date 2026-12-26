/** OT79 : image d'une face de dé : lue comme toute image déposée, réduite, réécrite légère. L'original n'est jamais gardé. */
import { browserExportCanvas } from "./pdf-overlay";
import { decodeImage, HEAD_BYTES, IMAGE_MIME, ImageTooLargeError, sniffImage, type DecodedImage, type ImageKind } from "../platform/image-import";

export const FACE_SIDES: readonly number[] = [512, 384, 256];
export const FACE_BYTES = 300_000;

export interface SmallImage {
  readonly blob: Blob;
  readonly w: number;
  readonly h: number;
}
export interface ShrinkPorts {
  decode(blob: Blob, kind: ImageKind, side: number): Promise<DecodedImage>;
  /** Image réécrite, légère ; Safari n'écrit pas de WebP et rend un PNG. */
  encode(bitmap: ImageBitmap): Promise<Blob | null>;
}
const browserPorts: ShrinkPorts = {
  decode: decodeImage,
  async encode(bitmap) {
    const canvas = browserExportCanvas(bitmap.width, bitmap.height);
    try {
      canvas.ctx.drawImage(bitmap, 0, 0);
      return await new Promise((ok) => canvas.ctx.canvas.toBlob(ok, "image/webp", 0.86));
    } finally {
      canvas.release();
    }
  },
};

/** null : pas une image lisible ; au-delà de 100 Mpx : l'erreur de l'import. */
export async function shrinkImage(file: Blob, name: string, ports: ShrinkPorts = browserPorts): Promise<SmallImage | null> {
  const kind = sniffImage(new Uint8Array(await file.slice(0, HEAD_BYTES).arrayBuffer()), name);
  if (kind === null) return null;
  // La coque rend un fichier sans type : un SVG sans type ne se lit pas.
  const blob = file.type === IMAGE_MIME[kind] ? file : new Blob([file], { type: IMAGE_MIME[kind] });
  let small: SmallImage | null = null;
  for (const side of FACE_SIDES) {
    let bitmap: ImageBitmap;
    try {
      ({ bitmap } = await ports.decode(blob, kind, side));
    } catch (e) {
      if (e instanceof ImageTooLargeError) throw e;
      return null;
    }
    const [w, h] = [bitmap.width, bitmap.height];
    const out = await ports.encode(bitmap).finally(() => bitmap.close());
    if (out === null) return null;
    small = { blob: out, w, h };
    if (out.size <= FACE_BYTES) break;
  }
  return small;
}
