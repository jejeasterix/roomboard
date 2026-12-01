// @vitest-environment happy-dom
import { cleanup, fireEvent, render } from "@solidjs/testing-library";
import { afterEach, describe, expect, it, vi } from "vitest";
import { defaultSolid, type SolidKind, type SolidSpec } from "../engine/maths/solids";
import { SolidBar } from "./SolidBar";

afterEach(cleanup);

function setup(kind: SolidKind = "cube", over: Partial<SolidSpec> = {}) {
  const controls = { toggleHidden: vi.fn(), toggleColored: vi.fn(), front: vi.fn(), unfold: vi.fn(), previewUnfold: vi.fn(), commitUnfold: vi.fn(), stepUnfold: vi.fn(), netPage: vi.fn(), requested: vi.fn<() => number | null>(() => null) };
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
  it("OH49 M14 Prisme : « Déplier » grisé, phrase « Seuls le cube et le pavé se déplient. »", () => {
    const a = setup("prism");
    expect(a.q("unfold").disabled).toBe(true);
    expect(a.container.querySelector('[data-solid="unfold-note"]')!.textContent).toBe("Seuls le cube et le pavé se déplient.");
    const b = setup("cube");
    expect(b.q("unfold").disabled).toBe(false);
    expect(b.container.querySelector('[data-solid="unfold-note"]')).toBeNull();
  });
  it("OH49 M14 cube replié : « Déplier » actif appelle unfold(1) ; déplié (unfold 1) : « Replier » appelle unfold(0), réglette à 100", () => {
    const a = setup("cube");
    expect(a.q("unfold").textContent).toBe("Déplier");
    fireEvent.click(a.q("unfold"));
    expect(a.controls.unfold).toHaveBeenCalledWith(1);
    const b = setup("cuboid", { unfold: 1 });
    expect(b.q("unfold").textContent).toBe("Replier");
    expect((b.q("unfold-range") as unknown as HTMLInputElement).value).toBe("100");
    fireEvent.click(b.q("unfold"));
    expect(b.controls.unfold).toHaveBeenCalledWith(0);
  });
  it("OH49 M14 deux D rapides : le second replie (la dernière demande, pas le réglage écrit encore replié)", () => {
    const a = setup("cube");
    fireEvent.click(a.q("unfold"));
    a.controls.requested.mockReturnValue(1); // la demande de dépliage n'est pas encore écrite : spec.unfold reste 0
    fireEvent.click(a.q("unfold"));
    expect(a.controls.unfold.mock.calls).toEqual([[1], [0]]);
  });
  it("OH49 M14 réglette : input → previewUnfold(0,5), change → commitUnfold(0,5) une fois", () => {
    const a = setup("cube");
    const r = a.q("unfold-range") as unknown as HTMLInputElement;
    r.value = "50";
    fireEvent.input(r);
    expect(a.controls.previewUnfold).toHaveBeenCalledWith(0.5);
    expect(a.controls.commitUnfold).not.toHaveBeenCalled();
    fireEvent.change(r);
    expect(a.controls.commitUnfold.mock.calls).toEqual([[0.5]]);
  });
  it("OH49 M14 clavier dans le panneau : D → unfold(1) puis unfold(0) ; → → ← → stepUnfold(1, 1, −1) ; touches arrêtées (stopPropagation), réglette comprise", () => {
    const a = setup("cube");
    const seen = vi.fn();
    a.container.addEventListener("keydown", seen);
    const press = (el: Element, key: string): boolean => fireEvent.keyDown(el, { key, bubbles: true });
    press(a.q("front"), "d");
    const b = setup("cube", { unfold: 1 });
    press(b.q("front"), "D");
    expect(a.controls.unfold).toHaveBeenCalledWith(1);
    expect(b.controls.unfold).toHaveBeenCalledWith(0);
    const win = vi.fn();
    window.addEventListener("keydown", win);
    press(a.q("front"), "ArrowRight");
    press(a.q("front"), "ArrowRight");
    press(a.q("unfold-range"), "ArrowLeft");
    expect(a.controls.stepUnfold.mock.calls).toEqual([[1], [1], [-1]]);
    expect(win).not.toHaveBeenCalled();
    window.removeEventListener("keydown", win);
  });
  it("OH49 M14 touche tenue (répétition) : D et flèches arrêtées sans être traitées deux fois, réglette au pas de 5 %", () => {
    const a = setup("cube");
    const win = vi.fn();
    window.addEventListener("keydown", win);
    for (const key of ["d", "ArrowLeft", "ArrowRight"]) {
      const notPrevented = fireEvent.keyDown(a.q("front"), { key, repeat: true, bubbles: true, cancelable: true });
      expect(notPrevented).toBe(false);
    }
    expect(a.controls.unfold).not.toHaveBeenCalled();
    expect(a.controls.stepUnfold).not.toHaveBeenCalled();
    expect(win).not.toHaveBeenCalled();
    window.removeEventListener("keydown", win);
    expect(a.q("unfold-range").getAttribute("step")).toBe("5");
  });
  it("OH49 M14 prisme : D et flèches sans effet, touches laissées passer", () => {
    const a = setup("prism");
    const win = vi.fn();
    window.addEventListener("keydown", win);
    fireEvent.keyDown(a.q("front"), { key: "d", bubbles: true });
    fireEvent.keyDown(a.q("front"), { key: "ArrowRight", bubbles: true });
    expect(a.controls.unfold).not.toHaveBeenCalled();
    expect(a.controls.stepUnfold).not.toHaveBeenCalled();
    expect(win).toHaveBeenCalledTimes(2);
    window.removeEventListener("keydown", win);
  });
  it("OH49 M14 Languettes allumé par défaut ; « Patron à imprimer » appelle netPage(true), puis netPage(false) une fois éteint", () => {
    const a = setup("cube");
    expect(a.q("tabs").getAttribute("aria-pressed")).toBe("true");
    expect(a.q("net").textContent).toBe("Patron à imprimer");
    fireEvent.click(a.q("net"));
    fireEvent.click(a.q("tabs"));
    expect(a.q("tabs").getAttribute("aria-pressed")).toBe("false");
    fireEvent.click(a.q("net"));
    expect(a.controls.netPage.mock.calls).toEqual([[true], [false]]);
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
  it("OH49 M14 clavier : après D dans le panneau, le panneau redessiné rend le focus à la même commande", () => {
    const a = setup("cube");
    a.q("hidden").focus();
    fireEvent.keyDown(a.q("hidden"), { key: "d", bubbles: true });
    cleanup();
    const b = setup("cube");
    expect(document.activeElement).toBe(b.q("hidden"));
  });
  it("OH49 au doigt : aucun focus pris au redessin", () => {
    const a = setup("cube");
    fireEvent.click(a.q("colored"), { detail: 1 });
    cleanup();
    const b = setup("cube");
    expect(document.activeElement).not.toBe(b.q("colored"));
  });
});
