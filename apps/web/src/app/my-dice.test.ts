import "fake-indexeddb/auto";
import { beforeEach, describe, expect, it } from "vitest";
import { valueOf } from "../chance/dice/kinds";
import { STORAGE_FULL_MESSAGE } from "../platform/idb";
import { createIdbLibraryFiles, createMemoryLibraryFiles, type LibraryFiles } from "../platform/library-files";
import { createMyDice, facesProblem, MY_DICE_MAX, type DraftFace, type MyDiceDeps } from "./my-dice";

const word = (text: string): DraftFace => ({ type: "word", text });
const six = (...l: (DraftFace | null)[]): (DraftFace | null)[] => Array.from({ length: 6 }, (_, i) => l[i] ?? null);
let t = 0;
const deps: MyDiceDeps = { now: () => new Date(1_800_000_000_000 + t++ * 1000).toISOString(), shrink: async (blob) => ((await blob.text()).startsWith("image") ? { blob: new Blob(["petite"], { type: "image/webp" }), w: 40, h: 30 } : null) };
let files: LibraryFiles;
beforeEach(() => { files = createMemoryLibraryFiles("dice"); });
const words = (d: { parts: readonly { faces: readonly { mark: { type: string; text?: string } }[] }[] }) => d.parts[0]!.faces.map((f) => f.mark.text);

describe("OT79 : faces d'un dé de l'enseignant", () => {
  it("six, trois ou deux faces remplies : chances égales ; sinon une phrase claire", () => {
    const n = (k: number) => facesProblem(six(...Array.from({ length: k }, (_, i) => word(`m${i}`))));
    expect([n(2), n(3), n(6)]).toEqual([null, null, null]);
    expect(n(0)).toContain("au moins deux");
    expect(n(1)).toContain("au moins deux");
    expect(n(4)).toContain("plus souvent");
    expect(n(5)).toContain("plus souvent");
  });
  it("deux ou trois faces : chacune répétée autant de fois", async () => {
    const dice = createMyDice(files, deps);
    const id = await dice.save({ name: "Pile ou face", faces: six(null, word("pile"), null, word("face")) }, null);
    const l = words(dice.get(id)!);
    expect(l.filter((x) => x === "pile")).toHaveLength(3);
    expect(l.filter((x) => x === "face")).toHaveLength(3);
    // L'éditeur retrouve les faces telles qu'elles ont été remplies.
    expect(dice.get(id)!.draft.faces.map((f) => f !== null)).toEqual([false, true, false, true, false, false]);
  });
});

