/** Fonctions pures de l'outil Sélection (`select.ts`) : genres à poignées, union, rectangle, poignée prise, pivot. */
import type { Bounds, ShapeElement, ElementView } from "../../core/api";
import type { ArrangeMember } from "../../core/arrange";
import { elbowedOf } from "../../core/look";
import { isBoxShape, isClosedShape, isSegment } from "../../core/shapes";
import { HANDLE_GRAB_PX, hitHandle, type HandleId } from "./handles";
import { worldPoints } from "./line-points";

/** Ligne ou flèche à poignées de bouts ; une ligne fermée seule se comporte comme une forme (ses sommets : « Modifier les points »). */
export const isLine = (v: ElementView | null): v is ShapeElement => v?.kind === "shape" && isSegment(v.shape.shape) && !isClosedShape(v.shape);
/** Double toucher : « Modifier les points » sur une ligne, une flèche non coudée, une ligne fermée ; jamais sur une forme (C4b : la conversion passe par le bouton et Ctrl+Entrée). */
export const editsPointsOnTap = (v: ElementView | null): boolean => v?.kind === "shape" && isSegment(v.shape.shape) && !elbowedOf(v.look);
export const isNode = (v: ElementView | null): boolean => v?.kind === "shape" && isBoxShape(v.shape.shape);
/** n° 39 : poignées hors édition : les deux bouts ; le milieu si deux points et non coudée. */
export const endHandles = (v: ShapeElement): { pts: [number, number][]; mids: boolean } => {
  const all = worldPoints(v);
  const mids = all.length === 2 && !elbowedOf(v.look);
  return { pts: mids ? all : [all[0]!, all[all.length - 1]!], mids };
};

export const NONE: ReadonlySet<string> = new Set<string>();
/** `a` suivi des éléments de `b` qui n'y sont pas. */
export const union = (a: readonly string[], b: readonly string[]): string[] => [...a, ...b.filter((id) => !a.includes(id))];
export const norm = (ax: number, ay: number, bx: number, by: number): Bounds => ({
  x0: Math.min(ax, bx),
  y0: Math.min(ay, by),
  x1: Math.max(ax, bx),
  y1: Math.max(ay, by),
});

const EDGE_EPS_PX = 1e-6;
const NO_EW: ReadonlySet<HandleId> = new Set<HandleId>(["e", "w"]);
const NO_NS: ReadonlySet<HandleId> = new Set<HandleId>(["n", "s"]);
const NO_MID: ReadonlySet<HandleId> = new Set<HandleId>(["n", "s", "e", "w"]);

/**
 * Poignée prise par un appui. Un appui à l'intérieur d'une petite sélection la déplace (CL4-10, D15) : la portée de
 * prise ne dépasse jamais la moitié du plus petit côté écran (bord exclu), et les milieux de côté qui couvriraient
 * le centre (`narrow` : e/w ; `short` : n/s) sont écartés.
 */
export function grabbedHandle(frame: Bounds, x: number, y: number, zoom: number): HandleId | null {
  const wPx = (frame.x1 - frame.x0) * zoom;
  const hPx = (frame.y1 - frame.y0) * zoom;
  const reachPx = Math.min(HANDLE_GRAB_PX, Math.min(wPx, hPx) / 2 - EDGE_EPS_PX);
  const narrow = wPx <= 2 * HANDLE_GRAB_PX;
  const short = hPx <= 2 * HANDLE_GRAB_PX;
  const skip = narrow && short ? NO_MID : narrow ? NO_EW : short ? NO_NS : undefined;
  return hitHandle(frame, x, y, reachPx / zoom, skip);
}

/** Pivot du cœur (`rotationOf`) : centre des boîtes d'accroche réunies. */
export const pivotOf = (members: readonly ArrangeMember[]): [number, number] | null => {
  const box = members.reduce<Bounds | null>((a, m) => (a === null ? m.bounds : { x0: Math.min(a.x0, m.bounds.x0), y0: Math.min(a.y0, m.bounds.y0), x1: Math.max(a.x1, m.bounds.x1), y1: Math.max(a.y1, m.bounds.y1) }), null);
  return box === null ? null : [(box.x0 + box.x1) / 2, (box.y0 + box.y1) / 2];
};
