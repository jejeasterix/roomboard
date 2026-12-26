import { describe, expect, it } from "vitest";
import { currentLapMs, elapsedMs, formatElapsed, goLabel, isRunning, lap, lapRows, MAX_ELAPSED_MS, MAX_LAPS, newStopwatch, reset, toggle } from "./stopwatch";

describe("chronomètre (OH14, DA-2, #19)", () => {
  it("à zéro : 00:00,00, « Démarrer »", () => {
    const s = newStopwatch();
    expect(formatElapsed(elapsedMs(s, 5000))).toBe("00:00,00");
    expect(goLabel(s)).toBe("Démarrer");
    expect(isRunning(s)).toBe(false);
  });
  it("Démarrer, 1,2 s, Tour, 0,5 s, Tour : deux tours, le plus récent en haut (S3)", () => {
    let s = toggle(newStopwatch(), 1000);
    s = lap(s, 2200);
    s = lap(s, 2700);
    expect(lapRows(s)).toEqual([
      { n: 2, lapMs: 500, totalMs: 1700, mark: "fastest" },
      { n: 1, lapMs: 1200, totalMs: 1200, mark: "slowest" },
    ]);
  });
  it("OT87 : tour en cours ; un seul tour ou des tours égaux : aucun signe ; à égalité, le premier", () => {
    let s = lap(toggle(newStopwatch(), 0), 1000);
    expect(currentLapMs(s, 1450)).toBe(450);
    expect(lapRows(s).map((r) => r.mark)).toEqual([null]);
    s = lap(s, 2000);
    expect(lapRows(s).map((r) => r.mark)).toEqual([null, null]);
    expect(lapRows({ startedAt: null, carriedMs: 0, laps: [10_000.2, 20_000.9] }).map((r) => r.mark)).toEqual([null, null]);
    s = lap(lap(s, 5000), 8000);
    expect(lapRows(s).map((r) => r.mark)).toEqual([null, "slowest", null, "fastest"]);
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
  it("Remettre à zéro : 00:00,00, aucun tour", () => {
    const s = reset();
    expect(formatElapsed(elapsedMs(s, 10_000))).toBe("00:00,00");
    expect(lapRows(s)).toEqual([]);
  });
  it("centièmes, puis h:mm:ss,cc au-delà d'une heure ; plafond 99:59:59,90", () => {
    expect(formatElapsed(12_449)).toBe("00:12,44");
    expect(formatElapsed(3_600_000)).toBe("1:00:00,00");
    expect(formatElapsed(MAX_ELAPSED_MS + 50_000)).toBe("99:59:59,90");
    expect(elapsedMs(toggle(newStopwatch(), 0), 400 * 3_600_000)).toBe(MAX_ELAPSED_MS);
  });
  it("le temps se relit sur l'horloge : lire mille fois sans avancer ne change rien", () => {
    const s = toggle(newStopwatch(), 0);
    for (let i = 0; i < 1000; i++) expect(elapsedMs(s, 2000)).toBe(2000);
  });
});
