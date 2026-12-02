/**
 * OH49 (#8, #10, #14) : section « Solide » du panneau d'options, pour un solide choisi seul. Ligne de comptage (faces,
 * arêtes, sommets des solides à faces planes ; rien de chiffré pour un rond), « Arêtes cachées » et « Couleur des
 * faces » (bascules), « Revenir de face » ; M14 : « Déplier » / « Replier » (cube et pavé), réglette 0 à 100 %, « Languettes » et « Patron à
 * imprimer ; D, ← → dans le panneau (arrêtées : le solide ne tourne pas). Aucune lettre neuve hors du panneau (#8).
 */
import { createSignal, onMount, Show, type Accessor, type JSX } from "solid-js";
import { canUnfold, countLine, isExploded, UNFOLD_ONLY_NOTE, type SolidSpec } from "../engine/maths/solids";
import { canShowAr } from "../platform/ar-view";
import { LabelButton } from "./IconButton";
import { panelKeyDown } from "./panel-keys";

export interface SolidControls {
  toggleHidden(): void;
  toggleColored(): void;
  front(): void;
  /** Déplier (1) ou replier (0), animé ; une étape d'annulation. */
  unfold(to: 0 | 1): void;
  /** Réglette tenue : aperçu sans écriture. */
  previewUnfold(t: number): void;
  /** Réglette relâchée : une écriture, une étape. */
  commitUnfold(t: number): void;
  /** ← → dans le panneau : un pas de 25 %. */
  stepUnfold(d: -1 | 1): void;
  /** Dernière valeur de dépliage demandée, pas encore écrite (`null` si aucune) : D bascule depuis elle. */
  requested?(): number | null;
  /** Une page de plus avec le patron à taille réelle, languettes ou non. */
  netPage(tabs: boolean): void;
  /** Vue éclatée : bascule (allume à 50 %, éteint). */
  explodeToggle(): void;
  /** Dernière bascule demandée (allumée ou non), pas encore terminée (`null` si aucune) : le bouton et la bascule partent d'elle. */
  explodeRequested?(): boolean | null;
  /** Réglette « Écartement » tenue : aperçu ; relâchée : une écriture. */
  previewExplode(t: number): void;
  commitExplode(t: number): void;
  /** ← → sur la réglette : un pas de 5 %. */
  stepExplode(d: -1 | 1): void;
  nextPiece(): void;
  releasePiece(): void;
  setPieceMode(mode: "move" | "turn"): void;
  resetPieces(): void;
  /** Fabrique le fichier 3D du solide tel qu'il est écrit et l'ouvre en réalité augmentée (iPad, iPhone). */
  ar?(): void;
}

export interface PieceChoice {
  readonly piece: number | null;
  readonly name: string | null;
  readonly mode: "move" | "turn";
}
const NO_PIECE: PieceChoice = { piece: null, name: null, mode: "move" };

/** Bouton activé au clavier (clic sans pointeur) : le solide est refait, le panneau redessiné ; le focus lui est rendu au montage. */
let pendingFocus: string | null = null;
let pendingTimer: ReturnType<typeof setTimeout> | undefined;
const commandOf = (e: Event): string | null => (e.target as Element | null)?.closest("[data-solid]")?.getAttribute("data-solid") ?? null;
const rememberFocus = (id: string | null): void => {
  pendingFocus = id;
  clearTimeout(pendingTimer);
  pendingTimer = setTimeout(() => { pendingFocus = null; }, 10_000);
};
const rememberKeyboardPress = (e: MouseEvent): void => {
  if (e.detail !== 0) { pendingFocus = null; return; }
  rememberFocus(commandOf(e));
};
const UNFOLD_KEYS = ["d", "D", "ArrowLeft", "ArrowRight"];

