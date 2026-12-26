// @vitest-environment happy-dom
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { render } from "solid-js/web";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { defaultSolid, type SolidSpec } from "../engine/maths/solids";
import type { BoardSession } from "../app/board-session";
import { createTextEditor } from "../app/text-editor";
import { createTabs } from "../app/tabs";
import type { TabSession, Workspace } from "../app/workspace";
import { createResourceLibrary, type ResourceLibrary } from "../app/library";
import { createMemoryLibraryFiles } from "../platform/library-files";
import { createMyBackgrounds, probeImage } from "../app/my-backgrounds";
import { realCore } from "../test-support/real-core";
import { createAssetStore } from "../core/asset-store";
import type { EngineState } from "../engine/engine";
import { createSettingsStore, parseSettings } from "../engine/settings";
import type { FileController } from "../platform/controller";
import type { ShellPort } from "../platform/files";
import type { ProfileFiles } from "../platform/profile-files";
import { createProfileStore, type KeyValue } from "../profile-store";
import type { RuntimeCapabilities } from "../toolbar";
import { BUILTIN_PROFILES } from "../toolbar-profiles";
import { setDock, setToolbarPx } from "../profile-edit";
import { createActiveProfile } from "./active-profile";
import { App, showStartError, type AnnotationUi, type AppProps } from "./App";
import type { AnnotationControl, AnnotationState } from "../platform/annotation-port";
import { createDeviceSettings } from "../device-settings";
import { sentToBoardToast } from "../platform/annotation-port";
import { clearToast, showToast } from "./toast";
import type { ToolbarView } from "./item-state";
import { parseProfile, type Profile, type Toolbar as Bar } from "../toolbar";
import { layoutFor } from "./layout";

// Lus sur le disque : sous vitest, un import `?raw` de CSS rend une chaîne vide.
const CSS = readFileSync(join(__dirname, "rb.css"), "utf8");
const INDEX_HTML = readFileSync(join(__dirname, "../../index.html"), "utf8");
const CAPS: RuntimeCapabilities = { desktopAnnotation: false, multiWindow: false, dropPaths: false, officeConverter: false };
/** design-l4 (L4-22) : `DEFAULT_PROFILE_JSON` d'origin/main @ 136cbbb, tel quel (aucune barre `annotation`). */
const BEFORE_L4: Record<string, unknown> = JSON.parse(readFileSync(join(__dirname, "..", "fixtures", "profils", "defaut-avant-l4.rbprofile"), "utf8"));
/** Copie de `defaut` faite avant L4, id `id`. */
function beforeL4Copy(id: string): Profile {
  const r = parseProfile({ ...BEFORE_L4, id, label: `Copie ${id}` });
  if ("errors" in r) throw new Error(r.errors.join("; "));
  return r.profile;
}
const barIds = (c: HTMLElement): (string | null)[] => [...c.querySelectorAll("[data-toolbar]")].map((b) => b.getAttribute("data-toolbar"));

/** OG34 : un média ou un objet 3D montré est sélectionné (outil Sélection), comme dans le vrai moteur. */
const selectionOf = (m: unknown): Record<string, unknown> => {
  const id = (m as { id?: string } | null)?.id;
  return id === undefined ? { selection: [], selectionUnits: 0 } : { tool: "select", selection: [id], selectionUnits: 1 };
};
function baseState(over: Partial<Record<string, unknown>> = {}): EngineState {
  return {
    tool: "pen",
    canUndo: false,
    canRedo: false,
    page: "p",
    pageIndex: 0,
    pageCount: 1,
    selection: [],
    selectionBounds: null,
    selectionUnits: 0,
    selectionGrouped: false,
    elementCount: 0,
    version: 0,
    error: null,
    ...over,
  } as unknown as EngineState;
}

interface FakeTab {
  readonly session: TabSession;
  readonly emit: (s: Partial<Record<string, unknown>>) => void;
  readonly run: ReturnType<typeof vi.fn>;
  readonly engine: Record<string, ReturnType<typeof vi.fn>>;
  readonly setDirty: (d: boolean) => void;
  readonly media: { toggle: ReturnType<typeof vi.fn>; seek: ReturnType<typeof vi.fn> };
  /** Pose le média « sélectionné » du faux onglet et prévient l'application (état et lecteurs). */
  readonly showMedia: (m: unknown, status?: string) => void;
  /** C15 : pose l'objet 3D « sélectionné » du faux onglet et son état, puis prévient l'application. */
  readonly showModel3d: (m: unknown, status?: string) => void;
  readonly model3d: { toggleOrbit: ReturnType<typeof vi.fn>; resetModelView: ReturnType<typeof vi.fn> };
  /** OH49 M14 : solide « choisi » du faux onglet (cube, réglage écrit `unfold`) et les écritures que la session reçoit. */
  readonly showSolid: (id: string | null, unfold?: number, root?: string) => void;
  readonly solid: { animate: ReturnType<typeof vi.fn>; setUnfold: ReturnType<typeof vi.fn> };
}

function fakeTab(name: string, over: Partial<Record<string, unknown>> = {}): FakeTab {
  let state = baseState(over);
  const listeners = new Set<(s: EngineState) => void>();
  const engine = {
    textStyle: vi.fn(() => ({ color: "#000000" })),
    state: vi.fn(() => state),
    onState: vi.fn((cb: (s: EngineState) => void) => {
      listeners.add(cb);
      return () => listeners.delete(cb);
    }),
    setTool: vi.fn(),
    camera: vi.fn(() => ({ zoom: 1, tx: 0, ty: 0 })),
    onCamera: vi.fn(() => () => undefined),
    onRedraw: vi.fn(() => () => undefined),
    onWrite: vi.fn(() => () => undefined),
    selectionKeepOut: vi.fn(() => []),
    // OH47 : calque des angles (AngleLayer) monté à côté des instruments.
    angleMarks: vi.fn(() => []),
    undo: vi.fn(),
    redo: vi.fn(),
    addPage: vi.fn(),
    removePage: vi.fn(),
    nextPage: vi.fn(),
    prevPage: vi.fn(),
    fitPage: vi.fn(),
    slideFrames: vi.fn(() => []),
    fitBounds: vi.fn(),
    presentFrame: vi.fn(),
    setPenStyle: vi.fn(),
    // OH12 : mode Présenter (outil et délai d'effacement rendus à la sortie).
    tool: vi.fn(() => "pen"),
    itemStyle: vi.fn(() => ({ inkFade: "off" })),
    setItemStyle: vi.fn(),
    adoptItemStyle: vi.fn(),
    showPage: vi.fn(() => true),
    setPageMode: vi.fn(() => true),
    movePage: vi.fn(() => true),
    duplicatePage: vi.fn(() => true),
    releaseKeys: vi.fn(),
    previewGrid: vi.fn(),
    endGridPreview: vi.fn(),
    // OG69 (G3, G5).
    gridTooFine: vi.fn(() => false),
    toggleMagnet: vi.fn(() => true),
    // OH45 : la couche des instruments lit le moteur de l'onglet (guide de trait, tracé, molette, étapes d'annulation).
    setStrokeGuide: vi.fn(),
    commitTrace: vi.fn(),
    traceStyle: vi.fn(() => ({ color: "#000000", width: 4 })),
    traceBlocked: vi.fn(() => false),
    wheel: vi.fn(),
    pushSideStep: vi.fn(),
    // OH13 : la couche des caches écrit le rideau et le projecteur hors annulation et pose la garde d'écriture.
    writeCover: vi.fn(() => true),
    setCoverGuard: vi.fn(),
    run: vi.fn(() => ({ pages: ["p"], ids: [], removed: [], full: false, version: 1 })),
  };
  const mediaListeners = new Set<() => void>();
  const media = {
    onChange: vi.fn((cb: () => void) => {
      mediaListeners.add(cb);
      return () => mediaListeners.delete(cb);
    }),
    toggle: vi.fn(async () => undefined),
    seek: vi.fn(async () => undefined),
  };
  const mediaView: { current: unknown; status: string } = { current: null, status: "poster" };
  const modelView: { current: unknown; status: string } = { current: null, status: "instantane" };
  const model3d = { toggleOrbit: vi.fn(async () => undefined), resetModelView: vi.fn(async () => undefined) };
  const roots = new Map<string, string>();
  const solidView: { current: { id: string; spec: SolidSpec } | null } = { current: null };
  const solid = { animate: vi.fn((_to: number) => new Promise<void>(() => undefined)), setUnfold: vi.fn((_t: number) => new Promise<void>(() => undefined)) };
  let dirty = false;
  const dirtyListeners = new Set<() => void>();
  const run = vi.fn();
  const files = {
    run,
    name: () => name,
    isDirty: () => dirty,
    onChange: (cb: () => void) => {
      dirtyListeners.add(cb);
      return () => dirtyListeners.delete(cb);
    },
  } as unknown as FileController;
  const stage = document.createElement("div");
  stage.className = "rb-stage";
  const board = {
    engine,
    stage,
    doc: {
      pageIds: () => ["p1", "p2", "p3"],
      elementIds: () => [] as string[],
      elementIdsOfKind: () => [] as string[],
      page: (id: string) => ({ id, width: 1920, height: 1080, background: "#ffffff", backdrop: null, grid: null }),
      // OG34 : le panneau d'options lit l'élément choisi (sections Média et Objet 3D).
      element: (id: string) => [mediaView.current, modelView.current].find((e) => (e as { id?: string } | null)?.id === id) ?? null,
      asset: (id: string) => (id === "ef".repeat(32) ? { id, name: "chaise.glb", mime: "model/gltf-binary", size: 4 } : null),
    },
    media,
    selectedModel3d: () => modelView.current,
    selectedSolid: () => solidView.current,
    solidLineage: (id: string) => roots.get(id) ?? id,
    animateSolidUnfold: solid.animate,
    setSolidUnfold: solid.setUnfold,
    previewSolidUnfold: vi.fn(async () => undefined),
    modelState: () => modelView.status,
    toggleOrbit: model3d.toggleOrbit,
    resetModelView: model3d.resetModelView,
    selectedMedia: () => mediaView.current,
    mediaState: () => ({ status: mediaView.status, time: 0 }),
    choice: { note: null, diagnostics: () => ({ webgl: "off", lost: false, badColors: [] }) },
    effective: () => ({ prediction: false, inkTrail: "off", webgl: "off" }),
    graphics: () => ({ engine: null, scene: [1280, 720], live: [1280, 720], sceneAlpha: null, desynchronized: null }),
    activate: vi.fn(),
    deactivate: vi.fn(),
    dispose: vi.fn(),
    // OH46 (M2) : zone de saisie de la session, lue par la rangée de symboles de maths.
    textEditor: createTextEditor(document.createElement("div"), () => null),
  } as unknown as BoardSession;
  return {
    session: { board, files, assets: createAssetStore() },
    emit(s) {
      state = baseState({ ...(state as unknown as Record<string, unknown>), ...s });
      for (const cb of listeners) cb(state);
    },
    run,
    engine,
    media,
    showMedia(m, status = "poster") {
      mediaView.current = m;
      mediaView.status = status;
      for (const cb of mediaListeners) cb();
      state = baseState({ ...(state as unknown as Record<string, unknown>), ...selectionOf(m), version: Number((state as unknown as { version: number }).version) + 1 });
      for (const cb of listeners) cb(state);
    },
    model3d,
    solid,
    showSolid(id, unfold = 0, root) {
      if (id !== null && root !== undefined) roots.set(id, root);
      solidView.current = id === null ? null : { id, spec: { ...defaultSolid("cube"), unfold } };
      this.showModel3d(id === null ? null : { id, kind: "model3d", model3d: { asset: "ef".repeat(32), format: "glb", w: 200, h: 100, files: [], yaw: 0, pitch: 0, snapshot: null } });
    },
    showModel3d(m, status = "instantane") {
      modelView.current = m;
      modelView.status = status;
      state = baseState({ ...(state as unknown as Record<string, unknown>), ...selectionOf(m), version: Number((state as unknown as { version: number }).version) + 1 });
      for (const cb of listeners) cb(state);
    },
    setDirty(d) {
      dirty = d;
      for (const cb of dirtyListeners) cb();
    },
  };
}

const blockEdit: { ask: ((id: string) => void) | null } = { ask: null };

function fakeWorkspace(first: FakeTab): Workspace {
  const fontsStop = vi.fn();
  let n = 0;
  const tabs = createTabs<TabSession>(() => `t${++n}`);
  tabs.add("board", first.session, true);
  return {
    tabs,
    active: () => tabs.active()!.session,
    onBlockEdit: (cb: (id: string) => void) => {
      blockEdit.ask = cb;
      return () => undefined;
    },
    openDocument: vi.fn(async () => true),
    bindWindows: vi.fn(),
    newBlank: vi.fn(async () => undefined),
    close: vi.fn(async () => true),
    importFiles: vi.fn(async () => ({ opened: [], rejected: [] })),
    hasSelection: () => false,
    copySelection: vi.fn(async () => undefined),
    pasteItems: vi.fn(async () => true),
    pasteInternal: vi.fn(async () => false),
    exportSelection: vi.fn(async () => false),
    insertPages: vi.fn(async () => false),
    pageThumb: vi.fn(async () => null),
    openPdf: vi.fn(async () => true),
    exportPdf: vi.fn(async () => false),
    selection: vi.fn(),
    insertResource: vi.fn(async () => "inserted"),
    captureResource: vi.fn(async () => null),
    ask: vi.fn(async () => true),
    say: vi.fn(async () => undefined),
    setDropDiverter: vi.fn(),
    pickFiles: vi.fn(async () => []),
    canPaste: () => false,
    onClipboard: () => () => undefined,
    onFontsReady: vi.fn((_cb: () => void) => fontsStop),
    anyDirty: () => false,
    key: vi.fn(() => false),
    quitRequested: vi.fn(async () => undefined),
    dispose: vi.fn(),
  } as unknown as Workspace;
}

const shell = { confirm: vi.fn(async () => true), notify: vi.fn(async () => undefined) } as unknown as ShellPort;
let disposers: (() => void)[] = [];

function fakeFiles(picks: ({ name: string; text: string } | null)[] = []) {
  return {
    pick: vi.fn(async () => picks.shift() ?? null),
    save: vi.fn(async (_name: string, _text: string) => true),
  } satisfies ProfileFiles;
}

function renderApp(opts: { bindFingerPanned?: AppProps["bindFingerPanned"]; tab?: FakeTab; profile?: string; caps?: RuntimeCapabilities; files?: ReturnType<typeof fakeFiles>; kv?: KeyValue; library?: AppProps["library"]; annotation?: AnnotationUi; device?: AppProps["device"]; backgrounds?: AppProps["backgrounds"]; sidebar?: AppProps["sidebar"]; present?: AppProps["present"]; calculator?: AppProps["calculator"]; bindScanReader?: AppProps["bindScanReader"] } = {}) {
  const tab = opts.tab ?? fakeTab("Sans titre.roomboard");
  const workspace = fakeWorkspace(tab);
  const store = createProfileStore(opts.kv ?? null, BUILTIN_PROFILES);
  if (opts.profile) store.setActive(opts.profile);
  const active = createActiveProfile(store, opts.caps ?? CAPS);
  const files = opts.files ?? fakeFiles();
  const settings = createSettingsStore(parseSettings("").settings);
  const navigate = vi.fn();
  const style = document.createElement("style");
  style.textContent = CSS;
  document.head.append(style);
  const container = document.createElement("div");
  document.body.append(container);
  const stages = document.createElement("main");
  stages.className = "rb-stages";
  const dispose = render(
    () => (
      <App
        workspace={workspace}
        active={active}
        store={store}
        settings={settings}
        notes={["note de démarrage"]}
        shell={shell}
        profileFiles={files}
        stages={stages}
        navigate={navigate}
        {...(opts.library ? { library: opts.library } : {})}
        {...(opts.annotation ? { annotation: opts.annotation } : {})}
        {...(opts.device ? { device: opts.device } : {})}
        {...(opts.backgrounds ? { backgrounds: opts.backgrounds } : {})}
        {...(opts.sidebar ? { sidebar: opts.sidebar } : {})}
        {...(opts.present ? { present: opts.present } : {})}
        {...(opts.calculator ? { calculator: opts.calculator } : {})}
        {...(opts.bindFingerPanned ? { bindFingerPanned: opts.bindFingerPanned } : {})}
        {...(opts.bindScanReader ? { bindScanReader: opts.bindScanReader } : {})}
      />
    ),
    container,
  );
  disposers.push(() => {
    dispose();
    container.remove();
    style.remove();
  });
  return { container, workspace, tab, store, active, settings, navigate, files, stages };
}

/** `activateOnEnter` faux : `enter` ne change pas l'état (la barre reste celle du tableau, menu Profil utilisable). */
function fakeAnnotationUi(start = false, activateOnEnter = true) {
  let st: AnnotationState = { active: start, pointer: "draw", screen: null, screens: 1 };
  const cbs = new Set<() => void>();
  const views = new Set<(v: ToolbarView) => void>();
  const remoteCalls: string[] = [];
  const set = (n: Partial<AnnotationState>) => {
    st = { ...st, ...n };
    for (const cb of [...cbs]) cb();
  };
  const control: AnnotationControl = {
    state: () => st,
    enter: vi.fn(async () => (activateOnEnter ? set({ active: true }) : undefined)),
    exit: vi.fn(async () => set({ active: false })),
    close: vi.fn(async () => true),
    toggle: vi.fn(async () => undefined),
    pointer: vi.fn(async () => undefined),
    nextScreen: vi.fn(async () => undefined),
    freeze: vi.fn(async () => undefined),
    send: vi.fn(async () => undefined),
    onTool: vi.fn(),
    command: vi.fn(),
    sendProfile: vi.fn(),
    dropOnZone: vi.fn(async () => undefined),
    onChange: (cb) => {
      cbs.add(cb);
      return () => {
        cbs.delete(cb);
      };
    },
  };
  const ui: AnnotationUi = {
    control,
    remote: (local) => ({ ...local, setTool: (tool) => void remoteCalls.push(`setTool ${tool}`) }),
    onView: (cb) => {
      views.add(cb);
      return () => {
        views.delete(cb);
      };
    },
  };
  return { ui, control, remoteCalls, set, view: (v: ToolbarView) => { for (const cb of [...views]) cb(v); } };
}

/** Copie de `defaut` faite avant C11a (aucun élément C11a), id « ma-copie ». */
function oldCopy(): Profile {
  const NEW = ["desktop-annotation", "annotation-pointer", "annotation-screen", "depot-annotation"];
  const json = structuredClone(BEFORE_L4) as { toolbars: { groups: { items: { id: string }[] }[] }[] };
  for (const b of json.toolbars) for (const g of b.groups) g.items = g.items.filter((i) => !NEW.includes(i.id));
  const r = parseProfile({ ...json, id: "ma-copie", label: "Ma copie" });
  if ("errors" in r) throw new Error(r.errors.join("; "));
  return r.profile;
}

