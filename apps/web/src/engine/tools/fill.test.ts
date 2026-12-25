import { describe, expect, it } from "vitest";
import { MAX_CELLS, type Command, type GridView } from "../../core/api";
import { realCore } from "../../test-support/real-core";
import type { InputSample } from "../input/sampler";
import type { FillRequest } from "../fill-target";
import { cellAt, cellLatticeOf } from "./grid-cells";
import { createFillTool } from "./fill";
import type { KeyLike } from "../input/keys";
import type { ToolContext } from "./tool";

const at = (x: number, y: number): InputSample => ({ x, y, pressure: 0.5, tiltX: 0, tiltY: 0, t: 0 });

/** Caméra zoom 2, décalée de (10, 20) : l'écran (410, 320) est le monde (200, 150). */
function setup() {
  const doc = realCore.blank();
  const page = doc.pageIds()[0] ?? "";
  const runs: Command[] = [];
  const ctx: ToolContext = {
    doc,
    page: () => page,
    camera: () => ({ zoom: 2, tx: 10, ty: 20 }),
    run: (cmd) => {
      runs.push(cmd);
      try {
        return doc.apply(cmd);
      } catch {
        return null;
      }
    },
  };
  let color: string | null = "#facc15";
  const tool = createFillTool(ctx, () => color, (s) => s.length * 10);
  const rect = doc.apply({ type: "AddShape", page, shape: "rect", x0: 100, y0: 100, x1: 300, y1: 200, style: { color: "#000000", width: 4 }, fill: null }).ids[0] ?? "";
  return { doc, page, runs, tool, rect, ctx, setColor: (c: string | null) => (color = c) };
}

describe("outil Pot (C6a, D15)", () => {
  it("relâché : une commande, au point d'appui (pas au point de relâché)", () => {
    const s = setup();
    s.tool.begin(1, [at(410, 320)]);
    s.tool.extend(1, [at(2000, 2000)], []);
    expect(s.runs).toEqual([]);
    s.tool.close(1, "end");
    expect(s.runs).toEqual([{ type: "Fill", page: s.page, target: { kind: "inside", id: s.rect }, color: "#facc15" }]);
  });

  it("cancel et abort : aucune commande (HC6-5)", () => {
    const s = setup();
    s.tool.begin(1, [at(410, 320)]);
    s.tool.close(1, "cancel");
    s.tool.begin(2, [at(410, 320)]);
    s.tool.close(2, "abort");
    expect(s.runs).toEqual([]);
  });

  it("la couleur est lue au relâché (PC12)", () => {
    const s = setup();
    s.tool.begin(1, [at(410, 320)]);
    s.setColor("#16a34a");
    s.tool.close(1, "end");
    expect(s.runs[0]).toMatchObject({ color: "#16a34a" });
  });

  it("« Aucune » sur un contour : aucune commande (D11)", () => {
    const s = setup();
    s.setColor(null);
    s.tool.begin(1, [at(10 + 2 * 102, 320)]);
    s.tool.close(1, "end");
    expect(s.runs).toEqual([]);
  });

  it("active() pendant l'appui seulement ; aucun aperçu", () => {
    const s = setup();
    expect(s.tool.active()).toBe(false);
    s.tool.begin(1, [at(410, 320)]);
    expect(s.tool.active()).toBe(true);
    expect(s.tool.live().hidden.size).toBe(0);
    s.tool.close(1, "end");
    expect(s.tool.active()).toBe(false);
  });

  it("close sans begin, begin sans point fini : rien", () => {
    const s = setup();
    s.tool.close(9, "end");
    s.tool.begin(1, [at(Number.NaN, 0)]);
    s.tool.close(1, "end");
    expect(s.runs).toEqual([]);
  });

  it("C6b : avec la file, toutes les actions y passent ; image : ImageFill avec la tolérance lue au relâché (B13, B19)", () => {
    const s = setup();
    const submitted: FillRequest[] = [];
    let tol = 5;
    const queue = { tolerance: () => tol, submit: (r: FillRequest) => void submitted.push(r) };
    const tool = createFillTool(s.ctx, () => "#facc15", (t) => t.length * 10, queue);
    const img = s.doc.apply({ type: "AddImage", page: s.page, asset: { id: "a".repeat(64), name: "x.png", mime: "image/png", size: 1 }, w: 100, h: 100, matrix: [1, 0, 0, 1, 600, 100] }).ids[0] ?? "";
    tool.begin(1, [at(410, 320)]);
    tool.close(1, "end");
    tool.begin(2, [at(2 * 650 + 10, 2 * 150 + 20)]);
    tol = 12;
    tool.close(2, "end");
    expect(submitted).toEqual([
      { command: { type: "Fill", page: s.page, target: { kind: "inside", id: s.rect }, color: "#facc15" } },
      { type: "ImageFill", page: s.page, id: img, seed: [50, 50], color: "#facc15", tolerance: 12 },
    ]);
    expect(s.runs).toEqual([]);
  });

  it("C6b : sans file, un clic sur une image n'écrit rien (aucun repli sur le fond)", () => {
    const s = setup();
    s.doc.apply({ type: "AddImage", page: s.page, asset: { id: "a".repeat(64), name: "x.png", mime: "image/png", size: 1 }, w: 100, h: 100, matrix: [1, 0, 0, 1, 600, 100] });
    s.tool.begin(1, [at(2 * 650 + 10, 2 * 150 + 20)]);
    s.tool.close(1, "end");
    expect(s.runs).toEqual([]);
  });
});

