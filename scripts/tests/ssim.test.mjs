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

// OH67 (D27) : ssimOf vit dans scripts/essais/ssim.mjs (sans import, servi à l'onglet de référence d'oh67-pdf-ssim.mjs), réexporté par commun.mjs.

const WF = 40;
const HF = 30;
/** Image RVBA grise WF × HF, valeur f(x, y). */
const gray = (f) => {
  const d = new Uint8ClampedArray(4 * WF * HF);
  for (let y = 0; y < HF; y++) for (let x = 0; x < WF; x++) d.set([f(x, y), f(x, y), f(x, y), 255], 4 * (y * WF + x));
  return d;
};
/** Damier de cases de 4 px. */
const motif = (x, y) => (((x >> 2) + (y >> 2)) % 2 === 0 ? 30 : 220);

test("ssimOf : deux images égales → 1", () => {
  const a = gray(motif);
  assert.ok(Math.abs(ssimOf({ a, b: a, w: WF, h: HF }) - 1) < 1e-12);
});
test("ssimOf : image décalée de deux pixels → sous 0,99 ; image inversée → plus bas encore", () => {
  const a = gray(motif);
  const shifted = ssimOf({ a, b: gray((x, y) => motif(x + 2, y)), w: WF, h: HF });
  const inverted = ssimOf({ a, b: gray((x, y) => 250 - motif(x, y)), w: WF, h: HF });
  assert.ok(shifted < 0.99, `décalée : ${shifted}`);
  assert.ok(inverted < shifted, `inversée ${inverted}, décalée ${shifted}`);
});
test("ssimOf : image unie contre elle-même → 1 (constantes C1, C2)", () => {
  const a = gray(() => 255);
  assert.equal(Math.round(ssimOf({ a, b: a, w: WF, h: HF }) * 1e9) / 1e9, 1);
});

// OH68 (D30) : part des pixels encrés de la référence restés blancs dans l'import.
test("lossOf : blanc partout 0 ; référence noire et import blanc 1 ; moitié perdue 0,5", async () => {
  const { lossOf } = await import("../essais/ssim.mjs");
  const white = gray(() => 255);
  const black = gray(() => 0);
  assert.equal(lossOf({ a: white, b: white, w: WF, h: HF }), 0);
  assert.equal(lossOf({ a: black, b: white, w: WF, h: HF }), 1);
  assert.equal(lossOf({ a: black, b: gray((x) => (x < WF / 2 ? 0 : 255)), w: WF, h: HF }), 0.5);
  assert.equal(lossOf({ a: black, b: black, w: WF, h: HF }), 0);
});

// OH68 (T15b) : jamais d'étirement silencieux entre deux images de rapports différents.
test("checkRatio : même rapport accepté (à 1 % près), rapports différents refusés avec un message clair", async () => {
  const { checkRatio } = await import("../essais/ssim.mjs");
  assert.doesNotThrow(() => checkRatio("capture", { w: 2660, h: 3762 }, { w: 2660, h: 3763 }));
  assert.doesNotThrow(() => checkRatio("capture", { w: 100, h: 100 }, { w: 100, h: 100 }));
  assert.throws(() => checkRatio("capture", { w: 2660, h: 2704 }, { w: 2660, h: 3762 }), /capture.*rapport.*2660×2704.*2660×3762/);
  assert.throws(() => checkRatio("capture", { w: 100, h: 100 }, { w: 100, h: 102 }), /rapport/);
});
