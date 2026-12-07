// OK16 (M15) : une courbe est un groupe de la page : un texte « f(x) = 2x + 1 » (le nom et l'expression, dans la couleur
// de la courbe) et ses lignes (une par morceau : 1/x en a deux). Aucun genre d'élément ni commande neuve : une version
// d'avant voit des lignes et un texte groupés ; on les annote au stylo comme tout trait. La courbe se reconnaît à son
// texte ; elle se refait (origine déplacée, pas changé, expression modifiée) par `replaceCurveCommands`, en une étape.
import type { Bounds, Command, CoreDocument } from "../core/api";
import type { CurveResult, ExprErrorCode } from "../core/calculator";
import type { Measure } from "../engine/text-layout";
import { sampleCurve, type Axes } from "./curve-sample";

/** Couleurs de la charte, dans l'ordre des courbes posées (`docs/design/charte.md`). */
export const CURVE_COLORS: readonly string[] = Object.freeze(["#6044EB", "#2D7DD2", "#27AE60", "#E74C3C", "#182946", "#EAB308"]);
const NAMES = "fghkmpqrstuvw";
export const CURVE_WIDTH = 3;
export const LABEL_SIZE = 28;
const LABEL = /^([a-z])\(x\) = (.+)$/s;
const INPUT_NAME = /^\s*(?:([a-zA-Z])\s*\(\s*x\s*\)|[yY])\s*=\s*/;

export type CurveCommand = Command | ((created: readonly string[]) => Command);
export interface Curve {
  /** Id du texte « f(x) = … ». */
  readonly label: string;
  /** Texte et lignes du groupe. */
  readonly ids: readonly string[];
  readonly name: string;
  readonly expr: string;
  readonly color: string;
  readonly hidden: boolean;
}
export interface CurveSpec { readonly name: string; readonly color: string; readonly expr: string; readonly hidden: boolean }
export interface CurveEnv {
  evaluate(src: string, xs: Float64Array): CurveResult;
  readonly axes: Axes;
  /** Bande tracée : le cadre de la page (Infini : deux pages autour de l'origine). */
  readonly clip: Bounds;
  readonly measure: Measure;
  /** Boîtes des textes des autres courbes : le texte posé descend sous elles plutôt que de les chevaucher. */
  readonly avoid?: readonly Bounds[];
}

/** Saisie lue : nom donné (« g(x) = … ») ou null, expression sans le préfixe. */
export function readCurveInput(src: string): { name: string | null; expr: string } {
  const m = INPUT_NAME.exec(src);
  return { name: m?.[1]?.toLowerCase() ?? null, expr: (m === null ? src : src.slice(m[0].length)).trim() };
}

/** Boîte (page) du texte d'une courbe. */
export function labelBox(doc: Pick<CoreDocument, "element">, c: Curve): Bounds | null {
  const el = doc.element(c.label);
  if (el?.kind !== "text") return null;
  const [x0, y0] = [el.transform[4], el.transform[5]];
  return { x0, y0, x1: x0 + el.text.boxWidth, y1: y0 + el.text.boxHeight };
}

/** Courbes de la page, dans l'ordre de leur texte. Le groupe d'une courbe est le plus intérieur de son texte : groupée
 *  avec d'autres éléments (une tangente, un point), elle reste reconnue et ses voisins ne sont pas pris pour ses lignes. */
export function curvesOf(doc: Pick<CoreDocument, "element" | "elementIds">, page: string): Curve[] {
  const ids = doc.elementIds(page);
  const groups = new Map<string, string[]>();
  for (const id of ids) {
    for (const g of doc.element(id)?.group ?? []) groups.set(g, [...(groups.get(g) ?? []), id]);
  }
  const out: Curve[] = [];
  for (const id of ids) {
    const el = doc.element(id);
    const g = el?.group?.at(-1);
    if (el?.kind !== "text" || g === undefined) continue;
    const m = LABEL.exec(el.text.content);
    const members = groups.get(g) ?? [];
    const lines = members.filter((x) => x !== id);
    if (m === null || lines.length === 0 || !lines.every((x) => { const e = doc.element(x); return e?.kind === "shape" && e.shape.shape === "line" && e.group?.at(-1) === g; })) continue;
    out.push({ label: id, ids: members, name: m[1]!, expr: m[2]!, color: el.style.color, hidden: (el.look?.opacity ?? 100) === 0 });
  }
  return out;
}

/** Nom et couleur de la courbe suivante : premiers libres. */
export function nextCurve(curves: readonly Curve[]): { name: string; color: string } {
  const names = new Set(curves.map((c) => c.name));
  const colors = new Set(curves.map((c) => c.color));
  return { name: [...NAMES].find((n) => !names.has(n)) ?? "f", color: CURVE_COLORS.find((c) => !colors.has(c)) ?? CURVE_COLORS[curves.length % CURVE_COLORS.length]! };
}

export const curveLabel = (name: string, expr: string): string => `${name}(x) = ${expr}`;

