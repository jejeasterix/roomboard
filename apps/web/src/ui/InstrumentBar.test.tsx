// @vitest-environment happy-dom
import { cleanup, fireEvent, render } from "@solidjs/testing-library";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { SideStep } from "../engine/engine";
import type { ToolContext } from "../engine/tools/tool";
import { DEFAULT_PREFS } from "../instruments/model";
import { createInstrumentStore } from "../instruments/store";
import { scaleOf } from "../instruments/units";
import { InstrumentBar, INSTRUMENT_BAR_LABEL } from "./InstrumentBar";
import type { InstrumentEngine } from "./InstrumentLayer";

const scale = scaleOf(null, null);
function setup(o: { blocked?: boolean } = {}) {
  const steps: SideStep[] = [];
  const savePrefs = vi.fn();
  const commitTrace = vi.fn((_p: readonly number[]) => ({ pages: [], ids: [], removed: [], full: false, version: 2 }));
  const engine = {
    camera: () => ({ zoom: 1, tx: 0, ty: 0 }),
    onCamera: () => () => undefined,
    state: () => ({ page: "p1" }),
    onState: () => () => undefined,
    wheel: () => undefined,
    setStrokeGuide: () => undefined,
    commitTrace,
    traceStyle: () => ({ color: "#000000", width: 4 }),
    traceBlocked: () => o.blocked === true,
  } as unknown as InstrumentEngine;
  const doc = { page: () => null, snapPoint: () => null } as unknown as ToolContext["doc"];
  const mount = document.createElement("main");
  document.body.appendChild(mount);
  const stage = document.createElement("div");
  mount.appendChild(stage);
  const store = createInstrumentStore({ engine: { pushSideStep: (s) => void steps.push(s) }, prefs: DEFAULT_PREFS, savePrefs });
  const notify = vi.fn();
  render(() => <InstrumentBar engine={() => engine} doc={() => doc} store={() => store} stage={() => stage} mount={mount} obstacles={() => []} notify={notify} />);
  const bar = (): HTMLElement => document.querySelector<HTMLElement>("[data-instrument-bar]")!;
  const labels = (): string[] => [...bar().querySelectorAll("button")].map((b) => b.getAttribute("aria-label") ?? "");
  const button = (label: string): HTMLButtonElement => bar().querySelector<HTMLButtonElement>(`button[aria-label="${label}"]`)!;
  return { store, steps, savePrefs, commitTrace, notify, mount, bar, labels, button };
}
afterEach(() => {
  cleanup();
  document.body.innerHTML = "";
});

describe("barre de l'instrument (OH45)", () => {
  it("OH45 : rien de choisi : barre vide et cachée ; nom de la barre", () => {
    const { bar, labels } = setup();
    expect(bar().dataset["shown"]).toBe("0");
    expect(labels()).toEqual([]);
    expect(bar().getAttribute("aria-label")).toBe(INSTRUMENT_BAR_LABEL);
  });
  it("OH45 : règle choisie : Tracer, Bord suivant, calage, Ranger ; pas de cm ni cases sans grille", () => {
    const { store, labels, bar } = setup();
    store.pose("ruler", "p1", [100, 100], scale);
    expect(bar().dataset["shown"]).toBe("1");
    expect(labels()).toEqual(["Tracer", "Bord suivant", "Tourner de 15° en 15°", "Ranger"]);
  });
  it("OH45 (#21) : équerre : « 30° et 60° » bascule, une étape, réglage gardé sur le poste", () => {
    const { store, steps, savePrefs, button } = setup();
    const sq = store.pose("set-square", "p1", [100, 100], scale);
    fireEvent.click(button("30° et 60°"));
    expect(store.get(sq.id)!.square).toBe("30-60");
    expect(steps).toHaveLength(2);
    expect(savePrefs).toHaveBeenLastCalledWith(expect.objectContaining({ square: "30-60" }));
    expect(button("30° et 60°").getAttribute("aria-pressed")).toBe("true");
  });
  it("OH45 (#22) : rapporteur : Cercle entier, Secteur, puis Tracer : un secteur depuis le centre", () => {
    const { store, button, commitTrace } = setup();
    const p = store.pose("protractor", "p1", [300, 300], scale);
    store.apply(p.id, { ...store.get(p.id)!, mark: 90 });
    fireEvent.click(button("Cercle entier"));
    fireEvent.click(button("Secteur"));
    expect(store.get(p.id)).toMatchObject({ half: false, shape: "sector" });
    fireEvent.click(button("Tracer"));
    const pts = commitTrace.mock.calls[0]![0];
    expect([pts[0], pts[1]]).toEqual([300, 300]);
  });
  it("OH45 (#12) : pipette ouverte : « Tracer » grisé, aucune écriture", () => {
    const { store, button, commitTrace } = setup({ blocked: true });
    store.pose("compass", "p1", [300, 300], scale);
    expect(button("Tracer le cercle").disabled).toBe(true);
    fireEvent.click(button("Tracer le cercle"));
    expect(commitTrace).not.toHaveBeenCalled();
  });
  it("OH45 : « Ranger » : l'instrument part, une étape", () => {
    const { store, steps, button, bar } = setup();
    store.pose("ruler", "p1", [100, 100], scale);
    fireEvent.click(button("Ranger"));
    expect(store.all()).toHaveLength(0);
    expect(steps).toHaveLength(2);
    expect(bar().dataset["shown"]).toBe("0");
  });
  it("OH45 (#18) : « Tourner de 15° en 15° » : coupé, gardé sur le poste", () => {
    const { store, button, savePrefs } = setup();
    store.pose("ruler", "p1", [100, 100], scale);
    expect(button("Tourner de 15° en 15°").getAttribute("aria-pressed")).toBe("true");
    fireEvent.click(button("Tourner de 15° en 15°"));
    expect(store.prefs().snap).toBe(false);
    expect(savePrefs).toHaveBeenLastCalledWith(expect.objectContaining({ snap: false }));
    expect(button("Tourner de 15° en 15°").getAttribute("aria-pressed")).toBe("false");
  });
  it("OH45 : clavier : → passe au bouton suivant, Échap rend le focus à l'instrument", () => {
    const { store, button, mount } = setup();
    const r = store.pose("ruler", "p1", [100, 100], scale);
    const g = document.createElement("div");
    g.setAttribute("data-instrument", r.id);
    g.tabIndex = 0;
    mount.appendChild(g);
    button("Tracer").focus();
    fireEvent.keyDown(button("Tracer"), { key: "ArrowRight" });
    expect(document.activeElement).toBe(button("Bord suivant"));
    fireEvent.keyDown(button("Bord suivant"), { key: "Escape" });
    expect(document.activeElement).toBe(g);
  });
});
describe("barre de l'instrument : mesure en direct (OH45, #19)", () => {
  it("OH45 : la barre porte la mesure de l'instrument choisi (rayon du compas) et la suit", () => {
    const { store, bar } = setup();
    expect(bar().querySelector("[data-instrument-measure]")).toBeNull();
    const c = store.pose("compass", "p1", [300, 300], scale);
    const text = (): string => bar().querySelector("[data-instrument-measure]")?.textContent ?? "";
    expect(text()).not.toBe("");
    const before = text();
    store.apply(c.id, { ...store.get(c.id)!, size: store.get(c.id)!.size * 1.5 });
    expect(text()).not.toBe(before);
  });
});
