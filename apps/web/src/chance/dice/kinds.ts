// OT76 : registre des sortes de dés. Une sorte s'ajoute par une entrée ici et une forme dans `shapes.ts` ; une face porte
// une marque à part de sa valeur. OT79 : un dé (`Die`) est fait d'un ou deux corps (`DieSkin` : une forme, ses faces, ses
// couleurs) ; le dé à cent faces en a deux, un dé de l'enseignant porte des mots ou des images, sans valeur.
import { rollDice, type RandomSource } from "../random";
import { DIE_LOOK, HUNDRED_LOOKS, type DieLook } from "./look";

/** Formes physiques. */
export type DieKind = "d4" | "d6" | "d8" | "d10" | "d12" | "d20";

/** Image d'une face, gardée sur l'appareil (`my-dice.ts`). */
export interface DiePicture {
  readonly name: string;
  readonly blob: Blob;
  readonly w: number;
  readonly h: number;
  /** Adresse pour l'écran. */
  readonly url: string;
  /** Image décodée ; null tant que `ready` ne l'a pas lue, ou illisible. */
  image(): CanvasImageSource | null;
  ready(): Promise<void>;
}
export type FaceMark =
  | { readonly type: "pips"; readonly n: number }
  | { readonly type: "text"; readonly text: string; readonly underline: boolean }
  | { readonly type: "word"; readonly text: string }
  | { readonly type: "image"; readonly picture: DiePicture };
export interface DieFace {
  /** null : mot ou image, hors du calcul. */
  readonly value: number | null;
  readonly mark: FaceMark;
}
export interface DieSpec {
  readonly label: string;
  /** Légende courte sous une valeur. */
  readonly short: string;
  readonly faces: readonly DieFace[];
}
/** Un corps qui roule. `key` : change quand son dessin change. */
export interface DieSkin {
  readonly key: string;
  readonly shape: DieKind;
  readonly faces: readonly DieFace[];
  readonly look: DieLook;
}
/** `DieKind`, « d100 », ou « x:… » pour un dé de l'enseignant. */
export type DieId = string;
export interface Die {
  readonly id: DieId;
  readonly label: string;
  readonly short: string;
  readonly numeric: boolean;
  readonly parts: readonly DieSkin[];
}
/** Un dé jeté et le numéro de la face montrée (1 à n) de chacun de ses corps. Il garde son dé : modifié ou supprimé ensuite,
 *  le résultat affiché ne change pas. */
export interface DieResult {
  readonly die: Die;
  readonly faces: readonly number[];
}

/** 6 et 9 soulignés, sauf sur un dé de six faces ou moins. */
const numbers = (n: number): DieFace[] =>
  Array.from({ length: n }, (_, i) => ({ value: i + 1, mark: { type: "text", text: String(i + 1), underline: i + 1 === 6 || i + 1 === 9 } }));
const pips = (n: number): DieFace[] => Array.from({ length: n }, (_, i) => ({ value: i + 1, mark: { type: "pips", n: i + 1 } }));
const spec = (faces: readonly DieFace[]): DieSpec => ({ label: `Dé à ${faces.length} faces`, short: `${faces.length} faces`, faces });

export const DIE_KINDS: Readonly<Record<DieKind, DieSpec>> = {
  d4: spec(numbers(4)),
  d6: spec(pips(6)),
  d8: spec(numbers(8)),
  d10: spec(numbers(10)),
  d12: spec(numbers(12)),
  d20: spec(numbers(20)),
};
export const DIE_ORDER: readonly DieKind[] = ["d4", "d6", "d8", "d10", "d12", "d20"];
export const HUNDRED: DieId = "d100";
/** Dés à nombres de la fenêtre, dans l'ordre. */
export const NUMBER_DICE: readonly DieId[] = [...DIE_ORDER, HUNDRED];

const one = (kind: DieKind): Die => {
  const { label, short, faces } = DIE_KINDS[kind];
  return { id: kind, label, short, numeric: true, parts: [{ key: kind, shape: kind, faces, look: DIE_LOOK[kind] }] };
};
export const DICE: Readonly<Record<DieKind, Die>> = { d4: one("d4"), d6: one("d6"), d8: one("d8"), d10: one("d10"), d12: one("d12"), d20: one("d20") };

/** Face i : i − 1, pour que deux faces opposées fassent 9 (90), comme dans le commerce. */
const tenFaces = (tens: boolean): DieFace[] =>
  Array.from({ length: 10 }, (_, i) => ({ value: tens ? i * 10 : i, mark: { type: "text", text: tens ? `${i}0` : String(i), underline: i === 6 || i === 9 } }));
const hundreds: readonly Die[] = HUNDRED_LOOKS.map(({ tens, units }, n) => ({
  id: HUNDRED,
  label: "Dé à cent faces",
  short: "100 faces",
  numeric: true,
  parts: [
    { key: `d100-${n}-dizaines`, shape: "d10", faces: tenFaces(true), look: tens },
    { key: `d100-${n}-unites`, shape: "d10", faces: tenFaces(false), look: units },
  ],
}));
/** Dé à cent faces : un dé pour les dizaines, un pour les unités. `n` : rang dans le jet, chaque paire a ses couleurs. */
export const hundred = (n: number): Die => hundreds[n % hundreds.length]!;

/** Dés d'un jet ; un dé de l'enseignant qui n'existe plus est laissé de côté. */
export function diceOf(ids: readonly DieId[], mine: (id: DieId) => Die | undefined): Die[] {
  let pairs = 0;
  return ids.flatMap((id) => {
    const die = id === HUNDRED ? hundred(pairs++) : (DICE[id as DieKind] ?? mine(id));
    return die === undefined ? [] : [die];
  });
}
/** Place prise dans un jet : un par corps. */
export const bodiesOf = (id: DieId): number => (id === HUNDRED ? 2 : 1);

export function rollResults(dice: readonly Die[], src: RandomSource): DieResult[] {
  return dice.map((die) => ({ die, faces: rollDice(die.parts.map((p) => p.faces.length), src) }));
}
export const faceOf = (r: DieResult, part = 0): DieFace => r.die.parts[part]!.faces[r.faces[part]! - 1]!;
/** Nombre du résultat ; null pour un mot ou une image. Deux zéros au dé à cent faces : 100. */
export function valueOf(r: DieResult): number | null {
  if (!r.die.numeric) return null;
  const sum = r.faces.reduce((a, _, i) => a + (faceOf(r, i).value ?? 0), 0);
  return r.die.id === HUNDRED && sum === 0 ? 100 : sum;
}
/** Texte d'une marque : ce qu'on lit sur la face. */
export const markText = (m: FaceMark): string => (m.type === "pips" ? String(m.n) : m.type === "image" ? m.picture.name : m.text);
export const resultText = (r: DieResult): string => {
  const v = valueOf(r);
  return v === null ? markText(faceOf(r).mark) : String(v);
};
