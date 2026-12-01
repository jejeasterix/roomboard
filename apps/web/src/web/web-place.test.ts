import { describe, expect, it } from "vitest";
import type { Command, ImageElement, Matrix } from "../core/api";
import { encodePng } from "../platform/png-encode";
import { installSecret, isTrusted } from "./web-mark";
import { readWebAsset, type CodeBlock, type WebContent, type WebPage } from "./web-file";
import { placeWeb, replaceWeb, webAssetBlob, type WebPlaceDeps } from "./web-place";

const M: Matrix = [1, 0, 0, 1, 100, 50];
const page: WebPage = { v: 1, type: "page", url: "https://exemple.fr/a", title: "A" };
const code: CodeBlock = { v: 1, type: "code", html: "<p>x</p>", css: "", js: "", settings: [] };

async function setup(existing: { rank: number; w: number; h: number; matrix: Matrix } | null = null) {
  const secret = await installSecret(null);
  const puts: Blob[] = [];
  const log: Command[] = [];
  const steps: number[] = [];
  const deps: WebPlaceDeps = {
    assets: { put: async (b) => { puts.push(b); return "a".repeat(64); } },
    runAll(cmds) {
      steps.push(cmds.length);
      let created: readonly string[] = [];
      for (const c of cmds) {
        const cmd = typeof c === "function" ? c(created) : c;
        log.push(cmd);
        if (cmd.type === "AddImage") created = ["nouveau"];
      }
      return created;
    },
    element: (id) => (existing === null || id !== "vieux" ? null : { page: "p1", el: { kind: "image", id, transform: existing.matrix, image: { asset: "x", w: existing.w, h: existing.h } } as ImageElement }),
    rank: () => existing?.rank ?? 0,
    secret: async () => secret,
    card: async () => encodePng(1, 1, 4, new Uint8Array(4)),
  };
  return { deps, puts, log, steps, secret };
}
const read = async (b: Blob, name: string): Promise<WebContent | null> => readWebAsset(new Uint8Array(await b.arrayBuffer()), name);

describe("pose d'un élément web (T4)", () => {
  it("placeWeb : un AddImage, nom page-web.png, iTXt relu égal, marque vérifiée", async () => {
    const s = await setup();
    expect(await placeWeb(s.deps, "p1", page, M, 960, 540)).toBe("nouveau");
    const add = s.log.find((c) => c.type === "AddImage");
    expect(s.log.filter((c) => c.type === "AddImage")).toHaveLength(1);
    expect(add).toMatchObject({ type: "AddImage", page: "p1", w: 960, h: 540, matrix: M, asset: { name: "page-web.png", mime: "image/png" } });
    const back = await read(s.puts[0]!, "page-web.png");
    expect(back).toMatchObject({ type: "page", url: page.url, title: "A" });
    expect(await isTrusted(s.secret, back!)).toBe(true);
    expect(s.steps).toEqual([2]);
  });
  it("placeWeb d'un bloc : nom bloc-de-code.png, pas de lien", async () => {
    const s = await setup();
    await placeWeb(s.deps, "p1", code, M, 400, 300);
    expect(s.log.find((c) => c.type === "AddImage")).toMatchObject({ asset: { name: "bloc-de-code.png" } });
    expect(s.log.some((c) => c.type === "SetStyle")).toBe(false);
    expect(await isTrusted(s.secret, (await read(s.puts[0]!, "bloc-de-code.png"))!)).toBe(true);
  });
  it("look.link = url", async () => {
    const s = await setup();
    await placeWeb(s.deps, "p1", page, M, 960, 540);
    expect(s.log).toContainEqual({ type: "SetStyle", ids: ["nouveau"], patch: { link: page.url } });
  });
  it("replaceWeb : Delete, AddImage, Restack au même rang, une seule étape", async () => {
    const s = await setup({ rank: 3, w: 500, h: 400, matrix: [2, 0, 0, 2, 7, 9] });
    expect(await replaceWeb(s.deps, "vieux", code, "marquer")).toBe("nouveau");
    expect(s.steps).toEqual([3]);
    expect(s.log.map((c) => c.type)).toEqual(["Delete", "AddImage", "Restack"]);
    expect(s.log[0]).toEqual({ type: "Delete", ids: ["vieux"] });
    expect(s.log[1]).toMatchObject({ page: "p1", w: 500, h: 400, matrix: [2, 0, 0, 2, 7, 9] });
    expect(s.log[2]).toEqual({ type: "Restack", ids: ["nouveau"], to: 3 });
  });
  it("replaceWeb d'une page : le lien suit la nouvelle adresse, dans la même étape", async () => {
    const s = await setup({ rank: 1, w: 960, h: 540, matrix: M });
    await replaceWeb(s.deps, "vieux", page, "marquer");
    expect(s.steps).toEqual([4]);
    expect(s.log).toContainEqual({ type: "SetStyle", ids: ["nouveau"], patch: { link: page.url } });
  });
  it("replaceWeb marquer : marque vérifiée", async () => {
    const s = await setup({ rank: 0, w: 10, h: 10, matrix: M });
    await replaceWeb(s.deps, "vieux", code, "marquer");
    expect(await isTrusted(s.secret, (await read(s.puts[0]!, "bloc-de-code.png"))!)).toBe(true);
  });
  it("replaceWeb garder : marque recopiée, non vérifiée", async () => {
    const s = await setup({ rank: 0, w: 10, h: 10, matrix: M });
    const mark = "b".repeat(64);
    await replaceWeb(s.deps, "vieux", { ...code, mark }, "garder");
    const back = (await read(s.puts[0]!, "bloc-de-code.png"))!;
    expect(back.mark).toBe(mark);
    expect(await isTrusted(s.secret, back)).toBe(false);
  });
  it("replaceWeb : élément inconnu → null, rien d'écrit", async () => {
    const s = await setup();
    expect(await replaceWeb(s.deps, "absent", code, "marquer")).toBeNull();
    expect(s.log).toEqual([]);
  });
  it("aucune commande Fill, jamais", async () => {
    const s = await setup({ rank: 0, w: 10, h: 10, matrix: M });
    await placeWeb(s.deps, "p1", page, M, 960, 540);
    await replaceWeb(s.deps, "vieux", page, "garder");
    expect(s.log.some((c) => c.type === "Fill" || c.type === "ImageFill" as string)).toBe(false);
  });
  it("webAssetBlob : octets PNG, type image/png", async () => {
    const s = await setup();
    const { blob, name } = await webAssetBlob(s.deps, page, 960, 540);
    expect([blob.type, name]).toEqual(["image/png", "page-web.png"]);
  });
});
