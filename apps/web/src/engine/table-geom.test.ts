import { describe, expect, it } from "vitest";
import { realCore } from "../test-support/real-core";
import type { CoreDocument, ElementView, Matrix, TableData } from "../core/api";
import { plainSpans } from "../core/rich-text";
import { acceptsDrop, contentBounds, frenchNumber, parseLabels, sortedRows, destOf, keepsMerges, movedOrder, anchorOf, cellAt, cellContaining, cellContent, cellGrips, cellHeight, cellInnerBox, cellInset, cellLook, cellOf, cellRect, cellTextFrame, edgeAt, expandRange, linkedBoxes, isCovered, mergeAt, mergeRanges, rangeCells, rangeRect, requiredSizes, rowHeightsFor, naturalWidth, step, tableAt, TABLE_PADDING } from "./table-geom";
import { layoutRich, richBoxHeight, type Measure } from "./text-layout";

/** 10 unités par caractère à toute taille. */
const narrow: Measure = (s) => s.length * 10;
const T: TableData = {
  color: "#000000",
  size: 36,
  cols: [{ id: "c1", width: 240 }, { id: "c2", width: 100 }],
  rows: [{ id: "r1", height: 64 }, { id: "r2", height: 80 }],
  cells: [{ row: "r2", col: "c1", text: "Lundi", fill: "#fef08a", shade: null, spans: plainSpans("Lundi") }],
  merges: [],
};
const at = (row: number, col: number) => ({ row, col });
const docOf = (els: ElementView[]): Pick<CoreDocument, "elementIds" | "elementIdsOfKind" | "element"> => ({
  elementIds: () => els.map((e) => e.id),
  elementIdsOfKind: (_page, kind) => els.filter((e) => e.kind === kind).map((e) => e.id),
  element: (id) => els.find((e) => e.id === id) ?? null,
});
const table = (id: string, transform: Matrix): ElementView => ({ id, kind: "table", transform, table: T });
const ink: ElementView = { id: "s", kind: "stroke", transform: [1, 0, 0, 1, 0, 0], style: { color: "#000000", width: 4 } };

