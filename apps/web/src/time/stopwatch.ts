// OH14 (DA-2, cadrage #19) : chronomètre sans DOM. Temps écoulé = reporté + (now − départ) : relu sur l'horloge.
export interface Stopwatch {
  /** Départ de la marche en cours ; null à l'arrêt. */
  readonly startedAt: number | null;
  /** Temps des marches finies. */
  readonly carriedMs: number;
  /** Total à chaque tour, du plus ancien au plus récent. */
  readonly laps: readonly number[];
}
export interface LapRow { readonly n: number; readonly lapMs: number; readonly totalMs: number; readonly mark: "fastest" | "slowest" | null }
/** Plafond 99:59:59,90 (gardé par OT87 : une 0.1.4 refuse un temps enregistré au-delà). */
export const MAX_ELAPSED_MS = (99 * 3600 + 59 * 60 + 59) * 1000 + 900;
export const MAX_LAPS = 99;

const pad2 = (n: number): string => String(n).padStart(2, "0");

export const newStopwatch = (): Stopwatch => ({ startedAt: null, carriedMs: 0, laps: [] });
export const isRunning = (s: Stopwatch): boolean => s.startedAt !== null;

export function elapsedMs(s: Stopwatch, now: number): number {
  const run = s.startedAt === null ? 0 : Math.max(0, now - s.startedAt);
  return Math.min(MAX_ELAPSED_MS, s.carriedMs + run);
}

/** Démarrer, Pause, Reprendre : le même bouton. */
export function toggle(s: Stopwatch, now: number): Stopwatch {
  return s.startedAt === null ? { ...s, startedAt: now } : { ...s, startedAt: null, carriedMs: elapsedMs(s, now) };
}

/** Tour : en marche seulement, 99 au plus. */
export function lap(s: Stopwatch, now: number): Stopwatch {
  if (s.startedAt === null || s.laps.length >= MAX_LAPS) return s;
  return { ...s, laps: [...s.laps, elapsedMs(s, now)] };
}

export const reset = (): Stopwatch => newStopwatch();

/** Le tour en cours : le temps depuis le dernier « Tour ». */
export const currentLapMs = (s: Stopwatch, now: number): number => Math.max(0, elapsedMs(s, now) - (s.laps.at(-1) ?? 0));

/** Le tour le plus récent d'abord. OT87 : le plus rapide et le plus lent, dès deux temps différents (à égalité, le premier). */
export function lapRows(s: Stopwatch): readonly LapRow[] {
  const times = s.laps.map((total, i) => total - (i === 0 ? 0 : s.laps[i - 1]!));
  // Comparés au centième, comme ils se lisent : deux tours affichés égaux ne se contredisent pas.
  const shown = times.map((t) => Math.floor(t / 10));
  const min = Math.min(...shown);
  const max = Math.max(...shown);
  const fastest = min === max ? -1 : shown.indexOf(min);
  const slowest = min === max ? -1 : shown.indexOf(max);
  return times.map((lapMs, i): LapRow => ({ n: i + 1, lapMs, totalMs: s.laps[i]!, mark: i === fastest ? "fastest" : i === slowest ? "slowest" : null })).reverse();
}

/** `mm:ss,cc` (centièmes, OT87), `h:mm:ss,cc` au-delà d'une heure. */
export function formatElapsed(ms: number): string {
  const v = Math.max(0, Math.min(MAX_ELAPSED_MS, Math.floor(ms)));
  const s = Math.floor(v / 1000);
  const h = Math.floor(s / 3600);
  const tail = `${pad2(Math.floor((s % 3600) / 60))}:${pad2(s % 60)},${pad2(Math.floor((v % 1000) / 10))}`;
  return h > 0 ? `${h}:${tail}` : tail;
}

export function goLabel(s: Stopwatch): "Démarrer" | "Pause" | "Reprendre" {
  return s.startedAt !== null ? "Pause" : s.carriedMs > 0 ? "Reprendre" : "Démarrer";
}
