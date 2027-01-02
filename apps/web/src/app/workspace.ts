/**
 * Espace de travail (D27 amendée, Q1, T98) : la fenêtre tient plusieurs onglets, chacun avec sa `BoardSession` (T93)
 * et son contrôleur de fichiers. Ouvrir, Nouveau, le dépôt et le fichier du lancement ouvrent un onglet, sans question
 * (CL5b-3). Une seule garde de fermeture pour la fenêtre, vraie si un onglet au moins est modifié (CL5b-6) ; le titre
 * de la fenêtre est celui de l'onglet actif. Le marquage `#stage[data-fichiers|data-modifie|data-fichier|data-tab]` est
 * tenu sur le stage de chaque onglet : l'id `stage` suivant l'onglet actif (CL5b-2), `#stage` décrit l'onglet montré.
 * OG99 (D21), OH69 (D6, D7), OI75 : `openPdf` demande le mode d'import (`askPdfMode`) avant d'ouvrir un PDF déposé ou un
 * fichier Office converti (`editableOffered`), avec le drapeau `word` (boîte « document ») pour un Office ; sans la dépendance : mode page.
 * C13 (D5, D17) : `openBoard` ouvre un `.iwb` ou un `.ubz` dans un nouvel onglet ; `exportBoard` écrit une copie au format.
 */
import { type CoreDocument, type CoreFactory, type LinkedAsset, type Matrix, type PageLayout } from "../core/api";
import { carriedIds } from "../engine/frames";
import { createAssetStore, type AssetStore } from "../core/asset-store";
import { NOTHING_TO_SEND_MESSAGE, type AnnotationControl, type CapturedImage, type SendRequest, type SendResult, type SendTarget } from "../platform/annotation-port";
import type { ContainerCodec } from "../platform/container";
import {
  APP_VERSION,
  createFileController,
  DISCARD_MESSAGE,
  messageOf,
  UNREAD_ASSETS_MESSAGE,
  type FileController,
  type FileKey,
} from "../platform/controller";
import { PAGE_HEIGHT, PAGE_WIDTH, pageFrame, pageLayoutOf } from "../engine/page";
import type { PdfEngine, PdfFile, TileBitmap } from "../engine/render/pdf-port";
import { createClipboard, INTERNAL_ONLY_MESSAGE, NEWER_ITEMS_MESSAGE, TOO_BIG_ITEMS_MESSAGE, type Clipboard, type ItemsRefusal } from "../platform/clipboard";
import { createWriteWait } from "../platform/write-wait";
import { PDF_EXTENSION, RBITEM_EXTENSION, ROOMBOARD_EXTENSION, type DroppedFile, type FileHost, type HostKind, type Notify, type OpenedFile, type Point, type SaveTarget, type ShellPort, UNTITLED } from "../platform/files";
import { baseName } from "../platform/host-tauri";
import { screenToWorld } from "../engine/camera";
import { drawWebCard } from "../web/web-card";
import { activityBox, placeActivity as placeActivityCarrier, replaceActivity, type ActivityPlaceDeps } from "../activities/activity-place";
import { drawActivityCard } from "../activities/activity-card";
import type { Activity } from "../activities/activity-file";
import { activityBlock } from "../activities/activity-entry";
import { modelOf } from "../activities/catalog";
import { missingModelFile, sharedModelCode, type ModelCode } from "../activities/model-code";
import { DEFAULT_H, DEFAULT_W, MSG_VIDE, readWebInput } from "../web/web-address";
import { sharedSecret } from "../web/web-mark";
import { placeWeb, replaceWeb, type WebPlaceDeps } from "../web/web-place";
import type { CodeBlock } from "../web/web-file";
import { PASTE_MAX_CHARS, PASTE_TOO_BIG, tableFromHtml, tsvGrid, type TableGrid } from "../platform/html-table";
import { decodeImage, type ImageDecoder, type ImageTarget } from "../platform/image-import";
import { createImporter, WEB_MAX_BYTES, type ImportReport } from "../platform/import";
import { NOT_OFFICE_PAGE_MESSAGE, originalChangedMessage, wordOpenConsentMessage, type OfficeOpenFile, type OriginalChange } from "../platform/office-import";
import type { LinkedMedia } from "../platform/media-import";
import type { Model3dDeps } from "../platform/model3d-handlers";
import { isAbsoluteLink, linkRoot, pathKey, relativeLink, resolveLink } from "../platform/media-link";
import { insertTableGrid } from "../platform/table-insert";
import type { TypedFiles } from "../platform/typed-files";
import type { BoardSession } from "./board-session";
import { joinServerMessage, createContainerIO, missingOf, typed } from "./container-io";
import { fenetresOf, withFenetres, type WindowsBridge } from "./fenetres-file";
import { createFragmentOps, SELECTION_NAME, tabSessionView, type InsertOutcome } from "./fragments";
import { IDENTITY_MATRIX } from "../core/shapes";
import { capturePage, type PageBackdrop } from "./desktop-page";
import type { CapturedResource } from "./library";
import { renderPageThumb, renderThumbnail, type ThumbDeps, type ThumbPdfPages } from "./thumbnail";
import { createThumbPdfPages, type ThumbPdfCache } from "./thumb-pdf-pages";
import { sharePdfFiles, type PdfOpener } from "../engine/render/pdf-shared";
import { type OverlayProducer, type PdfLib, type RasterPage } from "./pdf-export";
import { createRecovery, type RecoverySnapshot } from "./recovery";
import { decodeRecovery, type RecoveryDocument } from "./recovery-file";
import { createRecoveryOffer, toResume, type RecoverableDocument } from "./recovery-offer";
import type { CopyTarget, RecoveryStore } from "../platform/recovery-store";
import type { RecentFiles } from "../platform/recent-files";
import { createTabs, TOO_MANY_TABS, type TabEntry, type TabKind, type Tabs } from "./tabs";

import type { SelectionAction } from "./toolbar-host";
import type { BoardFile } from "./board-convert";
import { writePdfFile } from "./pdf-convert";
import { PDF_SCAN_MESSAGE, type EditablePdfDeps } from "./pdf-editable";
import type { PdfImportMode } from "./pdf-mode";
import type { BoardFormat, BoardPorts } from "./board-io";
import type { FontLoader } from "../platform/font-loader";
import { fontNoticeToast, showToast } from "../ui/toast";
import { boardExportName, boardSavedMessage, isOpenedWithWarnings, stem } from "./board-files";
import { prudentFontAvailable } from "./word-fonts";
import { editableOffered, exportBlocked, exportBoardDocument, exportFailedMessage, isOfficeConverted, openBoardDocument, openFailedMessage, openPdfDocument, OFFICE_SCAN_MESSAGE, type OpenedDocument } from "./open-export";

export { CODEC_FALLBACK_MESSAGE } from "./container-io";
export { PDF_NO_PAGE_MESSAGE, pdfFirstPagesMessage } from "./pdf-convert";

/** C12 : avis de l'import et de l'export PDF (PF7, PF19, PC10). */
export const BUSY_MESSAGE = "Opération en cours";
export const pdfExportedMessage = (pages: number): string => `PDF exporté (${pages} page${pages > 1 ? "s" : ""})`;
/** Nom proposé (PF19) : `<base> annoté.pdf` si une page d'origine est recopiée, sinon `<base>.pdf`. */
export const exportPdfName = (tabName: string, annotated: boolean): string =>
  `${stem(tabName, ROOMBOARD_EXTENSION)}${annotated ? " annoté" : ""}${PDF_EXTENSION}`;
/** C11b (P9) : nom du nouvel onglet d'un envoi. */
export const CAPTURE_TAB_NAME = "Capture du bureau";
/** C11b (P25) : asset de la capture (empreinte SHA-256 par le magasin). */
export const CAPTURE_ASSET_NAME = "capture-du-bureau.png";
export const CAPTURE_MIME = "image/png";

/** OT34 (C10) : réponse à « Enregistrer avant de fermer ? ». */
export type UnsavedAnswer = "save" | "discard" | "cancel";
/** OT34 (C1) : une saisie ouverte (texte, case) entre dans la copie au plus tard après ce temps. */
export const TYPED_MS = 10_000;
const alreadyOpenMessage = (name: string): string => `${name} est déjà ouvert dans un autre onglet : cette copie demandera où l'enregistrer.`;
/** Un disque qui ne répond plus ne retient pas la fermeture. */
const DROP_WAIT_MS = 2000;

export interface TabSession {
  readonly board: BoardSession;
  readonly files: FileController;
  /** Octets des images de l'onglet (R12). */
  readonly assets: AssetStore;
}

/** C11a : ce que l'espace de travail demande au contrôleur d'annotation (`app/annotation.ts`). */
export type AnnotationGate = Pick<AnnotationControl, "state" | "exit" | "dropOnZone" | "close">;

/** C11a (P3, P4) : sorte, état « modifié », activation, onglet remplacé. */
interface TabOptions {
  readonly kind?: TabKind;
  readonly dirty?: boolean;
  readonly activate?: boolean;
  readonly replace?: string;
}

/** OU4 : où va un export à la place de la boîte d'enregistrement ; faux : rien n'est parti. */
export type ExportSink = (name: string, bytes: Uint8Array) => Promise<boolean>;

/** OH1 (D14, H2-2) : attente au plus, avant l'onglet d'un tableau blanc, des faces livrées qu'il cite. */
export const FONT_WAIT_MS = 2000;

