// OH14 (DA-3, cadrage #5, #7, #15, #23 à #28) : séance du temps, une par fenêtre de l'application, sans DOM. Horloges et
// planificateur injectés : un seul minuteur planifié vivant, remis à chaque changement ; la fin est aussi vérifiée à
// chaque rafraîchissement (`refresh`), et ne passe qu'une fois par marche (`settle` du minuteur). Jamais de tics comptés :
// le reste se relit sur `deps.now()`.
import type { ChimePort } from "../platform/chime";
import { HALF_DAY, newClock, randomClock, setExercise, stepClock, type ClockState } from "../time/clock-face";
import * as cd from "../time/countdown";
import * as sw from "../time/stopwatch";
import type { TimeCommand } from "../time/time-keys";
import type { TimeTab } from "../time/time-tab";

export interface EndOptions { readonly sound: boolean; readonly blink: boolean; readonly nextPage: boolean }
export const DEFAULT_ENDS: EndOptions = Object.freeze({ sound: true, blink: true, nextPage: false });
/** La fenêtre clignote 30 s au plus. */
export const BLINK_MAX_MS = 30_000;

export interface TimeSessionDeps {
  /** Horloge monotone des durées (`performance.now()`). */
  now(): number;
  /** Heure de l'horloge (`new Date()`). */
  wallClock(): Date;
  /** Planifie `fn` dans `ms` ; rend l'annulation. */
  schedule(ms: number, fn: () => void): () => void;
  /** Son de fin ; null sans Web Audio. */
  chime(): ChimePort | null;
  /** « Passer à la page suivante » : l'App décide (présentation, tableau, annotation). */
  nextPage(): void;
  random?(): number;
}
/** OJ7 : ce qui s'enregistre d'une fenêtre. Une marche en cours est enregistrée arrêtée, avec son temps du moment. */
export interface TimeSnapshot {
  readonly countdown: { readonly phase: "ready" | "paused" | "ended"; readonly durationMs: number; readonly leftMs: number };
  readonly stopwatch: { readonly elapsedMs: number; readonly laps: readonly number[] };
  readonly clock: { readonly look: ClockState["look"]; readonly exercise: boolean; readonly minutes: number };
  readonly ends: EndOptions;
}
export interface TimeSession {
  snapshot(): TimeSnapshot;
  /** Remet l'état enregistré : tout est à l'arrêt, rien ne sonne ni ne clignote. */
  restore(s: TimeSnapshot): void;
  tab(): TimeTab | null;
  open(tab: TimeTab): void;
  close(): void;
  countdown(): cd.Countdown;
  stopwatch(): sw.Stopwatch;
  clock(): ClockState;
  ends(): EndOptions;
  blinking(): boolean;
  run(cmd: TimeCommand): void;
  setEnds(p: Partial<EndOptions>): void;
  ack(): void;
  refresh(): void;
  now(): number;
  wallClock(): Date;
  onChange(cb: () => void): () => void;
  /** App démontée : minuteur planifié annulé, abonnés oubliés, plus aucune fin. */
  dispose(): void;
}

