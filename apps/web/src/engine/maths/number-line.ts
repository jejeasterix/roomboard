/**
 * OH48 M8 (#17 à #21, #25, DA-2, DA-6) : droite graduée. Un groupe d'éléments ordinaires : une flèche ouverte (l'axe et les
 * grandes graduations d'un seul tracé, dents de ±14, pointe 40 unités après la dernière), une ligne à dents de ±7 (les
 * petites graduations, s'il y en a), un texte par grande graduation (opacité 0 quand les nombres sont masqués : règle de
 * « Cacher »). Relue par sa forme (`readNumberLine`) : une droite déplacée, agrandie ou réduite (OT57) se relit ; tournée ou étirée, elle
 * n'est plus reconnue (R9) et reste un dessin ordinaire. T5 y ajoute le toucher d'un nombre, le point, le bond et le curseur.
 */
import type { CoreDocument, Matrix, ShapeElement } from "../../core/api";
import { applyMatrix, linePath, type Pt } from "../../core/shapes";
import { coordText, nextPointName } from "../repere";
import type { ShapePreview } from "../render/overlay";
import { frenchNumber } from "../table-geom";
import { addCenteredText, INK, lineHeight, unitsOf, viewsIn, type MathsEnv, type MathsKind, type MathsWrite, type NumberLineOpts } from "./kind";

/** #18 : pas proposés. */
export const STEPS: readonly number[] = Object.freeze([0.1, 0.25, 0.5, 1, 2, 5, 10, 25, 50, 100]);
export const LINE_MIN = -1000;
export const LINE_MAX = 1000;
/** #18 : 1 à 40 intervalles (2 à 41 grandes graduations, moins de 50 éléments). */
export const MAX_INTERVALS = 40;
/** R1 : `MAX_INNER_POINTS` (512, `linear.rs:23`) borne la ligne des petites graduations (4 points par dent) : 120 au plus. */
export const MAX_MINOR = 120;
/** #17 : longueur de l'axe, dents, pointe, trait, écart des nombres sous l'axe (unités de page). */
export const LINE_LENGTH = 1500;
export const MAJOR_TOOTH = 14;
export const MINOR_TOOTH = 7;
export const ARROW_TAIL = 40;
export const LINE_WIDTH = 3;
export const NUMBER_GAP = 20;
/** R3 : bande d'une droite (unités de page) : aucune pose dedans ; au-dessus de l'axe, un point (T5). */
export const POINT_BAND = 32;
const EPS = 1e-6;

/** Arrondi au millionième : les valeurs d'une droite restent exactes (0,1 × 3 = 0,3). */
export const round6 = (v: number): number => Math.round(v * 1e6) / 1e6 + 0;
export const intervals = (o: NumberLineOpts): number => Math.round((o.end - o.start) / o.step);

/** #18 : pas de la liste (le plus proche), début borné et multiple du pas, 1 à 40 intervalles, fin recalculée. */
export function normalizeLine(o: NumberLineOpts): NumberLineOpts {
  const want = Number.isFinite(o.step) ? o.step : 1;
  const step = STEPS.reduce((b, s) => (Math.abs(s - want) < Math.abs(b - want) ? s : b), 1);
  const s0 = Number.isFinite(o.start) ? o.start : 0;
  const start = round6(Math.min(LINE_MAX - step, Math.max(LINE_MIN, Math.round(s0 / step) * step)));
  const e0 = Number.isFinite(o.end) ? o.end : start + 10 * step;
  const kMax = Math.max(1, Math.floor((LINE_MAX - start) / step + EPS));
  const k = Math.min(MAX_INTERVALS, kMax, Math.max(1, Math.round((e0 - start) / step)));
  return { start, end: round6(start + k * step), step, minor: o.minor === true, numbers: o.numbers !== false };
}
const sameLine = (a: NumberLineOpts, b: NumberLineOpts): boolean =>
  a.start === b.start && a.end === b.end && a.step === b.step && a.minor === b.minor && a.numbers === b.numbers;

