/**
 * La connexion d'un poste (OU4, OV10) : accord, synchronisation, départ. Seuls suivent l'enseignant ses réglages, ses profils
 * et ses dés : les ressources, les fonds, les tableaux et les sauvegardes restent à lui, ce module ne les ouvre pas.
 * Les réglages et profils d'avant la connexion sont copiés avant tout changement et reviennent à la déconnexion. Les dés ne
 * se déplacent pas : ceux du compte vivent dans leur propre rangement, ceux du poste restent dans le leur.
 */
import { DIE_FILE } from "../app/my-dice";
import { createDevicePlace, type DeviceParts } from "../environment/device-place";
import { SAVED_SETTINGS } from "../environment/inventory";
import { islandKey } from "../device-settings";
import { RESTORE_KEY } from "../environment/restore";
import { createMemoryLibraryFiles, type LibraryFiles } from "../platform/library-files";
import { backupKey, createProfileStore, PROFILES_KEY, type KeyValue } from "../profile-store";
import { CloudError, type CloudPort } from "./port";
import { localSettings, syncOnce, waiting, type Bases, type Dates, type Memory, type SyncReport } from "./sync";

export const CLOUD_KEY = "roomboard.nuage";
/** Réglages et profils d'avant la connexion, à l'octet près. */
export const BEFORE_KEY = "roomboard.nuage-avant";
/** Suppressions faites dans RoomBoard et pas encore envoyées. */
export const REMOVED_KEY = "roomboard.nuage-supprimes";
/** Quand chaque réglage changé a été vu. */
export const DATES_KEY = "roomboard.nuage-dates";
/** Base IndexedDB des dés du compte : ceux du poste ne s'y mêlent pas. */
export const ACCOUNT_DICE_DB = "roomboard-des-compte";
/** `add` : les profils et dés du poste rejoignent le Drive ; `aside` : ils attendent la déconnexion. */
export type JoinMode = "add" | "aside";
export interface CloudState extends Memory {
  readonly phase: "consent" | "joining" | "on" | "leaving";
  readonly email: string;
  readonly mode?: JoinMode;
  /** Le Drive avait déjà un environnement à l'arrivée de ce poste. */
  readonly filled?: boolean;
  /** Départ : les réglages et profils d'avant sont remis, la reprise n'y touche plus. */
  readonly keysBack?: true;
}

const json = <T>(kv: KeyValue, key: string, none: T): T => {
  try {
    return (JSON.parse(kv.getItem(key) ?? "null") as T | null) ?? none;
  } catch {
    return none;
  }
};
const stateOf = (kv: KeyValue): CloudState | null => json<CloudState | null>(kv, CLOUD_KEY, null);
/** Vrai : les dés montrés sont ceux du compte, pas ceux du poste. */
export function accountActive(kv: KeyValue | null): boolean {
  const s = kv === null ? null : stateOf(kv);
  return s !== null && s.phase !== "consent" && s.keysBack !== true;
}
/** L'enseignant vient de supprimer un profil ou un dé dans RoomBoard : connecté, le geste est gardé jusqu'à son envoi. */
export function noteRemoved(kv: KeyValue | null, kind: "profile" | "die", id: string): void {
  if (kv === null || stateOf(kv)?.phase !== "on") return;
  const gesture = `${kind}:${id}`;
  const all = json<string[]>(kv, REMOVED_KEY, []);
  if (!all.includes(gesture)) kv.setItem(REMOVED_KEY, JSON.stringify([...all, gesture]));
}

export const OTHER_ACCOUNT = (email: string): string =>
  `Ce poste est connecté à ${email}. Déconnectez-vous d'abord : les environnements de deux comptes ne se mélangent pas.`;
export const RESTORE_PENDING = "Une restauration n'est pas terminée : relancez RoomBoard, puis réessayez.";

