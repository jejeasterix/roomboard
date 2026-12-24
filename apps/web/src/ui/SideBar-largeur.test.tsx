// @vitest-environment happy-dom
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { cleanup, fireEvent, render } from "@solidjs/testing-library";
import { createSignal } from "solid-js";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { PageLayout } from "../core/api";
import type { ToolbarHost } from "../app/toolbar-host";
import type { RuntimeCapabilities, Toolbar } from "../toolbar";
import { ISLAND_REMEASURE } from "../app/island-watch";
import { SIDE_W_DEFAULT, SIDE_W_MAX, SIDE_W_MIN, SideBar, THUMB_CSS, type PagesPort } from "./SideBar";

const bar: Toolbar = { id: "pages", role: "pages", dock: "floating", collapsed: false, groups: [], rest: {} };
const CAPS: RuntimeCapabilities = { desktopAnnotation: false, multiWindow: false, dropPaths: false, officeConverter: false };
type Stored = { tab: "pages" | "calques"; thumb: "s" | "m" | "l"; width?: number };

function setup(o: { anchor?: "side-start" | "side-end"; side?: "start" | "end"; stored?: Stored; collapsed?: boolean } = {}) {
  const [layout, setLayout] = createSignal<PageLayout>("landscape");
  const pages = {
    ids: () => ["a", "b"],
    shown: () => "a",
    layout,
    layoutOf: () => "landscape" as const,
    fixedByBackdrop: () => false,
    show: vi.fn(),
    move: vi.fn(),
    duplicate: vi.fn(),
    remove: vi.fn(),
    addAfter: vi.fn(),
    setLayout: vi.fn((m: PageLayout) => setLayout(m)),
    thumb: vi.fn(async () => "blob:v"),
  } satisfies PagesPort;
  let saved: Stored = o.stored ?? { tab: "pages", thumb: "m" };
  const store = { sidebar: vi.fn(() => saved), setSidebar: vi.fn((s: Stored) => { saved = s; }) };
  const host = document.createElement("div");
  host.className = "rb-island";
  host.setAttribute("data-anchor", o.anchor ?? "side-start");
  if (o.side !== undefined) host.setAttribute("data-side", o.side);
  document.body.append(host);
  const r = render(() => <SideBar bar={bar} collapsed={() => o.collapsed ?? false} caps={() => CAPS} view={() => ({ tool: "pen", canUndo: false, canRedo: false, pageIndex: 0, pageCount: 2 })} host={{ runAction: vi.fn() } as unknown as ToolbarHost} pages={pages} store={store} />, { container: host });
  const nav = host.querySelector<HTMLElement>("nav.rb-side")!;
  const grip = (): HTMLElement => host.querySelector<HTMLElement>('[role="separator"]')!;
  grip().setPointerCapture = vi.fn();
  grip().releasePointerCapture = vi.fn();
  return { ...r, pages, store, nav, grip, host, last: (): Stored => saved };
}
const ptr = (type: string, x: number, pointerType = "mouse"): PointerEvent => {
  const e = new PointerEvent(type, { clientX: x, clientY: 10, pointerId: 1, bubbles: true });
  Object.defineProperty(e, "pointerType", { value: pointerType });
  return e;
};
const width = (nav: HTMLElement): string => nav.style.getPropertyValue("--rb-side-w");

beforeEach(() => vi.useFakeTimers());
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  document.body.innerHTML = "";
});

describe("OI60 : icônes seules", () => {
  it("modes et tailles : nom accessible = libellé, aucun texte visible", () => {
    const { container } = setup();
    const names = (g: string): string[] => [...container.querySelectorAll<HTMLElement>(`[data-edit="${g}"] [role="radio"]`)].map((b) => b.textContent ?? "");
    expect(names("page-mode")).toEqual(["Paysage", "Portrait", "Écran 4:3", "Infini"]);
    expect(names("page-thumb")).toEqual(["Petites", "Moyennes", "Grandes"]);
    for (const l of container.querySelectorAll(".rb-side .rb-radio-label")) expect(l.classList.contains("rb-sr")).toBe(true);
    for (const b of container.querySelectorAll('[data-edit="page-mode"] [role="radio"], [data-edit="page-thumb"] [role="radio"]')) expect(b.querySelector("svg, [data-icon]")).not.toBeNull();
  });
});

