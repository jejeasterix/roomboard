// OH46 M4 (cadrage #26 à #29, H15) : outil Formule. Un toucher (ou un clic) sans glisser sur la page demande à l'hôte
// d'ouvrir l'éditeur de formule au point touché ; l'outil n'écrit rien : la pose se fait à « Terminé » (une étape).
import { screenToWorld } from "../camera";
import type { InputSample } from "../input/sampler";
import { NO_LIVE, type GestureTool, type ToolContext } from "./tool";

/** Glisser au-delà de ce rayon (px d'écran) : pas un toucher, rien ne s'ouvre. */
export const FORMULA_TAP_SLOP = 12;

export function createFormulaTool(ctx: ToolContext, open: (at: readonly [number, number]) => void): GestureTool {
  const starts = new Map<number, { readonly x: number; readonly y: number; moved: boolean }>();
  const watch = (id: number, samples: readonly InputSample[]): void => {
    const s = starts.get(id);
    if (s === undefined) return;
    for (const p of samples) if (Math.hypot(p.x - s.x, p.y - s.y) > FORMULA_TAP_SLOP) s.moved = true;
  };
  return {
    begin(id, samples) {
      const p = samples[0];
      if (p !== undefined) starts.set(id, { x: p.x, y: p.y, moved: false });
    },
    extend: (id, samples) => watch(id, samples),
    frame() {},
    close(id, how) {
      const s = starts.get(id);
      starts.delete(id);
      if (s === undefined || how !== "end" || s.moved) return;
      open(screenToWorld(ctx.camera(), s.x, s.y));
    },
    live: () => NO_LIVE,
    active: () => starts.size > 0,
  };
}
