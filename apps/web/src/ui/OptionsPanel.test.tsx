// @vitest-environment happy-dom
import { cleanup, fireEvent, render } from "@solidjs/testing-library";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { createSignal, type JSX } from "solid-js";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ElementView } from "../core/api";
import { createDeviceSettings } from "../device-settings";
import type { EngineState } from "../engine/engine";
import type { TableCellState } from "../engine/table-geom";
import { DEFAULT_MATHS } from "../engine/maths/kind";
import { DEFAULT_ITEM_STYLE, type ItemStyle } from "../engine/item-style";
import { builtinProfile } from "../toolbar-profiles";
import type { ButtonSize } from "../toolbar";
import { OptionsPanel } from "./OptionsPanel";

afterEach(cleanup);

const presets = builtinProfile("defaut")!.presets;
/** Réglages d'un enseignant qui a ouvert le panneau (OT35 : replié au premier lancement). */
const opened = () => {
  const d = createDeviceSettings(null);
  d.setIsland("p", "options", { at: null, collapsed: false });
  return d;
};
function rectEl(id: string, color: string): ElementView {
  return { id, kind: "shape", style: { color, width: 4 }, shape: { shape: "rect", w: 10, h: 10, fill: null } } as unknown as ElementView;
}
interface Opts { symbols?: { shown(): boolean; toggle(): void }; row?: boolean; paletteRef?: (open: () => void) => void; fresh?: boolean; onDone?: () => void; media?: () => JSX.Element; model3d?: () => JSX.Element; openImage?: (s: "crop" | "background" | null) => void; units?: number; tool: string; selection: ElementView[]; size?: ButtonSize; annotating?: boolean; editing?: boolean; itemStyle?: ItemStyle; hidden?: boolean; epoch?: () => number; side?: () => { x: number; y: number; w: number; h: number } | null; lineEditing?: string | null; linePoints?: number; tableCell?: TableCellState }
function mount(o: Opts) {
  const calls: Partial<ItemStyle>[] = [];
  const picks: ((c: string | null) => void)[] = [];
  const engine = {
    setItemStyle: vi.fn((p: Partial<ItemStyle>) => { calls.push(p); }),
    duplicateSelection: vi.fn(() => true),
    deleteSelection: vi.fn(() => true),
    run: vi.fn(() => null),
    runAll: vi.fn(() => null),
    bringToFront: vi.fn(() => true),
    sendToBack: vi.fn(() => true),
    reorder: vi.fn(() => true),
    arrange: vi.fn(() => true),
    setDragCopy: vi.fn(() => true),
    pickColor: vi.fn(() => new Promise<string | null>((r) => { picks.push(r); })),
    cancelPick: vi.fn(),
    editLinePoints: vi.fn(() => true),
    removeLinePoints: vi.fn(() => true),
    tableAction: vi.fn(),
    tableLook: vi.fn(),
  };
  const state = { tool: o.tool, selection: o.selection.map((e) => e.id), itemStyle: o.itemStyle ?? DEFAULT_ITEM_STYLE, selectionUnits: o.units ?? o.selection.length, textFormat: o.editing ? {} : null, lineEditing: o.lineEditing ?? null, linePointsSelected: o.linePoints ?? 0, tableCell: o.tableCell ?? null } as unknown as EngineState;
  const settings = createDeviceSettings(null);
  // OT35 : replié au premier lancement ; ces tests lisent un panneau que l'enseignant a ouvert, sauf `fresh`.
  if (o.fresh !== true) settings.setIsland("p", "options", { at: null, collapsed: false });
  const r = render(() => (
    <OptionsPanel
      engine={() => engine as never}
      state={() => state}
      element={(id) => o.selection.find((e) => e.id === id) ?? null}
      presets={() => presets}
      size={() => o.size ?? "s"}
      profileId={() => "p"}
      settings={settings}
      annotating={() => o.annotating ?? false}
      hidden={() => o.hidden ?? false}
      sideStart={o.side ?? (() => null)}
      {...(o.row ? { styleRow: () => true, textRow: () => true } : {})}
      {...(o.symbols ? { symbols: o.symbols } : {})}
      {...(o.paletteRef ? { paletteRef: o.paletteRef } : {})}
      {...(o.onDone ? { onDone: o.onDone } : {})}
      {...(o.epoch ? { epoch: o.epoch } : {})}
      {...(o.openImage ? { openImage: o.openImage } : {})}
      {...(o.media ? { media: o.media } : {})}
      {...(o.model3d ? { model3d: o.model3d } : {})}
    />
  ));
  return { ...r, calls, engine, settings, picks };
}

describe("OptionsPanel (OG11, T10)", () => {
  it("OT74 (reste d'OT37) : outil Texte, barre d'outils repliée : « √ » est dans le panneau ; dépliée, ou autre outil : absent", () => {
    const toggle = vi.fn();
    const symbols = { shown: () => false, toggle };
    const b = (r: { container: HTMLElement }) => r.container.querySelector<HTMLButtonElement>("[data-options-symbols]");
    const folded = mount({ tool: "text", selection: [], symbols });
    fireEvent.click(b(folded)!);
    expect(toggle).toHaveBeenCalledOnce();
    expect(b(folded)!.getAttribute("aria-label")).toBe("Symboles de maths");
    expect(b(mount({ tool: "text", selection: [], symbols, row: true }))).toBeNull();
    expect(b(mount({ tool: "rect", selection: [], symbols }))).toBeNull();
  });
  it("OptionsPanel rectangle : 7 sections", () => {
    const { container } = mount({ tool: "rect", selection: [] });
    expect([...container.querySelectorAll("[data-option]")].map((e) => e.getAttribute("data-option"))).toEqual(
      ["strokeColor", "background", "strokeWidth", "strokeStyle", "roughness", "roundness", "opacity"]);
  });
  it("masqué avec Sélection sans sélection", () => {
    expect(mount({ tool: "select", selection: [] }).container.querySelector("[data-options]")).toBeNull();
  });
  it("absent en mode annotation", () => {
    expect(mount({ tool: "rect", selection: [], annotating: true }).container.querySelector("[data-options]")).toBeNull();
  });
  it("mixte : data-mixed et aucun segment enfoncé", () => {
    const { container } = mount({ tool: "select", selection: [rectEl("a", "#000000"), rectEl("b", "#dc2626")] });
    const s = container.querySelector('[data-option="strokeColor"]')!;
    expect(s.hasAttribute("data-mixed")).toBe(true);
    expect(s.querySelector('[aria-pressed="true"]')).toBeNull();
  });
  it("OG41 (D33) : Actions ne porte ni Dupliquer ni Supprimer (passés à la barre d'objet) ; le lien reste", () => {
    const { container } = mount({ tool: "select", selection: [rectEl("a", "#000000")] });
    expect(container.querySelector('[data-option-value="duplicate"]')).toBeNull();
    expect(container.querySelector('[data-option-value="delete"]')).toBeNull();
    expect(container.querySelector('[data-option="actions"] [data-option-value="link"]')).not.toBeNull();
  });
  it("OJ8 : le bouton de lien d'Actions montre un libellé visible (jamais une icône seule)", () => {
    const { container } = mount({ tool: "select", selection: [rectEl("a", "#000000")] });
    const b = container.querySelector('[data-option="actions"] [data-option-value="link"]')!;
    expect(b.querySelector(".rb-opt-wide-label")?.textContent).toBe("Ajouter un lien");
  });
  it("toucher une pastille écrit le style", () => {
    const { container, calls } = mount({ tool: "rect", selection: [] });
    fireEvent.click(container.querySelector('[data-option="strokeStyle"] [data-choice="dashed"]')!);
    fireEvent.click(container.querySelector('[data-option="strokeColor"] [data-option-value="#dc2626"]')!);
    expect(calls).toContainEqual({ strokeStyle: "dashed" });
    expect(calls).toContainEqual({ color: "#dc2626" });
  });
  it("largeur et angles : valeurs typées", () => {
    const { container, calls } = mount({ tool: "rect", selection: [] });
    fireEvent.click(container.querySelector('[data-option="strokeWidth"] [data-choice="8"]')!);
    fireEvent.click(container.querySelector('[data-option="roughness"] [data-choice="2"]')!);
    fireEvent.click(container.querySelector('[data-option="roundness"] [data-choice="round"]')!);
    expect(calls).toEqual([{ width: 8 }, { roughness: 2 }, { roundness: "round" }]);
  });
  it("arrière-plan transparent : écrit null", () => {
    const { container, calls } = mount({ tool: "rect", selection: [] });
    fireEvent.click(container.querySelector('[data-option="background"] [data-option-value="transparent"]')!);
    expect(calls).toContainEqual({ background: null });
  });
  it("transparence écrite au relâché", () => {
    const { container, calls } = mount({ tool: "rect", selection: [] });
    const r = container.querySelector<HTMLInputElement>('[data-option="opacity"] input[type="range"]')!;
    r.value = "50";
    r.dispatchEvent(new Event("input", { bubbles: true }));
    expect(calls).toEqual([]);
    r.dispatchEvent(new Event("change", { bubbles: true }));
    expect(calls).toContainEqual({ opacity: 50 });
  });
  it("repli gardé", () => {
    const { container, settings } = mount({ tool: "rect", selection: [] });
    fireEvent.click(container.querySelector("[data-options-toggle]")!);
    expect(settings.island("p", "options").collapsed).toBe(true);
    expect(container.querySelector("[data-option]")).toBeNull();
    expect(container.querySelector("[data-options-toggle]")).not.toBeNull();
  });
  it("cibles à la taille du profil (S 44, M 48, L 64)", () => {
    for (const [size, px] of [["s", "44px"], ["m", "48px"], ["l", "64px"]] as const) {
      const { container, unmount } = mount({ tool: "rect", selection: [], size });
      const root = container.querySelector<HTMLElement>("[data-options]")!;
      expect(root.style.getPropertyValue("--rb-btn-size")).toBe(px);
      for (const b of root.querySelectorAll<HTMLElement>("button")) expect(b.style.getPropertyValue("--rb-btn-size")).toBe("");
      unmount();
    }
  });

  it("pastilles : noms lisibles, pas le code hex", () => {
    const { container } = mount({ tool: "rect", selection: [] });
    const labels = [...container.querySelectorAll('[data-option="strokeColor"] .rb-pick')].map((b) => b.getAttribute("aria-label"));
    expect(labels).toEqual(["Noir", "Rouge", "Bleu", "Vert"]);
    const bg = [...container.querySelectorAll('[data-option="background"] .rb-pick')].map((b) => b.getAttribute("aria-label"));
    expect(bg).toEqual(["Transparent", "Jaune", "Vert", "Bleu"]);
  });
  it("bascule : aria-expanded suit le repli ; libellés Plein et Droits", () => {
    const { container } = mount({ tool: "rect", selection: [] });
    const t = container.querySelector("[data-options-toggle]")!;
    expect(t.getAttribute("aria-expanded")).toBe("true");
    expect(container.querySelector('[data-option="strokeStyle"] [data-choice="solid"]')!.textContent).toContain("Plein");
    expect(container.querySelector('[data-option="roundness"] [data-choice="sharp"]')!.textContent).toContain("Droits");
    fireEvent.click(t);
    expect(container.querySelector("[data-options-toggle]")!.getAttribute("aria-expanded")).toBe("false");
  });
});

const filledRect = (id: string): ElementView =>
  ({ id, kind: "shape", style: { color: "#000000", width: 4 }, shape: { shape: "rect", w: 10, h: 10, fill: "#facc15" } }) as unknown as ElementView;
const arrowEl = (id: string): ElementView =>
  ({ id, kind: "shape", style: { color: "#000000", width: 4 }, shape: { shape: "arrow", w: 10, h: 10, fill: null } }) as unknown as ElementView;
const textEl = (id: string, content = "abc", font?: string): ElementView =>
  ({ id, kind: "text", style: { color: "#000000", width: 4 }, text: { content, size: 36, boxWidth: 100, boxHeight: 40, spans: [{ text: content, attrs: font ? { font } : {} }] } }) as unknown as ElementView;

