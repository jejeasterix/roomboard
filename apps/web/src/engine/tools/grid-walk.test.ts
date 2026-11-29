import { describe, expect, it } from "vitest";
import type { GridLevel, GridView } from "../../core/api";
import { areaOf, caseLabel, casesOf, closedLabel, FREE_STEP, latticeOf, perimeterOf, pushVertex, selfCrossing, step, walk, type Lattice, type Pt } from "./grid-walk";

const level = (kind: string, sx: number, sy = sx, o: Partial<GridLevel> = {}): GridLevel => ({
  kind, spacingX: sx, spacingY: sy, originX: 0, originY: 0, color: "#cccccc", line: "solid", lineWidth: 1, snap: true, visible: true, ...o,
});
const grid = (levels: GridLevel[], snap = true): GridView => ({ visible: true, snap, above: false, levels });
const ORTHO: Lattice = { kind: "nodes-ortho", sx: 40, sy: 40, stepY: 40 };
const S = 40;
const H = (S * Math.sqrt(3)) / 2;
const ISO: Lattice = { kind: "nodes-iso", s: S };
const ROWS: Lattice = { kind: "rows", oy: 0, period: 30, offsets: [0] };
const STAFF: Lattice = { kind: "rows", oy: 0, period: 100, offsets: [0, 10, 20, 30, 40] };
const closeTo = (a: readonly Pt[], b: readonly Pt[]): void => {
  expect(a).toHaveLength(b.length);
  a.forEach((p, i) => {
    expect(p[0]).toBeCloseTo(b[i]![0], 6);
    expect(p[1]).toBeCloseTo(b[i]![1], 6);
  });
};
const STAIRS: Pt[] = [[40, 40], [80, 40], [80, 80], [120, 80], [120, 120], [160, 120], [160, 160], [40, 160]];

describe("grid-walk : maille (D10)", () => {
  it("latticeOf : carreaux et points, Seyès à l'interligne, isométrique, lignes, portée", () => {
    expect(latticeOf(grid([level("squares", 40, 30)]))).toEqual({ kind: "nodes-ortho", sx: 40, sy: 30, stepY: 30 });
    expect(latticeOf(grid([level("dots", 20)]))).toEqual({ kind: "nodes-ortho", sx: 20, sy: 20, stepY: 20 });
    expect(latticeOf(grid([level("seyes", 32, 32)]))).toEqual({ kind: "nodes-ortho", sx: 32, sy: 32, stepY: 8 });
    expect(latticeOf(grid([level("isometric", 40)]))).toEqual({ kind: "nodes-iso", s: 40 });
    expect(latticeOf(grid([level("lines", 0, 30, { originY: 5 })]))).toEqual({ kind: "rows", oy: 5, period: 30, offsets: [0] });
    expect(latticeOf(grid([level("music", 0, 10)]))).toEqual({ kind: "rows", oy: 0, period: 100, offsets: [0, 10, 20, 30, 40] });
  });
  it("latticeOf : null sans grille, sans aimant, niveaux sans aimant ou inconnus ; le pas le plus fin l'emporte, le premier à égalité (H-9)", () => {
    expect(latticeOf(null)).toBeNull();
    expect(latticeOf(grid([level("squares", 40)], false))).toBeNull();
    expect(latticeOf(grid([level("squares", 40, 40, { snap: false })]))).toBeNull();
    expect(latticeOf(grid([level("hexagones", 40)]))).toBeNull();
    expect(latticeOf(grid([level("squares", 80), level("squares", 20)]))).toMatchObject({ sx: 20 });
    expect(latticeOf(grid([level("squares", 20), level("isometric", 20)]))).toMatchObject({ kind: "nodes-ortho" });
  });
});

