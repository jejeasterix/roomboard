// Changer de type (D24) : Quiz ↔ Cartes seulement, colonnes gardées de côté dans les lignes mêmes.
import { describe, expect, it } from "vitest";
import type { Row } from "../web/web-file";
import { decodeActivity, encodeActivity, newActivity, rowsOf, textOf, titleOf, withRows, withSetting, type Activity } from "./activity-file";
import { CARTES, QUIZ, VRAI_FAUX, type Catalog } from "./catalog";
import { changeTargets, changeType, MSG_TOO_LONG_FOR_TYPE } from "./change-type";

const ALL: Catalog = { models: [QUIZ, VRAI_FAUX, CARTES], upgrades: {} };
const QUIZ_ROWS: Row[] = [
  { question: "Capitale de la France ?", bonne: "Paris", mauvaise1: "Lyon", mauvaise2: "Lille", mauvaise3: "Nice" },
  { question: "Capitale de l'Italie ?", bonne: "Rome", mauvaise1: "Milan" },
];
const CARD_ROWS: Row[] = [{ recto: "chaud", verso: "froid" }, { recto: "grand", verso: "petit" }, { recto: "jour", verso: "nuit" }, { recto: "haut", verso: "bas" }];
const named = (a: Activity, t: string): Activity => withSetting(a, { name: "titre", kind: "texte", value: t });
const columnsOf = (a: Activity): string[] => {
  const s = a.settings.find((x) => x.name === "lignes");
  return s?.kind === "lignes" ? s.columns.map((c) => c.name) : [];
};
const quiz = (rows: Row[] = QUIZ_ROWS): Activity => named(withRows(newActivity("quiz", ALL), rows), "Capitales");
const cartes = (rows: Row[] = CARD_ROWS): Activity => named(withRows(newActivity("cartes", ALL), rows), "Contraires");

describe("changeTargets", () => {
  it("changeTargets : seulement les types connus", () => {
    expect(changeTargets(newActivity("quiz"))).toEqual(["cartes"]);
    expect(changeTargets(quiz(), { models: [QUIZ, CARTES], upgrades: {} })).toEqual(["cartes"]);
    expect(changeTargets(quiz(), ALL)).toEqual(["cartes"]);
    expect(changeTargets(cartes(), ALL)).toEqual(["quiz"]);
    expect(changeTargets(newActivity("vrai-faux", ALL), ALL)).toEqual([]);
    expect(changeTargets(cartes(), { models: [CARTES], upgrades: {} })).toEqual([]);
  });

  it("changeType vers un type non proposé : null", () => {
    expect(changeType(quiz(), "vrai-faux", ALL)).toBeNull();
    expect(changeType(quiz(), "quiz", ALL)).toBeNull();
    expect(changeType(quiz(), "cartes", { models: [QUIZ], upgrades: {} })).toBeNull();
    expect(changeType(newActivity("vrai-faux", ALL), "quiz", ALL)).toBeNull();
    expect(changeType({ ...quiz(), modele: "bingo" } as unknown as Activity, "cartes", ALL)).toBeNull();
  });
});

