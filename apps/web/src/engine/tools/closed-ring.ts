/**
 * OH47 (DA-1, #4) : ligne fermée écrite en une étape, sortie de `writeClosed` du Tracé (OG71 D4, DA-1) : forme composée
 * dans un extrait vide (`AddShape rect` sur la boîte des sommets, `ShapeToPolygon`, `SetLinePoints`), insérée par
 * `ctx.insert` en une transaction. Patron de `engine.duplicate` ; l'extrait est libéré dans tous les cas. Appelée par le
 * Tracé (et l'Élastique) et par le Polygone.
 */
import type { Change, StrokeStyle } from "../../core/api";
import type { Look } from "../../core/look";
import type { Pt } from "../../core/shapes";
import type { ToolContext } from "./tool";

/** Boîte `[x0, y0, x1, y1]` des sommets. */
export function ringBox(ring: readonly Pt[]): readonly [number, number, number, number] {
  const xs = ring.map((p) => p[0]);
  const ys = ring.map((p) => p[1]);
  return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
}

/** Change de l'insertion (ids : la forme posée), ou null : pas d'`insert`, ou refus du cœur (rien d'écrit). */
export function writeClosedRing(
  ctx: Pick<ToolContext, "doc" | "insert">,
  page: string,
  ring: readonly Pt[],
  style: StrokeStyle,
  fill: string | null,
  look?: Look,
): Change | null {
  if (ctx.insert === undefined) return null;
  const frag = ctx.doc.extract(page, []);
  try {
    const p = frag.pageIds()[0];
    if (p === undefined) return null;
    const [x0, y0, x1, y1] = ringBox(ring);
    const id = frag.apply({ type: "AddShape", page: p, shape: "rect", x0, y0, x1, y1, style, fill, ...(look ? { look } : {}) }).ids[0];
    if (id === undefined) return null;
    frag.apply({ type: "ShapeToPolygon", id });
    frag.apply({ type: "SetLinePoints", id, points: ring.flat(), start: null, end: null });
    return ctx.insert(frag);
  } catch {
    return null;
  } finally {
    frag.free();
  }
}
