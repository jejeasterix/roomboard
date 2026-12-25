import { For, onMount, type JSX } from "solid-js";
import { ACTIVITY_GESTURES, PHOTO_GESTURES, RECORD_GESTURES, BAR_GESTURES, CHANCE_GESTURES, COVER_GESTURES, FRAME_GESTURES, GRID_GESTURES, INSTRUMENT_GESTURES, isMac, KEEP_GESTURES, MATHS_GESTURES, macKeys, SIDE_BAR_GESTURES, SHORTCUTS, WEB_GESTURES, shortcutText, TIME_GESTURES, WRITE_GESTURES, type GridGesture, type Shortcut } from "./shortcuts";

export interface HelpPanelProps {
  close(): void;
}

/** Les raccourcis de la table unique `shortcuts.ts`, par groupe dans l'ordre de la table (aucune liste recopiée ici). */
/** Une section de gestes : libellé, geste au doigt, touches (Ctrl devient ⌘ sur Mac). */
function GestureSection(props: { readonly title: string; readonly rows: readonly GridGesture[]; readonly attrs: Record<string, string> }): JSX.Element {
  return (
    <div class="rb-help-group" {...props.attrs}>
      <h3>{props.title}</h3>
      <ul>
        <For each={props.rows}>
          {(g) => (
            <li data-gesture-id={g.id}>
              <span>{g.label}</span>
              <span class="rb-help-touch">{g.touch}</span>
              <kbd>{macKeys(g.keys, isMac())}</kbd>
            </li>
          )}
        </For>
      </ul>
    </div>
  );
}

export function groupedShortcuts(list: readonly Shortcut[] = SHORTCUTS): ReadonlyArray<readonly [string, readonly Shortcut[]]> {
  const groups = new Map<string, Shortcut[]>();
  for (const s of list) groups.set(s.group, [...(groups.get(s.group) ?? []), s]);
  return [...groups];
}

/** Aide — raccourcis (H4) : ouverte par « ? » ou le menu ☰ ; « Fermer » la ferme ; Échap, par l'écoute de l'App (T41). */
export function HelpPanel(props: HelpPanelProps): JSX.Element {
  let root: HTMLElement | undefined;
  onMount(() => root?.focus());
  return (
    <section
      ref={root}
      class="rb-help-panel"
      data-panel="aide"
      aria-label="Aide — raccourcis"
      tabindex="-1"
    >
      <header class="rb-help-head">
        <h2>Aide — raccourcis</h2>
        <button type="button" class="rb-help-close" data-help-close onClick={() => props.close()}>
          Fermer
        </button>
      </header>
      <For each={groupedShortcuts()}>
        {([group, rows]) => (
          <div class="rb-help-group" data-group={group}>
            <h3>{group}</h3>
            <ul>
              <For each={rows}>
                {(s) => (
                  <li data-shortcut-id={s.id}>
                    <span>{s.label}</span>
                    <kbd>{shortcutText(s.id, isMac())}</kbd>
                  </li>
                )}
              </For>
            </ul>
          </div>
        )}
      </For>
      <GestureSection title="Garder son travail" rows={KEEP_GESTURES} attrs={{ "data-group": "Garder son travail" }} />
      <GestureSection title="Outils de la grille" rows={GRID_GESTURES} attrs={{ "data-grid-gestures": "" }} />
      <GestureSection title="Barres" rows={BAR_GESTURES} attrs={{ "data-bar-gestures": "" }} />
      <GestureSection title="Instruments" rows={INSTRUMENT_GESTURES} attrs={{ "data-group": "Instruments" }} />
      <GestureSection title="Maths" rows={MATHS_GESTURES} attrs={{ "data-group": "Maths" }} />
      <GestureSection title="Minuteur, chronomètre et horloge" rows={TIME_GESTURES} attrs={{ "data-group": "Le temps" }} />
      <GestureSection title="Le hasard" rows={CHANCE_GESTURES} attrs={{ "data-group": "Le hasard" }} />
      <GestureSection title="Rideau, projecteur et loupe" rows={COVER_GESTURES} attrs={{ "data-group": "Rideau, projecteur et loupe" }} />
      <GestureSection title="Barre des pages" rows={SIDE_BAR_GESTURES} attrs={{ "data-group": "Barre des pages" }} />
      <GestureSection title="Pages web et blocs de code" rows={WEB_GESTURES} attrs={{ "data-group": "Pages web et blocs de code" }} />
      <GestureSection title="Note et formes" rows={WRITE_GESTURES} attrs={{ "data-group": "Note et formes", "data-write-gestures": "" }} />
      <GestureSection title="Cadres" rows={FRAME_GESTURES} attrs={{ "data-group": "Cadres" }} />
      {/* OH17 : juste avant Activités, qui reste la dernière (OI82). */}
      {/* OJ61 : juste avant la Photo, qui reste juste avant Activités (OH17). */}
      <GestureSection title="Enregistrer en vidéo" rows={RECORD_GESTURES} attrs={{ "data-group": "Enregistrer en vidéo" }} />
      <GestureSection title="Photo" rows={PHOTO_GESTURES} attrs={{ "data-group": "Photo" }} />
      <GestureSection title="Activités" rows={ACTIVITY_GESTURES} attrs={{ "data-group": "Activités" }} />
    </section>
  );
}
