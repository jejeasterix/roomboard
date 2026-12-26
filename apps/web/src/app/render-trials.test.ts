// OS17 : montage des essais de fluidité hors du rendu : surface réduite (B5) et plein écran (B6).
import { describe, expect, it, vi } from "vitest";
import { createSettingsStore, DEFAULT_SETTINGS } from "../engine/settings";
import { bindFullscreenTrial, boundedDpr, renderTrials } from "./render-trials";

const ON = { ...DEFAULT_SETTINGS, fullscreen: "on" as const };
const flush = () => new Promise<void>((r) => setTimeout(r, 0));

function port(granted = true) {
  let left: () => void = () => {};
  const off = vi.fn();
  return {
    enter: vi.fn(async () => granted),
    exit: vi.fn(async () => undefined),
    onLeave: (cb: () => void) => ((left = cb), off),
    leave: () => left(),
  };
}

describe("boundedDpr (B5)", () => {
  it("au plus 2560 × 1440 pixels de tampon ; en dessous, la densité est rendue telle quelle", () => {
    expect(boundedDpr(1280, 720, 1)).toBe(1);
    expect(boundedDpr(1280, 720, 2)).toBe(2);
    const d = boundedDpr(1920, 1080, 2);
    expect(Math.round(1920 * d)).toBe(2560);
    expect(Math.round(1080 * d)).toBe(1440);
    expect(boundedDpr(0, 0, 2)).toBe(2);
  });
});

describe("renderTrials", () => {
  it("éteints par défaut sauf l'image gardée pendant les gestes (OU33), chacun suit son réglage", () => {
    expect(renderTrials(DEFAULT_SETTINGS)).toEqual({ liveBox: false, inkAlpha: false, opaqueScene: false, gesturePreview: true });
    expect(renderTrials({ ...DEFAULT_SETTINGS, gesturePreview: "off" }).gesturePreview).toBe(false);
    expect(renderTrials({ ...DEFAULT_SETTINGS, inkAlpha: "on" }).inkAlpha).toBe(true);
  });
});

describe("bindFullscreenTrial (B6)", () => {
  it("demandé tout de suite au toucher, quitté quand l'essai s'éteint ; un autre réglage ne fait rien", () => {
    const store = createSettingsStore(DEFAULT_SETTINGS);
    const p = port();
    bindFullscreenTrial(store, p);
    expect(p.enter).not.toHaveBeenCalled();
    store.set(ON);
    expect(p.enter).toHaveBeenCalledTimes(1); // dans le même geste : le navigateur l'exige
    store.set({ ...ON, finger: "draw" });
    expect(p.enter).toHaveBeenCalledTimes(1);
    store.set(DEFAULT_SETTINGS);
    expect(p.exit).toHaveBeenCalledTimes(1);
  });

  it("refus, ou sortie par Échap : le réglage revient à éteint", async () => {
    const refused = createSettingsStore(DEFAULT_SETTINGS);
    bindFullscreenTrial(refused, port(false));
    refused.set(ON);
    await flush();
    expect(refused.get().fullscreen).toBe("off");
    const store = createSettingsStore(DEFAULT_SETTINGS);
    const p = port();
    bindFullscreenTrial(store, p);
    store.set(ON);
    p.leave();
    expect(store.get().fullscreen).toBe("off");
  });

  it("allumé par l'adresse : demandé au montage", () => {
    const p = port();
    bindFullscreenTrial(createSettingsStore(ON), p);
    expect(p.enter).toHaveBeenCalledTimes(1);
  });
});
