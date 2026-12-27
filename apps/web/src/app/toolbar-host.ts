import type { ToastMessage } from "../ui/toast";
import type { TimeTab } from "../time/time-tab";
import type { FormatAction } from "../engine/rich-edit";
import type { ItemStyle } from "../engine/item-style";
import type { Engine } from "../engine/engine";
import type { DroppedFile, Point } from "../platform/files";
import type { FileCommand } from "../platform/controller";
import type { AnnotationControl, PointerMode, SendTarget } from "../platform/annotation-port";
import type { InstrumentKind } from "../instruments/model";
import type { ChanceKind } from "../chance/session";
import type { CoverKind } from "./cover-host";
import { messageOf } from "../platform/controller";
import { fillChoices, isKnownTool, presetsOf, TOOL_TABLE, type Profile, type StartMode } from "../toolbar";

export type SelectionAction = "group" | "ungroup" | "copy" | "paste" | "export" | "duplicate" | "delete" | "mirror" | "hide" | "angles" | "rotation-center" | "keep-original" | "to-shape" | "remove-center" | "hide-cells" | "show-cells" | "break-blocks" | "group-blocks" | "edit-block" | "edit-activity" | "open-page" | "web-card-image" | "chart" | "chart-bars" | "chart-pie";

/** U15 : ce que la barre sait du reste ; implémentation locale par appels directs. */
export interface ToolbarHost {
  setTool(tool: string, preset?: string): void;
  runAction(id: string): void;
  dropFiles(files: readonly DroppedFile[], at?: Point | null): void;
  setMode(mode: StartMode): void;
  /** Pastille de remplissage de la rangée du tableau (C10a, T12) ; null retire. */
  tableFill(fill: string | null): void;
  /** « Aucune » de la rangée du pot (C6a, PC6) : null retire ; ne change ni l'outil ni le stylo. */
  fillColor(color: string | null): void;
  /** Curseur de tolérance de la rangée du pot (C6b, B10) : relayé au moteur ; ne change pas l'outil. */
  fillTolerance(t: number): void;
  /** Bouton de la rangée Format (C7b, R13) : relayé au moteur, puis à l'outil actif. */
  textFormat(a: FormatAction): void;
  /** C3 (Z13) : bouton de la rangée Sélection. */
  selection(a: SelectionAction): void;
  /** C5 (I25) : bouton « Image » de la rangée Sélection : ouvre ou ferme le panneau de retouche. */
  imagePanel(): void;
  /** OI77 (D11) : « Reconnaître le texte » de la barre d'objet, sur l'image sélectionnée ; absent (hôte partiel) : sans effet. */
  recognizeText?(): void;
  /** OI77 (D16) : cache ou montre l'image d'origine d'une page lue ; absent (hôte partiel) : sans effet. */
  toggleSourceCover?(): void;
  /** OT35 (C12) : couleur, épaisseur ou réglage du surligneur choisi dans la rangée du Stylo ; absent (annotation du bureau) : préréglages du profil seuls. */
  style?(patch: Partial<ItemStyle>): void;
  /** OT35 (C12) : ouvre le sélecteur de couleur complet, posé contre la rangée ; absent : pas de palette. */
  palette?(): void;
  /** OT37 (C18) : symboles de maths montrés pendant la frappe ; absent (annotation du bureau) : pas de bouton « √ ». */
  readonly symbols?: { shown(): boolean; toggle(): void } | undefined;
  /** design-l4 (L4-9) : segment de la commande Dessin / Souris ; absent (hôte partiel) : le segment rejoue l'action. */
  pointer?(mode: PointerMode): void;
}
export interface HostTargets {
  /** C11a (P6, P8, P15, P22) : contrôleur d'annotation ; absent (web sans faux hôte, tests) : sans effet (PC9). */
  annotation?: Pick<AnnotationControl, "state" | "enter" | "exit" | "toggle" | "nextScreen"> & {
    freeze?(): Promise<void>;
    send?(to: SendTarget): Promise<void>;
    pointer?(mode: PointerMode): Promise<void>;
  };
  engine(): Pick<Engine, "setTool" | "state" | "undo" | "redo" | "addPage" | "nextOrAdd" | "duplicatePage" | "removePage" | "nextPage" | "prevPage" | "toggleFit" | "setPenStyle" | "setFillColor" | "setFillTolerance" | "setEraserWhole" | "tableAction" | "tableFill" | "textFormat" | "bringToFront" | "sendToBack" | "deleteElements" | "toggleMagnet" | "mirrorSelection" | "setSelectionHidden" | "wrapInFrame" | "unwrapFromFrame" | "openFrameName">;
  /** « Effacer la page » : identifiants des objets de la page montrée. */
  pageElementIds(): readonly string[];
  /** OJ85 (déc. 8, 9) : avis non modal (« Page effacée. », mode de la gomme) ; absent (annotation, où les avis sont
   *  masqués) : rien. */
  notify?(m: ToastMessage): void;
  runFile(cmd: FileCommand): void;
  importFiles(files: readonly DroppedFile[], at?: Point | null): void;
  toggle(panel: "settings" | "profiles" | "grid" | "image" | "library" | "backgrounds" | "help" | "class-tools" | "web" | "code"): void;
  /** OH12 (O4) : lance la présentation ; absent (hôte partiel) : sans effet. OI68 (D24) : `from` = cadre où démarrer. */
  present?(from?: string): void;
  /** OH12 (O3) : choisit le Stylo et pose l'encre qui s'efface ; absent : sans effet. */
  ephemeralPen?(): void;
  /** OH45 (#27) : pose un instrument au centre de la vue, choisi, avec le focus ; absent (hôte partiel) : sans effet. */
  instrument?(kind: InstrumentKind): void;
  /** OH46 (#21) : ouvre ou ferme la calculatrice ; absent (hôte partiel) : sans effet. */
  calculator?(): void;
  /** OK16 (M15) : ouvre ou ferme le panneau « Courbes ». */
  curve?(): void;
  /** OH47 (#30) : pose la planche du Géoplan sur la page montrée et choisit le Tracé en Élastique ; absent : sans effet. */
  geoboard?(): void;
  /** OH14 (#3, #5) : ouvre la fenêtre du temps sur l'onglet, ou la montre et lui donne le focus ; absent : sans effet. */
  timeWindow?(tab: TimeTab): void;
  /** OH13 (#31) : pose ou retire le rideau, le projecteur ou la loupe de la page montrée ; absent : sans effet. */
  cover?(kind: CoverKind): void;
  /** OH17 (O18) : lance ou range la Photo d'une zone ; absent : sans effet. */
  photo?(): void;
  /** OJ61 (O19) : montre la barre d'enregistrement (déjà montrée : le focus y va) ; absent : sans effet. */
  record?(): void;
  /** OG69 (G4) : bascule la dernière grille utilisée sur la page montrée ; absent : sans effet. */
  toggleGrid?(): void;
  /** T8 : barre latérale (onglet Pages ou Calques) ; branché par T10, absent : sans effet. */
  toggleSidebar?(tab: "pages" | "calques"): void;
  /** C3 (Z12). */
  insertPages(): void;
  /** OT35 (S4) : passe la barre d'outils en bas, ou la remet en haut ; absent (hôte partiel) : sans effet. */
  lowerBar?(): void;
  /** OU3 : ouvre la boîte de sauvegarde ou de restauration ; absent (hôte partiel) : sans effet. */
  environment?(what: "save" | "restore"): void;
  /** OU4 : ouvre la boîte Google Drive ; absent : sans effet. */
  cloud?(): void;
  /** OI61 (D6) : remet les barres du profil montré et le panneau d'options à leur place de départ. */
  resetBars?(): void;
  /** C12 (PF19) : « Exporter en PDF… » ; absent (hôte partiel) : sans effet (PC9). */
  /** OI68 (D22) : `wholePages` vrai : une page PDF par page, cadres compris ; sinon une page par cadre. */
  exportPdf?(wholePages?: boolean): void;
  /** OI77 (D11) : « Reconnaître le texte » : l'image sélectionnée seule, sinon la page montrée ; absent (hôte partiel) : sans effet. */
  recognizeText?(): void;
  /** C13 (D17) : « Enregistrer une copie au format .iwb… » ou « … .ubz… » ; absent (hôte partiel) : sans effet. */
  exportBoard?(format: "iwb" | "ubz"): void;
  /** C16 (O19) : « Modifier dans l'application d'origine » ; absent (hôte partiel) : sans effet. */
  editOriginal?(): void;
  /** C3 (Z13). */
  selection(a: SelectionAction): void;
  /** OH15 : ouvre (ou ramène le focus sur) la fenêtre des Dés ou du Tirage au sort ; absent (hôte partiel) : sans effet. */
  chance?(kind: ChanceKind): void;
}

