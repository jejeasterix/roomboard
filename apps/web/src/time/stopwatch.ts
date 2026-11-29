// OH14 (DA-2, cadrage #19) : chronomètre sans DOM. Temps écoulé = reporté + (now − départ) : relu sur l'horloge.
export interface Stopwatch {
  /** Départ de la marche en cours ; null à l'arrêt. */
  readonly startedAt: number | null;
  /** Temps des marches finies. */
  readonly carriedMs: number;
  /** Total à chaque tour, du plus ancien au plus récent. */
  readonly laps: readonly number[];
}
export interface LapRow { readonly n: number; readonly lapMs: number; readonly totalMs: number }
/** Plafond 99:59:59,9. */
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

/** Le tour le plus récent d'abord. */
export function lapRows(s: Stopwatch): readonly LapRow[] {
  return s.laps.map((total, i) => ({ n: i + 1, lapMs: total - (i === 0 ? 0 : s.laps[i - 1]!), totalMs: total })).reverse();
}

/** `mm:ss,d` (dixièmes), `h:mm:ss,d` au-delà d'une heure. */
export function formatElapsed(ms: number): string {
  const v = Math.max(0, Math.min(MAX_ELAPSED_MS, Math.floor(ms)));
  const tenths = Math.floor((v % 1000) / 100);
  const s = Math.floor(v / 1000);
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  return h > 0 ? `${h}:${pad2(m)}:${pad2(sec)},${tenths}` : `${pad2(m)}:${pad2(sec)},${tenths}`;
}

export const lapText = (r: LapRow): string => `Tour ${r.n} · ${formatElapsed(r.lapMs)} · total ${formatElapsed(r.totalMs)}`;

export function goLabel(s: Stopwatch): "Démarrer" | "Pause" | "Reprendre" {
  return s.startedAt !== null ? "Pause" : s.carriedMs > 0 ? "Reprendre" : "Démarrer";
}
