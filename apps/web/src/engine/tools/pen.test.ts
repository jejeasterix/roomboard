import { describe, expect, it } from "vitest";
import type { Command, StrokeBuilderApi, StrokeStyle } from "../../core/api";
import { realCore } from "../../test-support/real-core";
import { DEFAULT_ITEM_STYLE, type InkFade, type ItemStyle } from "../item-style";
import { createFadingInk } from "../fading-ink";
import type { Camera } from "../camera";
import type { CloseReason } from "../input/gesture";
import type { InputSample } from "../input/sampler";
import { createPenTool } from "./pen";
import type { ToolContext } from "./tool";
import type { RunItem } from "../straighten";
import { TRAITS } from "../straighten-traits";

const s = (x: number, y: number, pressure = 0.5): InputSample => ({ x, y, pressure, tiltX: 0, tiltY: 0, t: 0 });
const PEN: StrokeStyle = { color: "#000000", width: 4 };

function setup(cam: Camera = { zoom: 1, tx: 0, ty: 0 }, refuse: boolean | "cell" = false) {
  const doc = realCore.blank();
  const page = doc.pageIds()[0] ?? "";
  const runs: Command[] = [];
  const builders = { created: 0, pushes: 0, freed: 0, aheads: [] as number[][], outlines: [] as number[][], constants: [] as Array<boolean | undefined> };
  const original = doc.newStrokeBuilder.bind(doc);
  doc.newStrokeBuilder = (st: StrokeStyle, constant?: boolean): StrokeBuilderApi => {
    builders.created++;
    builders.constants.push(constant);
    const b = original(st, constant);
    return {
      push: (p, ahead) => {
        builders.pushes++;
        builders.aheads.push(Array.from(ahead ?? []));
        const outline = b.push(p, ahead);
        builders.outlines.push(Array.from(outline));
        return outline;
      },
      finish: () => b.finish(),
      free: () => {
        builders.freed++;
        b.free();
      },
    };
  };
  let style: StrokeStyle & Partial<Pick<ItemStyle, "opacity" | "variability">> = PEN;
  const ctx: ToolContext = {
    doc,
    page: () => page,
    camera: () => cam,
    run: (c) => {
      runs.push(c);
      return refuse === true || (refuse === "cell" && c.type === "CommitStroke" && c.cell !== undefined) ? null : doc.apply(c);
    },
  };
  const tool = createPenTool(ctx, () => style);
  return { doc, page, runs, builders, tool, setStyle: (st: StrokeStyle & Partial<Pick<ItemStyle, "variability">>) => { style = st; } };
}

/** x le plus grand d'un contour (paires x, y). */
const maxX = (outline: readonly number[]): number => Math.max(...outline.filter((_, i) => i % 2 === 0));

function commitOf(runs: Command[]): Extract<Command, { type: "CommitStroke" }> {
  const c = runs[0];
  if (c?.type !== "CommitStroke") throw new Error("CommitStroke attendue");
  return c;
}

