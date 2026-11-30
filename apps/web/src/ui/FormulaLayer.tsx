// Éditeur de formule (OH46 M4, cadrage #26 à #29, DA-3, H16) : calque DOM dans `.rb-stages`. Un cadre au point touché, le
// clavier de maths de MathLive en bas de l'écran (trois onglets, touches de 64 px) ; « Terminé » ou Échap rendent la formule
// en image (`kit.render`) et la passent à `finish`, qui la pose (une étape). MathLive n'est chargé qu'ici, à l'ouverture.
import { Show, createSignal, onCleanup, onMount, type JSX } from "solid-js";
import type { FormulaField, FormulaKitLoader, RenderedFormula } from "../formula/kit";

export const FORMULA_LABEL = "Formule";
export const DONE_LABEL = "Terminé";
export const FORMULA_LOAD_ERROR = "La formule ne s'est pas ouverte.";
/** Marge entre le cadre et le clavier de maths, px. */
const GAP = 16;

export interface FormulaAskView {
  /** Point touché, px du conteneur `mount` (centre visé du cadre). */
  readonly at: { readonly x: number; readonly y: number };
  /** Source à rouvrir ; "" pour une formule neuve. */
  readonly source: string;
}

export interface FormulaLayerProps {
  readonly load: FormulaKitLoader;
  readonly mount: HTMLElement;
  readonly ask: FormulaAskView;
  /** Taille et couleur du texte courant (la formule se pose comme un texte). */
  readonly size: number;
  readonly color: string;
  /** Formule rendue (null : vide, rien à poser) ; la source va avec. */
  finish(rendered: RenderedFormula | null, source: string): void;
  notify(text: string): void;
}

export function FormulaLayer(props: FormulaLayerProps): JSX.Element {
  let root: HTMLDivElement | undefined;
  let host: HTMLDivElement | undefined;
  let field: FormulaField | null = null;
  let done = false;
  const [pos, setPos] = createSignal({ x: props.ask.at.x, y: props.ask.at.y });
  const [ready, setReady] = createSignal(false);

  /** Cadre centré sur le point touché, gardé dans le conteneur et au-dessus du clavier de maths. */
  const place = (): void => {
    if (root === undefined) return;
    const m = props.mount.getBoundingClientRect();
    const w = root.offsetWidth;
    const h = root.offsetHeight;
    const kbTop = field?.keyboardTop() ?? null;
    const floor = (kbTop === null ? m.bottom : Math.min(m.bottom, kbTop)) - m.top - GAP;
    const x = Math.min(Math.max(GAP, props.ask.at.x - w / 2), Math.max(GAP, m.width - w - GAP));
    const y = Math.max(GAP, Math.min(props.ask.at.y - h / 2, floor - h));
    setPos({ x, y });
  };

  const finish = async (): Promise<void> => {
    if (done || field === null) return;
    done = true;
    const source = field.value();
    const kit = await props.load();
    let rendered: RenderedFormula | null = null;
    try {
      rendered = await kit.render(source, props.size, props.color);
    } catch (e) {
      props.notify(`${FORMULA_LOAD_ERROR} ${e instanceof Error ? e.message : String(e)}`);
    }
    props.finish(rendered, source);
  };

  onMount(() => {
    void props
      .load()
      .then((kit) => {
        if (done || host === undefined) return;
        field = kit.mount(host, props.ask.source);
        field.onKeyboard(place);
        field.showKeyboard();
        field.focus();
        place();
        // Le champ ne prend le focus qu'une fois rendu : repris à l'image suivante, puis l'éditeur est dit prêt.
        requestAnimationFrame(() => {
          field?.focus();
          setReady(true);
          place();
        });
      })
      .catch((e: unknown) => {
        props.notify(`${FORMULA_LOAD_ERROR} ${e instanceof Error ? e.message : String(e)}`);
        done = true;
        props.finish(null, props.ask.source);
      });
  });
  onCleanup(() => {
    field?.destroy();
    field = null;
  });

  // Échap termine (capture : avant MathLive) ; toute touche reste dans l'éditeur (ni outil, ni raccourci de la page).
  const onKeyCapture = (e: KeyboardEvent): void => {
    if (e.key !== "Escape" || e.isComposing) return;
    e.preventDefault();
    e.stopPropagation();
    void finish();
  };
  const ref = (el: HTMLDivElement): void => {
    root = el;
    el.addEventListener("keydown", onKeyCapture, { capture: true });
    onCleanup(() => el.removeEventListener("keydown", onKeyCapture, { capture: true }));
  };

  // Monté dans `.rb-stages` (au-dessus de la scène), comme la calculatrice : sinon la scène prend les toucher.
  const el = (
    <div
      ref={ref}
      class="rb-formula"
      data-formula
      data-ready={ready() ? "1" : "0"}
      role="dialog"
      aria-label={FORMULA_LABEL}
      style={{ left: `${pos().x}px`, top: `${pos().y}px` }}
      onKeyDown={(e) => e.stopPropagation()}
      onKeyUp={(e) => e.stopPropagation()}
      onPointerDown={(e) => e.stopPropagation()}
    >
      <div ref={host} class="rb-formula-field" data-formula-field />
      <Show when={ready()}>
        <button type="button" class="rb-formula-done" data-formula-done onClick={() => void finish()}>
          {DONE_LABEL}
        </button>
      </Show>
    </div>
  ) as HTMLDivElement;
  props.mount.append(el);
  onCleanup(() => el.remove());
  return null;
}
