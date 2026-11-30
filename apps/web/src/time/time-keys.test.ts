// @vitest-environment happy-dom
import { describe, expect, it } from "vitest";
import type { KeyLike } from "../engine/input/keys";
import { controlTakes, timeKey } from "./time-keys";

const k = (key: string, over: Partial<KeyLike> = {}): KeyLike => ({ key, ctrlKey: false, metaKey: false, shiftKey: false, altKey: false, isComposing: false, target: null, ...over });
describe("touches de la fenêtre du temps (OH14, DA-4, #12)", () => {
  it("minuteur : chiffres, Retour arrière, + = - −, Entrée, Espace, R", () => {
    expect(timeKey(k("7"), "timer", false)).toEqual({ type: "digit", d: 7 });
    expect(timeKey(k("Backspace"), "timer", false)).toEqual({ type: "erase" });
    for (const p of ["+", "="]) expect(timeKey(k(p), "timer", false)).toEqual({ type: "step", by: 1 });
    for (const m of ["-", "−"]) expect(timeKey(k(m), "timer", false)).toEqual({ type: "step", by: -1 });
    expect(timeKey(k("Enter"), "timer", false)).toEqual({ type: "start" });
    expect(timeKey(k(" "), "timer", false)).toEqual({ type: "toggle" });
    expect(timeKey(k("r"), "timer", false)).toEqual({ type: "reset" });
    expect(timeKey(k("R", { shiftKey: true }), "timer", false)).toEqual({ type: "reset" });
  });
  it("chiffre d'une rangée sans Maj (clavier français : « & » sur la touche 1) et pavé numérique : la touche compte", () => {
    expect(timeKey(k("&", { code: "Digit1" }), "timer", false)).toEqual({ type: "digit", d: 1 });
    expect(timeKey(k("1", { code: "Numpad1" }), "timer", false)).toEqual({ type: "digit", d: 1 });
    expect(timeKey(k("-", { code: "Digit6" }), "timer", false)).toEqual({ type: "step", by: -1 });
  });
  it("chronomètre : Espace, T, R", () => {
    expect(timeKey(k(" "), "stopwatch", false)).toEqual({ type: "watch-toggle" });
    expect(timeKey(k("t"), "stopwatch", false)).toEqual({ type: "lap" });
    expect(timeKey(k("r"), "stopwatch", false)).toEqual({ type: "watch-reset" });
    expect(timeKey(k("5"), "stopwatch", false)).toBe("swallow");
  });
  it("horloge : → et ↑ +5 min, ← et ↓ −5 min, H", () => {
    for (const a of ["ArrowRight", "ArrowUp"]) expect(timeKey(k(a), "clock", false)).toEqual({ type: "clock-step", by: 5 });
    for (const a of ["ArrowLeft", "ArrowDown"]) expect(timeKey(k(a), "clock", false)).toEqual({ type: "clock-step", by: -5 });
    expect(timeKey(k("h"), "clock", false)).toEqual({ type: "clock-random" });
  });
  it("Échap : rendre la main à la page", () => {
    for (const tab of ["timer", "stopwatch", "clock"] as const) expect(timeKey(k("Escape"), tab, false)).toBe("leave");
  });
  it("Tab, Pg préc, Pg suiv, ?, F1 à F12 remontent", () => {
    for (const key of ["Tab", "PageUp", "PageDown", "?", "F1", "F5", "F12"]) expect(timeKey(k(key), "timer", false), key).toBeNull();
  });
  it("Ctrl, ⌘, Alt : remontent (Ctrl+Z, Ctrl+S, Ctrl+Maj+O)", () => {
    expect(timeKey(k("z", { ctrlKey: true }), "timer", false)).toBeNull();
    expect(timeKey(k("s", { metaKey: true }), "timer", false)).toBeNull();
    expect(timeKey(k("r", { altKey: true }), "timer", false)).toBeNull();
  });
  it("toute autre touche sans Ctrl, ⌘ ni Alt est arrêtée sans action : la page ne la reçoit pas", () => {
    for (const key of ["p", "J", "Delete", "ArrowLeft", "Home", "Backspace"]) expect(timeKey(k(key), "stopwatch", false), key).toBe("swallow");
    expect(timeKey(k("ArrowRight"), "timer", false)).toBe("swallow");
    expect(timeKey(k("t"), "timer", false)).toBe("swallow");
  });
  it("sur un contrôle : Espace, Entrée et les flèches lui restent, arrêtés quand même", () => {
    for (const key of [" ", "Enter", "ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"]) expect(timeKey(k(key), "clock", true), key).toBe("swallow");
    expect(timeKey(k("r"), "timer", true)).toEqual({ type: "reset" });
  });
  it("controlTakes : bouton, segment et case gardent leurs touches ; Entrée sur une case revient au minuteur (S2)", () => {
    const button = document.createElement("button");
    const box = Object.assign(document.createElement("input"), { type: "checkbox" });
    const seg = document.createElement("div");
    seg.setAttribute("role", "radio");
    expect(controlTakes(" ", button)).toBe(true);
    expect(controlTakes("Enter", button)).toBe(true);
    expect(controlTakes("ArrowRight", seg)).toBe(true);
    expect(controlTakes(" ", box)).toBe(true);
    expect(controlTakes("Enter", box)).toBe(false);
    expect(controlTakes("r", button)).toBe(false);
    expect(controlTakes(" ", document.createElement("p"))).toBe(false);
  });
});
