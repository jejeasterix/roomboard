import { describe, expect, it } from "vitest";
import { IDENTITY } from "../engine/camera";
import { DEFAULT_PREFS, dirOf, dragInstrument, zoneAt, type DragCtx, type Geo, type Instrument } from "./model";
import { PROTRACTOR, markOf } from "./protractor";

const scale = { unit: "cm" as const, perMm: 6.5, cell: null };
const geo: Geo = { zoom: 1, scale };
const ctx: DragCtx = { ...geo, snap: true, magnet: () => null };
const pro = (o: Partial<Instrument> = {}): Instrument => ({ ...PROTRACTOR.create({ id: "p", page: "pg", at: [0, 0] }, scale, DEFAULT_PREFS), ...o });
const R = 390;
const onCircle = (deg: number, r: number): [number, number] => { const [x, y] = dirOf(deg); return [x * r, y * r]; };
const pts = (a: readonly number[]) => Array.from({ length: a.length / 3 }, (_, k) => [a[3 * k]!, a[3 * k + 1]!] as const);

describe("Rapporteur (OH45, #22)", () => {
  it("demi-cercle de 6 cm : arc de 0 à 180° et base ; cercle entier : un seul arc", () => {
    expect(pro().size).toBe(R);
    expect(PROTRACTOR.edges(pro(), geo)).toMatchObject([{ kind: "arc", id: "p:arc", r: R, from: 0, to: 180 }, { kind: "segment", id: "p:base" }]);
    expect(PROTRACTOR.edges(pro({ half: false }), geo)).toMatchObject([{ kind: "arc", from: 0, to: 360 }]);
  });
  it("glisser la pastille à 60° : marque 60, « 60° »", () => {
    const i = dragInstrument(PROTRACTOR, pro(), "mark", markOf(pro()), onCircle(60, 200), ctx);
    expect(i.mark).toBe(60);
    expect(PROTRACTOR.measure(i, scale, "mark")).toBe("60°");
  });
  it("demi-cercle : la marque reste de 0 à 180 ; cercle entier : de 0 à 359", () => {
    expect(dragInstrument(PROTRACTOR, pro(), "mark", [0, 0], onCircle(250, 200), ctx).mark).toBe(180);
    expect(dragInstrument(PROTRACTOR, pro(), "mark", [0, 0], onCircle(300, 200), ctx).mark).toBe(0);
    expect(dragInstrument(PROTRACTOR, pro({ half: false }), "mark", [0, 0], onCircle(300, 200), ctx).mark).toBe(300);
  });
  it("+ et − : un degré, bornés en demi-cercle, en boucle en cercle entier", () => {
    expect(PROTRACTOR.adjust(pro({ mark: 60 }), 1, scale).mark).toBe(61);
    expect(PROTRACTOR.adjust(pro({ mark: 180 }), 1, scale).mark).toBe(180);
    expect(PROTRACTOR.adjust(pro({ mark: 359, half: false }), 1, scale).mark).toBe(0);
    expect(PROTRACTOR.adjust(pro({ mark: 0 }), -1, scale).mark).toBe(0);
  });
  it("Tracer : Arc de 0 à la marque ; Secteur du centre au centre ; Arc fermé revient au premier point ; marque 0 : rien", () => {
    const arc = pts(PROTRACTOR.trace(pro({ mark: 90 }), geo)!);
    expect(arc[0]![0]).toBeCloseTo(R, 6);
    expect(arc.at(-1)![1]).toBeCloseTo(-R, 6);
    const sector = pts(PROTRACTOR.trace(pro({ mark: 90, shape: "sector" }), geo)!);
    expect(sector[0]).toEqual([0, 0]);
    expect(sector.at(-1)![0]).toBeCloseTo(0, 6);
    expect(sector.at(-1)![1]).toBeCloseTo(0, 6);
    const closed = pts(PROTRACTOR.trace(pro({ mark: 90, shape: "closed-arc" }), geo)!);
    expect(closed.at(-1)![0]).toBeCloseTo(closed[0]![0], 6);
    expect(closed.at(-1)![1]).toBeCloseTo(closed[0]![1], 6);
    expect(PROTRACTOR.trace(pro({ mark: 0 }), geo)).toBeNull();
  });
  it("zones : pastille, bande de l'arc, intérieur ; les 16 px intérieurs de l'arc laissés au Stylo", () => {
    const i = pro({ mark: 60 });
    const z = (p: readonly [number, number]) => zoneAt(PROTRACTOR.hitShapes(i, geo), p[0], p[1]);
    expect(z(markOf(i))).toBe("mark");
    expect(z(onCircle(120, R - 30))).toBe("rotate");
    expect(z(onCircle(90, 100))).toBe("body");
    expect(z(onCircle(90, R - 8))).toBeNull();
    expect(zoneAt(PROTRACTOR.hitShapes(pro({ half: false }), geo), ...onCircle(270, R - 30))).toBe("rotate");
  });
  it("dessin : 181 traits de 1° à zoom 1, chiffres tous les 10° dans les deux sens", () => {
    const parts = PROTRACTOR.paint(pro(), { ...geo, camera: IDENTITY, dpr: 2, chosen: false, guidedEdge: null });
    expect(parts.filter((p) => p.cls === "tick")).toHaveLength(181);
    const labels = parts.filter((p) => p.tag === "text").map((p) => (p.tag === "text" ? p.text : ""));
    expect(labels).toHaveLength(38);
    expect(labels.slice(0, 2)).toEqual(["0", "180"]);
  });
  it("mesure en rotation : l'angle du rapporteur", () => {
    expect(PROTRACTOR.measure(pro({ angle: 45, mark: 10 }), scale, "rotate")).toBe("45°");
    expect(PROTRACTOR.measure(pro({ angle: 45, mark: 10 }), scale, null)).toBe("10°");
  });
});
