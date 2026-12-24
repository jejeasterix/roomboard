// @vitest-environment happy-dom
// vocabulaire : essai de la page hôte d'un bloc de code, code et noms de fichier jamais montrés
import { describe, expect, it } from "vitest";
import page from "../../public/bloc-hote.html?raw";

/** Amorce de la page hôte, telle qu'embarquée, jouée contre un faux cadre opaque. */
const source = /<script>\n([\s\S]*)<\/script>/.exec(page)![1]!;

function mount(html: string): void {
  const listeners: Array<(e: unknown) => void> = [];
  const parent = { postMessage: () => undefined };
  const fake = { parent, addEventListener: (type: string, fn: (e: unknown) => void) => void (type === "message" && listeners.push(fn)) };
  new Function("self", "window", source)({ origin: "null" }, fake);
  for (const fn of listeners) fn({ source: parent, data: { rb: 1, type: "code", actif: true, html, css: "", js: "" } });
}

describe("scripts du HTML d'un bloc (X1-9)", () => {
  it("un script de données garde son identifiant, son type et son texte", () => {
    mount('<script type="application/json" id="donnees">{"a":1}</script>');
    const s = document.getElementById("donnees")!;
    expect(s.getAttribute("type")).toBe("application/json");
    expect(JSON.parse(s.textContent!)).toEqual({ a: 1 });
  });
  it("un script JavaScript recréé garde ses attributs, sans reprendre src", () => {
    mount('<script id="calcul" data-n="2" src="data:text/javascript,1">let x = 1;</script>');
    const s = document.getElementById("calcul")!;
    expect(s.getAttribute("data-n")).toBe("2");
    expect(s.hasAttribute("src")).toBe(false);
  });
});
