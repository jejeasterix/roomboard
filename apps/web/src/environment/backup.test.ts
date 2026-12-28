// @vitest-environment node
import { beforeEach, describe, expect, it } from "vitest";
import { blobSource, zipWriter } from "../platform/zip-stored";
import { BACKUP_DAMAGED, BACKUP_NEWER, NOT_A_BACKUP, openBackup, UNSAFE_BACKUP, writeBackup, type Backup } from "./backup-file";
import { createDevicePlace } from "./device-place";
import { inspect, recoverRestore, restore, RESTORE_LATER, TOO_MANY_DICE_RESTORED, type Choice } from "./restore";
import { addResource, backgroundsOf, diceOf, dump, fill, memoryKv, newDevice, png, type TestDevice } from "../test-support/environment";
import { createProfileStore } from "../profile-store";
import { createDeviceSettings } from "../device-settings";
import type { LibraryFiles } from "../platform/library-files";

const META = { appVersion: "0.1.5", now: "2026-12-26T10:00:00.000Z" };
let old: TestDevice;
let fresh: TestDevice;
beforeEach(async () => {
  old = newDevice();
  fresh = newDevice();
  await fill(old);
});
async function blobOf(d: TestDevice, files: readonly { name: string; data: Blob }[] = []): Promise<Blob> {
  const place = createDevicePlace(d);
  return (await writeBackup(place, await place.list(), files, META)).blob;
}
const opened = async (d: TestDevice): Promise<Backup> => openBackup(blobSource(await blobOf(d)));
const all = async (b: Backup, clash: Choice["clash"] = "both"): Promise<Choice[]> => (await b.list()).map((element) => ({ element, clash }));
/** Une sauvegarde écrite à la main, comme par un inconnu. */
async function forged(manifest: unknown, files: Record<string, string | Blob> = {}): Promise<Blob> {
  const w = zipWriter();
  for (const [p, c] of Object.entries(files)) await w.add(p, new Blob([c]));
  await w.add("manifest.json", new Blob([typeof manifest === "string" ? manifest : JSON.stringify(manifest)]));
  return w.finish("");
}
const env = (items: unknown[], more: object = {}) => ({ format: "roomboard", formatVersion: 1, schema: 1, kind: "environment", appVersion: "9", created: "2026-01-01", items, files: [], ...more });
const one = (kind: string, id: string, files: Record<string, string>) => ({ kind, id, name: "x", files: Object.entries(files).map(([suffix, path]) => ({ suffix, path })) });
/** Ce qui suit l'enseignant : tout, sauf ce qui est propre au poste. */
const moved = async (d: TestDevice): Promise<Record<string, string>> => Object.fromEntries(Object.entries(await dump(d)).filter(([k]) => !k.startsWith("roomboard.ilot.") && k !== "roomboard.bloc.secret"));

describe("OU3 : aller et retour", () => {
  it("d'un poste rempli à un poste neuf : tout est là, à l'octet près, sauf ce qui est propre au poste", async () => {
    const b = await opened(old);
    expect([b.created, b.appVersion]).toEqual([META.now, "0.1.5"]);
    expect((await inspect(b, createDevicePlace(fresh))).map((c) => c.state)).toEqual(Array(7).fill("new"));
    expect(await restore(b, fresh, await all(b))).toEqual({ added: 7, replaced: 0 });
    expect(await moved(fresh)).toEqual(await moved(old));
    expect(await dump(fresh)).not.toHaveProperty(["roomboard.bloc.secret"]);
    expect(createProfileStore(fresh.kv, fresh.builtins).activeId()).toBe("ce2");
    const dice = diceOf(fresh.roots.die);
    await dice.load();
    expect(dice.all().map((d) => d.label)).toEqual(["Animaux"]);
    expect((await backgroundsOf(fresh.roots.background).list()).map((x) => x.name)).toEqual(["Forêt"]);
  });
  it("OU88 : la monnaie choisie dans l'outil Monnaie suit l'enseignant", async () => {
    createDeviceSettings(old.kv).setCurrency("JPY");
    const b = await opened(old);
    await restore(b, fresh, await all(b));
    expect(createDeviceSettings(fresh.kv).currency()).toBe("JPY");
  });
  it("le secret du poste n'est écrit nulle part dans la sauvegarde", async () => {
    expect(await (await blobOf(old)).text()).not.toContain("secret-du-poste");
  });
  it("restaurer deux fois : « déjà là », rien ne double", async () => {
    const b = await opened(old);
    await restore(b, fresh, await all(b));
    const before = await dump(fresh);
    expect((await inspect(b, createDevicePlace(fresh))).map((c) => c.state)).toEqual(Array(7).fill("same"));
    expect(await restore(b, fresh, await all(b))).toEqual({ added: 0, replaced: 0 });
    expect(await dump(fresh)).toEqual(before);
  });
  it("les fichiers joints se retrouvent ; un programme joint par un inconnu est laissé de côté", async () => {
    const b = await openBackup(blobSource(await blobOf(old, [{ name: "Leçon.roomboard", data: new Blob(["page"]) }])));
    expect(b.files).toEqual([{ name: "Leçon.roomboard", size: 4 }]);
    expect(await (await b.file("Leçon.roomboard")).text()).toBe("page");
    const bad = await openBackup(blobSource(await forged(env([], { files: [{ name: "jeu.exe", path: "a" }, { name: "../../x.pdf", path: "b" }] }), { a: "x", b: "y" })));
    expect(bad.files).toEqual([{ name: "_._.._x.pdf", size: 1 }]);
  });
  it("deux fichiers joints du même nom : les deux sont gardés", async () => {
    const b = await openBackup(blobSource(await blobOf(old, [{ name: "a.pdf", data: new Blob(["1"]) }, { name: "a.pdf", data: new Blob(["22"]) }])));
    expect(b.files).toEqual([{ name: "a.pdf", size: 1 }, { name: "a (2).pdf", size: 2 }]);
  });
});

