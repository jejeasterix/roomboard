// @vitest-environment happy-dom
import { cleanup, fireEvent, render } from "@solidjs/testing-library";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { FormulaField, FormulaKit, RenderedFormula } from "../formula/kit";
import { DONE_LABEL, FORMULA_LOAD_ERROR, FormulaLayer } from "./FormulaLayer";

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

async function setup(kit: FormulaKit | null, source = "") {
  const mount = document.createElement("div");
  mount.getBoundingClientRect = () => ({ left: 0, top: 0, width: 1000, height: 800, right: 1000, bottom: 800, x: 0, y: 0, toJSON: () => ({}) });
  document.body.append(mount);
  const finish = vi.fn();
  const notify = vi.fn();
  const load = vi.fn(() => (kit === null ? Promise.reject(new Error("réseau")) : Promise.resolve(kit)));
  const r = render(() => <FormulaLayer load={load} mount={mount} ask={{ at: { x: 400, y: 300 }, source }} size={32} color="#182946" finish={finish} notify={notify} />, { container: mount });
  await vi.waitFor(() => expect(load).toHaveBeenCalled());
  await new Promise((ok) => setTimeout(ok, 0));
  return { ...r, finish, notify, load, mount };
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

  it("« Terminé » : rendu à la taille et la couleur du texte, puis finish(image, source)", async () => {
    const { kit, rendered } = fakeKit("\\frac12");
    const { container, finish } = await setup(kit);
    fireEvent.click(container.querySelector("[data-formula-done]")!);
    await vi.waitFor(() => expect(finish).toHaveBeenCalledWith(rendered, "\\frac12"));
    expect(kit.render).toHaveBeenCalledWith("\\frac12", 32, "#182946");
  });

  it("Échap termine comme « Terminé », une seule fois", async () => {
    const { kit } = fakeKit("1");
    const { container, finish } = await setup(kit);
    const el = container.querySelector("[data-formula-field] math-field")!;
    fireEvent.keyDown(el, { key: "Escape" });
    fireEvent.keyDown(el, { key: "Escape" });
    await vi.waitFor(() => expect(finish).toHaveBeenCalledTimes(1));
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
    const { finish, notify } = await setup(null, "");
    await vi.waitFor(() => expect(finish).toHaveBeenCalledWith(null, ""));
    expect(notify.mock.calls[0]?.[0]).toContain(FORMULA_LOAD_ERROR);
  });
});