/** #18 : subdivisions d'un pas : pas/10, sauf 2 → /2, 5 et ½ → /5, ¼ → aucune. */
export function minorDivisions(step: number): number {
  if (step === 0.25) return 0;
  if (step === 2) return 2;
  if (step === 5 || step === 0.5) return 5;
  return 10;
}
export const minorCount = (o: NumberLineOpts): number => {
  const d = minorDivisions(o.step);
  return d === 0 ? 0 : intervals(o) * (d - 1);
};
/** R1 : l'interrupteur se grise sans subdivision ou au-delà de 120 petites graduations. */
export const minorAllowed = (o: NumberLineOpts): boolean => minorCount(o) > 0 && minorCount(o) <= MAX_MINOR;
/** #19 : dénominateur des pas ¼ et ½, sinon null. */
export const denomOf = (step: number): number | null => (step === 0.25 ? 4 : step === 0.5 ? 2 : null);

/** #19 : écriture française (`coordText` : virgule, vrai moins, jamais « −0 ») ; ¼ et ½ : fraction non simplifiée de
 *  `denom` (« 2/4 »), entière quand elle tombe juste (« 1 »). */
export function valueText(v: number, denom: number | null): string {
  if (denom !== null) {
    const num = Math.round(v * denom);
    if (Math.abs(num / denom - v) < EPS && num % denom !== 0) return `${num < 0 ? "−" : ""}${Math.abs(num)}/${denom}`;
  }
  return coordText(v);
}
/** Libellé d'un pas dans le panneau : « 0,1 », « ¼ », « ½ », « 2 »… */
export const stepLabel = (step: number): string => (step === 0.25 ? "¼" : step === 0.5 ? "½" : coordText(step));
/** #19 : relecture : « a/b » ou nombre français ; null sinon. */
export function parseValue(s: string): number | null {
  const m = /^([-−]?)(\d+)\/(\d+)$/.exec(s.trim());
  if (m !== null) {
    const d = Number(m[3]);
    return d === 0 ? null : ((m[1] === "" ? 1 : -1) * Number(m[2])) / d;
  }
  return frenchNumber(s.trim());
}

/** #17 : taille des nombres : min(32, 0,6 × écart), au moins 16. */
const numberSize = (gap: number): number => Math.max(16, Math.min(32, 0.6 * gap));

/** Écart le plus petit encore lisible au doigt (unités de page). */
export const MIN_GAP = 32;
/** Part de la largeur visible que la droite peut prendre : centrée, elle laisse place au panneau d'options à gauche. */
export const VIEW_SHARE = 0.5;
/** Longueur de l'axe pour une vue de `viewWidth` unités (pointe comprise) ; absente : longueur pleine. */
export const lineLength = (viewWidth: number | undefined, k: number): number =>
  viewWidth === undefined || !(viewWidth > 0) ? LINE_LENGTH : Math.max(k * MIN_GAP, Math.min(LINE_LENGTH, VIEW_SHARE * viewWidth - ARROW_TAIL));

export const build: MathsKind["build"] = (add, fp, at, env) => {
  const o = normalizeLine(env.opts.numberLine);
  const k = intervals(o);
  const length = lineLength(env.viewWidth, k);
  const gap = length / k;
  const y = at[1];
  const xs = Array.from({ length: k + 1 }, (_, i) => at[0] - length / 2 + i * gap);
  const teeth: number[] = [];
  xs.forEach((x, i) => {
    if (i > 0) teeth.push(x, y);
    teeth.push(x, y - MAJOR_TOOTH, x, y + MAJOR_TOOTH, x, y);
  });
  const axis = add({ type: "AddShape", page: fp, shape: "arrow", x0: xs[0]!, y0: y, x1: xs[k]! + ARROW_TAIL, y1: y, style: { color: INK, width: LINE_WIDTH }, fill: null, points: teeth }).ids[0];
  if (axis === undefined) return null;
  const ids = [axis];
  if (o.minor && minorAllowed(o)) {
    const div = minorDivisions(o.step);
    const small: number[] = [];
    for (let i = 0; i < k; i++) {
      for (let j = 1; j < div; j++) {
        const x = xs[i]! + (j * gap) / div;
        small.push(x, y, x, y - MINOR_TOOTH, x, y + MINOR_TOOTH, x, y);
      }
    }
    const minor = add({ type: "AddShape", page: fp, shape: "line", x0: xs[0]!, y0: y, x1: xs[k]!, y1: y, style: { color: INK, width: 2 }, fill: null, points: small }).ids[0];
    if (minor !== undefined) ids.push(minor);
  }
  const size = numberSize(gap);
  const denom = denomOf(o.step);
  xs.forEach((x, i) => {
    const t = addCenteredText(add, fp, x, y + NUMBER_GAP, valueText(round6(o.start + i * o.step), denom), size, INK, env.measure, o.numbers ? 100 : 0);
    if (t !== null) ids.push(t);
  });
  add({ type: "Group", ids });
  return ids;
};