describe("OptionsPanel lot 2 (T15)", () => {
  it("en saisie Police grisée, Taille et Trait aussi ; Alignement actif", () => {
    const { container, calls } = mount({ tool: "text", selection: [], editing: true });
    for (const name of ["font", "fontSize"]) {
      const bs = container.querySelectorAll<HTMLButtonElement>(`[data-option="${name}"] button`);
      expect(bs.length).toBeGreaterThan(0);
      for (const b of bs) expect(b.disabled, name).toBe(true);
    }
    for (const b of container.querySelectorAll<HTMLButtonElement>('[data-option="strokeColor"] button')) expect(b.disabled).toBe(true);
    const align = container.querySelector<HTMLButtonElement>('[data-option="textAlign"] [data-choice="center"]')!;
    expect(align.disabled).toBe(false);
    fireEvent.click(align);
    expect(calls).toContainEqual({ textAlign: "center" });
  });
  it("hors saisie : Police et Taille écrivent un FormatText sur tout le texte", () => {
    const { container, engine } = mount({ tool: "select", selection: [textEl("t", "abcde")] });
    fireEvent.click(container.querySelector('[data-option="font"] [data-choice="Georgia"]')!);
    fireEvent.click(container.querySelector('[data-option="fontSize"] [data-choice="48"]')!);
    fireEvent.click(container.querySelector('[data-option="font"] [data-choice="default"]')!);
    expect(engine.runAll).toHaveBeenNthCalledWith(1, [{ type: "FormatText", id: "t", start: 0, len: 5, attrs: { font: "Georgia" } }]);
    expect(engine.runAll).toHaveBeenNthCalledWith(2, [{ type: "FormatText", id: "t", start: 0, len: 5, attrs: { size: 48 } }]);
    expect(engine.runAll).toHaveBeenNthCalledWith(3, [{ type: "FormatText", id: "t", start: 0, len: 5, attrs: { font: null } }]);
  });
  it("T37 : Police sur trois textes : un seul runAll (une étape d'annulation), aucun run", () => {
    const { container, engine } = mount({ tool: "select", selection: [textEl("a", "ab"), textEl("b", "cde"), textEl("c", "f")] });
    fireEvent.click(container.querySelector('[data-option="font"] [data-choice="Georgia"]')!);
    expect(engine.run).not.toHaveBeenCalled();
    expect(engine.runAll).toHaveBeenCalledTimes(1);
    expect(engine.runAll).toHaveBeenCalledWith([
      { type: "FormatText", id: "a", start: 0, len: 2, attrs: { font: "Georgia" } },
      { type: "FormatText", id: "b", start: 0, len: 3, attrs: { font: "Georgia" } },
      { type: "FormatText", id: "c", start: 0, len: 1, attrs: { font: "Georgia" } },
    ]);
  });
  it("fillStyle : absent sans fond, trois choix avec un fond", () => {
    expect(mount({ tool: "rect", selection: [] }).container.querySelector('[data-option="fillStyle"]')).toBeNull();
    const { container, calls } = mount({ tool: "select", selection: [filledRect("r")] });
    const choices = [...container.querySelectorAll('[data-option="fillStyle"] [data-choice]')].map((b) => b.getAttribute("data-choice"));
    expect(choices).toEqual(["solid", "hachure", "cross-hatch"]);
    fireEvent.click(container.querySelector('[data-option="fillStyle"] [data-choice="hachure"]')!);
    expect(calls).toContainEqual({ fillStyle: "hachure" });
  });
  it("Pointes : début et fin, neuf choix chacune", () => {
    const { container, calls } = mount({ tool: "select", selection: [arrowEl("a")] });
    const end = container.querySelectorAll('[data-option="arrowheads"] [data-edit="endArrowhead"] [data-choice]');
    expect([...end].map((b) => b.getAttribute("data-choice"))).toEqual(["none", "arrow", "triangle", "triangle_outline", "bar", "circle", "circle_outline", "diamond", "diamond_outline"]);
    expect(container.querySelector('[data-edit="endArrowhead"] [data-choice="arrow"]')!.getAttribute("aria-checked")).toBe("true");
    expect(container.querySelector('[data-edit="startArrowhead"] [data-choice="none"]')!.getAttribute("aria-checked")).toBe("true");
    fireEvent.click(container.querySelector('[data-edit="endArrowhead"] [data-choice="triangle"]')!);
    fireEvent.click(container.querySelector('[data-edit="startArrowhead"] [data-choice="arrow"]')!);
    expect(calls).toEqual([{ endArrowhead: "triangle" }, { startArrowhead: "arrow" }]);
  });
  it("Losange creux : choisi à la fin, écrit endArrowhead", () => {
    const { container, calls } = mount({ tool: "select", selection: [arrowEl("a")] });
    const b = container.querySelector('[data-edit="endArrowhead"] [data-choice="diamond_outline"]')!;
    expect(b.textContent).toContain("Losange creux");
    fireEvent.click(b);
    expect(calls).toEqual([{ endArrowhead: "diamond_outline" }]);
  });
  it("Type de flèche : trois choix, écrit arrowType ; coudée enfoncée", () => {
    const { container, calls } = mount({ tool: "arrow", selection: [] });
    const ch = [...container.querySelectorAll('[data-option="arrowType"] [data-option-value]')].map((b) => b.getAttribute("data-option-value"));
    expect(ch).toEqual(["sharp", "round", "elbow"]);
    fireEvent.click(container.querySelector('[data-option="arrowType"] [data-option-value="round"]')!);
    expect(calls).toContainEqual({ arrowType: "round" });
    const elbow = { ...arrowEl("e"), look: { elbowed: true } } as unknown as ElementView;
    const m = mount({ tool: "select", selection: [elbow] });
    expect(m.container.querySelector('[data-option="arrowType"] [data-option-value="elbow"]')!.getAttribute("aria-checked")).toBe("true");
  });
  it("Liaison des flèches : interrupteur, écrit arrowBinding", () => {
    const { container, calls } = mount({ tool: "arrow", selection: [] });
    const sw = container.querySelector('[data-option="arrowheads"] [data-option-value="arrow-binding"]')!;
    expect(sw.getAttribute("role")).toBe("switch");
    expect(sw.getAttribute("aria-checked")).toBe("true");
    fireEvent.click(sw);
    expect(calls).toContainEqual({ arrowBinding: false });
  });
  it("Disposition : quatre boutons, les fonctions d'ordre d'OG4 (Restack), un appel chacun", () => {
    const { container, engine } = mount({ tool: "select", selection: [rectEl("a", "#000000")] });
    for (const v of ["front", "forward", "backward", "back"]) fireEvent.click(container.querySelector(`[data-option="layers"] [data-option-value="${v}"]`)!);
    expect(engine.bringToFront).toHaveBeenCalledTimes(1);
    expect(engine.reorder).toHaveBeenNthCalledWith(1, "up");
    expect(engine.reorder).toHaveBeenNthCalledWith(2, "down");
    expect(engine.reorder).toHaveBeenCalledTimes(2);
    expect(engine.sendToBack).toHaveBeenCalledTimes(1);
    expect("bringForward" in engine || "sendBackward" in engine).toBe(false);
  });
});

/** Faux moteur dont l'état change : chaque écriture met le style courant à jour. */
function live(tool: string, selection: ElementView[] = []) {
  const [state, setState] = createSignal({ tool, selection: selection.map((e) => e.id), itemStyle: DEFAULT_ITEM_STYLE } as unknown as EngineState);
  const calls: Partial<ItemStyle>[] = [];
  const engine = {
    setItemStyle: (p: Partial<ItemStyle>) => {
      calls.push(p);
      setState((s) => ({ ...s, itemStyle: { ...s.itemStyle!, ...p } }) as EngineState);
    },
    duplicateSelection: () => true,
    deleteSelection: () => true,
  };
  const r = render(() => (
    <OptionsPanel
      engine={() => engine as never}
      state={state}
      element={(id) => selection.find((e) => e.id === id) ?? null}
      presets={() => presets}
      size={() => "s"}
      profileId={() => "p"}
      settings={opened()}
      annotating={() => false}
      sideStart={() => null}
    />
  ));
  return { ...r, calls };
}
const shape = (id: string, kind: string, look?: unknown, fill: string | null = null): ElementView =>
  ({ id, kind: "shape", style: { color: "#000000", width: 4 }, shape: { shape: kind, w: 10, h: 10, fill }, ...(look ? { look } : {}) }) as unknown as ElementView;
const stroke = (id: string): ElementView => ({ id, kind: "stroke", style: { color: "#000000", width: 4 } }) as unknown as ElementView;
const pressed = (c: HTMLElement, sec: string): string | null =>
  c.querySelector(`[data-option="${sec}"] [aria-pressed="true"], [data-option="${sec}"] [aria-checked="true"]`)?.getAttribute("data-option-value") ?? null;

describe("OptionsPanel : état vivant (T20)", () => {
  it("mixte : propriété absente ignorée (rectangle en tirets + trait de stylo)", () => {
    const { container } = live("select", [shape("a", "rect", { strokeStyle: "dashed" }), stroke("b")]);
    expect(container.querySelector('[data-option="strokeStyle"]')).not.toBeNull();
    expect(container.querySelector('[data-option="strokeStyle"]')!.hasAttribute("data-mixed")).toBe(false);
    expect(pressed(container, "strokeStyle")).toBe("dashed");
  });
  it("mixte : propriété absente ignorée (rectangle arrondi + ellipse : Angles = arrondi)", () => {
    const { container } = live("select", [shape("a", "rect", { roundness: "round" }), shape("b", "ellipse")]);
    expect(container.querySelector('[data-option="roundness"]')!.hasAttribute("data-mixed")).toBe(false);
    expect(pressed(container, "roundness")).toBe("round");
  });
  it("mixte : propriété absente ignorée (rectangle à fond jaune + ligne : Arrière-plan = jaune)", () => {
    const { container } = live("select", [shape("a", "rect", undefined, "#fef08a"), shape("b", "line")]);
    expect(container.querySelector('[data-option="background"]')!.hasAttribute("data-mixed")).toBe(false);
    expect(pressed(container, "background")).toBe("#fef08a");
  });
  it("focus gardé après une flèche (Largeur), puis une seconde flèche change encore", async () => {
    const { container, calls } = live("rect");
    const sec = container.querySelector<HTMLElement>('[data-option="strokeWidth"]')!;
    sec.querySelector<HTMLElement>('[role="radio"][tabindex="0"]')!.focus();
    fireEvent.keyDown(document.activeElement!, { key: "ArrowRight" });
    await Promise.resolve();
    expect(calls).toEqual([{ width: 8 }]);
    expect(container.querySelector('[data-option="strokeWidth"]')!.contains(document.activeElement)).toBe(true);
    fireEvent.keyDown(document.activeElement!, { key: "ArrowRight" });
    await Promise.resolve();
    expect(calls).toHaveLength(2);
    expect(container.querySelector('[data-option="strokeWidth"]')!.contains(document.activeElement)).toBe(true);
  });
  it("focus gardé après un changement de la réglette Transparence", () => {
    const { container, calls } = live("rect");
    const r = container.querySelector<HTMLInputElement>('[data-option="opacity"] input')!;
    r.focus();
    r.value = "50";
    fireEvent.change(r);
    expect(calls).toEqual([{ opacity: 50 }]);
    expect(document.activeElement).toBe(container.querySelector('[data-option="opacity"] input'));
    const r2 = container.querySelector<HTMLInputElement>('[data-option="opacity"] input')!;
    r2.value = "30";
    fireEvent.change(r2);
    expect(calls).toHaveLength(2);
  });
});

