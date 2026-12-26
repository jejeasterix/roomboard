import { describe, expect, it } from "vitest";
import type { Bounds, Change, CoreDocument, GridView, ShapeElement } from "../../core/api";
import { realCore } from "../../test-support/real-core";
import type { Pt } from "../../core/shapes";
import type { InputSample } from "../input/sampler";
import type { KeyLike } from "../input/keys";
import { centerOf, DEFAULT_MATHS, unitsOf, type Add, type MathsKind, type MathsToolId } from "../maths/kind";
import { MATHS_KINDS } from "../maths/registry";
import { createMathsTool } from "./maths";
import { CURSOR_HOME_PX } from "./node-cursor";
import type { ToolContext } from "./tool";

const STYLE = { color: "#1e1e1e", width: 2 };
const square = (add: Add, fp: string, at: Pt): string | null =>
  add({ type: "AddShape", page: fp, shape: "rect", x0: at[0] - 20, y0: at[1] - 20, x1: at[0] + 20, y1: at[1] + 20, style: STYLE, fill: "#ffffff" }).ids[0] ?? null;
/** Sorte d'essai : deux carrés groupés ; arrêts : leurs centres ; act : remplir ; bond : un trait ; toucher sur un élément : rien. */
const pair = (over: Partial<MathsKind> = {}): MathsKind => ({
  id: "money",
  selectAfterTap: false,
  step: (o, d) => ({ ...o, money: { mark: `EUR/coin/${Number(o.money.mark.slice(9)) + d}` } }),
  build: (add, fp, at) => {
    const a = square(add, fp, at);
    const b = square(add, fp, [at[0] + 60, at[1]]);
    if (a === null || b === null) return null;
    add({ type: "Group", ids: [a, b] });
    return [a, b];
  },
  tap: (env, at, tol) => (env.doc.hitTest(env.page, at[0], at[1], tol) === null ? null : "ignore"),
  find: (env) => unitsOf(env.doc, env.page).filter((u) => u.length === 2),
  stops: (env, target) => target.map((id, i) => ({ at: centerOf(env.doc, [id]) ?? [0, 0], value: i })),
  act: (env, target, i) => ({ run: [{ type: "Fill", page: env.page, target: { kind: "inside", id: target[i]! }, color: "#4dabf7" }] }),
  bond: (_env, from, to) => ({
    compose: (add, fp) => {
      const id = add({ type: "AddShape", page: fp, shape: "line", x0: from[0], y0: from[1], x1: to[0], y1: to[1], style: STYLE, fill: null }).ids[0];
      return id === undefined ? null : [id];
    },
  }),
  preview: (_env, from, to) => ({ shape: "line", x0: from[0], y0: from[1], x1: to[0], y1: to[1], style: STYLE, fill: null }),
  ...over,
});
let clock = 0;
const at = (x: number, y: number): InputSample => ({ x, y, pressure: 0.5, tiltX: 0, tiltY: 0, t: (clock += 16) });
const key = (k: string, mods: Partial<KeyLike> = {}): KeyLike => ({ key: k, ctrlKey: false, metaKey: false, shiftKey: false, altKey: false, isComposing: false, target: null, ...mods });

