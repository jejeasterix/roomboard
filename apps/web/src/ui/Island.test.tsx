// @vitest-environment happy-dom
import { cleanup, fireEvent, render } from "@solidjs/testing-library";
import { createSignal, type Accessor } from "solid-js";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { IslandState } from "../device-settings";
import type { ToolItem, Toolbar as Bar } from "../toolbar";
import { ISLANDS_RESIZED, ISLAND_REMEASURE } from "../app/island-watch";
import { COLLAPSE_LABEL, EXPAND_LABEL, GRIP_LABEL, Island, IslandLayer, gripLabel, type IslandStore } from "./Island";
import type { Anchor, Box, Corners, Lane } from "./island-place";

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const bar = (id: string, role: string, collapsed = false): Bar => ({ id, role, dock: "floating", collapsed, groups: [], rest: {} });
const MID: Box = { w: 1280, h: 900 };
const TOP: Corners = { start: 208, end: 108, band: 56 };
const store = (saved: IslandState = { at: null, collapsed: null }) =>
  ({ island: vi.fn(() => saved), setIsland: vi.fn(() => true) }) satisfies IslandStore;

function setup(o: { b?: Bar; saved?: IslandState; sheet?: Lane | null; noStore?: boolean; anchor?: Anchor; px?: Accessor<number | null>; panel?: Accessor<number> } = {}) {
  const s = store(o.saved);
  const [area, setArea] = createSignal<Box>(MID);
  const onPlaced = vi.fn();
  const b = o.b ?? bar("outils", "tools");
  const r = render(() => (
    <Island bar={b} anchor={o.anchor ?? "top-center"} movable profileId="defaut" {...(o.noStore ? {} : { store: s })} area={area} corners={() => TOP} sheet={() => o.sheet ?? null} onPlaced={onPlaced} {...(o.px === undefined ? {} : { sized: () => { const px = o.px!(); return px === null ? null : { px, panel: o.panel?.() ?? 0, items: b.groups.flatMap((g) => g.items) }; } })}>
      {(c) => <div data-toolbar={b.id} data-probe={c() ? "1" : "0"} />}
    </Island>
  ));
  const q = <T extends HTMLElement = HTMLElement>(sel: string): T => r.container.querySelector<T>(sel)!;
  const grip = (): HTMLButtonElement => {
    const g = q<HTMLButtonElement>("[data-island-grip]");
    g.setPointerCapture = vi.fn();
    g.releasePointerCapture = vi.fn();
    return g;
  };
  return { ...r, s, setArea, onPlaced, q, island: () => q(".rb-island"), grip, collapse: () => q<HTMLButtonElement>("[data-island-collapse]") };
}
const pos = (el: HTMLElement): string[] => [el.style.left, el.style.top];
const ptr = (type: string, x: number, y: number): PointerEvent => new PointerEvent(type, { clientX: x, clientY: y, pointerId: 1, bubbles: true, button: 0 });

/** Largeur naturelle `w` d'un `.rb-island`, bridée par son `max-inline-size` comme le ferait un navigateur : un
 *  îlot mesuré sans lever `max-inline-size` ne rend jamais plus que la largeur qu'on lui laisse. */
function natural(w: number, compact = w): void {
  const real = Element.prototype.getBoundingClientRect;
  vi.spyOn(Element.prototype, "getBoundingClientRect").mockImplementation(function (this: Element) {
    if (!(this instanceof HTMLElement) || !this.classList.contains("rb-island")) return real.call(this);
    const m = this.style.getPropertyValue("max-inline-size");
    // OG19 (H0) : `data-compact` posé, l'îlot rend sa largeur compacte.
    const own = this.getAttribute("data-compact") === "1" ? compact : w;
    const width = m === "" || m === "none" ? own : Math.min(own, Number.parseInt(m, 10));
    return { x: 0, y: 0, left: 0, top: 0, width, height: 48, right: width, bottom: 48, toJSON: () => ({}) } as DOMRect;
  });
}

