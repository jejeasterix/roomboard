/**
 * Boîte « Comment importer ce PDF ? » (OG99, D19, D20, DA4) : deux cartes (`RadioChoices look="card"`), « Pouvoir modifier
 * le texte et les images » choisie à l'ouverture, « Annuler » et « Importer » de 48 px au moins. Toucher une carte la
 * choisit ; toucher le voile ne ferme pas (H1-4). Clavier : focus sur la carte choisie à l'ouverture, flèches = autre
 * choix (`RadioChoices`), Entrée = Importer (sur « Annuler » ou « Importer », le bouton fait son clic), Échap = Annuler,
 * Tab reste dans la boîte ; ces touches ne remontent pas au moteur, Ctrl et Méta si. Patron : `BackgroundsDialog.tsx`.
 * Composant pur : le choix part par `choose`, l'abandon par `cancel`.
 * OH69 (D11, D12) : `word` (document Word, PowerPoint ou tableur converti, OI75) : titre « Comment importer ce document ? », libellés gardés, une
 * phrase de plus au détail de « Garder la page telle quelle ».
 */
import { createSignal, onCleanup, onMount, Show, type JSX } from "solid-js";
import type { PdfImportMode } from "../app/pdf-mode";
import { ENGINE_KEYS } from "../app/table-picker";
import { inertBehind } from "./modal-inert";
import { RadioChoices, type RadioOption } from "./RadioChoices";

export const PDF_DIALOG_TITLE = "Comment importer ce PDF ?";
export const PDF_MODE_OPTIONS: readonly RadioOption<PdfImportMode>[] = [
  {
    value: "editable",
    label: "Pouvoir modifier le texte et les images",
    icon: "text",
    detail: "Le texte, les images et les formes deviennent modifiables. La mise en page peut un peu changer. Une page scannée est lue pour en tirer le texte.",
  },
  {
    value: "page",
    label: "Garder la page telle quelle",
    icon: "wallpaper",
    detail: "Chaque page arrive comme une image fidèle. Vous écrivez et dessinez par-dessus.",
  },
];
/** OH69 (D11) : titre pour un document Word converti (aucun « PDF » à l'écran, D34). */
export const PDF_DIALOG_WORD_TITLE = "Comment importer ce document ?";
/** OH69 (D12, D9) : détail de « Garder la page telle quelle » pour un Word : l'original n'est gardé que dans ce mode. */
export const WORD_PAGE_DETAIL = `${PDF_MODE_OPTIONS.find((o) => o.value === "page")?.detail ?? ""} « Modifier dans l'application d'origine » reste possible.`;
/** Cartes d'un document Word : libellés mot pour mot (décision 0361) ; seul le détail de « page » change. */
export const WORD_MODE_OPTIONS: readonly RadioOption<PdfImportMode>[] = Object.freeze(PDF_MODE_OPTIONS.map((o) => (o.value === "page" ? { ...o, detail: WORD_PAGE_DETAIL } : o)));
export const PDF_IMPORT_LABEL = "Importer";
export const PDF_CANCEL_LABEL = "Annuler";
const FOCUSABLE = 'button:not([disabled]):not([tabindex="-1"])';
/** Touches gardées par la boîte : le moteur derrière ne les reçoit pas (Ctrl et Méta remontent, Ctrl+S compris). */
const KEPT: ReadonlySet<string> = new Set([...ENGINE_KEYS, "Enter", "Tab"]);

export interface PdfImportDialogProps {
  /** Nom du PDF, montré sous le titre (plusieurs PDF déposés : une boîte par fichier, D23). */
  readonly name?: string;
  /** OH69 (D11) : fichier Office converti (OI75 : Word, PowerPoint, tableur) : titre et détail du document ; absent ou faux : boîte du PDF. */
  readonly word?: boolean;
  choose(mode: PdfImportMode): void;
  cancel(): void;
}

export function PdfImportDialog(props: PdfImportDialogProps): JSX.Element {
  const [mode, setMode] = createSignal<PdfImportMode>("editable");
  const title = (): string => (props.word === true ? PDF_DIALOG_WORD_TITLE : PDF_DIALOG_TITLE);
  let dialog: HTMLDivElement | undefined;
  const focusChoice = (): void => dialog?.querySelector<HTMLElement>('[role="radio"][aria-checked="true"]')?.focus();
  onMount(() => {
    if (dialog !== undefined) onCleanup(inertBehind(dialog));
    queueMicrotask(focusChoice);
  });
  // Le voile n'est pas focalisable : touché, il enverrait le focus sur body, hors de `onKey`, et Suppr irait au moteur
  // (keydown de main.ts), donc à la sélection derrière. Défaut empêché, et focus ramené s'il est déjà parti.
  const onVeilDown = (e: Event): void => {
    if (e.target !== e.currentTarget) return;
    e.preventDefault();
    if (!(dialog?.contains(document.activeElement) ?? false)) focusChoice();
  };
  const stops = (): HTMLElement[] => [...(dialog?.querySelectorAll<HTMLElement>(FOCUSABLE) ?? [])];
  const onKey = (e: KeyboardEvent): void => {
    if (e.ctrlKey || e.metaKey) return;
    if (KEPT.has(e.key)) e.stopPropagation();
    if (e.key === "Escape") {
      e.preventDefault();
      props.cancel();
    } else if (e.key === "Enter") {
      if (e.target instanceof Element && e.target.closest("[data-pdf-action]") !== null) return; // le bouton fait son clic
      e.preventDefault();
      props.choose(mode());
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
      <div ref={dialog} class="rb-pdf-dialog" role="dialog" aria-modal="true" aria-labelledby="rb-pdf-title" data-panel="pdf-import" tabIndex={-1} onKeyDown={onKey}>
        <h2 id="rb-pdf-title" class="rb-pdf-title">{title()}</h2>
        <Show when={props.name}>{(n) => <p class="rb-pdf-name">{n()}</p>}</Show>
        <RadioChoices name="pdf-mode" label={title()} look="card" options={props.word === true ? WORD_MODE_OPTIONS : PDF_MODE_OPTIONS} value={mode()} choose={(v) => setMode(() => v)} />
        <div class="rb-pdf-actions">
          <button type="button" class="rb-pdf-cancel" data-pdf-action="cancel" onClick={() => props.cancel()}>
            {PDF_CANCEL_LABEL}
          </button>
          <button type="button" class="rb-pdf-import" data-pdf-action="import" onClick={() => props.choose(mode())}>
            {PDF_IMPORT_LABEL}
          </button>
        </div>
      </div>
    </div>
  );
}
