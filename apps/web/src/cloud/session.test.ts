// @vitest-environment node
/** OU4, OV10 : deux postes sur un faux Drive ; réglages, profils et dés, rien d'autre. Un essai par cas. */
import { describe, expect, it, vi } from "vitest";
import { createMyDice, MY_DICE_MAX, type MyDice } from "../app/my-dice";
import { createDevicePlace } from "../environment/device-place";
import { RESTORE_KEY } from "../environment/restore";
import { createMemoryLibraryFiles, type LibraryFiles } from "../platform/library-files";
import { createProfileStore, PROFILES_KEY, type ProfileStore } from "../profile-store";
import { fakeDrive, type FakeDrive } from "../test-support/cloud";
import { fill, newDevice, png, type TestDevice } from "../test-support/environment";
import { CloudError, type CloudPort } from "./port";
import { accountActive, CLOUD_KEY, createCloudSession, noteRemoved, type CloudSession, type JoinMode } from "./session";

interface Post {
  readonly d: TestDevice;
  readonly s: CloudSession;
  readonly port: CloudPort;
  readonly account: LibraryFiles;
  /** Écart de l'horloge de ce poste avec celle de Google, en millisecondes. */
  skew: number;
}
function post(drive: FakeDrive, d: TestDevice = newDevice(), account: LibraryFiles = createMemoryLibraryFiles("dice"), idle?: () => Promise<void>): Post {
  const port = drive.port();
  const p: Post = {
    d, port, account, skew: 0,
    s: createCloudSession({ device: d, dice: { local: d.roots.die, account }, port, now: () => new Date(drive.clock + p.skew), ...(idle === undefined ? {} : { idle }) }),
  };
  return p;
}
async function join(p: Post, mode: JoinMode = "add") {
  await p.s.connect();
  await p.s.consent(mode);
  return p.s.sync();
}
/** Les gestes de l'application : mêmes crochets que dans `main.ts`. */
const profiles = (p: Post): ProfileStore => createProfileStore(p.d.kv, p.d.builtins, (id) => noteRemoved(p.d.kv, "profile", id));
async function dice(p: Post): Promise<MyDice> {
  const files = accountActive(p.d.kv) ? p.account : p.d.roots.die;
  const all = createMyDice(files, { now: () => "2026-12-27T10:00:00.000Z", shrink: async () => ({ blob: png(), w: 1, h: 1 }), removed: (id) => noteRemoved(p.d.kv, "die", id) });
  await all.load();
  return all;
}
const WORDS = (a: string, b = "non") => [{ type: "word", text: a }, { type: "word", text: b }, null, null, null, null] as const;
const addDie = async (p: Post, name: string): Promise<string> => (await dice(p)).save({ name, faces: WORDS(name) }, null);
const dieNames = async (p: Post): Promise<string[]> => (await dice(p)).all().map((d) => d.label).sort();
const labels = (p: Post): string[] => profiles(p).list().filter((x) => !profiles(p).isBuiltin(x.id) || profiles(p).hasOverride(x.id)).map((x) => x.label).sort();
const rename = (p: Post, id: string, to: string): void => profiles(p).save({ ...profiles(p).get(id)!, label: to });
const live = (drive: FakeDrive): string[] => drive.files("env").filter((f) => f.props["deleted"] !== "1").map((f) => f.name).sort();
const setting = (p: Post, key: string): string | null => p.d.kv.getItem(key);
const SOUND = "roomboard.des.son";
const MONEY = "roomboard.monnaie";
/** Ce que le poste garde, hors secret et places de barres. */
const kept = (p: Post): Record<string, string> => Object.fromEntries([...p.d.kv.map].filter(([k]) => !k.startsWith("roomboard.ilot.") && k !== "roomboard.bloc.secret"));
const files = async (f: LibraryFiles): Promise<string[]> => (await f.list()).filter((x) => !x.dir).map((x) => x.path).sort();
/** A rempli et connecté, B arrivé ensuite. */
async function twoPosts() {
  const drive = fakeDrive();
  const a = post(drive);
  await fill(a.d);
  await join(a);
  const b = post(drive);
  await join(b, "aside");
  return { drive, a, b };
}
const later = (drive: FakeDrive, ms = 60_000): void => void (drive.clock += ms);

describe("OV10 : ce qui suit l'enseignant", () => {
  it("rien ne part sans accord ; refuser laisse le poste intact", async () => {
    const drive = fakeDrive();
    const a = post(drive);
    await fill(a.d);
    const before = kept(a);
    await a.s.connect();
    await a.s.sync();
    await a.s.leave();
    expect(drive.uploads).toBe(0);
    expect(kept(a)).toEqual(before);
  });
  it("seuls partent réglages, profils et dés ; ressources et fonds jamais lus, écrits ni retirés", async () => {
    const drive = fakeDrive();
    const d = newDevice();
    await fill(d);
    const touched: string[] = [];
    const sealed = new Proxy({} as LibraryFiles, { get: (_, k) => (touched.push(String(k)), () => Promise.reject(new Error("interdit"))) });
    const a = post(drive, { ...d, roots: { resource: sealed, background: sealed, die: d.roots.die } });
    await join(a);
    const b = post(drive, { ...newDevice(), roots: { resource: sealed, background: sealed, die: createMemoryLibraryFiles("dice") } });
    await join(b, "aside");
    await a.s.waiting();
    await a.s.leave();
    await b.s.leave();
    expect(touched).toEqual([]);
    expect(live(drive).map((n) => n.split(" ")[0])).toEqual(["Dé", "Profil", "Profil", "Réglages.json", "Réglages.json"]);
    for (const f of drive.files()) expect(await f.data.text()).not.toContain("secret-du-poste");
  });
  it("le second poste retrouve tout, dé à images compris ; ensuite plus rien ne part", async () => {
    const { drive, a, b } = await twoPosts();
    expect(labels(b)).toEqual(["Classe de CE2", "Mon tableau"]);
    expect(await dieNames(b)).toEqual(["Animaux"]);
    expect((await dice(b)).all()[0]!.draft.faces[1]).toMatchObject({ type: "image", picture: { name: "chat" } });
    expect(setting(b, "roomboard.instruments")).toBe(setting(a, "roomboard.instruments"));
    expect(profiles(b).activeId()).toBe("ce2");
    const sent = drive.uploads;
    await a.s.sync();
    await b.s.sync();
    expect(drive.uploads).toBe(sent);
    expect(await a.s.waiting()).toEqual([]);
  });
});

