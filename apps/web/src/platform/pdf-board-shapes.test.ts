import { describe, expect, it } from "vitest";
import type { Gradient } from "../core/api";
import { colorAt } from "../core/gradient";
import { cutObjects, subpathObjects } from "./pdf-board-shapes";
import type { PdfSubpath } from "./pdf-objects";

const S = 2;
const GRAD: Gradient = { kind: "linear", m: [1, 0, 0, 1, 0, 0], x0: 100, y0: 0, r0: 0, x1: 300, y1: 0, r1: 0, stops: [{ offset: 0, color: "#ff0000" }, { offset: 1, color: "#0000ff" }] };
const RECT: PdfSubpath = { kind: "rect", points: [100, 100, 300, 200], closed: true, box: [100, 100, 200, 100] };
const POLY: PdfSubpath = { kind: "poly", points: [100, 100, 300, 100, 200, 200], closed: true, box: [100, 100, 200, 100] };
const MID = colorAt(GRAD, 0.5);

describe("OH68 : liseré d'une forme à dégradé (repli : le cœur refuse une largeur 0 au SetStyle)", () => {
  it("dégradé sans contour source : contour de largeur quasi nulle (0,05, ne grossit pas la forme) à la couleur du premier arrêt, pas la couleur médiane", () => {
    for (const sub of [RECT, POLY]) {
      const [o] = subpathObjects(sub, MID, null, 0, S, null, GRAD);
      expect(o).toMatchObject({ color: "#ff0000", width: 0.05 * S, gradient: GRAD });
    }
  });
  it("dégradé avec contour source : le contour est gardé", () => {
    const [o] = subpathObjects(RECT, MID, "#00ff00", 2, S, null, GRAD);
    expect(o).toMatchObject({ color: "#00ff00", width: 2 * S });
  });
  it("aplat sans dégradé ni contour : inchangé (contour de la couleur du remplissage)", () => {
    const [o] = subpathObjects(RECT, "#123456", null, 0, S, null);
    expect(o).toMatchObject({ color: "#123456", width: 0.5 * S, fill: "#123456" });
  });
});

describe("très long tracé sous un détourage (P2-7)", () => {
  it("300 000 points : pas de débordement de pile", () => {
    const points: number[] = [];
    for (let i = 0; i < 300_000; i++) points.push(i / 1000, (i % 2) * 5);
    const sub: PdfSubpath = { kind: "poly", points, closed: false, box: [0, 0, 300, 5] };
    const q = { op: 0, order: 0, fill: null, stroke: "#000000", width: 1, fillAlpha: 1, strokeAlpha: 1, subpaths: [sub] };
    expect(cutObjects(q, [-1, -1, 400, -1, 400, 10, -1, 10], null, "#000000", 1, 1, null).length).toBeGreaterThan(0);
  });
});
