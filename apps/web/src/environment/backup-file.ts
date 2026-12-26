/**
 * Une sauvegarde `.rbbackup` (OU3) : le conteneur RoomBoard (ZIP sans compression, `manifest.json` au format « roomboard »,
 * `kind: "environment"`), avec dedans les fichiers que l'application connaît déjà : `.rbprofile`, `.rbitem`, fonds, dés, et les
 * tableaux et exports joints par l'enseignant. Écrite et lue par tranches, jamais tout en mémoire.
 * Lue, elle est un lieu de l'environnement (`list`, `read`) dont rien n'est sûr : chemins, tailles et contenus sont contrôlés.
 */
import { folderNameOf } from "../app/library";
import { textTooDeep } from "../json-depth";
import { BACKUP_EXTENSION } from "../platform/files";
import { safeLibraryPath } from "../platform/library-files";
import { openZipStored, zipWriter, ZIP_DAMAGED, ZIP_TOO_LARGE, type ByteSource, type StoredZip } from "../platform/zip-stored";
import { allowedEnd, checked, jsonBlob } from "./content";
import { elementKey, type EnvElement, type EnvFile, type EnvironmentPlace, type EnvKind } from "./place";

export { BACKUP_EXTENSION };
// vocabulaire : type technique, jamais montré
export const BACKUP_MIME = "application/x-roomboard-backup";
export const BACKUP_VERSION = 1;
export const NOT_A_BACKUP = "Ce fichier n'est pas une sauvegarde de RoomBoard.";
export const BACKUP_DAMAGED = "Cette sauvegarde est abîmée ou incomplète. Rien n'a changé sur cet ordinateur.";
export const BACKUP_NEWER = "Cette sauvegarde vient d'une version plus récente de RoomBoard. Mettez RoomBoard à jour, puis réessayez.";
export const UNSAFE_BACKUP = "Cette sauvegarde n'est pas sûre : elle vise un dossier hors de RoomBoard. Rien n'a changé sur cet ordinateur.";
export const BACKUP_TOO_BIG = "La sauvegarde dépasserait 4 Go. Joignez moins de fichiers.";
/** Fichiers que l'enseignant peut joindre : ses tableaux et ce que RoomBoard exporte. Jamais un programme. */
// vocabulaire : fins de noms de fichiers, jamais montrées
export const JOINED_EXTENSIONS: readonly string[] = [".roomboard", ".rbitem", ".rbpack", ".rbprofile", ".pdf", ".png", ".iwb", ".ubz", ".webm"];

// vocabulaire : nom de fichier, jamais montré
const MANIFEST = "manifest.json";
const DIRS: Readonly<Record<EnvKind, string>> = { settings: "reglages", profile: "profils", resource: "ressources", background: "fonds", die: "des" };
const JOINED_DIR = "fichiers";
const MANIFEST_MAX = 32 * 1024 * 1024;
const ID_MAX = 400;

export interface JoinedFile {
  readonly name: string;
  readonly data: Blob;
}
export interface Backup extends Pick<EnvironmentPlace, "list" | "read"> {
  readonly created: string;
  readonly appVersion: string;
  /** Octets de tout le contenu, pour l'avancement. */
  readonly size: number;
  sizeOf(e: EnvElement): number;
  /** Fichiers contrôlés ; null : contenu refusé, à ne jamais écrire. `onBytes` : octets lus. */
  examine(e: EnvElement, onBytes?: (n: number) => void): Promise<readonly EnvFile[] | null>;
  readonly files: readonly { readonly name: string; readonly size: number }[];
  file(name: string, onBytes?: (n: number) => void): Promise<Blob>;
}

/** « a.pdf », puis « a (2).pdf ». */
function freeName(name: string, taken: Set<string>): string {
  const dot = name.lastIndexOf(".");
  for (let n = 1; ; n++) {
    const candidate = n === 1 ? name : `${name.slice(0, dot)} (${n})${name.slice(dot)}`;
    if (taken.has(candidate.toLowerCase())) continue;
    taken.add(candidate.toLowerCase());
    return candidate;
  }
}
export const isJoinable = (name: string): boolean => JOINED_EXTENSIONS.some((e) => name.toLowerCase().endsWith(e));

