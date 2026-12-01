import { describe, expect, it } from "vitest";
import type { AssetInfo, CoreDocument, ElementView } from "../../web/src/core/api";
import { createAssetStore } from "../../web/src/core/asset-store";
import { withPngText } from "../../web/src/platform/png-text";
import { CODE_ASSET_NAME, encodeWeb, PAGE_ASSET_NAME, WEB_KEY, type WebContent } from "../../web/src/web/web-file";
import { ACTIVITY_ASSET_NAME, ACTIVITY_KEY, encodeActivity, newActivity, withRows, withSetting } from "../../web/src/activities/activity-file";
import { activityStates, stateOf, webStates } from "./state";
import { pngBytes } from "./testing";

/** Document minimal : une page, des éléments image dont l'asset est nommé (D15 : `state.web` ne lit que les octets). */
async function fixture(files: ReadonlyArray<readonly [string, Uint8Array]>) {
  const assets = createAssetStore();
  const infos: AssetInfo[] = [];
  const views: ElementView[] = [];
  for (const [name, bytes] of files) {
    const id = await assets.put(new Blob([bytes as BlobPart]));
    infos.push({ id, name, mime: "image/png", size: bytes.length });
    views.push({ kind: "image", id: `e${views.length}`, image: { asset: id, w: 1, h: 1 } } as unknown as ElementView);
  }
  const doc = {
    pageIds: () => ["p0"],
    page: () => ({ id: "p0" }),
    elementIds: () => views.map((v) => v.id),
    element: (id: string) => views.find((v) => v.id === id) ?? null,
    nameLists: () => [],
    version: () => 1,
    canUndo: () => false,
    canRedo: () => false,
    citedAssets: () => infos,
    asset: (id: string) => infos.find((i) => i.id === id) ?? null,
  } as unknown as CoreDocument;
  return { doc, assets };
}
const png = (c: WebContent | null, text?: string): Uint8Array => (c === null && text === undefined ? pngBytes(1, 1) : withPngText(pngBytes(1, 1), WEB_KEY, text ?? encodeWeb(c as WebContent)));
const page: WebContent = { v: 1, type: "page", url: "https://exemple.test/a", title: "Une page", card: true };
const code: WebContent = { v: 1, type: "code", html: "<h1>Salut</h1>", css: "h1{}", js: "1", settings: [{ name: "n", kind: "nombre", value: 2 }] };
const run = async (files: ReadonlyArray<readonly [string, Uint8Array]>) => {
  const { doc, assets } = await fixture(files);
  return stateOf(doc, null, { web: await webStates(doc, assets) }).pages[0]!.elements;
};

describe("state.web (OI69, D15)", () => {
  it("image page-web.png avec iTXt → web.type page, url", async () => {
    const [e] = await run([[PAGE_ASSET_NAME, png(page)]]);
    expect((e as { web?: unknown }).web).toEqual({ type: "page", url: "https://exemple.test/a", title: "Une page", card: true });
  });
  it("bloc → web.type code, size, settings (jamais le code)", async () => {
    const [e] = await run([[CODE_ASSET_NAME, png(code)]]);
    const web = (e as { web?: Record<string, unknown> }).web;
    expect(web).toEqual({ type: "code", title: "Salut", size: 14 + 4 + 1, settings: 1 });
    expect(JSON.stringify(web)).not.toContain("<h1>");
  });
  it("image ordinaire → pas de web", async () => {
    const [a, b] = await run([["photo.png", png(page)], [PAGE_ASSET_NAME, pngBytes(1, 1)]]);
    expect("web" in (a as object)).toBe(false);
    expect("web" in (b as object)).toBe(false);
  });
  it("iTXt invalide → pas de web", async () => {
    const [e] = await run([[PAGE_ASSET_NAME, png(null, '{"v":1,"type":"page","url":"http://x.test/","title":"t"}')]]);
    expect("web" in (e as object)).toBe(false);
  });
});

const ligne = { question: "2 + 2 ?", bonne: "4", mauvaise1: "5", mauvaise2: "", mauvaise3: "", image: "" };
const quiz = withRows(withSetting(newActivity("quiz"), { name: "titre", kind: "texte", value: "Calcul mental" }), [ligne, { ...ligne, question: "3 + 3 ?", bonne: "6" }]);
const actPng = (text: string): Uint8Array => withPngText(pngBytes(1, 1), ACTIVITY_KEY, text);
const runAct = async (files: ReadonlyArray<readonly [string, Uint8Array]>) => {
  const { doc, assets } = await fixture(files);
  return stateOf(doc, null, { web: await webStates(doc, assets), activity: await activityStates(doc, assets) }).pages[0]!.elements as Array<{ activity?: unknown; web?: unknown }>;
};

describe("state.activity (OI82, S7)", () => {
  it("activity : connue, inconnue, illisible", async () => {
    const inconnue = '{"v":1,"type":"activite","modele":"bingo","version":3,"settings":[]}';
    const illisible = '{"v":1,"type":"activite","modele":"quiz","version":1,"settings":"x"}';
    const [a, b, c] = await runAct([[ACTIVITY_ASSET_NAME, actPng(encodeActivity(quiz))], [ACTIVITY_ASSET_NAME, actPng(inconnue)], [ACTIVITY_ASSET_NAME, actPng(illisible)]]);
    expect(a!.activity).toEqual({ model: "quiz", version: 1, title: "Calcul mental", rows: 2, known: true });
    expect(b!.activity).toEqual({ model: "bingo", version: 3, known: false });
    expect("activity" in c!).toBe(false);
  });
  it("activity : jamais de code ni de réglages dans l'état", async () => {
    const [a, b] = await runAct([[ACTIVITY_ASSET_NAME, actPng(encodeActivity(quiz))], [ACTIVITY_ASSET_NAME, actPng('{"v":1,"type":"activite","modele":"bingo","version":3,"settings":[{"name":"js","kind":"texte","value":"alert(1)"}]}')]]);
    const out = JSON.stringify([a, b]);
    expect(out).not.toContain("2 + 2");
    expect(out).not.toContain("alert");
    expect(out).not.toContain('"js"');
    expect(out).not.toContain("settings");
  });
  it("activity : image ordinaire ou autre nom → pas d'activity", async () => {
    const [a, b] = await runAct([["photo.png", actPng(encodeActivity(quiz))], [ACTIVITY_ASSET_NAME, pngBytes(1, 1)]]);
    expect("activity" in a!).toBe(false);
    expect("activity" in b!).toBe(false);
  });
  it("web inchangé", async () => {
    const [p, k, a] = await runAct([[PAGE_ASSET_NAME, png(page)], [CODE_ASSET_NAME, png(code)], [ACTIVITY_ASSET_NAME, actPng(encodeActivity(quiz))]]);
    expect(p!.web).toEqual({ type: "page", url: "https://exemple.test/a", title: "Une page", card: true });
    expect((k!.web as { type: string }).type).toBe("code");
    expect("web" in a!).toBe(false);
  });
});
