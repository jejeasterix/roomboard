import { For, Show, createEffect, createMemo, createSignal, on, onCleanup, onMount, untrack, type Accessor, type JSX } from "solid-js";
import { ISLANDS_RESIZED, ISLAND_REMEASURE } from "../app/island-watch";
import { TOOLBAR_PX, withNavTogether, type ButtonSize, type ToolItem, type Toolbar as Bar } from "../toolbar";
import { Icon, TipBubble, tipPointerHandlers } from "./IconButton";
import { iconFor } from "./icons";
import { createIslandMotion, type IslandStore } from "./island-motion";
import {
  BUTTON_PX, barMetrics, contextRowPx, fitBarPx, EDGE, GAP, MOVABLE_ROLES, SHEET_W, TABS_MIN, compactOf, isCentered, laneOf, pixelPad, placeIsland, sheetLane, sideCorners, startOf, tabsWidth,
  besideBar, beyondObstacles, withContextRow, visibleRects, type Anchor, type BarCell, type Box, type Corners, type Lane, type Orient, type Point, type Rect,
} from "./island-place";
import { createTip, placeTip } from "./tooltip";

/**
 * Îlots flottants (design-l2, DA-L2-2). `Island` rend un îlot à la position calculée par `island-place.ts` (`left`,
 * `top`, `max-inline-size` en px entiers ; jamais de translation, L2-12) ; la barre d'outils y gagne poignée, Replier et
 * clavier (L2-8 à L2-10), sa position et son repli vont sur l'appareil (L2-7), jamais dans le profil.
 * `IslandLayer` rend le calque dans la case de la scène : coins en flex à 16 px (L2-5), îlots centrés placés par
 * `laneOf` (L2-30), îlot des onglets et `#etat` en haut à gauche, voie imposée par le panneau des profils (L2-16).
 * L'habillage (fond, rayon, filet, ombre) est porté par la règle `.rb-island` de rb.css ; le style en ligne ne porte que
 * la position et la largeur maximale.
 */
export type { IslandStore };
/** Rectangle placé d'un îlot, px de la case ; `side` (OT85) : bord où la barre d'outils a été lâchée ; `moved` : position enregistrée ou glisser en cours ; `row` (OT74) : épaisseur
 *  gardée pour la rangée d'une barre à taille réglée. */
export interface Placed { readonly x: number; readonly y: number; readonly w: number; readonly h: number; readonly moved: boolean; readonly ctx?: Rect | null; readonly row?: number; readonly side?: "start" | "end" }

export const GRIP_LABEL = "Déplacer la barre (flèches ; Maj : grand pas ; Début : recentrer)";
/** OI61 D9 bis : libellé de la poignée selon la place de départ (centré : recentrer ; coin ou côté : remettre à sa place). */
export function gripLabel(start: Anchor | "options"): string {
  if (start === "options") return "Déplacer les options (flèches ; Maj : grand pas ; Début : remettre à sa place)";
  return isCentered(start) ? GRIP_LABEL : "Déplacer la barre (flèches ; Maj : grand pas ; Début : remettre à sa place)";
}
export const COLLAPSE_LABEL = "Replier la barre";
export const EXPAND_LABEL = "Déplier la barre";
const isSide = (anchor: Anchor): boolean => anchor === "side-start" || anchor === "side-end";

const ZERO: Box = Object.freeze({ w: 0, h: 0 });
const sameBox = (a: Box, b: Box): boolean => a.w === b.w && a.h === b.h;

/** Taille d'un élément, px CSS entiers, relue à l'image suivante après chaque changement (aucune boucle de
 *  `ResizeObserver`) ; sans `ResizeObserver` (tests) : mesurée une fois. Rend la fonction d'arrêt. */
export function observeBox(el: Element, set: (b: Box) => void, round: (n: number) => number = Math.ceil): () => void {
  const read = (): void => {
    const r = el.getBoundingClientRect();
    set({ w: round(r.width), h: round(r.height) });
  };
  read();
  if (typeof ResizeObserver !== "function") return () => undefined;
  let frame = 0;
  const ro = new ResizeObserver(() => {
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(read);
  });
  ro.observe(el);
  return () => {
    cancelAnimationFrame(frame);
    ro.disconnect();
  };
}

/** Netteté (T9) : porte un texte de largeur fractionnaire (titre d'onglet, `#pages`) au pixel entier supérieur par une
 *  marge de fin (`pixelPad`), relue à chaque changement de sa taille (`observeBox`, largeur brute) : les icônes qui le
 *  suivent restent sur la grille de pixels. La marge ne change pas la boîte observée : aucune boucle. Rend l'arrêt. */
export function padToPixel(el: HTMLElement): () => void {
  return observeBox(
    el,
    (b) => {
      const pad = pixelPad(b.w);
      if (pad > 0) el.style.setProperty("margin-inline-end", `${pad}px`);
      else el.style.removeProperty("margin-inline-end");
    },
    (n) => n,
  );
}

export interface ChromeProps {
  readonly icon: string;
  readonly label: string;
  readonly mark: "data-island-grip" | "data-island-collapse";
  readonly expanded?: boolean;
  onPress?(): void;
  onDown?(e: PointerEvent): void;
  onKey?(e: KeyboardEvent): void;
  onDouble?(): void;
}

/** Espace seule (ni Ctrl, ni Cmd, ni Alt). */
const spaceKey = (e: KeyboardEvent): boolean => e.key === " " && !e.ctrlKey && !e.metaKey && !e.altKey;

/** Bouton de chrome d'îlot, hors profil (L2-8) : icône, libellé en `.rb-sr`, infobulle de L1. Frère du contenu de
 *  l'îlot, jamais dedans : il reste visible quand le contenu défile (L2-30 a). */
export function ChromeButton(props: ChromeProps): JSX.Element {
  const tip = createTip();
  const h = tipPointerHandlers(tip);
  const mark = { [props.mark]: "" };
  let el: HTMLButtonElement | undefined;
  return (
    <>
      <button
        ref={el}
        type="button"
        class="rb-island-chrome"
        {...mark}
        aria-label={props.label}
        aria-expanded={props.expanded}
        onClick={() => props.onPress?.()}
        onPointerEnter={h.onPointerEnter}
        onPointerLeave={h.onPointerLeave}
        onPointerDown={(e) => {
          h.onPointerDown(e);
          props.onDown?.(e);
        }}
        onPointerUp={h.onPointerUp}
        onPointerCancel={h.onPointerCancel}
        onKeyDown={(e) => {
          // OI61 D9 : comme les en-têtes de section d'`OptionsPanel` : le keydown d'Espace est arrêté ici, sinon la fenêtre le
          // prend pour le panoramique (`isPanKey`) et l'annule (`preventDefault`), et le bouton ne s'active pas.
          if (props.onPress !== undefined && spaceKey(e)) {
            e.preventDefault();
            e.stopPropagation();
            return;
          }
          props.onKey?.(e);
        }}
        onKeyUp={(e) => {
          // Espace agit au relâcher, comme un bouton natif ; pas de `click` natif en plus.
          if (props.onPress === undefined || !spaceKey(e)) return;
          e.preventDefault();
          props.onPress();
        }}
        onDblClick={() => props.onDouble?.()}
        onFocus={() => tip.focus()}
        onBlur={() => tip.blur(document.hasFocus())}
      >
        <Icon name={props.icon} />
        <span class="rb-sr">{props.label}</span>
      </button>
      <TipBubble tip={tip} label={props.label} anchor={() => el!} />
    </>
  );
}

