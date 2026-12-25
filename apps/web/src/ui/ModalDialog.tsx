/**
 * Boîte modale commune (OG99, OT34) : voile, `role="dialog"`, le reste de la page inerte (`modal-inert.ts`). Toucher le voile ne
 * ferme pas (H1-4). Clavier : focus sur `initial` à l'ouverture, Entrée = `enter` (sur un bouton du bas, le bouton fait son clic),
 * Échap = `cancel`, Tab reste dans la boîte ; ces touches ne remontent pas au moteur, Ctrl et Méta si.
 */
import { onCleanup, onMount, type JSX } from "solid-js";
import { ENGINE_KEYS } from "../app/table-picker";
import { inertBehind } from "./modal-inert";

const FOCUSABLE = 'button:not([disabled]):not([tabindex="-1"])';
/** Touches gardées par la boîte : le moteur derrière ne les reçoit pas (Ctrl et Méta remontent, Ctrl+S compris). */
const KEPT: ReadonlySet<string> = new Set([...ENGINE_KEYS, "Enter", "Tab"]);

export interface ModalDialogProps {
  readonly panel: string;
  readonly title: string;
  /** Sélecteur de l'élément focalisé à l'ouverture. */
  readonly initial: string;
  enter(): void;
  cancel(): void;
  readonly children: JSX.Element;
  /** Boutons du bas. */
  readonly actions: JSX.Element;
}

export function ModalDialog(props: ModalDialogProps): JSX.Element {
  let dialog: HTMLDivElement | undefined;
  const focusFirst = (): void => dialog?.querySelector<HTMLElement>(props.initial)?.focus();
  const titleId = (): string => `rb-${props.panel}-title`;
  onMount(() => {
    if (dialog !== undefined) onCleanup(inertBehind(dialog));
    queueMicrotask(focusFirst);
  });
  // Le voile n'est pas focalisable : touché, il enverrait le focus sur body, hors de `onKey`, et Suppr irait au moteur
  // (keydown de main.ts), donc à la sélection derrière. Défaut empêché, et focus ramené s'il est déjà parti.
  const onVeilDown = (e: Event): void => {
    if (e.target !== e.currentTarget) return;
    e.preventDefault();
    if (!(dialog?.contains(document.activeElement) ?? false)) focusFirst();
  };
  const onKey = (e: KeyboardEvent): void => {
    if (e.ctrlKey || e.metaKey) return;
    if (KEPT.has(e.key)) e.stopPropagation();
    if (e.key === "Escape") {
      e.preventDefault();
      props.cancel();
    } else if (e.key === "Enter") {
      if (e.target instanceof Element && e.target.closest(".rb-pdf-actions button") !== null) return; // le bouton fait son clic
      e.preventDefault();
      props.enter();
    } else if (e.key === "Tab") {
      const all = [...(dialog?.querySelectorAll<HTMLElement>(FOCUSABLE) ?? [])];
      const first = all[0];
      const last = all[all.length - 1];
      if (first === undefined || last === undefined) return;
      const at = document.activeElement;
      if (e.shiftKey && (at === first || at === dialog)) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && at === last) {
        e.preventDefault();
        first.focus();
      }
    }
  };
  return (
    <div class="rb-pdf-veil" onPointerDown={onVeilDown} onMouseDown={onVeilDown}>
      <div ref={dialog} class="rb-pdf-dialog" role="dialog" aria-modal="true" aria-labelledby={titleId()} data-panel={props.panel} tabIndex={-1} onKeyDown={onKey}>
        <h2 id={titleId()} class="rb-pdf-title">{props.title}</h2>
        {props.children}
        <div class="rb-pdf-actions">{props.actions}</div>
      </div>
    </div>
  );
}
