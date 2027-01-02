/**
 * Application SolidJS (lot 5b, T95 ; design-l2) : barres du profil actif placées selon leur `dock` — une barre ancrée a
 * sa case dans la grille (`layoutFor`), une barre `floating` est un îlot du calque `IslandLayer`, posé sur la case de la
 * scène avec l'îlot des onglets et `#etat` (L2-5, L2-14) ; la scène (`main.rb-stages`) n'occupe que sa case. Panneaux
 * passagers (réglages, grille, image, bibliothèque, profils) au-dessus des îlots.
 */
import { createEffect, createMemo, createSignal, For, on, onCleanup, onMount, Show, type Accessor, type JSX } from "solid-js";
import { render } from "solid-js/web";
import type { BoardSession } from "../app/board-session";
import type { TouchLog } from "../engine/input/contact-log";
import { CalculatorLayer } from "./CalculatorLayer";
import { placeCalculation } from "../calculator/place";
import type { Calculator } from "../core/calculator";
import { createInstrumentHost } from "../app/instrument-host";
import { createCoverHost } from "../app/cover-host";
import { CoverLayer } from "./CoverLayer";
import { PhotoLayer, type PhotoDestination } from "./PhotoLayer";
import { RecordBar } from "./RecordBar";
import type { VideoStore } from "../trace/video-store";
import { RECORD_SAID, recordName, startRecording, type RecordEnv } from "../trace/recording";
import { takePhoto } from "../trace/photo-take";
import { browserExportCanvas } from "../app/pdf-overlay";
import { writeImage } from "../platform/clipboard";
import type { PhotoFrame } from "../trace/photo";
import { pageLayoutOf } from "../engine/page";
import { InstrumentBar } from "./InstrumentBar";
import { AngleLayer } from "./AngleLayer";
import { InstrumentLayer } from "./InstrumentLayer";
import { createPresenter, watchPresentSize } from "../app/present";
import { cascadeRect, createTimeWindows, TIME_WINDOWS_MAX, type TimeWin } from "../app/time-windows";
import { webChime, type ChimePort } from "../platform/chime";
import type { TimeTab } from "../time/time-tab";
import { TimeWindow, TIME_LABEL, TIME_WINDOW_MIN, TIME_WINDOW_SIZE, timeWindowSize } from "./TimeWindow";
import { BAR_ZONES, clearOfOptions, fitWindow, freeRank, optionsIn, placeNext, placeOrFold, shownRank, spreadWindows, startRect, windowMovers, zonesIn, type WindowLimits, type WindowRect } from "./tool-window";
import { ephemeralFade, type ClassTab } from "../class-tools";
import type { FadeDelay } from "../engine/fading-ink";
import { messageOf } from "../platform/messages";
import { webFullscreen, type FullscreenPort } from "../platform/fullscreen";
import { ClassToolsSheet } from "./ClassToolsSheet";
import { PresentLayer } from "./PresentLayer";
import { geoplanGrid, gridScaleOf } from "../grid-edit";
import { DEFAULT_ELASTIC } from "../engine/elastic";
import { BackgroundsWindow, type BackgroundsUi } from "./BackgroundsWindow";
import { createDeviceSettings, NO_ISLAND, type DeviceSettings } from "../device-settings";
import type { PdfChoice } from "../app/pdf-choice";
import { createProfileActions } from "../app/profile-actions";
import { createLocalToolbarHost, type ToolbarHost } from "../app/toolbar-host";
import type { Point } from "../platform/files";
import type { AnnotationControl, AnnotationState, PointerMode } from "../platform/annotation-port";
import type { TabSession, Workspace } from "../app/workspace";
import type { EngineState } from "../engine/engine";
import type { ItemStyle } from "../engine/item-style";
import type { SettingsStore } from "../engine/settings";
import type { ShellPort } from "../platform/files";
import type { ProfileFiles } from "../platform/profile-files";
import { leaveDraft, originOf } from "../profile-edit";
import type { ProfileStore } from "../profile-store";
import { ANNOTATION_ROLE, MENU_ROLE, annotationBarOf, itemsForMode, resolveStartMode, TOOL_TABLE, type Profile, type StartMode, type Toolbar as Bar } from "../toolbar";
import { BUILTIN_PROFILES } from "../toolbar-profiles";
import type { ActiveProfile } from "./active-profile";
import { IslandLayer } from "./Island";
import { ObjectBar } from "./ObjectBar";
import { LectureTexte } from "./LectureTexte";
import { MathSymbolsRow } from "./MathSymbolsRow";
import { OptionsPanel } from "./OptionsPanel";
import { BUTTON_PX, optionsWidth, POPOVER_OBSTACLES, startOf, visibleRects, type Box, type Rect } from "./island-place";
import { layoutFor } from "./layout";
import { MediaBar } from "./MediaBar";
import { MenuBar } from "./MenuBar";
import { Model3dBar } from "./Model3dBar";
import { SolidBar } from "./SolidBar";
import { SideBar } from "./SideBar";
import { PdfImportDialog } from "./PdfImportDialog";
import { CloseDialog } from "./CloseDialog";
import { RecoveryDialog } from "./RecoveryDialog";
import { BackupDialog, RestoreDialog } from "./EnvironmentDialogs";
import type { Environment } from "../app/environment";
import type { Cloud } from "../cloud/controller";
import type { CloudFile } from "../cloud/port";
import { isJoinable } from "../environment/backup-file";
import { CloudBadge, CloudDialog, type CloudExport } from "./CloudDialog";
import type { PickedSource } from "../platform/backup-files";
import type { RecoverableDocument } from "../app/recovery-offer";
import type { QuestionQueue } from "../app/question-queue";
import type { UnsavedAnswer } from "../app/workspace";
import type { RecentFiles } from "../platform/recent-files";
import { ProfileEditor } from "./ProfileEditor";
import { ProfileMenu } from "./ProfileMenu";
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
import { blocHostUrlFor } from "../app/web-frames";
import { type CodeBlock } from "../web/web-file";
import { FOCUS_TOOLS, focusStage, watchStageFocus } from "./stage-focus";
import { LibraryPanel, type SharedFolder } from "./LibraryPanel";
import type { ResourceLibrary } from "../app/library";
import type { TypedFiles } from "../platform/typed-files";
import { SettingsPanel } from "./SettingsPanel";
import { TabsBar, type TabView } from "./TabsBar";
import type { ToolbarView } from "./item-state";
import { Toolbar } from "./Toolbar";
import { cryptoSource } from "../chance/random";
import { createChanceSession, type ChanceKind, type ChanceSession } from "../chance/session";
import { placeResult } from "../chance/place";
import { DiceWindow } from "./DiceWindow";
import { BUSY } from "./board-show";
import type { LibraryPicture } from "./MyDicePanel";
import { FACE_SIDES } from "../app/face-image";
import type { MyDice } from "../app/my-dice";
import type { Dice3dLoader } from "../platform/dice-3d";
import type { Wheel3dLoader } from "../platform/wheel-3d";
import { DrawWindow } from "./DrawWindow";
import { Toasts } from "./Toasts";
import { installTouchTap } from "./touch-tap";
import { clearToast, showToast } from "./toast";
import { createPageCaches, createSidePorts } from "./side-ports";
import { watchHelpFocus } from "./help-focus";
import { createBarControls } from "./bar-controls";
import { createGridPanels, createImagePanelHost } from "./panel-hosts";
import { createReadingHost } from "./reading-host";
import { createShortcutHandler } from "./app-shortcuts";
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
  /** OT34 (C10) : question à trois choix d'une fermeture, noms des documents modifiés ; absente : jamais. */
  readonly unsaved?: Pick<QuestionQueue<{ readonly names: readonly string[] }, UnsavedAnswer>, "pending" | "answer">;
  /** OT34 (C1) : reçoit la proposition de reprise, lancée par l'amorce après les fichiers du lancement ; absent : jamais. */
  readonly bindRecovery?: (propose: () => Promise<void>) => void;
  /** OT34 (S5) : derniers fichiers (coque) ; absents : aucune ligne au menu. */
  readonly recents?: RecentFiles;
  /** OT35 (C5) : reçoit l'avis à montrer quand un doigt a déplacé la page parce qu'un stylet a servi ; absent : jamais. */
  readonly bindFingerPanned?: (told: () => void) => void;
  /** OI77 (D12) : reçoit la lecture de la page montrée, lancée par l'ouverture d'un document scanné choisi « modifiable » ; absent : jamais. */
  readonly bindScanReader?: (read: () => boolean) => void;
  /** OH12 (DA-4, DA-5) : plein écran et F5 (coque seulement) ; absent : plein écran du navigateur, sans F5. */
  readonly present?: { readonly fullscreen: FullscreenPort; readonly f5: boolean };
  /** OT76 : calcul et dessin des dés en 3D, chargés à l'ouverture des Dés ; absents : résultat à plat. */
  readonly dice3d?: Dice3dLoader;
  /** OT88 : roue du tirage en relief. */
  readonly wheel3d?: Wheel3dLoader;
  /** OU3 : sauvegarde et restauration ; absentes (tests anciens, stockage refusé) : aucune commande. */
  readonly environment?: Environment;
  /** OU4 : connexion Google ; absente (web, version sans identifiant) : rien ne la montre. */
  readonly cloud?: Cloud;
  /** OT79 : dés de l'enseignant, gardés sur l'appareil ; absents (tests anciens) : pas de « Mes dés ». */
  readonly myDice?: MyDice;
  /** OH46 (M3) : calculatrice (lecteur d'expressions du cœur) ; absente (tests anciens) : l'action n'ouvre rien. */
  readonly calculator?: Calculator;
  /** OJ61 (O19) : enregistrer le tableau en vidéo ; `probe` dit si le moteur enregistre vraiment (essai d'une fraction de
   *  seconde, au démarrage) ; absent, ou essai refusé : « Enregistrer » ne s'affiche pas. */
  readonly record?: { readonly env: RecordEnv; store(): Promise<VideoStore>; probe(): Promise<boolean> };
}

