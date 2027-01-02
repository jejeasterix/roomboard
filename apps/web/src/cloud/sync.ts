/**
 * Synchronisation d'un poste avec le Drive (OU4, OV10) : réglages, profils et dés, rien d'autre. Règles :
 *  - rien n'est réécrit : un fichier neuf nomme celui qu'il remplace (`of`), seul celui-là va à la corbeille ;
 *  - un profil ou un dé n'est supprimé du Drive que si l'enseignant l'a supprimé dans RoomBoard (geste noté) ; absent sans
 *    ce geste, il revient ;
 *  - changé des deux côtés : les deux versions restent, celle d'ici sous « (autre version) » ;
 *  - un réglage changé des deux côtés : le plus récent, à l'heure du Drive ;
 *  - un élément en échec n'arrête pas les autres.
 * La mémoire (`Memory`) dit ce que ce poste et le Drive avaient en commun au dernier passage. Chaque élément tient en une
 * seule écriture : une coupure ne laisse rien à moitié.
 */
import { DIE_NAME_MAX, MY_DICE_MAX } from "../app/my-dice";
import { webCryptoHasher } from "../core/asset-store";
import { openBackup, writeBackup } from "../environment/backup-file";
import { checked, jsonBlob, JSON_END, settingsFile, settingsOf, SETTINGS_ID, type SettingValues } from "../environment/content";
import { elementKey, type EnvElement, type EnvFile, type EnvironmentPlace } from "../environment/place";
import { blobSource } from "../platform/zip-stored";
import { CloudError, type CloudFile, type CloudPort } from "./port";

export interface Base {
  readonly hash: string;
  /** Fichier du Drive vu en dernier. */
  readonly id: string;
  readonly name: string;
  readonly deleted?: true;
}
export type Bases = Record<string, Base>;
export interface Memory {
  readonly bases: Bases;
  /** Réglages au dernier passage ; absents : ce poste arrive, le Drive l'emporte. */
  values?: SettingValues;
  /** Leurs dates dans le Drive : même valeur et même date, rien n'a changé ailleurs. */
  at?: Readonly<Record<string, number>>;
  /** Heure du Drive moins heure de ce poste, mesurée à l'envoi. */
  skew?: number;
}
/** Quand ce poste a vu changer un réglage (heure du poste) ; `v` : la valeur vue, null : réglage retiré. */
export type Dates = Readonly<Record<string, { readonly v: string | null; readonly at: number }>>;
export interface SyncReport {
  readonly notes: readonly string[];
  /** Au moins un élément n'est pas passé : ne pas dire « à jour ». */
  readonly failed?: true;
}
export interface SyncDeps {
  readonly place: EnvironmentPlace;
  readonly port: CloudPort;
  readonly memory: Memory;
  /** La mémoire a changé : la garder tout de suite. */
  save(): void;
  /** Suppressions faites dans RoomBoard et pas encore envoyées (« profile:id », « die:id »). */
  removed(): readonly string[];
  settled(gesture: string): void;
  dates(): Dates;
  /** Attend que l'enseignant ne touche plus l'écran ; rejette si la synchronisation doit s'arrêter. */
  idle(): Promise<void>;
  /** Le poste vient d'être écrit : l'application relit avant tout, sinon son prochain enregistrement effacerait ce qui est arrivé. */
  applied(): Promise<void>;
  now(): Date;
}

// vocabulaire : noms de fichiers et type technique, jamais montrés
const [FILE_END, SETTINGS_FILE, APP] = [".rbbackup", `Réglages${JSON_END}`, "google-drive"];
const KIND_NAMES = { profile: "Profil", die: "Dé" } as const;
const SETTINGS: EnvElement = { kind: "settings", id: SETTINGS_ID, name: "Réglages" };
const OTHER = " (autre version)";
/** Pannes qui touchent tout le passage ; les autres ne touchent que leur élément. */
const STOPS: ReadonlySet<string> = new Set(["offline", "revoked", "blocked", "cancelled", "vault"]);
const synced = (e: EnvElement): boolean => e.kind === "profile" || e.kind === "die";

const text = (s: string): Promise<string> => webCryptoHasher(new Blob([s]));
export const keyOf = (e: Pick<EnvElement, "kind" | "id">): Promise<string> => text(elementKey(e));
export async function contentHash(e: Pick<EnvElement, "name">, files: readonly EnvFile[]): Promise<string> {
  const parts: string[] = [];
  for (const f of files) parts.push(`${f.suffix}\0${await webCryptoHasher(f.data)}`);
  return text(JSON.stringify([e.name, parts.sort()]));
}

