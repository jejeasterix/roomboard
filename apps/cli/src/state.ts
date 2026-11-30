/**
 * État `roomboard-cli/1` (cadrage cli, DA4) : enveloppe fixe, vues du cœur sans transformation. `version`, `canUndo`,
 * `canRedo` décrivent la session en mémoire (repartent de zéro à chaque ouverture) ; seuls `pages` et `assets` décrivent
 * le contenu, toute comparaison d'états porte sur eux. `points` : traits seulement, sous `--points`.
 */
import type { AssetInfo, CoreDocument, ElementView, PageView } from "../../web/src/core/api";
import { CliError, SCHEMA } from "./contract";

/** Page visée d'un onglet : `page`, ou la première sans `page` ; command si elle n'existe pas. */
export function pageOf(tab: { readonly doc: CoreDocument }, page: string | undefined): string {
  const pages = tab.doc.pageIds();
  const id = page ?? pages[0];
  if (id === undefined || !pages.includes(id)) throw new CliError("command", `page inconnue : ${page ?? "(aucune)"}`);
  return id;
}

export type ElementState = ElementView & { readonly points?: readonly number[] };
export interface PageState {
  readonly index: number;
  readonly page: PageView;
  readonly elements: readonly ElementState[];
}
/** OH15 (#24) : liste de noms du tableau ; les noms (données d'élèves) seulement sous `--names`. */
export interface NameListState {
  readonly id: string;
  readonly title: string;
  readonly count: number;
  readonly names?: readonly string[];
}
export interface CliState {
  readonly schema: typeof SCHEMA;
  readonly file: string | null;
  readonly version: number;
  readonly canUndo: boolean;
  readonly canRedo: boolean;
  readonly pages: readonly PageState[];
  readonly assets: readonly AssetInfo[];
  readonly nameLists: readonly NameListState[];
}

export function stateOf(doc: CoreDocument, file: string | null, opts: { readonly page?: string | undefined; readonly points?: boolean; readonly names?: boolean } = {}): CliState {
  const ids = doc.pageIds();
  if (opts.page !== undefined && !ids.includes(opts.page)) throw new CliError("command", `page inconnue : ${opts.page}`);
  const pages = ids.flatMap((id, index): PageState[] => {
    if (opts.page !== undefined && id !== opts.page) return [];
    const page = doc.page(id);
    if (page === null) return [];
    const elements = doc.elementIds(id).flatMap((e): ElementState[] => {
      const view = doc.element(e);
      if (view === null) return [];
      return opts.points === true && view.kind === "stroke" ? [{ ...view, points: Array.from(doc.points(e) ?? []) }] : [view];
    });
    return [{ index, page, elements }];
  });
  const nameLists = doc.nameLists().map((l): NameListState => ({ id: l.id, title: l.title, count: l.names.length, ...(opts.names === true ? { names: [...l.names] } : {}) }));
  return { schema: SCHEMA, file, version: doc.version(), canUndo: doc.canUndo(), canRedo: doc.canRedo(), pages, assets: doc.citedAssets(), nameLists };
}
