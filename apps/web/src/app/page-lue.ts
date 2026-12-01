// OI77 (D8) : sources de lecture d'une page entière : son fond (page de PDF rendue à l'échelle 2, plafonnée à 4000 px de
// côté, ou fond image) puis chacune de ses images. Pur : rendu, décodage et chargement des images sont injectés.
import type { BackdropView } from "../core/api";
import { PDF_PAGE_KIND } from "../core/api";
import { fermerSources, type Reconnaissance, type SourceLue } from "./reconnaitre-texte";

const ECHELLE_PDF = 2;
const COTE_MAX = 4000;

export interface DepsPageLue {
  readonly page: string;
  readonly backdrop: BackdropView | null;
  /** Éléments image de la page, dans l'ordre. */
  readonly imageIds: readonly string[];
  /** OI69 : élément web (carte d'une page, image d'un bloc) ; jamais lu, son texte ne serait pas celui du tableau. */
  readonly estWeb: (id: string) => boolean;
  /** Page de PDF rendue : `scale` en pixels par point, `w` × `h` en pixels ; null si illisible. */
  readonly rendrePdf: (asset: string, index: number, scale: number, w: number, h: number) => Promise<SourceLue["image"] | null>;
  /** Fond image décodé ; null si l'asset manque. */
  readonly decoderFond: (asset: string) => Promise<SourceLue["image"] | null>;
  readonly chargerImage: (id: string) => Promise<SourceLue | null>;
}

/** Échelle 2 (pixels par point), réduite pour que le plus grand côté reste sous 4000 px. */
export function echelleRendu(w: number, h: number): { scale: number; w: number; h: number } {
  const k = Math.min(1, COTE_MAX / (ECHELLE_PDF * Math.max(w, h)));
  const scale = ECHELLE_PDF * k;
  return { scale, w: Math.min(COTE_MAX, Math.max(1, Math.round(w * scale))), h: Math.min(COTE_MAX, Math.max(1, Math.round(h * scale))) };
}

const taille = (i: SourceLue["image"]): [number, number] => {
  const o = i as { width?: number; height?: number };
  return [o.width ?? 0, o.height ?? 0];
};

async function sourceFond(d: DepsPageLue): Promise<SourceLue | null> {
  const b = d.backdrop;
  const r = b?.rect ?? null;
  if (b === null || r === null) return null;
  const dispW = r.x1 - r.x0;
  const dispH = r.y1 - r.y0;
  if (!(dispW > 0) || !(dispH > 0)) return null;
  let image: SourceLue["image"] | null;
  let lw: number;
  let lh: number;
  if (b.kind === PDF_PAGE_KIND) {
    if (b.page === null || b.w === null || b.h === null || !(b.w > 0) || !(b.h > 0)) return null;
    const e = echelleRendu(b.w, b.h);
    image = await d.rendrePdf(b.asset, b.page, e.scale, e.w, e.h);
    lw = e.w;
    lh = e.h;
  } else if (b.kind === "image") {
    image = await d.decoderFond(b.asset);
    if (image !== null) [lw, lh] = taille(image);
    else return null;
    if (!(lw > 0) || !(lh > 0)) return null;
  } else return null;
  if (image === null) return null;
  return { image, page: d.page, matrix: [1, 0, 0, 1, r.x0, r.y0], largeurLue: lw, hauteurLue: lh, displayW: dispW, displayH: dispH };
}

/** Fond puis images de la page ; tableau vide : rien à lire. */
export async function sourcesDePage(d: DepsPageLue): Promise<SourceLue[]> {
  const out: SourceLue[] = [];
  try {
    const fond = await sourceFond(d);
    if (fond !== null) out.push(fond);
    for (const id of d.imageIds) {
      if (d.estWeb(id)) continue;
      const s = await d.chargerImage(id);
      if (s !== null) out.push(s);
    }
  } catch (e) {
    fermerSources(out);
    throw e;
  }
  return out;
}

/** « Reconnaître le texte » du bouton et du raccourci : l'image sélectionnée seule, sinon la page montrée (D8, D11). */
export function lancerLecture<T>(
  reco: Pick<Reconnaissance, "reconnaitreImage" | "reconnaitreSources">,
  imageSelectionnee: string | null,
  onglet: () => T,
  page: (onglet: T) => DepsPageLue,
): Promise<void> {
  if (imageSelectionnee !== null) return reco.reconnaitreImage(imageSelectionnee);
  const depart = onglet(); // pris au lancement : la page lue reste celle de l'onglet de départ
  return reco.reconnaitreSources(() => sourcesDePage(page(depart)));
}
