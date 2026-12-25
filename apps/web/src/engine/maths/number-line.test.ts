import { describe, expect, it } from "vitest";
import type { Change, CoreDocument, ShapeElement, TextElement } from "../../core/api";
import { realCore } from "../../test-support/real-core";
import { applyMatrix, linePath, type Pt } from "../../core/shapes";
import type { KeyLike } from "../input/keys";
import type { InputSample } from "../input/sampler";
import { createMathsTool } from "../tools/maths";
import type { ToolContext } from "../tools/tool";
import { composeInsert } from "../tools/compose";
import { centerOf, DEFAULT_MATHS, type MathsEnv, type NumberLineOpts } from "./kind";
import { MATHS_KINDS } from "./registry";
import { bondLabel, LINE_LENGTH, MAX_MINOR, minorAllowed, minorCount, minorDivisions, normalizeLine, NUMBER_LINE, parseValue, readNumberLine, readNumberLines, valueAt, valueText } from "./number-line";

const measure = (s: string, size: number): number => s.length * size * 0.6;
const line = (p: Partial<NumberLineOpts>): NumberLineOpts => normalizeLine({ ...DEFAULT_MATHS.numberLine, ...p });
function pose(p: Partial<NumberLineOpts> = {}, at: readonly [number, number] = [960, 540], viewWidth?: number) {
  const doc: CoreDocument = realCore.blank();
  const page = doc.pageIds()[0]!;
  const env: MathsEnv = { doc, page, opts: { ...DEFAULT_MATHS, numberLine: line(p) }, measure, ...(viewWidth === undefined ? {} : { viewWidth }) };
  const ch = composeInsert({ doc, insert: (src) => doc.insertFragment(src, page, 0, 0) }, page, (add, fp, frag) => NUMBER_LINE.build(add, fp, [at[0], at[1]], env, frag));
  const views = (ch?.ids ?? []).map((id) => doc.element(id));
  const arrow = views.find((v): v is ShapeElement => v?.kind === "shape" && v.shape.shape === "arrow");
  const minor = views.find((v): v is ShapeElement => v?.kind === "shape" && v.shape.shape === "line");
  const texts = views.filter((v): v is TextElement => v?.kind === "text").sort((a, b) => a.transform[4] - b.transform[4]);
  return { doc, page, env, ch, arrow, minor, texts };
}
const pts = (e: ShapeElement): [number, number][] => linePath(e.shape.w, e.shape.h, e.shape.points ?? []).map(([x, y]) => applyMatrix(e.transform, x, y));

describe("OH48 M8 droite graduée : tient dans la vue (#17)", () => {
  const span = (a: ShapeElement): number => { const p = pts(a); return p[p.length - 1]![0] - p[0]![0]; };
  it("OH48 M8 vue étroite : 0 à 20 au pas 2 dans 1 000 unités visibles, plus courte que 1 500 et à moitié de la vue au plus, relue", () => {
    const wide = pose({ end: 20, step: 2 });
    const narrow = pose({ end: 20, step: 2 }, [500, 540], 1000);
    const read = readNumberLine(narrow.doc, narrow.ch!.ids)!;
    const width = read.majors[read.majors.length - 1]! - read.majors[0]!;
    expect(width).toBeLessThan(LINE_LENGTH);
    expect(span(narrow.arrow!)).toBeLessThanOrEqual(500);
    expect(read.majors[0]!).toBeGreaterThanOrEqual(0);
    expect(read.majors).toHaveLength(11);
    expect(readNumberLine(wide.doc, wide.ch!.ids)!.majors[10]! - 960 + 750).toBeCloseTo(1500, 5);
  });
  it("OH48 M8 vue très étroite : l'écart ne descend pas sous 32 unités", () => {
    const t = pose({ end: 20, step: 2 }, [300, 540], 200);
    const read = readNumberLine(t.doc, t.ch!.ids)!;
    expect(read.majors[1]! - read.majors[0]!).toBeCloseTo(32, 5);
  });
});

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
  it("OH48 M8 petites graduations : à la borne exacte, 120 (pas de 5, 30 intervalles) : permises et dessinées ; 125 : refusées", () => {
    const edge = line({ end: 150, step: 5 });
    expect(minorCount(edge)).toBe(MAX_MINOR);
    expect(minorAllowed(edge)).toBe(true);
    const ok = pose({ end: 150, step: 5, minor: true });
    expect((ok.minor!.shape.points ?? []).length / 2).toBe(4 * MAX_MINOR);
    expect(minorAllowed(line({ end: 155, step: 5 }))).toBe(false);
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
  it("OH48 M8 #25 : toucher le vide pose ; sur un élément ou sous l'axe d'une droite : rien (au-dessus : un point, T5)", () => {
    const s = pose();
    expect(NUMBER_LINE.tap!(s.env, [960, 900], 6)).toBeNull();
    expect(NUMBER_LINE.tap!(s.env, [500, 530], 6)).toMatchObject({ compose: expect.any(Function) }); // T5, R3 (2) : au-dessus de l'axe : un point
    expect(NUMBER_LINE.tap!(s.env, [500, 544], 6)).toBe("ignore"); // sous l'axe : rien
    expect(NUMBER_LINE.tap!(s.env, [360, 580], 6)).toMatchObject({ run: [{ type: "SetStyle" }] }); // T5, R3 (1) : un nombre se montre ou se cache
  });
});

