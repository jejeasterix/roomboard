/**
 * Hôte de la coque Tauri (D26, DA8) : boîtes natives (`plugin-dialog`), lecture (`plugin-fs`) et écriture (`save_document`, portée
 * limitée aux chemins choisis dans la boîte), fermeture interceptée (`onCloseRequested` : la fenêtre se ferme par
 * `destroy()` si le gestionnaire n'appelle pas `preventDefault`). Les paquets Tauri ne sont chargés que dans la coque.
 */
import {
  ensureExtension,
  FILE_FILTER,
  IMPORT_FILTER,
  type DroppedFile,
  type DropHandler,
  type FileHost,
  type NoticeKind,
  type OpenedFile,
  type Point,
  type SaveTarget,
  LINK_OPEN_FAILED,
  type ShellPort,
} from "./files";
import { OfficeConvertError, type OriginalChange } from "./office-import";
import { validLink } from "../core/look";
import { createWriteWait } from "./write-wait";
import type { ByteSource } from "./zip-stored";

export interface DialogFilter {
  readonly name: string;
  readonly extensions: readonly string[];
}

export interface TauriDialog {
  open(o: { readonly multiple: false; readonly directory: false; readonly filters: readonly DialogFilter[] }): Promise<string | null>;
  /** Boîte « Importer » (R18) : plusieurs fichiers ; [] si annulée. */
  openMany(o: { readonly filters: readonly DialogFilter[] }): Promise<readonly string[]>;
  save(o: { readonly defaultPath: string; readonly filters: readonly DialogFilter[] }): Promise<string | null>;
  ask(message: string, o: { readonly title: string; readonly kind: "warning" }): Promise<boolean>;
  message(message: string, o: { readonly title: string; readonly kind: NoticeKind }): Promise<void>;
}

export interface TauriFs {
  readFile(path: string): Promise<Uint8Array>;
  /** OS4 (H3), OS9 : écrit par la coque (`save_document`), jamais par plugin-fs qui vide le fichier d'abord : temporaire puis
   *  renommage, l'ancien fichier reste entier tant que le nouveau n'est pas complet. Un Blob n'est jamais lu en entier. */
  writeFile(path: string, data: Uint8Array | Blob): Promise<void>;
}

/** C4 (D7, DA3) : dossiers de la bibliothèque (`Documents/RoomBoard/Ressources`, dossier partagé choisi). */
export interface TauriDirFs {
  readDir(path: string): Promise<readonly { readonly name: string; readonly isDirectory: boolean }[]>;
  mkdir(path: string, o: { readonly recursive: true }): Promise<void>;
  remove(path: string, o: { readonly recursive: true }): Promise<void>;
}

export interface CloseEventLike {
  preventDefault(): void;
}

export interface TauriWindow {
  onCloseRequested(h: (e: CloseEventLike) => Promise<void>): Promise<() => void>;
  setTitle(title: string): Promise<void>;
  /** OH12 (DA-4) : plein écran de la fenêtre (permission core:window:allow-set-fullscreen). */
  setFullscreen(on: boolean): Promise<void>;
  isFullscreen(): Promise<boolean>;
  onResized(cb: () => void): Promise<() => void>;
}

export const APP_TITLE = "RoomBoard";

export function baseName(path: string): string {
  const parts = path.split(/[\\/]/);
  return parts[parts.length - 1] || path;
}

export interface TauriIpc {
  /** C16 (O20) : `args` peut être un corps brut (`Uint8Array`), avec des en-têtes. */
  invoke<T>(cmd: string, args?: Record<string, unknown> | Uint8Array, options?: { readonly headers: Readonly<Record<string, string>> }): Promise<T>;
  listen<T>(event: string, cb: (e: { readonly payload: T }) => void): Promise<() => void>;
  /** C11a (P21) : événement vers une seule fenêtre ; charge JSON (octets en base64). Absent (faux des tests) : pas d'annotation. */
  emitTo?<T>(target: string, event: string, payload: T): Promise<void>;
}

