// @vitest-environment happy-dom
import { createRoot, createSignal } from "solid-js";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { IslandState } from "../device-settings";
import { createIslandMotion, type IslandMotion } from "./island-motion";
import { placeIsland, type Box, type Point } from "./island-place";

/**
 * OI61 DA-2 : le seul geste des îlots (glisser, clavier, repli, écriture, aimantation, orientation). Magasin factice qui
 * compte les écritures ; poignée factice qui relaie pointeur et clavier au geste.
 */
const AREA: Box = { w: 1280, h: 800 };
const SIZE: Box = { w: 200, h: 48 };
/** Place de départ (îlot centré, voie du haut). */
const START: Point = { x: 540, y: 16 };
const NONE: IslandState = { at: null, collapsed: null };

const disposers: (() => void)[] = [];
afterEach(() => {
  for (const d of disposers.splice(0)) d();
  document.body.innerHTML = "";
  vi.restoreAllMocks();
});

const ptr = (type: string, x: number, y: number): PointerEvent => new PointerEvent(type, { clientX: x, clientY: y, pointerId: 1, bubbles: true, button: 0 });
const key = (k: string, shiftKey = false): KeyboardEvent => new KeyboardEvent("keydown", { key: k, shiftKey, bubbles: true, cancelable: true });

function setup(o: { saved?: IslandState; reorients?: boolean; locked?: () => boolean; onDone?: () => void; id?: string } = {}) {
  const writes: IslandState[] = [];
  const store = {
    island: vi.fn(() => o.saved ?? NONE),
    setIsland: vi.fn((_p: string, _id: string, v: IslandState) => {
      writes.push(v);
      return true;
    }),
  };
  const [area, setArea] = createSignal<Box>(AREA);
  const [size] = createSignal<Box>(SIZE);
  const place = (p: Point): Point => placeIsland("top-center", size(), area(), p, { start: 0, end: 0, band: 0 });
  const m = createRoot((dispose): IslandMotion => {
    disposers.push(dispose);
    const motion: IslandMotion = createIslandMotion({
      store,
      profileId: "defaut",
      id: o.id ?? "outils",
      start: { collapsed: false, orient: "h" },
      shown: () => {
        const a = motion.drag() ?? motion.at();
        return a === null ? START : place(a);
      },
      place,
      area,
      size,
      ...(o.locked !== undefined ? { locked: o.locked } : {}),
      ...(o.reorients !== undefined ? { reorients: o.reorients } : {}),
      ...(o.onDone !== undefined ? { onDone: o.onDone } : {}),
    });
    return motion;
  });
  const grip = document.createElement("button");
  grip.setPointerCapture = vi.fn();
  grip.releasePointerCapture = vi.fn();
  grip.addEventListener("pointerdown", (e) => m.onGripDown(e));
  grip.addEventListener("keydown", (e) => m.onGripKey(e));
  document.body.append(grip);
  /** Glisser de (100, 100) à (x, y), lâché ou non. */
  const drag = (x: number, y: number, up = true): void => {
    grip.dispatchEvent(ptr("pointerdown", 100, 100));
    grip.dispatchEvent(ptr("pointermove", x, y));
    if (up) grip.dispatchEvent(ptr("pointerup", x, y));
  };
  return { m, store, writes, setArea, grip, drag, place };
}

