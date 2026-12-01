import { describe, expect, it } from "vitest";
import { banc, lireJeu, type Banc } from "../test-support/activite-jeu";

const QUIZ = lireJeu("quiz/1/quiz.js");
const ligne = (n: number) => ({ question: `Question ${n} ?`, bonne: `Bonne ${n}`, mauvaise1: `Mauvaise ${n}a`, mauvaise2: `Mauvaise ${n}b`, mauvaise3: "" });
const base = (n = 3, plus: Record<string, unknown> = {}) => ({
  titre: "Capitales",
  consigne: "Choisis la bonne réponse",
  lignes: Array.from({ length: n }, (_, k) => ligne(k + 1)),
  verifier: "tout-de-suite",
  melanger: 0,
  son: 1,
  ...plus,
});
const jeu = (n = 3, plus: Record<string, unknown> = {}) => banc(QUIZ, base(n, plus));
const reponses = (b: Banc) => b.qa(".rb-quiz-reponse");
const bonne = (b: Banc) => reponses(b).find((r) => r.textContent?.includes("Bonne"))!;
const mauvaise = (b: Banc) => reponses(b).find((r) => r.textContent?.includes("Mauvaise"))!;
const bouton = (b: Banc, act: string) => b.q(`[data-act="${act}"]`) as HTMLButtonElement;

describe("moteur : cadre", () => {
  it("titre, consigne, plateau et barre de boutons", () => {
    const b = jeu();
    expect(b.texte(".rb-act-titre")).toBe("Capitales");
    expect(b.texte(".rb-act-consigne")).toBe("Choisis la bonne réponse");
    expect(b.texte(".rb-quiz-question")).toBe("Question 1 ?");
    expect(reponses(b)).toHaveLength(3);
    for (const a of ["suivant", "recommencer", "plein-ecran", "son"]) expect(bouton(b, a)).not.toBeNull();
    expect(bouton(b, "verifier").hidden).toBe(true);
  });
  it("texte à balises affiché brut", () => {
    const b = banc(QUIZ, base(1, { titre: "<img src=x onerror=alert(1)>", lignes: [{ question: "<b>Q</b>", bonne: "<script>x</script>", mauvaise1: "<i>m</i>" }] }));
    expect(b.texte(".rb-act-titre")).toBe("<img src=x onerror=alert(1)>");
    expect(b.texte(".rb-quiz-question")).toBe("<b>Q</b>");
    expect(b.qa("b, i, img, script")).toHaveLength(0);
    expect(reponses(b).map((r) => r.querySelector(".rb-quiz-texte")?.textContent).sort()).toEqual(["<i>m</i>", "<script>x</script>"]);
  });
  it("douze éléments au plus par écran", () => {
    const b = jeu(15);
    for (let k = 0; k < 12; k++) {
      b.toucher(bonne(b));
      if (k < 11) b.toucher(bouton(b, "suivant"));
    }
    expect(b.fins).toEqual([{ score: 12, total: 12 }]);
  });
  it("sans élément jouable : message, pas d'erreur", () => {
    const b = banc(QUIZ, base(0));
    expect(b.qa(".rb-quiz-reponse")).toHaveLength(0);
    expect(b.texte(".rb-act-plateau")).not.toBe("");
  });
});

