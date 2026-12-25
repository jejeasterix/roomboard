import { createEffect, createMemo, For, onCleanup, onMount, Show, type Accessor, type JSX } from "solid-js";
import { UNTITLED } from "../platform/files";
import { Icon } from "./IconButton";
import { padToPixel } from "./Island";

export interface TabView {
  readonly id: string;
  readonly title: string;
  readonly dirty: boolean;
  readonly kind: "board" | "annotation";
}

export interface TabsBarProps {
  readonly tabs: Accessor<readonly TabView[]>;
  readonly active: Accessor<string | null>;
  activate(id: string): void;
  close(id: string): void;
  newTab(): void;
}

/** OT35 (C8) : nom montré, sans l'extension ; celui du fichier ne change pas. */
export const tabTitle = (name: string): string => name.replace(/\.roomboard$/i, "") || name;

/** « + » et son écart, collés à droite de la liste (`rb.css`), px. */
const NEW_TAB_W = 52;

/** C11a (P3) : l'onglet d'annotation se lit « Annotation », puis « Annotation — nom » une fois enregistré. */
export function annotationTabLabel(title: string): string {
  return title === UNTITLED || title === "" ? "Annotation" : `Annotation — ${tabTitle(title)}`;
}

export function TabsBar(props: TabsBarProps): JSX.Element {
  // Nœuds stables : on itère sur les ids (égalité par contenu) et chaque onglet relit sa vue par id. Des objets neufs à
  // chaque impulsion recréaient les nœuds entre mousedown et mouseup, et le navigateur ne délivrait plus de `click`.
  const ids = createMemo(
    () => props.tabs().map((t) => t.id),
    [],
    { equals: (a, b) => a.length === b.length && a.every((id, i) => id === b[i]) },
  );
  // OS13 (U1-7) : un seul arrêt de tabulation (l'onglet montré, sinon le premier) ; ← → passent le focus, Entrée montre.
  const stop = (): string | undefined => (ids().includes(props.active() ?? "") ? props.active()! : ids()[0]);
  const onKey = (e: KeyboardEvent, id: string): void => {
    if (e.target !== e.currentTarget) return; // « Fermer » garde ses touches
    const step = e.key === "ArrowLeft" ? -1 : e.key === "ArrowRight" ? 1 : 0;
    if (step === 0 && e.key !== "Enter") return; // Espace reste à la page (espace + glisser) : son appui bref active l'onglet
    e.preventDefault();
    e.stopPropagation();
    if (step === 0) return props.activate(id);
    const all = [...((e.currentTarget as HTMLElement).parentElement?.querySelectorAll<HTMLElement>('[role="tab"]') ?? [])];
    all[(all.indexOf(e.currentTarget as HTMLElement) + step + all.length) % all.length]?.focus();
  };
  // OT35 (C8) : l'onglet montré est amené dans la vue quand il change, ou quand la place ou la liste change ; entre-temps la
  // liste défile (doigt, molette) et chaque onglet reste à portée.
  let list: HTMLDivElement | undefined;
  const reveal = (): void => {
    const on = list?.querySelector<HTMLElement>('[role="tab"][aria-selected="true"]');
    if (list === undefined || on === null || on === undefined) return;
    // Liste à l'étroit : seul l'onglet montré garde sa croix ; sinon le bout d'onglet voisin qui dépasse serait une croix, et le
    // toucher pour y aller le fermerait. Mesuré croix comprises, dans la même tâche.
    list.removeAttribute("data-tight");
    list.toggleAttribute("data-tight", list.scrollWidth > list.clientWidth + 1);
    list.scrollLeft = on.offsetLeft - list.offsetLeft - (list.clientWidth - NEW_TAB_W - on.offsetWidth) / 2;
  };
  // Double clic sur un onglet qui se recentre : le second clic tomberait sur un autre onglet, ou sur une croix ; il est ignoré.
  let picked: string | null = null;
  const second = (e: MouseEvent): void => {
    const target = e.target as Element;
    const id = target.closest("[data-tab]")?.getAttribute("data-tab") ?? null;
    if (e.detail > 1 && picked !== null && (id !== picked || target.closest("[data-tab-close]") !== null)) {
      e.stopPropagation();
      e.preventDefault();
      return;
    }
    picked = target.closest("[data-tab-close]") === null ? id : null;
  };
  onMount(() => {
    list?.addEventListener("click", second, true);
    if (typeof ResizeObserver !== "function" || list === undefined) return;
    const ro = new ResizeObserver(reveal);
    ro.observe(list);
    onCleanup(() => ro.disconnect());
  });
  createEffect(() => {
    props.active();
    ids();
    queueMicrotask(reveal);
  });
  return (
    <div
      ref={list}
      role="tablist"
      data-tabs
      class="rb-tabs"
      onWheel={(e) => {
        if (e.deltaX !== 0 || e.deltaY === 0) return;
        e.currentTarget.scrollLeft += e.deltaY;
      }}
    >
      <For each={ids()}>
        {(id) => {
          const view = createMemo(() => props.tabs().find((x) => x.id === id));
          const t = {
            get id() { return id; },
            get title() { return view()?.title ?? ""; },
            get dirty() { return view()?.dirty ?? false; },
            get kind() { return view()?.kind ?? "board"; },
          };
          return (
          <div
            class="rb-tab"
            role="tab"
            data-tab={t.id}
            data-kind={t.kind}
            data-dirty={t.dirty ? "1" : undefined}
            aria-selected={props.active() === t.id}
            tabIndex={stop() === t.id ? 0 : -1}
            onClick={() => props.activate(t.id)}
            onKeyDown={(e) => onKey(e, t.id)}
          >
            {/* design-l2 (L2-17) : point « modifié » avant le titre ; aucun texte, aria-hidden. */}
            <Show when={t.dirty}>
              <span class="rb-tab-dirty" aria-hidden="true" />
            </Show>
            <span class="rb-tab-title" ref={(el) => onCleanup(padToPixel(el))}>{t.kind === "annotation" ? annotationTabLabel(t.title) : tabTitle(t.title)}</span>
            <button
              type="button"
              class="rb-tab-close"
              data-tab-close={t.id}
              aria-label={`Fermer ${tabTitle(t.title)}`}
              onClick={(e) => {
                e.stopPropagation();
                props.close(t.id);
              }}
            >
              <Icon name="close" />
            </button>
          </div>
          );
        }}
      </For>
      <button type="button" class="rb-tab-new" data-tab-new aria-label="Nouvel onglet" onClick={() => props.newTab()}>
        <Icon name="plus" />
      </button>
    </div>
  );
}
