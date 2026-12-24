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
    expect(traits).toEqual([{ mode: "retirer", rayon: 10, points: [10, 10, 30, 20], cadre: [0, 0, 200, 100] }]);
    expect(edit.mode()).toBe("brush"); // le pinceau reste armé
  });
  it("aperçu de « Retirer » : le trait en cours est peint comme un passage de gomme (monde)", () => {
    const { edit, on } = setup(1);
    edit.brush({ mode: "retirer", taillePx: 20 }, on);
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

describe("pinceau du fond : correctifs de la relecture (OJ83)", () => {
  const s = (x: number, y: number) => ({ x, y, pressure: 1, tiltX: 0, tiltY: 0, t: 0 });
  const setup = () => {
    const el = { kind: "image", id: "i", transform: [1, 0, 0, 1, 0, 0], image: { asset: "a", w: 200, h: 100 } } as unknown as ImageElement;
    const ctx = { doc: { element: () => el }, camera: () => ({ zoom: 1, tx: 0, ty: 0 }), run: vi.fn(), stateChanged: vi.fn(), requestFrame: vi.fn() };
    const edit = createImageEdit({ ctx: ctx as never, id: "i", setPreview: vi.fn(), colorAt: () => null, closed: vi.fn() });
    const traits: { points: number[] }[] = [];
    return { edit, traits, on: (t: unknown) => void traits.push(t as { points: number[] }) };
  };
  it("un trait qui sort de la photo garde ses vrais points (jamais ramenés sur le bord)", () => {
    const { edit, traits, on } = setup();
    edit.brush({ mode: "retirer", taillePx: 10 }, on);
    edit.gesture.begin(1, [s(190, 10)]);
    edit.gesture.extend(1, [s(400, 10), s(400, 90)], []);
    edit.gesture.close(1, "end");
    expect(traits[0]!.points).toEqual([190, 10, 400, 10, 400, 90]);
  });
  it("changer la taille garde le trait clavier posé et le curseur", () => {
    const { edit, traits, on } = setup();
    edit.brush({ mode: "retirer", taillePx: 10 }, on);
    edit.brushPress();
    edit.brushMove(1, 0);
    edit.brush({ mode: "retirer", taillePx: 30 }, on);
    edit.brushMove(1, 0);
    edit.brushPress();
    expect(traits).toHaveLength(1);
    expect(traits[0]!.points).toEqual([100, 50, 112, 50, 124, 50]);
  });
  it("aperçu de « Garder » : un tracé plein (pas le passage de gomme, qui peint la couleur de la page)", () => {
    const { edit, on } = setup();
    edit.brush({ mode: "garder", taillePx: 20 }, on);
    edit.gesture.begin(1, [s(50, 50)]);
    edit.gesture.extend(1, [s(70, 50)], []);
    const live = edit.gesture.live();
    expect(live.erasers).toHaveLength(0);
    expect(live.strokes.length).toBeGreaterThan(0);
  });
});

describe("pinceau du fond : tour 2 de la relecture (OJ83)", () => {
  it("gros pinceau au clavier : chaque pas de flèche compte ; le trait porte le cadre du rognage", () => {
    const el = { kind: "image", id: "i", transform: [1, 0, 0, 1, 0, 0], image: { asset: "a", w: 200, h: 100, crop: [10, 0, 180, 100] } } as unknown as ImageElement;
    const ctx = { doc: { element: () => el }, camera: () => ({ zoom: 1, tx: 0, ty: 0 }), run: vi.fn(), stateChanged: vi.fn(), requestFrame: vi.fn() };
    const edit = createImageEdit({ ctx: ctx as never, id: "i", setPreview: vi.fn(), colorAt: () => null, closed: vi.fn() });
    const traits: { points: number[]; cadre?: number[] }[] = [];
    edit.brush({ mode: "retirer", taillePx: 120 }, (t) => void traits.push(t as never));
    edit.brushPress();
    edit.brushMove(1, 0);
    edit.brushPress();
    expect(traits[0]!.points).toHaveLength(4);
    expect(traits[0]!.cadre).toEqual([10, 0, 190, 100]);
  });
});

describe("OS15 (E2-8)", () => {
  it("pinceau : l'image est lue une fois par trait, pas à chaque échantillon", () => {
    const el = { kind: "image", id: "i", transform: [1, 0, 0, 1, 0, 0], image: { asset: "a", w: 200, h: 100 } } as unknown as ImageElement;
    const element = vi.fn(() => el);
    const ctx = { doc: { element }, camera: () => ({ zoom: 1, tx: 0, ty: 0 }), run: vi.fn(), stateChanged: vi.fn(), requestFrame: vi.fn() };
    const edit = createImageEdit({ ctx: ctx as never, id: "i", setPreview: vi.fn(), colorAt: () => null, closed: vi.fn() });
    edit.brush({ mode: "garder", taillePx: 8 }, vi.fn());
    const s = (x: number, y: number) => ({ x, y, pressure: 1, tiltX: 0, tiltY: 0, t: 0 });
    edit.gesture.begin(1, [s(10, 10)]);
    element.mockClear();
    edit.gesture.extend(1, [s(20, 10), s(30, 10), s(40, 10)], []);
    edit.gesture.live();
    expect(element).not.toHaveBeenCalled();
  });
});

describe("OS15 (E2-8, relecture)", () => {
  it("retournement en cours de trait au clavier : la suite du trait part sur les pixels retournés", () => {
    let el = { kind: "image", id: "i", transform: [1, 0, 0, 1, 0, 0], image: { asset: "a", w: 200, h: 100 } } as unknown as ImageElement;
    const ctx = { doc: { element: () => el }, camera: () => ({ zoom: 1, tx: 0, ty: 0 }), run: vi.fn(), stateChanged: vi.fn(), requestFrame: vi.fn() };
    const edit = createImageEdit({ ctx: ctx as never, id: "i", setPreview: vi.fn(), colorAt: () => null, closed: vi.fn() });
    const traits: { points: number[] }[] = [];
    edit.brush({ mode: "retirer", taillePx: 10 }, (t) => void traits.push(t as never));
    edit.brushPress(); // posé au centre (100, 50)
    el = { ...el, image: { ...el.image, flipX: true } } as ImageElement;
    edit.changed(1);
    edit.brushMove(5, 0); // affiché x = 160, pixel de la photo x = 40
    edit.brushPress();
    expect(traits[0]!.points).toEqual([100, 50, 40, 50]);
  });
});

describe("OS13 (U2-7) : une écriture du détourage garde les réglages non validés", () => {
  it("keep : la version écrite est gardée, pendant et après l'écriture", () => {
    const el = { kind: "image", id: "i", transform: [1, 0, 0, 1, 0, 0], image: { w: 10, h: 10, asset: "a", name: "a", mime: "image/png" } };
    const ctx = { doc: { element: () => el }, camera: () => ({ zoom: 1, tx: 0, ty: 0 }), run: vi.fn(), stateChanged: vi.fn(), requestFrame: vi.fn() };
    const edit = createImageEdit({ ctx: ctx as never, id: "i", setPreview: vi.fn(), colorAt: () => null, closed: vi.fn() });
    let during = false;
    const change = edit.keep(() => {
      during = edit.keepsDraft(7);
      return { pages: [], ids: [], removed: [], full: false, version: 7 };
    });
    expect([during, edit.keepsDraft(7), edit.keepsDraft(8), change?.version]).toEqual([true, true, false, 7]);
  });
});

describe("OS73 (reste d'E2-8)", () => {
  it("aperçu de « Garder » : d'une image à l'autre, les points déjà tracés ne sont pas recalculés ; même dessin", () => {
    const el = { kind: "image", id: "i", transform: [1, 0, 0, 1, 0, 0], image: { asset: "a", w: 200, h: 100 } } as unknown as ImageElement;
    let zoom = 1;
    const ctx = { doc: { element: () => el }, camera: () => ({ zoom, tx: 0, ty: 0 }), run: vi.fn(), stateChanged: vi.fn(), requestFrame: vi.fn() };
    const edit = createImageEdit({ ctx: ctx as never, id: "i", setPreview: vi.fn(), colorAt: () => null, closed: vi.fn() });
    edit.brush({ mode: "garder", taillePx: 8 }, vi.fn());
    const s = (x: number, y: number) => ({ x, y, pressure: 1, tiltX: 0, tiltY: 0, t: 0 });
    edit.gesture.begin(1, [s(10, 10)]);
    edit.gesture.extend(1, [s(20, 10)], []);
    const first = [...edit.gesture.live().strokes];
    edit.gesture.extend(1, [s(30, 10)], []);
    const next = edit.gesture.live().strokes;
    expect(next).toHaveLength(first.length + 2);
    first.forEach((p, i) => expect(next[i]!.outline).toBe(p.outline));
    // Zoom en cours de trait : le rayon change, tout est refait.
    zoom = 2;
    const zoomed = edit.gesture.live().strokes;
    expect(zoomed).toHaveLength(next.length);
    expect(zoomed[0]!.outline).not.toBe(next[0]?.outline);
  });
});