describe("OU3 : même nom, contenu différent", () => {
  beforeEach(async () => {
    await addResource(fresh.roots.resource, "Alphabet", "Alphabet", "le mien");
    createProfileStore(fresh.kv, fresh.builtins).save({ ...createProfileStore(null, fresh.builtins).get("defaut")!, id: "ce2", label: "Autre CE2" });
  });
  it("vu comme un conflit, même quand seule la casse du nom change (Windows, macOS)", async () => {
    const states = Object.fromEntries((await inspect(await opened(old), createDevicePlace(fresh))).map((c) => [`${c.element.kind}:${c.element.id}`, c.state]));
    expect(states).toMatchObject({ "resource:alphabet": "conflict", "resource:Fractions/Été/demi": "new", "profile:ce2": "conflict", "profile:defaut": "new" });
  });
  it("garder les deux : le mien ne change pas, l'autre arrive avec un nom distinct, le profil actif le suit", async () => {
    const mine = await dump(fresh);
    const b = await opened(old);
    await restore(b, fresh, await all(b));
    const now = await dump(fresh);
    for (const k of Object.keys(mine).filter((x) => x.startsWith("mine/"))) expect(now[k]).toBe(mine[k]);
    expect(JSON.parse(await (await fresh.roots.resource.read("alphabet (2).rbitem.json")).text()).name).toBe("Alphabet (2)");
    const store = createProfileStore(fresh.kv, fresh.builtins);
    expect(store.get("ce2")!.label).toBe("Autre CE2");
    expect(store.get(store.activeId())!.label).toBe("Classe de CE2 (2)");
  });
  it("remplacer : l'ancien laisse sa place, sans doublon ni reste ; refait, tout est « déjà là »", async () => {
    const b = await opened(old);
    expect(await restore(b, fresh, await all(b, "replace"))).toEqual({ added: 5, replaced: 2 });
    const items = (await createDevicePlace(fresh).list()).filter((e) => e.kind === "resource");
    expect(items.map((e) => e.id).sort()).toEqual(["Alphabet", "Fractions/Été/demi"]);
    expect(await (await fresh.roots.resource.read("Alphabet.rbitem")).text()).toBe("contenu de Alphabet");
    expect(createProfileStore(fresh.kv, fresh.builtins).get("ce2")!.label).toBe("Classe de CE2");
    expect((await inspect(b, createDevicePlace(fresh))).map((c) => c.state)).toEqual(Array(7).fill("same"));
  });
  it("réglages différents : un conflit ; remplacés, ceux de la sauvegarde valent en entier", async () => {
    fresh.kv.setItem("roomboard.des.son", "non");
    const b = await opened(old);
    const s = (await inspect(b, createDevicePlace(fresh))).find((c) => c.element.kind === "settings")!;
    expect(s.state).toBe("conflict");
    await restore(b, fresh, [{ element: s.element, clash: "replace" }]);
    expect(fresh.kv.getItem("roomboard.des.son")).toBeNull();
    expect(fresh.kv.getItem("roomboard.instruments")).toContain('"45"');
  });
  it("trop de dés : dit avant toute écriture", async () => {
    const dice = diceOf(fresh.roots.die);
    for (let i = 0; i < 24; i++) await dice.save({ name: `d${i}`, faces: [{ type: "word", text: "a" }, { type: "word", text: "b" }, null, null, null, null] }, null);
    const before = await dump(fresh);
    const b = await opened(old);
    await expect(restore(b, fresh, await all(b))).rejects.toThrow(TOO_MANY_DICE_RESTORED(1));
    expect(await dump(fresh)).toEqual(before);
  });
});