const lvl = (kind: string) => ({ kind, spacingX: 40, spacingY: 40, originX: 0, originY: 0, color: "#cccccc", line: "solid", lineWidth: 1, snap: true, visible: true });
const grid = (kind = "squares", snap = true): GridView => ({ visible: true, snap, above: false, levels: [lvl(kind)] });
const L = cellLatticeOf(grid())!;
/** Case (i, j) du réseau de carreaux de 40. */
const cell = (i: number, j: number) => cellAt(L, i * 40 + 5, j * 40 + 5);
const kk = (key: string, o: Partial<KeyLike> = {}): KeyLike => ({ key, ctrlKey: false, metaKey: false, shiftKey: false, altKey: false, isComposing: false, target: null, ...o });

/** Caméra zoom 1 sans décalage ; `runAll` applique en lot et compte les lots. */
function cellSetup(o: { touch?: boolean; grid?: GridView | null } = {}) {
  const doc = realCore.blank();
  const page = doc.pageIds()[0] ?? "";
  if (o.grid !== null) doc.apply({ type: "SetGrid", page, grid: o.grid ?? grid() });
  const lots: Command[][] = [];
  const runs: Command[] = [];
  const notices: string[] = [];
  let alt = false;
  const ctx: ToolContext = {
    doc,
    page: () => page,
    camera: () => ({ zoom: 1, tx: 0, ty: 0 }),
    run: (cmd) => {
      runs.push(cmd);
      try {
        return doc.apply(cmd);
      } catch {
        return null;
      }
    },
    runAll: (cmds) => {
      lots.push([...cmds]);
      let last = null;
      for (const c of cmds) last = doc.apply(c);
      return last;
    },
    alt: () => alt,
    pointerType: () => (o.touch === true ? "touch" : "mouse"),
    notice: (m) => void notices.push(m),
  };
  let color: string | null = "#facc15";
  const tool = createFillTool(ctx, () => color, (s) => s.length * 10);
  const paint = (c: ReturnType<typeof cell>, col = "#facc15") => doc.apply({ type: "Fill", page, target: { kind: "cells", id: null, rings: [c.ring] }, color: col });
  return { doc, page, lots, runs, notices, tool, ctx, paint, setAlt: (v: boolean) => (alt = v), setColor: (c: string | null) => (color = c) };
}
const yellow = (page: string, id: string | null, ...cs: ReturnType<typeof cell>[]): Command => ({ type: "Fill", page, target: { kind: "cells", id, rings: cs.map((c) => c.ring) }, color: "#facc15" });

