/**
 * OH48 M11 (#12, #13, #16, DA-4) : table de multiplication. Un tableau ordinaire écrit par `ImportTable` (en-têtes en gras
 * sur `TABLE_HEADER_FILL`, produits centrés), puis l'ombrage révélable de C10b ouvert sur les produits (`SetTableShade`,
 * `SetTableLook open`) et le centrage vertical, dans l'extrait : une étape. Cacher une case = refermer son cache (toucher
 * de la Sélection, Espace du Tableau, « Tout cacher ») : rien de neuf n'est enregistré. Relue par sa forme
 * (`readTimesTable`) : case du coin « × » et en-têtes 1 à 10, ou « n × k » sur dix lignes.
 */
import type { CellIds, ImportedCellLook, TableData } from "../../core/api";
import { cellContent, TABLE_HEADER_FILL, TABLE_SHADE_COLOR } from "../table-geom";
import { INK, type MathsKind } from "./kind";

/** #12 : cases de 90 unités, texte de 36 ; 10 × 10 : 990 × 990 (tient dans 1 080). */
export const TIMES_CELL = 90;
export const TIMES_SIZE = 36;
/** R5 : table de n : colonne « n × k », colonne du produit. */
export const TIMES_ONE_WIDTHS: readonly number[] = Object.freeze([200, 90]);
export const TIMES_SIGN = "×";

interface Span { readonly r0: number; readonly c0: number; readonly r1: number; readonly c1: number }
/** Textes en rangées, styles de case, largeurs, plage des produits (rangs). */
export interface TimesLayout {
  readonly rows: number;
  readonly cols: number;
  readonly cells: readonly string[];
  readonly looks: readonly ImportedCellLook[];
  readonly widths: readonly number[];
  readonly products: Span;
}

/** #12, #16 : n = 0 : 10 × 10 (11 × 11 avec les en-têtes) ; n de 1 à 10 : la table de n (10 × 2). */
export function timesLayout(n: number): TimesLayout {
  const cells: string[] = [];
  const looks: ImportedCellLook[] = [];
  if (n === 0) {
    const header = TABLE_HEADER_FILL.toLowerCase();
    for (let r = 0; r <= 10; r++) {
      for (let c = 0; c <= 10; c++) {
        const at = r * 11 + c;
        cells.push(r === 0 && c === 0 ? TIMES_SIGN : r === 0 ? String(c) : c === 0 ? String(r) : String(r * c));
        looks.push(r === 0 || c === 0 ? { at, fill: header, bold: true, ha: "center" } : { at, ha: "center" });
      }
    }
    return { rows: 11, cols: 11, cells, looks, widths: Array.from({ length: 11 }, () => TIMES_CELL), products: { r0: 1, c0: 1, r1: 10, c1: 10 } };
  }
  for (let k = 1; k <= 10; k++) {
    cells.push(`${n} ${TIMES_SIGN} ${k}`, String(n * k));
    looks.push({ at: (k - 1) * 2 + 1, ha: "center" });
  }
  return { rows: 10, cols: 2, cells, looks, widths: [...TIMES_ONE_WIDTHS], products: { r0: 0, c0: 1, r1: 9, c1: 1 } };
}

const build: MathsKind["build"] = (add, fp, at, env, frag) => {
  const l = timesLayout(clampN(env.opts.timesTable.n));
  const w = l.widths.reduce((s, x) => s + x, 0);
  const h = l.rows * TIMES_CELL;
  const id = add({
    type: "ImportTable", page: fp, matrix: [1, 0, 0, 1, at[0] - w / 2, at[1] - h / 2], colWidth: TIMES_CELL,
    rowHeights: Array.from({ length: l.rows }, () => TIMES_CELL), cols: l.cols, cells: l.cells, merges: [], color: INK, size: TIMES_SIZE,
    colWidths: l.widths, looks: l.looks,
  }).ids[0];
  if (id === undefined) return null;
  const el = frag.element(id);
  if (el?.kind !== "table") return null;
  const t = el.table;
  const ids = (r: number, c: number): CellIds => ({ row: t.rows[r]!.id, col: t.cols[c]!.id });
  const p = l.products;
  add({ type: "SetTableLook", id, from: ids(0, 0), to: ids(l.rows - 1, l.cols - 1), look: { key: "va", value: "middle" } });
  add({ type: "SetTableShade", id, from: ids(p.r0, p.c0), to: ids(p.r1, p.c1), shade: TABLE_SHADE_COLOR });
  add({ type: "SetTableLook", id, from: ids(p.r0, p.c0), to: ids(p.r1, p.c1), look: { key: "open", value: true } });
  return [id];
};

const text = (t: TableData, r: number, c: number): string => {
  const row = t.rows[r];
  const col = t.cols[c];
  return row === undefined || col === undefined ? "" : cellContent(t, row.id, col.id).text;
};
/** DA-2 : 10 × 10 (n = 0) ou table de n, par ses textes ; null : autre tableau. */
export function readTimesTable(t: TableData): { readonly n: number } | null {
  if (t.rows.length === 11 && t.cols.length === 11 && text(t, 0, 0) === TIMES_SIGN) {
    for (let k = 1; k <= 10; k++) if (text(t, 0, k) !== String(k) || text(t, k, 0) !== String(k)) return null;
    return { n: 0 };
  }
  if (t.rows.length === 10 && t.cols.length === 2) {
    const m = /^(\d+) × 1$/.exec(text(t, 0, 0));
    const n = m === null ? Number.NaN : Number(m[1]);
    if (!(n >= 1 && n <= 10)) return null;
    for (let k = 1; k <= 10; k++) if (text(t, k - 1, 0) !== `${n} ${TIMES_SIGN} ${k}`) return null;
    return { n };
  }
  return null;
}

/** #14 : cases ombrées ouvertes (montrées) et fermées (cachées) d'un tableau, quel qu'il soit. */
export function shadeCounts(t: TableData): { readonly open: number; readonly closed: number } {
  let open = 0;
  let closed = 0;
  for (const c of t.cells) {
    if (c.shade === null) continue;
    if (c.open === true) open++;
    else closed++;
  }
  return { open, closed };
}

const clampN = (n: number): number => (Number.isFinite(n) ? Math.min(10, Math.max(0, Math.round(n))) : 0);

export const TIMES_TABLE: MathsKind = {
  id: "times-table",
  // #8 : la table posée passe à la Sélection, choisie : ses cases se touchent (C10b).
  selectAfterTap: true,
  step: (o, d) => ({ ...o, timesTable: { n: clampN(o.timesTable.n + d) } }),
  normalize: (o) => (clampN(o.timesTable.n) === o.timesTable.n ? o : { ...o, timesTable: { n: clampN(o.timesTable.n) } }),
  build,
  find: (env) =>
    env.doc.elementIdsOfKind(env.page, "table").flatMap((id) => {
      const e = env.doc.element(id);
      return e?.kind === "table" && readTimesTable(e.table) !== null ? [[id]] : [];
    }),
};
