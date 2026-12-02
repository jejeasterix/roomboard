// OJ7 : le vrai cœur Rust ouvre un fichier qui porte `fenetres.dat` (entrée inconnue ignorée), sans aucun changement Rust.
import { expect, it } from "vitest";
import { realCore } from "../test-support/real-core";
import { fenetresOf, withFenetres } from "./fenetres-file";

it("le cœur relit un fichier enregistré avec des fenêtres, et nos fenêtres s'y retrouvent", async () => {
  const core = realCore;
  const plain = core.blank().save("2026-11-20T00:00:00Z", "0.1.0");
  const snap = { countdown: { phase: "paused" as const, durationMs: 600000, leftMs: 90000 }, stopwatch: { elapsedMs: 5000, laps: [] }, clock: { look: "both" as const, exercise: true, minutes: 100 }, ends: { sound: true, blink: false, nextPage: false } };
  const withWin = withFenetres(plain, { version: 1, time: [{ uid: "uid-core", tab: "timer", rect: null, session: snap }] });
  expect(withWin).not.toBe(plain);
  const doc = core.load(withWin);
  expect(doc.pageIds().length).toBeGreaterThan(0);
  expect(fenetresOf(withWin)?.time[0]?.session).toEqual(snap);
  expect(fenetresOf(plain)).toBeNull();
});
