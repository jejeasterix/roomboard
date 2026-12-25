// OK16 (M16, DA-2, DA-3) : lien tableau → diagramme. Index des diagrammes (asset → contenu, lu une fois) et commandes
// qui posent, changent ou remettent à jour un diagramme. Tout est sans attente : le moteur ajoute ces commandes au lot de
// l'écriture qui a changé le tableau, et Ctrl+Z défait les deux d'un geste. Le diagramme change d'image en place (`Fill`
// d'image, même id) : groupe, aspect, case et flèches accrochées restent (relecture OK16, constat 1).
import type { AssetRef, Change, Command, CoreDocument, ImageElement, Matrix, TableData } from "../core/api";
import type { AssetStore } from "../core/asset-store";
import { readPngText } from "../platform/png-text";
import { sha256Hex } from "../platform/sha256";
import { chartData } from "./chart-data";
import { CHART_ASSET_NAME, CHART_KEY, decodeChart, sameChart, type ChartSpec, type ChartType } from "./chart-file";
import { CHART_H, CHART_W, chartPng } from "./chart-paint";

export interface ChartLinks {
  /** Contenu d'un asset sans attente ; undefined : pas encore lu (lecture lancée si c'est un diagramme), null : autre image. */
  peek(assetId: string): ChartSpec | null | undefined;
  /** Remises à jour des diagrammes dont le tableau vient de changer ; vide le plus souvent. */
  follow(change: Change): Command[];
  /** Pose d'un diagramme à droite du tableau (haut aligné, écart 24), boîte du monde `at` = coin haut gauche. */
  create(tableId: string, page: string, type: ChartType, at: readonly [number, number], scale?: number): Command[];
  /** Même place, autre type ; vide si l'id n'est pas un diagramme lu ou s'il a déjà ce type. */
  retype(id: string, page: string, type: ChartType): Command[];
  /** Lit tous les diagrammes de la page (à l'ouverture, au changement de page et à chaque version). */
  preload(page: string): void;
  onChange(fn: () => void): () => void;
}

export interface ChartLinksDeps {
  readonly doc: Pick<CoreDocument, "element" | "elementIdsOfKind" | "asset">;
  readonly assets: Pick<AssetStore, "get" | "adopt">;
  /** PNG porteur ; par défaut `chartPng` (canvas). */
  readonly png?: (spec: ChartSpec, w: number, h: number) => Uint8Array;
}

export function createChartLinks(deps: ChartLinksDeps): ChartLinks {
  const known = new Map<string, ChartSpec | null>();
  /** Diagrammes lus (contenus non nuls) : zéro, `follow` ne lit rien du document. */
  let charted = 0;
  const remember = (id: string, spec: ChartSpec | null): void => {
    if (spec !== null && !known.get(id)) charted++;
    known.set(id, spec);
  };
  const pending = new Set<string>();
  const listeners = new Set<() => void>();
  const png = deps.png ?? chartPng;

  function load(assetId: string): void {
    if (known.has(assetId) || pending.has(assetId)) return;
    if (deps.doc.asset(assetId)?.name !== CHART_ASSET_NAME) {
      known.set(assetId, null);
      return;
    }
    const blob = deps.assets.get(assetId);
    if (blob === undefined) return; // octets pas encore là : nouvel essai au prochain coup d'œil
    pending.add(assetId);
    void blob.arrayBuffer().then(
      (buf) => {
        const text = readPngText(new Uint8Array(buf), CHART_KEY);
        return text === null ? null : decodeChart(text);
      },
      () => null,
    ).then((spec) => {
      pending.delete(assetId);
      remember(assetId, spec);
      for (const fn of [...listeners]) fn();
    });
  }

  function peek(assetId: string): ChartSpec | null | undefined {
    if (!known.has(assetId)) load(assetId);
    return known.get(assetId);
  }

  /** Asset du diagramme posé dans le magasin, connu de l'index sans lecture. */
  function asset(spec: ChartSpec, w: number, h: number): AssetRef {
    const bytes = png(spec, w, h);
    const id = sha256Hex(bytes);
    deps.assets.adopt(id, new Blob([bytes as BlobPart], { type: "image/png" }));
    remember(id, spec);
    return { id, name: CHART_ASSET_NAME, mime: "image/png", size: bytes.length };
  }

  /** Images de la page (par leur genre, sans lire les autres éléments) ; `spec` : contenu déjà lu, lecture lancée sinon. */
  function images(page: string): { id: string; el: ImageElement; spec: ChartSpec | null | undefined }[] {
    return deps.doc.elementIdsOfKind(page, "image").flatMap((id) => {
      const el = deps.doc.element(id);
      return el?.kind === "image" ? [{ id, el, spec: peek(el.image.asset) }] : [];
    });
  }
  const charts = (page: string): { id: string; el: ImageElement; spec: ChartSpec }[] =>
    images(page).flatMap((c) => (c.spec ? [{ ...c, spec: c.spec }] : []));

  /** Nouvelle image du diagramme, même élément (même boîte, même matrice). */
  function replace(page: string, c: { id: string; el: ImageElement }, spec: ChartSpec): Command[] {
    const { w, h } = c.el.image;
    return [{ type: "Fill", page, target: { kind: "image", id: c.id, asset: asset(spec, w, h) }, color: null }];
  }

  const tableOf = (id: string): TableData | null => {
    const el = deps.doc.element(id);
    return el?.kind === "table" ? el.table : null;
  };

  return {
    peek,
    follow(change) {
      if (change.full || charted === 0) return [];
      const touched = new Set(change.ids);
      const out: Command[] = [];
      for (const page of change.pages) {
        const tables = new Set(deps.doc.elementIdsOfKind(page, "table").filter((id) => touched.has(id)));
        if (tables.size === 0) continue;
        for (const c of charts(page)) {
          if (!tables.has(c.spec.table)) continue;
          const data = chartData(tableOf(c.spec.table)!);
          if (!sameChart(c.spec, data)) out.push(...replace(page, c, { ...c.spec, ...data }));
        }
      }
      return out;
    },
    create(tableId, page, type, at, scale = 1) {
      const t = tableOf(tableId);
      if (t === null) return [];
      const spec: ChartSpec = { v: 1, table: tableId, type, ...chartData(t) };
      const matrix: Matrix = [scale, 0, 0, scale, at[0], at[1]];
      return [{ type: "AddImage", page, asset: asset(spec, CHART_W, CHART_H), w: CHART_W, h: CHART_H, matrix }];
    },
    retype(id, page, type) {
      const c = charts(page).find((x) => x.id === id);
      if (c === undefined || c.spec.type === type) return [];
      const t = tableOf(c.spec.table);
      return replace(page, c, { ...c.spec, type, ...(t === null ? {} : chartData(t)) });
    },
    preload(page) {
      images(page);
    },
    onChange(fn) {
      listeners.add(fn);
      return () => { listeners.delete(fn); };
    },
  };
}
