/**
 * Entrée unique des fichiers (U23, R1) : dépôt web, dépôt dans la coque, collage, « Importer » et fichier passé au
 * lancement passent par `importFiles`. Registre par nature : `roomboard` (document, reconnu par l'extension) ouvre un
 * nouvel onglet (R2) ; `rbitem` (objet, nom + en-tête ZIP) s'insère comme une image ; `image` (objet, reconnue par ses octets) s'insère dans l'onglet actif au début de l'appel (R3).
 * Non reconnu : refusé avec `refusedMessage`. Hôtes web : 100 Mo au plus par fichier, contrôlé avant lecture (R15).
 * C12 (PF2, PF3) : `pdf` (document, reconnu par `%PDF-` dans le premier Kio) ouvre un nouvel onglet par `openPdf`.
 * C10b (F28) : `sheet` (objet, `.xlsx`/`.xlsm` et en-tête ZIP) lit la première feuille dans un Worker jetable et pose un tableau.
 * C14 (M10 à M15) : `media` (objet, reconnu par ses octets, avant `image`) ; MKV et AVI refusés avant lecture ; dans la
 * coque, un média qui a un chemin et dépasse 50 Mo est lié (`link`), sans lecture ni plafond.
 * C15 (DAX2) : appel de plusieurs fichiers, pré-passe dans `importFiles` (seule chaîne, U23) : chaque gestionnaire qui a
 * `companions` reçoit les autres fichiers ; ceux qu'il réclame sortent de la boucle et lui arrivent dans `ctx.companions`.
 * Les en-têtes et le contenu lus par la pré-passe sont repris par la boucle, jamais relus.
 * C4 (U25) : `rbpack` (paquet, nom + en-tête ZIP) importé dans la bibliothèque par `importPack`, au plafond des ZIP ;
 * nature `paquet` : il n'ouvre aucun onglet, les onglets pleins ne l'arrêtent pas.
 */
import { messageOf, openFailedMessage } from "./messages";
import { BAMBOO_NOT_FLIPCHART, hasBambooMagic } from "./bamboo";
import type { BoardSourceFormat } from "./board-reader";
import { BACKUP_EXTENSION, FLIPCHART_EXTENSION, IMPORT_EXTENSIONS, IWB_EXTENSION, NOTEBOOK_EXTENSION, OLF_EXTENSION, UBZ_EXTENSION, RBITEM_EXTENSION, RBPACK_EXTENSION, ROOMBOARD_EXTENSION, type DroppedFile, type Notify, type Point, type SaveTarget } from "./files";
import type { TableGrid } from "./html-table";
import { hasExtension, hasZipMagic, isSheetFile, SHEET_MAX_BYTES, type ImageTarget, type ImportHandler, type ImportOutcome } from "./import-handler";
import { HEAD_BYTES, imageHandler, type ImageDecoder } from "./image-import";
import { mediaHandler, probeMedia, unsupportedMediaHandler, type LinkedMedia, type MediaHandlerDeps, type MediaProbe } from "./media-import";
import { companionHandler, model3dHandler, zip3dHandler, type Model3dDeps, type Model3dShared } from "./model3d-handlers";
import { extensionOf, ZIP_MAX_BYTES, ZIP_TOO_BIG_MESSAGE } from "./model3d-import";
import { EMPTY_SHEET_MESSAGE, SHEET_TOO_BIG_MESSAGE } from "./sheet-reader";
import { insertWorkbook } from "./table-insert";
import { officeHandler, officeNoConverterHandler, officeSheetNoConverterHandler, officeWebHandler, type OfficeOpenFile } from "./office-import";

/** Contrat d'un gestionnaire et aides sans registre : `import-handler.ts` (OF13, D5), réexportés ici pour leurs importeurs. */
export { hasExtension, hasZipMagic, isSheetName, SHEET_MAX_BYTES, ZIP_MAGIC, type ImageTarget, type ImportContext, type ImportHandler, type ImportOutcome, type StageRect } from "./import-handler";

