// @vitest-environment node
// Défauts trouvés par les relectures d'OU4 : chacun était reproductible.
import { describe, expect, it, vi } from "vitest";
import { createDevicePlace } from "../environment/device-place";
import { createProfileStore } from "../profile-store";
import { fakeDrive, type FakeDrive } from "../test-support/cloud";
import { addResource, dump, fill, newDevice, type TestDevice } from "../test-support/environment";
import { createCloud } from "./controller";
import { CLOUD_KEY, createCloudSession, memorySnapshots, type CloudSession, type SnapshotStore } from "./session";

interface Post { readonly d: TestDevice; readonly s: CloudSession; readonly port: ReturnType<FakeDrive["port"]>; readonly applied: ReturnType<typeof vi.fn> }
function post(drive: FakeDrive, d = newDevice(), snapshots: SnapshotStore = memorySnapshots(), extra: { idle?: () => Promise<void> } = {}): Post {
  const port = drive.port();
  const applied = vi.fn(async () => undefined);
  return { d, port, applied, s: createCloudSession({ device: d, port, snapshots, now: () => new Date("2026-12-27T10:00:00Z"), applied, ...extra }) };
}
const join = async (p: Post, mode: "mine" | "fresh" = "mine") => {
  await p.s.connect();
  await p.s.consent(mode);
  return p.s.sync();
};
const names = async (d: TestDevice): Promise<string[]> => (await createDevicePlace(d).list()).map((e) => `${e.kind}:${e.name}`).sort();
const rename = (d: TestDevice, id: string, to: string): void => {
  const store = createProfileStore(d.kv, d.builtins);
  store.save({ ...store.get(id)!, label: to });
};
async function twoPosts() {
  const drive = fakeDrive();
  const a = post(drive);
  await fill(a.d);
  await join(a);
  const b = post(drive);
  await join(b, "fresh");
  return { drive, a, b };
}

describe("relecture : ce qui arrive est relu tout de suite", () => {
  it("chaque écriture venue du Drive est annoncée avant d'aller plus loin, même si le passage échoue ensuite", async () => {
    const { drive, a, b } = await twoPosts();
    rename(a.d, "ce2", "Neuf 1");
    await a.s.sync();
    b.applied.mockClear();
    await addResource(b.d.roots.resource, "locale", "Locale");
    drive.failUpload(1);
    await b.s.sync().catch(() => undefined);
    expect(b.applied).toHaveBeenCalled();
  });
});

describe("relecture : un conflit ne multiplie pas les copies", () => {
  it("Drive plein : une seule « autre version », même après cinq passages", async () => {
    const { drive, a, b } = await twoPosts();
    rename(a.d, "ce2", "De A");
    rename(b.d, "ce2", "De B");
    await a.s.sync();
    for (let i = 0; i < 5; i++) {
      drive.failUpload(1, "quota");
      await b.s.sync().catch(() => undefined);
    }
    expect((await names(b.d)).filter((n) => n.includes("autre version")).length).toBe(1);
  });
  it("deux fichiers vivants, deux postes qui passent chacun leur tour : ils convergent sans s'emballer", async () => {
    const { drive, a, b } = await twoPosts();
    rename(a.d, "ce2", "De A");
    rename(b.d, "ce2", "De B");
    // Les deux envoient sans avoir vu l'autre.
    const seen = drive.files("env");
    const list = a.port.list.bind(a.port);
    await a.s.sync();
    const real = b.port.list.bind(b.port);
    b.port.list = async () => seen;
    await b.s.sync().catch(() => undefined);
    b.port.list = real;
    a.port.list = list;
    for (let i = 0; i < 4; i++) {
      await a.s.sync();
      await b.s.sync();
    }
    expect(await names(a.d)).toEqual(await names(b.d));
    expect((await names(a.d)).filter((n) => n.startsWith("profile:")).length).toBeLessThanOrEqual(4);
    const uploads = drive.uploads;
    await a.s.sync();
    await b.s.sync();
    expect(drive.uploads).toBe(uploads);
  });
});

describe("relecture : ce que le poste transforme à l'écriture", () => {
  it("un fichier que ce poste réécrit à sa façon n'est pas retéléchargé sans fin", async () => {
    const { a, b } = await twoPosts();
    rename(a.d, "ce2", "Nouveau");
    await a.s.sync();
    // Ce poste complète ce qu'il lit : l'empreinte locale ne sera jamais celle du Drive.
    const store = b.d.kv.setItem.bind(b.d.kv);
    b.d.kv.setItem = (k, v) => store(k, k === "roomboard.profils" ? v.replaceAll('"Nouveau"', '"Nouveau !"') : v);
    await b.s.sync();
    b.applied.mockClear();
    await b.s.sync();
    await b.s.sync();
    expect(b.applied).not.toHaveBeenCalled();
    expect((await names(b.d)).filter((n) => n.includes("autre version"))).toEqual([]);
  });
});