/** OT35 (§ 6) : appui long qui montre la poignée, ms ; glisser qui l'annule, px. */
const GRIP_HOLD_MS = 500;
const GRIP_SLOP_PX = 10;
/** Contenus où un appui long a déjà un sens (trier une page, un calque, tenir un curseur). */
const GRIP_BUSY = ".rb-pages-list, .rb-layers-list, .rb-side-grip, input, textarea, [data-island-grip], .rb-color-pop, [data-menu-list]";
/** OT35 (§ 6) : seule la barre d'outils montre sa poignée en permanence. Les autres : au survol et au focus (`rb.css`), et ici
 *  à l'appui long au doigt ou au stylet, jusqu'au prochain appui hors de l'îlot. Le relâcher de cet appui n'active rien. */
export function createGripReveal(el: () => HTMLElement | undefined) {
  const [shown, setShown] = createSignal(false);
  let timer: ReturnType<typeof setTimeout> | undefined;
  let from: { readonly x: number; readonly y: number } | null = null;
  let held = false;
  const stop = (): void => {
    clearTimeout(timer);
    from = null;
  };
  const outside = (e: Event): void => {
    if (shown() && !(e.target instanceof Node && el()?.contains(e.target) === true)) setShown(false);
  };
  const swallow = (e: MouseEvent): void => {
    if (!held || e.detail === 0 || !(e.target instanceof Node) || el()?.contains(e.target) !== true) return;
    held = false;
    e.preventDefault();
    e.stopPropagation();
  };
  onMount(() => {
    document.addEventListener("pointerdown", outside, true);
    document.addEventListener("click", swallow, true);
    onCleanup(() => {
      stop();
      document.removeEventListener("pointerdown", outside, true);
      document.removeEventListener("click", swallow, true);
    });
  });
  return {
    shown,
    handlers: {
      onPointerDown: (e: PointerEvent): void => {
        stop();
        held = false;
        if (e.pointerType === "mouse" || shown() || (e.target instanceof Element && e.target.closest(GRIP_BUSY) !== null)) return;
        from = { x: e.clientX, y: e.clientY };
        timer = setTimeout(() => {
          held = true;
          setShown(true);
        }, GRIP_HOLD_MS);
      },
      onPointerMove: (e: PointerEvent): void => {
        if (from !== null && Math.hypot(e.clientX - from.x, e.clientY - from.y) > GRIP_SLOP_PX) stop();
      },
      onPointerUp: stop,
      onPointerCancel: stop,
    },
  };
}

export interface IslandProps {
  readonly bar: Bar;
  readonly anchor: Anchor;
  /** L2-8 : barre `floating` de rôle `tools` ou `pages` (`MOVABLE_ROLES`) : poignée, Replier, clavier, appareil. */
  readonly movable: boolean;
  readonly profileId: string;
  readonly store?: IslandStore;
  /** Case des îlots (la case de la scène), px entiers. */
  readonly area: Accessor<Box>;
  readonly corners: Accessor<Corners>;
  /** OT85 : coins de la voie latérale, pour une barre lâchée au bord gauche ou droit : elle s'y range comme une barre posée « À
   *  gauche » ou « À droite » dans le profil, sans couvrir les barres des coins. Absent : elle reste où elle est lâchée. */
  readonly sideCorners?: Accessor<Corners>;
  /** L2-16 : voie imposée par le panneau des profils ouvert ; null sinon. */
  readonly sheet: Accessor<Lane | null>;
  /** OT74 : taille réglée ; null ou absente : celle du profil (`data-size`). */
  readonly sized?: Accessor<BarSize | null>;
  /** Change quand le contenu de l'îlot peut changer de largeur (pages, outil) : remesure. */
  readonly watch?: Accessor<unknown>;
  onPlaced?(p: Placed | null): void;
  /** OG30 : confie l'îlot à l'observateur de taille du calque (`IslandLayer`) ; rend l'arrêt. */
  track?(el: Element): () => void;
  readonly children: (collapsed: Accessor<boolean>, expand: () => void, side: Accessor<boolean>) => JSX.Element;
  /** OI61 DA-1 : îlot de coin : origine de son groupe, px de la case ; déplacé, il est posé en px de la case moins elle. */
  readonly origin?: Accessor<Point>;
  /** OI61 D13 : id de l'outil actif ; le bouton de réouverture prend son icône si la barre le contient. */
  readonly active?: Accessor<string | null>;
  /** OI61 D9 : Entrée ou Échap sur la poignée : fin du déplacement, focus rendu à la scène ; absent : la poignée le rend. */
  onDone?(): void;
}

/** OI61 D14 : boutons visibles d'une barre (séparateurs et éléments cachés exclus). */
const shownItems = (bar: Bar): ToolItem[] => bar.groups.flatMap((g) => g.items).filter((i) => i.kind !== "separator" && i.hidden !== true);
/** OI61 D12 (3) : seules les barres de boutons changent d'orientation (ni Pages, ni le menu). */
const reorientable = (bar: Bar): boolean => bar.role !== "pages" && bar.role !== "menu";
/** OT74 : mesures d'une barre réglée, lues par `rb.css` (`[data-bar-px]`). `plain` (OT85) : aucune taille choisie : seuls les
 *  boutons suivent, l'icône garde ses 24 px et le texte sa taille (charte). */
const barVars = (px: number, plain: boolean): Readonly<Record<string, string>> => {
  const m = plain ? { ...barMetrics(BUTTON_PX.m), btn: px } : barMetrics(px);
  return { "--rb-bar-btn": `${m.btn}px`, "--rb-bar-icon": `${m.icon}px`, "--rb-bar-gap": `${m.gap}px`, "--rb-bar-scale": String(m.scale) };
};
/** OT74 : rangée de contexte `ctx` d'une barre réglée à `px` : la taille choisie si elle tient dans l'épaisseur gardée devant la
 *  page (`max`, `contextRowPx`), sinon la plus grande qui y tient, 44 px au moins (la rangée du texte). */
function fitContext(ctx: HTMLElement, px: number | null, max: number, column: boolean, plain: boolean): void {
  if (px === null) {
    for (const k of Object.keys(barVars(TOOLBAR_PX.min, plain))) ctx.style.removeProperty(k);
    return;
  }
  for (let btn = px; ; btn -= TOOLBAR_PX.step) {
    for (const [k, v] of Object.entries(barVars(btn, plain))) ctx.style.setProperty(k, v);
    const r = ctx.getBoundingClientRect();
    if ((column ? r.width : r.height) <= max + 1 || btn - TOOLBAR_PX.step < TOOLBAR_PX.min) return;
  }
}
/** OT74 : taille réglée d'une barre (px par bouton) et ses éléments montrés, qui en font les rangées. */
export interface BarSize {
  readonly px: number;
  readonly items: readonly ToolItem[];
  /** OT85 : taille des boutons du profil, pas une taille choisie au curseur. */
  readonly plain?: boolean;
  /** OT85 : largeur du panneau d'options ouvert, qu'une barre verticale et sa rangée laissent toujours libre. */
  readonly panel?: number;
}
const cellOf = (i: ToolItem) => (i.kind === "separator" ? "separator" : i.kind === "dropzone" || i.action === "page-number" ? "wide" : "button");
const cellsOf = (items: readonly ToolItem[]): BarCell[] => withNavTogether(items).map((i) => (i instanceof Array ? i.map(cellOf) : cellOf(i)));
/** OT74 (25/12) : ce qu'une barre réglée laisse à la page : un quart de la hauteur ; un cinquième de la largeur, 200 px au
 *  moins (la page ne se réduit pas sous 192 px de large, `MIN_ZOOM`). */
const PAGE_H = 0.25;
const PAGE_W = 0.2;
const PAGE_W_MIN = 200;
/** Écarts de 12 px autour de la page ; à côté d'une barre verticale, le panneau d'options replié et la barre des
 *  pages (repliée au moins : le même). */
const PAGE_GAPS = 24;
const FOLDED = 64;
const NO_ORIGIN: Point = Object.freeze({ x: 0, y: 0 });

