// OH12 (O2, cadrage #12 à #15) : pointeur laser. Nourrit la traînée du module d'effacement ; n'écrit jamais dans le
// document ni dans l'historique. Hors de SWITCHABLE (router.ts:92) : une paume posée pendant qu'on montre n'efface rien.
// `active()` reste faux : c'est `fading.active(now)` qui tient la boucle d'images du moteur (cadrage DA-3).
import { screenToWorld } from "../camera";
import type { InputSample } from "../input/sampler";
import { NO_LIVE, type GestureTool, type ToolContext } from "./tool";

export function createLaserTool(ctx: ToolContext): GestureTool {
  const clock = (): number => ctx.now?.() ?? performance.now();
  const add = (id: number, samples: readonly InputSample[]): void => {
    const f = ctx.fading;
    if (f === undefined) return;
    const cam = ctx.camera();
    const now = clock();
    for (const s of samples) {
      if (!Number.isFinite(s.x) || !Number.isFinite(s.y)) continue;
      const [x, y] = screenToWorld(cam, s.x, s.y);
      f.trail(id, x, y, now);
    }
  };
  return {
    begin: (id, samples) => add(id, samples),
    extend: (id, samples) => add(id, samples),
    frame() {},
    close: (id) => ctx.fading?.endTrail(id),
    live: () => NO_LIVE,
    active: () => false,
  };
}