describe("createPenTool (D20, D38)", () => {
  it("rien n'est écrit avant le relâché (D38)", () => {
    const { doc, runs, tool } = setup();
    tool.begin(1, [s(10, 10)]);
    tool.extend(1, [s(20, 10), s(30, 10)], []);
    tool.frame();
    expect(runs).toEqual([]);
    expect(doc.version()).toBe(0);
    expect(tool.active()).toBe(true);
    expect(tool.live().strokes).toHaveLength(1);
    expect(tool.live().strokes[0]?.outline.length).toBeGreaterThan(0);
  });

  it("relâché : une CommitStroke en coordonnées monde, triplets x, y, pression", () => {
    const { doc, page, runs, tool } = setup({ zoom: 2, tx: 10, ty: 20 });
    tool.begin(1, [s(30, 60, 0.4)]);
    tool.extend(1, [s(50, 60, 0.6)], []);
    tool.close(1, "end");
    expect(runs).toHaveLength(1);
    const c = commitOf(runs);
    expect(c.page).toBe(page);
    expect(Array.from(c.points)).toEqual([10, 20, 0.4, 20, 20, 0.6].map((v) => Math.fround(v)));
    expect(c.style).toEqual(PEN);
    expect(doc.elementIds(page)).toHaveLength(1);
    expect(tool.active()).toBe(false);
  });

  it("un push du builder par image, seulement s'il y a des points nouveaux", () => {
    const { builders, tool } = setup();
    tool.begin(1, [s(0, 0)]);
    tool.extend(1, [s(5, 0)], []);
    tool.extend(1, [s(9, 0)], []);
    tool.frame();
    tool.frame();
    expect(builders.pushes).toBe(1);
  });

  it("pointercancel (cancel) garde l'encre reçue (D39)", () => {
    const { runs, builders, tool } = setup();
    tool.begin(1, [s(0, 0)]);
    tool.extend(1, [s(5, 0)], []);
    tool.close(1, "cancel");
    expect(commitOf(runs).points.length).toBe(6);
    expect(builders.freed).toBe(1);
  });

  it("abort (second doigt, paume) : rien d'écrit, builder libéré", () => {
    const { doc, runs, builders, tool } = setup();
    tool.begin(1, [s(0, 0)]);
    tool.extend(1, [s(5, 0)], []);
    tool.frame();
    tool.close(1, "abort");
    expect(runs).toEqual([]);
    expect(doc.version()).toBe(0);
    expect([builders.created, builders.freed]).toEqual([1, 1]);
    expect(tool.live().strokes).toHaveLength(0);
  });

  it("points prédits (OF44) : contour du builder prolongé, à la pression du dernier point reçu, sans queue à part", () => {
    const { builders, tool } = setup();
    tool.begin(1, [s(0, 0, 0.3)]);
    tool.extend(1, [s(10, 0, 0.3)], [s(14, 0, 0.9), s(18, 0, 0.9)]);
    tool.frame();
    expect(builders.aheads).toEqual([[14, 0, 0.3, 18, 0, 0.3].map((v) => Math.fround(v))]);
    // Contour rendu = celui que rend le builder avec les points prédits ; il va jusqu'au dernier prédit (x = 18).
    const view = tool.live().strokes[0];
    const outline = Array.from(view?.outline ?? []);
    expect(outline).toEqual(builders.outlines.at(-1));
    expect(maxX(outline)).toBeGreaterThanOrEqual(18);
    expect(view && "predicted" in view).toBe(false);
  });

  it("points prédits retirés sur la première image sans point nouveau, puis plus aucun push", () => {
    const { builders, tool } = setup();
    tool.begin(1, [s(0, 0)]);
    tool.extend(1, [s(10, 0)], [s(14, 0), s(18, 0)]);
    tool.frame();
    tool.frame();
    // Contour recalculé sans les prédits : celui du dernier push, qui s'arrête avant le premier prédit (x = 14).
    const outline = Array.from(tool.live().strokes[0]?.outline ?? []);
    expect(outline).toEqual(builders.outlines.at(-1));
    expect(maxX(outline)).toBeGreaterThanOrEqual(10);
    expect(maxX(outline)).toBeLessThan(14);
    expect(builders.aheads).toEqual([[14, 0, 0.5, 18, 0, 0.5], []]);
    tool.frame();
    expect(builders.pushes).toBe(2);
  });

  it("le relâché n'enregistre aucun point prédit", () => {
    const { runs, tool } = setup();
    tool.begin(1, [s(0, 0)]);
    tool.extend(1, [s(10, 0)], [s(14, 0), s(18, 0)]);
    tool.frame();
    tool.close(1, "end");
    expect(Array.from(commitOf(runs).points)).toEqual([0, 0, 0.5, 10, 0, 0.5]);
  });

  it("échantillon non fini ignoré : aucune erreur « points invalides »", () => {
    const { doc, page, runs, tool } = setup();
    tool.begin(1, [s(0, 0)]);
    tool.extend(1, [s(Number.NaN, 5), s(10, Number.POSITIVE_INFINITY), s(10, 10)], []);
    tool.close(1, "end");
    const c = commitOf(runs);
    expect(c.points.length).toBe(6);
    expect(c.points.every((v) => Number.isFinite(v))).toBe(true);
    expect(doc.elementIds(page)).toHaveLength(1);
  });

  it("stylet qui ne rend que 0 ou 0,5 : pression constante 0,5 (D8)", () => {
    const { runs, tool } = setup();
    tool.begin(1, [s(0, 0, 0)]);
    tool.extend(1, [s(5, 0, 0), s(9, 0, 0.5)], []);
    tool.close(1, "end");
    const c = commitOf(runs);
    expect([c.points[2], c.points[5], c.points[8]]).toEqual([0.5, 0.5, 0.5]);
  });

  it("deux pointeurs : deux traits indépendants ; le style est figé au début du geste", () => {
    const { runs, tool, setStyle } = setup();
    tool.begin(1, [s(0, 0)]);
    setStyle({ color: "#dc2626", width: 8 });
    tool.begin(2, [s(100, 100)]);
    tool.extend(1, [s(5, 0)], []);
    tool.extend(2, [s(105, 100)], []);
    tool.frame();
    expect(tool.live().strokes).toHaveLength(2);
    tool.close(2, "end");
    tool.close(1, "end");
    expect(runs.map((c) => (c.type === "CommitStroke" ? c.style.color : c.type))).toEqual(["#dc2626", "#000000"]);
  });

  it("écriture refusée par le cœur (run rend null) : aucune exception, geste fermé", () => {
    const { tool } = setup(undefined, true);
    tool.begin(1, [s(0, 0)]);
    expect(() => tool.close(1, "end")).not.toThrow();
    expect(tool.active()).toBe(false);
  });
});

