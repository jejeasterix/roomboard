import { describe, expect, it, vi } from "vitest";
import type { Change, Command, CoreDocument, Matrix, TextElement } from "../../core/api";
import type { Pt } from "../../core/shapes";
import { realCore } from "../../test-support/real-core";
import { screenToWorld, worldToScreen, type Camera } from "../camera";
import { BASE_TEN, blockKind } from "../maths/base-ten";
import { FRACTIONS, PART_BLUE, readFraction } from "../maths/fractions";
import { DEFAULT_MATHS, type MathsEnv, type MathsKind, type MathsOpts } from "../maths/kind";
import { MONEY, readMoney } from "../maths/money";
import { NUMBER_LINE, readNumberLine } from "../maths/number-line";
import { TIMES_TABLE } from "../maths/times-table";
import { composeInsert } from "./compose";
import { createObjectPinch, PINCH_REACH_PX } from "./object-pinch";

const measure = (s: string, size: number): number => s.length * size * 0.6;
const DEG = Math.PI / 180;

/** Page vide, vue de 1 600 × 900 au zoom donné ; les gestes sont donnés en unités de page. */
function setup(cam: Camera = { zoom: 1, tx: 0, ty: 0 }) {
  const doc: CoreDocument = realCore.blank();
  const page = doc.pageIds()[0]!;
  let writes = 0;
  let alt = false;
  const solids = new Set<string>();
  const run = (cmds: readonly Command[]): void => {
    writes++;
    for (const c of cmds) doc.apply(c);
  };
  const pinch = createObjectPinch({ doc, page: () => page, camera: () => cam, viewRect: () => { const [[x0, y0], [x1, y1]] = [screenToWorld(cam, 0, 0), screenToWorld(cam, 1600, 900)]; return { x0, y0, x1, y1 }; }, alt: () => alt, isSolid: (id) => solids.has(id), run, changed: () => undefined });
  const px = (p: Pt): Pt => worldToScreen(cam, p[0], p[1]);
  const build = (k: MathsKind, at: Pt, opts: Partial<MathsOpts> = {}): readonly string[] => {
    const env: MathsEnv = { doc, page, opts: { ...DEFAULT_MATHS, ...opts }, measure };
    const ctx = { doc, insert: (src: CoreDocument): Change | null => doc.insertFragment(src, page, 0, 0) };
    return composeInsert(ctx, page, (add, fp, frag) => k.build(add, fp, at, env, frag))!.ids;
  };
  const go = (a0: Pt, b0: Pt, a1: Pt, b1: Pt, commit = true): boolean => {
    if (!pinch.begin(px(a0), px(b0))) return false;
    pinch.move(px(a1), px(b1));
    return pinch.end(commit);
  };
  const box = (ids: readonly string[]) => doc.bounds(ids)!;
  const width = (ids: readonly string[]): number => box(ids).x1 - box(ids).x0;
  return { doc, page, pinch, build, go, box, width, px, writes: () => writes, solids, setAlt: (v: boolean) => void (alt = v) };
}
const fr = (o: Partial<MathsOpts["fractions"]>): Partial<MathsOpts> => ({ fractions: { ...DEFAULT_MATHS.fractions, ...o } });
const shapesOf = (doc: CoreDocument, ids: readonly string[]) => ids.map((id) => doc.element(id)!).filter((e) => e.kind === "shape");
const textOf = (doc: CoreDocument, ids: readonly string[]): TextElement => ids.map((id) => doc.element(id)!).find((e): e is TextElement => e.kind === "text")!;