const thumbsMade = vi.hoisted(() => [] as { invalidate: ReturnType<typeof vi.fn> }[]);
vi.mock("./page-thumbs", async (orig) => {
  const m = await orig<typeof import("./page-thumbs")>();
  return {
    ...m,
    createPageThumbs: (...a: Parameters<typeof m.createPageThumbs>) => {
      const t = m.createPageThumbs(...a);
      const spy = { invalidate: vi.fn() };
      thumbsMade.push(spy);
      return { ...t, invalidate: (p: readonly string[]) => { spy.invalidate(p); t.invalidate(p); } };
    },
  };
});

const click = (el: Element | null): void => {
  expect(el).not.toBeNull();
  (el as HTMLElement).dispatchEvent(new MouseEvent("click", { bubbles: true }));
};

/** Noms des cases de la grille (`grid-template-areas`). */
const areaNames = (areas: string): Set<string> => new Set(areas.match(/[A-Za-z0-9_-]+/g) ?? []);

const unmountAll = (): void => {
  for (const d of disposers) d();
  disposers = [];
  document.body.innerHTML = "";
};
afterEach(unmountAll);

describe("App (T95)", () => {
  it("OH1 (D13) : App s'abonne une fois à onFontsReady ; l'appel refait les vignettes de chaque onglet avec ses pageIds ; démontage : désabonné", async () => {
    thumbsMade.length = 0;
    const second = fakeTab("B.roomboard");
    (second.session.board.doc as unknown as { pageIds: () => string[] }).pageIds = () => ["q1", "q2"];
    const { container, workspace } = renderApp();
    click(container.querySelector('button[data-item="page-number"]'));
    await vi.waitFor(() => expect(thumbsMade).toHaveLength(1));
    workspace.tabs.add("board", second.session, true);
    await vi.waitFor(() => expect(thumbsMade).toHaveLength(2));
    const sub = vi.mocked(workspace.onFontsReady);
    expect(sub).toHaveBeenCalledTimes(1);
    for (const t of thumbsMade) t.invalidate.mockClear();
    sub.mock.calls[0]![0]();
    expect(thumbsMade.map((t) => t.invalidate.mock.calls)).toEqual([[[["p1", "p2", "p3"]]], [[["q1", "q2"]]]]);
    const stop = sub.mock.results[0]!.value as ReturnType<typeof vi.fn>;
    for (const d of disposers.splice(0)) d();
    expect(stop).toHaveBeenCalledTimes(1);
  });
  it("personnalisation-1b (Q28) : le bouton Fonds et Ctrl+Maj+F ouvrent la fenêtre des fonds, Ctrl+Maj+F la referme", async () => {
    const mine = createMyBackgrounds(createMemoryLibraryFiles("backgrounds"), { now: () => "n", probe: probeImage, thumbnail: async () => null });
    const backgrounds = {
      mine, core: realCore, makeAssets: () => createAssetStore(), files: { read: async () => new Blob() }, now: () => new Date(2026, 10, 27),
      thumbs: {} as never, loadPack: async () => [],
    } as AppProps["backgrounds"];
    const { container } = renderApp({ backgrounds });
    const dialog = (): Element | null => document.querySelector('[data-panel="backgrounds"]');
    expect(dialog()).toBeNull();
    click(container.querySelector('button[data-item="backgrounds"]'));
    await vi.waitFor(() => expect(dialog()).not.toBeNull());
    const chord = new KeyboardEvent("keydown", { key: "F", ctrlKey: true, shiftKey: true, bubbles: true, cancelable: true });
    window.dispatchEvent(chord);
    await vi.waitFor(() => expect(dialog()).toBeNull());
    expect(chord.defaultPrevented).toBe(true);
    window.dispatchEvent(new KeyboardEvent("keydown", { key: "F", ctrlKey: true, shiftKey: true, bubbles: true, cancelable: true }));
    await vi.waitFor(() => expect(dialog()).not.toBeNull());
  });

  it("OG25 : Ctrl+Maj+H coupe puis rallume la gomme automatique, avec un avis ; le bouton du panneau Réglages suit", async () => {
    const device = createDeviceSettings(null);
    const { container } = renderApp({ device });
    const chord = (): void => {
      window.dispatchEvent(new KeyboardEvent("keydown", { key: "H", ctrlKey: true, shiftKey: true, bubbles: true, cancelable: true }));
    };
    chord();
    expect(device.palmEraser()).toBe(false);
    await vi.waitFor(() => expect(container.querySelector(".rb-toast")?.textContent).toBe("Gomme automatique à la paume : coupée"));
    click(container.querySelector('button[data-item="settings"]'));
    expect(container.querySelector('button[data-reglage="gomme-paume"]')?.textContent).toBe("Gomme automatique à la paume : coupée");
    chord();
    expect(device.palmEraser()).toBe(true);
    await vi.waitFor(() => expect(container.querySelector(".rb-toast")?.textContent).toBe("Gomme automatique à la paume : active"));
    expect(container.querySelector('button[data-reglage="gomme-paume"]')?.textContent).toBe("Gomme automatique à la paume : active");
  });

  it("OG25 : Ctrl+Maj+H tenue (touche répétée) ne bascule qu'une fois", () => {
    const device = createDeviceSettings(null);
    renderApp({ device });
    const press = (repeat: boolean): void => {
      window.dispatchEvent(new KeyboardEvent("keydown", { key: "H", ctrlKey: true, shiftKey: true, repeat, bubbles: true, cancelable: true }));
    };
    press(false);
    press(true);
    expect(device.palmEraser()).toBe(false);
  });

  it("OI77 (D8, D11) : Alt+Maj+L sur une page sans fond lisible ni image dit « Aucun texte trouvé. » ; le bouton du menu fait de même", async () => {
    const { container } = renderApp({});
    window.dispatchEvent(new KeyboardEvent("keydown", { key: "L", code: "KeyL", altKey: true, shiftKey: true, bubbles: true, cancelable: true }));
    await vi.waitFor(() => expect(container.querySelector(".rb-toast")?.textContent).toBe("Aucun texte trouvé."));
    const bouton = container.querySelector('button[data-item="recognize-text"]');
    expect(bouton).not.toBeNull();
    expect(bouton?.getAttribute("aria-keyshortcuts")).toBe("Alt+Shift+L");
  });

  describe("OI77 (D12) : un document scanné choisi « modifiable » est lu sans autre question", () => {
    it("le lecteur branché lance la lecture de la page courante (page sans texte lisible : « Aucun texte trouvé. »), sans boîte de proposition", async () => {
      let lire: (() => void) | null = null;
      const { container } = renderApp({ bindScanReader: (f) => { lire = f; } });
      expect(lire).not.toBeNull();
      lire!();
      expect(container.querySelector('[data-panel="text-offer"]')).toBeNull();
      await vi.waitFor(() => expect(container.querySelector(".rb-toast")?.textContent).toBe("Aucun texte trouvé."));
    });
    it("Réglages : plus d'interrupteur de proposition", () => {
      const { container } = renderApp();
      click(container.querySelector('button[data-item="settings"]'));
      expect(container.querySelector('button[data-reglage="proposer-texte"]')).toBeNull();
    });
  });

  it("C4 : le bouton Bibliothèque ouvre le panneau, calé en popover", async () => {
    const library: ResourceLibrary = createResourceLibrary({
      files: [createMemoryLibraryFiles("mine")],
      zip: { unzip: async () => [], zip: async () => new Uint8Array() },
      now: () => "n",
      appVersion: "t",
    });
    const shared = { desktop: false, chosen: () => false, choose: async () => false };
    const { container } = renderApp({ library: { library, shared, packs: { pick: async () => null, save: async () => true } } });
    click(container.querySelector('button[data-item="library"]'));
    await vi.waitFor(() => expect(container.querySelector('.rb-popover[data-panel="library"] #bibliotheque')).not.toBeNull());
  });

  it("App : Exporter en PDF (C12) — la ligne « Exporter » du menu appelle workspace.exportPdf", () => {
    const { container, workspace } = renderApp();
    click(container.querySelector('button[data-item="export"]'));
    click(container.querySelector('button[data-item="export-pdf"]'));
    expect(workspace.exportPdf).toHaveBeenCalledTimes(1);
  });

  it("inventaire : chaque bouton de l'ancienne barre a son élément", () => {
    const { container } = renderApp();
    for (const id of ["pen", "eraser", "hand", "undo", "redo", "select", "rect", "ellipse", "line", "arrow", "text",
      "page-prev", "page-next", "page-add", "page-remove", "file-new", "file-open", "file-save", "file-save-as", "fit-page", "settings", "profiles", "grid"]) {
      expect(container.querySelector(`button[data-item="${id}"]`), id).not.toBeNull();
    }
    expect(container.querySelector("#pages")?.textContent).toBe("1 / 1");
    expect(container.querySelector("#etat")?.getAttribute("role")).toBe("status");
    click(container.querySelector('button[data-item="settings"]'));
    for (const k of ["finger", "palm", "prediction", "inkTrail", "webgl"]) {
      expect(container.querySelector(`button[data-reglage="${k}"]`), k).not.toBeNull();
    }
    expect(container.querySelector("#echelons-notes")?.textContent).toContain("note de démarrage");
  });

  it("la scène est dans sa case : aucune barre ancrée en position absolue", () => {
    const { container, store, active } = renderApp();
    const bandes = setDock(setDock(BUILTIN_PROFILES[0]!, "outils", "top"), "pages", "bottom");
    store.save({ ...bandes, id: "bandes", label: "Bandes" });
    active.choose("bandes");
    const layout = container.querySelector<HTMLElement>(".rb-layout");
    expect(layout, ".rb-layout").not.toBeNull();
    // OI61 (D3, DA-4) : au tableau, les bandes deviennent des îlots ; la grille ne garde que la scène (la bande d'annotation seule reste en case).
    const expected = layoutFor([]);
    const names = areaNames(expected.areas);
    expect(names.has("stage")).toBe(true);
    const stages = container.querySelector<HTMLElement>("main.rb-stages")!;
    expect(stages, "main.rb-stages").not.toBeNull();
    expect(stages.parentElement).toBe(layout);
    expect(getComputedStyle(stages).position).toBe("relative");
    expect(container.querySelectorAll(".rb-slot")).toHaveLength(0);
    for (const id of ["outils", "pages"]) {
      const bar = container.querySelector<HTMLElement>(`[data-toolbar="${id}"]`)!;
      expect(stages.contains(bar), id).toBe(false);
      expect(bar.closest(".rb-island"), id).not.toBeNull();
    }
    expect(layout!.style.gridTemplateColumns).toBe(expected.columns);
    expect(layout!.style.gridTemplateRows).toBe(expected.rows);
  });

  it("rb.css : la grille réserve la case de la scène, aucune barre ancrée n'est superposée", () => {
    const css = CSS.replace(/\s+/g, " ");
    expect(css).toMatch(/\.rb-stages \{[^}]*grid-area: stage;[^}]*position: relative;[^}]*overflow: hidden;/);
    expect(css).toMatch(/\.rb-layout \{[^}]*display: grid;/);
    for (const rule of css.match(/[^{}]+\{[^}]*\}/g) ?? []) {
      const [selector = ""] = rule.split("{");
      if (/\.rb-bar(?![-\w])/.test(selector) && !selector.includes('data-dock="floating"')) {
        expect(rule, selector).not.toMatch(/position: (absolute|fixed)/);
      }
    }
  });

  it("styles de la scène repris d'index.html (touch-action, user-select, canvas inertes)", () => {
    const css = CSS.replace(/\s+/g, " ");
    expect(css).toMatch(/\.rb-stage \{[^}]*touch-action: none;[^}]*user-select: none;/);
    expect(css).toMatch(/\.rb-stage canvas \{[^}]*position: absolute;[^}]*inset: 0;[^}]*pointer-events: none;/);
    expect(css).toMatch(/\.rb-stage\[hidden\] \{[^}]*display: none;/);
  });

  it("index.html : plus de barre DOM ni de barre posée en absolu, un seul point de montage", () => {
    const html = INDEX_HTML.replace(/\s+/g, " ");
    expect(html).toContain('<div id="app"></div>');
    for (const gone of ['id="barre"', 'id="reglages"', 'id="edition"', "position: absolute", "top: 60px", "top: 104px"]) {
      expect(html).not.toContain(gone);
    }
    expect(html).toMatch(/html, body \{[^}]*margin: 0;[^}]*height: 100%;[^}]*overflow: hidden;/);
  });

  it("changer de profil : barre à gauche, grands boutons, sans formes", () => {
    const { container } = renderApp();
    click(container.querySelector('button[data-item="profiles"]'));
    click(container.querySelector('[data-profile="simple"]'));
    const bar = container.querySelector<HTMLElement>('[data-toolbar="outils"]')!;
    expect(container.querySelector('[data-island="outils"]')?.getAttribute("data-anchor")).toBe("side-start");
    expect(bar.dataset["size"]).toBe("l");
    expect(container.querySelector('button[data-item="rect"]')).toBeNull();
    expect(container.querySelector('button[data-item="pen"]')).not.toBeNull();
    expect(container.querySelector<HTMLElement>(".rb-layout")!.style.gridTemplateColumns).toBe("minmax(0, 1fr)");
  });

  it("onglets : la barre des onglets suit le workspace (ajout, actif, modifié)", () => {
    const { container, workspace } = renderApp();
    expect(container.querySelectorAll("[data-tab]")).toHaveLength(1);
    const second = fakeTab("B.roomboard");
    workspace.tabs.add("board", second.session, true);
    const tabs = [...container.querySelectorAll<HTMLElement>("[data-tab]")];
    expect(tabs).toHaveLength(2);
    expect(tabs[1]!.querySelector(".rb-tab-title")!.textContent).toBe("B"); // OT35 : sans extension
    expect(tabs[1]!.getAttribute("aria-selected")).toBe("true");
    expect(tabs[0]!.getAttribute("aria-selected")).toBe("false");
    second.setDirty(true);
    expect(container.querySelectorAll("[data-tab]")[1]!.querySelector(".rb-tab-dirty")).not.toBeNull();
  });

  it("l'erreur du moteur s'affiche dans #etat", () => {
    const { container, tab } = renderApp();
    expect(container.querySelector("#etat")?.textContent).toBe("");
    tab.emit({ error: "trait refusé" });
    expect(container.querySelector("#etat")?.textContent).toContain("trait refusé");
  });

  it("Ouvrir dans la barre → contrôleur de l'onglet actif", () => {
    const { container, workspace, tab } = renderApp();
    const second = fakeTab("B.roomboard");
    workspace.tabs.add("board", second.session, true);
    click(container.querySelector('button[data-item="file-open"]'));
    expect(second.run).toHaveBeenCalledWith("open");
    expect(tab.run).not.toHaveBeenCalled();
    click(container.querySelector('button[data-item="page-add"]'));
    expect(second.engine["addPage"]).toHaveBeenCalledTimes(1);
    expect(tab.engine["addPage"]).not.toHaveBeenCalled();
  });

  it("le compteur #pages et les boutons suivent le moteur de l'onglet actif", () => {
    const { container, workspace, tab } = renderApp({ tab: fakeTab("A.roomboard", { pageIndex: 2, pageCount: 7 }) });
    expect(container.querySelector("#pages")?.textContent).toBe("3 / 7");
    const second = fakeTab("B.roomboard");
    workspace.tabs.add("board", second.session, true);
    expect(container.querySelector("#pages")?.textContent).toBe("1 / 1");
    second.emit({ pageCount: 2, canUndo: true });
    expect(container.querySelector("#pages")?.textContent).toBe("1 / 2");
    expect(container.querySelector<HTMLButtonElement>('button[data-item="undo"]')!.disabled).toBe(false);
    tab.emit({ pageCount: 9 }); // onglet caché : rien ne bouge
    expect(container.querySelector("#pages")?.textContent).toBe("1 / 2");
  });

  it("changer d'onglet pendant une saisie : la zone de texte quittée est validée avant l'activation", () => {
    const { container, workspace } = renderApp();
    const first = workspace.tabs.list()[0]!;
    workspace.tabs.add("board", fakeTab("B.roomboard").session, true);
    const area = document.createElement("textarea");
    container.querySelector("main.rb-stages")!.append(area);
    area.focus();
    expect(document.activeElement).toBe(area);
    const log: string[] = [];
    area.addEventListener("blur", () => log.push("blur"));
    const activate = workspace.tabs.activate.bind(workspace.tabs);
    workspace.tabs.activate = (id: string) => {
      log.push(`activate ${id}`);
      return activate(id);
    };
    click(container.querySelector(`[data-tab="${first.id}"]`));
    expect(log).toEqual(["blur", `activate ${first.id}`]);
    expect(document.activeElement).not.toBe(area);
  });

  it("onglet changé hors de la barre (Nouveau, Ouvrir) pendant une saisie : la zone quittée est validée", () => {
    const { container, workspace } = renderApp();
    const area = document.createElement("textarea");
    container.querySelector("main.rb-stages")!.append(area);
    area.focus();
    const blurred = vi.fn();
    area.addEventListener("blur", blurred);
    workspace.tabs.add("board", fakeTab("Nouveau.roomboard").session, true);
    expect(blurred).toHaveBeenCalledTimes(1);
    expect(document.activeElement).not.toBe(area);
  });

  it("barre des pages : un numéro montre sa page dans le moteur de l'onglet actif", () => {
    const { container, tab } = renderApp({ tab: fakeTab("A.roomboard", { pageCount: 3 }) });
    click(container.querySelector('button[data-page="3"]'));
    expect(tab.engine["showPage"]).toHaveBeenCalledWith("p3");
  });

  it("échec du démarrage : #etat créé s'il manque, message et data-erreur posés", () => {
    showStartError(document, new Error("wasm absent"));
    const etat = document.getElementById("etat")!;
    expect(etat.getAttribute("role")).toBe("status");
    expect(etat.textContent).toBe("RoomBoard n'a pas pu démarrer : wasm absent");
    expect(document.body.dataset["erreur"]).toBe("wasm absent");
    showStartError(document, "encore");
    expect(document.querySelectorAll("#etat")).toHaveLength(1);
    expect(document.getElementById("etat")!.textContent).toBe("RoomBoard n'a pas pu démarrer : encore");
  });
  it("panneau image : ouvert par le bouton « Image », gardé par une écriture, fermé quand la sélection change (I31)", () => {
    const tab = fakeTab("Sans titre.roomboard");
    const edit = { id: "i", preview: vi.fn(), pick: vi.fn(async () => null), startCrop: vi.fn(), finishCrop: vi.fn(() => false), geometry: vi.fn(() => true), commit: vi.fn(() => true), restore: vi.fn(() => true), mode: () => "idle" as const, keepsDraft: () => false, close: vi.fn() };
    tab.engine["editImage"] = vi.fn(() => edit);
    (tab.session.board.doc as unknown as Record<string, unknown>)["element"] = (id: string) => ({ id, kind: "image", transform: [1, 0, 0, 1, 0, 0], image: { asset: "ab".repeat(32), w: 200, h: 150 } });
    const { container } = renderApp({ tab });
    tab.emit({ tool: "select", selection: ["i"], selectionUnits: 1, selectionImage: "i" });
    click(container.querySelector('[data-selection-action="image"]'));
    expect(container.querySelector('.rb-popover[data-panel="image"] #image-retouche')).not.toBeNull();
    tab.emit({ version: 5 });
    expect(container.querySelector("#image-retouche")).not.toBeNull();
    tab.emit({ selection: [], selectionUnits: 0, selectionImage: null });
    expect(container.querySelector("#image-retouche")).toBeNull();
    expect(edit.close).toHaveBeenCalledTimes(1);
  });
  it("OT35 (S4) : « Barre en bas » pose la barre d'outils en bas, gardé sur l'appareil ; sa place déplacée s'efface, celle des autres reste", () => {
    const device = createDeviceSettings(null);
    device.setIsland("defaut", "outils", { at: { x: 40, y: 300 }, collapsed: null });
    device.setIsland("defaut", "historique", { at: { x: 500, y: 300 }, collapsed: null });
    const { container } = renderApp({ device });
    expect(container.querySelector<HTMLElement>('[data-island="outils"]')!.dataset["anchor"]).toBe("top-center");
    click(container.querySelector('[data-item="bar-low"]'));
    expect(container.querySelector<HTMLElement>('[data-island="outils"]')!.dataset["anchor"]).toBe("bottom-center");
    expect(device.barLow()).toBe(true);
    expect(device.island("defaut", "outils").at).toBeNull();
    expect(device.island("defaut", "historique").at).toEqual({ x: 500, y: 300 });
    click(container.querySelector('[data-item="bar-low"]'));
    expect(container.querySelector<HTMLElement>('[data-island="outils"]')!.dataset["anchor"]).toBe("top-center");
  });
  it("OT35 (S4) : profil dont la barre d'outils n'est pas en haut : pas de « Barre en bas », rien n'est effacé ; remettre les barres la remonte", () => {
    const device = createDeviceSettings(null);
    device.setBarLow(true);
    const { container, store, active } = renderApp({ device });
    store.save({ ...setDock(BUILTIN_PROFILES[0]!, "outils", "left"), id: "gauche", label: "Gauche" });
    active.choose("gauche");
    expect(container.querySelector('[data-toolbar="historique"]')).not.toBeNull();
    expect(container.querySelector('[data-item="bar-low"]')).toBeNull();
    expect(container.querySelector<HTMLElement>('[data-island="outils"]')!.dataset["anchor"]).toBe("side-start");
    active.choose("defaut");
    expect(container.querySelector<HTMLElement>('[data-island="outils"]')!.dataset["anchor"]).toBe("bottom-center");
    click(container.querySelector('[data-item="bars-reset"]'));
    expect(container.querySelector<HTMLElement>('[data-island="outils"]')!.dataset["anchor"]).toBe("top-center");
    expect(device.barLow()).toBe(false);
  });
  it("OT74, OT85 : barre posée « À gauche » : même bord, sa rangée s'ouvre à côté d'elle, avec ou sans taille choisie ; « En haut » sans taille choisie, elle reste dans la barre", () => {
    const { container, store, active } = renderApp();
    const left = setDock(BUILTIN_PROFILES[0]!, "outils", "left");
    store.save({ ...left, id: "gauche", label: "Gauche" });
    store.save({ ...setToolbarPx(left, 96), id: "gauche96", label: "Gauche 96" });
    const seen = () => {
      const island = container.querySelector<HTMLElement>('[data-island="outils"]')!;
      return [island.dataset["anchor"], island.dataset["orient"], island.dataset["barPx"], island.querySelector("[data-island-context]") !== null];
    };
    active.choose("gauche");
    expect(seen()).toEqual(["side-start", "v", "48", true]);
    store.save({ ...setDock(BUILTIN_PROFILES[0]!, "outils", "top"), id: "haut", label: "Haut" });
    active.choose("haut");
    expect(seen()).toEqual(["top-center", "h", undefined, false]);
    active.choose("gauche96");
    expect(seen()).toEqual(["side-start", "v", "96", true]);
    expect(container.querySelectorAll("[data-bar-px]")).toHaveLength(1);
    // La barre posée à un bord garde sa place devant la barre des pages, même listée après elle.
    const last = { ...left, toolbars: [...left.toolbars.filter((b) => b.id !== "outils"), left.toolbars.find((b) => b.id === "outils")!] };
    store.save({ ...last, id: "fin", label: "Fin" });
    store.save({ ...setToolbarPx(last, 96), id: "fin96", label: "Fin 96" });
    const sides = () => [...container.querySelectorAll<HTMLElement>('.rb-island[data-anchor="side-start"]')].map((e) => e.dataset["island"]);
    active.choose("fin");
    const order = sides();
    expect(order[0]).toBe("outils");
    active.choose("fin96");
    expect(sides()).toEqual(order);
    // OT85 : une seconde barre posée « À gauche » reste derrière la barre d'outils, avec ou sans taille choisie.
    const main = left.toolbars.find((b) => b.id === "outils")!;
    const two = { ...left, toolbars: [...left.toolbars, { ...main, id: "perso" }] };
    store.save({ ...two, id: "deux", label: "Deux" });
    store.save({ ...setToolbarPx(two, 96), id: "deux96", label: "Deux 96" });
    for (const id of ["deux", "deux96"]) {
      active.choose(id);
      expect(sides().slice(0, 2), id).toEqual(["outils", "perso"]);
    }
  });
  it("OT85 : barre d'outils lâchée au bord gauche : sa rangée et sa taille suivent la règle d'une barre posée « À gauche » ; profil changé, remise : rien ne casse", () => {
    const device = createDeviceSettings(null);
    device.setIsland("defaut", "outils", { at: { x: 16, y: 300 }, collapsed: null, orient: "v", side: "start" });
    const { container, store, active } = renderApp({ device });
    const px = () => container.querySelector<HTMLElement>('[data-island="outils"]')!.dataset["barPx"];
    expect(px()).toBe("48");
    store.save({ ...BUILTIN_PROFILES[0]!, id: "autre", label: "Autre" });
    active.choose("autre");
    expect(px()).toBeUndefined();
    active.choose("defaut");
    expect(px()).toBe("48");
  });
  it("OT35 (C12) : barre d'outils repliée : le panneau reprend couleur et épaisseur ; un panneau passager ouvert laisse la palette s'ouvrir", async () => {
    const device = createDeviceSettings(null);
    device.setIsland("defaut", "options", { at: null, collapsed: false });
    const { container } = renderApp({ device });
    const has = () => container.querySelector('[data-options] [data-option="strokeColor"]') !== null;
    expect(has()).toBe(false);
    click(container.querySelector('button[data-item="settings"]'));
    click(container.querySelector("[data-row-palette]"));
    await vi.waitFor(() => expect(container.querySelector("[data-color-picker]")).not.toBeNull());
    click(container.querySelector('[data-island="outils"] > [data-island-collapse]'));
    expect(has()).toBe(true);
  });
  it("OT35 (C5) : l'avis du doigt, une fois par séance ; « Écrire au doigt » change le réglage", () => {
    let told: (() => void) | undefined;
    const { container, settings } = renderApp({ bindFingerPanned: (f) => { told = f; } });
    told!();
    expect(container.querySelector("[data-toast-text]")!.textContent).toBe("Le doigt déplace la page");
    click(container.querySelector("[data-toast-action]"));
    expect(settings.get().finger).toBe("draw");
    told!();
    expect(container.querySelector("[data-toast-text]")).toBeNull();
  });
  it("Rogner depuis le panneau ouvre la séance en rognage", () => {
    const tab = fakeTab("Sans titre.roomboard");
    const edit = { id: "i", preview: vi.fn(), pick: vi.fn(async () => null), pickPoint: vi.fn(async () => null), startCrop: vi.fn(), finishCrop: vi.fn(() => false), geometry: vi.fn(() => true), commit: vi.fn(() => true), restore: vi.fn(() => true), mode: () => "idle" as const, keepsDraft: () => false, close: vi.fn() };
    tab.engine["editImage"] = vi.fn(() => edit);
    (tab.session.board.doc as unknown as Record<string, unknown>)["element"] = (id: string) => ({ id, kind: "image", transform: [1, 0, 0, 1, 0, 0], image: { asset: "ab".repeat(32), w: 200, h: 150 } });
    const { container } = renderApp({ tab });
    tab.emit({ tool: "select", selection: ["i"], selectionUnits: 1, selectionImage: "i" });
    click(container.querySelector("[data-options-toggle]")); // OT35 : replié au départ
    click(container.querySelector('[data-option="image"] [data-image-action="panel-crop"]'));
    expect(container.querySelector('.rb-popover[data-panel="image"] #image-retouche')).not.toBeNull();
    expect(edit.startCrop).toHaveBeenCalledTimes(1);
  });
});

