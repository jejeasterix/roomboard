/**
 * Poignées et bordures de l'outil Tableau : où elles sont à l'écran et laquelle se trouve sous le point (D13, D18). La
 * cellule active et sa plage sont lues chez l'outil (`activeAt`, `spanOf`).
 */
import type { Matrix, TableAxis, TableData } from "../../core/api";
import { applyMatrix, invertMatrix } from "../../core/shapes";
import { screenToWorld, worldToScreen } from "../camera";
import {
  cellGrips,
  cellRect,
  EDGE_SLOP_PX,
  GRIP_PX,
  moveGrips,
  scaleOf,
  tableEdgeAt,
  type Cell,
  type CellRef,
  type EdgeHit,
  type Grip,
  type MoveGrip,
  type Range,
} from "../table-geom";
import type { ToolContext } from "./tool";

/** Cellule retrouvée dans le document : son tableau, sa matrice, les rangs de son ancre. */
export interface Located {
  readonly ref: CellRef;
  readonly transform: Matrix;
  readonly table: TableData;
  readonly cell: Cell;
}

/** Bord de case sous lequel la poignée n'est ni dessinée ni prise (px écran). */
const GRIP_MIN_PX = 24;

export function createTableGrips(ctx: ToolContext, activeAt: () => Located | null, spanOf: (at: Located) => Range) {
  /** Coordonnée locale (axe de la bordure) du point écran (sx, sy) dans le tableau de matrice `m`. */
  const localAlong = (m: Matrix, axis: "col" | "row", sx: number, sy: number): number | null => {
    const inv = invertMatrix(m);
    if (inv === null) return null;
    const [x, y] = screenToWorld(ctx.camera(), sx, sy);
    const [lx, ly] = applyMatrix(inv, x, y);
    return axis === "col" ? lx : ly;
  };

  /** Poignées de la case active, sauf celles d'un bord plus court que `GRIP_MIN_PX` à l'écran (tableau dense : la cible
   *  de 44 px recouvrirait les cases voisines ; la bordure reste prise à ± 6 px). */
  const gripsOf = (at: Located): Grip[] => {
    const r = cellRect(at.table, at.cell);
    const zoom = ctx.camera().zoom * scaleOf(at.transform);
    return cellGrips(at.table, at.cell).filter((g) => (g.kind === "col" ? r.y1 - r.y0 : r.x1 - r.x0) * zoom >= GRIP_MIN_PX);
  };

  /** Bordure sous le point écran : poignée de la case active (44 px, au doigt), sinon un bord à ± 6 px (D13). */
  const grabAt = (sx: number, sy: number, x: number, y: number): { id: string; transform: Matrix; table: TableData; edge: EdgeHit; grip: boolean } | null => {
    const at = activeAt();
    if (at !== null) {
      for (const g of gripsOf(at)) {
        const [wx, wy] = applyMatrix(at.transform, g.x, g.y);
        const [gx, gy] = worldToScreen(ctx.camera(), wx, wy);
        // La cible de 44 px ne dépasse pas le quart de la case de chaque côté du bord : au petit zoom ou dans un tableau
        // dense elle ne recouvre ni le centre de la case ni celui de sa voisine (appui long, saisie).
        const size = (i: number): number => (g.kind === "col" ? at.table.cols[i]?.width : at.table.rows[i]?.height) ?? Infinity;
        // Tailles locales : l'échelle du tableau (transform) compte autant que le zoom pour les passer en px écran.
        const room = 0.25 * Math.min(size(g.index), size(g.index + 1)) * ctx.camera().zoom * scaleOf(at.transform);
        const inward = Math.min(GRIP_PX / 2, room);
        const dx = g.kind === "col" ? gx - sx : Math.abs(gx - sx);
        const dy = g.kind === "row" ? gy - sy : Math.abs(gy - sy);
        const okX = g.kind === "col" ? dx >= -inward && dx <= inward : dx <= GRIP_PX / 2;
        const okY = g.kind === "row" ? dy >= -inward && dy <= inward : dy <= GRIP_PX / 2;
        if (okX && okY) {
          return { id: at.ref.id, transform: at.transform, table: at.table, edge: { axis: g.kind, index: g.index }, grip: true };
        }
      }
    }
    const e = tableEdgeAt(ctx.doc, ctx.page(), x, y, EDGE_SLOP_PX, ctx.camera().zoom);
    return e === null ? null : { ...e, grip: false };
  };

  /** Écart local de la poignée de déplacement : son centre à GRIP_PX / 2 px écran du bord du tableau. */
  const moveOff = (m: Matrix): number => GRIP_PX / 2 / (ctx.camera().zoom * scaleOf(m));
  const moveGripsOf = (at: Located): MoveGrip[] => moveGrips(at.table, spanOf(at), moveOff(at.transform));
  /** Poignée de déplacement sous le point écran (44 px). */
  const moveAt = (sx: number, sy: number): { at: Located; axis: TableAxis } | null => {
    const at = activeAt();
    if (at === null) return null;
    for (const g of moveGripsOf(at)) {
      const [wx, wy] = applyMatrix(at.transform, g.x, g.y);
      const [gx, gy] = worldToScreen(ctx.camera(), wx, wy);
      if (Math.abs(gx - sx) <= GRIP_PX / 2 && Math.abs(gy - sy) <= GRIP_PX / 2) return { at, axis: g.kind === "row-move" ? "row" : "col" };
    }
    return null;
  };

  return { localAlong, gripsOf, grabAt, moveGripsOf, moveAt };
}
