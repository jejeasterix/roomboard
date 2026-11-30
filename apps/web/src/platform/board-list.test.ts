import { readFileSync } from "node:fs";
import ts from "typescript";
import { describe, expect, it } from "vitest";
import * as boardFiles from "../app/board-files";
import * as boardIo from "../app/board-io";
import type { Gradient, Matrix } from "../core/api";
import { LINE_HEIGHT_MAX, LINE_HEIGHT_MIN, LINE_HEIGHT_NEUTRAL, SPACE_MAX } from "../core/look";
import type * as ArchivePath from "./archive-path";
import {
  BOARD_BAD_LIST_PREFIX, BOARD_GRADIENT_OP, BOARD_MAX_OBJECTS, BOARD_OBJECTS_MESSAGE, BOARD_OP, decodeBoardList, encodeBoardList, hexOf, MAX_GROUP_DEPTH, MAX_POINTS, MAX_SPANS, rgbOf, SKIPPED_LABEL, SPACING_MILLI,
  type BoardListData, type BoardListPage, type BoardObject,
} from "./board-list";
import * as boardReader from "./board-reader";
import type * as Rbpack from "./rbpack";
import type * as ZipRead from "./zip-read";
import { BOARD_TABLE_OP, type BoardTableMerge } from "./board-list";
import type { GridMerge } from "./html-table";

/** Vrai seulement si A et B sont le même type (contrôlé par `tsc --noEmit`). */
type Same<A, B> = [A] extends [B] ? ([B] extends [A] ? true : false) : false;

const pages: BoardListPage[] = [
  {
    background: "#ffffff",
    objects: [
      { kind: "shape", shape: "ellipse", m: [1, 0, 0, 1, 10, 20], x0: 0, y0: 0, x1: 50, y1: 40, color: "#ff0000", width: 2, fill: "#00ff00" },
      { kind: "stroke", m: [1, 0, 0, 1, 0, 0], color: "#000000", width: 3, points: [0, 0, 0.5, 10, 10, 0.5] },
      {
        kind: "group",
        children: [
          { kind: "text", m: [1, 0, 0, 1, 0, 0], x: 5, y: 6, boxWidth: 100, boxHeight: 20, size: 16, color: "#123456", spans: [{ text: "Bonjour", attrs: { bold: true, color: "#abcdef", size: 18, font: "Arial" } }, { text: "monde", attrs: {} }] },
          { kind: "image", m: [1, 0, 0, 1, 0, 0], x: 0, y: 0, w: 64, h: 32, path: "images/a.png" },
        ],
      },
    ],
  },
  { background: null, objects: [] },
];