describe("changeType", () => {
  it("changeType quiz → cartes → quiz : colonnes gardées de côté rendues", () => {
    const a = quiz();
    const c = changeType(a, "cartes", ALL);
    expect(c).not.toBeNull();
    expect(changeType(c!, "quiz", ALL)).toEqual(a);
  });

  it("quiz → cartes : question au recto, bonne au verso, mauvaises gardées de côté dans la ligne", () => {
    const img = "data:image/png;base64,AAAA";
    const c = changeType(quiz([...QUIZ_ROWS, { question: "Drapeau ?", image: img, bonne: "Japon", mauvaise1: "Chine" }]), "cartes", ALL)!;
    expect(c.modele).toBe("cartes");
    expect(c.version).toBe(CARTES.version);
    expect(columnsOf(c)).toEqual(["recto", "verso", "image_recto", "image_verso", "mauvaise1", "mauvaise2", "mauvaise3"]);
    expect(rowsOf(c)).toEqual([
      { recto: "Capitale de la France ?", verso: "Paris", mauvaise1: "Lyon", mauvaise2: "Lille", mauvaise3: "Nice" },
      { recto: "Capitale de l'Italie ?", verso: "Rome", mauvaise1: "Milan" },
      { recto: "Drapeau ?", image_recto: img, verso: "Japon", mauvaise1: "Chine" },
    ]);
  });

  it("colonnes gardées de côté : seulement celles qui portent une valeur", () => {
    const c = changeType(quiz([{ question: "q", bonne: "b", mauvaise2: "m" }]), "cartes", ALL)!;
    expect(columnsOf(c)).toEqual(["recto", "verso", "image_recto", "image_verso", "mauvaise2"]);
    expect(columnsOf(changeType(cartes(), "quiz", ALL)!)).toEqual(["question", "bonne", "mauvaise1", "mauvaise2", "mauvaise3", "image"]);
  });

  it("cartes → quiz : mauvaises réponses prises dans les verso des autres lignes", () => {
    const q = changeType(cartes(), "quiz", ALL)!;
    expect(rowsOf(q)).toEqual([
      { question: "chaud", bonne: "froid", mauvaise1: "petit", mauvaise2: "nuit", mauvaise3: "bas" },
      { question: "grand", bonne: "petit", mauvaise1: "nuit", mauvaise2: "bas", mauvaise3: "froid" },
      { question: "jour", bonne: "nuit", mauvaise1: "bas", mauvaise2: "froid", mauvaise3: "petit" },
      { question: "haut", bonne: "bas", mauvaise1: "froid", mauvaise2: "petit", mauvaise3: "nuit" },
    ]);
    // Deux lignes : une seule mauvaise réponse possible ; un verso en double n'est pris qu'une fois.
    const two = changeType(cartes([{ recto: "a", verso: "x" }, { recto: "b", verso: "y" }, { recto: "c", verso: "y" }]), "quiz", ALL)!;
    expect(rowsOf(two)[0]).toEqual({ question: "a", bonne: "x", mauvaise1: "y" });
    expect(rowsOf(two)[1]).toEqual({ question: "b", bonne: "y", mauvaise1: "x" });
  });

  it("cartes → quiz → cartes : image du verso gardée de côté rendue", () => {
    const img = "data:image/png;base64,BBBB";
    const a = cartes([{ recto: "r", verso: "v", image_verso: img }, { recto: "s", verso: "w" }]);
    const q = changeType(a, "quiz", ALL)!;
    expect(columnsOf(q)).toEqual(["question", "bonne", "mauvaise1", "mauvaise2", "mauvaise3", "image", "image_verso"]);
    expect(rowsOf(q)[0]).toEqual({ question: "r", bonne: "v", mauvaise1: "w", image_verso: img });
    const back = changeType(q, "cartes", ALL)!;
    expect(rowsOf(back)[0]).toMatchObject({ recto: "r", verso: "v", image_verso: img });
  });

  it("réglages communs gardés, consigne par défaut suivie", () => {
    let a = quiz();
    a = withSetting(a, { name: "verifier", kind: "texte", value: "au-bouton" });
    a = withSetting(a, { name: "son", kind: "nombre", value: 0 });
    const c = changeType(a, "cartes", ALL)!;
    expect(titleOf(c)).toBe("Capitales");
    expect(textOf(c, "verifier")).toBe("au-bouton");
    expect(c.settings.find((s) => s.name === "son")).toEqual({ name: "son", kind: "nombre", value: 0 });
    expect(textOf(a, "consigne")).toBe(QUIZ.consigne);
    expect(textOf(c, "consigne")).toBe(CARTES.consigne);
    const own = withSetting(a, { name: "consigne", kind: "texte", value: "Réponds vite." });
    expect(textOf(changeType(own, "cartes", ALL)!, "consigne")).toBe("Réponds vite.");
  });

  it("texte trop long pour le type cible : changement refusé, rien n'est coupé", () => {
    expect(changeType(quiz([{ question: "q".repeat(150), bonne: "b", mauvaise1: "m" }]), "cartes", ALL)).toBeNull();
    const juste = changeType(quiz([{ question: "q".repeat(120), bonne: "b", mauvaise1: "m" }]), "cartes", ALL)!;
    expect(rowsOf(juste)[0]?.recto).toBe("q".repeat(120));
    expect(changeType(cartes([{ recto: "r", verso: "v".repeat(81) }, { recto: "s", verso: "w" }]), "quiz", ALL)).toBeNull();
    expect(MSG_TOO_LONG_FOR_TYPE).toBe("Certains textes sont trop longs pour ce type d'activité.");
  });

  it("résultat lisible et encodable", () => {
    for (const [a, to] of [[quiz(), "cartes"], [cartes(), "quiz"]] as const) {
      const r = changeType(a, to, ALL)!;
      expect(decodeActivity(encodeActivity(r, ALL), ALL)).toEqual({ etat: "connue", activity: r });
    }
  });
});
