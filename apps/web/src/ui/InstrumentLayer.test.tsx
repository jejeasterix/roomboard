// @vitest-environment happy-dom
import { cleanup, render } from "@solidjs/testing-library";
import { createSignal } from "solid-js";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { Camera } from "../engine/camera";
import type { SideStep, StrokeGuideSource } from "../engine/engine";
import { lineWidthPx } from "../engine/render/grid-paint";
import type { ToolContext } from "../engine/tools/tool";
import { defOf } from "../instruments/kinds";
import { DEFAULT_PREFS, type Pt } from "../instruments/model";
import { createInstrumentStore } from "../instruments/store";
import { TRACE_BLOCKED_TEXT } from "../instruments/trace";
import { scaleOf } from "../instruments/units";
import { INSTRUMENT_KEYS, InstrumentLayer, type InstrumentEngine } from "./InstrumentLayer";

const scale = scaleOf(null, null);
const mm = scale.perMm;
function setup(o: { pen?: boolean; blocked?: boolean } = {}) {
  const log: string[] = [];
  let source: StrokeGuideSource | null = null;
  const cam: Camera = { zoom: 1, tx: 0, ty: 0 };
  const camCbs: ((c: Camera) => void)[] = [];
  const pen = { on: o.pen === true };
  const commitTrace = vi.fn((_pts: readonly number[]) => {
    log.push("trace");
    return { pages: [], ids: [], removed: [], full: false, version: 2 };
  });
  const wheel = vi.fn();
  const engine = {
    camera: () => cam,
    onCamera: (cb: (c: Camera) => void) => {
      camCbs.push(cb);
      return () => undefined;
    },
    state: () => ({ page: "p1" }),
    onState: () => () => undefined,
    wheel,
    setStrokeGuide: (fn: StrokeGuideSource | null) => void (source = fn),
    commitTrace,
    traceStyle: () => ({ color: "#000000", width: 4 }),
    traceBlocked: () => o.blocked === true,
  } as unknown as InstrumentEngine;
  const doc = { page: () => null, snapPoint: () => null } as unknown as ToolContext["doc"];
  const mount = document.createElement("main");
  document.body.appendChild(mount);
  const stage = document.createElement("div");
  mount.appendChild(stage);
  const steps: SideStep[] = [];
  const store = createInstrumentStore({ engine: { pushSideStep: (s) => { steps.push(s); log.push("side"); } }, prefs: DEFAULT_PREFS, savePrefs: () => undefined });
  const notify = vi.fn();
  render(() => <InstrumentLayer engine={() => engine} doc={() => doc} stage={() => stage} mount={mount} store={() => store} penInContact={() => pen.on} notify={notify} />);
  const moveCamera = (c: Camera): void => {
    Object.assign(cam, c);
    for (const cb of camCbs) cb(cam);
  };
  return { store, steps, log, stage, mount, notify, commitTrace, wheel, pen, cam, moveCamera, source: () => source! };
}
const pointer = (type: string, x: number, y: number, id = 1) =>
  new PointerEvent(type, { clientX: x, clientY: y, pointerId: id, pointerType: "touch", bubbles: true, cancelable: true, isPrimary: id === 1, button: 0, buttons: type === "pointerup" ? 0 : 1 });
const hitOf = (id: string): Element => document.querySelector(`[data-instrument="${id}"] .rb-instrument-hit`)!;
const gOf = (id: string): Element => document.querySelector(`[data-instrument="${id}"]`)!;
const press = (el: Element, key: string, o: KeyboardEventInit = {}): KeyboardEvent => {
  const e = new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true, ...o });
  el.dispatchEvent(e);
  return e;
};
const sample = (x: number, y: number) => ({ x, y, pressure: 0.5, tiltX: 0, tiltY: 0, t: 0 });
afterEach(() => {
  cleanup();
  document.body.innerHTML = "";
});