export function createTimeSession(deps: TimeSessionDeps): TimeSession {
  let tab: TimeTab | null = null;
  let c = cd.newCountdown();
  let w = sw.newStopwatch();
  let k = newClock();
  let ends: EndOptions = DEFAULT_ENDS;
  let blinkUntil: number | null = null;
  let cancel: (() => void) | null = null;
  let gone = false;
  const subs = new Set<() => void>();
  const tell = (): void => {
    for (const cb of [...subs]) cb();
  };
  const unlock = (): void => {
    try {
      deps.chime()?.unlock();
    } catch {
      // Sans son : le minuteur marche quand même.
    }
  };
  /** Un seul minuteur planifié vivant : l'ancien est annulé à chaque changement. */
  const arm = (): void => {
    cancel?.();
    cancel = null;
    if (c.phase !== "running" || c.endsAt === null) return;
    cancel = deps.schedule(Math.max(0, c.endsAt - deps.now()), () => {
      cancel = null;
      if (!settle()) arm();
    });
  };
  /** Passage de la marche à la fin, une seule fois : son, clignotement, page suivante, dans cet ordre ; onglet Minuteur.
   *  L'état passe à `ended` avant tout effet : un rafraîchissement rappelé par le son ou la page ne rejoue pas la fin. */
  const settle = (): boolean => {
    if (gone) return false;
    const r = cd.settle(c, deps.now());
    if (!r.ended) return false;
    c = r.c;
    cancel?.();
    cancel = null;
    if (ends.sound) {
      try {
        deps.chime()?.play();
      } catch {
        // Son impossible : la fin reste montrée et annoncée.
      }
    }
    if (ends.blink) blinkUntil = deps.now() + BLINK_MAX_MS;
    if (ends.nextPage) deps.nextPage();
    if (tab !== null) tab = "timer";
    tell();
    return true;
  };
  const mod720 = (m: number): number => ((Math.round(m) % HALF_DAY) + HALF_DAY) % HALF_DAY;
  return {
    tab: () => tab,
    open(t) {
      tab = t;
      tell();
    },
    close() {
      tab = null;
      c = cd.reset(c);
      w = sw.newStopwatch();
      blinkUntil = null;
      arm();
      tell();
    },
    snapshot() {
      const now = deps.now();
      const left = cd.remainingMs(c, now);
      return {
        countdown: { phase: c.phase === "running" || c.phase === "paused" ? "paused" : c.phase, durationMs: c.durationMs, leftMs: c.phase === "ready" ? c.durationMs : left },
        stopwatch: { elapsedMs: sw.elapsedMs(w, now), laps: [...w.laps] },
        clock: { look: k.look, exercise: k.exercise, minutes: k.minutes },
        ends,
      };
    },
    restore(s) {
      c = { durationMs: s.countdown.durationMs, phase: s.countdown.phase, endsAt: null, leftMs: s.countdown.leftMs, typed: "", typedAt: null };
      w = { startedAt: null, carriedMs: s.stopwatch.elapsedMs, laps: [...s.stopwatch.laps] };
      k = { look: s.clock.look, exercise: s.clock.exercise, minutes: s.clock.minutes };
      ends = { ...s.ends };
      blinkUntil = null;
      arm();
      tell();
    },
    countdown: () => c,
    stopwatch: () => w,
    clock: () => k,
    ends: () => ends,
    blinking: () => blinkUntil !== null && deps.now() < blinkUntil,
    run(cmd) {
      // T8bis : une touche traitée pile après la fin la voit d'abord ; Démarrer ou Espace ne relancent pas dans le même appel.
      const ended = settle();
      const now = deps.now();
      switch (cmd.type) {
        case "preset": c = cd.preset(c, cmd.min); break;
        case "digit": c = cd.typeDigit(c, cmd.d, now); break;
        case "erase": c = cd.eraseDigit(c); break;
        case "step": c = cd.step(c, cmd.by, now); break;
        case "start":
        case "toggle":
          if (ended) break;
          if (c.phase !== "running") {
            unlock();
            blinkUntil = null;
          }
          c = cmd.type === "start" ? cd.start(c, now) : cd.toggle(c, now);
          break;
        case "reset": c = cd.reset(c); blinkUntil = null; break;
        case "watch-toggle": w = sw.toggle(w, now); break;
        case "lap": w = sw.lap(w, now); break;
        case "watch-reset": w = sw.reset(); break;
        case "clock-step": k = stepClock(k, cmd.by, deps.wallClock()); break;
        case "clock-random": k = randomClock(k, () => (deps.random !== undefined ? deps.random() : Math.random()), deps.wallClock()); break;
        case "clock-look": k = { ...k, look: cmd.look }; break;
        case "clock-mode": k = setExercise(k, cmd.exercise, deps.wallClock()); break;
        case "clock-set": k = { ...k, exercise: true, minutes: mod720(cmd.minutes) }; break;
      }
      arm();
      tell();
    },
    setEnds(p) {
      ends = { ...ends, ...p };
      tell();
    },
    ack() {
      if (blinkUntil === null) return;
      blinkUntil = null;
      tell();
    },
    refresh() {
      settle();
      if (blinkUntil !== null && deps.now() >= blinkUntil) {
        blinkUntil = null;
        tell();
      }
    },
    now: () => deps.now(),
    wallClock: () => deps.wallClock(),
    onChange(cb) {
      subs.add(cb);
      return () => {
        subs.delete(cb);
      };
    },
    dispose() {
      gone = true;
      cancel?.();
      cancel = null;
      subs.clear();
    },
  };
}
