// @vitest-environment happy-dom
import { cleanup, render } from "@solidjs/testing-library";
import { afterEach, describe, expect, it, vi } from "vitest";
import { KEEPS_OWN_KEYS } from "../app/present";
import type { PhotoFrame } from "../trace/photo";
import { PHOTO_CHOICES, PhotoLayer, type PhotoDestination } from "./PhotoLayer";

const W = 1000;
const H = 600;

function setup(how: "touch" | "key") {
  const mount = document.createElement("main");
  const stage = document.createElement("div");
  stage.tabIndex = -1;
  Object.defineProperties(stage, { clientWidth: { value: W }, clientHeight: { value: H } });
  const box = () => ({ left: 0, top: 0, width: W, height: H, right: W, bottom: H, x: 0, y: 0, toJSON: () => ({}) }) as DOMRect;
  stage.getBoundingClientRect = box;
  mount.getBoundingClientRect = box;
  mount.append(stage);
  document.body.append(mount);
  const take = vi.fn((_d: PhotoDestination, _f: PhotoFrame) => Promise.resolve());
  const close = vi.fn();
  const { unmount } = render(() => <PhotoLayer how={how} stage={() => stage} mount={mount} take={take} close={close} />);
  const q = <T extends Element = HTMLElement>(sel: string): T | null => mount.querySelector<T>(sel);
  return { take, close, q, mount, stage, dispose: unmount };
}
const pointer = (type: string, x: number, y: number) =>
  new PointerEvent(type, { clientX: x, clientY: y, pointerId: 1, pointerType: "touch", bubbles: true, cancelable: true, isPrimary: true, button: 0, buttons: type === "pointerup" ? 0 : 1 });
const drag = (el: Element, from: readonly [number, number], to: readonly [number, number]): void => {
  el.dispatchEvent(pointer("pointerdown", ...from));
  el.dispatchEvent(pointer("pointermove", (from[0] + to[0]) / 2, (from[1] + to[1]) / 2));
  el.dispatchEvent(pointer("pointermove", ...to));
  el.dispatchEvent(pointer("pointerup", ...to));
};
const press = (el: Element, key: string, o: KeyboardEventInit = {}): void => {
  el.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true, ...o }));
};
const frameOf = (el: HTMLElement): number[] => ["left", "top", "width", "height"].map((k) => Number.parseFloat(el.style.getPropertyValue(k)));
afterEach(() => {
  cleanup();
  document.body.innerHTML = "";
});

