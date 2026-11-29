// @vitest-environment happy-dom
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { cleanup, fireEvent, render } from "@solidjs/testing-library";
import { afterEach, describe, expect, it, vi } from "vitest";
import { HelpPanel } from "./HelpPanel";
import { INSTRUMENT_GESTURES, MATHS_GESTURES, SHORTCUTS } from "./shortcuts";

afterEach(cleanup);

describe("HelpPanel", () => {
  it("Aide liste Dupliquer et Ctrl+D", () => {
    const { container } = render(() => <HelpPanel close={() => undefined} />);
    const root = container.querySelector('[data-panel-aide], [data-panel="aide"]')!;
    expect(root).not.toBeNull();
    expect(root.textContent).toContain("Dupliquer");
    expect(root.textContent).toContain("Ctrl+D");
  });
  it("Aide lit SHORTCUTS : une ligne par raccourci, groupes dans l'ordre de la table", () => {
    const { container } = render(() => <HelpPanel close={() => undefined} />);
    const rows = [...container.querySelectorAll("[data-shortcut-id]")].map((r) => r.getAttribute("data-shortcut-id"));
    expect(rows).toEqual(SHORTCUTS.map((s) => s.id));
    const groups = [...container.querySelectorAll("[data-group]")].map((g) => g.getAttribute("data-group"));
    // OH45 (#31) : la section « Instruments » (table des gestes) suit les groupes de la table.
    expect(groups).toEqual([...new Set(SHORTCUTS.map((s) => s.group)), "Instruments", "Maths"]);
  });
  it("OH45 (#31) : section « Instruments » : une ligne par geste, doigt puis clavier ; « Règle — J » dans Outils", () => {
    render(() => <HelpPanel close={() => undefined} />);
    const rows = document.querySelectorAll("[data-group='Instruments'] [data-gesture-id]");
    expect(rows).toHaveLength(INSTRUMENT_GESTURES.length);
    const stretch = document.querySelector("[data-gesture-id='stretch']")!;
    expect(stretch.textContent).toContain("Rallonger");
    expect(stretch.textContent).toContain("Glisser un bout de la règle");
    expect(document.querySelector("[data-gesture-id='next-edge']")!.textContent).toContain("Maj+Entrée");
    for (const [id, label, letter] of [["ruler", "Règle", "J"], ["set-square", "Équerre", "Q"], ["protractor", "Rapporteur", "U"], ["compass", "Compas", "C"]]) {
      const li = document.querySelector(`[data-shortcut-id='${id}']`)!;
      expect(li.textContent).toContain(label);
      expect(li.querySelector("kbd")!.textContent).toBe(letter);
    }
  });
  it("OH46 : section « Maths » : Exposant, Indice, Symbole, Calculatrice, Déplacer la calculatrice, doigt puis clavier", () => {
    render(() => <HelpPanel close={() => undefined} />);
    expect(document.querySelectorAll("[data-group='Maths'] [data-gesture-id]")).toHaveLength(MATHS_GESTURES.length);
    const text = (id: string) => document.querySelector(`[data-group='Maths'] [data-gesture-id='${id}']`)!.textContent!;
    for (const [id, label, touch, keys] of [
      ["superscript", "Exposant", "x² dans la rangée Format", "Ctrl+Maj+="],
      ["subscript", "Indice", "x₂", "Ctrl+="],
      ["symbol", "Symbole", "Toucher un symbole de la rangée", "Entrée ; Échap range la rangée"],
      ["calculator", "Calculatrice", "onglet Maths", "N"],
      ["move-calculator", "Déplacer la calculatrice", "Glisser sa barre", "Tab jusqu'à la barre"],
    ] as const) for (const part of [label, touch, keys]) expect(text(id), id).toContain(part);
    expect(document.querySelector("[data-shortcut-id='calculator'] kbd")!.textContent).toBe("N");
  });
  it("OH46 M4 : lignes « Formule » de la section « Maths », doigt puis clavier ; Entrée dans les raccourcis", () => {
    render(() => <HelpPanel close={() => undefined} />);
    const text = (id: string) => document.querySelector(`[data-group='Maths'] [data-gesture-id='${id}']`)!.textContent!;
    for (const [id, label, touch, keys] of [
      ["formula", "Formule", "onglet Maths, puis toucher la page", "Entrée"],
      ["formula-fraction", "Fraction", "a/b", "/"],
      ["formula-power", "Exposant d'une formule", "x²", "^"],
      ["formula-root", "Racine", "√", "Alt+R"],
      ["formula-boxes", "Passer d'une case à l'autre", "Toucher la case", "← →"],
      ["formula-done", "Terminer", "Terminé", "Échap"],
      ["formula-edit", "Modifier une formule", "Double toucher", "Entrée sur la formule choisie"],
    ] as const) for (const part of [label, touch, keys]) expect(text(id), id).toContain(part);
    expect(document.querySelector("[data-shortcut-id='formula-edit'] kbd")!.textContent).toBe("Entrée");
  });
  it("bouton Fermer ≥ 44 px (classe de cible tactile) ferme", () => {
    const close = vi.fn();
    const { container } = render(() => <HelpPanel close={close} />);
    fireEvent.click(container.querySelector("button[data-help-close]")!);
    expect(close).toHaveBeenCalled();
  });
  it("bouton Fermer : la règle de rb.css lui donne au moins 44 px, par --rb-btn-s qui vaut 44 px", () => {
    const css = readFileSync(join(__dirname, "rb.css"), "utf8");
    const rule = /\.rb-help-close\s*\{([^}]*)\}/.exec(css)?.[1] ?? "";
    expect(rule).toMatch(/min-width:\s*var\(--rb-btn-s\)/);
    expect(rule).toMatch(/min-height:\s*var\(--rb-btn-s\)/);
    expect(/--rb-btn-s:\s*(\d+)px/.exec(css)?.[1]).toBe("44");
    const { container } = render(() => <HelpPanel close={() => undefined} />);
    expect(container.querySelector("button[data-help-close]")!.classList.contains("rb-help-close")).toBe(true);
  });
});
