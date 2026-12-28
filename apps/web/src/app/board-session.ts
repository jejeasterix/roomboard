/**
 * Session d'un onglet (lot 5b, CL5b-1, CL5b-2) : le corps de l'ancien `start()` de main.ts, une fois par onglet. Chaque
 * session a sa scène (`.rb-stage`), ses deux canvas, son moteur, son échantillonneur et sa zone de texte ; le moteur
 * reste lié à un seul document (aucun `setDocument`). Les ids `#stage`, `#scene`, `#interaction`, `#texte-edition`
 * suivent la session active (`activate`/`deactivate`). Les touches (`keydown`/`keyup`/`blur` sur `window`) sont posées
 * une fois par l'amorce et vont à la session active : la session ne pose que ses écouteurs de scène. `dispose` rend le
 * contexte WebGL2 (`choice.release()`) : `engine.dispose()` n'arrête que la boucle.
 */
import { SNAPSHOT_MIME, type Bounds, type CoreDocument, type Matrix, type PageLayout, type MediaData, type MediaElement, type Model3dElement } from "../core/api";
import { createAssetStore, type AssetStore } from "../core/asset-store";
import { displaySize } from "../core/image-params";
import { freeRooms, topBelowIslands, type Camera, type IslandBox } from "../engine/camera";
import { BUTTON_PX, GAP } from "../ui/island-place";
import type { ButtonSize } from "../toolbar";
import { BAR_ISLAND, watchIslands } from "./island-watch";
import { createPageScrollbar } from "./page-scrollbar";
import { createEngine, type Engine, type EngineState } from "../engine/engine";
import { createChartLinks } from "../charts/chart-links";
import type { Calculator } from "../core/calculator";
import { createCurveFollow } from "../curves/curve-tool";
import { createWebIndex, type WebIndex } from "../web/web-index";
import { isActivityOrWebAssetName } from "../activities/asset-names";
import { activityEntry } from "../activities/activity-entry";
import { sharedModelCode } from "../activities/model-code";
import { drawWebCard } from "../web/web-card";
import { replaceWeb, type WebPlaceDeps } from "../web/web-place";
import { blocHostUrlFor, createWebFrames } from "./web-frames";
import { sharedSecret } from "../web/web-mark";
import type { ItemStyle } from "../engine/item-style";
import { createMiddlePan } from "../engine/input/middle-pan";
import { type PredictionSource, withPrediction } from "../engine/input/predict";
import type { TouchLog } from "../engine/input/contact-log";
import type { ViewSink } from "../engine/input/gesture";
import { createRouter, SECOND_FINGER_MS, type RouterOptions } from "../engine/input/router";
import { createSampler, type InputSample, type Sampler, type SamplerOptions } from "../engine/input/sampler";
import type { Support } from "../engine/input/stats";
import { createImageCache, type BitmapDecoder } from "../engine/render/image-cache";
import { attachInkTrail, type InkLike } from "../engine/render/ink-trail";
import type { PdfEngine, PdfFile } from "../engine/render/pdf-port";
import { createPdfTiles, type PdfTiles } from "../engine/render/pdf-tiles";
import { sharePdfFiles, type PdfOpener } from "../engine/render/pdf-shared";
import type { BackdropPainter } from "../engine/render/renderer";
import { readGraphics, type GraphicsReadout } from "../engine/render/graphics";
import { chooseRenderer, type RendererChoice } from "../engine/render/select";
import { DEFAULT_CAMERA, type ModelCamera } from "../engine/render/model-frames";
import type { ModelOrbit, PieceDrag } from "../engine/tools/model-orbit";
import { trailStyleFor } from "../engine/render/trail-style";
import {
  echelonsTag,
  predictionSource,
  resolvePrediction,
  type EffectiveEchelons,
  type ParsedSettings,
  type SettingsStore,
  TRIAL_KEYS,
} from "../engine/settings";
import { boundedDpr, renderTrials } from "./render-trials";
import type { Measure } from "../engine/text-layout";
import { decodeImage, kindOfMime } from "../platform/image-import";
import { createPixelRunner, pixelNotice } from "../platform/pixel-runner";
import type { WorkerLike } from "../platform/sheet-reader";
import { createModelSessions, model3dTag, type ModelSessions, type ModelState } from "../platform/model-sessions";
import { snapshotName } from "../engine/render/solid-shadow";
import { createModelViewLoader, drawSize, snapshotSize, type ModelViewLoader } from "../platform/model-view";
import { SOLID_SNAPSHOT_LONG_SIDE, type SolidKind, type SolidSpec } from "../engine/maths/solids";
import { browserPlayerPorts, createMediaPlayers, mediaTag, type MediaPlaySpec, type MediaPlayState, type MediaPlayers, type PlayerPorts } from "../platform/media-players";
import { createEraserTool } from "../engine/tools/eraser";
import { createFillTool } from "../engine/tools/fill";
import { createPenTool } from "../engine/tools/pen";
import { createLaserTool } from "../engine/tools/laser";
import { createCellDrop } from "../engine/tools/cell-drop";
import { createSelectTool } from "../engine/tools/select";
import { createFrameDrop } from "../engine/tools/frame-drop";
import { createNoteTool, createShapeTool } from "../engine/tools/shape";
import { createTableTool } from "../engine/tools/table";
import { createTraceTool } from "../engine/tools/trace";
import { createPointTool } from "../engine/tools/point";
import { createMathsTool } from "../engine/tools/maths";
import { createPolygonTool } from "../engine/tools/polygon";
import { createFrameTool } from "../engine/tools/frame";
import { createGridZoneTool } from "../engine/tools/grid-zone";
import { isZone, placeZone, replaceZoneGrid, zoneBox, zoneGrid, zoneTemplate } from "../grid-zone";
import { gridScaleOf } from "../grid-edit";
import { type PageRect, pageFrame } from "../engine/page";
import { createSolidsTool } from "../engine/tools/solids";
import { createTraceHud } from "../ui/trace-hud";
import { createTextTool, type TextTool } from "../engine/tools/text";
import type { TableTool, TraceTool } from "../engine/tools/tool";
import type { AppBenchDeps } from "./banc";
import { lookTag } from "./backgrounds-apply";
import { createFillQueue } from "./image-fill";
import { createDetourage, type Detourage } from "./detourage";
import { createDetourageRunner } from "../detourage/lanceur";
import { createZoneMarks } from "./zone-marks";
import { stageTags } from "./stage-tags";
import { createEraserRing } from "./eraser-ring";
import { watchDpr } from "./mesure-outils";
import { createCellMenu } from "../ui/cell-menu";
import { showToast } from "../ui/toast";
import type { FontGate } from "../engine/render/canvas2d";
import { createTablePicker } from "./table-picker";
import { createTextEditor, TEXT_EDITOR_ID, type TextEditor, type TextEditorEvents } from "./text-editor";
import { createSessionSolids } from "./session-solids";

/** OT74 : épaisseur gardée pour la rangée d'une barre à taille réglée, publiée par `Island.tsx` ; null : taille du profil. */
const barRowOf = (island: Element): number | null => {
  const v = island.getAttribute("data-bar-row");
  return v === null ? null : Number(v);
};
/** OT35 : rangée d'un bouton de la taille du profil, avec ses marges : la rangée contextuelle, ou le panneau d'options replié. */
const rowOf = (bar: Element | null): number => (BUTTON_PX[bar?.getAttribute("data-size") as ButtonSize] ?? BUTTON_PX.m) + 8;

/** OT73 : vue d'une page fixe. */
const STILL: ViewSink = { panBy: () => undefined, zoomAt: () => undefined };

export { UNITS_PER_CM } from "./session-solids";

