import { describe, expect, it } from "vitest";
import { IDENTITY } from "../engine/camera";
import { DEFAULT_PREFS, dragInstrument, toWorld, zoneAt, type DragCtx, type Geo, type Instrument, type PaintView } from "./model";
import { RULER, clampLength, handleOf, thickness } from "./ruler";

const scale = { unit: "cm" as const, perMm: 6.5, cell: null };
const geo: Geo = { zoom: 1, scale };
const ctx = (o: Partial<DragCtx> = {}): DragCtx => ({ ...geo, snap: true, magnet: () => null, ...o });
const ruler = (o: Partial<Instrument> = {}): Instrument => ({ ...RULER.create({ id: "r", page: "p", at: [100, 200] }, scale, DEFAULT_PREFS), ...o });
const view = (o: Partial<PaintView> = {}): PaintView => ({ ...geo, camera: IDENTITY, dpr: 2, chosen: false, guidedEdge: null, ...o });
const zone = (i: Instrument, x: number, y: number) => zoneAt(RULER.hitShapes(i, geo), x, y);

describe("Règle (OH45, #20)", () => {
  it("15 cm, bords gradué (y du zéro) et lisse ; épaisseur max(2 cm, 80 px d'écran)", () => {
    const r = ruler();
    expect(r.size).toBe(975);
    const [g, s] = RULER.edges(r, geo);
    expect([g!.id, s!.id]).toEqual(["r:graduated", "r:smooth"]);
    expect(g).toMatchObject({ a: [100, 200], b: [1075, 200] });
    expect(s!.kind === "segment" && s!.a[1]).toBe(330);
    expect(thickness(scale, 1)).toBe(130);
    expect(thickness(scale, 0.25)).toBe(320);
  });
  it("zones : corps, bouts, poignée ; la bande de 16 px du bord est laissée à la page", () => {
    const r = ruler();
    expect(zone(r, 587, 265)).toBe("body");
    expect(zone(r, 1070, 265)).toBe("end-b");
    expect(zone(r, 105, 265)).toBe("end-a");
    const [hx, hy] = handleOf(r, geo);
    expect(zone(r, hx, hy)).toBe("rotate");
    expect(zone(r, 500, 208)).toBeNull();
    expect(zone(r, 500, 190)).toBeNull();
  });
  it("bout droit tiré de 5 cm : « 20 cm », le zéro ne bouge pas", () => {
    const r = dragInstrument(RULER, ruler(), "end-b", [1075, 265], [1400, 265], ctx());
    expect(r.size).toBe(1300);
    expect([r.x, r.y]).toEqual([100, 200]);
    expect(RULER.measure(r, scale, "end-b")).toBe("20 cm");
  });
  it("bout gauche tiré : le zéro bouge, le bout droit reste", () => {
    const r = dragInstrument(RULER, ruler(), "end-a", [105, 265], [170, 265], ctx());
    expect(r.size).toBe(910);
    expect(r.x).toBe(165);
    expect(r.x + r.size).toBe(1075);
  });
  it("bornes 3 cm et 60 cm ; longueur au mm près", () => {
    expect(dragInstrument(RULER, ruler(), "end-b", [1075, 265], [-3000, 265], ctx()).size).toBe(195);
    expect(dragInstrument(RULER, ruler(), "end-b", [1075, 265], [9000, 265], ctx()).size).toBe(3900);
    expect(clampLength(1000, scale)).toBe(1001);
  });
  it("aimant : le bout tiré va au nœud, la longueur suit sa projection", () => {
    const r = dragInstrument(RULER, ruler(), "end-b", [1075, 265], [1290, 270], ctx({ magnet: () => [1300, 260] }));
    expect(r.size).toBeCloseTo(1202.5, 6);
  });
  it("mesure : angle de 0 à 179°, sens des maths", () => {
    expect(RULER.measure(ruler({ angle: 30 }), scale, "rotate")).toBe("30°");
    expect(RULER.measure(ruler({ angle: 200 }), scale, null)).toBe("20°");
    expect(RULER.measure(ruler({ angle: 359.7 }), scale, null)).toBe("0°");
  });
  it("Entrée : le long du bord marqué ; bord 1 : le bord lisse", () => {
    const a = RULER.trace(ruler(), geo)!;
    for (let k = 1; k < a.length; k += 3) expect(a[k]).toBe(200);
    expect([a[0], a[a.length - 3]]).toEqual([100, 1075]);
    const b = RULER.trace(ruler({ edge: 1 }), geo)!;
    for (let k = 1; k < b.length; k += 3) expect(b[k]).toBe(330);
  });
  it("+ : un cm de plus ; page à grille en cases : une case", () => {
    expect(RULER.adjust(ruler(), 1, scale).size).toBe(1040);
    expect(RULER.adjust(ruler(), -1, scale).size).toBe(910);
    expect(RULER.adjust(ruler(), 1, { unit: "cases", perMm: 6.5, cell: 50 }).size).toBe(1025);
  });
  it("graduations : 151 traits au mm à zoom 1, 31 à zoom 0,5 ; chiffres de 0 à 15", () => {
    const parts = RULER.paint(ruler(), view());
    expect(parts.filter((p) => p.cls === "tick")).toHaveLength(151);
    expect(parts.filter((p) => p.tag === "text").map((p) => p.tag === "text" && p.text)).toEqual(Array.from({ length: 16 }, (_, k) => String(k)));
    const half = RULER.paint(ruler(), view({ zoom: 0.5, camera: { zoom: 0.5, tx: 0, ty: 0 } }));
    expect(half.filter((p) => p.cls === "tick")).toHaveLength(31);
  });
  it("netteté : à 0° et 90°, dpr 2, chaque trait tombe sur un demi-px CSS ; bord guidé éclairé ; contour si choisie", () => {
    for (const angle of [0, 90]) {
      for (const p of RULER.paint(ruler({ angle }), view()).filter((q) => q.cls === "tick")) {
        const nums = (p.tag === "path" ? p.d : "").match(/-?\d+\.\d+/g)!.map(Number);
        for (const n of nums) expect(Math.abs((n * 2) % 1)).toBe(0);
      }
    }
    const lit = RULER.paint(ruler(), view({ guidedEdge: "r:graduated", chosen: true }));
    expect(lit.some((p) => p.cls === "edge-guided")).toBe(true);
    expect(lit.some((p) => p.cls === "outline")).toBe(true);
    expect(toWorld(ruler(), 0, 0)).toEqual([100, 200]);
  });
});
