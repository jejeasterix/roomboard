// @vitest-environment happy-dom
import { beforeEach, describe, expect, it, vi } from "vitest";
import { announceUpdate, UPDATE_LATER, UPDATE_SEE, updateText, type NoticeDeps } from "./update-notice";

const found = { version: "9.0.0", url: "https://github.com/jejeasterix/roomboard/releases/tag/v9.0.0" };
const deps = (over: Partial<NoticeDeps> = {}): NoticeDeps => ({ find: async () => found, open: vi.fn(), later: vi.fn(), ...over });
const box = (): HTMLElement | null => document.querySelector(".rb-update");
const button = (label: string): HTMLButtonElement => [...box()!.querySelectorAll("button")].find((b) => b.textContent === label)!;
beforeEach(() => {
  document.body.innerHTML = '<div class="rb-layout" data-mode="board"><main></main></div>';
});

describe("avis posé (OV81)", () => {
  it("numéro et deux boutons, sans boîte modale ; « Voir » ouvre la page sans taire la version", async () => {
    const d = deps();
    await announceUpdate(window, d);
    expect(box()!.textContent).toContain(updateText("9.0.0"));
    expect(document.querySelector('[aria-modal="true"]')).toBeNull();
    button(UPDATE_SEE).click();
    expect(d.open).toHaveBeenCalledWith(found.url);
    expect(d.later).not.toHaveBeenCalled();
    expect(box()).toBeNull();
  });
  it("« Plus tard » retient la version", async () => {
    const d = deps();
    await announceUpdate(window, d);
    button(UPDATE_LATER).dispatchEvent(new Event("pointerdown", { bubbles: true }));
    button(UPDATE_LATER).click();
    expect(d.later).toHaveBeenCalledWith("9.0.0");
    expect(box()).toBeNull();
  });
  it("un appui ou une touche ailleurs (écrire, présenter, annoter, filmer) l'efface", async () => {
    for (const type of ["pointerdown", "keydown"]) {
      await announceUpdate(window, deps());
      document.querySelector("main")!.dispatchEvent(new Event(type, { bubbles: true }));
      expect(box()).toBeNull();
    }
  });
  it("Tab mène aux boutons ; sans réponse, il s'efface seul", async () => {
    vi.useFakeTimers();
    await announceUpdate(window, deps());
    document.body.dispatchEvent(new KeyboardEvent("keydown", { key: "Tab", bubbles: true }));
    expect(box()).not.toBeNull();
    vi.advanceTimersByTime(20_000);
    expect(box()).toBeNull();
    vi.useRealTimers();
  });
  it("geste avant la réponse : jamais montré", async () => {
    let give = (): void => undefined;
    const done = announceUpdate(window, deps({ find: () => new Promise((ok) => (give = () => ok(found))) }));
    document.body.dispatchEvent(new Event("pointerdown", { bubbles: true }));
    give();
    await done;
    expect(box()).toBeNull();
  });
  it("annotation, présentation ou boîte en cours : rien par-dessus", async () => {
    for (const html of ['<div class="rb-layout" data-mode="annotation"></div>', '<div class="rb-layout" data-mode="present"></div>', '<div aria-modal="true"></div>']) {
      document.body.innerHTML = html;
      await announceUpdate(window, deps());
      expect(box()).toBeNull();
    }
  });
});
