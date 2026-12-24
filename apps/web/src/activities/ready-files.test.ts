import { describe, expect, it } from "vitest";
import { decodeActivity, titleOf } from "./activity-file";
import { READY_EXT, READY_READ_ONLY_MESSAGE, createReadyLibraryFiles, readyCompanion, readyPath } from "./ready-files";
import { READY_ACTIVITIES } from "./ready/catalogue";

const files = () => createReadyLibraryFiles(async () => READY_ACTIVITIES);
const one = READY_ACTIVITIES[1]!;

describe("racine « Activités prêtes »", () => {
  it("readyPath : niveau/matière/slug", () => {
    expect(readyPath(one)).toBe(`Cycle 2/Mathématiques/${one.slug}${READY_EXT}`);
    expect(READY_EXT).toBe(".rbactivite");
  });
  it("readyCompanion : nom, mots-clés, description, type", () => {
    expect(readyCompanion(one)).toEqual({ name: titleOf(one.activity), keywords: one.keywords, description: one.description, model: "quiz" });
  });
  it("la racine s'appelle ready", () => {
    expect(files().root).toBe("ready");
  });
  it("list : dossiers de niveau et de matière, puis les fichiers et leurs compagnons", async () => {
    const l = await files().list();
    expect(l).toContainEqual({ path: "Cycle 2", dir: true });
    expect(l).toContainEqual({ path: "Cycle 2/Mathématiques", dir: true });
    expect(l).toContainEqual({ path: readyPath(one), dir: false });
    expect(l).toContainEqual({ path: `${readyPath(one)}.json`, dir: false });
    expect(l.filter((p) => p.path.endsWith(READY_EXT))).toHaveLength(12);
    expect([...l].sort((a, b) => (a.path < b.path ? -1 : 1))).toEqual(l);
  });
  it("read : l'activité enregistrée, relue connue", async () => {
    const t = await (await files().read(readyPath(one))).text();
    const d = decodeActivity(t);
    expect(d?.etat).toBe("connue");
    if (d?.etat === "connue") expect(d.activity).toEqual(one.activity);
  });
  it("read du compagnon : les informations de la fiche", async () => {
    const t = JSON.parse(await (await files().read(`${readyPath(one)}.json`)).text());
    expect(t).toMatchObject(readyCompanion(one));
    expect(t.kind).toBe("activite");
  });
  it("read d'un chemin inconnu : refusé", async () => {
    await expect(files().read("Cycle 2/rien.rbactivite")).rejects.toThrow();
  });
  it("ready : write refusé avec READY_READ_ONLY_MESSAGE", async () => {
    const f = files();
    await expect(f.write("a.rbactivite", new Blob(["x"]))).rejects.toThrow(READY_READ_ONLY_MESSAGE);
    await expect(f.mkdir("Nouveau")).rejects.toThrow(READY_READ_ONLY_MESSAGE);
    await expect(f.remove(readyPath(one))).rejects.toThrow(READY_READ_ONLY_MESSAGE);
    await expect(f.remove("")).rejects.toThrow(READY_READ_ONLY_MESSAGE);
    await expect(f.clear()).rejects.toThrow(READY_READ_ONLY_MESSAGE);
    expect(await f.list()).toHaveLength((await files().list()).length);
  });
  it("le chargeur n'est appelé qu'à la première lecture, une seule fois", async () => {
    let n = 0;
    const f = createReadyLibraryFiles(async () => (n++, READY_ACTIVITIES));
    expect(n).toBe(0);
    await f.list();
    await f.read(readyPath(one));
    expect(n).toBe(1);
  });
});

describe("chargement raté du catalogue (X1-8)", () => {
  it("n'est pas gardé : l'appel suivant recharge", async () => {
    let n = 0;
    const f = createReadyLibraryFiles(async () => {
      if (n++ === 0) throw new Error("hors ligne");
      return READY_ACTIVITIES;
    });
    await expect(f.list()).rejects.toThrow("hors ligne");
    expect((await f.list()).length).toBeGreaterThan(0);
  });
});