describe("OT79 : dés gardés sur l'appareil", () => {
  it("mots et images mélangés, retrouvés après une réouverture (IndexedDB) ; sans valeur", async () => {
    const open = () => createMyDice(createIdbLibraryFiles(indexedDB, "dice", "essai-des", async () => true), deps);
    const a = open();
    const picture = (await a.picture(new Blob(["image de chat"]), "chat noir.png"))!;
    const id = await a.save({ name: "  Animaux ", faces: six(word("chien"), { type: "image", picture }, word("loup")) }, null);
    const b = open();
    await b.load();
    const die = b.get(id)!;
    expect([die.label, die.numeric, die.parts[0]!.shape]).toEqual(["Animaux", false, "d6"]);
    const mark = die.parts[0]!.faces[1]!.mark;
    if (mark.type !== "image") throw new Error("image attendue");
    expect([mark.picture.name, mark.picture.w, mark.picture.h, mark.picture.blob.type, await mark.picture.blob.text()]).toEqual(["chat noir", 40, 30, "image/webp", "petite"]);
    expect(valueOf({ die, faces: [1] })).toBeNull();
  });
  it("modifier garde l'identité et change le dessin ; un seul fichier par dé", async () => {
    const dice = createMyDice(files, deps);
    const id = await dice.save({ name: "A", faces: six(word("un"), word("deux")) }, null);
    const before = dice.get(id)!;
    expect(await dice.save({ name: "B", faces: six(word("trois"), word("deux")) }, id)).toBe(id);
    expect(dice.get(id)!.label).toBe("B");
    expect(dice.get(id)!.parts[0]!.key).not.toBe(before.parts[0]!.key);
    expect(await files.list()).toHaveLength(1);
  });
  it("sans nom : un nom est donné ; copier : un autre dé, nommé copie", async () => {
    const dice = createMyDice(files, deps);
    const a = await dice.save({ name: "", faces: six(word("un"), word("deux")) }, null);
    await dice.save({ name: " ", faces: six(word("un"), word("deux")) }, null);
    const c = await dice.copy(a);
    expect(dice.all().map((d) => d.label)).toEqual(["Mon dé", "Mon dé 2", "Mon dé (copie)"]);
    expect(c).not.toBe(a);
  });
  it("supprimer, puis revenir en arrière : le même dé, à la même place", async () => {
    const dice = createMyDice(files, deps);
    const a = await dice.save({ name: "A", faces: six(word("un"), word("deux")) }, null);
    await dice.save({ name: "B", faces: six(word("un"), word("deux")) }, null);
    const back = await dice.remove(a);
    expect(dice.all().map((d) => d.label)).toEqual(["B"]);
    expect(await files.list()).toHaveLength(1);
    await back();
    expect(dice.all().map((d) => d.label)).toEqual(["A", "B"]);
    expect(dice.get(a)).toBeDefined();
  });
  it("plus de place : une phrase, et le dé d'avant reste, ici et après une réouverture", async () => {
    const dice = createMyDice(files, deps);
    const id = await dice.save({ name: "A", faces: six(word("un"), word("deux")) }, null);
    const write = files.write;
    (files as { write: unknown }).write = async () => { throw new Error(STORAGE_FULL_MESSAGE); };
    await expect(dice.save({ name: "B", faces: six(word("x"), word("y")) }, id)).rejects.toThrow("Il n'y a plus de place");
    expect(dice.get(id)!.label).toBe("A");
    (files as { write: unknown }).write = write;
    const again = createMyDice(files, deps);
    await again.load();
    expect(again.get(id)!.label).toBe("A");
  });
  it("nombre de dés limité, avec une phrase", async () => {
    const dice = createMyDice(files, deps);
    for (let i = 0; i < MY_DICE_MAX; i++) await dice.save({ name: "", faces: six(word("un"), word("deux")) }, null);
    await expect(dice.copy(dice.all()[0]!.id)).rejects.toThrow(`${MY_DICE_MAX} dés`);
  });
  it("fichier abîmé ignoré ; coupure entre l'écriture et le retrait : la dernière version gagne", async () => {
    const dice = createMyDice(files, deps);
    const id = await dice.save({ name: "A", faces: six(word("un"), word("deux")) }, null);
    const [old] = await files.list();
    const kept = await files.read(old!.path);
    await dice.save({ name: "B", faces: six(word("un"), word("deux")) }, id);
    await files.write(old!.path, kept);
    await files.write("abime.1.json", new Blob(["{"]));
    const again = createMyDice(files, deps);
    await again.load();
    expect(again.all().map((d) => d.label)).toEqual(["B"]);
  });
  it("deux onglets du navigateur : le dernier enregistré gagne ; supprimé dans l'un, il ne revient pas", async () => {
    const [a, b] = [createMyDice(files, deps), createMyDice(files, deps)];
    const id = await a.save({ name: "A1", faces: six(word("un"), word("deux")) }, null);
    await b.load();
    for (const name of ["A2", "A3"]) await a.save({ name, faces: six(word("un"), word("deux")) }, id);
    await b.save({ name: "B2", faces: six(word("un"), word("deux")) }, id);
    const c = createMyDice(files, deps);
    await c.load();
    expect(c.all().map((d) => d.label)).toEqual(["B2"]);
    await a.remove(id);
    await c.load();
    expect(c.all()).toEqual([]);
  });
  it("suppression annulée : la version avance, un autre onglet voit le vrai dé", async () => {
    const [a, b] = [createMyDice(files, deps), createMyDice(files, deps)];
    const id = await a.save({ name: "chat", faces: six(word("un"), word("deux")) }, null);
    await b.load();
    await a.save({ name: "loup", faces: six(word("un"), word("deux")) }, id);
    await (await a.remove(id))();
    await b.load();
    expect(b.get(id)!.label).toBe("loup");
  });
  it("deux appuis rapides sur « Copier » : deux noms", async () => {
    const dice = createMyDice(files, deps);
    const id = await dice.save({ name: "A", faces: six(word("un"), word("deux")) }, null);
    await Promise.all([dice.copy(id), dice.copy(id)]);
    expect(dice.all().map((d) => d.label)).toEqual(["A", "A (copie)", "A (copie) 2"]);
  });
  it("dé enregistré pendant une lecture lente : il reste dans la liste", async () => {
    const dice = createMyDice(files, deps);
    await dice.save({ name: "A", faces: six(word("un"), word("deux")) }, null);
    const list = files.list;
    (files as { list: unknown }).list = async () => { const l = await list(); await new Promise((r) => setTimeout(r, 20)); return l; };
    await Promise.all([dice.load(), dice.save({ name: "B", faces: six(word("un"), word("deux")) }, null)]);
    expect(dice.all().map((d) => d.label)).toEqual(["A", "B"]);
  });
  it("copies d'un dé au nom long : trois noms différents, 30 caractères au plus", async () => {
    const dice = createMyDice(files, deps);
    const id = await dice.save({ name: "Les animaux de la ferme du Nord", faces: six(word("un"), word("deux")) }, null);
    await dice.copy(id);
    await dice.copy(id);
    const l = dice.all().map((d) => d.label);
    expect(new Set(l).size).toBe(3);
    expect(l.every((n) => n.length <= 30)).toBe(true);
    expect(l[2]).toMatch(/\(copie\) 2$/);
  });
  it("pas une image : null ; prévient à chaque changement", async () => {
    const dice = createMyDice(files, deps);
    expect(await dice.picture(new Blob(["texte"]), "notes.txt")).toBeNull();
    let n = 0;
    const off = dice.onChange(() => n++);
    const id = await dice.save({ name: "A", faces: six(word("un"), word("deux")) }, null);
    await dice.remove(id);
    off();
    await dice.save({ name: "A", faces: six(word("un"), word("deux")) }, null);
    expect(n).toBe(2);
  });
});

describe("OV10 : dés du poste et dés du compte", () => {
  it("un dé commencé sur le poste ne se montre pas sous le compte, et revient au départ ; celui du compte disparaît", async () => {
    let account = false;
    const files = createMemoryLibraryFiles("dice");
    const dice = createMyDice(files, { now: () => "2026-12-28", shrink: async () => null, account: () => account });
    await dice.load();
    dice.keepUnfinished({ id: null, draft: { name: "Du poste", faces: [] } });
    account = true;
    await dice.load();
    expect(dice.unfinished()).toEqual([]);
    dice.keepUnfinished({ id: null, draft: { name: "Du compte", faces: [] } });
    dice.keepUnfinished({ id: null, draft: { name: "Ouvert avant", faces: [] } }, false);
    account = false;
    await dice.load();
    expect(dice.unfinished().map((u) => u.draft.name)).toEqual(["Du poste", "Ouvert avant"]);
  });
});
