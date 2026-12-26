// OH14 (DA-3, cadrage #5, #7, #15, #23 à #28) : séance du temps, une par fenêtre de l'application, sans DOM. Horloges et
// planificateur injectés : un seul minuteur planifié vivant, remis à chaque changement ; la fin est aussi vérifiée à
// chaque rafraîchissement (`refresh`), et ne passe qu'une fois par marche (`settle` du minuteur). Jamais de tics comptés :
// le reste se relit sur `deps.now()`.
import type { ChimePort } from "../platform/chime";
import { HALF_DAY, newClock, randomClock, setExercise, stepClock, type ClockState } from "../time/clock-face";
import * as cd from "../time/countdown";
import * as iv from "../time/intervals";
import * as sw from "../time/stopwatch";
import type { TimeCommand } from "../time/time-keys";
import type { TimeTab } from "../time/time-tab";

export interface EndOptions { readonly sound: boolean; readonly blink: boolean; readonly nextPage: boolean }
export const DEFAULT_ENDS: EndOptions = Object.freeze({ sound: true, blink: true, nextPage: false });
/** La fenêtre clignote 30 s au plus. */
export const BLINK_MAX_MS = 30_000;

/** OT87 (D11) : au réveil d'une page ralentie, un signal passé depuis plus longtemps se tait. */
export const LATE_SIGNAL_MS = 1000;

/** OT87 : le chronomètre du coach montre les tours, ou une séance par intervalles. */
export interface IntervalsView { readonly shown: boolean; readonly sound: boolean; readonly run: iv.IntervalRun }
export interface IntervalsSnapshot { readonly shown: boolean; readonly sound: boolean; readonly plan: iv.IntervalPlan; readonly elapsedMs: number }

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
  /** OT87 (D12) : absents d'un fichier plus ancien, ignorés d'un RoomBoard plus ancien. */
  readonly intervals?: IntervalsSnapshot;
  readonly hourglass?: boolean;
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
  intervals(): IntervalsView;
  hourglass(): boolean;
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
  let coach: IntervalsView = { shown: false, sound: true, run: iv.newRun() };
  /** Place de la séance jusqu'où les signaux sont passés ; −1 : rien encore, le départ compris. */
  let heard = -1;
  let hourglass = false;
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
  const play = (cue?: iv.Cue): void => {
    try {
      deps.chime()?.play(cue);
    } catch {
      // Son impossible : la fin et les phases restent montrées et annoncées.
    }
  };
  const setRun = (run: iv.IntervalRun): void => {
    coach = { ...coach, run };
  };
  /** Un seul minuteur planifié vivant, au plus proche de la fin du minuteur et du signal suivant de la séance par
   *  intervalles : l'ancien est annulé à chaque changement. */
  const arm = (): void => {
    cancel?.();
    cancel = null;
    if (gone) return;
    const now = deps.now();
    const waits: number[] = [];
    if (c.phase === "running" && c.endsAt !== null) waits.push(c.endsAt - now);
    if (coach.run.startedAt !== null) {
      const at = iv.position(coach.run, now);
      waits.push((iv.nextSignalMs(coach.run.plan, at) ?? at) - at);
    }
    if (waits.length === 0) return;
    cancel = deps.schedule(Math.max(0, Math.min(...waits)), () => {
      cancel = null;
      settle();
      settleRun();
      arm();
    });
  };
  /** OT87 (D11) : signaux passés depuis la dernière lecture, un seul joué ; séance au bout : à l'arrêt. Rend vrai à la fin. */
  const settleRun = (): boolean => {
    if (gone || coach.run.startedAt === null) return false;
    const { plan } = coach.run;
    const at = iv.position(coach.run, deps.now());
    const signal = iv.lastSignal(plan, heard, at);
    heard = at;
    // Mesuré sur l'horloge, pas sur la place : au bout de la séance, la place s'arrête, pas le retard.
    const late = signal === null ? 0 : deps.now() - coach.run.startedAt + coach.run.carriedMs - signal.atMs;
    const run = iv.settleEnd(coach.run, deps.now());
    const ended = run !== coach.run;
    if (ended) setRun(run);
    if (signal !== null && coach.sound && late < LATE_SIGNAL_MS) play(signal.cue);
    if (ended) tell();
    return ended;
  };
  /** Passage de la marche à la fin, une seule fois : son, clignotement, page suivante, dans cet ordre ; onglet Minuteur.
   *  L'état passe à `ended` avant tout effet : un rafraîchissement rappelé par le son ou la page ne rejoue pas la fin. */
  const settle = (): boolean => {
    if (gone) return false;
    const r = cd.settle(c, deps.now());
    if (!r.ended) return false;
    c = r.c;
    arm();
    if (ends.sound) play();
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
      setRun(iv.newRun(coach.run.plan));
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
        intervals: { shown: coach.shown, sound: coach.sound, plan: coach.run.plan, elapsedMs: iv.position(coach.run, now) },
        hourglass,
      };
    },
    restore(s) {
      c = { durationMs: s.countdown.durationMs, phase: s.countdown.phase, endsAt: null, leftMs: s.countdown.leftMs, typed: "", typedAt: null };
      w = { startedAt: null, carriedMs: s.stopwatch.elapsedMs, laps: [...s.stopwatch.laps] };
      k = { look: s.clock.look, exercise: s.clock.exercise, minutes: s.clock.minutes };
      ends = { ...s.ends };
      const i = s.intervals;
      coach = i === undefined ? { shown: false, sound: true, run: iv.newRun() } : { shown: i.shown, sound: i.sound, run: { plan: i.plan, startedAt: null, carriedMs: Math.min(i.elapsedMs, iv.totalMs(i.plan)) } };
      heard = coach.run.carriedMs === 0 ? -1 : coach.run.carriedMs;
      hourglass = s.hourglass ?? false;
      blinkUntil = null;
      arm();
      tell();
    },
    countdown: () => c,
    stopwatch: () => w,
    intervals: () => coach,
    hourglass: () => hourglass,
    clock: () => k,
    ends: () => ends,
    blinking: () => blinkUntil !== null && deps.now() < blinkUntil,
    run(cmd) {
      // T8bis : une touche traitée pile après la fin la voit d'abord ; Démarrer ou Espace ne relancent pas dans le même appel.
      const ended = settle();
      const runEnded = settleRun();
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
        case "watch-toggle":
          if (!coach.shown) w = sw.toggle(w, now);
          else if (!runEnded) {
            unlock();
            // Du début (prête ou terminée) : le premier signal compte aussi.
            if (coach.run.startedAt === null && iv.stateOf(coach.run) !== "paused") heard = -1;
            setRun(iv.toggle(coach.run, now));
          }
          break;
        case "lap":
          if (!coach.shown) w = sw.lap(w, now);
          else {
            setRun(iv.skip(coach.run, now));
            // La phase sautée ne sonne plus ; celle qui commence, si.
            if (coach.run.startedAt !== null) heard = coach.run.carriedMs - 1;
            settleRun();
          }
          break;
        case "watch-reset":
          if (!coach.shown) w = sw.reset();
          else setRun(iv.newRun(coach.run.plan));
          break;
        case "watch-mode": coach = { ...coach, shown: cmd.intervals }; break;
        case "plan": if (iv.stateOf(coach.run) === "ready") setRun(iv.newRun(cmd.plan)); break;
        case "interval-sound": coach = { ...coach, sound: cmd.on }; break;
        case "hourglass": hourglass = cmd.on; break;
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
      settleRun();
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
