/**
 * Géométrie des cellules côté page (C10a, DAC6 ; C10b, F7, F14 à F16) : fonctions pures, sans liaison neuve. Le cœur
 * calcule les zones fusionnées (règle F2) et les rend dans la vue (`TableData.merges`) ; la page les lit en rangs sans
 * recoder la règle (DAB1). Une cellule couverte vaut pour son ancre (`cellAt`, `cellRect`, `step`) ; une plage s'élargit
 * jusqu'à contenir chaque zone qu'elle touche (`expandRange`). La page trouve le tableau le plus haut sous un point
 * (même recouvert d'encre, I2) et mesure la hauteur qu'exige un texte (DAC2) avec la mise en lignes du dessin
 * (`layoutRich`, B1) ; sur une ancre de plusieurs lignes, la dernière ligne porte le reste (F7). Tailles par défaut en
 * unités de page (T4) ; la largeur de page se lit sur la page, jamais ici.
 */
import type { Bounds, CellInset, CellLink, Command, CoreDocument, ElementView, HAlign, Matrix, TableAxis, TableBorder, TableData, TableElement, TextData, TextElement, TextSpan, VAlign } from "../core/api";
import { plainSpans } from "../core/rich-text";
import { applyMatrix, invertMatrix } from "../core/shapes";
import { textAlignOf } from "../core/look";
import { layoutRich, lineEnd, lineShift, richBoxHeight, spacingOf, type Measure } from "./text-layout";
import { transformBounds } from "./tools/handles";

export const TABLE_COL_WIDTH = 240;
export const TABLE_ROW_HEIGHT = 64;
/** Marge intérieure d'une cellule : 36 × 1,25 + 2 × 8 = 61 ≤ 64. */
export const TABLE_PADDING = 8;
export const TABLE_LINE_WIDTH = 2;
/** Ombrage (F13, HB-6, choix visuel à l'essai) : fond opaque gris, puis hachures à 45°, trait 2, pas 16 unités. */
export const TABLE_SHADE_COLOR = "#94a3b8";
/** Liseré hachuré au bord intérieur d'un cache ouvert (DS3, H19). */
export const TABLE_OPEN_RIM = 4;
export const TABLE_SHADE_HATCH = "#cbd5e1";
export const TABLE_SHADE_HATCH_WIDTH = 2;
export const TABLE_SHADE_HATCH_STEP = 16;

export type NavMove = "next" | "prev" | "left" | "right" | "up" | "down";
/** Fond de l'en-tête (D17) : `--rf-gray-300`, choix 5 du plan du lot B (gray-50 se confond avec le blanc au vidéoprojecteur). */
export const TABLE_HEADER_FILL = "#E0E0E8";
export type TableAction = "row-insert" | "col-insert" | "row-remove" | "col-remove" | "uniform" | "merge" | "split" | "shade" | "unshade" | "fit-toggle" | "header-toggle" | "cell-image" | "col-wider" | "col-narrower" | "row-taller" | "row-shorter" | "fit-content" | "ha-next" | "va-next" | "border-set" | "border-none" | "row-up" | "row-down" | "col-left" | "col-right" | "shade-open-toggle" | "sort-asc" | "sort-desc";
/** Cellule par rangs (0 = première ligne, première colonne). */
export interface Cell { readonly row: number; readonly col: number }
/** Cellule active par ids : survit aux insertions et suppressions des autres lignes. */
export interface CellRef { readonly id: string; readonly row: string; readonly col: string }
/** Plage ou zone en rangs, bornes comprises (r0 ≤ r1, c0 ≤ c1). */
export interface Range { readonly r0: number; readonly c0: number; readonly r1: number; readonly c1: number }
/** Ce que publie le moteur (barre, `#stage[data-table]`) : rangs de l'ancre active et taille du tableau ; C10b (PC7) :
 *  plage en rangs (null sans), cellule active fusionnée, au moins une cellule ombrée dans la plage (sinon l'active). */
export interface TableCellState {
  readonly id: string;
  readonly row: number;
  readonly col: number;
  readonly rows: number;
  readonly cols: number;
  readonly range?: Range | null;
  readonly merged?: boolean;
  /** Zone fusionnée de la cellule active (F16) ; null ou absente hors zone. */
  readonly zone?: Range | null;
  readonly shaded?: boolean;
  /** personnalisation-3 (DS3) : la cellule active est un cache ouvert. */
  readonly open?: boolean;
  /** personnalisation-3 (D17) : la ligne 0 est un en-tête, `#stage[data-table-header]`. */
  readonly header?: boolean;
  /** DS10 : les objets logés rétrécissent au lieu d'agrandir la case (`fit`), lu par le panneau. */
  readonly fit?: "shrink";
  readonly border?: TableBorder | null;
  /** D15 : alignements de la cellule active (absents : gauche, haut), `#stage[data-table-align]`. */
  readonly ha?: HAlign;
  readonly va?: VAlign;
  /** personnalisation-3 : nombre d'objets logés dans ce tableau (`cell[0]`), `#stage[data-table-linked]`. */
  readonly linked?: number;
  /** D18 : textes de la colonne active, de haut en bas, `#stage[data-table-column]`. */
  readonly column?: readonly string[];
  /** personnalisation-3 (DS5) : étiquettes admises par la colonne active (tableau de tri), lu par le champ « Accepte ». */
  readonly accept?: readonly string[];
}
export interface TableHit { readonly id: string; readonly transform: Matrix; readonly table: TableData; readonly cell: Cell }

