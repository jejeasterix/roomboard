import type { ChartType } from "../charts/chart-file";
import { TABLE_MAX_LINES } from "../core/api";
import type { CoverFlags } from "../app/cover-host";
import type { InkFade, ItemStyle } from "../engine/item-style";
import type { FormatState } from "../engine/rich-edit";
import { rangeSize, type Range, type TableCellState } from "../engine/table-geom";
import { ANNOTATION_MAIN_ACTIONS, ANNOTATION_REMOTE_ACTIONS, TOOL_TABLE, type ToolItem } from "../toolbar";

/** C11a : état de l'annotation vu par la barre de la fenêtre principale. */
export interface AnnotationView {
  readonly active: boolean;
  readonly pointer: "draw" | "mouse";
  readonly screens: number;
  /** C11b (P16) : bureau figé ; absent : faux. */
  readonly frozen?: boolean;
  /** C11b (P18) : bureau vivant offert ; faux : « Recapturer le bureau » ; absent : vrai. */
  readonly live?: boolean;
  /** C11b (P6) : cible de « Envoyer au tableau » ; "new" grise « Envoyer dans un nouvel onglet ». */
  readonly sendTarget?: "origin" | "new";
}

export interface ToolbarView {
  /** OH13 (#31) : outils de la couche posés ; absent : aucun. */
  readonly covers?: CoverFlags;
  readonly tool: string;
  /** OT73 : outil qui agit le temps d'un geste : son bouton est allumé à la place de celui de `tool` ; absent ou null : aucun. */
  readonly acting?: string | null;
  readonly canUndo: boolean;
  readonly canRedo: boolean;
  readonly pageIndex: number;
  readonly pageCount: number;
  /** Objets de la page montrée ; absent : inconnu (« Effacer la page » reste actif). */
  readonly elementCount?: number;
  /** OJ85 (déc. 4) : gomme « objet entier » ; absent : partie. */
  readonly eraserWhole?: boolean;
  /** T8 : mode lu et disposition de la page montrée ; absents : page paysage. */
  readonly pageMode?: "page" | "infinite";
  readonly pageLayout?: "landscape" | "portrait" | "four-three" | "infinite";
  /** personnalisation-1a (décision 25) : barre latérale des pages ouverte ; absent : fermée. */
  readonly sidebarOpen?: boolean;
  /** Cellule active de l'outil Tableau (C10a) ; absente ou null : aucune (PC9). */
  readonly tableCell?: TableCellState | null;
  /** État de la barre de format (C7b, R15) ; absent ou null : aucune séance de saisie (boutons grisés). */
  readonly textFormat?: FormatState | null;
  /** C3 (Z13) : identifiants des objets sélectionnés ; absent : aucune sélection. */
  readonly selection?: readonly string[];
  /** C3 (Z13) : nombre d'unités de sélection (un groupe compte pour une) ; absent : 0. */
  readonly selectionUnits?: number;
  /** C3 (Z13) : la sélection contient au moins un groupe ; absent : non. */
  readonly selectionGrouped?: boolean;
  /** C3 (Z13) : le presse-papiers interne porte quelque chose à coller ; absent : non. */
  readonly canPaste?: boolean;
  /** C5 (I25) : id de l'image sélectionnée seule ; absent ou null : aucune (bouton « Image » grisé). */
  readonly selectionImage?: string | null;
  /** OI69 : la sélection seule est un élément web (page ou bloc de code) ; absent ou null : non. */
  readonly selectionWeb?: { readonly id: string; readonly type: "page" | "code" | "activite"; readonly trusted: boolean; readonly modele?: string } | null;
  /** OK16 (M16) : tableau choisi seul (« Diagramme ») ; diagramme choisi seul et son type (« Barres », « Camembert »). */
  readonly selectionTable?: string | null;
  readonly selectionChart?: { readonly id: string; readonly type: ChartType } | null;
  /** OG73 (D24, D26, D23) : « Symétrique » permis ; « Cacher » permis ; tout est caché (« Montrer ») ; mode Axe ouvert. */
  readonly mirrorable?: boolean;
  readonly hideable?: boolean;
  /** OI68 (T7) : un cadre seul est choisi (Renommer) ; des objets sont à mettre dans un cadre ; l'un est dans un cadre. */
  readonly frameSelected?: boolean;
  readonly canWrap?: boolean;
  readonly inFrame?: boolean;
  readonly selectionHidden?: boolean;
  /** OI77 (D16) : la page montrée porte un cache de lecture : "shown" = l'image d'origine est cachée, "hidden" = elle est montrée ; absent ou null : pas de cache. */
  readonly sourceCover?: "shown" | "hidden" | null;
  readonly mirroring?: boolean;
  /** OH47 (#2, #19, #22, #27) : un élément choisi a des sommets ; ses angles sont montrés ; un centre est posé ; mode centre ouvert ; « Garder la figure de départ » allumé. */
  readonly angleable?: boolean;
  readonly anglesShown?: boolean;
  readonly centerPosed?: boolean;
  readonly centering?: boolean;
  readonly keepOriginal?: boolean;
  /** OH16 (S4) : la sélection n'a que des traits et au moins un est reconnu (« Convertir en forme »). */
  readonly toShape?: boolean;
  /** OH48 (#14) : un tableau seul choisi a une case ombrée ouverte (« Tout cacher ») ; fermée (« Tout montrer »). */
  readonly cellsToHide?: boolean;
  readonly cellsToShow?: boolean;
  /** OH48 (#32) : « Casser » permis ; « Faire une dizaine » (ten) ou « Faire une centaine » (hundred), null sinon. */
  readonly blocksBreak?: boolean;
  readonly blocksGroup?: "ten" | "hundred" | null;
  /** C6b (B10) : tolérance du pot sur une image, 0 à 100 ; absente : 5 (défaut du moteur). */
  readonly fillTolerance?: number;
  /** C11a (P6, P8, P15) : absent (tests, coque sans annotation) : tableau. */
  readonly annotation?: AnnotationView;
  /** OG69 (G4, G5) : aimant de la grille de la page montrée ; absent : page sans grille. */
  readonly magnet?: boolean;
  /** OT37 : grille de la page visible ; absent : page sans grille, ou grille cachée. */
  readonly gridShown?: boolean;
  /** OT37 : une barre du profil porte « Aimant » : la rangée des formes ne le répète pas. */
  readonly magnetInBar?: boolean;
  /** OH12 (#22) : effacement de l'encre en cours ; absent : l'encre dure. */
  readonly inkFade?: InkFade;
  /** OH12 (O4) : présentation en cours ; absent : non. */
  readonly presenting?: boolean;
  /** OT35 : style courant (choix entourés de la rangée du Stylo) ; absent (annotation du bureau) : ni marque, ni épaisseurs, ni surligneur. */
  readonly itemStyle?: ItemStyle;
  /** OT35 : élastique du Tracé (sa couleur remplace celle de la rangée) ; absent ou null : aucun. */
  readonly elastic?: string | null;
  /** OT35 (S3) : la barre a son propre bouton Surligneur : le Stylo garde alors son nom et son icône. */
  readonly markerInBar?: boolean;
  /** OT35 (S4) : barre d'outils en bas. */
  readonly barLow?: boolean;
}
/** Compteur « 2 / 5 » de la barre d'outils (action `page-number`). */
export const pagesLabel = (v: { readonly pageIndex: number; readonly pageCount: number }): string => `${v.pageIndex + 1} / ${v.pageCount}`;

