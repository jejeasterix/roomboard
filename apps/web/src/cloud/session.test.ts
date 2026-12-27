// @vitest-environment node
import { describe, expect, it } from "vitest";
import { createDevicePlace } from "../environment/device-place";
import { createProfileStore } from "../profile-store";
import { fakeDrive, type FakeDrive } from "../test-support/cloud";
import { addResource, dump, fill, newDevice, type TestDevice } from "../test-support/environment";
import { CloudError } from "./port";
import { CLOUD_KEY, createCloudSession, memorySnapshots, type CloudSession } from "./session";

interface Post {
  readonly d: TestDevice;
  readonly s: CloudSession;
}
function post(drive: FakeDrive, d: TestDevice = newDevice(), snapshots = memorySnapshots()): Post {
  return { d, s: createCloudSession({ device: d, port: drive.port(), snapshots, now: () => new Date("2026-12-27T10:00:00Z") }) };
}
async function join(p: Post, mode: "mine" | "fresh" = "mine") {
  await p.s.connect();
  await p.s.consent(mode);
  return p.s.sync();
}
/** Ce qui suit l'enseignant, sans les clés propres au poste. */
const carried = async (d: TestDevice): Promise<Record<string, string>> =>
  Object.fromEntries(Object.entries(await dump(d)).filter(([k]) => !k.startsWith("roomboard.ilot.") && k !== "roomboard.bloc.secret" && k !== CLOUD_KEY));
const names = async (d: TestDevice): Promise<string[]> => (await createDevicePlace(d).list()).map((e) => `${e.kind}:${e.name}`).sort();
const label = (d: TestDevice, id: string): string | undefined => createProfileStore(d.kv, d.builtins).get(id)?.label;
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

describe("OU4 : rien ne part sans accord", () => {
  it("connecté mais pas d'accord : aucun envoi ; refuser remet le poste comme avant", async () => {
    const drive = fakeDrive();
    const a = post(drive);
    await fill(a.d);
    const before = await dump(a.d);
    await a.s.connect();
    await a.s.sync();
    expect(drive.uploads).toBe(0);
    expect(a.s.state()?.phase).toBe("consent");
    await a.s.leave();
    expect(a.s.state()).toBeNull();
    expect(await dump(a.d)).toEqual(before);
  });
});

describe("OU4 : deux postes", () => {
  it("le second poste retrouve tout ; ensuite plus rien ne part", async () => {
    const { drive, a, b } = await twoPosts();
    expect(await names(b.d)).toEqual(await names(a.d));
    expect(await carried(b.d)).toEqual(await carried(a.d));
    const sent = drive.uploads;
    await a.s.sync();
    await b.s.sync();
    expect(drive.uploads).toBe(sent);
    expect(await a.s.waiting()).toEqual([]);
  });
  it("le secret du poste et la place des barres ne partent jamais", async () => {
    const { drive } = await twoPosts();
    for (const f of drive.files()) expect(await f.data.text()).not.toContain("secret-du-poste");
  });
  it("un changement part seul et arrive sur l'autre poste", async () => {
    const { a, b } = await twoPosts();
    rename(a.d, "ce2", "CE2 du lundi");
    expect((await a.s.waiting()).length).toBe(1);
    await a.s.sync();
    expect((await b.s.sync()).changed).toBe(true);
    expect(label(b.d, "ce2")).toBe("CE2 du lundi");
  });
  it("le même profil changé des deux côtés : les deux versions restent, nommées", async () => {
    const { a, b } = await twoPosts();
    rename(a.d, "ce2", "Version de A");
    rename(b.d, "ce2", "Version de B");
    await a.s.sync();
    const report = await b.s.sync();
    expect(report.notes.join(" ")).toContain("Version de A");
    await a.s.sync();
    for (const p of [a, b]) {
      const profiles = (await names(p.d)).filter((n) => n.startsWith("profile:"));
      expect(profiles.join()).toContain("Version de B");
      expect(profiles.join()).toContain("Version de A (autre version)");
    }
    expect(await names(a.d)).toEqual(await names(b.d));
  });
  it("la même ressource changée des deux côtés : rien n'est perdu", async () => {
    const { a, b } = await twoPosts();
    await addResource(a.d.roots.resource, "alphabet", "Alphabet", "de A");
    await addResource(b.d.roots.resource, "alphabet", "Alphabet", "de B");
    await a.s.sync();
    await b.s.sync();
    await a.s.sync();
    for (const p of [a, b]) {
      const contents = await Promise.all((await createDevicePlace(p.d).list()).filter((e) => e.kind === "resource").map(async (e) => (await p.d.roots.resource.read(`${e.id}.rbitem`)).text()));
      expect(contents).toEqual(expect.arrayContaining(["de A", "de B"]));
    }
  });
  it("des réglages différents se fusionnent ; le même changé deux fois garde la version d'ailleurs dans le Drive", async () => {
    const { drive, a, b } = await twoPosts();
    a.d.kv.setItem("roomboard.des.son", "non");
    b.d.kv.setItem("roomboard.texte.langue", "eng");
    await a.s.sync();
    await b.s.sync();
    await a.s.sync();
    for (const p of [a, b]) expect([p.d.kv.getItem("roomboard.des.son"), p.d.kv.getItem("roomboard.texte.langue")]).toEqual(["non", "eng"]);
    expect(drive.files("kept")).toEqual([]);
    a.d.kv.setItem("roomboard.texte.langue", "deu");
    b.d.kv.setItem("roomboard.texte.langue", "spa");
    await a.s.sync();
    await b.s.sync();
    expect(b.d.kv.getItem("roomboard.texte.langue")).toBe("spa");
    expect(drive.files("kept").map((f) => f.name)).toEqual([expect.stringContaining("Réglages (autre version")]);
  });
});

