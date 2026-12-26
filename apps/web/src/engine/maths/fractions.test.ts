import { describe, expect, it } from "vitest";
import type { Change, CoreDocument, ShapeElement, TextElement } from "../../core/api";
import { realCore } from "../../test-support/real-core";
import type { Pt } from "../../core/shapes";
import type { InputSample } from "../input/sampler";
import type { KeyLike } from "../input/keys";
import { composeInsert } from "../tools/compose";
import { createMathsTool } from "../tools/maths";
import type { ToolContext } from "../tools/tool";
import { ARC_STEP, FRACTIONS, PART_BLUE, readFraction, sectorRing } from "./fractions";
import { centerOf, DEFAULT_MATHS, type FractionOpts, type MathsEnv, type MathsOpts } from "./kind";
import { MATHS_KINDS } from "./registry";

const measure = (s: string, size: number): number => s.length * size * 0.6;
const STYLE = { color: "#1e1e1e", width: 3 };
const withFr = (p: Partial<FractionOpts>): MathsOpts => ({ ...DEFAULT_MATHS, fractions: { ...DEFAULT_MATHS.fractions, ...p } });
function setup(p: Partial<FractionOpts> = {}) {
  const doc: CoreDocument = realCore.blank();
  const page = doc.pageIds()[0]!;
  let opts = withFr(p);
  const ctx: ToolContext = {
    doc, page: () => page, camera: () => ({ zoom: 1, tx: 0, ty: 0 }), run: (c) => doc.apply(c),
    runAll: (cmds) => { let last: Change | null = null; for (const c of cmds) last = doc.apply(c); return last; },
    insert: (src) => doc.insertFragment(src, page, 0, 0), pointerType: () => "touch", selectPosed: () => undefined, viewCenter: () => [960, 400],
  };
  const tool = createMathsTool(ctx, () => "fractions", () => opts, measure);
  const env = (): MathsEnv => ({ doc, page, opts, measure });
  const pose = (at: Pt): readonly string[] => composeInsert(ctx, page, (add, fp, frag) => FRACTIONS.build(add, fp, at, env(), frag))!.ids;
  let t = 0;
  const tap = (x: number, y: number): void => {
    const s: InputSample = { x, y, pressure: 0.5, tiltX: 0, tiltY: 0, t: (t += 16) };
    tool.begin(1, [s]);
    tool.close(1, "end");
  };
  const k = (key: string): KeyLike => ({ key, ctrlKey: false, metaKey: false, shiftKey: false, altKey: false, isComposing: false, target: null });
  const parts = (ids: readonly string[]): ShapeElement[] => ids.map((id) => doc.element(id)).filter((e): e is ShapeElement => e?.kind === "shape");
  const textOf = (ids: readonly string[]): string | undefined => ids.map((id) => doc.element(id)).find((e): e is TextElement => e?.kind === "text")?.text.content;
  return { doc, page, tool, env, pose, tap, k, parts, textOf, set: (q: Partial<FractionOpts>) => { opts = withFr({ ...opts.fractions, ...q }); } };
}

