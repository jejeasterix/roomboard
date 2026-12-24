import { describe, expect, it } from "vitest";
import type { CalcResult, Calculator } from "../core/calculator";
import { CALC_KEYS, EMPTY_CALC, calcKeyOf, placedText, pressKey, type CalcKey, type CalcState } from "./calc-state";

const TABLE: Readonly<Record<string, number>> = { "12×7": 84, "84+1": 85, "5": 5 };
const calc: Calculator = {
  evaluateAt: () => ({ ok: false, error: "incomplete" }),
  evaluate(src): CalcResult {
    const v = TABLE[src];
    return v === undefined ? { ok: false, error: "incomplete" } : { ok: true, value: v };
  },
};
const ch = (char: string): CalcKey => ({ kind: "char", char });
const press = (s: CalcState, ...ks: CalcKey[]): CalcState => ks.reduce((a, k) => pressKey(a, k, calc), s);
const EQ: CalcKey = { kind: "equals" };
const ev = (key: string, mods: Partial<{ ctrlKey: boolean; metaKey: boolean; altKey: boolean }> = {}) =>
  calcKeyOf({ key, ctrlKey: false, metaKey: false, altKey: false, ...mods });

describe("pressKey", () => {
  it("touches 1 2 × 7 = : result 84, placedText \"12 × 7 = 84\" (S4)", () => {
    const s = press(EMPTY_CALC, ch("1"), ch("2"), ch("×"), ch("7"), EQ);
    expect(s.input).toBe("12×7");
    expect(s.result).toEqual({ ok: true, value: 84 });
    expect(placedText(s)).toBe("12 × 7 = 84");
  });
  it("après un résultat, + continue depuis 84 ; un chiffre repart de rien", () => {
    const done = press(EMPTY_CALC, ch("1"), ch("2"), ch("×"), ch("7"), EQ);
    const more = press(done, ch("+"));
    expect(more).toEqual({ input: "84+", result: null });
    expect(press(done, ch("5")).input).toBe("5");
  });
  it("OS5 (X1-3) : résultat négatif repris devant ^ entre parenthèses ; devant les autres signes, tel quel", () => {
    const done: CalcState = { input: "3−8", result: { ok: true, value: -5 } };
    expect(press(done, ch("^"), ch("2")).input).toBe("(−5)^2");
    expect(press(done, ch("+")).input).toBe("−5+");
    expect(press({ input: "2+3", result: { ok: true, value: 5 } }, ch("^")).input).toBe("5^");
  });
  it("back et clear", () => {
    const s = press(EMPTY_CALC, ch("1"), ch("2"), { kind: "back" });
    expect(s.input).toBe("1");
    expect(press(s, { kind: "clear" })).toEqual(EMPTY_CALC);
  });
  it("erreur : placedText null (« Poser sur la page » grisé, S4)", () => {
    const s = press(EMPTY_CALC, ch("1"), ch("+"), EQ);
    expect(s.result?.ok).toBe(false);
    expect(placedText(s)).toBeNull();
    expect(placedText(EMPTY_CALC)).toBeNull();
  });
});

describe("calcKeyOf", () => {
  it("chiffres, * / - . r, Entrée, Ctrl+Entrée, Échap, Retour arrière, Suppr ; Alt ou Ctrl+lettre : null (S5)", () => {
    expect(ev("7")).toEqual(ch("7"));
    expect(ev("*")).toEqual(ch("×"));
    expect(ev("x")).toEqual(ch("×"));
    expect(ev("/")).toEqual(ch("÷"));
    expect(ev("-")).toEqual(ch("−"));
    expect(ev(".")).toEqual(ch(","));
    expect(ev("r")).toEqual(ch("√"));
    expect(ev("R")).toEqual(ch("√"));
    expect(ev("=")).toEqual(EQ);
    expect(ev("Enter")).toEqual(EQ);
    expect(ev("Enter", { ctrlKey: true })).toEqual({ kind: "place" });
    expect(ev("Enter", { metaKey: true })).toEqual({ kind: "place" });
    expect(ev("Escape")).toEqual({ kind: "close" });
    expect(ev("Backspace")).toEqual({ kind: "back" });
    expect(ev("Delete")).toEqual({ kind: "clear" });
    expect(ev("5", { altKey: true })).toBeNull();
    expect(ev("c", { ctrlKey: true })).toBeNull();
    expect(ev("a")).toBeNull();
  });
});

describe("CALC_KEYS", () => {
  it("23 touches (liste du plan : 5 × 4 + 3), libellés sans mot interdit", () => {
    expect(CALC_KEYS).toHaveLength(23);
    const banned = ["objet", "vectoriel", "vecteur", "matriciel", "raster", "métrique", "OCR", "métadonnée", "instance", "asset", "payload", "rendu", "pixel", "LaTeX", "MathML"];
    for (const k of CALC_KEYS) {
      for (const w of banned) expect(`${k.label} ${k.name}`.toLowerCase()).not.toContain(w.toLowerCase());
      expect(k.name.length).toBeGreaterThan(0);
    }
  });
});
