/**
 * « Modifier les points » (OG12, n° 20 à 23, DA-7) : édition des points d'une ligne ou d'une flèche non coudée, adaptée de
 * `LinearElementEditor` d'Excalidraw (packages/element/src/linearElementEditor.ts, MIT). Une SetLinePoints au relâché
 * (une étape par glisser) ; aperçu dans le calque d'édition, élément masqué pendant le glisser.
 * Ligne fermée (lot 2a) : milieu du segment de fermeture, aucune liaison, trois sommets au moins ; comportement adapté de
 * `linearElementEditor.ts` (Excalidraw, MIT).
 * OG71 (D32, D33) : un toucher sur un « + » insère un sommet (milieu aimanté, ou brut s'il retombe sur un bout) ; un glisser
 * qui pose un sommet sur son voisin n'écrit rien ; au doigt et au stylet, un appui de `HOLD_MS` sur un sommet le retire
 * (refusé sous 3 points, le glisser continue alors ; revue T12, n° 5), la souris le retire par Suppr ; au doigt et au
 * stylet, un sommet ne glisse qu'au-delà de `HOLD_SLOP` px d'écran (la souris garde 2 px).
 * Licence : le comportement reprend Excalidraw (MIT, © Excalidraw contributors), voir THIRD_PARTY_NOTICES.md.
 */
import type { ShapeElement } from "../../core/api";
import { elbowedOf } from "../../core/look";
import { isClosedShape, isSegment } from "../../core/shapes";
import { screenToWorld } from "../camera";
import type { CloseReason } from "../input/gesture";
import { EMPTY_OVERLAY } from "../render/overlay";
import { dragLine, mid, pickHandle, pointHandles, worldPoints, type DraggedLine, type PointHit } from "./line-points";
import { DRAG_THRESHOLD_PX, SELECT_TOL_PX } from "./select";
import { HOLD_MS, HOLD_SLOP } from "./table";
import type { GestureTool, LivePart, ToolContext } from "./tool";

export interface LineEditor extends GestureTool {
  readonly id: string;
  selectedPoints(): readonly number[];
  removeSelected(): boolean;
}

interface Drag {
  readonly pointerId: number;
  readonly hit: PointHit;
  readonly x0: number;
  readonly y0: number;
  x: number;
  y: number;
  readonly zoom: number;
  readonly touch: boolean;
  /** OG71 (D33) : seuil du glisser, px d'écran : `HOLD_SLOP` au doigt et au stylet, `DRAG_THRESHOLD_PX` à la souris. */
  readonly slop: number;
  /** OG71 (D33) : appui long armé sur un sommet, ou null. */
  hold: ReturnType<typeof setTimeout> | null;
}

const NONE: ReadonlySet<string> = new Set<string>();

/** OG71 (D32) : le sommet `i` se confond avec un voisin (côté de fermeture compris). */
function doubled(pts: readonly (readonly [number, number])[], i: number, closed: boolean): boolean {
  const n = pts.length;
  const p = pts[i]!;
  const prev = i > 0 ? pts[i - 1] : closed ? pts[n - 1] : undefined;
  const next = i < n - 1 ? pts[i + 1] : closed ? pts[0] : undefined;
  const same = (q: readonly [number, number] | undefined): boolean => q !== undefined && q[0] === p[0] && q[1] === p[1];
  return same(prev) || same(next);
}

