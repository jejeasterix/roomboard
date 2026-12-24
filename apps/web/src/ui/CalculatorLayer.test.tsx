// @vitest-environment happy-dom
import { cleanup, fireEvent, render } from "@solidjs/testing-library";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { CalcResult, Calculator } from "../core/calculator";
import { CALC_KEYS } from "../calculator/calc-state";
import { CALC_GRIP_LABEL, CalculatorLayer, PLACE_LABEL } from "./CalculatorLayer";
import { watchStageFocus } from "./stage-focus";

const NNBSP = " ";
const calc: Calculator = {
  evaluateAt: () => ({ ok: false, error: "incomplete" }),
  evaluate(src): CalcResult {
    if (src === "12×7") return { ok: true, value: 84 };
    if (src === "(2+3)×4") return { ok: true, value: 20 };
    if (src === "1÷0") return { ok: false, error: "div-by-zero" };
    return { ok: false, error: "incomplete" };
  },
};
afterEach(() => {
  cleanup();
  document.body.innerHTML = "";
});

function setup(start: { x: number; y: number } | null = { x: 100, y: 100 }) {
  const mount = document.createElement("div");
  mount.getBoundingClientRect = () => ({ left: 0, top: 0, width: 1000, height: 800, right: 1000, bottom: 800, x: 0, y: 0, toJSON: () => ({}) });
  document.body.append(mount);
  const place = vi.fn(() => true);
  const close = vi.fn();
  const moved = vi.fn();
  render(() => <CalculatorLayer calculator={calc} mount={mount} start={start} moved={moved} place={place} close={close} />);
  const root = mount.querySelector<HTMLElement>("[data-calculator]")!;
  const key = (label: string) => mount.querySelector<HTMLButtonElement>(`[data-calc-key="${label}"]`)!;
  const result = () => mount.querySelector("[data-calc-result]") as HTMLElement;
  const expr = () => mount.querySelector("[data-calc-expr]")!.textContent;
  const placeBtn = () => mount.querySelector<HTMLButtonElement>("[data-calc-place]")!;
  const grip = () => mount.querySelector<HTMLElement>("[data-calc-grip]")!;
  return { mount, root, key, result, expr, placeBtn, grip, place, close, moved };
}

