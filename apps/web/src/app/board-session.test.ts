// @vitest-environment happy-dom
/**
 * Session d'un onglet (T93, CL5b-1, CL5b-2) : une scène, deux canvas, un moteur, une zone de texte par onglet ; un
 * seul jeu d'ids dans la page (celui de la session active) ; `dispose` rend le contexte WebGL2 et vide le DOM.
 */
import { frameTemplateFor } from "../engine/frame-template";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Camera } from "../engine/camera";
import { createAssetStore } from "../core/asset-store";
import { realCore } from "../test-support/real-core";
import { detectSupport } from "../engine/input/support";
import { FakeGL } from "../engine/render/fake-gl";
import type { PdfEngine, PdfFile, TileBitmap } from "../engine/render/pdf-port";
import { createSettingsStore, echelonsTag, parseSettings, type ParsedSettings } from "../engine/settings";
import { readSelection, readText, setSelection } from "./rich-dom";
import type { WorkerLike } from "../platform/sheet-reader";
import { stageTags } from "./stage-tags";
import { createInstrumentHost } from "./instrument-host";
import { DEFAULT_PREFS } from "../instruments/model";
import { createBoardSession, createSharedItemStyle, type SessionShared } from "./board-session";
import { DEFAULT_ITEM_STYLE, type ItemStyle } from "../engine/item-style";
import { defaultSolid, solidGlb, solidNet, SOLID_NO_WEBGL, UNFOLD_ONLY_NOTE, type SolidSpec } from "../engine/maths/solids";
import type { ModelViewLoader } from "../platform/model-view";
import { DEFAULT_MODEL3D_PITCH, DEFAULT_MODEL3D_YAW } from "../core/api";
import { createModelViewLoader, snapshotSize, type ModelView, type PixelSize } from "../platform/model-view";
import { encodePng } from "../platform/png-encode";
import { withPngText } from "../platform/png-text";
import { ACTIVITY_KEY } from "../activities/activity-file";
import { createUnfoldTarget } from "../ui/unfold-target";
import { FILL_ABANDONED_MESSAGE, FILL_NO_RUNNER, fillFailure } from "./image-fill";

// OI81-L2 : happy-dom n'a pas `Path2D`. Le vrai cœur rend un contour de trait que le rendu Canvas2D trace dans un
// `Path2D` dès qu'une image passe (selon le minutage, sous charge) ; le faux n'en rendait pas. Chemin muet, par fichier.
globalThis.Path2D ??= class {
  moveTo(): void {}
  lineTo(): void {}
  closePath(): void {}
} as unknown as typeof Path2D;

/** Caméras reçues par `follow` de chaque zone de texte créée (le module réel, enveloppé). */
const follows = vi.hoisted(() => [] as Camera[]);
vi.mock("./text-editor", async (importOriginal) => {
  const m = await importOriginal<typeof import("./text-editor")>();
  return {
    ...m,
    createTextEditor: (...args: Parameters<typeof m.createTextEditor>) => {
      const editor = m.createTextEditor(...args);
      const follow = editor.follow.bind(editor);
      (editor as { follow: (c: Camera) => void }).follow = (c) => {
        follows.push(c);
        follow(c);
      };
      return editor;
    },
  };
});

/** Faux contexte 2D : toute méthode est un no-op (happy-dom ne fournit pas de contexte). */
function fake2d(canvas: HTMLCanvasElement): unknown {
  // measureText rend des mesures, comme un vrai contexte (le nom d'un cadre se mesure, OI68).
  const target: Record<string | symbol, unknown> = { canvas, measureText: (s: string) => ({ width: s.length * 7 }) };
  return new Proxy(target, {
    get: (t, k) => (k in t ? t[k] : k === "then" ? undefined : () => undefined),
    set: (t, k, v) => {
      t[k] = v;
      return true;
    },
  });
}

type Makers = Partial<Record<"2d" | "webgl2", (c: HTMLCanvasElement) => unknown>>;

/** Pose les contextes du genre demandé sur tous les canvas ; rend la restauration. */
function stubGetContext(makers: Makers): () => void {
  const made = new WeakMap<HTMLCanvasElement, Map<string, unknown>>();
  const spy = vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockImplementation(function (
    this: HTMLCanvasElement,
    kind: string,
  ) {
    const make = makers[kind as keyof Makers];
    if (!make) return null;
    let byKind = made.get(this);
    if (!byKind) made.set(this, (byKind = new Map()));
    if (!byKind.has(kind)) byKind.set(kind, make(this));
    return byKind.get(kind);
  } as never);
  return () => spy.mockRestore();
}

const IDS = ["stage", "scene", "interaction", "texte-edition"];
/** Sondé une fois, avant tout faux contexte (detectSupport ouvre un canvas 2D). */
const SUPPORT = detectSupport();

let container: HTMLDivElement;
let shared: SessionShared;
let restore: () => void = () => undefined;

function sharedWith(parsed: ParsedSettings): SessionShared {
  return {
    container,
    settings: createSettingsStore(parsed.settings),
    parsed,
    support: SUPPORT,
    measure: (s, size) => s.length * size * 0.6,
    coreVersion: "core-test-1",
  };
}

/** Échelon 4 actif, comme au démarrage avec l'adresse qui le demande (lu par la session dans `parsed`). */
function webglOn(): SessionShared {
  const parsed = parseSettings("");
  return sharedWith({ ...parsed, settings: { ...parsed.settings, webgl: "on" } });
}

beforeEach(() => {
  document.body.innerHTML = "";
  container = document.createElement("div");
  document.body.append(container);
  shared = sharedWith(parseSettings(""));
  follows.length = 0;
  restore = stubGetContext({ "2d": fake2d });
});

afterEach(() => {
  restore();
  vi.restoreAllMocks();
});