function setup(kind: MathsKind | null = pair(), o: { view?: readonly [number, number] | null; tool?: MathsToolId; viewWidth?: number } = {}) {
  const doc: CoreDocument = realCore.blank();
  const page = doc.pageIds()[0]!;
  const chosen: (readonly string[])[] = [];
  const ctx: ToolContext = {
    doc,
    page: () => page,
    camera: () => ({ zoom: 1, tx: 0, ty: 0 }),
    run: (cmd) => { try { return doc.apply(cmd); } catch { return null; } },
    runAll: (cmds) => { let last: Change | null = null; for (const c of cmds) last = doc.apply(c); return last; },
    insert: (src) => doc.insertFragment(src, page, 0, 0),
    pointerType: () => "touch",
    selectPosed: (ids) => void chosen.push([...ids]),
    ...(o.viewWidth === undefined ? {} : { viewWidth: () => o.viewWidth ?? 0 }),
    ...(o.view === null ? {} : { viewCenter: () => o.view ?? ([500, 400] as const) }),
  };
  const id = o.tool ?? "money";
  const tool = createMathsTool(ctx, () => id, () => DEFAULT_MATHS, (s, size) => s.length * size * 0.6, kind === null ? {} : { [id]: kind });
  const tap = (x: number, y: number): void => {
    tool.begin(1, [at(x, y)]);
    tool.close(1, "end");
  };
  const drag = (from: Pt, to: Pt): void => {
    tool.begin(1, [at(from[0], from[1])]);
    for (let i = 1; i <= 10; i++) tool.extend(1, [at(from[0] + ((to[0] - from[0]) * i) / 10, from[1] + ((to[1] - from[1]) * i) / 10)], []);
    tool.close(1, "end");
  };
  const shapes = (): ShapeElement[] => doc.elementIds(page).map((x) => doc.element(x)).filter((e): e is ShapeElement => e?.kind === "shape");
  return { doc, page, tool, chosen, tap, drag, shapes };
}

