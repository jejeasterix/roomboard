/**
 * Flux BoardList (C13, DA2 ; OF13, cadrage platform-feuilles D6) : codage et décodage du flux plat que le module `formats`
 * lit et écrit, et ses bornes. Feuille : n'importe que des types de `core/api`, aucun DOM. Lue par la page
 * (`app/board-io.ts`, qui réexporte tout), le Worker ZIP (`zip-worker.ts`) et le lecteur `.olf` (`olf-read.ts`).
 * Table des codes : `docs/plans/usage-c13-lot1-svg-iwb-ubz-PLAN.md`, « Table des codes du flux BoardList ».
 */
import type { CellInset, CurtainView, Gradient, GridKind, GridLevel, GridView, Matrix, ShapeKind, SpotlightView, TextSpan } from "../core/api";

/** `BoardError::TooBig` (`board.rs`). */
export const BOARD_OBJECTS_MESSAGE = "fichier de tableau trop gros (plus de 100 000 éléments)";
/** `BoardError::TooManyPages` (`board.rs`), à l'écriture d'une copie. */
export const BOARD_PAGES_MESSAGE = "fichier de tableau trop gros (plus de 500 pages)";
/** D16 : borne par fichier (`.ubz` : toutes pages ensemble). */
export const BOARD_MAX_OBJECTS = 100_000;
/** Libellés (singulier, pluriel) des objets illisibles, que la page et le lecteur Rust écrivent à l'identique. */
export const SKIPPED_LABEL = ["élément illisible ignoré", "éléments illisibles ignorés"] as const;
/** Même borne que `MAX_GROUP_DEPTH` de `board::parse` (board.rs). */
export const MAX_GROUP_DEPTH = 256;
export const BOARD_OP = { page: 1, background: 2, shape: 3, stroke: 4, text: 5, image: 6, groupBegin: 7, groupEnd: 8, grid: 9, pageFormat: 10, polygon: 11, align: 12, backdrop: 13, spacing: 14, curtain: 16, spotlight: 17 } as const;
/** OG91 (D23) : domaines de l'interligne et des espaces du flux, en millièmes entiers (`LINE_HEIGHT_MIN`, `LINE_HEIGHT_MAX`,
 *  `LINE_HEIGHT_NEUTRAL`, `SPACE_MAX` de `core/look.ts` × 1000, recopiés : cette feuille n'importe que des types ; mêmes
 *  bornes que `board.rs`). Hors domaine : champ omis, jamais une erreur. */
export const SPACING_MILLI = { lineMin: 500, lineMax: 4000, lineNeutral: 1250, spaceMax: 10000 } as const;
/** OG91 (D23) : valeur du flux en millièmes ; absente, non finie ou hors [min ; max] : le neutre. */
function milli(v: number | undefined, min: number, max: number, neutral: number): number {
  const m = v === undefined || !Number.isFinite(v) ? neutral : Math.round(v * 1000);
  return m >= min && m <= max ? m : neutral;
}
/** OG70 : types et traits de grille du flux, par code (`GridKind`, `GridLine` de board.rs) ; bornes de `SetGrid`
 *  (`MAX_GRID_LEVELS`, épaisseur de 1 à 8 de `core/api`), recopiées : cette feuille n'importe que des types. */
const GRID_FLOW_KINDS = ["squares", "lines", "dots"] as const satisfies readonly GridKind[];
const GRID_FLOW_LINES = ["solid", "dashed", "dotted"] as const;
const MAX_GRID_LEVELS = 16;
export const BOARD_BAD_LIST_PREFIX = "liste de tableau invalide : ";
/** Formes du flux : le losange (OG12 lot 2a) n'y entre pas, il s'exporte en polyligne fermée (`roomboard-formats` a son
 *  propre `ShapeKind`, board.rs). */
export type BoardShape = Exclude<ShapeKind, "diamond">;
/** Code de chaque forme dans le flux ; `satisfies` oblige à en donner un à chaque `BoardShape`. */
const SHAPE_CODE = { rect: 0, ellipse: 1, line: 2, arrow: 3 } satisfies Record<BoardShape, number>;
const SHAPES = (Object.keys(SHAPE_CODE) as BoardShape[]).sort((a, b) => SHAPE_CODE[a] - SHAPE_CODE[b]);
/** OG89 (D11) : code de forme du rectangle arrondi (`round: true` sur un `rect`). */
const ROUND_RECT = 4;
export const MAX_POINTS = 1_000_000;
export const MAX_SPANS = 10_000;
const MAX_INDEX = 16_777_216;
/** OH67 (D17, D31, DA2) : code du tableau dans le flux, page seulement ; `board.rs` ne le lit ni ne l'écrit, et aucun
 *  flux qui le contient ne part vers Rust (l'export ne produit jamais de tableau). */
