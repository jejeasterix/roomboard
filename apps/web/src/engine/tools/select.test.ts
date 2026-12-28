import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Command, ShapeElement } from "../../core/api";
import { realCore } from "../../test-support/real-core";
import type { CloseReason } from "../input/gesture";
import type { InputSample } from "../input/sampler";
import { BUBBLE_KEY_MS, createSelectTool } from "./select";
import { rotationMatrix } from "../../core/arrange";
import { moveHandlePoint, rotateHandlePoint, transformBounds } from "./handles";
import type { SelectionTool, ToolContext } from "./tool";
import { INK } from "../maths/kind";
import { MONEY_VALUES } from "../maths/currencies";
import { realMoney } from "../maths/money";
import type { SolidSpec } from "../maths/solids";
import type { KeyLike } from "../input/keys";
import type { CellMenu, CellMenuItem } from "../../ui/cell-menu";
import type { TraceHud, TraceHudState } from "../../ui/trace-hud";
import { HOLD_MS } from "./table";
import type { Bounds } from "../../core/api";
import { frameTemplateFor } from "../frame-template";
import { addFrame, frameAwareDoc, FRAME_OVERLAP_MESSAGE, type FrameShape } from "../frames";
import { createFrameDrop } from "./frame-drop";
import type { CellDrop } from "./cell-drop";

const at = (x: number, y: number): InputSample => ({ x, y, pressure: 0.5, tiltX: 0, tiltY: 0, t: 0 });

/** OH49 : ids que la session dit solides (`ctx.solidOf` non nul) ; la sorte n'est pas lue par l'outil. */
const SOLID = { kind: "cube" } as unknown as SolidSpec;

function setup(zoom = 1, flagged: ReadonlySet<string> = new Set<string>(), pointer?: string, solids: ReadonlySet<string> = new Set<string>()) {
  const base = realCore.blank();
  // `flagged` : ids dont la vue porte `dragCopy` (injecté ici sans passer par SetStyle).
  const doc = new Proxy(base, {
    get(t, k) {
      if (k === "element") return (id: string) => { const e = t.element(id); return e !== null && flagged.has(id) ? { ...e, look: { ...e.look, dragCopy: true } } : e; };
      const v = Reflect.get(t, k) as unknown;
      return typeof v === "function" ? (v as (...a: unknown[]) => unknown).bind(t) : v;
    },
  });
  const page = doc.pageIds()[0] ?? "";
  let shift = false;
  let alt = false;
  const runs: Command[] = [];
  const dups: unknown[][] = [];
  const ctx: ToolContext = {
    doc,
    page: () => page,
    camera: () => ({ zoom, tx: 0, ty: 0 }),
    run: (cmd) => {
      runs.push(cmd);
      try {
        return doc.apply(cmd);
      } catch {
        return null;
      }
    },
    shift: () => shift,
    alt: () => alt,
    ...(pointer !== undefined ? { pointerType: () => pointer } : {}),
    solidOf: (id: string) => (solids.has(id) ? SOLID : null),
    requestFrame: () => {},
    duplicate: (ids, dx, dy, strip) => {
      dups.push([[...ids], dx, dy, strip]);
      const fragment = doc.extract(page, ids);
      try {
        if (strip) fragment.apply({ type: "SetStyle", ids: fragment.elementIds(fragment.pageIds()[0] ?? ""), patch: { dragCopy: false } });
        const change = doc.insertFragment(fragment, page, dx, dy);
        runs.push({ type: "SetStyle", ids: change.ids, patch: {} });
        return change.ids.length > 0;
      } finally {
        fragment.free();
      }
    },
  };
  const tool = createSelectTool(ctx);
  const rect = (x0: number, y0: number, x1: number, y1: number): string =>
    doc.apply({ type: "AddShape", page, shape: "rect", x0, y0, x1, y1, style: { color: "#000000", width: 4 }, fill: null }).ids[0] ?? "";
  return { doc, tool, runs, dups, rect, setShift: (v: boolean) => { shift = v; }, setAlt: (v: boolean) => { alt = v; } };
}

function gesture(tool: SelectionTool, pts: [number, number][], how: CloseReason = "end", id = 1): void {
  const [first, ...rest] = pts;
  if (!first) return;
  tool.begin(id, [at(first[0], first[1])]);
  for (const [x, y] of rest) tool.extend(id, [at(x, y)], []);
  tool.close(id, how);
}

describe("outil Sélection (D15, D38)", () => {
  it("clic sur un élément : il est sélectionné, sans écriture", () => {
    const { tool, runs, rect } = setup();
    const a = rect(100, 100, 200, 200);
    gesture(tool, [[150, 150]]);
    expect(tool.selection()).toEqual([a]);
    expect(runs).toEqual([]);
  });

  it("un clic sans glisser n'écrit rien", () => {
    const { tool, runs, rect } = setup();
    rect(100, 100, 200, 200);
    gesture(tool, [[150, 150], [151, 150]]);
    expect(runs).toEqual([]);
  });

  it("glisser un élément : aperçu sans écriture, puis une Transform de translation au relâché", () => {
    const { doc, tool, runs, rect } = setup();
    const a = rect(100, 100, 200, 200);
    tool.begin(1, [at(150, 150)]);
    tool.extend(1, [at(250, 180)], []);
    const live = tool.live();
    expect([...live.hidden]).toEqual([a]);
    expect(live.overlay?.ghosts).toEqual([{ id: a, matrix: [1, 0, 0, 1, 100, 30] }]);
    expect(live.overlay?.frame).toEqual({ x0: 198, y0: 128, x1: 302, y1: 232 });
    expect(runs).toEqual([]);
    tool.close(1, "end");
    expect(runs).toEqual([{ type: "Transform", ids: [a], matrix: [1, 0, 0, 1, 100, 30] }]);
    expect(doc.element(a)?.transform).toEqual([1, 0, 0, 1, 200, 130]);
    expect(tool.live().hidden.size).toBe(0);
  });

  it("glisser un élément non sélectionné : le sélectionne et le déplace dans le même geste", () => {
    const { tool, runs, rect } = setup();
    const a = rect(100, 100, 200, 200);
    const b = rect(400, 100, 500, 200);
    gesture(tool, [[150, 150]]);
    gesture(tool, [[450, 150], [460, 150]]);
    expect(tool.selection()).toEqual([b]);
    expect(runs).toEqual([{ type: "Transform", ids: [b], matrix: [1, 0, 0, 1, 10, 0] }]);
    expect(tool.selection()).not.toContain(a);
  });

  it("Maj+clic ajoute puis retire", () => {
    const { tool, rect, setShift } = setup();
    const a = rect(100, 100, 200, 200);
    const b = rect(400, 100, 500, 200);
    gesture(tool, [[150, 150]]);
    setShift(true);
    gesture(tool, [[450, 150]]);
    expect(tool.selection()).toEqual([a, b]);
    gesture(tool, [[150, 150]]);
    expect(tool.selection()).toEqual([b]);
  });

  it("rectangle dans le vide : éléments entièrement inclus, rectangle en aperçu", () => {
    const { tool, rect } = setup();
    const a = rect(100, 100, 200, 200);
    rect(400, 100, 500, 200);
    tool.begin(1, [at(50, 50)]);
    tool.extend(1, [at(300, 300)], []);
    expect(tool.live().overlay?.band).toEqual({ x0: 50, y0: 50, x1: 300, y1: 300 });
    tool.close(1, "end");
    expect(tool.selection()).toEqual([a]);
  });

  it("Maj + rectangle ajoute à la sélection ; rectangle sans Maj la remplace", () => {
    const { tool, rect, setShift } = setup();
    const a = rect(100, 100, 200, 200);
    const b = rect(400, 100, 500, 200);
    gesture(tool, [[150, 150]]);
    setShift(true);
    gesture(tool, [[350, 50], [600, 300]]);
    expect(tool.selection()).toEqual([a, b]);
    setShift(false);
    gesture(tool, [[350, 50], [600, 300]]);
    expect(tool.selection()).toEqual([b]);
  });

  it("poignée de coin : Transform d'échelle autour du coin opposé", () => {
    const { tool, runs, rect } = setup();
    const a = rect(100, 100, 200, 200); // bornes 98..202 (demi-épaisseur 2)
    gesture(tool, [[150, 150]]);
    gesture(tool, [[202, 202], [306, 306]]);
    expect(runs).toEqual([{ type: "Transform", ids: [a], matrix: [2, 0, 0, 2, -98, -98] }]);
  });

  it("Maj tenue avant la poignée : proportions", () => {
    const { tool, runs, rect, setShift } = setup();
    const a = rect(100, 100, 200, 200); // bornes 98..202
    gesture(tool, [[150, 150]]);
    setShift(true);
    gesture(tool, [[202, 202], [306, 250]]);
    expect(tool.selection()).toEqual([a]);
    expect(runs).toEqual([{ type: "Transform", ids: [a], matrix: [2, 0, 0, 2, -98, -98] }]);
  });

  it("OT91 : une pièce ou un billet garde ses proportions sans Maj : le vrai dessin reste", () => {
    for (const v of MONEY_VALUES.filter((m) => m.label === "5 €" || m.label === "2 €")) {
      const { doc, tool } = setup();
      const page = doc.pageIds()[0]!;
      const id = doc.apply({ type: "AddShape", page, shape: v.kind === "note" ? "rect" : "ellipse", x0: 100, y0: 100, x1: 100 + v.w, y1: 100 + v.h, style: { color: INK, width: 2 }, fill: v.fill }).ids[0]!;
      doc.apply({ type: "SetShapeLabel", id, label: v.text });
      doc.apply({ type: "SetStyle", ids: [id], patch: { relief: "slab", money: v.mark } });
      tool.setSelection([id]);
      gesture(tool, [[101 + v.w, 101 + v.h], [201 + v.w, 211 + v.h]]);
      const el = doc.element(id) as ShapeElement;
      expect(el.transform[0], v.label).toBeGreaterThan(1.2);
      expect(el.transform[3] / el.transform[0], v.label).toBeCloseTo(1, 6);
      expect(realMoney(el)?.key).toBe(v.mark);
    }
  });

  it("tiret de 20×4 unités à zoom 1 : appui au centre puis glisser = déplacer, pas redimensionner", () => {
    const { tool, runs, rect } = setup();
    const a = rect(100, 100, 120, 104);
    tool.setSelection([a]);
    gesture(tool, [[110, 102], [140, 112]]);
    expect(runs).toEqual([{ type: "Transform", ids: [a], matrix: [1, 0, 0, 1, 30, 10] }]);
  });

  it("cadre 34×8 px, appui au centre : déplacement, pas de poignée n/s", () => {
    const { tool, runs, rect } = setup();
    const a = rect(100, 100, 130, 104); // cadre 98..132 × 98..106
    tool.setSelection([a]);
    gesture(tool, [[115, 102], [125, 112]]);
    expect(runs).toEqual([{ type: "Transform", ids: [a], matrix: [1, 0, 0, 1, 10, 10] }]);
  });

  it("tiret 18×4 (cadre 22×8 px), appui au centre : déplacement, aucun coin pris", () => {
    const { tool, runs, rect } = setup();
    const a = rect(100, 100, 118, 104);
    tool.setSelection([a]);
    gesture(tool, [[109, 102], [119, 112]]);
    expect(runs).toEqual([{ type: "Transform", ids: [a], matrix: [1, 0, 0, 1, 10, 10] }]);
  });

  it("trait vertical (cadre 4 px de large), appui au bout haut : poignée n, pas nw", () => {
    const { tool, runs, rect } = setup();
    const a = rect(100, 100, 100, 140); // cadre 98..102 × 98..142
    tool.setSelection([a]);
    gesture(tool, [[100, 98], [100, 78]]);
    expect(runs).toHaveLength(1);
    const m = (runs[0] as unknown as { matrix: number[] }).matrix;
    expect(m[0]).toBe(1); // largeur inchangée : poignée n (pas nw)
    expect(m[3]).toBeGreaterThan(1);
  });

  it("zoom 2 : poignée de coin et déplacement en unités monde", () => {
    const { tool, runs, rect } = setup(2);
    const a = rect(100, 100, 200, 200); // bornes 98..202, soit 196..404 à l'écran
    gesture(tool, [[300, 300]]);
    gesture(tool, [[404, 404], [612, 612]]);
    expect(runs).toEqual([{ type: "Transform", ids: [a], matrix: [2, 0, 0, 2, -98, -98] }]);
  });

  it("zoom 2 : glisser le corps déplace de l'écart en unités monde", () => {
    const { tool, runs, rect } = setup(2);
    const a = rect(100, 100, 200, 200);
    gesture(tool, [[300, 300], [500, 360]]);
    expect(runs).toEqual([{ type: "Transform", ids: [a], matrix: [1, 0, 0, 1, 100, 30] }]);
  });

  it("cancel et abort n'écrivent rien", () => {
    const { tool, runs, rect } = setup();
    rect(100, 100, 200, 200);
    gesture(tool, [[150, 150], [250, 150]], "cancel");
    gesture(tool, [[150, 150], [250, 150]], "abort");
    expect(runs).toEqual([]);
    expect(tool.active()).toBe(false);
  });

  it("prune retire les ids absents ; leave vide la sélection ; cadre et poignées au repos", () => {
    const { doc, tool, rect } = setup();
    const a = rect(100, 100, 200, 200);
    const b = rect(400, 100, 500, 200);
    tool.setSelection([a, b]);
    expect(tool.live().overlay).toMatchObject({ handles: true, frame: { x0: 98, y0: 98, x1: 502, y1: 202 } });
    doc.apply({ type: "Delete", ids: [b] });
    tool.prune();
    expect(tool.selection()).toEqual([a]);
    tool.leave?.("tool");
    expect(tool.selection()).toEqual([]);
    expect(tool.live().overlay).toBeUndefined();
  });
});

