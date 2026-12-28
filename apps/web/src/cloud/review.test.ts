// @vitest-environment node
// Défauts trouvés par les relectures d'OU4 : chacun était reproductible.
import { describe, expect, it, vi } from "vitest";
import { islandKey } from "../device-settings";
import { createDevicePlace } from "../environment/device-place";
import { createProfileStore } from "../profile-store";
import { fakeDrive, type FakeDrive } from "../test-support/cloud";
import { addResource, backgroundsOf, dump, fill, newDevice, png, type TestDevice } from "../test-support/environment";
import { createCloud } from "./controller";
import { CloudError } from "./port";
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
    await snapshots.save({ keys: [["roomboard.des.son", "vieux"]], elements: [], folders: [], files: [], unusable: [], copies: [] });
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

// --- Troisième relecture : cas rejoués par le relecteur ---
const copyId = (d: TestDevice): string => createProfileStore(d.kv, d.builtins).list().find((p) => p.id.includes("-autre-"))!.id;
const forgetProfile = (d: TestDevice, id: string): void => createProfileStore(d.kv, d.builtins).remove(id);
const again = (drive: FakeDrive, p: Post, snaps: SnapshotStore): Post => post(drive, p.d, snaps);
const live = (drive: FakeDrive): string[] => drive.files("env").filter((f) => f.props["deleted"] !== "1").map((f) => f.name).sort();
const wire = (d: TestDevice, port: ReturnType<FakeDrive["port"]>, events = new EventTarget()) =>
  createCloud({ port, events, reload: async () => undefined, forget: async () => undefined, copies: async () => [], session: (idle, applied) => createCloudSession({ device: d, port, snapshots: memorySnapshots(), now: () => new Date(), idle, applied }) });
describe("troisième relecture : copie de conflit", () => {
  const conflict = async () => {
    const t = await twoPosts();
    rename(t.a.d, "ce2", "De A"); rename(t.b.d, "ce2", "De B");
    await t.a.s.sync(); await t.b.s.sync(); await t.a.s.sync(); await t.b.s.sync();
    return t;
  };
  const back = async (t: Awaited<ReturnType<typeof conflict>>) => {
    rename(t.a.d, "ce2", "De A"); rename(t.b.d, "ce2", "De B2");
    await t.a.s.sync(); const r = await t.b.s.sync();
    for (let i = 0; i < 3; i++) { await t.a.s.sync(); await t.b.s.sync(); }
    return [...(await names(t.a.d)), ...(await names(t.b.d))].filter((n) => /profile:De A( \(autre version\))?$/.test(n));
  };
  it("4a copie supprimée, suppression déjà partie", async () => {
    const t = await conflict();
    forgetProfile(t.b.d, copyId(t.b.d)); await t.b.s.sync();
    expect((await back(t)).length).toBeGreaterThan(0);
  });
  it("4b copie supprimée, suppression pas encore partie", async () => {
    const t = await conflict();
    forgetProfile(t.b.d, copyId(t.b.d)); forgetProfile(t.a.d, copyId(t.a.d));
    expect((await back(t)).length).toBeGreaterThan(0);
  });
  it("4b' copie supprimée après un envoi raté", async () => {
    const t = await twoPosts();
    rename(t.a.d, "ce2", "De A"); rename(t.b.d, "ce2", "De B");
    await t.a.s.sync();
    t.drive.failUpload(2); await t.b.s.sync().catch(() => undefined);
    forgetProfile(t.b.d, copyId(t.b.d));
    await t.b.s.sync();
    expect([...(await names(t.b.d)), ...live(t.drive)].join()).toContain("De A");
  });
  it("4c copie modifiée", async () => {
    const t = await conflict();
    rename(t.b.d, copyId(t.b.d), "Retravaillée"); await t.b.s.sync(); await t.a.s.sync();
    expect((await back(t)).length).toBeGreaterThan(0);
  });
});

