// @vitest-environment happy-dom
import { cleanup, render } from "@solidjs/testing-library";
import { afterEach, describe, expect, it } from "vitest";
import type { Camera } from "../engine/camera";
import type { AngleMark } from "../engine/tools/angles";
import { ANGLE_INSET_PX, AngleLayer, type AngleEngine } from "./AngleLayer";

afterEach(cleanup);

function setup(initial: readonly AngleMark[]) {
  let marks = initial;
  const cbs: (() => void)[] = [];
  const cam: Camera = { zoom: 2, tx: 10, ty: 20 };
  const engine = {
    camera: () => cam,
    onCamera: () => () => undefined,
    state: () => ({}),
    onState: (cb: () => void) => {
      cbs.push(cb);
      return () => undefined;
    },
    angleMarks: () => marks,
  } as unknown as AngleEngine;
  const stage = document.createElement("div");
  const mount = document.createElement("div");
  const view = render(() => <AngleLayer engine={() => engine} stage={() => stage} mount={mount} />);
  return { view, set: (m: readonly AngleMark[]) => { marks = m; cbs.forEach((c) => c()); } };
}

describe("OH47 calque des angles", () => {
  it("OH47 calque des angles : un texte « 60° » par marque, à 24 px vers l'intérieur du sommet, en px d'écran (caméra appliquée), classe rb-instrument-bubble, aucun appui (pointer-events none)", () => {
    const { view } = setup([{ id: "a", at: [100, 50], inward: [0, 1], deg: 60 }]);
    const texts = view.container.querySelectorAll("text[data-angle-mark]");
    expect(texts).toHaveLength(1);
    const t = texts[0]!;
    expect(t.textContent).toBe("60°");
    expect(ANGLE_INSET_PX).toBe(24);
    expect(Number(t.getAttribute("x"))).toBe(2 * 100 + 10);
    expect(Number(t.getAttribute("y"))).toBe(2 * 50 + 20 + 24);
    expect(t.getAttribute("class")).toContain("rb-instrument-bubble");
    expect(t.getAttribute("pointer-events")).toBe("none");
    expect((view.container.querySelector("[data-angle-layer]") as HTMLElement).style.pointerEvents).toBe("none");
  });
  it("OH47 calque des angles : suit l'état (marques vidées : plus de texte)", () => {
    const { view, set } = setup([{ id: "a", at: [0, 0], inward: [1, 0], deg: 90 }]);
    expect(view.container.querySelectorAll("text[data-angle-mark]")).toHaveLength(1);
    set([]);
    expect(view.container.querySelectorAll("text[data-angle-mark]")).toHaveLength(0);
  });
});
