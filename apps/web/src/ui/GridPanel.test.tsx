// @vitest-environment happy-dom
import { cleanup, fireEvent, render } from "@solidjs/testing-library";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { GridLevel, GridView } from "../core/api";
import type { GridScale } from "../grid-edit";
// Imports statiques (OS18) : chargé dans un essai, le graphe de `grid-zone` mangeait son délai sous charge.
import { ZONE_TEMPLATES } from "../grid-zone";
import { GridPanel, TemplateGallery } from "./GridPanel";

afterEach(cleanup);

const level = (kind: string, s: number, over: Partial<GridLevel> = {}): GridLevel => ({
  kind, spacingX: s, spacingY: s, originX: 0, originY: 0, color: "#000000", line: "solid", lineWidth: 1, snap: true, visible: true, ...over,
});
const grid = (levels: GridLevel[], over: Partial<GridView> = {}): GridView => ({ visible: true, snap: true, above: false, levels, ...over });

function setup(initial: GridView | null = null, more: { tooFine?: (g: GridView | null) => boolean; onView?: (cb: (zoom: number) => void) => () => void } = {}) {
  const preview = vi.fn<(g: GridView | null) => void>();
  const endPreview = vi.fn<() => void>();
  const apply = vi.fn<(g: GridView | null) => string | null>(() => null);
  const cancel = vi.fn<() => void>();
  const r = render(() => <GridPanel initial={initial} preview={preview} endPreview={endPreview} apply={apply} cancel={cancel} scale={UNIT_SCALE} {...more} />);
  const q = <T extends Element>(k: string): T => {
    const el = r.container.querySelector<T>(`[data-grille="${k}"]`);
    if (el === null) throw new Error(`absent : ${k}`);
    return el;
  };
  // OG72 (G6) : les réglages de C9 et d'OG69 sont sous « Réglages fins », replié à l'ouverture d'une page sans grille.
  if (q("fine").getAttribute("aria-expanded") !== "true") fireEvent.click(q("fine"));
  return { ...r, preview, endPreview, apply, cancel, q };
}
/** OG72 (G7) : échelle d'une unité par mm : le champ Pas montre les unités de page, comme avant OG72. */
const UNIT_SCALE: GridScale = { unit: "mm", perMm: 1, width: 1920, height: 1080 };
// OG69 (G2) : Type et Épaisseur sont des pastilles (`role="radio"`, `data-choice`), Aimant un interrupteur.
const choose = (el: Element, v: string): void => {
  const b = el.querySelector<HTMLButtonElement>(`[data-choice="${v}"]`);
  if (b === null) throw new Error(`pastille absente : ${v}`);
  fireEvent.click(b);
};
const chosen = (el: Element): string | null => el.querySelector('[role="radio"][aria-checked="true"]')?.getAttribute("data-choice") ?? null;
const choices = (el: Element): (string | null)[] => [...el.querySelectorAll("[data-choice]")].map((b) => b.getAttribute("data-choice"));
const typeIn = (el: HTMLInputElement, v: string): void => {
  el.value = v;
  fireEvent.input(el);
};
const tick = (el: HTMLElement, on: boolean): void => {
  if ((el.getAttribute("aria-checked") === "true") !== on) fireEvent.click(el);
};
const last = (fn: { mock: { calls: unknown[][] } }): GridView | null => fn.mock.calls.at(-1)![0] as GridView | null;

