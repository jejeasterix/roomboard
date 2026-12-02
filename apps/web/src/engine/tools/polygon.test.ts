import { describe, expect, it } from "vitest";
import type { CoreDocument, GridView, ShapeElement } from "../../core/api";
import { realCore } from "../../test-support/real-core";
import type { Pt } from "../../core/shapes";
import type { InputSample } from "../input/sampler";
import type { KeyLike } from "../input/keys";
import { DEFAULT_ITEM_STYLE } from "../item-style";
import { worldPoints } from "./line-points";
import type { ToolContext } from "./tool";
import { DEFAULT_SIDE, createPolygonTool, DEFAULT_POLYGON, MAX_SIDES, MIN_SIDES, framed, isoscelesRing, polygonSidesKey, regularRing, rightRing, ringOf, stepSides, type PolygonOpts } from "./polygon";

const close = (got: readonly Pt[], want: readonly Pt[]): void => {
  expect(got).toHaveLength(want.length);
  got.forEach((p, k) => {
    expect(p[0]).toBeCloseTo(want[k]![0], 6);
    expect(p[1]).toBeCloseTo(want[k]![1], 6);
  });
};
const side = (r: readonly Pt[], k: number): number => {
  const p = r[k]!;
  const q = r[(k + 1) % r.length]!;
  return Math.hypot(q[0] - p[0], q[1] - p[1]);
};
const key = (k: string, mods: Partial<KeyLike> = {}): KeyLike => ({ key: k, ctrlKey: false, metaKey: false, shiftKey: false, altKey: false, isComposing: false, target: null, ...mods });

describe("OH47 polygone : anneaux et réglage (M5, #5, #6, #8, #11)", () => {
  it("OH47 regularRing : carré sur (0, 0)→(100, 0), figure au-dessus du côté", () => {
    close(regularRing([0, 0], [100, 0], 4), [[0, 0], [100, 0], [100, -100], [0, -100]]);
  });
  it("OH47 regularRing : triangle équilatéral, troisième sommet en (50, −86,6)", () => {
    close(regularRing([0, 0], [100, 0], 3), [[0, 0], [100, 0], [50, -50 * Math.sqrt(3)]]);
  });
  it("OH47 regularRing : glissé de droite à gauche, la figure passe dessous (gauche visuelle du glisser)", () => {
    close(regularRing([100, 0], [0, 0], 4), [[100, 0], [0, 0], [0, 100], [100, 100]]);
  });
  it("OH47 regularRing : 5, 6, 8 et 12 côtés égaux au premier, premier côté oblique", () => {
    for (const n of [5, 6, 8, 12]) {
      const r = regularRing([10, 20], [70, 100], n);
      expect(r).toHaveLength(n);
      for (let k = 0; k < n; k++) expect(side(r, k)).toBeCloseTo(100, 6);
    }
  });
  it("OH47 regularRing : nombre de côtés borné à 3-12", () => {
    expect(regularRing([0, 0], [10, 0], 2)).toHaveLength(MIN_SIDES);
    expect(regularRing([0, 0], [10, 0], 40)).toHaveLength(MAX_SIDES);
  });
  it("OH47 isoscelesRing et rightRing : dans le cadre de l'appui au doigt", () => {
    close(isoscelesRing([0, 0], [100, -80]), [[0, 0], [100, 0], [50, -80]]);
    close(rightRing([0, 0], [100, -80]), [[0, 0], [100, 0], [0, -80]]);
  });
  it("OH47 ringOf et framed : triangle d'après le réglage ; à 4 côtés, carré régulier", () => {
    close(ringOf({ sides: 3, triangle: "right" }, [0, 0], [100, -80]), rightRing([0, 0], [100, -80]));
    close(ringOf({ sides: 3, triangle: "isosceles" }, [0, 0], [100, -80]), isoscelesRing([0, 0], [100, -80]));
    close(ringOf({ sides: 4, triangle: "right" }, [0, 0], [100, 0]), regularRing([0, 0], [100, 0], 4));
    expect(framed({ sides: 3, triangle: "isosceles" })).toBe(true);
    expect(framed({ sides: 4, triangle: "isosceles" })).toBe(false);
    expect(framed(DEFAULT_POLYGON)).toBe(false);
    expect(DEFAULT_POLYGON).toEqual({ sides: 3, triangle: "equilateral" });
  });
  it("OH47 stepSides : 3 à 12, même objet aux bornes", () => {
    const three: PolygonOpts = { sides: 3, triangle: "equilateral" };
    expect(stepSides(three, -1)).toBe(three);
    expect(stepSides(three, 1)).toEqual({ sides: 4, triangle: "equilateral" });
    const twelve: PolygonOpts = { sides: 12, triangle: "right" };
    expect(stepSides(twelve, 1)).toBe(twelve);
  });
  // Review Focus 4 (cadrage #11, OH46) : AZERTY (« + » avec Maj), « = » du QWERTY, Ctrl+= de l'indice laissé au texte.
  it("OH47 polygonSidesKey : + avec ou sans Maj, =, -, − ; jamais avec Ctrl, Alt, Cmd, en composition, en champ, déjà prise", () => {
    expect(polygonSidesKey(key("+"))).toBe(1);
    expect(polygonSidesKey(key("+", { shiftKey: true }))).toBe(1);
    expect(polygonSidesKey(key("="))).toBe(1);
    expect(polygonSidesKey(key("-"))).toBe(-1);
    expect(polygonSidesKey(key("−"))).toBe(-1);
    expect(polygonSidesKey(key("=", { ctrlKey: true }))).toBeNull();
    expect(polygonSidesKey(key("+", { altKey: true }))).toBeNull();
    expect(polygonSidesKey(key("+", { metaKey: true }))).toBeNull();
    expect(polygonSidesKey(key("+", { isComposing: true }))).toBeNull();
    expect(polygonSidesKey(key("+", { defaultPrevented: true }))).toBeNull();
    expect(polygonSidesKey(key("+", { target: { tagName: "INPUT" } }))).toBeNull();
    expect(polygonSidesKey(key("f"))).toBeNull();
  });
});

