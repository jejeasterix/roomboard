// OS17 : essais de fluidité hors du rendu. Le rendu lit les siens par `renderTrials` ; la surface réduite (B5) borne la
// densité donnée au moteur ; le plein écran (B6) passe par son port.
import type { RenderTrials } from "../engine/render/renderer";
import type { EngineSettings, SettingsStore } from "../engine/settings";
import type { FullscreenPort } from "../platform/fullscreen";

/** B5 : pixels du tampon au plus (2560 × 1440). */
const MAX_SURFACE = 2560 * 1440;

/** B5 : densité réduite pour que la toile `width × height` (px CSS) tienne dans la borne ; sinon `dpr` inchangé. */
export function boundedDpr(width: number, height: number, dpr: number): number {
  return width * height * dpr * dpr > MAX_SURFACE ? Math.sqrt(MAX_SURFACE / (width * height)) : dpr;
}

export function renderTrials(s: EngineSettings): RenderTrials {
  return {
    liveBox: s.liveBox === "on",
    inkAlpha: s.inkAlpha === "on",
    opaqueScene: s.opaqueScene === "on",
    gesturePreview: s.gesturePreview === "on",
  };
}

/**
 * B6 : plein écran hors présentation. `enter` est appelé dans le geste qui change le réglage (le navigateur l'exige).
 * Un refus, ou une sortie par Échap, remet le réglage à « éteint ». Présenter garde ce plein écran en sortant : il ne
 * quitte que celui qu'il a ouvert.
 */
export function bindFullscreenTrial(settings: SettingsStore, port: FullscreenPort): void {
  const off = (): void => settings.set({ ...settings.get(), fullscreen: "off" });
  let asked = false;
  const apply = (s: EngineSettings): void => {
    const want = s.fullscreen === "on";
    if (want === asked) return;
    asked = want;
    if (!want) void port.exit();
    else
      void port.enter().then((granted) => {
        if (!granted) off();
      });
  };
  port.onLeave(off);
  settings.onChange(apply);
  apply(settings.get());
}
