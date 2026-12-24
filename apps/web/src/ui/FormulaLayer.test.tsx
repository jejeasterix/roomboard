// @vitest-environment happy-dom
import { cleanup, fireEvent, render } from "@solidjs/testing-library";
import { afterEach, describe, expect, it, vi } from "vitest";
import { CORE_DOWN_MESSAGE, CoreLostError } from "../core/panic";
import type { FormulaField, FormulaKit, RenderedFormula } from "../formula/kit";
import { ABANDON_LABEL, DONE_LABEL, FORMULA_LOAD_ERROR, FORMULA_PLACE_ERROR, FormulaLayer, STUCK_MS } from "./FormulaLayer";

afterEach(() => {
  cleanup();
  document.body.innerHTML = "";
});

function fakeKit(value = "\\frac12") {
  const calls: string[] = [];
  let shown = false;
  const field: FormulaField = {
    value: () => value,
    focus: () => calls.push("focus"),
    showKeyboard: () => { shown = true; calls.push("show"); },
    hideKeyboard: () => { shown = false; },
    keyboardTop: () => (shown ? 600 : null),
    onKeyboard: () => undefined,
    destroy: () => calls.push("destroy"),
  };
  const rendered: RenderedFormula = { png: new Uint8Array([1]), w: 80, h: 40 };
  const kit: FormulaKit = {
    version: "0.111.4",
    mount: (host, source) => {
      calls.push(`mount ${source}`);
      host.append(document.createElement("math-field"));
      return field;
    },
    render: vi.fn(async (src: string) => (src === "" ? null : rendered)),
  };
  return { kit, calls, rendered };
}

async function setup(kit: FormulaKit | null, source = "", over: { draft?: string; recolored?: boolean; load?: () => Promise<FormulaKit> } = {}) {
  const mount = document.createElement("div");
  mount.getBoundingClientRect = () => ({ left: 0, top: 0, width: 1000, height: 800, right: 1000, bottom: 800, x: 0, y: 0, toJSON: () => ({}) });
  document.body.append(mount);
  const place = vi.fn(async (_r: RenderedFormula, _wanted: () => boolean): Promise<void> => undefined);
  const close = vi.fn();
  const leave = vi.fn();
  const notify = vi.fn();
  const load = vi.fn(over.load ?? (() => (kit === null ? Promise.reject(new Error("réseau")) : Promise.resolve(kit))));
  const r = render(() => <FormulaLayer load={load} mount={mount} ask={{ at: { x: 400, y: 300 }, source, ...(over.draft === undefined ? {} : { draft: over.draft }) }} size={32} color="#182946" recolored={over.recolored ?? false} place={place} close={close} leave={leave} notify={notify} />, { container: mount });
  await vi.waitFor(() => expect(load).toHaveBeenCalled());
  await new Promise((ok) => setTimeout(ok, 0));
  return { ...r, place, close, leave, notify, load, mount };
}

