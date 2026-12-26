/**
 * Cadre des fenêtres de classe (OH15, DA-5) : barre-poignée (glissée au pointeur, flèches, Maj : grand pas, Début : place
 * de départ), croix, Échap, focus à l'ouverture, place bornée au conteneur `.rb-stages`. Les touches s'écoutent sur la
 * racine (écouteur natif, phase de bouillonnement) : une touche prise par `key` est arrêtée avant l'écouteur de
 * `window` (`main.ts:473`) ; les autres remontent (Ctrl+Z, Ctrl+S, lettres d'outil). Le collage est pris sur la racine
 * avant `main.ts:497` : rien ne se colle sur la page. La racine est ajoutée au conteneur à la main (patron
 * `InstrumentLayer`, pas de `Portal`).
 */
import { onCleanup, onMount, type JSX } from "solid-js";
import { inEditable } from "../engine/input/keys";
import { Icon } from "./IconButton";
import { EDGE, nudge, type Box, type Point } from "./island-place";
import { clearInHost, windowMovers } from "./tool-window";
import { startPointerGesture } from "./pointer-gesture";
import "./chance.css";

export const DEFAULT_TOP = 96;

export interface ClassWindowProps {
  readonly kind: string;
  readonly title: string;
  readonly mount: HTMLElement;
  readonly start: Point | null;
  /** OJ7-R2 : sans place retenue, place rangée à côté des autres fenêtres ouvertes d'après la taille réelle (`self` : à écarter) ;
   *  retenue par `moved`. Absent : le haut, au milieu. */
  arrange?(self: HTMLElement, box: Box): Point;
  moved(p: Point): void;
  close(refocus: boolean): void;
  /** Vrai : la touche est prise (arrêtée). */
  key(e: KeyboardEvent): boolean;
  paste?(text: string): void;
  /** Élément focalisé à l'ouverture ; absent ou null : la racine. */
  initialFocus?(): HTMLElement | null;
  /** OT79 : reçoit de quoi ramener la fenêtre dans l'écran quand son contenu change de taille. */
  bindFit?(fit: () => void): void;
  readonly children: JSX.Element;
}

export function clampPlace(p: Point, box: Box, area: Box): Point {
  const maxX = Math.max(EDGE, area.w - box.w - EDGE);
  const maxY = Math.max(EDGE, area.h - box.h - EDGE);
  return { x: Math.round(Math.min(maxX, Math.max(EDGE, p.x))), y: Math.round(Math.min(maxY, Math.max(EDGE, p.y))) };
}

export const startPlace = (box: Box, area: Box): Point => clampPlace({ x: (area.w - box.w) / 2, y: DEFAULT_TOP }, box, area);

/** Cible qui garde Espace et Entrée pour elle (bouton, champ, case). */
export function isControl(t: EventTarget | null): boolean {
  const el = t as Element | null;
  return typeof el?.closest === "function" && el.closest("button, input, select, textarea, [role='button']") !== null;
}

const stop = (e: Event): void => {
  e.preventDefault();
  e.stopPropagation();
};