describe("board-list (OF13, D6)", () => {
  it("aller-retour encode → decode identique", () => {
    const list = encodeBoardList(pages);
    expect(decodeBoardList(list.ops, list.texts)).toEqual(pages);
  });

  it("textes internés à leur première apparition", () => {
    expect(encodeBoardList(pages).texts).toEqual(["Bonjour", "Arial", "monde", "images/a.png"]);
  });

  it("budget d'objets : les feuilles comptent, BOARD_OBJECTS_MESSAGE dès la première de trop", () => {
    const list = encodeBoardList(pages);
    expect(() => decodeBoardList(list.ops, list.texts, 3)).toThrow(BOARD_OBJECTS_MESSAGE);
    expect(decodeBoardList(list.ops, list.texts, 4)).toHaveLength(2);
  });

  it("flux coupé : liste de tableau invalide", () => {
    expect(() => decodeBoardList([BOARD_OP.page, BOARD_OP.shape], [])).toThrow(BOARD_BAD_LIST_PREFIX);
  });

  it("bornes et libellés à l'identique", () => {
    expect([BOARD_MAX_OBJECTS, MAX_GROUP_DEPTH, MAX_POINTS, MAX_SPANS]).toEqual([100_000, 256, 1_000_000, 10_000]);
    expect(BOARD_OBJECTS_MESSAGE).toBe("fichier de tableau trop gros (plus de 100 000 éléments)");
    expect(SKIPPED_LABEL).toEqual(["élément illisible ignoré", "éléments illisibles ignorés"]);
    expect([hexOf(1, 2, 255), rgbOf("#0102ff"), rgbOf("rouge")]).toEqual(["#0102ff", [1, 2, 255], [0, 0, 0]]);
  });

  it("mêmes valeurs réexportées par board-io, board-files et board-reader (H3)", () => {
    expect(boardIo.encodeBoardList).toBe(encodeBoardList);
    expect(boardIo.decodeBoardList).toBe(decodeBoardList);
    expect(boardIo.hexOf).toBe(hexOf);
    expect(boardIo.rgbOf).toBe(rgbOf);
    expect([boardIo.BOARD_OP, boardIo.MAX_GROUP_DEPTH, boardIo.MAX_POINTS, boardIo.MAX_SPANS, boardIo.BOARD_BAD_LIST_PREFIX]).toEqual([BOARD_OP, MAX_GROUP_DEPTH, MAX_POINTS, MAX_SPANS, BOARD_BAD_LIST_PREFIX]);
    expect(boardFiles.SKIPPED_LABEL).toBe(SKIPPED_LABEL);
    expect([boardFiles.BOARD_MAX_OBJECTS, boardFiles.BOARD_OBJECTS_MESSAGE, boardReader.BOARD_OBJECTS_MESSAGE]).toEqual([BOARD_MAX_OBJECTS, BOARD_OBJECTS_MESSAGE, BOARD_OBJECTS_MESSAGE]);
    const same: [
      Same<boardIo.BoardObject, BoardObject>,
      Same<boardIo.BoardListPage, BoardListPage>,
      Same<boardIo.BoardListData, BoardListData>,
      Same<ZipRead.ZipFile, ArchivePath.ZipFile>,
      Same<Rbpack.ZipFile, ArchivePath.ZipFile>,
    ] = [true, true, true, true, true];
    expect(same.every(Boolean)).toBe(true);
  });

  it("feuille : n'importe que des types de core/api", () => {
    const imports = ts.preProcessFile(readFileSync(new URL("./board-list.ts", import.meta.url), "utf8"), true, true).importedFiles.map((f) => f.fileName);
    expect(imports).toEqual(["../core/api"]);
  });
});

/** Flux témoin W2 et grammaire DA1 (OG89), recopiés de `crates/roomboard-formats/src/board.rs` (fixtures) : parité. */
const ID: Matrix = [1, 0, 0, 1, 0, 0];
const W2_OPS = [
  1, 10, 1,
  11, 1, 0, 0, 1, 0, 0, 0, 0, 0, 1, 1, 255, 0, 0, 3, 0, 0, 100, 0, 50, 80,
  3, 4, 1, 0, 0, 1, 0, 0, 10, 10, 110, 60, 0, 0, 255, 2, 0, 0, 0, 0,
  5, 1, 0, 0, 1, 0, 0, 0, 100, 200, 40, 24, 0, 0, 0, 1, 0, 0, 0, -1, -1, -1, -1, 12, 1,
  5, 1, 0, 0, 1, 0, 0, 0, 200, 200, 40, 24, 0, 0, 0, 1, 1, 0, 0, -1, -1, -1, -1, 12, 2,
  1,
];
const W2_TEXTS = ["Titre", "Droite"];
const W2_PAGES: BoardListPage[] = [
  {
    background: null,
    portrait: true,
    objects: [
      { kind: "polygon", m: ID, color: "#000000", width: 1, fill: "#ff0000", points: [0, 0, 100, 0, 50, 80] },
      { kind: "shape", shape: "rect", round: true, m: ID, x0: 10, y0: 10, x1: 110, y1: 60, color: "#0000ff", width: 2, fill: null },
      { kind: "text", m: ID, x: 0, y: 100, boxWidth: 200, boxHeight: 40, size: 24, color: "#000000", spans: [{ text: "Titre", attrs: {} }], align: "center" },
      { kind: "text", m: ID, x: 0, y: 200, boxWidth: 200, boxHeight: 40, size: 24, color: "#000000", spans: [{ text: "Droite", attrs: {} }], align: "right" },
    ],
  },
  { background: null, objects: [] },
];
const TEXT = [5, 1, 0, 0, 1, 0, 0, 0, 0, 10, 10, 16, 0, 0, 0, 1, 0, 0, 0, -1, -1, -1, -1];
const TEXT0 = [5, 1, 0, 0, 1, 0, 0, 0, 0, 10, 10, 16, 0, 0, 0, 0];
const RECT = [3, 0, 1, 0, 0, 1, 0, 0, 0, 0, 10, 10, 0, 0, 0, 1, 0, 0, 0, 0];
const POLY_HEAD = [11, 1, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0];
const SHAPE5 = RECT.map((v, i) => (i === 1 ? 5 : v));
const W2_ACCEPTED = [W2_OPS, [1, 10, 1, 2, 0, 0, 0], [1, ...TEXT0, 12, 1]];
const W2_REFUSED = [
  [10, 1],
  [1, 2, 0, 0, 0, 10, 1],
  [1, ...RECT, 10, 1],
  [1, 10, 1, 10, 1],
  [1, 10, 0],
  [1, 10, 3],
  [1, 12, 1],
  [1, 7, 8, 12, 1],
  [1, ...RECT, 12, 1],
  [1, ...TEXT, 12, 1, 12, 2],
  [1, ...TEXT, 12, 0],
  [1, ...SHAPE5],
  [1, ...POLY_HEAD, 0],
  [1, ...POLY_HEAD, 1, 0, 0],
  [1, ...POLY_HEAD, 2, 0, 0, 10, 0],
  [1, ...POLY_HEAD, 1_000_001],
];

