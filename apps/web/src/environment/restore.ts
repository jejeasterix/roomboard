/**
 * Restaurer (OU3) : examiner, choisir, ajouter. Rien n'est à moitié fait. Un journal, gardé sur le poste, dit où l'on en est :
 *  - « add » : les éléments neufs s'écrivent à côté des anciens, sous un nom libre ; profils et réglages attendent en mémoire.
 *    Échec ou arrêt : ce qui a été écrit est retiré.
 *  - « finish » : tout est écrit. Profils et réglages entrent d'un coup, puis chaque remplaçant prend la place de l'ancien.
 *    Arrêt : le lancement suivant termine.
 */
import { MY_DICE_MAX } from "../app/my-dice";
import type { LocksLike } from "../platform/recovery-idb";
import { ACTIVE_KEY, createProfileStore, type KeyValue } from "../profile-store";
import { BACKUP_DAMAGED } from "./backup-file";
import { numberedName, portable, settingsFile, settingsOf } from "./content";
import { createDevicePlace, type DeviceParts } from "./device-place";
import { elementKey, sameName, type EnvElement, type EnvFile, type EnvironmentPlace, type EnvironmentSource } from "./place";

export const RESTORE_KEY = "roomboard.restauration";
const LOCK = "roomboard-restauration";
export const RESTORE_ELSEWHERE = "Une restauration est déjà en cours dans une autre fenêtre de RoomBoard.";
export const RESTORE_LATER = "La restauration n'a pas pu se terminer. Elle se terminera au prochain démarrage de RoomBoard.";
const CHANGED_MEANWHILE = "Un profil du même nom vient d'être créé dans une autre fenêtre. Recommencez la restauration.";
export const TOO_MANY_DICE_RESTORED = (over: number): string =>
  `RoomBoard garde ${MY_DICE_MAX} dés au plus. Décochez ${over} dé${over > 1 ? "s" : ""}, ou supprimez-en dans « Mes dés ».`;

/** `new` : absent d'ici ; `same` : déjà là, identique ; `conflict` : même nom, autre contenu ; `bad` : illisible. */
export type Found = "new" | "same" | "conflict" | "bad";
export interface Candidate {
  readonly element: EnvElement;
  readonly size: number;
  readonly state: Found;
}
export interface Choice {
  readonly element: EnvElement;
  /** Même nom, autre contenu : garder les deux, ou remplacer celui d'ici (les réglages, seuls de leur sorte, se remplacent). */
  readonly clash: "both" | "replace";
}
export interface RestoreDeps extends DeviceParts {
  /** Une seule restauration à la fois, toutes fenêtres comprises ; absent (page sans contexte sûr) : non contrôlé. */
  readonly locks?: LocksLike;
}

type Ref = Pick<EnvElement, "kind" | "id">;
interface Journal {
  readonly phase: "add" | "finish";
  readonly made: readonly Ref[];
  readonly folders: readonly string[];
  readonly kv?: readonly (readonly [string, string | null])[];
  /** `written` : le remplaçant est déjà en place, il reste à retirer sa copie. */
  readonly moves?: readonly Move[];
}
interface Move {
  readonly from: string;
  readonly to: EnvElement;
  readonly written?: true;
}

const SLICE = 8 * 1024 * 1024;
async function sameContent(a: readonly EnvFile[], b: readonly EnvFile[]): Promise<boolean> {
  if (a.length !== b.length) return false;
  const other = new Map(b.map((f) => [f.suffix, f.data]));
  if (a.some((f) => other.get(f.suffix)?.size !== f.data.size)) return false;
  for (const f of a)
    for (let at = 0; at < f.data.size; at += SLICE) {
      const [x, y] = await Promise.all([f.data, other.get(f.suffix)!].map(async (d) => new Uint8Array(await d.slice(at, at + SLICE).arrayBuffer())));
      if (x!.some((v, i) => v !== y![i])) return false;
    }
  return true;
}
/** Éléments d'ici, par clé ; aussi sous le nom écrivable partout qu'une sauvegarde leur donne (« aux » devient « _aux »). */
async function here(to: EnvironmentPlace): Promise<Map<string, EnvElement>> {
  const all = await to.list();
  const out = new Map(all.map((e) => [elementKey(e), e]));
  for (const e of all) {
    const k = elementKey(e.kind === "profile" ? e : { ...e, id: portable(e.id) });
    if (!out.has(k)) out.set(k, e);
  }
  return out;
}
async function stateOf(files: readonly EnvFile[] | null, mine: EnvElement | undefined, to: EnvironmentPlace): Promise<Found> {
  if (files === null) return "bad";
  if (mine === undefined) return "new";
  return (await sameContent(files, await to.read(mine).catch(() => []))) ? "same" : "conflict";
}