/** Une droite relue : grandes et petites graduations (x de page), axe (y), valeur affine d'un x, nombres (id, rang). */
export interface NumberLineRead {
  readonly ids: readonly string[];
  readonly y: number;
  readonly majors: readonly number[];
  readonly minors: readonly number[];
  readonly v0: number;
  readonly perUnit: number;
  readonly denom: number | null;
  readonly numbers: readonly { readonly id: string; readonly i: number }[];
}
/** OT57 : échelle d'une matrice sans rotation, égale dans les deux sens (deux doigts) ; null sinon. */
const evenScale = (m: Matrix): number | null => (m[0] > 0 && Math.abs(m[1]) < 1e-6 && Math.abs(m[2]) < 1e-6 && Math.abs(m[0] - m[3]) < 1e-6 ? m[0] : null);
/** Sommets hauts des dents de `tooth` d'une ligne ou flèche sans rotation ni étirement (x de page), et l'y de l'axe. */
function teethOf(e: ShapeElement, tooth: number): { readonly y: number; readonly xs: number[] } | null {
  const k = evenScale(e.transform);
  if (k === null) return null;
  const p = linePath(e.shape.w, e.shape.h, e.shape.points ?? []).map(([x, y]) => applyMatrix(e.transform, x, y));
  const y = p[0]?.[1];
  if (y === undefined) return null;
  const xs: number[] = [];
  for (let i = 0; i + 1 < p.length; i++) {
    const a = p[i]!;
    const b = p[i + 1]!;
    if (Math.abs(a[0] - b[0]) < 0.5 && Math.abs(a[1] - (y - k * tooth)) < 0.5 && Math.abs(b[1] - (y + k * tooth)) < 0.5) xs.push(a[0]);
  }
  return xs.length === 0 ? null : { y, xs };
}

/** DA-2, #21 : la droite de l'unité `ids` (une flèche à dents ±14, au moins deux nombres lisibles), ou null. */
export function readNumberLine(doc: Pick<CoreDocument, "element">, ids: readonly string[]): NumberLineRead | null {
  const views = viewsIn(doc, ids);
  let axis: { readonly y: number; readonly xs: number[] } | null = null;
  let minors: number[] = [];
  for (const v of views) {
    if (v.kind !== "shape" || v.shape.polygon === true) continue;
    if (v.shape.shape === "arrow" && axis === null) axis = teethOf(v, MAJOR_TOOTH);
    else if (v.shape.shape === "line") minors = teethOf(v, MINOR_TOOTH)?.xs ?? minors;
  }
  if (axis === null || axis.xs.length < 2) return null;
  const xs = axis.xs;
  const gap = (xs[xs.length - 1]! - xs[0]!) / (xs.length - 1);
  const read: { readonly id: string; readonly i: number; readonly v: number }[] = [];
  let denom: number | null = null;
  for (const v of views) {
    const k = v.kind === "text" ? evenScale(v.transform) : null;
    if (v.kind !== "text" || k === null) continue;
    const cx = v.transform[4] + (k * v.text.boxWidth) / 2;
    const i = Math.round((cx - xs[0]!) / gap);
    if (i < 0 || i >= xs.length || Math.abs(xs[i]! - cx) > gap / 2) continue;
    const value = parseValue(v.text.content);
    if (value === null) continue;
    const slash = v.text.content.indexOf("/");
    if (slash >= 0) denom = Number(v.text.content.slice(slash + 1));
    read.push({ id: v.id, i, v: value });
  }
  if (read.length < 2) return null;
  const a = read.reduce((m, n) => (n.i < m.i ? n : m));
  const b = read.reduce((m, n) => (n.i > m.i ? n : m));
  if (a.i === b.i) return null;
  const perUnit = (b.v - a.v) / (xs[b.i]! - xs[a.i]!);
  return { ids, y: axis.y, majors: xs, minors, v0: a.v - perUnit * xs[a.i]!, perUnit, denom, numbers: read.map(({ id, i }) => ({ id, i })) };
}
export const readNumberLines = (env: Pick<MathsEnv, "doc" | "page">): NumberLineRead[] =>
  unitsOf(env.doc, env.page).flatMap((u) => {
    const l = readNumberLine(env.doc, u);
    return l === null ? [] : [l];
  });