describe("couche des instruments (OH45, DA-1)", () => {
  it("OH45 : une règle posée : un groupe focalisable data-instrument, nom accessible, zones transparentes", () => {
    const { store } = setup();
    const r = store.pose("ruler", "p1", [200, 300], scale);
    const g = gOf(r.id);
    expect(g.getAttribute("data-kind")).toBe("ruler");
    expect(g.getAttribute("tabindex")).toBe("0");
    expect(g.getAttribute("aria-label")).toBe("Règle, 0°");
    expect(g.querySelectorAll(".rb-instrument-hit").length).toBeGreaterThanOrEqual(4);
    expect(g.querySelectorAll(".rb-instrument-tick").length).toBe(151);
    expect(document.querySelector("[data-instruments]")!.parentElement).toBe(document.querySelector("main"));
  });
  it("OH45 : le doigt n'est pas repris par le navigateur : touch-action none sur le svg racine (Chromium l'ignore sur les chemins)", () => {
    const { store } = setup();
    store.pose("ruler", "p1", [200, 300], scale);
    expect(document.querySelector<SVGSVGElement>("[data-instruments] > svg")!.style.touchAction).toBe("none");
  });
  it("OH45 : glisser le corps : la règle suit le doigt ; une seule étape au relâché", () => {
    const { store, steps } = setup();
    const r = store.pose("ruler", "p1", [200, 300], scale);
    const hit = hitOf(r.id);
    hit.dispatchEvent(pointer("pointerdown", 600, 360));
    hit.dispatchEvent(pointer("pointermove", 625, 360));
    hit.dispatchEvent(pointer("pointermove", 650, 380));
    expect(steps).toHaveLength(1);
    hit.dispatchEvent(pointer("pointerup", 650, 380));
    expect([store.get(r.id)!.x, store.get(r.id)!.y]).toEqual([250, 320]);
    expect(steps).toHaveLength(2);
    expect(store.chosen()).toBe(r.id);
  });
  it("OH45 : Échap pendant le geste : la règle revient, aucune étape", () => {
    const { store, steps } = setup();
    const r = store.pose("ruler", "p1", [200, 300], scale);
    const hit = hitOf(r.id);
    hit.dispatchEvent(pointer("pointerdown", 600, 360));
    hit.dispatchEvent(pointer("pointermove", 650, 360));
    document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true }));
    expect(store.get(r.id)!.x).toBe(200);
    expect(steps).toHaveLength(1);
  });
  it("OH45 : Échap sur l'instrument pendant le geste annule le geste sans ranger l'instrument", () => {
    const { store, steps } = setup();
    const r = store.pose("ruler", "p1", [200, 300], scale);
    const hit = hitOf(r.id);
    hit.dispatchEvent(pointer("pointerdown", 600, 360));
    hit.dispatchEvent(pointer("pointermove", 650, 360));
    press(gOf(r.id), "Escape");
    expect(store.get(r.id)).not.toBeNull();
    expect(store.get(r.id)!.x).toBe(200);
    expect(steps).toHaveLength(1);
  });
  it("OH45 (#13) : deux doigts sur la même règle : rotation autour du milieu, calée, une étape", () => {
    const { store, steps } = setup();
    const r = store.pose("ruler", "p1", [200, 300], scale);
    const hit = hitOf(r.id);
    hit.dispatchEvent(pointer("pointerdown", 300, 360, 1));
    hit.dispatchEvent(pointer("pointerdown", 500, 360, 2));
    hit.dispatchEvent(pointer("pointermove", 400, 260, 1));
    hit.dispatchEvent(pointer("pointermove", 400, 460, 2));
    hit.dispatchEvent(pointer("pointerup", 400, 460, 2));
    hit.dispatchEvent(pointer("pointerup", 400, 260, 1));
    expect(store.get(r.id)!.angle).toBe(270);
    expect(steps).toHaveLength(2);
  });
  describe("OT57 : second doigt à côté de l'instrument", () => {
    const stamped = (e: PointerEvent, t: number): PointerEvent => Object.defineProperty(e, "timeStamp", { value: t });
    function held() {
      const s = setup();
      const r = s.store.pose("ruler", "p1", [200, 300], scale);
      const page = vi.fn();
      s.stage.addEventListener("pointerdown", page);
      hitOf(r.id).dispatchEvent(stamped(pointer("pointerdown", 600, 360, 1), 1000));
      return { ...s, r, page };
    }
    it("à 30 px du bord, juste après le premier : il tourne la règle avec lui ; la page ne reçoit rien ; taille inchangée, une étape", () => {
      const { store, steps, stage, r, page } = held();
      stage.dispatchEvent(stamped(pointer("pointerdown", 800, 270, 2), 1080));
      expect(page).not.toHaveBeenCalled();
      expect(store.chosen()).toBe(r.id);
      stage.dispatchEvent(pointer("pointermove", 700, 500, 2));
      expect(store.get(r.id)!.angle).toBeGreaterThan(180);
      stage.dispatchEvent(pointer("pointerup", 700, 500, 2));
      hitOf(r.id).dispatchEvent(pointer("pointerup", 600, 360, 1));
      expect(store.get(r.id)!.size).toBe(r.size);
      expect(steps).toHaveLength(2);
    });
    it("trop loin, trop tard, ou au stylet : la page le reçoit (le trait le long du bord reste possible)", () => {
      for (const [x, y, t, type] of [[800, 240, 1080, "touch"], [800, 270, 1200, "touch"], [800, 290, 1080, "pen"]] as const) {
        const { store, stage, r, page } = held();
        const e = new PointerEvent("pointerdown", { clientX: x, clientY: y, pointerId: 2, pointerType: type, bubbles: true, cancelable: true, button: 0, buttons: 1 });
        stage.dispatchEvent(stamped(e, t));
        expect(page).toHaveBeenCalledTimes(1);
        stage.dispatchEvent(pointer("pointermove", 700, 500, 2));
        expect(store.get(r.id)!.angle).toBe(0);
        cleanup();
        document.body.innerHTML = "";
      }
    });
  });
  it("OH45 (#13) : la levée d'un des deux doigts n'arrête pas le geste de l'autre : il continue de la déplacer", () => {
    const { store, steps } = setup();
    const r = store.pose("ruler", "p1", [200, 300], scale);
    const hit = hitOf(r.id);
    hit.dispatchEvent(pointer("pointerdown", 300, 360, 1));
    hit.dispatchEvent(pointer("pointerdown", 500, 360, 2));
    hit.dispatchEvent(pointer("pointermove", 400, 260, 1));
    hit.dispatchEvent(pointer("pointermove", 400, 460, 2));
    hit.dispatchEvent(pointer("pointerup", 400, 460, 2));
    const mid = store.get(r.id)!;
    expect(mid.angle).toBe(270);
    hit.dispatchEvent(pointer("pointermove", 450, 290, 1));
    expect(store.get(r.id)!.x).toBeCloseTo(mid.x + 50, 9);
    expect(store.get(r.id)!.y).toBeCloseTo(mid.y + 30, 9);
    hit.dispatchEvent(pointer("pointerup", 450, 290, 1));
    expect(store.get(r.id)!.angle).toBe(270);
    expect(steps).toHaveLength(2);
  });
  it("OH45 (DA-2, S1) : rotation à un doigt par la poignée : l'étape défaite rend l'instrument d'avant le toucher", () => {
    const { store, steps } = setup();
    const r = store.pose("ruler", "p1", [200, 300], scale);
    const shapes = defOf("ruler").hitShapes(r, { zoom: 1, scale });
    const handle = shapes.find((s) => s.zone === "rotate")!;
    const c: Pt =
      handle.kind === "disc"
        ? handle.c
        : [handle.pts.reduce((a, p) => a + p[0], 0) / handle.pts.length, handle.pts.reduce((a, p) => a + p[1], 0) / handle.pts.length];
    const body = document.querySelectorAll(`[data-instrument="${r.id}"] .rb-instrument-hit`)[shapes.findIndex((s) => s.zone === "body")]!;
    const [dx, dy] = [c[0] - 200, c[1] - 300];
    body.dispatchEvent(pointer("pointerdown", c[0], c[1]));
    body.dispatchEvent(pointer("pointermove", (c[0] + 200 - dy) / 2, (c[1] + 300 + dx) / 2));
    body.dispatchEvent(pointer("pointermove", 200 - dy, 300 + dx));
    body.dispatchEvent(pointer("pointerup", 200 - dy, 300 + dx));
    const turned = store.get(r.id)!;
    expect(turned.angle).toBe(270);
    expect(steps).toHaveLength(2);
    steps[1]!.undo();
    expect(store.get(r.id)).toEqual(r);
    steps[1]!.redo();
    expect(store.get(r.id)).toEqual(turned);
  });
  it("OH45 (DA-2, #13) : rotation à deux doigts : l'étape défaite rend l'instrument d'avant le premier toucher", () => {
    const { store, steps } = setup();
    const r = store.pose("ruler", "p1", [200, 300], scale);
    const hit = hitOf(r.id);
    hit.dispatchEvent(pointer("pointerdown", 300, 360, 1));
    hit.dispatchEvent(pointer("pointerdown", 500, 360, 2));
    hit.dispatchEvent(pointer("pointermove", 400, 260, 1));
    hit.dispatchEvent(pointer("pointermove", 400, 460, 2));
    hit.dispatchEvent(pointer("pointerup", 400, 460, 2));
    hit.dispatchEvent(pointer("pointerup", 400, 260, 1));
    const turned = store.get(r.id)!;
    expect(turned.angle).toBe(270);
    expect(steps).toHaveLength(2);
    steps[1]!.undo();
    expect(store.get(r.id)).toEqual(r);
    steps[1]!.redo();
    expect(store.get(r.id)).toEqual(turned);
  });
  it("OH45 : un second doigt hors de l'instrument ne le fait pas tourner", () => {
    const { store, stage } = setup();
    const r = store.pose("ruler", "p1", [200, 300], scale);
    const hit = hitOf(r.id);
    hit.dispatchEvent(pointer("pointerdown", 600, 360, 1));
    stage.dispatchEvent(pointer("pointerdown", 600, 700, 2));
    stage.dispatchEvent(pointer("pointermove", 700, 800, 2));
    hit.dispatchEvent(pointer("pointermove", 630, 360, 1));
    hit.dispatchEvent(pointer("pointerup", 630, 360, 1));
    expect(store.get(r.id)!.angle).toBe(0);
    expect(store.get(r.id)!.x).toBe(230);
  });
  it("OH45 (#5, #14) : un appui sur la poignée, même reçu par le chemin du corps, tourne la règle autour du zéro", () => {
    const { store } = setup();
    const r = store.pose("ruler", "p1", [200, 300], scale);
    const shapes = defOf("ruler").hitShapes(r, { zoom: 1, scale });
    const handle = shapes.find((s) => s.zone === "rotate")!;
    const c: Pt =
      handle.kind === "disc"
        ? handle.c
        : [handle.pts.reduce((a, p) => a + p[0], 0) / handle.pts.length, handle.pts.reduce((a, p) => a + p[1], 0) / handle.pts.length];
    const body = document.querySelectorAll(`[data-instrument="${r.id}"] .rb-instrument-hit`)[shapes.findIndex((s) => s.zone === "body")]!;
    const [dx, dy] = [c[0] - 200, c[1] - 300];
    body.dispatchEvent(pointer("pointerdown", c[0], c[1]));
    body.dispatchEvent(pointer("pointermove", 200 - dy, 300 + dx));
    body.dispatchEvent(pointer("pointerup", 200 - dy, 300 + dx));
    expect(store.get(r.id)!.angle).toBe(270);
    expect(store.get(r.id)!.x).toBeCloseTo(200, 9);
    expect(store.get(r.id)!.y).toBeCloseTo(300, 9);
  });
  it("OH45 : un appui sur la page hors de tout instrument retire le choix (instrument toujours posé) et garde son effet normal", () => {
    const { store, stage, mount } = setup();
    const r = store.pose("ruler", "p1", [200, 300], scale);
    expect(store.chosen()).toBe(r.id);
    const seen: boolean[] = [];
    mount.addEventListener("pointerdown", (e) => void seen.push(e.defaultPrevented));
    stage.dispatchEvent(pointer("pointerdown", 900, 700));
    expect(store.chosen()).toBeNull();
    expect(store.get(r.id)).not.toBeNull();
    expect(seen).toEqual([false]);
  });
  it("OH45 : un appui sur l'instrument garde le choix ; le focus qui le quitte ne change rien", () => {
    const { store } = setup();
    const r = store.pose("ruler", "p1", [200, 300], scale);
    hitOf(r.id).dispatchEvent(pointer("pointerdown", 600, 360));
    expect(store.chosen()).toBe(r.id);
    gOf(r.id).dispatchEvent(new FocusEvent("focusout", { bubbles: true }));
    expect(store.chosen()).toBe(r.id);
  });
  it("OH45 (#17) : un stylet trace : un doigt sur la règle la tient sans la bouger, et la choisit", () => {
    const { store, steps } = setup({ pen: true });
    const r = store.pose("ruler", "p1", [200, 300], scale);
    store.choose(null);
    const hit = hitOf(r.id);
    hit.dispatchEvent(pointer("pointerdown", 600, 360));
    hit.dispatchEvent(pointer("pointermove", 650, 360));
    hit.dispatchEvent(pointer("pointerup", 650, 360));
    expect(store.get(r.id)!.x).toBe(200);
    expect(store.chosen()).toBe(r.id);
    expect(steps).toHaveLength(1);
  });
  it("OH45 (#17) : un doigt qui tient déjà la règle ne la bouge plus dès qu'un stylet trace, et reprend sans saut", () => {
    const { store, steps, pen } = setup();
    const r = store.pose("ruler", "p1", [200, 300], scale);
    const hit = hitOf(r.id);
    hit.dispatchEvent(pointer("pointerdown", 600, 360));
    hit.dispatchEvent(pointer("pointermove", 625, 360));
    expect(store.get(r.id)!.x).toBe(225);
    pen.on = true;
    hit.dispatchEvent(pointer("pointermove", 700, 380));
    expect([store.get(r.id)!.x, store.get(r.id)!.y]).toEqual([225, 300]);
    pen.on = false;
    hit.dispatchEvent(pointer("pointermove", 710, 380));
    hit.dispatchEvent(pointer("pointerup", 710, 380));
    expect([store.get(r.id)!.x, store.get(r.id)!.y]).toEqual([235, 300]);
    expect(steps).toHaveLength(2);
  });
  it("OH45 (#17) : molette au-dessus d'une règle : rendue au moteur", () => {
    const { store, wheel } = setup();
    const r = store.pose("ruler", "p1", [200, 300], scale);
    // happy-dom : `WheelEvent` ne porte pas les champs de `MouseEvent` (position, Ctrl) qu'un navigateur lui donne.
    const e = new WheelEvent("wheel", { deltaY: 100, clientX: 300, clientY: 350, ctrlKey: true, bubbles: true, cancelable: true });
    Object.defineProperties(e, { clientX: { value: 300 }, clientY: { value: 350 }, ctrlKey: { value: true }, metaKey: { value: false } });
    hitOf(r.id).dispatchEvent(e);
    expect(e.defaultPrevented).toBe(true);
    expect(wheel).toHaveBeenCalledWith(expect.objectContaining({ x: 300, y: 350, deltaY: 100, ctrlKey: true }));
  });
  it("OH45 (#16) : clic droit : choisie, aucun menu natif", () => {
    const { store } = setup();
    const r = store.pose("ruler", "p1", [200, 300], scale);
    store.choose(null);
    const e = new MouseEvent("contextmenu", { bubbles: true, cancelable: true });
    hitOf(r.id).dispatchEvent(e);
    expect(e.defaultPrevented).toBe(true);
    expect(store.chosen()).toBe(r.id);
  });
  it("OH45 : sans instrument posé, la couche ne prend rien à la page : ni appui, ni molette, ni touche, ni guide", () => {
    const { stage, mount, source } = setup();
    const root = document.querySelector<HTMLElement>("[data-instruments]")!;
    expect(root.style.pointerEvents).toBe("none");
    expect(root.querySelector("svg")!.getAttribute("pointer-events")).toBe("none");
    expect(root.querySelectorAll("[data-instrument], .rb-instrument-hit")).toHaveLength(0);
    const seen: string[] = [];
    for (const t of ["pointerdown", "wheel", "keydown", "contextmenu"]) mount.addEventListener(t, (e) => void seen.push(`${t}:${e.defaultPrevented}`));
    stage.dispatchEvent(pointer("pointerdown", 400, 310));
    stage.dispatchEvent(new WheelEvent("wheel", { deltaY: 100, bubbles: true, cancelable: true }));
    stage.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true }));
    stage.dispatchEvent(new MouseEvent("contextmenu", { bubbles: true, cancelable: true }));
    expect(seen).toEqual(["pointerdown:false", "wheel:false", "keydown:false", "contextmenu:false"]);
    expect(source()(1, sample(400, 310), "pen")).toBeNull();
  });
  it("OH45 (#5) : graduations nettes : traits posés sur les pixels de l'appareil, fins, redessinés à chaque caméra", () => {
    const dpr0 = window.devicePixelRatio;
    Object.defineProperty(window, "devicePixelRatio", { value: 1.5, configurable: true });
    try {
      const { store, cam, moveCamera } = setup();
      const r = store.pose("ruler", "p1", [200, 300], scale);
      const ticks = (): Element[] => [...gOf(r.id).querySelectorAll(".rb-instrument-tick")];
      const expected = (dpr: number): string[] =>
        defOf("ruler")
          .paint(store.get(r.id)!, { zoom: cam.zoom, scale, camera: { ...cam }, dpr, chosen: store.chosen() === r.id, guidedEdge: null })
          .flatMap((p) => (p.tag === "path" && p.cls === "tick" ? [p.d] : []));
      for (const c of [{ zoom: 1, tx: 0, ty: 0 }, { zoom: 2.5, tx: 0.3, ty: 0.7 }, { zoom: 0.37, tx: 11.1, ty: -4.45 }]) {
        moveCamera(c);
        expect(expected(1.5)).not.toEqual(expected(1));
        expect(ticks().map((t) => t.getAttribute("d"))).toEqual(expected(1.5));
        for (const t of ticks()) expect(Number(t.getAttribute("stroke-width"))).toBeCloseTo(lineWidthPx(1.5) / 1.5, 9);
      }
    } finally {
      Object.defineProperty(window, "devicePixelRatio", { value: dpr0, configurable: true });
    }
  });
  it("OH45 (#30) : flèches 1 mm, Maj 1 cm, Ctrl+→ 15°, + un cm, une étape par appui, annoncé", () => {
    const { store, steps } = setup();
    const r = store.pose("ruler", "p1", [200, 300], scale);
    const g = gOf(r.id);
    for (let k = 0; k < 3; k++) press(g, "ArrowRight");
    expect(store.get(r.id)!.x).toBeCloseTo(200 + 3 * mm, 9);
    press(g, "ArrowRight", { shiftKey: true });
    expect(store.get(r.id)!.x).toBeCloseTo(200 + 13 * mm, 9);
    const turn = press(g, "ArrowRight", { ctrlKey: true });
    expect(store.get(r.id)!.angle).toBe(15);
    expect(turn.defaultPrevented).toBe(true);
    press(g, "+");
    expect(store.get(r.id)!.size).toBeCloseTo(160 * mm, 9);
    expect(steps).toHaveLength(7);
    expect(document.querySelector("[data-instrument-live]")!.textContent).toContain("Règle");
    expect(INSTRUMENT_KEYS.has("Enter") && INSTRUMENT_KEYS.has("Tab") && INSTRUMENT_KEYS.has("ArrowLeft")).toBe(true);
  });
  it("OH45 (#30) : les touches de l'instrument s'arrêtent à lui ; Ctrl+Z, Ctrl+Y et les lettres d'outil remontent", () => {
    const { store, mount } = setup();
    const r = store.pose("ruler", "p1", [200, 300], scale);
    const up: string[] = [];
    mount.addEventListener("keydown", (e) => void up.push(`${e.ctrlKey ? "Ctrl+" : ""}${e.key}${e.defaultPrevented ? "!" : ""}`));
    const g = gOf(r.id);
    for (const k of ["ArrowRight", "ArrowUp", "Enter", "+", "-", " "]) press(g, k);
    press(g, "ArrowLeft", { ctrlKey: true });
    press(g, "ArrowRight", { metaKey: true });
    press(g, "z", { ctrlKey: true });
    press(g, "y", { ctrlKey: true });
    press(g, "p");
    press(g, "e");
    expect(up).toEqual(["Ctrl+z", "Ctrl+y", "p", "e"]);
  });
  it("OH45 (#30) : Entrée trace le bord gradué ; Maj+Entrée puis Entrée : l'autre bord ; Suppr range", () => {
    const { store, commitTrace } = setup();
    const r = store.pose("ruler", "p1", [200, 300], scale);
    const g = gOf(r.id);
    press(g, "Enter");
    const a = commitTrace.mock.calls[0]![0];
    for (let k = 1; k < a.length; k += 3) expect(a[k]).toBeCloseTo(300, 9);
    press(g, "Enter", { shiftKey: true });
    press(g, "Enter");
    const b = commitTrace.mock.calls[1]![0];
    expect(b[1]).toBeGreaterThan(300 + 100);
    press(g, "Delete");
    expect(store.all()).toHaveLength(0);
  });
  it("OH45 (#30) : Tab passe à l'instrument suivant ; après le dernier, Tab sort", () => {
    const { store } = setup();
    const a = store.pose("ruler", "p1", [200, 300], scale);
    const b = store.pose("compass", "p1", [600, 500], scale);
    store.choose(a.id);
    const first = press(gOf(a.id), "Tab");
    expect(first.defaultPrevented).toBe(true);
    expect(store.chosen()).toBe(b.id);
    expect(press(gOf(b.id), "Tab").defaultPrevented).toBe(false);
  });
  it("OH45 (DA-3) : un appui à 10 px dedans du bord gradué rend un guide qui projette sur le bord", () => {
    const { store, source } = setup();
    store.pose("ruler", "p1", [200, 300], scale);
    const guide = source()(1, sample(400, 310), "touch");
    expect(guide).not.toBeNull();
    expect(guide!.project(sample(450, 322)).y).toBeCloseTo(300, 9);
    expect(guide!.project(sample(5000, 322)).x).toBeCloseTo(200 + 150 * mm, 6);
    expect(document.querySelector(".rb-instrument-edge-guided")).not.toBeNull();
    guide!.done?.();
    expect(document.querySelector(".rb-instrument-edge-guided")).toBeNull();
  });
  it("OH45 : un appui à 40 px du bord ne rend aucun guide ; sans instrument, aucun guide", () => {
    const { store, source } = setup();
    expect(source()(1, sample(400, 290), "touch")).toBeNull();
    store.pose("ruler", "p1", [200, 300], scale);
    expect(source()(1, sample(400, 260), "touch")).toBeNull();
  });
  it("OH45 (#12) : pipette ouverte : Entrée ne trace pas, l'avis le dit", () => {
    const { store, commitTrace, notify } = setup({ blocked: true });
    const r = store.pose("ruler", "p1", [200, 300], scale);
    press(gOf(r.id), "Enter");
    expect(commitTrace).not.toHaveBeenCalled();
    expect(notify).toHaveBeenCalledWith(TRACE_BLOCKED_TEXT);
  });
  it("OH45 (#8, #23) : crayon du compas tourné d'un tour : un cercle fermé, étape de rotation avant le tracé", () => {
    const { store, log, commitTrace } = setup();
    const c = store.pose("compass", "p1", [500, 400], scale);
    const r = c.size;
    const at = (deg: number): [number, number] => [500 + r * Math.cos((deg * Math.PI) / 180), 400 - r * Math.sin((deg * Math.PI) / 180)];
    const hit = document.querySelectorAll(`[data-instrument="${c.id}"] .rb-instrument-hit`)[1]!;
    hit.dispatchEvent(pointer("pointerdown", ...at(0)));
    for (let d = 30; d <= 390; d += 30) hit.dispatchEvent(pointer("pointermove", ...at(d)));
    expect(document.querySelector(".rb-instrument-preview")).not.toBeNull();
    hit.dispatchEvent(pointer("pointerup", ...at(390)));
    expect(log).toEqual(["side", "side", "trace"]);
    const pts = commitTrace.mock.calls[0]![0];
    expect(pts[0]).toBeCloseTo(pts[pts.length - 3]!, 6);
    expect(pts[1]).toBeCloseTo(pts[pts.length - 2]!, 6);
    expect(document.querySelector(".rb-instrument-preview")).toBeNull();
  });
});

