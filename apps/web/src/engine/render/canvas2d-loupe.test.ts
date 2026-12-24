// OH13 F1 (loupe sur fond PDF) : `paintView` demande les tuiles du seul disque de la loupe, au palier de sa toile (dpr compté
// une fois : il est déjà dans `scale`), dans le couloir de la loupe (sa repeinte n'annule rien de l'écran).
import { describe, expect, it } from "vitest";

import type { Camera } from "../camera";
import { visibleGridRect } from "../page";
import { Canvas2DRenderer } from "./canvas2d";
import { asCtx, FakeCtx } from "./fake-ctx";
import { levelFor, type TileView } from "./pdf-tiles";
import type { Bounds, Change, ElementView } from "../../core/api";
import type { BackdropPainter, PageView, SceneSource } from "./renderer";

describe("Canvas2DRenderer.paintView — fond PDF de la loupe (OH13 F1)", () => {
  it("F1 palier compté une fois, vue = le disque de la loupe, couloir de la loupe", () => {
    const calls: { camera: Camera; view: TileView; lane: unknown }[] = [];
    const backdrop: BackdropPainter = {
      paint: (...a: unknown[]) => {
        calls.push({ camera: a[2] as Camera, view: a[3] as TileView, lane: a[4] });
        return "pret";
      },
    };
    const r = new Canvas2DRenderer(asCtx(new FakeCtx()), null, { element: () => null, outline: () => null }, { backdrop });
    r.resize(1000, 600, 2);
    const rect = { x0: 400, y0: 200, x1: 500, y1: 300 };
    const page = {
      id: "p",
      elementIds: [],
      background: "#ffffff",
      grid: null,
      backdrop: { kind: "pdf-page", asset: "a", page: 1, w: 1000, rect: { x0: 0, y0: 0, x1: 1000, y1: 1000 } },
    } as unknown as PageView;
    // Loupe ×2 sur un écran dpr 2, caméra 1 : 4 px de la toile de la loupe par unité de page.
    r.paintView(asCtx(new FakeCtx()), page, rect, 4);
    expect(calls).toHaveLength(1);
    const c = calls[0]!;
    expect(levelFor(c.camera.zoom, c.view.dpr)).toBe(4);
    expect(visibleGridRect(c.camera, c.view.w, c.view.h)).toEqual(rect);
    expect(c.lane).toBe("loupe");
  });
});

describe("Canvas2DRenderer.paintView — traits hors du disque (OS11, U3-3)", () => {
  const square = new Float32Array([0, 0, 10, 0, 10, 10, 0, 10]);
  const path = (): Path2D => ({ moveTo() {}, lineTo() {}, closePath() {} }) as unknown as Path2D;
  const stroke = (id: string, x: number, color: string): ElementView => ({ id, kind: "stroke", transform: [1, 0, 0, 1, x, 0], style: { color, width: 4 } }) as unknown as ElementView;
  const page = (...ids: string[]) => ({ id: "p", elementIds: ids, background: "#ffffff", grid: null, backdrop: null }) as unknown as PageView;
  const change = (...ids: string[]): Change => ({ pages: ["p"], ids, removed: [], full: false, version: 2 });
  function make() {
    const at: Record<string, number> = { a: 20, b: 500, c: 60 };
    const color: Record<string, string> = { a: "#aa0000", b: "#00bb00", c: "#0000cc" };
    const read: string[] = [];
    const src: SceneSource = {
      element: (id) => (read.push(id), id in at ? stroke(id, at[id]!, color[id]!) : null),
      outline: () => square,
      bounds: ([id]): Bounds | null => (id === undefined ? null : { x0: at[id]!, y0: 0, x1: at[id]! + 10, y1: 10 }),
    };
    const r = new Canvas2DRenderer(asCtx(new FakeCtx()), null, src, { makePath: path });
    r.resize(1000, 600, 1);
    const fills = (rect: Bounds): string[] => {
      const c = new FakeCtx();
      read.length = 0;
      r.paintView(asCtx(c), page("a", "b", "c"), rect, 4);
      return c.log.filter((l) => l.startsWith("fill "));
    };
    return { r, at, read, fills };
  }
  const LEFT: Bounds = { x0: 0, y0: 0, x1: 100, y1: 100 };

  it("seuls les traits du disque sont peints, dans l'ordre ; ensuite, les autres ne sont même plus lus", () => {
    const { read, fills } = make();
    expect(fills(LEFT)).toEqual(["fill #aa0000", "fill #0000cc"]);
    expect(fills(LEFT)).toEqual(["fill #aa0000", "fill #0000cc"]);
    expect(read).toEqual(["a", "c"]);
  });

  it("un trait déplacé sous le disque y paraît ; un trait sorti n'y est plus", () => {
    const { r, at, fills } = make();
    fills(LEFT);
    at["b"] = 40;
    at["a"] = 700;
    r.invalidate(change("a", "b"));
    expect(fills(LEFT)).toEqual(["fill #00bb00", "fill #0000cc"]);
  });

  it("l'export peint tout : `paintContent` seul ne saute rien", () => {
    const { r } = make();
    const c = new FakeCtx();
    r.paintContent(asCtx(c), page("a", "b", "c"), LEFT, 4);
    expect(c.log.filter((l) => l.startsWith("fill "))).toHaveLength(3);
  });
});
