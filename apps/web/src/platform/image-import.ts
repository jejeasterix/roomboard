/**
 * Module image (DAR3, U26, U33) : reconnaissance par octets magiques, taille lue dans l'en-tête (R15 ; tous les formats
 * depuis cli-lot4, D63), décodage par le navigateur (R13), géométrie d'insertion (R4, R5) et l'entrée `image` du registre d'import (R1).
 * Partagé par le dépôt, le collage, « Importer » et le cache des bitmaps du rendu. Jamais de SVG dans le DOM.
 */
import type { Matrix } from "../core/api";
import { screenToWorld, type Camera } from "../engine/camera";
import { PAGE_HEIGHT, PAGE_WIDTH, type PageRect } from "../engine/page";
import { messageOf } from "./controller";
import type { Point } from "./files";
import type { ImportHandler, StageRect } from "./import-handler";
import { DISPLAY_MAX, decodeImage as decodeWith, ImageTooLargeError, MAX_PIXELS, TOO_MANY_PIXELS, type DecodePorts, type DecodedImage, type ImageKind } from "./image-decode";
import { HEADER_SCAN, headerSize } from "./image-size";
export { DISPLAY_MAX, ImageTooLargeError, MAX_PIXELS, TOO_MANY_PIXELS, type DecodePorts, type DecodedImage, type ImageKind } from "./image-decode";
/** Cible d'import et rectangle du stage : `import-handler.ts` (OF13, D5), réexportés ici pour leurs importeurs. */
export type { ImageTarget, StageRect } from "./import-handler";

export const IMAGE_MIME: Readonly<Record<ImageKind, string>> = Object.freeze({
  png: "image/png",
  jpeg: "image/jpeg",
  gif: "image/gif",
  webp: "image/webp",
  bmp: "image/bmp",
  ico: "image/x-icon",
  svg: "image/svg+xml",
  avif: "image/avif",
  heic: "image/heic",
});

export const HEAD_BYTES = 4096;
export const CASCADE_STEP = 24;
export const FIT_SHARE = 0.8;
export const HEIC_UNREADABLE = "HEIC illisible sur ce poste";
export const TAB_CLOSED_MESSAGE = "onglet fermé pendant l'import, image non insérée";
// Le SOFn d'un JPEG est cherché dans le premier Mio (`HEADER_SCAN`, blocs EXIF compris).

const starts = (h: Uint8Array, sig: readonly number[]): boolean => sig.every((b, i) => h[i] === b);
const ascii = (h: Uint8Array, from: number, to: number): string => String.fromCharCode(...h.subarray(from, to));

