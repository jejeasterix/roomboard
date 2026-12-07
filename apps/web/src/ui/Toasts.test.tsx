// @vitest-environment happy-dom
import { cleanup, render } from "@solidjs/testing-library";
import { afterEach, describe, expect, it, vi } from "vitest";
import { clearToast, showNotice, showToast, TOAST_ACTION_MS, TOAST_LINE_MS, TOAST_MS } from "./toast";
import { Toasts } from "./Toasts";

afterEach(() => {
  cleanup();
  clearToast();
  vi.restoreAllMocks();
});

const rect = (width: number): DOMRect =>
  ({ x: 0, y: 0, top: 0, left: 0, right: width, bottom: 56, width, height: 56, toJSON: () => ({}) }) as DOMRect;

describe("bandeau (Toasts, design-l4, L4-16)", () => {
  it("bandeau (Toasts) : vide, un conteneur role=status, aucun .rb-toast", () => {
    const { container } = render(() => <Toasts />);
    expect(container.querySelector(".rb-toasts")?.getAttribute("role")).toBe("status");
    expect(container.querySelector(".rb-toast")).toBeNull();
  });
  it("bandeau (Toasts) : pastille check, texte, puis « page N » en gras ; textContent lisible d'un tenant", () => {
    const { container } = render(() => <Toasts />);
    showToast({ text: "Envoyé au tableau :", strong: "page 2" });
    const t = container.querySelector(".rb-toast")!;
    expect(t.querySelector(".rb-toast-ok svg.rb-icon")?.getAttribute("data-icon")).toBe("check");
    expect(t.querySelector(".rb-toast-ok")?.getAttribute("aria-hidden")).toBe("true");
    expect(t.querySelector("[data-toast-text]")?.textContent).toBe("Envoyé au tableau :");
    expect(t.querySelector("b")?.textContent).toBe("page 2");
    expect(t.textContent).toBe("Envoyé au tableau : page 2");
  });
  it("OH73 : avis de plusieurs lignes (showNotice) : variante info d'OH1, une ligne en bloc par avis, role=status, durée d'OH1", () => {
    vi.useFakeTimers();
    try {
      const { container } = render(() => <Toasts />);
      showNotice("a.pdf : ouvert avec 1 avertissement :\n- Police Calibri absente : remplacée par Arial.");
      const t = container.querySelector<HTMLElement>(".rb-toasts[role=status] .rb-toast")!;
      expect(t.getAttribute("data-tone")).toBe("info");
      // Un avis n'est pas un succès : pastille info (icône text), pas de coche.
      expect(t.querySelector(".rb-toast-ok svg.rb-icon")?.getAttribute("data-icon")).toBe("text");
      expect(t.querySelector("[data-toast-text]")?.textContent).toBe("a.pdf : ouvert avec 1 avertissement :");
      expect([...t.querySelectorAll("[data-toast-line]")].map((l) => l.textContent)).toEqual(["- Police Calibri absente : remplacée par Arial."]);
      vi.advanceTimersByTime(TOAST_MS + TOAST_LINE_MS - 1);
      expect(container.querySelector(".rb-toast")).not.toBeNull();
      vi.advanceTimersByTime(1);
      expect(container.querySelector(".rb-toast")).toBeNull();
    } finally {
      vi.useRealTimers();
    }
  });
  it("OH73 : un avis arrivé pendant qu'un autre est montré s'y ajoute (rien de perdu) ; un succès ne s'y ajoute pas", () => {
    vi.useFakeTimers();
    try {
      const { container } = render(() => <Toasts />);
      const lines = (): string[] => [container.querySelector("[data-toast-text]"), ...container.querySelectorAll("[data-toast-line]")].map((l) => l?.textContent ?? "");
      showNotice("scan.pdf : premier");
      vi.advanceTimersByTime(TOAST_MS - 1);
      showNotice("gros.pdf : second");
      expect(lines()).toEqual(["scan.pdf : premier", "gros.pdf : second"]);
      vi.advanceTimersByTime(TOAST_MS + TOAST_LINE_MS - 1);
      expect(container.querySelector(".rb-toast")).not.toBeNull();
      vi.advanceTimersByTime(1);
      expect(container.querySelector(".rb-toast")).toBeNull();
      showNotice("a.pdf : seul");
      expect(lines()).toEqual(["a.pdf : seul"]);
      showToast({ text: "Envoyé" });
      showNotice("b.pdf : après un succès");
      expect(lines()).toEqual(["b.pdf : après un succès"]);
    } finally {
      vi.useRealTimers();
    }
  });
  it("bandeau (Toasts) : remplacé par le suivant, effacé par clearToast ; sans partie en gras, aucun <b>", () => {
    const { container } = render(() => <Toasts />);
    showToast({ text: "a", strong: "1" });
    showToast({ text: "b" });
    expect(container.querySelectorAll(".rb-toast")).toHaveLength(1);
    expect(container.querySelector(".rb-toast")?.textContent).toBe("b");
    expect(container.querySelector(".rb-toast b")).toBeNull();
    clearToast();
    expect(container.querySelector(".rb-toast")).toBeNull();
  });
  it("bandeau (Toasts) : largeur posée en px entiers (icône calée sur la grille de pixels, § 10)", () => {
    vi.spyOn(Element.prototype, "getBoundingClientRect").mockReturnValue(rect(211.4));
    const { container } = render(() => <Toasts />);
    showToast({ text: "Envoyé au tableau :", strong: "page 2" });
    expect(container.querySelector<HTMLElement>(".rb-toast")!.style.inlineSize).toBe("212px");
  });
  it("bandeau (Toasts) : la valeur posée est l'arrondi supérieur de la largeur de bordure mesurée", () => {
    const spy = vi.spyOn(Element.prototype, "getBoundingClientRect");
    const { container } = render(() => <Toasts />);
    for (const [mesure, attendu] of [[180, "180px"], [180.01, "181px"], [99.9, "100px"]] as const) {
      spy.mockReturnValue(rect(mesure));
      showToast({ text: `m${mesure}` });
      expect(container.querySelector<HTMLElement>(".rb-toast")!.style.inlineSize).toBe(attendu);
    }
  });
  it("bandeau (Toasts) : conteneur caché (largeur mesurée 0), aucune largeur posée", () => {
    vi.spyOn(Element.prototype, "getBoundingClientRect").mockReturnValue(rect(0));
    const { container } = render(() => <Toasts />);
    showToast({ text: "Envoyé au tableau :", strong: "page 2" });
    expect(container.querySelector<HTMLElement>(".rb-toast")!.style.inlineSize).toBe("");
  });
  it("OH1 (D16, D32) : variante info : data-tone, icône text, une ligne par police, aucun <b>", () => {
    const { container } = render(() => <Toasts />);
    showToast({ tone: "info", text: "Police Calibri absente : remplacée par Carlito, de même largeur.", lines: ["Police Comic Sans MS absente : remplacée par Comic Relief, de même largeur."] });
    const t = container.querySelector(".rb-toast")!;
    expect(t.getAttribute("data-tone")).toBe("info");
    expect(t.querySelector(".rb-toast-ok svg.rb-icon")?.getAttribute("data-icon")).toBe("text");
    expect(t.querySelector("[data-toast-text]")?.textContent).toBe("Police Calibri absente : remplacée par Carlito, de même largeur.");
    expect([...t.querySelectorAll("[data-toast-line]")].map((l) => l.textContent)).toEqual(["Police Comic Sans MS absente : remplacée par Comic Relief, de même largeur."]);
    expect(t.querySelector("b")).toBeNull();
  });
  it("OH1 : variante par défaut inchangée : ni data-tone ni ligne, icône check", () => {
    const { container } = render(() => <Toasts />);
    showToast({ text: "Envoyé au tableau :", strong: "page 2" });
    const t = container.querySelector(".rb-toast")!;
    expect([t.getAttribute("data-tone"), t.querySelectorAll("[data-toast-line]").length, t.querySelector(".rb-toast-ok svg.rb-icon")?.getAttribute("data-icon")]).toEqual([null, 0, "check"]);
  });
});

describe("bouton de l'avis (OJ85, déc. 8)", () => {
  it("un bouton « Annuler » : un appui lance l'action et ferme l'avis ; l'avis à bouton dure TOAST_ACTION_MS", () => {
    vi.useFakeTimers();
    const run = vi.fn();
    const { container } = render(() => <Toasts />);
    showToast({ text: "Page effacée.", action: { label: "Annuler", run } });
    const b = container.querySelector<HTMLButtonElement>(".rb-toast button[data-toast-action]")!;
    expect(b.textContent).toBe("Annuler");
    vi.advanceTimersByTime(TOAST_MS + 100);
    expect(container.querySelector(".rb-toast")).not.toBeNull();
    b.click();
    expect(run).toHaveBeenCalledTimes(1);
    expect(container.querySelector(".rb-toast")).toBeNull();
    showToast({ text: "Page effacée.", action: { label: "Annuler", run } });
    vi.advanceTimersByTime(TOAST_ACTION_MS + 1);
    expect(container.querySelector(".rb-toast")).toBeNull();
    vi.useRealTimers();
  });
});