describe("GridPanel (C9 éditeur, E9)", () => {
  it("E9 : #grille, groupe nommé, sept types dans l'ordre ; épaisseurs 1 à 4 ; champs désactivés sur « Aucune »", () => {
    const { container, q } = setup();
    const root = container.querySelector("#grille")!;
    expect([root.getAttribute("role"), root.getAttribute("aria-label")]).toEqual(["group", "Grille de la page"]);
    expect([...q("kind").querySelectorAll('[role="radio"]')].map((o) => o.textContent)).toEqual(["Aucune", "Carreaux", "Lignes", "Points", "Isométrique", "Portée", "Seyès"]);
    expect(chosen(q("kind"))).toBe("none");
    expect(choices(q("lineWidth"))).toEqual(["1", "2", "3", "4"]);
    for (const k of ["spacing", "color", "lineWidth", "snap"]) expect(q<HTMLInputElement>(k).disabled, k).toBe(true);
    expect([q("apply").textContent, q("cancel").textContent]).toEqual(["Appliquer", "Fermer sans appliquer"]);
  });

  it("S2 : Seyès → preview(seyes 30,24, #94a3b8, lineWidth 1) ; chaque réglage = un preview ; apply jamais appelé", () => {
    const { q, preview, apply } = setup();
    choose(q("kind"), "seyes");
    expect(preview).toHaveBeenCalledTimes(1);
    expect(last(preview)?.levels[0]).toMatchObject({ kind: "seyes", spacingX: 30.24, spacingY: 30.24, color: "#94a3b8", lineWidth: 1 });
    expect(q<HTMLInputElement>("spacing").value).toBe("30.24");
    typeIn(q("spacing"), "50");
    typeIn(q("color"), "#ff0000");
    choose(q("lineWidth"), "3");
    tick(q("snap"), true);
    expect(preview).toHaveBeenCalledTimes(5);
    expect(last(preview)).toMatchObject({ snap: true, levels: [{ kind: "seyes", spacingX: 50, spacingY: 50, color: "#ff0000", lineWidth: 3 }] });
    expect(apply).not.toHaveBeenCalled();
  });

  it("S2 : Appliquer → apply une fois avec la grille finale ; Fermer sans appliquer → cancel, apply jamais", () => {
    const a = setup();
    choose(a.q("kind"), "squares");
    typeIn(a.q("spacing"), "80");
    fireEvent.click(a.q("apply"));
    expect(a.apply).toHaveBeenCalledTimes(1);
    expect(last(a.apply)?.levels[0]).toMatchObject({ kind: "squares", spacingX: 80, spacingY: 80 });
    cleanup();
    const b = setup();
    choose(b.q("kind"), "squares");
    fireEvent.click(b.q("cancel"));
    expect(b.cancel).toHaveBeenCalledTimes(1);
    expect(b.apply).not.toHaveBeenCalled();
  });

  it("S2 : démontage → endPreview, quel que soit le chemin", () => {
    const { unmount, endPreview } = setup();
    expect(endPreview).not.toHaveBeenCalled();
    unmount();
    expect(endPreview).toHaveBeenCalledTimes(1);
  });

  it("S2, E4 : deux niveaux (hexagon en second) : Appliquer sans réglage rend la grille telle quelle", () => {
    const g = grid([level("squares", 40, { originX: 7 }), level("hexagon", 12)], { above: true });
    const { q, apply, preview } = setup(g);
    expect(chosen(q("kind"))).toBe("squares");
    fireEvent.click(q("apply"));
    expect(preview).not.toHaveBeenCalled();
    expect(last(apply)).toEqual(g);
  });

  it("S2, E4 : premier niveau hexagon → « Autre (non pris en charge) » montré, désactivé ; pas, couleur, épaisseur désactivés ; niveau gardé", () => {
    const g = grid([level("hexagon", 12), level("dots", 40)]);
    const { q, apply } = setup(g);
    expect(chosen(q("kind"))).toBeNull();
    expect(q("other").textContent).toBe("Autre (non pris en charge)");
    for (const k of ["spacing", "color", "lineWidth"]) expect(q<HTMLInputElement>(k).disabled, k).toBe(true);
    expect(q<HTMLInputElement>("snap").disabled).toBe(false);
    fireEvent.click(q("apply"));
    expect(last(apply)).toEqual(g);
  });

  it("S2 : « Aucune » puis Appliquer, aimant éteint → apply(null)", () => {
    const { q, apply } = setup(grid([level("squares", 40)], { snap: false }));
    choose(q("kind"), "none");
    fireEvent.click(q("apply"));
    expect(apply).toHaveBeenCalledWith(null);
  });

  it("CR6 : refus du cœur : panneau ouvert, message affiché ; accepté : aucun message", () => {
    const { q, apply, container } = setup();
    choose(q("kind"), "squares");
    expect(container.querySelector('[data-grille="error"]')).toBeNull();
    apply.mockReturnValueOnce("grille invalide (pas finis > 0, origine finie, type, couleur et trait non vides, au plus 16 niveaux)");
    fireEvent.click(q("apply"));
    const err = container.querySelector('[data-grille="error"]');
    expect([err?.getAttribute("role"), err?.textContent]).toEqual(["alert", "grille invalide (pas finis > 0, origine finie, type, couleur et trait non vides, au plus 16 niveaux)"]);
    expect(container.querySelector("#grille")).not.toBeNull();
    fireEvent.click(q("apply"));
    expect(container.querySelector('[data-grille="error"]')).toBeNull();
  });

  it("HE9, Review Focus 4 : pas saisi hors bornes : aperçu borné, champ ramené à la borne à la validation ; vide : aucun aperçu", () => {
    const { q, preview } = setup(grid([level("squares", 40)]));
    const spacing = q<HTMLInputElement>("spacing");
    typeIn(spacing, "2");
    expect(last(preview)?.levels[0]?.spacingX).toBe(4);
    expect(spacing.value).toBe("2");
    fireEvent.change(spacing);
    expect(spacing.value).toBe("4");
    typeIn(spacing, "");
    expect(preview).toHaveBeenCalledTimes(1);
  });

  it("PC8 (T8) : document à épaisseur 6, on choisit 2 : l'option 6 reste proposée", () => {
    const { q } = setup(grid([level("squares", 40, { lineWidth: 6 })]));
    const sel = q("lineWidth");
    choose(sel, "2");
    expect(choices(sel)).toEqual(["1", "2", "3", "4", "6"]);
    expect(chosen(sel)).toBe("2");
  });

  it("personnalisation-1b (Q21) : « Enregistrer comme fond » rend la grille du brouillon, sans apply ni cancel ; désactivé sur « Aucune » ; absent sans rappel", () => {
    const save = vi.fn<(g: GridView) => void>();
    const apply = vi.fn<(g: GridView | null) => string | null>(() => null);
    const cancel = vi.fn();
    const r = render(() => <GridPanel initial={null} preview={vi.fn()} endPreview={vi.fn()} apply={apply} cancel={cancel} saveAsBackground={save} />);
    fireEvent.click(r.container.querySelector('[data-grille="fine"]')!);
    const btn = r.container.querySelector<HTMLButtonElement>('[data-grille="save-background"]')!;
    expect(btn.textContent).toBe("Enregistrer comme fond");
    expect(btn.disabled).toBe(true);
    choose(r.container.querySelector('[data-grille="kind"]')!, "dots");
    expect(btn.disabled).toBe(false);
    fireEvent.click(btn);
    expect(save).toHaveBeenCalledTimes(1);
    expect(save.mock.calls[0]![0].levels[0]).toMatchObject({ kind: "dots", spacingX: 40 });
    expect([apply.mock.calls.length, cancel.mock.calls.length]).toEqual([0, 0]);
    r.unmount();
    const plain = setup();
    expect(plain.container.querySelector('[data-grille="save-background"]')).toBeNull();
  });

  it("OG69 (G1) : focus sur Type à l'ouverture ; Échap = Fermer sans appliquer ; Entrée hors d'un champ = Appliquer", () => {
    const a = setup(grid([level("squares", 40)]));
    expect(document.activeElement?.getAttribute("data-choice")).toBe("squares");
    fireEvent.keyDown(document.activeElement!, { key: "Escape" });
    expect([a.cancel.mock.calls.length, a.apply.mock.calls.length]).toEqual([1, 0]);
    cleanup();
    const b = setup();
    // OG72 (G6) : page sans grille, « Réglages fins » replié : le focus va au premier modèle de la galerie.
    expect(document.activeElement?.getAttribute("data-choice")).toBe("petits-carreaux");
    choose(b.q("kind"), "dots");
    fireEvent.keyDown(b.q("kind").querySelector('[data-choice="dots"]')!, { key: "Enter" });
    expect(b.apply).toHaveBeenCalledTimes(1);
    expect(last(b.apply)?.levels[0]?.kind).toBe("dots");
    fireEvent.keyDown(b.q("snap"), { key: "Enter" });
    expect(b.apply).toHaveBeenCalledTimes(2);
    // Dans le champ Pas, Entrée valide la saisie ; sur un bouton d'action, elle garde son rôle.
    fireEvent.keyDown(b.q("spacing"), { key: "Enter" });
    fireEvent.keyDown(b.q("cancel"), { key: "Enter" });
    expect([b.apply.mock.calls.length, b.cancel.mock.calls.length]).toEqual([2, 0]);
  });

  it("OG69 (G2) : pastilles de Type et d'Épaisseur (flèches), interrupteur Aimant (Espace, libellé dans la cible) ; indice sur « Aucune »", () => {
    const { q, preview, container } = setup();
    expect(q("hint").textContent).toBe("Choisissez un type pour régler le pas, la couleur et l'épaisseur.");
    const none = q("kind").querySelector<HTMLElement>('[data-choice="none"]')!;
    fireEvent.keyDown(none, { key: "ArrowRight" });
    expect(chosen(q("kind"))).toBe("squares");
    expect(container.querySelector('[data-grille="hint"]')).toBeNull();
    const sw = q("snap");
    expect([sw.tagName, sw.getAttribute("role"), sw.textContent]).toEqual(["BUTTON", "switch", "Aimant"]);
    expect(sw.getAttribute("aria-checked")).toBe("false"); // OT70 : choisir un type n'allume plus l'aimant
    fireEvent.keyDown(sw, { key: " " });
    expect(sw.getAttribute("aria-checked")).toBe("true");
    expect(last(preview)?.snap).toBe(true);
    const w1 = q("lineWidth").querySelector<HTMLElement>('[data-choice="1"]')!;
    fireEvent.keyDown(w1, { key: "ArrowRight" });
    expect(chosen(q("lineWidth"))).toBe("2");
    expect(last(preview)?.levels[0]?.lineWidth).toBe(2);
  });

  it("OG69 (G3) : pas saisi au-delà de 400 ramené dès la saisie ; niveau trop fin au zoom : message lu par role=status, relu au changement de vue", () => {
    let fine = false;
    let viewChanged: (zoom: number) => void = () => {};
    const tooFine = vi.fn((g: GridView | null) => fine && g !== null);
    const { q } = setup(grid([level("squares", 40)]), { tooFine, onView: (cb) => ((viewChanged = cb), () => {}) });
    const status = q("too-fine");
    expect([status.getAttribute("role"), status.textContent]).toEqual(["status", ""]);
    const spacing = q<HTMLInputElement>("spacing");
    typeIn(spacing, "900");
    expect(spacing.value).toBe("400");
    fine = true;
    viewChanged(0.5);
    expect(status.textContent).toBe("Trop fin à ce zoom : agrandissez la page ou le pas");
    fine = false;
    typeIn(spacing, "80");
    expect(status.textContent).toBe("");
  });
});

