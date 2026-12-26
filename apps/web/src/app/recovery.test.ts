import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { RECOVERY_MAX_BYTES, type RecoveryStore } from "../platform/recovery-store";
import { decodeRecovery } from "./recovery-file";
import { CONTACT_MS, COST_RATIO, createRecovery, LATEST_MS, QUIET_MS, RECOVERY_FAILED_MESSAGE, RECOVERY_TOO_BIG_MESSAGE, RETRY_MS, type RecoverySnapshot } from "./recovery";

const id = (c: string): string => c.repeat(64);
/** Blob d'une taille annoncée, sans ses octets. */
const heavy = (size: number): Blob => ({ size, type: "video/mp4" }) as Blob;

function setup() {
  const copies = new Map<string, { document: Uint8Array | null; media: string[] }>();
  const log: string[] = [];
  let next = 0;
  let gate: Promise<void> | null = null;
  let refuse: string | null = null;
  const store: RecoveryStore = {
    orphans: async () => [],
    create: async () => {
      const c = `moi/${++next}`;
      copies.set(c, { document: null, media: [] });
      return c;
    },
    async putMedia(c, m, _b, calm, signal) {
      await calm();
      await gate;
      signal.throwIfAborted();
      log.push(`média ${m[0]}`);
      copies.get(c)!.media.push(m);
    },
    async putDocument(c, bytes) {
      if (refuse !== null) throw new Error(refuse);
      log.push("document");
      copies.get(c)!.document = bytes;
    },
    readDocument: async (c) => copies.get(c)!.document!,
    readMedia: async () => new Blob(),
    target: async () => null,
    async drop(c) {
      log.push("retrait");
      copies.delete(c);
    },
    stamp: async () => null,
  };
  const tab = { version: 0, saved: 0, blobs: [] as (readonly [string, Blob])[], broken: false };
  const state = { cost: 0, busy: false, thenBusy: false, warned: [] as string[] };
  const recovery = createRecovery<typeof tab>({
    store,
    snapshot: (t): RecoverySnapshot => {
      if (t.broken) throw new Error("cœur en panne");
      vi.setSystemTime(Date.now() + state.cost);
      if (state.thenBusy) state.busy = true;
      return { header: { name: "a", pages: 1, media: t.blobs.map(([i]) => ({ id: i, mime: "", size: 0 })), file: false }, manifest: new Uint8Array(1), ybin: new Uint8Array([t.version]), blobs: t.blobs, target: null };
    },
    version: (t) => {
      if (t.broken) throw new Error("cœur en panne");
      return t.version;
    },
    dirty: (t) => {
      if (t.broken) throw new Error("cœur en panne");
      return t.version !== t.saved;
    },
    busy: () => state.busy,
    warn: (m) => state.warned.push(m),
    clock: () => Date.now(),
  });
  const edit = (t = tab): void => {
    t.version += 1;
    recovery.touch(t);
  };
  const written = async (): Promise<number[]> => {
    const all = [...copies.values()].filter((c) => c.document !== null);
    return Promise.all(all.map(async (c) => (await decodeRecovery(c.document!)).ybin[0]!));
  };
  return { recovery, tab, edit, state, copies, log, written, hold: (p: Promise<void> | null) => (gate = p), refuse: (m: string | null) => (refuse = m) };
}
const pass = async (ms: number): Promise<void> => void (await vi.advanceTimersByTimeAsync(ms));

