// OH12 (O1, DA-1, cadrage #9 et #10) : planche « Outils de classe ». Lit le registre ; un outil neuf n'y change rien.
// OH45 (DA-5, #25, #26) : rangée d'onglets « Classe » et « Maths » (rôle tablist, jamais `data-tab`, réservé aux onglets
// de page), puis les seules vignettes de l'onglet montré ; la planche est replacée à chaque changement d'onglet.
import { For, createSignal, onCleanup, onMount, type Accessor, type JSX } from "solid-js";
import type { ToolbarHost } from "../app/toolbar-host";
import { CLASS_TABS, classToolsOf, type ClassTab } from "../class-tools";
import { Icon } from "./IconButton";
import { iconFor } from "./icons";
import { itemState, type ToolbarView } from "./item-state";
import { placeMenu } from "./MenuBar";

export const SHEET_COLS = 3;
export interface ClassToolsSheetProps {
  readonly view: Accessor<ToolbarView>;
  readonly host: Pick<ToolbarHost, "setTool" | "runAction">;
  anchor(): HTMLElement | null;
  close(refocus: boolean): void;
  /** OH45 (#25) : onglet montré à l'ouverture (le dernier de la séance, tenu par l'App) ; absent : « Classe ». */
  readonly initialTab?: ClassTab;
  onTab?(tab: ClassTab): void;
  /** OJ61 : ids des vignettes à ne pas montrer (« Enregistrer » quand le moteur refuse) ; absent : toutes. */
  readonly hidden?: Accessor<ReadonlySet<string>>;
}

export function gridMove(i: number, key: string, n: number, cols = SHEET_COLS): number | null {
  if (key === "Home") return 0;
  if (key === "End") return n - 1;
  const d = key === "ArrowRight" ? 1 : key === "ArrowLeft" ? -1 : key === "ArrowDown" ? cols : key === "ArrowUp" ? -cols : null;
  if (d === null) return null;
  const j = i + d;
  return j < 0 || j >= n ? i : j;
}

export function ClassToolsSheet(props: ClassToolsSheetProps): JSX.Element {
  let root: HTMLDivElement | undefined;
  const [tab, setTab] = createSignal<ClassTab>(props.initialTab ?? "classe");
  const tools = () => classToolsOf(tab(), props.hidden?.());
  const tiles = (): HTMLButtonElement[] => [...(root?.querySelectorAll<HTMLButtonElement>("[data-class-tool]") ?? [])];
  const tabButtons = (): HTMLButtonElement[] => [...(root?.querySelectorAll<HTMLButtonElement>("[data-class-tab]") ?? [])];
  const launch = (i: number): void => {
    const item = tools()[i]!.item;
    props.close(false);
    if (item.kind === "tool" && item.tool !== undefined) props.host.setTool(item.tool);
    else if (item.action !== undefined) props.host.runAction(item.action);
  };
  const place = (): void => {
    const win = root!.ownerDocument.defaultView!;
    const a = props.anchor();
    // OT33 (C3) : hauteur bornée au plus grand côté libre du bouton (la barre reste visible) ; côté trop court : la fenêtre.
    root!.style.maxHeight = "";
    if (a !== null) {
      const b = a.getBoundingClientRect();
      const room = Math.max(win.innerHeight - b.bottom, b.top) - 16;
      if (room >= 360) root!.style.maxHeight = `${Math.floor(room)}px`;
    }
    const r = root!.getBoundingClientRect();
    const pos = a !== null
      ? placeMenu(a.getBoundingClientRect(), { width: r.width, height: r.height }, { width: win.innerWidth, height: win.innerHeight })
      : { left: Math.round(Math.max(0, (win.innerWidth - r.width) / 2)), top: -1 };
    root!.style.left = `${pos.left}px`;
    if (pos.top >= 0) root!.style.top = `${pos.top}px`;
  };
  const show = (t: ClassTab): void => {
    if (t === tab()) return;
    setTab(t);
    props.onTab?.(t);
    place();
  };
  const focusTab = (): void => tabButtons().find((b) => b.dataset["classTab"] === tab())?.focus();
  const onKey = (i: number, e: KeyboardEvent): void => {
    if (e.key === "Escape") { e.preventDefault(); props.close(true); return; }
    if (e.key === "Tab") { props.close(false); return; }
    if (e.key === "ArrowUp" && i < SHEET_COLS) { e.preventDefault(); focusTab(); return; }
    const list = tiles();
    const j = gridMove(i, e.key, list.length);
    if (j === null) return;
    e.preventDefault();
    list[j]?.focus();
  };
  const onTabKey = (k: number, e: KeyboardEvent): void => {
    if (e.key === "Escape") { e.preventDefault(); props.close(true); return; }
    if (e.key === "Tab") { props.close(false); return; }
    if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
      e.preventDefault();
      const n = CLASS_TABS.length;
      show(CLASS_TABS[(k + (e.key === "ArrowRight" ? 1 : n - 1)) % n]!.id);
      focusTab();
      return;
    }
    if (e.key === "ArrowDown") { e.preventDefault(); tiles()[0]?.focus(); }
  };
  onMount(() => {
    const doc = root!.ownerDocument;
    place();
    tiles()[0]?.focus();
    const outside = (e: Event): void => {
      const t = e.target as Node | null;
      if (t !== null && (root!.contains(t) || props.anchor()?.contains(t) === true)) return;
      props.close(false);
    };
    doc.addEventListener("pointerdown", outside, true);
    onCleanup(() => doc.removeEventListener("pointerdown", outside, true));
    // OT33 (C3) : fenêtre réduite, tournée ou zoomée, planche ouverte : hauteur et place recalculées.
    const win = doc.defaultView!;
    win.addEventListener("resize", place);
    onCleanup(() => win.removeEventListener("resize", place));
  });
  return (
    <div ref={root} class="rb-class-tools" role="dialog" aria-label="Outils de classe" data-class-tools>
      <div class="rb-class-tabs" role="tablist" aria-label="Onglets de la boîte">
        <For each={CLASS_TABS}>
          {(t, k) => (
            <button
              type="button"
              role="tab"
              class="rb-class-tab"
              data-class-tab={t.id}
              id={`rb-class-tab-${t.id}`}
              aria-controls="rb-class-pane"
              aria-selected={tab() === t.id ? "true" : "false"}
              tabindex={tab() === t.id ? 0 : -1}
              onClick={() => show(t.id)}
              onKeyDown={(e) => onTabKey(k(), e)}
            >
              {t.label}
            </button>
          )}
        </For>
      </div>
      <div id="rb-class-pane" role="tabpanel" aria-labelledby={`rb-class-tab-${tab()}`} style={{ display: "contents" }}>
      <For each={tools()}>
        {(c, i) => {
          const st = () => itemState(c.item, props.view());
          const icon = () => iconFor(c.item, st().icon);
          return (
            <button
              type="button"
              class="rb-class-tool"
              data-class-tool={c.item.id}
              aria-pressed={st().pressed === null ? undefined : st().pressed ? "true" : "false"}
              disabled={st().disabled}
              onClick={() => launch(i())}
              onKeyDown={(e) => onKey(i(), e)}
            >
              <span class="rb-class-tool-icon" aria-hidden="true"><Icon name={icon() ?? ""} /></span>
              <span class="rb-class-tool-label">{st().label}</span>
              {c.hint !== undefined ? <span class="rb-class-tool-hint">{c.hint}</span> : null}
            </button>
          );
        }}
      </For>
      </div>
    </div>
  );
}