const sum = (xs: readonly number[]): number => xs.reduce((a, b) => a + b, 0);
const inRange = (z: Range, c: Cell): boolean => c.row >= z.r0 && c.row <= z.r1 && c.col >= z.c0 && c.col <= z.c1;
/** Nombre de cellules d'une plage en rangs. */
export const rangeSize = (r: Range): number => (r.r1 - r.r0 + 1) * (r.c1 - r.c0 + 1);
const single = (c: Cell): Range => ({ r0: c.row, c0: c.col, r1: c.row, c1: c.col });

/** Rang de la bande qui contient `v` (bord gauche ou haut inclus) ; -1 hors du tableau ou NaN. */
function band(sizes: readonly number[], v: number): number {
  if (!(v >= 0)) return -1;
  let acc = 0;
  for (let i = 0; i < sizes.length; i++) {
    acc += sizes[i] ?? 0;
    if (v < acc) return i;
  }
  return -1;
}

/** Zones de la vue en rangs (F29) ; une zone dont l'ancre n'est plus lue est sautée, son étendue bornée au tableau. */
export function mergeRanges(t: TableData): Range[] {
  const out: Range[] = [];
  for (const m of t.merges) {
    const r0 = t.rows.findIndex((r) => r.id === m.row);
    const c0 = t.cols.findIndex((c) => c.id === m.col);
    if (r0 < 0 || c0 < 0) continue;
    out.push({ r0, c0, r1: Math.min(t.rows.length - 1, r0 + m.rows - 1), c1: Math.min(t.cols.length - 1, c0 + m.cols - 1) });
  }
  return out;
}

/** Zone qui contient la cellule ; null pour une cellule simple. */
export function mergeAt(t: TableData, c: Cell): Range | null {
  return mergeRanges(t).find((z) => inRange(z, c)) ?? null;
}

/** Ancre de la zone qui contient la cellule ; la cellule elle-même sinon. */
export function anchorOf(t: TableData, c: Cell): Cell {
  const z = mergeAt(t, c);
  return z === null ? c : { row: z.r0, col: z.c0 };
}

/** Cellule couverte par une zone (et qui n'en est pas l'ancre). */
export function isCovered(t: TableData, c: Cell): boolean {
  const z = mergeAt(t, c);
  return z !== null && (z.r0 !== c.row || z.c0 !== c.col);
}

/** Cellule sous un point local : l'ancre d'une cellule couverte (F16) ; hors du tableau ou NaN : null. */
export function cellAt(t: TableData, lx: number, ly: number): Cell | null {
  const col = band(t.cols.map((c) => c.width), lx);
  const row = band(t.rows.map((r) => r.height), ly);
  return col < 0 || row < 0 ? null : anchorOf(t, { row, col });
}

/** Rectangle local d'une plage en rangs. */
export function rangeRect(t: TableData, r: Range): Bounds {
  const widths = t.cols.map((c) => c.width);
  const heights = t.rows.map((x) => x.height);
  return {
    x0: sum(widths.slice(0, r.c0)),
    y0: sum(heights.slice(0, r.r0)),
    x1: sum(widths.slice(0, r.c1 + 1)),
    y1: sum(heights.slice(0, r.r1 + 1)),
  };
}

/** Rectangle local d'une cellule : celui de sa zone si elle en a une. */
export function cellRect(t: TableData, c: Cell): Bounds {
  return rangeRect(t, mergeAt(t, c) ?? single(c));
}

/** Plage de `a` à `b`, élargie jusqu'à contenir entièrement chaque zone qu'elle touche (F14). */
export function expandRange(t: TableData, a: Cell, b: Cell): Range {
  let r: Range = { r0: Math.min(a.row, b.row), c0: Math.min(a.col, b.col), r1: Math.max(a.row, b.row), c1: Math.max(a.col, b.col) };
  const zones = mergeRanges(t);
  for (let changed = true; changed; ) {
    changed = false;
    for (const z of zones) {
      if (z.r1 < r.r0 || z.r0 > r.r1 || z.c1 < r.c0 || z.c0 > r.c1) continue;
      const n = { r0: Math.min(r.r0, z.r0), c0: Math.min(r.c0, z.c0), r1: Math.max(r.r1, z.r1), c1: Math.max(r.c1, z.c1) };
      if (n.r0 !== r.r0 || n.c0 !== r.c0 || n.r1 !== r.r1 || n.c1 !== r.c1) {
        r = n;
        changed = true;
      }
    }
  }
  return r;
}

/** Ancres et cellules simples de la plage, dans l'ordre de lecture. */
export function rangeCells(t: TableData, r: Range): Cell[] {
  const zones = mergeRanges(t);
  const out: Cell[] = [];
  for (let row = r.r0; row <= r.r1; row++) {
    for (let col = r.c0; col <= r.c1; col++) {
      const z = zones.find((x) => inRange(x, { row, col }));
      if (z === undefined || (z.r0 === row && z.c0 === col)) out.push({ row, col });
    }
  }
  return out;
}

/** Rangs d'une cellule par ids (une `CellRef`, ou une cellule de `t.cells`) ; null si sa ligne ou sa colonne n'est plus lue. */
export function cellOf<R extends Pick<CellRef, "row" | "col">>(t: TableData, ref: R): Cell | null {
  const row = t.rows.findIndex((r) => r.id === ref.row);
  const col = t.cols.findIndex((c) => c.id === ref.col);
  return row < 0 || col < 0 ? null : { row, col };
}

/** Case de ids `rowId` et `colId` (la première de `t.cells`), par un index bâti une fois par liste de cases : une recherche
 *  par lecture coûtait le carré du nombre de cases au dessin d'un grand tableau (OJ39). */
