/**
 * OH49 (#4) : outil Solides. Un toucher (relâché sous le seuil) pose la sorte choisie centrée sur le doigt ; Entrée la
 * pose au centre de la vue (sans répétition). Glisser : pose au milieu du geste
 * (OT36, C28, 25/12/2026 : renverse « glisser : rien » d'OH49). Le choix de la sorte et la pose vivent dans la séance
 * (`ctx.poseSolid`) : l'outil n'importe rien de `platform/` (GC5).
 */
import { screenToWorld } from "../camera";
import type { CloseReason } from "../input/gesture";
import { enterAction } from "../input/keys";
import { CURSOR_HOME_PX } from "./node-cursor";
import { SELECT_TOL_PX } from "./select";
import { HOLD_SLOP } from "./table";
import { NO_LIVE, type LivePart, type SolidsTool, type ToolContext } from "./tool";

interface Press { readonly x: number; readonly y: number; lx: number; ly: number; moved: number }

export function createSolidsTool(ctx: ToolContext): SolidsTool {
  const presses = new Map<number, Press>();
  return {
    begin(pointerId, samples) {
      const s = samples[0];
      if (s) presses.set(pointerId, { x: s.x, y: s.y, lx: s.x, ly: s.y, moved: 0 });
    },
    extend(pointerId, samples) {
      const p = presses.get(pointerId);
      if (!p) return;
      for (const s of samples) {
        p.moved = Math.max(p.moved, Math.hypot(s.x - p.x, s.y - p.y));
        p.lx = s.x;
        p.ly = s.y;
      }
    },
    frame() {},
    close(pointerId, how: CloseReason) {
      const p = presses.get(pointerId);
      presses.delete(pointerId);
      if (!p || how !== "end") return;
      // OT36 (C28) : un glisser pose aussi, au milieu du geste ; sous le seuil, au point d'appui.
      // Parti d'un objet : rien (le glisser voulait le déplacer).
      if (p.moved >= HOLD_SLOP) {
        const [wx, wy] = screenToWorld(ctx.camera(), p.x, p.y);
        if (ctx.doc.hitTest(ctx.page(), wx, wy, SELECT_TOL_PX / ctx.camera().zoom) !== null) return;
      }
      const [x, y] = p.moved >= HOLD_SLOP ? [(p.x + p.lx) / 2, (p.y + p.ly) / 2] : [p.x, p.y];
      ctx.poseSolid?.(screenToWorld(ctx.camera(), x, y));
    },
    live(): LivePart { return NO_LIVE; },
    active: () => presses.size > 0,
    key(e) {
      if (!enterAction(e)) return false;
      if (e.repeat === true) return true;
      ctx.poseSolid?.(ctx.viewCenter?.() ?? screenToWorld(ctx.camera(), CURSOR_HOME_PX[0], CURSOR_HOME_PX[1]));
      return true;
    },
  };
}
