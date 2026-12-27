/**
 * La connexion d'un poste (OU4) : accord, mise de côté, synchronisation, départ. Ce que le poste avait avant la connexion est
 * copié avant tout changement, et revient tel quel à la déconnexion. Tout pas coupé se termine au lancement suivant.
 */
import { createDevicePlace, type DeviceParts } from "../environment/device-place";
import { SAVED_SETTINGS } from "../environment/inventory";
import type { EnvElement, EnvFile } from "../environment/place";
import { RESTORE_KEY } from "../environment/restore";
import { BACKUP_KEY, PROFILES_KEY } from "../profile-store";
import { CloudError, type CloudPort } from "./port";
import { keyOf, resolvePending, syncOnce, waiting, type Bases, type Pending, type SyncReport } from "./sync";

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
  readonly remove?: readonly EnvElement[];
  readonly write?: readonly number[];
  readonly folders?: readonly string[];
  readonly keysBack?: true;
}
/** Le poste avant la connexion. */
export interface Snapshot {
  /** Valeurs brutes : profils (même illisibles) et réglages, à l'octet près. */
  readonly keys: readonly (readonly [string, string | null])[];
  readonly elements: readonly { readonly element: EnvElement; readonly files: readonly EnvFile[] }[];
  readonly folders: readonly string[];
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

const RAW_KEYS: readonly string[] = [PROFILES_KEY, ...SAVED_SETTINGS, ...Array.from({ length: 10 }, (_, n) => (n === 0 ? BACKUP_KEY : `${BACKUP_KEY}-${n + 1}`))];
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

  const folders = async (): Promise<string[]> => (await d.device.roots.resource.list()).filter((p) => p.dir).map((p) => p.path);
  const inFiles = (e: EnvElement): boolean => e.kind !== "profile" && e.kind !== "settings" && e.unreadable === undefined;

  // Une relecture qui échoue (dossier partagé injoignable) ne doit pas arrêter le passage.
  const applied = async (): Promise<void> => void (await d.applied?.().catch(() => undefined));
  async function capture(copies: readonly string[]): Promise<Snapshot> {
    const elements = [];
    for (const element of (await place.list()).filter(inFiles)) elements.push({ element, files: await place.read(element) });
    return { keys: RAW_KEYS.map((k) => [k, kv.getItem(k)] as const), elements, folders: await folders(), copies };
  }
  const put = (k: string, v: string | null): void => (v === null ? kv.removeItem(k) : kv.setItem(k, v));
  async function join(s: CloudState): Promise<void> {
    const before = await d.snapshots.load();
    if (s.mode === "fresh" && before !== null) {
      for (const x of before.elements) await place.remove(x.element);
      for (const [k] of before.keys) kv.removeItem(k);
    }
    keep({ ...s, phase: "on" });
  }
  /**
   * D'abord les profils et les réglages d'avant, puis les fichiers : ce qui peut partir part, ce qui peut revenir revient.
   * Ce que le système retient est noté, et la reprise ne fait que cela.
   */
  async function wipe(): Promise<void> {
    const s = state();
    const before = await d.snapshots.load();
    // Sans copie (stockage vidé), rien du poste n'a été mis de côté : on n'efface pas à l'aveugle.
    if (s !== null && before !== null) {
      const root = d.device.roots.resource;
      const targets = s.remove ?? (await place.list()).filter(inFiles);
      // Les dossiers venus depuis la connexion portent les noms choisis par l'enseignant.
      const added = s.folders ?? (await folders()).filter((f) => !before.folders.includes(f));
      const todo = s.write ?? before.elements.map((_, i) => i);
      const note = (more: Partial<CloudState>): void => keep({ ...s, remove: targets, folders: added, write: todo, ...more });
      if (s.keysBack !== true) {
        note({});
        for (const [k, v] of before.keys) put(k, v);
        note({ keysBack: true });
      }
      for (const e of targets) await place.remove(e).catch(() => undefined);
      const unwritten: number[] = [];
      for (const i of todo) {
        const x = before.elements[i]!;
        await place.write(x.element, x.files).catch(() => unwritten.push(i));
      }
      for (const f of before.folders) await root.mkdir(f);
      for (const dir of [...added].sort((a, b) => b.length - a.length))
        if (!(await root.list()).some((p) => p.path.startsWith(`${dir}/`))) await root.remove(dir).catch(() => undefined);
      // Le lieu passe sur les fichiers absents ; un fichier tenu par un autre programme resterait sans rien dire.
      const kept = new Set<string>();
      for (const x of before.elements) kept.add(await keyOf(x.element));
      const present = new Set<string>();
      for (const e of (await place.list()).filter(inFiles)) present.add(await keyOf(e));
      const left: EnvElement[] = [];
      for (const e of targets) {
        const key = await keyOf(e);
        if (present.has(key) && !kept.has(key)) left.push(e);
      }
      if (left.length > 0 || unwritten.length > 0) {
        note({ keysBack: true, remove: left, write: unwritten });
        throw new Error(LEFT_BEHIND([...left.map((e) => e.name), ...unwritten.map((i) => before.elements[i]!.element.name)]));
      }
    }
    kv.removeItem(CLOUD_KEY);
    await d.snapshots.clear();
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
      await d.snapshots.save(await capture(copies));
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
      return s?.phase === "on" ? waiting(place, s.bases, async () => void (await d.idle?.())) : [];
    },
    resolve: (p, choice) =>
      alone(async () => {
        const s = state();
        if (s?.phase !== "on") return;
        const bases: Bases = { ...s.bases };
        await resolvePending({ place, bases, save: () => keep({ ...s, bases }), applied }, p, choice);
      }),
    async leave() {
      stopping = true;
      try {
        await running?.catch(() => undefined);
        const s = state();
        // Sans accord, rien n'a été copié ni changé : seul le jeton part.
        if (s?.phase === "consent") {
          const revoked = await d.port.disconnect(false).catch(() => false);
          kv.removeItem(CLOUD_KEY);
          await d.snapshots.clear();
          return { revoked };
        }
        if (s !== null) keep({ ...s, phase: "leaving" });
        const revoked = await d.port.disconnect(true).catch(() => false);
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
        await d.port.disconnect(true).catch(() => false);
        await wipe();
      } else return false;
      return true;
    },
  };
}
