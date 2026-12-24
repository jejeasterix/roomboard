import { describe, expect, it, vi } from "vitest";
import { unzlibSync } from "fflate";
import { encodeBoardImages, pdfPageToBoard } from "../platform/pdf-board";
import type { PdfImage, PdfPageObjects } from "../platform/pdf-objects";
import type { Gradient, Command, CoreDocument, CoreFactory, ElementView, GridView, Matrix, ShapeElement, TableElement, TextElement, TextSpan } from "../core/api";
import { createAssetStore } from "../core/asset-store";
import { realCore } from "../test-support/real-core";
import { colorAt, decodeGradient } from "../core/gradient";
import { applyMatrix } from "../core/shapes";
import { pageFrame } from "../engine/page";
import { BOARD_OBJECTS_MESSAGE } from "../platform/board-reader";
import { TABLE_PADDING } from "../engine/table-geom";
import { chronometrer, DELAI_TEST_MS, dureeSousLimite } from "../test-support/duree-sous-charge";
import { boardListOf, buildBoardDocument, decodeBoardList, encodeBoardList, MAX_GROUP_DEPTH, MAX_POINTS, MAX_SPANS, mediaOf, type BoardListPage, type BoardObject } from "./board-io";

const ID: Matrix = [1, 0, 0, 1, 0, 0];
/** Flux témoin W1, recopié de `crates/roomboard-formats/src/board.rs` (fixtures) : parité du codage (D6). */
const W1_OPS = [
  1,
  2, 0, 0, 0,
  3, 0, 1, 0, 0, 1, 0, 0, 10, 20, 110, 70, 255, 0, 0, 4, 1, 0, 0, 255,
  4, 1, 0, 0, 1, 0, 0, 0, 128, 0, 3, 2, 0, 0, 1, 10, 10, 0.5,
  5, 1, 0, 0, 1, 100, 200, 0, 0, 300, 50, 24, 0, 0, 0, 2, 0, 1, 0, -1, -1, -1, -1, 1, 0, 32, 255, 0, 0, 2,
  6, 1, 0, 0, 1, 0, 0, 5, 5, 64, 32, 3,
  7,
  3, 2, 1, 0, 0, 1, 0, 0, 0, 0, 50, 0, 0, 0, 0, 2, 0, 0, 0, 0,
  3, 3, 1, 0, 0, 1, 0, 0, 0, 10, 50, 10, 0, 0, 0, 2, 0, 0, 0, 0,
  8,
  1,
];
const W1_TEXTS = ["Bonjour ", "monde", "Liberation Sans", "images/a.png"];
const W1_SPANS: readonly TextSpan[] = [{ text: "Bonjour ", attrs: { bold: true } }, { text: "monde", attrs: { size: 32, color: "#ff0000", font: "Liberation Sans" } }];
const W1_PAGES: BoardListPage[] = [
  {
    background: "#000000",
    objects: [
      { kind: "shape", shape: "rect", m: ID, x0: 10, y0: 20, x1: 110, y1: 70, color: "#ff0000", width: 4, fill: "#0000ff" },
      { kind: "stroke", m: ID, color: "#008000", width: 3, points: [0, 0, 1, 10, 10, 0.5] },
      { kind: "text", m: [1, 0, 0, 1, 100, 200], x: 0, y: 0, boxWidth: 300, boxHeight: 50, size: 24, color: "#000000", spans: W1_SPANS },
      { kind: "image", m: ID, x: 5, y: 5, w: 64, h: 32, path: "images/a.png" },
      {
        kind: "group",
        children: [
          { kind: "shape", shape: "line", m: ID, x0: 0, y0: 0, x1: 50, y1: 0, color: "#000000", width: 2, fill: null },
          { kind: "shape", shape: "arrow", m: ID, x0: 0, y0: 10, x1: 50, y1: 10, color: "#000000", width: 2, fill: null },
        ],
      },
    ],
  },
  { background: null, objects: [] },
];

const fakeHasher = async (b: Blob): Promise<string> => {
  let h = 0;
  for (const x of new Uint8Array(await b.arrayBuffer())) h = (h * 31 + x) >>> 0;
  return h.toString(16).padStart(64, "0");
};
const decode = vi.fn(async (_b: Blob, _k: string) => ({ bitmap: { close() {} } as unknown as ImageBitmap, w: 64, h: 32 }));
const deps = () => ({ makeAssets: () => createAssetStore(fakeHasher), decode, now: "2026-11-21T00:00:00Z", appVersion: "0.1.0" });
const PNG = new Blob([new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10, 1])]);
const onePage = (objects: BoardObject[], background: string | null = null): BoardListPage[] => [{ background, objects }];
const viewsOf = (doc: CoreDocument) => doc.elementIds(doc.pageIds()[0]!).map((id) => doc.element(id)!);
type Shape = Extract<BoardObject, { kind: "shape" }>;
type Text = Extract<BoardObject, { kind: "text" }>;

describe("board-io : flux BoardList (C13, D6)", () => {
  const rect = [3, 0, 1, 0, 0, 1, 0, 0, 0, 0, 10, 10, 0, 0, 0, 2, 0, 0, 0, 0];
  it("T14 : decodeBoardList lève BOARD_OBJECTS_MESSAGE dès que le budget d'objets est dépassé (feuilles seules, groupes non comptés)", () => {
    const three = [1, ...rect, ...rect, ...rect];
    expect(decodeBoardList(three, [], 3)[0]!.objects).toHaveLength(3);
    expect(() => decodeBoardList(three, [], 2)).toThrow(BOARD_OBJECTS_MESSAGE);
    const grouped = [1, 7, ...rect, ...rect, 8, 7, ...rect, ...rect, 8];
    expect(decodeBoardList(grouped, [], 4)[0]!.objects).toHaveLength(2);
    expect(() => decodeBoardList(grouped, [], 3)).toThrow(BOARD_OBJECTS_MESSAGE);
  });

  it("T15 : decodeBoardList refuse l'ouverture d'un groupe quand la pile atteint 256 (comme board::parse)", () => {
    const nest = (n: number) => [1, ...Array<number>(n).fill(7), ...rect, ...Array<number>(n).fill(8)];
    expect(decodeBoardList(nest(256), [])[0]!.objects).toHaveLength(1);
    expect(() => decodeBoardList(nest(257), [])).toThrow(/trop profonds/);
  });

  it("T14 : marque d'absence : exactement −1 (couleur et police de segment), comme absent() en Rust", () => {
    const span = (c: number[], f: number) => [1, 5, 1, 0, 0, 1, 0, 0, 0, 0, 10, 10, 12, 0, 0, 0, 1, 0, 0, 0, ...c, f];
    expect(() => decodeBoardList(span([-1, -1, -1], -1), ["a"])).not.toThrow();
    expect(() => decodeBoardList(span([-2, -2, -2], -1), ["a"])).toThrow(/^liste de tableau invalide : /);
    expect(() => decodeBoardList(span([-1, -1, -1], -2), ["a"])).toThrow(/^liste de tableau invalide : /);
    expect(() => decodeBoardList(span([-1, 0, 0], -1), ["a"])).toThrow(/^liste de tableau invalide : /);
  });

  it("C13 : flux témoin W1 : decodeBoardList rend les pages attendues (parité avec board.rs)", () => {
    expect(decodeBoardList(W1_OPS, W1_TEXTS)).toEqual(W1_PAGES);
  });

  it("C13 : flux témoin W1 : encodeBoardList(W1) rend les mêmes nombres et les mêmes textes", () => {
    const l = encodeBoardList(W1_PAGES);
    expect(Array.from(l.ops)).toEqual(W1_OPS);
    expect(l.texts).toEqual(W1_TEXTS);
  });

  it("C13 : flux invalides : « liste de tableau invalide : … » (mêmes cas que board.rs)", () => {
    for (const ops of [[13], [3, 0], [1, 7], [1, 8], [1, 2, 256, 0, 0], [1, 6, 1, 0, 0, 1, 0, 0, 0, 0, 1, 1, 9], [1, 4, 1, 0, 0, 1, 0, Number.NaN], [1, 3, 7]]) {
      expect(() => decodeBoardList(ops, W1_TEXTS), JSON.stringify(ops)).toThrow(/^liste de tableau invalide : /);
    }
  });
});

/** Flux témoin G1 (OG70), recopié de `board.rs` (tests) : page à grille de deux niveaux, puis page nue. */
const G1_OPS = [
  1, 9, 1, 1, 0, 2,
  0, 40, 40, 0, 0, 200, 200, 200, 0, 1, 1, 1,
  2, 80, 60, 10, 20, 0, 0, 255, 2, 2, 0, 0,
  1,
];
const G1_GRID: GridView = {
  visible: true,
  snap: true,
  above: false,
  levels: [
    { kind: "squares", spacingX: 40, spacingY: 40, originX: 0, originY: 0, color: "#c8c8c8", line: "solid", lineWidth: 1, snap: true, visible: true },
    { kind: "dots", spacingX: 80, spacingY: 60, originX: 10, originY: 20, color: "#0000ff", line: "dotted", lineWidth: 2, snap: false, visible: false },
  ],
};
const G1_PAGES: BoardListPage[] = [{ background: null, grid: G1_GRID, objects: [] }, { background: null, objects: [] }];