describe("board-list : OG89 (DA1)", () => {
  it("OG89 : flux témoin W2 : decodeBoardList rend les pages attendues (parité avec board.rs)", () => {
    expect(decodeBoardList(W2_OPS, W2_TEXTS)).toEqual(W2_PAGES);
  });
  it("OG89 : flux témoin W2 : encodeBoardList(W2) rend les mêmes nombres et les mêmes textes", () => {
    const l = encodeBoardList(W2_PAGES);
    expect(Array.from(l.ops)).toEqual(W2_OPS);
    expect(l.texts).toEqual(W2_TEXTS);
  });
  it("OG89 : grammaire DA1 : mêmes flux acceptés et fautifs que board.rs", () => {
    for (const ops of W2_ACCEPTED) expect(() => decodeBoardList(ops, W2_TEXTS), JSON.stringify(ops)).not.toThrow();
    for (const ops of W2_REFUSED) expect(() => decodeBoardList(ops, W2_TEXTS), JSON.stringify(ops)).toThrow(/^liste de tableau invalide : /);
    expect(decodeBoardList([1, 10, 1, 2, 0, 0, 0], [])).toEqual([{ background: "#000000", portrait: true, objects: [] }]);
    // OH72 : `10, 2` = page 4:3, réécrite aux mêmes nombres (`four_three_page_round_trips` de board.rs).
    expect(decodeBoardList([1, 10, 2, 2, 0, 0, 0], [])).toStrictEqual([{ background: "#000000", fourThree: true, objects: [] }]);
    expect(Array.from(encodeBoardList([{ background: null, fourThree: true, objects: [] }]).ops)).toEqual([1, 10, 2]);
    expect(decodeBoardList([1, ...TEXT0, 12, 1], [])[0]!.objects[0]).toMatchObject({ kind: "text", spans: [], align: "center" });
  });
  it("OG89 : objets neutres : aucun champ neuf décodé, aucun code neuf écrit", () => {
    const back = decodeBoardList(encodeBoardList(pages).ops, encodeBoardList(pages).texts);
    // Strict : une clé neuve posée à `undefined` (`align`, `round`, `portrait`) est une faute (D5), `toEqual` l'ignorerait.
    expect(back).toStrictEqual(pages);
    expect(back.some((p) => "portrait" in p)).toBe(false);
    expect(Array.from(encodeBoardList([{ background: null, objects: [] }]).ops)).toEqual([1]);
    expect(Array.from(encodeBoardList([{ background: null, objects: [{ kind: "shape", shape: "ellipse", round: true, m: ID, x0: 0, y0: 0, x1: 1, y1: 1, color: "#000000", width: 1, fill: null }] }]).ops)[2]).toBe(1);
  });
});

