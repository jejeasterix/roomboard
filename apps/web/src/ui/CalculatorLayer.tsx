// Calculatrice (OH46, #14, #20 à #23b, DA-5) : calque DOM dans `.rb-stages`, déplaçable par sa barre (doigt, souris, clavier),
// touches de 64 px, calcul fait par le cœur seul (`Calculator`). « Poser sur la page », Ctrl+Entrée et le glisser du calcul
// affiché posent un texte ordinaire (`place`) ; le calque lui-même ne touche pas au document.
import { For, createMemo, createSignal, onCleanup, type JSX } from "solid-js";
import { CALC_KEYS, EMPTY_CALC, calcKeyOf, placedText, pressKey, type CalcCommand, type CalcState } from "../calculator/calc-state";
import { displayExpr, formatNumber } from "../calculator/format";
import { calcMessage, type Calculator } from "../core/calculator";
import type { Point } from "../platform/files";
import type { Box } from "./island-place";
import { Icon } from "./IconButton";
import { nudge } from "./island-place";
import { clearInHost, windowMovers } from "./tool-window";
import { startPointerGesture } from "./pointer-gesture";
import { startResourceDrag } from "./resource-drag";

export const CALCULATOR_LABEL = "Calculatrice";
export const CALC_GRIP_LABEL = "Déplacer la calculatrice";
export const PLACE_LABEL = "Poser sur la page";
export const CLOSE_LABEL = "Fermer";

/** Taille de repli (avant mesure) : 4 touches de 64 px, écarts et marges ; hauteur : barre, affichage, 6 rangées, bouton. */
const FALLBACK_W = 288;
const FALLBACK_H = 640;

export interface CalculatorLayerProps {
  readonly calculator: Calculator;
  readonly mount: HTMLElement;
  /** Place de l'onglet (coin haut gauche, px de `mount`) ; nulle : centre du conteneur. */
  readonly start: Point | null;
  /** OJ7-R2 : rang montré dans la tête et lu (« Calculatrice 2 ») quand plusieurs sont ouvertes ; absent : « Calculatrice » seul. */
  readonly rank?: number;
  /** OJ7-R2 : sans place retenue, place rangée à côté des autres fenêtres ouvertes, une fois la calculatrice posée et mesurée
   *  (`self` : elle-même, à écarter ; `size` : sa taille réelle). Absent : le centre. */
  arrange?(self: HTMLElement, size: Box): Point;
  moved(p: Point): void;
  /** Place de départ, une fois bornée à la scène : la calculatrice suivante s'y décale. */
  placed?(p: Point): void;
  place(text: string, at: { x: number; y: number } | null): boolean;
  close(refocus: boolean): void;
}

