import { createSignal, type Accessor } from "solid-js";

// Avis non modal (cadrage design-l4, L4-16) : un seul à la fois pour toute la page, comme l'infobulle (`tooltip.ts`) ;
// montré `TOAST_MS`, remplacé par le suivant, effacé à l'entrée en annotation (`App.tsx`). Aucune boîte : il n'arrête rien.

export interface ToastMessage {
  readonly text: string;
  /** Partie en gras après le texte (« page N »). */
  readonly strong?: string;
  /** OH1 (D16, D32) : variante « info » (polices remplacées : pastille grise, icône text) ; absente : « envoyé ». */
  readonly tone?: "info";
  /** OH1 (D16) : lignes suivantes, une par police, en bloc sous `text`. */
  readonly lines?: readonly string[];
}

export const TOAST_MS = 4000;
/** OH1 (D16, H1-4) : lignes de police montrées au plus, avant la ligne de reste. */
export const TOAST_MAX_LINES = 3;
/** OH1 (D16) : durée ajoutée par ligne au-delà de la première. */
export const TOAST_LINE_MS = 2000;

/** OH1 (D16) : bandeau des polices remplacées : 3 lignes au plus, puis « Et <n> autres polices remplacées. » (singulier
 *  pour une) ; durée `TOAST_MS` + 2 s par ligne au-delà de la première ; aucune ligne : null. */
export function fontNoticeToast(lines: readonly string[]): { readonly message: ToastMessage; readonly ms: number } | null {
  const first = lines[0];
  if (first === undefined) return null;
  const rest = lines.length - TOAST_MAX_LINES;
  const tail = rest <= 0 ? [] : [rest === 1 ? "Et 1 autre police remplacée." : `Et ${rest} autres polices remplacées.`];
  const shown = [...lines.slice(0, TOAST_MAX_LINES), ...tail];
  return { message: { tone: "info", text: first, lines: shown.slice(1) }, ms: TOAST_MS + TOAST_LINE_MS * (shown.length - 1) };
}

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

export function clearToast(): void {
  stop();
  setCurrent(null);
}