/** Une transition d'annotation refusée ne doit jamais devenir un rejet non géré (le contrôleur dit l'échec par `say`). */
function settle(p: Promise<void> | undefined): void {
  p?.catch((e: unknown) => {
    console.warn(`RoomBoard : annotation non réalisée (${messageOf(e)})`);
  });
}

/** OJ85 (déc. 8) : avis de l'effacement de la page ; son bouton « Annuler » rend tout. */
export const PAGE_CLEARED_TEXT = "Page effacée.";
export const PAGE_CLEARED_UNDO = "Annuler";
/** OJ85 (déc. 9) : avis de Maj+E. */
export const ERASER_MODE_TEXT = Object.freeze({ part: "Gomme : une partie", whole: "Gomme : en entier" });

/** OJ85 (déc. 4) : choisit la gomme et son mode. */
const eraserMode = (whole: boolean) => (t: HostTargets): void => {
  t.engine().setEraserWhole(whole);
  t.engine().setTool("eraser");
};

const file = (cmd: FileCommand) => (t: HostTargets): void => t.runFile(cmd);

/** OI68 (T10, D24) : id du cadre choisi seul (la présentation y démarre), sinon undefined (premier cadre de la page). */
function chosenFrame(t: HostTargets): string | undefined {
  const s = t.engine().state();
  const only = s.selection.length === 1 ? s.selection[0] : undefined;
  return only !== undefined && (s.frames ?? []).some((f) => f.id === only) ? only : undefined;
}
export const ACTIONS: Readonly<Record<string, (t: HostTargets) => void>> = {
  "desktop-annotation": (t) => {
    const a = t.annotation;
    if (a !== undefined) settle(a.state().active ? a.exit() : a.enter());
  },
  "annotation-pointer": (t) => settle(t.annotation?.toggle()),
  "annotation-screen": (t) => settle(t.annotation?.nextScreen()),
  "annotation-freeze": (t) => settle(t.annotation?.freeze?.()),
  "annotation-send": (t) => settle(t.annotation?.send?.("origin")),
  "annotation-send-new": (t) => settle(t.annotation?.send?.("new")),
  undo: (t) => t.engine().undo(),
  redo: (t) => t.engine().redo(),
  "page-prev": (t) => void t.engine().prevPage(),
  "page-next": (t) => void t.engine().nextOrAdd(),
  "page-add": (t) => void t.engine().addPage(),
  "page-remove": (t) => void t.engine().removePage(),
  "page-insert-file": (t) => t.insertPages(),
  // Lot 2 : boutons de la rangée Sélection, hors catalogue des profils (décision 27).
  "layer-front": (t) => void t.engine().bringToFront(),
  "layer-back": (t) => void t.engine().sendToBack(),
  // OI68 (T7) : actions de cadre de la barre de l'élément, hors catalogue des barres.
  "frame-wrap": (t) => void t.engine().wrapInFrame(),
  "frame-unwrap": (t) => void t.engine().unwrapFromFrame(),
  "frame-rename": (t) => void t.engine().openFrameName(),
  "page-number": (t) => t.toggleSidebar?.("pages"),
  "page-duplicate": (t) => void t.engine().duplicatePage(),
  "edit-original": (t) => t.editOriginal?.(),
  "export-pdf": (t) => t.exportPdf?.(),
  "export-pdf-pages": (t) => t.exportPdf?.(true),
  "recognize-text": (t) => t.recognizeText?.(),
  "export-iwb": (t) => t.exportBoard?.("iwb"),
  "export-ubz": (t) => t.exportBoard?.("ubz"),
  "fit-page": (t) => t.engine().toggleFit(),
  "bar-low": (t) => t.lowerBar?.(),
  // OH12 : boîte « Outils de classe » (panneau de l'App), Présenter, Stylo éphémère.
  "class-tools": (t) => t.toggle("class-tools"),
  present: (t) => t.present?.(chosenFrame(t)),
  // OI68 (T10, D24) : « Présenter les cadres » démarre sur le cadre choisi.
  "frame-present": (t) => t.present?.(chosenFrame(t)),
  "ephemeral-pen": (t) => t.ephemeralPen?.(),
  // OH45 (#27) : instruments.
  ruler: (t) => t.instrument?.("ruler"),
  "set-square": (t) => t.instrument?.("set-square"),
  protractor: (t) => t.instrument?.("protractor"),
  compass: (t) => t.instrument?.("compass"),
  // OH46 (#21) : calculatrice.
  calculator: (t) => t.calculator?.(),
  // OK16 (M15) : courbes.
  curve: (t) => t.curve?.(),
  // OH47 (#30) : Géoplan.
  geoboard: (t) => t.geoboard?.(),
  // OI69 : feuille « Page web » ; « Bloc de code » ouvre l'éditeur (T8).
  "web-page": (t) => t.toggle("web"),
  "code-block": (t) => t.toggle("code"),
  // OH14 (#3) : le temps.
  timer: (t) => t.timeWindow?.("timer"),
  stopwatch: (t) => t.timeWindow?.("stopwatch"),
  clock: (t) => t.timeWindow?.("clock"),
  // OH15 : le hasard.
  dice: (t) => t.chance?.("dice"),
  "name-draw": (t) => t.chance?.("draw"),
  // OH13 (#31) : rideau, projecteur, loupe.
  curtain: (t) => t.cover?.("curtain"),
  spotlight: (t) => t.cover?.("spotlight"),
  magnifier: (t) => t.cover?.("magnifier"),
  // OH17 : Photo d'une zone (O18).
  photo: (t) => t.photo?.(),
  // OJ61 : Enregistrer le tableau en vidéo (O19).
  record: (t) => t.record?.(),
  "file-new": file("new"),
  "file-open": file("open"),
  "file-import": file("import"),
  "file-save": file("save"),
  "file-save-as": file("saveAs"),
  settings: (t) => t.toggle("settings"),
  "environment-save": (t) => t.environment?.("save"),
  "environment-restore": (t) => t.environment?.("restore"),
  "google-drive": (t) => t.cloud?.(),
  "bars-reset": (t) => t.resetBars?.(),
  help: (t) => t.toggle("help"),
  // OJ85 (déc. 8) : sans question ; une étape ; l'avis « Annuler » ne défait que si rien n'a suivi l'effacement.
  "page-clear": (t) => {
    const ids = [...t.pageElementIds()];
    if (ids.length === 0) return;
    const e = t.engine();
    e.deleteElements(ids);
    const after = e.state().version;
    t.notify?.({
      text: PAGE_CLEARED_TEXT,
      action: {
        label: PAGE_CLEARED_UNDO,
        run: () => {
          // Le moteur de l'effacement, pas l'onglet montré à l'appui (relecture).
          if (e.state().version === after) e.undo();
        },
      },
    });
  },
  // OJ85 (déc. 4, 9) : rangée Gomme (partie, objet entier) et Maj+E.
  "eraser-part": eraserMode(false),
  "eraser-whole": eraserMode(true),
  "eraser-switch": (t) => {
    const whole = t.engine().state().eraserWhole !== true;
    eraserMode(whole)(t);
    t.notify?.({ text: whole ? ERASER_MODE_TEXT.whole : ERASER_MODE_TEXT.part });
  },
  profiles: (t) => t.toggle("profiles"),
  grid: (t) => t.toggle("grid"),
  "grid-toggle": (t) => t.toggleGrid?.(),
  // OG69 (G5) : bouton Aimant ; OT37 : bouton de profil, à côté de Grille.
  magnet: (t) => void t.engine().toggleMagnet(),
  // OT37 (C9) : la barre ouvre sa propre rangée (`Toolbar.tsx`, `ColorsButton`) ; rien à faire ici.
  colors: () => undefined,
  library: (t) => t.toggle("library"),
  backgrounds: (t) => t.toggle("backgrounds"),
  "table-row-insert": (t) => t.engine().tableAction("row-insert"),
  "table-col-insert": (t) => t.engine().tableAction("col-insert"),
  "table-row-remove": (t) => t.engine().tableAction("row-remove"),
  "table-col-remove": (t) => t.engine().tableAction("col-remove"),
  "table-uniform": (t) => t.engine().tableAction("uniform"),
  "table-merge": (t) => t.engine().tableAction("merge"),
  "table-split": (t) => t.engine().tableAction("split"),
  "table-shade": (t) => t.engine().tableAction("shade"),
  "table-unshade": (t) => t.engine().tableAction("unshade"),
  "table-header": (t) => t.engine().tableAction("header-toggle"),
};

