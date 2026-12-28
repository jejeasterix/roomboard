/**
 * Moteur d'interaction (DA2) : relie le routeur (par `sink` et `view`), les outils, la caméra, le rendu et le cœur.
 * Sans framework ni DOM : la page (main.ts) branche les événements et injecte outils et rendu. Une écriture par geste,
 * au relâché (D38) ; toute erreur du cœur (dernière page, points invalides…) est attrapée et rendue dans l'état.
 * Lot 3b (D17) : outil main, barre d'espace tenue (lue par le routeur), caméra par page ; historique des images borné.
 */
import { CoreLostError, isCorePanic } from "../core/panic";
import type { WebIndex } from "../web/web-index";
import { createImageEdit, type ImageEdit, type ImageEditSession } from "./tools/image-edit";
import { createFadingInk, withAlpha } from "./fading-ink";
import { NO_CHANGE, type Bounds, type CellLook, type Change, type Command, type CoreDocument, type CoverCommand, type GridView, type LineBinding, type Matrix, type PageLayout, type PageMode, type ShapeKind, type StrokeElement, type StrokeStyle } from "../core/api";
import { createFrameLoop, type FrameLoopDeps } from "../proto/frame-loop";
import { fitFor, fitFrame, isWhole, IDENTITY, panBy as panCamera, screenToWorld, worldToScreen, scrollBounds, scrollTo, viewBounds, zoomAt as zoomCamera, type Camera, type ScrollBounds } from "./camera";
import type { CloseReason, DrawTool, GestureSink, ObjectPinchSink, ToolChoice, ViewSink } from "./input/gesture";
import type { InputSample } from "./input/sampler";
import { expandToGroups, keepWholeGroups, selectionUnits, viewsOf, type GroupedView } from "./groups";
import { mirrorPlan, planRotateAbout, splitCellGuests, type ArrangeHow, type ArrangeMember, type MirrorAxis } from "../core/arrange";
import { cornersOf, vertexAngles, type AngleMark } from "./tools/angles";
import { hasAxisLines, mirrorMembers } from "./tools/mirror";
import { stepTarget, wholeUnits } from "../app/layer-list";
import { objectMenuKey, noteKey, arrangeKey, rotateKey, cellKey, nudgeKey, toolKey, editAction, enterAction, inEditable, isCtrlKey, isPanKey, keyAction, lineEditKey, linkedKey, navKey, objectKey, orderKey, pageKey, scrollKey, tableKey, toShapeKey, type KeyLike, type LinkDir } from "./input/keys";
import { highlighterStyle, DEFAULT_ITEM_STYLE, mergeItemStyle, type ItemStyle } from "./item-style";
import { elbowedOf, LINE_HEIGHT_NEUTRAL, opacityOf, type LookPatch } from "../core/look";
import { penLook } from "./tools/pen";
import { recognizeStroke, straightenCommands, type Straightened } from "./straighten";
import { applyMatrix, det, invertMatrix, isBoxShape, isSegment } from "../core/shapes";
import { isNote, labelPlacement, noteColorById } from "../core/shape-label";
import { linkedNodeIn } from "./flow-nav";
import { createLineEditor, type LineEditor } from "./tools/line-edit";
import { linkedCopy, worldPoints } from "./tools/line-points";
import { mergeOverlays, overlayKey, overlayKeepOut, EMPTY_OVERLAY, type EditOverlay, type ElementBadges, type ScreenRect } from "./render/overlay";
import { MIN_DOT_PX, MIN_GRID_PX } from "./render/grid-paint";
import type { FormatAction, FormatState } from "./rich-edit";
import type { Renderer } from "./render/renderer";
import { validColor } from "../core/rich-text";
import { PAGE_BACKGROUND, pageFrame, pageLayoutOf, type PageRect } from "./page";
import { DEFAULT_TEXT_SIZE } from "./text-layout";
import type { TextStyle, TextTool } from "./tools/text";
import type { TableAction, TableCellState } from "./table-geom";
import { createObjectPinch, nearBox, type Grabbed } from "./tools/object-pinch";
import { createModelOrbit, type ModelOrbit, type ModelOrbitSession, type PieceDrag } from "./tools/model-orbit";
import { SELECT_TOL_PX } from "./tools/select";
import { clampSides, DEFAULT_POLYGON, polygonSidesKey, stepSides, type PolygonOpts } from "./tools/polygon";
import { DEFAULT_MATHS, isMathsTool, MATHS_TOOL_IDS, type MathsOpts, type MathsToolId } from "./maths/kind";
import { SOLID_KINDS, type SolidKind, type SolidSpec } from "./maths/solids";
import { HIDDEN_MAGNET_GRID } from "../grid-edit";
import { DEFAULT_ZONE_TEMPLATE, isZone, ZONE_TEMPLATES } from "../grid-zone";
import { blocksView, breakPlan, groupPlan } from "./maths/base-ten";
import { shadeCounts } from "./maths/times-table";
import { currencyOf } from "./maths/currencies";
import { MATHS_KINDS, normalizeMaths } from "./maths/registry";
import { traceStyleOf } from "./elastic";
import { CURSOR_HOME_PX } from "./tools/node-cursor";
import { inLinkBadge, linkBadgeBox } from "./render/link-badge";
import { clampCamera, PITCH_LIMIT, type ModelCamera } from "./render/model-frames";
import { a4FitSize, a4Size, addFrame, carriedIds, frameAt, frameAwareBounds, frameAwareDoc, FRAME_NAME_PX, FRAME_OVERLAP_MESSAGE, frameMembers, frameRectOf, frameStepTo, isFrameView, mergeChanges, overlaps, placeRect, rankAfterFrames, settleInserted, slideFrames, unwrapDelta, wrapRect, type A4Orientation, type SlideFrame, type Tally } from "./frames";
import { NO_LIVE, type FillTool, type FrameTool, type GestureTool, type GridZoneTool, type LeaveReason, type LivePart, type MathsTool, type NoteTool, type PointTool, type PolygonTool, type SelectionTool, type SolidsTool, type TableTool, type ToolContext, type TraceTool } from "./tools/tool";
import { latticeOf, near, step as gridStep, type Dir, type Lattice, type Pt } from "./tools/grid-walk";
import { magnetOn, magnetPoint } from "./tools/magnet";
import type { ChartLinks } from "../charts/chart-links";
import { CHART_ASSET_NAME, type ChartType } from "../charts/chart-file";
import { CHART_H, CHART_W } from "../charts/chart-paint";
import { placeChart } from "../charts/chart-place";

/** OG73 (D26) : genres que « Cacher » ne prend pas (tableau, média, objet 3D). */
const UNHIDEABLE: ReadonlySet<string> = new Set(["table", "media", "model3d"]);

export interface SelectionWeb {
  readonly id: string;
  readonly type: "page" | "code" | "activite";
  readonly trusted: boolean;
  /** OI82 : type d'activité (`activite` seulement). */
  readonly modele?: string;
}
/** OT73 : durée d'un geste avant que la barre montre l'outil temporaire, ms : un toucher bref à deux doigts n'y change rien. */
export const ACTING_MS = 120;

export interface EngineState {
  readonly tool: ToolChoice;
  /** OT73 : outil qui agit à la place de `tool` le temps d'un geste (Main sous deux doigts, Gomme sous la paume), pour le
   *  bouton allumé seulement ; null : `tool` agit. Facultatif comme fillColor : le moteur le publie toujours. */
  readonly acting?: "hand" | "eraser" | null;
  readonly canUndo: boolean;
  readonly canRedo: boolean;
  readonly page: string;
  /** Rang de la page montrée (0 = première) et nombre de pages (D16 : compteur « 3 / 7 »). */
  readonly pageIndex: number;
  readonly pageCount: number;
  /** Mode lu de la page montrée (`"page"` ou `"infinite"`) et disposition (paysage, portrait, infini) ; T8. */
  readonly pageMode: PageMode;
  readonly pageLayout: PageLayout;
  /** Éléments sélectionnés (outil Sélection, T55) et leur boîte monde ; vides tant que la sélection n'est pas branchée. */
  readonly selection: readonly string[];
  readonly selectionBounds: Bounds | null;
  /** C3 (Z13) : unités de la sélection (groupes extérieurs et éléments libres) ; 0 sans sélection. */
  readonly selectionUnits: number;
  /** C3 (Z13) : un élément sélectionné au moins porte un groupe. */
  readonly selectionGrouped: boolean;
  /** C5 (I25, I33) : id de l'image sélectionnée seule ; null sinon. Facultatif (comme fillColor) : le moteur le publie toujours. */
  readonly selectionImage?: string | null;
  /** OI69 : la sélection seule est un élément web (page ou bloc de code) ; `trusted` : marque vérifiée. Facultatif comme `selectionImage`. */
  readonly selectionWeb?: SelectionWeb | null;
  /** OK16 (M16) : tableau choisi seul (« Diagramme ») ; diagramme choisi seul (« Barres », « Camembert »). Facultatifs comme `selectionImage`. */
  readonly selectionTable?: string | null;
  readonly selectionChart?: { readonly id: string; readonly type: ChartType } | null;
  /** Cellule active de l'outil Tableau (C10a) : rangs et taille du tableau ; null sans cellule active. */
  readonly tableCell: TableCellState | null;
  /** C10b (F29) : zones fusionnées et cellules ombrées de tous les tableaux de la page montrée, quel que soit l'outil. */
  readonly tableMerges: number;
  readonly tableShades: number;
  /** personnalisation-3 (DS3) : caches ouverts de la page montrée (`#stage[data-table-opens]`). */
  readonly tableOpens: number;
  /** État de la barre de format (C7b, R15) : saisie ouverte de l'outil Texte ou Tableau actif ; null sinon. */
  readonly textFormat: FormatState | null;
  /** Couleur du pot (C6a, D16) ; null = « Aucune ». Facultative (PC5) : le moteur la publie toujours. */
  readonly fillColor?: string | null;
  /** Tolérance du pot sur une image (C6b, B10), entier de 0 à 100 ; facultative comme fillColor (le moteur la publie). */
  readonly fillTolerance?: number;
  /** OJ85 (déc. 4) : gomme « objet entier » (vrai) ou « partie » (faux) ; facultatif comme fillTolerance (le moteur le publie). */
  readonly eraserWhole?: boolean;
  /** OH47 (#9) : côtés et sorte de triangle du Polygone ; facultatif comme fillColor (le moteur le publie). */
  readonly polygon?: PolygonOpts;
  /** OI68 (T4) : cadres de la page montrée, dans l'ordre des diapos ; facultatif (le moteur le publie). */
  readonly frames?: readonly SlideFrame[];
  /** OI68 (T7, D13, D12, D7) : un cadre seul est choisi ; la sélection a des objets à mettre dans un cadre ; l'un d'eux est
   *  dans un cadre (retirer). Facultatifs (le moteur les publie). */
  readonly frameSelected?: boolean;
  readonly canWrap?: boolean;
  readonly inFrame?: boolean;
  /** OI68 (T7, D7) : cadre dont le nom s'écrit (îlot du nom) ; `at` = coin haut gauche en pixels d'écran ; null sinon. */
  readonly frameNaming?: { readonly id: string; readonly label: string; readonly at: { readonly x: number; readonly y: number } } | null;
  /** OH48 (#6) : réglages de séance des cinq outils de maths ; facultatif comme fillColor (le moteur les publie). */
  readonly maths?: MathsOpts;
  /** OH49 (#4) : sorte de solide que pose l'outil Solides ; facultative comme fillColor (le moteur la publie). */
  readonly solidKind?: SolidKind;
  /** OK25 (D13) : modèle de quadrillage que pose l'outil Zone quadrillée (id de `ZONE_TEMPLATES`). */
  readonly zoneTemplate?: string;
  /** OH48 (#14) : un tableau seul choisi a au moins une case ombrée ouverte (« Tout cacher ») ou fermée (« Tout montrer »). */
  readonly cellsToHide?: boolean;
  readonly cellsToShow?: boolean;
  /** OH48 (#32) : « Casser » permis (une dizaine ou une centaine seule choisie) ; « Faire une dizaine » ou « … centaine ». */
  readonly blocksBreak?: boolean;
  readonly blocksGroup?: "ten" | "hundred" | null;
  /** OH47 (#34) : couleur de l'élastique du Tracé (null : Tracé ordinaire) ; facultatif (le moteur le publie). */
  readonly elastic?: string | null;
  /** OG11 (déc. 23) : style courant des créations et du panneau d'options. Facultatif comme fillColor (PC5) : le moteur
   *  le publie toujours. */
  readonly itemStyle?: ItemStyle;
  /** T18 (H5, déc. 38) : élément dont l'éditeur de lien est ouvert (Ctrl+K ou bouton Lien, un seul élément) ; null
   *  sinon. Facultatif comme fillColor (PC5) : le moteur le publie toujours. */
  readonly linkEditing?: string | null;
  /** OG23 (T8) : la pipette de scène est armée (le prochain toucher de la scène lit une couleur). Facultatif comme fillColor (PC5). */
  readonly picking?: boolean;
  /** OG12 T11 (n° 20 à 23) : ligne ou flèche en « Modifier les points » ; null hors édition. Facultatif comme
   *  linkEditing : le moteur le publie toujours. */
  readonly lineEditing?: string | null;
  /** OG12 T11 : nombre de points choisis dans l'éditeur ; 0 hors édition. */
  readonly linePointsSelected?: number;
  /** OG12 T11 (n° 16) : objet surligné comme cible d'une liaison par le calque d'édition ; null sinon. */
  readonly bindHint?: string | null;
  readonly elementCount: number;
  readonly version: number;
  /** Dernier refus du cœur (message lisible), effacé à la commande réussie suivante. */
  readonly error: string | null;
  /** OG69 (G5) : aimant de la grille de la page montrée (`grid.snap`) ; absent : page sans grille. */
  readonly magnet?: boolean;
  /** OG73 (D24) : « Symétrique » permis : sélection non vide et grille visible à lignes candidates. */
  readonly mirrorable?: boolean;
  /** OG73 (D26) : « Cacher » permis : sélection non vide, sans tableau, média ni objet 3D. */
  readonly hideable?: boolean;
  /** OG73 (D26) : tout ce qui est choisi est caché (opacité 0) : le bouton dit « Montrer ». */
  readonly selectionHidden?: boolean;
  /** OG73 (D23) : mode Axe ouvert. */
  readonly mirroring?: boolean;
  /** OH47 (#19) : un élément choisi a des sommets (bouton « Angles » permis). */
  readonly angleable?: boolean;
  /** OH47 (#19) : tous les éléments choisis qui ont des sommets ont leurs angles montrés (au moins un) : bouton pressé. */
  readonly anglesShown?: boolean;
  /** OH47 (#20) : un centre de rotation est posé sur la page montrée. */
  readonly centerPosed?: boolean;
  /** OH47 (#20) : centre posé sur la page montrée (unités de page), ou null. */
  readonly center?: { readonly x: number; readonly y: number } | null;
  /** OH47 (#22) : mode centre ouvert. */
  readonly centering?: boolean;
  /** OH47 (#27) : « Garder la figure de départ » allumé. */
  readonly keepOriginal?: boolean;
  /** OH16 (S4) : la sélection n'a que des traits et au moins un est reconnu (bouton « Convertir en forme »). */
  readonly toShape?: boolean;
}

/** OH45 (DA-2) : étape hors document (pose, déplacement, réglage d'un instrument) ; `page` : la page où elle a lieu. */
export interface SideStep {
  readonly page: string;
  undo(): void;
  redo(): void;
}

/** OH45 (DA-3) : guide d'un trait du Stylo ; `project` reçoit et rend des points en px de la scène. */
export interface StrokeGuide {
  project(s: InputSample): InputSample;
  /** Fin du trait guidé (relâché, abandon, outil quitté, page changée) : le bord s'éteint. */
  done?(): void;
}

/** OH45 (DA-3) : lue au début de chaque geste du Stylo ; null : trait libre. */
export type StrokeGuideSource = (pointerId: number, at: InputSample, pointerType: string) => StrokeGuide | null;

/** Molette en px CSS relatifs à la zone de dessin (deltas déjà ramenés en px par la page). */
export interface WheelInput {
  readonly x: number;
  readonly y: number;
  readonly deltaX: number;
  readonly deltaY: number;
  readonly ctrlKey: boolean;
}

export interface ToolFactories {
  /** OG11 : le style courant (`ItemStyle` étend la couleur et l'épaisseur du stylo). */
  pen(ctx: ToolContext, style: () => ItemStyle): GestureTool;
  eraser(ctx: ToolContext): GestureTool;
  /** Outils d'édition (lot 4) ; absents : outils inertes (tests du moteur, amorce partielle). */
  select?(ctx: ToolContext): SelectionTool;
  shape?(ctx: ToolContext, kind: ShapeKind, style: () => ItemStyle): GestureTool;
  text?(ctx: ToolContext, style: () => TextStyle): TextTool;
  /** Outil Tableau (C10a) ; absent : outil inerte. */
  table?(ctx: ToolContext, style: () => TextStyle): TableTool;
  /** Outil Pot (C6a, D15) ; `color` lue au relâché ; absent : outil inerte. */
  fill?(ctx: ToolContext, color: () => string | null, tolerance: () => number): FillTool;
  /** OH12 : pointeur laser ; absent (annotation du bureau, tests) : outil inerte. */
  laser?(ctx: ToolContext): GestureTool;
  /** OG71 : outil Tracé sur grille (style courant des formes, D7) ; absent : outil inerte. */
  trace?(ctx: ToolContext, style: () => ItemStyle): TraceTool;
  /** OH47 (DA-2) : outil Polygone ; absent : outil inerte. */
  polygon?(ctx: ToolContext, style: () => ItemStyle, opts: () => PolygonOpts): PolygonTool;
  /** OH16 : outil Note (style courant : couleur de note) ; absent : outil inerte. */
  note?(ctx: ToolContext, style: () => ItemStyle): NoteTool;
  /** OI68 (T4) : outil Cadre ; absent : outil inerte. */
  frame?(ctx: ToolContext): FrameTool;
  /** OH48 (DA-1) : outil Maths, une instance pour les cinq ids ; `kind` : la sorte de l'outil courant ; absent : inerte. */
  maths?(ctx: ToolContext, kind: () => MathsToolId, opts: () => MathsOpts): MathsTool;
  /** OH49 (#4) : outil Solides (pose au toucher, Entrée au centre de la vue) ; absent : outil inerte. */
  solids?(ctx: ToolContext): SolidsTool;
  /** OK25 (D13) : outil Zone quadrillée ; absent : outil inerte. */
  gridZone?(ctx: ToolContext): GridZoneTool;
  /** OG73 (D32) : outil Point du Repère (style courant) ; absent : outil inerte. */
  point?(ctx: ToolContext, style: () => ItemStyle): PointTool;
}

export interface EngineDeps {
  readonly doc: CoreDocument;
  readonly renderer: Renderer;
  readonly frames: FrameLoopDeps;
  readonly tools: ToolFactories;
  /** OI68 (T4, D29) : document gabarit des cadres (`frameTemplateFor`) ; absent : aucun cadre ne se pose. */
  readonly frameTemplate?: () => CoreDocument;
  readonly penStyle?: StrokeStyle;
  /** OG11 (déc. 23) : style courant gardé sur l'appareil ; absent : `penStyle` fusionné au style par défaut. */
  readonly itemStyle?: ItemStyle;
  /** OT93 : code de la monnaie gardée sur l'appareil ; absent ou inconnu : l'euro. */
  readonly currency?: string;
  /** C5 (I29) : couleur d'origine d'un pixel source, pour la pipette ; absent : la pipette ne rend rien. */
  readonly images?: { colorAt(asset: string, x: number, y: number): string | null; thumbnail?(asset: string, size: number): globalThis.ImageData | null; dropPreview?(id: string): void };
  /** OF83 : haut de la page ajustée, en px de scène, lu à chaque ajustement (sous les îlots du haut) ; absent : 16. */
  readonly fitTop?: () => number;
  /** OT35 : places de la scène libres de barres (`freeRooms`), lues à chaque ajustement ; absent : la vue sous `fitTop`. */
  readonly fitRooms?: () => readonly PageRect[];
  /** Disposition d'une page neuve (profil actif, `behavior.pageMode`) ; absent : paysage. */
  readonly pageMode?: () => PageLayout;
  /** T18 (déc. 38) : ouverture d'un lien (`ShellPort.openLink`), appelée seulement au relâché d'un toucher du badge avec
   *  l'outil Sélection ; absent : rien ne s'ouvre. */
  readonly openLink?: (url: string) => void;
  /** OI69 : index des éléments web du document ; absent : aucune image n'est reconnue comme élément web. */
  readonly web?: Pick<WebIndex, "peek" | "load" | "onChange">;
  /** OK16 (M16, DA-2) : diagrammes liés aux tableaux ; absent : aucun diagramme ne suit son tableau. */
  readonly charts?: ChartLinks;
  /** OK16 (M15) : courbes refaites quand le repère de leur page change ; absent : elles restent telles quelles. */
  readonly curves?: { follow(change: Change): readonly (Command | ((created: readonly string[]) => Command))[] };
  /** OI82 (D19) : Entrée sur une activité seule choisie la joue ; vrai : touche prise, faux : comportement d'avant. */
  readonly play?: (id: string) => boolean;
  /** OH12 (#23) : le stylo peut s'effacer seul ; absent = faux (annotation du bureau : l'encre dure toujours). */
  readonly ephemeralInk?: boolean;
  /** OH49 (DA-1) : crochets des solides (relief fabriqué par le code) tenus par la session ; absent : aucun solide. */
  readonly solids?: SolidHooks;
  /** OK25 (D13) : pose d'une zone quadrillée du modèle `template`, tenue par la session ; absent : outil inerte. */
  readonly zones?: { place(template: string, at: Bounds | readonly [number, number]): void };
}

/** OH49 (DA-1, #3 à #7) : ce que le moteur demande à la session pour les solides. `of` lit l'index sans attendre (null :
 *  pas un solide, ou fichier pas encore lu) ; `pose` pose la sorte en `at` (unités de page) ; `view` écrit la vue de
 *  `id` (instantané compris, une étape) ; `orbit` ouvre la rotation au doigt de `id` avec les premiers échantillons. */
export interface SolidHooks {
  of(id: string): SolidSpec | null;
  /** `magnet` faux : Alt tenue, l'aimant de la grille est coupé (OT57). */
  pose(kind: SolidKind, at: readonly [number, number], magnet: boolean): void;
  view(id: string, v: ModelCamera): void;
  orbit(id: string, first: readonly InputSample[]): void;
  /** Vue éclatée : touche `key` (flèche) pour la pièce choisie du solide `id` ; vrai si elle l'a prise (la pièce est déplacée ou tournée). */
  pieceKey?(id: string, key: string): boolean;
}

/**
 * Raccourcis de page (DA9) pris avant le moteur : hors champ de saisie et hors IME (`pageKey`). Une touche tenue
 * (`repeat`) ne crée jamais de page ni de copie (H7). Vrai si l'action a eu lieu (la page appelle preventDefault).
 * `sidebar-pages` et `sidebar-layers` ouvrent l'onglet Pages ou Calques de la barre latérale (lot 2 pour le second).
 */
export function pageShortcut(
  e: KeyLike & { readonly repeat?: boolean },
  engine: Pick<Engine, "prevPage" | "nextPage" | "nextOrAdd" | "addPage" | "duplicatePage">,
  toggleSidebar?: (tab: "pages" | "calques") => void,
): boolean {
  if (inEditable(e.target)) return false;
  const k = pageKey(e);
  if (k === null) return false;
  const held = e.repeat === true;
  switch (k) {
    case "prev":
      return engine.prevPage();
    case "next":
      return held ? engine.nextPage() : engine.nextOrAdd();
    case "add":
      return !held && engine.addPage();
    case "duplicate":
      return !held && engine.duplicatePage();
    case "sidebar-pages":
      if (toggleSidebar === undefined) return false;
      toggleSidebar("pages");
      return true;
    case "sidebar-layers":
      if (toggleSidebar === undefined) return false;
      toggleSidebar("calques");
      return true;
  }
}

/** OG24 : marge sous le bas d'une page portrait défilée jusqu'en bas, en px de scène (le haut garde `fitTop`). */
export const SCROLL_BOTTOM = 16;

/** Ascenseur de la page portrait montrée (OG24) : `at` 0 = haut de page, 1 = bas ; `visible` = part de la page à
 *  l'écran (0-1) ; `top` = haut de page ajustée, px de scène ; `span` = hauteur d'écran, px, de `top` à la marge du bas. */
export interface PageScroll {
  readonly at: number;
  readonly visible: number;
  readonly top: number;
  readonly span: number;
}

/** Deux caméras identiques au px près (OG27 : une vue restée à son ajustement). */
const sameCamera = (a: Camera, b: Camera): boolean => a.zoom === b.zoom && a.tx === b.tx && a.ty === b.ty;

/**
 * Touches de l'ascenseur (OG24), prises seulement si la vue bouge : ↑ ↓ d'un huitième de `span`, Maj+↑ ↓ de 90 % de
 * `span`, Début et Fin aux bords. Hors portrait (ou page qui tient dans la vue) : rien, la touche passe.
 */
