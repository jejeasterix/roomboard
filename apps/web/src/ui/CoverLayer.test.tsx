// @vitest-environment happy-dom
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { cleanup, render } from "@solidjs/testing-library";
import { createSignal } from "solid-js";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { CoverCommand, CurtainView } from "../core/api";
import { realCore } from "../test-support/real-core";
import { createCoverHost } from "../app/cover-host";
import { CoverLayer, type CoverEngine } from "./CoverLayer";
import { placeObjectBar, type Rect } from "./island-place";

// #37 : la barre du rideau passe par `placeObjectBar` tel quel ; l'espion garde son vrai calcul.
vi.mock("./island-place", async (orig) => {
  const m = await orig<typeof import("./island-place")>();
  return { ...m, placeObjectBar: vi.fn(m.placeObjectBar) };
});

const W = 1000;
const H = 600;
const CSS = readFileSync(join(dirname(fileURLToPath(import.meta.url)), "rb.css"), "utf8");
/** Corps de la règle CSS qui commence la ligne par `sel` (sélecteur seul). */
const rule = (sel: string): string => {
  const esc = sel.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(`^${esc}\\s*\\{([^}]*)\\}`, "m").exec(CSS)?.[1] ?? "";
};

function setup(curtain: CurtainView | null, o: { obstacles?: readonly Rect[]; presenting?: boolean } = {}) {
  const doc = realCore.blank();
  const page = doc.pageIds()[0]!;
  if (curtain !== null) doc.apply({ type: "SetCurtain", page, curtain });
  const states = new Set<(s: unknown) => void>();
  let shown = page;
  const redraws = new Set<() => void>();
  let guard: ((x: number, y: number) => boolean) | null = null;
  const engine = {
    camera: () => ({ zoom: 1, tx: 0, ty: 0 }),
    onCamera: () => () => undefined,
    state: () => ({ page: shown, tool: "pen", version: doc.version() }),
    onState: (cb: (s: unknown) => void) => {
      states.add(cb);
      return () => void states.delete(cb);
    },
    writeCover: vi.fn((cmd: CoverCommand) => {
      doc.apply(cmd);
      for (const cb of states) cb(engine.state());
      return true;
    }),
    setCoverGuard: vi.fn((g: typeof guard) => {
      guard = g;
    }),
    paintMagnified: vi.fn(() => true),
    onRedraw: (cb: () => void) => {
      redraws.add(cb);
      return () => void redraws.delete(cb);
    },
  } as unknown as CoverEngine & { writeCover: ReturnType<typeof vi.fn>; setCoverGuard: ReturnType<typeof vi.fn> };
  const mount = document.createElement("main");
  const stage = document.createElement("div");
  Object.defineProperties(stage, { clientWidth: { value: W }, clientHeight: { value: H } });
  const box = () => ({ left: 0, top: 0, width: W, height: H, right: W, bottom: H, x: 0, y: 0, toJSON: () => ({}) }) as DOMRect;
  stage.getBoundingClientRect = box;
  mount.getBoundingClientRect = box;
  mount.append(stage);
  document.body.append(mount);
  const host = createCoverHost();
  const store = host.of({ engine, doc, stage });
  const obstacles = o.obstacles ?? [];
  const [current, setEngine] = createSignal<CoverEngine>(engine);
  const { unmount } = render(() => (
    <CoverLayer engine={current} doc={() => doc} stage={() => stage} mount={mount} store={() => store} presenting={() => o.presenting === true} obstacles={() => obstacles} />
  ));
  /** Page montrée changée (page tournée), puis l'état notifié comme le moteur. */
  const show = (id: string): void => {
    shown = id;
    for (const cb of states) cb(engine.state());
  };
  /** Arrivée d'une tuile ou d'une image : `engine.redraw()`. */
  const redraw = (): void => {
    for (const cb of redraws) cb();
  };
  return { doc, page, engine, mount, store, show, redraw, guard: () => guard, setEngine, dispose: unmount };
}
const handles = (m: HTMLElement) => [...m.querySelectorAll<HTMLElement>("[data-cover-handle]")];
const pointer = (type: string, x: number, y: number, id = 1) =>
  new PointerEvent(type, { clientX: x, clientY: y, pointerId: id, pointerType: "touch", bubbles: true, cancelable: true, isPrimary: id === 1, button: 0, buttons: type === "pointerup" ? 0 : 1 });