describe("géométrie des cellules (C10a, DAC6)", () => {
  it("cellAt : cellule sous un point local ; bords gauche et haut inclus ; hors du tableau ou NaN : null", () => {
    expect(cellAt(T, 0, 0)).toEqual(at(0, 0));
    expect(cellAt(T, 239.9, 63.9)).toEqual(at(0, 0));
    expect(cellAt(T, 240, 64)).toEqual(at(1, 1));
    expect(cellAt(T, 339.9, 143.9)).toEqual(at(1, 1));
    for (const [x, y] of [[-0.1, 10], [10, -0.1], [340, 10], [10, 144], [Number.NaN, 10]] as const) expect(cellAt(T, x, y)).toBeNull();
  });

  it("cellRect : rectangle local d'une cellule", () => {
    expect(cellRect(T, at(0, 0))).toEqual({ x0: 0, y0: 0, x1: 240, y1: 64 });
    expect(cellRect(T, at(1, 1))).toEqual({ x0: 240, y0: 64, x1: 340, y1: 144 });
  });

  it("F16, constat T13 : → depuis (1,1) d'un 3 × 3, zone (0,2)-(1,2) dont l'ancre précède : zone sautée, (2,0), jamais l'ancre (0,2)", () => {
    const g: TableData = {
      ...T,
      cols: [{ id: "c1", width: 240 }, { id: "c2", width: 240 }, { id: "c3", width: 240 }],
      rows: [{ id: "r1", height: 64 }, { id: "r2", height: 64 }, { id: "r3", height: 64 }],
      cells: [],
      merges: [{ row: "r1", col: "c3", rows: 2, cols: 1 }],
    };
    expect(step(g, at(1, 1), "right")).toEqual(at(2, 0));
    expect(step(g, at(0, 2), "right")).toEqual(at(1, 0));
  });

  it("step : Tab et ←/→ dans l'ordre de lecture, ↑/↓ dans la colonne ; ajout de ligne seulement par Tab en dernière cellule (T8, PC4)", () => {
    expect(step(T, at(0, 1), "next")).toEqual(at(1, 0));
    expect(step(T, at(1, 1), "next")).toBe("add-row");
    expect(step(T, at(0, 1), "right")).toEqual(at(1, 0));
    expect(step(T, at(1, 1), "right")).toBeNull();
    expect(step(T, at(1, 0), "prev")).toEqual(at(0, 1));
    expect(step(T, at(0, 0), "prev")).toBeNull();
    expect(step(T, at(1, 0), "left")).toEqual(at(0, 1));
    expect(step(T, at(0, 0), "left")).toBeNull();
    expect(step(T, at(1, 1), "up")).toEqual(at(0, 1));
    expect(step(T, at(0, 1), "up")).toBeNull();
    expect(step(T, at(0, 1), "down")).toEqual(at(1, 1));
    expect(step(T, at(1, 1), "down")).toBeNull();
  });

  it("cellOf, cellContent : par ids ; ligne disparue : null ; cellule absente : vide", () => {
    expect(cellOf(T, { id: "t", row: "r2", col: "c2" })).toEqual(at(1, 1));
    expect(cellOf(T, { id: "t", row: "r9", col: "c2" })).toBeNull();
    expect(cellContent(T, "r2", "c1")).toEqual({ text: "Lundi", spans: plainSpans("Lundi"), fill: "#fef08a", shade: null });
    expect(cellContent(T, "r1", "c1")).toEqual({ text: "", spans: plainSpans(""), fill: null, shade: null });
  });

  it("OJ39 : cellContent, cellInset, cellLook lisent la première case de mêmes ids ; ids inconnus ou absents : valeurs par défaut", () => {
    const twice: TableData = {
      ...T,
      cells: [
        { row: "r2", col: "c1", text: "un", fill: null, shade: null, spans: plainSpans("un"), ha: "center", inset: { left: 3, top: 4 } },
        { row: "r2", col: "c1", text: "deux", fill: "#ff0000", shade: null, spans: plainSpans("deux"), ha: "right" },
        { row: "r1", col: "c2", text: "z", fill: null, shade: null, spans: plainSpans("z"), va: "bottom" },
      ],
    };
    expect(cellContent(twice, "r2", "c1").text).toBe("un");
    expect(cellInset(twice, at(1, 0))).toEqual({ left: 3, top: 4 });
    expect(cellLook(twice, "r2", "c1").ha).toBe("center");
    expect(cellLook(twice, "r1", "c2").va).toBe("bottom");
    expect(cellContent(twice, "r9", "c1").text).toBe("");
    expect(cellLook(twice, "r1", "c1")).toEqual({ ha: "left", va: "top", border: null, open: false });
    // Deux lectures d'une même liste de cases, puis d'une liste neuve : toujours la bonne case.
    expect(cellContent({ ...twice, cells: [twice.cells[2]!] }, "r2", "c1").text).toBe("");
  });

  it("OJ39 : cellTextFrame avec la boîte déjà calculée rend le même cadre que sans elle", () => {
    const t: TableData = { ...T, cells: [{ row: "r2", col: "c1", text: "Lundi", fill: null, shade: null, spans: plainSpans("Lundi"), va: "middle" }] };
    const c = at(1, 0);
    expect(cellTextFrame(t, c, 45, cellInnerBox(t, c))).toEqual(cellTextFrame(t, c, 45));
  });

  it("cellHeight : même mise en lignes que le dessin (layoutRich, B1), plus deux marges (T5)", () => {
    expect(cellHeight(plainSpans(""), 36, 240, narrow)).toBe(36 * 1.25 + 2 * TABLE_PADDING);
    const text = "aaaaaaaaaa bbbbbbbbbb cccccccccc dddddddddd eeeeeeeeee";
    const want = richBoxHeight(layoutRich(plainSpans(text), { size: 36 }, 240 - 2 * TABLE_PADDING, narrow)) + 2 * TABLE_PADDING;
    expect(cellHeight(plainSpans(text), 36, 240, narrow)).toBe(want);
    expect(want).toBeGreaterThan(2 * 45 + 2 * TABLE_PADDING);
  });

  it("rowHeightsFor : par ligne, la plus haute cellule aux largeurs données (Uniformiser, T11)", () => {
    const long: TableData = {
      ...T,
      cells: [{ row: "r1", col: "c2", text: "aaaaaaaaaa bbbbbbbbbb cccccccccc", fill: null, shade: null, spans: plainSpans("aaaaaaaaaa bbbbbbbbbb cccccccccc") }],
    };
    const h = rowHeightsFor(long, [170, 170], narrow);
    expect(h[0]).toBe(cellHeight(plainSpans("aaaaaaaaaa bbbbbbbbbb cccccccccc"), 36, 170, narrow));
    expect(h[1]).toBe(cellHeight(plainSpans(""), 36, 170, narrow));
  });

  it("tableAt : le tableau le plus haut sous le point, même sous un trait (I2) ; point ramené au repère du tableau", () => {
    const d = docOf([table("bas", [1, 0, 0, 1, 0, 0]), table("haut", [2, 0, 0, 2, 100, 50]), ink]);
    expect(tableAt(d, "p", 100 + 2 * 250, 50 + 2 * 70)).toMatchObject({ id: "haut", cell: at(1, 1) });
    expect(tableAt(d, "p", 10, 10)).toMatchObject({ id: "bas", cell: at(0, 0), transform: [1, 0, 0, 1, 0, 0] });
    expect(tableAt(d, "p", 5000, 5000)).toBeNull();
  });

  it("tableAt : matrice non inversible sautée", () => {
    const d = docOf([table("bas", [1, 0, 0, 1, 0, 0]), table("plat", [0, 0, 0, 0, 0, 0])]);
    expect(tableAt(d, "p", 10, 10)?.id).toBe("bas");
  });
});

/** 3 × 3 (100 × 64) ; zone r1..r2 × c1..c2 ancrée en (0, 0), « Lundi », ombrée. */
const M: TableData = {
  color: "#000000",
  size: 36,
  cols: [{ id: "c1", width: 100 }, { id: "c2", width: 100 }, { id: "c3", width: 100 }],
  rows: [{ id: "r1", height: 64 }, { id: "r2", height: 64 }, { id: "r3", height: 64 }],
  cells: [{ row: "r1", col: "c1", text: "Lundi", fill: null, shade: "#94a3b8", spans: plainSpans("Lundi") }],
  merges: [{ row: "r1", col: "c1", rows: 2, cols: 2 }],
};
const range = (r0: number, c0: number, r1: number, c1: number) => ({ r0, c0, r1, c1 });