describe("moteur : réponses", () => {
  it("bonne réponse : coche, réponse fixée", () => {
    const b = jeu();
    const r = bonne(b);
    b.toucher(r);
    expect(r.classList.contains("rb-act-juste")).toBe(true);
    expect(r.querySelector(".rb-act-marque")?.textContent).toBe("✓");
    expect(b.texte(".rb-act-retour")).toBe("Juste");
    expect(b.q(".rb-act-retour")?.getAttribute("aria-live")).toBe("polite");
    b.toucher(mauvaise(b));
    expect(b.qa(".rb-act-faux")).toHaveLength(0);
  });
  it("mauvaise : croix et bonne montrée", () => {
    const b = jeu();
    const m = mauvaise(b);
    b.toucher(m);
    expect(m.classList.contains("rb-act-faux")).toBe(true);
    expect(m.querySelector(".rb-act-marque")?.textContent).toBe("✗");
    expect(bonne(b).classList.contains("rb-act-solution")).toBe(true);
    expect(b.texte(".rb-act-retour")).toBe("Faux");
  });
  it("touche 2 choisit la deuxième réponse", () => {
    const b = jeu();
    const deuxieme = reponses(b)[1]!;
    b.touche("2");
    expect([...b.qa(".rb-act-juste"), ...b.qa(".rb-act-faux")]).toEqual([deuxieme]);
  });
  it("Suivant : question suivante, sans état collé", () => {
    const b = jeu();
    expect(bouton(b, "suivant").hidden).toBe(true);
    b.toucher(bonne(b));
    expect(bouton(b, "suivant").hidden).toBe(false);
    b.toucher(bouton(b, "suivant"));
    expect(b.texte(".rb-quiz-question")).toBe("Question 2 ?");
    expect(b.qa(".rb-act-juste")).toHaveLength(0);
    expect(bouton(b, "suivant").hidden).toBe(true);
  });
  it("Entrée après une réponse : question suivante", () => {
    const b = jeu();
    b.touche("1");
    b.touche("Enter");
    expect(b.texte(".rb-quiz-question")).toBe("Question 2 ?");
  });
  it("finDePartie au dernier : score / total", () => {
    const b = jeu(3);
    b.toucher(bonne(b));
    b.toucher(bouton(b, "suivant"));
    b.toucher(mauvaise(b));
    b.toucher(bouton(b, "suivant"));
    expect(b.fins).toEqual([]);
    b.toucher(bonne(b));
    expect(b.fins).toEqual([{ score: 2, total: 3 }]);
    expect(b.texte(".rb-act-score")).toBe("2 sur 3");
  });
  it("vérifier au bouton : choisir ne juge pas, Vérifier juge", () => {
    const b = jeu(2, { verifier: "au-bouton" });
    expect(bouton(b, "verifier").hidden).toBe(false);
    expect(bouton(b, "verifier").disabled).toBe(true);
    const m = mauvaise(b);
    b.toucher(m);
    expect(m.classList.contains("rb-act-choisi")).toBe(true);
    expect(b.qa(".rb-act-faux")).toHaveLength(0);
    const r = bonne(b);
    b.toucher(r);
    expect(m.classList.contains("rb-act-choisi")).toBe(false);
    b.toucher(bouton(b, "verifier"));
    expect(r.classList.contains("rb-act-juste")).toBe(true);
    expect(b.texte(".rb-act-retour")).toBe("Juste");
  });
  it("Ctrl+Z annule le dernier coup du jeu", () => {
    const b = jeu();
    b.touche("1");
    expect(b.qa(".rb-act-juste, .rb-act-faux")).toHaveLength(1);
    b.touche("z", { ctrlKey: true });
    expect(b.qa(".rb-act-juste, .rb-act-faux, .rb-act-marque")).toHaveLength(0);
    expect(bouton(b, "suivant").hidden).toBe(true);
    b.toucher(bonne(b));
    b.toucher(bouton(b, "suivant"));
    b.touche("z", { ctrlKey: true });
    expect(b.texte(".rb-quiz-question")).toBe("Question 2 ?");
  });
});

describe("moteur : barre", () => {
  it("Solution : montre puis cache la bonne réponse, sans toucher au score", () => {
    const b = jeu();
    const s = bouton(b, "solution");
    expect(s.textContent).toContain("Montrer la solution");
    b.toucher(s);
    expect(bonne(b).classList.contains("rb-act-solution")).toBe(true);
    expect(s.textContent).toContain("Cacher la solution");
    b.toucher(s);
    expect(bonne(b).classList.contains("rb-act-solution")).toBe(false);
    expect(b.qa(".rb-act-juste, .rb-act-faux")).toHaveLength(0);
  });
  it("Recommencer : confirmation en cours de partie, remise à zéro", () => {
    const b = jeu();
    b.toucher(bonne(b));
    b.toucher(bouton(b, "suivant"));
    b.toucher(bouton(b, "recommencer"));
    expect(b.texte(".rb-quiz-question")).toBe("Question 2 ?");
    b.toucher(bouton(b, "confirmer"));
    expect(b.texte(".rb-quiz-question")).toBe("Question 1 ?");
    expect(b.qa(".rb-act-juste")).toHaveLength(0);
  });
  it("R puis Échap : la confirmation se ferme, la partie continue", () => {
    const b = jeu();
    b.touche("1");
    b.touche("r");
    expect(b.q('[data-act="confirmer"]')).not.toBeNull();
    b.touche("Escape");
    expect(b.q('[data-act="confirmer"]')).toBeNull();
    expect(b.envoyes).toEqual([]);
  });
  it("Recommencer après la fin : tout de suite, score remis à zéro", () => {
    const b = jeu(1);
    b.toucher(bonne(b));
    expect(b.fins).toHaveLength(1);
    b.toucher(bouton(b, "recommencer"));
    expect(b.qa(".rb-act-juste")).toHaveLength(0);
    expect(b.texte(".rb-act-score")).toBe("");
    b.toucher(mauvaise(b));
    expect(b.fins).toEqual([{ score: 1, total: 1 }, { score: 0, total: 1 }]);
  });
  it("plein écran : message au tableau, état suivi, Échap en sort sans rendre la main", () => {
    const b = jeu();
    b.toucher(bouton(b, "plein-ecran"));
    expect(b.envoyes).toEqual([{ rb: 1, type: "plein-ecran", oui: true }]);
    expect(bouton(b, "plein-ecran").getAttribute("aria-pressed")).toBe("true");
    b.touche("Escape");
    expect(b.envoyes[1]).toEqual({ rb: 1, type: "plein-ecran", oui: false });
    expect(b.envoyes).toHaveLength(2);
    b.duParent({ rb: 1, type: "plein-ecran", oui: true });
    expect(bouton(b, "plein-ecran").getAttribute("aria-pressed")).toBe("true");
  });
  it("son : trois sons synthétisés, coupés par le bouton Son", () => {
    const b = jeu(1);
    b.toucher(bonne(b));
    expect(b.notes()).toBeGreaterThan(2);
    const c = jeu(1);
    c.toucher(bouton(c, "son"));
    expect(bouton(c, "son").getAttribute("aria-pressed")).toBe("false");
    c.toucher(bonne(c));
    expect(c.notes()).toBe(0);
    expect(banc(QUIZ, base(1, { son: 0 })).notes()).toBe(0);
  });
});

