import { describe, expect, it } from "vitest";
import type { Gradient, GradientRaw, ShapeData } from "./api";
import {
  colorAt, decodeGradient, encodeGradient, gradientFrame, gradientParts, gradientSvg, reduceStops, toUnit, validGradient,
} from "./gradient";
import { applyMatrix, composeMatrix } from "./shapes";

const head = (kind: string = "linear"): (string | number)[] => [kind, 1, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0, 0];
const lin: GradientRaw = [...head(), 0, "#ff0000", 1, "#0000ff"];
const edit = (k: number, v: string | number): GradientRaw => { const c = [...lin]; c[k] = v; return c; };

describe("OH68 gradient", () => {
  it("OH68 validGradient refuse une matrice au déterminant non fini, comme le cœur", () => {
    const big: GradientRaw = ["linear", 1e200, 1e200, 1e200, 1e200, 0, 0, 0, 0, 0, 1, 0, 0, 0, "#ff0000", 1, "#0000ff"];
    expect(validGradient(big)).toBe(false);
  });
  it("OH68 validGradient accepte un linéaire de 2 arrêts et refuse les cas hors contrat", () => {
    expect(validGradient(lin)).toBe(true);
    expect(validGradient(edit(0, "conic"))).toBe(false);
    expect(validGradient([...head(), 0, "#ff0000"])).toBe(false);
    const many: (string | number)[] = head();
    for (let k = 0; k < 33; k++) many.push(k / 32, "#000000");
    expect(validGradient(many)).toBe(false);
    expect(validGradient(many.slice(0, 13 + 64))).toBe(true);
    expect(validGradient([...head(), 0.6, "#ff0000", 0.4, "#0000ff"])).toBe(false);
    expect(validGradient(edit(14, "#ABCDEF"))).toBe(false);
    expect(validGradient([...lin.slice(0, 1), 1, 1, 1, 1, ...lin.slice(5)])).toBe(false);
    expect(validGradient(edit(7, 10_001))).toBe(false);
    expect(validGradient(edit(7, -10_001))).toBe(false);
    const rad = [...lin]; rad[0] = "radial"; rad[9] = 0; rad[12] = 0;
    expect(validGradient(rad)).toBe(false);
    rad[12] = 5;
    expect(validGradient(rad)).toBe(true);
    expect(validGradient("linear")).toBe(false);
  });

  it("OH68 encode(decode(raw)) redonne raw ; décodage illisible : null", () => {
    expect(encodeGradient(decodeGradient(lin)!)).toEqual(lin);
    expect(decodeGradient(["linear"])).toBeNull();
    expect(decodeGradient(undefined)).toBeNull();
  });

  it("OH68 colorAt interpole et borne", () => {
    const g = decodeGradient(lin)!;
    expect(colorAt(g, 0.5)).toBe("#800080");
    expect(colorAt(g, -1)).toBe("#ff0000");
    expect(colorAt(g, 2)).toBe("#0000ff");
  });

  it("OH68 reduceStops réduit 840 arrêts linéaires à 2 et respecte max", () => {
    const g = decodeGradient(lin)!;
    const dense = Array.from({ length: 840 }, (_, k) => ({ offset: k / 839, color: colorAt(g, k / 839) }));
    expect(reduceStops(dense)).toHaveLength(2);
    const wavy = Array.from({ length: 200 }, (_, k) => ({ offset: k / 199, color: k % 2 === 0 ? "#000000" : "#ffffff" }));
    expect(reduceStops(wavy, 32).length).toBeLessThanOrEqual(32);
    expect(reduceStops(wavy, 8).length).toBeLessThanOrEqual(8);
  });

  it("OH68 gradientFrame : rectangle et ligne fermée", () => {
    const rect: ShapeData = { shape: "rect", w: 200, h: 100, fill: "#fff" };
    expect(gradientFrame(rect)).toEqual([200, 0, 0, 100, 0, 0]);
    const poly: ShapeData = { shape: "line", w: 100, h: 40, fill: "#fff", points: [50, -20], polygon: true };
    expect(gradientFrame(poly)).toEqual([100, 0, 0, 60, 0, -20]);
  });

  it("OH68 toUnit conserve le point d'origine et borne les coordonnées", () => {
    const frame = gradientFrame({ shape: "rect", w: 200, h: 100, fill: null });
    const g: Gradient = { ...decodeGradient(lin)!, m: [0.5, 0, 0, 0.5, 10, 20], x0: 4, y0: 6, x1: 40, y1: 60 };
    const u = toUnit(g, frame)!;
    expect(applyMatrix(composeMatrix(frame, u.m), u.x0, u.y0)).toEqual(applyMatrix(g.m, g.x0, g.y0).map((v) => expect.closeTo(v, 6)));
    const far: Gradient = { ...decodeGradient(lin)!, x0: 50_000, y0: 0, x1: -50_000, y1: 20_000 };
    const v = toUnit(far, frame)!;
    for (const c of [v.x0, v.y0, v.r0, v.x1, v.y1, v.r1]) expect(Math.abs(c)).toBeLessThanOrEqual(10_000);
    const before = applyMatrix(far.m, far.x1, far.y1);
    const after = applyMatrix(composeMatrix(frame, v.m), v.x1, v.y1);
    expect(after[0]).toBeCloseTo(before[0], 4);
    expect(after[1]).toBeCloseTo(before[1], 4);
    expect(toUnit(far, [0, 0, 0, 0, 0, 0])).toBeNull();
  });

  it("OH68 gradientSvg écrit le linéaire en SVG autonome", () => {
    const svg = gradientSvg(decodeGradient(lin)!, 1920, 1080);
    expect(svg).toContain("<linearGradient");
    expect(svg).toContain('gradientTransform="matrix(');
    expect(svg.match(/<stop /g)).toHaveLength(2);
    expect(svg).toContain('width="1920"');
  });

  it("OH68 gradientParts sépare nombres et couleurs", () => {
    const p = gradientParts(lin);
    expect(p.nums[0]).toBe(0);
    expect(p.nums).toHaveLength(13 + 2);
    expect(p.colors).toEqual(["#ff0000", "#0000ff"]);
    const rad = [...lin]; rad[0] = "radial";
    expect(gradientParts(rad).nums[0]).toBe(1);
    const bad = gradientParts("x");
    expect(bad.nums).toHaveLength(1);
    expect(Number.isNaN(bad.nums[0])).toBe(true);
  });
});