describe("OH46 : calculatrice", () => {
  it("OH46 : touches 1 2 × 7 = : affichage 84 ; Poser sur la page → place(\"12 × 7 = 84\", null)", () => {
    const t = setup();
    expect(t.root.getAttribute("aria-label")).toBe("Calculatrice");
    for (const k of ["1", "2", "×", "7", "="]) fireEvent.click(t.key(k));
    expect(t.expr()).toBe("12 × 7");
    expect(t.result().textContent).toBe("84");
    expect(t.placeBtn().textContent).toBe(PLACE_LABEL);
    expect(t.placeBtn().disabled).toBe(false);
    fireEvent.click(t.placeBtn());
    expect(t.place).toHaveBeenCalledWith("12 × 7 = 84", null);
  });
  it("OH46 : 1 ÷ 0 = : message « On ne peut pas diviser par zéro. », Poser grisé", () => {
    const t = setup();
    for (const k of ["1", "÷", "0", "="]) fireEvent.click(t.key(k));
    expect(t.result().textContent).toBe("On ne peut pas diviser par zéro.");
    expect(t.result().getAttribute("data-error")).toBe("1");
    expect(t.placeBtn().disabled).toBe(true);
  });
  it("OH46 : clavier (2+3)*4 Entrée → 20 ; Ctrl+Entrée pose ; un chiffre ne remonte pas (stopPropagation)", () => {
    const t = setup();
    const outside = vi.fn();
    document.addEventListener("keydown", outside);
    for (const k of ["(", "2", "+", "3", ")", "*", "4"]) fireEvent.keyDown(t.root, { key: k });
    expect(outside).not.toHaveBeenCalled();
    fireEvent.keyDown(t.root, { key: "Enter" });
    expect(t.result().textContent).toBe("20");
    fireEvent.keyDown(t.root, { key: "Enter", ctrlKey: true });
    expect(t.place).toHaveBeenCalledWith("(2 + 3) × 4 = 20", null);
    document.removeEventListener("keydown", outside);
  });
  it("OH46 : barre au clavier : → × 3 = +48 px, Maj+→ = +64 px, Début revient", () => {
    const t = setup({ x: 100, y: 100 });
    const g = t.grip();
    expect(g.getAttribute("aria-label")).toBe(CALC_GRIP_LABEL);
    for (let i = 0; i < 3; i++) fireEvent.keyDown(g, { key: "ArrowRight" });
    expect(t.root.style.left).toBe("148px");
    fireEvent.keyDown(g, { key: "ArrowRight", shiftKey: true });
    expect(t.root.style.left).toBe("212px");
    expect(t.moved).toHaveBeenLastCalledWith({ x: 212, y: 100 });
    fireEvent.keyDown(g, { key: "Home" });
    expect(t.root.style.left).toBe("100px");
    expect(t.root.style.top).toBe("100px");
  });
  it("OH46 : Échap → close(true)", () => {
    const t = setup();
    fireEvent.keyDown(t.root, { key: "Escape" });
    expect(t.close).toHaveBeenCalledWith(true);
  });
  it("OH46 revue : appui sur une touche : le focus revient à la calculatrice, et watchStageFocus ne le reprend pas", () => {
    const stages = document.createElement("div");
    stages.tabIndex = -1;
    const tool = document.createElement("button");
    document.body.append(tool, stages);
    const off = watchStageFocus(stages);
    const mount = document.createElement("div");
    mount.getBoundingClientRect = () => ({ left: 0, top: 0, width: 1000, height: 800, right: 1000, bottom: 800, x: 0, y: 0, toJSON: () => ({}) });
    stages.append(mount);
    render(() => <CalculatorLayer calculator={calc} mount={mount} start={{ x: 0, y: 0 }} moved={vi.fn()} place={vi.fn(() => true)} close={vi.fn()} />);
    const root = mount.querySelector<HTMLElement>("[data-calculator]")!;
    tool.focus();
    const k = mount.querySelector<HTMLButtonElement>('[data-calc-key="7"]')!;
    k.dispatchEvent(new Event("pointerdown", { bubbles: true, cancelable: true }));
    expect(document.activeElement).toBe(root);
    off();
  });
  it("OH46 revue : Échap pendant un glisser de la barre : la place n'est pas écrite (moved jamais appelé)", () => {
    const t = setup();
    const g = t.grip();
    fireEvent.pointerDown(g, { clientX: 10, clientY: 10, button: 0, pointerId: 1 });
    fireEvent.pointerMove(g, { clientX: 60, clientY: 40, pointerId: 1 });
    fireEvent.keyDown(t.root, { key: "Escape" });
    document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
    fireEvent.pointerUp(g, { clientX: 90, clientY: 90, pointerId: 1 });
    expect(t.moved).not.toHaveBeenCalled();
  });
  it("OH46 : chaque touche porte data-calc-key et la classe à 64 px", () => {
    const t = setup();
    const keys = [...t.mount.querySelectorAll("[data-calc-key]")];
    expect(keys).toHaveLength(CALC_KEYS.length);
    expect(keys.map((k) => k.getAttribute("data-calc-key"))).toEqual(CALC_KEYS.map((k) => k.label));
    const css = readFileSync(resolve(process.cwd(), "src/ui/rb.css"), "utf8");
    expect(css).toMatch(/--rb-key-l:\s*64px/);
    expect(css).toMatch(/\.rb-calculator \[data-calc-key\][^{]*\{[^}]*inline-size:\s*var\(--rb-key-l\)[^}]*block-size:\s*var\(--rb-key-l\)/);
  });
  it("OH46 : le glisser du calcul affiché pose au point du lâcher (au doigt aussi, vers le bas)", () => {
    const t = setup();
    for (const k of ["1", "2", "×", "7", "="]) fireEvent.click(t.key(k));
    const stages = document.createElement("div");
    stages.className = "rb-stages";
    document.body.append(stages);
    const display = t.mount.querySelector<HTMLElement>("[data-calc-display]")!;
    display.setPointerCapture = vi.fn();
    display.releasePointerCapture = vi.fn();
    const ev = (type: string, x: number, y: number) => new PointerEvent(type, { clientX: x, clientY: y, pointerId: 1, bubbles: true, button: 0 });
    const down = ev("pointerdown", 10, 10);
    Object.defineProperty(down, "pointerType", { value: "touch" });
    document.elementsFromPoint = () => [stages];
    display.dispatchEvent(down);
    display.dispatchEvent(ev("pointermove", 10, 80));
    display.dispatchEvent(ev("pointerup", 10, 120));
    expect(t.place).toHaveBeenCalledWith("12 × 7 = 84", { x: 10, y: 120 });
    void NNBSP;
  });

  it("OH46 revue : l'appui sur une touche ou sur « Poser » ne prend pas le focus (Entrée calcule ensuite)", () => {
    const t = setup();
    fireEvent.click(t.key("1"));
    fireEvent.click(t.key("2"));
    fireEvent.click(t.key("×"));
    fireEvent.click(t.key("7"));
    fireEvent.click(t.key("="));
    t.root.focus();
    for (const el of [t.key("7"), t.placeBtn()]) {
      for (const type of ["pointerdown", "mousedown"]) {
        const ev = new Event(type, { bubbles: true, cancelable: true });
        el.dispatchEvent(ev);
        expect(ev.defaultPrevented, `${type} ${el.textContent}`).toBe(true);
      }
    }
    t.root.focus();
    fireEvent.click(t.key("C"));
    fireEvent.click(t.key("1"));
    fireEvent.click(t.key("2"));
    fireEvent.click(t.key("×"));
    fireEvent.click(t.key("7"));
    fireEvent.keyDown(t.root, { key: "Enter" });
    expect(t.result().textContent).toBe("84");
  });

  it("OH46 revue : une touche avec Ctrl reconnue par la calculatrice ne remonte pas au moteur", () => {
    const t = setup();
    const seen = vi.fn();
    t.mount.addEventListener("keydown", seen);
    document.body.addEventListener("keydown", seen);
    fireEvent.keyDown(t.root, { key: "Enter", ctrlKey: true });
    expect(seen).not.toHaveBeenCalled();
    fireEvent.keyDown(t.root, { key: "z", ctrlKey: true });
    expect(seen).toHaveBeenCalled();
  });
});

