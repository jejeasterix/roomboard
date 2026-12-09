import { describe, expect, it } from "vitest";
import { realCore } from "../test-support/real-core";
import { recognizeStroke, straightenCommands, type RunItem, type Straightened } from "./straighten";
import { worldPoints } from "./tools/line-points";
import { TRAITS, type TraitOutcome } from "./straighten-traits";

function outcome(s: Straightened | null): TraitOutcome {
  if (s === null) return "trait";
  if (s.kind === "triangle") return "triangle";
  if (s.kind === "arrow") return "fleche";
  const even = Math.abs(s.box.x1 - s.box.x0 - (s.box.y1 - s.box.y0)) < 1e-9;
  if (s.kind === "ellipse") return even ? "ellipse-ronde" : "ellipse";
  return even ? "rectangle-carre" : "rectangle";
}

/** Joue un lot comme `Engine.runAll` : une commande refusée arrête la suite. */
function play(doc: ReturnType<typeof realCore.blank>, items: readonly RunItem[]): void {
  let created: readonly string[] = [];
  for (const it of items) {
    const c = doc.apply(typeof it === "function" ? it(created) : it);
    if (c.ids.length > 0) created = c.ids;
  }
}

describe("OH16 (S5) : jeu de 30 traits, § 6 bis", () => {
  it("30 traits, T01 à T30", () => {
    expect(TRAITS.map((t) => t.id)).toEqual(Array.from({ length: 30 }, (_, i) => `T${String(i + 1).padStart(2, "0")}`));
  });
  it.each(TRAITS.map((t) => [t.id, t] as const))("%s au relâché", (_id, t) => {
    expect(outcome(recognizeStroke(t.points, { minPx: 80, zoom: 1 }))).toBe(t.auto);
  });
  it.each(TRAITS.map((t) => [t.id, t] as const))("%s par Convertir", (_id, t) => {
    expect(outcome(recognizeStroke(t.points, { minPx: 0, zoom: 1 }))).toBe(t.convert);
  });
  it("T01 au zoom 0,25 (50 px d'écran) : reste un trait au relâché ; au zoom 0,5 : rond", () => {
    expect(recognizeStroke(TRAITS[0]!.points, { minPx: 80, zoom: 0.25 })).toBeNull();
    expect(outcome(recognizeStroke(TRAITS[0]!.points, { minPx: 80, zoom: 0.5 }))).toBe("ellipse-ronde");
  });
  it("trait trop court, point non fini : null", () => {
    expect(recognizeStroke([0, 0, 0.5, 1, 1, 0.5], { minPx: 0, zoom: 1 })).toBeNull();
    expect(recognizeStroke([0, 0, 0.5, NaN, 1, 0.5, 2, 2, 0.5, 3, 3, 0.5, 4, 4, 0.5, 5, 5, 0.5], { minPx: 0, zoom: 1 })).toBeNull();
  });
});

