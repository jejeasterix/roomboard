/**
 * Ouvrir et exporter un tableau ou un PDF sans onglet (cadrage cli-partage, D2 à D8) : la couche autour de
 * `board-convert.ts` et `pdf-convert.ts` que la page (`workspace.ts`) et la CLI (`apps/cli`) recopiaient. Rien n'est dit
 * ici : un échec est une `Error` au message complet du produit, les avis sont rendus (`notices`) ; la page les dit, la
 * CLI les lève ou les range, chacune à son moment (D4). Aucun accès au DOM ; n'importe que des modules déjà dans le
 * fichier construit de la CLI (D9). OG99 : `openPdfDocument` porte le mode d'import (page ou modifiable), seul point
 * d'entrée de la page et de la CLI (DA5).
 * OH69 (DA1), OI75 : la règle du fichier Office converti (mode, repli, nom d'onglet, avis) vit dans `openPdfDocument`, avec
 * les prédicats `isOfficeConverted` et `editableOffered` que la page appelle aussi (D7) ; les polices restent au Word.
 */
import type { CoreDocument, CoreFactory } from "../core/api";
import type { AssetStore } from "../core/asset-store";
import type { FaceKey } from "../core/fonts";
import { APP_VERSION, messageOf, UNREAD_ASSETS_MESSAGE } from "../platform/controller";
import { openFailedMessage } from "../platform/messages";
import { ROOMBOARD_EXTENSION } from "../platform/files";
import { isOfficeName, isWordName, officeStemOf } from "../platform/office-import";
import { readBoardFile, writeBoardFile, type BoardFile, type BoardReadDeps } from "./board-convert";
import type { BoardFormat, BoardPorts } from "./board-io";
import { boardTabName, boardWarningsMessage } from "./board-files";
import { missingOf } from "./container-io";
import { readPdfFile, type PdfRead, type PdfReadDeps, type PdfSource } from "./pdf-convert";
import { PDF_SCAN_MESSAGE, readEditablePdf, type EditablePdfDeps } from "./pdf-editable";
import type { PdfImportMode } from "./pdf-mode";
import { wordFontNotices } from "./word-fonts";

/** Document ouvert, sans onglet. `notices` : avis d'ouverture dans l'ordre du produit, que l'appelant dit ou range. */
export interface OpenedDocument {
  readonly doc: CoreDocument;
  readonly assets: AssetStore;
  /** `<racine>.roomboard` : nom de l'onglet de la page ; la CLI l'ignore (onglet sans fichier). */
  readonly tabName: string;
  readonly notices: readonly string[];
  /** OH1 (D14) : faces à charger avant l'onglet (tableaux blancs) ; absent : aucune. */
  readonly faces?: readonly FaceKey[];
  /** OH1 (D15, DA3) : lignes du bandeau des polices remplacées ; absent : aucune. OI9 : la CLI les range dans ses avis. */
  readonly fontNotices?: readonly string[];
}
export interface BoardExportDeps {
  readonly ports: Pick<BoardPorts, "write" | "zip">;
  /** Copie prise avant l'écriture (DAPF3) : donnée par la page ; absente dans la CLI, qui écrit `doc` tel quel (D7 :
   *  `saveParts` fixerait `created` sur le document d'origine). */
  readonly copy?: { readonly core: CoreFactory; now(): string };
}

/** « Ouverture impossible (<nom>) : <message> » : `platform/messages.ts` (OF13, D9), réexporté ici (page, CLI). */
export { openFailedMessage };
/** « Export impossible : <message> ». */
export const exportFailedMessage = (e: unknown): string => `Export impossible : ${messageOf(e)}`;

/**
 * `file.name` est le nom de base donné par l'appelant (page : `baseName(file.name)` ; CLI : `basename(path)`), comme
 * `PdfSource.name` ; le module ne retire aucun chemin. Rejette `new Error(openFailedMessage(file.name, e))`.
 */
export async function openBoardDocument(file: BoardFile, deps: BoardReadDeps): Promise<OpenedDocument> {
  let read: Awaited<ReturnType<typeof readBoardFile>>;
  try {
    read = await readBoardFile(file, deps);
  } catch (e) {
    throw new Error(openFailedMessage(file.name, e));
  }
  return {
    doc: read.doc,
    assets: read.assets,
    tabName: boardTabName(file.name, file.format),
    notices: read.warnings.length > 0 ? [boardWarningsMessage(file.name, read.warnings)] : [],
    ...(read.faces.length > 0 ? { faces: read.faces } : {}),
    ...(read.fontNotices.length > 0 ? { fontNotices: read.fontNotices } : {}),
  };
}

/** OH69 (D14), OI75 : avis du repli d'un document Office converti dont la lecture modifiable a échoué. */
export const officeFallbackMessage = (name: string): string => `${name} : le texte et les images n'ont pas pu devenir modifiables. Le document est importé tel quel.`;
/** OH69 (D15), OI75 : document Office converti fait d'images, dit à la place de `PDF_SCAN_MESSAGE`. */
export const OFFICE_SCAN_MESSAGE = "Ce document est fait d'images. Il est importé tel quel : le bouton « Reconnaître le texte » peut lire son texte.";

