// @vitest-environment happy-dom
import { describe, expect, it, vi } from "vitest";
import { createAssetStore } from "../core/asset-store";
import { realCore } from "../test-support/real-core";
import type { ExportCanvas } from "./pdf-overlay";
import { GRID_THUMB_WORLD, PAGE_IMAGE_SCALE, renderPageImage, renderPageThumb, renderThumbnail, THUMB_MAX, thumbSize, type ThumbDeps } from "./thumbnail";

function depsOf() {
  const painted: { rect: unknown; scale: number }[] = [];
  const sizes: [number, number][] = [];
  const released = vi.fn();
  const ctx = { fillStyle: "", fillRect: vi.fn() } as unknown as CanvasRenderingContext2D;
  const deps: ThumbDeps = {
    canvas: (w, h): ExportCanvas => {
      sizes.push([w, h]);
      return { ctx, png: async () => new Uint8Array([0x89, 0x50]), release: released };
    },
    painter: () => ({ paintContent: (_c, _p, rect, scale) => void painted.push({ rect, scale }) }),
    decode: async () => ({ width: 1, height: 1, close() {} }) as never,
  };
  return { deps, painted, sizes, released };
}

describe("C4 : vignette", () => {
  it("C4 : thumbSize garde le rapport, 128 px au plus grand côté", () => {
    expect(thumbSize({ x0: 0, y0: 0, x1: 256, y1: 128 })).toEqual({ w: 128, h: 64, scale: 0.5 });
    expect(thumbSize({ x0: 10, y0: 10, x1: 10, y1: 90 })).toEqual({ w: 1, h: 128, scale: 1.6 });
    expect(thumbSize({ x0: 5, y0: 5, x1: 5, y1: 5 })).toBeNull();
  });

  it("C4 : objets : boîte des éléments peinte à l'échelle de la vignette, toile libérée", async () => {
    const d = realCore.blank();
    const p = d.pageIds()[0]!;
    d.apply({ type: "CommitStroke", page: p, points: new Float32Array([0, 0, 0.5, 256, 128, 0.5]), style: { color: "#000000", width: 4 } });
    const { deps, painted, sizes, released } = depsOf();
    const box = d.bounds(d.elementIds(p))!;
    const blob = await renderThumbnail(d, createAssetStore(async () => "x"), "fragment", deps);
    expect(blob?.type).toBe("image/png");
    expect(Math.max(...sizes[0]!)).toBe(THUMB_MAX);
    expect(painted[0]!.rect).toEqual(box);
    expect(released).toHaveBeenCalledTimes(1);
  });

  it("C4 : grille : fenêtre monde 320 × 320 à 0,4", async () => {
    const d = realCore.blank();
    d.apply({ type: "SetGrid", page: d.pageIds()[0]!, grid: { visible: true, snap: false, above: false, levels: [{ kind: "squares", spacingX: 40, spacingY: 40, originX: 0, originY: 0, color: "#000000", line: "solid", lineWidth: 1, snap: false, visible: true }] } } as never);
    const { deps, painted, sizes } = depsOf();
    expect(await renderThumbnail(d, createAssetStore(async () => "x"), "grid", deps)).not.toBeNull();
    expect(sizes[0]).toEqual([THUMB_MAX, THUMB_MAX]);
    expect(painted[0]).toEqual({ rect: { x0: 0, y0: 0, x1: GRID_THUMB_WORLD, y1: GRID_THUMB_WORLD }, scale: THUMB_MAX / GRID_THUMB_WORLD });
  });

  it("C4 : objets sans élément : null, aucune toile", async () => {
    const { deps, sizes } = depsOf();
    expect(await renderThumbnail(realCore.blank(), createAssetStore(async () => "x"), "fragment", deps)).toBeNull();
    expect(sizes).toEqual([]);
  });
});