describe("moteur : doigts, clavier, tableau", () => {
  it("un toucher joue au lever, pas à la pose", () => {
    const b = jeu();
    const r = bonne(b);
    b.pointeur("pointerdown", 1, 5, 5, r);
    expect(b.qa(".rb-act-juste")).toHaveLength(0);
    b.pointeur("pointerup", 1, 5, 5, r);
    expect(r.classList.contains("rb-act-juste")).toBe(true);
  });
  it("deux doigts : aucun coup joué, un geste part au tableau", () => {
    const b = jeu();
    const r = bonne(b);
    b.pointeur("pointerdown", 1, 100, 100, r);
    b.pointeur("pointerdown", 2, 200, 100, r);
    b.pointeur("pointermove", 2, 300, 100, r);
    b.pointeur("pointermove", 1, 100, 120, r);
    b.pointeur("pointerup", 2, 300, 100, r);
    b.pointeur("pointerup", 1, 100, 120, r);
    expect(b.qa(".rb-act-juste, .rb-act-faux")).toHaveLength(0);
    const gestes = b.envoyes.filter((m) => m.type === "geste");
    expect(gestes.length).toBeGreaterThan(0);
    expect(gestes[0]).toEqual({ rb: 1, type: "geste", dx: 50, dy: 0, echelle: 2 });
    expect(Object.keys(gestes[1]!).sort()).toEqual(["dx", "dy", "echelle", "rb", "type"]);
    b.toucher(r);
    expect(r.classList.contains("rb-act-juste")).toBe(true);
  });
  it("geste : déplacement et échelle écrêtés aux bornes du pont (±500, 0,5 à 2)", () => {
    const b = jeu();
    const r = bonne(b);
    b.pointeur("pointerdown", 1, 100, 100, r);
    b.pointeur("pointerdown", 2, 110, 100, r);
    b.pointeur("pointermove", 2, 2000, 3000, r);
    b.pointeur("pointermove", 1, 5000, -9000, r);
    b.pointeur("pointermove", 1, 5000, -9000, r);
    const gestes = b.envoyes.filter((m) => m.type === "geste");
    expect(gestes.length).toBeGreaterThan(0);
    for (const g of gestes) {
      expect(Math.abs(g.dx as number)).toBeLessThanOrEqual(500);
      expect(Math.abs(g.dy as number)).toBeLessThanOrEqual(500);
      expect(g.echelle as number).toBeGreaterThanOrEqual(0.5);
      expect(g.echelle as number).toBeLessThanOrEqual(2);
    }
    expect(gestes.some((g) => Math.abs(g.dy as number) === 500)).toBe(true);
    expect(gestes[0]!.echelle).toBe(2);
    b.pointeur("pointerup", 2, 2000, 3000, r);
    b.pointeur("pointerup", 1, 5000, -9000, r);
  });
  it("main : focus sur la première réponse", () => {
    const b = jeu();
    b.duParent({ rb: 1, type: "main" });
    expect(b.document.activeElement).toBe(reponses(b)[0]);
  });
  it("message d'une autre fenêtre : ignoré", () => {
    const b = jeu();
    b.dAilleurs({ rb: 1, type: "main" });
    b.dAilleurs({ rb: 1, type: "plein-ecran", oui: true });
    expect(b.document.activeElement).not.toBe(reponses(b)[0]);
    expect(bouton(b, "plein-ecran").getAttribute("aria-pressed")).toBe("false");
  });
  it("Échap : rendre", () => {
    const b = jeu();
    b.touche("Escape");
    expect(b.envoyes).toEqual([{ rb: 1, type: "rendre" }]);
  });
  it("flèches : le focus passe d'une réponse à l'autre, Entrée choisit", () => {
    const b = jeu();
    b.duParent({ rb: 1, type: "main" });
    b.touche("ArrowRight");
    expect(b.document.activeElement).toBe(reponses(b)[1]);
    b.touche("Enter");
    expect(reponses(b)[1]!.classList.contains("rb-act-juste") || reponses(b)[1]!.classList.contains("rb-act-faux")).toBe(true);
  });
  it("nouveaux réglages : le jeu repart du début", () => {
    const b = jeu();
    b.touche("1");
    b.reglages(base(2, { titre: "Autre" }));
    expect(b.texte(".rb-act-titre")).toBe("Autre");
    expect(b.qa(".rb-act-juste, .rb-act-faux")).toHaveLength(0);
  });
});
