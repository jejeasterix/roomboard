/**
 * État `roomboard-cli/1` (cadrage cli, DA4) : enveloppe fixe, vues du cœur sans transformation. `version`, `canUndo`,
 * `canRedo` décrivent la session en mémoire (repartent de zéro à chaque ouverture) ; seuls `pages` et `assets` décrivent
 * le contenu, toute comparaison d'états porte sur eux. `points` : traits seulement, sous `--points`.
 * OH46 M4 : une image posée par l'outil Formule porte `formula` (sa source, lue dans le bloc `roomboard-formule` du PNG).
 */
import type { AssetInfo, CoreDocument, ElementView, PageView } from "../../web/src/core/api";
import type { AssetStore } from "../../web/src/core/asset-store";
import { formulaSourceOf, isFormulaAsset } from "../../web/src/formula/formula-file";
import { CliError, SCHEMA } from "./contract";

/** Page visée d'un onglet : `page`, ou la première sans `page` ; command si elle n'existe pas. */
export function pageOf(tab: { readonly doc: CoreDocument }, page: string | undefined): string {
  const pages = tab.doc.pageIds();
  const id = page ?? pages[0];
  if (id === undefined || !pages.includes(id)) throw new CliError("command", `page inconnue : ${page ?? "(aucune)"}`);
  return id;
}

export type ElementState = ElementView & { readonly points?: readonly number[]; readonly formula?: string };

/** Sources des formules du document (asset → source) : images `formule.png` dont le PNG porte le bloc. */
export async function formulaSources(doc: CoreDocument, assets: Pick<AssetStore, "get">): Promise<Map<string, string>> {
  const out = new Map<string, string>();
  for (const a of doc.citedAssets()) {
    if (!isFormulaAsset(a)) continue;
    const blob = assets.get(a.id);
    const src = blob === undefined ? null : formulaSourceOf(new Uint8Array(await blob.arrayBuffer()));
    if (src !== null) out.set(a.id, src);
  }
  return out;
}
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

export function stateOf(doc: CoreDocument, file: string | null, opts: { readonly page?: string | undefined; readonly points?: boolean; readonly names?: boolean; readonly formulas?: ReadonlyMap<string, string> } = {}): CliState {
  const ids = doc.pageIds();
  if (opts.page !== undefined && !ids.includes(opts.page)) throw new CliError("command", `page inconnue : ${opts.page}`);
  const pages = ids.flatMap((id, index): PageState[] => {
    if (opts.page !== undefined && id !== opts.page) return [];
    const page = doc.page(id);
    if (page === null) return [];
    const elements = doc.elementIds(id).flatMap((e): ElementState[] => {
      const view = doc.element(e);
      if (view === null) return [];
      if (view.kind === "image") {
        const formula = opts.formulas?.get(view.image.asset);
        return [formula === undefined ? view : { ...view, formula }];
      }
      return opts.points === true && view.kind === "stroke" ? [{ ...view, points: Array.from(doc.points(e) ?? []) }] : [view];
    });
    return [{ index, page, elements }];
  });
  const nameLists = doc.nameLists().map((l): NameListState => ({ id: l.id, title: l.title, count: l.names.length, ...(opts.names === true ? { names: [...l.names] } : {}) }));
  return { schema: SCHEMA, file, version: doc.version(), canUndo: doc.canUndo(), canRedo: doc.canRedo(), pages, assets: doc.citedAssets(), nameLists };
}