describe("OU3 : une restauration arrêtée", () => {
  /** `files` dont la n-ième écriture échoue (`crash` : plus rien ne répond ensuite, comme une page tuée). */
  const failing = (files: LibraryFiles, at: number, crash: boolean): LibraryFiles => {
    let n = 0;
    let dead = false;
    const stop = <A extends unknown[], R>(f: (...a: A) => Promise<R>) => (...a: A): Promise<R> => (dead ? new Promise(() => undefined) : f(...a));
    return {
      root: files.root, list: stop(files.list), read: stop(files.read), mkdir: stop(files.mkdir), remove: stop(files.remove), clear: files.clear,
      write: stop(async (p: string, b: Blob) => {
        if (n++ === at) {
          await files.write(p, b.slice(0, 1));
          if (crash) { dead = true; return new Promise<void>(() => undefined); }
          throw new Error("le stockage du navigateur est plein");
        }
        await files.write(p, b);
      }),
    };
  };
  it("une écriture refusée : l'environnement d'avant, à l'octet près", async () => {
    await addResource(fresh.roots.resource, "alphabet", "Alphabet", "le mien");
    const before = await dump(fresh);
    const b = await opened(old);
    for (let at = 0; at < 6; at++) {
      for (const clash of ["both", "replace"] as const) {
        const parts = { ...fresh, roots: { ...fresh.roots, resource: failing(fresh.roots.resource, at, false) } };
        await expect(restore(b, parts, await all(b, clash)), `écriture ${at}`).rejects.toThrow("plein");
      }
      expect(await dump(fresh), `écriture ${at}`).toEqual(before);
    }
  });
  it("la page tuée à n'importe quelle écriture : le lancement suivant défait tout, ou finit tout", async () => {
    const seen = new Set<string>();
    const b = await opened(old);
    const done = newDevice();
    await addResource(done.roots.resource, "alphabet", "Alphabet", "le mien");
    const start = await dump(done);
    await restore(b, done, await all(b, "replace"));
    const end = await dump(done);
    for (let at = 0; at < 9; at++) {
      const d = newDevice();
      await addResource(d.roots.resource, "alphabet", "Alphabet", "le mien");
      const parts = { ...d, roots: { ...d.roots, resource: failing(d.roots.resource, at, true) } };
      void restore(b, parts, await all(b, "replace"));
      await new Promise((r) => setTimeout(r, 60));
      const said = await recoverRestore(d);
      seen.add(String(said));
      expect(await dump(d), `écriture ${at} : ${said}`).toEqual(said === "undone" ? start : end);
      expect(await recoverRestore(d)).toBeNull();
    }
    expect([...seen].sort()).toEqual(["finished", "undone"]);
  });
  it("le stockage des réglages plein : rien ne change", async () => {
    const before = await dump(fresh);
    let writes = 0;
    const kv = { ...fresh.kv, setItem: (k: string, v: string) => { if (k !== "roomboard.restauration" && writes++ === 1) throw new Error("QuotaExceededError"); fresh.kv.setItem(k, v); } };
    const b = await opened(old);
    await expect(restore(b, { ...fresh, kv }, await all(b))).rejects.toThrow();
    expect(await dump(fresh)).toEqual(before);
  });
  it("une autre fenêtre restaure : ni seconde restauration, ni retour en arrière", async () => {
    const locks = { request: async (_n: string, _o: unknown, cb: (l: unknown) => unknown) => cb(null) };
    const b = await opened(old);
    await expect(restore(b, { ...fresh, locks }, await all(b))).rejects.toThrow("autre fenêtre");
    fresh.kv.setItem("roomboard.restauration", '{"phase":"add","made":[],"folders":[]}');
    expect(await recoverRestore({ ...fresh, locks })).toBeNull();
    expect(fresh.kv.getItem("roomboard.restauration")).not.toBeNull();
  });
});