describe("OH48 outil Maths (DA-1)", () => {
  it("OH48 outil : l'environnement porte la largeur visible de la vue (#17)", () => {
    let seen: number | undefined = -1;
    const kind = pair({ build: (_a, _f, _at, env) => { seen = env.viewWidth; return null; } });
    const s = setup(kind, { viewWidth: 900 });
    s.tap(100, 100);
    expect(seen).toBe(900);
  });
  it("OH48 outil : un toucher sur le vide pose l'objet au doigt, une étape ; l'outil reste, rien n'est choisi", () => {
    const s = setup();
    s.tap(300, 200);
    expect(s.shapes()).toHaveLength(2);
    expect(centerOf(s.doc, [s.shapes()[0]!.id])).toEqual([300, 200]);
    expect(s.chosen).toEqual([]);
    s.doc.undo();
    expect(s.shapes()).toHaveLength(0);
  });
  it("OH48 outil : selectAfterTap (#8) : le toucher pose puis la Sélection choisit tout le groupe", () => {
    const s = setup(pair({ selectAfterTap: true }));
    s.tap(300, 200);
    expect(s.chosen).toHaveLength(1);
    expect([...s.chosen[0]!].sort()).toEqual(s.shapes().map((e) => e.id).sort());
  });
  it("OH48 outil : toucher « ignore » (un élément sous le doigt) : rien d'écrit", () => {
    const s = setup();
    s.tap(300, 200);
    const v = s.doc.version();
    s.tap(300, 200);
    expect(s.doc.version()).toBe(v);
    expect(s.shapes()).toHaveLength(2);
  });
  it("OH48 outil : Entrée (#9) pose au centre de la vue puis choisit le groupe ; Entrée tenue : rien ; sans viewCenter : CURSOR_HOME_PX", () => {
    const s = setup();
    expect(s.tool.key(key("Enter"))).toBe(true);
    expect(centerOf(s.doc, [s.shapes()[0]!.id])).toEqual([500, 400]);
    expect(s.chosen).toHaveLength(1);
    expect(s.tool.key(key("Enter", { repeat: true }))).toBe(true);
    expect(s.shapes()).toHaveLength(2);
    const t = setup(pair(), { view: null });
    t.tool.key(key("Enter"));
    expect(centerOf(t.doc, [t.shapes()[0]!.id])).toEqual([CURSOR_HOME_PX[0], CURSOR_HOME_PX[1]]);
  });
  it("OH48 outil : enterAt décide de la place d'Entrée et reçoit le dernier posé encore sur la page (#28)", () => {
    const seen: (readonly string[] | null)[] = [];
    const s = setup(pair({ enterAt: (_e, c, last) => (seen.push(last), [c[0], c[1] + 100]) }));
    s.tool.key(key("Enter"));
    s.tool.key(key("Enter"));
    expect(seen[0]).toBeNull();
    expect(seen[1]).toHaveLength(2);
    expect(centerOf(s.doc, [s.shapes()[2]!.id])).toEqual([500, 500]);
  });
  it("OH48 outil : flèches (#29, #30, R7, R9) : sans cible la touche passe ; cible : le dernier posé ; → montre au premier arrêt puis avance, borné", () => {
    const s = setup();
    expect(s.tool.key(key("ArrowRight"))).toBe(false);
    s.tap(300, 200);
    expect(s.tool.key(key("ArrowRight"))).toBe(true);
    expect(s.tool.live().overlay?.trace?.ring).toMatchObject({ x: 300, y: 200 });
    s.tool.key(key("ArrowRight"));
    expect(s.tool.live().overlay?.trace?.ring).toMatchObject({ x: 360, y: 200 });
    s.tool.key(key("ArrowRight"));
    expect(s.tool.live().overlay?.trace?.ring).toMatchObject({ x: 360, y: 200 });
    s.tool.key(key("ArrowLeft"));
    expect(s.tool.live().overlay?.trace?.ring).toMatchObject({ x: 300, y: 200 });
  });
  it("OH48 outil : #30 : la sélection lue au choix de l'outil (aim) l'emporte sur le dernier posé ; une pose efface la visée", () => {
    const s = setup();
    s.tap(300, 200);
    s.tap(300, 500);
    const first = s.shapes().filter((e) => centerOf(s.doc, [e.id])![1] === 200).map((e) => e.id);
    s.tool.aim([first[0]!]);
    s.tool.key(key("ArrowRight"));
    expect(s.tool.live().overlay?.trace?.ring).toMatchObject({ y: 200 });
    s.tool.key(key("Escape"));
    s.tap(300, 800);
    s.tool.key(key("ArrowRight"));
    expect(s.tool.live().overlay?.trace?.ring).toMatchObject({ y: 800 });
  });
  it("OH48 outil : Entrée avec le curseur joue l'arrêt (act), une étape ; Espace seulement si spaceActs", () => {
    const s = setup();
    s.tap(300, 200);
    s.tool.key(key("ArrowRight"));
    const v = s.doc.version();
    expect(s.tool.key(key(" "))).toBe(false);
    expect(s.doc.version()).toBe(v);
    expect(s.tool.key(key("Enter"))).toBe(true);
    expect(s.shapes().filter((e) => e.shape.fill === "#4dabf7")).toHaveLength(1);
    s.doc.undo();
    expect(s.shapes().filter((e) => e.shape.fill === "#4dabf7")).toHaveLength(0);
    const t = setup(pair({ spaceActs: true }));
    t.tap(300, 200);
    t.tool.key(key("ArrowRight"));
    expect(t.tool.key(key(" "))).toBe(true);
    expect(t.shapes().filter((e) => e.shape.fill === "#4dabf7")).toHaveLength(1);
  });
  it("OH48 outil : B marque le départ, B encore trace le bond jusqu'au curseur (une étape) ; aperçu entre les deux ; B sans curseur : passe", () => {
    const s = setup();
    expect(s.tool.key(key("b"))).toBe(false);
    s.tap(300, 200);
    s.tool.key(key("ArrowRight"));
    expect(s.tool.key(key("b"))).toBe(true);
    s.tool.key(key("ArrowRight"));
    expect(s.tool.live().overlay?.shapes).toHaveLength(1);
    expect(s.tool.key(key("B", { shiftKey: false }))).toBe(true);
    const lines = s.shapes().filter((e) => e.shape.shape === "line");
    expect(lines).toHaveLength(1);
    expect(s.tool.live().overlay?.shapes ?? []).toHaveLength(0);
    s.doc.undo();
    expect(s.shapes().filter((e) => e.shape.shape === "line")).toHaveLength(0);
  });
  it("OH48 outil : Échap retire le départ du bond, puis le curseur ; sans curseur, la touche passe", () => {
    const s = setup();
    s.tap(300, 200);
    s.tool.key(key("ArrowRight"));
    s.tool.key(key("b"));
    expect(s.tool.key(key("Escape"))).toBe(true);
    expect(s.tool.live().overlay?.trace).toBeDefined();
    expect(s.tool.key(key("Escape"))).toBe(true);
    expect(s.tool.live().overlay).toBeUndefined();
    expect(s.tool.key(key("Escape"))).toBe(false);
  });
  it("OH48 outil : un glisser trace un bond (une étape), avec un aperçu pendant le glisser ; sans bond : pose (OT36, C28)", () => {
    const s = setup();
    s.tool.begin(1, [at(100, 100)]);
    s.tool.extend(1, [at(200, 100)], []);
    expect(s.tool.live().overlay?.shapes).toHaveLength(1);
    s.tool.close(1, "end");
    expect(s.shapes().filter((e) => e.shape.shape === "line")).toHaveLength(1);
    const t = setup(pair({ bond: undefined, preview: undefined }));
    t.drag([100, 100], [200, 100]);
    expect(t.shapes()).toHaveLength(2);
  });
  it("OT36 (C28) : glisser une pièce, un bloc ou une table déjà posés n'en pose pas un second (vraies sortes)", () => {
    for (const id of ["money", "base-ten", "times-table"] as const) {
      const s = setup(MATHS_KINDS[id]!, { tool: id });
      s.tap(400, 300);
      const n = s.doc.elementIds(s.doc.pageIds()[0]!).length;
      const e = s.doc.elementIds(s.doc.pageIds()[0]!)[0]!;
      const b = s.doc.bounds([e])!;
      s.drag([(b.x0 + b.x1) / 2, b.y0], [700, 500]);
      expect(s.doc.elementIds(s.doc.pageIds()[0]!).length, id).toBe(n);
    }
  });
  it("OT36 (C28) : un glisser parti du vide pose au milieu du geste ; parti d'un objet, rien", () => {
    const s = setup(pair({ bond: undefined, preview: undefined }));
    s.drag([100, 100], [300, 200]);
    const first = s.shapes().map((e) => e.transform[4]);
    expect(Math.min(...first)).toBeGreaterThan(50);
    const n = s.shapes().length;
    s.drag([200, 150], [500, 150]);
    expect(s.shapes()).toHaveLength(n);
  });
  it("OH48 outil : un glisser lit la page une seule fois au départ (`hold`), puis réutilise la lecture pour l'aperçu et le bond", () => {
    let holds = 0;
    const seen: unknown[] = [];
    const s = setup(pair({
      hold: () => { holds++; return "lu"; },
      preview: (_e, from, to, held) => { seen.push(held); return { shape: "line", x0: from[0], y0: from[1], x1: to[0], y1: to[1], style: STYLE, fill: null }; },
      bond: (_e, _from, _to, held) => { seen.push(held); return null; },
    }));
    s.drag([100, 100], [200, 100]);
    expect(holds).toBe(1);
    expect(seen.length).toBeGreaterThan(2);
    expect(seen.every((h) => h === "lu")).toBe(true);
  });
  it("OH48 outil : sorte absente du registre : outil inerte (touche passée, toucher sans effet)", () => {
    const s = setup(null);
    expect(s.tool.key(key("Enter"))).toBe(false);
    s.tap(300, 200);
    expect(s.shapes()).toHaveLength(0);
  });
  it("OH48 outil : leave retire le curseur ; un geste de pointeur aussi (patron D30)", () => {
    const s = setup();
    s.tap(300, 200);
    s.tool.key(key("ArrowRight"));
    s.tool.leave?.("tool");
    expect(s.tool.live().overlay).toBeUndefined();
    s.tool.key(key("ArrowRight"));
    s.tool.begin(2, [at(900, 900)]);
    expect(s.tool.live().overlay?.trace).toBeUndefined();
  });
});