describe("board-list : tableau (OH67, D17, D31, D32, DA2)", () => {
  // Valeurs exactes en f32 : le flux passe par un Float32Array.
  const TABLE: BoardObject = {
    kind: "table", m: [1, 0, 0, 1, 225.5, 376.25], cols: [376.5, 345], rows: [75.25, 75.25], color: "#1f3864", width: 2.25, size: 37.5,
    merges: [{ row: 0, col: 0, rows: 1, cols: 2 }],
    cells: [
      { row: 0, col: 0, spans: [{ text: "Gaz\n", attrs: { bold: true, color: "#000000", size: 37.5, font: "Helvetica" } }, { text: "froid", attrs: { italic: true, underline: true } }], fill: "#d9e2f3", ha: "center", va: "middle" },
      { row: 1, col: 0, spans: [{ text: "8", attrs: {} }], fill: null },
      { row: 1, col: 1, spans: [], fill: null, ha: "right", va: "bottom" },
    ],
  };
  const flow = (): BoardListData => encodeBoardList([{ background: null, objects: [TABLE] }]);
  it("OH67 : aller-retour encode → decode identique (fusion, fond, ha, va, segments à drapeaux, taille, couleur, police)", () => {
    const pages: BoardListPage[] = [{ background: null, portrait: true, objects: [TABLE] }];
    const d = encodeBoardList(pages);
    // Strict : une case sans `ha` ni `va` ne doit pas revenir avec ces clés à `undefined` (règle D5 d'OG89).
    expect(decodeBoardList(d.ops, d.texts)).toStrictEqual(pages);
  });
  it("OH67 : code 15 en tête de l'objet ; texte d'un segment interné avant sa police", () => {
    const d = flow();
    expect(BOARD_TABLE_OP).toBe(15);
    // D32 : le code 15 vit hors de `BOARD_OP`, table miroir de `board.rs` (que la PR 120 réécrit) ; Rust ne le lit jamais.
    expect(Object.values(BOARD_OP)).not.toContain(BOARD_TABLE_OP);
    expect(Array.from(d.ops.slice(0, 2))).toEqual([BOARD_OP.page, BOARD_TABLE_OP]);
    expect(d.texts).toEqual(["Gaz\n", "Helvetica", "froid", "8"]);
  });
  it("OH67 T13 : marge du tableau en fin d'objet (aMarge, gauche, haut) ; absente : un 0 ; hors de 0 à 64 : refusée", () => {
    const withInset: BoardObject = { ...TABLE, inset: { left: 9.5, top: 16.25 } } as BoardObject;
    const pages: BoardListPage[] = [{ background: null, objects: [withInset] }];
    const d = encodeBoardList(pages);
    expect(decodeBoardList(d.ops, d.texts)).toStrictEqual(pages);
    expect(Array.from(d.ops.slice(-3))).toEqual([1, 9.5, 16.25]);
    const plain = flow();
    expect(plain.ops[plain.ops.length - 1]).toBe(0);
    expect(decodeBoardList(plain.ops, plain.texts)[0]!.objects[0]).not.toHaveProperty("inset");
    for (const v of [-0.5, 64.5]) {
      const bad = Float32Array.from(d.ops);
      bad[bad.length - 1] = v;
      expect(() => decodeBoardList(bad, d.texts)).toThrow(/marge de tableau/);
    }
  });
  it("OH67 : un tableau compte une feuille dans le budget d'objets", () => {
    const d = encodeBoardList([{ background: null, objects: [TABLE, TABLE] }]);
    expect(() => decodeBoardList(d.ops, d.texts, 1)).toThrow(BOARD_OBJECTS_MESSAGE);
    expect(decodeBoardList(d.ops, d.texts, 2)[0]!.objects).toHaveLength(2);
  });
  it("OH67 : flux fautifs refusés : sans colonne, fusion hors du tableau ou vide, case hors du tableau, ha hors de 0 à 2 ; code 14 inconnu", () => {
    const d = flow();
    // [0] page, [1] 15, [2-7] m, [8-10] trait, [11] épaisseur, [12] taille, [13] nc, [14-15] largeurs, [16] nr,
    // [17-18] hauteurs, [19] nf, [20-23] fusion, [24] nk, [25] ligne, [26] colonne, [27] ha, [28] va de la case 0.
    const at = (k: number, v: number): number[] => {
      const o = Array.from(d.ops);
      o[k] = v;
      return o;
    };
    for (const [k, v] of [[13, 0], [20, 2], [22, 0], [23, 3], [25, 2], [26, 2], [27, 3]] as const) expect(() => decodeBoardList(at(k, v), d.texts), `ops[${k}] = ${v}`).toThrow(BOARD_BAD_LIST_PREFIX);
    // `[13, 0]` échoue plus loin (largeur lue comme nr) : ces flux atteignent la garde « sans ligne ou sans colonne » elle-même
    // (nc = 0 puis nr = 0 ; nc = 1, largeur 5, puis nr = 0).
    for (const ops of [[1, 15, 1, 0, 0, 1, 0, 0, 0, 0, 0, 1, 10, 0, 0, 0, 0], [1, 15, 1, 0, 0, 1, 0, 0, 0, 0, 0, 1, 10, 1, 5, 0, 0, 0]]) expect(() => decodeBoardList(ops, []), JSON.stringify(ops)).toThrow(`${BOARD_BAD_LIST_PREFIX}tableau sans ligne ou sans colonne à 2`);
    expect(() => decodeBoardList([1, 14], [])).toThrow(`${BOARD_BAD_LIST_PREFIX}code inconnu 14 à 1`);
  });
  it("OH67 : BoardTableMerge a la forme de GridMerge (html-table.ts:17)", () => {
    const same: Same<BoardTableMerge, GridMerge> = true;
    expect(same).toBe(true);
  });
});