describe("createPenTool — grille (C9)", () => {
  it("grille aimantée sur la page : le tracé garde ses points bruts (C9, S3)", () => {
    const { doc, page, runs, tool } = setup();
    doc.apply({
      type: "SetGrid",
      page,
      grid: { visible: true, snap: true, above: false, levels: [{ kind: "squares", spacingX: 40, spacingY: 40, originX: 0, originY: 0, color: "#cccccc", line: "solid", lineWidth: 1, snap: true, visible: true }] },
    });
    tool.begin(1, [s(13, 17)]);
    tool.extend(1, [s(53, 21), s(118, 97)], []);
    tool.frame();
    tool.close(1, "end");
    expect(Array.from(commitOf(runs).points)).toEqual([13, 17, 0.5, 53, 21, 0.5, 118, 97, 0.5].map((v) => Math.fround(v)));
  });
});

describe("outil Stylo : transparence (OG11 T9b)", () => {
  it("CommitStroke porte look.opacity du style courant ; 100 : pas de look", () => {
    for (const [opacity, look] of [[40, { opacity: 40 }], [100, undefined]] as const) {
      const { runs, tool, setStyle } = setup();
      setStyle({ ...PEN, opacity } as StrokeStyle);
      tool.begin(1, [s(10, 10)]);
      tool.extend(1, [s(20, 10)], []);
      tool.close(1, "end");
      expect(commitOf(runs).look).toEqual(look);
    }
  });

  it("Constante : CommitStroke porte variability et le builder est constant", () => {
    const { runs, builders, tool, setStyle } = setup();
    setStyle({ ...PEN, variability: "constant" });
    tool.begin(1, [s(10, 10)]);
    tool.extend(1, [s(20, 10)], []);
    tool.close(1, "end");
    expect(builders.constants).toEqual([true]);
    expect(commitOf(runs).look?.variability).toBe("constant");
  });

  it("Variable : builder non constant, aucun variability écrit", () => {
    const { runs, builders, tool } = setup();
    tool.begin(1, [s(10, 10)]);
    tool.extend(1, [s(20, 10)], []);
    tool.close(1, "end");
    expect(builders.constants).toEqual([false]);
    expect(commitOf(runs).look?.variability).toBeUndefined();
  });
});

describe("outil Stylo : trait lié à sa case (T8)", () => {
  const drag = (t: ReturnType<typeof setup>["tool"], x1: number, y1: number): void => {
    t.begin(1, [s(20, 90)]);
    t.extend(1, [s(100, 100), s(x1, y1)], []);
    t.close(1, "end");
  };
  it("D10 : un trait écrit dans la case (1, 0) porte `cell` ; un trait sur deux cases n'en porte pas", () => {
    const { doc, page, runs, tool } = setup();
    const id = doc.apply({ type: "AddTable", page, x: 0, y: 0, cols: 3, rows: 3, colWidth: 240, rowHeight: 64, color: "#000000", size: 36 }).ids[0] ?? "";
    const v = doc.element(id);
    if (v?.kind !== "table") throw new Error("tableau");
    drag(tool, 180, 95);
    const first = runs.at(-1);
    expect(first?.type === "CommitStroke" ? first.cell : "autre").toEqual([id, v.table.rows[1]?.id, v.table.cols[0]?.id]);
    drag(tool, 300, 95);
    const second = runs.at(-1);
    expect(second?.type === "CommitStroke" && "cell" in second).toBe(false);
  });
  it("D10 : si le cœur refuse le lien de case, le trait est commité sans lien (jamais perdu)", () => {
    const { doc, page, runs, tool } = setup({ zoom: 1, tx: 0, ty: 0 }, "cell");
    doc.apply({ type: "AddTable", page, x: 0, y: 0, cols: 3, rows: 3, colWidth: 240, rowHeight: 64, color: "#000000", size: 36 });
    drag(tool, 180, 95);
    expect(runs).toHaveLength(2);
    expect(runs[0]).toHaveProperty("cell");
    expect(runs[1]?.type).toBe("CommitStroke");
    expect(runs[1]).not.toHaveProperty("cell");
    expect(doc.elementIdsOfKind(page, "stroke")).toHaveLength(1);
  });
  it("D10 : hors de tout tableau, la commande reste sans `cell`", () => {
    const { runs, tool } = setup();
    drag(tool, 180, 95);
    expect(runs.at(-1)).not.toHaveProperty("cell");
  });
});

