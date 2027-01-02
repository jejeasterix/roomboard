// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fakeDrive } from "../test-support/cloud";
import { fill, newDevice } from "../test-support/environment";
import { createCloud, REST_MS, SYNC_EVERY_MS } from "./controller";
import { CLOUD_MESSAGES } from "./port";
import { createCloudSession } from "./session";
import { createMemoryLibraryFiles } from "../platform/library-files";

async function setup() {
  const drive = fakeDrive();
  const d = newDevice();
  await fill(d);
  const events = new EventTarget();
  const reload = vi.fn(async () => undefined);
  const port = drive.port();
  const cloud = createCloud({
    port,
    session: (idle, applied) => createCloudSession({ device: d, dice: { local: d.roots.die, account: createMemoryLibraryFiles("dice") }, port, now: () => new Date(), idle, applied }),
    events,
    reload,
  });
  return { drive, d, port, events, cloud, reload };
}
const connected = async () => {
  const s = await setup();
  await s.cloud.connect();
  await s.cloud.consent("add");
  return s;
};

describe("OU4 : état montré", () => {
  beforeEach(() => void vi.useFakeTimers({ now: 0, toFake: ["setTimeout", "setInterval", "clearTimeout", "clearInterval", "Date"] }));
  afterEach(() => void vi.useRealTimers());

  it("rien avant le clic : aucun appel au réseau au démarrage", async () => {
    const s = await setup();
    const calls = vi.spyOn(s.drive, "files");
    await s.cloud.start();
    await vi.advanceTimersByTimeAsync(SYNC_EVERY_MS * 3);
    expect(s.cloud.view().phase).toBe("off");
    expect(calls).not.toHaveBeenCalled();
    expect(s.drive.uploads).toBe(0);
  });
  it("après l'accord : envoyé, « à jour »", async () => {
    const { cloud, drive } = await connected();
    expect(cloud.view()).toMatchObject({ phase: "on", sync: "ok", email: "prof@exemple.test" });
    expect(drive.uploads).toBeGreaterThan(3);
  });
  it("réseau coupé : « en attente » avec la raison ; au retour, l'envoi reprend seul", async () => {
    const { cloud, drive, d } = await connected();
    await cloud.start();
    drive.down = "offline";
    d.kv.setItem("roomboard.des.son", "non");
    await vi.advanceTimersByTimeAsync(SYNC_EVERY_MS + REST_MS);
    await vi.waitFor(() => expect(cloud.view()).toMatchObject({ sync: "waiting", reason: CLOUD_MESSAGES.offline }));
    expect(cloud.view().waiting.length).toBe(1);
    drive.down = null;
    await vi.advanceTimersByTimeAsync(SYNC_EVERY_MS + REST_MS);
    await vi.waitFor(() => expect(cloud.view().sync).toBe("ok"));
  });
  it("quota plein : échec, avec sa raison", async () => {
    const { cloud, drive, d } = await connected();
    drive.failUpload(1, "quota");
    d.kv.setItem("roomboard.des.son", "non");
    await cloud.syncNow();
    expect(cloud.view()).toMatchObject({ sync: "failed", reason: CLOUD_MESSAGES.quota });
  });
  it("tant que l'écran est touché, rien ne part", async () => {
    const { cloud, drive, d, events } = await connected();
    await cloud.start();
    await vi.advanceTimersByTimeAsync(REST_MS * 2);
    const sent = drive.uploads;
    events.dispatchEvent(new Event("pointerdown"));
    d.kv.setItem("roomboard.des.son", "non");
    await vi.advanceTimersByTimeAsync(SYNC_EVERY_MS * 2);
    expect(drive.uploads).toBe(sent);
    events.dispatchEvent(new Event("pointerup"));
    await vi.advanceTimersByTimeAsync(REST_MS + 2000);
    await vi.waitFor(() => expect(drive.uploads).toBeGreaterThan(sent));
  });
});

describe("OV10 : accord et écran", () => {
  it("Drive rempli et poste sans profils ni dés à lui : aucune question, l'environnement arrive", async () => {
    const first = await connected();
    const d = newDevice();
    const port = first.drive.port();
    const cloud = createCloud({
      port, events: new EventTarget(), reload: async () => undefined,
      session: (idle, applied) => createCloudSession({ device: d, dice: { local: d.roots.die, account: createMemoryLibraryFiles("dice") }, port, now: () => new Date(), idle, applied }),
    });
    await cloud.connect();
    expect(cloud.view().phase).toBe("on");
    expect(d.kv.getItem("roomboard.profils")).toContain("Classe de CE2");
  });
  it("un autre onglet n'écrase pas le premier", async () => {
    const { cloud, drive } = await connected();
    const bytes = new Uint8Array([1]);
    expect(await cloud.send("board", "Sans titre.roomboard", bytes, "onglet-1")).toBe("Sans titre.roomboard");
    expect(await cloud.send("board", "Sans titre.roomboard", bytes, "onglet-2")).toBe("Sans titre (2).roomboard");
    expect(await cloud.send("board", "Sans titre.roomboard", bytes, "onglet-1")).toBe("Sans titre.roomboard");
    expect(drive.files("board").length).toBe(2);
  });
  it("stylet posé, un autre doigt se lève : la synchronisation attend toujours", async () => {
    vi.useFakeTimers();
    try {
      const { cloud, events, drive } = await setup();
      await cloud.connect();
      const list = vi.spyOn(drive, "files");
      await cloud.consent("add");
      list.mockClear();
      const uploads = drive.uploads;
      const pointer = (type: string, pointerId: number) => events.dispatchEvent(Object.assign(new Event(type), { pointerId }));
      pointer("pointerdown", 1);
      pointer("pointerdown", 2);
      pointer("pointerup", 2);
      void cloud.syncNow();
      await vi.advanceTimersByTimeAsync(3000);
      expect(drive.uploads).toBe(uploads);
    } finally {
      vi.useRealTimers();
    }
  });
});