describe("personnalisation-1b : renderPageImage (Q20, Q29)", () => {
  const ABC = "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad";
  function pageDeps() {
    const fills: string[] = [];
    const sizes: [number, number][] = [];
    const draws: unknown[][] = [];
    const painted: { rect: unknown; scale: number }[] = [];
    const ctx = {
      fillStyle: "",
      fillRect: vi.fn(function (this: { fillStyle: string }) { fills.push(this.fillStyle); }),
      drawImage: vi.fn((...a: unknown[]) => void draws.push(a)),
    } as unknown as CanvasRenderingContext2D;
    const deps: ThumbDeps = {
      canvas: (w, h): ExportCanvas => {
        sizes.push([w, h]);
        return { ctx, png: async () => new Uint8Array([0x89, 0x50]), release: () => undefined };
      },
      painter: () => ({ paintContent: (_c, _p, rect, scale) => void painted.push({ rect, scale }) }),
      decode: async () => ({ width: 1000, height: 500, close() {} }) as never,
    };
    return { deps, fills, sizes, draws, painted };
  }

  it("page entière à l'échelle 2 (3840 × 2160) : couleur de la page puis contenu", async () => {
    const d = realCore.blank();
    const p = d.pageIds()[0]!;
    d.apply({ type: "ApplyBackground", pages: [p], color: "#2f3e46", backdrop: null, grid: null });
    const { deps, fills, sizes, painted } = pageDeps();
    const blob = await renderPageImage(d, createAssetStore(async () => "x"), p, PAGE_IMAGE_SCALE, deps);
    expect(blob?.type).toBe("image/png");
    expect(sizes).toEqual([[3840, 2160]]);
    expect(fills.at(-1)).toBe("#2f3e46");
    expect(painted).toEqual([{ rect: { x0: 0, y0: 0, x1: 1920, y1: 1080 }, scale: 2 }]);
  });

  it("fond image dessiné sur son rect, à l'échelle", async () => {
    const d = realCore.blank();
    const p = d.pageIds()[0]!;
    const assets = createAssetStore(async () => ABC);
    await assets.put(new Blob([new Uint8Array([1, 2, 3])], { type: "image/png" }));
    d.apply({ type: "SetBackdrop", page: p, backdrop: { asset: { id: ABC, name: "f.png", mime: "image/png", size: 3 }, w: 1000, h: 500, fit: "width" } });
    const { deps, draws } = pageDeps();
    await renderPageImage(d, assets, p, 0.25, deps);
    expect(draws).toHaveLength(1);
    expect(draws[0]!.slice(1)).toEqual([0, 0, 480, 240]);
  });

  it("page inconnue : null, aucune toile", async () => {
    const { deps, sizes } = pageDeps();
    expect(await renderPageImage(realCore.blank(), createAssetStore(async () => "x"), "nulle-part", 2, deps)).toBeNull();
    expect(sizes).toEqual([]);
  });
});

