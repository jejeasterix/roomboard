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

it("OK16 (M15) vrai module : 2x + 1, x² − 3, 1/x coupée en 0 ; faute d'écriture ; la calculatrice refuse toujours x", () => {
  const at = (src: string, xs: number[]) => {
    const r = calc.evaluateAt(src, Float64Array.from(xs));
    return r.ok ? Array.from(r.values) : r;
  };
  expect(at("f(x) = 2x + 1", [0, 1])).toEqual([1, 3]);
  expect(at("x² − 3", [2])).toEqual([1]);
  expect(at("1/x", [-1, 0, 1])).toEqual([-1, NaN, 1]);
  expect(at("2x +", [1])).toEqual({ ok: false, error: "incomplete" });
  expect(calc.evaluate("x")).toEqual({ ok: false, error: "unknown-sign", sign: "x" });
});
