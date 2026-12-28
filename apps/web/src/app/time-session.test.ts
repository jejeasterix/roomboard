import { describe, expect, it, vi } from "vitest";
import { BLINK_MAX_MS, createTimeSession, DEFAULT_ENDS, type TimeSessionDeps } from "./time-session";
import { remainingMs } from "../time/countdown";
import { placeAt, position, stateOf, type Place } from "../time/intervals";
import { elapsedMs } from "../time/stopwatch";

const MIN = 60_000;
function harness(over: Partial<TimeSessionDeps> = {}) {
  let t = 1000;
  const timers: { at: number; fn: () => void; live: boolean }[] = [];
  const chime = { unlock: vi.fn(), play: vi.fn() };
  const nextPage = vi.fn();
  const deps: TimeSessionDeps = {
    now: () => t,
    wallClock: () => new Date(2026, 10, 30, 15, 25, 10),
    schedule: (ms, fn) => {
      const h = { at: t + ms, fn, live: true };
      timers.push(h);
      return () => { h.live = false; };
    },
    chime: () => chime,
    nextPage,
    random: () => 0.5,
    ...over,
  };
  const s = createTimeSession(deps);
  const live = () => timers.filter((h) => h.live);
  /** Le temps avance et les minuteurs planifiés échus se déclenchent. */
  const advance = (ms: number): void => {
    t += ms;
    for (const h of [...timers]) if (h.live && h.at <= t) { h.live = false; h.fn(); }
  };
  /** Le temps avance sans qu'aucun minuteur planifié ne se déclenche (onglet du navigateur en arrière-plan). */
  const jump = (ms: number): void => { t += ms; };
  /** Déclenche le minuteur planifié vivant tout de suite, même avant son heure. */
  const fireEarly = (): void => { for (const h of live()) { h.live = false; h.fn(); } };
  return { s, chime, nextPage, live, advance, jump, fireEarly, now: () => t };
}