describe("board-io : grille de page (OG70, G11)", () => {
  it("flux témoin G1 : decodeBoardList et encodeBoardList rendent la même grille (parité avec board.rs)", () => {
    expect(decodeBoardList(G1_OPS, [])).toEqual(G1_PAGES);
    expect(Array.from(encodeBoardList(G1_PAGES).ops)).toEqual(G1_OPS);
  });

  it("OG70 × OG89 : page portrait à grille, format (10) avant grille (9), aller-retour identique", () => {
    const pages: BoardListPage[] = [{ background: null, portrait: true, grid: G1_GRID, objects: [] }, { background: null, objects: [] }];
    const ops = [1, 10, 1, ...G1_OPS.slice(1)];
    expect(Array.from(encodeBoardList(pages).ops)).toEqual(ops);
    expect(decodeBoardList(ops, [])).toEqual(pages);
  });

  it("grilles invalides refusées (mêmes cas que board.rs)", () => {
    const level = (kind: number, sx: number, line: number, width: number): number[] => [1, 9, 1, 1, 0, 1, kind, sx, 40, 0, 0, 0, 0, 0, line, width, 1, 1];
    expect(() => decodeBoardList(level(0, 40, 0, 1), [])).not.toThrow();
    for (const ops of [level(3, 40, 0, 1), level(0, 0, 0, 1), level(0, 40, 3, 1), level(0, 40, 0, 9), level(0, 40, 0, 0.5), [9, 0, 0, 0, 0], [1, 9, 0, 0, 0, 0, 9, 0, 0, 0, 0], [1, 9, 0, 0, 0, 17], [1, 9, 2, 0, 0, 0]]) {
      expect(() => decodeBoardList(ops, []), JSON.stringify(ops)).toThrow(/^liste de tableau invalide : /);
    }
  });

  it("la grille est posée sur sa page, sans étape d'annulation ; la page sans grille reste sans grille", async () => {
    const r = await buildBoardDocument(realCore, G1_PAGES, new Map(), deps());
    const [p1, p2] = r.doc.pageIds();
    expect(r.doc.page(p1!)?.grid).toEqual(G1_GRID);
    expect(r.doc.page(p2!)?.grid).toBeNull();
    expect(r.doc.canUndo()).toBe(false);
    expect(r.warnings).toEqual([]);
  });
});

describe("board-io : document importé (C13, D7, D8b)", () => {
  it("C13 : W1 construit : 2 pages, fond noir, 6 objets, ligne et flèche groupées, aucune étape d'annulation", async () => {
    const r = await buildBoardDocument(realCore, W1_PAGES, new Map([["images/a.png", PNG]]), deps());
    const doc = r.doc;
    expect(doc.pageIds()).toHaveLength(2);
    expect(doc.page(doc.pageIds()[0]!)?.background).toBe("#000000");
    const views = viewsOf(doc);
    expect(views.map((v) => v.kind)).toEqual(["shape", "stroke", "text", "image", "shape", "shape"]);
    expect(views[4]!.group).toBeDefined();
    expect(views[4]!.group).toEqual(views[5]!.group);
    expect(views[0]!.group).toBeUndefined();
    expect(doc.canUndo()).toBe(false);
    expect(r.warnings).toEqual([]);
    expect(doc.citedAssets()).toHaveLength(1);
    expect(r.assets.get(doc.citedAssets()[0]!.id)?.type).toBe("image/png");
  });

  it("C13 : texte : segments gardés, échelle uniforme repliée (taille 48, translation seule)", async () => {
    const r = await buildBoardDocument(realCore, onePage([{ kind: "text", m: [2, 0, 0, 2, 10, 10], x: 0, y: 0, boxWidth: 100, boxHeight: 30, size: 24, color: "#000000", spans: W1_SPANS }]), new Map(), deps());
    const t = viewsOf(r.doc)[0]!;
    if (t.kind !== "text") throw new Error(t.kind);
    expect([t.text.size, t.text.boxWidth, t.text.boxHeight, t.transform]).toEqual([48, 200, 60, [1, 0, 0, 1, 10, 10]]);
    expect(t.text.spans).toEqual([{ text: "Bonjour ", attrs: { bold: true } }, { text: "monde", attrs: { size: 64, color: "#ff0000", font: "Liberation Sans" } }]);
  });

  it("OS5 (R5-3) : code 19 : opacité posée sur la forme, le trait et l'image ; devant un texte, nulle ou seule : refusé", async () => {
    const shape = [3, 0, 1, 0, 0, 1, 0, 0, 10, 20, 110, 70, 255, 0, 0, 4, 1, 0, 0, 255];
    const stroke = [4, 1, 0, 0, 1, 0, 0, 0, 128, 0, 3, 2, 0, 0, 1, 10, 10, 0.5];
    const pages = decodeBoardList(Float32Array.from([1, 19, 50, ...shape, 19, 30, ...stroke, 19, 20, 6, 1, 0, 0, 1, 0, 0, 10, 20, 128, 64, 0, ...shape]), ["images/a.png"]);
    const r = await buildBoardDocument(realCore, pages, new Map([["images/a.png", PNG]]), deps());
    expect(viewsOf(r.doc).map((v) => ("look" in v ? v.look : v) as { opacity?: number }).map((l) => l.opacity)).toEqual([50, 30, 20, undefined]);
    expect(r.warnings).toEqual([]);
    for (const ops of [[1, 19, 0, ...shape], [1, 19, 50, 7, 8], [1, 19, 50]]) {
      expect(() => decodeBoardList(Float32Array.from(ops), [])).toThrow("liste de tableau invalide");
    }
  });
  it("C13 : trait : points placés par la matrice, épaisseur à l'échelle", async () => {
    const r = await buildBoardDocument(realCore, onePage([{ kind: "stroke", m: [2, 0, 0, 2, 100, 0], color: "#000000", width: 3, points: [0, 0, 1, 10, 5, 0.5] }]), new Map(), deps());
    const s = viewsOf(r.doc)[0]!;
    if (s.kind !== "stroke") throw new Error(s.kind);
    const local = Array.from(r.doc.points(s.id)!);
    expect([...applyMatrix(s.transform, local[0]!, local[1]!), ...applyMatrix(s.transform, local[3]!, local[4]!), local[5], s.style.width]).toEqual([100, 0, 120, 10, 0.5, 6]);
  });

  it("C13 : D8b : épaisseur 0, coin non fini, taille 0 : sautés et comptés, le reste construit", async () => {
    const r = await buildBoardDocument(realCore, onePage([
      { kind: "stroke", m: ID, color: "#000000", width: 0, points: [0, 0, 1] },
      { kind: "shape", shape: "rect", m: ID, x0: Number.NaN, y0: 0, x1: 1, y1: 1, color: "#000000", width: 1, fill: null },
      { kind: "text", m: ID, x: 0, y: 0, boxWidth: 10, boxHeight: 10, size: 0, color: "#000000", spans: [{ text: "a", attrs: {} }] },
      { kind: "shape", shape: "ellipse", m: ID, x0: 0, y0: 0, x1: 10, y1: 10, color: "#000000", width: 1, fill: null },
    ]), new Map(), deps());
    expect(viewsOf(r.doc).map((v) => v.kind)).toEqual(["shape"]);
    expect(r.warnings).toEqual(["page 1 : 3 éléments illisibles ignorés"]);
  });

  it("C13 : image absente de l'archive : sautée, « page 1 : 1 image absente de l'archive »", async () => {
    const r = await buildBoardDocument(realCore, onePage([{ kind: "image", m: ID, x: 0, y: 0, w: 10, h: 10, path: "images/absente.png" }]), new Map(), deps());
    expect(viewsOf(r.doc)).toEqual([]);
    expect(r.warnings).toEqual(["page 1 : 1 image absente de l'archive"]);
  });

  it("C13 : image trouvée sans tenir compte de la casse ni des barres inverses (Review Focus 5)", async () => {
    const media = new Map([["images/A.PNG", PNG]]);
    expect(mediaOf(media, "images\\a.png")).toBe(PNG);
    expect(mediaOf(media, "./images/a.png")).toBe(PNG);
    const r = await buildBoardDocument(realCore, onePage([{ kind: "image", m: ID, x: 10, y: 20, w: 128, h: 64, path: "images/a.png" }]), media, deps());
    const v = viewsOf(r.doc)[0]!;
    if (v.kind !== "image") throw new Error(v.kind);
    expect([v.image.w, v.image.h, v.transform]).toEqual([64, 32, [2, 0, 0, 2, 10, 20]]);
  });

  it("C13 lot 3 : image d'extension inconnue (BMP nommée .ek1056 par ActivInspire) reconnue à sa signature", async () => {
    const BMP = new Blob([new Uint8Array([0x42, 0x4d, ...new Array(30).fill(0)])]);
    const media = new Map([["1500.ek1056", BMP], ["4.ird", PNG], ["5.ird", new Blob([new Uint8Array([1, 2, 3, 4])])]]);
    decode.mockClear();
    const r = await buildBoardDocument(realCore, onePage([
      { kind: "image", m: ID, x: 0, y: 0, w: 64, h: 32, path: "1500.ek1056" },
      { kind: "image", m: ID, x: 0, y: 0, w: 64, h: 32, path: "4.ird" },
      { kind: "image", m: ID, x: 0, y: 0, w: 64, h: 32, path: "5.ird" },
    ]), media, deps());
    expect(viewsOf(r.doc).map((v) => v.kind)).toEqual(["image", "image"]);
    expect(decode.mock.calls.map((c) => c[1])).toEqual(["bmp", "png"]);
    expect(r.warnings).toEqual(["page 1 : 1 image absente de l'archive"]);
  });

  it("T14 : l'asset n'entre dans le magasin que si l'image est posée (matrice refusée : aucun asset)", async () => {
    const media = new Map([["images/a.png", PNG]]);
    const ok = await buildBoardDocument(realCore, onePage([{ kind: "image", m: ID, x: 0, y: 0, w: 64, h: 32, path: "images/a.png" }]), media, deps());
    const id = await fakeHasher(PNG);
    expect(ok.assets.has(id)).toBe(true);
    const dead = await buildBoardDocument(realCore, onePage([{ kind: "image", m: [0, 0, 0, 0, 0, 0], x: 0, y: 0, w: 64, h: 32, path: "images/a.png" }]), media, deps());
    expect(dead.assets.has(id)).toBe(false);
    expect(dead.warnings).toEqual(["page 1 : 1 élément illisible ignoré"]);
  });

  it("C13 : groupe d'un seul objet lisible : aucun groupe (D13)", async () => {
    const r = await buildBoardDocument(realCore, onePage([{ kind: "group", children: [
      { kind: "shape", shape: "rect", m: ID, x0: 0, y0: 0, x1: 10, y1: 10, color: "#000000", width: 1, fill: null },
      { kind: "shape", shape: "rect", m: ID, x0: 0, y0: 0, x1: 10, y1: 10, color: "#000000", width: 0, fill: null },
    ] }]), new Map(), deps());
    expect(viewsOf(r.doc).map((v) => v.group)).toEqual([undefined]);
  });
});

