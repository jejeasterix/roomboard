/** OT89 : l'image d'un solide déborde de la boîte de l'élément, à droite et en bas, pour y loger l'ombre. La boîte (place, taille,
 *  sélection) ne change pas. Le nom de l'instantané dit s'il déborde : ceux d'avant tiennent dans la boîte. */
import type { Bounds, ElementView } from "../../core/api";
import { transformBounds } from "../tools/handles";

/** Débord, en part de la largeur et de la hauteur de la boîte : la même part, pour qu'un RoomBoard plus ancien ne déforme pas l'image. */
export const SHADOW_MARGIN = 0.3;
const MARK = ".ombre.png";

/** Nom de l'instantané du fichier `file`. */
export const snapshotName = (file: string, shadow: boolean): string => file + (shadow ? MARK : ".png");
export const hasShadow = (name: string | undefined): boolean => name?.endsWith(MARK) === true;

/** Boîte de `ids`, ombres des solides comprises. */
export function paintedBounds(
  doc: { bounds(ids: readonly string[]): Bounds | null; element?(id: string): ElementView | null; asset?(id: string): { readonly name: string } | null },
  ids: readonly string[],
): Bounds | null {
  let box = doc.bounds(ids);
  for (const id of ids) {
    const e = doc.element?.(id);
    if (box === null || e?.kind !== "model3d" || e.model3d.snapshot === null || !hasShadow(doc.asset?.(e.model3d.snapshot)?.name)) continue;
    const { w, h } = e.model3d;
    const b = transformBounds(e.transform, { x0: 0, y0: 0, x1: w * (1 + SHADOW_MARGIN), y1: h * (1 + SHADOW_MARGIN) });
    box = { x0: Math.min(box.x0, b.x0), y0: Math.min(box.y0, b.y0), x1: Math.max(box.x1, b.x1), y1: Math.max(box.y1, b.y1) };
  }
  return box;
}