describe("OV10 : connexion", () => {
  it("Drive vide : envoyer ; Drive rempli : choisir seulement si le poste a ses profils ou ses dés", async () => {
    const drive = fakeDrive();
    const a = post(drive);
    await fill(a.d);
    await a.s.connect();
    expect(await a.s.question()).toBe("send");
    await a.s.consent("add");
    await a.s.sync();
    const empty = post(drive);
    await empty.s.connect();
    expect(await empty.s.question()).toBeNull();
    const own = post(drive);
    await addDie(own, "À moi");
    await own.s.connect();
    expect(await own.s.question()).toBe("choose");
  });
  it("premier poste vierge : le suivant trouve un Drive vide et y envoie ses réglages", async () => {
    const drive = fakeDrive();
    await join(post(drive));
    const home = post(drive);
    home.d.kv.setItem(MONEY, "CHF");
    await home.s.connect();
    expect(await home.s.question()).toBe("send");
    await home.s.consent("add");
    await home.s.sync();
    expect(setting(home, MONEY)).toBe("CHF");
  });
  it("« laisser de côté » : l'environnement du Drive s'affiche ; le poste revient tel quel à la déconnexion", async () => {
    const { drive } = await twoPosts();
    const c = post(drive);
    rename(c, "defaut", "Tableau du collègue");
    c.d.kv.setItem(SOUND, "non");
    await addDie(c, "Collègue");
    const before = kept(c);
    await join(c, "aside");
    expect(labels(c)).toEqual(["Classe de CE2", "Mon tableau"]);
    expect(await dieNames(c)).toEqual(["Animaux"]);
    expect(setting(c, SOUND)).toBeNull();
    expect(live(drive).join()).not.toContain("Collègue");
    await c.s.leave();
    expect(kept(c)).toEqual(before);
    expect(await dieNames(c)).toEqual(["Collègue"]);
    expect(await files(c.account)).toEqual([]);
  });
  it("« ajouter » : les profils et dés du poste rejoignent le Drive ; un même identifiant garde les deux versions", async () => {
    const { drive, a } = await twoPosts();
    const c = post(drive);
    rename(c, "defaut", "Autre tableau");
    profiles(c).save({ ...profiles(c).get("defaut")!, id: "cm1", label: "CM1", basedOn: "defaut" });
    await addDie(c, "Couleurs");
    await join(c, "add");
    await a.s.sync();
    expect(labels(a)).toEqual(["Autre tableau (autre version)", "CM1", "Classe de CE2", "Mon tableau"]);
    expect(await dieNames(a)).toEqual(["Animaux", "Couleurs"]);
  });
  it("connexion coupée entre la copie et la mise en place : terminée au lancement suivant", async () => {
    const drive = fakeDrive();
    const a = post(drive);
    await fill(a.d);
    await join(a);
    const account = createMemoryLibraryFiles("dice");
    const d = newDevice();
    await createMyDice(d.roots.die, { now: () => "2026-12-27", shrink: async () => null }).save({ name: "Poste", faces: WORDS("a") }, null);
    let cut = true;
    const flaky: LibraryFiles = { ...account, clear: async () => (cut ? Promise.reject(new Error("coupure")) : account.clear()) };
    const c = post(drive, d, flaky);
    await c.s.connect();
    await c.s.consent("add").catch(() => undefined);
    expect(c.s.state()?.phase).toBe("joining");
    cut = false;
    expect(await c.s.resume()).toBe(true);
    await c.s.sync();
    expect((await files(c.account)).length).toBe(2);
    expect((await files(c.d.roots.die)).length).toBe(1);
  });
  it("second compte sur le même poste : rien du premier ne reste ni ne part", async () => {
    const first = fakeDrive();
    const d = newDevice();
    const account = createMemoryLibraryFiles("dice");
    const a = post(first, d, account);
    await fill(d);
    await join(a);
    rename(a, "ce2", "Au premier");
    await a.s.leave();
    const second = fakeDrive();
    const b = post(second, d, account);
    await join(b);
    expect(await files(account)).toEqual(await files(d.roots.die));
    // Le poste avait ses propres profils (ceux d'avant le premier compte) : ce sont les siens, pas ceux du premier.
    expect(second.files().map((f) => f.name).join()).not.toContain("Au premier");
  });
  it("un autre compte sans déconnexion est refusé", async () => {
    const { drive } = await twoPosts();
    const c = post(drive);
    await c.s.connect();
    c.port.connect = async () => Promise.reject(new CloudError("other-account"));
    await expect(c.s.connect()).rejects.toThrow("Déconnectez-vous d'abord");
  });
});

