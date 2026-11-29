// @vitest-environment happy-dom
import { cleanup, render } from "@solidjs/testing-library";
import { createSignal } from "solid-js";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { RandomSource } from "../chance/random";
import { partLabel, stopAngle, Wheel, wheelParts } from "./Wheel";

afterEach(cleanup);
const cycle = (...xs: number[]): RandomSource => { let i = 0; return () => xs[i++ % xs.length]!; };
const norm = (a: number) => ((a % 360) + 360) % 360;

describe("Wheel (O15, #13, #17)", () => {
  it("stopAngle met la part tirée sous le repère, toujours plus loin que l'angle de départ", () => {
    for (const [from, n, at] of [[0, 4, 0], [725, 7, 3], [10, 40, 39]] as const) {
      const r = stopAngle(from, n, at, 5);
      expect(r).toBeGreaterThan(from);
      expect(norm((at + 0.5) * (360 / n) + r)).toBeCloseTo(0, 6);
    }
  });
  it("partLabel coupe au-delà de 12 caractères", () => {
    expect(partLabel("Alice")).toBe("Alice");
    expect(partLabel("Marie-Charlotte Dupont")).toBe("Marie-Charl…");
  });
  it("wheelParts : 40 parts au plus, dont le nom tiré ; sous 40 : tout le réservoir", () => {
    const pool = Array.from({ length: 60 }, (_, i) => i);
    const parts = wheelParts(pool, 55, cycle(7, 3, 11));
    expect(parts).toHaveLength(40);
    expect(parts).toContain(55);
    expect(new Set(parts).size).toBe(40);
    expect(wheelParts([1, 2, 3], null, cycle(0))).toEqual([1, 2, 3]);
  });
  it("une part par nom restant", () => {
    const { container } = render(() => <Wheel names={["A", "B", "C"]} pool={[0, 2]} random={cycle(0)} reducedMotion={() => true} spun={() => undefined} />);
    expect(container.querySelectorAll("[data-part]")).toHaveLength(2);
  });
  it("Entrée lance ; sous mouvement réduit le nom tiré est rendu aussitôt", () => {
    const spun = vi.fn();
    const { container } = render(() => <Wheel names={["A", "B", "C"]} pool={[0, 1, 2]} random={cycle(1)} reducedMotion={() => true} spun={spun} />);
    container.querySelector("[data-wheel]")!.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true }));
    expect(spun).toHaveBeenCalledWith(1);
  });
  it("sans mouvement réduit : rendu à la fin du ralentissement (3 à 4 s)", () => {
    vi.useFakeTimers();
    try {
      const spun = vi.fn();
      const { container } = render(() => <Wheel names={["A", "B"]} pool={[0, 1]} random={cycle(0)} reducedMotion={() => false} spun={spun} />);
      container.querySelector("[data-wheel]")!.dispatchEvent(new KeyboardEvent("keydown", { key: " ", bubbles: true, cancelable: true }));
      expect(container.querySelector("[data-wheel]")!.getAttribute("data-turning")).toBe("1");
      vi.advanceTimersByTime(2999);
      expect(spun).not.toHaveBeenCalled();
      vi.advanceTimersByTime(1001);
      expect(spun).toHaveBeenCalledWith(0);
    } finally {
      vi.useRealTimers();
    }
  });
  it("réservoir vide : rien ne tourne", () => {
    const spun = vi.fn();
    const { container } = render(() => <Wheel names={["A"]} pool={[]} random={cycle(0)} reducedMotion={() => true} spun={spun} />);
    container.querySelector("[data-wheel]")!.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true }));
    expect(spun).not.toHaveBeenCalled();
  });
  it("la part tirée reste sous le repère : un réservoir qui rétrécit ne refait pas les parts", () => {
    const [pool, setPool] = createSignal<readonly number[]>([0, 1, 2]);
    const spun = vi.fn((i: number) => setPool((p) => p.filter((x) => x !== i)));
    const { container } = render(() => <Wheel names={["A", "B", "C"]} pool={pool()} random={cycle(1)} reducedMotion={() => true} spun={spun} />);
    container.querySelector("[data-wheel]")!.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true }));
    expect(spun).toHaveBeenCalledWith(1);
    expect(pool()).toEqual([0, 2]);
    expect(container.querySelectorAll("[data-part]")).toHaveLength(3);
  });
  it("tap ou balayage rapide : même nom pour le même hasard (la force ne choisit pas la part)", () => {
    const launch = (dx: number): number => {
      const spun = vi.fn();
      const { container, unmount } = render(() => <Wheel names={["A", "B", "C", "D"]} pool={[0, 1, 2, 3]} random={cycle(2)} reducedMotion={() => true} spun={spun} />);
      const w = container.querySelector("[data-wheel]")!;
      w.dispatchEvent(new PointerEvent("pointerdown", { clientX: 10, clientY: 10, bubbles: true }));
      if (dx > 0) w.dispatchEvent(new PointerEvent("pointermove", { clientX: 10 + dx, clientY: 10, bubbles: true }));
      w.dispatchEvent(new PointerEvent("pointerup", { clientX: 10 + dx, clientY: 10, bubbles: true }));
      unmount();
      expect(spun).toHaveBeenCalledTimes(1);
      return spun.mock.calls[0]![0] as number;
    };
    expect(launch(0)).toBe(2);
    expect(launch(400)).toBe(2);
  });
  it("la roue se prend au clavier : bouton focalisable « Lancer la roue », parts sans nom dans data-*", () => {
    const { container } = render(() => <Wheel names={["Zoé-secret"]} pool={[0]} random={cycle(0)} reducedMotion={() => true} spun={() => undefined} />);
    const w = container.querySelector("[data-wheel]")!;
    expect(w.getAttribute("tabindex")).toBe("0");
    expect(w.getAttribute("role")).toBe("button");
    expect(w.getAttribute("aria-label")).toBe("Lancer la roue");
    expect(container.querySelector("[data-part]")!.getAttribute("data-part")).toBe("0");
  });
  it("les noms de la moitié gauche sont retournés de 180° pour se lire à l'endroit, aussi après un lancer", () => {
    const names = ["A", "B", "C", "D"];
    const { container } = render(() => <Wheel names={names} pool={[0, 1, 2, 3]} random={cycle(0)} reducedMotion={() => true} spun={() => undefined} />);
    const flips = (): boolean[] => [...container.querySelectorAll("[data-part] text")].map((t) => /rotate\(180\)/.test(t.getAttribute("transform") ?? ""));
    expect(flips()).toEqual([false, false, true, true]); // au repos : centres à 45°, 135°, 225°, 315° ; les deux derniers sont à gauche
    container.querySelector("[data-wheel]")!.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true }));
    const g = container.querySelector("[data-wheel] > g")!.getAttribute("style") ?? "";
    const a = Number(/rotate\((-?[\d.]+)deg\)/.exec(g)![1]);
    const expected = [0, 1, 2, 3].map((k) => Math.sin((((k + 0.5) * 90 + a) * Math.PI) / 180) < -1e-9);
    expect(flips()).toEqual(expected);
  });
});
