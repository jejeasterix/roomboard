// @vitest-environment happy-dom
import { cleanup, render } from "@solidjs/testing-library";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { handful, outline, poseAt, tableFor, throwTries, tumble } from "../chance/dice/throw";
import type { DieKind } from "../chance/dice/kinds";
import { createChanceSession } from "../chance/session";
import type { RandomSource } from "../chance/random";
import type { Dice3d, DrawnDie } from "../platform/dice-3d";
import { seeded } from "../test-support/dice-throws";
import { DiceWindow } from "./DiceWindow";

const cycle = (...xs: number[]): RandomSource => { let i = 0; return () => xs[i++ % xs.length]!; };
beforeEach(() => void vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "requestAnimationFrame", "cancelAnimationFrame", "performance"] }));
afterEach(() => { cleanup(); document.body.innerHTML = ""; vi.useRealTimers(); });

interface Opts { load?: Promise<void>; reduce?: boolean; random?: RandomSource; no3d?: boolean; kinds?: DieKind[]; mount?: HTMLElement; sound?: { on(): boolean; set(on: boolean): void; onChange?(cb: () => void): () => void } }
function open(o: Opts = {}) {
  const mount = o.mount ?? document.createElement("div");
  document.body.appendChild(mount);
  Object.defineProperty(mount, "clientWidth", { value: 1280, configurable: true });
  Object.defineProperty(mount, "clientHeight", { value: 800, configurable: true });
  const session = createChanceSession();
  for (const k of o.kinds ?? []) session.addDie(k);
  const drawn: DrawnDie[][] = [];
  let lost: (() => void) | null = null;
  const view: Dice3d & { on: boolean; released: number } = {
    on: true, released: 0,
    available: () => view.on,
    tableFor, throwTries, poseAt, outline, handful, tumble,
    draw: (dice) => { if (!view.on) return null; drawn.push(dice.map((d) => ({ ...d }))); return document.createElement("canvas"); },
    release: () => { view.released++; },
    onLost: (cb) => { lost = cb; return () => { lost = null; }; },
  };
  const place = vi.fn((_t: string) => "t1");
  const close = vi.fn();
  const r = render(() => (
    <DiceWindow mount={mount} session={session} random={o.random ?? seeded(4)} reducedMotion={() => o.reduce === true} place={place} close={close}
      {...(o.no3d === true ? {} : { dice3d: async () => { await o.load; return view; } })} {...(o.sound === undefined ? {} : { sound: o.sound })} />
  ));
  const roots = mount.querySelectorAll<HTMLElement>("[data-class-window='dice']");
  const root = roots[roots.length - 1]!;
  const q = <T extends Element = HTMLElement>(s: string) => root.querySelector<T>(s)!;
  const faces = () => [...root.querySelectorAll("[data-dice-faces] [data-die]")].map((d) => Number(d.getAttribute("data-die")));
  const table = () => mount.querySelector<HTMLElement>("[data-dice-table]");
  const touch = (target: Element, x: number, y: number, type = "pointerdown") => target.dispatchEvent(new PointerEvent(type, { clientX: x, clientY: y, pointerId: 1, button: 0, bubbles: true, cancelable: true }));
  const total = () => q("[data-dice-total]").textContent;
  const start = async () => { q<HTMLButtonElement>("[data-dice-roll]").click(); await vi.advanceTimersByTimeAsync(20); };
  /** Milieu, en px, du dé `i` à la dernière image. */
  const centre = (i: number): [number, number] => {
    const last = drawn.at(-1)!;
    const t = tableFor(1280, 800, session.dice());
    const b = outline(t, last[i]!.kind, last[i]!.pose);
    return [((b.x0 + b.x1) / 2 + t.w / 2) * t.px, (t.h / 2 - (b.y0 + b.y1) / 2) * t.px];
  };
  return { ...r, mount, session, place, close, q, root, faces, table, touch, total, start, centre, drawn, view, lose: () => { view.on = false; lost?.(); } };
}

