/**
 * La connexion d'un poste (OU4) : accord, mise de côté, synchronisation, départ. Ce que le poste avait avant la connexion est
 * copié avant tout changement, et revient tel quel à la déconnexion. Tout pas coupé se termine au lancement suivant.
 */
import { SHARED_FOLDER_KEY } from "../app/library";
import { webCryptoHasher } from "../core/asset-store";
import { DIE_FILE } from "../app/my-dice";
import { createDevicePlace, type DeviceParts } from "../environment/device-place";
import { SAVED_SETTINGS } from "../environment/inventory";
import { islandKey } from "../device-settings";
import { sameName, type EnvElement } from "../environment/place";
import { RESTORE_KEY } from "../environment/restore";
import { safeLibraryPath } from "../platform/library-files";
import { BACKUP_KEY, createProfileStore, PROFILES_KEY } from "../profile-store";
import { CloudError, type CloudPort } from "./port";
import { localElements, resolvePending, syncOnce, waiting, type Bases, type Pending, type SyncReport } from "./sync";

export const CLOUD_KEY = "roomboard.nuage";
export type JoinMode = "mine" | "fresh";
export interface CloudState {
  readonly phase: "consent" | "joining" | "on" | "leaving";
  readonly email: string;
  readonly mode?: JoinMode;
  readonly bases: Bases;
  /**
   * Départ en cours. Dès que les clés d'avant sont remises (`keysBack`), la reprise ne fait que ce qui manque : retirer
   * `remove`, écrire `write` (rangs dans la copie), ôter les dossiers `folders`. Un collègue a pu travailler depuis.
   */
  readonly remove?: readonly Target[];
  readonly write?: readonly number[];
  readonly folders?: readonly string[];
  readonly keysBack?: true;
}
type Root = keyof DeviceParts["roots"];
const ROOTS: readonly Root[] = ["resource", "background", "die"];
/** Un fichier à retirer, et le nom que l'enseignant lui connaît. */
interface Target {
  readonly root: Root;
  readonly path: string;
  readonly name: string;
}
const at = (f: { readonly root: Root; readonly path: string }): string => `${f.root}/${f.path}`;
/** Le poste avant la connexion. */
export interface Snapshot {
  /** Valeurs brutes : profils (même illisibles) et réglages, à l'octet près. */
  readonly keys: readonly (readonly [string, string | null])[];
  /** Les éléments lisibles : ceux qu'un poste partagé met de côté. */
  readonly elements: readonly EnvElement[];
  /** Chaque fichier de la bibliothèque, tel quel ; `data` nul : illisible (tenu), jamais retiré ni réécrit. */
  readonly files: readonly { readonly root: Root; readonly path: string; readonly data: Blob | null }[];
  readonly folders: readonly string[];
  /** Les noms refusés déjà là : ils ne sont pas à l'enseignant. */
  readonly unusable: readonly string[];
  /** Copies de reprise déjà là : elles ne sont pas à l'enseignant. */
  readonly copies: readonly string[];
}
export interface SnapshotStore {
  load(): Promise<Snapshot | null>;
  save(s: Snapshot): Promise<void>;
  clear(): Promise<void>;
}
export function memorySnapshots(): SnapshotStore {
  let held: Snapshot | null = null;
  return { load: async () => held, save: async (s) => void (held = s), clear: async () => void (held = null) };
}

export const OTHER_ACCOUNT = (email: string): string =>
  `Ce poste est connecté à ${email}. Déconnectez-vous d'abord : les environnements de deux comptes ne se mélangent pas.`;
export const LEFT_BEHIND = (names: readonly string[]): string =>
  `RoomBoard n'a pas pu retirer ou remettre sur cet ordinateur : ${names.join(", ")}. Fermez les programmes qui les utilisent, puis relancez RoomBoard.`;
export const UNREADABLE_BEFORE = (files: readonly string[]): string =>
  `RoomBoard ne peut pas lire : ${files.join(", ")}. Il ne pourrait pas les remettre à la déconnexion. Fermez les programmes qui les utilisent, puis réessayez.`;