describe("board-io : copie au format (C13, D18)", () => {
  it("C13 : boardListOf : copie de W1 : mêmes sortes, couleurs, segments, image images/<empreinte>.png, groupe", async () => {
    const built = await buildBoardDocument(realCore, W1_PAGES, new Map([["images/a.png", PNG]]), deps());
    const r = await boardListOf(built.doc, built.assets, "iwb");
    const back = decodeBoardList(r.list.ops, r.list.texts);
    expect(back).toHaveLength(2);
    expect(back[0]!.background).toBe("#000000");
    const objs = back[0]!.objects;
    expect(objs.map((o) => o.kind)).toEqual(["shape", "stroke", "text", "image", "group"]);
    const rect = objs[0] as Shape;
    expect([rect.shape, rect.color, rect.width, rect.fill, ...applyMatrix(rect.m, rect.x0, rect.y0), ...applyMatrix(rect.m, rect.x1, rect.y1)]).toEqual(["rect", "#ff0000", 4, "#0000ff", 10, 20, 110, 70]);
    const text = objs[2] as Text;
    expect([text.spans, applyMatrix(text.m, text.x, text.y), text.size]).toEqual([W1_SPANS, [100, 200], 24]);
    const img = objs[3] as Extract<BoardObject, { kind: "image" }>;
    expect(img.path).toMatch(/^images\/[0-9a-f]{64}\.png$/);
    expect(r.files.map((f) => f.path)).toEqual([img.path]);
    expect(r.files[0]!.bytes).toEqual(new Uint8Array(await PNG.arrayBuffer()));
    const group = objs[4] as Extract<BoardObject, { kind: "group" }>;
    expect(group.children.map((c) => (c as Shape).shape)).toEqual(["line", "arrow"]);
    expect(r.warnings).toEqual([]);
  });

  it("texte de forme exporté avec la matrice (OG33)", async () => {
    const draft = realCore.blank();
    const pid = draft.pageIds()[0]!;
    const id = draft.apply({ type: "AddShape", page: pid, shape: "rect", x0: 0, y0: 0, x1: 200, y1: 100, style: { color: "#000000", width: 2 }, fill: null }).ids[0]!;
    draft.apply({ type: "SetShapeLabel", id, label: "A" });
    draft.apply({ type: "Rotate", ids: [id], angle: Math.PI / 2 });
    const r = await boardListOf(draft, createAssetStore(fakeHasher), "iwb");
    const objs = decodeBoardList(r.list.ops, r.list.texts)[0]!.objects;
    expect(objs.map((o) => o.kind)).toEqual(["shape", "text"]);
    const shape = objs[0] as Shape;
    const text = objs[1] as Text;
    expect(text.boxWidth).toBe(190);
    expect(text.size).toBe(24);
    expect(text.spans.map((s) => s.text).join("")).toBe("A");
    expect(text.m.slice(0, 4).map((n) => Math.round(n * 1000) / 1000)).toEqual(shape.m.slice(0, 4).map((n) => Math.round(n * 1000) / 1000));
  });

  it("note : texte réduit exporté", async () => {
    const draft = realCore.blank();
    const pid = draft.pageIds()[0]!;
    const id = draft.apply({ type: "AddShape", page: pid, shape: "rect", x0: 0, y0: 0, x1: 200, y1: 200, style: { color: "#713f12", width: 2 }, fill: "#fef08a" }).ids[0]!;
    draft.apply({ type: "SetShapeLabel", id, label: "1\n2\n3\n4\n5\n6\n7\n8" });
    const r = await boardListOf(draft, createAssetStore(fakeHasher), "iwb");
    const text = decodeBoardList(r.list.ops, r.list.texts)[0]!.objects[1] as Text;
    expect(text.size).toBe(19);
    expect(text.boxHeight).toBeLessThanOrEqual(190);
  });

  it("texte de forme d'un rectangle 200 x 100 étiré ×2 : exporté sans l'échelle, boîte de 390 (C5, constat 2)", async () => {
    const draft = realCore.blank();
    const pid = draft.pageIds()[0]!;
    const id = draft.apply({ type: "AddShape", page: pid, shape: "rect", x0: 0, y0: 0, x1: 200, y1: 100, style: { color: "#000000", width: 2 }, fill: null }).ids[0]!;
    draft.apply({ type: "SetShapeLabel", id, label: "Bonjour" });
    draft.apply({ type: "Transform", ids: [id], matrix: [2, 0, 0, 1, 0, 0] });
    const r = await boardListOf(draft, createAssetStore(fakeHasher), "iwb");
    const text = decodeBoardList(r.list.ops, r.list.texts)[0]!.objects[1] as Text;
    expect(text.boxWidth).toBe(390);
    expect(text.m.slice(0, 5)).toEqual([1, 0, 0, 1, 5]);
  });

  it("texte de forme exporté : hauteur de layoutRich (deux lignes repliées pour un mot plus large que box.w, aucun \\n)", async () => {
    const draft = realCore.blank();
    const pid = draft.pageIds()[0]!;
    const id = draft.apply({ type: "AddShape", page: pid, shape: "rect", x0: 0, y0: 0, x1: 60, y1: 100, style: { color: "#000000", width: 2 }, fill: null }).ids[0]!;
    // box.w = 50 ; repli à 0,6 x 24 par caractère : 12 caractères = 172,8 > 50, donc plus d'une ligne
    draft.apply({ type: "SetShapeLabel", id, label: "AAAAAAAAAAAA" });
    const r = await boardListOf(draft, createAssetStore(fakeHasher), "iwb");
    const text = decodeBoardList(r.list.ops, r.list.texts)[0]!.objects[1] as Text;
    expect(text.boxHeight).toBeGreaterThan(24 * 1.25);
    expect(text.spans.map((s) => s.text).join("")).not.toContain("\n");
  });

  it("C13 : boardListOf : tableau non exporté, flèche écrite en ligne pour .ubz, objet hors du cadre", async () => {
    const draft = realCore.blank();
    const pid = draft.pageIds()[0]!;
    draft.apply({ type: "AddTable", page: pid, x: 0, y: 0, cols: 2, rows: 2, colWidth: 100, rowHeight: 40, color: "#000000", size: 24 });
    draft.apply({ type: "AddShape", page: pid, shape: "arrow", x0: 100, y0: 100, x1: 200, y1: 100, style: { color: "#000000", width: 2 }, fill: null });
    draft.apply({ type: "AddShape", page: pid, shape: "rect", x0: -10, y0: 10, x1: 20, y1: 40, style: { color: "#000000", width: 2 }, fill: null });
    const assets = createAssetStore(fakeHasher);
    const outside = "1 élément hors du cadre de la page (à gauche, en haut ou à droite)";
    expect((await boardListOf(draft, assets, "ubz")).warnings).toEqual(["1 tableau non exporté", "1 flèche écrite en ligne (.ubz)", outside]);
    expect((await boardListOf(draft, assets, "iwb")).warnings).toEqual(["1 tableau non exporté", outside]);
  });

  it("C13 : boardListOf : trait écrit en points locaux avec m = transform, jamais recalculés en monde", async () => {
    const built = await buildBoardDocument(realCore, onePage([{ kind: "stroke", m: [2, 0, 0, 2, 100, 0], color: "#000000", width: 3, points: [0, 0, 1, 10, 5, 0.5] }]), new Map(), deps());
    const el = viewsOf(built.doc)[0]!;
    if (el.kind !== "stroke") throw new Error(el.kind);
    // Le cœur place le trait par `transform` (translation vers son origine) : sans cela, le test ne distinguerait rien.
    expect(el.transform).not.toEqual(ID);
    const r = await boardListOf(built.doc, built.assets, "iwb");
    const s = decodeBoardList(r.list.ops, r.list.texts)[0]!.objects[0] as Extract<BoardObject, { kind: "stroke" }>;
    expect(s.m).toEqual(el.transform);
    expect(s.points).toEqual(Array.from(built.doc.points(el.id)!));
    // Placés par `m`, les points retombent à leur place monde ; des points déjà en monde seraient décalés deux fois.
    expect([...applyMatrix(s.m, s.points[0]!, s.points[1]!), ...applyMatrix(s.m, s.points[3]!, s.points[4]!)]).toEqual([100, 0, 120, 10]);
  });
});

