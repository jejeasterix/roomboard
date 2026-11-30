/**
 * OH68 (D18, DA5, H19) : rendu des zones de repli par le moteur de page (pdf.js de la page, `renderTile`), jamais dans le
 * Worker d'extraction ni dans la CLI (D6 d'OG99, D19). Le filtre garde toutes les opérations d'état et les seules peintures
 * de la zone, fond transparent ; les pixels de la tuile sont relus par `getImageData` et encodés par `encodePng`, le même
 * PNG que l'extraction (`encodeBoardImages`). La liste d'opérations du moteur ne correspond pas à celle de l'extraction
 * (compte ou code de borne différent, H19) : le rendu est jeté, la zone garde sa forme de remplacement et l'avis.
 */
import type { PdfEngine, PdfOpsFilter, TileBitmap } from "../engine/render/pdf-port";
import type { PdfDom } from "../platform/pdf-render";
import type { PdfZone } from "../platform/pdf-zones";
import { encodePng } from "../platform/png-encode";

/** Filtre d'une zone. `ok()` se lit après la fin du rendu : pdf.js appelle le filtre pendant que la liste arrive par
 *  morceaux, seule la dernière liste vue a sa longueur finale (jamais contrôlée au premier appel). */
export function zoneFilter(z: PdfZone): { readonly filter: PdfOpsFilter; ok(): boolean } {
  const keep = new Set(z.keep), paints = new Set(z.codes.paints), pathPaints = new Set(z.codes.pathPaints);
  let last: { readonly fnArray: ArrayLike<number> } | null = null;
  return {
    filter(i, list) {
      last = list;
      const fn = list.fnArray[i]!;
      const a = list.argsArray[i] as readonly unknown[] | null | undefined;
      const paint = paints.has(fn) || (fn === z.codes.path && pathPaints.has(Number(a?.[0])));
      return !paint || keep.has(i);
    },
    ok: () => last !== null && last.fnArray.length === z.total && last.fnArray[0] === z.edges[0] && last.fnArray[z.total - 1] === z.edges[1],
  };
}

export interface PdfZoneRenderer {
  /** PNG de la zone, ou null (liste différente, erreur) : la zone garde alors sa forme de remplacement. */
  render(z: PdfZone): Promise<Blob | null>;
  close(): void;
}

/** Ouvre le PDF une fois par le moteur de page ; chaque zone est une tuile `box × scale` de sa page (base 1 → base 0). */
export function pdfZoneRenderer(engine: PdfEngine, dom: PdfDom): (pdf: Blob) => Promise<PdfZoneRenderer> {
  return async (pdf) => {
    const file = await engine.open(pdf);
    return {
      async render(z) {
        try {
          const f = zoneFilter(z);
          const [bx, by, bw, bh] = z.box;
          // Origine exacte (non arrondie) : `zoneImage` pose l'image à `box × s` sans arrondi ; un `floor` la décalerait
          // jusqu'à un pixel de zone.
          const tile = { x: bx * z.scale, y: by * z.scale, w: Math.ceil(bw * z.scale), h: Math.ceil(bh * z.scale) };
          const bitmap: TileBitmap = await file.renderTile(z.page - 1, z.scale, tile, new AbortController().signal, f.filter);
          try {
            if (!f.ok()) return null;
            const c = dom.tile(tile.w, tile.h);
            try {
              const ctx = c.canvas.getContext("2d");
              if (ctx === null) return null;
              ctx.drawImage(bitmap, 0, 0);
              const px = ctx.getImageData(0, 0, tile.w, tile.h).data;
              const png = await encodePng(tile.w, tile.h, 4, new Uint8Array(px.buffer, px.byteOffset, px.byteLength));
              return new Blob([png as BlobPart], { type: "image/png" });
            } finally {
              c.release();
            }
          } finally {
            bitmap.close?.();
          }
        } catch {
          return null;
        }
      },
      close: () => file.destroy(),
    };
  };
}
