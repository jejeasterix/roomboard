// OH12 (O1, DA-1, cadrage #9 et #10) : planche « Outils de classe ». Lit le registre ; un outil neuf n'y change rien.
// OH45 (DA-5, #25, #26) : rangée d'onglets « Classe » et « Maths » (rôle tablist, jamais `data-tab`, réservé aux onglets
// de page), puis les seules vignettes de l'onglet montré ; la planche est replacée à chaque changement d'onglet.
import { For, Show, createSignal, onCleanup, onMount, type Accessor, type JSX } from "solid-js";
import type { ToolbarHost } from "../app/toolbar-host";
import { CLASS_TABS, classToolsOf, SEARCH_ONLY, type ClassGroup, type ClassTab, type ClassTool } from "../class-tools";
import type { ToolItem } from "../toolbar";
import { Icon } from "./IconButton";
import { iconFor } from "./icons";
import { itemState, type ToolbarView } from "./item-state";
import { placeMenu } from "./MenuBar";
import { classToolMatches, namedFirst } from "./tool-search";

export const SHEET_COLS = 6;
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

/** OT58 : colonnes de la planche selon la largeur de la fenêtre (vignettes de 120 px, 8 entre elles, 16 de marge). */
export const sheetCols = (width: number): number => (width >= 808 ? SHEET_COLS : width >= 552 ? 4 : 2);

/** OT70 : marge gardée entre la planche et le bord de la fenêtre. */
const SHEET_EDGE = 8;

/** Voisin d'une vignette dans la grille montrée ; `sizes` : vignettes par groupe, chaque groupe commence une rangée. */
export function gridMove(i: number, key: string, n: number, cols = SHEET_COLS, sizes: readonly number[] = [n]): number | null {
  if (key === "Home") return 0;
  if (key === "End") return n - 1;
  if (key === "ArrowRight" || key === "ArrowLeft") {
    const j = i + (key === "ArrowRight" ? 1 : -1);
    return j < 0 || j >= n ? i : j;
  }
  if (key !== "ArrowDown" && key !== "ArrowUp") return null;
  const rows: number[][] = [];
  let k = 0;
  for (const size of sizes) {
    for (let done = 0; done < size; done += cols) rows.push(Array.from({ length: Math.min(cols, size - done) }, () => k++));
  }
  const r = rows.findIndex((row) => row.includes(i));
  const next = rows[r + (key === "ArrowDown" ? 1 : -1)];
  return next === undefined ? i : next[Math.min(rows[r]!.indexOf(i), next.length - 1)]!;
}

