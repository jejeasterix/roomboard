import { describe, expect, it, vi } from "vitest";
import type { FullscreenPort } from "../platform/fullscreen";
import { DEFAULT_ITEM_STYLE, type ItemStyle } from "../engine/item-style";
import { createPresenter, presentKey, swipeDir, watchPresentSize, type PresentEngine } from "./present";

type Ids = readonly (readonly string[])[];
function fakeEngine(tool = "pen", inkFade: ItemStyle["inkFade"] = "off", framesByPage: Ids = [[], [], []]) {
  let t = tool;
  let style: ItemStyle = { ...DEFAULT_ITEM_STYLE, inkFade };
  let page = 0;
  const eng = {
    tool: () => t,
    setTool: vi.fn((x: string) => { t = x; }),
    nextPage: vi.fn(() => (page < 2 ? (page++, true) : false)),
    prevPage: vi.fn(() => (page > 0 ? (page--, true) : false)),
    fitPage: vi.fn(),
    slideFrames: vi.fn(() => (framesByPage[page] ?? []).map((id, k) => ({ id, rect: { x0: k * 200, y0: 0, x1: k * 200 + 100, y1: 100 }, name: null, label: `Diapo ${k + 1}`, a4: null }))),
    fitBounds: vi.fn(),
    viewUntouched: vi.fn(() => true),
    presentFrame: vi.fn(),
    itemStyle: () => style,
    adoptItemStyle: vi.fn((s: ItemStyle) => { style = s; }),
    setItemStyle: vi.fn((p: Partial<ItemStyle>) => { style = { ...style, ...p }; }),
  };
  return { eng: eng as unknown as PresentEngine & typeof eng, page: () => page, style: () => style };
}
function fakeScreen(ok = true) {
  let leave: (() => void) | null = null;
  const screen: FullscreenPort = {
    enter: vi.fn(async () => ok),
    exit: vi.fn(async () => {}),
    onLeave: (cb) => { leave = cb; return () => { leave = null; }; },
  };
  return { screen, leave: () => leave?.() };
}
const key = (k: string, mods: Partial<KeyboardEvent> = {}) =>
  ({ key: k, code: "", ctrlKey: false, metaKey: false, shiftKey: false, altKey: false, isComposing: false, repeat: false, target: null, preventDefault: vi.fn(), ...mods }) as unknown as KeyboardEvent;