const cellIndexes = new WeakMap<readonly TableData["cells"][number][], Map<string, TableData["cells"][number]>>();
function cellById(t: TableData, rowId: string | undefined, colId: string | undefined): TableData["cells"][number] | undefined {
  if (rowId === undefined || colId === undefined) return undefined;
  let index = cellIndexes.get(t.cells);
  if (index === undefined) {
    index = new Map();
    for (const x of t.cells) {
      const k = `${x.row}\u0000${x.col}`;
      if (!index.has(k)) index.set(k, x);
    }
    cellIndexes.set(t.cells, index);
  }
  return index.get(`${rowId}\u0000${colId}`);
}

export function cellContent(
  t: TableData,
  rowId: string,
  colId: string,
): { readonly text: string; readonly spans: readonly TextSpan[]; readonly fill: string | null; readonly shade: string | null; readonly bg?: string } {
  const c = cellById(t, rowId, colId);
  return { text: c?.text ?? "", spans: c?.spans ?? plainSpans(c?.text ?? ""), fill: c?.fill ?? null, shade: c?.shade ?? null, ...(c?.bg === undefined ? {} : { bg: c.bg }) };
}

/** Segments affichés d'une case (D17) : ceux de son contenu, mis en gras dans la ligne 0 d'un tableau à en-tête. Seule
 *  source de ce que le peintre pose (`cellTextBoxes`), lue par chaque mesure du texte d'une case : largeur naturelle,
 *  hauteur exigée (`rowHeightsFor`), pot (`fill-target.ts`), saisie (`openActive`). Jamais écrits dans une commande :
 *  le gras d'en-tête n'est qu'un affichage. */
export function shownSpans(t: TableData, c: Cell): readonly TextSpan[] {
  return headerSpans(t, c.row, cellContent(t, t.rows[c.row]?.id ?? "", t.cols[c.col]?.id ?? "").spans);
}

/** Segments `spans` de la ligne `row`, mis en gras si c'est la ligne 0 d'un tableau à en-tête ; sinon inchangés. Sert
 *  `shownSpans` et la hauteur exigée à l'écriture d'une case (`commit` de l'outil Tableau). */
export function headerSpans(t: TableData, row: number, spans: readonly TextSpan[]): readonly TextSpan[] {
  return t.header === true && row === 0 ? spans.map((s) => ({ text: s.text, attrs: { ...s.attrs, bold: true as const } })) : spans;
}

/** Ce que la recherche d'un tableau lit du document ; sans `bounds`, chaque tableau est lu. */
type TableSource = Pick<CoreDocument, "elementIdsOfKind" | "element"> & Partial<Pick<CoreDocument, "bounds">>;

/** Le tableau le plus haut de `tables` (ordre de la pile) sous (x, y) monde (I2) ; matrice non inversible : sauté. */
export function tableHitIn(tables: readonly TableElement[], x: number, y: number): TableHit | null {
  for (let i = tables.length - 1; i >= 0; i--) {
    const el = tables[i];
    if (el === undefined) continue;
    const inv = invertMatrix(el.transform);
    if (inv === null) continue;
    const [lx, ly] = applyMatrix(inv, x, y);
    const cell = cellAt(el.table, lx, ly);
    if (cell !== null) return { id: el.id, transform: el.transform, table: el.table, cell };
  }
  return null;
}

/** Le tableau le plus haut sous (x, y) monde ; lit les seuls tableaux (`elementIdsOfKind`, D28), dans l'ordre de la pile.
 *  OS11 (E2-6) : la vue d'un tableau (toutes ses cases) n'est lue que si sa boîte, à une unité près, contient le point. */
export function tableAt(doc: TableSource, page: string, x: number, y: number): TableHit | null {
  const away = (id: string): boolean => {
    const b = doc.bounds?.([id]) ?? null;
    return b !== null && (x < b.x0 - 1 || x > b.x1 + 1 || y < b.y0 - 1 || y > b.y1 + 1);
  };
  const tables = doc.elementIdsOfKind(page, "table").flatMap((id) => {
    if (away(id)) return [];
    const el = doc.element(id);
    return el?.kind === "table" ? [el] : [];
  });
  return tableHitIn(tables, x, y);
}

/** Éléments de la page logés dans le tableau `tableId` (`cell[0]`), dans l'ordre de la pile, hors `skip`. */
export function linkedIn(doc: Pick<CoreDocument, "elementIds" | "element">, page: string, tableId: string, skip: readonly string[] = []): ElementView[] {
  return doc.elementIds(page).flatMap((id) => {
    const v = skip.includes(id) ? null : doc.element(id);
    return v?.cell?.[0] === tableId ? [v] : [];
  });
}

/** D10 : case du tableau le plus haut sous le premier point qui contient `box` (monde), à `tol` près ; null sinon
 *  (case ombrée, boîte qui déborde). Quatre coins passés par la matrice du tableau : l'englobante reste valable. */
export function cellContaining(doc: TableSource, page: string, box: Bounds, firstX: number, firstY: number, tol: number): CellLink | null {
  const hit = tableAt(doc, page, firstX, firstY);
  if (hit === null) return null;
  const row = hit.table.rows[hit.cell.row];
  const col = hit.table.cols[hit.cell.col];
  if (row === undefined || col === undefined) return null;
  if (cellContent(hit.table, row.id, col.id).shade !== null) return null;
  const z = transformBounds(hit.transform, cellRect(hit.table, hit.cell));
  const inside = box.x0 >= z.x0 - tol && box.y0 >= z.y0 - tol && box.x1 <= z.x1 + tol && box.y1 <= z.y1 + tol;
  return inside ? [hit.id, row.id, col.id] : null;
}

