// OI68 (T5) : glisser un cadre — membres emportés (D8), cible (D32), chevauchement (D5, D9), A4 proportionné (D9).
import { describe, expect, it } from "vitest";
import type { Bounds, Matrix } from "../../core/api";
import { realCore } from "../../test-support/real-core";
import { frameTemplateFor } from "../frame-template";
import { addFrame, frameAwareDoc, type FrameShape } from "../frames";
import { createFrameDrop } from "./frame-drop";
import type { ToolContext } from "./tool";

const move = (dx: number, dy: number): Matrix => [1, 0, 0, 1, dx, dy];

function setup() {
  const base = realCore.blank();
  const page = base.pageIds()[0] ?? "";
  const template = frameTemplateFor(realCore);
  const doc = frameAwareDoc(base, () => ({ zoom: 1, touch: false }));
  const ctx: ToolContext = {
    doc,
    page: () => page,
    camera: () => ({ zoom: 1, tx: 0, ty: 0 }),
    run: (cmd) => doc.apply(cmd),
  };
  const frame = (shape: FrameShape, r: Bounds): string => addFrame(base, template, page, shape, r, { steps: 0 }).id;
  const rect = (x0: number, y0: number, x1: number, y1: number): string =>
    doc.apply({ type: "AddShape", page, shape: "rect", x0, y0, x1, y1, style: { color: "#000000", width: 4 }, fill: null }).ids[0] ?? "";
  return { doc, page, ctx, frame, rect, drop: createFrameDrop(ctx) };
}

describe("OI68 frame-drop", () => {
  it("OI68 carried : cadre + membres, sans cadre : sélection", () => {
    const { frame, rect, drop } = setup();
    const f = frame("free", { x0: 100, y0: 100, x1: 500, y1: 400 });
    const inside = rect(150, 150, 250, 250);
    const outside = rect(700, 150, 800, 250);
    expect(drop.carried([f])).toEqual([f, inside]);
    expect(drop.carried([outside])).toEqual([outside]);
    expect(drop.carried([inside])).toEqual([inside]);
  });

  it("OI68 target : centre dans un cadre → son rect ; sélection contenant un cadre → null", () => {
    const { frame, rect, drop } = setup();
    const f = frame("free", { x0: 100, y0: 100, x1: 500, y1: 400 });
    const r = rect(700, 150, 800, 250);
    expect(drop.target([r], move(-450, 50))).toEqual({ x0: 100, y0: 100, x1: 500, y1: 400 });
    expect(drop.target([r], move(10, 0))).toBeNull();
    expect(drop.target([f], move(10, 0))).toBeNull();
    expect(drop.target([f, r], move(-450, 50))).toBeNull();
  });

  it("OI68 clash : déplacé sur un autre cadre → boîte ; à côté → null", () => {
    const { frame, drop } = setup();
    const a = frame("free", { x0: 100, y0: 100, x1: 500, y1: 400 });
    frame("free", { x0: 600, y0: 100, x1: 1000, y1: 400 });
    expect(drop.clash([a], move(300, 0))).toEqual({ x0: 400, y0: 100, x1: 800, y1: 400 });
    expect(drop.clash([a], move(0, 400))).toBeNull();
    // Bords qui se touchent : pas de chevauchement (D5).
    expect(drop.clash([a], move(100, 0))).toBeNull();
  });

  it("OI68 keepsRatio : A4 seul vrai, libre faux, A4 + forme faux", () => {
    const { frame, rect, drop } = setup();
    const a4 = frame("portrait", { x0: 100, y0: 100, x1: 310, y1: 397 });
    const free = frame("free", { x0: 600, y0: 100, x1: 900, y1: 300 });
    const r = rect(150, 150, 200, 200);
    expect(drop.keepsRatio([a4])).toBe(true);
    expect(drop.keepsRatio([free])).toBe(false);
    expect(drop.keepsRatio([a4, r])).toBe(false);
    expect(drop.keepsRatio([r])).toBe(false);
  });

  it("OI68 cache : relu après une écriture (version)", () => {
    const { frame, rect, drop } = setup();
    const f = frame("free", { x0: 100, y0: 100, x1: 500, y1: 400 });
    expect(drop.carried([f])).toEqual([f]);
    const r = rect(150, 150, 250, 250);
    expect(drop.carried([f])).toEqual([f, r]);
  });
});