describe("OV10 : coupures", () => {
  it("envoi coupé : repris sans doublon", async () => {
    const drive = fakeDrive();
    const a = post(drive);
    await fill(a.d);
    drive.failUpload(2);
    await a.s.connect();
    await a.s.consent("add");
    await expect(a.s.sync()).rejects.toThrow("injoignable");
    await a.s.sync();
    expect(live(drive).length).toBe(4);
  });
  it("réponse perdue (envoi arrivé) : ni doublon ni copie de conflit", async () => {
    const { drive, a, b } = await twoPosts();
    rename(a, "ce2", "CE2 du lundi");
    drive.loseReply(1);
    await a.s.sync().catch(() => undefined);
    await a.s.sync();
    await b.s.sync();
    expect(labels(a)).toEqual(["CE2 du lundi", "Mon tableau"]);
    expect(labels(b)).toEqual(["CE2 du lundi", "Mon tableau"]);
    expect(live(drive).length).toBe(5);
  });
  it("Drive plein : la raison est dite, rien ne change ici ; une seule « autre version » après cinq passages", async () => {
    const { drive, a, b } = await twoPosts();
    rename(a, "ce2", "De A");
    await a.s.sync();
    rename(b, "ce2", "De B");
    for (let i = 0; i < 5; i++) {
      drive.failUpload(1, "quota");
      await b.s.sync().catch((e: unknown) => expect(String(e)).toContain("plein"));
    }
    expect(labels(b)).toEqual(["De A", "De B (autre version)", "Mon tableau"]);
  });
  it("hors ligne puis retour : le changement attend, nommé, puis part", async () => {
    const { drive, a, b } = await twoPosts();
    drive.down = "offline";
    rename(a, "ce2", "Hors ligne");
    await expect(a.s.sync()).rejects.toThrow();
    expect(await a.s.waiting()).toEqual(["Hors ligne"]);
    drive.down = null;
    await a.s.sync();
    await b.s.sync();
    expect(labels(b)).toContain("Hors ligne");
  });
  it("déconnexion pendant un envoi : le passage s'arrête, le poste revient", async () => {
    const drive = fakeDrive();
    const d = newDevice();
    let release = (): void => undefined;
    let hold = false;
    const a = post(drive, d, createMemoryLibraryFiles("dice"), () => (hold ? new Promise<void>((done) => (release = done)) : Promise.resolve()));
    await join(a);
    await fill(d);
    hold = true;
    const passing = a.s.sync();
    await new Promise((r) => setTimeout(r, 20));
    const leaving = a.s.leave();
    hold = false;
    release();
    await Promise.all([passing, leaving]);
    expect(a.s.state()).toBeNull();
    expect(labels(a)).toEqual([]);
  });
  it("déconnexion coupée au milieu : terminée au lancement suivant, sans revider les cookies du collègue", async () => {
    const drive = fakeDrive();
    const account = createMemoryLibraryFiles("dice");
    let cut = false;
    const d = newDevice();
    const a = post(drive, d, { ...account, clear: async () => (cut ? Promise.reject(new Error("coupure")) : account.clear()) });
    await join(a);
    await fill(d);
    cut = true;
    await expect(a.s.leave()).rejects.toThrow("coupure");
    expect(labels(a)).toEqual([]);
    expect(accountActive(d.kv)).toBe(false);
    d.kv.setItem(SOUND, "non");
    cut = false;
    const purged: boolean[] = [];
    a.port.disconnect = async (purge) => (purged.push(purge), true);
    expect(await a.s.resume()).toBe(true);
    expect(purged).toEqual([]);
    expect(setting(a, SOUND)).toBe("non");
    expect(d.kv.getItem(CLOUD_KEY)).toBeNull();
  });
  it("hors ligne : la déconnexion retire quand même tout, et dit que la révocation manque", async () => {
    const { drive, b } = await twoPosts();
    drive.down = "offline";
    expect(await b.s.leave()).toEqual({ revoked: false });
    expect(labels(b)).toEqual([]);
  });
  it("une restauration pas finie refuse l'accord et arrête la synchronisation", async () => {
    const drive = fakeDrive();
    const a = post(drive);
    await a.s.connect();
    a.d.kv.setItem(RESTORE_KEY, "{}");
    await expect(a.s.consent("add")).rejects.toThrow("restauration");
    a.d.kv.removeItem(RESTORE_KEY);
    await a.s.consent("add");
    a.d.kv.setItem(RESTORE_KEY, "{}");
    await expect(a.s.sync()).rejects.toThrow("restauration");
  });
});

describe("OV10 : suppression", () => {
  it("profil supprimé dans RoomBoard, hors ligne : le geste attend, puis s'applique ailleurs sans question", async () => {
    const { drive, a, b } = await twoPosts();
    drive.down = "offline";
    profiles(a).remove("ce2");
    await a.s.sync().catch(() => undefined);
    expect(await a.s.waiting()).toContain("suppression de Classe de CE2");
    drive.down = null;
    await a.s.sync();
    await b.s.sync();
    expect(labels(a)).toEqual(["Mon tableau"]);
    expect(labels(b)).toEqual(["Mon tableau"]);
    expect(await a.s.waiting()).toEqual([]);
  });
  it("supprimé d'un côté, changé de l'autre : il est gardé, des deux côtés", async () => {
    const { a, b } = await twoPosts();
    profiles(a).remove("ce2");
    await a.s.sync();
    rename(b, "ce2", "Changé sur B");
    const report = await b.s.sync();
    await a.s.sync();
    expect(report.notes.join()).toContain("est gardé");
    expect(labels(a)).toContain("Changé sur B");
    expect(labels(b)).toContain("Changé sur B");
  });
  it("changé ailleurs avant que la suppression parte : il revient", async () => {
    const { a, b } = await twoPosts();
    profiles(a).remove("ce2");
    rename(b, "ce2", "Changé avant");
    await b.s.sync();
    await a.s.sync();
    expect(labels(a)).toContain("Changé avant");
  });
  it("liste de profils vide sans geste : rien n'est effacé dans le Drive, les profils reviennent", async () => {
    const { drive, a } = await twoPosts();
    a.d.kv.removeItem(PROFILES_KEY);
    await a.s.sync();
    expect(labels(a)).toEqual(["Classe de CE2", "Mon tableau"]);
    expect(live(drive).length).toBe(5);
  });
  it("liste de profils abîmée : une copie est gardée, les profils reviennent, rien n'est supprimé", async () => {
    const { drive, a } = await twoPosts();
    a.d.kv.setItem(PROFILES_KEY, "{abîmé");
    await a.s.sync();
    expect(labels(a)).toEqual(["Classe de CE2", "Mon tableau"]);
    expect(a.d.kv.getItem("roomboard.profils-secours")).toBe("{abîmé");
    expect(live(drive).length).toBe(5);
  });
  it("« Tout remettre à zéro » et le retour au profil livré sont des gestes", async () => {
    const { a, b } = await twoPosts();
    profiles(a).revert("defaut");
    await a.s.sync();
    await b.s.sync();
    expect(labels(b)).toEqual(["Classe de CE2"]);
    profiles(a).resetAll();
    await a.s.sync();
    await b.s.sync();
    expect(labels(a)).toEqual([]);
    expect(labels(b)).toEqual([]);
    expect(profiles(b).activeId()).toBe("defaut");
  });
  it("jeté à la main dans le Drive : ce n'est pas un geste, il repart", async () => {
    const { drive, a } = await twoPosts();
    drive.trashByHand(drive.files("env").find((f) => f.name.includes("CE2"))!.id);
    await a.s.sync();
    expect(live(drive).join()).toContain("Classe de CE2");
    expect(labels(a)).toContain("Classe de CE2");
  });
  it("dé supprimé : retiré ailleurs ; le retour en arrière le rend aux deux postes", async () => {
    const { a, b } = await twoPosts();
    const all = await dice(a);
    const undo = await all.remove(all.all()[0]!.id);
    await a.s.sync();
    await b.s.sync();
    expect(await dieNames(b)).toEqual([]);
    await undo();
    await a.s.sync();
    await b.s.sync();
    expect(await dieNames(a)).toEqual(["Animaux"]);
    expect(await dieNames(b)).toEqual(["Animaux"]);
  });
  it("base des dés vide ou fichier illisible : rien n'est effacé dans le Drive", async () => {
    const { drive, a } = await twoPosts();
    await a.account.clear();
    await a.s.sync();
    expect(await dieNames(a)).toEqual(["Animaux"]);
    const [path] = await files(a.account);
    await a.account.write(path!, new Blob(["{abîmé"]));
    const report = await a.s.sync();
    expect(report.notes.join()).toContain("illisible");
    expect(live(drive).length).toBe(5);
    a.account.list = async () => Promise.reject(new Error("base illisible"));
    await expect(a.s.sync()).rejects.toThrow("base illisible");
    expect(live(drive).length).toBe(5);
  });
});

