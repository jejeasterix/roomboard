/**
 * OT88 : une seule chose à la fois devant la page, les dés (OT76) ou la roue du tirage : qui arrive fait partir l'autre, dont le
 * résultat reste dans sa fenêtre. Sorti de `dice-table.ts`.
 */
import { BAR_ZONES, type WindowRect } from "./tool-window";

export interface BoardShow {
  /** Quitte le tableau tout de suite. */
  leave(): void;
  /** Places prises, en px du tableau. */
  taken(): readonly WindowRect[];
}

/** Fenêtres posées sur le tableau. */
export const WINDOWS = ".rb-cw, [data-time-window], .rb-calculator, .rb-curves, .rb-record";
/** Zones à ne pas couvrir : barres, panneaux et fenêtres. */
export const BUSY = `[data-toolbar], .rb-island, .rb-popover, .rb-instrument-bar, .rb-present-bar, ${BAR_ZONES}, ${WINDOWS}`;

const showing = new WeakMap<HTMLElement, BoardShow>();

export function takeBoard(mount: HTMLElement, me: BoardShow): void {
  const before = showing.get(mount);
  if (before === me) return;
  before?.leave();
  showing.set(mount, me);
}
export function leaveBoard(mount: HTMLElement, me: BoardShow): void {
  if (showing.get(mount) === me) showing.delete(mount);
}
export const boardTaken = (mount: HTMLElement): readonly WindowRect[] => showing.get(mount)?.taken() ?? [];

/** Les touchers de `layer` n'atteignent jamais la page. */
export function shieldPage(layer: HTMLElement): void {
  for (const type of ["pointermove", "pointerup", "click", "dblclick", "contextmenu", "wheel", "touchstart", "touchend"] as const)
    layer.addEventListener(type, (e) => {
      if (e.cancelable && type !== "pointermove" && type !== "pointerup") e.preventDefault();
      e.stopPropagation();
    }, { passive: false });
}
