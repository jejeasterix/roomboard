import { describe, expect, it } from "vitest";
import { fitWindow, moveWindow, placeBeside, placeBesideOrCascade, resizeWindow, SIDE_GAP, startRect, WINDOW_CASCADE_STEP, type WindowLimits } from "./tool-window";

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

describe("OJ7 : place d'une fenêtre neuve à côté de la précédente", () => {
  const area = { w: 1600, h: 1000 };
  const size = { w: 416, h: 400 };
  const home = { x: 1100, y: 96 };
  const first = { x: 1100, y: 96, w: 416, h: 400 };
  it("la première : à la place de départ", () => {
    expect(placeBeside([], size, home, area)).toEqual(home);
  });
  it("la suivante : à gauche de la précédente, écart de 16 points, même hauteur", () => {
    expect(SIDE_GAP).toBe(16);
    expect(placeBeside([first], size, home, area)).toEqual({ x: 1100 - 16 - 416, y: 96 });
  });
  it("ne se recouvre jamais : chaque fenêtre posée à côté laisse un jour de 16 points", () => {
    const placed = [first];
    for (let i = 0; i < 2; i++) {
      const p = placeBeside(placed, size, home, area)!;
      placed.push({ ...p, ...size });
    }
    const [a, b, c] = placed as [typeof first, typeof first, typeof first];
    expect(a.x - (b.x + b.w)).toBe(16);
    expect(b.x - (c.x + c.w)).toBe(16);
  });
  it("plus de place à gauche : rangée suivante, sous la précédente, à la place de départ", () => {
    const prev = { x: 20, y: 96, w: 416, h: 400 };
    expect(placeBeside([prev], size, home, area)).toEqual({ x: 1100, y: 96 + 400 + 16 });
  });
  it("ni à gauche ni dessous : null (l'appelant retombe en cascade)", () => {
    const prev = { x: 20, y: 500, w: 416, h: 400 };
    expect(placeBeside([prev], size, home, area)).toBeNull();
  });
  it("case non mesurée (0 × 0) : à gauche tant que x reste positif", () => {
    expect(placeBeside([first], size, home, { w: 0, h: 0 })).toEqual({ x: 668, y: 96 });
  });
  it("placeBesideOrCascade : la place à côté quand il y en a une", () => {
    expect(placeBesideOrCascade([first], size, home, area)).toEqual({ x: 1100 - 16 - 416, y: 96 });
  });
  it("placeBesideOrCascade : sans place, cascade depuis la place de départ, vers la gauche et le bas", () => {
    const prev = { x: 20, y: 500, w: 416, h: 400 };
    expect(WINDOW_CASCADE_STEP).toBe(32);
    expect(placeBesideOrCascade([prev], size, home, area)).toEqual({ x: 1100 - 32, y: 96 + 32 });
  });
  it("placeBesideOrCascade : petite case (iPad) : chaque fenêtre en cascade a sa propre place, dans la case", () => {
    const box = { w: 800, h: 760 };
    const sz = { w: 416, h: 560 };
    const start = { x: 384, y: 88 };
    const placed: { x: number; y: number; w: number; h: number }[] = [];
    for (let n = 0; n < 5; n++) placed.push({ ...placeBesideOrCascade(placed, sz, start, box), ...sz });
    expect(placed.map((r) => `${r.x},${r.y}`)).toEqual(["384,88", "352,120", "320,152", "288,184", "384,88"]);
    for (const r of placed) expect(r.x >= 0 && r.y + r.h <= box.h).toBe(true);
  });
});
