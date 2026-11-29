/**
 * Curseur-nœud du clavier (OG71 D30, OG73 D35), commun au Tracé et au Point : un point visé posé sur un nœud de la
 * grille, montré à un point donné (sinon à `CURSOR_HOME_PX`), qui avance d'un pas de maille par flèche (`grid-walk.step`,
 * zigzag isométrique par sa rangée de départ). L'aimant est relu à chaque appel : coupé, le point reste brut.
 */
import { screenToWorld } from "../camera";
import { latticeOf, step, type Dir, type Lattice, type Pt } from "./grid-walk";
import { magnetPoint } from "./magnet";
import type { ToolContext } from "./tool";

/** D30 : sans point de départ, le curseur-nœud naît ici (px d'écran de la scène, sous les îlots du haut). */
export const CURSOR_HOME_PX: readonly [number, number] = [320, 240];

export interface NodeCursor {
  /** Point visé, ou null s'il est caché. */
  at(): Pt | null;
  /** Maille lue à la dernière pose (null : aimant coupé ou page sans grille). */
  lattice(): Lattice | null;
  /** Montre le curseur au nœud de `from` ; null : à `CURSOR_HOME_PX`. */
  show(from: Pt | null): void;
  /** Un pas de maille dans `dir`, `n` fois ; caché : sans effet. */
  move(dir: Dir, n: number): void;
  hide(): void;
}

export function createNodeCursor(ctx: Pick<ToolContext, "doc" | "page" | "alt" | "camera">, changed: () => void): NodeCursor {
  let at: Pt | null = null;
  let lattice: Lattice | null = null;
  /** Rangée de départ du zigzag isométrique. */
  let row = 0;
  /** Maille de la page montrée si l'aimant est allumé (Alt relâchée) ; null : point brut. */
  const snapOn = (): Lattice | null => {
    const grid = ctx.doc.page(ctx.page())?.grid ?? null;
    return ctx.alt?.() !== true && grid?.snap === true ? latticeOf(grid) : null;
  };
  const aimOf = (l: Lattice | null, p: Pt): Pt => (l !== null ? magnetPoint(ctx, ctx.page(), p[0], p[1]) : p);
  return {
    at: () => at,
    lattice: () => lattice,
    show(from) {
      lattice = snapOn();
      at = aimOf(lattice, from ?? screenToWorld(ctx.camera(), CURSOR_HOME_PX[0], CURSOR_HOME_PX[1]));
      row = at[1];
      changed();
    },
    move(dir, n) {
      if (at === null) return;
      lattice = snapOn();
      at = aimOf(lattice, step(at, dir, lattice, n, row));
      if (dir === "up" || dir === "down" || lattice?.kind !== "nodes-iso") row = at[1];
      changed();
    },
    hide() {
      at = null;
    },
  };
}