describe("island-motion (OI61 DA-2)", () => {
  it("glisser puis lâcher écrit la position aimantée", () => {
    const { m, writes, drag } = setup({ saved: { at: { x: 100, y: 300 }, collapsed: null } });
    // Bord gauche amené à 30 : à 14 px de la ligne de marge (16), il s'y colle (D10) ; y libre.
    drag(30, 100, false);
    expect(m.drag()).toEqual({ x: 16, y: 300 });
    expect(writes).toHaveLength(0);
    drag(30, 100);
    expect(writes).toHaveLength(1);
    expect(writes[0]!.at).toEqual({ x: 16, y: 300 });
    expect(m.at()).toEqual({ x: 16, y: 300 });
    expect(m.drag()).toBeNull();
  });

  it("Échap pendant le glisser rend la place de départ sans écrire", () => {
    const a = setup({ saved: { at: { x: 100, y: 300 }, collapsed: null } });
    a.drag(160, 160, false);
    expect(a.m.drag()).not.toBeNull();
    document.dispatchEvent(key("Escape"));
    expect(a.m.drag()).toBeNull();
    expect(a.m.at()).toEqual({ x: 100, y: 300 });
    expect(a.store.setIsland).not.toHaveBeenCalled();
    // Même chose avec pointercancel (S2).
    const b = setup({ saved: { at: { x: 100, y: 300 }, collapsed: null } });
    b.drag(160, 160, false);
    b.grip.dispatchEvent(ptr("pointercancel", 160, 160));
    expect(b.m.drag()).toBeNull();
    expect(b.m.at()).toEqual({ x: 100, y: 300 });
    expect(b.store.setIsland).not.toHaveBeenCalled();
  });

  it("lâcher au bord gauche seul rend vertical", () => {
    const v = setup({ saved: { at: { x: 100, y: 300 }, collapsed: null }, reorients: true });
    v.drag(30, 100);
    expect(v.m.orient()).toBe("v");
    expect(v.writes.at(-1)).toEqual({ at: { x: 16, y: 300 }, collapsed: null, orient: "v", side: "start" });
    // OT85 : le bord est gardé, relu, et oublié dès que la barre est déplacée au clavier ou remise à sa place.
    expect(v.m.side()).toBe("start");
    const again = setup({ saved: { at: { x: 1204, y: 300 }, collapsed: null, orient: "v", side: "end" }, reorients: true });
    expect(again.m.side()).toBe("end");
    again.m.home();
    expect([again.m.side(), "side" in again.writes.at(-1)!]).toEqual([null, false]);
    const keyed = setup({ saved: { at: { x: 1204, y: 300 }, collapsed: null, orient: "v", side: "end" }, reorients: true });
    keyed.m.onGripKey(key("ArrowDown"));
    expect(keyed.m.side()).toBe("end");
    keyed.m.onGripKey(key("ArrowLeft"));
    expect(keyed.m.side()).toBeNull();
    // Gardé avant OT85 : contre la marge gauche, debout.
    expect(setup({ saved: { at: { x: 16, y: 300 }, collapsed: null, orient: "v" }, reorients: true }).m.side()).toBe("start");
    expect(setup({ saved: { at: { x: 40, y: 300 }, collapsed: null, orient: "v" }, reorients: true }).m.side()).toBeNull();
    // Sans réorientation (Pages, menu, options) : l'orientation reste, rien n'est écrit pour elle.
    const h = setup({ saved: { at: { x: 100, y: 300 }, collapsed: null }, reorients: false });
    h.drag(30, 100);
    expect(h.m.orient()).toBe("h");
    expect(h.writes.at(-1)).toEqual({ at: { x: 16, y: 300 }, collapsed: null });
    // Dans un coin (deux axes aimantés) : garde la sienne (D12).
    const c = setup({ saved: { at: { x: 100, y: 300 }, collapsed: null }, reorients: true });
    c.drag(30, 100 - 300 + 30);
    expect(c.m.at()).toEqual({ x: 16, y: 16 });
    expect(c.m.orient()).toBe("h");
  });

  it("flèche gauche ×3 : −48 ; Maj+bas : +64 ; Début : place de départ", () => {
    const { m, grip, writes } = setup({ saved: { at: { x: 400, y: 300 }, collapsed: null } });
    for (let i = 0; i < 3; i++) grip.dispatchEvent(key("ArrowLeft"));
    expect(m.at()).toEqual({ x: 352, y: 300 });
    grip.dispatchEvent(key("ArrowDown", true));
    expect(m.at()).toEqual({ x: 352, y: 364 });
    expect(writes.at(-1)).toEqual({ at: { x: 352, y: 364 }, collapsed: null });
    grip.dispatchEvent(key("Home"));
    expect(m.at()).toBeNull();
    expect(writes.at(-1)).toEqual({ at: null, collapsed: null });
  });

  it("clavier : pas exact, jamais aimanté, borné à la case", () => {
    const { m, grip } = setup({ saved: { at: { x: 48, y: 300 }, collapsed: null } });
    grip.dispatchEvent(key("ArrowLeft"));
    // Aimanté, il irait à 16 ; le clavier rend 32 (D10).
    expect(m.at()).toEqual({ x: 32, y: 300 });
    grip.dispatchEvent(key("ArrowLeft", true));
    expect(m.at()!.x).toBeGreaterThanOrEqual(0);
  });

  it("Entrée appelle onDone et garde la position", () => {
    const onDone = vi.fn();
    const { m, grip, writes } = setup({ saved: { at: { x: 400, y: 300 }, collapsed: null }, onDone });
    const enter = key("Enter");
    grip.dispatchEvent(enter);
    expect(onDone).toHaveBeenCalledTimes(1);
    expect(enter.defaultPrevented).toBe(true);
    grip.dispatchEvent(key("Escape"));
    expect(onDone).toHaveBeenCalledTimes(2);
    expect(m.at()).toEqual({ x: 400, y: 300 });
    expect(writes).toHaveLength(0);
  });

  it("locked bloque le glisser et le clavier", () => {
    const { m, grip, drag, store } = setup({ saved: { at: { x: 400, y: 300 }, collapsed: null }, locked: () => true });
    drag(300, 300, false);
    expect(m.drag()).toBeNull();
    grip.dispatchEvent(ptr("pointerup", 300, 300));
    grip.dispatchEvent(key("ArrowLeft"));
    grip.dispatchEvent(key("Home"));
    m.home();
    expect(m.at()).toEqual({ x: 400, y: 300 });
    expect(store.setIsland).not.toHaveBeenCalled();
    expect(m.front()).toBe(false);
  });

  it("redimensionner reborne sans réécrire", () => {
    const { m, setArea, store, place } = setup({ saved: { at: { x: 1000, y: 600 }, collapsed: null } });
    setArea({ w: 800, h: 600 });
    const p = place(m.at()!);
    expect(p.x + SIZE.w).toBeLessThanOrEqual(800);
    expect(p.y + SIZE.h).toBeLessThanOrEqual(600);
    expect(m.at()).toEqual({ x: 1000, y: 600 });
    setArea(AREA);
    expect(place(m.at()!)).toEqual({ x: 1000, y: 600 });
    expect(store.setIsland).not.toHaveBeenCalled();
  });

  it("dernier touché passe devant, jamais écrit", () => {
    const a = setup({ id: "outils" });
    const b = setup({ id: "historique" });
    a.grip.dispatchEvent(ptr("pointerdown", 100, 100));
    a.grip.dispatchEvent(ptr("pointerup", 100, 100));
    expect([a.m.front(), b.m.front()]).toEqual([true, false]);
    b.grip.dispatchEvent(key("ArrowRight"));
    expect([a.m.front(), b.m.front()]).toEqual([false, true]);
    for (const w of [...a.writes, ...b.writes]) expect(Object.keys(w).sort()).toEqual(["at", "collapsed"]);
  });

  it("repli : toggle et expand écrivent le repli ; orientation gardée relue et réécrite", () => {
    const { m, writes } = setup({ saved: { at: { x: 400, y: 300 }, collapsed: null, orient: "v" } });
    expect(m.orient()).toBe("v");
    expect(m.collapsed()).toBe(false);
    m.toggle();
    expect(m.collapsed()).toBe(true);
    expect(writes.at(-1)).toEqual({ at: { x: 400, y: 300 }, collapsed: true, orient: "v" });
    m.expand();
    expect(m.collapsed()).toBe(false);
    m.expand();
    expect(writes).toHaveLength(2);
  });
});

