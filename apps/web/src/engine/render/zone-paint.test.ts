// OK25 (D7) : peinture d'une zone quadrillée — lignes du cœur demandées une fois par clé, matrice provisoire composée.
import { describe, expect, it } from "vitest";
import type { GridLines, GridView, Matrix } from "../../core/api";
import type { ZoneElement } from "../../grid-zone";
import { IDENTITY } from "../camera";
import { MIN_DOT_PX, MIN_GRID_PX } from "./grid-paint";
import { paintZone, ZONE_CACHE_MAX, ZoneLinesCache } from "./zone-paint";

const G: GridView = { visible: true, snap: true, above: false, levels: [] };
const LINES: GridLines = { above: false, levels: [{ color: "#94a3b8", line: "solid", alpha: 1, lineWidth: 1, segments: [0, 0, 10, 0], dots: [] }] };
const zone = (transform: Matrix): ZoneElement => ({ id: "z", kind: "image", transform, image: { asset: "x", w: 40, h: 30 }, zone: G }) as ZoneElement;

function fakeCtx() {
  const ops: string[] = [];
  const ctx = new Proxy({}, { get: (_t, k) => (typeof k === "string" && ["save", "restore", "setTransform", "beginPath", "moveTo", "lineTo", "stroke", "fillRect", "setLineDash"].includes(k) ? () => void ops.push(k) : undefined), set: () => true });
  return { ctx: ctx as unknown as CanvasRenderingContext2D, ops };
}

describe("zone-paint (OK25)", () => {
  it("cache : une demande par grille, matrice, boîte et zoom ; pas minimaux en unités de page", () => {
    const asked: unknown[][] = [];
    const cache = new ZoneLinesCache((...a) => { asked.push(a); return LINES; });
    expect(cache.get(G, [1, 0, 0, 1, 0, 0], 40, 30, 2)).toBe(LINES);
    cache.get(G, [1, 0, 0, 1, 0, 0], 40, 30, 2);
    expect(asked).toEqual([[G, [1, 0, 0, 1, 0, 0], 40, 30, MIN_GRID_PX / 2, MIN_DOT_PX / 2]]);
    for (let i = 0; i < ZONE_CACHE_MAX + 1; i++) cache.get(G, [1, 0, 0, 1, i, 0], 40, 30, 2);
    cache.get(G, [1, 0, 0, 1, 0, 0], 40, 30, 2);
    // 1 + 63 nouvelles (i = 0 déjà là), le cache plein repart de zéro à i = 64, puis la première clé est redemandée.
    expect(asked.length).toBe(ZONE_CACHE_MAX + 2);
  });
  it("paintZone : matrice provisoire composée avant la sienne, lignes peintes", () => {
    const seen: Matrix[] = [];
    const cache = new ZoneLinesCache((_g, m) => { seen.push(m); return LINES; });
    const { ctx, ops } = fakeCtx();
    paintZone(ctx, zone([1, 0, 0, 1, 100, 50]), [1, 0, 0, 1, 7, 3], { camera: IDENTITY, sx: 1, sy: 1, dpr: 1 }, cache);
    expect(seen).toEqual([[1, 0, 0, 1, 107, 53]]);
    expect(ops).toContain("stroke");
  });
  it("grille invisible (lignes nulles) : rien de peint", () => {
    const { ctx, ops } = fakeCtx();
    paintZone(ctx, zone([1, 0, 0, 1, 0, 0]), null, { camera: IDENTITY, sx: 1, sy: 1, dpr: 1 }, new ZoneLinesCache(() => null));
    expect(ops).toEqual([]);
  });
});