describe("OV10 : conflits", () => {
  it("le même profil changé des deux côtés : les deux restent, la seconde nommée", async () => {
    const { a, b } = await twoPosts();
    rename(a, "ce2", "Version A");
    rename(b, "ce2", "Version B");
    await a.s.sync();
    await b.s.sync();
    await a.s.sync();
    const expected = ["Mon tableau", "Version A", "Version B (autre version)"];
    expect(labels(a)).toEqual(expected);
    expect(labels(b)).toEqual(expected);
  });
  it("le même dé changé des deux côtés : les deux restent", async () => {
    const { a, b } = await twoPosts();
    for (const [p, name] of [[a, "Dé de A"], [b, "Dé de B"]] as const) {
      const all = await dice(p);
      await all.save({ name, faces: all.all()[0]!.draft.faces }, all.all()[0]!.id);
    }
    await a.s.sync();
    await b.s.sync();
    await a.s.sync();
    expect(await dieNames(a)).toEqual(["Dé de A", "Dé de B (autre version)"]);
    expect(await dieNames(b)).toEqual(await dieNames(a));
  });
  it("vingt-cinquième dé : il reste dans le Drive, l'écran le dit, rien n'est perdu", async () => {
    const { drive, a, b } = await twoPosts();
    for (let n = 1; n < MY_DICE_MAX; n++) await addDie(a, `A${n}`);
    await a.s.sync();
    await addDie(b, "De trop");
    await b.s.sync();
    const report = await a.s.sync();
    expect(report.notes.join()).toContain("reste dans Google Drive");
    expect((await dice(a)).all().length).toBe(MY_DICE_MAX);
    expect(live(drive).join()).toContain("De trop");
    // Et un conflit sur un poste plein : la version d'ici reste, non envoyée et nommée.
    // Le poste B, plein lui aussi, laisse un dé au hasard des identifiants : prendre un dé qu'il a.
    await b.s.sync();
    const shared = (await dieNames(b)).find((n) => /^A\d+$/.test(n))!;
    const all = await dice(a);
    await all.save({ name: "Changé sur A", faces: WORDS("x") }, all.all().find((d) => d.label === shared)!.id);
    const theirs = await dice(b);
    await theirs.save({ name: "Changé sur B", faces: WORDS("y") }, theirs.all().find((d) => d.label === shared)!.id);
    await b.s.sync();
    await a.s.sync();
    expect(await dieNames(a)).toContain("Changé sur A");
    expect(await a.s.waiting()).toContain("Changé sur A");
    expect(live(drive).join()).toContain("Changé sur B");
  });
  it("profil abîmé dans le Drive, ou d'une version plus récente : rien ne change ici, rien n'est jeté", async () => {
    const { drive, a, b } = await twoPosts();
    const sent = drive.files("env").find((f) => f.name.includes("CE2"))!;
    await a.port.upload("env", sent.name, { key: sent.props["key"]!, hash: "neuf", of: sent.id }, new Blob(["format d'une version plus récente"]));
    const report = await b.s.sync();
    expect(report.notes.join()).toContain("n'a pas pu être lu");
    expect(labels(b)).toContain("Classe de CE2");
    profiles(b).remove("ce2");
    await b.s.sync();
    expect(live(drive).join()).toContain("Classe de CE2");
  });
  it("réglages : clé par clé ; la même changée deux fois, la plus récente l'emporte, quel que soit l'ordre d'envoi", async () => {
    const { drive, a, b } = await twoPosts();
    later(drive);
    a.d.kv.setItem(MONEY, "CHF");
    a.d.kv.setItem(SOUND, "non");
    await a.s.note();
    later(drive);
    b.d.kv.setItem(MONEY, "XOF");
    await b.s.sync();
    await a.s.sync();
    await b.s.sync();
    for (const p of [a, b]) expect([setting(p, MONEY), setting(p, SOUND)]).toEqual(["XOF", "non"]);
  });
  it("horloge d'un poste fausse d'un an : l'heure du Drive corrige", async () => {
    const drive = fakeDrive();
    const a = post(drive);
    a.skew = 365 * 86_400_000;
    await fill(a.d);
    await join(a);
    const b = post(drive);
    await join(b, "aside");
    later(drive);
    a.d.kv.setItem(MONEY, "CHF");
    await a.s.note();
    later(drive);
    b.d.kv.setItem(MONEY, "XOF");
    await b.s.sync();
    await a.s.sync();
    expect(setting(a, MONEY)).toBe("XOF");
    // Et dans l'autre sens : le poste à l'heure fausse, changé en dernier, l'emporte.
    later(drive);
    b.d.kv.setItem(MONEY, "USD");
    await b.s.note();
    later(drive);
    a.d.kv.setItem(MONEY, "GBP");
    await a.s.sync();
    await b.s.sync();
    expect(setting(b, MONEY)).toBe("GBP");
  });
  it("un réglage retiré sur un poste l'est sur l'autre", async () => {
    const { a, b } = await twoPosts();
    a.d.kv.removeItem("roomboard.instruments");
    await a.s.sync();
    await b.s.sync();
    expect(setting(b, "roomboard.instruments")).toBeNull();
  });
  it("un élément qui échoue n'arrête pas les autres ; l'écran ne dit pas « à jour »", async () => {
    const { drive, a } = await twoPosts();
    rename(a, "ce2", "Refusé");
    a.d.kv.setItem(SOUND, "non");
    drive.failUpload(1, "server");
    expect((await a.s.sync()).failed).toBe(true);
    expect(await a.s.waiting()).toEqual(["Refusé"]);
    expect((await createDevicePlace(a.d).list()).length).toBeGreaterThan(0);
  });
});

