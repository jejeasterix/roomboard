/**
 * OK75 : « Annuler » et « Rétablir » du menu Édition de la coque macOS (main.rs, `EDIT_EVENT`), choisis au menu (souris,
 * VoiceOver, AXPress) ; ⌘Z tapé au clavier n'y arrive que si la page ne l'a pas pris. Ordre : l'éditeur de formule ouvert
 * (focus sur son champ, même si la fenêtre l'a perdu à l'ouverture du menu, ou sur une touche du clavier de maths, « Terminé »,
 * nulle part : OK80) ; sinon un champ de saisie, qui reçoit `beforeinput` (historyUndo, historyRedo) comme d'un annuler natif
 * (la zone de texte du canevas y tient son historique ; sans preneur, l'annuler natif) ; sinon le document, par Cmd+Z (`Engine.key`).
 * OS6 (F1-2) : focus dans un cadre (page web, bloc, activité), d'une autre origine : rien, plutôt que d'annuler le tableau derrière.
 */
import { inEditable, type HistoryAction, type KeyLike } from "../engine/input/keys";

export interface EditCommandDeps {
  /** Élément qui a le focus (`document.activeElement`) ; null : aucun. */
  readonly active: Element | null;
  /** Champ de l'éditeur de formule ouvert (`openFormula`), sinon null. */
  readonly formula: { executeCommand(cmd: HistoryAction): boolean } | null;
  /** Annuler natif d'un champ de saisie (`document.execCommand`). */
  execNative(cmd: HistoryAction): void;
  /** Touche rejouée au document de l'onglet actif (`Engine.key`). */
  pageKey(e: KeyLike): boolean;
}

export function runEditCommand(cmd: HistoryAction, d: EditCommandDeps): void {
  const { active } = d;
  if (active?.tagName === "IFRAME") return;
  // OK80 : le champ de formule (`math-field`) est lui-même `isContentEditable`, et il garde `activeElement` quand le menu
  // fait perdre le focus à la fenêtre : il passerait pour un champ de saisie, dont l'annuler natif ne touche pas MathLive.
  if (d.formula !== null && (Object.is(active, d.formula) || !inEditable(active))) d.formula.executeCommand(cmd);
  else if (active !== null && inEditable(active)) {
    const inputType = cmd === "undo" ? "historyUndo" : "historyRedo";
    if (active.dispatchEvent(new InputEvent("beforeinput", { inputType, bubbles: true, cancelable: true, composed: true }))) d.execNative(cmd);
  } else d.pageKey({ key: "z", ctrlKey: false, metaKey: true, shiftKey: cmd === "redo", altKey: false, isComposing: false, target: active });
}
