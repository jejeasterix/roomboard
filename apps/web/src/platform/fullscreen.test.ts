import { describe, expect, it, vi } from "vitest";
import { tauriFullscreen, webFullscreen } from "./fullscreen";

function fakeDoc(enabled = true, refuse = false) {
  const listeners = new Set<() => void>();
  const doc = {
    fullscreenEnabled: enabled,
    fullscreenElement: null as unknown,
    documentElement: {
      requestFullscreen: vi.fn(async () => {
        if (refuse) throw new Error("refus");
        doc.fullscreenElement = doc.documentElement;
        listeners.forEach((l) => l());
      }),
    },
    exitFullscreen: vi.fn(async () => { doc.fullscreenElement = null; listeners.forEach((l) => l()); }),
    addEventListener: (_: string, l: () => void) => listeners.add(l),
    removeEventListener: (_: string, l: () => void) => listeners.delete(l),
  };
  return doc;
}

describe("plein écran (OH12, DA-4)", () => {
  it("navigateur : pris", async () => {
    const d = fakeDoc();
    expect(await webFullscreen(d as unknown as Document).enter()).toBe(true);
  });
  it("navigateur : refusé ou absent → faux, sans lever", async () => {
    expect(await webFullscreen(fakeDoc(true, true) as unknown as Document).enter()).toBe(false);
    expect(await webFullscreen(fakeDoc(false) as unknown as Document).enter()).toBe(false);
  });
  it("navigateur : Échap du navigateur → onLeave ; notre propre sortie ne le rappelle pas", async () => {
    const d = fakeDoc();
    const port = webFullscreen(d as unknown as Document);
    const cb = vi.fn();
    port.onLeave(cb);
    await port.enter();
    d.fullscreenElement = null;
    await d.exitFullscreen.getMockImplementation()!();
    expect(cb).toHaveBeenCalledTimes(1);
    await port.enter();
    await port.exit();
    expect(cb).toHaveBeenCalledTimes(1);
  });
  it("coque : setFullscreen(true), puis sortie de la fenêtre → onLeave", async () => {
    let resized: (() => void) | null = null;
    let full = false;
    const win = {
      setFullscreen: vi.fn(async (on: boolean) => { full = on; }),
      isFullscreen: vi.fn(async () => full),
      onResized: vi.fn(async (cb: () => void) => { resized = cb; return () => {}; }),
    };
    const port = tauriFullscreen(win);
    const cb = vi.fn();
    port.onLeave(cb);
    expect(await port.enter()).toBe(true);
    expect(win.setFullscreen).toHaveBeenCalledWith(true);
    full = false;
    resized!();
    await new Promise((r) => setTimeout(r, 0));
    expect(cb).toHaveBeenCalledTimes(1);
  });
  it("coque : setFullscreen refusé → faux", async () => {
    const win = { setFullscreen: vi.fn(async () => { throw new Error("permission"); }), isFullscreen: async () => false, onResized: async () => () => {} };
    expect(await tauriFullscreen(win).enter()).toBe(false);
  });
});
