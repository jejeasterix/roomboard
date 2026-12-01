/**
 * Boîte « Ce document semble scanné. Reconnaître le texte ? » (OI77, D12) : « Oui », « Non », « Ne plus demander », de
 * 48 px au moins. Clavier : focus sur « Oui » à l'ouverture, Échap = Non, Tab reste dans la boîte ; ces touches ne
 * remontent pas au moteur, Ctrl et Méta si. Patron : `PdfImportDialog.tsx`. Composant pur : le choix part par `yes`,
 * `no` ou `never`.
 */
import type { JSX } from "solid-js";
import { onMount } from "solid-js";
import { ENGINE_KEYS } from "../app/table-picker";

export const TEXT_OFFER_TITLE = "Ce document semble scanné. Reconnaître le texte ?";
const FOCUSABLE = 'button:not([disabled]):not([tabindex="-1"])';
const KEPT: ReadonlySet<string> = new Set([...ENGINE_KEYS, "Enter", "Tab"]);

export interface TextOfferDialogProps {
  yes(): void;
  no(): void;
  never(): void;
}

export function TextOfferDialog(props: TextOfferDialogProps): JSX.Element {
  let dialog: HTMLDivElement | undefined;
  const stops = (): HTMLElement[] => [...(dialog?.querySelectorAll<HTMLElement>(FOCUSABLE) ?? [])];
  onMount(() => queueMicrotask(() => stops()[0]?.focus()));
  // Le voile n'est pas focalisable : touché, le focus est ramené dans la boîte (sinon Suppr irait au moteur).
  const onVeilDown = (e: Event): void => {
    if (e.target !== e.currentTarget) return;
    e.preventDefault();
    if (!(dialog?.contains(document.activeElement) ?? false)) stops()[0]?.focus();
  };
  const onKey = (e: KeyboardEvent): void => {
    if (e.ctrlKey || e.metaKey) return;
    if (KEPT.has(e.key) || e.key === "Escape") e.stopPropagation();
    if (e.key === "Escape") {
      e.preventDefault();
      props.no();
    } else if (e.key === "Tab") {
      const all = stops();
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
      <div ref={dialog} class="rb-pdf-dialog rb-offer-dialog" role="dialog" aria-modal="true" aria-labelledby="rb-offer-title" data-panel="text-offer" tabIndex={-1} onKeyDown={onKey}>
        <h2 id="rb-offer-title" class="rb-pdf-title">{TEXT_OFFER_TITLE}</h2>
        <div class="rb-offer-actions">
          <button type="button" class="rb-pdf-import" data-offer-action="yes" onClick={() => props.yes()}>Oui</button>
          <button type="button" class="rb-pdf-cancel" data-offer-action="no" onClick={() => props.no()}>Non</button>
          <button type="button" class="rb-pdf-cancel" data-offer-action="never" onClick={() => props.never()}>Ne plus demander</button>
        </div>
      </div>
    </div>
  );
}