describe("FormulaLayer (OH46 M4)", () => {
  it("ouvre le cadre au point touché, le clavier de maths et le focus ; prérempli de la source à rouvrir", async () => {
    const { kit, calls } = fakeKit();
    const { container } = await setup(kit, "x^2");
    expect(calls.slice(0, 3)).toEqual(["mount x^2", "show", "focus"]);
    expect(calls.slice(3).every((c) => c === "focus")).toBe(true); // repris à l'image suivante
    expect(container.querySelector("[data-formula]")?.getAttribute("data-ready")).toBe("1");
    expect(container.querySelector("[data-formula-field] math-field")).not.toBeNull();
    expect(container.querySelector("[data-formula-done]")?.textContent).toBe(DONE_LABEL);
  });

  it("« Terminé » : rendu à la taille et la couleur du texte, puis pose et fermeture", async () => {
    const { kit, rendered } = fakeKit("\\frac12");
    const { container, place, close } = await setup(kit);
    fireEvent.click(container.querySelector("[data-formula-done]")!);
    await vi.waitFor(() => expect(close).toHaveBeenCalledTimes(1));
    expect(place).toHaveBeenCalledWith(rendered, expect.any(Function));
    expect(kit.render).toHaveBeenCalledWith("\\frac12", 32, "#182946");
  });

  it("Échap termine comme « Terminé », une seule fois", async () => {
    const { kit } = fakeKit("1");
    const { container, place, close } = await setup(kit);
    const el = container.querySelector("[data-formula-field] math-field")!;
    fireEvent.keyDown(el, { key: "Escape" });
    fireEvent.keyDown(el, { key: "Escape" });
    await vi.waitFor(() => expect(close).toHaveBeenCalledTimes(1));
    expect(place).toHaveBeenCalledTimes(1);
  });

  it("les touches restent dans l'éditeur : aucune n'atteint la fenêtre (outils, raccourcis)", async () => {
    const { kit } = fakeKit();
    const { container } = await setup(kit);
    const seen: string[] = [];
    const spy = (e: KeyboardEvent): void => void seen.push(e.key);
    window.addEventListener("keydown", spy);
    fireEvent.keyDown(container.querySelector("[data-formula-field] math-field")!, { key: "5" });
    window.removeEventListener("keydown", spy);
    expect(seen).toEqual([]);
  });

  it("MathLive ne se charge pas : un avis en clair, l'éditeur se ferme sans rien poser", async () => {
    const { close, place, notify } = await setup(null, "");
    await vi.waitFor(() => expect(close).toHaveBeenCalledTimes(1));
    expect(place).not.toHaveBeenCalled();
    expect(notify.mock.calls[0]?.[0]).toContain(FORMULA_LOAD_ERROR);
  });

  const done = (c: HTMLElement): HTMLElement => c.querySelector<HTMLElement>("[data-formula-done]")!;
  /** Avis dans le cadre : un avis de la page serait caché par le clavier de maths. */
  const said = (c: HTMLElement): string | undefined => c.querySelector('[data-formula] [role="alert"]')?.textContent ?? undefined;
  const abandon = (c: HTMLElement): HTMLElement | null => c.querySelector<HTMLElement>("[data-formula-abandon]");

  it("OS6 (F1-5) : rendu échoué : avis juste, le cadre reste avec la saisie, « Terminé » réessaie", async () => {
    const { kit, calls } = fakeKit("x");
    vi.mocked(kit.render).mockRejectedValueOnce(new Error("polices de la formule non chargées"));
    const { container, place, close } = await setup(kit);
    expect(abandon(container)).toBeNull();
    fireEvent.click(done(container));
    await vi.waitFor(() => expect(said(container)).toBe(`${FORMULA_PLACE_ERROR} polices de la formule non chargées`));
    expect(close).not.toHaveBeenCalled();
    expect(calls).not.toContain("destroy");
    fireEvent.click(done(container));
    await vi.waitFor(() => expect(close).toHaveBeenCalledTimes(1));
    expect(place).toHaveBeenCalledTimes(1);
  });

  it("OS6 (F1-1) : pose échouée : avis, le cadre reste ; « Abandonner » en sort sans rien poser", async () => {
    const { kit } = fakeKit("x");
    const { container, place, close } = await setup(kit);
    place.mockRejectedValue(new TypeError("crypto.subtle absent"));
    fireEvent.click(done(container));
    await vi.waitFor(() => expect(said(container)).toBe(`${FORMULA_PLACE_ERROR} crypto.subtle absent`));
    expect(close).not.toHaveBeenCalled();
    expect(abandon(container)?.textContent).toBe(ABANDON_LABEL);
    fireEvent.click(abandon(container)!);
    expect(close).toHaveBeenCalledTimes(1);
    expect(place).toHaveBeenCalledTimes(1);
  });

  it("OS6 (F1-5) : rouverte sans changement : fermée sans rendu ; couleur changée : rendue", async () => {
    const same = fakeKit("x^2");
    const a = await setup(same.kit, "x^2");
    fireEvent.click(done(a.container));
    expect(a.close).toHaveBeenCalledTimes(1);
    expect(same.kit.render).not.toHaveBeenCalled();
    cleanup();
    const other = fakeKit("x^2");
    const b = await setup(other.kit, "x^2", { recolored: true });
    fireEvent.click(done(b.container));
    await vi.waitFor(() => expect(b.place).toHaveBeenCalledTimes(1));
  });

  it("OS6 (F1-10) : Échap pendant le chargement ferme sans poser ; MathLive arrivé ensuite n'est pas monté", async () => {
    const { kit, calls } = fakeKit();
    let arrive = (_k: FormulaKit): void => undefined;
    const { container, close, place } = await setup(kit, "", { load: () => new Promise((ok) => { arrive = ok; }) });
    expect(document.activeElement).toBe(container.querySelector("[data-formula]")); // sinon la touche va à la page
    fireEvent.keyDown(document.activeElement!, { key: "Escape" });
    expect(close).toHaveBeenCalledTimes(1);
    arrive(kit);
    await new Promise((ok) => setTimeout(ok, 0));
    expect(calls).toEqual([]);
    expect(place).not.toHaveBeenCalled();
  });

  it("OS6 (F1-10) : chargement ou rendu qui ne rend pas la main : « Abandonner » paraît après l'attente", async () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    try {
      const mount = document.createElement("div");
      document.body.append(mount);
      const close = vi.fn();
      render(() => <FormulaLayer load={() => new Promise(() => undefined)} mount={mount} ask={{ at: { x: 0, y: 0 }, source: "" }} size={32} color="#182946" recolored={false} place={async () => undefined} close={close} leave={() => undefined} notify={() => undefined} />, { container: mount });
      expect(abandon(mount)).toBeNull();
      vi.advanceTimersByTime(STUCK_MS);
      fireEvent.click(abandon(mount)!);
      expect(close).toHaveBeenCalledTimes(1);
    } finally {
      vi.useRealTimers();
    }
  });

  it("OS6 (F1-10) : rendu abandonné qui aboutit plus tard : rien n'est posé", async () => {
    const { kit, rendered } = fakeKit("x");
    let end = (_r: RenderedFormula): void => undefined;
    vi.mocked(kit.render).mockImplementationOnce(() => new Promise((ok) => { end = ok; }));
    const { container, place, close } = await setup(kit);
    fireEvent.click(done(container));
    await vi.waitFor(() => expect(abandon(container)).not.toBeNull(), { timeout: STUCK_MS + 2000 });
    fireEvent.click(abandon(container)!);
    end(rendered);
    await new Promise((ok) => setTimeout(ok, 0));
    expect(place).not.toHaveBeenCalled();
    expect(close).toHaveBeenCalledTimes(1);
  });

  it("OS6 (F1-8) : calque démonté pendant la saisie (annotation) : la saisie est rendue ; remonté, il la reprend", async () => {
    const { kit, calls } = fakeKit("x+1");
    const { unmount, leave, close } = await setup(kit, "x");
    unmount();
    expect(leave).toHaveBeenCalledWith("x+1");
    expect(close).not.toHaveBeenCalled();
    expect(calls.at(-1)).toBe("destroy");
    const again = fakeKit("x+1");
    await setup(again.kit, "x", { draft: "x+1" });
    expect(again.calls[0]).toBe("mount x+1");
  });

  it("OS6 (F1-8) : démonté pendant la pose : elle n'est plus voulue (la saisie revient au remontage, sans doublon)", async () => {
    const { kit } = fakeKit("x+1");
    const { container, place, leave, unmount } = await setup(kit, "x");
    place.mockImplementationOnce(() => new Promise(() => undefined));
    fireEvent.click(done(container));
    await vi.waitFor(() => expect(place).toHaveBeenCalledTimes(1));
    const wanted = place.mock.calls[0]![1];
    expect(wanted()).toBe(true);
    unmount();
    expect(wanted()).toBe(false);
    expect(leave).toHaveBeenCalledWith("x+1");
  });

  it("OS6 : le cadre élargi par la frappe, ou la fenêtre tournée, est replacé dans les bords", async () => {
    const watched: Element[] = [];
    let changed = (): void => undefined;
    const stop = vi.fn();
    vi.stubGlobal("ResizeObserver", class { constructor(cb: () => void) { changed = cb; } observe(e: Element) { watched.push(e); } disconnect = stop; });
    try {
      const { kit } = fakeKit("x");
      const { container, mount, unmount } = await setup(kit);
      const root = container.querySelector<HTMLElement>("[data-formula]")!;
      expect(watched).toEqual([root, mount]);
      Object.defineProperty(root, "offsetWidth", { value: 900, configurable: true });
      changed();
      expect(root.style.left).toBe("16px"); // centré sur 400, il sortirait à gauche
      unmount();
      expect(stop).toHaveBeenCalled();
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it("OS6 : panique du cœur pendant la pose : dite dans le cadre, et relancée pour l'avis grave de la page", async () => {
    const listeners = process.listeners("unhandledRejection");
    const seen: unknown[] = [];
    process.removeAllListeners("unhandledRejection");
    process.on("unhandledRejection", (e) => void seen.push(e));
    try {
      const { kit } = fakeKit("x");
      const { container, place, close } = await setup(kit);
      const lost = new CoreLostError(null);
      place.mockRejectedValueOnce(lost);
      fireEvent.click(done(container));
      await vi.waitFor(() => expect(seen).toEqual([lost]));
      expect(said(container)).toBe(`${FORMULA_PLACE_ERROR} ${CORE_DOWN_MESSAGE}`);
      expect(close).not.toHaveBeenCalled();
    } finally {
      process.removeAllListeners("unhandledRejection");
      for (const l of listeners) process.on("unhandledRejection", l);
    }
  });

  it("OS6 (F1-8) : démonté pendant le chargement : rien n'est monté ensuite", async () => {
    const { kit, calls } = fakeKit();
    let arrive = (_k: FormulaKit): void => undefined;
    const { unmount } = await setup(kit, "", { load: () => new Promise((ok) => { arrive = ok; }) });
    unmount();
    arrive(kit);
    await new Promise((ok) => setTimeout(ok, 0));
    expect(calls).toEqual([]);
  });
});
