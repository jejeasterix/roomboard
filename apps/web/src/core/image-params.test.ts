import { describe, expect, it } from "vitest";
import type { ImageData, ImageParams, Matrix } from "./api";
import { applyMatrix } from "./shapes";
import {
  clean,
  cropFromDisplay,
  cropOf,
  displaySize,
  displayToSource,
  flipShown,
  frameOf,
  geometryOf,
  isNeutral,
  isPlainGeometry,
  needsPixels,
  orientMatrix,
  paramsOf,
  pixelKey,
  pixelsOf,
  placeAfter,
  sourcePixelAt,
  sourceToDisplay,
  turnShown,
} from "./image-params";

const A = "ab".repeat(32);
const img = (p: ImageParams = {}, w = 200, h = 100): ImageData => ({ asset: A, w, h, ...p });
/** flipX × flipY × quarterTurns : 16 combinaisons. */
const combos: ImageParams[] = [];
for (const flipX of [false, true]) for (const flipY of [false, true]) for (const quarterTurns of [0, 1, 2, 3]) combos.push(clean({ flipX, flipY, quarterTurns }));
const near = (a: readonly number[], b: readonly number[]): void => {
  expect(a.length).toBe(b.length);
  a.forEach((v, k) => expect(v).toBeCloseTo(b[k] ?? Number.NaN, 9));
};
const WHITE = { color: "#ffffff", tolerance: 10, soft: 0, contiguous: true } as const;

describe("géométrie d'affichage (DAI1, I8-I11)", () => {
  it("displaySize : rognage, échangé par un quart de tour impair", () => {
    expect(displaySize(img())).toEqual([200, 100]);
    expect(displaySize(img({ crop: [10, 5, 80, 40] }))).toEqual([80, 40]);
    expect(displaySize(img({ crop: [10, 5, 80, 40], quarterTurns: 1 }))).toEqual([40, 80]);
    expect(displaySize(img({ quarterTurns: 2 }))).toEqual([200, 100]);
    expect(cropOf(img())).toEqual([0, 0, 200, 100]);
  });

  it("sourceToDisplay : un quart de tour horaire envoie le coin haut gauche en haut à droite", () => {
    expect(sourceToDisplay(img({ quarterTurns: 1 }), 0, 0)).toEqual([100, 0]);
    expect(sourceToDisplay(img({ quarterTurns: 1 }), 200, 0)).toEqual([100, 200]);
    expect(sourceToDisplay(img({ flipX: true }), 0, 0)).toEqual([200, 0]);
    expect(sourceToDisplay(img({ crop: [10, 5, 80, 40] }), 10, 5)).toEqual([0, 0]);
  });

  it("aller-retour source ↔ affichage, 16 combinaisons (flipX × flipY × quarterTurns)", () => {
    for (const p of combos) {
      const i = img({ ...p, crop: [10, 5, 80, 40] });
      const [bw, bh] = displaySize(i);
      for (const [x, y] of [[10, 5], [90, 45], [33, 17], [10, 45]] as const) {
        const [dx, dy] = sourceToDisplay(i, x, y);
        expect(dx).toBeGreaterThanOrEqual(0);
        expect(dx).toBeLessThanOrEqual(bw);
        expect(dy).toBeGreaterThanOrEqual(0);
        expect(dy).toBeLessThanOrEqual(bh);
        near(displayToSource(i, dx, dy), [x, y]);
      }
    }
  });

  it("orientMatrix : même résultat que sourceToDisplay, 16 combinaisons", () => {
    for (const p of combos) {
      const i = img({ ...p, crop: [10, 5, 80, 40] });
      const o = orientMatrix(i);
      for (const [x, y] of [[10, 5], [90, 45], [40, 20]] as const) near(applyMatrix(o, x - 10, y - 5), sourceToDisplay(i, x, y));
    }
  });

  it("flipShown voit l'image telle qu'affichée, 16 combinaisons", () => {
    for (const p of combos) {
      for (const axis of ["h", "v"] as const) {
        const before = img(p);
        const after = img(flipShown(p, axis));
        const [bw, bh] = displaySize(before);
        for (const [x, y] of [[0, 0], [150, 20], [37, 81]] as const) {
          const [X, Y] = sourceToDisplay(before, x, y);
          near(sourceToDisplay(after, x, y), axis === "h" ? [bw - X, Y] : [X, bh - Y]);
        }
      }
    }
  });

  it("turnShown : un quart de tour de l'image affichée, dans les deux sens", () => {
    for (const p of combos) {
      const before = img(p);
      const [bw, bh] = displaySize(before);
      for (const [x, y] of [[0, 0], [150, 20]] as const) {
        const [X, Y] = sourceToDisplay(before, x, y);
        near(sourceToDisplay(img(turnShown(p, 1)), x, y), [bh - Y, X]);
        near(sourceToDisplay(img(turnShown(p, -1)), x, y), [Y, bw - X]);
      }
    }
    expect(turnShown({ quarterTurns: 3 }, 1)).toEqual({});
  });

  it("placeAfter garde le centre, échelle diag(2, 1), ⟳", () => {
    const i = img();
    const m: Matrix = [2, 0, 0, 1, 10, 20];
    const next = turnShown({}, 1);
    const m2 = placeAfter(m, i, next);
    near(m2, [1, 0, 0, 2, 160, -130]);
    near(applyMatrix(m2, ...sourceToDisplay(img(next), 100, 50)), applyMatrix(m, 100, 50));
  });

  it("rogner garde les pixels gardés sous une échelle ≠ 1", () => {
    const i = img({}, 200, 150);
    const m: Matrix = [2, 0, 0, 3, 10, 20];
    const next: ImageParams = { crop: [40, 30, 100, 80] };
    const m2 = placeAfter(m, i, next);
    near(m2, [2, 0, 0, 3, 90, 110]);
    for (const [x, y] of [[60, 50], [139, 109], [40, 30]] as const) {
      near(applyMatrix(m2, ...sourceToDisplay(img(next, 200, 150), x, y)), applyMatrix(m, x, y));
    }
  });

  it("retourner garde le centre ; rétablir garde les pixels qui étaient visibles", () => {
    const i = img({ crop: [40, 20, 100, 60] });
    const m: Matrix = [1, 0, 0, 1, 5, 5];
    near(applyMatrix(placeAfter(m, i, flipShown(paramsOf(i), "h")), 50, 30), applyMatrix(m, 50, 30));
    const restored = placeAfter(m, i, {});
    near(applyMatrix(restored, ...sourceToDisplay(img(), 70, 40)), applyMatrix(m, ...sourceToDisplay(i, 70, 40)));
  });

  it("rogner après Tourner ⟳ : le cadre tracé à l'écran donne le bon rectangle source", () => {
    const full = img({ quarterTurns: 1 });
    expect(cropFromDisplay(full, { x0: 10, y0: 20, x1: 60, y1: 120 })).toEqual([20, 40, 100, 50]);
    expect(frameOf(full, [20, 40, 100, 50])).toEqual({ x0: 10, y0: 20, x1: 60, y1: 120 });
  });

  it("cropFromDisplay : arrondi au pixel, borné à l'image, 1 pixel au moins", () => {
    const full = img();
    expect(cropFromDisplay(full, { x0: -5, y0: 0.4, x1: 50.6, y1: 300 })).toEqual([0, 0, 51, 100]);
    expect(cropFromDisplay(full, { x0: 30.2, y0: 10, x1: 30.3, y1: 10.1 })).toEqual([30, 10, 1, 1]);
    expect(cropFromDisplay(full, { x0: 200, y0: 100, x1: 230, y1: 130 })).toEqual([199, 99, 1, 1]);
  });
});

