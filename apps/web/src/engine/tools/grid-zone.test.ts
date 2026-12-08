// OK25 (D13, D16) : outil Zone quadrillée — glisser un rectangle, geste minuscule, Entrée au centre de la vue.
import { describe, expect, it } from "vitest";
import type { Bounds } from "../../core/api";
import { realCore } from "../../test-support/real-core";
import { IDENTITY } from "../camera";
import type { KeyLike } from "../input/keys";
import type { InputSample } from "../input/sampler";
import { createGridZoneTool } from "./grid-zone";
import type { ToolContext } from "./tool";

const key = (k: string, mods: Partial<KeyLike> = {}): KeyLike => ({ key: k, ctrlKey: false, metaKey: false, shiftKey: false, altKey: false, isComposing: false, target: null, ...mods });
const at = (x: number, y: number): InputSample => ({ x, y, pressure: 0.5, tiltX: 0, tiltY: 0, t: 0 });

function setup() {
  const doc = realCore.blank();
  const placed: (Bounds | readonly [number, number])[] = [];
  const ctx: ToolContext = {
    doc,
    page: () => doc.pageIds()[0] ?? "",
    camera: () => IDENTITY,
    run: () => null,
    viewCenter: () => [960, 540],
    placeZone: (r) => void placed.push(r),
  };
  return { tool: createGridZoneTool(ctx), placed };
}

describe("outil Zone quadrillée (OK25)", () => {
  it("glisser : une zone au rectangle tiré, normalisé ; aperçu pendant le geste", () => {
    const s = setup();
    s.tool.begin(1, [at(300, 200)]);
    s.tool.extend(1, [at(100, 50)], []);
    expect(s.tool.active()).toBe(true);
    expect(s.tool.live().overlay?.shapes).toHaveLength(1);
    s.tool.close(1, "end");
    expect(s.placed).toEqual([{ x0: 100, y0: 50, x1: 300, y1: 200 }]);
    expect(s.tool.active()).toBe(false);
  });
  it("geste minuscule ou annulé : rien", () => {
    const s = setup();
    s.tool.begin(1, [at(10, 10)]);
    s.tool.extend(1, [at(12, 11)], []);
    s.tool.close(1, "end");
    s.tool.begin(2, [at(10, 10)]);
    s.tool.extend(2, [at(300, 300)], []);
    s.tool.close(2, "cancel");
    expect(s.placed).toEqual([]);
  });
  it("Entrée : une zone au centre de la vue ; tenue prise sans effet ; Ctrl+Entrée non prise", () => {
    const s = setup();
    expect(s.tool.key(key("Enter"))).toBe(true);
    expect(s.placed).toEqual([[960, 540]]);
    expect(s.tool.key(key("Enter", { repeat: true }))).toBe(true);
    expect(s.tool.key(key("Enter", { ctrlKey: true }))).toBe(false);
    expect(s.tool.key(key("a"))).toBe(false);
    expect(s.placed).toHaveLength(1);
  });
});
