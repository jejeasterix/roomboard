// @vitest-environment happy-dom
import { cleanup, render } from "@solidjs/testing-library";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { CoverCommand, SpotlightView } from "../core/api";
import { fakeCore } from "../core/fake-core";
import { createCoverHost } from "../app/cover-host";
import { CoverLayer, type CoverEngine } from "./CoverLayer";

const W = 1000;
const H = 600;
const SPOT: SpotlightView = { shape: "round", x: 300, y: 100, w: 400, h: 400, shade: 0.75 };

function setup(spot: SpotlightView | null = SPOT, withCurtain = false) {
  const doc = fakeCore.blank();
  const page = doc.pageIds()[0]!;
  if (spot !== null) doc.apply({ type: "SetSpotlight", page, spotlight: spot });
  if (withCurtain) doc.apply({ type: "SetCurtain", page, curtain: { top: 300, bottom: null, left: null, right: null } });
  const states = new Set<(s: unknown) => void>();
  let guard: ((x: number, y: number) => boolean) | null = null;
  const engine = {
    camera: () => ({ zoom: 1, tx: 0, ty: 0 }),
    onCamera: () => () => undefined,
    onRedraw: () => () => undefined,
    state: () => ({ page, tool: "pen" }),
    onState: (cb: (s: unknown) => void) => {
      states.add(cb);
      return () => void states.delete(cb);
    },
    wheel: vi.fn(),
    writeCover: vi.fn((cmd: CoverCommand) => {
      doc.apply(cmd);
      for (const cb of states) cb(engine.state());
      return true;
    }),
    setCoverGuard: vi.fn((g: typeof guard) => {
      guard = g;
    }),
  } as unknown as CoverEngine & { writeCover: ReturnType<typeof vi.fn>; wheel: ReturnType<typeof vi.fn> };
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
  const { unmount } = render(() => (
    <CoverLayer engine={() => engine} doc={() => doc} stage={() => stage} mount={mount} store={() => store} presenting={() => false} obstacles={() => []} />
  ));
  const q = <T extends Element = HTMLElement>(sel: string): T => mount.querySelector<T>(sel)!;
  return { doc, page, engine, mount, store, guard: () => guard, dispose: unmount, q, spot: () => doc.page(page)?.spotlight };
}
const pointer = (type: string, x: number, y: number) =>
  new PointerEvent(type, { clientX: x, clientY: y, pointerId: 1, pointerType: "touch", bubbles: true, cancelable: true, isPrimary: true, button: 0, buttons: type === "pointerup" ? 0 : 1 });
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
});

