/** OG73 (D40) : le focus clavier revient à la scène quand on choisit le Pot, ou qu'un contact y retombe depuis un bouton. */
import { MATHS_TOOL_IDS } from "../engine/maths/kind";

/** Outils dont le choix donne le focus à la scène (flèches puis Espace pour choisir une case ; OL27 : Entrée ouvre
 *  l'éditeur de formule au centre de la vue, sans pointeur). */
export const FOCUS_TOOLS: ReadonlySet<string> = new Set(["fill", "point", "polygon", "frame", "grid-zone", "formula", ...MATHS_TOOL_IDS]);

/** Donne le focus à la scène, sans la faire défiler. */
export function focusStage(stages: HTMLElement): void {
  if (!stages.hasAttribute("tabindex")) stages.tabIndex = -1;
  stages.focus({ preventScroll: true });
}

/** Un contact sur la scène y ramène un focus resté sur un bouton ; une saisie dans la scène garde le sien.
 *  Rend la fonction qui retire l'écoute. */
export function watchStageFocus(stages: HTMLElement): () => void {
  const onDown = (): void => {
    const a = stages.ownerDocument.activeElement;
    if (a instanceof Node && stages.contains(a)) return;
    focusStage(stages);
  };
  stages.addEventListener("pointerdown", onDown, true);
  return () => stages.removeEventListener("pointerdown", onDown, true);
}