describe("présentation (OH12, DA-6)", () => {
  it("entrer : outil Main, page ajustée, signalé", () => {
    const { eng } = fakeEngine("pen");
    const p = createPresenter({ screen: fakeScreen().screen, engine: () => eng, f5: false });
    const seen: boolean[] = [];
    p.onChange((on) => seen.push(on));
    p.enter();
    expect(p.active()).toBe(true);
    expect(eng.setTool).toHaveBeenLastCalledWith("hand");
    expect(eng.fitPage).toHaveBeenCalled();
    expect(seen).toEqual([true]);
  });
  it("plein écran refusé : la présentation reste active", async () => {
    const { eng } = fakeEngine();
    const p = createPresenter({ screen: fakeScreen(false).screen, engine: () => eng, f5: false });
    p.enter();
    await Promise.resolve();
    expect(p.active()).toBe(true);
  });
  it("→ ↓ Espace Pg suiv : page suivante, jamais de page ajoutée", () => {
    const { eng, page } = fakeEngine();
    const p = createPresenter({ screen: fakeScreen().screen, engine: () => eng, f5: false });
    p.enter();
    for (const k of ["ArrowRight", "ArrowDown", " ", "PageDown"]) {
      const e = key(k);
      expect(p.key(e)).toBe(true);
      expect(e.preventDefault).toHaveBeenCalled();
    }
    expect(page()).toBe(2);
    expect(eng.nextPage).toHaveBeenCalledTimes(4);
    expect("nextOrAdd" in eng).toBe(false);
  });
  it("← ↑ Pg préc : page précédente ; page ajustée à chaque page", () => {
    const { eng, page } = fakeEngine();
    const p = createPresenter({ screen: fakeScreen().screen, engine: () => eng, f5: false });
    p.enter();
    p.key(key("ArrowRight"));
    const fits = eng.fitPage.mock.calls.length;
    for (const k of ["ArrowLeft", "ArrowUp", "PageUp"]) p.key(key(k));
    expect(page()).toBe(0);
    expect(eng.fitPage.mock.calls.length).toBeGreaterThan(fits);
  });
  it("Échap : sortie, outil et encre d'avant rendus", () => {
    const { eng, style } = fakeEngine("pen", "3");
    const p = createPresenter({ screen: fakeScreen().screen, engine: () => eng, f5: false });
    p.enter();
    eng.adoptItemStyle({ ...style(), inkFade: "next" });
    expect(p.key(key("Escape"))).toBe(true);
    expect(p.active()).toBe(false);
    expect(eng.setTool).toHaveBeenLastCalledWith("pen");
    expect(style().inkFade).toBe("3");
  });
  it("sortie du plein écran par le navigateur : la présentation se quitte", () => {
    const { eng } = fakeEngine();
    const s = fakeScreen();
    const p = createPresenter({ screen: s.screen, engine: () => eng, f5: false });
    p.enter();
    s.leave();
    expect(p.active()).toBe(false);
  });
  it("K, P et Ctrl+Z restent au moteur", () => {
    const { eng } = fakeEngine();
    const p = createPresenter({ screen: fakeScreen().screen, engine: () => eng, f5: false });
    p.enter();
    expect(p.key(key("k"))).toBe(false);
    expect(p.key(key("p"))).toBe(false);
    expect(p.key(key("z", { ctrlKey: true }))).toBe(false);
  });
  it("F5 : présentation dans l'application seulement", () => {
    const { eng } = fakeEngine();
    const web = createPresenter({ screen: fakeScreen().screen, engine: () => eng, f5: false });
    expect(web.key(key("F5"))).toBe(false);
    expect(web.active()).toBe(false);
    const app = createPresenter({ screen: fakeScreen().screen, engine: () => eng, f5: true });
    expect(app.key(key("F5"))).toBe(true);
    expect(app.active()).toBe(true);
  });
  it("hors présentation, les flèches ne sont pas prises", () => {
    const { eng } = fakeEngine();
    const p = createPresenter({ screen: fakeScreen().screen, engine: () => eng, f5: true });
    expect(p.key(key("ArrowRight"))).toBe(false);
    expect(eng.nextPage).not.toHaveBeenCalled();
  });
  it("presentKey : dans un champ, rien", () => {
    expect(presentKey({ key: "ArrowRight", code: "", ctrlKey: false, metaKey: false, shiftKey: false, altKey: false, isComposing: false, target: { tagName: "INPUT", type: "text" } } as never, true, true)).toBeNull();
  });
  it("balayage : 80 px, rapport 2, 700 ms", () => {
    expect(swipeDir(-100, 10, 300)).toBe("next");
    expect(swipeDir(100, 10, 300)).toBe("prev");
    expect(swipeDir(-60, 0, 100)).toBeNull();
    expect(swipeDir(-100, 60, 300)).toBeNull();
    expect(swipeDir(-100, 0, 800)).toBeNull();
  });
  it("swipe : jamais de page ajoutée sur la dernière", () => {
    const { eng, page } = fakeEngine();
    const p = createPresenter({ screen: fakeScreen().screen, engine: () => eng, f5: false });
    p.enter();
    p.swipe("next"); p.swipe("next"); p.swipe("next");
    expect(page()).toBe(2);
  });
  it("OH45 (#33) : focus sur un instrument : flèches, Espace, Entrée, Échap lui restent, la page ne tourne pas", () => {
    const { eng } = fakeEngine();
    const p = createPresenter({ screen: fakeScreen().screen, engine: () => eng, f5: false });
    p.enter();
    const target = { closest: (sel: string) => (sel.includes("[data-instrument]") ? {} : null) };
    for (const k of ["ArrowRight", "ArrowLeft", " ", "Enter", "Escape", "Delete"]) {
      const e = key(k, { target } as unknown as Partial<KeyboardEvent>);
      expect(p.key(e), k).toBe(false);
      expect(e.preventDefault, k).not.toHaveBeenCalled();
    }
    expect(p.active()).toBe(true);
  });
  it("OH45 : focus sur un instrument : Pg suiv et Pg préc tournent quand même la page (l'instrument ne les prend pas)", () => {
    const target = { closest: (sel: string) => (sel.includes("[data-instrument]") ? {} : null) };
    const at = (k: string) => key(k, { target } as unknown as Partial<KeyboardEvent>) as unknown as Parameters<typeof presentKey>[0];
    expect(presentKey(at("PageDown"), true, false)).toBe("next");
    expect(presentKey(at("PageUp"), true, false)).toBe("prev");
    expect(presentKey(at("ArrowRight"), true, false)).toBeNull();
  });
  it("OH15 (#21) : focus dans une fenêtre du hasard : Espace, Entrée, Échap lui restent ; Pg suiv tourne la page", () => {
    const target = { closest: (sel: string) => (sel.includes("[data-class-window]") ? {} : null) };
    const at = (k: string) => key(k, { target } as unknown as Partial<KeyboardEvent>) as unknown as Parameters<typeof presentKey>[0];
    for (const k of [" ", "Enter", "Escape", "ArrowRight"]) expect(presentKey(at(k), true, false), k).toBeNull();
    expect(presentKey(at("PageDown"), true, false)).toBe("next");
  });
});

