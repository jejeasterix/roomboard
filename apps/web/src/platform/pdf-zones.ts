/**
 * OH68 (D16, D18, D19, D15b, D15c) : zones de repli de l'extraction. Ce que la page éditable ne sait pas poser (motif pavé ou
 * maillage, masque doux, dégradé à trou, pile de détourages non convexes, verdict `rings` d'un vecteur, plus de 64 peintures
 * sous un même détourage) devient une **demande** de rendu : page, peintures gardées, boîte, échelle. Rien n'est rastérisé
 * ici (D6 d'OG99 : le Worker d'extraction ne rend pas) ; le moteur de page rend la zone (T18), sinon la zone prend sa forme
 * de remplacement (D19 : conversion d'aujourd'hui, en couleur unie).
 * Patron `findSteppedGradients` : rend ce qu'il reconnaît et les chemins (et images) qu'il consomme. Les peintures
 * **consécutives** de même pile de détourage se regroupent en une zone : une mosaïque de 484 images = une image.
 * Les chemins déjà consommés par les bandes (T11, `skip`) ne comptent jamais, ni candidats ni dans le seuil de D16 (2).
 */
import type { BoardObject } from "./board-list";
import { colorAt } from "../core/gradient";
import { cutObjects, hasHole, imageCorners, sameGeometry, subpathObjects, subVertices } from "./pdf-board-shapes";
import { clipVerdict, smoothClip, type ClipVerdict } from "./pdf-clip";
import type { PdfClip, PdfImage, PdfPageObjects, PdfPaintCodes, PdfPath, PdfSubpath } from "./pdf-objects";

/** D16 (2) : plus de 64 peintures sous un même détourage (le plus intérieur) font une zone. */
export const ZONE_GROUP_MIN = 65;
/** D18 : deux pixels par unité du tableau, 2 048 px de côté au plus. */
export const ZONE_SCALE = 2, ZONE_MAX_PX = 2048;

export interface PdfZone {
  /** Numéro de la page, à partir de 1 (celui de `zones/p<n>-z<k>.png`). */
  readonly page: number;
  readonly path: string;
  /** Indices dans `fnArray` des peintures que le rendu de la zone garde (les autres sautées). */
  readonly keep: readonly number[];
  readonly total: number;
  readonly edges: readonly [number, number];
  /** Boîte de la zone en unités de page (x, y, w, h). */
  readonly box: readonly [number, number, number, number];
  /** Pixels par unité de page. */
  readonly scale: number;
  readonly codes: PdfPaintCodes;
  /** D19 : objets posés si la zone n'est pas rendue (CLI, refus) : contours en couleur unie, unités du tableau. */
  readonly fallback: readonly BoardObject[];
}
export interface PdfZones {
  readonly zones: readonly PdfZone[];
  readonly paths: ReadonlySet<number>;
  readonly images: ReadonlySet<number>;
  /** D15d : tronçons (indices dans `items`) d'un détourage par texte, recolorés de la peinture qu'il détoure. */
  readonly texts: ReadonlyMap<number, string>;
}
export const NO_ZONES: PdfZones = { zones: [], paths: new Set(), images: new Set(), texts: new Map() };

export const ZONE_FALLBACK_LABEL = ["motif affiché en couleur unie", "motifs affichés en couleur unie"] as const;
export const zoneFallbackMessage = (page: number, n: number): string => `page ${page} : ${n} ${ZONE_FALLBACK_LABEL[n > 1 ? 1 : 0]}`;

/** Image du flux d'une zone (D18) : pixels de la zone ramenés aux unités du tableau, coin à `box` × `s`. */
export function zoneImage(z: PdfZone, s: number): BoardObject {
  const [x, y, w, h] = z.box;
  return { kind: "image", m: [s / z.scale, 0, 0, s / z.scale, x * s, y * s], x: 0, y: 0, w: Math.ceil(w * z.scale), h: Math.ceil(h * z.scale), path: z.path };
}

type Paint = { readonly kind: "path"; readonly i: number; readonly q: PdfPath } | { readonly kind: "image"; readonly i: number; readonly im: PdfImage };
type Box4 = [number, number, number, number]; // x0, y0, x1, y1

