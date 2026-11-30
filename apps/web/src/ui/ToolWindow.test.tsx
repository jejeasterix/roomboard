// @vitest-environment happy-dom
import { cleanup, render } from "@solidjs/testing-library";
import { createSignal } from "solid-js";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { WindowRect } from "./tool-window";
import { ToolWindow } from "./ToolWindow";

const LIMITS = { min: { w: 384, h: 520 }, area: { w: 1280, h: 800 } };
function setup() {
  const [rect, setRect] = createSignal<WindowRect>({ x: 600, y: 100, w: 416, h: 560 });
  const place = vi.fn((r: WindowRect) => setRect(r));
  const close = vi.fn();
  const onKey = vi.fn();
  const onDown = vi.fn();
  render(() => (
    <ToolWindow label="Fenêtre d'essai" rect={rect} limits={() => LIMITS} home={() => ({ x: 848, y: 88, w: 416, h: 560 })} place={place} close={close} attrs={{ "data-essai": "" }} onKey={onKey} onDown={onDown}>
      <p data-contenu>contenu</p>
    </ToolWindow>
  ));
  const root = document.querySelector<HTMLElement>("[data-essai]")!;
  const q = (s: string): HTMLElement => root.querySelector<HTMLElement>(s)!;
  return { rect, place, close, onKey, onDown, root, q };
}
const ptr = (type: string, x: number, y: number): PointerEvent =>
  new PointerEvent(type, { clientX: x, clientY: y, pointerId: 7, pointerType: "touch", bubbles: true, cancelable: true, isPrimary: true, button: 0, buttons: type === "pointerup" ? 0 : 1 });
const key = (k: string, init: KeyboardEventInit = {}): KeyboardEvent => new KeyboardEvent("keydown", { key: k, bubbles: true, cancelable: true, ...init });
const drag = (el: HTMLElement, from: [number, number], to: [number, number]): void => {
  el.dispatchEvent(ptr("pointerdown", ...from));
  el.dispatchEvent(ptr("pointermove", (from[0] + to[0]) / 2, (from[1] + to[1]) / 2));
  el.dispatchEvent(ptr("pointermove", ...to));
  el.dispatchEvent(ptr("pointerup", ...to));
};
afterEach(cleanup);

