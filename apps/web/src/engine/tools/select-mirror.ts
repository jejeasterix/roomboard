/** OG73 : mode Axe (Symétrique) de l'outil Sélection (`select.ts`) : état, visée d'un axe, aperçu, clavier, écriture. */
import type { Bounds } from "../../core/api";
import { mirrorPlan } from "../../core/arrange";
import { screenToWorld, worldToScreen } from "../camera";
import { editAction, enterAction, nudgeKey } from "../input/keys";
import type { InputSample } from "../input/sampler";
import type { TraceHud } from "../../ui/trace-hud";
import { AXIS_MESSAGE, AXIS_REACH_PX, AXIS_REACH_TOUCH_PX, axisLinesOf, hasAxisLines, mirrorMembers, nearestAxis, stepAxis, type Axis, type AxisLines } from "./mirror";
import type { Dir } from "./grid-walk";
import { EMPTY_OVERLAY, type EditOverlay, type GhostView } from "../render/overlay";
import type { LivePart, SelectionTool, ToolContext } from "./tool";
import { NONE } from "./select-geom";

/** OG73 (D23, D25) : mode Axe ouvert : lignes candidates (sur `rect`), boîte de la sélection, axe visé, fantômes lus
 *  une fois par axe, pointeur du toucher en cours. */
interface Mirror {
  readonly lines: AxisLines;
  readonly box: Bounds;
  readonly rect: Bounds;
  axis: Axis | null;
  plan: { readonly key: string; readonly ghosts: readonly GhostView[] } | null;
  pointerId: number | null;
}

/** OG73 (D23) : lignes candidates lues autour de la sélection, à cette distance (px d'écran). */
const AXIS_SPAN_PX = 2000;

/** `selection` : lue à chaque appel ; `exitCenter` : le mode centre se ferme quand le mode Axe s'ouvre. */
export function createMirrorMode(ctx: ToolContext, hud: TraceHud | undefined, selection: () => string[], exitCenter: () => void) {
  let mirror: Mirror | null = null;
  const exit = (): void => {
    if (mirror === null) return;
    mirror = null;
    hud?.hide();
    ctx.requestFrame?.();
  };
  const open = (): boolean => {
    if (selection().length === 0) return false;
    const grid = ctx.doc.page(ctx.page())?.grid ?? null;
    if (!hasAxisLines(grid)) return false;
    const box = ctx.doc.bounds(selection());
    if (box === null) return false;
    const cam = ctx.camera();
    const pad = AXIS_SPAN_PX / cam.zoom;
    const rect = { x0: box.x0 - pad, y0: box.y0 - pad, x1: box.x1 + pad, y1: box.y1 + pad };
    const lines = axisLinesOf(grid, rect);
    if (lines.v.length === 0 && lines.h.length === 0) return false;
    exitCenter();
    mirror = { lines, box, rect, axis: null, plan: null, pointerId: null };
    hud?.show({ at: null, canFinish: false, canRemove: false, label: { text: AXIS_MESSAGE, at: worldToScreen(cam, (box.x0 + box.x1) / 2, box.y0) } });
    ctx.requestFrame?.();
    return true;
  };
  /** Sort du mode, puis écrit la symétrique si un axe est visé (le moteur choisit la copie). */
  const write = (): void => {
    const axis = mirror?.axis ?? null;
    const ids = [...selection()];
    exit();
    if (axis === null || ctx.reflect?.(ids, axis) !== true) ctx.stateChanged?.();
  };
  const aim = (m: Mirror, s: InputSample): void => {
    const [x, y] = screenToWorld(ctx.camera(), s.x, s.y);
    const reach = (ctx.pointerType?.() === "touch" ? AXIS_REACH_TOUCH_PX : AXIS_REACH_PX) / ctx.camera().zoom;
    const next = nearestAxis(m.lines, x, y, reach);
    if (JSON.stringify(next) !== JSON.stringify(m.axis)) {
      m.axis = next;
      ctx.requestFrame?.();
    }
  };
  const ghosts = (m: Mirror): readonly GhostView[] => {
    if (m.axis === null) return [];
    const key = JSON.stringify(m.axis);
    if (m.plan?.key !== key) {
      m.plan = { key, ghosts: mirrorPlan([{ members: mirrorMembers(ctx.doc, selection()) }], m.axis).map(([id, matrix]) => ({ id, matrix })) };
    }
    return m.plan.ghosts;
  };
  /** Aperçu du mode ouvert. */
  const live = (mm: Mirror): LivePart => {
    // OG73 : cadre de la sélection, fantômes miroir, original peint, ligne de l'axe sur le rectangle des lignes.
    const a = mm.axis;
    const axis: readonly [number, number, number, number] | null =
      a === null ? null : a.dir === "v" ? [a.x, mm.rect.y0, a.x, mm.rect.y1] : [mm.rect.x0, a.y, mm.rect.x1, a.y];
    const overlay: EditOverlay = { ...EMPTY_OVERLAY, ghosts: ghosts(mm), frame: mm.box, ...(axis !== null ? { axis } : {}) };
    return { strokes: [], erasers: [], hidden: NONE, overlay };
  };
  const key = (e: Parameters<NonNullable<SelectionTool["mirrorKey"]>>[0]): boolean => {
    const m = mirror;
    if (m === null) return false;
    const nudge = nudgeKey(e);
    if (nudge !== null) {
      const dir: Dir = nudge.dx < 0 ? "left" : nudge.dx > 0 ? "right" : nudge.dy < 0 ? "up" : "down";
      m.axis = stepAxis(m.lines, m.axis, m.box, dir, Math.abs(nudge.dx) + Math.abs(nudge.dy));
      ctx.requestFrame?.();
      return true;
    }
    if (enterAction(e)) {
      write();
      return true;
    }
    if (editAction(e) === "escape") {
      exit();
      ctx.stateChanged?.();
      return true;
    }
    return false;
  };
  return { state: (): Mirror | null => mirror, exit, open, write, aim, live, key };
}
