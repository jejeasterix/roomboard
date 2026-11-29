/**
 * Pose d'une grille dans l'onglet actif (C10b, F21, F22, DAB2) : collage HTML et classeur passent ici, un seul chemin
 * vers le cœur (`ImportTable`, une étape, F17). Colonnes à 240, lignes à la hauteur exigée par leur texte (au moins
 * 64, zones comprises, `rowHeightsFor`), texte de la couleur du stylo et de la taille par défaut ; matrice de
 * `placement` de l'import d'image (réduite, jamais agrandie, à 80 % du visible, centrée au point de dépôt ou au centre
 * de la vue, cascade, R4, R5). Messages : troncature à 64 × 64 (dimensions comptées sur la source), textes coupés.
 * Rien n'est sélectionné après.
 */
import type { Matrix, TableData, TextAttrs } from "../core/api";
import { TABLE_MAX_LINES } from "../core/api";
import { plainSpans } from "../core/rich-text";
import { PAGE_HEIGHT, PAGE_WIDTH } from "../engine/page";
import { rowHeightsFor, TABLE_COL_WIDTH, TABLE_ROW_HEIGHT } from "../engine/table-geom";
import type { Measure } from "../engine/text-layout";
import type { Point } from "./files";
import type { TableGrid } from "./html-table";
import { anchorOf, placement, visibleOf, type ImageTarget } from "./image-import";

export const TABLE_TAB_CLOSED = "onglet fermé pendant l'import, tableau non inséré";
export const CUT_CELLS_MESSAGE = "texte coupé à 2 000 caractères dans certaines cellules";
export const truncatedMessage = (rows: number, cols: number): string =>
  `tableau limité à ${TABLE_MAX_LINES} lignes et ${TABLE_MAX_LINES} colonnes (le fichier en a ${rows} × ${cols})`;
/** OG92 : feuilles du classeur au-delà de celles lues (20 au plus, `MAX_SHEETS` de `sheet.rs`). */
export const sheetsCutMessage = (kept: number, source: number): string => `classeur limité aux ${kept} premières feuilles (le fichier en a ${source})`;
export const FIRST_SHEET_ONLY_MESSAGE = "seule la première feuille est importée ici";

/** OG92 : pixels d'Excel → largeur du tableau : la colonne par défaut d'Excel (64 px) vaut `TABLE_COL_WIDTH`. */
const PX_TO_WIDTH = TABLE_COL_WIDTH / 64;
/** Largeur d'une colonne importée : au moins 72 (un ou deux caractères, cible au doigt), au plus une page. */
const MIN_COL_WIDTH = 72;
const MAX_COL_WIDTH = PAGE_WIDTH;

/** OG92 : largeur de chaque colonne d'un classeur ; `undefined` sans largeurs lues (collage, `.xls`, `.ods`). */
export function colWidthsOf(grid: TableGrid): number[] | undefined {
  if (grid.widths === undefined || grid.widths.length !== grid.cols) return undefined;
  return grid.widths.map((px) => Math.min(MAX_COL_WIDTH, Math.max(MIN_COL_WIDTH, px * PX_TO_WIDTH)));
}

/** Attributs du texte d'une case stylée (gras, italique, souligné, couleur), pour la mesure. */
function attrsAt(grid: TableGrid): Map<number, TextAttrs> {
  const out = new Map<number, TextAttrs>();
  for (const l of grid.looks ?? []) {
    const a: TextAttrs = { ...(l.bold === true ? { bold: true } : {}), ...(l.italic === true ? { italic: true } : {}), ...(l.underline === true ? { underline: true } : {}) };
    if (Object.keys(a).length > 0) out.set(l.at, a);
  }
  return out;
}

/** Vue provisoire de la grille pour la mesure (ids `r<i>`, `c<j>`) ; textes vides et couverts écartés. */
export function gridTable(grid: TableGrid, size: number): TableData {
  const widths = colWidthsOf(grid);
  const attrs = attrsAt(grid);
  const cols = Array.from({ length: grid.cols }, (_, j) => ({ id: `c${j}`, width: widths?.[j] ?? TABLE_COL_WIDTH }));
  const rows = Array.from({ length: grid.rows }, (_, i) => ({ id: `r${i}`, height: TABLE_ROW_HEIGHT }));
  const covered = new Set<number>();
  for (const m of grid.merges) {
    for (let i = m.row; i < m.row + m.rows; i++) {
      for (let j = m.col; j < m.col + m.cols; j++) if (i !== m.row || j !== m.col) covered.add(i * grid.cols + j);
    }
  }
  const cells = grid.cells.flatMap((text, k) =>
    text === "" || covered.has(k) ? [] : [{ row: `r${Math.floor(k / grid.cols)}`, col: `c${k % grid.cols}`, text, fill: null, shade: null, spans: attrs.has(k) ? [{ text, attrs: attrs.get(k) ?? {} }] : plainSpans(text) }],
  );
  const merges = grid.merges.map((m) => ({ row: `r${m.row}`, col: `c${m.col}`, rows: m.rows, cols: m.cols }));
  return { color: "#000000", size, cols, rows, cells, merges };
}

