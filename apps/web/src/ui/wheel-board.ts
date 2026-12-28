/**
 * OT88 : la roue du tirage en grand devant la page, comme les dés. Tient sa toile, sa place et les touchers à côté ; la roue
 * (`Wheel.tsx`) reste la même, déplacée de la fenêtre au tableau. Tant qu'elle est là, la page ne reçoit aucun toucher.
 */
import { WHEEL_REACH, WHEEL_SIDE } from "../platform/wheel-3d";
import { BUSY, leaveBoard, shieldPage, takeBoard } from "./board-show";
import { startPointerGesture } from "./pointer-gesture";
import { zonesIn, type WindowRect } from "./tool-window";
import { largestDisc } from "./wheel-place";

/** Panneau d'options déplié, qui peut se replier pour faire place, en px du tableau (OT79). */
export interface FoldingPanel {
  readonly open: WindowRect;
  readonly folded: WindowRect;
  fold(): void;
}
export interface WheelBoardDeps {
  readonly mount: HTMLElement;
  readonly wheel: HTMLElement;
  /** Fenêtre de la roue : la toile se range juste avant elle, pour que Tab aille de l'une à l'autre. */
  owner(): Element | null;
  panel(): FoldingPanel | null;
  /** Toucher à côté de la roue. */
  beside(): void;
  /** Autre chose prend le tableau : la roue le quitte tout de suite. */
  evicted(): void;
}
export interface WheelBoard {
  show(): void;
  /** Place prise au mieux, hors des barres et des fenêtres. */
  place(): void;
  hide(): void;
}

/** Le panneau se replie si la roue y gagne au moins ce facteur. */
const FOLD_GAIN = 1.1;

export function createWheelBoard({ mount, wheel, owner, panel, beside, evicted }: WheelBoardDeps): WheelBoard {
  const layer = mount.ownerDocument.createElement("div");
  layer.className = "rb-wheel-board";
  layer.dataset["wheelBoard"] = "";
  layer.addEventListener("pointerdown", (e) => {
    e.preventDefault(); // le focus reste dans la fenêtre : Espace relance
    e.stopPropagation();
    if (wheel.contains(e.target as Node)) return;
    startPointerGesture(e, { move: () => undefined, finish: (u) => u !== null && beside() });
  });
  shieldPage(layer);
  const place = (): void => {
    if (layer.parentNode === null) return;
    const area = { w: mount.clientWidth, h: mount.clientHeight };
    const zones = zonesIn(mount, BUSY);
    let best = largestDisc(area, zones);
    const p = panel();
    if (p !== null) {
      const { open: o, folded } = p;
      const without = largestDisc(area, [...zones.filter((z) => z.x < o.x || z.y < o.y || z.x + z.w > o.x + o.w || z.y + z.h > o.y + o.h), folded]);
      if (without.r > best.r * FOLD_GAIN) {
        p.fold();
        best = without;
      }
    }
    const { x, y, r } = best;
    const side = (r * WHEEL_SIDE) / WHEEL_REACH;
    wheel.style.cssText = `inline-size:${Math.round(side)}px;left:${Math.round(x - side / 2)}px;top:${Math.round(y - side / 2)}px`;
  };
  // Présentation : les barres s'en vont ou reviennent sans que le tableau change de taille.
  const mode = typeof MutationObserver === "undefined" ? null : new MutationObserver(() => requestAnimationFrame(place));
  const watch = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(place);
  const me = {
    leave: evicted,
    taken: () => {
      const [o, b] = [mount.getBoundingClientRect(), wheel.getBoundingClientRect()];
      return [{ x: b.x - o.x, y: b.y - o.y, w: b.width, h: b.height }];
    },
  };
  return {
    show() {
      takeBoard(mount, me);
      layer.append(wheel);
      const window = owner(); // pas encore posée à l'ouverture d'un onglet : elle viendra après
      mount.insertBefore(layer, window?.parentNode === mount ? window : null);
      watch?.observe(mount);
      const layout = mount.closest(".rb-layout");
      if (layout !== null) mode?.observe(layout, { attributeFilter: ["data-mode"] });
      queueMicrotask(place); // une fois la fenêtre à sa taille et à sa place
    },
    place,
    hide() {
      leaveBoard(mount, me);
      watch?.disconnect();
      mode?.disconnect();
      layer.remove();
      wheel.removeAttribute("style");
    },
  };
}