describe("séance du temps (OH14, DA-3)", () => {
  it("open : onglet montré ; relancer change d'onglet sans rien remettre à zéro (#5)", () => {
    const { s } = harness();
    expect(s.tab()).toBeNull();
    s.open("timer");
    s.run({ type: "preset", min: 3 });
    s.open("clock");
    expect(s.tab()).toBe("clock");
    expect(s.countdown().durationMs).toBe(3 * MIN);
  });
  it("changer d'onglet n'arrête ni le minuteur ni le chronomètre", () => {
    const { s, advance } = harness();
    s.open("timer");
    s.run({ type: "start" });
    s.open("stopwatch");
    s.run({ type: "watch-toggle" });
    s.open("clock");
    advance(10_000);
    expect(remainingMs(s.countdown(), s.now())).toBe(5 * MIN - 10_000);
    expect(elapsedMs(s.stopwatch(), s.now())).toBe(10_000);
  });
  it("cases par défaut : Son et Clignoter cochés, Passer à la page suivante décoché ; setEnds (#23)", () => {
    const { s } = harness();
    expect(s.ends()).toEqual({ sound: true, blink: true, nextPage: false });
    expect(DEFAULT_ENDS).toEqual({ sound: true, blink: true, nextPage: false });
    s.setEnds({ nextPage: true });
    expect(s.ends()).toEqual({ sound: true, blink: true, nextPage: true });
  });
  it("fin : son, clignotement, page suivante selon les cases, une seule fois par marche", () => {
    const { s, chime, nextPage, advance } = harness();
    s.open("timer");
    s.setEnds({ nextPage: true });
    s.run({ type: "preset", min: 1 });
    s.run({ type: "start" });
    advance(MIN);
    for (let i = 0; i < 20; i++) { s.refresh(); advance(100); }
    expect(s.countdown().phase).toBe("ended");
    expect(chime.play).toHaveBeenCalledTimes(1);
    expect(nextPage).toHaveBeenCalledTimes(1);
    expect(s.blinking()).toBe(true);
  });
  it("fin : cases décochées, ni son, ni clignotement, ni page", () => {
    const { s, chime, nextPage, advance } = harness();
    s.open("timer");
    s.setEnds({ sound: false, blink: false, nextPage: false });
    s.run({ type: "preset", min: 1 });
    s.run({ type: "start" });
    advance(MIN);
    expect(s.countdown().phase).toBe("ended");
    expect(chime.play).not.toHaveBeenCalled();
    expect(nextPage).not.toHaveBeenCalled();
    expect(s.blinking()).toBe(false);
  });
  it("fin : la fenêtre revient sur l'onglet Minuteur (#27)", () => {
    const { s, advance } = harness();
    s.open("timer");
    s.run({ type: "start" });
    s.open("stopwatch");
    advance(5 * MIN);
    expect(s.tab()).toBe("timer");
  });
  it("un seul minuteur planifié vivant, remis à chaque changement (#28)", () => {
    const { s, live } = harness();
    s.open("timer");
    s.run({ type: "start" });
    s.run({ type: "step", by: 1 });
    s.run({ type: "step", by: -1 });
    s.run({ type: "toggle" });
    expect(live()).toHaveLength(0);
    s.run({ type: "toggle" });
    expect(live()).toHaveLength(1);
  });
  it("fin vue au rafraîchissement même si le minuteur planifié ne s'est pas déclenché (onglet en arrière-plan)", () => {
    const { s, chime, jump } = harness();
    s.open("timer");
    s.run({ type: "start" });
    jump(5 * MIN + 400);
    s.refresh();
    expect(s.countdown().phase).toBe("ended");
    expect(chime.play).toHaveBeenCalledTimes(1);
  });
  it("minuteur planifié déclenché trop tôt : replanifié, pas de fin avancée", () => {
    const { s, chime, live, fireEarly } = harness();
    s.open("timer");
    s.run({ type: "start" });
    fireEarly();
    expect(s.countdown().phase).toBe("running");
    expect(chime.play).not.toHaveBeenCalled();
    expect(live()).toHaveLength(1);
  });
  it("le temps se lit sur l'horloge réelle : mille rafraîchissements sans avancer ne changent rien", () => {
    const { s, jump } = harness();
    s.open("timer");
    s.run({ type: "start" });
    for (let i = 0; i < 1000; i++) s.refresh();
    expect(remainingMs(s.countdown(), s.now())).toBe(5 * MIN);
    jump(1500);
    expect(remainingMs(s.countdown(), s.now())).toBe(5 * MIN - 1500);
  });
  it("Fermer arrête et remet à zéro minuteur et chronomètre ; aucune fin après", () => {
    const { s, chime, live, advance } = harness();
    s.open("timer");
    s.run({ type: "preset", min: 3 });
    s.run({ type: "start" });
    s.run({ type: "watch-toggle" });
    s.close();
    expect(s.tab()).toBeNull();
    expect(s.countdown()).toMatchObject({ phase: "ready", durationMs: 3 * MIN });
    expect(elapsedMs(s.stopwatch(), s.now())).toBe(0);
    expect(live()).toHaveLength(0);
    advance(10 * MIN);
    s.refresh();
    expect(chime.play).not.toHaveBeenCalled();
  });
  it("Fermer garde les cases pour la séance", () => {
    const { s } = harness();
    s.setEnds({ sound: false });
    s.close();
    expect(s.ends().sound).toBe(false);
  });
  it("Clignoter : 30 s au plus ; un toucher ou une touche (ack) l'arrête", () => {
    const { s, advance } = harness();
    s.open("timer");
    s.run({ type: "start" });
    advance(5 * MIN);
    expect(s.blinking()).toBe(true);
    advance(BLINK_MAX_MS);
    s.refresh();
    expect(s.blinking()).toBe(false);
    s.run({ type: "start" });
    advance(5 * MIN);
    s.ack();
    expect(s.blinking()).toBe(false);
  });
  it("Démarrer débloque le son (geste de l'utilisateur) ; sans Web Audio, fin sans erreur", () => {
    const { s, chime } = harness();
    s.run({ type: "start" });
    expect(chime.unlock).toHaveBeenCalledTimes(1);
    const silent = harness({ chime: () => null });
    silent.s.open("timer");
    silent.s.run({ type: "toggle" });
    expect(() => silent.advance(5 * MIN)).not.toThrow();
    expect(silent.s.countdown().phase).toBe("ended");
  });
  it("son qui lève : la fin reste montrée", () => {
    const { s, advance } = harness({ chime: () => ({ unlock: () => undefined, play: () => { throw new Error("muet"); } }) });
    s.open("timer");
    s.run({ type: "start" });
    expect(() => advance(5 * MIN)).not.toThrow();
    expect(s.countdown().phase).toBe("ended");
  });
  it("chronomètre : Espace, T, R par commandes", () => {
    const { s, advance } = harness();
    s.run({ type: "watch-toggle" });
    advance(1200);
    s.run({ type: "lap" });
    advance(500);
    s.run({ type: "lap" });
    expect(s.stopwatch().laps).toEqual([1200, 1700]);
    s.run({ type: "watch-reset" });
    expect(s.stopwatch().laps).toEqual([]);
  });
  it("horloge : une flèche en heure actuelle passe en exercice depuis l'heure arrondie aux 5 min ; H ; aspect ; aiguille tirée", () => {
    const { s } = harness();
    s.run({ type: "clock-step", by: 5 });
    expect(s.clock()).toMatchObject({ exercise: true, minutes: 210 });
    s.run({ type: "clock-random" });
    expect(s.clock().minutes % 5).toBe(0);
    expect(s.clock().minutes).not.toBe(210);
    s.run({ type: "clock-look", look: "both" });
    expect(s.clock().look).toBe("both");
    s.run({ type: "clock-mode", exercise: false });
    expect(s.clock().exercise).toBe(false);
    s.run({ type: "clock-set", minutes: 195 });
    expect(s.clock()).toMatchObject({ exercise: true, minutes: 195 });
  });
  it("onChange prévient à chaque commande et à la fin ; désabonnement", () => {
    const { s, advance } = harness();
    const cb = vi.fn();
    const off = s.onChange(cb);
    s.open("timer");
    s.run({ type: "start" });
    const before = cb.mock.calls.length;
    advance(5 * MIN);
    expect(cb.mock.calls.length).toBeGreaterThan(before);
    off();
    const n = cb.mock.calls.length;
    s.run({ type: "reset" });
    expect(cb.mock.calls.length).toBe(n);
  });

  // Tests qui distinguent le bon patron des patrons écartés (tics comptés, fin rejouée, fin une fois par séance).
  it("le minuteur planifié vise la fin entière, pas un tic d'une seconde ; il suit + et − en marche", () => {
    const { s, live, jump, now } = harness();
    s.open("timer");
    s.run({ type: "start" });
    expect(live().map((h) => h.at - now())).toEqual([5 * MIN]);
    s.run({ type: "step", by: 1 });
    expect(live().map((h) => h.at - now())).toEqual([6 * MIN]);
    jump(30_000);
    s.run({ type: "step", by: -1 });
    expect(live().map((h) => h.at - now())).toEqual([4.5 * MIN]);
  });
  it("fin : un rafraîchissement ou une commande appelés depuis le son, la page suivante ou un abonné ne rejouent pas la fin", () => {
    let again: () => void = () => undefined;
    let plays = 0;
    let pages = 0;
    const h = harness({
      chime: () => ({ unlock: () => undefined, play: () => { plays++; again(); } }),
      nextPage: () => { pages++; again(); },
    });
    // Réentrée bornée : sous le mauvais patron (effets avant le passage à `ended`), un échec net plutôt qu'une boucle.
    let calls = 0;
    again = () => {
      if (calls++ >= 4) return;
      h.s.refresh();
      h.s.run({ type: "lap" });
    };
    h.s.onChange(() => h.s.refresh());
    h.s.open("timer");
    h.s.setEnds({ nextPage: true });
    h.s.run({ type: "start" });
    h.advance(5 * MIN);
    h.s.refresh();
    expect(h.s.countdown().phase).toBe("ended");
    expect(plays).toBe(1);
    expect(pages).toBe(1);
  });
  it("une fin par marche, pas une par séance : la deuxième marche a sa propre fin", () => {
    const { s, chime, nextPage, advance } = harness();
    s.open("timer");
    s.setEnds({ nextPage: true });
    s.run({ type: "preset", min: 1 });
    s.run({ type: "start" });
    advance(MIN);
    s.refresh();
    s.run({ type: "start" });
    expect(s.blinking()).toBe(false);
    advance(MIN - 1);
    s.refresh();
    expect(chime.play).toHaveBeenCalledTimes(1);
    advance(1);
    for (let i = 0; i < 5; i++) s.refresh();
    expect(chime.play).toHaveBeenCalledTimes(2);
    expect(nextPage).toHaveBeenCalledTimes(2);
  });
  it("pause : aucune fin pendant la pause ; reprise : la fin tombe au reste, pas à la durée", () => {
    const { s, chime, advance } = harness();
    s.open("timer");
    s.run({ type: "start" });
    advance(2 * MIN);
    s.run({ type: "toggle" });
    advance(10 * MIN);
    s.refresh();
    expect(s.countdown().phase).toBe("paused");
    s.run({ type: "toggle" });
    advance(3 * MIN - 1);
    s.refresh();
    expect(s.countdown().phase).toBe("running");
    advance(1);
    expect(s.countdown().phase).toBe("ended");
    expect(chime.play).toHaveBeenCalledTimes(1);
  });
  it("H sans hasard injecté : repli sur Math.random", () => {
    const spy = vi.spyOn(Math, "random").mockReturnValue(0);
    try {
      const s = createTimeSession({
        now: () => 0,
        wallClock: () => new Date(2026, 10, 30, 15, 25, 10),
        schedule: () => () => undefined,
        chime: () => null,
        nextPage: () => undefined,
      });
      s.run({ type: "clock-random" });
      expect(spy).toHaveBeenCalled();
      expect(s.clock()).toMatchObject({ exercise: true, minutes: 0 });
    } finally {
      spy.mockRestore();
    }
  });
});

