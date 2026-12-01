import { describe, expect, it } from "vitest";
import { banc, lireJeu, type Banc } from "../test-support/activite-jeu";
import { QUIZ as MODELE_QUIZ } from "./catalog";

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
// Marque juste ou faux : SVG Lucide (check, x) trait 1,5, sans glyphe ✓ ✗ (jugement impeccable, constat 4).
const LUCIDE = { check: ["M20 6 9 17l-5-5"], x: ["M18 6 6 18", "m6 6 12 12"] };
const marque = (cible: Element, nom: keyof typeof LUCIDE): boolean => {
  const s = cible.querySelector(".rb-act-marque");
  return s?.namespaceURI === "http://www.w3.org/2000/svg" && s.getAttribute("stroke-width") === "1.5" && (s.textContent ?? "") === "" &&
    JSON.stringify([...s.querySelectorAll("path")].map((p) => p.getAttribute("d"))) === JSON.stringify(LUCIDE[nom]);
};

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
    expect(marque(r, "check")).toBe(true);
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
    expect(marque(m, "x")).toBe(true);
    expect(bonne(b).classList.contains("rb-act-solution")).toBe(true);
    expect(marque(bonne(b), "check")).toBe(true); // le bon choix révélé porte la coche, pas seulement une bordure
    expect(b.texte(".rb-act-retour")).toBe("Faux");
    b.touche("z", { ctrlKey: true });
    expect(bonne(b).querySelector(".rb-act-marque")).toBeNull();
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

// Constats de la relecture adversariale (T18) : chaque règle commune vit dans le moteur, aucun plateau ne la refait.
const IMAGE = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR4nGNgYGD4DwABBAEAwS2OUAAAAABJRU5ErkJggg==";
// Plateau d'essai : un bouton « juste » par élément, P revient en arrière ; il garde `jeu` pour les aides communes.
const MINI = `window.rbActivite.plateau({
  elements: (r, jeu) => { window.__jeu = jeu; return Array.isArray(r.lignes) ? r.lignes : []; },
  dessiner(e, zone, jeu) { zone.append(jeu.bouton("rb-mini", String(e), (j, b) => j.juste(b))); },
  touches: { p: (jeu) => jeu.precedent() },
});`;
const mini = (lignes: unknown[]) => banc(MINI, { lignes, melanger: 0, verifier: "tout-de-suite", son: 0 });

describe("moteur : un élément ne compte qu'une fois", () => {
  it("revenir par Précédent sur un élément juste ne recompte pas, même après Ctrl+Z ; score ≤ total", () => {
    const b = mini(["a", "b"]);
    b.toucher(b.q(".rb-mini")!);
    b.toucher(bouton(b, "suivant"));
    b.touche("p");
    expect(b.texte(".rb-mini")).toBe("a");
    b.toucher(b.q(".rb-mini")!);
    b.touche("z", { ctrlKey: true });
    b.toucher(b.q(".rb-mini")!);
    b.toucher(bouton(b, "suivant"));
    b.toucher(b.q(".rb-mini")!);
    expect(b.fins).toEqual([{ score: 2, total: 2 }]);
    expect(b.texte(".rb-act-score")).toBe("2 sur 2");
  });
});

describe("quiz : même critère que QUIZ.playable, image dessinée", () => {
  it("une ligne est jouée si et seulement si QUIZ.playable l'accepte", () => {
    const cas: Record<string, string>[] = [
      { question: "", image: IMAGE, bonne: "B", mauvaise1: "M" },
      { question: "   ", bonne: "B", mauvaise1: "M" },
      { question: "Q", bonne: "B", mauvaise1: "", mauvaise2: "M" },
      { question: "Q", bonne: "  ", mauvaise1: "M" },
      { question: "Q", bonne: "B", mauvaise1: "  ", mauvaise2: "M" },
      { question: "Q", bonne: "B", mauvaise1: "M" },
      { question: "", image: "", bonne: "B", mauvaise1: "M" },
    ];
    for (const row of cas) {
      const b = banc(QUIZ, base(0, { lignes: [row] }));
      expect(reponses(b).length > 0, JSON.stringify(row)).toBe(MODELE_QUIZ.playable(row));
    }
  });
  it("l'image de la ligne est dessinée, seulement une image data:image/", () => {
    const b = banc(QUIZ, base(0, { lignes: [{ question: "", image: IMAGE, bonne: "B", mauvaise1: "M" }] }));
    const im = b.q(".rb-act-plateau img");
    expect(im?.getAttribute("src")).toBe(IMAGE);
    expect(im?.getAttribute("alt")).toBe("");
    const c = banc(QUIZ, base(0, { lignes: [{ question: "Q", image: "javascript:alert(1)", bonne: "B", mauvaise1: "M" }] }));
    expect(c.qa(".rb-act-plateau img")).toHaveLength(0);
  });
});