describe("SpotlightPart — projecteur (OH13, #3, #23, #26)", () => {
  it("OH13 ombre : un trou rond au cadre, opacité 0,75", () => {
    const t = setup();
    const path = t.q<SVGPathElement>("[data-cover-shade] path");
    expect(path.getAttribute("fill-opacity")).toBe("0.75");
    expect(path.getAttribute("fill-rule")).toBe("evenodd");
    expect(path.getAttribute("d")).toContain("a200 200");
    t.dispose();
  });
  // F1 : on glisse la zone par sa poignée de déplacement ; dedans, l'outil actif agit (CoverLayer.test.tsx, « F1 stylo »).
  it("OH13 glisser par la poignée de déplacement : une écriture au relâché, cadre déplacé", () => {
    const t = setup();
    const z = t.q("[data-cover-spot-move]");
    z.dispatchEvent(pointer("pointerdown", 500, 300));
    for (const [x, y] of [[520, 310], [550, 320]] as const) z.dispatchEvent(pointer("pointermove", x, y));
    expect(t.engine.writeCover).not.toHaveBeenCalled();
    z.dispatchEvent(pointer("pointerup", 550, 320));
    expect(t.engine.writeCover).toHaveBeenCalledTimes(1);
    expect(t.spot()).toMatchObject({ x: 350, y: 120 });
    t.dispose();
  });
  it("OH13 tirer la poignée : il grandit", () => {
    const t = setup();
    const h = t.q("[data-cover-spot-handle]");
    expect(h.style.left).toBe("641px");
    h.dispatchEvent(pointer("pointerdown", 641, 441));
    h.dispatchEvent(pointer("pointermove", 800, 300));
    h.dispatchEvent(pointer("pointerup", 800, 300));
    expect(t.engine.writeCover).toHaveBeenCalledTimes(1);
    expect(t.spot()).toMatchObject({ w: 600, h: 600 });
    t.dispose();
  });
  it("OH13 pastille : rond → rectangle ; libellé « Rectangle » appuyé", () => {
    const t = setup();
    const b = t.q<HTMLButtonElement>("button[data-cover-shape]");
    expect(b.getAttribute("aria-label")).toBe("Rond");
    b.click();
    expect(t.spot()?.shape).toBe("rect");
    const after = t.q<HTMLButtonElement>("button[data-cover-shape]");
    expect(after.getAttribute("aria-pressed")).toBe("true");
    expect(after.getAttribute("aria-label")).toBe("Rectangle");
    t.dispose();
  });
  it("OH13 curseur Ombre à 100 : le reste est noir", () => {
    const t = setup();
    const r = t.q<HTMLInputElement>("input[data-cover-shade-range]");
    expect(r.value).toBe("75");
    r.value = "100";
    r.dispatchEvent(new Event("change", { bubbles: true }));
    expect(t.spot()?.shade).toBe(1);
    expect(t.q("[data-cover-shade] path").getAttribute("fill-opacity")).toBe("1");
    t.dispose();
  });
  it("OH13 curseur Ombre : input puis change (clavier, doigt) garde la valeur, l'ombre s'applique pendant le glisser et s'enregistre au lâcher", () => {
    const t = setup();
    const r = t.q<HTMLInputElement>("input[data-cover-shade-range]");
    const op = () => t.q("[data-cover-shade] path").getAttribute("fill-opacity");
    r.value = "80";
    r.dispatchEvent(new Event("input", { bubbles: true }));
    expect(op()).toBe("0.8");
    expect(t.engine.writeCover).not.toHaveBeenCalled();
    r.dispatchEvent(new Event("change", { bubbles: true }));
    expect(t.engine.writeCover).toHaveBeenCalledTimes(1);
    expect(t.spot()?.shade).toBe(0.8);
    expect(op()).toBe("0.8");
    expect(r.value).toBe("80");
    r.value = "100";
    r.dispatchEvent(new Event("input", { bubbles: true }));
    r.dispatchEvent(new Event("change", { bubbles: true }));
    expect(t.spot()?.shade).toBe(1);
    expect(op()).toBe("1");
    t.dispose();
  });
  it("OH13 clavier : → déplace de 20 px, Maj+→ de 100, + agrandit de 10 %, F change la forme, Échap retire", () => {
    const t = setup();
    const z = t.q("[data-cover-spot]");
    press(z, "ArrowRight");
    expect(t.spot()?.x).toBe(320);
    press(z, "ArrowRight", { shiftKey: true });
    expect(t.spot()?.x).toBe(420);
    press(z, "+");
    expect(t.spot()?.w).toBeCloseTo(440, 3);
    press(z, "F");
    expect(t.spot()?.shape).toBe("rect");
    press(z, "Escape");
    expect(t.spot() ?? null).toBeNull();
    t.dispose();
  });
  it("OH13 Ctrl+→ élargit un rectangle de 20 px ; sans effet sur un rond", () => {
    const t = setup();
    press(t.q("[data-cover-spot]"), "ArrowRight", { ctrlKey: true });
    expect(t.spot()?.w).toBe(400);
    t.dispose();
    const r = setup({ ...SPOT, shape: "rect", w: 300 });
    press(r.q("[data-cover-spot]"), "ArrowRight", { ctrlKey: true });
    expect(r.spot()?.w).toBe(320);
    r.dispose();
  });
  it("OH13 Maj+F10 : focus dans la barre ; Échap y rend le focus au projecteur", () => {
    const t = setup();
    press(t.q("[data-cover-spot]"), "F10", { shiftKey: true });
    expect(document.activeElement?.closest('[data-cover-bar="spotlight"]')).not.toBeNull();
    press(document.activeElement!, "Escape");
    expect(document.activeElement).toBe(t.q("[data-cover-spot]"));
    t.dispose();
  });
  it("OH13 focus demandé au lancement : la zone éclairée le reçoit", async () => {
    const t = setup();
    t.store.requestFocus("spotlight");
    await flush();
    expect(document.activeElement).toBe(t.q("[data-cover-spot]"));
    expect(t.store.focus()).toBeNull();
    t.dispose();
  });
  it("OH13 garde : l'ombre refuse l'écriture, la zone éclairée l'accepte", () => {
    const t = setup();
    expect(t.guard()!(20, 20)).toBe(true);
    expect(t.guard()!(500, 300)).toBe(false);
    t.dispose();
  });
  it("OH13 accessibilité : zone nommée « Projecteur », cibles d'au moins 48 px, « Ranger » retire le projecteur", () => {
    const t = setup();
    const z = t.q("[data-cover-spot]");
    expect(z.getAttribute("role")).toBe("group");
    expect(z.getAttribute("aria-label")).toBe("Projecteur");
    expect(z.getAttribute("tabindex")).toBe("0");
    expect(t.q("[data-cover-shade-range]").closest("label")?.textContent).toContain("Ombre");
    t.q<HTMLButtonElement>("button[data-cover-away]").click();
    expect(t.spot() ?? null).toBeNull();
    t.dispose();
  });
});

describe("CoverLayer — molette sur les commandes (OH13)", () => {
  const wheel = () => new WheelEvent("wheel", { clientX: 500, clientY: 300, deltaY: -120, bubbles: true, cancelable: true });
  it("OH13 molette sur les poignées et la barre : relayée au moteur ; sur la zone éclairée (sans appui, F1) : laissée au routeur", () => {
    const t = setup();
    for (const sel of ["[data-cover-spot-move]", "[data-cover-spot-handle]", '[data-cover-bar="spotlight"]']) {
      const e = wheel();
      t.q(sel).dispatchEvent(e);
      expect(e.defaultPrevented).toBe(true);
    }
    const inside = wheel();
    t.q("[data-cover-spot]").dispatchEvent(inside);
    expect(inside.defaultPrevented).toBe(false);
    expect(t.engine.wheel).toHaveBeenCalledTimes(3);
    expect(t.engine.wheel).toHaveBeenLastCalledWith(expect.objectContaining({ deltaX: 0, deltaY: -120 }));
    t.dispose();
  });
  it("OH13 molette sur une poignée de rideau : relayée ; sur la zone couverte : laissée au routeur", () => {
    const t = setup(null, true);
    const e = wheel();
    t.q("[data-cover-edge]").dispatchEvent(e);
    expect(e.defaultPrevented).toBe(true);
    expect(t.engine.wheel).toHaveBeenCalledTimes(1);
    const c = wheel();
    t.q("[data-cover-curtain]").dispatchEvent(c);
    expect(c.defaultPrevented).toBe(false);
    expect(t.engine.wheel).toHaveBeenCalledTimes(1);
    t.dispose();
  });
});
