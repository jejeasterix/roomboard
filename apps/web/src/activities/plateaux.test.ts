import { describe, expect, it } from "vitest";
import { banc, lireJeu, type Banc } from "../test-support/activite-jeu";
import { CATALOG } from "./catalog";
import { changeTargets } from "./change-type";
import { newActivity } from "./activity-file";

const VF = lireJeu("vrai-faux/1/vrai-faux.js");
const CARTES = lireJeu("cartes/1/cartes.js");
const reglages = (lignes: unknown[], plus: Record<string, unknown> = {}) => ({
  titre: "Essai",
  consigne: "Consigne",
  lignes,
  verifier: "tout-de-suite",
  melanger: 0,
  son: 1,
  ...plus,
});
const vfLignes = [
  { affirmation: "Paris est la capitale de la France.", reponse: "vrai", explication: "Depuis des siècles." },
  { affirmation: "Le soleil tourne autour de la Terre.", reponse: "faux", explication: "" },
  { affirmation: "L'eau bout à 100 degrés.", reponse: "vrai" },
];
const vf = (plus: Record<string, unknown> = {}, lignes: unknown[] = vfLignes) => banc(VF, reglages(lignes, plus));
const btn = (b: Banc, v: string) => b.q(`[data-vf="${v}"]`)!;

const cartesLignes = [
  { recto: "chat", verso: "cat" },
  { recto: "chien", verso: "dog" },
  { recto: "oiseau", verso: "bird" },
];
const cartes = (plus: Record<string, unknown> = {}, lignes: unknown[] = cartesLignes) => banc(CARTES, reglages(lignes, plus));
const carte = (b: Banc) => b.q(".rb-carte")!;
const rang = (b: Banc, v: string) => b.q(`.rb-cartes-rang [data-cartes="${v}"]`)!;

describe("Vrai ou faux", () => {
  it("Vrai ou faux : affirmation et deux boutons de 96 px", () => {
    const b = vf();
    expect(b.texte(".rb-vf-affirmation")).toBe("Paris est la capitale de la France.");
    expect(btn(b, "vrai")).not.toBeNull();
    expect(btn(b, "faux")).not.toBeNull();
    expect(b.q(".rb-vf-explication")?.hidden).toBe(true);
    expect(CSS_MIN).toContain("96px");
  });
  it("Vrai ou faux : V juste, explication montrée", () => {
    const b = vf();
    b.touche("v");
    expect(btn(b, "vrai").classList.contains("rb-act-juste")).toBe(true);
    expect(btn(b, "vrai").querySelector(".rb-act-marque path")?.getAttribute("d")).toBe("M20 6 9 17l-5-5"); // Lucide check
    expect(b.texte(".rb-vf-explication")).toBe("Depuis des siècles.");
    expect(b.q(".rb-vf-explication")?.hidden).toBe(false);
    expect(b.texte(".rb-act-retour")).toBe("Juste");
  });
  it("Vrai ou faux : F faux, croix", () => {
    const b = vf();
    b.touche("F");
    expect(btn(b, "faux").classList.contains("rb-act-faux")).toBe(true);
    expect(btn(b, "faux").querySelector(".rb-act-marque path")?.getAttribute("d")).toBe("M18 6 6 18"); // Lucide x
    expect(btn(b, "vrai").classList.contains("rb-act-solution")).toBe(true);
    expect(b.texte(".rb-act-retour")).toBe("Faux");
  });
  it("Vrai ou faux : toucher joue, pas d'explication vide", () => {
    const b = vf();
    b.toucher(btn(b, "vrai"));
    b.toucher(b.q('[data-act="suivant"]')!);
    expect(b.texte(".rb-vf-affirmation")).toBe("Le soleil tourne autour de la Terre.");
    b.toucher(btn(b, "faux"));
    expect(btn(b, "faux").classList.contains("rb-act-juste")).toBe(true);
    expect(b.q(".rb-vf-explication")?.hidden).toBe(true);
  });
  it("Vrai ou faux : deux doigts, aucun coup", () => {
    const b = vf();
    const v = btn(b, "vrai");
    b.pointeur("pointerdown", 1, 100, 100, v);
    b.pointeur("pointerdown", 2, 200, 100, v);
    b.pointeur("pointermove", 2, 300, 100, v);
    b.pointeur("pointerup", 2, 300, 100, v);
    b.pointeur("pointerup", 1, 100, 100, v);
    expect(b.qa(".rb-act-juste, .rb-act-faux")).toHaveLength(0);
    expect(b.envoyes.some((m) => m.type === "geste")).toBe(true);
  });
  it("Vrai ou faux : au bouton, V choisit puis Vérifier tranche", () => {
    const b = vf({ verifier: "au-bouton" });
    b.touche("f");
    expect(btn(b, "faux").classList.contains("rb-act-choisi")).toBe(true);
    expect(b.qa(".rb-act-faux")).toHaveLength(0);
    b.toucher(b.q('[data-act="verifier"]')!);
    expect(btn(b, "faux").classList.contains("rb-act-faux")).toBe(true);
  });
  it("Vrai ou faux : fin de partie, score", () => {
    const b = vf();
    b.touche("v");
    b.toucher(b.q('[data-act="suivant"]')!);
    b.touche("v");
    b.toucher(b.q('[data-act="suivant"]')!);
    b.touche("v");
    expect(b.fins).toEqual([{ score: 2, total: 3 }]);
  });
  it("Vrai ou faux : ligne sans réponse ignorée", () => {
    const b = vf({}, [{ affirmation: "?", reponse: "peut-être" }, ...vfLignes]);
    expect(b.texte(".rb-vf-affirmation")).toBe("Paris est la capitale de la France.");
    expect(b.document.querySelector(".rb-act-plateau")).not.toBeNull();
  });
  it("Vrai ou faux : annuler défait l'explication", () => {
    const b = vf();
    b.touche("v");
    b.touche("z", { ctrlKey: true });
    expect(b.q(".rb-vf-explication")?.hidden).toBe(true);
    expect(b.qa(".rb-act-juste")).toHaveLength(0);
  });
});