export interface SessionShared {
  /** OK16 (M15) : lecteur d'expressions ; absent : les courbes ne suivent pas le repère (annotation, tests). */
  readonly calculator?: Calculator;
  /** Conteneur des scènes (case centrale de la grille, T95) ; les zones de texte y sont aussi, hors des scènes (CL4-2). */
  readonly container: HTMLElement;
  readonly settings: SettingsStore;
  readonly parsed: ParsedSettings;
  /** Rendu par `detectSupport()`. */
  readonly support: Support;
  readonly measure: Measure;
  /** `core.version()`, pour le banc. */
  readonly coreVersion: string;
  /** Décodeur des bitmaps (tests) ; défaut : `decodeImage` du navigateur. */
  readonly decode?: BitmapDecoder;
  /** C5 (I18, DAI3) : lanceur du Worker de pixels de l'onglet ; absent : aucun calcul, images brutes. */
  readonly pixels?: () => WorkerLike;
  /** OJ83 (D3) : Worker du détourage, créé au premier « Retirer le fond » ; absent : détourage indisponible. */
  readonly detourage?: () => WorkerLike;
  /** C12 (DAPF1) : moteur PDF des fonds `pdf-page` ; absent : fond en « page PDF illisible ». */
  readonly pdf?: PdfEngine;
  /** C14 (S5) : URL lisible par la page d'un fichier vidéo lié (`convertFileSrc` dans la coque) ; absent : liens illisibles. */
  readonly mediaUrl?: (path: string) => string;
  /** C14 : fabrique de lecteurs (tests) ; défaut : un `<video>` dans le conteneur caché de la scène. */
  readonly createVideo?: PlayerPorts["createVideo"];
  /** C15 (DAX3) : rendu 3D partagé, chargé au premier « Tourner » ; absent : objets 3D dessinés par leur instantané, « echec » au clic. */
  readonly modelView?: ModelViewLoader;
  /** OI68 (T4, D29) : gabarit des cadres du cœur de l'onglet (`frameTemplateFor`) ; absent : aucun cadre ne se pose. */
  readonly frameTemplate?: () => CoreDocument;
  /** C11a (P14) : fenêtre `annotate` : rendu Canvas 2D transparent, jamais WebGL2 ; absent : rendu ordinaire. */
  readonly transparent?: boolean;
  /** Disposition d'une page neuve (profil actif, `behavior.pageMode`) ; absent : paysage. */
  readonly pageMode?: () => PageLayout;
  /** OG11 (déc. 23) : style courant gardé sur l'appareil, lu à la création du moteur ; absent ou null : style par défaut. */
  readonly itemStyle?: () => ItemStyle | null;
  /** OT93 : code de la monnaie gardée sur l'appareil, lu à la création du moteur ; absent ou null : l'euro. */
  readonly currency?: () => string | null;
  /** OT73 : annotation du bureau : la page ne suit ni le doigt, ni deux doigts, ni Main, ni Espace tenu (Jérôme, 26/12/2026,
   *  essai Windows d'OT59 : l'encre se décalait du bureau dessous). Absent : la page suit. */
  readonly fixedPage?: boolean;
  /** OT35 (C5) : un doigt a déplacé la page parce qu'un stylet a servi (`fixedPage` : il l'aurait déplacée). */
  readonly fingerPanned?: () => void;
  /** OG11 : chaque changement du style courant, pour le garder sur l'appareil. */
  readonly onItemStyle?: (s: ItemStyle) => void;
  /** OG11 : changements du style courant venus d'un autre onglet ; chaque session les applique à son moteur sans écrire la sélection. */
  readonly subscribeItemStyle?: (cb: (s: ItemStyle) => void) => () => void;
  /** OG25 (déc. 25, 30) : gomme automatique à la paume (réglage de l'appareil, ou reçu par la fenêtre d'annotation), lue
   *  à chaque pose de contact ; absent : active. */
  readonly palmEraser?: () => boolean;
  /** OJ85 (déc. 3) : relevé des touchers de la fenêtre, lu par le panneau Réglages ; absent : rien n'est relevé. */
  readonly touchLog?: TouchLog;
  /** OJ41 (T14 d'OI69) : sites autorisés pour les pages web (Réglages de l'appareil) ; absent ou vide : tout permis. */
  readonly webSites?: () => readonly string[];
  /** OJ41 : changements des réglages de l'appareil ; le calque des pages web relit alors la liste de sites. */
  readonly subscribeDevice?: (cb: () => void) => () => void;
  /** T18 (déc. 38) : ouverture d'un lien (`ShellPort.openLink`) ; absent : aucun lien ouvert. */
  readonly openLink?: (url: string) => void;
  /** OH1 (D13, DA2) : porte des polices livrées passée au moteur ; absente : faces déjà chargées seules. */
  readonly fonts?: FontGate;
  /** OI69 (T5) : menu d'une page web (appui long ou Maj+F10 sur son titre) ; absent : la page est seulement choisie. */
  readonly onWebMenu?: (id: string, at: { x: number; y: number }) => void;
  /** OI69 (T5, branché par T8) : édition d'un bloc de code (double toucher sur son titre). */
  readonly onWebEdit?: (id: string) => void;
}

/** OG11 : un seul style courant pour tous les onglets (source : l'appareil). `read` n'est appelé que tant que rien n'est connu. */
export function createSharedItemStyle(
  read: () => ItemStyle | null,
  write: (s: ItemStyle) => void,
): Pick<SessionShared, "itemStyle" | "onItemStyle" | "subscribeItemStyle"> & {
  /** Le style gardé a changé (restauration, synchronisation) : relu, et montré. */
  reload(): void;
} {
  let current: ItemStyle | null = null;
  const listeners = new Set<(s: ItemStyle) => void>();
  return {
    itemStyle: () => (current ??= read()),
    reload() {
      current = read();
      if (current !== null) for (const cb of [...listeners]) cb(current);
    },
    onItemStyle(s) {
      current = s;
      write(s);
      for (const cb of [...listeners]) cb(s);
    },
    subscribeItemStyle(cb) {
      listeners.add(cb);
      return () => {
        listeners.delete(cb);
      };
    },
  };
}

/** Réglages de lecture d'un média du document. */
export function specOf(m: MediaData): MediaPlaySpec {
  return { asset: m.asset, mediaType: m.mediaType, duration: m.duration, trimStart: m.trimStart, trimEnd: m.trimEnd, loop: m.loop, volume: m.volume };
}

/** Bitmap d'affichage d'un asset (R13, R15) : le type du Blob (posé à l'insertion ou à l'ouverture) choisit le SVG. */
const decodeBitmap: BitmapDecoder = async (blob) => (await decodeImage(blob, kindOfMime(blob.type) ?? "png")).bitmap;

/** OS11 (E3-4) : repos après le dernier geste avant de reprendre le rendu des tuiles PDF (les lettres d'un mot se suivent de plus près). */
const TILE_REST_MS = 200;

