import { For, Show, createEffect, createMemo, createSignal, on, onCleanup, type Accessor, type JSX } from "solid-js";
import type { ToolbarHost } from "../app/toolbar-host";
import type { ButtonSize, Toolbar as Bar, ToolItem } from "../toolbar";
import { Icon, TipBubble, tipPointerHandlers } from "./IconButton";
import { iconFor } from "./icons";
import { itemState, type ToolbarView } from "./item-state";
import { ENGINE_KEYS } from "../app/table-picker";
import { buttonShortcut } from "./shortcuts";
import { TIP_GAP, createTip } from "./tooltip";
import type { RecentFile } from "../platform/recent-files";

/**
 * Rôle `menu` (design-l2, L2-6, D-DS1) : un bouton Menu ; la liste s'ouvre sous lui, lignes icône + libellé,
 * `button[role="menuitem"][data-item]` (état et libellé par `itemState`). La liste reste dans le DOM, `hidden` quand
 * elle est fermée. Clavier : focus sur la première ligne à l'ouverture, flèches (bouclage), Début, Fin, Entrée ou
 * Espace (bouton natif), Échap rend le focus au bouton, Tab ferme sans le rendre. Même rendu en bande. Styles : `[data-menu-list]` dans rb.css.
 * OT34 (S5) : « Derniers fichiers », sous « Ouvrir », remplace les lignes par la liste des derniers fichiers et « Retour » : dix
 * lignes de plus ne tiendraient pas dans la fenêtre. Coque seulement (`recents`).
 * OT37 (§ 6 de la revue) : les exports du profil tiennent dans une ligne « Exporter », ouverte de la même façon. Groupés ici, au
 * rendu : aucun profil n'est réécrit.
 */
export const MENU_LABEL = "Menu";
export const RECENTS_LABEL = "Derniers fichiers";
export const RECENTS_CLEAR_LABEL = "Vider la liste";
export const RECENTS_EMPTY_LABEL = "Aucun fichier pour l'instant";
export const EXPORT_LABEL = "Exporter";
const EXPORT_ACTIONS: ReadonlySet<string> = new Set(["export-pdf", "export-pdf-pages", "export-iwb", "export-ubz"]);
const isExport = (it: ToolItem): boolean => it.kind === "action" && EXPORT_ACTIONS.has(it.action ?? "");
/** Liste ouverte à la place du menu ; `from` : la ligne qui l'a ouverte, où « Retour » rend le focus. */
type SubList = { readonly from: "recents"; readonly files: readonly RecentFile[] } | { readonly from: "export" };

/** Derniers fichiers vus du menu ; la liste est relue à chaque ouverture. */
export interface MenuRecents {
  list(): Promise<readonly RecentFile[]>;
  open(path: string): void;
  clear(): Promise<void>;
}

/** Rang de la ligne suivante par touche (table, jamais un branchement sur la touche) ; OG41 : partagée avec la barre d'objet. */
export const MENU_STEP: Readonly<Record<string, (i: number, n: number) => number>> = {
  ArrowDown: (i, n) => (i + 1) % n,
  ArrowUp: (i, n) => (i - 1 + n) % n,
  Home: () => 0,
  End: (_i, n) => n - 1,
};

/** Place la liste en position fixe : sous le bouton (au-dessus s'il manque la place), entiers, bornée à la fenêtre. */
export function placeMenu(
  anchor: { left: number; right: number; top: number; bottom: number },
  list: { width: number; height: number },
  view: { width: number; height: number },
): { left: number; top: number } {
  const below = anchor.bottom + TIP_GAP;
  const top = below + list.height <= view.height ? below : anchor.top - TIP_GAP - list.height;
  const left = Math.min(Math.max(0, anchor.left), Math.max(0, view.width - list.width));
  return { left: Math.round(left), top: Math.round(Math.max(0, top)) };
}

export interface MenuBarProps {
  readonly bar: Bar;
  /** Éléments montrés, déjà filtrés (`itemsForMode`) ; une zone de dépôt n'est pas rendue. */
  readonly items: Accessor<readonly ToolItem[]>;
  readonly view: Accessor<ToolbarView>;
  readonly size: Accessor<ButtonSize>;
  readonly host: Pick<ToolbarHost, "setTool" | "runAction">;
  readonly recents?: MenuRecents;
}

function Row(props: { item: ToolItem; view: Accessor<ToolbarView>; press: () => void }): JSX.Element {
  const st = createMemo(() => itemState(props.item, props.view()));
  // OG27 : texte et annonce lus de la table par la même aide que la barre d'outils (`buttonShortcut`).
  const keys = buttonShortcut(props.item.id);
  const icon = (): string | null => iconFor(props.item, st().icon);
  return (
    <button type="button" role="menuitem" data-item={props.item.id} aria-keyshortcuts={keys?.aria ?? undefined} disabled={st().disabled} onClick={() => props.press()}>
      <Show when={icon()} fallback={<span class="rb-menu-blank" aria-hidden="true" />}>
        {(name) => <Icon name={name()} />}
      </Show>
      <span>{st().label}</span>
      <Show when={keys}>{(k) => <span class="rb-menu-key" data-shortcut aria-hidden="true">{k().text}</span>}</Show>
    </button>
  );
}