describe("OT76 : composer le jet", () => {
  it("fenêtre « Dés » : deux dés à six faces au départ, aucun total, « Poser » grisé", () => {
    const { root, session, total, q } = open({ reduce: true });
    expect(root.getAttribute("aria-label")).toBe("Dés");
    expect(session.dice()).toEqual(["d6", "d6"]);
    expect(total()).toBe("");
    expect(q<HTMLButtonElement>("[data-dice-place]").disabled).toBe(true);
  });
  it("toucher une sorte l'ajoute, « − » la retire ; six dés au plus, un au moins", () => {
    const { q, session, faces } = open({ reduce: true });
    q("[data-dice-more='d20']").click();
    expect(session.dice()).toEqual(["d6", "d6", "d20"]);
    expect(q("[data-dice-count='d6']").textContent).toBe("2");
    for (let i = 0; i < 5; i++) q("[data-dice-more='d4']").click();
    expect(faces()).toHaveLength(6);
    expect(q<HTMLButtonElement>("[data-dice-more='d8']").disabled).toBe(true);
    for (let i = 0; i < 3; i++) q("[data-dice-less='d4']").click();
    for (let i = 0; i < 2; i++) q("[data-dice-less='d6']").click();
    expect(session.dice()).toEqual(["d20"]);
    expect(q<HTMLButtonElement>("[data-dice-less='d20']").disabled).toBe(true);
  });
  it("changer les dés oublie le résultat d'avant", async () => {
    const { q, total, start } = open({ reduce: true, random: cycle(0, 5) });
    await start();
    expect(total()).toBe("7");
    q("[data-dice-more='d6']").click();
    expect(total()).toBe("");
  });
});

describe("OT76 : repli sans jet", () => {
  it.each([["mouvement réduit", { reduce: true }], ["pas de 3D", { no3d: true }]])("%s : faces et total tout de suite, aucune toile", async (_n, o) => {
    const { start, faces, total, table, q } = open({ ...o, random: cycle(0, 5) });
    await start();
    expect(faces()).toEqual([1, 6]);
    expect(total()).toBe("7");
    expect(table()).toBeNull();
    expect(q("[data-dice-said]").textContent).toBe("Dé à 6 faces : 1. Dé à 6 faces : 6. Total : 7.");
  });
  it("clavier : « − » et « + » sur la sorte courante, Espace et Entrée jettent", async () => {
    const { root, session, total } = open({ reduce: true });
    const press = async (key: string, code = "") => { root.dispatchEvent(new KeyboardEvent("keydown", { key, code, bubbles: true, cancelable: true })); await vi.advanceTimersByTimeAsync(20); };
    await press("-");
    expect(session.dice()).toHaveLength(1);
    await press("=");
    await press("+", "NumpadAdd");
    expect(session.dice()).toEqual(["d6", "d6", "d6"]);
    await press(" ");
    expect(total()).not.toBe("");
    await press("Enter");
    expect(total()).not.toBe("");
  });
  it("« Poser sur la page » remet le total seul", async () => {
    const { start, q, place } = open({ reduce: true, random: cycle(0, 5) });
    await start();
    q("[data-dice-place]").click();
    expect(place).toHaveBeenCalledWith("7");
  });
});

