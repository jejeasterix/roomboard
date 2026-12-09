import { describe, expect, it } from "vitest";
import { colorAt } from "../core/gradient";
import { rgbOf } from "./board-list";
import type { PdfClip, PdfPageObjects, PdfPath, PdfSubpath } from "./pdf-objects";
import { findSteppedGradients, STEP_MIN } from "./pdf-steps";

/** OH68 (D17, DA3) : pages fabriquées à la main (patron `pdf-tables.test.ts`). */
function page(paths: PdfPath[], clipPaths: PdfClip[], w = 960, h = 540): PdfPageObjects {
  return { w, h, items: [], lines: [], blocks: [], paths, images: [], clipPaths, clips: clipPaths.length, unsupported: {} };
}
const rect = (x: number, y: number, w: number, h: number): PdfSubpath => ({ kind: "rect", points: [x, y, x + w, y + h], closed: true, box: [x, y, w, h] });
const ellipse = (cx: number, cy: number, rx: number, ry: number): PdfSubpath => ({ kind: "ellipse", points: [cx - rx, cy - ry, cx + rx, cy + ry], closed: true, box: [cx - rx, cy - ry, 2 * rx, 2 * ry] });
const clipRect = (x: number, y: number, w: number, h: number): PdfClip => ({ subpaths: [rect(x, y, w, h)], rings: [[x, y, x + w, y, x + w, y + h, x, y + h]], evenOdd: false, box: [x, y, w, h] });
const band = (order: number, subpaths: PdfSubpath[], fill: string, clip: readonly number[] = [0], extra: Partial<PdfPath> = {}): PdfPath =>
  ({ op: 100 + order, order, subpaths, fill, stroke: null, width: 0, fillAlpha: 1, strokeAlpha: 1, clip, ...extra });
const hex = (r: number, g: number, b: number): string => `#${[r, g, b].map((v) => Math.round(v).toString(16).padStart(2, "0")).join("")}`;
/** Couleur k sur n d'un dégradé a → b, pas à pas. */
const mix = (a: readonly number[], b: readonly number[], k: number, n: number): string => hex(...([0, 1, 2].map((c) => a[c]! + ((b[c]! - a[c]!) * k) / (n - 1)) as [number, number, number]));
const near = (c: string, d: string, tol: number): boolean => { const x = rgbOf(c), y = rgbOf(d); return [0, 1, 2].every((k) => Math.abs(x[k]! - y[k]!) <= tol); };
const RED = [255, 0, 0], BLUE = [0, 0, 255];
/** `n` bandes verticales de `x` à `x + w`, de `y` à `y + h`, rouge → bleu par pas de 17 (au plus 16 bandes : rouge → bleu). */
function vertical(n: number, x: number, y: number, w: number, h: number, clip: readonly number[] = [0], from = 0): PdfPath[] {
  return Array.from({ length: n }, (_, k) => band(from + k, [rect(x + (k * w) / n, y, w / n, h)], mix(RED, BLUE, k, Math.max(n, 16)), clip));
}

