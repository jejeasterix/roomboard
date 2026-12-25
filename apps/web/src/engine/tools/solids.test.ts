import { describe, expect, it } from "vitest";
import { realCore } from "../../test-support/real-core";
import type { InputSample } from "../input/sampler";
import type { KeyLike } from "../input/keys";
import { createSolidsTool } from "./solids";
import type { ToolContext } from "./tool";

let clock = 0;
const at = (x: number, y: number): InputSample => ({ x, y, pressure: 0.5, tiltX: 0, tiltY: 0, t: (clock += 16) });
const enterKey = (o: Partial<KeyLike> = {}): KeyLike => ({ key: "Enter", ctrlKey: false, metaKey: false, shiftKey: false, altKey: false, isComposing: false, target: null, ...o });

function setup(view: boolean | readonly [number, number] = true) {
  const doc = realCore.blank();
  const page = doc.pageIds()[0]!;
  const posed: (readonly [number, number])[] = [];
  const ctx: ToolContext = {
    doc,
    page: () => page,
    camera: () => ({ zoom: 2, tx: 10, ty: 20 }),
    run: (cmd) => { try { return doc.apply(cmd); } catch { return null; } },
    insert: (src) => doc.insertFragment(src, page, 0, 0),
    poseSolid: (p) => { posed.push(p); },
    ...(view === false ? {} : { viewCenter: () => (view === true ? ([500, 400] as const) : view) }),
  };
  const draw = (x: number, y: number): void => void doc.apply({ type: "CommitStroke", page, points: new Float32Array([x - 5, y, 0.5, x + 5, y, 0.5]), style: { color: "#000000", width: 4 } });
  return { tool: createSolidsTool(ctx), posed, draw };
}

describe("OH49 outil Solides (#4)", () => {
  it("OH49 toucher : relâché sous le seuil, poseSolid une fois, au point monde", () => {
    const s = setup();
    s.tool.begin(1, [at(110, 220)]);
    s.tool.extend(1, [at(111, 221)], []);
    s.tool.close(1, "end");
    expect(s.posed).toHaveLength(1);
    // caméra : monde = (écran - t) / zoom
    expect(s.posed[0]![0]).toBeCloseTo((110 - 10) / 2, 6);
    expect(s.posed[0]![1]).toBeCloseTo((220 - 20) / 2, 6);
  });
  it("OT36 (C28) glisser au-delà du seuil : posé au milieu du geste", () => {
    const s = setup();
    s.tool.begin(1, [at(100, 100)]);
    s.tool.extend(1, [at(160, 140)], []);
    s.tool.close(1, "end");
    expect(s.posed).toEqual([[(130 - 10) / 2, (120 - 20) / 2]]);
  });
  it("OT36 (C28) glisser parti d'un objet : rien", () => {
    const s = setup();
    s.tool.begin(1, [at(100, 100)]);
    s.tool.close(1, "end");
    s.draw((100 - 10) / 2, (100 - 20) / 2);
    s.tool.begin(2, [at(100, 100)]);
    s.tool.extend(2, [at(160, 140)], []);
    s.tool.close(2, "end");
    expect(s.posed).toHaveLength(1);
  });
  it("OH49 geste annulé : rien n'est posé", () => {
    const s = setup();
    s.tool.begin(1, [at(100, 100)]);
    s.tool.close(1, "cancel");
    expect(s.posed).toEqual([]);
  });
  it("OH49 Entrée : pose au centre de la vue ; Entrée tenue : rien de plus ; autre touche : non prise", () => {
    const s = setup([320, 240]);
    expect(s.tool.key(enterKey())).toBe(true);
    expect(s.posed).toEqual([[320, 240]]);
    expect(s.tool.key(enterKey({ repeat: true }))).toBe(true);
    expect(s.posed).toHaveLength(1);
    expect(s.tool.key({ ...enterKey(), key: "a" })).toBe(false);
  });
  it("OH49 Entrée sans centre de vue : repli sur le coin du curseur, une pose", () => {
    const s = setup(false);
    expect(s.tool.key(enterKey())).toBe(true);
    expect(s.posed).toHaveLength(1);
  });
});
