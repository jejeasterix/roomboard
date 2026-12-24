/**
 * Documents Office (C16, O1 à O4, O14, O25) : `office` (coque : conversion en PDF par LibreOffice ou Microsoft Office,
 * puis ouverture comme un PDF, l'original gardé) et `office-web` (web, iPad : « exportez en PDF depuis Office »). Reconnus
 * par l'extension ET l'en-tête : ZIP pour OOXML et ODF, CFB pour `.doc`, `.xls`, `.ppt` (U23), `{\rtf` pour `.rtf` (OK17). Placés avant `sheet` dans
 * le registre : sur le web, les classeurs (`.xlsx`, `.xlsm`, `.ods`, `.xls`, `isSheetName`, OG92) restent au classeur
 * (C10b) ; dans la coque, ils sont convertis, avec repli sur le classeur sans convertisseur ou sans chemin.
 */
import { OFFICE_IMPORT_EXTENSIONS, type DroppedFile } from "./files";
import { CFB_MAGIC, hasCfbMagic, hasExtension, hasRtfMagic, hasZipMagic, isSheetName, SHEET_MAX_BYTES, type ImportContext, type ImportHandler, type ImportOutcome } from "./import-handler";

export { CFB_MAGIC, hasCfbMagic };

/** Extensions du filtre « Importer » (`files.ts`, OG90), point compris : une seule liste. */
export const OFFICE_EXTENSIONS: readonly string[] = Object.freeze(OFFICE_IMPORT_EXTENSIONS.map((e) => `.${e}`));
export const OFFICE_CFB_EXTENSIONS: readonly string[] = Object.freeze([".doc", ".xls", ".ppt"]);
/** OK17 : le RTF a son propre en-tête (`{\rtf`). */
export const OFFICE_RTF_EXTENSIONS: readonly string[] = Object.freeze([".rtf"]);
export const OFFICE_ZIP_EXTENSIONS: readonly string[] = Object.freeze(OFFICE_EXTENSIONS.filter((e) => !OFFICE_CFB_EXTENSIONS.includes(e) && !OFFICE_RTF_EXTENSIONS.includes(e)));
/** Plafond de tout fichier Office (O14) : 100 Mio, la valeur de `SHEET_MAX_BYTES`. */
export const OFFICE_MAX_BYTES = SHEET_MAX_BYTES;

export const OFFICE_EXPORT_MESSAGE = "exportez en PDF depuis Office";
export const OFFICE_INSTALL_MESSAGE = "installez LibreOffice ou Microsoft Office";
export const OFFICE_TOO_BIG_MESSAGE = "fichier Office trop gros pour être converti";
export const OFFICE_TIMEOUT_MESSAGE = "conversion trop longue (plus de 120 s)";
export const OFFICE_WORD_BLOCKED_MESSAGE = "Word attendait sans doute une réponse à un avis de sécurité : ouvrez le document dans Word, enregistrez-le en PDF, puis importez ce PDF";
export const OFFICE_FAILED_MESSAGE = "la conversion en PDF a échoué";
export const OFFICE_VALUES_MESSAGE = "importé en valeurs ; installez LibreOffice ou Microsoft Office pour ses pages";
/** OH69 (D10) : vrai pour toute page sans original, page modifiable d'un document Word comprise (l'original n'est gardé
 *  qu'en « Garder la page telle quelle », D9). */
export const NOT_OFFICE_PAGE_MESSAGE = "cette page n'est pas liée à un fichier Word, Excel ou PowerPoint";
/** OS14 : sans LibreOffice, un `.doc` ou un `.rtf` (leurs liens ne sont pas coupés) ne va à Word que sur cet accord. */
export const wordConsentMessage = (name: string): string =>
  `${name} : LibreOffice n'est pas installé. Pendant la conversion, Word peut joindre un serveur nommé par ce fichier. Le convertir avec Word ? Acceptez seulement si vous faites confiance à ce fichier.`;
