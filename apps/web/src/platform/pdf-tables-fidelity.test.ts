/**
 * OH67, T12 : garde de fidélité (D28) au pas retenu par la mesure S5. Le texte d'une case RoomBoard est posé à
 * TABLE_PADDING (8 unités) du bord, première ligne de base à 8 + CELL_TEXT_TOP × taille du haut ; LibreOffice pose le
 * sien à ses marges. Mesure sur la VM (docs/essais/oh67-tableaux-pdf.md) : tout l'écart de SSIM vient du texte des cases
 * (intérieur des cases remplacé par l'avant : SSIM de l'avant retrouvé ; traits, fonds et hors tableau : ±0,00004), et
 * ce décalage ne se corrige pas sans une marge par tableau dans le cœur. Le repli de D28 doit donc pouvoir rendre
 * douteux un tableau de LibreOffice, et son plancher doit descendre avec le seuil (sinon un petit texte décalé reste
 * converti et le pas (0 ; 0) ne redonne pas la sortie d'aujourd'hui).
 */
import { describe, expect, it } from "vitest";
import { PAGE_WIDTH } from "../core/api";
import { TABLE_PADDING } from "../engine/table-geom";
import type { PdfPageObjects } from "./pdf-objects";
import { CELL_TEXT_TOP, FIDELITY_MIN, findPdfTables, TABLE_FIDELITY } from "./pdf-tables";

/** Une grille de 2 × 2 cases tracée en traits d'axe, un mot par case ; `dx`, `dy` : écart (unités de page) du texte du
 *  PDF à la place où RoomBoard le poserait (bord gauche + marge, ligne de base à marge + CELL_TEXT_TOP × taille). Seuls
 *  les champs que lit `findPdfTables` sont donnés. */
function grid(pageW: number, pageH: number, sizePt: number, dx: number, dy: number): PdfPageObjects {
  const s = PAGE_WIDTH / pageW;
  const xs = [50, 200, 350];
  const ys = [100, 100 + 6 * sizePt, 100 + 12 * sizePt];
  const line = (x0: number, y0: number, x1: number, y1: number, order: number) => ({
    subpaths: [{ kind: "line", box: [x0, y0, x1 - x0, y1 - y0], points: [[x0, y0], [x1, y1]] }],
    fill: null,
    stroke: "#000000",
    width: 0.5,
    order,
  });
  const paths = [...ys.map((y, k) => line(xs[0]!, y, xs[2]!, y, k)), ...xs.map((x, k) => line(x, ys[0]!, x, ys[2]!, 3 + k))];
  const items = [];
  for (let r = 0; r < 2; r++)
    for (let c = 0; c < 2; c++) {
      const x = xs[c]! + (TABLE_PADDING + dx) / s;
      const baseline = ys[r]! + (TABLE_PADDING + CELL_TEXT_TOP * sizePt * s + dy) / s;
      items.push({ str: "Ab", x, y: baseline - CELL_TEXT_TOP * sizePt, w: sizePt, h: sizePt, baseline, size: sizePt, angle: 0, invisible: false });
    }
  return { w: pageW, h: pageH, paths, items, lines: items.map((_, k) => ({ items: [k] })), images: [] } as unknown as PdfPageObjects;
}

const A4: readonly [number, number] = [595.28, 841.89];
/** Diapo d'Impress (28 × 15,75 cm). */
const DIAPO: readonly [number, number] = [793.7, 446.46];
const cm = (v: number): number => (v / 2.54) * 72;

describe("garde de fidélité au pas retenu (T12, D28)", () => {
  it("un texte posé exactement où RoomBoard le pose garde son tableau", () => {
    expect(findPdfTables(grid(...A4, 11, 0, 0)).tables).toHaveLength(1);
  });

  it("le tableau de Writer revient en traits : marges de 0,1 cm, ligne de base à 0,1 cm + jambage haut (0,905 × taille)", () => {
    const s = PAGE_WIDTH / A4[0];
    const size = 11;
    const dx = cm(0.1) * s - TABLE_PADDING; // ≈ 1,1 unité
    const dy = (cm(0.1) + 0.905 * size) * s - (TABLE_PADDING + CELL_TEXT_TOP * size * s); // ≈ 6,3 unités
    expect(dy).toBeGreaterThan(6);
    expect(findPdfTables(grid(...A4, size, dx, dy)).tables).toHaveLength(0);
  });

  it("le tableau d'Impress revient en traits : marge gauche de 0,25 cm, texte de 18 pt", () => {
    const s = PAGE_WIDTH / DIAPO[0];
    const dx = cm(0.25) * s - TABLE_PADDING; // ≈ 9,2 unités, mesuré 9,4 sur diapo-tableau.pdf
    expect(findPdfTables(grid(...DIAPO, 18, dx, 0)).tables).toHaveLength(0);
  });

  it("le plancher descend avec le seuil : un texte de 6 pt décalé de 4 unités rend le tableau douteux", () => {
    // 6 pt sur A4 ≈ 19,4 unités : à l'ancien plancher (6), 4 unités passaient quel que soit TABLE_FIDELITY.
    expect(FIDELITY_MIN).toBeLessThan(4);
    expect(TABLE_FIDELITY * 6 * (PAGE_WIDTH / A4[0])).toBeLessThan(4);
    expect(findPdfTables(grid(...A4, 6, 0, 4)).tables).toHaveLength(0);
  });
});