const level = (s: number) => ({ kind: "squares", spacingX: s, spacingY: s, originX: 0, originY: 0, color: "#cccccc", line: "solid", lineWidth: 1, snap: true, visible: true });
const squares = (s = 40): GridView => ({ visible: true, snap: true, above: false, levels: [level(s)] }) as GridView;
let clock = 0;
const at = (x: number, y: number): InputSample => ({ x, y, pressure: 0.5, tiltX: 0, tiltY: 0, t: (clock += 16) });

function setupTool(o: { grid?: GridView | null; view?: readonly [number, number] | null } = {}) {
  const doc: CoreDocument = realCore.blank();
  const page = doc.pageIds()[0]!;
  if (o.grid) doc.apply({ type: "SetGrid", page, grid: o.grid });
  const mods = { shift: false, alt: false };
  let opts: PolygonOpts = DEFAULT_POLYGON;
  const chosen: string[] = [];
  const ctx: ToolContext = {
    doc,
    page: () => page,
    camera: () => ({ zoom: 1, tx: 0, ty: 0 }),
    run: (cmd) => { try { return doc.apply(cmd); } catch { return null; } },
    insert: (src) => doc.insertFragment(src, page, 0, 0),
    shift: () => mods.shift,
    alt: () => mods.alt,
    labelDone: (id) => { chosen.push(id); },
    ...(o.view === null ? {} : { viewCenter: () => o.view ?? ([500, 400] as const) }),
  };
  const tool = createPolygonTool(ctx, () => DEFAULT_ITEM_STYLE, () => opts);
  const lines = (): ShapeElement[] => doc.elementIds(page).map((id) => doc.element(id)).filter((e): e is ShapeElement => e?.kind === "shape" && e.shape.polygon === true);
  const drag = (from: readonly [number, number], to: readonly [number, number], how: "end" | "cancel" = "end"): void => {
    tool.begin(1, [at(from[0], from[1])]);
    for (let i = 1; i <= 10; i++) tool.extend(1, [at(from[0] + ((to[0] - from[0]) * i) / 10, from[1] + ((to[1] - from[1]) * i) / 10)], []);
    tool.close(1, how);
  };
  const enter = (repeat = false): boolean => tool.key({ key: "Enter", ctrlKey: false, metaKey: false, shiftKey: false, altKey: false, isComposing: false, target: null, repeat });
  return { doc, page, tool, mods, lines, drag, enter, chosen, setOpts: (v: PolygonOpts) => { opts = v; } };
}

