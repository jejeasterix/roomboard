// @vitest-environment happy-dom
// T9 (relecture OH12) : sortie par `setItemStyle` (I2), F5 par la demande d'entrée de l'App (I3, #34) et pris pendant la
// présentation (M3), Espace laissé au bouton focalisé (M6).
import { describe, expect, it, vi } from "vitest";
import type { KeyLike } from "../engine/input/keys";
import type { FullscreenPort } from "../platform/fullscreen";
import { DEFAULT_ITEM_STYLE, type ItemStyle } from "../engine/item-style";
import { createPresenter, KEEPS_OWN_KEYS, presentKey, type PresentEngine } from "./present";

function engineSpy(inkFade: ItemStyle["inkFade"] = "off") {
  let t = "pen";
  let style: ItemStyle = { ...DEFAULT_ITEM_STYLE, inkFade };
  return {
    tool: () => t,
    setTool: vi.fn((x: string) => { t = x; }),
    nextPage: vi.fn(() => true),
    prevPage: vi.fn(() => true),
    fitPage: vi.fn(),
    slideFrames: vi.fn(() => []),
    fitBounds: vi.fn(),
    presentFrame: vi.fn(),
    itemStyle: () => style,
    setItemStyle: vi.fn((p: Partial<ItemStyle>) => { style = { ...style, ...p }; }),
    adoptItemStyle: vi.fn((s: ItemStyle) => { style = s; }),
  };
}
const screen = (): FullscreenPort => ({ enter: vi.fn(async () => {}), exit: vi.fn(async () => {}), onLeave: () => () => {} }) as unknown as FullscreenPort;
const key = (k: string, target: EventTarget | null = null) =>
  ({ key: k, target, ctrlKey: false, metaKey: false, altKey: false, shiftKey: false, isComposing: false, repeat: false, preventDefault: vi.fn() }) as unknown as KeyboardEvent;

describe("présentation — corrections de la relecture (T9)", () => {
  it("I2 : la sortie rend inkFade par setItemStyle (prévient l'appareil), pas par adoptItemStyle", () => {
    const e = engineSpy("10");
    const p = createPresenter({ screen: screen(), engine: () => e as unknown as PresentEngine, f5: false });
    p.enter();
    e.setItemStyle({ inkFade: "30" });
    e.setItemStyle.mockClear();
    p.exit();
    expect(e.setItemStyle).toHaveBeenCalledWith({ inkFade: "10" });
    expect(e.adoptItemStyle).not.toHaveBeenCalled();
    expect(e.itemStyle().inkFade).toBe("10");
  });

  it("I3 : F5 passe par la demande d'entrée de l'App (leaveEditor), jamais par enter() direct", () => {
    const e = engineSpy();
    const request = vi.fn();
    const p = createPresenter({ screen: screen(), engine: () => e as unknown as PresentEngine, f5: true, request });
    const ev = key("F5");
    expect(p.key(ev)).toBe(true);
    expect(request).toHaveBeenCalledTimes(1);
    expect(p.active()).toBe(false);
    expect(e.setTool).not.toHaveBeenCalled();
  });

  it("M3 : F5 pendant la présentation est pris (sans effet) pour ne pas recharger", () => {
    const e = engineSpy();
    const request = vi.fn();
    const p = createPresenter({ screen: screen(), engine: () => e as unknown as PresentEngine, f5: true, request });
    p.enter();
    e.setTool.mockClear();
    const ev = key("F5");
    expect(p.key(ev)).toBe(true);
    expect(ev.preventDefault).toHaveBeenCalled();
    expect(request).not.toHaveBeenCalled();
    expect(p.active()).toBe(true);
    expect(e.setTool).not.toHaveBeenCalled();
    expect(e.nextPage).not.toHaveBeenCalled();
  });

  it("M3 : dans le navigateur (f5 faux), F5 reste au navigateur, présentation ou non", () => {
    expect(presentKey(key("F5") as never, false, false)).toBeNull();
    expect(presentKey(key("F5") as never, true, false)).toBeNull();
  });

  it("M6 : Espace sur un bouton focalisé l'active (laissé passer), ailleurs page suivante", () => {
    const button = document.createElement("button");
    document.body.append(button);
    const icon = document.createElement("span");
    button.append(icon);
    expect(presentKey(key(" ", button) as never, true, false)).toBeNull();
    expect(presentKey(key(" ", icon) as never, true, false)).toBeNull();
    expect(presentKey(key(" ", document.body) as never, true, false)).toBe("next");
    expect(presentKey(key("ArrowRight", button) as never, true, false)).toBe("next");
  });
  it("OH14 (#13) : fenêtre du temps : ses touches lui restent, Pg suiv tourne la page", () => {
    const w = document.createElement("div");
    w.setAttribute("data-time-window", "");
    const inner = document.createElement("p");
    w.append(inner);
    document.body.append(w);
    try {
      for (const k of [" ", "ArrowRight", "ArrowLeft", "ArrowDown", "Escape", "Enter"]) expect(presentKey(key(k, inner) as unknown as KeyLike, true, false), k).toBeNull();
      expect(presentKey(key("PageDown", inner) as unknown as KeyLike, true, false)).toBe("next");
      expect(presentKey(key("PageUp", inner) as unknown as KeyLike, true, false)).toBe("prev");
      expect(presentKey(key("ArrowRight", document.body) as unknown as KeyLike, true, false)).toBe("next");
      expect(KEEPS_OWN_KEYS).toBe("[data-instrument], [data-class-window], [data-wheel-board], [data-time-window], [data-record], [data-photo]"); // OT88 : + la grande roue du tirage ; OH17 : + la Photo (dernière : essai PhotoLayer) ; OJ61 : + la barre d'enregistrement (Espace y met en pause)
    } finally {
      w.remove();
    }
  });
  it("OH13 (#19) : outil de la couche focalisé : Échap et flèches lui restent ; Pg suiv tourne la page", () => {
    const ctl = document.createElement("div");
    ctl.setAttribute("data-cover-ctl", "");
    document.body.append(ctl);
    const k = (key: string) => ({ key, code: "", ctrlKey: false, metaKey: false, shiftKey: false, altKey: false, isComposing: false, target: ctl });
    expect(presentKey(k("Escape"), true, false)).toBeNull();
    expect(presentKey(k("ArrowRight"), true, false)).toBeNull();
    expect(presentKey(k("PageDown"), true, false)).toBe("next");
    ctl.remove();
  });
});
