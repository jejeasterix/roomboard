/**
 * OK25 (D13, D16) : outil Zone quadrillée, patron de l'outil Cadre (`frame.ts`). Glisser au doigt, à la souris ou au
 * stylet : une zone au rectangle tiré ; Entrée : une zone de 8 × 5 cases au centre de la vue. Le modèle choisi et la pose
 * vivent dans la séance (`ctx.placeZone`, image de repli et grille en une étape) : l'outil n'importe rien de `platform/`.
 */
import type { Bounds } from "../../core/api";
import { screenToWorld } from "../camera";
import type { CloseReason } from "../input/gesture";
import { enterAction } from "../input/keys";
import { EMPTY_OVERLAY, type ShapePreview } from "../render/overlay";
import { CURSOR_HOME_PX } from "./node-cursor";
import { MIN_SHAPE_PX } from "./shape";
import { NO_LIVE, type GridZoneTool, type LivePart, type ToolContext } from "./tool";

/** Bord de l'aperçu (jeton `--rf-violet-600`) : 1 px d'écran, quel que soit le zoom. */
const EDGE = "#6044EB";

interface Draft {
  readonly x0: number;
  readonly y0: number;
  x1: number;
  y1: number;
  readonly zoom: number;
}
const NONE: ReadonlySet<string> = new Set<string>();

export function createGridZoneTool(ctx: ToolContext): GridZoneTool {
  const drafts = new Map<number, Draft>();
  /** Rectangle normalisé du geste, ou null sous `MIN_SHAPE_PX` d'écran sur un axe. */
  const rectOf = (d: Draft): Bounds | null => {
    if (Math.abs(d.x1 - d.x0) * d.zoom < MIN_SHAPE_PX || Math.abs(d.y1 - d.y0) * d.zoom < MIN_SHAPE_PX) return null;
    return { x0: Math.min(d.x0, d.x1), y0: Math.min(d.y0, d.y1), x1: Math.max(d.x0, d.x1), y1: Math.max(d.y0, d.y1) };
  };
  return {
    begin(pointerId, samples) {
      const s = samples[0];
      if (!s) return;
      const cam = ctx.camera();
      const [x, y] = screenToWorld(cam, s.x, s.y);
      drafts.set(pointerId, { x0: x, y0: y, x1: x, y1: y, zoom: cam.zoom });
    },
    extend(pointerId, samples) {
      const d = drafts.get(pointerId);
      const s = samples[samples.length - 1];
      if (!d || !s) return;
      [d.x1, d.y1] = screenToWorld(ctx.camera(), s.x, s.y);
    },
    frame() {},
    close(pointerId, how: CloseReason) {
      const d = drafts.get(pointerId);
      drafts.delete(pointerId);
      const rect = d && how === "end" ? rectOf(d) : null;
      if (rect !== null) ctx.placeZone?.(rect);
    },
    live(): LivePart {
      const shapes: ShapePreview[] = [];
      for (const d of drafts.values()) {
        const r = rectOf(d);
        if (r !== null) shapes.push({ shape: "rect", ...r, style: { color: EDGE, width: 1 / d.zoom }, fill: null });
      }
      return shapes.length === 0 ? NO_LIVE : { strokes: [], erasers: [], hidden: NONE, overlay: { ...EMPTY_OVERLAY, shapes } };
    },
    active: () => drafts.size > 0,
    /** Entrée : une zone au centre de la vue ; tenue : prise sans effet ; avec Ctrl, Alt ou Cmd : non prise. */
    key(e) {
      if (!enterAction(e)) return false;
      if (e.repeat === true) return true;
      ctx.placeZone?.(ctx.viewCenter?.() ?? screenToWorld(ctx.camera(), CURSOR_HOME_PX[0], CURSOR_HOME_PX[1]));
      return true;
    },
  };
}
