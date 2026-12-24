/**
 * Îlot du nom d'un cadre (OI68, T7, D7) : un champ d'une ligne, sur le patron de `LinkPopover`. Entrée (ou Valider) écrit
 * le nom par un seul `submit` (une étape), un appui hors de l'îlot aussi (OS18) ; Échap ferme sans écrire ; le focus
 * revient à ce qui l'avait. Un champ non modifié n'écrit rien (le nom automatique serait figé). Un raccourci de fichier (Ctrl+S) valide avant d'agir. Un champ vide rend au cadre son nom automatique (« Diapo N »).
 */
import { createSignal, onCleanup, onMount, type JSX } from "solid-js";
import { fileCommandOf } from "../platform/controller";
import { Icon, IconButton } from "./IconButton";

export interface FrameNamePopoverProps {
  /** Nom actuel du cadre (automatique compris). */
  readonly value: string;
  /** Nom validé ; rend faux si le cœur refuse (l'îlot reste ouvert). */
  submit(label: string): boolean | void;
  close(): void;
  readonly style?: JSX.CSSProperties;
}

/** Plafond du champ : celui du nom d'un cadre dans le cœur. */
export const FRAME_NAME_MAX = 10000;

export function FrameNamePopover(props: FrameNamePopoverProps): JSX.Element {
  const [text, setText] = createSignal(props.value);
  let root: HTMLDivElement | undefined;
  let input: HTMLInputElement | undefined;
  let back: HTMLElement | null = null;
  const changed = (): boolean => input !== undefined && input.value !== props.value;
  const validate = (): void => {
    if (!changed()) props.close();
    else if (props.submit(input?.value ?? text()) === false) input?.focus();
  };
  const onKey = (e: KeyboardEvent): void => {
    if (e.isComposing) return;
    if (e.key === "Enter") {
      e.preventDefault();
      e.stopPropagation();
      validate();
    } else if (e.key === "Escape") {
      e.preventDefault();
      e.stopPropagation();
      props.close();
    }
  };
  // Ctrl+S et autres raccourcis de fichier, où que soit le focus dans l'îlot : le nom est écrit d'abord, puis la touche
  // remonte à la fenêtre.
  const onShortcut = (e: KeyboardEvent): void => {
    if (!e.isComposing && fileCommandOf(e) !== null) validate();
  };
  const outside = (e: Event): void => {
    if (root !== undefined && e.target instanceof Node && root.contains(e.target)) return;
    if (changed()) props.submit(input!.value);
    props.close();
  };
  onMount(() => {
    const active = document.activeElement;
    back = active instanceof HTMLElement && active !== document.body ? active : null;
    input?.focus();
    input?.select();
    document.addEventListener("pointerdown", outside, true);
  });
  onCleanup(() => {
    document.removeEventListener("pointerdown", outside, true);
    if (back !== null && back.isConnected) back.focus();
  });
  return (
    <div ref={root} class="rb-island rb-frame-name-pop" data-frame-name role="dialog" aria-label="Nom de la diapo" style={props.style} onKeyDown={onShortcut}>
      <div class="rb-frame-name-row">
        <span class="rb-frame-name-ic" aria-hidden="true">
          <Icon name="frame" />
        </span>
        <input
          ref={input}
          type="text"
          enterkeyhint="done"
          autocomplete="off"
          spellcheck={false}
          maxLength={FRAME_NAME_MAX}
          aria-label="Nom de la diapo"
          value={text()}
          onInput={(e) => setText(e.currentTarget.value)}
          onKeyDown={onKey}
        />
        <IconButton icon="check" label="Valider le nom (Entrée)" attrs={{ class: "rb-opt-btn", "data-frame-name-ok": "" }} onPress={validate} />
      </div>
    </div>
  );
}
