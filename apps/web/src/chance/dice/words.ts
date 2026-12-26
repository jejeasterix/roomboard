// OT79 : un mot ou un court texte sur une face : nettoyé, rangé sur trois lignes au plus, réduit pour tenir. Même calcul pour le
// dé en 3D et pour le dé à plat.
/** Au-delà, le texte ne se lit plus sur la face. */
export const WORD_MAX = 20;
const LINES = 3;
/** Hauteur d'une ligne, en tailles de police. */
export const LINE = 1.1;

export const cleanWord = (s: string): string => [...s.replace(/\s+/g, " ").trim()].slice(0, WORD_MAX).join("").trim();

/** Largeur d'un texte gras de taille 1, un peu large : une face ne se mesure pas partout (dé à plat, essais). */
const wide = (s: string): number =>
  [...s].reduce((a, c) => a + (/[mwMW@%]/.test(c) ? 0.98 : /[iljtfrI.,;:!'’ ]/.test(c) ? 0.42 : /[A-ZÀ-Þ]/.test(c) ? 0.78 : c.codePointAt(0)! > 0x2e80 ? 1.35 : 0.64), 0);

export interface FittedWord {
  readonly lines: readonly string[];
  /** Taille de police pour un carré de côté 1. */
  readonly size: number;
  readonly width: number;
}
const cuts = (words: readonly string[], n: number): string[][] =>
  n === 1 || words.length === 1 ? [[words.join(" ")]] : words.slice(1).flatMap((_, i) => cuts(words.slice(i + 1), n - 1).map((rest) => [words.slice(0, i + 1).join(" "), ...rest]));

/** Le découpage qui donne les plus grandes lettres dans un carré de côté 1. */
export function fitWord(text: string): FittedWord {
  const words = text.split(" ");
  let best: FittedWord = { lines: [text], size: 0, width: 0 };
  for (let n = 1; n <= Math.min(LINES, words.length); n++)
    for (const lines of cuts(words, n)) {
      const w = Math.max(...lines.map(wide));
      const size = Math.min(0.5, 1 / w, 1 / (lines.length * LINE));
      if (size > best.size) best = { lines, size, width: w * size };
    }
  return best;
}