export interface WorkspaceDeps {
  /** C15 (X39) : rendu 3D partagé et lecteur de ZIP pour l'import ; absent : fichiers 3D refusés comme avant. */
  readonly model3d?: Model3dDeps;
  readonly core: CoreFactory;
  /** Disposition d'une page d'onglet neuf (profil actif, `behavior.pageMode`) ; absent : paysage. */
  readonly pageMode?: () => PageLayout;
  readonly host: FileHost;
  /** Pour `data-fichiers`. */
  readonly kind: HostKind;
  readonly shell: ShellPort;
  /** OH73 : bulle d'avis de l'app (non modale, lue au lecteur d'écran) pour les avis de fin d'import d'un PDF ; absente :
   *  ces avis passent par `shell.notify`. Un échec reste dans `shell.notify`. */
  readonly toast?: (text: string) => void;
  /** Conteneur avec assets (R7, R10) : `createPageCodec(loadFormatsModule)` dans l'amorce, un faux dans les tests. */
  readonly codec: ContainerCodec;
  /** Magasin d'un onglet (R12) ; défaut `createAssetStore()`. */
  makeAssets?(): AssetStore;
  /** Décodeur des images importées (tests) ; défaut : celui du navigateur. */
  readonly decode?: ImageDecoder;
  /** Lecture d'un classeur dans un Worker jetable (C10b, F28) : `createSheetReader` dans l'amorce ; absent : `.xlsx` refusé. */
  readSheet?(file: Blob): Promise<TableGrid>;
  /** Lecture du HTML collé en document inerte (tests) ; défaut : `DOMParser` « text/html ». */
  parseHtml?(html: string): Document;
  /** Document du premier onglet. */
  readonly first: CoreDocument;
  makeSession(doc: CoreDocument, assets: AssetStore): Promise<BoardSession>;
  /** Attendue après `host.onDrop` et avant `launch` (écart T87). */
  dropReady(): Promise<void>;
  /** Fichiers du lancement (Tauri : `() => launchFiles(ipc)`) ; absent hors coque. */
  launch?(): Promise<readonly DroppedFile[]>;
  readonly now: () => string;
  readonly newId: () => string;
  /** C3 (Z8) : défaut presse-papiers interne seul. */
  readonly clipboard?: Clipboard;
  /** C3 (Z11) : absent → « Exporter » sans effet. */
  readonly itemFiles?: TypedFiles;
  /** C12 (PF11, PF12) : moteur PDF de la page (`createPdfEngine(loadPdfjs)` dans l'amorce) ; absent : `.pdf` refusé. */
  readonly pdf?: PdfEngine;
  /** OG99 (D21) : mode d'import d'un PDF déposé, importé ou passé au lancement (boîte « Comment importer ce PDF ? ») ;
   *  OH69 (D6) : aussi d'un document Word converti, `word` vrai (boîte « Comment importer ce document ? »).
   *  null : Annuler. Absent (tests, CLI) : mode page, aucune question. */
  /** OI77 (D12) : lit la page montrée d'un document scanné importé en mode « modifiable » (la carte vaut la lecture, aucune
   *  autre question) ; lancée une fois l'onglet ouvert, à la place de l'avis du scan. Absent (tests, CLI) : l'avis seul. */
  readonly readScan?: () => boolean | void;
  askPdfMode?(name: string, word?: boolean): Promise<PdfImportMode | null>;
  /** OG99 (D24, D25) : extraction, sonde des polices, décodeur, attente entre deux pages, marque d'attente et mesures du
   *  mode modifiable ; absent : mode page, aucune question. */
  readonly editable?: EditablePdfDeps;
  /** C12 (PF19) : écriture du PDF exporté (`PDF_TYPE`) ; absent : « Exporter en PDF… » sans effet. */
  readonly pdfFiles?: TypedFiles;
  /** C12 (PF21) : `loadPdfLib` (import dynamique) dans l'amorce. */
  loadPdfLib?(): Promise<PdfLib>;
  /** C12 (DAPF3) : producteur de superposition d'un onglet, sur `doc`, copie prise au départ de l'export. */
  overlay?(tab: TabSession, doc: CoreDocument): OverlayProducer;
  /** C12 (PF20) : page `index` du PDF `blob` rendue en PNG par pdf.js, repli quand `pdf-lib` refuse le PDF ; absent : null. */
  rasterPage?(blob: Blob, index: number): Promise<RasterPage | null>;
  /** Fin de l'export (réussi, refusé ou en erreur) : libère ce que `rasterPage` a gardé ouvert (un document par blob). */
  rasterClose?(): void;
  /** C14 (M30) : lie un média déposé par son chemin (coque) ; transmis à l'importeur ; absent : aucun média lié. */
  linkMedia?(path: string): Promise<LinkedMedia>;
  /** C14 (M31) : accorde à nouveau le fichier lié `path` s'il existe avec la taille `size` ; absent (web) : liens non lus.
   *  OS9 (H11) : « server » : serveur jamais joint par un geste, rien d'ouvert ; à redemander avec `confirmed`. */
  relinkMedia?(path: string, size: number, docPath: string | null, confirmed: boolean): Promise<boolean | "server">;
  /** C4 (D12) : vignette des ressources ajoutées ; absent : ressource sans vignette (pastille du type). */
  thumbnail?: ThumbDeps;
  /** C4 (U25, D19) : `.rbpack` déposé ou passé au lancement, importé dans la bibliothèque ; transmis à l'importeur. */
  importPack?(name: string, bytes: Uint8Array): Promise<boolean>;
  /** C13 (D3, D6) : ZIP (Worker ZIP, mode `board`) et XML (Worker jetable du module `formats`) ; absent : `.iwb`, `.ubz` refusés. */
  readonly board?: BoardPorts;
  /** C13 (D17) : écriture des copies (`IWB_TYPE`, `UBZ_TYPE`) ; absentes : « Enregistrer une copie au format … » sans effet. */
  readonly iwbFiles?: TypedFiles;
  readonly ubzFiles?: TypedFiles;
  /** C16 (O4, O35) : conversion d'un fichier Office de la coque en PDF (lu par morceaux, dossier libéré) ; absent (web) :
   *  « exportez en PDF depuis Office ». Transmis à l'importeur. */
  convertOffice?(path: string, word?: boolean): Promise<Blob>;
  /** C16 (O24) : la coque a un convertisseur ; faux : « installez… » sans lire le fichier, `.xlsx` en valeurs. Absent : vrai. Transmis à l'importeur. */
  readonly officeConverter?: boolean;
  /** C16 (O20) : envoie l'original à la coque, qui l'ouvre avec l'application du système. */
  openOriginal?(file: { readonly name: string; readonly blob: Blob }, word?: boolean): Promise<void>;
  /** OS76 : la coque dit si deux chemins nomment le même fichier (lecteur réseau) ; absente (web) : le texte seul. */
  sameFile?(a: string, b: string): Promise<boolean>;
  /** C16 (O22) : la coque accorde sa copie `id` et émet un dépôt ; la page ne nomme jamais un chemin. */
  reimportOriginal?(id: string): Promise<void>;
  /** C16 (O21) : « original modifié » émis par la coque ; rend le désabonnement. */
  onOriginalChanged?(cb: (e: OriginalChange) => void): () => void;
  /** C11a (P17, P18, P25) : contrôleur d'annotation, relu à chaque appel (il est créé après l'espace de travail). */
  annotation?(): AnnotationGate | null;
  /** C11a (P25) : sortie de l'application, relancée après la sortie de l'annotation ; absent (web) : rien n'est relancé. */
  quit?(): Promise<void>;
  /** OT34 (C10) : question à trois choix, noms des documents modifiés ; absente (tests) : `shell.confirm`, sans « Enregistrer ». */
  askUnsaved?(names: readonly string[]): Promise<UnsavedAnswer>;
  /** OT34 (C11) : un document vient d'être enregistré. */
  saved?(): void;
  /** OT34 (C1) : rangement des copies de reprise ; absent (tests, stockage refusé) : aucune copie. */
  readonly recovery?: RecoveryStore;
  /** OT34 (S5) : derniers fichiers, tenus par la coque ; absent (web) : aucune liste. */
  readonly recents?: RecentFiles;
  /** OH1 (D11 à D16) : chargeur des polices livrées de la page ; absent (tests) : ni attente, ni bandeau des polices. */
  readonly fonts?: FontLoader;
}

export interface Workspace {
  readonly tabs: Tabs<TabSession>;
  active(): TabSession;
  /** `path` (R1) : chemin du fichier déposé ou du lancement, pour les liens relatifs quand la cible n'est pas `tauri`. */
  openDocument(file: { readonly name: string; readonly bytes: Uint8Array; readonly target: SaveTarget | null; readonly path?: string | null }): Promise<boolean>;
  newBlank(): Promise<void>;
  /** Question si l'onglet est modifié ; dernier onglet : un vierge d'abord (CL5b-5). */
  close(id: string): Promise<boolean>;
  importFiles(files: readonly DroppedFile[], at?: Point | null): Promise<ImportReport>;
  /** OG99 (D21) : fichiers du lancement (lus par `createWorkspace` après l'écoute du dépôt), importés une seule fois ;
   *  appelée par l'amorce après `mountApp`, car un PDF y attend la réponse de la boîte que monte `App`. */
  openLaunched(): Promise<void>;
  /** personnalisation-1b (Q22) : fenêtre des fonds ouverte, tout dépôt natif va à `h` (« Mes fonds ») au lieu de la page ;
   *  null : dérivation retirée, le dépôt reprend son chemin. */
  setDropDiverter(h: ((files: readonly DroppedFile[]) => Promise<void>) | null): void;
  /** personnalisation-1b (Q22) : boîte d'ouverture du système (« Importer une image… ») ; annulée : liste vide. */
  pickFiles(): Promise<readonly DroppedFile[]>;
  /** Miniature de la page `pageId` de l'onglet `tab` (DA7), `width` en pixels du tampon ; null sans peintre ou sans page. */
  /** OI86 : `signal` annulé (page modifiée de nouveau) : null, sans peindre. */
  pageThumb(tab: TabSession, pageId: string, width: number, signal?: AbortSignal): Promise<ImageBitmap | Blob | null>;
  /** Tableau HTML collé (C10b, F19) dans l'onglet actif, centre de la vue ; vrai si le collage est pris (tableau posé
   *  ou refusé pour sa taille), faux sans tableau lisible (PC9). */
  pasteTable(html: string): Promise<boolean>;
  /** Point 15 : texte à tabulations collé (sans HTML), même chemin que le HTML ; faux sans grille lisible. */
  pasteText(text: string): Promise<boolean>;
  /** OI69 : adresse de page ou code d'intégration collé, posé au centre de la vue de l'onglet actif ; faux si le texte n'est
   *  ni l'un ni l'autre (repli sur les images jointes) ; un refus est dit par `say` et compte pour pris. */
  pasteWeb(text: string): Promise<boolean>;
  /** OI69 : feuille « Page web » : pose la page de `text` ; null si posée, sinon le message à montrer dans la feuille. */
  addWebPage(text: string): Promise<string | null>;
  /** OI69 : « Ouvrir dans le navigateur » : adresse de la page web sélectionnée, par `ShellPort.openLink` ; faux sinon. */
  openWebPage(): boolean;
  /** OI69 (T13) : « Image de secours » : choisit une image (boîte d'ouverture du système) qui remplace la carte de la page web
   *  sélectionnée, dans la même étape d'annulation ; l'adresse reste dans le bloc `iTXt`. Faux : annulé, pas une image, ou rien à faire. */
  chooseCardImage(): Promise<boolean>;
  /** OI69 (T8) : pose un bloc de code au centre de la vue (640 × 400), marqué ; vrai si posé. */
  placeCodeBlock(b: CodeBlock): Promise<boolean>;
  /** OI69 (T8) : remplace le bloc `id` (une étape d'annulation) ; `garder` recopie la marque de `b` telle quelle. */
  saveCodeBlock(id: string, b: CodeBlock, trust: "marquer" | "garder"): Promise<boolean>;
  /** OI69 (T8) : contenu et marque vérifiée du bloc `id` de l'onglet actif ; null si ce n'est pas un bloc lu. */
  codeBlockOf(id: string): { readonly block: CodeBlock; readonly trusted: boolean } | null;
  /** OI69 (T8) : demande d'édition d'un bloc (« Modifier », double toucher du titre) ; rend l'arrêt de l'écoute. */
  onBlockEdit(cb: (id: string) => void): () => void;
  /** OI82 : pose une activité (au centre de la vue, ou centrée au point du tableau `at`) sans la sélectionner ; faux si refusée.
   *  `clearLeft` (OK15) : px écran laissés libres à gauche (panneau d'options déplié), en plus de la barre latérale. */
  placeActivity(a: Activity, at: Point | null, clearLeft?: number): Promise<boolean>;
  /** OI82 : remplace l'activité `id` par `a`, même place, même rang (une étape d'annulation). */
  saveActivity(id: string, a: Activity): Promise<boolean>;
  /** OI82 : l'activité connue de l'image `id` ; null pour une inconnue, une illisible ou toute autre image. */
  activityOf(id: string): Activity | null;
  /** OI82 : écouteurs de « Modifier l'activité » et du double toucher du titre d'une activité. */
  onActivityEdit(cb: (id: string) => void): () => void;
  requestActivityEdit(id: string): void;
  /** OI82 (réalisé par T14) : copie une activité en bloc de code ; absent, « Voir et modifier le code » n'existe pas. */
  copyActivityAsCode?(a: Activity, from: string | null): Promise<boolean>;
  /** OI69 (T8) : prévient les écouteurs de `onBlockEdit` (branché sur `SessionShared.onWebEdit`). */
  requestBlockEdit(id: string): void;
  /** C3 : une sélection existe dans l'onglet actif (écouteurs `copy` et `cut`). */
  hasSelection(): boolean;
  /** C3 (Z8) : copie la sélection ; `cut` : puis la supprime, en une étape. */
  copySelection(cut: boolean): Promise<void>;
  /** C3 (PC1) : objets collés, ou refus à dire ; vrai si pris. */
  pasteItems(items: Uint8Array | ItemsRefusal): Promise<boolean>;
  /** C3 : bouton « Coller », presse-papiers interne ; faux s'il est vide. */
  pasteInternal(): Promise<boolean>;
  /** C3 (Z11) : écrit la sélection en `Sélection.rbitem` ; faux sans sélection, sans port ou boîte annulée. */
  exportSelection(): Promise<boolean>;
  /** C3 (Z12) : « Insérer des pages… » : boîte d'ouverture, pages après la page montrée. */
  insertPages(): Promise<boolean>;
  /** C12 (PF2, PF7 à PF10, Q1) : PDF ouvert dans un nouvel onglet ; faux si refusé (avis déjà dit).
   *  C16 (O16) : `original`, fichier Office converti, gardé comme second asset. */
  openPdf(file: { readonly name: string; readonly blob: Blob; readonly original?: Blob }): Promise<boolean>;
  /** C12 (PF19 à PF21) : « Exporter en PDF… » de l'onglet actif ; faux sans port, refusé, onglet fermé ou boîte annulée. */
  exportPdf(opts?: { readonly wholePages?: boolean; readonly sink?: ExportSink }): Promise<boolean>;
  /** OI77 (D8) : page `index` d'un PDF de l'onglet rendue en entier (`scale` pixels par point, `w` × `h` pixels) ; null : PDF absent ou illisible. */
  pdfPageBitmap(tab: TabSession, asset: string, index: number, scale: number, w: number, h: number): Promise<TileBitmap | null>;
  /** C13 (D5, Q1) : tableau `.iwb` (ZIP ou XML) ou `.ubz` dans un nouvel onglet ; faux si refusé (avis déjà dit). */
  openBoard(file: BoardFile): Promise<boolean>;
  /** C13 (D17, D18) : copie de l'onglet actif au format ; faux sans port, refusé ou boîte annulée. */
  exportBoard(format: BoardFormat, sink?: ExportSink): Promise<boolean>;
  /** OU4 : l'onglet montré tel qu'un enregistrement l'écrirait ; null : refusé (avis dit). Il ne devient pas « enregistré ». */
  boardCopy(): Promise<{ readonly name: string; readonly bytes: Uint8Array } | null>;
  /** C4 (D13, D14) : ressource posée dans l'onglet actif ; `at` client, null = centre de la vue. */
  insertResource(bytes: Uint8Array, name: string, at: Point | null): Promise<InsertOutcome>;
  /** OT79 : ressource de la bibliothèque en image, grand côté `max`, pour la face d'un dé ; null : illisible. */
  resourceImage(bytes: Uint8Array, max?: number): Promise<Blob | null>;
  /** C4 (D1, D2, D12) : sélection ou grille de la page de l'onglet actif, en `.rbitem`, avec sa vignette ; null : avis dit. */
  captureResource(what: "selection" | "grid"): Promise<CapturedResource | null>;
  /** C4 (D10) : question de confirmation (suppression, Vider) ; faux si la boîte échoue. */
  ask(message: string): Promise<boolean>;
  say: Notify;
  /** C3 : action de la rangée « Sélection ». */
  selection(a: SelectionAction): void;
  canPaste(): boolean;
  onClipboard(cb: () => void): () => void;
  /** OH1 (D13) : une face livrée est arrivée, tous les onglets déjà redessinés ; rend le désabonnement. */
  onFontsReady(cb: () => void): () => void;
  anyDirty(): boolean;
  /** Raccourcis de fichier vers l'onglet actif ; vrai si pris. */
  key(e: FileKey): boolean;
  /** Cmd+Q (macOS) : question si un onglet est modifié, puis `quit`. */
  quitRequested(quit: () => Promise<void>): Promise<void>;
  /** C16 (O19, O20) : « Modifier dans l'application d'origine » sur la page montrée ; faux sans port, sans original ou
   *  refusé (avis dit). */
  editOriginal(): Promise<boolean>;
  /** C11a (P3) : l'onglet d'annotation, créé vierge et non montré s'il n'existe pas ; null à 12 onglets (avis dit). */
  annotationTab(): Promise<TabSession | null>;
  /** C11a (P4) : document de l'onglet en `.roomboard` (la sorte d'onglet n'est pas écrite, P26). */
  encodeTab(tab: TabSession): Promise<Uint8Array>;
  /** OJ7 : l'App prête ses fenêtres du temps : enregistrées dans chaque `.roomboard` écrit, rouvertes à l'ouverture. */
  bindWindows(bridge: WindowsBridge | null): void;
  /** C11a (P4) : document de l'onglet d'annotation remplacé (même place, même id, même cible, « modifié ») ; false si
   *  illisible ou sans onglet d'annotation. */
  replaceAnnotation(bytes: Uint8Array): Promise<boolean>;
  /** OT36 (C25) : retire l'onglet d'annotation resté vierge (jamais écrit, jamais enregistré) ; la fenêtre reste. */
  dropEmptyAnnotation(): void;
  /** OS4 (W2-5) : encre d'annotation arrivée en retard, dans un nouvel onglet « modifié » (elle n'est dans aucun fichier) ;
   *  faux si illisible ou 12 onglets ouverts (avis dit). */
  openRecovered(bytes: Uint8Array): Promise<boolean>;
  /** OT34 (C1) : encre en cours dans la fenêtre d'annotation (fichier de `recovery-file.ts`) : elle entre dans la copie de
   *  reprise de l'onglet d'annotation, dont le document ne change qu'à la sortie. */
  backupAnnotation(bytes: Uint8Array): Promise<void>;
  /** OT34 (C1) : documents laissés par un RoomBoard arrêté net ; une copie abîmée est dite et retirée. Ne rejette jamais. */
  recoverable(): Promise<readonly RecoverableDocument[]>;
  /** OT34 : « Reprendre » : un onglet « modifié » par document ; à appeler pendant le geste. */
  recover(docs: readonly RecoverableDocument[]): Promise<void>;
  /** OT34 : « Supprimer » : les copies disparaissent. */
  forget(docs: readonly RecoverableDocument[]): Promise<void>;
  /** OV82 : noms de tout le travail qui n'est dans aucun fichier : onglets modifiés, encre d'annotation en copie, copies de
   *  reprise sans onglet. */
  unsavedWork(): Promise<readonly string[]>;
  /** OT34 : copies des documents ouverts ici, abandonnées si la page se ferme après la question du navigateur. */
  recoveryCopies(): readonly string[];
  /** OT34 : un fichier est en train de s'écrire. */
  writing(): boolean;
  /** OT34 : changements abandonnés avant un rechargement accepté : leurs copies sont retirées. */
  discardCopies(): Promise<void>;
  /** OT34 (S5) : rouvre un des derniers fichiers ; faux si refusé (avis dit). */
  openRecent(path: string): Promise<boolean>;
  /** OS4 (W2-5) : version du document de l'onglet d'annotation ; null : aucun onglet. */
  annotationVersion(): number | null;
  /** C11b (P14) : pose (image) ou retire (null) le fond de la page `page` (rang ; absent : page montrée) de l'onglet
   *  d'annotation ; faux sans onglet d'annotation. */
  setAnnotationBackdrop(image: CapturedImage | null, page?: number): Promise<boolean>;
  /** C11b (P17) : fond image de la première page de l'onglet d'annotation, celle où `annotate` s'ouvre (jamais la page
   *  montrée dans la fenêtre principale) ; null : aucun. */
  annotationBackdrop(): PageBackdrop | null;
  /** C11b (P3, P6 à P11) : page envoyée (capture ou fond figé, encre de la page de la vue) après la page montrée de
   *  l'origine, en une étape, ou dans un nouvel onglet ; null : rien inséré (avis dit). */
  sendCapture(o: SendRequest): Promise<SendResult | null>;
  dispose(): void;
}

