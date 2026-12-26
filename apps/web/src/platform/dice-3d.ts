/**
 * OT76 : ce que la fenêtre des dés demande à la 3D. Types seuls : le calcul du jet et le dessin (`dice-three.ts`, qui importe
 * `three`) sont chargés par `import()` au premier besoin, comme `model-view-three.ts` (GC17, X20).
 */
import type { DieSkin } from "../chance/dice/kinds";
import type { handful, outline, poseAt, Pose, TableView, tableFor, throwTries, tumble } from "../chance/dice/throw";
import type { PixelSize } from "./model-view";

export interface DrawnDie {
  /** OT79 : forme, faces et couleurs. */
  readonly skin: DieSkin;
  readonly pose: Pose;
}
export interface Dice3d {
  /** Faux sans WebGL, ou contexte perdu. */
  available(): boolean;
  readonly tableFor: typeof tableFor;
  readonly throwTries: typeof throwTries;
  readonly poseAt: typeof poseAt;
  readonly outline: typeof outline;
  readonly handful: typeof handful;
  readonly tumble: typeof tumble;
  /** Image des dés sur fond transparent, ombres comprises ; null si la 3D n'est plus là. */
  draw(dice: readonly DrawnDie[], table: TableView, px: PixelSize): CanvasImageSource | null;
  /** Rend la mémoire (formes, images, ombres, taille de la toile) ; le prochain `draw` refait tout. */
  release(): void;
  onLost(cb: () => void): () => void;
}
export type Dice3dLoader = () => Promise<Dice3d | null>;