describe("OT76 : le jet en 3D", () => {
  it("rien n'est montré ni lu avant l'arrêt ; puis valeurs, total et bandeau ; plus aucune image ensuite", async () => {
    const { start, faces, total, q, mount, drawn, table } = open({ kinds: ["d20"] });
    await start();
    expect(table()!.dataset["phase"]).toBe("rolling");
    await vi.advanceTimersByTimeAsync(600);
    expect([total(), q("[data-dice-said]").textContent, mount.querySelector("[data-dice-banner]")!.textContent]).toEqual(["", "", ""]);
    expect(faces()).toEqual([0, 0, 0]);
    await vi.advanceTimersByTimeAsync(4000);
    expect(table()!.dataset["phase"]).toBe("rested");
    const l = faces();
    expect(Number(total())).toBe(l.reduce((a, b) => a + b, 0));
    expect(mount.querySelector("[data-dice-banner]")!.textContent).toContain(`= ${total()}`);
    expect(mount.querySelector("[data-dice-banner]")!.textContent).toContain("20 faces");
    const n = drawn.length;
    await vi.advanceTimersByTimeAsync(3000);
    expect(drawn.length).toBe(n);
  });
  it("ordinateur lent : images moins fines pendant le vol, dés posés redessinés fins", async () => {
    const { start, view, table } = open();
    const widths: number[] = [];
    const draw = view.draw;
    (view as { draw: typeof draw }).draw = (d, t, px) => { widths.push(px.w); return draw(d, t, px); };
    vi.stubGlobal("requestAnimationFrame", (cb: FrameRequestCallback) => setTimeout(() => cb(performance.now()), 60));
    try {
      await start();
      await vi.advanceTimersByTimeAsync(5000);
    } finally {
      vi.unstubAllGlobals();
    }
    expect(table()!.dataset["phase"]).toBe("rested");
    expect(Math.min(...widths)).toBe(640);
    expect(widths.at(-1)).toBe(1280);
  });
  it("toucher pendant le jet le termine tout de suite", async () => {
    const { start, table, touch, total } = open();
    await start();
    touch(table()!, 5, 5);
    expect(table()!.dataset["phase"]).toBe("rested");
    expect(total()).not.toBe("");
  });
  it("toucher un dé posé ne relance que lui ; les autres gardent valeur et place", async () => {
    const { start, table, touch, faces, centre, drawn } = open({ kinds: ["d20"] });
    await start();
    await vi.advanceTimersByTimeAsync(4000);
    const before = faces();
    const still = drawn.at(-1)!.slice(0, 2).map((d) => d.pose);
    const [x, y] = centre(2);
    touch(table()!, x, y);
    touch(table()!, x, y, "pointerup");
    await vi.advanceTimersByTimeAsync(20);
    expect(table()!.dataset["phase"]).toBe("rolling");
    await vi.advanceTimersByTimeAsync(4000);
    expect(faces().slice(0, 2)).toEqual(before.slice(0, 2));
    expect(drawn.at(-1)!.slice(0, 2).map((d) => d.pose)).toEqual(still);
  });
  it("toucher à côté range les dés, rend la mémoire et garde le résultat ; la page n'a reçu aucun toucher", async () => {
    const { start, table, touch, mount, total, view } = open();
    const page = vi.fn();
    mount.addEventListener("pointerdown", page);
    await start();
    await vi.advanceTimersByTimeAsync(4000);
    const kept = total();
    const layer = table()!;
    touch(layer, 2, 798);
    touch(layer, 2, 798, "pointerup");
    await vi.advanceTimersByTimeAsync(400);
    expect(table()).toBeNull();
    expect(view.released).toBe(1);
    expect(total()).toBe(kept);
    expect(page).not.toHaveBeenCalled();
  });
  it("glisser depuis la fenêtre prend les dés en main ; au lâcher ils partent dans le sens du doigt", async () => {
    const { q, touch, drawn, table, total } = open();
    await vi.advanceTimersByTimeAsync(20);
    const b = q("[data-dice-roll]");
    touch(b, 300, 400);
    for (let i = 1; i <= 8; i++) {
      touch(b, 300 + i * 12, 400, "pointermove");
      await vi.advanceTimersByTimeAsync(16);
    }
    expect(table()!.dataset["phase"]).toBe("held");
    expect(total()).toBe("");
    touch(b, 396, 400, "pointerup");
    await vi.advanceTimersByTimeAsync(32);
    const from = drawn.at(-1)![0]!.pose.pos[0];
    await vi.advanceTimersByTimeAsync(130);
    expect(drawn.at(-1)![0]!.pose.pos[0]).toBeGreaterThan(from + 0.4);
    await vi.advanceTimersByTimeAsync(4000);
    expect(total()).not.toBe("");
  });
  it("souris : le clic qui suit le lâcher ne finit pas le jet à peine parti", async () => {
    const { q, touch, table } = open();
    await vi.advanceTimersByTimeAsync(20);
    const b = q<HTMLButtonElement>("[data-dice-roll]");
    touch(b, 300, 400);
    touch(b, 340, 400, "pointermove");
    touch(b, 340, 400, "pointerup");
    await vi.advanceTimersByTimeAsync(20);
    expect(table()!.dataset["phase"]).toBe("rolling");
    b.click();
    await vi.advanceTimersByTimeAsync(200);
    expect(table()!.dataset["phase"]).toBe("rolling");
    b.click(); // un vrai clic, plus tard, le termine
    expect(table()!.dataset["phase"]).toBe("rested");
  });
  it("clic droit sur « Jeter les dés » : sans effet, les dés posés répondent encore", async () => {
    const { q, start, touch, table } = open();
    q("[data-dice-roll]").dispatchEvent(new PointerEvent("pointerdown", { pointerId: 1, button: 2, bubbles: true, cancelable: true }));
    await start();
    await vi.advanceTimersByTimeAsync(4000);
    touch(table()!, 2, 798);
    touch(table()!, 2, 798, "pointerup");
    await vi.advanceTimersByTimeAsync(400);
    expect(table()).toBeNull();
  });
  it("deuxième doigt juste après l'arrêt : les dés restent", async () => {
    const { start, touch, table } = open();
    await start();
    touch(table()!, 5, 5);
    touch(table()!, 2, 798);
    touch(table()!, 2, 798, "pointerup");
    expect(table()!.dataset["phase"]).toBe("rested");
  });
  it("Espace tenu ne relance pas en boucle", async () => {
    const { root, table, q } = open();
    const space = (repeat: boolean) => root.dispatchEvent(new KeyboardEvent("keydown", { key: " ", repeat, bubbles: true, cancelable: true }));
    space(false);
    await vi.advanceTimersByTimeAsync(40);
    space(true);
    expect(table()!.dataset["phase"]).toBe("rolling");
    // Entrée tenue, focus sur le bouton : la répétition est annulée, le navigateur n'en fait pas un clic.
    const enter = new KeyboardEvent("keydown", { key: "Enter", repeat: true, bubbles: true, cancelable: true });
    q("[data-dice-roll]").dispatchEvent(enter);
    expect(enter.defaultPrevented).toBe(true);
  });
  it("« Poser sur la page » se grise quand un dé repart : le focus revient à la fenêtre", async () => {
    const { start, q, root } = open();
    await start();
    await vi.advanceTimersByTimeAsync(4000);
    q("[data-dice-place]").focus();
    root.dispatchEvent(new KeyboardEvent("keydown", { key: " ", bubbles: true, cancelable: true }));
    expect(document.activeElement).toBe(root);
  });
  it("chargement lent : fermer avant la fin ne laisse rien ; un jet demandé attend la 3D puis part", async () => {
    let go!: () => void;
    const a = open({ load: new Promise<void>((r) => { go = r; }) });
    await a.start();
    a.unmount();
    go();
    await vi.advanceTimersByTimeAsync(100);
    expect(a.table()).toBeNull();
    expect(a.drawn).toHaveLength(0);
    let later!: () => void;
    const b = open({ load: new Promise<void>((r) => { later = r; }) });
    await b.start();
    expect(b.total()).toBe("");
    later();
    await vi.advanceTimersByTimeAsync(40);
    expect(b.table()!.dataset["phase"]).toBe("rolling");
  });
  it("tableau redimensionné pendant le jet : dés rangés, résultat gardé", async () => {
    let resized!: () => void;
    vi.stubGlobal("ResizeObserver", class { constructor(cb: () => void) { resized = cb; } observe() { /* essai */ } disconnect() { /* essai */ } });
    try {
      const { start, mount, table, total } = open();
      await start();
      resized();
      expect(table()!.dataset["phase"]).toBe("rolling");
      Object.defineProperty(mount, "clientWidth", { value: 900 });
      resized();
      await vi.advanceTimersByTimeAsync(400);
      expect(table()).toBeNull();
      expect(total()).not.toBe("");
    } finally {
      vi.unstubAllGlobals();
    }
  });
  it("clavier : « Ranger les dés » rend le focus à la fenêtre", async () => {
    const { start, q, root } = open();
    await start();
    const b = q<HTMLButtonElement>("[data-dice-tidy]");
    b.focus();
    b.click();
    expect(document.activeElement).toBe(root);
  });
  it("3D perdue pendant le jet : le résultat tiré s'affiche à plat ; perdue dés en main : aucun faux résultat", async () => {
    const a = open();
    await a.start();
    a.lose();
    expect(a.total()).not.toBe("");
    const b = open();
    await vi.advanceTimersByTimeAsync(20);
    b.touch(b.q("[data-dice-roll]"), 300, 400);
    await vi.advanceTimersByTimeAsync(20);
    b.touch(b.q("[data-dice-roll]"), 330, 400, "pointermove");
    expect(b.table()!.dataset["phase"]).toBe("held");
    b.lose();
    expect(b.total()).toBe("");
  });
  it("3D perdue pendant le calcul du premier jet : résultat à plat, la fenêtre répond encore", async () => {
    const a = open();
    let now = 0;
    const clock = vi.spyOn(performance, "now").mockImplementation(() => (now += 20));
    try {
      (a.view as { throwTries: unknown }).throwTries = function* () { for (;;) { a.view.on = false; yield; } }; // perdue une fois le calcul commencé
      a.q<HTMLButtonElement>("[data-dice-roll]").click();
      await vi.advanceTimersByTimeAsync(50);
    } finally {
      clock.mockRestore();
    }
    expect(a.total()).not.toBe("");
  });
  it("son allumé pendant le vol : ouvert tout de suite", async () => {
    let made = 0;
    vi.stubGlobal("AudioContext", class { constructor() { made++; throw new Error("essai"); } });
    try {
      const a = open({ sound: { on: () => false, set: () => undefined } });
      await a.start();
      expect(made).toBe(0);
      a.q("[data-dice-sound]").click();
      expect(made).toBe(1);
    } finally {
      vi.unstubAllGlobals();
    }
  });
  it("deux fenêtres : un jet range les dés de l'autre, qui garde son résultat", async () => {
    const mount = document.createElement("div");
    const a = open({ mount });
    const b = open({ mount, random: seeded(8) });
    await a.start();
    await vi.advanceTimersByTimeAsync(4000);
    const kept = a.total();
    await b.start();
    await vi.advanceTimersByTimeAsync(300);
    expect(mount.querySelectorAll("[data-dice-table]")).toHaveLength(1);
    expect(a.total()).toBe(kept);
  });
  it("fermer pendant un jet : plus rien sur le tableau, mémoire rendue", async () => {
    const { start, unmount, table, view, drawn } = open();
    await start();
    unmount();
    expect(table()).toBeNull();
    expect(view.released).toBe(1);
    const n = drawn.length;
    await vi.advanceTimersByTimeAsync(1000);
    expect(drawn.length).toBe(n);
  });
  it("« Son » : allumé au départ, le choix part vers le réglage de l'appareil", () => {
    const set = vi.fn();
    const { q } = open({ sound: { on: () => true, set } });
    const b = q("[data-dice-sound]");
    expect(b.getAttribute("aria-pressed")).toBe("true");
    b.click();
    expect(b.getAttribute("aria-pressed")).toBe("false");
    expect(set).toHaveBeenCalledWith(false);
  });
});

describe("OT76 : son commun aux fenêtres", () => {
  it("coupé dans l'une, il l'est dans l'autre", () => {
    let on = true;
    const watchers = new Set<() => void>();
    const sound = { on: () => on, set: (v: boolean) => { on = v; for (const w of watchers) w(); }, onChange: (cb: () => void) => { watchers.add(cb); return () => void watchers.delete(cb); } };
    const mount = document.createElement("div");
    const a = open({ mount, sound });
    const b = open({ mount, sound });
    a.q("[data-dice-sound]").click();
    expect(b.q("[data-dice-sound]").getAttribute("aria-pressed")).toBe("false");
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