const boxOfPoints = (pts: readonly number[]): Box4 => {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (let k = 0; k + 1 < pts.length; k += 2) {
    x0 = Math.min(x0, pts[k]!);
    x1 = Math.max(x1, pts[k]!);
    y0 = Math.min(y0, pts[k + 1]!);
    y1 = Math.max(y1, pts[k + 1]!);
  }
  return [x0, y0, x1, y1];
};
const meet = (a: Box4, b: Box4): Box4 => [Math.max(a[0], b[0]), Math.max(a[1], b[1]), Math.min(a[2], b[2]), Math.min(a[3], b[3])];
const join = (a: Box4, b: Box4): Box4 => [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[2], b[2]), Math.max(a[3], b[3])];
const hex = (v: number): string => Math.round(v).toString(16).padStart(2, "0");

/** Couleur moyenne d'une image (au plus 4 096 pixels lus, pas régulier). */
function meanColor(im: PdfImage): string {
  const n = im.pxw * im.pxh;
  if (n === 0) return "#808080";
  const step = Math.max(1, Math.floor(n / 4096));
  const c = im.channels;
  const sum = [0, 0, 0];
  let count = 0;
  for (let k = 0; k < n; k += step, count++) for (let j = 0; j < 3; j++) sum[j]! += im.data[c * k + (c === 1 ? 0 : j)] ?? 0;
  return `#${hex(sum[0]! / count)}${hex(sum[1]! / count)}${hex(sum[2]! / count)}`;
}

/** Forme de remplacement d'une peinture (D19) : chemin → conversion d'aujourd'hui sans dégradé (coupé au détourage convexe,
 *  comme T15) ; image → ses coins en couleur moyenne. */
function fallbackOf(pt: Paint, s: number, v: ClipVerdict, stroke: string | null, width: number, imageFallback?: (i: number) => BoardObject[]): BoardObject[] {
  if (pt.kind === "path") {
    const q = pt.q;
    if (v.kind === "convex") return cutObjects(q, v.ring, q.fill, stroke, width, s, null);
    return q.subpaths.flatMap((sub) => subpathObjects(sub, q.fill, stroke, width, s, null));
  }
  if (imageFallback !== undefined) return imageFallback(pt.i);
  const pts = imageCorners(pt.im).map((v) => v * s);
  const color = meanColor(pt.im);
  return [{ kind: "polygon", m: [1, 0, 0, 1, 0, 0], color, width: s * 0.5, fill: color, points: pts }];
}

/** OI74 (reste d'OH68) : verdicts de détourage d'une page, chacun calculé une fois ; `findZones` puis `pdfPageToBoard`
 *  lisent les mêmes. Un détourage qui contient toute la page ne coupe rien (T15) : écarté des piles. Chemin dont le
 *  dernier détourage est sa propre forme (`sh` déjà au détourage) : `none`. Clé : les sous-chemins d'un chemin (recoupés
 *  par un tableau : recalculé), l'image. */
export interface PageClips {
  /** Indices de `ks` qui coupent : détourage connu, pas pleine page. */
  live(ks: readonly number[] | undefined): number[];
  path(q: PdfPath): ClipVerdict;
  image(im: PdfImage): ClipVerdict;
}

export function pageClips(p: PdfPageObjects): PageClips {
  const pageRing = [0, 0, p.w, 0, p.w, p.h, 0, p.h];
  const pageWide = p.clipPaths.map((c) => clipVerdict([c], pageRing).kind === "none");
  const live = (ks: readonly number[] | undefined): number[] => (ks ?? []).filter((k) => p.clipPaths[k] !== undefined && !pageWide[k]);
  const stack = (ks: readonly number[] | undefined): PdfClip[] => live(ks).map((k) => p.clipPaths[k]!);
  const paths = new WeakMap<readonly PdfSubpath[], { readonly clip: PdfPath["clip"]; readonly v: ClipVerdict }>();
  const images = new WeakMap<PdfImage, ClipVerdict>();
  return {
    live,
    path(q) {
      const hit = paths.get(q.subpaths);
      if (hit !== undefined && hit.clip === q.clip) return hit.v;
      const top = q.clip?.at(-1);
      const own = top !== undefined && p.clipPaths[top]?.subpaths === q.subpaths;
      const ks = own ? [] : stack(q.clip);
      const v: ClipVerdict = ks.length === 0 ? { kind: "none" } : clipVerdict(ks, q.subpaths.flatMap(subVertices));
      paths.set(q.subpaths, { clip: q.clip, v });
      return v;
    },
    image(im) {
      let v = images.get(im);
      if (v === undefined) {
        const ks = stack(im.clip);
        v = ks.length === 0 ? { kind: "none" } : clipVerdict(ks.map(smoothClip), imageCorners(im));
        images.set(im, v);
      }
      return v;
    },
  };
}