describe("OT57 : aimant de la grille à la pose", () => {
  const grid = (snap: boolean): GridView => ({ visible: true, snap, above: false, levels: [{ kind: "squares", spacingX: 50, spacingY: 50, originX: 0, originY: 0, color: "#cccccc", line: "solid", lineWidth: 1, visible: true, snap: true }] });
  const near = (v: number): number => Math.abs(v - 50 * Math.round(v / 50));
  /** Un coin ou le centre de la boîte sur un nœud : la règle du déplacement au doigt (`snapDelta`). */
  const onNode = (b: Bounds): boolean =>
    ([[b.x0, b.y0], [b.x1, b.y0], [b.x0, b.y1], [b.x1, b.y1], [(b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2]] as const).some(([x, y]) => near(x) < 1e-4 && near(y) < 1e-4);

  it("les cinq outils se posent sur un nœud quand il est allumé, au doigt, au glisser et au clavier, en une étape ; éteint : sous le doigt (loin du milieu de la page, repère d'OT70)", () => {
    for (const id of ["times-table", "number-line", "fractions", "base-ten", "money"] as const) {
      for (const how of ["tap", "drag", "enter"] as const) {
        const posed = (snap: boolean) => {
          const s = setup(MATHS_KINDS[id]!, { tool: id, view: [713, 217] });
          s.doc.apply({ type: "SetGrid", page: s.page, grid: grid(snap) });
          if (how === "tap") s.tap(713, 217);
          else if (how === "drag") s.drag([663, 187], [763, 247]);
          else s.tool.key(key("Enter"));
          return s;
        };
        const on = posed(true);
        const ids = on.doc.elementIds(on.page);
        const [a, b] = [on.doc.snapBox(ids)!, posed(false)];
        const raw = b.doc.snapBox(b.doc.elementIds(b.page))!;
        expect([id, how, onNode(a), onNode(raw)]).toEqual([id, how, true, false]);
        expect(Math.hypot(a.x0 - raw.x0, a.y0 - raw.y0)).toBeLessThan(36);
        on.doc.undo();
        expect(on.doc.elementIds(on.page)).toHaveLength(0);
      }
    }
  });
  it("zone quadrillée sur une page sans grille : la pièce posée dedans s'accroche à la zone ; posée dehors : sous le doigt", () => {
    const s = setup(MATHS_KINDS.money!);
    const zone = s.doc.apply({ type: "AddImage", page: s.page, asset: { id: "a".repeat(64), name: "zone-quadrillee.png", mime: "image/png", size: 9 }, w: 600, h: 500, matrix: [1, 0, 0, 1, 100, 100] }).ids[0]!;
    s.doc.apply({ type: "SetZoneGrid", id: zone, grid: grid(true) });
    const posed = (x: number, y: number): Bounds => {
      s.tap(x, y);
      return s.doc.snapBox(s.doc.elementIds(s.page).slice(-1))!;
    };
    expect(onNode(posed(413, 317))).toBe(true);
    const out = posed(1013, 317);
    expect((out.x0 + out.x1) / 2).toBeCloseTo(1013, 6);
  });
  it("au clavier, une fraction posée sous la précédente ne remonte jamais dessus, même sur une grande grille", () => {
    const s = setup(MATHS_KINDS.fractions!, { tool: "fractions", view: [913, 517] });
    const g = grid(true);
    s.doc.apply({ type: "SetGrid", page: s.page, grid: { ...g, levels: [{ ...g.levels[0]!, spacingX: 400, spacingY: 400 }] } });
    s.tool.key(key("Enter"));
    const first = s.doc.elementIds(s.page);
    const y1 = s.doc.bounds(first)!.y1;
    s.tool.key(key("Enter"));
    expect(s.doc.bounds(s.doc.elementIds(s.page).filter((x) => !first.includes(x)))!.y0).toBeGreaterThanOrEqual(y1 - 3);
  });
});
