import { describe, expect, it, vi } from "vitest";
import type { Command, ShapeElement } from "../../core/api";
import { realCore } from "../../test-support/real-core";
import type { InputSample } from "../input/sampler";
import { DEFAULT_ITEM_STYLE } from "../item-style";
import { createLineEditor } from "./line-edit";
import type { ToolContext } from "./tool";

const at = (x: number, y: number): InputSample => ({ x, y, pressure: 0.5, tiltX: 0, tiltY: 0, t: 0 });
const BIND = { id: "T", fx: 0.5, fy: 0.5 };
const HIT = { id: "T", fixed: [0.5, 0.5] as const, anchors: [[0, 0], [1, 1], [2, 2], [3, 3]] as const };

function setup(opts: { zoom?: number; touch?: boolean; pen?: boolean; inner?: number[]; start?: typeof BIND | null; closed?: [number, number][]; gradient?: unknown } = {}) {
  const zoom = opts.zoom ?? 1;
  const doc = realCore.blank();
  const page = doc.pageIds()[0] ?? "";
  const added = doc.apply({ type: "AddShape", page, shape: "line", x0: 0, y0: 0, x1: 200, y1: 0, style: DEFAULT_ITEM_STYLE, fill: null } as Command);
  const id = added.ids[0]!;
  const real = doc.element.bind(doc);
  const view = (): ShapeElement | null => {
    const v = real(id) as ShapeElement | null;
    if (!v || v.kind !== "shape") return v;
    if (opts.closed) {
      const c = opts.closed;
      const last = c[c.length - 1]!;
      return { ...v, shape: { ...v.shape, w: last[0], h: last[1], points: c.slice(1, -1).flat(), polygon: true, fill: "#ff0000", ...(opts.gradient ? { gradient: opts.gradient } : {}) } } as ShapeElement;
    }
    return { ...v, shape: { ...v.shape, points: opts.inner ?? [], start: opts.start ?? undefined } } as ShapeElement;
  };
  vi.spyOn(doc, "element").mockImplementation((i: string) => (i === id ? view() : real(i)));
  let shift = false;
  const runs: Command[] = [];
  const exit = vi.fn();
  const ctx: ToolContext = {
    doc,
    page: () => page,
    camera: () => ({ zoom, tx: 0, ty: 0 }),
    run: (cmd) => {
      runs.push(cmd);
      return cmd.type === "SetLinePoints" ? ({ ids: [id] } as never) : doc.apply(cmd);
    },
    shift: () => shift,
    pointerType: () => (opts.touch ? "touch" : opts.pen ? "pen" : "mouse"),
  };
  const editor = createLineEditor(ctx, id, exit);
  return { doc, ctx, runs, exit, editor, id, setShift: (v: boolean) => { shift = v; } };
}