describe("Island (design-l2 L2-7 à L2-16)", () => {
  it("design-l2 L2-8 : barre d'outils : poignée en tête, Replier en fin, libellés et icônes", () => {
    const { island, grip, collapse } = setup();
    const kids = [...island().children];
    expect(kids[0]!.hasAttribute("data-island-grip")).toBe(true);
    expect(kids.at(-1)!.hasAttribute("data-island-collapse")).toBe(true);
    expect(grip().getAttribute("aria-label")).toBe(GRIP_LABEL);
    expect(grip().querySelector("svg")?.getAttribute("data-icon")).toBe("grip");
    expect(collapse().getAttribute("aria-label")).toBe(COLLAPSE_LABEL);
    expect(collapse().getAttribute("aria-expanded")).toBe("true");
    expect(collapse().querySelector("svg")?.getAttribute("data-icon")).toBe("collapse");
    expect([island().getAttribute("data-island"), island().getAttribute("data-anchor")]).toEqual(["outils", "top-center"]);
  });

  it("design-l2 L2-12 : sans position : voie du haut, centrée, px entiers par left / top, aucun transform", () => {
    const { island } = setup();
    // largeur 0 sous happy-dom : centre de 1280 ; place symétrique 1280 - 2 × (16 + 208 + 8) = 816
    expect(pos(island())).toEqual(["640px", "16px"]);
    expect(island().style.getPropertyValue("max-inline-size")).toBe("816px");
    expect(island().style.transform).toBe("");
  });

  it("design-l2 L2-12 (discrimine) : largeur impaire 301 : left = Math.round(979 / 2) = 490, jamais 50 %, translate ni demi-pixel", () => {
    natural(301);
    const { island } = setup();
    expect(pos(island())).toEqual(["490px", "16px"]);
    expect(island().style.transform).toBe("");
    expect(island().getAttribute("style") ?? "").not.toMatch(/translate|%|\d\.\d/);
  });

  it("design-l2 L2-30 (discrimine) : largeur lue max-inline-size levée : 950 > 916, l'îlot descend sous la rangée du haut", () => {
    // Mesuré bridé à 916 (la place entre les coins, OG19), il resterait sur la rangée du haut en (232, 16) et défilerait.
    natural(950);
    const { island } = setup();
    expect(pos(island())).toEqual(["165px", "80px"]);
    expect(island().style.getPropertyValue("max-inline-size")).toBe("1248px");
  });

  it("OG19 (H0) : 1006 px naturels, 884 compacts à 1280 : compacté, sur la rangée du haut, déplacé compris ; 1024 : compacté dans la voie suivante (OT37) ; 1920 ou panneau des profils : taille naturelle", () => {
    natural(1006, 884);
    const { island, setArea, onPlaced } = setup();
    expect(island().getAttribute("data-compact")).toBe("1");
    expect(pos(island())).toEqual([`${232 + 16}px`, "16px"]);
    expect(onPlaced.mock.lastCall?.[0]).toMatchObject({ x: 248, y: 16, w: 884 });
    setArea({ w: 1920, h: 1080 });
    expect(island().hasAttribute("data-compact")).toBe(false);
    expect(pos(island())).toEqual([`${(1920 - 1006) / 2}px`, "16px"]);
    setArea({ w: 1024, h: 768 });
    expect(island().getAttribute("data-compact")).toBe("1");
    expect(pos(island())[1]).toBe("80px");
    cleanup();
    // Déplacé d'un cran (flèche →) : il reste compact, sans déborder sur les panneaux (1280 - 16 - 108 = 1156).
    const moved = setup({ saved: { at: { x: 264, y: 16 }, collapsed: null } });
    expect(moved.island().getAttribute("data-compact")).toBe("1");
    expect(pos(moved.island())).toEqual(["264px", "16px"]);
    expect(264 + 884).toBeLessThanOrEqual(1156);
    cleanup();
    // Panneau des profils ouvert : sa voie passe à la ligne, jamais compactée.
    const sheet = setup({ sheet: { x: 16, y: 80, maxWidth: 600 } });
    expect(sheet.island().hasAttribute("data-compact")).toBe(false);
  });

  it("OT74 : taille réglée : mesures sur l'îlot, suivies en direct, jamais compacté ; sans réglage : rien", () => {
    natural(1006, 884);
    const [px, setPx] = createSignal<number | null>(null);
    const { island, onPlaced, setArea } = setup({ px });
    expect([island().getAttribute("data-compact"), island().hasAttribute("data-bar-px")]).toEqual(["1", false]);
    expect(island().getAttribute("style")).not.toContain("--rb-bar");
    setPx(48);
    expect([island().hasAttribute("data-compact"), island().getAttribute("data-bar-px")]).toEqual([false, "48"]);
    setPx(96);
    const v = (n: string): string => island().style.getPropertyValue(n);
    expect([v("--rb-bar-btn"), v("--rb-bar-icon"), v("--rb-bar-gap"), v("--rb-bar-scale")]).toEqual(["96px", "48px", "8px", "2"]);
    expect(onPlaced.mock.lastCall?.[0]).toMatchObject({ row: 104 });
    expect(island().getAttribute("data-bar-row")).toBe("104");
    setArea({ w: 300, h: 300 });
    expect(island().getAttribute("data-bar-px")).toBe("44");
    setPx(null);
    expect(island().hasAttribute("data-bar-px")).toBe(false);
  });

  it("OT85 : sans taille choisie, seuls les boutons suivent : icône de 24 px et texte inchangés (charte)", () => {
    const { container } = render(() => (
      <Island bar={bar("outils", "tools")} anchor="side-start" movable profileId="defaut" area={() => MID} corners={() => TOP} sheet={() => null} sized={() => ({ px: 64, plain: true, items: [] })}>
        {() => <div class="rb-bar" />}
      </Island>
    ));
    const v = (n: string): string => container.querySelector<HTMLElement>(".rb-island")!.style.getPropertyValue(n);
    expect([v("--rb-bar-btn"), v("--rb-bar-icon"), v("--rb-bar-gap"), v("--rb-bar-scale")]).toEqual(["64px", "24px", "4px", "1"]);
  });
  it("OT85 : barre verticale : le panneau d'options ouvert garde sa place, la barre rapetisse s'il le faut", () => {
    const b: Bar = { ...bar("outils", "tools"), groups: [{ id: "g", rest: {}, items: Array.from({ length: 16 }, (_, i): ToolItem => ({ id: `t${i}`, kind: "tool", tool: "pen", label: "Stylo", requires: [], rest: {} })) }] };
    const [panel, setPanel] = createSignal(0);
    const { island, setArea } = setup({ b, anchor: "side-start", px: () => 64, panel });
    setArea({ w: 960, h: 540 });
    expect(island().getAttribute("data-bar-px")).toBe("64");
    setPanel(500);
    expect(Number(island().getAttribute("data-bar-px"))).toBeLessThan(64);
  });

  it("OT74 : panneau des profils ouvert : dans sa voie si la barre y tient à sa taille, sinon à sa place, à sa taille", () => {
    const b: Bar = { ...bar("outils", "tools"), groups: [{ id: "g", rest: {}, items: Array.from({ length: 16 }, (_, i): ToolItem => ({ id: `t${i}`, kind: "tool", tool: "pen", label: "Stylo", requires: [], rest: {} })) }] };
    const [px, setPx] = createSignal<number | null>(64);
    const { island } = setup({ b, px, sheet: { x: 16, y: 80, maxWidth: 328 } });
    expect([island().hasAttribute("data-wrap"), pos(island())[0]]).toEqual([true, "16px"]);
    setPx(96);
    expect([island().hasAttribute("data-wrap"), island().getAttribute("data-bar-px")]).toEqual([false, "96"]);
  });

  it("OT74 : une rangée trop longue pour la place réservée (texte) se resserre jusqu'à y tenir ; une courte garde la taille choisie", async () => {
    const [cells, setCells] = createSignal(17);
    vi.spyOn(Element.prototype, "getBoundingClientRect").mockImplementation(function (this: Element) {
      if (this.classList.contains("rb-island")) return new DOMRect(0, 0, 1000, 208);
      if (!(this instanceof HTMLElement) || !this.hasAttribute("data-island-context")) return new DOMRect(0, 0, 0, 0);
      const btn = Number.parseInt(this.style.getPropertyValue("--rb-bar-btn") || "96", 10);
      const step = btn + Math.round(btn / 12);
      return new DOMRect(0, 0, 1000, Math.ceil((cells() * step) / Number.parseInt(this.style.maxInlineSize, 10)) * step - Math.round(btn / 12) + 8);
    });
    const { container } = render(() => (
      <Island bar={bar("outils", "tools")} anchor="top-center" movable profileId="defaut" area={() => MID} corners={() => TOP} sheet={() => null} sized={() => ({ px: 96, items: [] })} watch={cells}>
        {() => <div class="rb-bar"><div data-island-context /></div>}
      </Island>
    ));
    const row = container.querySelector<HTMLElement>("[data-island-context]")!;
    await new Promise((r) => setTimeout(r, 60));
    expect(row.style.getPropertyValue("--rb-bar-btn")).toBe("68px"); // 17 × 74 = 1258 ≤ 1264
    setCells(9);
    await new Promise((r) => setTimeout(r, 60));
    expect(row.style.getPropertyValue("--rb-bar-btn")).toBe("96px");
  });

  it("OT74 : barre réglée à gauche : le panneau d'options se pose après sa rangée ; sans réglage, après la barre", async () => {
    let empty = false;
    vi.spyOn(Element.prototype, "getBoundingClientRect").mockImplementation(function (this: Element) {
      if (this.classList.contains("rb-islands")) return new DOMRect(0, 0, 1280, 800);
      if (this.hasAttribute("data-island-context")) return empty ? new DOMRect(0, 0, 0, 0) : new DOMRect(0, 0, 80, 500);
      return this.classList.contains("rb-island") && this.getAttribute("data-island") === "outils" ? new DOMRect(16, 80, 200, 600) : new DOMRect(0, 0, 0, 0);
    });
    const [px, setPx] = createSignal<number | null>(null);
    let side: Accessor<{ x: number; w: number } | null> = () => null;
    render(() => (
      <IslandLayer
        bars={() => [{ ...bar("outils", "tools"), anchor: "side-start" } as Bar]}
        render={() => <div class="rb-bar"><div data-island-context /></div>}
        head={null} status={null} profileId={() => "p"} size={() => "m"} sheetOpen={() => false}
        barSize={() => (px() === null ? null : { px: px()!, items: [] })}
        extra={(s) => { side = s; return null; }}
      />
    ));
    const right = (): number => side()!.x + side()!.w;
    await new Promise((r) => setTimeout(r, 60));
    expect(right()).toBe(216);
    setPx(64);
    await new Promise((r) => setTimeout(r, 60));
    expect(right()).toBe(216 + 8 + 80);
    empty = true; // aucune rangée pour l'outil : pas d'écart en plus
    setPx(68);
    await new Promise((r) => setTimeout(r, 60));
    expect(right()).toBe(216);
  });

  it("OT85 : barre à droite, barre des pages à côté d'elle : la rangée s'ouvre à gauche des deux, jamais sur les outils", async () => {
    vi.spyOn(Element.prototype, "getBoundingClientRect").mockImplementation(function (this: Element) {
      if (this.classList.contains("rb-islands")) return new DOMRect(0, 0, 1280, 800);
      if (this.hasAttribute("data-island-context")) return new DOMRect(0, 0, 56, 500);
      const id = this.classList.contains("rb-island") ? this.getAttribute("data-island") : null;
      return id === "outils" ? new DOMRect(1116, 80, 148, 600) : id === "pages" ? new DOMRect(1052, 80, 56, 160) : new DOMRect(0, 0, 0, 0);
    });
    const { container } = render(() => (
      <IslandLayer
        bars={() => [{ ...bar("outils", "tools"), anchor: "side-end" } as Bar, { ...bar("pages", "pages"), anchor: "side-end" } as Bar]}
        render={(b) => <div class="rb-bar">{b.id === "outils" ? <div data-island-context /> : null}</div>}
        head={null} status={null} profileId={() => "p"} size={() => "m"} sheetOpen={() => false}
        barSize={(b) => (b.id === "outils" ? { px: 48, items: [] } : null)}
      />
    ));
    await new Promise((r) => setTimeout(r, 80));
    expect(container.querySelector<HTMLElement>("[data-island-context]")!.style.left).toBe(`${1052 - 1116 - 8 - 56}px`);
  });

  it("OT74 (reste d'OT37) : la rangée qui se masque à côté du panneau des profils rend son focus à la barre", async () => {
    vi.spyOn(Element.prototype, "getBoundingClientRect").mockImplementation(function (this: Element) {
      const h = this.hasAttribute("data-island-context") ? 200 : this.classList.contains("rb-island") ? 700 : 0;
      return new DOMRect(0, 0, h === 0 ? 0 : 300, h);
    });
    const [sheet, setSheet] = createSignal<Lane | null>(null);
    const [area, setArea] = createSignal<Box>(MID);
    const { container } = render(() => (
      <Island bar={bar("outils", "tools")} anchor="top-center" movable profileId="defaut" area={area} corners={() => TOP} sheet={sheet}>
        {() => <div class="rb-bar"><button disabled>Pot</button><button data-tool>Stylo</button><div data-island-context><button data-row>Noir</button></div></div>}
      </Island>
    ));
    const row = container.querySelector<HTMLElement>("[data-row]")!;
    row.focus();
    setSheet({ x: 16, y: 80, maxWidth: 600 });
    setArea({ w: 1280, h: 800 });
    await new Promise((r) => setTimeout(r, 40));
    expect(container.querySelector<HTMLElement>("[data-island-context]")!.style.visibility).toBe("hidden");
    expect(document.activeElement).toBe(container.querySelector("[data-tool]"));
  });

  it("design-l2 L2-30 (a) : poignée et Replier hors de la partie qui défile ([data-toolbar])", () => {
    const { island, q } = setup();
    expect(q("[data-toolbar]").querySelector("[data-island-grip], [data-island-collapse]")).toBeNull();
    expect(q("[data-island-grip]").parentElement).toBe(island());
    expect(q("[data-island-collapse]").parentElement).toBe(island());
  });

  it("design-l2 L2-15 : habillage par la règle .rb-island de rb.css (jetons), jamais en style en ligne : le style ne porte que la position", () => {
    const { island } = setup();
    expect(island().classList.contains("rb-island")).toBe(true);
    const css = island().getAttribute("style") ?? "";
    for (const t of ["--rf-white", "--rf-radius-xl", "--rf-gray-300", "--rf-shadow-hover", "background", "border-radius", "box-shadow"]) expect(css, t).not.toContain(t);
  });

  it("design-l2 L2-7 : position et repli lus sur l'appareil au montage", () => {
    const { island, s, q } = setup({ saved: { at: { x: 40, y: 200 }, collapsed: true } });
    expect(s.island).toHaveBeenCalledWith("defaut", "outils");
    expect(pos(island())).toEqual(["40px", "200px"]);
    expect(island().getAttribute("data-collapsed")).toBe("1");
    expect(q("[data-probe]").getAttribute("data-probe")).toBe("1");
  });

  it("design-l2 L2-8 : Replier puis Déplier : data-collapsed, icône down, aria-expanded, écrit sur l'appareil", () => {
    const { island, collapse, s, q } = setup();
    fireEvent.click(collapse());
    expect(island().getAttribute("data-collapsed")).toBe("1");
    expect(q("[data-probe]").getAttribute("data-probe")).toBe("1");
    expect(collapse().getAttribute("aria-expanded")).toBe("false");
    expect(collapse().getAttribute("aria-label")).toBe(EXPAND_LABEL);
    expect(collapse().querySelector("svg")?.getAttribute("data-icon")).toBe("down");
    expect(s.setIsland).toHaveBeenLastCalledWith("defaut", "outils", { at: null, collapsed: true });
    fireEvent.click(collapse());
    expect(island().hasAttribute("data-collapsed")).toBe(false);
    expect(s.setIsland).toHaveBeenLastCalledWith("defaut", "outils", { at: null, collapsed: false });
  });

  it("design-l2 L2-7 : collapsed du profil = état de départ quand l'appareil n'a rien", () => {
    const { island } = setup({ b: bar("outils", "tools", true) });
    expect(island().getAttribute("data-collapsed")).toBe("1");
  });

  it("design-l2 L2-10 : flèche droite +16, Maj + flèche bas +64, écrits ; Début recentre et efface la position", () => {
    const { island, grip, s } = setup({ saved: { at: { x: 40, y: 200 }, collapsed: null } });
    fireEvent.keyDown(grip(), { key: "ArrowRight" });
    expect(pos(island())).toEqual(["56px", "200px"]);
    expect(s.setIsland).toHaveBeenLastCalledWith("defaut", "outils", { at: { x: 56, y: 200 }, collapsed: null });
    fireEvent.keyDown(grip(), { key: "ArrowDown", shiftKey: true });
    expect(pos(island())).toEqual(["56px", "264px"]);
    fireEvent.keyDown(grip(), { key: "Home" });
    expect(pos(island())).toEqual(["640px", "16px"]);
    expect(s.setIsland).toHaveBeenLastCalledWith("defaut", "outils", { at: null, collapsed: null });
  });

  it("personnalisation-1a : la barre pages a une poignée et un repli, ancrée côté gauche", () => {
    const { island, grip, collapse, q } = setup({ b: bar("pages", "pages"), anchor: "side-start" });
    const kids = [...island().children];
    expect(kids[0]!.hasAttribute("data-island-grip")).toBe(true);
    expect(kids.at(-1)!.hasAttribute("data-island-collapse")).toBe(true);
    expect(grip().getAttribute("aria-label")).toBe(gripLabel("side-start")); // OI61 D9 bis : côté, « remettre à sa place »
    expect(collapse().getAttribute("aria-label")).toBe(COLLAPSE_LABEL);
    expect([island().getAttribute("data-island"), island().getAttribute("data-anchor")]).toEqual(["pages", "side-start"]);
    expect(pos(island())).toEqual(["16px", "80px"]);
    fireEvent.click(collapse());
    expect(q("[data-probe]").getAttribute("data-probe")).toBe("1");
  });

  it("personnalisation-1a : Début ramène à l'ancre du profil (bar.anchor side-end), pas à celle du rôle", () => {
    const b: Bar = { ...bar("pages", "pages"), anchor: "side-end" };
    const { island, grip, s } = setup({ b, anchor: "side-end", saved: { at: { x: 40, y: 200 }, collapsed: null } });
    expect(island().getAttribute("data-anchor")).toBe("side-end");
    fireEvent.keyDown(grip(), { key: "Home" });
    expect(pos(island())).toEqual(["1264px", "80px"]);
    expect(s.setIsland).toHaveBeenLastCalledWith("defaut", "pages", { at: null, collapsed: null });
  });

  it("design-l2 L2-10 : une autre touche ne déplace rien et n'écrit rien", () => {
    const { island, grip, s } = setup({ saved: { at: { x: 40, y: 200 }, collapsed: null } });
    fireEvent.keyDown(grip(), { key: "a" });
    expect(pos(island())).toEqual(["40px", "200px"]);
    expect(s.setIsland).not.toHaveBeenCalled();
  });

  it("design-l2 L2-10 : double appui sur la poignée : recentré", () => {
    const { island, grip } = setup({ saved: { at: { x: 40, y: 200 }, collapsed: null } });
    fireEvent.dblClick(grip());
    expect(pos(island())).toEqual(["640px", "16px"]);
  });

  it("design-l2 L2-9 : glisser la poignée : l'îlot suit, écrit au lâcher seulement", () => {
    const { island, grip, s } = setup({ saved: { at: { x: 40, y: 200 }, collapsed: null } });
    const g = grip();
    g.dispatchEvent(ptr("pointerdown", 100, 100));
    g.dispatchEvent(ptr("pointermove", 130, 400));
    expect(pos(island())).toEqual(["70px", "500px"]);
    expect(s.setIsland).not.toHaveBeenCalled();
    g.dispatchEvent(ptr("pointerup", 130, 400));
    expect(s.setIsland).toHaveBeenLastCalledWith("defaut", "outils", { at: { x: 70, y: 500 }, collapsed: null });
  });

  it("design-l2 L2-9 : Échap pendant le glisser : retour au départ, rien d'écrit", () => {
    const { island, grip, s } = setup({ saved: { at: { x: 40, y: 200 }, collapsed: null } });
    const g = grip();
    g.dispatchEvent(ptr("pointerdown", 100, 100));
    g.dispatchEvent(ptr("pointermove", 160, 160));
    document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
    expect(pos(island())).toEqual(["40px", "200px"]);
    expect(s.setIsland).not.toHaveBeenCalled();
  });

  it("design-l2 L2-11 : position bornée à l'affichage, jamais réécrite au redimensionnement", () => {
    const { island, setArea, s } = setup({ saved: { at: { x: 1000, y: 800 }, collapsed: null } });
    setArea({ w: 300, h: 300 });
    expect(pos(island())).toEqual(["300px", "300px"]);
    setArea(MID);
    expect(pos(island())).toEqual(["1000px", "800px"]);
    expect(s.setIsland).not.toHaveBeenCalled();
  });

  it("design-l2 L2-16 : panneau ouvert : voie imposée, plusieurs rangées (data-wrap), clavier sans effet", () => {
    const { island, grip, s } = setup({ saved: { at: { x: 40, y: 200 }, collapsed: null }, sheet: { x: 16, y: 80, maxWidth: 392 } });
    expect(pos(island())).toEqual(["16px", "80px"]);
    expect(island().style.getPropertyValue("max-inline-size")).toBe("392px");
    expect(island().getAttribute("data-wrap")).toBe("1");
    fireEvent.keyDown(grip(), { key: "ArrowRight" });
    expect(s.setIsland).not.toHaveBeenCalled();
  });

  it("design-l2 L2-4, H4 : îlot de coin : ni poignée ni Replier, aucune position en ligne, appareil jamais lu", () => {
    const s = store({ at: { x: 1, y: 1 }, collapsed: true });
    const r = render(() => (
      <Island bar={bar("menu", "menu")} anchor="top-start" movable={false} profileId="defaut" store={s} area={() => MID} corners={() => TOP} sheet={() => null}>
        {() => <div />}
      </Island>
    ));
    const el = r.container.querySelector<HTMLElement>(".rb-island")!;
    expect(el.querySelector("[data-island-grip], [data-island-collapse]")).toBeNull();
    expect(el.style.left).toBe("");
    expect(el.hasAttribute("data-collapsed")).toBe(false);
    expect(s.island).not.toHaveBeenCalled();
  });

  it("design-l2 L2-7 : sans réglage d'appareil : repli en mémoire", () => {
    const { island, collapse } = setup({ noStore: true });
    fireEvent.click(collapse());
    expect(island().getAttribute("data-collapsed")).toBe("1");
  });

  it("design-l2 L2-30 (c) : onPlaced rend la position et dit si l'îlot est déplacé", () => {
    const { onPlaced } = setup({ saved: { at: { x: 40, y: 200 }, collapsed: null } });
    expect(onPlaced).toHaveBeenLastCalledWith({ x: 40, y: 200, w: 0, h: 0, moved: true });
  });
});