describe("PhotoLayer — Photo d'une zone (OH17, O18)", () => {
  it("au doigt : la couche dit quoi faire, sans cadre ni choix ; glisser pose le cadre et ouvre les trois choix", () => {
    const t = setup("touch");
    const layer = t.q("[data-photo]")!;
    expect(layer.getAttribute("aria-label")).toBe("Photo");
    expect(layer.textContent).toContain("Glissez un cadre sur la zone à garder");
    expect(t.q("[data-photo-frame]")).toBeNull();
    expect(t.q("[data-photo-bar]")).toBeNull();
    drag(layer, [100, 80], [400, 280]);
    expect(frameOf(t.q<HTMLElement>("[data-photo-frame]")!)).toEqual([100, 80, 300, 200]);
    const choices = [...t.mount.querySelectorAll<HTMLButtonElement>("[data-photo-bar] button")];
    expect(choices.map((b) => b.textContent?.trim() || b.getAttribute("aria-label"))).toEqual(["Sur cette page", "Sur une nouvelle page", "Copier", "Fermer"]);
    expect(PHOTO_CHOICES.map((c) => c.label)).toEqual(["Sur cette page", "Sur une nouvelle page", "Copier"]);
    t.dispose();
  });
  it("au doigt : chaque choix prend la photo du cadre vers sa destination ; Fermer range sans photo", () => {
    for (const [i, dest] of (["page", "new-page", "copy"] as const).entries()) {
      const t = setup("touch");
      drag(t.q("[data-photo]")!, [100, 80], [400, 280]);
      t.mount.querySelectorAll<HTMLButtonElement>("[data-photo-bar] button")[i]!.click();
      expect(t.take).toHaveBeenCalledWith(dest, { x: 100, y: 80, w: 300, h: 200 });
      t.dispose();
      cleanup();
      document.body.innerHTML = "";
    }
    const t = setup("touch");
    drag(t.q("[data-photo]")!, [100, 80], [400, 280]);
    t.q<HTMLButtonElement>("[data-photo-close]")!.click();
    expect(t.close).toHaveBeenCalledTimes(1);
    expect(t.take).not.toHaveBeenCalled();
    t.dispose();
  });
  it("relecture : après le glisser, le focus est sur le cadre (les flèches le règlent) ; Présenter lui laisse ses touches", () => {
    const t = setup("touch");
    const layer = t.q<HTMLElement>("[data-photo]")!;
    expect(layer.matches(KEEPS_OWN_KEYS.split(", ").at(-1)!)).toBe(true);
    drag(layer, [100, 80], [400, 280]);
    const frame = t.q<HTMLElement>("[data-photo-frame]")!;
    expect(document.activeElement).toBe(frame);
    press(frame, "ArrowRight");
    expect(frameOf(t.q<HTMLElement>("[data-photo-frame]")!)).toEqual([110, 80, 300, 200]);
    layer.focus();
    press(layer, "ArrowDown");
    expect(frameOf(t.q<HTMLElement>("[data-photo-frame]")!)).toEqual([110, 90, 300, 200]);
    t.dispose();
  });
  it("au doigt : glisser dans le cadre le déplace ; un tap seul ne fait pas de cadre", () => {
    const t = setup("touch");
    const layer = t.q("[data-photo]")!;
    layer.dispatchEvent(pointer("pointerdown", 300, 300));
    layer.dispatchEvent(pointer("pointerup", 300, 300));
    expect(t.q("[data-photo-frame]")).toBeNull();
    drag(layer, [100, 80], [400, 280]);
    drag(t.q("[data-photo-frame]")!, [200, 150], [260, 170]);
    expect(frameOf(t.q<HTMLElement>("[data-photo-frame]")!)).toEqual([160, 100, 300, 200]);
    t.dispose();
  });
  it("au clavier : la touche prend la vue entière, focus sur le cadre ; flèches déplacent, Maj+flèches règlent la taille ; Entrée : sur cette page", () => {
    const t = setup("key");
    const frame = t.q<HTMLElement>("[data-photo-frame]")!;
    expect(frameOf(frame)).toEqual([0, 0, W, H]);
    expect(document.activeElement).toBe(frame);
    press(frame, "ArrowLeft", { shiftKey: true });
    press(frame, "ArrowUp", { shiftKey: true });
    press(frame, "ArrowRight");
    press(frame, "ArrowDown");
    expect(frameOf(t.q<HTMLElement>("[data-photo-frame]")!)).toEqual([10, 10, W - 10, H - 10]);
    press(frame, "Enter");
    expect(t.take).toHaveBeenCalledWith("page", { x: 10, y: 10, w: W - 10, h: H - 10 });
    t.dispose();
  });
  it("au clavier : Échap range ; Tab mène aux choix", () => {
    const t = setup("key");
    const frame = t.q<HTMLElement>("[data-photo-frame]")!;
    const all = [...t.mount.querySelectorAll<HTMLElement>("[data-photo-frame], [data-photo-bar] button")];
    expect(all[0]).toBe(frame);
    press(frame, "Escape");
    expect(t.close).toHaveBeenCalledTimes(1);
    t.dispose();
  });
  it("au doigt, puis Entrée sur la couche sans cadre : prend la vue entière", () => {
    const t = setup("touch");
    const layer = t.q<HTMLElement>("[data-photo]")!;
    expect(document.activeElement).toBe(layer);
    press(layer, "Enter");
    expect(frameOf(t.q<HTMLElement>("[data-photo-frame]")!)).toEqual([0, 0, W, H]);
    expect(t.take).not.toHaveBeenCalled();
    t.dispose();
  });
});