describe("board-io : bornes (C13 lot 2)", () => {
  it("C13 : bornes exportées", () => {
    expect([MAX_POINTS, MAX_SPANS, MAX_GROUP_DEPTH]).toEqual([1_000_000, 10_000, 256]);
  });
});

describe("board-io : lignes à plusieurs points (OG12 T6)", () => {
  /** Document dont l'élément `id` est remplacé par une forme à points (vue substituée au-dessus du brouillon). */
  const withShape = (shape: "line" | "arrow", points: number[], kind: "iwb" | "ubz" = "iwb") => {
    const draft = realCore.blank();
    const pid = draft.pageIds()[0]!;
    draft.apply({ type: "AddShape", page: pid, shape, x0: 100, y0: 100, x1: 200, y1: 100, style: { color: "#112233", width: 2 }, fill: null });
    const real = draft.elementIds(pid)[0]!;
    const doc = Object.create(draft) as typeof draft;
    doc.element = (id: string) => {
      const el = draft.element(id);
      return el !== null && el.kind === "shape" ? { ...el, shape: { ...el.shape, points } } : el;
    };
    void real;
    return boardListOf(doc, createAssetStore(fakeHasher), kind);
  };
  const first = (r: Awaited<ReturnType<typeof withShape>>) => decodeBoardList(r.list.ops, r.list.texts)[0]!.objects[0]!;

  it("ligne à plusieurs points : polyligne", async () => {
    const r = await withShape("line", [50, 40]);
    const o = first(r) as Extract<BoardObject, { kind: "stroke" }>;
    expect(o.kind).toBe("stroke");
    expect(o.points).toEqual([0, 0, 0.5, 50, 40, 0.5, 100, 0, 0.5]);
    expect([o.color, o.width]).toEqual(["#112233", 2]);
    expect(r.warnings).toEqual([]);
  });

  it("flèche à points : même polyligne et avis « flèche à plusieurs points écrite sans pointe »", async () => {
    const r = await withShape("arrow", [50, 40]);
    expect(first(r).kind).toBe("stroke");
    expect(r.warnings).toEqual(["1 flèche à plusieurs points écrite sans pointe"]);
  });

  it("flèche droite : kind shape comme avant", async () => {
    const r = await withShape("arrow", []);
    expect(first(r).kind).toBe("shape");
    expect(r.warnings).toEqual([]);
  });
});

describe("board-io : losange et ligne fermée (OG12 lot 2a)", () => {
  const withShape = (shape: "diamond" | "line", patch: Record<string, unknown>) => {
    const draft = realCore.blank();
    const pid = draft.pageIds()[0]!;
    draft.apply({ type: "AddShape", page: pid, shape: "rect", x0: 0, y0: 0, x1: 100, y1: 60, style: { color: "#112233", width: 2 }, fill: null });
    const doc = Object.create(draft) as typeof draft;
    doc.element = (id: string) => {
      const el = draft.element(id);
      return el !== null && el.kind === "shape" ? { ...el, shape: { ...el.shape, shape, ...patch } } : el;
    };
    return boardListOf(doc, createAssetStore(fakeHasher), "iwb");
  };
  const first = (r: Awaited<ReturnType<typeof withShape>>) => decodeBoardList(r.list.ops, r.list.texts)[0]!.objects[0]! as Extract<BoardObject, { kind: "stroke" }>;

  it("losange en polyligne fermée : 5 points, le dernier égal au premier", async () => {
    const r = await withShape("diamond", {});
    const o = first(r);
    expect(o.kind).toBe("stroke");
    expect(o.points).toEqual([50, 0, 0.5, 100, 30, 0.5, 50, 60, 0.5, 0, 30, 0.5, 50, 0, 0.5]);
    expect(r.warnings).toEqual([]);
  });
  it("ligne fermée en polyligne fermée", async () => {
    const r = await withShape("line", { w: 100, h: 60, points: [100, 0], polygon: true });
    expect(first(r).points).toEqual([0, 0, 0.5, 100, 0, 0.5, 100, 60, 0.5, 0, 0, 0.5]);
    expect(r.warnings).toEqual([]);
  });
  it("losange ou ligne fermée remplis : polyligne sans fond, et un avis (C4a)", async () => {
    const d = await withShape("diamond", { fill: "#facc15" });
    expect(first(d).kind).toBe("stroke");
    expect(d.warnings).toEqual(["1 losange ou forme libre rempli exporté sans fond"]);
    const l = await withShape("line", { w: 100, h: 60, points: [100, 0], polygon: true, fill: "#facc15" });
    expect(first(l).kind).toBe("stroke");
    expect(l.warnings).toEqual(["1 losange ou forme libre rempli exporté sans fond"]);
  });
});

