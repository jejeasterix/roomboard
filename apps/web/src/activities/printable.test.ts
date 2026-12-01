import { describe, expect, it } from "vitest";
import { CARTES, CATALOG, QUIZ, VRAI_FAUX, type Catalog } from "./catalog";
import { newActivity, withRows, type Activity } from "./activity-file";
import { MIN_FONT, TWO_COLUMNS_FROM, fitText, orderedChoices, vueImprimable, type Trace } from "./printable";
import type { Row } from "../web/web-file";

const CAT: Catalog = { models: [QUIZ, VRAI_FAUX, CARTES], upgrades: {} };
const quiz = (rows: Row[]): Activity => withRows(newActivity("quiz", CAT), rows);
const qrow = (n: number): Row => ({ question: `Question ${n}`, bonne: `A${n}`, mauvaise1: `B${n}`, mauvaise2: `C${n}`, mauvaise3: "" });
const rows = (n: number): Row[] => Array.from({ length: n }, (_, i) => qrow(i + 1));
const texts = (t: Trace[]): string[] => t.flatMap((x) => (x.k === "texte" ? [x.texte] : []));

describe("vue imprimable (T5)", () => {
  it("la bonne réponse n'est jamais en première place", () => {
    for (const [bonne, mauvaises] of [["A", ["B", "C"]], ["1", ["2", "10", "3"]], ["a", ["b"]], ["Alpha", ["beta", "Zèbre", "alpha2"]]] as const) {
      const c = orderedChoices(bonne, [...mauvaises]);
      expect(c[0]).not.toBe(bonne);
      expect(c.slice().sort()).toEqual([bonne, ...mauvaises].sort());
    }
    // par la vue : toutes les lignes d'un Quiz forgé
    const v = vueImprimable(quiz(rows(12)), 960, 600, CAT);
    const t = texts(v.traces);
    for (let n = 1; n <= 12; n++) {
      const i = t.indexOf(`Question ${n}`);
      expect(t[i + 1]).not.toBe(`A${n}`);
      expect(t).toContain(`A${n}`);
    }
  });
  it("choix triés (numérique, français)", () => {
    expect(orderedChoices("2", ["10", "1", "3"])).toEqual(["1", "2", "3", "10"].slice().sort((a, b) => a.localeCompare(b, "fr", { numeric: true })).map((x) => x));
  });
  it("fitText coupe avec « … »", () => {
    expect(fitText("abcdefghij", 36, 12)).toBe("abcd…");
    expect(fitText("abc", 36, 12)).toBe("abc");
  });
  it("7 questions : deux colonnes ; 6 : une seule", () => {
    const xs = (a: Activity): number[] => [...new Set(vueImprimable(a, 960, 600, CAT).traces.filter((t) => t.k === "texte" && t.texte.startsWith("Question")).map((t) => (t as { x: number }).x))];
    expect(TWO_COLUMNS_FROM).toBe(7);
    expect(xs(quiz(rows(6)))).toHaveLength(1);
    expect(xs(quiz(rows(7)))).toHaveLength(2);
  });
  it("police jamais sous 12", () => {
    for (const n of [1, 8, 12]) for (const [w, h] of [[960, 600], [300, 200], [100, 80]] as const) {
      const v = vueImprimable(quiz(rows(n)), w, h, CAT);
      for (const t of v.traces) if (t.k === "texte") expect(t.taille).toBeGreaterThanOrEqual(MIN_FONT);
    }
  });
  it("aucun texte ne dépasse la largeur de sa colonne", () => {
    const v = vueImprimable(quiz([{ ...qrow(1), question: "x".repeat(200) }]), 300, 600, CAT);
    for (const t of v.traces) if (t.k === "texte") expect(t.x + t.texte.length * t.taille * 0.55).toBeLessThanOrEqual(300);
  });
  it("Cartes : recto seul, jamais le verso", () => {
    const a = withRows(newActivity("cartes", CAT), [{ recto: "chat", verso: "SECRET" }]);
    const v = vueImprimable(a, 960, 600, CAT);
    expect(texts(v.traces)).toContain("chat");
    expect(texts(v.traces).join("|")).not.toContain("SECRET");
    expect(v.traces.some((t) => t.k === "ligne")).toBe(true);
  });
  it("Vrai ou faux : « Vrai » et « Faux » avec cases, pas la réponse ni l'explication", () => {
    const a = withRows(newActivity("vrai-faux", CAT), [{ affirmation: "Le ciel est bleu", reponse: "vrai", explication: "EXPLIQUE" }]);
    const v = vueImprimable(a, 960, 600, CAT);
    const t = texts(v.traces);
    expect(t).toContain("Vrai");
    expect(t).toContain("Faux");
    expect(t.join("|")).not.toContain("EXPLIQUE");
    expect(v.traces.filter((x) => x.k === "case")).toHaveLength(2);
  });
  it("en-tête « Activité : Quiz » ; type hors catalogue : page sans ligne", () => {
    expect(texts(vueImprimable(quiz(rows(1)), 960, 600, CAT).traces)[0]).toBe("Activité : Quiz");
    const inconnu: Activity = { ...quiz(rows(1)), modele: "cartes" };
    expect(vueImprimable(inconnu, 960, 600, { ...CATALOG, models: [QUIZ] }).traces).toEqual([]);
  });
});