/** Ajoute à `made` les ids créés par chaque commande, puis rend `tail(made)` en fin de lot. */
function collecting(cmds: readonly Command[], tail: (made: readonly string[]) => readonly Command[]): CurveCommand[] {
  const made: string[] = [];
  const wrapped: CurveCommand[] = cmds.map((c, i) => (created) => {
    if (i > 0) made.push(...created);
    return c;
  });
  let rest: readonly Command[] | null = null;
  const after = (k: number): CurveCommand => (created) => {
    if (k === 0) made.push(...created);
    rest ??= tail(made);
    return rest[k]!;
  };
  // Les commandes de fin sont connues seulement après le lot : leur nombre est celui de `tail` sur une liste vide.
  return [...wrapped, ...tail([]).map((_, k) => after(k))];
}

/** Commandes qui posent une courbe (lignes, texte, groupe ; cachée si `hidden`) ; erreur d'écriture du cœur sinon. */
export type CurvePlan = { ok: true; cmds: CurveCommand[] } | { ok: false; error: ExprErrorCode | "outside"; sign?: string };

/** Commandes qui posent une courbe ; erreur d'écriture du cœur, ou `outside` : aucun point dans la page (le groupe d'un
 *  texte seul serait refusé par le cœur). */
export function curveCommands(page: string, spec: CurveSpec, env: CurveEnv): CurvePlan {
  const check = env.evaluate(spec.expr, new Float64Array(0));
  if (!check.ok) return { ok: false, error: check.error, ...(check.sign === undefined ? {} : { sign: check.sign }) };
  const pieces = sampleCurve((xs) => {
    const r = env.evaluate(spec.expr, xs);
    return r.ok ? r.values : new Float64Array(xs.length).fill(NaN);
  }, env.axes, env.clip);
  if (pieces.length === 0) return { ok: false, error: "outside" };
  const style = { color: spec.color, width: CURVE_WIDTH };
  const lines: Command[] = pieces.map((p) => ({
    type: "AddShape", page, shape: "line", x0: p[0]!, y0: p[1]!, x1: p[p.length - 2]!, y1: p[p.length - 1]!, style, fill: null, points: p.slice(2, -2),
  }));
  const content = curveLabel(spec.name, spec.expr);
  const boxWidth = Math.ceil(env.measure(content, LABEL_SIZE) + LABEL_SIZE / 8);
  const boxHeight = Math.ceil(LABEL_SIZE * 1.4);
  const [x, y] = labelAt(pieces, env, boxWidth, boxHeight);
  const text: Command = { type: "SetText", page, id: null, x, y, content, color: spec.color, size: LABEL_SIZE, boxWidth, boxHeight };
  const cmds = collecting([...lines, text], (made) => [
    { type: "Group", ids: made },
    ...(spec.hidden ? [{ type: "SetStyle", ids: made, patch: { opacity: 0 } } as Command] : []),
  ]);
  return { ok: true, cmds };
}

/** Texte au-dessus du bout droit le plus haut de la courbe, gardé dans la bande ; sans morceau : près de l'origine. */
function labelAt(pieces: readonly number[][], env: CurveEnv, w: number, h: number): [number, number] {
  const ends = pieces.map((p) => [p[p.length - 2]!, p[p.length - 1]!] as const);
  const right = ends.reduce<readonly [number, number] | null>((best, e) => (best === null || e[0] > best[0] ? e : best), null);
  const [px, py] = right ?? [env.axes.originX + 8, env.axes.originY - 8];
  const x = Math.min(Math.max(env.clip.x0 + 8, px - w - 8), env.clip.x1 - w - 8);
  const y0 = Math.min(Math.max(env.clip.y0 + 8, py - h - 8), env.clip.y1 - h - 8);
  let y = y0;
  const hit = (b: Bounds): boolean => x < b.x1 && x + w > b.x0 && y < b.y1 && y + h > b.y0;
  for (let k = 0; k < 64; k++) {
    const b = (env.avoid ?? []).find(hit);
    if (b === undefined) break;
    y = b.y1 + 4;
  }
  // Poussé hors de la page : le texte reste à sa place première (mieux vaut chevaucher que sortir du cadre).
  return [x, y + h + 8 > env.clip.y1 ? y0 : y];
}

/** Courbe refaite : suppression, pose, puis le groupe revient au rang de l'ancienne ; une étape (lot du moteur). */
export function replaceCurveCommands(doc: Pick<CoreDocument, "elementIds">, page: string, old: Curve, spec: CurveSpec, env: CurveEnv): CurvePlan {
  const r = curveCommands(page, spec, env);
  if (!r.ok) return r;
  // Rang lu au moment du lot (plusieurs courbes refaites ensemble déplacent les rangs), borné à la pile restante.
  let rank = 0;
  const made: string[] = [];
  // Le premier suit `Delete`, qui ne crée rien : ce qu'il voit vient d'avant le lot de cette courbe.
  const track: CurveCommand[] = r.cmds.map((c, i) => (created) => {
    if (i > 0) made.push(...created);
    return typeof c === "function" ? c(created) : c;
  });
  const remove: CurveCommand = () => {
    const order = doc.elementIds(page);
    rank = Math.min(...old.ids.map((id) => order.indexOf(id)).filter((i) => i >= 0), order.length);
    return { type: "Delete", ids: old.ids };
  };
  const restack: CurveCommand = () => {
    const ids = [...new Set(made)].filter((id) => !old.ids.includes(id));
    return { type: "Restack", ids, to: Math.max(0, Math.min(rank, doc.elementIds(page).length - ids.length)) };
  };
  return { ok: true, cmds: [remove, ...track, restack] };
}
