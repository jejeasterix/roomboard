/**
 * Restaurer (OU3) : examiner, choisir, ajouter. Rien n'est à moitié fait. Un journal, gardé sur le poste, dit où l'on en est :
 *  - « add » : les éléments neufs s'écrivent à côté des anciens, sous un nom libre ; profils et réglages attendent en mémoire.
 *    Échec ou arrêt : ce qui a été écrit est retiré.
 *  - « finish » : tout est écrit. Profils et réglages entrent d'un coup, puis chaque remplaçant prend la place de l'ancien.
 *    Arrêt : le lancement suivant termine.
 */
import { MY_DICE_MAX } from "../app/my-dice";
import type { LocksLike } from "../platform/recovery-idb";
import { ACTIVE_KEY, type KeyValue } from "../profile-store";
import type { Backup } from "./backup-file";
import { BACKUP_DAMAGED } from "./backup-file";
import { numberedName, settingsFile, settingsOf } from "./content";
import { createDevicePlace, type DeviceParts } from "./device-place";
import { elementKey, type EnvElement, type EnvFile, type EnvironmentPlace } from "./place";

export const RESTORE_KEY = "roomboard.restauration";
const LOCK = "roomboard-restauration";
export const RESTORE_ELSEWHERE = "Une restauration est déjà en cours dans une autre fenêtre de RoomBoard.";
export const RESTORE_LATER = "La restauration n'a pas pu se terminer. Elle se terminera au prochain démarrage de RoomBoard.";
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
  readonly moves?: readonly { readonly from: string; readonly to: EnvElement }[];
}

async function sameContent(a: readonly EnvFile[], b: readonly EnvFile[]): Promise<boolean> {
  if (a.length !== b.length) return false;
  const other = new Map(b.map((f) => [f.suffix, f.data]));
  for (const f of a) {
    const g = other.get(f.suffix);
    if (g === undefined || g.size !== f.data.size) return false;
    const [x, y] = await Promise.all([f.data.arrayBuffer(), g.arrayBuffer()]);
    const [p, q] = [new Uint8Array(x), new Uint8Array(y)];
    if (p.some((v, i) => v !== q[i])) return false;
  }
  return true;
}
const here = async (to: EnvironmentPlace): Promise<Map<string, EnvElement>> => new Map((await to.list()).map((e) => [elementKey(e), e]));
async function stateOf(files: readonly EnvFile[] | null, mine: EnvElement | undefined, to: EnvironmentPlace): Promise<Found> {
  if (files === null) return "bad";
  if (mine === undefined) return "new";
  return (await sameContent(files, await to.read(mine).catch(() => []))) ? "same" : "conflict";
}

/** Lit toute la sauvegarde, la contrôle et la compare à ce poste ; lève si elle est abîmée. N'écrit rien. */
export async function inspect(from: Backup, to: EnvironmentPlace, onBytes?: (n: number) => void): Promise<readonly Candidate[]> {
  const mine = await here(to);
  const out: Candidate[] = [];
  for (const element of await from.list())
    out.push({ element, size: from.sizeOf(element), state: await stateOf(await from.examine(element, onBytes), mine.get(elementKey(element)), to) });
  for (const f of from.files) await from.file(f.name, onBytes);
  return out;
}