export const BOARD_TABLE_OP = 15;
/** OH68 (D26, DA2) : suffixe dégradé d'une forme (code 3) ou d'un polygone (code 11), page seulement : `board.rs` ne le voit
 *  jamais à l'export (l'export n'émet jamais 18 ; 16 et 17 sont le rideau et le projecteur d'OH13) ; OI63, OI74 : le lecteur SMART
 *  de `board.rs` l'écrit après une forme ou un polygone (`path`, `ellipse`, `polygon`), repère du tableau. `18, kind 0|1, m×6, x0, y0, r0, x1, y1, r1, n (2..32), (offset, r, g, b)×n`. */
export const BOARD_GRADIENT_OP = 18;
/** OS5 (R5-3) : `19, opacité (1..99, en pourcentage)` devant une forme, un trait, un polygone ou une image ; écrit par les
 *  lecteurs SVG de `board.rs`, jamais par `encodeBoardList`. */
export const BOARD_OPACITY_OP = 19;
/** `TABLE_MAX_LINES` de `core/api`, recopié : cette feuille n'importe que des types. */
const TABLE_FLOW_LINES = 64;
/** OH67 : zone fusionnée en rangs ; même forme que `GridMerge` (`html-table.ts:17`), écrite ici (feuille). */
export interface BoardTableMerge { readonly row: number; readonly col: number; readonly rows: number; readonly cols: number }
/** OH67 : case d'ancre non vide (texte ou fond) ; `ha`, `va` absents : gauche, haut. */
export interface BoardTableCell { readonly row: number; readonly col: number; readonly spans: readonly TextSpan[]; readonly fill: string | null; readonly ha?: "center" | "right"; readonly va?: "middle" | "bottom" }
/** OH67 (DA2) : tableau reconnu d'un PDF ; coin haut gauche par `m`, largeurs, hauteurs et épaisseur en unités de page.
 *  T13 : `inset` = marge gauche et haute du texte de toutes les cases (unités de page) ; absente : TABLE_PADDING. */
export interface BoardTableObject { readonly kind: "table"; readonly m: Matrix; readonly cols: readonly number[]; readonly rows: readonly number[]; readonly color: string; readonly width: number; readonly size: number; readonly merges: readonly BoardTableMerge[]; readonly cells: readonly BoardTableCell[]; readonly inset?: CellInset }

export type BoardObject =
  | BoardTableObject
  | { readonly kind: "shape"; readonly shape: BoardShape; readonly m: Matrix; readonly x0: number; readonly y0: number; readonly x1: number; readonly y1: number; readonly color: string; readonly width: number; readonly fill: string | null; /** OG89 (D11) : coins arrondis, `rect` seulement ; jamais `false`. */ readonly round?: true; /** OH68 (D26) : dégradé, repère du flux (`m` vers le tableau). */ readonly gradient?: Gradient }
  | { readonly kind: "stroke"; readonly m: Matrix; readonly color: string; readonly width: number; readonly points: readonly number[] }
  /** OG89 (D5) : polygone, x, y à plat, 3 sommets au moins, premier non répété. */
  | { readonly kind: "polygon"; readonly m: Matrix; readonly color: string; readonly width: number; readonly fill: string | null; readonly points: readonly number[]; /** OH68 (D26) : dégradé, repère du flux. */ readonly gradient?: Gradient }
  | { readonly kind: "text"; readonly m: Matrix; readonly x: number; readonly y: number; readonly boxWidth: number; readonly boxHeight: number; readonly size: number; readonly color: string; readonly spans: readonly TextSpan[]; /** OG89 (D10), OG91 (D23) : absent = neutre. */ readonly align?: "center" | "right" | "justify"; /** OG91 (D23) : multiples de la taille ; absents = neutres (interligne 1,25, espaces 0). */ readonly lineHeight?: number; readonly spaceBefore?: number; readonly spaceAfter?: number }
  | { readonly kind: "image"; readonly m: Matrix; readonly x: number; readonly y: number; readonly w: number; readonly h: number; readonly path: string }
  | { readonly kind: "group"; readonly children: readonly BoardObject[] };
