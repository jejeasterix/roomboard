// OK16 (M15) : une courbe est un groupe de la page : un texte « f(x) = 2x + 1 » (le nom et l'expression, dans la couleur
// de la courbe) et ses lignes (une par morceau : 1/x en a deux). Aucun genre d'élément ni commande neuve : une version
// d'avant voit des lignes et un texte groupés ; on les annote au stylo comme tout trait. La courbe se reconnaît à son
// texte ; elle se refait (origine déplacée, pas changé, expression modifiée) par `replaceCurveCommands`, en une étape.
import type { Bounds, Command, CoreDocument, ElementView } from "../core/api";
import type { CurveResult, ExprErrorCode } from "../core/calculator";
import type { Measure } from "../engine/text-layout";
import { PIE_COLORS } from "../charts/chart-paint";
import { sampleCurve, type Axes } from "./curve-sample";

/** Couleurs de la charte, dans l'ordre des courbes posées : les six premières du camembert (M16). */
export const CURVE_COLORS: readonly string[] = Object.freeze(PIE_COLORS.slice(0, 6));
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

/** Groupe et texte « f(x) = … » d'une courbe possible, ou null. */
function curveLabelOf(el: ElementView | null): { readonly group: string; readonly name: string; readonly expr: string; readonly color: string } | null {
  const group = el?.group?.at(-1);
  if (el?.kind !== "text" || group === undefined) return null;
  const m = LABEL.exec(el.text.content);
  return m === null ? null : { group, name: m[1]!, expr: m[2]!, color: el.style.color };
}

/** Courbes de la page, dans l'ordre de leur texte. Le groupe d'une courbe est le plus intérieur de son texte : groupée
 *  avec d'autres éléments (une tangente, un point), elle reste reconnue et ses voisins ne sont pas pris pour ses lignes. */
export function curvesOf(doc: Pick<CoreDocument, "element" | "elementIds"> & Partial<Pick<CoreDocument, "elementIdsOfKind">>, page: string): Curve[] {
  // OR90 : une courbe a un texte groupé « f(x) = … » ; sans lui, la page n'est pas relue élément par élément.
  if (doc.elementIdsOfKind !== undefined && !doc.elementIdsOfKind(page, "text").some((id) => curveLabelOf(doc.element(id)) !== null)) return [];
  const ids = doc.elementIds(page);
  const views = new Map(ids.map((id) => [id, doc.element(id)] as const));
  const groups = new Map<string, string[]>();
  for (const [id, el] of views) {
    for (const g of el?.group ?? []) {
      const list = groups.get(g);
      if (list === undefined) groups.set(g, [id]);
      else list.push(id);
    }
  }
  const out: Curve[] = [];
  for (const [id, el] of views) {
    const c = curveLabelOf(el);
    if (c === null) continue;
    const g = c.group;
    const members = groups.get(g) ?? [];
    const lines = members.filter((x) => x !== id);
    if (lines.length === 0 || !lines.every((x) => { const e = views.get(x); return e?.kind === "shape" && e.shape.shape === "line" && e.group?.at(-1) === g; })) continue;
    out.push({ label: id, ids: members, name: c.name, expr: c.expr, color: c.color, hidden: (el?.look?.opacity ?? 100) === 0 });
  }
  return out;
}

/** Nom et couleur de la courbe suivante : premiers libres. */
export function nextCurve(curves: readonly Curve[]): { name: string; color: string } {
  const names = new Set(curves.map((c) => c.name));
  const colors = new Set(curves.map((c) => c.color));
  return { name: [...NAMES].find((n) => !names.has(n)) ?? "f", color: CURVE_COLORS.find((c) => !colors.has(c)) ?? CURVE_COLORS[curves.length % CURVE_COLORS.length]! };
}

/** OT36 (C26) : écrit comme en classe. Le traceur lit « ² », « ³ » et « − » (`expr.rs`) : l'étiquette se relit telle quelle.
 *  Seuls les exposants 2 et 3 seuls changent (« x^23 », « x^2.5 » et « x^2^3 » gardent leur sens). */
const asInClass = (expr: string): string => expr.replace(/(?<!(?:\^\s*[\d.,]*|[²³])\s*)\^([23])(?!\s*[\d.,^²³])/g, (_, d: string) => (d === "2" ? "²" : "³")).replaceAll("-", "−");
export const curveLabel = (name: string, expr: string): string => `${name}(x) = ${asInClass(expr)}`;

/** Lot de commandes dont chacune ajoute à `made` les ids créés par la précédente ; les fins lisent `made` complet. */
function collecting(cmds: readonly Command[], ends: readonly ((made: readonly string[]) => Command)[]): CurveCommand[] {
  const made: string[] = [];
  const step = (i: number) => (created: readonly string[]) => {
    if (i > 0 && i <= cmds.length) made.push(...created);
    return i < cmds.length ? cmds[i]! : ends[i - cmds.length]!(made);
  };
  return Array.from({ length: cmds.length + ends.length }, (_, i) => step(i));
}

/** Commandes qui posent une courbe (lignes, texte, groupe ; cachée si `hidden`) ; erreur d'écriture du cœur sinon. */
export type CurvePlan = { ok: true; cmds: CurveCommand[] } | { ok: false; error: ExprErrorCode | "outside"; sign?: string };

/** Commandes qui posent une courbe ; erreur d'écriture du cœur, ou `outside` : aucun point dans la page (le groupe d'un
 *  texte seul serait refusé par le cœur). */
export function curveCommands(page: string, spec: CurveSpec, env: CurveEnv, ends: readonly ((made: readonly string[]) => Command)[] = []): CurvePlan {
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
  const cmds = collecting([...lines, text], [
    (made) => ({ type: "Group", ids: [...made] }),
    ...(spec.hidden ? [(made: readonly string[]): Command => ({ type: "SetStyle", ids: [...made], patch: { opacity: 0 } })] : []),
    ...ends,
  ]);
  return { ok: true, cmds };
}

/** Texte au-dessus du bout droit de la courbe, gardé dans la bande. */
function labelAt(pieces: readonly number[][], env: CurveEnv, w: number, h: number): [number, number] {
  // Bout droit le plus à droite (`curveCommands` ne vient ici qu'avec au moins un morceau).
  const [px, py] = pieces.map((p) => [p[p.length - 2]!, p[p.length - 1]!] as const).reduce((best, e) => (e[0] > best[0] ? e : best));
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

/** Courbe refaite : suppression, pose, puis le groupe revient au rang de l'ancienne ; une étape (lot du moteur). Rang lu au
 *  moment du lot (plusieurs courbes refaites ensemble déplacent les rangs), borné à la pile restante. */
export function replaceCurveCommands(doc: Pick<CoreDocument, "elementIds">, page: string, old: Curve, spec: CurveSpec, env: CurveEnv): CurvePlan {
  let rank = 0;
  const r = curveCommands(page, spec, env, [(made) => ({ type: "Restack", ids: [...made], to: Math.max(0, Math.min(rank, doc.elementIds(page).length - made.length)) })]);
  if (!r.ok) return r;
  const remove: CurveCommand = () => {
    const order = doc.elementIds(page);
    rank = Math.min(...old.ids.map((id) => order.indexOf(id)).filter((i) => i >= 0), order.length);
    return { type: "Delete", ids: old.ids };
  };
  return { ok: true, cmds: [remove, ...r.cmds] };
}
