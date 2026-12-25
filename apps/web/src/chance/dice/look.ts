// OT76 : couleurs des dés, une par sorte, toutes de la charte (docs/design/charte.md) : elles aident à dire de quel dé vient
// chaque valeur, à l'écran comme dans la fenêtre. La silhouette le dit aussi, pour qui ne voit pas les couleurs.
import type { DieKind } from "./kinds";

export interface DieLook {
  readonly body: string;
  readonly ink: string;
}
export const DIE_LOOK: Readonly<Record<DieKind, DieLook>> = {
  d4: { body: "#6044EB", ink: "#FFFFFF" },
  d6: { body: "#FFFFFF", ink: "#182946" },
  d8: { body: "#8B6FEF", ink: "#0D1B2A" },
  d10: { body: "#EDE8FD", ink: "#4F35C4" },
  d12: { body: "#1E3355", ink: "#FFFFFF" },
  d20: { body: "#4F35C4", ink: "#FFFFFF" },
};

/** Points d'une face, de -1 à 1 (x vers la droite, y vers le bas). */
const at = 0.5;
export const PIPS: Readonly<Record<number, readonly (readonly [number, number])[]>> = {
  1: [[0, 0]],
  2: [[-at, -at], [at, at]],
  3: [[-at, -at], [0, 0], [at, at]],
  4: [[-at, -at], [at, -at], [-at, at], [at, at]],
  5: [[-at, -at], [at, -at], [0, 0], [-at, at], [at, at]],
  6: [[-at, -at], [at, -at], [-at, 0], [at, 0], [-at, at], [at, at]],
};
