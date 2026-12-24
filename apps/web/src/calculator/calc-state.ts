// Saisie de la calculatrice (OH46, DA-5) : état, touches et lecture du clavier, sans DOM. Le calcul est celui du cœur.
import type { CalcResult, Calculator } from "../core/calculator";
import { displayExpr, formatNumber, reusable } from "./format";

export interface CalcState {
  readonly input: string;
  readonly result: CalcResult | null;
}
export const EMPTY_CALC: CalcState = { input: "", result: null };

export type CalcKey =
  | { readonly kind: "char"; readonly char: string }
  | { readonly kind: "back" }
  | { readonly kind: "clear" }
  | { readonly kind: "equals" };
export type CalcCommand = CalcKey | { readonly kind: "place" } | { readonly kind: "close" };

const CONTINUING = "+−×÷^%";

export function pressKey(s: CalcState, k: CalcKey, calc: Calculator): CalcState {
  switch (k.kind) {
    case "clear":
      return EMPTY_CALC;
    case "equals":
      return { input: s.input, result: calc.evaluate(s.input) };
    case "back":
      return { input: Array.from(s.input).slice(0, -1).join(""), result: null };
    case "char": {
      if (s.result?.ok) {
        const start = CONTINUING.includes(k.char) ? (reusable(s.result.value) ?? "") : "";
        // OS5 (X1-3) : la puissance passe avant le moins : « −5 » repris devant ^ s'écrit « (−5) ».
        return { input: (k.char === "^" && start.startsWith("−") ? `(${start})` : start) + k.char, result: null };
      }
      return { input: s.input + k.char, result: null };
    }
  }
}

/** Texte posé sur la page (« 12 × 7 = 84 ») ; null tant qu'il n'y a pas de résultat juste. */
export function placedText(s: CalcState): string | null {
  return s.result?.ok ? `${displayExpr(s.input)} = ${formatNumber(s.result.value)}` : null;
}

const CHAR_OF: Readonly<Record<string, string>> = {
  "+": "+", "-": "−", "*": "×", x: "×", "/": "÷", "^": "^", "%": "%", "(": "(", ")": ")", ",": ",", ".": ",",
  r: "√", R: "√", "×": "×", "÷": "÷", "−": "−", "√": "√",
};

export function calcKeyOf(e: {
  readonly key: string;
  readonly ctrlKey: boolean;
  readonly metaKey: boolean;
  readonly altKey: boolean;
}): CalcCommand | null {
  if (e.key === "Escape") return { kind: "close" };
  if (e.key === "Enter") {
    if (e.ctrlKey || e.metaKey) return { kind: "place" };
    return e.altKey ? null : { kind: "equals" };
  }
  if (e.ctrlKey || e.metaKey || e.altKey) return null;
  if (e.key === "=") return { kind: "equals" };
  if (e.key === "Backspace") return { kind: "back" };
  if (e.key === "Delete") return { kind: "clear" };
  if (/^[0-9]$/.test(e.key)) return { kind: "char", char: e.key };
  const c = CHAR_OF[e.key];
  return c === undefined ? null : { kind: "char", char: c };
}

const ch = (char: string, name: string) => ({ key: { kind: "char", char } as CalcKey, label: char, name });
export const CALC_KEYS: readonly { readonly key: CalcKey; readonly label: string; readonly name: string }[] = [
  { key: { kind: "clear" }, label: "C", name: "Tout effacer" },
  { key: { kind: "back" }, label: "⌫", name: "Effacer le dernier" },
  ch("(", "Parenthèse ouvrante"),
  ch(")", "Parenthèse fermante"),
  ch("√", "Racine carrée"),
  ch("^", "Puissance"),
  ch("%", "Pour cent"),
  ch("÷", "Divisé par"),
  ch("7", "7"), ch("8", "8"), ch("9", "9"),
  ch("×", "Multiplié par"),
  ch("4", "4"), ch("5", "5"), ch("6", "6"),
  ch("−", "Moins"),
  ch("1", "1"), ch("2", "2"), ch("3", "3"),
  ch("+", "Plus"),
  ch("0", "0"),
  ch(",", "Virgule"),
  { key: { kind: "equals" }, label: "=", name: "Égal" },
];
