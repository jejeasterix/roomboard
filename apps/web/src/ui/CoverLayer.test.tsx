// @vitest-environment happy-dom
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { cleanup, render } from "@solidjs/testing-library";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { CoverCommand, CurtainView } from "../core/api";
import { fakeCore } from "../core/fake-core";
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
  const doc = fakeCore.blank();
  const page = doc.pageIds()[0]!;
  if (curtain !== null) doc.apply({ type: "SetCurtain", page, curtain });
  const states = new Set<(s: unknown) => void>();
  let guard: ((x: number, y: number) => boolean) | null = null;
  const engine = {
    camera: () => ({ zoom: 1, tx: 0, ty: 0 }),
    onCamera: () => () => undefined,
    state: () => ({ page, tool: "pen" }),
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
  const { unmount } = render(() => (
    <CoverLayer engine={() => engine} doc={() => doc} stage={() => stage} mount={mount} store={() => store} presenting={() => o.presenting === true} obstacles={() => obstacles} />
  ));
  return { doc, page, engine, mount, store, guard: () => guard, dispose: unmount };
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
    expect(keepOut).toEqual([]);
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
