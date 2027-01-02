/**
 * Amorce de l'application (lot 5b, T95) : cœur Wasm, réglages lus dans l'adresse (`?echelons=`, `?paume=`, `?doigt=`,
 * engine/settings.ts), hôte de fichiers, premier document, profils de barre, capacités du poste, espace de travail
 * (un onglet = une `BoardSession`, T93/T98), puis l'interface SolidJS (`ui/App.tsx`). Les touches sont écoutées une
 * fois ici et vont à l'onglet actif. `?banc` ajoute le banc du lot 1 rejoué sur l'onglet actif.
 */
import { createBoardPorts } from "./app/board-convert";
import { annotationFailedMessage, createAnnotationController, createRemoteToolbarHost, offerCompatRelaunch } from "./app/annotation";
import { ANNOTATION_ERROR_EVENT, startAnnotateWindow } from "./annotate-start";
import { createFakeAnnotationWindows, type FakeAnnotationOptions } from "./platform/annotation-fake";
import type { AnnotationControl, AnnotationSupport, AnnotationWindows, CapturedImage, CaptureOutcome } from "./platform/annotation-port";
import { createTauriAnnotationWindows } from "./platform/annotation-tauri";
import { ANNOTATION_REMOTE_ACTIONS, annotationBarOf, TOOL_TABLE, resolveStartMode, type Dock } from "./toolbar";
import { createContainerIO } from "./app/container-io";
import { createAssetStore } from "./core/asset-store";
import { createMyBackgrounds, probeImage } from "./app/my-backgrounds";
import { createMyDice } from "./app/my-dice";
import { createEnvironment } from "./app/environment";
import { recoverRestore, RESTORE_KEY, RESTORE_LATER, type RestoreDeps } from "./environment/restore";
import { createTauriBackupFiles, createWebBackupFiles } from "./platform/backup-files";
import { shrinkImage } from "./app/face-image";
import { fetchPackFiles, sourceThumbnail } from "./app/backgrounds-apply";
import type { ThumbDeps } from "./app/thumbnail";
import { createTouchLog } from "./engine/input/contact-log";
import { createBoardSession, createSharedItemStyle, type SessionShared } from "./app/board-session";
import { pageShortcut, scrollShortcut } from "./engine/engine";
import { inModal } from "./engine/input/keys";
import { browserExportCanvas, createPngOverlay, overlayScale, type BakeImage } from "./app/pdf-overlay";
import { createPixelRunner } from "./platform/pixel-runner";
import type { RasterPage } from "./app/pdf-export";
import { createVectorOverlay, fallbackOverlay, PDF_FONT_FILES, vectorPainter, workerPdfWriter } from "./app/pdf-overlay-vector";
import { createResourceLibrary, createSharedFolder, importedMessage, mineOrMemory, resourceKindReader } from "./app/library";
import { createWorkspace, type TabSession } from "./app/workspace";
import { APP_VERSION, messageOf } from "./platform/controller";
import { createReadyLibraryFiles } from "./activities/ready-files";
import { createIdbLibraryFiles, createMemoryLibraryFiles, createTauriLibraryFiles } from "./platform/library-files";
import type { CoreDocument, CoreFactory } from "./core/api";
import { frameTemplateFor } from "./engine/frame-template";
import { Canvas2DRenderer, exportPainterOptions } from "./engine/render/canvas2d";
import { decodeImage, kindOfMime } from "./platform/image-import";
import { loadPdfjs, loadPdfLib, PDFJS_BASE } from "./platform/pdf-load";
import { browserPdfDom, createPdfEngine } from "./platform/pdf-render";
import { createModelViewLoader } from "./platform/model-view";
import { createZipReader, createZipWriter } from "./platform/zip-read";
import { createWasmCore } from "./core/wasm-core";
import { createWasmCalculator } from "./core/calculator";
import { keyOf } from "./key-of";
import { createSpacePress } from "./engine/input/space-press";
import { detectSupport } from "./engine/input/support";
import { createSettingsStore, parseSettings } from "./engine/settings";
import { bindFullscreenTrial } from "./app/render-trials";
import { measureOrFallback } from "./engine/text-layout";
import { browserFallbackDeps } from "./platform/host-repli";
import { createPageCodec } from "./platform/container";
import { loadFormatsModule } from "./platform/container-load";
import { convertOffice, launchFiles, linkMedia, loadTauriPorts, officeConverter, onOriginalChanged, onQuitRequested, openOriginal, quitApp, reimportOriginal, relinkMedia, sameFile, type TauriIpc } from "./platform/host-tauri";
import { prepareHost } from "./platform/mount";
import { browserSystemClipboard, createClipboard, handleCopy } from "./platform/clipboard";
import { handlePaste } from "./platform/paste";
import { createPdfChoice } from "./app/pdf-choice";
import { pdfZoneRenderer } from "./app/pdf-zone-render";
import { createFontProbe } from "./platform/font-probe";
import { createPdfObjectsReader, type PdfObjectsUrls } from "./platform/pdf-objects-reader";
import { createSheetReader, type WorkerLike } from "./platform/sheet-reader";
import { createTauriProfileFiles, createWebProfileFiles } from "./platform/profile-files";
import { memoryStore, shellStore } from "./trace/video-store";
import { createTauriTypedFiles, createWebTypedFiles, IWB_TYPE, PDF_TYPE, REPORT_TYPE, RBITEM_TYPE, RBPACK_TYPE, UBZ_TYPE, VIDEO_TYPE } from "./platform/typed-files";
import { browserRecordEnv, probeRecording } from "./trace/recording";
import { createBoardCodec } from "./platform/board-reader";
import { createFontLoader } from "./platform/font-loader";
import { browserKeyValue, createProfileStore } from "./profile-store";
import { detectPlatform, runtimeCapabilities } from "./runtime-capabilities";
import { BUILTIN_PROFILES } from "./toolbar-profiles";
import { createActiveProfile } from "./ui/active-profile";
import { mountApp, showStartError } from "./ui/App";
import { tauriFullscreen, webFullscreen } from "./platform/fullscreen";
import { createDeviceSettings } from "./device-settings";
import { createQuestionQueue } from "./app/question-queue";
import type { UnsavedAnswer } from "./app/workspace";
import { createIdbRecoveryStore } from "./platform/recovery-idb";
import { createTauriRecoveryStore } from "./platform/recovery-tauri";
import { createRecentFiles } from "./platform/recent-files";
import { SAVED_TOAST } from "./platform/messages";
import { installCrashNotice } from "./ui/crash-notice";
import { showNotice, showToast } from "./ui/toast";
import { buildReport, countBoard, createErrorLog, reportName, type ErrorEntry } from "./report/crash-report";
import { openReportDialog, REPORT_ACTION, REPORT_OFFER } from "./report/report-dialog";
import { findUpdate, localDay, skipVersion } from "./version/update-check";
import { announceUpdate } from "./version/update-notice";
import { sentToBoardToast } from "./platform/annotation-port";
import init, * as wasm from "./wasm/roomboard_wasm";
import { withConversionMark, type OriginalChange } from "./platform/office-import";

