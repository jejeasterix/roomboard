// @vitest-environment happy-dom
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { cleanup, render } from "@solidjs/testing-library";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ClassWindow, clampPlace, startPlace, type ClassWindowProps } from "./ClassWindow";
import { windowMovers } from "./tool-window";

afterEach(cleanup);

function mountWin(over: Partial<ClassWindowProps> = {}) {
  const mount = document.createElement("div");
  Object.defineProperty(mount, "clientWidth", { value: 1000 });
  Object.defineProperty(mount, "clientHeight", { value: 700 });
  document.body.appendChild(mount);
  const moved = vi.fn();
  const close = vi.fn();
  const key = vi.fn((e: KeyboardEvent) => e.key === " ");
  const paste = vi.fn();
  render(() => (
    <ClassWindow kind="dice" title="Dés" mount={mount} start={null} moved={moved} close={close} key={key} paste={paste} {...over}>
      <button data-inner>dedans</button>
    </ClassWindow>
  ));
  const root = mount.querySelector<HTMLElement>("[data-class-window='dice']")!;
  return { mount, root, moved, close, key, paste };
}

describe("ClassWindow (DA-5)", () => {
  it("clampPlace borne au conteneur à EDGE ; startPlace centre en haut", () => {
    expect(clampPlace({ x: -50, y: 9999 }, { w: 200, h: 100 }, { w: 1000, h: 700 })).toEqual({ x: 16, y: 584 });
    expect(startPlace({ w: 200, h: 100 }, { w: 1000, h: 700 })).toEqual({ x: 400, y: 96 });
  });
  it("OU32 : écartée par l'application, sa nouvelle place est retenue (sinon un changement d'onglet la remettrait sur une autre)", () => {
    const { root, moved } = mountWin();
    windowMovers.get(root)!({ x: 40, y: 200 });
    expect([root.style.left, root.style.top]).toEqual(["40px", "200px"]);
    expect(moved).toHaveBeenLastCalledWith({ x: 40, y: 200 });
  });
  it("racine dans le conteneur : dialogue nommé, focus à l'ouverture, retirée au démontage", () => {
    const { root } = mountWin();
    expect(root.getAttribute("role")).toBe("dialog");
    expect(root.getAttribute("aria-label")).toBe("Dés");
    expect(document.activeElement).toBe(root);
    cleanup();
    expect(document.querySelector("[data-class-window]")).toBeNull();
  });
  it("une touche prise est arrêtée avant window", () => {
    const { root, key } = mountWin();
    const seen = vi.fn();
    window.addEventListener("keydown", seen);
    root.dispatchEvent(new KeyboardEvent("keydown", { key: " ", bubbles: true, cancelable: true }));
    window.removeEventListener("keydown", seen);
    expect(key).toHaveBeenCalled();
    expect(seen).not.toHaveBeenCalled();
  });
  it("une touche non prise remonte à window (P, Ctrl+Z)", () => {
    const { root } = mountWin();
    const seen = vi.fn();
    window.addEventListener("keydown", seen);
    root.dispatchEvent(new KeyboardEvent("keydown", { key: "p", bubbles: true }));
    root.dispatchEvent(new KeyboardEvent("keydown", { key: "z", ctrlKey: true, bubbles: true }));
    window.removeEventListener("keydown", seen);
    expect(seen).toHaveBeenCalledTimes(2);
  });
  it("Échap non pris ferme et rend le focus", () => {
    const { root, close } = mountWin();
    root.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true }));
    expect(close).toHaveBeenCalledWith(true);
  });
  it("collage arrêté à la fenêtre : texte remis à paste, rien pour la page", () => {
    const { root, paste } = mountWin();
    const seen = vi.fn();
    window.addEventListener("paste", seen);
    const e = new Event("paste", { bubbles: true, cancelable: true }) as ClipboardEvent;
    Object.defineProperty(e, "clipboardData", { value: { getData: () => "A\nB" } });
    root.dispatchEvent(e);
    window.removeEventListener("paste", seen);
    expect(paste).toHaveBeenCalledWith("A\nB");
    expect(seen).not.toHaveBeenCalled();
  });
  it("barre : flèches déplacent (Maj : grand pas), Début rend la place de départ ; place enregistrée", () => {
    const { mount, moved } = mountWin({ start: { x: 300, y: 200 } });
    const bar = mount.querySelector<HTMLElement>("[data-class-window-bar]")!;
    bar.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true, cancelable: true }));
    expect(moved).toHaveBeenCalledTimes(1);
    expect(moved.mock.calls[0]![0].x).toBeGreaterThan(300);
    bar.dispatchEvent(new KeyboardEvent("keydown", { key: "Home", bubbles: true, cancelable: true }));
    expect(moved.mock.calls.at(-1)![0].y).toBe(96);
  });
  it("croix : close(true)", () => {
    const { mount, close } = mountWin();
    mount.querySelector<HTMLButtonElement>("[data-class-window-close]")!.click();
    expect(close).toHaveBeenCalledWith(true);
  });
});

it("OS13 (U3-8) : poignée nommée et annoncée ; teintes de la roue lisibles en blanc ; rideau et lecture annoncés justes", () => {
  const src = (f: string) => readFileSync(join(__dirname, f), "utf8");
  expect(src("ClassWindow.tsx")).toContain('role="group" tabIndex={0}');
  expect(src("Wheel.tsx")).not.toContain("violet-400");
  expect(src("CurtainPart.tsx")).toContain("aria-valuenow");
  expect(src("LectureTexte.tsx")).toMatch(/rb-lecture-texte-pct" aria-hidden="true"/);
});
