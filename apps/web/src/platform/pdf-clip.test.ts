import { describe, expect, it } from "vitest";
import type { Matrix } from "../core/api";
import { applyMatrix } from "../core/shapes";
import { clipVerdict, cropPixels, cutPixels, imageCut, smoothClip, upsamplePixels } from "./pdf-clip";
import type { PdfClip, PdfImage } from "./pdf-objects";

const boxOf = (pts: readonly number[]): [number, number, number, number] => {
  const xs = pts.filter((_, i) => i % 2 === 0),
    ys = pts.filter((_, i) => i % 2 === 1);
  const x = Math.min(...xs),
    y = Math.min(...ys);
  return [x, y, Math.max(...xs) - x, Math.max(...ys) - y];
};
const clip = (rings: number[][], evenOdd = false): PdfClip => ({ subpaths: [], rings, evenOdd, box: boxOf(rings.flat()) });
const rectRing = (x: number, y: number, w: number, h: number): number[] => [x, y, x + w, y, x + w, y + h, x, y + h];
const circle = (cx: number, cy: number, r: number, n = 64): number[] =>
  Array.from({ length: n }, (_, i) => [cx + r * Math.cos((2 * Math.PI * i) / n), cy + r * Math.sin((2 * Math.PI * i) / n)]).flat();
/** Forme en L (non convexe). */
const ell = (x: number, y: number, s: number): number[] => [x, y, x + 2 * s, y, x + 2 * s, y + s, x + s, y + s, x + s, y + 2 * s, x, y + 2 * s];
const image = (matrix: Matrix, pxw = 100, pxh = 80): PdfImage => ({ op: 0, order: 0, key: "img", matrix, pxw, pxh, channels: 3, data: new Uint8Array(pxw * pxh * 3).fill(200) });
const toPage = (m: Matrix, ring: readonly number[]): number[] => {
  const out: number[] = [];
  for (let i = 0; i < ring.length; i += 2) out.push(...applyMatrix(m, ring[i]!, ring[i + 1]!));
  return out;
};

describe("OH68 T15 : verdict de détourage (D15, D15b)", () => {
  it("clipVerdict : sujet dans le détourage → none ; sujet égal au rectangle de détourage → none", () => {
    expect(clipVerdict([clip([circle(50, 50, 40)])], rectRing(40, 40, 20, 20))).toEqual({ kind: "none" });
    expect(clipVerdict([clip([rectRing(10, 10, 80, 60)])], rectRing(10, 10, 80, 60))).toEqual({ kind: "none" });
    expect(clipVerdict([], rectRing(0, 0, 5, 5))).toEqual({ kind: "none" });
  });
  it("D15b : boîte du sujet dans celle du cercle mais un sommet dehors → coupé (la boîte seule ne décide pas)", () => {
    const c = circle(50, 50, 40);
    const v = clipVerdict([clip([c])], rectRing(15, 15, 10, 10));
    expect(v.kind).toBe("convex");
  });
  it("D15b : logo à trou dont les quatre coins du sujet sont dans l'anneau extérieur → anneaux (le trou coupe)", () => {
    const v = clipVerdict([clip([rectRing(0, 0, 100, 100), rectRing(40, 40, 20, 20)], true)], rectRing(0, 0, 100, 100));
    expect(v.kind).toBe("rings");
  });
  it("deux convexes → leur intersection convexe", () => {
    const v = clipVerdict([clip([rectRing(0, 0, 60, 60)]), clip([rectRing(30, 30, 60, 60)])], rectRing(-10, -10, 120, 120));
    expect(v.kind).toBe("convex");
    if (v.kind !== "convex") return;
    expect(boxOf(v.ring)).toEqual([30, 30, 30, 30]);
  });
  it("un contient l'autre → l'intérieur seul", () => {
    const inner = rectRing(20, 20, 10, 10);
    const v = clipVerdict([clip([rectRing(0, 0, 100, 100)]), clip([inner])], rectRing(-10, -10, 200, 200));
    expect(v).toEqual({ kind: "convex", ring: inner });
  });
  it("non convexe + convexe → anneaux coupés", () => {
    const v = clipVerdict([clip([ell(0, 0, 50)]), clip([rectRing(25, 25, 100, 100)])], rectRing(-10, -10, 200, 200));
    expect(v.kind).toBe("rings");
    if (v.kind !== "rings") return;
    expect(v.rings).toHaveLength(1);
    expect(boxOf(v.rings[0]!)).toEqual([25, 25, 75, 75]);
  });
  it("deux non convexes qui se coupent → zone", () => {
    expect(clipVerdict([clip([ell(0, 0, 50)]), clip([ell(25, 25, 50)])], rectRing(-10, -10, 200, 200))).toEqual({ kind: "zone" });
  });
});