describe("relecture : réglages pendant un passage", () => {
  it("un réglage changé pendant le passage n'est pas écrasé par ce qui arrive", async () => {
    const drive = fakeDrive();
    const a = post(drive);
    await fill(a.d);
    await join(a);
    let during: (() => void) | null = null;
    const b = post(drive, newDevice(), memorySnapshots(), { idle: async () => during?.() });
    await join(b, "fresh");
    a.d.kv.setItem("roomboard.texte.langue", "eng");
    await a.s.sync();
    during = () => b.d.kv.setItem("roomboard.des.son", "non");
    await b.s.sync();
    expect([b.d.kv.getItem("roomboard.des.son"), b.d.kv.getItem("roomboard.texte.langue")]).toEqual(["non", "eng"]);
  });
  it("aucune lecture de la bibliothèque avant que l'écran soit au repos", async () => {
    const drive = fakeDrive();
    let rest: () => void = () => undefined;
    let waiting = false;
    const p = post(drive, newDevice(), memorySnapshots(), { idle: () => (waiting ? new Promise<void>((r) => (rest = r)) : Promise.resolve()) });
    await fill(p.d);
    await join(p);
    const read = vi.spyOn(p.d.roots.resource, "read");
    waiting = true;
    const pass = p.s.sync();
    await new Promise((r) => setTimeout(r, 20));
    expect(read).not.toHaveBeenCalled();
    waiting = false;
    rest();
    await pass;
  });
});

describe("relecture : annuler la connexion, et le poste partagé", () => {
  const cloudOf = (drive: FakeDrive, d: TestDevice, snapshots = memorySnapshots()) => {
    const port = drive.port();
    const forget = vi.fn(async (_keep: readonly string[]) => undefined);
    const cloud = createCloud({
      port, events: new EventTarget(), reload: async () => undefined, forget, copies: async () => ["collegue"],
      session: (idle, applied) => createCloudSession({ device: d, port, snapshots, now: () => new Date(), idle, applied }),
    });
    return { cloud, forget };
  };
  it("annuler avant l'accord ne jette rien de ce qui est ouvert", async () => {
    const { cloud, forget } = cloudOf(fakeDrive(), newDevice());
    await cloud.connect();
    await cloud.leave();
    expect(forget).not.toHaveBeenCalled();
  });
  it("les copies de reprise d'avant la connexion sont gardées à la déconnexion", async () => {
    const { cloud, forget } = cloudOf(fakeDrive(), newDevice());
    await cloud.connect();
    await cloud.consent("fresh");
    await cloud.leave();
    expect(forget).toHaveBeenCalledWith(["collegue"]);
  });
  it("une vieille copie restée en place ne revient jamais sur un poste jamais mis de côté", async () => {
    const drive = fakeDrive();
    const snapshots = memorySnapshots();
    await snapshots.save({ keys: [["roomboard.des.son", "vieux"]], elements: [], folders: [], copies: [] });
    const p = post(drive, newDevice(), snapshots);
    await p.s.connect();
    await addResource(p.d.roots.resource, "neuf", "Neuf");
    await p.s.leave();
    expect([p.d.kv.getItem("roomboard.des.son"), await names(p.d)]).toEqual([null, ["resource:Neuf"]]);
  });
  it("un fichier tenu : le reste part quand même, et la reprise ne touche pas au travail du collègue", async () => {
    const drive = fakeDrive();
    const owner = post(drive);
    await fill(owner.d);
    await join(owner);
    const common = post(drive);
    await join(common, "fresh");
    const root = common.d.roots.resource;
    const remove = root.remove.bind(root);
    root.remove = async (path) => (path.startsWith("alphabet") ? Promise.reject(new Error("tenu")) : remove(path));
    await expect(common.s.leave()).rejects.toThrow("Alphabet");
    expect(createProfileStore(common.d.kv, common.d.builtins).get("ce2")).toBeNull();
    root.remove = remove;
    await addResource(root, "du collegue", "Du collègue");
    common.d.kv.setItem("roomboard.des.son", "collegue");
    await common.s.resume();
    expect(await names(common.d)).toEqual(expect.arrayContaining(["resource:Du collègue"]));
    expect((await names(common.d)).join()).not.toContain("Alphabet");
    expect(common.d.kv.getItem("roomboard.des.son")).toBe("collegue");
    expect(common.d.kv.getItem(CLOUD_KEY)).toBeNull();
    expect(Object.keys(await dump(common.d)).join()).not.toContain("alphabet");
  });
  it("reconnexion avec un autre compte : refusée par la coque, avant que le jeton soit gardé", async () => {
    const drive = fakeDrive();
    const p = post(drive);
    await join(p);
    const connect = vi.spyOn(p.port, "connect");
    await p.s.connect();
    expect(connect).toHaveBeenCalledWith("prof@exemple.test");
  });
});