export function Island(props: IslandProps): JSX.Element {
  const [natural, setNatural] = createSignal<Box>(ZERO, { equals: sameBox });
  /** OG19 (H0) : largeur de l'îlot compacté (`data-compact`), mesurée avec la naturelle ; îlot mobile centré seulement. */
  const [compactSize, setCompactSize] = createSignal<Box>(ZERO, { equals: sameBox });
  /** OI61 D11, D12 bis, D16 : hauteur montrée, `max-inline-size` appliquée : une barre bridée sous sa largeur naturelle
   *  passe sur plusieurs rangées, plus haute que sa hauteur naturelle (lue sur une rangée). */
  const [shownH, setShownH] = createSignal(0);
  /** OI60 × OI61 (S5) : débord de la poignée de largeur (`.rb-side-grip`) hors de l'îlot latéral, px ; compté dans le
   *  rectangle posé (`onPlaced`) : le panneau d'options et l'îlot latéral voisin se posent après elle, jamais dessus. */
  const [spill, setSpill] = createSignal(0);
  const compactable = props.movable && isCentered(props.anchor);
  /** OI61 DA-1 : îlot de coin (ni centré ni latéral) : posé par son groupe tant qu'il n'est ni déplacé ni glissé. */
  const cornerAnchor = !isCentered(props.anchor) && !isSide(props.anchor);
  /** OI61 D14 : moins de 3 boutons visibles : ni chevron ni repli ; les barres d'outils et Pages gardent le leur (L2-8). */
  const chevron = props.movable && (MOVABLE_ROLES.has(props.bar.role) || (props.bar.role !== "menu" && shownItems(props.bar).length >= 3));
  const reorients = props.movable && reorientable(props.bar);
  /** Le panneau des profils ne repousse que l'îlot d'outils (L2-16) ; les autres îlots mobiles restent où ils sont. */
  const sheetLane_ = (): Lane | null => {
    const lane = props.bar.role === "tools" ? props.sheet() : null;
    const want = props.sized?.() ?? null;
    if (lane === null || want === null) return lane;
    // OT74 : trop petite pour la taille réglée : la barre garde sa place et sa taille sous le panneau (H13).
    const down = Math.max(0, props.area().h - EDGE - footOf(props.corners()) - lane.y);
    const room = vertical() ? { along: down, across: lane.maxWidth, vertical: true } : { along: lane.maxWidth, across: down };
    return fitBarPx(want.px, cellsOf(want.items), room) === want.px ? lane : null;
  };
  const footOf = (c: Corners = corners()): number => ((c.foot ?? 0) > 0 ? (c.foot ?? 0) + GAP : 0);
  let el: HTMLDivElement | undefined;
  /** OT35 (§ 6) : la barre d'outils garde sa poignée ; les autres la montrent à la demande. */
  const grip = props.movable && props.bar.role !== "tools" ? createGripReveal(() => el) : null;
  /** OI61 DA-2 : le seul geste (glisser, clavier, repli, écriture, aimantation, orientation) ; appareil lu une fois. */
  const motion = createIslandMotion({
    ...(props.movable && props.store !== undefined ? { store: props.store } : {}),
    profileId: props.profileId,
    id: props.bar.id,
    start: { collapsed: props.bar.collapsed, orient: isSide(props.anchor) ? "v" : "h" },
    shown: () => shown(),
    place: (p) => placeIsland(props.anchor, size(), props.area(), p, props.corners()),
    area: props.area,
    size: () => size(),
    locked: () => !props.movable || sheetLane_() !== null,
    reorients,
    remeasure: () => measure(),
    onDone: () => {
      if (props.onDone !== undefined) props.onDone();
      else el?.querySelector<HTMLElement>("[data-island-grip]")?.blur();
    },
  });
  /** OT85 : bord où la barre est rangée ; ni pendant un glisser, ni dans la voie du panneau des profils. */
  const side = (): "start" | "end" | null => (props.sideCorners === undefined || motion.at() === null || motion.drag() !== null || sheetLane_() !== null ? null : motion.side());
  const corners = (): Corners => (side() === null ? props.corners() : props.sideCorners!());
  /** Voie latérale, ou barre de boutons rangée à la verticale. */
  const vertical = (): boolean => isSide(props.anchor) || (reorients && motion.orient() === "v");
  /** OT74 : longueur offerte à la rangée de contexte d'une barre réglée ; en colonne à côté d'une barre à sa place, elle reste
   *  entre la rangée du haut et celle du bas. */
  const rowLength = (): number => {
    const { w, h } = props.area();
    if (!vertical()) return w - 2 * EDGE;
    const band = corners().band;
    return h - 2 * EDGE - (side() === null && (motion.at() !== null || motion.drag() !== null) ? 0 : (band > 0 ? band + GAP : 0) + footOf());
  };
  /** OT74 : taille montrée de la barre réglée ; seule source pour ses mesures, sa place et celle de la page (`data-bar-row`). */
  const px = createMemo((): number | null => {
    const want = props.sized?.() ?? null;
    const area = props.area();
    if (want === null || area.w === 0 || area.h === 0 || sheetLane_() !== null) return want?.px ?? null;
    const c = corners();
    const band = c.band > 0 ? c.band + GAP : 0;
    const aside = Math.max(FOLDED, c.aside ?? 0);
    // OT85 : la page et le panneau replié, ou le panneau ouvert, qui passe devant la page : la plus large des deux places.
    const kept = Math.max(Math.max(PAGE_W_MIN, area.w * PAGE_W) + PAGE_GAPS + FOLDED, (want.panel ?? 0) + 2 * GAP);
    const room = vertical()
      ? { along: area.h - 2 * EDGE - band - footOf(), across: area.w - 2 * EDGE - aside - kept, row: rowLength(), vertical: true }
      : { along: area.w - 2 * EDGE, across: area.h * (1 - PAGE_H) - 2 * EDGE - 2 * band - PAGE_GAPS, row: rowLength() };
    return fitBarPx(want.px, cellsOf(want.items), room);
  });
  const plain = (): boolean => props.sized?.()?.plain === true;
  /** OT74 : épaisseur gardée pour la rangée de contexte de la barre réglée ; null sans réglage. */
  const rowPx = createMemo((): number | null => (px() === null ? null : contextRowPx(px()!, rowLength())));
  const at = motion.at;
  const drag = motion.drag;
  /** OI96 : côté figé pendant un glisser de la poignée de largeur (sinon le centre de l'îlot passe le milieu et la poignée
   *  saute de bord sous le doigt) ; null hors glisser. */
  const [pinned, setPinned] = createSignal<boolean | null>(null);
  /** D13, OI96 : îlot déplacé plus près du bord droit (son centre dans la moitié droite), ou ancré à droite tant qu'il
   *  n'est pas déplacé : son bord intérieur est à gauche (chevron, poignée de largeur, bord droit gardé). */
  const endSide = (): boolean => {
    const pin = pinned();
    if (pin !== null) return pin;
    const p = pos();
    const a = props.area();
    if (p === null || a.w === 0 || (at() === null && drag() === null)) return props.anchor === "side-end";
    return p.x + size().w / 2 > a.w / 2;
  };
  const collapsed = (): boolean => chevron && motion.collapsed();
  /** Posé par `left` / `top` : centré ou latéral ; îlot de coin seulement déplacé ou glissé (DA-1). */
  const positioned = (): boolean => !cornerAnchor || (props.movable && (at() !== null || drag() !== null));
  /** Décalage du repère de pose : l'origine du groupe pour un îlot de coin (DA-1), rien sinon. */
  const off = (): Point => (cornerAnchor ? (props.origin?.() ?? NO_ORIGIN) : NO_ORIGIN);

  /** OG19 (H0) : compacté selon la fenêtre, déplacé ou glissé compris (sinon un cran de flèche lui rendrait sa largeur
   *  naturelle par-dessus les panneaux) ; jamais dans la voie du panneau des profils, qui passe à la ligne. */
  const compact = createMemo((): boolean => {
    // OT74 (25/12) : une taille choisie gagne sur le resserrement d'OT35 (petits écrans) et d'OT37 (960 px) : plusieurs rangées.
    if (!compactable || sheetLane_() !== null || px() !== null) return false;
    const area = props.area();
    return area.w > 0 && compactOf(props.anchor, natural(), compactSize(), area, props.corners());
  });
  /** Taille de l'îlot tel qu'il est montré : largeur naturelle (la voie en dépend, jamais de ce qu'on lui laisse),
   *  hauteur réelle si l'îlot bridé passe sur plusieurs rangées (bornes, aimantation, îlots posés dessous). */
  const size = (): Box => {
    const s = compact() ? compactSize() : natural();
    return shownH() > s.h ? { w: s.w, h: shownH() } : s;
  };

  /** Position et largeur maximale, px entiers ; null : îlot de coin, posé par la règle CSS de son groupe. */
  const pos = createMemo((): (Lane & { readonly wrap: boolean }) | null => {
    if (!positioned()) return null;
    const area = props.area();
    /** T11 : case pas encore mesurée (ou cachée) : rien de placé, aucun geste. */
    if (area.w === 0 || area.h === 0) return null;
    const s = size();
    const c = corners();
    const lane = props.movable ? sheetLane_() : null;
    if (lane !== null) {
      // OI61 D12 bis, D16 : une barre verticale dans la voie du panneau reste bornée par la rangée du bas (sinon elle
      // la recouvre) ; les colonnes qui ne tiennent pas se rangent.
      return { ...lane, wrap: true, ...(vertical() ? { maxHeight: Math.max(0, Math.floor(area.h - EDGE - ((c.foot ?? 0) > 0 ? (c.foot ?? 0) + GAP : 0) - lane.y)) } : {}) };
    }
    const full = Math.max(0, area.w - 2 * EDGE);
    /** Voie latérale, ou barre rangée à la verticale : l'îlot déplacé garde une hauteur bornée à la case sous lui. */
    const tall = (p: Point): { readonly maxHeight?: number } => (vertical() ? { maxHeight: Math.max(0, area.h - EDGE - p.y) } : {});
    const d = drag();
    if (d !== null) return { ...d, ...tall(d), maxWidth: full, wrap: false };
    const a = at();
    const edge = side();
    if (a !== null && edge !== null) {
      // Hauteur entière de la voie : la barre remonte avant de passer sur une colonne de plus.
      const l = laneOf(`side-${edge}`, s, area, c);
      return { ...l, y: Math.max(l.y, Math.min(Math.round(a.y), l.y + (l.maxHeight ?? 0) - s.h)), wrap: false };
    }
    if (a !== null) {
      const p = placeIsland(props.anchor, s, area, a, c);
      return { ...p, ...tall(p), maxWidth: full, wrap: false };
    }
    return { ...laneOf(props.anchor, s, area, c), wrap: false };
  });

  /** Largeur naturelle, `max-inline-size` levée le temps de la lecture : la voie dépend de ce que l'îlot demande,
   *  jamais de ce qu'on lui laisse (sinon la voie et la largeur se répondent). */
  const measure = (): void => {
    if (el === undefined) return;
    const me = el.getBoundingClientRect();
    const seen = Math.ceil(me.height);
    const handle = el.querySelector(".rb-side-grip")?.getBoundingClientRect();
    setSpill(handle === undefined || handle.width <= 0 ? 0 : Math.ceil(Math.max(0, handle.right - me.right, me.left - handle.left)));
    const prev = el.style.getPropertyValue("max-inline-size");
    const was = el.getAttribute("data-compact");
    el.style.setProperty("max-inline-size", "none");
    const read = (on: boolean): Box => {
      if (on) el!.setAttribute("data-compact", "1");
      else el!.removeAttribute("data-compact");
      const r = el!.getBoundingClientRect();
      return { w: Math.ceil(r.width), h: Math.ceil(r.height) };
    };
    // OG19 (H0) : les deux largeurs, naturelle et compacte, lues dans la même tâche ; l'attribut est rendu tel quel.
    const n = read(false);
    const c = compactable ? read(true) : n;
    if (was === null) el.removeAttribute("data-compact");
    else el.setAttribute("data-compact", was);
    if (prev === "") el.style.removeProperty("max-inline-size");
    else el.style.setProperty("max-inline-size", prev);
    setNatural(n);
    setCompactSize(c);
    setShownH(seen);
  };
  /** L2-13 : îlot contextuel centré sous la barre, borné à la case, px entiers (`placeTip`) ; coordonnées relatives à
   *  l'îlot, son bloc conteneur. */
  const [ctxRect, setCtxRect] = createSignal<Rect | null>(null, { equals: (a, b) => a === b || (a !== null && b !== null && a.x === b.x && a.y === b.y && a.w === b.w && a.h === b.h) });
  const placeContext = (): void => {
    const p = pos();
    const ctx = el?.querySelector<HTMLElement>("[data-island-context]");
    if (ctx) ctx.style.visibility = ""; // OT37 : jamais masquée d'une place à l'autre
    if (el === undefined || p === null) return;
    if (ctx === null || ctx === undefined) {
      setCtxRect(null);
      return;
    }
    const me = el.getBoundingClientRect();
    // OT35 : à côté du panneau des profils, la rangée reste dans la voie de l'îlot (sinon ses boutons passent sous le panneau).
    const area = p.wrap ? { ...props.area(), w: p.x + p.maxWidth } : props.area();
    const obstacles: Rect[] = [];
    for (const o of el.parentElement?.querySelectorAll<HTMLElement>('.rb-island[data-anchor^="side-"]') ?? []) {
      if (o === el) continue;
      const b = o.getBoundingClientRect();
      if (b.width > 0 && b.height > 0) obstacles.push({ x: b.left - me.left, y: b.top - me.top, w: b.width, h: b.height });
    }
    // OG73 : la rangée passe à la ligne plutôt que de sortir de la case : largeur permise = case moins les barres latérales (à gauche de l'îlot) et les écarts.
    const barres = obstacles.reduce((m, o) => (o.x + o.w / 2 + p.x < area.w / 2 ? Math.max(m, o.x + o.w + p.x) : m), 0);
    // OT35 : barre verticale, rangée à côté d'elle : seulement la place libre de ce côté, sinon ses boutons sortiraient de la case.
    const beside = reorients && motion.orient() === "v";
    const toRight = p.x + me.width / 2 < area.w / 2;
    // OT85 : elle s'ouvre vers l'intérieur, après les îlots latéraux du même bord (la barre des pages) ; ceux de l'autre bord ne comptent pas.
    const near = obstacles.filter((o) => (o.x + o.w / 2 + p.x < area.w / 2) === toRight);
    const inner = near.reduce((m, o) => (toRight ? Math.max(m, o.x + o.w) : Math.min(m, o.x)), toRight ? me.width : 0);
    const room = !beside ? area.w - barres - 2 * GAP : toRight ? area.w - p.x - inner - GAP - EDGE : p.x + inner - barres - GAP - EDGE;
    ctx.style.maxInlineSize = `${Math.max(0, Math.floor(room))}px`;
    if (beside && px() !== null) ctx.style.maxBlockSize = `${Math.floor(rowLength())}px`;
    else ctx.style.removeProperty("max-block-size");
    fitContext(ctx, px(), rowPx() ?? 0, beside, plain());
    const r = ctx.getBoundingClientRect();
    const t = placeTip({ left: p.x, top: p.y, right: p.x + me.width, bottom: p.y + me.height }, { width: r.width, height: r.height }, { width: area.w, height: area.h }, GAP);
    // OT35 (S4) : îlot dans la moitié basse, la rangée s'ouvre vers le haut ; dessous, elle couvrirait les barres du bas.
    const at = beside
      ? besideBar(p, { w: me.width, h: me.height }, { w: r.width, h: r.height }, area)
      : { x: t.left - p.x, y: p.y > area.h / 2 ? Math.max(-p.y, -GAP - Math.ceil(r.height)) : t.top - p.y };
    const row = { top: at.y, height: r.height };
    // Vers la gauche : la même règle, en miroir.
    const mirror = (): number => -beyondObstacles(-at.x - r.width, row, near.map((o) => ({ ...o, x: -o.x - o.w })), GAP) - r.width;
    const l = Math.round(!beside ? beyondObstacles(at.x, row, obstacles, GAP) : toRight ? beyondObstacles(at.x, row, near, GAP) : mirror());
    ctx.style.left = `${l}px`;
    ctx.style.top = `${Math.round(at.y)}px`;
    // OT37 : barre serrée à côté du panneau des profils, sans place au-dessus ni dessous : la rangée couvrirait les outils ; masquée tant qu'il est ouvert.
    const covers = p.wrap && !beside && at.y < me.height && at.y + r.height > 0;
    if (covers) {
      const focused = ctx.contains(document.activeElement);
      ctx.style.visibility = "hidden";
      // OT74 (reste d'OT37) : la rangée tenait le focus du clavier : il passe au premier outil de la barre, au lieu de se perdre.
      if (focused) el.querySelector<HTMLElement>(":scope > .rb-bar button:not(:disabled)")?.focus();
      setCtxRect(null);
      return;
    }
    // Rectangle de la rangée dans le repère de la case, pour que le panneau d'options passe dessous.
    setCtxRect({ x: Math.round(p.x + l), y: Math.round(p.y + at.y), w: Math.ceil(r.width), h: Math.ceil(r.height) });
  };

  onMount(() => {
    measure();
    if (el !== undefined && props.track !== undefined) onCleanup(props.track(el));
    // OI96 : largeur posée par la poignée de largeur (ou la taille des miniatures) : mesure dans la même tâche ; îlot
    // latéral déplacé à droite : il garde son bord droit, la poignée sur son bord intérieur reste sous le pointeur. Seul
    // ce geste décale la place gardée (jamais une mesure ordinaire : chargement, colonnes, repli) ; écrite au lâcher.
    let unsaved = false;
    const resized = (): void => {
      const end = isSide(props.anchor) && endSide() && at() !== null;
      const before = natural().w;
      measure();
      const dx = before - natural().w;
      if (!end || before <= 0 || dx === 0) return;
      motion.shift(dx, pinned() === null);
      unsaved = pinned() !== null;
    };
    let pointer: number | null = null;
    const grab = (e: PointerEvent): void => {
      if (pinned() !== null || !(e.target instanceof Element) || e.target.closest(".rb-side-grip") === null || (e.button ?? 0) > 0) return;
      pointer = e.pointerId;
      setPinned(endSide());
    };
    const drop = (e: PointerEvent): void => {
      if (pinned() === null || e.pointerId !== pointer) return;
      pointer = null;
      setPinned(null);
      if (unsaved) motion.save();
      unsaved = false;
    };
    el?.addEventListener(ISLAND_REMEASURE, resized);
    el?.addEventListener("pointerdown", grab, true);
    el?.addEventListener("pointerup", drop);
    el?.addEventListener("pointercancel", drop);
    onCleanup(() => {
      el?.removeEventListener(ISLAND_REMEASURE, resized);
      el?.removeEventListener("pointerdown", grab, true);
      el?.removeEventListener("pointerup", drop);
      el?.removeEventListener("pointercancel", drop);
    });
    let frame = 0;
    const later = (): void => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        measure();
        placeContext();
        // OT85 : la rangée peut naître après l'îlot (taille choisie en direct, barre passée d'un bord à l'autre).
        const ctx = el?.querySelector("[data-island-context]");
        if (ctx && !watched.has(ctx)) {
          watched.add(ctx);
          ro?.observe(ctx);
        }
        // T22 : la rangée contextuelle suit aussi les barres latérales (dépliées, repliées, déplacées).
        for (const o of el?.parentElement?.querySelectorAll<HTMLElement>('.rb-island[data-anchor^="side-"]') ?? []) {
          if (o !== el && !watched.has(o)) {
            watched.add(o);
            ro?.observe(o);
          }
        }
      });
    };
    const watched = new WeakSet<Element>();
    let ro: ResizeObserver | null = null;
    if (typeof ResizeObserver === "function" && el !== undefined) {
      ro = new ResizeObserver(later);
      ro.observe(el);
    }
    later();
    onCleanup(() => {
      cancelAnimationFrame(frame);
      ro?.disconnect();
      props.onPlaced?.(null);
    });
  });
  /** OI61 D12 bis : une barre verticale rangée en colonnes (flex en colonne qui retourne à la ligne) garde la largeur
   *  d'UNE colonne pour son îlot : les colonnes suivantes débordent et recouvrent l'îlot voisin. L'îlot prend donc la
   *  largeur de toutes ses colonnes (min-inline-size lu sur le débordement), relue quand le contenu ou la taille change. */
  onMount(() => {
    const bar = el?.querySelector<HTMLElement>(":scope > .rb-bar");
    if (el === undefined || bar === null || bar === undefined) return;
    const fit = (): void => {
      el!.style.removeProperty("min-inline-size");
      if (el!.getAttribute("data-orient") !== "v") return;
      const extra = bar.scrollWidth - bar.clientWidth;
      if (extra > 0) el!.style.setProperty("min-inline-size", `${Math.ceil(el!.getBoundingClientRect().width + extra)}px`);
    };
    fit();
    if (typeof ResizeObserver !== "function") return;
    let frame = 0;
    const later = (): void => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(fit);
    };
    const ro = new ResizeObserver(later);
    ro.observe(el);
    ro.observe(bar);
    const mo = typeof MutationObserver === "function" ? new MutationObserver(later) : null;
    mo?.observe(bar, { childList: true, subtree: true, attributes: true, attributeFilter: ["hidden", "data-size", "class"] });
    mo?.observe(el, { attributes: true, attributeFilter: ["data-orient"] });
    onCleanup(() => {
      cancelAnimationFrame(frame);
      ro.disconnect();
      mo?.disconnect();
    });
  });
  let remeasure = 0;
  /** OI61 D11, D16 : largeur laissée à l'îlot ; changée, il peut passer sur plus ou moins de rangées. */
  const room = createMemo(() => pos()?.maxWidth ?? null);
  createEffect(
    on(
      () => [props.watch?.(), collapsed(), room(), px()],
      () => {
        cancelAnimationFrame(remeasure);
        remeasure = requestAnimationFrame(() => {
          measure();
          placeContext(); // OT74 : l'outil change la rangée, donc la taille qui y tient
        });
      },
      { defer: true },
    ),
  );
  onCleanup(() => cancelAnimationFrame(remeasure));
  createEffect(() => {
    const p = pos();
    if (p === null) return;
    queueMicrotask(placeContext);
    // OI96 : poignée de largeur à gauche (îlot à droite) : son débord est à gauche de l'îlot.
    props.onPlaced?.({ x: p.x - (endSide() ? spill() : 0), y: p.y, w: Math.min(size().w, p.maxWidth) + spill(), h: size().h, moved: at() !== null || drag() !== null, ...(ctxRect() !== null ? { ctx: ctxRect() } : {}), ...(rowPx() !== null ? { row: rowPx()! } : {}), ...(side() !== null ? { side: side()! } : {}) });
  });

  /** Position affichée, px de la case ; îlot de coin dans son groupe : origine du groupe plus son décalage dans le
   *  groupe (rien n'est remonté pendant le geste, DA-1). */
  const shown = (): Point | null => {
    const p = pos();
    if (p !== null) return { x: p.x, y: p.y };
    const area = props.area();
    if (!cornerAnchor || area.w === 0 || area.h === 0) return null;
    const o = props.origin?.() ?? NO_ORIGIN;
    const group = el?.closest(".rb-corner");
    if (el === undefined || group === null || group === undefined) return o;
    const me = el.getBoundingClientRect();
    const g = group.getBoundingClientRect();
    return { x: Math.round(o.x + me.left - g.left), y: Math.round(o.y + me.top - g.top) };
  };
  /** D13 : chevron vers le haut (horizontal), vers le bord le plus proche (vertical). */
  const chevronIcon = (): string => {
    if (motion.orient() === "h") return "collapse";
    return endSide() ? "chevron-right" : "chevron-left";
  };
  /** D13 : réouverture à l'icône de l'outil actif s'il est dans la barre, sinon du premier élément visible. */
  const reopenIcon = (): string => {
    const items = shownItems(props.bar);
    const id = props.active?.() ?? null;
    const item = items.find((i) => i.id === id) ?? items[0];
    return (item === undefined ? null : iconFor(item)) ?? "down";
  };

  const barStyle = (): JSX.CSSProperties => (px() === null ? {} : barVars(px()!, plain()));

  return (
    <div
      ref={el}
      class="rb-island"
      data-island={props.bar.id}
      data-anchor={startOf(props.bar).anchor}
      data-side={isSide(props.anchor) ? (endSide() ? "end" : "start") : undefined}
      data-orient={reorients ? motion.orient() : undefined}
      data-moved={at() !== null || drag() !== null ? "1" : undefined}
      data-front={motion.front() ? "1" : undefined}
      data-grip-up={(pos() === null ? props.anchor.startsWith("bottom") : pos()!.y > props.area().h / 2) ? "" : undefined}
      data-grip={grip === null ? "always" : grip.shown() ? "1" : undefined}
      {...(grip?.handlers ?? {})}
      data-wrap={pos()?.wrap === true ? "1" : undefined}
      data-compact={compact() ? "1" : undefined}
      data-collapsed={collapsed() ? "1" : undefined}
      data-bar-px={px() ?? undefined}
      data-bar-row={rowPx() ?? undefined}
      style={{
        ...barStyle(),
        ...(pos() === null
          ? {}
          : {
              left: `${pos()!.x - off().x}px`,
              top: `${pos()!.y - off().y}px`,
              "max-inline-size": `${pos()!.maxWidth}px`,
              ...(pos()!.maxHeight !== undefined ? { "max-block-size": `${pos()!.maxHeight}px` } : {}),
            }),
      }}
    >
      <Show when={props.movable}>
        <ChromeButton
          icon={motion.orient() === "v" ? "grip-horizontal" : "grip"}
          label={gripLabel(props.anchor)}
          mark="data-island-grip"
          onDown={motion.onGripDown}
          onKey={motion.onGripKey}
          onDouble={motion.home}
        />
      </Show>
      {props.children(collapsed, motion.expand, () => props.sideCorners !== undefined && motion.side() !== null)}
      <Show when={chevron}>
        <ChromeButton
          icon={collapsed() ? reopenIcon() : chevronIcon()}
          label={collapsed() ? EXPAND_LABEL : COLLAPSE_LABEL}
          mark="data-island-collapse"
          expanded={!collapsed()}
          onPress={motion.toggle}
        />
      </Show>
    </div>
  );
}

