// @vitest-environment happy-dom
import { cleanup, fireEvent, render } from "@solidjs/testing-library";
import { createSignal } from "solid-js";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ToolbarHost } from "../app/toolbar-host";
import type { Camera } from "../engine/camera";
import { MORE_LABEL, OBJECT_BAR_LABEL, ObjectBar, type ObjectBarView } from "./ObjectBar";

const BASE: ObjectBarView = { tool: "select", canUndo: false, canRedo: false, pageIndex: 0, pageCount: 1, selection: ["i"], selectionUnits: 1, selectionImage: "i", selectionBounds: { x0: 200, y0: 300, x1: 400, y1: 400 } };
let restore: (() => void) | null = null;
beforeEach(() => {
  const w = Object.getOwnPropertyDescriptor(HTMLElement.prototype, "offsetWidth");
  const h = Object.getOwnPropertyDescriptor(HTMLElement.prototype, "offsetHeight");
  Object.defineProperty(HTMLElement.prototype, "offsetWidth", { configurable: true, get(this: HTMLElement) { return this.classList.contains("rb-object-bar") ? 180 : 0; } });
  Object.defineProperty(HTMLElement.prototype, "offsetHeight", { configurable: true, get(this: HTMLElement) { return this.classList.contains("rb-object-bar") ? 44 : 0; } });
  restore = () => {
    if (w) Object.defineProperty(HTMLElement.prototype, "offsetWidth", w);
    if (h) Object.defineProperty(HTMLElement.prototype, "offsetHeight", h);
  };
});
afterEach(() => {
  cleanup();
  restore?.();
  document.body.replaceChildren();
});

const frame = (): Promise<void> => new Promise((r) => requestAnimationFrame(() => r()));
type R4 = { x: number; y: number; w: number; h: number };
function setup(v: ObjectBarView = BASE, obs: R4[] | (() => R4[]) = [], opts: { detached?: boolean } = {}) {
  const [view, setView] = createSignal<ObjectBarView>(v);
  let cam: Camera = { zoom: 1, tx: 0, ty: 0 };
  const places = { n: 0 };
  const cbs = new Set<(c: Camera) => void>();
  const engine = { camera: () => cam, onCamera: (cb: (c: Camera) => void) => (cbs.add(cb), () => void cbs.delete(cb)), selectionKeepOut: () => (places.n++, []) };
  const host = { selection: vi.fn(), runAction: vi.fn(), imagePanel: vi.fn() } as unknown as ToolbarHost;
  const mount = document.createElement("main");
  // `detached` : pendant la création de la barre, la scène annonce un autre document que celui de la page (constaté dans
  // l'application construite : `mount.ownerDocument` lu à la création n'était pas `document`) ; il se corrige ensuite.
  let creating = opts.detached === true;
  if (creating) Object.defineProperty(mount, "ownerDocument", { configurable: true, get: () => (creating ? document.implementation.createHTMLDocument("") : document) });
  Object.defineProperty(mount, "clientWidth", { value: 1280 });
  Object.defineProperty(mount, "clientHeight", { value: 900 });
  const stage = document.createElement("div");
  // Comme dans l'application construite : `#stage` n'a pas de tabindex, donc `stage.focus()` ne fait rien ; le focus rendu va
  // au conteneur des scènes (`mount`, `.rb-stages`), patron T39 de App.tsx.
  if (opts.detached === true) stage.focus = () => undefined;
  mount.append(stage);
  document.body.append(mount);
  render(() => <ObjectBar view={view} host={host} engine={() => engine} stage={() => stage} mount={mount} obstacles={() => (typeof obs === "function" ? obs() : obs)} />);
  creating = false;
  const bar = (): HTMLElement => mount.querySelector<HTMLElement>("[data-object-bar]")!;
  const ids = (): string[] => [...bar().querySelectorAll("[data-object-button]")].map((b) => b.getAttribute("data-selection-action") ?? "more");
  const moveCamera = (c: Camera): void => {
    cam = c;
    for (const cb of cbs) cb(c);
  };
  return { places, view, setView, host, mount, stage, bar, ids, moveCamera };
}

/** Texte visible d'un bouton : tout sauf le libellé réservé aux lecteurs d'écran (`.rb-sr`) et l'infobulle. */
const visibleText = (b: Element): string => {
  const c = b.cloneNode(true) as Element;
  for (const n of [...c.querySelectorAll(".rb-sr, [role=tooltip], [aria-hidden=true]:not(svg)")]) n.remove();
  return c.textContent?.trim() ?? "";
};