describe("P1 l'application enregistre entre l'écriture et la relecture", () => {
  /** L'application garde ses profils en mémoire et réécrit toute la liste à chaque enregistrement. */
  const app = (p: Post) => { const s = createProfileStore(p.d.kv, p.d.builtins); p.applied.mockImplementation(async () => s.reload()); return s; };
  /** Dès que le poste contient `label`, l'application enregistre le profil « defaut » pendant le listage suivant. */
  const during = (p: Post, label: string, act: () => void) => {
    const r = p.d.roots.resource; const real = r.list.bind(r); let done = false;
    r.list = async () => { const out = await real(); if (!done && (p.d.kv.getItem("roomboard.profils") ?? "").includes(label)) { done = true; act(); } return out; };
    return () => done;
  };
  it("P1a réception : la version d'ailleurs est écrasée", async () => {
    const { drive, a, b } = await twoPosts();
    const s = app(b);
    rename(a.d, "ce2", "Travail de A"); await a.s.sync();
    const hit = during(b, "Travail de A", () => s.save({ ...s.get("defaut")!, label: "Mon défaut" }));
    await b.s.sync(); await b.s.sync(); await a.s.sync(); await b.s.sync();
    expect((await names(b.d)).join()).toContain("Travail de A");
  });
  it("P1b conflit : la copie disparaît et l'original part à la corbeille", async () => {
    const { drive, a, b } = await twoPosts();
    const s = app(b);
    rename(a.d, "ce2", "Travail de A"); await a.s.sync();
    s.save({ ...s.get("ce2")!, label: "Travail de B" });
    const hit = during(b, "Travail de A", () => s.save({ ...s.get("defaut")!, label: "Mon défaut" }));
    await b.s.sync(); await b.s.sync(); await a.s.sync(); await b.s.sync();
    expect([...(await names(b.d)), ...(await names(a.d)), ...live(drive)].join()).toContain("Travail de A");
  });
});

describe("troisième relecture : départ", () => {
  const hold = (d: TestDevice, root: "resource" | "background", bad: (p: string) => boolean) => {
    const r = d.roots[root];
    const real = r.remove.bind(r);
    r.remove = async (p) => (bad(p) ? Promise.reject(new Error("tenu")) : real(p));
  };
  it.each([
    ["une vignette ou un compagnon", "resource" as const, (p: string) => p.startsWith("alphabet") && !p.endsWith(".rbitem")],
    ["l'image d'un fond", "background" as const, (p: string) => !p.endsWith(".json")],
    ["un dossier", "resource" as const, (p: string) => p.startsWith("Fractions") && !p.includes(".")],
  ])("%s tenu : jamais « terminé » tant qu'il reste là", async (_, root, bad) => {
    const { b } = await twoPosts();
    hold(b.d, root, bad);
    await expect(b.s.leave()).rejects.toThrow("n'a pas pu");
    expect(b.s.state()?.phase).toBe("leaving");
  });
  it("la reprise ne revide pas les caches et les cookies du collègue", async () => {
    const { b } = await twoPosts();
    hold(b.d, "resource", (p) => p.startsWith("alphabet"));
    await b.s.leave().catch(() => undefined);
    const disconnect = vi.spyOn(b.port, "disconnect");
    await b.s.resume().catch(() => undefined);
    expect(disconnect.mock.calls).toEqual([[false]]);
  });
  it("un fond coupé en pleine écriture part quand même au départ", async () => {
    const drive = fakeDrive();
    const snaps = memorySnapshots();
    const a = post(drive);
    await fill(a.d);
    await join(a);
    const b = post(drive, newDevice(), snaps);
    await join(b, "fresh");
    await backgroundsOf(a.d.roots.background).addImage(png(), "Plage");
    await a.s.sync();
    const r = b.d.roots.background;
    const real = r.write.bind(r);
    let n = 0;
    r.write = async (p, x) => {
      if (++n > 1) throw new Error("coupure");
      return real(p, x);
    };
    await b.s.sync().catch(() => undefined);
    r.write = real;
    await again(drive, b, snaps).s.leave();
    expect((await r.list()).map((x) => x.path)).toEqual([]);
  });
  it("une réponse en file au moment du départ ne remet pas le compte", async () => {
    const { a, b } = await twoPosts();
    await createDevicePlace(a.d).remove({ kind: "resource", id: "alphabet" });
    await a.s.sync();
    const report = await b.s.sync();
    b.applied.mockImplementation(async () => new Promise((r) => setTimeout(r, 60)));
    const list = b.port.list.bind(b.port);
    b.port.list = async () => {
      await new Promise((r) => setTimeout(r, 10));
      return list();
    };
    const first = b.s.sync().catch(() => undefined);
    const second = b.s.resolve(report.pending[0]!, "delete").catch(() => undefined);
    await b.s.leave();
    await first;
    await second;
    await new Promise((r) => setTimeout(r, 100));
    expect(b.d.kv.getItem(CLOUD_KEY)).toBeNull();
  });
});