describe("OT57 deux doigts : fractions et monnaie", () => {
  it("la fraction entière se déplace, son texte « k/N » compris, en une écriture et une étape", () => {
    const s = setup();
    const ids = s.build(FRACTIONS, [800, 400], fr({ write: true }));
    const b0 = s.box(ids);
    expect(s.go([700, 400], [900, 400], [760, 450], [960, 450])).toBe(true);
    const b1 = s.box(ids);
    expect([b1.x0 - b0.x0, b1.y0 - b0.y0, b1.x1 - b0.x1, b1.y1 - b0.y1].map(Math.round)).toEqual([60, 50, 60, 50]);
    expect(s.writes()).toBe(1);
    s.doc.undo();
    expect(s.box(ids)).toEqual(b0);
  });
  it("deux doigts qui tournent d'un quart de tour : la barre est debout, reconnue, dans l'ordre ; le texte suit et reste droit", () => {
    const s = setup();
    const ids = s.build(FRACTIONS, [800, 400], fr({ write: true }));
    const before = readFraction(s.doc, ids)!;
    s.go([700, 400], [900, 400], [800, 300], [800, 500]);
    const b = s.box(before.parts);
    expect(Math.round(b.x1 - b.x0)).toBeLessThan(100);
    expect(Math.round(b.y1 - b.y0)).toBeGreaterThan(590);
    expect(readFraction(s.doc, ids)!.parts).toEqual(before.parts);
    const t = textOf(s.doc, ids).transform;
    expect([t[0], t[1], t[2], t[3]]).toEqual([1, 0, 0, 1]);
    expect(t[4]).toBeLessThan(760);
  });
  it("barre tournée de −90° ou de 180° : le curseur parcourt toujours les parts dans l'ordre de la barre", () => {
    for (const turned of [[[800, 500], [800, 300]], [[900, 400], [700, 400]]] as const) {
      const s = setup();
      const ids = s.build(FRACTIONS, [800, 400]);
      const parts = readFraction(s.doc, ids)!.parts;
      s.go([700, 400], [900, 400], turned[0], turned[1]);
      expect(readFraction(s.doc, ids)!.parts).toEqual(parts);
    }
  });
  it("deux doigts qui s'écartent : taille changée, proportions gardées, texte compris ; coloriage et texte toujours justes", () => {
    const s = setup();
    const ids = s.build(FRACTIONS, [800, 400], fr({ write: true }));
    const w0 = s.width(ids);
    const h0 = s.box(ids).y1 - s.box(ids).y0;
    s.go([700, 400], [900, 400], [600, 400], [1000, 400]);
    const k = s.width(ids) / w0;
    expect(k).toBeCloseTo(2 / 1.05, 1);
    expect((s.box(ids).y1 - s.box(ids).y0) / h0).toBeCloseTo(k, 1);
    const part = readFraction(s.doc, ids)!.parts[1]!;
    const c = s.box([part]);
    const env: MathsEnv = { doc: s.doc, page: s.page, opts: DEFAULT_MATHS, measure };
    const w = FRACTIONS.tap!(env, [(c.x0 + c.x1) / 2, (c.y0 + c.y1) / 2], 4);
    if (w === null || w === "ignore" || !("run" in w)) throw new Error("coloriage attendu");
    const at = textOf(s.doc, ids).transform;
    for (const cmd of w.run) s.doc.apply(cmd);
    expect(shapesOf(s.doc, [part])[0]).toMatchObject({ shape: { fill: PART_BLUE } });
    expect(textOf(s.doc, ids).text.content).toBe("1/4");
    expect(textOf(s.doc, ids).transform).toEqual(at);
  });
  it("disque, pièce simple, pièce de deux couleurs et billet : tournés et agrandis, toujours reconnus ; relus à l'identique", () => {
    const s = setup();
    const disc = s.build(FRACTIONS, [300, 300], fr({ shape: "disc", parts: 5 }));
    const coins = [50, 200, 1000].map((cents, i) => s.build(MONEY, [700 + 300 * i, 300], { money: { cents } }));
    s.go([250, 300], [350, 300], [230, 260], [370, 380]);
    coins.forEach((ids, i) => expect(s.go([690 + 300 * i, 300], [715 + 300 * i, 300], [680 + 300 * i, 290], [720 + 300 * i, 330])).toBe(true));
    expect(s.writes()).toBe(4);
    expect(readFraction(s.doc, disc)?.parts).toHaveLength(5);
    const m = s.doc.element(coins[0]![0]!)!.transform;
    expect(Math.hypot(m[0], m[1])).toBeGreaterThan(1.3);
    expect(Math.abs(m[1])).toBeGreaterThan(0.3);
    expect(coins.map((ids) => readMoney(s.doc, ids)?.cents)).toEqual([50, 200, 1000]);
    const again = realCore.load(s.doc.save("2026-12-25T00:00:00Z", "0.0.0"));
    expect(coins.map((ids) => readMoney(again, ids)?.cents)).toEqual([50, 200, 1000]);
    expect(again.elementIds(s.page).map((id) => again.element(id))).toEqual(s.doc.elementIds(s.page).map((id) => s.doc.element(id)));
  });
  it("de petites hésitations ne tournent ni n'agrandissent ; un toucher à deux doigts n'écrit rien", () => {
    const s = setup();
    const ids = s.build(FRACTIONS, [800, 400]);
    s.go([700, 400], [900, 400], [702, 401], [901, 402]);
    expect(s.writes()).toBe(0);
    s.go([700, 400], [900, 400], [748, 400], [952, 405]);
    const m = s.doc.element(ids[0]!)!.transform;
    expect(m.slice(0, 4)).toEqual([1, 0, 0, 1]);
    expect(s.writes()).toBe(1);
  });
  it("la rotation se cale à moins de 3° d'un multiple de 15°", () => {
    const s = setup();
    const ids = s.build(FRACTIONS, [800, 400]);
    const at = (deg: number): [Pt, Pt] => [[800 - 100 * Math.cos(deg * DEG), 400 - 100 * Math.sin(deg * DEG)], [800 + 100 * Math.cos(deg * DEG), 400 + 100 * Math.sin(deg * DEG)]];
    s.go(...at(0), ...at(43));
    const m = s.doc.element(ids[0]!)!.transform;
    expect(Math.atan2(m[1], m[0]) / DEG).toBeCloseTo(45, 6);
  });
  it("taille bornée : ni plus petite que 48, ni plus grande que 3 200", () => {
    const s = setup();
    const ids = s.build(MONEY, [800, 400], { money: { cents: 200 } });
    s.go([760, 400], [840, 400], [799, 400], [801, 400]);
    expect(s.width(ids)).toBeCloseTo(48, 0);
    for (let i = 0; i < 6; i++) s.go([799, 400], [801, 400], [700, 400], [900, 400]);
    expect(s.width(ids)).toBeLessThanOrEqual(3201);
  });
});