describe("board-io : OG89 (polygone, coins, alignement, portrait)", () => {
  type ShapeView = Extract<ElementView, { kind: "shape" }>;
  const r3 = (v: number): number => Math.round(v * 1000) / 1000;
  /** Sommets monde d'une ligne fermée : départ = translation (0, 0 local), points intérieurs, dernier = (w, h). */
  const worldVertices = (s: ShapeView): number[] => {
    const local = [0, 0, ...(s.shape.points ?? []), s.shape.w, s.shape.h];
    const out: number[] = [];
    for (let i = 0; i < local.length; i += 2) out.push(...applyMatrix(s.transform, local[i]!, local[i + 1]!));
    return out.map(r3);
  };
  const shapeOf = (doc: CoreDocument, k = 0): ShapeView => {
    const v = viewsOf(doc)[k]!;
    if (v.kind !== "shape") throw new Error(v.kind);
    return v;
  };

  it("OG89 D6 : polygone rempli posé par AddShape → ShapeToPolygon → SetLinePoints, points placés par m, épaisseur × √|dét|", async () => {
    const r = await buildBoardDocument(realCore, onePage([{ kind: "polygon", m: [2, 0, 0, 2, 10, 0], color: "#000000", width: 1, fill: "#ff0000", points: [0, 0, 100, 0, 50, 80] }]), new Map(), deps());
    expect(viewsOf(r.doc)).toHaveLength(1);
    const s = shapeOf(r.doc);
    expect([s.shape.shape, s.shape.polygon, s.shape.fill, s.style.width]).toEqual(["line", true, "#ff0000", 2]);
    expect(worldVertices(s)).toEqual([10, 0, 210, 0, 110, 160]);
    expect(r.warnings).toEqual([]);
    expect(r.doc.canUndo()).toBe(false);
  });

  it("OG89 D6 : polygone dégénéré, plat ou non fini : objet illisible, le reste posé", async () => {
    const poly = (points: number[], m: Matrix = ID): BoardObject => ({ kind: "polygon", m, color: "#000000", width: 1, fill: "#ff0000", points });
    const r = await buildBoardDocument(realCore, onePage([
      poly([0, 0, 10, 10, 0, 0]),
      poly([0, 0, 10, 0, 20, 0]),
      poly([0, 0, Number.NaN, 0, 5, 5]),
      poly([0, 0, 10, 0, 5, 5], [0, 0, 0, 0, 0, 0]),
      { kind: "shape", shape: "rect", m: ID, x0: 0, y0: 0, x1: 10, y1: 10, color: "#000000", width: 1, fill: null },
    ]), new Map(), deps());
    expect(viewsOf(r.doc).map((v) => (v.kind === "shape" ? v.shape.shape : v.kind))).toEqual(["rect"]);
    expect(r.warnings).toEqual(["page 1 : 4 éléments illisibles ignorés"]);
  });

  it("OG89 D6 : une commande refusée au milieu de la pose retire l'objet et compte un illisible, sans faire échouer l'import", async () => {
    const core: CoreFactory = {
      ...realCore,
      blank: (mode) => {
        const d = realCore.blank(mode);
        const real = d.apply.bind(d);
        (d as { apply: CoreDocument["apply"] }).apply = (cmd) => {
          if (cmd.type === "ShapeToPolygon") throw new Error("refus");
          return real(cmd);
        };
        return d;
      },
    };
    const r = await buildBoardDocument(core, onePage([{ kind: "polygon", m: ID, color: "#000000", width: 1, fill: "#ff0000", points: [0, 0, 100, 0, 50, 80] }]), new Map(), deps());
    expect(viewsOf(r.doc)).toEqual([]);
    expect(r.warnings).toEqual(["page 1 : 1 élément illisible ignoré"]);
  });

  it("OG89 D7 : polygone de 200 000 sommets réduit à 514 au plus (Ramer-Douglas-Peucker itératif), posé, sans avis", async () => {
    let seed = 7;
    const noise = (): number => {
      seed = (seed * 1103515245 + 12345) % 2147483648;
      return seed / 2147483648;
    };
    const ring = (n: number, radius: () => number): number[] => {
      const p: number[] = [];
      for (let k = 0; k < n; k++) {
        const a = (2 * Math.PI * k) / n;
        const r = radius();
        p.push(1000 + r * Math.cos(a), 1000 + r * Math.sin(a));
      }
      return p;
    };
    // Discrimine la récursion : zigzag d'amplitude croissante (sommet i en (i, ±2e-6·i)) fermé par un sommet lointain.
    // Le sommet le plus loin de chaque corde (0, k) y est k − 1 : un Ramer-Douglas-Peucker récursif s'enfoncerait
    // d'environ 137 000 appels à la tolérance 0,25 (pile dépassée, objet compté illisible, avis non vide).
    const zigzag = (): number[] => {
      const p: number[] = [];
      for (let i = 0; i < 199_999; i++) p.push(i, (i % 2 === 0 ? 1 : -1) * 2e-6 * i);
      p.push(100_000, -1000);
      return p;
    };
    for (const points of [ring(200_000, () => 500), ring(200_000, () => 400 + 200 * noise()), zigzag()]) {
      const r = await buildBoardDocument(realCore, onePage([{ kind: "polygon", m: ID, color: "#000000", width: 1, fill: "#00ff00", points }]), new Map(), deps());
      expect(r.warnings).toEqual([]);
      const v = worldVertices(shapeOf(r.doc));
      expect(v.length / 2).toBeGreaterThanOrEqual(3);
      expect(v.length / 2).toBeLessThanOrEqual(514);
      expect(v.slice(0, 2)).toEqual([r3(points[0]!), r3(points[1]!)]);
    }
  }, 30_000);

  it("OG89 D7 : bande de 200 000 sommets en y = ±1 jamais réduite à 2 sommets (repli sur le pas régulier), posée, sans avis", async () => {
    const n = 200_000;
    const points: number[] = [];
    for (let i = 0; i < n; i++) points.push((2000 * i) / (n - 1), i === 0 || i === n - 1 ? 0 : i % 2 === 1 ? 1 : -1);
    const r = await buildBoardDocument(realCore, onePage([{ kind: "polygon", m: ID, color: "#000000", width: 1, fill: "#00ff00", points }]), new Map(), deps());
    expect(r.warnings).toEqual([]);
    const v = worldVertices(shapeOf(r.doc));
    expect(v.length / 2).toBeGreaterThanOrEqual(3);
    expect(v.length / 2).toBeLessThanOrEqual(514);
    expect(v.slice(0, 2)).toEqual([0, 0]);
  }, 30_000);

  it("OG89 D7 : carré de 200 000 sommets, les 4 coins gardés", async () => {
    // Pas de 0,02 sur le périmètre de 4 000 ; départ décalé de 137 sommets : les coins sont aux indices 49 863, 99 863…,
    // jamais sur un multiple du pas régulier du repli (le repli seul les perdrait).
    const n = 200_000;
    const side = 1000;
    const points: number[] = [];
    for (let i = 0; i < n; i++) {
      const t = (((i + 137) % n) * 4 * side) / n;
      const s = Math.floor(t / side);
      const u = t - s * side;
      if (s === 0) points.push(u, 0);
      else if (s === 1) points.push(side, u);
      else if (s === 2) points.push(side - u, side);
      else points.push(0, side - u);
    }
    const r = await buildBoardDocument(realCore, onePage([{ kind: "polygon", m: ID, color: "#000000", width: 1, fill: "#00ff00", points }]), new Map(), deps());
    expect(r.warnings).toEqual([]);
    const v = worldVertices(shapeOf(r.doc));
    expect(v.length / 2).toBeLessThanOrEqual(514);
    for (const [cx, cy] of [[0, 0], [side, 0], [side, side], [0, side]] as const) {
      const found = Array.from({ length: v.length / 2 }, (_, k) => [v[2 * k]!, v[2 * k + 1]!]).some(([x, y]) => Math.abs(x! - cx) < 1e-3 && Math.abs(y! - cy) < 1e-3);
      expect(found, `coin (${cx}, ${cy})`).toBe(true);
    }
  }, 30_000);

  it("OG89 D7 : dents de scie de 1 000 000 de sommets réduites (pré-passe linéaire par paquets) et posées en moins de 5 s", async () => {
    // Chaque découpe Ramer-Douglas-Peucker n'y retire qu'une dent et relit toute la corde : sans pré-passe, ~50 s.
    const n = 1_000_000;
    const points: number[] = [];
    for (let i = 0; i < n - 2; i++) points.push((2000 * i) / (n - 2), i % 2 === 0 ? 0 : 40);
    points.push(2000, 100, 0, 100);
    let r!: Awaited<ReturnType<typeof buildBoardDocument>>;
    // Le calcul est synchrone : le délai de vitest ne le coupe pas, la durée se mesure. Ligne 376 : seuil de temps sous la garde de charge.
    await dureeSousLimite(5000, () => chronometrer(async () => { r = await buildBoardDocument(realCore, onePage([{ kind: "polygon", m: ID, color: "#000000", width: 1, fill: "#00ff00", points }]), new Map(), deps()); }));
    expect(r.warnings).toEqual([]);
    const v = worldVertices(shapeOf(r.doc));
    expect(v.length / 2).toBeGreaterThanOrEqual(3);
    expect(v.length / 2).toBeLessThanOrEqual(514);
    expect(v.slice(0, 2)).toEqual([0, 0]);
  }, DELAI_TEST_MS);

  it("OG89 D11, D10 : rectangle arrondi → look.roundness « round » ; texte centré ou à droite → look.textAlign", async () => {
    const text = (y: number, t: string, align?: "center" | "right"): BoardObject => ({ kind: "text", m: ID, x: 0, y, boxWidth: 200, boxHeight: 40, size: 24, color: "#000000", spans: [{ text: t, attrs: {} }], ...(align ? { align } : {}) });
    const r = await buildBoardDocument(realCore, onePage([
      { kind: "shape", shape: "rect", round: true, m: ID, x0: 10, y0: 10, x1: 110, y1: 60, color: "#0000ff", width: 2, fill: null },
      text(100, "Titre", "center"),
      text(200, "Droite", "right"),
      text(300, "Neutre"),
    ]), new Map(), deps());
    expect(viewsOf(r.doc).map((e) => e.look?.roundness ?? e.look?.textAlign ?? null)).toEqual(["round", "center", "right", null]);
    expect(r.warnings).toEqual([]);
  });

  it("OG93 : fond image d'une page (code 13) : décodé, réécrit à l'identique, refusé avant une page ou en double", () => {
    const page: BoardListPage = { background: "#010203", backdrop: "images/fond.png", objects: [] };
    expect(decodeBoardList([1, 2, 1, 2, 3, 13, 0], ["images/fond.png"])).toEqual([page]);
    const l = encodeBoardList([page]);
    expect([Array.from(l.ops), l.texts]).toEqual([[1, 2, 1, 2, 3, 13, 0], ["images/fond.png"]]);
    for (const ops of [[13, 0], [1, 13, 1], [1, 13, 0, 13, 0]]) expect(() => decodeBoardList(ops, ["a"]), String(ops)).toThrow("liste de tableau invalide : ");
  });

  it("OG93 : fond image posé par SetBackdrop (calé sur la largeur), asset gardé ; absent de l'archive : avis, aucun fond", async () => {
    const media = new Map([["images/fond.png", PNG]]);
    const r = await buildBoardDocument(realCore, [{ background: "#ffff80", backdrop: "images/fond.png", objects: [] }], media, deps());
    const v = r.doc.page(r.doc.pageIds()[0]!)!;
    expect([v.background, v.backdrop?.kind, v.backdrop?.w, v.backdrop?.h, v.backdrop?.fit]).toEqual(["#ffff80", "image", 64, 32, "width"]);
    expect(r.assets.has(await fakeHasher(PNG))).toBe(true);
    expect(r.doc.canUndo()).toBe(false);
    expect(r.warnings).toEqual([]);
    const none = await buildBoardDocument(realCore, [{ background: null, backdrop: "images/absente.png", objects: [] }], new Map(), deps());
    expect(none.doc.page(none.doc.pageIds()[0]!)!.backdrop).toBeNull();
    expect(none.warnings).toEqual(["page 1 : 1 image absente de l'archive"]);
  });

  it("OG93 : copie d'une page à fond image : « fond image non exporté » (pas « fond PDF »)", async () => {
    const r = await buildBoardDocument(realCore, [{ background: null, backdrop: "images/fond.png", objects: [] }], new Map([["images/fond.png", PNG]]), deps());
    const out = await boardListOf(r.doc, r.assets, "iwb");
    expect(out.warnings).toEqual(["1 fond image non exporté"]);
  });

  it("OG89 D12 : page portrait posée par SetPageMode (première page) et AddPage.mode (suivantes), paysage sinon", async () => {
    const PORTRAIT = (1920 * 16) / 9;
    const r = await buildBoardDocument(realCore, [
      { background: null, portrait: true, objects: [] },
      { background: null, objects: [] },
      { background: null, portrait: true, objects: [] },
    ], new Map(), deps());
    const h = r.doc.pageIds().map((id) => r.doc.page(id)!.height);
    expect(h[0]).toBeCloseTo(PORTRAIT, 3);
    expect(h[1]).toBe(1080);
    expect(h[2]).toBeCloseTo(PORTRAIT, 3);
    expect(r.doc.canUndo()).toBe(false);
  });
});

