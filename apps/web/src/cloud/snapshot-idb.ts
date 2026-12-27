/** La copie du poste d'avant la connexion (OU4), dans IndexedDB : elle survit à une fermeture et ne quitte jamais le poste. */
import { finished, lazyDb, result } from "../platform/idb";
import type { Snapshot, SnapshotStore } from "./session";

// vocabulaire : noms techniques, jamais montrés
const SNAPSHOT_DB = "roomboard-avant-connexion";
const [STORE, KEY] = ["copie", "poste"];

export function idbSnapshots(factory: IDBFactory): SnapshotStore {
  const db = lazyDb(factory, SNAPSHOT_DB, 1, (base) => void base.createObjectStore(STORE));
  const run = async <T>(mode: IDBTransactionMode, act: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> => {
    const tx = (await db()).transaction(STORE, mode);
    const done = finished(tx);
    const out = result(act(tx.objectStore(STORE)));
    await done;
    return out;
  };
  return {
    load: async () => ((await run<unknown>("readonly", (s) => s.get(KEY))) as Snapshot | undefined) ?? null,
    save: async (snapshot) => void (await run("readwrite", (s) => s.put(snapshot, KEY))),
    clear: async () => void (await run("readwrite", (s) => s.delete(KEY))),
  };
}