/** Stockage local dont les écritures attendent `changes`. */
function staged(kv: KeyValue): KeyValue & { changes(): (readonly [string, string | null])[] } {
  const next = new Map<string, string | null>();
  return {
    getItem: (k) => (next.has(k) ? next.get(k)! : kv.getItem(k)),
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
async function undo(d: DeviceParts, j: Journal): Promise<void> {
  const place = createDevicePlace(d);
  for (const e of j.made) await place.remove(e);
  const files = d.roots.resource;
  const left = (await files.list()).filter((p) => !p.dir).map((p) => p.path);
  for (const dir of [...j.folders].sort((a, b) => b.length - a.length)) if (!left.some((p) => p.startsWith(`${dir}/`))) await files.remove(dir).catch(() => undefined);
  d.kv.removeItem(RESTORE_KEY);
}
async function finish(d: DeviceParts, j: Journal): Promise<void> {
  putAll(d.kv, j.kv ?? []);
  const place = createDevicePlace(d);
  for (const m of j.moves ?? []) {
    const from: EnvElement = { ...m.to, id: m.from };
    const files = await place.read(from).catch(() => null); // déjà déplacé avant l'arrêt
    if (files !== null) await place.write(m.to, files);
    await place.remove(from);
  }
  d.kv.removeItem(RESTORE_KEY);
}

/** Au lancement : défait ou termine une restauration arrêtée ; null : rien à faire. */
export function recoverRestore(d: RestoreDeps): Promise<"undone" | "finished" | null> {
  if (d.kv.getItem(RESTORE_KEY) === null) return Promise.resolve(null);
  return alone(d.locks, async () => {
    const raw = d.kv.getItem(RESTORE_KEY);
    if (raw === null) return null;
    let j: Journal;
    try {
      j = JSON.parse(raw) as Journal;
    } catch {
      d.kv.removeItem(RESTORE_KEY);
      return null;
    }
    if (j.phase === "finish") {
      await finish(d, j);
      return "finished";
    }
    await undo(d, j);
    return "undone";
  }, () => null);
}

/** Ajoute les éléments choisis ; en échec, le poste est tel qu'avant. */
export function restore(from: Backup, d: RestoreDeps, chosen: readonly Choice[], onBytes?: (n: number) => void): Promise<{ readonly added: number; readonly replaced: number }> {
  return alone(d.locks, () => run(from, d, chosen, onBytes), () => { throw new Error(RESTORE_ELSEWHERE); });
}

interface Planned {
  readonly from: EnvElement;
  /** Où il s'écrit d'abord, et ce qu'il remplace ensuite. */
  readonly at: EnvElement;
  readonly over: EnvElement | null;
}
async function run(from: Backup, d: DeviceParts, chosen: readonly Choice[], onBytes?: (n: number) => void): Promise<{ added: number; replaced: number }> {
  const kv = staged(d.kv);
  const to = createDevicePlace({ ...d, kv });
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
  const dice = [...mine.values()].filter((e) => e.kind === "die").length + plan.filter((p) => p.at.kind === "die" && p.over === null).length - MY_DICE_MAX;
  if (dice > 0 && plan.some((p) => p.at.kind === "die")) throw new Error(TOO_MANY_DICE_RESTORED(dice));

  const inFiles = plan.filter((p) => p.at.kind !== "profile" && p.at.kind !== "settings");
  const known = new Set((await d.roots.resource.list()).filter((p) => p.dir).map((p) => p.path));
  const folders = [...new Set(inFiles.filter((p) => p.at.kind === "resource").flatMap((p) => foldersOf(p.at.id)))].filter((f) => !known.has(f));
  const journal: Journal = { phase: "add", made: inFiles.map((p) => ({ kind: p.at.kind, id: p.at.id })), folders };
  const active = new Map(plan.filter((p) => p.at.kind === "profile").map((p) => [p.from.id, p.at.id]));
  let next: Journal;
  try {
    d.kv.setItem(RESTORE_KEY, JSON.stringify(journal));
    for (const p of plan) {
      let files = await from.examine(p.from, onBytes);
      if (files === null) throw new Error(BACKUP_DAMAGED);
      if (p.at.kind === "settings") {
        const values = (await settingsOf(files)) ?? {};
        const id = active.get(values[ACTIVE_KEY] ?? "");
        if (id !== undefined) files = [settingsFile({ ...values, [ACTIVE_KEY]: id })];
      }
      await to.write(p.at, files);
    }
    next = { ...journal, phase: "finish", kv: kv.changes(), moves: inFiles.flatMap((p) => (p.over === null ? [] : [{ from: p.at.id, to: { ...p.over, name: p.from.name } }])) };
    d.kv.setItem(RESTORE_KEY, JSON.stringify(next));
    try {
      putAll(d.kv, next.kv ?? []);
    } catch (e) {
      d.kv.setItem(RESTORE_KEY, JSON.stringify(journal)); // stockage plein : rien n'est entré, tout se défait
      throw e;
    }
  } catch (e) {
    await undo(d, journal);
    throw e;
  }
  try {
    await finish(d, next);
  } catch (e) {
    throw new Error(RESTORE_LATER, { cause: e });
  }
  return { added: plan.filter((p) => p.over === null).length, replaced: plan.filter((p) => p.over !== null).length };
}
