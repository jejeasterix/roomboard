/**
 * OI86 : un document pdf.js par asset, partagé dans un onglet par les tuiles de l'écran et les miniatures de page. Chaque
 * appel rend un bail (`PdfFile`) ; le document est détruit quand le dernier bail l'est. Chaque bail retient les pages
 * qu'il a rendues : une page est libérée dans pdf.js (`releasePage`, ou les pages d'un bail rendu) quand aucun autre bail
 * vivant ne la retient et qu'aucun rendu d'elle n'est en cours (PF32 : l'onglet désactivé libère ce que l'écran a vu).
 * Ouverture en échec : oubliée, rouverte au prochain appel.
 */
import type { PdfFile } from "./pdf-port";

export type PdfOpener = (asset: string) => Promise<PdfFile> | null;

interface Shared {
  readonly file: Promise<PdfFile>;
  /** Baux ouverts ou en attente ; chacun : les pages qu'il retient. */
  readonly leases: Set<Set<number>>;
  /** Rendus en cours par page, tous baux confondus. */
  readonly rendering: Map<number, number>;
}

export function sharePdfFiles(open: PdfOpener): PdfOpener {
  const docs = new Map<string, Shared>();
  return (asset) => {
    let entry = docs.get(asset);
    if (entry === undefined) {
      const file = open(asset);
      if (file === null) return null;
      const created: Shared = { file, leases: new Set(), rendering: new Map() };
      file.catch(() => {
        if (docs.get(asset) === created) docs.delete(asset);
      });
      docs.set(asset, (entry = created));
    }
    const e = entry;
    const held = new Set<number>();
    e.leases.add(held);
    /** Page `i` libérée si aucun bail ne la retient et qu'aucun rendu d'elle ne tourne. */
    const free = (f: PdfFile, i: number): void => {
      if (e.rendering.has(i)) return;
      for (const other of e.leases) if (other.has(i)) return;
      f.releasePage?.(i);
    };
    return e.file.then(
      (f): PdfFile => {
        let gone = false;
        return {
          pageCount: f.pageCount,
          pageSize: (i) => f.pageSize(i),
          async renderTile(i, scale, tile, signal, filter, pause) {
            if (!gone) held.add(i);
            e.rendering.set(i, (e.rendering.get(i) ?? 0) + 1);
            try {
              return await f.renderTile(i, scale, tile, signal, filter, pause);
            } finally {
              const n = (e.rendering.get(i) ?? 1) - 1;
              if (n > 0) e.rendering.set(i, n);
              else e.rendering.delete(i);
            }
          },
          releasePage(i) {
            if (gone || !held.delete(i)) return;
            free(f, i);
          },
          destroy() {
            if (gone) return;
            gone = true;
            e.leases.delete(held);
            if (e.leases.size > 0) {
              for (const i of held) free(f, i);
              return;
            }
            if (docs.get(asset) === e) docs.delete(asset);
            f.destroy();
          },
        };
      },
      (err: unknown) => {
        e.leases.delete(held);
        throw err;
      },
    );
  };
}
