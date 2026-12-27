/**
 * Synchronisation d'un poste avec le Drive (OU4). Un fichier par élément, contrôlé comme une sauvegarde (OU3). Règles :
 *  - rien n'est réécrit : un fichier neuf nomme celui qu'il remplace (`of`), seul celui-là va à la corbeille ;
 *  - changé des deux côtés : les deux versions restent ;
 *  - supprimé ailleurs : rien n'est retiré ici sans que l'enseignant le demande.
 * La base (`Bases`) dit ce que ce poste et le Drive avaient en commun au dernier passage.
 */
import { MY_DICE_MAX } from "../app/my-dice";
import { openBackup, writeBackup } from "../environment/backup-file";
import { checked, portable, settingsFile, settingsOf, SETTINGS_ID, type SettingValues } from "../environment/content";
import { elementKey, type EnvElement, type EnvFile, type EnvironmentPlace, type EnvKind } from "../environment/place";
import { blobSource } from "../platform/zip-stored";
import { CloudError, type CloudFile, type CloudPort } from "./port";

export interface Base {
  readonly hash: string;
  /** Fichier du Drive vu en dernier. */
  readonly id: string;
  readonly name: string;
  readonly deleted?: true;
  readonly values?: SettingValues;
}
export type Bases = Record<string, Base>;
/** Supprimé sur un autre poste (ou jeté dans le Drive) : à l'enseignant de dire. */
export interface Pending {
  readonly key: string;
  readonly element: EnvElement;
  /** La marque de suppression ; null : le fichier a disparu du Drive. */
  readonly fileId: string | null;
}
export interface SyncReport {
  readonly pending: readonly Pending[];
  readonly notes: readonly string[];
}
export interface SyncDeps {
  readonly place: EnvironmentPlace;
  readonly port: CloudPort;
  readonly bases: Bases;
  /** La base a changé : la garder tout de suite, pour qu'une coupure ne refasse rien de travers. */
  save(): void;
  /** Attend que l'enseignant ne touche plus l'écran ; rejette si la synchronisation doit s'arrêter. */
  idle(): Promise<void>;
  /** Le poste vient d'être écrit : l'application relit avant tout, sinon son prochain enregistrement effacerait ce qui est arrivé. */
  applied(): Promise<void>;
  now(): Date;
}

const KIND_NAMES: Readonly<Record<EnvKind, string>> = { settings: "Réglages", profile: "Profil", resource: "Ressource", background: "Fond", die: "Dé" };
// vocabulaire : nom de fichier et type technique, jamais montrés
const FILE_END = ".rbbackup";
const APP = "google-drive";

const hex = async (data: BufferSource): Promise<string> =>
  [...new Uint8Array(await crypto.subtle.digest("SHA-256", data))].map((b) => b.toString(16).padStart(2, "0")).join("");
const text = (s: string): Promise<string> => hex(new TextEncoder().encode(s));
/** Le même élément sur deux postes, même quand son nom de fichier change d'un système à l'autre. */
export const keyOf = (e: Pick<EnvElement, "kind" | "id">): Promise<string> => text(elementKey(e.kind === "profile" ? e : { kind: e.kind, id: portable(e.id) }));
export async function contentHash(e: Pick<EnvElement, "name">, files: readonly EnvFile[]): Promise<string> {
  const parts: string[] = [];
  for (const f of files) parts.push(`${f.suffix}\0${await hex(await f.data.arrayBuffer())}`);
  return text(JSON.stringify([e.name, parts.sort()]));
}

export interface Local {
  readonly element: EnvElement;
  /** Vide : illisible ici, jamais envoyé ni remplacé. */
  readonly files: readonly EnvFile[] | null;
  readonly hash: string;
}
export async function readLocal(place: EnvironmentPlace, e: EnvElement): Promise<Local> {
  const files = e.unreadable === undefined ? await place.read(e).then((f) => checked(e, f)).catch(() => null) : null;
  return { element: e, files, hash: files === null ? "" : await contentHash(e, files) };
}
/** `idle` : attendu avant la liste et entre deux éléments, pour ne rien lire pendant que l'enseignant écrit. */
export async function localElements(place: EnvironmentPlace, idle: () => Promise<void> = async () => undefined): Promise<Map<string, Local>> {
  const out = new Map<string, Local>();
  await idle();
  for (const e of await place.list()) {
    await idle();
    out.set(await keyOf(e), await readLocal(place, e));
  }
  return out;
}