const press = (el: Element, key: string, o: KeyboardEventInit = {}): KeyboardEvent => {
  const e = new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true, ...o });
  el.dispatchEvent(e);
  return e;
};
const flush = async (): Promise<void> => {
  await Promise.resolve();
  await Promise.resolve();
};
afterEach(() => {
  cleanup();
  document.body.innerHTML = "";
  vi.mocked(placeObjectBar).mockClear();
});

describe("CoverLayer — rideau (OH13, #15, #17, #22, #25, #37)", () => {
  it("OH13 zone couverte sans appui : appui et molette passent à la page, l'écriture y est refusée par la garde du moteur (#17)", () => {
    const t = setup({ top: 300, bottom: null, left: null, right: null });
    const c = t.mount.querySelector<HTMLElement>("[data-cover-curtain]")!;
    const reached: string[] = [];
    const seen = (e: Event): void => void reached.push(`${e.type}:${e.defaultPrevented ? "pris" : "libre"}`);
    document.addEventListener("pointerdown", seen);
    document.addEventListener("wheel", seen);
    c.dispatchEvent(pointer("pointerdown", 500, 450));
    c.dispatchEvent(new WheelEvent("wheel", { clientX: 500, clientY: 450, deltaY: -120, bubbles: true, cancelable: true }));
    document.removeEventListener("pointerdown", seen);
    document.removeEventListener("wheel", seen);
    // Ni pris ni arrêtés : sous le navigateur, la zone n'est pas une cible (CSS), l'appui va à `#stage` et au routeur.
    expect(reached).toEqual(["pointerdown:libre", "wheel:libre"]);
    expect(t.engine.writeCover).not.toHaveBeenCalled();
    expect(rule(".rb-covers")).toMatch(/pointer-events:\s*none/);
    expect(rule(".rb-covers")).not.toMatch(/z-index/);
    expect(rule(".rb-cover-curtain")).toMatch(/pointer-events:\s*none/);
    for (const ctl of [".rb-cover-handle", ".rb-cover-edge", ".rb-cover-bar"]) expect(rule(ctl)).toMatch(/pointer-events:\s*auto/);
    // Le refus d'écrire passe par la garde du moteur, lue à chaque appui.
    expect(t.guard()!(500, 450)).toBe(true);
    t.dispose();
  });
  it("OH13 une seule couche pour les trois outils, ajoutée au conteneur des scènes", () => {
    const t = setup({ top: null, bottom: null, left: null, right: null });
    const roots = t.mount.querySelectorAll("[data-covers]");
    expect(roots.length).toBe(1);
    expect(roots[0]!.parentElement).toBe(t.mount);
    expect(t.mount.querySelector("[data-cover-curtain]")!.closest("[data-covers]")).toBe(roots[0]);
    t.dispose();
  });
  it("OH13 sans rideau : rien n'est montré, garde posée", () => {
    const t = setup(null);
    expect(t.mount.querySelector("[data-cover-curtain]")).toBeNull();
    expect(t.engine.setCoverGuard).toHaveBeenCalled();
    expect(t.guard()!(500, 300)).toBe(false);
    t.dispose();
  });
  it("OH13 rideau lancé : la scène entière est couverte, quatre poignées dans l'ordre du Tab", () => {
    const t = setup({ top: null, bottom: null, left: null, right: null });
    const c = t.mount.querySelector<HTMLElement>("[data-cover-curtain]")!;
    expect([c.style.left, c.style.top, c.style.width, c.style.height]).toEqual(["0px", "0px", `${W}px`, `${H}px`]);
    expect(handles(t.mount).map((h) => h.dataset["coverHandle"])).toEqual(["top", "right", "bottom", "left"]);
    expect(handles(t.mount).map((h) => h.getAttribute("aria-label"))).toEqual(["Bord du haut du rideau", "Bord droit du rideau", "Bord du bas du rideau", "Bord gauche du rideau"]);
    for (const h of handles(t.mount)) {
      expect(h.getAttribute("role")).toBe("separator");
      expect(h.getAttribute("tabindex")).toBe("0");
      expect(h.hasAttribute("data-cover-ctl")).toBe(true);
    }
    t.dispose();
  });
  it("onglet quitté puis repris : la page montrée est relue, pas celle gardée à la sortie (reste d'OS11)", () => {
    const t = setup({ top: 300, bottom: null, left: null, right: null });
    expect(t.guard()!(500, 400)).toBe(true);
    const other = { ...t.engine, onState: () => () => undefined, state: () => ({ page: "ailleurs", tool: "pen", version: 0 }) } as unknown as CoverEngine;
    t.setEngine(() => other);
    t.show("page-sans-rideau"); // la page de l'onglet quitté change pendant qu'il n'est pas écouté
    t.setEngine(() => t.engine);
    expect(t.guard()!(500, 400)).toBe(false);
    t.dispose();
  });
  it("OH13 garde : vraie dans la zone couverte, fausse dans la zone découverte (#17)", () => {
    const t = setup({ top: 300, bottom: null, left: null, right: null });
    expect(t.guard()!(500, 400)).toBe(true);
    expect(t.guard()!(500, 100)).toBe(false);
    t.dispose();
  });
  it("OH13 glisser la poignée du haut au pointeur : une seule écriture, au relâché (#8)", () => {
    const t = setup({ top: null, bottom: null, left: null, right: null });
    const top = handles(t.mount)[0]!;
    expect(top.getAttribute("draggable")).toBeNull();
    top.dispatchEvent(pointer("pointerdown", 500, 32));
    for (const y of [100, 200, 300]) top.dispatchEvent(pointer("pointermove", 500, y));
    expect(t.engine.writeCover).not.toHaveBeenCalled();
    expect(t.mount.querySelector<HTMLElement>("[data-cover-curtain]")!.style.top).toBe("300px");
    top.dispatchEvent(pointer("pointerup", 500, 300));
    expect(t.engine.writeCover).toHaveBeenCalledTimes(1);
    expect(t.doc.page(t.page)?.curtain?.top).toBe(300);
    t.dispose();
  });
  it("OH13 #25 : bande d'obstacle sur toute la largeur en haut : la poignée du haut se pose sous elle, cible >= 48 px", () => {
    const t = setup({ top: null, bottom: null, left: null, right: null }, { obstacles: [{ x: 0, y: 0, w: W, h: 120 }] });
    const top = handles(t.mount)[0]!;
    expect(Number.parseFloat(top.style.top)).toBeGreaterThanOrEqual(120 + 24);
    expect(Number.parseFloat(top.style.top)).toBeLessThan(H);
    t.dispose();
  });
  it("OH13 #25 : îlots du haut qui se touchent sans trou : la poignée descend sous eux", () => {
    const t = setup({ top: null, bottom: null, left: null, right: null }, { obstacles: [{ x: 0, y: 0, w: 500, h: 100 }, { x: 500, y: 0, w: 500, h: 100 }] });
    expect(Number.parseFloat(handles(t.mount)[0]!.style.top)).toBeGreaterThanOrEqual(124);
    t.dispose();
  });
  it("OH13 clavier : ↓ cinq fois = cinq écritures de 20 px ; ← sans effet sur le bord du haut ; Échap retire", () => {
    const t = setup({ top: 100, bottom: null, left: null, right: null });
    const top = handles(t.mount)[0]!;
    for (let i = 0; i < 5; i++) press(top, "ArrowDown");
    expect(t.doc.page(t.page)?.curtain?.top).toBe(200);
    press(top, "ArrowLeft");
    expect(t.engine.writeCover).toHaveBeenCalledTimes(5);
    press(top, "Escape");
    expect(t.doc.page(t.page)?.curtain ?? null).toBeNull();
    t.dispose();
  });
  it("OH13 bord droit focalisé : ← recule le bord droit, Maj+← de 100", () => {
    const t = setup({ top: null, bottom: null, left: null, right: 800 });
    press(handles(t.mount)[1]!, "ArrowLeft");
    expect(t.doc.page(t.page)?.curtain?.right).toBe(780);
    press(handles(t.mount)[1]!, "ArrowLeft", { shiftKey: true });
    expect(t.doc.page(t.page)?.curtain?.right).toBe(680);
    t.dispose();
  });
  it("OH13 focus demandé au lancement : la poignée du haut le reçoit (#22)", async () => {
    const t = setup({ top: null, bottom: null, left: null, right: null });
    t.store.requestFocus("curtain");
    await flush();
    expect(document.activeElement?.getAttribute("data-cover-handle")).toBe("top");
    expect(t.store.focus()).toBeNull();
    t.dispose();
  });
  it("OH13 Maj+F10 sur une poignée : la barre du rideau prend le focus", () => {
    const t = setup({ top: 100, bottom: null, left: null, right: null });
    press(handles(t.mount)[0]!, "F10", { shiftKey: true });
    expect(document.activeElement?.closest('[data-cover-bar="curtain"]')).not.toBeNull();
    t.dispose();
  });
  it("OH13 barre « Ranger le rideau » : un toucher retire le rideau", () => {
    const t = setup({ top: 100, bottom: null, left: null, right: null });
    const b = t.mount.querySelector<HTMLButtonElement>('[data-cover-bar="curtain"] button')!;
    expect(b.getAttribute("aria-label") ?? b.textContent).toContain("Ranger le rideau");
    b.click();
    expect(t.doc.page(t.page)?.curtain ?? null).toBeNull();
    t.dispose();
  });
  it("OH13 barre posée par placeObjectBar contre la poignée prise, avec les obstacles d'App (#37)", async () => {
    const obstacles: Rect[] = [{ x: 0, y: 0, w: W, h: 40 }];
    const t = setup({ top: 100, bottom: null, left: null, right: null }, { obstacles });
    await flush();
    const spy = vi.mocked(placeObjectBar);
    expect(spy).toHaveBeenCalled();
    const [frame, , area, keepOut, obs] = spy.mock.calls.at(-1)!;
    // Cadre = la poignée du haut (centre 500, 100), 48 px.
    expect(frame).toEqual({ x: 476, y: 76, w: 48, h: 48 });
    expect(area).toEqual({ w: W, h: H });
    // OI61 : la poignée est aussi une zone gardée (la barre ne la couvre jamais, même posée tout en haut). Avant : [].
    expect(keepOut).toEqual([frame]);
    expect(obs).toEqual(obstacles);
    const placed = spy.mock.results.at(-1)!.value as { left: number; top: number };
    const bar = t.mount.querySelector<HTMLElement>('[data-cover-bar="curtain"]')!;
    expect([bar.style.left, bar.style.top]).toEqual([`${placed.left}px`, `${placed.top}px`]);
    t.dispose();
  });
  it("OH13 Présenter : la poignée du bas monte au-dessus de la bande basse (#25)", () => {
    const band: Rect = { x: 0, y: H - 64, w: W, h: 64 };
    const t = setup({ top: null, bottom: null, left: null, right: null }, { obstacles: [band], presenting: true });
    const bottom = t.mount.querySelector<HTMLElement>('[data-cover-handle="bottom"]')!;
    // 8 px en dedans de la zone libre : 600 - 64 - 8 - 24.
    expect(bottom.style.top).toBe(`${H - 64 - 8 - 24}px`);
    expect(t.mount.querySelector("[data-covers]")!.getAttribute("data-presenting")).toBe("1");
    t.dispose();
  });
  it("OH13 démontage : garde retirée, racine retirée", () => {
    const t = setup(null);
    t.dispose();
    expect(t.engine.setCoverGuard).toHaveBeenLastCalledWith(null);
    expect(t.mount.querySelector("[data-covers]")).toBeNull();
  });
});

