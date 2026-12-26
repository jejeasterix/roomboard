/**
 * Barre d'objet (OG41, D18-D27, DA3) : petite pilule d'icônes collée à la sélection, posée par `placeObjectBar` dans le
 * conteneur des scènes (`.rb-stages`, comme le menu de case) : hors de `#stage`, ses appuis ne vont pas à
 * l'échantillonneur. La racine est ajoutée au conteneur à la main (patron `cell-menu.ts`) : le `Portal` de Solid 1.9
 * l'envelopperait dans un `div` et ne la créerait qu'après les effets du composant. Seuls les boutons utiles
 * (`objectActionShown`) ; « … » porte Premier plan, Arrière-plan, Exporter. Replacée à chaque état et caméra, taille
 * constante à l'écran ; cachée tant qu'un doigt (ou le pointeur) est enfoncé dans la scène, reposée au dernier levé ; la
 * liste « … » se ferme dès que la barre bouge ou qu'une action est jouée. OH65 : après un geste qui a déplacé la sélection,
 * la zone qu'elle occupait au premier appui (ce qu'elle vient de découvrir) reste à éviter jusqu'au geste suivant dans la
 * scène, jusqu'à une autre sélection, ou jusqu'au retour à sa place (Ctrl+Z). Toucher = action, appui long = infobulle seule
 * (D25 : à la différence des barres d'outils, où l'appui long n'annule pas le clic, `tooltip.ts`) ; pas de menu natif au
 * clic droit ni à l'appui long. Clavier : Maj+F10 ou Menu y met le focus (tabindex itinérant, un arrêt de Tab), ← → Début
 * Fin, Entrée ou Espace, ↓ ou Entrée ouvre « … » (↑ ↓ Début Fin Entrée), Échap ferme puis rend le focus à la scène ; un
 * bouton joué qui disparaît (Supprimer, Grouper) passe le focus au bouton de même rang, ou à la scène. Les touches du
 * moteur pressées dans la barre ne l'atteignent pas (`ENGINE_KEYS`, comme `MenuBar`) ; Ctrl ou Méta remontent.
 */
import { For, Show, createEffect, createMemo, createSignal, onCleanup, onMount, untrack, type Accessor, type JSX } from "solid-js";
import { ENGINE_KEYS } from "../app/table-picker";
import type { ToolbarHost } from "../app/toolbar-host";
import type { Bounds } from "../core/api";
import { worldToScreen, type Camera } from "../engine/camera";
import { objectMenuKey } from "../engine/input/keys";
import { keyOf } from "../key-of";
import { Icon, IconButton } from "./IconButton";
import { placeObjectBar, shift, type Box, type ObjectBarPlace, type Rect } from "./island-place";
import type { ToolbarView } from "./item-state";
import { MENU_STEP, placeMenu } from "./MenuBar";
import { OBJECT_ACTIONS, objectActionLook, objectActionShown, playObjectAction, type ObjectAction } from "./object-bar";
import { buttonShortcut } from "./shortcuts";
import { TIP_HOLD_MS } from "./tooltip";

export interface ObjectBarEngine {
  camera(): Camera;
  onCamera(cb: (c: Camera) => void): () => void;
  /** Px de la scène (`Engine.selectionKeepOut`, DA2). */
  selectionKeepOut(): readonly Rect[];
}
export type ObjectBarView = ToolbarView & { readonly selectionBounds?: Bounds | null };
export interface ObjectBarProps {
  readonly view: Accessor<ObjectBarView>;
  readonly host: ToolbarHost;
  readonly engine: Accessor<ObjectBarEngine>;
  /** Scène active : repère des rectangles du moteur ; reçoit le focus rendu par Échap. */
  readonly stage: Accessor<HTMLElement>;
  /** Conteneur des scènes (`.rb-stages`, position relative) : racine de la barre. */
  readonly mount: HTMLElement;
  /** Obstacles de l'interface, px de la fenêtre (`getBoundingClientRect`). */
  readonly obstacles: Accessor<readonly Rect[]>;
}
export const OBJECT_BAR_LABEL = "Actions de l'élément";
export const MORE_LABEL = "Plus d'actions";