export function CalculatorLayer(props: CalculatorLayerProps): JSX.Element {
  const [state, setState] = createSignal<CalcState>(EMPTY_CALC);
  let el: HTMLDivElement | undefined;
  /** Même règle que `FormatRow` : l'appui sur une touche ne lui donne pas le focus (Entrée rejouerait le bouton) ; Tab reste possible.
   *  Le focus revient à la calculatrice : resté sur un outil de la barre, il irait à la scène (`watchStageFocus`) et les chiffres
   *  choisiraient un outil. Le calque est dans `.rb-stages` : `watchStageFocus` ne le reprend pas ensuite. */
  const keep = (e: Event): void => {
    e.preventDefault();
    el?.focus({ preventScroll: true });
  };

  const bounds = (): { w: number; h: number } => {
    const r = props.mount.getBoundingClientRect();
    return { w: Math.max(0, r.width - (el?.offsetWidth || FALLBACK_W)), h: Math.max(0, r.height - (el?.offsetHeight || FALLBACK_H)) };
  };
  const clamp = (p: Point): Point => {
    const b = bounds();
    return { x: Math.min(Math.max(0, p.x), b.w), y: Math.min(Math.max(0, p.y), b.h) };
  };
  /** OJ7-R3 : hors du panneau d'options et de la rangée des couleurs (lâcher au doigt, flèche dans son sens). */
  const clear = (p: Point, dir?: { dx: number; dy: number }): Point => {
    if (el === undefined) return p;
    const r = clearInHost({ ...p, w: el.offsetWidth, h: el.offsetHeight }, props.mount, dir);
    return { x: r.x, y: r.y };
  };
  const label = (): string => (props.rank === undefined ? CALCULATOR_LABEL : `${CALCULATOR_LABEL} ${props.rank}`);
  /** Place retenue à l'ouverture, lue une fois : `placed` la remplace ensuite chez l'appelant. */
  const start0 = props.start;
  let home = clamp(start0 ?? { x: bounds().w / 2, y: bounds().h / 2 });
  const [pos, setPos] = createSignal<Point>(home);
  // OS13 (U3-7) : scène rétrécie : la calculatrice reste dedans.
  const onResize = (): void => void setPos(clamp(pos()));
  window.addEventListener("resize", onResize);
  onCleanup(() => window.removeEventListener("resize", onResize));
  props.placed?.(home);
  const commit = (p: Point): void => {
    setPos(p);
    props.moved(p);
  };

  const text = createMemo(() => placedText(state()));
  const result = createMemo(() => {
    const r = state().result;
    if (r === null) return { text: "", error: false };
    return r.ok ? { text: formatNumber(r.value), error: false } : { text: calcMessage(r), error: true };
  });
  const run = (c: CalcCommand): void => {
    if (c.kind === "close") props.close(true);
    else if (c.kind === "place") {
      const t = text();
      if (t !== null) props.place(t, null);
    } else setState((s) => pressKey(s, c, props.calculator));
  };

  const onKey = (e: KeyboardEvent): void => {
    // Les chiffres et lettres de la calculatrice ne choisissent pas d'outil ; Ctrl et ⌘ (annuler…) remontent.
    if (!e.ctrlKey && !e.metaKey) e.stopPropagation();
    if (e.isComposing) return;
    // Entrée sur un bouton focalisé reste au bouton, sauf Ctrl+Entrée (pose).
    if (e.key === "Enter" && !e.ctrlKey && !e.metaKey && e.target instanceof HTMLButtonElement) return;
    const c = calcKeyOf(e);
    if (c === null) return;
    // Même avec Ctrl : la commande est à la calculatrice, le moteur ne la voit pas (Ctrl+Entrée ne change pas la sélection).
    e.stopPropagation();
    e.preventDefault();
    run(c);
  };
  const onGripKey = (e: KeyboardEvent): void => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key === "Home") {
      e.preventDefault();
      e.stopPropagation();
      commit(home);
      return;
    }
    const n = nudge(pos(), e.key, e.shiftKey);
    if (n === null) return;
    e.preventDefault();
    e.stopPropagation();
    commit(clear(clamp(n), { dx: n.x - pos().x, dy: n.y - pos().y }));
  };
  const onGripDown = (e: PointerEvent): void => {
    const p0 = pos();
    const x0 = e.clientX;
    const y0 = e.clientY;
    let last = p0;
    startPointerGesture(e, {
      move: (m) => {
        last = clamp({ x: p0.x + m.clientX - x0, y: p0.y + m.clientY - y0 });
        setPos(last);
      },
      finish: (u, dragged) => {
        if (u === null || !dragged) {
          setPos(p0);
          return;
        }
        commit(clear(last));
      },
    });
  };
  const onDisplayDown = (e: PointerEvent): void => {
    const t = text();
    if (t === null) return;
    startResourceDrag(e, (at) => void props.place(t, at), { label: t, accept: () => true });
  };

  el = (
    <div class="rb-calculator" role="dialog" aria-label={label()} data-calculator tabIndex={-1} style={{ left: `${pos().x}px`, top: `${pos().y}px` }} on:keydown={onKey}>
      <div class="rb-calculator-head">
        <button type="button" class="rb-calculator-grip" data-calc-grip aria-label={props.rank === undefined ? CALC_GRIP_LABEL : `${CALC_GRIP_LABEL} ${props.rank}`} on:pointerdown={onGripDown} on:keydown={onGripKey}>
          <span aria-hidden="true">{label()}</span>
        </button>
        <button type="button" class="rb-calculator-close" data-calc-close aria-label={CLOSE_LABEL} onClick={() => props.close(true)}>
          <Icon name="close" />
        </button>
      </div>
      <div class="rb-calculator-display" data-calc-display on:pointerdown={onDisplayDown}>
        <div data-calc-expr>{displayExpr(state().input)}</div>
        <div data-calc-result role="status" data-error={result().error ? "1" : undefined}>{result().text}</div>
      </div>
      <div class="rb-calculator-keys" onPointerDown={keep} onMouseDown={keep}>
        <For each={CALC_KEYS}>
          {(k) => (
            <button type="button" data-calc-key={k.label} aria-label={k.name} onClick={() => run(k.key)}>
              {k.label}
            </button>
          )}
        </For>
      </div>
      <button type="button" class="rb-calculator-place" data-calc-place onPointerDown={keep} onMouseDown={keep} disabled={text() === null} onClick={() => run({ kind: "place" })}>
        {PLACE_LABEL}
      </button>
    </div>
  ) as HTMLDivElement;
  props.mount.append(el);
  windowMovers.set(el, (p) => void setPos(clamp(p)));
  // OJ7-R2 : sans place retenue, rangée à côté des autres fenêtres d'après sa taille réelle (elle n'est pas visible avant ce tour).
  if (start0 === null && props.arrange !== undefined) {
    home = clamp(props.arrange(el, { w: el.offsetWidth || FALLBACK_W, h: el.offsetHeight || FALLBACK_H }));
    setPos(home);
    props.placed?.(home);
  }
  onCleanup(() => el?.remove());
  el.focus();
  return null;
}
