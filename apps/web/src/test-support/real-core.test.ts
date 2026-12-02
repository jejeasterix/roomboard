import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { BUILD_COMMAND, loadRealWasm, realCore, realWasm } from "./real-core";

// OI81-L1 : un seul chargeur du vrai module principal ; un `.wasm` absent fait échouer, jamais sauter.
describe("chargeur du vrai module Wasm (OI81-L1)", () => {
  it("un .wasm absent fait échouer avec la commande qui construit le module", async () => {
    const absent = new URL("./absent-oi81/", import.meta.url);
    await expect(loadRealWasm(absent)).rejects.toThrow(`construis le module : ${BUILD_COMMAND}`);
  });

  it("la commande de build n'utilise pas wasm-opt : cargo build puis wasm-bindgen vers src/wasm", () => {
    const verifier = readFileSync(new URL("../../../../scripts/verifier.sh", import.meta.url), "utf8")
      .replace(/\\\n\s*/g, "")
      .replaceAll('"$WASM_OUT"', "apps/web/src/wasm");
    const parties = BUILD_COMMAND.split(" && ");
    expect(parties).toHaveLength(2);
    for (const partie of parties) expect(verifier).toContain(partie);
    expect(BUILD_COMMAND).not.toContain("wasm-opt");
  });

  it("le module présent sert une fabrique du vrai cœur", () => {
    expect(realWasm.version()).not.toBe("");
    const doc = realCore.blank();
    expect(doc.pageIds().length).toBeGreaterThan(0);
    doc.free();
  });
});