describe("OptionsPanel : sélecteur de couleur complet (T16)", () => {
  it("le bouton « Autres couleurs » ouvre le sélecteur du Trait, un choix écrit la couleur et rend le focus", () => {
    const { container, calls } = mount({ tool: "rect", selection: [] });
    const btn = container.querySelector<HTMLButtonElement>('[data-more-colors="strokeColor"]')!;
    fireEvent.click(btn);
    expect(container.querySelector("[data-color-picker]")).not.toBeNull();
    fireEvent.click(container.querySelectorAll<HTMLElement>("[data-color-picker] [role=gridcell]")[7]!);
    expect(calls.at(-1)).toEqual({ color: "#ced4da" });
    expect(container.querySelector("[data-color-picker]")).toBeNull();
    expect(document.activeElement).toBe(btn);
  });
  it("S ouvre le trait, G le fond ; hors panneau, rien", () => {
    const { container } = mount({ tool: "rect", selection: [] });
    fireEvent.keyDown(window, { key: "s" });
    expect(container.querySelector("[data-color-picker]")).not.toBeNull();
    fireEvent.keyDown(container.querySelector("[data-color-picker] [role=gridcell]")!, { key: "Escape" });
    expect(container.querySelector("[data-color-picker]")).toBeNull();
    fireEvent.keyDown(window, { key: "g" });
    expect(container.querySelector("[data-color-picker]")).not.toBeNull();
    fireEvent.click(container.querySelectorAll<HTMLElement>("[data-color-picker] [role=gridcell]")[0]!);
    expect(container.querySelector("[data-color-picker]")).toBeNull();
  });
  it("G choisit l'arrière-plan", () => {
    const { container, calls } = mount({ tool: "rect", selection: [] });
    fireEvent.keyDown(window, { key: "g" });
    fireEvent.click(container.querySelectorAll<HTMLElement>("[data-color-picker] [role=gridcell]")[2]!);
    expect(calls.at(-1)).toEqual({ background: "#adb5bd" });
  });
  it("S sans section Trait (outil sélection vide) : rien", () => {
    const { container } = mount({ tool: "select", selection: [] });
    fireEvent.keyDown(window, { key: "s" });
    expect(container.querySelector("[data-color-picker]")).toBeNull();
  });
});

describe("OptionsPanel : avant la saisie, focus, sélecteur borné (T31)", () => {
  it("outil Texte sans texte : Georgia et 48 deviennent le style courant et s'affichent enfoncés", () => {
    const { container, calls } = mount({ tool: "text", selection: [], itemStyle: { ...DEFAULT_ITEM_STYLE, font: "Georgia", fontSize: 48 } });
    fireEvent.click(container.querySelector('[data-option="font"] [data-choice="Courier New"]')!);
    fireEvent.click(container.querySelector('[data-option="fontSize"] [data-choice="72"]')!);
    expect(calls).toContainEqual({ font: "Courier New" });
    expect(calls).toContainEqual({ fontSize: 72 });
    expect(container.querySelector('[data-option="font"] [data-choice="Georgia"]')!.getAttribute("aria-checked")).toBe("true");
    expect(container.querySelector('[data-option="fontSize"] [data-choice="48"]')!.getAttribute("aria-checked")).toBe("true");
  });
  it("un texte choisi : le style courant suit aussi (Excalidraw), en plus du FormatText", () => {
    const { container, calls, engine } = mount({ tool: "select", selection: [textEl("t", "abcde")] });
    fireEvent.click(container.querySelector('[data-option="font"] [data-choice="Georgia"]')!);
    expect(calls).toContainEqual({ font: "Georgia" });
    expect(engine.runAll).toHaveBeenCalledWith([{ type: "FormatText", id: "t", start: 0, len: 5, attrs: { font: "Georgia" } }]);
  });
  it("un appui sur un bouton du panneau ne prend pas le focus (pointerdown et mousedown annulés)", () => {
    const { container } = mount({ tool: "text", selection: [], editing: true });
    const right = container.querySelector('[data-option="textAlign"] [data-choice="right"]')!;
    expect(fireEvent.pointerDown(right)).toBe(false);
    expect(fireEvent.mouseDown(right)).toBe(false);
  });
  it("sélecteur de couleur : le bas reste dans la fenêtre, hauteur réelle mesurée", () => {
    const h = Object.getOwnPropertyDescriptor(HTMLElement.prototype, "offsetHeight");
    Object.defineProperty(HTMLElement.prototype, "offsetHeight", { configurable: true, get() { return (this as HTMLElement).classList.contains("rb-color-pop") ? 800 : 0; } });
    const inner = window.innerHeight;
    Object.defineProperty(window, "innerHeight", { configurable: true, value: 900 });
    try {
      const { container } = mount({ tool: "rect", selection: [] });
      const btn = container.querySelector<HTMLButtonElement>('[data-more-colors="strokeColor"]')!;
      btn.getBoundingClientRect = () => ({ top: 700, bottom: 744, left: 10, right: 54, width: 44, height: 44, x: 10, y: 700, toJSON: () => ({}) });
      fireEvent.click(btn);
      const pop = container.querySelector<HTMLElement>(".rb-color-pop")!;
      expect(parseInt(pop.style.top, 10) + 800).toBeLessThanOrEqual(900 - 8);
      expect(parseInt(pop.style.top, 10)).toBeGreaterThanOrEqual(8);
    } finally {
      Object.defineProperty(window, "innerHeight", { configurable: true, value: inner });
      if (h) Object.defineProperty(HTMLElement.prototype, "offsetHeight", h); else delete (HTMLElement.prototype as { offsetHeight?: number }).offsetHeight;
    }
  });
  it("fenêtre plus basse que le sélecteur : haut à 8 px, défilement interne (hauteur max = fenêtre − 16)", () => {
    const h = Object.getOwnPropertyDescriptor(HTMLElement.prototype, "offsetHeight");
    Object.defineProperty(HTMLElement.prototype, "offsetHeight", { configurable: true, get() { return (this as HTMLElement).classList.contains("rb-color-pop") ? 700 : 0; } });
    const inner = window.innerHeight;
    Object.defineProperty(window, "innerHeight", { configurable: true, value: 500 });
    try {
      const { container } = mount({ tool: "rect", selection: [] });
      fireEvent.click(container.querySelector('[data-more-colors="strokeColor"]')!);
      const pop = container.querySelector<HTMLElement>(".rb-color-pop")!;
      expect(pop.style.top).toBe("8px");
      expect(pop.style.maxBlockSize).toBe("484px");
    } finally {
      Object.defineProperty(window, "innerHeight", { configurable: true, value: inner });
      if (h) Object.defineProperty(HTMLElement.prototype, "offsetHeight", h); else delete (HTMLElement.prototype as { offsetHeight?: number }).offsetHeight;
    }
  });
  it("sélecteur ouvert : le panneau porte data-picker (passe au-dessus des autres îlots)", () => {
    const { container } = mount({ tool: "rect", selection: [] });
    const aside = container.querySelector("[data-options]")!;
    expect(aside.hasAttribute("data-picker")).toBe(false);
    fireEvent.click(container.querySelector('[data-more-colors="strokeColor"]')!);
    expect(aside.hasAttribute("data-picker")).toBe(true);
  });
  it("T32 : Disposition et Actions gardent aussi le focus de la saisie", () => {
    const { container } = mount({ tool: "select", selection: [rectEl("a", "#000000")] });
    for (const v of ["front", "link"]) {
      const b = container.querySelector(`[data-option-value="${v}"]`)!;
      expect(fireEvent.pointerDown(b), v).toBe(false);
    }
  });
  it("T32 : sélecteur posé en pixels entiers même avec une ancre fractionnaire", () => {
    const { container } = mount({ tool: "rect", selection: [] });
    const btn = container.querySelector<HTMLButtonElement>('[data-more-colors="strokeColor"]')!;
    btn.getBoundingClientRect = () => ({ top: 100.6, bottom: 144.6, left: 10.3, right: 54.3, width: 44, height: 44, x: 10.3, y: 100.6, toJSON: () => ({}) });
    fireEvent.click(btn);
    const pop = container.querySelector<HTMLElement>(".rb-color-pop")!;
    expect(pop.style.left).toMatch(/^\d+px$/);
    expect(pop.style.top).toMatch(/^\d+px$/);
  });
  it("T33 : masqué quand l'Aide est ouverte (hidden)", () => {
    expect(mount({ tool: "rect", selection: [], hidden: true }).container.querySelector("[data-options]")).toBeNull();
    expect(mount({ tool: "rect", selection: [] }).container.querySelector("[data-options]")).not.toBeNull();
  });
  it("T33 : le sélecteur s'ancre à droite du panneau (bord droit + 8 px), entier", () => {
    const { container } = mount({ tool: "rect", selection: [] });
    container.querySelector<HTMLElement>("[data-options]")!.getBoundingClientRect = () => ({ top: 112, bottom: 700, left: 16, right: 247.5, width: 231.5, height: 588, x: 16, y: 112, toJSON: () => ({}) });
    fireEvent.click(container.querySelector('[data-more-colors="strokeColor"]')!);
    expect(container.querySelector<HTMLElement>(".rb-color-pop")!.style.left).toBe("256px");
  });
  it("T33 : le sélecteur ne monte pas au-dessus du haut du panneau et défile au besoin", () => {
    const h = Object.getOwnPropertyDescriptor(HTMLElement.prototype, "offsetHeight");
    Object.defineProperty(HTMLElement.prototype, "offsetHeight", { configurable: true, get() { return (this as HTMLElement).classList.contains("rb-color-pop") ? 780 : 0; } });
    const inner = window.innerHeight;
    Object.defineProperty(window, "innerHeight", { configurable: true, value: 900 });
    try {
      const { container } = mount({ tool: "rect", selection: [] });
      container.querySelector<HTMLElement>("[data-options]")!.getBoundingClientRect = () => ({ top: 112, bottom: 700, left: 16, right: 248, width: 232, height: 588, x: 16, y: 112, toJSON: () => ({}) });
      fireEvent.click(container.querySelector('[data-more-colors="strokeColor"]')!);
      const pop = container.querySelector<HTMLElement>(".rb-color-pop")!;
      expect(parseInt(pop.style.top, 10)).toBeGreaterThanOrEqual(112);
      expect(pop.style.maxBlockSize).toBe("780px");
    } finally {
      Object.defineProperty(window, "innerHeight", { configurable: true, value: inner });
      if (h) Object.defineProperty(HTMLElement.prototype, "offsetHeight", h); else delete (HTMLElement.prototype as { offsetHeight?: number }).offsetHeight;
    }
  });
});