describe("Modifier les points (OG12 T9)", () => {
  it("poignées : un point par sommet, un milieu par segment d'au moins 40 px écran", () => {
    const a = setup();
    const kinds = a.editor.live().overlay?.points?.map((p) => p.kind);
    expect(kinds).toEqual(["point", "point", "mid"]);
    const b = setup({ zoom: 0.1 });
    expect(b.editor.live().overlay?.points?.map((p) => p.kind)).toEqual(["point", "point"]);
  });

  it("une SetLinePoints au relâché : milieu tiré de 80 px", () => {
    const { editor, runs, id } = setup();
    editor.begin(1, [at(100, 0)]);
    editor.extend(1, [at(100, 80)], []);
    expect(runs).toEqual([]);
    expect(editor.live().hidden.has(id)).toBe(true);
    editor.close(1, "end");
    expect(runs).toEqual([{ type: "SetLinePoints", id, points: [0, 0, 100, 80, 200, 0], start: null, end: null }]);
  });

  it("point tiré aimanté puis contraint par Maj à 15° depuis son voisin", () => {
    const { editor, runs, setShift } = setup({ inner: [100, 80] });
    setShift(true);
    editor.begin(1, [at(100, 80)]);
    editor.extend(1, [at(110, 25)], []);
    editor.close(1, "end");
    const pts = (runs[0] as Extract<Command, { type: "SetLinePoints" }>).points;
    const deg = (Math.atan2(pts[3]! - 0, pts[2]! - 0) * 180) / Math.PI;
    expect(Math.abs(deg / 15 - Math.round(deg / 15))).toBeLessThan(1e-6);
  });

  it("bout tiré sur un objet : lié ; tiré hors de portée : délié", () => {
    const a = setup();
    vi.spyOn(a.doc, "bindTarget").mockReturnValue(HIT as never);
    a.editor.begin(1, [at(200, 0)]);
    a.editor.extend(1, [at(300, 50)], []);
    a.editor.close(1, "end");
    expect(runs0(a).end).toEqual(BIND);
    const b = setup();
    vi.spyOn(b.doc, "bindTarget").mockReturnValue(null);
    b.editor.begin(1, [at(200, 0)]);
    b.editor.extend(1, [at(300, 50)], []);
    b.editor.close(1, "end");
    expect(runs0(b).end).toBeNull();
  });

  it("Maj+toucher ajoute au choix ; removeSelected retire les points choisis", () => {
    const { editor, runs, id, setShift } = setup({ inner: [100, 80] });
    editor.begin(1, [at(100, 80)]);
    editor.close(1, "end");
    expect(editor.selectedPoints()).toEqual([1]);
    setShift(true);
    editor.begin(2, [at(200, 0)]);
    editor.close(2, "end");
    expect(editor.selectedPoints()).toEqual([1, 2]);
    setShift(false);
    editor.begin(3, [at(0, 0)]);
    editor.close(3, "end");
    editor.begin(4, [at(100, 80)]);
    editor.close(4, "end");
    expect(runs).toEqual([]);
    expect(editor.removeSelected()).toBe(true);
    expect(runs).toEqual([{ type: "SetLinePoints", id, points: [0, 0, 200, 0], start: null, end: null }]);
  });

  it("retirer un bout : sa liaison part", () => {
    const { editor, runs } = setup({ inner: [100, 80], start: BIND });
    editor.begin(1, [at(0, 0)]);
    editor.close(1, "end");
    expect(editor.selectedPoints()).toEqual([0]);
    editor.removeSelected();
    expect(runs0({ runs })).toMatchObject({ points: [100, 80, 200, 0], start: null });
  });

  it("moins de deux points : Delete et sortie", () => {
    const { editor, runs, exit } = setup();
    editor.begin(1, [at(0, 0)]);
    editor.close(1, "end");
    expect(editor.removeSelected()).toBe(true);
    expect(runs.map((r) => r.type)).toEqual(["Delete"]);
    expect(exit).toHaveBeenCalledTimes(1);
  });

  it("toucher hors de l'objet : sortie ; toucher sur le fût hors poignée : reste", () => {
    const { editor, exit, runs } = setup({ zoom: 0.1 });
    editor.begin(1, [at(10, 0)]); // fût à (100, 0) monde ? écran 10 -> monde 100
    editor.close(1, "end");
    expect(exit).not.toHaveBeenCalled();
    editor.begin(2, [at(50, 50)]);
    editor.close(2, "end");
    expect(exit).toHaveBeenCalledTimes(1);
    expect(runs).toEqual([]);
  });

  it("au doigt : portée 24 px (OG71, D32)", () => {
    const t = setup({ touch: true });
    t.editor.begin(1, [at(20, 0)]);
    t.editor.close(1, "end");
    expect(t.editor.selectedPoints()).toEqual([0]);
    const m = setup();
    m.editor.begin(1, [at(20, 0)]);
    m.editor.close(1, "end");
    expect(m.editor.selectedPoints()).toEqual([]);
    const u = setup({ touch: true });
    u.editor.begin(1, [at(23, 0)]);
    u.editor.close(1, "end");
    expect(u.editor.selectedPoints()).toEqual([0]);
  });
});