describe("domaine, neutres et clé des pixels (I4, I5, I19)", () => {
  it("clean, paramsOf, geometryOf, pixelsOf, isPlainGeometry, needsPixels, isNeutral", () => {
    const p: ImageParams = { crop: [1, 1, 5, 5], flipX: true, flipY: false, quarterTurns: 0, brightness: 3, contrast: 0, transparent: WHITE };
    expect(clean(p)).toEqual({ crop: [1, 1, 5, 5], flipX: true, brightness: 3, transparent: WHITE });
    expect(paramsOf(img(p))).toEqual(clean(p));
    expect(geometryOf(p)).toEqual({ crop: [1, 1, 5, 5], flipX: true });
    expect(pixelsOf(p)).toEqual({ brightness: 3, transparent: WHITE });
    expect([isPlainGeometry({ brightness: 3 }), isPlainGeometry({ quarterTurns: 2 })]).toEqual([true, false]);
    expect([needsPixels({ crop: [0, 0, 1, 1] }), needsPixels({ contrast: -1 }), needsPixels({ transparent: WHITE })]).toEqual([false, true, true]);
    expect([isNeutral({ flipX: false, quarterTurns: 0 }), isNeutral({ flipY: true })]).toEqual([true, false]);
  });

  it("pixelKey : asset et réglages de pixels seulement", () => {
    const k = pixelKey(img({ brightness: 10 }));
    expect(pixelKey(img({ brightness: 10, quarterTurns: 1, crop: [0, 0, 5, 5] }))).toBe(k);
    expect(pixelKey(img({ brightness: 11 }))).not.toBe(k);
    expect(pixelKey({ ...img({ brightness: 10 }), asset: "cd".repeat(32) })).not.toBe(k);
    expect(pixelKey(img({ transparent: WHITE }))).not.toBe(pixelKey(img({ transparent: { ...WHITE, contiguous: false } })));
  });
});

