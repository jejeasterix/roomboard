import { describe, expect, it } from "vitest";
import { fitWindow, moveWindow, resizeWindow, startRect, type WindowLimits } from "./tool-window";

const LIM: WindowLimits = { min: { w: 384, h: 520 }, area: { w: 1280, h: 800 } };
const R = { x: 848, y: 88, w: 416, h: 560 };
describe("géométrie d'une fenêtre d'outil (OH14, DA-1, #9)", () => {
  it("startRect : coin haut droit, à 16 du bord droit, haut donné", () => {
    expect(startRect({ w: 1280, h: 800 }, 88, { w: 416, h: 560 })).toEqual(R);
    expect(startRect({ w: 0, h: 0 }, 88, { w: 416, h: 560 }).x).toBe(0);
  });
  it("moveWindow : bornée dans la case (placeWithin)", () => {
    expect(moveWindow(R, { x: -50, y: 900 }, LIM)).toEqual({ x: 0, y: 240, w: 416, h: 560 });
  });
  it("moveWindow : points entiers", () => {
    expect(moveWindow(R, { x: 10.6, y: 20.2 }, LIM)).toEqual({ x: 11, y: 20, w: 416, h: 560 });
  });
  it("resizeWindow : jamais sous la plus petite (384 × 520)", () => {
    expect(resizeWindow(R, -100, -100, LIM)).toMatchObject({ w: 384, h: 520 });
  });
  it("resizeWindow : la plus grande laisse 32 de la case", () => {
    expect(resizeWindow({ ...R, x: 0, y: 0 }, 5000, 5000, LIM)).toEqual({ x: 0, y: 0, w: 1248, h: 768 });
  });
  it("resizeWindow qui déborde : la fenêtre recule dans la case", () => {
    expect(resizeWindow(R, 120, 0, LIM)).toEqual({ x: 744, y: 88, w: 536, h: 560 });
  });
  it("fitWindow : case rétrécie, la fenêtre rentre (redimensionnement de l'application)", () => {
    expect(fitWindow(R, { min: LIM.min, area: { w: 800, h: 600 } })).toEqual({ x: 384, y: 40, w: 416, h: 560 });
    expect(fitWindow({ ...R, w: 900, h: 700 }, { min: LIM.min, area: { w: 800, h: 600 } })).toMatchObject({ w: 768, h: 568 });
  });
  it("case sans mise en page (0 × 0) : rien à borner", () => {
    const free: WindowLimits = { min: LIM.min, area: { w: 0, h: 0 } };
    expect(moveWindow(R, { x: 5, y: 6 }, free)).toEqual({ x: 5, y: 6, w: 416, h: 560 });
    expect(resizeWindow(R, 100, 100, free)).toMatchObject({ w: 516, h: 660 });
  });
});