/** Ce qui n'est pas encore dans le Drive, par son nom. Sans réseau. */
export async function waiting(place: EnvironmentPlace, bases: Bases, idle?: () => Promise<void>): Promise<string[]> {
  const local = await localElements(place, idle);
  const out: string[] = [];
  for (const [key, l] of local) if (l.files !== null && (bases[key]?.hash !== l.hash)) out.push(l.element.name);
  for (const [key, b] of Object.entries(bases)) if (b.deleted !== true && !local.has(key)) out.push(b.name);
  return out;
}

interface Remote {
  readonly file: CloudFile;
  readonly hash: string;
  readonly deleted: boolean;
}

export async function syncOnce(d: SyncDeps): Promise<SyncReport> {
  const { port, place, bases } = d;
  const notes: string[] = [];
  const pending: Pending[] = [];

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
  const local = await localElements(place, d.idle);

  const put = (key: string, b: Base): void => {
    bases[key] = b;
    d.save();
  };
  const forget = (key: string): void => {
    delete bases[key];
    d.save();
  };
  const fileName = (e: EnvElement): string => `${KIND_NAMES[e.kind]} - ${e.name}${FILE_END}`;

  async function send(key: string, l: Local, over: CloudFile | null, values?: SettingValues): Promise<void> {
    const { blob, skipped } = await writeBackup({ read: async () => l.files! }, [l.element], [], { appVersion: APP, now: d.now().toISOString() });
    if (skipped.length > 0) return void notes.push(`« ${l.element.name} » ne peut pas être envoyé.`);
    let file: CloudFile;
    try {
      file = await port.upload("env", fileName(l.element), { key, hash: l.hash, ...(over === null ? {} : { of: over.id }) }, blob);
    } catch (e) {
      if (!(e instanceof CloudError) || e.code !== "too-big") throw e;
      return void notes.push(`« ${l.element.name} » : ${e.message}`);
    }
    put(key, { hash: l.hash, id: file.id, name: l.element.name, ...(values === undefined ? {} : { values }) });
    if (over !== null) await port.trash(over.id);
  }

  /** Contrôlé comme une sauvegarde venue d'un inconnu ; null : refusé. */
  async function fetch(key: string, r: Remote): Promise<{ element: EnvElement; files: readonly EnvFile[] } | null> {
    const blob = await port.download(r.file.id);
    try {
      const backup = await openBackup(blobSource(blob));
      const [element, ...more] = await backup.list();
      if (element === undefined || more.length > 0 || (await keyOf(element)) !== key) throw new Error("fichier inattendu");
      const files = await backup.examine(element);
      if (files !== null) return { element, files };
    } catch {
      // dit ci-dessous
    }
    notes.push(`« ${r.file.name} » n'a pas pu être lu : il reste dans Google Drive, rien ne change ici.`);
    return null;
  }

  const full = async (e: EnvElement): Promise<boolean> => {
    if (e.kind !== "die" || (await place.list()).filter((x) => x.kind === "die").length < MY_DICE_MAX) return false;
    notes.push(`« ${e.name} » n'est pas arrivé : RoomBoard garde ${MY_DICE_MAX} dés au plus.`);
    return true;
  };
  /** Écrit ici ce qui vient du Drive, puis note ce que le poste en a gardé. */
  async function receive(key: string, element: EnvElement, files: readonly EnvFile[], fileId: string): Promise<void> {
    await place.write(element, files);
    // L'empreinte avant la relecture : ce que l'enseignant change pendant qu'elle dure reste à envoyer.
    const now = (await place.list()).find((x) => x.kind === element.kind && x.id === element.id) ?? element;
    const l = await readLocal(place, now);
    local.set(key, l);
    put(key, { hash: l.hash, id: fileId, name: now.name });
    await d.applied();
  }
  /** La version d'ailleurs, gardée à côté sous un nom qui la dit. */
  async function keepBoth(key: string, r: Remote): Promise<boolean> {
    const got = await fetch(key, r);
    if (got === null) return false;
    const e = got.element;
    // L'identifiant de la copie vient du contenu gardé : refaire le même conflit, ici ou ailleurs, ne fait pas une copie de plus.
    const mark = r.hash.slice(0, 8);
    const id = e.kind === "resource" ? `${e.id} (autre version ${mark})` : `${e.id}-autre-${mark}`;
    const names = new Set([...local.values()].map((x) => x.element.name));
    let name = `${e.name} (autre version)`;
    for (let n = 2; names.has(name); n++) name = `${e.name} (autre version ${n})`;
    const copy: EnvElement = { kind: e.kind, id, name };
    const copyKey = await keyOf(copy);
    // Déjà gardée, ici ou dans le Drive. Une copie que l'enseignant a supprimée depuis ne compte pas.
    if (local.has(copyKey) || remote.get(copyKey)?.some((x) => !x.deleted) === true) return true;
    if (await full(e)) return false;
    await place.write(copy, got.files);
    const l = await readLocal(place, (await place.list()).find((x) => x.kind === copy.kind && x.id === copy.id) ?? copy);
    local.set(copyKey, l);
    await d.applied();
    notes.push(`« ${e.name} » a changé sur deux postes : la version d'ailleurs est gardée sous « ${l.element.name} ».`);
    if (l.files !== null) await send(copyKey, l, null);
    return true;
  }

  async function element(key: string): Promise<void> {
    const l = local.get(key);
    const b = bases[key];
    if (l !== undefined && l.files === null) return void notes.push(`« ${l.element.name} » est illisible sur cet ordinateur : laissé tel quel.`);
    const all = remote.get(key) ?? [];
    // La même règle sur tous les postes : sinon chacun jetterait la version que l'autre garde.
    const alive = all.filter((r) => !r.deleted).sort((x, y) => x.file.id.localeCompare(y.file.id));
    const tombs = all.filter((r) => r.deleted);
    const main = alive[0];
    // Deux fichiers vivants : deux postes ont envoyé en même temps.
    for (const other of alive) {
      if (other === main) continue;
      if (other.hash === main!.hash || (await keepBoth(key, other))) await port.trash(other.file.id);
    }
    if (main !== undefined) for (const t of tombs) await port.trash(t.file.id);
    const known = b !== undefined && b.deleted !== true;

    if (l === undefined) {
      if (main === undefined) {
        if (tombs[0] !== undefined) put(key, { hash: "", id: tombs[0].file.id, name: b?.name ?? tombs[0].file.name, deleted: true });
        else if (b !== undefined) forget(key);
        return;
      }
      if (known && (b.id === main.file.id || b.hash === main.hash)) {
        // Supprimé ici : la marque le dit aux autres postes, qui demanderont.
        const mark = await port.upload("env", main.file.name, { key, deleted: "1", of: main.file.id }, new Blob([]));
        put(key, { hash: "", id: mark.id, name: b.name, deleted: true });
        await port.trash(main.file.id);
        return;
      }
      const got = await fetch(key, main);
      if (got === null || (await full(got.element))) return;
      if (known) notes.push(`« ${got.element.name} », supprimé ici mais changé ailleurs, est revenu.`);
      return receive(key, got.element, got.files, main.file.id);
    }

    if (main === undefined) {
      const tomb = tombs[0];
      if (tomb === undefined) {
        if (known && b.hash === l.hash) return void pending.push({ key, element: l.element, fileId: null });
        return send(key, l, null);
      }
      if (b?.deleted === true && b.id === tomb.file.id) return send(key, l, tomb.file);
      if (known && b.hash !== l.hash) {
        notes.push(`« ${l.element.name} », supprimé ailleurs mais changé ici, est gardé.`);
        return send(key, l, tomb.file);
      }
      return void pending.push({ key, element: l.element, fileId: tomb.file.id });
    }
    if (main.hash === l.hash) return put(key, { hash: l.hash, id: main.file.id, name: l.element.name });
    // Le même fichier qu'au dernier passage : le Drive n'a pas changé, même si ce poste écrit le contenu à sa façon.
    if (known && b.id === main.file.id) return b.hash === l.hash ? undefined : send(key, l, main.file);
    if (known && b.hash === l.hash) {
      const got = await fetch(key, main);
      // Changé ici pendant le téléchargement : au prochain passage, ce sera un conflit.
      if (got === null || (await readLocal(place, l.element)).hash !== l.hash) return;
      return receive(key, { ...got.element, id: l.element.id }, got.files, main.file.id);
    }
    if (await keepBoth(key, main)) await send(key, l, main.file);
  }

  /** Un seul élément pour tous les réglages : fusion clé par clé. */
  async function settings(key: string): Promise<void> {
    const base = bases[key]?.values;
    const all = (remote.get(key) ?? []).filter((r) => !r.deleted).sort((x, y) => x.file.id.localeCompare(y.file.id));
    // D'abord tout ce qui vient d'ailleurs, ensuite ce poste : rien ne s'intercale entre sa lecture et son écriture.
    const read: { readonly r: Remote; readonly values: SettingValues }[] = [];
    for (const r of all) {
      const got = await fetch(key, r);
      const values = got === null ? null : await settingsOf(got.files);
      if (values !== null) read.push({ r, values });
    }
    const element: EnvElement = { kind: "settings", id: SETTINGS_ID, name: KIND_NAMES.settings };
    const listed = (await place.list()).find((e) => e.kind === "settings");
    const mine: SettingValues = listed === undefined ? {} : ((await settingsOf(await place.read(listed))) ?? {});
    const merged: Record<string, string> = { ...mine };
    const lost: Remote[] = [];
    for (const { r, values } of read) {
      let clash = false;
      for (const k of new Set([...Object.keys(merged), ...Object.keys(values)])) {
        const [here, there, was] = [merged[k], values[k], base?.[k]];
        if (here === there) continue;
        // Sans base (ce poste arrive), le Drive l'emporte ; l'ancien d'ici reste dans la copie faite à la connexion.
        if (base === undefined) {
          if (there !== undefined) merged[k] = there;
        } else if (here === was) {
          if (there === undefined) delete merged[k];
          else merged[k] = there;
        } else if (there !== was) clash = true;
      }
      if (clash) lost.push(r);
    }
    const ordered = (v: SettingValues): string => JSON.stringify(Object.entries(v).sort(([x], [y]) => x.localeCompare(y)));
    const received = ordered(merged) !== ordered(mine);
    if (received) await place.write(element, [settingsFile(merged)]);
    if (Object.keys(merged).length === 0) return void (received && (await d.applied()));
    const now = await readLocal(place, element);
    if (received) await d.applied();
    for (const { r } of read.filter((x) => lost.includes(x.r))) {
      await port.keepAside(r.file.id, `Réglages (autre version, ${d.now().toISOString().slice(0, 10)})${FILE_END}`);
      notes.push("Un réglage a changé sur deux postes : celui d'ici est gardé, l'autre version reste dans Google Drive.");
    }
    // Un fichier illisible reste où il est : il n'est ni remplacé ni mis à la corbeille.
    const live = read.filter((x) => !lost.includes(x.r));
    const first = live[0];
    if (first !== undefined && live.length === 1 && ordered(first.values) === ordered(merged)) return put(key, { hash: now.hash, id: first.r.file.id, name: element.name, values: merged });
    await send(key, now, first?.r.file ?? null, merged);
    for (const x of live.slice(1)) await port.trash(x.r.file.id);
  }

  const settingsKey = await keyOf({ kind: "settings", id: SETTINGS_ID });
  // Les réglages en dernier : le profil choisi doit déjà être arrivé.
  const keys = [...new Set([...local.keys(), ...remote.keys(), ...Object.keys(bases)])].filter((k) => k !== settingsKey);
  for (const key of [...keys, settingsKey]) {
    await d.idle();
    await (key === settingsKey ? settings(key) : element(key));
  }
  return { pending, notes };
}

/** « Supprimer ici aussi » ou « Garder ». */
export async function resolvePending(d: Pick<SyncDeps, "place" | "bases" | "save" | "applied">, p: Pending, choice: "delete" | "keep"): Promise<void> {
  if (choice === "delete") {
    await d.place.remove(p.element);
    await d.applied();
    if (p.fileId === null) delete d.bases[p.key];
    else d.bases[p.key] = { hash: "", id: p.fileId, name: p.element.name, deleted: true };
  } else if (p.fileId === null) delete d.bases[p.key]; // le prochain passage le renvoie
  else d.bases[p.key] = { hash: "", id: p.fileId, name: p.element.name, deleted: true }; // « recréé » : renvoyé au prochain passage
  d.save();
}