describe("GridPanel, OG72 (G6 à G10)", () => {
  const A4: GridScale = { unit: "mm", perMm: 1920 / 210, width: 1920, height: 1080 };
  const CASES: GridScale = { unit: "cases", perMm: 1920 / 297, width: 1920, height: 1080 };
  function mount(initial: GridView | null, scale: GridScale, applyTo?: (g: GridView | null, t: "all" | "new") => string | null) {
    const preview = vi.fn<(g: GridView | null) => void>();
    const apply = vi.fn<(g: GridView | null) => string | null>(() => null);
    const r = render(() => (
      <GridPanel initial={initial} preview={preview} endPreview={vi.fn()} apply={apply} cancel={vi.fn()} scale={scale} {...(applyTo ? { applyTo } : {})} />
    ));
    const q = <T extends Element>(k: string): T => r.container.querySelector<T>(`[data-grille="${k}"]`)!;
    return { ...r, preview, apply, q };
  }

  it("G6 : galerie de dix modèles en tête, réglages fins repliés ; toucher = aperçu ; flèches (rangée par haut et bas), Entrée applique", () => {
    const { q, preview, apply } = mount(null, A4);
    const tiles = [...q("gallery").querySelectorAll<HTMLElement>('[role="radio"]')];
    expect(tiles.map((t) => t.getAttribute("data-choice"))).toEqual(["petits-carreaux", "grands-carreaux", "seyes", "pointe", "isometrique", "millimetre", "portee", "lignes-cp", "repere", "geoplan"]);
    expect(tiles.every((t) => t.querySelector("svg.rb-grid-art")?.getAttribute("width") === "88")).toBe(true);
    expect(q("fine").getAttribute("aria-expanded")).toBe("false");
    expect(q("kind")).toBeNull();
    expect(document.activeElement).toBe(tiles[0]);
    fireEvent.click(tiles[2]!);
    expect(last(preview)?.levels[0]).toMatchObject({ kind: "seyes", color: "#8f9ad6" });
    expect(last(preview)!.levels[0]!.spacingX).toBeCloseTo(8 * A4.perMm, 6);
    expect(apply).not.toHaveBeenCalled();
    expect(tiles[2]!.getAttribute("aria-checked")).toBe("true");
    fireEvent.keyDown(tiles[2]!, { key: "ArrowDown" });
    expect(last(preview)?.levels.map((l) => l.kind)).toEqual(["music"]);
    fireEvent.keyDown(tiles[6]!, { key: "ArrowRight" });
    expect(last(preview)?.levels.map((l) => l.kind)).toEqual(["lines", "lines"]);
    fireEvent.keyDown(tiles[7]!, { key: "Enter" });
    expect(apply).toHaveBeenCalledTimes(1);
    expect(last(apply)?.levels[1]?.color).toBe("#8f9ad659");
  });

  it("OG73 : 10 tuiles, l'avant-dernière « Repère » avec son sous-texte", () => {
    const { q } = mount(null, A4);
    const tiles = [...q("gallery").querySelectorAll<HTMLElement>('[role="radio"]')];
    expect(tiles).toHaveLength(10);
    const r = tiles.at(-2)!;
    expect(r.getAttribute("data-choice")).toBe("repere");
    expect(r.querySelector(".rb-grid-tile-label")?.textContent).toBe("Repère");
    expect(r.querySelector(".rb-grid-tile-hint")?.textContent).toBe("Deux axes gradués pour placer des points");
    expect(r.querySelector("svg.rb-grid-art")?.childElementCount).toBeGreaterThan(0);
    expect(tiles.slice(0, -2).every((t) => t.querySelector(".rb-grid-tile-hint") === null)).toBe(true);
  });

  it("OG73 : choisir Repère au clavier (flèches) puis Appliquer : un SetGrid avec le niveau axes", () => {
    const { q, apply } = mount(null, A4);
    const tiles = [...q("gallery").querySelectorAll<HTMLElement>('[role="radio"]')];
    // Première vignette, flèche gauche : la dernière (Géoplan), puis encore une : l'avant-dernière (Repère).
    fireEvent.keyDown(tiles[0]!, { key: "ArrowLeft" });
    fireEvent.keyDown(tiles[9]!, { key: "ArrowLeft" });
    expect(tiles[8]!.getAttribute("aria-checked")).toBe("true");
    fireEvent.keyDown(tiles[8]!, { key: "Enter" });
    expect(apply).toHaveBeenCalledTimes(1);
    const g = last(apply)!;
    expect(g.levels.map((l) => l.kind)).toEqual(["squares", "axes"]);
    expect(g.levels[1]).toMatchObject({ snap: false, lineWidth: 2, visible: true });
  });

  it("relecture OG72 : à l'ouverture, Entrée sur la première vignette (focus, pas encore choisie) l'applique", () => {
    const { apply } = mount(null, A4);
    fireEvent.keyDown(document.activeElement!, { key: "Enter" });
    expect(apply).toHaveBeenCalledTimes(1);
    expect(last(apply)?.levels[0]?.kind).toBe("squares");
    expect(last(apply)!.levels[0]!.spacingX).toBeCloseTo(5 * A4.perMm, 6);
  });

  it("G7 : page A4 : pas en mm, − et + de un en un (Maj : cinq), flèches dans le champ ; autre page : cases", () => {
    const { q, preview, unmount } = mount(null, A4);
    fireEvent.click(q("gallery").querySelector('[data-choice="petits-carreaux"]')!);
    fireEvent.click(q("fine"));
    expect(q("spacing-row").textContent).toContain("Pas");
    expect(q("spacing-row").textContent).toContain("mm");
    expect(q<HTMLInputElement>("spacing").value).toBe("5");
    fireEvent.click(q("spacing-plus"));
    expect(q<HTMLInputElement>("spacing").value).toBe("6");
    fireEvent.click(q("spacing-minus"), { shiftKey: true });
    expect(q<HTMLInputElement>("spacing").value).toBe("5");
    fireEvent.keyDown(q("spacing"), { key: "ArrowUp", shiftKey: true });
    expect(q<HTMLInputElement>("spacing").value).toBe("10");
    fireEvent.keyDown(q("spacing"), { key: "ArrowDown" });
    expect(q<HTMLInputElement>("spacing").value).toBe("9");
    expect(last(preview)!.levels[0]!.spacingX).toBeCloseTo(9 * A4.perMm, 6);
    typeIn(q<HTMLInputElement>("spacing"), "12");
    expect(last(preview)!.levels[0]!.spacingY).toBeCloseTo(12 * A4.perMm, 6);
    unmount();
    const c = mount(grid([level("squares", 40)]), CASES);
    expect(c.q("fine").getAttribute("aria-expanded")).toBe("true");
    expect(c.q("spacing-row").textContent).toContain("Cases en largeur");
    expect(c.q<HTMLInputElement>("spacing").value).toBe("48");
    fireEvent.click(c.q("spacing-plus"));
    expect(c.q<HTMLInputElement>("spacing").value).toBe("49");
    expect(last(c.preview)!.levels[0]!.spacingX).toBeCloseTo(1920 / 49, 6);
    for (const k of ["spacing-plus", "spacing-minus"]) {
      expect(c.q(k).tagName).toBe("BUTTON");
      expect(c.q(k).getAttribute("aria-label")).toMatch(/Cases en largeur : (plus|moins)/);
    }
  });

  it("G7 (D8) : verrou « Carré » : X ≠ Y ouvre le verrou et montre le champ Y ; le fermer rend Y = X", () => {
    const { q, preview } = mount(grid([level("lines", 40, { spacingY: 25 })]), CASES);
    expect(q("square").getAttribute("aria-checked")).toBe("false");
    expect(q<HTMLInputElement>("spacing-y").value).toBe("43.2");
    fireEvent.click(q("spacing-plus"));
    expect(last(preview)?.levels[0]).toMatchObject({ spacingY: 25 });
    fireEvent.click(q("spacing-y-minus"));
    expect(last(preview)!.levels[0]!.spacingY).toBeCloseTo(1080 / 43, 6);
    fireEvent.click(q("square"));
    expect(q("spacing-y")).toBeNull();
    expect(last(preview)!.levels[0]!.spacingY).toBeCloseTo(1920 / 49, 6);
  });

  it("OT37 : grille cachée (posée par « Aimant ») : la galerie d'abord ; choisir un modèle montre la grille sans toucher à l'aimant", () => {
    const { container, q, preview } = mount(grid([level("squares", 40)], { visible: false, snap: true }), CASES);
    expect(q("fine").getAttribute("aria-expanded")).toBe("false");
    fireEvent.click(container.querySelector('[data-grille="gallery"] [data-choice="seyes"]')!);
    expect(last(preview)).toMatchObject({ visible: true, snap: true });
  });

  it("G8 : sous-division aucune, 2, 5, 10 ; grisée sur Seyès ; G9 : au-dessus des objets, afficher la grille (cachée, aimantée)", () => {
    const { q, preview } = mount(grid([level("squares", 40)]), CASES);
    expect(choices(q("sub"))).toEqual(["1", "2", "5", "10"]);
    expect(chosen(q("sub"))).toBe("1");
    choose(q("sub"), "5");
    expect(last(preview)?.levels.map((l) => [l.spacingX, l.snap])).toEqual([[40, false], [8, true]]);
    tick(q("above"), true);
    expect(last(preview)?.above).toBe(true);
    tick(q("visible"), false);
    expect([last(preview)?.visible, last(preview)?.snap]).toEqual([false, true]);
    expect(q("hidden-snap").textContent).toContain("se calent encore");
    choose(q("kind"), "seyes");
    expect(q<HTMLFieldSetElement>("sub").disabled).toBe(true);
    expect(last(preview)?.levels).toHaveLength(1);
  });

  it("G10 : « Appliquer à » au-dessus d'Appliquer ; Cette page → apply ; Toutes, Les nouvelles → applyTo ; absent sans applyTo", () => {
    const applyTo = vi.fn<(g: GridView | null, t: "all" | "new") => string | null>(() => null);
    const { q, apply, container, unmount } = mount(null, A4, applyTo);
    expect(choices(q("target"))).toEqual(["page", "all", "new"]);
    expect(chosen(q("target"))).toBe("page");
    const order = [...container.querySelectorAll("[data-grille]")].map((e) => e.getAttribute("data-grille"));
    expect(order.indexOf("target")).toBeLessThan(order.indexOf("apply"));
    fireEvent.click(q("gallery").querySelector('[data-choice="seyes"]')!);
    fireEvent.click(q("apply"));
    expect([apply.mock.calls.length, applyTo.mock.calls.length]).toEqual([1, 0]);
    choose(q("target"), "new");
    expect(q("target-hint").textContent).toBe("Cette page et chaque page ajoutée ensuite.");
    fireEvent.click(q("apply"));
    expect(applyTo.mock.calls.at(-1)![1]).toBe("new");
    choose(q("target"), "all");
    fireEvent.click(q("apply"));
    expect(applyTo.mock.calls.at(-1)![1]).toBe("all");
    expect(applyTo.mock.calls.at(-1)![0]?.levels[0]?.kind).toBe("seyes");
    // OH62 : plus de note d'échelle, le cœur convertit la grille pour chaque page.
    expect(container.querySelector('[data-grille="other-scales"]')).toBeNull();
    unmount();
    expect(mount(null, A4).q("target")).toBeNull();
  });
});

describe("OK25 : galerie de la zone quadrillée et bouton « Zone quadrillée »", () => {
  it("M3 : flèches = focus seul (aucun choix) ; Entrée sur le modèle le choisit", () => {
    const choose = vi.fn();
    const r = render(() => <TemplateGallery templates={ZONE_TEMPLATES} columns={3} value="grands-carreaux" choose={choose} arrowsMoveOnly />);
    const radios = r.container.querySelectorAll<HTMLElement>('[role="radio"]');
    radios[1]!.focus();
    fireEvent.keyDown(radios[1]!, { key: "ArrowRight" });
    expect(choose).not.toHaveBeenCalled();
    expect(document.activeElement).toBe(radios[2]);
    fireEvent.click(radios[2]!);
    expect(choose).toHaveBeenCalledWith(ZONE_TEMPLATES[2]);
  });
  it("« Zone quadrillée » rend le modèle montré", () => {
    const zone = vi.fn();
    const r = render(() => <GridPanel initial={null} preview={() => undefined} endPreview={() => undefined} apply={() => null} cancel={() => undefined} zone={zone} />);
    fireEvent.click(r.container.querySelector('[data-grille="zone"]')!);
    expect(zone).toHaveBeenCalledTimes(1);
  });
});