export const DROPPED_EVENT = "roomboard://dropped";
export const QUIT_EVENT = "roomboard://quit-requested";
export const READ_CHUNK = 8 * 1024 * 1024;
/** C16 (O21) : une copie d'original a été enregistrée dans l'application d'origine. */
export const ORIGINAL_CHANGED_EVENT = "roomboard://original-changed";
/** C16 (O20) : nom de l'original, encodé en pourcentage (lu par `originals::decode_name`). */
export const NAME_HEADER = "x-roomboard-name";
/** OS4 (H3) : chemin du document à enregistrer, encodé en pourcentage. */
export const PATH_HEADER = "x-roomboard-path";

/** OS12 (H16) : numéro du fichier envoyé par morceaux. */
export const DRAFT_HEADER = "x-roomboard-draft";
/** Un morceau de `READ_CHUNK` sans réponse au bout de ce délai : le support ne répond plus, l'enregistrement échoue. */
export const PIECE_MS = 120_000;
export const NO_ANSWER_MESSAGE = "le disque ne répond pas";

/**
 * Écriture par la coque. OS12 (H16) : au-delà d'un morceau, le fichier part par morceaux ; sous Windows, un seul appel de
 * 453 Mo ne recevait jamais de réponse (OS16). La cible n'est remplacée qu'à `save_commit`.
 */
export async function writeByShell(invoke: TauriIpc["invoke"], path: string, data: Uint8Array | Blob): Promise<void> {
  if (sizeOf(data) <= READ_CHUNK) return invoke<void>("save_document", await pieceOf(data, 0), { headers: { [PATH_HEADER]: encodeURIComponent(path) } });
  await sendPieces(invoke, await invoke<number>("save_open", { path }), data);
}

const sizeOf = (data: Uint8Array | Blob): number => (data instanceof Uint8Array ? data.byteLength : data.size);
const pieceOf = async (data: Uint8Array | Blob, from: number): Promise<Uint8Array> =>
  data instanceof Uint8Array ? data.subarray(from, from + READ_CHUNK) : new Uint8Array(await data.slice(from, from + READ_CHUNK).arrayBuffer());

/** Envoie `data` au fichier `id` ouvert par la coque, puis le range ; abandonné à la première erreur. `before` : appelé avant chaque
 *  morceau (OT34 : attendre la fin d'un trait, ou lever pour abandonner). */
export async function sendPieces(invoke: TauriIpc["invoke"], id: number, data: Uint8Array | Blob, before?: () => Promise<void>): Promise<void> {
  try {
    for (let from = 0; from < sizeOf(data); from += READ_CHUNK) {
      await before?.();
      await answered(invoke<void>("save_piece", await pieceOf(data, from), { headers: { [DRAFT_HEADER]: String(id) } }));
    }
  } catch (e) {
    void invoke<void>("save_abandon", { id }).catch(() => undefined); // déjà abandonné par la coque si c'est elle qui refuse
    throw e;
  }
  await invoke<void>("save_commit", { id });
}

/** Rejette au bout de `PIECE_MS` sans réponse. */
export async function answered(call: Promise<void>): Promise<void> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const late = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error(NO_ANSWER_MESSAGE)), PIECE_MS);
  });
  try {
    await Promise.race([call, late]);
  } finally {
    clearTimeout(timer);
  }
}

/** Positions en pixels physiques ; la coque accorde les chemins avant d'émettre (CL5b-13). */
export interface DropPayload {
  readonly paths: readonly string[];
  readonly position: Point | null;
  /** OS14 : second lancement ou Finder, pas un glisser-déposer. */
  readonly opened?: boolean;
}