/** OT58 (C19) : la famille que chaque gestionnaire du registre ouvre ; absent : il n'ouvre rien à lui seul (refus
 *  d'Office sur le web ou sans convertisseur, MKV et AVI, fichiers compagnons). */
export const FAMILIES: Readonly<Record<string, string>> = {
  roomboard: "documents RoomBoard", rbitem: "documents RoomBoard", rbpack: "documents RoomBoard",
  pdf: "PDF",
  iwb: "tableaux blancs d'autres logiciels", ubz: "tableaux blancs d'autres logiciels", notebook: "tableaux blancs d'autres logiciels",
  olf: "tableaux blancs d'autres logiciels", flipchart: "tableaux blancs d'autres logiciels",
  media: "vidéos et sons", image: "images", model3d: "modèles 3D",
  office: "documents Word, Excel et PowerPoint", sheet: "tableaux Excel (.xlsx)",
};

/** Dans l'ordre où un enseignant les cherche. */
const FAMILY_ORDER: readonly string[] = [
  "images", "PDF", "vidéos et sons", "modèles 3D", "documents Word, Excel et PowerPoint", "tableaux Excel (.xlsx)",
  "tableaux blancs d'autres logiciels", "documents RoomBoard",
];

export function familiesOf(registry: readonly ImportHandler[]): readonly string[] {
  const found = new Set(registry.flatMap((h) => FAMILIES[h.id] ?? []));
  if (found.has(FAMILIES["office"]!)) found.delete(FAMILIES["sheet"]!);
  return FAMILY_ORDER.filter((f) => found.has(f));
}

/** OT33 (C19) : message des fichiers qu'aucun gestionnaire ne reconnaît. Une extension acceptée au contenu non reconnu est
 *  dite abîmée, pas inconnue. OT58 (25/12/2026) : renverse « la liste des formats est `IMPORT_EXTENSIONS` » ; le message
 *  nomme des familles (`familiesOf`). */
export function refusedMessage(names: readonly string[], families: readonly string[] = []): string {
  const known = names.filter((n) => IMPORT_EXTENSIONS.includes(extensionOf(n) as (typeof IMPORT_EXTENSIONS)[number]));
  // OU3 : une sauvegarde ne s'ouvre pas comme un tableau ; dire où elle se restaure.
  const backups = names.filter((n) => hasExtension(n, BACKUP_EXTENSION));
  const unknown = names.filter((n) => !known.includes(n) && !backups.includes(n));
  const parts: string[] = backups.map((n) => `${n} est une sauvegarde. Pour la retrouver ici : Réglages, « Restaurer une sauvegarde ».`);
  const accepted = families.length > 0 ? ` Formats acceptés : ${families.join(", ")}.` : "";
  if (unknown.length > 0) parts.push(`${unknown.join(", ")} : RoomBoard ne sait pas ouvrir ${unknown.length > 1 ? "ces fichiers" : "ce fichier"}.${accepted}`);
  if (known.length > 0) parts.push(`${known.join(", ")} : RoomBoard ne sait pas lire ${known.length > 1 ? "ces fichiers. Ils sont peut-être abîmés, protégés par un mot de passe, ou leur contenu ne correspond pas à leur nom." : "ce fichier. Il est peut-être abîmé, protégé par un mot de passe, ou son contenu ne correspond pas à son nom."}`);
  return parts.join(" ");
}
/** Limite des hôtes web (R15) ; la coque n'en a pas. */
export const WEB_MAX_BYTES = 100 * 1024 * 1024;
/** Mineur C15 : contenus lus par la pré-passe et gardés pour la boucle, en octets au plus ; au-delà, relus (coque :
 *  un dépôt de 20 modèles de 100 Mo n'est pas tenu en mémoire d'un coup). */
export const PREPASS_KEEP_BYTES = 128 * 1024 * 1024;

export const tooBigMessage = (names: readonly string[], max: number): string =>
  `${names.join(", ")} : fichier trop gros (plus de ${Math.round(max / (1024 * 1024))} Mo)`;

