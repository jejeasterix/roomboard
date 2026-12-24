// @vitest-environment happy-dom
import { cleanup, fireEvent, render } from "@solidjs/testing-library";
import { afterEach, describe, expect, it, vi } from "vitest";
import { FrameNamePopover } from "./FrameNamePopover";

afterEach(cleanup);

function mount(value = "Diapo 1", submitResult?: boolean) {
  const submit = vi.fn(() => submitResult);
  const close = vi.fn();
  const r = render(() => <FrameNamePopover value={value} submit={submit} close={close} />);
  const input = (): HTMLInputElement => r.container.querySelector<HTMLInputElement>("[data-frame-name] input")!;
  return { ...r, submit, close, input };
}

describe("OI68 FrameNamePopover (T7)", () => {
  it("OI68 montage : le champ a le focus, porte la valeur et son nom accessible", () => {
    const m = mount("Fractions");
    expect(document.activeElement).toBe(m.input());
    expect(m.input().value).toBe("Fractions");
    expect(m.input().getAttribute("aria-label")).toBe("Nom de la diapo");
    expect(m.input().maxLength).toBe(10000);
  });
  it("OI68 Entrée valide le texte", () => {
    const m = mount();
    m.input().value = "Les fractions";
    fireEvent.input(m.input());
    fireEvent.keyDown(m.input(), { key: "Enter" });
    expect(m.submit).toHaveBeenCalledWith("Les fractions");
  });
  it("OI68 Échap ferme sans submit", () => {
    const m = mount();
    fireEvent.keyDown(m.input(), { key: "Escape" });
    expect(m.close).toHaveBeenCalledTimes(1);
    expect(m.submit).not.toHaveBeenCalled();
  });
  it("OI68 appui dehors ferme ; appui dedans non", () => {
    const m = mount();
    fireEvent.pointerDown(m.input());
    expect(m.close).not.toHaveBeenCalled();
    fireEvent.pointerDown(document.body);
    expect(m.close).toHaveBeenCalledTimes(1);
  });
  it("OI68 le bouton Valider (≥ 44 px par la classe) écrit aussi", () => {
    const m = mount();
    m.input().value = "Les fractions";
    fireEvent.click(m.container.querySelector("[data-frame-name-ok]")!);
    expect(m.submit).toHaveBeenCalledWith("Les fractions");
  });
  it("OS18 : appui dehors après saisie : le nom est écrit, puis l'îlot se ferme", () => {
    const m = mount();
    m.input().value = "Les fractions";
    fireEvent.pointerDown(document.body);
    expect(m.submit).toHaveBeenCalledWith("Les fractions");
    expect(m.close).toHaveBeenCalledTimes(1);
  });
  it("OS18 : Entrée ou Valider sur un champ non modifié : ferme sans écrire, le nom automatique n'est pas figé", () => {
    const m = mount();
    fireEvent.keyDown(m.input(), { key: "Enter" });
    fireEvent.click(m.container.querySelector("[data-frame-name-ok]")!);
    expect(m.submit).not.toHaveBeenCalled();
    expect(m.close).toHaveBeenCalledTimes(2);
  });
  it("Ctrl+S : le nom saisi est écrit avant que l'enregistrement de la fenêtre n'encode (reste d'OS4)", () => {
    const m = mount();
    m.input().value = "Les fractions";
    const seen: number[] = [];
    const save = (): number => seen.push(m.submit.mock.calls.length);
    window.addEventListener("keydown", save);
    fireEvent.keyDown(m.input(), { key: "s", ctrlKey: true });
    window.removeEventListener("keydown", save);
    expect(m.submit).toHaveBeenCalledWith("Les fractions");
    expect(seen).toEqual([1]);
  });
  it("raccourci de fichier sur un champ non modifié : le nom automatique n'est pas figé", () => {
    const m = mount();
    fireEvent.keyDown(m.input(), { key: "s", ctrlKey: true });
    expect(m.submit).not.toHaveBeenCalled();
    expect(m.close).toHaveBeenCalledTimes(1);
  });
  it("raccourci de fichier avec le focus sur « Valider » : le nom est écrit, une seule fois", () => {
    const m = mount();
    m.input().value = "Les fractions";
    fireEvent.keyDown(m.container.querySelector("[data-frame-name-ok]")!, { key: "s", ctrlKey: true });
    expect(m.submit).toHaveBeenCalledTimes(1);
    expect(m.submit).toHaveBeenCalledWith("Les fractions");
  });
});
