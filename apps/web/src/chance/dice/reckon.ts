// OT79 : calcul d'un jet : une seule opération entre les dés, puis le bonus. « − » et « ÷ » prennent deux nombres, le plus grand
// d'abord. Le bonus vient après : aucune parenthèse n'est jamais utile (« 4 × 3 + 3 = 15 »). Division qui ne tombe pas juste :
// quotient et reste (« 17 = 5 × 3 + 2 »), sans bonus.
export type Op = "+" | "−" | "×" | "÷";
export const OPS: readonly { readonly op: Op; readonly label: string }[] = [
  { op: "+", label: "Additionner" },
  { op: "−", label: "Soustraire" },
  { op: "×", label: "Multiplier" },
  { op: "÷", label: "Diviser" },
];
export const BONUS_MAX = 20;

export interface Reckoning {
  /** Rang de chaque nombre dans l'ordre du calcul. */
  readonly order: readonly number[];
  readonly op: Op;
  /** Bonus appliqué ; 0 : aucun. */
  readonly bonus: number;
  /** Bonus choisi mais éteint : la division a un reste. */
  readonly bonusOff: boolean;
  /** Les dés et l'opération seuls, « 4 × 3 » : le bonus se montre à part. */
  readonly dice: string;
  /** « 4 × 3 = ? » ; un seul dé sans bonus : son nombre. */
  readonly question: string;
  /** « 4 × 3 = 12 ». */
  readonly answer: string;
  /** Faux : la question donne déjà la réponse. */
  readonly hidden: boolean;
}

/** Pourquoi `op` est éteinte avec `n` nombres ; null : elle sert. */
export const opProblem = (op: Op, n: number): string | null => (op === "+" || op === "×" || n === 2 ? null : "Pour « − » et « ÷ », il faut exactement deux dés à nombres.");
/** L'opération choisie, ou « + » quand le jet ne la permet pas. */
export const usableOp = (op: Op, n: number): Op => (opProblem(op, n) === null ? op : "+");

const shown = (n: number): string => (n < 0 ? `−${-n}` : String(n));
/** « + 3 » ou « − 3 ». */
export const bonusText = (n: number): string => `${n < 0 ? "−" : "+"} ${Math.abs(n)}`;

/** null : aucun dé à nombres, donc ni opération ni bonus. */
export function reckon(values: readonly number[], chosen: Op, bonus: number): Reckoning | null {
  if (values.length === 0) return null;
  const op = usableOp(chosen, values.length);
  const order = values.map((_, i) => i);
  if (op === "−" || op === "÷") order.sort((a, b) => values[b]! - values[a]!);
  const l = order.map((i) => values[i]!);
  const base = { order, op, bonus, bonusOff: false, hidden: true, dice: l.join(` ${op} `) };
  const [a, b] = [l[0]!, l[1] ?? 1];
  if (op === "÷" && a % b !== 0) return { ...base, bonus: 0, bonusOff: bonus !== 0, question: `${a} ÷ ${b} = ?`, answer: `${a} = ${Math.floor(a / b)} × ${b} + ${a % b}` };
  const total = op === "+" ? l.reduce((x, y) => x + y, 0) : op === "×" ? l.reduce((x, y) => x * y, 1) : op === "−" ? a - b : a / b;
  const left = `${base.dice}${bonus === 0 ? "" : ` ${bonusText(bonus)}`}`;
  if (l.length === 1 && bonus === 0) return { ...base, question: left, answer: left, hidden: false };
  return { ...base, question: `${left} = ?`, answer: `${left} = ${shown(total + bonus)}` };
}

const WORDS: Readonly<Record<string, string>> = { "+": "plus", "−": "moins", "×": "fois", "÷": "divisé par", "=": "égale" };
/** Pour le lecteur d'écran, qui passe souvent les signes. */
export const spokenReckoning = (text: string): string => text.split(" ").map((t) => WORDS[t] ?? t.replace("−", "moins ")).join(" ");