/** Cellule voisine (T8, PC4, F16, PC14). Tab / Maj+Tab : ancres et cellules simples dans l'ordre de lecture ; Tab en
 *  dernière : "add-row". → : première cellule après la zone dont l'ancre vient après ; ← : la cellule avant l'ancre,
 *  ramenée à son ancre ; ↑ / ↓ : la ligne avant le début / après la fin de la zone, à la colonne de l'ancre ; au bord :
 *  null. */
export function step(t: TableData, c: Cell, move: NavMove): Cell | "add-row" | null {
  const zones = mergeRanges(t);
  const zoneOf = (x: Cell): Range => zones.find((z) => inRange(z, x)) ?? single(x);
  const cols = t.cols.length;
  const count = t.rows.length * cols;
  const nth = (i: number): Cell => ({ row: Math.floor(i / cols), col: i % cols });
  const anchorIndex = (i: number): number => {
    const z = zoneOf(nth(i));
    return z.r0 * cols + z.c0;
  };
  const here = zoneOf(c);
  const at = here.r0 * cols + here.c0;
  const toAnchor = (i: number): Cell => {
    const z = zoneOf(nth(i));
    return { row: z.r0, col: z.c0 };
  };
  if (move === "next" || move === "right") {
    // F16 dit « arrivée sur une cellule couverte → son ancre ». Écart voulu : toute cellule couverte dont l'ancre
    // précède est sautée, car la ramener à son ancre reculerait et bouclerait (3 × 3, zone (0,2)-(1,2) : → depuis (1,1)
    // rendrait (0,2), puis (1,0), (1,1), (0,2)…) ; → depuis (1,1) donne donc (2,0) (test « F16, constat T13 »).
    for (let i = at + 1; i < count; i++) if (anchorIndex(i) > at) return toAnchor(i);
    return move === "next" ? "add-row" : null;
  }
  if (move === "prev") {
    for (let i = at - 1; i >= 0; i--) if (anchorIndex(i) === i) return nth(i);
    return null;
  }
  if (move === "left") return at > 0 ? toAnchor(at - 1) : null;
  if (move === "up") return here.r0 > 0 ? toAnchor((here.r0 - 1) * cols + here.c0) : null;
  return here.r1 + 1 < t.rows.length ? toAnchor((here.r1 + 1) * cols + here.c0) : null;
}

/** OH67 (T13) : marge par défaut des deux côtés réglables. */
const NO_INSET: CellInset = { left: TABLE_PADDING, top: TABLE_PADDING };
/** Marge gauche et haute du texte de la case `c` (de son ancre) ; absente : TABLE_PADDING. Droite et bas restent
 *  TABLE_PADDING : une marge symétrique ferait grandir les lignes au-delà des hauteurs d'un PDF importé. */
export function cellInset(t: TableData, c: Cell): CellInset {
  const a = anchorOf(t, c);
  const rowId = t.rows[a.row]?.id;
  const colId = t.cols[a.col]?.id;
  return cellById(t, rowId, colId)?.inset ?? NO_INSET;
}

/** Largeur du texte dans une colonne de `colWidth` : moins la marge gauche et TABLE_PADDING à droite, 1 au moins. */
const innerWidth = (colWidth: number, left = TABLE_PADDING): number => Math.max(1, colWidth - left - TABLE_PADDING);

/** Marge du bas d'une case de marge haute `top` (m1 de la relecture OH67) : ce que `cellHeight` ajoute sous le texte,
 *  max(2 × TABLE_PADDING − haut, 0) ; sans marge (8) : TABLE_PADDING. */
export const insetBottom = (top: number): number => Math.max(0, 2 * TABLE_PADDING - top);

/** Zone intérieure d'une cellule (de sa zone), repère local du tableau : coin après la marge gauche et haute (`cellInset`),
 *  largeur moins la gauche et TABLE_PADDING à droite, hauteur moins la haute et `insetBottom` : la boîte (découpe du
 *  texte) contient le texte d'une ligne à sa hauteur exigée. */
export interface CellBox { readonly x: number; readonly y: number; readonly w: number; readonly h: number }
export function cellInnerBox(t: TableData, c: Cell): CellBox {
  const r = cellRect(t, c);
  const i = cellInset(t, c);
  return { x: r.x0 + i.left, y: r.y0 + i.top, w: innerWidth(r.x1 - r.x0, i.left), h: Math.max(0, r.y1 - r.y0 - i.top - insetBottom(i.top)) };
}

/** Réglages d'une case (DS1) ; absents : gauche, haut, trait du tableau, fermé. */
export function cellLook(t: TableData, rowId: string, colId: string): { readonly ha: HAlign; readonly va: VAlign; readonly border: TableBorder | null; readonly open: boolean } {
  const c = cellById(t, rowId, colId);
  return { ha: c?.ha ?? "left", va: c?.va ?? "top", border: c?.border ?? null, open: c?.open === true && c.shade !== null };
}

/** Cadre du texte d'une case (D15, DS6) : boîte intérieure de sa zone, descendue selon `va` d'après la hauteur des
 *  lignes `textHeight` (milieu : la moitié de la place libre ; bas : toute) ; `ha` porté pour `lineShift`. `box` : sa boîte
 *  intérieure déjà calculée (OJ39 : celle de `cellTextBoxes`), sinon relue. Seul calcul
 *  de l'alignement d'une case : dessin (`paintCellTexts`), pot (`fill-target.ts`), saisie (`openActive`). */