describe("OV10 : relecture 1", () => {
  it("supprimé pendant que le passage attend le repos : il ne revient pas", async () => {
    const { drive, a } = await twoPosts();
    let during: (() => Promise<void>) | null = null;
    const slow = post(drive, a.d, a.account, async () => {
      const act = during;
      during = null;
      await act?.();
    });
    during = async () => {
      profiles(slow).remove("ce2");
      const all = await dice(slow);
      await all.remove(all.all()[0]!.id);
    };
    await slow.port.connect();
    await slow.s.sync();
    await slow.s.sync();
    expect(labels(slow)).toEqual(["Mon tableau"]);
    expect(await dieNames(slow)).toEqual([]);
    expect(live(drive).length).toBe(3);
  });
  it("un réglage changé puis remis ailleurs, plus tard, l'emporte sur le changement d'ici", async () => {
    const { drive, a, b } = await twoPosts();
    a.d.kv.setItem(MONEY, "EUR");
    await a.s.sync();
    await b.s.sync();
    later(drive);
    a.d.kv.setItem(MONEY, "CHF");
    await a.s.note();
    later(drive);
    b.d.kv.setItem(MONEY, "XOF");
    await b.s.sync();
    later(drive);
    b.d.kv.setItem(MONEY, "EUR");
    await b.s.sync();
    await a.s.sync();
    expect(setting(a, MONEY)).toBe("EUR");
  });
  it("Drive plein à l'arrivée d'un poste : ce que le Drive a arrive, et un réglage changé ensuite tient", async () => {
    const { drive } = await twoPosts();
    const c = post(drive);
    profiles(c).save({ ...profiles(c).get("defaut")!, id: "cm1", label: "CM1", basedOn: "defaut" });
    c.port.upload = async () => Promise.reject(new CloudError("quota"));
    await c.s.connect();
    await c.s.consent("add");
    await expect(c.s.sync()).rejects.toThrow("plein");
    expect(labels(c)).toEqual(["CM1", "Classe de CE2", "Mon tableau"]);
    c.d.kv.setItem(MONEY, "CHF");
    await expect(c.s.sync()).rejects.toThrow("plein");
    expect(setting(c, MONEY)).toBe("CHF");
  });
  it("enregistré pendant l'envoi de la copie de conflit : rien n'est écrasé", async () => {
    const { a, b } = await twoPosts();
    rename(a, "ce2", "A1");
    await a.s.sync();
    rename(b, "ce2", "B1");
    const upload = b.port.upload.bind(b.port);
    let once = true;
    b.port.upload = async (...args) => {
      if (once) {
        once = false;
        rename(b, "ce2", "B2 pendant l'envoi");
      }
      return upload(...args);
    };
    await b.s.sync();
    await b.s.sync();
    await a.s.sync();
    expect(labels(a).join()).toContain("B2 pendant l'envoi");
  });
});

describe("OV10 : relecture 2", () => {
  it("profil livré personnalisé pendant que le passage attend : les deux versions restent", async () => {
    const { a, b } = await twoPosts();
    profiles(b).revert("defaut");
    await b.s.sync();
    await a.s.sync();
    rename(a, "defaut", "De A");
    await a.s.sync();
    let during: (() => void) | null = () => rename(b, "defaut", "De B");
    const download = b.port.download.bind(b.port);
    b.port.download = async (id) => {
      during?.();
      during = null;
      return download(id);
    };
    await b.s.sync();
    await b.s.sync();
    await a.s.sync();
    expect(labels(a)).toEqual(["Classe de CE2", "De A", "De B (autre version)"]);
  });
  it("horloge du poste corrigée après coup : un réglage changé ne revient pas en arrière", async () => {
    const drive = fakeDrive();
    const a = post(drive);
    a.skew = 3_600_000;
    a.d.kv.setItem(MONEY, "CHF");
    await join(a);
    later(drive);
    a.d.kv.setItem(MONEY, "GBP");
    await a.s.sync();
    a.skew = 0;
    later(drive, 600_000);
    a.d.kv.setItem(MONEY, "XOF");
    await a.s.sync();
    await a.s.sync();
    expect(setting(a, MONEY)).toBe("XOF");
  });
  it("supprimé, rendu, puis supprimé de nouveau pendant le même passage : reste supprimé", async () => {
    const { a, b } = await twoPosts();
    let during: (() => Promise<void>) | null = null;
    const all = await dice(a);
    const undo = await all.remove(all.all()[0]!.id);
    await undo();
    const list = a.port.list.bind(a.port);
    during = async () => {
      const now = await dice(a);
      await now.remove(now.all()[0]!.id);
    };
    a.port.list = async () => {
      const out = await list();
      await during?.();
      during = null;
      return out;
    };
    await a.s.sync();
    await a.s.sync();
    await b.s.sync();
    expect(await dieNames(a)).toEqual([]);
    expect(await dieNames(b)).toEqual([]);
  });
  it("deux postes arrivés sur un Drive vide : le réglage le plus récent l'emporte", async () => {
    const drive = fakeDrive();
    const a = post(drive);
    const b = post(drive);
    await join(a);
    await join(b);
    later(drive);
    a.d.kv.setItem(MONEY, "CHF");
    await a.s.note();
    later(drive);
    b.d.kv.setItem(MONEY, "XOF");
    await b.s.note();
    await a.s.sync();
    await b.s.sync();
    await a.s.sync();
    expect(setting(a, MONEY)).toBe("XOF");
  });
});