/** Lit toute la sauvegarde, la contrôle et la compare à ce poste ; lève si elle est abîmée. N'écrit rien. */
export async function inspect(from: EnvironmentSource, to: EnvironmentPlace, onBytes?: (n: number) => void): Promise<readonly Candidate[]> {
  const mine = await here(to);
  const out: Candidate[] = [];
  for (const element of await from.list())
    out.push({ element, size: from.sizeOf(element), state: await stateOf(await from.examine(element, onBytes), mine.get(elementKey(element)), to) });
  return out;
}

/** Stockage local dont les écritures attendent `changes` ; `stale` : une autre fenêtre a changé ce qui a été lu. */
function staged(kv: KeyValue): KeyValue & { changes(): (readonly [string, string | null])[]; stale(): boolean } {
  const next = new Map<string, string | null>();
  const seen = new Map<string, string | null>();
  const read = (k: string): string | null => {
    if (!seen.has(k)) seen.set(k, kv.getItem(k));
    return seen.get(k)!;
  };
  return {
    getItem: (k) => (next.has(k) ? next.get(k)! : read(k)),
    stale: () => [...seen].some(([k, v]) => kv.getItem(k) !== v),
    setItem: (k, v) => void next.set(k, v),
    removeItem: (k) => void next.set(k, null),
    changes: () => [...next],
  };
}
const put = (kv: KeyValue, k: string, v: string | null): void => (v === null ? kv.removeItem(k) : kv.setItem(k, v));
/** Toutes les clés, ou aucune. */
function putAll(kv: KeyValue, changes: readonly (readonly [string, string | null])[]): void {
  const before = changes.map(([k]) => [k, kv.getItem(k)] as const);
  try {
    for (const [k, v] of changes) put(kv, k, v);
  } catch (e) {
    for (const [k] of before) kv.removeItem(k); // la place d'abord : remettre l'ancien ne peut plus manquer d'espace
    for (const [k, v] of before) put(kv, k, v);
    throw e;
  }
}

async function alone<T>(locks: LocksLike | undefined, run: () => Promise<T>, busy: () => T): Promise<T> {
  if (locks === undefined) return run();
  let out: { readonly value: T } | null = null;
  await locks.request(LOCK, { ifAvailable: true }, async (lock) => {
    if (lock !== null) out = { value: await run() };
  });
  return out === null ? busy() : (out as { readonly value: T }).value;
}

const foldersOf = (id: string): string[] => id.split("/").slice(0, -1).map((_, i, all) => all.slice(0, i + 1).join("/"));
/** Retire ce que la restauration a écrit. Un fichier encore tenu par un autre programme : le journal reste, on recommencera. */
async function undo(d: DeviceParts, j: Journal): Promise<void> {
  const place = createDevicePlace(d);
  for (const e of j.made) await place.remove(e);
  const left = await here(place);
  const held = j.made.filter((e) => left.has(elementKey(e)));
  if (held.length > 0) {
    // Seulement ce qui reste : un nom libéré peut servir à l'enseignant avant la prochaine fois.
    d.kv.setItem(RESTORE_KEY, JSON.stringify({ ...j, made: held } satisfies Journal));
    return;
  }
  const files = d.roots.resource;
  const ours = new Set(j.folders.map(sameName));
  const others = (await files.list()).map((p) => ({ dir: p.dir, path: sameName(p.path) })).filter((p) => !p.dir || !ours.has(p.path));
  for (const dir of [...j.folders].sort((a, b) => b.length - a.length)) if (!others.some((p) => p.path.startsWith(`${sameName(dir)}/`))) await files.remove(dir).catch(() => undefined);
  d.kv.removeItem(RESTORE_KEY);
}
async function finish(d: DeviceParts, j: Journal): Promise<void> {
  putAll(d.kv, j.kv ?? []);
  let moves = j.moves ?? [];
  // Chaque pas fait sort du journal : une reprise ne doit ni effacer ce que l'enseignant fait ensuite, ni s'y tromper.
  const note = (next: readonly Move[]): void => d.kv.setItem(RESTORE_KEY, JSON.stringify({ ...j, kv: [], moves: (moves = next) } satisfies Journal));
  note(moves);
  const place = createDevicePlace(d);
  for (let m = moves[0]; m !== undefined; m = moves[0]) {
    const from: EnvElement = { ...m.to, id: m.from };
    if (m.written !== true) {
      await place.write(m.to, await place.read(from));
      note([{ ...m, written: true }, ...moves.slice(1)]);
    }
    await place.remove(from);
    note(moves.slice(1));
  }
  d.kv.removeItem(RESTORE_KEY);
}

