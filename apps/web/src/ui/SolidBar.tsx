/**
 * OH49 (#8, #10, #14) : section « Solide » du panneau d'options, pour un solide choisi seul. Ligne de comptage (faces,
 * arêtes, sommets des solides à faces planes ; rien de chiffré pour un rond), « Arêtes cachées » et « Couleur des
 * faces » (bascules), « Revenir de face », et « Déplier », grisé : réservé au patron (M14). Aucune lettre neuve (#8).
 */
import { Show, type JSX } from "solid-js";
import { countLine, type SolidSpec } from "../engine/maths/solids";
import { LabelButton } from "./IconButton";

export interface SolidControls {
  toggleHidden(): void;
  toggleColored(): void;
  front(): void;
}

export const UNFOLD_NOTE = "Le patron du solide viendra plus tard.";

export function SolidBar(props: { readonly spec: SolidSpec; readonly controls: SolidControls }): JSX.Element {
  const count = (): string | null => countLine(props.spec.kind);
  return (
    <div role="group" aria-label="Commandes du solide" data-solid-bar class="rb-mbar rb-solidbar">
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