describe("CoverLayer — F1 : rideau tiré au bord de la vue, projecteur sans capture (OH13)", () => {
  const FULL: CurtainView = { top: null, bottom: null, left: null, right: null };
  const topHandle = (m: HTMLElement) => m.querySelector<HTMLElement>('[data-cover-handle="top"]');
  const covered = (m: HTMLElement) => m.querySelector<HTMLElement>("[data-cover-curtain]")!;
  it("F1 rideau glissé au-delà du bas : la poignée reste montée, une écriture bornée à la vue, garde = ce qui est peint", () => {
    const t = setup(FULL);
    const top = topHandle(t.mount)!;
    top.dispatchEvent(pointer("pointerdown", 500, 32));
    top.dispatchEvent(pointer("pointermove", 500, 400));
    top.dispatchEvent(pointer("pointermove", 500, 900));
    // Le patron `Show when={coveredRect}` démontait ici la source du geste : `pointerup` ne lui revenait plus.
    expect(topHandle(t.mount)).toBe(top);
    expect(handles(t.mount)).toHaveLength(4);
    topHandle(t.mount)!.dispatchEvent(pointer("pointerup", 500, 900));
    expect(t.engine.writeCover).toHaveBeenCalledTimes(1);
    expect(t.engine.writeCover.mock.calls[0]![0]).toMatchObject({ type: "SetCurtain", page: t.page, curtain: { top: H } });
    expect(covered(t.mount).style.height).toBe("0px");
    expect(t.guard()!(500, 300)).toBe(false);
    expect(t.guard()!(500, H - 1)).toBe(false);
    t.dispose();
  });
  it("F1 écriture refusée au relâché : `live` vidé, le rideau peint revient au document, la garde avec lui", () => {
    const t = setup(FULL);
    t.engine.writeCover.mockImplementation(() => false);
    const top = topHandle(t.mount)!;
    top.dispatchEvent(pointer("pointerdown", 500, 32));
    top.dispatchEvent(pointer("pointermove", 500, 900));
    topHandle(t.mount)!.dispatchEvent(pointer("pointerup", 500, 900));
    expect([covered(t.mount).style.top, covered(t.mount).style.height]).toEqual(["0px", `${H}px`]);
    expect(t.guard()!(500, 300)).toBe(true);
    t.dispose();
  });
  it("F1 ↓ répété sur la poignée du haut : s'arrête au bas de la vue, la poignée reste montée et garde le focus", () => {
    const t = setup(FULL);
    const top = topHandle(t.mount)!;
    top.focus();
    for (let i = 0; i < 40; i++) press(document.activeElement ?? document.body, "ArrowDown");
    expect(top.isConnected).toBe(true);
    expect(document.activeElement).toBe(top);
    expect(t.engine.writeCover.mock.calls.at(-1)![0]).toMatchObject({ curtain: { top: H } });
    t.dispose();
  });
  it("F1 capture perdue pendant le glisser : `live` vidé, rien d'écrit", () => {
    const t = setup({ top: 100, bottom: null, left: null, right: null });
    const top = topHandle(t.mount)!;
    top.dispatchEvent(pointer("pointerdown", 500, 100));
    top.dispatchEvent(pointer("pointermove", 500, 300));
    expect(covered(t.mount).style.top).toBe("300px");
    top.dispatchEvent(new PointerEvent("lostpointercapture", { pointerId: 1, bubbles: true }));
    expect(covered(t.mount).style.top).toBe("100px");
    expect(t.engine.writeCover).not.toHaveBeenCalled();
    t.dispose();
  });

  it("F1 page tournée pendant le glisser vers une page sans rideau : rien d'écrit ; au retour, le rideau du document", () => {
    const t = setup({ top: 100, bottom: null, left: null, right: null });
    const top = topHandle(t.mount)!;
    top.dispatchEvent(pointer("pointerdown", 500, 100));
    top.dispatchEvent(pointer("pointermove", 500, 300));
    t.show("ailleurs");
    top.dispatchEvent(pointer("pointermove", 500, 350));
    top.dispatchEvent(pointer("pointerup", 500, 350));
    t.show(t.page);
    expect(t.engine.writeCover).not.toHaveBeenCalled();
    expect(covered(t.mount).style.top).toBe("100px");
    t.dispose();
  });
  it("F1 page tournée pendant le glisser vers une page à rideau : l'écriture au relâché va à la page du début", () => {
    const t = setup({ top: 100, bottom: null, left: null, right: null });
    t.doc.apply({ type: "AddPage", after: t.page });
    const other = t.doc.pageIds().find((id) => id !== t.page)!;
    t.doc.apply({ type: "SetCurtain", page: other, curtain: { top: 50, bottom: null, left: null, right: null } });
    const top = topHandle(t.mount)!;
    top.dispatchEvent(pointer("pointerdown", 500, 100));
    top.dispatchEvent(pointer("pointermove", 500, 300));
    t.show(other);
    top.dispatchEvent(pointer("pointermove", 500, 320));
    top.dispatchEvent(pointer("pointerup", 500, 320));
    expect(t.engine.writeCover.mock.calls.map(([c]) => c)).toMatchObject([{ type: "SetCurtain", page: t.page, curtain: { top: 320 } }]);
    t.dispose();
  });

  const SPOT = { shape: "round", x: 300, y: 100, w: 400, h: 400, shade: 0.75 } as const;
  const withSpot = (spot: Extract<CoverCommand, { type: "SetSpotlight" }>["spotlight"] = SPOT) => {
    const t = setup(null);
    t.engine.writeCover({ type: "SetSpotlight", page: t.page, spotlight: spot });
    t.engine.writeCover.mockClear();
    return t;
  };
  const pen = (type: string, x: number, y: number) =>
    new PointerEvent(type, { clientX: x, clientY: y, pointerId: 7, pointerType: "pen", bubbles: true, cancelable: true, isPrimary: true, button: 0, buttons: type === "pointerup" ? 0 : 1 });
  const grip = (m: HTMLElement) => m.querySelector<HTMLElement>("[data-cover-spot-move]");
  /** Centre de la poignée de déplacement (px de la scène) : `left`/`top` posent son centre. */
  const gripAt = (m: HTMLElement): readonly [number, number] => [parseFloat(grip(m)!.style.left), parseFloat(grip(m)!.style.top)];

  it("F1 stylo dans la zone éclairée : l'appui n'est pas pris par la couche, il va à la page ; la garde le laisse écrire", () => {
    const t = withSpot();
    const zone = t.mount.querySelector<HTMLElement>("[data-cover-spot]")!;
    const reached: string[] = [];
    const seen = (e: Event): void => void reached.push(`${e.type}:${e.defaultPrevented ? "pris" : "libre"}`);
    document.addEventListener("pointerdown", seen);
    zone.dispatchEvent(pen("pointerdown", 500, 300));
    zone.dispatchEvent(pen("pointermove", 560, 340));
    zone.dispatchEvent(pen("pointerup", 560, 340));
    document.removeEventListener("pointerdown", seen);
    // Patron de la loupe (zone qui glisse) écarté : la zone éclairée n'est pas une commande.
    expect(reached).toEqual(["pointerdown:libre"]);
    expect(t.engine.writeCover).not.toHaveBeenCalled();
    expect(zone.classList.contains("rb-cover-ctl")).toBe(false);
    // Elle reste une commande pour les touches : en Présenter, Échap lui revient (`app/present.ts`, `[data-cover-ctl]`).
    expect(zone.closest("[data-cover-ctl]")).toBe(zone);
    expect(rule(".rb-cover-spot")).toMatch(/pointer-events:\s*none/);
    expect(t.guard()!(500, 300)).toBe(false);
    expect(t.guard()!(20, 20)).toBe(true);
    t.dispose();
  });
  it("F1 poignée de déplacement du projecteur : 48 px, au bord de la zone, glisser la déplace, une écriture au relâché", () => {
    const t = withSpot();
    expect(grip(t.mount)).not.toBeNull();
    expect(grip(t.mount)!.hasAttribute("data-cover-ctl")).toBe(true);
    expect(grip(t.mount)!.classList.contains("rb-cover-handle")).toBe(true);
    expect(rule(".rb-cover-handle")).toMatch(/inline-size:\s*48px;\s*block-size:\s*48px;\s*margin:\s*-24px 0 0 -24px/);
    const [gx, gy] = gripAt(t.mount);
    expect(Math.abs(Math.hypot(gx - 500, gy - 300) - 200)).toBeLessThan(2);
    const g = grip(t.mount)!;
    g.dispatchEvent(pointer("pointerdown", gx, gy));
    g.dispatchEvent(pointer("pointermove", gx + 50, gy + 30));
    expect(t.engine.writeCover).not.toHaveBeenCalled();
    g.dispatchEvent(pointer("pointerup", gx + 50, gy + 30));
    expect(t.engine.writeCover).toHaveBeenCalledTimes(1);
    expect(t.engine.writeCover.mock.calls[0]![0]).toMatchObject({ type: "SetSpotlight", page: t.page, spotlight: { x: 350, y: 130, w: 400, h: 400 } });
    t.dispose();
  });
  it("F1 projecteur glissé loin hors de la vue : borné, sa poignée de déplacement reste dans la vue", () => {
    const t = withSpot();
    const [gx, gy] = gripAt(t.mount);
    const g = grip(t.mount)!;
    g.dispatchEvent(pointer("pointerdown", gx, gy));
    g.dispatchEvent(pointer("pointermove", gx + 5000, gy + 5000));
    g.dispatchEvent(pointer("pointerup", gx + 5000, gy + 5000));
    const s = (t.engine.writeCover.mock.calls[0]![0] as { spotlight: { x: number; y: number; w: number; h: number } }).spotlight;
    expect(s.x + s.w / 2).toBeLessThanOrEqual(W);
    expect(s.y + s.h / 2).toBeLessThanOrEqual(H);
    const [hx, hy] = gripAt(t.mount);
    expect(hx).toBeGreaterThanOrEqual(24);
    expect(hx).toBeLessThanOrEqual(W - 24);
    expect(hy).toBeGreaterThanOrEqual(24);
    expect(hy).toBeLessThanOrEqual(H - 24);
    t.dispose();
  });
  it("F1 projecteur : page tournée pendant le glisser de taille, l'écriture au relâché va à la page du début", () => {
    const t = withSpot();
    t.doc.apply({ type: "AddPage", after: t.page });
    const other = t.doc.pageIds().find((id) => id !== t.page)!;
    t.doc.apply({ type: "SetSpotlight", page: other, spotlight: { shape: "round", x: 300, y: 100, w: 400, h: 400, shade: 0.5 } });
    const size = t.mount.querySelector<HTMLElement>("[data-cover-spot-handle]")!;
    size.dispatchEvent(pointer("pointerdown", 500 + 200 * Math.SQRT1_2, 300 + 200 * Math.SQRT1_2));
    size.dispatchEvent(pointer("pointermove", 800, 300));
    t.show(other);
    size.dispatchEvent(pointer("pointerup", 800, 300));
    expect(t.engine.writeCover.mock.calls.map(([c]) => c)).toMatchObject([{ type: "SetSpotlight", page: t.page, spotlight: { w: 600, shade: 0.75 } }]);
    t.dispose();
  });
  it("F1 valeur vivante du projecteur propre à chaque couche : un glisser dans l'une ne bouge pas l'autre", () => {
    const a = withSpot();
    const b = withSpot({ shape: "round", x: 0, y: 0, w: 200, h: 200, shade: 0.75 });
    const zoneB = b.mount.querySelector<HTMLElement>("[data-cover-spot]")!;
    expect(zoneB.style.left).toBe("0px");
    const size = a.mount.querySelector<HTMLElement>("[data-cover-spot-handle]")!;
    const [hx, hy] = [500 + 200 * Math.SQRT1_2, 300 + 200 * Math.SQRT1_2];
    size.dispatchEvent(pointer("pointerdown", hx, hy));
    size.dispatchEvent(pointer("pointermove", 800, 300));
    expect(a.mount.querySelector<HTMLElement>("[data-cover-spot]")!.style.width).toBe("600px");
    expect([zoneB.style.left, zoneB.style.width]).toEqual(["0px", "200px"]);
    size.dispatchEvent(pointer("pointerup", 800, 300));
    a.dispose();
    b.dispose();
  });
  it("F1 loupe au-dessus du rideau : poignée, ×n et Fermer viennent après le rideau (#15), le disque avant lui (#16)", () => {
    const t = setup(FULL);
    t.store.setLoupe({ x: 500, y: 300, r: 120, zoom: 2 });
    const curtain = t.mount.querySelector("[data-cover-curtain]")!;
    const after = (sel: string): boolean => (curtain.compareDocumentPosition(t.mount.querySelector(sel)!) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0;
    expect(["[data-cover-loupe-handle]", "[data-cover-loupe-zoom]", "[data-cover-loupe-close]"].map(after)).toEqual([true, true, true]);
    expect(after("[data-cover-loupe]")).toBe(false);
    t.dispose();
  });
  it("F1 loupe : une tuile arrivée (redessin du moteur) la repeint, un seul rAF pour plusieurs arrivées", () => {
    const frames: FrameRequestCallback[] = [];
    const raf = vi.spyOn(window, "requestAnimationFrame").mockImplementation((cb) => frames.push(cb));
    const caf = vi.spyOn(window, "cancelAnimationFrame").mockImplementation(() => undefined);
    const ctx = { clearRect: vi.fn(), imageSmoothingQuality: "low" };
    const gc = vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(ctx as unknown as CanvasRenderingContext2D);
    const run = (): void => {
      for (const f of frames.splice(0)) f(0);
    };
    const t = setup(null);
    t.store.setLoupe({ x: 500, y: 300, r: 120, zoom: 2 });
    run();
    const paint = (t.engine as unknown as { paintMagnified: ReturnType<typeof vi.fn> }).paintMagnified;
    const before = paint.mock.calls.length;
    expect(before).toBeGreaterThan(0);
    t.redraw();
    t.redraw();
    expect(frames).toHaveLength(1);
    run();
    expect(paint).toHaveBeenCalledTimes(before + 1);
    t.dispose();
    for (const s of [raf, caf, gc]) s.mockRestore();
  });
  it("F1 Présenter : seules les commandes montent au-dessus du balayage ; le disque de la loupe reste sous le rideau (#16)", () => {
    const t = setup(FULL, { presenting: true });
    t.store.setLoupe({ x: 500, y: 300, r: 120, zoom: 2 });
    const disc = t.mount.querySelector<HTMLElement>("[data-cover-loupe]")!;
    expect(rule('.rb-layout[data-mode="present"] .rb-cover-ctl')).toMatch(/z-index:\s*33/);
    // Le disque n'est pas de la classe qui monte ; il garde son z-index sous le rideau, mais prend toujours ses appuis.
    expect(disc.classList.contains("rb-cover-ctl")).toBe(false);
    expect(rule(".rb-cover-loupe")).toMatch(/z-index:\s*1;/);
    expect(rule(".rb-cover-loupe")).toMatch(/pointer-events:\s*auto/);
    expect(disc.hasAttribute("data-cover-ctl")).toBe(true);
    for (const sel of ["[data-cover-loupe-handle]", ".rb-cover-loupe-close", "[data-cover-handle]", '[data-cover-bar="curtain"]'])
      expect(t.mount.querySelector(sel)!.classList.contains("rb-cover-ctl")).toBe(true);
    t.dispose();
  });
});


describe("couche des caches : lectures par état émis (C8 S6)", () => {
  it("40 états émis sans page ni version nouvelles : la couche ne recalcule jamais l'état du moteur ni ne relit la vue", () => {
    const t = setup({ top: 0.5, bottom: null, left: null, right: null });
    const state = vi.spyOn(t.engine, "state");
    const page = vi.spyOn(t.doc, "page");
    for (let k = 0; k < 40; k++) t.show(t.page);
    // Les 40 appels sont ceux du banc (`show` notifie `engine.state()`, comme le moteur) : la couche n'en ajoute aucun.
    expect(state).toHaveBeenCalledTimes(40);
    expect(page).not.toHaveBeenCalled();
    expect(t.guard()?.(500, 100)).toBe(true);
    expect(page).not.toHaveBeenCalled();
    t.dispose();
  });
});