describe("OH14 T8bis : fin et commande dans le même appel ; dispose", () => {
  it("une touche traitée pile après la fin ne relance pas une marche (Espace ou Entrée)", () => {
    for (const type of ["toggle", "start"] as const) {
      const { s, jump, chime } = harness();
      s.open("timer");
      s.run({ type: "preset", min: 1 });
      s.run({ type: "start" });
      jump(MIN);
      s.run({ type });
      expect(s.countdown().phase, type).toBe("ended");
      expect(chime.play, type).toHaveBeenCalledTimes(1);
    }
  });
  it("dispose (App démontée) : le minuteur planifié est annulé, ni fin ni abonné prévenu après", () => {
    const { s, live, advance, chime } = harness();
    s.open("timer");
    s.run({ type: "preset", min: 1 });
    s.run({ type: "start" });
    expect(live()).toHaveLength(1);
    const cb = vi.fn();
    s.onChange(cb);
    s.dispose();
    expect(live()).toHaveLength(0);
    advance(MIN);
    s.refresh();
    expect(chime.play).not.toHaveBeenCalled();
    expect(cb).not.toHaveBeenCalled();
  });
});

describe("OT87 : séance par intervalles", () => {
  const PLAN = { prepareS: 10, workS: 20, restS: 10, reps: 3, sets: 1, setRestS: 60 };
  function coach(over: Partial<TimeSessionDeps> = {}) {
    const h = harness(over);
    h.s.open("stopwatch");
    h.s.run({ type: "watch-mode", intervals: true });
    h.s.run({ type: "plan", plan: PLAN });
    const place = (): Place => placeAt(h.s.intervals().run.plan, position(h.s.intervals().run, h.s.now()));
    const cues = (): unknown[] => h.chime.play.mock.calls.map((a) => a[0]);
    return { ...h, place, cues };
  }
  it("une séance entière : chaque signal une fois, à son heure, l'effort et le repos différents, puis la fin", () => {
    const { s, advance, place, cues, live } = coach();
    s.run({ type: "watch-toggle" });
    for (let i = 0; i < 900; i++) { advance(100); s.refresh(); }
    const t = ["tick", "tick", "tick"];
    expect(cues()).toEqual([...t, "work", ...t, "rest", ...t, "work", ...t, "rest", ...t, "work", ...t, "end"]);
    expect(place().kind).toBe("done");
    expect(stateOf(s.intervals().run)).toBe("done");
    expect(live()).toHaveLength(0);
  });
  it("les signaux sont planifiés : fenêtre cachée, aucun rafraîchissement, ils sonnent quand même", () => {
    const { s, advance, cues, live, now } = coach();
    s.run({ type: "watch-toggle" });
    expect(live().map((h) => h.at - now())).toEqual([7000]);
    for (const ms of [7000, 1000, 1000, 1000]) advance(ms);
    expect(cues()).toEqual(["tick", "tick", "tick", "work"]);
  });
  it("page ralentie : la bonne phase au réveil, un signal au plus, et rien s'il est vieux (D11)", () => {
    const { s, jump, place, cues } = coach();
    s.run({ type: "watch-toggle" });
    jump(45_000);
    s.refresh();
    expect(place()).toMatchObject({ kind: "work", rep: 2, leftMs: 15_000 });
    expect(cues()).toEqual([]);
    jump(15_300); // 60,3 s : le repos vient de commencer
    s.refresh();
    s.refresh();
    expect(cues()).toEqual(["rest"]);
    jump(60_000);
    s.refresh();
    expect(place().kind).toBe("done");
    expect(cues()).toEqual(["rest"]);
  });
  it("pause, reprise, phase suivante, recommencer, par les commandes du boîtier", () => {
    const { s, advance, jump, place, cues, live } = coach();
    s.run({ type: "watch-toggle" });
    advance(4000);
    s.run({ type: "watch-toggle" });
    expect(live()).toHaveLength(0);
    jump(60_000);
    s.refresh();
    expect(place().leftMs).toBe(6000);
    s.run({ type: "watch-toggle" });
    s.run({ type: "lap" });
    s.refresh();
    expect(place()).toMatchObject({ kind: "work", rep: 1, leftMs: 20_000 });
    expect(cues()).toEqual(["work"]);
    s.run({ type: "watch-toggle" });
    s.run({ type: "watch-reset" });
    expect(stateOf(s.intervals().run)).toBe("ready");
    expect(s.intervals().run.plan).toEqual(PLAN);
  });
  it("passer la dernière phase : terminé, le son de fin ; Démarrer repart du début", () => {
    const { s, place, cues, chime, advance } = coach();
    s.run({ type: "watch-toggle" });
    expect(chime.unlock).toHaveBeenCalledTimes(1);
    for (let i = 0; i < 6; i++) s.run({ type: "lap" });
    expect(place().kind).toBe("done");
    expect(cues().at(-1)).toBe("end");
    s.run({ type: "watch-toggle" });
    expect(place()).toMatchObject({ kind: "prepare", leftMs: 10_000 });
    chime.play.mockClear();
    advance(7000);
    expect(cues()).toEqual(["tick"]); // la deuxième séance s'entend aussi
  });
  it("Espace ou un toucher pile après la fin ne relance pas la séance", () => {
    const { s, jump, place } = coach();
    s.run({ type: "watch-toggle" });
    jump(90_000);
    s.run({ type: "watch-toggle" });
    expect(place().kind).toBe("done");
  });
  it("son coupé : aucun signal ; les réglages ne changent pas pendant la marche", () => {
    const { s, advance, cues } = coach();
    s.run({ type: "interval-sound", on: false });
    s.run({ type: "watch-toggle" });
    s.run({ type: "plan", plan: { ...PLAN, reps: 9 } });
    advance(10_000);
    expect(cues()).toEqual([]);
    expect(s.intervals().run.plan.reps).toBe(3);
  });
  it("sans préparation, le premier effort sonne au départ", () => {
    const { s, cues } = coach();
    s.run({ type: "plan", plan: { ...PLAN, prepareS: 0 } });
    s.run({ type: "watch-toggle" });
    s.refresh();
    expect(cues()).toEqual(["work"]);
  });
  it("les tours et la séance ne se mélangent pas ; la fin du minuteur ne coupe pas les signaux", () => {
    const { s, advance, chime } = coach();
    s.run({ type: "watch-toggle" });
    s.run({ type: "preset", min: 1 });
    s.run({ type: "start" });
    s.run({ type: "watch-mode", intervals: false });
    s.run({ type: "watch-toggle" });
    advance(1000);
    s.run({ type: "lap" });
    expect(s.stopwatch().laps).toEqual([1000]);
    advance(59_000);
    expect(s.countdown().phase).toBe("ended");
    chime.play.mockClear();
    advance(7000); // 67 s : trois secondes avant l'effort
    expect(chime.play.mock.calls).toEqual([["tick"]]);
  });
  it("enregistrée puis reprise : réglages, son, place dans la séance, à l'arrêt et sans signal ; sablier", () => {
    const { s, advance } = coach();
    s.run({ type: "interval-sound", on: false });
    s.run({ type: "hourglass", on: true });
    s.run({ type: "watch-toggle" });
    advance(15_000);
    const b = harness();
    b.s.restore(s.snapshot());
    expect(b.s.intervals()).toEqual({ shown: true, sound: false, run: { plan: PLAN, startedAt: null, carriedMs: 15_000 } });
    expect(b.s.hourglass()).toBe(true);
    b.s.run({ type: "interval-sound", on: true });
    b.s.run({ type: "watch-toggle" });
    b.s.refresh();
    expect(b.chime.play).not.toHaveBeenCalled();
    const old = s.snapshot();
    const { intervals: _i, hourglass: _h, ...before } = old;
    b.s.restore(before);
    expect([b.s.intervals().shown, b.s.hourglass()]).toEqual([false, false]);
  });
});