/** Hauteurs exigées (F21) : `rowHeightsFor` aux largeurs des colonnes (240, ou celles du classeur), au moins 64. */
export function gridRowHeights(grid: TableGrid, size: number, measure: Measure): number[] {
  const t = gridTable(grid, size);
  return rowHeightsFor(t, t.cols.map((c) => c.width), measure).map((h) => Math.max(TABLE_ROW_HEIGHT, h));
}

/** Page où poser la grille (OG92) : id et matrice déjà calculée ; absente : la page active, au point de dépôt. */
interface PageSpot {
  readonly page: string;
  readonly matrix: (w: number, h: number) => Matrix;
}

/** Pose `grid` dans la cible : une `ImportTable` ; `name` : fichier d'origine (classeur), absent pour un collage. */
export async function insertTableGrid(
  target: ImageTarget,
  grid: TableGrid,
  at: Point | null,
  index: number,
  notify: (m: string) => Promise<void>,
  name?: string,
  spot?: PageSpot,
): Promise<"inserted" | "failed"> {
  const prefix = name === undefined ? "" : `${name} : `;
  if (target.alive?.() === false) {
    await notify(`${prefix}${TABLE_TAB_CLOSED}`);
    return "failed";
  }
  const style = target.textStyle();
  const heights = gridRowHeights(grid, style.size, target.measure());
  const widths = colWidthsOf(grid);
  const w = widths === undefined ? grid.cols * TABLE_COL_WIDTH : widths.reduce((a, b) => a + b, 0);
  const h = heights.reduce((a, b) => a + b, 0);
  const rect = target.stageRect();
  const camera = target.camera();
  const change = target.run({
    type: "ImportTable",
    page: spot?.page ?? target.page(),
    matrix: spot?.matrix(w, h) ?? placement(w, h, anchorOf(rect, camera, at), visibleOf(rect, camera), index),
    colWidth: TABLE_COL_WIDTH,
    rowHeights: heights,
    cols: grid.cols,
    cells: [...grid.cells],
    merges: grid.merges.map((m) => [m.row, m.col, m.rows, m.cols] as const),
    color: style.color,
    size: style.size,
    ...(widths !== undefined ? { colWidths: widths } : {}),
    ...(grid.looks !== undefined && grid.looks.length > 0 ? { looks: grid.looks } : {}),
  });
  if (change === null) return "failed";
  if (grid.sourceRows > grid.rows || grid.sourceCols > grid.cols) await notify(`${prefix}${truncatedMessage(grid.sourceRows, grid.sourceCols)}`);
  if (grid.cutCells) await notify(`${prefix}${CUT_CELLS_MESSAGE}`);
  return "inserted";
}

/**
 * Classeur entier (OG92) : la première feuille dans la page active (comme avant), chaque feuille suivante dans une page
 * neuve juste après la précédente (`addPage`, format de la page montrée), centrée dans le cadre de la page et réduite à
 * 80 % au plus. Une étape par page et par tableau. Sans `addPage`, la première feuille seule, avec un message. Les
 * messages d'un classeur de plusieurs feuilles nomment la feuille.
 */
export async function insertWorkbook(
  target: ImageTarget,
  grid: TableGrid,
  at: Point | null,
  index: number,
  notify: (m: string) => Promise<void>,
  name: string,
): Promise<"inserted" | "failed"> {
  const next = grid.next ?? [];
  const label = (g: TableGrid): string => (next.length > 0 && g.name !== undefined ? `${name}, feuille « ${g.name} »` : name);
  const first = await insertTableGrid(target, grid, at, index, notify, label(grid));
  if (first === "failed") return first;
  if (grid.sourceSheets !== undefined) await notify(`${name} : ${sheetsCutMessage(1 + next.length, grid.sourceSheets)}`);
  if (next.length > 0 && target.addPage === undefined) {
    await notify(`${name} : ${FIRST_SHEET_ONLY_MESSAGE}`);
    return first;
  }
  const f = target.frame?.() ?? null;
  const frame = f ?? { x0: 0, y0: 0, x1: PAGE_WIDTH, y1: PAGE_HEIGHT };
  const center: readonly [number, number] = [(frame.x0 + frame.x1) / 2, (frame.y0 + frame.y1) / 2];
  const room = { w: frame.x1 - frame.x0, h: frame.y1 - frame.y0 };
  let page = target.page();
  for (const g of next) {
    if (target.alive?.() === false) {
      await notify(`${name} : ${TABLE_TAB_CLOSED}`);
      return first;
    }
    const added = target.addPage?.(page) ?? null;
    if (added === null) return first;
    const done = await insertTableGrid(target, g, null, 0, notify, label(g), { page: added, matrix: (w, h) => placement(w, h, center, room, 0) });
    // Tableau refusé : sa page, restée vide, est retirée ; les feuilles suivantes partent de la dernière page posée.
    if (done === "failed") target.run({ type: "RemovePage", page: added });
    else page = added;
  }
  return first;
}