describe("OG73 Pot en mode cases", () => {
  it("OG73 : aimant allumé, toucher le vide : une case de la couleur, une étape (un lot de 1 commande Fill cells)", () => {
    const s = cellSetup();
    s.tool.begin(1, [at(50, 90)]);
    s.tool.close(1, "end");
    expect(s.lots).toEqual([[{ type: "Fill", page: s.page, target: { kind: "cells", id: null, rings: [[40, 80, 80, 80, 80, 120, 40, 120]] }, color: "#facc15" }]]);
    expect(s.doc.elementIds(s.page)).toHaveLength(1);
    expect(s.runs).toEqual([]);
  });

  it("OG73 : toucher une case de même couleur : vidée (Delete)", () => {
    const s = cellSetup();
    const id = s.paint(cell(1, 2)).ids[0] ?? "";
    s.tool.begin(1, [at(50, 90)]);
    s.tool.close(1, "end");
    expect(s.lots).toEqual([[{ type: "Delete", ids: [id] }]]);
  });

  it("OG73 : glisser au doigt sur 4 cases : un seul lot, 4 anneaux (7 px = toucher, 9 px = glisser)", () => {
    const s = cellSetup({ touch: true });
    s.tool.begin(1, [at(50, 90)]);
    s.tool.extend(1, [at(100, 90)], []);
    s.tool.extend(1, [at(170, 90)], []);
    const ov = s.tool.live().overlay?.cells;
    expect(ov?.rings).toHaveLength(4);
    s.tool.close(1, "end");
    expect(s.lots).toEqual([[yellow(s.page, null, cell(1, 2), cell(2, 2), cell(3, 2), cell(4, 2))]]);
    // Seuil au doigt : 7 px = toucher (la case est vidée), 9 px = glisser (la case de même couleur reste).
    const t = cellSetup({ touch: true });
    t.paint(cell(1, 2));
    t.tool.begin(1, [at(50, 90)]);
    t.tool.extend(1, [at(57, 90)], []);
    t.tool.close(1, "end");
    expect(t.lots).toHaveLength(1);
    const g = cellSetup({ touch: true });
    g.paint(cell(1, 2));
    g.tool.begin(1, [at(50, 90)]);
    g.tool.extend(1, [at(59, 90)], []);
    g.tool.close(1, "end");
    expect(g.lots).toEqual([]);
  });

  it("OG73 : souris : 5 px = glisser (MIN_SHAPE_PX)", () => {
    const m = cellSetup();
    m.paint(cell(1, 2));
    m.tool.begin(1, [at(50, 90)]);
    m.tool.extend(1, [at(55, 90)], []);
    m.tool.close(1, "end");
    expect(m.lots).toEqual([]);
    const t = cellSetup();
    t.paint(cell(1, 2));
    t.tool.begin(1, [at(50, 90)]);
    t.tool.extend(1, [at(53, 90)], []);
    t.tool.close(1, "end");
    expect(t.lots).toHaveLength(1);
  });

  it("OG73 : aimant coupé (grid.snap faux) : Fill zone, comme avant ; Alt tenue : Fill zone", () => {
    const off = cellSetup({ grid: grid("squares", false) });
    off.tool.begin(1, [at(50, 90)]);
    off.tool.close(1, "end");
    expect(off.lots).toEqual([]);
    expect(off.runs[0]).toMatchObject({ type: "Fill", target: { kind: "zone" } });
    const alt = cellSetup();
    alt.setAlt(true);
    alt.tool.begin(1, [at(50, 90)]);
    alt.tool.close(1, "end");
    expect(alt.lots).toEqual([]);
    expect(alt.runs[0]).toMatchObject({ type: "Fill", target: { kind: "zone" } });
  });

  it("OT70 : grille cachée, aimant allumé : jamais une case invisible : Fill zone ; les flèches ne choisissent rien", () => {
    const s = cellSetup({ grid: { ...grid(), visible: false } });
    s.tool.begin(1, [at(50, 90)]);
    s.tool.close(1, "end");
    expect(s.lots).toEqual([]);
    expect(s.runs[0]).toMatchObject({ type: "Fill", target: { kind: "zone" } });
  });

  it("OG73 : page Seyès aimantée : Fill zone, comme avant", () => {
    const s = cellSetup({ grid: grid("seyes") });
    s.tool.begin(1, [at(50, 90)]);
    s.tool.close(1, "end");
    expect(s.lots).toEqual([]);
    expect(s.runs[0]).toMatchObject({ type: "Fill", target: { kind: "zone" } });
  });

  it("OG73 : forme au-dessus des cases : Fill inside de la forme (la forme garde la priorité)", () => {
    const s = cellSetup();
    const rect = s.doc.apply({ type: "AddShape", page: s.page, shape: "rect", x0: 100, y0: 100, x1: 300, y1: 200, style: { color: "#000000", width: 4 }, fill: null }).ids[0] ?? "";
    s.tool.begin(1, [at(200, 150)]);
    s.tool.close(1, "end");
    expect(s.lots).toEqual([]);
    expect(s.runs).toEqual([{ type: "Fill", page: s.page, target: { kind: "inside", id: rect }, color: "#facc15" }]);
  });

  it("OG73 : cancel et abort : rien", () => {
    const s = cellSetup();
    s.tool.begin(1, [at(50, 90)]);
    s.tool.close(1, "cancel");
    s.tool.begin(2, [at(50, 90)]);
    s.tool.close(2, "abort");
    expect(s.lots).toEqual([]);
    expect(s.runs).toEqual([]);
  });

  it("OG73 T21 : Espace tenu : la répétition est prise sans effet (une seule case coloriée, une seule étape)", () => {
    const s = cellSetup();
    expect(s.tool.key(kk("ArrowRight"))).toBe(true);
    expect(s.tool.key(kk(" "))).toBe(true);
    expect(s.lots).toEqual([[yellow(s.page, null, cell(8, 6))]]);
    for (let k = 0; k < 4; k++) expect(s.tool.key(kk(" ", { repeat: true }))).toBe(true);
    expect(s.lots).toHaveLength(1);
    // Relâchée puis frappée de nouveau : la case est revidée.
    expect(s.tool.key(kk(" "))).toBe(true);
    expect(s.lots).toHaveLength(2);
  });

  it("OR91 : outil quitté : le curseur de case disparaît ; page changée : il reste", () => {
    const s = cellSetup();
    s.tool.key(kk("ArrowRight"));
    s.tool.leave?.("page");
    expect(s.tool.live().overlay?.cells?.cursor).not.toBeUndefined();
    s.tool.leave?.("tool");
    expect(s.tool.live().overlay).toBeUndefined();
  });

  it("OG73 : une case hors de la page n'est pas coloriée", () => {
    const s = cellSetup();
    s.tool.begin(1, [at(-10, 90)]);
    s.tool.close(1, "end");
    expect(s.lots).toEqual([]);
  });

  it("OG73 : clavier : → montre le curseur, → → avance de deux cases, Espace colorie, Espace revide ; Échap cache", () => {
    const s = cellSetup();
    expect(s.tool.key(kk(" "))).toBe(false);
    expect(s.tool.key(kk("Escape"))).toBe(false);
    expect(s.tool.key(kk("ArrowRight"))).toBe(true);
    expect(s.tool.live().overlay?.cells?.cursor).toEqual(cell(8, 6).ring);
    expect(s.tool.key(kk("ArrowRight"))).toBe(true);
    expect(s.tool.key(kk("ArrowRight"))).toBe(true);
    expect(s.tool.live().overlay?.cells?.cursor).toEqual(cell(10, 6).ring);
    expect(s.tool.key(kk(" "))).toBe(true);
    expect(s.lots).toEqual([[yellow(s.page, null, cell(10, 6))]]);
    expect(s.tool.key(kk(" "))).toBe(true);
    expect(s.lots[1]).toEqual([{ type: "Delete", ids: expect.any(Array) }]);
    expect(s.tool.key(kk("Escape"))).toBe(true);
    expect(s.tool.live().overlay).toBeUndefined();
    expect(s.tool.key(kk("Escape"))).toBe(false);
    expect(s.tool.key(kk(" "))).toBe(false);
    // Le premier geste du pointeur cache le curseur.
    s.tool.key(kk("ArrowRight"));
    s.tool.begin(1, [at(50, 90)]);
    s.tool.close(1, "cancel");
    expect(s.tool.live().overlay).toBeUndefined();
  });

  it("OG73 : clavier : sans réseau, aucune touche prise", () => {
    const s = cellSetup({ grid: null });
    for (const k of ["ArrowRight", " ", "Escape"]) expect(s.tool.key(kk(k))).toBe(false);
    const alt = cellSetup();
    alt.setAlt(true);
    expect(alt.tool.key(kk("ArrowRight"))).toBe(false);
  });

  it("OG73 : trop de cases : aucune commande, notice « Trop de cases de cette couleur sur cette page »", () => {
    const s = cellSetup();
    const rings = Array.from({ length: MAX_CELLS }, (_, n) => [1000 + n * 4, 0, 1002 + n * 4, 0, 1002 + n * 4, 2, 1000 + n * 4, 2]);
    s.doc.apply({ type: "Fill", page: s.page, target: { kind: "cells", id: null, rings }, color: "#facc15" });
    s.tool.begin(1, [at(50, 90)]);
    s.tool.close(1, "end");
    expect(s.lots).toEqual([]);
    expect(s.notices).toEqual(["Trop de cases de cette couleur sur cette page"]);
  });

  it("OG73 : avec file : submit reçoit un plan (évalué à l'exécution) et runAll", () => {
    const s = cellSetup();
    const got: { plan: () => readonly Command[] }[] = [];
    let runAllSeen = false;
    const queue = {
      tolerance: () => 5,
      submit: (r: FillRequest, _run: unknown, runAll?: unknown) => {
        got.push(r as { plan: () => readonly Command[] });
        runAllSeen = typeof runAll === "function";
      },
    };
    const tool = createFillTool(s.ctx, () => "#facc15", (t) => t.length * 10, queue);
    tool.begin(1, [at(50, 90)]);
    tool.close(1, "end");
    expect(runAllSeen).toBe(true);
    expect(got).toHaveLength(1);
    expect(s.lots).toEqual([]);
    expect(got[0]?.plan()).toEqual([yellow(s.page, null, cell(1, 2))]);
  });
});