describe("OptionsPanel accordéon et couleurs (OG23, T5)", () => {
  const head = (c: HTMLElement, k: string): HTMLElement => c.querySelector<HTMLElement>(`[data-option-head="${k}"]`)!;
  it("sections repliées par défaut, état relu", () => {
    const m = mount({ tool: "rect", selection: [] });
    expect(head(m.container, "strokeWidth").getAttribute("aria-expanded")).toBe("true");
    expect(head(m.container, "strokeStyle").getAttribute("aria-expanded")).toBe("false");
    expect(m.container.querySelector<HTMLElement>("#opt-body-strokeStyle")!.hidden).toBe(true);
    fireEvent.click(head(m.container, "strokeStyle"));
    expect(head(m.container, "strokeStyle").getAttribute("aria-expanded")).toBe("true");
    expect(m.settings.optionSections().strokeStyle).toBe(true);
    m.unmount();
    const again = render(() => (
      <OptionsPanel engine={() => m.engine as never} state={() => ({ tool: "rect", selection: [], itemStyle: DEFAULT_ITEM_STYLE, textFormat: null }) as unknown as EngineState}
        element={() => null} presets={() => presets} size={() => "s"} profileId={() => "p"} settings={m.settings} annotating={() => false} sideStart={() => null} />
    ));
    expect(head(again.container, "strokeStyle").getAttribute("aria-expanded")).toBe("true");
  });
  it("en-tête : Entrée et Espace basculent (vraies touches)", () => {
    const { container } = mount({ tool: "rect", selection: [] });
    const h = head(container, "roundness");
    expect(h.tagName).toBe("BUTTON");
    expect(h.getAttribute("aria-controls")).toBe("opt-body-roundness");
    // Entrée : au keydown, comme un bouton natif.
    fireEvent.keyDown(h, { key: "Enter" });
    fireEvent.keyUp(h, { key: "Enter" });
    expect(h.getAttribute("aria-expanded")).toBe("true");
    // Espace : au keyup, comme un bouton natif ; le moteur (fenêtre) ne prend pas l'espace pour le panoramique.
    const onWindow = vi.fn();
    window.addEventListener("keydown", onWindow);
    const down = fireEvent.keyDown(h, { key: " ", cancelable: true });
    window.removeEventListener("keydown", onWindow);
    expect(down).toBe(false);
    expect(onWindow).not.toHaveBeenCalled();
    expect(h.getAttribute("aria-expanded")).toBe("true"); // pas encore : le keyup bascule
    expect(fireEvent.keyUp(h, { key: " ", cancelable: true })).toBe(false);
    expect(h.getAttribute("aria-expanded")).toBe("false");
    fireEvent.keyDown(h, { key: " " });
    fireEvent.keyUp(h, { key: " " });
    expect(h.getAttribute("aria-expanded")).toBe("true");
  });
  it("en-tête : un titre h3 contient le bouton, data-option-head intact", () => {
    const { container } = mount({ tool: "rect", selection: [] });
    const h = head(container, "roundness");
    expect(h.parentElement?.tagName).toBe("H3");
    expect(container.querySelector("h3 > [data-option-head]")).not.toBeNull();
  });
  it("résumé de valeur", () => {
    const m = mount({ tool: "rect", selection: [] });
    expect(head(m.container, "roughness").textContent).toContain("Style de tracé");
    expect(head(m.container, "roughness").textContent).toContain("· Net");
    const a = rectEl("a", "#000000");
    const b = { ...rectEl("b", "#000000"), look: { roughness: 2 } } as unknown as ElementView;
    const mx = mount({ tool: "select", selection: [a, b] });
    expect(head(mx.container, "roughness").textContent).toContain("· Mixte");
  });
  it("S ouvre Trait replié puis le sélecteur", async () => {
    const { container, settings } = mount({ tool: "rect", selection: [] });
    fireEvent.click(head(container, "strokeColor")); // ouverte par défaut : on la replie
    expect(head(container, "strokeColor").getAttribute("aria-expanded")).toBe("false");
    expect(settings.optionSections().strokeColor).toBe(false);
    fireEvent.keyDown(window, { key: "s", code: "KeyS" });
    expect(head(container, "strokeColor").getAttribute("aria-expanded")).toBe("true");
    await Promise.resolve();
    expect(container.querySelector("[data-color-picker]")).not.toBeNull();
  });
  it("4 pastilles et palette sur une ligne", () => {
    const { container } = mount({ tool: "rect", selection: [] });
    expect(container.querySelectorAll('[data-option="strokeColor"] .rb-pick')).toHaveLength(4);
    expect(container.querySelector('[data-more-colors="strokeColor"] [data-icon="palette"]')).not.toBeNull();
  });
  it("trait transparent : sélecteur seulement, rectangles seulement", () => {
    const m = mount({ tool: "select", selection: [rectEl("a", "#000000"), rectEl("b", "#dc2626")] });
    expect(m.container.querySelector('[data-option="strokeColor"] [data-transparent]')).toBeNull();
    fireEvent.click(m.container.querySelector('[data-more-colors="strokeColor"]')!);
    const t = m.container.querySelector('[data-color-transparent]')!;
    expect(t).not.toBeNull();
    fireEvent.click(t);
    expect(m.calls).toContainEqual({ color: "transparent" });
    m.unmount();
    const pen = mount({ tool: "pen", selection: [] });
    fireEvent.click(pen.container.querySelector('[data-more-colors="strokeColor"]')!);
    expect(pen.container.querySelector("[data-color-transparent]")).toBeNull();
    pen.unmount();
    const bg = mount({ tool: "rect", selection: [] });
    fireEvent.click(bg.container.querySelector('[data-more-colors="background"]')!);
    expect(bg.container.querySelector("[data-color-transparent]")).not.toBeNull();
  });
  it("Largeur : icône et mot ; Style de tracé : Net, À main levée, Très à main levée", () => {
    const { container } = mount({ tool: "rect", selection: [] });
    const w = container.querySelector('[data-option="strokeWidth"] [data-choice="2"]')!;
    expect(w.querySelector('[data-icon="width-thin"]')).not.toBeNull();
    expect(w.textContent).toContain("Fin");
    const labels = [...container.querySelectorAll('[data-option="roughness"] .rb-radio')].map((b) => b.textContent);
    expect(labels).toEqual(["Net", "À main levée", "Très à main levée"]);
  });
});

describe("OptionsPanel (OG23, T7) : Pression, Aligner, Transformer", () => {
  const rects = (n: number): ElementView[] => Array.from({ length: n }, (_, i) => rectEl(`r${i}`, "#000000"));
  it("Pression · Variable", () => {
    const { container } = mount({ tool: "pen", selection: [] });
    const head = container.querySelector('[data-option-head="pressure"]')!;
    expect(head.textContent).toContain("Pression");
    expect(head.textContent).toContain("· Variable");
  });
  it("Pression : Constante écrit variability", () => {
    const { container, calls } = mount({ tool: "pen", selection: [] });
    fireEvent.click(container.querySelector('[data-option="pressure"] [data-option-value="constant"]')!);
    expect(calls).toContainEqual({ variability: "constant" });
  });
  it("Pression : un trait constant relu comme Constante", () => {
    const stroke = { id: "s", kind: "stroke", style: { color: "#000000", width: 4 }, look: { variability: "constant" } } as unknown as ElementView;
    const { container } = mount({ tool: "select", selection: [stroke] });
    expect(container.querySelector('[data-option-head="pressure"]')!.textContent).toContain("· Constante");
    expect(container.querySelector('[data-option="pressure"] [data-option-value="constant"]')!.getAttribute("aria-checked")).toBe("true");
  });
  it("Aligner : 2 unités, Répartir à 3", () => {
    const two = mount({ tool: "select", selection: rects(2) }).container;
    expect(two.querySelectorAll('[data-option="align"] button[data-option-value]').length).toBe(6);
    expect(two.querySelector('[data-option="align"] [data-option-value="distribute-h"]')).toBeNull();
    cleanup();
    const three = mount({ tool: "select", selection: rects(3) }).container;
    expect(three.querySelectorAll('[data-option="align"] button[data-option-value]').length).toBe(8);
    expect(three.querySelector('[data-option="align"] [data-option-value="distribute-v"]')).not.toBeNull();
  });
  it("Aligner : un bouton appelle arrange, avec son raccourci", () => {
    const { container, engine } = mount({ tool: "select", selection: rects(3) });
    const b = container.querySelector('[data-option="align"] [data-option-value="align-left"]')!;
    expect(b.getAttribute("aria-keyshortcuts")).toBe("Alt+Shift+ArrowLeft");
    fireEvent.click(b);
    fireEvent.click(container.querySelector('[data-option="align"] [data-option-value="distribute-h"]')!);
    expect(engine.arrange.mock.calls).toEqual([["align-left"], ["distribute-h"]]);
  });
  it("Aligner : une seule unité, pas de section", () => {
    const { container } = mount({ tool: "select", selection: rects(1) });
    expect(container.querySelector('[data-option="align"]')).toBeNull();
  });
  it("Transformer : quatre boutons, arrange appelé", () => {
    const { container, engine } = mount({ tool: "select", selection: rects(1) });
    const btns = [...container.querySelectorAll('[data-option="transform"] button[data-option-value]')];
    expect(btns.map((b) => b.getAttribute("data-option-value"))).toEqual(["flip-h", "flip-v", "rotate-ccw", "rotate-cw"]);
    for (const b of btns) fireEvent.click(b);
    expect(engine.arrange.mock.calls).toEqual([["flip-h"], ["flip-v"], ["rotate-ccw"], ["rotate-cw"]]);
  });
  it("ordre : Disposition, Aligner, Transformer, Actions", () => {
    const { container } = mount({ tool: "select", selection: rects(2) });
    const order = [...container.querySelectorAll("[data-option]")].map((e) => e.getAttribute("data-option"));
    expect(order.slice(-4)).toEqual(["layers", "align", "transform", "actions"]);
  });
});

describe("OptionsPanel : Pression (OG23, T17)", () => {
  it("les segments Constante et Variable ont une infobulle visible (survol), pas d'aria-description posé après coup", () => {
    vi.useFakeTimers();
    try {
      const { container } = mount({ tool: "pen", selection: [] });
      const v = container.querySelector<HTMLElement>('[data-edit="pressure"] [data-option-value="variable"]')!;
      expect(v.hasAttribute("aria-description")).toBe(false);
      fireEvent.pointerEnter(v, { pointerType: "mouse" });
      vi.advanceTimersByTime(1000);
      expect(document.querySelector(".rb-tip")?.textContent).toBe("Épaisseur selon la pression du stylet");
      fireEvent.pointerLeave(v, { pointerType: "mouse" });
      const c = container.querySelector<HTMLElement>('[data-edit="pressure"] [data-option-value="constant"]')!;
      fireEvent.pointerEnter(c, { pointerType: "mouse" });
      vi.advanceTimersByTime(1000);
      expect(document.querySelector(".rb-tip")?.textContent).toBe("Épaisseur constante");
    } finally {
      cleanup();
      vi.useRealTimers();
    }
  });
});

describe("OptionsPanel : pipette (OG23, T8)", () => {
  const flush = async (): Promise<void> => { for (let i = 0; i < 4; i++) await Promise.resolve(); };
  it("pipette : écrit la section retenue puis ferme", async () => {
    const { container, calls, picks, engine } = mount({ tool: "rect", selection: [] });
    fireEvent.click(container.querySelector('[data-more-colors="background"]')!);
    expect(container.querySelector("[data-color-picker]")).not.toBeNull();
    fireEvent.click(container.querySelector("[data-color-pipette]")!);
    expect(engine.pickColor).toHaveBeenCalledTimes(1);
    expect(container.querySelector("[data-color-picker]")).not.toBeNull(); // reste ouvert pendant l'armement
    picks[0]!("#336699");
    await flush();
    expect(calls.at(-1)).toEqual({ background: "#336699" });
    expect(container.querySelector("[data-color-picker]")).toBeNull();
  });
  it("pipette : la clé est figée à l'armement (Trait), lecture nulle n'écrit rien", async () => {
    const { container, calls, picks } = mount({ tool: "rect", selection: [] });
    fireEvent.click(container.querySelector('[data-more-colors="strokeColor"]')!);
    fireEvent.click(container.querySelector("[data-color-pipette]")!);
    picks[0]!("#102030");
    await flush();
    expect(calls.at(-1)).toEqual({ color: "#102030" });
    fireEvent.click(container.querySelector('[data-more-colors="strokeColor"]')!);
    fireEvent.click(container.querySelector("[data-color-pipette]")!);
    const n = calls.length;
    picks[1]!(null);
    await flush();
    expect(calls).toHaveLength(n);
  });
});

