import { describe, expect, it } from "vitest";
import { canStep, eraseDigit, formatCountdown, goLabel, MAX_LEFT_MS, newCountdown, pause, preset, remainingMs, reset, settle, start, step, toggle, typeDigit } from "./countdown";

const MIN = 60_000;
describe("minuteur (OH14, DA-2, #16 à #18)", () => {
  it("05:00 au départ, prêt, bouton « Démarrer »", () => {
    const c = newCountdown();
    expect(c.phase).toBe("ready");
    expect(formatCountdown(remainingMs(c, 0))).toBe("05:00");
    expect(goLabel(c.phase)).toBe("Démarrer");
  });
  it("« 3 min » : 03:00 ; « + » : 04:00 ; « − » deux fois : 02:00 (S1)", () => {
    let c = preset(newCountdown(), 3);
    expect(formatCountdown(remainingMs(c, 0))).toBe("03:00");
    c = step(c, 1, 0);
    expect(formatCountdown(remainingMs(c, 0))).toBe("04:00");
    c = step(step(c, -1, 0), -1, 0);
    expect(formatCountdown(remainingMs(c, 0))).toBe("02:00");
  });
  it("01:59 après 1,5 s de marche", () => {
    const c = start(preset(newCountdown(), 2), 10_000);
    expect(goLabel(c.phase)).toBe("Pause");
    expect(formatCountdown(remainingMs(c, 11_500))).toBe("01:59");
    expect(formatCountdown(remainingMs(c, 13_500))).toBe("01:57");
  });
  it("le reste se relit sur l'horloge : lire mille fois sans avancer ne change rien, un saut de 30 s se voit d'un coup", () => {
    const c = start(newCountdown(), 0);
    for (let i = 0; i < 1000; i++) expect(remainingMs(c, 0)).toBe(5 * MIN);
    expect(remainingMs(c, 30_000)).toBe(5 * MIN - 30_000);
  });
  it("« 00:01 » jusqu'à la fin, « 00:00 » à la fin ; settle : une seule fin", () => {
    const c = start(newCountdown(1), 0);
    expect(formatCountdown(remainingMs(c, MIN - 1))).toBe("00:01");
    expect(settle(c, MIN - 1).ended).toBe(false);
    const done = settle(c, MIN);
    expect(done.ended).toBe(true);
    expect(done.c.phase).toBe("ended");
    expect(formatCountdown(remainingMs(done.c, MIN + 5000))).toBe("00:00");
    expect(settle(done.c, MIN + 5000).ended).toBe(false);
  });
  it("pause fige le reste ; reprise repart du reste (« Reprendre »)", () => {
    const p = pause(start(newCountdown(1), 0), 20_000);
    expect(p.phase).toBe("paused");
    expect(goLabel(p.phase)).toBe("Reprendre");
    expect(remainingMs(p, 99_000)).toBe(40_000);
    const r = start(p, 100_000);
    expect(remainingMs(r, 110_000)).toBe(30_000);
    expect(toggle(r, 110_000).phase).toBe("paused");
  });
  it("Entrée (start) sans effet en marche", () => {
    const c = start(newCountdown(), 0);
    expect(start(c, 5000)).toBe(c);
  });
  it("chiffres : « 1 » puis « 0 » à moins de 1,5 s : 10 min ; « 0 » à 1,5 s ou plus : refusé seul", () => {
    const one = typeDigit(newCountdown(), 1, 0);
    expect(one.durationMs).toBe(MIN);
    expect(typeDigit(one, 0, 1499).durationMs).toBe(10 * MIN);
    expect(typeDigit(one, 0, 1500).durationMs).toBe(MIN);
  });
  it("« 0 » seul refusé ; « 0 » puis « 5 » : 5 min ; « 0 » « 0 » : refusé", () => {
    const zero = typeDigit(newCountdown(3), 0, 0);
    expect(zero.durationMs).toBe(3 * MIN);
    expect(typeDigit(zero, 5, 100).durationMs).toBe(5 * MIN);
    expect(typeDigit(zero, 0, 100).durationMs).toBe(3 * MIN);
  });
  it("deux chiffres au plus : le troisième recommence", () => {
    const c = typeDigit(typeDigit(typeDigit(newCountdown(), 1, 0), 2, 100), 3, 200);
    expect(c.durationMs).toBe(3 * MIN);
  });
  it("chiffres et Retour arrière sans effet en marche ou en pause", () => {
    const run = start(newCountdown(), 0);
    expect(typeDigit(run, 7, 10)).toBe(run);
    expect(eraseDigit(run)).toBe(run);
    const p = pause(run, 10);
    expect(typeDigit(p, 7, 20)).toBe(p);
  });
  it("Retour arrière efface le dernier chiffre : « 10 » → 1 min", () => {
    const ten = typeDigit(typeDigit(newCountdown(), 1, 0), 0, 100);
    const back = eraseDigit(ten);
    expect(back.durationMs).toBe(MIN);
    expect(back.typed).toBe("1");
  });
  it("1 à 99 min : « − » grisé à 1 min, « + » grisé à 99 min, bornes", () => {
    expect(canStep(newCountdown(1), -1, 0)).toBe(false);
    expect(step(newCountdown(1), -1, 0).durationMs).toBe(MIN);
    expect(canStep(newCountdown(99), 1, 0)).toBe(false);
    expect(newCountdown(150).durationMs).toBe(99 * MIN);
    expect(newCountdown(0).durationMs).toBe(MIN);
  });
  it("en marche : « − » grisé sous 1 min de reste ; « + » jusqu'à 99:59", () => {
    const c = start(newCountdown(1), 0);
    expect(canStep(c, -1, 1)).toBe(false);
    const big = step(start(newCountdown(99), 0), 1, 0);
    expect(remainingMs(big, 0)).toBe(MAX_LEFT_MS);
    expect(formatCountdown(MAX_LEFT_MS)).toBe("99:59");
    expect(canStep(big, 1, 0)).toBe(false);
    expect(remainingMs(step(start(newCountdown(5), 0), 1, 30_000), 30_000)).toBe(5 * MIN + 30_000);
  });
  it("durées toutes prêtes : sans effet en marche ; en pause, remettent à prêt avec la nouvelle durée", () => {
    const run = start(newCountdown(), 0);
    expect(preset(run, 3)).toBe(run);
    const p = preset(pause(run, 1000), 10);
    expect(p.phase).toBe("ready");
    expect(p.durationMs).toBe(10 * MIN);
  });
  it("R : retour à prêt, durée gardée ; Démarrer après la fin repart de la durée", () => {
    const c = start(newCountdown(3), 0);
    const r = reset(c);
    expect(r.phase).toBe("ready");
    expect(remainingMs(r, 50_000)).toBe(3 * MIN);
    const ended = settle(c, 3 * MIN).c;
    expect(goLabel(ended.phase)).toBe("Démarrer");
    expect(remainingMs(start(ended, 200_000), 200_000)).toBe(3 * MIN);
  });
});
