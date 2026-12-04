// OJ7-R4 : toucher perdu. Chrome ne produit pas de `click` pour un toucher qui commence moins de 400 ms environ après la fin
// d'un autre contact (un trait au doigt, par exemple) : seuls `pointerdown` et `pointerup` arrivent. Les boutons n'agissant
// que sur `click`, le toucher de l'enseignant était perdu (vu sur la machine de GitHub, plus lente : `oh13`, `geometrie`).
// Repli : un toucher bref et immobile, posé et levé sur le même bouton, qui n'a pas reçu son `click` peu après le relâché,
// active le bouton (`click()`, comme le clavier) ; si le `click` du navigateur arrive ensuite, il est ignoré (une seule action).
import { TIP_HOLD_MS } from "./tooltip";

/** Attente du `click` du navigateur après le relâché, avant le repli. */
export const TAP_CLICK_WAIT_MS = 120;
/** Après le repli, un `click` tardif du navigateur sur le même bouton est ignoré pendant ce temps. */
export const TAP_LATE_CLICK_MS = 1000;
/** Écart toléré entre le point posé et le point levé (px) : au-delà, c'est un glisser, pas un toucher. */
export const TAP_SLOP = 10;

const buttonOf = (t: EventTarget | null): HTMLButtonElement | null =>
  t instanceof Element ? t.closest("button") : null;

/** Pose le repli sur `doc` (écoutes en capture) ; rend la fonction qui le retire. Souris et clavier ne sont pas touchés. */
export function installTouchTap(doc: Document, opts: { readonly holdMs?: number; readonly waitMs?: number } = {}): () => void {
  const holdMs = opts.holdMs ?? TIP_HOLD_MS;
  const waitMs = opts.waitMs ?? TAP_CLICK_WAIT_MS;
  const win = doc.defaultView ?? globalThis;
  const downs = new Map<number, { readonly button: HTMLButtonElement; readonly x: number; readonly y: number; readonly t: number }>();
  let pending: { readonly button: HTMLButtonElement; readonly timer: ReturnType<typeof setTimeout> } | null = null;
  let replayed: { readonly button: HTMLButtonElement; readonly t: number } | null = null;
  const down = (e: PointerEvent): void => {
    if (e.pointerType === "mouse") return;
    const button = buttonOf(e.target);
    if (button === null) {
      downs.delete(e.pointerId);
      return;
    }
    if (downs.size > 16) downs.clear();
    downs.set(e.pointerId, { button, x: e.clientX, y: e.clientY, t: e.timeStamp });
  };
  const up = (e: PointerEvent): void => {
    const d = downs.get(e.pointerId);
    downs.delete(e.pointerId);
    if (d === undefined || e.pointerType === "mouse") return;
    const still = Math.hypot(e.clientX - d.x, e.clientY - d.y) <= TAP_SLOP && e.timeStamp - d.t < holdMs;
    const hit = buttonOf(doc.elementFromPoint(e.clientX, e.clientY));
    if (!still || hit !== d.button) return;
    if (pending !== null) clearTimeout(pending.timer);
    const button = d.button;
    pending = {
      button,
      timer: win.setTimeout(() => {
        pending = null;
        if (!button.isConnected || button.disabled) return;
        replayed = { button, t: win.performance.now() };
        button.click();
      }, waitMs),
    };
  };
  const cancel = (e: PointerEvent): void => {
    downs.delete(e.pointerId);
  };
  const click = (e: MouseEvent): void => {
    // `click()` du repli (ou du clavier) : detail 0, laissé passer.
    if (e.detail === 0) return;
    // Le navigateur a donné le clic de ce toucher (là où il tombe) : pas de repli.
    if (pending !== null) {
      clearTimeout(pending.timer);
      pending = null;
      return;
    }
    const button = buttonOf(e.target);
    if (replayed !== null && button === replayed.button && win.performance.now() - replayed.t < TAP_LATE_CLICK_MS) {
      replayed = null;
      e.preventDefault();
      e.stopImmediatePropagation();
    }
  };
  doc.addEventListener("pointerdown", down, true);
  doc.addEventListener("pointerup", up, true);
  doc.addEventListener("pointercancel", cancel, true);
  doc.addEventListener("click", click, true);
  return () => {
    if (pending !== null) clearTimeout(pending.timer);
    pending = null;
    doc.removeEventListener("pointerdown", down, true);
    doc.removeEventListener("pointerup", up, true);
    doc.removeEventListener("pointercancel", cancel, true);
    doc.removeEventListener("click", click, true);
  };
}
