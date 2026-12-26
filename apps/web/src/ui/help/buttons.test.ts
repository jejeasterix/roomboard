// @vitest-environment happy-dom
import { describe, expect, it } from "vitest";
import { ICONS } from "../icons";
import * as table from "../shortcuts";
import type { GridGesture } from "../shortcuts";
import { NO_PICTURE } from "./pictures";
import { buttonIcon, keyGroups, keyPieces, pieces, rowIcon } from "./buttons";

const GESTURES = Object.entries(table).filter(([n]) => n.endsWith("_GESTURES")).flatMap(([, rows]) => rows as unknown as readonly GridGesture[]);
const caps = (t: string) => keyPieces(t).filter((p) => p.key).map((p) => p.text);
/** Entre guillemets, mais pas un bouton : un titre de réglage, un curseur, un mot écrit sur la page. */
const NOT_BUTTONS = ["Quadrillage", "Écartement", "Dépliage", "Ombre", "Bonus", "Courbes", "+6", "−2", "pour jouer", "Disposition"];

describe("OT75 : boutons et touches des phrases de l'Aide", () => {
  it("chaque nom entre guillemets est un bouton connu, ou listé comme n'en étant pas un", () => {
    const unknown = GESTURES.flatMap((g) => [...g.touch.matchAll(/« ([^»]+) »/g)].map((m) => m[1]!).filter((l) => buttonIcon(l, g.id) === undefined && !NOT_BUTTONS.includes(l)).map((l) => `${g.id} : ${l}`));
    expect(unknown).toEqual([]);
  });
  it("chaque icône citée existe", () => {
    for (const g of GESTURES) for (const p of pieces(g.touch, g.id)) if (p.icon) expect(Object.hasOwn(ICONS, p.icon), `${g.id} ${p.icon}`).toBe(true);
    for (const s of table.SHORTCUTS) { const i = rowIcon(s.id); if (i !== null) expect(Object.hasOwn(ICONS, i), s.id).toBe(true); }
  });
  it("couper une phrase ne perd rien", () => {
    for (const g of GESTURES) {
      expect(pieces(g.touch, g.id).map((p) => p.text).join("")).toBe(g.touch);
      expect(keyPieces(g.keys).map((p) => p.text).join("")).toBe(g.keys);
    }
  });
  it("un geste sans dessin parce qu'il n'est qu'un bouton montre bien un bouton", () => {
    for (const g of GESTURES) if (NO_PICTURE[g.id]?.startsWith("Un bouton")) expect(pieces(g.touch, g.id).some((p) => p.icon !== undefined), g.id).toBe(true);
  });
  it("le même mot suit son geste : « Ranger » est un mot pour les dés, une croix pour le projecteur", () => {
    expect(buttonIcon("Ranger", "chance-tidy")).toBeNull();
    expect(buttonIcon("Ranger", "cover-away")).toBe("close");
    expect(pieces("Outil Sélection : toucher").map((p) => p.icon)).toEqual(["select", undefined]);
  });
  it("l'icône est celle du bouton réel : masquer une courbe, vérifier, passer à la suite", () => {
    const curve = GESTURES.find((g) => g.id === "curve-list")!;
    expect(pieces(curve.touch, curve.id).map((p) => p.icon).filter((i) => i !== undefined)).toEqual(["eye-off", "trash"]);
    expect([buttonIcon("Vérifier"), buttonIcon("Suivant"), buttonIcon("Cadre A4 paysage"), buttonIcon("Sur cette page")]).toEqual(["check", "arrow-right", "rectangle-horizontal", "image-plus"]);
  });
  it("macOS : « Alt tenu » s'écrit comme les autres touches", () => {
    expect(table.macKeys("Alt+G allume ou éteint ; Alt tenu coupe", true)).toBe("⌥G allume ou éteint ; ⌥ tenu coupe");
  });
  it("touches : combinaisons, flèches, lettres et signes ; ni les mots, ni les nombres", () => {
    expect(caps("Ctrl+Maj+=")).toEqual(["Ctrl", "Maj", "="]);
    expect(caps("Ctrl+.")).toEqual(["Ctrl", "."]);
    expect(caps("⌘⇧S")).toEqual(["⌘", "⇧", "S"]);
    expect(caps("J, Q, U, C")).toEqual(["J", "Q", "U", "C"]);
    expect(caps("+ −")).toEqual(["+", "−"]);
    expect(caps("Espace + glisser")).toEqual(["Espace"]);
    expect(caps("Tab jusqu'à la poignée, flèches 16 px, Maj + flèches 64 px")).toEqual(["Tab", "Maj"]);
    expect(caps("Alt+G allume ou éteint ; Alt tenu coupe l'aimant")).toEqual(["Alt", "G", "Alt"]);
    expect(caps("B au départ, flèches, B à l'arrivée ; Échap retire le départ")).toEqual(["B", "B", "Échap"]);
    expect(caps("V pour Vrai, F pour Faux")).toEqual(["V", "F"]);
    expect(caps("1 à 4 choisit la réponse, Entrée vérifie")).toEqual(["1", "4", "Entrée"]);
    expect(caps("X ; − et + : 10 × 10, puis la table de 1 à 10")).toEqual(["X", "−", "+"]);
    expect(caps("↑ ↓ ← →, Maj : 1 cm")).toEqual(["↑", "↓", "←", "→", "Maj"]);
    expect(caps("Chiffres, + - * /, ( ), %, ^")).toEqual(["+", "-", "*", "/", "%", "^"]);
    expect(caps("← →, sur la réglette : un pas de 5 %")).toEqual(["←", "→"]);
    expect(caps("?")).toEqual(["?"]);
    expect(keyGroups("Alt+T, Alt+Maj+T (15°)").map((g) => g.map((p) => p.text).join(""))).toEqual(["Alt+T", ", ", "Alt+Maj+T", " (15°)"]);
    expect(caps("0")).toEqual(["0"]);
  });
});
