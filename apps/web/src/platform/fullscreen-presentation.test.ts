// T9 (M4, relecture OH12) : demande de plein écran retenue avant l'attente ; sortie à la résolution si la présentation
// est déjà finie ; un plein écran que l'utilisateur avait avant de présenter n'est jamais quitté.
import { describe, expect, it, vi } from "vitest";
import { tauriFullscreen, webFullscreen } from "./fullscreen";

function fakeDoc(full = false) {
  let release: () => void = () => {};
  const el = { requestFullscreen: vi.fn(() => new Promise<void>((r) => { release = () => { doc.fullscreenElement = el; r(); }; })) };
  const doc = {
    fullscreenEnabled: true,
    fullscreenElement: (full ? {} : null) as unknown,
    documentElement: el,
    exitFullscreen: vi.fn(async () => { doc.fullscreenElement = null; }),
    addEventListener: () => {},
  };
  return { doc, el, resolve: () => release() };
}
function fakeWin(full = false) {
  let release: () => void = () => {};
  const win = {
    full,
    setFullscreen: vi.fn((on: boolean) => (on ? new Promise<void>((r) => { release = () => { win.full = true; r(); }; }) : Promise.resolve().then(() => { win.full = false; }))),
    isFullscreen: vi.fn(async () => win.full),
    onResized: vi.fn(async () => () => {}),
  };
  return { win, resolve: () => release() };
}

describe("plein écran de la présentation (T9, M4)", () => {
  it("navigateur : présentation finie pendant la demande : le plein écran obtenu est quitté à la résolution", async () => {
    const { doc, resolve } = fakeDoc();
    const port = webFullscreen(doc as unknown as Document);
    const entering = port.enter();
    await port.exit();
    resolve();
    expect(await entering).toBe(false);
    expect(doc.exitFullscreen).toHaveBeenCalledTimes(1);
    expect(doc.fullscreenElement).toBeNull();
  });
  it("navigateur : plein écran de l'utilisateur avant la présentation : jamais quitté", async () => {
    const { doc, el } = fakeDoc(true);
    const port = webFullscreen(doc as unknown as Document);
    expect(await port.enter()).toBe(true);
    await port.exit();
    expect(el.requestFullscreen).not.toHaveBeenCalled();
    expect(doc.exitFullscreen).not.toHaveBeenCalled();
  });
  it("coque : présentation finie pendant la demande : la fenêtre quitte le plein écran à la résolution", async () => {
    const { win, resolve } = fakeWin();
    const port = tauriFullscreen(win);
    const entering = port.enter();
    await vi.waitFor(() => expect(win.setFullscreen).toHaveBeenCalledWith(true));
    await port.exit();
    resolve();
    expect(await entering).toBe(false);
    expect(win.setFullscreen).toHaveBeenLastCalledWith(false);
    expect(win.full).toBe(false);
  });
  it("coque : fenêtre déjà en plein écran avant la présentation : jamais quittée", async () => {
    const { win } = fakeWin(true);
    const port = tauriFullscreen(win);
    expect(await port.enter()).toBe(true);
    await port.exit();
    expect(win.setFullscreen).not.toHaveBeenCalledWith(false);
    expect(win.full).toBe(true);
  });
});