/** ← → Début Fin dans la barre, sans bouclage. */
const BAR_STEP: Readonly<Record<string, (i: number, n: number) => number>> = {
  ArrowRight: (i, n) => Math.min(n - 1, i + 1),
  ArrowLeft: (i) => Math.max(0, i - 1),
  Home: () => 0,
  End: (_i, n) => n - 1,
};

/** Raccourci d'une action dans la barre : texte de l'infobulle toujours ; `aria-keyshortcuts` seulement si la touche agit
 *  aussi depuis la barre. Une touche du moteur sans Ctrl ni Méta (Suppr) y est avalée (D24, `ENGINE_KEYS`) : pas d'annonce. */
function barShortcut(id: string | null): { readonly text: string; readonly aria: string | null } | null {
  const k = id === null ? null : buttonShortcut(id);
  return k !== null && k.aria !== null && ENGINE_KEYS.has(k.aria) ? { text: k.text, aria: null } : k;
}

export function ObjectBar(props: ObjectBarProps): JSX.Element {
  let root: HTMLDivElement | undefined;
  let list: HTMLDivElement | undefined;
  // Lus à chaque usage : dans l'application construite, `mount.ownerDocument` lu à la création de la barre n'était pas
  // `document` (le focus restait dans la barre après Échap) ; la scène est adoptée par la page ensuite.
  const docOf = (): Document => props.mount.ownerDocument;
  const winOf = (): Window => docOf().defaultView ?? window;
  /** Pointeurs enfoncés dans la scène (pincement : plusieurs doigts) ; la barre revient au dernier levé. */
  const [down, setDown] = createSignal<ReadonlySet<number>>(new Set());
  const [open, setOpen] = createSignal(false);
  const [at, setAt] = createSignal<ObjectBarPlace | null>(null);
  const [listAt, setListAt] = createSignal<{ left: number; top: number } | null>(null);
  let current = 0;
  let downAt = 0;
  let downType = "mouse";
  /** Dernier appui tenu au moins `TIP_HOLD_MS` au doigt ou au stylet : son clic est avalé (infobulle seule, D25). */
  let held = false;
  /** Dernier geste au pointeur (et non au clavier) : une ligne choisie au pointeur ne rend pas le focus à « … ». */
  let byPointer = false;
  /** OU32 : doigt posé sur la barre, tel qu'au dernier événement. */
  let finger: PointerEvent | null = null;
  /** Donne ce doigt à la scène, comme s'il s'y était posé : elle capture le pointeur, le bouton touché n'agit pas. */
  const toStage = (e: PointerEvent): void => {
    const { pointerId, pointerType, isPrimary, clientX, clientY, width, height, pressure, buttons } = e;
    const init = { pointerId, pointerType, isPrimary, clientX, clientY, width, height, pressure, buttons, button: 0, bubbles: true, cancelable: true };
    // Le bouton ne verra pas le lever : son appui est annulé (sinon l'infobulle d'appui long s'ouvrirait et resterait).
    if (e.target instanceof Element && root?.contains(e.target)) e.target.closest("button")?.dispatchEvent(new PointerEvent("pointercancel", { ...init, bubbles: false }));
    props.stage().dispatchEvent(new PointerEvent("pointerdown", init));
  };
  /** Le focus est dans la barre (ou y était quand son bouton a disparu). */
  let inside = false;
  /** Dernier bouton de la barre qui a eu le focus : seul sa disparition (retiré, barre cachée) autorise à rendre le focus. */
  let focused: HTMLElement | null = null;
  /** Mesures relues à chaque état, au ResizeObserver et une image après : le tick caméra n'en relit aucune. */
  let size: Box = { w: 0, h: 0 };
  let offset = { x: 0, y: 0 };
  let obstacleCache: readonly Rect[] = [];
  let camFrame = 0;
  /** OH65 : sélection (ids) et cadre (monde) au premier appui du dernier geste dans la scène. */
  const selKey = (v: ObjectBarView): string => (v.selection ?? []).join("\n");
  let gestureStart: { readonly key: string; readonly bounds: Bounds } | null = null;
  /** Zone découverte : cadre du premier appui si la même sélection a été déplacée (même taille, autre place). Un
   *  redimensionnement ou une rotation ne découvre rien ; une autre sélection oublie la zone. */
  const uncoveredBy = (v: ObjectBarView, b: Bounds): Bounds | null => {
    const g = gestureStart;
    if (g === null) return null;
    if (g.key !== selKey(v)) {
      gestureStart = null;
      return null;
    }
    const sameSize = Math.abs(b.x1 - b.x0 - (g.bounds.x1 - g.bounds.x0)) < 1e-6 && Math.abs(b.y1 - b.y0 - (g.bounds.y1 - g.bounds.y0)) < 1e-6;
    return sameSize && (b.x0 !== g.bounds.x0 || b.y0 !== g.bounds.y0) ? g.bounds : null;
  };

  const visible = createMemo(() => {
    const v = props.view();
    return v.tool === "select" && (v.selection?.length ?? 0) > 0 && v.annotation?.active !== true && (v.selectionBounds ?? null) !== null;
  });
  const shown = createMemo(() => visible() && down().size === 0);
  const main = createMemo(() => OBJECT_ACTIONS.filter((a) => !a.more && objectActionShown(a.id, props.view())));
  const more = createMemo(() => OBJECT_ACTIONS.filter((a) => a.more && objectActionShown(a.id, props.view())));
  const buttons = (): HTMLButtonElement[] => (root === undefined ? [] : [...root.querySelectorAll<HTMLButtonElement>("button[data-object-button]")]);
  const moreButton = (): HTMLButtonElement | null => root?.querySelector<HTMLButtonElement>("[data-object-more]") ?? null;
  const syncTabs = (all: readonly HTMLButtonElement[]): void => all.forEach((b, k) => (b.tabIndex = k === current ? 0 : -1));

  const measure = (): void => {
    if (root === undefined) return;
    const host = props.mount.getBoundingClientRect();
    const st = props.stage().getBoundingClientRect();
    size = { w: root.offsetWidth, h: root.offsetHeight };
    offset = { x: st.left - host.left, y: st.top - host.top };
    obstacleCache = props.obstacles().map((r) => shift(r, -host.left, -host.top));
  };
  /** Ne relit que la caméra et `keepOut` ; tout le reste vient du cache de `measure`. */
  const place = (): void => {
    const v = props.view();
    const b = v.selectionBounds ?? null;
    if (root === undefined || b === null) return;
    const c = props.engine().camera();
    const { x: ox, y: oy } = offset;
    const toScreen = (w: Bounds): Rect => {
      const [x0, y0] = worldToScreen(c, w.x0, w.y0);
      const [x1, y1] = worldToScreen(c, w.x1, w.y1);
      return { x: Math.min(x0, x1) + ox, y: Math.min(y0, y1) + oy, w: Math.abs(x1 - x0), h: Math.abs(y1 - y0) };
    };
    const keep = props.engine().selectionKeepOut().map((r) => shift(r, ox, oy));
    const z = uncoveredBy(v, b);
    const from = z === null ? null : toScreen(z);
    const next = placeObjectBar(toScreen(b), size, { w: props.mount.clientWidth, h: props.mount.clientHeight }, keep, obstacleCache, from);
    // La liste est posée sous « … » en px de la fenêtre : la barre qui bouge la laisserait détachée.
    const prev = untrack(at);
    if (prev !== null && (prev.left !== next.left || prev.top !== next.top) && untrack(open)) setOpen(false);
    setAt(next);
  };

  // Les îlots se posent par image et par ResizeObserver (Island.tsx) : les obstacles sont relus une image après chaque
  // place (un seul replacement, jamais en boucle), et à chaque changement de taille du conteneur.
  let settle = 0;
  const placeNow = (): void => {
    if (!shown()) return;
    measure();
    place();
    winOf().cancelAnimationFrame(settle);
    settle = winOf().requestAnimationFrame(() => {
      if (!shown()) return;
      measure();
      place();
    });
  };
  /** Événements de caméra : un seul placement par image, sans nouvelle lecture du DOM. */
  const placeOnCamera = (): void => {
    if (camFrame !== 0) return;
    camFrame = winOf().requestAnimationFrame(() => {
      camFrame = 0;
      if (shown()) place();
    });
  };
  onCleanup(() => {
    winOf().cancelAnimationFrame(settle);
    winOf().cancelAnimationFrame(camFrame);
  });

  const focusAt = (i: number): void => {
    const all = buttons();
    if (all.length === 0) return;
    current = Math.max(0, Math.min(i, all.length - 1));
    syncTabs(all);
    all[current]!.focus();
  };
  const toScene = (): void => {
    setOpen(false);
    inside = false;
    // `#stage` n'a pas de tabindex : le focus rendu va au conteneur des scènes (`.rb-stages`), comme T39 (App.tsx).
    const st = props.mount;
    if (!st.hasAttribute("tabindex")) st.tabIndex = -1;
    st.focus({ preventScroll: true });
    const active = docOf().activeElement;
    if (active !== st && active instanceof HTMLElement) active.blur();
  };
  /** Le bouton qui avait le focus a disparu (retiré, ou barre cachée) : focus au bouton de même rang, sinon à la scène. */
  const rescueFocus = (): void => {
    if (!inside || root === undefined) return;
    // Seule la disparition du bouton qui avait le focus (retiré, ou barre cachée) le fait rendre : un focus parti vers
    // le corps de la page (clic dans la scène) n'est jamais repris.
    const lost = focused === null || !focused.isConnected || !visible();
    if (!lost) {
      if (!root.contains(docOf().activeElement)) inside = false;
      return;
    }
    if (visible() && buttons().length > 0) focusAt(current);
    else toScene();
  };
  const openMore = (): void => {
    setOpen(true);
    const anchor = moreButton();
    if (list === undefined || anchor === null) return;
    setListAt(placeMenu(anchor.getBoundingClientRect(), { width: list.offsetWidth, height: list.offsetHeight }, { width: winOf().innerWidth, height: winOf().innerHeight }));
    list.querySelector<HTMLButtonElement>("button")?.focus();
  };
  const closeMore = (giveBack: boolean): void => {
    setOpen(false);
    if (giveBack) moreButton()?.focus();
  };
  /** Un appui long n'agit pas (son infobulle a été montrée). */
  const unlessHeld = (run: () => void) => (): void => {
    if (held) {
      held = false;
      return;
    }
    run();
  };
  const play = (a: ObjectAction): void => {
    setOpen(false);
    playObjectAction(a.id, props.host);
    rescueFocus();
  };
  const pressMore = unlessHeld(() => (open() ? closeMore(false) : openMore()));
  /** Ligne de « … » : libellé visible, elle agit toujours ; au clavier, le focus revient à « … ». */
  const choose = (a: ObjectAction): void => {
    held = false;
    closeMore(!byPointer);
    playObjectAction(a.id, props.host);
    rescueFocus();
  };

  const onListKey = (e: KeyboardEvent): void => {
    if (e.key === "Escape") {
      e.preventDefault();
      closeMore(true);
      return;
    }
    if (e.key === "Tab") {
      closeMore(false);
      return;
    }
    const step = Object.hasOwn(MENU_STEP, e.key) ? MENU_STEP[e.key]! : undefined;
    if (step === undefined) return;
    e.preventDefault();
    const rows = [...(list?.querySelectorAll<HTMLButtonElement>("button") ?? [])];
    if (rows.length === 0) return;
    const i = rows.indexOf(e.target as HTMLButtonElement);
    rows[step(i < 0 ? 0 : i, rows.length)]?.focus();
  };
  const onKey = (e: KeyboardEvent): void => {
    // Comme `MenuBar` : les touches du moteur restent à la barre ; Ctrl ou Méta remontent.
    if (!e.ctrlKey && !e.metaKey && ENGINE_KEYS.has(e.key)) e.stopPropagation();
    held = false;
    byPointer = false;
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (open() && list?.contains(e.target as Node)) return onListKey(e);
    if (e.key === "Escape") {
      e.preventDefault();
      toScene();
      return;
    }
    const all = buttons();
    const i = all.indexOf(e.target as HTMLButtonElement);
    if (i < 0) return;
    if (e.key === "ArrowDown" && all[i] === moreButton()) {
      e.preventDefault();
      openMore();
      return;
    }
    const step = Object.hasOwn(BAR_STEP, e.key) ? BAR_STEP[e.key]! : undefined;
    if (step === undefined) return;
    e.preventDefault();
    focusAt(step(i, all.length));
  };

  const el = (
    <div
      ref={root}
      class="rb-object-bar"
      role="toolbar"
      aria-label={OBJECT_BAR_LABEL}
      data-object-bar
      data-side={at()?.side}
      hidden={!shown()}
      style={at() === null ? { visibility: "hidden" } : { left: `${at()!.left}px`, top: `${at()!.top}px` }}
      onKeyDown={onKey}
      onContextMenu={(e) => e.preventDefault()}
      onFocusIn={(e) => {
        inside = true;
        focused = e.target as HTMLElement;
        const i = buttons().indexOf(e.target as HTMLButtonElement);
        if (i < 0) return;
        current = i;
        syncTabs(buttons());
      }}
      onFocusOut={(e) => {
        // Comme `MenuBar` : le focus parti ailleurs ferme la liste ; un bouton retiré (relatedTarget nul) ne compte pas.
        const to = e.relatedTarget as Node | null;
        const from = e.target as Element;
        if (root === undefined || (to !== null && root.contains(to))) return;
        // relatedTarget nul : bouton retiré ou barre cachée (le focus se rend), sinon focus parti vers le corps de la page.
        if (to === null && (!from.isConnected || !visible())) return;
        inside = false;
        if (open()) setOpen(false);
      }}
      onPointerDown={(e) => {
        downAt = Date.now();
        downType = e.pointerType;
        held = false;
        byPointer = true;
      }}
      onPointerUp={() => {
        held = downType !== "mouse" && Date.now() - downAt >= TIP_HOLD_MS;
      }}
      onPointerCancel={() => {
        held = false;
      }}
    >
      <For each={main()}>
        {(a) => (
          <IconButton
            icon={objectActionLook(a, props.view()).icon}
            label={objectActionLook(a, props.view()).label}
            pressed={objectActionLook(a, props.view()).pressed}
            shortcut={barShortcut(a.shortcut)}
            keepFocus
            attrs={{ "data-selection-action": a.id, "data-object-button": "" }}
            onPress={unlessHeld(() => play(a))}
          />
        )}
      </For>
      <Show when={more().length > 0}>
        <IconButton icon="ellipsis" label={MORE_LABEL} keepFocus attrs={{ "data-object-more": "", "data-object-button": "", "aria-haspopup": "menu" }} onPress={pressMore} />
      </Show>
      <Show when={open()}>
        <div
          ref={list}
          role="menu"
          aria-label={MORE_LABEL}
          data-menu-list
          data-object-menu
          style={listAt() === null ? {} : { left: `${listAt()!.left}px`, top: `${listAt()!.top}px` }}
        >
          <For each={more()}>
            {(a) => {
              const keys = barShortcut(a.shortcut);
              return (
                <button type="button" role="menuitem" data-selection-action={a.id} aria-keyshortcuts={keys?.aria ?? undefined} onClick={() => choose(a)}>
                  <Icon name={objectActionLook(a, props.view()).icon} />
                  <span>{objectActionLook(a, props.view()).label}</span>
                  <Show when={keys}>{(k) => <span class="rb-menu-key" data-shortcut aria-hidden="true">{k().text}</span>}</Show>
                </button>
              );
            }}
          </For>
        </div>
      </Show>
    </div>
  ) as HTMLDivElement;
  props.mount.append(el);
  onCleanup(() => el.remove());

  createEffect(() => {
    void props.view();
    void main().length;
    void more().length;
    void props.stage();
    placeNow();
  });
  onMount(() => {
    if (typeof ResizeObserver !== "function") return;
    const ro = new ResizeObserver(() => placeNow());
    ro.observe(props.mount);
    onCleanup(() => ro.disconnect());
  });
  createEffect(() => {
    const off = props.engine().onCamera(() => placeOnCamera());
    onCleanup(off);
  });
  createEffect(() => {
    const st = props.stage();
    const press = (e: PointerEvent): void => {
      setOpen(false);
      if (untrack(down).size === 0) {
        const v = untrack(props.view);
        const b = v.selectionBounds ?? null;
        gestureStart = b === null ? null : { key: selKey(v), bounds: b };
      }
      setDown((s) => new Set(s).add(e.pointerId));
    };
    st.addEventListener("pointerdown", press);
    onCleanup(() => st.removeEventListener("pointerdown", press));
  });
  createEffect(() => {
    if (!visible()) setOpen(false);
  });
  createEffect(() => {
    void main();
    void more().length;
    void visible();
    const all = buttons();
    if (current >= all.length) current = Math.max(0, all.length - 1);
    syncTabs(all);
    moreButton()?.setAttribute("aria-expanded", open() ? "true" : "false");
    untrack(rescueFocus);
  });

  onMount(() => {
    const up = (e: PointerEvent): void => {
      if (!down().has(e.pointerId)) return;
      setDown((s) => {
        const n = new Set(s);
        n.delete(e.pointerId);
        return n;
      });
    };
    const key = (e: KeyboardEvent): void => {
      if (!shown() || !objectMenuKey(keyOf(e))) return;
      // Un panneau passager ou une boîte de dialogue qui a le focus garde ses touches.
      const away = (n: unknown): boolean => n instanceof Element && n.closest(".rb-popover, dialog, [role=dialog], [role=alertdialog]") !== null;
      if (away(docOf().activeElement) || away(e.target)) return;
      e.preventDefault();
      focusAt(0);
    };
    const outside = (e: Event): void => {
      if (open() && root !== undefined && !root.contains(e.target as Node | null)) setOpen(false);
    };
    /** OU32 : un second doigt, sur la barre ou dans la scène : les deux manient la page (OT73), la barre ne les garde pas. */
    const touch = (e: PointerEvent): void => {
      if (e.pointerType !== "touch" || root === undefined) return;
      const to = e.target as Node;
      const onBar = root.contains(to) && list?.contains(to) !== true;
      const first = finger;
      finger = first === null && onBar ? e : null;
      if (first === null || !(onBar || props.stage().contains(to))) return;
      toStage(first);
      if (!onBar) return;
      e.stopPropagation();
      toStage(e);
    };
    const follow = (e: PointerEvent): void => {
      if (finger?.pointerId === e.pointerId) finger = e.type === "pointermove" ? e : null;
    };
    const doc = docOf();
    const win = winOf();
    doc.addEventListener("pointerdown", touch, true);
    for (const t of ["pointermove", "pointerup", "pointercancel"] as const) win.addEventListener(t, follow);
    win.addEventListener("pointerup", up);
    win.addEventListener("pointercancel", up);
    win.addEventListener("keydown", key);
    doc.addEventListener("pointerdown", outside, true);
    onCleanup(() => {
      win.removeEventListener("pointerup", up);
      win.removeEventListener("pointercancel", up);
      win.removeEventListener("keydown", key);
      doc.removeEventListener("pointerdown", outside, true);
      doc.removeEventListener("pointerdown", touch, true);
      for (const t of ["pointermove", "pointerup", "pointercancel"] as const) win.removeEventListener(t, follow);
    });
  });

  return null;
}
