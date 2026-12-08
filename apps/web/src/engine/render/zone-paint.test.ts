// OK25 (D7) : peinture d'une zone quadrillée — lignes du cœur demandées une fois par clé, matrice provisoire composée.
import { describe, expect, it } from "vitest";
import type { GridLines, GridView, Matrix } from "../../core/api";
import type { ZoneElement } from "../../grid-zone";
import { IDENTITY } from "../camera";
import { MIN_DOT_PX, MIN_GRID_PX } from "./grid-paint";
import { zoneEdge } from "../../grid-zone";
import { paintZone, ZONE_CACHE_MAX, ZoneLinesCache } from "./zone-paint";

const G: GridView = { visible: true, snap: true, above: false, levels: [] };
const LINES: GridLines = { above: false, levels: [{ color: "#94a3b8", line: "solid", alpha: 1, lineWidth: 1, segments: [0, 0, 10, 0], dots: [] }] };
const zone = (transform: Matrix): ZoneElement => ({ id: "z", kind: "image", transform, image: { asset: "x", w: 40, h: 30 }, zone: G }) as ZoneElement;

function fakeCtx() {
  const ops: string[] = [];
  const ctx = new Proxy({}, { get: (_t, k) => (typeof k === "string" && ["save", "restore", "setTransform", "transform", "beginPath", "moveTo", "lineTo", "stroke", "fillRect", "setLineDash"].includes(k) ? () => void ops.push(k) : undefined), set: () => true });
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
    paintZone(ctx, zone([1, 0, 0, 1, 100, 50]), [1, 0, 0, 1, 7, 3], { camera: IDENTITY, sx: 1, sy: 1, dpr: 1, fill: "#ffffff" }, cache);
    expect(seen).toEqual([[1, 0, 0, 1, 107, 53]]);
    expect(ops).toContain("stroke");
    // D19 : le fond de la zone (couleur de la page) d'abord, puis les lignes.
    expect(ops.indexOf("fillRect")).toBeLessThan(ops.indexOf("stroke"));
  });
  it("bord : quatre côtés de la boîte placée, couleur et épaisseur du premier niveau ; grille invisible : aucun", () => {
    const g: GridView = { ...G, levels: [{ kind: "squares", spacingX: 10, spacingY: 10, originX: 0, originY: 0, color: "#123456", line: "dashed", lineWidth: 2, snap: true, visible: true }] };
    const e = zoneEdge(g, [2, 0, 0, 2, 10, 20], 5, 4);
    expect(e?.levels[0]).toMatchObject({ color: "#123456", line: "solid", lineWidth: 2 });
    expect(e?.levels[0]?.segments).toEqual([10, 20, 20, 20, 20, 20, 20, 28, 20, 28, 10, 28, 10, 28, 10, 20]);
    expect(zoneEdge({ ...g, visible: false }, [1, 0, 0, 1, 0, 0], 1, 1)).toBeNull();
    expect(zoneEdge(G, [1, 0, 0, 1, 0, 0], 1, 1)).toBeNull();
  });
  it("M1 : zone cachée (opacité 0) : rien de peint ; à 50 % : lignes à demi-alpha", () => {
    const { ctx, ops } = fakeCtx();
    paintZone(ctx, { ...zone([1, 0, 0, 1, 0, 0]), look: { opacity: 0 } }, null, { camera: IDENTITY, sx: 1, sy: 1, dpr: 1, fill: "#ffffff" }, new ZoneLinesCache(() => LINES));
    expect(ops).toEqual([]);
    const seen: number[] = [];
    const rec = new Proxy({}, { get: (_t, k) => (k === "stroke" ? () => void 0 : typeof k === "string" && k !== "globalAlpha" ? () => void 0 : undefined), set: (_t, k, v) => { if (k === "globalAlpha") seen.push(v as number); return true; } }) as unknown as CanvasRenderingContext2D;
    paintZone(rec, { ...zone([1, 0, 0, 1, 0, 0]), look: { opacity: 50 } }, null, { camera: IDENTITY, sx: 1, sy: 1, dpr: 1, fill: "#ffffff" }, new ZoneLinesCache(() => LINES));
    expect(seen.every((a) => a <= 0.5)).toBe(true);
    expect(seen.length).toBeGreaterThan(0);
  });
  it("grille invisible (lignes nulles) : le fond seul", () => {
    const { ctx, ops } = fakeCtx();
    paintZone(ctx, zone([1, 0, 0, 1, 0, 0]), null, { camera: IDENTITY, sx: 1, sy: 1, dpr: 1, fill: "#ffffff" }, new ZoneLinesCache(() => null));
    expect(ops.filter((o) => o === "stroke" || o === "lineTo")).toEqual([]);
  });
});
