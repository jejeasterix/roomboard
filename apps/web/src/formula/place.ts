/**
 * OH46 M4 (#26, #28) : commandes de la pose d'une formule. Poser = un `AddImage` (une étape) ; modifier =
 * `Delete` + `AddImage` + `Restack` joués par `engine.runAll` (une seule étape), la formule garde son coin, son échelle
 * et son rang dans la pile. `history.rs` inchangé.
 */
import type { AssetRef, Command, Matrix } from "../core/api";

/** Échelle du rendu : le PNG a 4 pixels par point d'écran (DA-3), net jusqu'à environ 400 % de zoom (H2). */
export const FORMULA_SCALE = 4;

/** Image de `w × h` pixels centrée sur `at` (monde), affichée à sa taille d'écran (1 / FORMULA_SCALE). */
export function newFormulaCommand(page: string, asset: AssetRef, w: number, h: number, at: readonly [number, number]): Command {
  const s = 1 / FORMULA_SCALE;
  return { type: "AddImage", page, asset, w, h, matrix: [s, 0, 0, s, at[0] - (w * s) / 2, at[1] - (h * s) / 2] };
}

/** Remplacer la formule `old` (rang lu dans `order`, ids de la page de bas en haut) par la nouvelle image. */
export function replaceFormulaCommands(
  old: { readonly id: string; readonly transform: Matrix },
  order: readonly string[],
  page: string,
  asset: AssetRef,
  w: number,
  h: number,
): Command[] {
  const at = order.indexOf(old.id);
  const above = at < 0 ? [] : order.slice(at + 1);
  const cmds: Command[] = [
    { type: "Delete", ids: [old.id] },
    { type: "AddImage", page, asset, w, h, matrix: old.transform },
  ];
  if (above.length > 0) cmds.push({ type: "Restack", ids: above, to: at + 1 });
  return cmds;
}
