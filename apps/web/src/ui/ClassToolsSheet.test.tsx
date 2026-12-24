// @vitest-environment happy-dom
import { cleanup, fireEvent, render } from "@solidjs/testing-library";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ClassToolsSheet, gridMove } from "./ClassToolsSheet";

const view = () => ({ tool: "pen", canUndo: false, canRedo: false, pageIndex: 0, pageCount: 1, inkFade: "off" as const });
function setup() {
  const host = { setTool: vi.fn(), runAction: vi.fn() };
  const close = vi.fn();
  render(() => <ClassToolsSheet view={view} host={host} anchor={() => null} close={close} />);
  const tiles = [...document.querySelectorAll<HTMLButtonElement>("[data-class-tool]")];
  return { host, close, tiles };
}
afterEach(cleanup);
describe("planche « Outils de classe » (OH12, O1)", () => {
  it("dix-sept vignettes (OH17 : Photo avant la Note ; OJ61 : Enregistrer après la Photo ; OH14 : le temps ; OH13 : Rideau, Projecteur, Loupe ; OH15 : Dés, Tirage au sort ; OI69 : Page web, Bloc de code ; OH16 : Note avant le Cadre ; OI68 : Cadre en fin), libellés et sous-texte, focus sur la première", () => {
    const { tiles } = setup();
    expect(tiles.map((t) => t.dataset["classTool"])).toEqual(["laser", "ephemeral-pen", "present", "timer", "stopwatch", "clock", "curtain", "spotlight", "magnifier", "dice", "name-draw", "web-page", "code-block", "photo", "record", "sticky-note", "frame"]);
    expect(tiles[1]!.textContent).toContain("Stylo éphémère");
    expect(tiles[1]!.textContent).toContain("l'encre qui s'efface seule");
    expect(document.activeElement).toBe(tiles[0]);
    expect(document.querySelector("[data-class-tools]")!.getAttribute("aria-label")).toBe("Outils de classe");
  });
  it("tap sur une vignette : lance et ferme", () => {
    const { host, close, tiles } = setup();
    fireEvent.click(tiles[0]!);
    expect(host.setTool).toHaveBeenCalledWith("laser");
    expect(close).toHaveBeenCalledWith(false);
    fireEvent.click(tiles[2]!);
    expect(host.runAction).toHaveBeenCalledWith("present");
  });
  it("flèches, Début, Fin : focus en 2D", () => {
    const { tiles } = setup();
    fireEvent.keyDown(tiles[0]!, { key: "ArrowRight" });
    fireEvent.keyDown(document.activeElement!, { key: "ArrowRight" });
    expect(document.activeElement).toBe(tiles[2]);
    fireEvent.keyDown(document.activeElement!, { key: "Home" });
    expect(document.activeElement).toBe(tiles[0]);
    fireEvent.keyDown(document.activeElement!, { key: "End" });
    expect(document.activeElement).toBe(tiles[16]); // OH14, OH13, OH15, OI69, OH16, OH17, OJ61 et OI68 : dix-sept vignettes dans l'onglet Classe
  });
  it("OI68 le Cadre ne décale pas la grille clavier : ↓ depuis la première, Minuteur (OH14 S2) ; dix →, Tirage au sort (OH15 S4) ; Fin, Cadre", () => {
    setup();
    const at = () => (document.activeElement as HTMLElement | null)?.dataset["classTool"];
    expect(at()).toBe("laser");
    fireEvent.keyDown(document.activeElement!, { key: "ArrowDown" });
    expect(at()).toBe("timer");
    fireEvent.keyDown(document.activeElement!, { key: "Home" });
    for (let i = 0; i < 10; i++) fireEvent.keyDown(document.activeElement!, { key: "ArrowRight" });
    expect(at()).toBe("name-draw");
    fireEvent.keyDown(document.activeElement!, { key: "End" });
    expect(at()).toBe("frame");
  });
  it("Échap : ferme et rend le focus ; Tab : ferme sans le rendre", () => {
    const { close, tiles } = setup();
    fireEvent.keyDown(tiles[0]!, { key: "Escape" });
    expect(close).toHaveBeenLastCalledWith(true);
    fireEvent.keyDown(tiles[0]!, { key: "Tab" });
    expect(close).toHaveBeenLastCalledWith(false);
  });
  it("tap hors de la planche : ferme", () => {
    const { close } = setup();
    document.body.dispatchEvent(new Event("pointerdown", { bubbles: true }));
    expect(close).toHaveBeenCalledWith(false);
  });
  it("gridMove : grille de 3 colonnes", () => {
    expect(gridMove(0, "ArrowRight", 3)).toBe(1);
    expect(gridMove(2, "ArrowRight", 3)).toBe(2);
    expect(gridMove(0, "ArrowDown", 6)).toBe(3);
    expect(gridMove(4, "ArrowUp", 6)).toBe(1);
    expect(gridMove(1, "Home", 3)).toBe(0);
    expect(gridMove(0, "End", 5)).toBe(4);
    expect(gridMove(0, "a", 3)).toBeNull();
  });
});

