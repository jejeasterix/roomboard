// @vitest-environment happy-dom
import { cleanup, fireEvent, render } from "@solidjs/testing-library";
import { createSignal } from "solid-js";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { LectureTexte } from "./LectureTexte";

afterEach(cleanup);

describe("LectureTexte (OI77, D9)", () => {
  it("rien quand aucune lecture", () => {
    const r = render(() => <LectureTexte etat={() => ({ enCours: false, pourcent: 0 })} annuler={() => undefined} />);
    expect(r.container.querySelector('[role="status"]')).toBeNull();
  });
  it("îlot en role=status : texte et pourcentage, bouton Annuler", () => {
    const [etat, setEtat] = createSignal({ enCours: true, pourcent: 12 });
    const annuler = vi.fn();
    const r = render(() => <LectureTexte etat={etat} annuler={annuler} />);
    const s = r.container.querySelector('[role="status"]')!;
    expect(s.textContent).toContain("Lecture du texte en cours…");
    expect(s.textContent).toContain("12 %");
    setEtat({ enCours: true, pourcent: 80 });
    expect(s.textContent).toContain("80 %");
    const b = r.getByRole("button", { name: "Annuler" });
    expect(b.tagName).toBe("BUTTON");
    fireEvent.click(b);
    expect(annuler).toHaveBeenCalledTimes(1);
  });
  it("Échap annule aussi, seulement pendant la lecture", () => {
    const [etat, setEtat] = createSignal({ enCours: false, pourcent: 0 });
    const annuler = vi.fn();
    render(() => <LectureTexte etat={etat} annuler={annuler} />);
    fireEvent.keyDown(document, { key: "Escape" });
    expect(annuler).not.toHaveBeenCalled();
    setEtat({ enCours: true, pourcent: 1 });
    fireEvent.keyDown(document, { key: "Escape" });
    expect(annuler).toHaveBeenCalledTimes(1);
  });
  it("ne bloque pas le tableau et le bouton fait 48 px", () => {
    const css = readFileSync(join(__dirname, "lecture-texte.css"), "utf8");
    expect(css).toMatch(/\.rb-lecture-texte\s*\{[^}]*pointer-events:\s*none/);
    expect(css).toMatch(/\.rb-lecture-texte button\s*\{[^}]*min-block-size:\s*48px/);
  });
});