/** Valeur d'un x de page sur la droite `l`. */
export const valueAt = (l: NumberLineRead, x: number): number => round6(l.v0 + l.perUnit * x);
/** R3 : `at` dans la bande de `l` (±`POINT_BAND` autour de l'axe), entre ses bouts (à `POINT_BAND` près). */
export function nearLine(l: NumberLineRead, at: Pt): boolean {
  const a = l.majors[0]!;
  const b = l.majors[l.majors.length - 1]!;
  return at[0] >= a - POINT_BAND && at[0] <= b + POINT_BAND && Math.abs(at[1] - l.y) <= POINT_BAND;
}

/** #11 : − et + : le pas suivant de la liste (le nombre d'intervalles reste borné). */
export const stepKind: MathsKind["step"] = (o, d) => {
  const i = STEPS.indexOf(o.numberLine.step);
  const s = STEPS[Math.min(STEPS.length - 1, Math.max(0, (i < 0 ? STEPS.indexOf(1) : i) + d))]!;
  return { ...o, numberLine: normalizeLine({ ...o.numberLine, step: s }) };
};
export const normalizeKind: NonNullable<MathsKind["normalize"]> = (o) => {
  const l = normalizeLine(o.numberLine);
  return sameLine(l, o.numberLine) ? o : { ...o, numberLine: l };
};

/** #22 : point d'une droite : disque de 20, rouge, nom de 28 au-dessus. */
export const POINT_DISC = 20;
export const POINT_COLOR = "#e03131";
export const POINT_NAME_SIZE = 28;
/** #23 : bond : bouts 16 au-dessus de l'axe, sommet min(0,4 × écart, 160) plus haut, étiquette de 28 au-dessus. */
export const BOND_LIFT = 16;
export const BOND_MAX = 160;
export const BOND_SIZE = 28;
const BOND_STYLE = { color: INK, width: LINE_WIDTH };

const ticksOf = (l: NumberLineRead): number[] => [...l.majors, ...l.minors].sort((a, b) => a - b);
const nearest = (xs: readonly number[], x: number): number => xs.reduce((b, v) => (Math.abs(v - x) < Math.abs(b - x) ? v : b), xs[0]!);
/** R3 (1) : le nombre d'une droite sous `at` (boîte du texte, opacité 0 comprise). */
function numberAt(env: MathsEnv, lines: readonly NumberLineRead[], at: Pt): { readonly id: string; readonly hidden: boolean } | null {
  for (const l of lines) {
    for (const n of l.numbers) {
      const b = env.doc.bounds([n.id]);
      if (b === null || at[0] < b.x0 || at[0] > b.x1 || at[1] < b.y0 || at[1] > b.y1) continue;
      return { id: n.id, hidden: (env.doc.element(n.id)?.look?.opacity ?? 100) === 0 };
    }
  }
  return null;
}
/** R3 (2) : droite dont la bande au-dessus de l'axe contient `at`, entre ses bouts. */
const lineAbove = (lines: readonly NumberLineRead[], at: Pt): NumberLineRead | null =>
  lines.find((l) => at[0] >= l.majors[0]! - 0.5 && at[0] <= l.majors[l.majors.length - 1]! + 0.5 && at[1] <= l.y + 0.5 && at[1] >= l.y - POINT_BAND) ?? null;

/** #22 : point nommé (« A », « B »… d'après les textes de la page) en (x, y) : disque et nom groupés, à part de la droite. */
function pointWrite(env: MathsEnv, x: number, y: number): MathsWrite {
  const names = env.doc.elementIdsOfKind(env.page, "text").flatMap((id) => {
    const e = env.doc.element(id);
    return e?.kind === "text" ? [e.text.content] : [];
  });
  const name = nextPointName(names);
  return {
    compose: (add, fp) => {
      const r = POINT_DISC / 2;
      const disc = add({ type: "AddShape", page: fp, shape: "ellipse", x0: x - r, y0: y - r, x1: x + r, y1: y + r, style: { color: POINT_COLOR, width: 1 }, fill: POINT_COLOR }).ids[0];
      const text = addCenteredText(add, fp, x, y - r - 6 - lineHeight(POINT_NAME_SIZE), name, POINT_NAME_SIZE, POINT_COLOR, env.measure);
      if (disc === undefined || text === null) return null;
      add({ type: "Group", ids: [disc, text] });
      return [disc, text];
    },
  };
}