describe("board-io : page 4:3 (OH72)", () => {
  it("page SMART 1 920 × 1 440 : garde son format, et son fond couvre toute la page", async () => {
    const r = await buildBoardDocument(realCore, [
      { background: "#ffeecc", fourThree: true, objects: [] },
      { background: null, objects: [] },
      { background: null, fourThree: true, objects: [] },
    ], new Map(), deps());
    const views = r.doc.pageIds().map((id) => r.doc.page(id)!);
    expect(views.map((v) => [v.width, v.height, v.mode])).toEqual([[1920, 1440, "page"], [1920, 1080, "page"], [1920, 1440, "page"]]);
    // Le fond de page couvre le cadre entier : 1 920 × 1 440, plus de bande grise sous 1 080.
    expect(pageFrame(views[0]!)).toEqual({ x0: 0, y0: 0, x1: 1920, y1: 1440 });
    expect(views[0]!.background).toBe("#ffeecc");
    expect(r.doc.canUndo()).toBe(false);
  });
});

describe("board-io : attente entre deux pages (OG99, D25)", () => {
  it("yieldPage : appelé une fois par page posée, après ses éléments ; le document est le même que sans", async () => {
    const pages: BoardListPage[] = [
      { background: null, objects: [{ kind: "shape", shape: "rect", m: ID, x0: 10, y0: 10, x1: 50, y1: 50, color: "#000000", width: 2, fill: null }] },
      { background: null, objects: [] },
      { background: "#ff0000", objects: [] },
    ];
    const seen: number[] = [];
    let placed = 0;
    const yieldPage = vi.fn(async () => void seen.push(placed++));
    const r = await buildBoardDocument(realCore, pages, new Map(), { ...deps(), yieldPage });
    expect([yieldPage.mock.calls.length, seen]).toEqual([3, [0, 1, 2]]);
    const plain = await buildBoardDocument(realCore, pages, new Map(), deps());
    expect(r.doc.pageIds().map((id) => r.doc.elementIds(id).length)).toEqual(plain.doc.pageIds().map((id) => plain.doc.elementIds(id).length));
    expect(r.warnings).toEqual(plain.warnings);
  });
});

describe("board-io : tableau posé (OH67, D14, D18, D19)", () => {
  type Table = Extract<BoardObject, { kind: "table" }>;
  const TABLE: Table = {
    kind: "table", m: [1, 0, 0, 1, 200, 300], cols: [100, 150, 120], rows: [40, 50], color: "#1f3864", width: 2, size: 24, merges: [],
    cells: [
      { row: 0, col: 0, spans: [{ text: "Gaz", attrs: { bold: true, size: 24, color: "#000000" } }], fill: "#d9e2f3" },
      { row: 1, col: 2, spans: [{ text: "12,5", attrs: { size: 24, color: "#000000" } }], fill: null, ha: "right", va: "middle" },
    ],
  };
  const tableIn = (doc: CoreDocument): TableElement | undefined => viewsOf(doc).find((v): v is TableElement => v.kind === "table");
  const cellIn = (t: TableElement["table"], r: number, c: number) => t.cells.find((x) => x.row === t.rows[r]!.id && x.col === t.cols[c]!.id);
  /** Liaison factice qui refuse la commande `type` (défaut du cœur, D19). */
  const refusing = (type: string): CoreFactory => ({
    ...realCore,
    blank: (mode) => {
      const d = realCore.blank(mode);
      const apply = d.apply.bind(d);
      d.apply = (cmd) => {
        if (cmd.type === type) throw new Error("refusé");
        return apply(cmd);
      };
      return d;
    },
  });
  /** Liaison factice qui note les commandes du document jetable : ces trois champs (`ha`, `va`, bordure des cases) se
   *  contrôlent sur les commandes posées. */
  const recording = (log: Command[]): CoreFactory => ({
    ...realCore,
    blank: (mode) => {
      const d = realCore.blank(mode);
      const apply = d.apply.bind(d);
      d.apply = (cmd) => {
        log.push(cmd);
        return apply(cmd);
      };
      return d;
    },
  });
  it("OH67 D18 : ImportTable puis largeurs, segments, alignements et fond posés par ids relus ; aucune étape gardée", async () => {
    const log: Command[] = [];
    const r = await buildBoardDocument(recording(log), onePage([TABLE]), new Map(), deps());
    expect(viewsOf(r.doc).map((v) => v.kind)).toEqual(["table"]);
    const el = tableIn(r.doc)!;
    const t = el.table;
    expect(t.cols.map((c) => c.width)).toEqual([100, 150, 120]);
    expect(t.rows.map((x) => x.height)).toEqual([40, 50]);
    expect(el.transform).toEqual([1, 0, 0, 1, 200, 300]);
    expect([t.color, t.size]).toEqual(["#1f3864", 24]);
    expect(cellIn(t, 0, 0)).toMatchObject({ text: "Gaz", fill: "#d9e2f3" });
    expect(cellIn(t, 0, 0)!.spans[0]!.attrs.bold).toBe(true);
    expect(cellIn(t, 1, 2)).toMatchObject({ text: "12,5" });
    const at = { row: t.rows[1]!.id, col: t.cols[2]!.id };
    expect(log.filter((c) => c.type === "SetTableLook")).toEqual([
      { type: "SetTableLook", id: el.id, from: at, to: at, look: { key: "ha", value: "right" } },
      { type: "SetTableLook", id: el.id, from: at, to: at, look: { key: "va", value: "middle" } },
    ]);
    expect(cellIn(t, 0, 0)!.border).toBeUndefined();
    expect(r.doc.canUndo()).toBe(false);
    expect(r.warnings).toEqual([]);
  });
  it("OH67 T13 : marge du tableau posée par une SetTableLook sur tout le tableau, relue sur toutes les cases ; sans marge : aucune", async () => {
    const log: Command[] = [];
    const inset = { left: 9.5, top: 16.25 };
    const r = await buildBoardDocument(recording(log), onePage([{ ...TABLE, inset }]), new Map(), deps());
    const el = tableIn(r.doc)!;
    const t = el.table;
    expect(log.filter((c) => c.type === "SetTableLook" && c.look.key === "inset")).toEqual([
      { type: "SetTableLook", id: el.id, from: { row: t.rows[0]!.id, col: t.cols[0]!.id }, to: { row: t.rows[1]!.id, col: t.cols[2]!.id }, look: { key: "inset", value: inset } },
    ]);
    // Copie sans historique (saveParts puis loadParts du cœur) : la marge est relue, cases vides comprises.
    expect(t.cells.map((c) => c.inset)).toEqual(Array(6).fill(inset));
    expect(t.rows.map((x) => x.height)).toEqual([40, 50]);
    const plainLog: Command[] = [];
    await buildBoardDocument(recording(plainLog), onePage([TABLE]), new Map(), deps());
    expect(plainLog.some((c) => c.type === "SetTableLook" && c.look.key === "inset")).toBe(false);
  });
  it("OH67 T13 : trait de 0,9 pt d'une diapo d'Impress (2,18) : bordure [couleur, 2,18, solid], épaisseur du PDF ; trait de 2 : aucune", async () => {
    const log: Command[] = [];
    await buildBoardDocument(recording(log), onePage([{ ...TABLE, width: 2.18 }]), new Map(), deps());
    expect(log.filter((c) => c.type === "SetTableLook" && c.look.key === "border")).toEqual([expect.objectContaining({ look: { key: "border", value: [TABLE.color, 2.18, "solid"] } })]);
    const plain: Command[] = [];
    await buildBoardDocument(recording(plain), onePage([{ ...TABLE, width: 2 }]), new Map(), deps());
    expect(plain.some((c) => c.type === "SetTableLook" && c.look.key === "border")).toBe(false);
  });
  it("OH67 D14 : trait de 2,35 (0,75 pt d'un A4) : bordure [couleur, 2,35, solid] sur les cases ; fusion passée à ImportTable", async () => {
    const log: Command[] = [];
    const r = await buildBoardDocument(recording(log), onePage([{ ...TABLE, width: 2.35, merges: [{ row: 0, col: 1, rows: 1, cols: 2 }] }]), new Map(), deps());
    const t = tableIn(r.doc)!.table;
    expect(t.merges).toHaveLength(1);
    expect(t.merges[0]).toMatchObject({ rows: 1, cols: 2 });
    expect(log.filter((c) => c.type === "SetTableLook" && c.look.key === "border")).toEqual([
      { type: "SetTableLook", id: tableIn(r.doc)!.id, from: { row: t.rows[0]!.id, col: t.cols[0]!.id }, to: { row: t.rows[1]!.id, col: t.cols[2]!.id }, look: { key: "border", value: ["#1f3864", 2.35, "solid"] } },
    ]);
  });
  it("OH67 D19 : commande refusée (SetTableCell) : tableau retiré, repli en fonds, traits et textes à segments, rien compté", async () => {
    const r = await buildBoardDocument(refusing("SetTableCell"), onePage([TABLE]), new Map(), deps());
    const views = viewsOf(r.doc);
    expect(views.some((v) => v.kind === "table")).toBe(false);
    const shapes = views.filter((v): v is ShapeElement => v.kind === "shape");
    expect(shapes.filter((s) => s.shape.shape === "rect" && s.shape.fill === "#d9e2f3")).toHaveLength(1);
    expect(shapes.filter((s) => s.shape.shape === "line")).toHaveLength(3 * 3 + 4 * 2);
    const texts = views.filter((v): v is TextElement => v.kind === "text");
    expect(texts.map((t) => t.text.content).sort()).toEqual(["12,5", "Gaz"]);
    expect(texts.find((t) => t.text.content === "Gaz")!.text.spans[0]!.attrs.bold).toBe(true);
    expect(r.warnings).toEqual([]);
  });
  it("OH67 D19 : repli d'un tableau à fusion : aucun trait dans la zone, texte de la zone à sa largeur intérieure", async () => {
    const merged: Table = { ...TABLE, merges: [{ row: 0, col: 0, rows: 1, cols: 2 }] };
    const r = await buildBoardDocument(refusing("SetTableLineSizes"), onePage([merged]), new Map(), deps());
    const lines = viewsOf(r.doc).filter((v): v is ShapeElement => v.kind === "shape" && v.shape.shape === "line");
    expect(lines).toHaveLength(3 * 3 + 4 * 2 - 1);
    const gaz = viewsOf(r.doc).find((v): v is TextElement => v.kind === "text" && v.text.content === "Gaz")!;
    expect(gaz.text.boxWidth).toBe(100 + 150 - 16);
    expect(r.warnings).toEqual([]);
  });
  it("m2 (relecture OH67) : repli d'un tableau à marge : le texte part de la marge du tableau (largeur moins la marge gauche)", async () => {
    const inset = { left: 9.5, top: 16.25 };
    const gazOf = (doc: CoreDocument): TextElement => viewsOf(doc).find((v): v is TextElement => v.kind === "text" && v.text.content === "Gaz")!;
    const withInset = gazOf((await buildBoardDocument(refusing("SetTableCell"), onePage([{ ...TABLE, inset }]), new Map(), deps())).doc);
    const plain = gazOf((await buildBoardDocument(refusing("SetTableCell"), onePage([TABLE]), new Map(), deps())).doc);
    expect(plain.text.boxWidth).toBe(100 - 2 * TABLE_PADDING);
    expect(withInset.text.boxWidth).toBe(100 - 9.5 - TABLE_PADDING);
    expect(withInset.transform[4] - plain.transform[4]).toBeCloseTo(9.5 - TABLE_PADDING, 9);
    expect(withInset.transform[5] - plain.transform[5]).toBeCloseTo(16.25 - TABLE_PADDING, 9);
  });
  it("OH67 D8b : tableau sans colonne, ou d'épaisseur nulle : compté illisible", async () => {
    const r = await buildBoardDocument(realCore, onePage([{ ...TABLE, cols: [], cells: [] }, { ...TABLE, width: 0 }]), new Map(), deps());
    expect(viewsOf(r.doc)).toEqual([]);
    expect(r.warnings).toEqual(["page 1 : 2 éléments illisibles ignorés"]);
  });
  it("OH67 H5 : copie .iwb d'un document né d'un tableau importé : « 1 tableau non exporté »", async () => {
    const r = await buildBoardDocument(realCore, onePage([TABLE]), new Map(), deps());
    expect((await boardListOf(r.doc, r.assets, "iwb")).warnings).toEqual(["1 tableau non exporté"]);
  });
});