export interface ItemState { readonly pressed: boolean | null; readonly disabled: boolean; readonly label: string; readonly icon?: string }

const cells = (r: Range | null | undefined): number => (r ? rangeSize(r) : 0);
/** Étendue réelle de « − Ligne » / « − Colonne » (F5, F6) : la plage, sinon la zone, sinon la cellule active. */
const extent = (c: TableCellState): Range => c.range ?? c.zone ?? { r0: c.row, c0: c.col, r1: c.row, c1: c.col };
const spanRows = (c: TableCellState): number => extent(c).r1 - extent(c).r0 + 1;
const spanCols = (c: TableCellState): number => extent(c).c1 - extent(c).c0 + 1;

/** Ce que l'état publié change d'une action ; une action absente de la table garde l'état neutre. */
export const ACTION_STATE: Readonly<Record<string, (v: ToolbarView) => Partial<ItemState>>> = {
  "desktop-annotation": (v) => {
    const on = v.annotation?.active === true;
    return { pressed: on, label: on ? "Quitter l'annotation" : "Annotation du bureau" };
  },
  "annotation-pointer": (v) => {
    const mouse = v.annotation?.pointer === "mouse";
    // design-l1 (L1-3, H5) : l'icône suit le libellé ; `pen-line` reste distinct de l'outil Stylo `pen`.
    return { pressed: null, label: mouse ? "Dessin" : "Souris", icon: mouse ? "pen-line" : "pointer", disabled: v.annotation?.active !== true };
  },
  "annotation-screen": (v) => ({ disabled: v.annotation?.active !== true || v.annotation.screens <= 1 }),
  "annotation-freeze": (v) => {
    const a = v.annotation;
    const disabled = a?.active !== true;
    if (a?.live === false) return { pressed: null, label: "Recapturer le bureau", icon: "reset", disabled };
    const frozen = a?.frozen === true;
    return { pressed: frozen, label: frozen ? "Bureau vivant" : "Figer le bureau", disabled };
  },
  "annotation-send": (v) => ({ disabled: v.annotation?.active !== true }),
  "annotation-send-new": (v) => ({ disabled: v.annotation?.active !== true || v.annotation.sendTarget === "new" }),
  undo: (v) => ({ disabled: !v.canUndo }),
  redo: (v) => ({ disabled: !v.canRedo }),
  "page-prev": (v) => ({ disabled: v.pageIndex <= 0 }),
  // Décision 27 : Suivante n'est jamais grisée ; sur la dernière page, elle ajoute une page.
  "page-next": (v) => ({ disabled: false, ...(v.pageIndex >= v.pageCount - 1 ? { label: "Nouvelle page" } : {}) }),
  "page-duplicate": () => ({ disabled: false }),
  "page-number": (v) => ({ pressed: v.sidebarOpen === true }),
  "grid-toggle": (v) => ({ pressed: v.gridShown === true }),
  magnet: (v) => ({ pressed: v.magnet === true }),
  "bar-low": (v) => (v.barLow === true ? { label: "Barre en haut", icon: "dock-top" } : {}),
  "page-remove": (v) => ({ disabled: v.pageCount <= 1 }),
  "page-clear": (v) => ({ disabled: v.elementCount === 0 }),
  "table-row-insert": (v) => ({ disabled: !v.tableCell || v.tableCell.rows >= TABLE_MAX_LINES }),
  "table-col-insert": (v) => ({ disabled: !v.tableCell || v.tableCell.cols >= TABLE_MAX_LINES }),
  // Toutes les lignes (resp. colonnes) couvertes : `removeLines` ne ferait rien.
  "table-row-remove": (v) => ({ disabled: !v.tableCell || spanRows(v.tableCell) >= v.tableCell.rows }),
  "table-col-remove": (v) => ({ disabled: !v.tableCell || spanCols(v.tableCell) >= v.tableCell.cols }),
  "table-uniform": (v) => ({ disabled: !v.tableCell }),
  "table-merge": (v) => ({ disabled: cells(v.tableCell?.range) < 2 }),
  "table-split": (v) => ({ disabled: v.tableCell?.merged !== true || cells(v.tableCell.range) > 0 }),
  "table-shade": (v) => ({ disabled: !v.tableCell }),
  "table-header": (v) => ({ disabled: !v.tableCell, pressed: v.tableCell?.header === true }),
  "table-unshade": (v) => ({ disabled: v.tableCell?.shaded !== true }),
  // OH12 : Présenter enfoncé pendant la présentation (grisé en annotation par offInAnnotation, #34).
  present: (v) => ({ pressed: v.presenting === true }),
  // OH13 (#31) : vignette appuyée quand l'outil est posé.
  curtain: (v) => ({ pressed: v.covers?.curtain === true }),
  spotlight: (v) => ({ pressed: v.covers?.spotlight === true }),
  magnifier: (v) => ({ pressed: v.covers?.magnifier === true }),
  "ephemeral-pen": (v) => ({ pressed: litTool(v) === "pen" && inkFading(v) }),
};

