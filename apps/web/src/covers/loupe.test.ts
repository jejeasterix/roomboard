import { describe, expect, it } from "vitest";
import { LOUPE_R, loupeHandle, loupeZoneAt, moveLoupe, newLoupe, pinchZoom, resizeLoupe, sourceRect, zoomStep } from "./loupe";

describe("loupe (OH13, #24, #27)", () => {
  it("newLoupe : centre de la vue, rayon 120, ×2", () => {
    expect(newLoupe(1000, 600)).toEqual({ x: 500, y: 300, r: LOUPE_R.default, zoom: 2 });
  });
  it("zoomStep : ×2 → ×3 → ×4, borné", () => {
    expect(zoomStep(2, 1)).toBe(3);
    expect(zoomStep(4, 1)).toBe(4);
    expect(zoomStep(2, -1)).toBe(2);
  });
  it("pinchZoom : par paliers, arrondi, borné", () => {
    expect(pinchZoom(2, 1.6)).toBe(3);
    expect(pinchZoom(2, 2.1)).toBe(4);
    expect(pinchZoom(3, 0.3)).toBe(2);
  });
  it("resizeLoupe : rayon de 60 à 300", () => {
    expect(resizeLoupe(newLoupe(1000, 600), 20).r).toBe(60);
    expect(resizeLoupe(newLoupe(1000, 600), 999).r).toBe(300);
  });
  it("loupeZoneAt : dedans, poignée, dehors ; moveLoupe", () => {
    const l = newLoupe(1000, 600);
    expect(loupeZoneAt(l, 500, 300)).toBe("inside");
    expect(loupeZoneAt(l, ...loupeHandle(l))).toBe("edge");
    expect(loupeZoneAt(l, 10, 10)).toBeNull();
    expect(moveLoupe(l, 5, 6)).toMatchObject({ x: 505, y: 306 });
  });
  it("sourceRect : carré de 2r / zoom autour du centre, en pixels de toile", () => {
    expect(sourceRect({ x: 500, y: 300, r: 120, zoom: 2 }, 2)).toEqual({ sx: 880, sy: 480, sw: 240, sh: 240 });
  });
});
