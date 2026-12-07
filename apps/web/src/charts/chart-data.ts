// OK16 (M16, DA-4) : nombres d'un tableau pour un diagramme. Deux sens possibles : noms en 1re colonne et nombres dans la
// colonne suivante, ou noms en 1re ligne et nombres dans la ligne suivante ; le sens qui trouve le plus de nombres gagne
// (égalité : colonnes). Case fusionnée lue par son ancre ; case vide ou texte : catégorie sautée. Pur, sans DOM.
import type { TableData } from "../core/api";
import { anchorOf, cellContent, frenchNumber } from "../engine/table-geom";

export const MAX_CATEGORIES = 24;

export interface ChartData {
  /** Case de tête de la série quand elle n'est pas un nombre ; "" sinon. */
  readonly titre: string;
  readonly noms: readonly string[];
  readonly valeurs: readonly number[];
}

function textAt(t: TableData, row: number, col: number): string {
  if (row >= t.rows.length || col >= t.cols.length) return "";
  const a = anchorOf(t, { row, col });
  return cellContent(t, t.rows[a.row]?.id ?? "", t.cols[a.col]?.id ?? "").text.replace(/\s+/g, " ").trim();
}

/** Lecture dans un sens : `at(i, k)` = case du rang i (0 : tête) et de la place k (0 : nom, 1 : nombre). */
function read(count: number, at: (i: number, k: 0 | 1) => string): ChartData {
  const head = at(0, 1);
  const hasTitle = head !== "" && frenchNumber(head) === null;
  const noms: string[] = [];
  const valeurs: number[] = [];
  const first = hasTitle ? 1 : 0;
  for (let i = first; i < count && valeurs.length < MAX_CATEGORIES; i++) {
    const n = frenchNumber(at(i, 1));
    // Un nombre de plus de 308 chiffres vaut Infinity : sauté comme un texte (relecture OK16, constat 2).
    if (n === null || !Number.isFinite(n)) continue;
    noms.push(at(i, 0) || String(i - first + 1));
    valeurs.push(n);
  }
  return { titre: hasTitle ? head : "", noms, valeurs };
}

export function chartData(t: TableData): ChartData {
  const byCols = read(t.rows.length, (i, k) => textAt(t, i, k));
  const byRows = read(t.cols.length, (i, k) => textAt(t, k, i));
  return byRows.valeurs.length > byCols.valeurs.length ? byRows : byCols;
}