export interface BoardSession {
  readonly doc: CoreDocument;
  readonly engine: Engine;
  /** OI69 : index des éléments web du document (lu par le moteur ; le calque des cadres le reprend, T5). */
  readonly webIndex: WebIndex;
  readonly stage: HTMLDivElement;
  readonly choice: RendererChoice;
  readonly sampler: Sampler;
  readonly samplerOptions: SamplerOptions;
  /** État de la traînée d'encre (`attachInkTrail`), lu par le banc (`options.inkTrail`). */
  readonly trail: { readonly status: string };
  /** Mesure du texte partagée (CL4-4), lue par la cible d'import des tableaux (C10b, F21). */
  readonly measure: Measure;
  /** Lecteurs de média de l'onglet (C14) : un par élément lu, créé au premier geste. */
  readonly media: MediaPlayers;
  /** OJ83 : détourage de l'onglet (retirer le fond, pinceau), un calcul à la fois ; état dans `#stage[data-detourage]`. */
  readonly detourage: Detourage;
  /** Le seul élément sélectionné, s'il est un média hors groupe ; sinon null. */
  selectedMedia(): MediaElement | null;
  /** État du lecteur de l'élément ; sans lecteur, `echec` si sa source est déjà connue illisible (R8, M31), sinon null. */
  mediaState(id: string): MediaPlayState | null;
  /** Séance 3D de l'onglet (C15, DAX3) : au plus un objet chargé, rien avant « Tourner » ou « Vue initiale » (X20). */
  readonly models: ModelSessions;
  /** OH46 (M2) : zone de saisie riche de la session (texte, case, texte de forme), lue par la rangée de symboles. */
  readonly textEditor: TextEditor;
  /** Le seul élément sélectionné, s'il est un objet 3D hors groupe ; sinon null. */
  selectedModel3d(): Model3dElement | null;
  modelState(id: string): ModelState;
  /** OI86 : document pdf.js d'un asset, partagé avec les tuiles de l'écran (un bail, à rendre par `destroy`) ; null sans
   *  moteur PDF ou sans l'asset. */
  readonly openPdf?: PdfOpener;
  /** « Tourner » : ouvre l'orbite de l'objet sélectionné (chargement du rendu au premier clic), ou la ferme. */
  toggleOrbit(): Promise<void>;
  /** « Vue initiale » : vue par défaut et son instantané, une étape ; aucune étape si l'objet y est déjà avec son image. */
  resetModelView(): Promise<void>;
  /** OH49 (#3) : réglages du solide `id`, lus sans attendre dans l'index (par fichier) ; null : pas un solide, ou fichier
   *  pas encore lu (jamais une valeur périmée). La lecture lancée, l'état est réémis (`engine.refresh`). */
  solidOf(id: string): SolidSpec | null;
  /** OH49 : le seul élément choisi, s'il est un solide hors groupe ; sinon null. */
  selectedSolid(): { readonly id: string; readonly spec: SolidSpec } | null;
  /** OH49 M14 : racine de la lignée du solide `id` (l'id change à chaque écriture, la racine non ; Ctrl+Z garde la même). */
  solidLineage(id: string): string;
  /** OH49 (#4, #13) : pose la sorte `kind` centrée en `at` (unités de page), une étape, instantané à 2 048, puis la
   *  Sélection la choisit ; rend l'id. Sans WebGL : rien n'est posé, avis `SOLID_NO_WEBGL`, null. */
  poseSolid(kind: SolidKind, at: readonly [number, number], magnet?: boolean): Promise<string | null>;
  /** OK25 (D12) : quadrillage de la zone choisie seule au modèle `template` (une étape, même rang), nouvel id choisi. */
  applyZoneTemplate(template: string): Promise<void>;
  /** OH49 (#10) : « Arêtes cachées » (`hidden`) ou « Couleur des faces » (`colored`) du solide choisi : fichier neuf,
   *  instantané à la vue courante, `engine.replaceElement` (une étape, même rang, même place, même vue), nouvel id choisi. */
  setSolidOption(key: "hidden" | "colored", on: boolean): Promise<void>;
  /** OH49 M14 : écrit le dépliage `t` (0 à 1) du solide choisi, une étape (même rang, même place, même vue) ; appuis
   *  rapprochés fusionnés (le dernier `t` seul s'écrit). Hors cube et pavé : rien, avis `UNFOLD_ONLY_NOTE`. */
  setSolidUnfold(t: number): Promise<void>;
  /** OH49 M14 : montre le dépliage `t` dans la séance ouverte (ouverte si besoin), sans rien écrire. */
  previewSolidUnfold(t: number): Promise<void>;
  /** OH49 M14 : déplie (1) ou replie (0) en 700 ms puis écrit une seule étape ; mouvement réduit : écriture directe. */
  animateSolidUnfold(to: 0 | 1): Promise<void>;
  /** Vue éclatée : écrit l'écartement `t` (0 à 1, 0 compris : vue éclatée allumée) du solide choisi, une étape ; appuis rapprochés fusionnés.
   *  Retire le dépliage dans la même étape. */
  setSolidExplode(t: number): Promise<void>;
  /** Vue éclatée : montre l'écartement `t` dans la séance ouverte (ouverte si besoin), sans rien écrire. */
  previewSolidExplode(t: number): Promise<void>;
  /** Bascule « Vue éclatée » : allume (0 → 0,5, animé, une étape) ou éteint (retire `explode` et `pieces`, une étape). */
  explodeToggle(): Promise<void>;
  /** Dernière bascule de la vue éclatée demandée et pas terminée (`true` allume, `false` éteint), `null` sinon. */
  explodeRequested(): boolean | null;
  /** ← → sur la réglette : un pas de 5 %. */
  stepSolidExplode(d: -1 | 1): Promise<void>;
  /** Pièce choisie (index, nom) et ce que fait le doigt ou la flèche : déplacer ou tourner. */
  pieceChoice(): { readonly piece: number | null; readonly name: string | null; readonly mode: "move" | "turn" };
  /** « Pièce suivante » : choisit la pièce suivante (la première après la dernière), surlignée ; sans effet hors vue éclatée. */
  nextPiece(): Promise<void>;
  /** Échap : relâche la pièce choisie. */
  releasePiece(): void;
  setPieceMode(mode: "move" | "turn"): void;
  /** Montre la pièce `i` déplacée de `move` et tournée de `turn` (aperçu, rien d'écrit). */
  previewPiece(i: number, move: readonly number[], turn: readonly number[]): Promise<void>;
  /** Écrit la pièce `i` (déplacement borné au cadre), une étape ; une pièce remise en place est retirée de `pieces`. */
  movePiece(i: number, move: readonly number[], turn: readonly number[]): Promise<void>;
  /** « Remettre en place » : retire `pieces`, une étape ; rien sans pièce bougée. */
  resetPieces(): Promise<void>;
  /** Flèche de la page pour la pièce choisie (déplacée de 5 % du rayon, ou tournée de 15°) ; faux si elle n'est pas prise. */
  pieceKey(key: string): boolean;
  /** Appui au doigt en `at` (0..1 de l'image du solide choisi) : prend la pièce touchée (elle devient la choisie) ; null hors de toute pièce. */
  pieceGrab(at: { readonly x: number; readonly y: number }): PieceDrag | null;
  /** Rend la main quand les écritures de forme (dépliage, écartement, pièces) en cours sont finies. */
  solidIdle(): Promise<void>;
  /** OH49 M14 : pose le patron du solide choisi sur une page paysage neuve après la courante, montrée, traits groupés avec
   *  la légende, une étape. Faux (rien posé) hors cube et pavé. */
  solidNetPage(tabs: boolean): boolean;
  /** OH49 (#10) : « Revenir de face » du solide choisi (vue 0, 0 et son instantané, une étape). */
  solidFront(): void;
  /** OH49 (#5) : ouvre la rotation au doigt du solide choisi `id` (rendu chargé à ce moment) ; `first` : premiers
   *  échantillons du geste, rejoués par le moteur (T4). Sans WebGL : avis `SOLID_NO_WEBGL`. */
  orbitSolid(id: string, first: readonly InputSample[]): Promise<void>;
  effective(): EffectiveEchelons;
  /** Dépendances de `createAppBench` pour cette session (celles de l'ancien main.ts, à l'identique). */
  bench(): AppBenchDeps;
  /** OR91 (A9) : relevé graphique des deux canvas de l'onglet. */
  graphics(): GraphicsReadout;
  /** Rend les ids #stage, #scene, #interaction, #texte-edition à cette session (CL5b-2), la montre, ajuste sa taille. */
  activate(): void;
  /** Cache, retire les quatre ids, relâche les touches tenues (engine.releaseKeys). */
  deactivate(): void;
  /** Observateurs arrêtés, moteur arrêté, contexte WebGL2 rendu, document libéré, scène et zone de texte retirées du
   *  DOM. Idempotent. */
  dispose(): void;
}

/** `#stage[data-camera]` : zoom à 3 décimales, translation au dixième (lu par S5b). */
function cameraTag(c: Camera): string {
  return `${c.zoom.toFixed(3)},${c.tx.toFixed(1)},${c.ty.toFixed(1)}`;
}

/** Si une étape de la création échoue, tout ce qui est déjà posé (scène, écouteurs, contexte…) est libéré, puis l'erreur
 *  est relancée : aucune scène orpheline dans le conteneur. OI81-R2 : `undo` est la seule liste des retraits ; `dispose`
 *  la joue aussi (puis libère le document, qui reste à l'appelant si la création échoue). */
export async function createBoardSession(
  doc: CoreDocument,
  shared: SessionShared,
  assets: AssetStore = createAssetStore(),
): Promise<BoardSession> {
  const undo: Array<() => void> = [];
  try {
    return await buildBoardSession(doc, shared, assets, undo);
  } catch (e) {
    for (const free of undo.reverse()) {
      try {
        free();
      } catch {
        // la libération ne masque pas l'erreur d'origine
      }
    }
    throw e;
  }
}

