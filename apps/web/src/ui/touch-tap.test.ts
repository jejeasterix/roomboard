// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { installTouchTap, TAP_CLICK_WAIT_MS } from "./touch-tap";

let off: () => void = () => {};
let button: HTMLButtonElement;
let clicks = 0;
beforeEach(() => {
  vi.useFakeTimers();
  document.body.innerHTML = '<button type="button" id="b"><svg></svg></button>';
  button = document.getElementById("b") as HTMLButtonElement;
  clicks = 0;
  button.addEventListener("click", () => clicks++);
  document.elementFromPoint = () => button;
  off = installTouchTap(document);
});
afterEach(() => {
  off();
  vi.useRealTimers();
});
const pointer = (type: string, opts: { x?: number; y?: number; t?: number; kind?: string } = {}): void => {
  const e = new PointerEvent(type, { bubbles: true, pointerId: 1, pointerType: opts.kind ?? "touch", clientX: opts.x ?? 10, clientY: opts.y ?? 10 });
  Object.defineProperty(e, "timeStamp", { value: opts.t ?? 0 });
  button.dispatchEvent(e);
};
const realClick = (): void => {
  button.dispatchEvent(new MouseEvent("click", { bubbles: true, detail: 1 }));
};

describe("OJ7-R4 : un toucher sans clic du navigateur active quand même le bouton", () => {
  it("toucher bref et immobile, aucun clic du navigateur : le bouton agit une fois", () => {
    pointer("pointerdown", { t: 0 });
    pointer("pointerup", { t: 80 });
    vi.advanceTimersByTime(TAP_CLICK_WAIT_MS);
    expect(clicks).toBe(1);
    // Le clic tardif du navigateur est ignoré : une seule action.
    realClick();
    expect(clicks).toBe(1);
  });
  it("le clic du navigateur arrive : pas de repli, une seule action", () => {
    pointer("pointerdown", { t: 0 });
    pointer("pointerup", { t: 80 });
    realClick();
    vi.advanceTimersByTime(TAP_CLICK_WAIT_MS * 4);
    expect(clicks).toBe(1);
  });
  it("appui long (infobulle) : rien", () => {
    pointer("pointerdown", { t: 0 });
    pointer("pointerup", { t: 600 });
    vi.advanceTimersByTime(TAP_CLICK_WAIT_MS * 4);
    expect(clicks).toBe(0);
  });
  it("glisser (le doigt a bougé) : rien", () => {
    pointer("pointerdown", { x: 10 });
    pointer("pointerup", { x: 60 });
    vi.advanceTimersByTime(TAP_CLICK_WAIT_MS * 4);
    expect(clicks).toBe(0);
  });
  it("souris : rien (le clic de la souris arrive toujours)", () => {
    pointer("pointerdown", { kind: "mouse" });
    pointer("pointerup", { kind: "mouse" });
    vi.advanceTimersByTime(TAP_CLICK_WAIT_MS * 4);
    expect(clicks).toBe(0);
  });
  it("bouton désactivé entre-temps : rien", () => {
    pointer("pointerdown");
    pointer("pointerup", { t: 50 });
    button.disabled = true;
    vi.advanceTimersByTime(TAP_CLICK_WAIT_MS);
    expect(clicks).toBe(0);
  });
});