/** OT73 : outil dont le bouton est allumé. */
const litTool = (v: ToolbarView): string => v.acting ?? v.tool;

function inkFading(v: ToolbarView): boolean {
  return v.inkFade !== undefined && v.inkFade !== "off";
}

type Rule = (item: ToolItem, v: ToolbarView) => Partial<ItemState>;

const BY_KIND: Readonly<Record<ToolItem["kind"], Rule>> = {
  tool: (item, v) => {
    const entry = item.tool !== undefined && Object.hasOwn(TOOL_TABLE, item.tool) ? TOOL_TABLE[item.tool] : undefined;
    // OT35 (S3) : le surligneur, choisi dans la rangée du Stylo, se montre à la place du Stylo ; y toucher rend le Stylo.
    if (item.tool === "pen" && v.tool === "highlighter" && v.markerInBar !== true) return { pressed: litTool(v) === v.tool, label: "Surligneur", icon: "highlighter" };
    const pressed = entry !== undefined && litTool(v) === entry.choice;
    // OH12 (#22) : l'encre qui s'efface se voit sur le bouton Stylo (nom et icône).
    const fading = item.tool === "pen" && inkFading(v);
    return fading ? { pressed, label: "Stylo éphémère", icon: "pen-fade" } : { pressed };
  },
  action: (item, v) => {
    const rule = item.action !== undefined && Object.hasOwn(ACTION_STATE, item.action) ? ACTION_STATE[item.action] : undefined;
    return rule ? rule(v) : {};
  },
  dropzone: () => ({}),
  separator: () => ({}),
};

/** C11a (P20) : en annotation, une action ni transmise à `annotate` ni propre à la fenêtre principale est grisée. */
const offInAnnotation = (item: ToolItem, v: ToolbarView): boolean =>
  v.annotation?.active === true &&
  item.kind === "action" &&
  !ANNOTATION_REMOTE_ACTIONS.has(item.action ?? "") &&
  !ANNOTATION_MAIN_ACTIONS.has(item.action ?? "");

export function itemState(item: ToolItem, v: ToolbarView): ItemState {
  const st: ItemState = { pressed: null, disabled: false, label: item.label, ...BY_KIND[item.kind](item, v) };
  return offInAnnotation(item, v) ? { ...st, disabled: true } : st;
}
