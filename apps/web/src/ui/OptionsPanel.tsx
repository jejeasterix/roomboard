/**
 * Panneau d'options de l'outil (OG11, T10) : îlot à gauche, sections dans l'ordre d'Excalidraw (Trait, Arrière-plan,
 * Largeur, Style du trait, Style de tracé, Angles, Transparence, Actions), valeurs mixtes sans choix enfoncé. Visuel
 * RoomBoard : îlot, jetons `--rf-*`, icônes de `icons.ts`. Cibles = taille du profil (`--rb-btn-size`), pointeur d'abord.
 * Comportement copié d'Excalidraw (packages/excalidraw/components/Actions.tsx), Copyright (c) 2020 Excalidraw, licence MIT.
 * OG41 (D33) : Dupliquer et Supprimer sont dans la barre d'objet.
 */
import { For, Show, createEffect, createMemo, createRoot, createSignal, onCleanup, onMount, type Accessor, type JSX } from "solid-js";
import type { Command, ElementView, TextAttrsPatch } from "../core/api";
import {
  endArrowheadOf, fillStyleOf, opacityOf, roughnessOf, roundnessOf, startArrowheadOf, strokeKindOf, textAlignOf, variabilityOf, elbowedOf, LINE_HEIGHT_NEUTRAL, type Arrowhead, type FillKind, type StrokeKind, type TextAlign,
} from "../core/look";
import type { DeviceSettings } from "../device-settings";
import type { Engine, EngineState } from "../engine/engine";
import type { FadeDelay } from "../engine/fading-ink";
import { DEFAULT_ITEM_STYLE, type ArrowType, type ItemStyle } from "../engine/item-style";
import type { ButtonSize, Profile } from "../toolbar";
import { ChromeButton, createGripReveal, gripLabel, observeBox } from "./Island";
import { createIslandMotion, type IslandMotion } from "./island-motion";
import { objectKey, type KeyLike } from "../engine/input/keys";
import { ColorPicker } from "./ColorPicker";
import { FrameNamePopover } from "./FrameNamePopover";
import { noteColorOf, type NoteColorId } from "../core/shape-label";
import { LinkPopover } from "./LinkPopover";
import { mathsBodies } from "./MathsOptions";
import { objectActionBodies } from "./ObjectActionOptions";
import { Icon, IconButton, TipBubble, tipPointerHandlers } from "./IconButton";
import { createTip } from "./tooltip";
import { MATH_SYMBOLS_LABEL, type SymbolsSwitch } from "./math-symbols";
import { BUTTON_PX, EDGE, optionsWidth, pickerFloor, placeLinkAvoiding, placeOptions, topRowBottom, type Box, type Rect } from "./island-place";
import { RadioChoices } from "./RadioChoices";
import { TableSection, type TableOptionsHost, type TableSectionKey } from "./TableOptions";
import type { TableCellState } from "../engine/table-geom";
import { TemplateGallery } from "./GridPanel";
import { DEFAULT_ZONE_TEMPLATE, isZone, ZONE_TEMPLATES, zoneTemplateOf, type ZoneElement } from "../grid-zone";
import { DEFAULT_SCALE, type GridScale } from "../grid-edit";
import {
  FONTS, STROKES, WIDTH_OPTIONS, appliesTo, backgroundPicks, disabledIn, formValue, opensAlone, sectionOpen, sectionsFor, showsPanel, strokePicks, styleInRow, ELASTIC_PICKS, type OptionKey, type Pick,
} from "./tool-options";
import {
  A4_CHOICES, LABEL, ROUGH, CORNERS, FILLS, ALIGNS, LINE_SPACINGS, PARAGRAPH_SPACINGS, HEADS, ARROW_TYPES, NOTE_CHOICES, INK_KEEP, INK_FADES, PRESSURE, FONT_OPTIONS, SIZE_OPTIONS, SUMMARY, keep,
} from "./option-choices";

/** Réglages tenus par la rangée de la barre d'outils : trait (OT35), texte (OT37). */
const IN_ROW: ReadonlySet<OptionKey> = new Set<OptionKey>(["strokeColor", "strokeWidth", "font", "fontSize"]);

export interface OptionsPanelProps {
  /** OJ7-R4 : reçoit de quoi replier le panneau pour la séance (rien d'écrit dans les réglages ; sans effet s'il l'est déjà) :
   *  une fenêtre de classe neuve qui n'a pas de place hors de lui le replie. */
  readonly foldRef?: (fold: () => void) => void;
  /** OT35 (C12) : une barre d'outils montre la rangée du trait ; absent ou faux : le panneau garde couleur et épaisseur. */
  readonly styleRow?: Accessor<boolean>;
  /** OT37 (§ 6) : une barre d'outils montre la rangée du texte ; absent ou faux : le panneau garde couleur, police et taille. */
  readonly textRow?: Accessor<boolean>;
  /** OT74 (reste d'OT37) : « √ » de la rangée du texte, repris ici quand la barre d'outils est repliée. */
  readonly symbols?: SymbolsSwitch | undefined;
  /** OT35 (C12) : reçoit de quoi ouvrir la palette du trait contre la rangée de la barre d'outils. */
  readonly paletteRef?: (open: () => void) => void;
  /** OI61 DA-3 : compteur de remise des barres ; consommé par T4 (position gardée du panneau). */
  readonly epoch?: Accessor<number>;
  readonly engine: Accessor<Engine>;
  readonly state: Accessor<EngineState>;
  /** Élément du document par id (le moteur n'expose pas le document) ; absent ou illisible : null. */
  readonly element: (id: string) => ElementView | null;
  readonly presets: Accessor<Profile["presets"]>;
  readonly size: Accessor<ButtonSize>;
  readonly profileId: Accessor<string>;
  readonly settings: DeviceSettings;
  readonly annotating: Accessor<boolean>;
  /** null tant qu'OG4 n'a pas de barre latérale. */
  /** Rectangle posé de l'îlot latéral de début (barre latérale d'OG4), px de la zone ; null : aucun. */
  readonly sideStart: Accessor<Rect | null>;
  /** Îlots qui surplombent le panneau (îlot d'outils descendu) ; absent : aucun. */
  readonly above?: Accessor<readonly Rect[]>;
  /** OT35 : hauteur prise en bas par les barres (IslandLayer), marge non comprise ; le panneau s'arrête au-dessus. */
  readonly foot?: Accessor<number>;
  /** OI61 : rectangles fenêtre des îlots visibles (IslandLayer), lus à l'appel : le sélecteur de couleur s'arrête au-dessus. */
  readonly islands?: () => readonly Rect[];
  /** T33, T34 : vrai quand un panneau passager (Aide, Grille, Réglages, Profils, Image, Bibliothèque, Fonds) est ouvert : le panneau d'options se retire plutôt que de dépasser. */
  readonly hidden?: Accessor<boolean>;
  /** T39 : ouverture sûre d'un lien (`ShellPort.openLink`), pour « Ouvrir le lien » de l'éditeur de lien. */
  readonly openLink?: (url: string) => void;
  /** OG23 (T13) : ouvre le panneau de l'image ; `start` arme le rognage ou la baguette, `null` : ouverture simple. */
  readonly openImage?: (start: "crop" | "background" | null) => void;
  /** OG34 : corps des sections Média et Objet 3D (barres de C14 et C15), rendus par l'appelant qui tient leurs commandes. */
  readonly media?: () => JSX.Element;
  readonly model3d?: () => JSX.Element;
  /** OH49 (#10) : corps de la section « Solide » ; `isSolid` : l'objet choisi seul est un solide (donc pas « Modèle 3D »). */
  readonly solid?: () => JSX.Element;
  readonly isSolid?: () => boolean;
  /** OK25 (D12, D13) : quadrillage de la zone choisie seule, par id de modèle (une étape) ; échelle de la page montrée. */
  readonly zoneGrid?: (template: string) => Promise<void>;
  readonly gridScale?: () => GridScale;
  /** OI61 D9 : Entrée ou Échap sur la poignée : fin du déplacement, focus rendu à la scène (comme les barres). */
  onDone?(): void;
}

