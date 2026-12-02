import { describe, expect, it } from "vitest";
import { cleanEffects, effectsFromString, effectsToString } from "./image-effects";

const FULL = { filter: "sepia", amount: 40, saturation: -20, blur: 5, corners: 30, shadow: [50, 10], outline: [3, "#ff0000"] } as const;

describe("image-effects (OJ9, contrat Stockage)", () => {
  it("cleanEffects : neutres retirés, vide = absent, ordre fixe des clés", () => {
    expect(cleanEffects(FULL)).toEqual(FULL);
    expect(Object.keys(cleanEffects({ outline: [1, "#000000"], blur: 2, filter: "bw" })!)).toEqual(["filter", "blur", "outline"]);
    expect(cleanEffects({})).toBeUndefined();
    expect(cleanEffects(undefined)).toBeUndefined();
    expect(cleanEffects({ saturation: 0, blur: 0, corners: 0 })).toBeUndefined();
    expect(cleanEffects({ filter: "bw", amount: 100 })).toEqual({ filter: "bw" });
    expect(cleanEffects({ amount: 50 })).toBeUndefined();
    expect(cleanEffects({ shadow: [10, 0] })).toEqual({ shadow: [10, 0] });
  });

  it("cleanEffects : une valeur hors domaine est lue absente, les autres champs restent", () => {
    expect(cleanEffects({ filter: "neon", blur: 4 })).toEqual({ blur: 4 });
    expect(cleanEffects({ filter: "bw", amount: 0 })).toEqual({ filter: "bw" });
    expect(cleanEffects({ filter: "bw", amount: 50.5 })).toEqual({ filter: "bw" });
    expect(cleanEffects({ saturation: 101, blur: 101, corners: -1 })).toBeUndefined();
    expect(cleanEffects({ shadow: [0, 5], outline: [21, "#000000"] })).toBeUndefined();
    expect(cleanEffects({ shadow: [5, 101] })).toBeUndefined();
    expect(cleanEffects({ outline: [3, "#FF0000"] })).toBeUndefined();
    expect(cleanEffects({ outline: [3, "red"] })).toBeUndefined();
    expect(cleanEffects({ shadow: [1] })).toBeUndefined();
    expect(cleanEffects({ blur: "3", corners: Number.NaN })).toBeUndefined();
    expect(cleanEffects([1, 2])).toBeUndefined();
    expect(cleanEffects("x")).toBeUndefined();
    expect(cleanEffects(null)).toBeUndefined();
  });

  it("effectsToString : JSON canonique, deux états égaux donnent la même chaîne", () => {
    expect(effectsToString(FULL)).toBe('{"filter":"sepia","amount":40,"saturation":-20,"blur":5,"corners":30,"shadow":[50,10],"outline":[3,"#ff0000"]}');
    expect(effectsToString({ blur: 2, filter: "bw" })).toBe(effectsToString({ filter: "bw", blur: 2, amount: 100, saturation: 0 }));
    expect(effectsToString({})).toBeUndefined();
    expect(effectsToString(undefined)).toBeUndefined();
  });

  it("effectsFromString : relit la chaîne ; illisible ou hors domaine = absent, jamais d'exception", () => {
    expect(effectsFromString(effectsToString(FULL)!)).toEqual(FULL);
    expect(effectsFromString('{"blur":3,"filter":"nope"}')).toEqual({ blur: 3 });
    for (const bad of ["", "pas du json", "{", "[]", "null", "3", '"x"', "{}", '{"blur":0}']) expect(effectsFromString(bad)).toBeUndefined();
  });
});