describe("miniature de page (DA4, DA7, T9)", () => {
  const assets = () => createAssetStore(async () => "x");
  const rectShape = (x0: number, y0: number, x1: number, y1: number) =>
    ({ type: "AddShape", shape: "rect", x0, y0, x1, y1, style: { color: "#000000", width: 4 }, fill: null }) as const;

  it("miniature infinie : cadre du contenu ; vide : 16:9", async () => {
    const d = realCore.blank("infinite");
    const p = d.pageIds()[0]!;
    d.apply({ ...rectShape(-400, -100, 600, 400), page: p });
    const box = d.bounds(d.elementIds(p))!;
    const a = depsOf();
    const out = await renderPageThumb(d, assets(), p, 200, a.deps);
    expect(out).toBeInstanceOf(Blob);
    expect(a.painted[0]).toEqual({ rect: box, scale: 200 / (box.x1 - box.x0) });
    expect(a.sizes[0]).toEqual([200, Math.round(((box.y1 - box.y0) * 200) / (box.x1 - box.x0))]);
    expect(a.released).toHaveBeenCalledTimes(1);

    const e = realCore.blank("infinite");
    const b = depsOf();
    await renderPageThumb(e, assets(), e.pageIds()[0]!, 192, b.deps);
    expect(b.sizes[0]).toEqual([192, 108]);
    expect(b.painted[0]?.rect).toEqual({ x0: 0, y0: 0, x1: 1920, y1: 1080 });
  });

  it("OT89 : miniature infinie et vignette élargies pour l'ombre d'un solide, pas pour un instantané d'avant", async () => {
    const boxes: unknown[] = [];
    for (const name of ["Cube.glb.png", "Cube.glb.ombre.png"]) {
      const d = realCore.blank("infinite");
      const p = d.pageIds()[0]!;
      d.apply({
        type: "AddModel3d", page: p, asset: { id: "aa".repeat(32), name: "Cube.glb", mime: "model/gltf-binary", size: 4 }, format: "glb", files: [], w: 100, h: 200,
        yaw: 0, pitch: 0, snapshot: { id: "bb".repeat(32), name, mime: "image/png", size: 4 }, matrix: [1, 0, 0, 1, 10, 20],
      });
      const a = depsOf();
      await renderPageThumb(d, assets(), p, 200, a.deps);
      await renderThumbnail(d, assets(), "fragment", a.deps);
      boxes.push(a.painted.map((x) => x.rect));
    }
    const [was, now] = [{ x0: 10, y0: 20, x1: 110, y1: 220 }, { x0: 10, y0: 20, x1: 140, y1: 280 }];
    expect(boxes).toEqual([[was, was], [now, now]]);
  });

  it("page : son cadre (1920 × 1080), contenu hors cadre compris dans le cadre seulement ; page inconnue : null", async () => {
    const d = realCore.blank();
    const p = d.pageIds()[0]!;
    d.apply({ ...rectShape(100, 100, 3000, 2500), page: p });
    const a = depsOf();
    await renderPageThumb(d, assets(), p, 384, a.deps);
    expect(a.sizes[0]).toEqual([384, 216]);
    expect(a.painted[0]).toEqual({ rect: { x0: 0, y0: 0, x1: 1920, y1: 1080 }, scale: 0.2 });
    expect(await renderPageThumb(d, assets(), "absente", 384, depsOf().deps)).toBeNull();
  });

  it("fond pdf-page sans `pdfPages` : cadre étendu au bas du fond (H16), contenu seul peint", async () => {
    const d = realCore.fromPdfPages({ id: "ab".repeat(32), name: "a.pdf", mime: "application/pdf", size: 3 }, [{ w: 612, h: 792 }]);
    const p = d.pageIds()[0]!;
    const order: string[] = [];
    const sizes: [number, number][] = [];
    const ctx = { fillStyle: "", fillRect: vi.fn(), save() {}, restore() {}, setTransform: vi.fn(), drawImage: () => void order.push("fond") } as unknown as CanvasRenderingContext2D;
    await renderPageThumb(d, assets(), p, 192, {
      ...depsOf().deps,
      canvas: (w, h) => {
        sizes.push([w, h]);
        return { ctx, png: async () => new Uint8Array([0x89]), release() {} };
      },
      painter: () => ({ paintContent: () => void order.push("contenu") }),
    });
    const bottom = (792 * 1920) / 612;
    expect(sizes[0]).toEqual([192, Math.round(bottom * 0.1)]);
    expect(order).toEqual(["contenu"]);
  });
  it("OI75 : fond pdf-page avec `pdfPages` : la page PDF est rendue en entier (attendue), puis peinte à son rectangle sous le contenu", async () => {
    const asset = "ab".repeat(32);
    const d = realCore.fromPdfPages({ id: asset, name: "a.pdf", mime: "application/pdf", size: 3 }, [{ w: 612, h: 792 }]);
    const p = d.pageIds()[0]!;
    const order: string[] = [];
    const drawn: unknown[][] = [];
    const bitmap = { width: 192, height: 248, close: vi.fn() };
    const ctx = { fillStyle: "", fillRect: vi.fn(), save() {}, restore() {}, setTransform: vi.fn(), drawImage: (...a: unknown[]) => (order.push("fond"), drawn.push(a)) } as unknown as CanvasRenderingContext2D;
    const page = vi.fn(async (_a: string, _i: number, _s: number, _w: number, _h: number) => bitmap as never);
    await renderPageThumb(d, assets(), p, 192, {
      ...depsOf().deps,
      canvas: () => ({ ctx, png: async () => new Uint8Array([0x89]), release() {} }),
      painter: () => ({ paintContent: () => void order.push("contenu") }),
      pdfPages: { page },
    });
    const bottom = (792 * 1920) / 612;
    // 0,1 px par unité monde ; la page fait 1920 unités pour 612 points : 192 / 612 px par point.
    expect(page.mock.calls).toEqual([[asset, 0, 192 / 612, 192, Math.ceil(bottom * 0.1)]]);
    expect(order).toEqual(["fond", "contenu"]);
    expect(drawn).toEqual([[bitmap, 0, 0, 1920, bottom]]);
    expect(bitmap.close).not.toHaveBeenCalled(); // OI86 : le bitmap appartient au cache des fonds
  });
  it("OI86 : contenu posé hors du fond (cadre élargi) : le fond est demandé à la même taille, sa clé de cache ne bouge pas", async () => {
    const asset = "ab".repeat(32);
    const d = realCore.fromPdfPages({ id: asset, name: "a.pdf", mime: "application/pdf", size: 3 }, [{ w: 612, h: 792 }]);
    const p = d.pageIds()[0]!;
    d.apply({ type: "SetPageMode", page: p, mode: "infinite" });
    const page = vi.fn(async (_a: string, _i: number, _s: number, _w: number, _h: number) => ({ width: 1, height: 1 }) as never);
    const ctx = { fillStyle: "", fillRect: vi.fn(), save() {}, restore() {}, setTransform: vi.fn(), drawImage: vi.fn() } as unknown as CanvasRenderingContext2D;
    const heights: number[] = [];
    const deps = { ...depsOf().deps, canvas: (_w: number, h: number) => (heights.push(h), { ctx, png: async () => new Uint8Array([0x89]), release() {} }), pdfPages: { page } };
    await renderPageThumb(d, assets(), p, 192, deps);
    d.apply({ ...rectShape(5000, 100, 6000, 500), page: p });
    await renderPageThumb(d, assets(), p, 192, deps);
    expect(heights[1]).not.toBe(heights[0]); // le cadre a bien changé
    expect(page.mock.calls).toHaveLength(2);
    expect(page.mock.calls[1]).toEqual(page.mock.calls[0]);
  });
  it("OI86 : miniature annulée pendant le rendu du fond : null tout de suite, rien n'est peint", async () => {
    const asset = "ab".repeat(32);
    const d = realCore.fromPdfPages({ id: asset, name: "a.pdf", mime: "application/pdf", size: 3 }, [{ w: 612, h: 792 }]);
    const canvas = vi.fn();
    const stop = new AbortController();
    const page = vi.fn((): Promise<never> => new Promise(() => undefined)); // fond jamais rendu
    const thumb = renderPageThumb(d, assets(), d.pageIds()[0]!, 192, { ...depsOf().deps, canvas, pdfPages: { page } }, stop.signal);
    await vi.waitFor(() => expect(page).toHaveBeenCalledTimes(1));
    stop.abort();
    expect(await thumb).toBeNull();
    expect(canvas).not.toHaveBeenCalled();
  });
});

