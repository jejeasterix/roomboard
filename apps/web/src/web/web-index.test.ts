import { describe, expect, it, vi } from "vitest";
import { encodePng } from "../platform/png-encode";
import { withPngText } from "../platform/png-text";
import { encodeWeb, PAGE_ASSET_NAME, WEB_KEY, type WebPage } from "./web-file";
import { installSecret, markOf } from "./web-mark";
import { createWebIndex, type WebEntry } from "./web-index";
import { ACTIVITY_ASSET_NAME } from "../activities/activity-file";

const page: WebPage = { v: 1, type: "page", url: "https://exemple.test/", title: "t" };
const secret = (): Promise<CryptoKey> => installSecret(null);

async function pageBlob(c: WebPage): Promise<Blob> {
  const png = withPngText(await encodePng(1, 1, 4, new Uint8Array([1, 2, 3, 255])), WEB_KEY, encodeWeb(c));
  return new Blob([png as BlobPart], { type: "image/png" });
}

describe("web-index", () => {
  it("image ordinaire → null sans lire les octets", async () => {
    const blob = new Blob([new Uint8Array([1])]);
    const spy = vi.spyOn(blob, "arrayBuffer");
    const ix = createWebIndex({ blob: () => blob, secret });
    expect(ix.peek("a")).toBeUndefined();
    expect(await ix.load("a", "photo.png")).toBeNull();
    expect(ix.peek("a")).toBeNull();
    expect(spy).not.toHaveBeenCalled();
  });
  it("asset web lu une fois (deux load, une lecture)", async () => {
    const blob = await pageBlob(page);
    const spy = vi.spyOn(blob, "arrayBuffer");
    const ix = createWebIndex({ blob: () => blob, secret });
    const [a, b] = await Promise.all([ix.load("a", PAGE_ASSET_NAME), ix.load("a", PAGE_ASSET_NAME)]);
    await ix.load("a", PAGE_ASSET_NAME);
    expect(spy).toHaveBeenCalledTimes(1);
    expect(a?.content).toEqual(page);
    expect(b).toBe(a);
    expect(ix.peek("a")).toBe(a);
  });
  it("onChange appelé après la lecture, et se désabonne", async () => {
    const blob = await pageBlob(page);
    const ix = createWebIndex({ blob: () => blob, secret });
    const fn = vi.fn();
    const off = ix.onChange(fn);
    await ix.load("a", PAGE_ASSET_NAME);
    expect(fn).toHaveBeenCalledTimes(1);
    off();
    await ix.load("b", PAGE_ASSET_NAME);
    expect(fn).toHaveBeenCalledTimes(1);
  });
  it("trusted suit isTrusted", async () => {
    const s = await secret();
    const good = await pageBlob({ ...page, mark: await markOf(s, page) });
    const none = await pageBlob(page);
    const blobs: Record<string, Blob> = { g: good, n: none };
    const ix = createWebIndex({ blob: (id) => blobs[id], secret: async () => s });
    expect((await ix.load("g", PAGE_ASSET_NAME))?.trusted).toBe(true);
    expect((await ix.load("n", PAGE_ASSET_NAME))?.trusted).toBe(false);
  });
  it("octets absents → null, non gardé", async () => {
    const ix = createWebIndex({ blob: () => undefined, secret });
    expect(await ix.load("x", PAGE_ASSET_NAME)).toBeNull();
    expect(ix.peek("x")).toBeUndefined();
  });
  it("activite.png sans bloc : image ordinaire", async () => {
    const blob = new Blob([new Uint8Array([1])]);
    const spy = vi.spyOn(blob, "arrayBuffer");
    const ix = createWebIndex({ blob: () => blob, secret });
    expect(await ix.load("a", ACTIVITY_ASSET_NAME)).toBeNull();
    expect(spy).not.toHaveBeenCalled();
  });
  it("activite.png avec dépendance : entrée de l'activité, lue une fois", async () => {
    const blob = new Blob([new Uint8Array([1, 2])]);
    const entry = { content: { v: 1, type: "code", html: "", css: "", js: "", settings: [] }, trusted: true } as WebEntry;
    const activity = vi.fn(async (_png: Uint8Array) => entry);
    const ix = createWebIndex({ blob: () => blob, secret, activity });
    const [a, b] = await Promise.all([ix.load("a", ACTIVITY_ASSET_NAME), ix.load("a", ACTIVITY_ASSET_NAME)]);
    expect(a).toBe(entry);
    expect(b).toBe(entry);
    expect(activity).toHaveBeenCalledTimes(1);
    expect(activity.mock.calls[0]![0]).toEqual(new Uint8Array([1, 2]));
    expect(ix.peek("a")).toBe(entry);
  });
  it("activité illisible : null", async () => {
    const ix = createWebIndex({ blob: () => new Blob([new Uint8Array([1])]), secret, activity: async () => null });
    expect(await ix.load("a", ACTIVITY_ASSET_NAME)).toBeNull();
    expect(ix.peek("a")).toBeNull();
  });
});