describe("troisième relecture : la page", () => {
  it("après un départ incomplet, plus de compte montré", async () => {
    const d = newDevice();
    const cloud = wire(d, fakeDrive().port());
    await cloud.connect();
    await cloud.consent("fresh");
    await addResource(d.roots.resource, "tenu", "Tenu");
    d.roots.resource.remove = async () => Promise.reject(new Error("tenu"));
    await cloud.leave().catch(() => undefined);
    expect([cloud.view().phase, cloud.view().email]).toEqual(["off", null]);
  });
  it("stylet posé, un autre doigt se lève : la synchronisation attend toujours", async () => {
    vi.useFakeTimers();
    try {
      const d = newDevice();
      const events = new EventTarget();
      const cloud = wire(d, fakeDrive().port(), events);
      await cloud.connect();
      await cloud.consent("mine");
      const list = vi.spyOn(d.roots.resource, "list");
      const pointer = (type: string, pointerId: number) => events.dispatchEvent(Object.assign(new Event(type), { pointerId }));
      pointer("pointerdown", 1);
      pointer("pointerdown", 2);
      pointer("pointerup", 2);
      void cloud.syncNow();
      await vi.advanceTimersByTimeAsync(3000);
      expect(list).not.toHaveBeenCalled();
      pointer("pointerup", 1);
      await vi.advanceTimersByTimeAsync(3000);
      expect(list).toHaveBeenCalled();
    } finally {
      vi.useRealTimers();
    }
  });
});

describe("dernière relecture : aucun fichier ne part sans le dire", () => {
  const blob = (s: string): Blob => new Blob([s]);
  const listing = (d: TestDevice, path: string, dir: boolean): void => {
    const r = d.roots.resource;
    const real = r.list.bind(r);
    r.list = async () => [...(await real()), { path, dir }];
  };

  it("un fichier ajouté que rien n'envoie est annoncé avant le départ", async () => {
    const p = post(fakeDrive());
    await join(p);
    await p.d.roots.background.write("photo.jpg", blob("photo"));
    await p.d.roots.resource.write("sequence.pdf", blob("pdf"));
    expect(await p.s.waiting()).toEqual(expect.arrayContaining(["photo.jpg", "sequence.pdf"]));
  });
  it("poste partagé : un fichier du collègue illisible refuse l'accord, rien n'est retiré", async () => {
    const p = post(fakeDrive());
    await addResource(p.d.roots.resource, "commun", "Commun");
    const r = p.d.roots.resource;
    const read = r.read.bind(r);
    r.read = async (path) => (path === "commun.rbitem" ? Promise.reject(new Error("tenu")) : read(path));
    await p.s.connect();
    await expect(p.s.consent("fresh")).rejects.toThrow("commun.rbitem");
    expect((await r.list()).map((f) => f.path)).toContain("commun.rbitem");
    expect(p.s.state()?.phase).toBe("consent");
  });
  it("un fichier tenu de même taille mais d'un autre contenu n'est pas « remis »", async () => {
    const p = post(fakeDrive());
    await p.d.roots.resource.write("commun.rbitem", blob("AVANT"));
    await join(p);
    const r = p.d.roots.resource;
    await r.write("commun.rbitem", blob("APRES"));
    r.write = async () => Promise.reject(new Error("tenu"));
    await expect(p.s.leave()).rejects.toThrow("commun");
  });
  it("un dossier d'avant au nom refusé n'empêche pas de finir", async () => {
    const p = post(fakeDrive());
    listing(p.d, "Cours 12:03", true);
    await join(p);
    await p.s.leave();
    expect(p.s.state()).toBeNull();
  });
  it("un fichier ajouté au nom refusé est signalé une fois, et le départ se termine", async () => {
    const p = post(fakeDrive());
    await join(p);
    listing(p.d, "Bilan 12:03.pdf", false);
    await expect(p.s.leave()).rejects.toThrow("Bilan 12:03.pdf");
    expect(p.s.state()).toBeNull();
  });
  it("un fichier tenu qui ne diffère que par la casse : le fichier d'avant sera réécrit à la reprise", async () => {
    const p = post(fakeDrive());
    await p.d.roots.resource.write("Alphabet.rbitem", blob("AVANT"));
    await join(p);
    const r = p.d.roots.resource;
    await r.write("alphabet.rbitem", blob("APRES"));
    r.remove = async () => Promise.reject(new Error("tenu"));
    await p.s.leave().catch(() => undefined);
    expect(p.s.state()?.write?.length).toBe(1);
  });
  it("une ressource sans compagnon ne multiplie pas les copies de conflit", async () => {
    const { a, b } = await twoPosts();
    await addResource(a.d.roots.resource, "nue", "nue");
    await a.d.roots.resource.remove("nue.rbitem.json");
    await a.s.sync();
    await b.s.sync();
    for (let i = 0; i < 3; i++) {
      await b.d.roots.resource.write("nue.rbitem", blob("base"));
      await b.s.sync();
      await a.s.sync();
      await a.d.roots.resource.write("nue.rbitem", blob("A"));
      await b.d.roots.resource.write("nue.rbitem", blob("B"));
      await a.s.sync();
      await b.s.sync();
      await a.s.sync();
    }
    expect((await names(b.d)).filter((n) => n.startsWith("resource:nue")).length).toBe(2);
  });
});

