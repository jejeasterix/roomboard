/**
 * État `roomboard-cli/1` (cadrage cli, DA4) : enveloppe fixe, vues du cœur sans transformation. `version`, `canUndo`,
 * `canRedo` décrivent la session en mémoire (repartent de zéro à chaque ouverture) ; seuls `pages` et `assets` décrivent
 * le contenu, toute comparaison d'états porte sur eux. `points` : traits seulement, sous `--points`.
 * OH46 M4 : une image posée par l'outil Formule porte `formula` (sa source, lue dans le bloc `roomboard-formule` du PNG).
 */
import type { AssetInfo, CoreDocument, ElementView, PageView } from "../../web/src/core/api";
import type { AssetStore } from "../../web/src/core/asset-store";
import { formulaSourceOf, isFormulaAsset } from "../../web/src/formula/formula-file";
import { readActivityAsset, rowsOf, titleOf } from "../../web/src/activities/activity-file";
import { blockTitle, readWebAsset } from "../../web/src/web/web-file";
import { CliError, SCHEMA } from "./contract";

/** Page visée d'un onglet : `page`, ou la première sans `page` ; command si elle n'existe pas. */
export function pageOf(tab: { readonly doc: CoreDocument }, page: string | undefined): string {
  const pages = tab.doc.pageIds();
  const id = page ?? pages[0];
  if (id === undefined || !pages.includes(id)) throw new CliError("command", `page inconnue : ${page ?? "(aucune)"}`);
  return id;
}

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

/** OI69 : page web ou bloc de code lu dans l'image de l'élément (iTXt) ; jamais le code ni la marque dans l'état. */
export type WebState =
  | { readonly type: "page"; readonly url: string; readonly title: string; readonly card: boolean }
  | { readonly type: "code"; readonly title: string; readonly size: number; readonly settings: number };

/** OI82 : activité lue dans l'image de l'élément (iTXt `roomboard-activite`) ; jamais le code ni les réglages dans l'état. */
export type ActivityState =
  | { readonly model: string; readonly version: number; readonly title: string; readonly rows: number; readonly known: true }
  | { readonly model: string; readonly version: number; readonly known: false };
export type ElementState = ElementView & { readonly points?: readonly number[]; readonly formula?: string; readonly web?: WebState; readonly activity?: ActivityState };

/** Parcours commun : les éléments image dont l'asset est lisible, avec le nom de l'asset et ses octets. */
async function* carriers(doc: CoreDocument, assets: AssetStore): AsyncGenerator<{ readonly id: string; readonly name: string; readonly bytes: Uint8Array }> {
  for (const page of doc.pageIds()) {
    for (const id of doc.elementIds(page)) {
      const view = doc.element(id);
      if (view === null || view.kind !== "image") continue;
      const name = doc.asset(view.image.asset)?.name;
      const blob = assets.get(view.image.asset);
      if (name === undefined || blob === undefined) continue;
      yield { id, name, bytes: new Uint8Array(await blob.arrayBuffer()) };
    }
  }
}

/** `web` des éléments image dont l'asset est `page-web.png` ou `bloc-de-code.png` à iTXt valide, par id d'élément. */
export async function webStates(doc: CoreDocument, assets: AssetStore): Promise<ReadonlyMap<string, WebState>> {
  const out = new Map<string, WebState>();
  for await (const { id, name, bytes } of carriers(doc, assets)) {
    const c = readWebAsset(bytes, name);
    if (c === null) continue;
    out.set(id, c.type === "page"
      ? { type: "page", url: c.url, title: c.title, card: c.card === true }
      : { type: "code", title: blockTitle(c), size: new TextEncoder().encode(c.html + c.css + c.js).length, settings: c.settings.length });
  }
  return out;
}

/** `activity` des éléments image dont l'asset est `activite.png` à iTXt lisible (connue ou inconnue) ; illisible : rien. */
export async function activityStates(doc: CoreDocument, assets: AssetStore): Promise<ReadonlyMap<string, ActivityState>> {
  const out = new Map<string, ActivityState>();
  for await (const { id, name, bytes } of carriers(doc, assets)) {
    const d = readActivityAsset(bytes, name);
    if (d === null) continue;
    out.set(id, d.etat === "connue"
      ? { model: d.activity.modele, version: d.activity.version, title: titleOf(d.activity), rows: rowsOf(d.activity).length, known: true }
      : { model: d.modele, version: d.version, known: false });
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

export function stateOf(doc: CoreDocument, file: string | null, opts: { readonly page?: string | undefined; readonly points?: boolean; readonly names?: boolean; readonly formulas?: ReadonlyMap<string, string>; readonly web?: ReadonlyMap<string, WebState>; readonly activity?: ReadonlyMap<string, ActivityState> } = {}): CliState {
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
        if (formula !== undefined) return [{ ...view, formula }];
      }
      const web = opts.web?.get(e);
      if (web !== undefined) return [{ ...view, web }];
      const activity = opts.activity?.get(e);
      if (activity !== undefined) return [{ ...view, activity }];
      return opts.points === true && view.kind === "stroke" ? [{ ...view, points: Array.from(doc.points(e) ?? []) }] : [view];
    });
    return [{ index, page, elements }];
  });
  const nameLists = doc.nameLists().map((l): NameListState => ({ id: l.id, title: l.title, count: l.names.length, ...(opts.names === true ? { names: [...l.names] } : {}) }));
  return { schema: SCHEMA, file, version: doc.version(), canUndo: doc.canUndo(), canRedo: doc.canRedo(), pages, assets: doc.citedAssets(), nameLists };
}
