// @vitest-environment happy-dom
import { cleanup, render } from "@solidjs/testing-library";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { handful, outline, poseAt, tableFor, throwTries, tumble } from "../chance/dice/throw";
import { createMyDice, type DraftFace, type MyDice } from "../app/my-dice";
import type { ResultPart, TakenRect } from "../chance/place";
import { createMemoryLibraryFiles } from "../platform/library-files";
import { createChanceSession } from "../chance/session";
import type { RandomSource } from "../chance/random";
import type { Dice3d, DrawnDie } from "../platform/dice-3d";
import { seeded } from "../test-support/dice-throws";
import { DiceWindow } from "./DiceWindow";
import type { FaceSources } from "./MyDicePanel";

const cycle = (...xs: number[]): RandomSource => { let i = 0; return () => xs[i++ % xs.length]!; };
beforeEach(() => void vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "requestAnimationFrame", "cancelAnimationFrame", "performance"] }));
afterEach(() => { cleanup(); document.body.innerHTML = ""; vi.useRealTimers(); });

interface Opts { load?: Promise<void>; reduce?: boolean; random?: RandomSource; no3d?: boolean; kinds?: string[]; mine?: MyDice; sources?: Partial<FaceSources>; mount?: HTMLElement; sound?: { on(): boolean; set(on: boolean): void; onChange?(cb: () => void): () => void } }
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
  let written = 0;
  const erased = new Set<string>();
  const give = vi.fn(async (_calc: string | null, _parts: readonly ResultPart[], _taken: readonly TakenRect[]): Promise<readonly string[] | null> => [`t${++written}`]);
  const notify = vi.fn((_t: string, _undo?: () => void, _label?: string) => undefined);
  const close = vi.fn();
  const r = render(() => (
    <DiceWindow mount={mount} session={session} random={o.random ?? seeded(4)} reducedMotion={() => o.reduce === true} give={give} onPage={(ids) => ids.some((i) => !erased.has(i))} notify={notify} close={close}
      {...(o.mine === undefined ? {} : { mine: { dice: o.mine, sources: { pick: async () => [], ...o.sources } } })}
      {...(o.no3d === true ? {} : { dice3d: async () => { await o.load; return view; } })} {...(o.sound === undefined ? {} : { sound: o.sound })} />
  ));
  const roots = mount.querySelectorAll<HTMLElement>("[data-class-window='dice']");
  const root = roots[roots.length - 1]!;
  const q = <T extends Element = HTMLElement>(s: string) => root.querySelector<T>(s)!;
  const faces = () => [...root.querySelectorAll("[data-dice-faces] [data-die]")].map((d) => Number(d.getAttribute("data-die")));
  const table = () => mount.querySelector<HTMLElement>("[data-dice-table]");
  const touch = (target: Element, x: number, y: number, type = "pointerdown") => target.dispatchEvent(new PointerEvent(type, { clientX: x, clientY: y, pointerId: 1, button: 0, bubbles: true, cancelable: true }));
  const total = () => q("[data-dice-calc]").textContent;
  const start = async () => { q<HTMLButtonElement>("[data-dice-roll]").click(); await vi.advanceTimersByTimeAsync(20); };
  /** Milieu, en px, du dé `i` à la dernière image. */
  const centre = (i: number): [number, number] => {
    const last = drawn.at(-1)!;
    const t = tableFor(1280, 800, last.map((d) => d.skin.shape));
    const b = outline(t, last[i]!.skin.shape, last[i]!.pose);
    return [((b.x0 + b.x1) / 2 + t.w / 2) * t.px, (t.h / 2 - (b.y0 + b.y1) / 2) * t.px];
  };
  return { ...r, mount, session, give, erased, notify, close, q, root, faces, table, touch, total, start, centre, drawn, view, lose: () => { view.on = false; lost?.(); } };
}

describe("OT76 : composer le jet", () => {
  it("fenêtre « Dés » : deux dés à six faces au départ, aucun calcul, « Donner le résultat » grisé", () => {
    const { root, session, total, q } = open({ reduce: true });
    expect(root.getAttribute("aria-label")).toBe("Dés");
    expect(session.dice()).toEqual(["d6", "d6"]);
    expect(total()).toBe("");
    expect(q<HTMLButtonElement>("[data-dice-give]").disabled).toBe(true);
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
    expect(total()).toBe("1 + 6 = ?");
    q("[data-dice-more='d6']").click();
    expect(total()).toBe("");
  });
});