describe("OI61 D10 × D12 : bascule au lâcher, re-aimantée avec la nouvelle taille", () => {
  /** Barre de boutons de 56 × 136 debout, 136 × 56 couchée : sa taille suit son orientation, comme la mesure d'`Island`. */
  const V: Box = { w: 56, h: 136 };
  const H: Box = { w: 136, h: 56 };
  function turning(saved: IslandState, startOrient: "h" | "v") {
    const writes: IslandState[] = [];
    const store = {
      island: vi.fn(() => saved),
      setIsland: vi.fn((_p: string, _id: string, v: IslandState) => {
        writes.push(v);
        return true;
      }),
    };
    const [area] = createSignal<Box>(AREA);
    const m = createRoot((dispose): IslandMotion => {
      disposers.push(dispose);
      const size = (): Box => (motion.orient() === "v" ? V : H);
      const place = (p: Point): Point => placeIsland("side-end", size(), area(), p, { start: 0, end: 0, band: 0 });
      const motion: IslandMotion = createIslandMotion({
        store,
        profileId: "defaut",
        id: "panneaux",
        start: { collapsed: false, orient: startOrient },
        shown: () => {
          const a = motion.drag() ?? motion.at();
          return a === null ? { x: 600, y: 300 } : place(a);
        },
        place,
        area,
        size,
        reorients: true,
      });
      return motion;
    });
    const grip = document.createElement("button");
    document.body.append(grip);
    grip.addEventListener("pointerdown", (e) => m.onGripDown(e));
    const dragBy = (dx: number, dy: number): void => {
      grip.dispatchEvent(ptr("pointerdown", 100, 100));
      for (let i = 1; i <= 4; i++) grip.dispatchEvent(ptr("pointermove", 100 + (dx * i) / 4, 100 + (dy * i) / 4));
      grip.dispatchEvent(ptr("pointerup", 100 + dx, 100 + dy));
    };
    return { m, writes, dragBy };
  }

  it("debout lâchée au bord bas : couchée, bas à 800 − 16 (pas à la hauteur debout)", () => {
    const t = turning({ at: { x: 600, y: 300 }, collapsed: null, orient: "v" }, "v");
    // Bas de la barre debout à 6 px sous la ligne de marge : aimantée au bord bas, donc couchée (D12).
    t.dragBy(0, AREA.h - EDGE_PX + 6 - (300 + V.h));
    expect(t.m.orient()).toBe("h");
    expect(t.m.at()).toEqual({ x: 600, y: AREA.h - EDGE_PX - H.h });
    expect(t.writes.at(-1)).toMatchObject({ at: { x: 600, y: AREA.h - EDGE_PX - H.h }, orient: "h" });
  });

  it("couchée lâchée au bord droit : debout, bord droit à 1280 − 16 (pas à la largeur couchée)", () => {
    const t = turning({ at: { x: 600, y: 300 }, collapsed: null, orient: "h" }, "h");
    t.dragBy(AREA.w - EDGE_PX + 6 - (600 + H.w), 0);
    expect(t.m.orient()).toBe("v");
    expect(t.m.at()).toEqual({ x: AREA.w - EDGE_PX - V.w, y: 300 });
    expect(t.writes.at(-1)).toMatchObject({ at: { x: AREA.w - EDGE_PX - V.w, y: 300 }, orient: "v" });
  });
});
const EDGE_PX = 16;

describe("OI61 D4 : Début rend la place de départ, orientation comprise", () => {
  it("(discrimine) barre couchée à la verticale, puis Début (double appui) : orientation de départ, rien d'écrit pour elle", () => {
    const v = setup({ saved: { at: { x: 400, y: 300 }, collapsed: null, orient: "v" }, reorients: true });
    expect(v.m.orient()).toBe("v");
    v.m.home();
    expect(v.m.at()).toBeNull();
    expect(v.m.orient()).toBe("h");
    expect(v.writes.at(-1)).toEqual({ at: null, collapsed: null });
  });

  it("(discrimine) touche Début sur la poignée : place et orientation de départ ; le repli gardé reste", () => {
    const v = setup({ saved: { at: { x: 400, y: 300 }, collapsed: true, orient: "v" }, reorients: true });
    v.m.onGripKey(new KeyboardEvent("keydown", { key: "Home", cancelable: true }));
    expect(v.m.at()).toBeNull();
    expect(v.m.orient()).toBe("h");
    expect(v.m.collapsed()).toBe(true);
    expect(v.writes.at(-1)).toEqual({ at: null, collapsed: true });
  });
});
