import * as pdfLib from "pdf-lib";
import { beforeAll, describe, expect, it } from "vitest";
import { pdfDiapos, pdfTableaux, TABLEAUX } from "../../../../scripts/essais/fabriques/pdf.mjs";
import { PAGE_WIDTH } from "../core/api";
import { cellHeight, TABLE_PADDING } from "../engine/table-geom";
import type { Measure } from "../engine/text-layout";
import { plainSpans } from "../core/rich-text";
import { TEXT_TOP } from "./pdf-board";
import { extractPdfPage, type PdfImage, type PdfjsObjectsPage, type PdfjsOps, type PdfPageObjects, type PdfPath, type PdfSubpath, type PdfTextItem } from "./pdf-objects";
import { alignOn, CELL_TEXT_TOP, FIDELITY_MIN, findPdfTables, INSET_MAX, MAX_TABLE_SEGMENTS, NO_PDF_TABLES, TABLE_FIDELITY, type PdfTable } from "./pdf-tables";

const SIZE = 12;
/** Tronçon : 0,5 × taille par caractère, boîte de 1,1 × taille dont 0,9 au-dessus de la ligne de base. */
function word(str: string, x: number, baseline: number, o: Partial<PdfTextItem> = {}): PdfTextItem {
  const size = o.size ?? SIZE;
  return { x, y: baseline - 0.9 * size, w: str.length * 0.5 * size, h: 1.1 * size, str, font: "Helvetica", generic: "sans-serif", size, color: "#000000", bold: false, italic: false, angle: 0, ox: x, oy: baseline, length: str.length * 0.5 * size, baseline, invisible: false, ...o };
}
const seg = (x0: number, y0: number, x1: number, y1: number): PdfSubpath => ({ kind: "line", points: [x0, y0, x1, y1], closed: false, box: [Math.min(x0, x1), Math.min(y0, y1), Math.abs(x1 - x0), Math.abs(y1 - y0)] });
const rectSub = (x: number, y: number, w: number, h: number): PdfSubpath => ({ kind: "rect", points: [x, y, x + w, y + h], closed: true, box: [x, y, w, h] });
const path = (subpaths: PdfSubpath[], o: Partial<PdfPath> = {}): PdfPath => ({ op: 0, order: 0, subpaths, fill: null, stroke: "#000000", width: 0.75, fillAlpha: 1, strokeAlpha: 1, ...o });
/** Page `w` × `h` ; `lines` : tronçons par ligne (défaut : une ligne par tronçon), triées comme `pdf-objects` (y puis x). */
function page(items: PdfTextItem[], paths: PdfPath[], o: { lines?: number[][]; images?: PdfImage[]; w?: number; h?: number } = {}): PdfPageObjects {
  const groups = o.lines ?? items.map((_, i) => [i]);
  const lines = groups
    .map((ids) => {
      const ts = ids.map((i) => items[i]!);
      const x = Math.min(...ts.map((t) => t.x));
      const y = Math.min(...ts.map((t) => t.y));
      return { x, y, w: Math.max(...ts.map((t) => t.x + t.w)) - x, h: Math.max(...ts.map((t) => t.y + t.h)) - y, baseline: ts[0]!.baseline, size: ts[0]!.size, angle: ts[0]!.angle, items: ids };
    })
    .sort((a, b) => a.y - b.y || a.x - b.x);
  return { w: o.w ?? 612, h: o.h ?? 792, items, lines, blocks: [], paths, images: o.images ?? [], clipPaths: [], clips: 0, unsupported: {} };
}
/** Grille de largeurs `cols` × hauteurs `rows` au coin (x0, y0) : un chemin par bord élémentaire (ordre 1, 2, …), sauf
 *  ceux que `skip("h", ligne, colonne)` ou `skip("v", colonne, ligne)` retire. */
function grid(x0: number, y0: number, cols: number[], rows: number[], skip: (axis: "h" | "v", line: number, k: number) => boolean = () => false, o: Partial<PdfPath> = {}): { paths: PdfPath[]; xs: number[]; ys: number[] } {
  const xs = cols.reduce((a, w) => [...a, a.at(-1)! + w], [x0]);
  const ys = rows.reduce((a, h) => [...a, a.at(-1)! + h], [y0]);
  const paths: PdfPath[] = [];
  ys.forEach((y, j) => cols.forEach((_, i) => { if (!skip("h", j, i)) paths.push(path([seg(xs[i]!, y, xs[i + 1]!, y)], { order: paths.length + 1, ...o })); }));
  xs.forEach((x, i) => rows.forEach((_, j) => { if (!skip("v", i, j)) paths.push(path([seg(x, ys[j]!, x, ys[j + 1]!)], { order: paths.length + 1, ...o })); }));
  return { paths, xs, ys };
}
/** Texte de case comme Writer : 3 pt du bord gauche, ligne de base à haut de case + 3 + 0,76 × taille. */
const inCell = (s: string, xs: number[], ys: number[], r: number, c: number, o: Partial<PdfTextItem> = {}): PdfTextItem => word(s, xs[c]! + 3, ys[r]! + 3 + 0.76 * (o.size ?? SIZE), o);
const textOf = (p: PdfPageObjects, t: PdfTable, r: number, c: number): string => (t.cells.find((x) => x.row === r && x.col === c)?.lines ?? []).map((l) => l.map((k) => p.items[k]!.str).join("")).join("\n");
const cellOf = (t: PdfTable, r: number, c: number) => t.cells.find((x) => x.row === r && x.col === c);
const none = (p: PdfPageObjects): void => {
  expect(findPdfTables(p)).toEqual(NO_PDF_TABLES);
};
const G = (): { paths: PdfPath[]; xs: number[]; ys: number[] } => grid(72, 100, [100, 100, 100], [24, 24, 24, 24]);

