import { describe, expect, it } from "vitest";
import type { Command, CoreDocument } from "../core/api";
import { createWasmCalculator } from "../core/calculator";
import { realCore, realWasm } from "../test-support/real-core";
import { CURVE_COLORS, curveCommands, curvesOf, labelBox, nextCurve, readCurveInput, curveLabel, replaceCurveCommands, type CurveEnv } from "./curve-model";

type Cmd = Command | ((created: readonly string[]) => Command);
/** Applique un lot comme `runAll` du moteur (fonction = commande qui lit les ids créés juste avant). */
function apply(doc: CoreDocument, cmds: readonly Cmd[]): void {
  let created: readonly string[] = [];
  for (const c of cmds) {
    const ch = doc.apply(typeof c === "function" ? c(created) : c);
    if (ch.ids.length > 0) created = ch.ids;
  }
}
const calc = createWasmCalculator(realWasm);
const env: CurveEnv = {
  evaluate: (src, xs) => calc.evaluateAt(src, xs),
  axes: { originX: 960, originY: 540, spacingX: 60, spacingY: 60 },
  clip: { x0: 0, y0: 0, x1: 1920, y1: 1080 },
  measure: (t, size) => t.length * size * 0.5,
};

describe("lecture de la saisie (OK16, M15)", () => {
  it("« f(x) = » ou « y = » facultatif ; nom gardé s'il est donné", () => {
    expect(readCurveInput("2x + 1")).toEqual({ name: null, expr: "2x + 1" });
    expect(readCurveInput(" g(x) = x² ")).toEqual({ name: "g", expr: "x²" });
    expect(readCurveInput("y = 1/x")).toEqual({ name: null, expr: "1/x" });
  });
});

describe("modèle des courbes (OK16, M15)", () => {
  it("poser « 2x + 1 » : un groupe d'une ligne et d'un texte « f(x) = 2x + 1 », reconnu comme courbe", () => {
    const doc = realCore.blank();
    const page = doc.pageIds()[0]!;
    const next = nextCurve([]);
    expect(next).toEqual({ name: "f", color: CURVE_COLORS[0] });
    const r = curveCommands(page, { ...next, expr: "2x + 1", hidden: false }, env);
    expect(r.ok).toBe(true);
    if (r.ok) apply(doc, r.cmds);
    const curves = curvesOf(doc, page);
    expect(curves).toHaveLength(1);
    expect(curves[0]).toMatchObject({ name: "f", expr: "2x + 1", color: CURVE_COLORS[0], hidden: false });
    const kinds = curves[0]!.ids.map((id) => doc.element(id)?.kind).sort();
    expect(kinds).toEqual(["shape", "text"]);
    expect(nextCurve(curves)).toEqual({ name: "g", color: CURVE_COLORS[1] });
  });

  it("« 1/x » : deux lignes (coupée en 0) ; faute d'écriture : erreur, aucune commande", () => {
    const doc = realCore.blank();
    const page = doc.pageIds()[0]!;
    const r = curveCommands(page, { name: "h", color: "#27AE60", expr: "1/x", hidden: false }, env);
    if (r.ok) apply(doc, r.cmds);
    expect(curvesOf(doc, page)[0]!.ids.filter((id) => doc.element(id)?.kind === "shape")).toHaveLength(2);
    expect(curveCommands(page, { name: "h", color: "#27AE60", expr: "2x +", hidden: false }, env)).toEqual({ ok: false, error: "incomplete" });
  });

  it("refaire une courbe (origine déplacée) : même nom, même couleur, même rang, cachée si elle l'était", () => {
    const doc = realCore.blank();
    const page = doc.pageIds()[0]!;
    const below = doc.apply({ type: "AddShape", page, shape: "rect", x0: 0, y0: 0, x1: 10, y1: 10, style: { color: "#000000", width: 2 }, fill: null }).ids[0]!;
    const r = curveCommands(page, { name: "f", color: CURVE_COLORS[0]!, expr: "x²", hidden: true }, env);
    if (r.ok) apply(doc, r.cmds);
    const above = doc.apply({ type: "AddShape", page, shape: "rect", x0: 0, y0: 0, x1: 10, y1: 10, style: { color: "#000000", width: 2 }, fill: null }).ids[0]!;
    const before = curvesOf(doc, page)[0]!;
    expect(before.hidden).toBe(true);
    const moved = { ...env, axes: { ...env.axes, originX: 600 } };
    const again = replaceCurveCommands(doc, page, before, { name: before.name, color: before.color, expr: before.expr, hidden: before.hidden }, moved);
    if (again.ok) apply(doc, again.cmds);
    const after = curvesOf(doc, page);
    expect(after).toHaveLength(1);
    expect(after[0]).toMatchObject({ name: "f", expr: "x²", hidden: true });
    const order = doc.elementIds(page);
    expect(order[0]).toBe(below);
    expect(order.at(-1)).toBe(above);
    expect(before.ids.some((id) => doc.element(id) !== null)).toBe(false);
  });
});

