import { describe, expect, it } from "vitest";
import { COMPASS, arcOfSweep, headOf, hingeOf, pencilOf, sweepStep } from "./compass";
import { DEFAULT_PREFS, dragInstrument, zoneAt, type DragCtx, type Geo, type Instrument } from "./model";

const scale = { unit: "cm" as const, perMm: 6.5, cell: null };
const geo: Geo = { zoom: 1, scale };
const ctx = (o: Partial<DragCtx> = {}): DragCtx => ({ ...geo, snap: false, magnet: () => null, ...o });
const cmp = (o: Partial<Instrument> = {}): Instrument => ({ ...COMPASS.create({ id: "c", page: "pg", at: [100, 100] }, scale, DEFAULT_PREFS), ...o });
const pts = (a: readonly number[]) => Array.from({ length: a.length / 3 }, (_, k) => [a[3 * k]!, a[3 * k + 1]!] as const);

describe("Compas (OH45, #23)", () => {
  it("rayon 4 cm ; aucun bord ne guide le Stylo ; « 4 cm »", () => {
    expect(cmp().size).toBe(260);
    expect(COMPASS.edges(cmp(), geo)).toEqual([]);
    expect(COMPASS.measure(cmp(), scale, null)).toBe("4 cm");
  });
  it("zones : pointe, crayon, charnière, tête", () => {
    const i = cmp();
    const z = (p: readonly [number, number]) => zoneAt(COMPASS.hitShapes(i, geo), p[0], p[1]);
    expect(z([100, 100])).toBe("point");
    expect(z(pencilOf(i))).toBe("pencil");
    expect(z(hingeOf(i, geo))).toBe("hinge");
    expect(z(headOf(i, geo))).toBe("head");
  });
  it("charnière tirée de 1 cm vers la mine : rayon + 2 cm, « 6 cm » ; bornes 0,5 et 40 cm", () => {
    const h = hingeOf(cmp(), geo);
    const i = dragInstrument(COMPASS, cmp(), "hinge", h, [h[0] + 65, h[1]], ctx());
    expect(COMPASS.measure(i, scale, "hinge")).toBe("6 cm");
    expect(dragInstrument(COMPASS, cmp(), "hinge", h, [h[0] - 5000, h[1]], ctx()).size).toBe(32.5);
    expect(dragInstrument(COMPASS, cmp(), "hinge", h, [h[0] + 5000, h[1]], ctx()).size).toBe(2600);
  });
  it("aimant : la mine va au nœud ; rayon et angle suivent", () => {
    const h = hingeOf(cmp(), geo);
    const i = dragInstrument(COMPASS, cmp(), "hinge", h, [h[0] + 10, h[1]], ctx({ magnet: () => [400, -300] }));
    expect(i.size).toBeCloseTo(500, 6);
    expect(i.angle).toBeCloseTo(53.13, 2);
  });
  it("crayon tourné d'un quart de tour : angle 90 (tourner est commun) ; tête : idem, sans tracé", () => {
    expect(dragInstrument(COMPASS, cmp(), "pencil", pencilOf(cmp()), [100, -160], ctx()).angle).toBeCloseTo(90, 6);
    expect(dragInstrument(COMPASS, cmp(), "head", [360, 100], [100, -160], ctx()).angle).toBeCloseTo(90, 6);
  });
  it("Entrée : un cercle fermé autour de la pointe", () => {
    const c = pts(COMPASS.trace(cmp(), geo)!);
    for (const [x, y] of c) expect(Math.hypot(x - 100, y - 100)).toBeCloseTo(260, 6);
    expect(c[0]![0]).toBeCloseTo(c.at(-1)![0], 6);
    expect(c[0]![1]).toBeCloseTo(c.at(-1)![1], 6);
  });
  it("arcOfSweep : quart de tour depuis l'angle de départ ; un tour ou plus : cercle fermé ; sous 1° : rien ; sweepStep signé", () => {
    const q = pts(arcOfSweep(cmp(), 90, 1)!);
    expect(q[0]![0]).toBeCloseTo(360, 6);
    expect(q.at(-1)![1]).toBeCloseTo(-160, 6);
    const full = pts(arcOfSweep(cmp(), 400, 1)!);
    expect(full[0]![0]).toBeCloseTo(full.at(-1)![0], 6);
    expect(arcOfSweep(cmp(), 0.5, 1)).toBeNull();
    expect(sweepStep(350, 10)).toBeCloseTo(20, 9);
    expect(sweepStep(10, 350)).toBeCloseTo(-20, 9);
  });
  it("+ et − : 5 mm ; page à grille en cases : une case", () => {
    expect(COMPASS.adjust(cmp(), 1, scale).size).toBe(292.5);
    expect(COMPASS.adjust(cmp(), 1, { unit: "cases", perMm: 6.5, cell: 50 }).size).toBe(310);
  });
});
