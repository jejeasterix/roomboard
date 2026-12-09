import { describe, expect, it, vi } from "vitest";
import type { CoverCommand } from "../core/api";
import { realCore } from "../test-support/real-core";
import { createCoverHost, type CoverBoard } from "./cover-host";

function board(): CoverBoard & { writes: CoverCommand[] } {
  const doc = realCore.blank();
  const page = doc.pageIds()[0]!;
  const writes: CoverCommand[] = [];
  return {
    writes,
    doc,
    stage: { clientWidth: 1000, clientHeight: 600 },
    engine: {
      camera: () => ({ zoom: 1, tx: 0, ty: 0 }),
      state: () => ({ page, version: doc.version() }) as ReturnType<CoverBoard["engine"]["state"]>,
      writeCover: vi.fn((cmd: CoverCommand) => {
        writes.push(cmd);
        doc.apply(cmd);
        return true;
      }),
    },
  };
}

describe("hôte des caches (OH13, #31, 0368)", () => {
  it("OH13 Rideau : lancé sans bord, focus demandé ; second toucher : retiré", () => {
    const h = createCoverHost();
    const b = board();
    h.toggle(b, "curtain");
    expect(b.writes.at(-1)).toMatchObject({ type: "SetCurtain", curtain: { top: null, bottom: null, left: null, right: null } });
    expect(h.of(b).focus()).toBe("curtain");
    expect(h.flags(b, b.engine.state())).toEqual({ curtain: true, spotlight: false, magnifier: false });
    h.toggle(b, "curtain");
    expect(b.writes.at(-1)).toMatchObject({ type: "SetCurtain", curtain: null });
    expect(h.flags(b, b.engine.state()).curtain).toBe(false);
  });
  it("OH13 Projecteur : rond de 400 au centre de la vue ; second toucher : retiré", () => {
    const h = createCoverHost();
    const b = board();
    h.toggle(b, "spotlight");
    expect(b.writes.at(-1)).toMatchObject({ type: "SetSpotlight", spotlight: { shape: "round", x: 300, y: 100, w: 400, h: 400 } });
    expect(h.of(b).focus()).toBe("spotlight");
    h.toggle(b, "spotlight");
    expect(b.writes.at(-1)).toMatchObject({ type: "SetSpotlight", spotlight: null });
  });
  it("OH13 Loupe : outil de la séance, par onglet, jamais écrite dans le document", () => {
    const h = createCoverHost();
    const a = board();
    const c = board();
    h.toggle(a, "magnifier");
    expect(h.of(a).loupe()).toEqual({ x: 500, y: 300, r: 120, zoom: 2 });
    expect(h.of(c).loupe()).toBeNull();
    expect(h.flags(a, a.engine.state()).magnifier).toBe(true);
    expect(a.writes).toEqual([]);
    h.toggle(a, "magnifier");
    expect(h.of(a).loupe()).toBeNull();
  });
});
