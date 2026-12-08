/**
 * Panneau de la grille (C9 éditeur, E8, E9) : règle le premier niveau de la grille de la page montrée sur un brouillon
 * (`grid-edit.ts`) ; chaque saisie appelle `preview` (aperçu direct, rien n'est écrit). « Appliquer » rend la grille finale
 * (un seul `SetGrid` chez l'appelant) ; un refus revient en message, montré dans le panneau resté ouvert (CR6).
 * « Fermer sans appliquer » abandonne (CR9). `endPreview` est appelé au démontage, quel que soit le chemin (Appliquer,
 * Fermer sans appliquer, second clic sur « Grille », autre panneau, page, onglet ou version changés).
 *
 * OG69 (G1 à G3) : contrôles de la charte, au doigt d'abord (cibles de 48 px) : Type et Épaisseur en pastilles
 * (`RadioChoices`, flèches dans le groupe), Magnétisme en interrupteur (`role="switch"`, Espace, libellé compris dans la
 * cible). Clavier : focus sur Type à l'ouverture, Échap = Fermer sans appliquer, Entrée hors d'un champ de saisie ou d'un
 * bouton d'action = Appliquer. Un niveau trop dense au zoom courant est dit sous les réglages (`role="status"`).
 * Les choix de Type viennent de `KIND_OPTIONS`.
 *
 * OG72 (G6 à G10) : la galerie de modèles scolaires vient en tête (vignettes de 88 px, deux rangées ; toucher = aperçu ;
 * flèches au clavier, Entrée applique). « Réglages fins » déplie le reste : Type, Pas en mm (page à fond PDF A4) ou en
 * cases (`GridScale`), boutons − et + de 48 px, verrou « Carré » (X ≠ Y), Couleur, Épaisseur, Sous-division, Magnétisme,
 * « Au-dessus des objets », « Afficher la grille ». « Appliquer à » (cette page, toutes, les nouvelles) est au-dessus
 * d'Appliquer : une seule étape d'annulation (`ApplyGrid` chez l'appelant).
 */
import { createEffect, createMemo, createSignal, For, on, onCleanup, onMount, Show, type JSX } from "solid-js";
import type { GridView } from "../core/api";
import {
  colorInputValue,
  DEFAULT_SCALE,
  draftOf,
  fieldText,
  GRID_TEMPLATES,
  shown,
  shownBounds,
  shownStep,
  stepBy,
  stepY,
  subdivides,
  SUBDIVISIONS,
  templateOf,
  unitsOf,
  withAbove,
  withSpacingY,
  withSquare,
  withSubdivision,
  withTemplate,
  withVisible,
  type Axis,
  type GridScale,
  type GridTemplate,
  type Subdivision,
  GRID_CHOICES,
  GRID_KIND_LABELS,
  lineWidthOptions,
  OTHER_KIND_LABEL,
  spacingOf,
  toGrid,
  withColor,
  withKind,
  withLineWidth,
  withSnap,
  withSpacing,
  type GridDraft,
} from "../grid-edit";
import { Icon } from "./IconButton";
import { RadioChoices, type RadioOption } from "./RadioChoices";

/** Message du pas trop fin (G3, D4). */
export const GRID_TOO_FINE_MESSAGE = "Trop fin à ce zoom : agrandissez la page ou le pas";
/** Indice de « Aucune » (D3) : pourquoi Pas, Couleur et Épaisseur sont grisés. */
export const GRID_OFF_HINT = "Choisissez un type pour régler le pas, la couleur et l'épaisseur.";

type KindChoice = (typeof GRID_CHOICES)[number];
/** Choix du Type, dans l'ordre de `GRID_CHOICES` (préparation de la galerie G6). */
export const KIND_OPTIONS: readonly RadioOption<KindChoice>[] = Object.freeze(GRID_CHOICES.map((k) => ({ value: k, label: GRID_KIND_LABELS[k] })));

