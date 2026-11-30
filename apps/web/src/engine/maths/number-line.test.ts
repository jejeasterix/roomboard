import { describe, expect, it } from "vitest";
import type { CoreDocument, ShapeElement, TextElement } from "../../core/api";
import { fakeCore } from "../../core/fake-core";
import { applyMatrix, linePath } from "../../core/shapes";
import { composeInsert } from "../tools/compose";
import { DEFAULT_MATHS, type MathsEnv, type NumberLineOpts } from "./kind";
import { MATHS_KINDS } from "./registry";
import { LINE_LENGTH, MAX_MINOR, minorAllowed, minorCount, minorDivisions, normalizeLine, NUMBER_LINE, parseValue, readNumberLine, valueAt, valueText } from "./number-line";

const measure = (s: string, size: number): number => s.length * size * 0.6;
const line = (p: Partial<NumberLineOpts>): NumberLineOpts => normalizeLine({ ...DEFAULT_MATHS.numberLine, ...p });
function pose(p: Partial<NumberLineOpts> = {}, at: readonly [number, number] = [960, 540]) {
  const doc: CoreDocument = fakeCore.blank();
  const page = doc.pageIds()[0]!;
  const env: MathsEnv = { doc, page, opts: { ...DEFAULT_MATHS, numberLine: line(p) }, measure };
  const ch = composeInsert({ doc, insert: (src) => doc.insertFragment(src, page, 0, 0) }, page, (add, fp, frag) => NUMBER_LINE.build(add, fp, [at[0], at[1]], env, frag));
  const views = (ch?.ids ?? []).map((id) => doc.element(id));
  const arrow = views.find((v): v is ShapeElement => v?.kind === "shape" && v.shape.shape === "arrow");
  const minor = views.find((v): v is ShapeElement => v?.kind === "shape" && v.shape.shape === "line");
  const texts = views.filter((v): v is TextElement => v?.kind === "text").sort((a, b) => a.transform[4] - b.transform[4]);
  return { doc, page, env, ch, arrow, minor, texts };
}
const pts = (e: ShapeElement): [number, number][] => linePath(e.shape.w, e.shape.h, e.shape.points ?? []).map(([x, y]) => applyMatrix(e.transform, x, y));

