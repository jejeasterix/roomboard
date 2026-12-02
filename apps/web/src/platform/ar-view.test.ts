// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from "vitest";
import { canShowAr, openAr } from "./ar-view";

afterEach(() => { vi.useRealTimers(); vi.restoreAllMocks(); });

const fakeDoc = (supports: (t: string) => boolean): Document =>
  ({ createElement: () => ({ relList: { supports } }) }) as unknown as Document;

describe("OJ10 canShowAr", () => {
  it("vrai quand relList.supports('ar') est vrai", () => {
    const seen: string[] = [];
    expect(canShowAr(fakeDoc((t) => { seen.push(t); return true; }))).toBe(true);
    expect(seen).toEqual(["ar"]);
  });
  it("faux quand il est faux", () => expect(canShowAr(fakeDoc(() => false))).toBe(false));
  it("faux quand supports lève", () => expect(canShowAr(fakeDoc(() => { throw new Error("x"); }))).toBe(false));
  it("faux quand la fonction est absente", () => {
    expect(canShowAr({ createElement: () => ({ relList: {} }) } as unknown as Document)).toBe(false);
    expect(canShowAr({ createElement: () => ({}) } as unknown as Document)).toBe(false);
  });
  it("sans argument : lit le document global (happy-dom ne sait pas « ar » : faux, sans exception)", () => {
    expect(typeof canShowAr()).toBe("boolean");
  });
});

describe("OJ10 openAr", () => {
  it("lien rel=ar, un seul enfant IMG vide, href blob, download, Blob usdz, un clic synchrone, adresse rendue après 60 s", () => {
    vi.useFakeTimers();
    let blob: Blob | undefined;
    const create = vi.fn((b: Blob) => { blob = b; return "blob:fake-1"; });
    const revoke = vi.fn();
    vi.stubGlobal("URL", Object.assign(URL, { createObjectURL: create, revokeObjectURL: revoke }));
    let link: HTMLAnchorElement | undefined;
    let hrefAtClick = "";
    const clicks = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (this: HTMLAnchorElement) { link = this; hrefAtClick = this.getAttribute("href") ?? ""; });
    openAr(new Uint8Array([1, 2, 3]));
    expect(clicks).toHaveBeenCalledTimes(1);
    expect(create).toHaveBeenCalledTimes(1);
    expect(blob!.type).toBe("model/vnd.usdz+zip");
    expect(blob!.size).toBe(3);
    expect(link!.getAttribute("rel")).toBe("ar");
    expect(hrefAtClick).toBe("blob:fake-1");
    expect(link!.getAttribute("download")).toBe("solide.usdz");
    expect(link!.children).toHaveLength(1);
    expect(link!.children[0]!.tagName).toBe("IMG");
    expect(link!.children[0]!.getAttribute("alt")).toBe("");
    expect(revoke).not.toHaveBeenCalled();
    vi.advanceTimersByTime(59_999);
    expect(revoke).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(revoke).toHaveBeenCalledExactlyOnceWith("blob:fake-1");
    vi.unstubAllGlobals();
  });
});