describe("OU3 : fichier non sûr", () => {
  const refused = async (b: Blob, message: string): Promise<void> => {
    await expect(openBackup(blobSource(b))).rejects.toThrow(message);
  };
  it("étranger, abîmé, tronqué, plus récent : un message clair", async () => {
    await refused(new Blob(["bonjour, ceci est un texte assez long"]), NOT_A_BACKUP);
    await refused(await forged({ format: "roomboard", formatVersion: 1, kind: "pack" }), NOT_A_BACKUP);
    await refused(await forged(env([], { formatVersion: 2 })), BACKUP_NEWER);
    await refused(await forged("{"), BACKUP_DAMAGED);
    await refused(await forged("[".repeat(5000)), BACKUP_DAMAGED);
    const whole = await blobOf(old);
    await refused(whole.slice(0, whole.size - 40), BACKUP_DAMAGED);
    await refused(await forged(env([one("resource", "a", { ".rbitem": "absent" })])), BACKUP_DAMAGED);
    await refused(await forged(env([one("inconnu", "a", { ".x": "a" })]), { a: "x" }), BACKUP_DAMAGED);
    await refused(await forged(env([one("resource", "a", { ".exe": "a" })]), { a: "x" }), BACKUP_DAMAGED);
    await refused(await forged(env([one("resource", "a", { ".rbitem": "a" }), one("resource", "A", { ".rbitem": "a" })]), { a: "x" }), BACKUP_DAMAGED);
  });
  it("un chemin qui sort du dossier : refusé en entier", async () => {
    for (const id of ["../a", "/a", "C:\\a", "a/../../b", ".cache/a", "a\\b", ""]) await refused(await forged(env([one("resource", id, { ".rbitem": "a" })]), { a: "x" }), UNSAFE_BACKUP);
    for (const id of ["a/b", "../x"]) for (const kind of ["background", "die"]) await refused(await forged(env([one(kind, id, { ".json": "a" })]), { a: "x" }), UNSAFE_BACKUP);
  });
  it("un octet changé dans un contenu : trouvé à l'examen, avant toute écriture", async () => {
    const raw = new Uint8Array(await (await blobOf(old)).arrayBuffer());
    const at = new TextDecoder("latin1").decode(raw).indexOf("contenu de Alphabet");
    raw[at]! ^= 1;
    await expect(inspect(await openBackup(blobSource(new Blob([raw]))), createDevicePlace(fresh))).rejects.toThrow(BACKUP_DAMAGED);
  });
  it("contenu faux (fond qui n'est pas une image, dé, profil, réglages) : montré illisible, jamais écrit", async () => {
    const background = JSON.stringify({ format: "roomboard-background", schema: 1, name: "x", created: "", origin: "image", color: "#fff", grid: null, image: { file: "f.png", mime: "image/png", w: 1, h: 1 } });
    const face = (mime: string, data: string) => ({ image: { name: "i", w: 1, h: 1, mime, data } });
    const die = (f: unknown) => JSON.stringify({ format: "roomboard-die", schema: 1, name: "x", created: "", faces: [f, { word: "b" }] });
    const b = await openBackup(blobSource(await forged(
      env([one("background", "f", { ".json": "1", ".png": "2" }), one("die", "d", { ".json": "3" }), one("die", "e", { ".json": "4" }), one("profile", "p", { ".rbprofile": "5" }), one("settings", "reglages", { ".json": "6" })]),
      { 1: background, 2: "<html>", 3: die(face("text/html", btoa("<script>"))), 4: die(face("image/png", btoa("<svg onload=x>"))), 5: "{}", 6: "[]" },
    )));
    const found = await inspect(b, createDevicePlace(fresh));
    expect(found.map((c) => c.state)).toEqual(Array(5).fill("bad"));
    await expect(restore(b, fresh, await all(b))).rejects.toThrow(BACKUP_DAMAGED);
    expect(await dump(fresh)).toEqual({});
  });
  it("réglages d'un inconnu : seules les clés connues entrent ; ni secret, ni dossier partagé, ni texte géant", async () => {
    const values = { "roomboard.bloc.secret": "x", "roomboard.bibliotheque.partage": "/etc", "roomboard.des.son": "non", "roomboard.instruments": "x".repeat(200_000), "roomboard.pages-web.sites": '["exemple.fr","a b",7]' };
    const b = await openBackup(blobSource(await forged(env([one("settings", "reglages", { ".json": "s" })]), { s: JSON.stringify({ format: "roomboard-settings", schema: 1, values }) })));
    await restore(b, fresh, await all(b));
    expect(Object.fromEntries(fresh.kv.map)).toEqual({ "roomboard.des.son": "non", "roomboard.pages-web.sites": '["exemple.fr"]' });
  });
  it("une vignette qui n'est pas un PNG est laissée de côté, la ressource arrive", async () => {
    const b = await openBackup(blobSource(await forged(env([one("resource", "a", { ".rbitem": "a", ".rbitem.png": "b" })]), { a: "x", b: "<svg/>" })));
    await restore(b, fresh, await all(b));
    expect((await fresh.roots.resource.list()).map((p) => p.path)).toEqual(["a.rbitem"]);
  });
});