describe("zones et plages (C10b, F14 à F16, F7)", () => {
  it("mergeRanges, mergeAt, anchorOf, isCovered : zones de la vue en rangs ; ancre inconnue : zone sautée", () => {
    expect(mergeRanges(M)).toEqual([range(0, 0, 1, 1)]);
    expect(mergeRanges({ ...M, merges: [{ row: "r9", col: "c1", rows: 2, cols: 2 }] })).toEqual([]);
    expect(mergeAt(M, at(1, 1))).toEqual(range(0, 0, 1, 1));
    expect(mergeAt(M, at(2, 2))).toBeNull();
    expect([anchorOf(M, at(1, 1)), anchorOf(M, at(2, 2))]).toEqual([at(0, 0), at(2, 2)]);
    expect([isCovered(M, at(0, 0)), isCovered(M, at(0, 1)), isCovered(M, at(2, 0))]).toEqual([false, true, false]);
  });

  it("F16 : cellAt rend l'ancre d'une cellule couverte", () => {
    expect(cellAt(M, 150, 100)).toEqual(at(0, 0));
    expect(cellAt(M, 250, 10)).toEqual(at(0, 2));
  });

  it("cellRect, cellInnerBox : rectangle réuni de la zone, pour l'ancre comme pour une couverte", () => {
    expect(cellRect(M, at(1, 0))).toEqual({ x0: 0, y0: 0, x1: 200, y1: 128 });
    expect(cellInnerBox(M, at(0, 0))).toEqual({ x: TABLE_PADDING, y: TABLE_PADDING, w: 200 - 2 * TABLE_PADDING, h: 128 - 2 * TABLE_PADDING });
  });

  it("F14 : expandRange contient chaque zone touchée ; rangeRect", () => {
    expect(expandRange(M, at(1, 1), at(2, 2))).toEqual(range(0, 0, 2, 2));
    expect(expandRange(M, at(2, 2), at(0, 2))).toEqual(range(0, 2, 2, 2));
    expect(rangeRect(M, range(0, 2, 2, 2))).toEqual({ x0: 200, y0: 0, x1: 300, y1: 192 });
  });

  it("rangeCells : ancres et cellules simples de la plage, dans l'ordre de lecture", () => {
    expect(rangeCells(M, range(0, 0, 2, 2))).toEqual([at(0, 0), at(0, 2), at(1, 2), at(2, 0), at(2, 1), at(2, 2)]);
  });

  it("F16, S5 : Tab saute les cellules couvertes ; Maj+Tab revient à l'ancre ; fin : ajout de ligne", () => {
    expect(step(M, at(0, 0), "next")).toEqual(at(0, 2));
    expect(step(M, at(0, 2), "next")).toEqual(at(1, 2));
    expect(step(M, at(1, 2), "next")).toEqual(at(2, 0));
    expect(step(M, at(2, 2), "next")).toBe("add-row");
    expect(step(M, at(1, 2), "prev")).toEqual(at(0, 2));
    expect(step(M, at(2, 0), "prev")).toEqual(at(1, 2));
    expect(step(M, at(0, 2), "prev")).toEqual(at(0, 0));
  });

  it("F16 : flèches depuis une zone : → après sa fin à la ligne de l'ancre, ↓ après sa fin à la colonne de l'ancre ; couverte : son ancre", () => {
    expect(step(M, at(0, 0), "right")).toEqual(at(0, 2));
    expect(step(M, at(0, 2), "right")).toEqual(at(1, 2));
    expect(step(M, at(0, 0), "down")).toEqual(at(2, 0));
    expect(step(M, at(2, 1), "up")).toEqual(at(0, 0));
    expect(step(M, at(1, 2), "left")).toEqual(at(0, 0));
    expect(step(M, at(0, 0), "left")).toBeNull();
    expect(step(M, at(0, 0), "up")).toBeNull();
  });

  it("F7 : rowHeightsFor : zone d'une ligne mesurée à sa largeur réunie ; ancre de deux lignes : la dernière porte le reste", () => {
    const text = "aaaaaaaa bbbbbbbb cccccccc";
    const wide: TableData = { ...M, cells: [{ row: "r1", col: "c1", text, fill: null, shade: null, spans: plainSpans(text) }], merges: [{ row: "r1", col: "c1", rows: 1, cols: 2 }] };
    const hw = rowHeightsFor(wide, [100, 100, 100], narrow);
    expect(hw[0]).toBe(cellHeight(plainSpans(text), 36, 200, narrow));
    const tall: TableData = { ...M, cells: [{ row: "r1", col: "c1", text, fill: null, shade: null, spans: plainSpans(text) }], merges: [{ row: "r1", col: "c1", rows: 2, cols: 1 }] };
    const ht = rowHeightsFor(tall, [100, 100, 100], narrow);
    const one = cellHeight(plainSpans(""), 36, 100, narrow);
    expect([ht[0], ht[1], ht[2]]).toEqual([one, Math.max(one, cellHeight(plainSpans(text), 36, 100, narrow) - one), one]);
  });

  it("cellContent : texte, remplissage et ombrage d'une cellule par ids", () => {
    expect(cellContent(M, "r1", "c1")).toEqual({ text: "Lundi", spans: plainSpans("Lundi"), fill: null, shade: "#94a3b8" });
  });
});