const titleOf = (kind: TabKind | undefined, name: string): string => (kind === "annotation" ? name.replace(UNTITLED, "Annotation") : name);

/** Ce que l'espace de travail sait d'un onglet : son entrée, son id, le dernier titre voulu par son contrôleur. */
interface Slot {
  readonly kind: TabKind;
  tab: TabSession | null;
  id: string;
  title: string;
  /** M31 : chemin absolu de chaque lien tenté à l'ouverture, par id (le magasin passe avant) ; repris au retour d'annotation (OE77). */
  readonly lost: ReadonlyMap<string, string>;
  /** OT34 : fichier de l'onglet et son état à la dernière lecture ou écriture ; null : aucun, ou état inconnu. */
  known: CopyTarget | null;
}

/** C14 (M30) : à l'enregistrement en coque, chaque lien connu du magasin est réécrit relatif au document cible ; hors
 *  historique, version inchangée (`relinkAssets`) : l'onglet enregistré reste non modifié. */
function relinkFor(doc: CoreDocument, assets: AssetStore, t: SaveTarget, lost: ReadonlyMap<string, string>): void {
  if (t.kind !== "tauri") return;
  const links = doc.linkedAssets().flatMap((l): LinkedAsset[] => {
    const abs = assets.linked(l.id) ?? lost.get(l.id); // un lien introuvable à l'ouverture est gardé (M31)
    return abs === undefined ? [] : [{ id: l.id, path: relativeLink(t.path, abs) }];
  });
  if (links.length > 0) doc.relinkAssets(links);
}

