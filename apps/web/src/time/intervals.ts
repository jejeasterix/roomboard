// OT87 (cadrage D6 à D8, D11) : séance par intervalles, sans DOM. Une séance est une suite de phases ; la place dans la
// suite est un temps, reporté + (now − départ), relu sur l'horloge comme le chronomètre : une page ralentie retombe juste.
export interface IntervalPlan {
  readonly prepareS: number;
  readonly workS: number;
  readonly restS: number;
  readonly reps: number;
  readonly sets: number;
  readonly setRestS: number;
}
export type PhaseKind = "prepare" | "work" | "rest" | "set-rest";
export interface Phase { readonly kind: PhaseKind; readonly startMs: number; readonly endMs: number; readonly rep: number; readonly set: number }
export interface IntervalRun {
  readonly plan: IntervalPlan;
  /** Départ de la marche en cours ; null à l'arrêt. */
  readonly startedAt: number | null;
  /** Place dans la séance au dernier arrêt. */
  readonly carriedMs: number;
}
export type IntervalState = "ready" | "running" | "paused" | "done";
export interface Place {
  readonly kind: PhaseKind | "done";
  readonly rep: number;
  readonly set: number;
  readonly leftMs: number;
  readonly next: { readonly kind: PhaseKind; readonly ms: number } | null;
}
/** `tick` : trois dernières secondes d'une phase ; les autres : la phase qui commence. */
export type Cue = "tick" | "work" | "rest" | "end";
export interface Signal { readonly atMs: number; readonly cue: Cue }

const BOUNDS: Readonly<Record<keyof IntervalPlan, readonly [number, number]>> = Object.freeze({
  prepareS: [0, 60],
  workS: [5, 600],
  restS: [0, 600],
  reps: [1, 30],
  sets: [1, 10],
  setRestS: [0, 600],
});
const COUNTS: ReadonlySet<keyof IntervalPlan> = new Set(["reps", "sets"]);
export const PLAN_FIELDS = Object.freeze(Object.keys(BOUNDS)) as readonly (keyof IntervalPlan)[];
const COUNTDOWN_S = 3;

const plan = (workS: number, restS: number, reps: number, sets = 1, setRestS = 60): IntervalPlan => Object.freeze({ prepareS: 10, workS, restS, reps, sets, setRestS });
export const MODELS: readonly { readonly id: string; readonly plan: IntervalPlan }[] = Object.freeze([
  { id: "30-30", plan: plan(30, 30, 10) },
  { id: "20-10", plan: plan(20, 10, 8) },
  { id: "45-15", plan: plan(45, 15, 6, 2, 90) },
]);
export const DEFAULT_PLAN: IntervalPlan = MODELS[0]!.plan;

const known = new WeakMap<IntervalPlan, readonly Phase[]>();
/** Les phases, sans les durées nulles ; aucun repos après le dernier effort d'une série (D7). */
export function phasesOf(p: IntervalPlan): readonly Phase[] {
  const seen = known.get(p);
  if (seen !== undefined) return seen;
  const out: Phase[] = [];
  let t = 0;
  const add = (kind: PhaseKind, s: number, rep: number, set: number): void => {
    if (s === 0) return;
    out.push({ kind, startMs: t, endMs: t + s * 1000, rep, set });
    t += s * 1000;
  };
  add("prepare", p.prepareS, 1, 1);
  for (let set = 1; set <= p.sets; set++) {
    for (let rep = 1; rep <= p.reps; rep++) {
      add("work", p.workS, rep, set);
      if (rep < p.reps) add("rest", p.restS, rep, set);
    }
    if (set < p.sets) add("set-rest", p.setRestS, p.reps, set);
  }
  known.set(p, out);
  return out;
}
export const totalMs = (p: IntervalPlan): number => phasesOf(p).at(-1)!.endMs;

export const newRun = (p: IntervalPlan = DEFAULT_PLAN): IntervalRun => ({ plan: p, startedAt: null, carriedMs: 0 });
export function position(r: IntervalRun, now: number): number {
  return Math.min(totalMs(r.plan), r.carriedMs + (r.startedAt === null ? 0 : Math.max(0, now - r.startedAt)));
}
export function stateOf(r: IntervalRun): IntervalState {
  if (r.startedAt !== null) return "running";
  return r.carriedMs === 0 ? "ready" : r.carriedMs >= totalMs(r.plan) ? "done" : "paused";
}
/** Démarrer, Pause, Reprendre ; terminée, elle repart du début. */
export function toggle(r: IntervalRun, now: number): IntervalRun {
  if (r.startedAt !== null) return { ...r, startedAt: null, carriedMs: position(r, now) };
  return { ...r, startedAt: now, carriedMs: stateOf(r) === "done" ? 0 : r.carriedMs };
}
/** Séance au bout : à l'arrêt, « Terminé ». */
export function settleEnd(r: IntervalRun, now: number): IntervalRun {
  const total = totalMs(r.plan);
  return r.startedAt !== null && position(r, now) >= total ? { ...r, startedAt: null, carriedMs: total } : r;
}
/** Phase suivante, en marche : son début, tout de suite (`settleEnd` arrête la séance après la dernière). */
export function skip(r: IntervalRun, now: number): IntervalRun {
  if (r.startedAt === null) return r;
  const at = position(r, now);
  const end = phasesOf(r.plan).find((x) => at < x.endMs)?.endMs ?? totalMs(r.plan);
  return { ...r, startedAt: now, carriedMs: end };
}