describe("ObjectBar (OG41, D18-D27)", () => {
  it("S5 : image seule : icônes Dupliquer, Copier, Image, Supprimer et « … », role toolbar, aria-label", () => {
    const t = setup();
    expect(t.bar().getAttribute("role")).toBe("toolbar");
    expect(t.bar().getAttribute("aria-label")).toBe(OBJECT_BAR_LABEL);
    expect(t.bar().hidden).toBe(false);
    expect(t.ids()).toEqual(["duplicate", "copy", "image", "rotation-center", "delete", "more"]);
    expect(t.bar().querySelector('[data-selection-action="duplicate"]')?.getAttribute("aria-label")).toBe("Dupliquer");
    expect(t.bar().querySelector('[data-selection-action="duplicate"]')?.getAttribute("aria-keyshortcuts")).toBe("Control+D");
    expect(t.bar().querySelector("[data-object-more]")?.getAttribute("aria-label")).toBe(MORE_LABEL);
    expect(t.bar().classList.contains("rb-island")).toBe(false);
    // Suppr est avalé dans la barre (D24, effet de bord 12) : pas d'annonce d'un raccourci qui n'y agit pas.
    expect(t.bar().querySelector('[data-selection-action="delete"]')?.hasAttribute("aria-keyshortcuts")).toBe(false);
  });
  it("D18 : icônes seules (aucun libellé visible, aucun bouton grisé), aucun glisser HTML5", () => {
    const t = setup();
    const all = [...t.bar().querySelectorAll<HTMLButtonElement>("[data-object-button]")];
    expect(all.length).toBe(6); // OH47 : + Centre de rotation
    for (const b of all) {
      expect(b.querySelector("svg.rb-icon"), b.getAttribute("aria-label") ?? "").not.toBeNull();
      expect(visibleText(b), b.getAttribute("aria-label") ?? "").toBe("");
      expect(b.disabled).toBe(false);
      expect(b.getAttribute("aria-label")?.length ?? 0).toBeGreaterThan(0);
    }
    expect(t.bar().querySelector("[draggable=true]")).toBeNull();
  });
  it("OU32 : doigts donnés à la scène : l'infobulle d'appui long du bouton ne s'ouvre pas", () => {
    vi.useFakeTimers();
    try {
      const t = setup();
      const touch = (target: Element, id: number) => target.dispatchEvent(new PointerEvent("pointerdown", { pointerId: id, pointerType: "touch", clientX: 260, clientY: 270, bubbles: true, cancelable: true }));
      touch(t.bar().querySelector("[data-object-button]")!, 1);
      vi.advanceTimersByTime(600);
      expect(document.querySelector(".rb-tip")).not.toBeNull(); // un doigt seul : comme avant
      window.dispatchEvent(new PointerEvent("pointerup", { pointerId: 1, pointerType: "touch" }));
      t.bar().querySelector("[data-object-button]")!.dispatchEvent(new PointerEvent("pointerup", { pointerId: 1, pointerType: "touch", bubbles: true }));
      vi.advanceTimersByTime(5000);
      expect(document.querySelector(".rb-tip")).toBeNull();
      touch(t.bar().querySelector("[data-object-button] svg")!, 2); // le doigt tombe le plus souvent sur l'icône
      touch(t.stage, 3);
      vi.advanceTimersByTime(2000);
      expect(document.querySelector(".rb-tip")).toBeNull();
    } finally {
      vi.useRealTimers();
    }
  });
  it("OU32 : deux doigts dont le premier est sur la barre : la scène les reçoit tous les deux, aucun bouton n'agit ; un seul doigt reste à la barre", () => {
    const t = setup();
    const seen: [number, number, number][] = [];
    t.stage.addEventListener("pointerdown", (e) => seen.push([e.pointerId, e.clientX, e.clientY]));
    const touch = (target: Element, type: string, id: number, x: number, y: number, pointerType = "touch") =>
      target.dispatchEvent(new PointerEvent(type, { pointerId: id, pointerType, clientX: x, clientY: y, button: 0, buttons: 1, bubbles: true, cancelable: true }));
    const lift = (...ids: number[]) => { for (const id of ids) touch(t.stage, "pointerup", id, 0, 0); };
    const button = () => t.bar().querySelector("[data-object-button]")!;
    touch(button(), "pointerdown", 1, 260, 270);
    touch(button(), "pointermove", 1, 264, 272);
    expect(seen).toEqual([]);
    touch(t.bar(), "pointerdown", 2, 350, 270);
    expect(seen).toEqual([[1, 264, 272], [2, 350, 270]]);
    expect(t.bar().hidden).toBe(true);
    lift(1, 2);
    expect(t.bar().hidden).toBe(false);
    seen.length = 0;
    touch(button(), "pointerdown", 3, 260, 270);
    touch(t.stage, "pointerdown", 4, 700, 600);
    expect(seen).toEqual([[3, 260, 270], [4, 700, 600]]);
    lift(3, 4);
    seen.length = 0;
    // L'un après l'autre, ou à la souris : des appuis ordinaires de la barre.
    touch(button(), "pointerdown", 5, 260, 270);
    touch(button(), "pointerup", 5, 260, 270);
    touch(button(), "pointerdown", 6, 260, 270);
    touch(button(), "pointerup", 6, 260, 270);
    touch(button(), "pointerdown", 7, 260, 270, "mouse");
    touch(t.bar(), "pointerdown", 8, 350, 270, "pen");
    expect(seen).toEqual([]);
  });
  it("D21, D27 : sans sélection, autre outil ou en annotation : cachée", () => {
    const t = setup();
    t.setView({ ...BASE, selection: [] });
    expect(t.bar().hidden).toBe(true);
    t.setView({ ...BASE, tool: "pen" });
    expect(t.bar().hidden).toBe(true);
    t.setView({ ...BASE, annotation: { active: true, pointer: "draw", screens: 1 } });
    expect(t.bar().hidden).toBe(true);
  });
  it("S7 : deux unités : Grouper ; groupe : Dégrouper à sa place", () => {
    const t = setup({ ...BASE, selectionImage: null, selection: ["a", "b"], selectionUnits: 2 });
    expect(t.ids()).toEqual(["duplicate", "copy", "group", "rotation-center", "delete", "more"]);
    t.setView({ ...BASE, selectionImage: null, selection: ["a", "b"], selectionUnits: 1, selectionGrouped: true });
    expect(t.ids()).toEqual(["duplicate", "copy", "ungroup", "rotation-center", "delete", "more"]);
  });
  it("S5 : posée 8 px au-dessus du cadre, centrée, px entiers ; suit la caméra, même taille", async () => {
    const t = setup();
    expect([t.bar().style.left, t.bar().style.top]).toEqual(["210px", "248px"]);
    t.moveCamera({ zoom: 2, tx: 0, ty: -300 });
    await frame();
    expect([t.bar().style.left, t.bar().style.top]).toEqual(["510px", "248px"]);
  });
  it("D25 : appui long (doigt) : infobulle sans action ; toucher court : action", () => {
    vi.useFakeTimers();
    try {
      const t = setup();
      const dup = t.bar().querySelector<HTMLButtonElement>('[data-selection-action="duplicate"]')!;
      fireEvent.pointerDown(dup, { pointerType: "touch" });
      vi.advanceTimersByTime(600);
      expect(document.querySelector('[role="tooltip"]')?.textContent).toBe("Dupliquer");
      expect(document.querySelector('[role="tooltip"]')?.getAttribute("data-keys")).toBe("Ctrl+D");
      fireEvent.pointerUp(dup, { pointerType: "touch" });
      fireEvent.click(dup);
      expect(t.host.selection).not.toHaveBeenCalled();
      fireEvent.pointerDown(dup, { pointerType: "touch" });
      vi.advanceTimersByTime(100);
      fireEvent.pointerUp(dup, { pointerType: "touch" });
      fireEvent.click(dup);
      expect(t.host.selection).toHaveBeenCalledWith("duplicate");
    } finally {
      vi.useRealTimers();
    }
  });
  it("D25 : appui long sur « … » : infobulle, la liste ne s'ouvre pas", () => {
    vi.useFakeTimers();
    try {
      const t = setup();
      const more = t.bar().querySelector<HTMLButtonElement>("[data-object-more]")!;
      fireEvent.pointerDown(more, { pointerType: "touch" });
      vi.advanceTimersByTime(600);
      fireEvent.pointerUp(more, { pointerType: "touch" });
      fireEvent.click(more);
      expect(t.bar().querySelector("[data-object-menu]")).toBeNull();
    } finally {
      vi.useRealTimers();
    }
  });
  it("D21 : pointeur enfoncé dans la scène : cachée ; relâché : reposée", () => {
    const t = setup();
    fireEvent.pointerDown(t.stage, { pointerType: "touch" });
    expect(t.bar().hidden).toBe(true);
    fireEvent.pointerUp(window, { pointerType: "touch" });
    expect(t.bar().hidden).toBe(false);
  });
  it("OH65 : sélection tirée vers le bas : la barre passe dessous, hors de la zone découverte, jusqu'au geste suivant", () => {
    const t = setup();
    const moved = { ...BASE, selectionBounds: { x0: 200, y0: 450, x1: 400, y1: 550 } };
    fireEvent.pointerDown(t.stage, { pointerType: "touch" });
    t.setView(moved);
    expect(t.bar().hidden).toBe(true);
    fireEvent.pointerUp(window, { pointerType: "touch" });
    expect([t.bar().hidden, t.bar().style.top, t.bar().dataset.side]).toEqual([false, "558px", "below"]);
    // Toucher suivant sans déplacement : la zone découverte est oubliée, la barre revient au-dessus.
    fireEvent.pointerDown(t.stage, { pointerType: "touch" });
    fireEvent.pointerUp(window, { pointerType: "touch" });
    expect([t.bar().style.top, t.bar().dataset.side]).toEqual(["398px", "above"]);
  });
  it("OH65 : autre sélection après le déplacement : la zone découverte ne compte plus", () => {
    const t = setup();
    const moved = { ...BASE, selectionBounds: { x0: 200, y0: 450, x1: 400, y1: 550 } };
    fireEvent.pointerDown(t.stage, { pointerType: "touch" });
    t.setView(moved);
    fireEvent.pointerUp(window, { pointerType: "touch" });
    expect(t.bar().dataset.side).toBe("below");
    t.setView({ ...moved, selection: ["j"] });
    expect([t.bar().style.top, t.bar().dataset.side]).toEqual(["398px", "above"]);
    // Retour à la première sélection sans geste : la zone est oubliée, pas seulement masquée.
    t.setView(moved);
    expect([t.bar().style.top, t.bar().dataset.side]).toEqual(["398px", "above"]);
  });
  it("OH65 : redimensionnement (autre taille) : rien n'est découvert, place de la PR 90", () => {
    const t = setup();
    fireEvent.pointerDown(t.stage, { pointerType: "touch" });
    t.setView({ ...BASE, selectionBounds: { x0: 200, y0: 300, x1: 400, y1: 360 } });
    fireEvent.pointerUp(window, { pointerType: "touch" });
    expect([t.bar().style.top, t.bar().dataset.side]).toEqual(["248px", "above"]);
  });
  it("OH65 : déplacée puis remise à sa place (Ctrl+Z) : la zone n'est plus évitée", () => {
    const t = setup();
    fireEvent.pointerDown(t.stage, { pointerType: "touch" });
    t.setView({ ...BASE, selectionBounds: { x0: 200, y0: 450, x1: 400, y1: 550 } });
    fireEvent.pointerUp(window, { pointerType: "touch" });
    expect(t.bar().dataset.side).toBe("below");
    t.setView(BASE);
    expect([t.bar().style.top, t.bar().dataset.side]).toEqual(["248px", "above"]);
  });
  it("OH65 : sélection qui n'a pas bougé (toucher sans glisser) : place de la PR 90 inchangée", () => {
    const t = setup();
    fireEvent.pointerDown(t.stage, { pointerType: "touch" });
    fireEvent.pointerUp(window, { pointerType: "touch" });
    expect([t.bar().style.left, t.bar().style.top, t.bar().dataset.side]).toEqual(["210px", "248px", "above"]);
  });
  it("D25 : la barre est hors de la scène (dans le conteneur) : un appui sur elle n'atteint pas la scène", () => {
    const t = setup();
    expect(t.bar().parentElement).toBe(t.mount);
    expect(t.stage.contains(t.bar())).toBe(false);
    const seen = vi.fn();
    t.stage.addEventListener("pointerdown", seen);
    fireEvent.pointerDown(t.bar().querySelector("[data-object-button]")!, { pointerType: "touch" });
    expect(seen).not.toHaveBeenCalled();
    expect(t.bar().hidden).toBe(false);
  });
  it("D20 : obstacle posé après la barre (îlot placé à l'image suivante) : la barre se décale une image plus tard", async () => {
    const obs: { x: number; y: number; w: number; h: number }[] = [];
    const t = setup(BASE, obs);
    expect(t.bar().style.left).toBe("210px");
    obs.push({ x: 200, y: 240, w: 200, h: 60 });
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => r(null))));
    expect(t.bar().style.left).toBe("408px");
  });
  it("effet de bord 12 : Suppr, Espace, Échap pressés dans la barre n'atteignent pas le moteur ; la sélection reste", () => {
    const t = setup();
    const engineKeys = vi.fn();
    window.addEventListener("keydown", engineKeys);
    fireEvent.keyDown(window, { key: "F10", shiftKey: true });
    engineKeys.mockClear();
    const first = document.activeElement as HTMLElement;
    for (const key of ["Delete", " ", "Backspace"]) fireEvent.keyDown(first, { key });
    fireEvent.keyDown(first, { key: "Escape" });
    expect(engineKeys).not.toHaveBeenCalled();
    expect(t.host.selection).not.toHaveBeenCalled();
    expect(t.bar().hidden).toBe(false);
    // Ctrl ou Méta remontent : Ctrl+D pressé dans la barre atteint encore le moteur.
    fireEvent.keyDown(first, { key: "d", ctrlKey: true });
    expect(engineKeys).toHaveBeenCalledTimes(1);
    expect(engineKeys.mock.calls[0]![0]).toMatchObject({ key: "d", ctrlKey: true });
    window.removeEventListener("keydown", engineKeys);
  });
  it("S7 : « … » : Premier plan, Arrière-plan, Exporter la sélection, icône et libellé ; jouées", () => {
    const t = setup();
    fireEvent.click(t.bar().querySelector("[data-object-more]")!);
    const rows = [...t.bar().querySelectorAll<HTMLButtonElement>("[data-object-menu] button[role=menuitem]")];
    expect(rows.map((r) => r.querySelector("span:not([data-shortcut])")?.textContent?.trim())).toEqual(["Premier plan", "Arrière-plan", "Exporter la sélection", "Reconnaître le texte"]);
    expect(rows.every((r) => r.querySelector("svg.rb-icon") !== null)).toBe(true);
    fireEvent.click(rows[0]!);
    expect(t.host.runAction).toHaveBeenCalledWith("layer-front");
    expect(t.bar().querySelector("[data-object-menu]")).toBeNull();
  });
  it("D24 : Maj+F10 met le focus sur le premier bouton ; ←/→ sans atteindre le moteur ; Échap rend la scène", () => {
    const t = setup();
    const engineKeys = vi.fn();
    window.addEventListener("keydown", engineKeys);
    fireEvent.keyDown(window, { key: "F10", shiftKey: true });
    const first = t.bar().querySelector<HTMLElement>('[data-selection-action="duplicate"]')!;
    expect(document.activeElement).toBe(first);
    engineKeys.mockClear();
    fireEvent.keyDown(first, { key: "ArrowRight" });
    expect(document.activeElement?.getAttribute("data-selection-action")).toBe("copy");
    expect(engineKeys).not.toHaveBeenCalled();
    expect([...t.bar().querySelectorAll<HTMLElement>("[data-object-button]")].filter((b) => b.tabIndex === 0)).toHaveLength(1);
    fireEvent.keyDown(document.activeElement!, { key: "Escape" });
    expect(document.activeElement).toBe(t.mount);
    expect(document.activeElement).not.toBe(document.body);
    window.removeEventListener("keydown", engineKeys);
  });
  it("D24 : scène dont le document, à la création, n'est pas celui de la page, et sans focus possible : Échap retire quand même le focus de la barre", () => {
    const t = setup(BASE, [], { detached: true });
    fireEvent.keyDown(window, { key: "F10", shiftKey: true });
    const first = t.bar().querySelector<HTMLElement>('[data-selection-action="duplicate"]')!;
    expect(document.activeElement).toBe(first);
    fireEvent.keyDown(first, { key: "Escape" });
    expect(t.bar().contains(document.activeElement)).toBe(false);
  });
  it("D24 : la touche Menu (équivalent clavier du clic droit) met aussi le focus sur la barre ; sans sélection : rien", () => {
    const t = setup();
    fireEvent.keyDown(window, { key: "ContextMenu" });
    expect(document.activeElement?.getAttribute("data-selection-action")).toBe("duplicate");
    t.mount.tabIndex = -1;
    t.mount.focus();
    t.setView({ ...BASE, selection: [], selectionBounds: null });
    fireEvent.keyDown(window, { key: "ContextMenu" });
    expect(document.activeElement).toBe(t.mount);
    expect(document.activeElement).not.toBe(document.body);
  });
  it("D24 : sur « … », ↓ ouvre la liste, ↓ et Entrée jouent ; Échap ferme et rend le focus à « … »", () => {
    const t = setup();
    const more = t.bar().querySelector<HTMLElement>("[data-object-more]")!;
    more.focus();
    fireEvent.keyDown(more, { key: "ArrowDown" });
    const rows = (): HTMLElement[] => [...t.bar().querySelectorAll<HTMLElement>("[data-object-menu] button")];
    expect(document.activeElement).toBe(rows()[0]);
    fireEvent.keyDown(rows()[0]!, { key: "ArrowDown" });
    expect(document.activeElement).toBe(rows()[1]);
    fireEvent.keyDown(rows()[1]!, { key: "Escape" });
    expect(t.bar().querySelector("[data-object-menu]")).toBeNull();
    expect(document.activeElement).toBe(more);
  });
  it("sélection vidée, liste ouverte : liste et barre fermées sans erreur (Review Focus 4)", () => {
    const t = setup();
    fireEvent.click(t.bar().querySelector("[data-object-more]")!);
    expect(() => t.setView({ ...BASE, selection: [], selectionBounds: null })).not.toThrow();
    expect(t.bar().querySelector("[data-object-menu]")).toBeNull();
    expect(t.bar().hidden).toBe(true);
  });
  it("revue 1 : liste « … » fermée quand une action de la barre est jouée, quand la barre suit la caméra, quand le focus sort", async () => {
    const t = setup();
    const menu = (): Element | null => t.bar().querySelector("[data-object-menu]");
    const openList = (): void => {
      fireEvent.click(t.bar().querySelector("[data-object-more]")!);
      expect(menu()).not.toBeNull();
    };
    openList();
    fireEvent.click(t.bar().querySelector('[data-selection-action="duplicate"]')!);
    expect(t.host.selection).toHaveBeenCalledWith("duplicate");
    expect(menu()).toBeNull();
    openList();
    t.moveCamera({ zoom: 2, tx: 0, ty: -300 });
    await frame();
    expect(menu()).toBeNull();
    openList();
    const outside = document.createElement("button");
    document.body.append(outside);
    fireEvent.focusOut(menu()!.querySelector("button")!, { relatedTarget: outside });
    expect(menu()).toBeNull();
  });
  it("revue 2 (D21) : pincement à deux doigts dans la scène : la barre ne revient qu'au dernier doigt levé", () => {
    const t = setup();
    fireEvent.pointerDown(t.stage, { pointerType: "touch", pointerId: 1 });
    fireEvent.pointerDown(t.stage, { pointerType: "touch", pointerId: 2 });
    expect(t.bar().hidden).toBe(true);
    fireEvent.pointerUp(window, { pointerType: "touch", pointerId: 1 });
    expect(t.bar().hidden).toBe(true);
    fireEvent.pointerCancel(window, { pointerType: "touch", pointerId: 2 });
    expect(t.bar().hidden).toBe(false);
  });
  it("revue 3 (D24) : bouton joué au clavier qui disparaît : focus au même rang (Grouper → Dégrouper), ou à la scène (Supprimer)", () => {
    const two: ObjectBarView = { ...BASE, selectionImage: null, selection: ["a", "b"], selectionUnits: 2 };
    const t = setup(two);
    (t.host.selection as ReturnType<typeof vi.fn>).mockImplementation((a: string) => {
      if (a === "group") t.setView({ ...two, selectionUnits: 1, selectionGrouped: true });
      if (a === "delete") t.setView({ ...two, selection: [], selectionBounds: null });
    });
    const group = t.bar().querySelector<HTMLButtonElement>('[data-selection-action="group"]')!;
    group.focus();
    fireEvent.click(group);
    expect(document.activeElement?.getAttribute("data-selection-action")).toBe("ungroup");
    expect([...t.bar().querySelectorAll<HTMLElement>("[data-object-button]")].filter((b) => b.tabIndex === 0).map((b) => b.getAttribute("data-selection-action"))).toEqual(["ungroup"]);
    const del = t.bar().querySelector<HTMLButtonElement>('[data-selection-action="delete"]')!;
    del.focus();
    fireEvent.click(del);
    expect(t.bar().hidden).toBe(true);
    expect(document.activeElement).toBe(t.mount);
    expect(document.activeElement).not.toBe(document.body);
  });
  it("revue 4 (D25) : clic droit ou appui long sur la barre : aucun menu natif", () => {
    const t = setup();
    expect(fireEvent.contextMenu(t.bar().querySelector('[data-selection-action="duplicate"]')!)).toBe(false);
    expect(fireEvent.contextMenu(t.bar())).toBe(false);
  });
  it("revue 5 (D24) : Supprimer garde « Suppr » dans son infobulle, sans aria-keyshortcuts ; Dupliquer annonce Control+D", () => {
    vi.useFakeTimers();
    try {
      const t = setup();
      const del = t.bar().querySelector<HTMLButtonElement>('[data-selection-action="delete"]')!;
      fireEvent.pointerDown(del, { pointerType: "touch" });
      vi.advanceTimersByTime(600);
      expect(document.querySelector('[role="tooltip"]')?.textContent).toBe("Supprimer");
      expect(document.querySelector('[role="tooltip"]')?.getAttribute("data-keys")).toBe("Suppr");
      expect(del.hasAttribute("aria-keyshortcuts")).toBe(false);
      expect(t.bar().querySelector('[data-selection-action="duplicate"]')?.getAttribute("aria-keyshortcuts")).toBe("Control+D");
    } finally {
      vi.useRealTimers();
    }
  });
  it("T12-1 : focus parti vers le corps de la page (clic dans la scène) : un changement d'état ne le ramène pas dans la barre", () => {
    const t = setup();
    const dup = t.bar().querySelector<HTMLButtonElement>('[data-selection-action="duplicate"]')!;
    dup.focus();
    expect(document.activeElement).toBe(dup);
    dup.blur();
    expect(document.activeElement).toBe(document.body);
    t.setView({ ...BASE, selection: ["i", "j"], selectionUnits: 2, selectionImage: null });
    expect(document.activeElement).toBe(document.body);
    fireEvent.keyDown(document.body, { key: "ArrowRight" });
    expect(document.activeElement).toBe(document.body);
  });
  it("T12-2 : N événements de caméra dans une image : un seul placement, aucune nouvelle lecture des obstacles", async () => {
    const obs = vi.fn((): R4[] => []);
    const t = setup(BASE, obs);
    await frame();
    const reads = obs.mock.calls.length;
    const before = t.places.n;
    for (let k = 1; k <= 20; k++) t.moveCamera({ zoom: 1 + k / 10, tx: 0, ty: -k });
    expect(t.places.n).toBe(before);
    await frame();
    expect(t.places.n).toBe(before + 1);
    expect(obs.mock.calls.length).toBe(reads);
    expect(t.bar().style.left).not.toBe("210px");
  });
  it("T12-6 : Maj+F10 ou Menu avec le focus dans un panneau passager ou une boîte de dialogue : la barre ne le prend pas", () => {
    const t = setup();
    const pop = document.createElement("div");
    pop.className = "rb-popover";
    const inner = document.createElement("button");
    pop.append(inner);
    document.body.append(pop);
    inner.focus();
    fireEvent.keyDown(inner, { key: "F10", shiftKey: true });
    expect(document.activeElement).toBe(inner);
    const dlg = document.createElement("div");
    dlg.setAttribute("role", "dialog");
    const ok = document.createElement("button");
    dlg.append(ok);
    document.body.append(dlg);
    ok.focus();
    fireEvent.keyDown(ok, { key: "ContextMenu" });
    expect(document.activeElement).toBe(ok);
    expect(t.bar().contains(document.activeElement)).toBe(false);
  });
  it("c3 : un clic au pointeur sur un bouton de la barre ne lui donne pas le focus (Échap désélectionne ensuite) ; « … » de même", () => {
    const t = setup();
    for (const b of [t.bar().querySelector('[data-selection-action="duplicate"]')!, t.bar().querySelector("[data-object-more]")!]) {
      expect(fireEvent.pointerDown(b)).toBe(false);
      expect(fireEvent.mouseDown(b)).toBe(false);
    }
  });
});