/** OS5 (R5-3) : objet lu avec son opacité, 1 à 99 (`LookPatch.opacity`) ; absente : opaque. */
export type FadedObject = BoardObject & { readonly opacity?: number };

export interface BoardListPage {
  readonly background: string | null;
  /** OG70 : grille de la page (`.flipchart`), posée par `SetGrid` ; absente des autres formats. */
  readonly grid?: GridView;
  /** OG89 (D12) : page portrait ; absent = paysage (jamais `false`). */
  readonly portrait?: true;
  /** OH72 : page 4:3 (1 920 × 1 440, page SMART) ; jamais avec `portrait`, jamais `false`. */
  readonly fourThree?: true;
  /** OG93 : fond image, chemin dans l'archive (posé par `SetBackdrop`) ; absent = aucun. */
  readonly backdrop?: string;
  /** OH13 (DA-4) : rideau lu (`.flipchart`, `.iwb`, `.ubz`), posé par `SetCurtain` ; jamais écrit à l'export (#14). */
  readonly curtain?: CurtainView;
  /** OH13 (DA-4) : projecteur lu (`.flipchart`), posé par `SetSpotlight` ; jamais écrit à l'export. */
  readonly spotlight?: SpotlightView;
  readonly objects: readonly BoardObject[];
}
export interface BoardListData {
  readonly ops: Float32Array;
  readonly texts: string[];
}

const bad = (m: string): Error => new Error(`${BOARD_BAD_LIST_PREFIX}${m}`);
const hex2 = (v: number): string => v.toString(16).padStart(2, "0");
export const hexOf = (r: number, g: number, b: number): string => `#${hex2(r)}${hex2(g)}${hex2(b)}`;
/** `#rrggbb` (une couleur du cœur) ; toute autre forme : noir. */
export function rgbOf(color: string): [number, number, number] {
  const m = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})/i.exec(color);
  return m === null ? [0, 0, 0] : [parseInt(m[1]!, 16), parseInt(m[2]!, 16), parseInt(m[3]!, 16)];
}