export function placeAt(p: IntervalPlan, ms: number): Place {
  const list = phasesOf(p);
  const i = list.findIndex((x) => ms < x.endMs);
  const x = list[i];
  if (x === undefined) return { kind: "done", rep: p.reps, set: p.sets, leftMs: 0, next: null };
  const n = list[i + 1];
  return { kind: x.kind, rep: x.rep, set: x.set, leftMs: x.endMs - ms, next: n === undefined ? null : { kind: n.kind, ms: n.endMs - n.startMs } };
}

const knownSignals = new WeakMap<IntervalPlan, readonly Signal[]>();
function signalsOf(p: IntervalPlan): readonly Signal[] {
  const seen = knownSignals.get(p);
  if (seen !== undefined) return seen;
  const list = phasesOf(p);
  const out: Signal[] = list[0]!.kind === "work" ? [{ atMs: 0, cue: "work" }] : [];
  list.forEach((x, i) => {
    // Une phase plus courte que le compte (fichier modifié) : jamais un bref avant son début.
    for (let s = COUNTDOWN_S; s > 0; s--) if (x.endMs - s * 1000 > x.startMs) out.push({ atMs: x.endMs - s * 1000, cue: "tick" });
    const n = list[i + 1];
    out.push({ atMs: x.endMs, cue: n === undefined ? "end" : n.kind === "work" ? "work" : "rest" });
  });
  knownSignals.set(p, out);
  return out;
}
/** Le dernier signal passé dans ]`from`, `to`], ou null : au réveil d'une page ralentie, un seul, jamais une rafale. */
export const lastSignal = (p: IntervalPlan, from: number, to: number): Signal | null => signalsOf(p).filter((s) => s.atMs > from && s.atMs <= to).at(-1) ?? null;
export const nextSignalMs = (p: IntervalPlan, ms: number): number | null => signalsOf(p).find((s) => s.atMs > ms)?.atMs ?? null;

/** 5 s jusqu'à 1 min, 15 s jusqu'à 3 min, 30 s ensuite ; les comptes, un par un. */
function stepped(p: IntervalPlan, f: keyof IntervalPlan, by: 1 | -1): number {
  const v = p[f];
  const ref = by > 0 ? v : v - 1;
  const inc = COUNTS.has(f) ? 1 : ref < 60 ? 5 : ref < 180 ? 15 : 30;
  const [lo, hi] = BOUNDS[f];
  return Math.min(hi, Math.max(lo, v + by * inc));
}
export const canStepPlan = (p: IntervalPlan, f: keyof IntervalPlan, by: 1 | -1): boolean => stepped(p, f, by) !== p[f];
export const stepPlan = (p: IntervalPlan, f: keyof IntervalPlan, by: 1 | -1): IntervalPlan => ({ ...p, [f]: stepped(p, f, by) });

/** Réglages lus d'un fichier ; null s'ils sont abîmés ou hors bornes. */
export function readPlan(v: unknown): IntervalPlan | null {
  if (typeof v !== "object" || v === null) return null;
  const o = v as Record<string, unknown>;
  const ok = PLAN_FIELDS.every((f) => Number.isInteger(o[f]) && (o[f] as number) >= BOUNDS[f][0] && (o[f] as number) <= BOUNDS[f][1]);
  return ok ? (Object.fromEntries(PLAN_FIELDS.map((f) => [f, o[f]])) as unknown as IntervalPlan) : null;
}

const pad2 = (n: number): string => String(n).padStart(2, "0");
/** « 30 s », « 1 min », « 1 min 15 ». */
export function formatSeconds(s: number): string {
  const m = Math.floor(s / 60);
  return m === 0 ? `${s} s` : s % 60 === 0 ? `${m} min` : `${m} min ${pad2(s % 60)}`;
}
/** `m:ss`, `h:mm:ss` au-delà d'une heure. */
export function formatTotal(ms: number): string {
  const s = Math.ceil(ms / 1000);
  const m = Math.floor(s / 60);
  return m < 60 ? `${m}:${pad2(s % 60)}` : `${Math.floor(m / 60)}:${pad2(m % 60)}:${pad2(s % 60)}`;
}
/** Temps restant, à la seconde supérieure : les secondes seules sous une minute, plus grandes à l'écran. */
export const formatLeft = (ms: number): string => (Math.ceil(ms / 1000) < 60 ? String(Math.ceil(ms / 1000)) : formatTotal(ms));