/** Flux témoin W3 et grammaire DA5 (OG91), recopiés de `crates/roomboard-formats/src/board.rs` (fixtures) : justifié,
 *  interligne et espaces en millièmes entiers (D23). */
const W3_OPS = [
  1,
  5, 1, 0, 0, 1, 0, 0, 0, 100, 200, 40, 24, 0, 0, 0, 1, 0, 0, 0, -1, -1, -1, -1, 12, 3, 14, 1200, 0, 500,
  5, 1, 0, 0, 1, 0, 0, 0, 200, 200, 40, 24, 0, 0, 0, 1, 1, 0, 0, -1, -1, -1, -1, 12, 1, 14, 1250, 1000, 0,
];
const W3_PAGES: BoardListPage[] = [
  {
    background: null,
    objects: [
      { kind: "text", m: ID, x: 0, y: 100, boxWidth: 200, boxHeight: 40, size: 24, color: "#000000", spans: [{ text: "Titre", attrs: {} }], align: "justify", lineHeight: 1.2, spaceAfter: 0.5 },
      { kind: "text", m: ID, x: 0, y: 200, boxWidth: 200, boxHeight: 40, size: 24, color: "#000000", spans: [{ text: "Droite", attrs: {} }], align: "center", spaceBefore: 1 },
    ],
  },
];
const W3_ACCEPTED = [
  W3_OPS,
  [1, ...TEXT, 12, 3],
  [1, ...TEXT, 14, 1250, 0, 0],
  [1, ...TEXT0, 14, 9000, 20000, 0],
  [1, ...TEXT, 12, 2, 14, 500, 10000, 1],
];
const W3_REFUSED = [
  [1, ...TEXT, 12, 4],
  [1, ...TEXT, 14, 1.5, 0, 0],
  [1, ...TEXT, 14, 1250, 0],
  [1, ...TEXT, 14, -1, 0, 0],
  [1, 14, 1250, 0, 0],
  [1, ...TEXT, 14, 1250, 0, 0, 12, 1],
  [1, ...TEXT, 14, 1250, 0, 0, 14, 1250, 0, 0],
  [1, ...RECT, 14, 1250, 0, 0],
];
const SPACING_KEYS = ["lineHeight", "spaceBefore", "spaceAfter"] as const;
const plainText = (extra: Partial<Extract<BoardObject, { kind: "text" }>> = {}): BoardObject => ({ kind: "text", m: ID, x: 0, y: 0, boxWidth: 10, boxHeight: 10, size: 16, color: "#000000", spans: [{ text: "Titre", attrs: {} }], ...extra });