class Cursor {
  i = 0;
  constructor(
    private readonly v: ArrayLike<number>,
    private readonly texts: readonly string[],
  ) {}
  done(): boolean {
    return this.i >= this.v.length;
  }
  /** Consomme le nombre suivant s'il vaut exactement `code` (format de page, suffixe d'alignement : DA1). */
  take(code: number): boolean {
    if (this.v[this.i] !== code) return false;
    this.i++;
    return true;
  }
  num(): number {
    if (this.i >= this.v.length) throw bad(`flux coupé à ${this.i}`);
    const x = this.v[this.i++]!;
    if (!Number.isFinite(x)) throw bad(`nombre non fini à ${this.i - 1}`);
    return x;
  }
  int(max: number): number {
    const x = this.num();
    if (x < 0 || !Number.isInteger(x) || x > max) throw bad(`entier de 0 à ${max} attendu à ${this.i - 1}`);
    return x;
  }
  mat(): Matrix {
    return [this.num(), this.num(), this.num(), this.num(), this.num(), this.num()];
  }
  rgb(): string {
    return hexOf(this.int(255), this.int(255), this.int(255));
  }
  /** −1, −1, −1 : absente. */
  optRgb(): string | undefined {
    if ((this.v[this.i] ?? 0) < 0) {
      this.absent();
      this.absent();
      this.absent();
      return undefined;
    }
    return this.rgb();
  }
  /** Marque d'absence : exactement −1 (`absent()` de `board::parse`). */
  private absent(): void {
    const x = this.num();
    if (x !== -1) throw bad(`marque d'absence −1 attendue à ${this.i - 1}, lu ${x}`);
  }
  text(): string {
    const k = this.int(MAX_INDEX);
    const t = this.texts[k];
    if (t === undefined) throw bad(`texte ${k} absent`);
    return t;
  }
  /** −1 : absent. */
  optText(): string | undefined {
    if ((this.v[this.i] ?? 0) < 0) {
      this.absent();
      return undefined;
    }
    return this.text();
  }
  fill(): string | null {
    if (this.int(1) === 1) return this.rgb();
    this.num();
    this.num();
    this.num();
    return null;
  }
  /** OH68 (D26) : corps du suffixe 18, après le code. */
  gradient(): Gradient {
    const kind = this.int(1) === 1 ? "radial" : "linear";
    const m = this.mat();
    const x0 = this.num(), y0 = this.num(), r0 = this.num(), x1 = this.num(), y1 = this.num(), r1 = this.num();
    const at = this.i;
    const n = this.int(32);
    if (n < 2) throw bad(`dégradé de ${n} arrêt à ${at} (2 au moins)`);
    const stops: { offset: number; color: string }[] = [];
    for (let k = 0; k < n; k++) {
      const offset = this.num();
      stops.push({ offset, color: this.rgb() });
    }
    return { kind, m, x0, y0, r0, x1, y1, r1, stops };
  }
  shape(): BoardObject {
    const k = this.int(4);
    const m = this.mat();
    const x0 = this.num();
    const y0 = this.num();
    const x1 = this.num();
    const y1 = this.num();
    const color = this.rgb();
    const width = this.num();
    const fill = this.fill();
    const gradient = this.take(BOARD_GRADIENT_OP) ? this.gradient() : undefined;
    return { kind: "shape", shape: k === ROUND_RECT ? "rect" : SHAPES[k]!, m, x0, y0, x1, y1, color, width, fill, ...(k === ROUND_RECT ? { round: true as const } : {}), ...(gradient ? { gradient } : {}) };
  }
  polygon(): BoardObject {
    const at = this.i;
    const m = this.mat();
    const color = this.rgb();
    const width = this.num();
    const fill = this.fill();
    const n = this.int(MAX_POINTS);
    if (n < 3) throw bad(`polygone de ${n} sommets à ${at} (3 au moins)`);
    const points: number[] = [];
    for (let k = 0; k < 2 * n; k++) points.push(this.num());
    const gradient = this.take(BOARD_GRADIENT_OP) ? this.gradient() : undefined;
    return { kind: "polygon", m, color, width, fill, points, ...(gradient ? { gradient } : {}) };
  }
  stroke(): BoardObject {
    const m = this.mat();
    const color = this.rgb();
    const width = this.num();
    const n = this.int(MAX_POINTS);
    const points: number[] = [];
    for (let k = 0; k < 3 * n; k++) points.push(this.num());
    return { kind: "stroke", m, color, width, points };
  }
  textObject(): BoardObject {
    const m = this.mat();
    const x = this.num();
    const y = this.num();
    const boxWidth = this.num();
    const boxHeight = this.num();
    const size = this.num();
    const color = this.rgb();
    const n = this.int(MAX_SPANS);
    const spans: TextSpan[] = [];
    for (let k = 0; k < n; k++) {
      const text = this.text();
      const flags = this.int(7);
      const z = this.num();
      if (z < 0) throw bad(`taille de segment négative à ${this.i - 1}`);
      const c = this.optRgb();
      const font = this.optText();
      spans.push({
        text,
        attrs: {
          ...(flags & 1 ? { bold: true as const } : {}),
          ...(flags & 2 ? { italic: true as const } : {}),
          ...(flags & 4 ? { underline: true as const } : {}),
          ...(c !== undefined ? { color: c } : {}),
          ...(z > 0 ? { size: z } : {}),
          ...(font !== undefined ? { font } : {}),
        },
      });
    }
    let align: "center" | "right" | "justify" | undefined;
    if (this.take(BOARD_OP.align)) {
      const a = this.int(3);
      if (a === 0) throw bad(`alignement 0 refusé à ${this.i - 1}`);
      align = a === 1 ? "center" : a === 2 ? "right" : "justify";
    }
    // OG91 (D23) : trois entiers du flux, en millièmes (sinon « liste de tableau invalide ») ; hors domaine, champ omis.
    const spacing: { lineHeight?: number; spaceBefore?: number; spaceAfter?: number } = {};
    if (this.take(BOARD_OP.spacing)) {
      const line = this.int(MAX_INDEX);
      const before = this.int(MAX_INDEX);
      const after = this.int(MAX_INDEX);
      const { lineMin, lineMax, lineNeutral, spaceMax } = SPACING_MILLI;
      if (line >= lineMin && line <= lineMax && line !== lineNeutral) spacing.lineHeight = line / 1000;
      if (before >= 1 && before <= spaceMax) spacing.spaceBefore = before / 1000;
      if (after >= 1 && after <= spaceMax) spacing.spaceAfter = after / 1000;
    }
    return { kind: "text", m, x, y, boxWidth, boxHeight, size, color, spans, ...(align !== undefined ? { align } : {}), ...spacing };
  }
  bool(): boolean {
    return this.int(1) === 1;
  }
  /** OG70 : `9, visible, snap, above, n`, puis par niveau `type, pas x, pas y, origine x, y, r, g, b, trait, épaisseur,
   *  snap, visible` (règles de `board::grid`). */
  grid(): GridView {
    const visible = this.bool();
    const snap = this.bool();
    const above = this.bool();
    const n = this.int(MAX_GRID_LEVELS);
    const levels: GridLevel[] = [];
    for (let k = 0; k < n; k++) {
      const kind = GRID_FLOW_KINDS[this.int(2)]!;
      const spacingX = this.num();
      const spacingY = this.num();
      if (spacingX <= 0 || spacingY <= 0) throw bad(`pas de grille nul ou négatif à ${this.i - 1}`);
      const originX = this.num();
      const originY = this.num();
      const color = this.rgb();
      const line = GRID_FLOW_LINES[this.int(2)]!;
      const lineWidth = this.num();
      if (lineWidth < 1 || lineWidth > 8) throw bad(`épaisseur de grille hors de 1 à 8 à ${this.i - 1}`);
      levels.push({ kind, spacingX, spacingY, originX, originY, color, line, lineWidth, snap: this.bool(), visible: this.bool() });
    }
    return { visible, snap, above, levels };
  }
  image(): BoardObject {
    const m = this.mat();
    const x = this.num();
    const y = this.num();
    const w = this.num();
    const h = this.num();
    const path = this.text();
    return { kind: "image", m, x, y, w, h, path };
  }
}