describe("ToolWindow (OH14, DA-1, #8, #11, #32)", () => {
  it("racine dialog non modale, nommée, hors tabulation ; poignée, Fermer, coin ; place et taille en points", () => {
    const { root, q } = setup();
    expect(root.getAttribute("role")).toBe("dialog");
    expect(root.getAttribute("aria-modal")).toBe("false");
    expect(root.getAttribute("aria-label")).toBe("Fenêtre d'essai");
    expect(root.tabIndex).toBe(-1);
    expect(q("[data-window-grip]").getAttribute("aria-label")).toBe("Déplacer la fenêtre");
    expect(q("[data-window-close]").getAttribute("aria-label")).toBe("Fermer");
    expect(q("[data-window-corner]").getAttribute("aria-label")).toBe("Agrandir la fenêtre");
    expect(q("[data-window-grip] svg").getAttribute("data-icon")).toBe("grip");
    expect(q("[data-window-corner] svg").getAttribute("data-icon")).toBe("move-diagonal-2");
    expect(q("[data-contenu]").textContent).toBe("contenu");
    expect([root.style.left, root.style.top, root.style.width, root.style.height]).toEqual(["600px", "100px", "416px", "560px"]);
  });
  it("glisser la poignée de 200 vers la gauche : la fenêtre suit (S1)", () => {
    const { root, q } = setup();
    drag(q("[data-window-grip]"), [300, 120], [100, 120]);
    expect([root.style.left, root.style.top]).toEqual(["400px", "100px"]);
  });
  it("la zone libre se glisse aussi ; « Fermer » ne glisse pas et ferme", () => {
    const { root, q, close } = setup();
    drag(q("[data-window-drag]"), [700, 120], [700, 220]);
    expect(root.style.top).toBe("200px");
    drag(q("[data-window-close]"), [900, 120], [600, 120]);
    expect(root.style.left).toBe("600px");
    q("[data-window-close]").dispatchEvent(new MouseEvent("click", { bubbles: true }));
    expect(close).toHaveBeenCalledTimes(1);
  });
  it("Échap pendant le glisser : place d'avant", () => {
    const { root, q } = setup();
    const grip = q("[data-window-grip]");
    grip.dispatchEvent(ptr("pointerdown", 300, 120));
    grip.dispatchEvent(ptr("pointermove", 100, 120));
    expect(root.style.left).toBe("400px");
    root.dispatchEvent(key("Escape"));
    expect(root.style.left).toBe("600px");
  });
  it("glisser le coin de 120 : elle grandit ; jamais sous la plus petite", () => {
    const { root, q } = setup();
    drag(q("[data-window-corner]"), [1000, 640], [1120, 760]);
    expect([root.style.width, root.style.height]).toEqual(["536px", "680px"]);
    drag(q("[data-window-corner]"), [1120, 760], [500, 200]);
    expect([root.style.width, root.style.height]).toEqual(["384px", "520px"]);
  });
  it("flèches sur la poignée : 16, Maj : 64 ; Début : place de départ", () => {
    const { root, q } = setup();
    const grip = q("[data-window-grip]");
    grip.dispatchEvent(key("ArrowLeft"));
    expect(root.style.left).toBe("584px");
    grip.dispatchEvent(key("ArrowDown", { shiftKey: true }));
    expect(root.style.top).toBe("164px");
    grip.dispatchEvent(key("Home"));
    expect([root.style.left, root.style.top]).toEqual(["848px", "88px"]);
  });
  it("flèches sur le coin : la taille change du même pas", () => {
    const { root, q } = setup();
    const corner = q("[data-window-corner]");
    corner.dispatchEvent(key("ArrowRight"));
    expect(root.style.width).toBe("432px");
    corner.dispatchEvent(key("ArrowDown", { shiftKey: true }));
    expect(root.style.height).toBe("624px");
    for (let i = 0; i < 5; i++) corner.dispatchEvent(key("ArrowUp", { shiftKey: true }));
    expect(root.style.height).toBe("520px");
  });
  it("un toucher donne le focus à la racine ; poignée et Fermer ne le prennent pas", () => {
    const { root, q, onDown } = setup();
    const ev = ptr("pointerdown", 300, 120);
    q("[data-window-grip]").dispatchEvent(ev);
    q("[data-window-grip]").dispatchEvent(ptr("pointerup", 300, 120));
    expect(ev.defaultPrevented).toBe(true);
    expect(document.activeElement).toBe(root);
    expect(onDown).toHaveBeenCalled();
    const closeDown = ptr("pointerdown", 900, 120);
    q("[data-window-close]").dispatchEvent(closeDown);
    expect(closeDown.defaultPrevented).toBe(true);
  });
  it("appui long : aucun menu du navigateur", () => {
    const { q } = setup();
    const ev = new MouseEvent("contextmenu", { bubbles: true, cancelable: true });
    q("[data-contenu]").dispatchEvent(ev);
    expect(ev.defaultPrevented).toBe(true);
  });
  it("onKey : keydown et keyup de la racine, avant les écoutes de window", () => {
    const { onKey, q } = setup();
    onKey.mockImplementation((e: KeyboardEvent) => e.stopPropagation());
    const seen = vi.fn();
    window.addEventListener("keydown", seen);
    try {
      q("[data-contenu]").dispatchEvent(key("r"));
      q("[data-contenu]").dispatchEvent(new KeyboardEvent("keyup", { key: "r", bubbles: true }));
      expect(onKey.mock.calls.map(([e]) => (e as KeyboardEvent).type)).toEqual(["keydown", "keyup"]);
      expect(seen).not.toHaveBeenCalled();
    } finally {
      window.removeEventListener("keydown", seen);
    }
  });
});