describe("OH12 : stylo éphémère (module d'effacement, DA-3)", () => {
  /** Même contexte et même faux `newStrokeBuilder` que `setup`, avec le module d'effacement en option. */
  function fadingPen(withFading: boolean, inkFade: InkFade) {
    const doc = realCore.blank();
    const page = doc.pageIds()[0] ?? "";
    const runs: Command[] = [];
    let freed = 0;
    const original = doc.newStrokeBuilder.bind(doc);
    doc.newStrokeBuilder = (st: StrokeStyle, constant?: boolean): StrokeBuilderApi => {
      const b = original(st, constant);
      return {
        push: (p, ahead) => b.push(p, ahead),
        finish: () => b.finish(),
        free: () => {
          freed++;
          b.free();
        },
      };
    };
    const fading = createFadingInk();
    const ctx: ToolContext = {
      doc,
      page: () => page,
      camera: () => ({ zoom: 1, tx: 0, ty: 0 }),
      run: (c) => {
        runs.push(c);
        return doc.apply(c);
      },
      ...(withFading ? { fading, now: () => 0 } : {}),
    };
    const tool = createPenTool(ctx, () => ({ ...DEFAULT_ITEM_STYLE, inkFade }));
    const draw = (predicted: InputSample[] = []): void => {
      tool.begin(1, [s(10, 10)]);
      tool.extend(1, [s(20, 10), s(30, 12), s(40, 15), s(50, 20)], predicted);
      tool.close(1, "end");
    };
    return { doc, runs, fading, tool, draw, freed: () => freed };
  }

  function styledPen(start: Partial<typeof DEFAULT_ITEM_STYLE>) {
    const doc = realCore.blank();
    const page = doc.pageIds()[0] ?? "";
    const runs: Command[] = [];
    const fading = createFadingInk();
    const ctx: ToolContext = {
      doc,
      page: () => page,
      camera: () => ({ zoom: 1, tx: 0, ty: 0 }),
      run: (c) => {
        runs.push(c);
        return doc.apply(c);
      },
      fading,
      now: () => 0,
    };
    let cur: typeof DEFAULT_ITEM_STYLE = { ...DEFAULT_ITEM_STYLE, color: "#000000", ...start };
    const tool = createPenTool(ctx, () => cur);
    const stroke = (during: Partial<typeof DEFAULT_ITEM_STYLE>): void => {
      tool.begin(1, [s(10, 10)]);
      tool.extend(1, [s(20, 10), s(30, 12), s(40, 15)], []);
      cur = { ...cur, ...during };
      tool.close(1, "end");
    };
    return { runs, fading, stroke };
  }
  it("T9 (M2, #5) : l'encre éphémère garde l'opacité du trait ; inkFade lu au début du trait", () => {
    const { runs, fading, stroke } = styledPen({ opacity: 50, inkFade: "3" });
    stroke({ inkFade: "off" });
    expect(runs.filter((c) => c.type === "CommitStroke")).toHaveLength(0);
    const views = fading.live(0, 1);
    expect(views).toHaveLength(1);
    expect(views[0]!.color).toBe("rgba(0, 0, 0, 0.5)");
  });
  it("T9 (M2, #5) : un trait commencé sans effacement reste écrit si inkFade change avant le relâché", () => {
    const { runs, fading, stroke } = styledPen({ inkFade: "off" });
    stroke({ inkFade: "3" });
    expect(runs.filter((c) => c.type === "CommitStroke")).toHaveLength(1);
    expect(fading.live(0, 1)).toHaveLength(0);
  });
  it("OH12 : stylo éphémère : aucun CommitStroke, le contour passe au module", () => {
    const { doc, runs, fading, tool, draw, freed } = fadingPen(true, "3");
    draw();
    expect(runs).toEqual([]);
    expect(doc.version()).toBe(0);
    expect(doc.canUndo()).toBe(false);
    const views = fading.live(0, 1);
    expect(views).toHaveLength(1);
    expect(views[0]!.color).toBe("rgba(0, 0, 0, 1)");
    expect(views[0]!.outline.length).toBeGreaterThan(0);
    expect(freed()).toBe(1);
    expect(tool.active()).toBe(false);
    expect(tool.live().strokes).toHaveLength(0);
  });

  it("OH12 : stylo éphémère : le contour gardé ne porte pas les points prédits", () => {
    const plain = fadingPen(true, "3");
    plain.draw();
    const ahead = fadingPen(true, "3");
    ahead.draw([s(80, 40), s(120, 60)]);
    expect(Array.from(ahead.fading.live(0, 1)[0]!.outline)).toEqual(Array.from(plain.fading.live(0, 1)[0]!.outline));
  });

  it("OH12 : stylo éphémère : un trait abandonné ne laisse rien", () => {
    const { runs, fading, tool, freed } = fadingPen(true, "next");
    tool.begin(1, [s(10, 10)]);
    tool.extend(1, [s(20, 10), s(30, 12)], []);
    tool.close(1, "abort");
    expect(runs).toEqual([]);
    expect(fading.live(0, 1)).toHaveLength(0);
    expect(freed()).toBe(1);
  });

  it("OH12 : inkFade sans module : le trait s'écrit (annotation du bureau)", () => {
    const { runs, draw } = fadingPen(false, "3");
    draw();
    expect(runs).toHaveLength(1);
    expect(runs[0]?.type).toBe("CommitStroke");
  });

  it("OH12 : inkFade « off » : inchangé", () => {
    const { runs, fading, draw } = fadingPen(true, "off");
    draw();
    expect(runs).toHaveLength(1);
    expect(runs[0]?.type).toBe("CommitStroke");
    expect(fading.live(0, 1)).toHaveLength(0);
  });
});