function toolOn(p: Partial<NumberLineOpts>) {
  const doc: CoreDocument = realCore.blank();
  const page = doc.pageIds()[0]!;
  const opts = { ...DEFAULT_MATHS, numberLine: line(p) };
  const ctx: ToolContext = {
    doc, page: () => page, camera: () => ({ zoom: 1, tx: 0, ty: 0 }), run: (c) => doc.apply(c),
    runAll: (cmds) => { let last: Change | null = null; for (const c of cmds) last = doc.apply(c); return last; },
    insert: (src) => doc.insertFragment(src, page, 0, 0), pointerType: () => "touch", selectPosed: () => undefined, viewCenter: () => [960, 540],
  };
  const tool = createMathsTool(ctx, () => "number-line", () => opts, measure);
  let t = 0;
  const sample = (x: number, y: number): InputSample => ({ x, y, pressure: 0.5, tiltX: 0, tiltY: 0, t: (t += 16) });
  const tap = (x: number, y: number): void => { tool.begin(1, [sample(x, y)]); tool.close(1, "end"); };
  const drag = (a: Pt, b: Pt): void => {
    tool.begin(1, [sample(a[0], a[1])]);
    for (let i = 1; i <= 8; i++) tool.extend(1, [sample(a[0] + ((b[0] - a[0]) * i) / 8, a[1] + ((b[1] - a[1]) * i) / 8)], []);
    tool.close(1, "end");
  };
  const all = () => doc.elementIds(page).map((id) => doc.element(id));
  const named = (s: string): TextElement[] => all().filter((e): e is TextElement => e?.kind === "text" && e.text.content === s);
  const k = (key: string): KeyLike => ({ key, ctrlKey: false, metaKey: false, shiftKey: false, altKey: false, isComposing: false, target: null });
  const env: MathsEnv = { doc, page, opts, measure };
  return { doc, page, tool, tap, drag, all, named, k, env, sample };
}
const bonds = (all: () => (ReturnType<CoreDocument["element"]>)[]): ShapeElement[] =>
  all().filter((e): e is ShapeElement => e?.kind === "shape" && e.shape.shape === "arrow" && (e.shape.points?.length ?? 0) === 2);