describe("suivi des copies de reprise (OT34, C1)", () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "Date"] });
    // L'empreinte vraie finit hors des faux minuteurs, donc à un moment imprévisible ; elle a ses essais (`recovery-file`).
    vi.spyOn(crypto.subtle, "digest").mockImplementation(async () => new ArrayBuffer(32));
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it("un changement est copié après un court calme ; enregistré, la copie disparaît", async () => {
    const s = setup();
    s.edit();
    await pass(QUIET_MS - 1);
    expect(s.copies.size).toBe(0);
    await pass(1);
    expect(await s.written()).toEqual([1]);
    s.tab.saved = 1;
    s.recovery.touch(s.tab);
    await pass(0);
    expect(s.copies.size).toBe(0);
  });
  it("écriture sans pause : copiée quand même au bout de huit secondes", async () => {
    const s = setup();
    for (let t = 0; t < LATEST_MS; t += 500) {
      s.edit();
      await pass(500);
    }
    expect((await s.written()).length).toBe(1);
  });
  it("document long à encoder : écritures espacées, et un vrai calme attendu plus longtemps", async () => {
    const s = setup();
    s.state.cost = 100;
    s.edit();
    await pass(QUIET_MS);
    expect(await s.written()).toEqual([1]);
    for (let t = 0; t < 19_000; t += 500) {
      s.edit();
      await pass(500);
    }
    expect(await s.written()).toEqual([1]);
    await pass(QUIET_MS);
    expect(await s.written()).toEqual([s.tab.version]);
  });
  it("OT85 : calme déjà attendu ailleurs : la copie part tout de suite, une fois, sans gagner sur un contact ni sur le coût", async () => {
    const s = setup();
    const received = (): void => {
      s.tab.version += 1;
      s.recovery.touch(s.tab, true);
    };
    s.state.cost = 100;
    received();
    await pass(0);
    expect(await s.written()).toEqual([1]);
    received();
    await pass(100 * COST_RATIO - 1);
    expect(await s.written()).toEqual([1]);
    s.state.busy = true;
    await pass(1);
    expect(await s.written()).toEqual([1]);
    s.state.busy = false;
    s.recovery.contactEnded(s.tab);
    await pass(0);
    expect(await s.written()).toEqual([2]);
    await pass(100 * COST_RATIO);
    s.edit();
    await pass(QUIET_MS - 1);
    expect(await s.written()).toEqual([2]);
    await pass(1);
    expect(await s.written()).toEqual([3]);
  });
  it("OT85 : reçu pendant une écriture : la suivante part dès que le coût le permet, sans second calme", async () => {
    const s = setup();
    let open = (): void => undefined;
    s.hold(new Promise<void>((r) => (open = r)));
    s.tab.blobs = [[id("a"), heavy(1)]];
    s.edit();
    await pass(QUIET_MS);
    s.tab.version += 1;
    s.recovery.touch(s.tab, true);
    open();
    await pass(1);
    expect(await s.written()).toEqual([2]);
  });
  it("un état publié sans changement du document ne repousse pas la copie", async () => {
    const s = setup();
    s.edit();
    await pass(QUIET_MS - 100);
    s.recovery.touch(s.tab);
    await pass(100);
    expect(await s.written()).toEqual([1]);
  });
  it("jamais pendant un contact : la copie attend que le stylet se lève", async () => {
    const s = setup();
    s.edit();
    s.state.busy = true;
    await pass(QUIET_MS + LATEST_MS);
    expect(s.copies.size).toBe(0);
    s.state.busy = false;
    await pass(CONTACT_MS);
    expect(await s.written()).toEqual([1]);
  });
  it("écriture continue, chaque relecture tombe sur un trait : la copie part à la levée du stylet", async () => {
    const s = setup();
    s.edit();
    s.state.busy = true;
    await pass(100);
    // Levé 1 ms toutes les 250 ms, jamais au moment d'une relecture (multiples de 250 ms).
    for (let i = 0; i < 40; i++) {
      s.state.busy = false;
      s.recovery.contactEnded(s.tab);
      await pass(1);
      s.state.busy = true;
      await pass(CONTACT_MS - 1);
    }
    expect(await s.written()).toEqual([1]);
  });
  it("OT35 : image pas encore copiée et écriture sans pause : la copie part à la levée du stylet, pas à la prochaine relecture chanceuse", async () => {
    const s = setup();
    s.tab.blobs = [[id("a"), new Blob(["photo"])]];
    s.state.thenBusy = true; // un trait commence pendant que la copie se prépare
    s.edit();
    await pass(QUIET_MS);
    expect(s.log).toEqual([]);
    // Levé 1 ms toutes les 250 ms, jamais au moment d'une relecture (multiples de 250 ms).
    await pass(100);
    for (let i = 0; i < 4; i++) {
      s.state.busy = false;
      s.recovery.contactEnded(s.tab);
      await pass(1);
      s.state.busy = true;
      await pass(CONTACT_MS - 1);
    }
    expect(s.log).toEqual(["média a", "document"]);
  });
  it("un média est écrit une seule fois, avant le document", async () => {
    const s = setup();
    s.tab.blobs = [[id("a"), new Blob(["photo"])]];
    s.edit();
    await pass(QUIET_MS);
    s.edit();
    await pass(LATEST_MS);
    expect(s.log).toEqual(["média a", "document", "document"]);
    expect(await s.written()).toEqual([2]);
  });
  it("changé pendant une longue écriture : une seconde copie suit", async () => {
    const s = setup();
    let go = (): void => undefined;
    s.hold(new Promise((r) => (go = r)));
    s.tab.blobs = [[id("a"), new Blob(["film"])]];
    s.edit();
    await pass(QUIET_MS);
    s.edit();
    go();
    await pass(0);
    expect(await s.written()).toEqual([1]);
    await pass(LATEST_MS);
    expect(await s.written()).toEqual([2]);
  });
  it("fermé pendant l'écriture d'un média : rien ne reste", async () => {
    const s = setup();
    let go = (): void => undefined;
    s.hold(new Promise((r) => (go = r)));
    s.tab.blobs = [[id("a"), new Blob(["film"])]];
    s.edit();
    await pass(QUIET_MS);
    const done = s.recovery.drop(s.tab);
    go();
    await done;
    await pass(LATEST_MS);
    expect(s.copies.size).toBe(0);
    expect(s.state.warned).toEqual([]);
  });
  it("trop lourd : dit une fois, la copie d'avant reste", async () => {
    const s = setup();
    s.edit();
    await pass(QUIET_MS);
    s.tab.blobs = [[id("a"), heavy(RECOVERY_MAX_BYTES)]];
    s.edit();
    await pass(LATEST_MS);
    s.edit();
    await pass(LATEST_MS);
    expect(s.state.warned).toEqual([RECOVERY_TOO_BIG_MESSAGE]);
    expect(await s.written()).toEqual([1]);
  });
  it("vidéos remplacées l'une après l'autre : une copie neuve remplace celle qui déborde", async () => {
    const s = setup();
    for (const m of ["a", "b"]) {
      s.tab.blobs = [[id(m), heavy(RECOVERY_MAX_BYTES * 0.6)]];
      s.edit();
      await pass(LATEST_MS);
    }
    expect([...s.copies.values()].map((c) => c.media)).toEqual([[id("b")]]);
    expect(s.state.warned).toEqual([]);
  });
  it("disque plein : dit une fois, essayé de nouveau plus tard", async () => {
    const s = setup();
    s.refuse("disque plein");
    s.edit();
    await pass(QUIET_MS);
    s.edit();
    await pass(QUIET_MS);
    expect(s.state.warned).toEqual([RECOVERY_FAILED_MESSAGE]);
    s.refuse(null);
    await pass(RETRY_MS);
    expect(await s.written()).toEqual([2]);
  });
  it("cœur en panne : la dernière copie reste, sans être retirée ni réécrite", async () => {
    const s = setup();
    s.edit();
    await pass(QUIET_MS);
    s.tab.broken = true;
    s.recovery.touch(s.tab);
    await pass(LATEST_MS);
    expect(await s.written()).toEqual([1]);
  });
  it("document repris : la copie reprise sert encore, ses médias ne sont pas réécrits", async () => {
    const s = setup();
    s.copies.set("mort/1", { document: null, media: [id("a")] });
    s.tab.version = 1;
    s.tab.blobs = [[id("a"), new Blob(["photo"])]];
    s.recovery.adopt(s.tab, "mort/1", [[id("a"), 5]], 10);
    s.recovery.touch(s.tab);
    await pass(LATEST_MS);
    expect(s.log).toEqual([]);
    s.edit();
    await pass(QUIET_MS);
    expect(s.log).toEqual(["document"]);
    expect(s.recovery.copies()).toEqual([[s.tab, "mort/1"]]);
  });
  it("document passé dans un autre onglet : même copie, écriture en cours comprise", async () => {
    const s = setup();
    let go = (): void => undefined;
    s.hold(new Promise((r) => (go = r)));
    s.tab.blobs = [[id("a"), new Blob(["fond"])]];
    s.edit();
    await pass(QUIET_MS);
    const to = { ...s.tab, version: 7 };
    s.recovery.move(s.tab, to);
    s.recovery.touch(to);
    go();
    await pass(LATEST_MS);
    expect([...s.copies.keys()]).toEqual(["moi/1"]);
    expect(await s.written()).toEqual([7]);
  });
});

