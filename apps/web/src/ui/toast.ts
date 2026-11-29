import { createSignal, type Accessor } from "solid-js";

// Avis non modal (cadrage design-l4, L4-16) : un seul à la fois pour toute la page, comme l'infobulle (`tooltip.ts`) ;
// montré `TOAST_MS`, remplacé par le suivant, effacé à l'entrée en annotation (`App.tsx`). Aucune boîte : il n'arrête rien.

export interface ToastMessage {
  readonly text: string;
  /** Partie en gras après le texte (« page N »). */
  readonly strong?: string;
  /** OH73 : avis (fin d'import) : aucune coche de succès, plusieurs lignes possibles. */
  readonly notice?: true;
}

export const TOAST_MS = 4000;

const [current, setCurrent] = createSignal<ToastMessage | null>(null);
let timer: ReturnType<typeof setTimeout> | undefined;

/** Avis montré ; null : aucun. */
export const currentToast: Accessor<ToastMessage | null> = current;

const stop = (): void => {
  if (timer !== undefined) clearTimeout(timer);
  timer = undefined;
};

/** Montre `m` pendant `ms` (copie : un avis identique remonte le bandeau). */
export function showToast(m: ToastMessage, ms: number = TOAST_MS): void {
  stop();
  setCurrent({ ...m });
  timer = setTimeout(() => {
    timer = undefined;
    setCurrent(null);
  }, ms);
}

/** OH73 : avis de fin d'import (une ligne par avis, `\n`) : montré `TOAST_MS` par ligne, le temps de le lire ; un avis
 *  encore montré n'est pas remplacé, le nouveau s'ajoute dessous (deux PDF déposés ensemble). */
export function showNotice(text: string): void {
  const shown = current();
  const all = shown?.notice === true ? `${shown.text}\n${text}` : text;
  showToast({ text: all, notice: true }, TOAST_MS * all.split("\n").length);
}

export function clearToast(): void {
  stop();
  setCurrent(null);
}
