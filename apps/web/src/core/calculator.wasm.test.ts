// Port `Calculator` sur le vrai module Wasm chargé en Node par `initSync` (patron `engine/zone-s6-banc.test.ts`) ;
// sous `ROOMBOARD_WASM_REQUIRED=1`, un `.wasm` absent fait échouer ce fichier au lieu de le sauter.
import { expect, it } from "vitest";
import { createWasmCalculator, type Calculator } from "./calculator";

interface NodeFs { existsSync(p: URL): boolean; readFileSync(p: URL): Uint8Array }
const fs = (await import(/* @vite-ignore */ `node:${"fs"}`)) as NodeFs;
const env = (globalThis as { process?: { env: Record<string, string | undefined> } }).process?.env ?? {};
const wasmFile = new URL("../wasm/roomboard_wasm_bg.wasm", import.meta.url);
const present = fs.existsSync(wasmFile);
type WasmJs = typeof import("../wasm/roomboard_wasm");
async function load(): Promise<Calculator> {
  const href = new URL("../wasm/roomboard_wasm.js", import.meta.url).href;
  const mod = (await import(/* @vite-ignore */ href)) as WasmJs;
  mod.initSync({ module: fs.readFileSync(wasmFile) });
  return createWasmCalculator(mod);
}
const calc: Calculator | null = present ? await load() : null;
const need = (): Calculator => {
  if (calc === null) throw new Error("module wasm absent");
  return calc;
};

it("le module wasm est présent quand il est exigé (calculatrice)", () => {
  if (env["ROOMBOARD_WASM_REQUIRED"] === "1") expect(present).toBe(true);
});

it.skipIf(!present)("vrai module : (2+3)*4 = 20, 2^10 = 1024", () => {
  expect(need().evaluate("(2+3)*4")).toEqual({ ok: true, value: 20 });
  expect(need().evaluate("2^10")).toEqual({ ok: true, value: 1024 });
});

it.skipIf(!present)("vrai module : 1 ÷ 0 → div-by-zero, 2x → unknown-sign x", () => {
  expect(need().evaluate("1 ÷ 0")).toEqual({ ok: false, error: "div-by-zero" });
  expect(need().evaluate("2x")).toEqual({ ok: false, error: "unknown-sign", sign: "x" });
});
