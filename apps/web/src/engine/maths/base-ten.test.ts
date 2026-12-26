import { describe, expect, it } from "vitest";
import type { Command, ShapeElement } from "../../core/api";
import { realCore } from "../../test-support/real-core";
import { composeInsert } from "../tools/compose";
import { BASE_TEN, BLOCK_COLORS, blockKind, blocksView, breakPlan, groupPlan, UNIT } from "./base-ten";
import { DEFAULT_MATHS, unitsOf, type BlockKind, type MathsEnv } from "./kind";
import { MATHS_KINDS } from "./registry";

const measure = (s: string, size: number): number => s.length * size * 0.6;
function setup() {
  const doc = realCore.blank();
  const page = doc.pageIds()[0]!;
  const pose = (block: BlockKind, at: readonly [number, number]): string[] => {
    const env: MathsEnv = { doc, page, opts: { ...DEFAULT_MATHS, baseTen: { block } }, measure };
    return [...composeInsert({ doc, insert: (src) => doc.insertFragment(src, page, 0, 0) }, page, (add, fp, frag) => BASE_TEN.build(add, fp, [at[0], at[1]], env, frag))!.ids];
  };
  const play = (cmds: readonly Command[]): void => {
    for (const c of cmds) doc.apply(c);
  };
  const shape = (id: string): ShapeElement => doc.element(id) as ShapeElement;
  return { doc, page, pose, play, shape };
}

