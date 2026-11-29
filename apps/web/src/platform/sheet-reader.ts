/**
 * Lecture d'un classeur hors de l'instance qui enregistre (C10b, F28, DAB4) : un Worker jetable par lecture charge sa
 * propre instance du module `formats`, lit le classeur (`SheetReader`, `bookOf`, OG92), répond `{ grid }` ou `{ error }`, puis
 * est arrêté — après la réponse, après `onerror` (échec de chargement du Worker), ou au bout de
 * `SHEET_WORKER_TIMEOUT_MS` sans réponse (classeur qui fait boucler ou réserver sans fin). Une panique Wasm
 * (`panic = abort` en wasm32) arrive dans le `catch` du Worker comme `WebAssembly.RuntimeError` (« unreachable ») et
 * revient en `WORKER_FAILED_MESSAGE` (`workerErrorMessage`) ; elle ne casse jamais l'instance de la page qui enregistre
 * le `.roomboard` (HR6). Le Worker est créé par
 * l'amorce (`main.ts`, PC20) : aucun test ne résout `sheet-worker.ts` ni `src/wasm-formats/`.
 */
import type { ImportedCellLook } from "../core/api";
import { validColor } from "../core/rich-text";
import type { GridMerge, TableGrid } from "./html-table";
import { runOnce, type WorkerLike } from "./one-shot-worker";

export type { WorkerLike } from "./one-shot-worker";

export const EMPTY_SHEET_MESSAGE = "le classeur est vide";
export const SHEET_TOO_BIG_MESSAGE = "classeur trop gros pour un import en valeurs";
export const WORKER_FAILED_MESSAGE = "lecture du classeur interrompue";
/** Début du message `SheetError::Unreadable` (`sheet.rs`), suivi du détail de `calamine`. */
export const UNREADABLE_SHEET_PREFIX = "classeur illisible : ";
/** Délai d'arrêt d'un Worker de lecture sans réponse (constat T13). */
export const SHEET_WORKER_TIMEOUT_MS = 60_000;

/** Message rendu par le Worker : un message de `SheetError` connu tel quel ; toute autre erreur (panique Wasm
 *  `RuntimeError` « unreachable », module absent, valeur quelconque) : `WORKER_FAILED_MESSAGE`. */
export function workerErrorMessage(err: unknown): string {
  const m = err instanceof Error ? err.message : typeof err === "string" ? err : null;
  if (m === null) return WORKER_FAILED_MESSAGE;
  return m === EMPTY_SHEET_MESSAGE || m === SHEET_TOO_BIG_MESSAGE || m.startsWith(UNREADABLE_SHEET_PREFIX) ? m : WORKER_FAILED_MESSAGE;
}

export interface SheetReader {
  read(file: Blob): Promise<TableGrid>;
}
/** Forme du lecteur généré par wasm-bindgen (`SheetReader` de `roomboard-formats-wasm`, T3). */
export interface SheetBinding {
  rows(): number;
  cols(): number;
  cells(): string[];
  merges(): Uint32Array;
  source_rows(): number;
  source_cols(): number;
  cut_cells(): boolean;
  free(): void;
  /** OG92 : feuilles gardées et feuille courante ; absents d'une liaison d'avant OG92 (une feuille, sans style). */
  count?(): number;
  select?(i: number): void;
  name?(): string;
  widths?(): Float64Array;
  looks?(): Uint32Array;
  source_sheets?(): number;
  cut_sheets?(): boolean;
}

/** OG92 : bit de présence d'une couleur dans `looks` (`LOOK_COLOR_SET` de `roomboard-formats-wasm`). */
export const LOOK_COLOR_SET = 0x0100_0000;
const hex = (v: number): string => `#${(v & 0xffffff).toString(16).padStart(6, "0")}`;

/** Styles en quadruplets `[rang, drapeaux, fond, couleur]` (drapeaux de `LOOK_FLAGS`, `wasm-core.ts`). */
function looksOf(flat: Uint32Array): ImportedCellLook[] {
  const out: ImportedCellLook[] = [];
  for (let i = 0; i + 3 < flat.length; i += 4) {
    const [at = 0, f = 0, fill = 0, color = 0] = [flat[i], flat[i + 1], flat[i + 2], flat[i + 3]];
    out.push({
      at,
      ...(f & 1 ? { bold: true } : {}),
      ...(f & 2 ? { italic: true } : {}),
      ...(f & 4 ? { underline: true } : {}),
      ...(f & 8 ? { ha: "center" as const } : f & 16 ? { ha: "right" as const } : {}),
      ...(fill & LOOK_COLOR_SET ? { fill: hex(fill) } : {}),
      ...(color & LOOK_COLOR_SET ? { color: hex(color) } : {}),
    });
  }
  return out;
}

/** Feuille courante avec son nom, ses largeurs et ses styles (OG92), champs vides omis. */
function sheetOf(r: SheetBinding): TableGrid {
  const name = r.name?.();
  const widths = Array.from(r.widths?.() ?? []);
  const looks = looksOf(r.looks?.() ?? new Uint32Array());
  return { ...gridOf(r), ...(name !== undefined ? { name } : {}), ...(widths.length > 0 ? { widths } : {}), ...(looks.length > 0 ? { looks } : {}) };
}