describe("OV82 : un fichier de réglages par poste", () => {
  const ofSettings = (drive: FakeDrive) => drive.files("env").filter((f) => f.name === "Réglages.json");
  const by = (drive: FakeDrive, p: Post) => ofSettings(drive).filter((f) => f.props["post"] === p.s.state()!.post);
  it("chacun le sien, sans nom de machine ; un changement ne remplace que celui du poste", async () => {
    const { drive, a, b } = await twoPosts();
    const theirs = by(drive, b);
    a.d.kv.setItem(MONEY, "CHF");
    await a.s.sync();
    await b.s.sync();
    expect(setting(b, MONEY)).toBe("CHF");
    expect([by(drive, a).length, by(drive, b)]).toEqual([1, theirs]);
    for (const p of [a, b]) expect(p.s.state()!.post).toMatch(/^[0-9a-f-]{36}$/);
  });
  it("un poste qui arrive ne date rien : un changement pas encore reçu l'emporte", async () => {
    const { drive, a } = await twoPosts();
    a.d.kv.setItem(MONEY, "CHF");
    await a.s.note();
    later(drive);
    const c = post(drive);
    c.d.kv.setItem(MONEY, "USD");
    await join(c, "aside");
    await a.s.sync();
    await c.s.sync();
    for (const p of [a, c]) expect(setting(p, MONEY)).toBe("CHF");
  });
  it("clé, valeur ou fichier d'un RoomBoard plus récent : jamais effacés, et pas pris pour un changement d'ici", async () => {
    const { drive, a, b } = await twoPosts();
    const key = ofSettings(drive)[0]!.props["key"]!;
    const SITES = "roomboard.pages-web.sites";
    const entries = { "roomboard.futur": ["neuf", 5], [SITES]: ['{"forme":"neuve"}', Date.parse("2027-01-01")] };
    await a.port.upload("env", "Réglages.json", { key, post: "futur" }, new Blob([JSON.stringify({ format: "roomboard-settings-dated-1", entries })]));
    await a.port.upload("env", "Réglages.json", { key, post: "futur-2" }, new Blob(['{"format":"roomboard-settings-dated-2"}']));
    later(drive, 30 * 86_400_000);
    for (const p of [a, b]) {
      p.d.kv.setItem(MONEY, p === a ? "CHF" : "XOF");
      const report = await p.s.sync();
      expect(report.notes.join()).toContain("n'ont pas pu être lus");
      const mine = JSON.parse(await by(drive, p)[0]!.data.text()) as { entries: Record<string, unknown> };
      expect(mine.entries).toMatchObject(entries);
    }
    expect(ofSettings(drive).map((f) => f.props["post"])).toContain("futur-2");
  });
  it("arrivés ensemble sur un Drive vide avec deux valeurs : la même règle partout", async () => {
    const drive = fakeDrive();
    const [a, b] = [post(drive), post(drive)];
    a.d.kv.setItem(MONEY, "USD");
    b.d.kv.setItem(MONEY, "CHF");
    for (const p of [a, b]) await p.s.connect();
    await Promise.all([a.s.consent("add"), b.s.consent("add")]);
    for (const p of [a, b, a]) await p.s.sync();
    expect([setting(a, MONEY), setting(b, MONEY)]).toEqual(["USD", "USD"]);
  });
  it("stockage plein en pleine réception : rien n'est reçu à moitié ni pris pour un changement d'ici", async () => {
    const { drive, a, b } = await twoPosts();
    a.d.kv.setItem(MONEY, "CHF");
    await a.s.sync();
    const set = b.d.kv.setItem;
    b.d.kv.setItem = (k, v) => {
      if (k === "roomboard.nuage-reglages") throw new Error("stockage plein");
      set(k, v);
    };
    expect((await b.s.sync()).failed).toBe(true);
    b.d.kv.setItem = set;
    a.d.kv.setItem(MONEY, "XOF");
    await a.s.note();
    later(drive);
    await b.s.sync();
    await a.s.sync();
    await b.s.sync();
    expect([setting(a, MONEY), setting(b, MONEY)]).toEqual(["XOF", "XOF"]);
  });
  it("vieux fichier qui contient un réglage que celui de ce poste n'a pas : il reste", async () => {
    const { drive, a } = await twoPosts();
    const key = ofSettings(drive)[0]!.props["key"]!;
    later(drive, -30 * 86_400_000);
    await a.port.upload("env", "Réglages.json", { key, post: "ancien" }, new Blob([JSON.stringify({ format: "roomboard-settings-dated-1", entries: { [MONEY]: ["CHF", 7] } })]));
    later(drive, 30 * 86_400_000);
    await a.s.sync();
    expect(setting(a, MONEY)).toBe("CHF");
    expect(ofSettings(drive).map((f) => f.props["post"])).toContain("ancien");
  });
  it("postes abandonnés : leur fichier part quand un autre, plus récent de sept jours, a déjà tout ; sinon il reste", async () => {
    const { drive, a, b } = await twoPosts();
    const gone = post(drive);
    await join(gone, "aside");
    gone.d.kv.setItem(SOUND, "non");
    await gone.s.sync();
    await gone.s.leave();
    later(drive, 6 * 86_400_000);
    a.d.kv.setItem(MONEY, "CHF");
    await a.s.sync();
    expect(ofSettings(drive).length).toBe(3);
    later(drive, 2 * 86_400_000);
    a.d.kv.setItem(MONEY, "XOF");
    await a.s.sync();
    expect(ofSettings(drive)).toEqual(by(drive, a));
    // B, en vie, n'y perd rien et n'a rien à renvoyer.
    const sent = drive.uploads;
    await b.s.sync();
    expect([setting(b, MONEY), setting(b, SOUND), drive.uploads]).toEqual(["XOF", "non", sent]);
  });
});

