import { describe, expect, it } from "vitest";
import type { ImageEffects, ImageFilter } from "./api";
import { applyColorEffects, applyPixelEffects, blurPixels, colorMatrixOf, effectsRadius } from "./image-effects";

const one = (e: ImageEffects, r: number, g: number, b: number, a = 255): number[] => {
  const px = new Uint8Array([r, g, b, a]);
  applyColorEffects(px, e);
  return [...px];
};
const near = (got: number[], want: number[], tol = 1): void => {
  expect(got).toHaveLength(want.length);
  got.forEach((v, i) => expect(Math.abs(v - want[i]!), `canal ${i} : ${got.join(",")} attendu ${want.join(",")}`).toBeLessThanOrEqual(tol));
};

describe("effets d'image : couleur (OJ9)", () => {
  const cases: [ImageFilter, number[]][] = [
    ["bw", [118, 118, 118, 255]],
    ["sepia", [165, 147, 114, 255]],
    ["warm", [222, 100, 40, 255]],
    ["cool", [178, 100, 60, 255]],
    ["vivid", [252, 87, 5, 255]],
    ["soft", [190, 114, 75, 255]],
    ["faded", [182, 117, 85, 255]],
  ];
  for (const [filter, want] of cases) {
    it(`filtre ${filter} : (200, 100, 50) donne la couleur attendue`, () => near(one({ filter }, 200, 100, 50), want));
  }
  it("intensité 0 : identité (pas de matrice)", () => {
    for (const [filter] of cases) {
      expect(colorMatrixOf({ filter, amount: 0 })).toBeNull();
      expect(one({ filter, amount: 0 }, 200, 100, 50)).toEqual([200, 100, 50, 255]);
    }
  });
  it("intensité 50 : à mi-chemin entre l'original et le filtre complet", () => {
    near(one({ filter: "sepia", amount: 50 }, 200, 100, 50), [(200 + 165) / 2, (100 + 147) / 2, (50 + 114) / 2, 255].map(Math.round));
  });
  it("aucun effet de couleur : pas de matrice, pixels intacts", () => {
    expect(colorMatrixOf({})).toBeNull();
    expect(colorMatrixOf({ corners: 10, blur: 5 })).toBeNull();
    expect(one({ corners: 10 }, 7, 8, 9, 10)).toEqual([7, 8, 9, 10]);
  });
  it("saturation -100 : niveaux de gris ; +100 : plus saturé ; l'alpha ne bouge jamais", () => {
    near(one({ saturation: -100 }, 200, 100, 50, 77), [118, 118, 118, 77]);
    const [r, g, b, a] = one({ saturation: 100 }, 200, 100, 50, 77);
    expect(a).toBe(77);
    expect(r! - b!).toBeGreaterThan(150);
    expect(g).toBeLessThan(100);
  });
  it("saturation composée avec un filtre (une seule matrice)", () => {
    near(one({ filter: "sepia", saturation: -100 }, 200, 100, 50), [147, 147, 147, 255], 2);
  });
  it("valeurs bornées à 0..255", () => {
    const [r, , b] = one({ filter: "vivid", saturation: 100 }, 250, 100, 5);
    expect(r).toBe(255);
    expect(b).toBe(0);
  });
});

const grid = (w: number, h: number, fill: (x: number, y: number) => [number, number, number, number]): Uint8Array => {
  const px = new Uint8Array(w * h * 4);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) px.set(fill(x, y), (y * w + x) * 4);
  return px;
};
const at = (px: Uint8Array, w: number, x: number, y: number): number[] => [...px.subarray((y * w + x) * 4, (y * w + x) * 4 + 4)];

describe("effets d'image : flou (OJ9)", () => {
  const W = 41;
  const dot = (): Uint8Array => grid(W, W, (x, y) => (x === 20 && y === 20 ? [255, 255, 255, 255] : [0, 0, 0, 0]));

  it("rayon 0 : pixels intacts", () => {
    const px = dot();
    const copy = px.slice();
    blurPixels(px, W, W, 0);
    expect(px).toEqual(copy);
  });
  it("un point isolé s'étale symétriquement (gauche/droite, haut/bas, diagonale)", () => {
    const px = dot();
    blurPixels(px, W, W, 6);
    expect(at(px, W, 20, 20)[3]).toBeLessThan(255);
    expect(at(px, W, 23, 20)[3]).toBeGreaterThan(0);
    for (let d = 1; d <= 8; d++) {
      const a = at(px, W, 20 + d, 20)[3];
      expect(at(px, W, 20 - d, 20)[3]).toBe(a);
      expect(at(px, W, 20, 20 + d)[3]).toBe(a);
      expect(at(px, W, 20, 20 - d)[3]).toBe(a);
    }
    expect(at(px, W, 23, 22)[3]).toBe(at(px, W, 22, 23)[3]);
  });
  it("somme de l'alpha conservée à l'arrondi près", () => {
    const px = dot();
    blurPixels(px, W, W, 6);
    let sum = 0;
    let touched = 0;
    for (let i = 3; i < px.length; i += 4) {
      sum += px[i]!;
      if (px[i]! > 0) touched++;
    }
    expect(touched).toBeGreaterThan(20);
    expect(Math.abs(sum - 255)).toBeLessThanOrEqual(0.5 * touched);
  });
  it("l'alpha transparent ne bave pas sa couleur : un rouge opaque contre un vert transparent reste rouge", () => {
    const w = 40;
    const px = grid(w, 8, (x) => (x < 20 ? [255, 0, 0, 255] : [0, 255, 0, 0]));
    blurPixels(px, w, 8, 6);
    for (let x = 14; x < 26; x++) {
      const [r, g, , a] = at(px, w, x, 4);
      if (a! > 8) {
        expect(r!).toBeGreaterThanOrEqual(250);
        expect(g!).toBeLessThanOrEqual(5);
      }
    }
    expect(at(px, w, 20, 4)[3]).toBeGreaterThan(40);
    expect(at(px, w, 20, 4)[3]).toBeLessThan(215);
  });
  it("rayon proportionnel à la taille : même rendu relatif à deux résolutions", () => {
    const step = (n: number): Uint8Array => {
      const px = grid(n, 8, (x) => (x < n / 2 ? [0, 0, 0, 255] : [255, 255, 255, 255]));
      applyPixelEffects(px, n, 8, { blur: 100 });
      return px;
    };
    expect(effectsRadius({ blur: 100 }, 400, 400)).toBeCloseTo(2 * effectsRadius({ blur: 100 }, 200, 200));
    const a = step(200);
    const b = step(400);
    for (const rel of [-0.05, -0.025, 0, 0.025, 0.05]) {
      const va = at(a, 200, Math.round(100 + rel * 200), 4)[0]!;
      const vb = at(b, 400, Math.round(200 + rel * 400), 4)[0]!;
      expect(Math.abs(va - vb), `position relative ${rel}`).toBeLessThanOrEqual(8);
    }
    expect(at(a, 200, 100 - 20, 4)[0]).toBeLessThan(40);
  });
  it("applyPixelEffects : sans filtre, saturation ni flou, ne touche à rien", () => {
    const px = dot();
    const copy = px.slice();
    applyPixelEffects(px, W, W, { corners: 20, outline: [2, "#000000"] });
    expect(px).toEqual(copy);
  });
});