describe("Modifier les points : retouche du Tracé (OG71 T8)", () => {
  const grid = (s: number) => ({
    visible: true, snap: true, above: false,
    levels: [{ kind: "squares", spacingX: s, spacingY: s, originX: 0, originY: 0, color: "#cccccc", line: "solid", lineWidth: 1, snap: true, visible: true }],
  });
  const withGrid = <T extends ReturnType<typeof setup>>(t: T, s: number): T => {
    t.doc.apply({ type: "SetGrid", page: t.doc.pageIds()[0]!, grid: grid(s) });
    return t;
  };

  it("S5, D32 : un toucher sur un « + » insère le milieu aimanté, une SetLinePoints ; le sommet inséré est choisi", () => {
    const t = withGrid(setup({ touch: true }), 40);
    t.editor.begin(1, [at(100, 0)]);
    t.editor.close(1, "end");
    expect(t.runs).toEqual([{ type: "SetLinePoints", id: t.id, points: [0, 0, 120, 0, 200, 0], start: null, end: null }]);
    expect(t.editor.selectedPoints()).toEqual([1]);
  });

  it("S5, D32, H-16 : côté d'une case : le milieu aimanté retomberait sur un bout, le milieu brut est inséré", () => {
    const t = withGrid(setup({ touch: true }), 200);
    t.editor.begin(1, [at(100, 0)]);
    t.editor.close(1, "end");
    expect(t.runs).toEqual([{ type: "SetLinePoints", id: t.id, points: [0, 0, 100, 0, 200, 0], start: null, end: null }]);
  });

  it("D32 : un glisser qui pose un sommet sur son voisin n'écrit rien", () => {
    const t = withGrid(setup({ inner: [100, 0] }), 50);
    t.editor.begin(1, [at(100, 0)]);
    t.editor.extend(1, [at(190, 0)], []);
    t.editor.close(1, "end");
    expect(t.runs).toEqual([]);
  });

  it("S5, D33 : appui long de 500 ms sur un sommet : retiré, une SetLinePoints ; le relâché n'écrit rien de plus", () => {
    vi.useFakeTimers();
    try {
      const t = setup({ inner: [50, 0, 100, 0], touch: true });
      t.editor.begin(1, [at(50, 0)]);
      vi.advanceTimersByTime(499);
      expect(t.runs).toEqual([]);
      vi.advanceTimersByTime(1);
      expect(t.runs).toEqual([{ type: "SetLinePoints", id: t.id, points: [0, 0, 100, 0, 200, 0], start: null, end: null }]);
      t.editor.close(1, "end");
      expect(t.runs).toHaveLength(1);
    } finally {
      vi.useRealTimers();
    }
  });

  it("S5, D33 : appui long refusé à 3 points (ligne ouverte) et à 3 sommets (ligne fermée) : rien d'écrit, l'objet reste", () => {
    vi.useFakeTimers();
    try {
      const a = setup({ inner: [100, 80], touch: true });
      a.editor.begin(1, [at(100, 80)]);
      vi.advanceTimersByTime(600);
      a.editor.close(1, "end");
      expect(a.runs).toEqual([]);
      const b = setup({ closed: [[0, 0], [100, 0], [100, 50]], touch: true });
      b.editor.begin(1, [at(100, 0)]);
      vi.advanceTimersByTime(600);
      b.editor.close(1, "end");
      expect(b.runs).toEqual([]);
      expect(b.exit).not.toHaveBeenCalled();
    } finally {
      vi.useRealTimers();
    }
  });

  it("D33 : au doigt, un sommet ne glisse qu'au-delà de 8 px d'écran et le glisser annule l'appui long ; à la souris, 2 px suffisent", () => {
    vi.useFakeTimers();
    try {
      const a = setup({ inner: [50, 0, 100, 0], touch: true });
      a.editor.begin(1, [at(50, 0)]);
      a.editor.extend(1, [at(55, 0)], []);
      a.editor.close(1, "end");
      expect(a.runs).toEqual([]);
      a.editor.begin(2, [at(50, 0)]);
      a.editor.extend(2, [at(50, 30)], []);
      vi.advanceTimersByTime(600);
      a.editor.close(2, "end");
      expect(a.runs).toEqual([{ type: "SetLinePoints", id: a.id, points: [0, 0, 50, 30, 100, 0, 200, 0], start: null, end: null }]);
      const m = setup({ inner: [50, 0, 100, 0] });
      m.editor.begin(1, [at(50, 0)]);
      m.editor.extend(1, [at(50, 3)], []);
      m.editor.close(1, "end");
      expect(m.runs).toEqual([{ type: "SetLinePoints", id: m.id, points: [0, 0, 50, 3, 100, 0, 200, 0], start: null, end: null }]);
    } finally {
      vi.useRealTimers();
    }
  });

  it("revue T12 (n° 5) : à la souris, aucun appui long ; le sommet choisi se retire par Suppr (removeSelected) ; au stylet, l'appui long retire", () => {
    vi.useFakeTimers();
    try {
      const m = setup({ inner: [50, 0, 100, 0] });
      m.editor.begin(1, [at(50, 0)]);
      vi.advanceTimersByTime(600);
      expect(m.runs).toEqual([]);
      m.editor.close(1, "end");
      expect(m.runs).toEqual([]);
      expect(m.editor.selectedPoints()).toEqual([1]);
      expect(m.editor.removeSelected()).toBe(true);
      expect(m.runs).toEqual([{ type: "SetLinePoints", id: m.id, points: [0, 0, 100, 0, 200, 0], start: null, end: null }]);
      const p = setup({ inner: [50, 0, 100, 0], pen: true });
      p.editor.begin(1, [at(50, 0)]);
      vi.advanceTimersByTime(500);
      expect(p.runs).toEqual([{ type: "SetLinePoints", id: p.id, points: [0, 0, 100, 0, 200, 0], start: null, end: null }]);
    } finally {
      vi.useRealTimers();
    }
  });

  it("revue T12 (n° 5) : appui long refusé (3 points) : le glisser qui suit déplace encore le sommet", () => {
    vi.useFakeTimers();
    try {
      const a = setup({ inner: [100, 80], touch: true });
      a.editor.begin(1, [at(100, 80)]);
      vi.advanceTimersByTime(600);
      expect(a.runs).toEqual([]);
      a.editor.extend(1, [at(100, 130)], []);
      expect(a.editor.live().hidden.has(a.id)).toBe(true);
      a.editor.close(1, "end");
      expect(a.runs).toEqual([{ type: "SetLinePoints", id: a.id, points: [0, 0, 100, 130, 200, 0], start: null, end: null }]);
    } finally {
      vi.useRealTimers();
    }
  });
});