/** Languettes : réglage de séance de l'application (il survit au remontage du panneau) ; sans lui, un signal local. */
export function SolidBar(props: {
  readonly spec: SolidSpec;
  readonly controls: SolidControls;
  readonly tabs?: Accessor<boolean>;
  readonly setTabs?: (v: boolean) => void;
  /** Pièce choisie de la vue éclatée et ce que fait le doigt sur elle. */
  readonly piece?: Accessor<PieceChoice>;
}): JSX.Element {
  const choice = (): PieceChoice => props.piece?.() ?? NO_PIECE;
  const exploded = (): boolean => isExploded(props.spec);
  const [localTabs, setLocalTabs] = createSignal(true);
  const tabs = (): boolean => (props.tabs ?? localTabs)();
  const setTabs = (v: boolean): void => (props.setTabs ?? setLocalTabs)(v);
  const able = (): boolean => canUnfold(props.spec.kind);
  /** Dépliage possible et en jeu : jamais en vue éclatée (pour déplier, on éteint d'abord la vue éclatée). */
  const unfolding = (): boolean => able() && !exploded();
  const opened = (): boolean => (props.controls.requested?.() ?? props.spec.unfold ?? 0) >= 0.5;
  const toggleUnfold = (): void => props.controls.unfold(opened() ? 0 : 1);
  const keys = panelKeyDown({
    d: () => (unfolding() ? toggleUnfold() : false),
    arrowleft: () => (unfolding() ? props.controls.stepUnfold(-1) : false),
    arrowright: () => (unfolding() ? props.controls.stepUnfold(1) : false),
    e: () => props.controls.explodeToggle(),
    p: () => (exploded() ? props.controls.nextPiece() : false),
    escape: () => (exploded() && choice().piece !== null ? props.controls.releasePiece() : false),
  });
  /** D et ← → écrivent le solide, le panneau est refait : le focus est rendu à la même commande (comme après Entrée). */
  const onKeyDown = (e: KeyboardEvent): void => {
    const plainKey = !e.ctrlKey && !e.metaKey && !e.altKey && !e.shiftKey;
    if (plainKey && (e.key === "ArrowLeft" || e.key === "ArrowRight") && (e.target as Element | null)?.closest('[data-solid="explode-range"]')) {
      // La réglette d'écartement a ses propres pas (5 %) : jamais le dépliage, un appui = un pas.
      e.preventDefault();
      e.stopPropagation();
      if (e.repeat) return;
      rememberFocus("explode-range");
      props.controls.stepExplode(e.key === "ArrowRight" ? 1 : -1);
      return;
    }
    if (plainKey && !e.repeat && ["e", "E", "p", "P"].includes(e.key)) {
      const id = commandOf(e);
      if (id !== null) rememberFocus(id);
    }
    const plain = unfolding() && !e.ctrlKey && !e.metaKey && !e.altKey && !e.shiftKey && UNFOLD_KEYS.includes(e.key);
    if (plain && e.repeat) {
      // Touche tenue : arrêtée sans être traitée (un appui = un pas), le solide ne tourne pas, le Losange n'est pas choisi.
      e.preventDefault();
      e.stopPropagation();
      return;
    }
    if (plain) {
      const id = commandOf(e);
      if (id !== null) rememberFocus(id);
    }
    keys(e);
  };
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
    <div ref={root} role="group" aria-label="Commandes du solide" data-solid-bar class="rb-mbar rb-solidbar" onClick={rememberKeyboardPress} onKeyDown={onKeyDown}>
      <Show when={count()}>
        {(c) => <span data-solid="count" class="rb-mbar-note">{c()}</span>}
      </Show>
      <div class="rb-opt-stack">
        <LabelButton icon="box" label="Arêtes cachées" look="toggle" pressed={props.spec.hidden} attrs={{ "data-solid": "hidden" }} onPress={() => props.controls.toggleHidden()} />
        <LabelButton icon="palette" label="Couleur des faces" look="toggle" pressed={props.spec.colored} attrs={{ "data-solid": "colored" }} onPress={() => props.controls.toggleColored()} />
        <LabelButton icon="rotate-ccw" label="Revenir de face" attrs={{ "data-solid": "front" }} onPress={() => props.controls.front()} />
        <Show when={props.controls.ar !== undefined && canShowAr()}>
          <LabelButton icon="view" label="Voir en réalité augmentée" attrs={{ "data-solid": "ar" }} onPress={() => props.controls.ar?.()} />
        </Show>
        <Show when={!exploded()}>
          <LabelButton icon="scan" label={opened() ? "Replier" : "Déplier"} keys="D" disabled={!able()} attrs={{ "data-solid": "unfold" }} onPress={toggleUnfold} />
        </Show>
        <Show when={unfolding()}>
          <label class="rb-opacity rb-unfold-range">
            <span class="rb-mbar-note">Dépliage</span>
            <input
              type="range"
              min="0"
              max="100"
              step="5"
              data-solid="unfold-range"
              aria-label="Dépliage"
              value={Math.round((props.spec.unfold ?? 0) * 100)}
              onInput={(e) => props.controls.previewUnfold(Number(e.currentTarget.value) / 100)}
              onChange={(e) => props.controls.commitUnfold(Number(e.currentTarget.value) / 100)}
            />
          </label>
          <LabelButton icon="link" label="Languettes" look="toggle" pressed={tabs()} attrs={{ "data-solid": "tabs" }} onPress={() => setTabs(!tabs())} />
          <LabelButton icon="layers" label="Patron à imprimer" attrs={{ "data-solid": "net" }} onPress={() => props.controls.netPage(tabs())} />
        </Show>
      </div>
      <div class="rb-opt-stack">
        <LabelButton icon="boxes" label="Vue éclatée" keys="E" look="toggle" pressed={props.controls.explodeRequested?.() ?? exploded()} attrs={{ "data-solid": "explode" }} onPress={() => props.controls.explodeToggle()} />
        <Show when={exploded()}>
          <label class="rb-opacity rb-unfold-range">
            <span class="rb-mbar-note">Écartement</span>
            <input
              type="range"
              min="0"
              max="100"
              step="5"
              data-solid="explode-range"
              aria-label="Écartement"
              value={Math.round((props.spec.explode ?? 0) * 100)}
              onInput={(e) => props.controls.previewExplode(Number(e.currentTarget.value) / 100)}
              onChange={(e) => props.controls.commitExplode(Number(e.currentTarget.value) / 100)}
            />
          </label>
          <div role="group" aria-label="Ce que fait le doigt sur une pièce" class="rb-opt-stack">
            <LabelButton icon="move" label="Déplacer" look="toggle" pressed={choice().mode === "move"} attrs={{ "data-solid": "piece-move" }} onPress={() => props.controls.setPieceMode("move")} />
            <LabelButton icon="rotate-3d" label="Tourner" look="toggle" pressed={choice().mode === "turn"} attrs={{ "data-solid": "piece-turn" }} onPress={() => props.controls.setPieceMode("turn")} />
          </div>
          <LabelButton icon="chevron-right" label="Pièce suivante" keys="P" attrs={{ "data-solid": "piece-next" }} onPress={() => props.controls.nextPiece()} />
          <span data-solid="piece-name" class="rb-mbar-note" aria-live="polite">{choice().name === null ? "Aucune pièce choisie" : `Pièce choisie : ${choice().name}`}</span>
          <LabelButton icon="rotate-ccw" label="Remettre en place" disabled={(props.spec.pieces ?? []).length === 0} attrs={{ "data-solid": "pieces-reset" }} onPress={() => props.controls.resetPieces()} />
        </Show>
      </div>
      <Show when={!able()}>
        <span data-solid="unfold-note" class="rb-mbar-note">{UNFOLD_ONLY_NOTE}</span>
      </Show>
    </div>
  );
}
