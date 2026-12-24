import { describe, expect, it } from "vitest";
import { finished, STORAGE_FULL_MESSAGE } from "./idb";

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