describe("App — focus de la scène (OG73 T7, D40)", () => {
  it("OG73 (D40) : choisir le Pot dans la barre met le focus sur la scène", () => {
    const { container, stages } = renderApp();
    document.body.append(stages);
    click(container.querySelector('button[data-item="fill"]'));
    expect(document.activeElement).toBe(stages);
    stages.remove();
  });
});

describe("App — focus du mode Axe (OG73 T15, D40)", () => {
  const BOUNDS = { x0: 100, y0: 100, x1: 200, y1: 200 };
  it("OG73 T15 (D40) : Symétrique au clavier (Entrée) : focus sur la scène ; mirroring retombé sans écriture : focus rendu au bouton", () => {
    const { container, stages, tab, workspace } = renderApp();
    document.body.append(stages);
    vi.mocked(workspace.selection).mockImplementation((a) => {
      if (a === "mirror") tab.emit({ mirroring: true });
    });
    tab.emit({ tool: "select", selection: ["a"], selectionUnits: 1, mirrorable: true, selectionBounds: BOUNDS });
    // OG41 : Symétrique vit dans la barre d'objet (dans main.rb-stages), plus dans la rangée de la barre d'outils.
    expect(container.querySelector('[data-toolbar] [data-selection-action="mirror"]')).toBeNull();
    const b = stages.querySelector<HTMLButtonElement>('[data-object-bar] [data-selection-action="mirror"]')!;
    b.focus();
    click(b);
    expect(workspace.selection).toHaveBeenCalledWith("mirror");
    expect(document.activeElement).toBe(stages);
    tab.emit({ mirroring: false });
    expect(document.activeElement).toBe(b);
    stages.remove();
  });
  it("OG73 (OG41) : barre d'objet cachée pendant un geste dans la scène quand le mode Axe se ferme : le focus reste à la scène", () => {
    const { stages, tab, workspace } = renderApp();
    document.body.append(stages);
    vi.mocked(workspace.selection).mockImplementation((a) => {
      if (a === "mirror") tab.emit({ mirroring: true });
    });
    tab.emit({ tool: "select", selection: ["a"], selectionUnits: 1, mirrorable: true, selectionBounds: BOUNDS });
    const bar = stages.querySelector<HTMLElement>("[data-object-bar]")!;
    const b = bar.querySelector<HTMLButtonElement>('[data-selection-action="mirror"]')!;
    b.focus();
    click(b);
    expect(document.activeElement).toBe(stages);
    // Scène factice de `fakeTab` (`board.stage`), celle que la barre d'objet écoute (`stage` de ObjectBar, App.tsx).
    const stage = (tab as unknown as { session: { board: { stage: HTMLElement } } }).session.board.stage;
    expect(stage).not.toBeNull();
    stage.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true, pointerId: 7 }));
    expect(bar.hidden).toBe(true);
    tab.emit({ mirroring: false });
    expect(document.activeElement).toBe(stages);
    stages.remove();
  });
  it("OG73 T21 : symétrique écrite (version changée) : le focus reste sur la scène, les flèches bougent la copie", () => {
    const { container, stages, tab, workspace } = renderApp();
    document.body.append(stages);
    vi.mocked(workspace.selection).mockImplementation((a) => {
      if (a === "mirror") tab.emit({ mirroring: true });
    });
    tab.emit({ tool: "select", selection: ["a"], selectionUnits: 1, mirrorable: true, version: 3, selectionBounds: BOUNDS });
    expect(container.querySelector('[data-toolbar] [data-selection-action="mirror"]')).toBeNull();
    const b = stages.querySelector<HTMLButtonElement>('[data-object-bar] [data-selection-action="mirror"]')!;
    b.focus();
    click(b);
    expect(document.activeElement).toBe(stages);
    tab.emit({ mirroring: false, version: 4, selection: ["copie"] });
    expect(document.activeElement).toBe(stages);
    stages.remove();
  });
});