const TABLE_HA = [undefined, "center", "right"] as const;
/** T13 : `MAX_INSET` du cœur (`table_look.rs`), recopié (feuille). */
const TABLE_INSET_MAX = 64;
const TABLE_VA = [undefined, "middle", "bottom"] as const;
/** OH67 (DA2) : `15, m×6, r, g, b, épaisseur, taille, nc, largeurs, nr, hauteurs, nf, fusions (ligne, colonne, lignes,
 *  colonnes), nk, cases (ligne, colonne, ha 0-2, va 0-2, aFond, r, g, b, n, segments), aMarge 0-1[, gauche, haut]` (T13 :
 *  marge ajoutée en fin, 0 à TABLE_INSET_MAX). Segments : forme du code 5,
 *  recopiée de `textObject` (D32 : la PR 120 change ce bloc ; à réunir une fois OG91 fusionné). */
function readTable(c: Cursor): BoardTableObject {
  const at = c.i;
  const m = c.mat();
  const color = c.rgb();
  const width = c.num();
  const size = c.num();
  const sizes = (): number[] => {
    const v: number[] = [];
    for (let k = 0, n = c.int(TABLE_FLOW_LINES); k < n; k++) v.push(c.num());
    return v;
  };
  const cols = sizes();
  const rows = sizes();
  const nc = cols.length;
  const nr = rows.length;
  if (nc === 0 || nr === 0) throw bad(`tableau sans ligne ou sans colonne à ${at}`);
  const merges: BoardTableMerge[] = [];
  for (let k = 0, n = c.int(nr * nc); k < n; k++) {
    const row = c.int(nr - 1);
    const col = c.int(nc - 1);
    const zr = c.int(nr - row);
    const zc = c.int(nc - col);
    if (zr === 0 || zc === 0) throw bad(`fusion vide à ${c.i - 1}`);
    merges.push({ row, col, rows: zr, cols: zc });
  }
  const cells: BoardTableCell[] = [];
  for (let k = 0, n = c.int(nr * nc); k < n; k++) {
    const row = c.int(nr - 1);
    const col = c.int(nc - 1);
    const ha = TABLE_HA[c.int(2)];
    const va = TABLE_VA[c.int(2)];
    const fill = c.fill();
    const spans: TextSpan[] = [];
    for (let j = 0, ns = c.int(MAX_SPANS); j < ns; j++) {
      const text = c.text();
      const flags = c.int(7);
      const z = c.num();
      if (z < 0) throw bad(`taille de segment négative à ${c.i - 1}`);
      const tint = c.optRgb();
      const font = c.optText();
      spans.push({
        text,
        attrs: {
          ...(flags & 1 ? { bold: true as const } : {}),
          ...(flags & 2 ? { italic: true as const } : {}),
          ...(flags & 4 ? { underline: true as const } : {}),
          ...(tint !== undefined ? { color: tint } : {}),
          ...(z > 0 ? { size: z } : {}),
          ...(font !== undefined ? { font } : {}),
        },
      });
    }
    cells.push({ row, col, spans, fill, ...(ha !== undefined ? { ha } : {}), ...(va !== undefined ? { va } : {}) });
  }
  if (c.int(1) === 0) return { kind: "table", m, cols, rows, color, width, size, merges, cells };
  const left = c.num();
  const top = c.num();
  if (!(left >= 0 && left <= TABLE_INSET_MAX && top >= 0 && top <= TABLE_INSET_MAX)) throw bad(`marge de tableau hors de 0 à ${TABLE_INSET_MAX} à ${c.i - 2}`);
  return { kind: "table", m, cols, rows, color, width, size, merges, cells, inset: { left, top } };
}

