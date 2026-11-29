// @vitest-environment happy-dom
import { cleanup, fireEvent, render } from "@solidjs/testing-library";
import { createSignal } from "solid-js";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { ToolbarHost } from "../app/toolbar-host";
import type { ToolbarView } from "./item-state";
import { SELECTION_ACTIONS, SelectionRow } from "./SelectionRow";

afterEach(cleanup);
const base: ToolbarView = { tool: "select", canUndo: false, canRedo: false, pageIndex: 0, pageCount: 1 };
const btn = (c: HTMLElement, id: string): HTMLButtonElement | null => c.querySelector(`[data-selection-action="${id}"]`);
function setup(v: ToolbarView) {
  const [view, setView] = createSignal(v);
  const selection = vi.fn();
  const imagePanel = vi.fn();
  const runAction = vi.fn();
  const host = { selection, imagePanel, runAction } as unknown as ToolbarHost;
  const { container } = render(() => <SelectionRow view={view} host={host} />);
  return { container, setView, selection, imagePanel, runAction };
}

describe("rangée Sélection (Z13)", () => {
  it("montrée avec l'outil Sélection seulement, cinq actions puis « Image », dans l'ordre", () => {
    const { container, setView } = setup({ ...base, tool: "pen" });
    expect(container.querySelectorAll("[data-selection-action]")).toHaveLength(0);
    setView({ ...base });
    const ids = [...container.querySelectorAll("[data-selection-action]")].map((b) => [b.getAttribute("data-selection-action"), b.textContent]);
    expect(ids).toEqual([["group", "Grouper"], ["ungroup", "Dégrouper"], ["copy", "Copier"], ["paste", "Coller"], ["export", "Exporter"], ["layer-front", "Premier plan"], ["layer-back", "Arrière-plan"], ["mirror", "Symétrique"], ["hide", "Cacher"], ["image", "Image"]]);
    expect(SELECTION_ACTIONS.map((a) => a.id)).toEqual(["group", "ungroup", "copy", "paste", "export"]);
  });
  it("Image : grisé hors d'une seule image ; clic : host.imagePanel()", () => {
    const { container, setView, imagePanel } = setup({ ...base, selection: ["a", "b"], selectionUnits: 2 });
    expect(btn(container, "image")!.disabled).toBe(true);
    setView({ ...base, selection: ["i"], selectionUnits: 1, selectionImage: "i" });
    expect(btn(container, "image")!.disabled).toBe(false);
    fireEvent.click(btn(container, "image")!);
    expect(imagePanel).toHaveBeenCalledTimes(1);
  });
  it("Grouper : désactivé sous deux unités", () => {
    const { container, setView } = setup({ ...base, selection: ["a"], selectionUnits: 1 });
    expect(btn(container, "group")!.disabled).toBe(true);
    setView({ ...base, selection: ["a", "b"], selectionUnits: 2 });
    expect(btn(container, "group")!.disabled).toBe(false);
  });
  it("Dégrouper : désactivé sans groupe dans la sélection", () => {
    const { container, setView } = setup({ ...base, selection: ["a"], selectionUnits: 1, selectionGrouped: false });
    expect(btn(container, "ungroup")!.disabled).toBe(true);
    setView({ ...base, selection: ["a"], selectionUnits: 1, selectionGrouped: true });
    expect(btn(container, "ungroup")!.disabled).toBe(false);
  });
  it("Copier, Exporter : désactivés sans sélection ; Coller : désactivé sans presse-papiers interne", () => {
    const { container, setView } = setup({ ...base });
    expect([btn(container, "copy")!.disabled, btn(container, "export")!.disabled, btn(container, "paste")!.disabled]).toEqual([true, true, true]);
    setView({ ...base, selection: ["a"], canPaste: true });
    expect([btn(container, "copy")!.disabled, btn(container, "export")!.disabled, btn(container, "paste")!.disabled]).toEqual([false, false, false]);
  });
  it("clic : host.selection(id)", () => {
    const { container, selection } = setup({ ...base, selection: ["a", "b"], selectionUnits: 2, canPaste: true });
    for (const id of ["group", "copy", "paste", "export"]) fireEvent.click(btn(container, id)!);
    expect(selection.mock.calls.map((c) => c[0])).toEqual(["group", "copy", "paste", "export"]);
  });
  it("Premier plan / Arrière-plan : grisés sans sélection, icônes Lucide, clic : host.runAction(layer-front | layer-back)", () => {
    const { container, setView, runAction, selection } = setup({ ...base });
    expect([btn(container, "layer-front")!.disabled, btn(container, "layer-back")!.disabled]).toEqual([true, true]);
    setView({ ...base, selection: ["a"], selectionUnits: 1 });
    expect(btn(container, "layer-front")!.querySelector('[data-icon="bring-to-front"]')).not.toBeNull();
    expect(btn(container, "layer-back")!.querySelector('[data-icon="send-to-back"]')).not.toBeNull();
    fireEvent.click(btn(container, "layer-front")!);
    fireEvent.click(btn(container, "layer-back")!);
    expect(runAction.mock.calls.map((c) => c[0])).toEqual(["layer-front", "layer-back"]);
    expect(selection).not.toHaveBeenCalled();
  });
});