export const HELD_BEFORE = (names: readonly string[]): string =>
  `RoomBoard ne peut pas mettre de côté : ${names.join(", ")}. Rien n'a changé ni été envoyé. Fermez les programmes qui les utilisent, puis réessayez.`;
export const RESTORE_PENDING = "Une restauration n'est pas terminée : relancez RoomBoard, puis réessayez.";
export const BROKEN_PROFILES = "La liste des profils de cet ordinateur est illisible : rien n'est synchronisé.";
const isList = (raw: string | null): boolean => {
  try {
    return raw === null || Array.isArray(JSON.parse(raw));
  } catch {
    return false;
  }
};
export const BAD_NAMES = (files: readonly string[]): string =>
  `Vous êtes déconnecté, mais RoomBoard ne peut pas retirer ces fichiers à cause de leur nom : ${files.join(", ")}. Supprimez-les vous-même.`;
/** Un nom que la bibliothèque refuse (« : » d'un Finder) : ni lu, ni écrit, ni retiré. */
const usable = (path: string): boolean => {
  try {
    return safeLibraryPath(path) !== "";
  } catch {
    return false;
  }
};
export interface SessionDeps {
  readonly device: DeviceParts;
  readonly port: CloudPort;
  readonly snapshots: SnapshotStore;
  now(): Date;
  /** Attend que l'écran soit au repos. */
  idle?(): Promise<void>;
  /** Le poste vient d'être écrit par la synchronisation. */
  applied?(): Promise<void>;
}
export interface CloudSession {
  state(): CloudState | null;
  connect(): Promise<void>;
  consent(mode: JoinMode, copies?: readonly string[]): Promise<void>;
  /** Copies de reprise d'avant la connexion. */
  copiesBefore(): Promise<readonly string[]>;
  /** Sans accord ou hors connexion : rien. Un seul passage à la fois. */
  sync(): Promise<SyncReport>;
  waiting(): Promise<string[]>;
  resolve(p: Pending, choice: "delete" | "keep"): Promise<void>;
  /** Retire du poste tout ce qui est à l'enseignant ; `revoked` false : Google n'a pas confirmé. */
  leave(): Promise<{ readonly revoked: boolean }>;
  /** Au lancement : termine une connexion ou une déconnexion coupée ; vrai : le poste a changé. */
  resume(): Promise<boolean>;
}

const RAW_KEYS: readonly string[] = [PROFILES_KEY, SHARED_FOLDER_KEY, ...SAVED_SETTINGS, ...Array.from({ length: 10 }, (_, n) => (n === 0 ? BACKUP_KEY : `${BACKUP_KEY}-${n + 1}`))];
const IDLE_REPORT: SyncReport = { pending: [], notes: [] };
class Stopped extends Error {}

