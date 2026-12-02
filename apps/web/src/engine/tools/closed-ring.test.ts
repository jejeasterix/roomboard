import { describe, expect, it } from "vitest";
import { realCore } from "../../test-support/real-core";
import type { ShapeElement } from "../../core/api";
import type { Pt } from "../../core/shapes";
import { worldPoints } from "./line-points";
import { ringBox, writeClosedRing } from "./closed-ring";

const PEN = { color: "#000000", width: 4 };

function setup() {
  const doc = realCore.blank();
  const page = doc.pageIds()[0]!;
  let inserts = 0;
  const ctx = {
    doc,
    insert: (src: typeof doc) => {
      inserts++;
      return doc.insertFragment(src, page, 0, 0);
    },
  };
  return { doc, page, ctx, inserts: () => inserts };
}

describe("OH47 closed-ring (DA-1)", () => {
  it("OH47 writeClosedRing : une ligne fermée aux sommets donnés, insérée en une transaction, une étape", () => {
    const { doc, page, ctx, inserts } = setup();
    const ring: Pt[] = [[0, 0], [100, 0], [50, -80]];
    const ch = writeClosedRing(ctx, page, ring, PEN, "#ffec99");
    expect(ch).not.toBeNull();
    expect(inserts()).toBe(1);
    const id = ch!.ids[0]!;
    const v = doc.element(id) as ShapeElement;
    expect(v.kind).toBe("shape");
    expect(v.shape.shape).toBe("line");
    expect(v.shape.polygon).toBe(true);
    expect(v.shape.fill).toBe("#ffec99");
    const pts = worldPoints(v);
    expect(pts).toHaveLength(3);
    pts.forEach((p, k) => {
      expect(p[0]).toBeCloseTo(ring[k]![0], 6);
      expect(p[1]).toBeCloseTo(ring[k]![1], 6);
    });
    doc.undo();
    expect(doc.element(id)).toBeNull();
    expect(doc.elementIds(page)).toEqual([]);
  });
  it("OH47 writeClosedRing : sans insert, null et rien d'écrit ; refus du cœur (2 sommets), null et rien d'écrit", () => {
    const { doc, page, ctx } = setup();
    expect(writeClosedRing({ doc }, page, [[0, 0], [10, 0], [0, 10]], PEN, null)).toBeNull();
    expect(writeClosedRing(ctx, page, [[0, 0], [10, 10]], PEN, null)).toBeNull();
    expect(doc.elementIds(page)).toEqual([]);
  });
  it("OH47 ringBox : boîte des sommets", () => {
    expect(ringBox([[3, 4], [-1, 9], [5, 0]])).toEqual([-1, 0, 5, 9]);
  });
});
