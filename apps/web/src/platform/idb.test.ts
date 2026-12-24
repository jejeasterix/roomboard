import { IDBFactory } from "fake-indexeddb";
import { describe, expect, it } from "vitest";
import { finished, lazyDb, STORAGE_FULL_MESSAGE } from "./idb";

const fake = () => ({ error: null as Error | null }) as { error: Error | null; onerror?: (e: unknown) => void; onabort?: (e: unknown) => void };

describe("cause d'une transaction refusée (P1-8)", () => {
  it("l'erreur de la requête, quand la transaction n'en a pas encore", async () => {
    const tx = fake();
    const p = finished(tx as unknown as IDBTransaction);
    const cause = new Error("donnée refusée");
    tx.onerror!({ target: { error: cause } });
    await expect(p).rejects.toBe(cause);
  });
  it.each(["onerror", "onabort"] as const)("stockage plein (%s) : message français", async (on) => {
    const tx = fake();
    const p = finished(tx as unknown as IDBTransaction);
    const quota = new DOMException("The quota has been exceeded.", "QuotaExceededError");
    if (on === "onabort") tx.error = quota;
    tx[on]!({ target: { error: quota } });
    await expect(p).rejects.toThrow(STORAGE_FULL_MESSAGE);
  });
});

describe("ouverture de base (T79)", () => {
  it("une ouverture refusée n'est pas gardée : l'appel suivant réessaie", async () => {
    const real = new IDBFactory();
    let calls = 0;
    const flaky = {
      open(n: string, v?: number) {
        calls += 1;
        if (calls > 1) return real.open(n, v);
        const r = {} as { error: Error; onerror?: () => void };
        r.error = new Error("base bloquée");
        queueMicrotask(() => r.onerror?.());
        return r;
      },
    } as unknown as IDBFactory;
    const open = lazyDb(flaky, "essai", 1, () => undefined);
    await expect(open()).rejects.toThrow("base bloquée");
    (await open()).close();
    expect(calls).toBe(2);
  });
});
