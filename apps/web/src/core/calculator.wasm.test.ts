// Port `Calculator` sur le vrai module Wasm (vrai module chargé par `test-support/real-core.ts` ;
// un `.wasm` absent fait échouer le fichier).
import { expect, it } from "vitest";
import { realWasm } from "../test-support/real-core";
import { createWasmCalculator, type Calculator } from "./calculator";

const calc: Calculator = createWasmCalculator(realWasm);

it("le vrai module wasm est chargé (calculatrice)", () => {
  expect(realWasm.version()).not.toBe("");
});

it("vrai module : (2+3)*4 = 20, 2^10 = 1024", () => {
  expect(calc.evaluate("(2+3)*4")).toEqual({ ok: true, value: 20 });
  expect(calc.evaluate("2^10")).toEqual({ ok: true, value: 1024 });
});

it("vrai module : 1 ÷ 0 → div-by-zero, 2x → unknown-sign x", () => {
  expect(calc.evaluate("1 ÷ 0")).toEqual({ ok: false, error: "div-by-zero" });
  expect(calc.evaluate("2x")).toEqual({ ok: false, error: "unknown-sign", sign: "x" });
});