describe("OT76 : repli sans jet", () => {
  it.each([["mouvement réduit", { reduce: true }], ["pas de 3D", { no3d: true }]])("%s : faces et calcul tout de suite, aucune toile", async (_n, o) => {
    const { start, faces, total, table, q } = open({ ...o, random: cycle(0, 5) });
    await start();
    expect(faces()).toEqual([1, 6]);
    expect(total()).toBe("1 + 6 = ?");
    expect(table()).toBeNull();
    expect(q("[data-dice-said]").textContent).toBe("Dé à 6 faces : 1. Dé à 6 faces : 6.");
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
});

describe("OT76 : le jet en 3D", () => {
  it("rien n'est montré ni lu avant l'arrêt ; puis valeurs, calcul et bandeau ; plus aucune image ensuite", async () => {
    const { start, faces, total, q, mount, drawn, table } = open({ kinds: ["d20"] });
    await start();
    expect(table()!.dataset["phase"]).toBe("rolling");
    await vi.advanceTimersByTimeAsync(600);
    expect([total(), q("[data-dice-said]").textContent, mount.querySelector("[data-dice-banner]")!.textContent]).toEqual(["", "", ""]);
    expect(faces()).toEqual([0, 0, 0]);
    await vi.advanceTimersByTimeAsync(4000);
    expect(table()!.dataset["phase"]).toBe("rested");
    const l = faces();
    expect(total()).toBe(`${l.join(" + ")} = ?`);
    expect(mount.querySelector("[data-dice-banner]")!.textContent).toContain("= ?");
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
  it("OU32 : stylet, bouton latéral tenu : il lance et relance comme la pointe ; clic droit de la souris et gomme du stylet : rien", async () => {
    const { q, table, faces, centre } = open({ kinds: ["d20"] });
    const press = (target: Element, x: number, y: number, pointerType: string, button: number) => {
      for (const type of ["pointerdown", "pointerup"]) target.dispatchEvent(new PointerEvent(type, { clientX: x, clientY: y, pointerId: 1, pointerType, button, bubbles: true, cancelable: true }));
      return vi.advanceTimersByTimeAsync(20);
    };
    const hand = q("[data-dice-roll]");
    await press(hand, 5, 5, "mouse", 2);
    await press(hand, 5, 5, "pen", 5);
    expect(table()).toBeNull();
    await press(hand, 5, 5, "pen", 2);
    expect(table()!.dataset["phase"]).toBe("rolling");
    await press(hand, 5, 5, "pen", 2); // comme un toucher : finit le jet
    expect(table()!.dataset["phase"]).toBe("rested");
    await vi.advanceTimersByTimeAsync(1000);
    const before = faces();
    const [x, y] = centre(2);
    await press(table()!, x, y, "mouse", 2);
    await press(table()!, x, y, "pen", 5);
    expect(table()!.dataset["phase"]).toBe("rested");
    await press(table()!, x, y, "pen", 2);
    expect(table()!.dataset["phase"]).toBe("rolling");
    await vi.advanceTimersByTimeAsync(4000);
    expect(faces().slice(0, 2)).toEqual(before.slice(0, 2));
    // Menu du navigateur : celui de la souris reste, celui du bouton latéral ne s'ouvre pas sur les dés.
    for (const pointerType of ["pen", "mouse"]) {
      const menu = new PointerEvent("contextmenu", { pointerType, bubbles: true, cancelable: true });
      hand.dispatchEvent(menu);
      expect(menu.defaultPrevented).toBe(pointerType === "pen");
    }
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
  it("« Donner le résultat » se grise quand un dé repart : le focus revient à la fenêtre", async () => {
    const { start, q, root } = open();
    await start();
    await vi.advanceTimersByTimeAsync(4000);
    q("[data-dice-give]").focus();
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

const word = (text: string): DraftFace => ({ type: "word", text });
async function myDice(...l: [string, string, string?][]): Promise<{ mine: MyDice; ids: string[] }> {
  let n = 0;
  const mine = createMyDice(createMemoryLibraryFiles("dice"), { now: () => new Date(1_800_000_000_000 + n++).toISOString(), shrink: async () => null });
  const ids: string[] = [];
  for (const [name, a, b = a] of l) ids.push(await mine.save({ name, faces: [word(a), word(b), null, null, null, null] }, null));
  return { mine, ids };
}
const flush = () => vi.advanceTimersByTimeAsync(20);

describe("OU10 : on voit qu'un seul dé se relance", () => {
  const tip = (w: ReturnType<typeof open>) => w.mount.querySelector("[data-dice-banner] [data-dice-tip]");
  const rings = (w: ReturnType<typeof open>) => [...w.mount.querySelectorAll<HTMLElement>("[data-dice-ring]")];
  const rested = async (o: Opts = {}) => {
    const w = open(o);
    await w.start();
    await vi.advanceTimersByTimeAsync(4000);
    return w;
  };
  const again = async (w: ReturnType<typeof open>, i: number) => {
    const [x, y] = w.centre(i);
    w.touch(w.table()!, x, y);
    w.touch(w.table()!, x, y, "pointerup");
    await vi.advanceTimersByTimeAsync(20);
  };
  it("bandeau : le geste d'abord, avec un doigt, puis « à côté pour ranger », moins fort", async () => {
    const w = await rested();
    expect(tip(w)!.querySelector("svg")).not.toBeNull();
    expect(tip(w)!.querySelector("strong")!.textContent).toBe("Touchez un dé pour le relancer");
    expect(tip(w)!.textContent).toBe("Touchez un dé pour le relancer, à côté pour ranger");
  });
  it("lecteur d'écran : la même phrase à l'arrêt, sans répéter les valeurs ; rien pendant le jet ni une fois rangés", async () => {
    const w = open();
    const heard = () => w.q("[data-dice-tip-said]").textContent;
    await w.start();
    expect(heard()).toBe("");
    await vi.advanceTimersByTimeAsync(4000);
    expect(heard()).toBe("Touchez un dé pour le relancer, à côté pour ranger.");
    expect(w.q("[data-dice-said]").textContent).not.toContain("Touchez");
    w.q<HTMLButtonElement>("[data-dice-tidy]").click();
    expect(heard()).toBe("");
    // Résultat donné : le bandeau s'en va, l'annonce avec lui.
    const g = await rested();
    g.q<HTMLButtonElement>("[data-dice-give]").click();
    await vi.advanceTimersByTimeAsync(20);
    expect([tip(g), g.q("[data-dice-tip-said]").textContent]).toEqual([null, ""]);
  });
  it("sans jet en 3D, aucun dé à toucher : la phrase n'est ni montrée ni dite", async () => {
    const w = open({ reduce: true });
    await w.start();
    expect(tip(w)).toBeNull();
    expect(w.q("[data-dice-tip-said]").textContent).toBe("");
  });
  it("à l'arrêt du jet, un anneau autour de chaque dé, à sa place ; aucune image de plus", async () => {
    const w = await rested({ kinds: ["d20"] });
    expect(rings(w)).toHaveLength(3);
    for (const [i, r] of rings(w).entries()) {
      const [x, y] = w.centre(i);
      expect(Math.abs(parseFloat(r.style.left) + parseFloat(r.style.width) / 2 - x)).toBeLessThan(1.5);
      expect(Math.abs(parseFloat(r.style.top) + parseFloat(r.style.height) / 2 - y)).toBeLessThan(1.5);
    }
    const n = w.drawn.length;
    await vi.advanceTimersByTimeAsync(3000);
    expect(w.drawn.length).toBe(n);
  });
  it("relancer un seul dé retire les anneaux et n'en remet pas ; tout rejeter les remet", async () => {
    const w = await rested();
    await again(w, 0);
    expect(rings(w)).toHaveLength(0);
    await vi.advanceTimersByTimeAsync(4000);
    expect(w.table()!.dataset["phase"]).toBe("rested");
    expect(rings(w)).toHaveLength(0);
    expect(tip(w)).not.toBeNull();
    await w.start();
    await vi.advanceTimersByTimeAsync(4000);
    expect(rings(w)).toHaveLength(2);
  });
  it("bandeau : plutôt couvrir des barres que mordre un peu sur un dé", async () => {
    const w = open();
    w.q("[data-dice-less='d6']").click();
    await w.start();
    await vi.advanceTimersByTimeAsync(4000);
    const banner = w.mount.querySelector<HTMLElement>("[data-dice-banner]")!;
    const [bw, bh] = [600, 100];
    Object.defineProperty(banner, "offsetWidth", { value: bw });
    Object.defineProperty(banner, "offsetHeight", { value: bh });
    const dice = w.table()!.dataset["diceBox"]!.split(" ").map((b) => b.split(",").map(Number) as [number, number, number, number]);
    const [dx, dy, dw, dh] = dice[0]!;
    // Seul endroit sans barre : un trou à la taille du bandeau, sur la grille des places essayées, qui mord de 9 à 20 px sur le dé.
    const grid = (v: number, max: number) => 16 + 12 * Math.floor((Math.max(16, Math.min(max, v)) - 16) / 12);
    const hx = grid(dx + dw / 2 - bw / 2, 1280 - bw - 16);
    const hy = dy > 200 ? grid(dy + 20 - bh, 800) : grid(dy + dh - 9, 800);
    for (const [x, y, l, h] of [[0, 0, 1280, hy], [0, hy + bh, 1280, 800], [0, hy, hx, bh], [hx + bw, hy, 1280, bh]] as const)
      for (let i = 0; i < 5; i++) { // les îlots de l'application s'emboîtent : une même place y compte plusieurs fois
        const bar = document.createElement("div");
        bar.dataset["toolbar"] = "";
        bar.getBoundingClientRect = () => new DOMRect(x, y, l, h);
        w.mount.append(bar);
      }
    w.q<HTMLButtonElement>('[data-dice-bonus="1"]').click();
    const [bx, by] = [parseFloat(banner.style.left), parseFloat(banner.style.top)];
    expect(dice.filter(([x, y, l, h]) => bx < x + l && bx + bw > x && by < y + h && by + bh > y)).toEqual([]);
  });
  it("OU32 : bandeau : une taille plus basse qui tient entre les barres plutôt que la plus grande dessus ; aucune ne tient : la plus grande", async () => {
    const w = open();
    w.q("[data-dice-less='d6']").click();
    await w.start();
    await vi.advanceTimersByTimeAsync(4000);
    const banner = w.mount.querySelector<HTMLElement>("[data-dice-banner]")!;
    const sizes = { "0": [900, 170], "1": [640, 110], "2": [400, 74] } as Record<string, [number, number]>;
    Object.defineProperty(banner, "offsetWidth", { get: () => sizes[banner.dataset["fit"]!]![0] });
    Object.defineProperty(banner, "offsetHeight", { get: () => sizes[banner.dataset["fit"]!]![1] });
    const top = w.table()!.dataset["diceBox"]!.split(",").map(Number)[1]! > 400 ? 100 : 560;
    const bars: DOMRect[] = [new DOMRect(0, 0, 1280, top), new DOMRect(0, top + 130, 1280, 800)];
    for (const i of [0, 1]) {
      const bar = document.createElement("div");
      bar.dataset["toolbar"] = "";
      bar.getBoundingClientRect = () => bars[i]!;
      w.mount.append(bar);
    }
    w.q<HTMLButtonElement>('[data-dice-bonus="1"]').click();
    const y = parseFloat(banner.style.top);
    expect([banner.dataset["fit"], y >= top, y + 110 <= top + 130]).toEqual(["1", true, true]);
    bars[1] = new DOMRect(0, top + 40, 1280, 800);
    w.q<HTMLButtonElement>('[data-dice-bonus="1"]').click();
    expect(banner.dataset["fit"]).toBe("0");
  });
  it("mouvement réduit demandé pendant le jet : l'indication écrite, aucun anneau", async () => {
    const o: Opts = {};
    const w = open(o);
    await w.start();
    o.reduce = true;
    await vi.advanceTimersByTimeAsync(4000);
    expect(tip(w)).not.toBeNull();
    expect(rings(w)).toHaveLength(0);
  });
});

describe("OT79 : opération, bonus et bouton du résultat", () => {
  const flatJet = async (faces: number[], kinds: string[] = []) => {
    const w = open({ reduce: true, random: cycle(...faces.map((f) => f - 1)), kinds });
    await w.start();
    return w;
  };
  it("la réponse n'est nulle part avant le bouton ; après, elle est dans la fenêtre et lue", async () => {
    const { q, total, give, root } = await flatJet([4, 3]);
    q("[data-dice-op='×']").click();
    expect(total()).toBe("4 × 3 = ?");
    expect(root.textContent).not.toMatch(/= 12|égale/);
    q("[data-dice-give]").click();
    await flush();
    expect(give).toHaveBeenCalledWith("4 × 3 = 12", [], []);
    expect(total()).toBe("4 × 3 = 12");
    expect(q("[data-dice-said]").textContent).toContain("4 fois 3 égale 12");
  });
  it("changer l'opération ou le bonus ne relance pas les dés et pose une autre question", async () => {
    const { q, total, faces } = await flatJet([4, 3]);
    q("[data-dice-give]").click();
    await flush();
    expect(total()).toBe("4 + 3 = 7");
    for (let i = 0; i < 3; i++) q("[data-dice-bonus='1']").click();
    expect(total()).toBe("4 + 3 + 3 = ?");
    q("[data-dice-op='×']").click();
    expect(total()).toBe("4 × 3 + 3 = ?");
    for (let i = 0; i < 3; i++) q("[data-dice-bonus='-1']").click();
    q("[data-dice-op='+']").click();
    expect(total()).toBe("4 + 3 = 7"); // déjà donnée
    expect(faces()).toEqual([4, 3]);
  });
  it("second appui : pas de doublon ; texte annulé : écrit de nouveau ; nouveau jet : écrit", async () => {
    const { q, give, erased, start } = await flatJet([4, 3]);
    const tap = async () => { q("[data-dice-give]").click(); await flush(); };
    await tap();
    await tap();
    expect(give).toHaveBeenCalledTimes(1);
    erased.add("t1");
    await tap();
    expect(give).toHaveBeenCalledTimes(2);
    await start();
    await tap();
    expect(give).toHaveBeenCalledTimes(3);
  });
  it("autre page : le calcul s'y écrit aussi ; de retour, pas de doublon", async () => {
    const { q, give, erased } = await flatJet([4, 3]);
    const tap = async () => { q("[data-dice-give]").click(); await flush(); };
    await tap();
    erased.add("t1"); // page 2 : t1 n'y est pas
    await tap();
    erased.clear();
    erased.add("t2"); // page 1 de nouveau
    await tap();
    expect(give).toHaveBeenCalledTimes(2);
  });
  it("deux appuis pendant l'écriture : une seule ; écriture refusée : un avis, la réponse reste cachée", async () => {
    const { q, give, notify, total } = await flatJet([4, 3]);
    give.mockImplementationOnce(async () => { await new Promise((r) => setTimeout(r, 10)); return null; });
    q("[data-dice-give]").click();
    q("[data-dice-give]").click();
    await flush();
    expect(give).toHaveBeenCalledTimes(1);
    expect(notify).toHaveBeenCalledTimes(1);
    expect(total()).toBe("4 + 3 = ?");
  });
  it("trois dés : « − » et « ÷ » éteints, avec leur raison ; l'opération choisie revient à deux dés", async () => {
    const { q, session } = open({ reduce: true });
    q("[data-dice-op='−']").click();
    q("[data-dice-more='d6']").click();
    expect(q("[data-dice-op='−']").getAttribute("aria-disabled")).toBe("true");
    expect(q("[data-dice-op='+']").getAttribute("aria-pressed")).toBe("true");
    q("[data-dice-op='÷']").click();
    expect(q("[data-dice-why]").textContent).toContain("exactement deux");
    expect(session.op()).toBe("−");
    q("[data-dice-less='d6']").click();
    expect(q("[data-dice-op='−']").getAttribute("aria-pressed")).toBe("true");
  });
  it("division à reste : bonus éteint, avec sa raison", async () => {
    const { q, total, session } = await flatJet([5, 2]);
    q("[data-dice-bonus='1']").click();
    q("[data-dice-op='÷']").click();
    expect(total()).toBe("5 ÷ 2 = ?");
    expect(q("[data-dice-bonus='1']").getAttribute("aria-disabled")).toBe("true");
    q("[data-dice-bonus='1']").click();
    expect(session.bonus()).toBe(1);
    expect(q("[data-dice-why]").textContent).toContain("reste");
    q("[data-dice-give]").click();
    await flush();
    expect(total()).toBe("5 = 2 × 2 + 1");
  });
  it("un seul dé sans bonus : sa valeur, écrite telle quelle", async () => {
    const w = open({ reduce: true, random: cycle(4) });
    w.q("[data-dice-less='d6']").click();
    await w.start();
    expect(w.total()).toBe("5");
    w.q("[data-dice-give]").click();
    await flush();
    expect(w.give).toHaveBeenCalledWith("5", [], []);
  });
});

describe("OT79 : dé à cent faces dans la fenêtre", () => {
  it("compte pour deux, montre une seule valeur", async () => {
    const w = open({ reduce: true, random: cycle(0, 0, 4, 7), kinds: ["d100"] });
    await w.start();
    expect(w.faces()).toEqual([1, 1, 47]);
    expect(w.total()).toBe("1 + 1 + 47 = ?");
    expect(w.q("[data-dice-said]").textContent).toContain("Dé à cent faces : 47.");
    w.q("[data-dice-more='d100']").click();
    expect(w.q<HTMLButtonElement>("[data-dice-more='d4']").disabled).toBe(true);
  });
  it("en 3D : deux corps ; toucher l'un relance les deux, les autres dés ne bougent pas", async () => {
    const w = open({ kinds: ["d100"] });
    await w.start();
    await vi.advanceTimersByTimeAsync(4000);
    expect(w.drawn.at(-1)!.map((d) => d.skin.key)).toEqual(["d6", "d6", "d100-0-dizaines", "d100-0-unites"]);
    const before = w.drawn.at(-1)!.map((d) => d.pose);
    const kept = w.faces().slice(0, 2);
    const [x, y] = w.centre(3);
    w.touch(w.table()!, x, y);
    w.touch(w.table()!, x, y, "pointerup");
    await vi.advanceTimersByTimeAsync(4000);
    const after = w.drawn.at(-1)!.map((d) => d.pose);
    expect(after.slice(0, 2)).toEqual(before.slice(0, 2));
    expect(after[2]).not.toEqual(before[2]);
    expect(after[3]).not.toEqual(before[3]);
    expect(w.faces().slice(0, 2)).toEqual(kept);
  });
});

describe("OT79 : dés de l'enseignant dans le jet", () => {
  it("un mot n'entre pas dans le calcul ; calcul et mots posés ensemble", async () => {
    const { mine, ids } = await myDice(["Animaux", "chat"]);
    const w = open({ reduce: true, random: cycle(3, 2, 0), kinds: [ids[0]!], mine });
    await w.start();
    expect(w.total()).toBe("4 + 3 = ?");
    expect(w.q("[data-dice-outs]").textContent).toBe("chat");
    w.q("[data-dice-give]").click();
    await flush();
    expect(w.give).toHaveBeenCalledWith("4 + 3 = 7", [{ type: "text", text: "chat" }], []);
  });
  it("aucun dé à nombres : ni opération, ni bonus, ni calcul ; « Poser sur la page »", async () => {
    const { mine, ids } = await myDice(["Animaux", "chat"]);
    const w = open({ reduce: true, kinds: [ids[0]!], mine });
    w.session.setBonus(3);
    for (let i = 0; i < 2; i++) w.q("[data-dice-less='d6']").click();
    await w.start();
    for (const x of ["[data-dice-op]", "[data-dice-bonus]", "[data-dice-calc]"]) expect(w.q(x)).toBeNull();
    expect(w.q("[data-dice-give]").textContent).toBe("Poser sur la page");
    w.q("[data-dice-give]").click();
    await flush();
    expect(w.give).toHaveBeenCalledWith(null, [{ type: "text", text: "chat" }], []);
  });
  it("dé modifié ou supprimé : le résultat montré reste, et peut encore être donné ; le jet suivant suit le dé", async () => {
    const { mine, ids } = await myDice(["Animaux", "chat"]);
    const w = open({ reduce: true, kinds: [ids[0]!], mine });
    await mine.load();
    await w.start();
    await mine.save({ name: "Animaux", faces: [word("loup"), word("loup"), null, null, null, null] }, ids[0]!);
    expect(w.q("[data-dice-outs]").textContent).toBe("chat");
    await w.start();
    expect(w.q("[data-dice-outs]").textContent).toBe("loup");
    await mine.remove(ids[0]!);
    expect(w.session.dice()).toEqual(["d6", "d6"]);
    w.q("[data-dice-give]").click();
    await flush();
    expect(w.give.mock.calls[0]![1]).toEqual([{ type: "text", text: "loup" }]);
  });
  it("en 3D, dé modifié : les dés posés, au vieux dessin, se rangent ; le résultat reste", async () => {
    const { mine, ids } = await myDice(["Animaux", "chat"]);
    await mine.load();
    const w = open({ kinds: [ids[0]!], mine });
    await w.start();
    await vi.advanceTimersByTimeAsync(4000);
    const kept = w.total();
    await mine.save({ name: "Animaux", faces: [word("loup"), word("loup"), null, null, null, null] }, ids[0]!);
    await vi.advanceTimersByTimeAsync(400);
    expect(w.table()).toBeNull();
    expect(w.total()).toBe(kept);
  });
  it("dé supprimé pendant que la fenêtre était cachée : il a quitté le jet au retour, qui n'est pas vide", async () => {
    const { mine, ids } = await myDice(["Animaux", "chat"]);
    await mine.load();
    await mine.remove(ids[0]!);
    const w = open({ reduce: true, kinds: [ids[0]!], mine });
    expect(w.session.dice()).toEqual(["d6", "d6"]);
  });
});

describe("OT79 : fabriquer un dé", () => {
  const editor = async (dice?: MyDice, sources: Partial<FaceSources> = {}) => {
    const mine = dice ?? (await myDice()).mine;
    const w = open({ reduce: true, mine, sources });
    w.q("[data-dice-mine]").click();
    await flush();
    const type = (sel: string, v: string) => { const i = w.q<HTMLInputElement>(sel); i.value = v; i.dispatchEvent(new InputEvent("input", { bubbles: true })); };
    const press = (sel: string, k: string) => w.q(sel).dispatchEvent(new KeyboardEvent("keydown", { key: k, bubbles: true, cancelable: true }));
    const names = () => [...w.root.querySelectorAll("[data-my-die]")].map((x) => x.getAttribute("data-my-die"));
    return { ...w, mine, type, press, names };
  };
  it("nom, mots (Entrée passe à la face suivante), enregistrer, puis ajouter au jet", async () => {
    const w = await editor();
    w.q("[data-my-dice-new]").click();
    w.type("[data-die-name]", "Animaux");
    for (const m of ["chat", "chien", "loup"]) { w.type("[data-die-word]", m); w.press("[data-die-word]", "Enter"); }
    w.q("[data-die-save]").click();
    await flush();
    expect(w.names()).toEqual(["Animaux"]);
    w.q("[data-my-die-add]").click();
    expect(w.session.dice()).toEqual(["d6", "d6", w.mine.all()[0]!.id]);
    expect(w.q("[data-dice-roll]").closest("[hidden]")).toBeNull();
  });
  it("« + », « − », « = » et Espace tapés dans un champ s'écrivent, sans toucher au jet", async () => {
    const w = await editor();
    w.q("[data-my-dice-new]").click();
    for (const k of ["+", "-", "=", " "]) {
      const e = new KeyboardEvent("keydown", { key: k, bubbles: true, cancelable: true });
      w.q("[data-die-word]").dispatchEvent(e);
      expect(e.defaultPrevented).toBe(false);
    }
    expect(w.session.dice()).toHaveLength(2);
  });
  it("quatre faces remplies : refus expliqué, rien n'est perdu", async () => {
    const w = await editor();
    w.q("[data-my-dice-new]").click();
    for (const m of ["a", "b", "c", "d"]) { w.type("[data-die-word]", m); w.press("[data-die-word]", "Enter"); }
    w.q("[data-die-save]").click();
    await flush();
    expect(w.q("[data-my-dice-note]").textContent).toContain("plus souvent");
    expect(w.q("[data-die-face='1']").getAttribute("aria-label")).toBe("Face 1 : a");
    expect(w.mine.all()).toHaveLength(0);
  });
  it("Échap ou la croix sur un dé commencé : retour à la liste, où il attend ; la fenêtre reste", async () => {
    const w = await editor();
    w.q("[data-my-dice-new]").click();
    w.type("[data-die-word]", "chat");
    w.q("[data-class-window-close]").click();
    expect(w.close).not.toHaveBeenCalled();
    // Un autre dé, commencé puis quitté : les deux attendent.
    w.q("[data-my-dice-new]").click();
    w.type("[data-die-name]", "Second");
    w.press("[data-die-word]", "Escape");
    expect([...w.root.querySelectorAll("[data-my-die-started]")].map((x) => x.getAttribute("data-my-die-started"))).toEqual(["", "Second"]);
    w.q("[data-my-die-resume]").click();
    expect(w.q("[data-die-face='1']").getAttribute("aria-label")).toBe("Face 1 : chat");
    w.press("[data-die-word]", "Escape");
    w.press("[data-my-dice-new]", "Escape");
    expect(w.q("[data-dice-roll]").closest("[hidden]")).toBeNull();
    expect(w.close).not.toHaveBeenCalled();
  });
  it("fenêtre démontée pendant la fabrication (autre onglet du tableau) : le dé commencé attend ; enregistré, il n'attend plus", async () => {
    const w = await editor();
    w.q("[data-my-dice-new]").click();
    for (const m of ["pile", "face"]) { w.type("[data-die-word]", m); w.press("[data-die-word]", "Enter"); }
    w.unmount();
    const again = await editor(w.mine);
    again.q("[data-my-die-resume]").click();
    again.q("[data-die-save]").click();
    await flush();
    expect(again.names()).toEqual(["Mon dé"]);
    expect(again.root.querySelector("[data-my-die-started]")).toBeNull();
  });
  it("« Vider » une face vide ne commence pas un dé ; quitter pendant l'écriture n'en laisse pas un double", async () => {
    const w = await editor();
    const started = () => w.root.querySelectorAll("[data-my-die-started]").length;
    w.q("[data-my-dice-new]").click();
    w.q("[data-die-clear]").click();
    w.q("[data-die-cancel]").click();
    expect(started()).toBe(0);
    w.q("[data-my-dice-new]").click();
    for (const m of ["pile", "face"]) { w.type("[data-die-word]", m); w.press("[data-die-word]", "Enter"); }
    w.q("[data-die-save]").click();
    w.press("[data-die-word]", "Escape");
    await flush();
    expect([w.names(), started()]).toEqual([["Mon dé"], 0]);
  });
  it("« Abandonner » un dé commencé : il s'en va, le focus reste dans la fenêtre", async () => {
    const w = await editor();
    w.q("[data-my-dice-new]").click();
    w.type("[data-die-word]", "chat");
    w.q("[data-die-cancel]").click();
    w.q("[data-my-die-drop]").focus();
    w.q("[data-my-die-drop]").click();
    expect(w.root.querySelector("[data-my-die-started]")).toBeNull();
    expect(w.root.contains(document.activeElement)).toBe(true);
  });
  it("bibliothèque : une ressource devient l'image de la face choisie ; illisible : dit, rien n'est perdu", async () => {
    const mine = createMyDice(createMemoryLibraryFiles("dice"), { now: () => "2026-12-26", shrink: async (b) => (b.size > 1 ? { blob: b, w: 10, h: 10 } : null) });
    const from = (name: string, data: string) => ({ name, thumbnail: async () => null, image: async () => new Blob([data]) });
    const w = await editor(mine, { library: async () => [from("Volcan", "image"), from("Vide", "")] });
    w.q("[data-my-dice-new]").click();
    w.q("[data-die-face='3']").click();
    w.q("[data-die-library]").click();
    await flush();
    w.q("[data-die-shelf='Volcan']").click();
    await flush();
    expect(w.q("[data-die-face='3']").getAttribute("aria-label")).toBe("Face 3 : image Volcan");
    w.q("[data-die-library]").click();
    await flush();
    w.q("[data-die-shelf='Vide']").click();
    await flush();
    expect(w.q("[data-my-dice-note]").textContent).toContain("pas une image lisible");
    expect(w.q("[data-die-face='3']").getAttribute("aria-label")).toBe("Face 3 : image Volcan");
  });
  it("copier, supprimer, puis annuler la suppression", async () => {
    const { mine } = await myDice(["Animaux", "chat"]);
    const w = await editor(mine);
    w.q("[data-my-die-copy]").click();
    await flush();
    expect(w.names()).toEqual(["Animaux", "Animaux (copie)"]);
    w.q("[data-my-die-remove]").click();
    await flush();
    expect(w.names()).toEqual(["Animaux (copie)"]);
    w.notify.mock.calls.at(-1)![1]!();
    await flush();
    expect(w.names()).toEqual(["Animaux", "Animaux (copie)"]);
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
    render(() => <DiceWindow mount={mount} session={session} random={cycle(0)} reducedMotion={() => true} give={vi.fn(async () => null)} onPage={() => false} notify={vi.fn()} close={vi.fn()} {...extra} />);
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
