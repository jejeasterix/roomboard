import { describe, expect, it } from "vitest";
import { OPEN_COLOR } from "../ui/open-color";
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

describe("image-effects (OJ9) : palette du contour", () => {
  it("la liste aplatie des 75 couleurs est figée, dans l'ordre", () => {
    const PALETTE_FIGEE = ["#ffffff", "#f1f3f5", "#adb5bd", "#495057", "#1e1e1e", "#f8f9fa", "#e9ecef", "#ced4da", "#868e96", "#343a40", "#fff5f5", "#ffc9c9", "#ff8787", "#fa5252", "#e03131", "#fff0f6", "#fcc2d7", "#f783ac", "#e64980", "#c2255c", "#f8f0fc", "#eebefa", "#da77f2", "#be4bdb", "#9c36b5", "#f3f0ff", "#d0bfff", "#9775fa", "#7950f2", "#6741d9", "#edf2ff", "#bac8ff", "#748ffc", "#4c6ef5", "#3b5bdb", "#e7f5ff", "#a5d8ff", "#4dabf7", "#228be6", "#1971c2", "#e3fafc", "#99e9f2", "#3bc9db", "#15aabf", "#0c8599", "#e6fcf5", "#96f2d7", "#38d9a9", "#12b886", "#099268", "#ebfbee", "#b2f2bb", "#69db7c", "#40c057", "#2f9e44", "#f4fce3", "#d8f5a2", "#a9e34b", "#82c91e", "#66a80f", "#fff9db", "#ffec99", "#ffd43b", "#fab005", "#f08c00", "#fff4e6", "#ffd8a8", "#ffa94d", "#fd7e14", "#e8590c", "#f8f1ee", "#eaddd7", "#d2bab0", "#a18072", "#846358"];
    expect(
      OPEN_COLOR.flat(),
      "l'index de couleur du contour est son rang dans la palette : changer l'ordre ou le contenu de OPEN_COLOR recolorerait les contours des fichiers enregistrés",
    ).toEqual(PALETTE_FIGEE);
    expect(PALETTE_FIGEE).toHaveLength(75);
  });
});