it("un élément qui ne se lit plus sur le poste est nommé, la sauvegarde se fait sans lui", async () => {
  const place = createDevicePlace({ ...old, kv: memoryKv(), roots: { ...old.roots, resource: { ...old.roots.resource, read: async (p) => { if (p === "alphabet.rbitem") throw new Error("disque"); return old.roots.resource.read(p); } } } });
  const r = await writeBackup(place, await place.list(), [], META);
  expect(r.skipped.map((e) => e.name)).toEqual(["Alphabet"]);
  expect((await (await openBackup(blobSource(r.blob))).list()).some((e) => e.id === "alphabet")).toBe(false);
});

describe("OU3, relecture : rien d'ici ne se perd", () => {
  const profiles = (d: TestDevice): string[] => createProfileStore(d.kv, d.builtins).list().filter((p) => !d.builtins.some((b) => b.id === p.id)).map((p) => p.id);
  const names = async (f: LibraryFiles): Promise<string[]> => (await f.list()).filter((p) => !p.dir).map((p) => p.path);
  const with_ = (d: TestDevice, root: "resource" | "background", over: Partial<LibraryFiles>): TestDevice => ({ ...d, roots: { ...d.roots, [root]: { ...d.roots[root], ...over } } });
  /** Windows et macOS : ni la casse ni la forme des accents ne distinguent deux noms. */
  const insensitive = (inner: LibraryFiles): LibraryFiles => {
    const fold = (s: string): string => s.normalize("NFC").toLowerCase();
    const real = async (path: string): Promise<string> => {
      let out = "";
      for (const seg of path.split("/")) {
        const want = out === "" ? seg : `${out}/${seg}`;
        out = (await inner.list()).find((p) => fold(p.path) === fold(want))?.path ?? want;
      }
      return out;
    };
    return { ...inner, read: async (p) => inner.read(await real(p)), write: async (p, b) => inner.write(await real(p), b), remove: async (p) => inner.remove(await real(p)) };
  };
  it("B1 : un dossier d'ici, écrit autrement (casse, accents), survit à une restauration défaite", async () => {
    for (const [ici, la] of [["Maths", "maths"], ["Géométrie".normalize("NFD"), "Géométrie".normalize("NFC")]] as const) {
      const from = newDevice();
      await addResource(from.roots.resource, `${la}/nouveau`, "Nouveau");
      await addResource(from.roots.resource, `${la}/panne`, "Panne");
      const d = newDevice();
      await addResource(d.roots.resource, `${ici}/mon-cours`, "Mon cours");
      const disk = insensitive(d.roots.resource);
      const before = await dump(d);
      const parts = with_(d, "resource", { ...disk, write: async (p, b) => { if (p.includes("panne")) throw new Error("disque plein"); await disk.write(p, b); } });
      const b = await opened(from);
      await expect(restore(b, parts, await all(b))).rejects.toThrow("disque plein");
      expect(await dump(d)).toEqual(before);
    }
  });
  it("B2 : un fichier joint au nom très long garde sa fin et se retrouve ; un fichier écarté est compté", async () => {
    const name = `Mathématiques CM2 - ${"Séquence 3 - Les fractions décimales - ".repeat(8)}corrigés.roomboard`;
    const b = await openBackup(blobSource(await blobOf(old, [{ name, data: new Blob(["page"]) }])));
    expect(b.files).toHaveLength(1);
    expect(b.files[0]!.name).toMatch(/^Mathématiques CM2 .*\.roomboard$/);
    expect(b.ignored).toBe(0);
    expect((await openBackup(blobSource(await forged(env([], { files: [{ name: "jeu.exe", path: "a" }] }), { a: "x" })))).ignored).toBe(1);
  });
  it("B3 : noms longs, ou dossiers que seule la casse distingue : la sauvegarde se rouvre, rien n'y manque", async () => {
    const from = newDevice();
    const long = "sequence-".repeat(9);
    for (const [path, name] of [[`${long}partie`, "Un"], [`${long}partie (2)`, "Deux"], ["Maths/fractions", "Trois"], ["maths/fractions", "Quatre"], ["con", "Cinq"], ["Fin./a", "Six"]] as const) await addResource(from.roots.resource, path, name);
    const b = await opened(from);
    expect((await b.list()).map((e) => e.name).sort()).toEqual(["Cinq", "Deux", "Quatre", "Six", "Trois", "Un"]);
    const d = newDevice();
    await restore(b, with_(d, "resource", insensitive(d.roots.resource)), await all(b));
    expect((await createDevicePlace(d).list()).map((e) => e.name).sort()).toEqual(["Cinq", "Deux", "Quatre", "Six", "Trois", "Un"]);
    expect((await names(d.roots.resource)).filter((p) => /(^|\/)con\.|\.\//i.test(p))).toEqual([]);
  });
  /** Un remplacement qui ne peut pas finir : l'ancien fichier est tenu par un autre programme. */
  async function stuck(): Promise<{ d: TestDevice; parts: TestDevice; b: Backup; free: () => void }> {
    const d = newDevice();
    await addResource(d.roots.resource, "alphabet", "Alphabet", "le mien");
    let held = true;
    const parts = with_(d, "resource", { write: async (p, b) => { if (held && p === "alphabet.rbitem") throw new Error("verrouillé"); await d.roots.resource.write(p, b); } });
    const b = await opened(old);
    await expect(restore(b, parts, await all(b, "replace"))).rejects.toThrow(RESTORE_LATER);
    return { d, parts, b, free: () => { held = false; } };
  }
  it("M1 : la reprise ne touche pas au profil créé depuis", async () => {
    const { d, free } = await stuck();
    const s = createProfileStore(d.kv, d.builtins);
    s.save({ ...s.get("defaut")!, id: "apres", label: "Créé après" });
    free();
    expect(await recoverRestore(d)).toBe("finished");
    expect(profiles(d)).toEqual(["ce2", "apres"]);
  });
  it("M2 : « Restaurer » une seconde fois finit d'abord la première", async () => {
    const { d, parts, b, free } = await stuck();
    await expect(restore(b, parts, await all(b, "replace"))).rejects.toThrow(RESTORE_LATER);
    free();
    expect(await restore(b, parts, await all(b, "replace"))).toEqual({ added: 0, replaced: 0 });
    expect((await names(d.roots.resource)).filter((p) => p.endsWith(".rbitem"))).toEqual(["Fractions/Été/demi.rbitem", "alphabet.rbitem"]);
    expect(await (await d.roots.resource.read("alphabet.rbitem")).text()).toBe("contenu de Alphabet");
    expect(d.kv.getItem("roomboard.restauration")).toBeNull();
  });
  it("M3 : un élément d'ici que RoomBoard ne sait pas lire est un conflit, jamais écrasé ni retiré", async () => {
    const d = newDevice();
    const theirs = { "foret.json": '{"format":"roomboard-background","schema":2}', "foret.png": "image à moi" };
    for (const [p, c] of Object.entries(theirs)) await d.roots.background.write(p, new Blob([c]));
    const recent = JSON.stringify([{ format: "roomboard-profile", schema: 99, id: "ce2", label: "Récent" }]);
    d.kv.setItem("roomboard.profils", recent);
    const before = await dump(d);
    const b = await opened(old);
    const states = Object.fromEntries((await inspect(b, createDevicePlace(d))).map((c) => [`${c.element.kind}:${c.element.id}`, c.state]));
    expect(states).toMatchObject({ "background:foret": "conflict", "profile:ce2": "conflict" });
    await expect(restore(b, with_(d, "background", { write: async () => { throw new Error("disque plein"); } }), await all(b))).rejects.toThrow("disque plein");
    expect(await dump(d)).toEqual(before);
    await restore(b, d, await all(b));
    for (const [p, c] of Object.entries(theirs)) expect(await (await d.roots.background.read(p)).text()).toBe(c);
    expect(d.kv.getItem("roomboard.profils")).toContain('"Récent"');
    expect(profiles(d)).toEqual(["ce2-2"]);
  });
  it("M4 : des réglages sous un autre identifiant : sauvegarde refusée", async () => {
    await expect(openBackup(blobSource(await forged(env([one("settings", "autre", { ".json": "s" })]), { s: "{}" })))).rejects.toThrow(BACKUP_DAMAGED);
  });
  it("M6 : un profil créé dans une autre fenêtre pendant la restauration est gardé", async () => {
    let once = true;
    const b = await opened(old);
    await restore(b, with_(fresh, "resource", { write: async (p, x) => {
      if (once) { once = false; const s = createProfileStore(fresh.kv, fresh.builtins); s.save({ ...s.get("defaut")!, id: "autre-fenetre", label: "Autre" }); }
      await fresh.roots.resource.write(p, x);
    } }), await all(b));
    expect(profiles(fresh)).toEqual(["autre-fenetre", "ce2"]);
  });
  it("m1 : une lecture refusée en finissant n'est pas « déjà fait » : le neuf reste, la suite au prochain lancement", async () => {
    await addResource(fresh.roots.resource, "alphabet", "Alphabet", "le mien");
    let once = true;
    const b = await opened(old);
    const parts = with_(fresh, "resource", { read: async (p) => { if (once && p === "alphabet (2).rbitem") { once = false; throw new Error("antivirus"); } return fresh.roots.resource.read(p); } });
    await expect(restore(b, parts, await all(b, "replace"))).rejects.toThrow(RESTORE_LATER);
    expect(await recoverRestore(parts)).toBe("finished");
    expect(await (await fresh.roots.resource.read("alphabet.rbitem")).text()).toBe("contenu de Alphabet");
  });
  it("m2, m3 : ce qui ne se retrouverait pas est nommé : fond sans image, profil illisible", async () => {
    old.kv.setItem("roomboard.profils", JSON.stringify([...(JSON.parse(old.kv.getItem("roomboard.profils")!) as unknown[]), { id: "vieux", label: "Vieux profil" }]));
    await old.roots.background.write("foret.png", new Blob(["pas une image"]));
    const place = createDevicePlace(old);
    const r = await writeBackup(place, await place.list(), [], META);
    expect(r.skipped.map((e) => e.name).sort()).toEqual(["Forêt", "Vieux profil"]);
    expect((await inspect(await openBackup(blobSource(r.blob)), createDevicePlace(fresh))).map((c) => c.state)).toEqual(Array(6).fill("new"));
  });
  it("un fichier encore tenu à l'annulation : le journal reste, le lancement suivant finit de défaire", async () => {
    let held = true;
    const b = await opened(old);
    const parts = with_(fresh, "resource", {
      write: async (p, x) => { if (p.endsWith("demi.rbitem")) throw new Error("disque plein"); await fresh.roots.resource.write(p, x); },
      remove: async (p) => { if (held) throw new Error("verrouillé"); await fresh.roots.resource.remove(p); },
    });
    const order = (await all(b)).sort((x) => (x.element.id === "alphabet" ? -1 : 1));
    await expect(restore(b, parts, order)).rejects.toThrow("disque plein");
    expect(fresh.kv.getItem("roomboard.restauration")).not.toBeNull();
    held = false;
    expect(await recoverRestore(parts)).toBe("undone");
    expect(await dump(fresh)).toEqual({});
  });
  it("N1 : remplacer un fond d'ici illisible aboutit, et ne bloque pas la suite", async () => {
    await fresh.roots.background.write("foret.json", new Blob(['{"schema":2}']));
    await fresh.roots.background.write("foret.png", new Blob(["à moi"]));
    const b = await opened(old);
    expect(await restore(b, fresh, await all(b, "replace"))).toEqual({ added: 6, replaced: 1 });
    expect((await names(fresh.roots.background)).sort()).toEqual(["foret.json", "foret.png", "foret.thumb.png"]);
    expect(fresh.kv.getItem("roomboard.restauration")).toBeNull();
  });
  it("N2 : après une annulation incomplète, une ressource créée depuis n'est pas retirée", async () => {
    let held = true;
    const from = newDevice();
    for (const n of ["alphabet", "fractions", "zoo"]) await addResource(from.roots.resource, n, n);
    const parts = with_(fresh, "resource", {
      write: async (p, x) => { if (p === "zoo.rbitem") throw new Error("disque plein"); await fresh.roots.resource.write(p, x); },
      remove: async (p) => { if (held && p === "alphabet.rbitem") throw new Error("verrouillé"); await fresh.roots.resource.remove(p); },
    });
    const b = await opened(from);
    await expect(restore(b, parts, await all(b))).rejects.toThrow("disque plein");
    await addResource(fresh.roots.resource, "fractions", "Mes fractions");
    held = false;
    expect(await recoverRestore(parts)).toBe("undone");
    expect((await names(fresh.roots.resource)).filter((p) => p.endsWith(".rbitem"))).toEqual(["fractions.rbitem"]);
  });
  it("N3 : après une fin incomplète, une ressource créée depuis sous un nom libéré n'est pas prise pour le remplaçant", async () => {
    let held = true;
    const from = newDevice();
    for (const n of ["alphabet", "zoo"]) {
      await addResource(from.roots.resource, n, n, "neuf");
      await addResource(fresh.roots.resource, n, n, "ancien");
    }
    const parts = with_(fresh, "resource", { write: async (p, x) => { if (held && p === "zoo.rbitem") throw new Error("verrouillé"); await fresh.roots.resource.write(p, x); } });
    const b = await opened(from);
    await expect(restore(b, parts, await all(b, "replace"))).rejects.toThrow(RESTORE_LATER);
    await addResource(fresh.roots.resource, "alphabet (2)", "Alphabet", "de l'enseignant");
    held = false;
    expect(await recoverRestore(parts)).toBe("finished");
    const read = async (p: string): Promise<string> => (await fresh.roots.resource.read(p)).text();
    expect([await read("alphabet.rbitem"), await read("alphabet (2).rbitem"), await read("zoo.rbitem")]).toEqual(["neuf", "de l'enseignant", "neuf"]);
  });
  it("n1 : fond : une lecture refusée en finissant garde le neuf pour le prochain lancement", async () => {
    await backgroundsOf(fresh.roots.background).addImage(new Blob([await png().arrayBuffer(), "x"], { type: "image/png" }), "Forêt");
    for (const refused of ["foret-2.json", "foret-2.png"]) {
      const d = newDevice();
      for (const p of await names(fresh.roots.background)) await d.roots.background.write(p, await fresh.roots.background.read(p));
      let once = true;
      const parts = with_(d, "background", { read: async (p) => { if (once && p === refused) { once = false; throw new Error("antivirus"); } return d.roots.background.read(p); } });
      const b = await opened(old);
      await expect(restore(b, parts, await all(b, "replace")), refused).rejects.toThrow(RESTORE_LATER);
      expect(await recoverRestore(parts)).toBe("finished");
      expect((await inspect(b, createDevicePlace(d))).find((c) => c.element.kind === "background")!.state).toBe("same");
      expect(await names(d.roots.background)).toHaveLength(3);
    }
  });
  it("n2, n3 : noms réservés par Windows : « déjà là » sur le même poste, et un fond « Aux » se retrouve", async () => {
    const from = newDevice();
    await addResource(from.roots.resource, "aux", "Aux");
    await addResource(from.roots.resource, "Maths etc./a", "A");
    await backgroundsOf(from.roots.background).addImage(png(), "Aux");
    const b = await opened(from);
    expect((await inspect(b, createDevicePlace(from))).filter((c) => c.element.kind === "resource").map((c) => c.state)).toEqual(["same", "same"]);
    await restore(b, fresh, await all(b));
    expect((await backgroundsOf(fresh.roots.background).list()).map((x) => [x.name, x.image?.file])).toEqual([["Aux", "_aux.png"]]);
  });
  it("n4 : un chemin démesuré est nommé et laissé de côté, le reste est sauvegardé", async () => {
    await addResource(old.roots.resource, `${"d".repeat(79)}/`.repeat(6) + "a", "Trop loin");
    const place = createDevicePlace(old);
    const r = await writeBackup(place, await place.list(), [], META);
    expect(r.skipped.map((e) => e.name)).toEqual(["Trop loin"]);
  });
  it("n6 : un fichier étranger rangé dans « Fonds » n'est ni montré ni écrasé", async () => {
    await fresh.roots.background.write("Thumbs.db", new Blob(["windows"]));
    await fresh.roots.background.write("foret.png", new Blob(["à moi"]));
    expect((await createDevicePlace(fresh).list()).map((e) => e.unreadable)).toEqual(["foreign", "foreign"]);
    const b = await opened(old);
    await restore(b, fresh, await all(b));
    expect(await (await fresh.roots.background.read("foret.png")).text()).toBe("à moi");
    expect((await backgroundsOf(fresh.roots.background).list()).map((x) => x.name)).toEqual(["Forêt (2)"]);
  });
});