describe("board-list : OG91 (DA5)", () => {
  it("OG91 témoin W3 à parité : décodage, codage aux mêmes nombres et textes, aller-retour par Float32Array exact", () => {
    expect(decodeBoardList(W3_OPS, W2_TEXTS)).toStrictEqual(W3_PAGES);
    const l = encodeBoardList(W3_PAGES);
    expect(Array.from(l.ops)).toEqual(W3_OPS);
    expect(l.texts).toEqual(W2_TEXTS);
    // D23 : un `f32` brut relirait 1,2 en 1,2000000476837158 ; en millièmes entiers, 1,2 reste 1,2 (S5).
    expect(decodeBoardList(l.ops, l.texts)).toStrictEqual(W3_PAGES);
  });
  it("OG91 grammaire : mêmes flux acceptés et fautifs que board.rs, bornes du domaine gardées", () => {
    for (const ops of W3_ACCEPTED) expect(() => decodeBoardList(ops, W2_TEXTS), JSON.stringify(ops)).not.toThrow();
    for (const ops of W3_REFUSED) expect(() => decodeBoardList(ops, W2_TEXTS), JSON.stringify(ops)).toThrow(/^liste de tableau invalide : /);
    expect(decodeBoardList([1, ...TEXT, 12, 2, 14, 500, 10000, 1], W2_TEXTS)[0]!.objects[0]).toMatchObject({ align: "right", lineHeight: 0.5, spaceBefore: 10, spaceAfter: 0.001 });
    const j = decodeBoardList([1, ...TEXT, 12, 3], W2_TEXTS)[0]!.objects[0]!;
    expect(j).toMatchObject({ align: "justify" });
    for (const k of SPACING_KEYS) expect(k in j, k).toBe(false);
  });
  it("OG91 hors domaine omis : le texte reste, aucune clé d'espacement (Review Focus 3)", () => {
    for (const tail of [[14, 9000, 20000, 0], [14, 499, 0, 10001], [14, 4001, 0, 0]]) {
      const objects = decodeBoardList([1, ...TEXT0, ...tail], W2_TEXTS)[0]!.objects;
      expect(objects, JSON.stringify(tail)).toHaveLength(1);
      expect(objects[0]).toMatchObject({ kind: "text" });
      for (const k of SPACING_KEYS) expect(k in objects[0]!, `${k} ${JSON.stringify(tail)}`).toBe(false);
    }
    const neutral = decodeBoardList([1, ...TEXT, 14, 1250, 0, 0], W2_TEXTS);
    for (const k of SPACING_KEYS) expect(k in neutral[0]!.objects[0]!, k).toBe(false);
    expect(Array.from(encodeBoardList(neutral).ops)).toEqual([1, ...TEXT]);
  });
  it("OG91 écriture à parité avec board.rs : neutres explicites et hors domaine jamais écrits (relecture)", () => {
    const enc = (o: Parameters<typeof plainText>[0]): number[] => Array.from(encodeBoardList([{ background: null, objects: [plainText(o)] }]).ops);
    expect(enc({ lineHeight: 1.25, spaceBefore: 0, spaceAfter: 0 })).toEqual([1, ...TEXT]);
    expect(enc({ lineHeight: 9, spaceBefore: -0.5, spaceAfter: 11 })).toEqual([1, ...TEXT]);
    expect(enc({ lineHeight: 9, spaceAfter: 0.5 })).toEqual([1, ...TEXT, 14, 1250, 0, 500]);
    const page = encodeBoardList([{ background: null, objects: [plainText({ spaceBefore: -0.5, lineHeight: 2 })] }]);
    expect(() => decodeBoardList(page.ops, page.texts)).not.toThrow();
  });
  it("OG91 neutre jamais écrit : texte sans les trois champs → aucun suffixe 14 ; un seul champ → interligne neutre 1250", () => {
    expect(Array.from(encodeBoardList([{ background: null, objects: [plainText()] }]).ops)).toEqual([1, ...TEXT]);
    expect(Array.from(encodeBoardList([{ background: null, objects: [plainText({ align: "justify" })] }]).ops)).toEqual([1, ...TEXT, 12, 3]);
    expect(Array.from(encodeBoardList([{ background: null, objects: [plainText({ spaceAfter: 0.5 })] }]).ops)).toEqual([1, ...TEXT, 14, 1250, 0, 500]);
  });
  it("OG91 bornes recopiées : SPACING_MILLI = bornes de core/look × 1000, code 14", () => {
    expect(BOARD_OP.spacing).toBe(14);
    expect(SPACING_MILLI).toEqual({ lineMin: LINE_HEIGHT_MIN * 1000, lineMax: LINE_HEIGHT_MAX * 1000, lineNeutral: LINE_HEIGHT_NEUTRAL * 1000, spaceMax: SPACE_MAX * 1000 });
  });
});