export interface CellTextFrame extends CellBox { readonly ha: HAlign }
export function cellTextFrame(t: TableData, cell: Cell, textHeight: number, box: CellBox = cellInnerBox(t, cell)): CellTextFrame {
  const look = cellLook(t, t.rows[cell.row]?.id ?? "", t.cols[cell.col]?.id ?? "");
  const free = Math.max(0, box.h - textHeight);
  const dy = look.va === "middle" ? free / 2 : look.va === "bottom" ? free : 0;
  return { x: box.x, y: box.y + dy, w: box.w, h: box.h - dy, ha: look.ha };
}

/** Hauteur exigée par les segments `spans` (C7b, R17) dans une colonne de `colWidth` (T5, B1) : lignes du dessin + deux
 *  marges. OH67 (T13) : + max(2 × TABLE_PADDING, marge haute) ; la marge haute prend d'abord sur celle du bas, jamais
 *  moins qu'aujourd'hui. Mesuré sur le corpus (docs/essais/oh67-tableaux-pdf.md) : une ligne de Writer (60,63 unités,
 *  texte de 35,48, marge haute 16,09) exige 60,44 ; « marge haute + texte + TABLE_PADDING » exigerait 68,4 et la ferait
 *  grandir à la première saisie. */
export function cellHeight(spans: readonly TextSpan[], size: number, colWidth: number, measure: Measure, inset: CellInset = NO_INSET): number {
  return richBoxHeight(layoutRich(spans, { size }, innerWidth(colWidth, inset.left), measure)) + Math.max(2 * TABLE_PADDING, inset.top);
}

/** Hauteur exigée de chaque ligne aux largeurs `colWidths` (Uniformiser T11, import F21) ; cellule vide : une ligne de
 *  texte ; zone d'une ligne mesurée à sa largeur réunie ; ancre de plusieurs lignes : sa dernière ligne porte ce qui
 *  manque (F7) ; cellule couverte : ignorée. */
export function rowHeightsFor(t: TableData, colWidths: readonly number[], measure: Measure): number[] {
  const zones = mergeRanges(t);
  const width = (c0: number, c1: number): number => sum(t.cols.slice(c0, c1 + 1).map((c, i) => colWidths[c0 + i] ?? c.width));
  const spans = (r: number, c: number): readonly TextSpan[] => shownSpans(t, { row: r, col: c });
  const empty = cellHeight(plainSpans(""), t.size, colWidths[0] ?? t.cols[0]?.width ?? 1, measure);
  const heights = t.rows.map((_, r) => {
    let h = 0;
    t.cols.forEach((col, c) => {
      const z = zones.find((x) => inRange(x, { row: r, col: c }));
      if (z !== undefined && (z.r0 !== r || z.c0 !== c)) return;
      if (z !== undefined && z.r1 > z.r0) return;
      const w = z === undefined ? (colWidths[c] ?? col.width) : width(z.c0, z.c1);
      h = Math.max(h, cellHeight(spans(r, c), t.size, w, measure, cellInset(t, { row: r, col: c })));
    });
    return h > 0 ? h : empty;
  });
  for (const z of zones.filter((x) => x.r1 > x.r0).sort((a, b) => a.r1 - b.r1)) {
    const need = cellHeight(spans(z.r0, z.c0), t.size, width(z.c0, z.c1), measure, cellInset(t, { row: z.r0, col: z.c0 }));
    const above = sum(heights.slice(z.r0, z.r1));
    heights[z.r1] = Math.max(heights[z.r1] ?? 0, need - above);
  }
  return heights;
}

/** Boîte locale (repère du tableau) d'un objet logé dans la case `row`, `col` (D34). */
export interface LinkedBox { readonly row: string; readonly col: string; readonly w: number; readonly h: number }

/** Taille exigée (D34) : ligne = max(texte, objet le plus haut + 2 × marge, TABLE_ROW_HEIGHT) ; colonne = max(objet le
 *  plus large + 2 × marge, 2 × marge + 24). Objet d'une zone : la dernière ligne et la dernière colonne portent l'écart. */
export function requiredSizes(t: TableData, linked: readonly LinkedBox[], colWidths: readonly number[], measure: Measure): { rows: number[]; cols: number[] } {
  const rows = rowHeightsFor(t, colWidths, measure).map((h) => Math.max(h, TABLE_ROW_HEIGHT));
  const cols = t.cols.map(() => 2 * TABLE_PADDING + 24);
  const width = (c: number): number => colWidths[c] ?? t.cols[c]?.width ?? 0;
  const height = (r: number): number => rows[r] ?? t.rows[r]?.height ?? 0;
  for (const o of linked) {
    const cell = cellOf(t, o);
    if (cell === null) continue;
    const z = mergeAt(t, cell) ?? single(cell);
    let otherW = 0;
    for (let c = z.c0; c < z.c1; c++) otherW += width(c);
    let otherH = 0;
    for (let r = z.r0; r < z.r1; r++) otherH += height(r);
    // OH67 (relecture, tour 2) : la marge de la case (ancre), comme `cellInnerBox` ; sans marge : 2 × TABLE_PADDING.
    const ins = cellInset(t, cell);
    cols[z.c1] = Math.max(cols[z.c1] ?? 0, o.w + ins.left + TABLE_PADDING - otherW);
    rows[z.r1] = Math.max(rows[z.r1] ?? 0, o.h + ins.top + insetBottom(ins.top) - otherH);
  }
  return { rows, cols };
}

/** D13 : bordure prise à ± 6 px écran ; poignée tactile de 44 px (D-DS3) ; pas du clavier (H12). */
export const EDGE_SLOP_PX = 6;
export const GRIP_PX = 44;
export const SIZE_STEP = 8;

export interface EdgeHit { readonly axis: "col" | "row"; readonly index: number }

/** Bord droit d'une colonne ou bas d'une ligne à ± `tol` du point local (colonnes d'abord) ; le bord gauche et le bord
 *  haut du tableau (0) ne se tirent pas. */