export interface ImportReport {
  readonly opened: readonly string[];
  readonly inserted: readonly string[];
  readonly refused: readonly string[];
  readonly failed: readonly string[];
}

export interface ImportDeps {
  /** Ouvre le document dans un nouvel onglet (T93) ; false si illisible (le message est déjà dit). */
  /** C14 (R1) : `path`, chemin du fichier déposé ou passé au lancement (null : collage, web), pour les liens relatifs. */
  openDocument(file: {
    readonly name: string;
    readonly bytes: Uint8Array;
    readonly target: SaveTarget | null;
    readonly path?: string | null;
  }): Promise<boolean>;
  notify: Notify;
  /** Vrai quand plus aucun onglet ne peut s'ouvrir : un refus de `openDocument` arrête alors les documents suivants. */
  full?(): boolean;
  /** Onglet qui reçoit les objets, lu une fois au début de `importFiles` (R3) ; absent ou null : aucun objet inséré. */
  target?(): ImageTarget | null;
  /** Taille maximale d'un fichier (R15 : `WEB_MAX_BYTES` sur les hôtes web) ; absente ou null : aucune limite. */
  readonly maxBytes?: number | null;
  /** Décodeur des images (tests) ; défaut : `decodeImage` du navigateur. */
  readonly decode?: ImageDecoder;
  /** Lecture d'un classeur dans un Worker jetable (C10b, F28) ; absente : `.xlsx` refusé comme avant. */
  readSheet?(file: Blob): Promise<TableGrid>;
  /** C12 (PF2, PF10) : ouvre un PDF dans un nouvel onglet ; false si refusé (message déjà dit) ; absente : `.pdf`
   *  refusé comme avant. */
  openPdf?(file: { readonly name: string; readonly blob: Blob }): Promise<boolean>;
  /** C13 (D4, D5) : ouvre un tableau `.iwb` (ZIP ou XML) ou `.ubz` dans un nouvel onglet ; false si refusé (message
   *  déjà dit) ; absente : `.iwb` et `.ubz` refusés comme avant. */
  openBoard?(file: { readonly name: string; readonly blob: Blob; readonly format: BoardSourceFormat }): Promise<boolean>;
  /** C4 (U25, D19) : paquet `.rbpack` importé dans la bibliothèque ; faux si refusé (avis déjà dit). Absent : refusé. */
  importPack?(name: string, bytes: Uint8Array): Promise<boolean>;
  /** C14 (M15) : sonde d'un média (durée, taille, poster) ; absente : la sonde du navigateur (T8). */
  readonly probe?: (url: string) => Promise<MediaProbe>;
  /** C14 : lie un fichier de la coque sans le copier (T8, T10). */
  linkMedia?(path: string): Promise<LinkedMedia>;
  /** URL `blob:` de la sonde (tests) ; défaut : `URL.createObjectURL` / `URL.revokeObjectURL`. */
  readonly mediaUrls?: MediaHandlerDeps["urls"];
  /** C15 (X39) : rendu partagé et lecteur de ZIP ; absent : fichiers 3D et `.zip` refusés comme avant. */
  readonly model3d?: Model3dDeps;
  /** C16 (O4, O35) : conversion par la coque du fichier `path` en PDF ; absente (web, iPad) : « exportez en PDF depuis
   *  Office », `.xlsx` en valeurs. Rejette `OfficeConvertError` (code de la coque). */
  convertOffice?(path: string, word?: boolean): Promise<Blob>;
  /** OS14 : question oui / non (accord avant de confier un `.doc` ou un `.rtf` à Word) ; absente (CLI) : refus. */
  confirm?(message: string): Promise<boolean>;
  /** C16 (O5, O16) : ouvre le PDF converti dans un nouvel onglet, l'original gardé ; false si refusé (avis déjà dit). */
  openOffice?(file: OfficeOpenFile): Promise<boolean>;
  /** C16 (O24) : la coque a un convertisseur ; faux : « installez LibreOffice ou Microsoft Office » sans lire le fichier,
   *  `.xlsx` au classeur. Absent : vrai. */
  readonly officeConverter?: boolean;
}