describe("grid-walk : découpage et fusion (D11)", () => {
  it("walk : carreaux, coin sur un nœud ; direction en cours d'abord, sinon la jambe la plus longue", () => {
    expect(walk([0, 0], [120, 40], ORTHO, null)).toEqual([[120, 0], [120, 40]]);
    expect(walk([0, 0], [40, 120], ORTHO, null)).toEqual([[0, 120], [40, 120]]);
    expect(walk([0, 0], [40, 120], ORTHO, [1, 0])).toEqual([[40, 0], [40, 120]]);
    expect(walk([0, 0], [120, 0], ORTHO, [0, 1])).toEqual([[120, 0]]);
    expect(walk([0, 0], [0, 0], ORTHO, null)).toEqual([]);
  });
  it("walk : cible hors du réseau retenu : segment droit (H-9)", () => {
    expect(walk([0, 0], [60, 20], ORTHO, null)).toEqual([[60, 20]]);
  });
  it("walk : isométrique, b1 − b2 en une jambe ; b1 puis b2 ; jambes de sens opposés : la diagonale et le reste", () => {
    closeTo(walk([0, 0], [2 * H, -S], ISO, null), [[2 * H, -S]]);
    closeTo(walk([0, 0], [H, 1.5 * S], ISO, null), [[H, S / 2], [H, 1.5 * S]]);
    closeTo(walk([0, 0], [H, 1.5 * S], ISO, [0, 1]), [[0, S], [H, 1.5 * S]]);
    closeTo(walk([0, 0], [H, -2.5 * S], ISO, null), [[0, -2 * S], [H, -2.5 * S]]);
  });
  it("walk : lignes et portée : le long de la ligne, puis vertical à x constant (x libre)", () => {
    expect(walk([10, 0], [77, 0], ROWS, null)).toEqual([[77, 0]]);
    expect(walk([10, 0], [77, 30], ROWS, [1, 0])).toEqual([[77, 0], [77, 30]]);
  });
  it("pushVertex : un sommet au changement de direction ; aligné : le dernier remplacé ; retour en arrière : effacé ; doublon ignoré", () => {
    let pts: Pt[] = [[0, 0]];
    for (const p of [[40, 0], [80, 0], [120, 0]] as Pt[]) pts = pushVertex(pts, p);
    expect(pts).toEqual([[0, 0], [120, 0]]);
    pts = pushVertex(pts, [120, 40]);
    expect(pts).toEqual([[0, 0], [120, 0], [120, 40]]);
    expect(pushVertex(pts, [120, 40])).toHaveLength(3);
    pts = pushVertex(pts, [120, 0]);
    expect(pts).toEqual([[0, 0], [120, 0]]);
    pts = pushVertex(pts, [80, 0]);
    expect(pts).toEqual([[0, 0], [80, 0]]);
    expect(pushVertex(pts, [0, 0])).toEqual([[0, 0]]);
  });
});

describe("grid-walk : pas du curseur-nœud (D30)", () => {
  it("carreaux : sx en horizontal, stepY en vertical (Seyès : l'interligne) ; n pas", () => {
    expect(step([0, 0], "right", ORTHO, 1)).toEqual([40, 0]);
    expect(step([0, 0], "left", ORTHO, 5)).toEqual([-200, 0]);
    expect(step([0, 0], "down", { kind: "nodes-ortho", sx: 32, sy: 32, stepY: 8 }, 1)).toEqual([0, 8]);
  });
  it("sans grille : 10 unités, Maj : 50", () => {
    expect(step([3, 4], "up", null, 1)).toEqual([3, 4 - FREE_STEP]);
    expect(step([3, 4], "right", null, 5)).toEqual([53, 4]);
  });
  it("isométrique : ↑ ↓ suivent b2 ; ← → changent de colonne en zigzag autour de la rangée de départ", () => {
    expect(step([0, 0], "up", ISO, 1)).toEqual([0, -S]);
    const p1 = step([0, 0], "right", ISO, 1, 0);
    closeTo([p1], [[H, S / 2]]);
    closeTo([step(p1, "right", ISO, 1, 0)], [[2 * H, 0]]);
    closeTo([step([0, 0], "left", ISO, 3, 0)], [[-3 * H, S / 2]]);
  });
  it("lignes et portée : ↑ ↓ à la ligne voisine, jamais bloqués sur la dernière ligne d'une portée ; ← → de l'interligne", () => {
    expect(step([0, 40], "down", STAFF, 1)).toEqual([0, 100]);
    expect(step([0, 100], "up", STAFF, 1)).toEqual([0, 40]);
    expect(step([0, 10], "down", STAFF, 2)).toEqual([0, 30]);
    expect(step([0, 10], "right", STAFF, 1)).toEqual([10, 10]);
    expect(step([0, 30], "down", ROWS, 1)).toEqual([0, 60]);
  });
});