describe("OT57 deux doigts : les autres familles", () => {
  it("base dix : se déplace ; ni tournée ni agrandie, « Casser » reste possible", () => {
    const s = setup();
    const ids = s.build(BASE_TEN, [800, 400], { baseTen: { block: "ten" } });
    const w0 = s.width(ids);
    expect(s.go([800, 300], [800, 500], [700, 420], [900, 420])).toBe(true);
    expect(s.width(ids)).toBeCloseTo(w0, 6);
    expect(blockKind(s.doc, ids)).toBe("ten");
    expect(s.box(ids).y0).toBeCloseTo(400 - 240 + 20 - 1, 0);
  });
  it("droite graduée : se déplace et change de taille, sans tourner ; relue avec ses valeurs", () => {
    const s = setup();
    const ids = s.build(NUMBER_LINE, [800, 400]);
    const w0 = s.width(ids);
    s.go([400, 400], [800, 400], [350, 450], [610, 440]);
    expect(s.width(ids)).toBeLessThan(w0 * 0.75);
    const l = readNumberLine(s.doc, ids)!;
    expect(l.majors).toHaveLength(11);
    expect(l.numbers).toHaveLength(11);
    expect(Math.round(l.v0 + l.perUnit * l.majors[7]!)).toBe(7);
  });
  it("table de multiplication : se déplace et change de taille, sans tourner", () => {
    const s = setup();
    const ids = s.build(TIMES_TABLE, [600, 400], { timesTable: { n: 7 } });
    const w0 = s.width(ids);
    expect(s.go([580, 400], [640, 400], [580, 340], [640, 460])).toBe(true);
    const m = s.doc.element(ids[0]!)!.transform;
    expect([m[1], m[2]]).toEqual([0, 0]);
    expect(s.width(ids)).toBeGreaterThan(w0 * 1.5);
  });
  it("solide : se déplace et change de taille entre 160 et 1 600, sans tourner", () => {
    const s = setup();
    const id = s.doc.apply({
      type: "AddModel3d", page: s.page, asset: { id: "a".repeat(64), name: "Cube.glb", mime: "model/gltf-binary", size: 3 }, format: "glb", files: [],
      w: 480, h: 480, yaw: 0.5, pitch: 0.3, snapshot: null, matrix: [1, 0, 0, 1, 200, 100] as Matrix,
    }).ids[0]!;
    expect(s.go([400, 300], [480, 300], [400, 300], [560, 300])).toBe(false);
    s.solids.add(id);
    expect(s.go([400, 300], [480, 300], [440, 220], [440, 380])).toBe(true);
    const m = s.doc.element(id)!.transform;
    expect([m[1], m[2]]).toEqual([0, 0]);
    expect(m[0]).toBeCloseTo(2 / 1.05, 6);
    s.go([400, 300], [480, 300], [0, 300], [900, 300]);
    expect(s.width([id])).toBeCloseTo(1600, 3);
  });
  it("formes ordinaires, seules ou groupées : la page garde le geste", () => {
    const s = setup();
    const rect = (x: number, w: number): string => s.doc.apply({ type: "AddShape", page: s.page, shape: "rect", x0: x, y0: 100, x1: x + w, y1: 300, style: { color: "#000", width: 2 }, fill: "#fff" }).ids[0]!;
    rect(100, 200);
    expect(s.go([150, 200], [250, 200], [100, 200], [300, 200])).toBe(false);
    s.doc.apply({ type: "Group", ids: [rect(500, 100), rect(650, 180)] });
    expect(s.go([520, 200], [700, 200], [500, 200], [800, 200])).toBe(false);
  });
});