export function createCloudSession(d: SessionDeps): CloudSession {
  const kv = d.device.kv;
  const place = createDevicePlace(d.device);
  const state = (): CloudState | null => {
    try {
      return JSON.parse(kv.getItem(CLOUD_KEY) ?? "null") as CloudState | null;
    } catch {
      return null;
    }
  };
  const keep = (s: CloudState): void => kv.setItem(CLOUD_KEY, JSON.stringify(s));
  let running: Promise<unknown> | null = null;
  let syncing: Promise<SyncReport> | null = null;
  let stopping = false;

  const allPaths = async (root: Root): Promise<readonly { readonly path: string; readonly dir: boolean }[]> => d.device.roots[root].list();
  const folders = async (): Promise<string[]> => (await allPaths("resource")).filter((p) => p.dir && usable(p.path)).map((p) => p.path);
  const inFiles = (e: EnvElement): boolean => e.kind !== "profile" && e.kind !== "settings" && e.unreadable === undefined;
  async function paths(): Promise<{ readonly root: Root; readonly path: string }[]> {
    const out = [];
    for (const root of ROOTS) for (const p of await allPaths(root)) if (!p.dir && usable(p.path)) out.push({ root, path: p.path });
    return out;
  }

  async function unusable(): Promise<string[]> {
    const out = [];
    for (const root of ROOTS) for (const p of await allPaths(root)) if (!usable(p.path)) out.push(p.path);
    return out;
  }
  /** Les fichiers venus ou changés depuis la connexion qu'aucun élément envoyé ne porte : un départ les perdrait. */
  async function strays(): Promise<string[]> {
    const before = await d.snapshots.load();
    if (before === null) return [];
    const theirs = new Map(before.files.map((f) => [at(f), f]));
    const sent = new Set<string>();
    const dice = new Set<string>();
    for (const l of (await localElements(place)).values()) {
      if (l.files === null) continue;
      if (l.element.kind === "die") dice.add(l.element.id);
      else for (const f of l.files) sent.add(`${l.element.kind}/${l.element.id}${f.suffix}`);
    }
    const carried = (f: { readonly root: Root; readonly path: string }): boolean => sent.has(at(f)) || (f.root === "die" && dice.has(DIE_FILE.exec(f.path)?.[1] ?? ""));
    const out = [];
    for (const f of await paths()) {
      if (carried(f)) continue;
      const old = theirs.get(at(f));
      // Jamais lu avant : jamais réécrit, rien à perdre.
      if (old !== undefined && (old.data === null || (await same(old.data, await d.device.roots[f.root].read(f.path).catch(() => null))))) continue;
      out.push(f.path);
    }
    return out;
  }

  const same = async (a: Blob, b: Blob | null): Promise<boolean> => b !== null && a.size === b.size && (await webCryptoHasher(a)) === (await webCryptoHasher(b));
  // Une relecture qui échoue (dossier partagé injoignable) ne doit pas arrêter le passage.
  const applied = async (): Promise<void> => void (await d.applied?.().catch(() => undefined));
  async function capture(copies: readonly string[]): Promise<Snapshot> {
    const files = [];
    for (const f of await paths()) files.push({ ...f, data: await d.device.roots[f.root].read(f.path).catch(() => null) });
    const elements = (await place.list()).filter(inFiles);
    return { keys: RAW_KEYS.map((k) => [k, kv.getItem(k)] as const), elements, files, folders: await folders(), unusable: await unusable(), copies };
  }
  const put = (k: string, v: string | null): void => (v === null ? kv.removeItem(k) : kv.setItem(k, v));
  async function join(s: CloudState): Promise<void> {
    const before = await d.snapshots.load();
    if (s.mode === "fresh" && before !== null) {
      for (const e of before.elements) await place.remove(e);
      // Un élément encore là partirait dans le Drive de l'enseignant : tout revient, et rien n'est accordé.
      const left = new Set((await place.list()).filter(inFiles).map((e) => `${e.kind}/${e.id}`));
      const held = before.elements.filter((e) => left.has(`${e.kind}/${e.id}`));
      if (held.length > 0) {
        const present = new Set((await paths()).map(at));
        const missing: number[] = [];
        for (const [i, f] of before.files.entries())
          if (f.data !== null && !present.has(at(f))) await d.device.roots[f.root].write(f.path, f.data).catch(() => void missing.push(i));
        if (missing.length > 0) {
          // La reprise d'un départ ne réécrit que ces fichiers : rien de plus n'est retiré.
          keep({ phase: "leaving", email: s.email, bases: {}, keysBack: true, remove: [], folders: [], write: missing });
          throw new Error(LEFT_BEHIND(held.map((e) => e.name)));
        }
        keep({ phase: "consent", email: s.email, bases: {} });
        await d.snapshots.clear();
        throw new Error(HELD_BEFORE(held.map((e) => e.name)));
      }
      for (const [k] of before.keys) kv.removeItem(k);
    }
    keep({ ...s, phase: "on" });
  }
  /**
   * D'abord les profils et les réglages d'avant, puis les fichiers : ce qui peut partir part, ce qui peut revenir revient.
   * Tout se compte en fichiers, pas en éléments : une vignette seule, un fond à moitié écrit n'échappent pas. Ce que le
   * système retient est noté, et la reprise ne fait que cela.
   */
  async function wipe(): Promise<void> {
    const s = state();
    const before = await d.snapshots.load();
    // Sans copie (stockage vidé), rien du poste n'a été mis de côté : on n'efface pas à l'aveugle.
    if (s !== null && before !== null) {
      const { roots } = d.device;
      const theirs = new Set(before.files.map(at));
      const elements = [...before.elements, ...(await place.list().catch(() => []))];
      const nameOf = (path: string): string => elements.find((e) => path.startsWith(`${e.id}.`))?.name ?? path;
      const targets = s.remove ?? (await paths()).filter((f) => !theirs.has(at(f))).map((f) => ({ ...f, name: nameOf(f.path) }));
      // Les dossiers venus depuis la connexion portent les noms choisis par l'enseignant.
      const added = s.folders ?? (await folders()).filter((f) => !before.folders.includes(f));
      const todo = s.write ?? before.files.flatMap((f, i) => (f.data === null ? [] : [i]));
      const note = (more: Partial<CloudState>): void => keep({ ...s, remove: targets, folders: added, write: todo, ...more });
      if (s.keysBack !== true) {
        note({});
        // La place des barres porte les noms de ses profils ; une restauration lancée depuis la connexion est à lui.
        const old = before.keys.find(([k]) => k === PROFILES_KEY)?.[1] ?? null;
        const had = createProfileStore({ getItem: (k) => (k === PROFILES_KEY ? old : null), setItem: () => undefined, removeItem: () => undefined }, d.device.builtins);
        const mine = createProfileStore(kv, d.device.builtins);
        for (const p of mine.list().filter((x) => !mine.isBuiltin(x.id) && had.get(x.id) === null)) for (const bar of p.toolbars) kv.removeItem(islandKey(p.id, bar.id));
        kv.removeItem(RESTORE_KEY);
        for (const [k, v] of before.keys) put(k, v);
        note({ keysBack: true });
      }
      for (const f of targets) await roots[f.root].remove(f.path).catch(() => undefined);
      const unwritten: number[] = [];
      for (const i of todo) {
        const f = before.files[i]!;
        await roots[f.root].write(f.path, f.data!).catch(async () => {
          // Tenu mais déjà tel qu'avant : rien ne manque.
          const now = await roots[f.root].read(f.path).catch(() => null);
          if (now === null || (await webCryptoHasher(now)) !== (await webCryptoHasher(f.data!))) unwritten.push(i);
        });
      }
      for (const f of before.folders) if (usable(f)) await roots.resource.mkdir(f).catch(() => undefined);
      for (const dir of [...added].sort((a, b) => b.length - a.length))
        if (!(await roots.resource.list()).some((p) => p.path.startsWith(`${dir}/`))) await roots.resource.remove(dir).catch(() => undefined);
      const present = new Set((await paths()).map(at));
      const left = targets.filter((f) => present.has(at(f)));
      // Sous Windows et macOS, ôter « alphabet » ôterait « Alphabet » : ce fichier d'avant sera réécrit ensuite.
      before.files.forEach((b, i) => {
        if (b.data !== null && !unwritten.includes(i) && left.some((l) => l.root === b.root && sameName(l.path) === sameName(b.path))) unwritten.push(i);
      });
      const listed = await roots.resource.list();
      const stuck = added.filter((dir) => listed.some((p) => p.path === dir) && !listed.some((p) => p.path.startsWith(`${dir}/`)));
      if (left.length > 0 || unwritten.length > 0 || stuck.length > 0) {
        // Un dossier encore occupé par un fichier tenu sera repris avec lui.
        note({ keysBack: true, remove: left, write: unwritten, folders: added.filter((dir) => listed.some((p) => p.path === dir)) });
        throw new Error(LEFT_BEHIND([...new Set([...left.map((f) => f.name), ...unwritten.map((i) => nameOf(before.files[i]!.path)), ...stuck])]));
      }
    }
    const bad = before === null ? [] : (await unusable()).filter((p) => !before.unusable.includes(p));
    kv.removeItem(CLOUD_KEY);
    await d.snapshots.clear();
    if (bad.length > 0) throw new Error(BAD_NAMES(bad));
  }

  /** Repos de l'écran ; la synchronisation s'arrête pour un départ, ou tant qu'une sauvegarde se restaure. */
  const idle = async (): Promise<void> => {
    await d.idle?.();
    if (stopping || kv.getItem(RESTORE_KEY) !== null) throw new Stopped();
  };
  /** Une seule tâche à la fois sur la base. */
  async function alone<T>(act: () => Promise<T>): Promise<T> {
    while (running !== null) await running.catch(() => undefined);
    const task = act();
    // Jamais de rejet sans lecteur : un passage hors ligne n'est pas une erreur de l'application.
    const settled = (): void => void (running = null);
    running = task.then(settled, settled);
    return task;
  }
  async function run(): Promise<SyncReport> {
    const s = state();
    if (s?.phase !== "on") return IDLE_REPORT;
    // Sans le dire, l'écran afficherait « À jour » alors que rien ne part.
    if (kv.getItem(RESTORE_KEY) !== null) throw new Error(RESTORE_PENDING);
    // Une liste abîmée ressemblerait à des profils tous supprimés.
    if (!isList(kv.getItem(PROFILES_KEY))) throw new Error(BROKEN_PROFILES);
    const bases: Bases = { ...s.bases };
    const save = (): void => {
      const now = state();
      if (now?.phase === "on") keep({ ...now, bases });
    };
    return syncOnce({ place, port: d.port, bases, save, idle, applied, now: d.now }).catch((e: unknown) => {
      if (e instanceof Stopped) return IDLE_REPORT;
      throw e;
    });
  }

  return {
    state,
    async connect() {
      if (state()?.phase === "leaving") await this.resume();
      const s = state();
      if (s === null) await d.snapshots.clear();
      let email: string;
      try {
        email = await d.port.connect(s?.email);
      } catch (e) {
        if (s !== null && e instanceof CloudError && e.code === "other-account") throw new Error(OTHER_ACCOUNT(s.email), { cause: e });
        throw e;
      }
      if (s === null) keep({ phase: "consent", email, bases: {} });
    },
    async consent(mode, copies = []) {
      const s = state();
      if (s?.phase !== "consent") return;
      if (kv.getItem(RESTORE_KEY) !== null) throw new Error(RESTORE_PENDING);
      const before = await capture(copies);
      // Poste partagé : on ne retire pas ce qu'on ne saurait pas remettre.
      const locked = mode === "fresh" ? before.files.filter((f) => f.data === null).map((f) => f.path) : [];
      if (locked.length > 0) throw new Error(UNREADABLE_BEFORE(locked));
      await d.snapshots.save(before);
      const next: CloudState = { ...s, phase: "joining", mode };
      keep(next);
      await join(next);
    },
    copiesBefore: async () => (await d.snapshots.load())?.copies ?? [],
    sync() {
      syncing ??= alone(run).finally(() => (syncing = null));
      return syncing;
    },
    waiting: async () => {
      const s = state();
      if (s?.phase !== "on") return [];
      const unsent = await waiting(place, s.bases, async () => void (await d.idle?.()));
      return [...unsent, ...(await strays())];
    },
    resolve: (p, choice) =>
      alone(async () => {
        const s = state();
        if (s?.phase !== "on" || stopping) return;
        const bases: Bases = { ...s.bases };
        const save = (): void => {
          if (state()?.phase === "on") keep({ ...s, bases });
        };
        await resolvePending({ place, bases, save, applied }, p, choice);
      }),
    async leave() {
      stopping = true;
      try {
        while (running !== null) await running.catch(() => undefined);
        const s = state();
        // Sans accord, rien n'a été copié ni changé : seul le jeton part.
        if (s?.phase === "consent") {
          const revoked = await d.port.disconnect(false).catch(() => false);
          kv.removeItem(CLOUD_KEY);
          await d.snapshots.clear();
          return { revoked };
        }
        if (s !== null) keep({ ...s, phase: "leaving" });
        // Après la remise du poste, les copies de travail et les cookies sont au collègue.
        const revoked = await d.port.disconnect(s?.keysBack !== true).catch(() => false);
        await wipe();
        return { revoked };
      } finally {
        stopping = false;
      }
    },
    async resume() {
      const s = state();
      if (s?.phase === "joining") await join(s);
      else if (s?.phase === "leaving") {
        await d.port.disconnect(s.keysBack !== true).catch(() => false);
        await wipe();
      } else return false;
      return true;
    },
  };
}