export function ClassWindow(props: ClassWindowProps): null {
  let at: Point = { x: EDGE, y: DEFAULT_TOP };
  const close = (
    <button type="button" class="rb-cw-close" data-class-window-close aria-label="Fermer" onClick={() => props.close(true)}>
      <Icon name="close" />
    </button>
  ) as HTMLButtonElement;
  const bar = (
    <div class="rb-cw-bar" data-class-window-bar role="group" tabIndex={0} aria-label={`Déplacer la fenêtre « ${props.title} »`}>
      <span class="rb-cw-title">{props.title}</span>
      {close}
    </div>
  ) as HTMLDivElement;
  const root = (
    <div class="rb-cw" role="dialog" aria-label={props.title} data-class-window={props.kind} tabIndex={-1}>
      {bar}
      <div class="rb-cw-body">{props.children}</div>
    </div>
  ) as HTMLDivElement;
  const sizes = (): { box: Box; area: Box } => ({
    box: { w: root.offsetWidth, h: root.offsetHeight },
    area: { w: props.mount.clientWidth, h: props.mount.clientHeight },
  });
  const put = (p: Point, save: boolean): void => {
    const { box, area } = dragSizes ?? sizes();
    at = clampPlace(p, box, area);
    root.style.left = `${at.x}px`;
    root.style.top = `${at.y}px`;
    if (save) props.moved(at);
  };
  /** OJ7-R3 : hors du panneau d'options et de la rangée des couleurs (lâcher au doigt, flèche dans son sens). */
  const clear = (p: Point, dir?: { dx: number; dy: number }): Point => {
    const { box, area } = sizes();
    const r = clearInHost({ ...clampPlace(p, box, area), ...box }, props.mount, dir);
    return { x: r.x, y: r.y };
  };
  /** OS13 (U3-9) : fenêtre et scène mesurées une fois par glisser. */
  let dragSizes: { box: Box; area: Box } | null = null;
  const onBarDown = (e: PointerEvent): void => {
    if ((e.target as Element | null)?.closest?.("[data-class-window-close]") != null) return;
    const x0 = e.clientX;
    const y0 = e.clientY;
    const from = at;
    dragSizes = sizes();
    startPointerGesture(e, {
      move: (m) => put({ x: from.x + m.clientX - x0, y: from.y + m.clientY - y0 }, false),
      // Un simple appui (sans glisser) ne la déplace pas : une fenêtre laissée sur une zone y reste.
      finish: (u, dragged) => {
        dragSizes = null;
        if (u === null) put(from, false);
        else if (dragged) put(clear(at), true);
        else props.moved(at);
      },
    });
  };
  const onBarKey = (e: KeyboardEvent): void => {
    if (e.key === "Home") {
      stop(e);
      const { box, area } = sizes();
      put(startPlace(box, area), true);
      return;
    }
    const p = nudge(at, e.key, e.shiftKey);
    if (p === null) return;
    stop(e);
    put(clear(p, { dx: p.x - at.x, dy: p.y - at.y }), true);
  };
  const onKey = (e: KeyboardEvent): void => {
    if (e.isComposing) return;
    if (props.key(e)) return stop(e);
    if (e.key === "Escape" && !e.ctrlKey && !e.metaKey && !e.altKey) {
      stop(e);
      props.close(true);
      return;
    }
    // Espace ou Entrée sur un contrôle natif (case, bouton, liste, zone) : l'action du contrôle. Arrêtée avant `window`,
    // où la table prend Espace (espace + glisser) et empêcherait l'action ; défaut gardé. Hors de la fenêtre : rien.
    if ((e.key === " " || e.key === "Enter") && !e.ctrlKey && !e.metaKey && !e.altKey && isControl(e.target)) e.stopPropagation();
  };
  const onPaste = (e: ClipboardEvent): void => {
    e.stopPropagation(); // jamais sur la page
    if (props.paste === undefined || inEditable(e.target as never)) return; // la zone de texte colle elle-même
    e.preventDefault();
    const text = e.clipboardData?.getData("text/plain") ?? "";
    if (text !== "") props.paste(text);
  };
  const onResize = (): void => put(at, false);
  props.bindFit?.(onResize);
  windowMovers.set(root, (p) => put(p, false));
  onMount(() => {
    props.mount.appendChild(root);
    bar.addEventListener("pointerdown", onBarDown);
    bar.addEventListener("keydown", onBarKey);
    root.addEventListener("keydown", onKey);
    root.addEventListener("paste", onPaste);
    window.addEventListener("resize", onResize);
    if (props.start !== null) put(props.start, false);
    else if (props.arrange !== undefined) put(props.arrange(root, sizes().box), true);
    else put(startPlace(sizes().box, sizes().area), false);
    (props.initialFocus?.() ?? root).focus();
  });
  onCleanup(() => {
    window.removeEventListener("resize", onResize);
    root.remove();
  });
  return null;
}