describe("OH68 T15 : découpe d'image en pixels source (D10, D14)", () => {
  it("imageCut : cercle → clip en pixels source (inverse de la matrice)", () => {
    const m: Matrix = [2, 0, 0, -2, 100, 300];
    const px = circle(50, 40, 30);
    const cut = imageCut({ kind: "convex", ring: toPage(m, px) }, image(m));
    expect(cut?.crop).toBeUndefined();
    expect(cut?.clip).toHaveLength(1);
    cut!.clip![0]!.forEach((v, i) => expect(v).toBeCloseTo(px[i]!, 6));
  });
  it("rectangle d'axes en pixels source (image tournée de 30° dans la page) → crop arrondi", () => {
    const a = Math.PI / 6;
    const m: Matrix = [2 * Math.cos(a), 2 * Math.sin(a), -2 * Math.sin(a), 2 * Math.cos(a), 300, 100];
    const cut = imageCut({ kind: "convex", ring: toPage(m, rectRing(10.2, 9.8, 40, 30)) }, image(m));
    expect(cut).toEqual({ crop: [10, 10, 40, 30] });
  });
  it("rectangle tourné par rapport aux pixels → clip ; rectangle couvrant l'image → image entière", () => {
    const m: Matrix = [1, 0, 0, 1, 0, 0];
    const a = Math.PI / 6;
    const turned = [0, 0, 20 * Math.cos(a), 20 * Math.sin(a), 20 * Math.cos(a) - 10 * Math.sin(a), 20 * Math.sin(a) + 10 * Math.cos(a), -10 * Math.sin(a), 10 * Math.cos(a)].map((v) => v + 30);
    expect(imageCut({ kind: "convex", ring: turned }, image(m))?.clip).toHaveLength(1);
    expect(imageCut({ kind: "convex", ring: rectRing(-5, -5, 200, 200) }, image(m))).toBeNull();
    expect(imageCut({ kind: "none" }, image(m))).toBeNull();
    expect(imageCut({ kind: "zone" }, image(m))).toBeNull();
  });
  it("masque d'un cercle : pixel du coin à alpha 0, centre intact", () => {
    const im = image([1, 0, 0, 1, 0, 0], 100, 100);
    const out = cutPixels({ w: 100, h: 100, channels: 3, data: im.data }, [circle(50, 50, 45)], false);
    expect(out.channels).toBe(4);
    const at = (x: number, y: number) => Array.from(out.data.subarray(4 * (y * 100 + x), 4 * (y * 100 + x) + 4));
    expect(at(1, 1)[3]).toBe(0);
    expect(at(98, 98)[3]).toBe(0);
    expect(at(50, 50)).toEqual([200, 200, 200, 255]);
  });
  it("logo à trou : le trou à alpha 0 (pair-impair, et non-zéro à sens inverse), l'anneau intact", () => {
    const outer = rectRing(10, 10, 80, 80);
    const inner = rectRing(40, 40, 20, 20);
    const reversed = [40, 40, 40, 60, 60, 60, 60, 40];
    const gray = { w: 100, h: 100, channels: 1 as const, data: new Uint8Array(100 * 100).fill(90) };
    for (const [rings, evenOdd] of [[[outer, inner], true], [[outer, reversed], false]] as const) {
      const out = cutPixels(gray, rings, evenOdd);
      const alpha = (x: number, y: number) => out.data[4 * (y * 100 + x) + 3];
      expect(alpha(50, 50)).toBe(0);
      expect(alpha(20, 20)).toBe(255);
      expect(Array.from(out.data.subarray(4 * (20 * 100 + 20), 4 * (20 * 100 + 20) + 3))).toEqual([90, 90, 90]);
      expect(alpha(5, 5)).toBe(0);
    }
    expect(cutPixels(gray, [outer, inner], false).data[4 * (50 * 100 + 50) + 3]).toBe(255); // non-zéro, même sens : plein
  });
  it("upsamplePixels : plus proche voisin (blocs de pixels gardés)", () => {
    const out = upsamplePixels({ w: 2, h: 1, channels: 1, data: Uint8Array.from([0, 100]) }, 2);
    expect(out.w).toBe(4);
    expect(out.h).toBe(2);
    expect(Array.from(out.data.subarray(0, 4))).toEqual([0, 0, 100, 100]);
  });
  it("alpha de bord par couverture : pixel coupé à moitié ≈ 50 % de l'alpha source, quart ≈ 25 %, intérieur et extérieur inchangés", () => {
    const src = { w: 20, h: 20, channels: 4 as const, data: new Uint8Array(20 * 20 * 4).fill(200) };
    const out = cutPixels(src, [rectRing(0, 0, 10.5, 12.5)], false);
    const a = (x: number, y: number) => out.data[4 * (y * 20 + x) + 3]!;
    expect(a(5, 5)).toBe(200);
    expect([a(15, 5), a(5, 15), a(11, 5), a(5, 13)]).toEqual([0, 0, 0, 0]);
    expect(Math.abs(a(10, 5) - 100)).toBeLessThanOrEqual(2);
    expect(Math.abs(a(5, 12) - 100)).toBeLessThanOrEqual(2);
    expect(Math.abs(a(10, 12) - 50)).toBeLessThanOrEqual(2);
    expect(Array.from(out.data.subarray(4 * (5 * 20 + 10), 4 * (5 * 20 + 10) + 3))).toEqual([200, 200, 200]);
  });
  it("cutPixels agrandi (k) : identique à upsamplePixels puis cutPixels", () => {
    const src = { w: 8, h: 6, channels: 3 as const, data: Uint8Array.from({ length: 8 * 6 * 3 }, (_, i) => (i * 37) % 256) };
    const rings = [circle(40, 30, 25)];
    expect(cutPixels(src, rings, false, 10)).toEqual(cutPixels(upsamplePixels(src, 10), rings, false));
  });
  it("smoothClip : cercle aplati (sommets sur le cercle) → 256 sommets sur le même cercle ; carré et L inchangés", () => {
    const out = smoothClip(clip([circle(50, 40, 30, 40)]));
    expect(out.rings[0]).toHaveLength(512);
    for (let i = 0; i < 512; i += 2) expect(Math.hypot(out.rings[0]![i]! - 50, out.rings[0]![i + 1]! - 40)).toBeCloseTo(30, 6);
    for (const c of [clip([rectRing(0, 0, 10, 10)]), clip([ell(0, 0, 50)])]) expect(smoothClip(c)).toEqual(c);
  });
  it("cropPixels : rectangle de pixels gardé tel quel", () => {
    const data = Uint8Array.from({ length: 4 * 3 }, (_, i) => i);
    const out = cropPixels({ w: 4, h: 3, channels: 1, data }, [1, 1, 2, 2]);
    expect(out).toEqual({ w: 2, h: 2, channels: 1, data: Uint8Array.from([5, 6, 9, 10]) });
  });
});