describe("OH67 : reconnaissance des tableaux (D2 à D8, D10, D12, D13, D28)", () => {
  it("brief : une grille de 3 × 4 sur traits synthétiques donne un tableau de 3 colonnes × 4 lignes, le bon texte dans chaque case", () => {
    const g = G();
    const items: PdfTextItem[] = [];
    for (let r = 0; r < 4; r++) for (let c = 0; c < 3; c++) items.push(inCell(`L${r}C${c}`, g.xs, g.ys, r, c));
    const p = page(items, g.paths);
    const f = findPdfTables(p);
    expect(f.tables).toHaveLength(1);
    const t = f.tables[0]!;
    expect([t.xs.length - 1, t.ys.length - 1]).toEqual([3, 4]);
    expect([t.xs, t.ys]).toEqual([g.xs, g.ys]);
    for (let r = 0; r < 4; r++) for (let c = 0; c < 3; c++) expect(textOf(p, t, r, c)).toBe(`L${r}C${c}`);
    expect([t.merges, t.stroke, t.width, t.order]).toEqual([[], "#000000", 0.75, 1]);
    expect([...f.items].sort((a, b) => a - b)).toEqual(items.map((_, i) => i));
    expect([...f.subpaths.keys()].sort((a, b) => a - b)).toEqual(g.paths.map((_, i) => i));
  });
  it("brief : des traits qui ne ferment pas une grille (bord droit absent, bord du bas coupé) ne donnent aucun tableau, rien consommé", () => {
    const open = grid(72, 100, [100, 100, 100], [24, 24, 24, 24], (axis, line) => axis === "v" && line === 3);
    none(page([inCell("A", open.xs, open.ys, 0, 0)], open.paths));
    const cut = grid(72, 100, [100, 100, 100], [24, 24, 24, 24], (axis, line, k) => axis === "h" && line === 4 && k === 1);
    none(page([inCell("A", cut.xs, cut.ys, 0, 0)], cut.paths));
  });
  it("D8 : filets horizontaux seuls (aucun trait vertical) : aucun tableau", () => {
    const g = grid(72, 100, [100, 100, 100], [24, 24, 24, 24], (axis) => axis === "v");
    none(page([inCell("A", g.xs, g.ys, 0, 0)], g.paths));
  });
  it("D3 : un chemin qui porte toute la grille et un trait hors du tableau : seuls les sous-chemins de la grille sont consommés", () => {
    const g = grid(72, 100, [100, 100], [24, 24]);
    const all = path([...g.paths.flatMap((q) => q.subpaths), seg(72, 400, 300, 400)], { order: 1 });
    const f = findPdfTables(page([inCell("A", g.xs, g.ys, 0, 0)], [all]));
    expect(f.tables).toHaveLength(1);
    expect([...f.subpaths.get(0)!].sort((a, b) => a - b)).toEqual(g.paths.map((_, k) => k));
  });
  it("D3 : cadre tracé en polyligne (`poly`) : jamais un bord, le tableau est douteux", () => {
    const g = grid(72, 100, [100, 100, 100], [24, 24], (axis, line) => (axis === "h" && (line === 0 || line === 2)) || (axis === "v" && (line === 0 || line === 3)));
    const frame = path([{ kind: "poly", points: [72, 100, 372, 100, 372, 148, 72, 148, 72, 100], closed: true, box: [72, 100, 300, 48] }], { order: 0 });
    none(page([inCell("A", g.xs, g.ys, 0, 0)], [frame, ...g.paths]));
  });
  it("D3, D13 : rectangle plein et tracé pour cadre : ses côtés servent de bords et son fond va à toutes les cases ; consommé", () => {
    const inner = grid(72, 100, [100, 100], [24, 24], (axis, line) => (axis === "h" && line !== 1) || (axis === "v" && line !== 1));
    const frame = path([rectSub(72, 100, 200, 48)], { order: 0, fill: "#d9e2f3" });
    const f = findPdfTables(page([inCell("A", inner.xs, inner.ys, 0, 0)], [frame, ...inner.paths]));
    expect(f.tables).toHaveLength(1);
    const t = f.tables[0]!;
    expect([0, 1].flatMap((r) => [0, 1].map((c) => cellOf(t, r, c)?.fill))).toEqual(["#d9e2f3", "#d9e2f3", "#d9e2f3", "#d9e2f3"]);
    expect(f.subpaths.get(0)).toEqual(new Set([0]));
    expect(t.order).toBe(0);
  });
  it("D13 : paire de LibreOffice (fond plein, puis contour du même rectangle) : bords et fond repris, les deux chemins consommés", () => {
    const inner = grid(72, 100, [100, 100], [24, 24], (axis, line) => (axis === "h" && line !== 1) || (axis === "v" && line !== 1));
    const fond = path([rectSub(72, 100, 200, 48)], { order: 0, fill: "#ffe699", stroke: null });
    const contour = path([rectSub(72, 100, 200, 48)], { order: 1, fill: null });
    const f = findPdfTables(page([inCell("A", inner.xs, inner.ys, 0, 0)], [fond, contour, ...inner.paths]));
    expect(f.tables).toHaveLength(1);
    expect(cellOf(f.tables[0]!, 1, 1)?.fill).toBe("#ffe699");
    expect([f.subpaths.get(0), f.subpaths.get(1)]).toEqual([new Set([0]), new Set([0])]);
  });
  it("D13 : fond d'une ligne de cases (en-tête) et d'une case seule : fonds repris ; fond plus grand que le tableau : laissé", () => {
    const g = G();
    const header = path([rectSub(72, 100, 300, 24)], { order: 0, fill: "#d9e2f3", stroke: null });
    const one = path([rectSub(172, 124, 100, 24)], { order: 0, fill: "#c00000", stroke: null });
    const behind = path([rectSub(40, 60, 400, 200)], { order: 0, fill: "#eeeeee", stroke: null });
    const p = page([inCell("Gaz", g.xs, g.ys, 0, 0)], [behind, header, one, ...g.paths]);
    const f = findPdfTables(p);
    const t = f.tables[0]!;
    expect([0, 1, 2].map((c) => cellOf(t, 0, c)?.fill)).toEqual(["#d9e2f3", "#d9e2f3", "#d9e2f3"]);
    expect(cellOf(t, 1, 1)?.fill).toBe("#c00000");
    expect(cellOf(t, 2, 2)).toBeUndefined();
    expect([f.subpaths.has(0), f.subpaths.has(1), f.subpaths.has(2)]).toEqual([false, true, true]);
  });
  it("D13 : fond posé dans une case sans être aligné sur elle : douteux, rien consommé", () => {
    const g = G();
    none(page([inCell("A", g.xs, g.ys, 0, 0)], [path([rectSub(182, 128, 30, 10)], { fill: "#c00000", stroke: null }), ...g.paths]));
  });
  it("D6 : image, ellipse ou trait oblique dans la boîte : douteux", () => {
    const g = G();
    const image: PdfImage = { op: 0, order: 0, key: "im", matrix: [1, 0, 0, 1, 190, 128], pxw: 20, pxh: 10, channels: 3, data: new Uint8Array(600) };
    none(page([inCell("A", g.xs, g.ys, 0, 0)], g.paths, { images: [image] }));
    none(page([inCell("A", g.xs, g.ys, 0, 0)], [...g.paths, path([{ kind: "ellipse", points: [190, 128, 210, 140], closed: true, box: [190, 128, 20, 12] }], { fill: "#ed7d31", stroke: null })]));
    none(page([inCell("A", g.xs, g.ys, 0, 0)], [...g.paths, path([seg(180, 126, 260, 146)])]));
  });
  it("D6 : tronçon à cheval sur deux cases, ou texte tourné dans une case : douteux", () => {
    const g = G();
    none(page([word("Un texte bien trop long pour sa case", g.xs[0]! + 3, g.ys[1]! + 12.12)], g.paths));
    none(page([inCell("Tourné", g.xs, g.ys, 1, 1, { angle: Math.PI / 2 })], g.paths));
  });
  it("D6 : plus de 5 000 segments candidats sur la page : aucun tableau", () => {
    const g = G();
    const noise = Array.from({ length: MAX_TABLE_SEGMENTS }, (_, k) => path([seg(10, 500 + (k % 50) * 5, 20, 500 + (k % 50) * 5)], { order: 1000 + k }));
    none(page([inCell("A", g.xs, g.ys, 0, 0)], [...g.paths, ...noise]));
  });
  it("H14 (D5) : deux épaisseurs de trait (cadre de 2 pt, filets de 0,75) : douteux", () => {
    const g = grid(72, 100, [100, 100, 100], [24, 24, 24, 24]);
    const thick = g.paths.map((q) => {
      const [x0, y0, x1, y1] = q.subpaths[0]!.points as [number, number, number, number];
      const outer = (y0 === y1 && (y0 === 100 || y0 === 196)) || (x0 === x1 && (x0 === 72 || x0 === 372));
      return outer ? { ...q, width: 2 } : q;
    });
    none(page([inCell("A", g.xs, g.ys, 0, 0)], thick));
  });
  it("DA4 : deux tableaux sur la page, l'un net, l'autre douteux : seul le net est repris, le douteux reste entier", () => {
    const a = grid(72, 100, [100, 100], [24, 24]);
    const b = grid(72, 400, [100, 100], [24, 24]);
    const shifted = b.paths.map((q) => ({ ...q, order: q.order + 100 }));
    const items = [inCell("Net", a.xs, a.ys, 0, 0), word("Texte à cheval sur deux cases du bas", b.xs[0]! + 3, b.ys[0]! + 12.12)];
    const f = findPdfTables(page(items, [...a.paths, ...shifted]));
    expect(f.tables).toHaveLength(1);
    expect(f.tables[0]!.ys[0]).toBe(100);
    expect([...f.subpaths.keys()].every((i) => i < a.paths.length)).toBe(true);
    expect([...f.items]).toEqual([0]);
  });
  it("D10 : deux lignes dans une case (ordre de p.lines) ; une ligne de p.lines qui traverse deux cases est coupée par case", () => {
    const g = grid(72, 100, [100, 100], [40, 24]);
    const items = [inCell("Gaz", g.xs, g.ys, 0, 0), word("froid", g.xs[0]! + 3, g.ys[0]! + 12.12 + 14), inCell("A", g.xs, g.ys, 1, 0), inCell("B", g.xs, g.ys, 1, 1)];
    const p = page(items, g.paths, { lines: [[0], [1], [2, 3]] });
    const t = findPdfTables(p).tables[0]!;
    expect([textOf(p, t, 0, 0), textOf(p, t, 1, 0), textOf(p, t, 1, 1)]).toEqual(["Gaz\nfroid", "A", "B"]);
  });
  it("D12 : alignOn : centré si les marges diffèrent de moins de 2 pt et de 10 % ; à la fin si la marge de fin est la plus petite et sous 1,5 × la médiane", () => {
    expect(alignOn(40, 41, 120, 3)).toBe("center");
    expect(alignOn(3, 4.5, 12, 3)).toBe(null);
    expect(alignOn(80, 3, 120, 3)).toBe("end");
    expect(alignOn(80, 5, 120, 3)).toBe(null);
    expect(alignOn(3, 80, 120, 3)).toBe(null);
  });
  it("D12 : case centrée (ha center), nombres à droite (ha right), texte au milieu d'une ligne haute (va middle)", () => {
    const g = grid(72, 100, [120, 120, 120], [24, 40]);
    const center = word("Milieu", 0, g.ys[0]! + 12.12);
    const items = [
      inCell("Gauche", g.xs, g.ys, 0, 0),
      { ...center, x: g.xs[1]! + (120 - center.w) / 2, ox: g.xs[1]! + (120 - center.w) / 2 },
      word("12,5", g.xs[3]! - 3 - 24, g.ys[0]! + 12.12),
      // T12 : au pas (0,15 ; 2), la garde admet 0,15 × taille (1,8 pt) autour du milieu de RoomBoard (ligne de base à 21,62 pt
      // du haut de cette ligne de 40 pt) et alignOn veut les deux marges de la boîte (0,9 × taille au-dessus de la base,
      // 1,1 de haut) à moins de 2 pt, donc la base à 1 pt au plus du centre du PDF (24,2) : fenêtre commune 23,2 à 23,42.
      // Un texte exactement centré à la façon du PDF est 0,215 × taille sous le milieu de RoomBoard et revient en traits.
      word("Haut", g.xs[0]! + 3, g.ys[1]! + 23.3),
    ];
    const t = findPdfTables(page(items, g.paths)).tables[0]!;
    expect([cellOf(t, 0, 0)?.ha, cellOf(t, 0, 1)?.ha, cellOf(t, 0, 2)?.ha]).toEqual([undefined, "center", "right"]);
    expect([cellOf(t, 0, 0)?.va, cellOf(t, 1, 0)?.va]).toEqual([undefined, "middle"]);
  });
  it("D28 : texte à 3 pt du bord (Writer) : tableau ; à 12 pt du bord en 20 pt sur 792 (pdfDiapos p. 4) : douteux", () => {
    const g = G();
    expect(findPdfTables(page([inCell("Gaz", g.xs, g.ys, 0, 0)], g.paths)).tables).toHaveLength(1);
    const d = grid(85, 113, [207, 207, 207], [57, 57, 57]);
    none(page([word("Gaz", 85 + 12, 113 + 38, { size: 20 })], d.paths, { w: 792, h: 445.5 }));
  });
  it("D28, T13 : marge d'Impress (0,25 cm, 18 pt sur 793) : tableau, marge gauche du tableau à 7,09 pt", () => {
    const s = 1920 / 793;
    const d = grid(85, 113, [200, 200], [40, 40]);
    const baseline = 113 + (TABLE_PADDING + CELL_TEXT_TOP * 18 * s) / s;
    // T13 : la marge du tableau prend l'écart d'Impress ; le texte se pose à sa place.
    const found = findPdfTables(page([word("Gaz", 85 + 7.09, baseline, { size: 18 })], d.paths, { w: 793, h: 446 })).tables;
    expect(found).toHaveLength(1);
    expect(found[0]!.inset?.left).toBeCloseTo(7.09 * s, 1);
  });
  it("lot B (D7) : fusion de 2 colonnes et de 2 lignes → merges en rangs, texte de chaque zone à son ancre", () => {
    const g = grid(72, 100, [100, 100, 100, 100], [24, 24, 24, 24], (axis, line, k) => (axis === "v" && line === 2 && k === 0) || (axis === "h" && line === 2 && k === 0));
    const items = [inCell("Large", g.xs, g.ys, 0, 1), inCell("Haute", g.xs, g.ys, 1, 0), inCell("a", g.xs, g.ys, 1, 1)];
    const p = page(items, g.paths);
    const t = findPdfTables(p).tables[0]!;
    expect(t.merges).toEqual([{ row: 0, col: 1, rows: 1, cols: 2 }, { row: 1, col: 0, rows: 2, cols: 1 }]);
    expect([textOf(p, t, 0, 1), textOf(p, t, 1, 0), textOf(p, t, 1, 1)]).toEqual(["Large", "Haute", "a"]);
  });
  it("lot B (D7) : texte d'une zone fusionnée qui passe sur le bord absent : gardé à son ancre", () => {
    const g = grid(72, 100, [100, 100, 100], [24, 24], (axis, line, k) => axis === "v" && line === 1 && k === 0);
    const p = page([word("Un titre assez long", g.xs[0]! + 3, g.ys[0]! + 12.12)], g.paths);
    const t = findPdfTables(p).tables[0]!;
    expect(t.merges).toEqual([{ row: 0, col: 0, rows: 1, cols: 2 }]);
    expect(textOf(p, t, 0, 0)).toBe("Un titre assez long");
  });
  it("lot B (D7) : zone en L (non rectangulaire) → douteux", () => {
    const g = grid(72, 100, [100, 100, 100], [24, 24], (axis, line, k) => (axis === "v" && line === 2 && k === 0) || (axis === "h" && line === 1 && k === 1));
    none(page([inCell("A", g.xs, g.ys, 0, 0)], g.paths));
  });
  it("lot B (D7) : zone rectangulaire coupée par un bord présent à l'intérieur → douteux", () => {
    const g = grid(72, 100, [100, 100, 100], [24, 24], (axis, line, k) => (axis === "v" && line === 1 && k === 0) || (axis === "h" && line === 1 && (k === 0 || k === 1)));
    none(page([inCell("A", g.xs, g.ys, 0, 0)], g.paths));
  });
  it("lot B (D13) : fond qui ne couvre qu'une partie d'une zone fusionnée → douteux", () => {
    const g = grid(72, 100, [100, 100, 100], [24, 24], (axis, line, k) => axis === "v" && line === 1 && k === 0);
    const fond = path([rectSub(72, 100, 100, 24)], { order: 0, fill: "#d9e2f3", stroke: null });
    none(page([inCell("A", g.xs, g.ys, 0, 0)], [fond, ...g.paths]));
  });
  it("CELL_TEXT_TOP reprend TEXT_TOP de pdf-board ; marge de case TABLE_PADDING = 8", () => {
    expect([CELL_TEXT_TOP, TABLE_PADDING]).toEqual([TEXT_TOP, 8]);
  });
  it("relecture 1 : paragraphe aligné à gauche, première ligne presque pleine, seconde courte : début (ha absent), pas centré", () => {
    const g = grid(72, 100, [120, 120, 120], [40, 24]);
    const items = [word("x".repeat(19), g.xs[0]! + 3, g.ys[0]! + 12.12), word("court", g.xs[0]! + 3, g.ys[0]! + 27.12)];
    const t = findPdfTables(page(items, g.paths)).tables[0]!;
    expect(cellOf(t, 0, 0)?.ha).toBeUndefined();
  });
  it("relecture 1 : la garde contrôle chaque ligne : seconde ligne décalée de 30 pt dans une case alignée à gauche : douteux", () => {
    const g = grid(72, 100, [120, 120, 120], [40, 24]);
    none(page([word("Gauche", g.xs[0]! + 3, g.ys[0]! + 12.12), word("décalé", g.xs[0]! + 33, g.ys[0]! + 27.12)], g.paths));
  });
  it("relecture 1 : lignes de 20 pt où le texte remplit la hauteur (marges égales) : haut gardé, pas « milieu »", () => {
    const g = grid(72, 100, [100, 100, 100], [20, 20]);
    const t0 = inCell("Gaz", g.xs, g.ys, 0, 0);
    const p = page([{ ...t0, y: g.ys[0]! + 3, h: 14 }], g.paths);
    expect(cellOf(findPdfTables(p).tables[0]!, 0, 0)?.va).toBeUndefined();
  });
  it("relecture 2 : 4 990 segments isolés : au plus 2 paires examinées par segment, pas toutes les paires", () => {
    const paths = Array.from({ length: 4990 }, (_, k) => {
      const c = k % 50;
      const r = Math.floor(k / 50);
      const x = 10 + 11 * c;
      const y = 10 + 7.5 * r;
      return path([(c + r) % 2 === 0 ? seg(x, y, x + 5, y) : seg(x, y, x, y + 5)], { order: k });
    });
    const probe = { pairs: 0, lineVisits: 0 };
    expect(findPdfTables(page([], paths), probe)).toEqual(NO_PDF_TABLES);
    expect(probe.pairs).toBeLessThanOrEqual(2 * paths.length);
  });
  it("relecture 2 : 60 × 60 cases et 3 600 textes : chaque ligne de texte parcourue une fois, croisements comptés sans toutes les paires", () => {
    const n = 60;
    const xs = Array.from({ length: n + 1 }, (_, k) => 50 + 20 * k);
    const paths = [...xs.map((y, k) => path([seg(50, y, 50 + 20 * n, y)], { order: k })), ...xs.map((x, k) => path([seg(x, 50, x, 50 + 20 * n)], { order: n + 1 + k }))];
    const items: PdfTextItem[] = [];
    // T12 : texte à la place de RoomBoard (marge et ligne de base de la case, page de 1 500 pt) ; à 3 pt du bord il s'en
    // écarterait de 4,2 unités, au-delà de la garde retenue (0,15 × 15,4 = 2,3) : ce test de coût veut un tableau.
    const s = PAGE_WIDTH / 1500;
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) items.push(word("a", xs[c]! + TABLE_PADDING / s, xs[r]! + (TABLE_PADDING + CELL_TEXT_TOP * SIZE * s) / s));
    const p = page(items, paths, { w: 1500, h: 1500 });
    const probe = { pairs: 0, lineVisits: 0 };
    const f = findPdfTables(p, probe);
    expect(f.tables).toHaveLength(1);
    expect(f.tables[0]!.cells).toHaveLength(n * n);
    expect(probe.lineVisits).toBeGreaterThan(0);
    expect(probe.lineVisits).toBeLessThanOrEqual(2 * p.lines.length);
    expect(probe.pairs).toBeGreaterThan(0);
    expect(probe.pairs).toBeLessThanOrEqual(2 * (n + 1) * (n + 1));
  });
  it("relecture 3 (contre-épreuve) : le même jeu de traits, fermé, donne un tableau ; privé de son bord droit, aucun", () => {
    const closed = grid(72, 100, [100, 100, 100], [24, 24, 24, 24]);
    const open = grid(72, 100, [100, 100, 100], [24, 24, 24, 24], (axis, line) => axis === "v" && line === 3);
    expect(findPdfTables(page([inCell("A", closed.xs, closed.ys, 0, 0)], closed.paths)).tables).toHaveLength(1);
    none(page([inCell("A", open.xs, open.ys, 0, 0)], open.paths));
  });
  it("relecture 3 : blancs de pdf.js entre deux cases : retirés du texte de la case, consommés ; une case de blancs seuls n'est pas listée", () => {
    const g = G();
    const a = inCell("Gaz", g.xs, g.ys, 0, 0);
    const gap = word(" ", a.x + a.w, a.baseline, { w: g.xs[1]! + 3 - (a.x + a.w) });
    const b = inCell("Débit", g.xs, g.ys, 0, 1);
    const lone = word(" ", g.xs[2]! + 30, g.ys[2]! + 12.12, { w: 20 });
    const p = page([a, gap, b, lone], g.paths, { lines: [[0, 1, 2], [3]] });
    const f = findPdfTables(p);
    const t = f.tables[0]!;
    expect([textOf(p, t, 0, 0), textOf(p, t, 0, 1)]).toEqual(["Gaz", "Débit"]);
    expect(cellOf(t, 2, 2)).toBeUndefined();
    expect([...f.items].sort((x, y) => x - y)).toEqual([0, 1, 2, 3]);
  });
  it("relecture 3 : texte invisible dans une case : ni rangé ni consommé, le tableau reste repris", () => {
    const g = G();
    const p = page([inCell("Gaz", g.xs, g.ys, 0, 0), inCell("caché", g.xs, g.ys, 1, 1, { invisible: true })], g.paths);
    const f = findPdfTables(p);
    expect(f.tables).toHaveLength(1);
    expect(textOf(p, f.tables[0]!, 1, 1)).toBe("");
    expect([...f.items]).toEqual([0]);
  });
  it("relecture 3 (D6) : haut des lettres (ligne de base − 0,76 × taille) au-dessus du bord de la case, garde de fidélité tenue : douteux ; 5 pt plus bas : tableau", () => {
    const g = grid(72, 100, [100, 100, 100], [40, 40]);
    const base = g.ys[1]! + TABLE_PADDING / (1920 / 612) + CELL_TEXT_TOP * 20 - 6;
    none(page([word("Gaz", g.xs[0]! + 3, base, { size: 20 })], g.paths));
    expect(findPdfTables(page([word("Gaz", g.xs[0]! + 3, base + 5, { size: 20 })], g.paths)).tables).toHaveLength(1);
  });
});