export function scrollShortcut(e: KeyLike, engine: Pick<Engine, "pageScroll" | "scrollPageBy" | "scrollPageTo">): boolean {
  const k = scrollKey(e);
  const s = k === null ? null : engine.pageScroll();
  if (s === null) return false;
  switch (k) {
    case "top":
      return engine.scrollPageTo(0);
    case "bottom":
      return engine.scrollPageTo(1);
    case "up":
    case "down":
      return engine.scrollPageBy((k === "up" ? -1 : 1) * (s.span / 8));
    default:
      return engine.scrollPageBy((k === "screen-up" ? -1 : 1) * s.span * 0.9);
  }
}

export interface OrbitOptions {
  readonly view: ModelCamera;
  onView(v: ModelCamera): void;
  onCommit(v: ModelCamera): void;
  closed?(): void;
  /** Vue éclatée : appui sur l'image du solide en `at` (0..1 de la boîte de l'objet, y vers le bas) ; rend le geste de la pièce touchée,
   *  ou null (le solide tourne). Les déplacements sont donnés en hauteurs d'image et en px d'écran. */
  grab?(at: { readonly x: number; readonly y: number }): PieceDrag | null;
}
export type { PieceDrag };

export interface Engine {
  readonly sink: GestureSink;
  readonly view: ViewSink;
  tool(): ToolChoice;
  setTool(t: ToolChoice): void;
  run(cmd: Command): Change | null;
  /** T37 : plusieurs commandes d'un même changement, une seule étape d'annulation (un annuler les défait toutes, un
   *  rétablir les refait) ; une seule émission. Liste vide : null. Une commande refusée arrête la suite (erreur de l'état). */
  runAll(cmds: readonly (Command | ((created: readonly string[]) => Command))[]): Change | null;
  /** Lot 2 (calques) : outil Sélection, sélection = `ids` de la page montrée (les inconnus sont ignorés) ; [] la vide. */
  select(ids: readonly string[]): void;
  /** OK16 (M16) : diagramme en barres posé à droite du tableau choisi seul, puis choisi ; une étape ; faux sans tableau seul. */
  makeChart(): boolean;
  /** OK16 (M16) : le diagramme choisi seul change de type, même place, une étape ; faux sans effet. */
  setChartType(type: ChartType): boolean;
  /** Lot 2 : bloc `ids` au rang `to` de la pile (0 = arrière-plan) ; une étape ; faux si refusé ou sans effet. */
  restack(ids: readonly string[], to: number): boolean;
  /** Lot 2 : la sélection (groupes entiers) au premier plan ; faux sans sélection ou déjà en haut. */
  bringToFront(): boolean;
  /** Lot 2 : la sélection (groupes entiers) à l'arrière-plan ; faux sans sélection ou déjà en bas. */
  sendToBack(): boolean;
  /** Lot 2 : la sélection d'un rang vers le premier plan (`up`) ou l'arrière-plan (`down`) ; faux si impossible. */
  reorder(dir: "up" | "down"): boolean;
  /** C3 (Z1) : groupe la sélection (≥ 2 unités) ; une étape ; sélection gardée ; faux si rien n'est fait. */
  group(): boolean;
  /** C3 (Z1) : retire le groupe extérieur de la sélection ; faux sans groupe. */
  ungroup(): boolean;
  /** Supprime `ids` comme Suppr : une étape, sélection vidée, Annuler resélectionne (Couper). */
  deleteElements(ids: readonly string[]): void;
  /** C3 (Z7) : objets de `src` en haut de la page montrée, translatés ; outil Sélection, sélection = objets insérés.
   *  OI68 (D31) : un lot ; un cadre arrivé qui chevauche décale tout l'arrivage à droite du dernier cadre, rangé en
   *  dernière diapo ; sélection = les objets insérés sans les membres des cadres arrivés (D8). */
  insertFragment(src: CoreDocument, dx: number, dy: number): Change | null;
  /** OI68 (D8) : la sélection et les membres de ses cadres, ordre de la page (copier, couper, glisser). */
  selectionWithMembers(): readonly string[];
  /** C3 (Z12) : pages de `src` après la page montrée ; la première insérée est montrée. */
  insertPages(src: CoreDocument): Change | null;
  undo(): void;
  redo(): void;
  /** OH45 (DA-2) : empile une étape hors document (instrument) à la version courante ; Ctrl+Z la défait dans l'ordre
   *  réel, mêlée aux lots du cœur ; elle masque Rétablir du cœur jusqu'à la prochaine écriture. */
  pushSideStep(step: SideStep): void;
  /** OH13 (DA-2) : rideau ou projecteur de la page, hors annulation ; faux et `error` posé si le cœur refuse. */
  writeCover(cmd: CoverCommand): boolean;
  /** OH13 (#17) : garde d'écriture, (x, y) en px de la scène ; vrai = zone couverte ; null retire. */
  setCoverGuard(g: ((x: number, y: number) => boolean) | null): void;
  /** OH45 (DA-3) : source du trait guidé, posée par la couche des instruments ; null la retire (trait inchangé). */
  setStrokeGuide(fn: StrokeGuideSource | null): void;
  /** OH45 (#11) : vrai pendant un trait guidé du pointeur `pointerId` (la traînée déléguée ne dessine rien). */
  guided(pointerId: number): boolean;
  /** OH45 (DA-4) : trait d'encre ordinaire (une CommitStroke, une étape) sur la page montrée, au style du Stylo, ni case
   *  ni fondu, même en encre éphémère ; points monde x, y, p ; null si moins de 2 points ou si la pipette, le rognage ou
   *  l'orbite sont ouverts (l'avis est affiché par la barre de l'instrument, #12). */
  commitTrace(points: readonly number[]): Change | null;
  /** OH45 (#12) : couleur et épaisseur du Stylo, pour l'aperçu d'un arc dans la couche. */
  traceStyle(): { readonly color: string; readonly width: number };
  /** OH45 (#12) : vrai tant que la pipette, le rognage ou l'orbite prennent les gestes. */
  traceBlocked(): boolean;
  /** Vrai si la touche est prise par le moteur (annuler, rétablir, espace tenu) : la page appelle preventDefault. */
  key(e: KeyLike): boolean;
  /** Relâché d'une touche : vrai si c'était l'espace tenu par le moteur. */
  keyUp(e: KeyLike): boolean;
  /** Perte du focus de la fenêtre : l'espace est relâché (son keyup ne viendra pas). */
  releaseKeys(): void;
  /** Barre d'espace tenue (D17) : le routeur la lit au début d'un geste. */
  panHeld(): boolean;
  /** OG25 (déc. 23) : faux quand une retouche d'image (rognage, pipette) ou une orbite prend les gestes ; le routeur le
   *  lit avant de basculer en gomme automatique. */
  gesturesToTools(): boolean;
  /** OT57, OT73 : deux doigts sur un objet de la page (`tools/object-pinch.ts`). */
  readonly objectPinch: ObjectPinchSink;
  /** OT73 : outil temporaire dit par le routeur ; publié (`EngineState.acting`) après `ACTING_MS`, retiré tout de suite. */
  setActing(t: "hand" | "eraser" | null): void;
  /** Montre une page (caméra par page, D17) ; false si elle est inconnue. Les gestes en cours sont abandonnés. */
  showPage(id: string): boolean;
  /** Ajoute une page après la page montrée et la montre (D16, CL4-9) ; false si le cœur refuse. */
  addPage(after?: string): boolean;
  /** Page suivante ; sur la dernière, ajoute une page au mode du profil (décision 7) ; faux si rien n'est fait. */
  nextOrAdd(): boolean;
  /** Déplace `page` au rang `to` ; la page montrée reste montrée. */
  movePage(page: string, to: number): boolean;
  /** Duplique `page` (défaut : la page montrée) et montre la copie (H20). */
  duplicatePage(page?: string): boolean;
  /** Change la disposition de la page montrée. */
  setPageMode(mode: PageLayout): boolean;
  /** Retire la page montrée, montre la précédente (CL4-9) ; dernière page : refus du cœur dans l'état (D37). */
  removePage(): boolean;
  nextPage(): boolean;
  /** Cadre la page (décision 10) : paysage et 4:3 entiers entre les barres (ou en pleine largeur après un second appui, sauf
   *  `whole` : présentation), portrait en largeur. */
  fitPage(whole?: boolean): void;
  /** OT35 : bouton « Ajuster la page » : cadre ; un appui sur une page entière déjà cadrée la met en pleine largeur, le suivant la remontre entière. */
  toggleFit(): void;
  /** OG24 : ascenseur de la page portrait montrée ; null en paysage, en infini, ou si la page tient dans la vue. */
  pageScroll(): PageScroll | null;
  /** OG24 : fait défiler la page portrait de `dy` px d'écran (positif : vers le bas de la page), borné à la page ; faux si rien ne bouge. */
  scrollPageBy(dy: number): boolean;
  /** OG24 : place la page portrait à `at` (0 = haut, 1 = bas, borné) ; faux si rien ne bouge. */
  scrollPageTo(at: number): boolean;
  /** OG27 : le haut sous les îlots (`fitTop`) a pu changer (un îlot du haut a bougé). Vue d'une page Page encore à son
   *  ajustement : décalée du seul écart du haut (zoom gardé) ; pages quittées encore ajustées : aussi. Infini : rien.
   *  Vrai si la vue montrée a bougé. */
  topChanged(): boolean;
  /** Redessine la scène à la prochaine image (bitmap d'une image arrivé, R16). */
  redraw(): void;
  /** OS73 : l'image d'un lecteur de média a avancé ; le rendu peut ne repeindre que sa boîte. */
  redrawMedia(): void;
  /** Aperçu d'une grille non enregistrée sur la page montrée (C9 éditeur, DAE1) : rien n'est écrit ; null = aucune grille. */
  previewGrid(grid: GridView | null): void;
  /** Fin de l'aperçu : la grille du document revient ; sans aperçu, rien. Changer de page la coupe aussi (E8). */
  endGridPreview(): void;
  /** OG69 (G3) : vrai si le cœur saute un niveau de `grid` sur la page montrée, trop dense au zoom courant. */
  gridTooFine(grid: GridView | null): boolean;
  /** OG69 (G5) : bascule l'aimant de la grille de la page montrée (un `SetGrid`, une étape) ; OT37 : page sans
   *  grille : une grille cachée, au pas par défaut ; faux si le cœur refuse. */
  toggleMagnet(): boolean;
  /** C5 (DAI4) : séance de retouche de l'image `id` de la page montrée (une seule à la fois) ; null si ce n'en est pas une. */
  editImage(id: string): ImageEdit | null;
  /** C15 (X23, PC2) : séance d'orbite de l'élément `id` de la page montrée (une seule séance modale : ferme la retouche
   *  d'image et une orbite ouverte) ; null s'il n'est pas sur la page. La session vérifie que c'est un objet 3D. */
  orbitModel(id: string, opts: OrbitOptions): ModelOrbit | null;
  /** OH49 (#10, corrigé par le plan) : remplace l'élément `id` par celui que crée `add` (un ajout sur la même page), au
   *  même rang de la pile, en un lot d'une étape d'annulation ; rend l'id neuf. Null et rien d'écrit si `id` est inconnu,
   *  si `add` vise une autre page ou si le cœur refuse l'ajout. */
  replaceElement(id: string, add: Command): string | null;
  /** OH16 (S4) : traits choisis reconnus remplacés par leur forme, en une étape, chacun au rang de son trait ; sélection =
   *  les formes posées ; rend leur nombre. 0 : rien d'écrit, message `NO_SHAPE_MESSAGE` (ou `KEPT_STROKE_MESSAGE`). */
  convertToShapes(): number;
  /** OH49 (#4) : sorte de solide que pose l'outil Solides (défaut « cube ») ; une sorte inconnue est ignorée. */
  setSolidKind(k: SolidKind): void;
  solidKind(): SolidKind;
  /** OK25 (D13) : modèle de la prochaine zone quadrillée ; un id inconnu est ignoré. */
  setZoneTemplate(id: string): void;
  /** OH49 (#3) : réémet l'état sans rien changer (index des solides lu après coup : le panneau se relit). */
  refresh(): void;
  /** C5 (I24) : message dans l'état (`#etat`), sans écriture. */
  report(message: string): void;
  /** Préréglage reçu de la barre : couleur et épaisseur du style courant, fusionnées (le reste est gardé, S2.4) ; la
   *  sélection n'est pas écrite. Invalide : ignoré. */
  setPenStyle(s: StrokeStyle): void;
  /** OG11 : écrit la sélection (un SetStyle, une étape ; champs invalides ignorés) et fusionne le style courant. */
  setItemStyle(patch: Partial<ItemStyle>): void;
  itemStyle(): ItemStyle;
  /** OG11 : adopte tel quel le style courant venu de l'appareil (autre onglet) : ni sélection écrite, ni écho à `onItemStyle`. */
  adoptItemStyle(s: ItemStyle): void;
  /** Chaque changement du style courant (pour le garder sur l'appareil) ; rend le désabonnement. */
  onItemStyle(cb: (s: ItemStyle) => void): () => void;
  /** Supprime la sélection comme Suppr ; faux sans sélection. */
  deleteSelection(): boolean;
  /** OG11 (Ctrl+D) : copie de la sélection décalée de +10/+10, sélectionnée ; une étape ; faux sans sélection. */
  duplicateSelection(): boolean;
  /** OG23 (T11) : copie `ids` décalée de (dx, dy) (extrait + insertion, une étape, copies sélectionnées) ; `strip` retire
   *  `dragCopy` des copies ; faux sans copie posée. */
  duplicate(ids: readonly string[], dx: number, dy: number, strip: boolean): boolean;
  /** OG23 (T11) : pose ou retire « Glisser une copie » sur la sélection (un SetStyle, une étape), hors style courant ;
   *  faux sans sélection ou si le cœur refuse. */
  setDragCopy(on: boolean): boolean;
  /** OG73 (D23) : ouvre le mode Axe (fermé) ou le ferme (ouvert) ; faux si rien n'a changé. */
  mirrorSelection(): boolean;
  /** OH47 (#19) : montre les angles des éléments choisis qui ont des sommets, ou les masque s'ils sont tous montrés ;
   *  état de session (ni enregistré, ni annulable) ; faux si aucun élément choisi n'a de sommets. */
  toggleAngles(): boolean;
  /** OH47 (#18, #19) : angles aux sommets montrés sur la page montrée, dans l'ordre de la pile. */
  angleMarks(): readonly AngleMark[];
  /** OH47 (#22) : ouvre le mode centre (fermé) ou le ferme (ouvert) ; faux si rien n'a changé. */
  centerMode(): boolean;
  /** OH47 : « Retirer le centre » ; faux sans centre posé. */
  removeCenter(): boolean;
  /** OH47 (#27) : interrupteur « Garder la figure de départ » (état de session, éteint au départ). */
  setKeepOriginal(on: boolean): void;
  /** OG73 (D26) : « Cacher » (opacité 0) ou « Montrer » (100, champ retiré) sur la sélection, une étape ; faux sans sélection. */
  setSelectionHidden(hidden: boolean): boolean;
  /** OG23 : Aligner, Répartir, Retourner, Tourner la sélection (groupes entiers) ; vrai si le document a changé. */
  arrange(how: ArrangeHow): boolean;
  /** OG23 : déplace la sélection de (dx, dy) unités de scène ; faux sans sélection. */
  nudge(dx: number, dy: number): boolean;
  /** OG23 (T8) : arme la pipette ; le prochain toucher de la scène ne va à aucun outil, lit la couleur affichée (`#rrggbb`)
   *  et résout ; null si transparent, annulé (Échap, `cancelPick`) ou remplacé par un second appel. */
  pickColor(): Promise<string | null>;
  /** OG23 (T8) : désarme la pipette (résout null) ; sans effet si elle n'est pas armée. */
  cancelPick(): void;
  /** T18 (déc. 38) : ouvre l'éditeur de lien sur l'unique élément sélectionné (`linkEditing`) ; faux sinon. */
  editLink(): boolean;
  /** T18 : pose (un SetStyle { link }, une étape) ou retire (null) le lien de l'unique élément sélectionné, puis ferme
   *  l'éditeur ; faux sans élément unique ou si le cœur refuse (schéma hors http, https, mailto ; 2 048 caractères). */
  setLink(url: string | null): boolean;
  /** T18 : ferme l'éditeur de lien sans écrire. */
  closeLink(): void;
  /** OI68 (T7, D13) : entoure les objets choisis (hors cadres) d'un cadre libre à marge `FRAME_GAP`, un lot, cadre choisi ;
   *  null si rien à entourer ou si le cadre en chevaucherait un autre (avis dans `error`). */
  wrapInFrame(): string | null;
  /** OI68 (T7, D12) : pose les objets choisis qui sont dans un cadre à droite de ce cadre, une étape ; faux sinon. */
  unwrapFromFrame(): boolean;
  /** OI68 (T7, D7) : ouvre l'îlot du nom du cadre `id` (le cadre seul choisi par défaut) ; faux sans cadre. */
  openFrameName(id?: string): boolean;
  /** OI68 (T7) : nomme le cadre (`SetShapeLabel`, une étape) ; retours à la ligne en espaces, vide = nom automatique. */
  renameFrame(id: string, label: string): boolean;
  /** OI68 (T10, D24) : cadres de la page montrée, dans l'ordre des diapos. */
  slideFrames(): readonly SlideFrame[];
  /** OI68 (T10, D24) : ajuste la caméra pour montrer `rect` en entier, centré sous le haut libre. */
  fitBounds(rect: Bounds): void;
  /** OS76 : la vue est encore celle du dernier `fitPage` ou `fitBounds` (ni zoom ni défilement depuis). */
  viewUntouched(): boolean;
  /** OI68 (T10, D25, D36) : présentation d'un cadre : sans bord ni nom, page voilée hors de ce cadre ; `(false, null)` rend tout. */
  presentFrame(on: boolean, id: string | null): void;
  /** OI68 (T7) : ferme l'îlot du nom sans écrire. */
  closeFrameName(): void;
  /** OG12 T11 (n° 21) : « Modifier les points » sur la ligne ou flèche non coudée seule sélectionnée ; l'outil reste
   *  Sélection et la sélection est gardée. Faux sinon. */
  editLinePoints(): boolean;
  /** OG12 T11 : retire les points choisis de l'éditeur (une SetLinePoints) ; faux hors édition ou sans point choisi. */
  removeLinePoints(): boolean;
  /** OG12 T11 : sort de « Modifier les points » sans changer d'outil ni de sélection. */
  exitLineEdit(): void;
  /** OG12 T11 (n° 27, 28) : objet relié (AddLinked) depuis le rectangle ou l'ellipse seul sélectionné ; la copie devient
   *  la sélection. Faux sinon ou si le cœur refuse. */
  addLinked(dir: LinkDir): boolean;
  /** OG12 T11 (n° 29) : doigt tardif tenu pendant un geste, lu comme Maj par les outils (routeur, `RouterDeps.modifier`). */
  setTouchModifier(held: boolean): void;
  /** OG12 T11 : survol souris ou stylet sans bouton, px de la scène (surlignage de l'outil Ligne ou Flèche). */
  hover(x: number, y: number): void;
  /** Couleur du pot (C6a, D16), propre au pot : ni le stylo ni les formes ne changent ; null = « Aucune » ; une couleur
   *  invalide est ignorée. */
  setFillColor(color: string | null): void;
  /** Tolérance du pot (C6b, B10) : arrondie, bornée à 0-100 ; non finie : ignorée. */
  setFillTolerance(t: number): void;
  /** OJ85 (déc. 4) : gomme « objet entier » (vrai) ou « partie » (faux), lue au début de chaque geste de la gomme. */
  setEraserWhole(on: boolean): void;
  /** OH47 (#9) : options du Polygone ; côtés bornés de 3 à 12 (`clampSides`). */
  setPolygon(o: PolygonOpts): void;
  /** OI68 (T4, D19) : pose un cadre A4 au centre de la vue (à droite des cadres si le centre est pris), un lot
   *  d'annulation, cadre choisi ; l'identifiant, ou null (pas de gabarit, cœur qui refuse). */
  placeA4(o: A4Orientation): string | null;
  /** OH48 (#6, #11) : réglages des outils de maths, bornés par chaque sorte (`normalizeMaths`). */
  setMaths(o: MathsOpts): void;
  /** OH48 (#14) : ouvre (vrai) ou ferme toutes les cases ombrées du tableau seul choisi, une étape ; faux sans tableau choisi. */
  tableShadeAll(open: boolean): boolean;
  /** OH48 (#32) : casse la dizaine ou la centaine choisie (une étape) ; faux sinon. */
  breakBlocks(): boolean;
  /** OH48 (#32) : fait une dizaine de 10 unités ou une centaine de 10 dizaines choisies (une étape) ; faux sinon. */
  groupBlocks(): boolean;
  /** OH47 (#34) : couleur de l'élastique du Tracé ; null : Tracé ordinaire (style courant). */
  setElastic(color: string | null): void;
  /** Bouton de structure de la rangée du tableau (C10a, DAC4) : sur la cellule active de l'outil Tableau. */
  tableAction(a: TableAction): void;
  /** DS1 : réglage de la case active de l'outil Tableau (plage, sinon zone). */
  tableLook(l: CellLook): void;
  /** Pastille de remplissage (T12) : sur la cellule active ; null retire le remplissage. */
  tableFill(fill: string | null): void;
  /** Style de texte de l'outil Tableau et de la cible d'import (F21) ; l'outil Texte a `textToolStyle`. */
  textStyle(): TextStyle;
  /** Bouton de la rangée Format (C7b, DAR4) : relayé à l'outil actif (Texte ou Tableau) ; autre outil : sans effet. */
  textFormat(a: FormatAction): void;
  /** OS4 (H2) : écrit la saisie ouverte (texte, forme, case) dans le document sans la fermer ; vrai si elle n'y est pas
   *  (composition IME, texte vidé, commande refusée) : le document compte alors comme modifié. */
  checkpoint(): boolean;
  /** Chaque changement de caméra (pan, zoom, page montrée, ajustement) ; rend le désabonnement. */
  onCamera(cb: (c: Camera) => void): () => void;
  /** OH13 F1 : chaque `redraw()` (arrivée d'une tuile PDF ou d'une image) ; la loupe s'y repeint. Rend le désabonnement. */
  onRedraw(cb: () => void): () => void;
  /** OS13 (U1-5) : chaque écriture du document (annuler et rétablir compris), avant l'état publié. */
  onWrite(cb: (change: Change) => void): () => void;
  prevPage(): boolean;
  wheel(e: WheelInput): void;
  /** OH13 (T10) : la page montrée peinte dans `ctx` pour le rectangle de la scène `rect` (px CSS) à `scale` px par px CSS
   *  (grossissement compris), par le chemin vectoriel ; faux si le rendu ne le sait pas. */
  paintMagnified(ctx: CanvasRenderingContext2D, rect: Bounds, scale: number): boolean;
  resize(width: number, height: number, dpr: number): void;
  /** OG41 (DA2) : rectangles écran (px de la scène) de ce qui entoure le cadre de la sélection, cibles comprises
   *  (`overlayKeepOut` sur le calque peint) ; vide sans sélection. */
  selectionKeepOut(): readonly ScreenRect[];
  camera(): Camera;
  state(): EngineState;
  onState(cb: (s: EngineState) => void): () => void;
  /** OS11 (E3-4) : un geste d'outil est en cours (doigt, stylet ou bouton posé) ; `onContactEnd` : le dernier vient de finir. */
  inContact(): boolean;
  onContactEnd(cb: () => void): () => void;
  onLiveDrawn(cb: (now: number) => void): () => void;
  frameDurations(): number[];
  /** T9 (M1, #21) : onglet quitté : le laser et l'encre éphémère disparaissent aussitôt. */
  clearFading(): void;
  dispose(): void;
}

/** Stylo par défaut (H1-8, HL3-3). */
/** OH16 (S4) : « Convertir en forme » sans aucun trait reconnu. */
export const NO_SHAPE_MESSAGE = "Aucune forme reconnue : le trait reste un trait.";
/** OH16 (choix T3) : trait reconnu mais laissé tel quel : dans un groupe (il se couperait), logé dans une case ou porteur
 *  d'un lien (ils se perdraient). */
export const KEPT_STROKE_MESSAGE = "Trait groupé, logé dans une case ou porteur d'un lien : il reste un trait.";
/** OH16 (S4) : au-delà de ce nombre d'éléments choisis, « Convertir en forme » ne propose rien. */
export const MAX_CONVERT = 50;

export const DEFAULT_PEN_STYLE: StrokeStyle = { color: "#000000", width: 4 };
/** Couleur du pot au démarrage (D16). */
export const DEFAULT_FILL_COLOR = "#dc2626";
export const DEFAULT_FILL_TOLERANCE = 5;
/** Ctrl+molette : facteur exp(-deltaY × vitesse) (HL3-6). */
export const WHEEL_ZOOM_SPEED = 0.002;
/** Durées d'image retenues (une minute à 60 Hz) : le banc et son export en lisent au plus autant (HL3b-8). */
export const ENGINE_FRAME_HISTORY = 3600;
/** Mineur C15 (C1) : déplacement, en px d'écran, au-delà duquel un appui à côté de l'objet de l'orbite la ferme. */
export const ORBIT_MISS_SLOP_PX = 8;
/** OH49 (#6, #7) : matrice qui multiplie la boîte `b` par `k` autour de son centre, grand côté borné à
 *  [SOLID_SIDE_MIN, SOLID_SIDE_MAX] ; null si rien ne change (au bord, facteur invalide). */