/** OG72 (G10) : pages visées par « Appliquer » ; « Les nouvelles » : cette page et chaque page ajoutée ensuite. */
export type GridTarget = "page" | "all" | "new";
export const TARGET_OPTIONS: readonly RadioOption<GridTarget>[] = Object.freeze([
  { value: "page", label: "Cette page" },
  { value: "all", label: "Toutes les pages" },
  { value: "new", label: "Nouvelles pages" },
]);
export const TARGET_HINTS: Readonly<Record<GridTarget, string>> = Object.freeze({
  page: "",
  all: "Chaque page du document et celles ajoutées ensuite, sans toucher à leur fond.",
  new: "Cette page et chaque page ajoutée ensuite.",
});
const SUB_OPTIONS: readonly RadioOption<string>[] = Object.freeze(
  SUBDIVISIONS.map((n) => ({ value: String(n), label: n === 1 ? "Aucune" : String(n) })),
);
/** Colonnes de la galerie : flèches haut et bas sautent d'une rangée. */
const GALLERY_COLUMNS = 4;

export interface GridPanelProps {
  /** Grille du document à l'ouverture ; le brouillon en est une copie. */
  readonly initial: GridView | null;
  preview(grid: GridView | null): void;
  endPreview(): void;
  /** Écrit la grille ; rend le message du refus du cœur, ou null si elle est écrite. */
  apply(grid: GridView | null): string | null;
  cancel(): void;
  /** personnalisation-1b (Q21) : « Enregistrer comme fond » : la grille du brouillon va à « Mes fonds », rien n'est écrit
   *  dans le document. Absent : pas de bouton. */
  saveAsBackground?(grid: GridView): void;
  /** OG69 (G3) : vrai si le cœur saute un niveau de `grid`, trop dense au zoom courant ; absent : jamais. */
  tooFine?(grid: GridView | null): boolean;
  /** OG69 (G3) : appelle `cb` avec le zoom à chaque changement de vue ; rend le désabonnement. Absent : vue fixe. */
  onView?(cb: (zoom: number) => void): () => void;
  /** OG72 (G7) : unité du pas et correspondance mm de la page montrée ; absente : cases d'une page 1920 × 1080. */
  readonly scale?: GridScale;
  /** OG72 (G10) : « Toutes les pages » et « Les nouvelles » ; rend le refus du cœur ou null. Absent : pas de choix,
   *  « Appliquer » vise la page (`apply`). */
  applyTo?(grid: GridView | null, target: Exclude<GridTarget, "page">): string | null;
  /** OK25 (D13) : « Zone quadrillée » ferme la boîte sans rien écrire et choisit l'outil, avec le modèle montré (id, ou
   *  null s'il n'en montre aucun). Absent : pas de bouton. */
  zone?(template: string | null): void;
}

/** OG72 (G6) : vignettes des modèles, 88 × 88, traits d'un pixel CSS calés sur le demi-pixel (nets en 1x et en 2x) ;
 *  dessins statiques, table au niveau du module (jamais de `switch` sur l'identifiant dans src/ui). */
