import { describe, expect, it } from "vitest";
import { cleanEffects, decodeEffects, encodeEffects } from "./image-effects";

const FULL = { filter: "sepia", amount: 40, saturation: -20, blur: 5, corners: 30, shadow: [50, 10], outline: [3, "#fa5252"] } as const;

describe("image-effects (OJ9, encodage en un entier)", () => {
  it("cleanEffects : neutres retirés, vide = absent, ordre fixe des clés, amount au multiple de 5", () => {
    expect(cleanEffects(FULL)).toEqual(FULL);
    expect(Object.keys(cleanEffects({ outline: [1, "#ffffff"], blur: 2, filter: "bw" })!)).toEqual(["filter", "blur", "outline"]);
    for (const none of [{}, undefined, { saturation: 0, blur: 0, corners: 0 }, { amount: 50 }]) expect(cleanEffects(none)).toBeUndefined();
    expect(cleanEffects({ filter: "bw", amount: 100 })).toEqual({ filter: "bw" });
    expect(cleanEffects({ filter: "bw", amount: 42 })).toEqual({ filter: "bw", amount: 40 });
    expect(cleanEffects({ filter: "bw", amount: 98 })).toEqual({ filter: "bw" });
    expect(cleanEffects({ filter: "bw", amount: 1 })).toEqual({ filter: "bw", amount: 5 });
    expect(cleanEffects({ shadow: [10, 0] })).toEqual({ shadow: [10, 0] });
  });

  it("cleanEffects : une valeur hors domaine est lue absente, les autres champs restent", () => {
    expect(cleanEffects({ filter: "neon", blur: 4 })).toEqual({ blur: 4 });
    expect(cleanEffects({ filter: "bw", amount: 0 })).toEqual({ filter: "bw" });
    expect(cleanEffects({ filter: "bw", amount: 50.5 })).toEqual({ filter: "bw" });
    expect(cleanEffects({ saturation: 101, blur: 101, corners: -1 })).toBeUndefined();
    expect(cleanEffects({ shadow: [0, 5], outline: [21, "#ffffff"] })).toBeUndefined();
    expect(cleanEffects({ shadow: [5, 101] })).toBeUndefined();
    for (const c of ["#FF0000", "#ff0000", "red"]) expect(cleanEffects({ outline: [3, c] }), c).toBeUndefined();
    for (const bad of [{ shadow: [1] }, { blur: "3", corners: Number.NaN }, [1, 2], "x", null]) expect(cleanEffects(bad)).toBeUndefined();
  });

  it("encodeEffects : neutre = 0, deux états égaux donnent le même entier, entier sûr", () => {
    expect(encodeEffects(undefined)).toBe(0);
    expect(encodeEffects({})).toBe(0);
    expect(encodeEffects({ filter: "bw" })).toBe(1);
    expect(encodeEffects({ filter: "faded" })).toBe(7);
    expect(encodeEffects({ filter: "bw", amount: 95 })).toBe(1 + 8);
    expect(encodeEffects({ saturation: -100 })).toBe(200 * 160);
    expect(encodeEffects({ blur: 2, filter: "bw" })).toBe(encodeEffects({ filter: "bw", blur: 2, amount: 100, saturation: 0 }));
    const max = encodeEffects({ filter: "faded", amount: 5, saturation: -100, blur: 100, corners: 100, shadow: [100, 100], outline: [20, PALETTE_LAST] });
    expect(Number.isSafeInteger(max)).toBe(true);
    expect(max).toBeLessThan(2 ** 53);
    expect(8 * 20 * 201 * 101 ** 4 * 21 * 75).toBeLessThan(2 ** 53);
    expect(decodeEffects(max)).toEqual({ filter: "faded", amount: 5, saturation: -100, blur: 100, corners: 100, shadow: [100, 100], outline: [20, PALETTE_LAST] });
  });

  it("decodeEffects : relit ; aller-retour ; illisible ou hors domaine = absent, jamais d'exception", () => {
    expect(decodeEffects(encodeEffects(FULL))).toEqual(FULL);
    for (const e of [{ filter: "warm" }, { saturation: 100 }, { saturation: -1 }, { outline: [1, "#ffffff"] }, { shadow: [1, 0] }, { corners: 1 }] as const) {
      expect(decodeEffects(encodeEffects(e)), JSON.stringify(e)).toEqual(e);
    }
    const bad: unknown[] = [0, -1, 1.5, 2 ** 53, Number.NaN, "3", null, undefined, {}, 8 /* filtre 0, chiffre d'intensité 1 */, 8 * 20 * 201 * 101 ** 4 * 21 * 75];
    for (const n of bad) expect(decodeEffects(n), String(n)).toBeUndefined();
  });
});

const PALETTE_LAST = "#846358";