describe("board-io : OG91 (texte du flux)", () => {
  it("OG91 (D25) texte du flux : justifié, interligne et espaces posés dans SetText.look ; texte sans champ : aucun look", async () => {
    const text = (y: number, t: string, extra: Partial<Extract<BoardObject, { kind: "text" }>> = {}): BoardObject => ({ kind: "text", m: ID, x: 0, y, boxWidth: 200, boxHeight: 40, size: 24, color: "#000000", spans: [{ text: t, attrs: {} }], ...extra });
    const r = await buildBoardDocument(realCore, onePage([
      text(100, "Titre", { align: "justify", lineHeight: 1.2, spaceBefore: 0.5, spaceAfter: 1 }),
      text(200, "Neutre"),
    ]), new Map(), deps());
    const views = viewsOf(r.doc);
    expect(views[0]!.look).toEqual({ textAlign: "justify", lineHeight: 1.2, spaceBefore: 0.5, spaceAfter: 1 });
    expect(views[1]!.look).toBeUndefined();
    expect(r.warnings).toEqual([]);
  });
});

describe("OH68 pose du dégradé (D27)", () => {
  const grad = (n = 2): Gradient => ({
    kind: "linear", m: [100, 0, 0, 50, 10, 20], x0: 0, y0: 0, r0: 0, x1: 1, y1: 0, r1: 0,
    stops: Array.from({ length: n }, (_, i) => ({ offset: i / (n - 1), color: i % 2 === 0 ? "#ff0000" : "#0000ff" })),
  });
  const rect = (gradient: Gradient): BoardObject => ({ kind: "shape", shape: "rect", m: ID, x0: 10, y0: 20, x1: 110, y1: 70, color: "#000000", width: 1, fill: "#00ff00", gradient });

  it("OH68 pose : rect à dégradé : SetStyle posé, vue gradient au carré unité, fill = couleur à 0,5", async () => {
    const r = await buildBoardDocument(realCore, onePage([rect(grad())]), new Map(), deps());
    const v = viewsOf(r.doc)[0] as ShapeElement;
    expect(r.warnings).toEqual([]);
    const g = decodeGradient(v.shape.gradient);
    expect(g).not.toBeNull();
    expect(g!.m.map((x) => Math.round(x * 1e6) / 1e6)).toEqual([1, 0, 0, 1, 0, 0]);
    expect(v.shape.fill).toBe(colorAt(grad(), 0.5));
  });

  it("OH68 pose : polygone à dégradé : repère = boîte des sommets", async () => {
    const pg: BoardObject = { kind: "polygon", m: ID, color: "#000000", width: 1, fill: "#00ff00", points: [100, 100, 200, 100, 150, 180], gradient: { ...grad(), m: [100, 0, 0, 80, 100, 100] } };
    const r = await buildBoardDocument(realCore, onePage([pg]), new Map(), deps());
    const v = viewsOf(r.doc)[0] as ShapeElement;
    const g = decodeGradient(v.shape.gradient);
    expect(g).not.toBeNull();
    expect(g!.m.map((x) => Math.round(x * 1e4) / 1e4)).toEqual([1, 0, 0, 1, 0, 0]);
  });

  it("OH68 pose : forme refusée au SetStyle (dégradé de 33 arrêts, que `toUnit` ne réduit pas) : forme gardée en couleur unie, 1 illisible", async () => {
    const r = await buildBoardDocument(realCore, onePage([rect(grad(33))]), new Map(), deps());
    const v = viewsOf(r.doc)[0] as ShapeElement;
    expect(v.shape.gradient).toBeUndefined();
    expect(v.shape.fill).toBe("#00ff00");
    expect(r.warnings).toEqual(["page 1 : 1 élément illisible ignoré"]);
  });
});

