import { describe, expect, it } from "vitest";
import { barSpot, dragFrame, frameKey, fullFrame, PHOTO_MAX_SIDE, PHOTO_MIN, PHOTO_SCALE, PHOTO_SHIFT, photoPixels, photoPlacement, worldFrame } from "./photo";

const view = { w: 1000, h: 600 };

describe("OH17 O18 : cadre de la Photo (px de la scène)", () => {
  it("un glisser donne le cadre des deux points, dans tous les sens, borné à la scène", () => {
    expect(dragFrame([100, 80], [300, 200], view)).toEqual({ x: 100, y: 80, w: 200, h: 120 });
    expect(dragFrame([300, 200], [100, 80], view)).toEqual({ x: 100, y: 80, w: 200, h: 120 });
    expect(dragFrame([900, 500], [1200, 700], view)).toEqual({ x: 900, y: 500, w: 100, h: 100 });
    expect(dragFrame([-50, -10], [20, 30], view)).toEqual({ x: 0, y: 0, w: 20, h: 30 });
  });
  it("la touche prend la vue entière", () => {
    expect(fullFrame(view)).toEqual({ x: 0, y: 0, w: 1000, h: 600 });
  });
  it("flèches : déplacent le cadre, borné à la scène ; Maj+flèches : changent sa taille, jamais sous le minimum", () => {
    const f = { x: 100, y: 100, w: 200, h: 100 };
    expect(frameKey(f, "ArrowRight", false, view)).toEqual({ ...f, x: 110 });
    expect(frameKey(f, "ArrowUp", false, view)).toEqual({ ...f, y: 90 });
    expect(frameKey({ ...f, x: 795 }, "ArrowRight", false, view)).toEqual({ ...f, x: 800 });
    expect(frameKey(f, "ArrowRight", true, view)).toEqual({ ...f, w: 210 });
    expect(frameKey(f, "ArrowDown", true, view)).toEqual({ ...f, h: 110 });
    expect(frameKey(f, "ArrowLeft", true, view)).toEqual({ ...f, w: 190 });
    expect(frameKey({ ...f, h: PHOTO_MIN }, "ArrowUp", true, view)).toEqual({ ...f, h: PHOTO_MIN });
    expect(frameKey({ ...f, x: 900, w: 100 }, "ArrowRight", true, view)).toEqual({ ...f, x: 900, w: 100 });
    expect(frameKey(f, "a", false, view)).toBeNull();
  });
  it("taille de l'image : deux pixels par pixel de la scène, le grand côté borné", () => {
    expect(PHOTO_SCALE).toBe(2);
    expect(photoPixels({ x: 0, y: 0, w: 300, h: 150 })).toEqual({ w: 600, h: 300, scale: 2 });
    const big = photoPixels({ x: 0, y: 0, w: 4000, h: 1000 });
    expect(big.w).toBe(PHOTO_MAX_SIDE);
    expect(big.h).toBe(PHOTO_MAX_SIDE / 4);
    expect(big.scale).toBeCloseTo(PHOTO_MAX_SIDE / 4000);
  });
  it("cadre du monde par la caméra ; « Sur cette page » : même taille, décalée pour se voir", () => {
    const cam = { zoom: 2, tx: 100, ty: 50 };
    expect(worldFrame({ x: 100, y: 50, w: 200, h: 100 }, cam)).toEqual({ x0: 0, y0: 0, x1: 100, y1: 50 });
    const m = photoPlacement({ x0: 0, y0: 0, x1: 100, y1: 50 }, { w: 400, h: 200 }, PHOTO_SHIFT / cam.zoom);
    expect(m).toEqual([0.25, 0, 0, 0.25, PHOTO_SHIFT / 2, PHOTO_SHIFT / 2]);
  });
});

describe("OH17 O18 : place de la barre des choix", () => {
  const bar = { w: 300, h: 56 };
  it("sous le cadre, calée sur son bord gauche et gardée dans la scène ; au-dessus si le bas manque ; dedans si les deux manquent", () => {
    expect(barSpot({ x: 100, y: 100, w: 200, h: 100 }, bar, view)).toEqual({ x: 100, y: 208 });
    expect(barSpot({ x: 0, y: 100, w: 100, h: 100 }, bar, view)).toEqual({ x: 8, y: 208 });
    expect(barSpot({ x: 900, y: 100, w: 100, h: 100 }, bar, view)).toEqual({ x: 692, y: 208 });
    expect(barSpot({ x: 100, y: 500, w: 200, h: 80 }, bar, view)).toEqual({ x: 100, y: 436 });
    expect(barSpot({ x: 0, y: 0, w: 1000, h: 600 }, bar, view)).toEqual({ x: 8, y: 536 });
  });
});
