/**
 * Session de la CLI (cadrage cli, D5, D7, DA3, H4) : onglets (`createTabs`, ids t1, t2… dans l'ordre de création),
 * opérations jouées dans un seul processus, historique du cœur le temps de la session ; rien n'est écrit sans `save`.
 * `$n` vise les ids de l'opération n, ou ses pages quand elle n'a créé aucun élément (AddPage) ; une opération en cours
 * ou échouée ne résout rien. Une opération refusée lève une `CliError` ; l'appelant arrête la session (H4).
 * cli-lot2 (D22, D23, D29) : un tableau `.iwb .ubz .notebook .olf .flipchart` est lu par `readBoardFile` du produit en
 * onglet sans fichier ; un document ne s'enregistre qu'en `.roomboard` (`documentTarget`) ; après une panique du module
 * des formats (`interrupted`), plus aucune écriture.
 * cli-lot3 (D40) : un `.pdf` est lu par `readPdfFile` du produit en onglet sans fichier ; pdf-lib, moteur pdf.js et écrivain
 * krilla en dépendances (T6 écrit le PDF).
 * cli-lot4 (D57, D59) : un fichier Office (lecteur `office` de `FORMAT_LOTS`) est converti par `roomboard-office`
 * (`office-node.ts`), puis lu comme un PDF, l'original gardé, en onglet sans fichier.
 * cli-partage (D3, D5) : ouverture par `open-export.ts` du produit (`openBoardDocument`, `openPdfDocument`), onglets
 * pleins par `tabs.full()` ; messages et canaux de la CLI inchangés.
 */
import { basename } from "node:path";
import type { PackFiles } from "../../web/src/app/backgrounds-apply";
import type { BoardPorts, BoardSourceFormat } from "../../web/src/app/board-io";
import type { FragmentOps } from "../../web/src/app/fragments";
import { createContainerIO, missingOf, type ContainerIO, type ReadKind, type ReadResult } from "../../web/src/app/container-io";
import { openBoardDocument, openFailedMessage, openPdfDocument, type OpenedDocument } from "../../web/src/app/open-export";
import type { PdfLib } from "../../web/src/app/pdf-export";
import type { EditablePdfDeps } from "../../web/src/app/pdf-editable";
import type { PdfImportMode } from "../../web/src/app/pdf-mode";
import type { PdfWriter } from "../../web/src/app/pdf-overlay-vector";
import { a4Size, addFrame, FRAME_OVERLAP_MESSAGE, mergeChanges, overlaps, placeRect, slideFrames, type FrameShape, type Tally } from "../../web/src/engine/frames";
import { frameTemplateFor } from "../../web/src/engine/frame-template";
import type { PdfEngine } from "../../web/src/engine/render/pdf-port";
import { createTabs, TOO_MANY_TABS, type TabEntry, type Tabs } from "../../web/src/app/tabs";
import type { Change, CoreDocument, CoreFactory } from "../../web/src/core/api";
import { createAssetStore, type AssetStore } from "../../web/src/core/asset-store";
import { createPageCodec, type ContainerCodec, type FormatsBinding, type SheetFormatsBinding } from "../../web/src/platform/container";
import { APP_VERSION, messageOf, UNREAD_ASSETS_MESSAGE } from "../../web/src/platform/controller";
import { convertFailureMessage, officeErrorCode } from "../../web/src/platform/office-import";
import { loadPdfLib } from "../../web/src/platform/pdf-load";
import { extractPdfObjectsInProcess, type PdfjsObjectsModule } from "../../web/src/platform/pdf-objects-reader";
import type { Point } from "../../web/src/platform/files";
import { nodeBoardPorts } from "./board-node";
import { backgroundOp, diskPackFiles, packDir } from "./backgrounds";
import { asCliError, CliError, type CliIO } from "./contract";
import { nowOf, readBytes, writeAtomic } from "./disk";
import { checkNotSource, exportFragment, exportWhole, isBoardOut, isPdfOut } from "./exporter";
import { cliFragments, type CliPage } from "./fragment-view";
import { extOf, formatOf } from "./formats";
import { atOf, importInto, nodeDecode, partialMessage } from "./importer";
import { machineFontAvailable } from "./fonts-node";
import { checkOffice, convertOfficeFile, isOfficeDoc, NO_SOFFICE, unavailableMessage } from "./office-node";
import { needString, optString, parseOp, type CliOpName, type RefContext } from "./ops";
import { loadNodePdfjs, nodePdfEngine, nodePdfWriter } from "./pdf-node";
import { pageOf, stateOf, activityStates, webStates } from "./state";
import { loadCore, loadFormats } from "./wasm-node";