describe("pixel source sous le point (C6b, B5)", () => {
  it("sans réglage : monde → pixel entier ; bord bas-droit borné à w − 1, h − 1", () => {
    const m: Matrix = [2, 0, 0, 2, 100, 50];
    expect(sourcePixelAt(m, img(), 100 + 2 * 10.7, 50 + 2 * 20.2, false)).toEqual([10, 20]);
    expect(sourcePixelAt(m, img(), 100 + 2 * 200, 50 + 2 * 100, false)).toEqual([199, 99]);
  });
  it("hors de la boîte : null pour la pipette, ramené dans l'image pour le pot (HB16)", () => {
    const m: Matrix = [1, 0, 0, 1, 0, 0];
    expect(sourcePixelAt(m, img(), 203, 50, false)).toBeNull();
    expect(sourcePixelAt(m, img(), 203, 50, true)).toEqual([199, 50]);
    expect(sourcePixelAt(m, img(), -4, -4, true)).toEqual([0, 0]);
  });
  it("rognage, retournements, quarts de tour : inverse de sourceToDisplay, 16 combinaisons", () => {
    for (const p of combos) {
      const i = img({ ...p, crop: [10, 5, 80, 40] });
      const [dx, dy] = sourceToDisplay(i, 30.5, 20.5);
      expect(sourcePixelAt([1, 0, 0, 1, 0, 0], i, dx, dy, false), JSON.stringify(p)).toEqual([30, 20]);
    }
  });
  it("RF5 : bord de la boîte avec quart de tour et retournement : la graine reste un pixel du rognage", () => {
    const i = img({ crop: [10, 5, 80, 40], quarterTurns: 1, flipX: true });
    const [bw, bh] = displaySize(i);
    for (const [x, y] of [[bw, bh], [bw + 3, bh + 3], [0, bh + 3], [-3, 0]] as const) {
      const s = sourcePixelAt([1, 0, 0, 1, 0, 0], i, x, y, true);
      expect(s !== null && s[0] >= 10 && s[0] <= 89 && s[1] >= 5 && s[1] <= 44, `${x},${y} → ${String(s)}`).toBe(true);
    }
  });
  it("matrice non inversible : null", () => {
    expect(sourcePixelAt([0, 0, 0, 0, 0, 0], img(), 1, 1, true)).toBeNull();
  });
});

describe("départ de la baguette (OG23, T10)", () => {
  const white = { color: "#ffffff", tolerance: 10, soft: 0, contiguous: true };
  it("transparent x y : pixelKey porte le départ", () => {
    const img = { asset: "a", w: 200, h: 100 };
    expect(pixelKey({ ...img, transparent: { ...white, x: 1, y: 2 } })).not.toBe(pixelKey({ ...img, transparent: white }));
    expect(pixelKey({ ...img, transparent: { ...white, x: 1, y: 2 } })).not.toBe(pixelKey({ ...img, transparent: { ...white, x: 2, y: 1 } }));
  });
});

describe("effects (OJ9)", () => {
  const fx = { filter: "sepia", amount: 40, blur: 3 } as const;
  const im = (p: ImageParams): ImageData => ({ asset: "ab".repeat(32), w: 200, h: 100, ...p });
  it("clean garde effects non vide et retire le neutre", () => {
    expect(clean({ effects: fx })).toEqual({ effects: fx });
    expect(clean({ effects: {} })).toEqual({});
    expect(clean({ effects: { ...fx, saturation: 0 } })).toEqual({ effects: fx });
    expect(clean({ effects: { blur: 500 } })).toEqual({});
    expect(clean({ effects: { outline: [1, "#ffffff"], blur: 1, filter: "bw" } })).toEqual({ effects: { filter: "bw", blur: 1, outline: [1, "#ffffff"] } });
  });
  it("pixelsOf garde effects ; geometryOf non", () => {
    expect(pixelsOf({ effects: fx, crop: [0, 0, 1, 1] })).toEqual({ effects: fx });
    expect(geometryOf({ effects: fx })).toEqual({});
  });
  it("needsPixels : filtre, saturation, flou seulement ; pixelKey de même", () => {
    expect([{ filter: "bw" }, { saturation: 5 }, { blur: 2 }].map((e) => needsPixels({ effects: e as never }))).toEqual([true, true, true]);
    expect([{ corners: 20 }, { shadow: [5, 5] }, { outline: [2, "#ffffff"] }].map((e) => needsPixels({ effects: e as never }))).toEqual([false, false, false]);
    const k = pixelKey(im({}));
    for (const e of [{ filter: "bw" }, { saturation: 5 }, { blur: 2 }]) expect(pixelKey(im({ effects: e as never }))).not.toBe(k);
    expect(pixelKey(im({ effects: { filter: "bw", amount: 50 } }))).not.toBe(pixelKey(im({ effects: { filter: "bw" } })));
    for (const e of [{ corners: 20 }, { shadow: [5, 5] }, { outline: [2, "#ffffff"] }]) expect(pixelKey(im({ effects: e as never }))).toBe(k);
  });
});