describe("OJ9 : renderPageImage cuit les réglages de pixels, les miniatures non", () => {
  const RAW = "ab".repeat(32);
  const setup = () => {
    const d = realCore.blank();
    const page = d.pageIds()[0]!;
    const id = d.apply({ type: "AddImage", page, asset: { id: RAW, name: "a.png", mime: "image/png", size: 1 }, w: 200, h: 100, matrix: [1, 0, 0, 1, 0, 0] }).ids[0]!;
    d.apply({ type: "SetImageParams", id, params: { brightness: 20, effects: { filter: "sepia" } }, matrix: [1, 0, 0, 1, 0, 0] });
    const assets = { get: () => new Blob([new Uint8Array([1])], { type: "image/png" }) } as never;
    const seen: unknown[] = [];
    const deps: ThumbDeps & { bake: ReturnType<typeof vi.fn> } = {
      canvas: (): ExportCanvas => ({ ctx: { fillStyle: "", fillRect: vi.fn(), drawImage: vi.fn() } as unknown as CanvasRenderingContext2D, png: async () => new Uint8Array([1]), release: () => undefined }),
      painter: (_c, doc, images) => ({ paintContent: () => void seen.push(images.bitmapOf?.(doc.element(id) as never) ?? images.bitmap(RAW)) }),
      decode: async (b: Blob) => ({ tag: b.size === 3 ? "cuit" : "brut", close() {} }) as never,
      bake: vi.fn(async () => new Blob([new Uint8Array([7, 7, 7])], { type: "image/png" })),
    };
    return { d, page, assets, deps, seen };
  };

  it("renderPageImage : le bitmap dessiné est la version cuite ; une cuisson avec les réglages de l'élément", async () => {
    const { d, page, assets, deps, seen } = setup();
    await renderPageImage(d, assets, page, 1, deps);
    expect(deps.bake).toHaveBeenCalledTimes(1);
    expect(deps.bake.mock.calls[0]).toMatchObject([RAW, "image/png", expect.anything(), { brightness: 20, effects: { filter: "sepia" }, size: [200, 100] }]);
    expect((seen[0] as { tag: string }).tag).toBe("cuit");
  });

  it("renderPageImage sans `bake` : brut ; renderThumbnail et renderPageThumb ne cuisent jamais", async () => {
    const { d, page, assets, deps, seen } = setup();
    const { bake, ...plain } = deps;
    await renderPageImage(d, assets, page, 1, plain);
    expect((seen[0] as { tag: string }).tag).toBe("brut");
    await renderThumbnail(d, assets, "grid", deps).catch(() => null);
    await renderPageThumb(d, assets, page, 128, deps).catch(() => null);
    expect(bake).not.toHaveBeenCalled();
  });
});

