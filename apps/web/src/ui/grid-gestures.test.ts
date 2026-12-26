// @vitest-environment happy-dom
import { cleanup, render } from "@solidjs/testing-library";
import { afterEach, describe, expect, it } from "vitest";
import { HelpPanel } from "./HelpPanel";
import { GRID_GESTURES, SHORTCUTS } from "./shortcuts";
afterEach(cleanup);
/** Outils du chantier OG73 livrés à ce lot ; L2 à L4 ajoutent leur id ici. */
const EXPECTED = ["align", "fill-cells", "drag-copy", "mirror", "hide", "point", "grid-zone", "grid-zone-pattern"]; // OK25 : zone quadrillée
describe("Aide — outils de la grille (OG73, D36)", () => {
  it("OG73 T7 : une ligne par outil, geste au doigt et touches non vides, ids uniques, hors de SHORTCUTS", () => {
    expect(GRID_GESTURES.map((g) => g.id)).toEqual(EXPECTED);
    for (const g of GRID_GESTURES) expect([g.label, g.touch, g.keys].every((t) => t.trim() !== "")).toBe(true);
    expect(SHORTCUTS.some((s) => EXPECTED.includes(s.id))).toBe(false);
  });
  it("OG73 T7 : HelpPanel montre « Outils de la grille » avec chaque ligne", () => {
    const { container } = render(() => HelpPanel({ close: () => undefined }));
    const box = container.querySelector("[data-grid-gestures]")!;
    expect(box.textContent).toContain("Outils de la grille");
    expect([...box.querySelectorAll("[data-gesture-id]")].map((r) => r.getAttribute("data-gesture-id"))).toEqual(EXPECTED);
    expect(box.textContent).toContain("Colorier des cases");
  });
});

describe("Aide — Point du Repère (OG73 L4)", () => {
  it("OG73 T19 : ligne « Point », doigt et clavier", () => {
    const p = GRID_GESTURES.find((g) => g.id === "point")!;
    expect(p.label).toBe("Point");
    expect(p.touch).toBe("Outil Point, rangé avec Ligne : toucher un nœud ; sur un repère, glisser l'origine pour la déplacer");
    expect(p.keys).toBe("Flèches pour choisir le nœud, Entrée pose le point, Maj+Entrée pose l'origine");
  });
});