export interface Importer {
  importFiles(files: readonly DroppedFile[], at?: Point | null): Promise<ImportReport>;
}

export function isRoomboardName(name: string): boolean {
  return hasExtension(name, ROOMBOARD_EXTENSION);
}

function roomboardHandler(deps: ImportDeps): ImportHandler {
  return {
    id: "roomboard",
    nature: "document",
    detect: (_head, name) => isRoomboardName(name),
    async run(f, ctx) {
      let bytes: Uint8Array;
      try {
        bytes = new Uint8Array(await ctx.blob.arrayBuffer());
      } catch (e) {
        await ctx.notify(openFailedMessage(f.name, e));
        return "failed";
      }
      // OS14 : ouvert par le système, il s'enregistre à son chemin ; déposé, jamais (CL5b-4).
      const target: SaveTarget | null = f.openedBySystem === true && f.path ? { kind: "tauri", name: f.name, path: f.path } : null;
      return (await deps.openDocument({ name: f.name, bytes, target, path: f.path ?? null })) ? "opened" : "failed";
    },
  };
}

export function isRbitemName(name: string): boolean {
  return hasExtension(name, RBITEM_EXTENSION);
}

/** Entrée `rbitem` (objet, Z10) : remis à l'onglet lu au début de l'appel (R3), au rang de cascade de l'appel. */
export function rbitemHandler(): ImportHandler {
  return {
    id: "rbitem",
    // vocabulaire : discriminant interne du registre d'import, jamais montré
    nature: "objet",
    detect: (head, name) => isRbitemName(name) && hasZipMagic(head),
    async run(f, ctx) {
      const insert = ctx.target?.insertFragment?.bind(ctx.target);
      if (insert === undefined) {
        await ctx.notify(`Import impossible (${f.name}) : aucun onglet ne peut recevoir cet élément`);
        return "failed";
      }
      try {
        const bytes = new Uint8Array(await ctx.blob.arrayBuffer());
        return (await insert(bytes, ctx.at, ctx.inserted, f.name)) ? "inserted" : "failed";
      } catch (e) {
        await ctx.notify(`Import impossible (${f.name}) : ${messageOf(e)}`);
        return "failed";
      }
    },
  };
}

export function isRbpackName(name: string): boolean {
  return hasExtension(name, RBPACK_EXTENSION);
}

/** Entrée `rbpack` (C4, U25 « Paquet → importé dans la bibliothèque ») : aucun onglet visé. */
export function rbpackHandler(deps: { importPack(name: string, bytes: Uint8Array): Promise<boolean> }): ImportHandler {
  return {
    id: "rbpack",
    nature: "paquet",
    detect: (head, name) => isRbpackName(name) && hasZipMagic(head),
    limit: { maxBytes: ZIP_MAX_BYTES, message: ZIP_TOO_BIG_MESSAGE },
    async run(f, ctx) {
      try {
        const bytes = new Uint8Array(await ctx.blob.arrayBuffer());
        return (await deps.importPack(f.name, bytes)) ? "opened" : "failed";
      } catch (e) {
        await ctx.notify(`Import impossible (${f.name}) : ${messageOf(e)}`);
        return "failed";
      }
    },
  };
}

/** Entrée `sheet` du registre (F28, OG92) : nom de classeur et son en-tête (`isSheetFile`) ; une `ImportTable` dans
 *  l'onglet actif, puis une page neuve par feuille suivante (`insertWorkbook`). */
