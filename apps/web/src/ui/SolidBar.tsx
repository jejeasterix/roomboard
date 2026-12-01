/**
 * OH49 (#8, #10, #14) : section « Solide » du panneau d'options, pour un solide choisi seul. Ligne de comptage (faces,
 * arêtes, sommets des solides à faces planes ; rien de chiffré pour un rond), « Arêtes cachées » et « Couleur des
 * faces » (bascules), « Revenir de face », et « Déplier », grisé : réservé au patron (M14). Aucune lettre neuve (#8).
 */
import { onMount, Show, type JSX } from "solid-js";
import { countLine, type SolidSpec } from "../engine/maths/solids";
import { LabelButton } from "./IconButton";

export interface SolidControls {
  toggleHidden(): void;
  toggleColored(): void;
  front(): void;
}

/** Bouton activé au clavier (clic sans pointeur) : le solide est refait, le panneau redessiné ; le focus lui est rendu au montage. */
let pendingFocus: string | null = null;
let pendingTimer: ReturnType<typeof setTimeout> | undefined;
const rememberKeyboardPress = (e: MouseEvent): void => {
  if (e.detail !== 0) { pendingFocus = null; return; }
  const id = (e.target as Element | null)?.closest("[data-solid]")?.getAttribute("data-solid") ?? null;
  pendingFocus = id;
  clearTimeout(pendingTimer);
  pendingTimer = setTimeout(() => { pendingFocus = null; }, 10_000);
};

export const UNFOLD_NOTE = "Le patron du solide viendra plus tard.";

export function SolidBar(props: { readonly spec: SolidSpec; readonly controls: SolidControls }): JSX.Element {
  const count = (): string | null => countLine(props.spec.kind);
  let root: HTMLDivElement | undefined;
  onMount(() => {
    const id = pendingFocus;
    if (id === null) return;
    const active = document.activeElement;
    if (active !== null && active !== document.body) return;
    pendingFocus = null;
    root?.querySelector<HTMLButtonElement>(`[data-solid="${id}"]:not(:disabled)`)?.focus();
  });
  return (
    <div ref={root} role="group" aria-label="Commandes du solide" data-solid-bar class="rb-mbar rb-solidbar" onClick={rememberKeyboardPress}>
      <Show when={count()}>
        {(c) => <span data-solid="count" class="rb-mbar-note">{c()}</span>}
      </Show>
      <div class="rb-opt-stack">
        <LabelButton icon="box" label="Arêtes cachées" look="toggle" pressed={props.spec.hidden} attrs={{ "data-solid": "hidden" }} onPress={() => props.controls.toggleHidden()} />
        <LabelButton icon="palette" label="Couleur des faces" look="toggle" pressed={props.spec.colored} attrs={{ "data-solid": "colored" }} onPress={() => props.controls.toggleColored()} />
        <LabelButton icon="rotate-ccw" label="Revenir de face" attrs={{ "data-solid": "front" }} onPress={() => props.controls.front()} />
        <LabelButton icon="scan" label="Déplier" disabled attrs={{ "data-solid": "unfold" }} onPress={() => undefined} />
      </div>
      <span data-solid="unfold-note" class="rb-mbar-note">{UNFOLD_NOTE}</span>
    </div>
  );
}