/** OG92 : classeur entier : la première feuille, qui porte les suivantes (`next`) et, si certaines restent non lues,
 *  le nombre de feuilles du fichier (`sourceSheets`). */
export function bookOf(r: SheetBinding): TableGrid {
  const n = r.count?.() ?? 1;
  const sheets = Array.from({ length: n }, (_, i) => {
    r.select?.(i);
    return sheetOf(r);
  });
  const [first = gridOf(r), ...next] = sheets;
  // Feuilles du fichier dites seulement si certaines restent non lues (au-delà de `MAX_SHEETS`).
  const source = r.cut_sheets?.() === true ? r.source_sheets?.() : undefined;
  return { ...first, ...(next.length > 0 ? { next } : {}), ...(source !== undefined ? { sourceSheets: source } : {}) };
}

/** Grille d'un lecteur ouvert ; fusions bout à bout en quadruplets `[ligne, colonne, lignes, colonnes]`. */
export function gridOf(r: SheetBinding): TableGrid {
  const flat = Array.from(r.merges());
  const merges: GridMerge[] = [];
  for (let i = 0; i + 3 < flat.length; i += 4) {
    merges.push({ row: flat[i] ?? 0, col: flat[i + 1] ?? 0, rows: flat[i + 2] ?? 1, cols: flat[i + 3] ?? 1 });
  }
  return { rows: r.rows(), cols: r.cols(), cells: r.cells(), merges, sourceRows: r.source_rows(), sourceCols: r.source_cols(), cutCells: r.cut_cells() };
}

const isCount = (v: unknown): v is number => typeof v === "number" && Number.isInteger(v) && v >= 0;

const optional = (v: unknown, ok: (x: unknown) => boolean): boolean => v === undefined || ok(v);
const isFlag = (v: unknown): boolean => v === undefined || v === true;
const isLook = (cells: number) => (v: unknown): boolean => {
  if (typeof v !== "object" || v === null) return false;
  const l = v as Record<string, unknown>;
  const color = (c: unknown): boolean => typeof c === "string" && validColor(c);
  return isCount(l["at"]) && (l["at"] as number) < cells && optional(l["fill"], color) && optional(l["color"], color) &&
    isFlag(l["bold"]) && isFlag(l["italic"]) && isFlag(l["underline"]) && optional(l["ha"], (h) => h === "center" || h === "right");
};

/** Réponse du Worker contrôlée (même prudence que `toTable`) ; OG92 : champs du classeur, `next` sur un seul niveau. */
export function isTableGrid(v: unknown, nested = false): v is TableGrid {
  if (typeof v !== "object" || v === null) return false;
  const g = v as Record<string, unknown>;
  const cells = g["cells"];
  const merges = g["merges"];
  const base =
    isCount(g["rows"]) && isCount(g["cols"]) && Array.isArray(cells) && cells.length === g["rows"] * g["cols"] &&
    cells.every((c) => typeof c === "string") && Array.isArray(merges) &&
    merges.every((m) => typeof m === "object" && m !== null && ["row", "col", "rows", "cols"].every((k) => isCount((m as Record<string, unknown>)[k]))) &&
    isCount(g["sourceRows"]) && isCount(g["sourceCols"]) && typeof g["cutCells"] === "boolean";
  if (!base) return false;
  const n = (cells as unknown[]).length;
  return (
    optional(g["name"], (x) => typeof x === "string") &&
    optional(g["widths"], (w) => Array.isArray(w) && w.length === g["cols"] && w.every((x) => typeof x === "number" && Number.isFinite(x) && x >= 0)) &&
    optional(g["looks"], (ls) => Array.isArray(ls) && ls.every(isLook(n)) && new Set(ls.map((l) => (l as { at: number }).at)).size === ls.length) &&
    optional(g["sourceSheets"], isCount) &&
    optional(g["next"], (ns) => !nested && Array.isArray(ns) && ns.every((x) => isTableGrid(x, true)))
  );
}

/**
 * Un Worker neuf par lecture, jamais gardé (DAB4, `runOnce`) : à l'inverse de `createPageCodec`, qui garde son instance
 * jusqu'au rechargement (HR6). Même port que le codec de la page (`read(file: Blob)`, octets copiés une fois), arrêté
 * après la réponse ; sans réponse au bout de `SHEET_WORKER_TIMEOUT_MS` : rejet `WORKER_FAILED_MESSAGE`, puis arrêt.
 */
export function createSheetReader(spawn: () => WorkerLike): SheetReader {
  return {
    async read(file) {
      const bytes = new Uint8Array(await file.arrayBuffer());
      return runOnce(
        spawn,
        { bytes },
        [bytes.buffer],
        SHEET_WORKER_TIMEOUT_MS,
        (d) => {
          const g = typeof d === "object" && d !== null ? (d as { grid?: unknown }).grid : undefined;
          const err = typeof d === "object" && d !== null ? (d as { error?: unknown }).error : undefined;
          if (isTableGrid(g)) return g;
          throw new Error(typeof err === "string" ? err : WORKER_FAILED_MESSAGE);
        },
        WORKER_FAILED_MESSAGE,
      );
    },
  };
}
