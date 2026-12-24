// OH13 (F1) : morceaux communs au rideau, au projecteur et à la loupe : focus au lancement (#22), pose de la barre (#37),
// flèches, fin des touches, et le geste d'une commande (valeur vivante, une écriture au relâché, #8).
import { createEffect, createSignal, on, type Accessor } from "solid-js";
import type { CoverKind } from "../app/cover-host";
import type { CoverPartProps } from "./CoverLayer";
import { INSTRUMENT_KEYS } from "./InstrumentLayer";
import { placeObjectBar, type Rect } from "./island-place";
import { startPointerGesture } from "./pointer-gesture";

export const ARROWS: Readonly<Record<string, readonly [number, number]>> = Object.freeze({
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
});

/** #22 : au lancement de `kind`, focus sur `target()`, puis la demande est rendue. */
export function useCoverFocus(p: CoverPartProps, kind: CoverKind, target: () => HTMLElement | null | undefined): void {
  createEffect(
    on(
      () => p.store().focus(),
      (f) => {
        if (f !== kind) return;
        queueMicrotask(() => {
          target()?.focus();
          p.store().requestFocus(null);
        });
      },
    ),
  );
}

/** #37 : `bar` posée par `placeObjectBar` (patron `InstrumentBar.place`) contre `frame`, hors de `keepOut` (px de la scène
 *  tous deux) et des obstacles (px de la fenêtre) ; au micro-tâche suivant, la barre montée et mesurable. */
export function placeCoverBar(p: CoverPartProps, bar: HTMLElement | undefined, frame: Rect, keepOut: readonly Rect[] = []): void {
  if (bar === undefined) return;
  queueMicrotask(() => {
    const o = p.mountOffset();
    const m = p.mount.getBoundingClientRect();
    const b = bar.getBoundingClientRect();
    const shift = (r: Rect): Rect => ({ x: r.x + o.x, y: r.y + o.y, w: r.w, h: r.h });
    const obstacles = p.obstacles().map((r) => ({ x: r.x - m.left, y: r.y - m.top, w: r.w, h: r.h }));
    const at = placeObjectBar(shift(frame), { w: b.width, h: b.height }, { w: m.width, h: m.height }, keepOut.map(shift), obstacles);
    bar.style.left = `${at.left}px`;
    bar.style.top = `${at.top}px`;
  });
}

/** Obstacles (px de la fenêtre) ramenés à la scène. */
export function stageObstacles(p: CoverPartProps): Rect[] {
  return p.obstacles().map((o) => {
    const [x, y] = p.toStage({ clientX: o.x, clientY: o.y });
    return { x, y, w: o.w, h: o.h };
  });
}

/** Fin unique des touches d'une commande : prise, elle s'arrête là ; laissée, les touches du moteur s'arrêtent quand même
 *  à la commande, Tab passe à la suivante puis sort de la couche (#22). */
export function endCoverKey(e: KeyboardEvent, taken: boolean): void {
  if (taken) {
    e.preventDefault();
    e.stopPropagation();
  } else if (!(e.ctrlKey || e.metaKey) && INSTRUMENT_KEYS.has(e.key) && e.key !== "Tab") e.stopPropagation();
}

export interface CoverDrag<T> {
  /** Valeur vivante si elle est celle de la page montrée ; sinon celle du document. */
  readonly current: (doc: () => T | null) => T | null;
  /** Valeur vivante posée hors d'un geste (curseur de l'ombre), marquée de la page montrée ; `null` la vide. */
  readonly setLive: (v: T | null) => void;
  readonly live: Accessor<{ readonly page: string; readonly value: T } | null>;
  /** Geste au pointeur : `move` rend la valeur vivante ; au relâché, une écriture sur la page du DÉBUT du geste. */
  readonly start: (e: PointerEvent, move: (m: PointerEvent) => T | null) => void;
  /** Source démontée pendant un geste (page tournée, outil rangé) : gestes abandonnés, valeur d'avant rendue, `live` vidé. */
  readonly abort: () => void;
}

/** F1 : geste d'une commande de cache. Annulé (Échap, capture perdue) ou abandonné, il n'écrit rien et vide `live`. */
export function createCoverDrag<T>(p: CoverPartProps, write: (page: string, v: T) => void): CoverDrag<T> {
  const [live, setLiveRaw] = createSignal<{ readonly page: string; readonly value: T } | null>(null);
  const stops = new Set<() => void>();
  return {
    live,
    current: (doc) => {
      const l = live();
      return l !== null && l.page === p.pageId() ? l.value : doc();
    },
    setLive: (v) => void setLiveRaw(v === null ? null : { page: p.pageId(), value: v }),
    start(e, move) {
      const page = p.pageId();
      p.hold?.(true); // OS13 (U3-9) : la scène est mesurée une fois par geste
      const stop = startPointerGesture(e, {
        move(m) {
          const v = move(m);
          if (v !== null) setLiveRaw({ page, value: v });
        },
        finish(u) {
          stops.delete(stop);
          if (stops.size === 0) p.hold?.(false);
          const l = live();
          setLiveRaw(null);
          if (u !== null && l !== null) write(l.page, l.value);
        },
      });
      stops.add(stop);
    },
    abort() {
      for (const stop of stops) stop();
      stops.clear();
      p.hold?.(false);
      setLiveRaw(null);
    },
  };
}