/** Page en cours de décodage (champs mutables de `BoardListPage`). */
type DraftPage = { background: string | null; portrait?: true; fourThree?: true; grid?: GridView; backdrop?: string; curtain?: CurtainView; spotlight?: SpotlightView; objects: BoardObject[] };

/** Flux contrôlé en entier ; tout défaut lève `liste de tableau invalide : …` (règles de `board::parse`), sauf le code 15
 *  (OH67, tableau), qui n'existe que côté page : Rust le refuse (`board.rs:839`, code lu de 0 à 13, puis `:918`). Le
 *  code est lu ici de 0 à 19 : pour 14, 18 ou 20 et plus, le message diffère de celui de Rust (« code inconnu 14 »,
 *  « entier de 0 à 19 attendu »). Plus de `budget` objets (feuilles) : lève `BOARD_OBJECTS_MESSAGE` dès le premier de trop. */
export function decodeBoardList(ops: ArrayLike<number>, texts: readonly string[], budget: number = Number.POSITIVE_INFINITY): BoardListPage[] {
  let leaves = 0;
  const c = new Cursor(ops, texts);
  const pages: DraftPage[] = [];
  const stack: BoardObject[][] = [];
  const push = (o: BoardObject): void => {
    // D16 : feuilles seules ; contrôlé à chaque objet, avant que le flux entier ne devienne des objets.
    if (o.kind !== "group" && ++leaves > budget) throw new Error(BOARD_OBJECTS_MESSAGE);
    const top = stack.at(-1);
    if (top !== undefined) {
      top.push(o);
      return;
    }
    const page = pages.at(-1);
    if (page === undefined) throw bad("élément avant la première page");
    page.objects.push(o);
  };
  while (!c.done()) {
    const at = c.i;
    const code = c.int(BOARD_OPACITY_OP);
    switch (code) {
      case BOARD_OP.page: {
        if (stack.length > 0) throw bad(`groupe ouvert à la page suivante (${at})`);
        const page: DraftPage = { background: null, objects: [] };
        if (c.take(BOARD_OP.pageFormat)) {
          const format = c.int(2);
          if (format === 1) page.portrait = true;
          else if (format === 2) page.fourThree = true;
          else throw bad(`format de page 0 refusé à ${c.i - 1}`);
        }
        pages.push(page);
        break;
      }
      case BOARD_OP.pageFormat:
        throw bad(`format de page ailleurs que juste après une page (${at})`);
      case BOARD_OP.polygon:
        push(c.polygon());
        break;
      case BOARD_OP.background: {
        const bg = c.rgb();
        const page = pages.at(-1);
        if (page === undefined) throw bad("fond avant la première page");
        page.background = bg;
        break;
      }
      case BOARD_OP.backdrop: {
        const path = c.text();
        const page = pages.at(-1);
        if (page === undefined) throw bad("fond image avant la première page");
        if (page.backdrop !== undefined) throw bad(`deux fonds image sur une page (${at})`);
        page.backdrop = path;
        break;
      }
      case BOARD_OP.grid: {
        const grid = c.grid();
        const page = pages.at(-1);
        if (page === undefined) throw bad("grille avant la première page");
        if (page.grid !== undefined) throw bad(`deuxième grille sur la page (${at})`);
        page.grid = grid;
        break;
      }
      // OH13 (DA-4) : mêmes règles que `board::parse` (board.rs) ; jamais écrits par `encodeBoardList` (#14).
      case BOARD_OP.curtain: {
        const mask = c.int(15);
        const e = [c.num(), c.num(), c.num(), c.num()];
        const edge = (k: number): number | null => ((mask >> k) & 1 ? e[k]! : null);
        const page = pages.at(-1);
        if (page === undefined) throw bad("rideau avant la première page");
        if (page.curtain !== undefined) throw bad(`deux rideaux sur une page (${at})`);
        page.curtain = { top: edge(0), bottom: edge(1), left: edge(2), right: edge(3) };
        break;
      }
      case BOARD_OP.spotlight: {
        const rect = c.int(1) === 1;
        const [x, y, w, h] = [c.num(), c.num(), c.num(), c.num()];
        const milli = c.int(1000);
        if (w <= 0 || h <= 0 || milli < 300) throw bad(`projecteur invalide à ${at}`);
        const page = pages.at(-1);
        if (page === undefined) throw bad("projecteur avant la première page");
        if (page.spotlight !== undefined) throw bad(`deux projecteurs sur une page (${at})`);
        page.spotlight = { shape: rect ? "rect" : "round", x, y, w, h, shade: milli / 1000 };
        break;
      }
      case BOARD_OP.shape:
        push(c.shape());
        break;
      case BOARD_OP.stroke:
        push(c.stroke());
        break;
      case BOARD_OP.text:
        push(c.textObject());
        break;
      case BOARD_OP.image:
        push(c.image());
        break;
      case BOARD_OP.groupBegin:
        if (pages.length === 0) throw bad("groupe avant la première page");
        if (stack.length >= MAX_GROUP_DEPTH) throw bad(`groupes imbriqués trop profonds (${at})`);
        stack.push([]);
        break;
      case BOARD_OP.groupEnd: {
        const children = stack.pop();
        if (children === undefined) throw bad(`fin de groupe sans début (${at})`);
        push({ kind: "group", children });
        break;
      }
      case BOARD_TABLE_OP:
        push(readTable(c));
        break;
      case BOARD_OPACITY_OP: {
        const opacity = c.int(99);
        if (opacity === 0) throw bad(`opacité nulle à ${at}`);
        const read = { [BOARD_OP.shape]: () => c.shape(), [BOARD_OP.stroke]: () => c.stroke(), [BOARD_OP.polygon]: () => c.polygon(), [BOARD_OP.image]: () => c.image() }[c.int(17)];
        if (read === undefined) throw bad(`opacité devant un autre élément à ${at}`);
        const o: FadedObject = { ...read(), opacity };
        push(o);
        break;
      }
      default:
        throw bad(`code inconnu ${code} à ${at}`);
    }
  }
  if (stack.length > 0) throw bad("groupe non fermé");
  return pages;
}