describe("OJ7-R2 : repère de rang et place rangée", () => {
  function mountWith(extra: Record<string, unknown>) {
    const mount = document.createElement("div");
    mount.getBoundingClientRect = () => ({ left: 0, top: 0, width: 1000, height: 800, right: 1000, bottom: 800, x: 0, y: 0, toJSON: () => ({}) });
    document.body.append(mount);
    const placed = vi.fn();
    render(() => <CalculatorLayer calculator={calc} mount={mount} start={null} moved={vi.fn()} placed={placed} place={vi.fn(() => true)} close={vi.fn()} {...extra} />);
    return { mount, placed, root: mount.querySelector<HTMLElement>("[data-calculator]")! };
  }
  it("sans rang : « Calculatrice » seul (nom et titre)", () => {
    const { root, mount } = mountWith({});
    expect(root.getAttribute("aria-label")).toBe("Calculatrice");
    expect(mount.querySelector("[data-calc-grip] span")!.textContent).toBe("Calculatrice");
  });
  it("rang 2 : « Calculatrice 2 » visible et lu, poignée « Déplacer la calculatrice 2 »", () => {
    const { root, mount } = mountWith({ rank: 2 });
    expect(root.getAttribute("aria-label")).toBe("Calculatrice 2");
    expect(mount.querySelector("[data-calc-grip] span")!.textContent).toBe("Calculatrice 2");
    expect(mount.querySelector("[data-calc-grip]")!.getAttribute("aria-label")).toBe("Déplacer la calculatrice 2");
  });
  it("sans place retenue, la place vient de `arrange` (appelée avec l'élément et sa taille), et est retenue", () => {
    const arrange = vi.fn((_self: HTMLElement, _box: { w: number; h: number }) => ({ x: 300, y: 40 }));
    const { root, placed } = mountWith({ arrange });
    expect(arrange).toHaveBeenCalledTimes(1);
    expect(arrange.mock.calls[0]![0]).toBe(root);
    expect(root.style.left).toBe("300px");
    expect(root.style.top).toBe("40px");
    expect(placed).toHaveBeenLastCalledWith({ x: 300, y: 40 });
  });
  it("une place retenue n'appelle pas `arrange`", () => {
    const arrange = vi.fn((_self: HTMLElement, _box: { w: number; h: number }) => ({ x: 300, y: 40 }));
    const mount = document.createElement("div");
    mount.getBoundingClientRect = () => ({ left: 0, top: 0, width: 1000, height: 800, right: 1000, bottom: 800, x: 0, y: 0, toJSON: () => ({}) });
    document.body.append(mount);
    render(() => <CalculatorLayer calculator={calc} mount={mount} start={{ x: 10, y: 20 }} moved={vi.fn()} place={vi.fn(() => true)} close={vi.fn()} arrange={arrange} />);
    expect(arrange).not.toHaveBeenCalled();
    expect(mount.querySelector<HTMLElement>("[data-calculator]")!.style.left).toBe("10px");
  });
});


it("OS13 (U3-7) : la scène rétrécit : la calculatrice reste dedans", () => {
  const t = setup({ x: 900, y: 700 });
  t.mount.getBoundingClientRect = () => new DOMRect(0, 0, 400, 500);
  window.dispatchEvent(new Event("resize"));
  expect(parseFloat(t.root.style.left)).toBeLessThan(400);
  expect(parseFloat(t.root.style.top)).toBeLessThan(500);
});