describe("OV10 : brouillon à l'écran", () => {
  it("rien n'est lu ni écrit, même pour un passage demandé, tant que l'éditeur de profil est ouvert", async () => {
    vi.useFakeTimers();
    try {
      const drive = fakeDrive();
      const d = newDevice();
      const port = drive.port();
      let busy = false;
      const cloud = createCloud({
        port, events: new EventTarget(), reload: async () => undefined, busy: () => busy,
        session: (idle, applied) => createCloudSession({ device: d, dice: { local: d.roots.die, account: createMemoryLibraryFiles("dice") }, port, now: () => new Date(), idle, applied }),
      });
      await cloud.connect();
      await vi.advanceTimersByTimeAsync(10_000);
      await cloud.consent("add");
      busy = true;
      d.kv.setItem("roomboard.des.son", "non");
      const uploads = drive.uploads;
      void cloud.syncNow();
      await vi.advanceTimersByTimeAsync(20_000);
      expect(drive.uploads).toBe(uploads);
      busy = false;
      await vi.advanceTimersByTimeAsync(20_000);
      await vi.waitFor(() => expect(drive.uploads).toBeGreaterThan(uploads));
    } finally {
      vi.useRealTimers();
    }
  });
});

describe("OU4 : tableaux et exports", () => {
  it("un même nom envoyé par ailleurs n'est jamais recouvert ; le sien est remplacé", async () => {
    const { cloud, drive } = await connected();
    const bytes = (s: string) => new TextEncoder().encode(s);
    expect(await cloud.send("board", "Cours.roomboard", bytes("1"), "o1")).toBe("Cours.roomboard");
    await cloud.send("board", "Cours.roomboard", bytes("2"), "o1");
    expect(drive.files("board").map((f) => f.name)).toEqual(["Cours.roomboard"]);
    drive.trashByHand(drive.files("board")[0]!.id);
    await drive.port().connect();
    const other = drive.port();
    await other.connect();
    await other.upload("board", "Cours.roomboard", {}, new Blob(["d'ailleurs"]));
    expect(await cloud.send("board", "Cours.roomboard", bytes("3"), "o1")).toBe("Cours (2).roomboard");
    expect(drive.files("board").length).toBe(2);
    expect((await cloud.documents()).map((f) => f.name)).toEqual(["Cours (2).roomboard", "Cours.roomboard"]);
  });
});

describe("OU4 : déconnexion", () => {
  it("dit ce qui n'est pas parti, puis retire et oublie", async () => {
    const { cloud, drive, d, reload } = await connected();
    drive.down = "offline";
    d.kv.setItem("roomboard.des.son", "non");
    expect(await cloud.prepareLeave()).toEqual(["Réglages"]);
    expect(await cloud.leave()).toEqual({ revoked: false });
    expect(reload).toHaveBeenCalled();
    expect(cloud.view().phase).toBe("off");
  });
});

describe("OV82 : départ", () => {
  it("l'adresse du compte quitte l'écran sans attendre la réponse de Google", async () => {
    const { cloud, port } = await connected();
    port.disconnect = () => new Promise(() => undefined);
    void cloud.leave();
    await vi.waitFor(() => expect(cloud.view()).toMatchObject({ phase: "off", email: null }));
  });
});

describe("OV80 : départ", () => {
  it("il n'attend ni l'éditeur ouvert ni un contact jamais relâché", async () => {
    vi.useFakeTimers();
    try {
      const drive = fakeDrive();
      const d = newDevice();
      const port = drive.port();
      const events = new EventTarget();
      let busy = false;
      const cloud = createCloud({
        port, events, reload: async () => undefined, busy: () => busy,
        session: (idle, applied) => createCloudSession({ device: d, dice: { local: d.roots.die, account: createMemoryLibraryFiles("dice") }, port, now: () => new Date(), idle, applied }),
      });
      await cloud.connect();
      await cloud.consent("add");
      busy = true;
      events.dispatchEvent(Object.assign(new Event("pointerdown"), { pointerId: 1 }));
      void cloud.syncNow();
      let left = false;
      void cloud.leave().then(() => (left = true));
      await vi.advanceTimersByTimeAsync(5000);
      expect(left).toBe(true);
    } finally {
      vi.useRealTimers();
    }
  });
});
