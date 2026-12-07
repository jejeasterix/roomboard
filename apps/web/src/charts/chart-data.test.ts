import { describe, expect, it } from "vitest";
import type { TableData } from "../core/api";
import { chartData, MAX_CATEGORIES } from "./chart-data";

/** Tableau de test : `grid[r][c]` = texte de la case ; fusions en option. */
function table(grid: readonly (readonly string[])[], merges: TableData["merges"] = []): TableData {
  const rows = grid.map((_, r) => ({ id: `r${r}`, height: 40 }));
  const cols = (grid[0] ?? []).map((_, c) => ({ id: `c${c}`, width: 100 }));
  const cells = grid.flatMap((line, r) => line.flatMap((text, c) => (text === "" ? [] : [{ row: `r${r}`, col: `c${c}`, text }])));
  return { color: "#000000", size: 16, rows, cols, cells, merges } as unknown as TableData;
}

describe("chartData (OK16, DA-4)", () => {
  it("noms en colonne, nombres à droite, titre lu en tête de la colonne des nombres", () => {
    const d = chartData(table([["Couleur", "Élèves"], ["Rouge", "5"], ["Bleu", "8"], ["Vert", "3"]]));
    expect(d).toEqual({ titre: "Élèves", noms: ["Rouge", "Bleu", "Vert"], valeurs: [5, 8, 3] });
  });
  it("noms en ligne, nombres dessous : le sens le plus riche en nombres gagne", () => {
    const d = chartData(table([["Couleur", "Rouge", "Bleu", "Vert"], ["Élèves", "5", "8", "3"]]));
    expect(d).toEqual({ titre: "Élèves", noms: ["Rouge", "Bleu", "Vert"], valeurs: [5, 8, 3] });
  });
  it("nombres à la française, signe moins et espaces", () => {
    const d = chartData(table([["Mois", "Solde"], ["Janvier", " 1 024,5 "], ["Février", "−12"], ["Mars", "0"]]));
    expect(d.valeurs).toEqual([1024.5, -12, 0]);
  });
  it("case vide ou texte : la catégorie est sautée ; pas de titre si l'en-tête est un nombre", () => {
    const d = chartData(table([["A", "1"], ["B", ""], ["C", "beaucoup"], ["D", "4"]]));
    expect(d).toEqual({ titre: "", noms: ["A", "D"], valeurs: [1, 4] });
  });
  it("nom vide : remplacé par son rang", () => {
    const d = chartData(table([["", "Nb"], ["", "2"], ["X", "3"]]));
    expect(d.noms).toEqual(["1", "X"]);
  });
  it("case fusionnée : lue par son ancre", () => {
    const t = table([["Jour", "Pluie"], ["Lundi", "4"], ["Mardi", ""]], [{ row: "r1", col: "c1", rows: 2, cols: 1 }] as unknown as TableData["merges"]);
    expect(chartData(t).valeurs).toEqual([4, 4]);
  });
  it("tableau sans nombre ou d'une seule colonne : aucune valeur", () => {
    expect(chartData(table([["a", "b"], ["c", "d"]])).valeurs).toEqual([]);
    expect(chartData(table([["Nom"], ["Lou"]])).valeurs).toEqual([]);
  });
  it("nombre trop grand (Infinity) : sauté comme un texte (relecture, constat 2)", () => {
    expect(chartData(table([["N", "V"], ["a", "1".padEnd(400, "0")], ["b", "2"]])).valeurs).toEqual([2]);
  });
  it(`${MAX_CATEGORIES} catégories au plus`, () => {
    const grid = [["N", "V"], ...Array.from({ length: 40 }, (_, i) => [`n${i}`, String(i)])];
    expect(chartData(table(grid)).valeurs).toHaveLength(MAX_CATEGORIES);
  });
});