/** OU3 : fichier choisi dans une boîte native, lu par tranches : `granted_file_size` accorde un fichier de cette portée. */
export async function pickedSource(ipc: TauriIpc, path: string): Promise<ByteSource> {
  const size = await ipc.invoke<number>("granted_file_size", { path });
  const each = async (from: number, to: number, take: (b: Uint8Array<ArrayBuffer>) => void): Promise<void> => {
    for (let offset = from; offset < to; ) {
      const part = new Uint8Array(await ipc.invoke<ArrayBuffer>("read_granted_file", { path, offset, len: Math.min(READ_CHUNK, to - offset) }));
      if (part.length === 0) return;
      take(part);
      offset += part.length;
    }
  };
  return {
    size,
    async bytes(from, to) {
      const out = new Uint8Array(to - from);
      let at = 0;
      await each(from, to, (p) => { out.set(p, at); at += p.length; });
      return out.subarray(0, at);
    },
    // Chaque tranche devient un Blob : la page n'en tient jamais qu'une.
    async blob(from, to) {
      const parts: Blob[] = [];
      await each(from, to, (p) => void parts.push(new Blob([p])));
      return new Blob(parts);
    },
  };
}

/** Fichier accordé par la coque : lu par `read_granted_file`, par morceaux (jamais par `plugin-fs`). */
export function grantedFile(ipc: TauriIpc, path: string, size: number): DroppedFile {
  return {
    name: baseName(path),
    size,
    mime: "",
    path,
    async head(n: number) {
      return new Uint8Array(await ipc.invoke<ArrayBuffer>("read_granted_file", { path, offset: 0, len: n }));
    },
    async blob() {
      const parts: Uint8Array<ArrayBuffer>[] = [];
      let offset = 0;
      for (;;) {
        const chunk = new Uint8Array(await ipc.invoke<ArrayBuffer>("read_granted_file", { path, offset, len: READ_CHUNK }));
        parts.push(chunk);
        offset += chunk.byteLength;
        if (chunk.byteLength < READ_CHUNK) break;
      }
      return new Blob(parts);
    },
  };
}

async function filesOf(ipc: TauriIpc, paths: readonly string[], openedBySystem: boolean): Promise<DroppedFile[]> {
  return Promise.all(
    paths.map(async (p) => {
      const f = grantedFile(ipc, p, await ipc.invoke<number>("granted_file_size", { path: p }));
      return openedBySystem ? { ...f, openedBySystem } : f;
    }),
  );
}

export async function launchFiles(ipc: TauriIpc): Promise<DroppedFile[]> {
  return filesOf(ipc, await ipc.invoke<string[]>("launch_files"), true);
}
export const onQuitRequested = (ipc: TauriIpc, cb: () => void): Promise<() => void> => ipc.listen(QUIT_EVENT, () => cb());
/** T35 : lien d'élément ouvert par la coque ; schéma contrôlé dans `roomboard_shell::links`, ouverture par la crate `open`. */
export const openLink = (ipc: TauriIpc, url: string): Promise<void> => ipc.invoke<void>("open_link", { url });

/** OS76 : `Z:\\…` et `\\\\?\\UNC\\…` d'un même fichier ne se reconnaissent pas au texte : la coque compare. */
export const sameFile = (ipc: TauriIpc, a: string, b: string): Promise<boolean> => ipc.invoke<boolean>("same_file", { a, b });
/** C14 : accorde le fichier média choisi, rend son empreinte SHA-256 ; la coque ajoute le chemin à la portée du protocole d'assets. */
export const linkMedia = (ipc: TauriIpc, path: string): Promise<string> => ipc.invoke<string>("link_media", { path });
/** C14 : revérifie un média lié à l'ouverture (taille) et le ré-accorde ; false : introuvable. OS9 (H11) : « server » : il
 *  est sur un serveur qu'aucun geste n'a joint, rien n'a été ouvert ; `confirmed` : l'utilisateur a dit oui. */
