/** Feuille « Page web » (OI69) : une adresse ou un code d'intégration, posé au centre de la vue. Entrée pose, Échap annule ;
 *  le bouton « Coller » lit le presse-papiers (caché s'il n'existe pas) ; le focus revient au tableau à la fermeture. */
import { Show, createSignal, onCleanup, onMount, type JSX } from "solid-js";
import { Icon } from "./IconButton";
import "./web.css";

export interface WebPageSheetProps {
  /** Pose la page du texte ; null si posée, sinon le message à montrer ici. */
  place(text: string): Promise<string | null>;
  close(): void;
  /** Élément qui rend le focus (le tableau) ; absent : celui qui l'avait. */
  readonly focusBack?: () => HTMLElement | null;
}
export const WEB_SHEET_TITLE = "Page web";
export const WEB_FIELD_LABEL = "Adresse ou code d'intégration";

export function WebPageSheet(props: WebPageSheetProps): JSX.Element {
  const [message, setMessage] = createSignal<string | null>(null);
  const [busy, setBusy] = createSignal(false);
  let input: HTMLTextAreaElement | undefined;
  let back: HTMLElement | null = null;
  const canPaste = typeof navigator !== "undefined" && typeof navigator.clipboard?.readText === "function";
  onMount(() => {
    back = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    input?.focus();
  });
  const leave = (): void => {
    props.close();
    (props.focusBack?.() ?? back)?.focus?.();
  };
  const submit = async (): Promise<void> => {
    if (busy()) return;
    setBusy(true);
    try {
      const refused = await props.place(input?.value ?? "");
      if (refused === null) leave();
      else setMessage(refused);
    } finally {
      setBusy(false);
    }
  };
  const paste = async (): Promise<void> => {
    try {
      const text = await navigator.clipboard.readText();
      if (input !== undefined) input.value = text;
      setMessage(null);
      input?.focus();
    } catch {
      setMessage("Le presse-papiers n'a pas pu être lu. Collez avec Ctrl+V dans le champ.");
    }
  };
  const onKey = (e: KeyboardEvent): void => {
    if (e.isComposing) return;
    if (e.key === "Escape") {
      e.preventDefault();
      leave();
    } else if (e.key === "Enter" && !e.shiftKey && e.target === input) {
      // Entrée simple pose depuis le champ (Maj+Entrée = retour à la ligne) ; sur un bouton, Entrée l'active (Annuler, Coller, Poser).
      e.preventDefault();
      void submit();
    }
  };
  onCleanup(() => undefined);
  return (
    <div class="rb-web-sheet" data-web-sheet role="dialog" aria-label={WEB_SHEET_TITLE} onKeyDown={onKey}>
      <h2 class="rb-web-sheet-title">{WEB_SHEET_TITLE}</h2>
      <label class="rb-web-label" for="rb-web-field">{WEB_FIELD_LABEL}</label>
      <textarea id="rb-web-field" class="rb-web-field" ref={input} rows={3} spellcheck={false} onInput={() => setMessage(null)} />
      <Show when={message()}>{(m) => <p class="rb-web-message" role="alert">{m()}</p>}</Show>
      <div class="rb-web-actions">
        <Show when={canPaste}>
          <button type="button" class="rb-web-button" data-web-paste onClick={() => void paste()}>
            <Icon name="clipboard-paste" />Coller
          </button>
        </Show>
        <button type="button" class="rb-web-button" data-web-cancel onClick={leave}>Annuler</button>
        <button type="button" class="rb-web-button rb-web-primary" data-web-place onClick={() => void submit()}>
          <Icon name="globe" />Poser
        </button>
      </div>
    </div>
  );
}