describe("OG73 : Symétrique et Cacher dans la barre d'objet (jamais grisés)", () => {
  const GRID: ObjectBarView = { ...BASE, mirrorable: true, hideable: true };
  it("OG73 : sans grille, Symétrique est absent ; tableau, média ou objet 3D dans la sélection : Cacher absent (pas grisé)", () => {
    const t = setup({ ...BASE, mirrorable: false, hideable: false });
    expect(t.ids()).toEqual(["duplicate", "copy", "image", "rotation-center", "delete", "more"]);
    expect(t.bar().querySelector('[data-selection-action="mirror"]')).toBeNull();
    expect(t.bar().querySelector('[data-selection-action="hide"]')).toBeNull();
    t.setView({ ...BASE, mirrorable: true, hideable: false });
    expect(t.ids()).toEqual(["duplicate", "copy", "image", "mirror", "rotation-center", "delete", "more"]);
    t.setView({ ...BASE, mirrorable: false, hideable: true });
    expect(t.ids()).toEqual(["duplicate", "copy", "image", "hide", "rotation-center", "delete", "more"]);
  });
  it("OG73 : avec une grille et une sélection qui se cache : icônes seules, aria-label Symétrique et Cacher, jamais grisés", () => {
    const t = setup(GRID);
    expect(t.ids()).toEqual(["duplicate", "copy", "image", "mirror", "hide", "rotation-center", "delete", "more"]);
    const mirror = t.bar().querySelector<HTMLButtonElement>('[data-selection-action="mirror"]')!;
    const hide = t.bar().querySelector<HTMLButtonElement>('[data-selection-action="hide"]')!;
    expect(mirror.getAttribute("aria-label")).toBe("Symétrique");
    expect(hide.getAttribute("aria-label")).toBe("Cacher");
    for (const b of [mirror, hide]) {
      expect(b.disabled).toBe(false);
      expect(b.querySelector("svg.rb-icon")).not.toBeNull();
      expect(visibleText(b)).toBe("");
    }
    expect(mirror.getAttribute("aria-pressed")).toBe("false");
  });
  it("OG73 : mode Axe ouvert : Symétrique aria-pressed ; tout caché : Montrer", () => {
    const t = setup(GRID);
    t.setView({ ...GRID, mirroring: true, selectionHidden: true });
    expect(t.bar().querySelector('[data-selection-action="mirror"]')?.getAttribute("aria-pressed")).toBe("true");
    expect(t.bar().querySelector('[data-selection-action="hide"]')?.getAttribute("aria-label")).toBe("Montrer");
  });
  it("OI77 (D16) : le menu « … » dit « Montrer l'image d'origine » quand le cache est posé, « Cacher… » quand elle est montrée", () => {
    const t = setup(GRID);
    t.setView({ ...GRID, sourceCover: "shown" });
    fireEvent.click(t.bar().querySelector("[data-object-more]")!);
    const item = (): Element | null => t.bar().querySelector('[data-selection-action="source-cover"]');
    expect(item()?.textContent).toContain("Montrer l'image d'origine");
    t.setView({ ...GRID, sourceCover: "hidden" });
    expect(item()?.textContent).toContain("Cacher l'image d'origine");
  });
  it("OG73 : toucher Symétrique ou Cacher joue host.selection(mirror / hide)", () => {
    const t = setup(GRID);
    fireEvent.click(t.bar().querySelector('[data-selection-action="mirror"]')!);
    expect(t.host.selection).toHaveBeenCalledWith("mirror");
    fireEvent.click(t.bar().querySelector('[data-selection-action="hide"]')!);
    expect(t.host.selection).toHaveBeenCalledWith("hide");
  });
  it("OG73 : clavier : Maj+F10, → jusqu'à Symétrique, Entrée : host.selection(mirror)", () => {
    const t = setup(GRID);
    fireEvent.keyDown(window, { key: "F10", shiftKey: true });
    for (let i = 0; i < 3; i++) fireEvent.keyDown(document.activeElement!, { key: "ArrowRight" });
    expect(document.activeElement?.getAttribute("data-selection-action")).toBe("mirror");
    fireEvent.click(document.activeElement!);
    expect(t.host.selection).toHaveBeenCalledWith("mirror");
  });
});

