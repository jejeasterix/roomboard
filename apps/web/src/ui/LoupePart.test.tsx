// @vitest-environment happy-dom
import { cleanup, render } from "@solidjs/testing-library";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { CoverCommand } from "../core/api";
import { realCore } from "../test-support/real-core";
import { createCoverHost } from "../app/cover-host";
import { CoverLayer, type CoverEngine } from "./CoverLayer";
import { paintLoupe } from "./LoupePart";

const W = 1000;
const H = 600;

function setup(withCurtain = false) {
  const doc = realCore.blank();
  const page = doc.pageIds()[0]!;
  if (withCurtain) doc.apply({ type: "SetCurtain", page, curtain: { top: 300, bottom: null, left: null, right: null } });
  const engine = {
    camera: () => ({ zoom: 1, tx: 0, ty: 0 }),
    onCamera: () => () => undefined,
    onRedraw: () => () => undefined,
    state: () => ({ page, tool: "pen", version: doc.version() }),
    onState: () => () => undefined,
    wheel: vi.fn(),
    paintMagnified: vi.fn(() => true),
    writeCover: vi.fn((cmd: CoverCommand) => doc.apply(cmd) !== undefined),
    setCoverGuard: vi.fn(),
  } as unknown as CoverEngine & { writeCover: ReturnType<typeof vi.fn> };
  const mount = document.createElement("main");
  const stage = document.createElement("div");
  Object.defineProperties(stage, { clientWidth: { value: W }, clientHeight: { value: H } });
  const box = () => ({ left: 0, top: 0, width: W, height: H, right: W, bottom: H, x: 0, y: 0, toJSON: () => ({}) }) as DOMRect;
  stage.getBoundingClientRect = box;
  mount.getBoundingClientRect = box;
  mount.append(stage);
  document.body.append(mount);
  const store = createCoverHost().of({ engine, doc, stage });
  const { unmount } = render(() => (
    <CoverLayer engine={() => engine} doc={() => doc} stage={() => stage} mount={mount} store={() => store} presenting={() => false} obstacles={() => []} />
  ));
  const q = <T extends Element = HTMLElement>(sel: string): T => mount.querySelector<T>(sel)!;
  return { engine, store, q, mount, dispose: unmount };
}
const LOUPE = { x: 500, y: 300, r: 120, zoom: 2 } as const;
const pointer = (type: string, x: number, y: number, id = 1) =>
  new PointerEvent(type, { clientX: x, clientY: y, pointerId: id, pointerType: "touch", bubbles: true, cancelable: true, isPrimary: id === 1, button: 0, buttons: type === "pointerup" ? 0 : 1 });
const press = (el: Element, key: string, o: KeyboardEventInit = {}): void => {
  el.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true, ...o }));
};
afterEach(() => {
  vi.restoreAllMocks();
  cleanup();
  document.body.innerHTML = "";
});