describe("OptionsPanel : pipette, désarmement (OG23, T17)", () => {
  const flush = async (): Promise<void> => { for (let i = 0; i < 4; i++) await Promise.resolve(); };
  it("armée pour le Trait puis ouverture du sélecteur du Fond : désarmée, rien n'est écrit au Trait", async () => {
    const { container, calls, picks, engine } = mount({ tool: "rect", selection: [] });
    fireEvent.click(container.querySelector('[data-more-colors="strokeColor"]')!);
    fireEvent.click(container.querySelector("[data-color-pipette]")!);
    fireEvent.click(container.querySelector('[data-more-colors="background"]')!);
    expect(engine.cancelPick).toHaveBeenCalledTimes(1);
    const n = calls.length;
    picks[0]!("#abcdef");
    await flush();
    expect(calls).toHaveLength(n);
    expect(container.querySelector("[data-color-picker]")).not.toBeNull(); // le sélecteur du Fond reste ouvert
  });
  it("sélecteur fermé pendant l'armement : la pipette est désarmée et la couleur lue n'écrit rien", async () => {
    const { container, calls, picks, engine } = mount({ tool: "rect", selection: [] });
    fireEvent.click(container.querySelector('[data-more-colors="strokeColor"]')!);
    fireEvent.click(container.querySelector("[data-color-pipette]")!);
    fireEvent.click(container.querySelector('[data-more-colors="strokeColor"]')!); // referme
    expect(container.querySelector("[data-color-picker]")).toBeNull();
    expect(engine.cancelPick).toHaveBeenCalledTimes(1);
    const n = calls.length;
    picks[0]!("#abcdef");
    await flush();
    expect(calls).toHaveLength(n);
  });
  it("sélection changée pendant l'armement : rien n'est écrit sur d'autres cibles", async () => {
    const a = rectEl("a", "#000000");
    const b = rectEl("b", "#000000");
    const [sel, setSel] = createSignal<string[]>(["a"]);
    const picks: ((c: string | null) => void)[] = [];
    const calls: Partial<ItemStyle>[] = [];
    const engine = {
      setItemStyle: vi.fn((p: Partial<ItemStyle>) => { calls.push(p); }),
      pickColor: vi.fn(() => new Promise<string | null>((r) => { picks.push(r); })),
      cancelPick: vi.fn(),
    };
    const state = () => ({ tool: "select", selection: sel(), itemStyle: DEFAULT_ITEM_STYLE, selectionUnits: sel().length, textFormat: null }) as unknown as EngineState;
    const { container } = render(() => (
      <OptionsPanel engine={() => engine as never} state={state} element={(id) => [a, b].find((e) => e.id === id) ?? null} presets={() => presets}
        size={() => "s"} profileId={() => "p"} settings={opened()} annotating={() => false} sideStart={() => null} />
    ));
    fireEvent.click(container.querySelector('[data-more-colors="strokeColor"]')!);
    fireEvent.click(container.querySelector("[data-color-pipette]")!);
    setSel(["a", "b"]);
    picks[0]!("#123456");
    await flush();
    expect(calls).toHaveLength(0);
  });
});

describe("OptionsPanel (OG23, T13) : section Image et Glisser une copie", () => {
  const image = { id: "i", kind: "image", transform: [1, 0, 0, 1, 0, 0], image: {} } as unknown as ElementView;
  const withCopy = (e: ElementView, on: boolean): ElementView => ({ ...e, ...(on ? { look: { dragCopy: true } } : {}) }) as ElementView;
  const toggle = (c: HTMLElement): HTMLElement => c.querySelector('[data-option-value="drag-copy"]')!;
  it("image seule : section Image ouverte", () => {
    const { container } = mount({ tool: "select", selection: [image] });
    const sec = container.querySelector('[data-option="image"]')!;
    expect(sec).not.toBeNull();
    expect(sec.hasAttribute("data-open")).toBe(true);
    expect([...sec.querySelectorAll("[data-image-action]")].map((b) => b.getAttribute("data-image-action"))).toEqual(["panel-crop", "panel-background", "panel-retouch"]);
  });
  it('Rogner appelle openImage("crop")', () => {
    const openImage = vi.fn();
    const { container } = mount({ tool: "select", selection: [image], openImage });
    fireEvent.click(container.querySelector('[data-image-action="panel-crop"]')!);
    fireEvent.click(container.querySelector('[data-image-action="panel-background"]')!);
    fireEvent.click(container.querySelector('[data-image-action="panel-retouch"]')!);
    expect(openImage.mock.calls).toEqual([["crop"], ["background"], [null]]);
  });
  it("bascule mixte", () => {
    const { container, engine } = mount({ tool: "select", selection: [withCopy(rectEl("a", "#000000"), true), rectEl("b", "#000000")] });
    const t = toggle(container);
    expect(t.getAttribute("aria-pressed")).toBe("mixed");
    expect(t.hasAttribute("data-mixed")).toBe(true);
    fireEvent.click(t);
    expect(engine.setDragCopy).toHaveBeenCalledWith(true);
  });
  it("bascule : pose puis retire", () => {
    const off = mount({ tool: "select", selection: [rectEl("a", "#000000")] });
    expect(toggle(off.container).getAttribute("aria-pressed")).toBe("false");
    fireEvent.click(toggle(off.container));
    expect(off.engine.setDragCopy).toHaveBeenLastCalledWith(true);
    cleanup();
    const on = mount({ tool: "select", selection: [withCopy(rectEl("a", "#000000"), true), withCopy(rectEl("b", "#000000"), true)] });
    expect(toggle(on.container).getAttribute("aria-pressed")).toBe("true");
    fireEvent.click(toggle(on.container));
    expect(on.engine.setDragCopy).toHaveBeenLastCalledWith(false);
  });
  it("bascule grisée quand aucune cible ne l'admet", () => {
    const unknown = { id: "t", kind: "unknown", transform: [1, 0, 0, 1, 0, 0] } as unknown as ElementView;
    const { container } = mount({ tool: "select", selection: [unknown] });
    expect(toggle(container).hasAttribute("disabled")).toBe(true);
  });
});

describe("OptionsPanel : Modifier les points (OG12 T11)", () => {
  function lineEl(id: string, shape: "line" | "arrow", elbowed = false): ElementView {
    return { id, kind: "shape", style: { color: "#000000", width: 4 }, shape: { shape, w: 100, h: 0, fill: null }, ...(elbowed ? { look: { elbowed: true } } : {}) } as unknown as ElementView;
  }
  const editBtn = '[data-option-value="line-edit"]';
  const removeBtn = '[data-option-value="point-remove"]';
  it("Modifier les points : visible pour une ligne seule (cible 44 px), appelle editLinePoints", () => {
    const { container, engine } = mount({ tool: "select", selection: [lineEl("l", "line")] });
    const b = container.querySelector(editBtn);
    expect(b).not.toBeNull();
    expect(b!.classList.contains("rb-opt-btn")).toBe(true);
    fireEvent.click(b!);
    expect(engine.editLinePoints).toHaveBeenCalledTimes(1);
    expect(container.querySelector(removeBtn)).toBeNull();
  });
  it("Modifier les points : absent pour une flèche coudée, pour deux lignes, pour un rectangle et en édition", () => {
    expect(mount({ tool: "select", selection: [lineEl("a", "arrow", true)] }).container.querySelector(editBtn)).toBeNull();
    cleanup();
    expect(mount({ tool: "select", selection: [lineEl("a", "line"), lineEl("b", "line")] }).container.querySelector(editBtn)).toBeNull();
    cleanup();
    expect(mount({ tool: "select", selection: [lineEl("a", "arrow")], lineEditing: "a" }).container.querySelector(editBtn)).toBeNull();
  });
  it("Modifier les points sur une forme : bouton visible pour rectangle, losange, ellipse, dans la section points ; pas pour un texte", () => {
    const shapeEl = (shape: string): ElementView =>
      ({ id: "s", kind: "shape", style: { color: "#000000", width: 4 }, shape: { shape, w: 100, h: 60, fill: null } }) as unknown as ElementView;
    for (const k of ["rect", "diamond", "ellipse"]) {
      const { container } = mount({ tool: "select", selection: [shapeEl(k)] });
      const b = container.querySelector(`[data-section="points"] ${editBtn}`);
      expect(b, k).not.toBeNull();
      expect(b!.classList.contains("rb-opt-btn")).toBe(true);
      cleanup();
    }
    const txt = { id: "t", kind: "text", style: { color: "#000000", width: 4 }, text: { content: "a", size: 36, boxWidth: 100, boxHeight: 40, spans: [{ text: "a", attrs: {} }] } } as unknown as ElementView;
    expect(mount({ tool: "select", selection: [txt] }).container.querySelector(editBtn)).toBeNull();
  });
  it("Retirer le point : visible en édition avec un point choisi, appelle removeLinePoints ; absent sans point choisi", () => {
    expect(mount({ tool: "select", selection: [lineEl("a", "line")], lineEditing: "a", linePoints: 0 }).container.querySelector(removeBtn)).toBeNull();
    cleanup();
    const { container, engine } = mount({ tool: "select", selection: [lineEl("a", "line")], lineEditing: "a", linePoints: 1 });
    const b = container.querySelector(removeBtn);
    expect(b).not.toBeNull();
    fireEvent.click(b!);
    expect(engine.removeLinePoints).toHaveBeenCalledTimes(1);
  });
  it("DS10 : outil Tableau, case active : cinq sections (Tableau de tri au lot C) ; un appui va à engine.tableLook", () => {
    const { container, engine } = mount({ tool: "table", selection: [], tableCell: { id: "t", row: 0, col: 0, rows: 2, cols: 2, ha: "left", va: "top", border: null } });
    expect([...container.querySelectorAll("[data-option]")].map((e) => e.getAttribute("data-option"))).toEqual(["tableObjects", "tableAlign", "tableBorder", "tableRows", "tableAccept"]);
    fireEvent.click(container.querySelector('[data-option="tableAlign"] [data-option-value="center"]')!);
    expect(engine.tableLook).toHaveBeenCalledWith({ key: "ha", value: "center" });
  });
  it("DS10 : outil Tableau sans case active : aucun panneau", () => {
    expect(mount({ tool: "table", selection: [] }).container.querySelector("[data-options]")).toBeNull();
  });
});

describe("OptionsPanel (OG34) : sections Média et Objet 3D en accordéon", () => {
  const media = { id: "m", kind: "media", transform: [1, 0, 0, 1, 0, 0], media: {} } as unknown as ElementView;
  const model = { id: "o", kind: "model3d", transform: [1, 0, 0, 1, 0, 0], model3d: {} } as unknown as ElementView;
  it("média seul : section Média ouverte, en-tête d'accordéon, corps fourni par l'appelant", () => {
    const { container } = mount({ tool: "select", selection: [media], media: () => <div data-media-bar>barre</div> });
    const sec = container.querySelector('[data-option="media"]')!;
    expect(sec.hasAttribute("data-open")).toBe(true);
    expect(sec.querySelector('[data-option-head="media"]')!.textContent).toContain("Média");
    expect(sec.querySelector(".rb-opt-body [data-media-bar]")).not.toBeNull();
    fireEvent.click(sec.querySelector('[data-option-head="media"]')!);
    expect(container.querySelector('[data-option="media"]')!.hasAttribute("data-open")).toBe(false);
    expect((container.querySelector('#opt-body-media') as HTMLElement).hidden).toBe(true);
  });
  it("objet 3D seul : section Objet 3D ouverte, corps fourni par l'appelant", () => {
    const { container } = mount({ tool: "select", selection: [model], model3d: () => <div data-model3d-bar>barre</div> });
    const sec = container.querySelector('[data-option="model3d"]')!;
    expect(sec.hasAttribute("data-open")).toBe(true);
    expect(sec.querySelector('[data-option-head="model3d"]')!.textContent).toContain("Modèle 3D");
    expect(sec.querySelector(".rb-opt-body [data-model3d-bar]")).not.toBeNull();
  });
});