describe("OH68 : dégradés en bandes (D17, DA3)", () => {
  it("D17 : 16 bandes verticales rouge → bleu sous un rect : un dégradé linéaire, 16 chemins consommés, colorAt(0,5) ≈ milieu", () => {
    const r = findSteppedGradients(page(vertical(16, 100, 100, 320, 200), [clipRect(100, 100, 320, 200)]));
    expect(r.gradients).toHaveLength(1);
    const g = r.gradients[0]!;
    expect(g.gradient.kind).toBe("linear");
    expect([...r.consumed].sort((a, b) => a - b)).toEqual(Array.from({ length: 16 }, (_, k) => k));
    expect(g.paths).toHaveLength(16);
    expect([g.order, g.op, g.clip]).toEqual([0, 100, 0]);
    expect(near(colorAt(g.gradient, 0.5), "#800080", 12)).toBe(true);
    expect(near(colorAt(g.gradient, 0), "#ff0000", 12)).toBe(true);
    expect(near(colorAt(g.gradient, 1), "#0000ff", 12)).toBe(true);
    // Axe du dégradé : de x = 100 à x = 420 (bords du détourage), en repère de page.
    const { x0, x1, m } = g.gradient;
    expect(m).toEqual([1, 0, 0, 1, 0, 0]);
    expect([Math.round(x0), Math.round(x1)]).toEqual([100, 420]);
  });

  it("D17 : 128 bandes qui débordent du détourage (LibreOffice) : reconnu, forme = contour du détourage", () => {
    // Bandes horizontales noir → blanc de y = 10 à y = 370, plus larges que le détourage (x de 20 à 480).
    const n = 128, top = 10, H = 360;
    const paths = Array.from({ length: n }, (_, k) => band(k, [rect(20, top + (k * H) / n, 460, H / n)], mix([0, 0, 0], [255, 255, 255], k, n)));
    const r = findSteppedGradients(page(paths, [clipRect(50, 40, 400, 300)]));
    expect(r.gradients).toHaveLength(1);
    const g = r.gradients[0]!;
    expect(g.clip).toBe(0);
    expect(r.consumed.size).toBe(n);
    // Seul ce qui est dans le détourage compte : axe de y = 40 à y = 340, couleur du haut du détourage (≈ bande 11).
    expect([Math.round(g.gradient.y0), Math.round(g.gradient.y1)]).toEqual([40, 340]);
    expect(near(colorAt(g.gradient, 0), mix([0, 0, 0], [255, 255, 255], 11, n), 6)).toBe(true);
    expect(near(colorAt(g.gradient, 1), mix([0, 0, 0], [255, 255, 255], 116, n), 6)).toBe(true);
  });

  it("D17 : 12 ellipses emboîtées blanc → vert : radial, centre au centre, m elliptique", () => {
    const n = 12, cx = 300, cy = 200, hw = 100, hh = 50;
    const paths = Array.from({ length: n }, (_, k) => band(k, [ellipse(cx, cy, (1.5 * hw * (n - k)) / n, (1.5 * hh * (n - k)) / n)], mix([255, 255, 255], [64, 255, 64], k, n)));
    const r = findSteppedGradients(page(paths, [clipRect(cx - hw, cy - hh, 2 * hw, 2 * hh)]));
    expect(r.gradients).toHaveLength(1);
    const g = r.gradients[0]!.gradient;
    expect(g.kind).toBe("radial");
    expect([g.x0, g.y0, g.r0, g.x1, g.y1]).toEqual([0, 0, 0, 0, 0]);
    expect(g.r1).toBe(1);
    const [a, b, c, d, e, f] = g.m;
    expect([b, c]).toEqual([0, 0]);
    expect([Math.round(e), Math.round(f)]).toEqual([cx, cy]);
    expect(a / d).toBeCloseTo(hw / hh, 5);
    expect(near(colorAt(g, 0), "#40ff40", 24)).toBe(true);
    expect(r.consumed.size).toBe(n);
  });

  it("D17 : 7 bandes : rien", () => {
    expect(STEP_MIN).toBe(8);
    const r = findSteppedGradients(page(vertical(7, 100, 100, 320, 200), [clipRect(100, 100, 320, 200)]));
    expect(r.gradients).toEqual([]);
    expect(r.consumed.size).toBe(0);
  });

  it("D17 : couleurs qui sautent (écart > 32) : rien", () => {
    // 16 bandes, rouge et bleu en alternance : écart de 255 entre voisines.
    const paths = Array.from({ length: 16 }, (_, k) => band(k, [rect(100 + 20 * k, 100, 20, 200)], k % 2 === 0 ? "#ff0000" : "#0000ff"));
    const r = findSteppedGradients(page(paths, [clipRect(100, 100, 320, 200)]));
    expect(r.gradients).toEqual([]);
    expect(r.consumed.size).toBe(0);
  });

  it("D17 : bandes à trait : rien", () => {
    const paths = vertical(16, 100, 100, 320, 200).map((q) => ({ ...q, stroke: "#000000", width: 1 }));
    const r = findSteppedGradients(page(paths, [clipRect(100, 100, 320, 200)]));
    expect(r.gradients).toEqual([]);
    expect(r.consumed.size).toBe(0);
  });

  it("D17 : modèle faux (bandes en damier) : vérification refusée, rien consommé", () => {
    // 16 bandes rouge → bleu pas à pas (écart 17), même détourage, aires égales, centres qui avancent de gauche à droite :
    // la géométrie propose un dégradé linéaire. Mais chaque bande peint deux cases en damier (colonne k en haut,
    // colonne k + 8 en bas) : la page vue n'est pas un dégradé, l'échantillonnage le refuse.
    const n = 16, x = 100, y = 100, cw = 20, ch = 100;
    const paths = Array.from({ length: n }, (_, k) => band(k, [rect(x + cw * k, y, cw, ch), rect(x + cw * ((k + 8) % n), y + ch, cw, ch)], mix(RED, BLUE, k, n)));
    const r = findSteppedGradients(page(paths, [clipRect(x, y, cw * n, 2 * ch)]));
    expect(r.gradients).toEqual([]);
    expect(r.consumed.size).toBe(0);
  });

  it("D17 : 70 rectangles emboîtés ancrés au même bord (LibreOffice) : linéaire reconnu, axe du bas vers le haut", () => {
    // LibreOffice : bande k de y = 100 à 100 + 280·(70 − k)/70, peinte par-dessus la précédente ; seule sa part propre se voit.
    const n = 70, x = 50, y = 100, w = 400, h = 280, A = [0x1f, 0x38, 0x64], B = [0x9d, 0xc3, 0xe6];
    const paths = Array.from({ length: n }, (_, k) => band(k, [rect(x, y, w, (h * (n - k)) / n)], mix(A, B, k, n)));
    const r = findSteppedGradients(page(paths, [clipRect(x, y, w, h)]));
    expect(r.gradients).toHaveLength(1);
    const g = r.gradients[0]!.gradient;
    expect(g.kind).toBe("linear");
    expect(r.consumed.size).toBe(n);
    expect([Math.round(g.y0), Math.round(g.y1)]).toEqual([380, 100]);
    expect(near(colorAt(g, 0), "#1f3864", 4)).toBe(true);
    expect(near(colorAt(g, 1), "#9dc3e6", 4)).toBe(true);
  });

  it("D17 : liste zébrée (#ffffff et #f2f2f2 alternés) sous un détourage égal à sa boîte : rien", () => {
    for (const rows of [8, 12]) {
      const paths = Array.from({ length: rows }, (_, k) => band(k, [rect(72, 100 + 24 * k, 100, 24)], k % 2 === 0 ? "#ffffff" : "#f2f2f2"));
      const r = findSteppedGradients(page(paths, [clipRect(72, 100, 100, 24 * rows)]));
      expect(r.gradients).toEqual([]);
      expect(r.consumed.size).toBe(0);
    }
  });

  it("D17 : deux groupes sous deux détourages : deux dégradés", () => {
    const paths = [...vertical(10, 100, 100, 200, 100, [0], 0), ...vertical(12, 500, 300, 240, 100, [1], 10)];
    const r = findSteppedGradients(page(paths, [clipRect(100, 100, 200, 100), clipRect(500, 300, 240, 100)]));
    expect(r.gradients.map((g) => [g.clip, g.paths.length, g.order])).toEqual([[0, 10, 0], [1, 12, 10]]);
    expect(r.consumed.size).toBe(22);
  });
});
