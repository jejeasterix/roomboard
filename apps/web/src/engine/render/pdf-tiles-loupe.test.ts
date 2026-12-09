// OH13 F1 (loupe sur fond PDF) : la loupe a son couloir dans le cache de tuiles ; sa repeinte n'annule jamais les rendus
// demandés par l'écran, et l'écran n'annule pas les siens.
import { describe, expect, it, vi } from "vitest";
import type { Camera } from "../camera";
import type { PdfFile, TileRect } from "./pdf-port";
import { createPdfTiles, type PdfBackdrop } from "./pdf-tiles";

interface Call { readonly scale: number; readonly px: TileRect; readonly signal: AbortSignal }
function harness() {
  const calls: Call[] = [];
  const file = {
    renderTile: (_page: number, scale: number, px: TileRect, signal: AbortSignal) => {
      calls.push({ scale, px, signal });
      return new Promise<never>(() => undefined);
    },
    destroy: () => undefined,
  } as unknown as PdfFile;
  const tiles = createPdfTiles(() => Promise.resolve(file), vi.fn());
  const ctx = { drawImage: vi.fn() } as unknown as CanvasRenderingContext2D;
  const b: PdfBackdrop = { asset: "a", page: 1, w: 1000, rect: { x0: 0, y0: 0, x1: 1000, y1: 1000 } };
  return { calls, tiles, ctx, b };
}
const SCREEN: Camera = { zoom: 1, tx: 0, ty: 0 };
const SCREEN_VIEW = { w: 1000, h: 600, dpr: 1 };
/** Disque de la loupe : monde (400, 200)-(500, 300) à 4 px de toile par unité. */
const LOUPE: Camera = { zoom: 4, tx: -1600, ty: -800 };
const LOUPE_VIEW = { w: 400, h: 400, dpr: 1 };

describe("pdf-tiles — couloir de la loupe (OH13 F1)", () => {
  it("F1 repeinte de la loupe : les rendus en cours de l'écran ne sont pas annulés", async () => {
    const t = harness();
    t.tiles.paint(t.ctx, t.b, SCREEN, SCREEN_VIEW);
    await Promise.resolve();
    await Promise.resolve();
    t.tiles.paint(t.ctx, t.b, SCREEN, SCREEN_VIEW);
    expect(t.calls).toHaveLength(1);
    t.tiles.paint(t.ctx, t.b, LOUPE, LOUPE_VIEW, "loupe");
    expect(t.calls[0]!.signal.aborted).toBe(false);
    expect(t.calls.length).toBeGreaterThan(1);
    expect(t.calls.slice(1).every((c) => c.scale === 4)).toBe(true);
  });
  it("F1 repeinte de l'écran : les rendus en cours de la loupe ne sont pas annulés", async () => {
    const t = harness();
    t.tiles.paint(t.ctx, t.b, SCREEN, SCREEN_VIEW);
    await Promise.resolve();
    await Promise.resolve();
    t.tiles.paint(t.ctx, t.b, LOUPE, LOUPE_VIEW, "loupe");
    const mine = t.calls.length;
    expect(mine).toBeGreaterThan(0);
    t.tiles.paint(t.ctx, t.b, SCREEN, SCREEN_VIEW);
    expect(t.calls.slice(0, mine).every((c) => !c.signal.aborted)).toBe(true);
  });
  it("F1 la loupe abandonne ses propres rendus sortis de son disque, jamais ceux de l'écran", async () => {
    const t = harness();
    t.tiles.paint(t.ctx, t.b, SCREEN, SCREEN_VIEW);
    await Promise.resolve();
    await Promise.resolve();
    t.tiles.paint(t.ctx, t.b, SCREEN, SCREEN_VIEW);
    t.tiles.paint(t.ctx, t.b, LOUPE, LOUPE_VIEW, "loupe");
    const loupe = t.calls.slice(1);
    // Loupe déplacée loin : ses anciennes demandes tombent, celle de l'écran reste.
    t.tiles.paint(t.ctx, t.b, { zoom: 4, tx: -3200, ty: -2800 }, LOUPE_VIEW, "loupe");
    expect(loupe.every((c) => c.signal.aborted)).toBe(true);
    expect(t.calls[0]!.signal.aborted).toBe(false);
  });
});
