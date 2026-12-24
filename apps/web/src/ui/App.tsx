/**
 * Application SolidJS (lot 5b, T95 ; design-l2) : barres du profil actif placées selon leur `dock` — une barre ancrée a
 * sa case dans la grille (`layoutFor`), une barre `floating` est un îlot du calque `IslandLayer`, posé sur la case de la
 * scène avec l'îlot des onglets et `#etat` (L2-5, L2-14) ; la scène (`main.rb-stages`) n'occupe que sa case. Panneaux
 * passagers (réglages, grille, image, bibliothèque, profils) au-dessus des îlots.
 */
import { createComputed, createEffect, createMemo, createSignal, For, on, onCleanup, onMount, Show, untrack, type Accessor, type JSX } from "solid-js";
import { render } from "solid-js/web";
import { specOf, type BoardSession } from "../app/board-session";
import { PDF_PAGE_KIND, type Change, type Command, type GridView, type ImageData, type PageLayout } from "../core/api";
import { stampOf } from "../app/my-backgrounds";
import type { TouchLog } from "../engine/input/contact-log";
import { appShortcut, calculatorKey, eraserModeKey, coverKey, gridKey, instrumentKey, photoKey, recordKey, textKey } from "../engine/input/keys";
import { CalculatorLayer } from "./CalculatorLayer";
import { FormulaLayer, type FormulaAskView } from "./FormulaLayer";
import { FORMULA_EVENT, type FormulaKitLoader, type RenderedFormula } from "../formula/kit";
import { formulaOf } from "../formula/formula-file";
import { placeFormula } from "../formula/pose";
import { unitOf } from "../engine/maths/kind";
import { worldToScreen } from "../engine/camera";
import type { FormulaAsk } from "../engine/engine";
import { placeCalculation } from "../calculator/place";
import type { Calculator } from "../core/calculator";
import { createInstrumentHost } from "../app/instrument-host";
import { createCoverHost } from "../app/cover-host";
import { CoverLayer } from "./CoverLayer";
import { PhotoLayer, type PhotoDestination } from "./PhotoLayer";
import { RecordBar } from "./RecordBar";
import { RECORD_SAID, recordName, startRecording, type RecordEnv } from "../trace/recording";
import { takePhoto } from "../trace/photo-take";
import { browserExportCanvas } from "../app/pdf-overlay";
import { writeImage } from "../platform/clipboard";
import type { PhotoFrame } from "../trace/photo";
import { pageLayoutOf } from "../engine/page";
import { InstrumentBar } from "./InstrumentBar";
import { AngleLayer } from "./AngleLayer";
import { InstrumentLayer } from "./InstrumentLayer";
import { createPresenter } from "../app/present";
import { cascadeRect, createTimeWindows, TIME_WINDOWS_MAX, type TimeWin } from "../app/time-windows";
import { openAr } from "../platform/ar-view";
import { solidUsdz } from "../engine/maths/usdz";
import { webChime, type ChimePort } from "../platform/chime";
import type { TimeTab } from "../time/time-tab";
import { TimeWindow, TIME_LABEL, TIME_WINDOW_MIN, TIME_WINDOW_SIZE } from "./TimeWindow";
import { clearOfOptions, fitWindow, freeRank, optionsIn, placeNext, placeOrFold, shownRank, startRect, zonesIn, type WindowLimits, type WindowRect } from "./tool-window";
import { ephemeralFade, type ClassTab } from "../class-tools";
import type { FadeDelay } from "../engine/fading-ink";
import { webFullscreen, type FullscreenPort } from "../platform/fullscreen";
import { ClassToolsSheet } from "./ClassToolsSheet";
import { PresentLayer } from "./PresentLayer";
import { draftOf, GRID_KIND_LABELS, geoplanGrid, gridScaleOf, toGrid, withKind } from "../grid-edit";
import { DEFAULT_ELASTIC } from "../engine/elastic";
import { BackgroundsWindow, GRID_SAVED_MESSAGE, type BackgroundsUi } from "./BackgroundsWindow";
import { createDeviceSettings, NO_ISLAND, type DeviceSettings } from "../device-settings";
import type { PdfChoice } from "../app/pdf-choice";
import { createProfileActions } from "../app/profile-actions";
import { createLocalToolbarHost, type ToolbarHost } from "../app/toolbar-host";
import type { Point } from "../platform/files";
import type { AnnotationControl, AnnotationState, PointerMode } from "../platform/annotation-port";
import type { TabSession, Workspace } from "../app/workspace";
import type { EngineState } from "../engine/engine";
import type { SettingsStore } from "../engine/settings";
import type { ShellPort } from "../platform/files";
import type { ProfileFiles } from "../platform/profile-files";
import { leaveDraft, originOf } from "../profile-edit";
import type { ProfileStore } from "../profile-store";
import { ANNOTATION_ROLE, MENU_ROLE, annotationBarOf, itemsForMode, resolveStartMode, type Profile, type StartMode, type Toolbar as Bar } from "../toolbar";
import { BUILTIN_PROFILES } from "../toolbar-profiles";
import type { ActiveProfile } from "./active-profile";
import { IslandLayer } from "./Island";
import { ObjectBar } from "./ObjectBar";
import { LectureTexte } from "./LectureTexte";
import { basculeCaches, cachesDeLecture } from "../reconnaissance/cache";
import { createReconnaissance, type SourceLue } from "../app/reconnaitre-texte";
import { lancerLecture, type DepsPageLue } from "../app/page-lue";
import { chargerImageLue } from "../app/image-lue";
import { decodeImage, kindOfMime } from "../platform/image-import";
import { MathSymbolsRow } from "./MathSymbolsRow";
import { OptionsPanel } from "./OptionsPanel";
import { POPOVER_OBSTACLES, visibleRects, type Box, type Rect } from "./island-place";
import { layoutFor } from "./layout";
import { MediaBar, type MediaControls } from "./MediaBar";
import { MenuBar } from "./MenuBar";
import { Model3dBar, type Model3dControls } from "./Model3dBar";
import { createUnfoldTarget } from "./unfold-target";
import { SolidBar, type SolidControls } from "./SolidBar";
import { NO_WEBGL_MESSAGE } from "../platform/model3d-import";
import { MODEL3D_FAILED_MESSAGE } from "../platform/model-sessions";
import { createLayerRows, dropTarget } from "../app/layer-list";
import { SideBar, type LayersPort, type PagesPort } from "./SideBar";
import { createPageThumbs, type PageThumbs } from "./page-thumbs";
import { PdfImportDialog } from "./PdfImportDialog";
import { ProfileEditor } from "./ProfileEditor";
import { ProfileMenu } from "./ProfileMenu";
import { GridPanel } from "./GridPanel";
import { HelpPanel } from "./HelpPanel";
import { WebPageSheet } from "./WebPageSheet";
import { CodeBlockEditor } from "./CodeBlockEditor";
import { ActivityEditor } from "./ActivityEditor";
import { ACTIVITY_MIN_SHARE, ACTIVITY_W } from "../activities/activity-place";
import { activityBlock } from "../activities/activity-entry";
import { sharedModelCode } from "../activities/model-code";
import { CATALOG, modelOf } from "../activities/catalog";
import type { ModelCode } from "../activities/model-code";
import { decodeActivity, type Activity } from "../activities/activity-file";
import { anchorOf } from "../platform/image-import";
import { isActivityOrWebAssetName } from "../activities/asset-names";
import { blocHostUrlFor } from "../app/web-frames";
import { type CodeBlock } from "../web/web-file";
import { FOCUS_TOOLS, focusStage, watchStageFocus } from "./stage-focus";
import { isHelpKey } from "./shortcuts";
import { ImagePanel, type FondPanel } from "./ImagePanel";
import { LibraryPanel, type SharedFolder } from "./LibraryPanel";
import type { ResourceLibrary } from "../app/library";
import type { TypedFiles } from "../platform/typed-files";
import { PALM_ERASER_LABELS, SettingsPanel } from "./SettingsPanel";
import { TabsBar, type TabView } from "./TabsBar";
import type { ToolbarView } from "./item-state";
import { Toolbar } from "./Toolbar";
import { cryptoSource } from "../chance/random";
import { createChanceSession, type ChanceKind, type ChanceSession } from "../chance/session";
import { placeText } from "../chance/place";
import { DiceWindow } from "./DiceWindow";
import { DrawWindow } from "./DrawWindow";
import { Toasts } from "./Toasts";
import { installTouchTap } from "./touch-tap";
import { clearToast, showNotice, showToast } from "./toast";
import "./rb.css";
import { CurveLayer } from "./CurveLayer";
import { curvesOf, nextCurve } from "../curves/curve-model";
import { removeCurve, setCurveHidden, traceCurve, type CurveBoard } from "../curves/curve-tool";

/** C11a (P21) : annotation de bureau ; absente (web, tests anciens) : tableau seul. */
export interface AnnotationUi {
  readonly control: AnnotationControl;
  /** Hôte de barre en annotation (commandes vers `annotate`), bâti sur l'hôte local. */
  remote(local: ToolbarHost): ToolbarHost;
  /** Vue de barre publiée par `annotate`. */
  onView(cb: (v: ToolbarView) => void): () => void;
}

export interface AppProps {
  /** C11a : annotation de bureau ; absente : tableau seul. */
  readonly annotation?: AnnotationUi;
  readonly workspace: Workspace;
  readonly active: ActiveProfile;
  readonly store: ProfileStore;
  readonly settings: SettingsStore;
  readonly notes: readonly string[];
  readonly shell: ShellPort;
  /** Choix et écriture des fichiers `.rbprofile` (C1, P25) : boîtes natives dans la coque, repli web ailleurs. */
  readonly profileFiles: ProfileFiles;
  /** Conteneur des scènes (`<main class="rb-stages">`), créé par l'amorce avant le premier onglet : les sessions y
   *  posent leur scène et leur zone de texte (`SessionShared.container`) ; l'application le place dans la case `stage`. */
  readonly stages: HTMLElement;
  navigate(search: string): void;
  /** C4 : bibliothèque ; absente (tests anciens) : le bouton n'ouvre rien. */
  readonly library?: { readonly library: ResourceLibrary; readonly shared: SharedFolder; readonly packs: TypedFiles };
  /** personnalisation-1b : fenêtre des fonds et « Mes fonds » ; absente (tests anciens) : le bouton « Fonds » n'ouvre rien. */
  readonly backgrounds?: BackgroundsUi;
  /** design-l4 (L4-14) : réglages de l'appareil ; donnés au panneau Réglages seulement avec la capacité d'annotation
   *  (H10) ; absents (tests anciens) : aucun bouton du cadre. */
  readonly device?: DeviceSettings;
  /** OJ85 (déc. 3) : relevé des touchers de la fenêtre, montré dans le panneau Réglages ; absent : aucune section. */
  readonly touchLog?: TouchLog;
  /** personnalisation-1a (décision 25) : l'application y pose `toggle` ; l'amorce le branche sur Ctrl+Maj+P (`pageShortcut`). */
  readonly sidebar?: { toggle?: (tab: "pages" | "calques") => void };
  /** OG99 (D22) : choix du mode d'import d'un PDF ; la boîte est montée tant qu'une question attend ; absent : jamais. */
  readonly pdfChoice?: Pick<PdfChoice, "pending" | "answer">;
  /** OI77 (D12) : reçoit la lecture de la page montrée, lancée par l'ouverture d'un document scanné choisi « modifiable » ; absent : jamais. */
  readonly bindScanReader?: (read: () => boolean) => void;
  /** OH12 (DA-4, DA-5) : plein écran et F5 (coque seulement) ; absent : plein écran du navigateur, sans F5. */
  readonly present?: { readonly fullscreen: FullscreenPort; readonly f5: boolean };
  /** OH46 (M3) : calculatrice (lecteur d'expressions du cœur) ; absente (tests anciens) : l'action n'ouvre rien. */
  readonly calculator?: Calculator;
  /** OH46 M4 : chargeur de MathLive (`platform/mathlive-load.ts`, passé par l'amorce) ; absent : l'outil Formule n'ouvre rien. */
  readonly formula?: FormulaKitLoader;
  /** OJ61 (O19) : enregistrer le tableau en vidéo ; `probe` dit si le moteur enregistre vraiment (essai d'une fraction de
   *  seconde, au démarrage) ; absent, ou essai refusé : « Enregistrer » ne s'affiche pas. */
  readonly record?: { readonly env: RecordEnv; readonly files: TypedFiles; probe(): Promise<boolean> };
}

type Panel = "settings" | "profiles" | "editor" | "grid" | "image" | "library" | "backgrounds" | "help" | "class-tools" | "web" | "code" | "activity";

/** OJ61 : vignettes cachées de la boîte « Outils de classe » selon l'essai du moteur. */
const RECORD_HIDDEN: ReadonlySet<string> = new Set(["record"]);
const NONE_HIDDEN: ReadonlySet<string> = new Set();

