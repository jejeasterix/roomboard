/**
 * OT70 : repères d'alignement. Pendant un geste, chaque axe s'accroche au bord ou au milieu d'un autre objet, ou au milieu
 * de la page, à `GUIDE_PX` d'écran au plus ; sinon à la grille (`magnet.ts`). Même interrupteur que la grille (`magnetOn`),
 * Alt coupe les deux. Les repères sont lus une fois par geste (`guideBoxes` du cœur, cadres ajoutés ici) et relus seulement
 * si le document change. `lines` dit où la boîte est vraiment alignée : l'aperçu et l'écrit viennent du même calcul.
 */
import type { Bounds, Matrix } from "../../core/api";
import type { Pt } from "../../core/shapes";
import { isFrameView, slideFrames } from "../frames";
import { pageFrame } from "../page";
import { handlePoint, OPPOSITE, resizeMatrix, transformBounds, type HandleId } from "./handles";
import { magnetBox, magnetOn, magnetResize } from "./magnet";
import type { ToolContext } from "./tool";

/** Distance d'accroche à un objet, en px d'écran : la même à tous les zooms. */
export const GUIDE_PX = 8;
/** Écart sous lequel deux bords sont le même, unités de page. */
const SAME = 1e-6;
const EVERYWHERE: Bounds = { x0: -Infinity, y0: -Infinity, x1: Infinity, y1: Infinity };

export type GuideLine = readonly [number, number, number, number];
export type GuideCtx = Pick<ToolContext, "doc" | "page" | "camera" | "alt" | "viewRect">;

/** Repère d'un axe : `at` sur l'axe, étendue de son objet sur l'autre ; `page` : le milieu de la page. */
interface Stop { readonly at: number; readonly lo: number; readonly hi: number; readonly page: boolean }
interface Stops { readonly x: readonly Stop[]; readonly y: readonly Stop[] }
const NO_STOPS: Stops = { x: [], y: [] };

const touches = (a: Bounds, b: Bounds): boolean => a.x1 >= b.x0 && a.x0 <= b.x1 && a.y1 >= b.y0 && a.y0 <= b.y1;
const thirds = (lo: number, hi: number): readonly number[] => [lo, (lo + hi) / 2, hi];
const shifted = (b: Bounds, dx: number, dy: number): Bounds => ({ x0: b.x0 + dx, y0: b.y0 + dy, x1: b.x1 + dx, y1: b.y1 + dy });

function readStops(ctx: GuideCtx, page: string, moving: readonly string[]): Stops {
  const view = ctx.viewRect?.() ?? EVERYWHERE;
  const frames = slideFrames(ctx.doc, page).filter((f) => !moving.includes(f.id) && touches(f.rect, view)).map((f) => f.rect);
  const x: Stop[] = [];
  const y: Stop[] = [];
  const own = ctx.doc.page(page);
  // OT73 : un objet entier sous le rideau n'aligne rien : la ligne dirait à la classe où il est.
  const c = own?.curtain ?? null;
  const covered = (b: Bounds): boolean => c !== null && b.x0 >= (c.left ?? -Infinity) && b.x1 <= (c.right ?? Infinity) && b.y0 >= (c.top ?? -Infinity) && b.y1 <= (c.bottom ?? Infinity);
  for (const b of [...ctx.doc.guideBoxes(page, view, moving), ...frames]) {
    if (covered(b)) continue;
    for (const at of thirds(b.x0, b.x1)) x.push({ at, lo: b.y0, hi: b.y1, page: false });
    for (const at of thirds(b.y0, b.y1)) y.push({ at, lo: b.x0, hi: b.x1, page: false });
  }
  const f = own === null ? null : pageFrame(own);
  if (f !== null) {
    x.push({ at: (f.x0 + f.x1) / 2, lo: f.y0, hi: f.y1, page: true });
    y.push({ at: (f.y0 + f.y1) / 2, lo: f.x0, hi: f.x1, page: true });
  }
  return { x, y };
}

/** Repère le plus proche d'un des points `at`, à `reach` au plus ; à égalité, l'objet le plus près de [lo, hi], la page en
 *  dernier. `not` : bord fixe d'un changement de taille, jamais un repère (l'objet s'y aplatirait). */
function nearest(stops: readonly Stop[], at: readonly number[], lo: number, hi: number, reach: number, not?: number): { readonly stop: Stop; readonly by: number } | null {
  let best: { stop: Stop; by: number } | null = null;
  let [bestD, bestGap] = [reach + SAME, Infinity];
  for (const stop of stops) {
    if (not !== undefined && Math.abs(stop.at - not) < SAME) continue;
    for (const p of at) {
      const d = Math.abs(stop.at - p);
      if (d > bestD + SAME) continue;
      const gap = stop.page ? Number.MAX_VALUE : Math.max(0, stop.lo - hi, lo - stop.hi);
      if (d < bestD - SAME || gap < bestGap) {
        best = { stop, by: stop.at - p };
        [bestD, bestGap] = [d, gap];
      }
    }
  }
  return best;
}

/** Accroche d'un geste, d'un appui à son relâché. */
export interface Align {
  /** Déplacement accroché depuis le déplacement brut. */
  move(dx: number, dy: number): readonly [number, number];
  /** Matrice d'un changement de taille par la poignée `h` ; null : rien n'accroche. */
  resize(h: HandleId, dx: number, dy: number, keepRatio: boolean): Matrix | null;
  /** Au plus une ligne par axe, pour la boîte placée par `m` ; `h` : seuls les bords tirés comptent. */
  lines(m: Matrix, h?: HandleId | null): readonly GuideLine[];
}

