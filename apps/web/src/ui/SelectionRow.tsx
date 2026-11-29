/** Rangée « Sélection » (C3, Z13, HZ1-4 ; C5, I25) : outil Sélection actif ; cinq actions, hors catalogue des profils (C7b R13), puis « Image » (une seule image sélectionnée : panneau de retouche). */
import { For, Show, type Accessor, type JSX } from "solid-js";
import type { SelectionAction, ToolbarHost } from "../app/toolbar-host";
import { TOOL_TABLE } from "../toolbar";
import { Icon } from "./IconButton";
import type { ToolbarView } from "./item-state";

export const SELECTION_ACTIONS: readonly { readonly id: SelectionAction; readonly label: string }[] = Object.freeze([
  { id: "group", label: "Grouper" },
  { id: "ungroup", label: "Dégrouper" },
  { id: "copy", label: "Copier" },
  { id: "paste", label: "Coller" },
  { id: "export", label: "Exporter" },
]);

/** Ordre des objets (lot 2, décision 27) : actions hors catalogue, jouées par `host.runAction` ; grisées sans sélection. */
export const LAYER_ACTIONS: readonly { readonly id: string; readonly label: string; readonly icon: string }[] = Object.freeze([
  { id: "layer-front", label: "Premier plan", icon: "bring-to-front" },
  { id: "layer-back", label: "Arrière-plan", icon: "send-to-back" },
]);

/** Table de prédicats (la garde de src/ui interdit `switch`) : vrai = bouton grisé. */
const DISABLED: Readonly<Record<SelectionAction, (v: ToolbarView) => boolean>> = {
  group: (v) => (v.selectionUnits ?? 0) < 2,
  ungroup: (v) => v.selectionGrouped !== true,
  copy: (v) => (v.selection?.length ?? 0) === 0,
  export: (v) => (v.selection?.length ?? 0) === 0,
  paste: (v) => v.canPaste !== true,
  mirror: (v) => v.mirrorable !== true,
  hide: (v) => v.hideable !== true,
};

export function selectionDisabled(a: SelectionAction, v: ToolbarView): boolean {
  return DISABLED[a](v);
}

export function SelectionRow(props: { view: Accessor<ToolbarView>; host: ToolbarHost }): JSX.Element {
  return (
    <Show when={props.view().tool === TOOL_TABLE["select"]?.choice}>
      <span class="rb-sep" role="separator" data-selection-sep />
      <For each={SELECTION_ACTIONS}>
        {(a) => (
          <button type="button" data-selection-action={a.id} disabled={selectionDisabled(a.id, props.view())} onClick={() => props.host.selection(a.id)}>
            {a.label}
          </button>
        )}
      </For>
      <For each={LAYER_ACTIONS}>
        {(a) => (
          <button type="button" data-selection-action={a.id} disabled={(props.view().selection?.length ?? 0) === 0} onClick={() => props.host.runAction(a.id)}>
            <Icon name={a.icon} />
            {a.label}
          </button>
        )}
      </For>
      <button
        type="button"
        class="rb-target"
        data-selection-action="mirror"
        aria-pressed={props.view().mirroring === true}
        disabled={selectionDisabled("mirror", props.view())}
        title={selectionDisabled("mirror", props.view()) ? "Choisissez un dessin et affichez une grille." : undefined}
        onClick={() => props.host.selection("mirror")}
      >
        <Icon name="flip-horizontal" />
        Symétrique
      </button>
      <button
        type="button"
        class="rb-target"
        data-selection-action="hide"
        disabled={selectionDisabled("hide", props.view())}
        title={selectionDisabled("hide", props.view()) ? "Cacher ne marche pas sur un tableau, un son, une vidéo ou un modèle 3D." : undefined}
        onClick={() => props.host.selection("hide")}
      >
        <Icon name={props.view().selectionHidden === true ? "eye" : "eye-off"} />
        {props.view().selectionHidden === true ? "Montrer" : "Cacher"}
      </button>
      <button type="button" data-selection-action="image" disabled={!props.view().selectionImage} onClick={() => props.host.imagePanel()}>
        Image
      </button>
    </Show>
  );
}