export function sheetHandler(deps: { readSheet(file: Blob): Promise<TableGrid> }): ImportHandler {
  return {
    id: "sheet",
    // vocabulaire : discriminant interne du registre d'import, jamais montré
    nature: "objet",
    detect: (head, name) => isSheetFile(head, name),
    limit: { maxBytes: SHEET_MAX_BYTES, message: SHEET_TOO_BIG_MESSAGE },
    async run(f, ctx) {
      const target = ctx.target;
      if (target === null) return "failed";
      let grid: TableGrid;
      try {
        grid = await deps.readSheet(ctx.blob);
      } catch (e) {
        const m = messageOf(e);
        await ctx.notify(m === EMPTY_SHEET_MESSAGE || m === SHEET_TOO_BIG_MESSAGE ? `${f.name} : ${m}` : `Import impossible (${f.name}) : ${m}`);
        return "failed";
      }
      return insertWorkbook(target, grid, ctx.at, ctx.inserted, ctx.notify, f.name);
    },
  };
}

/** C12 (PF3) : en-tête `%PDF-`, cherché dans le premier Kio (la norme tolère des octets avant), sans regarder le nom. */
export const PDF_MAGIC: readonly number[] = Object.freeze([0x25, 0x50, 0x44, 0x46, 0x2d]);
export const PDF_HEAD_SCAN = 1024;

export function hasPdfMagic(head: Uint8Array): boolean {
  const last = Math.min(head.length, PDF_HEAD_SCAN) - PDF_MAGIC.length;
  for (let i = 0; i <= last; i++) {
    if (PDF_MAGIC.every((b, k) => head[i + k] === b)) return true;
  }
  return false;
}

/** Entrée `pdf` du registre (C12, PF2, Q1) : document, ouvert dans un nouvel onglet par `openPdf`, qui dit ses refus
 *  (chiffré, illisible, onglets pleins). */
export function pdfHandler(deps: { openPdf(file: { readonly name: string; readonly blob: Blob }): Promise<boolean> }): ImportHandler {
  return {
    id: "pdf",
    nature: "document",
    detect: (head) => hasPdfMagic(head),
    async run(f, ctx) {
      return (await deps.openPdf({ name: f.name, blob: ctx.blob })) ? "opened" : "failed";
    },
  };
}

/** C13 (D4) : plafond d'un tableau, ZIP comme XML brut, aussi dans la coque où `maxBytes` est nul. */
export const BOARD_TOO_BIG_MESSAGE = "fichier de tableau trop gros (plus de 256 Mio)";

export function isIwbName(name: string): boolean {
  return hasExtension(name, IWB_EXTENSION);
}

export function isUbzName(name: string): boolean {
  return hasExtension(name, UBZ_EXTENSION);
}

/** C13 (D4) : en-tête XML d'un `.iwb` en SVG brut : `<?xml` ou `<iwb`, après un BOM UTF-8 et des blancs. */
export function hasXmlHead(head: Uint8Array): boolean {
  let i = head[0] === 0xef && head[1] === 0xbb && head[2] === 0xbf ? 3 : 0;
  while (i < head.length && (head[i] === 0x20 || head[i] === 0x09 || head[i] === 0x0a || head[i] === 0x0d)) i++;
  const text = new TextDecoder("utf-8").decode(head.subarray(i, i + 5));
  return text === "<?xml" || text.startsWith("<iwb");
}

const BOARD_ZIP_EXTENSION = { ubz: UBZ_EXTENSION, notebook: NOTEBOOK_EXTENSION, olf: OLF_EXTENSION } as const;

/** C13 (lot 3) : paperboard ActivInspire. Pris si le nom est `.flipchart`, ou si l'en-tête est signé `Bamboo` et l'extension
 *  inconnue de l'import (jamais `.as4a`, ni une extension connue : un `.png` signé Bamboo reste une image). Un `.flipchart`
 *  sans signature est refusé ici, sans lecture ; la lecture et ses refus (endommagé, onglets pleins) sont à `openBoard`. */
