// OH14 (DA-2, cadrage #16 à #18) : minuteur sans DOM. États figés, `now` toujours en paramètre (millisecondes d'une
// horloge monotone) : le reste se relit sur l'horloge, jamais en additionnant des tics.
export type CountdownPhase = "ready" | "running" | "paused" | "ended";
export interface Countdown {
  readonly durationMs: number;
  readonly phase: CountdownPhase;
  /** Fin prévue, en marche seulement. */
  readonly endsAt: number | null;
  /** Reste hors marche : la durée (`ready`), le reste figé (`paused`), 0 (`ended`). */
  readonly leftMs: number;
  /** Chiffres tapés au clavier (deux au plus) et heure du dernier. */
  readonly typed: string;
  readonly typedAt: number | null;
}
export const MINUTE_MS = 60_000;
export const MIN_MINUTES = 1;
export const MAX_MINUTES = 99;
/** « + » mène le reste jusqu'à 99:59. */
export const MAX_LEFT_MS = (99 * 60 + 59) * 1000;
/** Deux chiffres tapés à moins de 1,5 s l'un de l'autre font un nombre. */
export const TYPE_GAP_MS = 1500;
export const DEFAULT_MINUTES = 5;
export const PRESETS: readonly number[] = Object.freeze([1, 3, 5, 10]);

const clampMin = (m: number): number => Math.min(MAX_MINUTES, Math.max(MIN_MINUTES, Math.round(m)));
const pad2 = (n: number): string => String(n).padStart(2, "0");
const idle = (c: Countdown): boolean => c.phase === "ready" || c.phase === "ended";

export function newCountdown(min: number = DEFAULT_MINUTES): Countdown {
  const ms = clampMin(min) * MINUTE_MS;
  return { durationMs: ms, phase: "ready", endsAt: null, leftMs: ms, typed: "", typedAt: null };
}

export function remainingMs(c: Countdown, now: number): number {
  return c.phase === "running" && c.endsAt !== null ? Math.max(0, c.endsAt - now) : c.leftMs;
}

/** « 1 min » … « 10 min » : sans effet en marche ; en pause, remet à `ready` avec la nouvelle durée. */
export function preset(c: Countdown, min: number): Countdown {
  return c.phase === "running" ? c : newCountdown(min);
}

/** Chiffre tapé (0 à 9) : des minutes, deux au plus à moins de 1,5 s ; sans effet en marche ou en pause ; « 0 » seul refusé. */
export function typeDigit(c: Countdown, d: number, now: number): Countdown {
  if (!idle(c) || !Number.isInteger(d) || d < 0 || d > 9) return c;
  const joined = c.typed.length === 1 && c.typedAt !== null && now - c.typedAt < TYPE_GAP_MS;
  const typed = joined ? `${c.typed}${d}` : String(d);
  const min = Number(typed);
  if (min < MIN_MINUTES) return { ...c, typed: typed.length < 2 ? typed : "", typedAt: now };
  return { ...newCountdown(min), typed, typedAt: now };
}

/** Retour arrière : efface le dernier chiffre tapé ; sans effet en marche ou en pause. */
export function eraseDigit(c: Countdown): Countdown {
  if (!idle(c) || c.typed === "") return c;
  const typed = c.typed.slice(0, -1);
  const min = Number(typed);
  if (typed === "" || min < MIN_MINUTES) return { ...c, typed: "", typedAt: null };
  return { ...newCountdown(min), typed, typedAt: c.typedAt };
}

/** « + » et « − » : une minute ; prêt : sur la durée (1 à 99) ; en marche ou en pause : sur le reste. */
export function canStep(c: Countdown, by: 1 | -1, now: number): boolean {
  if (idle(c)) {
    const min = Math.round(c.durationMs / MINUTE_MS);
    return by > 0 ? min < MAX_MINUTES : min > MIN_MINUTES;
  }
  const left = remainingMs(c, now);
  return by > 0 ? left < MAX_LEFT_MS : left >= MINUTE_MS;
}

export function step(c: Countdown, by: 1 | -1, now: number): Countdown {
  if (!canStep(c, by, now)) return c;
  if (idle(c)) return newCountdown(Math.round(c.durationMs / MINUTE_MS) + by);
  const left = Math.min(MAX_LEFT_MS, remainingMs(c, now) + by * MINUTE_MS);
  return c.phase === "running" ? { ...c, endsAt: now + left } : { ...c, leftMs: left };
}

/** Démarrer (prêt ou fini : depuis la durée) ou Reprendre (en pause : depuis le reste) ; sans effet en marche. */
export function start(c: Countdown, now: number): Countdown {
  if (c.phase === "running") return c;
  const left = c.phase === "paused" ? c.leftMs : c.durationMs;
  return { ...c, phase: "running", endsAt: now + left, leftMs: left, typed: "", typedAt: null };
}

export function pause(c: Countdown, now: number): Countdown {
  if (c.phase !== "running") return c;
  return { ...c, phase: "paused", endsAt: null, leftMs: remainingMs(c, now) };
}

export function toggle(c: Countdown, now: number): Countdown {
  return c.phase === "running" ? pause(c, now) : start(c, now);
}

/** R : retour à `ready`, durée gardée. */
export function reset(c: Countdown): Countdown {
  return { ...c, phase: "ready", endsAt: null, leftMs: c.durationMs, typed: "", typedAt: null };
}

/** Passage de la marche à la fin, une seule fois : `ended` vrai seulement sur ce passage. */
export function settle(c: Countdown, now: number): { readonly c: Countdown; readonly ended: boolean } {
  if (c.phase !== "running" || c.endsAt === null || now < c.endsAt) return { c, ended: false };
  return { c: { ...c, phase: "ended", endsAt: null, leftMs: 0 }, ended: true };
}

/** Reste `mm:ss`, arrondi à la seconde supérieure : « 00:01 » jusqu'à la fin. */
export function formatCountdown(ms: number): string {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return `${pad2(Math.floor(s / 60))}:${pad2(s % 60)}`;
}

export function goLabel(phase: CountdownPhase): "Démarrer" | "Pause" | "Reprendre" {
  return phase === "running" ? "Pause" : phase === "paused" ? "Reprendre" : "Démarrer";
}
