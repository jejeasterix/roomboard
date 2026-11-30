// @vitest-environment happy-dom
import { cleanup, fireEvent, render } from "@solidjs/testing-library";
import { createSignal } from "solid-js";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { ToolbarView } from "./item-state";
import { PresentLayer } from "./PresentLayer";

const base = { tool: "hand", canUndo: false, canRedo: false, pageIndex: 0, pageCount: 3, inkFade: "off" } as ToolbarView;
function setup(v: Partial<ToolbarView> = {}) {
  const [view, setView] = createSignal<ToolbarView>({ ...base, ...v });
  const presenter = { swipe: vi.fn(), exit: vi.fn() };
  const host = { setTool: vi.fn(), runAction: vi.fn() };
  const r = render(() => <PresentLayer presenter={presenter} view={view} host={host} />);
  return { ...r, presenter, host, setView };
}
const pointer = (type: string, x: number, y: number, pointerType = "touch") =>
  new PointerEvent(type, { clientX: x, clientY: y, pointerId: 7, pointerType, bubbles: true, isPrimary: true, button: 0, buttons: type === "pointerup" ? 0 : 1 });

afterEach(cleanup);
describe("PresentLayer (OH12, O4)", () => {
  it("petite barre : cinq boutons, dans l'ordre, nommés sans terme technique", () => {
    const { getAllByRole } = setup();
    const bar = document.querySelector("[data-present-bar]")!;
    expect(bar.getAttribute("role")).toBe("toolbar");
    const names = getAllByRole("button", { hidden: true }).filter((b) => bar.contains(b)).map((b) => b.getAttribute("aria-label"));
    expect(names).toEqual(["Page précédente", "Pointeur laser", "Stylo éphémère", "Page suivante", "Quitter la présentation"]);
  });
  it("balayage vers la gauche : page suivante ; vers la droite : précédente", () => {
    const { presenter } = setup();
    const layer = document.querySelector<HTMLElement>("[data-present-swipe]")!;
    layer.dispatchEvent(pointer("pointerdown", 600, 400));
    layer.dispatchEvent(pointer("pointermove", 450, 405));
    layer.dispatchEvent(pointer("pointerup", 450, 405));
    expect(presenter.swipe).toHaveBeenLastCalledWith("next");
    layer.dispatchEvent(pointer("pointerdown", 400, 400));
    layer.dispatchEvent(pointer("pointermove", 560, 400));
    layer.dispatchEvent(pointer("pointerup", 560, 400));
    expect(presenter.swipe).toHaveBeenLastCalledWith("prev");
  });
  it("laser ou stylo choisi : la couche de balayage laisse passer le doigt", () => {
    const { setView } = setup();
    const layer = document.querySelector<HTMLElement>("[data-present-swipe]")!;
    expect(layer.dataset["on"]).toBe("1");
    setView({ ...base, tool: "laser" });
    expect(layer.dataset["on"]).toBe("0");
  });
  it("Pointeur laser : choisit le laser ; un 2e tap revient au balayage (Main)", () => {
    const { host, setView } = setup();
    const laser = document.querySelector<HTMLElement>('[data-present-item="laser"]')!;
    fireEvent.click(laser);
    expect(host.setTool).toHaveBeenLastCalledWith("laser");
    setView({ ...base, tool: "laser" });
    fireEvent.click(laser);
    expect(host.setTool).toHaveBeenLastCalledWith("hand");
  });
  it("Stylo éphémère : lance l'action ; Quitter : sort ; Page suivante : swipe next", () => {
    const { host, presenter } = setup();
    fireEvent.click(document.querySelector<HTMLElement>('[data-present-item="ephemeral-pen"]')!);
    expect(host.runAction).toHaveBeenLastCalledWith("ephemeral-pen");
    fireEvent.click(document.querySelector<HTMLElement>('[data-present-item="next"]')!);
    expect(presenter.swipe).toHaveBeenLastCalledWith("next");
    fireEvent.click(document.querySelector<HTMLElement>('[data-present-item="exit"]')!);
    expect(presenter.exit).toHaveBeenCalled();
  });
  it("Tab : la petite barre apparaît et prend le focus", () => {
    setup();
    const bar = document.querySelector<HTMLElement>("[data-present-bar]")!;
    expect(bar.dataset["shown"]).toBe("0");
    window.dispatchEvent(new KeyboardEvent("keydown", { key: "Tab", bubbles: true }));
    expect(bar.dataset["shown"]).toBe("1");
    expect(bar.contains(document.activeElement)).toBe(true);
  });
  it("S4 : le tap qui montre la barre ne presse pas le bouton apparu sous le doigt (clic de compatibilité du toucher)", () => {
    const { host } = setup();
    const band = document.querySelector<HTMLElement>("[data-present-band]")!;
    const pen = document.querySelector<HTMLElement>('[data-present-item="ephemeral-pen"]')!;
    // Chromium : pointerdown et pointerup sur la bande, puis le clic du même tap vise ce qui est alors sous le doigt.
    band.dispatchEvent(pointer("pointerdown", 640, 868));
    band.dispatchEvent(pointer("pointerup", 640, 868));
    fireEvent.click(pen);
    expect(host.runAction).not.toHaveBeenCalled();
    expect(host.setTool).not.toHaveBeenCalled();
    expect(document.querySelector<HTMLElement>("[data-present-bar]")!.dataset["shown"]).toBe("1");
    // Le tap suivant, posé sur le bouton, agit.
    pen.dispatchEvent(pointer("pointerdown", 640, 868));
    pen.dispatchEvent(pointer("pointerup", 640, 868));
    fireEvent.click(pen);
    expect(host.runAction).toHaveBeenCalledWith("ephemeral-pen");
  });
  it("S4 : un clic sans geste (Entrée au clavier) après un tap sur la bande agit", () => {
    const { host } = setup();
    const band = document.querySelector<HTMLElement>("[data-present-band]")!;
    const laser = document.querySelector<HTMLElement>('[data-present-item="laser"]')!;
    band.dispatchEvent(pointer("pointerdown", 640, 868));
    fireEvent.click(band); // le clic du tap est resté sur la bande
    fireEvent.click(laser);
    expect(host.setTool).toHaveBeenLastCalledWith("laser");
  });
  it("se cache 4 s après le dernier geste hors d'elle", () => {
    vi.useFakeTimers();
    try {
      setup();
      const band = document.querySelector<HTMLElement>("[data-present-band]")!;
      band.dispatchEvent(pointer("pointerdown", 600, 880));
      const bar = document.querySelector<HTMLElement>("[data-present-bar]")!;
      expect(bar.dataset["shown"]).toBe("1");
      vi.advanceTimersByTime(4001);
      expect(bar.dataset["shown"]).toBe("0");
    } finally {
      vi.useRealTimers();
    }
  });
  it("OH45 (#33) : Tab avec le focus sur un instrument : la petite barre ne s'ouvre pas", () => {
    setup();
    const g = document.createElement("div");
    g.setAttribute("data-instrument", "r1");
    g.tabIndex = 0;
    document.body.appendChild(g);
    g.focus();
    window.dispatchEvent(new KeyboardEvent("keydown", { key: "Tab", bubbles: true }));
    expect(document.querySelector<HTMLElement>("[data-present-bar]")!.dataset["shown"]).toBe("0");
    g.remove();
  });
  it("OH15 (#21) : Tab avec le focus dans une fenêtre du hasard : la petite barre ne s'ouvre pas", () => {
    setup();
    const g = document.createElement("div");
    g.setAttribute("data-class-window", "dice");
    g.tabIndex = -1;
    document.body.appendChild(g);
    g.focus();
    window.dispatchEvent(new KeyboardEvent("keydown", { key: "Tab", bubbles: true }));
    expect(document.querySelector<HTMLElement>("[data-present-bar]")!.dataset["shown"]).toBe("0");
    g.remove();
  });
  it("OH14 (#13, #31) : Tab avec le focus dans la fenêtre du temps : natif, la petite barre ne s'ouvre pas", () => {
    setup();
    const w = document.createElement("div");
    w.setAttribute("data-time-window", "");
    w.tabIndex = -1;
    document.body.appendChild(w);
    w.focus();
    const ev = new KeyboardEvent("keydown", { key: "Tab", bubbles: true, cancelable: true });
    window.dispatchEvent(ev);
    expect(ev.defaultPrevented).toBe(false);
    expect(document.querySelector<HTMLElement>("[data-present-bar]")!.dataset["shown"]).toBe("0");
    w.remove();
  });
});