describe("OU4 : coupure", () => {
  it("coupé au milieu d'un envoi : rien de perdu, repris sans doublon", async () => {
    const drive = fakeDrive();
    const a = post(drive);
    await fill(a.d);
    await a.s.connect();
    await a.s.consent("mine");
    const before = await carried(a.d);
    drive.failUpload(3);
    await expect(a.s.sync()).rejects.toMatchObject({ code: "offline" });
    expect(drive.files("env").length).toBe(2);
    expect(await carried(a.d)).toEqual(before);
    expect((await a.s.waiting()).length).toBeGreaterThan(0);
    await a.s.sync();
    const keys = drive.files("env").map((f) => f.props["key"]);
    expect(new Set(keys).size).toBe(keys.length);
    expect(keys.length).toBe((await names(a.d)).length);
    expect(await a.s.waiting()).toEqual([]);
  });
  it("quota plein : la raison est dite, rien ne change ici", async () => {
    const { drive, a } = await twoPosts();
    rename(a.d, "ce2", "Nouveau");
    drive.failUpload(1, "quota");
    await expect(a.s.sync()).rejects.toBeInstanceOf(CloudError);
    expect(label(a.d, "ce2")).toBe("Nouveau");
  });
});

describe("OU4 : suppression", () => {
  const drop = async (p: Post) => createDevicePlace(p.d).remove({ kind: "resource", id: "alphabet" });
  it("supprimé sur un poste : l'autre le garde et demande", async () => {
    const { a, b } = await twoPosts();
    await drop(a);
    await a.s.sync();
    const report = await b.s.sync();
    expect(report.pending.map((x) => x.element.name)).toEqual(["Alphabet"]);
    expect(await names(b.d)).toContain("resource:Alphabet");
  });
  it("« Garder » le rend à l'autre poste ; « Supprimer ici aussi » l'ôte", async () => {
    for (const choice of ["keep", "delete"] as const) {
      const { a, b } = await twoPosts();
      await drop(a);
      await a.s.sync();
      const [p] = (await b.s.sync()).pending;
      await b.s.resolve(p!, choice);
      expect((await b.s.sync()).pending).toEqual([]);
      await a.s.sync();
      for (const x of [a, b]) expect((await names(x.d)).includes("resource:Alphabet")).toBe(choice === "keep");
    }
  });
  it("jeté à la main dans le Drive : demandé aussi, jamais retiré en silence", async () => {
    const { drive, a } = await twoPosts();
    const f = drive.files("env").find((x) => x.name.includes("Alphabet"))!;
    drive.trashByHand(f.id);
    expect((await a.s.sync()).pending.length).toBe(1);
    expect(await names(a.d)).toContain("resource:Alphabet");
  });
  it("supprimé ici mais changé ailleurs : le changement revient", async () => {
    const { a, b } = await twoPosts();
    await addResource(b.d.roots.resource, "alphabet", "Alphabet", "retravaillé");
    await b.s.sync();
    await drop(a);
    await a.s.sync();
    expect(await (await a.d.roots.resource.read("alphabet.rbitem")).text()).toBe("retravaillé");
  });
});