export interface CliTab {
  readonly doc: CoreDocument;
  readonly assets: AssetStore;
  /** Chemin d'enregistrement ; null pour un onglet neuf jamais enregistré. */
  file: string | null;
}

export interface SessionDeps {
  readonly core: CoreFactory;
  readonly io: ContainerIO;
  readonly codec: ContainerCodec;
  /** Avis du produit (`say`, `notify`), dans l'ordre. */
  readonly notices: string[];
  readonly formats: () => Promise<SheetFormatsBinding>;
  readonly fragments: FragmentOps<CliPage>;
  /** OI68 : étapes du cœur laissées par l'import d'un fragment qui range des cadres (`cliView`), partagées avec `fragments`. */
  readonly lot?: Tally;
  readonly board: BoardPorts;
  /** cli-lot3 (D44) : pdf-lib résolu depuis `apps/web` ; `TestableIO.pdfLib` le remplace dans les tests. */
  loadPdfLib(): Promise<PdfLib>;
  /** cli-lot3 (D32) : pdf.js en processus, sans rendu (`nodePdfEngine`). */
  readonly pdf: PdfEngine;
  /** cli-lot3 (D38) : écrivain krilla en processus (`nodePdfWriter`) ; panique → `interrupted` (D29). */
  readonly pdfWriter: PdfWriter;
  /** OG99 (D30) : mode des PDF lus par la session (`--pdf`) ; absent : « page » (sorties inchangées, H1-9). */
  readonly pdfMode?: PdfImportMode;
  /** OG99 (D30, H2-9) : extraction en processus, toute police dite installée pour les segments d'un PDF (la CLI ne dessine
   *  rien : la police du PDF reste écrite dans le document), tailles d'image lues dans l'en-tête. */
  readonly editable?: EditablePdfDeps;
  /** OI9 : polices de la machine (`fc-list`, `fonts-node.ts`) pour l'avis des polices d'un document Word converti ;
   *  absent : aucun avis. */
  readonly fontAvailable?: (family: string) => boolean;
  /** cli-lot4 (D55, D56) : variables du processus (`ROOMBOARD_OFFICE`, `XDG_CACHE_HOME`) ; absent : `process.env`. */
  readonly env?: Readonly<Record<string, string | undefined>>;
  /** personnalisation-1b (Q32) : fichiers du pack de fonds, lus sur disque (`diskPackFiles`) ; absent : opération refusée. */
  readonly backgrounds?: PackFiles;
  /** D29 : vrai après une panique du module des formats dans ce processus. */
  interrupted(): boolean;
  now(): string;
}

export const INTERRUPTED_MESSAGE = "module des formats interrompu : rien n'est enregistré";
const BOARD_HANDLERS: ReadonlySet<string> = new Set(["iwb", "ubz", "notebook", "olf", "flipchart"]);

/** D22 : format de tableau d'un chemin, null pour un conteneur. */
export function boardFormatOf(path: string): BoardSourceFormat | null {
  const e = formatOf(path);
  return e !== null && BOARD_HANDLERS.has(e.handler) ? (e.handler as BoardSourceFormat) : null;
}

/** D23 : extension .roomboard (sans casse), sinon CliError usage. */
export function documentTarget(path: string): string {
  if (extOf(path) !== ".roomboard") {
    throw new CliError("usage", `${basename(path)} : un document s'enregistre en .roomboard (convert ou export pour un autre format)`);
  }
  return path;
}

export type OpResult = { readonly op: number; readonly ok: true } & Readonly<Record<string, unknown>>;
export interface TabInfo {
  readonly id: string;
  readonly file: string | null;
  readonly active: boolean;
}