describe("table-geom — cellules par segments (C7b, R17)", () => {
  /** Mesure par face : 10 par caractère, 30 en gras. */
  const byFace: Measure = (s, _size, face) => s.length * (face?.bold ? 30 : 10);

  it("cellHeight : segments mesurés avec leur face ; un mot gras qui ne tient plus passe à la ligne", () => {
    const plainH = cellHeight(plainSpans("aaaa aaaa"), 36, 240, byFace);
    const boldH = cellHeight([{ text: "aaaa aaaa", attrs: { bold: true } }], 36, 240, byFace);
    expect(plainH).toBe(36 * 1.25 + 2 * TABLE_PADDING);
    expect(boldH).toBe(2 * 36 * 1.25 + 2 * TABLE_PADDING);
  });

  it("cellHeight : un segment de taille 72 fixe la hauteur de sa ligne", () => {
    expect(cellHeight([plainSpans("Le ")[0]!, { text: "chat", attrs: { size: 72 } }], 36, 240, narrow)).toBe(72 * 1.25 + 2 * TABLE_PADDING);
  });

  it("cellule sans attribut : même hauteur que le texte brut d'avant (C10a)", () => {
    expect(cellHeight(plainSpans("Lundi"), 36, 240, narrow)).toBe(richBoxHeight(layoutRich(plainSpans("Lundi"), { size: 36 }, 240 - 2 * TABLE_PADDING, narrow)) + 2 * TABLE_PADDING);
  });

  it("rowHeightsFor : mesure les segments de chaque cellule", () => {
    const big: TableData = { ...T, cells: [{ row: "r1", col: "c1", text: "chat", fill: null, shade: null, spans: [{ text: "chat", attrs: { size: 72 } }] }] };
    expect(rowHeightsFor(big, [240, 100], narrow)[0]).toBe(72 * 1.25 + 2 * TABLE_PADDING);
  });

  it("cellContent : segments de la cellule ; cellule absente : un segment vide", () => {
    const rich: TableData = { ...T, cells: [{ row: "r1", col: "c1", text: "ab", fill: null, shade: null, spans: [{ text: "ab", attrs: { bold: true } }] }] };
    expect(cellContent(rich, "r1", "c1").spans).toEqual([{ text: "ab", attrs: { bold: true } }]);
    expect(cellContent(rich, "r2", "c2").spans).toEqual(plainSpans(""));
  });

  it("tableAt garde le plus haut (D28, elementIdsOfKind)", () => {
    const doc = realCore.blank();
    const page = doc.pageIds()[0] ?? "";
    const add = (x: number): string => doc.apply({ type: "AddTable", page, x, y: 0, cols: 2, rows: 2, colWidth: 240, rowHeight: 64, color: "#000000", size: 36 }).ids[0] ?? "";
    add(0);
    const top = add(100);
    expect(tableAt(doc, page, 150, 10)?.id).toBe(top);
  });

  it("requiredSizes (D34) : objet + 2 × marge, plancher 64 en hauteur et 2 × 8 + 24 en largeur", () => {
    const t: TableData = { color: "#000000", size: 36, cols: [{ id: "c0", width: 240 }, { id: "c1", width: 240 }], rows: [{ id: "r0", height: 64 }, { id: "r1", height: 64 }], cells: [], merges: [] };
    const measure = (s: string, size: number): number => s.length * size * 0.5;
    const r = requiredSizes(t, [{ row: "r1", col: "c1", w: 400, h: 300 }], [240, 240], measure);
    expect(r.cols).toEqual([40, 416]);
    expect(r.rows[1]).toBe(316);
    expect(r.rows[0]).toBeGreaterThanOrEqual(64);
  });
});

describe("D10 : cellContaining (T8)", () => {
  it("D10 : cellContaining rend la case qui contient la boîte (tolérance demi-épaisseur), null si elle déborde", () => {
    const doc = realCore.blank();
    const page = doc.pageIds()[0] ?? "";
    const id = doc.apply({ type: "AddTable", page, x: 0, y: 0, cols: 3, rows: 3, colWidth: 240, rowHeight: 64, color: "#000000", size: 36 }).ids[0] ?? "";
    const v = doc.element(id);
    if (v?.kind !== "table") throw new Error("tableau");
    expect(cellContaining(doc, page, { x0: 20, y0: 70, x1: 200, y1: 126 }, 20, 90, 2)).toEqual([id, v.table.rows[1]?.id, v.table.cols[0]?.id]);
    expect(cellContaining(doc, page, { x0: 20, y0: 70, x1: 300, y1: 126 }, 20, 90, 2)).toBeNull();
  });
});

describe("cellContent : fond d'image (T9, S5)", () => {
  it("S5 : bg présent quand la case a un fond, absent sinon", () => {
    const bg = "a".repeat(64);
    const t = { color: "#000000", size: 36, cols: [{ id: "c", width: 240 }], rows: [{ id: "r", height: 64 }], cells: [{ row: "r", col: "c", text: "", fill: null, shade: null, spans: [], bg }], merges: [] };
    expect(cellContent(t, "r", "c").bg).toBe(bg);
    expect("bg" in cellContent({ ...t, cells: [] }, "r", "c")).toBe(false);
  });
});

