import { describe, expect, it } from "vitest";
import type { Pt } from "../../core/shapes";
import type { KeyLike } from "../input/keys";
import { DEFAULT_POLYGON, MAX_SIDES, MIN_SIDES, framed, isoscelesRing, polygonSidesKey, regularRing, rightRing, ringOf, stepSides, type PolygonOpts } from "./polygon";

const close = (got: readonly Pt[], want: readonly Pt[]): void => {
  expect(got).toHaveLength(want.length);
  got.forEach((p, k) => {
    expect(p[0]).toBeCloseTo(want[k]![0], 6);
    expect(p[1]).toBeCloseTo(want[k]![1], 6);
  });
};
const side = (r: readonly Pt[], k: number): number => {
  const p = r[k]!;
  const q = r[(k + 1) % r.length]!;
  return Math.hypot(q[0] - p[0], q[1] - p[1]);
};
const key = (k: string, mods: Partial<KeyLike> = {}): KeyLike => ({ key: k, ctrlKey: false, metaKey: false, shiftKey: false, altKey: false, isComposing: false, target: null, ...mods });

describe("OH47 polygone : anneaux et réglage (M5, #5, #6, #8, #11)", () => {
  it("OH47 regularRing : carré sur (0, 0)→(100, 0), figure au-dessus du côté", () => {
    close(regularRing([0, 0], [100, 0], 4), [[0, 0], [100, 0], [100, -100], [0, -100]]);
  });
  it("OH47 regularRing : triangle équilatéral, troisième sommet en (50, −86,6)", () => {
    close(regularRing([0, 0], [100, 0], 3), [[0, 0], [100, 0], [50, -50 * Math.sqrt(3)]]);
  });
  it("OH47 regularRing : glissé de droite à gauche, la figure passe dessous (gauche visuelle du glisser)", () => {
    close(regularRing([100, 0], [0, 0], 4), [[100, 0], [0, 0], [0, 100], [100, 100]]);
  });
  it("OH47 regularRing : 5, 6, 8 et 12 côtés égaux au premier, premier côté oblique", () => {
    for (const n of [5, 6, 8, 12]) {
      const r = regularRing([10, 20], [70, 100], n);
      expect(r).toHaveLength(n);
      for (let k = 0; k < n; k++) expect(side(r, k)).toBeCloseTo(100, 6);
    }
  });
  it("OH47 regularRing : nombre de côtés borné à 3-12", () => {
    expect(regularRing([0, 0], [10, 0], 2)).toHaveLength(MIN_SIDES);
    expect(regularRing([0, 0], [10, 0], 40)).toHaveLength(MAX_SIDES);
  });
  it("OH47 isoscelesRing et rightRing : dans le cadre de l'appui au doigt", () => {
    close(isoscelesRing([0, 0], [100, -80]), [[0, 0], [100, 0], [50, -80]]);
    close(rightRing([0, 0], [100, -80]), [[0, 0], [100, 0], [0, -80]]);
  });
  it("OH47 ringOf et framed : triangle d'après le réglage ; à 4 côtés, carré régulier", () => {
    close(ringOf({ sides: 3, triangle: "right" }, [0, 0], [100, -80]), rightRing([0, 0], [100, -80]));
    close(ringOf({ sides: 3, triangle: "isosceles" }, [0, 0], [100, -80]), isoscelesRing([0, 0], [100, -80]));
    close(ringOf({ sides: 4, triangle: "right" }, [0, 0], [100, 0]), regularRing([0, 0], [100, 0], 4));
    expect(framed({ sides: 3, triangle: "isosceles" })).toBe(true);
    expect(framed({ sides: 4, triangle: "isosceles" })).toBe(false);
    expect(framed(DEFAULT_POLYGON)).toBe(false);
    expect(DEFAULT_POLYGON).toEqual({ sides: 3, triangle: "equilateral" });
  });
  it("OH47 stepSides : 3 à 12, même objet aux bornes", () => {
    const three: PolygonOpts = { sides: 3, triangle: "equilateral" };
    expect(stepSides(three, -1)).toBe(three);
    expect(stepSides(three, 1)).toEqual({ sides: 4, triangle: "equilateral" });
    const twelve: PolygonOpts = { sides: 12, triangle: "right" };
    expect(stepSides(twelve, 1)).toBe(twelve);
  });
  // Review Focus 4 (cadrage #11, OH46) : AZERTY (« + » avec Maj), « = » du QWERTY, Ctrl+= de l'indice laissé au texte.
  it("OH47 polygonSidesKey : + avec ou sans Maj, =, -, − ; jamais avec Ctrl, Alt, Cmd, en composition, en champ, déjà prise", () => {
    expect(polygonSidesKey(key("+"))).toBe(1);
    expect(polygonSidesKey(key("+", { shiftKey: true }))).toBe(1);
    expect(polygonSidesKey(key("="))).toBe(1);
    expect(polygonSidesKey(key("-"))).toBe(-1);
    expect(polygonSidesKey(key("−"))).toBe(-1);
    expect(polygonSidesKey(key("=", { ctrlKey: true }))).toBeNull();
    expect(polygonSidesKey(key("+", { altKey: true }))).toBeNull();
    expect(polygonSidesKey(key("+", { metaKey: true }))).toBeNull();
    expect(polygonSidesKey(key("+", { isComposing: true }))).toBeNull();
    expect(polygonSidesKey(key("+", { defaultPrevented: true }))).toBeNull();
    expect(polygonSidesKey(key("+", { target: { tagName: "INPUT" } }))).toBeNull();
    expect(polygonSidesKey(key("f"))).toBeNull();
  });
});
