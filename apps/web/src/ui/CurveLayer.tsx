// OK16 (M15) : panneau « Courbes », calque DOM de `.rb-stages` comme la calculatrice. Doigt d'abord : boutons de 48 px
// (x, ², √, ( ), Tracer, Modifier, Masquer, Effacer) ; clavier ensuite : le champ prend le clavier, Entrée trace, Tab
// passe aux courbes de la page, Échap ferme. Le panneau ne touche pas au document : il appelle `trace`, `hide`, `remove`.
import { For, Index, Show, createSignal, onCleanup, type JSX } from "solid-js";
import type { Curve } from "../curves/curve-model";
import { Icon } from "./IconButton";

export const CURVES_LABEL = "Courbes";
export const TRACE_LABEL = "Tracer";
export const MODIFY_LABEL = "Modifier";
const CLOSE_LABEL = "Fermer";
/** Touches d'écriture : ce qu'elles insèrent au curseur du champ, et leur nom lu. */
export const CURVE_KEYS: readonly { readonly text: string; readonly name: string }[] = Object.freeze([
  { text: "x", name: "x" },
  { text: "²", name: "au carré" },
  { text: "√", name: "racine carrée" },
  { text: "(", name: "parenthèse ouvrante" },
  { text: ")", name: "parenthèse fermante" },
]);

export interface CurveLayerProps {
  readonly mount: HTMLElement;
  /** Courbes de la page montrée (relues à chaque changement du document). */
  curves(): readonly Curve[];
  /** Nom de la prochaine courbe (« f », « g »…). */
  nextName(): string;
  /** Trace `input`, ou remplace la courbe de texte `editing` ; rend null ou la phrase de l'erreur. */
  trace(input: string, editing: string | null): string | null;
  hide(c: Curve, hidden: boolean): void;
  remove(c: Curve): void;
  close(refocus: boolean): void;
}

export function CurveLayer(props: CurveLayerProps): JSX.Element {
  const [message, setMessage] = createSignal("");
  const [editing, setEditing] = createSignal<Curve | null>(null);
  let input: HTMLInputElement | undefined;
  let el: HTMLDivElement | undefined;

  /** Insère au curseur sans voler le focus du champ (l'appui sur une touche ne prend pas le focus). */
  const keep = (e: Event): void => e.preventDefault();
  const insert = (t: string): void => {
    if (input === undefined) return;
    const a = input.selectionStart ?? input.value.length;
    const b = input.selectionEnd ?? a;
    input.value = input.value.slice(0, a) + t + input.value.slice(b);
    input.setSelectionRange(a + t.length, a + t.length);
    input.focus();
  };
  const trace = (): void => {
    if (input === undefined) return;
    const err = props.trace(input.value, editing()?.label ?? null);
    setMessage(err ?? "");
    if (err === null) {
      input.value = "";
      setEditing(null);
    }
    input.focus();
  };
  const modify = (c: Curve): void => {
    setEditing(c);
    setMessage("");
    if (input !== undefined) {
      input.value = c.expr;
      input.focus();
      input.select();
    }
  };
  const onKey = (e: KeyboardEvent): void => {
    // Les lettres du champ ne choisissent pas d'outil ; Ctrl et ⌘ (annuler…) remontent.
    if (!e.ctrlKey && !e.metaKey) e.stopPropagation();
    if (e.isComposing) return;
    if (e.key === "Escape") {
      e.preventDefault();
      props.close(true);
    } else if (e.key === "Enter" && e.target === input) {
      e.preventDefault();
      trace();
    }
  };
  const prefix = (): string => `${editing()?.name ?? props.nextName()}(x) =`;

  el = (
    <div class="rb-curves" role="dialog" aria-label={CURVES_LABEL} data-curves tabIndex={-1} on:keydown={onKey}>
      <div class="rb-curves-head">
        <span class="rb-curves-title">{CURVES_LABEL}</span>
        <button type="button" class="rb-curves-close" data-curves-close aria-label={CLOSE_LABEL} onClick={() => props.close(true)}>
          <Icon name="close" />
        </button>
      </div>
      <label class="rb-curves-field">
        <span data-curve-prefix>{prefix()}</span>
        <input ref={input} data-curve-input type="text" inputmode="text" autocomplete="off" spellcheck={false} placeholder="2x + 1" aria-label={`Courbe ${prefix()}`} />
      </label>
      <div class="rb-curves-keys" onPointerDown={keep} onMouseDown={keep}>
        <For each={CURVE_KEYS}>
          {(k) => (
            <button type="button" data-curve-key={k.text} aria-label={k.name} onClick={() => insert(k.text)}>
              {k.text}
            </button>
          )}
        </For>
      </div>
      <button type="button" class="rb-curves-trace" data-curve-trace onPointerDown={keep} onMouseDown={keep} onClick={trace}>
        {editing() === null ? TRACE_LABEL : MODIFY_LABEL}
      </button>
      <div class="rb-curves-message" role="status" data-curve-message>
        {message()}
      </div>
      <Show when={props.curves().length > 0}>
        {/* Index, pas For : chaque écriture relit des courbes neuves ; les rangées restent, le focus clavier aussi. */}
        <ul class="rb-curves-list" data-curve-list>
          <Index each={props.curves()}>
            {(c) => (
              <li data-curve={c().name} data-hidden={c().hidden ? "1" : undefined}>
                <button type="button" class="rb-curves-name" data-curve-edit aria-label={`${MODIFY_LABEL} ${c().name}(x) = ${c().expr}`} onClick={() => modify(c())}>
                  <span class="rb-curves-dot" style={{ background: c().color }} aria-hidden="true" />
                  {`${c().name}(x) = ${c().expr}`}
                </button>
                <button type="button" data-curve-hide aria-label={c().hidden ? `Afficher ${c().name}` : `Masquer ${c().name}`} aria-pressed={c().hidden} onClick={() => props.hide(c(), !c().hidden)}>
                  <Icon name={c().hidden ? "eye" : "eye-off"} />
                </button>
                <button type="button" data-curve-remove aria-label={`Effacer ${c().name}`} onClick={() => props.remove(c())}>
                  <Icon name="trash" />
                </button>
              </li>
            )}
          </Index>
        </ul>
      </Show>
    </div>
  ) as HTMLDivElement;
  props.mount.append(el);
  onCleanup(() => el?.remove());
  input?.focus();
  return null;
}