describe("TB1 bordures", () => {
  const t3 = (): TableData => ({
    color: "#000", size: 36, merges: [], cells: [],
    cols: [{ id: "a", width: 240 }, { id: "b", width: 240 }, { id: "c", width: 240 }],
    rows: [{ id: "r0", height: 64 }, { id: "r1", height: 64 }],
  });
  it("TB1 edgeAt : bord droit de la colonne 0 à ± tol ; bord gauche exclu ; bord bas de la ligne 1", () => {
    expect(edgeAt(t3(), 243, 30, 6)).toEqual({ axis: "col", index: 0 });
    expect(edgeAt(t3(), 3, 30, 6)).toBeNull();
    expect(edgeAt(t3(), 100, 131, 6)).toEqual({ axis: "row", index: 1 });
    expect(edgeAt(t3(), 100, 30, 6)).toBeNull();
  });
  it("TB1 cellGrips : milieu du bord droit et du bord bas de la zone", () => {
    expect(cellGrips(t3(), { row: 1, col: 1 })).toEqual([
      { kind: "col", x: 480, y: 96, index: 1 },
      { kind: "row", x: 360, y: 128, index: 1 },
    ]);
  });
  it("TB1 linkedBoxes : boîte locale des objets liés au tableau, `skip` exclu", () => {
    const doc = {
      elementIds: () => ["t", "o", "p"],
      element: (id: string) => (id === "o" ? { id, cell: ["t", "r1", "b"] } : id === "p" ? { id, cell: ["x", "r0", "a"] } : { id }) as never,
      bounds: (ids: readonly string[]) => (ids[0] === "o" ? { x0: 1010, y0: 2010, x1: 1110, y1: 2060 } : null),
    };
    expect(linkedBoxes(doc, "pg", { id: "t", transform: [1, 0, 0, 1, 1000, 2000] }, narrow)).toEqual([{ row: "r1", col: "b", w: 100, h: 50 }]);
    expect(linkedBoxes(doc, "pg", { id: "t", transform: [1, 0, 0, 1, 1000, 2000] }, narrow, ["o"])).toEqual([]);
  });
  it("C4 linkedBoxes : un texte logé compte la largeur de ses lignes (boîte 600 d'un clic), pas sa boîte", () => {
    const txt = { id: "o", kind: "text", transform: [1, 0, 0, 1, 1010, 2010], cell: ["t", "r1", "b"], style: { color: "#000000", width: 1 }, text: { content: "chat", size: 36, boxWidth: 600, boxHeight: 45, spans: plainSpans("chat") } };
    const doc = {
      elementIds: () => ["t", "o"],
      element: (id: string) => (id === "o" ? txt : { id }) as never,
      bounds: (ids: readonly string[]) => (ids[0] === "o" ? { x0: 1010, y0: 2010, x1: 1610, y1: 2055 } : null),
    };
    expect(linkedBoxes(doc, "pg", { id: "t", transform: [1, 0, 0, 1, 1000, 2000] }, narrow)).toEqual([{ row: "r1", col: "b", w: 40, h: 45 }]);
  });
});

describe("naturalWidth (D14, DS7)", () => {
  const m = (s: string) => s.length * 10;
  const t = (texts: Record<string, string>, merges: TableData["merges"] = []): TableData => ({
    color: "#000", size: 36, merges,
    cols: [{ id: "a", width: 100 }, { id: "b", width: 100 }],
    rows: [{ id: "r0", height: 64 }, { id: "r1", height: 64 }],
    cells: Object.entries(texts).map(([k, text]) => {
      const [row, col] = k.split(":");
      return { row: row ?? "", col: col ?? "", text, fill: null, shade: null, spans: [{ text, attrs: {} }] };
    }),
  });
  it("naturalWidth : ligne la plus longue sans retour + 2 × marge ; paragraphes séparés", () => {
    expect(naturalWidth(t({ "r0:a": "Photosynthèse", "r1:a": "ab\nabcdef" }), 0, m)).toBe(130 + 16);
  });
  it("naturalWidth : zone de deux colonnes ignorée ; colonne vide : 2 × marge", () => {
    expect(naturalWidth(t({ "r0:a": "abcdefghij" }, [{ row: "r0", col: "a", rows: 1, cols: 2 }]), 0, m)).toBe(16);
  });
});

describe("cellTextFrame (D15, DS6)", () => {
  const base = (cell: Partial<TableData["cells"][number]>): TableData => ({
    color: "#000", size: 36, merges: [],
    cols: [{ id: "a", width: 240 }], rows: [{ id: "r", height: 164 }],
    cells: [{ row: "r", col: "a", text: "x", fill: null, shade: null, spans: [{ text: "x", attrs: {} }], ...cell }],
  });
  it("cellTextFrame : sans alignement : la boîte intérieure, ha left", () => {
    expect(cellTextFrame(base({}), { row: 0, col: 0 }, 45)).toEqual({ x: 8, y: 8, w: 224, h: 148, ha: "left" });
  });
  it("cellTextFrame : va middle descend de (148 − 45) / 2, bottom de 148 − 45 ; ha porté", () => {
    expect(cellTextFrame(base({ va: "middle", ha: "center" }), { row: 0, col: 0 }, 45)).toEqual({ x: 8, y: 8 + 51.5, w: 224, h: 148 - 51.5, ha: "center" });
    expect(cellTextFrame(base({ va: "bottom" }), { row: 0, col: 0 }, 45)).toMatchObject({ y: 8 + 103 });
    // Texte plus haut que la case : aucune descente (jamais au-dessus du coin intérieur).
    expect(cellTextFrame(base({ va: "bottom" }), { row: 0, col: 0 }, 400)).toMatchObject({ y: 8 });
  });
});