export interface IslandLayerProps {
  /** Barres `floating` montrées au tableau (aucune en annotation). */
  readonly bars: Accessor<readonly Bar[]>;
  readonly render: (bar: Bar, collapsed: Accessor<boolean>, expand: () => void, side: Accessor<boolean>) => JSX.Element;
  /** Contenu de l'îlot des onglets (TabsBar). */
  readonly head: JSX.Element;
  /** `<p id="etat" role="status">`, après les onglets. */
  readonly status: JSX.Element;
  readonly profileId: Accessor<string>;
  readonly store?: IslandStore;
  readonly size: Accessor<ButtonSize>;
  /** OT74 : taille réglée d'une barre ; null : celle du profil. */
  readonly barSize?: (bar: Bar) => BarSize | null;
  /** L2-16 : panneau des profils ouvert. */
  readonly sheetOpen: Accessor<boolean>;
  readonly watch?: Accessor<unknown>;
  /** T22 : îlot posé dans la zone du calque (panneau d'options) : mêmes bornes que les îlots. OG11 × OG4 : reçoit le
   *  rectangle de l'îlot latéral de début (`side-start`, barre latérale ou outils, déplié ou replié) pour se poser à sa droite.
   *  OG41 (D20) : `islands()`, rectangles fenêtre de tous les îlots visibles du calque (lus à l'appel), obstacles de la barre d'objet. */
  readonly extra?: (sideStart: Accessor<Rect | null>, above: Accessor<readonly Rect[]>, islands: () => readonly Rect[], foot: Accessor<number>) => JSX.Element;
  /** T16 (design-l4) : haut libre des panneaux passagers, px de la case : 16 px sous la rangée des coins et sous l'îlot
   *  d'outils qu'elle place (sur la rangée ou descendu sur la voie suivante ; déplacé : non compté). */
  onTopFree?(y: number): void;
  /** OT35 (S4) : hauteur que la barre d'outils en bas prend avec sa rangée, px de la case ; 0 : elle n'y est pas. */
  onLow?(h: number): void;
  /** OI61 DA-3 : compteur de remise ; changé, les îlots sont recréés et relisent l'appareil (clé `[profileId, epoch]`). */
  readonly epoch?: Accessor<number>;
  /** OI61 D13 : id de l'outil actif, pour le bouton de réouverture des barres repliées. */
  readonly active?: Accessor<string | null>;
  /** OI61 D9 : Entrée ou Échap sur une poignée : focus rendu à la scène. */
  onDone?(): void;
}