export function flipchartHandler(deps: { openBoard: NonNullable<ImportDeps["openBoard"]> }): ImportHandler {
  return {
    id: "flipchart",
    nature: "document",
    detect: (head, name) => {
      const ext = extensionOf(name);
      return ext !== "as4a" && (hasExtension(name, FLIPCHART_EXTENSION) || (hasBambooMagic(head) && !(IMPORT_EXTENSIONS as readonly string[]).includes(ext)));
    },
    limit: { maxBytes: ZIP_MAX_BYTES, message: BOARD_TOO_BIG_MESSAGE },
    async run(f, ctx) {
      if (!hasBambooMagic(ctx.head)) {
        await ctx.notify(`${f.name} : ${BAMBOO_NOT_FLIPCHART}`);
        return "failed";
      }
      return (await deps.openBoard({ name: f.name, blob: ctx.blob, format: "flipchart" })) ? "opened" : "failed";
    },
  };
}

/** C13 (D4, D5) : `iwb` = nom `.iwb` et en-tête ZIP ou XML ; `ubz` = nom `.ubz` et en-tête ZIP. Document : nouvel onglet
 *  par `openBoard`, qui dit ses refus (endommagé, onglets pleins). */
export function boardHandler(format: Exclude<BoardSourceFormat, "flipchart">, deps: { openBoard: NonNullable<ImportDeps["openBoard"]> }): ImportHandler {
  return {
    id: format,
    nature: "document",
    detect: format === "iwb" ? (_head, name) => isIwbName(name) : (head, name) => hasExtension(name, BOARD_ZIP_EXTENSION[format]) && hasZipMagic(head),
    limit: { maxBytes: ZIP_MAX_BYTES, message: BOARD_TOO_BIG_MESSAGE },
    async run(f, ctx) {
      return (await deps.openBoard({ name: f.name, blob: ctx.blob, format })) ? "opened" : "failed";
    },
  };
}

const EMPTY = new Uint8Array(0);

/** C14 (PC4, M14) : chemin du fichier quand `handler` le lie (coque, au-delà de `link.aboveBytes`) ; null : il est lu. */
const linkPathOf = (handler: ImportHandler, f: DroppedFile): string | null =>
  handler.link !== undefined && f.path !== undefined && f.path !== "" && f.size > handler.link.aboveBytes ? f.path : null;

/** Gestionnaires de la version ouverte, dans l'ordre où ils sont essayés. */
export function importRegistry(deps: ImportDeps): readonly ImportHandler[] {
  const readSheet = deps.readSheet;
  const sheet = readSheet ? sheetHandler({ readSheet }) : undefined;
  const openPdf = deps.openPdf?.bind(deps);
  const openBoard = deps.openBoard?.bind(deps);
  const importPack = deps.importPack?.bind(deps);
  const linkMedia = deps.linkMedia?.bind(deps);
  const model3d = deps.model3d;
  const shared3d: Model3dShared = { warnedNoWebgl: false }; // X26 : « 3D indisponible » une fois par importeur
  const media: MediaHandlerDeps = {
    probe: deps.probe ?? ((url) => probeMedia(url)),
    urls: deps.mediaUrls ?? { create: (b) => URL.createObjectURL(b), revoke: (u) => URL.revokeObjectURL(u) },
    ...(linkMedia ? { linkMedia } : {}),
  };
  const convertOffice = deps.convertOffice?.bind(deps);
  const openOffice = deps.openOffice?.bind(deps);
  const confirm = deps.confirm?.bind(deps);
  // C14 (M11) : `media` avant `image` ; `sniffMedia` laisse à l'image tout en-tête que `sniffImage` revendique.
  return [
    roomboardHandler(deps),
    rbitemHandler(),
    ...(importPack ? [rbpackHandler({ importPack })] : []),
    ...(openPdf ? [pdfHandler({ openPdf })] : []),
    ...(openBoard ? [boardHandler("iwb", { openBoard }), boardHandler("ubz", { openBoard }), boardHandler("notebook", { openBoard }), boardHandler("olf", { openBoard }), flipchartHandler({ openBoard })] : []), // C13 : avant `media`
    mediaHandler(media),
    unsupportedMediaHandler("mkv"),
    unsupportedMediaHandler("avi"),
    imageHandler(deps.decode ? { decode: deps.decode } : {}),
    ...(model3d ? [model3dHandler(model3d, shared3d)] : []), // C15 (X12) : après `image`
    // C16 (O3, O4, O33) : avant `sheet` ; coque : conversion en pages, `.xlsx` et `.xlsm` compris (`office.rs`,
    // `OFFICE_EXTENSIONS`), repli sur `sheet` sans convertisseur ou sans chemin ; web : message, `.xlsx` et `.xlsm`
    // laissés à `sheet`. La CLI les garde en tableau (D58, H37, `apps/cli/src/formats.ts`) : choix de la CLI (OG90).
    ...(convertOffice && openOffice
      ? deps.officeConverter === false
        ? [officeNoConverterHandler(), ...(sheet ? [officeSheetNoConverterHandler(sheet)] : [])]
        : [officeHandler({ convert: convertOffice, open: openOffice, ...(confirm ? { confirm } : {}), ...(sheet ? { sheet } : {}) })]
      : [officeWebHandler()]),
    ...(sheet ? [sheet] : []),
    ...(model3d ? [zip3dHandler(model3d, shared3d), companionHandler()] : []), // après `sheet` : `.xlsx` d'abord
  ];
}