describe("OH48 M9 fractions (#26 à #29, DA-2)", () => {
  it("OH48 M9 sectorRing : centre, puis l'arc de midi dans le sens des aiguilles, un sommet tous les 6° au plus", () => {
    const r = sectorRing([0, 0], 150, 0, 4);
    expect(r[0]).toEqual([0, 0]);
    expect(r[1]![0]).toBeCloseTo(0, 6);
    expect(r[1]![1]).toBeCloseTo(-150, 6);
    expect(r.at(-1)![0]).toBeCloseTo(150, 6);
    expect(r.at(-1)![1]).toBeCloseTo(0, 6);
    expect(r).toHaveLength(17);
    const angle = (p: Pt): number => Math.atan2(p[0], -p[1]);
    for (let i = 2; i < r.length; i++) expect(angle(r[i]!) - angle(r[i - 1]!)).toBeLessThanOrEqual(ARC_STEP + 1e-9);
  });
  it("OH48 M9 barre de 4, fraction écrite : quatre rectangles blancs de 150 × 80, « 0/4 » 16 dessous, groupés, une étape", () => {
    const s = setup({ write: true });
    const ids = s.pose([960, 400]);
    const ps = s.parts(ids).sort((a, b) => a.transform[4] - b.transform[4]);
    expect(ps).toHaveLength(4);
    expect(ps.map((p) => [p.shape.shape, p.shape.w, p.shape.h, p.shape.fill])).toEqual(Array.from({ length: 4 }, () => ["rect", 150, 80, "#ffffff"]));
    expect(ps[0]!.transform[4]).toBeCloseTo(660, 6);
    expect(s.textOf(ids)).toBe("0/4");
    const t = ids.map((id) => s.doc.element(id)).find((e): e is TextElement => e?.kind === "text")!;
    expect(t.transform[5]).toBeCloseTo(400 + 40 + 16, 6);
    expect(new Set(ids.map((id) => s.doc.element(id)?.group?.[0])).size).toBe(1);
    s.doc.undo();
    expect(s.doc.elementIds(s.page)).toHaveLength(0);
  });
  for (const old of [false, true]) it(`OT90 fraction ${old ? "d'un ancien fichier (plate)" : "neuve (en relief)"} : bleu exact, compte juste, aspect gardé`, () => {
    const s = setup({ shape: "disc", parts: 8, write: true });
    const ids = s.pose([960, 400]);
    const parts = s.parts(ids).map((p) => p.id);
    if (old) s.doc.apply({ type: "SetStyle", ids: parts, patch: { relief: null } });
    for (const i of [0, 3, 6]) s.tap(960 + 90 * Math.sin((2 * i + 1) * (Math.PI / 8)), 400 - 90 * Math.cos((2 * i + 1) * (Math.PI / 8)));
    expect(s.textOf(ids)).toBe("3/8");
    expect(s.parts(ids).filter((p) => p.shape.fill === PART_BLUE)).toHaveLength(3);
    expect(new Set(s.parts(ids).map((p) => p.look?.relief))).toEqual(new Set([old ? undefined : "slab"]));
    expect(readFraction(s.doc, ids)?.parts).toHaveLength(8);
  });
  it("OH48 M9 disque de 8 : huit secteurs, lignes fermées blanches, sans texte", () => {
    const s = setup({ shape: "disc", parts: 8 });
    const ids = s.pose([960, 400]);
    const ps = s.parts(ids);
    expect(ps).toHaveLength(8);
    expect(ps.every((p) => p.shape.polygon === true && p.shape.fill === "#ffffff")).toBe(true);
    expect(s.textOf(ids)).toBeUndefined();
  });
  it("OH48 M9 colorier (#27) : trois touchers : « 3/4 », bleus ; encore un : blanc, « 2/4 » ; couleur et texte dans un seul lot (une étape)", () => {
    const s = setup({ write: true });
    const ids = s.pose([960, 400]);
    const ps = s.parts(ids).sort((a, b) => a.transform[4] - b.transform[4]);
    for (const p of ps.slice(0, 3)) s.tap(p.transform[4] + 75, 400);
    expect(s.textOf(ids)).toBe("3/4");
    expect(s.parts(ids).filter((p) => p.shape.fill === PART_BLUE)).toHaveLength(3);
    s.tap(ps[0]!.transform[4] + 75, 400);
    expect(s.textOf(ids)).toBe("2/4");
    expect(s.doc.element(ps[0]!.id)).toMatchObject({ shape: { fill: "#ffffff" } });
    // G9 : un seul `run` (Fill puis SetText), joué par `ctx.runAll` : une étape d'annulation dans le moteur (OG41 D5).
    const w = FRACTIONS.tap!(s.env(), [ps[3]!.transform[4] + 75, 400], 6);
    expect(w !== null && w !== "ignore" && "run" in w ? w.run.map((c) => c.type) : null).toEqual(["Fill", "SetText"]);
  });
  it("OH48 M9 fraction faite à la main (rectangles groupés, texte « 0/3 ») : coloriée, son texte suit (Review Focus 5, DA-2)", () => {
    const s = setup();
    const r = (x: number): string => s.doc.apply({ type: "AddShape", page: s.page, shape: "rect", x0: x, y0: 100, x1: x + 100, y1: 180, style: STYLE, fill: "#ffffff" }).ids[0]!;
    const a = r(100);
    const b = r(200);
    const c = r(300);
    const t = s.doc.apply({ type: "SetText", page: s.page, id: null, x: 200, y: 200, content: "0/3", color: "#1e1e1e", size: 32, boxWidth: 80, boxHeight: 40 }).ids[0]!;
    s.doc.apply({ type: "Group", ids: [a, b, c, t] });
    expect(readFraction(s.doc, [a, b, c, t])?.parts).toEqual([a, b, c]);
    s.tap(250, 140);
    expect(s.doc.element(b)).toMatchObject({ shape: { fill: PART_BLUE } });
    expect(s.textOf([t])).toBe("1/3");
  });
  it("OH48 M9 toucher le texte d'une fraction : rien ; toucher le vide : pose ; forme seule sans texte : couleur seule", () => {
    const s = setup({ write: true });
    const ids = s.pose([960, 400]);
    expect(FRACTIONS.tap!(s.env(), [960, 470], 6)).toBe("ignore");
    expect(FRACTIONS.tap!(s.env(), [200, 900], 6)).toBeNull();
    const lone = s.doc.apply({ type: "AddShape", page: s.page, shape: "ellipse", x0: 100, y0: 700, x1: 200, y1: 800, style: STYLE, fill: "#ffffff" }).ids[0]!;
    const w = FRACTIONS.tap!(s.env(), [150, 750], 6);
    expect(w).toEqual({ run: [{ type: "Fill", page: s.page, target: { kind: "inside", id: lone }, color: PART_BLUE }] });
    expect(ids.length).toBe(5);
  });
  it("OH48 M9 arrêts (#29) : barre de gauche à droite ; disque dans le sens des aiguilles depuis midi", () => {
    const s = setup();
    const bar = s.pose([960, 200]);
    const st = FRACTIONS.stops!(s.env(), bar);
    expect(st.map((x) => Math.round(x.at[0]))).toEqual([735, 885, 1035, 1185]);
    s.set({ shape: "disc", parts: 8 });
    const disc = s.pose([960, 600]);
    const ds = FRACTIONS.stops!(s.env(), disc);
    const angle = (p: Pt): number => { const a = Math.atan2(p[0] - 960, 600 - p[1]); return a < 0 ? a + 2 * Math.PI : a; };
    const as = ds.map((x) => angle(x.at));
    expect(as[0]).toBeGreaterThan(0);
    expect(as[0]).toBeLessThan(Math.PI / 4);
    for (let i = 1; i < as.length; i++) expect(as[i]!).toBeGreaterThan(as[i - 1]!);
  });
  it("OH48 M9 clavier (#29) : → → Espace colorie la 2ᵉ part de la dernière posée ; Entrée aussi", () => {
    const s = setup({ shape: "disc", parts: 8 });
    s.tap(960, 400);
    const ids = s.doc.elementIds(s.page);
    s.tool.key(s.k("ArrowRight"));
    s.tool.key(s.k("ArrowRight"));
    expect(s.tool.key(s.k(" "))).toBe(true);
    const second = readFraction(s.doc, ids)!.parts[1]!;
    expect(s.doc.element(second)).toMatchObject({ shape: { fill: PART_BLUE } });
    s.tool.key(s.k("Enter"));
    expect(s.doc.element(second)).toMatchObject({ shape: { fill: "#ffffff" } });
  });
  it("OH48 M9 comparer (#28) : Entrée pose la suivante sous la dernière, alignée à gauche, 24 plus bas ; même largeur", () => {
    const s = setup();
    s.tool.key(s.k("Enter"));
    const first = s.doc.elementIds(s.page);
    s.set({ parts: 3 });
    s.tool.key(s.k("Enter"));
    const second = s.doc.elementIds(s.page).filter((id) => !first.includes(id));
    const b1 = s.doc.bounds(first)!;
    const b2 = s.doc.bounds(second)!;
    expect(Math.abs(b2.x0 - b1.x0)).toBeLessThanOrEqual(2);
    expect(Math.abs(b2.x1 - b1.x1)).toBeLessThanOrEqual(2);
    expect(b2.y0 - b1.y1).toBeGreaterThanOrEqual(22);
    expect(b2.y0 - b1.y1).toBeLessThanOrEqual(30);
    expect(s.parts(second).every((p) => Math.abs(p.shape.w - 200) < 1e-6)).toBe(true);
  });
  it("OH48 M9 − et + : 2 à 12 parts ; normalize ; registre ; find", () => {
    expect(FRACTIONS.step(withFr({ parts: 2 }), -1).fractions.parts).toBe(2);
    expect(FRACTIONS.step(withFr({ parts: 12 }), 1).fractions.parts).toBe(12);
    expect(FRACTIONS.step(DEFAULT_MATHS, 1).fractions.parts).toBe(5);
    expect(FRACTIONS.normalize!(withFr({ parts: 40 })).fractions.parts).toBe(12);
    expect(FRACTIONS.normalize!(DEFAULT_MATHS)).toBe(DEFAULT_MATHS);
    expect(MATHS_KINDS["fractions"]).toBe(FRACTIONS);
    const s = setup();
    s.pose([960, 400]);
    expect(FRACTIONS.find!(s.env())).toHaveLength(1);
    expect(centerOf(s.doc, s.doc.elementIds(s.page))![0]).toBeCloseTo(960, 0);
  });
});
