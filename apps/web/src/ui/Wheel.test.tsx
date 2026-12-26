// @vitest-environment happy-dom
import { cleanup, render } from "@solidjs/testing-library";
import { createSignal } from "solid-js";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { RandomSource } from "../chance/random";
import { partUnder } from "../chance/wheel";
import type { Wheel3d } from "../platform/wheel-3d";
import { SPIN_MS, Wheel } from "./Wheel";

afterEach(cleanup);
const cycle = (...xs: number[]): RandomSource => { let i = 0; return () => xs[i++ % xs.length]!; };

describe("Wheel (O15, #13, #17)", () => {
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
  it("roue plate : deux parts voisines n'ont jamais la même couleur, 4 parts comprises", () => {
    const { container } = render(() => <Wheel names={["A", "B", "C", "D"]} pool={[0, 1, 2, 3]} random={cycle(0)} reducedMotion={() => true} spun={() => undefined} />);
    const fills = [...container.querySelectorAll("[data-part] path")].map((p) => p.getAttribute("fill"));
    fills.forEach((f, i) => expect(f).not.toBe(fills[(i + 1) % fills.length]));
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
    const g = container.querySelector("[data-wheel-disc]")!.getAttribute("style") ?? "";
    const a = Number(/rotate\((-?[\d.]+)deg\)/.exec(g)![1]);
    const expected = [0, 1, 2, 3].map((k) => Math.sin((((k + 0.5) * 90 + a) * Math.PI) / 180) < -1e-9);
    expect(flips()).toEqual(expected);
  });
});

describe("Wheel en relief (OT88)", () => {
  const relief = (works = true) => {
    const calls: { labels: readonly string[]; angle: number }[] = [];
    const wheel: Wheel3d = { draw: vi.fn((labels, angle) => { calls.push({ labels, angle }); return works; }), release: vi.fn() };
    return { calls, wheel, load: () => Promise.resolve(wheel) };
  };
  const NAMES = ["A", "B", "C", "D", "E"];
  const turned = (c: HTMLElement) => c.querySelector<HTMLElement>("[data-wheel-disc]")!.style.transform;
  const press = (c: HTMLElement) => c.querySelector("[data-wheel]")!.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true }));
  const look = (c: HTMLElement) => c.querySelector("[data-wheel]")!.getAttribute("data-look");
  beforeEach(() => void vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockReturnValue(320));
  afterEach(() => vi.restoreAllMocks());

  it("l'image est peinte à l'angle d'arrêt, le nom tiré sous le repère, et finit droite", async () => {
    const r = relief();
    const spun = vi.fn();
    const { container } = render(() => <Wheel names={NAMES} pool={[0, 2, 4]} random={cycle(1)} reducedMotion={() => true} load={r.load} spun={spun} />);
    await Promise.resolve();
    await Promise.resolve();
    expect(look(container)).toBe("relief");
    press(container);
    expect(spun).toHaveBeenCalledWith(2);
    const { labels, angle } = r.calls.at(-1)!;
    expect(labels).toEqual(["A", "C", "E"]);
    expect(labels[partUnder(angle, labels.length)]).toBe("C");
    expect(turned(container)).toBe("rotate(0deg)");
  });
  it("même hasard, même nom, avec ou sans relief", async () => {
    const got = [];
    for (const load of [undefined, relief().load, relief(false).load]) {
      const spun = vi.fn();
      const { container, unmount } = render(() => <Wheel names={NAMES} pool={[0, 1, 2, 3, 4]} random={cycle(3)} reducedMotion={() => true} {...(load === undefined ? {} : { load })} spun={spun} />);
      await Promise.resolve();
      await Promise.resolve();
      press(container);
      got.push(spun.mock.calls[0]![0]);
      unmount();
    }
    expect(got).toEqual([3, 3, 3]);
  });
  it("sans 3D, ou rendu impossible : la roue plate", async () => {
    for (const load of [() => Promise.resolve(null), () => Promise.reject(new Error("non")), relief(false).load]) {
      const { container, unmount } = render(() => <Wheel names={NAMES} pool={[0, 1]} random={cycle(0)} reducedMotion={() => true} load={load} spun={() => undefined} />);
      for (let i = 0; i < 4; i++) await Promise.resolve();
      expect(look(container)).toBe("flat");
      expect(container.querySelectorAll("[data-part]")).toHaveLength(2);
      unmount();
    }
  });
  it("3D longue à venir : roue plate après une courte attente ; le relief qui arrive pendant la rotation attend l'arrêt", async () => {
    vi.useFakeTimers();
    try {
      const r = relief();
      let arrive!: (w: Wheel3d) => void;
      const { container } = render(() => <Wheel names={NAMES} pool={[0, 1]} random={cycle(0)} reducedMotion={() => false} load={() => new Promise((ok) => { arrive = ok; })} spun={() => undefined} />);
      expect(look(container)).toBe("wait");
      press(container);
      expect(look(container)).toBe("flat");
      arrive(r.wheel);
      await vi.advanceTimersByTimeAsync(100);
      expect(look(container)).toBe("flat");
      await vi.advanceTimersByTimeAsync(SPIN_MS + 200);
      expect(look(container)).toBe("relief");
    } finally {
      vi.useRealTimers();
    }
  });
  it("le nom tiré s'affiche en entier à l'arrêt, sans être lu deux fois ; mémoire rendue à la fermeture", async () => {
    const r = relief();
    const { container, unmount } = render(() => <Wheel names={NAMES} pool={[0]} random={cycle(0)} reducedMotion={() => true} load={r.load} result="Marie-Charlotte Dupont" spun={() => undefined} />);
    await Promise.resolve();
    await Promise.resolve();
    expect(container.querySelector("[data-wheel-name]")).toBeNull(); // rien tiré par cette roue
    press(container);
    const card = container.querySelector("[data-wheel-name]")!;
    expect(card.textContent!.replace(/\s+/g, " ").trim()).toBe("Marie-Charlotte Dupont");
    expect(card.getAttribute("aria-hidden")).toBe("true");
    unmount();
    expect(r.wheel.release).toHaveBeenCalled();
  });
});
