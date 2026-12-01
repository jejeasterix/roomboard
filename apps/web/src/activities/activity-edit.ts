// Règles de l'éditeur d'activité (DA-9, D23) : collage depuis un tableur, ménage des lignes, contrôle avant de poser.
// Aucun DOM, aucun moteur : testable seul.
import { ITXT_MAX } from "../platform/png-text";
import { tsvGrid } from "../platform/html-table";
import type { Row } from "../web/web-file";
import { checkActivity, playableRows, rowsOf, withRows, type Activity } from "./activity-file";
import { CATALOG, IMAGES_TEXT_MAX, IMAGE_TEXT_MAX, ROWS_MAX, modelOf, type ActivityModel, type Catalog, type ColumnSpec } from "./catalog";

export const MSG_NO_ROW = "Ajoutez au moins une ligne complète pour pouvoir essayer l'activité.";
export const MSG_TOO_BIG = "Cette activité est trop volumineuse : raccourcissez les textes ou retirez des images.";
export const MSG_IMAGE_TOO_BIG = "Cette image est trop lourde : choisissez-en une plus petite.";
export const MSG_INVALID = "Cette activité ne peut pas être gardée : vérifiez la longueur des textes.";

export type Built = { ok: true; activity: Activity } | { ok: false; message: string };

/** Avis après un collage trop long (D23) : « 3 lignes de plus n'ont pas été prises : 12 au plus ». */
export function droppedMessage(n: number): string {
  return n === 1 ? `1 ligne de plus n'a pas été prise : ${ROWS_MAX} au plus` : `${n} lignes de plus n'ont pas été prises : ${ROWS_MAX} au plus`;
}

/** Une ligne est remplie si une de ses cases contient du texte (ou une image). */
export function filled(r: Row): boolean {
  return Object.values(r).some((v) => typeof v === "string" && v.trim() !== "");
}

const cut = (s: string, max: number): string => [...s].slice(0, max).join("");
const answer = (s: string): string | undefined => {
  const t = s.trim().toLowerCase();
  if (t === "vrai" || t === "v" || t === "true") return "vrai";
  if (t === "faux" || t === "f" || t === "false") return "faux";
  return undefined;
};
/** Cases qui reçoivent le texte collé : les colonnes du type, dans l'ordre, sans les images. */
const pasteColumns = (m: ActivityModel): readonly ColumnSpec[] => m.columns.filter((c) => c.kind !== "image");

/** Texte collé d'un tableur → lignes (D23) : une ligne par élément, colonnes dans l'ordre du type, cellule trop longue
 *  coupée à sa borne, lignes vides sautées, ajoutées aux lignes déjà remplies, `ROWS_MAX` au plus ; le reste est compté.
 *  `null` : pas un texte de tableur, le collage normal de la case continue. */
export function pasteRows(m: ActivityModel, rows: readonly Row[], text: string): { rows: Row[]; dropped: number } | null {
  const grid = tsvGrid(text);
  if (grid === null) return null;
  const cols = pasteColumns(m);
  const out: Row[] = rows.filter(filled).map((r) => ({ ...r }));
  let dropped = 0;
  for (let i = 0; i < grid.rows; i++) {
    const row: Row = {};
    cols.forEach((c, k) => {
      if (k >= grid.cols) return;
      const raw = grid.cells[i * grid.cols + k] ?? "";
      const v = c.kind === "choix" ? answer(raw) : cut(raw.trim(), c.max);
      if (v !== undefined && v !== "") row[c.name] = v;
    });
    if (!filled(row)) continue;
    if (out.length < ROWS_MAX) out.push(row);
    else dropped++;
  }
  return { rows: out, dropped };
}

/** Activité sans ses lignes entièrement vides ; une ligne incomplète reste (l'éditeur la garde, le jeu l'ignore). */
export function cleanRows(a: Activity): Activity {
  return withRows(a, rowsOf(a).filter(filled));
}

/** Image enregistrable : texte `data:` d'une image PNG, JPEG ou WebP, sous la borne d'une case. */
export function imageFits(dataUrl: string): boolean {
  return /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/]*={0,2}$/.test(dataUrl) && dataUrl.length <= IMAGE_TEXT_MAX;
}

const imageSize = (rows: readonly Row[], m: ActivityModel): { one: number; all: number } => {
  let one = 0, all = 0;
  for (const c of m.columns) {
    if (c.kind !== "image") continue;
    for (const r of rows) {
      const v = r[c.name];
      if (typeof v === "string") { one = Math.max(one, v.length); all += v.length; }
    }
  }
  return { one, all };
};

/** Contrôle avant « Poser » : lignes vides retirées, au moins une ligne jouable, images et taille dans les bornes. */
export function buildActivity(a: Activity, cat: Catalog = CATALOG): Built {
  const m = modelOf(a.modele, cat);
  if (m === null) return { ok: false, message: MSG_INVALID };
  const cleaned = cleanRows(a);
  if (playableRows(cleaned, cat).length === 0) return { ok: false, message: MSG_NO_ROW };
  const size = imageSize(rowsOf(cleaned), m);
  if (size.one > IMAGE_TEXT_MAX || size.all > IMAGES_TEXT_MAX) return { ok: false, message: MSG_IMAGE_TOO_BIG };
  const checked = checkActivity(cleaned, cat);
  if (checked === null) return { ok: false, message: MSG_INVALID };
  const bytes = new TextEncoder().encode(JSON.stringify(checked)).length;
  if (bytes > ITXT_MAX) return { ok: false, message: MSG_TOO_BIG };
  return { ok: true, activity: checked };
}