const S = 88;
const at = (step: number): number[] => {
  const out: number[] = [];
  for (let v = step; v < S; v += step) out.push(Math.round(v) + 0.5);
  return out;
};
const h = (ys: number[], o = 1): JSX.Element => <For each={ys}>{(y) => <line x1="0" x2={S} y1={y} y2={y} stroke-opacity={o} />}</For>;
const v = (xs: number[], o = 1): JSX.Element => <For each={xs}>{(x) => <line y1="0" y2={S} x1={x} x2={x} stroke-opacity={o} />}</For>;
const fineAt = (step: number, every: number): number[] => at(step).filter((_, i) => (i + 1) % every !== 0);
const iso = (): JSX.Element => {
  const s = 22;
  const ks = Array.from({ length: 12 }, (_, i) => i);
  const diag = (x: number, dir: 1 | -1): string => `M${x} 0 l${(dir * S) / Math.sqrt(3)} ${S}`;
  return [
    h(at(s * (Math.sqrt(3) / 2))),
    // Diagonales : lissées (`geometricPrecision`), les droites horizontales restent calées au pixel.
    <For each={ks}>{(k) => <path d={diag(k * s - S * 2, 1)} fill="none" shape-rendering="geometricPrecision" />}</For>,
    <For each={ks}>{(k) => <path d={diag(k * s - S, -1)} fill="none" shape-rendering="geometricPrecision" />}</For>,
  ];
};
const ART: Readonly<Record<string, () => JSX.Element>> = {
  "petits-carreaux": () => [h(at(11)), v(at(11))],
  "grands-carreaux": () => [h(at(22)), v(at(22))],
  seyes: () => [h(fineAt(5.5, 4), 0.45), h(at(22)), v(at(22))],
  pointe: () => (
    <For each={at(11).flatMap((y) => at(11).map((x) => [x, y] as const))}>
      {([x, y]) => <circle cx={x} cy={y} r="1.25" fill="currentColor" stroke="none" />}
    </For>
  ),
  isometrique: iso,
  // OK25 : le Géoplan (OH47) n'avait pas de vignette : clous de 6 px tous les 22 px, comme sa grille (points épais).
  geoplan: () => (
    <For each={at(22).flatMap((y) => at(22).map((x) => [x, y] as const))}>
      {([x, y]) => <circle cx={x} cy={y} r="3" fill="currentColor" stroke="none" shape-rendering="geometricPrecision" />}
    </For>
  ),
  millimetre: () => [h(fineAt(4.4, 5), 0.4), v(fineAt(4.4, 5), 0.4), h(at(22)), v(at(22))],
  portee: () => h([14, 19, 24, 29, 34, 54, 59, 64, 69, 74].map((y) => y + 0.5)),
  "lignes-cp": () => [h([9, 31, 53, 75].map((y) => y + 0.5), 0.45), h([20, 42, 64, 86].map((y) => y + 0.5))],
  // OG73 (D31) : carreaux pâles, deux axes à l'encre calés au pixel, flèche pleine au bout positif (droite, haut).
  repere: () => {
    const c = Math.round(S / 2) + 0.5;
    return [
      h(at(11), 0.45),
      v(at(11), 0.45),
      <g style={{ color: "var(--rf-navy-500)" }} stroke-width="2">
        <line x1="4" x2={S - 9} y1={c} y2={c} />
        <line x1={c} x2={c} y1={S - 4} y2="9" />
        <path d={`M${S - 2} ${c} l-8 -4.5 v9 z`} fill="currentColor" stroke="none" shape-rendering="geometricPrecision" />
        <path d={`M${c} 2 l-4.5 8 h9 z`} fill="currentColor" stroke="none" shape-rendering="geometricPrecision" />
      </g>,
    ];
  },
};

function TemplateArt(props: { readonly t: GridTemplate }): JSX.Element {
  return (
    <svg class="rb-grid-art" viewBox={`0 0 ${S} ${S}`} width={S} height={S} stroke="currentColor" stroke-width="1" shape-rendering="crispEdges" style={{ color: props.t.color }} aria-hidden="true">
      {ART[props.t.id]?.() ?? null}
    </svg>
  );
}

/** Interrupteur du panneau (`role="switch"`, libellé dans la cible de 48 px ; Espace : `onKey` du panneau). */
function GridSwitch(props: { readonly name: string; readonly label: string; readonly on: boolean; readonly disabled: boolean; toggle(): void }): JSX.Element {
  return (
    <button type="button" class="rb-grid-switch" role="switch" data-grille={props.name} aria-checked={props.on} disabled={props.disabled} onClick={() => props.toggle()}>
      <span>{props.label}</span>
      <span class="rb-grid-knob" aria-hidden="true" />
    </button>
  );
}

/** OG72 (G6) : galerie, groupe de choix exclusif à deux dimensions (flèches gauche et droite : voisin ; haut et bas :
 *  rangée), un seul arrêt de tabulation. */
