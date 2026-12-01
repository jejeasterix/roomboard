// OI77 (D6) : l'image est lue telle qu'affichée (rognée, retournée, tournée) : un canevas reçoit la bitmap décodée avec
// la transformation des réglages de l'image ; les boîtes lues sont donc déjà en pixels de la boîte affichée.
import type { ImageData, Matrix } from "../core/api";
import type { AssetStore } from "../core/asset-store";
import { displaySize, sourceToDisplay } from "../core/image-params";
import { composeMatrix, invertMatrix } from "../core/shapes";
import { kindOfMime, type DecodedImage } from "../platform/image-import";
import type { SourceLue } from "./reconnaitre-texte";

/** Échelle de la bitmap décodée (qui peut être réduite) par rapport à la source de l'image. */
const echelle = (i: ImageData, largeurBitmap: number): number => largeurBitmap / i.w;

const IDENTITE: Matrix = [1, 0, 0, 1, 0, 0];

/** Quarts de tour et miroirs portés par la matrice de l'image (Maj+R, Maj+H, Alt+T agissent sur elle, pas sur les réglages),
 *  en affine qui envoie la boîte `w` × `h` vers la même boîte vue à l'endroit, coin minimal à l'origine. Rotation
 *  quelconque (non multiple de 90°) : identité, l'image est lue non tournée. */
export function orientationLecture(m: Matrix, w: number, h: number): Matrix {
  const sx = Math.hypot(m[0], m[1]);
  const sy = Math.hypot(m[2], m[3]);
  if (!(sx > 1e-12) || !(sy > 1e-12)) return IDENTITE;
  const l = [m[0] / sx, m[1] / sx, m[2] / sy, m[3] / sy];
  const r = l.map(Math.round) as [number, number, number, number];
  if (l.some((v, k) => Math.abs(v - r[k]!) > 1e-6) || Math.abs(Math.abs(r[0] * r[3] - r[1] * r[2]) - 1) > 1e-9) return IDENTITE;
  const [la, lb, lc, ld] = r.map((v) => v + 0);
  const tx = -Math.min(0, la! * w, lc! * h, la! * w + lc! * h);
  const ty = -Math.min(0, lb! * w, ld! * h, lb! * w + ld! * h);
  return [la!, lb!, lc!, ld!, tx + 0, ty + 0];
}

/** Taille de la boîte `w` × `h` après l'orientation `o`. */
const tailleOrientee = (o: Matrix, w: number, h: number): [number, number] => [Math.abs(o[0]) * w + Math.abs(o[2]) * h, Math.abs(o[1]) * w + Math.abs(o[3]) * h];

/** Taille en pixels du canevas de lecture : boîte affichée à l'échelle de la bitmap, à l'endroit si `matrix` est donnée. */
export function tailleLecture(i: ImageData, largeurBitmap: number, matrix?: Matrix): [number, number] {
  const [w, h] = displaySize(i);
  const k = echelle(i, largeurBitmap);
  const pw = Math.max(1, Math.round(w * k));
  const ph = Math.max(1, Math.round(h * k));
  return matrix === undefined ? [pw, ph] : tailleOrientee(orientationLecture(matrix, pw, ph), pw, ph);
}

/** Matrice (canevas 2D) qui envoie un pixel de la bitmap vers le canevas de lecture. */
export function affineLecture(i: ImageData, largeurBitmap: number, matrix?: Matrix): Matrix {
  const k = echelle(i, largeurBitmap);
  const [x0, y0] = sourceToDisplay(i, 0, 0);
  const [x1, y1] = sourceToDisplay(i, 1, 0);
  const [x2, y2] = sourceToDisplay(i, 0, 1);
  const pur = (n: number): number => n + 0; // évite -0
  const base: Matrix = [pur(x1 - x0), pur(y1 - y0), pur(x2 - x0), pur(y2 - y0), pur(x0 * k), pur(y0 * k)];
  if (matrix === undefined) return base;
  const [pw, ph] = tailleLecture(i, largeurBitmap);
  const o = composeMatrix(orientationLecture(matrix, pw, ph), base);
  return o.map(pur) as unknown as Matrix;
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
    const [w, h] = tailleLecture(image, bitmap.width, matrix);
    const c = ports.canevas?.() ?? document.createElement("canvas");
    c.width = w;
    c.height = h;
    const ctx = c.getContext("2d")!;
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, w, h);
    const [a, b, cc, d, e, f] = affineLecture(image, bitmap.width, matrix);
    ctx.setTransform(a, b, cc, d, e, f);
    ctx.drawImage(bitmap, 0, 0);
    // La lecture est à l'endroit : la pose reçoit la matrice qui envoie la boîte redressée vers le monde (sans rotation
    // ni miroir pour un multiple de 90°), de même taille locale.
    const [lw, lh] = displaySize(image);
    const o = orientationLecture(matrix, lw, lh);
    const [dw, dh] = tailleOrientee(o, lw, lh);
    const inv = invertMatrix(o);
    return { image: c, page, matrix: inv === null ? matrix : composeMatrix(matrix, inv), largeurLue: w, hauteurLue: h, displayW: dw, displayH: dh };
  } finally {
    bitmap.close();
  }
}
