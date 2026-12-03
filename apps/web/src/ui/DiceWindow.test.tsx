// @vitest-environment happy-dom
import { cleanup, render } from "@solidjs/testing-library";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createChanceSession } from "../chance/session";
import type { RandomSource } from "../chance/random";
import { DiceWindow } from "./DiceWindow";

afterEach(cleanup);
const cycle = (...xs: number[]): RandomSource => { let i = 0; return () => xs[i++ % xs.length]!; };

function open(reduce = true) {
  const mount = document.createElement("div");
  document.body.appendChild(mount);
  const session = createChanceSession();
  const place = vi.fn(() => "t1");
  const close = vi.fn();
  render(() => <DiceWindow mount={mount} session={session} random={cycle(0, 5)} reducedMotion={() => reduce} place={place} close={close} />);
  const q = <T extends Element>(s: string) => mount.querySelector<T>(s)!;
  return { mount, session, place, close, q, dice: () => mount.querySelectorAll("[data-die]").length };
}

describe("DiceWindow (#14, S1, S2)", () => {
  it("fenêtre « Dés », 2 dés au départ, aucun total, « Poser » grisé", () => {
    const { q, dice } = open();
    expect(q("[data-class-window='dice']").getAttribute("aria-label")).toBe("Dés");
    expect(dice()).toBe(2);
    expect(q("[data-dice-total]").textContent).toBe("");
    expect(q<HTMLButtonElement>("[data-dice-place]").disabled).toBe(true);
  });
  it("« + » jusqu'à 6 puis grisé ; « − » jusqu'à 1 puis grisé", () => {
    const { q, dice } = open();
    for (let i = 0; i < 5; i++) q<HTMLButtonElement>("[data-dice-more]").click();
    expect(dice()).toBe(6);
    expect(q<HTMLButtonElement>("[data-dice-more]").disabled).toBe(true);
    for (let i = 0; i < 6; i++) q<HTMLButtonElement>("[data-dice-less]").click();
    expect(dice()).toBe(1);
    expect(q<HTMLButtonElement>("[data-dice-less]").disabled).toBe(true);
  });
  it("taper les dés les jette : faces lues, total = leur somme", () => {
    const { q, mount } = open();
    q<HTMLButtonElement>("[data-dice-roll]").click();
    const faces = [...mount.querySelectorAll("[data-die]")].map((d) => Number(d.getAttribute("data-die")));
    expect(faces).toEqual([1, 6]);
    expect(q("[data-dice-total]").textContent).toBe("7");
  });
  it("clavier : − et + (aussi = et pavé), Espace et Entrée jettent sur la fenêtre", () => {
    const { q, dice } = open();
    const root = q<HTMLElement>("[data-class-window]");
    const press = (key: string, code = "") => root.dispatchEvent(new KeyboardEvent("keydown", { key, code, bubbles: true, cancelable: true }));
    press("-");
    expect(dice()).toBe(1);
    press("=");
    press("+", "NumpadAdd");
    expect(dice()).toBe(3);
    press(" ");
    expect(q("[data-dice-total]").textContent).not.toBe("");
    press("Enter");
    expect(q("[data-dice-total]").textContent).not.toBe("");
  });
  it("« Poser sur la page » remet le total seul", () => {
    const { q, place } = open();
    q<HTMLButtonElement>("[data-dice-roll]").click();
    q<HTMLButtonElement>("[data-dice-place]").click();
    expect(place).toHaveBeenCalledWith("7");
  });
  it("sans mouvement réduit : roulement marqué puis fini ; total déjà juste", () => {
    vi.useFakeTimers();
    try {
      const { q } = open(false);
      q<HTMLButtonElement>("[data-dice-roll]").click();
      expect(q("[data-dice-faces]").getAttribute("data-rolling")).toBe("1");
      expect(q("[data-dice-total]").textContent).toBe("7");
      vi.advanceTimersByTime(700);
      expect(q("[data-dice-faces]").getAttribute("data-rolling")).toBe("0");
    } finally {
      vi.useRealTimers();
    }
  });
});

describe("OJ7-R2 : repère de rang et place rangée", () => {
  function withProps(extra: Record<string, unknown>) {
    const mount = document.createElement("div");
    document.body.appendChild(mount);
    Object.defineProperty(mount, "clientWidth", { value: 1000 });
    Object.defineProperty(mount, "clientHeight", { value: 800 });
    const session = createChanceSession();
    render(() => <DiceWindow mount={mount} session={session} random={cycle(0)} reducedMotion={() => true} place={vi.fn(() => "t")} close={vi.fn()} {...extra} />);
    return { mount, session, root: mount.querySelector<HTMLElement>("[data-class-window='dice']")! };
  }
  it("rang 2 : « Dés 2 » dans la tête et pour le lecteur d'écran", () => {
    const { root } = withProps({ rank: 2 });
    expect(root.getAttribute("aria-label")).toBe("Dés 2");
    expect(root.querySelector(".rb-cw-title")!.textContent).toBe("Dés 2");
  });
  it("sans place retenue : place donnée par `arrange` et retenue dans la séance ; avec place retenue : inchangée", () => {
    const arrange = vi.fn((_self: HTMLElement, _box: { w: number; h: number }) => ({ x: 120, y: 60 }));
    const { root, session } = withProps({ arrange });
    expect(arrange).toHaveBeenCalledTimes(1);
    expect(arrange.mock.calls[0]![0]).toBe(root);
    expect(root.style.left).toBe("120px");
    expect(session.place("dice")).toEqual({ x: 120, y: 60 });
  });
});