export interface Session {
  readonly deps: SessionDeps;
  readonly tabs: Tabs<CliTab>;
  /** Onglet actif ; CliError command s'il n'y en a aucun. */
  active(): CliTab;
  newTab(): TabEntry<CliTab>;
  /** Lit un conteneur ou, en document, un tableau (D22) ; CliError format avec l'avis du produit s'il est refusé. */
  readDoc(path: string, kind: ReadKind): Promise<Pick<ReadResult, "doc" | "assets">>;
  open(path: string): Promise<TabEntry<CliTab>>;
  /** Ouverture par l'importeur (`openDocument`) : null si refusé, l'avis est déjà dans `notices`. */
  openBytes(name: string, bytes: Uint8Array, path: string | null): Promise<TabEntry<CliTab> | null>;
  /** Tableau ouvert par l'importeur (`openBoard`) en onglet sans fichier : false si refusé, l'avis est dans `notices`. */
  openBoard(file: { readonly name: string; readonly blob: Blob; readonly format: BoardSourceFormat }): Promise<boolean>;
  /** PDF ouvert par l'importeur (`openPdf`, `openOffice` : `original` gardé, D57) en onglet sans fichier : false si
   *  refusé, l'avis est dans `notices`. */
  openPdf(file: { readonly name: string; readonly blob: Blob; readonly original?: Blob }): Promise<boolean>;
  save(tab: CliTab, to?: string | null): Promise<string>;
  /** Retient un fichier lu par la session hors onglet (source d'import) : une sortie ne le remplace pas. */
  noteSource(path: string): void;
  /** Écriture atomique d'un fichier de la session (document ou fragment), retenue par `written`. */
  write(path: string, bytes: Uint8Array): Promise<void>;
  /** Fichiers écrits par la session, sans doublon, dans l'ordre de leur première écriture. */
  written(): readonly string[];
  tabList(): TabInfo[];
  exec(line: unknown): Promise<OpResult>;
}