describe("OH48 M10 blocs de base dix (#31 à #34, DA-5)", () => {
  it("OH48 M10 pose : unité, dizaine : 1 et 10 carrés de 48, jaune puis bleue, dizaine en colonne groupée ; une étape", () => {
    const s = setup();
    const u = s.pose("unit", [100, 100]);
    expect(u).toHaveLength(1);
    expect(s.shape(u[0]!).shape).toMatchObject({ shape: "rect", w: UNIT, h: UNIT, fill: BLOCK_COLORS.unit });
    expect(s.shape(u[0]!).group).toBeUndefined();
    const t = s.pose("ten", [300, 400]);
    expect(t).toHaveLength(10);
    expect(t.every((id) => s.shape(id).shape.fill === BLOCK_COLORS.ten && s.shape(id).group?.length === 1)).toBe(true);
    const ys = t.map((id) => s.shape(id).transform[5]).sort((a, b) => a - b);
    expect(ys[1]! - ys[0]!).toBeCloseTo(UNIT, 6);
    expect(ys[0]).toBeCloseTo(400 - 5 * UNIT, 6);
    s.doc.undo();
    expect(s.doc.elementIds(s.page)).toHaveLength(1);
  });
  it("OT90 relief : unité, dizaine, centaine posées en relief, dans la même étape ; Casser et Regrouper le gardent, toujours reconnues", () => {
    const s = setup();
    const raised = (ids: readonly string[]): boolean => ids.every((id) => s.shape(id).look?.relief === "block");
    expect(raised([...s.pose("unit", [100, 100]), ...s.pose("hundred", [900, 500])])).toBe(true);
    const t = s.pose("ten", [300, 400]);
    s.play(breakPlan(s.doc, t)!);
    expect(raised(t)).toBe(true);
    s.play(groupPlan(s.doc, t)!.cmds);
    expect([raised(t), blockKind(s.doc, t)]).toEqual([true, "ten"]);
    const ys = t.map((id) => s.shape(id).transform[5]).sort((a, b) => a - b);
    expect(ys[9]! + UNIT - ys[0]!).toBeCloseTo(10 * UNIT, 6); // dix unités font exactement une barre
  });
  it("OT90 anciens blocs : plats, reconnus, et plats encore après Casser et Regrouper", () => {
    const s = setup();
    const t = s.pose("ten", [300, 400]);
    s.doc.apply({ type: "SetStyle", ids: t, patch: { relief: null } }); // un bloc d'avant OT90
    expect(blockKind(s.doc, t)).toBe("ten");
    s.play(breakPlan(s.doc, t)!);
    s.play(groupPlan(s.doc, t)!.cmds);
    expect(blockKind(s.doc, t)).toBe("ten");
    expect(t.every((id) => s.shape(id).look === undefined)).toBe(true);
  });
  it("OH48 M10 centaine : 100 unités orange, 11 groupes imbriqués, une étape (Review Focus 1)", () => {
    const s = setup();
    const h = s.pose("hundred", [900, 500]);
    expect(h).toHaveLength(100);
    expect(h.every((id) => s.shape(id).group?.length === 2 && s.shape(id).shape.fill === BLOCK_COLORS.hundred)).toBe(true);
    expect(new Set(h.map((id) => s.shape(id).group![0])).size).toBe(1);
    expect(new Set(h.map((id) => s.shape(id).group![1])).size).toBe(10);
    expect(blockKind(s.doc, h)).toBe("hundred");
    s.doc.undo();
    expect(s.doc.elementIds(s.page)).toHaveLength(0);
  });
  it("OH48 M10 blockKind (#33) : unité libre, dizaine ; recoloriée : toujours un bloc ; agrandie, incomplète : non", () => {
    const s = setup();
    const u = s.pose("unit", [100, 100]);
    const t = s.pose("ten", [300, 400]);
    expect(blockKind(s.doc, u)).toBe("unit");
    expect(blockKind(s.doc, t)).toBe("ten");
    s.doc.apply({ type: "SetStyle", ids: t, patch: { fill: "#e03131" } });
    expect(blockKind(s.doc, t)).toBe("ten");
    s.doc.apply({ type: "Transform", ids: u, matrix: [2, 0, 0, 2, 0, 0] });
    expect(blockKind(s.doc, u)).toBeNull();
    expect(blockKind(s.doc, t.slice(0, 9))).toBeNull();
  });
  it("OH48 M10 blocksView : une dizaine seule : Casser ; dix unités libres : dizaine ; dix dizaines : centaine ; neuf ou mélange : rien", () => {
    const s = setup();
    const t = s.pose("ten", [300, 400]);
    expect(blocksView(s.doc, t)).toEqual({ breakable: true, make: null });
    const units = Array.from({ length: 10 }, (_, i) => s.pose("unit", [100 + 60 * i, 900])[0]!);
    expect(blocksView(s.doc, units)).toEqual({ breakable: false, make: "ten" });
    expect(blocksView(s.doc, units.slice(0, 9))).toEqual({ breakable: false, make: null });
    const tens = Array.from({ length: 10 }, (_, i) => s.pose("ten", [1000 + 60 * i, 400])).flat();
    expect(blocksView(s.doc, tens)).toEqual({ breakable: false, make: "hundred" });
    expect(blocksView(s.doc, [...units, ...t])).toEqual({ breakable: false, make: null });
  });
  it("OH48 M10 Casser une dizaine (#32) : dégroupée, colonne écartée d'U/4, jaune", () => {
    const s = setup();
    const t = s.pose("ten", [300, 400]);
    s.play(breakPlan(s.doc, t)!);
    expect(t.every((id) => s.shape(id).group === undefined && s.shape(id).shape.fill === BLOCK_COLORS.unit)).toBe(true);
    const ys = t.map((id) => s.shape(id).transform[5]).sort((a, b) => a - b);
    for (let j = 1; j < 10; j++) expect(ys[j]! - ys[j - 1]!).toBeCloseTo(UNIT + UNIT / 4, 6);
    expect(new Set(t.map((id) => s.shape(id).transform[4])).size).toBe(1);
  });
  it("OH48 M10 Casser une centaine : dix dizaines bleues en rangée, écartées d'U/4", () => {
    const s = setup();
    const h = s.pose("hundred", [900, 500]);
    s.play(breakPlan(s.doc, h)!);
    expect(h.every((id) => s.shape(id).group?.length === 1 && s.shape(id).shape.fill === BLOCK_COLORS.ten)).toBe(true);
    const xs = [...new Set(h.map((id) => s.shape(id).transform[4]))].sort((a, b) => a - b);
    expect(xs).toHaveLength(10);
    for (let j = 1; j < 10; j++) expect(xs[j]! - xs[j - 1]!).toBeCloseTo(UNIT + UNIT / 4, 6);
    expect(unitsOf(s.doc, s.page).filter((u) => blockKind(s.doc, u) === "ten")).toHaveLength(10);
  });
  it("OH48 M10 Faire une dizaine : dix unités éparses rangées en colonne depuis le coin haut gauche, bleues, groupées", () => {
    const s = setup();
    const units = Array.from({ length: 10 }, (_, i) => s.pose("unit", [100 + 70 * i, 300 + (i % 3) * 30])[0]!);
    const plan = groupPlan(s.doc, units)!;
    s.play(plan.cmds);
    expect(plan.ids).toHaveLength(10);
    expect(blockKind(s.doc, units)).toBe("ten");
    expect(units.every((id) => s.shape(id).shape.fill === BLOCK_COLORS.ten)).toBe(true);
    expect([...new Set(units.map((id) => s.shape(id).transform[4]))]).toEqual([76]);
    expect(Math.min(...units.map((id) => s.shape(id).transform[5]))).toBeCloseTo(276, 6);
  });
  it("OH48 M10 Faire une centaine : dix dizaines côte à côte, orange, groupes imbriqués", () => {
    const s = setup();
    const tens = Array.from({ length: 10 }, (_, i) => s.pose("ten", [100 + 80 * i, 400 + (i % 2) * 20])).flat();
    s.play(groupPlan(s.doc, tens)!.cmds);
    expect(blockKind(s.doc, tens)).toBe("hundred");
    expect(tens.every((id) => s.shape(id).shape.fill === BLOCK_COLORS.hundred)).toBe(true);
  });
  it("OH48 M10 − et + : unité, dizaine, centaine, bornés ; normalize ; registre ; find ; l'outil reste après une pose", () => {
    expect(BASE_TEN.step(DEFAULT_MATHS, 1).baseTen.block).toBe("ten");
    expect(BASE_TEN.step(DEFAULT_MATHS, -1).baseTen.block).toBe("unit");
    expect(BASE_TEN.step({ ...DEFAULT_MATHS, baseTen: { block: "hundred" } }, 1).baseTen.block).toBe("hundred");
    expect(BASE_TEN.normalize!({ ...DEFAULT_MATHS, baseTen: { block: "x" as BlockKind } }).baseTen.block).toBe("unit");
    expect(BASE_TEN.normalize!(DEFAULT_MATHS)).toBe(DEFAULT_MATHS);
    expect(MATHS_KINDS["base-ten"]).toBe(BASE_TEN);
    expect(BASE_TEN.selectAfterTap).toBe(false);
    const s = setup();
    s.pose("ten", [300, 400]);
    s.pose("unit", [600, 100]);
    expect(BASE_TEN.find!({ doc: s.doc, page: s.page, opts: DEFAULT_MATHS, measure })).toHaveLength(2);
  });
});