/** Ordre fixe : premier onglet, `host.onDrop`, `await dropReady()`, puis `launch()` ; `openLaunched()` les importe. */
export async function createWorkspace(deps: WorkspaceDeps): Promise<Workspace> {
  let launched: readonly DroppedFile[] = [];
  const { core, host, shell } = deps;
  const tabs = createTabs<TabSession>(deps.newId);
  const slots = new Map<TabSession, Slot>();
  let shown: TabSession | null = null;
  // OH1 (D13, DA2) : une face livrée arrivée redessine chaque onglet, puis prévient les abonnés (vignettes de l'interface).
  const fontWatchers = new Set<() => void>();
  const stopFonts =
    deps.fonts?.onReady(() => {
      for (const t of tabs.list()) t.session.board.engine.redraw();
      for (const cb of [...fontWatchers]) cb();
    }) ?? ((): void => undefined);

  // Relais tel quel (OF6) : la nature de l'avis n'est transmise que si l'appelant l'a donnée.
  const say: Notify = async (...a) => {
    try {
      await shell.notify(...a);
    } catch (e) {
      console.warn(`RoomBoard : ${a[0]} (boîte indisponible : ${messageOf(e)})`);
    }
  };
  // OJ37 : un avis d'ouverture « avec avertissements » est un succès avec réserves : nature « warning », jamais l'icône d'erreur.
  const sayOpened = (n: string): Promise<void> => (isOpenedWithWarnings(n) ? say(n, "warning") : say(n));
  // Collage d'une grille (HTML ou texte tabulé) : la taille est contrôlée avant toute analyse, l'analyse n'a lieu qu'une fois ;
  // vrai si pris (tableau posé ou refusé pour sa taille), faux sans onglet ou sans grille lisible.
  const pasteGrid = async (raw: string, toGrid: (raw: string) => TableGrid | null): Promise<boolean> => {
    const t = tabs.active()?.session;
    if (t === undefined) return false;
    if (raw.length > PASTE_MAX_CHARS) {
      await say(PASTE_TOO_BIG);
      return true;
    }
    const grid = toGrid(raw);
    if (grid === null) return false;
    await insertTableGrid(imageTarget(t), grid, null, 0, say);
    return true;
  };
  /** OI69 : ce que la pose d'un élément web demande à un onglet (une étape d'annulation, jamais `Fill`). */
  // OR90 (W1-8) : la pose attend (secret, carte, empreinte) ; onglet fermé entre-temps : document libéré, rien n'est lu.
  const webDeps = (t: TabSession): WebPlaceDeps => ({
    assets: t.assets,
    runAll: (cmds) => {
      if (released.has(t)) return [];
      const change = t.board.engine.runAll(cmds);
      return change === null ? [] : change.ids.filter((id) => !change.removed.includes(id));
    },
    element: (id) => {
      if (released.has(t)) return null;
      const el = t.board.doc.element(id);
      const page = t.board.doc.pageIds().find((p) => t.board.doc.elementIds(p).includes(id));
      return el?.kind === "image" && page !== undefined ? { page, el } : null;
    },
    rank: (id) => {
      if (released.has(t)) return 0;
      const page = t.board.doc.pageIds().find((p) => t.board.doc.elementIds(p).includes(id));
      return page === undefined ? 0 : t.board.doc.elementIds(page).indexOf(id);
    },
    secret: sharedSecret,
    card: drawWebCard,
  });
  /** Marges (px écran) que les îlots prennent sur la vue : haut (barres d'outils et palette), bas (barre de vue et bande de l'activité), gauche (barre latérale). */
  const ISLAND_TOP = 140;
  const ISLAND_BOTTOM = 128;
  const ISLAND_LEFT = 144;
  const CODE_W = 640;
  const CODE_H = 400;
  const blockEditors = new Set<(id: string) => void>();
  const activityEditors = new Set<(id: string) => void>();
  /** OI82 : mêmes dépendances que le web, avec la carte de l'activité. */
  /** Cadre (monde) de la page active, pour borner la pose d'une activité ; null en Infini. */
  const pageBoundsOf = (t: TabSession) => {
    const p = t.board.doc.page(t.board.engine.state().page);
    return p === null ? null : pageFrame(p);
  };
  /** Partie du tableau (monde) laissée libre par les îlots : on retire le haut (barres d'outils), le bas (barre de vue et
   * bande de l'activité, posée sous la boîte) et la gauche (barre latérale) ; la pose reste dans cette partie. */
  const viewBoundsOf = (t: TabSession, clearLeft = 0) => {
    const cam = t.board.engine.camera();
    const w = t.board.stage.clientWidth;
    const h = t.board.stage.clientHeight;
    const [x0, y0] = screenToWorld(cam, Math.max(Math.min(ISLAND_LEFT, w / 4), clearLeft), Math.min(ISLAND_TOP, h / 4));
    const [x1, y1] = screenToWorld(cam, w, h - Math.min(ISLAND_BOTTOM, h / 4));
    return { x0, y0, x1, y1 };
  };
  const activityDeps = (t: TabSession): ActivityPlaceDeps => ({ ...webDeps(t), card: drawActivityCard });
  const indexEntryOf = (t: TabSession | undefined, id: string) => {
    const el = t?.board.doc.element(id);
    return el?.kind === "image" ? t?.board.webIndex.peek(el.image.asset) ?? null : null;
  };
  /** OI69 : texte → page posée au centre de la vue ; "vide" : ni adresse ni code ; sinon le refus à dire. */
  const placeWebText = async (text: string): Promise<"posé" | "vide" | string> => {
    const t = tabs.active()?.session;
    if (t === undefined || text.length > PASTE_MAX_CHARS) return "vide";
    const input = readWebInput(text, parseHtml);
    if (input === null) return "vide";
    if (input.kind === "refus") return input.message;
    const w = input.w ?? DEFAULT_W;
    const h = input.h ?? DEFAULT_H;
    const [cx, cy] = screenToWorld(t.board.engine.camera(), t.board.stage.clientWidth / 2, t.board.stage.clientHeight / 2);
    await placeWeb(webDeps(t), t.board.engine.state().page, { v: 1, type: "page", url: input.url, title: input.title }, [1, 0, 0, 1, cx - w / 2, cy - h / 2], w, h);
    return "posé";
  };
  const ask = async (message: string): Promise<boolean> => {
    try {
      return await shell.confirm(message);
    } catch (e) {
      console.warn(`RoomBoard : question abandonnée (${messageOf(e)})`);
      return false; // rien n'est abandonné si la boîte échoue
    }
  };

  /** Montre l'onglet actif : l'ancien rend les ids, le nouveau les prend (CL5b-2) ; titre de la fenêtre. */
  const show = (): void => {
    const next = tabs.active()?.session ?? null;
    if (next === shown) return;
    shown?.board.deactivate();
    shown = next;
    if (next === null) return;
    next.board.activate();
    const slot = slots.get(next);
    if (slot !== undefined && slot.title !== "") shell.setTitle(slot.title);
  };

  const mark = (slot: Slot): void => {
    const tab = slot.tab;
    if (tab === null) return;
    const ds = tab.board.stage.dataset;
    ds["fichiers"] = deps.kind;
    ds["modifie"] = tab.files.isDirty() ? "1" : "0";
    ds["fichier"] = tab.files.name();
    ds["tab"] = slot.id;
  };

  /** Shell d'un onglet : aucune garde (celle de la fenêtre suffit), titre transmis seulement s'il est montré. */
  const tabShell = (slot: Slot, kind: TabOptions["kind"]): ShellPort => ({
    confirm: (m) => shell.confirm(m),
    notify: (...a) => shell.notify(...a),
    guardClose: () => () => undefined,
    openLink: (url) => shell.openLink?.(url),
    setTitle(raw) {
      // OS18 : l'onglet d'annotation sans nom se lit « Annotation », comme dans la barre d'onglets (C11a, P3).
      const title = titleOf(kind, raw);
      slot.title = title;
      if (slot.tab !== null && tabs.active()?.session === slot.tab) shell.setTitle(title);
    },
  });

  /** OS4 (H2) : écrit la saisie ouverte de `tab` ; vrai si elle n'est pas dans le document. Après une panique du cœur
   *  (R7-1), l'écriture lève mais l'enregistrement et la fermeture doivent rester possibles. */
  const held = (tab: TabSession): boolean => {
    try {
      return tab.board.engine.checkpoint();
    } catch (e) {
      console.warn(`RoomBoard : saisie en cours non écrite (${messageOf(e)})`);
      return true;
    }
  };

  const released = new WeakSet<TabSession>();
  /** OI75, OI86 : fonds PDF des miniatures de page, un cache par onglet (document partagé avec l'écran par
   *  `board.openPdf`) ; rendu à la fermeture de l'onglet. */
  const thumbPdfs = new Map<TabSession, ThumbPdfCache>();
  /** Ouvreur de l'onglet : le bail partagé avec l'écran, sinon un ouvreur partagé propre à l'onglet (miniatures et lecture). */
  const pdfOpeners = new Map<TabSession, PdfOpener>();
  const pdfOpenerOf = (tab: TabSession): PdfOpener | undefined => {
    const pdf = deps.pdf;
    if (pdf === undefined) return undefined;
    let open = pdfOpeners.get(tab);
    if (open === undefined) {
      open = tab.board.openPdf ?? sharePdfFiles((asset) => {
        const blob = tab.assets.get(asset);
        return blob === undefined ? null : pdf.open(blob);
      });
      pdfOpeners.set(tab, open);
    }
    return open;
  };
  const thumbPdfPages = (tab: TabSession): ThumbPdfPages | undefined => {
    const open = pdfOpenerOf(tab);
    if (open === undefined) return undefined;
    let cache = thumbPdfs.get(tab);
    if (cache === undefined) thumbPdfs.set(tab, (cache = createThumbPdfPages(open)));
    return cache;
  };
  /** OV82 : onglets fermés dont la copie est restée, seule trace du travail (cœur en panne). */
  const leftCopies: string[] = [];
  const release = (tab: TabSession): void => {
    if (recovery?.copies().some(([t]) => t === tab) === true) leftCopies.push(toResume(titleOf(slots.get(tab)?.kind, tab.files.name())));
    recovery?.leave(tab); // abandonnée avant, sinon gardée (« Fermer quand même », cœur en panne)
    released.add(tab);
    thumbPdfs.get(tab)?.dispose();
    thumbPdfs.delete(tab);
    pdfOpeners.delete(tab);
    slots.delete(tab);
    tab.files.dispose();
    tab.board.dispose();
  };

  const makeAssets = deps.makeAssets ?? (() => createAssetStore());
  const relinkMedia = deps.relinkMedia;
  /** M31 : chemin absolu (résolu contre le dossier d'origine) de chaque lien tenté à l'ouverture, par `docPath` puis id. */
  const lostLinks = new Map<string, string>();
  /** OS9 (H11) : réponses « se connecter à ce serveur ? », une par racine, oubliées après chaque ouverture. */
  const serverAnswers = new Map<string, boolean>();
  /** M31 : lien absolu tel quel, relatif résolu par le chemin du document (null sans lui), puis accordé par la coque. */
  const relink = async (docPath: string | null, link: LinkedAsset, size: number): Promise<string | null> => {
    if (relinkMedia === undefined) return null;
    const abs = docPath === null ? (isAbsoluteLink(link.path) ? link.path : null) : resolveLink(docPath, link.path);
    if (abs === null) return null;
    lostLinks.set(`${docPath ?? ""}\0${link.id}`, abs);
    try {
      let found = await relinkMedia(abs, size, docPath, false);
      if (found === "server") {
        const root = linkRoot(abs);
        const yes = serverAnswers.get(root) ?? (await ask(joinServerMessage(baseName(abs), root)));
        serverAnswers.set(root, yes);
        found = yes && (await relinkMedia(abs, size, docPath, true));
      }
      return found === true ? abs : null;
    } catch {
      return null;
    }
  };
  /** M31 : liens tentés par la dernière lecture de `docPath`, retirés de `lostLinks` (ceux du magasin n'y servent pas). */
  const takeLost = (docPath: string | null, doc: CoreDocument | undefined): Map<string, string> => {
    serverAnswers.clear();
    const lost = new Map<string, string>();
    for (const l of doc?.linkedAssets() ?? []) {
      const key = `${docPath ?? ""}\0${l.id}`;
      const abs = lostLinks.get(key);
      if (abs !== undefined) lost.set(l.id, abs);
      lostLinks.delete(key);
    }
    return lost;
  };
  let windows: WindowsBridge | null = null;
  const io = createContainerIO({ core, codec: deps.codec, say, makeAssets, ...(relinkMedia ? { relink } : {}) });
  // Vignette (D29) : une relecture en échec n'est qu'une vignette en moins, dite à la console, jamais par une boîte.
  const thumbIo = createContainerIO({ core, codec: deps.codec, say: async (m) => console.warn(`RoomBoard : vignette non rendue (${m})`), makeAssets });
  /** Une ressource de la bibliothèque en image ; `max` : grand côté, celui d'une vignette par défaut. Null : illisible. */
  const resourceImage = async (bytes: Uint8Array, max?: number): Promise<Blob | null> => {
    if (deps.thumbnail === undefined) return null;
    const read = await thumbIo.read("vignette", bytes, ["fragment", "grid"]);
    if (read === null || read.kind === "document") return null;
    try {
      return await renderThumbnail(read.doc, read.assets, read.kind, deps.thumbnail, max);
    } catch (e) {
      console.warn(`RoomBoard : vignette non rendue (${messageOf(e)})`);
      return null;
    } finally {
      read.doc.free();
    }
  };
  const clipboard = deps.clipboard ?? createClipboard(null);
  const fragments = createFragmentOps<TabSession>({ io, core, now: deps.now, appVersion: APP_VERSION, say, alive: (t) => !released.has(t), view: tabSessionView });
  /** Nom dit dans les messages d'un collage (aucun fichier). */
  const PASTE_NAME = "presse-papiers";

  /** Onglet qui reçoit les images (R3) : session active, magasin de l'onglet, moteur, rectangle du stage. */
  const imageTarget = (t: TabSession): ImageTarget => ({
    assets: t.assets,
    alive: () => !released.has(t),
    page: () => t.board.engine.state().page,
    camera: () => t.board.engine.camera(),
    stageRect: () => t.board.stage.getBoundingClientRect(),
    // DA4 : cadre de la page cible ; null en Infini (rien n'est coupé), 1920 × 1080 sans page lisible.
    frame: () => {
      const p = t.board.doc.page(t.board.engine.state().page);
      return p === null ? { x0: 0, y0: 0, x1: PAGE_WIDTH, y1: PAGE_HEIGHT } : pageFrame(p);
    },
    measure: () => t.board.measure,
    textStyle: () => t.board.engine.textStyle(),
    run: (cmd) => t.board.engine.run(cmd),
    // OG92 : page neuve d'une feuille de classeur, au format de la page `after`, sans la montrer.
    addPage: (after) => {
      const v = t.board.doc.page(after);
      return t.board.engine.run({ type: "AddPage", after, ...(v !== null ? { mode: pageLayoutOf(v) } : {}) })?.pages[0] ?? null;
    },
    // Z10 : le `.rbitem` déposé s'insère dans cet onglet ; refus déjà dit par `fragments`.
    insertFragment: async (rbitem, at, index, name) => (await fragments.insertResource(t, rbitem, baseName(name), at, index)) === "inserted",
  });

  // OT34 (C1) : copie de reprise de chaque document modifié.
  const store = deps.recovery;
  /** Encre reçue de la fenêtre d'annotation, plus récente que le document de l'onglet, et son rang. */
  const ink = new WeakMap<TabSession, { readonly doc: RecoveryDocument; readonly n: number }>();
  const snapshot = (tab: TabSession): RecoverySnapshot | null => {
    const slot = slots.get(tab);
    if (slot === undefined) return null;
    const { doc } = tab.board;
    const linked = doc.linkedAssets();
    const isLinked = new Set(linked.map((l) => l.id));
    const cited = doc.citedAssets().filter((a) => !isLinked.has(a.id));
    const blobs = tab.assets.pick(cited.map((a) => a.id)).present;
    const mime = new Map(cited.map((a) => [a.id, a.mime]));
    const drawn = ink.get(tab)?.doc;
    const [manifest, ybin] = drawn === undefined ? doc.saveParts(deps.now(), APP_VERSION) : [drawn.manifest, drawn.ybin];
    const target = tab.files.target();
    return {
      header: {
        name: tab.files.name(),
        annotation: tabs.list().some((t) => t.session === tab && t.kind === "annotation"),
        pages: drawn?.header.pages ?? doc.pageIds().length,
        media: blobs.map(([id, b]) => ({ id, mime: mime.get(id) ?? b.type, size: b.size })),
        file: target !== null && target.kind !== "download",
        links: Object.fromEntries(linked.map((l) => [l.id, tab.assets.linked(l.id) ?? slot.lost.get(l.id) ?? l.path])),
        windows: windows?.snapshot() ?? null,
      },
      manifest,
      ybin,
      blobs,
      target: slot.known?.target === target ? slot.known : null,
    };
  };
  const recovery =
    store === undefined
      ? null
      : createRecovery<TabSession>({
          store,
          snapshot,
          // Un rang d'encre vaut un changement : la partie entière reste celle du document.
          version: (t) => t.board.doc.version() + (ink.get(t)?.n ?? 0) / 2 ** 20,
          dirty: (t) => t.files.isDirty() || ink.has(t),
          busy: () => tabs.active()?.session.board.engine.inContact() ?? false,
          warn: (m) => (deps.toast === undefined ? void say(m) : deps.toast(m)),
        });
  /** Retient l'état du fichier de l'onglet ; la coque le note aussi parmi les derniers fichiers. */
  const know = async (slot: Slot, target: SaveTarget | null): Promise<void> => {
    slot.known = null;
    if (target === null || store === undefined) return;
    const stamp = await store.stamp(target).catch(() => null);
    if (stamp !== null) slot.known = { target, stamp };
  };
  const typing =
    recovery === null
      ? null
      : setInterval(() => {
          const engine = tabs.active()?.session.board.engine;
          try {
            if (engine !== undefined && !engine.inContact()) engine.checkpoint();
          } catch {
            // cœur en panne : déjà dit par le filet de la page
          }
        }, TYPED_MS);

  /** OT36 (C25) : sessions créées sans fichier (tableau neuf, onglet d'annotation) : seules retirables. */
  const bornBlank = new WeakSet<TabSession>();
  async function addTab(
    doc: CoreDocument,
    opened: { readonly name: string; readonly target: SaveTarget | null } | null,
    assets: AssetStore = makeAssets(),
    lost: ReadonlyMap<string, string> = new Map(),
    opts: TabOptions = {},
  ): Promise<TabSession | null> {
    let board: BoardSession;
    try {
      board = await deps.makeSession(doc, assets);
    } catch (e) {
      try {
        doc.free();
      } catch {
        // déjà libéré par la session qui a échoué
      }
      await say(`Nouvel onglet impossible : ${messageOf(e)}`);
      return null;
    }
    const slot: Slot = { kind: opts.kind ?? "board", tab: null, id: "", title: "", lost, known: null };
    // PC3 : hôte de l'onglet ; la cible choisie par la boîte fixe les chemins relatifs des médias liés avant l'encodage.
    const tabHost: FileHost = {
      kind: host.kind,
      open: () => host.open(),
      pick: () => host.pick(),
      onDrop: (h) => host.onDrop(h),
      save: (encode, to) =>
        host.save((t) => {
          relinkFor(board.doc, assets, t, lost);
          return encode(t);
        }, to),
    };
    const files = createFileController({
      encode: async (now, appVersion) => withFenetres(await io.encode(board.doc, assets, now, appVersion, { kind: "document" }), windows?.snapshot() ?? null),
      importFiles: (f) => ws.importFiles(f, null),
      exportPdf: () => ws.exportPdf(),
      settle: () => void held(tab),
      saved(target) {
        void know(slot, target);
        deps.saved?.();
      },
      saveBlocked: () => (missingOf(board.doc, assets).length > 0 ? UNREAD_ASSETS_MESSAGE : null),
      versions: board.engine,
      host: tabHost,
      shell: tabShell(slot, opts.kind),
      opened,
      ...(opts.dirty === true ? { dirty: true } : {}),
      openInTab: (f) => ws.openDocument(f),
      newTab: () => ws.newBlank(),
      now: deps.now,
      appVersion: APP_VERSION,
    });
    const tab: TabSession = { board, files, assets };
    slot.tab = tab;
    if (opened === null) bornBlank.add(tab);
    slots.set(tab, slot);
    let id: string;
    let replaced: TabSession | null = null;
    try {
      if (opts.replace !== undefined) {
        // C11a (P4) : même entrée (id, sorte, place, actif) ; jamais `close` + `openDocument`, qui déplaceraient l'onglet.
        const old = tabs.list().find((t) => t.id === opts.replace);
        if (old === undefined || tabs.replace(opts.replace, tab) === null) throw new Error("onglet d'annotation introuvable");
        replaced = old.session;
        id = opts.replace;
      } else {
        id = tabs.add(opts.kind ?? "board", tab, opts.activate ?? true).id;
      }
    } catch (e) {
      release(tab);
      await say(messageOf(e));
      return null;
    }
    if (replaced !== null) recovery?.move(replaced, tab);
    if (replaced !== null) release(replaced); // après le `show()` de `tabs.replace` : désactivée avant d'être libérée
    slot.id = id;
    mark(slot);
    files.onChange(() => {
      mark(slot);
      recovery?.touch(tab);
    });
    if (recovery !== null) board.engine.onContactEnd(() => recovery.contactEnded(tab));
    void know(slot, files.target());
    recovery?.touch(tab); // « modifié » d'emblée (envoi, retour d'annotation)
    return tab;
  }

  const readSheet = deps.readSheet;
  const linkMedia = deps.linkMedia;
  // vocabulaire : nom de fichier ou type technique, jamais montré
  const parseHtml = deps.parseHtml ?? ((s: string) => new DOMParser().parseFromString(s, "text/html"));
  const importPack = deps.importPack;
  const convertOffice = deps.convertOffice;
  const importer = createImporter({
    openDocument: (f) => ws.openDocument(f),
    notify: say,
    full: () => tabs.full(),
    target: () => {
      const t = tabs.active()?.session;
      return t === undefined ? null : imageTarget(t);
    },
    maxBytes: deps.kind === "tauri" ? null : WEB_MAX_BYTES,
    ...(deps.decode ? { decode: deps.decode } : {}),
    ...(readSheet ? { readSheet } : {}),
    ...(deps.pdf ? { openPdf: (f: { readonly name: string; readonly blob: Blob }) => ws.openPdf(f) } : {}),
    ...(deps.board ? { openBoard: (f: BoardFile) => ws.openBoard(f) } : {}),
    ...(linkMedia ? { linkMedia } : {}),
    ...(deps.model3d ? { model3d: deps.model3d } : {}),
    ...(importPack ? { importPack } : {}),
    // C16 (O4, O5) : coque seulement ; le PDF converti s'ouvre par `openPdf`, l'original gardé.
    ...(convertOffice && deps.pdf
      ? {
          convertOffice,
          confirm: ask,
          ...(deps.officeConverter === undefined ? {} : { officeConverter: deps.officeConverter }),
          openOffice: (f: OfficeOpenFile) => ws.openPdf({ name: f.name, blob: f.pdf, original: f.original }),
        }
      : {}),
  });
  const anyDirty = (): boolean => tabs.list().some((t) => t.session.files.isDirty());
  /** OS4 (H2) : « modifié » jugé à une fermeture : la saisie ouverte est d'abord écrite ; retenue par une composition,
   *  elle compte comme une modification. */
  const unsaved = (tab: TabSession): boolean => {
    try {
      return held(tab) || tab.files.isDirty();
    } catch {
      return true; // cœur en panne (R7-1) : même sa version est illisible ; la question est posée, la fenêtre se ferme
    }
  };
  /** OT34 (C10) : rien n'empêche plus de fermer `entries` : tout est enregistré, ou l'enseignant abandonne ses changements (et
   *  leur copie de reprise). Un enregistrement annulé ou en échec arrête tout. */
  let settling = false;
  const dropsDone = async (): Promise<void> => {
    if (recovery !== null) await Promise.race([recovery.settled(), new Promise((r) => setTimeout(r, DROP_WAIT_MS))]);
  };
  const shownNameOf = (t: TabEntry<TabSession>): string => titleOf(t.kind, t.session.files.name());
  const settle = async (entries: () => readonly TabEntry<TabSession>[]): Promise<boolean> => {
    let left = entries().filter((t) => unsaved(t.session));
    if (left.length > 0 && settling) return false; // la question est déjà à l'écran
    settling ||= left.length > 0;
    const mine = left.length > 0;
    try {
      while (left.length > 0) {
        const names = left.map(shownNameOf);
        const answer = deps.askUnsaved === undefined ? ((await ask(DISCARD_MESSAGE)) ? "discard" : "cancel") : await deps.askUnsaved(names);
        if (answer === "cancel") return false;
        if (answer === "discard") {
          for (const t of left) abandon(t.session);
          break;
        }
        for (const t of left) {
          tabs.activate(t.id); // la boîte d'enregistrement parle du document montré
          if (!(await t.session.files.run("save"))) return false;
        }
        // Changé pendant l'écriture : redemandé. Une saisie retenue (texte vidé) ne l'est pas deux fois.
        left = entries().filter((t) => {
          try {
            return t.session.files.isDirty();
          } catch {
            return true;
          }
        });
      }
      await dropsDone();
      return true;
    } finally {
      if (mine) settling = false;
    }
  };
  const broken = (tab: TabSession): boolean => {
    try {
      tab.board.doc.version();
      return false;
    } catch {
      return true;
    }
  };
  /** Copie retirée, sauf si le cœur est en panne : l'enseignant n'a pas pu enregistrer, elle est tout ce qui lui reste. */
  const abandon = (tab: TabSession): void => {
    if (broken(tab)) return;
    void recovery?.drop(tab).catch((e: unknown) => console.warn(`RoomBoard : copie de reprise non retirée (${messageOf(e)})`));
  };
  const anyUnsaved = (): boolean => tabs.list().filter((t) => unsaved(t.session)).length > 0; // tous écrits, sans s'arrêter au premier
  /** OS4 (H4) : écritures en cours, tous onglets ; null : aucune. */
  const anyWriting = (): Promise<void> | null => {
    const all = tabs.list().flatMap((t) => t.session.files.writing() ?? []);
    return all.length === 0 ? null : Promise.all(all).then(() => undefined);
  };
  const gate = (): AnnotationGate | null => deps.annotation?.() ?? null;
  /** OT36 (C25) : jamais touché : ni écrit (l'annulation compte : `canRedo`), ni instrument posé, ni nom, ni fichier. */
  const pristine = (tab: TabSession): boolean => {
    // Né vierge : un fichier « Sans titre » ouvert porte le même nom, sans cible ni historique, et n'est pas vide.
    // Un trait sous le stylet n'est pas encore dans le document : il compte comme écrit.
    if (!bornBlank.has(tab) || tab.board.engine.inContact() || unsaved(tab) || tab.files.name() !== UNTITLED || tab.files.target() !== null) return false;
    const s = tab.board.engine.state();
    return !s.canUndo && !s.canRedo;
  };
  /** OT36 (C25) : retrait sans question ni attente, jamais du dernier onglet. */
  const discard = (entry: TabEntry<TabSession>): void => {
    if (tabs.list().length > 1 && pristine(entry.session) && tabs.remove(entry.id) !== null) release(entry.session);
  };
  /** OT36 (C25) : onglets quittés par un import. Un import en plusieurs fichiers vise encore l'onglet de départ : le
   *  retrait attend la fin de tous les imports, et se rejuge alors. */
  let importing = 0;
  const abandoned: TabEntry<TabSession>[] = [];
  const dropAbandoned = (left: TabEntry<TabSession> | null = null): void => {
    if (left !== null && left.kind === "board") abandoned.push(left);
    if (importing > 0) return;
    for (const e of abandoned.splice(0)) if (tabs.list().some((t) => t.session === e.session)) discard(e);
  };

  /** C11b : onglet d'annotation, s'il existe. */
  const annotationEntry = () => tabs.list().find((t) => t.kind === "annotation");
  /** C11b (P14, P17) : fond image d'une page (asset cité, taille lue) ; null : aucun, ou fond d'une autre sorte. */
  const imageBackdropOf = (tab: TabSession, page: string): PageBackdrop | null => {
    const b = tab.board.doc.page(page)?.backdrop ?? null;
    if (b === null || b.kind !== "image" || b.w === null || b.h === null) return null;
    const ref = tab.board.doc.asset(b.asset);
    return ref === null ? null : { ref, w: b.w, h: b.h };
  };
  /** C11b (P25) : capture mise au magasin `assets` (empreinte SHA-256). */
  const putCapture = async (assets: AssetStore, image: CapturedImage): Promise<PageBackdrop> => {
    const blob = typed(image.blob, CAPTURE_MIME);
    const id = await assets.put(blob);
    return { ref: { id, name: CAPTURE_ASSET_NAME, mime: CAPTURE_MIME, size: blob.size }, w: image.width, h: image.height };
  };

  let exporting = false;
  const quitWait = createWriteWait(ask);
  let diverter: ((files: readonly DroppedFile[]) => Promise<void>) | null = null;
  /** OS14 : ouvertures en cours par chemin ; le contrôle « déjà ouvert » d'un double-clic attend l'onglet du précédent. */
  const opening = new Map<string, Promise<boolean>>();
  /** OR90 (W1-6) : onglet déjà ouvert sur le même fichier (chemin de la coque, ou poignée du navigateur) : deux onglets
   *  sur une cible s'écrasent à l'enregistrement, ce qu'un avis dit. */
  const tabOfTarget = async (target: SaveTarget | null): Promise<string | null> => {
    for (const t of tabs.list()) {
      const other = t.session.files.target();
      if (target?.kind === "tauri" && other?.kind === "tauri") {
        if (pathKey(other.path) === pathKey(target.path)) return t.id;
        // Même nom seulement : un onglet sur un partage absent ne doit pas ralentir les autres ouvertures.
        const sameName = baseName(other.path).toLowerCase() === baseName(target.path).toLowerCase();
        if (sameName && (await deps.sameFile?.(other.path, target.path).catch(() => false)) === true) return t.id;
      }
      if (target?.kind === "fsa" && other?.kind === "fsa") {
        const h = target.handle as { isSameEntry?(o: unknown): Promise<boolean> };
        if (other.handle === target.handle || (await h.isSameEntry?.(other.handle)) === true) return t.id;
      }
    }
    return null;
  };
  const openFile = async (file: Parameters<Workspace["openDocument"]>[0], opts: TabOptions = {}): Promise<boolean> => {
    const path = file.target?.kind === "tauri" ? pathKey(file.target.path) : null;
    if (path === null) return openTab(file, opts);
    // Sans `await` quand rien n'est en cours : sinon deux appels simultanés passeraient tous deux le contrôle.
    for (let busy = opening.get(path); busy !== undefined; busy = opening.get(path)) await busy.catch(() => false);
    const done = openTab(file, opts);
    opening.set(path, done);
    try {
      return await done;
    } finally {
      opening.delete(path);
    }
  };
  const openTab = async (file: Parameters<Workspace["openDocument"]>[0], opts: TabOptions): Promise<boolean> => {
    const name = baseName(file.name); // jamais un chemin affiché (`\\?\C:\…` compris)
    if (tabs.full()) {
      await say(TOO_MANY_TABS);
      return false;
    }
    const target = file.target;
    const docPath = target?.kind === "tauri" ? target.path : (file.path ?? null); // R1
    const read = await io.read(name, file.bytes, "document", docPath);
    const lost = takeLost(docPath, read?.doc);
    if (read === null) return false;
    const already = await tabOfTarget(file.target); // cherché avant l'ajout : le nouvel onglet porterait la même cible
    // OS14 : lu en partie (double-clic, lancement ou Ctrl+O), ou cible déjà tenue par un onglet : jamais réécrit sans le
    // demander.
    const kept = read.unread || read.partial === true || already !== null ? null : file.target;
    const added = (await addTab(read.doc, { name, target: kept }, read.assets, lost, opts)) !== null;
    // OJ7 : les fenêtres du temps du fichier se rouvrent (arrêtées) ; un fichier sans elles s'ouvre comme avant.
    const saved = added && windows !== null ? fenetresOf(file.bytes) : null;
    if (saved !== null) windows?.restore(saved);
    if (added && already !== null) await say(alreadyOpenMessage(name));
    return added;
  };
  const offer = store === undefined || recovery === null ? null : createRecoveryOffer({ store, recovery, io, core, say, ask, makeAssets, ...(deps.thumbnail ? { thumbnail: deps.thumbnail } : {}) });
  const ws: Workspace = {
    tabs,
    async backupAnnotation(bytes) {
      const doc = await decodeRecovery(bytes);
      const tab = annotationEntry()?.session;
      if (tab === undefined || recovery === null) return;
      ink.set(tab, { doc, n: (ink.get(tab)?.n ?? 0) + 1 });
      recovery.touch(tab, true); // OT85 : la fenêtre d'annotation a déjà attendu le calme
    },
    recoverable: async () => offer?.list() ?? [],
    async recover(docs) {
      if (offer === null) return;
      const start = tabs.list();
      // Dit après la reprise : un avis qui attend une réponse laisserait l'onglet écrire une seconde copie avant d'adopter la sienne.
      const twice: string[] = [];
      const opened = await offer.restore(docs, async (r) => {
        if (tabs.full()) {
          await say(TOO_MANY_TABS);
          return null;
        }
        // Fichier déjà ouvert (double-clic au lancement, deux copies du même) : jamais deux onglets sur une cible (OR90).
        const already = r.target !== null && (await tabOfTarget(r.target)) !== null;
        const tab = await addTab(r.doc, { name: r.name, target: already ? null : r.target }, r.assets, r.links, { dirty: true });
        if (tab !== null && already) twice.push(r.name);
        if (tab !== null && r.windows !== null) windows?.restore(r.windows);
        return tab;
      });
      for (const name of twice) await say(alreadyOpenMessage(name));
      // L'onglet vide du lancement, jamais touché, ne sert plus à rien.
      const only = start.length === 1 ? start[0]! : null;
      if (opened > 0 && only !== null && only.kind === "board" && only.session === first && !only.session.files.isDirty() && only.session.files.name() === UNTITLED && only.session.files.target() === null) await ws.close(only.id);
    },
    forget: async (docs) => offer?.forget(docs),
    async unsavedWork() {
      const open = tabs.list().filter((t) => unsaved(t.session) || ink.has(t.session)).map(shownNameOf);
      return [...open, ...leftCopies, ...((await offer?.kept()) ?? [])];
    },
    recoveryCopies: () => (recovery?.copies() ?? []).flatMap(([tab, copy]) => (broken(tab) ? [] : [copy])),
    writing: () => anyWriting() !== null,
    async discardCopies() {
      for (const t of tabs.list()) if (unsaved(t.session)) abandon(t.session); // la seule encre d'une annotation perdue reste
      await dropsDone();
    },
    async openRecent(path) {
      let file: OpenedFile;
      try {
        file = await deps.recents!.open(path);
      } catch (e) {
        await say(messageOf(e));
        return false;
      }
      return ws.openDocument(file);
    },
    active() {
      const tab = tabs.active();
      if (tab === null) throw new Error("aucun onglet");
      return tab.session;
    },
    openDocument: (file) => openFile(file),
    openRecovered: (bytes) => openFile({ name: "Annotation récupérée.roomboard", bytes, target: null }, { dirty: true }),
    async openPdf(file) {
      const name = baseName(file.name);
      const pdf = deps.pdf;
      if (pdf === undefined) return false;
      if (tabs.full()) {
        await say(TOO_MANY_TABS);
        return false;
      }
      // OG99 (D21), OH69 (D6, D7), OI75 : question pour un PDF déposé ou importé et pour tout fichier Office converti
      // (`editableOffered`, le prédicat d'`openPdfDocument`), avec ses deux ports ; boîte « document » pour un Office.
      const editable = deps.editable;
      const source = { name, original: file.original };
      let mode: PdfImportMode = "page";
      if (editable !== undefined && deps.askPdfMode !== undefined && editableOffered(source)) {
        const asked = await deps.askPdfMode(name, isOfficeConverted(source));
        if (asked === null) return false; // Annuler : compté en échec, sans message (H2-8, OH69 D13)
        mode = asked;
      }
      let opened: OpenedDocument;
      try {
        // OI9 : polices d'un Word converti, règle prudente (`prudentFontAvailable`) : la page ne lit pas la liste des
        // polices de la machine, seulement une sonde par nom.
        const fonts = deps.fonts;
        const fontAvailable = fonts === undefined ? undefined : prudentFontAvailable((f) => fonts.available(f));
        opened = await openPdfDocument({ name, blob: file.blob, original: file.original }, { core, pdf, makeAssets, ...(editable === undefined ? {} : { editable }), ...(fontAvailable === undefined ? {} : { fontAvailable }) }, mode);
      } catch (e) {
        await say(messageOf(e)); // message complet du produit (chiffré, illisible, sans page) : rien à préfixer
        return false;
      }
      // OI9 : polices du Word remplacées dans le bandeau d'OH1 (3 lignes au plus), puis les avis, ajoutés dessous (OH73).
      const fontToast = fontNoticeToast(opened.fontNotices ?? []);
      if (fontToast !== null) showToast(fontToast.message, fontToast.ms);
      // Avant l'onglet, comme avant (D4) ; OH73 : dans la bulle, qui ajoute chaque avis sous le précédent.
      const toast = deps.toast;
      // OI77 (D12) : sur la voie scanné, la lecture remplace l'avis.
      const offer = deps.readScan !== undefined && opened.notices.some((n) => n === PDF_SCAN_MESSAGE || n === OFFICE_SCAN_MESSAGE);
      const scanNotices = opened.notices.filter((n) => n === PDF_SCAN_MESSAGE || n === OFFICE_SCAN_MESSAGE);
      for (const n of opened.notices) {
        if (offer && (n === PDF_SCAN_MESSAGE || n === OFFICE_SCAN_MESSAGE)) continue;
        if (toast === undefined) await sayOpened(n); else toast(n);
      }
      const left = tabs.active();
      const added = (await addTab(opened.doc, { name: opened.tabName, target: null }, opened.assets)) !== null;
      if (added) dropAbandoned(left);
      // OJ7 : la lecture ne part pas (une autre tourne) : l'avis du scan, retiré plus haut, est redit.
      if (added && offer && deps.readScan?.() === false) for (const n of scanNotices) if (toast === undefined) await say(n); else toast(n);
      return added;
    },
    // OI77 : rendu propre à la lecture, hors du cache des miniatures (ni annulé par une miniature d'une autre taille, ni gardé) ;
    // le bitmap appartient à l'appelant, qui le ferme.
    async pdfPageBitmap(tab, asset, index, scale, w, h) {
      const opening = pdfOpenerOf(tab)?.(asset) ?? null;
      if (opening === null) return null;
      let file: PdfFile | null = null;
      try {
        file = await opening;
        return await file.renderTile(index, scale, { x: 0, y: 0, w, h }, new AbortController().signal);
      } catch {
        return null;
      } finally {
        file?.releasePage?.(index);
        file?.destroy();
      }
    },
    async exportPdf(opts) {
      const { pdfFiles, loadPdfLib, overlay } = deps;
      if (pdfFiles === undefined || loadPdfLib === undefined || overlay === undefined) return false;
      if (exporting) {
        await say(BUSY_MESSAGE);
        return false;
      }
      const tab = ws.active(); // onglet montré à l'appel (R3)
      held(tab); // OS4 (H2) : le texte en cours de saisie part dans l'export
      const blocked = exportBlocked(tab.board.doc, tab.assets);
      if (blocked !== null) {
        await say(blocked);
        return false;
      }
      exporting = true;
      try {
        // Copie (DAPF3), assemblage et repli fermé avant l'enregistrement : `writePdfFile` (cli-lot3, D36).
        const r = await writePdfFile(tab.board.doc, tab.assets, {
          core,
          now: () => deps.now(),
          loadPdfLib: () => loadPdfLib(),
          overlay: (copy) => overlay(tab, copy),
          alive: () => !released.has(tab),
          rasterPage: (blob, index) => (deps.rasterPage === undefined ? Promise.resolve(null) : deps.rasterPage(blob, index)),
          rasterClose: () => deps.rasterClose?.(),
          // OI68 (D22) : « Exporter en PDF (pages entières) » ; absent : une page par cadre.
          ...(opts?.wholePages === true ? { wholePages: true } : {}),
        });
        if (r === null) return false; // onglet fermé pendant l'export : rien à dire
        for (const n of r.notices) await say(n);
        const name = exportPdfName(tab.files.name(), r.annotated);
        if (opts?.sink !== undefined) return await opts.sink(name, r.bytes);
        const saved = await pdfFiles.save(name, r.bytes);
        if (saved) await say(pdfExportedMessage(r.pages), "info");
        return saved;
      } catch (e) {
        await say(exportFailedMessage(e));
        return false;
      } finally {
        exporting = false;
      }
    },
    async openBoard(file) {
      const name = baseName(file.name);
      const board = deps.board;
      if (board === undefined) return false;
      if (tabs.full()) {
        await say(TOO_MANY_TABS);
        return false;
      }
      const fonts = deps.fonts;
      let opened: OpenedDocument;
      try {
        opened = await openBoardDocument(
          { ...file, name },
          { core, ports: board, makeAssets, decode: deps.decode ?? ((b, k) => decodeImage(b, k)), now: deps.now, appVersion: APP_VERSION, ...(fonts === undefined ? {} : { available: (f: string) => fonts.available(f) }) },
        );
      } catch (e) {
        await say(messageOf(e)); // « Ouverture impossible (<nom>) : … », composé par openBoardDocument
        return false;
      }
      // OH1 (D14) : premier dessin à la bonne largeur : faces livrées attendues au plus FONT_WAIT_MS.
      if (fonts !== undefined && opened.faces !== undefined) await fonts.load(opened.faces, FONT_WAIT_MS);
      const left = tabs.active();
      if ((await addTab(opened.doc, { name: opened.tabName, target: null }, opened.assets)) === null) return false;
      dropAbandoned(left);
      // OH1 (D16, DA3) : polices remplacées dans le bandeau, sans rien arrêter.
      const fontToast = fontNoticeToast(opened.fontNotices ?? []);
      if (fontToast !== null) showToast(fontToast.message, fontToast.ms);
      for (const n of opened.notices) await sayOpened(n); // après l'onglet, comme avant (D4)
      return true;
    },
    async boardCopy() {
      const tab = ws.active();
      held(tab);
      if (missingOf(tab.board.doc, tab.assets).length > 0) {
        await say(UNREAD_ASSETS_MESSAGE);
        return null;
      }
      const bytes = withFenetres(await io.encode(tab.board.doc, tab.assets, deps.now(), APP_VERSION, { kind: "document" }), windows?.snapshot() ?? null);
      return { name: `${tab.files.name().replace(/\.roomboard$/i, "")}.roomboard`, bytes };
    },
    async exportBoard(format, sink) {
      const board = deps.board;
      const files = format === "iwb" ? deps.iwbFiles : deps.ubzFiles;
      if (board === undefined || files === undefined) return false;
      if (exporting) {
        await say(BUSY_MESSAGE);
        return false;
      }
      const tab = ws.active(); // onglet montré à l'appel (R3)
      held(tab); // OS4 (H2) : le texte en cours de saisie part dans l'export
      const blocked = exportBlocked(tab.board.doc, tab.assets);
      if (blocked !== null) {
        await say(blocked);
        return false;
      }
      exporting = true;
      try {
        // Copie prise au départ (DAPF3) par exportBoardDocument : fermer l'onglet pendant l'écriture ne la libère pas ;
        // libérée dès l'écriture faite, avant la boîte d'enregistrement (cli-partage, D7).
        const r = await exportBoardDocument(tab.board.doc, tab.assets, format, { ports: board, copy: { core, now: () => deps.now() } });
        const name = boardExportName(tab.files.name(), format);
        const saved = sink === undefined ? await files.save(name, r.bytes) : await sink(name, r.bytes);
        // OF6 : succès sans avertissement en information ; avec avertissements, l'avis signale une perte (erreur).
        if (saved) await say(boardSavedMessage(format, r.warnings), r.warnings.length === 0 ? "info" : "error");
        return saved;
      } catch (e) {
        await say(exportFailedMessage(e));
        return false;
      } finally {
        exporting = false;
      }
    },
    async newBlank() {
      if (tabs.full()) {
        await say(TOO_MANY_TABS);
        return;
      }
      await addTab(core.blank(deps.pageMode?.()), null);
    },
    async annotationTab() {
      const existing = tabs.list().find((t) => t.kind === "annotation");
      if (existing !== undefined) return existing.session;
      if (tabs.full()) {
        await say(TOO_MANY_TABS);
        return null;
      }
      return addTab(core.blank(), null, makeAssets(), new Map(), { kind: "annotation", activate: false });
    },
    dropEmptyAnnotation() {
      const entry = annotationEntry();
      if (entry !== undefined && !ink.has(entry.session)) discard(entry);
    },
    bindWindows(bridge) {
      windows = bridge;
    },
    encodeTab: (tab) => io.encode(tab.board.doc, tab.assets, deps.now(), APP_VERSION, { kind: "document" }),
    annotationVersion() {
      const tab = annotationEntry()?.session;
      if (tab === undefined) return null;
      return held(tab) ? NaN : tab.board.doc.version(); // saisie retenue : jamais égale, l'onglet compte comme modifié
    },
    async replaceAnnotation(bytes) {
      const entry = tabs.list().find((t) => t.kind === "annotation");
      if (entry === undefined) return false;
      const old = entry.session;
      // OE77 : les liens du document rendu (relatifs après un enregistrement) se résolvent par l'onglet remplacé.
      const known = new Map(slots.get(old)?.lost ?? []);
      for (const l of old.board.doc.linkedAssets()) {
        const abs = old.assets.linked(l.id);
        if (abs !== undefined) known.set(l.id, abs);
      }
      const read = await io.read(old.files.name(), bytes, "document", null, known);
      const lost = takeLost(null, read?.doc);
      if (read === null) return false;
      const opened = { name: old.files.name(), target: old.files.target() };
      return (await addTab(read.doc, opened, read.assets, lost, { kind: "annotation", dirty: true, replace: entry.id })) !== null;
    },
    async setAnnotationBackdrop(image, page) {
      const tab = annotationEntry()?.session;
      if (tab === undefined) return false;
      const id = (page === undefined ? undefined : tab.board.doc.pageIds()[page]) ?? tab.board.engine.state().page;
      const b = image === null ? null : await putCapture(tab.assets, image);
      const backdrop = b === null ? null : { asset: b.ref, w: b.w, h: b.h, fit: "width" as const };
      return tab.board.engine.run({ type: "SetBackdrop", page: id, backdrop }) !== null;
    },
    annotationBackdrop() {
      const tab = annotationEntry()?.session;
      const first = tab?.board.doc.pageIds()[0];
      return tab === undefined || first === undefined ? null : imageBackdropOf(tab, first);
    },
    async sendCapture(o) {
      const src = annotationEntry()?.session ?? null;
      const srcPages = src?.board.doc.pageIds() ?? [];
      const inkPage = srcPages[o.view?.page ?? 0] ?? srcPages[0] ?? null;
      const origin = o.to === "origin" ? tabs.list().find((t) => t.id === o.origin && t.kind === "board") : undefined;
      const to: SendTarget = origin === undefined ? "new" : "origin"; // P6 : origine fermée → nouvel onglet
      if (to === "new" && tabs.full()) {
        await say(TOO_MANY_TABS);
        return null;
      }
      const assets = origin?.session.assets ?? makeAssets();
      let doc: CoreDocument | null;
      try {
        let backdrop: PageBackdrop | null = null;
        if (o.image !== null) backdrop = await putCapture(assets, o.image);
        else if (o.frozen === true && src !== null && inkPage !== null) {
          // P14 : bureau figé : le fond de la page d'annotation part avec la page.
          const frozen = imageBackdropOf(src, inkPage);
          const blob = frozen === null ? undefined : src.assets.get(frozen.ref.id);
          if (frozen !== null && blob !== undefined) {
            assets.adopt(frozen.ref.id, blob);
            backdrop = frozen;
          }
        }
        // OR90 (W1-8) : origine ou annotation fermée pendant l'attente : documents libérés, rien n'est envoyé.
        if (origin !== undefined && released.has(origin.session)) {
          await say("Envoi abandonné : l'onglet d'origine a été fermé.");
          return null;
        }
        if (src !== null && released.has(src)) return null;
        const ink = src === null || inkPage === null ? null : { doc: src.board.doc, page: inkPage };
        doc = capturePage(core, ink, backdrop, o.view?.matrix ?? IDENTITY_MATRIX);
      } catch (e) {
        await say(`Envoi impossible : ${messageOf(e)}`);
        return null;
      }
      if (doc === null) {
        await say(NOTHING_TO_SEND_MESSAGE);
        return null;
      }
      if (origin === undefined) {
        // P9 : nouvel onglet ; copie sans historique (Ctrl+Z n'y retire pas le fond).
        let fresh: CoreDocument;
        try {
          const [manifest, ybin] = doc.saveParts(deps.now(), APP_VERSION);
          fresh = core.loadParts(manifest, ybin);
        } finally {
          doc.free();
        }
        const tab = await addTab(fresh, { name: CAPTURE_TAB_NAME, target: null }, assets, new Map(), { dirty: true });
        return tab === null ? null : { to, page: 1 };
      }
      const target = origin.session;
      const before = new Set(target.board.doc.pageIds());
      try {
        // P3 : une transaction, une étape ; la page insérée est montrée.
        if (target.board.engine.insertPages(doc) === null) return null;
      } finally {
        doc.free();
      }
      tabs.activate(origin.id);
      return { to, page: target.board.doc.pageIds().findIndex((p) => !before.has(p)) + 1 };
    },
    async close(id) {
      if (closing.has(id)) return false; // double clic : le second appel ne fait rien
      closing.add(id);
      try {
        return await closeTab(id);
      } finally {
        closing.delete(id);
      }
    },
    async importFiles(files, at = null) {
      importing += 1;
      try {
        return await importer.importFiles(files, at);
      } finally {
        importing -= 1;
        dropAbandoned();
      }
    },
    async openLaunched() {
      const files = launched;
      launched = [];
      if (files.length === 0) return;
      const start = tabs.active();
      try {
        await ws.importFiles(files, null);
      } catch (e) {
        console.warn(`RoomBoard : ouverture au lancement abandonnée (${messageOf(e)})`);
      }
      dropAbandoned(start); // OU32 : l'onglet vide du démarrage, s'il n'a pas servi
    },
    setDropDiverter(h) {
      diverter = h;
    },
    pickFiles: () => host.pick(),
    async pageThumb(tab, pageId, width, signal) {
      const thumb = deps.thumbnail;
      if (thumb === undefined || released.has(tab)) return null;
      const pdfPages = thumbPdfPages(tab);
      return renderPageThumb(tab.board.doc, tab.assets, pageId, width, { ...thumb, ...(pdfPages === undefined ? {} : { pdfPages }), alive: () => !released.has(tab) }, signal);
    },
    pasteTable: (html) => pasteGrid(html, (h) => tableFromHtml(h, parseHtml)),
    pasteText: (text) => pasteGrid(text, tsvGrid),
    async pasteWeb(text) {
      const r = await placeWebText(text);
      if (r === "vide") return false;
      if (r !== "posé") await say(r);
      return true;
    },
    async addWebPage(text) {
      const r = await placeWebText(text);
      return r === "posé" ? null : r === "vide" ? MSG_VIDE : r;
    },
    async placeCodeBlock(b) {
      const t = tabs.active()?.session;
      if (t === undefined) return false;
      const [cx, cy] = screenToWorld(t.board.engine.camera(), t.board.stage.clientWidth / 2, t.board.stage.clientHeight / 2);
      const id = await placeWeb(webDeps(t), t.board.engine.state().page, b, [1, 0, 0, 1, cx - CODE_W / 2, cy - CODE_H / 2], CODE_W, CODE_H);
      return id !== null;
    },
    async saveCodeBlock(id, b, trust) {
      const t = tabs.active()?.session;
      if (t === undefined) return false;
      const next = await replaceWeb(webDeps(t), id, b, trust);
      return next !== null;
    },
    async placeActivity(a, at, clearLeft = 0) {
      const t = tabs.active()?.session;
      if (t === undefined) return false;
      const cam = t.board.engine.camera();
      const [cx, cy] = at === null ? screenToWorld(cam, t.board.stage.clientWidth / 2, t.board.stage.clientHeight / 2) : [at.x, at.y];
      const k = cam.zoom > 0 ? cam.zoom : 1;
      const page = pageBoundsOf(t);
      const view = viewBoundsOf(t, clearLeft);
      const box = activityBox({ x: cx, y: cy }, { w: t.board.stage.clientWidth, h: t.board.stage.clientHeight }, k, page, view);
      // OK15 : sans page bornée (Infini), `activityBox` ignore la vue ; seule la place du panneau d'options décale le cadre.
      if (page === null && clearLeft > 0 && box.matrix[4] < view.x0) box.matrix = [box.matrix[0], box.matrix[1], box.matrix[2], box.matrix[3], view.x0, box.matrix[5]];
      const id = await placeActivityCarrier(activityDeps(t), t.board.engine.state().page, a, box.matrix, box.w, box.h);
      return id !== null;
    },
    async copyActivityAsCode(a, from) {
      const t = tabs.active()?.session;
      if (t === undefined) return false;
      const m = modelOf(a.modele);
      let code: ModelCode;
      try {
        if (m === null) throw new Error(missingModelFile(a.modele));
        code = await sharedModelCode()(m);
      } catch (e) {
        await say(e instanceof Error ? e.message : missingModelFile(a.modele));
        return false;
      }
      if (released.has(t)) return false;
      // la copie se pose à côté de l'original (boîte de l'élément décalée de 40) ; sans original : boîte de l'activité au centre
      const el = from === null ? null : t.board.doc.element(from);
      let matrix: Matrix;
      let w: number;
      let h: number;
      if (el?.kind === "image") {
        const [m0, m1, m2, m3, e, f] = el.transform;
        matrix = [m0, m1, m2, m3, e + 40, f + 40];
        w = el.image.w;
        h = el.image.h;
      } else {
        const cam = t.board.engine.camera();
        const k = cam.zoom > 0 ? cam.zoom : 1;
        const [cx, cy] = screenToWorld(cam, t.board.stage.clientWidth / 2, t.board.stage.clientHeight / 2);
        ({ matrix, w, h } = activityBox({ x: cx, y: cy }, { w: t.board.stage.clientWidth, h: t.board.stage.clientHeight }, k, pageBoundsOf(t), viewBoundsOf(t)));
      }
      const id = await placeWeb(webDeps(t), t.board.engine.state().page, activityBlock(a, code), matrix, w, h);
      if (id !== null) t.board.engine.select([id]);
      return id !== null;
    },
    async saveActivity(id, a) {
      const t = tabs.active()?.session;
      if (t === undefined) return false;
      return (await replaceActivity(activityDeps(t), id, a)) !== null;
    },
    activityOf(id) {
      const act = indexEntryOf(tabs.active()?.session, id)?.activity;
      return act?.etat === "connue" ? act.data : null;
    },
    onActivityEdit(cb) {
      activityEditors.add(cb);
      return () => {
        activityEditors.delete(cb);
      };
    },
    requestActivityEdit(id) {
      for (const cb of [...activityEditors]) cb(id);
    },
    codeBlockOf(id) {
      const entry = indexEntryOf(tabs.active()?.session, id);
      return entry?.content.type === "code" && entry.activity === undefined ? { block: entry.content, trusted: entry.trusted } : null;
    },
    onBlockEdit(cb) {
      blockEditors.add(cb);
      return () => {
        blockEditors.delete(cb);
      };
    },
    requestBlockEdit(id) {
      if (ws.activityOf(id) !== null) return ws.requestActivityEdit(id);
      for (const cb of [...blockEditors]) cb(id);
    },
    openWebPage() {
      const t = tabs.active()?.session;
      const sel = t?.board.engine.state().selectionWeb;
      const el = sel == null ? null : t?.board.doc.element(sel.id);
      const entry = el?.kind === "image" ? t?.board.webIndex.peek(el.image.asset) : null;
      if (entry?.content.type !== "page") return false;
      shell.openLink?.(entry.content.url);
      return shell.openLink !== undefined;
    },
    async chooseCardImage() {
      const t = tabs.active()?.session;
      const sel = t?.board.engine.state().selectionWeb;
      if (t === undefined || sel == null || sel.type !== "page") return false;
      const el = t.board.doc.element(sel.id);
      const entry = el?.kind === "image" ? t.board.webIndex.peek(el.image.asset) : null;
      if (entry?.content.type !== "page") return false;
      const file = (await host.pick())[0];
      if (file === undefined || !file.mime.startsWith("image/")) return false;
      const image = await createImageBitmap(await file.blob());
      try {
        const next = await replaceWeb({ ...webDeps(t), card: (c, w, h) => drawWebCard(c, w, h, { image }) }, sel.id, entry.content, "garder");
        if (next !== null) t.board.engine.select([next]);
        return next !== null;
      } finally {
        image.close();
      }
    },
    hasSelection: () => ws.active().board.engine.state().selection.length > 0,
    copySelection(cut) {
      const tab = ws.active();
      // OI68 (D8) : couper un cadre retire aussi ses membres (ce que `encodeSelection` emporte).
      const { page, selection } = tab.board.engine.state();
      const ids = carriedIds(tab.board.doc, page, selection);
      const bytes = fragments.encodeSelection(tab).then((b) => {
        if (b === null) throw new Error("sélection vide");
        return b;
      });
      fragments.resetCascade();
      // `put` est appelé ici, sans attente : l'écriture système part pendant le geste (Z8, HZ2-3).
      return clipboard.put(bytes).then(
        async (where) => {
          if (where === "internal") await say(INTERNAL_ONLY_MESSAGE);
          if (cut && !released.has(tab)) tab.board.engine.deleteElements(ids);
        },
        async (e: unknown) => {
          if (e instanceof Error && e.message === "sélection vide") return; // l'avis (images absentes) est déjà dit
          await say(`Copie impossible : ${messageOf(e)}`);
        },
      );
    },
    async pasteItems(items) {
      if (items === "newer" || items === "too-big") {
        await say(items === "newer" ? NEWER_ITEMS_MESSAGE : TOO_BIG_ITEMS_MESSAGE);
        return true;
      }
      return (await fragments.insertOutcome(ws.active(), items, PASTE_NAME, null)) !== "empty"; // pris : inséré, ou refusé avec avis (PC1) ; objet vide : avis, non pris
    },
    async pasteInternal() {
      const last = clipboard.last();
      return last === null ? false : fragments.insert(ws.active(), last, PASTE_NAME, null);
    },
    async exportSelection() {
      const files = deps.itemFiles;
      if (files === undefined) return false;
      try {
        const bytes = await fragments.encodeSelection(ws.active(), "export");
        return bytes === null ? false : await files.save(`${SELECTION_NAME}${RBITEM_EXTENSION}`, bytes);
      } catch (e) {
        await say(exportFailedMessage(e));
        return false;
      }
    },
    async insertPages() {
      const tab = ws.active(); // onglet montré à l'appel (R3) : la boîte d'ouverture peut durer
      let file: OpenedFile | null;
      try {
        file = await host.open();
      } catch (e) {
        await say(`Ouverture impossible : ${messageOf(e)}`);
        return false;
      }
      if (file === null) return false;
      return fragments.insertPages(tab, { ...file, name: baseName(file.name) });
    },
    insertResource: (bytes, name, at) => fragments.insertResource(ws.active(), bytes, name, at),
    resourceImage,
    async captureResource(what) {
      const tab = ws.active();
      const bytes = what === "grid" ? await fragments.encodeGrid(tab) : await fragments.encodeSelection(tab, "export");
      if (bytes === null) {
        if (what === "selection" && tab.board.engine.state().selection.length === 0) await say("aucune sélection, rien n'est ajouté");
        return null;
      }
      const kind = what === "grid" ? "grid" : "fragment";
      // D29 : vignette depuis la ressource relue (sélection extraite ou grille seule), jamais `tab.board.doc`.
      const thumbnail = await resourceImage(bytes);
      return { bytes, kind, thumbnail };
    },
    ask,
    say,
    selection(a) {
      const engine = ws.active().board.engine;
      const actions: Record<SelectionAction, () => void> = {
        group: () => void engine.group(),
        ungroup: () => void engine.ungroup(),
        copy: () => void ws.copySelection(false),
        paste: () => void ws.pasteInternal(),
        export: () => void ws.exportSelection(),
        mirror: () => void engine.mirrorSelection(),
        hide: () => void engine.setSelectionHidden(engine.state().selectionHidden !== true),
        angles: () => void engine.toggleAngles(),
        "rotation-center": () => void engine.centerMode(),
        "keep-original": () => void engine.setKeepOriginal(engine.state().keepOriginal !== true),
        "to-shape": () => void engine.convertToShapes(),
        "remove-center": () => void engine.removeCenter(),
        "hide-cells": () => void engine.tableShadeAll(false),
        "show-cells": () => void engine.tableShadeAll(true),
        "break-blocks": () => void engine.breakBlocks(),
        "group-blocks": () => void engine.groupBlocks(),
        "open-page": () => void ws.openWebPage(),
        "web-card-image": () => void ws.chooseCardImage(),
        // OI69 (T8) : « Modifier » ouvre l'éditeur du bloc sélectionné.
        "edit-block": () => {
          const sel = engine.state().selectionWeb;
          if (sel?.type === "code") ws.requestBlockEdit(sel.id);
        },
        "edit-activity": () => {
          const sel = engine.state().selectionWeb;
          if (sel?.type === "activite") ws.requestActivityEdit(sel.id);
        },
        duplicate: () => void engine.duplicateSelection(),
        delete: () => void engine.deleteSelection(),
        // OK16 (M16) : diagramme du tableau choisi, puis son type.
        chart: () => void engine.makeChart(),
        "chart-bars": () => void engine.setChartType("barres"),
        "chart-pie": () => void engine.setChartType("camembert"),
      };
      actions[a]();
    },
    canPaste: () => clipboard.last() !== null,
    onClipboard: (cb) => clipboard.onChange(cb),
    onFontsReady(cb) {
      fontWatchers.add(cb);
      return () => {
        fontWatchers.delete(cb);
      };
    },
    anyDirty,
    key: (e) => ws.active().files.key(e),
    async quitRequested(quit) {
      const a = gate();
      if (a !== null && a.state().active) await a.exit(); // P25 : sortie d'abord (document récupéré)
      const end = await quitWait.end(anyWriting());
      if (end === "stay") return;
      if (end === "written" && !(await settle(() => tabs.list()))) return;
      await quit();
    },
    async editOriginal() {
      const open = deps.openOriginal;
      if (open === undefined) return false;
      const tab = ws.active(); // onglet montré à l'appel (R3)
      const id = tab.board.doc.page(tab.board.engine.state().page)?.backdrop?.original ?? null;
      if (id === null) {
        await say(NOT_OFFICE_PAGE_MESSAGE);
        return false;
      }
      const blob = tab.assets.get(id);
      const info = tab.board.doc.asset(id);
      if (blob === undefined || info === null) {
        await say(UNREAD_ASSETS_MESSAGE);
        return false;
      }
      try {
        const file = { name: info.name, blob };
        try {
          await open(file);
        } catch (e) {
          if (e !== "word-consent") throw e;
          if (!(await ask(wordOpenConsentMessage(info.name)))) return false; // OS14 : refus, rien n'est ouvert
          await open(file, true);
        }
        return true;
      } catch (e) {
        await say(openFailedMessage(info.name, e));
        return false;
      }
    },
    dispose() {
      if (typing !== null) clearInterval(typing);
      recovery?.dispose();
      stopGuard();
      stopDrop();
      stopOriginal();
      stopTabs();
      stopFonts();
      fontWatchers.clear();
      for (const t of tabs.list()) release(t.session);
    },
  };
  const closing = new Set<string>();
  async function closeTab(id: string): Promise<boolean> {
    const entry = tabs.list().find((t) => t.id === id);
    if (entry === undefined) return false;
    const tab = entry.session;
    const end = await createWriteWait(ask).end(tab.files.writing());
    if (end === "stay") return false;
    if (end === "written" && !(await settle(() => tabs.list().filter((t) => t.id === id)))) return false;
    if (tabs.list().length === 1 && (await addTab(core.blank(deps.pageMode?.()), null)) === null) return false;
    if (tabs.remove(id) === null) return false;
    release(tab);
    // C11a (P13) : onglet d'annotation fermé, `annotate` détruite (sortie d'abord si active).
    if (entry.kind === "annotation") {
      void gate()
        ?.close()
        .catch((e: unknown) => console.warn(`RoomBoard : fenêtre d'annotation non fermée (${messageOf(e)})`));
    }
    return true;
  }

  const stopTabs = tabs.onChange(show);
  const first = await addTab(deps.first, null, makeAssets());
  if (first === null) throw new Error("RoomBoard : premier onglet impossible");
  // C11a (P25) : en annotation, fermeture refusée sans question, sortie, puis fermeture relancée (garde ordinaire).
  let diverting = false; // une sortie détournée en cours absorbe la suivante : une seule question
  const stopGuard = shell.guardClose(anyUnsaved, DISCARD_MESSAGE, () => {
    const a = gate();
    const quit = deps.quit;
    // OS4 (H4) : la sortie détournée attend une écriture : la fermeture suivante demande s'il faut sortir quand même.
    if (diverting && quitWait.waiting() && quit !== undefined) void ws.quitRequested(quit);
    if (a === null || !a.state().active) return diverting;
    if (diverting) return true;
    diverting = true;
    void a
      .exit()
      .then(() => (quit === undefined ? undefined : ws.quitRequested(quit)))
      .catch((e: unknown) => console.warn(`RoomBoard : fermeture abandonnée (${messageOf(e)})`))
      .finally(() => {
        diverting = false;
      });
    return true;
  }, anyWriting, () => settle(() => tabs.list()));
  // C11a (P17, P18) : en annotation, tout dépôt natif sur la fenêtre principale compte comme un dépôt sur la zone.
  // personnalisation-1b (Q22) : fenêtre des fonds ouverte, le dépôt va à « Mes fonds » (dérivation posée par la fenêtre).
  const stopDrop = host.onDrop((files, at) => {
    const a = gate();
    const divert = diverter;
    const done: Promise<unknown> =
      divert !== null ? divert(files) : a !== null && a.state().active ? a.dropOnZone(files, at) : ws.importFiles(files, at);
    void done.catch((e: unknown) => {
      console.warn(`RoomBoard : dépôt abandonné (${messageOf(e)})`);
    });
  });
  // C16 (O22) : « original modifié » → question ; oui : la coque réimporte (dépôt émis, nouvel onglet) ; non : rien, la
  // surveillance continue.
  const reimport = deps.reimportOriginal;
  const asking = new Set<string>(); // ids dont la question est ouverte : un second événement n'en pose pas une deuxième
  const stopOriginal =
    deps.onOriginalChanged?.((e) => {
      if (reimport === undefined || asking.has(e.id)) return;
      asking.add(e.id);
      void (async () => {
        try {
          if (await ask(originalChangedMessage(e.name))) await reimport(e.id);
        } finally {
          asking.delete(e.id);
        }
      })().catch((err: unknown) => {
        console.warn(`RoomBoard : réimport abandonné (${messageOf(err)})`);
      });
    }) ?? (() => undefined);
  try {
    await deps.dropReady(); // sinon un fichier émis par la coque avant l'écoute se perd (écart T87)
  } catch (e) {
    console.warn(`RoomBoard : écoute du dépôt indisponible (${messageOf(e)})`);
  }
  if (deps.launch !== undefined) {
    try {
      launched = await deps.launch();
    } catch (e) {
      console.warn(`RoomBoard : fichiers du lancement illisibles (${messageOf(e)})`);
    }
  }
  // OG99 (D21) : importés par `openLaunched`, après le montage de la boîte ; les attendre ici figeait le démarrage sur un PDF.
  return ws;
}
