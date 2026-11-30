/** OH48 (DA-1) : sortes branchées sur l'outil Maths ; une sorte de plus = une ligne (T2 à T8). */
import { BASE_TEN } from "./base-ten";
import { FRACTIONS } from "./fractions";
import { MONEY } from "./money";
import { NUMBER_LINE } from "./number-line";
import { TIMES_TABLE } from "./times-table";
import type { MathsKind, MathsOpts, MathsToolId } from "./kind";

export const MATHS_KINDS: Readonly<Partial<Record<MathsToolId, MathsKind>>> = Object.freeze({ "times-table": TIMES_TABLE, "number-line": NUMBER_LINE, fractions: FRACTIONS, "base-ten": BASE_TEN, money: MONEY });

/** Réglages bornés par chaque sorte branchée (`normalize`) ; sans sorte, les mêmes réglages (même objet). */
export function normalizeMaths(o: MathsOpts): MathsOpts {
  let out = o;
  for (const k of Object.values(MATHS_KINDS)) if (k?.normalize !== undefined) out = k.normalize(out);
  return out;
}
