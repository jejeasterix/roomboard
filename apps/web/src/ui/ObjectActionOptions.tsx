/**
 * Sections d'action sur les objets choisis du panneau d'options : Disposition, Aligner, Transformer, Actions.
 */
import { For, Show, createMemo, type Accessor, type JSX } from "solid-js";
import type { ElementView } from "../core/api";
import type { ArrangeHow } from "../core/arrange";
import { dragCopyOf, elbowedOf } from "../core/look";
import { isBoxShape, isSegment } from "../core/shapes";
import type { Engine } from "../engine/engine";
import { Icon, IconButton, TipBubble, tipPointerHandlers } from "./IconButton";
import { keep } from "./option-choices";
import type { OptionsPanelProps } from "./OptionsPanel";
import { buttonShortcut } from "./shortcuts";
import { DISTRIBUTE_MIN_UNITS, admitsDragCopy } from "./tool-options";
import { createTip } from "./tooltip";

interface ArrangeButton { readonly value: ArrangeHow; readonly label: string; readonly icon: string }
const ALIGN_H: readonly ArrangeButton[] = [
  { value: "align-left", label: "Aligner à gauche", icon: "align-start-vertical" },
  { value: "align-center", label: "Centrer horizontalement", icon: "align-center-vertical" },
  { value: "align-right", label: "Aligner à droite", icon: "align-end-vertical" },
  { value: "distribute-h", label: "Répartir horizontalement", icon: "align-horizontal-space-around" },
];
const ALIGN_V: readonly ArrangeButton[] = [
  { value: "align-top", label: "Aligner en haut", icon: "align-start-horizontal" },
  { value: "align-middle", label: "Centrer verticalement", icon: "align-center-horizontal" },
  { value: "align-bottom", label: "Aligner en bas", icon: "align-end-horizontal" },
  { value: "distribute-v", label: "Répartir verticalement", icon: "align-vertical-space-around" },
];
const TRANSFORMS: readonly ArrangeButton[] = [
  { value: "flip-h", label: "Retourner horizontalement", icon: "flip-horizontal" },
  { value: "flip-v", label: "Retourner verticalement", icon: "flip-vertical" },
  { value: "rotate-ccw", label: "Tourner de 90° à gauche", icon: "rotate-ccw-square" },
  { value: "rotate-cw", label: "Tourner de 90° à droite", icon: "rotate-cw-square" },
];
const LAYERS = [
  // Les fonctions d'ordre d'OG4 (une `Restack` chacune, groupes entiers) et ses icônes Premier plan / Arrière-plan.
  { value: "front", label: "Premier plan", icon: "bring-to-front", act: (e: Engine) => e.bringToFront() },
  { value: "forward", label: "Avancer", icon: "chevron-up", act: (e: Engine) => e.reorder("up") },
  { value: "backward", label: "Reculer", icon: "chevron-down", act: (e: Engine) => e.reorder("down") },
  { value: "back", label: "Arrière-plan", icon: "send-to-back", act: (e: Engine) => e.sendToBack() },
] as const;

type ObjectKey = "layers" | "align" | "transform" | "actions";