describe("board-list : OH68 (D26, code du dégradé)", () => {
  const G = (n = 2, kind: "linear" | "radial" = "linear"): Gradient => ({
    kind, m: [2, 0, 0, 3, 5, 7], x0: 0.25, y0: 0.5, r0: 0, x1: 1.5, y1: 0.75, r1: 0.5,
    stops: Array.from({ length: n }, (_, i) => ({ offset: i / (n - 1), color: hexOf(i * 7 % 256, 255 - i, 10) })),
  });
  const f32 = (g: Gradient): Gradient => ({ ...g, m: g.m.map(Math.fround) as unknown as Matrix, x0: Math.fround(g.x0), y0: Math.fround(g.y0), r0: Math.fround(g.r0), x1: Math.fround(g.x1), y1: Math.fround(g.y1), r1: Math.fround(g.r1), stops: g.stops.map((s) => ({ ...s, offset: Math.fround(s.offset) })) });
  const shape = (gradient?: Gradient): BoardObject => ({ kind: "shape", shape: "rect", m: [1, 0, 0, 1, 0, 0], x0: 0, y0: 0, x1: 10, y1: 20, color: "#112233", width: 2, fill: "#445566", ...(gradient ? { gradient } : {}) });
  const poly = (gradient?: Gradient): BoardObject => ({ kind: "polygon", m: [1, 0, 0, 1, 0, 0], color: "#112233", width: 2, fill: "#445566", points: [0, 0, 10, 0, 5, 8], ...(gradient ? { gradient } : {}) });
  const page = (objects: BoardObject[]): BoardListPage[] => [{ background: null, objects }];

  it("OH68 code du dégradé distinct des codes 16 et 17 d'OH13 : rideau, projecteur et forme à dégradé dans la même page", () => {
    expect(BOARD_GRADIENT_OP).not.toBe(BOARD_OP.curtain);
    expect(BOARD_GRADIENT_OP).not.toBe(BOARD_OP.spotlight);
    expect(BOARD_GRADIENT_OP).not.toBe(BOARD_TABLE_OP);
    const pages: BoardListPage[] = [{ background: null, curtain: { top: 270, bottom: 810, left: null, right: null }, spotlight: { shape: "rect", x: 100, y: 50, w: 400, h: 300, shade: 0.6 }, objects: [shape(G(2))] }];
    // L'export n'écrit jamais le rideau ni le projecteur (OH13) : flux page + 16 + 17 (témoin C1) + forme à dégradé, à la main.
    const data = encodeBoardList([{ background: null, objects: [shape(G(2))] }]);
    expect(data.ops[0]).toBe(BOARD_OP.page);
    const ops = [BOARD_OP.page, 16, 3, 270, 810, 0, 0, 17, 1, 100, 50, 400, 300, 600, ...Array.from(data.ops).slice(1)];
    expect(decodeBoardList(ops, data.texts)).toEqual([{ ...pages[0], objects: [shape(f32(G(2)))] }]);
  });

  it("code du dégradé : forme et polygone à dégradé : aller-retour exact (f32)", () => {
    const g = G(3, "radial");
    const data = encodeBoardList(page([shape(g), poly(G(2))]));
    expect(data.ops).toContain(BOARD_GRADIENT_OP);
    const back = decodeBoardList(data.ops, data.texts);
    const [a, b] = back[0]!.objects as Extract<BoardObject, { kind: "shape" | "polygon" }>[];
    expect(a!.gradient).toEqual(f32(g));
    expect(b!.gradient).toEqual(f32(G(2)));
    expect(encodeBoardList(back).ops).toEqual(data.ops);
  });

  it("code du dégradé : n = 1 ou 33 : « liste de tableau invalide »", () => {
    for (const n of [1, 33]) {
      const ops = [...encodeBoardList(page([shape(G(2))])).ops];
      const at = ops.indexOf(BOARD_GRADIENT_OP);
      const head = ops.slice(0, at + 15);
      const stops = Array.from({ length: n }, (_, i) => [i / n, 1, 2, 3]).flat();
      head[at + 14] = n;
      expect(() => decodeBoardList([...head, ...stops], [])).toThrow(BOARD_BAD_LIST_PREFIX);
    }
  });

  it("code du dégradé : flux sans suffixe inchangé (octets identiques à avant)", () => {
    const data = encodeBoardList(page([shape(), poly()]));
    expect(data.ops).not.toContain(BOARD_GRADIENT_OP);
    expect(Array.from(data.ops)).toEqual([1, 3, 0, 1, 0, 0, 1, 0, 0, 0, 0, 10, 20, 17, 34, 51, 2, 1, 68, 85, 102, 11, 1, 0, 0, 1, 0, 0, 17, 34, 51, 2, 1, 68, 85, 102, 3, 0, 0, 10, 0, 5, 8]);
    expect(decodeBoardList(data.ops, data.texts)[0]!.objects).toEqual([shape(), poly()]);
  });
});