describe("la monnaie choisie (OU88)", () => {
  const KEY = "roomboard.monnaie";
  it("suit l'enseignant sur l'autre poste, et disparaît d'un poste partagé à la déconnexion", async () => {
    const drive = fakeDrive();
    const a = post(drive);
    a.d.kv.setItem(KEY, "GBP");
    await join(a);
    const b = post(drive);
    await join(b, "fresh");
    expect(b.d.kv.getItem(KEY)).toBe("GBP");
    b.d.kv.setItem(KEY, "JPY");
    await b.s.sync();
    await a.s.sync();
    expect(a.d.kv.getItem(KEY)).toBe("JPY");
    await b.s.leave();
    expect(b.d.kv.getItem(KEY)).toBeNull();
  });
});

describe("relecture OU97 : rien n'est perdu ni laissé", () => {
  const blob = (s: string): Blob => new Blob([s]);
  const resources = async (d: TestDevice): Promise<string[]> => (await names(d)).filter((n) => n.startsWith("resource:"));
  const deletions = (drive: FakeDrive): number => drive.files("env").filter((f) => f.props["deleted"] === "1").length;

  it("une bibliothèque vidée d'un coup revient du Drive au lieu d'y être supprimée", async () => {
    const { drive, a } = await twoPosts();
    await addResource(a.d.roots.resource, "trois", "Trois");
    await a.s.sync();
    const before = await resources(a.d);
    for (const f of await a.d.roots.resource.list()) if (!f.dir) await a.d.roots.resource.remove(f.path);
    const report = await a.s.sync();
    expect(deletions(drive)).toBe(0);
    expect(await resources(a.d)).toEqual(before);
    expect(report.notes.join(" ")).toContain("revenu");
  });
  it("un fichier d'avant la connexion, modifié pendant, est annoncé avant le départ", async () => {
    const p = post(fakeDrive());
    await p.d.roots.resource.write("sequence.docx", blob("AVANT"));
    await join(p);
    expect(await p.s.waiting()).toEqual([]);
    await p.d.roots.resource.write("sequence.docx", blob("APRES"));
    expect(await p.s.waiting()).toContain("sequence.docx");
  });
  it("un élément tenu n'arrête pas les autres ni les réglages", async () => {
    const { a, b } = await twoPosts();
    await addResource(a.d.roots.resource, "bloque", "Bloqué");
    await addResource(a.d.roots.resource, "suivant", "Suivant");
    a.d.kv.setItem("roomboard.texte.langue", "eng");
    await a.s.sync();
    const r = b.d.roots.resource;
    const write = r.write.bind(r);
    r.write = async (path, data) => (path.startsWith("bloque") ? Promise.reject(new Error("tenu")) : write(path, data));
    const report = await b.s.sync();
    expect(await names(b.d)).toContain("resource:Suivant");
    expect(b.d.kv.getItem("roomboard.texte.langue")).toBe("eng");
    expect(report.notes.join(" ")).toContain("Bloqué");
  });
  it("une réception coupée entre deux fichiers ne remplace pas la bonne version", async () => {
    const { drive, a, b } = await twoPosts();
    await addResource(a.d.roots.resource, "alphabet", "Alphabet neuf", "neuf");
    await a.s.sync();
    const r = b.d.roots.resource;
    const write = r.write.bind(r);
    r.write = async (path, data) => (path === "alphabet.rbitem.json" ? Promise.reject(new Error("tenu")) : write(path, data));
    const uploads = drive.uploads;
    for (let i = 0; i < 3; i++) await b.s.sync().catch(() => undefined);
    expect(drive.uploads).toBe(uploads);
    r.write = write;
    await b.s.sync();
    await a.s.sync();
    expect(await resources(b.d)).toEqual(await resources(a.d));
    expect(await resources(a.d)).toContain("resource:Alphabet neuf");
  });
  it("une copie de conflit à moitié écrite est retirée, pas multipliée", async () => {
    const { a, b } = await twoPosts();
    await addResource(a.d.roots.resource, "alphabet", "De A", "A");
    await addResource(b.d.roots.resource, "alphabet", "De B", "B");
    await a.s.sync();
    const r = b.d.roots.resource;
    const write = r.write.bind(r);
    r.write = async (path, data) => (path.includes("autre version") && path.endsWith(".json") ? Promise.reject(new Error("tenu")) : write(path, data));
    for (let i = 0; i < 3; i++) await b.s.sync();
    expect((await r.list()).filter((f) => f.path.includes("autre version"))).toEqual([]);
  });
  it("poste partagé : un fichier du collègue impossible à retirer refuse l'accord et ne part pas", async () => {
    const drive = fakeDrive();
    const p = post(drive);
    await addResource(p.d.roots.resource, "eleves", "Élèves");
    await addResource(p.d.roots.resource, "autre", "Autre");
    p.d.kv.setItem("roomboard.texte.langue", "eng");
    const r = p.d.roots.resource;
    const remove = r.remove.bind(r);
    r.remove = async (path) => (path === "eleves.rbitem" ? Promise.reject(new Error("tenu")) : remove(path));
    await p.s.connect();
    await expect(p.s.consent("fresh")).rejects.toThrow("Élèves");
    await p.s.sync();
    expect(drive.files("env")).toEqual([]);
    expect(p.s.state()?.phase).toBe("consent");
    expect(await resources(p.d)).toEqual(["resource:Autre", "resource:Élèves"]);
    expect(p.d.kv.getItem("roomboard.texte.langue")).toBe("eng");
  });
  it("une restauration pas finie refuse l'accord", async () => {
    const p = post(fakeDrive());
    p.d.kv.setItem("roomboard.restauration", "{}");
    await p.s.connect();
    await expect(p.s.consent("mine")).rejects.toThrow("restauration");
  });
  it("une restauration coincée pendant la connexion se dit, et ne survit pas au départ", async () => {
    const p = post(fakeDrive());
    await join(p);
    p.d.kv.setItem("roomboard.restauration", "{}");
    await expect(p.s.sync()).rejects.toThrow("restauration");
    await p.s.leave();
    expect(p.d.kv.getItem("roomboard.restauration")).toBeNull();
  });
  it("le dossier partagé et la place des barres de l'enseignant ne restent pas", async () => {
    const p = post(fakeDrive());
    p.d.kv.setItem("roomboard.bibliotheque.partage", "E:/Collègue");
    await join(p, "fresh");
    expect(p.d.kv.getItem("roomboard.bibliotheque.partage")).toBeNull();
    p.d.kv.setItem("roomboard.bibliotheque.partage", "E:/Mme Dupont/CM2");
    const store = createProfileStore(p.d.kv, p.d.builtins);
    store.save({ ...store.get("defaut")!, id: "cm2", label: "CM2", basedOn: "defaut" });
    for (const bar of store.get("cm2")!.toolbars) p.d.kv.setItem(islandKey("cm2", bar.id), "{}");
    await p.s.leave();
    expect(p.d.kv.getItem("roomboard.bibliotheque.partage")).toBe("E:/Collègue");
    expect([...p.d.kv.map.keys()].filter((k) => k.startsWith("roomboard.ilot.cm2"))).toEqual([]);
  });
  it("une suppression à confirmer est rappelée au départ", async () => {
    const { drive, a } = await twoPosts();
    drive.trashByHand(drive.files("env").find((f) => f.name.includes("Alphabet"))!.id);
    const cloud = createCloud({
      port: a.port, events: new EventTarget(), reload: async () => undefined, forget: async () => undefined, copies: async () => [],
      session: () => a.s,
    });
    expect(await cloud.prepareLeave()).toContain("Alphabet");
  });
});

