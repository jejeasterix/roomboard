import { describe, expect, it } from "vitest";
import type { Change, Command, CoreDocument } from "../core/api";
import { createWasmCalculator } from "../core/calculator";
import { axesOf, withOrigin } from "../engine/repere";
import { realCore, realWasm } from "../test-support/real-core";
import { curvesOf, type CurveCommand } from "./curve-model";
import { createCurveFollow, EMPTY_CURVE, OUTSIDE_CURVE, removeCurve, setCurveHidden, traceCurve, type CurveBoard } from "./curve-tool";

const calc = createWasmCalculator(realWasm);
const measure = (t: string, size: number) => t.length * size * 0.5;

/** Moteur minimal : un lot = des commandes appliquées dans l'ordre (comme `runAll`), suivi des courbes ensuite. */
function board(): CurveBoard & { doc: CoreDocument; lots: number; selected: readonly string[]; follow: ReturnType<typeof createCurveFollow> } {
  const doc = realCore.blank();
  const page = doc.pageIds()[0]!;
  const follow = createCurveFollow({ doc, calc, measure });
  follow.look(page);
  const b = {
    doc,
    measure,
    lots: 0,
    selected: [] as readonly string[],
    follow,
    engine: {
      state: () => ({ page }),
      runAll(cmds: readonly CurveCommand[]): Change | null {
        b.lots++;
        let created: readonly string[] = [];
        let ids: string[] = [];
        const step = (list: readonly CurveCommand[]) => {
          for (const c of list) {
            const ch = doc.apply(typeof c === "function" ? c(created) : c);
            if (ch.ids.length > 0) created = ch.ids;
            ids = [...ids, ...ch.ids];
          }
        };
        step(cmds);
        step(follow.follow({ pages: [page], ids, removed: [], full: false, version: 0 }));
        return { pages: [page], ids, removed: [], full: false, version: 0 };
      },
      run: (cmd: Command) => b.engine.runAll([cmd]),
      select(ids: readonly string[]) {
        b.selected = ids;
      },
    },
  };
  return b;
}

describe("outil Courbe (OK16, M15)", () => {
  it("page sans repère : « 2x + 1 » pose le repère et la courbe d'un seul lot, la courbe est choisie", () => {
    const b = board();
    const page = b.doc.pageIds()[0]!;
    expect(traceCurve(b, calc, "2x + 1", null)).toBeNull();
    expect(b.lots).toBe(1);
    expect(axesOf(b.doc.page(page)?.grid)).not.toBeNull();
    const [c] = curvesOf(b.doc, page);
    expect(c?.expr).toBe("2x + 1");
    expect([...b.selected].sort()).toEqual([...c!.ids].sort());
  });
  it("messages : vide, faute d'écriture ; nom donné gardé ; modifier garde nom et couleur", () => {
    const b = board();
    const page = b.doc.pageIds()[0]!;
    expect(traceCurve(b, calc, "  ", null)).toBe(EMPTY_CURVE);
    expect(traceCurve(b, calc, "2x +", null)).toBe("Le calcul n'est pas fini : il manque un nombre.");
    expect(traceCurve(b, calc, "z", null)).toBe("Ce signe n'est pas compris : « z ».");
    traceCurve(b, calc, "g(x) = x²", null);
    const g = curvesOf(b.doc, page)[0]!;
    expect(g.name).toBe("g");
    traceCurve(b, calc, "x² − 3", g.label);
    const after = curvesOf(b.doc, page);
    expect(after).toHaveLength(1);
    expect(after[0]).toMatchObject({ name: "g", color: g.color, expr: "x² − 3" });
  });
  it("masquer, effacer", () => {
    const b = board();
    const page = b.doc.pageIds()[0]!;
    traceCurve(b, calc, "x", null);
    setCurveHidden(b, curvesOf(b.doc, page)[0]!, true);
    expect(curvesOf(b.doc, page)[0]!.hidden).toBe(true);
    removeCurve(b, curvesOf(b.doc, page)[0]!);
    expect(curvesOf(b.doc, page)).toEqual([]);
  });
  it("origine déplacée : la courbe est refaite dans le même lot et passe par la nouvelle origine", () => {
    const b = board();
    const page = b.doc.pageIds()[0]!;
    traceCurve(b, calc, "2x", null);
    const grid = b.doc.page(page)!.grid!;
    const a = axesOf(grid)!;
    const lots = b.lots;
    b.engine.runAll([{ type: "SetGrid", page, grid: withOrigin(grid, a.originX - 120, a.originY) }]);
    expect(b.lots).toBe(lots + 1);
    const c = curvesOf(b.doc, page)[0]!;
    const line = c.ids.map((id) => b.doc.element(id)).find((e) => e?.kind === "shape");
    const pts = line?.kind === "shape" ? [line.transform, line.shape] : null;
    expect(pts).not.toBeNull();
    // Le point (origine) est sur la ligne : y = 2x passe par l'origine déplacée.
    expect(b.doc.hitTest(page, a.originX - 120, a.originY, 3)).toBe(line!.id);
  });
});

describe("plusieurs courbes refaites ensemble (OK16, M15)", () => {
  it("origine déplacée avec quatre courbes : aucun refus du cœur, quatre courbes refaites", () => {
    const b = board();
    const page = b.doc.pageIds()[0]!;
    for (const t of ["2x + 1", "x² − 3", "1/x", "√x"]) expect(traceCurve(b, calc, t, null)).toBeNull();
    const grid = b.doc.page(page)!.grid!;
    const a = axesOf(grid)!;
    expect(() => b.engine.runAll([{ type: "SetGrid", page, grid: withOrigin(grid, a.originX + a.spacingX, a.originY) }])).not.toThrow();
    const after = curvesOf(b.doc, page);
    expect(after.map((c) => c.name).sort()).toEqual(["f", "g", "h", "k"]);
  });
});

describe("courbe hors de la page (relecture M15)", () => {
  it("tracer : message clair, rien n'est posé ; suivi : la courbe garde ses lignes", () => {
    const b = board();
    const page = b.doc.pageIds()[0]!;
    expect(traceCurve(b, calc, "x² + 100", null)).toBe(OUTSIDE_CURVE);
    expect(curvesOf(b.doc, page)).toEqual([]);
    traceCurve(b, calc, "3", null);
    const before = curvesOf(b.doc, page)[0]!;
    const grid = b.doc.page(page)!.grid!;
    const a = axesOf(grid)!;
    b.engine.runAll([{ type: "SetGrid", page, grid: withOrigin(grid, a.originX, a.originY + 20 * a.spacingY) }]);
    expect(curvesOf(b.doc, page)[0]!.ids).toEqual(before.ids);
  });
});