describe("outil Sélection — magnétisme (C9, S3)", () => {
  const squares40 = (snap: boolean) => ({
    visible: true,
    snap,
    above: false,
    levels: [{ kind: "squares", spacingX: 40, spacingY: 40, originX: 0, originY: 0, color: "#cccccc", line: "solid", lineWidth: 1, snap: true, visible: true }],
  });

  it("glisser aimanté : fantôme aimanté, puis une seule Transform égale à l'aperçu ; la boîte géométrique a son centre sur un croisement", () => {
    const { doc, tool, runs, rect } = setup();
    const page = doc.pageIds()[0] ?? "";
    const a = rect(13, 17, 113, 77);
    doc.apply({ type: "SetGrid", page, grid: squares40(true) });
    tool.begin(1, [at(60, 50)]);
    tool.extend(1, [at(112, 81)], []);
    expect(tool.live().overlay?.ghosts).toEqual([{ id: a, matrix: [1, 0, 0, 1, 57, 33] }]);
    tool.close(1, "end");
    expect(runs).toEqual([{ type: "Transform", ids: [a], matrix: [1, 0, 0, 1, 57, 33] }]);
    expect(doc.element(a)?.transform).toEqual([1, 0, 0, 1, 70, 50]);
  });

  it("OT70 : glisser près d'un autre objet : accroché à lui, ligne à l'aperçu, position écrite égale à l'aperçu ; relâché : plus de ligne ; Ctrl+Z en une étape", () => {
    for (const visible of [true, false]) {
      const { doc, tool, runs, rect } = setup();
      const page = doc.pageIds()[0] ?? "";
      const a = rect(80, 80, 160, 160);
      rect(413, 600, 473, 700);
      doc.apply({ type: "SetGrid", page, grid: { ...squares40(true), visible } });
      tool.begin(1, [at(120, 120)]);
      tool.extend(1, [at(450, 165)], []);
      const o = tool.live().overlay!;
      expect(o.ghosts).toEqual([{ id: a, matrix: [1, 0, 0, 1, 333, 40] }]);
      expect(o.guides).toEqual([[413, 120, 413, 700]]);
      tool.close(1, "end");
      expect(runs).toEqual([{ type: "Transform", ids: [a], matrix: [1, 0, 0, 1, 333, 40] }]);
      expect(tool.live().overlay?.guides ?? []).toEqual([]);
      doc.undo();
      expect(doc.element(a)?.transform.slice(4)).toEqual([80, 80]);
    }
  });

  it("OT70 : bord tiré près d'un autre objet : accroché, ligne à l'aperçu ; aimant coupé : ni accroche ni ligne", () => {
    for (const snap of [true, false]) {
      const { doc, tool, runs, rect } = setup();
      const page = doc.pageIds()[0] ?? "";
      const a = rect(80, 80, 160, 160);
      rect(413, 600, 473, 700);
      doc.apply({ type: "SetGrid", page, grid: squares40(snap) });
      gesture(tool, [[120, 120]]);
      tool.begin(1, [at(162, 120)]);
      tool.extend(1, [at(412, 125)], []);
      expect(tool.live().overlay?.guides ?? []).toEqual(snap ? [[413, 80, 413, 700]] : []);
      tool.close(1, "end");
      expect(runs).toHaveLength(1);
      if (snap) expect(doc.snapBox([a])).toEqual({ x0: 80, y0: 80, x1: 413, y1: 160 });
      else expect(doc.snapBox([a])!.x1).not.toBeCloseTo(413, 3);
    }
  });

  it("Alt tenue : déplacement brut ; magnétisme coupé : brut", () => {
    for (const [alt, snap] of [[true, true], [false, false]] as const) {
      const { doc, tool, runs, rect, setAlt } = setup();
      const page = doc.pageIds()[0] ?? "";
      const a = rect(13, 17, 113, 77);
      doc.apply({ type: "SetGrid", page, grid: squares40(snap) });
      setAlt(alt);
      tool.begin(1, [at(60, 50)]);
      tool.extend(1, [at(112, 81)], []);
      expect(tool.live().overlay?.ghosts).toEqual([{ id: a, matrix: [1, 0, 0, 1, 52, 31] }]);
      tool.close(1, "end");
      expect(runs).toEqual([{ type: "Transform", ids: [a], matrix: [1, 0, 0, 1, 52, 31] }]);
    }
  });

  it("OG69 (G5) : poignée de boîte aimantée : le coin géométrique (sans le trait) tombe sur un croisement ; Alt ou aimant coupé : brut", () => {
    const snapped = [1.5, 0, 0, 1.5, -40, -40];
    for (const [alt, snap] of [[false, true], [true, true], [false, false]] as const) {
      const { doc, tool, runs, rect, setAlt } = setup();
      const page = doc.pageIds()[0] ?? "";
      const a = rect(80, 80, 160, 160);
      doc.apply({ type: "SetGrid", page, grid: squares40(snap) });
      tool.setSelection([a]);
      setAlt(alt);
      // Poignée « se » du cadre (162, 162), tirée de (+31, +37) : la boîte géométrique (80, 80)-(160, 160) vise (191, 197) → (200, 200).
      tool.begin(1, [at(162, 162)]);
      tool.extend(1, [at(193, 199)], []);
      tool.close(1, "end");
      expect(runs).toHaveLength(1);
      if (snap && !alt) {
        expect(runs[0]).toEqual({ type: "Transform", ids: [a], matrix: snapped });
        expect(doc.snapBox([a])).toEqual({ x0: 80, y0: 80, x1: 200, y1: 200 });
      } else {
        expect(runs[0]).toMatchObject({ type: "Transform", ids: [a] });
        expect(runs[0]).not.toEqual({ type: "Transform", ids: [a], matrix: snapped });
      }
    }
  });

  it("sans grille : déplacement brut, comme avant C9", () => {
    const { tool, runs, rect } = setup();
    const a = rect(13, 17, 113, 77);
    tool.begin(1, [at(60, 50)]);
    tool.extend(1, [at(112, 81)], []);
    tool.close(1, "end");
    expect(runs).toEqual([{ type: "Transform", ids: [a], matrix: [1, 0, 0, 1, 52, 31] }]);
  });

  it("élément aligné, petit glisser au-delà de 2 px que l'aimant ramène en place : ni Transform ni fantôme (G7)", () => {
    const { doc, tool, runs, rect } = setup();
    const page = doc.pageIds()[0] ?? "";
    // Centre (160, 160) sur un croisement, appui (100, 100) dans une binade plus basse : `dx + (q - (c + dx))`
    // y laisserait ±1,4e-14, une translation non nulle.
    const a = rect(70, 70, 250, 250);
    doc.apply({ type: "SetGrid", page, grid: squares40(true) });
    tool.begin(1, [at(100, 100)]);
    tool.extend(1, [at(102.3, 101.7)], []);
    const live = tool.live();
    expect(live.overlay?.ghosts).toEqual([]);
    expect(live.hidden.size).toBe(0);
    tool.close(1, "end");
    expect(runs).toEqual([]);
    expect(doc.element(a)?.transform).toEqual([1, 0, 0, 1, 70, 70]);
  });

  it("Alt pressée en cours de geste : l'aimant se coupe à l'image suivante, Transform brute (G8)", () => {
    const { doc, tool, runs, rect, setAlt } = setup();
    const page = doc.pageIds()[0] ?? "";
    const a = rect(13, 17, 113, 77);
    doc.apply({ type: "SetGrid", page, grid: squares40(true) });
    tool.begin(1, [at(60, 50)]);
    tool.extend(1, [at(112, 81)], []);
    expect(tool.live().overlay?.ghosts).toEqual([{ id: a, matrix: [1, 0, 0, 1, 57, 33] }]);
    setAlt(true);
    expect(tool.live().overlay?.ghosts).toEqual([{ id: a, matrix: [1, 0, 0, 1, 52, 31] }]);
    tool.close(1, "end");
    expect(runs).toEqual([{ type: "Transform", ids: [a], matrix: [1, 0, 0, 1, 52, 31] }]);
  });
});

describe("révélation d'un ombrage (F10)", () => {
  type S = ReturnType<typeof setup>;
  /** Tableau 2 × 2 (240 × 64) en (100, 100), cellule (0, 0) ombrée. */
  const shadedTable = (s: S) => {
    const p = s.doc.pageIds()[0] ?? "";
    const id = s.doc.apply({ type: "AddTable", page: p, x: 100, y: 100, cols: 2, rows: 2, colWidth: 240, rowHeight: 64, color: "#000000", size: 36 }).ids[0] ?? "";
    const v = s.doc.element(id);
    if (v?.kind !== "table") throw new Error("tableau");
    const cell = { row: v.table.rows[0]?.id ?? "", col: v.table.cols[0]?.id ?? "" };
    s.doc.apply({ type: "SetTableShade", id, from: cell, to: cell, shade: "#94a3b8" });
    return { id, cell };
  };
  const shades = (s: S, id: string): number => {
    const v = s.doc.element(id);
    return v?.kind === "table" ? v.table.cells.filter((c) => c.shade !== null).length : -1;
  };

  const isOpen = (s: S, id: string): boolean => {
    const v = s.doc.element(id);
    return v?.kind === "table" ? v.table.cells[0]?.open === true : false;
  };

  it("F10, S1 : toucher une cellule ombrée : SetTableLook open sur elle, une étape, sélection inchangée", () => {
    const s = setup();
    const { id, cell } = shadedTable(s);
    gesture(s.tool, [[150, 130]]);
    expect(s.runs).toEqual([{ type: "SetTableLook", id, from: cell, to: cell, look: { key: "open", value: true } }]);
    expect([shades(s, id), s.tool.selection()]).toEqual([1, []]);
    s.doc.undo();
    expect(isOpen(s, id)).toBe(false);
  });

  it("S12 : toucher un cache ouvert le referme (open faux), une étape ; l'ombrage reste", () => {
    const s = setup();
    const { id, cell } = shadedTable(s);
    gesture(s.tool, [[150, 130]]);
    expect(isOpen(s, id)).toBe(true);
    gesture(s.tool, [[150, 130]]);
    expect(s.runs.at(-1)).toEqual({ type: "SetTableLook", id, from: cell, to: cell, look: { key: "open", value: false } });
    expect(shades(s, id)).toBe(1);
  });

  it("F10, HB-24 : glisser de 5 px (< 8) : révélé quand même (seuil propre)", () => {
    const s = setup();
    const { id } = shadedTable(s);
    gesture(s.tool, [[150, 130], [155, 130]]);
    expect(s.runs.map((c) => c.type)).toEqual(["SetTableLook"]);
    expect(isOpen(s, id)).toBe(true);
  });

  it("F10 : glisser de 9 px : déplacement depuis le point d'appui, rien de révélé", () => {
    const s = setup();
    const { id } = shadedTable(s);
    gesture(s.tool, [[150, 130], [159, 130]]);
    expect(s.runs).toEqual([{ type: "Transform", ids: [id], matrix: [1, 0, 0, 1, 9, 0] }]);
    expect([shades(s, id), s.tool.selection()]).toEqual([1, [id]]);
  });

  it("F10 : Maj tenue, ou cellule non ombrée : sélection comme avant, rien d'écrit", () => {
    const s = setup();
    const { id } = shadedTable(s);
    s.setShift(true);
    gesture(s.tool, [[150, 130]]);
    expect([s.runs, s.tool.selection()]).toEqual([[], [id]]);
    s.setShift(false);
    s.tool.setSelection([]);
    gesture(s.tool, [[400, 130]]);
    expect([s.runs, s.tool.selection()]).toEqual([[], [id]]);
  });

  it("F10 : tableau déjà sélectionné : toucher une cellule ombrée (hors poignée) l'ouvre, la sélection reste", () => {
    const s = setup();
    const { id } = shadedTable(s);
    gesture(s.tool, [[400, 130]]);
    gesture(s.tool, [[150, 130]]);
    expect(s.runs.map((c) => c.type)).toEqual(["SetTableLook"]);
    expect(s.tool.selection()).toEqual([id]);
  });

  it("C3 : glisser depuis une cellule ombrée d'un tableau groupé déplace le groupe entier", () => {
    const s = setup();
    const { id } = shadedTable(s);
    const r = s.rect(700, 100, 760, 160);
    s.doc.apply({ type: "Group", ids: [id, r] });
    gesture(s.tool, [[150, 130], [190, 130]]);
    expect([...s.tool.selection()].sort()).toEqual([id, r].sort());
    const t = s.runs.at(-1);
    expect(t?.type).toBe("Transform");
    expect(t?.type === "Transform" ? [...t.ids].sort() : []).toEqual([id, r].sort());
  });

  it("F10 : une forme au-dessus de la cellule ombrée : la forme est sélectionnée, rien de révélé", () => {
    const s = setup();
    const { id } = shadedTable(s);
    const r = s.rect(140, 120, 160, 140);
    gesture(s.tool, [[150, 130]]);
    expect([s.tool.selection(), shades(s, id)]).toEqual([[r], 1]);
  });
});

