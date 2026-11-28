import { describe, expect, it } from "vitest";
import { asCtx, FakeCtx } from "./fake-ctx";
import { HALO_RADIUS_PX, paintTrace, TRACE_HALO_COLOR, TRACE_RING_COLOR, WITNESS_OFFSET_PX, WITNESS_RADIUS_PX } from "./trace-paint";

/** Faux contexte qui garde les arcs (centre, rayon). */
class ArcCtx extends FakeCtx {
  readonly arcs: [number, number, number][] = [];
  arc(x: number, y: number, r: number): void {
    this.arcs.push([x, y, r]);
    this.log.push(`arc ${x},${y},${r}`);
  }
}

describe("paintTrace (OG71, D22, D23)", () => {
  it("anneau violet sur le nœud visé, rayon en px d'écran (zoom 2)", () => {
    const c = new ArcCtx();
    paintTrace(asCtx(c), { ring: { x: 40, y: 80, r: 12 }, witness: null, halo: null, elastic: null }, 2);
    expect(c.arcs).toEqual([[40, 80, 6]]);
    expect(c.log).toContain(`stroke ${TRACE_RING_COLOR} 1`);
  });
  it("au doigt : pastille témoin 72 px d'écran au-dessus du contact, reliée à l'anneau", () => {
    const c = new ArcCtx();
    paintTrace(asCtx(c), { ring: { x: 40, y: 80, r: 28 }, witness: { x: 50, y: 90 }, halo: null, elastic: null }, 1);
    expect(c.arcs).toContainEqual([50, 90 - WITNESS_OFFSET_PX, WITNESS_RADIUS_PX]);
    expect(c.arcs).toContainEqual([50, 90 - WITNESS_OFFSET_PX, 3]);
    expect(c.path).toContainEqual(["M", 50, 90 - WITNESS_OFFSET_PX + WITNESS_RADIUS_PX]);
    expect(c.path).toContainEqual(["L", 40, 80 - 28]);
  });
  it("halo vert sur le premier sommet ; segment élastique en tirets", () => {
    const c = new ArcCtx();
    paintTrace(asCtx(c), { ring: { x: 0, y: 0, r: 12 }, witness: null, halo: { x: 0, y: 0 }, elastic: [0, 0, 120, 40] }, 1);
    expect(c.arcs).toContainEqual([0, 0, HALO_RADIUS_PX]);
    expect(c.log).toContain(`stroke ${TRACE_HALO_COLOR} 2`);
    expect(c.log).toContain("setLineDash 6,4");
    expect(c.path).toEqual(expect.arrayContaining([["M", 0, 0], ["L", 120, 40]]));
  });
});
