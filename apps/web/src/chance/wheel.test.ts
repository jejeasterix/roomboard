import { describe, expect, it } from "vitest";
import { drawIndex, type RandomSource } from "./random";
import { leftHalf, partLabel, partTone, partUnder, stopAngle, wheelParts } from "./wheel";

const cycle = (...xs: number[]): RandomSource => { let i = 0; return () => xs[i++ % xs.length]!; };
/** Suite répétable (mulberry32), pour des milliers de tirages. */
const seeded = (seed: number): RandomSource => () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return (t ^ (t >>> 14)) >>> 0;
};

describe("roue du tirage : calcul (OH15 #13, #17 ; OT88)", () => {
  it("stopAngle met la part tirée sous le repère, toujours plus loin que l'angle de départ", () => {
    for (const [from, n, at] of [[0, 4, 0], [725, 7, 3], [10, 40, 39], [0, 1, 0]] as const) {
      const r = stopAngle(from, n, at, 5);
      expect(r).toBeGreaterThan(from);
      expect(partUnder(r, n)).toBe(at);
    }
  });
  it("partUnder : la roue tournée d'un quart de tour met la dernière de quatre parts sous le repère", () => {
    expect(partUnder(0.001, 4)).toBe(3);
    expect(partUnder(-0.001, 4)).toBe(0);
    expect(partUnder(-100, 4)).toBe(1);
    expect(partUnder(360 * 7 - 45, 4)).toBe(0);
  });
  it("partLabel coupe au-delà de 12 caractères", () => {
    expect(partLabel("Alice")).toBe("Alice");
    expect(partLabel("Marie-Charlotte Dupont")).toBe("Marie-Charl…");
  });
  it("wheelParts : 40 parts au plus, dont le nom tiré ; sous 40 : tout le réservoir", () => {
    const pool = Array.from({ length: 60 }, (_, i) => i);
    const parts = wheelParts(pool, 55, cycle(7, 3, 11));
    expect(parts).toHaveLength(40);
    expect(parts).toContain(55);
    expect(new Set(parts).size).toBe(40);
    expect(wheelParts([1, 2, 3], null, cycle(0))).toEqual([1, 2, 3]);
  });
  it.each([1, 2, 6, 24, 40, 200])("équitable, %i noms : chacun sort aussi souvent, et la roue s'arrête toujours sur le nom tiré", (n) => {
    const src = seeded(n);
    const pool = Array.from({ length: n }, (_, i) => i);
    const out = new Array<number>(n).fill(0);
    const draws = Math.min(400, 12000 / n) * n;
    const each = draws / n;
    let angle = 0;
    for (let i = 0; i < draws; i++) {
      const chosen = drawIndex(pool, src);
      const parts = wheelParts(pool, chosen, src);
      angle = stopAngle(angle % 360, parts.length, parts.indexOf(chosen), 4 + (i % 5));
      const shown = parts[partUnder(angle, parts.length)]!;
      if (shown !== chosen) throw new Error(`tirage ${i} : la roue montre ${shown}, le nom tiré est ${chosen}`);
      out[shown]!++;
    }
    // Khi deux : moyenne n - 1, écart type √(2(n - 1)) ; cinq écarts types au plus.
    const chi = out.reduce((a, c) => a + (c - each) ** 2 / each, 0);
    expect(chi).toBeLessThanOrEqual(n - 1 + 5 * Math.sqrt(2 * (n - 1)));
  });
  it("deux parts voisines n'ont jamais la même teinte, de 2 à 40 parts", () => {
    for (let n = 2; n <= 40; n++) for (let k = 0; k < n; k++) expect(partTone(k, n), `${n} parts, part ${k}`).not.toBe(partTone((k + 1) % n, n));
  });
  it("noms de la moitié gauche retournés, selon l'angle d'arrêt", () => {
    expect([0, 1, 2, 3].map((k) => leftHalf(k, 4, 0))).toEqual([false, false, true, true]);
    expect([0, 1, 2, 3].map((k) => leftHalf(k, 4, 180))).toEqual([true, true, false, false]);
  });
});