export function TemplateGallery(props: { readonly value: string | null; choose(t: GridTemplate): void; readonly templates?: readonly GridTemplate[]; readonly columns?: number; readonly label?: string; readonly arrowsMoveOnly?: boolean }): JSX.Element {
  let group: HTMLDivElement | undefined;
  // OK25 (D13) : la zone quadrillée reprend la galerie, avec ses modèles et ses colonnes (panneau d'options plus étroit).
  const list = (): readonly GridTemplate[] => props.templates ?? GRID_TEMPLATES;
  const cols = props.columns ?? GALLERY_COLUMNS;
  const move: Readonly<Record<string, number>> = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -cols, ArrowDown: cols };
  const onKey = (e: KeyboardEvent, i: number): void => {
    if (!Object.hasOwn(move, e.key) || e.altKey || e.ctrlKey || e.metaKey) return;
    e.preventDefault();
    const n = list().length;
    const rank = (i + move[e.key]! + n) % n;
    // OK25 (M3 de la relecture) : dans la galerie d'une zone, chaque choix est une étape (zone redessinée) : les flèches
    // ne font que déplacer le focus, Entrée ou Espace choisit ; une touche tenue ne choisit rien.
    if (props.arrowsMoveOnly === true) {
      group?.querySelectorAll<HTMLElement>('[role="radio"]')[rank]?.focus();
      return;
    }
    if (e.repeat) return;
    props.choose(list()[rank]!);
    queueMicrotask(() => group?.querySelectorAll<HTMLElement>('[role="radio"]')[rank]?.focus());
  };
  const known = createMemo(() => list().some((t) => t.id === props.value));
  return (
    <div ref={group} class="rb-grid-gallery" role="radiogroup" aria-label={props.label ?? "Modèle"} data-grille="gallery" data-columns={cols}>
      <For each={list()}>
        {(t, i) => (
          <button
            type="button"
            role="radio"
            class="rb-grid-tile"
            data-choice={t.id}
            aria-checked={t.id === props.value}
            tabIndex={t.id === props.value || (i() === 0 && !known()) ? 0 : -1}
            onClick={() => props.choose(t)}
            onKeyDown={(e) => onKey(e, i())}
          >
            <TemplateArt t={t} />
            <span class="rb-grid-tile-label">{t.label}</span>
            <Show when={t.hint}>{(hint) => <span class="rb-grid-tile-hint">{hint()}</span>}</Show>
          </button>
        )}
      </For>
    </div>
  );
}

/** Entrée sur une cible de saisie ou un bouton d'action garde son rôle natif ; ailleurs (pastille, interrupteur, fond du
 *  panneau), elle applique (G1). */
const keepsEnter = (t: EventTarget | null): boolean => {
  if (!(t instanceof HTMLElement)) return false;
  if (t instanceof HTMLInputElement || t instanceof HTMLTextAreaElement || t instanceof HTMLSelectElement) return true;
  const role = t.getAttribute("role");
  return t instanceof HTMLButtonElement && role !== "radio" && role !== "switch";
};