describe("OV80 : réglages, deux fichiers ou un autre poste entre-temps", () => {
  /** B change le son, A la monnaie ; l'envoi de B arrive juste avant celui de A. */
  const crossed = async (first: string) => {
    const { drive, a, b } = await twoPosts();
    a.d.kv.setItem(MONEY, first);
    await a.s.sync();
    await b.s.sync();
    later(drive);
    b.d.kv.setItem(SOUND, "non");
    await b.s.note();
    later(drive);
    a.d.kv.setItem(MONEY, "XOF");
    const upload = a.port.upload.bind(a.port);
    let once = true;
    a.port.upload = async (...args) => {
      if (once) {
        once = false;
        await b.s.sync();
      }
      return upload(...args);
    };
    await a.s.sync();
    await a.s.sync();
    await b.s.sync();
    return { a, b };
  };
  it("envois croisés : aucun des deux changements n'est perdu", async () => {
    const { a, b } = await crossed("CHF");
    for (const p of [a, b]) expect([setting(p, MONEY), setting(p, SOUND)]).toEqual(["XOF", "non"]);
  });
  it("horloge corrigée, un autre poste a envoyé entre-temps : le changement ne revient pas en arrière", async () => {
    const drive = fakeDrive();
    const a = post(drive);
    a.skew = 3_600_000;
    await fill(a.d);
    await join(a);
    const b = post(drive);
    await join(b, "aside");
    later(drive);
    a.d.kv.setItem(MONEY, "GBP");
    await a.s.sync();
    await b.s.sync();
    b.d.kv.setItem(SOUND, "non");
    await b.s.sync();
    a.skew = 0;
    later(drive, 600_000);
    a.d.kv.setItem(MONEY, "XOF");
    await a.s.sync();
    expect([setting(a, MONEY), setting(a, SOUND)]).toEqual(["XOF", "non"]);
  });
  it("éditeur ouvert pendant un conflit : la copie « autre version » attend sa fermeture", async () => {
    const drive = fakeDrive();
    const a = post(drive);
    await fill(a.d);
    await join(a);
    let open = false;
    const pause = (ms: number) => new Promise((r) => setTimeout(r, ms));
    const b = post(drive, newDevice(), createMemoryLibraryFiles("dice"), async () => {
      while (open) await pause(5);
    });
    await join(b, "aside");
    rename(a, "ce2", "A1");
    await a.s.sync();
    rename(b, "ce2", "B1");
    const download = b.port.download.bind(b.port);
    // L'éditeur s'ouvre pendant le téléchargement du profil.
    b.port.download = async (id) => ((open ||= drive.files().find((f) => f.id === id)!.name.endsWith(".rbbackup")), download(id));
    const pass = b.s.sync();
    await pause(50);
    expect(open).toBe(true);
    expect(labels(b).join()).not.toContain("autre version");
    open = false;
    await pass;
    expect(labels(b).join()).toContain("autre version");
  });
});

const withRecents = (drive: FakeDrive) => {
  const d = newDevice();
  let list = ["avant.roomboard"];
  let aside: string[] | null = null;
  const recents = {
    stash: vi.fn(async () => void (aside = [...list])),
    // Comme `recents.rs` : sans copie, la liste est vidée ; la copie reste.
    restore: vi.fn(async () => void (list = [...(aside ?? [])])),
  };
  const account = createMemoryLibraryFiles("dice");
  const port = drive.port();
  const s = createCloudSession({ device: d, dice: { local: d.roots.die, account }, port, now: () => new Date(drive.clock), recents });
  /** Un réglage, un profil et un dé à l'enseignant connecté. */
  const fillAccount = async (): Promise<void> => {
    await fill({ ...d, roots: { ...d.roots, die: account } });
    d.kv.setItem(MONEY, "CHF");
  };
  return { s, d, port, account, fillAccount, recents, open: (f: string) => void (list = [f, ...list]), list: () => list };
};

describe("OV80 : « Derniers fichiers » sur un poste partagé", () => {
  it("la liste née pendant la connexion part, celle d'avant revient", async () => {
    const p = withRecents(fakeDrive());
    await p.s.connect();
    await p.s.consent("add");
    p.open("pendant.roomboard");
    await p.s.leave();
    expect(p.list()).toEqual(["avant.roomboard"]);
  });
  it("connexion annulée avant l'accord : la liste ne bouge pas", async () => {
    const p = withRecents(fakeDrive());
    await p.s.connect();
    p.open("autre.roomboard");
    await p.s.leave();
    expect(p.recents.restore).not.toHaveBeenCalled();
    expect(p.list()).toEqual(["autre.roomboard", "avant.roomboard"]);
  });
  it("liste non remise : le reste du compte part quand même ; le départ se termine au lancement suivant", async () => {
    const p = withRecents(fakeDrive());
    await p.s.connect();
    await p.s.consent("add");
    p.open("pendant.roomboard");
    await p.fillAccount();
    p.recents.restore.mockRejectedValueOnce(new Error("disque"));
    await expect(p.s.leave()).rejects.toThrow("disque");
    expect(p.d.kv.getItem(MONEY)).toBeNull();
    expect(p.d.kv.getItem(PROFILES_KEY)).toBeNull();
    expect(await files(p.account)).toEqual([]);
    expect(accountActive(p.d.kv)).toBe(false);
    expect(p.s.state()?.phase).toBe("leaving");
    await p.s.resume();
    expect(p.list()).toEqual(["avant.roomboard"]);
    expect(p.s.state()).toBeNull();
  });
});

