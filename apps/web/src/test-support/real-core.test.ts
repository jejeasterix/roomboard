import { describe, expect, it } from "vitest";
import { BUILD_COMMAND, loadRealWasm, realCore, realWasm } from "./real-core";

// OI81-L1 : un seul chargeur du vrai module principal ; un `.wasm` absent fait échouer, jamais sauter.
describe("chargeur du vrai module Wasm (OI81-L1)", () => {
  it("un .wasm absent fait échouer avec la commande qui construit le module", async () => {
    const absent = new URL("./absent-oi81/", import.meta.url);
    await expect(loadRealWasm(absent)).rejects.toThrow(`construis le module : ${BUILD_COMMAND}`);
  });

  it("la commande de build n'utilise pas wasm-opt : cargo build puis wasm-bindgen vers src/wasm", () => {
    expect(BUILD_COMMAND).toBe(
      "cargo build -p roomboard-wasm --target wasm32-unknown-unknown --release && wasm-bindgen --target web --remove-name-section --out-dir apps/web/src/wasm target/wasm32-unknown-unknown/release/roomboard_wasm.wasm",
    );
  });

  it("le module présent est chargé une fois et sert une fabrique du vrai cœur", () => {
    expect(realWasm.version()).not.toBe("");
    const doc = realCore.blank();
    expect(doc.pageIds().length).toBeGreaterThan(0);
    doc.free();
  });
});