it("OS11 (U3-1, U3-2) : sans instrument, ni la pose du stylet ni un état émis ne recalculent l'état ou la mise en page", () => {
  const cbs: ((s: { page: string }) => void)[] = [];
  const state = vi.fn(() => ({ page: "p1" }));
  let source: StrokeGuideSource | null = null;
  const engine = {
    camera: () => ({ zoom: 1, tx: 0, ty: 0 }), onCamera: () => () => undefined, state, onState: (cb: (s: { page: string }) => void) => (cbs.push(cb), () => undefined),
    wheel: vi.fn(), setStrokeGuide: (fn: StrokeGuideSource | null) => void (source = fn), commitTrace: vi.fn(), traceStyle: () => ({ color: "#000000", width: 4 }), traceBlocked: () => false,
  } as unknown as InstrumentEngine;
  const mount = document.createElement("main");
  const stage = document.createElement("div");
  document.body.append(mount, stage);
  const store = createInstrumentStore({ engine: { pushSideStep: () => undefined }, prefs: DEFAULT_PREFS, savePrefs: () => undefined });
  const doc = { page: () => null, snapPoint: () => null } as unknown as ToolContext["doc"];
  render(() => <InstrumentLayer engine={() => engine} doc={() => doc} stage={() => stage} mount={mount} store={() => store} penInContact={() => false} />);
  state.mockClear();
  const layout = vi.spyOn(stage, "getBoundingClientRect");
  for (const cb of cbs) cb({ page: "p2" });
  expect(source!(1, sample(10, 10), "pen")).toBeNull();
  expect([state.mock.calls.length, layout.mock.calls.length]).toEqual([0, 0]);
  // La page émise est bien celle qui compte : un instrument de « p2 » se montre.
  const r = store.pose("ruler", "p2", [200, 300], scale);
  expect(gOf(r.id)).not.toBeNull();
  expect(layout).toHaveBeenCalled();
});