/** Flux d'un tableau à écrire ; textes internés à leur première apparition (règle de `board::encode`). */
export function encodeBoardList(pages: readonly BoardListPage[]): BoardListData {
  const ops: number[] = [];
  const texts: string[] = [];
  const index = new Map<string, number>();
  const text = (s: string): number => {
    let k = index.get(s);
    if (k === undefined) {
      k = texts.length;
      texts.push(s);
      index.set(s, k);
    }
    return k;
  };
  const rgb = (color: string): void => {
    const [r, g, b] = rgbOf(color);
    ops.push(r, g, b);
  };
  const mat = (m: Matrix): void => {
    ops.push(m[0], m[1], m[2], m[3], m[4], m[5]);
  };
  const fill = (f: string | null): void => {
    if (f === null) {
      ops.push(0, 0, 0, 0);
    } else {
      ops.push(1);
      rgb(f);
    }
  };
  /** OH68 (D26) : suffixe 18, écrit après le remplissage (forme) ou les sommets (polygone). */
  const gradient = (g: Gradient): void => {
    ops.push(BOARD_GRADIENT_OP, g.kind === "radial" ? 1 : 0, ...g.m, g.x0, g.y0, g.r0, g.x1, g.y1, g.r1, g.stops.length);
    for (const s of g.stops) {
      ops.push(s.offset);
      rgb(s.color);
    }
  };
  /** OH67 (DA2) : tableau, code 15 ; segments à la forme du code 5 (recopiée, D32). */
  const table = (o: BoardTableObject): void => {
    ops.push(BOARD_TABLE_OP);
    mat(o.m);
    rgb(o.color);
    ops.push(o.width, o.size, o.cols.length, ...o.cols, o.rows.length, ...o.rows, o.merges.length);
    for (const g of o.merges) ops.push(g.row, g.col, g.rows, g.cols);
    ops.push(o.cells.length);
    for (const c of o.cells) {
      ops.push(c.row, c.col, c.ha === "center" ? 1 : c.ha === "right" ? 2 : 0, c.va === "middle" ? 1 : c.va === "bottom" ? 2 : 0);
      fill(c.fill);
      ops.push(c.spans.length);
      for (const s of c.spans) {
        const t = text(s.text);
        const a = s.attrs;
        ops.push(t, (a.bold ? 1 : 0) + (a.italic ? 2 : 0) + (a.underline ? 4 : 0), a.size ?? 0);
        if (a.color === undefined) ops.push(-1, -1, -1);
        else rgb(a.color);
        ops.push(a.font === undefined ? -1 : text(a.font));
      }
    }
    if (o.inset === undefined) ops.push(0);
    else ops.push(1, o.inset.left, o.inset.top);
  };
  const obj = (o: BoardObject): void => {
    switch (o.kind) {
      case "table":
        table(o);
        return;
      case "shape":
        // OG12 lot 2a : un losange arrive ici déjà converti en polyligne fermée (L3) ; le type l'exclut (C4a).
        ops.push(BOARD_OP.shape, o.round === true && o.shape === "rect" ? ROUND_RECT : SHAPE_CODE[o.shape]);
        mat(o.m);
        ops.push(o.x0, o.y0, o.x1, o.y1);
        rgb(o.color);
        ops.push(o.width);
        fill(o.fill);
        if (o.gradient !== undefined) gradient(o.gradient);
        return;
      case "stroke":
        ops.push(BOARD_OP.stroke);
        mat(o.m);
        rgb(o.color);
        ops.push(o.width, o.points.length / 3);
        for (const v of o.points) ops.push(v);
        return;
      case "polygon":
        ops.push(BOARD_OP.polygon);
        mat(o.m);
        rgb(o.color);
        ops.push(o.width);
        fill(o.fill);
        ops.push(o.points.length / 2);
        for (const v of o.points) ops.push(v);
        if (o.gradient !== undefined) gradient(o.gradient);
        return;
      case "text":
        ops.push(BOARD_OP.text);
        mat(o.m);
        ops.push(o.x, o.y, o.boxWidth, o.boxHeight, o.size);
        rgb(o.color);
        ops.push(o.spans.length);
        for (const s of o.spans) {
          const t = text(s.text);
          const a = s.attrs;
          ops.push(t, (a.bold ? 1 : 0) + (a.italic ? 2 : 0) + (a.underline ? 4 : 0), a.size ?? 0);
          if (a.color === undefined) ops.push(-1, -1, -1);
          else rgb(a.color);
          ops.push(a.font === undefined ? -1 : text(a.font));
        }
        if (o.align === "center") ops.push(BOARD_OP.align, 1);
        else if (o.align === "right") ops.push(BOARD_OP.align, 2);
        else if (o.align === "justify") ops.push(BOARD_OP.align, 3);
        {
          // Comme board.rs : suffixe écrit seulement si une valeur du domaine diffère du neutre ; hors domaine → neutre.
          const { lineMin, lineMax, lineNeutral, spaceMax } = SPACING_MILLI;
          const line = milli(o.lineHeight, lineMin, lineMax, lineNeutral);
          const before = milli(o.spaceBefore, 0, spaceMax, 0);
          const after = milli(o.spaceAfter, 0, spaceMax, 0);
          if (line !== lineNeutral || before !== 0 || after !== 0) ops.push(BOARD_OP.spacing, line, before, after);
        }
        return;
      case "image": {
        ops.push(BOARD_OP.image);
        mat(o.m);
        const k = text(o.path);
        ops.push(o.x, o.y, o.w, o.h, k);
        return;
      }
      case "group":
        ops.push(BOARD_OP.groupBegin);
        for (const c of o.children) obj(c);
        ops.push(BOARD_OP.groupEnd);
        return;
    }
  };
  for (const p of pages) {
    ops.push(BOARD_OP.page);
    if (p.portrait === true) ops.push(BOARD_OP.pageFormat, 1);
    else if (p.fourThree === true) ops.push(BOARD_OP.pageFormat, 2);
    if (p.background !== null) {
      ops.push(BOARD_OP.background);
      rgb(p.background);
    }
    if (p.backdrop !== undefined) ops.push(BOARD_OP.backdrop, text(p.backdrop));
    if (p.grid !== undefined) {
      const g = p.grid;
      ops.push(BOARD_OP.grid, +g.visible, +g.snap, +g.above, g.levels.length);
      for (const l of g.levels) {
        ops.push(Math.max(0, GRID_FLOW_KINDS.indexOf(l.kind as never)), l.spacingX, l.spacingY, l.originX, l.originY);
        rgb(l.color);
        ops.push(Math.max(0, GRID_FLOW_LINES.indexOf(l.line as never)), l.lineWidth, +l.snap, +l.visible);
      }
    }
    for (const o of p.objects) obj(o);
  }
  return { ops: Float32Array.from(ops), texts };
}