export function App(props: AppProps): JSX.Element {
  const ws = props.workspace;
  // Onglets et fichiers ne sont pas réactifs : une impulsion relit la liste à chaque changement signalé.
  const [tick, bump] = createSignal(undefined, { equals: false });
  const [state, setState] = createSignal<EngineState>(ws.active().board.engine.state());
  const [panel, setPanel] = createSignal<Panel | null>(null);
  /** OI69 (T8) : bloc ouvert dans l'éditeur ; null avec le panneau « code » : bloc neuf. */
  /** OI82 : activité en cours de modification (null : nouvelle) ; code des types lu avant l'ouverture, pour l'aperçu. */
  const [activityTarget, setActivityTarget] = createSignal<{ id: string; activity: Activity } | null>(null);
  const modelCodes = new Map<string, ModelCode>();
  const loadModelCodes = async (): Promise<void> => {
    const load = sharedModelCode();
    await Promise.all(CATALOG.models.map(async (m) => {
      try { modelCodes.set(m.id, await load(m)); } catch { /* le type sans code : aperçu vide */ }
    }));
  };
  const openActivity = (target: { id: string; activity: Activity } | null): void => {
    setActivityTarget(target);
    void loadModelCodes().then(() => leaveEditor(() => setPanel("activity")));
  };
  const [codeTarget, setCodeTarget] = createSignal<{ id: string; block: CodeBlock; trusted: boolean } | null>(null);
  /** design-l3 (L3-3, DA-L3-3) : brouillon de l'éditeur montré par la page ; null : le profil enregistré. Rien n'est écrit :
   *  `main.ts`, le magasin et l'annotation lisent toujours le profil actif. */
  const [previewProfile, setPreviewProfile] = createSignal<Profile | null>(null);
  /** Profil montré (barres, taille, préréglages, hôte local) : le brouillon pendant l'édition, sinon le profil actif. */
  const shownProfile = (): Profile => previewProfile() ?? props.active.profile();
  /** L3-4 : vrai entre un choix fait dans le sélecteur du panneau et le montage suivant de l'éditeur (focus au sélecteur). */
  let profileFocus = false;
  const takeProfileFocus = (): boolean => {
    const f = profileFocus;
    profileFocus = false;
    return f;
  };
  /** design-l3 (L3-32) : quitter l'éditeur pour un autre panneau ; brouillon différent du profil enregistré : après un Oui.
   *  Même règle et même question que l'éditeur (`leaveDraft`) ; sans question, dans le même tour. */
  const leaveEditor = (go: () => void): void => {
    const draft = previewProfile();
    if (panel() !== "editor" || draft === null) return go();
    leaveDraft(draft, props.active.profile(), (m) => props.shell.confirm(m), go);
  };

  /** Saisie de texte en cours dans la scène : le blur la fait valider par l'outil (CL4-3) et cache la zone. */
  const leaveEditing = (): void => {
    const focused = props.stages.ownerDocument.activeElement;
    if (focused instanceof HTMLElement && props.stages.contains(focused)) focused.blur();
  };

  /** Miniatures de page, un cache par onglet (DA7) ; libéré avec l'onglet. */
  const thumbsOf = new Map<TabSession, PageThumbs>();
  const thumbsFor = (t: TabSession): PageThumbs => {
    let c = thumbsOf.get(t);
    if (c === undefined) {
      c = createPageThumbs((id, w, signal) => ws.pageThumb(t, id, w, signal));
      thumbsOf.set(t, c);
    }
    return c;
  };
  onCleanup(() => {
    for (const c of thumbsOf.values()) c.dispose();
    thumbsOf.clear();
  });
  // OH1 (D13, H2-7) : une face livrée arrivée refait toutes les miniatures ; l'état relu relance leur demande.
  const stopFonts = ws.onFontsReady(() => {
    for (const [t, c] of thumbsOf) c.invalidate(t.board.doc.pageIds());
    const shownTab = ws.tabs.active()?.session;
    if (shownTab !== undefined) setState(shownTab.board.engine.state());
  });
  onCleanup(stopFonts);
  /** Barre latérale ouverte (décision 25) : lue par `page-number` ; posée par le rendu de la barre `pages`. */
  const [sidebarOpen, setSidebarOpen] = createSignal(false);

  // Lecteurs de l'onglet montré (C14) : leurs changements relisent l'état de la barre du média.
  const [mediaTick, bumpMedia] = createSignal(undefined, { equals: false });
  let shown: TabSession | null = null;
  let stopState: (() => void) | null = null;
  let stopMedia: (() => void) | null = null;
  const filesWatch = new Map<TabSession, () => void>();
  const follow = (): void => {
    const next = ws.tabs.active()?.session ?? null;
    if (next !== shown) {
      // Onglet changé hors de la barre des onglets (Nouveau, Ouvrir, dépôt, fermeture) : la zone quittée est validée.
      if (shown !== null) leaveEditing();
      stopState?.();
      stopMedia?.();
      shown = next;
      stopState = next === null ? null : next.board.engine.onState(setState);
      stopMedia = next === null ? null : next.board.media.onChange(() => bumpMedia());
      if (next !== null) setState(next.board.engine.state());
    }
    const alive = new Set(ws.tabs.list().map((t) => t.session));
    for (const [s, thumbs] of thumbsOf) {
      if (!alive.has(s)) {
        thumbs.dispose();
        thumbsOf.delete(s);
      }
    }
    for (const [s, off] of filesWatch) {
      if (!alive.has(s)) {
        off();
        filesWatch.delete(s);
      }
    }
    for (const s of alive) if (!filesWatch.has(s)) filesWatch.set(s, s.files.onChange(() => bump()));
    bump();
  };
  follow();
  const stopTabs = ws.tabs.onChange(follow);
  // « ? » ouvre l'Aide (hors champ, sans Ctrl ni Alt, hors composition) ; l'écoute est ici : le panneau est à l'état de la page.
  const helpKey = (e: KeyboardEvent): void => {
    if (!isHelpKey(e) || annotating()) return;
    e.preventDefault();
    leaveEditor(() => setPanel((cur) => (cur === "help" ? null : "help")));
  };
  const helpDoc = props.stages.ownerDocument;
  helpDoc.addEventListener("keydown", helpKey);
  // T39 : Échap ferme l'Aide même si le focus n'est pas dans le panneau, et s'arrête là (la page ne désélectionne pas en plus).
  // T41 : une couche posée par-dessus (menu ☰, sélecteur de couleur, éditeur de lien) garde son Échap : l'Aide attend le suivant.
  const helpEscape = (e: KeyboardEvent): void => {
    if (e.key !== "Escape" || panel() !== "help" || e.isComposing) return;
    if (e.target instanceof Element && e.target.closest("[data-menu-list], [data-color-picker], [data-link-popover]") !== null) return;
    e.preventDefault();
    e.stopPropagation();
    setPanel(null);
  };
  helpDoc.addEventListener("keydown", helpEscape, true);
  onCleanup(() => {
    helpDoc.removeEventListener("keydown", helpKey);
    helpDoc.removeEventListener("keydown", helpEscape, true);
  });
  // T39 : l'élément qui a ouvert l'Aide (le bouton ☰ pour une ligne du menu ; rien pour « ? ») la retrouve à la fermeture ;
  // sans lui, la scène : le focus ne tombe jamais sur le corps de la page. `createComputed` : avant que le panneau ne prenne le focus.
  // OG69 (G1) : même règle pour le panneau de la grille (bouton Grille, ☰, ou la scène après Ctrl+Maj+').
  const RETURNS_FOCUS: ReadonlySet<Panel> = new Set<Panel>(["help", "grid"]);
  let helpOpener: HTMLElement | null = null;
  /** OG69 (relecture) : panneau fermé par un changement d'onglet, de page ou de version (E8) : le focus reste où il est
   *  (sur la scène qui vient d'écrire), il ne saute pas au bouton ouvreur. */
  let closedBySession = false;
  createComputed(
    on(
      panel,
      (p, prev) => {
        if (p === null || !RETURNS_FOCUS.has(p) || prev === p) return;
        const a = helpDoc.activeElement;
        const menu = a instanceof HTMLElement ? a.closest('[data-toolbar="menu"]') : null;
        helpOpener = menu !== null ? menu.querySelector<HTMLElement>("[data-menu-toggle]") : a instanceof HTMLElement && a !== helpDoc.body ? a : null;
      },
      { defer: true },
    ),
  );
  createEffect(
    on(
      panel,
      (p, prev) => {
        if (prev === null || prev === undefined || !RETURNS_FOCUS.has(prev) || p !== null) return;
        if (closedBySession) {
          closedBySession = false;
          helpOpener = null;
          return;
        }
        const back = helpOpener !== null && helpOpener.isConnected ? helpOpener : props.stages;
        helpOpener = null;
        if (!back.hasAttribute("tabindex") && back === props.stages) back.tabIndex = -1;
        back.focus();
      },
      { defer: true },
    ),
  );
  const stopClipboard = ws.onClipboard(() => bump());
  createEffect(() => {
    if (panel() !== "code") setCodeTarget(null);
    if (panel() !== "activity") setActivityTarget(null);
  });
  const stopBlockEdit = ws.onBlockEdit?.((id) => {
    const found = ws.codeBlockOf(id);
    if (found === null) return;
    setCodeTarget({ id, ...found });
    setPanel("code");
  });
  const stopActivityEdit = ws.onActivityEdit?.((id) => {
    const activity = ws.activityOf(id);
    if (activity !== null) openActivity({ id, activity });
  });
  onCleanup(() => {
    stopClipboard();
    stopBlockEdit?.();
    stopActivityEdit?.();
    stopTabs();
    stopState?.();
    stopMedia?.();
    for (const off of filesWatch.values()) off();
    filesWatch.clear();
  });

  const tabs = (): readonly TabView[] => {
    tick();
    return ws.tabs.list().map((t) => ({ id: t.id, title: t.session.files.name(), dirty: t.session.files.isDirty(), kind: t.kind }));
  };
  const activeId = (): string | null => {
    tick();
    return ws.tabs.active()?.id ?? null;
  };
  /** Repli du panneau d'options : réglages d'appareil, ou mémoire seule quand l'hôte n'en fournit pas. */
  const optionSettings = props.device ?? createDeviceSettings(null);
  // OH45 (DA-6) : instruments d'un onglet, réglages sur le poste ; dernier onglet de la boîte pendant la séance (#25).
  /** OH46 : calculatrice ouverte ; sa place est retenue par onglet (session de tableau) et oubliée à la fermeture (H14). */
  /** OH46 M4 : éditeur de formule ouvert (demande du moteur, onglet et page qui l'ont faite, place du cadre et source).
   *  `color` : celle de la formule rouverte ; `textColor` : couleur courante à l'ouverture. */
  interface FormulaOpen { readonly ask: FormulaAsk; readonly tab: TabSession; readonly page: string; readonly view: FormulaAskView; readonly color?: string; readonly textColor: string }
  const [formulaOpen, setFormulaOpen] = createSignal<FormulaOpen | null>(null);
  // OJ7 : chaque clic sur « Calculatrice » en ouvre une neuve (son état, sa place, sa fermeture), posée à côté des autres fenêtres.
  // OJ7-R2 : `slot` est son rang (le premier libre) : fermer la première ne renumérote pas les autres.
  interface CalcWin { readonly id: number; readonly slot: number; at: Point | null }
  const CALC_MAX = 8;
  const [calcs, setCalcs] = createSignal<readonly CalcWin[]>([]);
  let calcId = 0;
  const openCalc = (): void => {
    if (calcs().length >= CALC_MAX) {
      showToast({ text: `Il y a déjà ${CALC_MAX} calculatrices. Fermez-en une.` });
      return;
    }
    setCalcs((l) => [...l, { id: ++calcId, slot: freeRank(l.map((c) => c.slot)), at: null }]);
  };
  // OK16 (M15) : panneau « Courbes » (un seul), sur la page montrée de l'onglet actif.
  const [curvesOpen, setCurvesOpen] = createSignal(false);
  const curveBoard = (): CurveBoard => {
    const b = ws.active().board;
    return { doc: b.doc, engine: b.engine, measure: b.measure };
  };
  /** Relues une fois par version du document (le panneau les lit plusieurs fois par état). */
  const pageCurves = createMemo(() => {
    const s = state();
    return curvesOf(ws.active().board.doc, s.page);
  }, undefined, { equals: (a, b) => a.length === b.length && a.every((c, i) => c.label === b[i]!.label && c.hidden === b[i]!.hidden && c.expr === b[i]!.expr) });
  /** OJ7-R2 : « Calculatrice 2 » dès que deux sont ouvertes (ou que son rang n'est pas le premier) ; sinon rien. */
  const calcRank = (c: CalcWin): number | undefined => shownRank(c.slot, calcs().length);
  /** OJ7-R2 : place d'une fenêtre à taille fixe (calculatrice, dés, tirage) : coin haut droit comme le temps, puis à côté de l'une
   *  des fenêtres ouvertes (du temps, calculatrices, hasard), sans en recouvrir aucune ni rien rétrécir (taille réelle mesurée). */
  const fixedRects = (self: HTMLElement | null): WindowRect[] => {
    const origin = props.stages.getBoundingClientRect();
    const out: WindowRect[] = [];
    for (const e of props.stages.querySelectorAll<HTMLElement>("[data-calculator], [data-class-window]")) {
      if (e === self) continue;
      const r = e.getBoundingClientRect();
      out.push({ x: Math.round(r.left - origin.left), y: Math.round(r.top - origin.top), w: Math.round(r.width), h: Math.round(r.height) });
    }
    return out;
  };
  /** OJ7-R4 : replie le panneau d'options (posé par lui au montage). */
  let foldOptions: (() => void) | undefined;
  /** OJ7-R4 : place d'une fenêtre neuve, hors du panneau d'options et de la rangée des couleurs ; faute de place, le panneau se
   *  replie et la fenêtre évite le panneau replié (`placeOrFold`). */
  const placeFolding = <R extends { readonly fresh: WindowRect }>(place: (avoid: readonly WindowRect[]) => R): R => {
    const { placed, fold } = placeOrFold(place, zonesIn(props.stages), () => (foldOptions === undefined ? null : optionsIn(props.stages)));
    if (fold) foldOptions?.();
    return placed;
  };
  /** OK15 : une activité neuve se pose à droite du panneau d'options déplié (son titre reste lisible) ; faute de place (820 px),
   *  le panneau se replie. Rend les px écran à laisser libres à gauche. */
  const clearOptions = (): number => {
    const { left, fold } = clearOfOptions(foldOptions === undefined ? null : optionsIn(props.stages), props.stages.clientWidth, ACTIVITY_W * ACTIVITY_MIN_SHARE);
    if (fold) foldOptions?.();
    return left;
  };
  const arrangeFixed = (self: HTMLElement, size: Box): Point => {
    const area = { w: props.stages.clientWidth, h: props.stages.clientHeight };
    const others: WindowRect[] = [...time.list().map((w) => timeShown(w)), ...fixedRects(self)];
    const home = startRect(area, popTop(), size);
    const { fresh } = placeFolding((avoid) => placeNext(others, size, home, { min: size, area }, { rigid: true, avoid }));
    return { x: fresh.x, y: fresh.y };
  };
  const instruments = createInstrumentHost({ prefs: () => optionSettings.instruments(), savePrefs: (p) => void optionSettings.setInstruments(p) });
  // OH15 (#9, #19) : fenêtres du hasard ; état de séance par onglet (jamais enregistré), ouverture commune aux onglets.
  // OJ7 : chaque clic sur « Dés » ou « Tirage au sort » ouvre une fenêtre neuve ; chacune a son état (par onglet) et sa fermeture.
  interface ChanceWin { readonly id: number; readonly kind: ChanceKind; readonly slot: number; readonly sessions: WeakMap<BoardSession, ChanceSession> }
  const CHANCE_MAX = 8;
  let chanceId = 0;
  const chanceOf = (w: ChanceWin, b: BoardSession): ChanceSession => {
    let s = w.sessions.get(b);
    if (s === undefined) {
      s = createChanceSession();
      w.sessions.set(b, s);
    }
    return s;
  };
  const [chanceWins, setChanceWins] = createSignal<readonly ChanceWin[]>([]);
  const random = cryptoSource();
  const reducedMotion = (): boolean => window.matchMedia?.("(prefers-reduced-motion: reduce)").matches === true;
  const openChance = (k: ChanceKind): void => {
    if (chanceWins().length >= CHANCE_MAX) {
      showToast({ text: `Il y a déjà ${CHANCE_MAX} fenêtres du hasard. Fermez-en une.` });
      return;
    }
    // OJ7-R2 : la place vient de `arrange` (à côté des autres fenêtres, taille mesurée), à l'ouverture et dans chaque onglet.
    const w: ChanceWin = { id: ++chanceId, kind: k, slot: freeRank(chanceWins().filter((x) => x.kind === k).map((x) => x.slot)), sessions: new WeakMap() };
    setChanceWins((l) => [...l, w]);
    queueMicrotask(() => [...document.querySelectorAll<HTMLElement>(`[data-class-window="${k}"]`)].at(-1)?.focus());
  };
  /** OJ7-R2 : « Dés 2 », « Tirage au sort 2 » dès que deux de la même sorte sont ouvertes (ou que son rang n'est pas le premier). */
  const chanceRank = (w: ChanceWin): number | undefined => shownRank(w.slot, chanceWins().filter((x) => x.kind === w.kind).length);
  const closeChance = (w: ChanceWin, refocus: boolean): void => {
    setChanceWins((l) => l.filter((x) => x !== w));
    if (refocus) document.querySelector<HTMLElement>('button[data-item="class-tools"]')?.focus();
  };
  // OH13 (#27, #31) : rideau et projecteur dans le document, loupe de la séance, par onglet.
  const covers = createCoverHost();
  /** OH17 (O18) : Photo d'une zone ouverte, au doigt (sans cadre) ou par la touche (cadre sur la vue entière). */
  const [photoHow, setPhotoHow] = createSignal<"touch" | "key" | null>(null);
  const closePhoto = (): void => {
    setPhotoHow(null);
    focusStage(props.stages);
  };
  /** OJ61 (O19) : barre d'enregistrement montée, par la vignette (`touch`) ou par la touche (`key`, départ tout de suite).
   *  « Enregistrer » se montre tant que l'essai du démarrage n'a pas dit non (il dure une fraction de seconde). */
  const [recordHow, setRecordHow] = createSignal<"touch" | "key" | null>(null);
  const [recordSound, setRecordSound] = createSignal(false);
  const [recordOk, setRecordOk] = createSignal(props.record !== undefined);
  void props.record?.probe().then(setRecordOk, () => setRecordOk(false));
  const hiddenTools = (): ReadonlySet<string> => (recordOk() ? NONE_HIDDEN : RECORD_HIDDEN);
  /** Lance ou arrête, posée par la barre montée. */
  let recordToggle: (() => void) | null = null;
  const closeRecord = (): void => {
    setRecordHow(null);
    recordToggle = null;
    focusStage(props.stages);
  };
  /** Vignette : montre la barre (déjà montrée : le focus y va). Touche : montre la barre et lance, ou arrête si elle tourne. */
  const openRecord = (how: "touch" | "key"): void => {
    // Moteur qui refuse : la vignette est cachée ; un bouton de profil ou la touche le disent en mots simples.
    if (!recordOk()) return void showToast({ text: RECORD_SAID.unavailable });
    if (recordHow() === null) leaveEditor(() => setRecordHow(how));
    else if (how === "key") recordToggle?.();
    else props.stages.querySelector<HTMLElement>("[data-record] button:not([disabled])")?.focus();
  };
  /** Vignette (`touch`) ou touche (`key`) : ouvre la Photo, ou la range si elle est ouverte. */
  const togglePhoto = (how: "touch" | "key"): void =>
    leaveEditor(() => {
      if (photoHow() === null) setPhotoHow(how);
      else closePhoto();
    });
  const [classTab, setClassTab] = createSignal<ClassTab>("classe");
  const board = () => {
    tick();
    state();
    return ws.active().board;
  };
  // OH46 M4 (#27, #29) : l'outil Formule (toucher la page) ou la sélection (double toucher, Entrée) demandent l'éditeur.
  // Rouvrir lit la source dans le fichier de l'image (bloc `roomboard-formule`) ; une image sans bloc reste une image.
  const onFormulaAsk = (e: Event): void => {
    const ask = (e as CustomEvent<FormulaAsk>).detail;
    if (props.formula === undefined || annotating() || formulaOpen() !== null) return;
    const tab = ws.active();
    const b = tab.board;
    const m = props.stages.getBoundingClientRect();
    const s = b.stage.getBoundingClientRect();
    const toMount = (wx: number, wy: number): { x: number; y: number } => {
      const [x, y] = worldToScreen(b.engine.camera(), wx, wy);
      return { x: x + s.left - m.left, y: y + s.top - m.top };
    };
    const from = { ask, tab, page: b.engine.state().page, textColor: b.engine.textStyle().color };
    if (ask.kind === "new") {
      setFormulaOpen({ ...from, view: { at: toMount(ask.at[0], ask.at[1]), source: "" } });
      return;
    }
    const el = b.doc.element(ask.id);
    const blob = el?.kind === "image" ? tab.assets.get(el.image.asset) : undefined;
    const box = b.doc.bounds([ask.id]);
    if (blob === undefined || box === null) return;
    void blob.arrayBuffer().then((buf) => {
      const f = formulaOf(new Uint8Array(buf));
      if (f === null || formulaOpen() !== null || ws.active() !== tab) return;
      setFormulaOpen({ ...from, ...(f.color === undefined ? {} : { color: f.color }), view: { at: toMount((box.x0 + box.x1) / 2, (box.y0 + box.y1) / 2), source: f.source } });
    });
  };
  props.stages.addEventListener(FORMULA_EVENT, onFormulaAsk);
  onCleanup(() => props.stages.removeEventListener(FORMULA_EVENT, onFormulaAsk));
  const closeFormula = (): void => {
    setFormulaOpen(null);
    focusStage(props.stages);
  };
  /** Couleur courante changée depuis l'ouverture : c'est elle ; sinon celle de la formule rouverte (OS6, F1-7). */
  const formulaTextColor = (o: FormulaOpen): string => o.tab.board.engine.textStyle().color;
  const recolored = (o: FormulaOpen): boolean => formulaTextColor(o) !== o.textColor;
  // Fonction, pas un ternaire dans le JSX : Solid en ferait un `createMemo` lu après la fermeture (« Stale read »).
  const formulaColor = (o: FormulaOpen): string => (recolored(o) ? formulaTextColor(o) : (o.color ?? o.textColor));
  /** La formule rendue se pose dans l'onglet et la page qui l'ont demandée, même s'ils ne se voient plus (une étape) ;
   *  un échec est levé : le calque reste ouvert avec la saisie (OS6, F1-1, F1-3, F1-4). */
  const poseFormula = async ({ ask, tab, page }: FormulaOpen, rendered: RenderedFormula, wanted: () => boolean): Promise<void> => {
    if (!ws.tabs.list().some((t) => t.session === tab)) throw new Error("Son onglet est fermé.");
    const e = tab.board.engine;
    const seen = (): boolean => e.state().page === page;
    const id = await placeFormula({ doc: tab.board.doc, page, assets: tab.assets, run: (c) => e.run(c), replaceElement: (old, c) => e.replaceElement(old, c), wanted, select: (id) => { if (seen()) e.select(unitOf(tab.board.doc, page, id)); } }, rendered, ask);
    if (id === null) throw new Error("Sa page ou la formule d'origine n'existe plus.");
    if (ws.active() !== tab || !seen()) showToast({ text: "La formule est posée sur la page où elle a été ouverte." });
  };

  // OS11 (U3-2) : moteur, document et scène de l'onglet montré, gardés tant qu'il ne change pas : une couche qui lit `board()` se
  // réabonnait et se recalculait à chaque état émis, donc à chaque trait relâché. `PhotoLayer`, sans abonnement à elle, garde `board()`.
  const engineOf = createMemo(() => board().engine);
  const docOf = createMemo(() => board().doc);
  const stageOf = createMemo(() => board().stage);

  /** Média seul sélectionné de l'onglet actif (C14) ; relu à chaque état du moteur et du changement d'onglet. */
  const selectedMedia = () => {
    tick();
    state();
    return ws.active().board.selectedMedia();
  };
  /** Objet 3D seul sélectionné de l'onglet actif (C15, X24) ; relu à chaque état du moteur et changement d'onglet. */
  const selectedModel3d = () => {
    tick();
    state();
    return ws.active().board.selectedModel3d();
  };
  /** OH49 (#10) : solide seul choisi de l'onglet actif (réglages lus dans l'index de la séance) ; relu comme l'objet 3D. */
  const selectedSolid = () => {
    tick();
    state();
    return ws.active().board.selectedSolid();
  };
  const unfoldTarget = createUnfoldTarget();
  /** Clé de la cible de dépliage : onglet actif + racine du solide choisi (l'id change à chaque écriture, la racine non). */
  const unfoldKey = (): string | null => {
    const s = selectedSolid();
    return s === null ? null : `${ws.tabs.active()?.id ?? ""}\u0000${ws.active().board.solidLineage(s.id)}`;
  };
  /** Dernière bascule de la vue éclatée demandée, pas terminée : le bouton la montre tout de suite (comme `unfoldTarget`). */
  const [explodeAsk, setExplodeAsk] = createSignal<boolean | null>(null);
  const solidControls: SolidControls = {
    toggleHidden: () => { const s = ws.active().board.selectedSolid(); if (s) void ws.active().board.setSolidOption("hidden", !s.spec.hidden); },
    toggleColored: () => { const s = ws.active().board.selectedSolid(); if (s) void ws.active().board.setSolidOption("colored", !s.spec.colored); },
    front: () => ws.active().board.solidFront(),
    unfold: (to) => { const k = unfoldKey(); if (k !== null) void unfoldTarget.track(k, to, ws.active().board.animateSolidUnfold(to)); },
    requested: () => { const k = unfoldKey(); return k === null ? null : unfoldTarget.current(k); },
    previewUnfold: (t) => { void ws.active().board.previewSolidUnfold(t); },
    commitUnfold: (t) => { const k = unfoldKey(); if (k !== null) void unfoldTarget.track(k, t, ws.active().board.setSolidUnfold(t)); },
    stepUnfold: (d) => { const s = ws.active().board.selectedSolid(); const k = unfoldKey(); if (s && k !== null) void unfoldTarget.step(k, s.spec.unfold ?? 0, d, (t) => ws.active().board.setSolidUnfold(t)); },
    netPage: (tabs) => { ws.active().board.solidNetPage(tabs); },
    explodeToggle: () => {
      const b = ws.active().board;
      const done = b.explodeToggle();
      setExplodeAsk(b.explodeRequested());
      void done.finally(() => setExplodeAsk(b.explodeRequested()));
    },
    explodeRequested: () => explodeAsk(),
    previewExplode: (t) => { void ws.active().board.previewSolidExplode(t); },
    commitExplode: (t) => { void ws.active().board.setSolidExplode(t); },
    stepExplode: (d) => { void ws.active().board.stepSolidExplode(d); },
    nextPiece: () => { void ws.active().board.nextPiece(); },
    releasePiece: () => { ws.active().board.releasePiece(); },
    setPieceMode: (m) => { ws.active().board.setPieceMode(m); },
    resetPieces: () => { void ws.active().board.resetPieces(); },
    ar: () => { const s = ws.active().board.selectedSolid(); if (s) openAr(solidUsdz(s.spec)); },
  };
  /** Pièce choisie de la vue éclatée, relue avec le solide (la séance réémet son état quand le choix change). */
  const pieceChoice = () => {
    selectedSolid();
    return ws.active().board.pieceChoice();
  };
  /** M14 : « Languettes » est un réglage de séance (jamais écrit dans le solide), gardé hors du panneau qui se remonte. */
  const [solidTabs, setSolidTabs] = createSignal(true);
  /** Commandes de la barre 3D : toujours sur la session active et l'objet sélectionné au moment du geste. */
  const model3dControls: Model3dControls = {
    status: () => {
      const b = ws.active().board;
      const m = b.selectedModel3d();
      return m === null ? "instantane" : b.modelState(m.id);
    },
    message: () => {
      const s = model3dControls.status();
      return s === "sans-webgl" ? NO_WEBGL_MESSAGE : s === "echec" ? MODEL3D_FAILED_MESSAGE : null;
    },
    toggle: () => void ws.active().board.toggleOrbit(),
    reset: () => void ws.active().board.resetModelView(),
  };
  /** Commandes de la barre du média (C14, M22) : toujours sur la session active et le média sélectionné au moment du geste. */
  const mediaControls: MediaControls = {
    status: () => {
      mediaTick();
      const m = selectedMedia();
      return m === null ? "poster" : (ws.active().board.mediaState(m.id)?.status ?? "poster");
    },
    time: () => {
      mediaTick();
      const m = selectedMedia();
      return m === null ? 0 : (ws.active().board.mediaState(m.id)?.time ?? 0);
    },
    toggle: () => {
      const m = selectedMedia();
      if (m !== null) void ws.active().board.media.toggle(m.id, specOf(m.media));
    },
    seek: (t) => {
      const m = selectedMedia();
      if (m !== null) void ws.active().board.media.seek(m.id, t, specOf(m.media));
    },
    set: (settings) => {
      const m = selectedMedia();
      if (m === null) return "aucun média sélectionné";
      const b = ws.active().board;
      return b.engine.run({ type: "SetMedia", id: m.id, ...settings }) === null ? (b.engine.state().error ?? "réglage refusé") : null;
    },
  };

  /** personnalisation-1b (Q21) : grille du brouillon et couleur de la page montrée vers « Mes fonds » ; rien dans le document. */
  const saveGridAsBackground = async (b: BoardSession, grid: GridView): Promise<void> => {
    const ui = props.backgrounds;
    if (ui === undefined) return;
    const kind = grid.levels[0]?.kind ?? "";
    const label = Object.hasOwn(GRID_KIND_LABELS, kind) ? GRID_KIND_LABELS[kind as keyof typeof GRID_KIND_LABELS] : "personnalisée";
    const color = b.doc.page(b.engine.state().page)?.background ?? "#ffffff";
    try {
      await ui.mine.addSource({ color, grid, image: null }, `Grille ${label} — ${stampOf(ui.now())}`, "grid");
      await ws.say(GRID_SAVED_MESSAGE, "info");
    } catch (e) {
      await ws.say(e instanceof Error ? e.message : String(e));
    }
  };

  /** OG69 (G4) : dernière grille utilisée (appliquée, ou retirée par le bouton Grille), rendue par un toucher ; au départ,
   *  la grille neuve du Créateur (carreaux de 40, aimantés). Mémoire de la fenêtre, commune aux onglets. */
  let lastGrid = toGrid(withKind(draftOf(null), "squares")) as GridView;
  const toggleGrid = (): void => {
    const b = ws.active().board;
    const page = b.engine.state().page;
    const cur = b.doc.page(page)?.grid ?? null;
    if (cur !== null) lastGrid = cur;
    b.engine.run({ type: "SetGrid", page, grid: cur === null ? lastGrid : null });
  };
  /** Séance de la grille (E8, CR3) : moteur `b` figé à l'ouverture (jamais `ws.active()` au rappel : chaque onglet a son
   *  moteur) ; le démontage de `GridPanel` coupe l'aperçu sur ce moteur-là. */
  const gridPanelFor = (b: BoardSession): JSX.Element => {
    // OG72 : échelle de la page montrée, lue une fois à l'ouverture (le panneau se ferme si la page ou la version
    // changent). OH62 : les autres pages reçoivent la grille convertie à la leur par le cœur (`from`).
    const scale = gridScaleOf(b.doc.page(b.engine.state().page));
    return (
    <GridPanel
      initial={b.doc.page(b.engine.state().page)?.grid ?? null}
      preview={(g) => b.engine.previewGrid(g)}
      endPreview={() => b.engine.endGridPreview()}
      apply={(grid) => {
        const page = b.engine.state().page;
        const before = b.doc.page(page)?.grid ?? null;
        // Refus du cœur : message dans #etat et rendu au panneau, resté ouvert, aperçu gardé (PC1, CR6).
        if (b.engine.run({ type: "SetGrid", page, grid }) === null) {
          return b.engine.state().error ?? "grille refusée";
        }
        lastGrid = grid ?? before ?? lastGrid;
        setPanel(null);
        return null;
      }}
      applyTo={(grid, target) => {
        // OG72 (G10) : une seule commande, une seule étape ; couleur et fond de chaque page gardés.
        const page = b.engine.state().page;
        const before = b.doc.page(page)?.grid ?? null;
        const pages = target === "all" ? b.doc.pageIds() : [page];
        // « Toutes les pages » vaut aussi pour celles ajoutées ensuite (un cahier entier) : `newPages` dans les deux cas.
        if (b.engine.run({ type: "ApplyGrid", pages, grid, newPages: true, from: page }) === null) {
          return b.engine.state().error ?? "grille refusée";
        }
        lastGrid = grid ?? before ?? lastGrid;
        setPanel(null);
        return null;
      }}
      scale={scale}
      tooFine={(g) => b.engine.gridTooFine(g)}
      onView={(cb) => b.engine.onCamera((c) => cb(c.zoom))}
      cancel={() => setPanel(null)}
      zone={(t) => {
        setPanel(null);
        if (t !== null) b.engine.setZoneTemplate(t);
        b.engine.setTool("grid-zone");
      }}
      saveAsBackground={props.backgrounds === undefined ? undefined : (grid) => void saveGridAsBackground(b, grid)}
    />
    );
  };
  /** Onglet, page ou version qui change pendant la séance (annuler, rétablir, autre écriture) : panneau fermé (E8). */
  const sessionKey = createMemo(() => `${activeId() ?? ""}|${state().page}|${state().version}`);
  createEffect(
    on(
      sessionKey,
      () => {
        if (panel() !== "grid") return;
        closedBySession = true;
        setPanel(null);
      },
      { defer: true },
    ),
  );
  /** Panneau de l'image (C5, I25, I31) : l'image sélectionnée seule à l'ouverture ; fermé si l'onglet, la page ou la
   *  sélection changent, ou si l'image disparaît ; une écriture ne le ferme pas (au contraire de la grille). */
  const [imageTarget, setImageTarget] = createSignal<string | null>(null);
  /** OG23 (T13) : départ demandé par la section Image du panneau d'options (rognage, baguette) ; remis à null à la fermeture. */
  const [imageStart, setImageStart] = createSignal<"crop" | "background" | null>(null);
  const openImage = (start: "crop" | "background" | null): void => {
    setImageStart(start);
    setPanel("image");
  };
  createEffect(on(panel, (p) => { if (p !== "image") setImageStart(null); }, { defer: true }));
  createEffect(
    on(panel, (p) => {
      if (p !== "image") return;
      const id = state().selectionImage ?? null;
      setImageTarget(id);
      if (id === null) setPanel(null);
    }),
  );
  const imageKey = createMemo(() => `${activeId() ?? ""}|${state().page}|${state().selectionImage ?? ""}`);
  createEffect(
    on(
      imageKey,
      () => {
        if (panel() === "image") setPanel(null);
      },
      { defer: true },
    ),
  );
  /** Séance de retouche du moteur `b` (figé à l'ouverture, comme la grille) ; démontée : séance fermée. */
  const imagePanelFor = (b: BoardSession, id: string): JSX.Element => {
    const edit = b.engine.editImage(id);
    if (edit === null) return null;
    const image = (): ImageData | null => {
      state();
      const el = b.doc.element(id);
      return el?.kind === "image" ? el.image : null;
    };
    // OJ83 : le détourage de l'onglet, lié à cette image et à la page montrée à l'ouverture (le panneau se ferme si elle change).
    // Lu sans suivre l'état : relire `state()` ici remonterait le panneau (et fermerait la séance) à chaque état publié.
    const page = untrack(state).page;
    const run = (c: Command): Change | null => b.engine.run(c);
    // Une séance sans détourage (faux des essais d'avant OJ83) : pas de section « Fond ».
    const d = b.detourage as BoardSession["detourage"] | undefined;
    const fond: FondPanel | undefined =
      d === undefined
        ? undefined
        : {
            retirer: () => void d.retirerFond(id, page, run),
            peindre: (t) => void d.peindre(id, page, t, run),
            arreter: () => d.arreter(),
            // L'état et la phrase du contrôleur d'onglet ne valent que pour l'image de son dernier calcul.
            etat: () => (d.cible() === id ? d.etat() : ""),
            message: () => (d.cible() === id ? d.message() : null),
            occupe: () => d.cible() === id && d.occupe(),
            onChange: (cb) => d.onChange(cb),
          };
    return <ImagePanel image={image} version={() => state().version} tick={state} edit={edit} {...(fond === undefined ? {} : { fond })} {...(imageStart() !== null ? { start: imageStart()! } : {})} close={() => setPanel(null)} />;
  };

  // C11a : état de l'annotation et vue de barre venue de `annotate`.
  const ann = props.annotation;
  const [annState, setAnnState] = createSignal<AnnotationState>(ann?.control.state() ?? { active: false, pointer: "draw", screen: null, screens: 1 });
  const [remoteView, setRemoteView] = createSignal<ToolbarView | null>(null);
  if (ann !== undefined) {
    const offChange = ann.control.onChange(() => setAnnState(ann.control.state()));
    const offView = ann.onView(setRemoteView);
    onCleanup(() => {
      offChange();
      offView();
    });
  }
  const annotating = (): boolean => annState().active;
  // La vue de `annotate` est périmée dès la sortie : à la réentrée, elle attend sa première publication.
  createEffect(on(annotating, (a) => { if (!a) setRemoteView(null); }));
  const mode = (): StartMode => (annotating() ? "desktop-annotation" : "board");

  /** Ctrl+Maj+P, `page-number` (Pages) et Ctrl+Maj+L (Calques) : déplie la barre latérale sur l'onglet voulu, change
   *  d'onglet si elle est dépliée sur l'autre, ou la replie si l'onglet est déjà montré. Barre absente du profil montré
   *  (ou ancrée, sans repli) : sans effet. */
  const toggleSidebar = (tab: "pages" | "calques"): void => {
    const island = props.stages.ownerDocument.querySelector<HTMLElement>('[data-island="pages"]');
    if (island === null) return;
    const wasFolded = island.dataset["collapsed"] === "1";
    const tabEl = island.querySelector<HTMLElement>(`[data-side-tab="${tab}"]`);
    const onOther = !wasFolded && tabEl?.getAttribute("aria-selected") === "false";
    if (tabEl === null && tab === "calques") return;
    if (onOther) {
      tabEl?.click();
      return;
    }
    // Barre repliée : toucher l'onglet la déplie (SideBar `openTab`) ; sans onglet, le bouton Déplier.
    if (wasFolded && tabEl !== null) tabEl.click();
    else island.querySelector<HTMLElement>("[data-island-collapse]")?.click();
    if (wasFolded) (tab === "pages" ? island.querySelector<HTMLElement>('.rb-pages-list [aria-current="page"]') : tabEl)?.focus();
  };
  if (props.sidebar !== undefined) props.sidebar.toggle = toggleSidebar;

  // OH12 (DA-6) : contrôleur de présentation ; App seule décide ce qui est montré.
  const presenter = createPresenter({
    screen: props.present?.fullscreen ?? webFullscreen(props.stages.ownerDocument),
    engine: () => ws.active().board.engine,
    f5: props.present?.f5 ?? false,
    // T9 (I3, #34) : F5 entre comme Ctrl+Maj+Entrée, par l'action (brouillon de profil quitté par `leaveEditor`).
    request: () => host.runAction("present"),
  });
  const [presenting, setPresenting] = createSignal(false);
  const classToolsButton = () => props.stages.ownerDocument.querySelector<HTMLElement>('button[data-item="class-tools"]');
  presenter.onChange((on) => {
    setPresenting(on);
    if (on) setPanel(null);
  });
  // T9 (M5) : pendant la présentation, aucun panneau ne reste ouvert (`?` et raccourcis de panneau compris).
  createEffect(() => {
    if (presenting() && panel() !== null) setPanel(null);
  });
  // OH14 (DA-3, DA-6) : séance du temps, une par fenêtre de l'application ; elle survit aux pages, aux onglets et à la
  // présentation. La fenêtre n'est pas un panneau (`Panel`) : un panneau ouvert ou la présentation ne la ferment pas.
  let chimePort: ChimePort | null | undefined;
  const time = createTimeWindows({
    now: () => performance.now(),
    wallClock: () => new Date(),
    schedule: (ms, fn) => {
      const id = setTimeout(fn, ms);
      return () => clearTimeout(id);
    },
    chime: () => (chimePort === undefined ? (chimePort = webChime(props.stages.ownerDocument.defaultView ?? window)) : chimePort),
    // #26 : jamais `nextOrAdd` (aucune page ajoutée) ; en présentation, la page suivante ajustée ; en annotation, rien.
    nextPage: () => {
      if (annotating()) return;
      // La séance n'arrête pas une exception de la page : gardée ici, la fin reste montrée (onglet Minuteur, annonce).
      try {
        if (presenter.active()) presenter.swipe("next");
        else void ws.active().board.engine.nextPage();
      } catch {
        // Page suivante impossible : le temps écoulé reste montré et annoncé.
      }
    },
  });
  // OJ7 : chaque clic sur Minuteur, Chronomètre ou Horloge ouvre une fenêtre neuve (sa séance, sa place) ; la liste se relit à chaque changement.
  const [timeWins, setTimeWins] = createSignal<readonly TimeWin[]>(time.list(), { equals: false });
  const [timeVer, bumpTimeVer] = createSignal(0);
  onCleanup(
    time.onChange(() => {
      setTimeWins([...time.list()]);
      bumpTimeVer((v) => v + 1);
    }),
  );
  // T8bis : App démontée, aucun minuteur planifié ne lui survit (toutes les séances s'arrêtent).
  onCleanup(() => time.dispose());
  // OJ7 : les fenêtres du temps s'enregistrent dans chaque fichier écrit et se rouvrent (arrêtées) à l'ouverture.
  ws.bindWindows({
    snapshot: () => {
      const t = time.snapshot();
      return t.length === 0 ? null : { version: 1, time: t };
    },
    restore: (f) => time.restore(f.time),
  });
  onCleanup(() => ws.bindWindows(null));
  const [timeArea, setTimeArea] = createSignal<Box>({ w: 0, h: 0 });
  const timeLimits = (): WindowLimits => ({ min: TIME_WINDOW_MIN, area: timeArea() });
  /** #9 : coin haut droit de la case, sous les îlots (`popTop`). */
  const timeHome = (): WindowRect => fitWindow(startRect(timeArea(), popTop(), TIME_WINDOW_SIZE), timeLimits());
  /** Place de départ d'une fenêtre : celle du rang, décalée en cascade de la précédente. */
  const timeStart = (w: TimeWin): WindowRect => cascadeRect(timeHome(), w.slot, timeLimits());
  const timeShown = (w: TimeWin): WindowRect => {
    timeVer();
    return w.rect === null ? timeStart(w) : fitWindow(w.rect, timeLimits());
  };
  /** #5 (OJ7) : ouvre une fenêtre neuve sur l'onglet, avec le focus ; rien en annotation. */
  const openTime = (tab: TimeTab): void => {
    if (annotating()) return;
    if (time.full()) {
      showToast({ text: `Il y a déjà ${TIME_WINDOWS_MAX} fenêtres du temps. Fermez-en une.` });
      return;
    }
    // La fenêtre neuve se pose à côté de la précédente (rangée suivante, précédente rétrécie sur une case étroite, puis cascade).
    const lim = timeLimits();
    const size = fitWindow({ ...timeHome(), ...TIME_WINDOW_SIZE }, lim);
    const list = time.list();
    const { fresh, prev } = placeFolding((avoid) => placeNext(list.map((x) => timeShown(x)), size, timeHome(), lim, { obstacles: fixedRects(null), avoid }));
    const last = list.at(-1);
    if (prev !== undefined && last !== undefined) time.place(last.id, prev);
    const w = time.add(tab, fresh);
    queueMicrotask(() => props.stages.ownerDocument.querySelector<HTMLElement>(`[data-time-window="${w.id}"]`)?.focus({ preventScroll: true }));
  };
  let timeHost: HTMLDivElement | undefined;
  /** #9 : la case mesurée au montage et à chaque changement de taille ; une fenêtre déplacée est rebornée. */
  const measureTime = (): void => {
    if (timeHost === undefined) return;
    setTimeArea({ w: Math.round(timeHost.clientWidth), h: Math.round(timeHost.clientHeight) });
    for (const w of time.list()) if (w.rect !== null) time.place(w.id, fitWindow(w.rect, timeLimits()));
  };
  let lastFade: FadeDelay | null = null;
  // Retient le dernier délai choisi au panneau d'options (« Stylo éphémère » le reprend).
  createEffect(() => {
    const f = state().itemStyle?.inkFade ?? "off";
    if (f !== "off") lastFade = f;
  });

  const local = createLocalToolbarHost(
    {
      engine: () => ws.active().board.engine,
      runFile: (cmd) => void ws.active().files.run(cmd),
      // P17 : un dépôt HTML5 sur la zone en annotation va au contrôleur (sortie d'abord) ; sinon l'import ordinaire.
      importFiles: (files, at) => void (ann !== undefined && annotating() ? ann.control.dropOnZone(files, at ?? null) : ws.importFiles(files, at)),
      insertPages: () => void ws.insertPages(),
      resetBars: () => resetBars(),
      exportPdf: (whole) => void (whole === true ? ws.exportPdf({ wholePages: true }) : ws.exportPdf()),
      recognizeText: () => recognizeText(),
      pageElementIds: () => ws.active().board.doc.elementIds(ws.active().board.engine.state().page),
      // OJ85 (déc. 8, 9) : « Page effacée. » et son bouton Annuler, mode de la gomme.
      notify: (m) => showToast(m),
      exportBoard: (format) => void ws.exportBoard(format),
      editOriginal: () => void ws.editOriginal(),
      selection: (a) => ws.selection(a),
      toggle: (p) => leaveEditor(() => setPanel((cur) => (cur === p ? null : p))),
      toggleGrid,
      toggleSidebar,
      present: (from) => {
        if (!annotating()) leaveEditor(() => presenter.enter(from));
      },
      ephemeralPen: () => {
        const e = ws.active().board.engine;
        const fade = ephemeralFade(e.itemStyle().inkFade, lastFade);
        lastFade = fade;
        e.setTool("pen");
        e.setItemStyle({ inkFade: fade });
      },
      instrument: (kind) => {
        if (!annotating()) leaveEditor(() => instruments.pose(ws.active().board, kind));
      },
      calculator: () => {
        if (!annotating()) leaveEditor(openCalc);
      },
      curve: () => {
        if (!annotating() && props.calculator !== undefined) leaveEditor(() => setCurvesOpen((o) => !o));
      },
      // OH47 (#30) : planche du Géoplan (un SetGrid, une étape ; même grille : aucune), puis Tracé en Élastique.
      geoboard: () => {
        if (annotating()) return;
        leaveEditor(() => {
          const b = ws.active().board;
          const page = b.engine.state().page;
          const view = b.doc.page(page);
          const grid = geoplanGrid(view?.grid ?? null, gridScaleOf(view));
          if (grid !== null) b.engine.run({ type: "SetGrid", page, grid });
          b.engine.setTool("trace");
          b.engine.setElastic(b.engine.state().elastic ?? DEFAULT_ELASTIC);
        });
      },
      timeWindow: openTime,
      chance: (kind) => {
        if (!annotating()) leaveEditor(() => openChance(kind));
      },
      cover: (kind) => {
        if (!annotating()) leaveEditor(() => covers.toggle(board(), kind));
      },
      // OH17 (O18) : la vignette « Photo » ouvre la couche, ou la range si elle est ouverte.
      photo: () => {
        if (!annotating()) togglePhoto("touch");
      },
      // OJ61 (O19) : la vignette « Enregistrer » montre la barre rouge.
      record: () => {
        if (!annotating()) openRecord("touch");
      },
      ...(ann === undefined ? {} : { annotation: ann.control }),
    },
    shownProfile,
  );
  /** OG73 (D40) : le mode Axe se ferme par Échap (la page ne change pas) : le focus revient à « Symétrique » de la barre
   *  d'objet, ou à la scène si la barre est cachée. T21 : après
   *  une copie écrite (version du document changée), le focus reste sur la scène, où les flèches bougent la copie. */
  let mirrorFrom: number | undefined;
  createEffect(
    on(
      () => state().mirroring === true,
      (now, was) => {
        if (now) mirrorFrom = state().version;
        if (was !== true || now) return;
        const written = mirrorFrom !== undefined && state().version !== mirrorFrom;
        mirrorFrom = undefined;
        if (written) return;
        const a = props.stages.ownerDocument.activeElement;
        if (a !== props.stages && a !== null && a !== props.stages.ownerDocument.body) return;
        // Le bouton vit dans la barre d'objet (OG41) ; barre cachée pendant un geste : le focus reste à la scène.
        const b = props.stages.ownerDocument.querySelector<HTMLElement>('[data-object-bar] [data-selection-action="mirror"]');
        if (b !== null && b.closest("[hidden]") === null) b.focus();
        else focusStage(props.stages);
      },
      { defer: true },
    ),
  );
  /** OH17 (O18) : photo du cadre vers sa destination (onglet actif), puis la couche se range et l'App dit le résultat. */
  const photoTake = async (dest: PhotoDestination, frame: PhotoFrame): Promise<void> => {
    const tab = ws.active();
    const b = tab.board;
    const said = await takePhoto(dest, frame, {
      camera: () => b.engine.camera(),
      page: () => b.engine.state().page,
      image: async (w, h, paint) => {
        const c = browserExportCanvas(w, h);
        try {
          return paint(c.ctx) ? new Blob([(await c.png()) as BlobPart], { type: "image/png" }) : null;
        } finally {
          c.release();
        }
      },
      paint: (ctx, rect, scale) => b.engine.paintMagnified(ctx, rect, scale),
      putAsset: (blob) => tab.assets.put(blob),
      run: (cmd) => b.engine.run(cmd),
      layout: () => {
        const v = b.doc.page(b.engine.state().page);
        return v === null ? null : pageLayoutOf(v);
      },
      showPage: (id) => void b.engine.showPage(id),
      select: (ids) => b.engine.select(ids),
      copy: (image) => writeImage(navigator, image),
    });
    closePhoto();
    showToast({ text: said });
  };
  const remote = ann === undefined ? local : ann.remote(local);
  /** P21 : en annotation, la barre parle à `annotate` ; sinon au moteur local. */
  const pick = (): ToolbarHost => (annotating() ? remote : local);
  const chargerElement = async (tab: TabSession, id: string): Promise<SourceLue | null> => {
    const el = tab.board.doc.element(id);
    if (el?.kind !== "image") return null;
    const s = await chargerImageLue(tab.board.engine.state().page, el.image, el.transform, { assets: tab.assets, decode: (b, k) => decodeImage(b, k) });
    return s === null ? null : { ...s, idImage: id };
  };
  /** OI77 (D16) : cache de l'image d'origine : couleur du fond de la page lue ; rang juste au-dessus de l'image (0 pour le fond). */
  const caches = (tab: TabSession) => ({
    fond: (page: string) => tab.board.doc.page(page)?.background ?? "#ffffff",
    rang: (page: string, id: string | null) => (id === null ? 0 : tab.board.doc.elementIds(page).indexOf(id) + 1),
  });
  /** OI77 (D16) : cache ou montre l'image d'origine de la page montrée, en une étape d'annulation. */
  const toggleSourceCover = (): void => {
    const tab = ws.active();
    const c = cachesDeLecture(tab.board.doc, tab.board.engine.state().page);
    if (c !== null) tab.board.engine.runAll([basculeCaches(c)]);
  };
  /** OI77 (D8) : ce qu'il faut pour lire la page montrée de l'onglet actif (son fond, puis ses images). */
  const pageALire = (tab: TabSession): DepsPageLue => {
    const page = tab.board.engine.state().page;
    return {
      page,
      backdrop: tab.board.doc.page(page)?.backdrop ?? null,
      imageIds: tab.board.doc.elementIdsOfKind(page, "image").filter((id) => tab.board.doc.element(id)?.kind === "image"),
      // OI69 : même critère que les cadres web (`visible`, board-session) : le nom de l'asset de l'image.
      estWeb: (id) => {
        const el = tab.board.doc.element(id);
        const name = tab.board.doc.asset(el?.kind === "image" ? el.image.asset : "")?.name ?? "";
        return el?.kind === "image" && isActivityOrWebAssetName(name);
      },
      rendrePdf: (asset, index, scale, w, h) => ws.pdfPageBitmap(tab, asset, index, scale, w, h) as Promise<SourceLue["image"] | null>,
      decoderFond: async (asset) => {
        const blob = tab.assets.get(asset);
        return blob === undefined ? null : (await decodeImage(blob, kindOfMime(blob.type) ?? "png")).bitmap;
      },
      chargerImage: (id) => chargerElement(tab, id),
    };
  };
  /** OI77 (D11) : bouton, raccourci et action de la barre d'objet : l'image sélectionnée seule, sinon la page montrée. */
  // OJ7 : parcours de la page gardé par (document, page, version) : un glisser republie l'état à chaque pas sans changer
  // le document ; sans cette mémoire, chaque pas relisait tous les éléments de la page (oh29, 200 éléments).
  let coverMemo: { doc: unknown; page: string; version: number; value: "shown" | "hidden" | null } | null = null;
  const sourceCoverState = (): "shown" | "hidden" | null => {
    if ((state().selection?.length ?? 0) === 0) return null; // la barre d'objet n'existe que pour une sélection
    // L'état publié (`state()`) et non `engine.state()`, qui recalcule tout l'état du moteur (bornes de la sélection
    // comprises) : appelé à chaque pas d'un glisser, il coûtait ~13 ms par pas sur 200 éléments (oh29, OJ7).
    const s = state();
    const doc = ws.active().board.doc;
    if (coverMemo !== null && coverMemo.doc === doc && coverMemo.page === s.page && coverMemo.version === s.version) return coverMemo.value;
    const c = cachesDeLecture(doc, s.page);
    const value = c === null ? null : c.visible ? "shown" : "hidden";
    coverMemo = { doc, page: s.page, version: s.version, value };
    return value;
  };
  const recognizeText = (): void => void lancerLecture(reco, state().selectionImage ?? null, () => ws.active(), pageALire);
  // OI77 (D6 à D11, D15) : lecture du texte d'une image ; `lireTexte` n'est chargé qu'au premier clic.
  const reco = createReconnaissance({
    lire: async (image, langue, o) => (await import("../reconnaissance/lire")).lireTexte(image, langue, o),
    langue: () => optionSettings.textLanguage(),
    // L'onglet est pris au lancement : changer ou fermer l'onglet pendant la lecture ne déplace pas la pose.
    cible: () => {
      const tab = ws.active();
      return {
        engine: tab.board.engine,
        couleur: () => tab.board.engine.textStyle().color,
        vivant: () => ws.tabs.list().some((t) => t.session === tab),
        charger: (id) => chargerElement(tab, id),
        cache: caches(tab),
      };
    },
    say: (text) => showNotice(text),
  });
  // OI77 (D12) : la page montrée (jamais la sélection d'un autre onglet) est lue à l'ouverture d'un scan choisi « modifiable ».
  props.bindScanReader?.(() => {
    if (reco.etat().enCours) return false; // une autre lecture tourne : celle-ci ne partirait pas
    void lancerLecture(reco, null, () => ws.active(), pageALire);
    return true;
  });
  const [lecture, setLecture] = createSignal(reco.etat());
  onCleanup(reco.onChange(() => setLecture(reco.etat())));
  const host: ToolbarHost = {
    setTool: (tool, preset) => {
      pick().setTool(tool, preset);
      if (FOCUS_TOOLS.has(tool)) focusStage(props.stages);
    },
    runAction: (id) => pick().runAction(id),
    dropFiles: (files, at) => pick().dropFiles(files, at),
    setMode: (m) => pick().setMode(m),
    tableFill: (f) => pick().tableFill(f),
    fillColor: (c) => pick().fillColor(c),
    fillTolerance: (v) => pick().fillTolerance(v),
    textFormat: (a) => pick().textFormat(a),
    selection: (a) => {
      pick().selection(a);
      if ((a === "mirror" && state().mirroring === true) || (a === "rotation-center" && state().centering === true)) focusStage(props.stages);
    },
    imagePanel: () => pick().imagePanel(),
    recognizeText: () => recognizeText(),
    toggleSourceCover: () => toggleSourceCover(),
    // Seulement si le contrôleur actif l'a : sinon le segment inactif rejoue l'action (repli de PointerSwitch).
    get pointer() {
      const p = pick().pointer;
      return p === undefined ? undefined : (m: PointerMode) => p(m);
    },
  };
  // Panneau fermé à l'entrée ; profil renvoyé à `annotate` s'il change pendant l'annotation (RF5).
  createEffect(
    on(
      annotating,
      (a) => {
        if (!a) return;
        setPanel(null);
        clearToast();
      },
      { defer: true },
    ),
  );
  createEffect(on(() => props.active.profile(), (p) => { if (annotating()) ann?.control.sendProfile(p); }, { defer: true }));
  // personnalisation-1b (Q28) : Ctrl+Maj+F (Cmd+Maj+F sous macOS) ouvre ou ferme la fenêtre des fonds, hors champ de
  // saisie et hors annotation ; OG25 (déc. 27) : Ctrl+Maj+H coupe ou rallume la gomme automatique à la paume, avec un
  // avis. Écoutés ici, jamais par le moteur.
  onMount(() => onCleanup(watchStageFocus(props.stages)));
  // OJ7-R4 : un toucher sur un bouton juste après un trait n'est plus perdu (repli quand le navigateur ne donne pas le clic).
  onMount(() => onCleanup(installTouchTap(props.stages.ownerDocument)));
  onMount(() => {
    measureTime();
    const win = props.stages.ownerDocument.defaultView;
    win?.addEventListener("resize", measureTime);
    const ro = typeof ResizeObserver === "function" && timeHost !== undefined ? new ResizeObserver(measureTime) : null;
    if (ro !== null && timeHost !== undefined) ro.observe(timeHost);
    onCleanup(() => {
      win?.removeEventListener("resize", measureTime);
      ro?.disconnect();
    });
  });
  onMount(() => {
    const onShortcut = (e: KeyboardEvent): void => {
      const key = { key: e.key, code: e.code, ctrlKey: e.ctrlKey, metaKey: e.metaKey, shiftKey: e.shiftKey, altKey: e.altKey, isComposing: e.isComposing, target: e.target instanceof HTMLElement ? e.target : null };
      // OG69 (G4, G5 ; HE5 levée) : Ctrl+' bascule la grille, Ctrl+Maj+' ouvre le Créateur, Alt+G bascule l'aimant.
      const grid = annotating() ? null : gridKey(key);
      // Créateur ouvert : la grille du document ne change pas sous le brouillon (Ctrl+', Alt+G sans effet ; Ctrl+Maj+' le ferme).
      if (grid !== null) {
        e.preventDefault();
        // Les actions de la barre (`ACTIONS`) ; Créateur ouvert, seul Ctrl+Maj+' agit (il le ferme).
        if (!e.repeat && (panel() !== "grid" || grid === "grid")) host.runAction(grid);
        return;
      }
      // OH45 (#29) : J, Q, U, C posent un instrument (lettres seules, hors champ, hors annotation).
      const inst = annotating() ? null : instrumentKey(key);
      if (inst !== null) {
        e.preventDefault();
        if (!e.repeat) host.runAction(inst);
        return;
      }
      // OH46 (#21) : N ouvre ou ferme la calculatrice (lettre seule, hors champ, hors annotation).
      if (!annotating() && calculatorKey(key)) {
        e.preventDefault();
        if (!e.repeat) host.runAction("calculator");
        return;
      }
      // OH13 (#20, #21) : Alt+R, Alt+P, Alt+L ; Ctrl+Maj+R dans l'application seulement (`present.f5` = application).
      const cov = annotating() ? null : coverKey(key, props.present?.f5 ?? false);
      if (cov !== null) {
        e.preventDefault();
        if (!e.repeat) host.runAction(cov);
        return;
      }
      // OH17 (O18) : Alt+Maj+P ouvre la Photo, cadre sur la vue entière (hors champ, hors annotation) ; ouverte, la range.
      if (!annotating() && photoKey(key)) {
        e.preventDefault();
        if (!e.repeat) togglePhoto("key");
        return;
      }
      // OJ61 (O19) : Alt+Maj+E lance l'enregistrement (barre montrée), puis l'arrête (hors champ, hors annotation).
      if (!annotating() && recordKey(key)) {
        e.preventDefault();
        if (!e.repeat) openRecord("key");
        return;
      }
      // OI77 (D11) : Alt+Maj+L lit l'image sélectionnée seule, sinon la page (hors champ, hors annotation).
      const texte = annotating() ? null : textKey(key);
      if (texte !== null) {
        e.preventDefault();
        if (!e.repeat) {
          if (texte === "source-cover") toggleSourceCover();
          else host.runAction("recognize-text");
        }
        return;
      }
      const action = annotating() ? null : appShortcut(key);
      if (action === "palm-eraser") {
        e.preventDefault();
        if (e.repeat) return;
        const on = !optionSettings.palmEraser();
        optionSettings.setPalmEraser(on);
        showToast({ text: on ? PALM_ERASER_LABELS.on : PALM_ERASER_LABELS.off });
        return;
      }
      if (action === "class-tools") {
        e.preventDefault();
        if (!e.repeat && !presenting()) leaveEditor(() => setPanel((cur) => (cur === "class-tools" ? null : "class-tools")));
        return;
      }
      if (action === "present") {
        e.preventDefault();
        if (!e.repeat) host.runAction("present");
        return;
      }
      // OJ85 (déc. 9) : Ctrl+Maj+X efface la page ; Maj+E choisit la Gomme et passe de « partie » à « objet entier ».
      if (action === "page-clear") {
        e.preventDefault();
        if (!e.repeat) host.runAction("page-clear");
        return;
      }
      if (!annotating() && eraserModeKey(key)) {
        e.preventDefault();
        if (!e.repeat) host.runAction("eraser-switch");
        return;
      }
      if (props.backgrounds === undefined || action !== "backgrounds") return;
      e.preventDefault();
      leaveEditor(() => setPanel((cur) => (cur === "backgrounds" ? null : "backgrounds")));
    };
    window.addEventListener("keydown", onShortcut);
    onCleanup(() => window.removeEventListener("keydown", onShortcut));
    // OH12 (#28) : touches de présentation en capture, avant le moteur et `pageShortcut` (main.ts:438-447).
    const onPresentKey = (e: KeyboardEvent): void => {
      if (!annotating() && presenter.key(e)) e.stopImmediatePropagation();
    };
    window.addEventListener("keydown", onPresentKey, { capture: true });
    onCleanup(() => window.removeEventListener("keydown", onPresentKey, { capture: true }));
  });

  // Mode de démarrage (U14, C1 P10) : une seule fois, au montage ; changer de profil ensuite ne le rejoue pas (P11).
  host.setMode(resolveStartMode(props.active.profile(), props.active.capabilities()).mode);
  const actions = createProfileActions({
    store: props.store,
    active: props.active,
    files: props.profileFiles,
    shell: props.shell,
    builtins: BUILTIN_PROFILES,
    warn: (m) => console.warn(m),
  });

  /** design-l3 (L3-3) : la page dessine le profil montré ; le mode de démarrage et l'envoi à `annotate` gardent le profil actif. */
  const profile = shownProfile;
  const size = () => profile().interface.buttonSize;
  /** design-l4 (L4-3) : une barre de rôle `annotation` n'est jamais montrée au tableau, ni ancrée ni flottante. */
  const boardBars = createMemo(() => profile().toolbars.filter((b) => b.role !== ANNOTATION_ROLE));
  const firstToolsBar = createMemo(() => profile().toolbars.find((x) => x.role === "tools"));
  /** C11a (P20), design-l4 (L4-2) : en annotation, la seule barre montrée est `annotationBarOf` (barre d'annotation, sinon
   *  première barre `tools`, flottante posée en haut) : la même que `main.ts` mesure pour la bande de la coque. */
  const annotationBar = createMemo((): Bar | null => annotationBarOf(profile()));
  const shownDocked = createMemo((): readonly Bar[] => {
    if (presenting() || !annotating()) return [];
    const b = annotationBar();
    return b === null ? [] : [b];
  });
  const shownFloating = createMemo((): readonly Bar[] => (annotating() || presenting() ? [] : boardBars()));
  const grid = createMemo(() => layoutFor(shownDocked()));

  /** Vue de la barre (C3) ; C11a : en annotation, celle de `annotate`, avec l'état de l'annotation. */
  const view = (): ToolbarView => {
    tick();
    const a = annState();
    const base: ToolbarView = a.active
      ? (remoteView() ?? { ...state(), canPaste: false })
      : { ...state(), canPaste: ws.canPaste(), sidebarOpen: sidebarOpen(), inkFade: state().itemStyle?.inkFade ?? "off", presenting: presenting(), covers: covers.flags(board(), state()) };
    return ann === undefined
      ? base
      : {
          ...base,
          annotation: { active: a.active, pointer: a.pointer, screens: a.screens, frozen: a.frozen === true, live: a.live !== false, sendTarget: a.sendTarget ?? "origin" },
        };
  };

  /** OG41 : vue de la barre d'objet ; sans cadre pendant « Modifier les points » (OG33 : Suppr y retire des points, pas l'objet). */
  const objectView = () => ({ ...view(), selectionBounds: state().lineEditing != null ? null : state().selectionBounds, sourceCover: sourceCoverState() });
  /** OG41 (D20) : rectangles fenêtre des barres flottantes hors des îlots (média, objet 3D), lus à l'appel. */
  const popoverRects = (): readonly Rect[] => visibleRects(props.stages.ownerDocument, POPOVER_OBSTACLES);
  /** OH13 (#25, #37) : en Présenter, la bande basse et la petite barre, à éviter par les commandes de la couche des caches. */
  const presentObstacles = (): readonly Rect[] => visibleRects(props.stages.ownerDocument, "[data-present-band], [data-present-bar]");

  /** C1 (P18), design-l4 (L4-4) : préréglages dans la barre montrée en annotation, dans la première barre `tools` au tableau. */
  const presetsBarId = createMemo(() => (annotating() ? annotationBar()?.id : firstToolsBar()?.id));
  const toolbarOf = (bar: Bar, collapsed?: Accessor<boolean>): JSX.Element => (
    <Toolbar
      bar={bar}
      caps={props.active.capabilities}
      view={view}
      size={size}
      host={host}
      presets={bar.id === presetsBarId() ? () => profile().presets : undefined}
      mode={mode}
      {...(collapsed !== undefined ? { collapsed } : {})}
    />
  );
  /** Rendu d'une barre selon son rôle (table) ; tout autre rôle est une barre d'outils. design-l2 (L2-6) : `menu`. */
  /** Page montrée de l'onglet actif, branchée sur le moteur ; « Retirer » montre d'abord la page visée (le moteur retire la montrée). */
  const pagesPort: PagesPort = {
    ids: () => {
      tick();
      state();
      return ws.active().board.doc.pageIds();
    },
    shown: () => state().page,
    layout: () => state().pageLayout ?? "landscape",
    fixedByBackdrop: () => {
      state();
      return ws.active().board.doc.page(state().page)?.backdrop?.kind === PDF_PAGE_KIND;
    },
    show: (id) => void ws.active().board.engine.showPage(id),
    move: (id, to) => void ws.active().board.engine.movePage(id, to),
    duplicate: (id) => void ws.active().board.engine.duplicatePage(id),
    remove: (id) => {
      const e = ws.active().board.engine;
      if (e.showPage(id)) e.removePage();
    },
    addAfter: (id) => void ws.active().board.engine.addPage(id),
    setLayout: (m: PageLayout) => void ws.active().board.engine.setPageMode(m),
    // Le mode de la page montrée change son cadre : sa miniature gardée est refaite, même sans version neuve.
    thumb: async (id, width) => thumbsFor(ws.active()).get(id, width, id === state().page ? (state().pageLayout ?? "landscape") : undefined),
  };
  /** Onglet Calques : lignes de la page montrée, sélection et glisser branchés sur le moteur. */
  const [layersDue, bumpLayers] = createSignal(undefined, { equals: false });
  const layerRows = createLayerRows(() => bumpLayers());
  onCleanup(() => layerRows.dispose());
  const layersPort: LayersPort = {
    rows: () => {
      tick();
      state();
      layersDue();
      // OH49 (GC3) : un solide porte son nom dans la liste.
      return layerRows.rows(ws.active().board.doc, state().page, (id) => ws.active().board.solidOf(id));
    },
    selected: () => state().selection ?? [],
    select: (ids) => ws.active().board.engine.select(ids),
    drop: (key, slot, shown) => {
      const b = ws.active().board;
      const t = dropTarget(b.doc, state().page, key, slot, shown);
      if (t !== null) b.engine.restack(t.ids, t.to);
    },
  };
  /** DA7 : une écriture sur la page montrée refait sa miniature (les autres restent gardées). */
  createEffect(
    on(
      () => state().version,
      () => thumbsFor(ws.active()).invalidate([state().page]),
      { defer: true },
    ),
  );
  const BY_ROLE: Readonly<Record<string, (bar: Bar, collapsed?: Accessor<boolean>, expand?: () => void) => JSX.Element>> = {
    pages: (bar, collapsed, expand) => {
      createEffect(() => setSidebarOpen(collapsed === undefined || !collapsed()));
      onCleanup(() => setSidebarOpen(false));
      return (
        <SideBar
          bar={bar}
          collapsed={collapsed ?? (() => false)}
          caps={props.active.capabilities}
          {...(expand !== undefined ? { expand } : {})}
          view={view}
          host={host}
          pages={pagesPort}
          layers={layersPort}
          size={size}
          {...(props.device !== undefined ? { store: props.device } : {})}
        />
      );
    },
    [MENU_ROLE]: (bar) => <MenuBar bar={bar} items={() => itemsForMode(bar, props.active.capabilities(), mode())} view={view} size={size} host={host} />,
  };
  const barOf = (bar: Bar, collapsed?: Accessor<boolean>, expand?: () => void): JSX.Element =>
    Object.hasOwn(BY_ROLE, bar.role) ? BY_ROLE[bar.role]!(bar, collapsed, expand) : toolbarOf(bar, collapsed);
  /** design-l2 : ce qui change la largeur d'un îlot centré (pages) ou sa rangée contextuelle (outil) : remesure. */
  /** T16 (design-l4) : haut des panneaux passagers (`--rb-pop-top` de rb.css), sous l'îlot d'outils descendu. */
  const [epoch, setEpoch] = createSignal(0);
  /** OI61 (D6, D18) : remet à leur place de départ les barres du profil montré et le panneau d'options ; l'appareil seul, jamais le profil. */
  const resetBars = (): void => {
    const pid = profile().id;
    for (const b of profile().toolbars) optionSettings.setIsland(pid, b.id, NO_ISLAND);
    optionSettings.setIsland(pid, "options", NO_ISLAND);
    setEpoch((e) => e + 1);
  };
  const [popTop, setPopTop] = createSignal(88);
  const islandWatch = createMemo(() => `${state().pageCount}|${state().tool}|${state().pageLayout}`);

  return (
    <div
      class="rb-layout"
      data-mode={annotating() ? "annotation" : presenting() ? "present" : "board"}
      data-panneau={panel() === "editor" ? "profils" : undefined}
      style={{ "grid-template-areas": grid().areas, "grid-template-columns": grid().columns, "grid-template-rows": grid().rows, "--rb-pop-top": `${popTop()}px` }}
    >
      <For each={shownDocked()}>{(bar) => <div class="rb-slot" style={{ "grid-area": bar.id }}>{barOf(bar)}</div>}</For>
      {props.stages}
      <IslandLayer
        bars={shownFloating}
        render={(bar, collapsed, expand) => barOf(bar, collapsed, expand)}
        head={
          <TabsBar
            tabs={tabs}
            active={activeId}
            activate={(id) => {
              leaveEditing(); // avant : la zone de l'onglet quitté ne reste ni visible ni ouverte à la frappe
              ws.tabs.activate(id);
            }}
            close={(id) => void ws.close(id)}
            newTab={() => void ws.newBlank()}
          />
        }
        status={<p id="etat" role="status">{state().error ?? ""}</p>}
        profileId={() => profile().id}
        epoch={epoch}
        active={() => state().tool}
        onDone={() => focusStage(props.stages)}
        {...(props.device !== undefined ? { store: props.device } : {})}
        size={size}
        sheetOpen={() => panel() === "editor"}
        watch={islandWatch}
        extra={(sideStart, above, islands) => (
          <>
          <OptionsPanel
            foldRef={(fold) => (foldOptions = fold)}
            engine={() => board().engine}
            state={state}
            element={(id) => ws.active().board.doc.element(id)}
            presets={() => profile().presets}
            size={size}
            profileId={() => profile().id}
            epoch={epoch}
            settings={optionSettings}
            annotating={annotating}
            sideStart={sideStart}
            above={above}
            islands={islands}
            onDone={() => focusStage(props.stages)}
            hidden={() => panel() !== null}
            openLink={(url) => props.shell.openLink?.(url)}
            openImage={openImage}
            media={() => <Show when={selectedMedia()}>{(m) => <MediaBar media={m().media} controls={mediaControls} />}</Show>}
            isSolid={() => selectedSolid() !== null}
            zoneGrid={(t) => board().applyZoneTemplate(t)}
            gridScale={() => gridScaleOf(board().doc.page(state().page))}
            solid={() => <Show when={selectedSolid()}>{(s) => <SolidBar spec={s().spec} controls={solidControls} tabs={solidTabs} setTabs={setSolidTabs} piece={pieceChoice} />}</Show>}
            model3d={() => (
              <Show when={selectedSolid() === null ? selectedModel3d() : null}>
                {(m) => <Model3dBar name={ws.active().board.doc.asset(m().model3d.asset)?.name ?? "Modèle 3D"} controls={model3dControls} />}
              </Show>
            )}
          />
          <LectureTexte etat={lecture} annuler={() => reco.annuler()} />
          {/* OG41 (DA3) : barre d'objet par portail dans .rb-stages, collée à la sélection ; obstacles : les îlots et les barres de média. */}
          <ObjectBar
            view={objectView}
            host={host}
            engine={engineOf}
            stage={stageOf}
            mount={props.stages}
            obstacles={() => [...islands(), ...popoverRects()]}
          />
          {/* OH46 (M2, DA-4) : rangée de symboles de maths pendant la saisie, dans .rb-stages, posée dans la partie visible. */}
          <MathSymbolsRow editor={() => board().textEditor} engine={engineOf} mount={props.stages} obstacles={() => [...islands(), ...popoverRects()]} />
          {/* OH45 (DA-1) : couche des instruments et barre de l'instrument choisi, dans .rb-stages, au-dessus de #stage ; aucune en annotation. */}
          <Show when={!annotating()}>
            {/* OH13 (#15, DA-5) : rideau, projecteur et loupe, sous les instruments (montés après) et la barre de l'élément. */}
            <CoverLayer
              engine={engineOf}
              doc={docOf}
              stage={stageOf}
              mount={props.stages}
              store={() => covers.of(board())}
              presenting={presenting}
              obstacles={() => [...islands(), ...popoverRects(), ...(presenting() ? presentObstacles() : [])]}
            />
            {/* OH17 (O18) : Photo d'une zone, au-dessus des caches ; rien n'est écrit avant un choix. */}
            <Show when={photoHow()} keyed>
              {(how) => (
                <PhotoLayer
                  how={how}
                  stage={() => board().stage}
                  mount={props.stages}
                  take={photoTake}
                  close={closePhoto}
                />
              )}
            </Show>
            <InstrumentLayer
              engine={engineOf}
              doc={docOf}
              stage={stageOf}
              mount={props.stages}
              store={() => instruments.storeOf(board())}
              penInContact={() => board().sampler.penInContact()}
              notify={(text) => showToast({ text })}
            />
            <AngleLayer engine={engineOf} stage={stageOf} mount={props.stages} />
            <InstrumentBar
              engine={engineOf}
              doc={docOf}
              store={() => instruments.storeOf(board())}
              stage={stageOf}
              mount={props.stages}
              obstacles={() => [...islands(), ...popoverRects()]}
              notify={(text) => showToast({ text })}
            />
          </Show>
          {/* OH46 M4 : éditeur de formule, calque de .rb-stages ; MathLive chargé à son ouverture seulement. */}
          <Show when={!annotating() && props.formula !== undefined ? formulaOpen() : null}>
            {(open) => (
              <FormulaLayer
                load={props.formula!}
                mount={props.stages}
                ask={open().view}
                size={open().tab.board.engine.textStyle().size}
                color={formulaColor(open())}
                recolored={recolored(open())}
                place={(r, wanted) => poseFormula(open(), r, wanted)}
                close={closeFormula}
                leave={(draft) => setFormulaOpen((o) => (o === null ? null : { ...o, view: { ...o.view, draft } }))}
                notify={(text) => showToast({ tone: "info", text })}
              />
            )}
          </Show>
          {/* OH46 (M3, DA-5) : calculatrice, calque de .rb-stages ; pose un texte ordinaire sur la page ; aucune en annotation. */}
          <Show when={!annotating() && props.calculator !== undefined}>
            <For each={calcs()}>
              {(c) => (
                <CalculatorLayer
                  calculator={props.calculator!}
                  mount={props.stages}
                  start={c.at}
                  {...(calcRank(c) === undefined ? {} : { rank: calcRank(c)! })}
                  arrange={arrangeFixed}
                  moved={(p) => {
                    c.at = p;
                  }}
                  placed={(p) => {
                    c.at = p;
                  }}
                  place={(text, at) => placeCalculation(board(), text, at) !== null}
                  close={(refocus) => {
                    setCalcs((l) => l.filter((x) => x !== c));
                    if (refocus) focusStage(props.stages);
                  }}
                />
              )}
            </For>
          </Show>
          {/* OK16 (M15) : panneau « Courbes », calque de .rb-stages ; trace dans le repère de la page montrée. */}
          <Show when={!annotating() && curvesOpen() && props.calculator !== undefined}>
            <CurveLayer
              mount={props.stages}
              curves={pageCurves}
              nextName={() => nextCurve(pageCurves()).name}
              trace={(input, editing) => traceCurve(curveBoard(), props.calculator!, input, editing)}
              hide={(c, hidden) => setCurveHidden(curveBoard(), c, hidden)}
              remove={(c) => removeCurve(curveBoard(), c)}
              close={(refocus) => {
                setCurvesOpen(false);
                if (refocus) focusStage(props.stages);
              }}
            />
          </Show>
          {/* OH15 (DA-5) : fenêtres du hasard dans .rb-stages ; aucune en annotation ; gardées au changement de page ;
              une séance par onglet (place et tirés de l'onglet). */}
          <Show when={annotating() ? undefined : board()} keyed>
            {(b) => (
              <>
                <For each={chanceWins()}>
                  {(w) =>
                    w.kind === "dice" ? (
                      <DiceWindow
                        mount={props.stages}
                        {...(chanceRank(w) === undefined ? {} : { rank: chanceRank(w)! })}
                        arrange={arrangeFixed}
                        session={chanceOf(w, b)}
                        random={random}
                        reducedMotion={reducedMotion}
                        place={(text) => placeText({ engine: b.engine, stage: b.stage, measure: b.measure }, text)}
                        close={(r) => closeChance(w, r)}
                      />
                    ) : (
                      <DrawWindow
                        mount={props.stages}
                        {...(chanceRank(w) === undefined ? {} : { rank: chanceRank(w)! })}
                        arrange={arrangeFixed}
                        session={chanceOf(w, b)}
                        random={random}
                        reducedMotion={reducedMotion}
                        lists={() => {
                          state(); // relu à chaque changement du moteur (écriture, annulation)
                          return b.doc.nameLists();
                        }}
                        write={(lists) => b.engine.run({ type: "SetNameLists", lists }) !== null}
                        confirm={(m) => props.shell.confirm(m)}
                        close={(r) => closeChance(w, r)}
                      />
                    )
                  }
                </For>
              </>
            )}
          </Show>
          </>
        )}
        onTopFree={setPopTop}
      />
      <Toasts />
      {/* OJ61 (O19) : barre rouge de l'enregistrement, posée dans .rb-stages ; hors du bloc de l'annotation, pour qu'un
          passage en annotation n'arrête pas une vidéo en cours. */}
      <Show when={props.record !== undefined ? recordHow() : null} keyed>
        {(how) => (
          <RecordBar
            mount={props.stages}
            auto={how === "key"}
            sound={recordSound}
            setSound={setRecordSound}
            start={(sound) => startRecording(props.record!.env, { sound })}
            save={(video) => props.record!.files.save(recordName(new Date()), video)}
            say={(text) => showToast({ text })}
            close={closeRecord}
            leave={() => focusStage(props.stages)}
            bind={(toggle) => (recordToggle = toggle)}
            guard={(pending) => props.shell.guardClose(pending, RECORD_SAID.closeWarning)}
          />
        )}
      </Show>
      <Show when={panel() === "class-tools"}>
        <ClassToolsSheet
          view={view}
          host={host}
          anchor={classToolsButton}
          initialTab={classTab()}
          onTab={setClassTab}
          hidden={hiddenTools}
          close={(refocus) => {
            const a = classToolsButton();
            setPanel(null);
            if (refocus) a?.focus();
          }}
        />
      </Show>
      <Show when={presenting()}>
        <PresentLayer presenter={presenter} view={view} host={host} />
      </Show>
      {/* OH14 (DA-6) : fenêtre du temps, après la petite barre (Tab y entre en présentation) ; cachée en annotation, le temps continue. */}
      <div ref={timeHost} class="rb-time-host" data-time-host>
        <Show when={!annotating()}>
          <For each={timeWins()}>
            {(w) => (
              <TimeWindow
                id={w.id}
                label={w.slot === 0 ? TIME_LABEL : `${TIME_LABEL} ${w.slot + 1}`}
                {...(timeWins().length > 1 || w.slot !== 0 ? { rank: w.slot + 1 } : {})}
                session={w.session}
                stages={props.stages}
                rect={() => timeShown(w)}
                limits={timeLimits}
                home={() => timeStart(w)}
                place={(r) => time.place(w.id, r)}
                close={() => time.close(w.id)}
              />
            )}
          </For>
        </Show>
      </div>
      <Show when={panel() === "settings"}>
        <div class="rb-popover">
          <SettingsPanel
            store={props.settings}
            effective={() => board().effective()}
            notes={props.notes}
            diagnostics={() => board().choice.diagnostics()}
            graphics={() => board().graphics()}
            search={() => props.stages.ownerDocument.defaultView?.location.search ?? ""}
            navigate={(search) => props.navigate(search)}
            anyDirty={() => ws.anyDirty()}
            confirm={(m) => props.shell.confirm(m)}
            {...(props.device !== undefined && props.active.capabilities().desktopAnnotation ? { device: props.device } : {})}
            palmEraser={optionSettings}
            {...(props.touchLog === undefined ? {} : { touchLog: props.touchLog })}
            onResetBars={resetBars}
          />
        </div>
      </Show>
      <Show when={panel() === "profiles"}>
        <div class="rb-popover" data-panel="menu-profils">
          <ProfileMenu
            profiles={props.active.profiles}
            activeId={() => profile().id}
            canResetCurrent={() => actions.canResetCurrent()}
            canRemove={() => actions.canRemove()}
            choose={(id) => {
              actions.choose(id);
              setPanel(null);
            }}
            edit={() => setPanel("editor")}
            importFile={() => {
              setPanel(null);
              void actions.importFile();
            }}
            exportActive={() => {
              setPanel(null);
              void actions.exportActive();
            }}
            resetCurrent={() => {
              actions.resetCurrent();
              setPanel(null);
            }}
            remove={() => {
              setPanel(null);
              void actions.remove();
            }}
            resetAll={() => {
              setPanel(null);
              void actions.resetAll();
            }}
          />
        </div>
      </Show>
      {/* design-l3 (L3-1, L3-4) : panneau latéral, remonté sur un brouillon neuf à chaque profil actif neuf (choix,
          import, remise à l'origine). */}
      <Show when={panel() === "editor" ? props.active.profile() : null} keyed>
        {(saved) => {
          const focus = takeProfileFocus();
          return (
            <div class="rb-popover" data-panel="profils">
              <ProfileEditor
                profile={saved}
                origin={originOf(saved, BUILTIN_PROFILES)}
                profiles={props.active.profiles}
                canRemove={() => actions.canRemove()}
                canResetCurrent={() => actions.canResetCurrent()}
                focusProfile={focus}
                preview={(draft) => setPreviewProfile(draft)}
                endPreview={() => setPreviewProfile(null)}
                save={(draft) => {
                  if (actions.save(draft)) setPanel(null);
                }}
                saveAsNew={(draft, label) => {
                  if (actions.saveAsNew(draft, label) !== null) setPanel(null);
                }}
                close={() => setPanel(null)}
                choose={(id) => {
                  profileFocus = true;
                  actions.choose(id);
                  // Profil changé : l'éditeur remonté (synchrone, dans choose) a déjà pris le drapeau ; profil inchangé
                  // (id inconnu, choix refusé) : rien ne le prendra. Dans les deux cas il retombe ici.
                  profileFocus = false;
                }}
                importFile={() => {
                  // Import réussi : le profil importé remonte l'éditeur (pendant la promesse) ; sinon rien ne prend le drapeau.
                  profileFocus = true;
                  void actions.importFile().finally(() => {
                    profileFocus = false;
                  });
                }}
                exportProfile={(draft) => void actions.exportProfile(draft)}
                resetCurrent={() => {
                  profileFocus = true;
                  actions.resetCurrent();
                  profileFocus = false;
                }}
                confirm={(m) => props.shell.confirm(m)}
              />
            </div>
          );
        }}
      </Show>
      <Show when={panel() === "help"}>
        <div class="rb-popover rb-help">
          <HelpPanel close={() => setPanel(null)} />
        </div>
      </Show>
      <Show when={panel() === "grid"}>
        <div class="rb-popover">{gridPanelFor(ws.active().board)}</div>
      </Show>
      <Show when={panel() === "image" ? imageTarget() : null}>
        {(id) => (
          <div class="rb-popover" data-panel="image">
            {imagePanelFor(ws.active().board, id())}
          </div>
        )}
      </Show>
      <Show when={panel() === "code"}>
        <CodeBlockEditor
          initial={codeTarget()?.block ?? null}
          trusted={codeTarget()?.trusted ?? true}
          blocHostUrl={blocHostUrlFor(globalThis)}
          onPlace={(b) => {
            setPanel(null);
            void ws.placeCodeBlock(b);
          }}
          onSave={(b, trust) => {
            const target = codeTarget();
            setPanel(null);
            setCodeTarget(null);
            if (target !== null) void ws.saveCodeBlock(target.id, b, trust);
          }}
          onCancel={() => {
            setPanel(null);
            setCodeTarget(null);
          }}
        />
      </Show>
      <Show when={panel() === "activity"}>
        <ActivityEditor
          initial={activityTarget()?.activity ?? null}
          blocHostUrl={blocHostUrlFor(globalThis)}
          blockOf={(a) => {
            const m = modelOf(a.modele);
            const code = m === null ? undefined : modelCodes.get(m.id);
            return code === undefined ? null : activityBlock(a, code);
          }}
          place={(a) => {
            setPanel(null);
            void ws.placeActivity(a, null, clearOptions());
          }}
          save={(a) => {
            const target = activityTarget();
            setPanel(null);
            if (target !== null) void ws.saveActivity(target.id, a);
          }}
          close={() => setPanel(null)}
          {...(ws.copyActivityAsCode === undefined ? {} : { copyAsCode: (a: Activity) => void ws.copyActivityAsCode?.(a, activityTarget()?.id ?? null)?.then((ok) => { if (ok) setPanel(null); }) })}
        />
      </Show>
      <Show when={panel() === "web"}>
        <WebPageSheet place={(text) => ws.addWebPage(text)} close={() => setPanel(null)} />
      </Show>
      <Show when={panel() === "backgrounds" ? props.backgrounds : undefined}>
        {(ui) => <BackgroundsWindow ui={ui()} host={ws} close={() => setPanel(null)} />}
      </Show>
      <Show when={panel() === "library" ? props.library : undefined}>
        {(lib) => (
          <div class="rb-popover" data-panel="library">
            <LibraryPanel
              library={lib().library}
              shared={lib().shared}
              packs={lib().packs}
              capture={(what) => ws.captureResource(what)}
              place={async (entry, at) => {
                try {
                  if (entry.root === "ready") {
                    // activité prête : lecture seule, posée en copie (jamais la racine modifiée) ; `at` client → monde
                    const d = decodeActivity(new TextDecoder().decode(await lib().library.read(entry)));
                    if (d === null || d.etat !== "connue") throw new Error("activité illisible");
                    const board = ws.active().board;
                    const [x, y] = anchorOf(board.stage.getBoundingClientRect(), board.engine.camera(), at);
                    await ws.placeActivity(d.activity, at === null ? null : { x, y }, at === null ? clearOptions() : 0);
                    return;
                  }
                  await ws.insertResource(await lib().library.read(entry), entry.name, at);
                } catch (e) {
                  await ws.say(`${entry.name} : ${e instanceof Error ? e.message : String(e)}`);
                }
              }}
              confirm={(m) => ws.ask(m)}
              say={(m) => ws.say(m)}
              close={() => setPanel(null)}
              createActivity={() => openActivity(null)}
            />
          </div>
        )}
      </Show>
      <Show when={props.pdfChoice?.pending() ?? null}>
        {(q) => <PdfImportDialog name={q().name} word={q().word} choose={(m) => props.pdfChoice?.answer(m)} cancel={() => props.pdfChoice?.answer(null)} />}
      </Show>
    </div>
  );
}

/** Monte l'application dans `root` (SolidJS reste dans `ui/`, D21) ; rend le démontage. */
export function mountApp(root: HTMLElement, props: AppProps): () => void {
  return render(() => <App {...props} />, root);
}

/**
 * Échec du démarrage : l'application n'est peut-être pas montée, donc `#etat` peut manquer ; il est alors créé dans
 * `body`. `body[data-erreur]` garde le message (lu par les essais).
 */
export function showStartError(d: Document, e: unknown): void {
  const message = e instanceof Error ? e.message : String(e);
  d.body.dataset["erreur"] = message;
  let etat = d.getElementById("etat");
  if (etat === null) {
    etat = d.createElement("p");
    etat.id = "etat";
    etat.setAttribute("role", "status");
    d.body.append(etat);
  }
  etat.textContent = `RoomBoard n'a pas pu démarrer : ${message}`;
}