describe("outil Sélection : groupes (Z2)", () => {
  function grouped() {
    const s = setup();
    const a = s.rect(100, 100, 200, 200);
    const b = s.rect(300, 100, 400, 200);
    const c = s.rect(500, 100, 600, 200);
    s.doc.apply({ type: "Group", ids: [a, b] });
    return { ...s, a, b, c };
  }
  it("clic sur un membre : groupe extérieur (sans écriture)", () => {
    const { tool, runs, a, b } = grouped();
    gesture(tool, [[150, 150]]);
    expect(tool.selection()).toEqual([a, b]);
    expect(runs).toEqual([]);
  });
  it("groupe imbriqué : un clic prend le groupe le plus extérieur", () => {
    const { tool, doc, a, b, c } = grouped();
    doc.apply({ type: "Group", ids: [a, b, c] });
    gesture(tool, [[550, 150]]);
    expect(tool.selection()).toEqual([a, b, c]);
  });
  it("Maj+clic : groupe entier (ajouté puis retiré)", () => {
    const { tool, setShift, a, b, c } = grouped();
    gesture(tool, [[550, 150]]);
    setShift(true);
    gesture(tool, [[150, 150]]);
    expect(tool.selection()).toEqual([c, a, b]);
    gesture(tool, [[350, 150]]);
    expect(tool.selection()).toEqual([c]);
  });
  it("glisser un membre : une Transform sur tous les membres", () => {
    const { tool, runs, a, b } = grouped();
    gesture(tool, [[150, 150], [250, 150]]);
    expect(runs).toEqual([{ type: "Transform", ids: [a, b], matrix: [1, 0, 0, 1, 100, 0] }]);
  });
  it("rectangle : groupe pris seulement entier", () => {
    const { tool, a, b, c } = grouped();
    gesture(tool, [[90, 90], [250, 210]]);
    expect(tool.selection()).toEqual([]);
    gesture(tool, [[90, 90], [610, 210]]);
    expect(tool.selection()).toEqual([a, b, c]);
  });

  it("sans cellDrop : un objet lâché sur un tableau est posé par-dessus (Transform)", () => {
    const { doc, tool, runs, rect } = setup();
    const page = doc.pageIds()[0] ?? "";
    doc.apply({ type: "AddTable", page, x: 0, y: 0, cols: 3, rows: 3, colWidth: 240, rowHeight: 64, color: "#000000", size: 36 });
    rect(1000, 1000, 1100, 1100);
    gesture(tool, [[1050, 1050], [360, 96]]);
    expect(runs.at(-1)?.type).toBe("Transform");
  });
});

describe("outil Sélection : Glisser une copie (OG23, T11)", () => {
  const copyRect = () => {
    const t = setup();
    const a = t.rect(100, 100, 200, 200);
    t.doc.apply({ type: "SetStyle", ids: [a], patch: { dragCopy: true } });
    return { ...t, a };
  };

  it("dragCopy : l'original reste, une copie", () => {
    const { doc, tool, a } = copyRect();
    const page = doc.pageIds()[0] ?? "";
    tool.begin(1, [at(150, 150)]);
    tool.extend(1, [at(350, 150)], []);
    expect(tool.live().hidden.size).toBe(0);
    expect(tool.live().overlay?.ghosts.length).toBe(1);
    tool.close(1, "end");
    expect(doc.elementIds(page)).toHaveLength(2);
    expect(doc.element(a)?.transform?.[4]).toBe(100);
    const copy = doc.elementIds(page).find((id) => id !== a) ?? "";
    expect(doc.element(copy)?.transform?.[4]).toBe(300);
    expect(doc.element(copy)?.look?.dragCopy).toBeUndefined();
  });

  it("dragCopy : un clic ne copie rien", () => {
    const { doc, tool, runs } = copyRect();
    gesture(tool, [[150, 150], [151, 150]]);
    expect(runs).toEqual([]);
    expect(doc.elementIds(doc.pageIds()[0] ?? "")).toHaveLength(1);
  });

  it("poignée Déplacer : l'original bouge", () => {
    const { doc, tool, runs, a } = copyRect();
    gesture(tool, [[150, 150]]);
    expect(tool.selection()).toEqual([a]);
    const frame = doc.bounds([a]);
    expect(frame).not.toBeNull();
    const [hx, hy] = moveHandlePoint(frame!, 1);
    runs.length = 0;
    gesture(tool, [[hx, hy], [hx + 100, hy]]);
    expect(runs.map((r) => r.type)).toEqual(["Transform"]);
    expect(doc.elementIds(doc.pageIds()[0] ?? "")).toHaveLength(1);
    expect(doc.element(a)?.transform?.[4]).toBe(200);
    expect(doc.element(a)?.look?.dragCopy).toBe(true);
  });

  it("poignée haute de taille prioritaire sur la poignée Déplacer au doigt (T18)", () => {
    const { doc, tool, runs, a } = copyRect();
    gesture(tool, [[200, 200]]);
    const frame = doc.bounds([a])!;
    const cx = (frame.x0 + frame.x1) / 2;
    runs.length = 0;
    // 8 px au-dessus du bord haut : dans la portée de la poignée n (12) et dans la zone Déplacer (6 à 50)
    gesture(tool, [[cx, frame.y0 - 8], [cx, frame.y0 - 28]]);
    const t = runs.find((r) => r.type === "Transform") as { matrix: number[] } | undefined;
    expect(t).toBeDefined();
    expect(t!.matrix[0]).toBe(1);
    expect(t!.matrix[3]).not.toBe(1);
  });

  it("poignée Déplacer : saisie hors de la portée de la poignée n (au-dessus de 12 px)", () => {
    const { doc, tool, runs, a } = copyRect();
    gesture(tool, [[200, 200]]);
    const frame = doc.bounds([a])!;
    const cx = (frame.x0 + frame.x1) / 2;
    runs.length = 0;
    gesture(tool, [[cx, frame.y0 - 30], [cx + 40, frame.y0 - 30]]);
    const t = runs.find((r) => r.type === "Transform") as { matrix: number[] } | undefined;
    expect(t?.matrix).toEqual([1, 0, 0, 1, 40, 0]);
  });
});