/** `skipped` : éléments que ce poste ne sait plus lire, laissés de côté. */
export async function writeBackup(
  from: Pick<EnvironmentPlace, "read">,
  elements: readonly EnvElement[],
  joined: readonly JoinedFile[],
  meta: { readonly appVersion: string; readonly now: string },
  onStep: (done: number, total: number) => void = () => undefined,
): Promise<{ readonly blob: Blob; readonly skipped: readonly EnvElement[] }> {
  const zip = zipWriter();
  const taken = new Set<string>();
  const skipped: EnvElement[] = [];
  const items: unknown[] = [];
  const files: unknown[] = [];
  const total = elements.length + joined.length;
  let done = 0;
  try {
    for (const e of elements) {
      const read = await from.read(e).catch(() => null);
      if (read === null) skipped.push(e);
      else {
        const base = `${DIRS[e.kind]}/${e.kind === "resource" ? e.id : folderNameOf(e.id)}`;
        const listed: unknown[] = [];
        for (const f of read) {
          const path = freeName(`${base}${f.suffix}`, taken);
          await zip.add(path, f.data);
          listed.push({ suffix: f.suffix, path });
        }
        items.push({ ...e, files: listed });
      }
      onStep(++done, total);
    }
    for (const f of joined) {
      const path = freeName(`${JOINED_DIR}/${folderNameOf(f.name)}`, taken);
      await zip.add(path, f.data);
      files.push({ name: path.slice(JOINED_DIR.length + 1), path });
      onStep(++done, total);
    }
    // `schema` et `modified` : le cœur, à qui l'on donnerait ce fichier, lit jusqu'au `kind` et le refuse avec son message.
    await zip.add(MANIFEST, jsonBlob({ format: "roomboard", formatVersion: BACKUP_VERSION, schema: 1, kind: "environment", appVersion: meta.appVersion, created: meta.now, modified: meta.now, items, files }, 2));
  } catch (e) {
    throw e instanceof Error && e.message === ZIP_TOO_LARGE ? new Error(BACKUP_TOO_BIG, { cause: e }) : e;
  }
  return { blob: zip.finish(BACKUP_MIME), skipped };
}

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
const damaged = (e?: unknown): Error => new Error(BACKUP_DAMAGED, { cause: e });
/** Un contenu abîmé a son message ; une clé USB retirée garde le sien. */
const said = (e: unknown): unknown => (e instanceof Error && e.message === ZIP_DAMAGED ? damaged(e) : e);

function safeId(kind: EnvKind, id: string): string {
  try {
    if (id === "" || id.length > ID_MAX) throw new Error(UNSAFE_BACKUP);
    if (kind === "profile" || kind === "settings") return id;
    if (kind === "die" ? !/^[\w-]+$/.test(id) : kind === "background" && id.includes("/")) throw new Error(UNSAFE_BACKUP);
    // Un nom permis sur un poste peut ne pas l'être sur un autre (« ? » sous Windows).
    return safeLibraryPath(id).split("/").map(folderNameOf).join("/");
  } catch (e) {
    throw new Error(UNSAFE_BACKUP, { cause: e });
  }
}