export function createSession(deps: SessionDeps): Session {
  let next = 0;
  const tabs = createTabs<CliTab>(() => `t${++next}`);
  /** recorded[n - 1] : ids retenus de l'opération n. */
  const recorded: (readonly string[])[] = [];
  const written = new Set<string>();
  /** Fichiers lus par la session : une sortie d'export ne les remplace pas (`checkNotSource`). */
  const sources = new Set<string>();
  const writable = (): void => {
    if (deps.interrupted()) throw new CliError("command", INTERRUPTED_MESSAGE);
  };
  async function put(path: string, bytes: Uint8Array): Promise<void> {
    writable();
    await writeAtomic(path, bytes);
    written.add(path);
  }
  /** Écriture d'une sortie (export) : refusée si elle vise un fichier source de la session. */
  async function write(path: string, bytes: Uint8Array): Promise<void> {
    for (const source of sources) await checkNotSource(source, path);
    await put(path, bytes);
  }

  const active = (): CliTab => {
    const t = tabs.active();
    if (t === null) throw new CliError("command", "aucun onglet ouvert");
    return t.session;
  };
  const add = (tab: CliTab): TabEntry<CliTab> => {
    try {
      return tabs.add("board", tab);
    } catch (e) {
      tab.doc.free();
      throw asCliError(e, "command");
    }
  };
  const newTab = (): TabEntry<CliTab> => add({ doc: deps.core.blank(), assets: createAssetStore(), file: null });

  /** Ouvre un document ; échec : message complet du produit en CliError format ; avis du lecteur poussés dans les
   *  notices, avant l'ajout de l'onglet (D4, D31). */
  async function noticed(open: () => Promise<OpenedDocument>): Promise<OpenedDocument> {
    let read: OpenedDocument;
    try {
      read = await open();
    } catch (e) {
      throw new CliError("format", messageOf(e));
    }
    // OI9 : polices remplacées (bandeau de la page) en tête, comme avis de la CLI.
    deps.notices.push(...(read.fontNotices ?? []), ...read.notices);
    return read;
  }

  /** Lit un tableau (`openBoardDocument`) ; échec : « Ouverture impossible (nom) : … ». */
  const readBoardNoticed = (name: string, blob: Blob, format: BoardSourceFormat): Promise<OpenedDocument> =>
    noticed(() => openBoardDocument({ name, blob, format }, { core: deps.core, ports: deps.board, makeAssets: () => createAssetStore(), decode: nodeDecode, now: () => deps.now(), appVersion: APP_VERSION }));

  /** Lit un PDF (D35, D40) ; avis d'ouverture (500 pages, scan, polices) dans les notices (D31). OG99, OH69 (D23), OI75 : mode
   *  de la session pour un PDF lu et pour tout fichier Office converti (`original`, `openPdfDocument`, `editableOffered`). */
  const readPdfNoticed = (name: string, blob: Blob, original?: Blob): Promise<OpenedDocument> =>
    noticed(() =>
      openPdfDocument(
        { name, blob, ...(original === undefined ? {} : { original }) },
        { core: deps.core, pdf: deps.pdf, makeAssets: () => createAssetStore(), ...(deps.editable === undefined ? {} : { editable: deps.editable }), ...(deps.fontAvailable === undefined ? {} : { fontAvailable: deps.fontAvailable }) },
        deps.pdfMode ?? "page",
      ),
    );

  async function readDoc(path: string, kind: ReadKind): Promise<Pick<ReadResult, "doc" | "assets">> {
    const bytes = await readBytes(path);
    sources.add(path);
    if (kind === "document" && isOfficeDoc(path)) {
      // D56, D59 : le fichier est lu d'abord (absent : `io`, code 1), le convertisseur contrôlé ensuite (code 3).
      const name = basename(path);
      const env = deps.env;
      await checkOffice([path], env);
      let pdf: Blob;
      try {
        pdf = await convertOfficeFile(path, env);
      } catch (e) {
        const code = officeErrorCode(e);
        if (code === "no-program") throw new CliError("unsupported", unavailableMessage(name, NO_SOFFICE)); // course après --check
        throw new CliError("format", convertFailureMessage(name, code));
      }
      const read = await readPdfNoticed(name, pdf, new Blob([bytes as BlobPart]));
      return { doc: read.doc, assets: read.assets };
    }
    if (kind === "document" && isPdfOut(path)) {
      const read = await readPdfNoticed(basename(path), new Blob([bytes as BlobPart]));
      return { doc: read.doc, assets: read.assets };
    }
    const format = kind === "document" ? boardFormatOf(path) : null;
    if (format !== null) {
      const read = await readBoardNoticed(basename(path), new Blob([bytes as BlobPart]), format);
      return { doc: read.doc, assets: read.assets };
    }
    const before = deps.notices.length;
    const read = await deps.io.read(basename(path), bytes, kind, path);
    if (read === null) throw new CliError("format", deps.notices.slice(before).join(" ; ") || `ouverture impossible : ${path}`);
    return read;
  }
  async function open(path: string): Promise<TabEntry<CliTab>> {
    if (tabs.full()) throw new CliError("command", TOO_MANY_TABS);
    const read = await readDoc(path, "document");
    // D22, D40, D59 : un tableau, un PDF ou un Office ouvert est un onglet sans fichier (comme `target: null` de la page) :
    // jamais réécrit à son chemin.
    return add({ doc: read.doc, assets: read.assets, file: boardFormatOf(path) === null && !isPdfOut(path) && !isOfficeDoc(path) ? path : null });
  }
  /**
   * D22, D40 : fichier lu par l'importeur (`read`, lancé après le contrôle du nombre d'onglets) en onglet sans fichier ;
   * false si refusé, l'avis est dans `notices`.
   */
  async function openReadTab(name: string, read: () => Promise<Pick<ReadResult, "doc" | "assets">>): Promise<boolean> {
    if (tabs.full()) {
      deps.notices.push(openFailedMessage(name, TOO_MANY_TABS));
      return false;
    }
    let r: Pick<ReadResult, "doc" | "assets">;
    try {
      r = await read();
    } catch (e) {
      deps.notices.push(messageOf(e)); // déjà le message complet du produit (« Ouverture impossible (nom) : … »)
      return false;
    }
    try {
      add({ doc: r.doc, assets: r.assets, file: null });
      return true;
    } catch (e) {
      deps.notices.push(openFailedMessage(name, e));
      return false;
    }
  }
  const openBoard = (file: { readonly name: string; readonly blob: Blob; readonly format: BoardSourceFormat }): Promise<boolean> =>
    openReadTab(file.name, () => readBoardNoticed(file.name, file.blob, file.format));
  const openPdf = (file: { readonly name: string; readonly blob: Blob; readonly original?: Blob }): Promise<boolean> =>
    openReadTab(file.name, () => readPdfNoticed(file.name, file.blob, file.original));
  async function openBytes(name: string, bytes: Uint8Array, path: string | null): Promise<TabEntry<CliTab> | null> {
    if (tabs.full()) {
      deps.notices.push(openFailedMessage(name, TOO_MANY_TABS));
      return null;
    }
    if (path !== null) sources.add(path);
    const read = await deps.io.read(name, bytes, "document", path);
    return read === null ? null : add({ doc: read.doc, assets: read.assets, file: path });
  }
  async function save(tab: CliTab, to: string | null = null): Promise<string> {
    const path = to ?? tab.file;
    if (path === null) throw new CliError("usage", "enregistrer : aucun chemin (champ « to » ou option --out)");
    documentTarget(path); // l'usage avant l'interruption : x.iwb rend 2, jamais 1
    // Un chemin qui désigne un fichier source autre qu'un .roomboard (lien symbolique) ne le remplace pas ; un
    // .roomboard ouvert garde le droit de s'enregistrer à son propre chemin.
    for (const source of sources) if (extOf(source) !== ".roomboard") await checkNotSource(source, path);
    writable();
    // OS4 (R8-4) : comme la page (R30) : l'image abîmée est encore dans le fichier ; l'écrire sans elle la perdrait.
    if (missingOf(tab.doc, tab.assets).length > 0) throw new CliError("command", UNREAD_ASSETS_MESSAGE);
    let bytes: Uint8Array;
    try {
      bytes = await deps.io.encode(tab.doc, tab.assets, deps.now(), APP_VERSION, { kind: "document" });
    } catch (e) {
      throw asCliError(e, "command");
    }
    await put(path, bytes);
    tab.file = path;
    return path;
  }
  const tabList = (): TabInfo[] => {
    const current = tabs.active()?.id ?? null;
    return tabs.list().map((t) => ({ id: t.id, file: t.session.file, active: t.id === current }));
  };
  const knownTab = (args: Readonly<Record<string, unknown>>): string => {
    const id = needString(args, "tab");
    if (!tabs.list().some((t) => t.id === id)) throw new CliError("command", `onglet inconnu : ${id}`);
    return id;
  };
  const ctx: RefContext = {
    idsOf: (n) => (n >= 1 ? recorded[n - 1] : undefined),
    pageIds: () => tabs.active()?.session.doc.pageIds() ?? [],
    tabIds: () => tabs.list().map((t) => t.id),
  };

  /** Lots d'annulation (patron des lots du moteur, `engine.ts`, `trackSteps`, `lotWidthFor`, `moveLot`) : une opération
   *  de la session est un lot de `width` étapes du cœur, ancré à la version `at` qu'il laisse ; `undo` et `redo` le
   *  défont ou le refont entier (`frame` : 2 ou 3 écritures). Une écriture hors `exec` rompt la continuité : les piles
   *  sont jetées et l'annulation retombe sur une étape simple. */
  interface Lot { at: number; readonly width: number }
  const lots = new WeakMap<CoreDocument, { undo: Lot[]; redo: Lot[] }>();
  const lotsOf = (doc: CoreDocument): { undo: Lot[]; redo: Lot[] } => {
    let l = lots.get(doc);
    if (l === undefined) lots.set(doc, (l = { undo: [], redo: [] }));
    return l;
  };
  /** Largeur du lot de l'opération en cours, posée par l'opération qui en écrit plusieurs (`frame`). */
  let opWidth = 1;
  function trackLot(doc: CoreDocument, v0: number, width: number): void {
    const v = doc.version();
    if (v === v0) return;
    const l = lotsOf(doc);
    const top = l.undo[l.undo.length - 1];
    if (top !== undefined && top.at !== v0) l.undo.length = 0;
    l.undo.push({ at: v, width: Math.max(1, width) });
    l.redo.length = 0;
  }
  function history(doc: CoreDocument, which: "undo" | "redo"): Change | null {
    const can = (): boolean => (which === "undo" ? doc.canUndo() : doc.canRedo());
    if (!can()) return null;
    const l = lotsOf(doc);
    const [from, to] = which === "undo" ? [l.undo, l.redo] : [l.redo, l.undo];
    const top = from[from.length - 1];
    const v0 = doc.version();
    let width = 1;
    if (top !== undefined && top.at === v0) width = top.width;
    else (l.undo.length = 0), (l.redo.length = 0);
    const step = (): Change => (which === "undo" ? doc.undo() : doc.redo());
    let change = step();
    for (let i = 1; i < width && can(); i++) change = mergeChanges(change, step());
    if (top !== undefined && top.at === v0 && doc.version() !== v0) {
      from.pop();
      const v = doc.version();
      to.push({ at: v, width });
      const next = from[from.length - 1];
      if (next !== undefined) next.at = v; // l'état d'arrivée est celui du lot suivant (`moveLot`)
    }
    return change;
  }

  /** D23 : pose un cadre (`rect: [x0, y0, x1, y1]` libre, ou `a4` + `at` centré), refusé s'il en chevauche un (D22). */
  function frameOp(args: Readonly<Record<string, unknown>>): Record<string, unknown> {
    const tab = active();
    const page = pageOf(tab, optString(args, "page"));
    const pair = (key: string): [number, number] | undefined => {
      const v = args[key];
      if (v === undefined) return undefined;
      if (!Array.isArray(v) || v.length !== (key === "rect" ? 4 : 2) || !v.every((n) => typeof n === "number" && Number.isFinite(n))) {
        throw new CliError("usage", `${key} : ${key === "rect" ? "[x0, y0, x1, y1]" : "[x, y]"} attendu`);
      }
      return v as [number, number];
    };
    const rectArg = pair("rect") as unknown as [number, number, number, number] | undefined;
    const a4 = args["a4"];
    if ((rectArg === undefined) === (a4 === undefined)) throw new CliError("usage", "frame : « rect » ou « a4 » (un seul) attendu");
    const frames = slideFrames(tab.doc, page);
    let shape: FrameShape = "free";
    let rect: { x0: number; y0: number; x1: number; y1: number };
    if (rectArg !== undefined) {
      const [x0, y0, x1, y1] = rectArg;
      rect = { x0: Math.min(x0, x1), y0: Math.min(y0, y1), x1: Math.max(x0, x1), y1: Math.max(y0, y1) };
      if (rect.x1 - rect.x0 <= 0 || rect.y1 - rect.y0 <= 0) throw new CliError("usage", "rect : largeur et hauteur non nulles attendues");
      if (overlaps(frames, rect)) throw new CliError("command", FRAME_OVERLAP_MESSAGE);
    } else {
      if (a4 !== "portrait" && a4 !== "landscape") throw new CliError("usage", "a4 : « portrait » ou « landscape » attendu");
      shape = a4;
      const [w, h] = a4Size(tab.doc.page(page), a4);
      const at = pair("at") ?? [w / 2, h / 2];
      rect = placeRect(w, h, at, frames);
    }
    const tally: Tally = { steps: 0 };
    try {
      const { change, id } = addFrame(tab.doc, frameTemplateFor(deps.core), page, shape, rect, tally);
      return { change: { ...change, ids: [id] } };
    } finally {
      opWidth = tally.steps;
    }
  }

  async function runCli(name: CliOpName, args: Readonly<Record<string, unknown>>): Promise<Record<string, unknown>> {
    switch (name) {
      case "undo":
      case "redo":
        return { change: history(active().doc, name) };
      case "state": {
        const tab = active();
        return { state: stateOf(tab.doc, tab.file, { page: optString(args, "page"), points: args["points"] === true, web: await webStates(tab.doc, tab.assets), activity: await activityStates(tab.doc, tab.assets) }) };
      }
      case "save":
        return { file: await save(active(), optString(args, "to") ?? null) };
      case "import": {
        const files = args["files"];
        if (!Array.isArray(files) || files.length === 0 || !files.every((f) => typeof f === "string")) {
          throw new CliError("usage", "files : liste de chemins attendue");
        }
        const at = args["at"];
        let point: Point | null = null;
        if (at !== undefined) {
          if (!Array.isArray(at) || at.length !== 2) throw new CliError("usage", "at : [x, y] attendu");
          point = atOf(at[0], at[1]);
        }
        const report = await importInto(session, { sources: files as string[], page: optString(args, "page"), at: point });
        if (report.failed.length + report.refused.length > 0) throw new CliError("command", partialMessage(report), { ...report });
        return { ...report };
      }
      case "background": {
        const tab = active();
        const files = deps.backgrounds;
        if (files === undefined) throw new CliError("command", "pack de fonds absent de cette session");
        const cmds = await backgroundOp(tab, args, files);
        const changes = cmds.map((cmd) => tab.doc.apply(cmd));
        opWidth = changes.length;
        return { change: { ...changes[0]!, pages: changes.flatMap((c) => c.pages) } };
      }
      case "export": {
        const to = needString(args, "to");
        if (isBoardOut(to) || isPdfOut(to)) {
          for (const k of ["ids", "page", "grid", "name"]) {
            if (args[k] !== undefined) throw new CliError("usage", `export ${extOf(to)} : document entier, « ${k} » ne s'y applique pas`);
          }
          const whole = args["wholePages"];
          if (whole !== undefined && typeof whole !== "boolean") throw new CliError("usage", "wholePages : booléen attendu");
          if (whole === true && !isPdfOut(to)) throw new CliError("usage", `export ${extOf(to)} : « wholePages » ne s'applique qu'au .pdf`);
          return { ...(await exportWhole(session, to, whole === true)) };
        }
        if (args["wholePages"] !== undefined) throw new CliError("usage", `export ${extOf(to)} : « wholePages » ne s'applique qu'au .pdf`);
        const ids = args["ids"];
        if (ids !== undefined && (!Array.isArray(ids) || !ids.every((i) => typeof i === "string"))) throw new CliError("usage", "ids : liste d'ids attendue");
        const grid = args["grid"];
        if (grid !== undefined && typeof grid !== "boolean") throw new CliError("usage", "grid : booléen attendu");
        return { ...(await exportFragment(session, { to, page: optString(args, "page"), ids: ids as string[] | undefined, name: optString(args, "name"), grid: grid === true })) };
      }
      case "frame":
        return frameOp(args);
      case "tab.new":
        newTab();
        return { tabs: tabList() };
      case "tab.open":
        await open(needString(args, "file"));
        return { tabs: tabList() };
      case "tab.select":
        tabs.activate(knownTab(args));
        return { tabs: tabList() };
      case "tab.close":
        tabs.remove(knownTab(args))?.session.doc.free();
        return { tabs: tabList() };
      case "tab.list":
        return { tabs: tabList() };
    }
  }

  const session: Session = {
    deps,
    tabs,
    active,
    newTab,
    readDoc,
    open,
    openBytes,
    openBoard,
    openPdf,
    save,
    noteSource: (path) => void sources.add(path),
    write,
    written: () => [...written],
    tabList,
    async exec(line) {
      const n = recorded.length + 1;
      recorded.push([]); // réservée : une référence à l'opération en cours ou échouée ne résout rien
      const before = deps.notices.length;
      const op = parseOp(line, ctx);
      // Lot d'annulation de l'opération (hors `undo` et `redo`, qui déplacent les lots) : posé même si elle échoue en route.
      const doc0 = tabs.active()?.session.doc ?? null;
      const v0 = doc0?.version() ?? 0;
      const tracked = doc0 !== null && (op.kind === "command" || (op.op !== "undo" && op.op !== "redo"));
      opWidth = 1;
      if (deps.lot !== undefined) deps.lot.steps = 0;
      try {
        return await execOp(n, op, before);
      } finally {
        // Une opération qui ferme ou change d'onglet peut libérer `doc0` : ne le relire que s'il est encore l'actif.
        if (tracked && tabs.active()?.session.doc === doc0) trackLot(doc0, v0, Math.max(opWidth, deps.lot?.steps ?? 0));
      }
    },
  };
  async function execOp(n: number, op: ReturnType<typeof parseOp>, before: number): Promise<OpResult> {
    let body: Record<string, unknown>;
    if (op.kind === "command") {
      const doc = active().doc;
      let change: Change;
      try {
        change = doc.apply(op.cmd);
      } catch (e) {
        // Champ absent ou d'un autre type : la colle du cœur lève un TypeError JS (« reading 'color' »), enveloppé ici.
        if (e instanceof TypeError) throw new CliError("command", `${op.cmd.type} : champ manquant ou mal formé (${e.message})`);
        throw asCliError(e, "command");
      }
      recorded[n - 1] = change.ids.length > 0 ? change.ids : change.pages;
      body = { change };
    } else {
      try {
        body = await runCli(op.op, op.args);
        if (op.op === "frame") recorded[n - 1] = (body["change"] as Change).ids; // `$n` désigne le cadre posé
      } catch (e) {
        throw asCliError(e, "command");
      }
    }
    const fresh = deps.notices.slice(before);
    return { op: n, ok: true as const, ...body, ...(fresh.length > 0 ? { notices: fresh } : {}) };
  }
  return session;
}

