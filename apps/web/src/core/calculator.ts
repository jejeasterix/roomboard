// Port du lecteur d'expressions du cœur (OH46, DA-2) : le cœur seul calcule ; l'erreur traverse la frontière en chaîne
// (`ExprError::code`), pour porter le signe inconnu sans recopier la liste des signes admis. Aucun `eval`.

export type ExprErrorCode =
  | "empty"
  | "incomplete"
  | "unclosed-paren"
  | "stray-paren"
  | "div-by-zero"
  | "negative-root"
  | "too-big"
  | "bad-power"
  | "unknown-sign"
  | "too-long";

export type CalcResult =
  | { readonly ok: true; readonly value: number }
  | { readonly ok: false; readonly error: ExprErrorCode; readonly sign?: string };

export interface Calculator {
  evaluate(src: string): CalcResult;
  /** OK16 (M15) : valeurs en `x` de chaque abscisse (NaN : impossible, une coupure) ; « f(x) = » ou « y = » facultatif. */
  evaluateAt(src: string, xs: Float64Array): CurveResult;
}

export type CurveResult =
  | { readonly ok: true; readonly values: Float64Array }
  | { readonly ok: false; readonly error: ExprErrorCode; readonly sign?: string };

/** Part du module Wasm lue par le port (`roomboard-wasm`, `evaluate_expression`). */
export interface ExprModule {
  evaluate_expression(src: string): number;
  evaluate_expression_at(src: string, xs: Float64Array): Float64Array;
}

const PLAIN: ReadonlySet<string> = new Set([
  "empty",
  "incomplete",
  "unclosed-paren",
  "stray-paren",
  "div-by-zero",
  "negative-root",
  "too-big",
  "bad-power",
  "too-long",
]);
const SIGN_PREFIX = "unknown-sign:";

/** Code d'erreur du cœur lu en résultat ; une chaîne inconnue ou une valeur qui n'est pas une chaîne est relancée. */
export function readExprError(e: unknown): Extract<CalcResult, { ok: false }> {
  if (typeof e === "string") {
    if (PLAIN.has(e)) return { ok: false, error: e as ExprErrorCode };
    if (e.startsWith(SIGN_PREFIX) && e.length > SIGN_PREFIX.length) {
      return { ok: false, error: "unknown-sign", sign: e.slice(SIGN_PREFIX.length) };
    }
  }
  throw e;
}

export function createWasmCalculator(mod: ExprModule): Calculator {
  return {
    evaluate(src) {
      try {
        return { ok: true, value: mod.evaluate_expression(src) };
      } catch (e) {
        return readExprError(e);
      }
    },
    evaluateAt(src, xs) {
      try {
        return { ok: true, values: mod.evaluate_expression_at(src, xs) };
      } catch (e) {
        return readExprError(e);
      }
    },
  };
}

const MESSAGES: Readonly<Record<Exclude<ExprErrorCode, "empty" | "unknown-sign">, string>> = {
  incomplete: "Le calcul n'est pas fini : il manque un nombre.",
  "unclosed-paren": "Il manque une parenthèse fermante.",
  "stray-paren": "Une parenthèse fermante est en trop.",
  "div-by-zero": "On ne peut pas diviser par zéro.",
  "negative-root": "Pas de racine carrée d'un nombre négatif.",
  "too-big": "Résultat trop grand pour la calculatrice.",
  "bad-power": "Puissance impossible avec ces nombres.",
  "too-long": "Calcul trop long.",
};

export function calcMessage(r: { readonly error: ExprErrorCode; readonly sign?: string }): string {
  if (r.error === "empty") return "";
  if (r.error === "unknown-sign") return `Ce signe n'est pas compris : « ${r.sign ?? ""} ».`;
  return MESSAGES[r.error];
}