describe("createBoardSession (T93)", () => {
  it("mousedown empêché aussi pour l'outil Tableau (C10a)", async () => {
    const s = await createBoardSession(realCore.blank(), shared);
    const down = (): boolean => {
      const e = new MouseEvent("mousedown", { bubbles: true, cancelable: true });
      s.stage.dispatchEvent(e);
      return e.defaultPrevented;
    };
    s.engine.setTool("table");
    expect(down()).toBe(true);
    s.engine.setTool("select");
    expect(down()).toBe(false);
  });

  it("outil Tableau : grille, saisie, Tab (C10a) — clic dans le vide, 2 × 2 choisi, Tab va à l'outil Tableau", async () => {
    const s = await createBoardSession(realCore.blank(), shared);
    s.activate();
    s.engine.setTool("table");
    const c = s.engine.camera();
    const [sx, sy] = [200 * c.zoom + c.tx, 150 * c.zoom + c.ty];
    s.engine.sink.begin(1, "table", [{ x: sx, y: sy, pressure: 0.5, tiltX: 0, tiltY: 0, t: 0 }]);
    s.engine.sink.close(1, "end");
    const picker = container.querySelector<HTMLElement>(".rb-table-picker");
    expect(picker?.hidden).toBe(false);
    picker!.querySelector<HTMLButtonElement>('button[data-cols="2"][data-rows="2"]')!.click();
    expect(s.stage.dataset["table"]).toBe("2x2@0,0");
    const area = document.getElementById("texte-edition") as HTMLElement;
    expect(area.hidden).toBe(false);
    const tab = new KeyboardEvent("keydown", { key: "Tab", bubbles: true, cancelable: true });
    area.dispatchEvent(tab);
    expect(tab.defaultPrevented).toBe(true);
    expect(s.stage.dataset["table"]).toBe("2x2@0,1");
    s.deactivate();
    expect(picker?.hidden).toBe(true);
    s.dispose();
    expect(container.querySelector(".rb-table-picker")).toBeNull();
  });

  it("outil Pot (C6a) : un clic dans le vide colore le fond de la page (fabrique branchée, rouge par défaut)", async () => {
    const doc = realCore.blank();
    const s = await createBoardSession(doc, shared);
    s.activate();
    s.engine.setTool("fill");
    const c = s.engine.camera();
    const [sx, sy] = [1500 * c.zoom + c.tx, 900 * c.zoom + c.ty];
    s.engine.sink.begin(1, "fill", [{ x: sx, y: sy, pressure: 0.5, tiltX: 0, tiltY: 0, t: 0 }]);
    s.engine.sink.close(1, "end");
    expect(doc.page(doc.pageIds()[0] ?? "")?.background).toBe("#dc2626");
    s.dispose();
  });

  /** Le navigateur insère `s` à la sélection de la zone (DOM aplati), place le curseur après, puis émet `input`. */
  const typeIn = (zone: HTMLElement, s: string): void => {
    const sel = readSelection(zone) ?? { start: 0, end: 0 };
    const t = readText(zone);
    zone.textContent = t.slice(0, sel.start) + s + t.slice(sel.end);
    setSelection(zone, sel.start + s.length, sel.start + s.length);
    zone.dispatchEvent(new InputEvent("input", { bubbles: true, inputType: "insertText", data: s }));
  };

  it("session — texte riche (C7b) : outil Texte, la zone est un contenteditable ; Ctrl+B publie textFormat ; Échap : null", async () => {
    const s = await createBoardSession(realCore.blank(), shared);
    s.activate();
    s.engine.setTool("text");
    const c = s.engine.camera();
    s.engine.sink.begin(1, "text", [{ x: 200 * c.zoom + c.tx, y: 150 * c.zoom + c.ty, pressure: 0.5, tiltX: 0, tiltY: 0, t: 0 }]);
    s.engine.sink.close(1, "end");
    const zone = document.getElementById("texte-edition") as HTMLElement;
    expect([zone.hidden, zone.getAttribute("contenteditable")]).toEqual([false, "true"]);
    expect(s.engine.state().textFormat).toMatchObject({ bold: false });
    zone.dispatchEvent(new KeyboardEvent("keydown", { key: "b", ctrlKey: true, bubbles: true, cancelable: true }));
    expect(s.engine.state().textFormat?.bold).toBe(true);
    zone.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true }));
    expect(s.engine.state().textFormat).toBeNull();
    s.dispose();
  });

  it("session — texte riche (C7b) : cellule, Ctrl+B puis « Total », Tab : SetTableCell en gras (S1)", async () => {
    const doc = realCore.blank();
    const s = await createBoardSession(doc, shared);
    s.activate();
    s.engine.setTool("table");
    const c = s.engine.camera();
    s.engine.sink.begin(1, "table", [{ x: 200 * c.zoom + c.tx, y: 150 * c.zoom + c.ty, pressure: 0.5, tiltX: 0, tiltY: 0, t: 0 }]);
    s.engine.sink.close(1, "end");
    container.querySelector<HTMLElement>(".rb-table-picker")!.querySelector<HTMLButtonElement>('button[data-cols="2"][data-rows="2"]')!.click();
    const zone = document.getElementById("texte-edition") as HTMLElement;
    zone.dispatchEvent(new KeyboardEvent("keydown", { key: "b", ctrlKey: true, bubbles: true, cancelable: true }));
    typeIn(zone, "Total");
    zone.dispatchEvent(new KeyboardEvent("keydown", { key: "Tab", bubbles: true, cancelable: true }));
    const id = doc.elementIds(doc.pageIds()[0] ?? "").at(-1) ?? "";
    const el = doc.element(id);
    if (el?.kind !== "table") throw new Error("tableau attendu");
    expect(el.table.cells[0]?.spans).toEqual([{ text: "Total", attrs: { bold: true } }]);
    expect(s.stage.dataset["table"]).toBe("2x2@0,1");
    s.dispose();
  });

  it("création qui échoue : aucune scène ne reste dans le conteneur, l'erreur est relancée", async () => {
    vi.stubGlobal(
      "ResizeObserver",
      class {
        constructor() {
          throw new Error("boum");
        }
      },
    );
    try {
      await expect(createBoardSession(realCore.blank(), shared)).rejects.toThrow("boum");
    } finally {
      vi.unstubAllGlobals();
    }
    expect(container.querySelectorAll(".rb-stage")).toHaveLength(0);
    expect(container.children).toHaveLength(0);
  });

  it("activate pose les ids #stage/#scene/#interaction/#texte-edition ; deactivate les retire et cache la scène", async () => {
    const s = await createBoardSession(realCore.blank(), shared);
    s.activate();
    expect(document.getElementById("stage")).toBe(s.stage);
    expect(s.stage.hidden).toBe(false);
    expect(document.getElementById("scene")?.parentElement).toBe(s.stage);
    expect(document.getElementById("interaction")).toBe(s.choice.interaction);
    expect(document.getElementById("texte-edition")).not.toBeNull();
    // CL4-2 : la zone de texte reste hors de la scène.
    expect(s.stage.contains(document.getElementById("texte-edition"))).toBe(false);
    s.deactivate();
    for (const id of IDS) expect(document.getElementById(id), id).toBeNull();
    expect(s.stage.hidden).toBe(true);
    expect(s.stage.classList.contains("rb-stage")).toBe(true);
    expect(s.stage.hasAttribute("data-tab")).toBe(true);
  });

  it("revue T12 (n° 2) : changer d'onglet pendant un Tracé : HUD caché, tracé terminé ouvert dans son onglet (comme un changement de page) ; « Terminer » n'écrit plus rien", async () => {
    const doc = realCore.blank();
    const page = doc.pageIds()[0]!;
    const a = await createBoardSession(doc, shared);
    a.activate();
    a.engine.setTool("trace");
    const c = a.engine.camera();
    const tapAt = (id: number, x: number, y: number, t: number): void => {
      a.engine.sink.begin(id, "trace", [{ x: x * c.zoom + c.tx, y: y * c.zoom + c.ty, pressure: 0.5, tiltX: 0, tiltY: 0, t }]);
      a.engine.sink.close(id, "end");
    };
    tapAt(1, 100, 100, 0);
    tapAt(2, 300, 100, 1000);
    const hud = container.querySelector<HTMLElement>(".rb-trace-hud")!;
    expect(hud.hidden).toBe(false);
    expect(doc.elementIds(page)).toHaveLength(0);
    const b = await createBoardSession(realCore.blank(), shared);
    a.deactivate();
    b.activate();
    expect(hud.hidden).toBe(true);
    expect(doc.elementIds(page)).toHaveLength(1);
    hud.querySelector<HTMLButtonElement>('[data-trace-action="finish"]')!.click();
    expect(doc.elementIds(page)).toHaveLength(1);
    for (const h of container.querySelectorAll<HTMLElement>(".rb-trace-hud")) expect(h.hidden).toBe(true);
    b.deactivate();
    a.activate();
    expect(hud.hidden).toBe(true);
  });

  it("deux sessions : un seul #stage, un seul #texte-edition", async () => {
    const a = await createBoardSession(realCore.blank(), shared);
    a.activate();
    // Une session créée pendant qu'une autre est active ne prend aucun id.
    const b = await createBoardSession(realCore.blank(), shared);
    b.deactivate();
    for (const id of IDS) expect(document.querySelectorAll(`#${id}`), id).toHaveLength(1);
    expect(document.getElementById("stage")).toBe(a.stage);
    expect(a.stage.contains(document.getElementById("scene"))).toBe(true);
    a.deactivate();
    b.activate();
    expect(document.getElementById("stage")).toBe(b.stage);
    expect(b.stage.contains(document.getElementById("scene"))).toBe(true);
    for (const id of IDS) expect(document.querySelectorAll(`#${id}`), id).toHaveLength(1);
    expect(container.querySelectorAll(".rb-stage")).toHaveLength(2);
    expect(a.stage.hidden).toBe(true);
    expect(a.engine).not.toBe(b.engine);
  });

  it("dispose : contexte WebGL2 perdu, scène retirée, document libéré", async () => {
    restore();
    const gl = new FakeGL();
    restore = stubGetContext({ "2d": fake2d, webgl2: () => gl });
    const doc = realCore.blank();
    const free = vi.spyOn(doc, "free");
    const on = webglOn();
    const s = await createBoardSession(doc, on);
    expect(s.choice.webgl).toBe(true);
    s.activate();
    s.dispose();
    expect(gl.log.filter((l) => l === "loseContext")).toHaveLength(1);
    expect(on.container.contains(s.stage)).toBe(false);
    expect(on.container.querySelector("#texte-edition, [contenteditable]")).toBeNull();
    for (const id of IDS) expect(document.getElementById(id), id).toBeNull();
    expect(free).toHaveBeenCalledTimes(1);
    expect(() => s.dispose()).not.toThrow(); // idempotent : free et loseContext toujours une fois
    expect(free).toHaveBeenCalledTimes(1);
    expect(gl.log.filter((l) => l === "loseContext")).toHaveLength(1);
  });

  it("dispose : le moteur ne publie plus rien, les réglages ne marquent plus la scène", async () => {
    const s = await createBoardSession(realCore.blank(), shared);
    // Prédiction basculée vers l'état opposé : la marque changerait si l'abonnement survivait.
    const flip = s.effective().prediction ? "off" : "on";
    s.dispose();
    const before = s.stage.dataset["echelons"];
    shared.settings.set({ ...shared.settings.get(), prediction: flip });
    expect(echelonsTag(s.effective())).not.toBe(before);
    expect(s.stage.dataset["echelons"]).toBe(before);
  });

  it("la zone de texte suit la caméra (onCamera → follow)", async () => {
    const s = await createBoardSession(realCore.blank(), shared);
    follows.length = 0;
    s.engine.view.zoomAt(10, 20, 2);
    expect(follows).toHaveLength(1);
    expect(follows[0]).toEqual(s.engine.camera());
  });

  it("attributs data-* de #stage publiés comme avant (elements, version, page, selection, bounds, tool, echelons)", async () => {
    const doc = realCore.blank();
    const s = await createBoardSession(doc, shared);
    const check = (): void => {
      const st = s.engine.state();
      const tags = stageTags(st);
      expect(s.stage.dataset["elements"]).toBe(String(st.elementCount));
      expect(s.stage.dataset["version"]).toBe(String(st.version));
      expect(s.stage.dataset["page"]).toBe(tags.page);
      expect(s.stage.dataset["selection"]).toBe(tags.selection);
      expect(s.stage.dataset["bounds"]).toBe(tags.bounds);
      expect(s.stage.dataset["tool"]).toBe(tags.tool);
      expect(s.stage.dataset["frames"]).toBe(tags.frames);
      expect(s.stage.dataset["frameRects"]).toBe(tags.frameRects);
    };
    check();
    expect(s.stage.dataset["echelons"]).toBe(echelonsTag(s.effective()));
    s.engine.setTool("hand");
    check();
    expect(s.stage.style.cursor).toBe("grab");
    expect(s.engine.addPage()).toBe(true);
    check();
  });

  it("OI68 data-frames et data-frame-rects : un cadre posé publie son nom et sa boîte au dixième", async () => {
    const s = await createBoardSession(realCore.blank(), { ...shared, frameTemplate: () => frameTemplateFor(realCore) });
    expect(s.stage.dataset["frames"]).toBe("");
    expect(s.stage.dataset["frameRects"]).toBe("");
    expect(s.engine.placeA4("portrait")).not.toBeNull();
    const tags = stageTags(s.engine.state());
    expect(tags.frames).toBe("Diapo 1");
    expect(s.stage.dataset["frames"]).toBe("Diapo 1");
    expect(s.stage.dataset["frameRects"]).toBe(tags.frameRects);
    expect(s.stage.dataset["frameRects"]).toMatch(/^-?\d+(\.\d)?,-?\d+(\.\d)?,-?\d+(\.\d)?,-?\d+(\.\d)?$/);
  });

  it("data-camera suit le zoom (zoomAt ×2 → zoom doublé à 3 décimales)", async () => {
    const s = await createBoardSession(realCore.blank(), shared);
    const z0 = s.engine.camera().zoom;
    s.engine.view.zoomAt(100, 50, 2);
    const c = s.engine.camera();
    expect(c.zoom).toBeCloseTo(z0 * 2, 9);
    expect(s.stage.dataset["camera"]).toBe(`${(z0 * 2).toFixed(3)},${c.tx.toFixed(1)},${c.ty.toFixed(1)}`);
    s.engine.view.panBy(12.34, -5.67);
    const p = s.engine.camera();
    expect(s.stage.dataset["camera"]).toBe(`${p.zoom.toFixed(3)},${p.tx.toFixed(1)},${p.ty.toFixed(1)}`);
  });

  it('webglcontextlost sur choice.interaction → data-webgl-perdu="1"', async () => {
    restore();
    const gl = new FakeGL();
    restore = stubGetContext({ "2d": fake2d, webgl2: () => gl });
    const s = await createBoardSession(realCore.blank(), webglOn());
    expect(s.choice.webgl).toBe(true);
    expect(s.stage.dataset["webglPerdu"]).toBeUndefined();
    s.choice.interaction.dispatchEvent(new Event("webglcontextlost"));
    expect(s.stage.dataset["webglPerdu"]).toBe("1");
  });

  it("OS12 (E3-5) : toile de scène rendue vide par une perte de contexte : la page est repeinte en entier", async () => {
    const s = await createBoardSession(realCore.blank(), shared);
    const seen = vi.fn();
    s.engine.onRedraw(seen);
    s.stage.querySelector("canvas")!.dispatchEvent(new Event("contextrestored"));
    expect(seen).toHaveBeenCalledTimes(1);
  });

  it("bench() : options.inkTrail suit trail.status, echelons = echelonsTag(effective()), coreVersion = shared.coreVersion", async () => {
    const s = await createBoardSession(realCore.blank(), shared);
    const b = s.bench();
    expect(b.sampler).toBe(s.sampler);
    expect(b.options).toEqual({
      coalesced: s.samplerOptions.coalesced,
      predicted: s.samplerOptions.predicted,
      raw: s.samplerOptions.raw,
      desynchronized: false, // OR91 : lu sur le contexte (ce faux canvas ne dit rien), plus écrit en dur
      inkTrail: s.trail.status === "on",
    });
    expect(b.coreVersion).toBe("core-test-1");
    expect(b.echelons()).toBe(echelonsTag(s.effective()));
    expect(b.environment).toEqual({
      userAgent: navigator.userAgent,
      devicePixelRatio: window.devicePixelRatio || 1,
      support: shared.support,
    });
    expect(b.frameDurations()).toEqual(s.engine.frameDurations());
    expect(typeof b.onLiveDrawn(() => undefined)).toBe("function");
    expect(Number.isNaN(Date.parse(b.now()))).toBe(false);
  });

  it("mousedown empêché seulement pour l'outil Texte (CL4-2)", async () => {
    const s = await createBoardSession(realCore.blank(), shared);
    const down = (): boolean => {
      const e = new MouseEvent("mousedown", { bubbles: true, cancelable: true });
      s.stage.dispatchEvent(e);
      return e.defaultPrevented;
    };
    s.engine.setTool("text");
    expect(down()).toBe(true);
    s.engine.setTool("pen");
    expect(down()).toBe(false);
  });

  it("dispose : aucun écouteur matchMedia restant", async () => {
    const live = new Set<() => void>();
    const spy = vi.spyOn(window, "matchMedia").mockImplementation(
      () =>
        ({
          addEventListener: (_t: string, cb: () => void) => live.add(cb),
          removeEventListener: (_t: string, cb: () => void) => live.delete(cb),
        }) as unknown as MediaQueryList,
    );
    try {
      const s = await createBoardSession(realCore.blank(), shared);
      expect(live.size).toBeGreaterThan(0);
      s.dispose();
      expect(live.size).toBe(0);
    } finally {
      spy.mockRestore();
    }
  });

  it("aucun écouteur posé sur window", async () => {
    const spy = vi.spyOn(window, "addEventListener");
    const s = await createBoardSession(realCore.blank(), shared);
    s.activate();
    s.deactivate();
    s.dispose();
    const kinds = spy.mock.calls.map((c) => c[0]);
    for (const k of ["keydown", "keyup", "blur"]) expect(kinds, k).not.toContain(k);
  });

  it("deactivate relâche les touches tenues (engine.releaseKeys)", async () => {
    const s = await createBoardSession(realCore.blank(), shared);
    s.activate();
    const space = { key: " ", ctrlKey: false, metaKey: false, shiftKey: false, altKey: false, isComposing: false, target: null };
    s.engine.key(space);
    expect(s.engine.panHeld()).toBe(true);
    s.deactivate();
    expect(s.engine.panHeld()).toBe(false);
  });

  it("T9 (M1, #21) : deactivate efface ce qui s'efface seul (laser, encre éphémère)", async () => {
    const s = await createBoardSession(realCore.blank(), shared);
    s.activate();
    const clear = vi.spyOn(s.engine, "clearFading");
    s.deactivate();
    expect(clear).toHaveBeenCalledTimes(1);
  });

  it("activate ajuste la taille par la case CSS de la scène (clientWidth, clientHeight), pas la fenêtre", async () => {
    const s = await createBoardSession(realCore.blank(), shared);
    Object.defineProperty(s.stage, "clientWidth", { configurable: true, value: 640 });
    Object.defineProperty(s.stage, "clientHeight", { configurable: true, value: 480 });
    const resize = vi.spyOn(s.engine, "resize");
    s.activate();
    expect(resize).toHaveBeenLastCalledWith(640, 480, window.devicePixelRatio || 1);
  });

  it("image du document : décodée depuis le magasin de l'onglet, bitmap fermé à dispose (R12, R16)", async () => {
    const doc = realCore.blank();
    const id = "cd".repeat(32);
    doc.apply({ type: "AddImage", page: doc.pageIds()[0]!, asset: { id, name: "a.png", mime: "image/png", size: 3 }, w: 10, h: 10, matrix: [1, 0, 0, 1, 0, 0] });
    const assets = createAssetStore();
    assets.adopt(id, new Blob([new Uint8Array([1, 2, 3])], { type: "image/png" }));
    const close = vi.fn();
    const decode = vi.fn(async (_b: Blob) => ({ width: 10, height: 10, close }) as unknown as ImageBitmap);
    const s = await createBoardSession(doc, { ...shared, decode }, assets);
    s.activate();
    await vi.waitFor(() => expect(decode).toHaveBeenCalledTimes(1));
    await new Promise((r) => setTimeout(r, 0));
    expect(Array.from(new Uint8Array(await decode.mock.calls[0]![0].arrayBuffer()))).toEqual([1, 2, 3]);
    s.dispose();
    expect(close).toHaveBeenCalledTimes(1);
  });

  it("S5 (I24) : module des pixels en échec : image brute, data-pixels=echec, message dans l'état, un seul Worker", async () => {
    vi.stubGlobal("createImageBitmap", vi.fn(async () => ({ width: 10, height: 10, close: vi.fn() })));
    try {
      const doc = realCore.blank();
      const page = doc.pageIds()[0]!;
      const asset = "cd".repeat(32);
      const el = doc.apply({ type: "AddImage", page, asset: { id: asset, name: "a.png", mime: "image/png", size: 3 }, w: 10, h: 10, matrix: [1, 0, 0, 1, 0, 0] }).ids[0]!;
      doc.apply({ type: "SetImageParams", id: el, params: { brightness: 20 }, matrix: [1, 0, 0, 1, 0, 0] });
      const assets = createAssetStore();
      assets.adopt(asset, new Blob([new Uint8Array([1, 2, 3])], { type: "image/png" }));
      const decode = vi.fn(async (_b: Blob) => ({ width: 10, height: 10, close: vi.fn() }) as unknown as ImageBitmap);
      const spawn = vi.fn((): WorkerLike => {
        const w: WorkerLike = {
          onmessage: null,
          onerror: null,
          postMessage: (m) => queueMicrotask(() => w.onmessage?.({ data: { id: (m as { id: number }).id, error: "module de calcul de l'image indisponible" } })),
          terminate: vi.fn(),
        };
        return w;
      });
      const s = await createBoardSession(doc, { ...shared, decode, pixels: spawn }, assets);
      s.activate();
      await vi.waitFor(() => expect(s.stage.dataset["pixels"]).toBe("echec"), { timeout: 5000 });
      expect(s.engine.state().error).toBe("retouches de l'image non affichées : module de calcul de l'image indisponible");
      expect(spawn).toHaveBeenCalledTimes(1);
      s.dispose();
    } finally {
      vi.unstubAllGlobals();
    }
  });
});