function solidScaleMatrix(b: Bounds, k: number): Matrix | null {
  const side = Math.max(b.x1 - b.x0, b.y1 - b.y0);
  if (!(side > 0) || !(k > 0)) return null;
  const to = Math.min(SOLID_SIDE_MAX, Math.max(SOLID_SIDE_MIN, side * k));
  if (Math.abs(to - side) < 1e-6) return null;
  const f = to / side;
  const cx = (b.x0 + b.x1) / 2;
  const cy = (b.y0 + b.y1) / 2;
  return [f, 0, 0, f, cx * (1 - f), cy * (1 - f)];
}

/** OH49 (#5) : glisser sur un solide en attente de son orbite ; `open` rejoue ses points dans la séance ouverte. */
interface PendingTurn {
  readonly id: string;
  open(session: ModelOrbitSession): void;
}
/** OH49 (#7) : pas de rotation au clavier d'un solide, en degrés. */
export const SOLID_TURN_DEG = 15;
/** OH49 (#6, #7) : facteur de + et −, et bornes du grand côté d'un solide (unités de page). */
export const SOLID_SCALE_STEP = 1.25;
export const SOLID_SIDE_MIN = 160;
export const SOLID_SIDE_MAX = 1600;

const sameSet = (a: ReadonlySet<string>, b: ReadonlySet<string>): boolean =>
  a.size === b.size && [...a].every((x) => b.has(x));

function inertTool(): GestureTool {
  return { begin() {}, extend() {}, frame() {}, close() {}, live: () => NO_LIVE, active: () => false };
}

function inertFill(): FillTool {
  return { ...inertTool(), key: () => false };
}

function inertTrace(): TraceTool {
  return { ...inertTool(), key: () => false, drafting: () => false, removeLast: () => false, finish() {}, showCursor() {} };
}

function inertPolygon(): PolygonTool {
  return { ...inertTool(), key: () => false };
}

function inertNote(): NoteTool {
  return { ...inertTool(), key: () => false };
}

function inertFrame(): FrameTool {
  return { ...inertTool(), key: () => false };
}

function inertSolids(): SolidsTool {
  return { ...inertTool(), key: () => false };
}

function inertGridZone(): GridZoneTool {
  return { ...inertTool(), key: () => false };
}

function inertMaths(): MathsTool {
  return { ...inertTool(), key: () => false, aim() {} };
}

function inertPoint(): PointTool {
  return { ...inertTool(), key: () => false, showCursor() {} };
}

function inertSelection(): SelectionTool {
  return { ...inertTool(), selection: () => [], setSelection() {}, prune() {} };
}

function inertTable(): TableTool {
  return {
    ...inertTool(),
    cell: () => null,
    typing: () => false,
    cellState: () => null,
    act() {},
    look() {},
    fill() {},
    clearCell: () => false,
    clearRange: () => false,
    prune() {},
    navigate: () => false,
    compositionStart() {},
    compositionEnd() {},
    requestCommit() {},
    checkpoint: () => false,
    format() {},
    formatState: () => null,
    formatChanged() {},
  };
}

function inertText(): TextTool {
  return {
    ...inertTool(),
    editing: () => null,
    composing: () => false,
    compositionStart() {},
    compositionEnd() {},
    openLabel: () => false,
    requestCommit() {},
    checkpoint: () => false,
    format() {},
    formatState: () => null,
    formatChanged() {},
    edit: () => false,
  };
}