async function buildBoardSession(
  doc: CoreDocument,
  shared: SessionShared,
  assets: AssetStore,
  undo: Array<() => void>,
): Promise<BoardSession> {
  const { container, settings, parsed, support, measure } = shared;
  const stage = document.createElement("div");
  stage.className = "rb-stage";
  stage.dataset["tab"] = "";
  stage.hidden = true;
  let sceneCanvas = document.createElement("canvas");
  const liveCanvas = document.createElement("canvas");
  stage.append(sceneCanvas, liveCanvas);
  // Dans la page avant le choix du rendu : un repli WebGL2 remplace le canvas d'interaction à sa place.
  container.append(stage);
  undo.push(() => stage.remove());
  // Les écouteurs de scène tombent tous ensemble à `dispose`.
  const listening = new AbortController();
  const { signal } = listening;
  undo.push(() => listening.abort());

  // Bitmaps des images (R16) : le cache appelle `redraw` quand un bitmap arrive ; le moteur est créé plus bas.
  let redraw = (): void => undefined;
  let redrawMedia = (): void => undefined;
  // C5 (I18, I24, I33) : un lanceur de pixels par onglet ; premier échec dit une fois dans #etat ; état dans data-pixels.
  let report = (_message: string): void => undefined;
  let remark = (): void => undefined;
  const runner = shared.pixels === undefined ? undefined : createPixelRunner(shared.pixels);
  if (runner !== undefined) undo.push(() => runner.dispose());
  const images = createImageCache(assets, shared.decode ?? decodeBitmap, () => redraw(), runner, {
    onFailure: (m) => report(pixelNotice(m)),
    onState: () => remark(),
  });
  undo.push(() => images.dispose());
  // C6b (DAB2, B13) : une file du pot par onglet ; mêmes magasin, cache et lanceur que les retouches ; état dans data-pot.
  const fillQueue = createFillQueue({
    doc,
    assets,
    images,
    ...(runner === undefined ? {} : { runner }),
    report: (m) => report(m),
    onState: () => remark(),
  });
  undo.push(() => fillQueue.dispose());
  // OJ83 (D2, D3) : mêmes magasin et cache que le pot ; Worker propre créé à la demande ; cuisson par le lanceur de pixels.
  const spawnDetourage = shared.detourage;
  const detourage = createDetourage({
    doc,
    assets,
    images,
    runner: () => (spawnDetourage === undefined ? undefined : createDetourageRunner(spawnDetourage)),
    ...(runner === undefined ? {} : { bake: runner }),
    onState: () => remark(),
  });
  undo.push(() => detourage.dispose());
  // C8 (Q18) : durée du pot de zone (`performance.measure("pot-zone")`), cellules, nombre de `fill` (data-zones…).
  const zoneMarks = createZoneMarks(doc, undefined, undefined, () => remark());
  // Échelon 4 : WebGL2 pour le canvas d'interaction si demandé, sinon (ou s'il manque) Canvas 2D.
  // Fond `pdf-page` (C12, DAPF2) : tuiles par palier, `redraw` à chaque arrivée (patron R16). Libérées à la
  // désactivation (PF32 : 12 onglets) et recréées au premier dessin suivant.
  const pdf = shared.pdf;
  // OI86 : un document pdf.js par asset, partagé avec les miniatures de page (`openPdf` de la session).
  const openPdf = sharePdfFiles((asset: string): Promise<PdfFile> | null => {
    const blob = assets.get(asset);
    return blob === undefined || pdf === undefined ? null : pdf.open(blob);
  });
  let tiles: PdfTiles | null = null;
  // OS11 (E3-4) : aucune tuile rendue pendant un geste d'outil ni juste après (entre deux lettres) ; reprise ensuite.
  let restTimer: ReturnType<typeof setTimeout> | null = null;
  const inkBusy = (): boolean => restTimer !== null || engine.inContact();
  const inkRest = (): void => {
    if (restTimer !== null) clearTimeout(restTimer);
    restTimer = setTimeout(() => {
      restTimer = null;
      tiles?.resume();
    }, TILE_REST_MS);
  };
  undo.push(() => {
    if (restTimer !== null) clearTimeout(restTimer);
    restTimer = null;
  });
  /** Onglet montré : un dessin déjà demandé peut passer après `deactivate` (rAF avant ResizeObserver), sans rouvrir le PDF. */
  let active = false;
  const backdrop: BackdropPainter = {
    paint: (ctx, b, camera, view, lane) => (active ? (tiles ??= createPdfTiles(openPdf, () => redraw(), undefined, inkBusy)).paint(ctx, b, camera, view, lane) : "pret"),
  };
  const freeTiles = (): void => {
    tiles?.dispose();
    tiles = null;
  };
  undo.push(freeTiles);
  stage.dataset["fond"] = "";
  // Lecteurs de média (C14) : conteneur caché dans la scène, URL du magasin (blob:) ou du lien (M19, S5).
  const mediaHost = document.createElement("div");
  mediaHost.className = "rb-media-host";
  stage.append(mediaHost);
  const owned = new Set<string>();
  const sourceUrl = (asset: string): string | null => {
    const blob = assets.get(asset);
    if (blob !== undefined && typeof URL.createObjectURL === "function") {
      const url = URL.createObjectURL(blob);
      owned.add(url);
      return url;
    }
    const path = assets.linked(asset);
    return path !== undefined && shared.mediaUrl !== undefined ? shared.mediaUrl(path) : null;
  };
  const releaseUrl = (url: string): void => {
    if (owned.delete(url)) URL.revokeObjectURL(url);
  };
  const basePorts = browserPlayerPorts(mediaHost, async (a) => sourceUrl(a), releaseUrl);
  const makeVideo = shared.createVideo ?? basePorts.createVideo;
  const playerPorts: PlayerPorts = {
    // Image prête (seek en pause, premier chargement) : redessin, sans quoi la scène garde l'ancienne image (note de T5).
    createVideo() {
      const el = makeVideo();
      const target = el.video as unknown as { addEventListener(type: string, cb: () => void): void };
      for (const type of ["seeked", "loadeddata"]) target.addEventListener(type, () => redraw());
      return el;
    },
    source: async (a) => sourceUrl(a),
    release: releaseUrl,
  };
  const players = createMediaPlayers(playerPorts);
  undo.push(() => players.dispose());
  // C15 (DAX3) : une séance 3D, pas un lecteur par élément ; rien n'est chargé avant « Tourner » ou « Vue initiale » (X20).
  const views = shared.modelView ?? createModelViewLoader(async () => {
    throw new Error("aperçu 3D absent");
  });
  /** Boîte de l'objet à l'écran, hors zoom (`w·sx`, `h·sy`) : le rendu vivant et l'instantané ont le même aspect. */
  const modelBox = (e: Model3dElement): readonly [number, number] => {
    const [a, b, c, d] = e.transform;
    return [e.model3d.w * Math.hypot(a, b), e.model3d.h * Math.hypot(c, d)];
  };
  const models = createModelSessions({
    views,
    source(id) {
      const e = doc.element(id);
      if (e === null || e.kind !== "model3d") return null;
      const main = assets.get(e.model3d.asset);
      if (main === undefined) return null;
      const files = new Map<string, Blob>();
      for (const f of e.model3d.files) {
        const blob = assets.get(f.asset);
        if (blob !== undefined) files.set(f.path, blob);
      }
      return { format: e.model3d.format, name: doc.asset(e.model3d.asset)?.name ?? "modèle 3D", main, files };
    },
    px(id) {
      const e = doc.element(id);
      if (e === null || e.kind !== "model3d") return { w: 1, h: 1 };
      const [w, h] = modelBox(e);
      const zoom = engine.camera().zoom;
      return drawSize(w * zoom, h * zoom, globalThis.devicePixelRatio ?? 1);
    },
    redraw: () => redraw(),
  });
  undo.push(() => models.dispose());
  // OI69 (T12, DA-8) : le rendu de la scène perce la boîte des cadres web au repos ; les cadres sont créés plus bas.
  let webFramesRef: { live(id: string): boolean } | null = null;
  const choice = chooseRenderer(sceneCanvas, liveCanvas, doc, parsed.settings.webgl === "on", {
    images,
    media: players,
    models: models.frames,
    webHoles: { live: (id) => webFramesRef?.live(id) ?? false },
    // OS17 : essais de fluidité, lus à chaque image ; B3 change de toile de scène (l'alpha d'un contexte est fixé).
    trials: () => renderTrials(settings.get()),
    swapScene: (alpha) => {
      const next = sceneCanvas.cloneNode(false) as HTMLCanvasElement;
      const ctx = next.getContext("2d", { alpha });
      if (ctx === null) return null;
      sceneCanvas.replaceWith(next);
      sceneCanvas = next;
      return ctx;
    },
    assetName: (id) => doc.asset(id)?.name ?? null,
    ...(pdf === undefined ? {} : { backdrop }),
    ...(shared.transparent === true ? { transparent: true } : {}),
    ...(shared.fonts === undefined ? {} : { fonts: shared.fonts }),
    onBackdrop: (s) => {
      stage.dataset["fond"] = s;
    },
  });
  // Zone de saisie hors de la scène (CL4-2) ; les outils Texte et Tableau sont créés par le moteur, après elle. Ses
  // événements vont à l'outil actif (C10a, DAC3). Sans id tant que la session n'est pas active (un seul #texte-edition
  // dans la page, CL5b-2).
  let textTool: TextTool | null = null;
  let tableTool: TableTool | null = null;
  let activeTool = (): string => "";
  const editor = createTextEditor(container, (): TextEditorEvents | null => (activeTool() === "table" ? tableTool : textTool), measure);
  const picker = createTablePicker(container);
  const cellMenu = createCellMenu(container);
  undo.push(() => picker.element.remove());
  undo.push(() => cellMenu.destroy());
  // OG71 (D24, DA-4) : HUD du Tracé sur grille, créé ici comme le menu de case, piloté par l'outil.
  let traceTool: TraceTool | null = null;
  const traceHud = createTraceHud(container, { onFinish: () => traceTool?.finish(), onRemove: () => void traceTool?.removeLast() });
  undo.push(() => traceHud.destroy());
  const cellDrop = (ctx: Parameters<typeof createCellDrop>[0]) => createCellDrop(ctx, measure);
  editor.element.removeAttribute("id");
  undo.push(() => editor.element.remove());
  undo.push(() => choice.release());
  const webIndex = createWebIndex({ blob: (id) => assets.get(id), secret: sharedSecret, activity: (png) => activityEntry(png, sharedModelCode()) });
  let playRef: (id: string) => boolean = () => false;
  // OK16 (M16) : diagrammes liés aux tableaux, lus à chaque page montrée ; le moteur les refait dans le lot qui change le tableau.
  const charts = createChartLinks({ doc, assets });
  // OK16 (M15) : courbes refaites dans le lot qui change le repère de leur page.
  const curves = shared.calculator === undefined ? undefined : createCurveFollow({ doc, calc: shared.calculator, measure: shared.measure });
  /** Îlots de barre, px de la fenêtre (OF83, OT35) ; seule une barre qui ouvre sa rangée dans un îlot séparé porte `row`. */
  const islandBoxes = (): readonly IslandBox[] =>
    [...stage.ownerDocument.querySelectorAll(BAR_ISLAND)].map((e) => {
      const { left, top, right, bottom } = e.getBoundingClientRect();
      const row = e.querySelector("[data-island-context]");
      const own = barRowOf(e);
      return { left, top, right, bottom, side: e.matches('[data-anchor^="side-"], [data-orient="v"]'), ...(row === null ? {} : { row: own ?? rowOf(row.closest("[data-size]")) }), ...(own === null ? {} : { sized: true }) };
    });
  /** Aucune barre (présentation, annotation du bureau) : pas de panneau d'options non plus. */
  const freePlaces = (): readonly PageRect[] => {
    const boxes = islandBoxes();
    const panel = boxes.some((b) => b.bottom > b.top) ? rowOf(stage.ownerDocument.querySelector(`${BAR_ISLAND} [data-size]`)) + GAP : 0;
    return freeRooms(stage.getBoundingClientRect(), boxes, panel, GAP);
  };
  const engine = createEngine({
    doc,
    web: webIndex,
    charts,
    ...(curves === undefined ? {} : { curves }),
    play: (id) => playRef(id),
    ...(shared.pageMode === undefined ? {} : { pageMode: shared.pageMode }),
    renderer: choice.renderer,
    ...(shared.openLink === undefined ? {} : { openLink: shared.openLink }),
    ...(shared.frameTemplate === undefined ? {} : { frameTemplate: shared.frameTemplate }),
    // OF83 : la page ajustée commence sous les îlots du haut (menu, onglets, barre, profil) et leur rangée contextuelle réservée.
    // T22, OG27 : seuls les îlots de barre réservent le haut ; ni le panneau d'options ni un popover (lien).
    fitTop: () => topBelowIslands(stage.getBoundingClientRect(), islandBoxes(), GAP),
    fitRooms: freePlaces,
    images,
    frames: {
      requestFrame: (cb) => requestAnimationFrame(cb),
      cancelFrame: (id) => cancelAnimationFrame(id),
      now: () => performance.now(),
    },
    tools: {
      pen: createPenTool,
      eraser: createEraserTool,
      select: (ctx) => createSelectTool(ctx, cellDrop(ctx), traceHud, cellMenu, createFrameDrop(ctx)),
      shape: createShapeTool,
      text: (ctx, style) => {
        textTool = createTextTool(ctx, editor, style, measure);
        return textTool;
      },
      table: (ctx, style) => {
        tableTool = createTableTool(ctx, editor, picker, style, measure, cellMenu, cellDrop(ctx), (text) => showToast({ text }));
        return tableTool;
      },
      fill: (ctx, color, tolerance) => createFillTool(ctx, color, measure, { tolerance, submit: (r, run, runAll) => fillQueue.submit(r, zoneMarks.timed(run), runAll) }),
      // OH12 (O2) : pointeur laser ; l'annotation du bureau ne le reçoit pas (outil inerte).
      laser: createLaserTool,
      trace: (ctx, style) => (traceTool = createTraceTool(ctx, style, traceHud)),
      point: (ctx, style) => createPointTool(ctx, style, measure),
      polygon: (ctx, style, opts) => createPolygonTool(ctx, style, opts),
      note: (ctx, style) => createNoteTool(ctx, style),
      frame: (ctx) => createFrameTool(ctx),
      gridZone: (ctx) => createGridZoneTool(ctx),
      solids: createSolidsTool,
      // OH48 (DA-1) : une instance pour les cinq outils de maths, mesure des textes de la page.
      maths: (ctx, kind, opts) => createMathsTool(ctx, kind, opts, measure),
    },
    // OH12 (#23) : seul le tableau de la session a l'encre éphémère ; l'annotation du bureau écrit toujours.
    ephemeralInk: true,
    // OH49 (DA-1) : solides tenus par la session (index, pose, vue, rotation au doigt).
    solids: {
      of: (id) => solidOf(id),
      pose: (k, at, magnet) => void poseSolid(k, at, magnet),
      view: (id, v) => void viewSolid(id, v),
      orbit: (id, first) => void orbitSolid(id, first),
      pieceKey: (_id, key) => pieceKey(key),
    },
    // OK25 (D13, D16) : zone quadrillée posée par la session (image de repli, grille), puis choisie.
    zones: { place: (template, at) => void placeZoneAt(template, at) },
    ...(shared.currency ? { currency: shared.currency() ?? undefined } : {}),
    ...(shared.itemStyle ? { itemStyle: shared.itemStyle() ?? undefined } : {}),
  });
  // OG11 (déc. 23) : le style courant est gardé sur l'appareil à chaque changement.
  if (shared.onItemStyle) undo.push(engine.onItemStyle(shared.onItemStyle));
  // OI81-L2 : retiré aussi par `dispose`, sans quoi un onglet fermé suit encore le style et relit son document libéré.
  if (shared.subscribeItemStyle) undo.push(shared.subscribeItemStyle((s) => engine.adoptItemStyle(s)));

  activeTool = () => engine.tool();
  undo.push(() => engine.dispose());
  redraw = () => engine.redraw();
  redrawMedia = () => engine.redrawMedia();
  report = (m) => engine.report(m);

  // Échelon 1 de DA9 : fusionnés et prédits ; pointerrawupdate coupé (pas de prédits sous Chromium avec lui).
  // Paume (D18, réglage) : lue à chaque pose du stylet.
  const samplerOptions: SamplerOptions = {
    coalesced: true,
    predicted: true,
    raw: false,
    get cancelTouchesOnPen() {
      return settings.get().palm === "strict";
    },
  };
  const sampler = createSampler(stage, samplerOptions);
  // Doigt (D18, réglage) : lu à chaque geste.
  const routerOptions: RouterOptions = {
    get fingerPansAfterPen() {
      return settings.get().finger === "pan";
    },
    secondFingerMs: SECOND_FINGER_MS,
    get autoEraser() {
      return shared.palmEraser?.() ?? true;
    },
  };
  // Échelon 2 : `prediction` dit si la prédiction TS est effective (tag et libellé ; auto : seulement sans prédits
  // natifs). OF73 : `source` (TS, natifs bornés, aucun) est lue à chaque image ; `off` coupe les natifs, la souris n'en a jamais.
  const prediction = (): boolean => resolvePrediction(settings.get().prediction, support.predicted);
  const source = (): PredictionSource => predictionSource(settings.get().prediction, support.predicted);
  // OG25 (déc. 24, A4) : anneau de la gomme automatique, dans la scène, piloté par le routeur.
  const eraserRing = createEraserRing(stage);
  undo.push(() => eraserRing.dispose());
  const router = createRouter(routerOptions, {
    currentTool: () => engine.tool(),
    panHeld: () => engine.panHeld(),
    gesturesToTools: () => engine.gesturesToTools(),
    ring: (c) => eraserRing.show(c),
    gestures: withPrediction(engine.sink, source),
    view: shared.fixedPage === true ? STILL : engine.view,
    // OG12 T11 (n° 29) : le doigt posé pendant un geste au doigt vaut Maj pour l'outil (15°, proportions).
    modifier: (held) => engine.setTouchModifier(held),
    // OT57, OT73 : deux doigts posés sur un objet le manient (une étape au relâché) ; sinon Main agit, et la barre le montre.
    object: engine.objectPinch,
    acting: (t) => engine.setActing(shared.fixedPage === true && t === "hand" ? null : t),
    ...(shared.fingerPanned === undefined ? {} : { fingerPanned: shared.fingerPanned }),
    // OJ85 (déc. 3) : relevé des touchers de la fenêtre (panneau Réglages).
    ...(shared.touchLog === undefined ? {} : { touchLog: shared.touchLog }),
  });
  undo.push(() => sampler.dispose());
  sampler.onGesture((g) => router.handle(g));
  // OT73 : bureau vivant (fenêtre transparente) : ni le bouton du milieu ni la molette ne décalent l'encre du bureau. Bureau
  // figé : ils restent, le fond suit l'encre.
  const glued = shared.fixedPage === true && shared.transparent === true;
  const middlePan = createMiddlePan(stage, glued ? STILL : engine.view);
  undo.push(() => middlePan.dispose());
  // OG12 T11 : survol souris ou stylet sans bouton (surlignage des outils Ligne et Flèche), mêmes coordonnées que
  // l'échantillonneur (`clientX - left`) ; le doigt ne survole pas. Retiré avec les écouteurs de scène.
  const onHover = (e: PointerEvent): void => {
    if (e.buttons !== 0 || e.pointerType === "touch") return;
    const r = stage.getBoundingClientRect();
    engine.hover(e.clientX - r.left, e.clientY - r.top);
  };
  stage.addEventListener("pointermove", onHover, { signal });
  // Outils Texte et Tableau seulement : sans cela, le mousedown qui suit le pointerdown donnerait le focus à la page, et la zone de
  // saisie, tout juste ouverte, le perdrait et validerait aussitôt une boîte vide. Avec les autres outils on laisse le
  // mousedown faire son travail : le dernier bouton cliqué perd le focus (Entrée ne le redéclenche plus).
  stage.addEventListener(
    "mousedown",
    (e) => {
      if (engine.tool() === "text" || engine.tool() === "table") e.preventDefault();
    },
    { signal },
  );

  // Échelon 3 : traînée déléguée, seulement pour un geste qui trace au stylo.
  const trail = await attachInkTrail({
    enabled: parsed.settings.inkTrail === "on",
    ink: (navigator as Navigator & { ink?: InkLike }).ink,
    area: choice.interaction,
    surface: stage,
    // Le routeur est l'unique décideur : la traînée ne suit que les gestes qu'il a classés « ink » (aucune règle recopiée).
    styleFor: trailStyleFor(
      // OH45 (#11) : un trait guidé par un instrument ne laisse aucune traînée déléguée (ses points sont projetés).
      // OT35 : ni celui du surligneur, transparent (la traînée est opaque).
      (pointerId) => (engine.guided(pointerId) || engine.tool() === "highlighter" ? null : router.roleOf(pointerId)),
      {
        get color() {
          return engine.itemStyle().color;
        },
        get width() {
          return engine.itemStyle().width;
        },
      }, () => engine.camera().zoom),
  });
  undo.push(() => trail.dispose());
  const effective = (): EffectiveEchelons => ({
    prediction: prediction(),
    inkTrail: trail.status,
    webgl: parsed.settings.webgl === "off" ? "off" : choice.webgl ? "on" : "repli",
  });
  const graphics = (): GraphicsReadout => readGraphics(sceneCanvas, choice.interaction);

  // Taille CSS de la case (le rendu Canvas 2D la retient, page infinie) et devicePixelRatio suivis : l'encre reste sous
  // la pointe. Jamais la taille de la fenêtre.
  // OG24 : l'ascenseur d'une page portrait suit la caméra, la page montrée, son mode et la taille de la vue.
  const scrollbar = createPageScrollbar(stage, engine, () => sampler.penInContact());
  undo.push(() => scrollbar.element.remove());
  const fit = (): void => {
    const [w, h, dpr] = [stage.clientWidth, stage.clientHeight, window.devicePixelRatio || 1];
    engine.resize(w, h, settings.get().boundedSurface === "on" ? boundedDpr(w, h, dpr) : dpr);
    scrollbar.update();
  };
  const resizes = new ResizeObserver(() => fit());
  undo.push(() => resizes.disconnect());
  resizes.observe(stage);
  fit();
  // OG27 : un îlot du haut bouge (glissé, replié, compacté) → le haut de la page ajustée change ; vue encore ajustée
  // décalée, ascenseur recalé tout de suite (sans attendre le prochain défilement). Session cachée ou fermée : rien.
  const islandsMoved = (): void => {
    if (!engine.topChanged()) scrollbar.update();
  };
  // Observé seulement quand la session est montrée ; `activate` rattrape le haut changé pendant qu'elle était cachée.
  let stopIslands: () => void = () => undefined;
  undo.push(() => stopIslands());
  const stopDpr = watchDpr(window, fit);
  undo.push(stopDpr);

  stage.addEventListener(
    "wheel",
    (e) => {
      e.preventDefault();
      if (glued) return;
      const r = stage.getBoundingClientRect();
      const unit = e.deltaMode === WheelEvent.DOM_DELTA_LINE ? 16 : e.deltaMode === WheelEvent.DOM_DELTA_PAGE ? r.height : 1;
      engine.wheel({
        x: e.clientX - r.left,
        y: e.clientY - r.top,
        deltaX: e.deltaX * unit,
        deltaY: e.deltaY * unit,
        ctrlKey: e.ctrlKey || e.metaKey,
      });
    },
    { passive: false, signal },
  );

  /** Boîte affichée de l'image sélectionnée seule (I33), pixels source. */
  const imageSize = (id: string | null | undefined): readonly [number, number] | null => {
    const el = id ? doc.element(id) : null;
    return el?.kind === "image" ? displaySize(el.image) : null;
  };
  const selectedMedia = (): MediaElement | null => {
    const sel = engine.state().selection;
    const e = sel.length === 1 ? doc.element(sel[0]!) : null;
    return e !== null && e.kind === "media" && (e.group === undefined || e.group.length === 0) ? e : null;
  };
  // R8 (M31) : un média lié sans lecteur est sondé dès sa sélection ; l'erreur du sondage le grise avant tout clic.
  // L'échec vaut pour un lien donné et un asset sans octets : octets reçus ou lien changé, l'asset est sondé de nouveau.
  const failed = new Map<string, string | undefined>();
  const hasFailed = (asset: string): boolean => failed.has(asset) && assets.get(asset) === undefined && failed.get(asset) === assets.linked(asset);
  let probe: { readonly asset: string; readonly el: ReturnType<PlayerPorts["createVideo"]> } | null = null;
  const dropProbe = (): void => {
    if (probe === null) return;
    const { el } = probe;
    probe = null;
    el.video.pause();
    el.video.removeAttribute("src");
    el.video.load();
    el.remove();
  };
  undo.push(dropProbe);
  const mediaState = (id: string): MediaPlayState | null => {
    const st = players.state(id);
    if (st !== null) return st;
    const e = doc.element(id);
    return e !== null && e.kind === "media" && hasFailed(e.media.asset) ? { status: "echec", time: 0 } : null;
  };
  const markMedia = (): void => {
    const m = selectedMedia();
    stage.dataset["media"] = mediaTag(m === null ? null : specOf(m.media), m === null ? null : mediaState(m.id));
  };
  const probeSelected = (): void => {
    const m = selectedMedia();
    if (probe !== null && (m === null || probe.asset !== m.media.asset)) dropProbe();
    if (m === null || probe !== null || players.state(m.id) !== null || hasFailed(m.media.asset) || assets.get(m.media.asset) !== undefined) return;
    const path = assets.linked(m.media.asset);
    if (path === undefined || shared.mediaUrl === undefined) {
      failed.set(m.media.asset, path);
      return;
    }
    const asset = m.media.asset;
    const el = playerPorts.createVideo();
    probe = { asset, el };
    el.video.preload = "metadata";
    el.video.crossOrigin = "anonymous";
    el.video.addEventListener("error", () => {
      if (probe?.el !== el) return;
      failed.set(asset, path);
      dropProbe();
      markMedia();
    });
    el.video.src = shared.mediaUrl(path);
  };
  undo.push(players.onChange(() => {
    // OS73 : en lecture, seule la boîte du média est repeinte ; une image arrêtée (pause, fin) est une scène entière.
    if (players.playing()) redrawMedia();
    else redraw();
    markMedia();
  }));
  // C15 (X23) : orbite de l'objet 3D sélectionné ; fermée par Échap, sélection, page, onglet, annulation, suppression.
  let orbit: ModelOrbit | null = null;
  /** Dernière vue écrite par `commitView` pour l'orbite ouverte : sa propre écriture ne la ferme pas (second glissé). */
  let written: ModelCamera | null = null;
  const selectedModel3d = (): Model3dElement | null => {
    const sel = engine.state().selection;
    const e = sel.length === 1 ? doc.element(sel[0]!) : null;
    return e !== null && e.kind === "model3d" && (e.group === undefined || e.group.length === 0) ? e : null;
  };
  const markModel3d = (): void => {
    const m = selectedModel3d();
    const camera = m === null ? null : orbit?.id === m.id ? orbit.view() : { yaw: m.model3d.yaw, pitch: m.model3d.pitch };
    stage.dataset["model3d"] = model3dTag(m?.model3d ?? null, m === null ? null : models.state(m.id), camera);
  };
  const closeOrbit = (): void => {
    orbit?.close(); // `closed` libère la séance et remet l'oracle à jour
  };
  // C2 : les écritures de vue passent une à une, dans l'ordre des relâchés. `lastWritten` garde, par objet, l'état
  // laissé par sa dernière écriture et son numéro (`writes`) ; `ownVersions` relie la version du document d'avant chaque
  // écriture à celle d'après. Seul l'objet compte (un autre élément changé pendant l'instantané n'abandonne pas
  // l'écriture, mineur C15), sauf si l'écriture viderait un rétablissement apparu depuis le relâché (Ctrl+Z, même d'un
  // autre élément).
  let commits: Promise<void> = Promise.resolve();
  let pending = 0;
  let writes = 0;
  const lastWritten = new Map<string, { readonly state: string; readonly n: number }>();
  const ownVersions = new Map<number, number>();
  const stateOf = (id: string): string => JSON.stringify(doc.element(id));
  /** `base` mène-t-il à `now` par les écritures de `ownVersions` (versions croissantes) ? */
  const reached = (base: number, now: number): boolean => {
    let v: number | undefined = base;
    for (let i = 0; v !== undefined && i <= ownVersions.size; i++, v = ownVersions.get(v)) if (v === now) return true;
    return false;
  };
  type Base = { readonly state: string; readonly version: number; readonly writes: number };
  /** L'objet est dans l'état de son relâché, ou dans celui de sa dernière écriture faite depuis ; rien d'autre. */
  const untouched = (id: string, base: Base): boolean => {
    const last = lastWritten.get(id);
    const expected = last !== undefined && last.n > base.writes ? last.state : base.state;
    return stateOf(id) === expected && (!engine.state().canRedo || reached(base.version, doc.version()));
  };
  /** Écrit la vue `v` relâchée sur l'objet dans l'état `base` ; abandonnée si l'objet a changé d'ailleurs (annulation…). */
  const writeView = async (id: string, v: ModelCamera, base: Base, shot: Promise<Blob | null>, shadow: boolean): Promise<void> => {
    const png = await shot;
    const now = doc.element(id);
    if (png === null || now === null || now.kind !== "model3d") {
      if (now === null && orbit?.id === id) closeOrbit();
      return;
    }
    if (!untouched(id, base)) return;
    const snapshot = { id: await assets.put(png), name: snapshotName(doc.asset(now.model3d.asset)?.name ?? "modèle 3D", shadow), mime: SNAPSHOT_MIME, size: png.size };
    const last = doc.element(id);
    if (last === null || last.kind !== "model3d") {
      if (orbit?.id === id) closeOrbit();
      return;
    }
    if (!untouched(id, base)) return;
    if (orbit?.id === id) written = v;
    const beforeVersion = doc.version();
    engine.run({ type: "SetModel3dView", id, yaw: v.yaw, pitch: v.pitch, snapshot });
    lastWritten.set(id, { state: stateOf(id), n: ++writes });
    if (doc.version() !== beforeVersion) ownVersions.set(beforeVersion, doc.version());
  };
  /**
   * Instantané puis `SetModel3dView` (une étape) ; rien si l'élément a disparu, si l'image manque (contexte perdu) ou si
   * l'objet a changé autrement que par ces écritures depuis le relâché. L'image est prise au relâché (l'orbite peut
   * se fermer juste après, clic à côté) ; l'écriture attend la précédente.
   */
  const commitView = (id: string, v: ModelCamera): Promise<void> => {
    const e = doc.element(id);
    if (e === null || e.kind !== "model3d") return Promise.resolve();
    const base: Base = { state: stateOf(id), version: doc.version(), writes };
    const [w, h] = modelBox(e);
    // OH49 (#12) : un solide a son instantané à 2 048 px, ombre comprise (OT89) ; un relief importé garde 1 024.
    const shadow = models.frames.shadowed?.(id) === true;
    const shot = models.snapshot(id, v, snapshotSize(w, h, shadow ? SOLID_SNAPSHOT_LONG_SIDE : undefined)).catch(() => null);
    pending++;
    const turn = commits.then(() => writeView(id, v, base, shot, shadow)).finally(() => {
      if (--pending === 0) {
        lastWritten.clear();
        ownVersions.clear();
      }
    });
    commits = turn.catch(() => {});
    return turn;
  };
  const toggleOrbit = async (): Promise<void> => {
    const m = selectedModel3d();
    if (m === null) return;
    if (orbit !== null && orbit.id === m.id) {
      closeOrbit();
      return;
    }
    closeOrbit(); // une orbite ouverte sur un autre objet : fermée avant d'en charger un autre
    await openOrbit(m);
  };
  /** Charge l'objet `m` dans la séance 3D et ouvre son orbite ; faux si le rendu n'a pas pu le charger (sans WebGL). */
  const openOrbit = async (m: Model3dElement): Promise<boolean> => {
    const ready = await models.open(m.id, { yaw: m.model3d.yaw, pitch: m.model3d.pitch });
    const now = selectedModel3d();
    if (!ready || now === null || now.id !== m.id || orbit !== null) {
      if (ready && orbit?.id !== m.id && models.current() === m.id) models.close();
      markModel3d();
      return ready;
    }
    const start: ModelCamera = { yaw: now.model3d.yaw, pitch: now.model3d.pitch };
    models.look(m.id, start);
    written = null;
    orbit = engine.orbitModel(m.id, {
      view: start,
      onView: (v) => {
        models.look(m.id, v);
        markModel3d();
      },
      onCommit: (v) => void commitView(m.id, v),
      grab: (at) => pieceGrab(at),
      closed: () => {
        orbit = null;
        written = null;
        if (models.current() === m.id) models.close(); // jamais le modèle d'une séance plus récente
        markModel3d();
      },
    });
    if (orbit === null && models.current() === m.id) models.close();
    markModel3d();
    return true;
  };
  const resetModelView = async (): Promise<void> => {
    const m = selectedModel3d();
    if (m === null) return;
    if (orbit !== null && orbit.id === m.id) {
      orbit.reset();
      return;
    }
    const d = m.model3d;
    if (d.yaw === DEFAULT_CAMERA.yaw && d.pitch === DEFAULT_CAMERA.pitch && d.snapshot !== null) return;
    if (!(await models.open(m.id, DEFAULT_CAMERA))) {
      markModel3d();
      return;
    }
    await commitView(m.id, DEFAULT_CAMERA);
    if (orbit?.id !== m.id && models.current() === m.id) models.close();
  };
  /** OK25 (D13, D16) : rectangle tiré, ou zone de 8 × 5 cases centrée en `at` ; une étape ; la Sélection la choisit. */
  const placeZoneAt = async (template: string, at: Bounds | readonly [number, number]): Promise<void> => {
    const page = engine.state().page;
    const view = doc.page(page);
    const g = zoneGrid(zoneTemplate(template), gridScaleOf(view));
    const box = "x0" in at ? at : zoneBox({ x: at[0], y: at[1] }, g, view === null ? null : pageFrame(view));
    const id = await placeZone({ ...webPlace, doc }, page, g, box);
    if (id === null || disposed) return;
    engine.setTool("select");
    engine.select([id]);
  };
  /** M3 de la relecture : un seul changement de quadrillage à la fois (le suivant lirait l'id déjà remplacé). */
  let zoneBusy = false;
  const applyZoneTemplate = async (template: string): Promise<void> => {
    if (zoneBusy) return;
    const sel = engine.state().selection;
    const el = sel.length === 1 ? doc.element(sel[0]!) : null;
    if (!isZone(el)) return;
    const g = zoneGrid(zoneTemplate(template), gridScaleOf(doc.page(engine.state().page)));
    zoneBusy = true;
    try {
      const id = await replaceZoneGrid({ ...webPlace, doc }, el.id, g);
      if (id !== null && !disposed) engine.select([id]);
    } finally {
      zoneBusy = false;
    }
  };
  // OH49 : solides (session-solids.ts).
  const {
    solidOf, selectedSolid, solidLineage, poseSolid, setSolidOption, setSolidUnfold, previewSolidUnfold, animateSolidUnfold, setSolidExplode, previewSolidExplode, explodeToggle, explodeRequested, stepSolidExplode, pieceChoice, nextPiece, releasePiece, setPieceMode, previewPiece, movePiece, resetPieces, pieceKey, pieceGrab, solidIdle, solidNetPage, solidFront, viewSolid, orbitSolid,
  } = createSessionSolids({
    engine, doc, assets, stage, views, models, measure, modelBox, selectedModel3d, markModel3d, openOrbit, closeOrbit, commitView, stateOf,
    orbit: () => orbit,
    disposed: () => disposed,
  });
  // Contexte perdu pendant l'orbite (X26) : la séance tombe, l'orbite aussi (sinon elle capterait les gestes).
  undo.push(models.onChange(() => {
    if (orbit !== null && models.current() !== orbit.id) closeOrbit();
    markModel3d();
  }));
  undo.push(closeOrbit); // joué avant le désabonnement des séances, comme avant OI81-R2

  let markedPage = engine.state().page;
  let markedVersion = engine.state().version;
  const mark = (s: EngineState): void => {
    if (s.page !== markedPage) {
      markedPage = s.page;
      markedVersion = s.version;
      players.clear();
    } else if (s.version !== markedVersion) {
      markedVersion = s.version;
      players.sync((id) => {
        const e = doc.element(id);
        return e !== null && e.kind === "media" ? specOf(e.media) : null;
      });
      // Élément disparu ou vue changée d'ailleurs (annulation, rétablissement) : orbite fermée ; sa propre écriture non.
      if (orbit !== null) {
        const e = doc.element(orbit.id);
        const at = (c: ModelCamera | null): boolean =>
          c !== null && e !== null && e.kind === "model3d" && e.model3d.yaw === c.yaw && e.model3d.pitch === c.pitch;
        if (!at(orbit.view()) && !at(written)) closeOrbit();
      }
    }
    if (orbit !== null && selectedModel3d()?.id !== orbit.id) closeOrbit();
    markModel3d();
    probeSelected();
    markMedia();
    stage.dataset["elements"] = String(s.elementCount);
    stage.dataset["version"] = String(s.version);
    const zone = zoneMarks.tags(s.page, s.version);
    const tags = stageTags(s, { pixels: images.pixelState(), image: imageSize(s.selectionImage), pot: fillQueue.state(), zones: zone.zones, zoneMs: zone.zoneMs, zoneCells: zone.zoneCells });
    stage.dataset["page"] = tags.page;
    stage.dataset["pageMode"] = tags.pageMode;
    // personnalisation-1b : aspect de la page montrée (couleur|grille|fond), lu par l'essai des fonds.
    stage.dataset["look"] = lookTag(doc.page(s.page));
    stage.dataset["selection"] = tags.selection;
    // OH47 (#20) : centre de rotation posé sur la page montrée, « x,y » arrondis à l'unité ; vide sans centre.
    stage.dataset["center"] = s.center ? `${Math.round(s.center.x)},${Math.round(s.center.y)}` : "";
    stage.dataset["bounds"] = tags.bounds;
    stage.dataset["tool"] = tags.tool;
    stage.dataset["table"] = tags.table;
    stage.dataset["tableLinked"] = tags.tableLinked;
    stage.dataset["tableHeader"] = tags.tableHeader;
    stage.dataset["tableAlign"] = tags.tableAlign;
    stage.dataset["tableBorder"] = tags.tableBorder;
    stage.dataset["tableColumn"] = tags.tableColumn;
    stage.dataset["tableMerges"] = tags.tableMerges;
    stage.dataset["tableShades"] = tags.tableShades;
    stage.dataset["tableOpens"] = tags.tableOpens;
    stage.dataset["units"] = tags.units;
    stage.dataset["grouped"] = tags.grouped;
    stage.dataset["pixels"] = tags.pixels;
    stage.dataset["image"] = tags.image;
    stage.dataset["pot"] = tags.pot;
    stage.dataset["detourage"] = detourage.etat();
    stage.dataset["zones"] = tags.zones;
    stage.dataset["zoneMs"] = tags.zoneMs;
    stage.dataset["frames"] = tags.frames;
    stage.dataset["frameRects"] = tags.frameRects;
    stage.dataset["zoneCells"] = tags.zoneCells;
    // OG12 T11 : `data-line-edit`, `data-bind`, `data-line-points` (essais S1, S2, S4).
    stage.dataset["lineEdit"] = tags.lineEdit;
    stage.dataset["bind"] = tags.bind;
    stage.dataset["linePoints"] = tags.linePoints;
    stage.style.cursor = s.tool === "hand" ? "grab" : "";
    // OG24 : page montrée ou disposition changée (Ctrl+Z d'un mode) ; la caméra, elle, passe par onCamera.
    const shown = `${s.page}|${s.pageLayout}`;
    if (shown !== scrollShown) {
      scrollShown = shown;
      scrollbar.update();
    }
  };
  let scrollShown = "";
  mark(engine.state());
  undo.push(engine.onState(mark));
  let chartsPage = "";
  const preloadCharts = (s: { readonly page: string; readonly version: number }): void => {
    const key = `${s.page}|${s.version}`;
    if (key === chartsPage) return;
    chartsPage = key;
    charts.preload(s.page);
    curves?.look(s.page);
  };
  preloadCharts(engine.state());
  undo.push(engine.onState(preloadCharts));
  remark = () => mark(engine.state());
  const markEchelons = (): void => {
    stage.dataset["echelons"] = echelonsTag(effective());
  };
  markEchelons();
  // OS17 : un essai de rendu change à chaud : la scène est repeinte ; la surface réduite change aussi la taille des toiles.
  let shownSettings = settings.get();
  // Réglages partagés par les onglets : retiré aussi si la création échoue plus bas (OI81-R2). Un seul abonnement.
  undo.push(
    settings.onChange((next) => {
      markEchelons();
      const before = shownSettings;
      shownSettings = next;
      if (next.boundedSurface !== before.boundedSurface && !stage.hidden) fit();
      if (TRIAL_KEYS.some((k) => next[k] !== before[k])) engine.redraw();
    }),
  );
  // La zone de texte suit le zoom (T90) ; la caméra est publiée pour les essais (S5b).
  const onCamera = (c: Camera): void => {
    editor.follow(c);
    scrollbar.update();
    stage.dataset["camera"] = cameraTag(c);
  };
  stage.dataset["camera"] = cameraTag(engine.camera());
  undo.push(engine.onCamera(onCamera));
  undo.push(engine.onContactEnd(inkRest));
  // OI69 (T5) : cadres vivants des pages web, au-dessus des canvas ; masqués tant que l'onglet n'est pas montré (décision 39).
  const webPlace: WebPlaceDeps = {
    assets,
    runAll: (cmds) => {
      const change = engine.runAll(cmds);
      return change === null ? [] : change.ids.filter((id) => !change.removed.includes(id));
    },
    element: (id) => {
      const el = doc.element(id);
      const page = doc.pageIds().find((p) => doc.elementIds(p).includes(id));
      return el?.kind === "image" && page !== undefined ? { page, el } : null;
    },
    rank: (id) => {
      const page = doc.pageIds().find((p) => doc.elementIds(p).includes(id));
      return page === undefined ? 0 : doc.elementIds(page).indexOf(id);
    },
    secret: sharedSecret,
    card: drawWebCard,
  };
  const webFrames = createWebFrames({
    stage,
    index: webIndex,
    camera: () => engine.camera(),
    page: () => engine.state().page,
    visible: () => {
      const out: { id: string; assetId: string; assetName: string; matrix: Matrix; w: number; h: number }[] = [];
      // OR90 : les images seules (liste gardée par version), pas la vue de chaque élément de la page à chaque relâché
      // et à chaque mouvement de caméra.
      for (const id of doc.elementIdsOfKind(engine.state().page, "image")) {
        const el = doc.element(id);
        if (el?.kind !== "image") continue;
        const name = doc.asset(el.image.asset)?.name ?? "";
        if (!isActivityOrWebAssetName(name)) continue;
        const [w, h] = displaySize(el.image);
        out.push({ id, assetId: el.image.asset, assetName: name, matrix: el.transform, w, h });
      }
      return out;
    },
    selection: () => engine.state().selection,
    replace: (id, c, trust) => replaceWeb(webPlace, id, c, trust),
    open: (url) => shared.openLink?.(url),
    deselect: () => engine.select([]),
    select: (id) => engine.select([id]),
    menu: (id, at) => (shared.onWebMenu === undefined ? engine.select([id]) : shared.onWebMenu(id, at)),
    edit: (id) => shared.onWebEdit?.(id),
    move: (id, dx, dy) => void engine.runAll([{ type: "Transform", ids: [id], matrix: [1, 0, 0, 1, dx, dy] }]),
    online: () => globalThis.navigator?.onLine !== false,
    sites: () => shared.webSites?.() ?? [],
    onHoles: () => redraw(),
    blocHostUrl: blocHostUrlFor(globalThis),
    // OI82 (D14) : deux doigts sur le jeu bougent le tableau (zoom borné par la caméra).
    gesture: (dx, dy, k, cx, cy) => {
      engine.view.panBy(dx, dy);
      engine.view.zoomAt(cx, cy, k);
    },
  });
  undo.push(() => webFrames.dispose());
  webFramesRef = webFrames;
  playRef = (id) => webFrames.play(id);
  webFrames.hide();
  undo.push(engine.onState(() => webFrames.sync()));
  if (shared.subscribeDevice !== undefined) undo.push(shared.subscribeDevice(() => webFrames.sync()));
  undo.push(engine.onCamera(() => webFrames.sync()));
  undo.push(webIndex.onChange(() => webFrames.sync()));
  // OS12 (E3-5) : processus graphique relancé (pilote, veille, changement d'écran) : la toile de scène revient vide, et un
  // trait écrit n'y peindrait que lui-même. La page entière est repeinte.
  sceneCanvas.addEventListener("contextrestored", () => redraw(), { signal });
  // Seul producteur de #stage[data-webgl-perdu] (inventaire de l'ancienne barre).
  choice.interaction.addEventListener(
    "webglcontextlost",
    () => {
      stage.dataset["webglPerdu"] = "1";
    },
    { signal },
  );

  let disposed = false;
  // OH49 (#3) : à l'ouverture, les fichiers des reliefs GLB sont lus ; jusque-là `solidOf` rend null.
  for (const p of doc.pageIds()) for (const id of doc.elementIdsOfKind(p, "model3d")) solidOf(id);
  return {
    doc,
    engine,
    webIndex,
    stage,
    choice,
    sampler,
    samplerOptions,
    trail,
    measure,
    media: players,
    detourage,
    selectedMedia,
    mediaState,
    models,
    textEditor: editor,
    selectedModel3d,
    modelState: (id) => models.state(id),
    ...(pdf === undefined ? {} : { openPdf }),
    toggleOrbit,
    resetModelView,
    solidOf,
    selectedSolid,
    solidLineage,
    poseSolid,
    applyZoneTemplate,
    setSolidOption,
    setSolidUnfold,
    previewSolidUnfold,
    animateSolidUnfold,
    setSolidExplode,
    previewSolidExplode,
    explodeToggle,
    explodeRequested,
    stepSolidExplode,
    pieceChoice,
    nextPiece,
    releasePiece,
    setPieceMode,
    previewPiece,
    movePiece,
    resetPieces,
    pieceKey,
    pieceGrab,
    solidIdle,
    solidNetPage,
    solidFront,
    orbitSolid,
    effective,
    graphics,
    bench: () => ({
      sampler,
      onLiveDrawn: (cb) => engine.onLiveDrawn(cb),
      frameDurations: () => engine.frameDurations(),
      options: {
        coalesced: samplerOptions.coalesced,
        predicted: samplerOptions.predicted,
        raw: samplerOptions.raw,
        desynchronized: graphics().desynchronized === true, // OR91 (A9) : lu sur le contexte ouvert
        inkTrail: trail.status === "on",
      },
      environment: {
        userAgent: navigator.userAgent,
        devicePixelRatio: window.devicePixelRatio || 1,
        support,
      },
      coreVersion: shared.coreVersion,
      graphics,
      echelons: () => echelonsTag(effective()),
      now: () => new Date().toISOString(),
    }),
    activate() {
      if (disposed) return;
      stage.id = "stage";
      sceneCanvas.id = "scene";
      choice.interaction.id = "interaction";
      editor.element.id = TEXT_EDITOR_ID;
      stage.hidden = false;
      active = true;
      fit();
      webFrames.show();
      islandsMoved();
      stopIslands();
      stopIslands = watchIslands(stage.ownerDocument.body, islandsMoved);
    },
    deactivate() {
      active = false;
      webFrames.hide(); // décision 39 : onglet masqué, cadres démontés (rien ne tourne ni ne charge en arrière-plan)
      stopIslands();
      closeOrbit();
      players.pauseAll();
      stage.hidden = true;
      picker.close();
      // Revue T12 (n° 2) : le HUD du Tracé vit dans le conteneur partagé par les onglets ; le quitter fait comme un
      // changement de page (`leaveAll("page")`) : tracé terminé ouvert dans son onglet, étiquette et HUD cachés.
      traceTool?.leave?.("page");
      traceHud.hide();
      for (const el of [stage, sceneCanvas, choice.interaction, editor.element]) el.removeAttribute("id");
      engine.releaseKeys();
      engine.clearFading(); // T9 (M1, #21) : onglet quitté, le laser et l'encre éphémère disparaissent aussitôt
      freeTiles();
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      // OI81-R2 : la liste de l'échec de la création, à l'envers, vidée (rien n'est gardé vivant par la session fermée) ;
      // le document après tout ce qui le lit. Une erreur passe, comme avant : sans `try`, contrairement à l'échec.
      for (const free of undo.splice(0).reverse()) free();
      doc.free();
    },
  };
}