describe("OT57 deux doigts : qui prend le geste", () => {
  it("un doigt sur l'objet, l'autre à 48 px d'écran au plus de sa boîte : pris, à tous les zooms, quel que soit l'ordre", () => {
    for (const zoom of [0.5, 1, 2]) {
      const s = setup({ zoom, tx: 0, ty: 0 });
      s.build(MONEY, [300, 200], { money: { cents: 1000 } }); // billet de 254 × 134, trait de 2
      const right = 300 + 128;
      const near: Pt = [right + (PINCH_REACH_PX - 1) / zoom, 200];
      const far: Pt = [right + (PINCH_REACH_PX + 2) / zoom, 200];
      expect(s.pinch.begin(s.px([300, 200]), s.px(near))).toBe(true);
      s.pinch.end(false);
      expect(s.pinch.begin(s.px(near), s.px([300, 200]))).toBe(true);
      s.pinch.end(false);
      expect(s.pinch.begin(s.px([300, 200]), s.px(far))).toBe(false);
    }
  });
  it("droite graduée : un doigt posé entre deux dents, près de l'axe, la prend ; loin de l'axe, non", () => {
    const s = setup({ zoom: 0.5, tx: 0, ty: 0 });
    s.build(NUMBER_LINE, [1000, 400]);
    for (const [dy, taken] of [[-28, true], [28, true], [-90, false]] as const) {
      expect(s.pinch.begin(s.px([725, 400 + dy]), s.px([1025, 400 + dy]))).toBe(taken);
      s.pinch.end(false);
    }
  });
  it("un doigt sur un trait ordinaire : la page entière n'est pas relue", () => {
    const s = setup();
    s.doc.apply({ type: "AddShape", page: s.page, shape: "rect", x0: 100, y0: 100, x1: 300, y1: 300, style: { color: "#000", width: 2 }, fill: "#fff" });
    const read = vi.spyOn(s.doc, "elementIds");
    expect(s.pinch.begin([150, 200], [250, 200])).toBe(false);
    expect(read).not.toHaveBeenCalled();
  });
  it("les deux doigts à côté de l'objet : la page garde le geste", () => {
    const s = setup();
    s.build(MONEY, [300, 200], { money: { cents: 1000 } });
    expect(s.pinch.begin([160, 200], [440, 200])).toBe(false);
  });
  it("un objet qui couvre les trois quarts de la vue dans les deux sens laisse le geste à la page ; une barre large, non", () => {
    const big = setup({ zoom: 3, tx: -900, ty: -450 });
    big.build(FRACTIONS, [500, 300], fr({ shape: "disc" }));
    expect(big.pinch.begin(big.px([450, 300]), big.px([550, 300]))).toBe(true); // 900 sur 1 600 de large
    big.pinch.end(false);
    const full = setup({ zoom: 6, tx: -2200, ty: -1350 });
    full.build(FRACTIONS, [500, 300], fr({ shape: "disc" }));
    expect(full.pinch.begin(full.px([480, 300]), full.px([520, 300]))).toBe(false);
    const wide = setup({ zoom: 3, tx: -700, ty: -450 });
    wide.build(FRACTIONS, [500, 300]);
    expect(wide.pinch.begin(wide.px([450, 300]), wide.px([550, 300]))).toBe(true);
  });
});