/** Au lancement : défait ou termine une restauration arrêtée ; null : rien à faire. */
export function recoverRestore(d: RestoreDeps): Promise<"undone" | "finished" | null> {
  if (d.kv.getItem(RESTORE_KEY) === null) return Promise.resolve(null);
  return alone(d.locks, () => resume(d), () => null);
}
async function resume(d: DeviceParts): Promise<"undone" | "finished" | null> {
  const raw = d.kv.getItem(RESTORE_KEY);
  if (raw === null) return null;
  let j: Journal;
  try {
    j = JSON.parse(raw) as Journal;
  } catch {
    d.kv.removeItem(RESTORE_KEY);
    return null;
  }
  if (j.phase === "finish") await finish(d, j);
  else await undo(d, j);
  if (d.kv.getItem(RESTORE_KEY) !== null) throw new Error(RESTORE_LATER);
  return j.phase === "finish" ? "finished" : "undone";
}

/** Ajoute les éléments choisis ; en échec, le poste est tel qu'avant. */
export function restore(from: EnvironmentSource, d: RestoreDeps, chosen: readonly Choice[], onBytes?: (n: number) => void): Promise<{ readonly added: number; readonly replaced: number }> {
  return alone(d.locks, () => run(from, d, chosen, onBytes), () => { throw new Error(RESTORE_ELSEWHERE); });
}

