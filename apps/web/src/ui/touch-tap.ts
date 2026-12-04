// OJ7-R4 : toucher perdu. Chrome ne produit pas de `click` pour un toucher qui commence moins de 400 ms environ après la fin
// d'un autre contact (un trait au doigt, par exemple) : seuls `pointerdown` et `pointerup` arrivent. Les boutons n'agissant
// que sur `click`, le toucher de l'enseignant était perdu (vu sur la machine de GitHub, plus lente : `oh13`, `geometrie`).
// Repli : un toucher bref et immobile d'un seul contact (bouton principal), posé et levé sur le même bouton, qui n'a pas reçu
// son `click` peu après le relâché, active le bouton (`click()`, comme le clavier) ; si le `click` du navigateur arrive ensuite,
// il est ignoré (une seule action). Un bouton qui agit lui-même au relâché porte `data-tap-own` : le repli le laisse.

/** Attente du `click` du navigateur après le relâché, avant le repli. */
export const TAP_CLICK_WAIT_MS = 120;
/** Après le repli, un `click` tardif du navigateur sur le même bouton est ignoré pendant ce temps (jusqu'au contact suivant). */
export const TAP_LATE_CLICK_MS = 1000;
/** Écart toléré entre le point posé et le point levé (px) : au-delà, c'est un glisser, pas un toucher. */
export const TAP_SLOP = 10;
/** Durée au-delà de laquelle ce n'est plus un toucher bref (sous l'appui long de l'infobulle, 500 ms, avec de la marge). */
export const TAP_MAX_MS = 350;

const buttonOf = (t: EventTarget | null): HTMLButtonElement | null => {
  const b = t instanceof Element ? t.closest("button") : null;
  return b === null || b.hasAttribute("data-tap-own") ? null : b;
};

/** Pose le repli sur `doc` (écoutes en capture) ; rend la fonction qui le retire. Souris et clavier ne sont pas touchés. */
export function installTouchTap(doc: Document, opts: { readonly waitMs?: number } = {}): () => void {
  const waitMs = opts.waitMs ?? TAP_CLICK_WAIT_MS;
  const win = doc.defaultView ?? globalThis;
  /** Contacts posés (doigt, stylet) : un toucher à plusieurs contacts n'est jamais rejoué. */
  const active = new Set<number>();
  let down: { readonly id: number; readonly button: HTMLButtonElement; readonly x: number; readonly y: number; readonly t: number } | null = null;
  const pending = new Map<HTMLButtonElement, ReturnType<typeof setTimeout>>();
  let replayed: { readonly button: HTMLButtonElement; readonly t: number } | null = null;
  const onDown = (e: PointerEvent): void => {
    if (e.pointerType === "mouse") return;
    replayed = null;
    active.add(e.pointerId);
    const button = buttonOf(e.target);
    // Second contact : ni lui ni le premier ne sont rejoués.
    down = active.size === 1 && e.isPrimary && e.button === 0 && button !== null ? { id: e.pointerId, button, x: e.clientX, y: e.clientY, t: e.timeStamp } : null;
  };
  const onUp = (e: PointerEvent): void => {
    active.delete(e.pointerId);
    const d = down;
    if (d === null || d.id !== e.pointerId) return;
    down = null;
    const still = Math.hypot(e.clientX - d.x, e.clientY - d.y) <= TAP_SLOP && e.timeStamp - d.t < TAP_MAX_MS;
    if (!still || buttonOf(doc.elementFromPoint(e.clientX, e.clientY)) !== d.button) return;
    const button = d.button;
    clearTimeout(pending.get(button));
    pending.set(
      button,
      win.setTimeout(() => {
        pending.delete(button);
        if (!button.isConnected || button.disabled) return;
        replayed = { button, t: win.performance.now() };
        button.click();
      }, waitMs),
    );
  };
  const onCancel = (e: PointerEvent): void => {
    active.delete(e.pointerId);
    if (down?.id === e.pointerId) down = null;
  };
  const onClick = (e: MouseEvent): void => {
    // `click()` du repli (ou du clavier) : detail 0, laissé passer.
    if (e.detail === 0) return;
    // Le navigateur a donné le clic d'un toucher (là où il tombe) : pas de repli pour lui.
    if (pending.size > 0) {
      for (const t of pending.values()) clearTimeout(t);
      pending.clear();
      return;
    }
    const button = buttonOf(e.target);
    if (replayed !== null && button === replayed.button && win.performance.now() - replayed.t < TAP_LATE_CLICK_MS) {
      replayed = null;
      e.preventDefault();
      e.stopImmediatePropagation();
    }
  };
  doc.addEventListener("pointerdown", onDown, true);
  doc.addEventListener("pointerup", onUp, true);
  doc.addEventListener("pointercancel", onCancel, true);
  doc.addEventListener("click", onClick, true);
  return () => {
    for (const t of pending.values()) clearTimeout(t);
    pending.clear();
    doc.removeEventListener("pointerdown", onDown, true);
    doc.removeEventListener("pointerup", onUp, true);
    doc.removeEventListener("pointercancel", onCancel, true);
    doc.removeEventListener("click", onClick, true);
  };
}