/** OS14 : même accord, pour « Modifier dans l'application d'origine » (`.doc`, `.rtf`, `aFChunk`). */
export const wordOpenConsentMessage = (name: string): string =>
  `${name} : l'application d'origine (Word par exemple) peut joindre un serveur nommé par ce fichier. L'ouvrir ? Acceptez seulement si vous faites confiance à ce fichier.`;
export const originalChangedMessage = (name: string): string => `${name} a été modifié. Le réimporter dans un nouvel onglet ?`;

/** Rejet de la coque : `code` = `ConvertError::code` (Rust) : `no-program`, `timeout`, `failed`, `no-output`, … */
export class OfficeConvertError extends Error {
  constructor(readonly code: string) {
    super(code);
    this.name = "OfficeConvertError";
  }
}

/** Code d'échec d'une conversion (OF13, D8) : `code` d'un `OfficeConvertError`, sinon `failed`. Lu par `officeHandler` et
 *  par `readDoc` de la CLI, qui garde ses règles (code 3 sur `no-program` : D56, D59 du cadrage cli-lot4). */
export function officeErrorCode(e: unknown): string {
  return e instanceof OfficeConvertError ? e.code : "failed";
}


const extensionOf = (name: string): string | undefined => OFFICE_EXTENSIONS.find((e) => hasExtension(name, e));

export const isOfficeName = (name: string): boolean => extensionOf(name) !== undefined;

/** OH69 (D8) : documents Word (avis des polices remplacées). OK17 : `.rtf` n'y est pas — l'avis lit le `.docx` comme un ZIP, ce que le RTF n'est pas. OI75 : tout fichier Office converti se lit désormais en
 *  éléments modifiables (`isOfficeConverted`, open-export.ts). */
export const WORD_EXTENSIONS: readonly string[] = Object.freeze([".docx", ".doc", ".odt"]);

/** OH69 (D8) : extension Word, casse ignorée. Le nom seul ne fait pas un Word : `isWordConverted` (open-export.ts) exige
 *  aussi l'original (un PDF nommé `x.docx` reste un PDF). */
export const isWordName = (name: string): boolean => WORD_EXTENSIONS.some((e) => hasExtension(name, e));

/** O2 : extension Office ET en-tête attendu ; sinon le registre refuse comme avant (« prochaine version »). */
export function isOfficeFile(head: Uint8Array, name: string): boolean {
  if (OFFICE_ZIP_EXTENSIONS.some((e) => hasExtension(name, e))) return hasZipMagic(head);
  if (OFFICE_CFB_EXTENSIONS.some((e) => hasExtension(name, e))) return hasCfbMagic(head);
  if (OFFICE_RTF_EXTENSIONS.some((e) => hasExtension(name, e))) return hasRtfMagic(head);
  return false;
}

const MIMES: Readonly<Record<string, string>> = Object.freeze({
  ".docx": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  ".doc": "application/msword",
  ".odt": "application/vnd.oasis.opendocument.text",
  ".rtf": "application/rtf",
  ".xlsx": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  ".xlsm": "application/vnd.ms-excel.sheet.macroEnabled.12",
  ".xls": "application/vnd.ms-excel",
  ".ods": "application/vnd.oasis.opendocument.spreadsheet",
  ".pptx": "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  ".ppt": "application/vnd.ms-powerpoint",
  ".odp": "application/vnd.oasis.opendocument.presentation",
});

/** Type MIME de l'original gardé (O16). */
export const officeMimeOf = (name: string): string => MIMES[extensionOf(name) ?? ""] ?? "application/octet-stream";

/** Racine du nom (O5) : `Cours 3.docx` → `Cours 3` ; un nom sans extension Office est rendu tel quel. */
export function officeStemOf(name: string): string {
  const e = extensionOf(name);
  return e === undefined ? name : name.slice(0, -e.length);
}