export function edgeAt(t: TableData, lx: number, ly: number, tol: number): EdgeHit | null {
  const w = sum(t.cols.map((c) => c.width));
  const h = sum(t.rows.map((r) => r.height));
  if (!(lx >= -tol && ly >= -tol && lx <= w + tol && ly <= h + tol)) return null;
  let acc = 0;
  for (let i = 0; i < t.cols.length; i++) {
    acc += t.cols[i]?.width ?? 0;
    if (Math.abs(lx - acc) <= tol && ly >= 0 && ly <= h) return { axis: "col", index: i };
  }
  acc = 0;
  for (let i = 0; i < t.rows.length; i++) {
    acc += t.rows[i]?.height ?? 0;
    if (Math.abs(ly - acc) <= tol && lx >= 0 && lx <= w) return { axis: "row", index: i };
  }
  return null;
}

/** Échelle d'une matrice (longueur de l'image du vecteur x) ; 1 si nulle. */
export const scaleOf = (m: Matrix): number => Math.hypot(m[0], m[1]) || 1;

/** Bordure du tableau le plus haut à ± `tolPx` px écran de (x, y) monde (D13), au zoom `zoom`. */
export function tableEdgeAt(
  doc: Pick<CoreDocument, "elementIdsOfKind" | "element">,
  page: string,
  x: number,
  y: number,
  tolPx: number,
  zoom: number,
): { readonly id: string; readonly transform: Matrix; readonly table: TableData; readonly edge: EdgeHit } | null {
  const ids = doc.elementIdsOfKind(page, "table");
  for (let i = ids.length - 1; i >= 0; i--) {
    const el = doc.element(ids[i] ?? "");
    if (el?.kind !== "table") continue;
    const inv = invertMatrix(el.transform);
    if (inv === null) continue;
    const [lx, ly] = applyMatrix(inv, x, y);
    const edge = edgeAt(el.table, lx, ly, tolPx / (zoom * scaleOf(el.transform)));
    if (edge !== null) return { id: el.id, transform: el.transform, table: el.table, edge };
    // Un tableau plus haut qui contient le point le couvre : les bordures de ceux du dessous ne se prennent pas à travers.
    if (lx >= 0 && ly >= 0 && lx <= sum(el.table.cols.map((c) => c.width)) && ly <= sum(el.table.rows.map((r) => r.height))) return null;
  }
  return null;
}

/** Poignée de taille de la case active (D13), repère local : milieu du bord droit (colonne) et du bord bas (ligne) de sa
 *  zone ; `index` = dernière colonne ou dernière ligne de la zone. */
export interface Grip { readonly kind: "col" | "row"; readonly x: number; readonly y: number; readonly index: number }
export function cellGrips(t: TableData, c: Cell): Grip[] {
  const r = cellRect(t, c);
  const z = mergeAt(t, c) ?? single(c);
  return [
    { kind: "col", x: r.x1, y: (r.y0 + r.y1) / 2, index: z.c1 },
    { kind: "row", x: (r.x0 + r.x1) / 2, y: r.y1, index: z.r1 },
  ];
}

/** C4 (D34) : boîte monde de ce qu'un objet demande à sa case, seule mesure de la taille exigée par un objet logé (pose,
 *  sortie D11, ajuster au contenu : `linkedBoxes` et `cell-drop`). Un seul texte : de son bord gauche au bout de sa
 *  ligne mise en lignes la plus longue (`layoutRich` à `boxWidth`, décalée de `lineShift` comme au dessin), sur la
 *  hauteur de sa boîte, passé par sa matrice ; la boîte d'un clic (600 de large) n'impose rien. Sinon : `bounds`. */
export function contentBounds(doc: Pick<CoreDocument, "element" | "bounds">, ids: readonly string[], measure: Measure, boxWidth?: number): Bounds | null {
  const v = ids.length === 1 && ids[0] !== undefined ? doc.element(ids[0]) : null;
  if (v?.kind !== "text") return doc.bounds(ids);
  const t = v.text;
  const bw = boxWidth ?? t.boxWidth;
  const align = textAlignOf(v.look);
  let w = 0;
  // OG91 : mêmes lignes qu'au dessin (espacement, justifié : la ligne étirée va jusqu'à `bw`).
  for (const line of layoutRich(t.spans, { size: t.size }, bw, measure, spacingOf(v.look), align)) if (line.segments.length > 0) w = Math.max(w, lineShift(line, bw, align) + lineEnd(line));
  return transformBounds(v.transform, { x0: 0, y0: 0, x1: w, y1: t.boxHeight });
}


/** OJ1 : `SetTableLineSizes` de la case d'un texte logé `el` dont le texte devient `text` (édition), ou null : la colonne
 *  et la ligne grandissent jusqu'à la taille exigée (mode agrandir, comme la pose) ; la ligne redescend à sa taille exigée
 *  si elle valait celle de l'ancien texte (± 0,5, D11) : une hauteur réglée à la main ne baisse jamais. Mode rétrécir,
 *  texte non logé, tableau ou case absents, rien à changer : null. */
