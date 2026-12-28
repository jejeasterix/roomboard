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
  it("seize vignettes (OH17 : Photo avant la Note ; OJ61 : Enregistrer après la Photo ; OH14 : le temps ; OH13 : Rideau, Projecteur, Loupe ; OH15 : Dés, Tirage au sort ; OI69 : Page web ; OH16 : Note avant le Cadre ; OI68 : Cadre en fin), libellés et sous-texte, focus sur la première", () => {
    const { tiles } = setup();
    expect(tiles.map((t) => t.dataset["classTool"])).toEqual(["present", "laser", "ephemeral-pen", "curtain", "spotlight", "magnifier", "timer", "stopwatch", "clock", "dice", "name-draw", "sticky-note", "frame", "photo", "web-page", "record"]);
    expect(tiles[2]!.textContent).toContain("Stylo éphémère");
    expect(tiles[2]!.textContent).toContain("l'encre qui s'efface seule");
    expect(document.activeElement).toBe(tiles[0]);
    expect(document.querySelector("[data-class-tools]")!.getAttribute("aria-label")).toBe("Outils de classe");
  });
  it("tap sur une vignette : lance et ferme", () => {
    const { host, close, tiles } = setup();
    fireEvent.click(tiles[1]!);
    expect(host.setTool).toHaveBeenCalledWith("laser");
    expect(close).toHaveBeenCalledWith(false);
    fireEvent.click(tiles[0]!);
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
    expect(document.activeElement).toBe(tiles[15]); // OH14, OH13, OH15, OI69, OH16, OH17, OJ61 et OI68 : seize vignettes dans l'onglet Classe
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
    expect(gridMove(0, "ArrowDown", 6, 3)).toBe(3);
    expect(gridMove(4, "ArrowUp", 6, 3)).toBe(1);
    expect(gridMove(1, "Home", 3)).toBe(0);
    expect(gridMove(0, "End", 5)).toBe(4);
    expect(gridMove(0, "a", 3)).toBeNull();
  });
});