export function objectActionBodies(props: OptionsPanelProps, targets: Accessor<readonly ElementView[]>): Readonly<Record<ObjectKey, () => JSX.Element>> {
  /** OG12 T11 et lot 2a : une ligne ou flèche non coudée, ou une forme convertible (n° 34), seule : cible de « Modifier les points ». */
  const lineTarget = (): boolean => {
    const t = targets();
    if (t.length !== 1 || t[0]!.kind !== "shape") return false;
    const s = t[0]!.shape;
    return (isSegment(s.shape) && !elbowedOf(t[0]!.look)) || isBoxShape(s.shape);
  };
  /** Bouton « Modifier les points » : cible seule, hors édition. */
  const showEditPoints = createMemo(() => lineTarget() && !props.state().lineEditing);
  /** Bouton « Retirer le point » : en édition, au moins un point choisi. */
  const showRemovePoint = createMemo(() => props.state().lineEditing != null && (props.state().linePointsSelected ?? 0) > 0);
  /** OG23 : « Glisser une copie », `aria-pressed` vrai, faux ou `mixed` ; mixte : un clic pose partout. Grisée sans cible admise. */
  const dragCopyToggle = (): JSX.Element => {
    const tip = createTip();
    let button: HTMLButtonElement | undefined;
    const eligible = (): readonly ElementView[] => targets().filter(admitsDragCopy);
    const all = (): boolean => eligible().length > 0 && eligible().every((e) => dragCopyOf(e.look));
    const some = (): boolean => eligible().some((e) => dragCopyOf(e.look));
    return (
      <>
        <button
          ref={button}
          type="button"
          class="rb-opt-toggle"
          data-option-value="drag-copy"
          data-mixed={some() && !all() ? "" : undefined}
          aria-pressed={all() ? "true" : some() ? "mixed" : "false"}
          aria-label="Glisser une copie"
          disabled={eligible().length === 0}
          {...tipPointerHandlers(tip)}
          onPointerDown={(e) => { keep(e); tip.down(e.pointerType); }}
          onMouseDown={keep}
          onClick={() => void props.engine().setDragCopy(!all())}
        >
          <Icon name="copy" />
          <span class="rb-opt-wide-label">Glisser une copie</span>
        </button>
        <TipBubble tip={tip} label="Glisser une copie : le glissement laisse l'original et déplace une copie" anchor={() => button!} />
      </>
    );
  };
  /** Une rangée de boutons `Engine.arrange` : cible 44 px (`rb-opt-btn`), raccourci dans l'infobulle et `aria-keyshortcuts` ; Répartir demande 3 unités. */
  const arrangeRow = (row: readonly ArrangeButton[]): JSX.Element => (
    <For each={row.filter((b) => !b.value.startsWith("distribute") || (props.state().selectionUnits ?? 0) >= DISTRIBUTE_MIN_UNITS)}>
      {(b) => (
        <IconButton keepFocus icon={b.icon} label={b.label} shortcut={buttonShortcut(b.value)} attrs={{ "data-option-value": b.value, class: "rb-opt-btn" }} onPress={() => void props.engine().arrange(b.value)} />
      )}
    </For>
  );
  return {
    layers: () => (
      <div class="rb-pick-row">
        <For each={LAYERS}>
          {(l) => (
            <IconButton keepFocus icon={l.icon} label={l.label} attrs={{ "data-option-value": l.value, class: "rb-opt-btn" }} onPress={() => void l.act(props.engine())} />
          )}
        </For>
      </div>
    ),
    align: () => (
      <>
        <For each={[ALIGN_H, ALIGN_V]}>{(row) => <div class="rb-pick-row">{arrangeRow(row)}</div>}</For>
      </>
    ),
    transform: () => <div class="rb-pick-row">{arrangeRow(TRANSFORMS)}</div>,
    actions: () => (
      <>
      <Show when={showEditPoints() || showRemovePoint()}>
        {/* OG23 rangera cette section dans son accordéon par cet attribut */}
        <div class="rb-pick-row" data-section="points">
          <Show when={showEditPoints()}>
          <IconButton keepFocus icon="edit-points" label="Modifier les points (Ctrl+Entrée)" attrs={{ "data-option-value": "line-edit", class: "rb-opt-btn" }} onPress={() => void props.engine().editLinePoints()} />
          </Show>
          <Show when={showRemovePoint()}>
          <IconButton keepFocus icon="point-remove" label="Retirer le point (Suppr)" attrs={{ "data-option-value": "point-remove", class: "rb-opt-btn" }} onPress={() => void props.engine().removeLinePoints()} />
          </Show>
        </div>
      </Show>
      <div class="rb-pick-row">
        {dragCopyToggle()}
        <Show when={props.state().selection.length === 1}>
          <IconButton keepFocus icon={null} label="Ajouter un lien (Ctrl+K)" attrs={{ "data-option-value": "link", class: "rb-opt-btn rb-opt-wide" }} onPress={() => void props.engine().editLink()}>
            <Icon name="link" />
            <span class="rb-opt-wide-label" aria-hidden="true">Ajouter un lien</span>
          </IconButton>
        </Show>
      </div>
      </>
    ),
  };
}
