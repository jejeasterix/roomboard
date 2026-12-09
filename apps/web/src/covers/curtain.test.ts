import { describe, expect, it } from "vitest";
import type { Camera } from "../engine/camera";
import { BIG_STEP_PX, FULL_CURTAIN, GRAB_PX, HANDLE_PX, STEP_PX, TAB_ORDER, arrowStep, coveredRect, dragEdge, edgeAt, handleSpot, stepEdge } from "./curtain";

const VIEW = { x0: 0, y0: 0, x1: 1000, y1: 600 };
const ID: Camera = { zoom: 1, tx: 0, ty: 0 };
describe("rideau (OH13, #2, #22, #25)", () => {
  it("rideau lancé couvre la vue à tout zoom (Review Focus 1)", () => {
    for (const cam of [ID, { zoom: 0.1, tx: -5000, ty: 300 }, { zoom: 8, tx: 40, ty: -900 }]) expect(coveredRect(FULL_CURTAIN, cam, VIEW)).toEqual(VIEW);
  });
  it("bord du haut à 300 (zoom 0,5, ty 10) : couvert de 160 à 600", () => {
    expect(coveredRect({ ...FULL_CURTAIN, top: 300 }, { zoom: 0.5, tx: 0, ty: 10 }, VIEW)).toEqual({ x0: 0, y0: 160, x1: 1000, y1: 600 });
  });
  it("bord hors de la vue : zone vide → null", () => {
    expect(coveredRect({ ...FULL_CURTAIN, top: 700 }, ID, VIEW)).toBeNull();
  });
  it("edgeAt : à moins de 24 px du bord, n'importe où le long de lui ; plus loin : null", () => {
    const c = { ...FULL_CURTAIN, top: 300 };
    expect(edgeAt(c, ID, VIEW, 900, 300 + GRAB_PX)).toBe("top");
    expect(edgeAt(c, ID, VIEW, 10, 300 - GRAB_PX)).toBe("top");
    expect(edgeAt(c, ID, VIEW, 500, 300 + GRAB_PX + 1)).toBeNull();
  });
  it("dragEdge : le haut ne passe jamais sous le bas (Review Focus 3)", () => {
    expect(dragEdge({ ...FULL_CURTAIN, bottom: 500 }, "top", 800).top).toBe(500);
    expect(dragEdge({ ...FULL_CURTAIN, right: 100 }, "left", 900).left).toBe(100);
    expect(dragEdge({ ...FULL_CURTAIN, top: 400 }, "bottom", 10).bottom).toBe(400);
  });
  it("stepEdge : 20 px d'écran au zoom 2 = 10 unités ; bord absent part du bord de la vue", () => {
    const cam = { zoom: 2, tx: 0, ty: 0 };
    expect(stepEdge({ ...FULL_CURTAIN, top: 100 }, "top", STEP_PX, cam, VIEW).top).toBe(110);
    expect(stepEdge(FULL_CURTAIN, "top", STEP_PX, cam, VIEW).top).toBe(10);
    expect(stepEdge(FULL_CURTAIN, "right", -BIG_STEP_PX, cam, VIEW).right).toBe(450);
  });
  it("arrowStep : flèches de l'axe du bord seulement ; Maj : grand pas", () => {
    expect(arrowStep("top", "ArrowDown", false)).toBe(STEP_PX);
    expect(arrowStep("top", "ArrowUp", true)).toBe(-BIG_STEP_PX);
    expect(arrowStep("top", "ArrowLeft", false)).toBeNull();
    expect(arrowStep("right", "ArrowLeft", false)).toBe(-STEP_PX);
  });
  it("ordre du Tab : haut, droite, bas, gauche", () => {
    expect(TAB_ORDER).toEqual(["top", "right", "bottom", "left"]);
  });
  it("handleSpot : milieu de la partie visible ; glissée hors d'un îlot ; bord à l'écran : 8 px en dedans", () => {
    const r = { x0: 0, y0: 300, x1: 1000, y1: 600 };
    expect(handleSpot("top", r, VIEW, [])).toEqual({ x: 500, y: 300 });
    const s = handleSpot("top", r, VIEW, [{ x: 450, y: 250, w: 100, h: 100 }]);
    expect(s.y).toBe(300);
    expect(Math.abs(s.x - 500)).toBeGreaterThanOrEqual(50 + HANDLE_PX / 2);
    expect(handleSpot("bottom", r, VIEW, [])).toEqual({ x: 500, y: 600 - 8 - HANDLE_PX / 2 });
  });
});