export function createLocalToolbarHost(t: HostTargets, profile: () => Profile): ToolbarHost {
  return {
    setTool(tool, preset) {
      if (!isKnownTool(tool)) return;
      if (preset !== undefined && tool === "fill") {
        // PC6 : le pot a sa couleur, jamais le style du stylo.
        const c = fillChoices(profile().presets).find((x) => x.id === preset);
        if (c !== undefined) t.engine().setFillColor(c.color);
      } else if (preset !== undefined) {
        const p = presetsOf(profile().presets, tool).find((x) => x.id === preset);
        if (p?.color !== undefined && p.width !== undefined) t.engine().setPenStyle({ color: p.color, width: p.width });
      }
      t.engine().setTool(TOOL_TABLE[tool]!.choice);
    },
    runAction(id) {
      if (Object.hasOwn(ACTIONS, id)) ACTIONS[id]!(t);
    },
    dropFiles: (files, at) => t.importFiles(files, at),
    fillColor: (color) => t.engine().setFillColor(color),
    fillTolerance: (v) => t.engine().setFillTolerance(v),
    tableFill: (fill) => t.engine().tableFill(fill),
    textFormat: (a) => t.engine().textFormat(a),
    selection: (a) => t.selection(a),
    imagePanel: () => t.toggle("image"),
    pointer: (mode) => settle(t.annotation?.pointer?.(mode)),
    setMode(mode) {
      // U14, P22 : « Annotation du bureau » entre en annotation ; sans contrôleur, rien (repli silencieux sur le tableau).
      if (mode === "desktop-annotation") settle(t.annotation?.enter());
    },
  };
}