/** O14 : message d'un rejet de la coque. */
export function convertFailureMessage(name: string, code: string, word = false): string {
  // OS14 : dit par la CLI seulement (la page pose la question `wordConsentMessage`).
  if (code === "word-consent") return `${name} : non converti. LibreOffice n'est pas installé et Word peut joindre un serveur nommé par ce fichier ; installez LibreOffice, ou posez ROOMBOARD_WORD_RESEAU=1 pour accepter`;
  if (code === "no-program") return `${name} : ${OFFICE_INSTALL_MESSAGE}`;
  // OS76 : confié à Word avec accord, il peut attendre derrière un avis de sécurité que personne ne voit.
  if (code === "timeout") return `${name} : ${OFFICE_TIMEOUT_MESSAGE}${word ? `. ${OFFICE_WORD_BLOCKED_MESSAGE}` : ""}`;
  if (code === "too-large") return `${name} : ${OFFICE_TOO_BIG_MESSAGE}`;
  return `Import impossible (${name}) : ${OFFICE_FAILED_MESSAGE}`;
}

/** Chemin d'un fichier déposé ; `undefined` pour un collage (aucun chemin, ou chemin vide). */
const pathOf = (f: DroppedFile): string | undefined => (f.path === "" ? undefined : f.path);

/** O4 : `.xlsx` en valeurs par `sheet`, puis l'avis « importé en valeurs ; installez… » après une insertion réussie. */
async function runSheetWithValuesNotice(sheet: ImportHandler, f: DroppedFile, ctx: ImportContext): Promise<ImportOutcome> {
  const out = await sheet.run(f, ctx);
  if (out === "inserted") await ctx.notify(`${f.name} : ${OFFICE_VALUES_MESSAGE}`);
  return out;
}

/** Document converti à ouvrir : nom, original gardé, PDF obtenu. */
export interface OfficeOpenFile {
  readonly name: string;
  readonly original: Blob;
  readonly pdf: Blob;
}

/** « Original modifié » émis par la coque (O21). */
export interface OriginalChange {
  readonly id: string;
  readonly name: string;
}

export interface OfficeHandlerDeps {
  /** Conversion par la coque (PDF lu par morceaux, dossier libéré) ; rejette `OfficeConvertError` (code de la coque).
   *  `word` (OS14) : l'utilisateur accepte de confier le fichier à Word. */
  convert(path: string, word?: boolean): Promise<Blob>;
  /** OS14 : question posée sur `word-consent` ; absente (CLI) : refus dit par `convertFailureMessage`. */
  confirm?(message: string): Promise<boolean>;
  /** Ouvre le PDF converti dans un nouvel onglet, l'original gardé (O5, O16) ; false si refusé (avis déjà dit). */
  open(f: OfficeOpenFile): Promise<boolean>;
  /** Repli du `.xlsx` sans convertisseur ou sans chemin (O4, O14) : le gestionnaire `sheet` de C10b. */
  readonly sheet?: ImportHandler;
}

/** Entrée `office` (coque) : dit elle-même ses messages (O14). */
export function officeHandler(deps: OfficeHandlerDeps): ImportHandler {
  const sheet = deps.sheet;
  const asSheet = (f: DroppedFile): ImportHandler | null => (sheet !== undefined && isSheetName(f.name) ? sheet : null);
  return {
    id: "office",
    nature: "document",
    detect: (head, name) => isOfficeFile(head, name),
    limit: { maxBytes: OFFICE_MAX_BYTES, message: OFFICE_TOO_BIG_MESSAGE },
    async run(f, ctx) {
      const path = pathOf(f);
      if (path === undefined) {
        // Collage dans la coque : comme le web (O14).
        const s = asSheet(f);
        if (s !== null) return s.run(f, ctx);
        await ctx.notify(`${f.name} : ${OFFICE_EXPORT_MESSAGE}`);
        return "failed";
      }
      let pdf: Blob;
      let word = false;
      try {
        try {
          pdf = await deps.convert(path);
        } catch (e) {
          if (officeErrorCode(e) !== "word-consent" || deps.confirm === undefined) throw e;
          if (!(await deps.confirm(wordConsentMessage(f.name)))) return "failed"; // refus : rien n'est lancé
          word = true;
          pdf = await deps.convert(path, true);
        }
      } catch (e) {
        const code = officeErrorCode(e);
        const s = code === "no-program" ? asSheet(f) : null;
        if (s !== null) return runSheetWithValuesNotice(s, f, ctx);
        await ctx.notify(convertFailureMessage(f.name, code, word));
        return "failed";
      }
      return (await deps.open({ name: f.name, original: ctx.blob, pdf })) ? "opened" : "failed";
    },
  };
}