export type Panel = "settings" | "profiles" | "editor" | "grid" | "image" | "library" | "backgrounds" | "help" | "class-tools" | "web" | "code" | "activity";

/** OT35 (S4) : la barre du profil, au bord bas ; le même objet pour la même barre (l'îlot n'est pas recréé). */
const LOWERED = new WeakMap<Bar, Bar>();
function lowered(bar: Bar): Bar {
  let low = LOWERED.get(bar);
  if (low === undefined) LOWERED.set(bar, (low = { ...bar, dock: "floating", anchor: "bottom-center" }));
  return low;
}

/** OT35 (S4) : la barre sans « Barre en bas » (profil dont la barre d'outils n'est pas en haut) ; la même si elle ne l'a pas. */
const NO_LOW = new WeakMap<Bar, Bar>();
function withoutLow(bar: Bar): Bar {
  if (!bar.groups.some((g) => g.items.some((i) => i.action === "bar-low"))) return bar;
  let out = NO_LOW.get(bar);
  if (out === undefined) NO_LOW.set(bar, (out = { ...bar, groups: bar.groups.map((g) => ({ ...g, items: g.items.filter((i) => i.action !== "bar-low") })) }));
  return out;
}

const NO_STORAGE = "Ce navigateur ne laisse rien enregistrer sur cet ordinateur : il n'y a rien à sauvegarder, ni où restaurer.";

/** OJ61 : vignettes cachées de la boîte « Outils de classe » selon l'essai du moteur. */
const RECORD_HIDDEN: ReadonlySet<string> = new Set(["record"]);
const NONE_HIDDEN: ReadonlySet<string> = new Set();