describe("relecture OU97 des correctifs", () => {
  const blob = (s: string): Blob => new Blob([s]);
  const deletions = (drive: FakeDrive): number => drive.files("env").filter((f) => f.props["deleted"] === "1").length;

  it("retour d'une bibliothèque vidée, coupé en route : rien n'est supprimé du Drive ensuite", async () => {
    const { drive, a } = await twoPosts();
    await addResource(a.d.roots.resource, "trois", "Trois");
    await a.s.sync();
    for (const f of await a.d.roots.resource.list()) if (!f.dir) await a.d.roots.resource.remove(f.path);
    const download = a.port.download.bind(a.port);
    let calls = 0;
    a.port.download = async (id) => (++calls === 2 ? Promise.reject(new CloudError("offline")) : download(id));
    await a.s.sync().catch(() => undefined);
    a.port.download = download;
    await a.s.sync();
    expect(deletions(drive)).toBe(0);
    expect((await names(a.d)).filter((n) => n.startsWith("resource:")).length).toBe(3);
  });
  it("réception interrompue sans trace, puis modifiée par l'enseignant : rien n'est écrasé", async () => {
    const { a, b } = await twoPosts();
    await addResource(a.d.roots.resource, "alphabet", "Alphabet", "version de A");
    await a.s.sync();
    const state = b.s.state()!;
    for (const base of Object.values(state.bases)) if (base.name === "Alphabet") Object.assign(base, { writing: true });
    b.d.kv.setItem(CLOUD_KEY, JSON.stringify(state));
    await b.d.roots.resource.write("alphabet.rbitem", blob("travail de B"));
    await b.s.sync();
    const contents = await Promise.all((await b.d.roots.resource.list()).filter((f) => f.path.endsWith(".rbitem")).map(async (f) => (await b.d.roots.resource.read(f.path)).text()));
    expect(contents).toContain("travail de B");
  });
  it("accord refusé et remise impossible : la reprise ne fait que réécrire ce qui manque", async () => {
    const p = post(fakeDrive());
    await addResource(p.d.roots.resource, "eleves", "Élèves");
    const r = p.d.roots.resource;
    const [remove, write] = [r.remove.bind(r), r.write.bind(r)];
    r.remove = async (path) => (path === "eleves.rbitem" ? Promise.reject(new Error("tenu")) : remove(path));
    r.write = async (path, data) => (path.endsWith(".png") ? Promise.reject(new Error("tenu")) : write(path, data));
    await p.s.connect();
    await expect(p.s.consent("fresh")).rejects.toThrow("Élèves");
    expect(p.s.state()?.phase).toBe("leaving");
    r.remove = remove;
    r.write = write;
    await write("eleves.rbitem", blob("travail du collègue"));
    await p.s.resume();
    expect(await (await r.read("eleves.rbitem")).text()).toBe("travail du collègue");
    expect((await r.list()).map((f) => f.path)).toContain("eleves.rbitem.png");
    expect(p.s.state()).toBeNull();
  });
  it("tous les envois refusés : l'écran ne dit pas « à jour »", async () => {
    const p = post(fakeDrive());
    await join(p);
    await addResource(p.d.roots.resource, "travail", "Travail");
    p.port.upload = async () => Promise.reject(new CloudError("server"));
    const cloud = createCloud({ port: p.port, events: new EventTarget(), reload: async () => undefined, forget: async () => undefined, copies: async () => [], session: () => p.s });
    await cloud.syncNow();
    expect(cloud.view().sync).toBe("failed");
    expect(cloud.view().waiting).toContain("Travail");
  });
  it("liste de profils abîmée : aucun profil supprimé du Drive", async () => {
    const { drive, a } = await twoPosts();
    a.d.kv.setItem("roomboard.profils", "{abîmé");
    await expect(a.s.sync()).rejects.toThrow("profils");
    expect(deletions(drive)).toBe(0);
  });
});
