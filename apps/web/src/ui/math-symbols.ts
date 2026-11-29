/**
 * OH46 (M2, #15 à #19, DA-4) : rangée de symboles de maths pendant la saisie, logique pure. Seize touches dans l'ordre
 * du cadrage ; clavier : Ctrl+. (⌘+.) arme ou désarme, ← → Début Fin déplacent la touche active (sans bouclage),
 * Entrée insère, Échap désarme. Le focus ne quitte jamais la zone de saisie (sa perte validerait le texte) : la touche
 * active est désignée par `aria-activedescendant`, posée par le composant. `visibleArea` ramène le conteneur à la partie
 * visible de la fenêtre (`visualViewport`, clavier du système exclu).
 */
import type { Box } from "./island-place";

export interface MathSymbol { readonly char: string; readonly label: string }

export const MATH_SYMBOLS: readonly MathSymbol[] = Object.freeze([
  { char: "×", label: "Multiplié par" },
  { char: "÷", label: "Divisé par" },
  { char: "−", label: "Moins" },
  { char: "±", label: "Plus ou moins" },
  { char: "≤", label: "Inférieur ou égal" },
  { char: "≥", label: "Supérieur ou égal" },
  { char: "≠", label: "Différent de" },
  { char: "≈", label: "Environ égal" },
  { char: "π", label: "Pi" },
  { char: "√", label: "Racine carrée" },
  { char: "°", label: "Degré" },
  { char: "∠", label: "Angle" },
  { char: "∥", label: "Parallèle à" },
  { char: "⊥", label: "Perpendiculaire à" },
  { char: "∞", label: "Infini" },
  { char: "€", label: "Euro" },
]);

export interface SymbolsKeys { readonly armed: boolean; readonly active: number }
export const IDLE_KEYS: SymbolsKeys = Object.freeze({ armed: false, active: -1 });

export interface SymbolsKeyEvent {
  readonly key: string;
  readonly code?: string;
  readonly ctrlKey?: boolean;
  readonly metaKey?: boolean;
  readonly altKey?: boolean;
}

/** Ctrl+. ou ⌘+., jamais avec Alt ; `code` Period en repli quand la disposition ne donne pas de caractère. */
export function isSymbolsKey(e: SymbolsKeyEvent): boolean {
  if (e.ctrlKey !== true && e.metaKey !== true) return false;
  if (e.altKey === true) return false;
  return e.key === "." || (e.code === "Period" && e.key.length !== 1);
}

export interface SymbolsKeyResult { readonly state: SymbolsKeys; readonly insert: string | null; readonly taken: boolean }

const STEPS: Readonly<Record<string, (active: number, n: number) => number>> = Object.freeze({
  ArrowRight: (a, n) => Math.min(n - 1, a + 1),
  ArrowLeft: (a) => Math.max(0, a - 1),
  Home: () => 0,
  End: (_a, n) => n - 1,
});

/** Touche pressée dans la zone : nouvel état, symbole à insérer, et si la touche est prise (la zone ne la voit pas). */
export function symbolsKey(s: SymbolsKeys, e: SymbolsKeyEvent): SymbolsKeyResult {
  if (isSymbolsKey(e)) return { state: { armed: !s.armed, active: -1 }, insert: null, taken: true };
  if (!s.armed) return { state: s, insert: null, taken: false };
  const n = MATH_SYMBOLS.length;
  const step = Object.hasOwn(STEPS, e.key) ? STEPS[e.key]! : undefined;
  if (step !== undefined) return { state: { armed: true, active: step(s.active, n) }, insert: null, taken: true };
  if (e.key === "Enter") return { state: s, insert: s.active < 0 ? null : MATH_SYMBOLS[s.active]!.char, taken: true };
  if (e.key === "Escape") return { state: IDLE_KEYS, insert: null, taken: true };
  return { state: s, insert: null, taken: false };
}

/** DA-4 : partie visible du conteneur `m` (haut en px de la fenêtre, taille) sous `visualViewport` ; `oy`, translation
 *  du haut de la partie visible dans le conteneur. Sans `visualViewport` : le conteneur entier. */
export function visibleArea(
  m: { readonly top: number; readonly width: number; readonly height: number },
  vv: { readonly offsetTop: number; readonly height: number } | null,
): { readonly oy: number; readonly area: Box } {
  if (vv === null) return { oy: 0, area: { w: m.width, h: m.height } };
  const oy = Math.max(0, vv.offsetTop - m.top);
  return { oy, area: { w: m.width, h: Math.max(0, Math.min(m.height, vv.offsetTop + vv.height - m.top) - oy) } };
}