export function App(props: AppProps): JSX.Element {
  const ws = props.workspace;
  // Onglets et fichiers ne sont pas réactifs : une impulsion relit la liste à chaque changement signalé.
  const [tick, bump] = createSignal(undefined, { equals: false });
  const [state, setState] = createSignal<EngineState>(ws.active().board.engine.state());
  const [panel, setPanel] = createSignal<Panel | null>(null);
  const [recoverable, setRecoverable] = createSignal<readonly RecoverableDocument[]>([]);
  props.bindRecovery?.(async () => void setRecoverable(await ws.recoverable()));
  /** OU3 : boîte ouverte ; la restauration s'ouvre avec le fichier choisi. */
  const [environmentBox, setEnvironmentBox] = createSignal<"save" | PickedSource | null>(null);
  const openEnvironment = (what: "save" | "restore"): void => {
    const env = props.environment;
    if (env === undefined) return void ws.say(NO_STORAGE);
    leaveEditor(() => {
      setPanel(null);
      if (what === "save") return void setEnvironmentBox("save");
      env.files.pick().then((f) => { if (f !== null) setEnvironmentBox(f); }, (e: unknown) => ws.say(`Fichier non ouvert : ${e instanceof Error ? e.message : String(e)}`));
    });
  };
  /** OU4 : boîte Google Drive ouverte. */
  const [cloudBox, setCloudBox] = createSignal(false);
  const openCloud = (): void => {
    if (props.cloud === undefined) return;
    leaveEditor(() => {
      setPanel(null);
      setCloudBox(true);
    });
  };
  const cloudExport = (format: CloudExport): void => {
    const cloud = props.cloud;
    if (cloud === undefined) return;
    const source = ws.tabs.active()?.id;
    const send = async (name: string, bytes: Uint8Array): Promise<boolean> => {
      try {
        const as = await cloud.send(format === "roomboard" ? "board" : "export", name, bytes, source);
        showToast({ text: `Enregistré sur Google Drive : ${as}`, tone: "info", icon: "cloud" }, 8000);
        return true;
      } catch (e) {
        await ws.say(`Non enregistré sur Google Drive : ${messageOf(e)}`);
        return false;
      }
    };
    if (format === "backup") void props.environment?.pack().then(async ({ name, blob, skipped }) => {
      if ((await send(name, new Uint8Array(await blob.arrayBuffer()))) && skipped.length > 0) await ws.say(`Pas dans la sauvegarde : ${skipped.map((e) => e.name).join(", ")}.`);
    }).catch((e: unknown) => ws.say(`Sauvegarde non faite : ${messageOf(e)}`));
    else if (format === "roomboard") void ws.boardCopy().then((c) => (c === null ? false : send(c.name, c.bytes)));
    else if (format === "pdf") void ws.exportPdf({ sink: send });
    else void ws.exportBoard(format, send);
  };
  const cloudTake = async (file: CloudFile): Promise<void> => {
    const cloud = props.cloud!;
    const bytes = await cloud.open(file);
    if (/\.roomboard$/i.test(file.name)) {
      setCloudBox(false);
      const tab = (await ws.openDocument({ name: file.name, bytes, target: null })) ? ws.tabs.active()?.id : undefined;
      if (tab !== undefined) cloud.adopt(tab, file);
    } else if (/\.(iwb|ubz)$/i.test(file.name)) {
      setCloudBox(false);
      await ws.openBoard({ name: file.name, blob: new Blob([bytes as BlobPart]), format: /\.ubz$/i.test(file.name) ? "ubz" : "iwb" });
    } else if (isJoinable(file.name) || /\.rbbackup$/i.test(file.name)) await props.environment?.files.save(file.name, new Blob([bytes as BlobPart]));
    // Un fichier renommé à la main dans le Drive en programme n'est pas posé sur l'ordinateur.
    else await ws.say(`« ${file.name} » n'est pas un fichier que RoomBoard sait écrire.`);
  };
  const environmentHost = { close: () => void setEnvironmentBox(null), say: (text: string) => showToast({ text, tone: "info", icon: "hard-drive-download" }, 8000), fail: (text: string) => ws.say(text) };
  const recents = props.recents;
  const menuRecents = recents === undefined ? {} : { recents: { list: () => recents.list(), clear: () => recents.clear(), open: (path: string) => void ws.openRecent(path) } };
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

  const { layouts, watchWrites, thumbsOf, thumbsFor } = createPageCaches(ws);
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
    for (const s of alive) watchWrites(s);
    for (const s of alive) if (!filesWatch.has(s)) filesWatch.set(s, s.files.onChange(() => bump()));
    bump();
  };
  follow();
  const stopTabs = ws.tabs.onChange(follow);
  const { closeBySession } = watchHelpFocus({ stages: props.stages, panel, setPanel, leaveEditor, annotating: () => annotating() });
  // OS13 (U2-9) : un panneau prend le focus à son ouverture (sans l'ôter à ce qu'il a déjà choisi) ; Échap le ferme.
  const focusPanel = (el: HTMLElement): void => {
    el.tabIndex = -1;
    queueMicrotask(() => {
      if (!el.contains(el.ownerDocument.activeElement)) el.focus({ preventScroll: true });
    });
  };
  /** Touches de page depuis un panneau : jamais au tableau (le défilement natif du panneau reste). */
  const keepPageKeys = (e: KeyboardEvent): void => {
    if (["PageUp", "PageDown", "Home", "End"].includes(e.key)) e.stopPropagation();
  };
  const onPanelKey = (e: KeyboardEvent): void => {
    keepPageKeys(e);
    // Flèches, Entrée et Suppr : seulement quand le panneau lui-même a le focus (ses contrôles s'en servent).
    if (e.target === e.currentTarget && ["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Enter", "Delete", "Backspace"].includes(e.key)) e.stopPropagation();
    if (e.key !== "Escape" || e.defaultPrevented || e.isComposing) return;
    e.preventDefault();
    e.stopPropagation();
    leaveEditor(() => setPanel(null));
  };
  const stopClipboard = ws.onClipboard(() => bump());
  createEffect(() => {
    if (panel() !== "code") setCodeTarget(null);
    if (panel() !== "activity") setActivityTarget(null);
  });
  const stopBlockEdit = ws.onBlockEdit?.((id) => {
    const found = ws.codeBlockOf(id);
    if (found === null) return;
    // OS13 (U2-4) : un brouillon de profil se quitte avec sa question, comme pour tout autre panneau.
    leaveEditor(() => {
      setCodeTarget({ id, ...found });
      setPanel("code");
    });
  });
  // OS13 (U2-1) : une feuille écrit dans l'onglet où elle s'est ouverte, et ne se ferme que si l'écriture a réussi.
  let sheetTab: string | null = null;
  createEffect(
    on(panel, (p) => {
      if (p === "code" || p === "activity") sheetTab = ws.tabs.active()?.id ?? null;
    }),
  );
  const writeSheet = async (write: () => Promise<boolean>): Promise<boolean> => {
    if (sheetTab !== null) ws.tabs.activate(sheetTab);
    const ok = await write();
    if (ok) setPanel(null);
    return ok;
  };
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
  /** OT35 (C5) : une fois par séance, au premier glisser d'un doigt qui déplace la page au lieu d'écrire. */
  let fingerTold = false;
  props.bindFingerPanned?.(() => {
    if (fingerTold || annotating() || presenting()) return;
    fingerTold = true;
    showToast({ tone: "info", icon: "hand", text: "Le doigt déplace la page", action: { label: "Écrire au doigt", run: () => props.settings.set({ ...props.settings.get(), finger: "draw" }) } });
  });
  /** Repli du panneau d'options : réglages d'appareil, ou mémoire seule quand l'hôte n'en fournit pas. */
  const optionSettings = props.device ?? createDeviceSettings(null);
  // OH45 (DA-6) : instruments d'un onglet, réglages sur le poste ; dernier onglet de la boîte pendant la séance (#25).
  /** OH46 : calculatrice ouverte ; sa place est retenue par onglet (session de tableau) et oubliée à la fermeture (H14). */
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
  const fixedRects = (self: HTMLElement | null): WindowRect[] => [...windowRects("[data-calculator], [data-class-window]")].flatMap(([e, r]) => (e === self ? [] : [r]));
  /** Fenêtres de la page (celles du temps sont hors de `stages`, sur la même case), en px de la case. */
  const windowRects = (selector: string): Map<HTMLElement, WindowRect> => {
    const origin = props.stages.getBoundingClientRect();
    return new Map([...props.stages.ownerDocument.querySelectorAll<HTMLElement>(selector)].map((e) => {
      const r = e.getBoundingClientRect();
      return [e, { x: Math.round(r.left - origin.left), y: Math.round(r.top - origin.top), w: Math.round(r.width), h: Math.round(r.height) }];
    }));
  };
  /** OJ7-R4 : replie le panneau d'options (posé par lui au montage). */
  let foldOptions: (() => void) | undefined;
  /** OT35 (C12) : ouvre la palette du trait contre la rangée (posé par le panneau d'options). */
  let openPalette: (() => void) | undefined;
  /** OT35 (S4) : barre d'outils en bas, choix de l'appareil. */
  const [barLow, setBarLow] = createSignal(optionSettings.barLow());
  /** OT37 (C18) : symboles de maths montrés pendant la frappe, choix de l'appareil. */
  const [mathSymbols, setMathSymbols] = createSignal(optionSettings.mathSymbols());
  const showSymbols = (on: boolean): void => {
    optionSettings.setMathSymbols(on);
    setMathSymbols(on);
  };
  // OV10 : un réglage venu du Drive, ou rendu à la déconnexion, se voit aussitôt.
  onCleanup(optionSettings.onChange(() => setMathSymbols(optionSettings.mathSymbols())));
  const symbolsSwitch = { shown: mathSymbols, toggle: () => showSymbols(!mathSymbols()) };
  /** OJ7-R4 : place d'une fenêtre neuve, hors du panneau d'options et de la rangée des couleurs ; faute de place, le panneau se
   *  replie et la fenêtre évite le panneau replié (`placeOrFold`). */
  const placeFolding = <R extends { readonly fresh: WindowRect }>(place: (avoid: readonly WindowRect[]) => R): R => {
    const { placed, fold } = placeOrFold(place, zonesIn(props.stages), () => (foldOptions === undefined ? null : optionsIn(props.stages)));
    if (fold) foldOptions?.();
    return placed;
  };
  /** OT79 : panneau d'options déplié, qui peut se replier pour faire place à un résultat. */
  const foldable = () => {
    const o = foldOptions === undefined ? null : optionsIn(props.stages);
    return o === null ? null : { open: o.panel, folded: o.folded, fold: () => foldOptions?.() };
  };
  /** OK15 : une activité neuve se pose à droite du panneau d'options déplié (son titre reste lisible) ; faute de place (820 px),
   *  le panneau se replie. Rend les px écran à laisser libres à gauche. */
  const clearOptions = (): number => {
    const { left, fold } = clearOfOptions(foldOptions === undefined ? null : optionsIn(props.stages), props.stages.clientWidth, ACTIVITY_W * ACTIVITY_MIN_SHARE);
    if (fold) foldOptions?.();
    return left;
  };
  /** OU96 : dernière largeur connue de chaque fenêtre fixe : au redimensionnement, sa feuille de style l'a déjà changée. */
  const lastWidth = new WeakMap<Element, number>();
  const arrangeFixed = (self: HTMLElement, size: Box): Point => {
    const area = { w: props.stages.clientWidth, h: props.stages.clientHeight };
    const others: WindowRect[] = [...time.list().map((w) => timeShown(w)), ...fixedRects(self)];
    const home = startRect(area, popTop(), size);
    const { fresh } = placeFolding((avoid) => placeNext(others, size, home, { min: size, area }, { rigid: true, avoid }));
    lastWidth.set(self, size.w);
    return { x: fresh.x, y: fresh.y };
  };
  const instruments = createInstrumentHost({ prefs: () => optionSettings.instruments(), savePrefs: (p) => void optionSettings.setInstruments(p), bars: (stage) => (stage instanceof Element ? zonesIn(stage, `[data-toolbar], ${BAR_ZONES}`) : []) });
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
  /** OT79 : ressources de l'enseignant, images possibles d'une face de dé. */
  const libraryPictures = async (): Promise<readonly LibraryPicture[]> => {
    const lib = props.library!.library;
    await lib.refresh();
    const walk = (root: "mine" | "shared", path: string): LibraryPicture[] => {
      const f = lib.folder(root, path);
      const own = f.items.map((e): LibraryPicture => ({ name: e.name, thumbnail: () => lib.thumbnail(e), image: async () => props.workspace.resourceImage(await lib.read(e), FACE_SIDES[0]) }));
      return [...own, ...f.folders.flatMap((d) => walk(root, d))];
    };
    return lib.roots().flatMap((r) => (r === "mine" || r === "shared" ? walk(r, "") : []));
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
   *  « Enregistrer » se montre tant que l'essai du démarrage n'a pas dit non (il dure 3 s au plus). */
  const [recordHow, setRecordHow] = createSignal<"touch" | "key" | null>(null);
  const [recordSound, setRecordSound] = createSignal(false);
  const [recordOk, setRecordOk] = createSignal(props.record !== undefined);
  void props.record?.probe().then(setRecordOk, () => setRecordOk(false));
  const hiddenTools = (): ReadonlySet<string> => {
    const base = recordOk() ? NONE_HIDDEN : RECORD_HIDDEN;
    return props.cloud === undefined ? new Set([...base, "google-drive"]) : base;
  };
  /** Lance ou arrête, posée par la barre montée. */
  let recordToggle: (() => void) | null = null;
  /** OS12 (U3-4) : vraie tant qu'une vidéo est en cours ou pas encore enregistrée ; un réglage qui recharge la page demande alors. */
  let recordPending = (): boolean => false;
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
  const { solidControls, pieceChoice, solidTabs, setSolidTabs, model3dControls, mediaControls } = createBarControls({ ws, selectedMedia, selectedSolid, mediaTick });
  const { toggleGrid, gridPanelFor } = createGridPanels({ ws, setPanel, props });
  /** Onglet, page ou version qui change pendant la séance (annuler, rétablir, autre écriture) : panneau fermé (E8). */
  const sessionKey = createMemo(() => `${activeId() ?? ""}|${state().page}|${state().version}`);
  createEffect(
    on(
      sessionKey,
      () => {
        if (panel() !== "grid") return;
        closeBySession();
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
  const imagePanelFor = createImagePanelHost({ state, imageStart, setPanel });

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
  onCleanup(watchPresentSize(presenter, props.stages, window));
  const [presenting, setPresenting] = createSignal(false);
  const classToolsButton = () => props.stages.ownerDocument.querySelector<HTMLElement>('button[data-item="class-tools"]');
  onCleanup(ws.tabs.onChange(() => presenter.follow())); // OR90 (W1-9)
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
  const timeHome = (size: Box = TIME_WINDOW_SIZE): WindowRect => fitWindow(startRect(timeArea(), popTop(), size), timeLimits());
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
    const home = timeHome(timeWindowSize(tab));
    const list = time.list();
    const { fresh, prev } = placeFolding((avoid) => placeNext(list.map((x) => timeShown(x)), home, home, lim, { obstacles: fixedRects(null), avoid }));
    const last = list.at(-1);
    if (prev !== undefined && last !== undefined) time.place(last.id, prev);
    const w = time.add(tab, fresh);
    queueMicrotask(() => props.stages.ownerDocument.querySelector<HTMLElement>(`[data-time-window="${w.id}"]`)?.focus({ preventScroll: true }));
  };
  let timeHost: HTMLDivElement | undefined;
  /** OU96 : la fenêtre ouverte (le focus suit) ou touchée en dernier passe devant : sa famille, puis elle en tête. */
  let depth = 0;
  const toFront = (e: Event): void => {
    const el = (e.target as Element).closest<HTMLElement>(".rb-tool-window, .rb-cw, .rb-calculator");
    if (el === null) return;
    timeHost!.toggleAttribute("data-under", !el.matches(".rb-tool-window"));
    if (el.matches(".rb-tool-window")) el.style.zIndex = String(++depth);
    // Fixes : les suivantes repassent avant elle. `moveBefore` (Chromium, WebView2) les déplace sans les retirer : défilement,
    // roue qui tourne et doigt posé sont gardés.
    else {
      const box = el.parentElement! as HTMLElement & { moveBefore?: (node: Node, child: Node) => void };
      for (const o of box.querySelectorAll(":scope > :is(.rb-cw, .rb-calculator)")) if (el.compareDocumentPosition(o) & Node.DOCUMENT_POSITION_FOLLOWING) (box.moveBefore ?? box.insertBefore).call(box, o, el);
    }
  };
  /** #9 : la case mesurée au montage et à chaque changement de taille ; une fenêtre déplacée est rebornée. */
  const measureTime = (): void => {
    if (timeHost === undefined) return;
    setTimeArea({ w: Math.round(timeHost.clientWidth), h: Math.round(timeHost.clientHeight) });
    for (const w of time.list()) if (w.rect !== null) time.place(w.id, fitWindow(w.rect, timeLimits()));
  };
  /** OU32 : fenêtre de l'application redimensionnée : chaque fenêtre d'outil se reborne seule, puis celles que cela a mises l'une
   *  sur l'autre s'écartent (`spreadWindows`), avant l'image suivante. */
  let beforeResize: Map<HTMLElement, WindowRect> | null = null;
  const spreadOnResize = (): void => {
    if (beforeResize !== null) return;
    const all = "[data-time-window], [data-calculator], [data-class-window]";
    beforeResize = windowRects(all);
    requestAnimationFrame(() => {
      const wins = [...windowRects(all)].map(([el, now]) => ({ el, now, before: { ...(beforeResize?.get(el) ?? now), ...(lastWidth.has(el) ? { w: lastWidth.get(el)! } : {}) } }));
      for (const { el, now } of wins) if (lastWidth.has(el)) lastWidth.set(el, now.w);
      beforeResize = null;
      const area = { w: props.stages.clientWidth, h: props.stages.clientHeight };
      spreadWindows(wins, area, popTop(), zonesIn(props.stages)).forEach((r, i) => {
        const { el, now } = wins[i]!;
        if (r === now) return;
        const timed = time.list().find((w) => String(w.id) === el.dataset["timeWindow"]);
        if (timed !== undefined) time.place(timed.id, { ...timeShown(timed), x: r.x, y: r.y });
        else windowMovers.get(el)?.(r);
      });
    });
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
      environment: (what) => openEnvironment(what),
      cloud: () => openCloud(),
      lowerBar: () => {
        // La place gardée de la seule barre d'outils s'efface : elle va au bord demandé ; les autres barres ne bougent pas.
        const pid = profile().id;
        const b = firstToolsBar();
        if (b === undefined || !canLower()) return;
        optionSettings.setIsland(pid, b.id, NO_ISLAND);
        optionSettings.setBarLow(!barLow());
        setBarLow(optionSettings.barLow());
      },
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
  const { recognizeText, toggleSourceCover, sourceCoverState, reco, lecture } = createReadingHost({ ws, state, optionSettings, bindScanReader: props.bindScanReader });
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
    // OT35 (C12) : au tableau seulement ; l'annotation du bureau garde les préréglages du profil.
    get style() {
      return annotating() ? undefined : (patch: Partial<ItemStyle>) => ws.active().board.engine.setItemStyle(patch);
    },
    get symbols() {
      return annotating() ? undefined : symbolsSwitch;
    },
    // Un panneau passager cache le panneau d'options, qui tient la palette : il se ferme d'abord.
    palette: () => {
      if (panel() === null) return openPalette?.();
      leaveEditor(() => {
        setPanel(null);
        queueMicrotask(() => openPalette?.());
      });
    },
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
    win?.addEventListener("resize", spreadOnResize, true); // avant les fenêtres : leurs places d'avant
    win?.addEventListener("resize", measureTime);
    const ro = typeof ResizeObserver === "function" && timeHost !== undefined ? new ResizeObserver(measureTime) : null;
    if (ro !== null && timeHost !== undefined) ro.observe(timeHost);
    onCleanup(() => {
      win?.removeEventListener("resize", spreadOnResize, true);
      win?.removeEventListener("resize", measureTime);
      ro?.disconnect();
    });
  });
  onMount(() => {
    const onShortcut = createShortcutHandler({ props, annotating, presenting, panel, setPanel, leaveEditor, host, optionSettings, togglePhoto, openRecord, toggleSourceCover });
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
  const firstToolsBar = createMemo(() => profile().toolbars.find((x) => x.role === "tools"));
  /** OT74 : taille calculée de la barre d'outils principale, px par bouton ; null : règle ordinaire. OT85 (26/12) : à gauche ou à
   *  droite, posée par le profil ou lâchée au bord, elle vaut aussi sans taille choisie, à la taille des boutons du profil. */
  const [toolsAtSide, setToolsAtSide] = createSignal(false);
  const mainPx = createMemo((): number | null => {
    const main = firstToolsBar();
    return main === undefined ? null : (profile().interface.toolbarPx ?? (toolsAtSide() || startOf(main).orient === "v" ? BUTTON_PX[size()] : null));
  });
  /** Sa rangée s'ouvre à côté d'elle, même posée à un bord : dans la barre, elle la grossirait à chaque outil et prendrait la page. */
  const mainApart = (): boolean => firstToolsBar()?.dock === "floating" || mainPx() !== null;
  /** OT35 (S4) : seule une barre d'outils posée en haut par le profil descend ; ailleurs, « Barre en bas » ne se montre pas. */
  const canLower = createMemo(() => {
    const b = firstToolsBar();
    return b !== undefined && startOf(b).anchor === "top-center";
  });
  /** design-l4 (L4-3) : une barre de rôle `annotation` n'est jamais montrée au tableau, ni ancrée ni flottante. */
  const boardBars = createMemo(() => profile().toolbars.filter((b) => b.role !== ANNOTATION_ROLE).map((b) => (!canLower() ? withoutLow(b) : barLow() && b === firstToolsBar() ? lowered(b) : b)));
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

  /** OT37 : grille de la page montrée visible (lue une fois par état, pas par bouton) ; bouton « Aimant » dans une barre montrée. */
  const gridShown = createMemo(() => {
    tick();
    return ws.active().board.doc.page(state().page)?.grid?.visible === true;
  });
  const magnetInBar = createMemo(() => boardBars().some((b) => itemsForMode(b, props.active.capabilities(), "board").some((it) => it.action === "magnet")));

  /** OT73 : une barre montrée a un bouton de l'outil `choice` ; sans lui, l'outil courant reste allumé. */
  const buttonFor = (choice: string): boolean => {
    const bars = annotating() ? shownDocked() : boardBars();
    return bars.some((b) => itemsForMode(b, props.active.capabilities(), mode()).some((it) => it.kind === "tool" && TOOL_TABLE[it.tool ?? ""]?.choice === choice));
  };

  /** Vue de la barre (C3) ; C11a : en annotation, celle de `annotate`, avec l'état de l'annotation. */
  const view = (): ToolbarView => {
    tick();
    const a = annState();
    const base: ToolbarView = a.active
      ? (remoteView() ?? { ...state(), canPaste: false })
      : { ...state(), canPaste: ws.canPaste(), sidebarOpen: sidebarOpen(), inkFade: state().itemStyle?.inkFade ?? "off", presenting: presenting(), covers: covers.flags(board(), state()), barLow: barLow(), gridShown: gridShown(), magnetInBar: magnetInBar() };
    const lit: ToolbarView = base.acting != null && !buttonFor(base.acting) ? { ...base, acting: null } : base;
    return ann === undefined
      ? lit
      : {
          ...lit,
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
  /** OT35 (C12) : barre d'outils repliée : sa rangée est cachée, le panneau d'options reprend couleur et épaisseur. */
  const [toolsFolded, setToolsFolded] = createSignal(false);
  const toolbarOf = (bar: Bar, collapsed?: Accessor<boolean>, side?: Accessor<boolean>): JSX.Element => {
    if (bar.id === presetsBarId() && collapsed !== undefined) {
      createEffect(() => setToolsFolded(collapsed()));
      createEffect(() => setToolsAtSide(side?.() === true));
      onCleanup(() => setToolsFolded(false));
    }
    return (
    <Toolbar
      bar={bar}
      caps={props.active.capabilities}
      view={view}
      size={size}
      host={host}
      presets={bar.id === presetsBarId() ? () => profile().presets : undefined}
      mode={mode}
      {...(collapsed !== undefined ? { collapsed, apart: () => bar.id === presetsBarId() && mainApart() } : {})}
    />
    );
  };
  const { pagesPort, layersPort } = createSidePorts({ ws, tick, state, layouts, thumbsFor });
  /** Rendu d'une barre selon son rôle (table) ; tout autre rôle est une barre d'outils. design-l2 (L2-6) : `menu`. */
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
    [MENU_ROLE]: (bar) => <MenuBar bar={bar} items={() => itemsForMode(bar, props.active.capabilities(), mode())} view={view} size={size} host={host} {...menuRecents} />,
  };
  const barOf = (bar: Bar, collapsed?: Accessor<boolean>, expand?: () => void, side?: Accessor<boolean>): JSX.Element =>
    Object.hasOwn(BY_ROLE, bar.role) ? BY_ROLE[bar.role]!(bar, collapsed, expand) : toolbarOf(bar, collapsed, side);
  /** design-l2 : ce qui change la largeur d'un îlot centré (pages) ou sa rangée contextuelle (outil) : remesure. */
  /** T16 (design-l4) : haut des panneaux passagers (`--rb-pop-top` de rb.css), sous l'îlot d'outils descendu. */
  const [epoch, setEpoch] = createSignal(0);
  /** OI61 (D6, D18) : remet à leur place de départ les barres du profil montré et le panneau d'options ; l'appareil seul, jamais le profil. */
  const resetBars = (): void => {
    const pid = profile().id;
    for (const b of profile().toolbars) optionSettings.setIsland(pid, b.id, NO_ISLAND);
    optionSettings.setIsland(pid, "options", NO_ISLAND);
    optionSettings.setBarLow(false); // OT35 : la place de la barre d'outils comprend « Barre en bas »
    setBarLow(false);
    setEpoch((e) => e + 1);
  };
  const [popTop, setPopTop] = createSignal(88);
  /** OT35 (S4) : hauteur de la barre d'outils en bas ; les avis et la barre d'enregistrement se posent au-dessus (`rb.css`). */
  const [lowBar, setLowBar] = createSignal(0);
  const islandWatch = createMemo(() => `${state().pageCount}|${state().tool}|${state().pageLayout}`);

  return (
    <div
      class="rb-layout"
      on:focusin={toFront}
      on:pointerdown={toFront}
      data-mode={annotating() ? "annotation" : presenting() ? "present" : "board"}
      data-panneau={panel() === "editor" ? "profils" : undefined}
      style={{ "grid-template-areas": grid().areas, "grid-template-columns": grid().columns, "grid-template-rows": grid().rows, "--rb-pop-top": `${popTop()}px`, "--rb-low": `${lowBar()}px` }}
    >
      <For each={shownDocked()}>{(bar) => <div class="rb-slot" style={{ "grid-area": bar.id }}>{barOf(bar)}</div>}</For>
      {props.stages}
      <IslandLayer
        bars={shownFloating}
        render={(bar, collapsed, expand, side) => barOf(bar, collapsed, expand, side)}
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
        barSize={(bar) => {
          const px = bar.id === firstToolsBar()?.id ? mainPx() : null;
          return px === null ? null : { px, plain: profile().interface.toolbarPx === undefined, panel: optionsWidth(BUTTON_PX[size()]), items: itemsForMode(bar, props.active.capabilities(), mode()) };
        }}
        sheetOpen={() => panel() === "editor"}
        watch={islandWatch}
        extra={(sideStart, above, islands, foot) => (
          <>
          <OptionsPanel
            foldRef={(fold) => (foldOptions = fold)}
            styleRow={() => mainApart() && !toolsFolded()}
            symbols={symbolsSwitch}
            textRow={() => firstToolsBar() !== undefined && !toolsFolded()}
            paletteRef={(open) => (openPalette = open)}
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
            foot={foot}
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
          <MathSymbolsRow shown={mathSymbols} show={() => showSymbols(true)} editor={() => board().textEditor} engine={engineOf} mount={props.stages} obstacles={() => [...islands(), ...popoverRects()]} />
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
                        {...(props.dice3d === undefined ? {} : { dice3d: props.dice3d })}
                        {...(props.device === undefined ? {} : { sound: { on: props.device.diceSound, set: (on: boolean) => void props.device!.setDiceSound(on), onChange: props.device.onChange } })}
                        reducedMotion={reducedMotion}
                        {...(props.myDice === undefined
                          ? {}
                          : { mine: { dice: props.myDice, sources: { pick: () => props.workspace.pickFiles(), ...(props.library === undefined ? {} : { library: libraryPictures }) } } })}
                        give={(calc, parts, dice) => {
                          const tab = props.workspace.active();
                          return placeResult(
                            { engine: b.engine, doc: b.doc, assets: tab.assets, stage: b.stage, measure: b.measure, busy: () => [...zonesIn(b.stage, BUSY), ...dice], panel: foldable, alive: () => props.workspace.active() === tab },
                            calc,
                            parts,
                          );
                        }}
                        onPage={(ids) => {
                          const here = new Set(b.doc.elementIds(b.engine.state().page));
                          return ids.some((id) => here.has(id));
                        }}
                        notify={(text, undo) => showToast({ text, tone: "info", icon: "dices", ...(undo === undefined ? {} : { action: { label: "Annuler", run: undo } }) })}
                        close={(r) => closeChance(w, r)}
                      />
                    ) : (
                      <DrawWindow
                        mount={props.stages}
                        {...(chanceRank(w) === undefined ? {} : { rank: chanceRank(w)! })}
                        arrange={arrangeFixed}
                        session={chanceOf(w, b)}
                        random={random}
                        {...(props.wheel3d === undefined ? {} : { wheel3d: props.wheel3d })}
                        panel={foldable}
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
        onLow={setLowBar}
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
            start={(sound) => startRecording(props.record!.env, { sound, store: props.record!.store })}
            save={(video) => video.save(recordName(new Date()))}
            say={(text) => showToast({ text })}
            close={closeRecord}
            leave={() => focusStage(props.stages)}
            bind={(toggle) => (recordToggle = toggle)}
            guard={(pending) => {
              recordPending = pending;
              const lift = props.shell.guardClose(pending, RECORD_SAID.closeWarning);
              return () => {
                recordPending = () => false;
                lift();
              };
            }}
          />
        )}
      </Show>
      <Show when={panel() === "class-tools"}>
        <div style={{ display: "contents" }} onKeyDown={keepPageKeys}>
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
        </div>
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
        <div class="rb-popover" ref={focusPanel} onKeyDown={onPanelKey}>
          <SettingsPanel
            store={props.settings}
            effective={() => board().effective()}
            notes={props.notes}
            diagnostics={() => board().choice.diagnostics()}
            graphics={() => board().graphics()}
            search={() => props.stages.ownerDocument.defaultView?.location.search ?? ""}
            navigate={(search) => props.navigate(search)}
            anyDirty={() => ws.anyDirty() || recordPending()}
            confirm={(m) => props.shell.confirm(m)}
            {...(props.device !== undefined && props.active.capabilities().desktopAnnotation ? { device: props.device } : {})}
            palmEraser={optionSettings}
            {...(props.touchLog === undefined ? {} : { touchLog: props.touchLog })}
            onResetBars={resetBars}
            {...(props.environment === undefined ? {} : { environment: openEnvironment })}
            {...(props.cloud === undefined ? {} : { cloud: openCloud })}
            close={() => leaveEditor(() => setPanel(null))}
          />
        </div>
      </Show>
      <Show when={panel() === "profiles"}>
        <div class="rb-popover" data-panel="menu-profils" onKeyDown={keepPageKeys}>
          <ProfileMenu
            close={() => setPanel(null)}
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
            <div class="rb-popover" data-panel="profils" ref={focusPanel} onKeyDown={onPanelKey}>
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
        <div class="rb-popover rb-help" onKeyDown={onPanelKey}>
          <HelpPanel close={() => setPanel(null)} />
        </div>
      </Show>
      <Show when={panel() === "grid"}>
        <div class="rb-popover" onKeyDown={keepPageKeys}>{gridPanelFor(ws.active().board)}</div>
      </Show>
      <Show when={panel() === "image" ? imageTarget() : null}>
        {(id) => (
          <div class="rb-popover" data-panel="image" onKeyDown={keepPageKeys}>
            {imagePanelFor(ws.active().board, id())}
          </div>
        )}
      </Show>
      {/* OS13 (U2-3) : remontée si la cible change : le texte montré est toujours celui du bloc écrit. */}
      <Show when={panel() === "code" ? (codeTarget() ?? true) : false} keyed>
        {(opened) => {
        const target = opened === true ? null : opened;
        return (
        <CodeBlockEditor
          initial={target?.block ?? null}
          trusted={target?.trusted ?? true}
          blocHostUrl={blocHostUrlFor(globalThis)}
          onPlace={(b) => writeSheet(() => ws.placeCodeBlock(b))}
          onSave={(b, trust) => writeSheet(() => (target === null ? Promise.resolve(false) : ws.saveCodeBlock(target.id, b, trust)))}
          onCancel={() => {
            setPanel(null);
            setCodeTarget(null);
          }}
        />
        );
        }}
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
          place={(a) => writeSheet(() => ws.placeActivity(a, null, clearOptions()))}
          save={(a) => {
            const target = activityTarget();
            return writeSheet(() => (target === null ? Promise.resolve(false) : ws.saveActivity(target.id, a)));
          }}
          close={() => setPanel(null)}
          {...(ws.copyActivityAsCode === undefined ? {} : { copyAsCode: (a: Activity) => void ws.copyActivityAsCode?.(a, activityTarget()?.id ?? null)?.then((ok) => { if (ok) setPanel(null); }) })}
        />
      </Show>
      <Show when={panel() === "web"}>
        <div style={{ display: "contents" }} onKeyDown={keepPageKeys}>
          <WebPageSheet place={(text) => ws.addWebPage(text)} close={() => setPanel(null)} />
        </div>
      </Show>
      <Show when={panel() === "backgrounds" ? props.backgrounds : undefined}>
        {(ui) => <BackgroundsWindow ui={ui()} host={ws} close={() => setPanel(null)} />}
      </Show>
      <Show when={panel() === "library" ? props.library : undefined}>
        {(lib) => (
          <div class="rb-popover" data-panel="library" ref={focusPanel} onKeyDown={onPanelKey}>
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
      <Show when={props.cloud} keyed>
        {(cloud) => (
          <>
            <CloudBadge cloud={cloud} open={openCloud} />
            <Show when={cloudBox()}>
              <CloudDialog
                cloud={cloud}
                close={() => setCloudBox(false)}
                unsaved={() => tabs().filter((t) => t.dirty).map((t) => t.title)}
                fail={(text) => ws.say(text)}
                export={cloudExport}
                take={cloudTake}
              />
            </Show>
          </>
        )}
      </Show>
      <Show when={props.environment === undefined ? null : environmentBox()} keyed>
        {(box) => (box === "save"
          ? <BackupDialog environment={props.environment!} {...environmentHost} />
          : <RestoreDialog environment={props.environment!} picked={box} {...environmentHost} />)}
      </Show>
      <Show when={recoverable().length > 0}>
        <RecoveryDialog
          docs={recoverable()}
          now={Date.now()}
          restore={async () => {
            await ws.recover(recoverable());
            setRecoverable([]);
          }}
          later={() => setRecoverable([])}
          remove={async () => {
            const docs = recoverable();
            const what = docs.length > 1 ? "Supprimer ces copies ? Elles ne pourront" : "Supprimer cette copie ? Elle ne pourra";
            if (!(await ws.ask(`${what} plus être reprise${docs.length > 1 ? "s" : ""}.`))) return;
            await ws.forget(docs);
            setRecoverable([]);
          }}
        />
      </Show>
      <Show when={props.unsaved?.pending() ?? null}>{(q) => <CloseDialog names={q().names} answer={(a) => props.unsaved?.answer(a)} />}</Show>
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