describe("IslandLayer (design-l2 L2-5, L2-14)", () => {
  function layer(bars: readonly Bar[] | Accessor<readonly Bar[]>, onTopFree?: (y: number) => void) {
    const rendered = vi.fn((b: Bar, c: Accessor<boolean>) => <div data-toolbar={b.id} data-c={c() ? "1" : "0"} />);
    const list = typeof bars === "function" ? bars : () => bars;
    const r = render(() => (
      <IslandLayer bars={list} render={rendered} head={<div data-tabs />} status={<p id="etat" role="status" />} profileId={() => "defaut"} size={() => "m"} sheetOpen={() => false} {...(onTopFree !== undefined ? { onTopFree } : {})} />
    ));
    const ids = (sel: string): (string | null)[] => [...r.container.querySelectorAll(sel)].map((e) => e.getAttribute("data-island"));
    return { ...r, rendered, ids };
  }
  it("OG41 (D20) : islands() rend les rectangles fenêtre des îlots visibles, lus à l'appel", () => {
    const box = (x: number, y: number, w: number, h: number): DOMRect => ({ x, y, left: x, top: y, width: w, height: h, right: x + w, bottom: y + h, toJSON: () => ({}) }) as DOMRect;
    const real = Element.prototype.getBoundingClientRect;
    vi.spyOn(Element.prototype, "getBoundingClientRect").mockImplementation(function (this: Element) {
      if (this.classList.contains("rb-islands")) return box(0, 0, 1280, 900);
      if (this.matches('.rb-island[data-island="outils"]')) return box(170, 16, 940, 56);
      if (this.matches('.rb-island[data-island="onglets"]')) return box(80, 16, 0, 0);
      return real.call(this);
    });
    let got: (() => readonly { x: number; y: number; w: number; h: number }[]) | null = null;
    render(() => (
      <IslandLayer bars={() => [bar("outils", "tools")]} render={(b) => <div data-toolbar={b.id} />} head={<div data-tabs />} status={<p id="etat" role="status" />} profileId={() => "defaut"} size={() => "m"} sheetOpen={() => false}
        extra={(_s, _a, islands) => { got = islands; return <div class="rb-island" data-island="essai" />; }} />
    ));
    expect(got).not.toBeNull();
    const rects = got!();
    expect(rects).toContainEqual({ x: 170, y: 16, w: 940, h: 56 });
    expect(rects.some((r) => r.w === 0 || r.h === 0)).toBe(false);
  });
  const ALL = [bar("outils", "tools"), bar("menu", "menu"), bar("historique", "history"), bar("panneaux", "panels"), bar("pages", "pages"), bar("zoom", "zoom")];

  it("design-l2 L2-5 : menu en haut à gauche, puis onglets et #etat ; panneaux puis rôle inconnu en haut à droite ; historique en bas à gauche ; outils et pages centrés", () => {
    const { container, ids, rendered } = layer(ALL);
    expect(ids('.rb-corner[data-corner="top-start"] .rb-corner-menu > .rb-island')).toEqual(["menu"]);
    const head = container.querySelector('.rb-corner[data-corner="top-start"] > .rb-island.rb-head[data-island="onglets"]')!;
    expect(head.querySelector("[data-tabs]")).not.toBeNull();
    expect(head.nextElementSibling?.id).toBe("etat");
    expect(ids('.rb-corner[data-corner="top-end"] > .rb-island')).toEqual(["panneaux", "zoom"]);
    expect(ids('.rb-corner[data-corner="bottom-start"] > .rb-island')).toEqual(["historique"]);
    expect(ids(".rb-islands > .rb-island")).toEqual(["outils", "pages"]);
    expect(rendered).toHaveBeenCalledTimes(6);
  });

  it("OG30 : un seul observateur de taille pour les îlots du haut et les onglets (pas les latéraux) ; une hauteur changée émet ISLANDS_RESIZED, une largeur seule non", () => {
    const made: { cb: ResizeObserverCallback; seen: Set<Element> }[] = [];
    class FakeRO {
      readonly seen = new Set<Element>();
      constructor(readonly cb: ResizeObserverCallback) {
        made.push(this);
      }
      observe(el: Element): void {
        this.seen.add(el);
      }
      unobserve(el: Element): void {
        this.seen.delete(el);
      }
      disconnect(): void {
        this.seen.clear();
      }
    }
    vi.stubGlobal("ResizeObserver", FakeRO);
    try {
      const [bars, setBars] = createSignal<readonly Bar[]>(ALL);
      const { container, unmount } = layer(bars);
      const islands = [...container.querySelectorAll('.rb-island[data-island]:not([data-anchor^="side-"])')];
      expect(container.querySelector('.rb-island[data-anchor^="side-"]')).not.toBeNull();
      const sizes = made.filter((o) => islands.every((e) => o.seen.has(e)));
      expect(sizes).toHaveLength(1);
      expect(sizes[0]!.seen.size).toBe(islands.length);
      const heard = vi.fn();
      container.addEventListener(ISLANDS_RESIZED, heard);
      const resize = (height: number): void =>
        sizes[0]!.cb([{ target: islands[0]!, contentRect: { height } } as unknown as ResizeObserverEntry], sizes[0] as unknown as ResizeObserver);
      resize(48);
      expect(heard).toHaveBeenCalledTimes(1);
      resize(48); // même hauteur (largeur seule changée) : rien
      expect(heard).toHaveBeenCalledTimes(1);
      resize(88);
      expect(heard).toHaveBeenCalledTimes(2);
      // Une barre retirée n'est plus observée (`unobserve` de son `Island`), le calque vivant.
      setBars(ALL.filter((b) => b.id !== "zoom"));
      expect(sizes[0]!.seen.size).toBe(islands.length - 1);
      unmount();
      expect(sizes[0]!.seen.size).toBe(0);
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it("personnalisation-1a : ordre DOM : l'îlot latéral vient après les centrés, quel que soit l'ordre du profil", () => {
    const { ids } = layer([bar("pages", "pages"), bar("outils", "tools")]);
    expect(ids(".rb-islands > .rb-island")).toEqual(["outils", "pages"]);
  });

  it("personnalisation-1a : bar.anchor du profil prime : outils en side-end, pages mobile : l'ancre de coin se replie en haut-centre (T19)", () => {
    const { container } = layer([{ ...bar("outils", "tools"), anchor: "side-end" }, { ...bar("pages", "pages"), anchor: "top-end" }]);
    expect(container.querySelector('[data-island="outils"]')!.getAttribute("data-anchor")).toBe("side-end");
    expect(container.querySelector('.rb-islands > [data-island="pages"]')!.getAttribute("data-anchor")).toBe("top-center");
  });

  it("design-l2 L2-12 (discrimine) : calque : îlots centrés placés par left / top en px entiers, jamais par la grille", () => {
    // T11 : case de 0 × 0 (jsdom), rien n'est placé ; on lui donne la case de 1280 × 900.
    const real = Element.prototype.getBoundingClientRect;
    vi.spyOn(Element.prototype, "getBoundingClientRect").mockImplementation(function (this: Element) {
      return this.classList.contains("rb-islands") ? ({ x: 0, y: 0, left: 0, top: 0, width: 1280, height: 900, right: 1280, bottom: 900, toJSON: () => ({}) } as DOMRect) : real.call(this);
    });
    const { container } = layer(ALL);
    for (const id of ["outils", "pages"]) {
      const el = container.querySelector<HTMLElement>(`[data-island="${id}"]`)!;
      expect([el.style.left, el.style.top].every((v) => /^\d+px$/.test(v)), id).toBe(true);
      expect(el.style.transform, id).toBe("");
    }
  });

  it("T16 (discrimine) : calque 1280 × 900 : la barre latérale passe sous l'outil descendu qui la surplombe, jamais sur lui", async () => {
    // Rangée du haut de `defaut` : menu 56, coins de 56 de haut, panneaux 108 ; outils de 940 px : place symétrique 816, il
    // descend sur la voie suivante (x 170, y 80). Pages dépliée : 260 px (x 16–276), repliée : bande de 52 px (x 16–68).
    const box = (w: number, h: number): DOMRect => ({ x: 0, y: 0, left: 0, top: 0, width: w, height: h, right: w, bottom: h, toJSON: () => ({}) }) as DOMRect;
    const real = Element.prototype.getBoundingClientRect;
    const at = (folded: boolean) => (el: Element): DOMRect => {
      if (el.classList.contains("rb-islands")) return box(1280, 900);
      if (el.classList.contains("rb-corner-menu")) return box(56, 56);
      if (el.matches('.rb-corner[data-corner="top-start"]')) return box(56 + 8 + 144, 56);
      if (el.matches('.rb-corner[data-corner="top-end"]')) return box(108, 56);
      if (el.matches('.rb-island[data-island="outils"]')) return box(940, 56);
      if (el.matches('.rb-island[data-island="pages"]')) return folded ? box(52, 160) : box(260, 600);
      return real.call(el);
    };
    for (const folded of [false, true]) {
      vi.spyOn(Element.prototype, "getBoundingClientRect").mockImplementation(function (this: Element) {
        return at(folded)(this);
      });
      const onTopFree = vi.fn();
      const { container, unmount } = layer([bar("menu", "menu"), bar("outils", "tools"), bar("panneaux", "panels"), bar("pages", "pages", folded)], onTopFree);
      await Promise.resolve();
      // T16 (design-l4) : les panneaux passagers se posent 16 px sous l'outil descendu (bas à 136), pas à 88 sur lui
      expect(onTopFree).toHaveBeenLastCalledWith(136 + 16);
      const tools = container.querySelector<HTMLElement>('[data-island="outils"]')!;
      const pages = container.querySelector<HTMLElement>('[data-island="pages"]')!;
      expect(pos(tools)).toEqual(["170px", "80px"]);
      expect(pos(pages), folded ? "repliée" : "dépliée").toEqual(folded ? ["16px", "80px"] : ["16px", "144px"]);
      unmount();
      vi.restoreAllMocks();
    }
  });

  it("design-l2 L2-8 (personnalisation-1a) : seules les barres de rôle tools et pages portent Replier ; OI61 D1 : chaque barre porte une poignée", () => {
    const { container } = layer(ALL);
    expect(container.querySelectorAll("[data-island-grip]")).toHaveLength(6);
    expect(container.querySelector('[data-island="outils"] [data-island-grip]')).not.toBeNull();
    expect(container.querySelector('[data-island="pages"] [data-island-grip]')).not.toBeNull();
    expect(container.querySelectorAll("[data-island-collapse]")).toHaveLength(2);
  });

  it("design-l2 L2-5 : sans barre de menu (profil à bandes) : .rb-corner-menu vide, onglets au coin, #etat présent", () => {
    const { container } = layer([]);
    expect(container.querySelector(".rb-corner-menu")?.children).toHaveLength(0);
    expect(container.querySelector('.rb-corner[data-corner="top-start"] > .rb-head[data-island="onglets"]')).not.toBeNull();
    expect(container.querySelector("#etat")?.getAttribute("role")).toBe("status");
  });

  it("design-l2 L2-30 (c) : îlot des onglets : largeur maximale en px entiers, au moins 144", () => {
    const { container } = layer(ALL);
    const head = container.querySelector<HTMLElement>('[data-island="onglets"]')!;
    const w = head.style.getPropertyValue("max-inline-size");
    expect(w).toMatch(/^\d+px$/);
    expect(Number.parseInt(w, 10)).toBeGreaterThanOrEqual(144);
  });
});

describe("design-l2 T11 : correctifs de fin", () => {
  const rect = (width: number, height: number): DOMRect =>
    ({ x: 0, y: 0, left: 0, top: 0, width, height, right: width, bottom: height, toJSON: () => ({}) }) as DOMRect;
  /** Boîtes du calque à 1280 × 900 : menu 56, panneaux 108, rangée 56 ; outils et #etat aux largeurs données. */
  function boxes(tools: number, etat: number): void {
    const real = Element.prototype.getBoundingClientRect;
    vi.spyOn(Element.prototype, "getBoundingClientRect").mockImplementation(function (this: Element) {
      if (this.classList.contains("rb-islands")) return rect(1280, 900);
      if (this.classList.contains("rb-corner-menu")) return rect(56, 56);
      if (this.id === "etat") return rect(etat, 44);
      const corner = this.getAttribute("data-corner");
      if (corner === "top-end") return rect(108, 56);
      if (corner === "top-start") return rect(400, 56);
      if (this.getAttribute("data-island") === "outils") return rect(tools, 56);
      return real.call(this);
    });
  }
  const BARS = [bar("menu", "menu"), bar("outils", "tools"), bar("panneaux", "panels")];

  it("design-l2 T11 (discrimine) : #etat non vide : sa largeur compte dans la rangée du haut, l'îlot d'outils ne le recouvre pas", () => {
    boxes(560, 100);
    const r = render(() => (
      <IslandLayer bars={() => BARS} render={(b) => <div data-toolbar={b.id} />} head={<div data-tabs />} status={<p id="etat" role="status">Erreur du moteur</p>} profileId={() => "defaut"} size={() => "m"} sheetOpen={() => false} />
    ));
    const tools = r.container.querySelector<HTMLElement>('[data-island="outils"]')!;
    const head = r.container.querySelector<HTMLElement>('[data-island="onglets"]')!;
    const startX = 16 + 56 + 8;
    const tabs = Number.parseInt(head.style.getPropertyValue("max-inline-size"), 10);
    const etatRight = startX + tabs + 8 + 100;
    expect(tools.style.top).toBe("16px");
    expect(etatRight).toBeLessThanOrEqual(Number.parseInt(tools.style.left, 10) - 8);
    const etat = r.container.querySelector<HTMLElement>("#etat")!;
    expect(etat.getAttribute("role")).toBe("status");
    expect(etat.style.display).not.toBe("none");
  });

  it("design-l2 T11 (discrimine) : #etat trop large pour la rangée : l'îlot d'outils passe sous la rangée du haut", () => {
    boxes(560, 400);
    const r = render(() => (
      <IslandLayer bars={() => BARS} render={(b) => <div data-toolbar={b.id} />} head={<div data-tabs />} status={<p id="etat" role="status">Erreur du moteur, longue</p>} profileId={() => "defaut"} size={() => "m"} sheetOpen={() => false} />
    ));
    expect(r.container.querySelector<HTMLElement>('[data-island="outils"]')!.style.top).toBe(`${16 + 56 + 8}px`);
  });

  it("design-l2 T11 (discrimine) : autre profil, mêmes barres : l'îlot relit l'appareil du nouveau profil et y écrit", () => {
    boxes(300, 0);
    const saved: Record<string, IslandState> = { defaut: { at: { x: 40, y: 200 }, collapsed: null } };
    const s = { island: vi.fn((p: string) => saved[p] ?? { at: null, collapsed: null }), setIsland: vi.fn(() => true) } satisfies IslandStore;
    const [pid, setPid] = createSignal("defaut");
    const bars = [bar("outils", "tools")];
    const r = render(() => (
      <IslandLayer bars={() => bars} render={(b) => <div data-toolbar={b.id} />} head={<div data-tabs />} status={<p id="etat" role="status" />} profileId={pid} store={s} size={() => "m"} sheetOpen={() => false} />
    ));
    const tools = (): HTMLElement => r.container.querySelector<HTMLElement>('[data-island="outils"]')!;
    expect(pos(tools())).toEqual(["40px", "200px"]);
    setPid("copie");
    expect(tools().style.top).toBe("16px");
    fireEvent.keyDown(tools().querySelector("[data-island-grip]")!, { key: "ArrowDown" });
    expect(s.setIsland).toHaveBeenLastCalledWith("copie", "outils", expect.anything());
  });

  it("design-l2 T14 : retouche du profil au même id : l'îlot garde son nœud DOM ; autre id : recréé", () => {
    boxes(300, 0);
    const [pid, setPid] = createSignal("defaut", { equals: false });
    const bars = [bar("outils", "tools")];
    const r = render(() => (
      <IslandLayer bars={() => bars} render={(b) => <div data-toolbar={b.id} />} head={<div data-tabs />} status={<p id="etat" role="status" />} profileId={pid} store={store()} size={() => "m"} sheetOpen={() => false} />
    ));
    const tools = (): HTMLElement => r.container.querySelector<HTMLElement>('[data-island="outils"]')!;
    const first = tools();
    setPid("defaut");
    expect(tools()).toBe(first);
    setPid("copie");
    expect(tools()).not.toBe(first);
  });

  it("design-l2 T14 : case 0 × 0 : Début n'écrit rien non plus", () => {
    const { grip, s, setArea } = setup({ saved: { at: { x: 40, y: 200 }, collapsed: null } });
    setArea({ w: 0, h: 0 });
    fireEvent.keyDown(grip(), { key: "Home" });
    expect(s.setIsland).not.toHaveBeenCalled();
  });

  it("design-l2 T11 (discrimine) : panneau ouvert : le double appui sur la poignée ne recentre ni n'écrit", () => {
    const { grip, s, island } = setup({ saved: { at: { x: 40, y: 200 }, collapsed: null }, sheet: { x: 16, y: 80, maxWidth: 600 } });
    fireEvent.dblClick(grip());
    expect(s.setIsland).not.toHaveBeenCalled();
    expect(pos(island())).toEqual(["16px", "80px"]);
  });

  it("design-l2 T11 (discrimine) : case 0 × 0 : rien de placé, le clavier n'écrit rien ; placé dès que la case a une taille", () => {
    const { island, grip, s, setArea } = setup({ saved: { at: { x: 40, y: 200 }, collapsed: null } });
    setArea({ w: 0, h: 0 });
    expect(island().style.left).toBe("");
    fireEvent.keyDown(grip(), { key: "ArrowRight" });
    expect(s.setIsland).not.toHaveBeenCalled();
    setArea(MID);
    expect(pos(island())).toEqual(["40px", "200px"]);
  });

  it("design-l2 T11 (discrimine) : remesure demandée après un repli, image annulée au démontage", () => {
    const raf = vi.spyOn(window, "requestAnimationFrame").mockImplementation(() => 4242);
    const caf = vi.spyOn(window, "cancelAnimationFrame").mockImplementation(() => undefined);
    const { collapse, unmount } = setup();
    fireEvent.click(collapse());
    expect(raf).toHaveBeenCalled();
    unmount();
    expect(caf).toHaveBeenCalledWith(4242);
  });
});

describe("OI61 : toutes les barres mobiles (T2)", () => {
  const rect = (width: number, height: number): DOMRect =>
    ({ x: 0, y: 0, left: 0, top: 0, width, height, right: width, bottom: height, toJSON: () => ({}) }) as DOMRect;
  /** Case 1280 × 900 ; largeurs naturelles des îlots nommés, bridées par leur `max-inline-size`. */
  function sized(widths: Readonly<Record<string, number>> = {}): void {
    const real = Element.prototype.getBoundingClientRect;
    vi.spyOn(Element.prototype, "getBoundingClientRect").mockImplementation(function (this: Element) {
      if (this.classList.contains("rb-islands")) return rect(1280, 900);
      const id = this.getAttribute("data-island");
      if (id !== null && Object.hasOwn(widths, id) && this instanceof HTMLElement) {
        const m = this.style.getPropertyValue("max-inline-size");
        const w = widths[id]!;
        return rect(m === "" || m === "none" ? w : Math.min(w, Number.parseInt(m, 10)), 200);
      }
      return real.call(this);
    });
  }
  const item = (id: string, icon: string, hidden = false): ToolItem => ({ id, kind: "action", icon, ...(hidden ? { hidden } : {}) }) as ToolItem;
  const withItems = (b: Bar, ...items: ToolItem[]): Bar => ({ ...b, groups: [{ id: "g", items, rest: {} }] });
  /** Profil par défaut : menu (1 bouton), outils, Pages, panneaux (2 boutons), historique (4 boutons). */
  const DEFAULT: readonly Bar[] = [
    withItems(bar("menu", "menu"), item("menu", "menu")),
    withItems(bar("outils", "tools"), item("select", "check"), item("pen", "pen-line"), item("eraser", "link")),
    bar("pages", "pages"),
    withItems(bar("panneaux", "panels"), item("profiles", "menu"), item("settings", "link")),
    withItems(bar("historique", "history"), item("undo", "check"), item("redo", "link"), item("a", "menu"), item("b", "pen-line")),
  ];
  function layer(o: { bars?: readonly Bar[]; saved?: Record<string, IslandState>; sheetOpen?: boolean } = {}) {
    const saved: Record<string, IslandState> = { ...(o.saved ?? {}) };
    const s = { island: vi.fn((_p: string, id: string) => saved[id] ?? { at: null, collapsed: null }), setIsland: vi.fn(() => true) } satisfies IslandStore;
    const [epoch, setEpoch] = createSignal(0);
    const r = render(() => (
      <IslandLayer
        bars={() => o.bars ?? DEFAULT}
        render={(b) => <div data-toolbar={b.id} />}
        head={<div data-tabs />}
        status={<p id="etat" role="status" />}
        profileId={() => "defaut"}
        store={s}
        size={() => "m"}
        sheetOpen={() => o.sheetOpen ?? false}
        epoch={epoch}
      />
    ));
    const at = (id: string): HTMLElement => r.container.querySelector<HTMLElement>(`[data-island="${id}"]`)!;
    const grip = (id: string): HTMLButtonElement => {
      const g = at(id).querySelector<HTMLButtonElement>("[data-island-grip]")!;
      g.setPointerCapture = vi.fn();
      g.releasePointerCapture = vi.fn();
      return g;
    };
    const icon = (el: Element | null): string | null | undefined => el?.querySelector("svg")?.getAttribute("data-icon");
    return { ...r, s, saved, setEpoch, at, grip, icon };
  }

  it("chaque barre du profil par défaut a une poignée", () => {
    sized();
    const { container, grip } = layer();
    expect(container.querySelectorAll("[data-island-grip]")).toHaveLength(5);
    for (const id of ["outils", "pages", "menu", "panneaux", "historique"]) expect(grip(id), id).not.toBeNull();
  });

  it("OT35 (§ 6) : seule la barre d'outils montre sa poignée en permanence ; l'appui long montre celle d'un autre îlot, sans activer le bouton tenu", () => {
    vi.useFakeTimers();
    try {
      sized();
      const { at } = layer();
      expect(at("outils").dataset["grip"]).toBe("always");
      for (const id of ["pages", "menu", "panneaux", "historique"]) expect(at(id).dataset["grip"], id).toBeUndefined();
      const inside = at("historique").querySelector('[data-toolbar="historique"]')!;
      const clicked = vi.fn();
      inside.addEventListener("click", clicked);
      fireEvent.pointerDown(inside, { pointerType: "touch", clientX: 30, clientY: 700 });
      vi.advanceTimersByTime(499);
      expect(at("historique").dataset["grip"]).toBeUndefined();
      vi.advanceTimersByTime(1);
      expect(at("historique").dataset["grip"]).toBe("1");
      fireEvent.pointerUp(inside, { pointerType: "touch" });
      fireEvent.click(inside, { detail: 1 });
      expect(clicked).not.toHaveBeenCalled();
      fireEvent.pointerDown(document.body, { pointerType: "touch" });
      expect(at("historique").dataset["grip"]).toBeUndefined();
      // Un doigt qui glisse, ou la souris : rien.
      fireEvent.pointerDown(inside, { pointerType: "touch", clientX: 30, clientY: 700 });
      fireEvent.pointerMove(inside, { pointerType: "touch", clientX: 60, clientY: 700 });
      vi.advanceTimersByTime(600);
      fireEvent.pointerDown(inside, { pointerType: "mouse" });
      vi.advanceTimersByTime(600);
      expect(at("historique").dataset["grip"]).toBeUndefined();
    } finally {
      vi.useRealTimers();
    }
  });

  it("menu à nombreuses lignes : pas de chevron (D14, essai navigateur OI61)", () => {
    sized();
    const rows = withItems(bar("menu", "menu"), item("file-new", "file-new"), item("file-open", "file-open"), item("file-save", "file-save"), item("help", "help"));
    const { at } = layer({ bars: [rows] });
    expect(at("menu").querySelector("[data-island-grip]")).not.toBeNull();
    expect(at("menu").querySelector("[data-island-collapse]")).toBeNull();
  });

  it("chevron : historique oui, menu et panneaux non", () => {
    sized();
    const { at, icon } = layer();
    expect(at("historique").querySelector("[data-island-collapse]")).not.toBeNull();
    expect(icon(at("historique").querySelector("[data-island-collapse]"))).toBe("collapse");
    expect(at("historique").querySelector("[data-island-collapse]")).toBe(at("historique").lastElementChild);
    expect(at("menu").querySelector("[data-island-collapse]")).toBeNull();
    expect(at("panneaux").querySelector("[data-island-collapse]")).toBeNull();
  });

  it("réouverture montre l'icône de l'outil actif", () => {
    const tools = withItems(bar("outils", "tools"), item("select", "check", true), item("pen", "pen-line"), item("eraser", "link"));
    const [active, setActive] = createSignal<string | null>("eraser");
    const r = render(() => (
      <Island bar={tools} anchor="top-center" movable profileId="defaut" store={store()} area={() => MID} corners={() => TOP} sheet={() => null} active={active}>
        {() => <div data-toolbar="outils" />}
      </Island>
    ));
    const collapse = (): HTMLButtonElement => r.container.querySelector<HTMLButtonElement>("[data-island-collapse]")!;
    fireEvent.click(collapse());
    expect(collapse().getAttribute("aria-label")).toBe(EXPAND_LABEL);
    expect(collapse().querySelector("svg")?.getAttribute("data-icon")).toBe("link");
    // Outil actif hors de la barre : premier élément visible (le premier est caché).
    setActive("ailleurs");
    expect(collapse().querySelector("svg")?.getAttribute("data-icon")).toBe("pen-line");
  });

  it("D16 (discrimine, au niveau du calque) : deux îlots centrés non déplacés en haut : le second passe sous le premier", () => {
    sized({ outils: 300, historique: 200 });
    // « Annuler et vue » passée « En haut » : bande convertie en îlot `top-center`, sur la voie de l'îlot d'outils.
    const top = { ...DEFAULT[4]!, dock: "top" } as Bar;
    const { at } = layer({ bars: [DEFAULT[1]!, top] });
    expect(at("historique").getAttribute("data-anchor")).toBe("top-center");
    expect(at("outils").style.top).toBe("16px");
    // Outils : 200 px de haut (mesure factice) ; l'historique passe dessous, avec l'écart de 8.
    expect(at("historique").style.top).toBe(`${16 + 200 + 8}px`);
  });

  it("D16 (discrimine, au niveau du calque) : deux îlots centrés non déplacés en bas : le second passe au-dessus du premier", () => {
    sized({ outils: 300, historique: 200 });
    const tools = { ...DEFAULT[1]!, anchor: "bottom-center" } as Bar;
    const bottom = { ...DEFAULT[4]!, dock: "bottom" } as Bar;
    const { at } = layer({ bars: [tools, bottom] });
    expect(at("historique").getAttribute("data-anchor")).toBe("bottom-center");
    expect(at("outils").style.top).toBe(`${900 - 16 - 200}px`);
    expect(at("historique").style.top).toBe(`${900 - 16 - 200 - 8 - 200}px`);
  });

  it("D16 : un îlot centré déplacé ne pousse plus le suivant dans la voie suivante", () => {
    sized({ outils: 300, historique: 200 });
    const top = { ...DEFAULT[4]!, dock: "top" } as Bar;
    const { at } = layer({ bars: [DEFAULT[1]!, top], saved: { outils: { at: { x: 490, y: 400 }, collapsed: null } } });
    expect(at("outils").style.top).toBe("400px");
    expect(at("historique").style.top).toBe("16px");
  });

  it("bande left rangée en side-start", () => {
    sized({ outils: 60, pages: 240 });
    // Ordre du profil : Pages d'abord ; la bande convertie passe pourtant au bord (D16).
    const left = { ...withItems(bar("outils", "tools"), item("select", "check"), item("pen", "pen-line"), item("eraser", "link")), dock: "left" } as Bar;
    const { at, icon } = layer({ bars: [bar("pages", "pages"), left] });
    expect(at("outils").getAttribute("data-anchor")).toBe("side-start");
    expect(at("outils").getAttribute("data-orient")).toBe("v");
    expect(icon(at("outils").querySelector("[data-island-grip]"))).toBe("grip-horizontal");
    expect(icon(at("outils").querySelector("[data-island-collapse]"))).toBe("chevron-left");
    expect(at("pages").hasAttribute("data-orient")).toBe(false);
  });

  it("deux îlots side-start côte à côte", () => {
    sized({ outils: 60, pages: 240 });
    const left = { ...withItems(bar("outils", "tools"), item("select", "check"), item("pen", "pen-line"), item("eraser", "link")), dock: "left" } as Bar;
    const { at } = layer({ bars: [bar("pages", "pages"), left] });
    expect(at("outils").style.left).toBe("16px");
    expect(at("pages").style.left).toBe(`${16 + 60 + 8}px`);
  });

  it("îlot de coin déplacé sort du flux", () => {
    sized();
    const { at, grip, s } = layer({ saved: { historique: { at: { x: 300, y: 400 }, collapsed: null } } });
    // Posé en px de la case moins l'origine de son groupe (bottom-start : {16, 900 − 16 − 0}).
    expect(at("historique").getAttribute("data-moved")).toBe("1");
    expect([at("historique").style.left, at("historique").style.top]).toEqual(["284px", `${400 - 884}px`]);
    expect(at("historique").parentElement?.getAttribute("data-corner")).toBe("bottom-start");
    // Menu non déplacé : dans son groupe, sans position en ligne ; pendant le glisser, même nœud, hors du flux.
    const menu = at("menu");
    expect(menu.hasAttribute("data-moved")).toBe(false);
    expect(menu.style.left).toBe("");
    const g = grip("menu");
    g.dispatchEvent(new PointerEvent("pointerdown", { clientX: 100, clientY: 100, pointerId: 1, bubbles: true, button: 0 }));
    g.dispatchEvent(new PointerEvent("pointermove", { clientX: 300, clientY: 300, pointerId: 1, bubbles: true, button: 0 }));
    expect(at("menu")).toBe(menu);
    expect(menu.getAttribute("data-moved")).toBe("1");
    expect([menu.style.left, menu.style.top]).toEqual(["200px", "200px"]);
    expect(menu.parentElement?.classList.contains("rb-corner-menu")).toBe(true);
    g.dispatchEvent(new PointerEvent("pointerup", { clientX: 300, clientY: 300, pointerId: 1, bubbles: true, button: 0 }));
    expect(s.setIsland).toHaveBeenLastCalledWith("defaut", "menu", { at: { x: 216, y: 216 }, collapsed: null });
  });

  it("dernier touché passe devant", () => {
    sized();
    const { container, at, grip } = layer();
    const h = grip("historique");
    h.dispatchEvent(new PointerEvent("pointerdown", { clientX: 10, clientY: 10, pointerId: 1, bubbles: true, button: 0 }));
    h.dispatchEvent(new PointerEvent("pointerup", { clientX: 10, clientY: 10, pointerId: 1, bubbles: true, button: 0 }));
    expect(at("historique").getAttribute("data-front")).toBe("1");
    fireEvent.keyDown(grip("outils"), { key: "ArrowRight" });
    expect(at("outils").getAttribute("data-front")).toBe("1");
    expect(container.querySelectorAll("[data-front]")).toHaveLength(1);
  });

  it("epoch recrée les îlots", () => {
    sized();
    const { at, saved, setEpoch } = layer({ saved: { outils: { at: { x: 40, y: 200 }, collapsed: null } } });
    expect([at("outils").style.left, at("outils").style.top]).toEqual(["40px", "200px"]);
    delete saved["outils"];
    setEpoch(1);
    expect(at("outils").style.top).toBe("16px");
    expect(at("outils").style.left).not.toBe("40px");
  });

  it("panneau des profils ouvert : outils figés, historique mobile", () => {
    sized();
    const { grip, s } = layer({ sheetOpen: true });
    fireEvent.keyDown(grip("outils"), { key: "ArrowRight" });
    const t = grip("outils");
    t.dispatchEvent(new PointerEvent("pointerdown", { clientX: 100, clientY: 100, pointerId: 1, bubbles: true, button: 0 }));
    t.dispatchEvent(new PointerEvent("pointermove", { clientX: 300, clientY: 300, pointerId: 1, bubbles: true, button: 0 }));
    t.dispatchEvent(new PointerEvent("pointerup", { clientX: 300, clientY: 300, pointerId: 1, bubbles: true, button: 0 }));
    expect(s.setIsland).not.toHaveBeenCalledWith("defaut", "outils", expect.anything());
    fireEvent.keyDown(grip("historique"), { key: "ArrowRight" });
    expect(s.setIsland).toHaveBeenCalledWith("defaut", "historique", expect.objectContaining({ at: { x: 32, y: 884 } }));
  });

  it("OT35 : panneau des profils ouvert : la rangée du trait reste dans la voie de la barre, jamais sous le panneau", async () => {
    sized({ outils: 300 });
    const { container } = render(() => (
      <IslandLayer
        bars={() => DEFAULT}
        render={(b) => <div data-toolbar={b.id}>{b.id === "outils" ? <div data-island-context /> : null}</div>}
        head={<div data-tabs />}
        status={<p id="etat" role="status" />}
        profileId={() => "defaut"}
        size={() => "m"}
        sheetOpen={() => true}
      />
    ));
    const bar = container.querySelector<HTMLElement>('[data-island="outils"]')!;
    const row = bar.querySelector<HTMLElement>("[data-island-context]")!;
    await Promise.resolve(); // la rangée se pose après la mesure de la barre
    const px = (v: string): number => Number.parseInt(v, 10);
    expect(bar.dataset["wrap"]).toBe("1");
    expect(px(row.style.maxInlineSize)).toBeLessThanOrEqual(px(bar.style.left) + px(bar.style.maxInlineSize) - 16);
  });

  it("OT35 : barre verticale : la rangée posée à côté d'elle n'a que la place libre de ce côté, à gauche comme à droite", async () => {
    sized({ outils: 60 });
    const band = (dock: "left" | "right"): Bar => ({ ...DEFAULT[1]!, dock }) as Bar;
    for (const dock of ["left", "right"] as const) {
      const { container, unmount } = render(() => (
        <IslandLayer
          bars={() => [band(dock)]}
          render={(b) => <div data-toolbar={b.id}><div data-island-context /></div>}
          head={<div data-tabs />}
          status={<p id="etat" role="status" />}
          profileId={() => "defaut"}
          store={{ island: () => ({ at: null, collapsed: null }), setIsland: () => true }}
          size={() => "m"}
          sheetOpen={() => false}
        />
      ));
      await Promise.resolve();
      expect(container.querySelector('[data-island="outils"]')!.getAttribute("data-orient"), dock).toBe("v");
      // Case de 1280 : bord 16, barre 60, écart 8, bord 16.
      expect(container.querySelector<HTMLElement>("[data-island-context]")!.style.maxInlineSize, dock).toBe("1180px");
      unmount();
    }
  });

  it("OT35 (S4) : barre glissée à mi-hauteur : rien n'est réservé en bas ; posée en bas, la place des avis la suit", () => {
    sized({ outils: 300 });
    const lows = (y: number): number => {
      const onLow = vi.fn();
      const { unmount } = render(() => (
        <IslandLayer
          bars={() => [DEFAULT[1]!]}
          render={(b) => <div data-toolbar={b.id} />}
          head={<div data-tabs />}
          status={<p id="etat" role="status" />}
          profileId={() => "defaut"}
          store={{ island: () => ({ at: { x: 40, y }, collapsed: null }), setIsland: () => true }}
          size={() => "m"}
          sheetOpen={() => false}
          onLow={onLow}
        />
      ));
      const last = onLow.mock.lastCall![0] as number;
      unmount();
      return last;
    };
    expect(lows(460)).toBe(0);
    expect(lows(684)).toBeGreaterThan(900 - 684);
  });

  it("libellé de poignée : coin dit remettre à sa place", () => {
    const corner = "Déplacer la barre (flèches ; Maj : grand pas ; Début : remettre à sa place)";
    expect(gripLabel("top-center")).toBe(GRIP_LABEL);
    expect(gripLabel("bottom-center")).toBe(GRIP_LABEL);
    expect(gripLabel("top-end")).toBe(corner);
    expect(gripLabel("side-start")).toBe(corner);
    expect(gripLabel("options")).toBe("Déplacer les options (flèches ; Maj : grand pas ; Début : remettre à sa place)");
    sized();
    const { grip } = layer();
    expect(grip("historique").getAttribute("aria-label")).toBe(corner);
    expect(grip("outils").getAttribute("aria-label")).toBe(GRIP_LABEL);
  });

  it("glisser près du bord gauche : aimanté à 16 (geste partagé, island-motion)", () => {
    const { island, grip, s } = setup({ saved: { at: { x: 40, y: 200 }, collapsed: null } });
    const g = grip();
    g.dispatchEvent(ptr("pointerdown", 100, 100));
    g.dispatchEvent(ptr("pointermove", 80, 100));
    expect(pos(island())).toEqual(["16px", "200px"]);
    expect(island().getAttribute("data-moved")).toBe("1");
    g.dispatchEvent(ptr("pointerup", 80, 100));
    // Aimanté au seul bord gauche : la barre de boutons devient verticale (D12), orientation écrite avec la position.
    expect(s.setIsland).toHaveBeenLastCalledWith("defaut", "outils", { at: { x: 16, y: 200 }, collapsed: null, orient: "v", side: "start" });
    expect(island().getAttribute("data-orient")).toBe("v");
  });
  it("barre rangée à la verticale hors voie latérale : hauteur bornée à la case sous elle (essai navigateur OI61)", () => {
    // Sans borne en px, `calc(100% - 32px)` du CSS tombe sur une case sans hauteur et la barre s'écrase à 8 px.
    const { island } = setup({ saved: { at: { x: 16, y: 200 }, collapsed: null, orient: "v" } });
    expect(island().getAttribute("data-orient")).toBe("v");
    expect(island().style.getPropertyValue("max-block-size")).toBe(`${MID.h - 16 - 200}px`);
  });
});

describe("OI61 : essai navigateur, hauteur réelle et Espace", () => {
  const rect = (w: number, h: number): DOMRect => ({ x: 0, y: 0, left: 0, top: 0, width: w, height: h, right: w, bottom: h, toJSON: () => ({}) }) as DOMRect;
  /** Barre de boutons de `w` × 56 : bridée par son `max-inline-size` sous `w`, elle passe sur deux rangées (108 px),
   *  comme dans le navigateur ; mesurée `max-inline-size` levée, elle rend sa taille naturelle sur une rangée. */
  const wrapping = (el: HTMLElement, w: number): DOMRect => {
    const m = el.style.getPropertyValue("max-inline-size");
    const max = m === "" || m === "none" ? Infinity : Number.parseInt(m, 10);
    return max < w ? rect(max, 108) : rect(w, 56);
  };

  /** Image suivante : la remesure (hauteur montrée) se fait à l'image, comme dans le navigateur. */
  const frame = (): Promise<void> => new Promise((r) => requestAnimationFrame(() => r()));

  it("D11 × D12 bis (discrimine) : 800 × 600, îlot déplacé passé sur deux rangées : borné avec sa hauteur réelle, bas dans la case", async () => {
    const real = Element.prototype.getBoundingClientRect;
    vi.spyOn(Element.prototype, "getBoundingClientRect").mockImplementation(function (this: Element) {
      if (this instanceof HTMLElement && this.classList.contains("rb-island")) return wrapping(this, 1000);
      return real.call(this);
    });
    const { island, setArea, s } = setup({ saved: { at: { x: 264, y: 728 }, collapsed: null } });
    setArea({ w: 800, h: 600 });
    await frame();
    await frame();
    // Largeur bornée à 800 − 32 = 768 : deux rangées, 108 px ; le bas reste dans la case (600), pas à 544 + 108 = 652.
    expect(island().style.getPropertyValue("max-inline-size")).toBe("768px");
    expect(pos(island())).toEqual(["32px", `${600 - 108}px`]);
    expect(s.setIsland).not.toHaveBeenCalled();
  });

  it("D16 (discrimine) : 820 × 1180, outils sur deux rangées dans la voie suivante : Pages se pose sous leur hauteur réelle, sans recouvrir leur poignée", async () => {
    const real = Element.prototype.getBoundingClientRect;
    vi.spyOn(Element.prototype, "getBoundingClientRect").mockImplementation(function (this: Element) {
      if (this.classList.contains("rb-islands")) return rect(820, 1180);
      if (this.classList.contains("rb-corner-menu")) return rect(56, 56);
      if (this.matches('.rb-corner[data-corner="top-start"]')) return rect(56 + 8 + 144, 56);
      if (this.matches('.rb-corner[data-corner="top-end"]')) return rect(108, 56);
      if (this.matches('.rb-island[data-island="outils"]')) return wrapping(this as HTMLElement, 940);
      if (this.matches('.rb-island[data-island="pages"]')) return rect(260, 600);
      return real.call(this);
    });
    const onTopFree = vi.fn();
    const bars = [bar("menu", "menu"), bar("outils", "tools"), bar("panneaux", "panels"), bar("pages", "pages")];
    const { container } = render(() => (
      <IslandLayer bars={() => bars} render={(b) => <div data-toolbar={b.id} />} head={<div data-tabs />} status={<p id="etat" role="status" />} profileId={() => "defaut"} size={() => "m"} sheetOpen={() => false} onTopFree={onTopFree} />
    ));
    await Promise.resolve();
    await frame();
    await frame();
    const tools = container.querySelector<HTMLElement>('[data-island="outils"]')!;
    const pages = container.querySelector<HTMLElement>('[data-island="pages"]')!;
    // Outils : voie suivante (y 80), 788 de large, deux rangées : bas à 188 ; Pages 8 px dessous, pas à 80 + 56 + 8 = 144.
    expect(pos(tools)).toEqual(["16px", "80px"]);
    expect(pos(pages)).toEqual(["16px", `${80 + 108 + 8}px`]);
    expect(onTopFree).toHaveBeenLastCalledWith(80 + 108 + 16);
  });

  it("D9 (discrimine) : Espace sur le chevron replie (au relâcher, comme un bouton natif) ; la touche ne remonte pas à la fenêtre (panoramique)", () => {
    const { collapse, island } = setup();
    const seen = vi.fn();
    window.addEventListener("keydown", seen);
    try {
      const down = new KeyboardEvent("keydown", { key: " ", bubbles: true, cancelable: true });
      collapse().dispatchEvent(down);
      expect(seen).not.toHaveBeenCalled();
      expect(down.defaultPrevented).toBe(true);
      const up = new KeyboardEvent("keyup", { key: " ", bubbles: true, cancelable: true });
      collapse().dispatchEvent(up);
      expect(island().getAttribute("data-collapsed")).toBe("1");
      // Pas de clic natif en plus : un seul basculement.
      expect(up.defaultPrevented).toBe(true);
    } finally {
      window.removeEventListener("keydown", seen);
    }
  });
  it("OI96 (discrimine) : Pages déplacée dans la moitié droite : poignée côté intérieur (data-side end) ; sa largeur change, elle garde son bord droit, gardé sur l'appareil", () => {
    let w = 240;
    const real = Element.prototype.getBoundingClientRect;
    vi.spyOn(Element.prototype, "getBoundingClientRect").mockImplementation(function (this: Element) {
      if (this.classList.contains("rb-island")) return { ...rect(w, 600), x: 0, left: 0, right: w } as DOMRect;
      return real.call(this);
    });
    const { island, s } = setup({ b: bar("pages", "pages"), anchor: "side-start", saved: { at: { x: 1000, y: 100 }, collapsed: null } });
    expect(island().style.left).toBe("1000px");
    expect(island().getAttribute("data-side")).toBe("end");
    w = 320;
    island().dispatchEvent(new Event(ISLAND_REMEASURE));
    expect(island().style.left).toBe("920px"); // bord droit 1240 gardé
    expect(s.setIsland).toHaveBeenLastCalledWith("defaut", "pages", { at: { x: 920, y: 100 }, collapsed: null });
    w = 196;
    island().dispatchEvent(new Event(ISLAND_REMEASURE));
    expect(island().style.left).toBe("1044px");
  });
  it("OI96 (discrimine, relecture B1 et M1) : une mesure ordinaire (repli, colonnes, chargement) ne décale jamais la place gardée", async () => {
    let w = 240;
    const real = Element.prototype.getBoundingClientRect;
    vi.spyOn(Element.prototype, "getBoundingClientRect").mockImplementation(function (this: Element) {
      if (this.classList.contains("rb-island")) return { ...rect(w, 600), x: 0, left: 0, right: w } as DOMRect;
      return real.call(this);
    });
    const { island, collapse, s } = setup({ b: bar("pages", "pages"), anchor: "side-start", saved: { at: { x: 1000, y: 100 }, collapsed: null } });
    w = 48;
    fireEvent.click(collapse());
    await new Promise((r) => requestAnimationFrame(r));
    await new Promise((r) => requestAnimationFrame(r));
    expect(island().style.left).toBe("1000px");
    expect(s.setIsland).toHaveBeenLastCalledWith("defaut", "pages", { at: { x: 1000, y: 100 }, collapsed: true });
  });
  it("OI96 (discrimine, relecture M1) : pendant un glisser de la poignée de largeur, le côté reste figé ; la place est écrite une fois, au lâcher", () => {
    let w = 240;
    const real = Element.prototype.getBoundingClientRect;
    vi.spyOn(Element.prototype, "getBoundingClientRect").mockImplementation(function (this: Element) {
      if (this.classList.contains("rb-island")) return { ...rect(w, 600), x: 0, left: 0, right: w } as DOMRect;
      return real.call(this);
    });
    const s = store({ at: { x: 560, y: 100 }, collapsed: null });
    const b = bar("pages", "pages");
    const r = render(() => (
      <Island bar={b} anchor="side-start" movable profileId="defaut" store={s} area={() => MID} corners={() => TOP} sheet={() => null}>
        {() => (
          <div data-toolbar="pages">
            <div class="rb-side-grip" />
          </div>
        )}
      </Island>
    ));
    const island = r.container.querySelector<HTMLElement>(".rb-island")!;
    const handle = r.container.querySelector<HTMLElement>(".rb-side-grip")!;
    expect(island.getAttribute("data-side")).toBe("end"); // centre 680 > 640
    handle.dispatchEvent(ptr("pointerdown", 560, 300));
    w = 400;
    island.dispatchEvent(new Event(ISLAND_REMEASURE));
    expect(island.style.left).toBe("400px"); // bord droit 800 gardé ; centre 600 < 640, mais le côté reste figé
    expect(island.getAttribute("data-side")).toBe("end");
    expect(s.setIsland).not.toHaveBeenCalled();
    // Relecture m2 : le lâcher d'un second doigt (autre pointeur) ne défige rien et n'écrit rien.
    island.dispatchEvent(new PointerEvent("pointerup", { clientX: 10, clientY: 10, pointerId: 2, bubbles: true }));
    expect(island.getAttribute("data-side")).toBe("end");
    expect(s.setIsland).not.toHaveBeenCalled();
    handle.dispatchEvent(ptr("pointerup", 400, 300));
    expect(s.setIsland).toHaveBeenCalledTimes(1);
    expect(s.setIsland).toHaveBeenLastCalledWith("defaut", "pages", { at: { x: 400, y: 100 }, collapsed: null });
    expect(island.getAttribute("data-side")).toBe("start");
  });
  it("OI96 : Pages à sa place de départ (gauche) : data-side start, sa largeur change, le bord gauche reste, rien d'écrit", () => {
    let w = 240;
    const real = Element.prototype.getBoundingClientRect;
    vi.spyOn(Element.prototype, "getBoundingClientRect").mockImplementation(function (this: Element) {
      if (this.classList.contains("rb-island")) return { ...rect(w, 600), x: 0, left: 0, right: w } as DOMRect;
      return real.call(this);
    });
    const { island, s } = setup({ b: bar("pages", "pages"), anchor: "side-start" });
    const left = island().style.left;
    expect(island().getAttribute("data-side")).toBe("start");
    w = 320;
    island().dispatchEvent(new Event(ISLAND_REMEASURE));
    expect(island().style.left).toBe(left);
    expect(s.setIsland).not.toHaveBeenCalled();
  });
  it("OI60 × OI61 S5 (discrimine) : Pages dépliée, sa poignée de largeur déborde de 24 px : le rectangle posé la compte (panneau d'options et îlot voisin se posent après elle)", () => {
    const real = Element.prototype.getBoundingClientRect;
    vi.spyOn(Element.prototype, "getBoundingClientRect").mockImplementation(function (this: Element) {
      if (this.classList.contains("rb-island")) return { ...rect(240, 600), x: 16, left: 16, right: 256 } as DOMRect;
      if (this.classList.contains("rb-side-grip")) return { ...rect(28, 600), x: 252, left: 252, right: 280 } as DOMRect;
      return real.call(this);
    });
    const onPlaced = vi.fn();
    const b = bar("pages", "pages");
    render(() => (
      <Island bar={b} anchor="side-start" movable profileId="defaut" store={store()} area={() => MID} corners={() => TOP} sheet={() => null} onPlaced={onPlaced}>
        {() => (
          <div data-toolbar="pages">
            <div class="rb-side-grip" />
          </div>
        )}
      </Island>
    ));
    expect(onPlaced).toHaveBeenLastCalledWith(expect.objectContaining({ w: 240 + 24 }));
  });
});