/** Zones de la page `index` (base 0), échelle de la page `s` ; `skip` : chemins déjà consommés (bandes de T11) ;
 *  `imageFallback` : conversion d'aujourd'hui d'une image (indice dans `p.images`) pour le repli (D19), donnée par
 *  `pdfPageToBoard` ; absente, une image se replie en ses coins de couleur moyenne. `clips` : verdicts de la page, partagés
 *  avec `pdfPageToBoard` (OI74). */
export function findZones(
  p: PdfPageObjects,
  index: number,
  s: number,
  skip: ReadonlySet<number> = new Set(),
  imageFallback?: (i: number) => BoardObject[],
  clips: PageClips = pageClips(p),
): PdfZones {
  const live = clips.live;
  const paints: Paint[] = [
    ...p.paths.map((q, i): Paint => ({ kind: "path", i, q })),
    ...p.images.map((im, i): Paint => ({ kind: "image", i, im })),
  ].sort((a, b) => (a.kind === "path" ? a.q.order : a.im.order) - (b.kind === "path" ? b.q.order : b.im.order));
  const clipOf = (pt: Paint): readonly number[] | undefined => (pt.kind === "path" ? pt.q.clip : pt.im.clip);
  const skipped = (pt: Paint): boolean => pt.kind === "path" && (skip.has(pt.i) || pt.q.subpaths.length === 0);
  // D15d : peinture sous un détourage par texte : consommée, ses tronçons prennent sa couleur (dégradé : colorAt(0,5) ;
  // image : moyenne de ses pixels ; sinon son remplissage, à défaut noir). Le texte reste du texte, jamais rastérisé.
  const texts = new Map<number, string>();
  const byText = new Set<Paint>();
  for (const pt of paints) {
    if (pt.kind === "path" && skip.has(pt.i)) continue;
    const tc = (clipOf(pt) ?? []).map((k) => p.clipPaths[k]).filter((c) => c?.text !== undefined).at(-1);
    if (tc === undefined) continue;
    byText.add(pt);
    const color = pt.kind === "image" ? meanColor(pt.im) : pt.q.gradient !== undefined ? colorAt(pt.q.gradient, 0.5) : (pt.q.fill ?? pt.q.stroke ?? "#000000");
    for (const i of tc.text!) texts.set(i, color);
  }

  // D16 (2) : peintures par détourage le plus intérieur, chemins consommés exclus.
  const under = new Map<number, number>();
  for (const pt of paints) {
    if (skipped(pt) || byText.has(pt)) continue;
    const top = live(clipOf(pt)).at(-1);
    if (top !== undefined) under.set(top, (under.get(top) ?? 0) + 1);
  }
  const verdict = (pt: Paint): ClipVerdict => (pt.kind === "image" ? clips.image(pt.im) : clips.path(pt.q));
  const candidate = (pt: Paint): boolean => {
    if (skipped(pt) || byText.has(pt)) return false;
    const ks = live(clipOf(pt));
    if (pt.kind === "path" && (pt.q.pattern === true || (pt.q.gradient !== undefined && hasHole(pt.q.subpaths)))) return true;
    if ((pt.kind === "path" ? pt.q.smask : pt.im.smask) === true) return true;
    const top = ks.at(-1);
    if (top !== undefined && (under.get(top) ?? 0) >= ZONE_GROUP_MIN) return true;
    const v = verdict(pt);
    return v.kind === "zone" || (pt.kind === "path" && v.kind === "rings");
  };

  // Regroupement : candidats consécutifs (ordre du PDF) de même pile de détourage.
  const groups: Paint[][] = [];
  let run: Paint[] = [];
  let key: string | null = null;
  for (const pt of paints) {
    if (!candidate(pt)) {
      if (run.length > 0) groups.push(run);
      run = [];
      key = null;
      continue;
    }
    const k = live(clipOf(pt)).join(",");
    if (run.length > 0 && k !== key) {
      groups.push(run);
      run = [];
    }
    key = k;
    run.push(pt);
  }
  if (run.length > 0) groups.push(run);
  if (groups.length === 0 && byText.size === 0) return NO_ZONES;

  // D12 comme `pdfPageToBoard` : remplissage puis contour du même tracé → un seul objet.
  const fallbacks = (g: readonly Paint[]): BoardObject[] => {
    const out: BoardObject[] = [];
    for (let k = 0; k < g.length; k++) {
      const pt = g[k]!, next = g[k + 1];
      let stroke = pt.kind === "path" ? pt.q.stroke : null, width = pt.kind === "path" ? pt.q.width : 0;
      if (pt.kind === "path" && next?.kind === "path" && pt.q.fill !== null && pt.q.stroke === null && next.q.fill === null && next.q.stroke !== null && sameGeometry(pt.q, next.q)) {
        stroke = next.q.stroke;
        width = next.q.width;
        k++;
      }
      out.push(...fallbackOf(pt, s, verdict(pt), stroke, width, imageFallback));
    }
    return out;
  };
  const zones: PdfZone[] = [];
  const paths = new Set<number>();
  const images = new Set<number>();
  for (const pt of byText) (pt.kind === "path" ? paths : images).add(pt.i);
  const pageBox: Box4 = [0, 0, p.w, p.h];
  for (const g of groups) {
    for (const pt of g) (pt.kind === "path" ? paths : images).add(pt.i);
    let box: Box4 | null = null;
    for (const pt of g) {
      let b = pt.kind === "path" ? boxOfPoints(pt.q.subpaths.flatMap(subVertices)) : boxOfPoints(imageCorners(pt.im));
      // Trait : la boîte s'étend de la demi-largeur, sinon une ligne seule (hauteur 0) serait perdue et un trait épais rogné.
      const half = pt.kind === "path" && pt.q.stroke !== null ? Math.max(pt.q.width, 0.5) / 2 : 0;
      if (half > 0) b = [b[0] - half, b[1] - half, b[2] + half, b[3] + half];
      box = box === null ? b : join(box, b);
    }
    for (const k of live(clipOf(g[0]!))) {
      const [x, y, w, h] = p.clipPaths[k]!.box;
      box = meet(box!, [x, y, x + w, y + h]);
    }
    box = meet(box!, pageBox);
    const w = box[2] - box[0], h = box[3] - box[1];
    if (!(w > 0 && h > 0)) continue; // rien de visible : peintures consommées, aucune zone
    const scale = Math.min(ZONE_SCALE * s, ZONE_MAX_PX / Math.max(w, h));
    zones.push({
      page: index + 1, path: `zones/p${index + 1}-z${zones.length + 1}.png`,
      keep: g.map((pt) => (pt.kind === "path" ? pt.q.op : pt.im.op)).sort((a, b) => a - b),
      total: p.total ?? 0, edges: p.edges ?? [-1, -1], box: [box[0], box[1], w, h], scale,
      codes: p.codes ?? { path: -1, paints: [], pathPaints: [] },
      fallback: fallbacks(g),
    });
  }
  return { zones, paths, images, texts };
}

/** Ordre d'une zone dans la page : celui de sa première peinture. */
export const zoneOrder = (p: PdfPageObjects, z: PdfZone): number => {
  const first = z.keep[0];
  const q = p.paths.find((x) => x.op === first);
  if (q !== undefined) return q.order;
  return p.images.find((x) => x.op === first)?.order ?? 0;
};