describe("OptionsPanel (OG87) : clic fantôme au doigt", () => {
  // Au doigt, le navigateur envoie le clic de compatibilité après le relâché, au point touché : si le toucher a choisi
  // une image sous l'emplacement du panneau, ce clic tombe sur « Retirer le fond » apparu sous le doigt (reste d'OG34).
  const image = { id: "i", kind: "image", transform: [1, 0, 0, 1, 0, 0], image: {} } as unknown as ElementView;
  const BG = '[data-image-action="panel-background"]';
  let stage: HTMLElement;
  beforeEach(() => { stage = document.body.appendChild(document.createElement("div")); });
  afterEach(() => { stage.remove(); });
  const mountImage = () => {
    const openImage = vi.fn();
    const { container } = mount({ tool: "select", selection: [image], openImage });
    return { openImage, b: container.querySelector(BG)! };
  };
  const tap = (down: Element, click: Element): void => {
    fireEvent.pointerDown(down, { pointerType: "touch", pointerId: 7, isPrimary: true });
    fireEvent.pointerUp(down, { pointerType: "touch", pointerId: 7, isPrimary: true });
    fireEvent.click(click, { detail: 1 });
  };
  it("toucher posé hors du panneau : son clic tombé sur le panneau ne déclenche rien", () => {
    const { openImage, b } = mountImage();
    tap(stage, b);
    expect(openImage).not.toHaveBeenCalled();
  });
  it("toucher posé sur le bouton : l'action part", () => {
    const { openImage, b } = mountImage();
    tap(b, b);
    expect(openImage.mock.calls).toEqual([["background"]]);
  });
  it("clavier (clic sans appui, detail 0) : l'action part", () => {
    const { openImage, b } = mountImage();
    fireEvent.pointerDown(stage, { pointerType: "touch" });
    fireEvent.click(b, { detail: 0 });
    expect(openImage.mock.calls).toEqual([["background"]]);
  });
  it("toucher hors du panneau : ni segment ni en-tête de section ne réagit à son clic", () => {
    const { container, engine } = mount({ tool: "select", selection: [rectEl("a", "#000000")] });
    const head = container.querySelector('[data-option-head="strokeWidth"]')!;
    const open = head.getAttribute("aria-expanded");
    tap(stage, head);
    tap(stage, container.querySelector('[data-option="strokeWidth"] [data-option-value]')!);
    expect(head.getAttribute("aria-expanded")).toBe(open);
    expect(engine.setItemStyle).not.toHaveBeenCalled();
  });
  // Le navigateur émet `click` en PointerEvent, avec le pointerId de l'appui : chaque pointeur est jugé par son propre appui.
  const pointerClick = (el: Element, pointerId: number): void => {
    el.dispatchEvent(new PointerEvent("click", { bubbles: true, cancelable: true, detail: 1, pointerId, pointerType: "touch" }));
  };
  it("paume posée sur la scène pendant le toucher du bouton : l'action part", () => {
    const { openImage, b } = mountImage();
    fireEvent.pointerDown(b, { pointerType: "touch", pointerId: 1 });
    fireEvent.pointerDown(stage, { pointerType: "touch", pointerId: 2 });
    pointerClick(b, 1);
    expect(openImage.mock.calls).toEqual([["background"]]);
  });
  it("second doigt posé dans le panneau : le clic du premier, posé hors du panneau, ne déclenche rien", () => {
    const { openImage, b } = mountImage();
    fireEvent.pointerDown(stage, { pointerType: "touch", pointerId: 1 });
    fireEvent.pointerDown(b, { pointerType: "touch", pointerId: 2 });
    pointerClick(b, 1);
    expect(openImage).not.toHaveBeenCalled();
  });
  it("mousedown de compatibilité d'un toucher posé hors du panneau : annulé", () => {
    const { b } = mountImage();
    fireEvent.pointerDown(stage, { pointerType: "touch", pointerId: 3 });
    // Le curseur d'opacité bouge au mousedown : ce mousedown n'atteint plus aucun contrôle du panneau.
    const reached = vi.fn();
    b.addEventListener("mousedown", reached);
    const md = new MouseEvent("mousedown", { bubbles: true, cancelable: true, detail: 1 });
    b.dispatchEvent(md);
    expect(reached).not.toHaveBeenCalled();
    expect(md.defaultPrevented).toBe(true);
  });
});

describe("OptionsPanel : Encre (OH12)", () => {
  const inkStyle = (inkFade: ItemStyle["inkFade"]): ItemStyle => ({ ...DEFAULT_ITEM_STYLE, inkFade });
  it("Encre : Reste enfoncé, pas de durée ; S'efface seule écrit 10", () => {
    const { container, calls } = mount({ tool: "pen", selection: [], itemStyle: inkStyle("off") });
    const sec = container.querySelector('[data-option="ink"]')!;
    expect(sec.querySelector('[data-option-value="keep"]')!.getAttribute("aria-checked")).toBe("true");
    expect(sec.querySelector('[data-option-value="10"]')).toBeNull();
    fireEvent.click(sec.querySelector('[data-option-value="fade"]')!);
    expect(calls).toContainEqual({ inkFade: "10" });
  });
  it("Encre : 3 s enfoncé ; Au trait suivant écrit next", () => {
    const { container, calls } = mount({ tool: "pen", selection: [], itemStyle: inkStyle("3") });
    const sec = container.querySelector('[data-option="ink"]')!;
    expect(sec.querySelector('[data-option-value="3"]')!.getAttribute("aria-checked")).toBe("true");
    fireEvent.click(sec.querySelector('[data-option-value="next"]')!);
    expect(calls).toContainEqual({ inkFade: "next" });
  });
});

describe("OptionsPanel OG91 : espace entre les lignes et entre les paragraphes (T5)", () => {
  const imported = (): ElementView =>
    ({ id: "t", kind: "text", style: { color: "#000000", width: 4 }, look: { lineHeight: 1.2, spaceBefore: 0.5, spaceAfter: 0.5 }, text: { content: "abc", size: 36, boxWidth: 100, boxHeight: 40, spans: [{ text: "abc", attrs: {} }] } }) as unknown as ElementView;
  const choices = (c: HTMLElement, sec: string): HTMLButtonElement[] => [...c.querySelectorAll<HTMLButtonElement>(`[data-option="${sec}"] [data-choice]`)];

  it("OG91 quatre pastilles par section", () => {
    const { container } = mount({ tool: "text", selection: [] });
    const lines = choices(container, "lineSpacing");
    expect(lines.map((b) => b.getAttribute("data-choice"))).toEqual(["1", "1.25", "1.75", "2.5"]);
    ["Serré", "Normal", "Aéré", "Double"].forEach((w, i) => expect(lines[i]!.textContent).toContain(w));
    const paras = choices(container, "paragraphSpacing");
    expect(paras.map((b) => b.getAttribute("data-choice"))).toEqual(["0", "0.5", "1", "1.5"]);
    ["Aucun", "Petit", "Moyen", "Grand"].forEach((w, i) => expect(paras[i]!.textContent).toContain(w));
    expect(container.querySelector('[data-edit="lineSpacing"]')!.getAttribute("aria-label")).toBe("Espace entre les lignes");
    expect(container.querySelector('[data-edit="paragraphSpacing"]')!.getAttribute("aria-label")).toBe("Espace entre paragraphes");
  });
  it("OG91 texte importé (1,2 ; 0,5 + 0,5) : aucune pastille d'interligne, « Moyen » en paragraphes ; un appui écrit la valeur", () => {
    const { container, calls } = mount({ tool: "select", selection: [imported()] });
    expect(container.querySelector('[data-option="lineSpacing"] [aria-checked="true"]')).toBeNull();
    expect(container.querySelector('[data-option="paragraphSpacing"] [aria-checked="true"]')!.getAttribute("data-choice")).toBe("1");
    fireEvent.click(container.querySelector('[data-option="lineSpacing"] [data-choice="1.75"]')!);
    expect(calls).toContainEqual({ lineHeight: 1.75 });
    fireEvent.click(container.querySelector('[data-option="paragraphSpacing"] [data-choice="1"]')!);
    expect(calls).toContainEqual({ spaceAfter: 1 });
  });
  it("OG91 clavier : « Normal » prend le focus, la flèche droite choisit « Aéré »", async () => {
    const { container, calls } = mount({ tool: "text", selection: [] });
    const normal = container.querySelector<HTMLButtonElement>('[data-option="lineSpacing"] [data-choice="1.25"]')!;
    expect(normal.tabIndex).toBe(0);
    expect(container.querySelector<HTMLButtonElement>('[data-option="lineSpacing"] [data-choice="1"]')!.tabIndex).toBe(-1);
    normal.focus();
    fireEvent.keyDown(document.activeElement!, { key: "ArrowRight" });
    await Promise.resolve();
    expect(calls).toContainEqual({ lineHeight: 1.75 });
  });
});

describe("OptionsPanel OG91 : Justifié (T6)", () => {
  it("OG91 Justifié en 4e segment", () => {
    const { container, calls } = mount({ tool: "text", selection: [] });
    const bs = [...container.querySelectorAll<HTMLButtonElement>('[data-option="textAlign"] [data-choice]')];
    expect(bs.map((b) => b.getAttribute("data-choice"))).toEqual(["left", "center", "right", "justify"]);
    expect(bs[3]!.textContent).toContain("Justifié");
    fireEvent.click(bs[3]!);
    expect(calls).toContainEqual({ textAlign: "justify" });
  });
});

describe("OT93 OptionsPanel : choix de la monnaie", () => {
  function mountMoney(mark: string) {
    const setMaths = vi.fn();
    const settings = opened();
    const state = { tool: "money", selection: [], itemStyle: DEFAULT_ITEM_STYLE, selectionUnits: 0, textFormat: null, lineEditing: null, linePointsSelected: 0, tableCell: null, maths: { ...DEFAULT_MATHS, money: { mark } } } as unknown as EngineState;
    const { container } = render(() => (
      <OptionsPanel engine={() => ({ setItemStyle: vi.fn(), setMaths }) as never} state={() => state} element={() => null} presets={() => presets} size={() => "s"}
        profileId={() => "p"} settings={settings} annotating={() => false} sideStart={() => null} />
    ));
    const q = <T extends Element>(sel: string): T => container.querySelector<T>(sel)!;
    return { setMaths, settings, q };
  }
  it("sept monnaies par leur nom et leur symbole ; en choisir une propose son unité et la garde sur l'appareil", () => {
    const { setMaths, settings, q } = mountMoney("EUR/coin/200");
    const list = q<HTMLSelectElement>('select[data-money-currency]');
    expect(list.value).toBe("EUR");
    expect([...list.options].map((o) => o.textContent)).toEqual(["Euro (€)", "Livre sterling (£)", "Dollar américain ($)", "Yuan chinois (¥)", "Roupie indienne (₹)", "Rouble russe (₽)", "Yen japonais (¥)"]);
    fireEvent.change(list, { target: { value: "JPY" } });
    expect(setMaths).toHaveBeenCalledWith(expect.objectContaining({ money: { mark: "JPY/coin/100" } }));
    expect(settings.currency()).toBe("JPY");
  });
  it("au clavier, la liste garde le focus d'une flèche à l'autre ; au doigt, le clavier revient au tableau", () => {
    const { q } = mountMoney("EUR/coin/200");
    const list = q<HTMLSelectElement>('select[data-money-currency]');
    list.focus();
    fireEvent.keyDown(list, { key: "ArrowDown" });
    fireEvent.change(list, { target: { value: "GBP" } });
    expect(document.activeElement).toBe(list);
    fireEvent.pointerDown(list);
    fireEvent.change(list, { target: { value: "USD" } });
    expect(document.activeElement).not.toBe(list);
  });
  it("dit si le dessin est vrai ou simplifié", () => {
    expect(["EUR/coin/200", "GBP/note/500", "INR/note/2000"].map((m) => mountMoney(m).q("[data-money-drawing]").textContent)).toEqual(["Vrai dessin", "Billets : vrai dessin. Pièces : dessin simplifié", "Dessin simplifié"]);
  });
  it("− et + : valeurs de la monnaie, bornées ; le lecteur d'écran entend la monnaie", () => {
    const { setMaths, q } = mountMoney("INR/note/50000");
    expect(q("[data-maths-value]").textContent).toBe("500 roupies");
    const [minus, plus] = [q<HTMLButtonElement>('[data-maths-step="money:-1"]'), q<HTMLButtonElement>('[data-maths-step="money:1"]')];
    expect(plus.disabled).toBe(true);
    expect(minus.getAttribute("aria-label")).toBe("Valeur, roupie indienne : moins");
    fireEvent.click(minus);
    expect(setMaths).toHaveBeenCalledWith(expect.objectContaining({ money: { mark: "INR/note/20000" } }));
  });
});

