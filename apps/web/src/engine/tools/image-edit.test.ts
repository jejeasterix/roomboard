import { describe, expect, it, vi } from "vitest";
import type { ImageElement } from "../../core/api";
import { createImageEdit, dragFrame } from "./image-edit";

const from = { x0: 10, y0: 10, x1: 110, y1: 60 };
describe("cadre de rognage (I28)", () => {
  it("poignée sud-est : bords est et sud, bornés à l'image", () => {
    expect(dragFrame({ handle: "se", start: [110, 60], from }, -40, -30, 200, 100)).toEqual({ x0: 10, y0: 10, x1: 70, y1: 30 });
    expect(dragFrame({ handle: "se", start: [110, 60], from }, 500, 500, 200, 100)).toEqual({ x0: 10, y0: 10, x1: 200, y1: 100 });
    expect(dragFrame({ handle: "nw", start: [10, 10], from }, -50, -50, 200, 100)).toEqual({ x0: 0, y0: 0, x1: 110, y1: 60 });
  });
  it("intérieur : déplacement borné à l'image", () => {
    expect(dragFrame({ handle: "move", start: [50, 30], from }, 500, -500, 200, 100)).toEqual({ x0: 100, y0: 0, x1: 200, y1: 50 });
  });
  it("jamais moins d'une unité", () => {
    expect(dragFrame({ handle: "e", start: [110, 30], from }, -500, 0, 200, 100)).toEqual({ x0: 10, y0: 10, x1: 11, y1: 60 });
    expect(dragFrame({ handle: "n", start: [60, 10], from }, 0, 500, 200, 100)).toEqual({ x0: 10, y0: 59, x1: 110, y1: 60 });
  });
});

describe("pipette avec point source (OG23, T12)", () => {
  it("pickPoint rend le point source", async () => {
    const el = { kind: "image", id: "i", transform: [1, 0, 0, 1, 0, 0], image: { asset: "a", w: 200, h: 100 } } as unknown as ImageElement;
    const ctx = { doc: { element: () => el }, camera: () => ({ zoom: 1, tx: 0, ty: 0 }), run: vi.fn(), stateChanged: vi.fn(), requestFrame: vi.fn() };
    const edit = createImageEdit({ ctx: ctx as never, id: "i", setPreview: vi.fn(), colorAt: () => "#102030", closed: vi.fn() });
    const p = edit.pickPoint();
    edit.gesture.begin(1, [{ x: 50.4, y: 20.7, pressure: 1, tiltX: 0, tiltY: 0, t: 0 }]);
    expect(await p).toEqual({ color: "#102030", x: 50, y: 20 });
    const q = edit.pick();
    edit.gesture.begin(1, [{ x: 10, y: 10, pressure: 1, tiltX: 0, tiltY: 0, t: 0 }]);
    expect(await q).toBe("#102030");
  });
});

describe("pinceau du fond (OJ83, D7, D12)", () => {
  const s = (x: number, y: number) => ({ x, y, pressure: 1, tiltX: 0, tiltY: 0, t: 0 });
  const setup = (zoom = 1) => {
    const el = { kind: "image", id: "i", transform: [1, 0, 0, 1, 0, 0], image: { asset: "a", w: 200, h: 100 } } as unknown as ImageElement;
    const ctx = { doc: { element: () => el }, camera: () => ({ zoom, tx: 0, ty: 0 }), run: vi.fn(), stateChanged: vi.fn(), requestFrame: vi.fn() };
    const edit = createImageEdit({ ctx: ctx as never, id: "i", setPreview: vi.fn(), colorAt: () => null, closed: vi.fn() });
    const traits: unknown[] = [];
    return { edit, ctx, traits, on: (t: unknown) => traits.push(t) };
  };
  it("un geste sur l'image rend un trait en pixels de la photo, rayon en pixels de la photo", () => {
    const { edit, traits, on } = setup(2);
    edit.brush({ mode: "retirer", taillePx: 40 }, on);
    expect(edit.mode()).toBe("brush");
    edit.gesture.begin(1, [s(20, 20)]);
    expect(edit.gesture.active()).toBe(true);
    edit.gesture.extend(1, [s(60, 40)], []);
    edit.gesture.close(1, "end");
    expect(traits).toEqual([{ mode: "retirer", rayon: 10, points: [10, 10, 30, 20] }]);
    expect(edit.mode()).toBe("brush"); // le pinceau reste armé
  });
  it("aperçu : le trait en cours est peint comme un passage de gomme (monde)", () => {
    const { edit, on } = setup(1);
    edit.brush({ mode: "garder", taillePx: 20 }, on);
    edit.gesture.begin(1, [s(5, 5)]);
    const live = edit.gesture.live();
    expect(live.erasers).toHaveLength(1);
    expect(Array.from(live.erasers[0]!.path)).toEqual([5, 5]);
    expect(live.erasers[0]!.radius).toBe(10);
  });
  it("clavier : flèches déplacent le pinceau, P pose puis lève (un trait)", () => {
    const { edit, traits, on } = setup(1);
    edit.brush({ mode: "retirer", taillePx: 10 }, on);
    expect(edit.brushPress()).toBe(true); // posé au centre de l'image
    expect(edit.brushMove(1, 0)).toBe(true);
    expect(edit.brushPress()).toBe(true); // levé : le trait part
    expect(traits).toHaveLength(1);
    const t = traits[0] as { points: number[] };
    expect(t.points.slice(0, 2)).toEqual([100, 50]);
    expect(t.points[2]!).toBeGreaterThan(100);
  });
  it("Échap (cancelMode) pendant un trait clavier : rien n'est rendu ; le pinceau désarmé, mode idle", () => {
    const { edit, traits, on } = setup(1);
    edit.brush({ mode: "retirer", taillePx: 10 }, on);
    edit.brushPress();
    edit.cancelMode();
    expect(traits).toHaveLength(0);
    expect(edit.mode()).toBe("idle");
    expect(edit.brushMove(1, 0)).toBe(false);
  });
  it("hors mode pinceau, flèches et P ne sont pas pris", () => {
    const { edit } = setup(1);
    expect(edit.brushMove(1, 0)).toBe(false);
    expect(edit.brushPress()).toBe(false);
  });
});
