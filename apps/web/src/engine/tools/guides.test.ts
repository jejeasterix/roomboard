import { describe, expect, it } from "vitest";
import type { Bounds, Command, GridView } from "../../core/api";
import { translateMatrix } from "../../core/shapes";
import { realCore } from "../../test-support/real-core";
import { frameTemplateFor } from "../frame-template";
import { addFrame, frameAwareDoc } from "../frames";
import { transformBounds } from "./handles";
import { alignBox, GUIDE_PX, startAlign, type GuideCtx } from "./guides";

/** Aimant allumé, grille de 40 cachée ou montrée ; `off` : aimant éteint. */
const grid = (snap: boolean, visible = true): GridView => ({
  visible, snap, above: false,
  levels: [{ kind: "squares", spacingX: 40, spacingY: 40, originX: 0, originY: 0, color: "#cccccc", line: "solid", lineWidth: 1, snap: true, visible: true }],
});
/** Aimant allumé sans niveau qui accroche : seuls les objets jouent. */
const bare: GridView = { visible: false, snap: true, above: false, levels: [] };

function setup(g: GridView | null = bare, zoom = 1, view?: Bounds) {
  const core = realCore.blank();
  const page = core.pageIds()[0]!;
  if (g !== null) core.apply({ type: "SetGrid", page, grid: g });
  const doc = frameAwareDoc(core, () => ({ zoom, touch: false }));
  let alt = false;
  const ctx: GuideCtx = { doc, page: () => page, camera: () => ({ zoom, tx: 0, ty: 0 }), alt: () => alt, ...(view ? { viewRect: () => view } : {}) };
  const rect = (x0: number, y0: number, x1: number, y1: number): string =>
    core.apply({ type: "AddShape", page, shape: "rect", x0, y0, x1, y1, style: { color: "#000000", width: 4 }, fill: null } as Command).ids[0]!;
  return { core, doc, page, ctx, rect, setAlt: (v: boolean) => void (alt = v) };
}

describe("OT70 : accroche aux objets, déplacement", () => {
  it("chaque bord et le milieu s'accrochent aux bords et au milieu d'un autre objet, axe par axe ; une ligne relie les deux", () => {
    const { ctx, rect } = setup();
    const a = rect(100, 100, 200, 180);
    rect(400, 500, 560, 700);
    const al = startAlign(ctx, [a]);
    // Bord gauche sur bord gauche (400), y libre.
    expect(al.move(305, 50)).toEqual([300, 50]);
    expect(al.lines(translateMatrix(300, 50))).toEqual([[400, 150, 400, 700]]);
    // Milieu (150) sur milieu (480) ; bas (180) sur haut (500) : deux lignes.
    expect(al.move(333, 317)).toEqual([330, 320]);
    expect(al.lines(translateMatrix(330, 320))).toEqual([[480, 420, 480, 700], [400, 500, 560, 500]]);
  });
  it("la distance est en px d'écran : la même au zoom 0,5 et 4 ; juste au-delà, rien", () => {
    for (const zoom of [0.5, 1, 4]) {
      const { ctx, rect } = setup(bare, zoom);
      const a = rect(100, 100, 200, 180);
      rect(700, 700, 900, 730);
      const al = startAlign(ctx, [a]);
      const d = GUIDE_PX / zoom;
      expect(al.move(600 + d * 0.9, 0)[0], `zoom ${zoom}`).toBe(600);
      expect(al.move(500 - d * 1.1, 0)[0], `zoom ${zoom}`).toBe(500 - d * 1.1);
      expect(al.lines(translateMatrix(500 - d * 1.1, 0))).toEqual([]);
    }
  });
  it("le milieu de la page sert de repère ; une page infinie n'en a pas", () => {
    const { ctx, rect, doc, page } = setup();
    const a = rect(100, 100, 200, 180);
    const p = doc.page(page)!;
    const al = startAlign(ctx, [a]);
    expect(al.move(p.width / 2 - 150 + 5, 0)[0]).toBe(p.width / 2 - 150);
    expect(al.lines(translateMatrix(p.width / 2 - 150, 0))).toEqual([[p.width / 2, 0, p.width / 2, p.height]]);
  });
  it("l'objet proche passe avant la grille sur son axe ; l'autre axe reste à la grille ; Alt et aimant éteint coupent les deux", () => {
    for (const visible of [true, false]) {
      const { ctx, rect, setAlt, core, page } = setup(grid(true, visible));
      const a = rect(80, 80, 160, 160);
      rect(413, 1000, 473, 1040);
      const al = startAlign(ctx, [a]);
      expect(al.move(330, 45)).toEqual([333, 40]);
      setAlt(true);
      expect(al.move(330, 45)).toEqual([330, 45]);
      expect(al.lines(translateMatrix(333, 40))).toEqual([]);
      setAlt(false);
      core.apply({ type: "SetGrid", page, grid: grid(false, visible) });
      expect(al.move(330, 45)).toEqual([330, 45]);
      expect(al.lines(translateMatrix(333, 40))).toEqual([]);
    }
  });
  it("ni l'objet déplacé, ni un objet hors de la vue ; un cadre sert de repère et s'accroche lui-même", () => {
    const s = setup(bare, 1, { x0: 0, y0: 0, x1: 1000, y1: 1000 });
    const a = s.rect(100, 100, 200, 180);
    s.rect(300, 1200, 333, 1300);
    expect(startAlign(s.ctx, [a]).move(3, 0)).toEqual([3, 0]);
    expect(startAlign(s.ctx, [a]).move(198, 0)).toEqual([198, 0]);
    const t = { steps: 0 };
    const f = addFrame(s.core, frameTemplateFor(realCore), s.page, "free", { x0: 500, y0: 600, x1: 800, y1: 900 }, t)!.id;
    expect(startAlign(s.ctx, [a]).move(404, 0)).toEqual([400, 0]);
    expect(startAlign(s.ctx, [f]).move(-304, 0)).toEqual([-300, 0]);
  });
  it("un cadre déplacé se cale aussi sur la grille", () => {
    const s = setup(grid(true));
    const f = addFrame(s.core, frameTemplateFor(realCore), s.page, "free", { x0: 400, y0: 400, x1: 800, y1: 600 }, { steps: 0 })!.id;
    expect(startAlign(s.ctx, [f]).move(-43, 81)).toEqual([-40, 80]);
  });
  it("les repères se lisent une fois par geste", () => {
    const s = setup();
    const a = s.rect(100, 100, 200, 180);
    s.rect(400, 500, 560, 700);
    let reads = 0;
    const doc = new Proxy(s.doc, { get: (t, k) => (k === "guideBoxes" ? (...x: Parameters<typeof t.guideBoxes>) => { reads++; return t.guideBoxes(...x); } : (Reflect.get(t, k) as unknown)) });
    const al = startAlign({ ...s.ctx, doc }, [a]);
    for (let i = 0; i < 50; i++) al.lines(translateMatrix(...al.move(i, i)));
    expect(reads).toBe(1);
  });
});