export function GridPanel(props: GridPanelProps): JSX.Element {
  const initialDraft = draftOf(props.initial);
  const [draft, setDraft] = createSignal<GridDraft>(initialDraft);
  /** Épaisseur du document à l'ouverture : les choix ne suivent pas le brouillon (PC8). */
  const docWidth = initialDraft.lineWidth;
  const kind = createMemo(() => draft().kind);
  onCleanup(() => props.endPreview());
  /** Saisie acceptée : brouillon et aperçu ; refusée (même brouillon) : rien. */
  const edit = (next: GridDraft): void => {
    if (next === draft()) return;
    setDraft(next);
    props.preview(toGrid(next));
  };
  const off = (): boolean => draft().kind === "none" || draft().kind === "other";
  const scale = createMemo((): GridScale => props.scale ?? DEFAULT_SCALE);
  const templateId = createMemo(() => templateOf(draft(), scale())?.id ?? null);
  /** G6 : « Réglages fins » replié à l'ouverture, sauf si la grille du document n'est aucun modèle. */
  const [fine, setFine] = createSignal(initialDraft.kind !== "none" && templateOf(initialDraft, props.scale ?? DEFAULT_SCALE) === null);
  const [target, setTarget] = createSignal<GridTarget>("page");
  /** Dernier refus du cœur à « Appliquer » (CR6) ; effacé par l'essai suivant. */
  const [error, setError] = createSignal<string | null>(null);
  const apply = (): void => {
    const t = target();
    const g = toGrid(draft());
    setError(t === "page" || props.applyTo === undefined ? props.apply(g) : props.applyTo(g, t));
  };
  /** G3 : relu à chaque brouillon et à chaque changement de zoom (un panoramique, même zoom, ne relance rien). */
  const [view, setView] = createSignal<number | null>(null);
  const tooFine = createMemo(() => {
    view();
    return props.tooFine?.(toGrid(draft())) === true;
  });
  let root: HTMLDivElement | undefined;
  const onKey = (e: KeyboardEvent): void => {
    if (e.isComposing || e.defaultPrevented) return;
    if (e.key === " " && e.target instanceof HTMLElement && e.target.getAttribute("role") === "switch") {
      // Espace bascule l'interrupteur (G2) : la fenêtre prend l'Espace pour la main (`main.ts`), il s'arrête ici.
      e.preventDefault();
      e.stopPropagation();
      if (!e.repeat) e.target.click();
    } else if (e.key === "Escape") {
      e.preventDefault();
      e.stopPropagation();
      props.cancel();
    } else if (e.key === "Enter" && !e.ctrlKey && !e.metaKey && !e.altKey && !keepsEnter(e.target)) {
      e.preventDefault();
      e.stopPropagation();
      // OG72 : Entrée sur un choix pas encore pris (focus d'ouverture sur la première vignette) le prend, puis applique.
      if (e.target instanceof HTMLElement && e.target.getAttribute("role") === "radio" && e.target.getAttribute("aria-checked") !== "true") {
        e.target.click();
      }
      apply();
    }
  };
  // G1 : focus sur Type (pastille choisie, sinon la première) à l'ouverture. Écoute native sur le panneau : Échap et
  // Entrée s'arrêtent ici, avant les écoutes du document et de la fenêtre (moteur, Aide), que la délégation de Solid
  // (posée sur le document) ne devancerait pas.
  onMount(() => {
    // OG72 (G6) : Type si « Réglages fins » s'ouvre déplié (grille hors modèle), sinon le modèle de la galerie.
    const first = fine() ? '[data-grille="kind"]' : '[data-grille="gallery"]';
    root?.querySelector<HTMLElement>(`${first} [role="radio"][tabindex="0"]`)?.focus();
    root?.addEventListener("keydown", onKey);
    onCleanup(() => root?.removeEventListener("keydown", onKey));
    const stop = props.onView?.(setView);
    if (stop !== undefined) onCleanup(stop);
  });
  const widths = createMemo(() => lineWidthOptions(docWidth).map((w) => ({ value: String(w), label: `${w} px` })));
  return (
    <div ref={root} id="grille" class="rb-editor rb-grid" role="group" aria-label="Grille de la page">
      <TemplateGallery value={templateId()} choose={(t) => edit(withTemplate(draft(), t, scale()))} />
      <Show when={props.zone}>
        {(zone) => (
          <button type="button" class="rb-grid-disclosure rb-grid-zone" data-grille="zone" onClick={() => zone()(templateId())}>
            <Icon name="grid-2x2" />
            <span>Zone quadrillée : quadriller une partie de la page</span>
          </button>
        )}
      </Show>
      <button
        type="button"
        class="rb-grid-disclosure"
        data-grille="fine"
        aria-expanded={fine()}
        aria-controls="grille-fine"
        onClick={() => setFine(!fine())}
      >
        <span>Réglages fins</span>
        <Icon name={fine() ? "chevron-up" : "chevron-down"} />
      </button>
      <Show when={fine()}>
        <div id="grille-fine" class="rb-grid-fine">
          <fieldset class="rb-grid-field" data-grille="kind">
            <legend>Type</legend>
            <RadioChoices
              name="grid-kind"
              label="Type"
              look="chips"
              options={KIND_OPTIONS}
              value={draft().kind === "other" ? null : (draft().kind as KindChoice)}
              choose={(k) => edit(withKind(draft(), k))}
            />
            <Show when={draft().kind === "other"}>
              <p class="rb-grid-note" data-grille="other">
                {OTHER_KIND_LABEL}
              </p>
            </Show>
          </fieldset>
          <Show when={draft().kind === "none"}>
            <p class="rb-grid-note" data-grille="hint">
              {GRID_OFF_HINT}
            </p>
          </Show>
          <StepField axis="x" draft={draft} scale={scale} off={off} edit={edit} />
          <GridSwitch name="square" label="Carré (même pas en largeur et en hauteur)" on={draft().square !== false} disabled={off()} toggle={() => edit(withSquare(draft(), draft().square === false))} />
          <Show when={draft().square === false}>
            <StepField axis="y" draft={draft} scale={scale} off={off} edit={edit} />
          </Show>
          <label class="rb-grid-input">
            <span>Couleur</span>
            <input
              type="color"
              data-grille="color"
              value={colorInputValue(draft().color)}
              disabled={off()}
              onInput={(e) => edit(withColor(draft(), e.currentTarget.value))}
            />
          </label>
          <fieldset class="rb-grid-field" data-grille="lineWidth" disabled={off()}>
            <legend>Épaisseur</legend>
            <RadioChoices
              name="grid-line-width"
              label="Épaisseur"
              look="segment"
              options={widths()}
              value={String(draft().lineWidth)}
              disabled={off()}
              choose={(w) => edit(withLineWidth(draft(), Number(w)))}
            />
          </fieldset>
          <fieldset class="rb-grid-field" data-grille="sub" disabled={!subdivides(draft().kind)}>
            <legend>Sous-division</legend>
            <RadioChoices
              name="grid-sub"
              label="Sous-division"
              look="segment"
              options={SUB_OPTIONS}
              value={String(subdivides(draft().kind) ? (draft().sub ?? 1) : 1)}
              disabled={!subdivides(draft().kind)}
              choose={(n) => edit(withSubdivision(draft(), Number(n) as Subdivision))}
            />
          </fieldset>
          <GridSwitch name="snap" label="Magnétisme" on={draft().snap} disabled={draft().kind === "none"} toggle={() => edit(withSnap(draft(), !draft().snap))} />
          <GridSwitch name="above" label="Grille par-dessus les dessins et les images" on={draft().above ?? false} disabled={off()} toggle={() => edit(withAbove(draft(), !(draft().above ?? false)))} />
          <GridSwitch name="visible" label="Afficher la grille" on={draft().visible ?? true} disabled={off()} toggle={() => edit(withVisible(draft(), !(draft().visible ?? true)))} />
          <Show when={draft().visible === false && draft().snap}>
            <p class="rb-grid-note" data-grille="hidden-snap">
              Grille cachée : les formes tracées se calent encore sur ses lignes.
            </p>
          </Show>
        </div>
      </Show>
      <p class="rb-grid-status" data-grille="too-fine" role="status">
        {tooFine() ? GRID_TOO_FINE_MESSAGE : ""}
      </p>
      <Show when={props.applyTo}>
        <fieldset class="rb-grid-field" data-grille="target">
          <legend>Appliquer à</legend>
          <RadioChoices name="grid-target" label="Appliquer à" look="segment" options={TARGET_OPTIONS} value={target()} choose={setTarget} />
          <Show when={TARGET_HINTS[target()] !== ""}>
            <p class="rb-grid-note" data-grille="target-hint">
              {TARGET_HINTS[target()]}
            </p>
          </Show>
        </fieldset>
      </Show>
      <div class="rb-editor-actions rb-grid-actions">
        <button type="button" class="rb-grid-primary" data-grille="apply" onClick={apply}>
          Appliquer
        </button>
        <Show when={props.saveAsBackground}>
          {(save) => (
            <button
              type="button"
              data-grille="save-background"
              disabled={off()}
              onClick={() => {
                const g = toGrid(draft());
                if (g !== null) save()(g);
              }}
            >
              Enregistrer comme fond
            </button>
          )}
        </Show>
        <button type="button" data-grille="cancel" onClick={() => props.cancel()}>
          Fermer sans appliquer
        </button>
      </div>
      <Show when={error()}>
        {(m) => (
          <p data-grille="error" role="alert">
            {m()}
          </p>
        )}
      </Show>
    </div>
  );
}

