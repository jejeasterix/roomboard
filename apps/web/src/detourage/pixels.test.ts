import { describe, expect, it } from "vitest";
import { appliquerFond, COTE, peindreTrait, preparerEntree } from "./pixels";

/** Image w×h unie (r, g, b, a). */
function unie(w: number, h: number, c: readonly [number, number, number, number]): Uint8ClampedArray {
  const px = new Uint8ClampedArray(w * h * 4);
  for (let i = 0; i < w * h; i++) px.set(c, i * 4);
  return px;
}
const alpha = (px: Uint8ClampedArray, w: number, x: number, y: number): number => px[(y * w + x) * 4 + 3]!;

describe("preparerEntree (OJ83, D6)", () => {
  it("rend un plan 3 × 320 × 320 quelle que soit la taille de la photo", () => {
    expect(preparerEntree(unie(1000, 600, [0, 0, 0, 255]), 1000, 600)).toHaveLength(3 * COTE * COTE);
    expect(preparerEntree(unie(10, 7, [0, 0, 0, 255]), 10, 7)).toHaveLength(3 * COTE * COTE);
  });
  it("normalise chaque canal avec la moyenne et l'écart d'ImageNet", () => {
    const t = preparerEntree(unie(640, 640, [255, 0, 124, 255]), 640, 640);
    const plan = COTE * COTE;
    expect(t[0]).toBeCloseTo((1 - 0.485) / 0.229, 4);
    expect(t[plan]).toBeCloseTo((0 - 0.456) / 0.224, 4);
    expect(t[2 * plan + 5000]).toBeCloseTo((124 / 255 - 0.406) / 0.225, 4);
  });
});

describe("appliquerFond (OJ83, D6)", () => {
  it("met le fond à 0 et garde le sujet, sur toute la photo", () => {
    const w = 40, h = 20;
    const px = unie(w, h, [10, 20, 30, 255]);
    // Sortie 4×4 : moitié gauche « fond » (0), moitié droite « sujet » (1).
    const sortie = new Float32Array([0, 0, 1, 1, 0, 0, 1, 1, 0, 0, 1, 1, 0, 0, 1, 1]);
    appliquerFond(px, w, h, sortie, 4, 4);
    expect(alpha(px, w, 0, 0)).toBe(0);
    expect(alpha(px, w, w - 1, h - 1)).toBe(255);
    expect(px[0]).toBe(10); // les couleurs ne changent pas
  });
  it("normalise la sortie entre son minimum et son maximum", () => {
    const px = unie(4, 4, [0, 0, 0, 255]);
    const sortie = new Float32Array(16).fill(0.2);
    sortie[15] = 0.6;
    appliquerFond(px, 4, 4, sortie, 4, 4);
    expect(alpha(px, 4, 0, 0)).toBe(0);
    expect(alpha(px, 4, 3, 3)).toBe(255);
  });
  it("multiplie l'alpha d'origine (un pixel déjà transparent le reste)", () => {
    const px = unie(4, 4, [0, 0, 0, 128]);
    px[3] = 0;
    const sortie = new Float32Array(16).fill(1);
    sortie[0] = 0;
    appliquerFond(px, 4, 4, sortie, 4, 4);
    expect(alpha(px, 4, 0, 0)).toBe(0);
    expect(alpha(px, 4, 3, 3)).toBe(128);
  });
  it("sortie plate (aucun sujet trouvé) : la photo reste entière", () => {
    const px = unie(4, 4, [0, 0, 0, 255]);
    appliquerFond(px, 4, 4, new Float32Array(16).fill(0.3), 4, 4);
    expect(alpha(px, 4, 2, 2)).toBe(255);
  });
});

describe("peindreTrait (OJ83, D7)", () => {
  it("« Retirer » met l'alpha à 0 dans le disque, rien au-delà", () => {
    const px = unie(20, 20, [1, 2, 3, 255]);
    const n = peindreTrait(px, null, 20, 20, { mode: "retirer", rayon: 3, points: [10, 10] });
    expect(alpha(px, 20, 10, 10)).toBe(0);
    expect(alpha(px, 20, 12, 10)).toBe(0);
    expect(alpha(px, 20, 15, 10)).toBe(255);
    expect(n).toBeGreaterThan(20);
  });
  it("couvre tout le segment entre deux points", () => {
    const px = unie(30, 10, [0, 0, 0, 255]);
    peindreTrait(px, null, 30, 10, { mode: "retirer", rayon: 1, points: [2, 5, 27, 5] });
    for (let x = 2; x <= 27; x++) expect(alpha(px, 30, x, 5)).toBe(0);
    expect(alpha(px, 30, 15, 8)).toBe(255);
  });
  it("« Garder » recopie les pixels de la base sous le pinceau", () => {
    const base = unie(10, 10, [200, 100, 50, 255]);
    const px = unie(10, 10, [200, 100, 50, 0]);
    peindreTrait(px, base, 10, 10, { mode: "garder", rayon: 2, points: [5, 5] });
    expect(alpha(px, 10, 5, 5)).toBe(255);
    expect(px[(5 * 10 + 5) * 4]).toBe(200);
    expect(alpha(px, 10, 0, 0)).toBe(0);
  });
  it("« Garder » sans base : rien ne change", () => {
    const px = unie(10, 10, [0, 0, 0, 0]);
    expect(peindreTrait(px, null, 10, 10, { mode: "garder", rayon: 2, points: [5, 5] })).toBe(0);
  });
  it("un trait hors de la photo ou déjà appliqué ne change aucun pixel", () => {
    const px = unie(10, 10, [0, 0, 0, 255]);
    expect(peindreTrait(px, null, 10, 10, { mode: "retirer", rayon: 2, points: [50, 50] })).toBe(0);
    peindreTrait(px, null, 10, 10, { mode: "retirer", rayon: 2, points: [5, 5] });
    expect(peindreTrait(px, null, 10, 10, { mode: "retirer", rayon: 2, points: [5, 5] })).toBe(0);
  });
});

describe("comptes et rognage (OJ83, relecture)", () => {
  it("appliquerFond rend le nombre de pixels dont l'alpha a baissé (0 : rien de retiré)", () => {
    const px = unie(4, 4, [0, 0, 0, 255]);
    const sortie = new Float32Array(16).fill(1);
    sortie[0] = 0;
    expect(appliquerFond(px, 4, 4, sortie, 4, 4)).toBeGreaterThan(0);
    expect(appliquerFond(unie(4, 4, [0, 0, 0, 255]), 4, 4, new Float32Array(16).fill(0.5), 4, 4)).toBe(0);
  });
  it("un trait borné au cadre du rognage ne touche rien au-dehors", () => {
    const px = unie(20, 10, [0, 0, 0, 255]);
    peindreTrait(px, null, 20, 10, { mode: "retirer", rayon: 2, points: [8, 5, 14, 5], cadre: [0, 0, 10, 10] });
    expect(alpha(px, 20, 9, 5)).toBe(0);
    expect(alpha(px, 20, 11, 5)).toBe(255);
  });
});