describe("OH16 redresser", () => {
  type Opts = { straighten?: boolean; inkFade?: InkFade; guided?: boolean; refuse?: "cell"; zoom?: number };
  /** Montage du describe : `run` et `runItems` notés ; `runItems` résout les fonctions comme `play` (T1) ; zoom 1 : écran = monde. */
  function mount(o: Opts = {}) {
    const doc = realCore.blank();
    const page = doc.pageIds()[0] ?? "";
    const runs: Command[] = [];
    const lots: RunItem[][] = [];
    const ctx: ToolContext = {
      doc,
      page: () => page,
      camera: () => ({ zoom: o.zoom ?? 1, tx: 0, ty: 0 }),
      run: (c) => {
        runs.push(c);
        return o.refuse === "cell" && c.type === "CommitStroke" && c.cell !== undefined ? null : doc.apply(c);
      },
      runItems: (items) => {
        lots.push([...items]);
        let created: readonly string[] = [];
        let last = null;
        for (const it of items) {
          last = doc.apply(typeof it === "function" ? it(created) : it);
          if (last.ids.length > 0) created = last.ids;
        }
        return last;
      },
      ...(o.guided !== undefined ? { guided: () => o.guided === true } : {}),
    };
    const tool = createPenTool(ctx, () => ({ ...PEN, straighten: o.straighten ?? true, inkFade: o.inkFade ?? "off" }));
    return { doc, page, runs, lots, tool };
  }
  const trait = (id: string): readonly number[] => TRAITS.find((t) => t.id === id)?.points ?? [];
  const draw = (tool: ReturnType<typeof mount>["tool"], points: readonly number[], how: CloseReason = "end", dx = 0, dy = 0): void => {
    const samples: InputSample[] = [];
    for (let i = 0; i + 1 < points.length; i += 3) samples.push(s((points[i] ?? 0) + dx, (points[i + 1] ?? 0) + dy));
    tool.begin(1, samples.slice(0, 1));
    tool.extend(1, samples.slice(1), []);
    tool.close(1, how);
  };

  it("OH16 redresser : case cochée, rectangle → une CommitStroke puis un lot (AddShape, Delete, fn)", () => {
    const { doc, page, runs, lots, tool } = mount();
    const other = doc.apply({ type: "CommitStroke", page, points: new Float32Array([900, 900, 0.5, 950, 950, 0.5, 990, 990, 0.5]), style: PEN }).ids[0] ?? "";
    draw(tool, trait("T06"));
    expect(runs.map((c) => c.type)).toEqual(["CommitStroke"]);
    expect(lots).toHaveLength(1);
    const lot = lots[0] ?? [];
    expect(lot.map((c) => (typeof c === "function" ? "fn" : c.type))).toEqual(["AddShape", "Delete", "fn"]);
    const add = lot[0];
    expect(typeof add !== "function" && add?.type === "AddShape" ? add.shape : "autre").toBe("rect");
    const del = lot[1];
    expect(typeof del !== "function" && del?.type === "Delete" ? del.ids : []).toHaveLength(1);
    // Le trait a disparu, la forme a pris son rang (au-dessus du trait d'avant).
    expect(doc.elementIdsOfKind(page, "stroke")).toEqual([other]);
    const ids = doc.elementIds(page);
    expect(ids).toHaveLength(2);
    expect(ids[0]).toBe(other);
    expect(doc.element(ids[1] ?? "")?.kind).toBe("shape");
  });

  it("OH16 redresser : case décochée : une CommitStroke, aucun lot", () => {
    const { doc, page, runs, lots, tool } = mount({ straighten: false });
    draw(tool, trait("T06"));
    expect(runs.map((c) => c.type)).toEqual(["CommitStroke"]);
    expect(lots).toHaveLength(0);
    expect(doc.elementIdsOfKind(page, "stroke")).toHaveLength(1);
  });

  it("OH16 redresser : encre éphémère sans module d'effacement (inkFade \"10\") : trait gardé, aucun lot", () => {
    const { doc, page, runs, lots, tool } = mount({ inkFade: "10" });
    draw(tool, trait("T06"));
    expect(runs.map((c) => c.type)).toEqual(["CommitStroke"]);
    expect(lots).toHaveLength(0);
    expect(doc.elementIdsOfKind(page, "stroke")).toHaveLength(1);
  });

  it("OH16 redresser : zigzag T16 : aucun lot", () => {
    const { runs, lots, tool } = mount();
    draw(tool, trait("T16"));
    expect(runs.map((c) => c.type)).toEqual(["CommitStroke"]);
    expect(lots).toHaveLength(0);
  });

  it("OH16 redresser : abort et cancel : aucun lot", () => {
    const { doc, page, runs, lots, tool } = mount();
    draw(tool, trait("T06"), "abort");
    expect(runs).toHaveLength(0);
    draw(tool, trait("T06"), "cancel");
    expect(runs.map((c) => c.type)).toEqual(["CommitStroke"]);
    expect(lots).toHaveLength(0);
    expect(doc.elementIdsOfKind(page, "stroke")).toHaveLength(1);
  });

  it("OH16 redresser : trait guidé jamais redressé", () => {
    const { runs, lots, tool } = mount({ guided: true });
    draw(tool, trait("T06"));
    expect(runs.map((c) => c.type)).toEqual(["CommitStroke"]);
    expect(lots).toHaveLength(0);
    // Témoin : le même trait, non guidé, est redressé.
    const free = mount({ guided: false });
    draw(free.tool, trait("T06"));
    expect(free.lots).toHaveLength(1);
  });

  it("OH16 redresser : trait dans une case (refuse \"cell\" accepté) : aucun lot", () => {
    for (const refuse of [undefined, "cell"] as const) {
      const { doc, page, runs, lots, tool } = mount(refuse ? { refuse } : {});
      doc.apply({ type: "AddTable", page, x: 0, y: 0, cols: 1, rows: 1, colWidth: 600, rowHeight: 400, color: "#000000", size: 36 });
      draw(tool, trait("T06"));
      expect(runs[0]).toHaveProperty("cell");
      expect(runs).toHaveLength(refuse ? 2 : 1);
      expect(lots).toHaveLength(0);
      expect(doc.elementIdsOfKind(page, "stroke")).toHaveLength(1);
    }
  });

  it("OH16 redresser : rond T25 de 30 px au zoom 1 : aucun lot", () => {
    const { runs, lots, tool } = mount();
    draw(tool, trait("T25"));
    expect(runs.map((c) => c.type)).toEqual(["CommitStroke"]);
    expect(lots).toHaveLength(0);
  });
});
