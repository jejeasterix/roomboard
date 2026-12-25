/**
 * OH46 (M2, #15 à #19, DA-4) : rangée de symboles de maths pendant la saisie, logique pure. Seize touches dans l'ordre
 * du cadrage ; clavier : Ctrl+. (⌘+.) arme ou désarme, ← → Début Fin déplacent la touche active (sans bouclage),
 * Entrée insère, Échap désarme. Le focus ne quitte jamais la zone de saisie (sa perte validerait le texte) : la touche
 * active est désignée par `aria-activedescendant`, posée par le composant. `visibleArea` ramène le conteneur à la partie
 * visible de la fenêtre (`visualViewport`, clavier du système exclu).
 */
import { OBJECT_BAR_GAP, placeObjectBar, type Box, type Rect } from "./island-place";

export const MATH_SYMBOLS_LABEL = "Symboles de maths";
/** OT37 (C18) : bouton « √ » : symboles montrés pendant la frappe, choix gardé sur l'appareil. */
export interface SymbolsSwitch { shown(): boolean; toggle(): void }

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
  // Aucune touche active : Entrée passe à la zone (retour à la ligne). Avec une touche active : insère puis désarme (le curseur
  // retrouve flèches et Entrée ; Ctrl+. réarme).
  if (e.key === "Enter" && s.active >= 0) return { state: IDLE_KEYS, insert: MATH_SYMBOLS[s.active]!.char, taken: true };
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

/** Largeur la plus courte d'une rangée raccourcie : trois touches de 48 px, écarts et marges de 4 px. */
export const SYMBOLS_MIN_W = 3 * 48 + 2 * 4 + 2 * 4;
const hits = (a: Rect, b: Rect): boolean => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

/** Bande libre la plus large (px de la partie visible) entre les obstacles qui croisent la bande `y..y+h`, à
 *  `OBJECT_BAR_GAP` des bords et des obstacles. */
function widestGap(y: number, h: number, area: Box, obstacles: readonly Rect[]): { readonly x: number; readonly w: number } {
  const m = OBJECT_BAR_GAP;
  const cut = obstacles.filter((o) => o.y < y + h && y < o.y + o.h).sort((a, b) => a.x - b.x);
  let best = { x: m, w: 0 };
  let from = m;
  for (const o of [...cut, { x: area.w + m, y, w: 0, h }]) {
    const w = Math.min(o.x - m, area.w - m) - from;
    if (w > best.w) best = { x: from, w };
    from = Math.max(from, o.x + o.w + m);
  }
  return best;
}

/** OH46 (M2) : place de la rangée de symboles, px de la partie visible. La zone de saisie `frame` est un obstacle :
 *  la rangée ne couvre jamais le texte. Ordre : `placeObjectBar` (au-dessus, puis dessous) quand une place est libre ;
 *  sinon raccourcie (défilable, `SYMBOLS_MIN_W` au moins) dans la bande libre la plus large au-dessus, puis dessous ;
 *  sinon entière dessous, ou au-dessus si le dessous sort de la partie visible (clavier du système), jamais dedans.
 *  `w` : largeur posée (`max-inline-size`). */
export function placeSymbolsRow(frame: Rect, natural: Box, area: Box, obstacles: readonly Rect[]): { readonly left: number; readonly top: number; readonly w: number } {
  const m = OBJECT_BAR_GAP;
  const max = Math.max(0, area.w - 2 * m);
  const bar = { w: Math.min(natural.w, max), h: natural.h };
  const all = [...obstacles, frame];
  const p = placeObjectBar(frame, bar, area, [], all);
  if (p.side !== "inside" && !all.some((o) => hits({ x: p.left, y: p.top, w: bar.w, h: bar.h }, o))) return { left: p.left, top: p.top, w: max };
  const above = Math.round(frame.y - m - bar.h);
  const below = Math.round(frame.y + frame.h + m);
  const sides = [above, below].filter((y) => y >= m && y + bar.h <= area.h - m);
  for (const y of sides) {
    const g = widestGap(y, bar.h, area, all);
    if (g.w < SYMBOLS_MIN_W) continue;
    const w = Math.floor(Math.min(bar.w, g.w));
    const left = Math.round(Math.max(g.x, Math.min(frame.x + frame.w / 2 - w / 2, g.x + g.w - w)));
    return { left, top: y, w };
  }
  const x = Math.round(Math.max(m, Math.min(frame.x + frame.w / 2 - bar.w / 2, area.w - m - bar.w)));
  return { left: x, top: below + bar.h <= area.h - m || above < m ? below : above, w: max };
}
