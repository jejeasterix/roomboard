// OT76 : registre des sortes de dés. Une sorte s'ajoute par une entrée ici et une forme dans `shapes.ts` ; une face porte
// une marque (points, texte) à part de sa valeur, pour que d'autres marques s'ajoutent (OT79).
export type DieKind = "d4" | "d6" | "d8" | "d10" | "d12" | "d20";

export type FaceMark = { readonly type: "pips"; readonly n: number } | { readonly type: "text"; readonly text: string; readonly underline: boolean };
export interface DieFace {
  readonly value: number;
  readonly mark: FaceMark;
}
export interface DieSpec {
  readonly label: string;
  /** Légende courte sous une valeur. */
  readonly short: string;
  readonly faces: readonly DieFace[];
}
/** Un dé jeté : sa sorte et le numéro de la face montrée (1 à n). */
export interface DieResult {
  readonly kind: DieKind;
  readonly face: number;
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

export const dieFace = (kind: DieKind, face: number): DieFace => DIE_KINDS[kind].faces[face - 1]!;
export const totalOf = (results: readonly DieResult[]): number => results.reduce((a, r) => a + dieFace(r.kind, r.face).value, 0);
/** Texte d'une marque : ce qu'on lit sur la face. */
export const markText = (m: FaceMark): string => (m.type === "pips" ? String(m.n) : m.text);