describe("OH47 OptionsPanel : polygone et élastique", () => {
  function mountGeo(tool: string, extra: { polygon?: { sides: number; triangle: string }; elastic?: string | null } = {}) {
    const setPolygon = vi.fn();
    const setElastic = vi.fn();
    const engine = { setItemStyle: vi.fn(), setPolygon, setElastic, runAll: vi.fn(() => null), run: vi.fn(() => null), tableAction: vi.fn(), tableLook: vi.fn() };
    const state = { tool, selection: [], itemStyle: DEFAULT_ITEM_STYLE, selectionUnits: 0, textFormat: null, lineEditing: null, linePointsSelected: 0, tableCell: null, polygon: extra.polygon ?? { sides: 3, triangle: "equilateral" }, elastic: extra.elastic ?? null } as unknown as EngineState;
    const r = render(() => (
      <OptionsPanel engine={() => engine as never} state={() => state} element={() => null} presets={() => presets} size={() => "s"}
        profileId={() => "p"} settings={opened()} annotating={() => false} sideStart={() => null} />
    ));
    return { ...r, setPolygon, setElastic };
  }
  const sec = (c: HTMLElement, k: string) => c.querySelector(`[data-option="${k}"]`) as HTMLElement;
  it("OH48 réglages − valeur + du panneau : icônes Lucide minus et plus à la place des signes de texte, cibles inchangées", () => {
    const { container } = mountGeo("number-line");
    const minus = container.querySelector('[data-maths-step="numberLine.step:-1"]')!;
    const plus = container.querySelector('[data-maths-step="numberLine.step:1"]')!;
    expect(minus.querySelector('svg[data-icon="minus"]')).not.toBeNull();
    expect(plus.querySelector('svg[data-icon="plus"]')).not.toBeNull();
    expect(minus.textContent).toBe("");
    expect(minus.getAttribute("aria-label")).toBe("Pas : moins");
    expect(minus.classList.contains("rb-polygon-step")).toBe(true);
  });
  it("OH47 Nombre de côtés : − désactivé à 3, + appelle setPolygon(4), nombre lu « 3 »", () => {
    const { container, setPolygon } = mountGeo("polygon");
    const s = sec(container, "polygonSides");
    expect(s.querySelector("[data-polygon-sides]")!.textContent).toBe("3");
    expect((s.querySelector('button[data-polygon-step="-1"]') as HTMLButtonElement).disabled).toBe(true);
    expect(s.querySelector('button[data-polygon-step="-1"]')!.getAttribute("aria-label")).toBe("Moins de côtés");
    fireEvent.click(s.querySelector('button[data-polygon-step="1"]')!);
    expect(setPolygon).toHaveBeenCalledWith({ sides: 4, triangle: "equilateral" });
  });
  it("OH47 à 3 côtés : trois triangles, l'équilatéral pressé ; toucher « Triangle rectangle » appelle setPolygon", () => {
    const { container, setPolygon } = mountGeo("polygon");
    const s = sec(container, "polygonSides");
    expect([...s.querySelectorAll("[data-option-value]")].map((b) => b.textContent)).toEqual(["Triangle équilatéral", "Triangle isocèle", "Triangle rectangle"]);
    expect(s.querySelector('[data-option-value="equilateral"]')!.getAttribute("aria-pressed")).toBe("true");
    fireEvent.click(s.querySelector('[data-option-value="right"]')!);
    expect(setPolygon).toHaveBeenCalledWith({ sides: 3, triangle: "right" });
  });
  it("OH47 à 4 côtés : « Carré », plus de triangles ; à 12 : + désactivé", () => {
    const four = mountGeo("polygon", { polygon: { sides: 4, triangle: "equilateral" } });
    const s4 = sec(four.container, "polygonSides");
    expect(s4.querySelector('[data-polygon-shape="square"]')!.textContent).toBe("Carré");
    expect(s4.querySelector("[data-option-value]")).toBeNull();
    cleanup();
    const twelve = mountGeo("polygon", { polygon: { sides: 12, triangle: "equilateral" } });
    const s12 = sec(twelve.container, "polygonSides");
    expect((s12.querySelector('button[data-polygon-step="1"]') as HTMLButtonElement).disabled).toBe(true);
    expect(s12.querySelector('[data-polygon-shape="square"]')).toBeNull();
  });
  it("OH47 boutons de la section de 48 px au moins", () => {
    const { container } = mountGeo("polygon");
    expect(container.querySelectorAll(".rb-polygon-step").length).toBe(2);
    expect(container.querySelectorAll(".rb-polygon-choice").length).toBe(3);
    const css = readFileSync(join(__dirname, "rb.css"), "utf8");
    const rule = /\.rb-polygon-step,\s*\.rb-polygon-choice\s*\{([^}]*)\}/.exec(css);
    expect(rule).not.toBeNull();
    expect(rule![1]).toMatch(/min-width:\s*var\(--rb-btn-m\)/);
    expect(rule![1]).toMatch(/min-height:\s*var\(--rb-btn-m\)/);
    expect(css).toMatch(/\[data-option="elastic"\]\s*\.rb-pick\s*\{[^}]*min-width:\s*var\(--rb-btn-m\)[^}]*min-height:\s*var\(--rb-btn-m\)/);
  });
  it("OH47 Élastique (outil Tracé) : « Sans » et six pastilles nommées ; Vert, Sans ; pastille de l'état pressée", () => {
    const { container, setElastic } = mountGeo("trace", { elastic: "#2f9e44" });
    const s = sec(container, "elastic");
    const picks = [...s.querySelectorAll("[data-option-value]")];
    expect(picks.map((b) => b.getAttribute("aria-label"))).toEqual(["Sans", "Rouge", "Orange", "Jaune", "Vert", "Bleu", "Violet"]);
    expect(s.querySelector('[data-option-value="#2f9e44"]')!.getAttribute("aria-pressed")).toBe("true");
    expect(s.querySelector('[data-option-value="transparent"]')!.getAttribute("aria-pressed")).toBe("false");
    fireEvent.click(s.querySelector('[data-option-value="#e03131"]')!);
    expect(setElastic).toHaveBeenCalledWith("#e03131");
    fireEvent.click(s.querySelector('[data-option-value="transparent"]')!);
    expect(setElastic).toHaveBeenCalledWith(null);
    expect(sec(container, "strokeColor")).toBeNull();
    expect(sec(container, "strokeWidth")).toBeNull();
    expect(sec(container, "background")).toBeNull();
  });
});

describe("OptionsPanel mobile (OI61 T4)", () => {
  const ptr = (type: string, x: number, y: number): PointerEvent => new PointerEvent(type, { clientX: x, clientY: y, pointerId: 1, bubbles: true, button: 0 });
  const grip = (c: HTMLElement): HTMLElement => c.querySelector<HTMLElement>("[data-island-grip]")!;
  const at = (c: HTMLElement): [string, string] => { const r = c.querySelector<HTMLElement>("[data-options]")!; return [r.style.left, r.style.top]; };

  it("poignée des options : libellé et cible", () => {
    const { container } = mount({ tool: "rect", selection: [] });
    expect(grip(container).getAttribute("aria-label")).toBe("Déplacer les options (flèches ; Maj : grand pas ; Début : remettre à sa place)");
    expect(grip(container).closest("[data-options]")).not.toBeNull();
  });
  it("poignée des options : glisser écrit x, y sous options", () => {
    const { container, settings } = mount({ tool: "rect", selection: [] });
    fireEvent.click(container.querySelector("[data-options-toggle]")!); // replié : `collapsed` doit rester tel quel
    const [x0, y0] = at(container).map((v) => Number.parseInt(v, 10)) as [number, number];
    const g = grip(container);
    g.dispatchEvent(ptr("pointerdown", 100, 100));
    g.dispatchEvent(ptr("pointermove", 250, 300));
    g.dispatchEvent(ptr("pointerup", 250, 300));
    const s = settings.island("p", "options");
    expect(s.at).toEqual({ x: x0 + 150, y: y0 + 200 });
    expect(s.collapsed).toBe(true);
    expect(at(container)).toEqual([`${x0 + 150}px`, `${y0 + 200}px`]);
  });
  it("options déplacé ne suit plus la barre latérale", () => {
    const [w, setW] = createSignal(100);
    const { container } = mount({ tool: "rect", selection: [], side: () => ({ x: 0, y: 0, w: w(), h: 300 }) });
    const g = grip(container);
    g.dispatchEvent(ptr("pointerdown", 100, 100));
    g.dispatchEvent(ptr("pointermove", 250, 300));
    g.dispatchEvent(ptr("pointerup", 250, 300));
    const moved = at(container);
    setW(300);
    expect(at(container)).toEqual(moved);
  });
  it("epoch relit l'appareil", () => {
    const [epoch, setEpoch] = createSignal(0);
    const { container, settings } = mount({ tool: "rect", selection: [], epoch });
    const start = at(container);
    const g = grip(container);
    g.dispatchEvent(ptr("pointerdown", 100, 100));
    g.dispatchEvent(ptr("pointermove", 250, 300));
    g.dispatchEvent(ptr("pointerup", 250, 300));
    expect(at(container)).not.toEqual(start);
    settings.setIsland("p", "options", { at: null, collapsed: null });
    setEpoch(1);
    expect(at(container)).toEqual(start);
  });
  it("replié garde sliders-horizontal et la poignée", () => {
    const { container } = mount({ tool: "rect", selection: [] });
    fireEvent.click(container.querySelector("[data-options-toggle]")!);
    expect(container.querySelector("[data-option]")).toBeNull();
    expect(container.querySelector("[data-options-toggle] [data-icon='sliders-horizontal'], [data-options-toggle] use")).not.toBeNull();
    expect(grip(container)).not.toBeNull();
  });
  it("poignée des options : flèches 16 px, Maj 64, Début remet à sa place", () => {
    const { container, settings } = mount({ tool: "rect", selection: [] });
    const [x0, y0] = at(container).map((v) => Number.parseInt(v, 10)) as [number, number];
    const g = grip(container);
    g.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true, cancelable: true }));
    expect(settings.island("p", "options").at).toEqual({ x: x0 + 16, y: y0 });
    g.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowDown", shiftKey: true, bubbles: true, cancelable: true }));
    expect(settings.island("p", "options").at).toEqual({ x: x0 + 16, y: y0 + 64 });
    g.dispatchEvent(new KeyboardEvent("keydown", { key: "Home", bubbles: true, cancelable: true }));
    expect(settings.island("p", "options").at).toBeNull();
    expect(at(container)).toEqual([`${x0}px`, `${y0}px`]);
  });
});

