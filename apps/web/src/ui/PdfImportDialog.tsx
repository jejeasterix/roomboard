/**
 * Boîte « Comment importer ce PDF ? » (OG99, D19, D20, DA4) : deux cartes (`RadioChoices look="card"`), « Pouvoir modifier
 * le texte et les images » choisie à l'ouverture, « Annuler » et « Importer » de 48 px au moins. Toucher une carte la
 * choisit. Voile, focus et clavier : `ModalDialog.tsx` ; focus sur la carte choisie à l'ouverture, flèches = autre choix
 * (`RadioChoices`), Entrée = Importer, Échap = Annuler.
 * Composant pur : le choix part par `choose`, l'abandon par `cancel`.
 * OH69 (D11, D12) : `word` (document Word, PowerPoint ou tableur converti, OI75) : titre « Comment importer ce document ? », libellés gardés, une
 * phrase de plus au détail de « Garder la page telle quelle ».
 */
import { createSignal, Show, type JSX } from "solid-js";
import type { PdfImportMode } from "../app/pdf-mode";
import { ModalDialog } from "./ModalDialog";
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
  return (
    <ModalDialog
      panel="pdf-import"
      title={title()}
      initial='[role="radio"][aria-checked="true"]'
      enter={() => props.choose(mode())}
      cancel={() => props.cancel()}
      actions={
        <>
          <button type="button" class="rb-pdf-cancel" data-pdf-action="cancel" onClick={() => props.cancel()}>
            {PDF_CANCEL_LABEL}
          </button>
          <button type="button" class="rb-pdf-import" data-pdf-action="import" onClick={() => props.choose(mode())}>
            {PDF_IMPORT_LABEL}
          </button>
        </>
      }
    >
      <Show when={props.name}>{(n) => <p class="rb-pdf-name">{n()}</p>}</Show>
      <RadioChoices name="pdf-mode" label={title()} look="card" options={props.word === true ? WORD_MODE_OPTIONS : PDF_MODE_OPTIONS} value={mode()} choose={(v) => setMode(() => v)} />
    </ModalDialog>
  );
}