/** Largeur du panneau des profils, lue dans `--rb-sheet-w` (rb.css) ; illisible : `SHEET_W`. */
function sheetWidth(): number {
  const v = Number.parseInt(getComputedStyle(document.documentElement).getPropertyValue("--rb-sheet-w"), 10);
  return Number.isFinite(v) && v > 0 ? v : SHEET_W;
}

const sameRect = (a: Rect, b: Rect): boolean => a.x === b.x && a.y === b.y && a.w === b.w && a.h === b.h;
/** OI61 D16 : mêmes coins, îlots de `above` compris (par valeurs). */
function sameCorners(a: Corners, b: Corners): boolean {
  const x = a.above ?? [];
  const y = b.above ?? [];
  return (
    a.start === b.start && a.end === b.end && a.band === b.band && a.foot === b.foot && a.beside === b.beside &&
    x.length === y.length && x.every((r, i) => sameRect(r, y[i]!))
  );
}

export function IslandLayer(props: IslandLayerProps): JSX.Element {
  let layer: HTMLDivElement | undefined;
  let topStart: HTMLDivElement | undefined;
  let menu: HTMLDivElement | undefined;
  let topEnd: HTMLDivElement | undefined;
  let bottomStart: HTMLDivElement | undefined;
  let head: HTMLDivElement | undefined;
  const [area, setArea] = createSignal<Box>(ZERO, { equals: sameBox });
  const [startBox, setStartBox] = createSignal<Box>(ZERO, { equals: sameBox });
  const [menuBox, setMenuBox] = createSignal<Box>(ZERO, { equals: sameBox });
  const [endBox, setEndBox] = createSignal<Box>(ZERO, { equals: sameBox });
  const [bottomBox, setBottomBox] = createSignal<Box>(ZERO, { equals: sameBox });
  /** T11 : `#etat` suit les onglets ; non vide, sa largeur compte dans la rangée du haut (vide : 0, rb.css). */
  const [statusBox, setStatusBox] = createSignal<Box>(ZERO, { equals: sameBox });
  const statusW = (): number => statusBox().w;
  const [tools, setTools] = createSignal<Placed | null>(null);
  /** OG11 × OG4 : îlots latéraux de début posés (par id de barre) ; le panneau d'options se pose à droite du plus à droite. */
  const [sidePlaced, setSidePlaced] = createSignal<Readonly<Record<string, Rect>>>({});
  const sideStart = createMemo((): Rect | null => {
    let best: Rect | null = null;
    for (const r of Object.values(sidePlaced())) if (r.w > 0 && r.h > 0 && (best === null || r.x + r.w > best.x + best.w)) best = r;
    return best;
  });
  /** Îlot d'outils posé et non déplacé : le panneau d'options passe dessous s'il le surplombe (comme la voie latérale). */
  const toolsAbove = createMemo((): readonly Rect[] => {
    const t = tools();
    return t === null || t.moved || t.y > area().h / 2 ? [] : withContextRow({ x: t.x, y: t.y, w: t.w, h: t.h }, t.ctx ?? null);
  });
  /** OG41 (D20) : rectangles posés, px de la fenêtre, de chaque îlot visible du calque (barres, onglets, panneau d'options,
   *  éditeur de lien, rangée contextuelle) ; lus à l'appel (la barre d'objet se replace à chaque état et caméra). */
  const islandRects = (): readonly Rect[] => (layer === undefined ? [] : visibleRects(layer, ".rb-island, [data-island-context]"));
  const placeSide = (id: string, p: Placed | null): void => {
    setSidePlaced((m) => {
      const { [id]: _old, ...rest } = m;
      // OT74 : barre à taille réglée : le panneau d'options se pose après la rangée ouverte à côté d'elle, jamais dessous.
      const beside = p?.row !== undefined && p.ctx && p.ctx.w > 0 && p.ctx.x >= p.x + p.w;
      const w = beside ? p.ctx!.x + p.ctx!.w - p.x : 0;
      return p === null ? rest : { ...rest, [id]: { x: p.x, y: p.y, w: Math.max(p.w, w), h: p.h } };
    });
  };
  /** Îlot posé par `left` / `top` dans le calque : centré, latéral ou mobile ; les autres vont dans leur groupe de coin.
   *  OI61 D3 : place de départ par `startOf` (une bande `left` va en `side-start`, jamais en coin). */
  const free = (b: Bar): boolean => {
    const a = startOf(b).anchor;
    return isCentered(a) || isSide(a) || MOVABLE_ROLES.has(b.role);
  };
  const byAnchor = (anchor: Anchor) => createMemo(() => props.bars().filter((b) => !free(b) && startOf(b).anchor === anchor));
  const starts = byAnchor("top-start");
  const ends = byAnchor("top-end");
  const bottoms = byAnchor("bottom-start");
  /** `design-l4:81` : les îlots latéraux viennent après les centrés dans le DOM, quel que soit l'ordre du profil. */
  const centered = createMemo(() => props.bars().filter((b) => free(b) && !isSide(startOf(b).anchor)));
  /** OI61 D16 : bandes converties (`dock` left / right) d'abord, puis l'ordre du profil (tri stable). */
  const band = (b: Bar): number => (b.dock === "left" || b.dock === "right" ? 0 : 1);
  const sides = createMemo(() => props.bars().filter((b) => isSide(startOf(b).anchor)).sort((a, b) => band(a) - band(b)));
  /** OI61 D16 : îlots latéraux posés (les deux côtés), par id de barre. */
  const [sideBoxes, setSideBoxes] = createSignal<Readonly<Record<string, Placed>>>({});
  const placeSideBox = (id: string, p: Placed | null): void => {
    setSideBoxes((m) => {
      const { [id]: _old, ...rest } = m;
      return p === null ? rest : { ...rest, [id]: p };
    });
  };
  /** OT85 : barre d'outils lâchée à un bord : les îlots latéraux de ce bord se posent à côté d'elle. */
  const [stuck, setStuck] = createSignal<{ readonly id: string; readonly side: "start" | "end"; readonly w: number } | null>(null, { equals: (a, b) => a?.id === b?.id && a?.side === b?.side && a?.w === b?.w });
  /** OI61 D16 : un îlot latéral non déplacé se pose à côté de ceux qui le précèdent sur le même côté, du bord vers
   *  l'intérieur ; un îlot déplacé ne compte plus. */
  const besideOf = (bar: Bar, anchor: Anchor): Accessor<number> =>
    createMemo(() => {
      const boxes = sideBoxes();
      const s = stuck();
      let sum = s !== null && s.id !== bar.id && anchor === `side-${s.side}` ? s.w + GAP : 0;
      for (const b of sides()) {
        if (b.id === bar.id) break;
        const p = boxes[b.id];
        // OI61 D16 : l'îlot d'outils posé dans la voie du panneau des profils occupe le côté début, quelle que soit sa bande.
        const at = b.role === "tools" && sheet() !== null ? "side-start" : startOf(b).anchor;
        if (at !== anchor || p === undefined || p.moved || p.w <= 0) continue;
        sum += p.w + GAP;
      }
      return sum;
    });
  /** OT74 : largeur des autres îlots latéraux non déplacés (la barre des pages, dépliée ou non), écart compris. */
  const asideOf = (bar: Bar): Accessor<number> =>
    createMemo(() => Object.entries(sideBoxes()).reduce((sum, [id, p]) => (id === bar.id || p.moved || p.w <= 0 ? sum : sum + p.w + GAP), 0));
  /** Abscisse de l'îlot des onglets : après les îlots du menu et leur écart. */
  const startX = (): number => EDGE + menuBox().w + (menuBox().w > 0 ? GAP : 0);
  const topCorners = createMemo((): Corners => ({
    start: startX() - EDGE + TABS_MIN + (statusW() > 0 ? GAP + statusW() : 0),
    end: endBox().w,
    band: Math.max(startBox().h, endBox().h),
  }));
  const bottomCorners = createMemo((): Corners => ({ start: bottomBox().w, end: 0, band: bottomBox().h }));
  /** T16 : la voie latérale passe aussi sous l'îlot d'outils qui la surplombe (descendu sur la voie suivante, ou dans la
   *  place du panneau des profils), jamais sous la seule rangée des coins. */
  /** OT35 (S4) : hauteur prise en bas de la case, à gauche : l'îlot « Annuler et vue », et la barre d'outils en bas (sa rangée
   *  comprise) quand elle vient au-dessus de lui ; la voie latérale et le panneau d'options s'arrêtent au-dessus. */
  const foot = createMemo((): number => {
    const t = tools();
    const base = bottomBox().h;
    if (t === null || t.moved || t.y < area().h / 2 || t.x > EDGE + bottomBox().w) return base;
    return Math.max(base, area().h - EDGE - Math.min(t.y, t.ctx?.y ?? t.y));
  });
  const sideBase = createMemo((): Corners => ({ start: 0, end: 0, band: topCorners().band, foot: foot() }));
  const sideCornersOf = (bar: Bar, anchor: Anchor): Accessor<Corners> => {
    const beside = besideOf(bar, anchor);
    const aside = asideOf(bar);
    return createMemo(() => {
      const t = tools();
      return { ...sideCorners(sideBase(), bar.role, t === null ? null : { x: t.x, y: t.y, w: t.w, h: t.h }), beside: beside(), aside: aside() };
    });
  };
  /** OT85 : voie latérale de la barre d'outils lâchée à un bord : contre le bord, devant les îlots latéraux. */
  const stuckCornersOf = (bar: Bar): Accessor<Corners> => {
    const aside = asideOf(bar);
    return createMemo(() => ({ ...sideBase(), aside: aside() }));
  };
  /** OI61 D16 : îlots centrés posés, par id de barre. */
  const [centerBoxes, setCenterBoxes] = createSignal<Readonly<Record<string, Placed>>>({});
  const placeCenterBox = (id: string, p: Placed | null): void => {
    setCenterBoxes((m) => {
      const { [id]: _old, ...rest } = m;
      return p === null ? rest : { ...rest, [id]: p };
    });
  };
  /** OI61 D16 : au centre, un îlot non déplacé passe dans la voie suivante de ceux qui le précèdent (ordre du profil) sur
   *  la même ancre : sous eux en haut, au-dessus en bas (`nextLane`, par `Corners.above`), leur rangée contextuelle
   *  comprise ; un îlot déplacé ne compte plus. Égalité par valeurs : l'îlot placé ne se replace pas sur lui-même. */
  const centerCornersOf = (bar: Bar, anchor: Anchor): Accessor<Corners> =>
    createMemo(
      (): Corners => {
        const base = anchor.startsWith("top") ? topCorners() : bottomCorners();
        const boxes = centerBoxes();
        const above: Rect[] = [];
        for (const b of centered()) {
          if (b.id === bar.id) break;
          const p = boxes[b.id];
          if (startOf(b).anchor !== anchor || p === undefined || p.moved || p.w <= 0) continue;
          above.push(...withContextRow({ x: p.x, y: p.y, w: p.w, h: p.h }, p.ctx ?? null));
        }
        return above.length === 0 ? base : { ...base, above };
      },
      undefined,
      { equals: sameCorners },
    );
  /** OI61 DA-1 : origine de chaque groupe de coin, px de la case ; un îlot de coin déplacé y est posé moins elle. */
  const originOf = (anchor: Anchor): Accessor<Point> => {
    if (anchor === "top-end") return () => ({ x: area().w - EDGE - endBox().w, y: EDGE });
    if (anchor === "bottom-start") return () => ({ x: EDGE, y: area().h - EDGE - bottomBox().h });
    return () => ({ x: EDGE, y: EDGE });
  };
  const sheet = createMemo((): Lane | null => (props.sheetOpen() ? sheetLane(area(), sheetWidth(), topCorners().band, BUTTON_PX[props.size()]) : null));
  const topFree = createMemo(() => {
    const t = tools();
    const row = EDGE + topCorners().band;
    return (t === null || t.moved || t.y > area().h / 2 ? row : Math.max(row, t.y + t.h)) + EDGE;
  });
  createEffect(() => props.onTopFree?.(topFree()));
  /** OT35 (S4) : barre d'outils en bas (choix ou glisser jusqu'au quart du bas) : hauteur qu'elle prend avec sa rangée, écart
   *  compris ; 0 sinon (à mi-hauteur, les avis restent en bas). */
  const low = createMemo((): number => {
    const t = tools();
    return t === null || t.h <= 0 || t.y < area().h / 2 || t.y + t.h < area().h * 0.75 ? 0 : area().h - t.y + GAP + (t.row ?? BUTTON_PX[props.size()] + 8) + 12;
  });
  createEffect(() => props.onLow?.(low()));
  const tabsMax = createMemo(() => {
    const t = tools();
    return tabsWidth(area(), startX(), endBox().w, t === null || t.moved ? null : { x: t.x, y: t.y }, statusW());
  });
  /** OG30 : un seul observateur de taille pour les îlots qui réservent le haut de la page (`fitTop`) : îlots de barre hors
   *  voie latérale, et îlot des onglets. Une hauteur changée sans attribut prévient la session montrée (`ISLANDS_RESIZED`,
   *  `watchIslands`) ; une largeur seule ne réveille rien (`fitTop` ne lit que les hauteurs). */
  const heights = new WeakMap<Element, number>();
  const sizes =
    typeof ResizeObserver === "function"
      ? new ResizeObserver((entries) => {
          let changed = false;
          for (const e of entries) {
            if (heights.get(e.target) === e.contentRect.height) continue;
            heights.set(e.target, e.contentRect.height);
            changed = true;
          }
          if (changed) layer?.dispatchEvent(new Event(ISLANDS_RESIZED, { bubbles: true }));
        })
      : null;
  onCleanup(() => sizes?.disconnect());
  const track = (el: Element): (() => void) => {
    sizes?.observe(el);
    return () => sizes?.unobserve(el);
  };
  onMount(() => {
    const offs = [
      track(head!),
      observeBox(layer!, setArea, Math.floor),
      observeBox(topStart!, setStartBox),
      observeBox(menu!, setMenuBox),
      observeBox(topEnd!, setEndBox),
      observeBox(bottomStart!, setBottomBox),
    ];
    const status = topStart!.querySelector('[role="status"]');
    if (status !== null) offs.push(observeBox(status, setStatusBox));
    onCleanup(() => {
      for (const off of offs) off();
    });
  });
  /** T11 : les îlots sont recréés à chaque changement de profil (mêmes objets `bar` après « Enregistrer comme
   *  nouveau ») : position et repli relus sur l'appareil du nouveau profil, écrits sous sa clé. */
  const profile = createMemo(() => [props.profileId(), props.epoch?.() ?? 0] as const, undefined, { equals: (a, b) => a[0] === b[0] && a[1] === b[1] });
  const islands = (list: Accessor<readonly Bar[]>): JSX.Element => (
    <Show keyed when={profile()}>
      {([id]) => <For each={list()}>{(bar) => island(bar, id)}</For>}
    </Show>
  );
  const island = (bar: Bar, profileId: string): JSX.Element => {
    const { anchor } = startOf(bar);
    const side = isSide(anchor);
    const main = props.barSize !== undefined && untrack(() => props.bars().find((b) => b.role === "tools")?.id === bar.id);
    const stuckCorners = main ? stuckCornersOf(bar) : null;
    return (
      <Island
        bar={bar}
        anchor={anchor}
        movable
        profileId={profileId}
        {...(props.store !== undefined ? { store: props.store } : {})}
        area={area}
        corners={side ? sideCornersOf(bar, anchor) : isCentered(anchor) ? centerCornersOf(bar, anchor) : anchor.startsWith("top") ? topCorners : bottomCorners}
        {...(stuckCorners === null ? {} : { sideCorners: stuckCorners })}
        sheet={sheet}
        {...(props.barSize !== undefined ? { sized: () => props.barSize!(bar) } : {})}
        {...(free(bar) ? {} : { origin: originOf(anchor) })}
        {...(props.active !== undefined ? { active: props.active } : {})}
        {...(props.onDone !== undefined ? { onDone: () => props.onDone?.() } : {})}
        {...(side ? {} : { track })}
        {...(props.watch !== undefined ? { watch: props.watch } : {})}
        {...(bar.role === "tools" || side || isCentered(anchor)
          ? {
              onPlaced: (p: Placed | null) => {
                // Îlot d'outils latéral (bande convertie) : il ne surplombe rien, la rangée du haut ne le compte pas.
                const edge = p?.side;
                if (bar.role === "tools" && !side) setTools(edge === undefined ? p : null);
                if (edge !== undefined) setStuck({ id: bar.id, side: edge, w: p!.w });
                else if (untrack(stuck)?.id === bar.id) {
                  setStuck(null);
                  if (anchor !== "side-start") placeSide(bar.id, null);
                }
                if (isCentered(anchor)) placeCenterBox(bar.id, p);
                if (side) placeSideBox(bar.id, p);
                if (edge === "start" || (edge === undefined && anchor === "side-start")) placeSide(bar.id, p);
                else if (anchor === "side-start") placeSide(bar.id, null);
              },
            }
          : {})}
      >
        {(c, expand, edge) => props.render(bar, c, expand, edge)}
      </Island>
    );
  };
  return (
    <div ref={layer} class="rb-islands">
      {props.extra?.(sideStart, toolsAbove, islandRects, foot)}
      <div ref={topStart} class="rb-corner" data-corner="top-start">
        <div ref={menu} class="rb-corner-menu">
          {islands(starts)}
        </div>
        <div ref={head} class="rb-island rb-head" data-island="onglets" style={{ "max-inline-size": `${tabsMax()}px` }}>
          {props.head}
        </div>
        {props.status}
      </div>
      <div ref={topEnd} class="rb-corner" data-corner="top-end">
        {islands(ends)}
      </div>
      <div ref={bottomStart} class="rb-corner" data-corner="bottom-start">
        {islands(bottoms)}
      </div>
      {islands(centered)}
      {islands(sides)}
    </div>
  );
}
