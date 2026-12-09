import { describe, expect, it } from "vitest";
import type { ShapeElement } from "../../core/api";
import { realCore } from "../../test-support/real-core";
import { composeInsert } from "../tools/compose";
import { DEFAULT_MATHS, type MathsEnv } from "./kind";
import { MONEY, MONEY_VALUES, moneyOf, PLAY_NOTE, readMoney } from "./money";
import { MATHS_KINDS } from "./registry";

const measure = (s: string, size: number): number => s.length * size * 0.6;
function pose(cents: number) {
  const doc = realCore.blank();
  const page = doc.pageIds()[0]!;
  const env: MathsEnv = { doc, page, opts: { ...DEFAULT_MATHS, money: { cents } }, measure };
  const ids = composeInsert({ doc, insert: (src) => doc.insertFragment(src, page, 0, 0) }, page, (add, fp, frag) => MONEY.build(add, fp, [500, 400], env, frag))!.ids;
  const shapes = ids.map((id) => doc.element(id) as ShapeElement);
  return { doc, page, env, ids, shapes };
}

describe("OH48 M12 monnaie (#35, #36, § 9, R2)", () => {
  it("OH48 M12 valeurs : treize, dans l'ordre ; pièces à 4 unités par mm, billets à 2", () => {
    expect(MONEY_VALUES.map((v) => v.label)).toEqual(["1 c", "2 c", "5 c", "10 c", "20 c", "50 c", "1 €", "2 €", "5 €", "10 €", "20 €", "50 €", "100 €"]);
    expect(MONEY_VALUES[0]).toMatchObject({ kind: "coin", w: 65, fill: "#a18072" });
    expect(MONEY_VALUES[7]).toMatchObject({ kind: "coin", w: 103, fill: "#ced4da", core: { fill: "#fab005" } });
    expect(MONEY_VALUES[8]).toMatchObject({ kind: "note", w: 240, h: 124, fill: "#e9ecef" });
    expect(MONEY_VALUES[12]).toMatchObject({ kind: "note", w: 294, h: 154, fill: "#b2f2bb" });
  });
  it("OH48 M12 pose 50 c : une ellipse or, valeur écrite ; une étape", () => {
    const s = pose(50);
    expect(s.shapes).toHaveLength(1);
    expect(s.shapes[0]!.shape).toMatchObject({ shape: "ellipse", fill: "#fab005", label: "50 c" });
    s.doc.undo();
    expect(s.doc.elementIds(s.page)).toHaveLength(0);
  });
  it("OH48 M12 pose 2 € : anneau gris et cœur or groupés, valeur sur le cœur", () => {
    const s = pose(200);
    expect(s.shapes).toHaveLength(2);
    expect(new Set(s.shapes.map((e) => e.group?.[0])).size).toBe(1);
    const core = s.shapes.find((e) => e.shape.label === "2 €")!;
    expect(core.shape.fill).toBe("#fab005");
    expect(s.shapes.find((e) => e !== core)!.shape.fill).toBe("#ced4da");
  });
  it("OH48 M12 pose 5 € : rectangle à coins arrondis, « 5 € » et « pour jouer » (§ 9)", () => {
    const s = pose(500);
    expect(s.shapes[0]!.shape).toMatchObject({ shape: "rect", w: 240, h: 124, fill: "#e9ecef", label: `5 €\n${PLAY_NOTE}` });
    expect(s.shapes[0]!.look?.roundness).toBe("round");
  });
  it("OH48 M12 lecture : moneyOf, readMoney ; une ellipse marquée « 5 € » n'est pas un billet ; find", () => {
    expect(moneyOf("2 €")?.cents).toBe(200);
    expect(moneyOf("5 €\npour jouer")?.cents).toBe(500);
    expect(moneyOf("1 c")?.cents).toBe(1);
    expect(moneyOf("3 €")).toBeNull();
    const s = pose(200);
    expect(readMoney(s.doc, s.ids)?.cents).toBe(200);
    expect(MONEY.find!(s.env)).toHaveLength(1);
    const odd = s.doc.apply({ type: "AddShape", page: s.page, shape: "ellipse", x0: 0, y0: 0, x1: 90, y1: 90, style: { color: "#1e1e1e", width: 2 }, fill: "#ffffff" }).ids[0]!;
    s.doc.apply({ type: "SetShapeLabel", id: odd, label: "5 €" });
    expect(readMoney(s.doc, [odd])).toBeNull();
  });
  it("OH48 M12 − et + : de 1 c à 100 €, bornés ; normalize ; registre ; l'outil reste", () => {
    expect(MONEY.step(DEFAULT_MATHS, 1).money.cents).toBe(200);
    expect(MONEY.step({ ...DEFAULT_MATHS, money: { cents: 1 } }, -1).money.cents).toBe(1);
    expect(MONEY.step({ ...DEFAULT_MATHS, money: { cents: 10000 } }, 1).money.cents).toBe(10000);
    expect(MONEY.normalize!({ ...DEFAULT_MATHS, money: { cents: 3 } }).money.cents).toBe(100);
    expect(MONEY.normalize!(DEFAULT_MATHS)).toBe(DEFAULT_MATHS);
    expect(MATHS_KINDS["money"]).toBe(MONEY);
    expect(MONEY.selectAfterTap).toBe(false);
  });
});