describe("texte de la courbe (OK16, M15)", () => {
  it("descend sous le texte d'une autre courbe plutôt que de le chevaucher", () => {
    const doc = realCore.blank();
    const page = doc.pageIds()[0]!;
    const a = curveCommands(page, { name: "f", color: CURVE_COLORS[0]!, expr: "2x + 1", hidden: false }, env);
    if (a.ok) apply(doc, a.cmds);
    const f = curvesOf(doc, page)[0]!;
    const fb = labelBox(doc, f)!;
    const b = curveCommands(page, { name: "g", color: CURVE_COLORS[1]!, expr: "x² − 3", hidden: false }, { ...env, avoid: [fb] });
    if (b.ok) apply(doc, b.cmds);
    const gb = labelBox(doc, curvesOf(doc, page).find((c) => c.name === "g")!)!;
    const overlap = gb.x0 < fb.x1 && gb.x1 > fb.x0 && gb.y0 < fb.y1 && gb.y1 > fb.y0;
    expect(overlap).toBe(false);
  });
});

describe("relecture M15 (OK16)", () => {
  it("aucun point dans la page : « outside », aucune commande (le cœur refuserait un groupe d'un texte seul)", () => {
    expect(curveCommands("p", { name: "f", color: "#000000", expr: "x² + 100", hidden: false }, env)).toEqual({ ok: false, error: "outside" });
  });
  it("courbe groupée avec une autre ligne : reconnue par son groupe intérieur, la ligne voisine n'en fait pas partie", () => {
    const doc = realCore.blank();
    const page = doc.pageIds()[0]!;
    const r = curveCommands(page, { name: "f", color: CURVE_COLORS[0]!, expr: "x", hidden: false }, env);
    if (r.ok) apply(doc, r.cmds);
    const tangent = doc.apply({ type: "AddShape", page, shape: "line", x0: 0, y0: 0, x1: 100, y1: 100, style: { color: "#000000", width: 2 }, fill: null }).ids[0]!;
    const c = curvesOf(doc, page)[0]!;
    doc.apply({ type: "Group", ids: [...c.ids, tangent] });
    const again = curvesOf(doc, page);
    expect(again).toHaveLength(1);
    expect(again[0]!.ids).not.toContain(tangent);
  });
  it("« F(x) = » et « Y = » acceptés", () => {
    expect(readCurveInput("F(x) = x")).toEqual({ name: "f", expr: "x" });
    expect(readCurveInput("Y = 2")).toEqual({ name: null, expr: "2" });
  });
});

describe("OT36 C26 : étiquette écrite comme en classe", () => {
  it("« x^2 - 3 » se montre « x² − 3 » ; les autres puissances restent", () => {
    expect(curveLabel("f", "x^2 - 3")).toBe("f(x) = x² − 3");
    expect(curveLabel("g", "-x^3")).toBe("g(x) = −x³");
    expect(curveLabel("f", "x^23 + x^2.5 + x^2^3")).toBe("f(x) = x^23 + x^2.5 + x^2^3");
    for (const e of ["x²^2", "x^2²", "x^3²", "x²^3", "x^2 ^3", "x^2 3"]) expect(curveLabel("f", e)).toBe(`f(x) = ${e}`);
  });
});