describe("OU3 : la sauvegarde se trouve par la recherche des outils", () => {
  it("« sauvegarde », « restaurer », « autre ordinateur », « clé USB » ; jamais dans un onglet", () => {
    const host = { setTool: vi.fn(), runAction: vi.fn() };
    render(() => <ClassToolsSheet view={view} host={host} anchor={() => null} close={vi.fn()} />);
    const ids = () => [...document.querySelectorAll("[data-class-tool]")].map((t) => t.getAttribute("data-class-tool"));
    expect(ids()).not.toContain("environment-save");
    const type = (v: string) => fireEvent.input(document.querySelector("[data-class-search]")!, { target: { value: v } });
    for (const word of ["sauvegarde", "autre ordinateur", "cle usb"]) {
      type(word);
      expect(ids(), word).toEqual(expect.arrayContaining(["environment-save", "environment-restore"]));
    }
    type("restaurer");
    expect(ids()).toEqual(["environment-restore"]);
    fireEvent.click(document.querySelector('[data-class-tool="environment-restore"]')!);
    expect(host.runAction).toHaveBeenCalledWith("environment-restore");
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
  it("OH45 : onglets « Classe » et « Maths », ouverture sur Classe, seize vignettes (OH14, OH13, OH15, OI69, OH16, OH17, OJ61, OI68)", () => {
    const { tabs, tiles } = setupTabs();
    expect(tabs().map((t) => [t.textContent, t.getAttribute("aria-selected")])).toEqual([["Classe", "true"], ["Maths", "false"]]);
    expect(document.querySelector("[role='tablist']")).not.toBeNull();
    expect(tiles()).toHaveLength(16);
  });
  it("OH45 : toucher « Maths » : cinq vignettes Règle, Équerre, Rapporteur, Compas, Calculatrice ; toucher Règle pose la règle", () => {
    const { tabs, tiles, onTab, host, close } = setupTabs();
    fireEvent.click(tabs()[1]!);
    expect(onTab).toHaveBeenCalledWith("maths");
    expect(tiles().map((t) => t.dataset["classTool"])).toEqual(["ruler", "set-square", "protractor", "compass", "calculator", "polygon", "geoboard", "times-table", "number-line", "fractions", "base-ten", "money", "solids", "curve", "grid-zone"]);
    expect(tiles().map((t) => t.querySelector(".rb-class-tool-label")!.textContent)).toEqual(["Règle", "Équerre", "Rapporteur", "Compas", "Calculatrice", "Polygone", "Géoplan", "Table de multiplication", "Droite graduée", "Fractions", "Blocs de base dix", "Monnaie", "Solides", "Courbe", "Zone quadrillée"]);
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
    expect(tiles()).toHaveLength(15); // OH49 : Solides ; OK16 : Courbe ; OK25 : Zone quadrillée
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

describe("OJ61 : vignettes cachées", () => {
  it("le moteur refuse d'enregistrer : « Filmer le tableau » ne s'affiche pas, les autres vignettes gardent leur ordre", () => {
    const host = { setTool: vi.fn(), runAction: vi.fn() };
    render(() => <ClassToolsSheet view={view} host={host} anchor={() => null} close={vi.fn()} hidden={() => new Set(["record"])} />);
    const ids = [...document.querySelectorAll<HTMLButtonElement>("[data-class-tool]")].map((t) => t.dataset["classTool"]);
    expect(ids).toHaveLength(15);
    expect(ids).not.toContain("record");
    expect(ids.slice(-3)).toEqual(["frame", "photo", "web-page"]);
  });
});

it("OS13 (U2-9) : onglets reliés à leur volet ; l'onglet choisi nomme le volet", () => {
  render(() => <ClassToolsSheet view={view} host={{ setTool: vi.fn(), runAction: vi.fn() }} anchor={() => null} close={vi.fn()} />);
  const tab = document.querySelector<HTMLElement>('[role="tab"][aria-selected="true"]')!;
  expect(document.getElementById(tab.getAttribute("aria-controls")!)?.getAttribute("role")).toBe("tabpanel");
});

describe("OT58 : planche groupée", () => {
  const open = () => render(() => <ClassToolsSheet view={view} host={{ setTool: vi.fn(), runAction: vi.fn() }} anchor={() => null} close={vi.fn()} />);
  const at = () => (document.activeElement as HTMLElement | null)?.dataset["classTool"];
  const key = (k: string) => fireEvent.keyDown(document.activeElement!, { key: k });
  it("trois titres de groupe dans l'onglet Classe, aucun dans Maths", () => {
    open();
    expect([...document.querySelectorAll("[data-class-group]")].map((h) => h.textContent)).toEqual(["Montrer", "Animer", "Ajouter à la page"]);
    fireEvent.click(document.querySelector("[data-class-tab='maths']")!);
    expect(document.querySelectorAll("[data-class-group]")).toHaveLength(0);
  });
  it("flèches : ↓ et ↑ suivent les rangées montrées, groupes compris", () => {
    open();
    expect(at()).toBe("present");
    key("ArrowDown");
    expect(at()).toBe("timer");
    key("ArrowDown");
    expect(at()).toBe("sticky-note");
    key("ArrowUp");
    expect(at()).toBe("timer");
    key("End"); key("ArrowUp");
    expect(at()).toBe("name-draw"); // rangée « Animer » : cinq vignettes, la sixième colonne retombe sur la dernière
  });
});

describe("OT58 (S2) : chercher un outil par son nom ou son usage", () => {
  const open = () => {
    const host = { setTool: vi.fn(), runAction: vi.fn() };
    const close = vi.fn();
    render(() => <ClassToolsSheet view={view} host={host} anchor={() => null} close={close} />);
    const field = document.querySelector<HTMLInputElement>("[data-class-search]")!;
    const type = (v: string) => fireEvent.input(field, { target: { value: v } });
    const ids = () => [...document.querySelectorAll<HTMLButtonElement>("[data-class-tool]")].map((t) => t.dataset["classTool"]);
    return { host, close, field, type, ids };
  };
  it("« compte à rebours » mène au minuteur, sans accents ni majuscules", () => {
    const { type, ids } = open();
    type("compte à rebours");
    expect(ids()).toEqual(["timer"]);
    type("COMPTE A REBOURS");
    expect(ids()).toEqual(["timer"]);
    type("éphemere");
    expect(ids()).toEqual(["ephemeral-pen"]);
  });
  it("cherche dans les deux onglets, sans titres de groupe ; effacer rend l'onglet", () => {
    const { type, ids } = open();
    type("regle");
    expect(ids()).toContain("ruler");
    expect(document.querySelectorAll("[data-class-group]")).toHaveLength(0);
    type("");
    expect(ids()).toHaveLength(16);
  });
  it("rien trouvé : une phrase le dit", () => {
    const { type, ids } = open();
    type("xylophone");
    expect(ids()).toEqual([]);
    expect(document.querySelector("[data-class-none]")!.textContent).toBe("Aucun outil ne correspond.");
  });
  it("Entrée lance le premier ; ↓ va aux résultats ; Échap vide le champ puis ferme", () => {
    const { host, close, field, type, ids } = open();
    type("minuteur");
    fireEvent.keyDown(field, { key: "ArrowDown" });
    expect((document.activeElement as HTMLElement).dataset["classTool"]).toBe("timer");
    fireEvent.keyDown(field, { key: "Escape" });
    expect(field.value).toBe("");
    expect(ids()).toHaveLength(16);
    expect(close).not.toHaveBeenCalled();
    fireEvent.keyDown(field, { key: "Escape" });
    expect(close).toHaveBeenCalledWith(true);
    type("minuteur");
    fireEvent.keyDown(field, { key: "Enter" });
    expect(host.runAction).toHaveBeenCalledWith("timer");
  });
  it("↑ depuis les onglets va au champ", () => {
    const { field } = open();
    fireEvent.keyDown(document.querySelector("[data-class-tab='classe']")!, { key: "ArrowUp" });
    expect(document.activeElement).toBe(field);
  });
  it("une vignette cachée ne se trouve pas", () => {
    render(() => <ClassToolsSheet view={view} host={{ setTool: vi.fn(), runAction: vi.fn() }} anchor={() => null} close={vi.fn()} hidden={() => new Set(["record"])} />);
    fireEvent.input(document.querySelector("[data-class-search]")!, { target: { value: "video" } });
    expect(document.querySelector("[data-class-tool='record']")).toBeNull();
  });
});

describe("OT70 : place de la planche", () => {
  /** Planche haute de `h` ; un bouton en bas de fenêtre, ou aucun ; happy-dom ne met rien en page. */
  const open = (width: number, size: { w: number; h: number }, anchored: boolean) => {
    const win = window as unknown as { innerWidth: number; innerHeight: number };
    [win.innerWidth, win.innerHeight] = [width, 800];
    const box = vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(function (this: HTMLElement) {
      if (!this.hasAttribute("data-class-tools")) return new DOMRect(300, 700, 48, 48);
      return new DOMRect(parseFloat(this.style.left) || 0, parseFloat(this.style.top || "88"), size.w, size.h);
    });
    const button = document.createElement("button");
    render(() => <ClassToolsSheet view={view} host={{ setTool: vi.fn(), runAction: vi.fn() }} anchor={() => (anchored ? button : null)} close={vi.fn()} />);
    const sheet = document.querySelector<HTMLElement>("[data-class-tools]")!;
    const type = (v: string) => fireEvent.input(document.querySelector("[data-class-search]")!, { target: { value: v } });
    return { sheet, type, box };
  };
  afterEach(() => vi.restoreAllMocks());
  it("remontée pendant une recherche, elle redescend quand on efface", () => {
    const size = { w: 794, h: 300 };
    const { sheet, type } = open(1280, size, true);
    const start = sheet.style.top;
    size.h = 500;
    type("a");
    expect(sheet.style.top).not.toBe(start);
    size.h = 300;
    type("");
    expect(sheet.style.top).toBe(start);
  });
  it("sans bouton visible, elle ne dépasse jamais en bas", () => {
    const size = { w: 794, h: 300 };
    const { sheet, type } = open(1280, size, false);
    expect(sheet.style.top).toBe("");
    size.h = 760;
    type("a");
    expect(sheet.style.top).toBe("32px");
  });
  it("à 820 px de large, une marge reste à droite", () => {
    const { sheet } = open(820, { w: 794, h: 300 }, true);
    expect(sheet.style.left).toBe("18px");
  });
});

describe("OT58 (relecture) : « Dés » puis Entrée", () => {
  it("lance les dés, pas le pointeur laser", () => {
    const host = { setTool: vi.fn(), runAction: vi.fn() };
    render(() => <ClassToolsSheet view={view} host={host} anchor={() => null} close={vi.fn()} />);
    const field = document.querySelector<HTMLInputElement>("[data-class-search]")!;
    fireEvent.input(field, { target: { value: "dés" } });
    fireEvent.keyDown(field, { key: "Enter" });
    expect(host.runAction).toHaveBeenCalledWith("dice");
    expect(host.setTool).not.toHaveBeenCalled();
  });
});