describe("OV82 : chaque étape du départ tient seule", () => {
  it("dés impossibles à retirer : la liste revient quand même, et la reprise ne la remet pas deux fois", async () => {
    const p = withRecents(fakeDrive());
    await p.s.connect();
    await p.s.consent("add");
    p.open("pendant.roomboard");
    await p.fillAccount();
    const clear = p.account.clear.bind(p.account);
    p.account.clear = async () => Promise.reject(new Error("tenu"));
    await expect(p.s.leave()).rejects.toThrow("tenu");
    expect(p.list()).toEqual(["avant.roomboard"]);
    // Le collègue ouvre un fichier avant que RoomBoard soit relancé.
    p.open("collègue.roomboard");
    p.d.kv.setItem(MONEY, "XOF");
    p.account.clear = clear;
    await p.s.resume();
    expect(p.list()).toEqual(["collègue.roomboard", "avant.roomboard"]);
    expect(p.d.kv.getItem(MONEY)).toBe("XOF");
    expect(await files(p.account)).toEqual([]);
    expect(p.s.state()).toBeNull();
  });
  it("deux départs demandés coup sur coup, ou un arrêt juste après la remise : la liste d'avant reste", async () => {
    const p = withRecents(fakeDrive());
    await p.s.connect();
    await p.s.consent("add");
    p.open("pendant.roomboard");
    const during = p.d.kv.getItem(CLOUD_KEY)!;
    await Promise.all([p.s.leave(), p.s.leave()]);
    expect(p.list()).toEqual(["avant.roomboard"]);
    expect(p.recents.restore).toHaveBeenCalledTimes(1);
    expect(p.s.state()).toBeNull();
    p.d.kv.setItem(CLOUD_KEY, during.replace('"on"', '"leaving"'));
    await p.s.resume();
    expect(p.list()).toEqual(["avant.roomboard"]);
  });
  it("un collègue se connecte pendant que le départ se termine : il attend, ses réglages et ceux du poste sont saufs", async () => {
    const drive = fakeDrive();
    const d = newDevice();
    d.kv.setItem(MONEY, "USD");
    const a = post(drive, d);
    await join(a);
    d.kv.setItem(MONEY, "CHF");
    let answer = (_: boolean): void => undefined;
    a.port.disconnect = () => new Promise((done) => (answer = done));
    const leaving = a.s.leave();
    await vi.waitFor(() => expect(setting(a, MONEY)).toBe("USD"));
    const coming = a.s.connect();
    await new Promise((done) => setTimeout(done, 20));
    expect(a.s.state()?.phase).toBe("leaving");
    answer(true);
    await Promise.all([leaving, coming]);
    expect(a.s.state()?.phase).toBe("consent");
    expect(setting(a, MONEY)).toBe("USD");
  });
  it("« Annuler la connexion » pendant que l'accord lit le Drive ou met le poste en place : le poste reste déconnecté", async () => {
    const { drive } = await twoPosts();
    for (const when of ["drive", "dés"] as const) {
      const c = post(drive);
      c.d.kv.setItem(MONEY, "USD");
      await c.s.connect();
      let go = (): void => undefined;
      const wait = new Promise<void>((done) => (go = done));
      const [list, clear] = [c.port.list.bind(c.port), c.account.clear.bind(c.account)];
      if (when === "drive") c.port.list = async () => {
        const seen = await list();
        await wait;
        return seen;
      };
      else c.account.clear = async () => (await wait, clear());
      // Google répond à l'annulation après avoir rendu la liste.
      c.port.disconnect = () => new Promise((done) => setTimeout(() => done(true), 40));
      const consent = c.s.consent("aside");
      await new Promise((done) => setTimeout(done, 20));
      const leaving = c.s.leave();
      go();
      await Promise.all([consent, leaving]);
      expect(c.s.state(), when).toBeNull();
      expect(setting(c, MONEY), when).toBe("USD");
    }
  });
  it("connexion demandée pendant qu'un passage retient le départ : elle attend, l'ancien compte ne revient pas", async () => {
    const { a } = await twoPosts();
    const list = a.port.list.bind(a.port);
    let go = (): void => undefined;
    a.port.list = async () => {
      const seen = await list();
      await new Promise<void>((done) => (go = done));
      return seen;
    };
    void a.s.sync();
    await new Promise((done) => setTimeout(done, 20));
    const leaving = a.s.leave();
    const coming = a.s.connect();
    await new Promise((done) => setTimeout(done, 20));
    expect(a.s.state()?.phase).toBe("leaving");
    go();
    await Promise.all([leaving, coming]);
    expect(a.s.state()?.phase).toBe("consent");
  });
  it("RoomBoard tué pendant que Google répond : réglages, profils, dés et liste sont déjà partis", async () => {
    const p = withRecents(fakeDrive());
    await p.s.connect();
    await p.s.consent("add");
    p.open("pendant.roomboard");
    await p.fillAccount();
    p.port.disconnect = () => new Promise(() => undefined);
    void p.s.leave();
    await vi.waitFor(() => expect(p.list()).toEqual(["avant.roomboard"]));
    expect(p.d.kv.getItem(MONEY)).toBeNull();
    expect(await files(p.account)).toEqual([]);
  });
  it("RoomBoard tué pendant qu'un passage finit : le départ est déjà noté, le lancement suivant le termine", async () => {
    const drive = fakeDrive();
    const d = newDevice();
    const account = createMemoryLibraryFiles("dice");
    const a = post(drive, d, account);
    await join(a);
    d.kv.setItem(MONEY, "CHF");
    a.port.list = () => new Promise(() => undefined);
    void a.s.sync();
    void a.s.leave();
    const next = post(drive, d, account);
    expect(await next.s.resume()).toBe(true);
    expect(setting(next, MONEY)).toBeNull();
    expect(next.s.state()).toBeNull();
  });
  it("stockage plein au moment de remettre le poste : rien du compte ne reste montré", async () => {
    const d = newDevice();
    d.kv.setItem(MONEY, "USD");
    const a = post(fakeDrive(), d);
    await join(a);
    d.kv.setItem(MONEY, "CHF");
    const set = d.kv.setItem;
    d.kv.setItem = (k, v) => {
      if (k === MONEY) throw new Error("stockage plein");
      set(k, v);
    };
    await expect(a.s.leave()).rejects.toThrow("plein");
    expect(setting(a, MONEY)).toBeNull();
    d.kv.setItem = set;
    await a.s.resume();
    expect(setting(a, MONEY)).toBe("USD");
  });
});
