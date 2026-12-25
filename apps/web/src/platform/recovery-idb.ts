/**
 * OT34 (C1) : copies de reprise du navigateur, dans IndexedDB. Vivant ou mort se lit dans un verrou (Web Locks) : chaque
 * page en tient un à son nom, que le navigateur rend quand elle disparaît, même tuée. Une copie n'est proposée que si le
 * verrou de sa page se prend ; tenu ensuite ici, aucune autre fenêtre ne la propose. Départ normal (`farewell`) : une page
 * qui se ferme n'a pas le temps d'attendre une base ; une marque synchrone dit que ses copies ne sont plus voulues.
 */
import type { KeyValue } from "../profile-store";
import type { FileHandleLike, SaveTarget } from "./files";
import { finished, lazyDb, result } from "./idb";
import { RECOVERY_KEEP_MS, type CopyTarget, type OrphanCopy, type RecoveryStore } from "./recovery-store";

interface Row {
  readonly owner: string;
  readonly saved: number;
  readonly bytes: Uint8Array;
  readonly total: number;
  readonly target: CopyTarget | null;
}

/** Sous-ensemble de `navigator.locks`. */
export interface LocksLike {
  request(name: string, o: { readonly ifAvailable: true }, cb: (lock: unknown) => Promise<void> | undefined): Promise<unknown>;
}

const DB = "roomboard-reprise";
const DOCUMENTS = "documents";
const MEDIA = "medias";
const lockOf = (owner: string): string => `roomboard-reprise:${owner}`;
export const LEFT_KEY = "roomboard.reprise.quittees";

export interface IdbRecoveryDeps {
  readonly factory: IDBFactory;
  readonly locks: LocksLike;
  readonly marks: KeyValue;
  readonly owner: string;
  readonly now?: () => number;
}

export interface IdbRecoveryStore extends RecoveryStore {
  /** La page part, et l'utilisateur a accepté de perdre ses changements : ces copies ne se proposeront pas. */
  farewell(copies: readonly string[]): void;
}

/** Plage des clés d'une copie : `<copie>/…`. */
const under = (copy: string): IDBKeyRange => IDBKeyRange.bound(`${copy}/`, `${copy}0`, false, true); // « 0 » suit « / »