describe("grid-walk : cases, aire, périmètre (D25, D26)", () => {
  it("casesOf : carreaux (pas X ≠ Y), Seyès en grands carreaux, isométrique ; null sur lignes, portée, sans grille", () => {
    expect(casesOf([0, 0], [120, 0], ORTHO)).toBe(3);
    expect(casesOf([0, 0], [80, 60], { kind: "nodes-ortho", sx: 40, sy: 30, stepY: 30 })).toBeCloseTo(2 * Math.SQRT2, 9);
    expect(casesOf([0, 0], [0, 8], { kind: "nodes-ortho", sx: 32, sy: 32, stepY: 8 })).toBe(0.25);
    expect(casesOf([0, 0], [2 * H, -S], ISO)).toBeCloseTo(2, 9);
    expect(casesOf([0, 0], [10, 0], ROWS)).toBeNull();
    expect(casesOf([0, 0], [10, 0], null)).toBeNull();
  });
  it("caseLabel accepte cm : virgule, arrondi au centième, jamais de pluriel", () => {
    expect(caseLabel(3.5, "cm")).toBe("3,5 cm");
    expect(caseLabel(20, "cm")).toBe("20 cm");
    expect(caseLabel(0.5, "cm")).toBe("0,5 cm");
    expect(caseLabel(2, "case")).toBe("2 cases");
  });
  it("caseLabel : au centième, sans zéro final, virgule ; singulier sous 2", () => {
    expect(caseLabel(1, "case")).toBe("1 case");
    expect(caseLabel(3, "case")).toBe("3 cases");
    expect(caseLabel(0.25, "case")).toBe("0,25 case");
    expect(caseLabel(2 * Math.SQRT2, "case")).toBe("2,83 cases");
    expect(caseLabel(1.5, "case")).toBe("1,5 case");
    expect(caseLabel(2.999999, "case")).toBe("3 cases");
    expect(caseLabel(12, "triangle")).toBe("12 triangles");
  });
  it("S2 : escalier de trois marches : aire 6 cases, périmètre 12 cases", () => {
    expect(areaOf(STAIRS, ORTHO)).toBeCloseTo(6, 9);
    expect(perimeterOf(STAIRS, ORTHO)).toBeCloseTo(12, 9);
    expect(closedLabel(STAIRS, ORTHO)).toBe("Aire : 6 cases · Périmètre : 12 cases");
  });
  it("S6 : losange isométrique 2 × 2 (b2 et b1 − b2) : 8 triangles, périmètre 8 cases", () => {
    const R: Pt[] = [[4 * H, 160], [4 * H, 240], [6 * H, 200], [6 * H, 120]];
    expect(areaOf(R, ISO)).toBeCloseTo(8, 6);
    expect(closedLabel(R, ISO)).toBe("Aire : 8 triangles · Périmètre : 8 cases");
  });
  it("D26 : nœud papillon : aire tue, périmètre seul", () => {
    const BOW: Pt[] = [[40, 40], [120, 40], [40, 120], [120, 120]];
    expect(selfCrossing(BOW)).toBe(true);
    expect(selfCrossing(STAIRS)).toBe(false);
    expect(areaOf(BOW, ORTHO)).toBeNull();
    expect(closedLabel(BOW, ORTHO)).toBe("Périmètre : 9,66 cases");
  });
  it("D25 : lignes et portée, ou sans grille : aucune étiquette", () => {
    expect(closedLabel(STAIRS, ROWS)).toBeNull();
    expect(closedLabel(STAIRS, null)).toBeNull();
    expect(perimeterOf(STAIRS, null)).toBeNull();
  });
});
