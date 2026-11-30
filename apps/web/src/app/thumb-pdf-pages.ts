/**
 * OI86 : fonds `pdf-page` des miniatures de page, gardés par onglet. Clé : asset, page, échelle et taille ; une page
 * modifiée retrouve son fond sans nouveau rendu pdf.js. Un rendu en cours remplacé par une autre taille de la même page
 * est annulé. Les bitmaps appartiennent au cache (LRU, `MAX_THUMB_PAGES`) : l'appelant les peint sans les fermer.
 * Documents ouverts par `open` (bail partagé avec les tuiles de l'écran, `sharePdfFiles`), rendus à `dispose`.
 */
import type { PdfFile, TileBitmap } from "../engine/render/pdf-port";
import type { PdfOpener } from "../engine/render/pdf-shared";
import type { ThumbPdfPages } from "./thumbnail";

/** Fonds gardés par onglet : un panneau de miniatures montre une vingtaine de pages à la fois. */
export const MAX_THUMB_PAGES = 24;

export interface ThumbPdfCache extends ThumbPdfPages {
  /** Rendus en cours annulés, bitmaps fermés, baux rendus ; ensuite `page` rend null. Idempotent. */
  dispose(): void;
}

interface Run {
  readonly key: string;
  readonly ctrl: AbortController;
  readonly result: Promise<TileBitmap | null>;
}

export function createThumbPdfPages(open: PdfOpener): ThumbPdfCache {
  const files = new Map<string, Promise<PdfFile | null>>();
  /** Ordre d'insertion = ordre d'usage (LRU). */
  const bitmaps = new Map<string, TileBitmap>();
  /** Par page (asset et indice) : le rendu en cours, au plus un. */
  const runs = new Map<string, Run>();
  let disposed = false;

  const fileOf = (asset: string): Promise<PdfFile | null> | null => {
    const hit = files.get(asset);
    if (hit !== undefined) return hit;
    const opening = open(asset);
    if (opening === null) return null;
    const file = opening.catch(() => null);
    files.set(asset, file);
    return file;
  };
  const keep = (key: string, b: TileBitmap): void => {
    bitmaps.set(key, b);
    for (const [k, old] of bitmaps) {
      if (bitmaps.size <= MAX_THUMB_PAGES) break;
      old.close?.();
      bitmaps.delete(k);
    }
  };
  const render = async (slot: string, key: string, ctrl: AbortController, asset: string, index: number, scale: number, w: number, h: number): Promise<TileBitmap | null> => {
    try {
      const file = await fileOf(asset);
      if (file === null || ctrl.signal.aborted) return null;
      try {
        const b = await file.renderTile(index, scale, { x: 0, y: 0, w, h }, ctrl.signal);
        if (ctrl.signal.aborted) {
          b.close?.();
          return null;
        }
        keep(key, b);
        return b;
      } catch {
        return null;
      } finally {
        file.releasePage?.(index); // mémoire bornée : pdf.js garderait chaque page rendue jusqu'à la fermeture de l'onglet
      }
    } finally {
      if (runs.get(slot)?.ctrl === ctrl) runs.delete(slot);
    }
  };

  return {
    page(asset, index, scale, w, h) {
      if (disposed) return Promise.resolve(null);
      const slot = `${asset}\u0000${index}`;
      const key = `${slot}\u0000${scale}\u0000${w}x${h}`;
      const hit = bitmaps.get(key);
      if (hit !== undefined) {
        bitmaps.delete(key);
        bitmaps.set(key, hit);
        return Promise.resolve(hit);
      }
      const run = runs.get(slot);
      if (run !== undefined) {
        if (run.key === key) return run.result;
        run.ctrl.abort(); // remplacé : la page est demandée à une autre taille
        runs.delete(slot);
      }
      const ctrl = new AbortController();
      const result = render(slot, key, ctrl, asset, index, scale, w, h);
      runs.set(slot, { key, ctrl, result });
      return result;
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      for (const r of runs.values()) r.ctrl.abort();
      runs.clear();
      for (const b of bitmaps.values()) b.close?.();
      bitmaps.clear();
      for (const f of files.values()) void f.then((x) => x?.destroy());
      files.clear();
    },
  };
}