it("OS11 : page changée pendant qu'un autre onglet est montré : au retour, les instruments de la page montrée, pas ceux d'avant", () => {
  const pages = ["p1", "x"];
  const engines = pages.map((_p, i) => ({
    camera: () => ({ zoom: 1, tx: 0, ty: 0 }), onCamera: () => () => undefined, state: () => ({ page: pages[i] }), onState: () => () => undefined,
    wheel: vi.fn(), setStrokeGuide: vi.fn(), commitTrace: vi.fn(), traceStyle: () => ({ color: "#000000", width: 4 }), traceBlocked: () => false,
  })) as unknown as InstrumentEngine[];
  const [tab, setTab] = createSignal(0);
  const mount = document.createElement("main");
  const stage = document.createElement("div");
  document.body.append(mount, stage);
  const store = createInstrumentStore({ engine: { pushSideStep: () => undefined }, prefs: DEFAULT_PREFS, savePrefs: () => undefined });
  const doc = { page: () => null, snapPoint: () => null } as unknown as ToolContext["doc"];
  render(() => <InstrumentLayer engine={() => engines[tab()]!} doc={() => doc} stage={() => stage} mount={mount} store={() => store} penInContact={() => false} />);
  const r = store.pose("ruler", "p1", [200, 300], scale);
  expect(gOf(r.id)).not.toBeNull();
  setTab(1);
  pages[0] = "p2";
  setTab(0);
  expect(gOf(r.id)).toBeNull();
});

