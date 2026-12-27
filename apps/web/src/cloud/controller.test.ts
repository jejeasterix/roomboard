// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fakeDrive } from "../test-support/cloud";
import { fill, newDevice } from "../test-support/environment";
import { createCloud, REST_MS, SYNC_EVERY_MS } from "./controller";
import { CLOUD_MESSAGES } from "./port";
import { createCloudSession, memorySnapshots } from "./session";

async function setup() {
  const drive = fakeDrive();
  const d = newDevice();
  await fill(d);
  const events = new EventTarget();
  const reload = vi.fn(async () => undefined);
  const forget = vi.fn(async () => undefined);
  const port = drive.port();
  const cloud = createCloud({
    port,
    session: (idle, applied) => createCloudSession({ device: d, port, snapshots: memorySnapshots(), now: () => new Date(), idle, applied }),
    copies: async () => [],
    events,
    reload,
    forget,
  });
  return { drive, d, events, cloud, forget, reload };
}
const connected = async () => {
  const s = await setup();
  await s.cloud.connect();
  await s.cloud.consent("mine");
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
    expect(drive.uploads).toBeGreaterThan(5);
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
    const { cloud, drive, d, forget } = await connected();
    drive.down = "offline";
    d.kv.setItem("roomboard.des.son", "non");
    expect(await cloud.prepareLeave()).toEqual(["Réglages"]);
    expect(await cloud.leave()).toEqual({ revoked: false });
    expect(forget).toHaveBeenCalled();
    expect(cloud.view().phase).toBe("off");
  });
});