/** Entrée `office-web` (web, iPad, O3) : rien d'inséré ; `.xlsx` et `.xlsm` laissés au classeur. */
export function officeWebHandler(): ImportHandler {
  return {
    id: "office-web",
    nature: "document",
    detect: (head, name) => !isSheetName(name) && isOfficeFile(head, name),
    limit: { maxBytes: OFFICE_MAX_BYTES, message: OFFICE_TOO_BIG_MESSAGE },
    async run(f, ctx) {
      await ctx.notify(`${f.name} : ${OFFICE_EXPORT_MESSAGE}`);
      return "failed";
    },
  };
}

/** Coque sans convertisseur (O24) : les documents disent « installez… » sans être lus (`link` dès le premier octet quand
 *  le fichier a un chemin ; un collage sans chemin dit « exportez en PDF », comme le web, O14) ; `.xlsx` et `.xlsm`
 *  vont à `officeSheetNoConverterHandler`. */
export function officeNoConverterHandler(): ImportHandler {
  const say = async (f: DroppedFile, notify: (m: string) => Promise<void>): Promise<ImportOutcome> => {
    await notify(`${f.name} : ${OFFICE_INSTALL_MESSAGE}`);
    return "failed";
  };
  return {
    id: "office-sans-convertisseur",
    nature: "document",
    detect: (head, name) => !isSheetName(name) && isOfficeFile(head, name),
    limit: { maxBytes: OFFICE_MAX_BYTES, message: OFFICE_TOO_BIG_MESSAGE },
    link: { aboveBytes: -1, run: (f, _path, ctx) => say(f, ctx.notify) },
    async run(f, ctx) {
      await ctx.notify(`${f.name} : ${OFFICE_EXPORT_MESSAGE}`);
      return "failed";
    },
  };
}

/** Coque sans convertisseur (O4) : `.xlsx` et `.xlsm` s'insèrent en tableau par `sheet` (nature `objet` : les onglets
 *  pleins ne les arrêtent pas), puis l'avis « importé en valeurs ; installez… » après une insertion réussie d'un fichier
 *  déposé ; un collage sans chemin se lit en valeurs sans avis, comme le web (O14). */
export function officeSheetNoConverterHandler(sheet: ImportHandler): ImportHandler {
  return {
    id: "office-sheet-sans-convertisseur",
    // vocabulaire : discriminant interne du registre d'import, jamais montré
    nature: "objet",
    detect: (head, name) => sheet.detect(head, name),
    ...(sheet.limit ? { limit: sheet.limit } : {}),
    run: (f, ctx) => (pathOf(f) !== undefined ? runSheetWithValuesNotice(sheet, f, ctx) : sheet.run(f, ctx)),
  };
}

export const CONVERSION_ATTR = "data-conversion";

/** O25 : `data-conversion="en-cours"` sur `root` pendant `run` (curseur d'attente par la feuille de style), retiré
 *  après la dernière conversion en cours, succès ou échec. */
export function withConversionMark(root: Pick<HTMLElement, "setAttribute" | "removeAttribute">): <T>(run: () => Promise<T>) => Promise<T> {
  let running = 0;
  return async <T>(run: () => Promise<T>): Promise<T> => {
    running += 1;
    root.setAttribute(CONVERSION_ATTR, "en-cours");
    try {
      return await run();
    } finally {
      running -= 1;
      if (running === 0) root.removeAttribute(CONVERSION_ATTR);
    }
  };
}