describe("planche « Outils de classe » : onglets (OH45, DA-5)", () => {
  function setupTabs(initialTab?: "classe" | "maths") {
    const host = { setTool: vi.fn(), runAction: vi.fn() };
    const close = vi.fn();
    const onTab = vi.fn();
    render(() => <ClassToolsSheet view={view} host={host} anchor={() => null} close={close} onTab={onTab} {...(initialTab ? { initialTab } : {})} />);
    const tabs = () => [...document.querySelectorAll<HTMLButtonElement>("[role='tab'][data-class-tab]")];
    const tiles = () => [...document.querySelectorAll<HTMLButtonElement>("[data-class-tool]")];
    return { host, close, onTab, tabs, tiles };
  }
  it("OH45 : onglets « Classe » et « Maths », ouverture sur Classe, dix-sept vignettes (OH14, OH13, OH15, OI69, OH16, OH17, OJ61, OI68)", () => {
    const { tabs, tiles } = setupTabs();
    expect(tabs().map((t) => [t.textContent, t.getAttribute("aria-selected")])).toEqual([["Classe", "true"], ["Maths", "false"]]);
    expect(document.querySelector("[role='tablist']")).not.toBeNull();
    expect(tiles()).toHaveLength(17);
  });
  it("OH45 : toucher « Maths » : six vignettes Règle, Équerre, Rapporteur, Compas, Calculatrice, Formule ; toucher Règle pose la règle", () => {
    const { tabs, tiles, onTab, host, close } = setupTabs();
    fireEvent.click(tabs()[1]!);
    expect(onTab).toHaveBeenCalledWith("maths");
    expect(tiles().map((t) => t.dataset["classTool"])).toEqual(["ruler", "set-square", "protractor", "compass", "calculator", "polygon", "geoboard", "times-table", "number-line", "fractions", "base-ten", "money", "solids", "curve", "grid-zone", "formula"]);
    expect(tiles().map((t) => t.querySelector(".rb-class-tool-label")!.textContent)).toEqual(["Règle", "Équerre", "Rapporteur", "Compas", "Calculatrice", "Polygone", "Géoplan", "Table de multiplication", "Droite graduée", "Fractions", "Blocs de base dix", "Monnaie", "Solides", "Courbe", "Zone quadrillée", "Formule"]);
    fireEvent.click(tiles()[0]!);
    expect(close).toHaveBeenCalledWith(false);
    expect(host.runAction).toHaveBeenCalledWith("ruler");
  });
  it("OH45 (#26) : ↑ depuis la première rangée : focus sur l'onglet montré ; → change d'onglet ; ↓ revient aux vignettes", () => {
    const { tabs, tiles } = setupTabs();
    fireEvent.keyDown(tiles()[1]!, { key: "ArrowUp" });
    expect(document.activeElement).toBe(tabs()[0]);
    fireEvent.keyDown(tabs()[0]!, { key: "ArrowRight" });
    expect(tabs()[1]!.getAttribute("aria-selected")).toBe("true");
    expect(document.activeElement).toBe(tabs()[1]);
    fireEvent.keyDown(tabs()[1]!, { key: "ArrowDown" });
    expect(document.activeElement).toBe(tiles()[0]);
    expect(tiles()[0]!.dataset["classTool"]).toBe("ruler");
  });
  it("OH45 : les onglets de la boîte ne portent pas data-tab", () => {
    setupTabs();
    expect(document.querySelectorAll("[role='tab'][data-tab]")).toHaveLength(0);
  });
  it("OH45 (#25) : l'App rend le dernier onglet de la séance : ouverture sur Maths", () => {
    const { tabs, tiles } = setupTabs("maths");
    expect(tabs()[1]!.getAttribute("aria-selected")).toBe("true");
    expect(tiles()).toHaveLength(16); // OH49 : Solides ; OK16 : Courbe ; OK25 : Zone quadrillée ; OH46 M4 : Formule
  });
});

describe("planche « Outils de classe » : rideau, projecteur, loupe (OH13, #31)", () => {
  it("OH13 (#31) : la vignette Rideau est appuyée quand le rideau est posé", () => {
    const host = { setTool: vi.fn(), runAction: vi.fn() };
    const covered = () => ({ ...view(), covers: { curtain: true, spotlight: false, magnifier: false } });
    render(() => <ClassToolsSheet view={covered} host={host} anchor={() => null} close={vi.fn()} />);
    expect(document.querySelector('[data-class-tool="curtain"]')!.getAttribute("aria-pressed")).toBe("true");
    expect(document.querySelector('[data-class-tool="spotlight"]')!.getAttribute("aria-pressed")).toBe("false");
  });
});

describe("OL27 : vignettes en boutons simples (motif Invoke sous Windows)", () => {
  it("aucune vignette Maths n'est une bascule ; l'outil en cours porte aria-current", () => {
    const formula = () => ({ ...view(), tool: "formula" });
    render(() => <ClassToolsSheet view={formula} host={{ setTool: vi.fn(), runAction: vi.fn() }} anchor={() => null} close={vi.fn()} initialTab="maths" />);
    const tiles = [...document.querySelectorAll("[data-class-tool]")];
    expect(tiles.filter((t) => t.hasAttribute("aria-pressed") || t.hasAttribute("role"))).toEqual([]);
    expect(tiles.filter((t) => t.getAttribute("aria-current") === "true").map((t) => t.getAttribute("data-class-tool"))).toEqual(["formula"]);
  });
});

describe("OJ61 : vignettes cachées", () => {
  it("le moteur refuse d'enregistrer : « Enregistrer » ne s'affiche pas, les autres vignettes gardent leur ordre", () => {
    const host = { setTool: vi.fn(), runAction: vi.fn() };
    render(() => <ClassToolsSheet view={view} host={host} anchor={() => null} close={vi.fn()} hidden={() => new Set(["record"])} />);
    const ids = [...document.querySelectorAll<HTMLButtonElement>("[data-class-tool]")].map((t) => t.dataset["classTool"]);
    expect(ids).toHaveLength(16);
    expect(ids).not.toContain("record");
    expect(ids.slice(-3)).toEqual(["photo", "sticky-note", "frame"]);
  });
});