describe("Cartes à retourner", () => {
  it("Cartes : compteur 2 / 3", () => {
    const b = cartes();
    expect(b.texte(".rb-cartes-compteur")).toBe("1 / 3");
    b.touche(" ");
    b.touche("1");
    expect(b.texte(".rb-cartes-compteur")).toBe("2 / 3");
  });
  it("Cartes : Espace retourne, 1 range « Je savais »", () => {
    const b = cartes();
    expect(b.texte(".rb-carte-face")).toBe("chat");
    expect(b.q(".rb-carte-verso")).toBeNull();
    expect(b.q(".rb-cartes-rang")?.hidden).toBe(true);
    b.touche(" ");
    expect(b.texte(".rb-carte-verso")).toBe("cat");
    expect(b.q(".rb-cartes-rang")?.hidden).toBe(false);
    b.touche("1");
    expect(b.texte(".rb-carte-face")).toBe("chien");
    b.touche(" ");
    b.touche("1");
    b.touche(" ");
    b.touche("1");
    expect(b.fins).toEqual([{ score: 3, total: 3 }]);
  });
  it("Cartes : 1 ou 2 sans retourner : sans effet", () => {
    const b = cartes();
    b.touche("1");
    b.touche("2");
    expect(b.texte(".rb-carte-face")).toBe("chat");
    expect(b.texte(".rb-cartes-compteur")).toBe("1 / 3");
  });
  it("Cartes : 2 remet la carte en fin de paquet", () => {
    const b = cartes();
    b.touche(" ");
    b.touche("2");
    expect(b.texte(".rb-carte-face")).toBe("chien");
    b.touche(" ");
    b.touche("1");
    b.touche(" ");
    b.touche("1");
    expect(b.texte(".rb-carte-face")).toBe("chat");
    expect(b.fins).toHaveLength(0);
    b.touche(" ");
    b.touche("1");
    expect(b.fins).toEqual([{ score: 2, total: 3 }]);
  });
  it("Cartes : fin de paquet, finDePartie", () => {
    const b = cartes({}, cartesLignes.slice(0, 1));
    b.touche(" ");
    b.toucher(rang(b, "savais"));
    expect(b.fins).toEqual([{ score: 1, total: 1 }]);
    expect(b.texte(".rb-act-score")).toBe("1 sur 1");
  });
  it("Cartes : toucher la carte la retourne, toucher « À revoir » la remet", () => {
    const b = cartes();
    b.toucher(carte(b));
    expect(b.texte(".rb-carte-verso")).toBe("cat");
    b.toucher(rang(b, "revoir"));
    expect(b.texte(".rb-carte-face")).toBe("chien");
    expect(b.texte(".rb-cartes-compteur")).toBe("2 / 4");
  });
  it("Cartes : ← → changent de carte", () => {
    const b = cartes();
    b.touche("ArrowRight");
    expect(b.texte(".rb-carte-face")).toBe("chien");
    b.touche("ArrowRight");
    expect(b.texte(".rb-carte-face")).toBe("oiseau");
    b.touche("ArrowRight");
    expect(b.texte(".rb-carte-face")).toBe("oiseau");
    expect(b.fins).toHaveLength(0);
    b.touche("ArrowLeft");
    expect(b.texte(".rb-carte-face")).toBe("chien");
    b.touche("ArrowLeft");
    b.touche("ArrowLeft");
    expect(b.texte(".rb-carte-face")).toBe("chat");
  });
  it("Cartes : focus sur la carte ou sur « Je savais », → change quand même de carte (§ 4)", () => {
    const b = cartes();
    (b.q(".rb-carte") as HTMLElement).focus();
    b.touche("ArrowRight");
    expect(b.texte(".rb-carte-face")).toBe("chien");
    b.touche(" ");
    (b.q('[data-cartes="savais"]') as HTMLElement).focus();
    b.touche("ArrowLeft");
    expect(b.texte(".rb-carte-face")).toBe("chat");
  });
  it("Cartes : balayer à gauche suivante, à droite précédente, sans retourner", () => {
    const b = cartes();
    const c = carte(b);
    b.pointeur("pointerdown", 1, 300, 100, c);
    b.pointeur("pointermove", 1, 200, 102, c);
    b.pointeur("pointerup", 1, 100, 104, c);
    expect(b.texte(".rb-carte-face")).toBe("chien");
    expect(b.q(".rb-carte-verso")).toBeNull();
    const d = carte(b);
    b.pointeur("pointerdown", 1, 100, 100, d);
    b.pointeur("pointerup", 1, 300, 100, d);
    expect(b.texte(".rb-carte-face")).toBe("chat");
  });
  it("Cartes : un petit mouvement n'est pas un balayage", () => {
    const b = cartes();
    const c = carte(b);
    b.pointeur("pointerdown", 1, 100, 100, c);
    b.pointeur("pointerup", 1, 110, 100, c);
    expect(b.texte(".rb-carte-verso")).toBe("cat");
  });
  it("Cartes : deux doigts, aucun coup ni balayage", () => {
    const b = cartes();
    const c = carte(b);
    b.pointeur("pointerdown", 1, 100, 100, c);
    b.pointeur("pointerdown", 2, 200, 100, c);
    b.pointeur("pointermove", 2, 400, 100, c);
    b.pointeur("pointerup", 2, 400, 100, c);
    b.pointeur("pointerup", 1, 300, 100, c);
    expect(b.texte(".rb-carte-face")).toBe("chat");
    expect(b.q(".rb-carte-verso")).toBeNull();
    expect(b.envoyes.some((m) => m.type === "geste")).toBe(true);
  });
  it("Cartes : annuler défait le retournement", () => {
    const b = cartes();
    b.touche(" ");
    b.touche("z", { ctrlKey: true });
    expect(b.q(".rb-carte-verso")).toBeNull();
    expect(b.q(".rb-cartes-rang")?.hidden).toBe(true);
  });
  it("Cartes : Recommencer redonne le paquet", () => {
    const b = cartes();
    b.touche(" ");
    b.touche("2");
    b.toucher(b.q('[data-act="recommencer"]')!);
    b.toucher(b.q('[data-act="confirmer"]')!);
    expect(b.texte(".rb-cartes-compteur")).toBe("1 / 3");
  });
});