describe("moteur : aides communes jeu.texte et jeu.image", () => {
  it("jeu.texte coupe en caractères, jeu.image ne rend qu'une image data:image/ sûre", () => {
    const b = mini(["a"]);
    const j = (b.window as unknown as { __jeu: { texte: (v: unknown, n: number) => string; image: (v: unknown, cls?: string) => HTMLImageElement | null } }).__jeu;
    expect(j.texte("abcdef", 3)).toBe("abc");
    expect(j.texte("😀😀😀", 2)).toBe("😀😀");
    expect(j.texte(42, 3)).toBe("");
    const im = j.image(IMAGE, "rb-x")!;
    expect(im.tagName).toBe("IMG");
    expect(im.getAttribute("src")).toBe(IMAGE);
    expect(im.getAttribute("alt")).toBe("");
    expect(im.className).toBe("rb-x");
    for (const v of ["javascript:alert(1)", "http://exemple.org/a.png", "", undefined, 3]) expect(j.image(v)).toBeNull();
  });
  it("aucun plateau ne garde sa copie du filtre d'image ni de la coupe", () => {
    for (const f of ["quiz/1/quiz.js", "vrai-faux/1/vrai-faux.js", "cartes/1/cartes.js"]) {
      const s = lireJeu(f);
      expect(s, f).not.toContain("data:image/");
      expect(s, f).not.toMatch(/\[\.\.\.\w+\]\.slice/);
      expect(s, f).not.toMatch(/el\(\s*["']img["']/);
    }
  });
});

describe("moteur : rendu (T20, jugement impeccable)", () => {
  const CSS = lireJeu("moteur/1/moteur.css").replace(/\/\*[\s\S]*?\*\//g, "");
  const regles = [...CSS.matchAll(/([^{}]+)\{([^}]*)\}/g)].map((m) => ({ sel: (m[1] ?? "").split(",").map((t) => t.trim()), decl: m[2] ?? "" }));
  const decl = (sel: string): string => regles.filter((r) => r.sel.includes(sel)).map((r) => r.decl).join(";");
  it("aucun voile de toucher sur les boutons du jeu : une réponse fausse reste #FBEDEB (constat 3)", () => {
    expect(decl("button")).toMatch(/-webkit-tap-highlight-color:\s*transparent/);
  });
  it("Vrai ou faux : l'icône du type se retire aussi sur la bonne réponse montrée (constat 5)", () => {
    expect(decl(".rb-vf-bouton.rb-act-solution .rb-vf-icone")).toMatch(/display:\s*none/);
  });
  it("retour et score juste sous les réponses : le plateau ne s'étire pas (sauf les cartes), la barre reste en bas (constat 6)", () => {
    expect(decl(".rb-act-plateau")).toMatch(/flex:\s*0 1 auto/);
    expect(decl(".rb-act-plateau:has(.rb-carte)")).toMatch(/flex-grow:\s*1/);
    expect(decl(".rb-act-barre")).toMatch(/margin-top:\s*auto/);
  });
  it("en-tête qui se réduit et barre sur un rang à 480 px : titre et consigne rétrécissent et défilent, libellés de la barre masqués (T23)", () => {
    expect(decl(".rb-act-titre")).toMatch(/flex:\s*0 1 auto/);
    expect(decl(".rb-act-consigne")).toMatch(/flex:\s*0 1 auto/);
    expect(decl(".rb-act-titre")).toMatch(/min-height:\s*0/);
    expect(decl(".rb-act-consigne")).toMatch(/overflow-y:\s*auto/);
    expect(decl(".rb-act-barre")).toMatch(/flex-wrap:\s*nowrap/);
    expect(CSS).toMatch(/@media \(max-width: 5\d\dpx\)\s*\{[^@]*\.rb-act-barre \.rb-act-bouton-texte/);
  });
  it("cadre en colonne : le plateau défile seul, l'état et la barre restent dans le cadre (T22)", () => {
    expect(decl(".rb-act-plateau")).toMatch(/min-height:\s*0/);
    expect(decl(".rb-act-plateau")).toMatch(/overflow-y:\s*auto/);
    expect(decl(".rb-act-plateau")).toMatch(/touch-action:\s*none/);
    expect(decl(".rb-act")).toMatch(/overflow:\s*hidden/);
    expect(decl(".rb-act-barre")).toMatch(/margin-top:\s*auto/);
    expect(decl(".rb-act-etat")).toMatch(/flex:\s*none/);
    expect(decl(".rb-quiz-image")).toMatch(/max-height:\s*min\(240px, 28vh\)/);
  });
  it("plein écran : le bouton du jeu se cache, la sortie est celle du tableau, seule (constat 9)", () => {
    const b = jeu();
    b.toucher(bouton(b, "plein-ecran"));
    expect(bouton(b, "plein-ecran").hidden).toBe(true);
    expect(b.qa("button").filter((x) => !x.hidden && x.textContent?.includes("Quitter le plein écran"))).toHaveLength(0);
    b.duParent({ rb: 1, type: "plein-ecran", oui: false });
    expect(bouton(b, "plein-ecran").hidden).toBe(false);
  });
  it("Cartes : compteur aligné comme le reste, « À revoir » neutre (constat 10)", () => {
    expect(decl(".rb-cartes-compteur")).not.toMatch(/text-align:\s*center/);
    expect(decl('.rb-cartes-bouton[data-cartes="revoir"]')).not.toMatch(/#6044EB/i);
  });
  it("cadre bas (iPad portrait, 410 px) : marges et carte se resserrent pour que « Je savais » reste dans le cadre", () => {
    const m = CSS.match(/@media\s*\(max-height:\s*(\d+)px\)\s*\{([\s\S]*?\})\s*\}/);
    expect(m).not.toBeNull();
    expect(Number(m?.[1])).toBeGreaterThanOrEqual(450);
    expect(m?.[2]).toMatch(/\.rb-carte\s*\{[^}]*min-height:\s*(\d+)px/);
    expect(Number((m?.[2] ?? "").match(/\.rb-carte\s*\{[^}]*min-height:\s*(\d+)px/)?.[1])).toBeLessThanOrEqual(100);
    expect(m?.[2]).toMatch(/\.rb-act\s*\{[^}]*padding:\s*4px/);
  });
  it("cadre bas : le plateau ne se comprime plus ni ne défile, retour et score tiennent sur une seule ligne (bloquant iPad)", () => {
    expect(decl(".rb-act-plateau")).not.toMatch(/overflow:\s*auto/);
    const b = jeu();
    const etat = b.q(".rb-act-etat");
    expect(etat?.querySelector(".rb-act-retour")).not.toBeNull();
    expect(etat?.querySelector(".rb-act-score")).not.toBeNull();
    expect(decl(".rb-act-etat")).toMatch(/display:\s*flex/);
    // « Suivant » et « Vérifier » suivent le retour : la barre du bas tient sur une ligne avec quatre boutons
    expect(etat?.querySelector('[data-act="suivant"]')).not.toBeNull();
    expect(etat?.querySelector('[data-act="verifier"]')).not.toBeNull();
    expect(b.q(".rb-act-barre")?.querySelectorAll("button")).toHaveLength(4);
    expect(b.q('[data-act="son"]')?.getAttribute("aria-label")).toBe("Son");
  });
  it("cadre bas : les réponses du Quiz restent sur deux colonnes, de 64 px, et la hauteur seule décide du repli", () => {
    const bas = CSS.match(/@media\s*\(max-height:\s*(\d+)px\)\s*\{([\s\S]*?\})\s*\}/)?.[2] ?? "";
    expect(bas).toMatch(/\.rb-quiz-reponse\s*\{[^}]*min-height:\s*64px/);
    expect(CSS).toMatch(/@media\s*\(max-width:\s*520px\)\s*and\s*\(min-height:\s*481px\)\s*\{\s*\.rb-quiz-reponses/);
    expect(CSS).not.toMatch(/@media\s*\(max-width:\s*640px\)/);
  });
  it("« Je savais » est neutre avant le choix, comme « À revoir » (mineur)", () => {
    expect(decl('.rb-cartes-bouton[data-cartes="savais"]')).not.toMatch(/#27AE60/i);
  });
  it("la coche d'une réponse révélée remplace le numéro (mineur)", () => {
    expect(decl(".rb-quiz-reponse:has(> .rb-act-marque) .rb-quiz-num")).toMatch(/display:\s*none/);
    expect(decl(".rb-act-solution .rb-act-marque")).toMatch(/#27AE60/i);
  });
});