export function editedCellSizes(doc: Pick<CoreDocument, "elementIds" | "element" | "bounds">, page: string, el: TextElement, text: TextData, measure: Measure): Command | null {
  const link = el.cell;
  if (link === undefined) return null;
  const tv = doc.element(link[0]);
  if (tv?.kind !== "table" || tv.table.fit === "shrink") return null;
  const inv = invertMatrix(tv.transform);
  const t = tv.table;
  const r = t.rows.findIndex((x) => x.id === link[1]);
  const k = t.cols.findIndex((x) => x.id === link[2]);
  const row = t.rows[r];
  const col = t.cols[k];
  // Case fusionnée : hors de cette retouche, comme avant OJ1 (l'exigence d'une zone se compare à la hauteur réelle de
  // ses lignes du haut, que `requiredSizes` ne lit pas ; trois relectures sans forme sûre).
  if (inv === null || row === undefined || col === undefined || mergeAt(t, { row: r, col: k }) !== null) return null;
  // Relecture : chaque objet logé compte depuis le coin intérieur de sa case, pas seulement par sa taille : un objet posé
  // sous un autre (pose de plusieurs objets, déplacement dans sa case) exige aussi son décalage.
  const boxOf = (v: ElementView): LinkedBox | null => {
    const c = v.cell === undefined ? null : cellOf(t, { row: v.cell[1], col: v.cell[2] });
    const b = contentBounds({ element: (id) => (id === v.id ? v : doc.element(id)), bounds: (ids) => doc.bounds(ids) }, [v.id], measure);
    const l = b === null ? null : transformBounds(inv, b);
    if (v.cell === undefined || c === null || l === null) return null;
    const inner = cellInnerBox(t, c);
    return { row: v.cell[1], col: v.cell[2], w: l.x1 - Math.min(l.x0, inner.x), h: l.y1 - Math.min(l.y0, inner.y) };
  };
  const before = boxOf(el);
  // Texte vidé : `SetText` le supprime ; la case revient à la taille exigée sans lui (D11).
  const after = text.content === "" ? null : boxOf({ ...el, text });
  if (before === null || (after === null && text.content !== "")) return null;
  const others = linkedIn(doc, page, tv.id, [el.id]).flatMap((v) => {
    const o = boxOf(v);
    return o === null ? [] : [o];
  });
  const mine = after === null ? others : [...others, after];
  const widths = t.cols.map((c) => c.width);
  const now = requiredSizes(t, mine, widths, measure);
  const needW = now.cols[k] ?? 0;
  const cols: [string, number][] = needW > col.width ? [[col.id, needW]] : [];
  // Colonne élargie : ses textes se replient moins ; la hauteur exigée se relit à la nouvelle largeur.
  const needH = (cols.length === 0 ? now : requiredSizes(t, mine, widths.map((w, i) => (i === k ? needW : w)), measure)).rows[r] ?? 0;
  const was = requiredSizes(t, [...others, before], widths, measure).rows[r] ?? 0;
  const rows: [string, number][] = needH > row.height || (needH < row.height && Math.abs(row.height - was) <= 0.5) ? [[row.id, needH]] : [];
  return cols.length + rows.length === 0 ? null : { type: "SetTableLineSizes", id: tv.id, cols, rows };
}

/** Boîtes locales des objets logés dans `table` (D34), hors `skip` : rectangle englobant, dans le repère du tableau, des
 *  quatre coins de leur boîte monde demandée (`contentBounds`). Lue au geste seulement (jamais par image). */
export function linkedBoxes(
  doc: Pick<CoreDocument, "elementIds" | "element" | "bounds">,
  page: string,
  table: { readonly id: string; readonly transform: Matrix },
  measure: Measure,
  skip: readonly string[] = [],
): LinkedBox[] {
  const inv = invertMatrix(table.transform);
  if (inv === null) return [];
  return linkedIn(doc, page, table.id, skip).flatMap((v) => {
    const cell = v.cell;
    const b = contentBounds(doc, [v.id], measure);
    if (cell === undefined || b === null) return [];
    const l = transformBounds(inv, b);
    return [{ row: cell[1], col: cell[2], w: l.x1 - l.x0, h: l.y1 - l.y0 }];
  });
}

/** Double appui (D14, H15) : 300 ms entre deux appuis, 8 px écran ; largeur ajustée bornée (H16). */
export const DOUBLE_TAP_MS = 300;
export const DOUBLE_TAP_PX = 8;
export const FIT_MAX_WIDTH = 4 * TABLE_COL_WIDTH;
/** Largeur « sans retour » pour la largeur naturelle. */
const NO_WRAP = 1e9;

/** Largeur naturelle d'une colonne (D14) : ligne de texte la plus longue sans retour automatique, sur les ancres d'une
 *  seule colonne (une zone de plusieurs colonnes et une cellule couverte sont ignorées), plus sa marge gauche (OH67,
 *  `cellInset`) et TABLE_PADDING à droite. */
export function naturalWidth(t: TableData, col: number, measure: Measure): number {
  const k = t.cols[col];
  if (k === undefined) return 2 * TABLE_PADDING;
  const zones = mergeRanges(t);
  let w = TABLE_PADDING;
  t.rows.forEach((_, i) => {
    const z = zones.find((x) => inRange(x, { row: i, col }));
    if (z !== undefined && (z.c0 !== z.c1 || z.r0 !== i)) return;
    const left = cellInset(t, { row: i, col }).left;
    for (const line of layoutRich(shownSpans(t, { row: i, col }), { size: t.size }, NO_WRAP, measure)) {
      const last = line.segments[line.segments.length - 1];
      if (last !== undefined) w = Math.max(w, left + last.x + last.width);
    }
  });
  return w + TABLE_PADDING;
}

export const REORDER_REFUSED = "Une cellule fusionnée empêche ce déplacement.";

/** D18 : bloc `a..b` remis au rang `to` de la liste privée du bloc (0 ≤ to ≤ n − taille), ordre des autres gardé. */
export function movedOrder(ids: readonly string[], a: number, b: number, to: number): string[] {
  const block = ids.slice(a, b + 1);
  const rest = [...ids.slice(0, a), ...ids.slice(b + 1)];
  const at = Math.max(0, Math.min(to, rest.length));
  return [...rest.slice(0, at), ...block, ...rest.slice(at)];
}