/** OG99 (D30, DA2) : mode modifiable dans le processus, pdf.js posé par `loadNodePdfjs` (worker dans le processus, D32),
 *  module chargé une fois ; toute police dite installée (H2-9) ; tailles d'image lues dans l'en-tête (`headerDecode` de `readEditablePdf`, OH29). */
export function nodeEditablePdf(now: () => string): EditablePdfDeps {
  let loaded: Promise<PdfjsObjectsModule> | null = null;
  const load = (): Promise<PdfjsObjectsModule> =>
    (loaded ??= (async () => {
      await loadNodePdfjs();
      return (await import("pdfjs-dist/legacy/build/pdf.mjs")) as unknown as PdfjsObjectsModule;
    })());
  return { extract: async (bytes) => extractPdfObjectsInProcess(await load(), bytes), installed: () => true, now };
}

export interface TestableIO extends CliIO {
  /** Test seulement : module des formats des tableaux, à la place du vrai (câblage de D29). */
  readonly formats?: () => Promise<FormatsBinding>;
  /** Test seulement : pdf-lib à la place du vrai (PDF d'origine refusé, D39). */
  readonly pdfLib?: () => Promise<PdfLib>;
}
/** Session branchée sur les vrais modules : cœur, conteneur (module formats chargé au premier besoin), date du manifeste. */
export async function nodeSession(io: TestableIO, opts: { readonly pdfMode?: PdfImportMode } = {}): Promise<Session> {
  nowOf(io.env); // ROOMBOARD_NOW mal formée : usage (code 2) avant tout chargement ni écriture
  const core = await loadCore(io.wasmDir);
  const formats = loadFormats(io.wasmDir);
  const notices: string[] = [];
  const codec = createPageCodec(formats);
  const containerIO = createContainerIO({
    core,
    codec,
    say: async (m) => {
      notices.push(m);
    },
    makeAssets: () => createAssetStore(),
  });
  const now = (): string => nowOf(io.env);
  const lot: Tally = { steps: 0 };
  let interrupted = false;
  const onPanic = (): void => {
    interrupted = true;
  };
  return createSession({
    core,
    io: containerIO,
    codec,
    notices,
    formats,
    now,
    fragments: cliFragments({ io: containerIO, core, now, notices, lot }),
    lot,
    board: nodeBoardPorts(io.formats ?? formats, onPanic),
    loadPdfLib: io.pdfLib ?? loadPdfLib,
    pdf: nodePdfEngine(),
    pdfWriter: nodePdfWriter(io.formats ?? formats, onPanic),
    pdfMode: opts.pdfMode ?? "page",
    editable: nodeEditablePdf(now),
    fontAvailable: machineFontAvailable(),
    interrupted: () => interrupted,
    env: io.env,
    backgrounds: diskPackFiles(packDir(io.env, io.wasmDir)),
  });
}
