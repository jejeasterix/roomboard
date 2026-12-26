import { describe, expect, it } from "vitest";
import type { ElementView } from "../../core/api";
import { INK } from "../maths/kind";
import { MONEY_VALUES } from "../maths/money";
import { Canvas2DRenderer, exportPainterOptions } from "./canvas2d";
import { EURO_COINS } from "./euro-coins";
import type { ImageSource } from "./image-cache";
import { RecordingContext2D, RecordingPath } from "./record-ctx";

const JPEG = { width: 340, height: 176 };
function record(views: readonly ElementView[], note: boolean, plainNotes?: ReadonlySet<string>) {
  const rec = new RecordingContext2D({ fillStyle: "#000000", font: "", measureText: (t: string) => ({ width: t.length * 10 }) as TextMetrics });
  rec.page(2000, 1000);
  const ctx = rec as unknown as CanvasRenderingContext2D;
  const images: ImageSource = { bitmap: () => (note ? (JPEG as unknown as CanvasImageSource) : null) };
  const source = { element: (id: string) => views.find((v) => v.id === id) ?? null, gridLines: () => null, bounds: () => null };
  new Canvas2DRenderer(ctx, null, source as never, exportPainterOptions(images, { makePath: () => new RecordingPath() as unknown as Path2D }))
    .paintContent(ctx, { id: "p", elementIds: views.map((v) => v.id), ...(plainNotes ? { plainNotes } : {}) }, { x0: 0, y0: 0, x1: 2000, y1: 1000 }, 1);
  return rec.encode();
}
const placed = (mark: string, over: object = {}): ElementView => {
  const v = MONEY_VALUES.find((x) => x.mark === mark)!;
  return { id: mark, kind: "shape", transform: [1, 0, 0, 1, 10, 10], style: { color: INK, width: 2 }, shape: { shape: v.kind === "note" ? "rect" : "ellipse", w: v.w, h: v.h, fill: v.fill, label: v.text }, look: { relief: "slab", money: v.mark }, ...over } as unknown as ElementView;
};

describe("vrai dessin des pièces et des billets (OT91)", () => {
  it("chaque pièce a son dessin : aplats et traits, ni image ni texte écrit", () => {
    for (const v of MONEY_VALUES.filter((x) => x.kind === "coin")) {
      const r = record([placed(v.mark)], false);
      expect(r.images, v.label).toEqual([]);
      expect(r.texts, v.label).toEqual([]);
      expect(r.drawn[0], v.label).toBeGreaterThan(15);
      expect(EURO_COINS.get(v.cents)!.marks[0].stars, v.label).toHaveLength(12);
    }
    expect(EURO_COINS.size).toBe(8);
  });
  it("billet : l'image entière, dans toute la boîte, opaque ; aucun texte dessus", () => {
    const r = record([placed("EUR/note/500")], true);
    expect(r.images).toEqual([JPEG]);
    expect(r.texts).toEqual([]);
    const at = r.ops.findIndex((op, i) => op === 8 && r.ops[i + 10] === 360 && r.ops[i + 11] === 186);
    expect([...r.ops.slice(at + 7, at + 13)]).toEqual([0, 0, 0, 360, 186, 1]);
  });
  it("dessin schématique et sa valeur écrite : image pas lue, billet refusé à l'impression, objet recoloré ou transparent", () => {
    const note = placed("EUR/note/500");
    const red = placed("EUR/note/500", { style: { color: "#dc2626", width: 2 } });
    const pale = placed("EUR/note/500", { look: { relief: "slab", money: "EUR/note/500", opacity: 40 } });
    for (const r of [record([note], false), record([note], true, new Set(["EUR/note/500"])), record([red], true), record([pale], true)]) {
      expect(r.images).toEqual([]);
      expect(r.texts.join(" ")).toBe("5 € spécimen");
    }
    expect(record([placed("EUR/coin/200", { look: { relief: "slab", money: "JPY/coin/200" } })], true).texts).toEqual(["2 €"]);
  });
});