describe("OS13 (U3-5, U3-9) : instruments", () => {
  it("U3-9 : un glisser mesure la scène une fois, pas à chaque mouvement", () => {
    const { store, stage } = setup();
    const r = store.pose("ruler", "p1", [200, 300], scale);
    const measure = vi.fn(() => new DOMRect(0, 0, 1000, 800));
    stage.getBoundingClientRect = measure;
    const hit = hitOf(r.id);
    hit.dispatchEvent(pointer("pointerdown", 200, 300));
    for (const x of [210, 220, 230, 240]) hit.dispatchEvent(pointer("pointermove", x, 300));
    expect(measure).toHaveBeenCalledTimes(1); // à l'appui seulement ; le relâché relit la mise en page une fois libre
    hit.dispatchEvent(pointer("pointerup", 240, 300));
  });
  it("U3-5 : instrument retiré sous le doigt puis remis par Annuler : un doigt le déplace encore, sans le tourner", () => {
    const { store, steps } = setup();
    const r = store.pose("ruler", "p1", [200, 300], scale);
    hitOf(r.id).dispatchEvent(pointer("pointerdown", 200, 300, 7));
    store.remove(r.id);
    steps.at(-1)!.undo();
    const before = store.get(r.id)!;
    const hit = hitOf(r.id);
    hit.dispatchEvent(pointer("pointerdown", 200, 300, 8));
    hit.dispatchEvent(pointer("pointermove", 260, 340, 8));
    expect(store.get(r.id)!.angle).toBe(before.angle);
    expect(store.get(r.id)!.x).toBeCloseTo(before.x + 60);
  });
});