describe("OH47 outil Polygone (DA-2, #5 à #13)", () => {
  it("OH47 outil : glisser (100, 300)→(200, 300), 4 côtés : un carré au-dessus, une étape ; l'outil ne choisit rien", () => {
    const s = setupTool();
    s.setOpts({ sides: 4, triangle: "equilateral" });
    s.drag([100, 300], [200, 300]);
    expect(s.lines()).toHaveLength(1);
    close(worldPoints(s.lines()[0]!), [[100, 300], [200, 300], [200, 200], [100, 200]]);
    expect(s.chosen).toEqual([]);
    s.doc.undo();
    expect(s.lines()).toHaveLength(0);
  });
  it("OH47 outil : aperçu à six côtés égaux pendant le glisser, ligne fermée (polygon), rien d'écrit avant le relâché", () => {
    const s = setupTool();
    s.setOpts({ sides: 6, triangle: "equilateral" });
    s.tool.begin(1, [at(100, 300)]);
    s.tool.extend(1, [at(160, 380)], []);
    const sh = s.tool.live().overlay!.shapes[0]!;
    expect(sh.polygon).toBe(true);
    expect(sh.shape).toBe("line");
    const ring: Pt[] = [[sh.x0, sh.y0]];
    for (let k = 0; k < (sh.points ?? []).length; k += 2) ring.push([sh.points![k]!, sh.points![k + 1]!]);
    ring.push([sh.x1, sh.y1]);
    expect(ring).toHaveLength(6);
    for (let k = 0; k < 6; k++) expect(side(ring, k)).toBeCloseTo(100, 6);
    expect(s.lines()).toHaveLength(0);
    s.tool.close(1, "end");
    expect(s.lines()).toHaveLength(1);
  });
  it("OH47 outil : triangle rectangle : angle droit au coin de l'appui, côtés le long du cadre", () => {
    const s = setupTool();
    s.setOpts({ sides: 3, triangle: "right" });
    s.drag([100, 300], [200, 200]);
    close(worldPoints(s.lines()[0]!), [[100, 300], [200, 300], [100, 200]]);
  });
  it("OH47 outil : Maj : premier côté calé sur 15° (longueur gardée) ; triangle isocèle : cadre carré", () => {
    const s = setupTool();
    s.mods.shift = true;
    s.setOpts({ sides: 4, triangle: "equilateral" });
    s.drag([0, 0], [100, 8]);
    const p = worldPoints(s.lines()[0]!);
    expect(p[1]![1]).toBeCloseTo(0, 6);
    expect(p[1]![0]).toBeCloseTo(Math.hypot(100, 8), 6);
    s.setOpts({ sides: 3, triangle: "isosceles" });
    s.drag([300, 300], [400, 260]);
    close(worldPoints(s.lines()[1]!), [[300, 300], [400, 300], [350, 200]]);
  });
  it("OH47 outil : aimant allumé : A et B sur des nœuds (grille de 40)", () => {
    const s = setupTool({ grid: squares(40) });
    s.setOpts({ sides: 4, triangle: "equilateral" });
    s.drag([103, 297], [198, 305]);
    const p = worldPoints(s.lines()[0]!);
    close(p.slice(0, 2), [[120, 280], [200, 320]]);
  });
  it("OH47 outil : geste sous MIN_SHAPE_PX, ou annulé : rien d'écrit", () => {
    const s = setupTool();
    s.drag([100, 100], [102, 101]);
    s.drag([100, 100], [200, 100], "cancel");
    expect(s.lines()).toHaveLength(0);
  });
  it("OH47 outil : Entrée : triangle équilatéral de côté 200 au centre de la vue, choisi (labelDone), une étape ; Entrée tenue ne pose rien", () => {
    const s = setupTool();
    expect(s.enter()).toBe(true);
    expect(s.lines()).toHaveLength(1);
    const r3 = DEFAULT_SIDE / (2 * Math.tan(Math.PI / 3));
    close(worldPoints(s.lines()[0]!), regularRing([400, 400 + r3], [400 + DEFAULT_SIDE, 400 + r3], 3));
    expect(s.chosen).toEqual([s.lines()[0]!.id]);
    expect(s.enter(true)).toBe(true);
    expect(s.lines()).toHaveLength(1);
    s.doc.undo();
    expect(s.lines()).toHaveLength(0);
  });
  it("OH47 outil : Entrée, grille aimantée de 40, 4 côtés : carré de 4 pas, sommets sur 4 nœuds", () => {
    const s = setupTool({ grid: squares(40), view: [510, 390] });
    s.setOpts({ sides: 4, triangle: "equilateral" });
    s.enter();
    close(worldPoints(s.lines()[0]!), [[440, 480], [600, 480], [600, 320], [440, 320]]);
  });
  it("OH47 outil : Entrée, pentagone sans grille : le centre de la figure tombe sur le centre de la vue", () => {
    const s = setupTool({ view: [500, 400] });
    s.setOpts({ sides: 5, triangle: "equilateral" });
    s.enter();
    const pts = worldPoints(s.lines()[0]!).slice(0, 5);
    const cx = pts.reduce((a, p) => a + p[0], 0) / pts.length;
    const cy = pts.reduce((a, p) => a + p[1], 0) / pts.length;
    expect(cx).toBeCloseTo(500, 3);
    expect(cy).toBeCloseTo(400, 3);
  });
  it("OH47 outil : Entrée sans viewCenter : repli sur CURSOR_HOME_PX ; autre touche : non prise", () => {
    const s = setupTool({ view: null });
    s.enter();
    const r3 = DEFAULT_SIDE / (2 * Math.tan(Math.PI / 3));
    close(worldPoints(s.lines()[0]!).slice(0, 2), [[220, 240 + r3], [420, 240 + r3]]);
    expect(s.tool.key({ key: "a", ctrlKey: false, metaKey: false, shiftKey: false, altKey: false, isComposing: false, target: null })).toBe(false);
  });
});