describe("OH48 M8 droite graduée : réglages, dessin, lecture (#17 à #21, #25, R1, R9)", () => {
  it("OH48 M8 normalizeLine (#18) : défaut gardé ; 0 à 20 au pas 2 ; au plus 40 intervalles ; Fin > Début ; bornes ±1 000 ; pas de la liste", () => {
    expect(normalizeLine(DEFAULT_MATHS.numberLine)).toEqual(DEFAULT_MATHS.numberLine);
    expect(line({ end: 20, step: 2 })).toMatchObject({ start: 0, end: 20, step: 2 });
    expect(line({ end: 100 })).toMatchObject({ start: 0, end: 40 });
    expect(line({ start: 10, end: 10 })).toMatchObject({ start: 10, end: 11 });
    expect(line({ start: -2000, end: -1990 })).toMatchObject({ start: -1000, end: -999 });
    expect(line({ start: 995, end: 1100 })).toMatchObject({ start: 995, end: 1000 });
    expect(line({ step: 0.3 }).step).toBe(0.25);
    expect(line({ start: Number.NaN, end: Number.NaN })).toMatchObject({ start: 0, end: 10 });
  });
  it("OH48 M8 petites graduations : borne 120 (R1, Review Focus 3) : 0 à 12 dessinées (108), 0 à 40 refusées", () => {
    expect([0.1, 0.25, 0.5, 1, 2, 5, 10, 25, 50, 100].map(minorDivisions)).toEqual([10, 0, 5, 10, 2, 5, 10, 10, 10, 10]);
    expect(minorCount(line({}))).toBe(90);
    expect(minorCount(line({ end: 12 }))).toBe(108);
    expect(minorAllowed(line({ end: 12 }))).toBe(true);
    expect(minorAllowed(line({ end: 40 }))).toBe(false);
    expect(minorAllowed(line({ step: 0.25, end: 2 }))).toBe(false);
    const ok = pose({ end: 12, minor: true });
    expect((ok.minor!.shape.points ?? []).length / 2).toBe(4 * 108);
    expect(pose({ end: 40, minor: true }).minor).toBeUndefined();
    expect(MAX_MINOR).toBe(120);
  });
  it("OH48 M8 valueText et parseValue (#19) : virgule, vrai moins, jamais −0 ; ¼ et ½ en fractions non simplifiées", () => {
    expect([valueText(0.25, 4), valueText(0.5, 4), valueText(1, 4), valueText(-0.25, 4)]).toEqual(["1/4", "2/4", "1", "−1/4"]);
    expect([valueText(1.5, null), valueText(-2, null), valueText(-0, null), valueText(0.3, null)]).toEqual(["1,5", "−2", "0", "0,3"]);
    expect([parseValue("1/4"), parseValue("−3/4"), parseValue("1,5"), parseValue("−2")]).toEqual([0.25, -0.75, 1.5, -2]);
    expect(parseValue("A")).toBeNull();
    expect(parseValue("1/0")).toBeNull();
  });
  it("OH48 M8 dessin (#17) : flèche et onze nombres groupés, une étape ; axe de 1 500 ; pointe 40 après ; dents ±14 ; nombres de 32", () => {
    const s = pose();
    expect(s.ch?.ids).toHaveLength(12);
    expect(s.minor).toBeUndefined();
    const p = pts(s.arrow!);
    expect(p[0]![0]).toBeCloseTo(960 - LINE_LENGTH / 2, 6);
    expect(p[0]![1]).toBeCloseTo(540, 6);
    expect(p.at(-1)![0]).toBeCloseTo(960 + LINE_LENGTH / 2 + 40, 6);
    expect(p.filter((q) => Math.abs(q[1] - 526) < 1e-6)).toHaveLength(11);
    expect(p.filter((q) => Math.abs(q[1] - 554) < 1e-6)).toHaveLength(11);
    expect(s.texts.map((t) => t.text.content)).toEqual(["0", "1", "2", "3", "4", "5", "6", "7", "8", "9", "10"]);
    expect(s.texts[0]!.text.size).toBe(32);
    expect(s.texts[0]!.transform[5]).toBeCloseTo(560, 6);
    expect(new Set(s.ch!.ids.map((id) => s.doc.element(id)?.group?.[0])).size).toBe(1);
    expect(s.texts.every((t) => t.look?.opacity === undefined)).toBe(true);
    s.doc.undo();
    expect(s.doc.elementIds(s.page)).toHaveLength(0);
  });
  it("OH48 M8 nombres masqués (#20, DA-6) : écrits à l'opacité 0 et relus quand même", () => {
    const s = pose({ numbers: false });
    expect(s.texts.every((t) => t.look?.opacity === 0)).toBe(true);
    const l = readNumberLine(s.doc, s.ch!.ids)!;
    expect(valueAt(l, l.majors[3]!)).toBe(3);
  });
  it("OH48 M8 lecture (#21) : grandes graduations et valeurs ; pas ¼ : « 1/4 », « 2/4 »… relues, dénominateur 4", () => {
    const s = pose({ end: 20, step: 2 });
    const l = readNumberLine(s.doc, s.ch!.ids)!;
    expect(l.majors).toHaveLength(11);
    expect(l.y).toBeCloseTo(540, 6);
    expect(valueAt(l, l.majors[2]!)).toBe(4);
    expect(l.numbers).toHaveLength(11);
    const q = pose({ start: 0, end: 1, step: 0.25 });
    expect(q.texts.map((t) => t.text.content)).toEqual(["0", "1/4", "2/4", "3/4", "1"]);
    const lq = readNumberLine(q.doc, q.ch!.ids)!;
    expect(lq.denom).toBe(4);
    expect(valueAt(lq, lq.majors[3]!)).toBe(0.75);
  });
  it("OH48 M8 lecture : déplacée, la droite se relit (Review Focus 2, #21)", () => {
    const s = pose({ end: 20, step: 2 });
    s.doc.apply({ type: "Transform", ids: [...s.ch!.ids], matrix: [1, 0, 0, 1, 100, 50] });
    const l = readNumberLine(s.doc, s.ch!.ids)!;
    expect(l.y).toBeCloseTo(590, 6);
    expect(l.majors[0]).toBeCloseTo(310, 6);
    expect(valueAt(l, l.majors[5]!)).toBe(10);
  });
  it("OH48 M8 lecture : tournée, elle n'est plus reconnue (R9, Review Focus 2)", () => {
    const s = pose();
    s.doc.apply({ type: "Rotate", ids: [...s.ch!.ids], angle: 30 });
    expect(readNumberLine(s.doc, s.ch!.ids)).toBeNull();
    expect(NUMBER_LINE.find!(s.env)).toEqual([]);
  });
  it("OH48 M8 lecture : sans deux nombres lisibles, la droite n'est pas reconnue ; find la trouve sinon", () => {
    const s = pose({ end: 2 });
    expect(NUMBER_LINE.find!(s.env)).toHaveLength(1);
    for (const t of s.texts.slice(1)) {
      s.doc.apply({ type: "SetText", page: s.page, id: t.id, x: 0, y: 0, content: "A", color: "#1e1e1e", size: t.text.size, boxWidth: t.text.boxWidth, boxHeight: t.text.boxHeight });
    }
    expect(readNumberLine(s.doc, s.ch!.ids)).toBeNull();
  });
  it("OH48 M8 #11 : − et + changent le pas dans la liste, bornés ; normalize rend le même objet s'il ne change rien ; registre", () => {
    expect(NUMBER_LINE.step(DEFAULT_MATHS, 1).numberLine.step).toBe(2);
    expect(NUMBER_LINE.step(DEFAULT_MATHS, -1).numberLine.step).toBe(0.5);
    const top = { ...DEFAULT_MATHS, numberLine: line({ step: 100, end: 1000 }) };
    expect(NUMBER_LINE.step(top, 1).numberLine.step).toBe(100);
    expect(NUMBER_LINE.normalize!(DEFAULT_MATHS)).toBe(DEFAULT_MATHS);
    expect(MATHS_KINDS["number-line"]).toBe(NUMBER_LINE);
  });
  it("OH48 M8 #25 : toucher le vide pose ; sur un élément ou dans la bande d'une droite : rien", () => {
    const s = pose();
    expect(NUMBER_LINE.tap!(s.env, [960, 900], 6)).toBeNull();
    expect(NUMBER_LINE.tap!(s.env, [500, 530], 6)).toBe("ignore");
    expect(NUMBER_LINE.tap!(s.env, [360, 580], 6)).toBe("ignore");
  });
});
