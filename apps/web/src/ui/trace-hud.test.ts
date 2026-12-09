// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from "vitest";
import { ICON_VIEWBOX } from "./icons";
import { BUBBLE_GAP_TOUCH_PX, createTraceHud, FINISH_LABEL, REMOVE_LABEL, TRACE_BUTTON_PX, type TraceHudState } from "./trace-hud";

afterEach(() => {
  document.body.replaceChildren();
});

const STATE: TraceHudState = { at: [100, 200], canFinish: true, canRemove: true, label: { text: "3 cases", at: [150, 200] } };
const events = () => ({ onFinish: vi.fn(), onRemove: vi.fn() });

describe("HUD du Tracé (OG71, D24)", () => {
  it("deux boutons de 48 px, icônes seules nommées, dans l'ordre Retirer puis Terminer", () => {
    const hud = createTraceHud(document.body, events());
    hud.show(STATE);
    const bs = [...hud.element.querySelectorAll<HTMLButtonElement>("button[data-trace-action]")];
    expect(bs.map((b) => b.dataset["traceAction"])).toEqual(["remove", "finish"]);
    expect(bs.map((b) => b.getAttribute("aria-label"))).toEqual([REMOVE_LABEL, FINISH_LABEL]);
    for (const b of bs) {
      expect(b.style.minWidth).toBe(`${TRACE_BUTTON_PX}px`);
      expect(b.style.minHeight).toBe("48px");
      expect(b.querySelector("svg")?.getAttribute("viewBox")).toBe(ICON_VIEWBOX);
      expect(b.textContent).toBe("");
    }
  });
  it("Terminer et Retirer appellent leurs rappels ; l'appui sur le HUD ne remonte pas à la scène", () => {
    const ev = events();
    const hud = createTraceHud(document.body, ev);
    hud.show(STATE);
    const seen = vi.fn();
    document.body.addEventListener("pointerdown", seen);
    const finish = hud.element.querySelector<HTMLButtonElement>('[data-trace-action="finish"]')!;
    finish.dispatchEvent(new Event("pointerdown", { bubbles: true }));
    finish.click();
    hud.element.querySelector<HTMLButtonElement>('[data-trace-action="remove"]')!.click();
    expect(ev.onFinish).toHaveBeenCalledTimes(1);
    expect(ev.onRemove).toHaveBeenCalledTimes(1);
    expect(seen).not.toHaveBeenCalled();
  });
  it("boutons inactifs selon l'état ; at null : boutons cachés, étiquette de fermeture seule", () => {
    const hud = createTraceHud(document.body, events());
    hud.show({ ...STATE, canFinish: false });
    expect(hud.element.querySelector<HTMLButtonElement>('[data-trace-action="finish"]')!.disabled).toBe(true);
    expect(hud.element.querySelector<HTMLButtonElement>('[data-trace-action="remove"]')!.disabled).toBe(false);
    hud.show({ at: null, canFinish: false, canRemove: false, label: { text: "Aire : 6 cases · Périmètre : 12 cases", at: [10, 10] } });
    expect(hud.element.querySelector<HTMLElement>(".rb-trace-actions")!.hidden).toBe(true);
    expect(hud.element.querySelector("[data-trace-label]")!.textContent).toBe("Aire : 6 cases · Périmètre : 12 cases");
  });
  it("étiquette vive (aria-live polite) ; label null : cachée ; hide ; destroy retire la racine", () => {
    const host = document.createElement("div");
    document.body.append(host);
    const hud = createTraceHud(host, events());
    expect(hud.element.hidden).toBe(true);
    hud.show(STATE);
    const label = hud.element.querySelector<HTMLElement>("[data-trace-label]")!;
    expect(label.getAttribute("aria-live")).toBe("off"); // revue T12 (n° 8) : le segment en cours n'est pas annoncé
    expect(label.textContent).toBe("3 cases");
    expect(label.hidden).toBe(false);
    hud.show({ ...STATE, label: null });
    expect(label.hidden).toBe(true);
    hud.hide();
    expect(hud.element.hidden).toBe(true);
    hud.destroy();
    expect(host.querySelector(".rb-trace-hud")).toBeNull();
  });
  it("revue T12 (n° 8) : pendant un glisser, les cases du segment ne sont pas annoncées ; seule l'étiquette de fermeture l'est", () => {
    const hud = createTraceHud(document.body, events());
    const label = (): HTMLElement => hud.element.querySelector<HTMLElement>("[data-trace-label]")!;
    for (const n of [1, 2, 3]) {
      hud.show({ ...STATE, label: { text: `${n} cases`, at: [150, 200] } });
      expect(label().getAttribute("aria-live")).toBe("off");
    }
    hud.show({ at: null, canFinish: false, canRemove: false, label: { text: "Aire : 6 cases · Périmètre : 12 cases", at: [10, 10] } });
    expect(label().getAttribute("aria-live")).toBe("polite");
    expect(label().textContent).toBe("Aire : 6 cases · Périmètre : 12 cases");
    hud.show(STATE);
    expect(label().getAttribute("aria-live")).toBe("off");
  });
});

describe("OH47 bulle d'angle (#15)", () => {
  const big = (): void => {
    Object.defineProperty(document.body, "clientWidth", { value: 1000, configurable: true });
    Object.defineProperty(document.body, "clientHeight", { value: 800, configurable: true });
  };
  it("OH47 bulle : texte « 30° » de classe rb-instrument-bubble, centrée au-dessus du point à l'écart donné ; boutons et étiquette cachés", () => {
    big();
    const hud = createTraceHud(document.body, events());
    hud.show({ at: null, canFinish: false, canRemove: false, label: null, bubble: { text: "30°", at: [200, 300], gap: BUBBLE_GAP_TOUCH_PX } });
    const svg = hud.element.querySelector<SVGSVGElement>("[data-trace-bubble]")!;
    expect(svg.style.display).not.toBe("none");
    const t = svg.querySelector("text")!;
    expect(t.getAttribute("class")).toBe("rb-instrument-bubble");
    expect(t.textContent).toBe("30°");
    // Largeur 3 × 8 + 8 = 32, hauteur 16 : centre en (200, 300 − 48).
    expect(svg.style.left).toBe("184px");
    expect(svg.style.top).toBe("244px");
    expect(hud.element.querySelector<HTMLElement>(".rb-trace-actions")!.hidden).toBe(true);
    expect(hud.element.querySelector<HTMLElement>("[data-trace-label]")!.hidden).toBe(true);
  });
  it("OH47 bulle : absente ou null : cachée ; un état du Tracé sans bulle la cache", () => {
    big();
    const hud = createTraceHud(document.body, events());
    hud.show({ at: null, canFinish: false, canRemove: false, label: null, bubble: { text: "45°", at: [200, 300], gap: 16 } });
    hud.show(STATE);
    expect(hud.element.querySelector<SVGSVGElement>("[data-trace-bubble]")!.style.display).toBe("none");
  });
});
