/**
 * OK75 : « Annuler » et « Rétablir » du menu Édition de la coque macOS (main.rs, `EDIT_EVENT`). Un outil d'accessibilité
 * qui joue ⌘Z presse cet article (AXPress) sans envoyer de touche à la page ; ⌘Z tapé au clavier n'y arrive que si la page
 * ne l'a pas pris. Un champ de saisie reçoit `beforeinput` (historyUndo, historyRedo), comme d'un annuler natif : la zone de
 * texte du canevas y tient son historique ; sans preneur, l'annuler natif. Sinon l'éditeur de formule ouvert (focus sur le
 * champ, une touche du clavier de maths ou « Terminé ») ; sinon le document, par Cmd+Z (`Engine.key`).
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
  if (active !== null && inEditable(active)) {
    const inputType = cmd === "undo" ? "historyUndo" : "historyRedo";
    if (active.dispatchEvent(new InputEvent("beforeinput", { inputType, bubbles: true, cancelable: true, composed: true }))) d.execNative(cmd);
  } else if (d.formula !== null) d.formula.executeCommand(cmd);
  else d.pageKey({ key: "z", ctrlKey: false, metaKey: true, shiftKey: cmd === "redo", altKey: false, isComposing: false, target: active });
}
