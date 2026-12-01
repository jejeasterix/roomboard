import { describe, expect, it } from "vitest";
import type { Matrix } from "../core/api";
import fixture from "./fixtures/lignes-page-fr.json";
import { lignesVersCommandes, type LigneLue } from "./poser";
import { LANGUES, LANGUE_PAR_DEFAUT } from "./langues";
import { AUCUN_TEXTE, ECHEC_LECTURE } from "./messages";

const lignes: LigneLue[] = fixture.lignes;
const base = { page: "p1", matrix: [1, 0, 0, 1, 0, 0] as Matrix, largeurLue: fixture.largeurLue, hauteurLue: fixture.hauteurLue, displayW: fixture.largeurLue, displayH: fixture.hauteurLue, couleur: "#112233" };

describe("lignesVersCommandes (D6)", () => {
  it("la sortie réelle de la page propre donne un SetText par ligne, au coin haut-gauche, à la largeur de la ligne", () => {
    expect(lignes.length).toBeGreaterThan(10);
    const cmds = lignesVersCommandes(lignes, base);
    expect(cmds).toHaveLength(lignes.length);
    const [c, l] = [cmds[0]!, lignes[0]!];
    expect(c).toMatchObject({ type: "SetText", page: "p1", id: null, x: l.x, y: l.y, content: l.texte, color: "#112233", boxWidth: l.w * 1.1 });
    expect(c.size).toBeCloseTo(0.8 * l.h, 6);
    expect(c.boxHeight).toBeGreaterThanOrEqual(c.size);
  });

  it("passe par la matrice : échelle de l'image affichée et translation", () => {
    // image lue 1240 px affichée sur 620 unités locales, matrice ×2 puis décalage (100, 50) : monde = pixels + (100, 50)
    const m: Matrix = [2, 0, 0, 2, 100, 50];
    const cmds = lignesVersCommandes(lignes, { ...base, matrix: m, displayW: fixture.largeurLue / 2, displayH: fixture.hauteurLue / 2 });
    const l = lignes[1]!;
    expect(cmds[1]!.x).toBeCloseTo(l.x + 100, 6);
    expect(cmds[1]!.y).toBeCloseTo(l.y + 50, 6);
    expect(cmds[1]!.boxWidth).toBeCloseTo(l.w * 1.1, 6);
    expect(cmds[1]!.size).toBeCloseTo(0.8 * l.h, 6);
  });

  it("une image tournée : le coin passe par la matrice, le texte reste horizontal (taille et largeur en longueurs monde)", () => {
    const m: Matrix = [0, 1, -1, 0, 500, 0]; // quart de tour : (lx, ly) -> (-ly + 500, lx)
    const [c] = lignesVersCommandes([{ texte: "Bonjour", x: 10, y: 20, w: 100, h: 30, confiance: 90 }], { ...base, matrix: m, largeurLue: 200, hauteurLue: 100, displayW: 200, displayH: 100 });
    expect(c!.x).toBeCloseTo(450, 6); // coin minimal de la boîte monde de la ligne (de 450 à 480), pas l'image du coin haut-gauche
    expect(c!.y).toBeCloseTo(10, 6);
    expect(c!.boxWidth).toBeCloseTo(110, 6);
    expect(c!.size).toBeCloseTo(24, 6);
  });

  it("ignore les lignes vides, blanches ou de confiance 0", () => {
    const l = (texte: string, confiance: number): LigneLue => ({ texte, x: 0, y: 0, w: 50, h: 10, confiance });
    const cmds = lignesVersCommandes([l("", 90), l("   ", 90), l("bruit", 0), l("vrai", 40)], base);
    expect(cmds.map((c) => c.content)).toEqual(["vrai"]);
  });

  it("aucune ligne : aucune commande", () => {
    expect(lignesVersCommandes([], base)).toEqual([]);
  });
});

describe("messages et langues (D10, D15)", () => {
  it("messages fixes en français", () => {
    expect(AUCUN_TEXTE).toBe("Aucun texte trouvé.");
    expect(ECHEC_LECTURE).toBe("La lecture du texte n'a pas abouti.");
  });
  it("deux langues, français par défaut", () => {
    expect(LANGUES.map((l) => l.code)).toEqual(["fra", "eng"]);
    expect(LANGUE_PAR_DEFAUT).toBe("fra");
  });
});

describe("lignesVersCommandes : coin minimal de la boîte monde (OI77, relecture 3)", () => {
  it("image retournée : le bloc se pose à gauche de la boîte monde de la ligne", () => {
    const m: Matrix = [-1, 0, 0, 1, 500, 0];
    const [c] = lignesVersCommandes([{ texte: "Bonjour", x: 10, y: 20, w: 100, h: 30, confiance: 90 }], { ...base, matrix: m, largeurLue: 200, hauteurLue: 100, displayW: 200, displayH: 100 });
    expect(c!.x).toBeCloseTo(390, 6);
    expect(c!.y).toBeCloseTo(20, 6);
  });
});
