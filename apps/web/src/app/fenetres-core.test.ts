// OJ7 : le vrai cœur Rust ouvre un fichier qui porte `fenetres.dat` (entrée inconnue ignorée), sans aucun changement Rust.
import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { createWasmCore, type WasmModule } from "../core/wasm-core";
import { fenetresOf, withFenetres } from "./fenetres-file";

const wasmFile = new URL("../wasm/roomboard_wasm_bg.wasm", import.meta.url);
it("le cœur relit un fichier enregistré avec des fenêtres, et nos fenêtres s'y retrouvent", async () => {
  const href = new URL("../wasm/roomboard_wasm.js", import.meta.url).href;
  const mod = (await import(/* @vite-ignore */ href)) as WasmModule & { initSync(o: { module: BufferSource }): void };
  mod.initSync({ module: readFileSync(wasmFile) });
  const core = createWasmCore(mod);
  const plain = core.blank().save("2026-11-20T00:00:00Z", "0.1.0");
  const snap = { countdown: { phase: "paused" as const, durationMs: 600000, leftMs: 90000 }, stopwatch: { elapsedMs: 5000, laps: [] }, clock: { look: "both" as const, exercise: true, minutes: 100 }, ends: { sound: true, blink: false, nextPage: false } };
  const withWin = withFenetres(plain, { version: 1, time: [{ uid: "uid-core", tab: "timer", rect: null, session: snap }] });
  expect(withWin).not.toBe(plain);
  const doc = core.load(withWin);
  expect(doc.pageIds().length).toBeGreaterThan(0);
  expect(fenetresOf(withWin)?.time[0]?.session).toEqual(snap);
  expect(fenetresOf(plain)).toBeNull();
});
