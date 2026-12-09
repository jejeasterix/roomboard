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
const pointer = (type: string, opts: { x?: number; y?: number; t?: number; kind?: string; id?: number; button?: number; primary?: boolean; on?: Element } = {}): void => {
  const e = new PointerEvent(type, { bubbles: true, pointerId: opts.id ?? 1, pointerType: opts.kind ?? "touch", clientX: opts.x ?? 10, clientY: opts.y ?? 10, button: opts.button ?? 0, isPrimary: opts.primary ?? true });
  Object.defineProperty(e, "timeStamp", { value: opts.t ?? 0 });
  (opts.on ?? button).dispatchEvent(e);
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
  it("bouton secondaire (bouton latéral du stylet) : rien", () => {
    pointer("pointerdown", { kind: "pen", button: 2 });
    pointer("pointerup", { kind: "pen", t: 50 });
    vi.advanceTimersByTime(TAP_CLICK_WAIT_MS * 4);
    expect(clicks).toBe(0);
  });
  it("deux contacts (deux doigts, une paume) : aucun n'est rejoué", () => {
    pointer("pointerdown", { id: 1 });
    pointer("pointerdown", { id: 2, primary: false });
    pointer("pointerup", { id: 2, t: 50 });
    pointer("pointerup", { id: 1, t: 60 });
    vi.advanceTimersByTime(TAP_CLICK_WAIT_MS * 4);
    expect(clicks).toBe(0);
  });
  it("levé sur un autre bouton : rien", () => {
    const other = document.createElement("button");
    document.body.append(other);
    document.elementFromPoint = () => other;
    pointer("pointerdown");
    pointer("pointerup", { t: 50 });
    vi.advanceTimersByTime(TAP_CLICK_WAIT_MS * 4);
    expect(clicks).toBe(0);
  });
  it("contact annulé (pointercancel) : rien", () => {
    pointer("pointerdown");
    pointer("pointercancel", { t: 30 });
    pointer("pointerup", { t: 50 });
    vi.advanceTimersByTime(TAP_CLICK_WAIT_MS * 4);
    expect(clicks).toBe(0);
  });
  it("bouton qui agit lui-même au relâché (data-tap-own) : rien", () => {
    button.setAttribute("data-tap-own", "");
    pointer("pointerdown");
    pointer("pointerup", { t: 50 });
    vi.advanceTimersByTime(TAP_CLICK_WAIT_MS * 4);
    expect(clicks).toBe(0);
  });
  it("après un rejeu, le clic d'un nouveau contact n'est plus ignoré", () => {
    pointer("pointerdown", { t: 0 });
    pointer("pointerup", { t: 80 });
    vi.advanceTimersByTime(TAP_CLICK_WAIT_MS);
    expect(clicks).toBe(1);
    pointer("pointerdown", { t: 400, x: 10 });
    pointer("pointerup", { t: 480, x: 24 }); // a bougé de 14 px : pas de repli, mais le navigateur donne le clic
    realClick();
    expect(clicks).toBe(2);
  });
  it("bouton désactivé entre-temps : rien", () => {
    pointer("pointerdown");
    pointer("pointerup", { t: 50 });
    button.disabled = true;
    vi.advanceTimersByTime(TAP_CLICK_WAIT_MS);
    expect(clicks).toBe(0);
  });
});