export function MenuBar(props: MenuBarProps): JSX.Element {
  const [open, setOpen] = createSignal(false);
  /** Liste montrée à la place du menu ; null : le menu. */
  const [sub, setSub] = createSignal<SubList | null>(null);
  const files = (): readonly RecentFile[] | null => { const s = sub(); return s?.from === "recents" ? s.files : null; };
  const exports = createMemo(() => props.items().filter(isExport));
  /** Lignes du menu : à partir de deux exports, le premier devient « Exporter » et les autres s'effacent. */
  const lines = createMemo(() => (exports().length < 2 ? props.items() : props.items().filter((it) => !isExport(it) || it === exports()[0])));
  const tip = createTip();
  let root: HTMLDivElement | undefined;
  let toggle: HTMLButtonElement | undefined;
  let list: HTMLDivElement | undefined;
  const rows = (): HTMLButtonElement[] => [...(list?.querySelectorAll<HTMLButtonElement>('button[role="menuitem"]:not(:disabled)') ?? [])];
  const close = (refocus: boolean): void => {
    setOpen(false);
    setSub(null);
    if (refocus) toggle?.focus();
  };
  const place = (): void => {
    if (list === undefined || toggle === undefined) return;
    list.style.maxBlockSize = "";
    const r = list.getBoundingClientRect();
    const b = toggle.getBoundingClientRect();
    // OT74 (reste d'OT37) : bouton en haut, menu trop long pour la place dessous (la coque a deux lignes de plus) : il défile.
    const below = window.innerHeight - b.bottom - 2 * TIP_GAP;
    const scrolls = r.height > below && b.top < window.innerHeight / 2;
    if (scrolls) list.style.maxBlockSize = `${below}px`;
    const at = placeMenu(b, { width: r.width, height: scrolls ? below : r.height }, { width: window.innerWidth, height: window.innerHeight });
    list.style.left = `${at.left}px`;
    list.style.top = `${at.top}px`;
  };
  /** Change les lignes montrées, puis replace la liste et rend le focus à `row` (la première à défaut). */
  const turn = (to: SubList | null, row?: string): void => {
    setSub(to);
    if (list !== undefined) list.scrollTop = 0;
    queueMicrotask(() => {
      place();
      (row === undefined ? rows()[0] : list?.querySelector<HTMLButtonElement>(`[data-item="${row}"]`))?.focus();
    });
  };
  const showRecents = (): void => {
    void props.recents
      ?.list()
      .catch(() => [])
      .then((list) => {
        if (open()) turn({ from: "recents", files: list });
      });
  };
  /** Dernier geste dans la liste : à la souris, le focus n'est pas rendu au bouton Menu (son infobulle resterait). */
  let byPointer = false;
  const show = (): void => {
    byPointer = false;
    setOpen(true);
    queueMicrotask(() => {
      place();
      rows()[0]?.focus();
    });
  };
  // Fermé par un appui hors de lui ; écoute posée à l'ouverture, retirée à la fermeture et au démontage.
  const outside = (e: PointerEvent): void => {
    if (root !== undefined && !root.contains(e.target as Node)) close(false);
  };
  createEffect(
    on(open, (o) => {
      if (!o) return;
      const doc = root?.ownerDocument ?? document;
      const win = doc.defaultView ?? window;
      doc.addEventListener("pointerdown", outside, true);
      win.addEventListener("resize", place);
      onCleanup(() => {
        doc.removeEventListener("pointerdown", outside, true);
        win.removeEventListener("resize", place);
      });
    }),
  );
  const onKey = (e: KeyboardEvent): void => {
    // Comme la grille du tableau : les touches du moteur restent au menu ; Ctrl ou Méta remontent.
    byPointer = false;
    if (!e.ctrlKey && !e.metaKey && ENGINE_KEYS.has(e.key)) e.stopPropagation();
    if (e.key === "Tab") {
      close(false); // pas de preventDefault : le focus suit Tab
      return;
    }
    if (e.key === "Escape") {
      e.preventDefault();
      const s = sub();
      if (s !== null) turn(null, s.from);
      else close(true);
      return;
    }
    if (!Object.hasOwn(MENU_STEP, e.key)) return;
    e.preventDefault();
    const all = rows();
    if (all.length === 0) return;
    const i = all.indexOf(document.activeElement as HTMLButtonElement);
    all[MENU_STEP[e.key]!(Math.max(i, 0), all.length)]?.focus();
  };
  const choose = (run: () => void) => (): void => {
    close(!byPointer && root?.contains(document.activeElement) === true);
    run();
  };
  /** Rendu par sorte d'élément (table) ; zone de dépôt : rien. */
  const RENDER: Readonly<Record<ToolItem["kind"], (it: ToolItem) => JSX.Element>> = {
    tool: (it) => {
      const preset = typeof it.options?.preset === "string" ? it.options.preset : undefined;
      return <Row item={it} view={props.view} press={choose(() => (preset === undefined ? props.host.setTool(it.tool ?? "") : props.host.setTool(it.tool ?? "", preset)))} />;
    },
    action: (it) => (
      <Show when={!isExport(it) || exports().length < 2} fallback={
        <button type="button" role="menuitem" data-item="export" aria-haspopup="menu" onClick={() => turn({ from: "export" })}>
          <Icon name="export" />
          <span>{EXPORT_LABEL}</span>
          <Icon name="chevron-right" />
        </button>
      }>
        <Row item={it} view={props.view} press={choose(() => props.host.runAction(it.action ?? ""))} />
        <Show when={props.recents !== undefined && it.action === "file-open"}>
          <button type="button" role="menuitem" data-item="recents" aria-haspopup="menu" onClick={showRecents}>
            <Icon name="clock" />
            <span>{RECENTS_LABEL}</span>
            <Icon name="chevron-right" />
          </button>
        </Show>
      </Show>
    ),
    separator: () => <span class="rb-menu-sep" role="separator" />,
    dropzone: () => null,
  };
  const handlers = tipPointerHandlers(tip);
  return (
    <div
      ref={root}
      class="rb-bar rb-menu"
      data-toolbar={props.bar.id}
      data-role={props.bar.role}
      data-dock={props.bar.dock}
      data-size={props.size()}
      role="toolbar"
      aria-label={MENU_LABEL}
      onFocusOut={(e) => {
        const to = e.relatedTarget as Node | null;
        if (open() && to !== null && root !== undefined && !root.contains(to)) close(false);
      }}
    >
      <button
        ref={toggle}
        type="button"
        class="rb-ib"
        data-menu-toggle
        aria-haspopup="menu"
        aria-expanded={open()}
        aria-label={MENU_LABEL}
        onClick={() => (open() ? close(false) : show())}
        onPointerEnter={handlers.onPointerEnter}
        onPointerLeave={handlers.onPointerLeave}
        onPointerDown={handlers.onPointerDown}
        onPointerUp={handlers.onPointerUp}
        onPointerCancel={handlers.onPointerCancel}
        onFocus={() => tip.focus()}
        onBlur={() => tip.blur(document.hasFocus())}
      >
        <Icon name="menu" />
        <span class="rb-sr">{MENU_LABEL}</span>
      </button>
      <TipBubble tip={tip} label={MENU_LABEL} anchor={() => toggle!} />
      <div ref={list} role="menu" aria-label={MENU_LABEL} data-menu-list hidden={!open()} onKeyDown={onKey} onPointerDown={() => (byPointer = true)}>
        <Show when={sub() !== null} fallback={<For each={lines()}>{(it) => RENDER[it.kind](it)}</For>}>
          <button type="button" role="menuitem" data-item={files() !== null ? "recents-back" : "export-back"} onClick={() => turn(null, sub()?.from)}>
            <Icon name="chevron-left" />
            <span>Retour</span>
          </button>
          <span class="rb-menu-sep" role="separator" />
          <Show when={files()} fallback={<For each={exports()}>{(it) => <Row item={it} view={props.view} press={choose(() => props.host.runAction(it.action ?? ""))} />}</For>}>
            {(list) => (
              <>
                <For each={list()} fallback={<p class="rb-recent-empty">{RECENTS_EMPTY_LABEL}</p>}>
                  {(f) => (
                    <button type="button" role="menuitem" class="rb-recent" data-recent={f.path} title={f.path} onClick={choose(() => props.recents?.open(f.path))}>
                      <span class="rb-recent-name">{f.name.replace(/\.roomboard$/i, "")}</span>
                      <span class="rb-recent-folder">{f.folder}</span>
                    </button>
                  )}
                </For>
                <Show when={list().length > 0}>
                  <span class="rb-menu-sep" role="separator" />
                  <button type="button" role="menuitem" data-item="recents-clear" onClick={() => void props.recents?.clear().then(showRecents)}>
                    <span class="rb-menu-blank" aria-hidden="true" />
                    <span>{RECENTS_CLEAR_LABEL}</span>
                  </button>
                </Show>
              </>
            )}
          </Show>
        </Show>
      </div>
    </div>
  );
}
