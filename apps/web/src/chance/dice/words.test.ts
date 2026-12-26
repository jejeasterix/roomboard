import { describe, expect, it } from "vitest";
import { cleanWord, fitWord, WORD_MAX } from "./words";

describe("OT79 : mot sur une face", () => {
  it("nettoyé : espaces réunis, 20 caractères au plus, sans couper un caractère composé", () => {
    expect(cleanWord("  le   chat \n")).toBe("le chat");
    expect(cleanWord("a".repeat(40))).toHaveLength(WORD_MAX);
    expect([...cleanWord("🐱".repeat(30))]).toHaveLength(WORD_MAX);
  });
  it("un mot court tient sur une ligne ; plusieurs mots se rangent sur trois lignes au plus", () => {
    expect(fitWord("chat").lines).toEqual(["chat"]);
    expect(fitWord("raconte une histoire").lines).toEqual(["raconte", "une", "histoire"]);
    expect(fitWord("à a b c d e f g h i").lines.length).toBeLessThanOrEqual(3);
  });
  it("le texte se réduit pour tenir : largeur et hauteur de la face jamais dépassées", () => {
    for (const w of ["a", "chat", "MMMMMMMMMMMMMMMMMMMM", "anticonstitutionnel", "raconte une histoire", "il a vu le chat noir"]) {
      const f = fitWord(w);
      expect(f.width, w).toBeLessThanOrEqual(1 + 1e-9);
      expect(f.lines.length * f.size * 1.1, w).toBeLessThanOrEqual(1 + 1e-9);
      expect(f.lines.join(" ")).toBe(w);
    }
    expect(fitWord("chat").size).toBeGreaterThan(fitWord("anticonstitutionnel").size);
  });
  it("OT88 : même calcul dans une boîte large (nom tiré), taille bornée", () => {
    const f = fitWord("Marie-Charlotte Dupont-Lefèvre", 0.8, 0.3, 0.2);
    expect(f.lines).toEqual(["Marie-Charlotte", "Dupont-Lefèvre"]);
    expect(f.width).toBeLessThanOrEqual(0.8 + 1e-9);
    expect(f.lines.length * f.size * 1.1).toBeLessThanOrEqual(0.3 + 1e-9);
    expect(fitWord("Léa", 0.8, 0.3, 0.2).size).toBe(0.2);
  });
});