export interface SessionDeps {
  /** Seuls le stockage et les profils livrés sont lus ; les racines de la bibliothèque ne le sont jamais. */
  readonly device: Pick<DeviceParts, "kv" | "builtins">;
  /** Dés du poste, et rangement des dés du compte. */
  readonly dice: { readonly local: LibraryFiles; readonly account: LibraryFiles };
  readonly port: CloudPort;
  now(): Date;
  /** « Derniers fichiers » de la coque : la liste d'avant la connexion est mise de côté, puis revient. */
  readonly recents?: { stash(): Promise<void>; restore(): Promise<void> };
  /** Attend que l'écran soit au repos. */
  idle?(): Promise<void>;
  /** Le poste vient d'être écrit par la synchronisation. */
  applied?(): Promise<void>;
}
/** Ce que l'accord doit demander : envoyer (Drive vide), ou choisir (Drive rempli et poste avec ses profils ou dés) ; null : rien. */
export type Question = "send" | "choose" | null;
export interface CloudSession {
  state(): CloudState | null;
  connect(): Promise<void>;
  question(): Promise<Question>;
  consent(mode: JoinMode): Promise<void>;
  /** Sans accord ou hors connexion : rien. Un seul passage à la fois. */
  sync(): Promise<SyncReport>;
  /** Note l'heure des réglages changés : sans réseau, à appeler souvent. */
  note(): Promise<void>;
  waiting(): Promise<string[]>;
  /** Retire du poste l'environnement du compte ; `revoked` false : Google n'a pas confirmé. */
  leave(): Promise<{ readonly revoked: boolean }>;
  /** Au lancement : termine une connexion ou une déconnexion coupée ; vrai : le poste a changé. */
  resume(): Promise<boolean>;
}

const RAW_KEYS: readonly string[] = [PROFILES_KEY, ...SAVED_SETTINGS, ...Array.from({ length: 10 }, (_, n) => backupKey(n))];
const IDLE_REPORT: SyncReport = { notes: [] };
class Stopped extends Error {}