interface Bond { readonly line: NumberLineRead; readonly xa: number; readonly xb: number }
/** #23 : départ dans la bande d'une droite (graduation la plus proche, grande ou petite), arrivée ramenée à la graduation
 *  la plus proche de la même droite ; null : départ hors d'une droite, ou même graduation. */
function bondOf(env: MathsEnv, from: Pt, to: Pt, held?: unknown): Bond | null {
  const lines = (held as readonly NumberLineRead[] | undefined) ?? readNumberLines(env);
  const line = lines.find((l) => nearLine(l, from)) ?? null;
  if (line === null) return null;
  const ticks = ticksOf(line);
  const xa = nearest(ticks, from[0]);
  const xb = nearest(ticks, to[0]);
  return Math.abs(xb - xa) < 0.5 ? null : { line, xa, xb };
}
const bondShape = (b: Bond): { readonly y: number; readonly mid: Pt } => {
  const y = b.line.y - BOND_LIFT;
  return { y, mid: [(b.xa + b.xb) / 2, y - Math.min(0.4 * Math.abs(b.xb - b.xa), BOND_MAX)] };
};
/** #23 : « +6 » ou « −2 », écriture du #19. */
export const bondLabel = (d: number, denom: number | null): string => (d > 0 ? `+${valueText(d, denom)}` : valueText(d, denom));
function bondWrite(env: MathsEnv, b: Bond): MathsWrite {
  const g = bondShape(b);
  const label = bondLabel(round6(valueAt(b.line, b.xb) - valueAt(b.line, b.xa)), b.line.denom);
  return {
    compose: (add, fp) => {
      const arrow = add({ type: "AddShape", page: fp, shape: "arrow", x0: b.xa, y0: g.y, x1: b.xb, y1: g.y, style: BOND_STYLE, fill: null, points: [g.mid[0], g.mid[1]], look: { roundness: "round" } }).ids[0];
      const text = addCenteredText(add, fp, g.mid[0], g.mid[1] - 8 - lineHeight(BOND_SIZE), label, BOND_SIZE, INK, env.measure);
      if (arrow === undefined || text === null) return null;
      add({ type: "Group", ids: [arrow, text] });
      return [arrow, text];
    },
  };
}

export const NUMBER_LINE: MathsKind = {
  id: "number-line",
  selectAfterTap: false,
  step: stepKind,
  normalize: normalizeKind,
  build,
  // R3 : 1) un nombre → montré ou caché ; 2) bande au-dessus de l'axe → point ; 3) glisser → bond (`bond`) ; 4) vide → pose.
  // Un autre élément, ou la bande sous l'axe : rien.
  tap: (env, at, tol) => {
    const lines = readNumberLines(env);
    const n = numberAt(env, lines, at);
    if (n !== null) return { run: [{ type: "SetStyle", ids: [n.id], patch: { opacity: n.hidden ? 100 : 0 } }] };
    const l = lineAbove(lines, at);
    if (l !== null) return pointWrite(env, nearest(ticksOf(l), at[0]), l.y);
    return env.doc.hitTest(env.page, at[0], at[1], tol) !== null || lines.some((x) => nearLine(x, at)) ? "ignore" : null;
  },
  find: (env) => readNumberLines(env).map((l) => l.ids),
  // R7 : le curseur ne parcourt que les grandes graduations.
  stops: (env, target) => {
    const l = readNumberLine(env.doc, target);
    return l === null ? [] : l.majors.map((x) => ({ at: [x, l.y] as Pt, value: valueAt(l, x) }));
  },
  act: (env, target, i) => {
    const l = readNumberLine(env.doc, target);
    const x = l?.majors[i];
    return l === null || x === undefined ? null : pointWrite(env, x, l.y);
  },
  // Les droites de la page sont lues une fois, au pointeur posé ; le glisser ne les relit pas à chaque mouvement.
  hold: (env) => readNumberLines(env),
  bond: (env, from, to, held) => {
    const b = bondOf(env, from, to, held);
    return b === null ? null : bondWrite(env, b);
  },
  preview: (env, from, to, held): ShapePreview | null => {
    const b = bondOf(env, from, to, held);
    if (b === null) return null;
    const g = bondShape(b);
    return { shape: "arrow", x0: b.xa, y0: g.y, x1: b.xb, y1: g.y, style: BOND_STYLE, fill: null, points: [g.mid[0], g.mid[1]], look: { roundness: "round" } };
  },
};