/** OH67 (T13) : marge gauche et haute d'une case (`inset`, tableau importé d'un PDF). Seules la gauche et le haut
 *  changent ; droite et bas gardent TABLE_PADDING, et la hauteur exigée vaut texte + max(2 × TABLE_PADDING, marge haute) :
 *  une marge symétrique (ou marge haute + texte + TABLE_PADDING) ferait grandir les lignes au-delà des hauteurs du PDF. */
describe("inset : marge gauche et haute d'une case (OH67, T13)", () => {
  const inset = { left: 20, top: 30 } as const;
  const base = (cell: Partial<TableData["cells"][number]>, text = "x"): TableData => ({
    color: "#000", size: 36, merges: [],
    cols: [{ id: "a", width: 240 }], rows: [{ id: "r", height: 164 }],
    cells: [{ row: "r", col: "a", text, fill: null, shade: null, spans: plainSpans(text), ...cell }],
  });
  const a0 = { row: 0, col: 0 };
  // m1 (relecture OH67) : le bas suit `cellHeight` (max(2 × TABLE_PADDING − haut, 0), 0 pour une marge haute de 30).
  it("cellInnerBox, cellTextFrame : la boîte part de la marge ; droite TABLE_PADDING, bas max(2 × TABLE_PADDING − haut, 0)", () => {
    expect(cellInnerBox(base({ inset }), a0)).toEqual({ x: 20, y: 30, w: 240 - 20 - TABLE_PADDING, h: 164 - 30 });
    expect(cellTextFrame(base({ inset }), a0, 45)).toEqual({ x: 20, y: 30, w: 212, h: 134, ha: "left" });
    expect(cellTextFrame(base({ inset, va: "bottom" }), a0, 45)).toMatchObject({ y: 30 + (134 - 45) });
    expect(cellTextFrame(base({ inset, va: "middle" }), a0, 45)).toMatchObject({ y: 30 + (134 - 45) / 2 });
  });
  it("relecture OH67 (tour 2) : requiredSizes suit la marge de la case : objet + gauche + TABLE_PADDING, + haute + bas", () => {
    const t: TableData = { ...base({ inset }), rows: [{ id: "r", height: 64 }] };
    const r = requiredSizes(t, [{ row: "r", col: "a", w: 400, h: 300 }], [240], (s, size) => s.length * size * 0.5);
    expect(r.cols).toEqual([400 + 20 + TABLE_PADDING]);
    expect(r.rows).toEqual([300 + 30]);
  });
  it("sans marge (absente) : la sortie d'aujourd'hui", () => {
    expect(cellInnerBox(base({}), a0)).toEqual({ x: TABLE_PADDING, y: TABLE_PADDING, w: 240 - 2 * TABLE_PADDING, h: 164 - 2 * TABLE_PADDING });
  });
  // m1 (relecture OH67) : la boîte sert de découpe (`cellTextBoxes`) ; elle suit `cellHeight` : bas = max(2 × TABLE_PADDING
  // − marge haute, 0). Texte de 8 dans une rangée de Writer (marge haute 16,09) : le bas des jambages reste dedans.
  it("la boîte contient le bas du texte dans une rangée à sa hauteur exigée ; sans marge, bas = TABLE_PADDING", () => {
    for (const ins of [{ left: 9.35, top: 16.09 }, { left: 20, top: 30 }, { left: 20, top: 12 }, { left: 8, top: 8 }]) {
      const t0: TableData = { ...base({ inset: ins }), size: 8 };
      const h = rowHeightsFor(t0, [240], narrow)[0] ?? 0;
      const t: TableData = { ...t0, rows: [{ id: "r", height: h }] };
      const text = h - Math.max(2 * TABLE_PADDING, ins.top);
      const box = cellInnerBox(t, a0);
      expect(box.y + box.h, `marge haute ${ins.top}`).toBeCloseTo(ins.top + text, 9);
    }
    expect(cellInnerBox(base({}), a0).h).toBe(164 - 2 * TABLE_PADDING);
  });
  it("rowHeightsFor : texte + max(2 × TABLE_PADDING, marge haute), jamais deux fois la marge haute", () => {
    const plain = rowHeightsFor(base({}), [240], narrow)[0]!;
    expect(rowHeightsFor(base({ inset }), [240], narrow)[0]).toBe(plain + (30 - 2 * TABLE_PADDING));
    // Marge haute sous 2 × TABLE_PADDING : la hauteur d'aujourd'hui.
    expect(rowHeightsFor(base({ inset: { left: 20, top: 12 } }), [240], narrow)[0]).toBe(plain);
    // Ligne d'un tableau de Writer (deux-pages.pdf) : 60,63 unités, texte de 35,48, marge haute 16,09 : la saisie ne la
    // fait pas grandir.
    const writer = (top: number): number => cellHeight(plainSpans("Élève"), 35.48, 487.66, narrow, { left: 9.35, top });
    expect(writer(16.09)).toBeLessThanOrEqual(60.63);
    expect(writer(16.09) + TABLE_PADDING).toBeGreaterThan(60.63);
    // Largeur du texte : colonne − marge gauche − TABLE_PADDING (22 caractères de 10 tiennent dans 212, pas dans 200).
    const long = "aaaaaaaaaa bbbbbbbbbb";
    const one = rowHeightsFor(base({ inset }, long), [240], narrow)[0]!;
    expect(one).toBe(rowHeightsFor(base({ inset }), [240], narrow)[0]);
    expect(rowHeightsFor(base({ inset: { left: 20 + 13, top: 30 } }, long), [240], narrow)[0]).toBeGreaterThan(one);
  });
  it("naturalWidth : ligne la plus longue + marge gauche + TABLE_PADDING", () => {
    expect(naturalWidth(base({ inset }, "abcdefghij"), 0, narrow)).toBe(100 + 20 + TABLE_PADDING);
  });
});

