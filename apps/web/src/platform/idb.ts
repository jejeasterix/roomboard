/** Aides IndexedDB partagées (repris de `pending.ts`, C4) : promesses d'une transaction et d'une requête, base ouverte
 *  au premier besoin ; une ouverture refusée n'est pas gardée (l'appel suivant réessaie). */
export const STORAGE_FULL_MESSAGE = "le stockage du navigateur est plein";

const cause = (e: DOMException | Error): Error => (e.name === "QuotaExceededError" ? new Error(STORAGE_FULL_MESSAGE, { cause: e }) : e);

export function finished(tx: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    // L'erreur d'une requête remonte avant l'abandon : `tx.error` est encore vide, la cause est sur la requête (P1-8).
    tx.onerror = (e) => reject(cause((e?.target as IDBRequest | null | undefined)?.error ?? tx.error ?? new Error("IndexedDB : transaction refusée")));
    tx.onabort = () => reject(cause(tx.error ?? new Error("IndexedDB : transaction annulée")));
  });
}

export function result<T>(r: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => reject(r.error ?? new Error("IndexedDB : lecture refusée"));
  });
}

export function lazyDb(factory: IDBFactory, name: string, version: number, upgrade: (db: IDBDatabase) => void): () => Promise<IDBDatabase> {
  let db: Promise<IDBDatabase> | null = null;
  return () => {
    db ??= new Promise<IDBDatabase>((resolve, reject) => {
      const r = factory.open(name, version);
      r.onupgradeneeded = () => upgrade(r.result);
      r.onsuccess = () => resolve(r.result);
      r.onerror = () => reject(r.error ?? new Error("IndexedDB indisponible"));
    }).catch((e: unknown) => {
      db = null;
      throw e;
    });
    return db;
  };
}
