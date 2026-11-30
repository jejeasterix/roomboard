// OH13 (C8 S6) : vue de page du rideau et du projecteur relue seulement si le document, la page ou la version change,
// page et version prises dans l'état déjà émis (patron de `zone-marks.ts`, `board-session.ts` : `tags(s.page, s.version)`).
// La boîte relit ses vignettes et la couche ses parties à chaque état émis, dans le temps d'une écriture mesurée.
import type { CoreDocument, PageView } from "../core/api";

/** Page montrée et version du document, telles que l'état du moteur les a émises. */
export interface Shown {
  readonly page: string;
  readonly version: number;
}

/** Lecteur mémoïsé de la dernière vue lue. */
export function pageViewCache(): (doc: Pick<CoreDocument, "page">, shown: Shown) => PageView | null {
  let last: { readonly doc: Pick<CoreDocument, "page">; readonly page: string; readonly version: number; readonly view: PageView | null } | null = null;
  return (doc, { page, version }) => {
    if (last === null || last.doc !== doc || last.page !== page || last.version !== version) {
      last = { doc, page, version, view: doc.page(page) };
    }
    return last.view;
  };
}