describe("OH48 M8 gestes de la droite graduée (#20, #22 à #24, R3, R7)", () => {
  it("OH48 M8 gestes : toucher un nombre masqué le montre, encore : le cache ; une étape chacun", () => {
    const s = toolOn({ end: 20, step: 2, minor: true, numbers: false });
    s.tap(960, 200);
    const l = readNumberLines(s.env)[0]!;
    expect(s.named("4")[0]!.look?.opacity).toBe(0);
    s.tap(l.majors[2]!, l.y + 40);
    expect(s.named("4")[0]!.look?.opacity).toBeUndefined();
    s.tap(l.majors[2]!, l.y + 40);
    expect(s.named("4")[0]!.look?.opacity).toBe(0);
    s.doc.undo();
    expect(s.named("4")[0]!.look?.opacity).toBeUndefined();
  });
  it("OH48 M8 gestes : juste au-dessus de l'axe : point « A » sur la graduation la plus proche, rouge, nom au-dessus, groupe à part ; « B » ensuite", () => {
    const s = toolOn({ end: 20, step: 2 });
    s.tap(960, 200);
    const l = readNumberLines(s.env)[0]!;
    s.tap(l.majors[2]! + 20, l.y - 16);
    const a = s.named("A")[0]!;
    const disc = s.all().find((e): e is ShapeElement => e?.kind === "shape" && e.shape.shape === "ellipse")!;
    expect(disc.shape.fill).toBe("#e03131");
    expect(centerOf(s.doc, [disc.id])![0]).toBeCloseTo(l.majors[2]!, 0);
    expect(centerOf(s.doc, [disc.id])![1]).toBeCloseTo(l.y, 0);
    expect(a.transform[5] + a.text.boxHeight).toBeLessThan(l.y);
    expect(disc.group?.[0]).toBe(a.group?.[0]);
    expect(disc.group?.[0]).not.toBe(s.doc.element(l.ids[0]!)?.group?.[0]);
    s.tap(l.majors[2]!, l.y - 10);
    expect(s.named("B")).toHaveLength(1);
    s.doc.undo();
    s.doc.undo();
    expect(s.named("A")).toHaveLength(0);
  });
  it("OH48 M8 gestes : sous l'axe entre deux nombres : rien (bande, R3)", () => {
    const s = toolOn({ end: 20, step: 2 });
    s.tap(960, 200);
    const l = readNumberLines(s.env)[0]!;
    const n = s.all().length;
    s.tap(l.majors[2]! + 75, l.y + 10);
    expect(s.all()).toHaveLength(n);
  });
  it("OH48 M8 gestes : glisser de 4 à 10 : bond « +6 », flèche courbe au-dessus, une étape ; de 10 à 4 : « −6 »", () => {
    const s = toolOn({ end: 20, step: 2 });
    s.tap(960, 200);
    const l = readNumberLines(s.env)[0]!;
    s.drag([l.majors[2]!, l.y], [l.majors[5]! + 10, l.y + 5]);
    expect(s.named("+6")).toHaveLength(1);
    const bond = bonds(s.all)[0]!;
    expect(bond.look?.roundness).toBe("round");
    const bp = pts(bond);
    expect(bp[0]![0]).toBeCloseTo(l.majors[2]!, 6);
    expect(bp[2]![0]).toBeCloseTo(l.majors[5]!, 6);
    expect(bp[1]![1]).toBeCloseTo(l.y - 16 - 160, 6);
    expect(bond.group?.[0]).toBe(s.named("+6")[0]!.group?.[0]);
    s.drag([l.majors[5]!, l.y], [l.majors[2]!, l.y]);
    expect(s.named("−6")).toHaveLength(1);
    s.doc.undo();
    expect(s.named("−6")).toHaveLength(0);
  });
  it("OH48 M8 gestes : même graduation : rien ; départ hors d'une droite : une droite posée (OT36, C28)", () => {
    const s = toolOn({ end: 20, step: 2 });
    s.tap(960, 200);
    const l = readNumberLines(s.env)[0]!;
    const n = s.all().length;
    s.drag([l.majors[2]!, l.y], [l.majors[2]! + 20, l.y]);
    expect(s.all()).toHaveLength(n);
    s.drag([100, 900], [400, 900]);
    expect(s.all().length).toBeGreaterThan(n);
  });
  it("OH48 M8 gestes : aperçu du bond pendant le glisser (flèche ronde) ; abandonné : rien d'écrit", () => {
    const s = toolOn({ end: 20, step: 2 });
    s.tap(960, 200);
    const l = readNumberLines(s.env)[0]!;
    s.tool.begin(1, [s.sample(l.majors[2]!, l.y)]);
    s.tool.extend(1, [s.sample(l.majors[5]!, l.y)], []);
    const p = s.tool.live().overlay?.shapes[0];
    expect(p?.shape).toBe("arrow");
    expect(p?.look?.roundness).toBe("round");
    s.tool.close(1, "cancel");
    expect(s.named("+6")).toHaveLength(0);
  });
  it("OH48 M8 gestes : clavier (#24, R7) : → montre le curseur sur la première graduation ; → → Entrée : point sur 4 ; B, → → →, B : « +6 » ; Échap", () => {
    const s = toolOn({ end: 20, step: 2 });
    s.tool.key(s.k("Enter"));
    const l = readNumberLines(s.env)[0]!;
    expect(s.tool.key(s.k("ArrowRight"))).toBe(true);
    expect(s.tool.live().overlay?.trace?.ring).toMatchObject({ x: l.majors[0], y: l.y });
    s.tool.key(s.k("ArrowRight"));
    s.tool.key(s.k("ArrowRight"));
    s.tool.key(s.k("Enter"));
    const a = s.named("A")[0]!;
    expect(a.transform[4] + a.text.boxWidth / 2).toBeCloseTo(l.majors[2]!, 6);
    s.tool.key(s.k("b"));
    for (let i = 0; i < 3; i++) s.tool.key(s.k("ArrowRight"));
    expect(s.tool.live().overlay?.shapes).toHaveLength(1);
    s.tool.key(s.k("b"));
    expect(s.named("+6")).toHaveLength(1);
    expect(s.tool.key(s.k("Escape"))).toBe(true);
    expect(s.tool.key(s.k("Escape"))).toBe(false);
  });
  it("OH48 M8 gestes : bond après déplacement de la droite, relue par sa forme (Review Focus 2)", () => {
    const s = toolOn({ end: 20, step: 2 });
    s.tap(960, 200);
    s.doc.apply({ type: "Transform", ids: [...readNumberLines(s.env)[0]!.ids], matrix: [1, 0, 0, 1, 37, 120] });
    const l = readNumberLines(s.env)[0]!;
    s.drag([l.majors[1]!, l.y], [l.majors[4]!, l.y]);
    expect(s.named("+6")).toHaveLength(1);
  });
  it("OH48 M8 gestes : arrêts : grandes graduations seulement (R7), valeurs ; act hors bornes : null ; bondLabel", () => {
    const s = toolOn({ end: 20, step: 2, minor: true });
    s.tap(960, 200);
    const l = readNumberLines(s.env)[0]!;
    const st = NUMBER_LINE.stops!(s.env, l.ids);
    expect(st).toHaveLength(11);
    expect(st[5]!.value).toBe(10);
    expect(NUMBER_LINE.act!(s.env, l.ids, 40)).toBeNull();
    expect([bondLabel(6, null), bondLabel(-2, null), bondLabel(0.75, 4)]).toEqual(["+6", "−2", "+3/4"]);
  });
});
