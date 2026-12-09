// OH13 F1 (loupe sur fond PDF) : `paintView` demande les tuiles du seul disque de la loupe, au palier de sa toile (dpr compté
// une fois : il est déjà dans `scale`), dans le couloir de la loupe (sa repeinte n'annule rien de l'écran).
import { describe, expect, it } from "vitest";

import type { Camera } from "../camera";
import { visibleGridRect } from "../page";
import { Canvas2DRenderer } from "./canvas2d";
import { asCtx, FakeCtx } from "./fake-ctx";
import { levelFor, type TileView } from "./pdf-tiles";
import type { BackdropPainter, PageView } from "./renderer";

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