describe("barre d'objet — Symétrique, Cacher (OG73 T15, déménagés de la rangée Sélection)", () => {
  const ONE: ObjectBarView = { tool: "select", canUndo: false, canRedo: false, pageIndex: 0, pageCount: 1, selection: ["a"], selectionUnits: 1, selectionBounds: { x0: 200, y0: 300, x1: 400, y1: 400 } };
  const btn = (t: ReturnType<typeof setup>, id: string): HTMLButtonElement | null => t.bar().querySelector<HTMLButtonElement>(`[data-selection-action="${id}"]`);
  it("OG73 T15 : Symétrique absent sans ligne candidate (jamais grisé), présent sinon ; toucher : host.selection(\"mirror\")", () => {
    const t = setup(ONE);
    expect(btn(t, "mirror")).toBeNull();
    t.setView({ ...ONE, mirrorable: true });
    expect(btn(t, "mirror")!.disabled).toBe(false);
    expect(btn(t, "mirror")!.querySelector('[data-icon="flip-horizontal"]')).not.toBeNull();
    fireEvent.click(btn(t, "mirror")!);
    expect(t.host.selection).toHaveBeenCalledWith("mirror");
  });
  it("OG73 T15 : Cacher / Montrer suit selectionHidden ; absent si hideable faux (tableau, son, vidéo ou modèle 3D), jamais grisé", () => {
    const t = setup(ONE);
    expect(btn(t, "hide")).toBeNull();
    t.setView({ ...ONE, hideable: true });
    expect(btn(t, "hide")!.disabled).toBe(false);
    expect(btn(t, "hide")!.getAttribute("aria-label")).toBe("Cacher");
    expect(btn(t, "hide")!.querySelector('[data-icon="eye-off"]')).not.toBeNull();
    fireEvent.click(btn(t, "hide")!);
    t.setView({ ...ONE, hideable: true, selectionHidden: true });
    expect(btn(t, "hide")!.getAttribute("aria-label")).toBe("Montrer");
    expect(btn(t, "hide")!.querySelector('[data-icon="eye"]')).not.toBeNull();
    fireEvent.click(btn(t, "hide")!);
    expect((t.host.selection as ReturnType<typeof vi.fn>).mock.calls.map((c) => c[0])).toEqual(["hide", "hide"]);
  });
  it("OG73 T15 : aria-pressed de Symétrique suit mirroring", () => {
    const t = setup({ ...ONE, mirrorable: true });
    expect(btn(t, "mirror")!.getAttribute("aria-pressed")).toBe("false");
    t.setView({ ...ONE, mirrorable: true, mirroring: true });
    expect(btn(t, "mirror")!.getAttribute("aria-pressed")).toBe("true");
  });
  it("OG73 T15 : les deux boutons ont la cible de la barre (36 px, 44 px avec ::before), comme Dupliquer ; pressé : fond violet", () => {
    // Dans la barre d'objet, sa cible de 44 px, la même pour chaque bouton, fait foi (OG41).
    const t = setup({ ...ONE, mirrorable: true, hideable: true });
    const css = readFileSync(join(__dirname, "rb.css"), "utf8");
    expect(/\.rb-object-bar > button\.rb-ib \{[^}]*inline-size:\s*36px;[^}]*block-size:\s*36px/.test(css)).toBe(true);
    expect(/\.rb-object-bar > button\.rb-ib::before \{[^}]*inset:\s*-4px/.test(css)).toBe(true);
    expect(/\.rb-object-bar > button\.rb-ib\[aria-pressed="true"\] \{[^}]*background:\s*var\(--rf-violet-100\)/.test(css)).toBe(true);
    const ref = btn(t, "duplicate")!.className;
    for (const id of ["mirror", "hide"]) {
      expect(btn(t, id)!.className).toBe(ref);
      expect(btn(t, id)!.classList.contains("rb-ib")).toBe(true);
    }
  });
});