function isSvg(head: Uint8Array, name: string): boolean {
  const text = new TextDecoder("utf-8").decode(head).replace(/^\uFEFF/, "").trimStart();
  if (!text.startsWith("<")) return false;
  // Prologue `<?xml …?>`, commentaires et `<!DOCTYPE svg …>` d'abord ; une page HTML qui contient un <svg> n'en est pas un.
  const rest = text.replace(/^(?:\s|<\?[\s\S]*?\?>|<!--[\s\S]*?-->|<!DOCTYPE\s+svg\b[^>[]*(?:\[[\s\S]*?\])?\s*>)+/i, "");
  if (/^<svg[\s>/]/i.test(rest)) return true;
  // En-tête coupé dans le prologue (4 Kio) : le nom `.svg` tranche.
  return name.toLowerCase().endsWith(".svg") && (rest === "" || /^(?:<\?|<!--|<!DOCTYPE\s+svg)/i.test(rest));
}

/** Format d'image d'après les premiers octets ; `name` ne sert qu'au SVG sans balise `<svg` dans l'en-tête. */
export function sniffImage(head: Uint8Array, name: string): ImageKind | null {
  if (starts(head, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) return "png";
  if (starts(head, [0xff, 0xd8, 0xff])) return "jpeg";
  const six = ascii(head, 0, 6);
  if (six === "GIF87a" || six === "GIF89a") return "gif";
  if (ascii(head, 0, 4) === "RIFF" && ascii(head, 8, 12) === "WEBP") return "webp";
  if (ascii(head, 0, 2) === "BM" && head.length >= 26) return "bmp";
  if (starts(head, [0x00, 0x00, 0x01, 0x00]) && head.length >= 6 && ((head[4] ?? 0) | (head[5] ?? 0)) !== 0) return "ico";
  if (ascii(head, 4, 8) === "ftyp") {
    const size = (((head[0] ?? 0) << 24) | ((head[1] ?? 0) << 16) | ((head[2] ?? 0) << 8) | (head[3] ?? 0)) >>> 0;
    const brands = ascii(head, 8, Math.min(head.length, Math.max(12, size)));
    if (/avi[fs]/.test(brands)) return "avif";
    if (/hei[cxms]|hev[cx]|mif1|msf1/.test(brands)) return "heic";
  }
  if (isSvg(head, name)) return "svg";
  return null;
}

export function kindOfMime(mime: string): ImageKind | null {
  if (mime === "image/vnd.microsoft.icon") return "ico";
  if (mime === "image/heif") return "heic";
  const found = (Object.keys(IMAGE_MIME) as ImageKind[]).find((k) => IMAGE_MIME[k] === mime);
  return found ?? null;
}

/** Premier segment SOFn (C0 à CF sauf C4, C8, CC) : hauteur puis largeur, gros-boutistes. */
export function jpegSize(b: Uint8Array): { readonly w: number; readonly h: number } | null {
  let i = 2;
  while (i + 8 < b.length) {
    if (b[i] !== 0xff) return null;
    const marker = b[i + 1] ?? 0;
    if (marker === 0xff) {
      i += 1;
      continue;
    }
    if (marker === 0xd8 || marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) {
      i += 2;
      continue;
    }
    if (marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc) {
      return { h: ((b[i + 5] ?? 0) << 8) | (b[i + 6] ?? 0), w: ((b[i + 7] ?? 0) << 8) | (b[i + 8] ?? 0) };
    }
    if (marker === 0xd9 || marker === 0xda) return null;
    i += 2 + (((b[i + 2] ?? 0) << 8) | (b[i + 3] ?? 0));
  }
  return null;
}

/** Taille lue dans l'en-tête, avant tout décodage (R15) : PNG (IHDR), JPEG (SOFn), puis (cli-lot4, D63) GIF, WebP, BMP,
 *  ICO, AVIF, HEIC et SVG par `headerSize` sur le premier Mio ; null : illisible. */
export async function probeSize(blob: Blob, kind: ImageKind): Promise<{ readonly w: number; readonly h: number } | null> {
  if (kind === "png") {
    const h = new Uint8Array(await blob.slice(0, 24).arrayBuffer());
    if (h.length < 24 || ascii(h, 12, 16) !== "IHDR") return null;
    const v = new DataView(h.buffer, h.byteOffset, h.byteLength);
    return { w: v.getUint32(16), h: v.getUint32(20) };
  }
  if (kind === "jpeg") return jpegSize(new Uint8Array(await blob.slice(0, HEADER_SCAN).arrayBuffer()));
  return headerSize(new Uint8Array(await blob.slice(0, HEADER_SCAN).arrayBuffer()), kind);
}

export type ImageDecoder = (blob: Blob, kind: ImageKind) => Promise<DecodedImage>;

/** OH29 : décodeur d'images sûres (PNG de l'extraction PDF, valides et sans orientation) : taille lue dans l'en-tête,
 *  mêmes refus que `decodeImage` (illisible, plus de 100 Mpx) ; aucun pixel décodé, le rendu les décode une fois. */
export const headerDecode: ImageDecoder = async (blob, kind) => {
  const size = await probeSize(blob, kind);
  if (size === null) throw new Error(`image ${kind} : taille illisible dans l'en-tête`);
  if (size.w * size.h > MAX_PIXELS) throw new ImageTooLargeError();
  return { bitmap: { close: () => undefined } as unknown as ImageBitmap, w: size.w, h: size.h };
};

export function browserDecodePorts(): DecodePorts {
  return {
    createImageBitmap: (src, opts) => globalThis.createImageBitmap(src, opts),
    loadSvg: (blob, size) =>
      new Promise((resolve, reject) => {
        const url = URL.createObjectURL(blob);
        const img = new Image();
        img.onload = () => {
          URL.revokeObjectURL(url);
          if (size === undefined) return resolve(img);
          // OG90 : peint à la taille voulue ; `createImageBitmap(img, { resizeWidth })` rend transparent un SVG à `viewBox` seul.
          const canvas = new OffscreenCanvas(size.w, size.h);
          const g = canvas.getContext("2d");
          if (g === null) return reject(new Error("SVG illisible"));
          g.drawImage(img, 0, 0, size.w, size.h);
          resolve(canvas);
        };
        img.onerror = () => {
          URL.revokeObjectURL(url);
          reject(new Error("SVG illisible"));
        };
        img.src = url;
      }),
  };
}

/** Décode avec les ports du navigateur par défaut (`image-decode.ts`, B25) ; refuse au-delà de 100 Mpx (bitmap fermé) ;
 *  côté le plus long au-delà de `max` : bitmap d'affichage réduit. */
export function decodeImage(blob: Blob, kind: ImageKind, max = DISPLAY_MAX, ports: DecodePorts = browserDecodePorts()): Promise<DecodedImage> {
  return decodeWith(blob, kind, max, ports);
}

/** Point d'insertion monde (R4) : `at` dans le stage → monde ; `at` nul ou hors du stage → centre de la vue. */
export function anchorOf(rect: StageRect, camera: Camera, at: Point | null): readonly [number, number] {
  const inside =
    at !== null && at.x >= rect.left && at.x <= rect.left + rect.width && at.y >= rect.top && at.y <= rect.top + rect.height;
  const [x, y] = inside
    ? screenToWorld(camera, at.x - rect.left, at.y - rect.top)
    : screenToWorld(camera, rect.width / 2, rect.height / 2);
  return [x, y];
}

/** Cadre d'une cible qui ne dit pas le sien (`ImageTarget.frame` absent) : la page par défaut, 1920 × 1080. */
export const DEFAULT_FRAME: PageRect = { x0: 0, y0: 0, x1: PAGE_WIDTH, y1: PAGE_HEIGHT };

/**
 * Partie visible de la page en unités monde (R5) : largeur coupée au cadre (Page), hauteur de la vue ; Infini (`frame`
 * null, DA4) : toute la vue, sans coupe (une image déposée à gauche de l'origine reste au point de dépôt). `frame`
 * absent : la page par défaut (appelants qui ne lisent pas encore le cadre).
 */
export function visibleOf(rect: StageRect, camera: Camera, frame: PageRect | null = DEFAULT_FRAME): { readonly w: number; readonly h: number } {
  const [x0] = screenToWorld(camera, 0, 0);
  const [x1] = screenToWorld(camera, rect.width, rect.height);
  const w = frame === null ? x1 - x0 : Math.min(x1, frame.x1) - Math.max(x0, frame.x0);
  return { w: w > 0 ? w : rect.width / camera.zoom, h: rect.height / camera.zoom };
}

/** Matrice d'insertion (R4, R5) : réduite (jamais agrandie) à 80 % du visible, centrée sur `anchor`, décalée de 24 × `index`. */
export function placement(
  w: number,
  h: number,
  anchor: readonly [number, number],
  visible: { readonly w: number; readonly h: number },
  index: number,
): Matrix {
  const fit = (room: number, size: number): number => (room > 0 ? (FIT_SHARE * room) / size : 1);
  const s = Math.min(1, fit(visible.w, w), fit(visible.h, h));
  const d = CASCADE_STEP * index;
  return [s, 0, 0, s, anchor[0] - (s * w) / 2 + d, anchor[1] - (s * h) / 2 + d];
}

/** Entrée `image` du registre (R1) : en-tête, décodage, empreinte, `AddImage` en une étape (R6). */
export function imageHandler(deps: { readonly decode?: ImageDecoder } = {}): ImportHandler {
  const decode: ImageDecoder = deps.decode ?? ((b, k) => decodeImage(b, k));
  return {
    id: "image",
    // vocabulaire : discriminant interne du registre d'import, jamais montré
    nature: "objet",
    detect: (head, name) => sniffImage(head, name) !== null,
    async run(file, ctx) {
      const kind = sniffImage(ctx.head, file.name);
      const target = ctx.target;
      if (kind === null || target === null) return "failed";
      const mime = IMAGE_MIME[kind];
      try {
        const blob = ctx.blob.type === mime ? ctx.blob : new Blob([ctx.blob], { type: mime });
        const probed = await probeSize(blob, kind);
        if (probed !== null && probed.w * probed.h > MAX_PIXELS) {
          await ctx.notify(`${file.name} : ${TOO_MANY_PIXELS}`);
          return "failed";
        }
        let decoded: DecodedImage;
        try {
          decoded = await decode(blob, kind);
        } catch (e) {
          if (e instanceof ImageTooLargeError) await ctx.notify(`${file.name} : ${TOO_MANY_PIXELS}`);
          else if (kind === "heic") await ctx.notify(`${file.name} : ${HEIC_UNREADABLE}`);
          else await ctx.notify(`Image illisible (${file.name}) : ${messageOf(e)}`);
          return "failed";
        }
        decoded.bitmap.close(); // le rendu décode à nouveau depuis le magasin (cache par empreinte, DAR2)
        const id = await target.assets.put(blob);
        // Vérifié après `put` (asynchrone : lecture et SHA-256), juste avant le premier appel au moteur : l'onglet a pu se fermer pendant l'écriture.
        if (target.alive?.() === false) {
          await ctx.notify(`${file.name} : ${TAB_CLOSED_MESSAGE}`);
          return "failed";
        }
        const rect = target.stageRect();
        const camera = target.camera();
        const frame = target.frame ? target.frame() : DEFAULT_FRAME;
        const change = target.run({
          type: "AddImage",
          page: target.page(),
          asset: { id, name: file.name, mime, size: blob.size },
          w: decoded.w,
          h: decoded.h,
          matrix: placement(decoded.w, decoded.h, anchorOf(rect, camera, ctx.at), visibleOf(rect, camera, frame), ctx.inserted),
        });
        return change === null ? "failed" : "inserted";
      } catch (e) {
        await ctx.notify(`Import impossible (${file.name}) : ${messageOf(e)}`);
        return "failed";
      }
    },
  };
}
