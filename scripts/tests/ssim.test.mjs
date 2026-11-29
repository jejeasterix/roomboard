// Tests de `ssimOf` (scripts/essais/ssim.mjs ; déplacé d'og93-notebook-ssim.mjs par OH67, D27) sur des images
// fabriquées. Joué par scripts/verifier.sh hors du bloc --e2e (aucun navigateur).
import { test } from "node:test";
import assert from "node:assert/strict";
import { ssimOf } from "../essais/ssim.mjs";

const W = 40;
const H = 30;
/** Image RVBA grise W × H, valeur f(x, y). */
const gray = (f) => {
  const d = new Uint8ClampedArray(4 * W * H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) d.set([f(x, y), f(x, y), f(x, y), 255], 4 * (y * W + x));
  return d;
};
/** Damier de cases de 4 px. */
const motif = (x, y) => (((x >> 2) + (y >> 2)) % 2 === 0 ? 30 : 220);

test("ssimOf : deux images égales → 1", () => {
  const a = gray(motif);
  assert.ok(Math.abs(ssimOf({ a, b: a, w: W, h: H }) - 1) < 1e-12);
});
test("ssimOf : image décalée de deux pixels → sous 0,99 ; image inversée → plus bas encore", () => {
  const a = gray(motif);
  const shifted = ssimOf({ a, b: gray((x, y) => motif(x + 2, y)), w: W, h: H });
  const inverted = ssimOf({ a, b: gray((x, y) => 250 - motif(x, y)), w: W, h: H });
  assert.ok(shifted < 0.99, `décalée : ${shifted}`);
  assert.ok(inverted < shifted, `inversée ${inverted}, décalée ${shifted}`);
});
test("ssimOf : image unie contre elle-même → 1 (constantes C1, C2)", () => {
  const a = gray(() => 255);
  assert.equal(Math.round(ssimOf({ a, b: a, w: W, h: H }) * 1e9) / 1e9, 1);
});
