import { describe, expect, it } from "vitest";
import { SPOT_DEFAULT, SPOT_MIN, handleOf, moveBy, newSpotlight, resizeAxis, resizeTo, scaleSpot, shadedAt, toggleShape, withShade, zoneAt } from "./spotlight";

const ID = { zoom: 1, tx: 0, ty: 0 };
const S = { shape: "round" as const, x: 100, y: 100, w: 200, h: 200, shade: 0.75 };
describe("projecteur (OH13, #3, #23, #26)", () => {
  it("newSpotlight : rond de 400 unités au centre de la vue, ombre 0,75 (H2-8)", () => {
    expect(newSpotlight({ zoom: 0.5, tx: 0, ty: 0 }, 1000, 600)).toEqual({ shape: "round", x: 1000 - SPOT_DEFAULT / 2, y: 600 - SPOT_DEFAULT / 2, w: SPOT_DEFAULT, h: SPOT_DEFAULT, shade: 0.75 });
  });
  it("zoneAt : dedans, poignée (45° en bas à droite), dehors", () => {
    expect(zoneAt(S, ID, 200, 200)).toBe("inside");
    const [hx, hy] = handleOf(S, ID);
    expect(zoneAt(S, ID, hx, hy)).toBe("edge");
    expect(zoneAt(S, ID, 20, 20)).toBeNull();
  });
  it("shadedAt : vrai hors du rond, faux dedans ; rectangle : coins dedans", () => {
    expect(shadedAt(S, ID, 105, 105)).toBe(true);
    expect(shadedAt(S, ID, 200, 200)).toBe(false);
    expect(shadedAt({ ...S, shape: "rect" }, ID, 105, 105)).toBe(false);
  });
  it("moveBy, scaleSpot (centre gardé), taille minimale", () => {
    expect(moveBy(S, 10, -5)).toMatchObject({ x: 110, y: 95 });
    expect(scaleSpot(S, 1.1)).toMatchObject({ w: 220, h: 220, x: 90, y: 90 });
    expect(scaleSpot({ ...S, w: 41, h: 41 }, 1 / 2).w).toBe(SPOT_MIN);
  });
  it("resizeTo : rond, rayon = distance au centre ; rectangle : coin bas droit", () => {
    expect(resizeTo(S, 400, 200)).toMatchObject({ w: 400, h: 400, x: 0, y: 0 });
    expect(resizeTo({ ...S, shape: "rect" }, 500, 250)).toMatchObject({ x: 100, y: 100, w: 400, h: 150 });
  });
  it("resizeAxis : rectangle seul ; rond inchangé", () => {
    expect(resizeAxis({ ...S, shape: "rect" }, 20, -30)).toMatchObject({ w: 220, h: 170 });
    expect(resizeAxis(S, 20, -30)).toEqual(S);
  });
  it("toggleShape : rond → rectangle même cadre ; rectangle → cercle centré du petit côté", () => {
    expect(toggleShape(S)).toEqual({ ...S, shape: "rect" });
    expect(toggleShape({ ...S, shape: "rect", w: 300, h: 100 })).toEqual({ ...S, shape: "round", x: 200, y: 100, w: 100, h: 100 });
  });
  it("withShade : borné à 0,3 – 1, pas de 0,05", () => {
    expect(withShade(S, 0.1).shade).toBe(0.3);
    expect(withShade(S, 1.4).shade).toBe(1);
    expect(withShade(S, 0.62).shade).toBe(0.6);
  });
});