/** Rang `to` de `movedOrder` pour une arrivée sur la ligne `k` : avant elle si elle précède le bloc, après elle sinon. */
export function destOf(a: number, b: number, k: number): number {
  return k < a ? k : k > b ? k - (b - a) : a;
}

/** D18 : chaque zone reste entière et dans son ordre (même règle que `cmd_reorder_table_lines`). */
export function keepsMerges(t: TableData, axis: TableAxis, order: readonly string[]): boolean {
  const ids = (axis === "row" ? t.rows : t.cols).map((l) => l.id);
  const pos = new Map(order.map((x, i) => [x, i]));
  return mergeRanges(t).every((z) => {
    const [a, b] = axis === "row" ? [z.r0, z.r1] : [z.c0, z.c1];
    const first = pos.get(ids[a] ?? "") ?? -1;
    for (let k = a; k <= b; k++) if (pos.get(ids[k] ?? "") !== first + (k - a)) return false;
    return true;
  });
}

/** Poignées de déplacement (D18, DS8), repère local : à `off` unités à gauche du tableau au milieu du bloc de lignes,
 *  au-dessus du tableau au milieu du bloc de colonnes. */
export interface MoveGrip { readonly kind: "row-move" | "col-move"; readonly x: number; readonly y: number }
export function moveGrips(t: TableData, span: Range, off: number): MoveGrip[] {
  const r = rangeRect(t, span);
  return [
    { kind: "row-move", x: -off, y: (r.y0 + r.y1) / 2 },
    { kind: "col-move", x: (r.x0 + r.x1) / 2, y: -off },
  ];
}

/** Bande sous `v` (repère local), bornée à 0..n − 1 (le doigt peut sortir du tableau). */
export function lineAt(sizes: readonly number[], v: number): number {
  let acc = 0;
  for (let i = 0; i < sizes.length; i++) {
    acc += sizes[i] ?? 0;
    if (v < acc) return i;
  }
  return Math.max(0, sizes.length - 1);
}

export const SORT_REFUSED = "Le tri ne passe pas sur une cellule fusionnée sur plusieurs lignes.";
const SORT = new Intl.Collator("fr", { numeric: true, sensitivity: "base" });
/** DS9 (C4) : nombre écrit à la française : signe moins ou U+2212, chiffres groupés par trois (espace, U+00A0 ou
 *  U+202F) ou d'un bloc, virgule décimale. */
const FR_NUMBER = /^[-\u2212]?(?:\d{1,3}(?:[ \u00a0\u202f]\d{3})+|\d+)(?:,\d+)?$/;

/** Valeur d'un nombre français (DS9, C4) ; null si `s` n'en est pas un. */
export function frenchNumber(s: string): number | null {
  if (!FR_NUMBER.test(s)) return null;
  return Number(s.replace(/[ \u00a0\u202f]/g, "").replace("\u2212", "-").replace(",", "."));
}

/** D20, DS9 : ordre des lignes trié selon la colonne `col` (texte de l'ancre si la case est couverte) ; vides en
 *  dernier dans les deux sens, tri stable, ligne d'en-tête gardée en tête ; une zone sur plusieurs lignes : null.
 *  Toutes les cases non vides du corps sont des nombres français : leurs valeurs ; sinon le collateur (C4). */
export function sortedRows(t: TableData, col: number, dir: "asc" | "desc"): string[] | null {
  if (mergeRanges(t).some((z) => z.r1 > z.r0)) return null;
  const head = t.header === true ? t.rows.slice(0, 1) : [];
  const body = t.rows.slice(head.length).map((r, j) => {
    const i = j + head.length;
    const a = anchorOf(t, { row: i, col });
    const text = cellContent(t, t.rows[a.row]?.id ?? "", t.cols[a.col]?.id ?? "").text.trim();
    return { id: r.id, i, text, n: frenchNumber(text) };
  });
  const numeric = body.every((b) => b.text === "" || b.n !== null);
  body.sort((x, y) => {
    if (x.text === "" || y.text === "") return x.text === y.text ? x.i - y.i : x.text === "" ? 1 : -1;
    const c = numeric ? Math.sign((x.n ?? 0) - (y.n ?? 0)) : SORT.compare(x.text, y.text);
    return c !== 0 ? (dir === "asc" ? c : -c) : x.i - y.i;
  });
  return [...head.map((r) => r.id), ...body.map((b) => b.id)];
}

const label = (s: string): string => s.trim().toLocaleLowerCase("fr");

/** D21, DS5 : la case `cell` accepte-t-elle l'étiquette `text` (null : pas un seul texte) ? Colonne sans liste : tout ;
 *  case d'en-tête d'une colonne à liste : rien ; sinon le libellé, sans casse ni blancs de bord, doit être dans la liste. */
export function acceptsDrop(t: TableData, cell: Cell, text: string | null): boolean {
  const list = t.cols[cell.col]?.accept;
  if (list === undefined || list.length === 0) return true;
  if (t.header === true && cell.row === 0) return false;
  return text !== null && list.some((x) => label(x) === label(text));
}

/** Champ « Accepte » (DS5) : libellés séparés par virgule, point-virgule ou retour ; nettoyés, sans doublon, 64 au plus. */
export function parseLabels(s: string): string[] {
  const out: string[] = [];
  for (const raw of s.split(/[,;\n]/)) {
    const x = raw.trim();
    if (x !== "" && !out.some((o) => label(o) === label(x)) && out.length < 64) out.push(x);
  }
  return out;
}
