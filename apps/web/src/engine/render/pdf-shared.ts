/**
 * OI86 : un document pdf.js par asset, partagé dans un onglet par les tuiles de l'écran et les miniatures de page. Chaque
 * appel rend un bail (`PdfFile`) ; le document est détruit quand le dernier bail l'est. `releasePage` ne passe que si le
 * bail est seul : l'écran peut rendre la même page. Ouverture en échec : oubliée, rouverte au prochain appel.
 */
import type { PdfFile } from "./pdf-port";

export type PdfOpener = (asset: string) => Promise<PdfFile> | null;

interface Shared {
  readonly file: Promise<PdfFile>;
  leases: number;
}

export function sharePdfFiles(open: PdfOpener): PdfOpener {
  const docs = new Map<string, Shared>();
  return (asset) => {
    let shared = docs.get(asset);
    if (shared === undefined) {
      const file = open(asset);
      if (file === null) return null;
      const entry: Shared = { file, leases: 0 };
      file.catch(() => {
        if (docs.get(asset) === entry) docs.delete(asset);
      });
      docs.set(asset, (shared = entry));
    }
    const entry = shared;
    entry.leases += 1;
    return entry.file.then(
      (f): PdfFile => {
        let gone = false;
        return {
          pageCount: f.pageCount,
          pageSize: (i) => f.pageSize(i),
          renderTile: (i, scale, tile, signal, filter) => f.renderTile(i, scale, tile, signal, filter),
          releasePage(i) {
            if (!gone && entry.leases === 1) f.releasePage?.(i);
          },
          destroy() {
            if (gone) return;
            gone = true;
            entry.leases -= 1;
            if (entry.leases > 0) return;
            if (docs.get(asset) === entry) docs.delete(asset);
            f.destroy();
          },
        };
      },
      (e: unknown) => {
        entry.leases -= 1;
        throw e;
      },
    );
  };
}