export interface Local {
  readonly element: EnvElement;
  /** Null : illisible ici, jamais envoyé ni remplacé. */
  readonly files: readonly EnvFile[] | null;
  readonly hash: string;
}
export async function readLocal(place: EnvironmentPlace, e: EnvElement): Promise<Local> {
  const files = e.unreadable === undefined ? await place.read(e).then((f) => checked(e, f)).catch(() => null) : null;
  return { element: e, files, hash: files === null ? "" : await contentHash(e, files) };
}
/** Profils et dés du poste. `idle` : attendu entre deux, pour ne rien lire pendant que l'enseignant écrit. */
export async function localElements(place: EnvironmentPlace, idle: () => Promise<void> = async () => undefined): Promise<Map<string, Local>> {
  const out = new Map<string, Local>();
  await idle();
  for (const e of (await place.list()).filter(synced)) {
    await idle();
    out.set(await keyOf(e), await readLocal(place, e));
  }
  return out;
}

/** Réglages du poste, tels qu'ils partiraient. */
export const localSettings = async (place: EnvironmentPlace): Promise<SettingValues> => (await settingsOf(await place.read(SETTINGS))) ?? {};
const ordered = (v: SettingValues): string => JSON.stringify(Object.entries(v).sort(([x], [y]) => x.localeCompare(y)));

/** Ce qui n'est pas encore dans le Drive, par son nom. Sans réseau. */
export async function waiting(d: Pick<SyncDeps, "place" | "memory" | "removed" | "idle">): Promise<string[]> {
  const { bases, values } = d.memory;
  const local = await localElements(d.place, d.idle);
  const out: string[] = [];
  for (const [key, l] of local) if (l.files !== null && bases[key]?.hash !== l.hash) out.push(l.element.name);
  for (const g of d.removed()) {
    const key = await text(g);
    const b = bases[key];
    if (b !== undefined && b.deleted !== true && !local.has(key)) out.push(`suppression de ${b.name}`);
  }
  if (ordered(await localSettings(d.place)) !== ordered(values ?? {})) out.push(SETTINGS.name);
  return out;
}

interface Remote {
  readonly file: CloudFile;
  readonly hash: string;
  readonly deleted: boolean;
}
interface Fetched {
  readonly element: EnvElement;
  readonly files: readonly EnvFile[];
}