describe("OptionsPanel mobile : bornes, clavier et devant (OI61 D9, D11, D17)", () => {
  const ptr = (type: string, x: number, y: number): PointerEvent => new PointerEvent(type, { clientX: x, clientY: y, pointerId: 1, bubbles: true, button: 0 });
  const grip = (c: HTMLElement): HTMLElement => c.querySelector<HTMLElement>("[data-island-grip]")!;
  const panel = (c: HTMLElement): HTMLElement => c.querySelector<HTMLElement>("[data-options]")!;
  const px = (v: string): number => Number.parseInt(v, 10);
  /** Panneau de 248 px de large, 400 de haut naturel, bridé par son `max-block-size` (comme le navigateur) ; première
   *  section à 60 px du haut, haute de 100 : le plancher est 160. */
  const W = 248;
  const NAT = 400;
  const FLOOR = 60 + 100;
  const KEYS = ["offsetWidth", "offsetHeight", "clientHeight", "scrollHeight", "offsetTop"] as const;
  let kept: (PropertyDescriptor | undefined)[] = [];
  function sized(area: { w: number; h: number }): void {
    kept = KEYS.map((k) => Object.getOwnPropertyDescriptor(HTMLElement.prototype, k));
    const shown = (el: HTMLElement): number => {
      const m = px(el.style.getPropertyValue("max-block-size"));
      return Number.isFinite(m) ? Math.min(NAT, Math.max(0, m)) : NAT;
    };
    const def = (k: (typeof KEYS)[number], get: (el: HTMLElement) => number): void => {
      Object.defineProperty(HTMLElement.prototype, k, { configurable: true, get() { return get(this as HTMLElement); } });
    };
    def("offsetWidth", (el) => (el.matches("[data-options]") ? W : 0));
    def("offsetHeight", (el) => (el.matches("[data-options]") ? shown(el) : el.matches(".rb-options-sec") ? 100 : 0));
    def("clientHeight", (el) => (el.matches("[data-options]") ? shown(el) : 0));
    def("scrollHeight", (el) => (el.matches("[data-options]") ? NAT : 0));
    def("offsetTop", (el) => (el.matches(".rb-options-sec") ? 60 : 0));
    const real = Element.prototype.getBoundingClientRect;
    vi.spyOn(Element.prototype, "getBoundingClientRect").mockImplementation(function (this: Element) {
      if (!this.matches("[data-options]") && this.querySelector("[data-options]") !== null) {
        return { x: 0, y: 0, left: 0, top: 0, width: area.w, height: area.h, right: area.w, bottom: area.h, toJSON: () => ({}) } as DOMRect;
      }
      return real.call(this);
    });
  }
  afterEach(() => {
    KEYS.forEach((k, i) => {
      const d = kept[i];
      if (d) Object.defineProperty(HTMLElement.prototype, k, d);
      else delete (HTMLElement.prototype as unknown as Record<string, unknown>)[k];
    });
    kept = [];
    vi.restoreAllMocks();
  });

  it("D11 (discrimine) : position gardée hors de la case (fenêtre rapetissée) : rebornée à l'affichage, jamais réécrite ; la flèche part de la place montrée", () => {
    sized({ w: 800, h: 600 });
    const [epoch, setEpoch] = createSignal(0);
    const { container, settings } = mount({ tool: "rect", selection: [], epoch });
    settings.setIsland("p", "options", { at: { x: 1024, y: 100 }, collapsed: null });
    setEpoch(1);
    expect([panel(container).style.left, panel(container).style.top]).toEqual([`${800 - W - 16}px`, "100px"]);
    expect(settings.island("p", "options").at).toEqual({ x: 1024, y: 100 });
    grip(container).dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowLeft", bubbles: true, cancelable: true }));
    expect(settings.island("p", "options").at).toEqual({ x: 800 - W - 16 - 16, y: 100 });
  });

  it("D11 (discrimine) : glissé vers le bas, glisser après glisser, à 800 de haut : jamais sous la poignée et une section entière", () => {
    sized({ w: 1280, h: 800 });
    const { container, settings } = mount({ tool: "rect", selection: [] });
    const g = grip(container);
    for (let i = 0; i < 6; i++) {
      g.dispatchEvent(ptr("pointerdown", 100, 100));
      g.dispatchEvent(ptr("pointermove", 100, 500));
      g.dispatchEvent(ptr("pointerup", 100, 500));
    }
    expect(px(panel(container).style.getPropertyValue("max-block-size"))).toBeGreaterThanOrEqual(FLOOR);
    expect(px(panel(container).style.top)).toBeLessThanOrEqual(800 - 88 - FLOOR);
    expect(settings.island("p", "options").at!.y).toBeLessThanOrEqual(800 - 88 - FLOOR);
  });

  it("D9 (discrimine) : Entrée ou Échap sur la poignée des options : fin, focus rendu à la scène comme pour les barres", () => {
    const onDone = vi.fn();
    const { container } = mount({ tool: "rect", selection: [], onDone });
    const g = grip(container);
    g.focus();
    g.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true }));
    expect(onDone).toHaveBeenCalledTimes(1);
    g.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true }));
    expect(onDone).toHaveBeenCalledTimes(2);
  });

  it("D17 (discrimine) : poignée des options appuyée ou prise au clavier : le panneau passe devant (data-front)", () => {
    const { container } = mount({ tool: "rect", selection: [] });
    expect(panel(container).hasAttribute("data-front")).toBe(false);
    const g = grip(container);
    g.dispatchEvent(ptr("pointerdown", 100, 100));
    g.dispatchEvent(ptr("pointerup", 100, 100));
    expect(panel(container).getAttribute("data-front")).toBe("1");
  });
});

import { SOLID_KINDS, solidOutline } from "../engine/maths/solids";

describe("OH49 OptionsPanel : vignettes des solides", () => {
  function mountSolids(kind = "cube") {
    const setSolidKind = vi.fn();
    const engine = { setItemStyle: vi.fn(), setSolidKind, runAll: vi.fn(() => null), run: vi.fn(() => null) };
    const state = { tool: "solids", selection: [], itemStyle: DEFAULT_ITEM_STYLE, selectionUnits: 0, textFormat: null, lineEditing: null, linePointsSelected: 0, tableCell: null, solidKind: kind } as unknown as EngineState;
    const r = render(() => (
      <OptionsPanel engine={() => engine as never} state={() => state} element={() => null} presets={() => presets} size={() => "s"}
        profileId={() => "p"} settings={opened()} annotating={() => false} sideStart={() => null} />
    ));
    return { ...r, setSolidKind };
  }
  it("OH49 sept vignettes nommées, aria-pressed sur la sorte choisie, un appui change la sorte sans poser", () => {
    const { container, setSolidKind } = mountSolids("cone");
    const thumbs = [...container.querySelectorAll<HTMLButtonElement>("[data-solid-kind]")];
    expect(thumbs.map((b) => b.getAttribute("aria-label"))).toEqual(["Cube", "Pavé", "Prisme", "Pyramide", "Cylindre", "Cône", "Sphère"]);
    expect(thumbs.map((b) => b.getAttribute("aria-pressed"))).toEqual(["false", "false", "false", "false", "false", "true", "false"]);
    expect(thumbs.every((b) => b.querySelector("svg") !== null && b.classList.contains("rb-solid-thumb"))).toBe(true);
    fireEvent.click(thumbs[3]!);
    expect(setSolidKind).toHaveBeenCalledWith("pyramid");
  });
  it("OH49 chaque vignette écrit son nom sous le dessin, en texte visible", () => {
    const { container } = mountSolids();
    const labels = [...container.querySelectorAll<HTMLElement>("[data-solid-kind] .rb-solid-thumb-label")];
    expect(labels.map((l) => l.textContent)).toEqual(["Cube", "Pavé", "Prisme", "Pyramide", "Cylindre", "Cône", "Sphère"]);
  });
  it("OH49 une vignette dessine les arêtes cachées en pointillés quand le solide en a", () => {
    const { container } = mountSolids();
    expect(container.querySelector('[data-solid-kind="cube"] [stroke-dasharray]')).not.toBeNull();
    for (const k of SOLID_KINDS) expect(container.querySelectorAll(`[data-solid-kind="${k}"] [stroke-dasharray]`)).toHaveLength(solidOutline(k).dashed.length);
  });
});

describe("OptionsPanel : écrire plus vite (OH16)", () => {
  it("OH16 : Stylo : case « Redresser les formes », Espace la coche (setItemStyle straighten vrai)", () => {
    const { container, calls } = mount({ tool: "pen", selection: [] });
    const box = container.querySelector('[data-option="straighten"] input[type="checkbox"][data-option-value="straighten"]') as HTMLInputElement;
    expect(box).not.toBeNull();
    expect(box.checked).toBe(false);
    expect(box.closest("label")!.textContent).toContain("Redresser les formes");
    // Espace sur une case native : le navigateur déclenche un clic ; happy-dom : clic équivalent.
    fireEvent.keyDown(box, { key: " " });
    fireEvent.click(box);
    expect(calls).toContainEqual({ straighten: true });
  });
  it("OH16 : outil Note : quatre pastilles Jaune, Rose, Vert, Bleu ; flèche droite choisit Rose (noteColor rose)", () => {
    const { container, calls } = mount({ tool: "sticky-note", selection: [] });
    const sec = container.querySelector('[data-option="noteColor"]')!;
    const pills = [...sec.querySelectorAll("[data-option-value]")];
    expect(pills.map((p) => p.textContent?.trim())).toEqual(["Jaune", "Rose", "Vert", "Bleu"]);
    expect(pills[0]!.getAttribute("aria-checked")).toBe("true");
    fireEvent.keyDown(pills[0]!, { key: "ArrowRight" });
    expect(calls).toContainEqual({ noteColor: "rose" });
  });
  const noteEl = (id: string, fill: string, ink: string): ElementView =>
    ({ id, kind: "shape", style: { color: ink, width: 2 }, shape: { shape: "rect", w: 10, h: 10, fill } }) as unknown as ElementView;
  it("OH16 : note choisie (Sélection) : quatre pastilles, Rose cochée, ni Arrière-plan ni Remplissage ; choisir Bleu écrit noteColor bleu", () => {
    const { container, calls } = mount({ tool: "select", selection: [noteEl("n", "#fecdd3", "#881337")] });
    const sec = container.querySelector('[data-option="noteColor"]')!;
    const pills = [...sec.querySelectorAll("[data-option-value]")];
    expect(pills.map((p) => p.textContent?.trim())).toEqual(["Jaune", "Rose", "Vert", "Bleu"]);
    expect(pills.map((p) => p.getAttribute("aria-checked"))).toEqual(["false", "true", "false", "false"]);
    expect(container.querySelector('[data-option="background"]')).toBeNull();
    expect(container.querySelector('[data-option="fillStyle"]')).toBeNull();
    fireEvent.click(pills[3]!);
    expect(calls).toContainEqual({ noteColor: "bleu" });
  });
  it("OH16 : deux notes de teintes différentes : aucune pastille cochée", () => {
    const { container } = mount({ tool: "select", selection: [noteEl("a", "#fecdd3", "#881337"), noteEl("b", "#bbf7d0", "#14532d")] });
    const pills = [...container.querySelectorAll('[data-option="noteColor"] [data-option-value]')];
    expect(pills.map((p) => p.getAttribute("aria-checked"))).toEqual(["false", "false", "false", "false"]);
  });
});

describe("OT35 : la page d'abord", () => {
  const sections = (c: HTMLElement) => [...c.querySelectorAll("[data-option]")].map((e) => e.getAttribute("data-option"));
  const folded = (c: HTMLElement) => c.querySelector("[data-options]")!.hasAttribute("data-collapsed");
  it("C4 : replié au premier lancement ; ouvert par l'enseignant, il le reste", () => {
    const { container, settings } = mount({ tool: "pen", selection: [], fresh: true });
    expect(folded(container)).toBe(true);
    fireEvent.click(container.querySelector("[data-options-toggle]")!);
    expect(folded(container)).toBe(false);
    expect(settings.island("p", "options").collapsed).toBe(false);
  });
  it("C4 : un outil dont les choix ne sont que là l'ouvre seul ; replié par l'enseignant, il reste replié", () => {
    const { container } = mount({ tool: "fractions", selection: [], fresh: true });
    expect(folded(container)).toBe(false);
    fireEvent.click(container.querySelector("[data-options-toggle]")!);
    expect(folded(container)).toBe(true);
  });
  it("C12 : couleur et épaisseur dans la rangée, plus dans le panneau ; une sélection les y garde", () => {
    expect(sections(mount({ tool: "pen", selection: [], row: true }).container)).toEqual(["pressure", "ink", "straighten", "opacity"]);
    cleanup();
    expect(sections(mount({ tool: "select", selection: [rectEl("a", "#000000")], row: true }).container)).toEqual(expect.arrayContaining(["strokeColor", "strokeWidth"]));
  });
  it("OT37 (§ 6) : outil Texte : ni couleur, ni police, ni taille au panneau ; un texte choisi les y retrouve", () => {
    expect(sections(mount({ tool: "text", selection: [], row: true }).container)).toEqual(["textAlign", "lineSpacing", "paragraphSpacing", "opacity"]);
    cleanup();
    expect(sections(mount({ tool: "text", selection: [] }).container)).toEqual(expect.arrayContaining(["strokeColor", "font", "fontSize"]));
    cleanup();
    expect(sections(mount({ tool: "select", selection: [rectEl("a", "#000000")], row: true }).container)).toContain("strokeColor");
  });
  it("C12 : S ouvre la palette contre la rangée, panneau replié ; le choix écrit la couleur du trait", () => {
    const anchor = document.createElement("button");
    anchor.setAttribute("data-row-palette", "");
    document.body.append(anchor);
    const { container, calls } = mount({ tool: "pen", selection: [], row: true, fresh: true });
    fireEvent.keyDown(window, { key: "s" });
    const cell = container.querySelector<HTMLElement>("[data-color-picker] [role=gridcell]")!;
    fireEvent.click(cell);
    expect(calls).toHaveLength(1);
    expect(Object.keys(calls[0]!)).toEqual(["color"]);
    expect(container.querySelector("[data-color-picker]")).toBeNull();
    anchor.remove();
  });
});
