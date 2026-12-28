import { describe, expect, it } from "vitest";
import { CLASS_TOOLS, SEARCH_ONLY } from "../class-tools";
import { classToolMatches, matches, namedFirst, searchable, USAGE_WORDS } from "./tool-search";

const found = (q: string) => CLASS_TOOLS.filter((c) => classToolMatches(c, q)).map((c) => c.item.id);

describe("OT58 : recherche d'un outil", () => {
  it("accents, majuscules et apostrophes ne comptent pas ; tous les mots doivent y être", () => {
    expect(searchable("L’Équerre")).toBe("l equerre");
    expect(matches("rebours compte", "Minuteur compte à rebours")).toBe(true);
    expect(matches("compte lapin", "compte à rebours")).toBe(false);
    expect(matches("  ", "quoi que ce soit")).toBe(true);
  });
  it.each([
    ["compte à rebours", "timer"], ["temps restant", "timer"], ["désigner un élève", "name-draw"], ["cacher la réponse", "curtain"],
    ["mesurer un angle", "protractor"], ["cercle", "compass"], ["agrandir", "magnifier"], ["filmer", "record"], ["enregistrer en vidéo", "record"], ["internet", "web-page"],
    ["angle droit", "set-square"], ["euros", "money"], ["dollar", "money"], ["livre", "money"], ["yen", "money"], ["yuan", "money"], ["roupie", "money"], ["rouble", "money"], ["pence", "money"], ["post-it", "sticky-note"], ["plein écran", "present"], ["surface", "grid-zone"],
  ])("« %s » mène à %s", (q, id) => expect(found(q)).toContain(id));
  it("OT37 : « Bloc de code » n'est pas trouvé, il se met dans une barre depuis le profil", () => {
    for (const q of ["bloc de code", "programmer"]) expect(found(q)).toEqual([]);
  });
  it("chaque outil a ses mots d'usage", () => {
    for (const c of [...CLASS_TOOLS, ...SEARCH_ONLY]) expect(USAGE_WORDS[c.item.id], c.item.id).toBeTruthy();
    expect(Object.keys(USAGE_WORDS).sort()).toEqual([...CLASS_TOOLS, ...SEARCH_ONLY].map((c) => c.item.id).sort());
  });
});

describe("OT58 : le nom cherché passe avant les mots d'usage", () => {
  it.each(CLASS_TOOLS.map((c) => [c.item.label]))("« %s » : son outil est le premier", (label) => {
    const ranked = namedFirst(CLASS_TOOLS.filter((c) => classToolMatches(c, label)), label);
    expect(ranked[0]!.item.label).toBe(label);
  });
});