describe("OT70 : accroche aux objets, taille", () => {
  const box: Bounds = { x0: 100, y0: 100, x1: 200, y1: 180 };
  it("le bord tiré s'accroche, lui seul ; l'autre bord ne bouge pas", () => {
    const { ctx, rect } = setup();
    const a = rect(100, 100, 200, 180);
    rect(400, 500, 560, 700);
    const al = startAlign(ctx, [a]);
    const m = al.resize("e", 196, 300, false)!;
    expect(transformBounds(m, box)).toEqual({ x0: 100, y0: 100, x1: 400, y1: 180 });
    expect(al.lines(m, "e")).toEqual([[400, 100, 400, 700]]);
    const c = transformBounds(al.resize("se", 278, 315, false)!, box);
    expect([c.x1, c.y1]).toEqual([480, 500]);
  });
  it("proportions gardées : un seul bord décide, le rapport reste juste", () => {
    const { ctx, rect } = setup();
    const a = rect(100, 100, 200, 180);
    rect(400, 900, 560, 990);
    const al = startAlign(ctx, [a]);
    const m = al.resize("se", 196, 10, true)!;
    const b = transformBounds(m, box);
    expect(b.x1).toBeCloseTo(400, 9);
    expect((b.x1 - b.x0) / (b.y1 - b.y0)).toBeCloseTo(100 / 80, 9);
    expect(al.lines(m, "se")).toHaveLength(1);
  });
  it("un objet aligné sur le bord fixe n'aplatit pas celui qu'on tire ; Alt ou aimant éteint : null", () => {
    const { ctx, rect, setAlt } = setup();
    const a = rect(100, 100, 200, 180);
    rect(50, 500, 100, 503);
    const al = startAlign(ctx, [a]);
    expect(al.resize("e", -98, 0, false)).toBeNull();
    setAlt(true);
    expect(al.resize("e", 196, 0, false)).toBeNull();
    const off = setup(null);
    expect(startAlign(off.ctx, [off.rect(100, 100, 200, 180)]).resize("e", 196, 0, false)).toBeNull();
  });
});

describe("OT70 : pose", () => {
  it("la boîte posée s'accroche à un objet proche, sinon à la grille ; aimant éteint : rien", () => {
    const s = setup(grid(true));
    s.rect(413, 1000, 473, 1040);
    expect(alignBox(s.ctx, s.page, { x0: 410, y0: 83, x1: 490, y1: 163 })).toEqual([3, -3]);
    s.setAlt(true);
    expect(alignBox(s.ctx, s.page, { x0: 410, y0: 83, x1: 490, y1: 163 })).toEqual([0, 0]);
    const off = setup(grid(false));
    off.rect(413, 1000, 473, 1040);
    expect(alignBox(off.ctx, off.page, { x0: 410, y0: 83, x1: 490, y1: 163 })).toEqual([0, 0]);
  });
});

describe("OT73 : ce qui est caché à la classe n'aligne rien", () => {
  it("un objet entier sous le rideau n'est plus un repère ; à moitié découvert, ou rideau rangé, il l'est", () => {
    const { core, page, ctx, rect } = setup();
    const a = rect(100, 100, 200, 180);
    rect(400, 500, 560, 700);
    const curtain = (top: number | null): void => void core.apply({ type: "SetCurtain", page, curtain: { top, bottom: null, left: null, right: null } });
    curtain(450);
    expect(startAlign(ctx, [a]).move(305, 20)).toEqual([305, 20]);
    curtain(600);
    expect(startAlign(ctx, [a]).move(305, 20)).toEqual([300, 20]);
    core.apply({ type: "SetCurtain", page, curtain: null });
    expect(startAlign(ctx, [a]).move(305, 20)).toEqual([300, 20]);
  });
});
