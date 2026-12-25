import { IDBFactory, IDBKeyRange } from "fake-indexeddb";
import { beforeAll, describe, expect, it } from "vitest";
import type { FileHandleLike } from "./files";
import { createIdbRecoveryStore, unchanged, type LocksLike } from "./recovery-idb";
import { RECOVERY_KEEP_MS } from "./recovery-store";

const HASH = "a".repeat(64);
const calm = async (): Promise<void> => undefined;
const live = new AbortController().signal;

/** Un navigateur : une base et des verrous communs ; `page()` en ouvre une, `kill` rend ses verrous comme une page tuée. */
function browser() {
  const factory = new IDBFactory();
  const kv = new Map<string, string>();
  const locks = new Map<string, string>();
  let time = 1_000_000;
  const page = (owner: string) => {
    const like: LocksLike = {
      async request(name, _o, cb) {
        if (locks.has(name)) return cb(null);
        locks.set(name, owner);
        return cb({ name });
      },
    };
    const marks = { getItem: (k: string) => kv.get(k) ?? null, setItem: (k: string, v: string) => void kv.set(k, v), removeItem: (k: string) => void kv.delete(k) };
    return createIdbRecoveryStore({ factory, locks: like, marks, owner, now: () => time });
  };
  const kill = (owner: string): void => {
    for (const [name, by] of locks) if (by === owner) locks.delete(name);
  };
  return { page, kill, wait: (ms: number) => (time += ms) };
}
const write = async (s: ReturnType<ReturnType<typeof browser>["page"]>, text: string): Promise<string> => {
  const copy = await s.create();
  await s.putMedia(copy, HASH, new Blob(["photo"]), calm, live);
  await s.putDocument(copy, new TextEncoder().encode(text), null, 9);
  return copy;
};

describe("copies de reprise dans le navigateur (OT34, C1)", () => {
  beforeAll(() => void Object.assign(globalThis, { IDBKeyRange }));

  it("page vivante : ses copies ne se proposent pas ; tuée : à une seule fenêtre", async () => {
    const b = browser();
    const copy = await write(b.page("a"), "trait");
    expect(await b.page("b").orphans()).toEqual([]);
    b.kill("a");
    const c = b.page("c");
    expect(await c.orphans()).toEqual([{ id: copy, saved: 1_000_000, bytes: 9 }]);
    expect(new TextDecoder().decode(await c.readDocument(copy))).toBe("trait");
    expect(await b.page("d").orphans()).toEqual([]);
    await c.drop(copy);
    await expect(c.readMedia(copy, HASH)).rejects.toThrow("absent");
  });
  it("sept jours : retirée ; média sans document : retiré", async () => {
    const b = browser();
    const old = await write(b.page("a"), "vieux");
    b.kill("a");
    const cut = b.page("b");
    const half = await cut.create();
    await cut.putMedia(half, HASH, new Blob(["x"]), calm, live);
    b.kill("b");
    b.wait(RECOVERY_KEEP_MS);
    const c = b.page("c");
    expect(await c.orphans()).toEqual([]);
    await expect(c.readDocument(old)).rejects.toThrow("absente");
    await expect(c.readMedia(half, HASH)).rejects.toThrow("absent");
  });
  it("départ accepté sans enregistrer : rien n'est proposé ensuite, sauf une copie remise à plus tard", async () => {
    const b = browser();
    const later = await write(b.page("a"), "plus tard");
    b.kill("a");
    const p = b.page("b");
    await p.orphans();
    p.farewell([await write(p, "abandonné")]);
    b.kill("b");
    expect((await b.page("c").orphans()).map((o) => o.id)).toEqual([later]);
  });
  it("fichier du document : rendu s'il n'a pas changé et si l'accès est accordé", async () => {
    let file = { size: 3, lastModified: 5 };
    let access: "granted" | "denied" = "granted";
    const handle: FileHandleLike = { name: "a.roomboard", getFile: async () => file as File, createWritable: async () => Promise.reject(new Error("jamais")), queryPermission: async () => "prompt", requestPermission: async () => access };
    const target = { kind: "fsa", name: "a.roomboard", handle } as const;
    const stamp = await browser().page("a").stamp(target);
    expect(await unchanged({ target, stamp: stamp! })).toBe(target);
    access = "denied";
    expect(await unchanged({ target, stamp: stamp! })).toBeNull();
    access = "granted";
    file = { size: 3, lastModified: 6 };
    expect(await unchanged({ target, stamp: stamp! })).toBeNull();
  });
});
