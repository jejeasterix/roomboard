import { For, Show, createSignal, onMount, type JSX } from "solid-js";
import { rowIcon } from "./help/buttons";
import { HelpPicture, HelpText, Keys } from "./help/HelpText";
import { PICTURES } from "./help/pictures";
import { Icon } from "./IconButton";
import { matches } from "./tool-search";
import "./help.css";
import { ACTIVITY_GESTURES, FIRST_GESTURES, PHOTO_GESTURES, RECORD_GESTURES, BAR_GESTURES, CHANCE_GESTURES, COVER_GESTURES, FRAME_GESTURES, GRID_GESTURES, INSTRUMENT_GESTURES, isMac, KEEP_GESTURES, MATHS_GESTURES, macKeys, SIDE_BAR_GESTURES, SHORTCUTS, WEB_GESTURES, shortcutText, TIME_GESTURES, TWO_FINGER_GESTURES, WRITE_GESTURES, type GridGesture, type Shortcut } from "./shortcuts";

/** OT91, OT93 : mentions demandées pour les images des billets (Banque centrale européenne, Banque d'Angleterre), origine du dessin
 *  des pièces en euros, et ce qui est simplifié. */
export const MONEY_SOURCE = "Billets en euros : images de la Banque centrale européenne (www.ecb.europa.eu), non modifiées. Pièces en euros : face commune, © Union européenne, redessinée à plat d'après les images de la Banque centrale européenne. Billets en livres : images © Bank of England (CC BY-NC-ND 2.0), non modifiées. Pièces britanniques, dollar, yuan, roupie, rouble et yen : dessins simplifiés propres à RoomBoard.";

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

/** OT75 : l'icône de chaque section, celle de son bouton dans l'application (« Outils » : la boîte des outils de classe). */
export const SECTION_ICONS: Readonly<Record<string, string>> = Object.freeze({
  "Gestes de base": "select", "Fichier": "file-open", "Édition": "undo", "Disposition": "bring-to-front", "Transformer": "rotate-cw-square", "Aligner": "align-start-vertical",
  "Vue": "fit", "Texte": "text", "Options": "palette", "Tableau": "table", "Pages": "dock-left", "Outils": "pen", "Présenter": "presentation",
  "Garder son travail": "save", "Deux doigts": "hand", "Outils de la grille": "grid", "Barres": "grip", "Instruments": "ruler", "Maths": "calculator",
  "Minuteur, chronomètre et horloge": "clock", "Le hasard": "dices", "Rideau, projecteur et loupe": "blinds", "Barre des pages": "dock-left",
  "Pages web et blocs de code": "globe", "Note et formes": "sticky-note", "Cadres": "frame", "Filmer le tableau": "video", "Photo": "camera", "Activités": "square-plus",
});

/** Les raccourcis, puis les gestes, dans l'ordre de la planche (OH17 : « Photo » juste avant « Activités », la dernière). */
const sections = (): readonly Section[] => [
  gestures("Gestes de base", FIRST_GESTURES),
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
  ["Sauvegarder mon environnement", "sauvegarde copie autre ordinateur emporter"],
  ["Restaurer une sauvegarde", "restauration récupérer clé USB réglages profils bibliothèque"],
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
  /** OT75 : les dessins d'une section naissent quand elle s'ouvre ; l'Aide repliée s'ouvre aussi vite qu'avant. */
  const [seen, setSeen] = createSignal<ReadonlySet<string>>(new Set());
  const see = (title: string): void => { if (!seen().has(title)) setSeen(new Set([...seen(), title])); };
  const drawn = (x: Section): boolean => searching() || seen().has(x.title);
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
          <details class="rb-help-group" {...x.attrs} open={searching()} hidden={empty(x)} onToggle={(e) => { if (e.currentTarget.open) see(x.title); }}>
            <summary onClick={() => see(x.title)}>
              <Icon name={SECTION_ICONS[x.title] ?? ""} />
              <h3>{x.title}</h3>
            </summary>
            <ul>
              <For each={shortcutsOf(x)}>
                {(r) => (
                  <li data-shortcut-id={r.id}>
                    <span class="rb-help-row"><Show when={rowIcon(r.id)}>{(name) => <Icon name={name()} />}</Show>{r.label}</span>
                    <Keys text={shortcutText(r.id, isMac()) ?? ""} />
                  </li>
                )}
              </For>
              <For each={gesturesOf(x)}>
                {(g) => (
                  <li data-gesture-id={g.id}>
                    <Show when={drawn(x) && PICTURES[g.id]}>{(marks) => <HelpPicture marks={marks()} />}</Show>
                    <span class="rb-help-name">{g.label}</span>
                    <span class="rb-help-touch"><HelpText text={g.touch} id={g.id} /></span>
                    <Keys text={macKeys(g.keys, isMac())} />
                  </li>
                )}
              </For>
            </ul>
          </details>
        )}
      </For>
      <p class="rb-help-source" data-help-source>{MONEY_SOURCE}</p>
    </section>
  );
}