describe("App — profils (C1)", () => {
  const openMenu = (c: HTMLElement): void => click(c.querySelector('button[data-item="profiles"]'));
  const openEditor = (c: HTMLElement): void => {
    openMenu(c);
    click(c.querySelector('[data-profile-cmd="edit"]'));
  };
  const change = (el: Element | null, value: string): void => {
    expect(el).not.toBeNull();
    (el as HTMLSelectElement).value = value;
    el!.dispatchEvent(new Event("change", { bubbles: true }));
  };
  /** design-l3 (L3-10) : vignette d'emplacement de la barre d'outils dans le panneau. */
  const dockTile = (d: string): string => `[data-edit-bar="outils"] [data-edit="dock"] [data-choice="${d}"]`;
  // OS18 (patron OH44) : le premier éditeur de profils monté dans le fichier coûte plusieurs fois les suivants (code à
  // compiler) ; ce coût tombait dans le corps de « S2 : éditeur » et mangeait son délai sous charge. Un hook par
  // chargement : l'application, puis l'éditeur.
  beforeAll(() => {
    renderApp({ caps: { ...CAPS, desktopAnnotation: true } });
    unmountAll();
  });
  beforeAll(() => {
    const { container } = renderApp({ caps: { ...CAPS, desktopAnnotation: true } });
    openEditor(container);
    click(container.querySelector('[data-edit="bar"] [data-choice="annotation"]'));
    unmountAll();
  });

  it("S5 : profil annotation au navigateur : tableau ordinaire, aucun message (console ni #etat)", () => {
    const info = vi.spyOn(console, "info").mockImplementation(() => undefined);
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    const { container } = renderApp({ profile: "annotation" });
    expect(info).not.toHaveBeenCalled();
    expect(warn).not.toHaveBeenCalled();
    expect(container.querySelector("#etat")?.textContent).toBe("");
    expect(container.querySelector('[data-toolbar="outils"]')?.getAttribute("data-dock")).toBe("floating");
    info.mockRestore();
    warn.mockRestore();
  });

  it("design-l4 T6 : S2 : éditeur, « Barre d'annotation » ; masquer ann-text la retire de la barre d'annotation, la barre d'outils garde Texte", async () => {
    const a = fakeAnnotationUi();
    const { container } = renderApp({ caps: { ...CAPS, desktopAnnotation: true }, annotation: a.ui });
    openEditor(container);
    click(container.querySelector('[data-edit="bar"] [data-choice="annotation"]'));
    expect(container.querySelector('[data-edit-bar="annotation"] h4')?.textContent).toBe("Barre d'annotation");
    click(container.querySelector('[data-edit-item="ann-text"] button[data-edit="shown"]'));
    click(container.querySelector('button[data-edit="save"]'));
    expect(container.querySelector('[data-toolbar="outils"] [data-item="text"]')).not.toBeNull();
    await a.control.enter();
    expect(container.querySelector('[data-toolbar="annotation"] [data-item="ann-text"]')).toBeNull();
    expect(container.querySelector('[data-toolbar="annotation"] [data-item="ann-rect"]')).not.toBeNull();
  });
  it("C11a : profil annotation et capacité : enter une fois au montage, pas au changement de profil (P22)", () => {
    const a = fakeAnnotationUi(false, false);
    const { container } = renderApp({ profile: "annotation", caps: { ...CAPS, desktopAnnotation: true }, annotation: a.ui });
    expect(a.control.enter).toHaveBeenCalledTimes(1);
    openMenu(container);
    click(container.querySelector('[data-profile="defaut"]'));
    openMenu(container);
    click(container.querySelector('[data-profile="annotation"]'));
    expect(a.control.enter).toHaveBeenCalledTimes(1);
  });
  it("OH12 : Ctrl+Maj+O ouvre et ferme la planche ; Échap la ferme", () => {
    renderApp();
    const press = (init: KeyboardEventInit): void => void window.dispatchEvent(new KeyboardEvent("keydown", { bubbles: true, cancelable: true, ...init }));
    press({ key: "O", code: "KeyO", ctrlKey: true, shiftKey: true });
    expect(document.querySelector("[data-class-tools]")).not.toBeNull();
    press({ key: "O", code: "KeyO", ctrlKey: true, shiftKey: true });
    expect(document.querySelector("[data-class-tools]")).toBeNull();
    press({ key: "O", code: "KeyO", ctrlKey: true, shiftKey: true });
    document.querySelector("[data-class-tool]")!.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true }));
    expect(document.querySelector("[data-class-tools]")).toBeNull();
  });
  it("OH12 : Présenter cache les barres et pose data-mode=present ; Échap rend les barres", () => {
    const { container } = renderApp({ profile: "simple", present: { fullscreen: { enter: async () => false, exit: async () => {}, onLeave: () => () => {} }, f5: false } });
    expect(container.querySelectorAll("[data-toolbar]").length).toBeGreaterThan(0);
    window.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", code: "Enter", ctrlKey: true, shiftKey: true, bubbles: true, cancelable: true }));
    expect(container.querySelector(".rb-layout")?.getAttribute("data-mode")).toBe("present");
    expect(container.querySelectorAll("[data-toolbar]").length).toBe(0);
    expect(document.querySelector("[data-present-bar]")).not.toBeNull();
    window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", code: "Escape", bubbles: true, cancelable: true }));
    expect(container.querySelector(".rb-layout")?.getAttribute("data-mode")).toBe("board");
    expect(container.querySelectorAll("[data-toolbar]").length).toBeGreaterThan(0);
  });
  it("OS76 : les touches de page d'« Outils de classe » ne vont pas au tableau", () => {
    const { container } = renderApp();
    click(container.querySelector('button[data-item="class-tools"]'));
    const inside = document.querySelector("[data-class-tools] button")!;
    const seen = vi.fn();
    window.addEventListener("keydown", seen);
    for (const key of ["PageUp", "PageDown", "Home", "End"]) inside.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true }));
    window.removeEventListener("keydown", seen);
    expect(seen).not.toHaveBeenCalled();
  });
  const presentProps = (f5: boolean): NonNullable<AppProps["present"]> => ({ fullscreen: { enter: async () => false, exit: async () => {}, onLeave: () => () => {} }, f5 });
  const keyDown = (init: KeyboardEventInit): KeyboardEvent => {
    const ev = new KeyboardEvent("keydown", { bubbles: true, cancelable: true, ...init });
    document.body.dispatchEvent(ev);
    return ev;
  };
  it("T9 (point 11) : pendant la présentation, Pg suiv ne va pas plus loin que la présentation (raccourcis de page)", () => {
    const { container } = renderApp({ profile: "simple", present: presentProps(false) });
    const seen: string[] = [];
    const after = (e: KeyboardEvent): void => void seen.push(e.key);
    window.addEventListener("keydown", after);
    try {
      keyDown({ key: "PageDown", code: "PageDown" });
      expect(seen).toEqual(["PageDown"]);
      keyDown({ key: "Enter", code: "Enter", ctrlKey: true, shiftKey: true });
      expect(container.querySelector(".rb-layout")?.getAttribute("data-mode")).toBe("present");
      seen.length = 0;
      keyDown({ key: "PageDown", code: "PageDown" });
      keyDown({ key: "ArrowRight", code: "ArrowRight" });
      expect(seen).toEqual([]);
    } finally {
      window.removeEventListener("keydown", after);
    }
  });
  it("T9 (M5) : pendant la présentation, ? n'ouvre pas l'aide", () => {
    const { container } = renderApp({ profile: "simple", present: presentProps(false) });
    keyDown({ key: "Enter", code: "Enter", ctrlKey: true, shiftKey: true });
    expect(container.querySelector(".rb-layout")?.getAttribute("data-mode")).toBe("present");
    keyDown({ key: "?", code: "Slash", shiftKey: true });
    expect(document.querySelector(".rb-help-panel")).toBeNull();
    keyDown({ key: "Escape", code: "Escape" });
    expect(container.querySelector(".rb-layout")?.getAttribute("data-mode")).toBe("board");
    expect(document.querySelector(".rb-help-panel")).toBeNull();
    keyDown({ key: "?", code: "Slash", shiftKey: true });
    expect(document.querySelector(".rb-help-panel")).not.toBeNull();
  });
  it("T9 (I3, M3) : dans l'application, F5 entre comme Ctrl+Maj+Entrée, puis est pris sans effet pendant la présentation", () => {
    const { container } = renderApp({ profile: "simple", present: presentProps(true) });
    const first = keyDown({ key: "F5", code: "F5" });
    expect(first.defaultPrevented).toBe(true);
    expect(container.querySelector(".rb-layout")?.getAttribute("data-mode")).toBe("present");
    const again = keyDown({ key: "F5", code: "F5" });
    expect(again.defaultPrevented).toBe(true);
    expect(container.querySelector(".rb-layout")?.getAttribute("data-mode")).toBe("present");
  });
  it("C11a : en annotation, barre seule (data-mode), barre des pages absente, outils vers l'hôte distant, vue de annotate", async () => {
    const a = fakeAnnotationUi();
    const { container } = renderApp({ caps: { ...CAPS, desktopAnnotation: true }, annotation: a.ui });
    expect(container.querySelector(".rb-layout")?.getAttribute("data-mode")).toBe("board");
    await a.control.enter();
    expect(container.querySelector(".rb-layout")?.getAttribute("data-mode")).toBe("annotation");
    expect(container.querySelector('[data-toolbar="annotation"]')).not.toBeNull();
    expect(container.querySelector('[data-toolbar="pages"]')).toBeNull();
    click(container.querySelector('[data-item="ann-pen"]'));
    expect(a.remoteCalls).toEqual(["setTool pen"]);
    a.view({ tool: "eraser", canUndo: false, canRedo: false, pageIndex: 0, pageCount: 1 });
    expect(container.querySelector('[data-item="ann-eraser"]')?.getAttribute("aria-pressed")).toBe("true");
    const exit = container.querySelector('[data-item="ann-desktop-annotation"]');
    expect(exit?.textContent).toBe("Quitter l'annotation");
    expect(exit?.getAttribute("aria-pressed")).toBe("true");
  });
  it("design-l4 (fin de lot) : contrôleur distant sans pointer : le segment inactif rejoue l'action sur l'hôte distant", async () => {
    const a = fakeAnnotationUi();
    const ui: AnnotationUi = {
      ...a.ui,
      remote: (local) => {
        const { pointer: _sans, ...reste } = a.ui.remote(local);
        return { ...reste, runAction: (id) => void a.remoteCalls.push(`runAction ${id}`) };
      },
    };
    const { container } = renderApp({ caps: { ...CAPS, desktopAnnotation: true }, annotation: ui });
    await a.control.enter();
    a.view({ tool: "pen", canUndo: false, canRedo: false, pageIndex: 0, pageCount: 1, annotation: { active: true, pointer: "draw", screens: 1 } });
    click(container.querySelector('[data-segment="mouse"]'));
    expect(a.remoteCalls).toEqual(["runAction annotation-pointer"]);
  });
  it("design-l4 T6 : S2 : barre d'annotation montrée en annotation ; au tableau, jamais de barre annotation (L4-2, L4-3)", async () => {
    const a = fakeAnnotationUi();
    const { container } = renderApp({ caps: { ...CAPS, desktopAnnotation: true }, annotation: a.ui });
    expect(barIds(container)).toEqual(["menu", "panneaux", "historique", "outils", "pages"]);
    await a.control.enter();
    expect(barIds(container)).toEqual(["annotation"]);
    await a.control.exit();
    expect(barIds(container)).toEqual(["menu", "panneaux", "historique", "outils", "pages"]);
  });
  it("design-l4 T6 : S2 : première barre tools sinon : profil figé d'avant L4, sans barre annotation (L4-2, L4-22)", async () => {
    const a = fakeAnnotationUi();
    const { container, store, active } = renderApp({ caps: { ...CAPS, desktopAnnotation: true }, annotation: a.ui });
    const copy = beforeL4Copy("copie-l4");
    expect(copy.toolbars.some((b) => b.role === "annotation")).toBe(false);
    store.save(copy);
    active.choose("copie-l4");
    expect(barIds(container)).toEqual(["outils", "pages"]);
    await a.control.enter();
    expect(barIds(container)).toEqual(["outils"]);
    expect(container.querySelector('[data-toolbar="outils"] [data-item="depot-annotation"]')).not.toBeNull();
  });
  it("design-l4 T6 : L4-3 : barre d'annotation flottante, jamais montrée au tableau ; posée en haut en annotation", async () => {
    const a = fakeAnnotationUi();
    const { container, store, active } = renderApp({ caps: { ...CAPS, desktopAnnotation: true }, annotation: a.ui });
    store.save({ ...setDock(BUILTIN_PROFILES[0]!, "annotation", "floating"), id: "flottante", label: "Flottante" });
    active.choose("flottante");
    expect(container.querySelector('[data-toolbar="annotation"]')).toBeNull();
    expect(container.querySelector('.rb-islands [data-toolbar="annotation"]')).toBeNull();
    await a.control.enter();
    expect(container.querySelector('[data-toolbar="annotation"]')?.getAttribute("data-dock")).toBe("top");
  });
  it("design-l4 T6 : L4-4 : préréglages du stylo dans la barre d'annotation en annotation, dans outils au tableau", async () => {
    const a = fakeAnnotationUi();
    const { container } = renderApp({ caps: { ...CAPS, desktopAnnotation: true }, annotation: a.ui });
    expect(container.querySelectorAll('[data-toolbar="outils"] button[data-preset]')).toHaveLength(4); // OT35 : complétés à quatre au tableau
    await a.control.enter();
    expect(container.querySelectorAll('[data-toolbar="annotation"] button[data-preset]')).toHaveLength(3);
  });
  it("design-l4 T6 : L4-9 : segment « Souris » de la barre d'annotation → control.pointer(\"mouse\")", async () => {
    const a = fakeAnnotationUi();
    const { container } = renderApp({ caps: { ...CAPS, desktopAnnotation: true }, annotation: a.ui });
    await a.control.enter();
    click(container.querySelector('[data-toolbar="annotation"] button[data-segment="mouse"]'));
    expect(a.control.pointer).toHaveBeenCalledWith("mouse");
  });
  it("C11b revue E : l'état figé et la cible d'envoi du contrôleur arrivent à la barre (« Bureau vivant », envoi en nouvel onglet grisé)", async () => {
    const a = fakeAnnotationUi();
    const { container } = renderApp({ caps: { ...CAPS, desktopAnnotation: true }, annotation: a.ui });
    await a.control.enter();
    const freeze = () => container.querySelector('[data-item="annotation-freeze"]');
    const sendNew = () => container.querySelector<HTMLButtonElement>('[data-item="annotation-send-new"]');
    expect(freeze()?.textContent).toBe("Figer le bureau");
    expect(sendNew()?.disabled).toBe(false);
    a.set({ frozen: true, sendTarget: "new" });
    expect(freeze()?.textContent).toBe("Bureau vivant");
    expect(freeze()?.getAttribute("aria-pressed")).toBe("true");
    expect(sendNew()?.disabled).toBe(true);
  });
  it("C11a : la vue de annotate est oubliée à la sortie : à la réentrée, pas l'ancienne vue", async () => {
    const a = fakeAnnotationUi();
    const { container } = renderApp({ caps: { ...CAPS, desktopAnnotation: true }, annotation: a.ui });
    await a.control.enter();
    const pressed = () => container.querySelector<HTMLButtonElement>('[data-item="ann-undo"]')?.disabled;
    const before = pressed();
    a.view({ tool: "select", canUndo: true, canRedo: false, pageIndex: 0, pageCount: 1 });
    expect(pressed()).toBe(false);
    await a.control.exit();
    await a.control.enter();
    expect(pressed()).toBe(before);
  });
  it("C11a : profil d'avant C11a en annotation : « Quitter l'annotation » ajouté au rendu (P7)", async () => {
    const a = fakeAnnotationUi();
    const { container, store, active } = renderApp({ caps: { ...CAPS, desktopAnnotation: true }, annotation: a.ui });
    store.save(oldCopy());
    active.choose("ma-copie");
    await a.control.enter();
    expect(container.querySelector('[data-item="desktop-annotation-ajout"]')?.textContent).toBe("Quitter l'annotation");
  });
  it("C11a : profil changé en annotation : renvoyé à annotate (RF5, P21)", async () => {
    const a = fakeAnnotationUi();
    const { active } = renderApp({ caps: { ...CAPS, desktopAnnotation: true }, annotation: a.ui });
    await a.control.enter();
    active.choose("simple");
    expect(a.control.sendProfile).toHaveBeenCalledWith(expect.objectContaining({ id: "simple" }));
  });

  it("menu Profil : commandes sous les profils ; livré sans copie : remise grisée, pas de Supprimer ; Modifier… ouvre l'éditeur", () => {
    const { container } = renderApp();
    openMenu(container);
    expect(container.querySelectorAll("[data-profile]")).toHaveLength(3);
    expect([...container.querySelectorAll("[data-profile-cmd]")].map((b) => b.getAttribute("data-profile-cmd"))).toEqual(["edit", "import", "export", "reset", "reset-all"]);
    expect(container.querySelector<HTMLButtonElement>('[data-profile-cmd="reset"]')!.disabled).toBe(true);
    click(container.querySelector('[data-profile-cmd="edit"]'));
    expect(container.querySelector("[data-profile-editor]")).not.toBeNull();
    expect(container.querySelector("[data-profiles]")).toBeNull();
  });

  it("design-l3 L3-3 : la barre suit le brouillon en direct ; Enregistrer garde (barre à gauche, grands boutons)", () => {
    const { container, store } = renderApp();
    openEditor(container);
    click(container.querySelector(dockTile("left")));
    click(container.querySelector('[data-edit="button-size"] [data-choice="l"]'));
    const bar = () => container.querySelector<HTMLElement>('[data-toolbar="outils"]')!;
    expect(bar().dataset["dock"]).toBe("left");
    expect(bar().dataset["size"]).toBe("l");
    expect(store.hasOverride("defaut")).toBe(false);
    click(container.querySelector('button[data-edit="save"]'));
    expect(container.querySelector("[data-profile-editor]")).toBeNull();
    expect(bar().dataset["dock"]).toBe("left");
    expect(bar().dataset["size"]).toBe("l");
    expect(store.hasOverride("defaut")).toBe(true);
    expect(container.querySelector<HTMLElement>(".rb-layout")!.style.gridTemplateColumns).toBe("minmax(0, 1fr)");
  });

  it("design-l3 L3-3 : Fermer, Oui : la barre d'avant revient, rien n'est écrit", async () => {
    const { container, store } = renderApp();
    openEditor(container);
    click(container.querySelector(dockTile("left")));
    expect(container.querySelector('[data-toolbar="outils"]')?.getAttribute("data-dock")).toBe("left");
    vi.mocked(shell.confirm).mockClear();
    click(container.querySelector('button[data-edit="close"]'));
    expect(shell.confirm).toHaveBeenCalledWith("Abandonner les changements du profil « Par défaut » ?");
    await vi.waitFor(() => expect(container.querySelector("[data-profile-editor]")).toBeNull());
    expect(container.querySelector('[data-toolbar="outils"]')?.getAttribute("data-dock")).toBe("floating");
    expect(store.hasOverride("defaut")).toBe(false);
  });

  it("Enregistrer, écriture refusée : l'éditeur reste ouvert, un message est notifié", () => {
    const map = new Map<string, string>();
    let refuse = false;
    const kv: KeyValue = {
      getItem: (k) => map.get(k) ?? null,
      setItem: (k, v) => {
        if (refuse) throw new Error("QuotaExceededError");
        map.set(k, v);
      },
      removeItem: (k) => void map.delete(k),
    };
    const { container } = renderApp({ kv });
    openEditor(container);
    click(container.querySelector(dockTile("left")));
    vi.mocked(shell.notify).mockClear();
    refuse = true;
    click(container.querySelector('button[data-edit="save"]'));
    expect(container.querySelector("[data-profile-editor]")).not.toBeNull();
    expect(String(vi.mocked(shell.notify).mock.calls[0]?.[0])).toMatch(/^Profil non enregistré : .*QuotaExceededError/);
  });

  it("Enregistrer comme nouveau : cm1 actif, dans le menu", () => {
    const { container, store } = renderApp();
    openEditor(container);
    click(container.querySelector(dockTile("left")));
    const name = container.querySelector<HTMLInputElement>('input[data-edit="new-name"]')!;
    name.value = "CM1";
    name.dispatchEvent(new InputEvent("input", { bubbles: true }));
    click(container.querySelector('button[data-edit="save-new"]'));
    expect(store.activeId()).toBe("cm1");
    expect(container.querySelector('[data-toolbar="outils"]')?.getAttribute("data-dock")).toBe("left");
    openMenu(container);
    expect(container.querySelector('[data-profile="cm1"]')?.getAttribute("aria-checked")).toBe("true");
  });

  it("changer de panneau abandonne le brouillon", async () => {
    const { container } = renderApp();
    openEditor(container);
    click(container.querySelector(dockTile("left")));
    click(container.querySelector('button[data-item="settings"]'));
    await vi.waitFor(() => expect(container.querySelector("[data-profile-editor]")).toBeNull());
    click(container.querySelector('button[data-item="settings"]'));
    openEditor(container);
    expect(container.querySelector(dockTile("floating"))?.getAttribute("aria-checked")).toBe("true");
    expect(container.querySelector('[data-toolbar="outils"]')?.getAttribute("data-dock")).toBe("floating");
  });

  it("rangée des couleurs : quatre, clic sur Rouge → la couleur seule, l'épaisseur reste (OT35)", () => {
    const { container, tab } = renderApp();
    const presets = [...container.querySelectorAll('[data-toolbar="outils"] button[data-preset]')].map((b) => b.getAttribute("data-preset"));
    expect(presets).toEqual(["noir", "rouge", "bleu", "vert"]);
    expect(container.querySelector('[data-toolbar="pages"] button[data-preset]')).toBeNull();
    click(container.querySelector('button[data-preset="rouge"]'));
    expect(tab.engine["setItemStyle"]).toHaveBeenCalledWith({ color: "#dc2626" });
    expect(tab.engine["setPenStyle"]).not.toHaveBeenCalled();
  });

  it("préréglages : une seule rangée, dans la première barre de rôle tools (T11)", async () => {
    const bar = (id: string) => ({ id, role: "tools", dock: "top", groups: [{ id: "g", items: [{ id: `pen-${id}`, kind: "tool", tool: "pen", label: "Stylo" }, { id: `profiles-${id}`, kind: "action", action: "profiles", label: "Profil" }] }] });
    const text = JSON.stringify({
      format: "roomboard-profile", schema: 1, id: "deux", label: "Deux",
      toolbars: [bar("a"), bar("b")],
      presets: { pen: [{ id: "noir", label: "Noir", color: "#000000", width: 2 }] },
    });
    const files = fakeFiles([{ name: "deux.rbprofile", text }]);
    const { container } = renderApp({ files });
    openMenu(container);
    click(container.querySelector('[data-profile-cmd="import"]'));
    await vi.waitFor(() => expect(container.querySelector('[data-toolbar="b"]')).not.toBeNull());
    expect(container.querySelectorAll('[data-toolbar="a"] button[data-preset]')).toHaveLength(1);
    expect(container.querySelectorAll('[data-toolbar="b"] button[data-preset]')).toHaveLength(0);
  });

  it("Importer… : le profil choisi devient actif", async () => {
    const text = JSON.stringify({
      format: "roomboard-profile", schema: 1, id: "importe", label: "Importé", interface: { buttonSize: "l" },
      toolbars: [{ id: "outils", role: "tools", dock: "left", groups: [{ id: "g", items: [{ id: "pen", kind: "tool", tool: "pen", label: "Stylo" }, { id: "profiles", kind: "action", action: "profiles", label: "Profil" }] }] }],
    });
    const files = fakeFiles([{ name: "importe.rbprofile", text }]);
    const { container, store } = renderApp({ files });
    openMenu(container);
    click(container.querySelector('[data-profile-cmd="import"]'));
    expect(files.pick).toHaveBeenCalledTimes(1);
    await vi.waitFor(() => expect(container.querySelector('[data-toolbar="outils"]')?.getAttribute("data-dock")).toBe("left"));
    expect(store.activeId()).toBe("importe");
    expect(container.querySelector("[data-profiles]")).toBeNull();
  });

  it("Exporter… : ProfileFiles.save(par-defaut.rbprofile, JSON du profil)", async () => {
    const files = fakeFiles();
    const { container } = renderApp({ files });
    openMenu(container);
    click(container.querySelector('[data-profile-cmd="export"]'));
    await vi.waitFor(() => expect(files.save).toHaveBeenCalledTimes(1));
    const [name, text] = files.save.mock.calls[0]!;
    expect(name).toBe("par-defaut.rbprofile");
    expect(JSON.parse(text).id).toBe("defaut");
  });

  it("design-l3 L3-1 : l'éditeur est un aside.rb-sheet « Profils » dans .rb-popover[data-panel=\"profils\"]", () => {
    const { container } = renderApp();
    openEditor(container);
    const sheet = container.querySelector('.rb-popover[data-panel="profils"] > aside.rb-sheet[data-profile-editor]');
    expect(sheet?.getAttribute("role")).toBe("dialog");
    expect(sheet?.getAttribute("aria-label")).toBe("Profils");
  });

  it("design-l3 H15 : un préréglage ajouté au brouillon marche dans la barre montrée", () => {
    const { container, tab } = renderApp();
    openEditor(container);
    click(container.querySelector('button[data-edit="preset-add"]'));
    expect([...container.querySelectorAll('[data-toolbar="outils"] button[data-preset]')].map((b) => b.getAttribute("data-preset"))).toEqual(["noir", "rouge", "bleu", "couleur"]);
    click(container.querySelector('[data-toolbar="outils"] button[data-preset="couleur"]'));
    expect(tab.engine["setItemStyle"]).toHaveBeenCalledWith({ color: "#000000" });
  });

  it("design-l3 L3-4 : choisir « Simple » dans le sélecteur du panneau : éditeur remonté sur Simple, focus sur le sélecteur", async () => {
    const { container, store } = renderApp();
    openEditor(container);
    change(container.querySelector('select[data-edit="profile"]'), "simple");
    expect(store.activeId()).toBe("simple");
    expect(container.querySelector<HTMLInputElement>('input[data-edit="label"]')?.value).toBe("Simple (grands boutons)");
    await new Promise((r) => setTimeout(r, 0));
    const select = container.querySelector<HTMLSelectElement>('select[data-edit="profile"]');
    expect(document.activeElement).toBe(select);
    expect(select?.value).toBe("simple");
  });

  it("design-l3 L3-21 : Exporter du panneau écrit le brouillon ; Exporter… du menu, le profil enregistré", async () => {
    const files = fakeFiles();
    const { container } = renderApp({ files });
    openEditor(container);
    click(container.querySelector(dockTile("left")));
    click(container.querySelector('button[data-edit="export"]'));
    await vi.waitFor(() => expect(files.save).toHaveBeenCalledTimes(1));
    expect(JSON.parse(files.save.mock.calls[0]![1]).toolbars[0].dock).toBe("left");
    click(container.querySelector('button[data-edit="close"]'));
    await vi.waitFor(() => expect(container.querySelector("[data-profile-editor]")).toBeNull());
    openMenu(container);
    click(container.querySelector('[data-profile-cmd="export"]'));
    await vi.waitFor(() => expect(files.save).toHaveBeenCalledTimes(2));
    expect(JSON.parse(files.save.mock.calls[1]![1]).toolbars[0].dock).toBe("floating");
  });

  it("design-l3 L3-21 : Importer du panneau : le profil importé devient actif, l'éditeur remonte dessus", async () => {
    const text = JSON.stringify({
      format: "roomboard-profile", schema: 1, id: "importe", label: "Importé", interface: { buttonSize: "l" },
      toolbars: [{ id: "outils", role: "tools", dock: "left", groups: [{ id: "g", items: [{ id: "pen", kind: "tool", tool: "pen", label: "Stylo" }, { id: "profiles", kind: "action", action: "profiles", label: "Profil" }] }] }],
    });
    const files = fakeFiles([{ name: "importe.rbprofile", text }]);
    const { container, store } = renderApp({ files });
    openEditor(container);
    click(container.querySelector('button[data-edit="import"]'));
    await vi.waitFor(() => expect(store.activeId()).toBe("importe"));
    expect(container.querySelector("[data-profile-editor]")).not.toBeNull();
    expect(container.querySelector<HTMLSelectElement>('select[data-edit="profile"]')?.value).toBe("importe");
    expect(container.querySelector('[data-toolbar="outils"]')?.getAttribute("data-dock")).toBe("left");
  });

  it("design-l3 L3-19 : Revenir à l'origine sur une copie de defaut : copie retirée, éditeur remonté, taille m", () => {
    const { container, store } = renderApp();
    openEditor(container);
    click(container.querySelector('[data-edit="button-size"] [data-choice="s"]'));
    click(container.querySelector('button[data-edit="save"]'));
    expect(store.hasOverride("defaut")).toBe(true);
    openEditor(container);
    expect(container.querySelector('[data-edit="profile-tag"]')?.textContent).toBe("Fourni, modifié");
    click(container.querySelector('button[data-edit="revert"]'));
    expect(store.hasOverride("defaut")).toBe(false);
    expect(container.querySelector('[data-edit="profile-tag"]')?.textContent).toBe("Fourni");
    expect(container.querySelector('[data-toolbar="outils"]')?.getAttribute("data-size")).toBe("m");
  });

  it("design-l3 L3-19 (relecture) : après Revenir à l'origine, le focus revient sur le sélecteur de profil", async () => {
    const { container } = renderApp();
    openEditor(container);
    click(container.querySelector('[data-edit="button-size"] [data-choice="s"]'));
    click(container.querySelector('button[data-edit="save"]'));
    openEditor(container);
    click(container.querySelector('button[data-edit="revert"]'));
    await new Promise((r) => setTimeout(r, 0));
    expect(document.activeElement).toBe(container.querySelector('select[data-edit="profile"]'));
  });

  it("design-l3 L3-21 (relecture) : après un import depuis le panneau, le focus revient sur le sélecteur de profil", async () => {
    const text = JSON.stringify({
      format: "roomboard-profile", schema: 1, id: "importe", label: "Importé", interface: { buttonSize: "l" },
      toolbars: [{ id: "outils", role: "tools", dock: "left", groups: [{ id: "g", items: [{ id: "pen", kind: "tool", tool: "pen", label: "Stylo" }, { id: "profiles", kind: "action", action: "profiles", label: "Profil" }] }] }],
    });
    const { container, store } = renderApp({ files: fakeFiles([{ name: "importe.rbprofile", text }]) });
    openEditor(container);
    click(container.querySelector('button[data-edit="import"]'));
    await vi.waitFor(() => expect(store.activeId()).toBe("importe"));
    await new Promise((r) => setTimeout(r, 0));
    expect(document.activeElement).toBe(container.querySelector('select[data-edit="profile"]'));
  });

  it("design-l3 L3-4 (relecture) : choix refusé dans le sélecteur du panneau (id inconnu) : l'éditeur rouvert ensuite ne prend pas le focus", async () => {
    const { container, store } = renderApp();
    openEditor(container);
    const editor = container.querySelector("[data-profile-editor]");
    vi.mocked(shell.notify).mockClear();
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    change(container.querySelector('select[data-edit="profile"]'), "inconnu");
    warn.mockRestore();
    expect(String(vi.mocked(shell.notify).mock.calls[0]?.[0])).toMatch(/^Le choix du profil ne sera pas gardé/);
    expect(store.activeId()).toBe("defaut");
    expect(container.querySelector("[data-profile-editor]")).toBe(editor); // profil inchangé : aucun remontage
    click(container.querySelector('button[data-edit="close"]'));
    expect(container.querySelector("[data-profile-editor]")).toBeNull();
    openEditor(container);
    await new Promise((r) => setTimeout(r, 0));
    expect(document.activeElement).not.toBe(container.querySelector('select[data-edit="profile"]'));
  });

  it("design-l3 L3-4 (relecture) : après un choix réussi dans le panneau, l'éditeur rouvert ensuite ne prend pas le focus", async () => {
    const { container, store } = renderApp();
    openEditor(container);
    change(container.querySelector('select[data-edit="profile"]'), "simple");
    expect(store.activeId()).toBe("simple");
    await new Promise((r) => setTimeout(r, 0));
    expect(document.activeElement).toBe(container.querySelector('select[data-edit="profile"]'));
    click(container.querySelector('button[data-edit="close"]'));
    expect(container.querySelector("[data-profile-editor]")).toBeNull();
    openEditor(container);
    await new Promise((r) => setTimeout(r, 0));
    expect(document.activeElement).not.toBe(container.querySelector('select[data-edit="profile"]'));
  });

  it("design-l3 L3-32 : brouillon modifié, Réglages : question ; Non : panneau gardé, barre à gauche ; Oui : Réglages, barre en haut", async () => {
    const { container } = renderApp();
    openEditor(container);
    click(container.querySelector(dockTile("left")));
    vi.mocked(shell.confirm).mockClear();
    vi.mocked(shell.confirm).mockResolvedValueOnce(false);
    click(container.querySelector('button[data-item="settings"]'));
    expect(shell.confirm).toHaveBeenCalledWith("Abandonner les changements du profil « Par défaut » ?");
    await new Promise((r) => setTimeout(r, 0));
    expect(container.querySelector("[data-profile-editor]")).not.toBeNull();
    expect(container.querySelector("#reglages")).toBeNull();
    expect(container.querySelector('[data-toolbar="outils"]')?.getAttribute("data-dock")).toBe("left");
    click(container.querySelector('button[data-item="settings"]'));
    await vi.waitFor(() => expect(container.querySelector("#reglages")).not.toBeNull());
    expect(container.querySelector("[data-profile-editor]")).toBeNull();
    expect(container.querySelector('[data-toolbar="outils"]')?.getAttribute("data-dock")).toBe("floating");
  });

  it("OS13 (U2-4) : brouillon modifié, « Modifier » un bloc : la même question ; Non : l'éditeur de profils reste", async () => {
    blockEdit.ask = null;
    const { container, workspace } = renderApp();
    (workspace as unknown as Record<string, unknown>)["codeBlockOf"] = () => ({ block: { v: 1, type: "code", html: "", css: "", js: "", settings: [] }, trusted: true });
    openEditor(container);
    click(container.querySelector(dockTile("left")));
    vi.mocked(shell.confirm).mockClear();
    vi.mocked(shell.confirm).mockResolvedValueOnce(false);
    blockEdit.ask!("A");
    expect(shell.confirm).toHaveBeenCalledWith("Abandonner les changements du profil « Par défaut » ?");
    await new Promise((r) => setTimeout(r, 0));
    expect(container.querySelector("[data-profile-editor]")).not.toBeNull();
    expect(container.querySelector("[data-code-sheet]")).toBeNull();
  });

  it("design-l3 L3-32 : brouillon égal, Réglages : aucune question, Réglages ouverts dans le même tour", () => {
    const { container } = renderApp();
    openEditor(container);
    vi.mocked(shell.confirm).mockClear();
    click(container.querySelector('button[data-item="settings"]'));
    expect(shell.confirm).not.toHaveBeenCalled();
    expect(container.querySelector("[data-profile-editor]")).toBeNull();
    expect(container.querySelector("#reglages")).not.toBeNull();
  });

  it("design-l3 L3-32 : brouillon modifié, entrée en annotation : panneau fermé sans question ; à la sortie, la barre enregistrée", async () => {
    const a = fakeAnnotationUi();
    const { container } = renderApp({ caps: { ...CAPS, desktopAnnotation: true }, annotation: a.ui });
    openEditor(container);
    click(container.querySelector(dockTile("left")));
    vi.mocked(shell.confirm).mockClear();
    await a.control.enter();
    expect(container.querySelector("[data-profile-editor]")).toBeNull();
    expect(shell.confirm).not.toHaveBeenCalled();
    await a.control.exit();
    expect(container.querySelector('[data-toolbar="outils"]')?.getAttribute("data-dock")).toBe("floating");
  });

  it("design-l3 L3-2 : panneau ouvert : .rb-layout[data-panneau=\"profils\"] ; fermé : absent", () => {
    const { container } = renderApp();
    const layout = container.querySelector<HTMLElement>(".rb-layout")!;
    expect(layout.hasAttribute("data-panneau")).toBe(false);
    openEditor(container);
    expect(layout.getAttribute("data-panneau")).toBe("profils");
    click(container.querySelector('button[data-edit="close"]'));
    expect(layout.hasAttribute("data-panneau")).toBe(false);
  });

  it("design-l3 L3-2 : barre d'outils à droite, panneau ouvert : la barre garde sa case, le panneau est dans la scène", () => {
    const { container, store, active } = renderApp();
    store.save(setDock(BUILTIN_PROFILES[0]!, "outils", "right"));
    active.refresh();
    openEditor(container);
    const layout = container.querySelector<HTMLElement>(".rb-layout")!;
    expect(layout.style.gridTemplateColumns).toBe("minmax(0, 1fr)");
    const bar = container.querySelector('[data-toolbar="outils"]')!;
    const popover = container.querySelector('.rb-popover[data-panel="profils"]')!;
    expect(popover.parentElement).toBe(layout);
    expect(popover.contains(bar)).toBe(false);
    expect(bar.closest(".rb-island")?.getAttribute("data-anchor")).toBe("side-end");
  });

  it("design-l3 L3-22 : menu Profil en îlot : icône et texte par ligne, profil actif marqué check, textes inchangés", () => {
    const { container } = renderApp();
    openMenu(container);
    expect(container.querySelector("[data-profiles]")!.parentElement!.getAttribute("data-panel")).toBe("menu-profils");
    const rows = [...container.querySelectorAll("[data-profile-cmd]")].map((b) => [b.getAttribute("data-profile-cmd"), b.querySelector("svg")?.getAttribute("data-icon"), b.textContent]);
    expect(rows).toEqual([
      ["edit", "profile", "Modifier…"],
      ["import", "import", "Importer…"],
      ["export", "export", "Exporter…"],
      ["reset", "reset", "Remettre à zéro ce profil"],
      ["reset-all", "reset", "Tout remettre à zéro"],
    ]);
    expect(container.querySelector('[data-profile="defaut"] svg')?.getAttribute("data-icon")).toBe("check");
    expect(container.querySelector('[data-profile="simple"] svg')).toBeNull();
    expect(container.querySelector('[data-profile="defaut"]')?.textContent).toBe("Par défaut");
  });
});

