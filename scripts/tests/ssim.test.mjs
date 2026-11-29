// OH69 (cadrage oh69-imports-word, D26, DA4) : `ssimOf` déplacé tel quel d'og93-notebook-ssim.mjs vers commun.mjs (comme main l'a fait en parallèle). Valeurs
// figées relevées sur l'ancienne fonction avant le déplacement (sha 5d664c32). Joué par scripts/verifier.sh hors du bloc
// --e2e (aucun navigateur).
import { test } from "node:test";
import assert from "node:assert/strict";
import { ssimOf } from "../essais/commun.mjs";

/** Données RVBA de `w × h` pixels, `f(i, j)` rend [r, g, b]. */
const image = (w, h, f) => {
  const d = [];
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) d.push(...f(i, j), 255);
  return d;
};
const W = 24;
const H = 16;
const damier = image(W, H, (i, j) => ((Math.floor(i / 4) + Math.floor(j / 4)) % 2 === 0 ? [255, 255, 255] : [24, 41, 70]));
const decale = image(W, H, (i, j) => ((Math.floor((i + 1) / 4) + Math.floor(j / 4)) % 2 === 0 ? [255, 255, 255] : [24, 41, 70]));
const degrade = image(W, H, (i, j) => [i * 10, j * 15, 128]);

test("images égales → 1", () => {
  assert.equal(ssimOf({ a: damier, b: damier, w: W, h: H }), 1);
});
test("damier décalé d'un pixel : valeur figée avant le déplacement", () => {
  assert.equal(ssimOf({ a: damier, b: decale, w: W, h: H }).toFixed(12), "0.451174285155");
});
test("damier contre dégradé : valeur figée avant le déplacement", () => {
  assert.equal(ssimOf({ a: damier, b: degrade, w: W, h: H }).toFixed(12), "0.009855961556");
});
test("symétrie et octets : ssim(a, b) = ssim(b, a), Uint8Array comme tableau", () => {
  assert.equal(ssimOf({ a: degrade, b: damier, w: W, h: H }).toFixed(12), "0.009855961556");
  assert.equal(ssimOf({ a: Uint8Array.from(damier), b: Uint8Array.from(decale), w: W, h: H }).toFixed(12), "0.451174285155");
});