describe("OU4 : poste partagé", () => {
  async function shared(mode: "mine" | "fresh") {
    const drive = fakeDrive();
    const owner = post(drive);
    await fill(owner.d);
    await join(owner);
    const common = post(drive);
    await addResource(common.d.roots.resource, "Affiche de la salle", "Affiche de la salle", "du poste");
    common.d.kv.setItem("roomboard.des.son", "non");
    const before = await dump(common.d);
    await join(common, mode);
    return { drive, owner, common, before };
  }
  it("« poste partagé » : ce qu'il y avait est mis de côté et ne part pas", async () => {
    const { drive, common } = await shared("fresh");
    expect(await names(common.d)).not.toContain("resource:Affiche de la salle");
    expect(drive.files().map((f) => f.name).join()).not.toContain("Affiche");
  });
  it("« ce sont les miens » : ajoutés au Drive", async () => {
    const { drive, common } = await shared("mine");
    expect(await names(common.d)).toContain("resource:Affiche de la salle");
    expect(drive.files().map((f) => f.name).join()).toContain("Affiche");
  });
  it.each(["mine", "fresh"] as const)("déconnexion (%s) : le poste revient à l'octet près, sans rien de l'enseignant", async (mode) => {
    const { common, before } = await shared(mode);
    expect((await common.s.leave()).revoked).toBe(true);
    expect(await dump(common.d)).toEqual(before);
    expect(common.s.state()).toBeNull();
  });
  it("hors ligne : la déconnexion retire quand même tout, et dit que la révocation manque", async () => {
    const { drive, common, before } = await shared("fresh");
    drive.down = "offline";
    expect((await common.s.leave()).revoked).toBe(false);
    expect(await dump(common.d)).toEqual(before);
  });
  it("déconnexion coupée au milieu : terminée au lancement suivant", async () => {
    const drive = fakeDrive();
    const snapshots = memorySnapshots();
    const d = newDevice();
    const before = await dump(d);
    const owner = post(drive);
    await fill(owner.d);
    await join(owner);
    const first = post(drive, d, snapshots);
    await join(first, "fresh");
    const erase = d.kv.removeItem.bind(d.kv);
    let left = 3;
    d.kv.removeItem = (k: string) => {
      if (left-- === 0) throw new Error("coupure");
      erase(k);
    };
    await expect(first.s.leave()).rejects.toThrow("coupure");
    d.kv.removeItem = erase;
    expect(first.s.state()?.phase).toBe("leaving");
    expect(await post(drive, d, snapshots).s.resume()).toBe(true);
    expect(await dump(d)).toEqual(before);
  });
  it("un fichier que le système refuse de retirer : dit, et la déconnexion reste à finir", async () => {
    const { common, before } = await shared("fresh");
    const root = common.d.roots.resource;
    const remove = root.remove.bind(root);
    root.remove = async () => Promise.reject(new Error("fichier tenu"));
    await expect(common.s.leave()).rejects.toThrow("n'a pas pu retirer");
    expect(common.s.state()?.phase).toBe("leaving");
    root.remove = remove;
    await common.s.resume();
    expect(await dump(common.d)).toEqual(before);
  });
  it("un élément illisible du poste n'est ni envoyé ni retiré", async () => {
    const drive = fakeDrive();
    const c = post(drive);
    await c.d.roots.background.write("photo-a-moi.jpg", new Blob(["x"]));
    await join(c, "fresh");
    await c.s.leave();
    expect((await c.d.roots.background.list()).map((p) => p.path)).toEqual(["photo-a-moi.jpg"]);
    expect(drive.files()).toEqual([]);
  });
});