describe("OI68 présentation des cadres", () => {
  const frames: Ids = [["a", "b"], ["c"], []];
  const start = (from?: string, byPage: Ids = frames) => {
    const f = fakeEngine("pen", "off", byPage);
    const p = createPresenter({ screen: fakeScreen().screen, engine: () => f.eng, f5: false });
    p.enter(from);
    return { ...f, p };
  };
  const rect = (k: number) => ({ x0: k * 200, y0: 0, x1: k * 200 + 100, y1: 100 });
  it("OI68 enter() sur une page à cadres : fitBounds(Diapo 1), puis de nouveau après le plein écran ; shown() === id", async () => {
    const { eng, p } = start();
    expect(p.shown()).toBe("a");
    expect(eng.fitBounds).toHaveBeenLastCalledWith(rect(0));
    expect(eng.presentFrame).toHaveBeenLastCalledWith(true, "a");
    expect(eng.fitPage).not.toHaveBeenCalled();
    await Promise.resolve();
    await Promise.resolve();
    expect(eng.fitBounds).toHaveBeenCalledTimes(2);
  });
  it("OI68 enter(id de Diapo 2) : démarre sur Diapo 2", () => {
    const { eng, p } = start("b");
    expect(p.shown()).toBe("b");
    expect(eng.fitBounds).toHaveBeenLastCalledWith(rect(1));
  });
  it("OI68 enter(id inconnu) : démarre sur le premier cadre", () => {
    expect(start("zzz").p.shown()).toBe("a");
  });
  it("OI68 → : Diapo 2 ; ← : Diapo 1 ; après la dernière : nextPage puis premier cadre de la page, sinon fitPage", () => {
    const { eng, p, page } = start();
    p.key(key("ArrowRight"));
    expect(p.shown()).toBe("b");
    expect(eng.nextPage).not.toHaveBeenCalled();
    p.key(key("ArrowLeft"));
    expect(p.shown()).toBe("a");
    p.swipe("next");
    p.swipe("next");
    expect(page()).toBe(1);
    expect(p.shown()).toBe("c");
    p.key(key(" "));
    expect(page()).toBe(2);
    expect(p.shown()).toBeNull();
    expect(eng.fitPage).toHaveBeenCalled();
    expect(eng.presentFrame).toHaveBeenLastCalledWith(false, null);
  });
  it("OI68 ← depuis la première : prevPage puis son dernier cadre", () => {
    const { p, page } = start();
    p.swipe("next");
    p.swipe("next");
    expect(p.shown()).toBe("c");
    p.swipe("prev");
    expect(page()).toBe(0);
    expect(p.shown()).toBe("b");
  });
  it("OI68 dernier cadre de la dernière page : → ne bouge pas ; première page, premier cadre : ← non plus", () => {
    const { p, page } = start("a", [["a"], [], ["z"]]);
    p.swipe("prev");
    expect(p.shown()).toBe("a");
    p.swipe("next");
    p.swipe("next");
    expect(page()).toBe(2);
    expect(p.shown()).toBe("z");
    p.swipe("next");
    expect(page()).toBe(2);
    expect(p.shown()).toBe("z");
  });
  it("OI68 exit : outil et encre rendus, fitPage, presentFrame(false, null)", () => {
    const { eng, p } = start();
    p.exit();
    expect(eng.setTool).toHaveBeenLastCalledWith("pen");
    expect(eng.fitPage).toHaveBeenCalled();
    expect(eng.presentFrame).toHaveBeenLastCalledWith(false, null);
    expect(p.shown()).toBeNull();
  });
  it("OT35 : la présentation demande la page entière (fitPage(true)), la sortie rend le cadrage de l'onglet", () => {
    const { eng, p } = start(undefined, [[], [], []]);
    expect(eng.fitPage).toHaveBeenLastCalledWith(true);
    p.exit();
    expect(eng.fitPage).toHaveBeenLastCalledWith();
  });
  it("OI68 page sans cadre : comportement d'avant (fitPage)", () => {
    const { eng, p } = start(undefined, [[], [], []]);
    expect(p.shown()).toBeNull();
    expect(eng.fitPage).toHaveBeenCalled();
    expect(eng.fitBounds).not.toHaveBeenCalled();
    expect(eng.presentFrame).not.toHaveBeenCalled();
  });
});