describe("session — fond PDF (C12, PF15)", () => {
  const PDF = { id: "ef".repeat(32), name: "a.pdf", mime: "application/pdf", size: 5 };
  function pdfEngine() {
    const close = vi.fn();
    const destroy = vi.fn();
    const renderTile = vi.fn(async (_index: number, ..._rest: unknown[]) => ({ close }) as unknown as TileBitmap);
    const open = vi.fn(async (_b: Blob): Promise<PdfFile> => ({ pageCount: 1, pageSize: async () => ({ w: 612, h: 792 }), renderTile, destroy }));
    return { engine: { open } satisfies PdfEngine, open, renderTile, close, destroy };
  }
  async function pdfSession(o: { pdf?: PdfEngine; withAsset?: boolean } = {}) {
    const doc = realCore.fromPdfPages(PDF, [{ w: 612, h: 792 }]);
    const assets = createAssetStore();
    if (o.withAsset !== false) assets.adopt(PDF.id, new Blob([new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d])], { type: "application/pdf" }));
    const s = await createBoardSession(doc, { ...shared, ...(o.pdf ? { pdf: o.pdf } : {}) }, assets);
    Object.defineProperty(s.stage, "clientWidth", { configurable: true, value: 640 });
    Object.defineProperty(s.stage, "clientHeight", { configurable: true, value: 480 });
    s.activate();
    return s;
  }

  it("fond pdf-page : PDF ouvert depuis le magasin de l'onglet, tuiles rendues, data-fond « pret » (S1, S3)", async () => {
    const pdf = pdfEngine();
    const s = await pdfSession({ pdf: pdf.engine });
    await vi.waitFor(() => expect(s.stage.dataset["fond"]).toBe("pret"), { timeout: 5000 });
    expect(pdf.open).toHaveBeenCalledTimes(1);
    expect(pdf.renderTile.mock.calls[0]?.[0]).toBe(0);
    s.dispose();
    expect(pdf.destroy).toHaveBeenCalledTimes(1);
    expect(pdf.close).toHaveBeenCalled();
  });

  it("deactivate libère tuiles et PdfFile (12 onglets possibles) ; activate les recrée au dessin suivant (PF32, contre-relecture)", async () => {
    const pdf = pdfEngine();
    const s = await pdfSession({ pdf: pdf.engine });
    await vi.waitFor(() => expect(s.stage.dataset["fond"]).toBe("pret"), { timeout: 5000 });
    s.deactivate();
    expect([pdf.destroy.mock.calls.length, pdf.close.mock.calls.length > 0]).toEqual([1, true]);
    s.activate();
    await vi.waitFor(() => expect(pdf.open).toHaveBeenCalledTimes(2), { timeout: 5000 });
    await vi.waitFor(() => expect(s.stage.dataset["fond"]).toBe("pret"), { timeout: 5000 });
    s.dispose();
  });

  it("OS11 (E3-4) : contact en cours, aucune tuile demandée malgré un zoom ; relâché, elles arrivent et le fond redevient net", async () => {
    const pdf = pdfEngine();
    const s = await pdfSession({ pdf: pdf.engine });
    await vi.waitFor(() => expect(s.stage.dataset["fond"]).toBe("pret"), { timeout: 5000 });
    const before = pdf.renderTile.mock.calls.length;
    const at = (x: number) => [{ x, y: 100, pressure: 0.5, tiltX: 0, tiltY: 0, t: 0 }];
    s.engine.sink.begin(1, "pen", at(100), "pen");
    s.engine.view.zoomAt(320, 240, 4);
    await vi.waitFor(() => expect(s.stage.dataset["fond"]).toBe("attente"), { timeout: 5000 });
    await new Promise((r) => setTimeout(r, 60));
    expect(pdf.renderTile.mock.calls.length).toBe(before);
    s.engine.sink.close(1, "end");
    await vi.waitFor(() => expect(s.stage.dataset["fond"]).toBe("pret"), { timeout: 5000 });
    expect(pdf.renderTile.mock.calls.length).toBeGreaterThan(before);
    s.dispose();
  });

  it("après deactivate, un redimensionnement à 0 x 0 (ResizeObserver) ne rouvre pas le PDF (relecture T16)", async () => {
    const seen: Array<() => void> = [];
    vi.stubGlobal(
      "ResizeObserver",
      class {
        constructor(cb: () => void) {
          seen.push(cb);
        }
        observe(): void {}
        disconnect(): void {}
      },
    );
    try {
      const pdf = pdfEngine();
      const s = await pdfSession({ pdf: pdf.engine });
      await vi.waitFor(() => expect(s.stage.dataset["fond"]).toBe("pret"), { timeout: 5000 });
      s.deactivate();
      Object.defineProperty(s.stage, "clientWidth", { configurable: true, value: 0 });
      Object.defineProperty(s.stage, "clientHeight", { configurable: true, value: 0 });
      for (const cb of seen) cb();
      await new Promise((r) => setTimeout(r, 50));
      expect(pdf.open).toHaveBeenCalledTimes(1);
      s.dispose();
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it("un dessin déjà demandé qui passe entre deactivate et le ResizeObserver (rAF avant RO) n'ouvre pas le PDF ; activate le redessine (relecture T17)", async () => {
    const pdf = pdfEngine();
    const s = await pdfSession({ pdf: pdf.engine });
    await vi.waitFor(() => expect(s.stage.dataset["fond"]).toBe("pret"), { timeout: 5000 });
    s.deactivate();
    s.engine.setTool(s.engine.tool() === "select" ? "pen" : "select"); // scène sale, taille d'avant (le RO n'est pas encore passé)
    await new Promise((r) => setTimeout(r, 100));
    expect(pdf.open).toHaveBeenCalledTimes(1);
    s.activate();
    await vi.waitFor(() => expect(pdf.open).toHaveBeenCalledTimes(2), { timeout: 5000 });
    await vi.waitFor(() => expect(s.stage.dataset["fond"]).toBe("pret"), { timeout: 5000 });
    s.dispose();
  });

  it("sans moteur PDF (amorce partielle) : data-fond « echec »", async () => {
    const s = await pdfSession();
    await vi.waitFor(() => expect(s.stage.dataset["fond"]).toBe("echec"), { timeout: 5000 });
    s.dispose();
  });

  it("asset absent du magasin : « echec », PDF jamais ouvert", async () => {
    const pdf = pdfEngine();
    const s = await pdfSession({ pdf: pdf.engine, withAsset: false });
    await vi.waitFor(() => expect(s.stage.dataset["fond"]).toBe("echec"), { timeout: 5000 });
    expect(pdf.open).not.toHaveBeenCalled();
    s.dispose();
  });
});

describe("session — médias (C14)", () => {
  const ASSET = "ab".repeat(32);
  const ASSET2 = "cd".repeat(32);
  const ref = (id: string) => ({ id, name: "v.webm", mime: "video/webm", size: 4 });

  interface FakeVid {
    readonly video: Record<string, unknown> & { src: string; volume: number; pause: ReturnType<typeof vi.fn> };
    readonly fire: (type: string) => void;
    readonly removed: ReturnType<typeof vi.fn>;
  }
  function fakes() {
    const made: FakeVid[] = [];
    const createVideo = (): never => {
      const listeners = new Map<string, Array<() => void>>();
      const removed = vi.fn();
      const video = {
        src: "", currentTime: 0, volume: 1, preload: "", playsInline: false, crossOrigin: null, paused: true, ended: false, readyState: 4, duration: 2.5,
        play: vi.fn(async () => undefined),
        pause: vi.fn(),
        removeAttribute: vi.fn(),
        load: vi.fn(),
        addEventListener: (t: string, cb: () => void) => listeners.set(t, [...(listeners.get(t) ?? []), cb]),
      };
      made.push({ video, fire: (t) => (listeners.get(t) ?? []).forEach((f) => f()), removed });
      return { video, image: {}, onFrame: () => () => undefined, remove: removed } as never;
    };
    return { made, createVideo };
  }

  const created: string[] = [];
  const revoked: string[] = [];
  beforeEach(() => {
    created.length = 0;
    revoked.length = 0;
    Object.assign(URL, {
      createObjectURL: vi.fn(() => {
        const u = `blob:m${created.length}`;
        created.push(u);
        return u;
      }),
      revokeObjectURL: vi.fn((u: string) => void revoked.push(u)),
    });
  });

  async function mediaSession(o: { linked?: string; blob?: boolean; extra?: Partial<SessionShared>; second?: boolean } = {}) {
    const f = fakes();
    const assets = createAssetStore();
    if (o.blob !== false) assets.adopt(ASSET, new Blob([new Uint8Array([1, 2, 3, 4])], { type: "video/webm" }));
    if (o.linked !== undefined) assets.link(ASSET, o.linked);
    const s = await createBoardSession(realCore.blank(), { ...shared, createVideo: f.createVideo, ...o.extra }, assets);
    Object.defineProperty(s.stage, "clientWidth", { configurable: true, value: 640 });
    Object.defineProperty(s.stage, "clientHeight", { configurable: true, value: 480 });
    s.activate();
    const page = s.engine.state().page;
    const add = (asset: string, x: number) =>
      s.engine.run({
        type: "AddMedia", page, asset: ref(asset), linked: o.linked ?? null, mediaType: "video", w: 200, h: 100, duration: 2.5, poster: null,
        matrix: [1, 0, 0, 1, x, 0] as never,
      })!.ids[0]!;
    const id = add(ASSET, 0);
    const second = o.second === true ? add(ASSET2, 300) : null;
    const click = (px: number, py: number): void => {
      s.engine.setTool("select");
      const c = s.engine.camera();
      s.engine.sink.begin(1, "select", [{ x: px * c.zoom + c.tx, y: py * c.zoom + c.ty, pressure: 0.5, tiltX: 0, tiltY: 0, t: 0 }]);
      s.engine.sink.close(1, "end");
    };
    return { s, f, id, second, click, page, assets };
  }
  it("carte du son : le peintre reçoit assetName et écrit le nom du fichier (R7, M20)", async () => {
    const texts: string[] = [];
    restore();
    restore = stubGetContext({
      "2d": (canvas) => {
        const base = fake2d(canvas) as Record<string, unknown>;
        return new Proxy(base, {
          get: (t, k) => (k === "fillText" ? (x: string) => void texts.push(x) : (t as Record<string | symbol, unknown>)[k]),
          set: (t, k, v) => {
            (t as Record<string | symbol, unknown>)[k] = v;
            return true;
          },
        });
      },
    });
    const assets = createAssetStore();
    assets.adopt(ASSET, new Blob([new Uint8Array([1, 2, 3, 4])], { type: "audio/ogg" }));
    const s = await createBoardSession(realCore.blank(), { ...shared }, assets);
    Object.defineProperty(s.stage, "clientWidth", { configurable: true, value: 640 });
    Object.defineProperty(s.stage, "clientHeight", { configurable: true, value: 480 });
    s.activate();
    const page = s.engine.state().page;
    s.engine.run({
      type: "AddMedia", page, asset: { id: ASSET, name: "chant.ogg", mime: "audio/ogg", size: 4 }, linked: null, mediaType: "audio",
      w: 200, h: 60, duration: 2.5, poster: null, matrix: [1, 0, 0, 1, 0, 0] as never,
    });
    await vi.waitFor(() => expect(texts).toContain("chant.ogg"), { timeout: 3000 });
    s.dispose();
  });
  const spec = (s: Awaited<ReturnType<typeof createBoardSession>>) => {
    const m = s.selectedMedia()!.media;
    return { asset: m.asset, mediaType: m.mediaType, duration: m.duration, trimStart: m.trimStart, trimEnd: m.trimEnd, loop: m.loop, volume: m.volume };
  };

  it("data-media vide sans sélection ; média sélectionné : video;poster;0.0;0.0-2.5;0;100 (M26)", async () => {
    const { s, click } = await mediaSession();
    expect(s.stage.dataset["media"]).toBe("");
    expect(s.selectedMedia()).toBeNull();
    click(100, 50);
    expect(s.selectedMedia()?.kind).toBe("media");
    expect(s.stage.dataset["media"]).toBe("video;poster;0.0;0.0-2.5;0;100");
    s.dispose();
  });

  it("Lecture : source blob: du magasin, data-media lecture", async () => {
    const { s, f, id, click } = await mediaSession();
    click(100, 50);
    await s.media.toggle(id, spec(s));
    expect(created).toEqual(["blob:m0"]);
    expect(f.made[0]!.video.src).toBe("blob:m0");
    expect(s.stage.dataset["media"]?.startsWith("video;lecture;")).toBe(true);
    s.dispose();
  });

  it("OS73 : en lecture, seul le redessin du média est demandé ; en pause, la scène entière", async () => {
    const { s, id, click } = await mediaSession();
    click(100, 50);
    const full = vi.spyOn(s.engine, "redraw");
    const media = vi.spyOn(s.engine, "redrawMedia");
    await s.media.toggle(id, spec(s));
    expect(media).toHaveBeenCalled();
    expect(full).not.toHaveBeenCalled();
    media.mockClear();
    await s.media.toggle(id, spec(s));
    expect(full).toHaveBeenCalled();
    expect(media).not.toHaveBeenCalled();
    s.dispose();
  });

  it("changement de page : lecteurs jetés, poster revenu (Review Focus 4)", async () => {
    const { s, f, id, click, page } = await mediaSession();
    click(100, 50);
    await s.media.toggle(id, spec(s));
    s.engine.addPage();
    expect(s.media.state(id)).toBeNull();
    expect(f.made[0]!.removed).toHaveBeenCalled();
    s.engine.showPage(page);
    click(100, 50);
    expect(s.stage.dataset["media"]?.startsWith("video;poster;")).toBe(true);
    s.dispose();
  });

  it("deactivate : tous en pause (H1-6)", async () => {
    const { s, f, id, click } = await mediaSession();
    click(100, 50);
    await s.media.toggle(id, spec(s));
    s.deactivate();
    expect(s.media.state(id)?.status).toBe("pause");
    expect(f.made[0]!.video.pause).toHaveBeenCalled();
    s.dispose();
  });

  it("suppression du média en lecture : lecteur jeté, data-media vide (Review Focus 3)", async () => {
    const { s, id, click } = await mediaSession();
    click(100, 50);
    await s.media.toggle(id, spec(s));
    s.engine.deleteElements([id]);
    expect(s.media.state(id)).toBeNull();
    expect(s.stage.dataset["media"]).toBe("");
    s.dispose();
  });

  it("annuler un réglage : le lecteur relit le volume (M23)", async () => {
    const { s, f, id, click } = await mediaSession();
    click(100, 50);
    await s.media.toggle(id, spec(s));
    s.engine.run({ type: "SetMedia", id, trimStart: 0, trimEnd: null, loop: false, volume: 0.5 });
    expect(f.made[0]!.video.volume).toBe(0.5);
    s.engine.undo();
    expect(f.made[0]!.video.volume).toBe(1);
    s.dispose();
  });

  it("vidéo liée : URL par shared.mediaUrl (S5)", async () => {
    const mediaUrl = vi.fn((p: string) => `asset://${p}`);
    const { s, f, id, click } = await mediaSession({ blob: false, linked: "/v/a.webm", extra: { mediaUrl } });
    click(100, 50);
    await s.media.toggle(id, spec(s));
    expect(mediaUrl).toHaveBeenCalledWith("/v/a.webm");
    expect(f.made.at(-1)!.video.src).toBe("asset:///v/a.webm");
    expect(created).toEqual([]);
    s.dispose();
  });

  it("dispose : lecteurs jetés, URL révoquée", async () => {
    const { s, f, id, click } = await mediaSession();
    click(100, 50);
    await s.media.toggle(id, spec(s));
    s.dispose();
    expect(revoked).toEqual(["blob:m0"]);
    expect(f.made[0]!.removed).toHaveBeenCalled();
  });

  it("média groupé : selectedMedia null", async () => {
    const { s, id, second, click } = await mediaSession({ second: true });
    s.engine.run({ type: "Group", ids: [id, second!] });
    click(100, 50);
    expect(s.engine.state().selection.length).toBeGreaterThan(0);
    expect(s.selectedMedia()).toBeNull();
    s.dispose();
  });

  it("image prête après un seek en pause : redessin (note de T5)", async () => {
    const { s, f, id, click } = await mediaSession();
    click(100, 50);
    await s.media.seek(id, 1, spec(s));
    const redraw = vi.spyOn(s.engine, "redraw");
    f.made[0]!.fire("seeked");
    expect(redraw).toHaveBeenCalled();
    s.dispose();
  });

  it("R8 : média lié introuvable, état echec dès la sélection, sans clic de lecture (M31)", async () => {
    const { s, f, click } = await mediaSession({ blob: false, linked: "/v/absent.webm", extra: { mediaUrl: (p) => `asset://${p}` } });
    click(100, 50);
    expect(s.stage.dataset["media"]?.startsWith("video;echec;")).toBe(false);
    f.made.at(-1)!.fire("error");
    expect(s.mediaState(s.selectedMedia()!.id)?.status).toBe("echec");
    expect(s.stage.dataset["media"]?.startsWith("video;echec;")).toBe(true);
    s.dispose();
  });

  it("R8 : un média lié en échec puis redéposé (octets reçus) n'est plus en echec", async () => {
    const { s, f, click, id, assets } = await mediaSession({ blob: false, linked: "/v/absent.webm", extra: { mediaUrl: (p) => `asset://${p}` } });
    click(100, 50);
    f.made.at(-1)!.fire("error");
    expect(s.mediaState(id)?.status).toBe("echec");
    assets.adopt(ASSET, new Blob([new Uint8Array([1, 2, 3, 4])], { type: "video/webm" }));
    expect(s.mediaState(id)?.status).not.toBe("echec");
    s.dispose();
  });
});

describe("session — objets 3D (C15)", () => {
  const MAIN = "ef".repeat(32);
  const SNAP = "12".repeat(32);
  const D_YAW = DEFAULT_MODEL3D_YAW;

  /** Vue 3D factice (aucun three) : `draw` rend un repère, `snapshot` passe par une porte quand on la tient. */
  function fakeView3d(webgl: boolean) {
    let ok = webgl;
    let lost: (() => void) | null = null;
    const image = { repere: "rendu partagé" } as unknown as CanvasImageSource;
    const loads: unknown[] = [];
    const released: unknown[] = [];
    const draws: PixelSize[] = [];
    const snaps: PixelSize[] = [];
    let hold: { open: Promise<void>; release: () => void } | null = null;
    const view: ModelView = {
      available: () => ok,
      load: async (src) => {
        loads.push(src);
        return { missing: [] };
      },
      draw: (_m, _v, px) => {
        draws.push(px);
        return ok ? image : null;
      },
      snapshot: async (_m, _v, px) => {
        snaps.push(px);
        if (hold !== null) await hold.open;
        return ok ? new Blob([new Uint8Array([137, 80, 78, 71, snaps.length])], { type: "image/png" }) : null;
      },
      release: (m) => void released.push(m),
      onLost: (cb) => {
        lost = cb;
        return () => {
          lost = null;
        };
      },
    };
    return {
      view, image, loads, released, draws, snaps,
      lose() {
        ok = false;
        lost?.();
      },
      /** Retient les instantanés jusqu'à l'appel rendu. */
      holdSnapshots(): () => void {
        let release!: () => void;
        const open = new Promise<void>((r) => {
          release = r;
        });
        hold = { open, release };
        return () => {
          hold = null;
          release();
        };
      },
    };
  }

  async function modelSession(o: { webgl?: boolean; matrix?: readonly number[]; yaw?: number; pitch?: number; snapshot?: boolean } = {}) {
    const fv = fakeView3d(o.webgl ?? true);
    const loader = { calls: 0 };
    const modelView = createModelViewLoader(async () => {
      loader.calls++;
      return fv.view;
    });
    const assets = createAssetStore();
    assets.adopt(MAIN, new Blob([new Uint8Array([103, 108, 84, 70])], { type: "model/gltf-binary" }));
    const snap = o.snapshot === false ? null : { id: SNAP, name: "chaise.glb.png", mime: "image/png", size: 4 };
    if (snap !== null) assets.adopt(SNAP, new Blob([new Uint8Array([137, 80, 78, 71])], { type: "image/png" }));
    const s = await createBoardSession(realCore.blank(), { ...shared, modelView }, assets);
    Object.defineProperty(s.stage, "clientWidth", { configurable: true, value: 640 });
    Object.defineProperty(s.stage, "clientHeight", { configurable: true, value: 480 });
    s.activate();
    const page = s.engine.state().page;
    const id = s.engine.run({
      type: "AddModel3d", page, asset: { id: MAIN, name: "chaise.glb", mime: "model/gltf-binary", size: 4 }, format: "glb", files: [],
      w: 200, h: 100, yaw: o.yaw ?? DEFAULT_MODEL3D_YAW, pitch: o.pitch ?? DEFAULT_MODEL3D_PITCH, snapshot: snap,
      matrix: (o.matrix ?? [1, 0, 0, 1, 0, 0]) as never,
    })!.ids[0]!;
    const at = (px: number, py: number) => {
      const c = s.engine.camera();
      return { x: px * c.zoom + c.tx, y: py * c.zoom + c.ty };
    };
    const sample = (p: { x: number; y: number }, t: number) => ({ x: p.x, y: p.y, pressure: 0.5, tiltX: 0, tiltY: 0, t });
    const click = (px: number, py: number): void => {
      s.engine.setTool("select");
      s.engine.sink.begin(1, "select", [sample(at(px, py), 0)]);
      s.engine.sink.close(1, "end");
    };
    /** Glisser horizontal de `dx` px d'écran depuis (100, 50) ; `end` faux : laissé ouvert. */
    const drag = (dx: number, end = true, pointer = 2): void => {
      const p = at(100, 50);
      s.engine.sink.begin(pointer, "select", [sample(p, 0)]);
      s.engine.sink.extend(pointer, [sample({ x: p.x + dx, y: p.y }, 16)], []);
      if (end) s.engine.sink.close(pointer, "end");
    };
    const model = () => {
      const e = s.doc.element(id);
      return e !== null && e.kind === "model3d" ? e.model3d : null;
    };
    const tag = () => s.stage.dataset["model3d"];
    return { s, fv, loader, id, click, drag, model, tag, assets, page };
  }

  it("data-model3d vide sans objet 3D ; « glb;instantane;30;20 » sélectionné ; aucun chargement du rendu (X20, X36)", async () => {
    const { s, fv, loader, id, click, tag } = await modelSession();
    expect(tag()).toBe("");
    expect(s.selectedModel3d()).toBeNull();
    click(100, 50);
    expect(s.selectedModel3d()?.id).toBe(id);
    expect(tag()).toBe("glb;instantane;30;20");
    expect(s.modelState(id)).toBe("instantane");
    await Promise.resolve();
    expect(loader.calls).toBe(0);
    expect(fv.loads).toHaveLength(0);
    expect(s.models.current()).toBeNull();
    s.dispose();
  });

  it("toggleOrbit : orbite, le port rend l'image ; Tourner à nouveau : instantane, modèle libéré", async () => {
    const { s, fv, id, click, tag } = await modelSession();
    click(100, 50);
    await s.toggleOrbit();
    expect(tag()).toBe("glb;orbite;30;20");
    expect(s.models.current()).toBe(id);
    expect(s.models.frames.frame(id)).toBe(fv.image);
    await s.toggleOrbit();
    expect(tag()).toBe("glb;instantane;30;20");
    expect(fv.released).toHaveLength(1);
    expect(s.models.frames.frame(id)).toBeNull();
    s.dispose();
  });

  it("un seul aspect : rendu vivant et instantané au ratio de la boîte à l'écran après un étirement non uniforme", async () => {
    const { s, fv, click, drag, model } = await modelSession({ matrix: [2, 0, 0, 1, 0, 0] });
    click(100, 50);
    await s.toggleOrbit();
    s.models.frames.frame(s.models.current()!);
    const live = fv.draws[fv.draws.length - 1]!;
    expect(live.w / live.h).toBeCloseTo(4, 1);
    drag(100);
    await vi.waitFor(() => expect(model()!.snapshot).not.toBe(SNAP));
    expect(fv.snaps[0]).toEqual(snapshotSize(400, 100));
    expect(fv.snaps[0]!.w / fv.snaps[0]!.h).toBeCloseTo(live.w / live.h, 1);
    s.dispose();
  });

  it("contexte perdu pendant l'orbite : orbite fermée, le glisser ne tourne plus l'objet", async () => {
    const { s, fv, click, drag, model, tag } = await modelSession();
    click(100, 50);
    await s.toggleOrbit();
    fv.lose();
    expect(tag()).toBe("glb;sans-webgl;30;20");
    drag(100);
    expect(tag()).toBe("glb;sans-webgl;30;20");
    await Promise.resolve();
    expect(model()!.yaw).toBe(D_YAW);
    s.dispose();
  });

  it("second glissé rapide : l'écriture du premier ne ferme pas l'orbite", async () => {
    const { s, click, drag, model, tag } = await modelSession();
    click(100, 50);
    await s.toggleOrbit();
    drag(100);
    drag(50, false, 3);
    await vi.waitFor(() => expect(model()!.yaw).toBeCloseTo(D_YAW + 1, 6));
    expect(tag()).toBe("glb;orbite;116;20");
    s.engine.sink.close(3, "end");
    await vi.waitFor(() => expect(model()!.yaw).toBeCloseTo(D_YAW + 1.5, 6));
    expect(tag()).toBe("glb;orbite;116;20");
    s.dispose();
  });

  it("sans WebGL : sans-webgl après le premier Tourner, aucune séance (S5, PC4)", async () => {
    const { s, fv, loader, id, click, tag } = await modelSession({ webgl: false });
    click(100, 50);
    expect(tag()).toBe("glb;instantane;30;20");
    expect(loader.calls).toBe(0);
    await s.toggleOrbit();
    expect(tag()).toBe("glb;sans-webgl;30;20");
    expect(s.modelState(id)).toBe("sans-webgl");
    expect(s.models.current()).toBeNull();
    expect(fv.loads).toHaveLength(0);
    s.dispose();
  });

  it("Vue initiale sans séance : vue par défaut et instantané en une étape ; déjà à la vue par défaut avec instantané : aucune étape", async () => {
    const turned = await modelSession({ yaw: 1.5, pitch: 0.3 });
    turned.click(100, 50);
    const v0 = turned.s.engine.state().version;
    await turned.s.resetModelView();
    expect(turned.model()!.yaw).toBe(DEFAULT_MODEL3D_YAW);
    expect(turned.model()!.pitch).toBe(DEFAULT_MODEL3D_PITCH);
    expect(turned.model()!.snapshot).not.toBe(SNAP);
    expect(turned.model()!.snapshot).not.toBeNull();
    expect(turned.s.engine.state().version).toBe(v0 + 1);
    expect(turned.s.models.current()).toBeNull();
    turned.s.dispose();
    const plain = await modelSession();
    plain.click(100, 50);
    const v1 = plain.s.engine.state().version;
    await plain.s.resetModelView();
    expect(plain.s.engine.state().version).toBe(v1);
    expect(plain.loader.calls).toBe(0);
    plain.s.dispose();
  });

  it("orbite validée : instantané puis SetModel3dView en une étape ; annuler : ancienne vue et ancien instantané, séance fermée (S2)", async () => {
    const { s, fv, click, drag, model, tag } = await modelSession();
    click(100, 50);
    await s.toggleOrbit();
    const v0 = s.engine.state().version;
    drag(100, false);
    expect(tag()).toBe("glb;orbite;87;20");
    expect(model()!.yaw).toBe(D_YAW);
    s.engine.sink.close(2, "end");
    await vi.waitFor(() => expect(model()!.yaw).toBeCloseTo(D_YAW + 1, 6));
    expect(fv.snaps).toHaveLength(1);
    expect(model()!.snapshot).not.toBe(SNAP);
    expect(s.engine.state().version).toBe(v0 + 1);
    expect(tag()).toBe("glb;orbite;87;20");
    s.engine.undo();
    expect(model()!.yaw).toBe(D_YAW);
    expect(model()!.snapshot).toBe(SNAP);
    expect(s.models.current()).toBeNull();
    expect(tag()).toBe("glb;instantane;30;20");
    s.dispose();
  });

  it("C2 : Ctrl+Z pendant l'instantané du second glissé : le second n'est pas écrit, le rétablissement reste possible", async () => {
    const { s, fv, click, drag, model } = await modelSession();
    click(100, 50);
    await s.toggleOrbit();
    drag(100); // v1 écrit
    await vi.waitFor(() => expect(model()!.yaw).toBeCloseTo(D_YAW + 1, 6));
    const free = fv.holdSnapshots();
    drag(50, true, 3); // v2 : instantané retenu
    await vi.waitFor(() => expect(fv.snaps).toHaveLength(2));
    s.engine.undo(); // annule v1 ; l'orbite tombe
    expect(model()!.yaw).toBe(D_YAW);
    expect(s.engine.state().canRedo).toBe(true);
    free();
    await new Promise((r) => setTimeout(r, 20));
    expect(model()!.yaw).toBe(D_YAW);
    expect(s.engine.state().canRedo).toBe(true);
    s.engine.redo();
    expect(model()!.yaw).toBeCloseTo(D_YAW + 1, 6);
    s.dispose();
  });

  it("mineur C15 (C2) : un autre élément change pendant l'instantané : l'orbite est quand même écrite", async () => {
    const { s, fv, click, drag, model } = await modelSession();
    click(100, 50);
    await s.toggleOrbit();
    const free = fv.holdSnapshots();
    drag(100); // instantané retenu
    await vi.waitFor(() => expect(fv.snaps).toHaveLength(1));
    const page = s.engine.state().page;
    s.engine.run({ type: "AddShape", page, shape: "rect", x0: 300, y0: 300, x1: 350, y1: 350, style: { color: "#000000", width: 4 }, fill: null });
    free();
    await vi.waitFor(() => expect(model()!.yaw).toBeCloseTo(D_YAW + 1, 6));
    s.dispose();
  });

  it("mineur C15 (C2, relecture) : Ctrl+Z d'un autre élément pendant l'instantané : l'orbite n'est pas écrite, le rétablissement reste possible", async () => {
    const { s, fv, click, drag, model } = await modelSession();
    const page = s.engine.state().page;
    s.engine.run({ type: "AddShape", page, shape: "rect", x0: 300, y0: 300, x1: 350, y1: 350, style: { color: "#000000", width: 4 }, fill: null });
    click(100, 50);
    await s.toggleOrbit();
    const free = fv.holdSnapshots();
    drag(100); // instantané retenu
    await vi.waitFor(() => expect(fv.snaps).toHaveLength(1));
    s.engine.undo(); // annule le rectangle, pas l'orbite
    expect(s.engine.state().canRedo).toBe(true);
    free();
    await new Promise((r) => setTimeout(r, 20));
    expect(model()!.yaw).toBe(D_YAW);
    expect(s.engine.state().canRedo).toBe(true);
    s.dispose();
  });

  it("mineur C15 (C2, contre-relecture) : deux relâchés, le premier écrit, Ctrl+Z puis une autre action pendant l'instantané du second : le second n'est pas écrit", async () => {
    const { s, fv, click, drag, model } = await modelSession();
    click(100, 50);
    await s.toggleOrbit();
    const free1 = fv.holdSnapshots();
    drag(100); // R1 : instantané retenu
    const free2 = fv.holdSnapshots();
    drag(50, true, 3); // R2 : même état de départ que R1
    await vi.waitFor(() => expect(fv.snaps).toHaveLength(2));
    free1();
    await vi.waitFor(() => expect(model()!.yaw).toBeCloseTo(D_YAW + 1, 6));
    s.engine.undo(); // l'objet revient à son état de départ
    const page = s.engine.state().page;
    s.engine.run({ type: "AddShape", page, shape: "rect", x0: 300, y0: 300, x1: 350, y1: 350, style: { color: "#000000", width: 4 }, fill: null });
    free2();
    await new Promise((r) => setTimeout(r, 20));
    expect(model()!.yaw).toBe(D_YAW);
    s.dispose();
  });

  it("C2 : deux relâchés puis un clic à côté : écritures dans l'ordre des relâchés, la dernière vue gagne (S2)", async () => {
    const { s, fv, click, drag, model, tag } = await modelSession();
    click(100, 50);
    await s.toggleOrbit();
    const v0 = s.engine.state().version;
    const free1 = fv.holdSnapshots();
    drag(100); // v1 : instantané retenu
    fv.holdSnapshots()(); // v2 : instantané immédiat
    drag(50, true, 3);
    await vi.waitFor(() => expect(fv.snaps).toHaveLength(2));
    const c = s.engine.camera();
    s.engine.sink.begin(4, "select", [{ x: 400 * c.zoom + c.tx, y: 300 * c.zoom + c.ty, pressure: 0.5, tiltX: 0, tiltY: 0, t: 0 }]);
    s.engine.sink.close(4, "end"); // clic à côté : orbite fermée, désélection
    expect(tag()).toBe("");
    await new Promise((r) => setTimeout(r, 20));
    free1();
    await vi.waitFor(() => expect(s.engine.state().version).toBe(v0 + 2));
    expect(model()!.yaw).toBeCloseTo(D_YAW + 1.5, 6);
    s.engine.undo();
    expect(model()!.yaw).toBeCloseTo(D_YAW + 1, 6);
    s.dispose();
  });

  it("commit après suppression : aucune commande, séance fermée", async () => {
    const { s, fv, id, click, drag } = await modelSession();
    click(100, 50);
    await s.toggleOrbit();
    const free = fv.holdSnapshots();
    const run = vi.spyOn(s.engine, "run");
    drag(100);
    await vi.waitFor(() => expect(fv.snaps).toHaveLength(1));
    s.engine.deleteElements([id]);
    expect(s.models.current()).toBeNull();
    free();
    await new Promise((r) => setTimeout(r, 20));
    expect(run.mock.calls.filter(([c]) => c.type === "SetModel3dView")).toHaveLength(0);
    expect(s.doc.element(id)).toBeNull();
    s.dispose();
  });

  it("changement de sélection, de page, deactivate : séance fermée (X23)", async () => {
    const { s, fv, click, page, tag } = await modelSession();
    const other = s.engine.run({
      type: "AddModel3d", page, asset: { id: MAIN, name: "chaise.glb", mime: "model/gltf-binary", size: 4 }, format: "glb", files: [],
      w: 50, h: 50, yaw: DEFAULT_MODEL3D_YAW, pitch: DEFAULT_MODEL3D_PITCH, snapshot: null, matrix: [1, 0, 0, 1, 400, 300] as never,
    })!.ids[0]!;
    click(100, 50);
    await s.toggleOrbit();
    s.engine.deleteElements([other]); // la sélection tombe, l'objet de l'orbite reste
    expect(s.selectedModel3d()).toBeNull();
    expect(s.models.current()).toBeNull();
    expect(fv.released).toHaveLength(1);
    s.engine.undo();
    click(100, 50);
    await s.toggleOrbit();
    await s.toggleOrbit();
    s.engine.addPage();
    expect(s.models.current()).toBeNull();
    expect(fv.released).toHaveLength(2);
    s.engine.showPage(page);
    click(100, 50);
    await s.toggleOrbit();
    expect(tag()).toBe("glb;orbite;30;20");
    s.deactivate();
    expect(s.models.current()).toBeNull();
    expect(fv.released).toHaveLength(3);
    s.dispose();
  });
});

describe("session — pot sur image (C6b, B13, B21)", () => {
  const ORIGINAL = "cd".repeat(32);
  const NEW = "ef".repeat(32);
  /** Image 10 × 10 en (0, 0) ; magasin à empreinte fixe ; Worker factice qui garde les messages. */
  async function setup(withPixels = true, hash: () => Promise<string> = async () => NEW) {
    vi.stubGlobal("createImageBitmap", vi.fn(async () => ({ width: 10, height: 10, close: vi.fn() })));
    const doc = realCore.blank();
    const page = doc.pageIds()[0]!;
    const el = doc.apply({ type: "AddImage", page, asset: { id: ORIGINAL, name: "a.png", mime: "image/png", size: 3 }, w: 10, h: 10, matrix: [1, 0, 0, 1, 0, 0] }).ids[0]!;
    const assets = createAssetStore(hash);
    assets.adopt(ORIGINAL, new Blob([new Uint8Array([1, 2, 3])], { type: "image/png" }));
    const decode = vi.fn(async (_b: Blob) => ({ width: 10, height: 10, close: vi.fn() }) as unknown as ImageBitmap);
    const posted: { id: number; type?: string }[] = [];
    const workers: WorkerLike[] = [];
    const spawn = (): WorkerLike => {
      const w: WorkerLike = { onmessage: null, onerror: null, postMessage: (m) => void posted.push(m as { id: number; type?: string }), terminate: vi.fn() };
      workers.push(w);
      return w;
    };
    const { pixels: _none, ...base } = { ...shared, decode };
    const s = await createBoardSession(doc, withPixels ? { ...base, pixels: spawn } : base, assets);
    s.activate();
    const click = (x: number, y: number): void => {
      const c = s.engine.camera();
      const sample = { x: x * c.zoom + c.tx, y: y * c.zoom + c.ty, pressure: 0.5, tiltX: 0, tiltY: 0, t: 0 };
      s.engine.sink.begin(9, "fill", [sample]);
      s.engine.sink.close(9, "end");
    };
    s.engine.setFillColor("#facc15");
    s.engine.setTool("fill");
    const reply = (data: Record<string, unknown>): void => {
      const m = posted.find((x) => x.type === "fill");
      workers[0]?.onmessage?.({ data: { id: m?.id, ...data } });
    };
    return { s, doc, page, el, posted, click, reply };
  }

  it("pot sur une image : data-pot attente puis pret ; nouvel asset et sourceAsset écrits, fond de la page inchangé", async () => {
    const { s, doc, page, el, posted, click, reply } = await setup();
    try {
      const bg = doc.page(page)?.background;
      click(5, 5);
      await vi.waitFor(() => expect(posted.some((m) => m.type === "fill")).toBe(true), { timeout: 5000 });
      expect(s.stage.dataset["pot"]).toBe("attente");
      const out = { width: 10, height: 10, close: vi.fn() };
      reply({ changed: 4, png: new Blob([new Uint8Array([9])], { type: "image/png" }), bitmap: out });
      await vi.waitFor(() => expect(s.stage.dataset["pot"]).toBe("pret"), { timeout: 5000 });
      const e = doc.element(el);
      expect(e?.kind === "image" ? [e.image.asset, e.image.sourceAsset] : null).toEqual([NEW, ORIGINAL]);
      expect(doc.page(page)?.background).toBe(bg);
      expect(out.close).not.toHaveBeenCalled();
      s.dispose();
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it("S5 c (session) : trait, pot sur l'image, Ctrl+Z pendant le calcul : trait annulé, rien d'écrit, data-pot=abandon, bitmap fermé ; Ctrl+Y rend le trait", async () => {
    const { s, doc, page, el, posted, click, reply } = await setup();
    try {
      s.engine.run({ type: "CommitStroke", page, points: new Float32Array([50, 50, 0.5, 80, 50, 0.5]), style: { color: "#000000", width: 4 } });
      expect(doc.elementIds(page)).toHaveLength(2);
      click(5, 5);
      await vi.waitFor(() => expect(posted.some((m) => m.type === "fill")).toBe(true), { timeout: 5000 });
      s.engine.undo();
      const out = { width: 10, height: 10, close: vi.fn() };
      reply({ changed: 4, png: new Blob([new Uint8Array([9])], { type: "image/png" }), bitmap: out });
      await vi.waitFor(() => expect(s.stage.dataset["pot"]).toBe("abandon"), { timeout: 5000 });
      expect(out.close).toHaveBeenCalledTimes(1);
      expect(doc.elementIds(page)).toEqual([el]);
      const e = doc.element(el);
      expect(e?.kind === "image" ? e.image.asset : null).toBe(ORIGINAL);
      expect(s.engine.state().error).toBe(FILL_ABANDONED_MESSAGE);
      s.engine.redo();
      expect(doc.elementIds(page)).toHaveLength(2);
      s.dispose();
    } finally {
      vi.unstubAllGlobals();
    }
  });

  const tick = (): Promise<void> => new Promise((r) => setTimeout(r, 0));
  /** Accès au document à partir de maintenant (le vrai cœur lève sur un document libéré) ; OE23 : listes d'ids comprises. */
  const watchDoc = (doc: ReturnType<typeof realCore.blank>) => {
    const spies = [vi.spyOn(doc, "version"), vi.spyOn(doc, "element"), vi.spyOn(doc, "apply"), vi.spyOn(doc, "elementIds"), vi.spyOn(doc, "elementIdsOfKind"), vi.spyOn(doc, "pageIds")];
    return {
      reset: (): void => spies.forEach((x) => x.mockClear()),
      counts: (): number[] => spies.map((x) => x.mock.calls.length),
    };
  };

  it("RF4 (session) : onglet fermé pendant un calcul, un clic en file : ni message ni accès au document libéré, data-pot reste attente", async () => {
    const { s, doc, posted, click } = await setup();
    try {
      click(5, 5);
      await vi.waitFor(() => expect(posted.some((m) => m.type === "fill")).toBe(true), { timeout: 5000 });
      click(6, 6); // en file derrière le calcul : il lirait le document au départ de son calcul
      const access = watchDoc(doc);
      // Ni message : `engine.state()` relirait le document libéré ; on observe donc l'envoi du message, pas l'état.
      const report = vi.spyOn(s.engine, "report");
      s.dispose();
      access.reset();
      await tick();
      await tick();
      expect(access.counts()).toEqual([0, 0, 0, 0, 0, 0]);
      expect(s.stage.dataset["pot"]).toBe("attente");
      expect(report).not.toHaveBeenCalled();
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it("RF4 (session) : onglet fermé pendant l'enregistrement du PNG : bitmap fermé, rien d'écrit, document libéré jamais relu", async () => {
    let release!: () => void;
    const hash = vi.fn(() => new Promise<string>((r) => (release = () => r(NEW))));
    const { s, doc, posted, click, reply } = await setup(true, hash);
    try {
      click(5, 5);
      await vi.waitFor(() => expect(posted.some((m) => m.type === "fill")).toBe(true), { timeout: 5000 });
      const out = { width: 10, height: 10, close: vi.fn() };
      reply({ changed: 4, png: new Blob([new Uint8Array([9])], { type: "image/png" }), bitmap: out });
      await vi.waitFor(() => expect(hash).toHaveBeenCalled(), { timeout: 5000 });
      const access = watchDoc(doc);
      s.dispose();
      access.reset();
      release();
      await tick();
      await tick();
      expect(out.close).toHaveBeenCalledTimes(1);
      expect(access.counts()).toEqual([0, 0, 0, 0, 0, 0]);
      expect(s.stage.dataset["pot"]).toBe("attente");
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it("S5 e (session) : aucun Worker de pixels : data-pot=echec, message dans l'état, aucune étape", async () => {
    const { s, doc, click } = await setup(false);
    try {
      const v = doc.version();
      click(5, 5);
      await vi.waitFor(() => expect(s.stage.dataset["pot"]).toBe("echec"), { timeout: 5000 });
      expect(s.engine.state().error).toBe(fillFailure(FILL_NO_RUNNER));
      expect(doc.version()).toBe(v);
      s.dispose();
    } finally {
      vi.unstubAllGlobals();
    }
  });
});

describe("session : style courant (OG11 T9)", () => {
  it("session : style courant passé au moteur, et chaque changement rendu à shared.onItemStyle", async () => {
    const dashed = { ...DEFAULT_ITEM_STYLE, strokeStyle: "dashed" as const };
    const seen: ItemStyle[] = [];
    const s = await createBoardSession(realCore.blank(), { ...shared, itemStyle: () => dashed, onItemStyle: (st) => seen.push(st) });
    expect(s.engine.itemStyle().strokeStyle).toBe("dashed");
    s.engine.setItemStyle({ opacity: 40 });
    expect(seen[seen.length - 1]).toMatchObject({ strokeStyle: "dashed", opacity: 40 });
  });
  it("OT93 : l'outil Monnaie part de la monnaie gardée ; rien de gardé ou inconnue : 1 €", async () => {
    for (const [kept, mark] of [["JPY", "JPY/coin/100"], ["XYZ", "EUR/coin/100"], [null, "EUR/coin/100"]] as const) {
      const s = await createBoardSession(realCore.blank(), { ...shared, currency: () => kept });
      expect(s.engine.state().maths?.money.mark).toBe(mark);
    }
  });
  it("session : style courant absent ou illisible (null) : style par défaut", async () => {
    const s = await createBoardSession(realCore.blank(), { ...shared, itemStyle: () => null });
    expect(s.engine.itemStyle()).toEqual(DEFAULT_ITEM_STYLE);
  });
  it("deux onglets : un seul style courant", async () => {
    const written: ItemStyle[] = [];
    const hub = createSharedItemStyle(() => null, (st) => written.push(st));
    const a = await createBoardSession(realCore.blank(), { ...shared, ...hub });
    const docB = realCore.blank();
    const b = await createBoardSession(docB, { ...shared, ...hub });
    // A change le style : B le suit sans rien écrire dans son document (la sélection intacte est testée au niveau moteur).
    const version = docB.version();
    a.engine.setItemStyle({ opacity: 40 });
    expect(b.engine.itemStyle().opacity).toBe(40);
    expect(docB.version()).toBe(version);
    a.engine.setItemStyle({ color: "#1d4ed8" });
    expect(b.engine.itemStyle()).toMatchObject({ color: "#1d4ed8", opacity: 40 });
    // L'appareil garde le dernier style complet ; l'adoption par B ne réécrit rien.
    expect(written).toHaveLength(2);
    expect(written[written.length - 1]).toMatchObject({ color: "#1d4ed8", opacity: 40 });
    // Un changement dans B passe par le même style : A le suit, et le style écrit garde les deux champs.
    b.engine.setItemStyle({ width: 9 });
    expect(a.engine.itemStyle()).toMatchObject({ color: "#1d4ed8", opacity: 40, width: 9 });
    expect(written[written.length - 1]).toMatchObject({ color: "#1d4ed8", opacity: 40, width: 9 });
    a.dispose();
    // OI81-L2 : l'onglet fermé ne suit plus le style courant. Avant, A restait abonné et relisait son document libéré
    // (vrai cœur : « null pointer passed to rust » levé dans le changement de style de B).
    expect(() => b.engine.setItemStyle({ width: 3 })).not.toThrow();
    expect(a.engine.itemStyle().width).toBe(9);
    expect(written[written.length - 1]).toMatchObject({ width: 3 });
    b.dispose();
  });
  it("traînée : style courant", async () => {
    // Le style passé à la traînée suit le moteur (accesseurs), pas le stylo par défaut.
    const trail = await import("../engine/render/trail-style");
    const spy = vi.spyOn(trail, "trailStyleFor");
    const s = await createBoardSession(realCore.blank(), { ...shared });
    s.engine.setItemStyle({ color: "#1d4ed8", width: 7 });
    const pen = spy.mock.calls[0]?.[1];
    expect(pen).toMatchObject({ color: "#1d4ed8", width: 7 });
    spy.mockRestore();
    s.dispose();
  });
  it("OH45 (#11) : traînée : un trait guidé n'a pas le rôle « ink » ; un trait libre le garde", async () => {
    const trail = await import("../engine/render/trail-style");
    const spy = vi.spyOn(trail, "trailStyleFor");
    const s = await createBoardSession(realCore.blank(), { ...shared });
    const roleOf = spy.mock.calls[0]![0];
    s.activate();
    s.engine.setTool("pen");
    // Les gestes passent par la scène, donc par le routeur : un trait libre est « ink ».
    const down = (id: number, type: string): void => {
      const e = new Event(type, { bubbles: true, cancelable: true });
      const f = { pointerId: id, pointerType: "pen", pressure: 0.5, tiltX: 0, tiltY: 0, clientX: 40, clientY: 40, buttons: type === "pointerup" ? 0 : 1, timeStamp: 100 };
      for (const [k, v] of Object.entries(f)) Object.defineProperty(e, k, { value: v });
      s.stage.dispatchEvent(e);
    };
    down(7, "pointerdown");
    expect(s.engine.guided(7)).toBe(false);
    expect(roleOf(7)).toBe("ink");
    down(7, "pointerup");
    s.engine.setStrokeGuide(() => ({ project: (p) => p }));
    down(8, "pointerdown");
    expect(s.engine.guided(8)).toBe(true);
    expect(roleOf(8)).toBeNull();
    down(8, "pointerup");
    spy.mockRestore();
    s.dispose();
  });
});

describe("session : instruments (OH45)", () => {
  it("OH45 (#6) : un enregistrement ne contient aucun instrument posé", async () => {
    const s = await createBoardSession(realCore.blank(), { ...shared });
    s.activate();
    const before = s.doc.save("2026-11-29T00:00:00Z", "t");
    const host = createInstrumentHost({ prefs: () => DEFAULT_PREFS, savePrefs: () => undefined });
    const board = { engine: s.engine, doc: s.doc, stage: s.stage };
    for (const k of ["ruler", "set-square", "protractor", "compass"] as const) host.pose(board, k);
    expect(host.storeOf(board).onPage(s.engine.state().page)).toHaveLength(4);
    const after = s.doc.save("2026-11-29T00:00:00Z", "t");
    expect(Array.from(after)).toEqual(Array.from(before));
    expect(new TextDecoder().decode(after)).not.toMatch(/instrument|ruler|compass|protractor/i);
    s.dispose();
  });
});

describe("session : gomme automatique à la paume (OG25)", () => {
  /** Événement de pointeur synthétique : les champs lus par l'échantillonneur, posés sur un `Event` (happy-dom). */
  const pointer = (stage: HTMLElement, type: string, o: Record<string, number | string>): void => {
    const e = new Event(type, { bubbles: true, cancelable: true });
    const fields = { pointerType: "touch", pressure: 0.5, tiltX: 0, tiltY: 0, buttons: type === "pointerup" ? 0 : 1, ...o };
    for (const [k, v] of Object.entries(fields)) Object.defineProperty(e, k, { value: v });
    stage.dispatchEvent(e);
  };
  const ringOf = (stage: HTMLElement): HTMLElement | null => stage.querySelector<HTMLElement>(".rb-eraser-ring");

  it("OG25 : paume posée puis élargie : anneau au rayon 70, outil courant inchangé ; levée : anneau caché ; dispose : retiré", async () => {
    const s = await createBoardSession(realCore.blank(), { ...shared, palmEraser: () => true });
    s.activate();
    expect(ringOf(s.stage)?.hidden).toBe(true);
    pointer(s.stage, "pointerdown", { pointerId: 11, clientX: 300, clientY: 300, width: 30, height: 30, timeStamp: 1000 });
    pointer(s.stage, "pointermove", { pointerId: 11, clientX: 300, clientY: 320, width: 140, height: 120, timeStamp: 1040 });
    await vi.waitFor(() => expect(ringOf(s.stage)?.hidden).toBe(false));
    expect(ringOf(s.stage)?.dataset["rayon"]).toBe("70");
    expect(s.engine.tool()).toBe("pen");
    pointer(s.stage, "pointerup", { pointerId: 11, clientX: 300, clientY: 320, timeStamp: 1080 });
    await vi.waitFor(() => expect(ringOf(s.stage)?.hidden).toBe(true));
    s.dispose();
    expect(ringOf(s.stage)).toBeNull();
  });

  it("OG25 : réglage coupé (SessionShared.palmEraser faux) : aucune bascule, l'anneau reste caché", async () => {
    const s = await createBoardSession(realCore.blank(), { ...shared, palmEraser: () => false });
    s.activate();
    pointer(s.stage, "pointerdown", { pointerId: 12, clientX: 300, clientY: 300, width: 140, height: 120, timeStamp: 2000 });
    pointer(s.stage, "pointermove", { pointerId: 12, clientX: 300, clientY: 340, width: 140, height: 120, timeStamp: 2040 });
    await new Promise((r) => setTimeout(r, 50));
    expect(ringOf(s.stage)?.hidden).toBe(true);
    pointer(s.stage, "pointerup", { pointerId: 12, clientX: 300, clientY: 340, timeStamp: 2080 });
    s.dispose();
  });
});

describe("OH49 session : solides (index solidOf, pose, interrupteurs)", () => {
  function loader(webgl = true): ModelViewLoader & { snaps: Array<{ w: number; h: number }> } {
    const snaps: Array<{ w: number; h: number }> = [];
    const view: ModelView = {
      available: () => webgl,
      load: async () => ({ missing: [], shadow: true }),
      draw: () => null,
      snapshot: async (_m, _v, px) => {
        snaps.push(px);
        return webgl ? new Blob([new Uint8Array([137, 80, 78, 71, snaps.length])], { type: "image/png" }) : null;
      },
      release: () => undefined,
      onLost: () => () => undefined,
    };
    return { load: async () => view, peek: () => view, snaps };
  }
  const rect = (page: string, x: number) =>
    ({ type: "AddShape", page, shape: "rect", x0: x, y0: 0, x1: x + 10, y1: 10, style: { color: "#000000", width: 4 }, fill: null }) as const;

  it("OH49 poseSolid : un model3d posé, choisi, outil Sélection, solidOf aussitôt ; instantané à 2 048, ombre comprise", async () => {
    const views = loader();
    const s = await createBoardSession(realCore.blank(), { ...shared, modelView: views });
    const page = s.engine.state().page;
    const id = await s.poseSolid("pyramid", [300, 200]);
    expect(id).not.toBeNull();
    expect(s.doc.elementIds(page)).toEqual([id]);
    expect(s.doc.element(id ?? "")?.kind).toBe("model3d");
    expect(s.doc.asset(s.doc.element(id ?? "")?.kind === "model3d" ? (s.doc.element(id ?? "") as { model3d: { asset: string } }).model3d.asset : "")?.name).toBe("Pyramide.glb");
    expect(s.engine.tool()).toBe("select");
    expect(s.engine.state().selection).toEqual([id]);
    expect(s.solidOf(id ?? "")?.kind).toBe("pyramid");
    expect(s.selectedSolid()?.spec.kind).toBe("pyramid");
    // OT89 : la boîte ; l'image déborde de 30 %.
    expect(views.snaps.at(-1)).toEqual({ w: 1575, h: 1575 });
    s.engine.undo();
    expect(s.doc.elementIds(page)).toEqual([]);
  });

  it("OT57 poseSolid : aimant allumé : posé sur la grille ; éteint : sous le doigt", async () => {
    const at = async (snap: boolean): Promise<readonly [number, number]> => {
      const s = await createBoardSession(realCore.blank(), { ...shared, modelView: loader() });
      const level = { kind: "squares", spacingX: 50, spacingY: 50, originX: 0, originY: 0, color: "#cccccc", line: "solid", lineWidth: 1, visible: true, snap: true } as const;
      s.engine.run({ type: "SetGrid", page: s.engine.state().page, grid: { visible: true, snap, above: false, levels: [level] } });
      const id = (await s.poseSolid("cube", [813, 517]))!;
      const b = s.doc.bounds([id])!;
      return [b.x0, b.y0];
    };
    const raw = await at(false);
    const on = await at(true);
    expect(on).not.toEqual(raw);
    expect(Math.hypot(on[0] - raw[0], on[1] - raw[1])).toBeLessThan(36);
  });

  it("OH49 document rouvert : solidOf null avant la lecture du fichier, puis la sorte (jamais une valeur périmée)", async () => {
    const assets = createAssetStore();
    const doc = realCore.blank();
    const page = doc.pageIds()[0]!;
    const blob = new Blob([solidGlb(defaultSolid("cone")) as Uint8Array<ArrayBuffer>], { type: "model/gltf-binary" });
    const asset = { id: await assets.put(blob), name: "Cône.glb", mime: blob.type, size: blob.size };
    // Lecture des fichiers tenue ouverte jusqu'à `open()` : l'état « avant décodage » est observable.
    let open = (): void => undefined;
    const gate = new Promise<void>((r) => (open = r));
    const read = Blob.prototype.arrayBuffer;
    vi.spyOn(Blob.prototype, "arrayBuffer").mockImplementation(function (this: Blob) {
      return gate.then(() => read.call(this));
    });
    const id = doc.apply({ type: "AddModel3d", page, asset, format: "glb", files: [], w: 480, h: 480, yaw: 0.5, pitch: 0.3, snapshot: null, matrix: [1, 0, 0, 1, 0, 0] }).ids[0]!;
    const other = doc.apply(rect(page, 600)).ids[0]!;
    const s = await createBoardSession(doc, { ...shared, modelView: loader() }, assets);
    expect(s.solidOf(id)).toBeNull();
    expect(s.solidOf(id)).toBeNull();
    open();
    await vi.waitFor(() => expect(s.solidOf(id)?.kind).toBe("cone"));
    expect(s.solidOf(other)).toBeNull();
  });

  it("OJ39 solidOf : l'élément n'est relu qu'à une nouvelle version du document ou pour un autre id (appelé à chaque image d'un glisser)", async () => {
    const s = await createBoardSession(realCore.blank(), { ...shared, modelView: loader() });
    const page = s.engine.state().page;
    const a = s.engine.run(rect(page, 0))!.ids[0]!;
    const b = s.engine.run(rect(page, 600))!.ids[0]!;
    const read = vi.spyOn(s.doc, "element");
    const reads = (id: string): number => {
      read.mockClear();
      for (let i = 0; i < 5; i++) expect(s.solidOf(id)).toBeNull();
      return read.mock.calls.length;
    };
    expect(reads(a)).toBe(1);
    expect(reads(a)).toBe(0);
    expect(reads(b)).toBe(1);
    s.engine.run(rect(page, 1200));
    expect(reads(b)).toBe(1);
    // Un solide posé dans la même session est reconnu aussitôt (nouvelle version, nouvelle lecture).
    const id = (await s.poseSolid("cube", [300, 200]))!;
    expect(s.solidOf(id)?.kind).toBe("cube");
    read.mockRestore();
  });

  it("OH49 setSolidOption(hidden, false) : une étape, même rang, même matrice et vue, nouvel id choisi", async () => {
    const s = await createBoardSession(realCore.blank(), { ...shared, modelView: loader() });
    const page = s.engine.state().page;
    const a = s.engine.run(rect(page, 0))!.ids[0]!;
    const old = (await s.poseSolid("cube", [300, 200]))!;
    const c = s.engine.run(rect(page, 600))!.ids[0]!;
    s.engine.select([old]);
    const before = s.doc.element(old);
    await s.setSolidOption("hidden", false);
    const ids = s.doc.elementIds(page);
    const next = ids[1]!;
    expect(ids).toEqual([a, next, c]);
    expect(next).not.toBe(old);
    expect(s.solidOf(next)?.hidden).toBe(false);
    expect(s.engine.state().selection).toEqual([next]);
    const after = s.doc.element(next);
    expect(after?.transform).toEqual(before?.transform);
    expect(after?.kind === "model3d" && before?.kind === "model3d" ? [after.model3d.yaw, after.model3d.pitch] : null).toEqual(
      before?.kind === "model3d" ? [before.model3d.yaw, before.model3d.pitch] : [],
    );
    s.engine.undo();
    expect(s.doc.elementIds(page)).toEqual([a, old, c]);
  });

  it("OT89 : le nom de l'instantané dit qu'il porte son ombre, à la pose, tourné et réglé", async () => {
    const s = await createBoardSession(realCore.blank(), { ...shared, modelView: loader() });
    const shot = (): { readonly asset: string | null; readonly name: string | undefined } => {
      const e = s.doc.element(s.engine.state().selection[0] ?? "");
      const asset = e?.kind === "model3d" ? e.model3d.snapshot : null;
      return { asset, name: s.doc.asset(asset ?? "")?.name };
    };
    await s.poseSolid("cube", [300, 200]);
    const posed = shot();
    expect(posed.name).toBe("Cube.glb.ombre.png");
    s.engine.key({ key: "ArrowRight", ctrlKey: false, metaKey: false, shiftKey: false, altKey: false, isComposing: false, target: null });
    await vi.waitFor(() => expect(shot().asset).not.toBe(posed.asset));
    const turned = shot();
    expect(turned.name).toBe("Cube.glb.ombre.png");
    await s.setSolidOption("hidden", false);
    expect(shot().asset).not.toBe(turned.asset);
    expect(shot().name).toBe("Cube.glb.ombre.png");
  });

  it("OH49 → → → rapides : la session écrit la dernière vue demandée (+45°), rendus fusionnés, aucune étape en double", async () => {
    const s = await createBoardSession(realCore.blank(), { ...shared, modelView: loader() });
    const id = (await s.poseSolid("cube", [300, 200]))!;
    const yaw = (): number => {
      const e = s.doc.element(id);
      return e?.kind === "model3d" ? e.model3d.yaw : NaN;
    };
    const y0 = yaw();
    const arrow = { key: "ArrowRight", ctrlKey: false, metaKey: false, shiftKey: false, altKey: false, isComposing: false, target: null };
    s.engine.key(arrow);
    s.engine.key(arrow);
    s.engine.key(arrow);
    const want = y0 + (45 * Math.PI) / 180;
    await vi.waitFor(() => expect(yaw()).toBeCloseTo(want, 6));
    await new Promise((r) => setTimeout(r, 20));
    expect(yaw()).toBeCloseTo(want, 6);
    // Chaque annuler change la vue (pas d'étape en double) et l'on revient au départ en trois au plus.
    const seen = [yaw()];
    for (let i = 0; i < 3 && Math.abs(yaw() - y0) > 1e-9; i++) {
      s.engine.undo();
      expect(yaw()).not.toBe(seen.at(-1));
      seen.push(yaw());
    }
    expect(yaw()).toBeCloseTo(y0, 9);
  });

  it("OH49 solidOf lit l'en-tête et le bloc JSON du fichier, jamais le fichier entier", async () => {
    const assets = createAssetStore();
    const doc = realCore.blank();
    const page = doc.pageIds()[0]!;
    const blob = new Blob([solidGlb(defaultSolid("cube")) as Uint8Array<ArrayBuffer>], { type: "model/gltf-binary" });
    const asset = { id: await assets.put(blob), name: "Cube.glb", mime: blob.type, size: blob.size };
    const id = doc.apply({ type: "AddModel3d", page, asset, format: "glb", files: [], w: 480, h: 480, yaw: 0.5, pitch: 0.3, snapshot: null, matrix: [1, 0, 0, 1, 0, 0] }).ids[0]!;
    const sizes: number[] = [];
    const read = Blob.prototype.arrayBuffer;
    vi.spyOn(Blob.prototype, "arrayBuffer").mockImplementation(function (this: Blob) {
      sizes.push(this.size);
      return read.call(this);
    });
    const s = await createBoardSession(doc, { ...shared, modelView: loader() }, assets);
    s.solidOf(id);
    await vi.waitFor(() => expect(s.solidOf(id)?.kind).toBe("cube"));
    expect(sizes.length).toBeGreaterThan(0);
    expect(sizes.filter((n) => n >= blob.size)).toEqual([]);
  });

  it("OH49 sans WebGL : poseSolid ne pose rien et dit SOLID_NO_WEBGL", async () => {
    const s = await createBoardSession(realCore.blank(), { ...shared, modelView: loader(false) });
    expect(await s.poseSolid("cube", [0, 0])).toBeNull();
    expect(s.doc.elementIds(s.engine.state().page)).toEqual([]);
    expect(s.engine.state().error).toBe(SOLID_NO_WEBGL);
  });
});

describe("OH49 M14 session : dépliage et patron", () => {
  function loader() {
    const unfolds: number[] = [];
    // Écriture lente : les `armed` prochains instantanés attendent `release()`.
    const held: Array<() => void> = [];
    const gate = { armed: 0, release: (): void => { for (const r of held.splice(0)) r(); } };
    const view: ModelView = {
      available: () => true,
      load: async () => ({ missing: [] }),
      draw: () => null,
      snapshot: async () => {
        if (gate.armed > 0) {
          gate.armed--;
          await new Promise<void>((r) => held.push(r));
        }
        return new Blob([new Uint8Array([137, 80, 78, 71])], { type: "image/png" });
      },
      setUnfold: (_m, t) => { unfolds.push(t); },
      release: () => undefined,
      onLost: () => () => undefined,
    };
    const l: ModelViewLoader = { load: async () => view, peek: () => view };
    return { l, unfolds, gate };
  }
  const unfoldOf = (s: { solidOf(id: string): { unfold?: number } | null }, id: string): number => s.solidOf(id)?.unfold ?? 0;
  const setup = async (kind: "cube" | "prism" = "cube") => {
    // happy-dom n'a pas de mesure de texte : la légende du patron, montrée, en demande une.
    restore();
    restore = stubGetContext({
      "2d": (c) => new Proxy({ canvas: c, measureText: () => ({ width: 8 }) } as Record<string | symbol, unknown>, {
        get: (t, k) => (k in t ? t[k] : k === "then" ? undefined : () => undefined),
        set: (t, k, v) => ((t[k] = v), true),
      }),
    });
    const { l, unfolds, gate } = loader();
    const s = await createBoardSession(realCore.blank(), { ...shared, modelView: l });
    const id = (await s.poseSolid(kind, [300, 200]))!;
    return { s, id, unfolds, gate, page: s.engine.state().page };
  };

  /** rAF piloté à la main : chaque `tick` avance de 40 ms et rend la main aux promesses (aucune attente réelle). */
  const flush = (): Promise<void> => new Promise((r) => setTimeout(r, 0));
  const manualFrames = () => {
    let queue: Array<(t: number) => void> = [];
    let now = 0;
    vi.stubGlobal("requestAnimationFrame", (cb: (t: number) => void) => queue.push(cb));
    vi.stubGlobal("matchMedia", (q: string) => ({ matches: false, media: q }));
    const tick = async (n = 1): Promise<void> => {
      for (let i = 0; i < n; i++) {
        const cur = queue;
        queue = [];
        now += 40;
        for (const cb of cur) cb(now);
        await flush();
      }
    };
    const until = async (p: Promise<void>): Promise<void> => {
      let over = false;
      void p.then(() => { over = true; });
      for (let i = 0; i < 100 && !over; i++) await tick();
      expect(over).toBe(true);
    };
    return { tick, until };
  };

  it("OH49 M14 setSolidUnfold : une étape, unfold 0,5 relu, même place, même vue, Ctrl+Z replié", async () => {
    const { s, id, page } = await setup();
    const before = s.doc.element(id);
    await s.setSolidUnfold(0.5);
    const ids = s.doc.elementIds(page);
    expect(ids).toHaveLength(1);
    const next = ids[0]!;
    expect(next).not.toBe(id);
    expect(unfoldOf(s, next)).toBe(0.5);
    expect(s.engine.state().selection).toEqual([next]);
    const after = s.doc.element(next);
    expect(after?.transform).toEqual(before?.transform);
    expect(after?.kind === "model3d" && before?.kind === "model3d" ? [after.model3d.yaw, after.model3d.pitch] : null).toEqual(
      before?.kind === "model3d" ? [before.model3d.yaw, before.model3d.pitch] : [],
    );
    s.engine.undo();
    expect(s.doc.elementIds(page)).toEqual([id]);
    expect(unfoldOf(s, id)).toBe(0);
  });

  it("OH49 M14 appuis rapides fusionnés : seul le dernier t s'écrit", async () => {
    const { s, id, page } = await setup();
    await Promise.all([s.setSolidUnfold(0.25), s.setSolidUnfold(0.5), s.setSolidUnfold(0.75)]);
    const next = s.doc.elementIds(page)[0]!;
    expect(unfoldOf(s, next)).toBe(0.75);
    s.engine.undo();
    expect(s.doc.elementIds(page)).toEqual([id]);
  });

  it("OH49 M14 animateSolidUnfold(1) : une seule étape ; reduced-motion sans aperçu intermédiaire", async () => {
    const { s, id, unfolds, page } = await setup();
    let now = 0;
    vi.stubGlobal("requestAnimationFrame", (cb: (t: number) => void) => setTimeout(() => { now += 40; cb(now); }, 0));
    vi.stubGlobal("matchMedia", (q: string) => ({ matches: false, media: q }));
    try {
      await s.animateSolidUnfold(1);
      expect(unfolds.some((t) => t > 0 && t < 1)).toBe(true);
      expect(unfoldOf(s, s.doc.elementIds(page)[0]!)).toBe(1);
      s.engine.undo();
      expect(s.doc.elementIds(page)).toEqual([id]);
      unfolds.length = 0;
      vi.stubGlobal("matchMedia", (q: string) => ({ matches: true, media: q }));
      s.engine.select([id]);
      await s.animateSolidUnfold(1);
      expect(unfolds).toEqual([]);
      expect(unfoldOf(s, s.doc.elementIds(page)[0]!)).toBe(1);
      s.engine.undo();
      expect(s.doc.elementIds(page)).toEqual([id]);
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it("OH49 M14 un pas pendant le repli animé : l'état écrit est celui du pas, une étape par écriture, l'animation n'écrit plus", async () => {
    const { s, page } = await setup();
    await s.setSolidUnfold(1); // cube déplié (étape 1)
    const opened = s.doc.elementIds(page)[0]!;
    const frames = manualFrames();
    try {
      const anim = s.animateSolidUnfold(0); // D : Replier
      await frames.tick(3);
      await s.setSolidUnfold(0.25); // → dans les 700 ms
      await frames.until(anim);
      const ids = s.doc.elementIds(page);
      expect(ids).toHaveLength(1);
      expect(unfoldOf(s, ids[0]!)).toBe(0.25);
      s.engine.undo(); // une seule étape à défaire pour revenir au cube déplié
      expect(s.doc.elementIds(page)).toEqual([opened]);
      expect(unfoldOf(s, opened)).toBe(1);
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it("OH49 M14 la réglette tenue pendant l'animation l'arrête : rien n'est écrit à la fin", async () => {
    const { s, id, page } = await setup();
    const frames = manualFrames();
    try {
      const anim = s.animateSolidUnfold(1);
      await frames.tick(3);
      await s.previewSolidUnfold(0.1); // le doigt prend la réglette
      await frames.until(anim);
      expect(s.doc.elementIds(page)).toEqual([id]);
      expect(unfoldOf(s, id)).toBe(0);
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it("OH49 M14 la sélection change pendant l'animation : elle s'arrête sans écrire, l'autre solide reste intact", async () => {
    const { s, id, page } = await setup();
    const other = (await s.poseSolid("cube", [900, 200]))!; // le second solide est choisi à la pose
    s.engine.select([id]);
    const frames = manualFrames();
    try {
      const anim = s.animateSolidUnfold(1);
      await frames.tick(3);
      s.engine.select([other]);
      await frames.until(anim);
      expect(s.doc.elementIds(page)).toEqual([id, other]);
      expect(unfoldOf(s, id)).toBe(0);
      expect(unfoldOf(s, other)).toBe(0);
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it("OH49 M14 → → → → rapides pendant une écriture lente qui change l'id : quatre pas, dépliage 1 (une cible par lignée)", async () => {
    const { s, id, gate, page } = await setup();
    const target = createUnfoldTarget();
    // comme App : clé = racine de la lignée du solide choisi, départ = réglage écrit
    // OR91 : l'empreinte de l'asset (SHA-256) se calcule hors du fil : les écritures sont attendues, jamais un nombre de tours.
    const runs: Promise<void>[] = [];
    const step = (): void => {
      const sel = s.selectedSolid()!;
      runs.push(target.step(s.solidLineage(sel.id), sel.spec.unfold ?? 0, 1, (t) => s.setSolidUnfold(t)));
    };
    gate.armed = 3;
    step();
    await flush(); // première écriture lancée, retenue dans l'instantané
    step();
    gate.release();
    await vi.waitFor(() => expect(s.doc.elementIds(page)).not.toEqual([id])); // l'écriture aboutit : nouvel id
    step();
    step();
    let over = false;
    void Promise.all(runs).then(() => { over = true; });
    await vi.waitFor(() => { gate.release(); expect(over).toBe(true); });
    const ids = s.doc.elementIds(page);
    expect(ids).toHaveLength(1);
    expect(unfoldOf(s, ids[0]!)).toBe(1);
  });

  it("OH49 M14 une animation lancée pendant une écriture du même solide va au bout et écrit", async () => {
    const { s, gate, page } = await setup();
    const frames = manualFrames();
    try {
      gate.armed = 1;
      const opt = s.setSolidOption("colored", true); // écriture lente
      await flush();
      const anim = s.animateSolidUnfold(1);
      await frames.tick(3);
      gate.release(); // l'écriture aboutit pendant l'animation : nouvel id, même lignée
      await opt;
      await frames.until(anim);
      const ids = s.doc.elementIds(page);
      expect(ids).toHaveLength(1);
      expect(unfoldOf(s, ids[0]!)).toBe(1);
      expect(s.solidOf(ids[0]!)?.colored).toBe(true);
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it("OH49 M14 un autre solide choisi pendant une écriture du premier arrête toujours l'animation", async () => {
    const { s, gate, id, page } = await setup();
    const other = (await s.poseSolid("cube", [900, 200]))!;
    s.engine.select([id]);
    const frames = manualFrames();
    try {
      gate.armed = 1;
      const opt = s.setSolidOption("colored", true);
      await flush();
      const anim = s.animateSolidUnfold(1);
      await frames.tick(3);
      gate.release();
      await opt;
      s.engine.select([other]);
      await frames.until(anim);
      const ids = s.doc.elementIds(page);
      expect(ids).toHaveLength(2);
      for (const i of ids) expect(unfoldOf(s, i)).toBe(0);
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it("OH49 M14 Ctrl+Z pendant l'animation : elle s'arrête, ne réécrit pas par-dessus l'annulation", async () => {
    const { s, id, page } = await setup();
    await s.setSolidOption("colored", true); // id2, une étape à défaire
    const frames = manualFrames();
    try {
      const anim = s.animateSolidUnfold(1);
      await frames.tick(3);
      s.engine.undo();
      await frames.until(anim);
      expect(s.doc.elementIds(page)).toEqual([id]);
      expect(unfoldOf(s, id)).toBe(0);
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it("OH49 M14 un prisme ne se déplie pas : rien d'écrit, avis « Seuls le cube et le pavé se déplient. »", async () => {
    const { s, id, page } = await setup("prism");
    await s.setSolidUnfold(1);
    expect(s.doc.elementIds(page)).toEqual([id]);
    expect(s.engine.state().error).toBe(UNFOLD_ONLY_NOTE);
  });

  const lines = (s: Awaited<ReturnType<typeof setup>>["s"], pageId: string) =>
    s.doc.elementIds(pageId).map((i) => s.doc.element(i)!).filter((e) => e.kind === "shape");

  it("OH49 M14 solidNetPage : page paysage après la courante, montrée, une étape, 26 lignes et la légende groupées, arête = 4 × 1920 / 29,7 unités", async () => {
    const { s, id, page } = await setup();
    expect(s.solidNetPage(true)).toBe(true);
    const pages = s.doc.pageIds();
    expect(pages).toHaveLength(2);
    expect(pages[0]).toBe(page);
    expect(s.engine.state().page).toBe(pages[1]);
    const view = s.doc.page(pages[1]!)!;
    expect(view.width).toBeGreaterThan(view.height);
    const els = s.doc.elementIds(pages[1]!).map((i) => s.doc.element(i)!);
    expect(els).toHaveLength(27);
    expect(els.filter((e) => e.kind === "text")).toHaveLength(1);
    expect(els.every((e) => (e.group?.length ?? 0) > 0)).toBe(true);
    expect(new Set(els.map((e) => e.group?.join())).size).toBe(1);
    expect(els.filter((e) => e.kind === "shape" && e.look?.strokeStyle === "dashed")).toHaveLength(12);
    const net = solidNet(s.solidOf(id)!, true)!;
    expect(net.label).toBe(els.map((e) => (e.kind === "text" ? e.text.content : null)).find((c) => c !== null));
    s.engine.undo();
    expect(s.doc.pageIds()).toEqual([page]);
    s.engine.select([id]);
    // Sans languettes (arête seule, 19 traits droits) : chaque trait mesure l'arête à l'échelle de la page.
    expect(s.solidNetPage(false)).toBe(true);
    const flat = lines(s, s.doc.pageIds()[1]!);
    expect(flat).toHaveLength(19);
    for (const e of flat) expect(Math.hypot(e.kind === "shape" ? e.shape.w : 0, e.kind === "shape" ? e.shape.h : 0)).toBeCloseTo((4 * 1920) / 29.7, 1);
  });

  it("OH49 M14 solidNetPage qui échoue : aucune page de plus, un avis à l'écran", async () => {
    const { s } = await setup();
    vi.spyOn(s.engine, "insertPages").mockReturnValue(null);
    expect(s.solidNetPage(true)).toBe(false);
    expect(s.doc.pageIds()).toHaveLength(1);
    expect(s.engine.state().error).toBe("Le patron n'a pas pu être posé.");
  });
  it("OH49 M14 solidNetPage sans languettes : 14 + 5 lignes ; prisme choisi : false, rien posé", async () => {
    const { s, page } = await setup();
    expect(s.solidNetPage(false)).toBe(true);
    const els = s.doc.elementIds(s.doc.pageIds()[1]!).map((i) => s.doc.element(i)!);
    expect(els.filter((e) => e.kind === "shape")).toHaveLength(19);
    expect(els.filter((e) => e.kind === "shape" && e.look?.strokeStyle === "dashed")).toHaveLength(5);
    const p = await setup("prism");
    expect(p.s.solidNetPage(true)).toBe(false);
    expect(p.s.doc.pageIds()).toEqual([p.page]);
    expect(page).toBeDefined();
  });
});

describe("OI82 activités dans la session", () => {
  it("visible admet activite.png : une activité inconnue pose son cadre (bande) sur la page", async () => {
    const base = await encodePng(1, 1, 4, new Uint8Array([1, 2, 3, 255]));
    const bytes = withPngText(base, ACTIVITY_KEY, JSON.stringify({ v: 1, type: "activite", modele: "futur", version: 1, settings: [] }));
    const blob = new Blob([bytes as BlobPart], { type: "image/png" });
    const assets = createAssetStore();
    const ref = { id: await assets.put(blob), name: "activite.png", mime: "image/png", size: bytes.length };
    const s = await createBoardSession(realCore.blank(), shared, assets);
    Object.defineProperty(s.stage, "clientWidth", { configurable: true, value: 640 });
    Object.defineProperty(s.stage, "clientHeight", { configurable: true, value: 480 });
    s.activate();
    const id = s.engine.run({ type: "AddImage", page: s.engine.state().page, asset: ref, w: 400, h: 300, matrix: [1, 0, 0, 1, 10, 10] })!.ids[0]!;
    s.engine.select([id]);
    await vi.waitFor(() => expect(s.webIndex.peek(ref.id)?.activity).toEqual({ etat: "inconnue", modele: "futur", version: 1 }));
    await vi.waitFor(() => expect(container.querySelector(`.rb-web-band[data-id="${id}"]`)).not.toBeNull());
    expect(s.engine.state().selectionWeb).toEqual({ id, type: "activite", trusted: false, modele: "futur" });
    s.dispose();
  });
});

describe("Vue éclatée de la séance", () => {
  function loader() {
    const reshapes: SolidSpec[] = [];
    const marks: Array<number | null> = [];
    const view: ModelView = {
      available: () => true,
      load: async () => ({ missing: [] }),
      draw: () => null,
      snapshot: async () => new Blob([new Uint8Array([137, 80, 78, 71])], { type: "image/png" }),
      reshape: (_m, spec) => { reshapes.push(spec); },
      highlightPiece: (_m, i) => { marks.push(i); },
      release: () => undefined,
      onLost: () => () => undefined,
    };
    const l: ModelViewLoader = { load: async () => view, peek: () => view };
    return { l, reshapes, marks };
  }
  const setup = async (kind: "cube" | "cylinder" = "cube") => {
    const { l, reshapes, marks } = loader();
    const s = await createBoardSession(realCore.blank(), { ...shared, modelView: l });
    vi.stubGlobal("matchMedia", (q: string) => ({ matches: true, media: q })); // mouvement réduit : écriture directe
    const id = (await s.poseSolid(kind, [300, 200]))!;
    const page = s.engine.state().page;
    const head = (): string => s.doc.elementIds(page)[0]!;
    const spec = (): SolidSpec => s.solidOf(head())!;
    return { s, id, page, reshapes, marks, head, spec };
  };
  afterEach(() => vi.unstubAllGlobals());

  it("explodeToggle : allume à 0,5 en une étape, éteint (explode et pieces retirés) en une étape, Ctrl+Z pas à pas", async () => {
    const { s, id, page, head, spec } = await setup();
    await s.explodeToggle();
    expect(s.doc.elementIds(page)).toHaveLength(1);
    expect(spec().explode).toBe(0.5);
    const lit = head();
    await s.movePiece(4, [0.2, 0, 0], [0, 0, 0, 1]);
    expect(spec().pieces).toHaveLength(1);
    await s.explodeToggle();
    expect(spec()).not.toHaveProperty("explode");
    expect(spec()).not.toHaveProperty("pieces");
    s.engine.undo();
    expect(spec().explode).toBe(0.5);
    expect(spec().pieces).toHaveLength(1);
    s.engine.undo();
    expect(head()).toBe(lit);
    expect(spec().pieces).toBeUndefined();
    s.engine.undo();
    expect(head()).toBe(id);
    expect(spec().explode).toBeUndefined();
    s.engine.redo();
    expect(spec().explode).toBe(0.5);
  });

  it("setSolidExplode : une étape, 0 écrit (vue allumée à 0), pièces gardées ; appuis rapides fusionnés", async () => {
    const { s, page, spec } = await setup();
    await s.setSolidExplode(0.3);
    expect(spec().explode).toBe(0.3);
    await s.movePiece(1, [0.1, 0, 0], [0, 0, 0, 1]);
    await s.setSolidExplode(0);
    expect(spec().explode).toBe(0);
    expect(spec().pieces).toHaveLength(1);
    await Promise.all([s.setSolidExplode(0.2), s.setSolidExplode(0.4), s.setSolidExplode(0.6)]);
    expect(spec().explode).toBe(0.6);
    expect(s.doc.elementIds(page)).toHaveLength(1);
    s.engine.undo();
    expect(spec().explode).toBe(0);
  });

  it("previewSolidExplode : montre dans la séance sans rien écrire", async () => {
    const { s, id, reshapes, head } = await setup();
    const version = s.doc.version();
    await s.previewSolidExplode(0.8);
    expect(reshapes.at(-1)?.explode).toBe(0.8);
    expect(s.doc.version()).toBe(version);
    expect(head()).toBe(id);
    await s.setSolidExplode(0.8);
    expect(s.solidOf(head())?.explode).toBe(0.8);
  });

  it("stepSolidExplode : pas de 5 %, deux appuis rapprochés font deux pas", async () => {
    const { s, spec } = await setup();
    await s.setSolidExplode(0.5);
    await Promise.all([s.stepSolidExplode(1), s.stepSolidExplode(1)]);
    expect(spec().explode).toBeCloseTo(0.6, 9);
    await s.stepSolidExplode(-1);
    expect(spec().explode).toBeCloseTo(0.55, 9);
    await Promise.all(Array.from({ length: 30 }, () => s.stepSolidExplode(-1)));
    expect(spec().explode).toBe(0);
  });

  it("movePiece : une étape ; aperçu sans écriture ; déplacement borné au cadre ; pièce non bougée non écrite", async () => {
    const { s, id, reshapes, head, spec } = await setup();
    await s.setSolidExplode(0.5);
    const before = head();
    const version = s.doc.version();
    await s.previewPiece(4, [0.3, 0, 0], [0, 0, 0, 1]);
    expect(reshapes.at(-1)?.pieces?.[0]).toEqual({ i: 4, move: [0.3, 0, 0], turn: [0, 0, 0, 1] });
    expect(s.doc.version()).toBe(version);
    await s.movePiece(4, [50, 0, 0], [0, 0, 0, 1]);
    const p = spec().pieces![0]!;
    expect(p.i).toBe(4);
    const centre = [0, 0, 0.5 + 0.6 * 0.5 * Math.hypot(1, 1, 1) * 0.5];
    expect(Math.hypot(...centre.map((c, k) => c + p.move[k]!))).toBeLessThanOrEqual(0.5 * Math.hypot(1, 1, 1) * 1.3 + 1e-6);
    expect(Math.hypot(...p.move)).toBeGreaterThan(0.1);
    s.engine.undo();
    expect(head()).toBe(before);
    expect(spec().pieces).toBeUndefined();
    expect(id).not.toBe(before);
    await s.movePiece(4, [0, 0, 0], [0, 0, 0, 1]);
    expect(spec().pieces).toBeUndefined();
  });

  it("resetPieces : retire les pièces en une étape ; rien sans pièce bougée", async () => {
    const { s, head, spec } = await setup();
    await s.setSolidExplode(0.5);
    const lit = head();
    await s.resetPieces();
    expect(head()).toBe(lit);
    await s.movePiece(2, [0.2, 0, 0], [0, 0, 0, 1]);
    await s.movePiece(3, [0, 0.2, 0], [0, 0, 0, 1]);
    expect(spec().pieces).toHaveLength(2);
    await s.resetPieces();
    expect(spec().pieces).toBeUndefined();
    expect(spec().explode).toBe(0.5);
    s.engine.undo();
    expect(spec().pieces).toHaveLength(2);
  });

  it("exclusivité : déplier retire l'écartement et les pièces, éclater retire le dépliage, dans la même étape", async () => {
    const { s, head, spec } = await setup();
    await s.setSolidExplode(0.5);
    await s.movePiece(2, [0.2, 0, 0], [0, 0, 0, 1]);
    await s.setSolidUnfold(0.5);
    expect(spec().unfold).toBe(0.5);
    expect(spec()).not.toHaveProperty("explode");
    expect(spec()).not.toHaveProperty("pieces");
    s.engine.undo();
    expect(spec().explode).toBe(0.5);
    expect(spec()).not.toHaveProperty("unfold");
    s.engine.undo();
    s.engine.undo();
    s.engine.select([head()]); // l'annulation ne garde pas la sélection
    await s.setSolidUnfold(1);
    await s.setSolidExplode(0.4);
    expect(spec().explode).toBe(0.4);
    expect(spec()).not.toHaveProperty("unfold");
    expect(head()).toBeTruthy();
  });

  it("pièce choisie : Pièce suivante fait le tour (nom, surlignage), Échap la relâche, le choix survit aux écritures", async () => {
    const { s, marks } = await setup("cylinder");
    expect(s.pieceChoice()).toEqual({ piece: null, name: null, mode: "move" });
    await s.nextPiece(); // pas de vue éclatée : rien
    expect(s.pieceChoice().piece).toBeNull();
    await s.setSolidExplode(0.5);
    await s.nextPiece();
    expect(s.pieceChoice()).toMatchObject({ piece: 0, name: "Disque du dessus" });
    await s.nextPiece();
    await s.nextPiece();
    expect(s.pieceChoice().name).toBe("Surface qui s'enroule");
    await s.nextPiece();
    expect(s.pieceChoice().piece).toBe(0);
    expect(marks.at(-1)).toBe(0);
    await s.movePiece(0, [0, 0.1, 0], [0, 0, 0, 1]);
    expect(s.pieceChoice().piece).toBe(0);
    s.releasePiece();
    expect(s.pieceChoice().piece).toBeNull();
    await s.solidIdle();
    expect(marks.at(-1)).toBeNull();
    s.setPieceMode("turn");
    expect(s.pieceChoice().mode).toBe("turn");
  });

  it("flèches : pièce choisie, déplacée de 5 % du rayon ou tournée de 15° ; sans pièce, la touche passe", async () => {
    const { s, spec } = await setup();
    await s.setSolidExplode(0.5);
    expect(s.pieceKey("ArrowRight")).toBe(false);
    await s.nextPiece();
    const i = s.pieceChoice().piece!;
    expect(s.pieceKey("ArrowRight")).toBe(true);
    expect(s.pieceKey("ArrowRight")).toBe(true);
    await s.solidIdle();
    const radius = 0.5 * Math.hypot(1, 1, 1) * 1.3;
    const m = spec().pieces!.find((p) => p.i === i)!.move;
    expect(Math.hypot(...m)).toBeCloseTo(2 * 0.05 * radius, 6);
    s.setPieceMode("turn");
    expect(s.pieceKey("ArrowDown")).toBe(true);
    await s.solidIdle();
    const q = spec().pieces!.find((p) => p.i === i)!.turn;
    expect(2 * Math.acos(Math.abs(q[3]))).toBeCloseTo((15 * Math.PI) / 180, 6);
    expect(s.pieceKey("a")).toBe(false);
  });

  it("prise au doigt : une pièce touchée est choisie, glisser la déplace en aperçu, le relâché écrit une étape, l'annulation n'écrit rien", async () => {
    const { s, page, reshapes, head, spec } = await setup();
    await s.setSolidExplode(0.5);
    const lit = head();
    const e = s.doc.element(lit)!;
    expect(e.kind).toBe("model3d");
    const miss = s.pieceGrab({ x: 0.001, y: 0.001 });
    expect(miss).toBeNull();
    const drag = s.pieceGrab({ x: 0.5, y: 0.5 });
    expect(drag).not.toBeNull();
    expect(s.pieceChoice().piece).not.toBeNull();
    const version = s.doc.version();
    drag!.move(0.05, 0, 20, 0);
    await s.solidIdle();
    expect(s.doc.version()).toBe(version);
    expect(reshapes.at(-1)?.pieces).toHaveLength(1);
    drag!.cancel();
    await s.solidIdle();
    expect(s.doc.version()).toBe(version);
    const again = s.pieceGrab({ x: 0.5, y: 0.5 })!;
    again.move(0.05, 0, 20, 0);
    again.commit();
    await s.solidIdle();
    expect(s.doc.elementIds(page)).toHaveLength(1);
    expect(spec().pieces).toHaveLength(1);
    expect(Math.hypot(...spec().pieces![0]!.move)).toBeGreaterThan(0);
    s.engine.undo();
    expect(head()).toBe(lit);
    s.engine.select([lit]);
    // mode « Tourner » : le même geste pivote la pièce
    s.setPieceMode("turn");
    const spin = s.pieceGrab({ x: 0.5, y: 0.5 })!;
    spin.move(0, 0, 60, 0);
    spin.commit();
    await s.solidIdle();
    const p = spec().pieces![0]!;
    expect(p.move).toEqual([0, 0, 0]);
    expect(2 * Math.acos(Math.abs(p.turn[3]))).toBeCloseTo((30 * Math.PI) / 180, 6);
  });

  const flush = (): Promise<void> => new Promise((r) => setTimeout(r, 0));
  const animated = () => {
    let queue: Array<(t: number) => void> = [];
    let now = 0;
    vi.stubGlobal("requestAnimationFrame", (cb: (t: number) => void) => queue.push(cb));
    vi.stubGlobal("matchMedia", (q: string) => ({ matches: false, media: q }));
    const tick = async (n = 1): Promise<void> => {
      for (let i = 0; i < n; i++) {
        const cur = queue;
        queue = [];
        now += 40;
        for (const cb of cur) cb(now);
        await flush();
      }
    };
    const until = async (p: Promise<unknown>): Promise<void> => {
      let over = false;
      void p.then(() => { over = true; });
      for (let i = 0; i < 100 && !over; i++) await tick();
      expect(over).toBe(true);
    };
    return { tick, until };
  };

  it("deuxième appui sur « Vue éclatée » pendant l'animation d'ouverture : il éteint (la demande, pas l'état écrit)", async () => {
    const { s, spec, reshapes } = await setup();
    const frames = animated();
    const a = s.explodeToggle();
    expect(s.explodeRequested()).toBe(true);
    await frames.tick(2);
    expect(spec()).not.toHaveProperty("explode"); // pas encore écrit
    const b = s.explodeToggle();
    expect(s.explodeRequested()).toBe(false);
    await frames.until(Promise.all([a, b]));
    expect(spec()).not.toHaveProperty("explode");
    expect(s.explodeRequested()).toBeNull();
    // Relecture : la vue montrée revient au solide écrit (aucun aperçu fantôme d'écartement minuscule).
    expect(reshapes.at(-1)).not.toHaveProperty("explode");
  });

  it("glissé d'une pièce : les aperçus sont fusionnés (un seul rendu pour douze pas tenus d'un trait)", async () => {
    const { s, reshapes } = await setup();
    await s.setSolidExplode(0.5);
    const drag = s.pieceGrab({ x: 0.5, y: 0.5 })!;
    expect(drag).not.toBeNull();
    await s.solidIdle();
    const before = reshapes.length;
    for (let n = 0; n < 12; n++) drag.move(0.01, 0, 5, 0);
    await s.solidIdle();
    expect(reshapes.length - before).toBeLessThanOrEqual(2);
    expect(reshapes.at(-1)?.pieces).toHaveLength(1);
    drag.cancel();
    await s.solidIdle();
  });

  it("écartement 0 sans pièce bougée : aucune pièce prise (le doigt fait tourner le solide) ; une pièce déjà bougée la rend prenable", async () => {
    const { s } = await setup();
    await s.setSolidExplode(0);
    expect(s.pieceGrab({ x: 0.5, y: 0.5 })).toBeNull();
    expect(s.pieceChoice().piece).toBeNull();
    await s.movePiece(4, [0.2, 0, 0], [0, 0, 0, 1]);
    await s.solidIdle();
    expect(s.pieceGrab({ x: 0.5, y: 0.5 })).not.toBeNull();
  });
});

describe("OI81-R2 : une seule liste de retraits pour dispose et l'échec de la création", () => {
  /** Abonnements vivants de la session aux objets partagés entre onglets : style courant, réglages, et l'écouteur
   *  `online` de la fenêtre (posé par les cadres web, retiré par `webFrames.dispose`). */
  const counted = (): { readonly shared: SessionShared; readonly live: () => { style: number; settings: number; online: number } } => {
    let style = 0;
    let settings = 0;
    let online = 0;
    const add = window.addEventListener.bind(window);
    const remove = window.removeEventListener.bind(window);
    vi.spyOn(window, "addEventListener").mockImplementation((type: string, ...rest: [EventListenerOrEventListenerObject, (boolean | AddEventListenerOptions)?]) => {
      if (type === "online") online++;
      add(type, ...rest);
    });
    vi.spyOn(window, "removeEventListener").mockImplementation((type: string, ...rest: [EventListenerOrEventListenerObject, (boolean | EventListenerOptions)?]) => {
      if (type === "online") online--;
      remove(type, ...rest);
    });
    const hub = createSharedItemStyle(() => null, () => undefined);
    const store = shared.settings;
    return {
      shared: {
        ...shared,
        ...hub,
        subscribeItemStyle(cb) {
          style++;
          const off = hub.subscribeItemStyle!(cb);
          return () => {
            style--;
            off();
          };
        },
        settings: {
          ...store,
          onChange(cb) {
            settings++;
            const off = store.onChange(cb);
            return () => {
              settings--;
              off();
            };
          },
        },
      },
      live: () => ({ style, settings, online }),
    };
  };

  it("onglet fermé après des traits, des changements de style, des annulations et des rétablissements : aucun abonnement partagé ne reste", async () => {
    const c = counted();
    const doc = realCore.blank();
    const page = doc.pageIds()[0]!;
    const s = await createBoardSession(doc, c.shared);
    expect(c.live()).toEqual({ style: 1, settings: 1, online: 1 });
    s.activate();
    s.engine.setTool("pen");
    const cam = s.engine.camera();
    const at = (x: number, y: number, t: number) => ({ x: x * cam.zoom + cam.tx, y: y * cam.zoom + cam.ty, pressure: 0.5, tiltX: 0, tiltY: 0, t });
    s.engine.sink.begin(1, "pen", [at(100, 100, 0), at(160, 120, 16), at(220, 140, 32)]);
    s.engine.sink.close(1, "end");
    expect(doc.elementIds(page)).toHaveLength(1);
    s.engine.setItemStyle({ opacity: 40 });
    s.engine.undo();
    expect(doc.elementIds(page)).toHaveLength(0);
    s.engine.redo();
    expect(doc.elementIds(page)).toHaveLength(1);
    s.engine.setItemStyle({ width: 9 });
    s.engine.undo();
    s.dispose();
    expect(c.live()).toEqual({ style: 0, settings: 0, online: 0 });
  });

  it("création qui échoue à sa dernière étape : aucun abonnement partagé ne reste, l'erreur est relancée", async () => {
    const c = counted();
    const doc = realCore.blank();
    // Dernière étape de la construction : l'écouteur `webglcontextlost` de la scène (rendu Canvas 2D ici, seul à le poser).
    // Tout ce que la session pose avant de rendre la session est déjà posé.
    const add = HTMLCanvasElement.prototype.addEventListener;
    const spy = vi.spyOn(HTMLCanvasElement.prototype, "addEventListener").mockImplementation(function (this: HTMLCanvasElement, type, ...rest) {
      if (type === "webglcontextlost") throw new Error("boum");
      return add.call(this, type, ...rest);
    });
    try {
      await expect(createBoardSession(doc, c.shared)).rejects.toThrow("boum");
    } finally {
      spy.mockRestore();
    }
    expect(c.live()).toEqual({ style: 0, settings: 0, online: 0 });
    expect(container.children).toHaveLength(0);
    doc.free();
  });
});
