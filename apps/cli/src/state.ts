/**
 * État `roomboard-cli/1` (cadrage cli, DA4) : enveloppe fixe, vues du cœur sans transformation. `version`, `canUndo`,
 * `canRedo` décrivent la session en mémoire (repartent de zéro à chaque ouverture) ; seuls `pages` et `assets` décrivent
 * le contenu, toute comparaison d'états porte sur eux. `points` : traits seulement, sous `--points`.
 */
import type { AssetInfo, CoreDocument, ElementView, PageView } from "../../web/src/core/api";
import type { AssetStore } from "../../web/src/core/asset-store";
import { blockTitle, readWebAsset } from "../../web/src/web/web-file";
import { CliError, SCHEMA } from "./contract";

/** Page visée d'un onglet : `page`, ou la première sans `page` ; command si elle n'existe pas. */
export function pageOf(tab: { readonly doc: CoreDocument }, page: string | undefined): string {
  const pages = tab.doc.pageIds();
  const id = page ?? pages[0];
  if (id === undefined || !pages.includes(id)) throw new CliError("command", `page inconnue : ${page ?? "(aucune)"}`);
  return id;
}

/** OI69 : page web ou bloc de code lu dans l'image de l'élément (iTXt) ; jamais le code ni la marque dans l'état. */
export type WebState =
  | { readonly type: "page"; readonly url: string; readonly title: string; readonly card: boolean }
  | { readonly type: "code"; readonly title: string; readonly size: number; readonly settings: number };
export type ElementState = ElementView & { readonly points?: readonly number[]; readonly web?: WebState };

/** `web` des éléments image dont l'asset est `page-web.png` ou `bloc-de-code.png` à iTXt valide, par id d'élément. */
export async function webStates(doc: CoreDocument, assets: AssetStore): Promise<ReadonlyMap<string, WebState>> {
  const out = new Map<string, WebState>();
  for (const page of doc.pageIds()) {
    for (const id of doc.elementIds(page)) {
      const view = doc.element(id);
      if (view === null || view.kind !== "image") continue;
      const name = doc.asset(view.image.asset)?.name;
      const blob = assets.get(view.image.asset);
      if (name === undefined || blob === undefined) continue;
      const c = readWebAsset(new Uint8Array(await blob.arrayBuffer()), name);
      if (c === null) continue;
      out.set(id, c.type === "page"
        ? { type: "page", url: c.url, title: c.title, card: c.card === true }
        : { type: "code", title: blockTitle(c), size: new TextEncoder().encode(c.html + c.css + c.js).length, settings: c.settings.length });
    }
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

export function stateOf(doc: CoreDocument, file: string | null, opts: { readonly page?: string | undefined; readonly points?: boolean; readonly names?: boolean; readonly web?: ReadonlyMap<string, WebState> } = {}): CliState {
  const ids = doc.pageIds();
  if (opts.page !== undefined && !ids.includes(opts.page)) throw new CliError("command", `page inconnue : ${opts.page}`);
  const pages = ids.flatMap((id, index): PageState[] => {
    if (opts.page !== undefined && id !== opts.page) return [];
    const page = doc.page(id);
    if (page === null) return [];
    const elements = doc.elementIds(id).flatMap((e): ElementState[] => {
      const view = doc.element(e);
      if (view === null) return [];
      const web = opts.web?.get(e);
      if (web !== undefined) return [{ ...view, web }];
      return opts.points === true && view.kind === "stroke" ? [{ ...view, points: Array.from(doc.points(e) ?? []) }] : [view];
    });
    return [{ index, page, elements }];
  });
  const nameLists = doc.nameLists().map((l): NameListState => ({ id: l.id, title: l.title, count: l.names.length, ...(opts.names === true ? { names: [...l.names] } : {}) }));
  return { schema: SCHEMA, file, version: doc.version(), canUndo: doc.canUndo(), canRedo: doc.canRedo(), pages, assets: doc.citedAssets(), nameLists };
}
