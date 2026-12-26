import { describe, expect, it } from "vitest";
import { opProblem, reckon, spokenReckoning, usableOp } from "./reckon";

const both = (values: number[], op: Parameters<typeof reckon>[1], bonus = 0) => {
  const r = reckon(values, op, bonus)!;
  return [r.question, r.answer];
};

describe("OT79 : opération entre les dés, puis bonus", () => {
  it("addition et multiplication de tous les dés, dans leur ordre", () => {
    expect(both([4, 2, 6], "+")).toEqual(["4 + 2 + 6 = ?", "4 + 2 + 6 = 12"]);
    expect(both([4, 3], "×")).toEqual(["4 × 3 = ?", "4 × 3 = 12"]);
    expect(both([2, 3, 4], "×")).toEqual(["2 × 3 × 4 = ?", "2 × 3 × 4 = 24"]);
  });
  it("le bonus vient après l'opération", () => {
    expect(both([4, 2], "+", 3)).toEqual(["4 + 2 + 3 = ?", "4 + 2 + 3 = 9"]);
    expect(both([4, 3], "×", 3)).toEqual(["4 × 3 + 3 = ?", "4 × 3 + 3 = 15"]);
    expect(both([4, 9], "−", 3)).toEqual(["9 − 4 + 3 = ?", "9 − 4 + 3 = 8"]);
    expect(both([1, 1], "+", -20)).toEqual(["1 + 1 − 20 = ?", "1 + 1 − 20 = −18"]);
  });
  it("soustraction et division : la plus grande valeur d'abord", () => {
    expect(both([3, 12], "÷")).toEqual(["12 ÷ 3 = ?", "12 ÷ 3 = 4"]);
    expect(reckon([3, 12], "÷", 0)!.order).toEqual([1, 0]);
    expect(both([5, 5], "−")).toEqual(["5 − 5 = ?", "5 − 5 = 0"]);
    expect(both([12, 3], "÷", 2)).toEqual(["12 ÷ 3 + 2 = ?", "12 ÷ 3 + 2 = 6"]);
  });
  it("division qui ne tombe pas juste : quotient et reste, sans bonus", () => {
    const r = reckon([3, 17], "÷", 4)!;
    expect([r.question, r.answer]).toEqual(["17 ÷ 3 = ?", "17 = 5 × 3 + 2"]);
    expect([r.bonus, r.bonusOff]).toEqual([0, true]);
    expect(reckon([3, 17], "÷", 0)!.bonusOff).toBe(true); // éteint aussi à zéro : on ne peut pas en choisir un
  });
  it("un seul dé : sa valeur, rien à chercher ; avec un bonus, un calcul", () => {
    expect(reckon([5], "×", 0)).toMatchObject({ question: "5", answer: "5", hidden: false });
    expect(both([5], "+", 3)).toEqual(["5 + 3 = ?", "5 + 3 = 8"]);
  });
  it("aucun dé chiffré : aucun calcul, même avec un bonus", () => expect(reckon([], "+", 5)).toBeNull());
  it("toutes les paires de 1 à 20 : le calcul écrit est juste", () => {
    for (let a = 1; a <= 20; a++)
      for (let b = 1; b <= 20; b++)
        for (const op of ["+", "−", "×", "÷"] as const) {
          const [left, right] = reckon([a, b], op, 0)!.answer.split(" = ") as [string, string];
          const value = (s: string): number => {
            const t = s.split(" ").map((x) => x.replace("−", "-"));
            const n = (i: number): number => Number(t[i]);
            if (t.length === 1) return n(0);
            if (t.length === 5) return n(0) * n(2) + n(4);
            return t[1] === "+" ? n(0) + n(2) : t[1] === "-" ? n(0) - n(2) : t[1] === "×" ? n(0) * n(2) : n(0) / n(2);
          };
          expect(value(left), `${left} = ${right}`).toBe(value(right));
        }
  });
  it("« − » et « ÷ » : deux valeurs exactement, sinon une phrase, et « + » sert à la place", () => {
    expect(opProblem("−", 2)).toBeNull();
    expect(opProblem("+", 5)).toBeNull();
    expect(opProblem("÷", 3)).toContain("exactement deux");
    expect(usableOp("÷", 3)).toBe("+");
    expect(usableOp("÷", 2)).toBe("÷");
  });
  it("lu à voix haute avec des mots", () => {
    expect(spokenReckoning("12 ÷ 3 − 5 = −1")).toBe("12 divisé par 3 moins 5 égale moins 1");
    expect(spokenReckoning("17 = 5 × 3 + 2")).toBe("17 égale 5 fois 3 plus 2");
  });
});