describe("App — grille (C9 éditeur, E7, E8)", () => {
  const GRID = 'button[data-item="grid"]';
  const panelOf = (c: HTMLElement): Element | null => c.querySelector("#grille");
  // OG69 (G2) : Type en pastilles (`role="radio"`, `data-choice`).
  const chooseKind = (c: HTMLElement, kind: string): void => {
    // OG72 (G6) : Type sous « Réglages fins », replié sur une page sans grille.
    const fine = c.querySelector<HTMLButtonElement>('#grille [data-grille="fine"][aria-expanded="false"]');
    fine?.click();
    const el = c.querySelector<HTMLButtonElement>(`#grille [data-grille="kind"] [data-choice="${kind}"]`);
    expect(el).not.toBeNull();
    el!.click();
  };

  it("E7 : « Grille » ouvre #grille ; Carreaux → aperçu sur l'onglet actif ; second clic : fermé, aperçu coupé, rien d'écrit", () => {
    const { container, tab } = renderApp();
    click(container.querySelector(GRID));
    expect(panelOf(container)).not.toBeNull();
    chooseKind(container, "squares");
    expect(tab.engine.previewGrid).toHaveBeenCalledTimes(1);
    expect(tab.engine.previewGrid!.mock.calls[0]![0]).toMatchObject({ levels: [{ kind: "squares", spacingX: 40, color: "#94a3b8", lineWidth: 1 }] });
    click(container.querySelector(GRID));
    expect(panelOf(container)).toBeNull();
    expect(tab.engine.endGridPreview).toHaveBeenCalledTimes(1);
    expect(tab.engine.run).not.toHaveBeenCalled();
  });

  it("S2 : Appliquer → un SetGrid sur la page montrée, aperçu coupé, panneau fermé", () => {
    const { container, tab } = renderApp();
    click(container.querySelector(GRID));
    chooseKind(container, "squares");
    click(container.querySelector('#grille [data-grille="apply"]'));
    expect(tab.engine.run).toHaveBeenCalledTimes(1);
    expect(tab.engine.run!.mock.calls[0]![0]).toMatchObject({ type: "SetGrid", page: "p", grid: { levels: [{ kind: "squares" }] } });
    expect(tab.engine.endGridPreview).toHaveBeenCalledTimes(1);
    expect(panelOf(container)).toBeNull();
  });

  it("OG72 (G10) : « Toutes les pages » → un ApplyGrid sur toutes les pages et les pages neuves ; « Les nouvelles » → la page montrée et newPages", () => {
    const { container, tab } = renderApp();
    click(container.querySelector(GRID));
    chooseKind(container, "squares");
    click(container.querySelector('#grille [data-grille="target"] [data-choice="all"]'));
    click(container.querySelector('#grille [data-grille="apply"]'));
    expect(tab.engine.run).toHaveBeenCalledTimes(1);
    expect(tab.engine.run!.mock.calls[0]![0]).toMatchObject({ type: "ApplyGrid", pages: ["p1", "p2", "p3"], newPages: true, from: "p", grid: { levels: [{ kind: "squares" }] } });
    expect(panelOf(container)).toBeNull();
    click(container.querySelector(GRID));
    chooseKind(container, "dots");
    click(container.querySelector('#grille [data-grille="target"] [data-choice="new"]'));
    click(container.querySelector('#grille [data-grille="apply"]'));
    expect(tab.engine.run!.mock.calls[1]![0]).toMatchObject({ type: "ApplyGrid", pages: ["p"], newPages: true, from: "p", grid: { levels: [{ kind: "dots" }] } });
  });

  it("E8, CR6 : Appliquer refusé par le cœur : panneau ouvert, message affiché, aperçu gardé", () => {
    const { container, tab } = renderApp();
    tab.engine.run!.mockReturnValueOnce(null);
    click(container.querySelector(GRID));
    chooseKind(container, "squares");
    tab.emit({ error: "grille invalide" });
    click(container.querySelector('#grille [data-grille="apply"]'));
    expect(tab.engine.run).toHaveBeenCalledTimes(1);
    expect(panelOf(container)).not.toBeNull();
    expect(container.querySelector('#grille [data-grille="error"]')?.textContent).toBe("grille invalide");
    expect(tab.engine.endGridPreview).not.toHaveBeenCalled();
  });

  it("CR3 : aperçu, autre onglet, retour : aucune grille (aperçu coupé sur le moteur de départ, jamais rouvert)", () => {
    const { container, workspace, tab } = renderApp();
    click(container.querySelector(GRID));
    chooseKind(container, "squares");
    const second = fakeTab("B.roomboard");
    workspace.tabs.add("board", second.session, true);
    workspace.tabs.activate(workspace.tabs.list()[0]!.id);
    expect(panelOf(container)).toBeNull();
    expect(tab.engine.previewGrid).toHaveBeenCalledTimes(1);
    expect(tab.engine.endGridPreview).toHaveBeenCalledTimes(1);
    expect(tab.engine.endGridPreview!.mock.invocationCallOrder[0]!).toBeGreaterThan(tab.engine.previewGrid!.mock.invocationCallOrder[0]!);
    expect(second.engine.previewGrid).not.toHaveBeenCalled();
    expect(second.engine.endGridPreview).not.toHaveBeenCalled();
    expect(tab.engine.run).not.toHaveBeenCalled();
  });

  it("E8 : page ou version qui change pendant la séance : panneau fermé, rien d'écrit ; une erreur seule ne ferme pas", () => {
    const { container, tab } = renderApp();
    click(container.querySelector(GRID));
    tab.emit({ error: "refus" });
    expect(panelOf(container)).not.toBeNull();
    tab.emit({ page: "p2" });
    expect(panelOf(container)).toBeNull();
    click(container.querySelector(GRID));
    tab.emit({ version: 7 });
    expect(panelOf(container)).toBeNull();
    expect(tab.engine.run).not.toHaveBeenCalled();
    expect(tab.engine.endGridPreview).toHaveBeenCalledTimes(2);
  });

  it("E8, Review Focus 5 : onglet changé pendant la séance : panneau fermé, aperçu coupé sur l'onglet de départ seulement", () => {
    const { container, workspace, tab } = renderApp();
    click(container.querySelector(GRID));
    chooseKind(container, "dots");
    const second = fakeTab("B.roomboard");
    workspace.tabs.add("board", second.session, true);
    expect(panelOf(container)).toBeNull();
    expect(tab.engine.endGridPreview).toHaveBeenCalledTimes(1);
    expect(second.engine.endGridPreview).not.toHaveBeenCalled();
    expect(second.engine.previewGrid).not.toHaveBeenCalled();
  });

  it("E7 : ouvrir un autre panneau abandonne la séance", () => {
    const { container, tab } = renderApp();
    click(container.querySelector(GRID));
    chooseKind(container, "squares");
    click(container.querySelector('button[data-item="settings"]'));
    expect(panelOf(container)).toBeNull();
    expect(tab.engine.endGridPreview).toHaveBeenCalledTimes(1);
    expect(tab.engine.run).not.toHaveBeenCalled();
  });
});