function runs0(s: { runs: Command[] }): Extract<Command, { type: "SetLinePoints" }> {
  return s.runs[0] as Extract<Command, { type: "SetLinePoints" }>;
}

describe("Modifier les points : liaisons (OG12 C2)", () => {
  it("le second bout ne se lie pas à l'objet du premier", () => {
    const a = setup({ start: BIND });
    vi.spyOn(a.doc, "bindTarget").mockReturnValue(HIT as never);
    a.editor.begin(1, [at(200, 0)]);
    a.editor.extend(1, [at(300, 50)], []);
    a.editor.close(1, "end");
    expect(runs0(a).start).toEqual(BIND);
    expect(runs0(a).end).toBeNull();
  });
});

describe("Modifier les points : ligne fermée (OG12 lot 2a)", () => {
  const SQ: [number, number][] = [[0, 0], [100, 0], [100, 50], [0, 50]];
  it("segment de fermeture : tirer son milieu ajoute un sommet à la fin, une SetLinePoints sans liaison", () => {
    const { editor, runs, id } = setup({ closed: SQ, touch: true });
    editor.begin(1, [at(0, 25)]);
    editor.extend(1, [at(-40, 25)], []);
    editor.close(1, "end");
    expect(runs).toEqual([{ type: "SetLinePoints", id, points: [0, 0, 100, 0, 100, 50, 0, 50, -40, 25], start: null, end: null }]);
  });
  it("aperçu d'une ligne fermée : polygon gardé", () => {
    const { editor } = setup({ closed: SQ });
    editor.begin(1, [at(100, 50)]);
    editor.extend(1, [at(150, 50)], []);
    expect(editor.live().overlay?.shapes[0]?.polygon).toBe(true);
    const o = setup({ inner: [100, 0] });
    o.editor.begin(1, [at(100, 0)]);
    o.editor.extend(1, [at(100, 40)], []);
    expect(o.editor.live().overlay?.shapes[0]?.polygon).toBeUndefined();
  });
  it("OH68 : glisser un sommet d'une ligne fermée à dégradé : la forme du calque porte gradient", () => {
    const GRAD = ["linear", 1, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0, 0, 0, "#ff0000", 1, "#0000ff"];
    const { editor, doc, id } = setup({ closed: SQ, gradient: GRAD });
    void doc; void id;
    editor.begin(1, [at(100, 50)]);
    editor.extend(1, [at(150, 50)], []);
    expect(editor.live().overlay?.shapes[0]?.gradient).toEqual(GRAD);
    const o = setup({ closed: SQ });
    o.editor.begin(1, [at(100, 50)]);
    o.editor.extend(1, [at(150, 50)], []);
    expect(o.editor.live().overlay?.shapes[0]?.gradient).toBeUndefined();
  });
  it("aperçu d'une ligne fermée : le fond est gardé (C4b)", () => {
    const { editor } = setup({ closed: SQ });
    editor.begin(1, [at(100, 50)]);
    editor.extend(1, [at(150, 50)], []);
    expect(editor.live().overlay?.shapes[0]?.fill).toBe("#ff0000");
  });
  it("un sommet tiré près d'un objet ne se lie pas", () => {
    const a = setup({ closed: SQ });
    vi.spyOn(a.doc, "bindTarget").mockReturnValue(HIT as never);
    a.editor.begin(1, [at(100, 50)]);
    a.editor.extend(1, [at(150, 50)], []);
    a.editor.close(1, "end");
    expect(a.runs[0]).toMatchObject({ type: "SetLinePoints", start: null, end: null });
  });
  it("trois points au moins : Suppr sur une ligne fermée à 3 sommets ne retire rien", () => {
    const { editor, runs } = setup({ closed: [[0, 0], [100, 0], [50, 50]] });
    editor.begin(1, [at(100, 0)]);
    editor.close(1, "end");
    expect(editor.removeSelected()).toBe(false);
    expect(runs).toEqual([]);
  });
  it("une ligne fermée à 4 sommets perd un sommet", () => {
    const { editor, runs, id } = setup({ closed: SQ });
    editor.begin(1, [at(100, 0)]);
    editor.close(1, "end");
    expect(editor.removeSelected()).toBe(true);
    expect(runs).toEqual([{ type: "SetLinePoints", id, points: [0, 0, 100, 50, 0, 50], start: null, end: null }]);
  });
});