/** `ids` : ce que le geste aligne ; `moving` : tout ce qu'il emporte (membres d'un cadre, objets logés). */
export function startAlign(ctx: GuideCtx, ids: readonly string[], moving: readonly string[] = ids): Align {
  let read: { readonly version: number; readonly on: boolean; readonly box: Bounds | null; readonly stops: Stops } | null = null;
  const now = (): NonNullable<typeof read> => {
    const version = ctx.doc.version();
    if (read?.version !== version) {
      const on = magnetOn(ctx);
      read = { version, on, box: on ? ctx.doc.snapBox(ids) : null, stops: on ? readStops(ctx, ctx.page(), moving) : NO_STOPS };
    }
    return read;
  };
  const framed = ids.some((id) => isFrameView(ctx.doc.element(id)));
  const off = (): boolean => ctx.alt?.() === true;
  const reach = (): number => GUIDE_PX / ctx.camera().zoom;
  const settle = (v: number): number => (Math.abs(v) < 1e-9 ? 0 : v);

  /** Grille seule. Un cadre n'a pas de boîte pour le cœur : `magnetBox` applique la même règle à la sienne. */
  const onGrid = (box: Bounds | null, dx: number, dy: number): readonly [number, number] => {
    if (!framed || box === null) return ctx.doc.snapDelta(ctx.page(), ids, dx, dy);
    const [gx, gy] = magnetBox(ctx, ctx.page(), shifted(box, dx, dy));
    return [settle(dx + gx), settle(dy + gy)];
  };

  return {
    move(dx, dy) {
      if (off()) return [dx, dy];
      const { box, stops } = now();
      const grid = onGrid(box, dx, dy);
      if (box === null) return grid;
      const b = shifted(box, dx, dy);
      const x = nearest(stops.x, thirds(b.x0, b.x1), b.y0, b.y1, reach());
      const y = nearest(stops.y, thirds(b.y0, b.y1), b.x0, b.x1, reach());
      return [x === null ? grid[0] : settle(dx + x.by), y === null ? grid[1] : settle(dy + y.by)];
    },
    resize(h, dx, dy, keepRatio) {
      if (off()) return null;
      const { box, stops } = now();
      if (box === null) return null;
      const [gx, gy] = handlePoint(box, h);
      const [ax, ay] = handlePoint(box, OPPOSITE[h]);
      const [px, py] = [gx + dx, gy + dy];
      // Proportions gardées : un seul facteur ; les bords à comparer sont ceux qu'il donne, et un seul axe décide.
      const raw = keepRatio ? resizeMatrix(box, h, px, py, true) : null;
      const [ex, ey] = raw === null ? [px, py] : [raw[0] * gx + raw[4], raw[3] * gy + raw[5]];
      const b = transformBounds(raw ?? resizeMatrix(box, h, px, py, false), box);
      const x = gx === ax ? null : nearest(stops.x, [ex], b.y0, b.y1, reach(), ax);
      const y = gy === ay ? null : nearest(stops.y, [ey], b.x0, b.x1, reach(), ay);
      if (x === null && y === null) return magnetResize(ctx, box, h, dx, dy, keepRatio);
      if (keepRatio) {
        const byX = x !== null && (y === null || Math.abs(x.by) <= Math.abs(y.by));
        const s = byX ? (x.stop.at - ax) / (gx - ax) : (y!.stop.at - ay) / (gy - ay);
        return resizeMatrix(box, h, ax + s * (gx - ax), ay + s * (gy - ay), true);
      }
      const q = ctx.doc.snapPoint(ctx.page(), px, py) ?? [px, py];
      return resizeMatrix(box, h, x?.stop.at ?? q[0], y?.stop.at ?? q[1], false);
    },
    lines(m, h = null) {
      if (off()) return [];
      const { box, stops } = now();
      if (box === null) return [];
      const b = transformBounds(m, box);
      const [gx, gy] = h === null ? [0, 0] : handlePoint(box, h);
      const [ax, ay] = h === null ? [0, 0] : handlePoint(box, OPPOSITE[h]);
      const xs = h === null ? thirds(b.x0, b.x1) : gx === ax ? [] : [m[0] * gx + m[4]];
      const ys = h === null ? thirds(b.y0, b.y1) : gy === ay ? [] : [m[3] * gy + m[5]];
      const x = nearest(stops.x, xs, b.y0, b.y1, SAME)?.stop;
      const y = nearest(stops.y, ys, b.x0, b.x1, SAME)?.stop;
      return [
        ...(x === undefined ? [] : [[x.at, Math.min(x.lo, b.y0), x.at, Math.max(x.hi, b.y1)] as const]),
        ...(y === undefined ? [] : [[Math.min(y.lo, b.x0), y.at, Math.max(y.hi, b.x1), y.at] as const]),
      ];
    },
  };
}

/** Pose : décalage qui accroche une boîte pas encore sur la page, par la même règle que `move`. */
export function alignBox(ctx: GuideCtx, page: string, b: Bounds): Pt {
  const grid = magnetBox(ctx, page, b);
  if (!magnetOn(ctx)) return grid;
  const stops = readStops(ctx, page, []);
  const reach = GUIDE_PX / ctx.camera().zoom;
  const x = nearest(stops.x, thirds(b.x0, b.x1), b.y0, b.y1, reach);
  const y = nearest(stops.y, thirds(b.y0, b.y1), b.x0, b.x1, reach);
  return [x?.by ?? grid[0], y?.by ?? grid[1]];
}