describe("OH16 (DA-4, P1) : commandes de remplacement", () => {
  it("rectangle : AddShape, Delete, Restack au rang du trait ; trait remplacé, rang gardé", () => {
    const doc = realCore.blank();
    const page = doc.pageIds()[0]!;
    const below = doc.apply({ type: "AddShape", page, shape: "rect", x0: 0, y0: 0, x1: 10, y1: 10, style: { color: "#000000", width: 2 }, fill: null }).ids[0]!;
    const t = TRAITS.find((x) => x.id === "T06")!;
    const id = doc.apply({ type: "CommitStroke", page, points: new Float32Array(t.points), style: { color: "#1e40af", width: 4 } }).ids[0]!;
    const above = doc.apply({ type: "AddShape", page, shape: "ellipse", x0: 0, y0: 0, x1: 10, y1: 10, style: { color: "#000000", width: 2 }, fill: null }).ids[0]!;
    const s = recognizeStroke(t.points, { minPx: 0, zoom: 1 })!;
    const items = straightenCommands({ id, page, style: { color: "#1e40af", width: 4 }, rank: 1 }, s);
    expect(items.map((x) => (typeof x === "function" ? "fn" : x.type))).toEqual(["AddShape", "Delete", "fn"]);
    play(doc, items);
    const ids = doc.elementIds(page);
    expect(ids).toHaveLength(3);
    expect([ids[0], ids[2]]).toEqual([below, above]);
    const made = doc.element(ids[1]!);
    expect(made?.kind === "shape" && made.shape.shape).toBe("rect");
    expect(made?.kind === "shape" && made.shape.fill).toBeNull();
    expect(made?.kind === "shape" && made.style).toEqual({ color: "#1e40af", width: 4 });
  });
  it("triangle : ligne fermée de 3 sommets (AddShape, ShapeToPolygon, SetLinePoints, Delete, Restack)", () => {
    const doc = realCore.blank();
    const page = doc.pageIds()[0]!;
    const t = TRAITS.find((x) => x.id === "T09")!;
    const id = doc.apply({ type: "CommitStroke", page, points: new Float32Array(t.points), style: { color: "#000000", width: 4 } }).ids[0]!;
    play(doc, straightenCommands({ id, page, style: { color: "#000000", width: 4 }, rank: 0 }, recognizeStroke(t.points, { minPx: 0, zoom: 1 })!));
    const v = doc.element(doc.elementIds(page)[0]!);
    expect(v?.kind === "shape" && v.shape.polygon).toBe(true);
    expect(v?.kind === "shape" && worldPoints(v)).toHaveLength(3);
  });
  it("flèche : AddShape arrow de la queue à la pointe ; opacité du trait gardée", () => {
    const t = TRAITS.find((x) => x.id === "T12")!;
    const s = recognizeStroke(t.points, { minPx: 0, zoom: 1 })!;
    const items = straightenCommands({ id: "s", page: "p", style: { color: "#000000", width: 4 }, look: { opacity: 50 }, rank: 0 }, s);
    const add = items[0] as Extract<RunItem, { type: "AddShape" }>;
    expect(add).toMatchObject({ type: "AddShape", shape: "arrow", fill: null, look: { opacity: 50 } });
    expect(add.x0).toBeLessThan(add.x1);
  });
  it("OH16 refus : le trait reste (ajout refusé avant toute suppression)", () => {
    const doc = realCore.blank();
    const page = doc.pageIds()[0]!;
    const t = TRAITS.find((x) => x.id === "T06")!;
    const id = doc.apply({ type: "CommitStroke", page, points: new Float32Array(t.points), style: { color: "#000000", width: 4 } }).ids[0]!;
    const bad: Straightened = { kind: "rect", box: { x0: NaN, y0: 0, x1: 10, y1: 10 } };
    expect(() => play(doc, straightenCommands({ id, page, style: { color: "#000000", width: 4 }, rank: 0 }, bad))).toThrow();
    expect(doc.elementIds(page)).toEqual([id]);
  });
});

describe("OH16 T10 : côtés presque horizontaux ou verticaux ramenés aux axes", () => {
  const sides = (ring: readonly (readonly [number, number])[]): readonly (readonly [number, number])[] =>
    ring.map((a, i) => { const b = ring[(i + 1) % ring.length]!; return [b[0] - a[0], b[1] - a[1]] as const; });
  it("OH16 T10 T30 : triangle dont la base penche de 2° : base exactement horizontale", () => {
    const t = TRAITS.find((x) => x.id === "T30")!;
    const s = recognizeStroke(t.points, { minPx: 0, zoom: 1 })!;
    expect(s.kind).toBe("triangle");
    if (s.kind !== "triangle") return;
    expect(sides(s.ring).some(([dx, dy]) => dy === 0 && Math.abs(dx) > 100)).toBe(true);
  });
  it("OH16 T10 : triangle rectangle penché de 3° : côtés horizontal et vertical exacts", () => {
    const r = (3 * Math.PI) / 180;
    const rot = (x: number, y: number): [number, number] => [300 + (x - 300) * Math.cos(r) - (y - 300) * Math.sin(r), 300 + (x - 300) * Math.sin(r) + (y - 300) * Math.cos(r)];
    const path = [rot(100, 100), rot(100, 320), rot(260, 320), rot(100, 100)];
    const pts: number[] = [];
    for (let k = 0; k < 3; k++) for (let i = 0; i < 50; i++) { const a = path[k]!; const b = path[k + 1]!; pts.push(a[0] + ((b[0] - a[0]) * i) / 50, a[1] + ((b[1] - a[1]) * i) / 50, 0.5); }
    pts.push(path[3]![0], path[3]![1], 0.5);
    const s = recognizeStroke(pts, { minPx: 0, zoom: 1 })!;
    expect(s.kind).toBe("triangle");
    if (s.kind !== "triangle") return;
    const d = sides(s.ring);
    expect(d.some(([, dy]) => dy === 0)).toBe(true);
    expect(d.some(([dx]) => dx === 0)).toBe(true);
  });
});