/** OH69 (D7, D8) : PDF converti d'un document Word — original présent ET nom `.docx`, `.doc` ou `.odt`. Un PDF nommé
 *  `x.docx`, sans original, n'en est pas un. */
export function isWordConverted(file: Pick<PdfSource, "name" | "original">): boolean {
  return file.original !== undefined && isWordName(file.name);
}

/** OI75 : PDF converti d'un fichier Office (Word, PowerPoint, tableur) — original présent ET nom Office. Retour de Jérôme
 *  sur la 0.1.1 : une diapositive ou une feuille arrivait en image figée (D2 d'OH69 levée). */
export function isOfficeConverted(file: Pick<PdfSource, "name" | "original">): boolean {
  return file.original !== undefined && isOfficeName(file.name);
}

/** OH69 (D7), OI75 : prédicat unique du mode modifiable, pour la page (question) et pour `openPdfDocument` : PDF déposé
 *  (sans original) ou fichier Office converti. */
export function editableOffered(file: Pick<PdfSource, "name" | "original">): boolean {
  return file.original === undefined || isOfficeConverted(file);
}

const openedOf = (read: PdfRead, tabName: string = read.tabName, notices: readonly string[] = read.warnings): OpenedDocument => ({ doc: read.doc, assets: read.assets, tabName, notices });

/**
 * `readPdfFile` (mode page, défaut) ou, OG99 (D24, DA5), `readEditablePdf` en mode « editable » quand `deps.editable` est
 * donné et que `editableOffered(file)`. OH69 (D14 à D17), OI75 : pour un fichier Office converti, onglet `<racine>.roomboard`,
 * avis du document fait d'images, et repli en fond figé, original gardé, avec son avis, si la lecture modifiable rejette ;
 * un échec du repli garde son propre message. Rejette avec le message complet du produit, tel quel (un seul préfixe).
 */
export async function openPdfDocument(file: PdfSource, deps: PdfReadDeps & { readonly editable?: EditablePdfDeps; readonly fontAvailable?: (family: string) => boolean }, mode: PdfImportMode = "page"): Promise<OpenedDocument> {
  const opened = await openPdfRead(file, deps, mode);
  const available = deps.fontAvailable;
  if (available === undefined || file.original === undefined || !isWordConverted(file)) return opened;
  // OI9 : polices du Word absentes, lues dans le .docx (LibreOffice les a déjà remplacées dans le PDF) : `fontNotices`,
  // le bandeau des polices remplacées dans la page, les mêmes lignes dans les `notices` de la CLI.
  const lines = await wordFontNotices(file.original, file.blob, available);
  return lines.length === 0 ? opened : { ...opened, fontNotices: lines };
}

async function openPdfRead(file: PdfSource, deps: PdfReadDeps & { readonly editable?: EditablePdfDeps }, mode: PdfImportMode): Promise<OpenedDocument> {
  const editable = deps.editable;
  if (mode !== "editable" || editable === undefined || !editableOffered(file)) return openedOf(await readPdfFile(file, deps));
  if (!isOfficeConverted(file)) return openedOf(await readEditablePdf(file, { ...deps, ...editable }));
  let read: PdfRead;
  try {
    read = await readEditablePdf(file, { ...deps, ...editable });
  } catch (e) {
    console.warn(`${file.name} : lecture modifiable impossible, repli en fond figé : ${messageOf(e)}`);
    const page = await (editable.busy === undefined ? readPdfFile(file, deps) : editable.busy(() => readPdfFile(file, deps))); // D14 : rejette avec son propre message, sans avis de repli
    return openedOf(page, page.tabName, [officeFallbackMessage(file.name), ...page.warnings]);
  }
  return openedOf(read, `${officeStemOf(file.name)}${ROOMBOARD_EXTENSION}`, read.warnings.map((w) => (w === PDF_SCAN_MESSAGE ? OFFICE_SCAN_MESSAGE : w)));
}

/** `UNREAD_ASSETS_MESSAGE` si une image citée du document manque au magasin (`missingOf`), sinon null. */
export function exportBlocked(doc: CoreDocument, assets: AssetStore): string | null {
  return missingOf(doc, assets).length > 0 ? UNREAD_ASSETS_MESSAGE : null;
}

/**
 * Avec `deps.copy` : copie (`saveParts(copy.now(), APP_VERSION)`, `copy.core.loadParts`, DAPF3), `writeBoardFile` sur
 * la copie, copie libérée dans `finally`. Sans : `writeBoardFile(doc, …)`, aucun `saveParts` sur `doc` (D7). Rejette tel
 * quel (l'appelant met son préfixe : page `exportFailedMessage`, CLI aucun, D8).
 */
export async function exportBoardDocument(doc: CoreDocument, assets: AssetStore, format: BoardFormat, deps: BoardExportDeps): Promise<{ bytes: Uint8Array; warnings: string[] }> {
  const copy = deps.copy;
  if (copy === undefined) return writeBoardFile(doc, assets, format, deps.ports);
  const [manifest, ybin] = doc.saveParts(copy.now(), APP_VERSION);
  const own = copy.core.loadParts(manifest, ybin);
  try {
    return await writeBoardFile(own, assets, format, deps.ports);
  } finally {
    own.free();
  }
}
