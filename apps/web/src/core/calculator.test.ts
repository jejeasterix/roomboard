import { describe, expect, it } from "vitest";
import { calcMessage, createWasmCalculator, readExprError, type ExprModule } from "./calculator";

describe("calculator (port du lecteur d'expressions)", () => {
  it("readExprError lit les dix codes et le signe", () => {
    const codes = [
      "empty",
      "incomplete",
      "unclosed-paren",
      "stray-paren",
      "div-by-zero",
      "negative-root",
      "too-big",
      "bad-power",
      "too-long",
    ] as const;
    for (const c of codes) expect(readExprError(c)).toEqual({ ok: false, error: c });
    expect(readExprError("unknown-sign:x")).toEqual({ ok: false, error: "unknown-sign", sign: "x" });
    expect(() => readExprError("inconnu")).toThrow();
    expect(() => readExprError(42)).toThrow();
  });

  it("calcMessage : messages mot pour mot", () => {
    expect(calcMessage({ error: "empty" })).toBe("");
    expect(calcMessage({ error: "incomplete" })).toBe("Le calcul n'est pas fini : il manque un nombre.");
    expect(calcMessage({ error: "unclosed-paren" })).toBe("Il manque une parenthèse fermante.");
    expect(calcMessage({ error: "stray-paren" })).toBe("Une parenthèse fermante est en trop.");
    expect(calcMessage({ error: "div-by-zero" })).toBe("On ne peut pas diviser par zéro.");
    expect(calcMessage({ error: "negative-root" })).toBe("Pas de racine carrée d'un nombre négatif.");
    expect(calcMessage({ error: "too-big" })).toBe("Résultat trop grand pour la calculatrice.");
    expect(calcMessage({ error: "bad-power" })).toBe("Puissance impossible avec ces nombres.");
    expect(calcMessage({ error: "unknown-sign", sign: "x" })).toBe("Ce signe n'est pas compris : « x ».");
    expect(calcMessage({ error: "too-long" })).toBe("Calcul trop long.");
  });

  it("createWasmCalculator sur un faux module qui lance \"div-by-zero\"", () => {
    const bad: ExprModule = {
      evaluate_expression: () => {
        throw "div-by-zero";
      },
      evaluate_expression_at: () => {
        throw "incomplete";
      },
    };
    expect(createWasmCalculator(bad).evaluate("1/0")).toEqual({ ok: false, error: "div-by-zero" });
    expect(createWasmCalculator(bad).evaluateAt("2x +", new Float64Array(1))).toEqual({ ok: false, error: "incomplete" });
    const good: ExprModule = { evaluate_expression: () => 20, evaluate_expression_at: (_s, xs) => xs };
    expect(createWasmCalculator(good).evaluate("(2+3)*4")).toEqual({ ok: true, value: 20 });
  });
});