/** Pages `nums` d'un PDF extraites par pdf.js réel (`extractPdfPage`). */
async function extract(bytes: Uint8Array, nums: number[]): Promise<PdfPageObjects[]> {
  const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
  const task = pdfjs.getDocument({ data: bytes, fontExtraProperties: true, isOffscreenCanvasSupported: false, verbosity: 0 });
  try {
    const doc = await task.promise;
    const out: PdfPageObjects[] = [];
    for (const n of nums) out.push(await extractPdfPage((await doc.getPage(n)) as unknown as PdfjsObjectsPage, pdfjs.OPS as unknown as PdfjsOps));
    return out;
  } finally {
    await task.destroy();
  }
}
const PNG1 = Uint8Array.from(atob("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg=="), (c) => c.charCodeAt(0));

describe("OH67 : pdf.js réel sur pdfTableaux et pdfDiapos (D26)", () => {
  let tab: PdfPageObjects[] = [];
  let diapos: PdfPageObjects[] = [];
  beforeAll(async () => {
    tab = await extract(await pdfTableaux(pdfLib), [1, 2, 3, 4, 5, 6]);
    diapos = await extract(await pdfDiapos(pdfLib, PNG1), [4]);
  }, 60_000);
  it("S1 : tableaux p. 1 → un tableau 4 × 5 aux frontières du PDF, en-tête sur son fond, « Débit » à droite ; le titre reste hors du tableau", () => {
    const p = tab[0]!;
    const f = findPdfTables(p);
    expect(f.tables).toHaveLength(1);
    const t = f.tables[0]!;
    expect([t.xs.length - 1, t.ys.length - 1]).toEqual([4, 5]);
    t.xs.forEach((x, k) => expect(x).toBeCloseTo(TABLEAUX.x + TABLEAUX.cols.slice(0, k).reduce((a, b) => a + b, 0), 1));
    expect(TABLEAUX.header.map((_, c) => textOf(p, t, 0, c))).toEqual([...TABLEAUX.header]);
    expect(TABLEAUX.rows.map((row, r) => row.map((_, c) => textOf(p, t, r + 1, c)))).toEqual(TABLEAUX.rows.map((r) => [...r]));
    expect([0, 1, 2, 3].map((c) => cellOf(t, 0, c)?.fill)).toEqual(Array(4).fill(TABLEAUX.fill));
    expect([1, 2, 3, 4].map((r) => cellOf(t, r, 3)?.ha)).toEqual(["right", "right", "right", "right"]);
    expect([1, 2, 3, 4].map((r) => cellOf(t, r, 0)?.ha)).toEqual([undefined, undefined, undefined, undefined]);
    expect(p.items.filter((_, k) => !f.items.has(k)).map((i) => i.str).join("")).toBe(TABLEAUX.titre.text);
  });
  it("S4 : tableaux p. 2 (filets seuls) et p. 4 (texte à cheval), diapos p. 4 (texte à 12 pt du bord, D28) : aucun tableau", () => {
    none(tab[1]!);
    none(tab[3]!);
    none(diapos[0]!);
  });
  it("S2 (pdf.js) : tableaux p. 3 → 4 × 4, deux fusions, « Fusion large » et « Fusion haute » à leurs ancres", () => {
    const p = tab[2]!;
    const t = findPdfTables(p).tables[0]!;
    expect([t.xs.length - 1, t.ys.length - 1]).toEqual([4, 4]);
    expect(t.merges).toEqual([{ row: 0, col: 1, rows: 1, cols: 2 }, { row: 1, col: 0, rows: 2, cols: 1 }]);
    expect([textOf(p, t, 0, 1), textOf(p, t, 1, 0)]).toEqual([TABLEAUX.fusions.rows[0]![1], TABLEAUX.fusions.rows[1]![0]]);
  });
  it("S3 (pdf.js, D9) : tableaux p. 5 et 6 → un tableau de 3 colonnes par page, 13 puis 9 lignes ; en-tête dans les deux, chaque élève une seule fois", () => {
    const [a] = findPdfTables(tab[4]!).tables;
    const [b] = findPdfTables(tab[5]!).tables;
    const k = TABLEAUX.coupe;
    expect([a!.xs.length - 1, a!.ys.length - 1, b!.xs.length - 1, b!.ys.length - 1]).toEqual([3, k.first + 1, 3, k.second + 1]);
    const col0 = (p: PdfPageObjects, t: PdfTable): string[] => Array.from({ length: t.ys.length - 1 }, (_, r) => textOf(p, t, r, 0));
    const all = [...col0(tab[4]!, a!), ...col0(tab[5]!, b!)];
    expect(all.filter((s) => s === k.header[0])).toHaveLength(2);
    expect(all.filter((s) => s !== k.header[0])).toEqual(Array.from({ length: k.first + k.second }, (_, i) => `Élève ${i + 1}`));
  });
  it("relecture 1 : tableaux p. 5 (lignes de 20 pt, texte qui remplit la hauteur) : tableau repris, aucune case lue au milieu ni en bas", () => {
    const f = findPdfTables(tab[4]!);
    expect(f.tables).toHaveLength(1);
    expect(f.tables[0]!.cells.filter((c) => c.va !== undefined).length).toBe(0);
  });
});