export async function openBackup(src: ByteSource): Promise<Backup> {
  const head = await src.bytes(0, Math.min(4, src.size));
  if (head[0] !== 0x50 || head[1] !== 0x4b) throw new Error(NOT_A_BACKUP);
  let zip: StoredZip;
  try {
    zip = await openZipStored(src);
  } catch (e) {
    throw said(e);
  }
  const sizes = new Map(zip.entries.map((e) => [e.path, e.size]));
  const listed = sizes.get(MANIFEST);
  if (listed === undefined) throw new Error(NOT_A_BACKUP);
  if (listed > MANIFEST_MAX) throw damaged();
  let m: unknown;
  try {
    const text = await (await zip.read(MANIFEST)).text();
    if (textTooDeep(text)) throw damaged();
    m = JSON.parse(text);
  } catch (e) {
    throw damaged(e);
  }
  if (!isRecord(m) || m["format"] !== "roomboard" || m["kind"] !== "environment") throw new Error(NOT_A_BACKUP);
  if (typeof m["formatVersion"] !== "number" || !Array.isArray(m["items"]) || !Array.isArray(m["files"])) throw damaged();
  if (m["formatVersion"] > BACKUP_VERSION) throw new Error(BACKUP_NEWER);

  const used = new Set<string>();
  /** Chaque octet du fichier sert une seule fois. */
  const claim = (path: unknown): string => {
    if (typeof path !== "string" || !sizes.has(path) || path === MANIFEST || used.has(path)) throw damaged();
    used.add(path);
    return path;
  };
  const elements = new Map<string, { readonly element: EnvElement; readonly paths: ReadonlyMap<string, string> }>();
  for (const x of m["items"] as unknown[]) {
    if (!isRecord(x) || typeof x["kind"] !== "string" || !Object.hasOwn(DIRS, x["kind"]) || typeof x["id"] !== "string" || !Array.isArray(x["files"])) throw damaged();
    const kind = x["kind"] as EnvKind;
    const id = safeId(kind, x["id"]);
    const name = typeof x["name"] === "string" && x["name"].trim() !== "" ? x["name"].slice(0, 200) : id;
    const paths = new Map<string, string>();
    for (const f of x["files"] as unknown[]) {
      if (!isRecord(f) || typeof f["suffix"] !== "string" || !allowedEnd(kind, f["suffix"]) || paths.has(f["suffix"])) throw damaged();
      paths.set(f["suffix"], claim(f["path"]));
    }
    const element: EnvElement = { kind, id, name };
    if (paths.size === 0 || elements.has(elementKey(element))) throw damaged();
    elements.set(elementKey(element), { element, paths });
  }
  const joined = new Map<string, string>();
  const names = new Set<string>();
  for (const f of m["files"] as unknown[]) {
    if (!isRecord(f) || typeof f["name"] !== "string") throw damaged();
    const path = claim(f["path"]);
    if (isJoinable(f["name"])) joined.set(freeName(folderNameOf(f["name"].slice(-80)), names), path);
  }
  const at = (e: EnvElement): ReadonlyMap<string, string> => {
    const found = elements.get(elementKey(e));
    if (found === undefined) throw damaged();
    return found.paths;
  };
  const content = async (path: string, onBytes?: (n: number) => void): Promise<Blob> => {
    try {
      return await zip.read(path, onBytes);
    } catch (e) {
      throw said(e);
    }
  };
  const examine: Backup["examine"] = async (e, onBytes) => {
    const files: EnvFile[] = [];
    for (const [suffix, path] of at(e)) files.push({ suffix, data: await content(path, onBytes) });
    return checked(e, files);
  };
  return {
    created: typeof m["created"] === "string" ? m["created"] : "",
    appVersion: typeof m["appVersion"] === "string" ? m["appVersion"].slice(0, 40) : "",
    size: [...used].reduce((n, p) => n + sizes.get(p)!, 0),
    list: async () => [...elements.values()].map((x) => x.element),
    sizeOf: (e) => [...at(e).values()].reduce((n, p) => n + sizes.get(p)!, 0),
    examine,
    async read(e) {
      const files = await examine(e);
      if (files === null) throw damaged();
      return files;
    },
    files: [...joined].map(([name, path]) => ({ name, size: sizes.get(path)! })),
    file(name, onBytes) {
      const path = joined.get(name);
      if (path === undefined) return Promise.reject(damaged());
      return content(path, onBytes);
    },
  };
}