describe("movedOrder, keepsMerges (D18, DS8)", () => {
  it("movedOrder : ligne 2 sur la ligne 0 : 2, 0, 1 ; bloc 0..1 sur la ligne 2 : 2, 0, 1", () => {
    expect(movedOrder(["a", "b", "c"], 2, 2, destOf(2, 2, 0))).toEqual(["c", "a", "b"]);
    expect(movedOrder(["a", "b", "c"], 0, 1, destOf(0, 1, 2))).toEqual(["c", "a", "b"]);
  });
  it("movedOrder : arrivée dans le bloc : ordre inchangé", () => {
    expect(movedOrder(["a", "b", "c"], 0, 1, destOf(0, 1, 1))).toEqual(["a", "b", "c"]);
  });
  it("keepsMerges : zone r0..r1 entière déplacée : vrai ; coupée : faux", () => {
    const t: TableData = {
      color: "#000", size: 36, cells: [], merges: [{ row: "a", col: "x", rows: 2, cols: 1 }],
      cols: [{ id: "x", width: 100 }], rows: [{ id: "a", height: 64 }, { id: "b", height: 64 }, { id: "c", height: 64 }],
    };
    expect(keepsMerges(t, "row", ["c", "a", "b"])).toBe(true);
    expect(keepsMerges(t, "row", ["a", "c", "b"])).toBe(false);
  });
});

describe("frenchNumber (DS9, C4)", () => {
  it("OG79 : valeurs admises : signe moins ou U+2212, milliers groupés par espace, U+00A0 ou U+202F, virgule décimale", () => {
    expect(["12", "-3", "\u22123", "1 000", "1\u00a0000,5", "12\u202f345\u202f678", "0,25"].map(frenchNumber)).toEqual([12, -3, -3, 1000, 1000.5, 12345678, 0.25]);
  });
  it("OG79 : refus : point décimal, groupes mal formés, virgule seule ou double, signe plus, exposant, blancs, texte", () => {
    for (const s of ["1.5", "1.000", "1 00", "10 00", "1  000", "12,", ",5", "1,2,3", "+3", "1e3", " 12", "12 ", "", "-", "douze", "1 000 000,5,1"]) expect(frenchNumber(s), s).toBeNull();
  });
});

describe("sortedRows (D20, DS9)", () => {
  const col = (texts: readonly string[], header = false, merges: TableData["merges"] = []): TableData => ({
    color: "#000", size: 36, merges, ...(header ? { header: true } : {}),
    cols: [{ id: "a", width: 100 }, { id: "b", width: 100 }],
    rows: texts.map((_, i) => ({ id: `r${i}`, height: 64 })),
    cells: texts.flatMap((text, i) => (text === "" ? [] : [{ row: `r${i}`, col: "a", text, fill: null, shade: null, spans: [{ text, attrs: {} }] }])),
  });
  it("sortedRows : nombres en ordre numérique fr, en-tête gardé en tête", () => {
    expect(sortedRows(col(["Nombre", "10", "9", "100"], true), 0, "asc")).toEqual(["r0", "r2", "r1", "r3"]);
    expect(sortedRows(col(["Nombre", "10", "9", "100"], true), 0, "desc")).toEqual(["r0", "r3", "r1", "r2"]);
  });
  it("sortedRows : vides en dernier dans les deux sens ; casse et accents ignorés, stable", () => {
    expect(sortedRows(col(["b", "", "A", "a"]), 0, "asc")).toEqual(["r2", "r3", "r0", "r1"]);
    expect(sortedRows(col(["b", "", "A", "a"]), 0, "desc")).toEqual(["r0", "r2", "r3", "r1"]);
  });
  it("C4 DS9 : colonne de nombres français : ordre des valeurs (décimales, négatifs, milliers)", () => {
    expect(sortedRows(col(["2,5", "2,05", "2,10"]), 0, "asc")).toEqual(["r1", "r2", "r0"]);
    expect(sortedRows(col(["2,5", "2,05", "2,10"]), 0, "desc")).toEqual(["r0", "r2", "r1"]);
    expect(sortedRows(col(["-3", "-5", "\u22124"]), 0, "asc")).toEqual(["r1", "r2", "r0"]);
    expect(sortedRows(col(["1 000", "12\u00a0500", "999", "2\u202f000"]), 0, "asc")).toEqual(["r2", "r0", "r3", "r1"]);
  });
  it("C4 DS9 : en-tête et vides hors du test des nombres ; une case non numérique rend la colonne au collateur", () => {
    expect(sortedRows(col(["Valeur", "2,5", "", "2,05"], true), 0, "asc")).toEqual(["r0", "r3", "r1", "r2"]);
    expect(sortedRows(col(["2,5", "", "-1"]), 0, "desc")).toEqual(["r0", "r2", "r1"]);
    expect(sortedRows(col(["10", "b", "9", "a"]), 0, "asc")).toEqual(["r2", "r0", "r3", "r1"]);
  });
  it("sortedRows : zone sur deux lignes : refus (null)", () => {
    expect(sortedRows(col(["x", "y", "z"], false, [{ row: "r0", col: "b", rows: 2, cols: 1 }]), 0, "asc")).toBeNull();
  });
  it("sortedRows : zone d'une seule ligne : admise ; une case couverte prend le texte de l'ancre", () => {
    const t = col(["z", "y"], false, [{ row: "r0", col: "a", rows: 1, cols: 2 }]);
    expect(sortedRows(t, 0, "asc")).toEqual(["r1", "r0"]);
    expect(sortedRows(t, 1, "asc")).toEqual(["r0", "r1"]);
  });
});

