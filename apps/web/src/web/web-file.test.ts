import { describe, expect, it } from "vitest";
import { encodePng } from "../platform/png-encode";
import { chronometrer, DELAI_TEST_MS, dureeSousLimite } from "../test-support/duree-sous-charge";
import { withPngText } from "../platform/png-text";
import { blockTitle, CODE_ASSET_NAME, decodeWeb, encodeWeb, isWebAssetName, PAGE_ASSET_NAME, readWebAsset, settingValues, WEB_KEY, type CodeBlock, type WebPage } from "./web-file";

const page: WebPage = { v: 1, type: "page", url: "https://exemple.test/a", title: "Une page" };
const code = (over: Partial<CodeBlock> = {}): CodeBlock => ({ v: 1, type: "code", html: "<h1>Salut</h1>", css: "h1{}", js: "1", settings: [], ...over });
const MARK = "a".repeat(64);

describe("web-file", () => {
  it("page v1 aller-retour", () => {
    expect(decodeWeb(encodeWeb(page))).toEqual(page);
    const full: WebPage = { ...page, card: true, mark: MARK };
    expect(decodeWeb(encodeWeb(full))).toEqual(full);
  });
  it("bloc v1 aller-retour, réglages des 5 genres", () => {
    const b = code({
      mark: MARK,
      settings: [
        { name: "titre", kind: "texte", value: "é" },
        { name: "n", kind: "nombre", value: 3.5 },
        { name: "img", kind: "image", value: "data:image/png;base64,AAAA" },
        { name: "mots", kind: "liste", value: ["a", "b"] },
        { name: "tab", kind: "lignes", columns: [{ name: "c", kind: "texte" }, { name: "k", kind: "choix", choices: ["x", "y"] }], max: 5, value: [{ c: "t", k: "x" }] },
      ],
    });
    expect(decodeWeb(encodeWeb(b))).toEqual(b);
    expect(settingValues(b)).toEqual({ titre: "é", n: 3.5, img: "data:image/png;base64,AAAA", mots: ["a", "b"], tab: [{ c: "t", k: "x" }] });
  });
  it("JSON invalide → null", () => {
    expect(decodeWeb("{pas du json")).toBeNull();
    expect(decodeWeb("[]")).toBeNull();
  });
  it("v: 2 → null", () => {
    expect(decodeWeb(JSON.stringify({ ...page, v: 2 }))).toBeNull();
  });
  it("clé inconnue → null", () => {
    expect(decodeWeb(JSON.stringify({ ...page, extra: 1 }))).toBeNull();
  });
  it("mark mal formée → null", () => {
    expect(decodeWeb(JSON.stringify({ ...page, mark: "xyz" }))).toBeNull();
  });
  it("html+css+js de 256 Kio + 1 octet → null et encodeWeb lève", () => {
    const ok = code({ html: "a".repeat(262_144), css: "", js: "" });
    expect(decodeWeb(JSON.stringify(ok))).not.toBeNull();
    const big = code({ html: "a".repeat(262_144), css: "", js: "b" });
    expect(decodeWeb(JSON.stringify(big))).toBeNull();
    expect(() => encodeWeb(big)).toThrow();
  });
  it("url de 2 049 caractères → null", () => {
    const u = "https://x.test/" + "a".repeat(2049 - 15);
    expect(u).toHaveLength(2049);
    expect(decodeWeb(JSON.stringify({ ...page, url: u }))).toBeNull();
    expect(() => encodeWeb({ ...page, url: u })).toThrow();
  });
  it("url non https ou non canonique → null", () => {
    for (const u of ["http://127.0.0.1:8080/a", "tauri://localhost/x", "javascript:alert(1)", "data:text/html,x", "https://user:pw@x.test/", "https://X.test"]) {
      expect(decodeWeb(JSON.stringify({ ...page, url: u })), u).toBeNull();
      expect(() => encodeWeb({ ...page, url: u }), u).toThrow();
    }
  });
  it("nom de réglage en double → null", () => {
    const s = [{ name: "a", kind: "texte", value: "" }, { name: "a", kind: "nombre", value: 1 }];
    expect(decodeWeb(JSON.stringify(code({ settings: s as never })))).toBeNull();
  });
  it("nom de réglage invalide → null", () => {
    expect(decodeWeb(JSON.stringify(code({ settings: [{ name: "a b", kind: "texte", value: "" }] })))).toBeNull();
  });
  it("nombre non fini ou valeur de mauvais type → null", () => {
    expect(decodeWeb('{"v":1,"type":"code","html":"","css":"","js":"","settings":[{"name":"n","kind":"nombre","value":"1"}]}')).toBeNull();
  });
  it("ordre des clés normalisé", () => {
    const mixed = '{"title":"Une page","url":"https://exemple.test/a","type":"page","v":1}';
    expect(encodeWeb(decodeWeb(mixed)!)).toBe(JSON.stringify(page));
    const mixed2 = '{"settings":[{"kind":"texte","value":"x","name":"a"}],"js":"1","mark":"' + MARK + '","css":"h1{}","html":"<h1>Salut</h1>","type":"code","v":1}';
    expect(encodeWeb(decodeWeb(mixed2)!)).toBe(JSON.stringify(code({ settings: [{ name: "a", kind: "texte", value: "x" }], mark: MARK })).replace(/"settings":\[(.*)\],"mark"/, '"settings":[$1],"mark"'));
  });
  it("noms d'asset", () => {
    expect(isWebAssetName(PAGE_ASSET_NAME)).toBe(true);
    expect(isWebAssetName(CODE_ASSET_NAME)).toBe(true);
    expect(isWebAssetName("photo.png")).toBe(false);
  });
  it("readWebAsset ignore un nom qui n'est pas page-web.png ni bloc-de-code.png", async () => {
    const png = withPngText(await encodePng(1, 1, 4, new Uint8Array([1, 2, 3, 255])), WEB_KEY, encodeWeb(page));
    expect(readWebAsset(png, PAGE_ASSET_NAME)).toEqual(page);
    expect(readWebAsset(png, "photo.png")).toBeNull();
  });
  it("blockTitle : title, h1, défaut, rogné", () => {
    expect(blockTitle(code({ html: "<html><head><title> Mon  titre </title></head><h1>X</h1></html>" }))).toBe("Mon titre");
    expect(blockTitle(code({ html: "<p>a</p><h1 class='x'>Un <b>grand</b> titre</h1>" }))).toBe("Un grand titre");
    expect(blockTitle(code({ html: "<p>rien</p>" }))).toBe("Bloc de code");
    expect(blockTitle(code({ html: "<title>" + "z".repeat(300) + "</title>" }))).toHaveLength(200);
  });
  it("blockTitle : un HTML hostile de 262 144 caractères ne fige pas la page (OS10, H18)", async () => {
    const hostile = ["<title>".repeat(37_000), "<title".repeat(43_000), `<title>${"<".repeat(262_000)}</title>`, `<h1>${"<".repeat(262_000)}</h1>`];
    for (const html of hostile) {
      await dureeSousLimite(500, () => chronometrer(() => void blockTitle(code({ html }))));
    }
    expect(blockTitle(code({ html: `<h1><img src="data:${"A".repeat(200_000)}"> Titre</h1>` }))).toBe("Titre");
  }, DELAI_TEST_MS);
});
