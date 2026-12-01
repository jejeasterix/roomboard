// Garde du jeu : le code livré dans public/activites n'écrit jamais de balises à partir d'un texte de réglage.
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const RACINE = fileURLToPath(new URL("../../public/activites", import.meta.url));
function fichiersJs(dir: string): string[] {
  return readdirSync(dir).flatMap((n) => {
    const p = join(dir, n);
    return statSync(p).isDirectory() ? fichiersJs(p) : p.endsWith(".js") ? [p] : [];
  });
}

describe("jeu des activités : texte seul", () => {
  const fichiers = fichiersJs(RACINE);
  it("le moteur et le plateau Quiz sont bien dans le dossier lu", () => {
    const noms = fichiers.map((f) => f.slice(RACINE.length + 1));
    expect(noms).toContain("moteur/1/moteur.js");
    expect(noms).toContain("quiz/1/quiz.js");
  });
  it("aucun innerHTML, outerHTML, insertAdjacentHTML ni document.write dans public/activites/**/*.js", () => {
    const interdit = /innerHTML|outerHTML|insertAdjacentHTML|document\s*\.\s*write/;
    const fautifs = fichiers.filter((f) => interdit.test(readFileSync(f, "utf8")));
    expect(fautifs).toEqual([]);
  });
});
