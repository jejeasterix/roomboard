import { describe, expect, it } from "vitest";
import {
  DEFAULT_PREFS, baseInstrument, crisp, dragInstrument, nearestEdge, normDeg, projectOn, snapAngle, toLocal, toWorld,
  twoFinger, zoneAt, type DragCtx, type Edge, type HitShape, type Instrument,
} from "./model";

const inst = (o: Partial<Instrument> = {}): Instrument => ({ ...baseInstrument("ruler", { id: "a", page: "p1", at: [0, 0] }, 100, DEFAULT_PREFS), ...o });
const ctx = (o: Partial<DragCtx> = {}): DragCtx => ({ zoom: 1, scale: { unit: "cm", perMm: 1, cell: null }, snap: false, magnet: () => null, ...o });

describe("modèle des instruments (OH45, DA-1)", () => {
  it("toWorld et toLocal sont inverses ; angle 0 : axes de la page ; 90° : u vers le haut", () => {
    const i = inst({ x: 10, y: 20, angle: 37 });
    const [x, y] = toWorld(i, 30, -12);
    const [lu, lv] = toLocal(i, x, y);
    expect(lu).toBeCloseTo(30, 9);
    expect(lv).toBeCloseTo(-12, 9);
    expect(toWorld(inst(), 5, 3)).toEqual([5, 3]);
    const up = toWorld(inst({ angle: 90 }), 10, 0);
    expect(up[0]).toBeCloseTo(0, 9);
    expect(up[1]).toBeCloseTo(-10, 9);
  });
  it("snapAngle : aimanté à moins de 3° d'un multiple de 15°, coupé : brut, toujours dans [0, 360)", () => {
    expect(snapAngle(31, true)).toBe(30);
    expect(snapAngle(34, true)).toBe(34);
    expect(snapAngle(359, true)).toBe(0);
    expect(snapAngle(31, false)).toBe(31);
    expect(snapAngle(-15, false)).toBe(345);
    expect(normDeg(725)).toBe(5);
  });
  it("projectOn : segment borné à sa longueur ; arc borné à son étendue, extrémité la plus proche", () => {
    const seg: Edge = { kind: "segment", id: "s", a: [0, 0], b: [100, 0], n: [0, -1] };
    expect(projectOn(seg, 50, 7)).toEqual([50, 0]);
    expect(projectOn(seg, 150, 3)).toEqual([100, 0]);
    const arc: Edge = { kind: "arc", id: "r", c: [0, 0], r: 10, from: 0, to: 180 };
    const top = projectOn(arc, 0, -20);
    expect(top[0]).toBeCloseTo(0, 9);
    expect(top[1]).toBeCloseTo(-10, 9);
    const end = projectOn(arc, 5, 5);
    expect(end[0]).toBeCloseTo(10, 9);
    expect(end[1]).toBeCloseTo(0, 9);
  });
  it("nearestEdge : 16 dedans, 24 dehors, hors étendue refusé ; à égalité, l'instrument du dessus gagne", () => {
    const e1: Edge = { kind: "segment", id: "a:top", a: [0, 0], b: [100, 0], n: [0, -1] };
    const e2: Edge = { kind: "segment", id: "b:top", a: [0, 0], b: [100, 0], n: [0, -1] };
    expect(nearestEdge([{ id: "a", edges: [e1] }], 50, 10, 16, 24)?.distance).toBe(10);
    expect(nearestEdge([{ id: "a", edges: [e1] }], 50, -20, 16, 24)?.distance).toBe(20);
    expect(nearestEdge([{ id: "a", edges: [e1] }], 50, -30, 16, 24)).toBeNull();
    expect(nearestEdge([{ id: "a", edges: [e1] }], 50, 20, 16, 24)).toBeNull();
    expect(nearestEdge([{ id: "a", edges: [e1] }], 130, 0, 16, 24)).toBeNull();
    expect(nearestEdge([{ id: "a", edges: [e1] }, { id: "b", edges: [e2] }], 50, 4, 16, 24)?.instrument).toBe("b");
  });
  it("zoneAt : poignée avant bout avant corps ; hors de toute zone : null", () => {
    const shapes: HitShape[] = [
      { zone: "body", kind: "poly", pts: [[0, 0], [100, 0], [100, 50], [0, 50]] },
      { zone: "end-b", kind: "poly", pts: [[80, 0], [110, 0], [110, 50], [80, 50]] },
      { zone: "rotate", kind: "disc", c: [85, 25], r: 10 },
    ];
    expect(zoneAt(shapes, 20, 25)).toBe("body");
    expect(zoneAt(shapes, 105, 25)).toBe("end-b");
    expect(zoneAt(shapes, 85, 25)).toBe("rotate");
    expect(zoneAt(shapes, 200, 25)).toBeNull();
  });
  it("dragInstrument : corps aimanté par ctx.magnet ; poignée : angle dans le sens des maths, calé si demandé", () => {
    const moved = dragInstrument({}, inst(), "body", [0, 0], [7, 3], ctx({ magnet: () => [100, 100] }));
    expect([moved.x, moved.y]).toEqual([100, 100]);
    const free = dragInstrument({}, inst(), "body", [0, 0], [7, 3], ctx());
    expect([free.x, free.y]).toEqual([7, 3]);
    const turned = dragInstrument({}, inst(), "rotate", [10, 0], [0, -10], ctx());
    expect(turned.angle).toBeCloseTo(90, 9);
    const snapped = dragInstrument({}, inst(), "rotate", [10, 0], [10, -5.6], ctx({ snap: true }));
    expect(snapped.angle).toBe(30);
    const other = dragInstrument({ drag: (i) => ({ ...i, size: 42 }) }, inst(), "end-b", [0, 0], [1, 1], ctx());
    expect(other.size).toBe(42);
  });
  it("twoFinger : pivot au milieu des doigts, rotation sans agrandissement", () => {
    const i = twoFinger(inst({ x: 5, y: 20 }), [0, 0], [10, 0], [5, -5], [5, 5], false);
    expect(i.angle).toBeCloseTo(270, 9);
    expect(i.x).toBeCloseTo(-15, 9);
    expect(i.y).toBeCloseTo(0, 9);
    expect(i.size).toBe(100);
  });
  it("crisp : à dpr 2, un trait de 2 px tombe sur un demi-px CSS entier ; à dpr 1, au milieu d'un px", () => {
    expect((crisp(10.3, 2) * 2) % 1).toBe(0);
    expect(crisp(10.3, 1)).toBe(10.5);
  });
});