describe("App : barre du média (C14)", () => {
  const MEDIA = {
    id: "m1",
    kind: "media",
    media: { asset: "ab".repeat(32), mediaType: "video", w: 200, h: 100, duration: 2.5, poster: null, trimStart: 0, trimEnd: null, loop: false, volume: 1 },
  };

  it("OG34 : la barre du média vit dans la section Média du panneau d'options, plus de barre flottante", async () => {
    const { container, tab } = renderApp();
    tab.showMedia(MEDIA);
    await vi.waitFor(() => expect(container.querySelector("[data-media-bar]")).not.toBeNull());
    expect(container.querySelectorAll(".rb-media-bar")).toHaveLength(0);
    expect(container.querySelector("[data-media-bar]")!.closest('[data-options] [data-option="media"] .rb-opt-body')).not.toBeNull();
  });

  it("visible pour un média sélectionné, absente sinon", async () => {
    const { container, tab } = renderApp();
    expect(container.querySelector("[data-media-bar]")).toBeNull();
    tab.showMedia(MEDIA);
    await vi.waitFor(() => expect(container.querySelector("[data-media-bar]")).not.toBeNull());
    tab.showMedia(null);
    await vi.waitFor(() => expect(container.querySelector("[data-media-bar]")).toBeNull());
  });

  it("Lecture : le lecteur de la session reçoit l'élément et ses réglages", async () => {
    const { container, tab } = renderApp();
    tab.showMedia(MEDIA);
    await vi.waitFor(() => expect(container.querySelector("[data-media-bar]")).not.toBeNull());
    container.querySelector<HTMLButtonElement>('[data-media="toggle"]')!.click();
    expect(tab.media.toggle).toHaveBeenCalledWith("m1", expect.objectContaining({ asset: MEDIA.media.asset, duration: 2.5, volume: 1 }));
  });

  it("« Début ici » écrit un SetMedia par engine.run", async () => {
    const { container, tab } = renderApp();
    tab.showMedia(MEDIA);
    await vi.waitFor(() => expect(container.querySelector("[data-media-bar]")).not.toBeNull());
    container.querySelector<HTMLButtonElement>('[data-media="start"]')!.click();
    expect(tab.engine["run"]).toHaveBeenCalledWith(expect.objectContaining({ type: "SetMedia", id: "m1", trimEnd: null, loop: false, volume: 1 }));
  });

  it("refus du cœur : message dans la barre", async () => {
    const { container, tab } = renderApp();
    tab.engine["run"]!.mockReturnValueOnce(null);
    tab.emit({ error: "durée inconnue" });
    tab.showMedia(MEDIA);
    await vi.waitFor(() => expect(container.querySelector("[data-media-bar]")).not.toBeNull());
    container.querySelector<HTMLButtonElement>('[data-media="end"]')!.click();
    await vi.waitFor(() => expect(container.querySelector('[data-media="error"]')?.textContent).toBe("durée inconnue"));
  });

  it("R8 : média lié introuvable, lecture grisée dès l'ouverture de la barre (M31)", async () => {
    const { container, tab } = renderApp();
    tab.showMedia(MEDIA, "echec");
    await vi.waitFor(() => expect(container.querySelector("[data-media-bar]")).not.toBeNull());
    expect(container.querySelector<HTMLButtonElement>('[data-media="toggle"]')!.disabled).toBe(true);
  });
});

describe("App : barre 3D (C15)", () => {
  const MODEL = {
    id: "o1",
    kind: "model3d",
    model3d: { asset: "ef".repeat(32), format: "glb", w: 200, h: 100, files: [], yaw: Math.PI / 6, pitch: Math.PI / 9, snapshot: null },
  };
  const MEDIA = {
    id: "m1",
    kind: "media",
    media: { asset: "ab".repeat(32), mediaType: "video", w: 200, h: 100, duration: 2.5, poster: null, trimStart: 0, trimEnd: null, loop: false, volume: 1 },
  };

  it("barre visible pour un objet 3D seul sélectionné, absente pour un groupe ou un autre élément", async () => {
    const { container, tab } = renderApp();
    expect(container.querySelector("[data-model3d-bar]")).toBeNull();
    tab.showModel3d(MODEL);
    await vi.waitFor(() => expect(container.querySelector("[data-model3d-bar]")).not.toBeNull());
    // OG34 : comme la barre du média, dans sa section du panneau d'options (Objet 3D), aucune rangée.
    expect(container.querySelector("[data-model3d-bar]")!.closest('[data-options] [data-option="model3d"] .rb-opt-body')).not.toBeNull();
    expect(container.querySelector('[data-model3d="name"]')?.textContent).toBe("chaise.glb");
    tab.showModel3d(null); // groupe : la session ne rend aucun objet 3D seul
    await vi.waitFor(() => expect(container.querySelector("[data-model3d-bar]")).toBeNull());
    tab.showMedia(MEDIA);
    await vi.waitFor(() => expect(container.querySelector("[data-media-bar]")).not.toBeNull());
    expect(container.querySelector("[data-model3d-bar]")).toBeNull();
  });

  it("Tourner et Vue initiale appellent la session active", async () => {
    const { container, tab } = renderApp();
    tab.showModel3d(MODEL);
    await vi.waitFor(() => expect(container.querySelector("[data-model3d-bar]")).not.toBeNull());
    container.querySelector<HTMLButtonElement>('[data-model3d="orbit"]')!.click();
    expect(tab.model3d.toggleOrbit).toHaveBeenCalledTimes(1);
    container.querySelector<HTMLButtonElement>('[data-model3d="reset"]')!.click();
    expect(tab.model3d.resetModelView).toHaveBeenCalledTimes(1);
  });

  it("sans WebGL : message « 3D indisponible sur ce poste : le modèle garde son image », boutons grisés", async () => {
    const { container, tab } = renderApp();
    tab.showModel3d(MODEL, "sans-webgl");
    await vi.waitFor(() => expect(container.querySelector("[data-model3d-bar]")).not.toBeNull());
    expect(container.querySelector('[data-model3d="message"]')?.textContent).toBe("3D indisponible sur ce poste : le modèle garde son image");
    expect(container.querySelector<HTMLButtonElement>('[data-model3d="orbit"]')!.disabled).toBe(true);
    expect(container.querySelector<HTMLButtonElement>('[data-model3d="reset"]')!.disabled).toBe(true);
  });
});

describe("App — design-l4 : bandeau et réglage du cadre (L4-14, L4-16)", () => {
  afterEach(() => clearToast());
  it("S4 : bandeau dans la case de la scène ; L4-16 : effacé à l'entrée en annotation", async () => {
    const a = fakeAnnotationUi();
    const { container } = renderApp({ caps: { ...CAPS, desktopAnnotation: true }, annotation: a.ui });
    showToast(sentToBoardToast(2));
    expect(container.querySelector(".rb-toasts")?.parentElement).toBe(container.querySelector(".rb-layout"));
    expect(container.querySelector(".rb-toast")?.textContent).toBe("Envoyé au tableau : page 2");
    await a.control.enter();
    expect(container.querySelector(".rb-toast")).toBeNull();
  });
  it("S3 : Réglages, bouton du cadre avec la capacité d'annotation ; absent sans elle (H10)", () => {
    const device = createDeviceSettings(null);
    const on = renderApp({ caps: { ...CAPS, desktopAnnotation: true }, device });
    click(on.container.querySelector('button[data-item="settings"]'));
    const btn = () => on.container.querySelector('button[data-reglage="cadre"]');
    expect(btn()?.textContent).toBe("Cadre de l'annotation : affiché");
    click(btn());
    expect(device.frame()).toBe(false);
    expect(btn()?.textContent).toBe("Cadre de l'annotation : masqué");
    const off = renderApp({ device: createDeviceSettings(null) });
    click(off.container.querySelector('button[data-item="settings"]'));
    expect(off.container.querySelector('button[data-reglage="cadre"]')).toBeNull();
  });
});

describe("App — design-l2 : îlots (L2-5, L2-6, L2-8, L2-13, L2-14, L2-19)", () => {
  const corner = (c: HTMLElement, k: string): Element => c.querySelector(`.rb-islands > .rb-corner[data-corner="${k}"]`)!;
  it("design-l2 L2-14 : defaut sans bande : grille « stage » seule ; calque .rb-islands enfant de .rb-layout", () => {
    const { container } = renderApp();
    const layout = container.querySelector<HTMLElement>(".rb-layout")!;
    expect(layout.style.gridTemplateAreas).toBe('"stage"');
    expect(container.querySelector(".rb-islands")?.parentElement).toBe(layout);
    expect(container.querySelector(".rb-floating")).toBeNull();
    expect(container.querySelector(".rb-slot")).toBeNull();
  });
  it("OI61 D9 (discrimine) : Entrée ou Échap sur la poignée : focus rendu à la scène (main.rb-stages), plus sur la poignée", () => {
    const { container, stages } = renderApp();
    document.body.append(stages);
    for (const key of ["Enter", "Escape"]) {
      const g = container.querySelector<HTMLButtonElement>('[data-island="panneaux"] [data-island-grip]')!;
      g.focus();
      expect(document.activeElement, key).toBe(g);
      g.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true }));
      expect(document.activeElement, key).toBe(stages);
    }
    stages.remove();
  });
  it("design-l2 L2-5 : menu puis onglets et #etat en haut à gauche ; panneaux en haut à droite ; historique en bas à gauche ; outils et pages centrés", () => {
    const { container } = renderApp();
    expect(corner(container, "top-start").querySelector('.rb-corner-menu > .rb-island[data-island="menu"]')).not.toBeNull();
    const head = corner(container, "top-start").querySelector('.rb-island.rb-head[data-island="onglets"]')!;
    expect(head.querySelector("[data-tabs]")).not.toBeNull();
    expect(head.nextElementSibling?.id).toBe("etat");
    expect(corner(container, "top-end").querySelector('[data-island="panneaux"] button[data-item="profiles"]')).not.toBeNull();
    expect(corner(container, "bottom-start").querySelector('[data-island="historique"] button[data-item="undo"]')).not.toBeNull();
    for (const id of ["outils", "pages"]) expect(container.querySelector(`.rb-islands > .rb-island[data-island="${id}"]`), id).not.toBeNull();
    expect(container.querySelectorAll("[data-island-grip]")).toHaveLength(6); // outils, pages, menu, panneaux, historique, options (OI61 D1, T4)
  });
  it("barre latérale : à side-start, data-toolbar pages ; #pages et page-prev/next dans la barre d'outils, aucun îlot bas-centre", () => {
    const { container } = renderApp();
    const island = container.querySelector<HTMLElement>('[data-island="pages"]')!;
    expect(island.dataset["anchor"]).toBe("side-start");
    expect(island.querySelector('[data-toolbar="pages"]')).not.toBeNull();
    expect(island.querySelector("#pages")).toBeNull();
    for (const id of ["page-prev", "page-next"]) expect(container.querySelector(`[data-toolbar="outils"] [data-item="${id}"]`), id).not.toBeNull();
    expect(container.querySelector('[data-toolbar="outils"] #pages')).not.toBeNull();
    expect(container.querySelector('[data-anchor="bottom-center"]')).toBeNull();
  });
  it("barre latérale : page-number et le port sidebar.toggle déplient puis replient ; focus sur la miniature montrée", () => {
    const sidebar: NonNullable<AppProps["sidebar"]> = {};
    const { container } = renderApp({ sidebar, tab: fakeTab("A.roomboard", { page: "p1" }) });
    const island = container.querySelector<HTMLElement>('[data-island="pages"]')!;
    expect(island.dataset["collapsed"]).toBe("1");
    expect(container.querySelector('[data-item="page-add"]')!.closest("[hidden]")).not.toBeNull();
    click(container.querySelector('button[data-item="page-number"]'));
    expect(island.dataset["collapsed"]).toBeUndefined();
    expect(container.querySelector('button[data-item="page-number"]')!.getAttribute("aria-pressed")).toBe("true");
    expect(container.querySelector('[data-item="page-add"]')!.closest("[hidden]")).toBeNull();
    click(container.querySelector('button[data-item="page-number"]'));
    expect(island.dataset["collapsed"]).toBe("1");
    sidebar.toggle!("pages");
    expect(island.dataset["collapsed"]).toBeUndefined();
    expect(document.activeElement?.getAttribute("data-page-id")).toBe("p1");
  });
  it("barre latérale : miniatures, mode portrait et suppression vers le moteur de l'onglet actif ; miniature demandée à l'espace de travail", async () => {
    const { container, tab, workspace } = renderApp({ tab: fakeTab("A.roomboard", { page: "p2", pageIndex: 1, pageCount: 3 }) });
    click(container.querySelector('button[data-item="page-number"]'));
    expect(container.querySelectorAll(".rb-pages-list [data-page]")).toHaveLength(3);
    expect(container.querySelector('.rb-pages-list [data-page="2"]')!.getAttribute("aria-current")).toBe("page");
    click(container.querySelector('[data-edit="page-mode"] [data-choice="portrait"]'));
    expect(tab.engine["setPageMode"]).toHaveBeenCalledWith("portrait");
    await vi.waitFor(() => expect(workspace.pageThumb).toHaveBeenCalledWith(tab.session, "p2", expect.any(Number), expect.any(AbortSignal)));
    container.querySelector<HTMLElement>('.rb-pages-list [data-page="3"]')!.dispatchEvent(new KeyboardEvent("keydown", { key: "Delete", bubbles: true }));
    expect(tab.engine["showPage"]).toHaveBeenCalledWith("p3");
    expect(tab.engine["removePage"]).toHaveBeenCalled();
  });
  it("design-l2 L2-6 : rôle menu rendu par MenuBar ; liste fermée mais dans le DOM ; une ligne lance son action", () => {
    const { container, workspace } = renderApp();
    const toggle = container.querySelector('[data-toolbar="menu"] [data-menu-toggle]')!;
    expect(toggle.getAttribute("aria-haspopup")).toBe("menu");
    const list = container.querySelector<HTMLElement>('[data-toolbar="menu"] [data-menu-list]')!;
    expect(list.hidden).toBe(true);
    expect([...list.querySelectorAll('button[role="menuitem"]')].map((b) => b.getAttribute("data-item"))).toEqual(["file-new", "file-open", "file-import", "file-save", "file-save-as", "page-insert-file", "export", "recognize-text", "help", "page-clear", "grid", "settings", "bars-reset"]);
    click(list.querySelector('button[data-item="export"]'));
    click(list.querySelector('button[data-item="export-pdf"]'));
    expect(workspace.exportPdf).toHaveBeenCalledTimes(1);
  });
  it("OI68 menu : « Exporter en PDF (pages entières) » appelle workspace.exportPdf({ wholePages: true }) ; « Exporter en PDF… » garde son libellé et exporte par cadre", () => {
    const { container, workspace } = renderApp();
    const list = container.querySelector<HTMLElement>('[data-toolbar="menu"] [data-menu-list]')!;
    const open = (): void => click(list.querySelector('button[data-item="export"]'));
    open();
    const whole = list.querySelector<HTMLButtonElement>('button[data-item="export-pdf-pages"]');
    expect(whole?.textContent).toContain("Exporter en PDF (pages entières)");
    expect(list.querySelector('button[data-item="export-pdf"]')?.textContent).toContain("Exporter en PDF…");
    click(whole);
    open();
    click(list.querySelector('button[data-item="export-pdf"]'));
    expect(vi.mocked(workspace.exportPdf).mock.calls).toEqual([[{ wholePages: true }], []]);
  });
  it("design-l2 L2-13 : préréglages dans l'îlot contextuel, à l'intérieur de [data-toolbar=\"outils\"]", () => {
    const { container } = renderApp();
    expect(container.querySelectorAll('[data-toolbar="outils"] > [data-island-context] button[data-preset]')).toHaveLength(4);
    expect(container.querySelectorAll('[data-toolbar="outils"] button[data-preset]')).toHaveLength(4);
  });
  it("design-l2 L2-8 : Replier : data-collapsed sur la barre, gardé sur l'appareil, jamais dans le profil", () => {
    const device = createDeviceSettings(null);
    const { container, store } = renderApp({ device });
    click(container.querySelector('[data-island="outils"] [data-island-collapse]'));
    expect(container.querySelector('[data-toolbar="outils"]')?.getAttribute("data-collapsed")).toBe("1");
    expect(device.island("defaut", "outils")).toEqual({ at: null, collapsed: true });
    expect(store.get("defaut")?.toolbars.find((b) => b.id === "outils")?.collapsed).toBe(false);
  });
  it("design-l2 L2-5 : copie d'avant L2 (bandes, sans menu) : onglets et #etat en îlot au coin de la case de la scène, scène sous la bande", () => {
    const { container, store, active } = renderApp();
    store.save(beforeL4Copy("ancienne"));
    active.choose("ancienne");
    const layout = container.querySelector<HTMLElement>(".rb-layout")!;
    expect(layout.style.gridTemplateAreas).toBe('"stage"');
    expect(corner(container, "top-start").querySelector(".rb-corner-menu")?.children).toHaveLength(0);
    expect(corner(container, "top-start").querySelector('.rb-head[data-island="onglets"] [data-tabs]')).not.toBeNull();
    expect(container.querySelector("#etat")?.getAttribute("role")).toBe("status");
    expect(container.querySelector('[data-toolbar="outils"]')?.closest(".rb-island")?.getAttribute("data-anchor")).toBe("top-center");
  });
  it("design-l2 H11 : rôle inconnu flottant : en haut à droite, après panneaux", () => {
    const { container, store, active } = renderApp();
    const odd: Bar = {
      id: "zoom", role: "zoom", dock: "floating", collapsed: false, rest: {},
      groups: [{ id: "z", rest: {}, items: [{ id: "fit-2", kind: "action", action: "fit-page", label: "Ajuster", requires: [], rest: {} }] }],
    };
    store.save({ ...BUILTIN_PROFILES[0]!, id: "zoome", label: "Zoomé", toolbars: [...BUILTIN_PROFILES[0]!.toolbars, odd] });
    active.choose("zoome");
    expect([...corner(container, "top-end").children].map((e) => e.getAttribute("data-island"))).toEqual(["panneaux", "zoom"]);
  });
  it("design-l2 L2-19 : en annotation, aucun îlot de barre n'est rendu ; la bande d'annotation seule", async () => {
    const a = fakeAnnotationUi();
    const { container } = renderApp({ caps: { ...CAPS, desktopAnnotation: true }, annotation: a.ui });
    await a.control.enter();
    expect(container.querySelector('.rb-island[data-island="outils"]')).toBeNull();
    expect(container.querySelector('.rb-slot [data-toolbar="annotation"]')).not.toBeNull();
  });
});

describe("App — panneau d'options sous un panneau passager (T34)", () => {
  it("Grille ouverte : le panneau d'options est retiré ; fermée : il revient", () => {
    const { container } = renderApp();
    const GRID = 'button[data-item="grid"]';
    expect(container.querySelector("[data-options]")).not.toBeNull();
    click(container.querySelector(GRID));
    expect(container.querySelector("#grille")).not.toBeNull();
    expect(container.querySelector("[data-options]")).toBeNull();
    click(container.querySelector(GRID));
    expect(container.querySelector("[data-options]")).not.toBeNull();
  });
  it("Réglages ouverts : le panneau d'options est retiré", () => {
    const { container } = renderApp();
    click(container.querySelector('button[data-item="settings"]'));
    expect(container.querySelector(".rb-popover")).not.toBeNull();
    expect(container.querySelector("[data-options]")).toBeNull();
  });
});