export function createIdbRecoveryStore(d: IdbRecoveryDeps): IdbRecoveryStore {
  const now = d.now ?? Date.now;
  const open = lazyDb(d.factory, DB, 1, (db) => {
    db.createObjectStore(DOCUMENTS);
    db.createObjectStore(MEDIA);
  });
  const held = new Set<string>();
  /** Prend le verrou de `owner` pour toute la vie de la page ; faux s'il est tenu ailleurs. */
  const hold = (owner: string): Promise<boolean> =>
    new Promise((resolve, reject) => {
      if (held.has(owner)) return resolve(true);
      d.locks
        .request(lockOf(owner), { ifAvailable: true }, (lock) => {
          if (lock === null) return void resolve(false);
          held.add(owner);
          resolve(true);
          return new Promise<void>(() => undefined);
        })
        .catch(reject);
    });
  // `strict` : écrit sur le disque avant d'être dit fini, sinon une coupure de courant perdrait les dernières copies.
  const change = async (f: (documents: IDBObjectStore, media: IDBObjectStore) => void): Promise<void> => {
    const tx = (await open()).transaction([DOCUMENTS, MEDIA], "readwrite", { durability: "strict" });
    const done = finished(tx);
    f(tx.objectStore(DOCUMENTS), tx.objectStore(MEDIA));
    return done;
  };
  const drop = (copy: string): Promise<void> =>
    change((documents, media) => {
      documents.delete(copy);
      media.delete(under(copy));
    });
  const left = (): string[] => (d.marks.getItem(LEFT_KEY) ?? "").split(" ").filter((x) => x !== "");
  let last = 0;

  return {
    async create() {
      if (!(await hold(d.owner))) throw new Error("verrou de la page refusé");
      return `${d.owner}/${++last}`;
    },
    async orphans() {
      const db = await open();
      const tx = db.transaction([DOCUMENTS, MEDIA], "readonly");
      const [keys, rows, mediaKeys] = await Promise.all([
        result(tx.objectStore(DOCUMENTS).getAllKeys()) as Promise<string[]>,
        result(tx.objectStore(DOCUMENTS).getAll()) as Promise<Row[]>,
        result(tx.objectStore(MEDIA).getAllKeys()) as Promise<string[]>,
      ]);
      const ownerOf = (key: string): string => key.split("/", 1)[0]!;
      const dead = new Set<string>();
      for (const owner of new Set([...keys, ...mediaKeys].map(ownerOf))) if (owner !== d.owner && (await hold(owner))) dead.add(owner);
      const gone = new Set(left());
      const found: OrphanCopy[] = [];
      const complete = new Set<string>();
      for (const [i, id] of keys.entries()) {
        const row = rows[i]!;
        if (!dead.has(row.owner)) continue;
        if (gone.has(id) || now() - row.saved >= RECOVERY_KEEP_MS) continue;
        complete.add(id);
        found.push({ id, saved: row.saved, bytes: row.total });
      }
      // Quittées, trop vieilles, ou médias dont le document n'a jamais été écrit.
      const copyOf = (key: string): string => key.split("/", 2).join("/");
      const all = new Set([...keys, ...mediaKeys].map(copyOf));
      for (const copy of all) if (dead.has(ownerOf(copy)) && !complete.has(copy)) await drop(copy);
      if (gone.size > 0) d.marks.setItem(LEFT_KEY, [...gone].filter((id) => !dead.has(ownerOf(id)) && keys.includes(id)).join(" "));
      return found.sort((a, b) => b.saved - a.saved);
    },
    async putMedia(copy, id, blob, calm, signal) {
      await calm();
      signal.throwIfAborted();
      await change((_, media) => void media.put(blob, `${copy}/${id}`));
    },
    putDocument: (copy, bytes, target, total) =>
      change((documents) => void documents.put({ owner: copy.split("/", 1)[0]!, saved: now(), bytes, total, target } satisfies Row, copy)),
    async readDocument(copy) {
      const row = (await result((await open()).transaction(DOCUMENTS).objectStore(DOCUMENTS).get(copy))) as Row | undefined;
      if (row === undefined) throw new Error("copie absente");
      return row.bytes;
    },
    async readMedia(copy, id) {
      const blob = (await result((await open()).transaction(MEDIA).objectStore(MEDIA).get(`${copy}/${id}`))) as Blob | undefined;
      if (blob === undefined) throw new Error("média absent de la copie");
      return blob;
    },
    async target(copy) {
      const row = (await result((await open()).transaction(DOCUMENTS).objectStore(DOCUMENTS).get(copy))) as Row | undefined;
      return row?.target ? unchanged(row.target) : null;
    },
    drop,
    stamp: async (target: SaveTarget) => (target.kind === "fsa" ? stampOfHandle(target.handle) : target.kind === "download" ? "" : null),
    farewell(copies) {
      if (copies.length === 0) return;
      d.marks.setItem(LEFT_KEY, [...new Set([...left(), ...copies])].join(" "));
      for (const copy of copies) void drop(copy).catch(() => undefined); // souvent fini à temps ; la marque sert sinon
    },
  };
}

/** Fichier d'un document repris, s'il est resté tel quel. Après un redémarrage, le navigateur redemande l'accès : refusé, la
 *  reprise demandera où enregistrer. */
export async function unchanged({ target, stamp }: CopyTarget): Promise<SaveTarget | null> {
  if (target.kind !== "fsa") return target;
  const { handle } = target;
  if (handle.queryPermission !== undefined && (await handle.queryPermission({ mode: "readwrite" })) !== "granted") {
    if ((await handle.requestPermission?.({ mode: "readwrite" })) !== "granted") return null;
  }
  return (await stampOfHandle(handle)) === stamp ? target : null;
}

async function stampOfHandle(handle: FileHandleLike): Promise<string> {
  const f = await handle.getFile();
  return `${f.size}-${f.lastModified}`;
}
