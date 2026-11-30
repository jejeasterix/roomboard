// OI77 (D6) : l'image est lue telle qu'affichée (rognée, retournée, tournée) : un canevas reçoit la bitmap décodée avec
// la transformation des réglages de l'image ; les boîtes lues sont donc déjà en pixels de la boîte affichée.
import type { ImageData, Matrix } from "../core/api";
import type { AssetStore } from "../core/asset-store";
import { displaySize, sourceToDisplay } from "../core/image-params";
import { kindOfMime, type DecodedImage } from "../platform/image-import";
import type { SourceLue } from "./reconnaitre-texte";

/** Échelle de la bitmap décodée (qui peut être réduite) par rapport à la source de l'image. */
const echelle = (i: ImageData, largeurBitmap: number): number => largeurBitmap / i.w;

/** Taille en pixels du canevas de lecture : boîte affichée à l'échelle de la bitmap. */
export function tailleLecture(i: ImageData, largeurBitmap: number): [number, number] {
  const [w, h] = displaySize(i);
  const k = echelle(i, largeurBitmap);
  return [Math.max(1, Math.round(w * k)), Math.max(1, Math.round(h * k))];
}

/** Matrice (canevas 2D) qui envoie un pixel de la bitmap vers le canevas de lecture. */
export function affineLecture(i: ImageData, largeurBitmap: number): Matrix {
  const k = echelle(i, largeurBitmap);
  const [x0, y0] = sourceToDisplay(i, 0, 0);
  const [x1, y1] = sourceToDisplay(i, 1, 0);
  const [x2, y2] = sourceToDisplay(i, 0, 1);
  const pur = (n: number): number => n + 0; // évite -0
  return [pur(x1 - x0), pur(y1 - y0), pur(x2 - x0), pur(y2 - y0), pur(x0 * k), pur(y0 * k)];
}

export interface PortsImageLue {
  readonly assets: Pick<AssetStore, "get">;
  readonly decode: (blob: Blob, kind: NonNullable<ReturnType<typeof kindOfMime>>) => Promise<DecodedImage>;
  readonly canevas?: () => HTMLCanvasElement;
}

/** Image de la page `page` prête à lire ; null si l'asset manque. */
export async function chargerImageLue(page: string, image: ImageData, matrix: Matrix, ports: PortsImageLue): Promise<SourceLue | null> {
  const blob = ports.assets.get(image.asset);
  if (blob === undefined) return null;
  const { bitmap } = await ports.decode(blob, kindOfMime(blob.type) ?? "png");
  try {
    const [w, h] = tailleLecture(image, bitmap.width);
    const c = ports.canevas?.() ?? document.createElement("canvas");
    c.width = w;
    c.height = h;
    const ctx = c.getContext("2d")!;
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, w, h);
    const [a, b, cc, d, e, f] = affineLecture(image, bitmap.width);
    ctx.setTransform(a, b, cc, d, e, f);
    ctx.drawImage(bitmap, 0, 0);
    const [dw, dh] = displaySize(image);
    return { image: c, page, matrix, largeurLue: w, hauteurLue: h, displayW: dw, displayH: dh };
  } finally {
    bitmap.close();
  }
}
