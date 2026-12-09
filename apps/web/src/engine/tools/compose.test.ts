import { describe, expect, it, vi } from "vitest";
import type { CoreDocument, ShapeElement } from "../../core/api";
import { realCore } from "../../test-support/real-core";
import { writeClosedRing } from "./closed-ring";
import { addClosedRing, closedRingCommands, composeInsert } from "./compose";

const STYLE = { color: "#1e1e1e", width: 3 };
function setup() {
  const doc = realCore.blank();
  const page = doc.pageIds()[0]!;
  const ctx = { doc, insert: (src: CoreDocument) => doc.insertFragment(src, page, 0, 0) };
  return { doc, page, ctx };
}

describe("OH48 compose (DA-3)", () => {
  it("OH48 composeInsert : deux formes groupées posées en une étape ; le Change porte les ids de la page", () => {
    const { doc, page, ctx } = setup();
    const ch = composeInsert(ctx, page, (add, fp) => {
      const a = add({ type: "AddShape", page: fp, shape: "rect", x0: 0, y0: 0, x1: 10, y1: 10, style: STYLE, fill: null }).ids[0]!;
      const b = add({ type: "AddShape", page: fp, shape: "ellipse", x0: 20, y0: 0, x1: 30, y1: 10, style: STYLE, fill: null }).ids[0]!;
      add({ type: "Group", ids: [a, b] });
      return [a, b];
    });
    expect(ch?.ids).toHaveLength(2);
    expect(doc.elementIds(page)).toEqual(expect.arrayContaining([...ch!.ids]));
    expect(new Set(ch!.ids.map((id) => doc.element(id)?.group?.[0])).size).toBe(1);
    doc.undo();
    expect(doc.elementIds(page)).toHaveLength(0);
  });
  it("OH48 composeInsert : build null, build qui lève, contexte sans insert : rien d'écrit, null", () => {
    const { doc, page, ctx } = setup();
    const v = doc.version();
    expect(composeInsert(ctx, page, () => null)).toBeNull();
    expect(composeInsert(ctx, page, () => { throw new Error("refus"); })).toBeNull();
    expect(composeInsert({ doc }, page, () => ["x"])).toBeNull();
    expect(doc.version()).toBe(v);
    expect(doc.elementIds(page)).toHaveLength(0);
  });
  it("OH48 composeInsert : l'extrait est libéré même quand le constructeur lève", () => {
    const { doc, page, ctx } = setup();
    const made: CoreDocument[] = [];
    const extract = doc.extract.bind(doc);
    doc.extract = (p, ids) => {
      const f = extract(p, ids);
      vi.spyOn(f, "free");
      made.push(f);
      return f;
    };
    composeInsert(ctx, page, () => { throw new Error("refus"); });
    expect(made).toHaveLength(1);
    expect(made[0]!.free).toHaveBeenCalledTimes(1);
  });
  it("OH48 addClosedRing : même ligne fermée que writeClosedRing (sommets, fond, trait)", () => {
    const ring: [number, number][] = [[0, 0], [100, 0], [50, 80]];
    const a = setup();
    const b = setup();
    const viaWrite = writeClosedRing(a.ctx, a.page, ring, STYLE, "#ffffff")!.ids[0]!;
    const viaAdd = composeInsert(b.ctx, b.page, (add, fp) => {
      const id = addClosedRing(add, fp, ring, STYLE, "#ffffff");
      return id === null ? null : [id];
    })!.ids[0]!;
    const sa = a.doc.element(viaWrite) as ShapeElement;
    const sb = b.doc.element(viaAdd) as ShapeElement;
    expect(sb.shape).toEqual(sa.shape);
    expect(sb.transform).toEqual(sa.transform);
    expect(sb.style).toEqual(sa.style);
    expect(sb.shape.polygon).toBe(true);
  });
});

describe("OH16 closedRingCommands", () => {
  it("OH16 closedRingCommands : AddShape rect sur la boîte, puis ShapeToPolygon et SetLinePoints de l'id créé", () => {
    const style = { color: "#000000", width: 2 };
    const [add, toPolygon, setPoints] = closedRingCommands("p", [[0, 0], [10, 0], [0, 10]], style, null);
    expect(add).toEqual({ type: "AddShape", page: "p", shape: "rect", x0: 0, y0: 0, x1: 10, y1: 10, style, fill: null });
    expect(toPolygon(["X"])).toEqual({ type: "ShapeToPolygon", id: "X" });
    expect(setPoints(["X"])).toMatchObject({ type: "SetLinePoints", id: "X" });
  });
});
