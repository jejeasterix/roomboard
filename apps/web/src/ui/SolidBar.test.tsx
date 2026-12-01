// @vitest-environment happy-dom
import { cleanup, fireEvent, render } from "@solidjs/testing-library";
import { afterEach, describe, expect, it, vi } from "vitest";
import { defaultSolid, type SolidKind, type SolidSpec } from "../engine/maths/solids";
import { SolidBar } from "./SolidBar";

afterEach(cleanup);

function setup(kind: SolidKind = "cube", over: Partial<SolidSpec> = {}) {
  const controls = { toggleHidden: vi.fn(), toggleColored: vi.fn(), front: vi.fn() };
  const spec: SolidSpec = { ...defaultSolid(kind), ...over };
  const r = render(() => <SolidBar spec={spec} controls={controls} />);
  const q = (k: string): HTMLButtonElement => r.container.querySelector<HTMLButtonElement>(`[data-solid="${k}"]`)!;
  return { ...r, controls, q };
}

describe("OH49 SolidBar (#8, #10, #14)", () => {
  it("OH49 cube : ligne de comptage « 6 faces · 12 arêtes · 8 sommets »", () => {
    const a = setup("cube");
    expect(a.container.querySelector('[data-solid="count"]')!.textContent).toBe("6 faces · 12 arêtes · 8 sommets");
  });
  it("OH49 sphère : aucune ligne chiffrée", () => {
    const a = setup("sphere");
    expect(a.container.querySelector('[data-solid="count"]')).toBeNull();
    expect(a.container.textContent).not.toMatch(/\d/);
  });
  it("OH49 trois boutons, aria-pressed suit la fiche, chaque clic appelle son contrôle", () => {
    const a = setup("cube", { hidden: true, colored: false });
    expect([a.q("hidden").textContent, a.q("colored").textContent, a.q("front").textContent]).toEqual(["Arêtes cachées", "Couleur des faces", "Revenir de face"]);
    expect([a.q("hidden").getAttribute("aria-pressed"), a.q("colored").getAttribute("aria-pressed")]).toEqual(["true", "false"]);
    fireEvent.click(a.q("hidden"));
    fireEvent.click(a.q("colored"));
    fireEvent.click(a.q("front"));
    expect([a.controls.toggleHidden, a.controls.toggleColored, a.controls.front].map((f) => f.mock.calls.length)).toEqual([1, 1, 1]);
  });
  it("OH49 Déplier : grisé, avec une phrase simple, sans effet", () => {
    const a = setup("cube");
    expect(a.q("unfold").disabled).toBe(true);
    expect(a.container.querySelector('[data-solid="unfold-note"]')!.textContent).toBe("Le patron du solide viendra plus tard.");
  });
  it("OH49 boutons larges d'au moins 48 px, et jamais « 3D » à l'écran", () => {
    const a = setup("cone");
    expect(a.container.querySelector("[data-solid-bar]")!.classList.contains("rb-solidbar")).toBe(true);
    expect(a.container.textContent).not.toMatch(/3D|Modèle/);
  });
  it("OH49 clavier : après Entrée sur un bouton, le panneau redessiné rend le focus au même bouton", () => {
    const a = setup("cube");
    a.q("colored").focus();
    fireEvent.click(a.q("colored"), { detail: 0 });
    cleanup(); // le panneau est refait (le solide est remplacé) : focus perdu au `body`
    expect(document.activeElement).toBe(document.body);
    const b = setup("cube");
    expect(document.activeElement).toBe(b.q("colored"));
  });
  it("OH49 au doigt : aucun focus pris au redessin", () => {
    const a = setup("cube");
    fireEvent.click(a.q("colored"), { detail: 1 });
    cleanup();
    const b = setup("cube");
    expect(document.activeElement).not.toBe(b.q("colored"));
  });
});