describe("OT57 deux doigts : aperçu, abandon, aimant", () => {
  it("aperçu : l'original masqué, un fantôme par élément, rien d'écrit ; abandonné : rien", () => {
    const s = setup();
    const ids = s.build(FRACTIONS, [800, 400], fr({ write: true }));
    const v0 = s.doc.version();
    expect(s.pinch.live().hidden.size).toBe(0);
    s.pinch.begin([700, 400], [900, 400]);
    expect(s.pinch.active()).toBe(true);
    s.pinch.move([800, 300], [800, 500]);
    const live = s.pinch.live();
    expect([...live.hidden].sort()).toEqual([...ids].sort());
    expect(live.overlay?.ghosts.map((g) => g.id).sort()).toEqual([...ids].sort());
    expect(s.pinch.end(false)).toBe(false);
    expect(s.pinch.active()).toBe(false);
    expect(s.doc.version()).toBe(v0);
  });
  it("aperçu et écrit : la même matrice", () => {
    const s = setup();
    const ids = s.build(FRACTIONS, [800, 400], fr({ write: true }));
    const before = new Map(ids.map((id) => [id, s.doc.element(id)!.transform]));
    s.pinch.begin([700, 400], [900, 400]);
    s.pinch.move([760, 280], [900, 500]);
    const ghosts = s.pinch.live().overlay!.ghosts;
    s.pinch.end(true);
    for (const g of ghosts) {
      const [m, t] = [g.matrix, before.get(g.id)!];
      const now = s.doc.element(g.id)!.transform;
      expect(now[4]).toBeCloseTo(m[0] * t[4] + m[2] * t[5] + m[4], 4);
      expect(now[5]).toBeCloseTo(m[1] * t[4] + m[3] * t[5] + m[5], 4);
    }
  });
  it("objet changé ou supprimé pendant le geste : rien d'écrit", () => {
    const s = setup();
    const ids = s.build(MONEY, [800, 400], { money: { cents: 1000 } });
    s.pinch.begin([780, 400], [820, 400]);
    s.pinch.move([880, 400], [920, 400]);
    s.doc.apply({ type: "Delete", ids: [...ids] });
    expect(s.pinch.end(true)).toBe(false);
    expect(s.writes()).toBe(0);
  });
  it("aimant allumé : le déplacement s'accroche comme à un doigt, dans l'aperçu et à l'écrit ; Alt le coupe ; tourné ou agrandi : plus rien n'accroche jusqu'à la fin", () => {
    const grid = { visible: true, snap: true, above: false, levels: [{ kind: "squares", spacingX: 50, spacingY: 50, originX: 0, originY: 0, color: "#ccc", line: "solid", lineWidth: 1, visible: true, snap: true }] };
    const s = setup();
    s.doc.apply({ type: "SetGrid", page: s.page, grid } as unknown as Command);
    const ids = s.build(FRACTIONS, [813, 407]);
    const want = s.doc.snapDelta(s.page, ids, 31, 22);
    expect(want).not.toEqual([31, 22]);
    const shift = (dx: number, dy: number): void => s.pinch.move([700 + dx, 400 + dy], [900 + dx, 400 + dy]);
    s.pinch.begin([700, 400], [900, 400]);
    shift(31, 22);
    const g = (): Matrix => s.pinch.live().overlay!.ghosts[0]!.matrix;
    expect([g()[4], g()[5]]).toEqual([want[0], want[1]]);
    s.setAlt(true);
    shift(31, 22);
    expect([g()[4], g()[5]]).toEqual([31, 22]);
    s.setAlt(false);
    s.pinch.move([600, 400], [1000, 400]);
    s.pinch.live(); // une image
    shift(31, 22);
    expect([g()[4], g()[5]]).toEqual([31, 22]);
    s.pinch.end(false);
    s.go([700, 400], [900, 400], [731, 422], [931, 422]);
    expect(s.doc.element(ids[0]!)!.transform[4]).toBeCloseTo(813 - 300 + want[0], 6);
  });
  it("OT70 : deux doigts qui déplacent : accroché à un objet proche, ligne à l'aperçu ; agrandi : plus de ligne", () => {
    const s = setup();
    s.doc.apply({ type: "SetGrid", page: s.page, grid: { visible: false, snap: true, above: false, levels: [] } });
    const ids = s.build(FRACTIONS, [800, 400]);
    const b = s.doc.snapBox(ids)!;
    s.doc.apply({ type: "AddShape", page: s.page, shape: "rect", x0: b.x0 + 60, y0: 700, x1: b.x0 + 77, y1: 760, style: { color: "#000000", width: 4 }, fill: null });
    s.pinch.begin([700, 400], [900, 400]);
    s.pinch.move([756, 400], [956, 400]);
    const o = s.pinch.live().overlay!;
    expect(o.ghosts[0]!.matrix[4]).toBeCloseTo(60, 9);
    expect(o.guides).toHaveLength(1);
    s.pinch.move([600, 400], [1000, 400]);
    expect(s.pinch.live().overlay!.guides ?? []).toEqual([]);
    s.pinch.end(false);
  });
  it("les deux doigts arrivent l'un après l'autre dans la même image : l'écart passager ne compte ni comme une taille ni contre l'aimant", () => {
    const s = setup();
    const level = { kind: "squares", spacingX: 50, spacingY: 50, originX: 0, originY: 0, color: "#ccc", line: "solid", lineWidth: 1, visible: true, snap: true } as const;
    s.doc.apply({ type: "SetGrid", page: s.page, grid: { visible: true, snap: true, above: false, levels: [level] } });
    const ids = s.build(FRACTIONS, [813, 407]);
    const want = s.doc.snapDelta(s.page, ids, 64, 0);
    s.pinch.begin([760, 400], [840, 400]);
    for (const dx of [32, 64]) {
      s.pinch.move([760 + dx, 400], [840 + dx - 32, 400]);
      s.pinch.move([760 + dx, 400], [840 + dx, 400]);
      s.pinch.live();
    }
    s.pinch.end(true);
    expect(s.doc.element(ids[0]!)!.transform.slice(0, 5)).toEqual([1, 0, 0, 1, 813 - 300 + want[0]]);
  });
});
