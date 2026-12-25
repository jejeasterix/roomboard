// OI68 (T4) : outil Cadre — glisser, geste minuscule, chevauchement, Entrée et Maj+Entrée (A4).
import { describe, expect, it } from "vitest";
import type { Bounds } from "../../core/api";
import { realCore } from "../../test-support/real-core";
import { IDENTITY } from "../camera";
import { frameTemplateFor } from "../frame-template";
import { addFrame, FRAME_OVERLAP_MESSAGE, type FrameShape, type A4Orientation } from "../frames";
import type { KeyLike } from "../input/keys";
import type { InputSample } from "../input/sampler";
import { createFrameTool } from "./frame";
import type { ToolContext } from "./tool";

const key = (k: string, mods: Partial<KeyLike> = {}): KeyLike => ({ key: k, ctrlKey: false, metaKey: false, shiftKey: false, altKey: false, isComposing: false, target: null, ...mods });
const at = (x: number, y: number): InputSample => ({ x, y, pressure: 0.5, tiltX: 0, tiltY: 0, t: 0 });

function setup(blocked = false) {
  const doc = realCore.blank();
  // Chevauchement : un cadre déjà posé sur (0,0)-(500,500), le glisser (10,10)-(110,90) le recouvre.
  if (blocked) addFrame(doc, frameTemplateFor(realCore), doc.pageIds()[0] ?? "", "free", { x0: 0, y0: 0, x1: 500, y1: 500 }, { steps: 0 });
  const added: { shape: FrameShape; rect: Bounds }[] = [];
  const a4: A4Orientation[] = [];
  const notices: string[] = [];
  const done: string[] = [];
  const ctx: ToolContext = {
    doc,
    page: () => doc.pageIds()[0] ?? "",
    camera: () => IDENTITY,
    run: () => null,
    notice: (m) => void notices.push(m),
    labelDone: (id) => void done.push(id),
    addFrame: (shape, rect) => {
      added.push({ shape, rect });
      return "f1";
    },
    placeA4: (o) => {
      a4.push(o);
      return "f2";
    },
  };
  return { doc, tool: createFrameTool(ctx), added, a4, notices, done };
}

describe("OI68 outil Cadre", () => {
  it("OI68 glisser pose un cadre libre au rectangle (addFrame appelé une fois, rect normalisé)", () => {
    const s = setup();
    s.tool.begin(1, [at(300, 200)]);
    s.tool.extend(1, [at(100, 50)], []);
    s.tool.close(1, "end");
    expect(s.added).toHaveLength(1);
    expect(s.added[0]!.shape).toBe("free");
    const r = s.added[0]!.rect;
    expect(r.x0).toBeLessThan(r.x1);
    expect(r.y0).toBeLessThan(r.y1);
    expect(r.x1 - r.x0).toBe(200);
    expect(r.y1 - r.y0).toBe(150);
  });
  it("OT70 : aimant allumé : les coins du cadre sur la grille, à l'aperçu et à l'écrit ; éteint : libres", () => {
    for (const snap of [true, false]) {
      const s = setup();
      const level = { kind: "squares", spacingX: 40, spacingY: 40, originX: 0, originY: 0, color: "#ccc", line: "solid", lineWidth: 1, visible: true, snap: true };
      s.doc.apply({ type: "SetGrid", page: s.doc.pageIds()[0]!, grid: { visible: false, snap, above: false, levels: [level] } } as never);
      s.tool.begin(1, [at(83, 77)]);
      s.tool.extend(1, [at(318, 237)], []);
      const want = snap ? { x0: 80, y0: 80, x1: 320, y1: 240 } : { x0: 83, y0: 77, x1: 318, y1: 237 };
      expect(s.tool.live().overlay?.shapes[0]).toMatchObject(want);
      s.tool.close(1, "end");
      expect(s.added[0]!.rect).toEqual(want);
    }
  });
  it("OI68 aperçu : rectangle gris fin pendant le glisser", () => {
    const s = setup();
    s.tool.begin(1, [at(10, 10)]);
    s.tool.extend(1, [at(110, 90)], []);
    const live = s.tool.live();
    expect(live.overlay?.shapes).toHaveLength(1);
    expect(live.overlay?.shapes[0]).toMatchObject({ shape: "rect", fill: null, style: { color: "#888888", width: 1 } });
  });
  it("OI68 geste minuscule : rien", () => {
    const s = setup();
    s.tool.begin(1, [at(10, 10)]);
    s.tool.extend(1, [at(12, 90)], []);
    s.tool.close(1, "end");
    expect(s.added).toHaveLength(0);
    expect(s.notices).toHaveLength(0);
  });
  it("OI68 chevauchement : notice « Deux cadres ne peuvent pas se chevaucher. », addFrame jamais appelé", () => {
    const s = setup(true);
    s.tool.begin(1, [at(10, 10)]);
    s.tool.extend(1, [at(110, 90)], []);
    s.tool.close(1, "end");
    expect(s.added).toHaveLength(0);
    expect(s.notices).toEqual([FRAME_OVERLAP_MESSAGE]);
  });
  it("OI68 Entrée : placeA4(portrait), sans labelDone (l'outil Cadre reste choisi, décision de l'essai navigateur)", () => {
    const s = setup();
    expect(s.tool.key(key("Enter"))).toBe(true);
    expect(s.a4).toEqual(["portrait"]);
    expect(s.done).toEqual([]);
  });
  it("OI68 Maj+Entrée : paysage ; Ctrl+Entrée non prise ; répétition prise sans effet", () => {
    const s = setup();
    expect(s.tool.key(key("Enter", { shiftKey: true }))).toBe(true);
    expect(s.a4).toEqual(["landscape"]);
    expect(s.tool.key(key("Enter", { ctrlKey: true }))).toBe(false);
    expect(s.tool.key(key("Enter", { repeat: true }))).toBe(true);
    expect(s.a4).toEqual(["landscape"]);
  });
});
