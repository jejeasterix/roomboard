/**
 * Tailles de l'outil Tableau (D13, D14, D34) : glisser d'une bordure, Uniformiser, Ajuster au contenu. Sans état : le
 * document, la page et la mesure du texte suffisent.
 */
import type { Matrix, TableData } from "../../core/api";
import { FIT_MAX_WIDTH, linkedBoxes, naturalWidth, requiredSizes, type EdgeHit, type LinkedBox } from "../table-geom";
import type { Measure } from "../text-layout";
import type { ToolContext } from "./tool";

/** Écart sous lequel deux tailles sont égales (Uniformiser, T14) : la moyenne de n tailles égales diffère d'un arrondi. */
const SIZE_EPSILON = 1e-6;
const sameSize = (a: number, b: number): boolean => Math.abs(a - b) <= SIZE_EPSILON;

export function createTableSizes(ctx: ToolContext, measure: Measure) {
  /** Taille la plus petite de la ligne ou colonne (D13, D34) : taille exigée par le texte et les objets logés. */
  const minSize = (id: string, transform: Matrix, t: TableData, edge: EdgeHit): number => {
    const need = requiredSizes(t, linkedBoxes(ctx.doc, ctx.page(), { id, transform }, measure), t.cols.map((c) => c.width), measure);
    return (edge.axis === "col" ? need.cols : need.rows)[edge.index] ?? 0;
  };

  /** Lignes que le texte et les objets logés exigent plus hautes aux largeurs `widths` (glisser `resizeTo`, ajuster
   *  `fitContent`) ; `exact` : cette ligne prend sa hauteur exigée, plus basse comprise (D14). */
  const rowsNeeding = (t: TableData, linked: readonly LinkedBox[], widths: readonly number[], exact: number | null = null): (readonly [string, number])[] => {
    const need = requiredSizes(t, linked, widths, measure).rows;
    return t.rows.flatMap((r, i): (readonly [string, number])[] => {
      const h = need[i] ?? r.height;
      return (i === exact ? h !== r.height : h > r.height) ? [[r.id, h]] : [];
    });
  };

  /** Écrit la taille (D13) en une SetTableLineSizes ; colonne : les lignes qui exigent plus regrandissent dans la même
   *  commande. Même taille : aucune commande. */
  const resizeTo = (id: string, transform: Matrix, t: TableData, edge: EdgeHit, size: number): void => {
    const v = Math.max(size, minSize(id, transform, t, edge));
    if (edge.axis === "row") {
      const row = t.rows[edge.index];
      if (row === undefined || row.height === v) return;
      ctx.run({ type: "SetTableLineSizes", id, cols: [], rows: [[row.id, v]] });
      return;
    }
    const col = t.cols[edge.index];
    if (col === undefined || col.width === v) return;
    const widths = t.cols.map((c, i) => (i === edge.index ? v : c.width));
    const rows = rowsNeeding(t, linkedBoxes(ctx.doc, ctx.page(), { id, transform }, measure), widths);
    ctx.run({ type: "SetTableLineSizes", id, cols: [[col.id, v]], rows });
  };

  /** Uniformiser (T11, D34) : colonnes à la largeur moyenne, lignes à la hauteur moyenne, jamais sous la taille exigée
   *  (texte et objets logés, `requiredSizes`). Déjà uniforme à un arrondi près : aucune étape (T14). */
  const uniform = (id: string, transform: Matrix, t: TableData): void => {
    const linked = linkedBoxes(ctx.doc, ctx.page(), { id, transform }, measure);
    const mean = t.cols.reduce((s, c) => s + c.width, 0) / t.cols.length;
    const w = Math.max(mean, ...requiredSizes(t, linked, t.cols.map(() => mean), measure).cols);
    const need = Math.max(...requiredSizes(t, linked, t.cols.map(() => w), measure).rows);
    const meanH = t.rows.reduce((s, r) => s + r.height, 0) / t.rows.length;
    const h = Math.max(meanH, need);
    if (t.cols.every((c) => sameSize(c.width, w)) && t.rows.every((r) => sameSize(r.height, h))) return;
    ctx.run({ type: "SetTableSizes", id, colWidth: w, rowHeight: h });
  };

  /** Ajuster au contenu (D14, DS7) : colonne = largeur naturelle bornée à FIT_MAX_WIDTH, jamais sous les objets logés
   *  (cadrage § 9), lignes qui exigent plus regrandies ; ligne = hauteur exigée. Une SetTableLineSizes ; rien ne change : aucune. */
  const fitContent = (id: string, col: number | null, row: number | null): void => {
    const el = ctx.doc.element(id);
    if (el?.kind !== "table") return;
    const t = el.table;
    const linked = linkedBoxes(ctx.doc, ctx.page(), { id, transform: el.transform }, measure);
    const widths = t.cols.map((c) => c.width);
    const cols: (readonly [string, number])[] = [];
    if (col !== null) {
      const k = t.cols[col];
      const objs = requiredSizes(t, linked, widths, measure).cols[col] ?? 0;
      // Cadrage § 9 : bornée à FIT_MAX_WIDTH, jamais sous les objets logés (comme au glisser, `minSize`).
      const w = Math.max(objs, Math.min(FIT_MAX_WIDTH, naturalWidth(t, col, measure)));
      if (k !== undefined && k.width !== w) {
        cols.push([k.id, w]);
        widths[col] = w;
      }
    }
    const rows = rowsNeeding(t, linked, widths, row);
    if (cols.length > 0 || rows.length > 0) ctx.run({ type: "SetTableLineSizes", id, cols, rows });
  };

  return { minSize, rowsNeeding, resizeTo, uniform, fitContent };
}
