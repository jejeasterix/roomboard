import { describe, expect, it, vi } from "vitest";
import { fakeCore } from "../core/fake-core";
import { Canvas2DRenderer, exportPainterOptions } from "../engine/render/canvas2d";
import { asCtx, FakeCtx } from "../engine/render/fake-ctx";
import { createPngOverlay } from "./pdf-overlay";
import { createVectorOverlay, vectorPainter, type PdfWriter } from "./pdf-overlay-vector";

const RAW = "ab".repeat(32);
const RAW_BYTES = new Uint8Array([1]);
const BAKED_BYTES = new Uint8Array([7, 7, 7]);
const req = (pageId: string) => ({ pageId, rect: { x0: 0, y0: 0, x1: 1920, y1: 1080 }, box: { w: 842, h: 473.625 } });

class Real {
  fillStyle = "#000000";
  font = "";
  measureText(t: string): TextMetrics { return { width: t.length * 10 } as TextMetrics; }
}

/** Document du faux cœur : une page, `n` images du même asset, luminosité 20 et filtre sépia. */
function docWith(n = 1, params: object = { brightness: 20, effects: { filter: "sepia" } }) {
  const doc = fakeCore.blank();
  const page = doc.pageIds()[0] ?? "";
  const asset = { id: RAW, name: "a.png", mime: "image/png", size: 1 };
  for (let k = 0; k < n; k++) {
    const id = doc.apply({ type: "AddImage", page, asset, w: 200, h: 100, matrix: [1, 0, 0, 1, 10 * k, 0] }).ids[0] ?? "";
    doc.apply({ type: "SetImageParams", id, params, matrix: [1, 0, 0, 1, 10 * k, 0] });
  }
  return { doc, page, asset };
}
const assets = { get: () => new Blob([RAW_BYTES], { type: "image/png" }) };

describe("export : les images aux réglages de pixels sont cuites (OJ9)", () => {
  function vector(bake?: (...a: never[]) => Promise<Blob | null>, n = 1) {
    const { doc, page, asset } = docWith(n);
    const written: { list: Parameters<PdfWriter>[0]; images: readonly Uint8Array[] }[] = [];
    const producer = createVectorOverlay({
      doc, assets, alive: () => true, measure: new Real() as unknown as CanvasRenderingContext2D,
      painter: vectorPainter(doc), fonts: async () => [new Uint8Array([9])], toPng: async () => new Uint8Array([8]),
      write: async (list, _f, images) => { written.push({ list, images }); return new Uint8Array([0]); },
      ...(bake === undefined ? {} : { bake }),
    });
    return { producer, page, asset, written };
  }

  it("vectoriel : le jeton enregistré est la version cuite et les octets écrits sont ceux du PNG cuit", async () => {
    const bake = vi.fn(async (..._a: unknown[]) => new Blob([BAKED_BYTES], { type: "image/png" }));
    const { producer, page, written } = vector(bake as never);
    await producer.pages([req(page)]);
    expect(bake).toHaveBeenCalledTimes(1);
    const [asset, mime, blob, params] = bake.mock.calls[0] as [string, string, Blob, Record<string, unknown>];
    expect([asset, mime]).toEqual([RAW, "image/png"]);
    expect(blob.size).toBe(1);
    expect(params).toMatchObject({ brightness: 20, effects: { filter: "sepia" }, size: [200, 100] });
    const tokens = written[0]!.list.images as readonly { asset: string; mime: string }[];
    expect(tokens).toHaveLength(1);
    expect(tokens[0]!.asset).not.toBe(RAW);
    expect(tokens[0]!.mime).toBe("image/png");
    expect([...written[0]!.images[0]!]).toEqual([...BAKED_BYTES]);
  });

  it("vectoriel : deux éléments de mêmes réglages = une seule cuisson, un seul jeton", async () => {
    const bake = vi.fn(async (..._a: unknown[]) => new Blob([BAKED_BYTES], { type: "image/png" }));
    const { producer, page, written } = vector(bake as never, 2);
    await producer.pages([req(page)]);
    expect(bake).toHaveBeenCalledTimes(1);
    expect(written[0]!.list.images).toHaveLength(1);
  });

  it("vectoriel : sans `bake` ou cuisson en échec, le bitmap brut comme avant (avec un avis en console)", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    const a = vector();
    await a.producer.pages([req(a.page)]);
    expect((a.written[0]!.list.images[0] as { asset: string }).asset).toBe(RAW);
    expect([...a.written[0]!.images[0]!]).toEqual([...RAW_BYTES]);
    expect(warn).not.toHaveBeenCalled();
    const b = vector((async () => { throw new Error("cuisson KO"); }) as never);
    await b.producer.pages([req(b.page)]);
    expect((b.written[0]!.list.images[0] as { asset: string }).asset).toBe(RAW);
    expect(warn).toHaveBeenCalled();
    warn.mockRestore();
  });

  it("PNG : le bitmap dessiné est le décodage du PNG cuit ; sans réglage de pixels, aucune cuisson", async () => {
    for (const [params, baked] of [[{ brightness: 20, effects: { filter: "sepia" } }, 1], [{ effects: { corners: 30 } }, 0]] as const) {
      const { doc, page } = docWith(1, params);
      const bake = vi.fn(async (..._a: unknown[]) => new Blob([BAKED_BYTES], { type: "image/png" }));
      const fake = new FakeCtx();
      const decode = vi.fn(async (b: Blob) => ({ tag: b.size === BAKED_BYTES.length ? "cuit" : "brut", close: vi.fn() }) as unknown as ImageBitmap);
      const producer = createPngOverlay({
        doc, assets, decode, alive: () => true, bake: bake as never,
        canvas: () => ({ ctx: asCtx(fake), png: async () => new Uint8Array([1]), release: () => undefined }),
        painter: (ctx, images) => new Canvas2DRenderer(ctx, null, doc, exportPainterOptions(images)),
      });
      await producer.pages([req(page)]);
      expect(bake).toHaveBeenCalledTimes(baked);
      expect((fake.images[0]?.img as { tag: string }).tag).toBe(baked === 1 ? "cuit" : "brut");
    }
  });
});
