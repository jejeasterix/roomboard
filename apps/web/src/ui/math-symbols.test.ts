import { describe, expect, it } from "vitest";
import { IDLE_KEYS, isSymbolsKey, MATH_SYMBOLS, symbolsKey, visibleArea, type SymbolsKeys } from "./math-symbols";

const ctrl = (key: string, o: { code?: string; altKey?: boolean } = {}) => ({ key, ctrlKey: true, ...o });
const press = (s: SymbolsKeys, ...keys: string[]): ReturnType<typeof symbolsKey> => {
  let r: ReturnType<typeof symbolsKey> = { state: s, insert: null, taken: false };
  for (const k of keys) r = symbolsKey(r.state, { key: k });
  return r;
};
const ARMED: SymbolsKeys = { armed: true, active: -1 };

describe("OH46 (M2) : rangée de symboles, logique pure", () => {
  it("16 symboles, ordre et libellés", () => {
    expect(MATH_SYMBOLS.map((s) => s.char).join("")).toBe("×÷−±≤≥≠≈π√°∠∥⊥∞€");
    expect(MATH_SYMBOLS.map((s) => s.label)).toEqual([
      "Multiplié par", "Divisé par", "Moins", "Plus ou moins", "Inférieur ou égal", "Supérieur ou égal", "Différent de", "Environ égal",
      "Pi", "Racine carrée", "Degré", "Angle", "Parallèle à", "Perpendiculaire à", "Infini", "Euro",
    ]);
  });

  it("Ctrl+. arme et désarme ; désarmée rien n'est pris", () => {
    const on = symbolsKey(IDLE_KEYS, ctrl("."));
    expect(on).toEqual({ state: { armed: true, active: -1 }, insert: null, taken: true });
    const off = symbolsKey({ armed: true, active: 4 }, ctrl("."));
    expect(off).toEqual({ state: { armed: false, active: -1 }, insert: null, taken: true });
    for (const key of ["ArrowRight", "ArrowLeft", "Home", "End", "Enter", "Escape", "a"]) {
      expect(symbolsKey(IDLE_KEYS, { key })).toEqual({ state: IDLE_KEYS, insert: null, taken: false });
    }
  });

  it("→ → Entrée insère ÷ (S3)", () => {
    const r = press(symbolsKey(IDLE_KEYS, ctrl(".")).state, "ArrowRight", "ArrowRight", "Enter");
    expect(r.insert).toBe("÷");
    expect(r.taken).toBe(true);
    // Revue finale : Entrée insère puis désarme la rangée ; le curseur retrouve flèches et Entrée, Ctrl+. réarme.
    expect(r.state).toEqual({ armed: false, active: -1 });
    expect(symbolsKey(r.state, { key: "Enter" })).toEqual({ state: IDLE_KEYS, insert: null, taken: false });
    expect(symbolsKey(r.state, { key: "ArrowRight" }).taken).toBe(false);
    // Revue : Entrée sans touche active n'est pas prise, la zone passe à la ligne.
    expect(symbolsKey(ARMED, { key: "Enter" })).toEqual({ state: ARMED, insert: null, taken: false });
    // Une autre touche n'est pas prise : la frappe continue.
    expect(symbolsKey({ armed: true, active: 2 }, { key: "a" })).toEqual({ state: { armed: true, active: 2 }, insert: null, taken: false });
  });

  it("Début, Fin, bornes sans bouclage", () => {
    expect(press(ARMED, "Home").state.active).toBe(0);
    expect(press(ARMED, "ArrowLeft").state.active).toBe(0);
    expect(press(ARMED, "Home", "ArrowLeft").state.active).toBe(0);
    expect(press(ARMED, "End").state.active).toBe(15);
    expect(press(ARMED, "End", "ArrowRight").state.active).toBe(15);
    expect(press(ARMED, "End", "ArrowLeft").state.active).toBe(14);
    expect(press(ARMED, "End").taken).toBe(true);
  });

  it("Échap désarme (Review Focus 3)", () => {
    expect(symbolsKey({ armed: true, active: 3 }, { key: "Escape" })).toEqual({ state: IDLE_KEYS, insert: null, taken: true });
  });

  it("isSymbolsKey refuse Alt et l'absence de Ctrl", () => {
    expect(isSymbolsKey(ctrl("."))).toBe(true);
    expect(isSymbolsKey({ key: ".", metaKey: true })).toBe(true);
    expect(isSymbolsKey(ctrl("Dead", { code: "Period" }))).toBe(true);
    expect(isSymbolsKey(ctrl(";", { code: "Period" }))).toBe(false);
    expect(isSymbolsKey(ctrl(".", { altKey: true }))).toBe(false);
    expect(isSymbolsKey({ key: "." })).toBe(false);
    expect(isSymbolsKey({ key: "Dead", code: "Period" })).toBe(false);
  });

  it("visibleArea : clavier simulé de 360 px", () => {
    const m = { top: 50, width: 820, height: 1130 };
    expect(visibleArea(m, { offsetTop: 0, height: 820 })).toEqual({ oy: 0, area: { w: 820, h: 770 } });
    expect(visibleArea(m, null)).toEqual({ oy: 0, area: { w: 820, h: 1130 } });
    // Partie visible descendue (page défilée sous le clavier) : translation de offsetTop − top.
    expect(visibleArea({ top: 0, width: 820, height: 1130 }, { offsetTop: 300, height: 400 })).toEqual({ oy: 300, area: { w: 820, h: 400 } });
  });
});
