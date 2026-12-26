import { For, Show, createSignal, onMount, type JSX } from "solid-js";
import { matches } from "./tool-search";
import { ACTIVITY_GESTURES, PHOTO_GESTURES, RECORD_GESTURES, BAR_GESTURES, CHANCE_GESTURES, COVER_GESTURES, FRAME_GESTURES, GRID_GESTURES, INSTRUMENT_GESTURES, isMac, KEEP_GESTURES, MATHS_GESTURES, macKeys, SIDE_BAR_GESTURES, SHORTCUTS, WEB_GESTURES, shortcutText, TIME_GESTURES, TWO_FINGER_GESTURES, WRITE_GESTURES, type GridGesture, type Shortcut } from "./shortcuts";

export interface HelpPanelProps {
  close(): void;
}

export function groupedShortcuts(list: readonly Shortcut[] = SHORTCUTS): ReadonlyArray<readonly [string, readonly Shortcut[]]> {
  const groups = new Map<string, Shortcut[]>();
  for (const s of list) groups.set(s.group, [...(groups.get(s.group) ?? []), s]);
  return [...groups];
}

interface Section {
  readonly title: string;
  readonly attrs: Record<string, string>;
  readonly shortcuts?: readonly Shortcut[];
  readonly gestures?: readonly GridGesture[];
}
const gestures = (title: string, rows: readonly GridGesture[], attrs: Record<string, string> = { "data-group": title }): Section => ({ title, gestures: rows, attrs });

/** Les raccourcis, puis les gestes, dans l'ordre de la planche (OH17 : « Photo » juste avant « Activités », la dernière). */
const sections = (): readonly Section[] => [
  ...groupedShortcuts().map(([group, rows]): Section => ({ title: group, shortcuts: rows, attrs: { "data-group": group } })),
  gestures("Garder son travail", KEEP_GESTURES),
  gestures("Deux doigts", TWO_FINGER_GESTURES),
  gestures("Outils de la grille", GRID_GESTURES, { "data-grid-gestures": "" }),
  gestures("Barres", BAR_GESTURES, { "data-bar-gestures": "" }),
  gestures("Instruments", INSTRUMENT_GESTURES),
  gestures("Maths", MATHS_GESTURES),
  gestures("Minuteur, chronomètre et horloge", TIME_GESTURES, { "data-group": "Le temps" }),
  gestures("Le hasard", CHANCE_GESTURES),
  gestures("Rideau, projecteur et loupe", COVER_GESTURES),
  gestures("Barre des pages", SIDE_BAR_GESTURES),
  gestures("Pages web et blocs de code", WEB_GESTURES),
  gestures("Note et formes", WRITE_GESTURES, { "data-group": "Note et formes", "data-write-gestures": "" }),
  gestures("Cadres", FRAME_GESTURES),
  gestures("Filmer le tableau", RECORD_GESTURES),
  gestures("Photo", PHOTO_GESTURES),
  gestures("Activités", ACTIVITY_GESTURES),
];

/** OT58, OT37 : l'Aide dit « Stylo » et « Filmer » ; un enseignant cherche aussi ces mots-là. */
const ALSO: ReadonlyArray<readonly [string, string]> = [
  // vocabulaire : mot cherché par l'enseignant, jamais montré
  ["Stylo", "crayon"],
  ["Filmer", "enregistrer la vidéo"],
];
const answers = (query: string, ...parts: readonly string[]): boolean => {
  const text = parts.join(" ");
  return matches(query, [text, ...ALSO.filter(([said]) => text.includes(said)).map(([, word]) => word)].join(" "));
};

/** Aide — raccourcis (H4) : ouverte par « ? » ou le menu ☰ ; « Fermer » la ferme ; Échap, par l'écoute de l'App (T41).
 *  OT58 (C14) : un champ de recherche et des sections repliées. */
export function HelpPanel(props: HelpPanelProps): JSX.Element {
  let root: HTMLElement | undefined;
  const [query, setQuery] = createSignal("");
  const searching = () => query().trim() !== "";
  const all = sections();
  const shortcutsOf = (x: Section): readonly Shortcut[] => (x.shortcuts ?? []).filter((r) => answers(query(), x.title, r.label, shortcutText(r.id, isMac()) ?? ""));
  const gesturesOf = (x: Section): readonly GridGesture[] => (x.gestures ?? []).filter((g) => answers(query(), x.title, g.label, g.touch, macKeys(g.keys, isMac())));
  const empty = (x: Section): boolean => shortcutsOf(x).length + gesturesOf(x).length === 0;
  onMount(() => root?.focus());
  const onSearchKey = (e: KeyboardEvent): void => {
    if (e.key !== "Escape" || query() === "") return;
    e.preventDefault();
    e.stopPropagation();
    setQuery("");
  };
  return (
    <section
      ref={root}
      class="rb-help-panel"
      data-panel="aide"
      aria-label="Aide — raccourcis"
      tabindex="-1"
    >
      <div class="rb-help-top">
        <header class="rb-help-head">
          <h2>Aide — raccourcis</h2>
          <button type="button" class="rb-help-close" data-help-close onClick={() => props.close()}>
            Fermer
          </button>
        </header>
        <input
          type="search"
          class="rb-help-search"
          data-help-search
          aria-label="Chercher dans l'aide"
          placeholder="Chercher dans l'aide : copier, page, minuteur…"
          autocomplete="off"
          value={query()}
          onInput={(e) => {
            setQuery(e.currentTarget.value);
            // Une recherche se lit depuis le haut.
            const scroller = root?.parentElement;
            if (scroller) scroller.scrollTop = 0;
          }}
          onKeyDown={onSearchKey}
        />
      </div>
      <Show when={searching() && all.every(empty)}>
        <p class="rb-help-none" data-help-none role="status">Rien ne correspond dans l'aide.</p>
      </Show>
      <For each={all}>
        {(x) => (
          <details class="rb-help-group" {...x.attrs} open={searching()} hidden={empty(x)}>
            <summary>
              <h3>{x.title}</h3>
            </summary>
            <ul>
              <For each={shortcutsOf(x)}>
                {(r) => (
                  <li data-shortcut-id={r.id}>
                    <span>{r.label}</span>
                    <kbd>{shortcutText(r.id, isMac())}</kbd>
                  </li>
                )}
              </For>
              <For each={gesturesOf(x)}>
                {(g) => (
                  <li data-gesture-id={g.id}>
                    <span>{g.label}</span>
                    <span class="rb-help-touch">{g.touch}</span>
                    <kbd>{macKeys(g.keys, isMac())}</kbd>
                  </li>
                )}
              </For>
            </ul>
          </details>
        )}
      </For>
    </section>
  );
}