describe("App — grille à un geste et aimant (OG69, G1, G4, G5)", () => {
  const press = (init: KeyboardEventInit): void => {
    window.dispatchEvent(new KeyboardEvent("keydown", { bubbles: true, cancelable: true, ...init }));
  };
  const setGrids = (tab: FakeTab): unknown[] =>
    tab.engine.run!.mock.calls.map((c) => c[0] as { type: string; grid?: unknown }).filter((c) => c.type === "SetGrid").map((c) => c.grid);

  it("G4 : « Afficher la grille » (îlot « Annuler et vue ») pose la grille neuve du Créateur, carreaux de 40, sans toucher à l'aimant (OT37) ; Ctrl+' aussi", () => {
    const { container, tab } = renderApp();
    const button = container.querySelector<HTMLButtonElement>('button[data-item="grid-toggle"]');
    expect(button?.getAttribute("aria-label")).toBe("Afficher la grille");
    expect(button?.getAttribute("aria-keyshortcuts")).toBe("Control+'");
    click(button);
    press({ key: "'", code: "Quote", ctrlKey: true });
    const grids = setGrids(tab);
    expect(grids).toHaveLength(2);
    for (const g of grids) expect(g).toMatchObject({ visible: true, snap: false, levels: [{ kind: "squares", spacingX: 40, spacingY: 40 }] });
  });

  it("G4 : appui long sur le bouton Grille ou Ctrl+Maj+' : le Créateur s'ouvre, sans basculer la grille", () => {
    vi.useFakeTimers();
    try {
      const { container, tab } = renderApp();
      const button = container.querySelector<HTMLButtonElement>('button[data-item="grid-toggle"]')!;
      button.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true, pointerType: "touch", button: 0 }));
      vi.advanceTimersByTime(600);
      button.dispatchEvent(new PointerEvent("pointerup", { bubbles: true, pointerType: "touch" }));
      button.dispatchEvent(new MouseEvent("click", { bubbles: true, detail: 1 }));
      expect(container.querySelector("#grille")).not.toBeNull();
      expect(setGrids(tab)).toEqual([]);
      press({ key: '"', code: "Quote", ctrlKey: true, shiftKey: true });
      expect(container.querySelector("#grille")).toBeNull();
      press({ key: "4", code: "Digit4", ctrlKey: true, shiftKey: true });
      expect(container.querySelector("#grille")).not.toBeNull();
    } finally {
      vi.useRealTimers();
    }
  });

  it("G1 : Échap dans le panneau ferme sans appliquer ; le focus revient au bouton qui l'a ouvert", () => {
    const { container, tab } = renderApp();
    const opener = container.querySelector<HTMLButtonElement>('button[data-item="grid"]')!;
    opener.focus();
    click(opener);
    const panel = container.querySelector("#grille")!;
    expect(panel.contains(document.activeElement)).toBe(true);
    document.activeElement!.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true }));
    expect(container.querySelector("#grille")).toBeNull();
    expect(tab.engine.run).not.toHaveBeenCalled();
    const back = document.activeElement;
    expect(back === opener || back?.closest('[data-toolbar="menu"]') !== null).toBe(true);
  });

  it("G1 (relecture) : panneau fermé par un changement de version : le focus ne saute pas au bouton ouvreur", () => {
    const { container, tab } = renderApp();
    const opener = container.querySelector<HTMLButtonElement>('button[data-item="grid"]')!;
    opener.focus();
    click(opener);
    expect(container.querySelector("#grille")).not.toBeNull();
    tab.emit({ version: 7 });
    expect(container.querySelector("#grille")).toBeNull();
    expect(document.activeElement).not.toBe(opener);
    expect(document.activeElement?.closest('[data-toolbar="menu"]') ?? null).toBeNull();
  });

  it("OT37 : la grille montrée ou cachée et l'aimant sont deux choix séparés", () => {
    const { container, tab } = renderApp();
    const level = { kind: "seyes", spacingX: 30, spacingY: 30, originX: 0, originY: 0, color: "#000000", line: "solid", lineWidth: 1, snap: true, visible: true };
    let grid: Record<string, unknown> | null = { visible: true, snap: true, above: false, levels: [level] };
    const real = tab.session.board.doc.page;
    (tab.session.board.doc as unknown as { page: unknown }).page = (id: string) => ({ ...(real(id) as unknown as object), grid });
    const button = container.querySelector<HTMLButtonElement>('button[data-item="grid-toggle"]')!;
    tab.emit({ version: 2, magnet: true });
    expect(button.getAttribute("aria-pressed")).toBe("true");
    click(button);
    expect(setGrids(tab).at(-1)).toEqual({ ...grid, visible: false });
    grid = { ...grid, visible: false };
    tab.emit({ version: 3, magnet: true });
    expect(button.getAttribute("aria-pressed")).toBe("false");
    expect(container.querySelector('[data-item="magnet"]')?.getAttribute("aria-pressed")).toBe("true");
    click(button);
    expect(setGrids(tab).at(-1)).toEqual({ ...grid, visible: true });
  });

  it("G5, OT37 : Alt+G et le bouton « Aimant », près de « Grille », quel que soit l'outil ; plus de double dans la rangée des formes", () => {
    const { container, tab } = renderApp();
    press({ key: "g", code: "KeyG", altKey: true });
    expect(tab.engine.toggleMagnet).toHaveBeenCalledTimes(1);
    const magnet = container.querySelector<HTMLButtonElement>('[data-toolbar="historique"] button[data-item="magnet"]')!;
    expect([magnet.getAttribute("aria-label"), magnet.getAttribute("aria-pressed"), magnet.disabled]).toEqual(["Aimant", "false", false]);
    for (const tool of ["pen", "select", "rect"]) {
      tab.emit({ tool, magnet: true });
      expect(magnet.getAttribute("aria-pressed")).toBe("true");
      expect(container.querySelector("[data-magnet]")).toBeNull();
    }
    click(magnet);
    expect(tab.engine.toggleMagnet).toHaveBeenCalledTimes(2);
  });
});

describe("Aide : focus rendu et Échap (T39)", () => {
  const helpOpen = (c: HTMLElement): boolean => c.querySelector('[data-panel="aide"]') !== null;
  it("ouverte par le menu ☰ au clavier : à la fermeture, le focus revient au bouton du menu", () => {
    const { container } = renderApp();
    const toggle = container.querySelector<HTMLElement>('[data-toolbar="menu"] [data-menu-toggle]')!;
    toggle.focus();
    click(toggle);
    click(container.querySelector('[data-menu-list] button[data-item="help"]'));
    expect(helpOpen(container)).toBe(true);
    click(container.querySelector("button[data-help-close]"));
    expect(helpOpen(container)).toBe(false);
    expect(document.activeElement).toBe(toggle);
  });
  it("ouverte par « ? » sans focus : à la fermeture, le focus va à la scène, non au corps de la page", () => {
    const { container, stages } = renderApp();
    (document.activeElement as HTMLElement | null)?.blur();
    document.dispatchEvent(new KeyboardEvent("keydown", { key: "?", bubbles: true }));
    expect(helpOpen(container)).toBe(true);
    click(container.querySelector("button[data-help-close]"));
    expect(helpOpen(container)).toBe(false);
    expect(document.activeElement).toBe(stages);
    expect(document.activeElement).not.toBe(document.body);
  });
  it("Échap ferme l'Aide même si le focus n'est pas dans le panneau, sans atteindre le reste de la page", () => {
    const { container } = renderApp();
    document.dispatchEvent(new KeyboardEvent("keydown", { key: "?", bubbles: true }));
    expect(helpOpen(container)).toBe(true);
    (document.activeElement as HTMLElement | null)?.blur();
    const seen = vi.fn();
    window.addEventListener("keydown", seen);
    document.body.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true }));
    window.removeEventListener("keydown", seen);
    expect(helpOpen(container)).toBe(false);
    expect(seen).not.toHaveBeenCalled();
  });
  it("Échap avec le menu ☰ ouvert par-dessus l'Aide : le menu se ferme, l'Aide reste ; un second Échap ferme l'Aide (T41)", () => {
    const { container } = renderApp();
    document.dispatchEvent(new KeyboardEvent("keydown", { key: "?", bubbles: true }));
    expect(helpOpen(container)).toBe(true);
    const toggle = container.querySelector<HTMLElement>('[data-toolbar="menu"] [data-menu-toggle]')!;
    click(toggle);
    const list = container.querySelector<HTMLElement>("[data-menu-list]")!;
    expect(list.hidden).toBe(false);
    const row = list.querySelector<HTMLElement>("button")!;
    row.focus();
    row.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true }));
    expect(list.hidden).toBe(true);
    expect(helpOpen(container)).toBe(true);
    document.body.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true }));
    expect(helpOpen(container)).toBe(false);
  });
  it("Échap dans le panneau d'Aide le ferme (T41)", () => {
    const { container } = renderApp();
    document.dispatchEvent(new KeyboardEvent("keydown", { key: "?", bubbles: true }));
    const panel = container.querySelector<HTMLElement>('[data-panel="aide"]')!;
    panel.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true }));
    expect(helpOpen(container)).toBe(false);
  });
  it("Échap sans Aide ouverte : la page le reçoit (désélection)", () => {
    renderApp();
    const seen = vi.fn();
    window.addEventListener("keydown", seen);
    document.body.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
    window.removeEventListener("keydown", seen);
    expect(seen).toHaveBeenCalledTimes(1);
  });
});


describe("OG41 : barre d'objet montée", () => {
  const sel = { tool: "select", selection: ["a"], selectionUnits: 1, selectionBounds: { x0: 100, y0: 100, x1: 200, y1: 200 } };
  it("barre d'objet montée dans main.rb-stages, hors des barres ; Dupliquer relayé (D18, D22)", () => {
    const { stages, workspace } = renderApp({ tab: fakeTab("Sans titre.roomboard", sel) });
    const bar = stages.querySelector<HTMLElement>("[data-object-bar]");
    expect(bar).not.toBeNull();
    expect(bar!.hidden).toBe(false);
    expect(bar!.closest("[data-toolbar]")).toBeNull();
    bar!.querySelector<HTMLButtonElement>('[data-selection-action="duplicate"]')!.click();
    expect(workspace.selection).toHaveBeenCalledWith("duplicate");
  });
  it("barre d'objet cachée pendant « Modifier les points » (Suppr y retire des points, OG33), revenue après", () => {
    const tab = fakeTab("Sans titre.roomboard", sel);
    const { stages } = renderApp({ tab });
    const bar = stages.querySelector<HTMLElement>("[data-object-bar]")!;
    tab.emit({ lineEditing: "a" });
    expect(bar.hidden).toBe(true);
    tab.emit({ lineEditing: null });
    expect(bar.hidden).toBe(false);
  });
  it("barre d'objet cachée avec l'outil Gomme, sans sélection ou en annotation", () => {
    const tab = fakeTab("Sans titre.roomboard", sel);
    const { stages } = renderApp({ tab });
    const bar = stages.querySelector<HTMLElement>("[data-object-bar]")!;
    tab.emit({ tool: "eraser" });
    expect(bar.hidden).toBe(true);
    tab.emit({ tool: "select", selection: [], selectionBounds: null });
    expect(bar.hidden).toBe(true);
  });

  it("OH46 (H14) : la place de la calculatrice est oubliée à toute fermeture (N comme Échap)", () => {
    const { stages } = renderApp({ calculator: { evaluate: () => ({ ok: false, error: "incomplete" }), evaluateAt: () => ({ ok: false, error: "incomplete" }) } });
    stages.getBoundingClientRect = () => ({ left: 0, top: 0, width: 1000, height: 800, right: 1000, bottom: 800, x: 0, y: 0, toJSON: () => ({}) });
    const press = (init: KeyboardEventInit): void => void window.dispatchEvent(new KeyboardEvent("keydown", { bubbles: true, cancelable: true, ...init }));
    const left = (): string => stages.querySelector<HTMLElement>("[data-calculator]")!.style.left;
    press({ key: "n" });
    const first = left();
    stages.querySelector<HTMLElement>("[data-calc-grip]")!.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true, cancelable: true }));
    expect(left()).not.toBe(first);
    // OJ7 : « N » ouvre une calculatrice de plus (elle ne ferme plus la première) ; « Fermer » ne ferme que la sienne.
    stages.querySelector<HTMLElement>("[data-calc-close]")!.click();
    expect(stages.querySelector("[data-calculator]")).toBeNull();
    press({ key: "n" });
    expect(left()).toBe(first);
  });
  it("OJ7 : chaque appui sur « Calculatrice » en ouvre une neuve, décalée, avec son propre calcul ; fermer l'une ne ferme qu'elle", () => {
    const { stages } = renderApp({ calculator: { evaluate: () => ({ ok: false, error: "incomplete" }), evaluateAt: () => ({ ok: false, error: "incomplete" }) } });
    stages.getBoundingClientRect = () => ({ left: 0, top: 0, width: 1000, height: 800, right: 1000, bottom: 800, x: 0, y: 0, toJSON: () => ({}) });
    // OJ7-R2 : la case et chaque calculatrice (288 × 640) ont une taille ; happy-dom n'en mesure aucune.
    Object.defineProperty(stages, "clientWidth", { value: 1000 });
    Object.defineProperty(stages, "clientHeight", { value: 800 });
    Object.defineProperty(HTMLElement.prototype, "offsetWidth", { configurable: true, get: () => 288 });
    Object.defineProperty(HTMLElement.prototype, "offsetHeight", { configurable: true, get: () => 640 });
    const rectOf = vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(function (this: HTMLElement) {
      const [x, y] = [parseFloat(this.style.left) || 0, parseFloat(this.style.top) || 0];
      return this === stages ? { left: 0, top: 0, width: 1000, height: 800, right: 1000, bottom: 800, x: 0, y: 0, toJSON: () => ({}) } : { left: x, top: y, width: 288, height: 640, right: x + 288, bottom: y + 640, x, y, toJSON: () => ({}) };
    });
    const press = (init: KeyboardEventInit): void => void window.dispatchEvent(new KeyboardEvent("keydown", { bubbles: true, cancelable: true, ...init }));
    press({ key: "n" });
    press({ key: "n" });
    const all = (): HTMLElement[] => [...stages.querySelectorAll<HTMLElement>("[data-calculator]")];
    expect(all()).toHaveLength(2);
    const [a, b] = all() as [HTMLElement, HTMLElement];
    expect(`${a.style.left}/${a.style.top}`).not.toBe(`${b.style.left}/${b.style.top}`);
    // OJ7-R2 : côte à côte (aucun recouvrement), chacune titrée de son rang.
    expect(Math.abs(parseFloat(a.style.left) - parseFloat(b.style.left))).toBeGreaterThanOrEqual(288);
    expect([a, b].map((c) => c.getAttribute("aria-label"))).toEqual(["Calculatrice 1", "Calculatrice 2"]);
    rectOf.mockRestore();
    delete (HTMLElement.prototype as { offsetWidth?: number }).offsetWidth;
    delete (HTMLElement.prototype as { offsetHeight?: number }).offsetHeight;
    a.querySelector<HTMLElement>('[data-calc-key="7"]')!.click();
    expect(a.querySelector("[data-calc-expr]")!.textContent).toContain("7");
    expect(b.querySelector("[data-calc-expr]")!.textContent).not.toContain("7");
    a.querySelector<HTMLElement>("[data-calc-close]")!.click();
    expect(all()).toEqual([b]);
    // OJ7-R2 : fermer la première ne renumérote pas : la seconde reste « Calculatrice 2 ».
    expect(b.getAttribute("aria-label")).toBe("Calculatrice 2");
  });
});