interface ImageAction { readonly value: string; readonly label: string; readonly icon: string; readonly start: "crop" | "background" | null }
const IMAGE_ACTIONS: readonly ImageAction[] = [
  { value: "panel-crop", label: "Rogner", icon: "crop", start: "crop" },
  { value: "panel-background", label: "Retirer le fond", icon: "eraser", start: "background" },
  { value: "panel-retouch", label: "Retouches…", icon: "sliders-horizontal", start: null },
];

/** T18 : taille de l'éditeur de lien (largeur bornée à la zone ; hauteur avec la ligne d'erreur). */
const LINK_POP_W = 360;
const LINK_POP_H = 112;
/** OI68 (T7) : îlot du nom d'un cadre. */
const FRAME_POP_W = 320;
const FRAME_POP_H = 64;

export function OptionsPanel(props: OptionsPanelProps): JSX.Element {
  const targets = createMemo(() =>
    props.state().selection.map((id) => props.element(id)).filter((e): e is ElementView => e !== null));
  /** Saisie de texte ouverte (outil Texte ou Tableau) : la rangée Format gouverne police, taille et couleur. */
  const editing = (): boolean => props.state().textFormat != null;
  const off = (k: OptionKey): boolean => k !== "elastic" && disabledIn(k, editing());
  /** OT35 (C12) : couleur et épaisseur sont dans la rangée de la barre d'outils, pas ici, tant qu'aucun objet n'est choisi. */
  const inRow = createMemo((): boolean => {
    if (targets().length > 0) return false;
    return props.state().tool === "text" ? props.textRow?.() === true : props.styleRow?.() === true && styleInRow(props.state().tool, props.state().elastic ?? null);
  });
  const allKeys = createMemo((): readonly OptionKey[] =>
    props.hidden?.() !== true && showsPanel(props.state().tool, props.state().selection.length, props.annotating())
      ? sectionsFor(props.state().tool, targets(), editing(), (props.state().itemStyle ?? DEFAULT_ITEM_STYLE).background, props.state().selectionUnits ?? 0, props.state().tableCell != null, props.state().elastic ?? null, props.isSolid?.() === true)
      : []);
  const keys = createMemo((): readonly OptionKey[] => (inRow() ? allKeys().filter((k) => !IN_ROW.has(k)) : allKeys()));
  // OI61 DA-2 : le geste, le repli et l'écriture sont ceux des autres îlots. L'appareil est relu quand le profil ou
  // `epoch` (remise des barres) change : le mouvement est refait, il ne lit l'appareil qu'à sa création.
  const motion: Accessor<IslandMotion> = createMemo((): IslandMotion => {
    props.profileId();
    props.epoch?.();
    const r = createRoot((dispose) => ({
      dispose,
      m: createIslandMotion({
        store: props.settings,
        profileId: props.profileId(),
        id: "options",
        // OT35 (C4) : replié tant que l'enseignant n'a rien choisi, sauf pour un outil dont les choix ne sont que là.
        start: { get collapsed() { return !opensAlone(keys(), props.state().elastic ?? null); }, orient: "v" },
        shown: () => pos(),
        place: bound,
        area: () => (area().h > 0 ? area() : { w: Number.MAX_SAFE_INTEGER, h: Number.MAX_SAFE_INTEGER }),
        // D10 : aimanté au plus bas permis (`bound`), jamais à la hauteur montrée, qui rapetisse avec y.
        size: () => ({ w: root?.offsetWidth ?? 0, h: keepH() + footH() - EDGE }),
        reorients: false,
        onDone: () => {
          if (props.onDone !== undefined) props.onDone();
          else root?.querySelector<HTMLElement>("[data-island-grip]")?.blur();
        },
      }),
    }));
    onCleanup(r.dispose);
    return r.m;
  });
  const grip = createGripReveal(() => root);
  const collapsed = (): boolean => motion().collapsed();
  const toggle = (): void => motion().toggle();
  props.foldRef?.(() => motion().fold());
  // OG23 : accordéon. Signal local (les réglages d'appareil ne notifient pas), état gardé par section.
  const [openSections, setOpenSections] = createSignal<Readonly<Partial<Record<string, boolean>>>>(props.settings.optionSections());
  const isOpen = (k: OptionKey): boolean => sectionOpen(k, openSections());
  const toggleSection = (k: OptionKey): void => {
    const next = !isOpen(k);
    props.settings.setOptionSection(k, next);
    setOpenSections({ ...openSections(), [k]: next });
  };
  // En-tête de section : Entrée bascule au keydown, Espace au keyup (comme un bouton natif). Le keydown est arrêté ici :
  // sinon la fenêtre le prend pour le panoramique (`isPanKey`) et l'annule (`preventDefault`), et rien ne bascule.
  const headKeyDown = (e: KeyboardEvent, k: OptionKey): void => {
    if (e.key !== "Enter" && e.key !== " ") return;
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    e.preventDefault();
    e.stopPropagation();
    if (e.key === "Enter" && !e.repeat) toggleSection(k);
  };
  const headKeyUp = (e: KeyboardEvent, k: OptionKey): void => {
    if (e.key !== " " || e.ctrlKey || e.metaKey || e.altKey) return;
    e.preventDefault(); // pas de `click` natif en plus
    toggleSection(k);
  };
  const cur = (): ItemStyle => props.state().itemStyle ?? DEFAULT_ITEM_STYLE;
  const write = (patch: Partial<ItemStyle>): void => props.engine().setItemStyle(patch);
  const btn = (): number => BUTTON_PX[props.size()];

  /** Valeur commune des segments, ou un marqueur de mélange (jamais égal à une valeur d'option). */
  const common = <T,>(vs: readonly T[]): T | "mixed" => (vs.length > 0 && vs.every((v) => v === vs[0]) ? vs[0]! : ("mixed" as const));
  /** Clés lisibles : les options, plus les deux pointes (lues ensemble sous la section `arrowheads`). */
  type ReadKey = OptionKey | "startArrowhead" | "endArrowhead";
  const readers: Readonly<Partial<Record<ReadKey, (e: ElementView) => unknown>>> = {
    strokeColor: (e) => ("style" in e ? e.style.color : undefined),
    background: (e) => (e.kind === "shape" ? e.shape.fill ?? null : undefined),
    strokeWidth: (e) => ("style" in e ? e.style.width : undefined),
    pressure: (e) => variabilityOf(e.look),
    strokeStyle: (e) => strokeKindOf(e.look),
    roughness: (e) => roughnessOf(e.look),
    roundness: (e) => roundnessOf(e.look),
    arrowType: (e) => (e.kind === "shape" && e.shape.shape === "arrow" ? (elbowedOf(e.look) ? "elbow" : roundnessOf(e.look) === "round" ? "round" : "sharp") : undefined),
    opacity: (e) => opacityOf(e.look),
    fillStyle: (e) => fillStyleOf(e.look),
    // OH16 : teinte d'une note choisie ; hors couple de `NOTE_COLORS` (casse ignorée) : aucune pastille.
    noteColor: (e) => (e.kind === "shape" ? noteColorOf(e) : undefined),
    textAlign: (e) => textAlignOf(e.look),
    lineSpacing: (e) => (e.kind === "text" ? String(e.look?.lineHeight ?? LINE_HEIGHT_NEUTRAL) : undefined),
    // D21 : avant + après, l'écart vu entre deux paragraphes (un texte importé peut porter les deux).
    paragraphSpacing: (e) => (e.kind === "text" ? String((e.look?.spaceBefore ?? 0) + (e.look?.spaceAfter ?? 0)) : undefined),
    startArrowhead: (e) => startArrowheadOf(e.look),
    endArrowhead: (e) => endArrowheadOf(e.look),
    font: (e) => (e.kind === "text" ? common(e.text.spans.map((x) => x.attrs.font ?? "default")) : undefined),
    fontSize: (e) => (e.kind === "text" ? common(e.text.spans.map((x) => x.attrs.size ?? e.text.size)) : undefined),
  };
  const fallbacks: Readonly<Partial<Record<ReadKey, (s: ItemStyle) => unknown>>> = {
    strokeColor: (s) => s.color,
    background: (s) => s.background,
    strokeWidth: (s) => s.width,
    pressure: (s) => s.variability,
    strokeStyle: (s) => s.strokeStyle,
    roughness: (s) => s.roughness,
    roundness: (s) => s.roundness,
    arrowType: (s) => s.arrowType,
    opacity: (s) => s.opacity,
    fillStyle: (s) => s.fillStyle,
    noteColor: (s) => s.noteColor,
    textAlign: (s) => s.textAlign,
    lineSpacing: (s) => String(s.lineHeight),
    paragraphSpacing: (s) => String(s.spaceAfter),
    startArrowhead: (s) => s.startArrowhead,
    endArrowhead: (s) => s.endArrowhead,
    font: (s) => s.font,
    fontSize: (s) => s.fontSize,
  };
  const fallback = (k: ReadKey): unknown => fallbacks[k]?.(cur());
  /** Valeur commune des cibles, ou null quand elles diffèrent ; sans cible, le style courant. */
  function value(k: OptionKey): unknown;
  function value(k: "startArrowhead" | "endArrowhead", section: OptionKey): unknown;
  function value(k: ReadKey, section?: OptionKey): unknown {
    if (k === "elastic") return props.state().elastic ?? "transparent"; // OH47 : état de session du moteur, jamais un réglage de poste
    const sec: OptionKey = section ?? (k as OptionKey); // sans section, `k` en est une (surcharge 1)
    const read = readers[k];
    if (read === undefined) return undefined;
    // Une cible à qui l'option ne s'applique pas (trait de stylo sans tirets, ligne sans fond) ne compte pas.
    const own = (e: ElementView): unknown => (appliesTo(sec, e) ? read(e) : undefined);
    // Un `null` légitime (fond transparent) se lit comme `"transparent"` pour rester distinct de « mixte ».
    const tr = (v: unknown): unknown => (v === null ? "transparent" : v);
    return formValue(targets(), (e) => tr(own(e)) as never, tr(fallback(k)) as never);
  }
  const mixed = (k: OptionKey): boolean => readers[k] !== undefined && targets().length > 1 && value(k) === null;
  // Aire réelle : celle du parent positionné, mesurée comme `IslandLayer` ; non mesurée (h = 0) : aucune borne.
  const [area, setArea] = createSignal<Box>({ w: 0, h: 0 }, { equals: (a, b) => a.w === b.w && a.h === b.h });
  let root: HTMLElement | undefined;
  onMount(() => {
    const host = root?.offsetParent ?? root?.parentElement;
    if (host) onCleanup(observeBox(host, setArea, Math.floor));
  });
  // OG87 (reste d'OG34) : au doigt, le clic de compatibilité suit le relâché, au point touché. Un toucher qui choisit un
  // objet sous l'emplacement du panneau fait apparaître une section sous le doigt, et ce clic la touchait (« Effacer le
  // fond »). Un clic du pointeur (detail > 0), ou son mousedown de compatibilité, n'agit dans le panneau que si l'appui de
  // ce pointeur y a été posé (par pointerId : une paume posée sur la scène n'annule pas le doigt du panneau) ; le clavier
  // (Entrée, Espace : detail 0) et `element.click()` ne sont pas touchés. Écoutes en capture sur le document : le panneau
  // naît et disparaît sous un <Show>, et la délégation de Solid écoute le document en bulle, après elles.
  onMount(() => {
    const inside = (t: EventTarget | null): boolean => t instanceof Node && root?.contains(t) === true;
    const downs = new Map<number, boolean>();
    let last = false;
    const down = (e: PointerEvent): void => {
      last = inside(e.target);
      if (downs.size > 16) downs.clear();
      downs.set(e.pointerId, last);
    };
    const ghost = (e: MouseEvent): void => {
      if (e.detail === 0 || !inside(e.target)) return;
      const id = (e as Partial<PointerEvent>).pointerId;
      if (!((id === undefined ? undefined : downs.get(id)) ?? last)) {
        e.preventDefault();
        e.stopImmediatePropagation();
      }
    };
    document.addEventListener("pointerdown", down, true);
    document.addEventListener("mousedown", ghost, true);
    document.addEventListener("click", ghost, true);
    onCleanup(() => {
      document.removeEventListener("pointerdown", down, true);
      document.removeEventListener("mousedown", ghost, true);
      document.removeEventListener("click", ghost, true);
    });
  });
  /** Place de départ : sous la rangée du haut, à droite de la barre latérale ; ne sert qu'à défaut de position gardée. */
  const start = (): { x: number; y: number } =>
    placeOptions(area().h > 0 ? area() : { w: 0, h: Number.MAX_SAFE_INTEGER }, props.sideStart(), topRowBottom(btn()), props.above?.() ?? [], optionsWidth(btn()));
  /** Réserve sous le panneau, au bas de la case (`max-block-size`). */
  const FOOT = 88;
  const footH = (): number => Math.max(FOOT, (props.foot?.() ?? 0) + EDGE + 8);
  /** OI61 D11 : hauteur que le panneau garde toujours visible : sa hauteur naturelle (`scrollHeight`, bords compris), au
   *  plus jusqu'au bas de sa première section (la poignée et une section entière) ; jamais `offsetHeight`, qui rapetisse
   *  avec y (`max-block-size`). */
  const keepH = (): number => {
    if (root === undefined) return 0;
    const border = Math.max(0, root.offsetHeight - root.clientHeight);
    const natural = root.scrollHeight + border;
    const sec = root.querySelector<HTMLElement>(".rb-options-sec");
    if (sec === null) return natural;
    const pad = Number.parseFloat(getComputedStyle(root).paddingBottom) || 0;
    return Math.min(natural, sec.offsetTop + sec.offsetHeight + pad + border);
  };
  /** OI61 D11 : le panneau entier dans la case en largeur, et au moins `keepH` au-dessus de la réserve du bas ; case non
   *  mesurée : telle quelle. Sert au geste et à l'affichage d'une position gardée (L2-11 : jamais réécrite ici). */
  function bound(p: { x: number; y: number }): { x: number; y: number } {
    const a = area();
    if (a.h <= 0) return p;
    const w = root?.offsetWidth ?? 0;
    return { x: Math.max(EDGE, Math.min(p.x, a.w - w - EDGE)), y: Math.max(EDGE, Math.min(p.y, a.h - footH() - keepH())) };
  }
  /** Position montrée : celle du glisser, sinon la position gardée rebornée à la case (D11, comme `placeIsland` pour les
   *  barres), sinon la place de départ. */
  const pos = (): { x: number; y: number } => {
    const m = motion();
    const d = m.drag();
    if (d !== null) return d;
    const a = m.at();
    return a === null ? start() : bound(a);
  };

  const swatch = (k: "strokeColor" | "background" | "elastic", pick: Pick, apply: () => void): JSX.Element => {
    const id = pick.color ?? "transparent";
    const tip = createTip();
    let button: HTMLButtonElement | undefined;
    return (
      <>
        <button
          ref={button}
          type="button"
          class="rb-pick"
          data-transparent={pick.color === null ? "" : undefined}
          data-option-value={id}
          aria-label={pick.label}
          disabled={off(k)}
          aria-pressed={value(k) === id}
          {...tipPointerHandlers(tip)}
          onPointerDown={(e) => { keep(e); tip.down(e.pointerType); }}
          onMouseDown={keep}
          onClick={apply}
        >
          <span class="rb-pick-dot" style={pick.color !== null ? { background: pick.color } : undefined} />
        </button>
        <TipBubble tip={tip} label={pick.label} anchor={() => button!} />
      </>
    );
  };

  /** T16 : sélecteur complet ouvert depuis le bouton « Autres couleurs » d'une section (S : Trait, G : Arrière-plan). */
  type ColorKey = "strokeColor" | "background";
  const [picker, setPicker] = createSignal<{ key: ColorKey; anchor: HTMLElement; x: number; y: number; minTop: number; row?: boolean; bottom?: number } | null>(null);
  const anchors: Partial<Record<ColorKey, HTMLButtonElement>> = {};
  /** Hauteur supposée du sélecteur avant sa première mesure : `popTop` la remplace par la hauteur réelle (`popH`). */
  const PICKER_GUESS_H = 440;
  /** Largeur gardée pour le sélecteur ouvert depuis la rangée (5 cases et ses marges, taille « l » comprise). */
  const ROW_PICKER_W = 360;
  const openPicker = (key: ColorKey): void => {
    const anchor = anchors[key];
    if (anchor === undefined || off(key)) return;
    const r = anchor.getBoundingClientRect();
    const h = typeof window === "undefined" ? 0 : window.innerHeight;
    // T33 (comme Excalidraw) : à droite du panneau d'options, jamais au-dessus de son haut (les îlots du haut restent libres).
    const pr = root?.getBoundingClientRect();
    const minTop = Math.max(8, Math.round(pr?.top ?? 0));
    setPicker({ key, anchor, x: Math.round((pr?.right ?? r.right) + 8), y: Math.max(minTop, Math.min(Math.round(r.top), h > 0 ? h - PICKER_GUESS_H : 8)), minTop });
  };
  /** OT35 (C12) : palette de la rangée : sous elle, ou au-dessus quand la barre d'outils est en bas. */
  const openRowPicker = (): void => {
    const anchor = document.querySelector<HTMLElement>("[data-row-palette]");
    if (anchor === null || !inRow() || props.hidden?.() === true) return;
    if (picker()?.row === true) return void setPicker(null);
    const r = (anchor.closest("[data-island-context]") ?? anchor).getBoundingClientRect();
    const a = anchor.getBoundingClientRect();
    const x = Math.round(Math.max(8, Math.min(a.left, window.innerWidth - ROW_PICKER_W - 8)));
    const low = r.top > window.innerHeight / 2;
    const y = Math.round(r.bottom + 8);
    setPicker({ key: "strokeColor", anchor, x, y, minTop: low ? 8 : y, row: true, ...(low ? { bottom: Math.round(window.innerHeight - r.top + 8) } : {}) });
  };
  props.paletteRef?.(openRowPicker);
  // T31 : hauteur réelle du sélecteur posé (rb-color-pop), mesurée après chaque ouverture ; le haut est borné par elle.
  let pop: HTMLDivElement | undefined;
  const [popH, setPopH] = createSignal(0);
  const [popW, setPopW] = createSignal(0);
  createEffect(() => {
    picker();
    setPopH(pop?.offsetHeight ?? 0);
    setPopW(pop?.offsetWidth ?? 0);
  });
  const winH = (): number => (typeof window === "undefined" ? 0 : window.innerHeight);
  /** OI61 : bas libre du sélecteur : au-dessus des îlots qu'il croiserait (Historique en bas à gauche), sinon de la fenêtre. */
  const popFloor = (x: number, minTop: number): number => pickerFloor(x, popW(), minTop, winH(), props.islands?.() ?? []);
  const popTop = (y: number, minTop: number, x: number): number => (winH() > 0 && popH() > 0 ? Math.max(minTop, Math.min(Math.round(y), Math.round(popFloor(x, minTop) - popH()))) : Math.round(y));
  const onObjectKey = (e: KeyboardEvent): void => {
    const hit = objectKey(e as unknown as KeyLike);
    if (hit !== "stroke-picker" && hit !== "fill-picker") return;
    if (hit === "stroke-picker" && inRow()) {
      e.preventDefault();
      return openRowPicker();
    }
    if (!keys().includes(hit === "stroke-picker" ? "strokeColor" : "background")) return;
    e.preventDefault();
    const key: ColorKey = hit === "stroke-picker" ? "strokeColor" : "background";
    // Section repliée : l'ouvrir d'abord, le sélecteur s'ancre ensuite sur son bouton.
    if (!isOpen(key)) {
      toggleSection(key);
      queueMicrotask(() => openPicker(key));
      return;
    }
    openPicker(key);
  };
  onMount(() => {
    window.addEventListener("keydown", onObjectKey);
    onCleanup(() => window.removeEventListener("keydown", onObjectKey));
  });
  // Section retirée ou panneau replié : le sélecteur ouvert n'a plus de bouton d'origine.
  createEffect(() => {
    const p = picker();
    if (p !== null && (p.row === true ? !inRow() : !keys().includes(p.key) || collapsed())) setPicker(null);
  });
  const moreColors = (k: ColorKey): JSX.Element => {
    const tip = createTip();
    return (
      <>
        <button
          ref={(el) => { anchors[k] = el; }}
          type="button"
          class="rb-pick-more"
          data-more-colors={k}
          aria-label="Autres couleurs"
          aria-haspopup="dialog"
          aria-expanded={picker()?.key === k}
          disabled={off(k)}
          {...tipPointerHandlers(tip)}
          onPointerDown={(e) => { keep(e); tip.down(e.pointerType); }}
          onMouseDown={keep}
          onClick={() => (picker()?.key === k ? setPicker(null) : openPicker(k))}
        >
          <Icon name="palette" />
        </button>
        <TipBubble tip={tip} label="Autres couleurs" anchor={() => anchors[k]!} />
      </>
    );
  };
  const colors = (k: ColorKey, picks: Accessor<readonly Pick[]>, make: (c: string | null) => Partial<ItemStyle>): JSX.Element => (
    <div class="rb-pick-row"><For each={picks()}>{(p) => swatch(k, p, () => write(make(p.color)))}</For>{moreColors(k)}</div>
  );
  /** Trait transparent : seulement pour des rectangles et des ellipses (déc. 11). */
  const strokeTransparentAllowed = (): boolean =>
    targets().length > 0 && targets().every((t) => t.kind === "shape" && (t.shape.shape === "rect" || t.shape.shape === "ellipse"));
  /** OG23 (T8) : pipette de scène. Clé et cibles sont figées à l'armement : `chooseFull` lit `picker()` au choix, or la
   *  lecture arrive après un toucher, quand sélecteur et sélection peuvent avoir changé. Résout null : l'écriture est faite ici. */
  let armed: { key: ColorKey; ids: readonly string[]; anchor: HTMLElement } | null = null;
  const pickFromScene = async (): Promise<string | null> => {
    const p = picker();
    if (p === null) return null;
    const mine = { key: p.key, ids: props.state().selection, anchor: p.anchor };
    armed = mine;
    const c = await props.engine().pickColor();
    if (armed !== mine) return null; // désarmée entre-temps (sélecteur fermé)
    armed = null;
    if (c === null) return null;
    // La sélection a changé pendant l'armement : rien n'est écrit sur d'autres cibles.
    if (props.state().selection.length !== mine.ids.length || props.state().selection.some((id, i) => id !== mine.ids[i])) return null;
    write(mine.key === "strokeColor" ? { color: c } : { background: c });
    setPicker(null);
    mine.anchor.focus();
    return null;
  };
  // Sélecteur fermé (Autres couleurs, repli du panneau…) pendant l'armement : la pipette est désarmée.
  // Ou ouvert sur une autre section (Fond après Trait) : la couleur lue n'ira pas à la section armée.
  createEffect(() => {
    const p = picker();
    if (armed !== null && (p === null || p.key !== armed.key || p.anchor !== armed.anchor)) {
      armed = null;
      props.engine().cancelPick?.();
    }
  });
  const chooseFull = (c: string | null): void => {
    const p = picker();
    if (p === null) return;
    write(p.key === "strokeColor" ? { color: c ?? "transparent" } : { background: c });
    setPicker(null);
    p.anchor.focus();
  };
  // Les corps ne lisent rien hors d'un getter de prop ou d'un memo : un `emit` du moteur ne les reconstruit pas,
  // le focus clavier reste dans la section.
  const strokeChoices = createMemo(() => strokePicks(props.presets(), props.state().tool));
  const widthValue = (): "2" | "4" | "8" | null => {
    const v = value("strokeWidth");
    return typeof v === "number" && [2, 4, 8].includes(v) ? (String(v) as "2" | "4" | "8") : null;
  };
  const roughValue = (): "0" | "1" | "2" | null => {
    const v = value("roughness");
    return typeof v === "number" ? (String(v) as "0" | "1" | "2") : null;
  };
  const opacityValue = (): number | null => {
    const v = value("opacity");
    return typeof v === "number" ? v : null;
  };
  const tableHost: TableOptionsHost = { act: (a) => props.engine().tableAction(a), look: (l) => props.engine().tableLook(l) };
  const tableCell = (): TableCellState | null => props.state().tableCell ?? null;
  const tableBody = (k: TableSectionKey) => () => <TableSection section={k} cell={tableCell} host={tableHost} picks={strokeChoices} />;
  const bodies: Readonly<Record<OptionKey, () => JSX.Element>> = {
    ...mathsBodies(props),
    ...objectActionBodies(props, targets),
    frameA4: () => (
      <div class="rb-frame-a4">
        <For each={A4_CHOICES}>
          {(c) => (
            <IconButton keepFocus icon={c.icon} label={c.label} attrs={{ "data-frame-a4": c.value, class: "rb-opt-btn" }} onPress={() => void props.engine().placeA4(c.value)} />
          )}
        </For>
      </div>
    ),
    elastic: () => <div class="rb-pick-row"><For each={ELASTIC_PICKS}>{(p) => swatch("elastic", p, () => props.engine().setElastic(p.color))}</For></div>,
    tableObjects: tableBody("tableObjects"), tableAlign: tableBody("tableAlign"), tableBorder: tableBody("tableBorder"), tableRows: tableBody("tableRows"), tableAccept: tableBody("tableAccept"),
    strokeColor: () => colors("strokeColor", strokeChoices, (c) => ({ color: c ?? "#000000" })),
    background: () => colors("background", backgroundPicks, (c) => ({ background: c })),
    fillStyle: () => (
      <RadioChoices keepFocus name="fillStyle" label={LABEL.fillStyle} look="segment" options={FILLS} valueAttr="data-option-value"
        value={(value("fillStyle") as FillKind | null) ?? null} choose={(f) => write({ fillStyle: f })} />
    ),
    font: () => (
      <RadioChoices keepFocus name="font" label={LABEL.font} look="segment" options={FONT_OPTIONS} valueAttr="data-option-value" disabled={off("font")}
        value={(value("font") as string | null) ?? null}
        choose={(f) => { write({ font: f }); formatAll({ font: FONTS.find((x) => x.value === f)?.font ?? null }); }} />
    ),
    fontSize: () => (
      <RadioChoices keepFocus name="fontSize" label={LABEL.fontSize} look="segment" options={SIZE_OPTIONS} valueAttr="data-option-value" disabled={off("fontSize")}
        value={typeof value("fontSize") === "number" ? String(value("fontSize")) : null} choose={(n) => { write({ fontSize: Number(n) }); formatAll({ size: Number(n) }); }} />
    ),
    textAlign: () => (
      <RadioChoices keepFocus name="textAlign" label={LABEL.textAlign} look="segment" options={ALIGNS} valueAttr="data-option-value"
        value={(value("textAlign") as TextAlign | null) ?? null} choose={(a) => write({ textAlign: a })} />
    ),
    lineSpacing: () => (
      <RadioChoices keepFocus name="lineSpacing" label={LABEL.lineSpacing} look="segment" options={LINE_SPACINGS} valueAttr="data-option-value"
        value={(value("lineSpacing") as string | null) ?? null} choose={(v) => write({ lineHeight: Number(v) })} />
    ),
    paragraphSpacing: () => (
      <RadioChoices keepFocus name="paragraphSpacing" label={LABEL.paragraphSpacing} look="segment" options={PARAGRAPH_SPACINGS} valueAttr="data-option-value"
        value={(value("paragraphSpacing") as string | null) ?? null} choose={(v) => write({ spaceAfter: Number(v) })} />
    ),
    arrowType: () => (
      <RadioChoices keepFocus name="arrowType" label={LABEL.arrowType} look="segment" options={ARROW_TYPES} valueAttr="data-option-value"
        value={(value("arrowType") as ArrowType | null) ?? null} choose={(t) => write({ arrowType: t })} />
    ),
    arrowheads: () => (
      <>
        <RadioChoices keepFocus name="startArrowhead" label="Pointe de début" look="segment" options={HEADS} valueAttr="data-option-value"
          value={(value("startArrowhead", "arrowheads") as Arrowhead | null) ?? null} choose={(h) => write({ startArrowhead: h })} />
        <RadioChoices keepFocus name="endArrowhead" label="Pointe de fin" look="segment" options={HEADS} valueAttr="data-option-value"
          value={(value("endArrowhead", "arrowheads") as Arrowhead | null) ?? null} choose={(h) => write({ endArrowhead: h })} />
        <IconButton keepFocus icon="arrow-binding" label="Liaison des flèches"
          attrs={{ "data-option-value": "arrow-binding", class: "rb-opt-btn", role: "switch", "aria-checked": String(cur().arrowBinding) }}
          onPress={() => write({ arrowBinding: !cur().arrowBinding })} />
      </>
    ),
    strokeWidth: () => (
      <RadioChoices keepFocus name="strokeWidth" label={LABEL.strokeWidth} look="segment" options={WIDTH_OPTIONS} valueAttr="data-option-value"
        value={widthValue()} choose={(w) => write({ width: Number(w) })} />
    ),
    strokeStyle: () => (
      <RadioChoices keepFocus name="strokeStyle" label={LABEL.strokeStyle} look="segment" options={STROKES} valueAttr="data-option-value"
        value={(value("strokeStyle") as StrokeKind | null) ?? null} choose={(s) => write({ strokeStyle: s })} />
    ),
    roughness: () => (
      <RadioChoices keepFocus name="roughness" label={LABEL.roughness} look="segment" options={ROUGH} valueAttr="data-option-value"
        value={roughValue()} choose={(r) => write({ roughness: Number(r) as 0 | 1 | 2 })} />
    ),
    roundness: () => (
      <RadioChoices keepFocus name="roundness" label={LABEL.roundness} look="segment" options={CORNERS} valueAttr="data-option-value"
        value={(value("roundness") as "sharp" | "round" | null) ?? null} choose={(r) => write({ roundness: r })} />
    ),
    opacity: () => (
      <label class="rb-opacity">
        <input
          type="range"
          min="0"
          max="100"
          step="10"
          aria-label={LABEL.opacity}
          value={opacityValue() ?? cur().opacity}
          onChange={(e) => write({ opacity: Number(e.currentTarget.value) })}
        />
        <output>{opacityValue() !== null ? `${opacityValue()} %` : "Mixte"}</output>
      </label>
    ),
    // OH12 (#24) : rangée 1 « Reste » / « S'efface seule » ; rangée 2, si l'encre s'efface, la durée.
    ink: () => (
      <>
        <RadioChoices keepFocus name="inkKeep" label={LABEL.ink} look="segment" options={INK_KEEP} valueAttr="data-option-value"
          value={cur().inkFade === "off" ? "keep" : "fade"} choose={(v) => write({ inkFade: v === "keep" ? "off" : "10" })} />
        <Show when={cur().inkFade !== "off"}>
          <RadioChoices keepFocus name="inkFade" label="Durée de l'encre" look="segment" options={INK_FADES} valueAttr="data-option-value"
            value={cur().inkFade === "off" ? null : (cur().inkFade as FadeDelay)} choose={(v) => write({ inkFade: v })} />
        </Show>
      </>
    ),
    // OH16 : « Redresser les formes » (case, Espace la coche) et la couleur des notes (pastilles, flèches).
    straighten: () => (
      <label class="rb-check">
        <input type="checkbox" data-option-value="straighten" checked={cur().straighten} onChange={(e) => write({ straighten: e.currentTarget.checked })} />
        Redresser les formes
      </label>
    ),
    noteColor: () => (
      <RadioChoices keepFocus name="noteColor" label={LABEL.noteColor} look="segment" options={NOTE_CHOICES} valueAttr="data-option-value"
        value={(value("noteColor") as NoteColorId | null) ?? null} choose={(v) => write({ noteColor: v })} />
    ),
    pressure: () => (
      <RadioChoices keepFocus name="pressure" label={LABEL.pressure} look="segment" options={PRESSURE} valueAttr="data-option-value"
        value={(value("pressure") as "constant" | "variable" | null) ?? null} choose={(v) => write({ variability: v })} />
    ),
    image: () => (
      <div class="rb-opt-stack">
        <For each={IMAGE_ACTIONS}>
          {(a) => (
            <IconButton keepFocus icon={null} label={a.label} attrs={{ "data-image-action": a.value, class: "rb-opt-btn rb-opt-wide" }} onPress={() => props.openImage?.(a.start)}>
              <Icon name={a.icon} />
              <span class="rb-opt-wide-label" aria-hidden="true">{a.label}</span>
            </IconButton>
          )}
        </For>
      </div>
    ),
    media: () => props.media?.() ?? null,
    model3d: () => props.model3d?.() ?? null,
    solid: () => props.solid?.() ?? null,
    // OK25 (D12, D13) : modèles du Créateur ; outil : modèle de la prochaine zone ; zone choisie seule : son quadrillage.
    zoneGrid: () => {
      const zone = (): ZoneElement | null => {
        const t = targets()[0];
        return targets().length === 1 && isZone(t) ? t : null;
      };
      const value = (): string | null => {
        const z = zone();
        if (z === null) return props.state().zoneTemplate ?? DEFAULT_ZONE_TEMPLATE;
        return zoneTemplateOf(z.zone, props.gridScale?.() ?? DEFAULT_SCALE)?.id ?? null;
      };
      return (
        <div class="rb-zone-gallery" data-section="zone-grid">
          <TemplateGallery templates={ZONE_TEMPLATES} columns={3} label={LABEL.zoneGrid} value={value()} arrowsMoveOnly
            choose={(t) => {
              if (zone() === null) return props.engine().setZoneTemplate(t.id);
              // La zone change d'id (une étape, même rang) : le focus clavier revient au modèle choisi.
              const keep = document.activeElement?.closest('[data-section="zone-grid"]') != null;
              void props.zoneGrid?.(t.id).then(() => {
                if (keep) queueMicrotask(() => document.querySelector<HTMLElement>(`[data-section="zone-grid"] [data-choice="${t.id}"]`)?.focus());
              });
            }} />
        </div>
      );
    },
  };
  /** Police et taille : un FormatText sur tout le contenu de chaque texte choisi (hors saisie). */
  const formatAll = (attrs: TextAttrsPatch): void => {
    const cmds: Command[] = [];
    for (const t of targets()) {
      if (t.kind === "text") cmds.push({ type: "FormatText", id: t.id, start: 0, len: t.text.content.length, attrs });
    }
    // Une étape d'annulation par changement (T37) : `runAll`, une ou plusieurs commandes.
    props.engine().runAll(cmds);
  };
  const body = (k: OptionKey): JSX.Element => bodies[k]();
  /** Résumé gris de l'en-tête : « Mixte » ou le mot de la valeur commune ; aucun hors sections à segments. */
  const summary = (k: OptionKey): string | null => {
    const opts = SUMMARY[k];
    if (opts === undefined) return null;
    if (mixed(k)) return "Mixte";
    const v = value(k);
    const key = typeof v === "number" || typeof v === "string" ? String(v) : null;
    return opts.find((o) => o.value === key)?.label ?? null;
  };
  /** OI68 (T7) : îlot du nom du cadre sous le coin haut gauche du cadre (au-dessus de la bande du nom), dans la zone. */
  const framePos = (at: { readonly x: number; readonly y: number }): JSX.CSSProperties => {
    const a = area();
    const w = a.w > 0 ? Math.min(FRAME_POP_W, a.w - 16) : FRAME_POP_W;
    const maxX = a.w > 0 ? a.w - w - 8 : Number.MAX_SAFE_INTEGER;
    const maxY = a.h > 0 ? a.h - FRAME_POP_H - 8 : Number.MAX_SAFE_INTEGER;
    return { left: `${Math.max(8, Math.min(at.x, maxX))}px`, top: `${Math.max(topRowBottom(btn()), Math.min(at.y + 8, maxY))}px`, width: `${w}px` };
  };
  /** T18 (déc. 38) : éditeur de lien sous l'élément (au-dessus faute de place), bord droit sur celui de la boîte. */
  const linkPos = (): JSX.CSSProperties => {
    const a = area();
    const w = a.w > 0 ? Math.min(LINK_POP_W, a.w - 16) : LINK_POP_W;
    const b = props.state().selectionBounds;
    const c = props.engine().camera();
    const minTop = topRowBottom(btn());
    let x = 8;
    let y = minTop;
    if (b !== null) {
      const bottom = b.y1 * c.zoom + c.ty;
      x = b.x1 * c.zoom + c.tx - w;
      y = a.h > 0 && bottom + 12 + LINK_POP_H > a.h ? b.y0 * c.zoom + c.ty - 12 - LINK_POP_H : bottom + 12;
    }
    const maxX = a.w > 0 ? a.w - w - 8 : Number.MAX_SAFE_INTEGER;
    const maxY = a.h > 0 ? a.h - LINK_POP_H - 8 : Number.MAX_SAFE_INTEGER;
    const top = Math.round(Math.max(minTop, Math.min(y, maxY)));
    // T33 : ni le panneau d'options (posé, mesuré) ni les îlots voisins ne sont recouverts : décalé à leur droite.
    const panel: Rect[] = root?.isConnected === true ? [{ x: pos().x, y: pos().y, w: root.offsetWidth, h: root.offsetHeight }] : [];
    const obstacles = [...panel, ...(props.above?.() ?? []), ...(props.sideStart() !== null ? [props.sideStart()!] : [])];
    const left = placeLinkAvoiding({ x: Math.max(8, Math.min(x, maxX)), y: top, w, h: LINK_POP_H }, obstacles, maxX);
    return { left: `${left}px`, top: `${top}px`, width: `${Math.round(w)}px` };
  };

  return (
    <>
    <Show when={keys().length > 0}>
      <aside
        ref={root}
        class="rb-island rb-options"
        data-grip={grip.shown() ? "1" : undefined}
        {...grip.handlers}
        data-options
        data-collapsed={collapsed() ? "" : undefined}
        data-front={motion().front() ? "1" : undefined}
        data-picker={picker() !== null ? "" : undefined}
        aria-label="Options de l'outil"
        style={{ left: `${pos().x}px`, top: `${pos().y}px`, "--rb-btn-size": `${btn()}px`, ...(area().h > 0 ? { "max-block-size": `${Math.max(0, area().h - pos().y - footH())}px` } : {}), ...(collapsed() ? {} : { width: `${optionsWidth(btn())}px` }) }}
      >
        <ChromeButton
          icon="grip-horizontal"
          label={gripLabel("options")}
          mark="data-island-grip"
          onDown={(e) => motion().onGripDown(e)}
          onKey={(e) => motion().onGripKey(e)}
          onDouble={() => motion().home()}
        />
        <IconButton
          icon={collapsed() ? "sliders-horizontal" : "chevron-left"}
          label={collapsed() ? "Options de l'outil" : "Replier les options"}
          attrs={{ "data-options-toggle": "", class: "rb-opt-btn", "aria-expanded": String(!collapsed()) }}
          onPress={toggle}
        />
        <Show when={!collapsed()}>
          <For each={keys()}>
            {(k) => (
              <section class="rb-options-sec" data-option={k} data-open={isOpen(k) ? "" : undefined} data-mixed={mixed(k) ? "" : undefined} data-disabled={off(k) ? "" : undefined}>
                <h3 class="rb-opt-h">
                <button
                  type="button"
                  class="rb-opt-head"
                  data-option-head={k}
                  aria-expanded={isOpen(k)}
                  aria-controls={`opt-body-${k}`}
                  disabled={off(k)}
                  onPointerDown={keep}
                  onMouseDown={keep}
                  onClick={() => toggleSection(k)}
                  onKeyDown={(e) => headKeyDown(e, k)}
                  onKeyUp={(e) => headKeyUp(e, k)}
                >
                  <span class="rb-opt-title">{LABEL[k]}</span>
                  <Show when={summary(k)}>{(t) => <span class="rb-opt-sum">· {t()}</span>}</Show>
                  <Icon name="chevron-down" />
                </button>
                </h3>
                <div id={`opt-body-${k}`} class="rb-opt-body" hidden={!isOpen(k)}>{body(k)}</div>
              </section>
            )}
          </For>
          <Show when={props.state().tool === "text" && props.textRow?.() !== true && props.symbols}>
            {(sym) => (
              <IconButton keepFocus icon={null} label={MATH_SYMBOLS_LABEL} pressed={sym().shown()} attrs={{ "data-options-symbols": "", class: "rb-opt-btn rb-opt-wide" }} onPress={() => sym().toggle()}>
                <span class="rb-opt-wide-label" aria-hidden="true">√ {MATH_SYMBOLS_LABEL}</span>
              </IconButton>
            )}
          </Show>
        </Show>
        <Show when={picker()} keyed>
          {(p) => (
            <div ref={pop} class="rb-color-pop" style={{ left: `${p.x}px`, ...(p.bottom !== undefined ? { bottom: `${p.bottom}px`, "max-block-size": `${winH() - p.bottom - 8}px` } : { top: `${popTop(p.y, p.minTop, p.x)}px` }), ...(winH() > 0 && p.bottom === undefined ? { "max-block-size": `${popFloor(p.x, p.minTop) - p.minTop}px` } : {}) }}>
              <ColorPicker
                transparent={p.key === "background" || strokeTransparentAllowed()}
                value={typeof value(p.key) === "string" && value(p.key) !== "transparent" ? (value(p.key) as string) : null}
                choose={chooseFull}
                pick={pickFromScene}
                close={() => setPicker(null)}
                anchor={p.anchor}
              />
            </div>
          )}
        </Show>
      </aside>
    </Show>
    <Show when={props.state().linkEditing ?? null} keyed>
      {(id) => (
        <LinkPopover
          value={props.element(id)?.look?.link ?? null}
          submit={(url) => props.engine().setLink(url)}
          {...(props.openLink === undefined ? {} : { openLink: props.openLink })}
          close={() => props.engine().closeLink()}
          style={linkPos()}
        />
      )}
    </Show>
    <Show when={props.state().frameNaming ?? null} keyed>
      {(n) => (
        <FrameNamePopover
          value={n.label}
          submit={(label) => props.engine().renameFrame(n.id, label)}
          close={() => props.engine().closeFrameName()}
          style={framePos(n.at)}
        />
      )}
    </Show>
    </>
  );
}