export async function relinkMedia(ipc: TauriIpc, path: string, size: number, doc: string | null, confirmed: boolean): Promise<boolean | "server"> {
  try {
    return await ipc.invoke<boolean>("relink_media", { path, size, doc, confirmed });
  } catch (e) {
    if (e === "server") return e;
    throw e;
  }
}

/** C16 (O24) : vrai si la coque a trouvé LibreOffice ou Microsoft Office au lancement ; appel en échec : faux. */
export async function officeConverter(ipc: TauriIpc): Promise<boolean> {
  try {
    return (await ipc.invoke<boolean>("office_converter")) === true;
  } catch {
    return false;
  }
}

/** C16 (O35) : conversion par la coque ; le PDF accordé est lu par morceaux (`read_granted_file`), puis
 *  `release_conversion` retire l'accord et le dossier, que la lecture réussisse ou non. Rejet de la coque (chaîne) :
 *  `OfficeConvertError(code)`. */
export async function convertOffice(ipc: TauriIpc, path: string, word = false): Promise<Blob> {
  type Converted = { readonly id: string; readonly pdf: string; readonly size: number };
  let converted: Converted;
  try {
    converted = await ipc.invoke<Converted>("convert_office", word ? { path, word } : { path });
  } catch (e) {
    throw new OfficeConvertError(typeof e === "string" ? e : "failed");
  }
  try {
    return await grantedFile(ipc, converted.pdf, converted.size).blob();
  } finally {
    await ipc.invoke<void>("release_conversion", { id: converted.id }).catch(() => undefined);
  }
}

/** C16 (O20) : l'original en corps brut, le nom dans l'en-tête ; la coque l'écrit, le contrôle et l'ouvre.
 *  `word` (OS14) : accord de l'utilisateur ; sans lui, rejet `word-consent` pour un fichier que Word lirait sans coupure. */
export async function openOriginal(ipc: TauriIpc, name: string, blob: Blob, word = false): Promise<void> {
  const headers = { [NAME_HEADER]: encodeURIComponent(name), ...(word ? { "x-roomboard-word": "1" } : {}) };
  await ipc.invoke<string>("open_original", new Uint8Array(await blob.arrayBuffer()), { headers });
}

/** C16 (O22) : la coque accorde sa copie `id` et émet un dépôt ; aucun chemin ne part de la page. */
export const reimportOriginal = (ipc: TauriIpc, id: string): Promise<void> => ipc.invoke<void>("reimport_original", { id });

/** C16 (O21) : abonnement à « original modifié » ; le désabonnement attend la fin de `listen` s'il le faut. */
export function onOriginalChanged(ipc: TauriIpc, cb: (e: OriginalChange) => void): () => void {
  let stop: (() => void) | null = null;
  let stopped = false;
  ipc
    .listen<OriginalChange>(ORIGINAL_CHANGED_EVENT, (e) => cb({ id: e.payload.id, name: e.payload.name }))
    .then(
      (s) => {
        if (stopped) s();
        else stop = s;
      },
      (err: unknown) => console.warn("RoomBoard : écoute des originaux indisponible", err),
    );
  return () => {
    stopped = true;
    stop?.();
  };
}
export const quitApp = (ipc: TauriIpc): Promise<void> => ipc.invoke<void>("quit_app");

export interface TauriFileHost extends FileHost {
  /** Se résout quand l'écoute de DROPPED_EVENT posée par le dernier `onDrop` est en place (immédiat si ipc null). */
  dropListening(): Promise<void>;
}