describe("OH68 export du dégradé (D25)", () => {
  const GRAD = ["linear", 1, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0, 0, 0, "#ff0000", 1, "#0000ff"] as never;
  const withGradients = (n: number): CoreDocument => {
    const draft = realCore.blank();
    const page = draft.pageIds()[0]!;
    for (let i = 0; i < n; i++) {
      const id = draft.apply({ type: "AddShape", page, shape: "rect", x0: 0, y0: 0, x1: 100, y1: 50, style: { color: "#000000", width: 2 }, fill: null }).ids[0]!;
      draft.apply({ type: "SetStyle", ids: [id], patch: { fill: "#800080", gradient: GRAD } });
    }
    return draft;
  };

  it("D25 : forme à dégradé → shape à fill, avis « 1 dégradé exporté en couleur unie »", async () => {
    const r = await boardListOf(withGradients(1), createAssetStore(fakeHasher), "iwb");
    const objs = decodeBoardList(r.list.ops, r.list.texts)[0]!.objects;
    expect(objs.map((o) => o.kind)).toEqual(["shape"]);
    const s = objs[0] as Shape;
    expect([s.fill, s.gradient]).toEqual(["#800080", undefined]);
    expect(r.warnings.join(" ")).toContain("1 dégradé exporté en couleur unie");
  });

  it("D25 : deux dégradés : avis au pluriel, une seule fois (.ubz)", async () => {
    const r = await boardListOf(withGradients(2), createAssetStore(fakeHasher), "ubz");
    expect(r.warnings.join(" ")).toContain("2 dégradés exportés en couleur unie");
  });

  it("D25 : image détourée (pixels transparents du PNG) : écrite telle quelle, aucun avis de détourage", async () => {
    const built = await buildBoardDocument(realCore, onePage([{ kind: "image", m: ID, x: 5, y: 5, w: 64, h: 32, path: "images/a.png" }]), new Map([["images/a.png", PNG]]), deps());
    const r = await boardListOf(built.doc, built.assets, "iwb");
    expect(r.files).toHaveLength(1);
    expect(r.warnings).toEqual([]);
  });
});

/** Flux témoin C1 (OH13), recopié de `board.rs` (tests) : parité du décodage des codes 16 et 17 (DA-4). */
const C1_OPS = [1, 16, 3, 270, 810, 0, 0, 17, 1, 100, 50, 400, 300, 600, 1];
const C1_PAGES: BoardListPage[] = [
  { background: null, curtain: { top: 270, bottom: 810, left: null, right: null }, spotlight: { shape: "rect", x: 100, y: 50, w: 400, h: 300, shade: 0.6 }, objects: [] },
  { background: null, objects: [] },
];
/** C1 sans rideau ni projecteur : le document que l'export doit rendre à l'identique (#14). */
const C1_BARE: BoardListPage[] = C1_PAGES.map(({ curtain: _c, spotlight: _s, ...p }) => p);

describe("board-io : rideau et projecteur (OH13, DA-4)", () => {
  it("OH13 flux témoin C1 : decodeBoardList rend les pages attendues (parité avec board.rs)", () => {
    expect(decodeBoardList(C1_OPS, [])).toEqual(C1_PAGES);
  });

  it("OH13 flux invalides refusés (mêmes cas que board.rs)", () => {
    for (const ops of [
      [16, 0, 0, 0, 0, 0], // avant la première page
      [1, 16, 16, 0, 0, 0, 0], // masque > 15
      [1, 16, 0, 0, 0, 0, 0, 16, 0, 0, 0, 0, 0], // deux rideaux
      [1, 17, 0, 0, 0, 0, 10, 750], // w = 0
      [1, 17, 2, 0, 0, 10, 10, 750], // forme 2
      [1, 17, 0, 0, 0, 10, 10, 200], // ombre < 300
      [1, 17, 0, 0, 0, 10, 10, 750, 17, 0, 0, 0, 10, 10, 750], // deux projecteurs
    ]) {
      expect(() => decodeBoardList(ops, []), JSON.stringify(ops)).toThrow(/^liste de tableau invalide : /);
    }
  });

  it("OH13 posés sur leur page à l'import, sans étape d'annulation ; page nue sans rideau", async () => {
    const r = await buildBoardDocument(realCore, C1_PAGES, new Map(), deps());
    const [p1, p2] = r.doc.pageIds();
    expect(r.doc.page(p1!)?.curtain).toEqual(C1_PAGES[0]!.curtain);
    expect(r.doc.page(p1!)?.spotlight).toEqual(C1_PAGES[0]!.spotlight);
    expect(r.doc.page(p2!)?.curtain ?? null).toBeNull();
    expect(r.doc.page(p2!)?.spotlight ?? null).toBeNull();
    expect(r.warnings).toEqual([]);
    expect(r.doc.canUndo()).toBe(false);
  });

  it("OH13 (#14) : rideau et projecteur bien posés, l'export .iwb et .ubz rend le même flux que sans eux, ni 16 ni 17", async () => {
    const r = await buildBoardDocument(realCore, C1_PAGES, new Map(), deps());
    const bare = await buildBoardDocument(realCore, C1_BARE, new Map(), deps());
    // Sans cette garde, le test passerait aussi sur un import qui oublie le rideau.
    expect(r.doc.page(r.doc.pageIds()[0]!)?.curtain).toEqual(C1_PAGES[0]!.curtain);
    expect(r.doc.page(r.doc.pageIds()[0]!)?.spotlight).toEqual(C1_PAGES[0]!.spotlight);
    for (const format of ["iwb", "ubz"] as const) {
      const out = await boardListOf(r.doc, r.assets, format);
      const ref = await boardListOf(bare.doc, bare.assets, format);
      expect(Array.from(out.list.ops), format).toEqual(Array.from(ref.list.ops));
      expect(out.list.texts, format).toEqual(ref.list.texts);
      expect(out.warnings, format).toEqual(ref.warnings);
      expect(Array.from(out.list.ops), format).not.toContain(16);
      expect(Array.from(out.list.ops), format).not.toContain(17);
    }
  });
});

describe("OH68 T15 : image détourée enregistrée puis rouverte (coupe 2 de D34)", () => {
  /** RVBA d'un PNG d'`encodePng` (un seul IDAT, filtre 0 par ligne). */
  const rgbaOf = (png: Uint8Array, w: number, h: number): Uint8Array => {
    const raw = unzlibSync(png.subarray(41, png.length - 16));
    const out = new Uint8Array(w * h * 4);
    for (let y = 0; y < h; y++) {
      expect(raw[y * (4 * w + 1)]).toBe(0);
      out.set(raw.subarray(y * (4 * w + 1) + 1, (y + 1) * (4 * w + 1)), 4 * w * y);
    }
    return out;
  };
  it("pixels de l'asset gardés à l'octet, alpha 0 hors du contour, centre intact ; rouverte à la même taille", async () => {
    const n = 64;
    const ring = Array.from({ length: n }, (_, i) => [10 + 9 * Math.cos((2 * Math.PI * i) / n), 10 + 9 * Math.sin((2 * Math.PI * i) / n)]).flat();
    const im: PdfImage = { op: 0, order: 0, key: "img", matrix: [1, 0, 0, 1, 0, 0], pxw: 20, pxh: 20, channels: 3, data: new Uint8Array(20 * 20 * 3).fill(120), clip: [0] };
    const p: PdfPageObjects = { w: 1920, h: 1080, items: [], lines: [], blocks: [], paths: [], images: [im], clipPaths: [{ subpaths: [], rings: [ring], evenOdd: false, box: [1, 1, 18, 18] }], clips: 1, unsupported: {} };
    const r = pdfPageToBoard(p, 0);
    const [png] = await encodeBoardImages(r.pixels);
    const d = { ...deps(), decode: vi.fn(async (_b: Blob, _k: string) => ({ bitmap: { close() {} } as unknown as ImageBitmap, w: 20, h: 20 })) };
    const built = await buildBoardDocument(realCore, [r.page], new Map([[png!.path, new Blob([png!.bytes as BlobPart])]]), d);
    const saved = await boardListOf(built.doc, built.assets, "iwb");
    expect(saved.files).toHaveLength(1);
    expect(saved.files[0]!.bytes).toEqual(png!.bytes);
    const px = rgbaOf(saved.files[0]!.bytes, 20, 20);
    expect(px[3]).toBe(0);
    expect(px[4 * (19 * 20 + 19) + 3]).toBe(0);
    expect(Array.from(px.subarray(4 * (10 * 20 + 10), 4 * (10 * 20 + 10) + 4))).toEqual([120, 120, 120, 255]);
    const back = decodeBoardList(saved.list.ops, saved.list.texts);
    const reopened = await buildBoardDocument(realCore, back, new Map(saved.files.map((f) => [f.path, new Blob([f.bytes as BlobPart])])), d);
    const v = viewsOf(reopened.doc)[0]!;
    if (v.kind !== "image") throw new Error(v.kind);
    expect([v.image.w, v.image.h]).toEqual([20, 20]);
    const again = await boardListOf(reopened.doc, reopened.assets, "iwb");
    expect(again.files[0]!.bytes).toEqual(png!.bytes);
  });
});
