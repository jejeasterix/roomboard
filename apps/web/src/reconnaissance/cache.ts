// OI77 (D16) : cache de l'image d'origine. Une fois le texte lu, un rectangle plein de la couleur du fond de la page est
// posé exactement sur la source (fond de page ou image), sous le texte : l'image n'est plus vue en double, à l'écran
// comme dans le PDF exporté (les éléments sont dessinés par-dessus la page gardée). Pur : aucune dépendance au navigateur.
//
// Type retenu : une forme `rect` pleine (`AddShape`), pas un élément `fill` : le pot ne sait remplir qu'une zone fermée
// par clic, jamais un rectangle donné ; la forme porte la matrice de la source (image tournée), s'exporte comme toute
// forme et accepte l'opacité (le cœur la refuse sur rien d'autre que forme, image, trait, texte, `fill`).
//
// Règle de reconnaissance (réouverture du fichier) : un élément `shape` de forme `rect`, rempli (`fill` non nul), sans
// texte, dont la boîte monde (coins passés par la matrice) coïncide à 1 unité près avec celle du fond de page ou d'une
// image de la même page. Visible tant que son opacité n'est pas 0.
import type { Command, CoreDocument, Matrix } from "../core/api";
import { displaySize } from "../core/image-params";
import { applyMatrix } from "../core/shapes";

export interface PoseCache {
  readonly page: string;
  readonly matrix: Matrix;
  readonly displayW: number;
  readonly displayH: number;
  /** Image source ; absent ou null : le fond de la page. */
  readonly idImage?: string | null;
}
type Item = Command | ((created: readonly string[]) => Command);

/** Rectangle plein à l'origine, amené sur la source par sa matrice, puis rangé juste au-dessus de la source
 *  (`rang(idImage)` : rang où poser ; 0 pour le fond de page, sous tout le reste). */
export function commandesCache(p: PoseCache, couleur: string, rang: (idImage: string | null) => number, vu?: (id: string) => void): Item[] {
  let id = "";
  return [
    { type: "AddShape", page: p.page, shape: "rect", x0: 0, y0: 0, x1: p.displayW, y1: p.displayH, style: { color: couleur, width: 1 }, fill: couleur },
    (created) => {
      id = created[0] ?? "";
      vu?.(id);
      return { type: "Transform", ids: [id], matrix: p.matrix };
    },
    () => ({ type: "Restack", ids: [id], to: rang(p.idImage ?? null) }),
  ];
}

export interface CacheLu {
  readonly ids: readonly string[];
  /** Faux quand l'opacité vaut 0 (image d'origine montrée). */
  readonly visible: boolean;
}
type Boite = readonly [number, number, number, number];
const boite = (m: Matrix, w: number, h: number): Boite => {
  const pts = [applyMatrix(m, 0, 0), applyMatrix(m, w, 0), applyMatrix(m, 0, h), applyMatrix(m, w, h)];
  return [Math.min(...pts.map((q) => q[0])), Math.min(...pts.map((q) => q[1])), Math.max(...pts.map((q) => q[0])), Math.max(...pts.map((q) => q[1]))];
};
const memeBoite = (a: Boite, b: Boite): boolean => a.every((v, i) => Math.abs(v - b[i]!) <= 1);

/** Caches de lecture de la page ; null s'il n'y en a aucun. */
export function cachesDeLecture(doc: Pick<CoreDocument, "page" | "element" | "elementIds">, page: string): CacheLu | null {
  const sources: Boite[] = [];
  const r = doc.page(page)?.backdrop?.rect ?? null;
  if (r !== null) sources.push([r.x0, r.y0, r.x1, r.y1]);
  const formes: { id: string; boite: Boite; visible: boolean }[] = [];
  for (const id of doc.elementIds(page)) {
    const e = doc.element(id);
    if (e?.kind === "image") {
      const [w, h] = displaySize(e.image);
      sources.push(boite(e.transform, w, h));
    } else if (e?.kind === "shape" && e.shape.shape === "rect" && e.shape.fill !== null && e.shape.label === undefined) {
      formes.push({ id, boite: boite(e.transform, e.shape.w, e.shape.h), visible: (e.look?.opacity ?? 100) !== 0 });
    }
  }
  const caches = formes.filter((f) => sources.some((s) => memeBoite(f.boite, s)));
  if (caches.length === 0) return null;
  return { ids: caches.map((c) => c.id), visible: caches.every((c) => c.visible) };
}

/** Cacher (opacité 100) ou montrer (0) l'image d'origine : une seule étape. */
export function basculeCaches(c: CacheLu): Command {
  return { type: "SetStyle", ids: c.ids, patch: { opacity: c.visible ? 0 : 100 } };
}