describe("suivi des copies : relecture (OT34)", () => {
  it("encodage en échec, version lisible : pas de boucle", async () => {
    let n = 0;
    const tab = { v: 1 };
    const store = { create: async () => "a/1" } as unknown as RecoveryStore;
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    const r = createRecovery<typeof tab>({ store, snapshot: () => { n += 1; throw new Error("encodage"); }, version: (t) => t.v, dirty: () => true, busy: () => false, warn: () => undefined });
    r.touch(tab);
    await new Promise((res) => setTimeout(res, QUIET_MS + 1000));
    r.dispose();
    warn.mockRestore();
    expect(n).toBeLessThan(3);
  });
  it("enregistré pendant la copie neuve : l'ancienne part aussi", async () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "Date"] });
    const s = setup();
    s.tab.blobs = [[id("a"), heavy(RECOVERY_MAX_BYTES * 0.6)]];
    s.edit();
    await pass(LATEST_MS);
    let go = (): void => undefined;
    s.hold(new Promise((r) => (go = r)));
    s.tab.blobs = [[id("b"), heavy(RECOVERY_MAX_BYTES * 0.6)]];
    s.edit();
    await pass(LATEST_MS);
    const done = s.recovery.drop(s.tab);
    go();
    await done;
    vi.useRealTimers();
    expect(s.copies.size).toBe(0);
  });
});