export function createCloudSession(d: SessionDeps): CloudSession {
  const { kv, builtins } = d.device;
  const { local, account } = d.dice;
  // La bibliothèque n'est pas donnée au lieu : ni lue, ni écrite, ni retirée.
  const place = createDevicePlace({ kv, builtins, roots: { resource: createMemoryLibraryFiles("mine"), background: createMemoryLibraryFiles("backgrounds"), die: account } });
  const state = (): CloudState | null => stateOf(kv);
  const keep = (s: CloudState): void => kv.setItem(CLOUD_KEY, JSON.stringify(s));
  let syncing: Promise<SyncReport> | null = null;
  let stopping = false;

  const removed = (): string[] => json<string[]>(kv, REMOVED_KEY, []);
  const dates = (): Dates => json<Dates>(kv, DATES_KEY, {});
  const mine = () => createProfileStore(kv, builtins);
  const diceFiles = async (): Promise<string[]> => (await local.list()).filter((p) => !p.dir && DIE_FILE.test(p.path)).map((p) => p.path);
  /** Le Drive porte-t-il déjà un environnement ? */
  const filled = async (): Promise<boolean> => (await d.port.list()).some((f) => f.kind === "env" && f.props["deleted"] !== "1");

  /** Rejouable tant que la phase n'est pas « on » : la copie d'avant ne bouge plus, rien n'est encore envoyé. */
  async function join(s: CloudState): Promise<void> {
    await account.clear();
    if (s.mode === "add")
      for (const path of await diceFiles())
        // Un dé illisible reste dans le rangement du poste : rien n'est perdu.
        await local.read(path).then((data) => account.write(path, data)).catch(() => undefined);
    // Drive rempli : c'est son environnement qui s'affiche.
    if (s.filled === true) for (const k of s.mode === "add" ? SAVED_SETTINGS : [PROFILES_KEY, ...SAVED_SETTINGS]) kv.removeItem(k);
    keep({ ...s, phase: "on" });
  }

  async function wipe(): Promise<void> {
    const s = state();
    if (s === null) return;
    // Un échec laisse le départ à finir au prochain lancement.
    await d.recents?.restore();
    const before = json<(readonly [string, string | null])[] | null>(kv, BEFORE_KEY, null);
    // Sans copie (stockage vidé), rien du poste n'a été mis de côté : on n'efface pas à l'aveugle.
    if (s.keysBack !== true && before !== null) {
      // La place des barres porte les noms de ses profils ; une restauration lancée depuis la connexion est à lui.
      const old = before.find(([k]) => k === PROFILES_KEY)?.[1] ?? null;
      const had = createProfileStore({ getItem: (k) => (k === PROFILES_KEY ? old : null), setItem: () => undefined, removeItem: () => undefined }, builtins);
      const store = mine();
      for (const p of store.list().filter((x) => !store.isBuiltin(x.id) && had.get(x.id) === null)) for (const bar of p.toolbars) kv.removeItem(islandKey(p.id, bar.id));
      kv.removeItem(RESTORE_KEY);
      for (const [k, v] of before) {
        if (v === null) kv.removeItem(k);
        else kv.setItem(k, v);
      }
    }
    keep({ ...s, keysBack: true });
    await account.clear();
    for (const k of [REMOVED_KEY, DATES_KEY, BEFORE_KEY, CLOUD_KEY]) kv.removeItem(k);
  }

  /** Repos de l'écran ; la synchronisation s'arrête pour un départ, ou tant qu'une sauvegarde se restaure. */
  const idle = async (): Promise<void> => {
    await d.idle?.();
    if (stopping || kv.getItem(RESTORE_KEY) !== null) throw new Stopped();
  };
  async function note(): Promise<void> {
    const s = state();
    if (s?.phase !== "on") return;
    const now = await localSettings(place);
    const seen = dates();
    const next: Record<string, Dates[string]> = {};
    for (const k of SAVED_SETTINGS) {
      const v = now[k] ?? null;
      if (v !== (s.values?.[k] ?? null)) next[k] = seen[k]?.v === v ? seen[k] : { v, at: d.now().getTime() };
    }
    const text = JSON.stringify(next);
    if (text !== JSON.stringify(seen)) kv.setItem(DATES_KEY, text);
  }
  const memoryOf = (s: CloudState): Memory & { readonly bases: Bases } => ({
    bases: { ...s.bases },
    ...(s.values === undefined ? {} : { values: s.values }),
    ...(s.skew === undefined ? {} : { skew: s.skew }),
    ...(s.at === undefined ? {} : { at: s.at }),
  });
  async function run(): Promise<SyncReport> {
    const s = state();
    if (s?.phase !== "on") return IDLE_REPORT;
    // Sans le dire, l'écran afficherait « À jour » alors que rien ne part.
    if (kv.getItem(RESTORE_KEY) !== null) throw new Error(RESTORE_PENDING);
    await note();
    const memory = memoryOf(s);
    const save = (): void => {
      const now = state();
      if (now?.phase === "on") keep({ ...now, ...memory });
    };
    const settled = (gesture: string): void => kv.setItem(REMOVED_KEY, JSON.stringify(removed().filter((g) => g !== gesture)));
    // Une relecture qui échoue ne doit pas arrêter le passage.
    const applied = async (): Promise<void> => void (await d.applied?.().catch(() => undefined));
    return syncOnce({ place, port: d.port, memory, save, removed, settled, dates, idle, applied, now: d.now }).then(
      (report) => (save(), report),
      (e: unknown) => {
        save();
        if (e instanceof Stopped) return IDLE_REPORT;
        throw e;
      },
    );
  }

  return {
    state,
    note,
    async connect() {
      if (state()?.phase === "leaving") await this.resume();
      const s = state();
      let email: string;
      try {
        email = await d.port.connect(s?.email);
      } catch (e) {
        if (s !== null && e instanceof CloudError && e.code === "other-account") throw new Error(OTHER_ACCOUNT(s.email), { cause: e });
        throw e;
      }
      if (s === null) {
        for (const k of [REMOVED_KEY, DATES_KEY, BEFORE_KEY]) kv.removeItem(k);
        keep({ phase: "consent", email, bases: {} });
      }
    },
    async question() {
      if (!(await filled())) return "send";
      const store = mine();
      const own = store.list().some((p) => !store.isBuiltin(p.id) || store.hasOverride(p.id)) || (await diceFiles()).length > 0;
      return own ? "choose" : null;
    },
    async consent(mode) {
      const s = state();
      if (s?.phase !== "consent") return;
      if (kv.getItem(RESTORE_KEY) !== null) throw new Error(RESTORE_PENDING);
      const full = await filled();
      await d.recents?.stash();
      kv.setItem(BEFORE_KEY, JSON.stringify(RAW_KEYS.map((k) => [k, kv.getItem(k)])));
      // Drive vide : tout ce que le poste a y part.
      const next: CloudState = { ...s, phase: "joining", mode: full ? mode : "add", filled: full };
      keep(next);
      await join(next);
    },
    sync() {
      syncing ??= run().finally(() => (syncing = null));
      return syncing;
    },
    async waiting() {
      const s = state();
      if (s?.phase !== "on") return [];
      return waiting({ place, memory: memoryOf(s), removed, idle: async () => void (await d.idle?.()) });
    },
    async leave() {
      stopping = true;
      try {
        await syncing?.catch(() => undefined);
        const s = state();
        // Sans accord, rien n'a été copié ni changé : seul le jeton part.
        if (s?.phase === "consent") {
          const revoked = await d.port.disconnect(false).catch(() => false);
          kv.removeItem(CLOUD_KEY);
          return { revoked };
        }
        if (s !== null) keep({ ...s, phase: "leaving" });
        // Après la remise du poste, les cookies sont au collègue.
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
