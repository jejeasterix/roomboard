/**
 * OI68 (T4, D18, D19) : outil Cadre. Glisser au doigt, à la souris ou au stylet : un cadre libre au rectangle tiré ;
 * Entrée pose un cadre A4 portrait au centre de la vue, Maj+Entrée un A4 paysage (le moteur place, `placeA4`).
 * Aperçu sans écriture ; une seule écriture au relâché (`ctx.addFrame`, un lot d'annulation) ; jamais deux cadres qui se recouvrent.
 */
import type { Bounds } from "../../core/api";
import { screenToWorld } from "../camera";
import { FRAME_OVERLAP_MESSAGE, overlaps, slideFrames } from "../frames";
import type { CloseReason } from "../input/gesture";
import { enterAction } from "../input/keys";
import { EMPTY_OVERLAY, type ShapePreview } from "../render/overlay";
import { magnetPoint } from "./magnet";
import { MIN_SHAPE_PX } from "./shape";
import { NO_LIVE, type FrameTool, type LivePart, type ToolContext } from "./tool";

/** Bord du cadre au repos (jeton `--rf-gray-500`) : 1 px d'écran, quel que soit le zoom. */
const EDGE = "#888888";

interface Draft {
  readonly page: string;
  readonly x0: number;
  readonly y0: number;
  x1: number;
  y1: number;
  readonly zoom: number;
}
const NONE: ReadonlySet<string> = new Set<string>();

export function createFrameTool(ctx: ToolContext): FrameTool {
  const drafts = new Map<number, Draft>();
  /** Rectangle normalisé du geste, ou null sous `MIN_SHAPE_PX` d'écran sur un axe. */
  const rectOf = (d: Draft): Bounds | null => {
    if (Math.abs(d.x1 - d.x0) * d.zoom < MIN_SHAPE_PX || Math.abs(d.y1 - d.y0) * d.zoom < MIN_SHAPE_PX) return null;
    // OT70 : coins aimantés comme ceux d'une forme ; aplati par l'aimant : rien.
    const [ax, ay] = magnetPoint(ctx, d.page, d.x0, d.y0);
    const [bx, by] = magnetPoint(ctx, d.page, d.x1, d.y1);
    if (ax === bx || ay === by) return null;
    return { x0: Math.min(ax, bx), y0: Math.min(ay, by), x1: Math.max(ax, bx), y1: Math.max(ay, by) };
  };
  return {
    begin(pointerId, samples) {
      const s = samples[0];
      if (!s) return;
      const cam = ctx.camera();
      const [x, y] = screenToWorld(cam, s.x, s.y);
      drafts.set(pointerId, { page: ctx.page(), x0: x, y0: y, x1: x, y1: y, zoom: cam.zoom });
    },
    extend(pointerId, samples) {
      const d = drafts.get(pointerId);
      const s = samples[samples.length - 1];
      if (!d || !s) return;
      const [x, y] = screenToWorld(ctx.camera(), s.x, s.y);
      d.x1 = x;
      d.y1 = y;
    },
    frame() {},
    close(pointerId, how: CloseReason) {
      const d = drafts.get(pointerId);
      drafts.delete(pointerId);
      if (!d || how !== "end") return;
      const rect = rectOf(d);
      if (rect === null) return;
      if (overlaps(slideFrames(ctx.doc, d.page), rect)) {
        ctx.notice?.(FRAME_OVERLAP_MESSAGE);
        return;
      }
      // L'outil reste choisi : on enchaîne les diapos.
      ctx.addFrame?.("free", rect);
    },
    live(): LivePart {
      const shapes: ShapePreview[] = [];
      for (const d of drafts.values()) {
        const r = rectOf(d);
        if (r !== null) shapes.push({ shape: "rect", x0: r.x0, y0: r.y0, x1: r.x1, y1: r.y1, style: { color: EDGE, width: 1 / d.zoom }, fill: null });
      }
      return shapes.length === 0 ? NO_LIVE : { strokes: [], erasers: [], hidden: NONE, overlay: { ...EMPTY_OVERLAY, shapes } };
    },
    active: () => drafts.size > 0,
    /** Entrée : A4 portrait ; Maj+Entrée : A4 paysage ; tenue : prise sans effet ; avec Ctrl, Alt ou Cmd : non prise. */
    key(e) {
      if (!enterAction({ ...e, shiftKey: false })) return false;
      if (e.repeat === true) return true;
      // L'outil reste choisi, comme après un cadre dessiné : le moteur choisit le cadre posé (essai navigateur).
      ctx.placeA4?.(e.shiftKey ? "landscape" : "portrait");
      return true;
    },
  };
}