/** C11b (P30) : capture du faux hôte (`?annotation=faux`) : PNG 320 × 180 uni `#3366cc`, peint par un canvas. */
async function fakeDesktopCapture(): Promise<CaptureOutcome> {
  const c = document.createElement("canvas");
  c.width = 320;
  c.height = 180;
  const ctx = c.getContext("2d");
  if (ctx === null) return { ok: false, reason: "failed" };
  ctx.fillStyle = "#3366cc";
  ctx.fillRect(0, 0, 320, 180);
  const blob = await new Promise<Blob | null>((resolve) => c.toBlob(resolve, "image/png"));
  if (blob === null) return { ok: false, reason: "failed" };
  const image: CapturedImage = { blob, width: 320, height: 180 };
  return { ok: true, image };
}

/** C11b (P30) : options du faux hôte lues de l'adresse : `&capture=refus|wayland`, `&transparence=non`, `&encre=1`
 *  (le `draw` du faux trace un trait connu, de (200, 200) à (600, 200), épaisseur 8, sur la première page, à chaque
 *  collecte ; le document passe par le conteneur, assets compris). */
function fakeAnnotationOptions(params: URLSearchParams, core: CoreFactory): FakeAnnotationOptions {
  const shot = params.get("capture");
  const capture: CaptureOutcome | (() => Promise<CaptureOutcome>) =
    shot === "refus" ? { ok: false, reason: "denied" } : shot === "wayland" ? { ok: false, reason: "wayland" } : fakeDesktopCapture;
  const io = createContainerIO({
    core,
    codec: createPageCodec(loadFormatsModule),
    say: async (m) => console.warn(`RoomBoard (faux hôte) : ${m}`),
    makeAssets: () => createAssetStore(),
  });
  const draw = async (bytes: Uint8Array): Promise<Uint8Array> => {
    const read = await io.read("annotation.roomboard", bytes, "document");
    if (read === null) return bytes;
    try {
      const page = read.doc.pageIds()[0];
      if (page !== undefined) {
        const points = new Float32Array([200, 200, 0.5, 400, 200, 0.5, 600, 200, 0.5]);
        read.doc.apply({ type: "CommitStroke", page, points, style: { color: "#000000", width: 8 } });
      }
      return await io.encode(read.doc, read.assets, new Date().toISOString(), APP_VERSION, { kind: "document" });
    } finally {
      read.doc.free();
    }
  };
  return {
    dataset: document.body.dataset as Record<string, string | undefined>,
    transparent: params.get("transparence") !== "non",
    capture,
    ...(params.get("encre") === "1" ? { draw } : {}),
  };
}