describe("App — le temps (OH14)", () => {
  const presentOn: NonNullable<AppProps["present"]> = { fullscreen: { enter: async () => false, exit: async () => {}, onLeave: () => () => {} }, f5: false };
  const press = (init: KeyboardEventInit, target: EventTarget = window): KeyboardEvent => {
    const ev = new KeyboardEvent("keydown", { bubbles: true, cancelable: true, ...init });
    target.dispatchEvent(ev);
    return ev;
  };
  async function openTool(id: "timer" | "stopwatch" | "clock"): Promise<HTMLElement> {
    press({ key: "O", code: "KeyO", ctrlKey: true, shiftKey: true });
    click(document.querySelector(`[data-class-tool="${id}"]`));
    await Promise.resolve();
    return [...document.querySelectorAll<HTMLElement>("[data-time-window]")].at(-1)!;
  }
  afterEach(() => vi.useRealTimers());

  it("OH14 (#3, #5) : « Minuteur » de la boîte ouvre la fenêtre sur son onglet, avec le focus", async () => {
    renderApp();
    const win = await openTool("timer");
    expect(win).not.toBeNull();
    expect(win.querySelector('[data-time-tab="timer"]')!.getAttribute("aria-selected")).toBe("true");
    expect(document.activeElement).toBe(win);
  });
  it("OJ7 : chaque clic sur Minuteur, Chronomètre ou Horloge ouvre une fenêtre neuve, à sa place, avec son temps ; fermer l'une ne ferme qu'elle", async () => {
    renderApp();
    const a = await openTool("timer");
    click(a.querySelector('[data-time-preset="3"]'));
    const b = await openTool("timer");
    expect(b).not.toBe(a);
    expect(document.activeElement).toBe(b);
    const c = await openTool("clock");
    expect(document.querySelectorAll("[data-time-window]")).toHaveLength(3);
    expect(c.querySelector('[data-time-tab="clock"]')!.getAttribute("aria-selected")).toBe("true");
    expect(a.querySelector("[data-time-digits]")!.textContent).toBe("03:00");
    expect(b.querySelector("[data-time-digits]")!.textContent).toBe("05:00");
    const pos = (w: HTMLElement): string => `${w.style.left}/${w.style.top}`;
    expect(new Set([a, b, c].map(pos)).size).toBe(3);
    click(b.querySelector("[data-time-go]"));
    expect(b.querySelector("[data-time-go]")!.textContent).toContain("Pause");
    expect(a.querySelector("[data-time-go]")!.textContent).not.toContain("Pause");
    click(a.querySelector("[data-window-close]"));
    expect(document.querySelectorAll("[data-time-window]")).toHaveLength(2);
    expect(document.contains(a)).toBe(false);
    expect(document.contains(b)).toBe(true);
    expect(b.querySelector("[data-time-go]")!.textContent).toContain("Pause");
  });
  it("OJ7 : « Dés » s'ouvre autant de fois qu'on le demande (le tirage au sort suit la même liste) ; fermer l'un ne ferme que lui", async () => {
    renderApp();
    for (const id of ["dice", "dice"]) {
      press({ key: "O", code: "KeyO", ctrlKey: true, shiftKey: true });
      click(document.querySelector(`[data-class-tool="${id}"]`));
      await Promise.resolve();
    }
    const dice = (): HTMLElement[] => [...document.querySelectorAll<HTMLElement>('[data-class-window="dice"]')];
    expect(dice()).toHaveLength(2);
    const [a, b] = dice() as [HTMLElement, HTMLElement];
    a.querySelector<HTMLElement>("[data-class-window-close]")!.click();
    expect(dice()).toEqual([b]);
  });
  it("OH14 (#6) : la fenêtre n'est pas un panneau : la boîte ou l'Aide ouvertes ne la ferment pas", async () => {
    renderApp();
    await openTool("stopwatch");
    press({ key: "O", code: "KeyO", ctrlKey: true, shiftKey: true });
    expect(document.querySelector("[data-class-tools]")).not.toBeNull();
    expect(document.querySelector("[data-time-window]")).not.toBeNull();
    press({ key: "?", code: "Slash", shiftKey: true }, document.body);
    expect(document.querySelector(".rb-help-panel")).not.toBeNull();
    expect(document.querySelector("[data-time-window]")).not.toBeNull();
  });
  it("OH14 (#6, #10) : la présentation garde la fenêtre et ses onglets ; la fenêtre vient après la petite barre", async () => {
    const { container } = renderApp({ profile: "simple", present: presentOn });
    await openTool("timer");
    press({ key: "Enter", code: "Enter", ctrlKey: true, shiftKey: true });
    expect(container.querySelector(".rb-layout")?.getAttribute("data-mode")).toBe("present");
    const win = document.querySelector("[data-time-window]")!;
    expect(win.querySelector("[data-time-tabs]")).not.toBeNull();
    const bar = document.querySelector("[data-present-bar]")!;
    expect(bar.compareDocumentPosition(win) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });
  it("OH14 (#6, H1-10) : l'annotation du bureau cache la fenêtre, le temps continue ; elle revient à la sortie", async () => {
    const a = fakeAnnotationUi();
    renderApp({ caps: { ...CAPS, desktopAnnotation: true }, annotation: a.ui });
    const win = await openTool("timer");
    click(win.querySelector("[data-time-go]"));
    a.set({ active: true });
    expect(document.querySelector("[data-time-window]")).toBeNull();
    a.set({ active: false });
    expect(document.querySelector("[data-time-window] [data-time-go]")!.textContent).toContain("Pause");
  });
  it("OH14 (#12, #14) : fenêtre choisie, R et Espace ne remontent pas à la page ; Échap rend la main à la page", async () => {
    const { stages } = renderApp();
    const win = await openTool("timer");
    const seen: string[] = [];
    const spy = (e: KeyboardEvent): void => void seen.push(e.key);
    window.addEventListener("keydown", spy);
    try {
      press({ key: "r", code: "KeyR" }, win);
      press({ key: " ", code: "Space" }, win);
      expect(seen).toEqual([]);
      expect(win.querySelector("[data-time-go]")!.textContent).toContain("Pause");
      press({ key: "Escape", code: "Escape" }, win);
      expect(document.activeElement).toBe(stages);
      expect(document.querySelector("[data-time-window]")).not.toBeNull();
      press({ key: "r", code: "KeyR" }, stages);
      expect(seen).toEqual(["r"]);
      // La touche de la page ne vaut rien pour la fenêtre : le minuteur marche toujours (DA-4, jamais un écouteur global).
      expect(win.querySelector("[data-time-go]")!.textContent).toContain("Pause");
    } finally {
      window.removeEventListener("keydown", spy);
    }
  });
  it("OH14 (#26) : fin avec « Passer à la page suivante » : la page suivante, jamais une page ajoutée", async () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "setInterval", "clearInterval", "Date", "performance"] });
    const { tab } = renderApp();
    const win = await openTool("timer");
    win.querySelector<HTMLInputElement>('[data-time-end="nextPage"]')!.click();
    click(win.querySelector('[data-time-preset="1"]'));
    click(win.querySelector("[data-time-go]"));
    vi.advanceTimersByTime(60_000);
    expect(tab.engine.nextPage).toHaveBeenCalledTimes(1);
    expect(tab.engine.addPage).not.toHaveBeenCalled();
    expect(win.querySelector("[data-time-status]")!.textContent).toBe("Temps écoulé");
  });
  it("OH14 : la fin pendant l'annotation ne tourne pas la page", async () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "setInterval", "clearInterval", "Date", "performance"] });
    const a = fakeAnnotationUi();
    const { tab } = renderApp({ caps: { ...CAPS, desktopAnnotation: true }, annotation: a.ui });
    const win = await openTool("timer");
    win.querySelector<HTMLInputElement>('[data-time-end="nextPage"]')!.click();
    click(win.querySelector('[data-time-preset="1"]'));
    click(win.querySelector("[data-time-go]"));
    a.set({ active: true });
    vi.advanceTimersByTime(60_000);
    expect(tab.engine.nextPage).not.toHaveBeenCalled();
  });
  it("OH14 (T5) : une page suivante qui échoue ne casse pas la fenêtre : la fin reste montrée, sur l'onglet Minuteur", async () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "setInterval", "clearInterval", "Date", "performance"] });
    const { tab } = renderApp();
    tab.engine.nextPage!.mockImplementation(() => {
      throw new Error("page suivante impossible");
    });
    const win = await openTool("timer");
    win.querySelector<HTMLInputElement>('[data-time-end="nextPage"]')!.click();
    click(win.querySelector('[data-time-preset="1"]'));
    click(win.querySelector("[data-time-go]"));
    click(win.querySelector('[data-time-tab="clock"]'));
    expect(() => vi.advanceTimersByTime(60_000)).not.toThrow();
    expect(tab.engine.nextPage).toHaveBeenCalledTimes(1);
    expect(win.querySelector('[data-time-tab="timer"]')!.getAttribute("aria-selected")).toBe("true");
    expect(win.querySelector("[data-time-status]")!.textContent).toBe("Temps écoulé");
  });
});

describe("App — OI61 : barres flottantes (T3)", () => {
  const memoryKv = (): KeyValue & { keys(): string[] } => {
    const m = new Map<string, string>();
    return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => void m.set(k, v), removeItem: (k) => void m.delete(k), keys: () => [...m.keys()] };
  };
  it("profil Simple : barre d'outils en îlot, à gauche", () => {
    const { container } = renderApp({ profile: "simple" });
    expect(container.querySelectorAll(".rb-slot")).toHaveLength(0);
    const outils = container.querySelector('[data-island="outils"]')!;
    expect(outils.getAttribute("data-anchor")).toBe("side-start");
    expect(outils.getAttribute("data-orient")).toBe("v");
    expect(container.querySelector('[data-island="pages"]')).toBeNull(); // OT37 : neuf boutons, pas de barre des pages
    expect(container.querySelector(".rb-layout")?.getAttribute("style")).toContain('"stage"');
  });
  it("annotation reste en bande", async () => {
    const a = fakeAnnotationUi();
    const { container } = renderApp({ profile: "simple", caps: { ...CAPS, desktopAnnotation: true }, annotation: a.ui });
    await a.control.enter();
    expect(container.querySelector('.rb-slot [data-toolbar="annotation"]')).not.toBeNull();
    expect(container.querySelector('.rb-island[data-island="outils"]')).toBeNull();
  });
  it("resetBars efface le profil montré seulement", () => {
    const kv = memoryKv();
    const device = createDeviceSettings(kv);
    device.setIsland("defaut", "outils", { at: { x: 40, y: 50 }, collapsed: null });
    device.setIsland("defaut", "options", { at: { x: 60, y: 70 }, collapsed: null });
    device.setIsland("simple", "outils", { at: { x: 10, y: 20 }, collapsed: null });
    const { container } = renderApp({ device });
    const before = container.querySelector<HTMLElement>('[data-island="outils"]')!;
    expect(before.getAttribute("data-moved")).not.toBeNull();
    click(container.querySelector('button[data-item="bars-reset"]'));
    expect(kv.keys().filter((k) => k.startsWith("roomboard.ilot.defaut."))).toEqual([]);
    expect(kv.keys()).toContain("roomboard.ilot.simple.outils");
    expect(device.island("defaut", "options")).toEqual({ at: null, collapsed: null });
    expect(container.querySelector('[data-island="outils"]')?.getAttribute("data-moved")).toBeNull();
  });
  it("profil changé puis revenu : positions revenues", () => {
    const device = createDeviceSettings(memoryKv());
    device.setIsland("defaut", "outils", { at: { x: 40, y: 50 }, collapsed: null });
    const { container, active } = renderApp({ device });
    active.choose("simple");
    expect(container.querySelector('[data-island="outils"]')?.getAttribute("data-moved")).toBeNull();
    active.choose("defaut");
    expect(container.querySelector('[data-island="outils"]')?.getAttribute("data-moved")).not.toBeNull();
    expect(device.island("defaut", "outils").at).toEqual({ x: 40, y: 50 });
  });
  it("Réglages : la section Barres remet les barres à leur place", () => {
    const kv = memoryKv();
    const device = createDeviceSettings(kv);
    device.setIsland("defaut", "outils", { at: { x: 40, y: 50 }, collapsed: null });
    const { container } = renderApp({ device });
    click(container.querySelector('button[data-item="settings"]'));
    click(container.querySelector('button[data-reglage="barres-reset"]'));
    expect(kv.keys()).toEqual([]);
  });
});

describe("OH49 M14 App : la cible du dépliage suit le solide et l'onglet", () => {
  const label = (c: HTMLElement): string | undefined => c.querySelector('[data-solid="unfold"]')?.textContent?.trim();
  const press = (c: HTMLElement, key: string): void => { c.querySelector<HTMLElement>('[data-solid="unfold"]')!.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true })); };
  it("cube A replié, D ; puis cube B, D : B part de son propre état (cible 1), pas de celle de A ; le libellé suit", async () => {
    const { container, tab } = renderApp();
    tab.showSolid("a");
    await vi.waitFor(() => expect(label(container)).toBe("Déplier"));
    press(container, "d");
    expect(tab.solid.animate.mock.calls).toEqual([[1]]);
    await vi.waitFor(() => expect(label(container)).toBe("Replier")); // le libellé suit la demande en cours (signal)
    tab.showSolid("b");
    await vi.waitFor(() => expect(label(container)).toBe("Déplier")); // la cible de A n'est pas celle de B
    press(container, "d");
    expect(tab.solid.animate.mock.calls).toEqual([[1], [1]]);
  });
  it("→ → → → rapides pendant des écritures lentes qui changent l'id : la cible suit la lignée, quatre pas", async () => {
    const { container, tab } = renderApp();
    tab.showSolid("a");
    await vi.waitFor(() => expect(label(container)).toBe("Déplier"));
    press(container, "ArrowRight");
    tab.showSolid("a2", 0, "a"); // la première écriture aboutit : nouvel id, même lignée (écriture lente : réglage écrit encore 0)
    await vi.waitFor(() => expect(container.querySelector('[data-solid="unfold"]')).not.toBeNull());
    press(container, "ArrowRight");
    tab.showSolid("a3", 0, "a");
    await vi.waitFor(() => expect(container.querySelector('[data-solid="unfold"]')).not.toBeNull());
    press(container, "ArrowRight");
    press(container, "ArrowRight");
    expect(tab.solid.setUnfold.mock.calls).toEqual([[0.25], [0.5], [0.75], [1]]);
  });
  it("→ sur B ne part pas de la cible de A", async () => {
    const { container, tab } = renderApp();
    tab.showSolid("a");
    await vi.waitFor(() => expect(label(container)).toBe("Déplier"));
    press(container, "d");
    tab.showSolid("b");
    await vi.waitFor(() => expect(label(container)).toBe("Déplier"));
    press(container, "ArrowRight");
    expect(tab.solid.setUnfold.mock.calls).toEqual([[0.25]]);
  });
  it("le libellé revient à l'état écrit quand la demande se termine", async () => {
    const { container, tab } = renderApp();
    let done!: () => void;
    tab.solid.animate.mockImplementationOnce(() => new Promise<void>((r) => { done = r; }));
    tab.showSolid("a");
    await vi.waitFor(() => expect(label(container)).toBe("Déplier"));
    press(container, "d");
    await vi.waitFor(() => expect(label(container)).toBe("Replier"));
    done();
    await vi.waitFor(() => expect(label(container)).toBe("Déplier"));
  });
  it("même id de solide dans un autre onglet : la cible du premier onglet ne compte pas", async () => {
    const { container, tab, workspace } = renderApp();
    tab.showSolid("a");
    await vi.waitFor(() => expect(label(container)).toBe("Déplier"));
    press(container, "d");
    await vi.waitFor(() => expect(label(container)).toBe("Replier"));
    const other = fakeTab("Autre.roomboard");
    other.showSolid("a");
    workspace.tabs.add("board", other.session, true);
    await vi.waitFor(() => expect(label(container)).toBe("Déplier"));
    press(container, "d");
    expect(other.solid.animate.mock.calls).toEqual([[1]]);
  });
});

describe("OS13 (U1-5) : vignettes des pages écrites", () => {
  it("les pages d'une écriture sont invalidées, montrées ou non ; annuler refait les pages déjà écrites", async () => {
    thumbsMade.length = 0;
    const tab = fakeTab("a.roomboard");
    let told: ((c: { pages: string[]; full: boolean }) => void) | null = null;
    (tab.engine as unknown as { onWrite: unknown }).onWrite = (cb: typeof told) => {
      told = cb;
      return () => undefined;
    };
    const { container } = renderApp({ tab });
    click(container.querySelector('button[data-item="page-number"]'));
    await vi.waitFor(() => expect(thumbsMade).toHaveLength(1));
    told!({ pages: ["p2", "p3"], full: false });
    told!({ pages: [], full: true });
    expect(thumbsMade[0]!.invalidate.mock.calls).toEqual([[["p2", "p3"]], [["p2", "p3"]]]);
  });
});

describe("OS13 (U1-10) : raccourcis globaux sous une boîte modale", () => {
  it("« ? » depuis une boîte modale n'ouvre pas l'Aide", () => {
    const { container, tab } = renderApp();
    const box = document.createElement("div");
    box.setAttribute("aria-modal", "true");
    const card = document.createElement("button");
    box.append(card);
    document.body.append(box);
    card.dispatchEvent(new KeyboardEvent("keydown", { key: "?", bubbles: true, cancelable: true }));
    expect(container.querySelector(".rb-help-panel")).toBeNull();
  });
});

describe("OS13 (U2-1, U2-3) : éditeur de bloc", () => {
  const bloc = (html: string) => ({ v: 1, type: "code", html, css: "", js: "", settings: [] });
  const submit = (): void => click(document.querySelector("[data-code-submit]"));
  const html = (): string => document.querySelector<HTMLTextAreaElement>("#rb-code-html")!.value;

  it("écriture refusée : la feuille reste ; réussie : elle se ferme ; une seconde demande montre le second bloc", async () => {
    blockEdit.ask = null;
    const { workspace } = renderApp();
    const ws = workspace as unknown as Record<string, unknown>;
    const save = vi.fn(async () => false);
    ws["saveCodeBlock"] = save;
    ws["codeBlockOf"] = (id: string) => ({ block: bloc(`<p>${id}</p>`), trusted: true });
    blockEdit.ask!("A");
    blockEdit.ask!("B");
    expect(html()).toBe("<p>B</p>");
    submit();
    await vi.waitFor(() => expect(document.querySelector("[data-code-sheet] [role=alert]")).not.toBeNull());
    save.mockResolvedValue(true);
    submit();
    await vi.waitFor(() => expect(document.querySelector("[data-code-sheet]")).toBeNull());
    expect((save.mock.calls[0] as unknown as [string])[0]).toBe("B");
  });
});

describe("OS13 (U2-9) : panneaux au clavier", () => {
  it("Réglages : focus dans le panneau à l'ouverture ; Échap le ferme et rend le focus au bouton", async () => {
    const { container } = renderApp();
    const button = container.querySelector<HTMLButtonElement>('button[data-item="settings"]')!;
    button.focus();
    click(button);
    const box = container.querySelector("#reglages")!.closest<HTMLElement>(".rb-popover")!;
    await vi.waitFor(() => expect(box.contains(document.activeElement)).toBe(true));
    document.activeElement!.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true }));
    expect(container.querySelector("#reglages")).toBeNull();
    expect(document.activeElement).not.toBe(document.body); // le bouton ouvreur (ou ☰ pour une ligne du menu, T39)
    expect(document.activeElement?.tagName).toBe("BUTTON");
  });
});

describe("OS13 : relecture", () => {
  const spyWrites = (tab: ReturnType<typeof fakeTab>) => {
    const heard: ((c: { pages: string[]; full: boolean }) => void)[] = [];
    (tab.engine as unknown as { onWrite: unknown }).onWrite = (cb: (typeof heard)[number]) => {
      heard.push(cb);
      return () => undefined;
    };
    return (c: { pages: string[]; full: boolean }) => heard.forEach((cb) => cb(c));
  };
  it("M1 : écriture avant l'ouverture de la barre : « Annuler » refait quand même sa vignette", async () => {
    thumbsMade.length = 0;
    const tab = fakeTab("a.roomboard");
    const write = spyWrites(tab);
    const { container } = renderApp({ tab });
    write({ pages: ["p2"], full: false });
    click(container.querySelector('button[data-item="page-number"]'));
    await vi.waitFor(() => expect(thumbsMade).toHaveLength(1));
    write({ pages: [], full: true });
    expect(thumbsMade[0]!.invalidate.mock.calls.at(-1)).toEqual([["p2"]]);
  });
  it("M4 : flèches et Entrée sur un panneau ouvert ne vont pas au tableau", async () => {
    const { container } = renderApp();
    click(container.querySelector('button[data-item="settings"]'));
    const box = container.querySelector("#reglages")!.closest<HTMLElement>(".rb-popover")!;
    const seen = vi.fn();
    window.addEventListener("keydown", seen);
    for (const key of ["ArrowDown", "PageDown", "Home", "Enter", "Delete"]) box.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true }));
    window.removeEventListener("keydown", seen);
    expect(seen).not.toHaveBeenCalled();
  });
  it("M4 : les touches de page d'un panneau n'ajoutent pas de page au tableau, depuis l'aide ou un de ses boutons", () => {
    const { container } = renderApp();
    const seen = vi.fn();
    const press = (el: Element): void => {
      window.addEventListener("keydown", seen);
      for (const key of ["PageUp", "PageDown", "Home", "End"]) el.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true }));
      window.removeEventListener("keydown", seen);
    };
    const keyDown = (el: Element, key: string): void => void el.dispatchEvent(new KeyboardEvent("keydown", { key, code: key, bubbles: true, cancelable: true }));
    click(container.querySelector('button[data-item="settings"]'));
    press(container.querySelector("#reglages")!.closest(".rb-popover")!.querySelector("button")!);
    container.querySelector("#reglages")!.closest(".rb-popover")!.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", code: "Escape", bubbles: true, cancelable: true }));
    document.body.dispatchEvent(new KeyboardEvent("keydown", { key: "?", code: "Slash", shiftKey: true, bubbles: true, cancelable: true }));
    press(container.querySelector(".rb-help-panel")!);
    keyDown(container.querySelector(".rb-help-panel")!, "Escape");
    click(container.querySelector('button[data-item="grid"]'));
    press(container.querySelector("#grille input, #grille button")!);
    expect(seen).not.toHaveBeenCalled();
  });
});