describe("rangée Sélection — Symétrique, Cacher (OG73 T15)", () => {
  it("OG73 T15 : Symétrique grisé sans ligne candidate, actif sinon ; toucher : host.selection(\"mirror\")", () => {
    const { container, setView, selection } = setup({ ...base, selection: ["a"], selectionUnits: 1 });
    expect(btn(container, "mirror")!.disabled).toBe(true);
    setView({ ...base, selection: ["a"], selectionUnits: 1, mirrorable: true });
    expect(btn(container, "mirror")!.disabled).toBe(false);
    expect(btn(container, "mirror")!.querySelector('[data-icon="flip-horizontal"]')).not.toBeNull();
    fireEvent.click(btn(container, "mirror")!);
    expect(selection).toHaveBeenCalledWith("mirror");
  });
  it("OG73 T15 : Cacher / Montrer suit selectionHidden ; grisé si hideable faux, avec sa raison", () => {
    const { container, setView, selection } = setup({ ...base, selection: ["a"], selectionUnits: 1 });
    expect(btn(container, "hide")!.disabled).toBe(true);
    expect(btn(container, "hide")!.title).toContain("tableau");
    setView({ ...base, selection: ["a"], selectionUnits: 1, hideable: true });
    expect(btn(container, "hide")!.disabled).toBe(false);
    expect(btn(container, "hide")!.textContent).toBe("Cacher");
    expect(btn(container, "hide")!.querySelector('[data-icon="eye-off"]')).not.toBeNull();
    fireEvent.click(btn(container, "hide")!);
    setView({ ...base, selection: ["a"], selectionUnits: 1, hideable: true, selectionHidden: true });
    expect(btn(container, "hide")!.textContent).toBe("Montrer");
    expect(btn(container, "hide")!.querySelector('[data-icon="eye"]')).not.toBeNull();
    fireEvent.click(btn(container, "hide")!);
    expect(selection.mock.calls.map((c) => c[0])).toEqual(["hide", "hide"]);
  });
  it("OG73 T15 : aria-pressed de Symétrique suit mirroring", () => {
    const { container, setView } = setup({ ...base, selection: ["a"], mirrorable: true });
    expect(btn(container, "mirror")!.getAttribute("aria-pressed")).toBe("false");
    setView({ ...base, selection: ["a"], mirrorable: true, mirroring: true });
    expect(btn(container, "mirror")!.getAttribute("aria-pressed")).toBe("true");
  });
  it("OG73 T15 : les deux boutons ont la classe de cible de 48 px au moins", () => {
    const { container } = setup({ ...base, selection: ["a"], mirrorable: true, hideable: true });
    const css = readFileSync(join(__dirname, "rb.css"), "utf8");
    const rule = /\.rb-bar button\.rb-target\s*\{[^}]*min-height:\s*var\(--rb-btn-m\)/.test(css);
    expect(rule).toBe(true);
    for (const id of ["mirror", "hide"]) expect(btn(container, id)!.classList.contains("rb-target")).toBe(true);
  });
});