export function createTauriHost(
  dialog: TauriDialog,
  fs: TauriFs,
  ipc: TauriIpc | null = null,
  dpr: () => number = () => 1,
): TauriFileHost {
  // `ipc.listen` rend une promesse : tant qu'elle n'est pas tenue, un évènement émis par la coque se perd (écart T87).
  let lastSub: Promise<() => void> | null = null;
  return {
    kind: "tauri",
    dropListening: () => (lastSub ?? Promise.resolve()).then(() => undefined),
    onDrop(handler: DropHandler): () => void {
      if (ipc === null) return () => undefined;
      const sub = ipc.listen<DropPayload>(DROPPED_EVENT, (e) => {
        const { paths, position, opened } = e.payload;
        filesOf(ipc, paths, opened === true).then(
          (files) => {
            if (files.length > 0) handler(files, position && { x: position.x / dpr(), y: position.y / dpr() });
          },
          (err: unknown) => {
            console.warn("RoomBoard : dépôt dans la coque abandonné", err);
          },
        );
      });
      lastSub = sub;
      return () => {
        void sub.then((un) => {
          un();
        });
      };
    },
    async open(): Promise<OpenedFile | null> {
      const path = await dialog.open({ multiple: false, directory: false, filters: [FILE_FILTER] });
      if (path === null) return null;
      const bytes = await fs.readFile(path);
      const name = baseName(path);
      return { name, bytes, target: { kind: "tauri", name, path } };
    },
    async pick(): Promise<DroppedFile[]> {
      const paths = await dialog.openMany({ filters: [IMPORT_FILTER] });
      // Portée donnée par la boîte, comme Ouvrir (HR9) : fichier lu en une fois par plugin-fs.
      return Promise.all(
        paths.map(async (path) => {
          const bytes = await fs.readFile(path);
          return { name: baseName(path), size: bytes.byteLength, mime: "", path, head: async (n: number) => bytes.slice(0, n), blob: async () => new Blob([bytes.slice()]) };
        }),
      );
    },
    async save(encode: (target: SaveTarget) => Promise<Uint8Array>, target: SaveTarget): Promise<SaveTarget | null> {
      let path = target.kind === "tauri" ? target.path : null;
      if (path === null) {
        path = await dialog.save({ defaultPath: ensureExtension(target.name), filters: [FILE_FILTER] });
        if (path === null) return null;
      }
      const chosen: SaveTarget = { kind: "tauri", name: baseName(path), path };
      await fs.writeFile(path, await encode(chosen));
      return chosen;
    },
  };
}

/** `window.confirm` de la page, lu au dernier moment (absent hors navigateur). */
const pageConfirm = (message: string): boolean => globalThis.confirm(message);

/** `openUrl` (T18, T35) : commande `open_link` de la coque (`openLink`), schéma recontrôlé en Rust (`roomboard_shell::links`). */
export function createTauriShell(
  dialog: TauriDialog,
  win: TauriWindow,
  confirmPage: (message: string) => boolean = pageConfirm,
  openUrl?: (url: string) => Promise<unknown>,
): ShellPort {
  /** `ask` et `message` passent par la même commande native : si l'une échoue, l'autre aussi. On se replie sur la boîte de
   *  la page ; si elle échoue à son tour, on garde le document et la fenêtre reste ouverte. */
  const askClose = async (message: string): Promise<boolean> => {
    try {
      return await dialog.ask(message, { title: APP_TITLE, kind: "warning" });
    } catch {
      try {
        return confirmPage(message);
      } catch {
        return false;
      }
    }
  };
  return {
    openLink(url) {
      if (validLink(url)) {
        // T39 : l'échec de la commande est signalé par le message de la coque, jamais avalé.
        void openUrl?.(url).catch(() => dialog.message(LINK_OPEN_FAILED, { title: APP_TITLE, kind: "error" }).catch(() => undefined));
      }
    },
    confirm: (message) => dialog.ask(message, { title: APP_TITLE, kind: "warning" }),
    notify: (message, kind = "error") => dialog.message(message, { title: APP_TITLE, kind }),
    guardClose(isDirty, message, divert, writing, settle) {
      let stop: (() => void) | null = null;
      let stopped = false;
      const written = createWriteWait(askClose);
      void win
        .onCloseRequested(async (e) => {
          if (divert?.() === true) {
            e.preventDefault();
            return;
          }
          const end = await written.end(writing?.() ?? null);
          if (end === "stay") e.preventDefault();
          if (end !== "written") return;
          // OT34 : `settle` ne demande rien sans changement, mais attend le retrait des copies de reprise.
          if (settle === undefined && !isDirty()) return;
          if (!(await (settle === undefined ? askClose(message) : settle()))) e.preventDefault();
        })
        .then((un) => {
          if (stopped) un();
          else stop = un;
        });
      return () => {
        stopped = true;
        stop?.();
      };
    },
    setTitle(title) {
      void win.setTitle(title).catch(() => undefined);
    },
  };
}

