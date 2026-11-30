/**
 * OI86 : un document pdf.js par asset, partagé dans un onglet par les tuiles de l'écran et les miniatures de page. Chaque
 * appel rend un bail (`PdfFile`) ; le document est détruit quand le dernier bail l'est. `releasePage` ne passe que si
 * aucun rendu de la page n'est en cours, quel que soit le bail. Ouverture en échec : oubliée, rouverte au prochain appel.
 */
import type { PdfFile } from "./pdf-port";

export type PdfOpener = (asset: string) => Promise<PdfFile> | null;

interface Shared {
  readonly file: Promise<PdfFile>;
  leases: number;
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
      const created: Shared = { file, leases: 0, rendering: new Map() };
      file.catch(() => {
        if (docs.get(asset) === created) docs.delete(asset);
      });
      docs.set(asset, (entry = created));
    }
    const e = entry;
    e.leases += 1;
    return e.file.then(
      (f): PdfFile => {
        let gone = false;
        return {
          pageCount: f.pageCount,
          pageSize: (i) => f.pageSize(i),
          async renderTile(i, scale, tile, signal, filter) {
            e.rendering.set(i, (e.rendering.get(i) ?? 0) + 1);
            try {
              return await f.renderTile(i, scale, tile, signal, filter);
            } finally {
              const n = (e.rendering.get(i) ?? 1) - 1;
              if (n > 0) e.rendering.set(i, n);
              else e.rendering.delete(i);
            }
          },
          releasePage(i) {
            if (!gone && !e.rendering.has(i)) f.releasePage?.(i);
          },
          destroy() {
            if (gone) return;
            gone = true;
            e.leases -= 1;
            if (e.leases > 0) return;
            if (docs.get(asset) === e) docs.delete(asset);
            f.destroy();
          },
        };
      },
      (err: unknown) => {
        e.leases -= 1;
        throw err;
      },
    );
  };
}
