import { describe, expect, it } from "vitest";
import type { CoreDocument, TableData } from "../../core/api";
import { realCore } from "../../test-support/real-core";
import type { InputSample } from "../input/sampler";
import { cellContent, cellLook, TABLE_HEADER_FILL } from "../table-geom";
import { composeInsert } from "../tools/compose";
import { createMathsTool } from "../tools/maths";
import type { ToolContext } from "../tools/tool";
import { DEFAULT_MATHS, type MathsEnv } from "./kind";
import { MATHS_KINDS } from "./registry";
import { readTimesTable, shadeCounts, TIMES_CELL, TIMES_TABLE, timesLayout } from "./times-table";

const measure = (s: string, size: number): number => s.length * size * 0.6;
function pose(n: number, at: readonly [number, number] = [960, 540]) {
  const doc: CoreDocument = realCore.blank();
  const page = doc.pageIds()[0]!;
  const env: MathsEnv = { doc, page, opts: { ...DEFAULT_MATHS, timesTable: { n } }, measure };
  const ch = composeInsert({ doc, insert: (src) => doc.insertFragment(src, page, 0, 0) }, page, (add, fp, frag) => TIMES_TABLE.build(add, fp, [at[0], at[1]], env, frag));
  const el = doc.element(doc.elementIdsOfKind(page, "table")[0] ?? "");
  const table = el?.kind === "table" ? el : null;
  return { doc, page, env, ch, table };
}
const text = (t: TableData, r: number, c: number): string => cellContent(t, t.rows[r]!.id, t.cols[c]!.id).text;
const open = (t: TableData, r: number, c: number): boolean => cellLook(t, t.rows[r]!.id, t.cols[c]!.id).open;

describe("OH48 M11 table de multiplication (#12, #13, #16)", () => {
  it("OH48 M11 timesLayout : 10 × 10 : 11 × 11, coin « × », en-têtes, produits ; table de 7 : « 7 × 3 » | « 21 »", () => {
    const all = timesLayout(0);
    expect([all.rows, all.cols, all.cells.length]).toEqual([11, 11, 121]);
    expect(all.cells[0]).toBe("×");
    expect(all.cells[7 * 11 + 8]).toBe("56");
    expect(all.looks[3]).toEqual({ at: 3, fill: TABLE_HEADER_FILL.toLowerCase(), bold: true, ha: "center" });
    const seven = timesLayout(7);
    expect([seven.rows, seven.cols, seven.widths]).toEqual([10, 2, [200, 90]]);
    expect(seven.cells.slice(4, 6)).toEqual(["7 × 3", "21"]);
  });
  it("OH48 M11 pose 10 × 10 : centrée sur le point, cases de 90, produits ombrés et ouverts, en-têtes sans ombrage ; une étape", () => {
    const { doc, page, ch, table } = pose(0);
    expect(ch?.ids).toHaveLength(1);
    const t = table!.table;
    expect(t.cols.map((c) => c.width)).toEqual(Array.from({ length: 11 }, () => TIMES_CELL));
    expect(t.rows.every((r) => r.height === TIMES_CELL)).toBe(true);
    expect(table!.transform[4]).toBeCloseTo(960 - 495, 6);
    expect(table!.transform[5]).toBeCloseTo(540 - 495, 6);
    expect(text(t, 6, 9)).toBe("54");
    expect(shadeCounts(t)).toEqual({ open: 100, closed: 0 });
    expect(open(t, 7, 8)).toBe(true);
    expect(cellContent(t, t.rows[0]!.id, t.cols[3]!.id).shade).toBeNull();
    doc.undo();
    expect(doc.elementIdsOfKind(page, "table")).toHaveLength(0);
  });
  it("OH48 M11 pose table de 7 : 10 × 2, colonnes 200 et 90, produits seuls ombrés", () => {
    const t = pose(7).table!.table;
    expect(t.cols.map((c) => c.width)).toEqual([200, 90]);
    expect(text(t, 2, 0)).toBe("7 × 3");
    expect(text(t, 2, 1)).toBe("21");
    expect(shadeCounts(t)).toEqual({ open: 10, closed: 0 });
    expect(cellContent(t, t.rows[2]!.id, t.cols[0]!.id).shade).toBeNull();
  });
  it("OH48 M11 readTimesTable et find : 10 × 10 → 0 ; table de 7 → 7 ; tableau ordinaire → non reconnu", () => {
    expect(readTimesTable(pose(0).table!.table)).toEqual({ n: 0 });
    const s = pose(7);
    expect(readTimesTable(s.table!.table)).toEqual({ n: 7 });
    expect(TIMES_TABLE.find!(s.env)).toEqual([[s.table!.id]]);
    s.doc.apply({ type: "AddTable", page: s.page, x: 0, y: 0, cols: 3, rows: 3, colWidth: 100, rowHeight: 50, color: "#000000", size: 24 });
    expect(TIMES_TABLE.find!(s.env)).toHaveLength(1);
  });
  it("OH48 M11 #16 : − et + parcourent 10 × 10, 1 … 10, bornés ; normalize borne et arrondit", () => {
    const at = (n: number) => ({ ...DEFAULT_MATHS, timesTable: { n } });
    expect(TIMES_TABLE.step(at(0), 1).timesTable.n).toBe(1);
    expect(TIMES_TABLE.step(at(1), -1).timesTable.n).toBe(0);
    expect(TIMES_TABLE.step(at(0), -1).timesTable.n).toBe(0);
    expect(TIMES_TABLE.step(at(10), 1).timesTable.n).toBe(10);
    expect(TIMES_TABLE.normalize!(at(40)).timesTable.n).toBe(10);
    expect(TIMES_TABLE.normalize!(at(Number.NaN)).timesTable.n).toBe(0);
    expect(TIMES_TABLE.normalize!(DEFAULT_MATHS)).toBe(DEFAULT_MATHS);
    expect(MATHS_KINDS["times-table"]).toBe(TIMES_TABLE);
  });
  it("OH48 M11 outil (#8) : un toucher pose la table au doigt, puis la Sélection la choisit ; une étape", () => {
    const doc = realCore.blank();
    const page = doc.pageIds()[0]!;
    const chosen: string[][] = [];
    const ctx: ToolContext = {
      doc, page: () => page, camera: () => ({ zoom: 1, tx: 0, ty: 0 }), run: (c) => doc.apply(c),
      insert: (src) => doc.insertFragment(src, page, 0, 0), pointerType: () => "touch", selectPosed: (ids) => void chosen.push([...ids]),
    };
    const tool = createMathsTool(ctx, () => "times-table", () => ({ ...DEFAULT_MATHS, timesTable: { n: 7 } }), measure);
    const s: InputSample = { x: 600, y: 500, pressure: 0.5, tiltX: 0, tiltY: 0, t: 1 };
    tool.begin(1, [s]);
    tool.close(1, "end");
    const ids = doc.elementIdsOfKind(page, "table");
    expect(ids).toHaveLength(1);
    expect(chosen).toEqual([[ids[0]]]);
    doc.undo();
    expect(doc.elementIdsOfKind(page, "table")).toHaveLength(0);
  });
});
