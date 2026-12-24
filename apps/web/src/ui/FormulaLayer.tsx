// Éditeur de formule (OH46 M4, cadrage #26 à #29, DA-3, H16) : calque DOM dans `.rb-stages`. Un cadre au point touché, le
// clavier de maths de MathLive en bas de l'écran (trois onglets, touches de 64 px) ; « Terminé » ou Échap rendent la formule
// en image (`kit.render`) et la passent à `place`, qui la pose (une étape). MathLive n'est chargé qu'ici, à l'ouverture.
// OS6 : le cadre ne se ferme qu'une fois la formule posée ; un échec laisse la saisie et montre « Abandonner ».
import { Show, createSignal, onCleanup, onMount, type JSX } from "solid-js";
import { CORE_DOWN_MESSAGE, isCorePanic } from "../core/panic";
import type { FormulaField, FormulaKitLoader, RenderedFormula } from "../formula/kit";

export const FORMULA_LABEL = "Formule";
export const DONE_LABEL = "Terminé";
export const ABANDON_LABEL = "Abandonner";
export const FORMULA_PLACE_ERROR = "La formule n'a pas pu être posée.";
/** Attente (chargement, rendu, pose) au-delà de laquelle « Abandonner » paraît, ms. */
export const STUCK_MS = 2000;
export const FORMULA_LOAD_ERROR = "La formule ne s'est pas ouverte.";
/** Marge entre le cadre et le clavier de maths, px. */
const GAP = 16;

export interface FormulaAskView {
  /** Point touché, px du conteneur `mount` (centre visé du cadre). */
  readonly at: { readonly x: number; readonly y: number };
  /** Source à rouvrir ; "" pour une formule neuve. */
  readonly source: string;
  /** Saisie en cours quand le calque a été démonté (annotation) ; reprise au remontage. */
  readonly draft?: string;
}

export interface FormulaLayerProps {
  readonly load: FormulaKitLoader;
  readonly mount: HTMLElement;
  readonly ask: FormulaAskView;
  /** Taille et couleur du texte courant (la formule se pose comme un texte). */
  readonly size: number;
  readonly color: string;
  /** Formule rouverte dont la couleur a été changée : rendue même si la source est la même. */
  readonly recolored: boolean;
  /** Pose la formule rendue, tant que `wanted` est vrai ; rejetée, le cadre reste ouvert avec la saisie. */
  place(rendered: RenderedFormula, wanted: () => boolean): Promise<void>;
  /** Fin de l'éditeur (posée, vide, inchangée ou abandonnée). */
  close(): void;
  /** Calque démonté sans fin d'édition : la saisie en cours. */
  leave(draft: string): void;
  notify(text: string): void;
}

export function FormulaLayer(props: FormulaLayerProps): JSX.Element {
  let root: HTMLDivElement | undefined;
  let host: HTMLDivElement | undefined;
  let field: FormulaField | null = null;
  let done = false;
  let busy = false;
  let late: ReturnType<typeof setTimeout> | undefined;
  const [pos, setPos] = createSignal({ x: props.ask.at.x, y: props.ask.at.y });
  const [ready, setReady] = createSignal(false);
  const [stuck, setStuck] = createSignal(false);
  /** Échec de la pose, dit dans le cadre : le clavier de maths cache les avis de la page. */
  const [failure, setFailure] = createSignal<string | null>(null);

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

  const offerExit = (): void => {
    setStuck(true);
    place();
  };
  const close = (): void => {
    if (done) return;
    done = true;
    props.close();
  };

  const finish = async (): Promise<void> => {
    if (done || busy) return;
    if (field === null) return close(); // MathLive n'est pas encore là : Échap sort
    const source = field.value();
    if (source === props.ask.source && !props.recolored) return close();
    const { size, color } = props;
    busy = true;
    setFailure(null);
    late = setTimeout(offerExit, STUCK_MS);
    try {
      const rendered = await (await props.load()).render(source, size, color);
      if (done) return;
      if (rendered !== null) await props.place(rendered, () => !done);
    } catch (e) {
      if (!done) {
        setFailure(`${FORMULA_PLACE_ERROR} ${isCorePanic(e) ? CORE_DOWN_MESSAGE : e instanceof Error ? e.message : String(e)}`);
        offerExit();
        field?.focus();
      }
      if (isCorePanic(e)) throw e; // le filet de la page (`crash-notice.ts`) dit quoi enregistrer
      return;
    } finally {
      clearTimeout(late);
      busy = false;
    }
    close(); // hors du `try` : une erreur de fermeture n'est pas un échec de pose, elle ne se tait pas
  };

  // Le cadre grandit avec la frappe (« Terminé » sortait de l'écran), et l'iPad se tourne.
  const resized = typeof ResizeObserver === "function" ? new ResizeObserver(() => place()) : null;
  onCleanup(() => resized?.disconnect());
  onMount(() => {
    if (root !== undefined) resized?.observe(root);
    resized?.observe(props.mount);
    root?.focus(); // MathLive pas encore là : Échap doit arriver au cadre, pas à la page
    late = setTimeout(offerExit, STUCK_MS);
    void props
      .load()
      .then((kit) => {
        if (done || host === undefined) return;
        clearTimeout(late);
        setStuck(false);
        field = kit.mount(host, props.ask.draft ?? props.ask.source);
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
        if (done) return;
        props.notify(`${FORMULA_LOAD_ERROR} ${e instanceof Error ? e.message : String(e)}`);
        close();
      });
  });
  onCleanup(() => {
    clearTimeout(late);
    if (!done && field !== null) props.leave(field.value());
    done = true;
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
      tabindex="-1"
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
      <Show when={stuck()}>
        <button type="button" class="rb-formula-done rb-formula-abandon" data-formula-abandon onClick={close}>
          {ABANDON_LABEL}
        </button>
      </Show>
      <Show when={failure()}>{(text) => <p class="rb-formula-error" role="alert">{text()}</p>}</Show>
    </div>
  ) as HTMLDivElement;
  props.mount.append(el);
  onCleanup(() => el.remove());
  return null;
}