export function ClassToolsSheet(props: ClassToolsSheetProps): JSX.Element {
  let root: HTMLDivElement | undefined;
  const [tab, setTab] = createSignal<ClassTab>(props.initialTab ?? "classe");
  const [query, setQuery] = createSignal("");
  const searching = () => query().trim() !== "";
  let field: HTMLInputElement | undefined;
  /** OT58 (S2) : la recherche porte sur les deux onglets ; l'enseignant ne sait pas où est rangé l'outil. */
  const tools = (): readonly ClassTool[] =>
    searching()
      ? namedFirst([...CLASS_TABS.flatMap((t) => classToolsOf(t.id, props.hidden?.())), ...SEARCH_ONLY.filter((c) => props.hidden?.().has(c.item.id) !== true)].filter((c) => classToolMatches(c, query())), query())
      : classToolsOf(tab(), props.hidden?.());
  const [cols, setCols] = createSignal(SHEET_COLS);
  /** OT58 : la planche montre ses groupes (Classe) ; Maths n'en a pas. */
  const groups = (): ReadonlyArray<{ readonly title: ClassGroup | undefined; readonly tools: readonly ClassTool[] }> => {
    const out: Array<{ title: ClassGroup | undefined; tools: ClassTool[] }> = [];
    for (const c of tools()) {
      const title = searching() ? undefined : c.group;
      if (out.length === 0 || out.at(-1)!.title !== title) out.push({ title, tools: [] });
      out.at(-1)!.tools.push(c);
    }
    return out;
  };
  const tiles = (): HTMLButtonElement[] => [...(root?.querySelectorAll<HTMLButtonElement>("[data-class-tool]") ?? [])];
  const tabButtons = (): HTMLButtonElement[] => [...(root?.querySelectorAll<HTMLButtonElement>("[data-class-tab]") ?? [])];
  const launch = (item: ToolItem): void => {
    props.close(false);
    if (item.kind === "tool" && item.tool !== undefined) props.host.setTool(item.tool);
    else if (item.action !== undefined) props.host.runAction(item.action);
  };
  const place = (): void => {
    const win = root!.ownerDocument.defaultView!;
    setCols(sheetCols(win.innerWidth));
    const a = props.anchor();
    const r = root!.getBoundingClientRect();
    const pos = a !== null
      ? placeMenu(a.getBoundingClientRect(), { width: r.width, height: r.height }, { width: win.innerWidth, height: win.innerHeight })
      : { left: Math.round((win.innerWidth - r.width) / 2), top: null };
    root!.style.left = `${Math.max(0, Math.min(pos.left, win.innerWidth - r.width - SHEET_EDGE))}px`;
    // Sans bouton : la place du CSS, remontée seulement si le bas sortirait de la fenêtre (OT70).
    root!.style.top = pos.top === null ? "" : `${pos.top}px`;
    if (pos.top === null && root!.getBoundingClientRect().bottom > win.innerHeight - SHEET_EDGE) root!.style.top = `${Math.max(SHEET_EDGE, win.innerHeight - r.height - SHEET_EDGE)}px`;
  };
  const show = (t: ClassTab): void => {
    search("");
    if (t === tab()) return;
    setTab(t);
    props.onTab?.(t);
    place();
  };
  /** La liste grandit sous la frappe : replacée seulement si elle sort de la fenêtre, pour ne pas bouger sous le doigt ;
   *  recherche effacée : elle reprend sa place (OT70). */
  const search = (value: string): void => {
    setQuery(value);
    const win = root!.ownerDocument.defaultView!;
    if (value === "" || root!.getBoundingClientRect().bottom > win.innerHeight) place();
  };
  const focusTab = (): void => tabButtons().find((b) => b.dataset["classTab"] === tab())?.focus();
  const onKey = (i: number, e: KeyboardEvent): void => {
    if (e.key === "Escape") { e.preventDefault(); props.close(true); return; }
    if (e.key === "Tab") { props.close(false); return; }
    const sizes = groups().map((g) => g.tools.length);
    if (e.key === "ArrowUp" && i < Math.min(cols(), sizes[0] ?? 0)) { e.preventDefault(); focusTab(); return; }
    const list = tiles();
    const j = gridMove(i, e.key, list.length, cols(), sizes);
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
    if (e.key === "ArrowUp") { e.preventDefault(); field?.focus(); }
  };
  const onSearchKey = (e: KeyboardEvent): void => {
    if (e.key === "Escape") {
      e.preventDefault();
      if (query() !== "") search("");
      else props.close(true);
    } else if (e.key === "Tab") props.close(false);
    else if (e.key === "ArrowDown") { e.preventDefault(); tiles()[0]?.focus(); }
    else if (e.key === "Enter" && !e.isComposing) {
      e.preventDefault();
      const first = tools()[0];
      if (searching() && first !== undefined && !itemState(first.item, props.view()).disabled) launch(first.item);
    }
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
    // OT33 (C3) : fenêtre réduite, tournée ou zoomée, planche ouverte : place recalculée (la hauteur est bornée en CSS).
    const win = doc.defaultView!;
    win.addEventListener("resize", place);
    onCleanup(() => win.removeEventListener("resize", place));
  });
  const tile = (c: ClassTool): JSX.Element => {
    const st = () => itemState(c.item, props.view());
    const icon = () => iconFor(c.item, st().icon);
    return (
      <button
        type="button"
        class="rb-class-tool"
        data-class-tool={c.item.id}
        aria-pressed={st().pressed === null ? undefined : st().pressed ? "true" : "false"}
        disabled={st().disabled}
        onClick={() => launch(c.item)}
        onKeyDown={(e) => onKey(tiles().indexOf(e.currentTarget), e)}
      >
        <span class="rb-class-tool-icon" aria-hidden="true"><Icon name={icon() ?? ""} /></span>
        <span class="rb-class-tool-label">{st().label}</span>
        {c.hint !== undefined ? <span class="rb-class-tool-hint">{c.hint}</span> : null}
      </button>
    );
  };
  return (
    <div ref={root} style={{ "--rb-class-cols": cols() }} class="rb-class-tools" role="dialog" aria-label="Outils de classe" data-class-tools>
      <input
        ref={field}
        type="search"
        class="rb-class-search"
        data-class-search
        aria-label="Chercher un outil"
        placeholder="Chercher un outil : minuteur, règle, fraction…"
        autocomplete="off"
        value={query()}
        onInput={(e) => search(e.currentTarget.value)}
        onKeyDown={onSearchKey}
      />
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
      <Show when={searching() && tools().length === 0}>
        <p class="rb-class-none" data-class-none role="status">Aucun outil ne correspond.</p>
      </Show>
      <For each={groups()}>
        {(g) => (
          <>
            <Show when={g.title}>
              <h3 class="rb-class-group" data-class-group>{g.title}</h3>
            </Show>
            <For each={g.tools}>{tile}</For>
          </>
        )}
      </For>
      </div>
    </div>
  );
}
