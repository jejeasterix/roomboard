// @vitest-environment happy-dom
import { cleanup, fireEvent, render } from "@solidjs/testing-library";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { isPdfImportMode } from "../app/pdf-mode";
import { PDF_DIALOG_WORD_TITLE, PdfImportDialog, WORD_PAGE_DETAIL } from "./PdfImportDialog";

afterEach(cleanup);
const tick = (): Promise<void> => new Promise((r) => setTimeout(r, 0));
function setup(name?: string, word?: boolean) {
  const choose = vi.fn();
  const cancel = vi.fn();
  const r = render(() => <PdfImportDialog {...(name === undefined ? {} : { name })} {...(word === undefined ? {} : { word })} choose={choose} cancel={cancel} />);
  const q = <T extends Element = HTMLElement>(s: string): T => r.container.querySelector<T>(s)!;
  return { ...r, choose, cancel, q };
}

describe("boîte « Comment importer ce PDF ? » (OG99, D19, D20)", () => {
  it("D19 : titre, deux cartes, libellés et sous-textes mot pour mot, icônes text et wallpaper", () => {
    const { q, container } = setup();
    expect(q('[data-panel="pdf-import"]').getAttribute("role")).toBe("dialog");
    expect(q('[data-panel="pdf-import"]').getAttribute("aria-modal")).toBe("true");
    expect(q("h2").textContent).toBe("Comment importer ce PDF ?");
    expect([...container.querySelectorAll(".rb-radio-label")].map((e) => e.textContent)).toEqual(["Pouvoir modifier le texte et les images", "Garder la page telle quelle"]);
    expect([...container.querySelectorAll(".rb-radio-detail")].map((e) => e.textContent)).toEqual([
      "Le texte, les images et les formes deviennent modifiables. La mise en page peut un peu changer. Une page scannée est lue pour en tirer le texte.",
      "Chaque page arrive comme une image fidèle. Vous écrivez et dessinez par-dessus.",
    ]);
    expect(q('[data-choice="editable"] [data-icon="text"]')).not.toBeNull();
    expect(q('[data-choice="page"] [data-icon="wallpaper"]')).not.toBeNull();
    expect([q('[data-pdf-action="import"]').textContent, q('[data-pdf-action="cancel"]').textContent]).toEqual(["Importer", "Annuler"]);
  });
  it("D19 : nom du PDF montré sous le titre ; absent sans nom", () => {
    expect(setup("Cours.pdf").q(".rb-pdf-name").textContent).toBe("Cours.pdf");
    cleanup();
    expect(setup().q(".rb-pdf-name")).toBeNull();
  });
  it("D19 : « Pouvoir modifier le texte et les images » choisie et focalisée à l'ouverture", async () => {
    const { q } = setup();
    await tick();
    expect(q('[data-choice="editable"]').getAttribute("aria-checked")).toBe("true");
    expect(document.activeElement).toBe(q('[data-choice="editable"]'));
  });
  it("D20 : toucher « Importer » sans changer : choose('editable') une fois", () => {
    const { q, choose, cancel } = setup();
    fireEvent.click(q('[data-pdf-action="import"]'));
    expect(choose.mock.calls).toEqual([["editable"]]);
    expect(cancel).not.toHaveBeenCalled();
  });
  it("D20 : toucher « Garder la page telle quelle » la choisit ; « Importer » : choose('page')", () => {
    const { q, choose } = setup();
    fireEvent.click(q('[data-choice="page"]'));
    expect(q('[data-choice="page"]').getAttribute("aria-checked")).toBe("true");
    fireEvent.click(q('[data-pdf-action="import"]'));
    expect(choose.mock.calls).toEqual([["page"]]);
  });
  it("D20 : flèche bas sur la carte : l'autre carte choisie ; Entrée : choose('page')", async () => {
    const { q, choose } = setup();
    await tick();
    fireEvent.keyDown(q('[data-choice="editable"]'), { key: "ArrowDown" });
    await tick();
    expect(q('[data-choice="page"]').getAttribute("aria-checked")).toBe("true");
    fireEvent.keyDown(q('[data-choice="page"]'), { key: "Enter" });
    expect(choose.mock.calls).toEqual([["page"]]);
  });
  it("D20 : Entrée sur « Annuler » ou « Importer » : la boîte laisse faire le bouton (aucun choose sur le keydown)", () => {
    const { q, choose } = setup();
    fireEvent.keyDown(q('[data-pdf-action="cancel"]'), { key: "Enter" });
    fireEvent.keyDown(q('[data-pdf-action="import"]'), { key: "Enter" });
    expect(choose).not.toHaveBeenCalled();
  });
  it("D20 : Échap : cancel ; toucher le voile ne ferme pas", () => {
    const { q, cancel, choose } = setup();
    fireEvent.pointerDown(q(".rb-pdf-veil"));
    fireEvent.click(q(".rb-pdf-veil"));
    expect(cancel).not.toHaveBeenCalled();
    fireEvent.keyDown(q('[data-choice="editable"]'), { key: "Escape" });
    expect(cancel).toHaveBeenCalledTimes(1);
    expect(choose).not.toHaveBeenCalled();
  });
  it("D20 : toucher le voile garde le focus dans la boîte : sans cela il part sur body et Suppr atteint la sélection derrière (keydown de main.ts)", async () => {
    const { q } = setup();
    await tick();
    const card = q('[role="radio"][aria-checked="true"]');
    expect(document.activeElement).toBe(card);
    const veil = q(".rb-pdf-veil");
    expect(fireEvent.mouseDown(veil)).toBe(false); // défaut empêché : le navigateur ne déplace pas le focus
    card.blur(); // ce que fait le navigateur au toucher d'un élément non focalisable (compatibilité tactile comprise)
    fireEvent.pointerDown(veil);
    expect(document.activeElement).toBe(card);
    fireEvent.mouseDown(q(".rb-pdf-title")); // dans la boîte : rien d'empêché
    expect(fireEvent.mouseDown(q('[data-pdf-action="cancel"]'))).toBe(true);
  });
  it("D20 : Tab sur « Importer » revient à la carte choisie ; Maj+Tab sur la carte va à « Importer »", async () => {
    const { q } = setup();
    await tick();
    q('[data-pdf-action="import"]').focus();
    fireEvent.keyDown(q('[data-pdf-action="import"]'), { key: "Tab" });
    expect(document.activeElement).toBe(q('[data-choice="editable"]'));
    fireEvent.keyDown(q('[data-choice="editable"]'), { key: "Tab", shiftKey: true });
    expect(document.activeElement).toBe(q('[data-pdf-action="import"]'));
  });
  it("D20 : Entrée, Échap, flèches et Tab ne remontent pas au moteur ; Ctrl+S remonte", () => {
    const { q } = setup();
    const seen: string[] = [];
    const up = (e: KeyboardEvent): void => void seen.push(e.ctrlKey ? `Ctrl+${e.key}` : e.key);
    window.addEventListener("keydown", up);
    try {
      for (const key of ["Enter", "Escape", "ArrowDown", "Tab", " "]) fireEvent.keyDown(q('[data-choice="editable"]'), { key });
      fireEvent.keyDown(q('[data-choice="editable"]'), { key: "s", ctrlKey: true });
    } finally {
      window.removeEventListener("keydown", up);
    }
    expect(seen).toEqual(["Ctrl+s"]);
  });
  it("D19 : boutons de 48 px au moins, jetons de la charte (rb.css)", () => {
    const css = readFileSync(join(__dirname, "rb.css"), "utf8").replace(/\s+/g, " ");
    expect(css).toMatch(/\.rb-pdf-actions button \{[^}]*min-block-size: var\(--rb-btn-m\);/);
    expect(css).toMatch(/\.rb-pdf-import \{[^}]*background: var\(--rf-violet-600\);/);
    expect(css).toMatch(/\.rb-pdf-dialog \{[^}]*border-radius: var\(--rf-radius-xl\);[^}]*box-shadow: var\(--rf-shadow-modal\);/);
  });
  it("isPdfImportMode : editable et page seulement", () => {
    expect(["editable", "page", "objets", "", null].map(isPdfImportMode)).toEqual([true, true, false, false, false]);
  });
  it("OH69 (D11, D12) : word : titre « Comment importer ce document ? », nom dessous, libellés gardés, détail de « Garder la page telle quelle » allongé", async () => {
    const { q, container } = setup("cours.docx", true);
    expect(q("h2").textContent).toBe("Comment importer ce document ?");
    expect(q(".rb-pdf-name").textContent).toBe("cours.docx");
    expect([...container.querySelectorAll(".rb-radio-label")].map((e) => e.textContent)).toEqual(["Pouvoir modifier le texte et les images", "Garder la page telle quelle"]);
    expect([...container.querySelectorAll(".rb-radio-detail")].map((e) => e.textContent)).toEqual([
      "Le texte, les images et les formes deviennent modifiables. La mise en page peut un peu changer. Une page scannée est lue pour en tirer le texte.",
      "Chaque page arrive comme une image fidèle. Vous écrivez et dessinez par-dessus. « Modifier dans l'application d'origine » reste possible.",
    ]);
    await tick();
    expect(q('[data-choice="editable"]').getAttribute("aria-checked")).toBe("true");
    expect(document.activeElement).toBe(q('[data-choice="editable"]'));
  });
  it("OH69 (D11) : word absent ou faux : titre et détails du PDF inchangés", () => {
    for (const w of [undefined, false]) {
      const { q, container } = setup("x.docx", w);
      expect(q("h2").textContent).toBe("Comment importer ce PDF ?");
      expect([...container.querySelectorAll(".rb-radio-detail")].map((e) => e.textContent)[1]).toBe("Chaque page arrive comme une image fidèle. Vous écrivez et dessinez par-dessus.");
      cleanup();
    }
  });
  it("OH69 (D20) : word : clavier et boutons comme le PDF — flèche bas puis Entrée : choose('page') ; Échap : cancel", async () => {
    const { q, choose, cancel } = setup("cours.docx", true);
    await tick();
    fireEvent.keyDown(q('[data-choice="editable"]'), { key: "ArrowDown" });
    await tick();
    fireEvent.keyDown(q('[data-choice="page"]'), { key: "Enter" });
    expect(choose.mock.calls).toEqual([["page"]]);
    fireEvent.keyDown(q('[data-choice="page"]'), { key: "Escape" });
    expect(cancel).toHaveBeenCalledTimes(1);
  });
  it("OH69 (D34) : textes du Word sans « PDF »", () => {
    expect([PDF_DIALOG_WORD_TITLE, WORD_PAGE_DETAIL].some((t) => t.includes("PDF"))).toBe(false);
  });
});