describe("plateaux : texte seul et liste fermée", () => {
  it("textes à balises affichés bruts", () => {
    const html = "<b>gras</b><img src=x onerror=alert(1)>";
    const a = vf({}, [{ affirmation: html, reponse: "vrai", explication: html }]);
    expect(a.texte(".rb-vf-affirmation")).toBe(html);
    a.touche("v");
    expect(a.texte(".rb-vf-explication")).toBe(html);
    expect(a.qa(".rb-act-plateau b, .rb-act-plateau img")).toHaveLength(0);
    const c = cartes({}, [{ recto: html, verso: html }]);
    c.touche(" ");
    expect(c.texte(".rb-carte-face") + c.texte(".rb-carte-verso")).toBe(html + html);
    expect(c.qa(".rb-act-plateau b, .rb-act-plateau img")).toHaveLength(0);
  });
  it("catalog : trois types connus", () => {
    expect(CATALOG.models.map((m) => m.id)).toEqual(["quiz", "vrai-faux", "cartes"]);
  });
  it("changeTargets(quiz) contient cartes", () => {
    expect(changeTargets(newActivity("quiz"))).toContain("cartes");
  });
});

const CSS_MIN = lireJeu("moteur/1/moteur.css");

describe("Cartes : constats T18", () => {
  it("Cartes : revenir sur une carte rangée (← ou balayage) ne recompte pas, score ≤ total", () => {
    const b = cartes({}, cartesLignes.slice(0, 2));
    b.touche(" ");
    b.touche("1");
    b.touche("ArrowLeft");
    expect(b.texte(".rb-carte-face")).toBe("chat");
    b.touche(" ");
    b.touche("1");
    const c = carte(b);
    b.pointeur("pointerdown", 1, 100, 100, c);
    b.pointeur("pointerup", 1, 300, 100, c);
    expect(b.texte(".rb-carte-face")).toBe("chat");
    b.touche(" ");
    b.touche("1");
    b.touche(" ");
    b.touche("1");
    expect(b.fins).toEqual([{ score: 2, total: 2 }]);
    expect(b.texte(".rb-act-score")).toBe("2 sur 2");
  });
  it("Cartes : focus sur « Je savais », Espace range la carte (ne la retourne pas)", () => {
    const b = cartes();
    b.touche(" ");
    rang(b, "savais").focus();
    b.touche(" ");
    expect(b.texte(".rb-cartes-compteur")).toBe("2 / 3");
    expect(b.texte(".rb-carte-face")).toBe("chien");
  });
  it("Cartes : focus sur un bouton du jeu, ↑ ↓ déplacent le focus, Entrée l'active", () => {
    const b = cartes();
    b.touche(" ");
    rang(b, "savais").focus();
    b.touche("ArrowDown");
    expect(b.document.activeElement).toBe(rang(b, "revoir"));
    expect(b.texte(".rb-cartes-compteur")).toBe("1 / 3");
    b.touche("Enter");
    expect(b.texte(".rb-cartes-compteur")).toBe("2 / 4");
  });
  it("Cartes : focus sur la carte, ↓ ne va pas aux boutons cachés ; 1 et 2 restent au plateau", () => {
    const b = cartes();
    b.duParent({ rb: 1, type: "main" });
    expect(b.document.activeElement).toBe(carte(b));
    b.touche("ArrowDown");
    expect(b.document.activeElement).toBe(carte(b));
    expect(b.texte(".rb-carte-face")).toBe("chat");
    b.touche(" ");
    expect(b.texte(".rb-carte-verso")).toBe("cat");
    b.touche("1");
    expect(b.texte(".rb-cartes-compteur")).toBe("2 / 3");
  });
});
