import { describe, expect, it } from "vitest";
import { BLOC_SECRET_KEY } from "../device-settings";
import type { KeyValue } from "../profile-store";
import { installSecret, isTrusted, markOf, markPayload } from "./web-mark";
import { decodeWeb, encodeWeb, type WebContent, type WebPage } from "./web-file";

const mem = (): KeyValue & { m: Map<string, string> } => {
  const m = new Map<string, string>();
  return { m, getItem: (k) => m.get(k) ?? null, setItem: (k, v) => void m.set(k, v), removeItem: (k) => void m.delete(k) };
};
const page: WebPage = { v: 1, type: "page", url: "https://exemple.test/", title: "t" };

describe("web-mark", () => {
  it("marque vérifiée sur le même secret", async () => {
    const s = await installSecret(mem());
    const c: WebContent = { ...page, mark: await markOf(s, page) };
    expect(c.mark).toMatch(/^[0-9a-f]{64}$/);
    expect(await isTrusted(s, c)).toBe(true);
  });
  it("la marque ignore card et title", async () => {
    const s = await installSecret(mem());
    const mark = await markOf(s, page);
    expect(await isTrusted(s, { ...page, title: "autre", card: true, mark })).toBe(true);
  });
  it("un caractère changé → non sûr", async () => {
    const s = await installSecret(mem());
    const mark = await markOf(s, page);
    expect(await isTrusted(s, { ...page, url: "https://exemple.test/x", mark })).toBe(false);
    const flipped = (mark[0] === "0" ? "1" : "0") + mark.slice(1);
    expect(await isTrusted(s, { ...page, mark: flipped })).toBe(false);
  });
  it("autre secret → non sûr", async () => {
    const mark = await markOf(await installSecret(mem()), page);
    expect(await isTrusted(await installSecret(mem()), { ...page, mark })).toBe(false);
  });
  it("marque absente ou mal formée → non sûr", async () => {
    const s = await installSecret(mem());
    expect(await isTrusted(s, page)).toBe(false);
    expect(await isTrusted(s, { ...page, mark: "zz" })).toBe(false);
  });
  it("secret gardé sous roomboard.bloc.secret et relu", async () => {
    const kv = mem();
    const a = await markOf(await installSecret(kv), page);
    expect(kv.m.get(BLOC_SECRET_KEY)).toMatch(/^[0-9a-f]{64}$/);
    expect(await markOf(await installSecret(kv), page)).toBe(a);
  });
  it("secret mal formé remplacé", async () => {
    const kv = mem();
    kv.setItem(BLOC_SECRET_KEY, "pas du hex");
    await installSecret(kv);
    expect(kv.m.get(BLOC_SECRET_KEY)).toMatch(/^[0-9a-f]{64}$/);
  });
  it("kv qui lève à l'écriture : secret de séance", async () => {
    const kv: KeyValue = { getItem: () => null, setItem: () => { throw new Error("plein"); }, removeItem: () => undefined };
    const s = await installSecret(kv);
    expect(await isTrusted(s, { ...page, mark: await markOf(s, page) })).toBe(true);
  });
  it("marque stable pour des clés mélangées", async () => {
    const s = await installSecret(mem());
    const ordered: WebContent = { v: 1, type: "code", html: "h", css: "", js: "", settings: [{ name: "a", kind: "texte", value: "x" }] };
    const mixed = JSON.parse('{"settings":[{"value":"x","kind":"texte","name":"a"}],"js":"","css":"","html":"h","type":"code","v":1}') as WebContent;
    expect(await markOf(s, mixed)).toBe(await markOf(s, ordered));
    const decoded = decodeWeb(encodeWeb({ ...mixed, mark: await markOf(s, mixed) } as WebContent))!;
    expect(await isTrusted(s, decoded)).toBe(true);
  });
  it("texte signé : seul le contenu", () => {
    expect(markPayload(page)).toBe('roomboard-web-v1\0["page","https://exemple.test/"]');
  });
});