describe("outil Sélection : Glisser une copie pour tout genre d'objet (OG23, T18)", () => {
  const A1 = { id: "a".repeat(64), name: "a.png", mime: "image/png", size: 1 };
  const kinds: [string, (d: ReturnType<typeof setup>["doc"]) => string][] = [
    ["tableau", (d) => d.apply({ type: "AddTable", page: d.pageIds()[0] ?? "", x: 100, y: 100, cols: 2, rows: 2, colWidth: 100, rowHeight: 50, color: "#000000", size: 16 }).ids[0] ?? ""],
    ["média", (d) => d.apply({ type: "AddMedia", page: d.pageIds()[0] ?? "", asset: A1, linked: null, mediaType: "video", w: 200, h: 100, duration: 1, poster: null, matrix: [1, 0, 0, 1, 100, 100] }).ids[0] ?? ""],
    ["objet 3D", (d) => d.apply({ type: "AddModel3d", page: d.pageIds()[0] ?? "", asset: A1 as never, format: "glb", files: [], w: 200, h: 100, yaw: 0, pitch: 0, snapshot: null, matrix: [1, 0, 0, 1, 100, 100] } as never).ids[0] ?? ""],
  ];
  for (const [name, add] of kinds) {
    it(`${name} : glisser fait une copie, l'original reste`, () => {
      const flagged = new Set<string>();
      const t = setup(1, flagged);
      const id = add(t.doc);
      expect(id).not.toBe("");
      flagged.add(id);
      const b = t.doc.bounds([id])!;
      const [px, py] = [(b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2];
      const before = t.doc.element(id)?.transform?.[4];
      gesture(t.tool, [[px, py], [px + 150, py]]);
      expect(t.doc.elementIds(t.doc.pageIds()[0] ?? "")).toHaveLength(2);
      expect(t.doc.element(id)?.transform?.[4]).toBe(before);
    });
  }
});

const HIT_A = { id: "A", fixed: [1, 0.3] as const, onOutline: true, anchors: [[50, 0], [100, 25], [50, 50], [0, 25]] as const };
const HIT_B = { id: "B", fixed: [0, 0.5] as const, onOutline: true, anchors: [[450, 0], [500, 25], [450, 50], [400, 25]] as const };
const atT = (x: number, y: number, t: number): InputSample => ({ x, y, pressure: 0.5, tiltX: 0, tiltY: 0, t });

function setupLines(pointer: "touch" | "mouse" = "touch") {
  const doc = realCore.blank();
  const page = doc.pageIds()[0] ?? "";
  const runs: Command[] = [];
  const edits: string[] = [];
  const texts: string[] = [];
  let copie = "";
  vi.spyOn(doc, "bindTarget").mockImplementation((_p, x) => (x < 150 ? HIT_A : x > 350 ? HIT_B : null));
  const ctx: ToolContext = {
    doc,
    page: () => page,
    camera: () => ({ zoom: 1, tx: 0, ty: 0 }),
    run: (cmd) => {
      runs.push(cmd);
      if (cmd.type === "AddLinked") {
        // Un segment d'abord, puis la copie : l'aide lit le document, pas l'ordre des ids.
        const fleche = doc.apply({ type: "AddShape", page, shape: "arrow", x0: 0, y0: 0, x1: 10, y1: 0, style: { color: "#000000", width: 4 }, fill: null }).ids[0] ?? "";
        copie = doc.apply({ type: "AddShape", page, shape: "rect", x0: 200, y0: 0, x1: 300, y1: 50, style: { color: "#000000", width: 4 }, fill: null }).ids[0] ?? "";
        return { pages: [], ids: [fleche, copie], removed: [], full: false, version: 1 };
      }
      try {
        return doc.apply(cmd);
      } catch {
        return null;
      }
    },
    ctrl: () => false,
    bindingEnabled: () => true,
    pointerType: () => pointer,
    editPoints: (id) => { edits.push(id); },
    editText: (id) => { texts.push(id); },
  };
  const tool = createSelectTool(ctx);
  const add = (shape: "line" | "arrow" | "rect" | "diamond" | "ellipse", x0: number, y0: number, x1: number, y1: number): string =>
    doc.apply({ type: "AddShape", page, shape, x0, y0, x1, y1, style: { color: "#000000", width: 4 }, fill: null }).ids[0] ?? "";
  return { doc, tool, runs, edits, texts, add, copie: () => copie };
}

describe("OG12 : poignées d'extrémité, « + » et double toucher (T8)", () => {
  it("ligne seule sélectionnée : sans cadre à 8 poignées, deux bouts et un milieu", () => {
    const { tool, add } = setupLines();
    tool.setSelection([add("line", 0, 0, 200, 0)]);
    const o = tool.live().overlay;
    expect(o?.frame).toBeNull();
    expect(o?.handles).toBe(false);
    expect(o?.points?.filter((p) => p.kind === "point")).toHaveLength(2);
    expect(o?.points?.filter((p) => p.kind === "mid")).toHaveLength(1);
  });

  it("tirer un bout : une SetLinePoints au relâché, liée sous le doigt", () => {
    const { tool, runs, add } = setupLines();
    tool.setSelection([add("line", 0, 0, 200, 0)]);
    tool.begin(1, [atT(200, 0, 0)]);
    tool.extend(1, [atT(402, 25, 10)], []);
    expect(runs.filter((r) => r.type === "SetLinePoints")).toEqual([]);
    expect(tool.live().overlay?.bind?.id).toBe("B");
    tool.close(1, "end");
    expect(runs).toEqual([{ type: "SetLinePoints", id: expect.any(String), points: [0, 0, 402, 25], start: null, end: { id: "B", fx: 0, fy: 0.5 } }]);
  });

  it("tirer le milieu : insère un point", () => {
    const { tool, runs, add } = setupLines();
    tool.setSelection([add("line", 0, 0, 200, 0)]);
    tool.begin(1, [atT(100, 0, 0)]);
    tool.extend(1, [atT(100, 80, 10)], []);
    tool.close(1, "end");
    expect(runs).toMatchObject([{ type: "SetLinePoints", points: [0, 0, 100, 80, 200, 0] }]);
  });

  it("flèche liée : un toucher de moins de 10 px ne la déplace pas", () => {
    const { doc, tool, runs, add } = setupLines();
    const id = add("arrow", 0, 0, 200, 0);
    const real = doc.element.bind(doc);
    vi.spyOn(doc, "element").mockImplementation((i) => {
      const v = real(i);
      return v?.kind === "shape" ? { ...v, shape: { ...v.shape, start: { id: "A", fx: 1, fy: 0.5 } } } : v;
    });
    tool.setSelection([id]);
    tool.begin(1, [atT(60, 0, 0)]);
    tool.extend(1, [atT(68, 0, 10)], []);
    tool.close(1, "end");
    expect(runs).toEqual([]);
    tool.begin(2, [atT(60, 0, 1000)]);
    tool.extend(2, [atT(72, 0, 1010)], []);
    tool.close(2, "end");
    expect(runs).toMatchObject([{ type: "Transform", ids: [id] }]);
  });

  it("poignée « + » : AddLinked, la copie devient la sélection", () => {
    const { tool, runs, add, copie: getCopie } = setupLines();
    const a = add("rect", 0, 0, 100, 50);
    tool.setSelection([a]);
    expect(tool.live().overlay?.links).toHaveLength(4);
    tool.begin(1, [atT(140, 25, 0)]);
    tool.close(1, "end");
    expect(runs).toEqual([{ type: "AddLinked", id: a, dir: "right" }]);
    expect(tool.selection()).toEqual([getCopie()]);
  });

  it("fusion OG12 × OG23 : objet « Glisser une copie » : pas de « + » du haut (poignée Déplacer), les trois autres restent", () => {
    const { doc, tool, add } = setupLines();
    const a = add("rect", 0, 0, 100, 50);
    doc.apply({ type: "SetStyle", ids: [a], patch: { dragCopy: true } });
    tool.setSelection([a]);
    const o = tool.live().overlay;
    expect(o?.move).toBe(true);
    expect(o?.links?.map((l) => l.dir)).toEqual(["right", "down", "left"]);
  });

  it("deux objets sélectionnés : pas de « + »", () => {
    const { tool, add } = setupLines();
    tool.setSelection([add("rect", 0, 0, 100, 50), add("rect", 300, 0, 400, 50)]);
    expect(tool.live().overlay?.links ?? []).toEqual([]);
  });

  it("double toucher sur une ligne : editPoints ; coudée : jamais", () => {
    const { doc, tool, edits, add } = setupLines();
    const id = add("line", 0, 0, 200, 0);
    tool.setSelection([id]);
    tool.begin(1, [atT(60, 0, 0)]);
    tool.close(1, "end");
    tool.begin(2, [atT(70, 0, 200)]);
    tool.close(2, "end");
    expect(edits).toEqual([id]);
    const real = doc.element.bind(doc);
    vi.spyOn(doc, "element").mockImplementation((i) => {
      const v = real(i);
      return v ? { ...v, look: { elbowed: true } } : v;
    });
    tool.begin(3, [atT(60, 0, 2000)]);
    tool.close(3, "end");
    tool.begin(4, [atT(70, 0, 2200)]);
    tool.close(4, "end");
    expect(edits).toEqual([id]);
  });
});

describe("OG90 : double-clic ou double toucher sur un texte", () => {
  for (const pointer of ["touch", "mouse"] as const) {
    it(`${pointer} : double appui sur un texte : editText, aucun déplacement ; un seul appui : rien`, () => {
      const { doc, tool, runs, texts, edits } = setupLines(pointer);
      const page = doc.pageIds()[0] ?? "";
      const id = doc.apply({ type: "SetText", page, id: null, x: 100, y: 200, content: "Bonjour", color: "#000000", size: 48, boxWidth: 600, boxHeight: 60 }).ids[0] ?? "";
      tool.begin(1, [atT(150, 220, 0)]);
      tool.close(1, "end");
      expect(texts).toEqual([]);
      tool.begin(2, [atT(155, 222, 200)]);
      tool.close(2, "end");
      expect(texts).toEqual([id]);
      expect(edits).toEqual([]);
      expect(runs.filter((r) => r.type === "Transform")).toEqual([]);
    });
  }
  it("deux appuis trop espacés (plus de 300 ms) : aucun editText", () => {
    const { doc, tool, texts } = setupLines();
    const page = doc.pageIds()[0] ?? "";
    doc.apply({ type: "SetText", page, id: null, x: 100, y: 200, content: "Bonjour", color: "#000000", size: 48, boxWidth: 600, boxHeight: 60 });
    tool.begin(1, [atT(150, 220, 0)]);
    tool.close(1, "end");
    tool.begin(2, [atT(150, 220, 600)]);
    tool.close(2, "end");
    expect(texts).toEqual([]);
  });
  it("double toucher sur une ligne : editPoints garde son effet, aucun editText", () => {
    const { tool, edits, texts, add } = setupLines();
    const id = add("line", 0, 0, 200, 0);
    tool.setSelection([id]);
    tool.begin(1, [atT(60, 0, 0)]);
    tool.close(1, "end");
    tool.begin(2, [atT(70, 0, 200)]);
    tool.close(2, "end");
    expect([edits, texts]).toEqual([[id], []]);
  });
});

describe("OG12 lot 2a : double toucher sur une forme", () => {
  it("double toucher sur un rectangle, un losange, une ellipse : aucune conversion (C4b)", () => {
    for (const shape of ["rect", "diamond", "ellipse"] as const) {
      const { tool, edits, runs, add } = setupLines();
      const id = add(shape, 0, 0, 200, 100);
      tool.setSelection([id]);
      tool.begin(1, [atT(100, 50, 0)]);
      tool.close(1, "end");
      tool.begin(2, [atT(105, 50, 200)]);
      tool.close(2, "end");
      expect(edits, shape).toEqual([]);
      expect(runs.some((r) => r.type === "ShapeToPolygon"), shape).toBe(false);
    }
  });
  it("double toucher sur une forme : son texte (OG33, choix 9)", () => {
    for (const shape of ["rect", "diamond", "ellipse"] as const) {
      const { tool, texts, edits, runs, add } = setupLines();
      const id = add(shape, 0, 0, 200, 100);
      tool.setSelection([id]);
      tool.begin(1, [atT(100, 50, 0)]);
      tool.close(1, "end");
      tool.begin(2, [atT(105, 50, 200)]);
      tool.close(2, "end");
      expect(texts, shape).toEqual([id]);
      expect(edits, shape).toEqual([]);
      expect(runs.some((r) => r.type === "ShapeToPolygon"), shape).toBe(false);
    }
  });
  it("double toucher : un appui après Échap n'ouvre pas le texte", () => {
    const { tool, texts, add } = setupLines();
    const id = add("rect", 0, 0, 200, 100);
    tool.setSelection([id]);
    tool.begin(1, [atT(100, 50, 0)]);
    tool.close(1, "end");
    tool.setSelection([]); // Échap
    tool.begin(2, [atT(105, 50, 200)]);
    tool.close(2, "end");
    expect(texts).toEqual([]);
    expect(tool.selection()).toEqual([id]);
  });
  it("double toucher sur une ligne fermée déjà convertie : editPoints (C4b)", () => {
    const { doc, tool, edits, add } = setupLines();
    const id = add("rect", 0, 0, 200, 100);
    doc.apply({ type: "ShapeToPolygon", id });
    tool.setSelection([id]);
    tool.begin(1, [atT(50, 0, 0)]);
    tool.close(1, "end");
    tool.begin(2, [atT(52, 0, 200)]);
    tool.close(2, "end");
    expect(edits).toEqual([id]);
  });
  it("ligne fermée sélectionnée seule : cadre ordinaire, aucune poignée de sommet, déplacement (C4b)", () => {
    const { doc, tool, runs, add } = setupLines();
    const id = add("rect", 0, 0, 200, 100);
    doc.apply({ type: "ShapeToPolygon", id });
    tool.setSelection([id]);
    expect(tool.live().overlay).toMatchObject({ handles: true });
    // Appui sur le premier sommet : déplacement de la forme entière (pas une poignée de sommet).
    tool.begin(1, [atT(0, 0, 0)]);
    tool.extend(1, [atT(30, 20, 50)], []);
    tool.close(1, "end");
    expect(runs.map((r) => r.type)).toEqual(["Transform"]);
  });
});

describe("OG12 C2 : double toucher sur une poignée de la ligne sélectionnée", () => {
  for (const pointer of ["touch", "mouse"] as const) {
    for (const [nom, x] of [["milieu", 100], ["près d'un bout", 196]] as const) {
      it(`${pointer} : double appui sur la poignée du ${nom} : editPoints`, () => {
        const { tool, edits, runs, add } = setupLines(pointer);
        const id = add("line", 0, 0, 200, 0);
        tool.setSelection([id]);
        tool.begin(1, [atT(x, 0, 0)]);
        tool.close(1, "end");
        tool.begin(2, [atT(x, 0, 100)]);
        tool.close(2, "end");
        expect(edits).toEqual([id]);
        expect(runs).toEqual([]);
      });
    }
  }
});

describe("OG33 lot 2b : poignée de rotation", () => {
  const turned = (cx: number, cy: number, [x, y]: [number, number], deg: number): [number, number] => {
    const r = (deg * Math.PI) / 180;
    return [cx + (x - cx) * Math.cos(r) - (y - cy) * Math.sin(r), cy + (x - cx) * Math.sin(r) + (y - cy) * Math.cos(r)];
  };
  const centre = (f: { x0: number; y0: number; x1: number; y1: number }): [number, number] => [(f.x0 + f.x1) / 2, (f.y0 + f.y1) / 2];
  it("poignée de rotation : glisser d'un quart de tour écrit une Rotate de 90°", () => {
    const { tool, runs, rect, doc } = setup();
    const a = rect(100, 100, 200, 200);
    tool.setSelection([a]);
    expect(tool.live().overlay).toMatchObject({ rotate: true });
    const f = doc.bounds([a])!;
    const h = rotateHandlePoint(f, 1);
    const c = centre(f);
    gesture(tool, [h, turned(c[0], c[1], h, 45), turned(c[0], c[1], h, 90)]);
    expect(runs).toHaveLength(1);
    expect(runs[0]).toMatchObject({ type: "Rotate", ids: [a] });
    expect((runs[0] as { angle: number }).angle).toBeCloseTo(90, 6);
  });
  it("poignée de rotation : Maj tenue, 37° demandés, 30° écrits", () => {
    const { tool, runs, rect, doc, setShift } = setup();
    const a = rect(100, 100, 200, 200);
    tool.setSelection([a]);
    const f = doc.bounds([a])!;
    const h = rotateHandlePoint(f, 1);
    const c = centre(f);
    setShift(true);
    gesture(tool, [h, turned(c[0], c[1], h, 37)]);
    expect((runs[0] as { angle: number }).angle).toBeCloseTo(30, 6);
  });
  it("poignée de rotation : objet tourné de 30° : aucune poignée de taille", () => {
    const { tool, rect, doc } = setup();
    const a = rect(100, 100, 200, 200);
    doc.apply({ type: "Rotate", ids: [a], angle: 30 });
    tool.setSelection([a]);
    expect(tool.live().overlay).toMatchObject({ handles: true, noResize: true, rotate: true });
  });
  it("poignée de rotation : texte seul : aucune poignée ; appui sans glisser : rien d'écrit", () => {
    const { tool, runs, rect, doc } = setup();
    const page = doc.pageIds()[0]!;
    const t = doc.apply({ type: "SetText", page, id: null, x: 0, y: 0, content: "a", color: "#000000", size: 20, boxWidth: 100, boxHeight: 30 }).ids[0]!;
    tool.setSelection([t]);
    expect(tool.live().overlay?.rotate).toBeUndefined();
    const a = rect(100, 100, 200, 200);
    tool.setSelection([a]);
    gesture(tool, [rotateHandlePoint(doc.bounds([a])!, 1)]);
    expect(runs).toEqual([]);
  });
  // Discriminant (patron interdit : une matrice unique posée sur tous les fantômes) : l'aperçu suit `planRotate`, un
  // fantôme par membre ; le texte glisse sans tourner, et chaque fantôme vaut la transformation écrite au relâché.
  it("poignée de rotation : texte et forme : le texte glisse sans tourner, l'aperçu est l'écrit", () => {
    const { tool, runs, rect, doc } = setup();
    const page = doc.pageIds()[0]!;
    const t = doc.apply({ type: "SetText", page, id: null, x: 0, y: 0, content: "a", color: "#000000", size: 20, boxWidth: 100, boxHeight: 30 }).ids[0]!;
    const a = rect(100, 100, 200, 200);
    tool.setSelection([t, a]);
    const before = new Map([t, a].map((id) => [id, doc.element(id)!.transform] as const));
    const f = doc.bounds([t, a])!;
    const h = rotateHandlePoint(f, 1);
    const c = centre(f);
    tool.begin(1, [at(h[0], h[1])]);
    const end = turned(c[0], c[1], h, 90);
    tool.extend(1, [at(end[0], end[1])], []);
    const ghosts = tool.live().overlay?.ghosts ?? [];
    const of = (id: string) => ghosts.find((g) => g.id === id)?.matrix;
    const mt = of(t)!;
    const ma = of(a)!;
    expect(mt).toBeDefined();
    expect(ma).toBeDefined();
    // Texte : partie linéaire identité, centre déplacé (translation non nulle).
    expect([mt[0], mt[1], mt[2], mt[3]]).toEqual([1, 0, 0, 1]);
    expect(Math.hypot(mt[4], mt[5])).toBeGreaterThan(1);
    // Forme : environ un quart de tour horaire (doigt tourné autour du centre du cadre, pivot du cœur sans le trait).
    expect(ma[1]).toBeGreaterThan(0.99);
    tool.close(1, "end");
    expect(runs).toHaveLength(1);
    expect(runs[0]).toMatchObject({ type: "Rotate", ids: [t, a] });
    // Écrit = fantôme ∘ transformation d'avant (le fantôme se pose sur l'élément peint).
    for (const [id, g] of [[t, mt], [a, ma]] as const) {
      const o = before.get(id)!;
      const want = [
        g[0] * o[0] + g[2] * o[1], g[1] * o[0] + g[3] * o[1],
        g[0] * o[2] + g[2] * o[3], g[1] * o[2] + g[3] * o[3],
        g[0] * o[4] + g[2] * o[5] + g[4], g[1] * o[4] + g[3] * o[5] + g[5],
      ];
      const w = doc.element(id)!.transform;
      for (let i = 0; i < 6; i += 1) expect(w[i]).toBeCloseTo(want[i]!, 6);
    }
  });
  it("poignée de rotation sans centre : tableau et objet logé choisis : le fantôme de l'objet est l'écrit", () => {
    const { tool, rect, doc } = setup();
    const page = doc.pageIds()[0]!;
    const table = doc.apply({ type: "AddTable", page, x: 100, y: 100, cols: 2, rows: 2, colWidth: 240, rowHeight: 64, color: "#000000", size: 36 }).ids[0]!;
    const v = doc.element(table);
    if (v?.kind !== "table") throw new Error("tableau");
    const a = rect(110, 110, 150, 140);
    doc.apply({ type: "PlaceInCell", ids: [a], matrix: [1, 0, 0, 1, 0, 0], cell: [table, v.table.rows[0]!.id, v.table.cols[0]!.id], sizes: [] });
    // Un second objet, à droite : le tableau tourne autour d'un centre qui n'est pas le sien, donc il se translate.
    const b = rect(700, 100, 800, 200);
    const ids = [table, a, b];
    tool.setSelection(ids);
    const before = doc.element(a)!.transform;
    const f = doc.bounds(ids)!;
    const h = rotateHandlePoint(f, 1);
    const c = centre(f);
    tool.begin(1, [at(h[0], h[1])]);
    const end = turned(c[0], c[1], h, 90);
    tool.extend(1, [at(end[0], end[1])], []);
    const g = (tool.live().overlay?.ghosts ?? []).find((q) => q.id === a)?.matrix;
    expect(g).toBeDefined();
    tool.close(1, "end");
    const w = doc.element(a)!.transform;
    const o = before;
    const want = [
      g![0] * o[0] + g![2] * o[1], g![1] * o[0] + g![3] * o[1],
      g![0] * o[2] + g![2] * o[3], g![1] * o[2] + g![3] * o[3],
      g![0] * o[4] + g![2] * o[5] + g![4], g![1] * o[4] + g![3] * o[5] + g![5],
    ];
    for (let i = 0; i < 6; i += 1) expect(w[i]).toBeCloseTo(want[i]!, 6);
  });
  // Second patron interdit (D28) : aucune lecture `element()` par image pendant le glisser ; membres lus au `begin`.
  it("poignée de rotation : pendant le glisser, aucun element() par image", () => {
    const { tool, rect, doc } = setup();
    const a = rect(100, 100, 200, 200);
    const b = rect(300, 100, 400, 200);
    tool.setSelection([a, b]);
    tool.live();
    const f = doc.bounds([a, b])!;
    const h = rotateHandlePoint(f, 1);
    const c = centre(f);
    tool.begin(1, [at(h[0], h[1])]);
    const step = (deg: number): void => {
      const p = turned(c[0], c[1], h, deg);
      tool.extend(1, [at(p[0], p[1])], []);
    };
    step(10);
    tool.live();
    const spy = vi.spyOn(doc, "element");
    for (const deg of [20, 30, 40]) {
      step(deg);
      expect(tool.live().overlay?.ghosts).toHaveLength(2);
    }
    expect(spy).not.toHaveBeenCalled();
    spy.mockRestore();
    tool.close(1, "cancel");
  });
  // OH29 : même règle pour le déplacement (page dense de 156 éléments : 40 ms par pas, surtout `bounds` et `element`
  // relus à chaque image) ; cadre et « Glisser une copie » lus une fois par version du document et par sélection.
  it("déplacement de la sélection : pendant le glisser, ni element() ni bounds() par image ; cadre à jour après", () => {
    const { tool, rect, doc } = setup();
    const ids = [rect(100, 100, 200, 200), rect(300, 100, 400, 200), rect(100, 300, 200, 400)];
    tool.setSelection(ids);
    const before = tool.live().overlay?.frame;
    tool.begin(1, [at(150, 150)]);
    tool.extend(1, [at(160, 150)], []);
    tool.live();
    const element = vi.spyOn(doc, "element");
    const bounds = vi.spyOn(doc, "bounds");
    for (const x of [170, 180, 190]) {
      tool.extend(1, [at(x, 150)], []);
      expect(tool.live().overlay?.ghosts).toHaveLength(3);
    }
    expect(element).not.toHaveBeenCalled();
    expect(bounds).not.toHaveBeenCalled();
    element.mockRestore();
    bounds.mockRestore();
    tool.close(1, "end");
    expect(tool.live().overlay?.frame).toEqual({ ...before!, x0: before!.x0 + 40, x1: before!.x1 + 40 });
  });
});

describe("OG73 copier en glissant", () => {
  const press = (pointer = "touch") => {
    const t = setup(1, new Set<string>(), pointer);
    const a = t.rect(100, 100, 200, 200);
    return { ...t, a };
  };
  const squares50 = {
    visible: true,
    snap: true,
    above: false,
    levels: [{ kind: "squares", spacingX: 50, spacingY: 50, originX: 0, originY: 0, color: "#cccccc", line: "solid", lineWidth: 1, snap: true, visible: true }],
  };

  beforeEach(() => { vi.useFakeTimers(); });
  afterEach(() => { vi.useRealTimers(); });

  it("OG73 doigt : appui tenu 500 ms puis glisser : la copie est posée (duplicate), l'original reste", () => {
    const { doc, tool, dups, runs, a } = press();
    const before = doc.bounds([a]);
    tool.begin(1, [at(150, 150)]);
    vi.advanceTimersByTime(500);
    tool.extend(1, [at(250, 150)], []);
    tool.close(1, "end");
    expect(dups).toEqual([[[a], 100, 0, true]]);
    expect(runs.some((c) => c.type === "Transform")).toBe(false);
    expect(doc.bounds([a])).toEqual(before);
  });

  it("OG73 appui de 499 ms puis glisser : déplacement (Transform), comme avant", () => {
    const { tool, dups, runs, a } = press();
    tool.begin(1, [at(150, 150)]);
    vi.advanceTimersByTime(499);
    tool.extend(1, [at(250, 150)], []);
    tool.close(1, "end");
    expect(dups).toEqual([]);
    expect(runs).toEqual([{ type: "Transform", ids: [a], matrix: [1, 0, 0, 1, 100, 0] }]);
  });

  it("OG73 bouger de 8 px avant 500 ms : pas d'armement", () => {
    const { tool, dups } = press();
    tool.begin(1, [at(150, 150)]);
    tool.extend(1, [at(158, 150)], []);
    vi.advanceTimersByTime(600);
    expect(tool.live().overlay?.copyBadges).toBeUndefined();
    tool.extend(1, [at(250, 150)], []);
    tool.close(1, "end");
    expect(dups).toEqual([]);
  });

  it("OT70 : copie par glisser : l'original, qui reste en place, sert de repère, même si l'accroche a commencé avant l'appui long", () => {
    const { tool, dups, doc } = press();
    doc.apply({ type: "SetGrid", page: doc.pageIds()[0]!, grid: { visible: false, snap: true, above: false, levels: [] } });
    tool.begin(1, [at(150, 150)]);
    tool.extend(1, [at(153, 150)], []);
    tool.live();
    vi.advanceTimersByTime(600);
    tool.extend(1, [at(450, 154)], []);
    expect(tool.live().overlay?.guides).toHaveLength(1);
    tool.close(1, "end");
    expect(dups[0]?.slice(1, 3)).toEqual([300, 0]);
  });

  it("OG73 souris : jamais d'armement, même après 2 s", () => {
    const { tool, dups, runs } = press("mouse");
    tool.begin(1, [at(150, 150)]);
    vi.advanceTimersByTime(2000);
    expect(tool.live().overlay?.copyBadges).toBeUndefined();
    tool.extend(1, [at(250, 150)], []);
    tool.close(1, "end");
    expect(dups).toEqual([]);
    expect(runs).toHaveLength(1);
  });

  it("OG73 armé puis relâché sans bouger : rien d'écrit", () => {
    const { tool, dups, runs } = press("pen");
    tool.begin(1, [at(150, 150)]);
    vi.advanceTimersByTime(500);
    tool.close(1, "end");
    expect(dups).toEqual([]);
    expect(runs).toEqual([]);
  });

  it("OG73 à l'armement : fantôme sur l'original, original peint, badge copie (overlay.copyBadges)", () => {
    const { tool, a } = press();
    tool.begin(1, [at(150, 150)]);
    expect(tool.live().overlay?.copyBadges).toBeUndefined();
    vi.advanceTimersByTime(500);
    const live = tool.live();
    expect(live.overlay?.ghosts).toEqual([{ id: a, matrix: [1, 0, 0, 1, 0, 0] }]);
    expect(live.hidden.size).toBe(0);
    expect(live.overlay?.copyBadges).toEqual([a]);
  });

  it("OG73 aimant : le delta de la copie est celui de snapDelta", () => {
    const { doc, tool, dups, a } = press();
    doc.apply({ type: "SetGrid", page: doc.pageIds()[0] ?? "", grid: squares50 });
    tool.begin(1, [at(150, 150)]);
    vi.advanceTimersByTime(500);
    tool.extend(1, [at(270, 150)], []);
    expect(tool.live().overlay?.ghosts).toEqual([{ id: a, matrix: [1, 0, 0, 1, 100, 0] }]);
    tool.close(1, "end");
    expect(dups).toEqual([[[a], 100, 0, true]]);
  });
});

describe("OG73 axe (D23, D24, D25)", () => {
  type Reflected = readonly [readonly string[], unknown];
  const key = (k: string, shiftKey = false) => ({ key: k, ctrlKey: false, metaKey: false, shiftKey, altKey: false, isComposing: false, target: null });
  /** Grille de carreaux 40 (visible ou non), un rectangle (100, 100)-(150, 150), `reflect` simulé qui note ses appels. */
  function axisSetup(opts: { zoom?: number; pointer?: string; visible?: boolean } = {}) {
    const zoom = opts.zoom ?? 1;
    const doc = realCore.blank();
    const page = doc.pageIds()[0] ?? "";
    doc.apply({
      type: "SetGrid", page,
      grid: { visible: opts.visible ?? true, snap: false, above: false, levels: [{ kind: "squares", spacingX: 40, spacingY: 40, originX: 0, originY: 0, color: "#000000", line: "solid", lineWidth: 1, snap: false, visible: true }] },
    });
    const reflected: Reflected[] = [];
    const runs: Command[] = [];
    const hud: { shown: unknown[]; hidden: number } = { shown: [], hidden: 0 };
    let pointer = opts.pointer ?? "touch";
    const ctx: ToolContext = {
      doc,
      page: () => page,
      camera: () => ({ zoom, tx: 0, ty: 0 }),
      run: (cmd) => {
        runs.push(cmd);
        return doc.apply(cmd);
      },
      pointerType: () => pointer,
      requestFrame: () => {},
      reflect: (ids, axis) => {
        reflected.push([[...ids], axis]);
        return true;
      },
    };
    const tool = createSelectTool(ctx, undefined, { show: (s) => void hud.shown.push(s), hide: () => void hud.hidden++ });
    const a = doc.apply({ type: "AddShape", page, shape: "rect", x0: 100, y0: 100, x1: 150, y1: 150, style: { color: "#000000", width: 4 }, fill: null }).ids[0] ?? "";
    return { doc, tool, a, reflected, runs, hud, setPointer: (p: string) => { pointer = p; } };
  }

  it("OG73 axe : mirrorMode : vrai avec une sélection et une grille ; faux sans sélection ; faux grille invisible", () => {
    const s = axisSetup();
    expect(s.tool.mirrorMode?.(true)).toBe(false);
    expect(s.tool.mirroring?.()).toBe(false);
    s.tool.setSelection([s.a]);
    expect(s.tool.mirrorMode?.(true)).toBe(true);
    expect(s.tool.mirroring?.()).toBe(true);
    expect(s.hud.shown).toHaveLength(1);
    expect((s.hud.shown[0] as { label: { text: string } }).label.text).toBe("Touchez une ligne de la grille");
    expect((s.hud.shown[0] as { at: unknown }).at).toBeNull();
    const hidden = axisSetup({ visible: false });
    hidden.tool.setSelection([hidden.a]);
    expect(hidden.tool.mirrorMode?.(true)).toBe(false);
    expect(hidden.tool.mirroring?.()).toBe(false);
  });

  it("OG73 axe : doigt à 18 px d'une verticale sur une rangée médiane : axe x, fantôme miroir, rien d'écrit avant le relâché", () => {
    const s = axisSetup();
    s.tool.setSelection([s.a]);
    s.tool.mirrorMode?.(true);
    // Rangée médiane (y = 140, à 20 px des horizontales 120 et 160) ; x = 298 : 18 px de la verticale 280.
    s.tool.begin(1, [at(298, 140)]);
    s.tool.extend(1, [at(298, 140)], []);
    const o = s.tool.live().overlay;
    expect(o?.ghosts).toEqual([{ id: s.a, matrix: [-1, 0, 0, 1, 560, 0] }]);
    const axis = o?.axis ?? [];
    expect(axis[0]).toBe(280);
    expect(axis[2]).toBe(280);
    expect(axis[1] ?? 0).toBeLessThan(100);
    expect(axis[3] ?? 0).toBeGreaterThan(150);
    expect(o?.frame).not.toBeNull();
    // L'original reste peint ; la sélection est gardée ; rien n'est écrit.
    expect(s.tool.live().hidden.size).toBe(0);
    expect(s.tool.selection()).toEqual([s.a]);
    expect(s.reflected).toEqual([]);
    expect(s.runs).toEqual([]);
  });

  it("OG73 axe : relâché sur la ligne : reflect(sel, { dir: \"v\", x }) une fois, mode fermé", () => {
    const s = axisSetup();
    s.tool.setSelection([s.a]);
    s.tool.mirrorMode?.(true);
    // Un toucher sur la sélection vise aussi la ligne la plus proche (D23) : (118, 140) est à 2 px de la verticale 120.
    s.tool.begin(1, [at(118, 140)]);
    s.tool.close(1, "end");
    expect(s.reflected).toEqual([[[s.a], { dir: "v", x: 120 }]]);
    expect(s.tool.mirroring?.()).toBe(false);
    expect(s.hud.hidden).toBeGreaterThan(0);
    expect(s.tool.live().overlay?.axis).toBeUndefined();
    expect(s.runs).toEqual([]);
  });

  it("OG73 axe : toucher loin de toute ligne (souris, 13 px) : rien d'écrit, le mode reste", () => {
    const s = axisSetup({ pointer: "mouse" });
    s.tool.setSelection([s.a]);
    s.tool.mirrorMode?.(true);
    // (293, 133) : 13 px de la verticale 280 et de l'horizontale 120 ; portée de la souris : 12 px.
    s.tool.begin(1, [at(293, 133)]);
    expect(s.tool.live().overlay?.axis).toBeUndefined();
    s.tool.close(1, "end");
    expect(s.reflected).toEqual([]);
    expect(s.tool.mirroring?.()).toBe(true);
    expect(s.tool.selection()).toEqual([s.a]);
    // Au doigt, la même distance est dans la portée (24 px).
    s.setPointer("touch");
    s.tool.begin(2, [at(293, 133)]);
    s.tool.close(2, "end");
    expect(s.reflected).toEqual([[[s.a], { dir: "v", x: 280 }]]);
  });

  it("OG73 axe : clavier : ← ← puis Entrée : axe deux lignes à gauche du bord droit ; Échap : sort sans écrire", () => {
    const s = axisSetup();
    s.tool.setSelection([s.a]);
    s.tool.mirrorMode?.(true);
    // Bord droit : la verticale 160 ; ← : 120, ← : 80.
    expect(s.tool.mirrorKey?.(key("ArrowLeft"))).toBe(true);
    expect(s.tool.live().overlay?.axis?.[0]).toBe(120);
    expect(s.tool.mirrorKey?.(key("ArrowLeft"))).toBe(true);
    expect(s.tool.mirrorKey?.(key("a"))).toBe(false);
    expect(s.reflected).toEqual([]);
    expect(s.tool.mirrorKey?.(key("Enter"))).toBe(true);
    expect(s.reflected).toEqual([[[s.a], { dir: "v", x: 80 }]]);
    expect(s.tool.mirroring?.()).toBe(false);
    // Maj : cinq lignes ; ↓ part du bord bas.
    s.tool.mirrorMode?.(true);
    expect(s.tool.mirrorKey?.(key("ArrowDown", true))).toBe(true);
    expect(s.tool.live().overlay?.axis?.[1]).toBe(360);
    expect(s.tool.mirrorKey?.(key("Escape"))).toBe(true);
    expect(s.tool.mirroring?.()).toBe(false);
    expect(s.reflected).toHaveLength(1);
    expect(s.tool.selection()).toEqual([s.a]);
  });

  it("OG73 axe : changement d'outil (leave) : sort", () => {
    const s = axisSetup();
    s.tool.setSelection([s.a]);
    s.tool.mirrorMode?.(true);
    s.tool.begin(1, [at(298, 140)]);
    s.tool.leave?.("tool");
    expect(s.tool.mirroring?.()).toBe(false);
    expect(s.hud.hidden).toBeGreaterThan(0);
    expect(s.tool.live().overlay?.axis).toBeUndefined();
    s.tool.close(1, "end");
    expect(s.reflected).toEqual([]);
    // mirrorMode(false) sort aussi.
    s.tool.setSelection([s.a]);
    expect(s.tool.mirrorMode?.(true)).toBe(true);
    expect(s.tool.mirrorMode?.(false)).toBe(true);
    expect(s.tool.mirroring?.()).toBe(false);
  });
});

/** OH47 : Sélection avec centre, menu, HUD et rotation autour du centre espionnés. */
function setupCenter(pointer: "touch" | "mouse" | "pen" = "touch", grid = false) {
  const doc = realCore.blank();
  const page = doc.pageIds()[0]!;
  if (grid) doc.apply({ type: "SetGrid", page, grid: { visible: true, snap: true, above: false, levels: [{ kind: "squares", spacingX: 40, spacingY: 40, originX: 0, originY: 0, color: "#000000", line: "solid", lineWidth: 1, snap: true, visible: true }] } as never });
  let shift = false;
  let keep = false;
  const runs: Command[] = [];
  const turns: Array<[string[], number, [number, number], boolean]> = [];
  const menus: Array<{ x: number; y: number; ids: string[]; size: number | undefined; items: readonly CellMenuItem[] }> = [];
  const huds: TraceHudState[] = [];
  let hides = 0;
  const ctx: ToolContext = {
    doc,
    page: () => page,
    camera: () => ({ zoom: 1, tx: 0, ty: 0 }),
    run: (cmd) => { runs.push(cmd); try { return doc.apply(cmd); } catch { return null; } },
    shift: () => shift,
    pointerType: () => pointer,
    requestFrame: () => {},
    stateChanged: () => {},
    keepOriginal: () => keep,
    rotateAbout: (ids, deg, c, k) => { turns.push([[...ids], deg, [c[0], c[1]], k]); return true; },
  };
  const menu: CellMenu = { open: (x, y, items, o) => { menus.push({ x, y, ids: items.map((i) => i.id), size: o?.size, items }); }, close: () => {} };
  const hud: TraceHud = { show: (s) => { huds.push(s); }, hide: () => { hides++; } };
  const tool = createSelectTool(ctx, undefined, hud, menu);
  const rect = (x0: number, y0: number, x1: number, y1: number): string =>
    doc.apply({ type: "AddShape", page, shape: "rect", x0, y0, x1, y1, style: { color: "#000000", width: 4 }, fill: null }).ids[0] ?? "";
  return { doc, page, tool, runs, turns, menus, huds, rect, hides: () => hides, setShift: (v: boolean) => { shift = v; }, setKeep: (v: boolean) => { keep = v; } };
}
const k = (key: string, mods: Partial<KeyLike> = {}): KeyLike => ({ key, ctrlKey: false, metaKey: false, shiftKey: false, altKey: false, isComposing: false, target: null, ...mods });

describe("OH47 centre de rotation (#20 à #23)", () => {
  afterEach(() => { vi.useRealTimers(); });
  it("OH47 centre : appui long au doigt sur la page vide : menu de 48 px au point, sélection d'avant rendue ; l'entrée pose le centre aimanté", () => {
    vi.useFakeTimers();
    const s = setupCenter("touch", true);
    const a = s.rect(100, 100, 200, 200);
    s.tool.setSelection([a]);
    s.tool.begin(1, [at(415, 305)]);
    vi.advanceTimersByTime(HOLD_MS);
    expect(s.menus).toHaveLength(1);
    expect(s.menus[0]).toMatchObject({ x: 415, y: 305, ids: ["rotation-center"], size: 48 });
    expect(s.menus[0]!.items[0]!.label).toBe("Centre de rotation");
    expect(s.tool.selection()).toEqual([a]);
    s.tool.close(1, "end");
    expect(s.tool.selection()).toEqual([a]);
    s.menus[0]!.items[0]!.run();
    expect(s.tool.center?.()).toEqual({ page: s.page, x: 400, y: 320 });
    expect(s.runs).toEqual([]);
  });
  // OT73 (26/12/2026) renverse en partie OH47 (« vidage immédiat ») : au doigt, la sélection se vide au premier mouvement.
  it("OH47 centre : dès que le doigt bouge : sélection vide et bande montrée pendant tout l'appui, rendue au menu seulement ; Maj : aucun menu", () => {
    vi.useFakeTimers();
    const s = setupCenter("touch");
    const a = s.rect(100, 100, 200, 200);
    s.tool.setSelection([a]);
    s.tool.begin(1, [at(415, 305)]);
    s.tool.extend(1, [at(418, 307)], []);
    vi.advanceTimersByTime(HOLD_MS - 1);
    expect(s.menus).toHaveLength(0);
    expect(s.tool.selection()).toEqual([]);
    expect(s.tool.live().overlay?.band).toEqual({ x0: 415, y0: 305, x1: 418, y1: 307 });
    expect(s.tool.live().overlay?.frame ?? null).toBeNull();
    vi.advanceTimersByTime(1);
    expect(s.menus).toHaveLength(1);
    expect(s.tool.selection()).toEqual([a]);
    expect(s.tool.live().overlay?.band ?? null).toBeNull();
    s.tool.close(1, "end");
    expect(s.tool.selection()).toEqual([a]);
    s.setShift(true);
    s.tool.begin(2, [at(415, 305)]);
    vi.advanceTimersByTime(HOLD_MS);
    s.tool.close(2, "end");
    expect(s.menus).toHaveLength(1);
    expect(s.tool.selection()).toEqual([a]);
  });
  it("OH47 centre : stylet : même menu ; souris : aucun menu, bande d'aujourd'hui", () => {
    vi.useFakeTimers();
    const pen = setupCenter("pen");
    pen.tool.begin(1, [at(415, 305)]);
    vi.advanceTimersByTime(HOLD_MS);
    expect(pen.menus).toHaveLength(1);
    const mouse = setupCenter("mouse");
    mouse.tool.begin(1, [at(415, 305)]);
    vi.advanceTimersByTime(HOLD_MS);
    expect(mouse.menus).toHaveLength(0);
  });
  it("OH47 centre : glisser au-delà de HOLD_SLOP : bande d'aujourd'hui, aucun menu ; toucher bref : sélection vidée, aucun menu", () => {
    vi.useFakeTimers();
    const s = setupCenter("touch");
    const a = s.rect(100, 100, 200, 200);
    s.tool.setSelection([a]);
    s.tool.begin(1, [at(80, 80)]);
    s.tool.extend(1, [at(250, 250)], []);
    vi.advanceTimersByTime(HOLD_MS);
    s.tool.close(1, "end");
    expect(s.menus).toHaveLength(0);
    expect(s.tool.selection()).toEqual([a]);
    s.tool.begin(2, [at(415, 305)]);
    s.tool.close(2, "end");
    vi.advanceTimersByTime(HOLD_MS);
    expect(s.menus).toHaveLength(0);
    expect(s.tool.selection()).toEqual([]);
  });
  it("OH47 centre : centerMode : faux sans sélection ; ouvert au centre de la sélection (nœud voisin) ; flèche : une case ; Entrée pose et ferme", () => {
    const s = setupCenter("touch", true);
    expect(s.tool.centerMode?.(true)).toBe(false);
    const a = s.rect(100, 100, 200, 200);
    s.tool.setSelection([a]);
    expect(s.tool.centerMode?.(true)).toBe(true);
    expect(s.tool.centering?.()).toBe(true);
    expect(s.tool.center?.()).toEqual({ page: s.page, x: 160, y: 160 });
    expect(s.tool.centerKey?.(k("ArrowRight"))).toBe(true);
    expect(s.tool.center?.()).toEqual({ page: s.page, x: 200, y: 160 });
    expect(s.tool.centerKey?.(k("Enter"))).toBe(true);
    expect(s.tool.centering?.()).toBe(false);
    expect(s.tool.center?.()).toEqual({ page: s.page, x: 200, y: 160 });
    expect(s.tool.centerKey?.(k("ArrowRight"))).toBe(false);
  });
  it("OH47 centre : rouvert, il repart du centre posé ; Échap retire le centre et ferme ; centerMode(false) ferme et garde", () => {
    const s = setupCenter("touch", true);
    const a = s.rect(100, 100, 200, 200);
    s.tool.setSelection([a]);
    s.tool.setCenter?.({ page: s.page, x: 400, y: 320 });
    s.tool.centerMode?.(true);
    expect(s.tool.center?.()).toEqual({ page: s.page, x: 400, y: 320 });
    expect(s.tool.centerMode?.(false)).toBe(true);
    expect(s.tool.center?.()).toEqual({ page: s.page, x: 400, y: 320 });
    expect(s.tool.centerMode?.(false)).toBe(false);
    s.tool.centerMode?.(true);
    expect(s.tool.centerKey?.(k("Escape"))).toBe(true);
    expect(s.tool.center?.()).toBeNull();
    expect(s.tool.centering?.()).toBe(false);
  });
  it("OH47 centre : sans grille, une flèche avance de FREE_STEP (10)", () => {
    const s = setupCenter("touch");
    const a = s.rect(100, 100, 200, 200);
    s.tool.setSelection([a]);
    s.tool.centerMode?.(true);
    const c0 = s.tool.center?.()!;
    s.tool.centerKey?.(k("ArrowDown"));
    expect(s.tool.center?.()).toEqual({ page: s.page, x: c0.x, y: c0.y + 10 });
  });
  it("OH47 centre : la marque se glisse au doigt (aimantée), sans rien écrire ; appui long sur elle : « Retirer le centre »", () => {
    vi.useFakeTimers();
    const s = setupCenter("touch", true);
    s.tool.setCenter?.({ page: s.page, x: 400, y: 320 });
    s.tool.begin(1, [at(405, 318)]);
    s.tool.extend(1, [at(482, 318)], []);
    s.tool.close(1, "end");
    expect(s.tool.center?.()).toEqual({ page: s.page, x: 480, y: 320 });
    expect(s.runs).toEqual([]);
    s.tool.begin(2, [at(482, 322)]);
    vi.advanceTimersByTime(HOLD_MS);
    expect(s.menus.at(-1)).toMatchObject({ ids: ["remove-center"], size: 48 });
    expect(s.menus.at(-1)!.items[0]!.label).toBe("Retirer le centre");
    s.tool.close(2, "end");
    s.menus.at(-1)!.items[0]!.run();
    expect(s.tool.center?.()).toBeNull();
  });
  it("OH47 centre : calque : center sur la page montrée, active en mode centre", () => {
    const s = setupCenter("touch", true);
    const a = s.rect(100, 100, 200, 200);
    s.tool.setSelection([a]);
    s.tool.setCenter?.({ page: s.page, x: 400, y: 320 });
    expect(s.tool.live().overlay?.center).toEqual({ x: 400, y: 320, active: false });
    s.tool.centerMode?.(true);
    expect(s.tool.live().overlay?.center).toEqual({ x: 400, y: 320, active: true });
  });
  // Review Focus 1 (cadrage #20, S4 « changer de page : la marque disparaît »).
  it("OH47 centre : autre page ignorée, leave(\"page\") retire, leave(\"tool\") garde", () => {
    const s = setupCenter("touch");
    s.tool.setCenter?.({ page: "autre-page", x: 10, y: 10 });
    expect(s.tool.center?.()).toBeNull();
    expect(s.tool.live().overlay?.center).toBeUndefined();
    s.tool.setCenter?.({ page: s.page, x: 10, y: 10 });
    s.tool.leave?.("tool");
    expect(s.tool.center?.()).toEqual({ page: s.page, x: 10, y: 10 });
    s.tool.leave?.("page");
    expect(s.tool.center?.()).toBeNull();
  });
});

// Patron interdit (T7, concepteur-critique) : l'aperçu `planRotate` / `rotationOf` tourne autour du centre des boîtes,
// quel que soit le pivot, et masque les fantômes ; avec un centre posé, l'aperçu suit `planRotateAbout` (il est l'écrit),
// l'écriture passe par `rotateAbout` seule (une étape), et « garder » ne masque rien (comme le glisser d'une copie).
describe("OH47 rotation autour du centre (#14 à #16, #24 à #27)", () => {
  // Aides du bloc OG33 (portée locale là-bas) : point tourné autour de (cx, cy), centre d'un cadre.
  const turned = (cx: number, cy: number, [x, y]: [number, number], deg: number): [number, number] => {
    const r = (deg * Math.PI) / 180;
    return [cx + (x - cx) * Math.cos(r) - (y - cy) * Math.sin(r), cy + (x - cx) * Math.sin(r) + (y - cy) * Math.cos(r)];
  };
  const centre = (f: { x0: number; y0: number; x1: number; y1: number }): [number, number] => [(f.x0 + f.x1) / 2, (f.y0 + f.y1) / 2];
  afterEach(() => { vi.useRealTimers(); });
  it("OH47 rotation : poignée avec centre (Maj, 90°) : aperçu = planRotateAbout, rotateAbout au relâché, aucune Rotate", () => {
    const s = setupCenter("mouse");
    const a = s.rect(100, 100, 200, 200);
    s.tool.setSelection([a]);
    s.tool.setCenter?.({ page: s.page, x: 400, y: 150 });
    const h = rotateHandlePoint(s.doc.bounds([a])!, 1);
    s.setShift(true);
    s.tool.begin(1, [at(h[0], h[1])]);
    const p = turned(400, 150, h, 88);
    s.tool.extend(1, [at(p[0], p[1])], []);
    const live = s.tool.live();
    expect(live.overlay?.ghosts).toEqual([{ id: a, matrix: rotationMatrix(400, 150, 90) }]);
    expect([...live.hidden]).toEqual([a]);
    s.tool.close(1, "end");
    expect(s.turns).toEqual([[[a], 90, [400, 150], false]]);
    expect(s.runs).toEqual([]);
  });
  // C1 : `rotateAbout` prend ses membres de `mirrorMembers` (un remplissage y est « matrix », il tourne) ; l'aperçu le
  // lisait par `reachOfKind`, qui l'écarte : le remplissage tournait à l'écrit sans fantôme.
  it("C1 rotation : poignée avec centre : un remplissage choisi a son fantôme tourné, comme à l'écrit", () => {
    const s = setupCenter("mouse");
    const a = s.rect(100, 100, 200, 200);
    const f = s.doc.apply({ type: "Fill", page: s.page, target: { kind: "cells", id: null, rings: [[300, 100, 360, 100, 360, 160, 300, 160]] }, color: "#dc2626" }).ids[0] ?? "";
    expect(s.doc.element(f)?.kind).toBe("fill");
    s.tool.setSelection([a, f]);
    s.tool.setCenter?.({ page: s.page, x: 400, y: 150 });
    const h = rotateHandlePoint(s.doc.bounds([a, f])!, 1);
    s.setShift(true);
    s.tool.begin(1, [at(h[0], h[1])]);
    const p = turned(400, 150, h, 88);
    s.tool.extend(1, [at(p[0], p[1])], []);
    const ghosts = s.tool.live().overlay?.ghosts ?? [];
    expect(ghosts).toHaveLength(2);
    expect(ghosts).toContainEqual({ id: f, matrix: rotationMatrix(400, 150, 90) });
    s.tool.close(1, "end");
    expect(s.turns).toEqual([[[a, f], 90, [400, 150], false]]);
  });
  it("OH47 rotation : cadre de l'aperçu tourné autour du centre posé, pas autour de celui des boîtes", () => {
    const s = setupCenter("mouse");
    const a = s.rect(100, 100, 200, 200);
    s.tool.setSelection([a]);
    s.tool.setCenter?.({ page: s.page, x: 400, y: 150 });
    const b = s.doc.bounds([a])!;
    const h = rotateHandlePoint(b, 1);
    s.setShift(true);
    s.tool.begin(1, [at(h[0], h[1])]);
    const p = turned(400, 150, h, 88);
    s.tool.extend(1, [at(p[0], p[1])], []);
    expect(s.tool.live().overlay?.frame).toEqual(transformBounds(rotationMatrix(400, 150, 90), b));
    s.tool.close(1, "cancel");
    expect(s.turns).toEqual([]);
    expect(s.runs).toEqual([]);
  });
  it("OH47 rotation : garder la figure : l'original reste peint pendant le geste, rotateAbout(…, true)", () => {
    const s = setupCenter("mouse");
    const a = s.rect(100, 100, 200, 200);
    s.tool.setSelection([a]);
    s.tool.setCenter?.({ page: s.page, x: 400, y: 150 });
    s.setKeep(true);
    const h = rotateHandlePoint(s.doc.bounds([a])!, 1);
    s.setShift(true);
    s.tool.begin(1, [at(h[0], h[1])]);
    const p = turned(400, 150, h, 88);
    s.tool.extend(1, [at(p[0], p[1])], []);
    expect(s.tool.live().hidden.size).toBe(0);
    expect(s.tool.live().overlay?.ghosts).toHaveLength(1);
    s.tool.close(1, "end");
    expect(s.turns).toEqual([[[a], 90, [400, 150], true]]);
    expect(s.runs).toEqual([]);
  });
  it("OH47 rotation : centre d'une autre page : rotation d'aujourd'hui (Rotate), garder ignoré", () => {
    const s = setupCenter("mouse");
    const a = s.rect(100, 100, 200, 200);
    s.tool.setSelection([a]);
    s.tool.setCenter?.({ page: "autre-page", x: 400, y: 150 });
    s.setKeep(true);
    const f = s.doc.bounds([a])!;
    const h = rotateHandlePoint(f, 1);
    const c = centre(f);
    s.setShift(true);
    gesture(s.tool, [h, turned(c[0], c[1], h, 37)]);
    expect(s.turns).toEqual([]);
    expect((s.runs[0] as { type: string; angle: number }).type).toBe("Rotate");
    expect((s.runs[0] as { angle: number }).angle).toBeCloseTo(30, 6);
  });
  it("OH47 rotation : bulle de l'angle total au-dessus du doigt (48 px), suit le glisser, cachée au relâché", () => {
    const s = setupCenter("touch");
    const a = s.rect(100, 100, 200, 200);
    s.tool.setSelection([a]);
    const f = s.doc.bounds([a])!;
    const h = rotateHandlePoint(f, 1);
    const c = centre(f);
    s.setShift(true);
    s.tool.begin(1, [at(h[0], h[1])]);
    const p1 = turned(c[0], c[1], h, 37);
    s.tool.extend(1, [at(p1[0], p1[1])], []);
    expect(s.huds.at(-1)?.bubble).toEqual({ text: "30°", at: [p1[0], p1[1]], gap: 48 });
    const p2 = turned(c[0], c[1], h, 50);
    s.tool.extend(1, [at(p2[0], p2[1])], []);
    expect(s.huds.at(-1)?.bubble?.text).toBe("45°");
    const before = s.hides();
    s.tool.close(1, "end");
    expect(s.hides()).toBeGreaterThan(before);
  });
  // Review Focus 3 (cadrage #14, S2) : jamais « −30° » ni « 360° ».
  it("OH47 rotation : bulle ramenée à 0-359°", () => {
    const s = setupCenter("mouse");
    const a = s.rect(100, 100, 200, 200);
    s.tool.setSelection([a]);
    const f = s.doc.bounds([a])!;
    const h = rotateHandlePoint(f, 1);
    const c = centre(f);
    s.setShift(true);
    s.tool.begin(1, [at(h[0], h[1])]);
    const p = turned(c[0], c[1], h, -37);
    s.tool.extend(1, [at(p[0], p[1])], []);
    expect(s.huds.at(-1)?.bubble?.text).toBe("330°");
    expect(s.huds.at(-1)?.bubble?.gap).toBe(16);
    s.tool.close(1, "cancel");
    s.doc.apply({ type: "Rotate", ids: [a], angle: 359.6 });
    s.tool.showAngle?.();
    expect(s.huds.at(-1)?.bubble?.text).toBe("0°");
  });
  it("OH47 rotation : showAngle : angle de l'élément au-dessus du cadre (16 px), caché 1 500 ms après le dernier appel", () => {
    vi.useFakeTimers();
    const s = setupCenter("mouse");
    const a = s.rect(100, 100, 200, 200);
    s.doc.apply({ type: "Rotate", ids: [a], angle: 75 });
    s.tool.setSelection([a]);
    s.tool.showAngle?.();
    const b = s.doc.bounds([a])!;
    expect(s.huds.at(-1)?.bubble).toEqual({ text: "75°", at: [(b.x0 + b.x1) / 2, b.y0], gap: 16 });
    const h0 = s.hides();
    vi.advanceTimersByTime(BUBBLE_KEY_MS - 1);
    s.tool.showAngle?.();
    vi.advanceTimersByTime(BUBBLE_KEY_MS - 1);
    expect(s.hides()).toBe(h0);
    vi.advanceTimersByTime(1);
    expect(s.hides()).toBe(h0 + 1);
  });
});

/** OI68 (T5) : document vu par la sélection (`frameAwareDoc`), cadres posés par `addFrame`, `createFrameDrop` en 5e paramètre. */
function frameSetup(pointer?: string, cellDrop?: CellDrop) {
  const base = realCore.blank();
  const page = base.pageIds()[0] ?? "";
  const template = frameTemplateFor(realCore);
  const doc = frameAwareDoc(base, () => ({ zoom: 1, touch: pointer === "touch" }));
  const runs: Command[] = [];
  const dups: unknown[][] = [];
  const notices: string[] = [];
  const texts: string[] = [];
  const ctx: ToolContext = {
    doc,
    page: () => page,
    camera: () => ({ zoom: 1, tx: 0, ty: 0 }),
    run: (cmd) => {
      runs.push(cmd);
      return doc.apply(cmd);
    },
    editText: (id) => void texts.push(id),
    shift: () => false,
    alt: () => false,
    ...(pointer !== undefined ? { pointerType: () => pointer } : {}),
    requestFrame: () => {},
    notice: (m: string) => void notices.push(m),
    duplicate: (ids, dx, dy, strip) => {
      dups.push([[...ids], dx, dy, strip]);
      return true;
    },
  };
  const tool = createSelectTool(ctx, cellDrop, undefined, undefined, createFrameDrop(ctx));
  const frame = (shape: FrameShape, r: Bounds): string => addFrame(base, template, page, shape, r, { steps: 0 }).id;
  const rect = (x0: number, y0: number, x1: number, y1: number): string =>
    doc.apply({ type: "AddShape", page, shape: "rect", x0, y0, x1, y1, style: { color: "#000000", width: 4 }, fill: null }).ids[0] ?? "";
  return { doc, page, tool, runs, dups, notices, texts, frame, rect };
}

describe("OI68 Sélection et cadres (D8, D9, D5)", () => {
  it("OI68 double toucher sur le nom d'un cadre : editText, aucun déplacement ; un seul appui : rien", () => {
    const { tool, runs, texts, frame } = frameSetup("touch");
    const f = frame("free", { x0: 100, y0: 100, x1: 500, y1: 400 });
    tool.begin(1, [atT(150, 90, 0)]);
    tool.close(1, "end");
    expect(tool.selection()).toEqual([f]);
    expect(texts).toEqual([]);
    tool.begin(2, [atT(152, 91, 200)]);
    tool.close(2, "end");
    expect(texts).toEqual([f]);
    expect(runs.filter((r) => r.type === "Transform")).toEqual([]);
  });

  // Essai navigateur (S1, 2026-12-01) : le second toucher sur le milieu du nom tombait dans la portée de la poignée « n »
  // du cadre choisi (12 px) ; le relâché sans mouvement d'un `resize` ne comptait pas comme un toucher : le nom restait fermé.
  it.each([
    ["seul", false],
    ["avec un membre", true],
  ])("OI68 double toucher sur le nom au-dessus de la poignée du haut, cadre %s : editText, aucune commande", (_, member) => {
    const { tool, runs, texts, frame, rect } = frameSetup("touch");
    const f = frame("free", { x0: 100, y0: 100, x1: 500, y1: 400 });
    if (member) rect(150, 150, 250, 250);
    tool.begin(1, [atT(300, 90, 0)]);
    tool.close(1, "end");
    expect(tool.selection()).toEqual([f]);
    tool.begin(2, [atT(301, 91, 200)]);
    tool.close(2, "end");
    expect(texts).toEqual([f]);
    expect(runs).toEqual([]);
  });

  it("OI68 cadre choisi : la poignée du haut glissée depuis la bande du nom redimensionne toujours", () => {
    const { tool, runs, texts, frame, rect } = frameSetup("touch");
    const f = frame("free", { x0: 100, y0: 100, x1: 500, y1: 400 });
    rect(150, 150, 250, 250);
    tool.begin(1, [atT(300, 90, 0)]);
    tool.close(1, "end");
    expect(tool.selection()).toEqual([f]);
    tool.begin(2, [atT(300, 92, 200)]);
    tool.extend(2, [atT(300, 52, 260)], []);
    tool.close(2, "end");
    expect(texts).toEqual([]);
    expect(runs.some((r) => r.type === "Transform" && r.ids.includes(f) && r.matrix[3] !== 1)).toBe(true);
  });

  it("OI68 glisser un cadre par son nom : une Transform sur cadre + membres, sélection = le cadre seul", () => {
    const { tool, runs, frame, rect } = frameSetup();
    const f = frame("free", { x0: 100, y0: 100, x1: 500, y1: 400 });
    const inside = rect(150, 150, 250, 250);
    const outside = rect(700, 150, 800, 250);
    // Bande du nom, au-dessus du bord haut (D16).
    tool.begin(1, [at(300, 90)]);
    expect(tool.selection()).toEqual([f]);
    tool.extend(1, [at(350, 110)], []);
    const live = tool.live();
    expect([...live.hidden].sort()).toEqual([f, inside].sort());
    expect(live.overlay?.ghosts.map((g) => g.id).sort()).toEqual([f, inside].sort());
    tool.close(1, "end");
    expect(runs).toEqual([{ type: "Transform", ids: [f, inside], matrix: [1, 0, 0, 1, 50, 20] }]);
    expect(runs.some((c) => c.type === "Transform" && c.ids.includes(outside))).toBe(false);
    // D8 : la sélection montrée reste le cadre seul, jamais élargie aux membres.
    expect(tool.selection()).toEqual([f]);
  });

  it("OI68 lâcher sur un autre cadre : aucune commande, notice", () => {
    const { tool, runs, notices, frame, rect } = frameSetup();
    const a = frame("free", { x0: 100, y0: 100, x1: 500, y1: 400 });
    frame("free", { x0: 600, y0: 100, x1: 1000, y1: 400 });
    rect(150, 150, 250, 250);
    tool.begin(1, [at(300, 90)]);
    tool.extend(1, [at(600, 90)], []);
    expect(tool.live().overlay?.clash).toEqual({ x0: 400, y0: 100, x1: 800, y1: 400 });
    tool.close(1, "end");
    expect(runs).toEqual([]);
    expect(notices).toEqual([FRAME_OVERLAP_MESSAGE]);
    expect(tool.selection()).toEqual([a]);
  });

  it("OI68 redimensionner un cadre sur un autre : aucune commande, notice", () => {
    const { tool, runs, notices, frame } = frameSetup();
    const a = frame("free", { x0: 100, y0: 100, x1: 500, y1: 400 });
    frame("free", { x0: 600, y0: 100, x1: 1000, y1: 400 });
    tool.setSelection([a]);
    // Poignée du milieu droit (« e ») tirée de 200 vers la droite.
    tool.begin(1, [at(500, 250)]);
    tool.extend(1, [at(700, 250)], []);
    expect(tool.live().overlay?.clash).not.toBeNull();
    tool.close(1, "end");
    expect(runs).toEqual([]);
    expect(notices).toEqual([FRAME_OVERLAP_MESSAGE]);
  });

  it("OI68 poignée d'un A4 : proportions gardées sans Maj", () => {
    const { tool, runs, frame } = frameSetup();
    const a4 = frame("portrait", { x0: 100, y0: 100, x1: 310, y1: 397 });
    tool.setSelection([a4]);
    // Poignée du coin bas droit, tirée seulement vers la droite : sans proportions, la hauteur ne bougerait pas.
    tool.begin(1, [at(310, 397)]);
    tool.extend(1, [at(415, 397)], []);
    tool.close(1, "end");
    const t = runs.find((c) => c.type === "Transform");
    expect(t?.type).toBe("Transform");
    const m = t?.type === "Transform" ? t.matrix : null;
    expect(m).not.toBeNull();
    expect(m![0]).toBeGreaterThan(1);
    expect(m![3]).toBeCloseTo(m![0], 6);
  });

  it("OI68 rectangle de sélection : un cadre contenu entier est choisi", () => {
    const { tool, frame } = frameSetup();
    const f = frame("free", { x0: 100, y0: 100, x1: 500, y1: 400 });
    const g = frame("free", { x0: 600, y0: 100, x1: 1000, y1: 400 });
    gesture(tool, [[50, 50], [550, 450]]);
    expect(tool.selection()).toContain(f);
    expect(tool.selection()).not.toContain(g);
  });

  it("OI68 glisser une copie d'un cadre (appui long) : la copie emporte cadre + membres", () => {
    vi.useFakeTimers();
    try {
      const { tool, dups, runs, frame, rect } = frameSetup("touch");
      const f = frame("free", { x0: 100, y0: 100, x1: 500, y1: 400 });
      const inside = rect(150, 150, 250, 250);
      tool.begin(1, [at(300, 90)]);
      vi.advanceTimersByTime(HOLD_MS + 10);
      tool.extend(1, [at(300, 590)], []);
      tool.close(1, "end");
      expect(runs).toEqual([]);
      expect(dups).toEqual([[[f, inside], 0, 500, true]]);
      expect(tool.selection()).toEqual([f]);
    } finally {
      vi.useRealTimers();
    }
  });

  it("OI68 composé avec cellDrop.expand : tableau membre à cheval, objet lié dehors, emportés ensemble", () => {
    // Faux `cellDrop` : `expand` ajoute l'objet lié quand son tableau est dans la liste (patron `cell-drop.ts:expand`).
    let table = "";
    let linked = "";
    const cellDrop: CellDrop = {
      expand: (ids) => (ids.includes(table) && !ids.includes(linked) ? [...ids, linked] : [...ids]),
      target: () => null,
      drop: () => null,
      place: () => null,
      run: () => null,
    };
    const { tool, runs, frame, rect } = frameSetup(undefined, cellDrop);
    const f = frame("free", { x0: 100, y0: 100, x1: 500, y1: 400 });
    table = rect(300, 150, 650, 250); // centre (475, 200) dans le cadre, bord droit dehors
    linked = rect(560, 300, 640, 360); // centre dehors : pas membre, lié au tableau
    tool.begin(1, [at(300, 90)]);
    tool.extend(1, [at(300, 590)], []);
    tool.close(1, "end");
    const t = runs.find((c) => c.type === "Transform");
    expect(t?.type === "Transform" ? [...t.ids].sort() : null).toEqual([f, table, linked].sort());
    expect(tool.selection()).toEqual([f]);
  });
});

describe("OH49 Sélection : solide choisi seul (cadrage #5)", () => {
  /** `a` : solide (index de la session) ; `b` : relief importé ou autre élément (pas un solide), sans `dragCopy`. */
  function solids() {
    const ids = new Set<string>();
    const s = setup(1, new Set<string>(), undefined, ids);
    const a = s.rect(100, 100, 200, 200);
    const b = s.rect(400, 100, 500, 200);
    ids.add(a);
    return { ...s, a, b };
  }

  it("OH49 poignée Déplacer montrée pour un solide choisi seul sans dragCopy ; absente pour un autre élément sans dragCopy", () => {
    const { tool, a, b } = solids();
    gesture(tool, [[150, 150]]);
    expect(tool.selection()).toEqual([a]);
    expect(tool.live().overlay?.move).toBe(true);
    gesture(tool, [[450, 150]]);
    expect(tool.selection()).toEqual([b]);
    expect(tool.live().overlay?.move).toBe(false);
  });

  it("OH49 poignée Déplacer touchée sur un solide choisi seul : il se déplace (une Transform)", () => {
    const { doc, tool, runs, a } = solids();
    gesture(tool, [[150, 150]]);
    const [hx, hy] = moveHandlePoint(doc.bounds([a])!, 1);
    runs.length = 0;
    expect(tool.pressedSolid?.()).toBeNull();
    gesture(tool, [[hx, hy], [hx + 100, hy]]);
    expect(runs.map((r) => r.type)).toEqual(["Transform"]);
    expect(doc.element(a)?.transform?.[4]).toBe(200);
  });

  it("OH49 pressedSolid : corps du solide seul → son id ; poignée, autre élément, plusieurs éléments → null", () => {
    const { doc, tool, a, b, setShift } = solids();
    tool.begin(1, [at(150, 150)]);
    expect(tool.pressedSolid?.()).toBe(a);
    tool.close(1, "cancel");
    expect(tool.selection()).toEqual([a]);
    const [hx, hy] = moveHandlePoint(doc.bounds([a])!, 1);
    tool.begin(2, [at(hx, hy)]);
    expect(tool.pressedSolid?.()).toBeNull();
    tool.close(2, "cancel");
    tool.begin(3, [at(450, 150)]);
    expect(tool.pressedSolid?.()).toBeNull();
    tool.close(3, "end");
    setShift(true);
    gesture(tool, [[150, 150]]);
    setShift(false);
    expect(tool.selection()).toHaveLength(2);
    tool.begin(4, [at(150, 150)]);
    expect(tool.pressedSolid?.()).toBeNull();
    tool.close(4, "cancel");
    expect(b).not.toBe(a);
  });
});

describe("OS15 (E2-7)", () => {
  it("ligne choisie, appui sur une case ombrée puis glisser : l'aperçu montre le tableau, pas la ligne", () => {
    const s = setup();
    const p = s.doc.pageIds()[0] ?? "";
    const id = s.doc.apply({ type: "AddTable", page: p, x: 100, y: 100, cols: 2, rows: 2, colWidth: 240, rowHeight: 64, color: "#000000", size: 36 }).ids[0] ?? "";
    const v = s.doc.element(id);
    if (v?.kind !== "table") throw new Error("tableau");
    const cell = { row: v.table.rows[0]?.id ?? "", col: v.table.cols[0]?.id ?? "" };
    s.doc.apply({ type: "SetTableShade", id, from: cell, to: cell, shade: "#94a3b8" });
    const line = s.doc.apply({ type: "AddShape", page: p, shape: "line", x0: 700, y0: 400, x1: 900, y1: 400, style: { color: "#000000", width: 4 }, fill: null }).ids[0] ?? "";
    s.tool.setSelection([line]);
    s.tool.begin(1, [at(150, 130)]);
    s.tool.extend(1, [at(151, 130)], []);
    s.tool.live();
    s.tool.extend(1, [at(190, 130)], []);
    const live = s.tool.live();
    expect(s.tool.selection()).toEqual([id]);
    expect(live.overlay?.ghosts.map((g) => g.id)).toEqual([id]);
  });
});

describe("OT73 : ce que le doigt de la Sélection tient, et la sélection rendue à l'abandon", () => {
  it("doigt posé dans le vide : la sélection et son cadre restent jusqu'au premier mouvement ; levé sans bouger : vidée ; souris : vidée tout de suite", () => {
    const s = setup(1, new Set(), "touch");
    const a = s.rect(100, 100, 200, 200);
    s.tool.setSelection([a]);
    s.tool.begin(1, [at(500, 500)]);
    expect(s.tool.selection()).toEqual([a]);
    expect(s.tool.live().overlay?.frame).not.toBeNull();
    expect(s.tool.held?.()).toMatchObject({ kind: "band", moved: false });
    s.tool.extend(1, [at(540, 500)], []);
    expect(s.tool.selection()).toEqual([]);
    expect(s.tool.held?.()).toMatchObject({ kind: "band", moved: true });
    s.tool.close(1, "abort");
    expect(s.tool.selection()).toEqual([a]);
    expect(s.tool.held?.()).toBeNull();
    s.tool.begin(2, [at(500, 500)]);
    s.tool.close(2, "end");
    expect(s.tool.selection()).toEqual([]);
    const m = setup(1, new Set(), "mouse");
    m.tool.setSelection([m.rect(100, 100, 200, 200)]);
    m.tool.begin(1, [at(500, 500)]);
    expect(m.tool.selection()).toEqual([]);
  });
  it("objet tenu : lui, son point d'appui et son déplacement ; abandonné : la sélection d'avant ; une poignée n'est pas un objet", () => {
    const s = setup(1, new Set(), "touch");
    const [a, b] = [s.rect(100, 100, 200, 200), s.rect(400, 100, 500, 200)];
    s.tool.setSelection([a]);
    s.tool.begin(1, [at(400, 150)]);
    s.tool.extend(1, [at(430, 170)], []);
    expect(s.tool.held?.()).toEqual({ kind: "object", moved: true, ids: [b], from: [400, 150], by: [30, 20] });
    s.tool.close(1, "abort");
    expect(s.tool.selection()).toEqual([a]);
    expect(s.runs).toEqual([]);
    s.tool.begin(2, [at(202, 202)]);
    expect(s.tool.held?.()?.kind).toBe("other");
  });
});
