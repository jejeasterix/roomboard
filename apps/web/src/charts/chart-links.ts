// OK16 (M16, DA-2, DA-3) : lien tableau → diagramme. Index des diagrammes (asset → contenu, lu une fois) et commandes
// qui posent, changent ou remettent à jour un diagramme. Tout est sans attente : le moteur ajoute ces commandes au lot de
// l'écriture qui a changé le tableau, et Ctrl+Z défait les deux d'un geste. Patron du remplacement : `replaceCarrier`
// (`web/web-place.ts`), ici synchrone.
import type { AssetRef, Change, Command, CoreDocument, ImageElement, Matrix, TableData } from "../core/api";
import type { AssetStore } from "../core/asset-store";
import { readPngText } from "../platform/png-text";
import { sha256Hex } from "../platform/sha256";
import { chartData } from "./chart-data";
import { CHART_ASSET_NAME, CHART_KEY, decodeChart, sameChart, type ChartSpec, type ChartType } from "./chart-file";
import { CHART_H, CHART_W, chartPng } from "./chart-paint";

export type ChartCommand = Command | ((created: readonly string[]) => Command);

export interface ChartLinks {
  /** Contenu d'un asset sans attente ; undefined : pas encore lu (lecture lancée si c'est un diagramme), null : autre image. */
  peek(assetId: string): ChartSpec | null | undefined;
  /** Remises à jour des diagrammes dont le tableau vient de changer ; vide le plus souvent. */
  follow(change: Change): ChartCommand[];
  /** Pose d'un diagramme à droite du tableau (haut aligné, écart 24), boîte du monde `at` = coin haut gauche. */
  create(tableId: string, page: string, type: ChartType, at: readonly [number, number]): ChartCommand[];
  /** Même place, autre type ; vide si l'id n'est pas un diagramme lu ou s'il a déjà ce type. */
  retype(id: string, page: string, type: ChartType): ChartCommand[];
  /** Lit tous les diagrammes de la page (à l'ouverture et au changement de page). */
  preload(page: string): void;
  onChange(fn: () => void): () => void;
}

export interface ChartLinksDeps {
  readonly doc: Pick<CoreDocument, "element" | "elementIds" | "asset">;
  readonly assets: Pick<AssetStore, "get" | "adopt">;
  /** PNG porteur ; par défaut `chartPng` (canvas). */
  readonly png?: (spec: ChartSpec, w: number, h: number) => Uint8Array;
}

export function createChartLinks(deps: ChartLinksDeps): ChartLinks {
  const known = new Map<string, ChartSpec | null>();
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
      known.set(assetId, spec);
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
    known.set(id, spec);
    return { id, name: CHART_ASSET_NAME, mime: "image/png", size: bytes.length };
  }

  function charts(page: string): { id: string; el: ImageElement; spec: ChartSpec; rank: number }[] {
    const out: { id: string; el: ImageElement; spec: ChartSpec; rank: number }[] = [];
    deps.doc.elementIds(page).forEach((id, rank) => {
      const el = deps.doc.element(id);
      if (el?.kind !== "image") return;
      const spec = peek(el.image.asset);
      if (spec) out.push({ id, el, spec, rank });
    });
    return out;
  }

  /** `Delete` + `AddImage` (même boîte, même matrice) + `Restack` au même rang : patron `replaceCarrier`. */
  function replace(page: string, c: { id: string; el: ImageElement; rank: number }, spec: ChartSpec): ChartCommand[] {
    const { w, h } = c.el.image;
    return [
      { type: "Delete", ids: [c.id] },
      { type: "AddImage", page, asset: asset(spec, w, h), w, h, matrix: c.el.transform },
      (created) => ({ type: "Restack", ids: created, to: c.rank }),
    ];
  }

  const tableOf = (id: string): TableData | null => {
    const el = deps.doc.element(id);
    return el?.kind === "table" ? el.table : null;
  };

  return {
    peek,
    follow(change) {
      if (change.full) return [];
      const tables = new Set(change.ids.filter((id) => tableOf(id) !== null));
      if (tables.size === 0) return [];
      const out: ChartCommand[] = [];
      for (const page of change.pages) {
        for (const c of charts(page)) {
          if (!tables.has(c.spec.table)) continue;
          const data = chartData(tableOf(c.spec.table)!);
          if (!sameChart(c.spec, data)) out.push(...replace(page, c, { ...c.spec, ...data }));
        }
      }
      return out;
    },
    create(tableId, page, type, at) {
      const t = tableOf(tableId);
      if (t === null) return [];
      const spec: ChartSpec = { v: 1, table: tableId, type, ...chartData(t) };
      const matrix: Matrix = [1, 0, 0, 1, at[0], at[1]];
      return [{ type: "AddImage", page, asset: asset(spec, CHART_W, CHART_H), w: CHART_W, h: CHART_H, matrix }];
    },
    retype(id, page, type) {
      const c = charts(page).find((x) => x.id === id);
      if (c === undefined || c.spec.type === type) return [];
      const t = tableOf(c.spec.table);
      return replace(page, c, { ...c.spec, type, ...(t === null ? {} : chartData(t)) });
    },
    preload(page) {
      for (const id of deps.doc.elementIds(page)) {
        const el = deps.doc.element(id);
        if (el?.kind === "image") peek(el.image.asset);
      }
    },
    onChange(fn) {
      listeners.add(fn);
      return () => { listeners.delete(fn); };
    },
  };
}
