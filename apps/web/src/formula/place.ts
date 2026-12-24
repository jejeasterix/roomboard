/**
 * OH46 M4 (#26, #28) : commande de la pose d'une formule neuve : un `AddImage` (une étape). Modifier passe par
 * `engine.replaceElement` (`pose.ts`).
 */
import type { AssetRef, Command } from "../core/api";

/** Échelle du rendu : le PNG a 4 pixels par point d'écran (DA-3), net jusqu'à environ 400 % de zoom (H2). */
export const FORMULA_SCALE = 4;

/** Image de `w × h` pixels centrée sur `at` (monde), affichée à sa taille d'écran (1 / FORMULA_SCALE). */
export function newFormulaCommand(page: string, asset: AssetRef, w: number, h: number, at: readonly [number, number]): Command {
  const s = 1 / FORMULA_SCALE;
  return { type: "AddImage", page, asset, w, h, matrix: [s, 0, 0, s, at[0] - (w * s) / 2, at[1] - (h * s) / 2] };
}