const profilesOf = (kv: KeyValue, d: DeviceParts): Set<string> => {
  const s = createProfileStore(kv, d.builtins);
  return new Set([...s.list().filter((p) => !s.isBuiltin(p.id) || s.hasOverride(p.id)), ...s.unreadable()].map((p) => p.id));
};
interface Planned {
  readonly from: EnvElement;
  /** Où il s'écrit d'abord, et ce qu'il remplace ensuite. */
  readonly at: EnvElement;
  readonly over: EnvElement | null;
}
async function run(from: EnvironmentSource, d: DeviceParts, chosen: readonly Choice[], onBytes?: (n: number) => void): Promise<{ added: number; replaced: number }> {
  // Une restauration d'avant attend encore : elle passe d'abord.
  await resume(d).catch((e: unknown) => { throw new Error(RESTORE_LATER, { cause: e }); });
  const to = createDevicePlace(d);
  const mine = await here(to);
  const taken = new Set([...mine.keys(), ...d.builtins.map((b) => elementKey({ kind: "profile", id: b.id })), ...(await from.list()).map(elementKey)]);
  /** Identifiant et nom libres, sur ce poste comme dans la sauvegarde. */
  const free = (e: EnvElement): EnvElement => {
    for (let n = 2; ; n++) {
      const id = e.kind === "die" ? crypto.randomUUID() : e.kind === "resource" ? `${e.id} (${n})` : `${e.id}-${n}`;
      const next: EnvElement = { ...e, id, name: numberedName(e, n) };
      if (taken.has(elementKey(next))) continue;
      taken.add(elementKey(next));
      return next;
    }
  };
  const plan: Planned[] = [];
  for (const { element, clash } of chosen) {
    const old = mine.get(elementKey(element));
    if (old !== undefined) {
      const state = await stateOf(await from.examine(element), old, to);
      if (state === "bad") throw new Error(BACKUP_DAMAGED);
      if (state === "same") continue;
    }
    if (old === undefined) plan.push({ from: element, at: element, over: null });
    // Profils et réglages attendent en mémoire : ils se remplacent sur place.
    else if (element.kind === "settings" || (clash === "replace" && element.kind === "profile")) plan.push({ from: element, at: { ...element, id: old.id }, over: old });
    else if (clash === "replace") plan.push({ from: element, at: { ...free(element), name: element.name }, over: old });
    else plan.push({ from: element, at: free(element), over: null });
  }
  const dice = [...mine.values()].filter((e) => e.kind === "die" && e.unreadable === undefined).length + plan.filter((p) => p.at.kind === "die" && p.over === null).length - MY_DICE_MAX;
  if (dice > 0 && plan.some((p) => p.at.kind === "die")) throw new Error(TOO_MANY_DICE_RESTORED(dice));

  const inStorage = plan.filter((p) => p.at.kind === "profile" || p.at.kind === "settings");
  const inFiles = plan.filter((p) => !inStorage.includes(p));
  const known = new Set((await d.roots.resource.list()).filter((p) => p.dir).map((p) => sameName(p.path)));
  const folders = [...new Set(inFiles.filter((p) => p.at.kind === "resource").flatMap((p) => foldersOf(p.at.id)))].filter((f) => !known.has(sameName(f)));
  const journal: Journal = { phase: "add", made: inFiles.map((p) => ({ kind: p.at.kind, id: p.at.id })), folders };
  const active = new Map(plan.filter((p) => p.at.kind === "profile").map((p) => [p.from.id, p.at.id]));
  let next: Journal;
  try {
    d.kv.setItem(RESTORE_KEY, JSON.stringify(journal));
    const contents = new Map<Planned, readonly EnvFile[]>();
    for (const p of [...inFiles, ...inStorage]) {
      let files = await from.examine(p.from, onBytes);
      if (files === null) throw new Error(BACKUP_DAMAGED);
      if (p.at.kind === "settings") {
        const values = (await settingsOf(files)) ?? {};
        const id = active.get(values[ACTIVE_KEY] ?? "");
        if (id !== undefined) files = [settingsFile({ ...values, [ACTIVE_KEY]: id })];
      }
      if (inStorage.includes(p)) contents.set(p, files);
      else await to.write(p.at, files);
    }
    // Préparés en dernier, sur le stockage tel qu'il est : une autre fenêtre a pu y enregistrer un profil entre-temps.
    let kv = staged(d.kv);
    const prepare = async (): Promise<void> => {
      const place = createDevicePlace({ ...d, kv });
      const now = inStorage.length === 0 ? null : profilesOf(kv, d);
      for (const [p, files] of contents) {
        if (p.over === null && now?.has(p.at.id) === true) throw new Error(CHANGED_MEANWHILE);
        await place.write(p.at, files);
      }
    };
    await prepare();
    while (kv.stale()) {
      kv = staged(d.kv);
      await prepare();
    }
    next = { ...journal, phase: "finish", kv: kv.changes(), moves: inFiles.flatMap((p) => (p.over === null ? [] : [{ from: p.at.id, to: { kind: p.over.kind, id: p.over.id, name: p.from.name } }])) };
    d.kv.setItem(RESTORE_KEY, JSON.stringify(next));
    try {
      putAll(d.kv, next.kv ?? []);
    } catch (e) {
      d.kv.setItem(RESTORE_KEY, JSON.stringify(journal)); // stockage plein : rien n'est entré, tout se défait
      throw e;
    }
  } catch (e) {
    await undo(d, journal).catch(() => undefined); // le journal reste : le lancement suivant défera
    throw e;
  }
  try {
    await finish(d, next);
  } catch (e) {
    throw new Error(RESTORE_LATER, { cause: e });
  }
  return { added: plan.filter((p) => p.over === null).length, replaced: plan.filter((p) => p.over !== null).length };
}
