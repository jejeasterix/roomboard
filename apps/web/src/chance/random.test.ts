import { describe, expect, it } from "vitest";
import { cryptoSource, drawIndex, randomInt, rollDice, type RandomSource } from "./random";

/** Suite injectée ; épuisée : erreur (aucune boucle sans fin dans un test). */
const seq = (...xs: number[]): RandomSource => {
  let i = 0;
  return () => {
    if (i >= xs.length) throw new Error("suite épuisée");
    return xs[i++]!;
  };
};

describe("chance/random (DA-3)", () => {
  it("source constante au-dessus de la limite : erreur claire après 64 rejets, jamais de boucle sans fin", () => {
    let calls = 0;
    const stuck: RandomSource = () => {
      if (++calls > 1000) throw new Error("boucle sans fin");
      return 0xffffffff;
    };
    expect(() => randomInt(3, stuck)).toThrow(/64 essais/);
    expect(calls).toBe(64);
    // 63 rejets puis une valeur sous la limite : rendue telle quelle (x % n), aucun biais ajouté
    expect(randomInt(3, seq(...Array<number>(63).fill(0xffffffff), 5))).toBe(2);
  });
  it("rejette 0xFFFFFFFF pour n = 3 (au-delà de la limite floor(2^32 / 3) × 3), puis rend x % 3", () => {
    expect(randomInt(3, seq(0xffffffff, 5))).toBe(2);
  });
  it("n = 1 rend 0 ; n = 2^32 n'écarte rien", () => {
    expect(randomInt(1, seq(123))).toBe(0);
    expect(randomInt(2 ** 32, seq(0xffffffff))).toBe(0xffffffff);
  });
  it("n hors de 1..2^32 ou non entier : RangeError", () => {
    for (const n of [0, -1, 1.5, 2 ** 32 + 1, Number.NaN]) expect(() => randomInt(n, seq(0))).toThrow(RangeError);
  });
  it("rollDice : un numéro de face par dé, de 1 au nombre de faces de chacun (OT76)", () => {
    expect(rollDice([6, 6, 6], seq(0, 5, 11))).toEqual([1, 6, 6]);
    expect(rollDice([4, 20, 10], seq(3, 19, 10))).toEqual([4, 20, 1]);
  });
  it("drawIndex : un rang du réservoir", () => {
    expect(drawIndex([4, 7, 9], seq(1))).toBe(7);
    expect(() => drawIndex([], seq(0))).toThrow(RangeError);
  });
  it("cryptoSource lit getRandomValues sur un Uint32Array(1)", () => {
    const fake = { getRandomValues: <T extends ArrayBufferView | null>(a: T): T => { (a as unknown as Uint32Array)[0] = 42; return a; } };
    expect(cryptoSource(fake as Pick<Crypto, "getRandomValues">)()).toBe(42);
  });
});
