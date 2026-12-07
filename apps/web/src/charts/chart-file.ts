// OK16 (M16, DA-1) : un diagramme est une image `diagramme.png` dont le bloc `iTXt` `roomboard-diagramme` porte le
// tableau suivi et les nombres dessinés. Aucun DOM : la CLI peut l'importer.
import type { ChartData } from "./chart-data";

export const CHART_KEY = "roomboard-diagramme";
export const CHART_ASSET_NAME = "diagramme.png";

export type ChartType = "barres" | "camembert";
export interface ChartSpec extends ChartData {
  readonly v: 1;
  /** Id du tableau suivi, sur la même page (DA-3). */
  readonly table: string;
  readonly type: ChartType;
}

export const encodeChart = (s: ChartSpec): string =>
  JSON.stringify({ v: 1, table: s.table, type: s.type, titre: s.titre, noms: s.noms, valeurs: s.valeurs });

const isStr = (v: unknown): v is string => typeof v === "string";

/** Contenu lu, ou null (illisible, ou d'une version plus récente : l'image reste une image). */
export function decodeChart(text: string): ChartSpec | null {
  let o: unknown;
  try {
    o = JSON.parse(text);
  } catch {
    return null;
  }
  if (typeof o !== "object" || o === null || Array.isArray(o)) return null;
  const r = o as Record<string, unknown>;
  const { table, type, titre, noms, valeurs } = r;
  if (r.v !== 1 || !isStr(table) || (type !== "barres" && type !== "camembert") || !isStr(titre)) return null;
  if (!Array.isArray(noms) || !Array.isArray(valeurs) || noms.length !== valeurs.length) return null;
  if (!noms.every(isStr) || !valeurs.every((n) => typeof n === "number" && Number.isFinite(n))) return null;
  return { v: 1, table, type, titre, noms: noms as string[], valeurs: valeurs as number[] };
}

/** Mêmes nombres dessinés : le diagramme n'a pas à changer. */
export function sameChart(a: ChartData, b: ChartData): boolean {
  return a.titre === b.titre && a.noms.length === b.noms.length && a.noms.every((n, i) => n === b.noms[i] && a.valeurs[i] === b.valeurs[i]);
}
