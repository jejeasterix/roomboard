import * as pdfLib from "pdf-lib";
import { beforeAll, describe, expect, it } from "vitest";
import { pdfDiapos, pdfTableaux, TABLEAUX } from "../../../../scripts/essais/fabriques/pdf.mjs";
import { TABLE_PADDING } from "../engine/table-geom";
import { TEXT_TOP } from "./pdf-board";
import { extractPdfPage, type PdfImage, type PdfjsObjectsPage, type PdfjsOps, type PdfPageObjects, type PdfPath, type PdfSubpath, type PdfTextItem } from "./pdf-objects";
import { alignOn, CELL_TEXT_TOP, FIDELITY_MIN, findPdfTables, MAX_TABLE_SEGMENTS, NO_PDF_TABLES, TABLE_FIDELITY, type PdfTable } from "./pdf-tables";

const SIZE = 12;
/** Tronçon : 0,5 × taille par caractère, boîte de 1,1 × taille dont 0,9 au-dessus de la ligne de base. */
function word(str: string, x: number, baseline: number, o: Partial<PdfTextItem> = {}): PdfTextItem {
  const size = o.size ?? SIZE;
  return { x, y: baseline - 0.9 * size, w: str.length * 0.5 * size, h: 1.1 * size, str, font: "Helvetica", generic: "sans-serif", size, color: "#000000", bold: false, italic: false, angle: 0, ox: x, oy: baseline, length: str.length * 0.5 * size, baseline, invisible: false, ...o };
}
const seg = (x0: number, y0: number, x1: number, y1: number): PdfSubpath => ({ kind: "line", points: [x0, y0, x1, y1], closed: false, box: [Math.min(x0, x1), Math.min(y0, y1), Math.abs(x1 - x0), Math.abs(y1 - y0)] });
const rectSub = (x: number, y: number, w: number, h: number): PdfSubpath => ({ kind: "rect", points: [x, y, x + w, y + h], closed: true, box: [x, y, w, h] });
const path = (subpaths: PdfSubpath[], o: Partial<PdfPath> = {}): PdfPath => ({ order: 0, subpaths, fill: null, stroke: "#000000", width: 0.75, fillAlpha: 1, strokeAlpha: 1, ...o });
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
  return { w: o.w ?? 612, h: o.h ?? 792, items, lines, blocks: [], paths, images: o.images ?? [], clips: 0, unsupported: {} };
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
    const image: PdfImage = { order: 0, key: "im", matrix: [1, 0, 0, 1, 190, 128], pxw: 20, pxh: 10, channels: 3, data: new Uint8Array(600) };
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
      word("Haut", g.xs[0]! + 3, g.ys[1]! + 24.2),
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
  it("D28 : marge d'Impress (0,25 cm, 18 pt sur 793) : tableau si l'écart tient sous TABLE_FIDELITY × taille", () => {
    const s = 1920 / 793;
    const d = grid(85, 113, [200, 200], [40, 40]);
    const baseline = 113 + (TABLE_PADDING + CELL_TEXT_TOP * 18 * s) / s;
    const found = findPdfTables(page([word("Gaz", 85 + 7.09, baseline, { size: 18 })], d.paths, { w: 793, h: 446 })).tables.length === 1;
    expect(found).toBe(Math.abs(7.09 * s - TABLE_PADDING) <= Math.max(FIDELITY_MIN, TABLE_FIDELITY * 18 * s));
  });
  it("lot A (D7) : une zone de plus d'une case (fusion) rend le tableau douteux", () => {
    const g = grid(72, 100, [100, 100, 100], [24, 24], (axis, line, k) => axis === "v" && line === 1 && k === 0);
    none(page([inCell("Large", g.xs, g.ys, 0, 0)], g.paths));
  });
  it("CELL_TEXT_TOP reprend TEXT_TOP de pdf-board ; marge de case TABLE_PADDING = 8", () => {
    expect([CELL_TEXT_TOP, TABLE_PADDING]).toEqual([TEXT_TOP, 8]);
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
  it("lot A (D7) : tableaux p. 3 (fusions) reste en traits tant que les fusions ne sont pas lues", () => {
    none(tab[2]!);
  });
});
