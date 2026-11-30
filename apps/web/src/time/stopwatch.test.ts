import { describe, expect, it } from "vitest";
import { elapsedMs, formatElapsed, goLabel, isRunning, lap, lapRows, lapText, MAX_ELAPSED_MS, MAX_LAPS, newStopwatch, reset, toggle } from "./stopwatch";

describe("chronomètre (OH14, DA-2, #19)", () => {
  it("à zéro : 00:00,0, « Démarrer »", () => {
    const s = newStopwatch();
    expect(formatElapsed(elapsedMs(s, 5000))).toBe("00:00,0");
    expect(goLabel(s)).toBe("Démarrer");
    expect(isRunning(s)).toBe(false);
  });
  it("Démarrer, 1,2 s, Tour, 0,5 s, Tour : deux tours, le plus récent en haut (S3)", () => {
    let s = toggle(newStopwatch(), 1000);
    s = lap(s, 2200);
    s = lap(s, 2700);
    expect(lapRows(s).map(lapText)).toEqual(["Tour 2 · 00:00,5 · total 00:01,7", "Tour 1 · 00:01,2 · total 00:01,2"]);
  });
  it("Pause : figé, « Reprendre » ; reprise : le temps s'ajoute", () => {
    const p = toggle(toggle(newStopwatch(), 0), 1500);
    expect(isRunning(p)).toBe(false);
    expect(elapsedMs(p, 99_000)).toBe(1500);
    expect(goLabel(p)).toBe("Reprendre");
    const r = toggle(p, 10_000);
    expect(elapsedMs(r, 10_400)).toBe(1900);
    expect(goLabel(r)).toBe("Pause");
  });
  it("Tour sans effet à l'arrêt ; 99 tours au plus", () => {
    const stopped = newStopwatch();
    expect(lap(stopped, 100)).toBe(stopped);
    let s = toggle(newStopwatch(), 0);
    for (let i = 1; i <= MAX_LAPS + 5; i++) s = lap(s, i * 10);
    expect(s.laps).toHaveLength(MAX_LAPS);
  });
  it("Remettre à zéro : 00:00,0, aucun tour", () => {
    const s = reset();
    expect(formatElapsed(elapsedMs(s, 10_000))).toBe("00:00,0");
    expect(lapRows(s)).toEqual([]);
  });
  it("dixièmes, puis h:mm:ss,d au-delà d'une heure ; plafond 99:59:59,9", () => {
    expect(formatElapsed(12_449)).toBe("00:12,4");
    expect(formatElapsed(3_600_000)).toBe("1:00:00,0");
    expect(formatElapsed(MAX_ELAPSED_MS + 50_000)).toBe("99:59:59,9");
    expect(elapsedMs(toggle(newStopwatch(), 0), 400 * 3_600_000)).toBe(MAX_ELAPSED_MS);
  });
  it("le temps se relit sur l'horloge : lire mille fois sans avancer ne change rien", () => {
    const s = toggle(newStopwatch(), 0);
    for (let i = 0; i < 1000; i++) expect(elapsedMs(s, 2000)).toBe(2000);
  });
});