describe("OR90 (W1-9) : onglet changé pendant la présentation", () => {
  it("la présentation se termine sur l'onglet quitté ; le nouvel onglet n'est pas touché", () => {
    const a = fakeEngine("pen");
    const b = fakeEngine("select");
    let active = a.eng;
    const p = createPresenter({ screen: fakeScreen().screen, engine: () => active, f5: false });
    p.enter();
    p.follow();
    expect(p.active()).toBe(true);
    active = b.eng;
    p.follow();
    expect(p.active()).toBe(false);
    expect(a.eng.setTool).toHaveBeenLastCalledWith("pen");
    expect(a.eng.presentFrame).toHaveBeenLastCalledWith(false, null);
    expect(b.eng.setTool).not.toHaveBeenCalled();
    expect(b.eng.presentFrame).not.toHaveBeenCalled();
  });
});

describe("OS76 : la page suit la taille réelle de la fenêtre", () => {
  const start = () => {
    const { eng } = fakeEngine();
    const p = createPresenter({ screen: fakeScreen().screen, engine: () => eng, f5: false });
    return { eng, p };
  };
  it("présentation : réajustée à chaque changement de taille, sauf zoom de l'enseignant", () => {
    const { eng, p } = start();
    p.enter();
    eng.fitPage.mockClear();
    p.resized();
    p.resized();
    expect(eng.fitPage).toHaveBeenCalledTimes(2);
    eng.viewUntouched.mockReturnValue(false);
    p.resized();
    expect(eng.fitPage).toHaveBeenCalledTimes(2);
  });
  it("sortie : la fenêtre rétrécit après coup, la page est réajustée ; plus tard, la vue reste", () => {
    vi.useFakeTimers();
    try {
      const { eng, p } = start();
      p.resized();
      expect(eng.fitPage).not.toHaveBeenCalled();
      p.enter();
      p.exit();
      eng.fitPage.mockClear();
      p.resized();
      expect(eng.fitPage).toHaveBeenCalledTimes(1);
      vi.advanceTimersByTime(2500);
      p.resized();
      expect(eng.fitPage).toHaveBeenCalledTimes(1);
    } finally {
      vi.useRealTimers();
    }
  });
  it("watchPresentSize : la présentation est prévenue après le moteur (image suivante), puis débranché", () => {
    let notify = (): void => undefined;
    const off = vi.fn();
    const frames: (() => void)[] = [];
    const win = {
      ResizeObserver: class {
        constructor(cb: () => void) { notify = cb; }
        observe(): void {}
        disconnect = off;
      },
      requestAnimationFrame: (cb: () => void) => frames.push(cb),
    };
    const resized = vi.fn();
    const stop = watchPresentSize({ resized }, {} as Element, win as never);
    notify();
    expect(resized).not.toHaveBeenCalled();
    frames.shift()!();
    expect(resized).toHaveBeenCalledTimes(1);
    stop();
    expect(off).toHaveBeenCalled();
  });
});