export function createEngine(deps: EngineDeps): Engine {
  const { doc, renderer } = deps;
  const first = doc.pageIds()[0];
  if (first === undefined) throw new Error("document sans page");
  let pageId: string = first;
  let lastIndex = 0;
  /** OG11 (déc. 23) : style courant, fusionné à chaque changement (jamais remplacé, S2.4). */
  let item: ItemStyle = deps.itemStyle ?? (deps.penStyle ? mergeItemStyle(DEFAULT_ITEM_STYLE, deps.penStyle) : DEFAULT_ITEM_STYLE);
  const itemListeners = new Set<(s: ItemStyle) => void>();
  let fillColor: string | null = DEFAULT_FILL_COLOR;
  let fillTolerance = DEFAULT_FILL_TOLERANCE;
  let eraserWhole = false;
  let polygon: PolygonOpts = DEFAULT_POLYGON;
  let maths: MathsOpts = deps.currency === undefined ? DEFAULT_MATHS : { ...DEFAULT_MATHS, money: { mark: currencyOf(deps.currency).start } };
  /** OH49 (#4) : sorte posée par l'outil Solides, état de séance. */
  let solidKind: SolidKind = "cube";
  /** OK25 (D15) : modèle posé par l'outil Zone quadrillée, état de séance. */
  let zoneTemplate = DEFAULT_ZONE_TEMPLATE;
  let elastic: string | null = null;
  let camera: Camera = IDENTITY;
  /** OH12 (DA-3) : traînée du laser et encre éphémère, hors du document et de l'historique ; vidé au changement de page. */
  const fading = createFadingInk();
  let wake: ReturnType<typeof setTimeout> | null = null; // T9 (I1) : réveil unique de la boucle (`armWake`)
  /** « Ajuster la page » : selon la disposition de la page montrée ; en Infini, contenu ∪ fond. */
  /** OS11 (E1-3) : dernier haut lu dans la mise en page ; null : à relire (taille de la vue changée). */
  let knownTop: number | null = null;
  const fitTop = (): number => (knownTop = deps.fitTop?.() ?? 16);
  const fit = (w: number, h: number, whole = false): Camera => {
    const view = doc.page(pageId);
    const top = fitTop();
    if (view === null) return fitFor("landscape", w, h, null, null, top);
    // décision 10 : Infini = contenu ∪ fond ; sinon largeur (OG24 : le portrait aussi, il défile).
    const layout = pageLayoutOf(view);
    return fitFor(layout, w, h, pageFrame(view), layout === "infinite" ? contentRect(view.backdrop?.rect ?? null) : null, top, deps.fitRooms?.(), wide && !whole);
  };
  const contentRect = (backdrop: Bounds | null): PageRect | null => {
    const b = frameAwareBounds(doc)(doc.elementIds(pageId)); // OI68 (D39) : un cadre a sa boîte, même seul
    const rects = [b, backdrop].filter((r): r is Bounds => r !== null);
    if (rects.length === 0) return null;
    return {
      x0: Math.min(...rects.map((r) => r.x0)),
      y0: Math.min(...rects.map((r) => r.y0)),
      x1: Math.max(...rects.map((r) => r.x1)),
      y1: Math.max(...rects.map((r) => r.y1)),
    };
  };
  const cameraListeners = new Set<(c: Camera) => void>();
  const setCamera = (c: Camera): void => {
    camera = c;
    for (const cb of [...cameraListeners]) cb(c);
  };
  /** Éléments de la dernière suppression, resélectionnés si elle est annulée aussitôt (CL5b-12). */
  let lastDeleted: string[] | null = null;
  /** Caméra de chaque page quittée (D17 : par page, dans l'interface, jamais dans le document). */
  const cameras = new Map<string, Camera>();
  let viewW = 0;
  let viewH = 0;
  /** OI68 (T10) : cadre montré par la présentation, ou null. */
  let presenting: string | null = null;
  /** OG27 : dernier ajustement de chaque page (caméra et haut sous les îlots) ; une vue qui y est encore suit le haut. */
  /** Pages déjà ajustées à la vue : l'ajustement ne se fait qu'une fois par page (HL3-6, HL3b-7). */
  const fits = new Map<string, { readonly camera: Camera; readonly top: number }>();
  let shownFit: Camera | null = null;
  /** OT35 : pages paysage et 4:3 en pleine largeur (second appui), pour la séance de l'onglet. */
  let wide = false;
  const setFit = (id: string, c: Camera): void => {
    fits.set(id, { camera: c, top: fitTop() });
  };
  /** OG27 : vue `c` de la page `id` après un changement des barres, si elle est encore à son ajustement : décalée du seul écart du
   *  haut (`top`), ou réajustée si elle est montrée entière (OT35) ; null sinon (déplacée par la main, Infini, page disparue, rien
   *  de changé). */
  const followTop = (id: string, c: Camera, top: number): Camera | null => {
    const f = fits.get(id);
    const view = doc.page(id);
    if (f === undefined || view === null || !sameCamera(c, f.camera)) return null;
    const layout = pageLayoutOf(view);
    // OH72, OT35 : une page montrée entière dépend de toutes les barres : elle est réajustée.
    const whole = isWhole(layout) && !wide;
    if (!whole && (layout === "infinite" || f.top === top)) return null;
    const next = whole ? fitFor(layout, viewW, viewH, pageFrame(view), null, top, deps.fitRooms?.()) : { ...c, ty: c.ty + top - f.top };
    fits.set(id, { camera: next, top });
    return sameCamera(next, c) ? null : next;
  };
  /** OG24 : bornes de l'ascenseur de la page montrée ; null hors portrait (OT35 : ou pleine largeur), ou si la page tient dans la vue.
   *  OG27 : le portrait est la forme affichée (cadre plus haut que large), fond PDF A4 d'une page Paysage compris. */
  const scrollState = (): { readonly bounds: ScrollBounds; readonly top: number; readonly height: number } | null => {
    const view = doc.page(pageId);
    const layout = view === null ? "infinite" : pageLayoutOf(view);
    const frame = view === null || !(layout === "portrait" || (wide && isWhole(layout))) ? null : pageFrame(view);
    if (frame === null || !(viewH > 0)) return null;
    // OS11 (E1-3) : appelé à chaque mouvement de caméra : le haut gardé, jamais une lecture de mise en page ; `topChanged` le remet à jour.
    const top = knownTop ?? fitTop();
    const bounds = scrollBounds(camera, frame, viewH, top, SCROLL_BOTTOM);
    return bounds === null ? null : { bounds, top, height: (frame.y1 - frame.y0) * camera.zoom };
  };
  /** Caméra défilée à `ty` (bornée) ; vrai si elle a bougé. */
  const scrollCamera = (next: Camera): boolean => {
    if (next.ty === camera.ty && next.tx === camera.tx) return false;
    setCamera(next);
    requestScene();
    return true;
  };
  let tool: ToolChoice = "pen";
  let spaceHeld = false;
  let shiftHeld = false;
  let altHeld = false;
  /** OG12 T11 : Ctrl ou Cmd tenu (n° 19), doigt tardif tenu (n° 29, vaut Maj), type du pointeur du dernier appui. */
  let ctrlHeld = false;
  let touchShift = false;
  let lastPointer = "mouse";
  /** OG12 T11 : séance « Modifier les points » (comme l'orbite C15 : un état du moteur, pas un outil de la barre). */
  let lineEditor: LineEditor | null = null;
  /** OG12 T11 : cible surlignée du dernier calque peint (`overlay.bind`). */
  let bindHint: string | null = null;
  let lastOverlay = overlayKey(EMPTY_OVERLAY);
  let error: string | null = null;
  /** T18 : élément dont l'éditeur de lien est ouvert ; retombe à null dès qu'il n'est plus l'unique sélection. */
  let linkEditing: string | null = null;
  /** OI68 (T7) : cadre dont le nom s'écrit. */
  let frameNaming: string | null = null;
  /** OG23 (T8) : résolveur de la pipette armée ; null sinon. */
  let pickDone: ((c: string | null) => void) | null = null;
  let sceneDirty = true;
  let lastHidden: ReadonlySet<string> = new Set<string>();
  /** Aperçu de grille posé sur le rendu (DAE1). */
  let previewing = false;
  function stopPreview(): void {
    if (!previewing) return;
    previewing = false;
    renderer.setGridPreview(null);
  }
  let imageEdit: ImageEditSession | null = null;
  let orbit: ModelOrbitSession | null = null;
  /** OH49 (#7, relecture) : vues du solide `id` demandées au clavier, la première étant celle du document à la première
   *  demande ; la session les écrit après un rendu (null : aucune rafale). */
  let solidTrail: { readonly id: string; readonly views: ModelCamera[] } | null = null;
  /** OH49 (#5) : glisser sur un solide qui attend l'ouverture de son orbite (null : aucun). */
  let pendingTurn: PendingTurn | null = null;
  /** OH49 (#5) : solide dont le glisser a été relâché avant l'ouverture de son orbite : elle ne s'ouvre pas. */
  let abandonedTurn: string | null = null;
  const stateListeners = new Set<(s: EngineState) => void>();
  const drawnListeners = new Set<(now: number) => void>();
  const owner = new Map<number, GestureTool>();

  /** Comptes de `#stage[data-table-merges|data-table-shades]` (F29), recalculés quand la version ou la page change (PC12).
   *  OE23 (Q7) : seuls les candidats `table` (kind brut) sont lus, chacun confirmé par sa vue (un mal formé est `unknown`). */
  let counted = { key: "", merges: 0, shades: 0, opens: 0 };
  const tableCounts = (): { readonly merges: number; readonly shades: number; readonly opens: number } => {
    const key = `${pageId}|${doc.version()}`;
    if (counted.key !== key) {
      let merges = 0;
      let shades = 0;
      let opens = 0;
      for (const id of doc.elementIdsOfKind(pageId, "table")) {
        const el = doc.element(id);
        if (el?.kind !== "table") continue;
        merges += el.table.merges.length;
        shades += el.table.cells.filter((c) => c.shade !== null).length;
        opens += el.table.cells.filter((c) => c.open === true && c.shade != null).length;
      }
      counted = { key, merges, shades, opens };
    }
    return counted;
  };

  /** Vues des éléments sélectionnés (C3) : unités et groupe, sans parcourir toute la page. */
  const selectedViews = (): GroupedView[] => viewsOf(doc, selectTool.selection());

  function group(): boolean {
    const sel = [...selectTool.selection()];
    if (selectionUnits(sel, selectedViews()).units < 2) return false;
    return run({ type: "Group", ids: sel }) !== null;
  }

  function ungroup(): boolean {
    const sel = [...selectTool.selection()];
    if (!selectionUnits(sel, selectedViews()).grouped) return false;
    return run({ type: "Ungroup", ids: sel }) !== null;
  }

  /** Lot 2 : `Restack` ; vrai seulement si l'ordre a changé (même ordre : aucune étape, version inchangée). */
  function restack(ids: readonly string[], to: number): boolean {
    const version = doc.version();
    const change = run({ type: "Restack", ids: [...ids], to });
    return change !== null && doc.version() !== version;
  }
  /** Sélection étendue aux groupes entiers, dans l'ordre de la pile. */
  const selectedBlock = (): string[] => wholeUnits(doc, pageId, selectTool.selection());
  /** OI68 (D8) : objets insérés sans les membres des cadres arrivés (la sélection montrée reste le cadre seul). */
  function withoutArrivedMembers(ids: readonly string[]): string[] {
    const arrived = new Set(slideFrames(doc, pageId).filter((f) => ids.includes(f.id)).map((f) => f.id));
    if (arrived.size === 0) return [...ids];
    const members = frameMembers(doc, pageId, slideFrames(doc, pageId));
    return ids.filter((id) => !arrived.has(members.get(id) ?? ""));
  }
  function reorder(dir: "up" | "down"): boolean {
    const sel = selectTool.selection();
    // OI68 (D6) : un cadre seul monte ou descend d'un cran parmi les cadres (l'ordre des diapos) ; au bout, rien.
    const lone = sel.length === 1 ? doc.element(sel[0] ?? "") : null;
    if (isFrameView(lone)) {
      const step = frameStepTo(doc.elementIds(pageId), slideFrames(doc, pageId), lone.id, dir);
      return step !== null && restack([lone.id], step);
    }
    const to = sel.length === 0 ? null : stepTarget(doc, pageId, sel, dir);
    return to !== null && restack(selectedBlock(), to);
  }
  /** OH47 (#27) : « Garder la figure de départ », état de session, éteint au départ. */
  let keepOriginal = false;
  /** OH47 (#19) : éléments aux angles montrés, état de session (ni enregistré, ni annulable) ; un élément supprimé en sort. */
  const angleIds = new Set<string>();
  /** OH47 (#19) : retire les éléments disparus (au `prune` de la sélection) : une annulation ne rend pas leurs angles. */
  const pruneAngles = (): void => {
    for (const id of [...angleIds]) if (doc.element(id) === null) angleIds.delete(id);
  };
  /** OG23 : aligne, répartit, retourne ou tourne la sélection (groupes entiers), une étape.
   *  OH47 (#26) : avec un centre posé, `rotate-cw` / `rotate-ccw` tournent autour de lui (`rotateAbout`, ±90°), pas d'`Arrange` ;
   *  bulle de l'angle après une rotation. Les autres dispositions ne changent pas. */
  function arrange(how: ArrangeHow): boolean {
    const ids = selectedBlock();
    if (ids.length === 0) return false;
    const turn = how === "rotate-cw" ? 90 : how === "rotate-ccw" ? -90 : null;
    const c = turn === null ? null : centerOf();
    const version = doc.version();
    if (turn !== null && c !== null) rotateAbout(ids, turn, c, keepOriginal);
    else run({ type: "Arrange", ids, how });
    const changed = doc.version() !== version;
    if (turn !== null && changed) selectTool.showAngle?.();
    return changed;
  }
  /** OG33 (lot 2b, choix 6) : tourne la sélection de `deg` degrés (sens horaire à l'écran) ; une `Rotate`, une étape.
   *  OH47 (#26) : avec un centre posé, autour de lui (`rotateAbout`), jamais de `Rotate` ; bulle de l'angle ensuite (#16). */
  function rotateSelection(deg: number): boolean {
    const ids = selectedBlock();
    if (ids.length === 0) return false;
    const c = centerOf();
    const version = doc.version();
    if (c !== null) rotateAbout(ids, deg, c, keepOriginal);
    else run({ type: "Rotate", ids, angle: deg });
    const changed = doc.version() !== version;
    if (changed) selectTool.showAngle?.();
    return changed;
  }
  /** OH49 (#5 à #7) : id du solide choisi seul (outil Sélection, un seul élément, `solids.of` non nul) ; null sinon. */
  function soloSolid(): string | null {
    if (tool !== "select" || deps.solids === undefined) return null;
    const sel = selectTool.selection();
    const id = sel.length === 1 ? sel[0] : undefined;
    return id !== undefined && deps.solids.of(id) !== null ? id : null;
  }
  /** OH49 (#6, #7) : taille du solide `id` × `k` autour de son centre, grand côté borné à [160, 1 600] (au bord : rien,
   *  aucune étape) ; une `Transform`, une étape. Vrai si la taille a changé. */
  function scaleSolid(id: string, k: number): boolean {
    const b = doc.bounds([id]);
    const m = b === null ? null : solidScaleMatrix(b, k);
    if (m === null) return false;
    const version = doc.version();
    run({ type: "Transform", ids: [id], matrix: m });
    return doc.version() !== version;
  }
  /** OT70 : partie visible de la page ; OT73 : en présentation, dans le cadre montré (ce qui est caché n'aligne rien). */
  const viewRect = (): Bounds => {
    const v = viewBounds(camera, viewW, viewH);
    const f = presenting === null ? undefined : slideFrames(doc, pageId).find((s) => s.id === presenting)?.rect;
    return f === undefined ? v : { x0: Math.max(v.x0, f.x0), y0: Math.max(v.y0, f.y0), x1: Math.min(v.x1, f.x1), y1: Math.min(v.y1, f.y1) };
  };
  /** OT57 : objet tenu à deux doigts ; son aperçu est peint comme le fantôme d'un glisser de la Sélection. */
  const pinch = createObjectPinch({
    doc: () => (tool === "select" ? selectCtx.doc : doc),
    selection: () => (tool === "select" && selectTool.mirroring?.() !== true ? selectTool.selection() : null),
    turned: (members, plan) => planCommands(doc, members, plan, new Set(plan.map(([id]) => id)), (id) => id),
    notice: (m) => ctx.notice?.(m),
    page: () => pageId,
    camera: () => camera,
    viewRect,
    alt: () => altHeld,
    isSolid: (id) => deps.solids?.of(id) != null,
    run: (cmds) => void runAll(cmds),
    changed: () => requestScene(),
  });
  /** OT73 : objet que le doigt de la Sélection tenait quand le second s'est posé, et cadre de sélection commencé (la page
   *  prend alors le geste) ; lus par le `begin` qui suit. */
  let grabbed: Grabbed | null = null;
  let banded = false;
  let acting: "hand" | "eraser" | null = null;
  let actingTimer: ReturnType<typeof setTimeout> | null = null;
  const pinchPreview: GestureTool = { begin() {}, extend() {}, frame() {}, close() {}, live: () => pinch.live(), active: () => pinch.active() };
  /** OH49 (#7) : touches du solide choisi seul, avant les flèches de déplacement et les lettres d'outil : ← → `yaw` ∓ 15°,
   *  ↑ ↓ `pitch` ∓ 15° (borné), + − taille, 0 de face ; Maj+flèches passent au déplacement. Une étape par appui. */
  function solidKey(e: KeyLike): boolean {
    const id = soloSolid();
    if (id === null || e.isComposing || e.ctrlKey || e.metaKey || e.altKey || e.defaultPrevented === true || inEditable(e.target)) return false;
    const el = doc.element(id);
    if (el === null || el.kind !== "model3d") return false;
    const d = polygonSidesKey(e);
    if (d !== null) {
      scaleSolid(id, d > 0 ? SOLID_SCALE_STEP : 1 / SOLID_SCALE_STEP);
      return true;
    }
    // OH49 (relecture) : 0 d'un clavier AZERTY (Maj+à), du pavé numérique ou la touche de 0 sans Maj (« à »).
    const zero = e.key === "0" || e.code === "Digit0" || e.code === "Numpad0";
    if (e.shiftKey && !zero) return false;
    const written: ModelCamera = { yaw: el.model3d.yaw, pitch: el.model3d.pitch };
    const same = (a: ModelCamera, b: ModelCamera): boolean => a.yaw === b.yaw && a.pitch === b.pitch;
    // La session écrit la vue après un rendu : tant que le document est à une vue de la rafale, on part de la dernière
    // demandée ; sinon (annulation, autre écriture) du document.
    const trail = solidTrail !== null && solidTrail.id === id && solidTrail.views.some((v) => same(v, written)) ? solidTrail : null;
    const now = trail?.views.at(-1) ?? written;
    if (!e.shiftKey && (e.key.startsWith("Arrow") || e.key === "Escape") && deps.solids?.pieceKey?.(id, e.key) === true) return true;
    const turn = SOLID_TURN_DEG * (Math.PI / 180);
    let next: ModelCamera | null = null;
    if (e.key === "ArrowRight") next = clampCamera({ yaw: now.yaw + turn, pitch: now.pitch });
    else if (e.key === "ArrowLeft") next = clampCamera({ yaw: now.yaw - turn, pitch: now.pitch });
    else if (e.key === "ArrowUp") next = { yaw: now.yaw, pitch: Math.max(-PITCH_LIMIT, now.pitch - turn) };
    else if (e.key === "ArrowDown") next = { yaw: now.yaw, pitch: Math.min(PITCH_LIMIT, now.pitch + turn) };
    else if (zero) next = { yaw: 0, pitch: 0 };
    if (next === null) return false;
    if (!same(next, now)) {
      solidTrail = trail !== null && !same(written, now) ? trail : { id, views: [written] };
      solidTrail.views.push(next);
      deps.solids?.view(id, next);
    }
    return true;
  }
  /** OG23 : déplace la sélection de (dx, dy) unités de scène, quel que soit le zoom ; une `Transform`, une étape. */
  function nudge(dx: number, dy: number): boolean {
    if (selectTool.selection().length === 0) return false;
    const version = doc.version();
    run({ type: "Transform", ids: selectedBlock(), matrix: [1, 0, 0, 1, dx, dy] });
    return doc.version() !== version;
  }
  /** OG73 (D20) : rangée du zigzag isométrique, gardée tant que la sélection ne change pas et que l'ancre reste dans la
   *  bande `row`, `row + s/2` du zigzag (hors bande, après un glissé ou l'annulation d'un ↓, elle repart de l'ancre : une
   *  rangée périmée viserait un point hors du réseau, que `snapDelta` arrondirait au hasard). */
  let nudgeRow: { readonly key: string; row: number } | null = null;
  const inRowBand = (y: number, row: number, l: Lattice): boolean => l.kind !== "nodes-iso" || near(y, row) || near(y, row + l.s / 2);
  const magnetCtx = { doc, page: () => pageId, alt: () => altHeld };
  /** OG73 (D19, D20) : réseau aimanté et ancre (coin haut gauche de la boîte d'accroche, posé par `magnetPoint`) ; null
   *  aimant coupé, sans sélection ou sans réseau. */
  function magnetAnchor(ids: readonly string[]): { readonly l: Lattice; readonly anchor: Pt } | null {
    if (ids.length === 0 || !magnetOn(magnetCtx)) return null;
    const l = latticeOf(doc.page(pageId)?.grid);
    const box = doc.snapBox(ids);
    if (l === null || box === null) return null;
    return { l, anchor: magnetPoint(magnetCtx, pageId, box.x0, box.y0) };
  }
  /** OG73 (D20) : `n` cases de `p` vers `dir` : `step` de `grid-walk` (zigzag isométrique avec `row`) ; rangées (lignes,
   *  portée) : 1 px en x, et non l'interligne de `step`, la ligne voisine en y. */
  function cellStep(p: Pt, dir: Dir, l: Lattice, n: number, row: number): Pt {
    if (l.kind === "rows" && (dir === "left" || dir === "right")) return [p[0] + (dir === "left" ? -n : n), p[1]];
    return gridStep(p, dir, l, n, row);
  }
  /** OG73 (D20) : pas brut d'une flèche aimantée, `cellStep(ancre) − ancre`, jamais un pas fixe arrondi par le cœur. */
  function cellDelta(ids: readonly string[], dir: Dir, n: number): readonly [number, number] | null {
    const m = magnetAnchor(ids);
    if (m === null) return null;
    const { l, anchor } = m;
    const key = ids.join(",");
    if (nudgeRow === null || nudgeRow.key !== key || !inRowBand(anchor[1], nudgeRow.row, l)) nudgeRow = { key, row: anchor[1] };
    const to = cellStep(anchor, dir, l, n, nudgeRow.row);
    if (dir === "up" || dir === "down" || l.kind !== "nodes-iso") nudgeRow.row = to[1];
    return [to[0] - anchor[0], to[1] - anchor[1]];
  }
  /** OG73 (D20) : flèche du clavier ; aimant allumé : une case (Maj : 5) aimantée par `snapDelta` ; sinon 1 px / 5 px. */
  function nudgeKeyStep(k: { dx: number; dy: number }): boolean {
    const ids = selectedBlock();
    const dir: Dir = k.dx < 0 ? "left" : k.dx > 0 ? "right" : k.dy < 0 ? "up" : "down";
    const raw = cellDelta(ids, dir, Math.abs(k.dx) + Math.abs(k.dy));
    if (raw === null) return nudge(k.dx, k.dy);
    const [dx, dy] = doc.snapDelta(pageId, ids, raw[0], raw[1]);
    return nudge(dx, dy);
  }
  /** OG73 (D19) : décalage de `Ctrl+D` ; aimant allumé : une case à droite puis une en bas, aimantée par `snapDelta`, sans
   *  toucher la rangée des flèches ; sinon (10, 10). */
  function duplicateDelta(ids: readonly string[]): readonly [number, number] {
    const m = magnetAnchor(ids);
    if (m === null) return [10, 10];
    const { l, anchor } = m;
    const to = cellStep(cellStep(anchor, "right", l, 1, anchor[1]), "down", l, 1, anchor[1]);
    return doc.snapDelta(pageId, ids, to[0] - anchor[0], to[1] - anchor[1]);
  }
  /** OI68 (T7, D6) : cadres seuls choisis : « premier plan » et « arrière-plan » ne changent que l'ordre des diapos, jamais
   *  au-dessus du contenu. null : la sélection n'est pas faite que de cadres. */
  function frameEnd(dir: "front" | "back"): boolean | null {
    const sel = selectTool.selection();
    const frames = slideFrames(doc, pageId);
    const chosen = new Set(frames.filter((f) => sel.includes(f.id)).map((f) => f.id));
    if (chosen.size === 0 || chosen.size !== sel.length) return null;
    const stack = doc.elementIds(pageId);
    const to = dir === "back" ? 0 : rankAfterFrames(stack.filter((id) => !chosen.has(id)), "", frames.filter((f) => !chosen.has(f.id)));
    return restack(stack.filter((id) => chosen.has(id)), to);
  }
  function bringToFront(): boolean {
    const framed = frameEnd("front");
    if (framed !== null) return framed;
    const ids = selectedBlock();
    return ids.length > 0 && restack(ids, doc.elementIds(pageId).length - ids.length);
  }
  function sendToBack(): boolean {
    const framed = frameEnd("back");
    if (framed !== null) return framed;
    const ids = selectedBlock();
    return ids.length > 0 && restack(ids, 0);
  }

  /** OI69 : image seule choisie qui est un élément web ; octets pas encore lus : lecture lancée, état renvoyé à son arrivée. */
  function selectionWebOf(sel: readonly string[]): SelectionWeb | null {
    const index = deps.web;
    const id = sel.length === 1 ? (sel[0] ?? "") : "";
    const el = index === undefined || id === "" ? null : doc.element(id);
    if (index === undefined || el === null || el.kind !== "image") return null;
    const asset = el.image.asset;
    const entry = index.peek(asset);
    if (entry === undefined) void index.load(asset, doc.asset(asset)?.name ?? "");
    if (entry === undefined || entry === null) return null;
    if (entry.activity !== undefined) return { id, type: "activite", trusted: entry.activity.etat === "connue", modele: entry.activity.modele };
    return { id, type: entry.content.type, trusted: entry.trusted };
  }

  /** OK16 : image dont l'asset s'appelle `diagramme.png` (lu ou pas encore) : jamais « Image » ni pixels remplis. */
  const isChartAsset = (asset: string): boolean => doc.asset(asset)?.name === CHART_ASSET_NAME;
  function chartImage(id: string): boolean {
    const el = doc.element(id);
    return el?.kind === "image" && isChartAsset(el.image.asset);
  }

  /** OK16 : image seule choisie qui est un diagramme ; octets pas encore lus : lecture lancée, état renvoyé à son arrivée. */
  function selectionChartOf(sel: readonly string[]): { id: string; type: ChartType } | null {
    const el = sel.length === 1 ? doc.element(sel[0]!) : null;
    const spec = el?.kind === "image" ? deps.charts?.peek(el.image.asset) : null;
    return spec ? { id: sel[0]!, type: spec.type } : null;
  }

  /** OK16 : lot de commandes du diagramme, puis l'image posée devient la sélection. */
  function runChart(cmds: readonly Command[]): boolean {
    const change = runAll(cmds);
    const made = change?.ids.filter((id) => !change.removed.includes(id) && doc.element(id)?.kind === "image") ?? [];
    if (made.length === 0) return false;
    engine.select(made);
    return true;
  }

  function state(): EngineState {
    const ids = doc.pageIds();
    const sel = selectTool.selection();
    const pageView = doc.page(pageId);
    const units = sel.length === 0 ? { units: 0, grouped: false } : selectionUnits(sel, selectedViews());
    const web = selectionWebOf(sel);
    const chart = selectionChartOf(sel);
    const one = sel.length === 1 ? doc.element(sel[0]!) : null;
    return {
      tool,
      acting,
      // OG71 (D17) : tracé ouvert, le bouton Annuler retire le dernier point : il reste actif sur un document vide.
      // OH45 (DA-2) : une étape d'instrument au sommet compte ; Rétablir du cœur masqué ne compte pas.
      canUndo: doc.canUndo() || sideOnTop("undo") !== null || (tool === "trace" && traceTool.drafting()),
      canRedo: sideOnTop("redo") !== null || (redoLots.length > 0 || !coreRedoMasked ? doc.canRedo() : false),
      page: pageId,
      pageIndex: ids.indexOf(pageId),
      pageCount: ids.length,
      pageMode: pageView?.mode ?? "page",
      pageLayout: pageView === null ? "landscape" : pageLayoutOf(pageView),
      selection: [...selectTool.selection()],
      // D39 : bornes vues par la sélection (`selectCtx.doc`) ; le cœur seul n'en donne aucune à un cadre, la barre se cachait.
      selectionBounds: selectTool.selection().length > 0 ? frameAwareBounds(doc)(selectTool.selection()) : null,
      selectionUnits: units.units,
      selectionGrouped: units.grouped,
      // OK25 (D12) : une zone quadrillée n'est pas une image à retoucher (ni « Image », ni « Reconnaître le texte »).
      selectionImage: one?.kind === "image" && web === null && !chartImage(sel[0]!) && !isZone(one) ? (sel[0] ?? null) : null,
      selectionWeb: web,
      selectionTable: one?.kind === "table" ? (sel[0] ?? null) : null,
      selectionChart: chart,
      tableCell: tableTool.cellState(),
      tableMerges: tableCounts().merges,
      tableShades: tableCounts().shades,
      tableOpens: tableCounts().opens,
      textFormat: tool === "text" ? textTool.formatState() : tool === "table" ? tableTool.formatState() : null,
      fillColor,
      fillTolerance,
      eraserWhole,
      polygon,
      frames: slideFrames(doc, pageId),
      ...frameFlags(sel),
      frameNaming: frameNameState(),
      maths,
      solidKind,
      zoneTemplate,
      elastic,
      itemStyle: item,
      linkEditing: linkTarget(),
      picking: pickDone !== null,
      lineEditing: lineEditor?.id ?? null,
      linePointsSelected: lineEditor?.selectedPoints().length ?? 0,
      bindHint,
      elementCount: doc.elementIds(pageId).length,
      version: doc.version(),
      error,
      ...(pageView?.grid ? { magnet: pageView.grid.snap } : {}),
      mirrorable: sel.length > 0 && hasAxisLines(pageView?.grid ?? null),
      hideable: sel.length > 0 && sel.every((id) => !UNHIDEABLE.has(doc.element(id)?.kind ?? "")),
      selectionHidden: sel.length > 0 && sel.every((id) => opacityOf((doc.element(id) as { look?: Parameters<typeof opacityOf>[0] } | null)?.look) === 0),
      mirroring: selectTool.mirroring?.() === true,
      ...angleState(sel),
      ...centerState(),
      ...cellsState(sel),
      ...blocksState(sel),
      keepOriginal,
      toShape: conversionsOf(sel).list.length > 0,
    };
  }
  /** OI68 (T7) : boutons « Renommer », « Mettre dans un cadre », « Retirer du cadre » (D12, D13). */
  function frameFlags(sel: readonly string[]): { frameSelected: boolean; canWrap: boolean; inFrame: boolean } {
    if (sel.length === 0) return { frameSelected: false, canWrap: false, inFrame: false };
    const frames = slideFrames(doc, pageId);
    const ids = new Set(frames.map((f) => f.id));
    const rest = sel.filter((id) => !ids.has(id));
    const inside = (id: string): boolean => {
      const b = frames.length === 0 ? null : doc.bounds([id]);
      return b !== null && frameAt(frames, (b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2) !== null;
    };
    return { frameSelected: sel.length === 1 && ids.has(sel[0] ?? ""), canWrap: rest.length > 0, inFrame: rest.some(inside) };
  }
  /** OI68 (T7) : îlot du nom, tant que le cadre existe ; point d'écran de son coin haut gauche. */
  function frameNameState(): EngineState["frameNaming"] {
    if (frameNaming === null) return null;
    const f = slideFrames(doc, pageId).find((x) => x.id === frameNaming);
    if (f === undefined) return null;
    const [x, y] = worldToScreen(camera, f.rect.x0, f.rect.y0);
    return { id: f.id, label: f.label, at: { x, y } };
  }
  /** OI68 (T7, D13) : cadre libre autour des objets choisis hors cadres. */
  function wrapInFrame(): string | null {
    const template = deps.frameTemplate?.();
    if (template === undefined) return null;
    const frames = slideFrames(doc, pageId);
    const isFrame = new Set(frames.map((f) => f.id));
    const rest = selectTool.selection().filter((id) => !isFrame.has(id));
    if (rest.length === 0) return null;
    const box = doc.bounds(wholeUnits(doc, pageId, rest));
    if (box === null) return null;
    const rect = wrapRect(box);
    if (overlaps(frames, rect)) {
      error = FRAME_OVERLAP_MESSAGE;
      emit();
      return null;
    }
    const made = writeLot((t) => addFrame(doc, template, pageId, "free", rect, t));
    if (made === null) return null;
    selectTool.setSelection([made.id]);
    requestScene();
    emit();
    return made.id;
  }
  /** OI68 (T7, D12) : les objets choisis qui sont dans un cadre passent à droite de ce cadre ; une `Transform` par cadre. */
  function unwrapFromFrame(): boolean {
    const frames = slideFrames(doc, pageId);
    if (frames.length === 0) return false;
    const ids = wholeUnits(doc, pageId, selectTool.selection()).filter((id) => !frames.some((f) => f.id === id));
    const byFrame = new Map<string, string[]>();
    for (const id of ids) {
      const b = doc.bounds([id]);
      const f = b === null ? null : frameAt(frames, (b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2);
      if (f !== null) byFrame.set(f.id, [...(byFrame.get(f.id) ?? []), id]);
    }
    const cmds: Command[] = [];
    for (const [fid, members] of byFrame) {
      const frame = frames.find((f) => f.id === fid);
      const box = doc.bounds(members);
      if (frame === undefined || box === null) continue;
      const [dx, dy] = unwrapDelta(box, frame.rect, frames);
      cmds.push({ type: "Transform", ids: members, matrix: [1, 0, 0, 1, dx, dy] });
    }
    return runAll(cmds) !== null;
  }
  /** OI68 (T7, D7) : ouvre l'îlot du nom. */
  function openFrameName(id?: string): boolean {
    const sel = selectTool.selection();
    const target = id ?? (sel.length === 1 ? sel[0] : undefined);
    if (target === undefined || !slideFrames(doc, pageId).some((f) => f.id === target)) return false;
    if (sel.length !== 1 || sel[0] !== target) selectTool.setSelection([target]);
    frameNaming = target;
    requestScene();
    emit();
    return true;
  }
  /** OH47 (#19) : bouton « Angles » permis et pressé. */
  function angleState(sel: readonly string[]): { angleable: boolean; anglesShown: boolean } {
    const ids = cornered(sel);
    return { angleable: ids.length > 0, anglesShown: ids.length > 0 && ids.every((id) => angleIds.has(id)) };
  }
  /** OH47 (#19) : éléments de `ids` qui ont des sommets (`cornersOf`). */
  function cornered(ids: readonly string[]): string[] {
    return ids.filter((id) => {
      const v = doc.element(id);
      return v !== null && cornersOf(v) !== null;
    });
  }
  /** OH47 (#20, #22) : centre posé sur la page montrée et mode centre. */
  function centerState(): { centerPosed: boolean; center: { x: number; y: number } | null; centering: boolean } {
    const c = centerOf();
    return { centerPosed: c !== null, center: c === null ? null : { x: c[0], y: c[1] }, centering: selectTool.centering?.() === true };
  }

  /** OH48 (#32) : boutons des blocs ; au-delà d'une centaine choisie, rien n'est lu. */
  function blocksState(sel: readonly string[]): { blocksBreak: boolean; blocksGroup: "ten" | "hundred" | null } {
    if (sel.length === 0 || sel.length > 100) return { blocksBreak: false, blocksGroup: null };
    const v = blocksView(doc, sel);
    return { blocksBreak: v.breakable, blocksGroup: v.make };
  }

  /** OH48 (#14) : « Tout cacher » et « Tout montrer » d'un tableau seul choisi. */
  function cellsState(sel: readonly string[]): { cellsToHide: boolean; cellsToShow: boolean } {
    const e = sel.length === 1 ? doc.element(sel[0]!) : null;
    if (e?.kind !== "table") return { cellsToHide: false, cellsToShow: false };
    const c = shadeCounts(e.table);
    return { cellsToHide: c.open > 0, cellsToShow: c.closed > 0 };
  }

  /** T18 : élément de l'éditeur de lien, s'il est encore l'unique sélection. */
  function linkTarget(): string | null {
    const sel = selectTool.selection();
    return linkEditing !== null && sel.length === 1 && sel[0] === linkEditing ? linkEditing : null;
  }

  /** OG23 (T8) : résout la pipette armée (couleur lue ou null) et publie l'état. */
  function settlePick(c: string | null): void {
    const done = pickDone;
    if (done === null) return;
    pickDone = null;
    done(c);
    emit();
  }

  /** OG12 T11 : l'éditeur de points tombe dès que sa ligne n'est plus l'unique sélection (supprimée, annulée, page
   *  changée, autre sélection) ; vrai s'il est tombé. Sans émission (appelé par `emit`). */
  function dropLineEditor(): boolean {
    if (lineEditor === null) return false;
    const sel = selectTool.selection();
    if (sel.length === 1 && sel[0] === lineEditor.id && doc.element(lineEditor.id) !== null) return false;
    lineEditor.leave?.("tool");
    lineEditor = null;
    requestScene();
    return true;
  }

  /** OG90 : sélection d'avant la saisie ouverte depuis l'outil Sélection (double-clic, Entrée), rendue à la validation
   *  (un texte groupé rend son groupe) ; null : aucune saisie ouverte ainsi. */
  let textFromSelect: readonly string[] | null = null;

  /** OG90 : ouvre l'édition du texte `id` par l'outil Texte, comme un clic de cet outil ; false : pas un texte de la page. */
  function enterTextEdit(id: string): boolean {
    const v = doc.element(id);
    if (v?.kind !== "text" || !doc.elementIds(pageId).includes(id) || textTool.editing() !== null) return false;
    const before = selectTool.selection();
    engine.setTool("text");
    if (!textTool.edit(id)) return false;
    textFromSelect = before.includes(id) ? [...before] : [id];
    return true;
  }

  /** OG90 : la saisie ouverte par `enterTextEdit` est validée : outil Sélection, la sélection d'avant (ce qui en reste). */
  function backFromText(): void {
    const ids = textFromSelect;
    if (ids === null || tool !== "text" || textTool.editing() !== null) return;
    textFromSelect = null;
    engine.setTool("select");
    const present = new Set(doc.elementIds(pageId));
    selectTool.setSelection(ids.filter((x) => present.has(x)));
    requestScene();
  }

  /** OG12 (n° 21) : entre dans « Modifier les points » pour `id` (ligne ou flèche non coudée), sélection = `id`. */
  function enterLineEdit(id: string): boolean {
    let v = doc.element(id);
    if (!doc.elementIds(pageId).includes(id)) return false;
    if (v?.kind === "shape" && isBoxShape(v.shape.shape)) {
      if (run({ type: "ShapeToPolygon", id }) === null) return false;
      v = doc.element(id);
    }
    if (v?.kind !== "shape" || !isSegment(v.shape.shape) || elbowedOf(v.look)) return false;
    if (tool !== "select") engine.setTool("select");
    lineEditor?.leave?.("tool");
    lineEditor = createLineEditor(ctx, id, exitLineEdit);
    selectTool.setSelection([id]);
    requestScene();
    emit();
    return true;
  }

  function exitLineEdit(): void {
    if (lineEditor === null) return;
    lineEditor.leave?.("tool");
    lineEditor = null;
    requestScene();
    emit();
  }

  function emit(): void {
    linkEditing = linkTarget();
    if (frameNaming !== null && frameNameState() === null) frameNaming = null;
    dropLineEditor();
    const s = state();
    emitted = { s, selection: selectTool.selection(), camera };
    try {
      for (const cb of stateListeners) cb(s);
    } finally {
      emitted = null;
    }
  }
  /** OS11 (E1-4) : état en cours d'émission, rendu tel quel aux abonnés qui le redemandent (sept à neuf fois par émission) tant
   *  que rien n'a bougé ; une émission imbriquée le retire. */
  let emitted: { readonly s: EngineState; readonly selection: readonly string[]; readonly camera: Camera } | null = null;
  function currentState(): EngineState {
    const e = emitted;
    const same = e !== null && e.s.version === doc.version() && e.s.page === pageId && e.s.tool === tool && e.selection === selectTool.selection() && e.camera === camera;
    return same ? e.s : state();
  }

  const unsubscribe = [deps.web?.onChange(() => emit()), deps.charts?.onChange(() => emit())];
  const redrawListeners = new Set<() => void>();
  const writeListeners = new Set<(change: Change) => void>();
  function wrote(change: Change): void {
    renderer.invalidate(change);
    for (const cb of writeListeners) cb(change);
  }
  function requestScene(): void {
    sceneDirty = true;
    loop.start();
  }

  function closeAll(how: CloseReason): void {
    const held = owner.size > 0;
    for (const [id, g] of owner) g.close(id, how);
    owner.clear();
    if (held) contactEnded();
  }
  /** OS11 (E3-4) : plus aucun doigt, stylet ou bouton dans un geste d'outil. */
  const contactEnds = new Set<() => void>();
  function contactEnded(): void {
    if (owner.size === 0) for (const cb of contactEnds) cb();
  }

  /** Montre une page : gestes abandonnés, caméra de la page quittée gardée (D17, HL3b-7), ajustée si jamais vue. */
  function switchTo(id: string): void {
    closeAll("abort");
    pinch.end(false);
    // OG90 : page quittée pendant une saisie ouverte depuis Sélection : retour à Sélection, rien de l'ancienne page sélectionné.
    if (textFromSelect !== null) textFromSelect = [];
    leaveAll("page");
    clearFading(); // OH12 (#21) : rien de ce qui s'efface ne suit sur l'autre page
    lineEditor?.leave?.("page");
    lineEditor = null;
    stopPreview();
    imageEdit?.close();
    orbit?.close();
    cameras.set(pageId, camera);
    pageId = id;
    lastIndex = doc.pageIds().indexOf(id);
    const saved = cameras.get(id);
    if (saved) {
      setCamera(saved);
    } else if (viewW > 0 && viewH > 0) {
      setCamera(fit(viewW, viewH));
      setFit(id, camera);
    } else {
      setCamera(IDENTITY);
    }
    requestScene();
  }

  /**
   * Après une écriture ou annuler / rétablir (CL4-9) : une page apparue est montrée si `showAppeared` ; la page montrée
   * disparue laisse la précédente (la première si c'était la première).
   */
  function followPages(before: readonly string[], showAppeared: boolean): void {
    const after = doc.pageIds();
    if (showAppeared) {
      const appeared = after.find((id) => !before.includes(id));
      if (appeared !== undefined) {
        switchTo(appeared);
        return;
      }
    }
    if (!after.includes(pageId)) {
      const next = after[Math.min(Math.max(0, lastIndex - 1), after.length - 1)];
      if (next !== undefined) switchTo(next);
      return;
    }
    lastIndex = after.indexOf(pageId);
  }

  /** Écriture commune (commande ou insertion, C3) : refus dans l'état ; pages suivies ; outils élagués ; une émission. */
  function commit(write: () => Change, showAppeared: boolean): Change | null {
    lastDeleted = null;
    const before = doc.pageIds();
    const v0 = doc.version();
    let change: Change;
    try {
      change = follow(write());
    } catch (e) {
      // Panique du cœur : le filet de la page (`crash-notice.ts`) prévient. OS8 : document rouvert, son historique est vide et la
      // dernière écriture finie peut manquer à l'écran : scène et boutons suivent d'abord. Perdu, le relire lèverait encore.
      if (e instanceof CoreLostError) throw e;
      trackSteps(v0);
      // Un lot refusé au milieu garde ses écritures déjà faites : la scène est rafraîchie comme après une écriture réussie.
      if (doc.version() !== v0) {
        wrote({ ...NO_CHANGE, pages: doc.pageIds(), full: true, version: doc.version() });
        imageEdit?.changed(doc.version());
        followPages(before, showAppeared);
        selectTool.prune();
        tableTool.prune();
        pruneAngles();
        requestScene();
      }
      const panic = isCorePanic(e);
      if (!panic) error = e instanceof Error ? e.message : String(e);
      emit();
      if (panic) throw e;
      return null;
    }
    trackSteps(v0);
    wrote(change);
    imageEdit?.changed(doc.version());
    error = null;
    followPages(before, showAppeared);
    selectTool.prune();
    tableTool.prune();
    pruneAngles();
    requestScene();
    emit();
    return change;
  }

  function run(cmd: Command): Change | null {
    return commit(() => doc.apply(cmd), false);
  }

  /** Lots d'étapes (T37) : le cœur compte une étape par commande ; un lot en compte `width` et s'annule d'un geste.
   *  Pile des écritures passées par `commit` : `end` = version du document qu'elles laissent (tout état a sa version,
   *  annuler et rétablir en changent aussi). Une écriture hors `commit` rompt la correspondance : les piles sont jetées
   *  et l'annulation retombe sur une étape simple. */
  interface Lot { at: number; width: number; side?: SideStep }
  const undoLots: Lot[] = [];
  const redoLots: Lot[] = [];
  let lotWidth = 1;
  /** OH45 (DA-2) : une étape d'instrument a été empilée depuis la dernière écriture du cœur ; le cœur garde alors une
   *  pile de rétablir que le moteur ne doit plus rejouer (history.rs n'a que `clear()`). */
  let coreRedoMasked = false;

  function trackSteps(v0: number): void {
    const width = lotWidth;
    lotWidth = 1;
    const v = doc.version();
    if (v === v0) return;
    coreRedoMasked = false;
    // Continuité : le sommet doit finir à `v0`, sinon une écriture hors `commit` s'est glissée entre les deux.
    const top = undoLots[undoLots.length - 1];
    if (top !== undefined && top.at !== v0) undoLots.length = 0;
    undoLots.push({ at: v, width });
    redoLots.length = 0;
  }

  /** OH45 (DA-2) : l'étape hors document est un lot de largeur 0 laissé à la version courante (même continuité que
   *  `trackSteps`) ; elle jette les lots à refaire et masque Rétablir du cœur. */
  function pushSideStep(step: SideStep): void {
    const v = doc.version();
    const top = undoLots[undoLots.length - 1];
    if (top !== undefined && top.at !== v) undoLots.length = 0;
    undoLots.push({ at: v, width: 0, side: step });
    redoLots.length = 0;
    coreRedoMasked = true;
    emit();
  }

  /** OH13 (#17) : garde d'écriture posée par la couche des caches ; null : aucune. */
  let coverGuard: ((x: number, y: number) => boolean) | null = null;

  /** OH13 (DA-2) : écriture hors annulation, jamais par `run` (`trackSteps` pousserait un lot pour une étape que le cœur
   *  n'a pas : Ctrl+Z défairait une étape de trop). Le cœur ne fait aucune étape mais la version monte : les lots du
   *  sommet des deux piles, laissés à la version d'avant, passent à la nouvelle (ré-ancrage, comme `moveLot`), sinon
   *  `lotWidthFor` jetterait les piles et `sideOnTop` perdrait l'étape d'instrument du sommet. */
  function writeCover(cmd: CoverCommand): boolean {
    const v0 = doc.version();
    try {
      doc.apply(cmd);
    } catch (e) {
      error = e instanceof Error ? e.message : String(e);
      emit();
      return false;
    }
    const v = doc.version();
    if (v !== v0) {
      for (const lots of [undoLots, redoLots]) {
        for (let k = lots.length - 1; k >= 0 && lots[k]!.at === v0; k--) lots[k]!.at = v;
      }
    }
    error = null;
    emit();
    return true;
  }

  /** OH45 : étape hors document au sommet de la pile `which`, encore en continuité avec le document. */
  function sideOnTop(which: "undo" | "redo"): Lot | null {
    const mine = which === "undo" ? undoLots : redoLots;
    const top = mine[mine.length - 1];
    return top?.side !== undefined && top.at === doc.version() ? top : null;
  }

  function mergeChange(a: Change, b: Change): Change {
    return {
      pages: [...new Set([...a.pages, ...b.pages])],
      ids: [...new Set([...a.ids, ...b.ids])],
      removed: [...new Set([...a.removed, ...b.removed])],
      full: a.full || b.full,
      version: b.version,
    };
  }

  /** OI68 (T4) : un lot d'écritures (`write` compte ses étapes dans `Tally`), une étape d'annulation ; null si refusé. */
  function writeLot<T extends { readonly change: Change }>(write: (t: Tally) => T): T | null {
    const t: Tally = { steps: 0 };
    let out: T | null = null;
    const change = commit(() => {
      try {
        out = write(t);
        return out.change;
      } finally {
        lotWidth = Math.max(1, t.steps);
      }
    }, false);
    return change === null ? null : out;
  }

  /** OH49 (#10, corrigé par le plan) : `runAll([Delete, AddModel3d, Restack])` ne convient pas, l'id que vise `Restack`
   *  n'existe qu'après l'ajout. Lot écrit ici (même largeur que `runAll`) : rang lu avant, ajout d'abord (un refus du
   *  cœur n'écrit alors rien), `Delete` de l'ancien, `Restack` de l'id neuf (lu dans `Change.ids`) au rang lu. */
  function replaceElement(id: string, add: Command): string | null {
    const page = doc.pageIds().find((p) => doc.elementIds(p).includes(id));
    if (page === undefined) return null;
    if ("page" in add && add.page !== page) return null;
    const before = doc.elementIds(page);
    const rank = before.indexOf(id);
    let fresh: string | null = null;
    const change = commit(() => {
      let total: Change | null = null;
      let width = 0;
      const step = (cmd: Command): Change => {
        const v = doc.version();
        const c = doc.apply(cmd);
        if (doc.version() !== v) width++;
        total = total === null ? c : mergeChange(total, c);
        return c;
      };
      try {
        const known = new Set(before);
        const old = doc.element(id);
        const added = step(add);
        fresh = added.ids.find((x) => !known.has(x)) ?? null;
        if (fresh === null) throw new Error(`aucun élément neuf à la place de ${id}`);
        const to = fresh;
        // OH49 (relecture) : la case du tableau et les bouts des lignes attachés passent au nouvel id, avant la
        // suppression de l'ancien (qui les détacherait), par les commandes existantes.
        if (old?.cell !== undefined) step({ type: "PlaceInCell", ids: [to], matrix: old.transform, cell: old.cell, sizes: [] });
        const moved = (b: LineBinding | undefined): LineBinding | null => (b === undefined ? null : { id: b.id === id ? to : b.id, fx: b.fx, fy: b.fy });
        for (const lid of before) {
          const v = doc.element(lid);
          if (v?.kind !== "shape" || !isSegment(v.shape.shape) || (v.shape.start?.id !== id && v.shape.end?.id !== id)) continue;
          step({ type: "SetLinePoints", id: lid, points: worldPoints(v).flat(), start: moved(v.shape.start), end: moved(v.shape.end) });
        }
        step({ type: "Delete", ids: [id] });
        step({ type: "Restack", ids: [fresh], to: rank });
      } finally {
        lotWidth = Math.max(1, width);
      }
      return total ?? NO_CHANGE;
    }, false);
    return change === null ? null : fresh;
  }

  /** OH16 (S4) : trait choisi reconnu, avec son rang dans la pile de la page lu avant toute commande. */
  interface Conversion { readonly stroke: StrokeElement; readonly s: Straightened; readonly rank: number }
  interface Conversions { readonly list: readonly Conversion[]; readonly kept: number }
  const NO_CONVERSIONS: Conversions = { list: [], kept: 0 };
  let conversionsCache: { readonly key: string; readonly value: Conversions } | null = null;
  /** OH16 (S4) : rien si la sélection est vide, dépasse `MAX_CONVERT` ou contient autre chose qu'un trait ; sinon les traits
   *  reconnus (points en page, aucune taille minimale), sauf ceux d'un groupe, logés dans une case ou porteurs d'un lien,
   *  comptés à part (`kept`). Mis en cache par version du document, page et sélection. */
  function conversionsOf(sel: readonly string[]): Conversions {
    if (sel.length === 0 || sel.length > MAX_CONVERT) return NO_CONVERSIONS;
    const key = `${doc.version()}|${pageId}|${sel.join(",")}`;
    if (conversionsCache !== null && conversionsCache.key === key) return conversionsCache.value;
    const value = computeConversions(sel);
    conversionsCache = { key, value };
    return value;
  }
  function computeConversions(sel: readonly string[]): Conversions {
    const views = sel.map((id) => doc.element(id));
    const strokes: StrokeElement[] = [];
    for (const v of views) {
      if (v?.kind !== "stroke") return NO_CONVERSIONS;
      strokes.push(v);
    }
    const ranks = new Map(doc.elementIds(pageId).map((id, i) => [id, i] as const));
    const list: Conversion[] = [];
    let kept = 0;
    for (const v of strokes) {
      const rank = ranks.get(v.id);
      const local = doc.points(v.id);
      if (rank === undefined || local === null) continue;
      const pts: number[] = [];
      for (let i = 0; i + 2 < local.length; i += 3) {
        const [x, y] = applyMatrix(v.transform, local[i] ?? 0, local[i + 1] ?? 0);
        pts.push(x, y, local[i + 2] ?? 0);
      }
      const s = recognizeStroke(pts, { minPx: 0, zoom: camera.zoom });
      if (s === null) continue;
      if (v.group !== undefined || v.cell !== undefined || v.look?.link !== undefined) kept++;
      else list.push({ stroke: v, s, rank });
    }
    return { list, kept };
  }
  /** Épaisseur visible d'un trait agrandi : `width × √|det|` de sa matrice. */
  function visibleStyle(v: StrokeElement): StrokeStyle {
    const k = Math.sqrt(Math.abs(det(v.transform)));
    return Number.isFinite(k) && k > 0 && Math.abs(k - 1) > 1e-9 ? { ...v.style, width: v.style.width * k } : v.style;
  }
  /** OH16 (S4) : un seul lot (`runAll`), une étape ; traits du plus haut au plus bas de la pile, rangs lus avant toute
   *  commande ; chaque remplacement [AddShape…, Delete, Restack] de `straightenCommands` rend la pile à sa longueur. */
  function convertToShapes(): number {
    const sel = selectTool.selection();
    const { list, kept } = conversionsOf(sel);
    if (list.length === 0) {
      if (sel.length > 0) {
        error = kept > 0 ? KEPT_STROKE_MESSAGE : NO_SHAPE_MESSAGE;
        emit();
      }
      return 0;
    }
    const ordered = [...list].sort((a, b) => b.rank - a.rank);
    const change = runAll(ordered.flatMap((c) => straightenCommands({ id: c.stroke.id, page: pageId, style: visibleStyle(c.stroke), look: c.stroke.look, rank: c.rank }, c.s)));
    if (change === null) return 0;
    const present = new Set(doc.elementIds(pageId));
    const made = [...new Set(change.ids)].filter((id) => present.has(id));
    selectTool.setSelection(made);
    emit();
    return made.length;
  }

  /** Une commande peut être une fonction des ids que l'étape d'avant (qui en rend) vient de créer (OI69 : lien d'une image posée). */
  function runAll(cmds: readonly (Command | ((created: readonly string[]) => Command))[]): Change | null {
    if (cmds.length === 0) return null;
    return commit(() => {
      const t: Tally = { steps: 0 };
      try {
        return applyEach(cmds, t) ?? NO_CHANGE;
      } finally {
        lotWidth = Math.max(1, t.steps);
      }
    }, false);
  }

  /** Commandes appliquées l'une après l'autre, étapes comptées dans `t` ; changement réuni, null sans commande. */
  function applyEach(cmds: readonly (Command | ((created: readonly string[]) => Command))[], t: Tally): Change | null {
    let total: Change | null = null;
    let created: readonly string[] = [];
    for (const item of cmds) {
      const cmd = typeof item === "function" ? item(created) : item;
      const before = doc.version();
      const change = doc.apply(cmd);
      if (change.ids.length > 0) created = change.ids;
      if (doc.version() !== before) t.steps++;
      total = total === null ? change : mergeChange(total, change);
    }
    return total;
  }

  /** OK16 (DA-2) : les diagrammes dont le tableau vient de changer sont refaits dans le même lot (Ctrl+Z défait les deux). */
  function follow(change: Change): Change {
    // Dessin ou tracé impossible (relecture OK16) : l'écriture reste, le diagramme ou la courbe garde ce qu'il avait ;
    // l'un n'empêche pas l'autre.
    const part = (f: () => readonly (Command | ((created: readonly string[]) => Command))[] | undefined) => {
      try {
        return f() ?? [];
      } catch {
        return [];
      }
    };
    const cmds = [...part(() => deps.charts?.follow(change)), ...part(() => deps.curves?.follow(change))];
    if (cmds.length === 0) return change;
    const t: Tally = { steps: 0 };
    try {
      const more = applyEach(cmds, t);
      return more === null ? change : mergeChange(change, more);
    } catch (e) {
      // OS15 (E1-6) : suivi refusé : l'écriture de l'utilisateur est faite ; un début de suivi écrit repeint tout.
      if (e instanceof CoreLostError || isCorePanic(e)) throw e;
      return doc.version() === change.version ? change : { ...change, full: true, version: doc.version() };
    } finally {
      lotWidth += t.steps;
    }
  }

  /** Étapes à défaire ou refaire d'un geste : la largeur du lot au sommet, 1 si la pile ne correspond plus au document. */
  function lotWidthFor(which: "undo" | "redo"): number {
    const mine = which === "undo" ? undoLots : redoLots;
    const top = mine[mine.length - 1];
    if (top === undefined) return 1;
    if (top.at === doc.version()) return top.width;
    undoLots.length = 0;
    redoLots.length = 0;
    return 1;
  }

  /** Après un annuler ou rétablir de `width` étapes : le lot passe sur l'autre pile, l'état d'arrivée est celui du sommet suivant. */
  function moveLot(which: "undo" | "redo", width: number, moved: boolean): void {
    const from = which === "undo" ? undoLots : redoLots;
    const to = which === "undo" ? redoLots : undoLots;
    if (!moved || from.length === 0) return;
    from.pop();
    const v = doc.version();
    to.push({ at: v, width });
    // OH45 (DA-2) : une étape d'instrument (largeur 0) laisse la version du lot qu'elle couvre ; le bloc d'étapes
    // d'instrument au sommet et le premier lot du cœur sous lui passent ensemble à la version d'arrivée, sinon la
    // continuité de `sideOnTop` et de `lotWidthFor` casse dès la deuxième étape d'instrument (essai S1).
    for (let k = from.length - 1; k >= 0; k--) {
      const lot = from[k]!;
      lot.at = v;
      if (lot.side === undefined) break;
    }
  }

  function history(which: "undo" | "redo"): void {
    // OG71 (D17) : tracé ouvert, Annuler retire le dernier sommet et Rétablir est pris sans effet ; le document et ses
    // piles ne bougent pas.
    if (tool === "trace" && traceTool.drafting()) {
      if (which === "undo") traceTool.removeLast();
      requestScene();
      emit();
      return;
    }
    // OH45 (DA-2) : étape d'instrument au sommet : elle seule est défaite ou refaite ; sa page est montrée d'abord (#9).
    const sideLot = sideOnTop(which);
    if (sideLot !== null) {
      const step = sideLot.side!;
      lastDeleted = null;
      if (step.page !== pageId && doc.pageIds().includes(step.page)) switchTo(step.page);
      (which === "undo" ? undoLots : redoLots).pop();
      (which === "undo" ? redoLots : undoLots).push(sideLot);
      if (which === "undo") step.undo();
      else step.redo();
      requestScene();
      emit();
      return;
    }
    // OH45 : Rétablir du cœur masqué (aucun lot à refaire, une étape d'instrument depuis la dernière écriture) : jamais
    // `doc.redo()`, sinon le trait annulé avant le déplacement de la règle reviendrait.
    if (which === "redo" && coreRedoMasked && redoLots.length === 0) return;
    const before = doc.pageIds();
    const shape = doc.page(pageId);
    const shapeOf = pageId;
    const restore = which === "undo" ? lastDeleted : null;
    lastDeleted = null;
    const version = doc.version();
    const width = lotWidthFor(which);
    let change: Change;
    try {
      change = which === "undo" ? doc.undo() : doc.redo();
      for (let i = 1; i < width; i++) change = mergeChange(change, which === "undo" ? doc.undo() : doc.redo());
    } catch (e) {
      // Comme `commit` : document rouvert après une panique, l'écran suit ; perdu, le relire lèverait encore.
      if (!(e instanceof CoreLostError)) {
        renderer.invalidate({ ...NO_CHANGE, full: true, version: doc.version() });
        requestScene();
        emit();
      }
      throw e;
    }
    moveLot(which, width, doc.version() !== version);
    wrote(change);
    // Rien à annuler ou à rétablir : aucune écriture, le brouillon de la retouche reste (I31).
    if (doc.version() !== version) imageEdit?.changed(doc.version());
    error = null;
    followPages(before, true);
    // OT35 : comme `setPageMode`, un changement de mode annulé ou rétabli recadre la page.
    const now = doc.page(pageId);
    if (shapeOf === pageId && shape !== null && now !== null && (shape.mode !== now.mode || shape.height !== now.height)) engine.fitPage();
    selectTool.prune();
    tableTool.prune();
    pruneAngles();
    if (restore) {
      const present = new Set(doc.elementIds(pageId));
      if (restore.every((id) => present.has(id))) selectTool.setSelection(restore);
    }
    requestScene();
    emit();
  }

  /** OH47 (#20) : centre posé sur la page montrée (outil Sélection), ou null. */
  const centerOf = (): readonly [number, number] | null => {
    const c = selectTool.center?.() ?? null;
    return c !== null && c.page === pageId ? [c.x, c.y] : null;
  };
  /** OH47 (#25, T21) : membres tournés ; un élément logé dans la case d'un tableau choisi avec lui sort des membres : il
   *  suit son tableau (emport du cœur), il ne bouge pas deux fois et reste dans sa case. */
  const turnMembers = (members: readonly ArrangeMember[]): ArrangeMember[] =>
    splitCellGuests(members, (id) => doc.element(id)?.cell?.[0] ?? null).members;

  /** C1 : la `Transform` matrice bouge les lignes `lines` sans les membres « place » (texte, tableau, média, 3D), qui ont la
   *  leur : le cœur retire alors toute liaison d'une ligne vers eux (rupture, linear.rs `follow`). Pour
   *  chaque ligne liée à un élément de `moved` hors de `lines`, une `SetLinePoints` (lue sur `src` avant toute écriture)
   *  rend ses points transformés par `full` et ses liaisons vers `moved` ; posée entre la `Transform` matrice et celles des
   *  membres « place », la ligne, alors immobile, garde ses deux liaisons et suit sa cible (même règle) : le résultat
   *  d'`Arrange`, où tout bouge d'une commande. Une liaison vers un élément hors de `moved` reste retirée, comme là. */
  const relinkLines = (src: Pick<CoreDocument, "element">, lines: readonly string[], full: Matrix, moved: ReadonlySet<string>): Command[] => {
    const inLines = new Set(lines);
    const kept = (b: LineBinding | undefined): LineBinding | null => (b !== undefined && moved.has(b.id) ? { id: b.id, fx: b.fx, fy: b.fy } : null);
    const cut = (b: LineBinding | undefined): boolean => b !== undefined && moved.has(b.id) && !inLines.has(b.id);
    return lines.flatMap((id): Command[] => {
      const v = src.element(id);
      if (v?.kind !== "shape" || !isSegment(v.shape.shape) || (!cut(v.shape.start) && !cut(v.shape.end))) return [];
      const points = worldPoints(v).flatMap(([x, y]) => applyMatrix(full, x, y));
      return [{ type: "SetLinePoints", id, points, start: kept(v.shape.start), end: kept(v.shape.end) }];
    });
  };

  /** OH47 (DA-3, #25) : tourne `ids` de `deg` degrés (sens horaire à l'écran) autour de `c`, une étape, sans commande
   *  nouvelle du cœur ni `Rotate` (qui tourne autour des boîtes). Membres « matrix » (trait, forme, image) : une seule
   *  `Transform` à la matrice pleine (un seul suivi des liaisons, comme `Arrange`, T21) ; membres « place » (texte, tableau,
   *  média, objet 3D) : une `Transform` de translation chacun, après (patron de `reflect`, OH71) ; le tout par `runAll`, un
   *  lot. `keep` : copie tournée par `copyTransformed`, l'original reste. */
  function rotateAbout(ids: readonly string[], deg: number, c: readonly [number, number], keep: boolean): boolean {
    const order = doc.elementIds(pageId).filter((id) => ids.includes(id));
    if (order.length === 0) return false;
    const planOf = (m: readonly ArrangeMember[]): Array<readonly [string, Matrix]> => planRotateAbout([{ members: turnMembers(m) }], deg, c[0], c[1]);
    const members = mirrorMembers(doc, order);
    const plan = planOf(members);
    if (plan.length === 0) return false;
    if (keep) return copyTransformed(order, planOf);
    const version = doc.version();
    runAll(planCommands(doc, members, plan, new Set(order), (id) => id));
    return doc.version() !== version;
  }

  /** OH47 : commandes d'un plan, lues sur `src` (`idOf` : id visé pour chaque membre). Membres « matrix » : une seule
   *  `Transform` à la matrice pleine, puis les liaisons rétablies (C1, `relinkLines`, lues avant la `Transform`) ; membres
   *  « place » : une `Transform` chacun, après. Partagé par `rotateAbout` (sur le document) et `copyTransformed` (sur l'extrait). */
  function planCommands(src: Pick<CoreDocument, "element">, members: readonly ArrangeMember[], plan: ReadonlyArray<readonly [string, Matrix]>, moved: ReadonlySet<string>, idOf: (id: string) => string): Command[] {
    const whole = new Set(members.filter((m) => m.reach === "matrix").map((m) => m.id));
    const full = plan.find(([id]) => whole.has(id))?.[1];
    const cmds: Command[] = [];
    if (full !== undefined) {
      const together = plan.filter(([id]) => whole.has(id)).map(([id]) => idOf(id));
      cmds.push({ type: "Transform", ids: together, matrix: full }, ...relinkLines(src, together, full, moved));
    }
    for (const [id, matrix] of plan) if (!whole.has(id)) cmds.push({ type: "Transform", ids: [idOf(id)], matrix });
    return cmds;
  }

  /** OG73 (D22), OH47 (#27) : copie transformée, une étape, sans Rust. Les copies de l'extrait sont neuves et dans l'ordre
   *  de pile : appariées par rang aux originaux rangés par `elementIds`, chacune avec sa matrice de `planOf` (D21 : un
   *  texte, un tableau, un média ne prennent que la place).
   *  T21 : les membres « matrix » partagent la même matrice et passent par une seule `Transform`, comme `Arrange` du cœur
   *  (arrange.rs, un seul `linear::follow`) : une `Transform` par copie suivrait les liaisons à chaque commande, et une
   *  flèche liée bougée seule y perd ses liaisons ou se transforme deux fois. Les membres « place » gardent la leur. */
  function copyTransformed(ids: readonly string[], planOf: (members: readonly ArrangeMember[]) => Array<readonly [string, Matrix]>): boolean {
    const order = doc.elementIds(pageId).filter((id) => ids.includes(id));
    if (order.length === 0) return false;
    const members = mirrorMembers(doc, order);
    const plan = planOf(members);
    const fragment = doc.extract(pageId, order);
    try {
      const copies = fragment.elementIds(fragment.pageIds()[0] ?? "");
      if (copies.length !== order.length) return false;
      const copyOf = new Map(order.map((id, k) => [id, copies[k] ?? ""]));
      // C1 : la copie d'une flèche liée à la copie d'un texte garde sa liaison.
      for (const cmd of planCommands(fragment, members, plan, new Set(copies), (id) => copyOf.get(id) ?? "")) fragment.apply(cmd);
      const change = engine.insertFragment(fragment, 0, 0);
      return change !== null && change.ids.length > 0;
    } finally {
      fragment.free();
    }
  }

  /** OG73 (D22) : copie miroir, une étape (`copyTransformed` au plan `mirrorPlan`). */
  function reflect(ids: readonly string[], axis: MirrorAxis): boolean {
    return copyTransformed(ids, (members) => mirrorPlan([{ members }], axis));
  }

  const ctx: ToolContext = {
    doc,
    page: () => pageId,
    camera: () => camera,
    run,
    runAll,
    eraserWhole: () => eraserWhole,
    runItems: runAll,
    // OH16 (P3) : `guides` est lu à l'appel ; `guidedTool.close` ferme l'outil avant `endGuide`.
    guided: (pointerId) => guides.has(pointerId),
    // OK16 (relecture, constat 7) : un diagramme se traite comme un élément web : le pot colore le fond de la page.
    isWebAsset: (asset) => (deps.web?.peek(asset) ?? null) !== null || isChartAsset(asset),
    shift: () => shiftHeld || touchShift,
    alt: () => altHeld,
    // OS11 : une image de plus, sans salir la scène ; `frame` la repeint si le calque ou les masqués ont changé.
    requestFrame: () => loop.start(),
    stateChanged: () => {
      backFromText();
      emit();
    },
    duplicate: (ids, dx, dy, strip) => engine.duplicate(ids, dx, dy, strip),
    reflect,
    rotateAbout,
    keepOriginal: () => keepOriginal,
    // OI68 (T4) : cadre libre ou A4, un lot ; le gabarit manquant ne pose rien.
    addFrame: (shape, rect) => {
      const template = deps.frameTemplate?.();
      return template === undefined ? null : (writeLot((t) => addFrame(doc, template, pageId, shape, rect, t))?.id ?? null);
    },
    placeA4: (o) => engine.placeA4(o),
    ctrl: () => ctrlHeld,
    bindingEnabled: () => item.arrowBinding,
    pointerType: () => lastPointer,
    editPoints: (id) => void enterLineEdit(id),
    now: () => deps.frames.now(),
    // OH47 : centre de la vue en unités de page (repli : curseur de départ des outils au clavier).
    viewCenter: () => (viewW > 0 && viewH > 0 ? screenToWorld(camera, viewW / 2, viewH / 2) : screenToWorld(camera, CURSOR_HOME_PX[0], CURSOR_HOME_PX[1])),
    // OH48 (#17) : largeur visible en unités de page ; 0 avant la première mesure.
    viewWidth: () => (viewW > 0 ? viewW / camera.zoom : 0),
    viewRect,
    // OG71 (D5) : une transaction (une étape), sans setTool ni sélection, à la différence d'`engine.insertFragment`.
    insert: (src) => commit(() => doc.insertFragment(src, pageId, 0, 0), false),
    // OG90 : un texte ; OG33 : le texte d'une forme.
    editText: (id) => void (enterTextEdit(id) || editShapeText(id) || openFrameName(id)),
    notice: (m) => {
      error = m;
      emit();
    },
    labelDone: (id) => {
      engine.setTool("select");
      selectTool.setSelection([id]);
      requestScene();
      emit();
    },
    // OH48 (#9) : tout le groupe posé est choisi ; `labelDone` ne prend qu'un id.
    selectPosed: (ids) => engine.select(ids),
    // OH49 (#3, #4) : index des solides et pose, tenus par la session (`deps.solids`).
    solidOf: (id) => deps.solids?.of(id) ?? null,
    poseSolid: (at) => deps.solids?.pose(solidKind, at, !altHeld),
    placeZone: (at) => deps.zones?.place(zoneTemplate, at),
  };
  /** OH12 : le module d'effacement va au laser, et au stylo seulement si la session le demande (`ephemeralInk`). */
  const fadingCtx: ToolContext = { ...ctx, fading };
  const penCtx: ToolContext = deps.ephemeralInk === true ? fadingCtx : ctx;
  // OI68 (D16, D39) : la Sélection voit les cadres (boîte, choix par le nom ou le bord, rectangle) ; le cœur, non.
  const selectCtx: ToolContext = { ...ctx, doc: frameAwareDoc(doc, () => ({ zoom: camera.zoom, touch: lastPointer === "touch" })) };
  const selectTool: SelectionTool = deps.tools.select?.(selectCtx) ?? inertSelection();
  const traceTool: TraceTool = deps.tools.trace?.(ctx, () => traceStyleOf(item, elastic)) ?? inertTrace();
  const fillTool: FillTool = deps.tools.fill?.(ctx, () => fillColor, () => fillTolerance) ?? inertFill();
  const pointTool: PointTool = deps.tools.point?.(ctx, () => item) ?? inertPoint();
  const frameTool: FrameTool = deps.tools.frame?.(ctx) ?? inertFrame();
  const polygonTool: PolygonTool = deps.tools.polygon?.(ctx, () => item, () => polygon) ?? inertPolygon();
  const noteTool: NoteTool = deps.tools.note?.(ctx, () => item) ?? inertNote();
  const solidsTool: SolidsTool = deps.tools.solids?.(ctx) ?? inertSolids();
  const gridZoneTool: GridZoneTool = deps.tools.gridZone?.(ctx) ?? inertGridZone();
  /** OH48 (DA-1) : une instance pour les cinq outils de maths ; la sorte suit l'outil courant. */
  const mathsTool: MathsTool = deps.tools.maths?.(ctx, () => (isMathsTool(tool) ? tool : "times-table"), () => maths) ?? inertMaths();
  /** Style de texte de l'outil Tableau et de l'import : couleur du stylo, taille par défaut ; l'outil Texte a `textToolStyle`. */
  const textStyle = (): TextStyle => ({ color: item.color, size: DEFAULT_TEXT_SIZE, ...(item.opacity < 100 ? { opacity: item.opacity } : {}), ...(item.textAlign !== "left" ? { textAlign: item.textAlign } : {}) });
  /** T32 : style de l'outil Texte seul : taille et police choisies dans le panneau ; l'outil Tableau et l'import gardent `textStyle`. */
  const textToolStyle = (): TextStyle => ({ ...textStyle(), size: item.fontSize, ...(item.font !== "default" ? { font: item.font } : {}), ...(item.lineHeight !== LINE_HEIGHT_NEUTRAL ? { lineHeight: item.lineHeight } : {}), ...(item.spaceAfter !== 0 ? { spaceAfter: item.spaceAfter } : {}) });
  const tableTool: TableTool = deps.tools.table?.(ctx, textStyle) ?? inertTable();
  const textTool: TextTool = deps.tools.text?.(ctx, textToolStyle) ?? inertText();
  /** OG33 (choix 9) : texte d'un rectangle, d'un losange ou d'une ellipse de la page montrée, par l'outil Texte. */
  function editShapeText(id: string): boolean {
    const v = doc.element(id);
    if (v?.kind !== "shape" || !isBoxShape(v.shape.shape) || !doc.elementIds(pageId).includes(id)) return false;
    // C5 : forme trop étroite (en monde) pour un texte : rien ne change, l'outil reste et la touche passe.
    if (labelPlacement(v.shape, v.transform) === null) return false;
    if (tool !== "text") engine.setTool("text");
    return textTool.openLabel(id);
  }
  const shapeTool = (k: ShapeKind): GestureTool => deps.tools.shape?.(ctx, k, () => item) ?? inertTool();
  const tools: Record<DrawTool, GestureTool> = {
    pen: deps.tools.pen(penCtx, () => item),
    // OT35 (S3) : le surligneur est un second réglage de l'encre ; son trait est un trait ordinaire, transparent et d'épaisseur constante.
    highlighter: deps.tools.pen(penCtx, () => highlighterStyle(item)),
    eraser: deps.tools.eraser(ctx),
    select: selectTool,
    rect: shapeTool("rect"),
    ellipse: shapeTool("ellipse"),
    // OG12 lot 2a : outil Losange, branché par L4.
    diamond: shapeTool("diamond"),
    line: shapeTool("line"),
    arrow: shapeTool("arrow"),
    table: tableTool,
    text: textTool,
    fill: fillTool,
    laser: deps.tools.laser?.(fadingCtx) ?? inertTool(),
    trace: traceTool,
    point: pointTool,
    polygon: polygonTool,
    "sticky-note": noteTool,
    frame: frameTool,
    solids: solidsTool,
    "grid-zone": gridZoneTool,
    ...(Object.fromEntries(MATHS_TOOL_IDS.map((id) => [id, mathsTool])) as Record<MathsToolId, MathsTool>),
  };
  // OH48 (R4) : l'instance commune aux cinq ids n'est comptée qu'une fois (quittée une fois, peinte une fois).
  const toolList: readonly GestureTool[] = [...new Set(Object.values(tools))];

  /** OH45 (DA-3) : source du trait guidé (null : trait libre, chemin inchangé) et guides des traits en cours. */
  let strokeGuide: StrokeGuideSource | null = null;
  const guides = new Map<number, StrokeGuide>();

  /** OH45 (DA-3) : fin d'un trait guidé (relâché, abandon, outil quitté, page changée) : le bord s'éteint une fois. */
  function endGuide(pointerId: number): void {
    const guide = guides.get(pointerId);
    if (guide === undefined) return;
    guides.delete(pointerId);
    guide.done?.();
  }

  function leaveAll(reason: LeaveReason): void {
    for (const t of toolList) t.leave?.(reason);
    // OH45 (DA-3) : l'enveloppe d'un trait guidé n'est pas dans `toolList` (et `switchTo` vide `owner`) : l'outil quitté ou
    // la page changée éteignent ici le bord ; le relâché qui suit n'éteint plus rien.
    if (guides.size > 0) for (const id of [...guides.keys()]) endGuide(id);
  }

  /** OG12 T11 : outils peints ; en « Modifier les points », l'éditeur remplace le calque de l'outil Sélection. */
  function liveTools(): readonly GestureTool[] {
    // OH71 : la poignée d'origine et le curseur du Point ne se peignent qu'avec l'outil Point.
    // OH48 (R4) : le curseur et l'aperçu de l'outil Maths ne se peignent qu'avec une de ses sortes.
    const shown = toolList.filter((t) => (t !== pointTool || tool === "point") && (t !== mathsTool || isMathsTool(tool)));
    const held = pinch.active() ? [...shown, pinchPreview] : shown;
    // OJ83 (D7) : la retouche peint son aperçu (trait et curseur du pinceau ; rien hors du mode pinceau).
    const all = imageEdit !== null ? [...held, imageEdit.gesture] : held;
    return lineEditor === null ? all : [...all.filter((t) => t !== selectTool), lineEditor];
  }

  /** Calque peint à partir des parts des outils (`liveTools`) ; OG41 : aussi lu par `selectionKeepOut`. */
  function paintedOverlay(parts: readonly LivePart[]): EditOverlay {
    const sel = tool === "select" ? selectTool.selection() : [];
    const shown = presenting === null ? undefined : slideFrames(doc, pageId).find((f) => f.id === presenting);
    const merged = mergeOverlays([
      ...parts.map((p) => p.overlay),
      ...(sel.length > 0 ? [{ ...EMPTY_OVERLAY, picked: [...sel] }] : []),
      ...(shown === undefined ? [] : [{ ...EMPTY_OVERLAY, framesHidden: true, frameMask: shown.rect }]),
    ]);
    // C5 (I28) : pendant le rognage, le cadre de la sélection cède la place au cadre de rognage.
    // OT57 : de même pendant qu'un objet est tenu à deux doigts (cadre et poignées resteraient à l'ancienne place).
    if (pinch.active()) return { ...merged, frame: null, handles: false, grips: [], target: null };
    return imageEdit?.mode() === "crop" ? { ...merged, frame: null, handles: false } : merged;
  }

  function frame(now: number): void {
    const painted = liveTools();
    for (const t of painted) t.frame();
    const parts: LivePart[] = painted.map((t) => t.live());
    const hidden = new Set<string>();
    for (const p of parts) for (const id of p.hidden) hidden.add(id);
    const overlay = paintedOverlay(parts);
    const key = overlayKey(overlay);
    const hint = overlay.bind?.id ?? null;
    if (hint !== bindHint) {
      bindHint = hint;
      emit();
    }
    if (sceneDirty || !sameSet(hidden, lastHidden) || key !== lastOverlay) {
      // Un seul `doc.page` par scène (PF29) : fond de couleur (C6a) et fond de page (C12).
      const view = doc.page(pageId);
      renderer.drawScene(
        {
          id: pageId,
          elementIds: doc.elementIds(pageId),
          background: view?.background ?? PAGE_BACKGROUND,
          backdrop: view?.backdrop ?? null,
          grid: view?.grid ?? null,
          ...(view === null ? {} : { width: view.width, height: view.height, mode: view.mode }),
        },
        camera,
        hidden,
        overlay,
      );
      sceneDirty = false;
      lastHidden = hidden;
      lastOverlay = key;
    }
    const opacity = parts.find((p) => p.opacity !== undefined && p.strokes.length > 0)?.opacity;
    // OH12 (G6) : un seul `fading.live` par image ; module vide, rien de concaténé.
    const fadingViews = fading.live(now, camera.zoom);
    const live = parts.flatMap((p) => p.strokes);
    // OT57 : l'opacité de la couche pâlirait aussi l'encre éphémère ; elle passe alors dans la couleur du trait en cours.
    const own = opacity !== undefined && fadingViews.length > 0;
    renderer.drawLive(
      { strokes: fadingViews.length === 0 ? live : [...(own ? live.map((s) => ({ ...s, color: withAlpha(s.color, opacity / 100) })) : live), ...fadingViews], erasers: parts.flatMap((p) => p.erasers), ...(opacity !== undefined && !own ? { opacity } : {}) },
      camera,
    );
    for (const cb of drawnListeners) cb(now);
    if (!toolList.some((t) => t.active()) && lineEditor?.active() !== true && imageEdit?.gesture.active() !== true && orbit?.gesture.active() !== true && !fading.active(now)) {
      loop.stop();
      armWake(now);
    }
  }

  const loop = createFrameLoop(deps.frames, frame, ENGINE_FRAME_HISTORY);
  // T9 (I1) : boucle arrêtée pendant l'attente d'une encre éphémère (3, 10, 30 s) ; un réveil unique la relance au début
  // du fondu. Annulé quand ce qui s'efface est effacé (page, onglet) et à `dispose`.
  function cancelWake(): void {
    if (wake !== null) clearTimeout(wake);
    wake = null;
  }
  function armWake(now: number): void {
    cancelWake();
    const at = fading.wakeAt();
    if (at === null) return;
    wake = setTimeout(() => {
      wake = null;
      loop.start();
    }, Math.max(0, at - now));
  }
  function clearFading(): void {
    fading.clear();
    cancelWake();
  }

  /** Exécute un geste ; `emit()` si la sélection a changé, ou toujours pour l'éditeur de points (OG12 C3 : ses points
   *  choisis changent sans toucher la sélection, et le relâché d'un glisser émet avant de choisir le point tiré). */
  const emitIfSelectionChanged = (run: () => void, g?: GestureTool): void => {
    const before = selectTool.selection().join("\n");
    const editor = g !== undefined && g === lineEditor;
    run();
    if (editor || selectTool.selection().join("\n") !== before) emit();
  };

  /** Le point d'appui touche-t-il l'élément `id` (le plus haut sous le point, tolérance de la sélection) ? */
  const touches = (id: string, s: InputSample | undefined): boolean => {
    if (s === undefined) return false;
    const [x, y] = screenToWorld(camera, s.x, s.y);
    return doc.hitTest(pageId, x, y, SELECT_TOL_PX / camera.zoom) === id;
  };

  /**
   * Mineur C15 (C1) : appui à côté de l'objet de l'orbite. Rien n'est décidé tant que le doigt reste sous le seuil :
   * au relâché ou au-delà du seuil, l'orbite se ferme et l'outil `g` reçoit tous les points ; un abandon (le routeur
   * passe au pincement) ou une fin anormale laisse l'orbite ouverte et l'outil sans rien.
   */
  const missedOrbit = (g: GestureTool, pointerId: number, first: readonly InputSample[]): GestureTool => {
    const held: InputSample[] = [];
    const origin = first[0];
    let started = false;
    /** Premier point à `begin` (un outil ne lit que lui), les points retenus ensuite à `extend`. */
    const start = (predicted: readonly InputSample[]): void => {
      started = true;
      orbit?.close();
      emitIfSelectionChanged(() => {
        g.begin(pointerId, first);
        if (held.length > 0) g.extend(pointerId, held, predicted);
      });
      loop.start();
    };
    const far = (s: InputSample): boolean => origin !== undefined && Math.hypot(s.x - origin.x, s.y - origin.y) > ORBIT_MISS_SLOP_PX;
    return {
      begin() {},
      extend(id, samples, predicted) {
        if (started) return g.extend(id, samples, predicted);
        held.push(...samples);
        if (samples.some(far)) start(predicted);
      },
      frame() {},
      close(id, how) {
        if (!started && how !== "end") return;
        if (!started) start([]);
        g.close(id, how);
      },
      live: () => NO_LIVE,
      active: () => started && g.active(),
    };
  };

  /**
   * OH49 (#5, patron `missedOrbit`) : appui de la Sélection sur un solide. L'outil reçoit l'appui (le solide devient le
   * choisi) ; rien n'est décidé sous le seuil. Au-delà, si l'appui glisse le corps du solide choisi seul
   * (`pressedSolid`), le glisser de l'outil est annulé (rien d'écrit) et la session ouvre l'orbite (`solids.orbit`, three
   * chargé à ce moment seulement) ; à son ouverture (`orbitModel`), les points retenus sont rejoués. Relâché avant :
   * rien d'écrit. Poignée, copie, plusieurs éléments : l'outil reçoit tous les points (inchangé).
   */
  const solidTurn = (g: SelectionTool, pointerId: number, first: readonly InputSample[], id: string): GestureTool => {
    const held: InputSample[] = [];
    const origin = first[0];
    let phase: "press" | "tool" | "wait" | "orbit" | "gone" = "press";
    const far = (s: InputSample): boolean => origin !== undefined && Math.hypot(s.x - origin.x, s.y - origin.y) > ORBIT_MISS_SLOP_PX;
    const wait: PendingTurn = {
      id,
      open(session) {
        if (phase !== "wait") return;
        phase = "orbit";
        session.gesture.begin(pointerId, first);
        if (held.length > 0) session.gesture.extend(pointerId, held, []);
        loop.start();
      },
    };
    return {
      begin(pid, samples) {
        g.begin(pid, samples);
        if (g.pressedSolid?.() !== id) phase = "tool";
      },
      extend(pid, samples, predicted) {
        if (phase === "tool") return g.extend(pid, samples, predicted);
        if (phase === "orbit") return orbit?.gesture.extend(pid, samples, predicted);
        if (phase !== "press" && phase !== "wait") return;
        held.push(...samples);
        if (phase !== "press" || !samples.some(far)) return;
        if (g.pressedSolid?.() !== id) {
          phase = "tool";
          g.extend(pid, held, predicted);
          return;
        }
        phase = "wait";
        g.close(pid, "cancel");
        pendingTurn = wait;
        abandonedTurn = null;
        deps.solids?.orbit(id, [...first, ...held]);
      },
      frame() {
        if (phase === "tool" || phase === "press") g.frame();
      },
      close(pid, how) {
        if (pendingTurn === wait) {
          pendingTurn = null;
          abandonedTurn = id;
        }
        if (phase === "tool" || phase === "press") return g.close(pid, how);
        if (phase === "orbit") orbit?.gesture.close(pid, how);
        phase = "gone";
      },
      live: () => (phase === "orbit" ? (orbit?.gesture.live() ?? NO_LIVE) : g.live()),
      active: () => (phase === "orbit" ? orbit?.gesture.active() === true : phase === "tool" || phase === "press" ? g.active() : false),
    };
  };

  /** T18 (déc. 38) : lien dont le badge est sous le point (px CSS), élément du dessus d'abord ; null : aucun. */
  const badgeLinkAt = (s: InputSample | undefined, pointerType?: string): string | null => {
    if (s === undefined) return null;
    // OS11 (E1-2) : les seuls éléments liés de la scène montrée ; un rendu qui ne les dit pas : toute la page.
    const shown = renderer.linkedShown?.() ?? null;
    const ids = shown !== null && shown.page === pageId ? shown.ids : doc.elementIds(pageId);
    for (let i = ids.length - 1; i >= 0; i--) {
      const id = ids[i];
      if (id === undefined || lastHidden.has(id)) continue;
      const link = doc.element(id)?.look?.link;
      if (link === undefined) continue;
      const b = doc.bounds([id]);
      if (b !== null && inLinkBadge(linkBadgeBox(b, camera), s.x, s.y, pointerType)) return link;
    }
    return null;
  };

  /**
   * T18 : appui sur un badge (patron de `missedOrbit`). Relâché sous le seuil : le lien s'ouvre, seul geste qui ouvre
   * une URL ; au-delà du seuil, l'outil Sélection reçoit tous les points (glisser l'élément ou une poignée reste
   * possible) ; abandon ou fin anormale : rien.
   */
  const linkTap = (g: GestureTool, pointerId: number, first: readonly InputSample[], url: string): GestureTool => {
    const held: InputSample[] = [];
    const origin = first[0];
    let started = false;
    const start = (predicted: readonly InputSample[]): void => {
      started = true;
      emitIfSelectionChanged(() => {
        g.begin(pointerId, first);
        if (held.length > 0) g.extend(pointerId, held, predicted);
      });
      loop.start();
    };
    const far = (s: InputSample): boolean => origin !== undefined && Math.hypot(s.x - origin.x, s.y - origin.y) > ORBIT_MISS_SLOP_PX;
    return {
      begin() {},
      extend(id, samples, predicted) {
        if (started) return g.extend(id, samples, predicted);
        held.push(...samples);
        if (samples.some(far)) start(predicted);
      },
      frame() {},
      close(id, how) {
        if (started) return g.close(id, how);
        if (how === "end") deps.openLink?.(url);
      },
      live: () => NO_LIVE,
      active: () => started && g.active(),
    };
  };

  /** OH45 (DA-3) : enveloppe d'outil (patron `missedOrbit`) : chaque point, prédits compris, passe par `guide.project`. */
  const guidedTool = (g: GestureTool, pointerId: number, guide: StrokeGuide): GestureTool => {
    endGuide(pointerId);
    guides.set(pointerId, guide);
    return {
      begin(id, samples) {
        g.begin(id, samples.map((s) => guide.project(s)));
      },
      extend(id, samples, predicted) {
        g.extend(id, samples.map((s) => guide.project(s)), predicted.map((s) => guide.project(s)));
      },
      frame: () => g.frame(),
      close(id, how) {
        g.close(id, how);
        endGuide(pointerId);
      },
      live: () => g.live(),
      active: () => g.active(),
      ...(g.resize !== undefined ? { resize: (id: number, r: number) => g.resize!(id, r) } : {}),
    };
  };

  /** OH45 (#12) : la pipette, le rognage ou l'orbite prennent les gestes (même test que `gesturesToTools`). */
  function traceBlocked(): boolean {
    return pickDone !== null || orbit !== null || (imageEdit !== null && imageEdit.mode() !== "idle");
  }

  /** OH45 (DA-4) : tracé d'un instrument, jamais par `sink` (pipette, orbite, rognage, case, encre éphémère le
   *  détourneraient) : la CommitStroke du Stylo (`pen.ts`, `base`), sans case, par `run` (une étape). */
  /** OT35 : encre de l'outil choisi (le compas trace au surligneur quand il est choisi, comme la règle). */
  const inkStyle = (): ItemStyle => (tool === "highlighter" ? highlighterStyle(item) : item);
  function commitTrace(points: readonly number[]): Change | null {
    if (points.length < 6 || traceBlocked()) return null;
    const ink = inkStyle();
    const style: StrokeStyle = { color: ink.color, width: ink.width };
    const look = penLook(ink);
    return run({ type: "CommitStroke", page: pageId, points: new Float32Array(points), style, ...(look ? { look } : {}) });
  }

  const sink: GestureSink = {
    begin(pointerId, t, samples, pointerType) {
      // OH13 (#17, #18) : appui sur la zone couverte avec un outil qui dessine, efface ou pose : rien ; le laser passe.
      // Aucun `owner.set` : `extend` et `close` de ce pointeur ne font rien. Le routeur garde le pointeur (molette,
      // pincement, deux doigts, Main et Espace ne passent pas par le sink).
      const first = samples[0];
      if (coverGuard !== null && t !== "laser" && first !== undefined && coverGuard(first.x, first.y)) return;
      // OH12 (#20) : tout début de geste, quel que soit l'outil, lance le fondu des encres « au trait suivant ».
      const now = deps.frames.now();
      fading.nextStroke(now);
      if (fading.active(now)) loop.start();
      lastDeleted = null;
      // OG23 (T8) : pipette armée, un toucher unique lit la couleur et ne va à aucun outil (ni sélection, ni orbite).
      if (pickDone !== null) {
        const s = samples[0];
        owner.set(pointerId, inertTool());
        settlePick(s === undefined ? null : (renderer.colorAt?.(s.x, s.y) ?? null));
        return;
      }
      lastPointer = pointerType ?? "mouse";
      // T18 (déc. 38) : toucher du badge d'un lien avec l'outil Sélection, hors rognage, pipette et orbite.
      if (t === "select" && orbit === null && (imageEdit === null || imageEdit.mode() === "idle")) {
        const url = badgeLinkAt(samples[0], pointerType);
        if (url !== null) {
          owner.set(pointerId, linkTap(tools[t], pointerId, samples, url));
          return;
        }
      }
      // C15 (S2) : un appui qui ne touche pas l'objet de l'orbite (zone vide ou autre élément, hit-test de la sélection)
      // ferme l'orbite et va à l'outil courant (`missedOrbit`) ; pendant un glissé de l'orbite, un second appui lui
      // reste (ignoré).
      if (orbit !== null && !orbit.gesture.active() && !touches(orbit.id, samples[0])) {
        owner.set(pointerId, missedOrbit(tools[t], pointerId, samples));
        return;
      }
      // OH49 (#5) : appui de la Sélection sur un solide, hors orbite, rognage et « Modifier les points » (`solidTurn`).
      if (t === "select" && orbit === null && lineEditor === null && (imageEdit === null || imageEdit.mode() === "idle") && deps.solids !== undefined) {
        const head = samples[0];
        const [hx, hy] = head === undefined ? [NaN, NaN] : screenToWorld(camera, head.x, head.y);
        const hit = head === undefined ? null : doc.hitTest(pageId, hx, hy, SELECT_TOL_PX / camera.zoom);
        if (hit !== null && deps.solids.of(hit) !== null) {
          const h = solidTurn(selectTool, pointerId, samples, hit);
          owner.set(pointerId, h);
          emitIfSelectionChanged(() => h.begin(pointerId, samples), h);
          loop.start();
          return;
        }
      }
      // OG12 T11 : « Modifier les points » reçoit les gestes de l'outil Sélection, après le rognage et l'orbite.
      const g =
        imageEdit !== null && imageEdit.mode() !== "idle"
          ? imageEdit.gesture
          : orbit !== null
            ? orbit.gesture
            : lineEditor !== null && t === "select"
              ? lineEditor
              : tools[t];
      // OH45 (DA-3) : un geste du Stylo (pas le rognage, l'orbite ni « Modifier les points ») demande un guide à la
      // couche ; sans source posée, une comparaison à null et le chemin du trait reste le même.
      let h = g;
      if (strokeGuide !== null && (t === "pen" || t === "highlighter") && g === tools[t]) {
        const head = samples[0];
        const guide = head === undefined ? null : strokeGuide(pointerId, head, pointerType ?? "mouse");
        if (guide !== null) h = guidedTool(g, pointerId, guide);
      }
      owner.set(pointerId, h);
      emitIfSelectionChanged(() => h.begin(pointerId, samples), h);
      loop.start();
    },
    extend(pointerId, samples, predicted) {
      owner.get(pointerId)?.extend(pointerId, samples, predicted);
      // OH12 : laser tenu immobile, la boucle s'est arrêtée (traînée éteinte) ; un point nouveau la relance.
      if (fading.active(deps.frames.now())) loop.start();
    },
    close(pointerId, how) {
      const g = owner.get(pointerId);
      if (!g) return;
      owner.delete(pointerId);
      emitIfSelectionChanged(() => g.close(pointerId, how), g);
      contactEnded();
      loop.start(); // une image de plus : couche vive effacée, aperçu retiré
    },
    resize(pointerId, radiusPx) {
      owner.get(pointerId)?.resize?.(pointerId, radiusPx);
      loop.start(); // l'aperçu suit le rayon
    },
  };

  /** Champs du style courant en commande SetStyle (noms du cœur ; neutre = champ retiré). */
  function patchOf(p: Partial<ItemStyle>): LookPatch {
    return {
      ...(p.color !== undefined ? { color: p.color } : {}),
      ...(p.width !== undefined ? { width: p.width } : {}),
      ...("background" in p ? { fill: p.background ?? null } : {}),
      ...(p.strokeStyle !== undefined ? { strokeStyle: p.strokeStyle === "solid" ? null : p.strokeStyle } : {}),
      ...(p.roughness !== undefined ? { roughness: p.roughness } : {}),
      ...(p.roundness !== undefined ? { roundness: p.roundness === "round" ? "round" : null } : {}),
      ...(p.opacity !== undefined ? { opacity: p.opacity } : {}),
      ...(p.fillStyle !== undefined ? { fillStyle: p.fillStyle === "solid" ? null : p.fillStyle } : {}),
      ...(p.startArrowhead !== undefined ? { startArrowhead: p.startArrowhead } : {}),
      ...(p.endArrowhead !== undefined ? { endArrowhead: p.endArrowhead } : {}),
      ...(p.textAlign !== undefined ? { textAlign: p.textAlign === "left" ? null : p.textAlign } : {}),
      ...(p.lineHeight !== undefined ? { lineHeight: p.lineHeight === LINE_HEIGHT_NEUTRAL ? null : p.lineHeight } : {}),
      // D21 : le style courant ne porte que l'espace après ; l'espace avant (texte importé) part dans la même commande.
      ...(p.spaceAfter !== undefined ? { spaceAfter: p.spaceAfter === 0 ? null : p.spaceAfter, spaceBefore: null } : {}),
      ...(p.variability !== undefined ? { variability: p.variability === "constant" ? "constant" : null } : {}),
    };
  }

  /** Fusion du style courant (`mergeItemStyle`, jamais un remplacement) ; `writeSelection` : un SetStyle sur la
   *  sélection, des seuls champs acceptés, une étape. */
  function setItem(p: Partial<ItemStyle>, writeSelection: boolean): void {
    // OG23 (déc. 11) : « transparent » n'est jamais gardé au style courant ; il part seulement dans le SetStyle de la sélection.
    const transparent = p.color === "transparent";
    const kept: Partial<ItemStyle> = transparent ? Object.fromEntries(Object.entries(p).filter(([k]) => k !== "color")) : p;
    const next = mergeItemStyle(item, kept);
    const keys = Object.keys(next) as (keyof ItemStyle)[];
    const changed = keys.some((k) => next[k] !== item[k]);
    item = next;
    if (changed) for (const cb of [...itemListeners]) cb(item);
    const sel = selectTool.selection();
    // T31 : un texte rouvert en saisie est la cible quand rien n'est sélectionné (le panneau agit sur lui, comme Excalidraw).
    const editedId = tool === "text" ? textTool.editing()?.id ?? null : null;
    const ids = sel.length > 0 ? [...sel] : editedId !== null ? [editedId] : [];
    // OG91 (D19) : une saisie ouverte suit l'interligne, l'espacement et l'alignement, après la commande s'il y en a une.
    const follow = (): void => {
      if (tool === "text" && ("lineHeight" in kept || "spaceAfter" in kept || "textAlign" in kept)) textTool.restyle?.();
    };
    if (writeSelection && ids.length > 0) {
      const accepted = {
        ...(Object.fromEntries(keys.filter((k) => k in kept && kept[k] === next[k]).map((k) => [k, kept[k]])) as Partial<ItemStyle>),
        ...(transparent ? { color: "transparent" } : {}),
      };
      // OG12 : `arrowBinding` est un réglage de l'appareil (aucune commande) ; `arrowType` ne touche que les flèches.
      const { arrowType, arrowBinding: _device, ...rest } = accepted;
      const cmds: Command[] = [];
      const patch = patchOf(rest);
      // `font` et `fontSize` ne sont que le style du prochain texte : aucune commande.
      if (Object.keys(patch).length > 0) cmds.push({ type: "SetStyle", ids, patch });
      // OG91 (D16) : la hauteur des textes suit leur nouvel aspect dans le même lot (`runAll` : un seul Ctrl+Z),
      // jamais posée à part après le SetStyle.
      if ("lineHeight" in patch || "spaceAfter" in patch || "textAlign" in patch) cmds.push(...(textTool.refit?.(ids, patch) ?? []));
      // OH16 : une teinte de note change le fond et le trait des notes choisies au couple de `NOTE_COLORS` (une seule étape).
      if (rest.noteColor !== undefined && !transparent) {
        const pair = noteColorById(rest.noteColor);
        const notes = ids.filter((id) => { const v = doc.element(id); return v?.kind === "shape" && isNote(v); });
        if (pair !== undefined && notes.length > 0) cmds.push({ type: "SetStyle", ids: notes, patch: { fill: pair.fill, color: pair.ink } });
      }
      if (arrowType !== undefined) {
        const arrows = ids.filter((id) => {
          const v = doc.element(id);
          return v?.kind === "shape" && v.shape.shape === "arrow";
        });
        if (arrows.length > 0) {
          cmds.push({ type: "SetStyle", ids: arrows, patch: { roundness: arrowType === "round" ? "round" : null, elbowed: arrowType === "elbow" ? true : null } });
        }
      }
      if (cmds.length > 0) {
        if (cmds.length === 1) run(cmds[0]!);
        else runAll(cmds);
        follow();
        return;
      }
    }
    follow();
    if (changed) emit();
  }

  const view: ViewSink = {
    panBy(dx, dy) {
      setCamera(panCamera(camera, dx, dy));
      requestScene();
    },
    zoomAt(x, y, factor) {
      setCamera(zoomCamera(camera, x, y, factor));
      requestScene();
    },
  };

  const engine: Engine = {
    sink,
    view,
    tool: () => tool,
    setTool(t) {
      textFromSelect = null;
      if (t !== "select") exitLineEdit();
      if (t !== tool) {
        // OH48 (#30) : la sélection, lue avant que la Sélection ne la vide, désigne l'objet du curseur de l'outil Maths.
        const aim = isMathsTool(t) ? [...selectTool.selection()] : [];
        leaveAll("tool");
        // OS11 : quitter le texte d'une forme ou d'une note la choisit (`labelDone`), après que la Sélection a été quittée.
        if (t !== "select") selectTool.setSelection([]);
        tool = t;
        if (isMathsTool(t)) mathsTool.aim(aim);
        requestScene();
      }
      emit();
    },
    run,
    runAll,
    replaceElement,
    convertToShapes,
    selectionKeepOut() {
      const sel = selectTool.selection();
      if (sel.length === 0) return [];
      const parts = liveTools().map((t) => t.live());
      // Un élément masqué (glissé, fantôme peint à sa place) n'a pas de badge à l'écran.
      const hidden = new Set<string>();
      for (const p of parts) for (const id of p.hidden) hidden.add(id);
      const badges: ElementBadges[] = [];
      for (const id of sel) {
        if (hidden.has(id)) continue;
        const look = doc.element(id)?.look;
        const link = look?.link !== undefined;
        const copy = look?.dragCopy === true;
        const b = link || copy ? doc.bounds([id]) : null;
        if (b !== null) badges.push({ bounds: b, link, copy });
      }
      // Essai navigateur : la bande du nom d'un cadre choisi est une cible (double toucher, glisser, D16) ; la barre de
      // l'élément, posée au-dessus des zones gardées, ne la couvre plus.
      const names: ScreenRect[] = [];
      for (const id of sel) {
        const v = doc.element(id);
        if (hidden.has(id) || !isFrameView(v)) continue;
        const r = frameRectOf(v);
        const [x0, y0] = worldToScreen(camera, r.x0, r.y0);
        const [x1] = worldToScreen(camera, r.x1, r.y0);
        names.push({ x: Math.min(x0, x1), y: y0 - FRAME_NAME_PX, w: Math.abs(x1 - x0), h: FRAME_NAME_PX });
      }
      // Le calque que l'écran peint (éditeur de points à la place de l'outil Sélection, cadre masqué au rognage).
      return [...overlayKeepOut(paintedOverlay(parts), camera, lastPointer !== "mouse", badges), ...names];
    },
    group,
    ungroup,
    deleteSelection() {
      const sel = selectTool.selection();
      if (sel.length === 0) return false;
      engine.deleteElements(sel);
      return true;
    },
    duplicateSelection() {
      const ids = selectTool.selection();
      if (ids.length === 0) return false;
      const [dx, dy] = duplicateDelta(ids);
      return engine.duplicate(ids, dx, dy, false);
    },
    duplicate(ids, dx, dy, strip) {
      if (ids.length === 0) return false;
      // Ni commande du cœur ni presse-papiers : l'extrait réinséré au décalage (une étape, copies sélectionnées).
      // OI68 (D8, D31) : un cadre copié emporte ses membres.
      const fragment = doc.extract(pageId, carriedIds(doc, pageId, ids));
      try {
        if (strip) {
          const copies = fragment.elementIds(fragment.pageIds()[0] ?? "");
          fragment.apply({ type: "SetStyle", ids: copies, patch: { dragCopy: false } });
        }
        const change = engine.insertFragment(fragment, dx, dy);
        return change !== null && change.ids.length > 0;
      } finally {
        fragment.free();
      }
    },
    setDragCopy(on) {
      const sel = selectTool.selection();
      if (sel.length === 0) return false;
      return run({ type: "SetStyle", ids: [...sel], patch: { dragCopy: on } }) !== null;
    },
    mirrorSelection() {
      const open = selectTool.mirroring?.() === true;
      const changed = selectTool.mirrorMode?.(!open) === true;
      emit();
      return changed;
    },
    toggleAngles() {
      const ids = cornered(selectTool.selection());
      if (ids.length === 0) return false;
      const all = ids.every((id) => angleIds.has(id));
      for (const id of ids) {
        if (all) angleIds.delete(id);
        else angleIds.add(id);
      }
      emit();
      return true;
    },
    angleMarks() {
      const out: AngleMark[] = [];
      if (angleIds.size === 0) return out;
      for (const id of doc.elementIds(pageId)) {
        if (!angleIds.has(id)) continue;
        const v = doc.element(id);
        const pts = v === null ? null : cornersOf(v);
        if (pts !== null) for (const a of vertexAngles(pts)) out.push({ ...a, id });
      }
      return out;
    },
    centerMode() {
      const open = selectTool.centering?.() === true;
      const changed = selectTool.centerMode?.(!open) === true;
      requestScene();
      emit();
      return changed;
    },
    removeCenter() {
      if (centerOf() === null) return false;
      selectTool.setCenter?.(null);
      selectTool.centerMode?.(false);
      requestScene();
      emit();
      return true;
    },
    setKeepOriginal(on) {
      keepOriginal = on;
      emit();
    },
    setSelectionHidden(hidden) {
      const ids = selectedBlock();
      if (ids.length === 0) return false;
      return run({ type: "SetStyle", ids, patch: { opacity: hidden ? 0 : 100 } }) !== null;
    },
    restack,
    selectionWithMembers: () => carriedIds(doc, pageId, selectTool.selection()),
    arrange,
    nudge,
    bringToFront,
    sendToBack,
    reorder,
    makeChart() {
      const sel = selectTool.selection();
      const id = sel.length === 1 ? sel[0]! : "";
      const b = deps.charts !== undefined && doc.element(id)?.kind === "table" ? doc.bounds([id]) : null;
      if (b === null) return false;
      const page = doc.page(pageId);
      const spot = placeChart(b, page === null ? null : pageFrame(page), CHART_W, CHART_H);
      return runChart(deps.charts!.create(id, pageId, "barres", [spot.x, spot.y], spot.scale));
    },
    setChartType(type) {
      const chart = selectionChartOf(selectTool.selection());
      return chart !== null && runChart(deps.charts!.retype(chart.id, pageId, type));
    },
    select(ids) {
      engine.setTool("select");
      const present = new Set(doc.elementIds(pageId));
      selectTool.setSelection(ids.filter((id) => present.has(id)));
      requestScene();
      emit();
    },
    deleteElements(ids) {
      const list = [...ids];
      run({ type: "Delete", ids: list });
      lastDeleted = list;
      selectTool.setSelection([]);
      requestScene();
      emit();
    },
    insertFragment(src, dx, dy) {
      // Un texte ouvert est validé avant l'insertion : son étape précède celle de l'insertion (Annuler retire l'insertion).
      if (tool !== "select") leaveAll("tool");
      // OI68 (D31) : insertion et réglage des cadres arrivés (décalage, rang) en un lot, une étape d'annulation.
      const lot = writeLot((t) => {
        const before = doc.version();
        const inserted = doc.insertFragment(src, pageId, dx, dy);
        if (doc.version() !== before) t.steps += 1;
        const settled = settleInserted(doc, pageId, inserted.ids, t);
        return { change: settled === null ? inserted : mergeChanges(inserted, settled), ids: inserted.ids };
      });
      const change = lot?.change ?? null;
      if (lot === null || change === null || lot.ids.length === 0) return change;
      engine.setTool("select");
      selectTool.setSelection(withoutArrivedMembers(lot.ids));
      requestScene();
      emit();
      return change;
    },
    insertPages(src) {
      return commit(() => doc.insertPages(src, pageId), true);
    },
    undo: () => history("undo"),
    redo: () => history("redo"),
    pushSideStep,
    writeCover,
    setCoverGuard(g) {
      coverGuard = g;
    },
    setStrokeGuide(fn) {
      strokeGuide = fn;
    },
    guided: (pointerId) => guides.has(pointerId),
    commitTrace,
    traceStyle: () => ({ color: inkStyle().color, width: inkStyle().width }),
    traceBlocked,
    key(e) {
      if (pickDone !== null && e.key === "Escape") {
        settlePick(null);
        return true;
      }
      if (isCtrlKey(e)) {
        ctrlHeld = true;
        return false;
      }
      if (e.key === "Shift") {
        shiftHeld = true;
        return false;
      }
      if (e.key === "Alt") {
        altHeld = true;
        return false;
      }
      // OG71 (D31) : touches du Tracé avant l'espace de déplacement, l'ascenseur, les flèches et Suppr.
      if (tool === "trace" && traceTool.key(e)) return true;
      // OG73 (D14) : flèches, Espace et Échap du curseur de case du Pot, avant l'espace de déplacement.
      if (tool === "fill" && fillTool.key(e)) return true;
      // OG73 (D35) : flèches, Entrée, Maj+Entrée et Échap du Point, avant l'espace de déplacement.
      if (tool === "point" && pointTool.key(e)) return true;
      // OH47 (#11) : − et + du Polygone, puis Entrée (outil), avant l'espace de déplacement.
      if (tool === "polygon") {
        const d = polygonSidesKey(e);
        if (d !== null) {
          engine.setPolygon(stepSides(polygon, d));
          return true;
        }
        if (polygonTool.key(e)) return true;
      }
      // OH16 : Entrée de la Note (pose au centre de la vue, écriture ouverte), avant l'espace de déplacement.
      if (tool === "sticky-note" && noteTool.key(e)) return true;
      // OI68 (T4) : Entrée et Maj+Entrée du Cadre (A4 portrait, paysage), avant l'espace de déplacement.
      if (tool === "frame" && frameTool.key(e)) return true;
      // OH49 (#4) : Entrée de l'outil Solides (pose au centre de la vue), avant l'espace de déplacement.
      if (tool === "solids" && solidsTool.key(e)) return true;
      // OK25 (D16) : Entrée de l'outil Zone quadrillée (pose au centre de la vue), avant l'espace de déplacement.
      if (tool === "grid-zone" && gridZoneTool.key(e)) return true;
      // OH48 (#11, DA-1) : − et + de la sorte, puis les touches de l'outil Maths, avant l'espace de déplacement.
      if (isMathsTool(tool)) {
        const d = polygonSidesKey(e);
        if (d !== null) {
          engine.setMaths(MATHS_KINDS[tool].step(maths, d));
          return true;
        }
        if (mathsTool.key(e)) return true;
      }
      // OH48 (#15, DA-4) : flèches et Espace de l'outil Tableau, saisie fermée, avant l'espace de déplacement.
      // OK16 (M16) : Maj+F10 ou Menu sur la case active, saisie fermée : le tableau devient la sélection, puis la barre de
      // l'élément prend la même touche (« Diagramme » en tête) ; la touche n'est pas prise ici.
      if (tool === "table" && objectMenuKey(e)) {
        const cell = tableTool.cell();
        if (cell !== null) engine.select([cell.id]);
        return false;
      }
      if (tool === "table" && tableTool.key?.(e) === true) return true;
      // OG73 (D25) : flèches, Entrée et Échap du mode Axe, avant l'espace de déplacement et les flèches de la sélection.
      if (tool === "select" && selectTool.mirroring?.() === true && selectTool.mirrorKey?.(e) === true) return true;
      // OH47 (#22) : flèches, Entrée et Échap du mode centre, au même rang.
      if (tool === "select" && selectTool.centering?.() === true && selectTool.centerKey?.(e) === true) {
        requestScene();
        emit();
        return true;
      }
      if (isPanKey(e)) {
        spaceHeld = true;
        return true;
      }
      const ck = cellKey(e);
      // personnalisation-3 (H12) : la touche passe s'il n'y a rien à loger ou à sortir.
      if ((ck === "place" || ck === "unplace") && tool === "select" && (imageEdit === null || imageEdit.mode() === "idle") && selectTool.placeInCell?.(ck === "unplace") === true) return true;
      // personnalisation-3 (T7) : Alt+F en outil Tableau bascule « rétrécir » ; sans cellule active la touche passe.
      if (ck === "fit" && tool === "table" && tableTool.cell() !== null && (imageEdit === null || imageEdit.mode() === "idle")) {
        tableTool.act("fit-toggle");
        return true;
      }
      // personnalisation-3 (T9) : Alt+I en outil Tableau met l'image logée de la case active en fond.
      if (ck === "cell-image" && tool === "table" && tableTool.cell() !== null && (imageEdit === null || imageEdit.mode() === "idle")) {
        tableTool.act("cell-image");
        return true;
      }
      // personnalisation-3 (H12) : Alt+flèches en outil Tableau, case active ; sinon elles passent.
      const tk = tableKey(e);
      if (tk !== null && tool === "table" && tableTool.cell() !== null) {
        tableTool.act(tk);
        return true;
      }
      // OG33 (lot 2b, choix 10) : Alt+flèche, une forme seule choisie, va à l'objet relié dans cette direction ; pas pendant
      // le rognage ou la pipette, ni « Modifier les points » ; sans objet relié la touche passe.
      const nav = navKey(e);
      if (nav !== null && tool === "select" && lineEditor === null && textTool.editing() === null && (imageEdit === null || imageEdit.mode() === "idle")) {
        // C3 : une seule unité (un élément libre ou un groupe entier) ; depuis un groupe, le lien d'un de ses membres.
        const sel = selectTool.selection();
        const views = selectedViews();
        const next = sel.length > 0 && selectionUnits(sel, views).units === 1
          ? sel.map((id) => linkedNodeIn(doc, pageId, id, nav)).find((n) => n !== null && !sel.includes(n)) ?? null
          : null;
        if (next !== null) {
          selectTool.setSelection(expandToGroups([next], viewsOf(doc, doc.elementIds(pageId))));
          requestScene();
          emit();
          return true;
        }
      }
      // OH49 (#7) : solide choisi seul, hors rognage, pipette, texte et « Modifier les points » : flèches, + −, 0 avant le
      // déplacement (`nudgeKey`), le zoom et les lettres d'outil (`"0": "eraser"`).
      if (lineEditor === null && textTool.editing() === null && (imageEdit === null || imageEdit.mode() === "idle") && solidKey(e)) return true;
      const order = orderKey(e);
      if (order !== null) {
        // Lot 2 : Ctrl+↑ ↓ un rang, Ctrl+Maj+↑ ↓ extrémités ; pris seulement avec une sélection (sinon la touche passe).
        if (selectTool.selection().length === 0) return false;
        if (order === "front") bringToFront();
        else if (order === "back") sendToBack();
        else reorder(order);
        return true;
      }
      const edit = editAction(e);
      const action = keyAction(e);
      const imageBusy = imageEdit !== null && imageEdit.mode() !== "idle";
      // OH16 (S4) : Alt+Maj+F convertit en forme les traits choisis ; pris seulement avec une sélection (sinon la touche passe).
      if (toShapeKey(e) && e.repeat !== true && lineEditor === null && !imageBusy && textTool.editing() === null) {
        if (selectTool.selection().length === 0) return false;
        convertToShapes();
        return true;
      }
      if (!imageBusy && textTool.editing() === null && selectTool.selection().length > 0) {
        // Fusion OG12 × OG23 : Alt+Maj+flèche est à la fois l'objet relié d'OG12 (`linkedKey`) et Aligner d'OG23
        // (`arrangeKey`). Le geste contextuel d'OG12 prime dans son contexte : pendant une séance « Modifier les points »
        // (la touche va plus bas à l'éditeur, jamais à Aligner) et sur un seul rectangle ou une seule ellipse (le
        // contexte d'`addLinked`). Hors de ces contextes, Aligner (qui demande au moins deux unités).
        const linked = linkedKey(e);
        if (linked !== null && lineEditor === null && engine.addLinked(linked)) return true;
        // OG23 (déc. 24) : Alt+Maj+lettres et Maj+H, V, R ; flèches ; pris seulement avec une sélection (sinon la touche passe).
        const how = linked !== null && lineEditor !== null ? null : arrangeKey(e);
        if (how !== null) {
          arrange(how);
          return true;
        }
        // OG33 (lot 2b) : Alt+T / Alt+Maj+T, 15° ; pas pendant « Modifier les points ».
        const turn = lineEditor === null ? rotateKey(e) : null;
        if (turn !== null) {
          rotateSelection(turn);
          return true;
        }
        // Lot 2a (L8) : pendant « Modifier les points », les flèches ne déplacent pas la sélection entière.
        const step = lineEditor === null ? nudgeKey(e) : null;
        if (step !== null) {
          nudgeKeyStep(step);
          return true;
        }
      }
      if (imageEdit !== null && imageEdit.mode() !== "idle") {
        // C5 (I28) : pendant le rognage ou la pipette, Échap sort du mode, Suppr est pris sans effet, Entrée valide le
        // rognage, Ctrl+Z / Ctrl+Y sortent du mode sans écrire puis annulent ou rétablissent.
        if (edit === "escape") {
          imageEdit.cancelMode();
          return true;
        }
        if (edit === "delete" || objectKey(e) === "duplicate" || objectKey(e) === "link") return true;
        if (enterAction(e)) {
          if (imageEdit.mode() === "crop") imageEdit.finishCrop(true);
          return true;
        }
        if (action === "undo" || action === "redo") {
          // OJ83 : en mode pinceau, seul le trait en cours est abandonné ; le pinceau reste armé.
          if (imageEdit.mode() === "brush") imageEdit.brushAbort();
          else imageEdit.cancelMode();
          history(action);
          return true;
        }
      }
      if (orbit !== null && edit === "escape") {
        orbit.close();
        return true;
      }
      // OG12 T11 (n° 21 à 23, 28) : Ctrl+Entrée, puis Suppr et Échap de l'éditeur de points, Alt+Maj+flèche.
      if (lineEditKey(e)) {
        const sel = selectTool.selection();
        return sel.length === 1 && enterLineEdit(sel[0]!);
      }
      if (lineEditor !== null && edit === "delete") {
        lineEditor.removeSelected();
        return true;
      }
      if (lineEditor !== null && edit === "escape") {
        exitLineEdit();
        return true;
      }
      // OG33 (choix 9) : Entrée sur une forme seule choisie ouvre son texte ; OG90 : sur un texte seul, sa saisie (l'équivalent
      // clavier du double-clic).
      if (enterAction(e) && lineEditor === null && tool === "select" && !imageBusy) {
        const sel = selectTool.selection();
        // OI82 (D19) : une activité seule choisie se joue ; `play` faux : la touche suit son chemin d'avant.
        if (deps.play !== undefined && sel.length === 1 && selectionWebOf(sel)?.type === "activite" && deps.play(sel[0]!)) return true;
        if (sel.length === 1 && (enterTextEdit(sel[0]!) || editShapeText(sel[0]!) || openFrameName(sel[0]!))) return true;
        // OH48 (#15, DA-4) : Entrée sur un tableau seul choisi : outil Tableau, première case ombrée active, saisie fermée.
        if (sel.length === 1 && doc.element(sel[0]!)?.kind === "table") {
          const id = sel[0]!;
          engine.setTool("table");
          tableTool.activate?.(id);
          return true;
        }
      }
      const dir = linkedKey(e);
      if (dir !== null) return engine.addLinked(dir);
      // OG11 (DA-6, déc. 39) : Ctrl+D duplique ; toujours pris (preventDefault), comme Excalidraw : pas de favori du navigateur.
      if (objectKey(e) === "duplicate") {
        engine.duplicateSelection();
        return true;
      }
      // T18 (déc. 38, 39) : Ctrl+K ouvre l'éditeur de lien sur un seul élément ; aucun ou plusieurs : la touche passe.
      if (objectKey(e) === "link") return engine.editLink();
      if (edit !== null) {
        // T7 : avec l'outil Tableau, Suppr ou Retour arrière (saisie fermée) vide la cellule active ; sinon la sélection.
        if (edit === "delete" && tool === "table" && tableTool.clearCell()) return true;
        // PC18 : Échap avec l'outil Tableau (saisie fermée) retire d'abord la plage.
        if (edit === "escape" && tool === "table" && tableTool.clearRange()) return true;
        if (edit === "delete") return engine.deleteSelection();
        if (selectTool.selection().length === 0) return false;
        selectTool.setSelection([]);
        requestScene();
        emit();
        return true;
      }
      const picked = lineEditor === null ? (toolKey(e) ?? (noteKey(e) ? "sticky-note" : null)) : null;
      if (picked !== null && (imageEdit === null || imageEdit.mode() === "idle")) {
        engine.setTool(picked);
        // OG71 (D30) : choisi au clavier, le Tracé montre son curseur-nœud.
        if (picked === "trace") traceTool.showCursor();
        return true;
      }
      if (action === null) return false;
      // C3 (Z13, HZ1-2) : Ctrl+G et Ctrl+Maj+G sont pris même sans effet.
      if (action === "group") {
        group();
        return true;
      }
      if (action === "ungroup") {
        ungroup();
        return true;
      }
      // OT33 (C6) : ce qu'un rectangle tiré sur toute la page prendrait, cadres compris (`selectCtx`, OI68) ; page vide, image
      // en retouche ou présentation : rien, touche prise.
      if (action === "select-all") {
        const all = { x0: -1e12, y0: -1e12, x1: 1e12, y1: 1e12 };
        const ids = imageBusy || presenting !== null ? [] : keepWholeGroups(selectCtx.doc.idsInRect(pageId, all), viewsOf(doc, doc.elementIds(pageId)));
        if (ids.length > 0) {
          exitLineEdit();
          engine.select(ids);
        }
        return true;
      }
      history(action);
      return true;
    },
    keyUp(e) {
      if (isCtrlKey(e)) {
        ctrlHeld = false;
        return false;
      }
      if (e.key === "Shift") {
        shiftHeld = false;
        return false;
      }
      if (e.key === "Alt") {
        altHeld = false;
        return false;
      }
      if (e.key !== " " || !spaceHeld) return false;
      spaceHeld = false;
      return true;
    },
    releaseKeys() {
      spaceHeld = false;
      shiftHeld = false;
      altHeld = false;
      ctrlHeld = false;
      touchShift = false;
    },
    panHeld: () => spaceHeld,
    gesturesToTools: () => !(imageEdit !== null && imageEdit.mode() !== "idle") && orbit === null,
    setActing(t) {
      if (actingTimer !== null) clearTimeout(actingTimer);
      actingTimer = null;
      const show = (): void => {
        actingTimer = null;
        if (acting === t) return;
        acting = t;
        emit();
      };
      if (t === null) show();
      else actingTimer = setTimeout(show, ACTING_MS);
    },
    objectPinch: {
      yields(pointerId, at, late) {
        const g = owner.get(pointerId);
        grabbed = null;
        banded = false;
        // Sous le rideau, ou appui dont rien n'est encore décidé (badge d'un lien, à côté d'une orbite) : comme un doigt posé seul.
        if (g === undefined || !g.active()) return true;
        const h = selectTool.held?.() ?? null;
        if (h === null) return false; // rognage, « Modifier les points », solide que le doigt fait tourner
        if (h.kind === "band") {
          banded = h.moved;
          return true;
        }
        const b = h.kind === "object" ? selectCtx.doc.bounds(h.ids) : null;
        if (b === null) return false;
        const [x, y] = screenToWorld(camera, at[0], at[1]);
        const second: Pt = [x - h.by[0], y - h.by[1]];
        if (!nearBox(b, second, camera.zoom)) return false;
        // Objet tiré par sa poignée « Déplacer », hors de lui : le second doigt doit le toucher, sinon rien ne le tiendrait.
        const on = (p: Pt): boolean => h.ids.includes(selectCtx.doc.hitTest(pageId, p[0], p[1], SELECT_TOL_PX / camera.zoom) ?? "");
        if (h.moved && !on(h.from) && !on(second)) return false;
        if (h.moved) grabbed = { from: h.from, late };
        return true;
      },
      // Pipette, rognage, « Modifier les points », texte ou case en cours, zone sous le rideau : la page garde le geste.
      begin(a, b) {
        // Lus une fois : après un stylet, le premier doigt fait défiler et `yields` n'est pas appelé.
        const [hold, toPage] = tool === "select" ? [grabbed, banded] : [null, false];
        grabbed = null;
        banded = false;
        return !toPage && pickDone === null && lineEditor === null && (imageEdit === null || imageEdit.mode() === "idle") && textTool.editing() === null && !tableTool.typing() &&
        coverGuard?.(a[0], a[1]) !== true && coverGuard?.(b[0], b[1]) !== true && pinch.begin(a, b, hold);
      },
      move: (a, b) => pinch.move(a, b),
      end(commit) {
        // OT73 : avec la Sélection, l'objet manié est choisi, qu'il ait bougé ou non ; un geste abandonné ne choisit rien.
        const picks = commit && tool === "select" ? pinch.chosen() : [];
        if (picks.length > 0) {
          selectTool.setSelection(picks);
          selectTool.prune();
        }
        if (!pinch.end(commit) && picks.length > 0) emit();
      },
    },
    showPage(id) {
      if (id === pageId) return true;
      if (!doc.pageIds().includes(id)) return false;
      switchTo(id);
      emit();
      return true;
    },
    addPage(after = pageId) {
      const id = run({ type: "AddPage", after, mode: deps.pageMode?.() ?? "landscape" })?.pages[0];
      if (id === undefined) return false;
      return engine.showPage(id);
    },
    nextOrAdd() {
      return engine.nextPage() || (doc.pageIds().at(-1) === pageId && engine.addPage());
    },
    movePage(page, to) {
      return run({ type: "MovePage", page, to }) !== null;
    },
    duplicatePage(page = pageId) {
      const id = run({ type: "DuplicatePage", page })?.pages[0];
      if (id === undefined) return false;
      return engine.showPage(id);
    },
    setPageMode(mode) {
      const before = doc.page(pageId);
      if (run({ type: "SetPageMode", page: pageId, mode }) === null) return false;
      const after = doc.page(pageId);
      // comme PowerPoint : le changement de mode recadre la page ; mode inchangé, la vue reste où elle est
      if (before === null || after === null || before.mode !== after.mode || before.height !== after.height) engine.fitPage();
      return true;
    },
    removePage() {
      leaveAll("page"); // texte ouvert validé sur la page encore présente, sélection vidée
      fading.clear(); // OH12 (#21)
      return run({ type: "RemovePage", page: pageId }) !== null;
    },
    nextPage() {
      const ids = doc.pageIds();
      const next = ids[ids.indexOf(pageId) + 1];
      return next !== undefined && engine.showPage(next);
    },
    prevPage() {
      const ids = doc.pageIds();
      const i = ids.indexOf(pageId);
      const prev = i > 0 ? ids[i - 1] : undefined;
      return prev !== undefined && engine.showPage(prev);
    },
    pageScroll() {
      const s = scrollState();
      if (s === null) return null;
      const { min, max } = s.bounds;
      const span = viewH - s.top - SCROLL_BOTTOM;
      return { at: Math.min(1, Math.max(0, (max - camera.ty) / (max - min))), visible: Math.min(1, span / s.height), top: s.top, span };
    },
    scrollPageBy(dy) {
      const s = scrollState();
      return s !== null && scrollCamera(scrollTo(camera, camera.ty - dy, s.bounds));
    },
    scrollPageTo(at) {
      const s = scrollState();
      if (s === null || !Number.isFinite(at)) return false;
      const { min, max } = s.bounds;
      return scrollCamera({ ...camera, ty: max - Math.min(1, Math.max(0, at)) * (max - min) });
    },
    topChanged() {
      knownTop = null;
      if (!(viewW > 0 && viewH > 0)) return false;
      const top = fitTop();
      // Pages quittées encore ajustées : leur caméra gardée suit (elles se montreront sous le nouveau haut).
      for (const [id, saved] of cameras) {
        if (id === pageId) continue;
        const next = followTop(id, saved, top);
        if (next !== null) cameras.set(id, next);
      }
      const next = followTop(pageId, camera, top);
      if (next === null) return false;
      if (shownFit !== null && sameCamera(camera, shownFit)) shownFit = next;
      setCamera(next);
      requestScene();
      return true;
    },
    slideFrames: () => slideFrames(doc, pageId),
    fitBounds(rect) {
      if (viewW > 0 && viewH > 0) {
        setCamera(fitFrame(viewW, viewH, rect, fitTop()));
        shownFit = camera;
      }
      requestScene();
    },
    presentFrame(on, id) {
      presenting = on ? id : null;
      requestScene();
    },
    fitPage(whole = false) {
      if (viewW > 0 && viewH > 0) {
        setCamera(fit(viewW, viewH, whole));
        setFit(pageId, camera);
        shownFit = camera;
      }
      requestScene();
    },
    toggleFit() {
      const view = doc.page(pageId);
      const fitted = fits.get(pageId)?.camera;
      const whole = view !== null && isWhole(pageLayoutOf(view));
      if (whole) {
        const was = wide;
        wide = !wide && fitted !== undefined && sameCamera(camera, fitted);
        // Pages quittées encore ajustées : elles se remontreront dans le même cadrage.
        for (const [id, saved] of [...cameras]) {
          const f = fits.get(id);
          const v = doc.page(id);
          if (id === pageId || f === undefined || v === null || !isWhole(pageLayoutOf(v))) continue;
          // Défiler est l'usage normal de la pleine largeur : seul un zoom ou un décalage de côté est un cadrage choisi à la main.
          if (was ? saved.zoom !== f.camera.zoom || saved.tx !== f.camera.tx : !sameCamera(saved, f.camera)) continue;
          cameras.delete(id);
          fits.delete(id);
        }
      }
      engine.fitPage();
    },
    viewUntouched: () => shownFit !== null && sameCamera(camera, shownFit),
    redraw() {
      // OJ81 : demandé hors du document (bitmap, tuile, média) : jamais la peinture d'un trait seul.
      renderer.repaint?.();
      requestScene();
      for (const cb of redrawListeners) cb();
    },
    redrawMedia() {
      if (renderer.repaintMedia) renderer.repaintMedia();
      else renderer.repaint?.();
      requestScene();
      for (const cb of redrawListeners) cb();
    },
    onWrite(cb) {
      writeListeners.add(cb);
      return () => {
        writeListeners.delete(cb);
      };
    },
    onRedraw(cb) {
      redrawListeners.add(cb);
      return () => {
        redrawListeners.delete(cb);
      };
    },
    previewGrid(grid) {
      previewing = true;
      renderer.setGridPreview({ page: pageId, grid });
      requestScene();
    },
    endGridPreview() {
      if (!previewing) return;
      stopPreview();
      requestScene();
    },
    gridTooFine(grid) {
      if (grid === null) return false;
      // Seuils de l'écran (`grid-cache.ts`) ; le saut ne dépend que du pas : un carré d'une unité suffit.
      const lines = doc.gridLinesOf(pageId, grid, { x0: 0, y0: 0, x1: 1, y1: 1 }, MIN_GRID_PX / camera.zoom, MIN_DOT_PX / camera.zoom);
      return (lines?.skipped?.length ?? 0) > 0;
    },
    toggleMagnet() {
      // OT37 : page sans grille : une grille cachée, au pas par défaut, qui aimante ; montrer la grille est un autre choix.
      const grid = doc.page(pageId)?.grid ?? null;
      return run({ type: "SetGrid", page: pageId, grid: grid === null ? HIDDEN_MAGNET_GRID : { ...grid, snap: !grid.snap } }) !== null;
    },
    editImage(id) {
      if (doc.element(id)?.kind !== "image" || !doc.elementIds(pageId).includes(id)) return null;
      orbit?.close();
      imageEdit?.close();
      const session = createImageEdit({
        ctx,
        id,
        // Aperçu tenu par le rendu, hors du calque : la scène est à repeindre.
        setPreview: (p) => {
          renderer.setImagePreview(p);
          sceneDirty = true;
        },
        colorAt: (asset, x, y) => deps.images?.colorAt(asset, x, y) ?? null,
        thumbnail: (asset, size) => deps.images?.thumbnail?.(asset, size) ?? null,
        closed: () => {
          deps.images?.dropPreview?.(id); // m4 : l'emplacement d'aperçu de l'image est jeté avec la séance
          if (imageEdit === session) imageEdit = null;
        },
      });
      imageEdit = session;
      return session;
    },
    orbitModel(id, opts) {
      if (!doc.elementIds(pageId).includes(id)) return null;
      // OH49 (#5) : glisser relâché avant l'ouverture : l'orbite n'a plus de raison d'être (la session libère le modèle).
      if (abandonedTurn === id && pendingTurn === null) {
        abandonedTurn = null;
        return null;
      }
      imageEdit?.close();
      orbit?.close();
      const session = createModelOrbit({
        id,
        view: opts.view,
        onView: (v) => {
          opts.onView(v);
          requestScene();
        },
        onCommit: (v) => opts.onCommit(v),
        grab: (first) => {
          const grab = opts.grab;
          const e = doc.element(id);
          const inv = e !== null && e.kind === "model3d" ? invertMatrix(e.transform) : null;
          if (grab === undefined || e === null || e.kind !== "model3d" || inv === null) return null;
          const [wx, wy] = screenToWorld(camera, first.x, first.y);
          const [lx, ly] = applyMatrix(inv, wx, wy);
          const { w, h } = e.model3d;
          const at = { x: lx / w, y: ly / h };
          if (!(at.x >= 0 && at.x <= 1 && at.y >= 0 && at.y <= 1)) return null;
          const drag = grab(at);
          if (drag === null) return null;
          return {
            move(_fx, _fy, px, py) {
              // écran → page (zoom) → boîte de l'objet (matrice inverse, partie linéaire) → pixels du repère de l'élément (échelles
              // comprises, rotation retirée) : le rendu du solide est celui de la boîte, hauteur `h·sy` px ; la rotation de la pièce lit ces pixels.
              const [ma, mb, mc, md] = e.transform;
              const sx = Math.hypot(ma, mb), sy = Math.hypot(mc, md);
              const dx = px / camera.zoom, dy = py / camera.zoom;
              const ldx = inv[0] * dx + inv[2] * dy, ldy = inv[1] * dx + inv[3] * dy;
              const ex = ldx * sx * camera.zoom, ey = ldy * sy * camera.zoom;
              const high = h * sy * camera.zoom;
              drag.move(high > 0 ? ex / high : 0, high > 0 ? ey / high : 0, ex, ey);
              requestScene();
            },
            commit: () => drag.commit(),
            cancel: () => drag.cancel(),
          };
        },
        closed: () => {
          if (orbit === session) orbit = null;
          opts.closed?.();
          requestScene();
        },
      });
      orbit = session;
      // OH49 (#5) : un glisser sur ce solide attendait l'orbite : ses points sont rejoués.
      const turn = pendingTurn;
      if (turn !== null && turn.id === id) {
        pendingTurn = null;
        turn.open(session);
      }
      return session;
    },
    report(message) {
      error = message;
      emit();
    },
    setFillColor(c) {
      if (c !== null && (typeof c !== "string" || !validColor(c))) return;
      fillColor = c;
      emit();
    },
    placeA4(o) {
      // Essai navigateur : le A4 tient dans la vue (`a4FitSize`) ; vue encore inconnue : taille réelle sur la page.
      const [w, h] = viewW > 0 && viewH > 0 ? a4FitSize(o, viewW / camera.zoom, viewH / camera.zoom) : a4Size(doc.page(pageId), o);
      const c = ctx.viewCenter?.() ?? [0, 0];
      const rect = placeRect(w, h, c, slideFrames(doc, pageId));
      const id = ctx.addFrame?.(o, rect) ?? null;
      if (id === null) return null;
      selectTool.setSelection([id]);
      requestScene();
      emit();
      return id;
    },
    setPolygon(o) {
      polygon = { sides: clampSides(o.sides), triangle: o.triangle };
      emit();
    },
    setMaths(o) {
      maths = normalizeMaths(o);
      emit();
    },
    setSolidKind(k) {
      if (!SOLID_KINDS.includes(k) || k === solidKind) return;
      solidKind = k;
      emit();
    },
    solidKind: () => solidKind,
    setZoneTemplate(id) {
      if (id === zoneTemplate || !ZONE_TEMPLATES.some((t) => t.id === id)) return;
      zoneTemplate = id;
      emit();
    },
    refresh() {
      emit();
    },
    tableShadeAll(open) {
      const sel = selectTool.selection();
      const e = sel.length === 1 ? doc.element(sel[0]!) : null;
      if (e?.kind !== "table" || e.table.rows.length === 0 || e.table.cols.length === 0) return false;
      const t = e.table;
      const from = { row: t.rows[0]!.id, col: t.cols[0]!.id };
      const to = { row: t.rows[t.rows.length - 1]!.id, col: t.cols[t.cols.length - 1]!.id };
      return run({ type: "SetTableLook", id: e.id, from, to, look: { key: "open", value: open } }) !== null;
    },
    breakBlocks() {
      const sel = [...selectTool.selection()];
      const cmds = breakPlan(doc, sel);
      if (cmds === null || runAll(cmds) === null) return false;
      selectTool.setSelection(sel.filter((id) => doc.element(id) !== null));
      requestScene();
      emit();
      return true;
    },
    groupBlocks() {
      const plan = groupPlan(doc, [...selectTool.selection()]);
      if (plan === null || runAll(plan.cmds) === null) return false;
      selectTool.setSelection([...plan.ids]);
      requestScene();
      emit();
      return true;
    },
    setElastic(c) {
      elastic = c;
      emit();
    },
    setEraserWhole(on) {
      if (eraserWhole === on) return;
      eraserWhole = on;
      emit();
    },
    setFillTolerance(t) {
      if (typeof t !== "number" || !Number.isFinite(t)) return;
      fillTolerance = Math.min(100, Math.max(0, Math.round(t)));
      emit();
    },
    setPenStyle(s) {
      if (typeof s.color !== "string" || s.color === "" || !Number.isFinite(s.width) || !(s.width > 0)) return;
      setItem({ color: s.color, width: s.width }, false);
    },
    setItemStyle(p) {
      setItem(p, true);
    },
    pickColor() {
      settlePick(null);
      return new Promise<string | null>((resolve) => {
        pickDone = resolve;
        emit();
      });
    },
    cancelPick() {
      settlePick(null);
    },
    editLink() {
      const sel = selectTool.selection();
      const id = sel.length === 1 ? sel[0] : undefined;
      if (id === undefined) return false;
      linkEditing = id;
      emit();
      return true;
    },
    setLink(url) {
      const sel = selectTool.selection();
      const id = sel.length === 1 ? sel[0] : undefined;
      if (id === undefined) return false;
      // Lien inchangé (vide sur un élément sans lien) : aucune étape vide dans l'historique.
      if ((doc.element(id)?.look?.link ?? null) !== url && run({ type: "SetStyle", ids: [id], patch: { link: url } }) === null) return false;
      linkEditing = null;
      emit();
      return true;
    },
    closeLink() {
      if (linkEditing === null) return;
      linkEditing = null;
      emit();
    },
    wrapInFrame,
    unwrapFromFrame,
    openFrameName,
    renameFrame(id, label) {
      const f = slideFrames(doc, pageId).find((x) => x.id === id);
      if (f === undefined) return false;
      const clean = label.replace(/\r\n|\r|\n/g, " ");
      if (clean !== (f.name ?? "") && run({ type: "SetShapeLabel", id, label: clean }) === null) return false;
      frameNaming = null;
      emit();
      return true;
    },
    closeFrameName() {
      if (frameNaming === null) return;
      frameNaming = null;
      emit();
    },
    editLinePoints() {
      const sel = selectTool.selection();
      return sel.length === 1 && enterLineEdit(sel[0]!);
    },
    removeLinePoints() {
      return lineEditor?.removeSelected() ?? false;
    },
    exitLineEdit,
    addLinked(dir) {
      const sel = selectTool.selection();
      const id = sel.length === 1 ? sel[0]! : null;
      const v = id === null ? null : doc.element(id);
      if (id === null || v?.kind !== "shape" || !isBoxShape(v.shape.shape)) return false;
      const change = run({ type: "AddLinked", id, dir });
      if (change === null) return false;
      const copy = linkedCopy(doc, change.ids, id);
      if (copy !== null) selectTool.setSelection([copy]);
      requestScene();
      emit();
      return true;
    },
    setTouchModifier(held) {
      touchShift = held;
    },
    hover(x, y) {
      if (tool === "hand") return;
      const t = tools[tool];
      if (t.hover === undefined) return;
      t.hover(x, y);
      loop.start();
    },
    itemStyle: () => item,
    adoptItemStyle(s) {
      const changed = (Object.keys(s) as (keyof ItemStyle)[]).some((k) => s[k] !== item[k]);
      item = s;
      if (changed) emit();
    },
    onItemStyle(cb) {
      itemListeners.add(cb);
      return () => {
        itemListeners.delete(cb);
      };
    },
    tableAction(a) {
      tableTool.act(a);
    },
    tableLook(l) {
      tableTool.look(l);
    },
    textStyle,
    tableFill(fill) {
      tableTool.fill(fill);
    },
    textFormat(a) {
      if (tool === "text") textTool.format(a);
      else if (tool === "table") tableTool.format(a);
    },
    checkpoint: () => textTool.checkpoint() || tableTool.checkpoint(),
    onCamera(cb) {
      cameraListeners.add(cb);
      return () => {
        cameraListeners.delete(cb);
      };
    },
    paintMagnified(ctx, rect, scale) {
      if (renderer.paintView === undefined) return false;
      const view = doc.page(pageId);
      const wx = (x: number): number => (x - camera.tx) / camera.zoom;
      const wy = (y: number): number => (y - camera.ty) / camera.zoom;
      renderer.paintView(
        ctx,
        {
          id: pageId,
          elementIds: doc.elementIds(pageId),
          background: view?.background ?? PAGE_BACKGROUND,
          backdrop: view?.backdrop ?? null,
          grid: view?.grid ?? null,
          ...(view === null ? {} : { width: view.width, height: view.height, mode: view.mode }),
        },
        { x0: wx(rect.x0), y0: wy(rect.y0), x1: wx(rect.x1), y1: wy(rect.y1) },
        scale * camera.zoom,
      );
      return true;
    },
    wheel(e) {
      if (e.ctrlKey) {
        view.zoomAt(e.x, e.y, Math.exp(-e.deltaY * WHEEL_ZOOM_SPEED));
        return;
      }
      // OG24 : en portrait, la molette défile la page, bornée comme l'ascenseur ; le glisser à deux doigts reste libre.
      const s = scrollState();
      if (s === null) view.panBy(-e.deltaX, -e.deltaY);
      else scrollCamera(scrollTo(panCamera(camera, -e.deltaX, 0), camera.ty - e.deltaY, s.bounds));
    },
    resize(width, height, dpr) {
      renderer.resize(width, height, dpr);
      viewW = width;
      viewH = height;
      knownTop = null;
      if (width > 0 && height > 0) {
        if (!fits.has(pageId)) {
          setCamera(fit(width, height));
          setFit(pageId, camera);
        } else {
          // OT35 : une page encore ajustée le reste dans la nouvelle vue.
          const view = doc.page(pageId);
          const was = fits.get(pageId)!.camera;
          // OT57 : une page défilée en pleine largeur suit aussi, le même endroit en haut ; zoomée ou décalée à la main, elle reste.
          if (wide && view !== null && isWhole(pageLayoutOf(view)) && camera.zoom === was.zoom && camera.tx === was.tx) {
            const down = (camera.ty - was.ty) / was.zoom;
            engine.fitPage();
            const s = down === 0 ? null : scrollState();
            if (s !== null) scrollCamera(scrollTo(camera, camera.ty + down * camera.zoom, s.bounds));
          }
          else engine.topChanged();
        }
      }
      requestScene();
    },
    camera: () => camera,
    state: currentState,
    onState(cb) {
      stateListeners.add(cb);
      return () => {
        stateListeners.delete(cb);
      };
    },
    inContact: () => owner.size > 0,
    onContactEnd(cb) {
      contactEnds.add(cb);
      return () => {
        contactEnds.delete(cb);
      };
    },
    onLiveDrawn(cb) {
      drawnListeners.add(cb);
      return () => {
        drawnListeners.delete(cb);
      };
    },
    frameDurations: () => loop.durations(),
    clearFading() {
      clearFading();
      requestScene(); // une image de plus : la couche vive se vide
    },
    dispose() {
      for (const off of unsubscribe) off?.();
      if (actingTimer !== null) clearTimeout(actingTimer);
      settlePick(null);
      redrawListeners.clear();
      clearFading();
      lineEditor = null;
      imageEdit?.close();
      orbit?.close();
      closeAll("abort");
      loop.stop();
      stateListeners.clear();
      writeListeners.clear();
      drawnListeners.clear();
      cameraListeners.clear();
      itemListeners.clear();
    },
  };
  return engine;
}