export const createImporter = (deps: ImportDeps): Importer => importerOf(importRegistry(deps), deps);

/** Importeur sur un registre donné (tests, `createImporter`). */
export function importerOf(registry: readonly ImportHandler[], deps: ImportDeps): Importer {
  return {
    async importFiles(files, at = null) {
      const opened: string[] = [];
      const inserted: string[] = [];
      const refused: string[] = [];
      const failed: string[] = [];
      const tooBig: string[] = [];
      const target = deps.target?.() ?? null; // onglet actif au début de l'appel (R3)
      const max = deps.maxBytes ?? null;
      let stopped = false; // onglets pleins : une seule boîte, les documents suivants ne sont pas tentés
      // C15 (DAX2) : un en-tête ou un contenu lu par la pré-passe est repris par la boucle (la coque lit par morceaux,
      // `grantedFile`) ; une lecture en échec n'est pas retentée, la boucle dit l'échec comme avant.
      const heads = new Map<DroppedFile, Promise<Uint8Array>>();
      const headOf = (f: DroppedFile): Promise<Uint8Array> => {
        let read = heads.get(f);
        if (read === undefined) {
          read = (async () => (await f.head(HEAD_BYTES)).subarray(0, HEAD_BYTES))();
          heads.set(f, read);
        }
        return read;
      };
      const blobs = new Map<DroppedFile, Promise<Blob>>();
      let kept = 0;
      // C15 (DAX2) : pré-passe des appels de plusieurs fichiers ; un fichier réclamé passe à son modèle, pas au registre.
      const companionsOf = new Map<DroppedFile, readonly DroppedFile[]>();
      const claimed = new Set<DroppedFile>();
      // X17 : fichier réclamé au-delà du plafond de son réclamant (la coque n'a pas `maxBytes`) : jamais passé, dit trop gros.
      const overLimit = new Map<DroppedFile, string>();
      const tooBigOf = new Map<DroppedFile, readonly string[]>();
      if (files.length > 1 && registry.some((h) => h.companions !== undefined)) {
        const fits = (o: DroppedFile): boolean => max === null || o.size <= max;
        for (const f of files) {
          if (claimed.has(f) || !fits(f) || isRoomboardName(f.name)) continue;
          let head: Uint8Array;
          try {
            head = await headOf(f);
          } catch {
            continue; // la boucle reprend l'échec et le dit
          }
          const handler = registry.find((h) => h.detect(head, f.name));
          const claim = handler?.companions;
          if (handler === undefined || claim === undefined) continue;
          if (handler.limit !== undefined && f.size > handler.limit.maxBytes) continue;
          if (linkPathOf(handler, f) !== null) continue; // C14 : la boucle le lie sans le lire ; rien de réclamé
          const read = (async () => f.blob())();
          blobs.set(f, read);
          let blob: Blob;
          try {
            blob = await read;
          } catch {
            continue;
          }
          const siblings = files.filter((o) => o !== f && !claimed.has(o) && !companionsOf.has(o) && fits(o) && !isRoomboardName(o.name));
          let companions: readonly DroppedFile[] = [];
          try {
            companions = (await claim(f, blob, head, siblings)).filter((c) => siblings.includes(c));
          } catch {
            companions = [];
          }
          for (const c of companions) claimed.add(c);
          if (kept + f.size > PREPASS_KEEP_BYTES) blobs.delete(f);
          else kept += f.size;
          const cap = handler.limit;
          if (cap !== undefined) for (const c of companions) if (c.size > cap.maxBytes) overLimit.set(c, cap.message);
          companionsOf.set(f, companions.filter((c) => !overLimit.has(c)));
          tooBigOf.set(f, companions.filter((c) => overLimit.has(c)).map((c) => c.name));
        }
      }
      for (const f of files) {
        if (claimed.has(f)) {
          // C15 : fichier lié, passé à son modèle ; au-delà du plafond, dit comme le plafond du gestionnaire plus bas (F22).
          const over = overLimit.get(f);
          if (over !== undefined) {
            failed.push(f.name);
            await deps.notify(`${f.name} : ${over}`);
          }
          continue;
        }
        if (max !== null && f.size > max) {
          tooBig.push(f.name);
          continue;
        }
        const roomboard = isRoomboardName(f.name);
        if (roomboard && stopped) {
          failed.push(f.name);
          continue;
        }
        /** Lecture du fichier en échec : compté, signalé. */
        const fail = async (e: unknown): Promise<void> => {
          failed.push(f.name);
          await deps.notify(`${roomboard ? "Ouverture" : "Import"} impossible (${f.name}) : ${messageOf(e)}`);
        };
        // OD56 (DAC5) : l'en-tête seul avant la détection ; un fichier non reconnu n'est jamais lu en entier.
        let head: Uint8Array;
        try {
          head = roomboard ? EMPTY : await headOf(f);
        } catch (e) {
          await fail(e);
          continue;
        }
        const handler = registry.find((h) => h.detect(head, f.name));
        if (handler === undefined) {
          refused.push(f.name);
          continue;
        }
        // Onglets pleins (PF10, PC18) : un document suivant reconnu par ses octets (PDF) n'est pas tenté non plus.
        if (handler.nature === "document" && stopped) {
          failed.push(f.name);
          continue;
        }
        let outcome: ImportOutcome;
        const link = handler.link;
        const path = linkPathOf(handler, f);
        if (link !== undefined && path !== null) {
          // C14 (PC4, M14) : lié avant le plafond et sans `f.blob()` ; la coque lirait 2 Go en entier.
          outcome = await link.run(f, path, { head, at, inserted: inserted.length, target, notify: deps.notify, companions: [] });
        } else {
          // F22 : plafond du gestionnaire avant toute lecture du fichier (un `.xlsx` de 2 Go n'est jamais lu).
          if (handler.limit !== undefined && f.size > handler.limit.maxBytes) {
            failed.push(f.name);
            await deps.notify(`${f.name} : ${handler.limit.message}`);
            continue;
          }
          let blob: Blob;
          try {
            blob = await (blobs.get(f) ?? f.blob());
            blobs.delete(f);
          } catch (e) {
            await fail(e);
            continue;
          }
          outcome = await handler.run(f, { blob, head, at, inserted: inserted.length, target, notify: deps.notify, companions: companionsOf.get(f) ?? [], tooBig: tooBigOf.get(f) ?? [] });
        }
        if (outcome === "opened") opened.push(f.name);
        else if (outcome === "inserted") inserted.push(f.name);
        else {
          failed.push(f.name);
          if (handler.nature === "document" && deps.full?.() === true) stopped = true;
        }
      }
      if (tooBig.length > 0 && max !== null) await deps.notify(tooBigMessage(tooBig, max));
      if (refused.length > 0) await deps.notify(refusedMessage(refused, familiesOf(registry)));
      return { opened, inserted, refused: [...tooBig, ...refused], failed };
    },
  };
}
