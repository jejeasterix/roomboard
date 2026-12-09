// @vitest-environment happy-dom
import { cleanup, fireEvent, render } from "@solidjs/testing-library";
import { createSignal } from "solid-js";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { Curve } from "../curves/curve-model";
import { CurveLayer, CURVE_KEYS, MODIFY_LABEL, TRACE_LABEL } from "./CurveLayer";

afterEach(() => {
  cleanup();
  document.body.innerHTML = "";
});

const F: Curve = { label: "t1", ids: ["t1", "l1"], name: "f", expr: "2x + 1", color: "#6044EB", hidden: false };

function setup(list: readonly Curve[] = [], result: string | null = null) {
  const mount = document.createElement("div");
  document.body.append(mount);
  const [curves, setCurves] = createSignal(list);
  const trace = vi.fn((_i: string, _e: string | null) => result);
  const hide = vi.fn();
  const remove = vi.fn();
  const close = vi.fn();
  render(() => <CurveLayer mount={mount} curves={curves} nextName={() => "g"} trace={trace} hide={hide} remove={remove} close={close} />);
  const input = mount.querySelector<HTMLInputElement>("[data-curve-input]")!;
  return { mount, input, trace, hide, remove, close, setCurves };
}

describe("panneau « Courbes » (OK16, M15)", () => {
  it("le champ prend le clavier ; Entrée trace ; le champ se vide si la courbe est posée", () => {
    const { input, trace } = setup();
    expect(document.activeElement).toBe(input);
    input.value = "2x + 1";
    fireEvent.keyDown(input, { key: "Enter" });
    expect(trace).toHaveBeenCalledWith("2x + 1", null);
    expect(input.value).toBe("");
  });
  it("touches x, ², √, ( ) : insèrent au curseur ; « Tracer » ; une erreur s'affiche et le texte reste", () => {
    const { mount, input, trace } = setup([], "Le calcul n'est pas fini : il manque un nombre.");
    expect(CURVE_KEYS.map((k) => k.text)).toEqual(["x", "²", "√", "(", ")"]);
    for (const t of ["x", "²"]) fireEvent.click(mount.querySelector(`[data-curve-key="${t}"]`)!);
    expect(input.value).toBe("x²");
    const btn = mount.querySelector<HTMLButtonElement>("[data-curve-trace]")!;
    expect(btn.textContent).toBe(TRACE_LABEL);
    fireEvent.click(btn);
    expect(trace).toHaveBeenCalledWith("x²", null);
    expect(input.value).toBe("x²");
    expect(mount.querySelector("[data-curve-message]")!.textContent).toBe("Le calcul n'est pas fini : il manque un nombre.");
    expect(mount.querySelector("[data-curve-prefix]")!.textContent).toBe("g(x) =");
  });
  it("liste : modifier recharge le champ, Masquer, Effacer ; Échap ferme", () => {
    const { mount, input, trace, hide, remove, close } = setup([F]);
    fireEvent.click(mount.querySelector("[data-curve-edit]")!);
    expect(input.value).toBe("2x + 1");
    expect(mount.querySelector("[data-curve-trace]")!.textContent).toBe(MODIFY_LABEL);
    expect(mount.querySelector("[data-curve-prefix]")!.textContent).toBe("f(x) =");
    fireEvent.keyDown(input, { key: "Enter" });
    expect(trace).toHaveBeenCalledWith("2x + 1", "t1");
    fireEvent.click(mount.querySelector("[data-curve-hide]")!);
    expect(hide).toHaveBeenCalledWith(F, true);
    fireEvent.click(mount.querySelector("[data-curve-remove]")!);
    expect(remove).toHaveBeenCalledWith(F);
    fireEvent.keyDown(input, { key: "Escape" });
    expect(close).toHaveBeenCalledWith(true);
  });
});

describe("panneau « Courbes » : focus (relecture M15)", () => {
  it("Masquer au clavier : la liste relue (courbes neuves) garde la rangée et le focus", () => {
    const { mount, setCurves } = setup([F]);
    const eye = mount.querySelector<HTMLButtonElement>("[data-curve-hide]")!;
    eye.focus();
    setCurves([{ ...F, hidden: true }]);
    expect(mount.querySelector("[data-curve-hide]")).toBe(eye);
    expect(document.activeElement).toBe(eye);
    expect(eye.getAttribute("aria-label")).toBe("Afficher f");
  });
});
