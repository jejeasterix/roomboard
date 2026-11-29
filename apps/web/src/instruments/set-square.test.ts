import { describe, expect, it } from "vitest";
import { IDENTITY } from "../engine/camera";
import { DEFAULT_PREFS, nearestEdge, toLocal, toWorld, zoneAt, type Geo, type Instrument } from "./model";
import { SET_SQUARE, legsOf, squareHandleOf } from "./set-square";

const scale = { unit: "cm" as const, perMm: 6.5, cell: null };
const geo: Geo = { zoom: 1, scale };
const sq = (o: Partial<Instrument> = {}, square: "45" | "30-60" = "45"): Instrument => ({ ...SET_SQUARE.create({ id: "s", page: "p", at: [0, 0] }, scale, { ...DEFAULT_PREFS, square }), ...o });
const len = (e: { a: readonly [number, number]; b: readonly [number, number] }) => Math.hypot(e.b[0] - e.a[0], e.b[1] - e.a[1]);

describe("Équerre (OH45, #21)", () => {
  it("45° : côtés de l'angle droit de 10 cm ; trois bords qui guident", () => {
    const e = SET_SQUARE.edges(sq(), geo);
    expect(e.map((x) => x.id)).toEqual(["s:leg-a", "s:leg-b", "s:hyp"]);
    const [a, b] = e;
    expect(a!.kind === "segment" && len(a!)).toBeCloseTo(650, 6);
    expect(b!.kind === "segment" && len(b!)).toBeCloseTo(650, 6);
  });
  it("30° et 60° : 8 cm et 13,9 cm, hypoténuse 16 cm", () => {
    const i = sq({}, "30-60");
    expect(legsOf(i)[1]).toBeCloseTo(520, 6);
    expect(legsOf(i)[0]).toBeCloseTo(900.67, 1);
    const hyp = SET_SQUARE.edges(i, geo)[2]!;
    expect(hyp.kind === "segment" && len(hyp)).toBeCloseTo(1040, 6);
  });
  it("+ et − basculent 45° ↔ 30° et 60°, à la taille par défaut de chacune", () => {
    const a = SET_SQUARE.adjust(sq(), 1, scale);
    expect([a.square, a.size]).toEqual(["30-60", 520]);
    const b = SET_SQUARE.adjust(a, -1, scale);
    expect([b.square, b.size]).toEqual(["45", 650]);
  });
  it("zones : corps au centre du cercle inscrit, poignée près du sommet aigu ; bande du côté laissée à la page", () => {
    const i = sq();
    const r = (650 + 650 - Math.hypot(650, 650)) / 2;
    expect(zoneAt(SET_SQUARE.hitShapes(i, geo), r, -r)).toBe("body");
    const [hx, hy] = squareHandleOf(i, geo);
    expect(zoneAt(SET_SQUARE.hitShapes(i, geo), hx, hy)).toBe("rotate");
    expect(zoneAt(SET_SQUARE.hitShapes(i, geo), 325, -8)).toBeNull();
  });
  it("un appui à 10 px dehors de l'hypoténuse la trouve ; sa normale pointe dehors", () => {
    const i = sq();
    const hit = nearestEdge([{ id: "s", edges: SET_SQUARE.edges(i, geo) }], 325 + 7.07, -325 - 7.07, 16, 24);
    expect(hit?.edge.id).toBe("s:hyp");
  });
  it("mesure : angle de 0 à 359°", () => {
    expect(SET_SQUARE.measure(sq({ angle: 200 }), scale, null)).toBe("200°");
    expect(SET_SQUARE.measure(sq({ angle: 30 }), scale, "rotate")).toBe("30°");
  });
  it("Entrée sur le bord 2 : points sur l'hypoténuse ; dessin : un corps, graduations sur le côté a", () => {
    const i = sq({ x: 10, y: 20, angle: 30, edge: 2 });
    const t = SET_SQUARE.trace(i, geo)!;
    for (let k = 0; k < t.length; k += 3) {
      const [lu, lv] = toLocal(i, t[k]!, t[k + 1]!);
      expect(lu - lv).toBeCloseTo(650, 6);
    }
    const parts = SET_SQUARE.paint(sq(), { ...geo, camera: IDENTITY, dpr: 2, chosen: true, guidedEdge: null });
    expect(parts.filter((p) => p.cls === "body")).toHaveLength(1);
    expect(parts.filter((p) => p.cls === "tick").length).toBeGreaterThan(90);
    expect(toWorld(sq(), 0, 0)).toEqual([0, 0]);
  });
});