/** OG72 (G7) : champ du pas (X ou Y) dans l'unité de la page, entre − et + de 48 px. Flèches haut et bas dans le champ :
 *  + et − (Maj : de 5 en 5). La frappe en cours n'est ramenée qu'à la borne (G3) ; le reste réécrit le champ. */
function StepField(props: {
  readonly axis: Axis;
  readonly draft: () => GridDraft;
  readonly scale: () => GridScale;
  readonly off: () => boolean;
  edit(d: GridDraft): void;
}): JSX.Element {
  const x = props.axis === "x";
  const units = (): number => (x ? props.draft().spacing : stepY(props.draft()));
  const text = (): string => shown(shownStep(units(), props.axis, props.scale()));
  const mm = (): boolean => props.scale().unit === "mm";
  const label = (): string =>
    mm() ? (props.draft().square === false ? (x ? "Pas en largeur (mm)" : "Pas en hauteur (mm)") : "Pas (mm)") : x ? "Cases en largeur" : "Cases en hauteur";
  const step = (dir: 1 | -1, big: boolean): void => props.edit(stepBy(props.draft(), props.axis, dir, big, props.scale()));
  let typed = false;
  const field = x ? "spacing" : "spacing-y";
  return (
    <div class="rb-grid-step" data-grille={`${field}-row`}>
      <label class="rb-grid-input" for={`grille-${field}`}>
        <span>{label()}</span>
      </label>
      <div class="rb-grid-stepper">
        <button type="button" class="rb-grid-stepbtn" data-grille={`${field}-minus`} aria-label={`${label()} : moins`} disabled={props.off()} onClick={(e) => step(-1, e.shiftKey)}>
          <Icon name="minus" />
        </button>
        <input
          id={`grille-${field}`}
          type="number"
          inputmode="decimal"
          data-grille={field}
          step="any"
          disabled={props.off()}
          ref={(el) => {
            createEffect(
              on(text, (t) => {
                if (typed) typed = false;
                else el.value = t;
              }),
            );
          }}
          onKeyDown={(e) => {
            if (e.key !== "ArrowUp" && e.key !== "ArrowDown") return;
            e.preventDefault();
            step(e.key === "ArrowUp" ? 1 : -1, e.shiftKey);
          }}
          onInput={(e) => {
            const el = e.currentTarget;
            const [lo, hi] = shownBounds(props.axis, props.scale());
            const bound = fieldText(el.value, lo, hi);
            if (bound !== null) el.value = bound;
            const v = unitsOf(spacingOf(el.value), props.axis, props.scale());
            const next = x ? withSpacing(props.draft(), v) : withSpacingY(props.draft(), v);
            typed = next !== props.draft();
            props.edit(next);
          }}
          onChange={(e) => (e.currentTarget.value = text())}
        />
        <span class="rb-grid-unit" aria-hidden="true">
          {mm() ? "mm" : "cases"}
        </span>
        <button type="button" class="rb-grid-stepbtn" data-grille={`${field}-plus`} aria-label={`${label()} : plus`} disabled={props.off()} onClick={(e) => step(1, e.shiftKey)}>
          <Icon name="plus" />
        </button>
      </div>
    </div>
  );
}
