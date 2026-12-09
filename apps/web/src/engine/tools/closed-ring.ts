/**
 * OH47 (DA-1, #4) : ligne fermée écrite en une étape, sortie de `writeClosed` du Tracé (OG71 D4, DA-1). OH48 (DA-3) : la
 * composition (extrait vide, `ctx.insert`, libération) vit dans `compose.ts` ; ici, la ligne fermée seule. Appelée par le
 * Tracé (et l'Élastique) et par le Polygone.
 */
import type { Change, StrokeStyle } from "../../core/api";
import type { Look } from "../../core/look";
import type { Pt } from "../../core/shapes";
import { addClosedRing, composeInsert, ringBox } from "./compose";
import type { ToolContext } from "./tool";

export { ringBox };

/** Change de l'insertion (ids : la forme posée), ou null : pas d'`insert`, ou refus du cœur (rien d'écrit). */
export function writeClosedRing(
  ctx: Pick<ToolContext, "doc" | "insert">,
  page: string,
  ring: readonly Pt[],
  style: StrokeStyle,
  fill: string | null,
  look?: Look,
): Change | null {
  return composeInsert(ctx, page, (add, fp) => {
    const id = addClosedRing(add, fp, ring, style, fill, look);
    return id === null ? null : [id];
  });
}