/** T12 (D28, mesure S5, docs/essais/oh67-tableaux-pdf.md) : tout l'écart de SSIM venait du texte des cases, posé à la marge
 *  fixe TABLE_PADDING. T13 : le tableau porte la marge mesurée (`inset`, médiane des cases au début et en haut) et la
 *  garde compare avec elle : Writer (base à 0,1 cm + 0,905 × taille) et Impress (0,25 cm) gardent leur tableau, texte à sa
 *  place ; une case posée à part de ses voisines rend le tableau douteux ; une marge au-delà d'INSET_MAX aussi. */
describe("OH67 T13 : garde de fidélité avec la marge du tableau", () => {
  const A4 = [595.28, 841.89] as const;
  /** Diapo d'Impress (28 × 15,75 cm). */
  const DIAPO = [793.7, 446.46] as const;
  const cm = (v: number): number => (v / 2.54) * 72;
  /** Grille de 2 × 2 cases, un mot par case, à (dx, dy) unités de page de la place où RoomBoard poserait le texte sans
   *  marge ; `off(r, c)` : écart propre à une case, ajouté en x. */
  const shifted = (size: number, [w, h]: readonly [number, number], dx: number, dy: number, off: (r: number, c: number) => number = () => 0): PdfPageObjects => {
    const s = PAGE_WIDTH / w;
    const g = grid(50, 100, [150, 150], [6 * size, 6 * size]);
    const items = [0, 1].flatMap((r) => [0, 1].map((c) => word("Ab", g.xs[c]! + (TABLE_PADDING + dx + off(r, c)) / s, g.ys[r]! + (TABLE_PADDING + CELL_TEXT_TOP * size * s + dy) / s, { size })));
    return page(items, g.paths, { w, h });
  };
  const one = (p: PdfPageObjects): PdfTable => {
    const f = findPdfTables(p);
    expect(f.tables).toHaveLength(1);
    return f.tables[0]!;
  };

  it("un texte posé exactement où RoomBoard le pose garde son tableau, sans marge (null : rien à poser)", () => {
    expect(one(shifted(11, A4, 0, 0)).inset).toBeNull();
  });

  it("Writer : marges de 0,1 cm, ligne de base à 0,1 cm + jambage haut (0,905 × taille) : tableau, marge mesurée", () => {
    const s = PAGE_WIDTH / A4[0];
    const dx = cm(0.1) * s - TABLE_PADDING; // ≈ 1,1 unité
    const dy = (cm(0.1) + 0.905 * 11) * s - (TABLE_PADDING + CELL_TEXT_TOP * 11 * s); // ≈ 6,3 unités ; mesuré 7,2 à 7,9
    expect(dy).toBeGreaterThan(FIDELITY_MIN);
    const t = one(shifted(11, A4, dx, dy));
    expect(t.inset?.left).toBeCloseTo(TABLE_PADDING + dx, 1);
    expect(t.inset?.top).toBeCloseTo(TABLE_PADDING + dy, 1);
  });

  it("Impress : marge gauche de 0,25 cm, texte de 18 pt : tableau, marge gauche mesurée", () => {
    const dx = cm(0.25) * (PAGE_WIDTH / DIAPO[0]) - TABLE_PADDING; // ≈ 9,2 unités ; mesuré 9,4 sur diapo-tableau.pdf
    expect(dx).toBeGreaterThan(FIDELITY_MIN);
    const t = one(shifted(18, DIAPO, dx, 0));
    expect(t.inset).toEqual({ left: expect.closeTo(TABLE_PADDING + dx, 1), top: expect.closeTo(TABLE_PADDING, 1) });
  });

  it("une case posée à part de la marge commune rend le tableau douteux ; en deçà de la tolérance, le tableau reste", () => {
    const s = PAGE_WIDTH / A4[0];
    const tol = Math.max(FIDELITY_MIN, TABLE_FIDELITY * 11 * s);
    none(shifted(11, A4, 3, 7, (r, c) => (r === 1 && c === 1 ? tol + 0.5 : 0)));
    expect(one(shifted(11, A4, 3, 7, (r, c) => (r === 1 && c === 1 ? tol - 0.5 : 0))).inset?.left).toBeCloseTo(TABLE_PADDING + 3, 1);
  });

  it("une marge au-delà d'INSET_MAX (mise en page à la main) : douteux", () => {
    none(shifted(11, A4, INSET_MAX - TABLE_PADDING + 2, 0));
    expect(one(shifted(11, A4, INSET_MAX - TABLE_PADDING - 2, 0)).inset?.left).toBeCloseTo(INSET_MAX - 2, 1);
  });

  it("rangée de Writer (deux-pages.pdf : 60,63 unités, texte de 11 pt, marges 9,35 et 16,09) : hauteurs du PDF à l'import, la première saisie ne les fait pas grandir", () => {
    // Le cœur n'écrit la hauteur exigée que plus grande (SetTableCell, commands.rs) : la ligne reste celle du PDF tant que
    // cellHeight ≤ sa hauteur. « marge haute + texte + TABLE_PADDING » exigerait 68,4 et la ferait grandir.
    const s = PAGE_WIDTH / A4[0];
    const row = 60.63;
    const inset = { left: 9.35, top: 16.09 };
    const g = grid(50, 100, [150, 150], [row / s, row / s]);
    const items = [0, 1].flatMap((r) => [0, 1].map((c) => word("Élève", g.xs[c]! + inset.left / s, g.ys[r]! + (inset.top + CELL_TEXT_TOP * 11 * s) / s, { size: 11 })));
    const t = one(page(items, g.paths, { w: A4[0], h: A4[1] }));
    const heights = t.ys.slice(1).map((y, i) => (y - t.ys[i]!) * s);
    expect(heights.map((h) => Math.round(h * 100) / 100)).toEqual([row, row]);
    expect(t.inset).toEqual({ left: expect.closeTo(inset.left, 1), top: expect.closeTo(inset.top, 1) });
    const measure: Measure = (x, size) => x.length * size * 0.5;
    expect(t.cells).toHaveLength(4);
    for (const c of t.cells) {
      const need = cellHeight(plainSpans("Élève"), 11 * s, (t.xs[c.col + 1]! - t.xs[c.col]!) * s, measure, t.inset!);
      expect(need).toBeLessThanOrEqual(heights[c.row]!);
    }
  });
});