describe("LoupePart — loupe (OH13, #16, #24, #27, #28)", () => {
  it("OH13 sans loupe : rien", () => {
    const t = setup();
    expect(t.mount.querySelector("[data-cover-loupe]")).toBeNull();
    t.dispose();
  });
  it("OH13 loupe : rond de 240 px centré en (500, 300), libellé « Loupe, ×2 »", () => {
    const t = setup();
    t.store.setLoupe(LOUPE);
    const z = t.q("[data-cover-loupe]");
    expect(z.getAttribute("aria-label")).toBe("Loupe, ×2");
    expect([z.style.left, z.style.top, z.style.width, z.style.height]).toEqual(["380px", "180px", "240px", "240px"]);
    expect(z.querySelector("canvas")).not.toBeNull();
    expect(t.q("button[data-cover-loupe-close]").getAttribute("aria-label")).toBe("Fermer");
    t.dispose();
  });
  it("OH13 loupe : une étiquette « ×2 » sur son bord, qui suit le grossissement", () => {
    const t = setup();
    t.store.setLoupe(LOUPE);
    const tag = t.q("[data-cover-loupe-zoom]");
    expect(tag.textContent).toBe("×2");
    expect(tag.getAttribute("aria-hidden")).toBe("true");
    t.store.setLoupe({ ...LOUPE, zoom: 3 });
    expect(t.q("[data-cover-loupe-zoom]").textContent).toBe("×3");
    t.dispose();
  });
  it("OH13 loupe sous le rideau : le rond précède le rideau dans la couche (#16)", () => {
    const t = setup(true);
    t.store.setLoupe(LOUPE);
    const after = t.q("[data-cover-loupe]").compareDocumentPosition(t.q("[data-cover-curtain]"));
    expect(after & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    t.dispose();
  });
  it("OH13 glisser dedans : elle suit", () => {
    const t = setup();
    t.store.setLoupe(LOUPE);
    const z = t.q("[data-cover-loupe]");
    z.dispatchEvent(pointer("pointerdown", 500, 300));
    z.dispatchEvent(pointer("pointermove", 560, 340));
    z.dispatchEvent(pointer("pointerup", 560, 340));
    expect(t.store.loupe()).toMatchObject({ x: 560, y: 340 });
    t.dispose();
  });
  it("OH13 poignée de déplacement : cible de 48 px (rb-cover-handle), rb-cover-ctl, libre de la taille et de Fermer ; la glisser déplace la loupe", () => {
    const t = setup();
    t.store.setLoupe(LOUPE);
    const g = t.q("[data-cover-loupe-move]");
    expect(g.classList.contains("rb-cover-handle")).toBe(true);
    expect(g.classList.contains("rb-cover-ctl")).toBe(true);
    expect(g.hasAttribute("data-cover-ctl")).toBe(true);
    const at = (el: HTMLElement): [number, number] => [parseFloat(el.style.left), parseFloat(el.style.top)];
    const [gx, gy] = at(g);
    for (const sel of ["[data-cover-loupe-handle]", ".rb-cover-loupe-close"]) {
      const [ox, oy] = at(t.q(sel));
      expect(Math.hypot(gx - ox, gy - oy)).toBeGreaterThanOrEqual(48);
    }
    g.dispatchEvent(pointer("pointerdown", gx, gy));
    g.dispatchEvent(pointer("pointermove", gx + 60, gy + 40));
    g.dispatchEvent(pointer("pointerup", gx + 60, gy + 40));
    expect(t.store.loupe()).toMatchObject({ x: 560, y: 340, r: 120 });
    t.dispose();
  });
  it("OH13 deux doigts dedans écartés ×1,6 : ×3", () => {
    const t = setup();
    t.store.setLoupe(LOUPE);
    const z = t.q("[data-cover-loupe]");
    z.dispatchEvent(pointer("pointerdown", 450, 300, 1));
    z.dispatchEvent(pointer("pointerdown", 550, 300, 2));
    z.dispatchEvent(pointer("pointermove", 420, 300, 1));
    z.dispatchEvent(pointer("pointermove", 580, 300, 2));
    expect(t.store.loupe()?.zoom).toBe(3);
    expect(t.store.loupe()).toMatchObject({ x: 500, y: 300 });
    z.dispatchEvent(pointer("pointerup", 420, 300, 1));
    z.dispatchEvent(pointer("pointerup", 580, 300, 2));
    t.dispose();
  });
  it("OH13 tirer la poignée : le rayon suit, borné à 300", () => {
    const t = setup();
    t.store.setLoupe(LOUPE);
    const h = t.q("[data-cover-loupe-handle]");
    h.dispatchEvent(pointer("pointerdown", 585, 385));
    h.dispatchEvent(pointer("pointermove", 700, 300));
    expect(t.store.loupe()?.r).toBe(200);
    h.dispatchEvent(pointer("pointermove", 1000, 300));
    expect(t.store.loupe()?.r).toBe(300);
    h.dispatchEvent(pointer("pointerup", 1000, 300));
    t.dispose();
  });
  it("OH13 clavier : → 20 px, + ×3, − ×2, Ctrl+↑ rayon +20, Échap ferme", () => {
    const t = setup();
    t.store.setLoupe(LOUPE);
    const z = t.q("[data-cover-loupe]");
    press(z, "ArrowRight");
    expect(t.store.loupe()?.x).toBe(520);
    press(z, "+");
    expect(t.store.loupe()?.zoom).toBe(3);
    press(z, "-");
    expect(t.store.loupe()?.zoom).toBe(2);
    press(z, "ArrowUp", { ctrlKey: true });
    expect(t.store.loupe()?.r).toBe(140);
    press(z, "Escape");
    expect(t.store.loupe()).toBeNull();
    t.dispose();
  });
  it("OH13 « Fermer » : la loupe part ; rien n'est écrit dans le document", () => {
    const t = setup();
    t.store.setLoupe(LOUPE);
    t.q<HTMLButtonElement>("button[data-cover-loupe-close]").click();
    expect(t.store.loupe()).toBeNull();
    expect(t.engine.writeCover).not.toHaveBeenCalled();
    t.dispose();
  });
  it("OH13 paintLoupe : le carré sous la loupe est peint par le moteur à l'échelle du grossissement (dpr 2)", () => {
    const ctx = { clearRect: vi.fn(), imageSmoothingQuality: "" };
    const dst = { width: 0, height: 0, getContext: () => ctx } as unknown as HTMLCanvasElement;
    const paint = vi.fn(() => true);
    paintLoupe(dst, paint, LOUPE, 2);
    expect([dst.width, dst.height]).toEqual([480, 480]);
    expect(ctx.imageSmoothingQuality).toBe("high");
    expect(paint).toHaveBeenCalledWith(ctx, { x0: 440, y0: 240, x1: 560, y1: 360 }, 4);
  });
  it("OH13 le rond est repeint par le moteur au plus une fois par image", async () => {
    const ctx = { clearRect: vi.fn(), imageSmoothingQuality: "" };
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(ctx as unknown as CanvasRenderingContext2D);
    const t = setup();
    t.store.setLoupe(LOUPE);
    t.store.setLoupe({ ...LOUPE, x: 510 });
    t.store.setLoupe({ ...LOUPE, x: 520 });
    await new Promise((r) => requestAnimationFrame(() => r(null)));
    expect(t.engine.paintMagnified).toHaveBeenCalledTimes(1);
    t.dispose();
  });
});

describe("OS13 (U3-5, U3-7) : loupe", () => {
  it("U3-5 : fermée pendant qu'un doigt la tient, puis rouverte : un seul doigt la déplace encore", () => {
    const t = setup();
    t.store.setLoupe(LOUPE);
    t.q("[data-cover-loupe]").dispatchEvent(pointer("pointerdown", 500, 300, 7));
    t.q<HTMLButtonElement>("button[data-cover-loupe-close]").click();
    t.store.setLoupe(LOUPE);
    const z = t.q("[data-cover-loupe]");
    z.dispatchEvent(pointer("pointerdown", 500, 300, 8));
    z.dispatchEvent(pointer("pointermove", 560, 300, 8));
    expect(t.store.loupe()).toMatchObject({ x: 560, y: 300, zoom: 2 });
    t.dispose();
  });
  it("U3-7 : les flèches ne la sortent pas de la scène", () => {
    const t = setup();
    t.store.setLoupe({ ...LOUPE, x: 5, y: 5 });
    press(t.q("[data-cover-loupe]"), "ArrowLeft", { shiftKey: true });
    press(t.q("[data-cover-loupe]"), "ArrowUp", { shiftKey: true });
    expect(t.store.loupe()).toMatchObject({ x: 0, y: 0 });
    t.dispose();
  });
});