describe("acceptsDrop, parseLabels (D21, DS5)", () => {
  const t = (header: boolean): TableData => ({
    color: "#000", size: 36, merges: [], cells: [], ...(header ? { header: true } : {}),
    cols: [{ id: "a", width: 100, accept: ["chat", "Chien"] }, { id: "b", width: 100 }],
    rows: [{ id: "r0", height: 64 }, { id: "r1", height: 64 }],
  });
  it("acceptsDrop : libellé de la liste (casse, blancs de bord) ; autre libellé, objet non texte : refus ; colonne sans liste : tout", () => {
    expect(acceptsDrop(t(false), { row: 1, col: 0 }, "  CHAT ")).toBe(true);
    expect(acceptsDrop(t(false), { row: 1, col: 0 }, "chien")).toBe(true);
    expect(acceptsDrop(t(false), { row: 1, col: 0 }, "truite")).toBe(false);
    expect(acceptsDrop(t(false), { row: 1, col: 0 }, null)).toBe(false);
    expect(acceptsDrop(t(false), { row: 1, col: 1 }, null)).toBe(true);
  });
  it("acceptsDrop : case d'en-tête d'une colonne à liste : refus", () => {
    expect(acceptsDrop(t(true), { row: 0, col: 0 }, "chat")).toBe(false);
    expect(acceptsDrop(t(true), { row: 0, col: 1 }, "chat")).toBe(true);
  });
  it("parseLabels : virgule, point-virgule, retour ; blancs, vides et doublons (sans casse) retirés ; 64 au plus", () => {
    expect(parseLabels(" chat, chien ;Chat\n\n poisson ")).toEqual(["chat", "chien", "poisson"]);
    expect(parseLabels(Array.from({ length: 70 }, (_, i) => `e${i}`).join(","))).toHaveLength(64);
  });
});

describe("OG91 texte logé justifié", () => {
  it("OG91 texte logé justifié : bord droit = bw ; à gauche, le bout de la plus longue ligne", () => {
    const doc = realCore.blank();
    const page = doc.pageIds()[0] ?? "";
    const measure: Measure = (s, size) => s.length * size * 0.5;
    const put = (look?: { textAlign: "justify" }): string =>
      doc.apply({ type: "SetText", page, id: null, x: 0, y: 0, content: "aa bb cc dd ee", color: "#000000", size: 20, boxWidth: 85, boxHeight: 50, ...(look ? { look } : {}) }).ids[0] ?? "";
    expect(contentBounds(doc, [put({ textAlign: "justify" })], measure)!.x1).toBeCloseTo(85);
    expect(contentBounds(doc, [put()], measure)!.x1).toBeCloseTo(80);
  });
});

describe("OH46 : case avec exposant (M1, #7)", () => {
  it("OH46 : case avec exposant : hauteur inchangée", () => {
    const plainH = cellHeight(plainSpans("x2"), 36, 240, narrow);
    expect(plainH).toBe(36 * 1.25 + 2 * TABLE_PADDING);
    expect(cellHeight([{ text: "x", attrs: {} }, { text: "2", attrs: { script: "super" } }], 36, 240, narrow)).toBe(plainH);
    expect(cellHeight([{ text: "2", attrs: { script: "super" } }], 36, 240, narrow)).toBe(plainH);
    expect(cellHeight([{ text: "2", attrs: { script: "sub" } }], 36, 240, narrow)).toBe(plainH);
  });
});

it("OS11 (E2-6) : un tableau dont la boîte ne contient pas le point n'est pas lu ; celui qui la contient l'est", () => {
  const doc = realCore.blank();
  const page = doc.pageIds()[0]!;
  const add = (x: number): string => doc.apply({ type: "AddTable", page, x, y: 100, rows: 2, cols: 2, colWidth: 100, rowHeight: 40, color: "#000000", size: 24 }).ids[0]!;
  const [a, b] = [add(100), add(800)];
  const read: string[] = [];
  const src = { elementIdsOfKind: doc.elementIdsOfKind.bind(doc), bounds: doc.bounds.bind(doc), element: (id: string) => (read.push(id), doc.element(id)) };
  expect(tableAt(src, page, 500, 900)).toBeNull();
  expect(read).toEqual([]);
  expect(tableAt(src, page, 850, 120)?.id).toBe(b);
  expect(read).toEqual([b]);
  // Au bord exact, même réponse qu'en lisant tout.
  const { bounds: _b, ...all } = src;
  for (const [x, y] of [[100, 100], [300, 180], [299.999, 179.999], [100.0001, 100.0001], [99.9, 120], [300.1, 120]] as const) expect(tableAt(src, page, x, y)?.id ?? null).toBe(tableAt(all, page, x, y)?.id ?? null);
  expect(a).not.toBe(b);
});