async function start(): Promise<void> {
  await init();
  const core = createWasmCore(wasm);
  // C11a (P13) : la fenêtre `annotate` n'a ni fichiers, ni profils, ni espace de travail.
  const params = new URLSearchParams(window.location.search);
  if (params.get("fenetre") === "annotation") {
    const p = await loadTauriPorts();
    await startAnnotateWindow(core, p.ipc, keyOf);
    return;
  }
  const parsed = parseSettings(window.location.search);
  const settings = createSettingsStore(parsed.settings);
  // Fichiers (D26) : le premier onglet est une page vide.
  const first = core.blank();
  const prepared = await prepareHost(window);
  const tauri = prepared.kind === "tauri";
  // `PreparedHost` n'expose ni l'ipc ni les boîtes : enrobages sans état de la coque, repris ici pour le lancement, Cmd+Q
  // et les fichiers de profil.
  const ports = tauri ? await loadTauriPorts() : null;
  const ipc: TauriIpc | null = ports === null ? null : ports.ipc;
  // OS17 (B6) : plein écran à la demande ; son port est à part de celui de Présenter, qui ne quitte que le sien.
  bindFullscreenTrial(settings, ports === null ? webFullscreen(document) : tauriFullscreen(ports.win));
  // Fichiers de profil (C1, P25) : boîtes natives dans la coque ; ailleurs <input type=file> et téléchargement.
  const profileFiles =
    ports === null ? createWebProfileFiles(browserFallbackDeps(document, URL)) : createTauriProfileFiles(ports.dialog, ports.fs);

  // Objets exportés (C3, Z11) : boîte native filtrée dans la coque ; ailleurs téléchargement.
  const itemFiles =
    ports === null ? createWebTypedFiles(browserFallbackDeps(document, URL), RBITEM_TYPE) : createTauriTypedFiles(ports.dialog, ports.fs, RBITEM_TYPE);

  // PDF (C12) : pdf.js et pdf-lib chargés au premier PDF (import dynamique) ; écriture native dans la coque.
  const pdf = createPdfEngine(loadPdfjs);
  const pdfFiles =
    ports === null ? createWebTypedFiles(browserFallbackDeps(document, URL), PDF_TYPE) : createTauriTypedFiles(ports.dialog, ports.fs, PDF_TYPE);
  // Tableaux (C13, D17) : copies « Enregistrer une copie au format .iwb / .ubz » ; web : téléchargement, coque : boîte native.
  const iwbFiles =
    ports === null ? createWebTypedFiles(browserFallbackDeps(document, URL), IWB_TYPE) : createTauriTypedFiles(ports.dialog, ports.fs, IWB_TYPE);
  const ubzFiles =
    ports === null ? createWebTypedFiles(browserFallbackDeps(document, URL), UBZ_TYPE) : createTauriTypedFiles(ports.dialog, ports.fs, UBZ_TYPE);
  // OJ61 (O19) : vidéo du tableau ; web : téléchargement, coque : boîte native. Aucun envoi hors de la machine.
  const recordEnv = browserRecordEnv(window);
  const record =
    recordEnv === null
      ? undefined
      : {
          env: recordEnv,
          store: async () => (ports === null ? memoryStore(createWebTypedFiles(browserFallbackDeps(document, URL), VIDEO_TYPE)) : shellStore(ports.ipc.invoke, ports.dialog)),
          probe: () => probeRecording(recordEnv),
        };
  const decodeBitmap = async (blob: Blob) => (await decodeImage(blob, kindOfMime(blob.type) ?? "png")).bitmap;
  // Superposition PNG (lot b) ; T13 la garde en repli du producteur vectoriel. `doc` est la copie de l'export.
  const pngOverlay = (tab: TabSession, doc: CoreDocument) =>
    createPngOverlay({
      doc,
      assets: tab.assets,
      bake: bakeImage,
      decode: decodeBitmap,
      alive: () => true,
      canvas: browserExportCanvas,
      painter: (ctx, images) => new Canvas2DRenderer(ctx, null, doc, exportPainterOptions(images)),
    });
  // Bitmap → PNG par une toile d'export, libérée aussitôt (mémoire de l'iPad).
  const bitmapToPng = async (bitmap: CanvasImageSource, w: number, h: number): Promise<Uint8Array> => {
    const c = browserExportCanvas(Math.max(1, w), Math.max(1, h));
    try {
      c.ctx.drawImage(bitmap, 0, 0);
      return await c.png();
    } finally {
      c.release();
    }
  };
  // Repli en image (PF20) : page `index` du PDF rendue en PNG par pdf.js, quand pdf-lib refuse le fichier. Un document
  // pdf.js par blob pour tout l'export (`rasterClose`, appelé à la fin de l'export, même en erreur).
  const rasterFiles = new Map<Blob, ReturnType<typeof pdf.open>>();
  const rasterPage = async (blob: Blob, index: number): Promise<RasterPage | null> => {
    let opening = rasterFiles.get(blob);
    if (opening === undefined) {
      opening = pdf.open(blob);
      rasterFiles.set(blob, opening);
    }
    const file = await opening;
    if (index >= file.pageCount) return null;
    const { w, h } = await file.pageSize(index);
    const scale = overlayScale({ x0: 0, y0: 0, x1: w, y1: h });
    const pw = Math.max(1, Math.round(w * scale));
    const ph = Math.max(1, Math.round(h * scale));
    const bitmap = await file.renderTile(index, scale, { x: 0, y: 0, w: pw, h: ph }, new AbortController().signal);
    try {
      return { png: await bitmapToPng(bitmap, pw, ph), w, h };
    } finally {
      bitmap.close?.();
    }
  };
  const rasterClose = (): void => {
    for (const opening of rasterFiles.values()) void opening.then((f) => f.destroy(), () => undefined);
    rasterFiles.clear();
  };

  // Conteneur des scènes, posé dans #app avant le premier onglet ; l'application le place dans la case `stage`.
  const root = document.getElementById("app");
  if (root === null) throw new Error("élément absent : #app");
  const stages = document.createElement("main");
  stages.className = "rb-stages";
  root.append(stages);
  // Mesure du texte (CL4-4) : la même police que le rendu, par un Canvas 2D hors page.
  const measureCtx = document.createElement("canvas").getContext("2d");
  const measure = measureOrFallback(measureCtx);
  // OH1 (D11, D12, DA2) : polices livrées chargées à la demande ; disponible = installée (sonde d'OG99) ou livrée.
  const fontProbe = measureCtx === null ? (): boolean => false : createFontProbe(measureCtx);
  const fontLoader = createFontLoader({
    set: document.fonts,
    face: (family, url, d) => new FontFace(family, `url("${url}")`, d),
    // vocabulaire : dossier des fichiers de l'application, jamais montré
    base: new URL("fonts/", document.baseURI).href,
    installed: fontProbe,
  });
  // Pixels des images (C5, I18, DAI3) : un Worker par onglet, avec sa propre instance du module `formats`.
  // vocabulaire : chemin d'un fichier du code, jamais montré
  const spawnPixelWorker = (): WorkerLike => asWorkerLike(new Worker(new URL("./platform/pixel-worker.ts", import.meta.url), { type: "module" }));
  // OJ83 (D3) : Worker du détourage, créé au premier « Retirer le fond » (moteur et modèle chargés par lui, à la demande).
  const spawnDetourageWorker = (): WorkerLike => asWorkerLike(new Worker(new URL("./detourage/detourage-worker.ts", import.meta.url), { type: "module" }));
  // OJ9 : cuisson des réglages de pixels pour l'export (PNG et PDF), par un lanceur à part (Worker créé au premier travail,
  // arrêté après `PIXEL_IDLE_MS` d'inactivité) ; SVG : bitmap décodé par la page et transféré (le Worker n'a pas de DOM).
  const exportPixels = createPixelRunner(spawnPixelWorker);
  let bakeSeq = 0;
  const bakeImage: BakeImage = (_asset, mime, blob, params) => {
    const kind = kindOfMime(mime);
    if (kind === null) return Promise.resolve(null);
    return exportPixels.bake(String(++bakeSeq), { ...params, source: async () => (kind === "svg" ? { bitmap: await decodeBitmap(blob) } : { blob, kind }) });
  };
  // Objets 3D (C15, X20, DAX3) : three chargé au premier dépôt 3D ou au premier « Tourner », jamais au démarrage.
  const modelView = createModelViewLoader(async () => (await import("./platform/model-view-three")).createThreeModelView());
  // OT76 : les dés, avec le même rendu ; chargés à l'ouverture de leur fenêtre.
  const dice3d = async () => {
    const [view, dice] = await Promise.all([modelView.load(), import("./platform/dice-three")]);
    return dice.createDice3d(view);
  };
  // OT88 : la roue du tirage, avec le même rendu ; chargée à la première vue Roue.
  const wheel3d = async () => {
    const [view, wheel] = await Promise.all([modelView.load(), import("./platform/wheel-three")]);
    return wheel.createWheel3d(view);
  };
  const spawnZipWorker = (): WorkerLike => asWorkerLike(new Worker(new URL("./platform/zip-worker.ts", import.meta.url), { type: "module" }));
  // OI69 (T8) : « Modifier » d'un bloc (double toucher du titre) ; le workspace n'existe qu'après les sessions.
  let editBlock: (id: string) => void = () => undefined;
  // OJ85 (déc. 3) : un relevé des touchers pour la fenêtre, écrit par chaque session, lu par le panneau Réglages.
  const touchLog = createTouchLog();
  // OH46, OK16 : un seul lecteur d'expressions pour la calculatrice et les courbes.
  const calculator = createWasmCalculator(wasm);
  /** OT35 (C5) : avis posé par l'application. */
  let fingerPanned: (() => void) | undefined;
  const shared: SessionShared = {
    touchLog,
    onWebEdit: (id) => editBlock(id),
    container: stages, settings, parsed, support: detectSupport(), measure, fonts: fontLoader, coreVersion: core.version(), pdf, pixels: spawnPixelWorker, detourage: spawnDetourageWorker, modelView,
    // OI68 (D29) : gabarit des cadres du cœur de l'onglet.
    frameTemplate: () => frameTemplateFor(core),
    // OK16 (M15) : lecteur à variable, pour refaire les courbes quand le repère change.
    calculator,
    ...(ports === null ? {} : { mediaUrl: ports.assetUrl }),
    pageMode: () => active.profile().behavior.pageMode,
    // T18 (déc. 38) : lien d'un élément, ouvert par la coque (onglet `noopener` en web, commande `open_link` de roomboard-shell dans la coque).
    openLink: (url) => prepared.shell.openLink?.(url),
    // OG11 (déc. 23) : style courant gardé sur l'appareil ; `device` (plus bas) n'est lu qu'à la création d'une session.
    ...createSharedItemStyle(() => device.itemStyle(), (s) => void device.setItemStyle(s)),
    currency: () => device.currency(),
    // OG25 (déc. 25) : gomme automatique à la paume, réglage de l'appareil lu à chaque pose (`device`, plus bas).
    palmEraser: () => device.palmEraser(),
    fingerPanned: () => fingerPanned?.(),
    // OJ41 (T14 d'OI69) : sites autorisés des pages web, lus à chaque rendu du calque.
    webSites: () => device.webSites(),
    subscribeDevice: (cb) => device.onChange(cb),
  };

  // C16 (O24) : capacité `officeConverter` lue de la coque avant le profil (convertisseur cherché une fois au lancement).
  // C11a (P16, P22, P29) : hôte des fenêtres d'annotation (coque, ou faux hôte `?annotation=faux` hors coque seulement),
  // et support lu avant les capacités.
  const fakeAnnotation = !tauri && params.get("annotation") === "faux";
  const emitTo = ipc?.emitTo;
  const windows: AnnotationWindows | null =
    ipc !== null && emitTo !== undefined
      ? createTauriAnnotationWindows({
          invoke: <T>(c: string, a?: Record<string, unknown>) => ipc.invoke<T>(c, a),
          listen: <T>(e: string, cb: (x: { readonly payload: T }) => void) => ipc.listen<T>(e, cb),
          emitTo,
        })
      : fakeAnnotation
        ? createFakeAnnotationWindows(fakeAnnotationOptions(params, core))
        : null;
  const support: AnnotationSupport | null =
    windows === null ? null : await windows.support().catch((): AnnotationSupport => ({ supported: false, reason: null, screens: 1, transparent: true }));
  const env = {
    tauri,
    userAgent: navigator.userAgent,
    touchPoints: navigator.maxTouchPoints,
    officeConverter: ipc === null ? false : await officeConverter(ipc),
    ...(tauri && support !== null ? { annotationSupported: support.supported } : {}),
    ...(fakeAnnotation ? { forceAnnotation: true } : {}),
  };
  const settingsKv = browserKeyValue(window);
  // design-l4 (L4-14) : réglages de l'appareil, sur le même stockage que les profils (`roomboard.<zone>.<réglage>`).
  const device = createDeviceSettings(settingsKv);
  const store = createProfileStore(settingsKv, BUILTIN_PROFILES);
  // Avertissements de l'amorce (profil stocké écarté, stockage illisible), pour le détail.
  for (const w of store.warnings()) console.warn(w);
  const active = createActiveProfile(store, runtimeCapabilities(wasm.capabilities(detectPlatform(env)), env));
  let tabCount = 0;
  // Worker jetable (C10b DAB4, C12, `runOnce`) : un `Worker` du navigateur vu comme `WorkerLike`.
  const asWorkerLike = (w: Worker): WorkerLike => {
    const like: WorkerLike = {
      onmessage: null,
      onerror: null,
      postMessage: (m, transfer) => w.postMessage(m, transfer),
      terminate: () => w.terminate(),
    };
    w.onmessage = (e) => like.onmessage?.(e);
    w.onerror = (e) => like.onerror?.(e);
    return like;
  };
  // Classeurs (C10b, F28, DAB4) : un Worker jetable par lecture, avec sa propre instance du module `formats`.
  const spawnSheetWorker = (): WorkerLike => asWorkerLike(new Worker(new URL("./platform/sheet-worker.ts", import.meta.url), { type: "module" }));
  const sheets = createSheetReader(spawnSheetWorker);
  // Tableaux (C13, D1, D3, D6) : XML lu et écrit par un Worker jetable du module `formats` ; ZIP par le Worker ZIP (mode board).
  const spawnBoardWorker = (): WorkerLike => asWorkerLike(new Worker(new URL("./platform/board-worker.ts", import.meta.url), { type: "module" }));
  const boards = createBoardCodec(spawnBoardWorker);
  // Superposition vectorielle (C12 lot c, PF22) : un Worker jetable du module `formats` par export, jamais l'instance
  // de la page qui enregistre les `.roomboard` (HR6) ; PNG en repli (PC14). Polices lues en local, une fois.
  const spawnPdfWorker = (): WorkerLike => asWorkerLike(new Worker(new URL("./platform/pdf-vector-worker.ts", import.meta.url), { type: "module" }));
  let pdfFonts: Promise<readonly Uint8Array[]> | null = null;
  const fonts = (): Promise<readonly Uint8Array[]> =>
    (pdfFonts ??= Promise.all(
      PDF_FONT_FILES.map(async (f) => {
        const r = await fetch(new URL(`${PDFJS_BASE}standard_fonts/${f}`, document.baseURI));
        if (!r.ok) throw new Error(`police ${f} absente (${r.status})`);
        return new Uint8Array(await r.arrayBuffer());
      }),
    ).catch((e: unknown) => {
      pdfFonts = null;
      throw e;
    }));
  const toPng = async (blob: Blob, mime: string): Promise<Uint8Array> => {
    const { bitmap } = await decodeImage(blob, kindOfMime(mime) ?? "png");
    try {
      return await bitmapToPng(bitmap, bitmap.width, bitmap.height);
    } finally {
      bitmap.close();
    }
  };
  // Contexte à part : `RecordingContext2D` y règle `font` et `fillStyle`, la mesure de l'écran garde le sien.
  const vectorMeasure = document.createElement("canvas").getContext("2d");
  const overlay = (tab: TabSession, doc: CoreDocument) =>
    vectorMeasure === null
      ? pngOverlay(tab, doc)
      : fallbackOverlay(
          createVectorOverlay({
            doc,
            assets: tab.assets,
            bake: bakeImage,
            alive: () => true,
            measure: vectorMeasure,
            painter: vectorPainter(doc),
            fonts,
            toPng,
            write: workerPdfWriter(spawnPdfWorker),
          }),
          pngOverlay(tab, doc),
        );

  // Bibliothèque (C4) : « Mes ressources » en IndexedDB sur le web, `Documents/RoomBoard/Ressources` dans la coque ;
  // « Ressources partagées » : coque seulement, dossier choisi par la boîte native (accès pour la session, H1-5).
  // K8 : dossier Documents introuvable : « Mes ressources » en mémoire avec un avis, le démarrage continue.
  const mine =
    ports !== null
      ? await mineOrMemory(
          async () => createTauriLibraryFiles({ ...ports.fs, ...ports.dirFs }, `${await ports.documentDir()}/RoomBoard/Ressources`, "mine"),
          () => createMemoryLibraryFiles("mine"),
        )
      : { files: typeof window.indexedDB === "undefined" ? createMemoryLibraryFiles("mine") : createIdbLibraryFiles(window.indexedDB, "mine"), notice: null };
  const profileNotice = store.notice();
  if (profileNotice !== null) void prepared.shell.notify(profileNotice);
  if (mine.notice !== null) void prepared.shell.notify(mine.notice);
  // personnalisation-1b (Q18, DA4) : « Mes fonds », troisième racine de la bibliothèque de l'appareil : IndexedDB (même
  // base) sur le web, `Documents/RoomBoard/Fonds` dans la coque ; repli en mémoire avec un avis (K8).
  const fonds =
    ports !== null
      ? await mineOrMemory(
          async () => createTauriLibraryFiles({ ...ports.fs, ...ports.dirFs }, `${await ports.documentDir()}/RoomBoard/Fonds`, "backgrounds"),
          () => createMemoryLibraryFiles("backgrounds"),
        )
      : { files: typeof window.indexedDB === "undefined" ? createMemoryLibraryFiles("backgrounds") : createIdbLibraryFiles(window.indexedDB, "backgrounds"), notice: null };
  if (fonds.notice !== null) void prepared.shell.notify(fonds.notice);
  // Vignettes (C4, D12) et rendus de page des fonds : même peintre que la superposition PNG.
  const thumbDeps: ThumbDeps = { canvas: browserExportCanvas, decode: decodeBitmap, bake: bakeImage, painter: (ctx, doc, images) => new Canvas2DRenderer(ctx, null, doc, exportPainterOptions(images)) };
  const myBackgrounds = createMyBackgrounds(fonds.files, {
    now: () => new Date().toISOString(),
    probe: probeImage,
    thumbnail: (src) => sourceThumbnail(core, src, thumbDeps, () => createAssetStore()),
  });
  // OT79 : dés de l'enseignant, dans IndexedDB partout, coque comprise : aucun fichier à montrer, aucune portée de plus.
  const diceFiles = typeof window.indexedDB === "undefined" ? createMemoryLibraryFiles("dice") : createIdbLibraryFiles(window.indexedDB, "dice");
  const myDice = createMyDice(diceFiles, { now: () => new Date().toISOString(), shrink: shrinkImage });
  // Un seul codec des conteneurs : celui des onglets lit aussi le type d'une ressource sans compagnon (K4).
  const codec = createPageCodec(loadFormatsModule);
  const library = createResourceLibrary({
    files: [mine.files],
    zip: { unzip: createZipReader(spawnZipWorker, undefined, "pack"), zip: createZipWriter(spawnZipWorker) },
    now: () => new Date().toISOString(),
    appVersion: APP_VERSION,
    kindOf: resourceKindReader(core, codec),
  });
  // OI82 (DA-8) : « Activités prêtes », racine en lecture seule livrée avec l'application, catalogue chargé à la demande.
  library.setRoot(createReadyLibraryFiles(async () => (await import("./activities/ready/catalogue")).READY_ACTIVITIES));
  // K1 (H1-5) : la clé gardée dit « déjà choisi » dès le démarrage ; l'accès se rouvre par la boîte native.
  const sharedFolder = createSharedFolder({
    kv: settingsKv,
    host:
      ports === null
        ? null
        : { pickFolder: (start) => ports.pickFolder(start), open: (path) => createTauriLibraryFiles({ ...ports.fs, ...ports.dirFs }, path, "shared") },
    library,
  });
  // OU3 : une restauration arrêtée par une coupure se défait ou se termine ici, avant que rien ne soit montré.
  const restoring: RestoreDeps | null =
    settingsKv === null
      ? null
      : { kv: settingsKv, builtins: BUILTIN_PROFILES, roots: { resource: mine.files, background: fonds.files, die: diceFiles }, ...(navigator.locks === undefined ? {} : { locks: navigator.locks }) };
  const reloadEnvironment = async (): Promise<void> => {
    store.reload();
    device.reload();
    active.refresh();
    myBackgrounds.changed();
    await Promise.all([library.reload(), myDice.load()]);
  };
  const resumed = restoring === null ? null : await recoverRestore(restoring).catch((e: unknown) => {
    console.warn(`RoomBoard : restauration non reprise (${messageOf(e)})`);
    showToast({ text: RESTORE_LATER, tone: "info", icon: "hard-drive-upload" }, 8000);
    return null;
  });
  // Une autre fenêtre vient de restaurer : relire, sinon le prochain enregistrement d'ici effacerait ses profils.
  window.addEventListener("storage", (e) => {
    if (e.key !== RESTORE_KEY) return;
    if (e.newValue === null) void reloadEnvironment();
    else if (e.newValue.startsWith('{"phase":"finish"')) {
      store.reload(); // les profils entrent avant les déplacements de fichiers, qui peuvent durer
      active.refresh();
    }
  })
  if (resumed === "finished") await reloadEnvironment();
  if (resumed === "undone") showToast({ text: "La restauration n'était pas finie : rien n'a changé. Recommencez-la quand vous voulez.", tone: "info", icon: "hard-drive-upload" }, 8000);
  const environment = restoring === null ? null : createEnvironment({
    device: restoring,
    files: ports === null ? createWebBackupFiles(browserFallbackDeps(document, URL)) : createTauriBackupFiles(ports.dialog, ports.fs, ports.ipc),
    appVersion: APP_VERSION,
    now: () => new Date(),
    reload: reloadEnvironment,
  });
  const packFiles =
    ports === null ? createWebTypedFiles(browserFallbackDeps(document, URL), RBPACK_TYPE) : createTauriTypedFiles(ports.dialog, ports.fs, RBPACK_TYPE);
  const markConversion = withConversionMark(document.documentElement);
  // OG99 (D6, D16, D22, D25, D26) : Worker d'extraction jetable par import, ressources de pdf.js en URL absolues (le
  // Worker n'a pas `document.baseURI`, pdf-load.ts:50-58), pont de la
  // boîte « Comment importer ce PDF ? », mesures par page (lues par l'essai, jamais montrées).
  const spawnPdfObjectsWorker = (): WorkerLike => asWorkerLike(new Worker(new URL("./platform/pdf-objects-worker.ts", import.meta.url), { type: "module" }));
  const pdfObjects = createPdfObjectsReader(spawnPdfObjectsWorker);
  const pdfjsDir = (name: string): string => new URL(`${PDFJS_BASE}${name}/`, document.baseURI).href;
  // vocabulaire : nom du dossier des ressources de pdf.js, jamais montré
  const pdfObjectsUrls: PdfObjectsUrls = { cMapUrl: pdfjsDir("cmaps"), standardFontDataUrl: pdfjsDir("standard_fonts"), wasmUrl: pdfjsDir("wasm") };
  const pdfChoice = createPdfChoice();
  // OI77 (D12) : lecture d'un scan, branchée par l'App une fois montée.
  let readScan: () => boolean = () => false;
  // OT34 (C10) : fermeture d'un document modifié ; (C1) copies de reprise, écrites par la coque ou dans IndexedDB. Sans verrous de
  // page (contexte non sûr), une copie vivante ne se distinguerait pas d'une copie laissée : aucune n'est écrite.
  const unsaved = createQuestionQueue<{ readonly names: readonly string[] }, UnsavedAnswer>();
  const webRecovery =
    ipc === null && typeof window.indexedDB !== "undefined" && navigator.locks !== undefined && settingsKv !== null
      ? createIdbRecoveryStore({ factory: window.indexedDB, locks: navigator.locks, marks: settingsKv, owner: crypto.randomUUID() })
      : null;
  const recovery = ipc === null ? webRecovery : createTauriRecoveryStore(ipc);
  const recents = ipc === null || ports === null ? null : createRecentFiles(ipc, ports.fs);
  let propose: () => Promise<void> = async () => undefined;
  let annotation: AnnotationControl | null = null;
  const workspace = await createWorkspace({
    // C11a (P17, P18, P25) : contrôleur relu à chaque appel (créé juste après) ; sortie relancée après l'annotation.
    annotation: () => annotation,
    ...(ipc === null ? {} : { quit: () => quitApp(ipc) }),
    core,
    host: prepared.host,
    kind: prepared.kind,
    shell: prepared.shell,
    // OH73 : avis de fin d'import d'un PDF dans la bulle de l'app, jamais une fenêtre qui bloque la page.
    toast: showNotice,
    askUnsaved: (names) => unsaved.ask({ names }),
    saved: () => showToast({ text: SAVED_TOAST }),
    ...(recovery === null ? {} : { recovery }),
    ...(recents === null ? {} : { recents }),
    // Conteneur avec images (R7) : second module chargé au premier Ouvrir ou au premier enregistrement avec image.
    codec,
    readSheet: (b) => sheets.read(b),
    model3d: { view: () => modelView.load(), readZip: createZipReader(spawnZipWorker) },
    clipboard: createClipboard(browserSystemClipboard(navigator)),
    itemFiles,
    pdf,
    fonts: fontLoader,
    askPdfMode: (name: string, word?: boolean) => pdfChoice.ask(name, word),
    readScan: () => readScan(),
    editable: {
      extract: (bytes: Uint8Array) => pdfObjects.extract(bytes, pdfObjectsUrls),
      // OH1 (D12) : disponible = installée ou livrée : pickFont choisit Carlito même sans Carlito installé.
      installed: (f: string) => fontLoader.available(f),
      yieldPage: () => new Promise<void>((resolve) => setTimeout(resolve, 0)),
      busy: (run) => markConversion(run),
      measure: (name: string, ms: number) => void performance.measure(name, { start: performance.now() - ms, duration: ms }),
      measureText: measure,
      // OH68 (D18) : zones de repli rendues par le moteur de page (pdf.js de la page, déjà chargé pour l'aperçu).
      zones: pdfZoneRenderer(pdf, browserPdfDom),
      now: () => new Date().toISOString(),
    },
    pdfFiles,
    board: createBoardPorts({ zip: spawnZipWorker }, boards),
    iwbFiles,
    ubzFiles,
    loadPdfLib,
    overlay,
    rasterPage,
    rasterClose,
    // Vignettes des ressources (C4, D12) : même peintre que la superposition PNG.
    thumbnail: thumbDeps,
    importPack: async (name, bytes) => {
      try {
        const r = await library.importPack(bytes, name);
        await prepared.shell.notify(importedMessage(name, r), "info");
        return true;
      } catch (e) {
        await prepared.shell.notify(`Import impossible (${name}) : ${messageOf(e)}`);
        return false;
      }
    },
    first,
    pageMode: () => active.profile().behavior.pageMode,
    makeSession: (doc, assets) => createBoardSession(doc, shared, assets),
    dropReady: () => prepared.dropReady(),
    // L'ordre écoute du dépôt puis `launch_files` est tenu par le workspace (T98) : `launchFiles` n'est appelé que là.
    ...(ipc === null ? {} : { launch: () => launchFiles(ipc) }),
    // Médias liés (C14) : coque seulement ; `linkMedia` de l'hôte rend l'empreinte, l'URL vient du protocole d'assets.
    ...(ipc === null || ports === null
      ? {}
      : {
          linkMedia: async (p: string) => ({ id: await linkMedia(ipc, p), url: ports.assetUrl(p) }),
          relinkMedia: (p: string, size: number, doc: string | null, confirmed: boolean) => relinkMedia(ipc, p, size, doc, confirmed),
        }),
    // Office (C16) : coque seulement ; conversion marquée sur la racine (curseur d'attente, O25), original ouvert,
    // surveillé et réimporté par la coque (O20 à O22).
    ...(ipc === null
      ? {}
      : {
          convertOffice: (p: string, word?: boolean) => markConversion(() => convertOffice(ipc, p, word)),
          officeConverter: env.officeConverter,
          openOriginal: (f: { readonly name: string; readonly blob: Blob }, word?: boolean) => openOriginal(ipc, f.name, f.blob, word),
          reimportOriginal: (id: string) => reimportOriginal(ipc, id),
          sameFile: (a: string, b: string) => sameFile(ipc, a, b),
          onOriginalChanged: (cb: (e: OriginalChange) => void) => onOriginalChanged(ipc, cb),
        }),
    now: () => new Date().toISOString(),
    newId: () => `t${++tabCount}`,
  });
  editBlock = (id) => workspace.requestBlockEdit(id);
  // OT34 (C1) : la page se ferme après la question du navigateur : l'enseignant a accepté de perdre ses changements. Sans question
  // (Safari sur iPad, page jamais touchée), rien n'a été accepté : les copies restent. Posé après la garde de l'espace de travail.
  if (webRecovery !== null) {
    let accepted = false;
    window.addEventListener("beforeunload", (e) => {
      accepted = e.defaultPrevented && navigator.userActivation?.hasBeenActive === true && !workspace.writing();
    });
    // « Rester » : le geste suivant le prouve. Une minuterie, elle, passerait avant le départ de la page.
    for (const type of ["pointerdown", "keydown"] as const) window.addEventListener(type, () => (accepted = false), true);
    window.addEventListener("pagehide", (e) => {
      if (accepted && !e.persisted) webRecovery.farewell(workspace.recoveryCopies());
    });
  }
  // OV81 : rapport de panne, proposé par le filet ci-dessous et par les Réglages ; enregistré par l'enseignant, jamais envoyé.
  const errorLog = createErrorLog(`${window.location.protocol}//${window.location.host}`);
  const platform = detectPlatform({ tauri, userAgent: navigator.userAgent, touchPoints: navigator.maxTouchPoints });
  const reportFiles =
    ports === null ? createWebTypedFiles(browserFallbackDeps(document, URL), REPORT_TYPE) : createTauriTypedFiles(ports.dialog, ports.fs, REPORT_TYPE);
  const openReport = (): void => {
    const now = Date.now();
    const text = buildReport(
      errorLog.list(),
      {
        version: APP_VERSION,
        platform,
        userAgent: navigator.userAgent,
        language: navigator.language,
        viewport: [window.innerWidth, window.innerHeight],
        screen: [window.screen.width, window.screen.height, window.devicePixelRatio],
        tool: () => {
          const choice = workspace.active().board.engine.tool();
          return Object.values(TOOL_TABLE).find((t) => t.choice === choice)?.label ?? "inconnu";
        },
        board: () => countBoard(workspace.active().board.doc),
      },
      now,
    );
    openReportDialog(document, text, () => reportFiles.save(reportName(now), new TextEncoder().encode(text)));
  };
  const reportAction = { label: REPORT_ACTION, run: openReport };
  // OS4 (X1-4) : filet des erreurs d'après démarrage ; une panique du cœur passe par une boîte, le reste par un avis.
  installCrashNotice(window, {
    grave: (m) => workspace.say(m),
    notice: (text) => showNotice(text, reportAction),
    record: errorLog.record,
    afterGrave: () => showNotice(REPORT_OFFER, reportAction),
  });
  if (ipc !== null) await ipc.listen<ErrorEntry>(ANNOTATION_ERROR_EVENT, (e) => errorLog.add(e.payload));
  if (ipc !== null) await onQuitRequested(ipc, () => void workspace.quitRequested(() => quitApp(ipc)));

  // Choix assumé (fiche ENI) : l'espace est pris même quand un bouton de la barre a le focus ; sans cela, « espace +
  // glisser » casserait après un clic dans la barre. OJ7-R2 : un appui bref (sans pointeur) l'active au relâchement,
  // comme un bouton natif. Puis les raccourcis de fichier de l'onglet actif (hors composition IME).
  const spacePress = createSpacePress();
  window.addEventListener("pointerdown", () => spacePress.pointer(), true);
  // Un glisser commencé avant l'appui d'Espace (bouton du pointeur déjà enfoncé) compte aussi : pas d'activation au relâchement.
  window.addEventListener("pointermove", (e) => { if (e.buttons !== 0) spacePress.pointer(); }, true);
  const sidebar: { toggle?: (tab: "pages" | "calques") => void } = {};
  window.addEventListener("keydown", (e) => {
    // OS13 (U1-10) : sous une boîte modale, rien ne va au tableau caché ; seuls les raccourcis de fichier (Ctrl+S) agissent.
    if (inModal(e.target)) {
      if ((e.ctrlKey || e.metaKey) && !e.isComposing && workspace.key(e)) e.preventDefault();
      return;
    }
    let taken = workspace.active().board.engine.key(keyOf(e));
    // Raccourcis de page (DA9, H7) avant ceux de fichier ; la barre latérale est branchée par `sidebar.toggle` (T10).
    if (pageShortcut(keyOf(e), workspace.active().board.engine, sidebar.toggle)) taken = true;
    // OG24 : ↑ ↓, Maj+↑ ↓, Début, Fin font défiler une page portrait ; une flèche déjà prise par un composant (segments, menu) passe.
    if (!taken && !e.defaultPrevented && scrollShortcut(keyOf(e), workspace.active().board.engine)) taken = true;
    if (!e.isComposing && workspace.key(e)) taken = true;
    if (taken) e.preventDefault();
    spacePress.down(keyOf(e), taken && e.key === " " && workspace.active().board.engine.panHeld());
  });
  window.addEventListener("keyup", (e) => {
    if (workspace.active().board.engine.keyUp(keyOf(e))) e.preventDefault();
    const target = spacePress.up(keyOf(e));
    if (target !== null && document.activeElement === target) (target as HTMLElement).click();
  });
  window.addEventListener("blur", () => {
    spacePress.cancel();
    workspace.active().board.engine.releaseKeys();
  });
  // Copier et couper (C3, Z8) : la sélection de l'onglet actif, hors zone éditable ; sinon la copie native suit.
  for (const [type, cut] of [
    ["copy", false],
    ["cut", true],
  ] as const) {
    window.addEventListener(type, (e) => {
      const done = handleCopy(e, workspace, cut);
      if (done === null) return;
      e.preventDefault();
      void done.catch((err: unknown) => {
        console.warn(`RoomBoard : copie abandonnée (${err instanceof Error ? err.message : String(err)})`);
      });
    });
  }
  // Collage (R19, C3, C10b) : objets RoomBoard, puis un tableau HTML, puis un texte à tabulations (point 15), puis les
  // images jointes (F19, HB-9) ; zone de texte ou texte ordinaire : collage normal.
  window.addEventListener("paste", (e) => {
    const done = handlePaste(e, workspace);
    if (done === null) return;
    e.preventDefault();
    void done.catch((err: unknown) => {
      console.warn(`RoomBoard : collage abandonné (${err instanceof Error ? err.message : String(err)})`);
    });
  });

  // C11a, design-l4 (L4-2) : côté et épaisseur de la barre montrée en annotation (`annotationBarOf`, la même que le rendu
  // d'`App.tsx`), mesurés dans la page (px CSS) ; sans elle, `querySelector` rendait null et la bande prenait 64 px.
  const measureBar = (): { readonly dock: Dock; readonly thickness: number } => {
    const bar = annotationBarOf(active.profile());
    const dock: Dock = bar === null ? "top" : bar.dock;
    const el = bar === null ? null : document.querySelector(`[data-toolbar="${CSS.escape(bar.id)}"]`);
    const r = el?.getBoundingClientRect();
    const thickness = r === undefined ? 64 : Math.ceil(dock === "top" || dock === "bottom" ? r.height : r.width);
    return { dock, thickness };
  };
  const ctl =
    windows === null
      ? null
      : createAnnotationController({
          windows,
          annotationTab: () => workspace.annotationTab(),
          encodeTab: (t) => workspace.encodeTab(t),
          replaceAnnotation: (b) => workspace.replaceAnnotation(b),
          dropEmptyAnnotation: () => workspace.dropEmptyAnnotation(),
          annotationVersion: () => workspace.annotationVersion(),
          openRecovered: (b) => workspace.openRecovered(b),
          activeTabId: () => workspace.tabs.active()?.id ?? null,
          showTab: (id) => void workspace.tabs.activate(id),
          importFiles: (f, at) => workspace.importFiles(f, at),
          pageNumber: () => workspace.active().board.engine.state().pageIndex + 1,
          say: (...a) => workspace.say(...a),
          bar: measureBar,
          profile: () => active.profile(),
          screens: support?.screens ?? 1,
          // C11b (P6, P14, P17, P18) : fond figé, envoi, cible et repli.
          annotationBackdrop: () => workspace.annotationBackdrop(),
          setAnnotationBackdrop: (image, page) => workspace.setAnnotationBackdrop(image, page),
          sendCapture: (r) => workspace.sendCapture(r),
          startMode: () => resolveStartMode(active.profile(), active.capabilities()).mode,
          originKind: (id) => (id === null ? null : (workspace.tabs.list().find((t) => t.id === id)?.kind ?? null)),
          transparent: support?.transparent ?? true,
          // design-l4 (L4-13, L4-16) : cadre de l'appareil envoyé à `annotate` ; avis d'envoi en bandeau, plus une boîte.
          frame: () => device.frame(),
          // OG25 (déc. 30) : gomme automatique à la paume de l'appareil, envoyée à `annotate` avec le document.
          palmEraser: () => device.palmEraser(),
          sent: (page) => showToast(sentToBoardToast(page)),
        });
  annotation = ctl;
  windows?.onBackup((bytes) => {
    if (ctl?.state().active === true) void workspace.backupAnnotation(bytes).catch((e: unknown) => console.warn(`RoomBoard : encre d'annotation non copiée (${messageOf(e)})`));
  });
  if (windows !== null && support !== null) {
    void offerCompatRelaunch(support, active.profile().behavior.startMode, (m) => workspace.ask(m), () => windows.relaunchCompat()).catch((e: unknown) => {
      void workspace.say(annotationFailedMessage(messageOf(e)));
    });
  }

  const note = workspace.active().board.choice.note;
  mountApp(root, {
    workspace,
    touchLog,
    pdfChoice,
    unsaved,
    bindRecovery: (f) => { propose = f; },
    bindFingerPanned: (f) => { fingerPanned = f; },
    ...(recents === null ? {} : { recents }),
    bindScanReader: (f) => { readScan = f; },
    active,
    store,
    settings,
    notes: note === null ? parsed.errors : [...parsed.errors, note],
    shell: prepared.shell,
    profileFiles,
    stages,
    library: { library, shared: sharedFolder, packs: packFiles },
    backgrounds: { mine: myBackgrounds, thumbs: thumbDeps, core, makeAssets: () => createAssetStore(), files: fetchPackFiles(), now: () => new Date() },
    device,
    sidebar,
    calculator,
    dice3d,
    wheel3d,
    myDice,
    ...(environment === null ? {} : { environment }),
    support: { version: APP_VERSION, updates: platform === "windows" || platform === "macos", report: openReport },
    ...(record === undefined ? {} : { record }),
    present: { fullscreen: ports === null ? webFullscreen(document) : tauriFullscreen(ports.win), f5: ipc !== null },
    ...(ctl === null || windows === null
      ? {}
      : { annotation: { control: ctl, remote: (local) => createRemoteToolbarHost((m) => ctl.command(m), local, ANNOTATION_REMOTE_ACTIONS), onView: (cb) => windows.onView(cb) } }),
    navigate: (search) => {
      // OT34 : la coque recharge sans question du navigateur ; l'abandon vient d'être accepté dans les réglages.
      void (ipc === null ? Promise.resolve() : workspace.discardCopies()).then(() => {
        window.location.search = search;
      });
    },
  });

  // OG99 (D21) : fichiers du lancement importés une fois la boîte « Comment importer ce PDF ? » montée, avant « ready ».
  await workspace.openLaunched();

  if (new URLSearchParams(window.location.search).has("banc")) {
    const { createAppBench, mountBenchPanel } = await import("./app/banc");
    mountBenchPanel(createAppBench(workspace.active().board.bench()));
  }
  workspace.active().board.stage.dataset["ready"] = "1";
  // OV81 : après « prêt », sans attendre : le contrôle de version ne retarde pas le premier trait.
  if (platform === "windows" || platform === "macos") {
    void announceUpdate(window, {
      find: () => findUpdate({ kv: settingsKv, enabled: () => device.updateNotice(), installed: APP_VERSION, today: () => localDay(new Date()), fetch: (u, i) => window.fetch(u, i) }),
      open: (url) => prepared.shell.openLink?.(url),
      later: (version) => skipVersion(settingsKv, version),
    });
  }
  // OT34 (C1) : après « prêt » : lire des copies ne retarde pas le premier trait.
  await propose();
}

start().catch((e: unknown) => {
  showStartError(document, e);
  console.error(e);
});