export function createLineEditor(ctx: ToolContext, id: string, exit: () => void): LineEditor {
  let selected: number[] = [];
  let drag: Drag | null = null;
  const view = (): ShapeElement | null => {
    const v = ctx.doc.element(id);
    return v?.kind === "shape" && isSegment(v.shape.shape) && !elbowedOf(v.look) ? v : null;
  };
  const moved = (d: Drag): boolean => Math.hypot(d.x - d.x0, d.y - d.y0) * d.zoom >= d.slop;
  const dragged = (v: ShapeElement, d: Drag): DraggedLine => dragLine(ctx, v, d.hit, d.x, d.y, d.zoom, d.touch);
  const stopHold = (d: Drag | null): void => {
    if (d !== null && d.hold !== null) {
      clearTimeout(d.hold);
      d.hold = null;
    }
  };
  function removeSelected(): boolean {
    const v = view();
    if (v === null || selected.length === 0) return false;
    const pts = worldPoints(v);
    if (isClosedShape(v.shape) && pts.length - selected.length < 3) return false;
    const gone = new Set(selected);
    const keep = pts.filter((_, i) => !gone.has(i));
    selected = [];
    if (keep.length < 2) {
      ctx.run({ type: "Delete", ids: [id] });
      exit();
      return true;
    }
    const start = gone.has(0) ? null : (v.shape.start ?? null);
    const end = gone.has(pts.length - 1) ? null : (v.shape.end ?? null);
    ctx.run({ type: "SetLinePoints", id, points: keep.flat(), start, end });
    return true;
  }
  /** OG71 (D33) : appui long sur le sommet `i` : retiré, refusé s'il laisserait moins de 3 points (jamais l'objet) ;
   *  vrai s'il est retiré. */
  const holdRemove = (i: number): boolean => {
    const v = view();
    if (v === null || worldPoints(v).length - 1 < 3) return false;
    selected = [i];
    const done = removeSelected();
    ctx.requestFrame?.();
    return done;
  };
  /** OG71 (D32) : toucher sur un « + » : milieu aimanté du côté ; s'il retombe sur un bout, le milieu brut. */
  const insertAt = (v: ShapeElement, d: Drag): void => {
    const all = worldPoints(v);
    const a = all[d.hit.index]!;
    const b = all[(d.hit.index + 1) % all.length]!;
    const m = mid(a, b);
    const r = dragLine(ctx, v, d.hit, m[0], m[1], d.zoom, d.touch);
    const pts = r.pts.map((p): [number, number] => [p[0], p[1]]);
    if (doubled(pts, r.index, isClosedShape(v.shape))) pts[r.index] = m;
    ctx.run({ type: "SetLinePoints", id, points: pts.flat(), start: r.start, end: r.end });
    selected = [r.index];
  };
  return {
    id,
    begin(pointerId, samples) {
      const s = samples[0];
      if (!s || drag !== null) return;
      const v = view();
      if (v === null) {
        exit();
        return;
      }
      const cam = ctx.camera();
      const [x, y] = screenToWorld(cam, s.x, s.y);
      const pointer = ctx.pointerType?.();
      const touch = pointer === "touch";
      const hit = pickHandle(worldPoints(v), x, y, cam.zoom, touch, true, isClosedShape(v.shape));
      if (hit === null) {
        if (ctx.doc.hitTest(ctx.page(), x, y, SELECT_TOL_PX / cam.zoom) !== id) exit(); // n° 22 : toucher hors de l'objet
        return;
      }
      if (hit.kind === "point") {
        const i = hit.index;
        selected = ctx.shift?.() === true ? (selected.includes(i) ? selected.filter((k) => k !== i) : [...selected, i]) : [i];
      }
      const d: Drag = { pointerId, hit, x0: x, y0: y, x, y, zoom: cam.zoom, touch, slop: touch || pointer === "pen" ? HOLD_SLOP : DRAG_THRESHOLD_PX, hold: null };
      // Revue T12 (n° 5) : appui long au doigt et au stylet seulement ; la souris retire par Suppr (`removeSelected`).
      if (hit.kind === "point" && pointer !== "mouse") {
        const i = hit.index;
        d.hold = setTimeout(() => {
          d.hold = null;
          if (drag !== d || moved(d)) return;
          // Retiré : le relâché n'écrit plus rien ; refusé : le glisser continue.
          if (holdRemove(i)) drag = null;
        }, HOLD_MS);
      }
      drag = d;
    },
    extend(pointerId, samples) {
      const s = samples[samples.length - 1];
      if (!drag || drag.pointerId !== pointerId || !s) return;
      [drag.x, drag.y] = screenToWorld(ctx.camera(), s.x, s.y);
      if (moved(drag)) stopHold(drag); // D33 : l'appui long s'annule dès que le glisser commence
    },
    frame() {
      // aperçu calculé dans live()
    },
    close(pointerId: number, how: CloseReason) {
      const d = drag;
      if (!d || d.pointerId !== pointerId) return;
      drag = null;
      stopHold(d);
      const v = view();
      if (how !== "end" || v === null) return;
      if (!moved(d)) {
        if (d.hit.kind === "mid") insertAt(v, d);
        return;
      }
      const { pts, index, start, end } = dragged(v, d);
      if (doubled(pts, index, isClosedShape(v.shape))) return; // D32 : aucun sommet en double
      ctx.run({ type: "SetLinePoints", id, points: pts.flat(), start, end });
      selected = [index];
    },
    live(): LivePart {
      const v = view();
      if (v === null) return { strokes: [], erasers: [], hidden: NONE };
      const zoom = ctx.camera().zoom;
      const d = drag;
      if (d && moved(d)) {
        const { pts, index, hint } = dragged(v, d);
        const first = pts[0]!;
        const last = pts[pts.length - 1]!;
        return {
          strokes: [],
          erasers: [],
          hidden: new Set([id]),
          overlay: {
            ...EMPTY_OVERLAY,
            shapes: [{ shape: v.shape.shape, x0: first[0], y0: first[1], x1: last[0], y1: last[1], points: pts.slice(1, -1).flat(), style: v.style, fill: isClosedShape(v.shape) ? v.shape.fill : null, ...(v.look ? { look: v.look } : {}), ...(isClosedShape(v.shape) ? { polygon: true as const } : {}), ...(isClosedShape(v.shape) && v.shape.gradient ? { gradient: v.shape.gradient } : {}) }],
            points: pointHandles(pts, [index], zoom, false, isClosedShape(v.shape)),
            bind: hint,
          },
        };
      }
      return { strokes: [], erasers: [], hidden: NONE, overlay: { ...EMPTY_OVERLAY, points: pointHandles(worldPoints(v), selected, zoom, true, isClosedShape(v.shape)) } };
    },
    active: () => drag !== null,
    leave() {
      stopHold(drag);
      drag = null;
      selected = [];
    },
    selectedPoints: () => selected,
    removeSelected,
  };
}