describe("relecture : deux tableaux de même nom", () => {
  it("un autre onglet n'écrase pas le premier", async () => {
    const drive = fakeDrive();
    const d = newDevice();
    const port = drive.port();
    const cloud = createCloud({ port, events: new EventTarget(), reload: async () => undefined, forget: async () => undefined, copies: async () => [], session: (idle, applied) => createCloudSession({ device: d, port, snapshots: memorySnapshots(), now: () => new Date(), idle, applied }) });
    await cloud.connect();
    await cloud.consent("mine");
    const bytes = new Uint8Array([1]);
    expect(await cloud.send("board", "Sans titre.roomboard", bytes, "onglet-1")).toBe("Sans titre.roomboard");
    expect(await cloud.send("board", "Sans titre.roomboard", bytes, "onglet-2")).toBe("Sans titre (2).roomboard");
    expect(await cloud.send("board", "Sans titre.roomboard", bytes, "onglet-1")).toBe("Sans titre.roomboard");
    expect(drive.files("board").length).toBe(2);
  });
});

describe("seconde relecture", () => {
  it("un départ incomplet fait quand même relire : rien de l'enseignant ne reste en mémoire", async () => {
    const drive = fakeDrive();
    const d = newDevice();
    const port = drive.port();
    const reload = vi.fn(async () => undefined);
    const cloud = createCloud({ port, events: new EventTarget(), reload, forget: async () => undefined, copies: async () => [], session: (idle, applied) => createCloudSession({ device: d, port, snapshots: memorySnapshots(), now: () => new Date(), idle, applied }) });
    await cloud.connect();
    await cloud.consent("fresh");
    await addResource(d.roots.resource, "tenu", "Tenu");
    d.roots.resource.remove = async () => Promise.reject(new Error("tenu"));
    reload.mockClear();
    await expect(cloud.leave()).rejects.toThrow("Tenu");
    expect(reload).toHaveBeenCalled();
  });
  it("un fichier d'avant que le système refuse d'écrire : les autres reviennent, et la reprise n'écrit que lui", async () => {
    const drive = fakeDrive();
    const common = post(drive);
    await addResource(common.d.roots.resource, "commun", "Commun");
    await addResource(common.d.roots.resource, "zebre", "Zèbre");
    await join(common, "fresh");
    const root = common.d.roots.resource;
    const write = root.write.bind(root);
    root.write = async (path, data) => (path.startsWith("commun") ? Promise.reject(new Error("tenu")) : write(path, data));
    await expect(common.s.leave()).rejects.toThrow("Commun");
    expect(await names(common.d)).toContain("resource:Zèbre");
    root.write = write;
    common.d.kv.setItem("roomboard.des.son", "collegue");
    await common.s.resume();
    expect(common.d.kv.getItem("roomboard.des.son")).toBe("collegue");
    expect(await names(common.d)).toEqual(expect.arrayContaining(["resource:Commun", "resource:Zèbre"]));
  });
  it("une modification faite pendant la relecture part ensuite", async () => {
    const { a, b } = await twoPosts();
    rename(a.d, "ce2", "De A");
    await a.s.sync();
    b.applied.mockImplementationOnce(async () => rename(b.d, "ce2", "Retouché pendant la relecture"));
    await b.s.sync();
    expect(await b.s.waiting()).toContain("Retouché pendant la relecture");
  });
  it("annuler avant l'accord ne vide pas les copies de travail de la coque", async () => {
    const drive = fakeDrive();
    const p = post(drive);
    const disconnect = vi.spyOn(p.port, "disconnect");
    await p.s.connect();
    await p.s.leave();
    expect(disconnect).toHaveBeenLastCalledWith(false);
    await join(p);
    await p.s.leave();
    expect(disconnect).toHaveBeenLastCalledWith(true);
  });
});