/** Ports réels de la coque (imports dynamiques : absents du bundle du navigateur). Prouvé par l'essai T78. */
export async function loadTauriPorts(): Promise<{
  dialog: TauriDialog;
  fs: TauriFs;
  win: TauriWindow;
  ipc: TauriIpc;
  assetUrl: (path: string) => string;
  dirFs: TauriDirFs;
  pickFolder(defaultPath: string | null): Promise<string | null>;
  documentDir(): Promise<string>;
}> {
  const [d, f, w, core, ev, path] = await Promise.all([
    import("@tauri-apps/plugin-dialog"),
    import("@tauri-apps/plugin-fs"),
    import("@tauri-apps/api/window"),
    import("@tauri-apps/api/core"),
    import("@tauri-apps/api/event"),
    import("@tauri-apps/api/path"),
  ]);
  const current = w.getCurrentWindow();
  const filters = (list: readonly DialogFilter[]) => list.map((x) => ({ name: x.name, extensions: [...x.extensions] }));
  return {
    dialog: {
      open: async (o) => {
        const r = await d.open({ multiple: false, directory: false, filters: filters(o.filters) });
        return typeof r === "string" ? r : null;
      },
      openMany: async (o) => (await d.open({ multiple: true, directory: false, filters: filters(o.filters) })) ?? [],
      save: (o) => d.save({ defaultPath: o.defaultPath, filters: filters(o.filters) }),
      ask: (m, o) => d.ask(m, { title: o.title, kind: o.kind }),
      message: async (m, o) => {
        await d.message(m, { title: o.title, kind: o.kind });
      },
    },
    fs: {
      readFile: (p) => f.readFile(p),
      writeFile: (p, data) => writeByShell((cmd, args, options) => core.invoke(cmd, args, options === undefined ? undefined : { headers: { ...options.headers } }), p, data),
    },
    win: {
      onCloseRequested: (h) => current.onCloseRequested(h),
      setTitle: (t) => current.setTitle(t),
      setFullscreen: (on) => current.setFullscreen(on),
      isFullscreen: () => current.isFullscreen(),
      onResized: (cb) => current.onResized(() => cb()),
    },
    ipc: {
      invoke: (cmd, args, options) => core.invoke(cmd, args, options === undefined ? undefined : { headers: { ...options.headers } }),
      listen: (event, cb) => ev.listen(event, cb),
      emitTo: (target, event, payload) => ev.emitTo(target, event, payload),
    },
    assetUrl: (p) => core.convertFileSrc(p),
    dirFs: {
      readDir: async (p) => (await f.readDir(p)).map((e) => ({ name: e.name, isDirectory: e.isDirectory })),
      mkdir: (p, o) => f.mkdir(p, o),
      remove: (p, o) => f.remove(p, o),
    },
    // Le dossier choisi entre dans la portée fs, récursif (plugin dialog 2.8.4, `commands.rs:163-180`).
    pickFolder: async (defaultPath) => {
      const r = await d.open({ directory: true, recursive: true, multiple: false, ...(defaultPath !== null ? { defaultPath } : {}) });
      return typeof r === "string" ? r : null;
    },
    documentDir: () => path.documentDir(),
  };
}