describe("OI60 : largeur de la barre", () => {
  it("ancien réglage « Grandes » sans largeur : la barre s'ouvre assez large pour ses vignettes", () => {
    const { nav } = setup({ stored: { tab: "pages", thumb: "l" } });
    expect(width(nav)).toBe(`${THUMB_CSS.l + 40}px`);
    cleanup();
    document.body.innerHTML = "";
    expect(width(setup({ stored: { tab: "pages", thumb: "l", width: 300 } }).nav)).toBe("300px");
  });

  it("bornes exportées et défaut", () => {
    expect([SIDE_W_MIN, SIDE_W_DEFAULT, SIDE_W_MAX]).toEqual([196, 216, 480]);
    const { nav, grip } = setup();
    expect(width(nav)).toBe("216px");
    expect(grip().getAttribute("aria-valuenow")).toBe("216");
    expect(grip().getAttribute("aria-valuemin")).toBe("196");
    expect(grip().getAttribute("aria-valuemax")).toBe("480");
  });

  it("la poignée : séparateur vertical nommé, au clavier, hors de l'îlot replié", () => {
    const { grip } = setup();
    expect(grip().getAttribute("aria-orientation")).toBe("vertical");
    expect(grip().getAttribute("aria-label")).toBe("Largeur de la barre");
    expect(grip().tabIndex).toBe(0);
    cleanup();
    expect(setup({ collapsed: true }).grip().hasAttribute("hidden")).toBe(true);
  });

  it("ancien réglage sans largeur, ou largeur hors bornes : défaut", () => {
    expect(width(setup().nav)).toBe("216px");
    cleanup();
    expect(width(setup({ stored: { tab: "pages", thumb: "m", width: 5000 } }).nav)).toBe("216px");
    cleanup();
    expect(width(setup({ stored: { tab: "pages", thumb: "m", width: 300 } }).nav)).toBe("300px");
  });

  it("glisser (îlot à gauche) : vers la droite élargit, borné, gardé à la fin", () => {
    const { grip, nav, store, last } = setup();
    grip().dispatchEvent(ptr("pointerdown", 100));
    grip().dispatchEvent(ptr("pointermove", 150));
    expect(width(nav)).toBe("266px");
    expect(store.setSidebar).not.toHaveBeenCalled();
    grip().dispatchEvent(ptr("pointermove", 9000));
    expect(width(nav)).toBe("480px");
    grip().dispatchEvent(ptr("pointermove", -9000));
    expect(width(nav)).toBe("196px");
    grip().dispatchEvent(ptr("pointermove", 120));
    grip().dispatchEvent(ptr("pointerup", 120));
    expect(last()).toEqual({ tab: "pages", thumb: "m", width: 236 });
    expect(grip().setPointerCapture).toHaveBeenCalled();
  });

  it("glisser (îlot à droite) : vers la gauche élargit", () => {
    const { grip, nav, last } = setup({ anchor: "side-end" });
    grip().dispatchEvent(ptr("pointerdown", 100));
    grip().dispatchEvent(ptr("pointermove", 60));
    grip().dispatchEvent(ptr("pointerup", 60));
    expect(width(nav)).toBe("256px");
    expect(last().width).toBe(256);
  });

  it("OI96 (discrimine) : îlot Pages ancré à gauche mais déplacé à droite (data-side end) : glisser vers la gauche élargit, au doigt ; l'îlot est remesuré à chaque pas", () => {
    const { grip, nav, last, host } = setup({ anchor: "side-start", side: "end" });
    const remeasured = vi.fn();
    host.addEventListener(ISLAND_REMEASURE, remeasured);
    grip().dispatchEvent(ptr("pointerdown", 100, "touch"));
    grip().dispatchEvent(ptr("pointermove", 60, "touch"));
    expect(width(nav)).toBe("256px");
    expect(remeasured).toHaveBeenCalledTimes(1);
    grip().dispatchEvent(ptr("pointermove", 40, "touch"));
    grip().dispatchEvent(ptr("pointerup", 40, "touch"));
    expect(width(nav)).toBe("276px");
    expect(last().width).toBe(276);
    fireEvent.keyDown(grip(), { key: "ArrowRight" });
    expect(last().width).toBe(260);
  });

  it("OI96 (relecture m1) : un tremblé de 3 px au doigt change la largeur : elle est gardée au lâcher", () => {
    const { grip, last } = setup({ anchor: "side-start", side: "end" });
    grip().dispatchEvent(ptr("pointerdown", 100, "touch"));
    grip().dispatchEvent(ptr("pointermove", 97, "touch"));
    grip().dispatchEvent(ptr("pointerup", 97, "touch"));
    expect(last().width).toBe(219);
  });

  it("OI96 : îlot à gauche (data-side start) : rien ne change, glisser vers la droite élargit", () => {
    const { grip, nav } = setup({ anchor: "side-start", side: "start" });
    grip().dispatchEvent(ptr("pointerdown", 100, "touch"));
    grip().dispatchEvent(ptr("pointermove", 140, "touch"));
    grip().dispatchEvent(ptr("pointerup", 140, "touch"));
    expect(width(nav)).toBe("256px");
  });

  it("flèches : pas de 16, Maj 64, sens selon le côté, borné ; Origine : défaut", () => {
    const l = setup();
    fireEvent.keyDown(l.grip(), { key: "ArrowRight" });
    expect(l.last().width).toBe(232);
    fireEvent.keyDown(l.grip(), { key: "ArrowLeft", shiftKey: true });
    expect(l.last().width).toBe(196); // 232 − 64 = 168, borné
    fireEvent.keyDown(l.grip(), { key: "ArrowRight", shiftKey: true });
    expect(width(l.nav)).toBe("260px");
    fireEvent.keyDown(l.grip(), { key: "Home" });
    expect(width(l.nav)).toBe("216px");
    expect(l.last().width).toBeUndefined();
    cleanup();
    const r = setup({ anchor: "side-end" });
    fireEvent.keyDown(r.grip(), { key: "ArrowLeft" });
    expect(r.last().width).toBe(232);
    fireEvent.keyDown(r.grip(), { key: "ArrowRight" });
    fireEvent.keyDown(r.grip(), { key: "ArrowRight" });
    expect(r.last().width).toBe(200);
  });

  it("double-clic et double appui (moins de 300 ms) : défaut ; deux appuis espacés : non", () => {
    const a = setup({ stored: { tab: "pages", thumb: "m", width: 400 } });
    fireEvent.doubleClick(a.grip());
    expect(width(a.nav)).toBe("216px");
    expect(a.last().width).toBeUndefined();
    cleanup();
    const b = setup({ stored: { tab: "pages", thumb: "m", width: 400 } });
    for (const t of [0, 200]) {
      b.grip().dispatchEvent(ptr("pointerdown", 100, "touch"));
      b.grip().dispatchEvent(ptr("pointerup", 100, "touch"));
      vi.advanceTimersByTime(t === 0 ? 200 : 0);
    }
    expect(width(b.nav)).toBe("216px");
    cleanup();
    const c = setup({ stored: { tab: "pages", thumb: "m", width: 400 } });
    for (let i = 0; i < 2; i++) {
      c.grip().dispatchEvent(ptr("pointerdown", 100, "touch"));
      c.grip().dispatchEvent(ptr("pointerup", 100, "touch"));
      vi.advanceTimersByTime(400);
    }
    expect(width(c.nav)).toBe("400px");
  });

  it("changer la taille des vignettes garde la largeur, et l'onglet aussi", () => {
    const { container, last } = setup({ stored: { tab: "pages", thumb: "m", width: 300 } });
    fireEvent.click(container.querySelector('[data-edit="page-thumb"] [data-choice="l"]')!);
    expect(last()).toEqual({ tab: "pages", thumb: "l", width: 300 });
  });

  it("à largeur égale, les tailles bornent la vignette ; la vignette suit min(largeur utile, gabarit)", async () => {
    const dpr = window.devicePixelRatio;
    Object.defineProperty(window, "devicePixelRatio", { value: 2, configurable: true });
    const spy = vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockReturnValue(216); // utile : 176
    const { pages, nav } = setup({ stored: { tab: "pages", thumb: "l", width: 216 } });
    await vi.advanceTimersByTimeAsync(0);
    spy.mockRestore();
    expect(width(nav)).toBe("216px");
    expect(pages.thumb.mock.calls.map((c) => (c as unknown as [string, number])[1])).toEqual([352, 352]); // min(176, 240) × 2
    Object.defineProperty(window, "devicePixelRatio", { value: dpr, configurable: true });
  });

  it("CSS : une rangée de 4 icônes, 44 px au moins ; poignée de 48 px, pointeur sans défilement, focus violet", () => {
    const css = readFileSync(join(__dirname, "rb.css"), "utf8");
    const rule = (sel: string): string => css.split("\n").find((l) => l.startsWith(`${sel} {`)) ?? "";
    expect(rule('.rb-side [data-side-mode] .rb-radios[data-look="segment"]')).toMatch(/repeat\(4, 1fr\)/);
    expect(rule(".rb-side-grip")).toMatch(/inline-size: 28px/); // 4 px de marge de l'îlot + 24 px vers l'extérieur : aucun contenu recouvert
    expect(rule('.rb-island[data-anchor="side-start"] .rb-side-grip')).toMatch(/inset-inline-end: -24px/);
    expect(rule('.rb-island[data-anchor="side-end"] .rb-side-grip')).toMatch(/inset-inline-start: -24px/);
    // OI96 : le côté réel de l'îlot (déplacé à la main) prime sur l'ancre : poignée sur le bord intérieur.
    expect(rule('.rb-island[data-side="start"] .rb-side-grip')).toMatch(/inset-inline: auto -24px/);
    expect(rule('.rb-island[data-side="end"] .rb-side-grip')).toMatch(/inset-inline: -24px auto/);
    expect(rule(".rb-side-grip")).toMatch(/touch-action: none/);
    expect(css).toMatch(/\.rb-side-grip:focus-visible[^}]*var\(--rf-violet-600\)/);
    expect(css).toMatch(/\.rb-island > \.rb-side \{[^}]*inline-size: var\(--rb-side-w\)/);
    expect(THUMB_CSS).toEqual({ s: 128, m: 176, l: 240 });
  });

  it("un second doigt pendant le glisser est ignoré", () => {
    const { grip, nav } = setup();
    const p = (type: string, x: number, id: number): PointerEvent => new PointerEvent(type, { clientX: x, clientY: 10, pointerId: id, bubbles: true });
    grip().dispatchEvent(p("pointerdown", 100, 1));
    grip().dispatchEvent(p("pointermove", 120, 2));
    expect(width(nav)).toBe("216px");
    grip().dispatchEvent(p("pointerdown", 300, 2));
    grip().dispatchEvent(p("pointermove", 130, 1));
    grip().dispatchEvent(p("pointerup", 500, 2));
    expect(width(nav)).toBe("246px");
    grip().dispatchEvent(p("pointerup", 130, 1));
  });

  it("choisir Grandes élargit une barre trop étroite (gabarit + marges de ligne), gardé ; Petites ne la rétrécit jamais", () => {
    const { container, last, nav } = setup();
    fireEvent.click(container.querySelector('[data-edit="page-thumb"] [data-choice="l"]')!);
    expect(width(nav)).toBe(`${THUMB_CSS.l + 40}px`); // 240 + 24 + 4 + 8 + 4
    expect(last()).toEqual({ tab: "pages", thumb: "l", width: 280 });
    fireEvent.click(container.querySelector('[data-edit="page-thumb"] [data-choice="s"]')!);
    expect(width(nav)).toBe("280px");
    cleanup();
    const w = setup({ stored: { tab: "pages", thumb: "m", width: 400 } });
    fireEvent.click(w.container.querySelector('[data-edit="page-thumb"] [data-choice="l"]')!);
    expect(width(w.nav)).toBe("400px");
  });
});