export async function syncOnce(d: SyncDeps): Promise<SyncReport> {
  const { port, place, memory } = d;
  const { bases } = memory;
  const notes: string[] = [];
  let failed = false;

  const listed = (await port.list()).filter((f) => f.kind === "env" && typeof f.props["key"] === "string");
  // Un remplacement coupé avant la corbeille : on le termine.
  const superseded = new Set(listed.map((f) => f.props["of"]));
  const remote = new Map<string, Remote[]>();
  for (const file of listed) {
    if (superseded.has(file.id)) {
      await port.trash(file.id);
      continue;
    }
    const key = file.props["key"]!;
    remote.set(key, [...(remote.get(key) ?? []), { file, hash: file.props["hash"] ?? "", deleted: file.props["deleted"] === "1" }]);
  }
  // Les gestes d'abord : un geste fait pendant la lecture du poste attend le passage suivant.
  const gestures = new Map<string, string>();
  for (const g of d.removed()) gestures.set(await text(g), g);
  const local = await localElements(place, d.idle);

  const put = (key: string, b: Base): void => {
    const was = bases[key];
    if (was !== undefined && was.hash === b.hash && was.id === b.id && was.name === b.name && was.deleted === b.deleted) return;
    bases[key] = b;
    d.save();
  };
  const forget = (key: string): void => {
    delete bases[key];
    d.save();
  };
  /** Relu au moment d'agir : un élément supprimé pendant que le passage attendait n'est pas pris pour un absent. */
  const gestureOf = async (key: string): Promise<string | undefined> => {
    for (const g of d.removed()) if ((await text(g)) === key) return g;
    return undefined;
  };
  async function upload(name: string, props: Record<string, string>, data: Blob): Promise<CloudFile> {
    const file = await port.upload("env", name, props, data);
    const server = Date.parse(file.modified);
    if (!Number.isNaN(server)) memory.skew = server - d.now().getTime();
    return file;
  }

  async function send(key: string, l: Local, over: CloudFile | null): Promise<void> {
    const { blob, skipped } = await writeBackup({ read: async () => l.files! }, [l.element], [], { appVersion: APP, now: d.now().toISOString() });
    if (skipped.length > 0) return void notes.push(`« ${l.element.name} » ne peut pas être envoyé.`);
    const name = `${KIND_NAMES[l.element.kind as keyof typeof KIND_NAMES]} - ${l.element.name}${FILE_END}`;
    let file: CloudFile;
    try {
      file = await upload(name, { key, hash: l.hash, ...(over === null ? {} : { of: over.id }) }, blob);
    } catch (e) {
      if (!(e instanceof CloudError) || e.code !== "too-big") throw e;
      return void notes.push(`« ${l.element.name} » : ${e.message}`);
    }
    put(key, { hash: l.hash, id: file.id, name: l.element.name });
    if (over !== null) await port.trash(over.id);
  }

  /** Contrôlé comme une sauvegarde venue d'un inconnu ; null : refusé (abîmé, ou d'une version plus récente). */
  async function fetch(key: string, r: Remote): Promise<Fetched | null> {
    const blob = await port.download(r.file.id);
    try {
      const backup = await openBackup(blobSource(blob));
      const [element, ...more] = await backup.list();
      if (element === undefined || more.length > 0 || !synced(element) || (await keyOf(element)) !== key) throw new Error("fichier inattendu");
      const files = await backup.examine(element);
      if (files !== null) return { element, files };
    } catch {
      // dit ci-dessous
    }
    notes.push(`« ${r.file.name} » n'a pas pu être lu : il reste dans Google Drive, rien ne change ici.`);
    return null;
  }

  /** Vrai : pas de place pour un dé de plus. */
  const full = (e: EnvElement): boolean => {
    if (e.kind !== "die") return false;
    const dice = [...local.values()].map((l) => l.element).filter((x) => x.kind === "die");
    if (dice.some((x) => x.id === e.id) || dice.length < MY_DICE_MAX) return false;
    notes.push(`« ${e.name} » reste dans Google Drive : RoomBoard garde ${MY_DICE_MAX} dés au plus sur un poste.`);
    return true;
  };

  /** Écrit, relit, puis fait relire l'application aussitôt : ce que l'enseignant change ensuite reste à envoyer. */
  async function write(element: EnvElement, files: readonly EnvFile[]): Promise<Local> {
    await place.write(element, files);
    const l = await readLocal(place, element);
    await d.applied();
    return l;
  }
  /** L'empreinte de ce que le poste a à cet instant ; undefined : absent. */
  async function now(e: EnvElement): Promise<string | undefined> {
    const found = (await place.list()).find((x) => x.kind === e.kind && x.id === e.id);
    return found === undefined ? undefined : (await readLocal(place, found)).hash;
  }
  /**
   * `seen` : ce que le poste avait quand la décision a été prise. Changé depuis (pendant le réseau ou un brouillon ouvert) :
   * rien n'est écrit, le passage suivant gardera les deux. Faux : rien reçu.
   */
  async function receive(key: string, element: EnvElement, files: readonly EnvFile[], file: CloudFile, seen: string | undefined): Promise<boolean> {
    await d.idle();
    if ((await now(element)) !== seen) return false;
    const l = await write(element, files);
    if (l.files === null) return false;
    local.set(key, l);
    put(key, { hash: l.hash, id: file.id, name: element.name });
    return true;
  }

  /**
   * Une seconde version, gardée à côté sous un nom qui la dit, puis envoyée. L'identifiant vient du contenu : refaire le même
   * conflit, ici ou ailleurs, ne fait pas une copie de plus. Faux : elle n'a pas pu être gardée.
   */
  async function keepCopy(e: EnvElement, files: readonly EnvFile[], hash: string): Promise<boolean> {
    const id = `${e.id}-autre-${hash.slice(0, 8)}`;
    const key = await keyOf({ kind: e.kind, id });
    if (local.has(key) || remote.get(key)?.some((r) => !r.deleted) === true) return true;
    const base = e.kind === "die" ? [...e.name].slice(0, DIE_NAME_MAX - OTHER.length).join("").trimEnd() : e.name;
    const copy: EnvElement = { kind: e.kind, id, name: `${base}${OTHER}` };
    if (full(copy)) return false;
    // Jamais sous un brouillon ouvert.
    await d.idle();
    const l = await write(copy, files);
    if (l.files === null) return false;
    local.set(key, l);
    notes.push(`« ${e.name} » a changé sur deux postes : les deux versions sont gardées, la seconde sous « ${copy.name} ».`);
    await element(key);
    return true;
  }

  async function element(key: string): Promise<void> {
    const l = local.get(key);
    const b = bases[key];
    const all = remote.get(key) ?? [];
    // La même règle sur tous les postes : sinon chacun jetterait la version que l'autre garde.
    const alive = all.filter((r) => !r.deleted).sort((x, y) => x.file.id.localeCompare(y.file.id));
    const tombs = all.filter((r) => r.deleted);
    const main = alive[0];
    // Deux fichiers vivants : deux postes ont envoyé en même temps.
    for (const other of alive.slice(1)) {
      if (other.hash !== main!.hash) {
        const got = await fetch(key, other);
        if (got === null || !(await keepCopy(got.element, got.files, other.hash))) continue;
      }
      await port.trash(other.file.id);
    }
    if (main !== undefined) for (const t of tombs) await port.trash(t.file.id);
    const known = b !== undefined && b.deleted !== true;
    const gesture = l === undefined ? await gestureOf(key) : gestures.get(key);
    const settled = (): void => {
      if (gesture !== undefined) d.settled(gesture);
    };
    // Revenu depuis le geste (retour en arrière, nouvel enregistrement) : il n'y a plus rien à supprimer.
    if (l !== undefined && gesture !== undefined && (await now(l.element)) !== undefined) settled();
    if (l !== undefined && l.files === null) return void notes.push(`« ${l.element.name} » est illisible sur cet ordinateur : laissé tel quel.`);

    if (l === undefined) {
      if (main === undefined) {
        if (tombs[0] !== undefined) put(key, { hash: "", id: tombs[0].file.id, name: b?.name ?? tombs[0].file.name, deleted: true });
        else if (b !== undefined) forget(key);
        return settled();
      }
      // Supprimé ici dans RoomBoard, et inchangé ailleurs : la marque le dit aux autres postes.
      if (gesture !== undefined && known && (b.id === main.file.id || b.hash === main.hash)) {
        const mark = await upload(main.file.name, { key, deleted: "1", of: main.file.id }, new Blob([]));
        put(key, { hash: "", id: mark.id, name: b.name, deleted: true });
        settled();
        return port.trash(main.file.id);
      }
      const got = await fetch(key, main);
      if (got === null || full(got.element)) return;
      if (gesture !== undefined) notes.push(`« ${got.element.name} », supprimé ici mais changé ailleurs, est revenu.`);
      if (await receive(key, got.element, got.files, main.file, undefined)) settled();
      return;
    }

    /** Changé ici pendant une attente du réseau : au passage suivant. */
    const moved = async (): Promise<boolean> => (await readLocal(place, l.element)).hash !== l.hash;
    if (main === undefined) {
      const tomb = tombs[0];
      // Neuf, ou jeté à la main dans le Drive : ce n'est pas une suppression faite dans RoomBoard.
      if (tomb === undefined) return send(key, l, null);
      // Supprimé ailleurs et inchangé ici : retiré sans question.
      if (known && b.hash === l.hash) {
        await d.idle();
        if (await moved()) return;
        await place.remove(l.element);
        local.delete(key);
        await d.applied();
        return put(key, { hash: "", id: tomb.file.id, name: l.element.name, deleted: true });
      }
      if (known) notes.push(`« ${l.element.name} », supprimé ailleurs mais changé ici, est gardé.`);
      return send(key, l, tomb.file);
    }
    if (main.hash === l.hash) return put(key, { hash: l.hash, id: main.file.id, name: l.element.name });
    // Le même fichier qu'au dernier passage : le Drive n'a pas changé.
    if (known && b.id === main.file.id) return b.hash === l.hash ? undefined : send(key, l, main.file);
    const got = await fetch(key, main);
    if (got === null || (await moved())) return;
    // Changé des deux côtés : la version d'ici est mise à côté, celle du Drive prend sa place.
    if (!(known && b.hash === l.hash) && !(await keepCopy(l.element, l.files!, l.hash))) return;
    await receive(key, { ...got.element, id: l.element.id }, got.files, main.file, l.hash);
  }

  /** Un seul fichier pour tous les réglages : fusion clé par clé. */
  async function settings(): Promise<void> {
    const key = await keyOf(SETTINGS);
    const read: { readonly file: CloudFile; readonly values: SettingValues; readonly at: Readonly<Record<string, unknown>> }[] = [];
    for (const r of (remote.get(key) ?? []).filter((x) => !x.deleted).sort((x, y) => x.file.modified.localeCompare(y.file.modified))) {
      const blob = await port.download(r.file.id);
      const values = await settingsOf([{ suffix: JSON_END, data: blob }]);
      if (values === null) {
        notes.push("Des réglages du Drive n'ont pas pu être lus : ils restent dans Google Drive.");
        continue;
      }
      read.push({ file: r.file, values, at: (JSON.parse(await blob.text()) as { at?: Record<string, unknown> }).at ?? {} });
    }
    // D'abord tout ce qui vient d'ailleurs, ensuite ce poste : rien ne s'intercale entre sa lecture et son écriture.
    await d.idle();
    const mine = await localSettings(place);
    const base = memory.values;
    const dates = d.dates();
    const skew = memory.skew ?? 0;
    const hereAt = (k: string): number => (dates[k] !== undefined && dates[k].v === (mine[k] ?? null) ? dates[k].at : d.now().getTime()) + skew;
    const merged: Record<string, string> = { ...mine };
    const at: Record<string, number> = {};
    for (const k of Object.keys({ ...base, ...mine })) if (base !== undefined && mine[k] !== base[k]) at[k] = hereAt(k);
    for (const r of read) {
      for (const k of new Set([...Object.keys(merged), ...Object.keys(r.values), ...Object.keys(r.at)])) {
        const [here, there, was] = [merged[k], r.values[k], base?.[k]];
        // Seul fichier, et tel que ce poste l'a laissé : sa date, peut-être prise à une horloge fausse, ne vaut rien.
        // Deux fichiers (envois croisés) : tout se compare.
        if (read.length === 1 && base !== undefined && there === was && r.at[k] === memory.at?.[k]) {
          if (typeof r.at[k] === "number") at[k] ??= r.at[k] as number;
          continue;
        }
        const theirs = typeof r.at[k] === "number" ? (r.at[k] as number) : Date.parse(r.file.modified);
        // Sans base (ce poste arrive), le Drive l'emporte.
        // « there === was » : inchangé ailleurs, sauf si sa date dit qu'on y est revenu après le changement d'ici.
        const newer = (there !== was || typeof r.at[k] === "number") && theirs > (at[k] ?? hereAt(k));
        const take = here === there ? false : base === undefined ? there !== undefined : here === was || newer;
        if (take) {
          if (there === undefined) delete merged[k];
          else merged[k] = there;
        }
        if (take || (here === there && at[k] === undefined && typeof r.at[k] === "number")) at[k] = theirs;
      }
    }
    if (ordered(merged) !== ordered(mine)) {
      await place.write(SETTINGS, [settingsFile(merged)]);
      await d.applied();
    }
    const [first, ...more] = read;
    // Ce que le Drive a est arrivé ici : gardé avant l'envoi, pour qu'un Drive plein ne fasse pas tout reprendre de lui.
    if (first !== undefined && base === undefined) {
      memory.values = first.values;
      d.save();
    }
    if (first === undefined && Object.keys(merged).length === 0) {
      memory.values = merged;
      memory.at = at;
      return d.save();
    }
    // L'heure du Drive encore inconnue : un envoi la donne.
    if (first === undefined || more.length > 0 || memory.skew === undefined || ordered(first.values) !== ordered(merged)) {
      const doc = JSON.parse(await settingsFile(merged).data.text()) as object;
      await upload(SETTINGS_FILE, { key, ...(first === undefined ? {} : { of: first.file.id }) }, jsonBlob({ ...doc, at }));
      for (const r of read) await port.trash(r.file.id);
    }
    memory.values = merged;
    memory.at = at;
    d.save();
  }

  const settingsKey = await keyOf(SETTINGS);
  const keys = [...new Set([...local.keys(), ...remote.keys(), ...Object.keys(bases), ...gestures.keys()])].filter((k) => k !== settingsKey);
  /** Drive plein : les envois échouent, les réceptions continuent ; dit à la fin du passage. */
  let refused: CloudError | undefined;
  // Les réglages en dernier : le profil choisi doit déjà être arrivé.
  for (const key of [...keys, settingsKey]) {
    await d.idle();
    try {
      await (key === settingsKey ? settings() : element(key));
    } catch (e) {
      if (e instanceof CloudError && STOPS.has(e.code)) throw e;
      if (e instanceof CloudError && e.code === "quota") refused = e;
      const name = local.get(key)?.element.name ?? bases[key]?.name ?? remote.get(key)?.[0]?.file.name ?? SETTINGS.name;
      notes.push(`« ${name} » n'a pas pu être synchronisé. RoomBoard réessaiera.`);
      failed = true;
    }
  }
  if (refused !== undefined) throw refused;
  return { notes, ...(failed ? { failed } : {}) };
}