describe("OH68 D28 : dégradés et motifs hors des tableaux", () => {
  it("OH68 D28 : rectangles à dégradé alignés en grille : aucun tableau", () => {
    const cells = (o: Partial<PdfPath>): PdfPath[] => {
      const out: PdfPath[] = [];
      for (let r = 0; r < 4; r++) for (let c = 0; c < 3; c++) out.push(path([rectSub(72 + 100 * c, 100 + 24 * r, 100, 24)], { order: out.length + 1, ...o }));
      return out;
    };
    const items = [word("A", 75, 112)];
    expect(findPdfTables(page(items, cells({}))).tables).toHaveLength(1);
    const grad = { kind: "linear" as const, m: [1, 0, 0, 1, 0, 0] as const, x0: 0, y0: 0, r0: 0, x1: 1, y1: 0, r1: 0, stops: [{ offset: 0, color: "#ff0000" }, { offset: 1, color: "#0000ff" }] };
    none(page(items, cells({ gradient: grad })));
    none(page(items, cells({ pattern: true })));
  });
});

describe("OS76 : très grand nombre de tronçons dans une case", () => {
  it("200 000 tronçons sur une ligne de case : aucune pile débordée", () => {
    const { paths, xs, ys } = G();
    const many = Array.from({ length: 200_000 }, () => inCell("a", xs, ys, 0, 0));
    // La ligne est donnée toute faite : l'aide `page` étale elle-même ses tronçons dans `Math.min`.
    const base = page([many[0]!], paths);
    const p = { ...base, items: many, lines: [{ ...base.lines[0]!, items: many.map((_, i) => i) }] };
    expect(() => findPdfTables(p)).not.toThrow();
  }, 60_000);
});
