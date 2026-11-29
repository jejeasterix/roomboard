import { readFileSync } from "node:fs";
import ts from "typescript";
import { describe, expect, it } from "vitest";
import * as boardFiles from "../app/board-files";
import * as boardIo from "../app/board-io";
import type { Matrix } from "../core/api";
import type * as ArchivePath from "./archive-path";
import {
  BOARD_BAD_LIST_PREFIX, BOARD_MAX_OBJECTS, BOARD_OBJECTS_MESSAGE, BOARD_OP, decodeBoardList, encodeBoardList, hexOf, MAX_GROUP_DEPTH, MAX_POINTS, MAX_SPANS, rgbOf, SKIPPED_LABEL,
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
    expect(BOARD_OBJECTS_MESSAGE).toBe("fichier de tableau trop gros (plus de 100 000 objets)");
    expect(SKIPPED_LABEL).toEqual(["objet illisible ignoré", "objets illisibles ignorés"]);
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
  [1, 10, 2],
  [1, 12, 1],
  [1, 7, 8, 12, 1],
  [1, ...RECT, 12, 1],
  [1, ...TEXT, 12, 1, 12, 2],
  [1, ...TEXT, 12, 0],
  [1, ...TEXT, 12, 3],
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
