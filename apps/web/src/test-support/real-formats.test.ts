import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { FORMATS_BUILD_COMMAND, loadRealFormats, realFormats } from "./real-formats";

// OI81-R4 : un seul chargeur du vrai module `formats` ; un `.wasm` absent fait échouer, jamais sauter.
describe("chargeur du vrai module formats (OI81-R4)", () => {
  it("un .wasm absent fait échouer avec la commande qui construit le module", async () => {
    const absent = new URL("./absent-oi81-r4/", import.meta.url);
    await expect(loadRealFormats(absent)).rejects.toThrow(`construis le module : ${FORMATS_BUILD_COMMAND}`);
  });

  it("la commande de build n'utilise pas wasm-opt : cargo build puis wasm-bindgen vers src/wasm-formats", () => {
    const verifier = readFileSync(new URL("../../../../scripts/verifier.sh", import.meta.url), "utf8")
      .replace(/\\\n\s*/g, "")
      .replaceAll('"$FORMATS_OUT"', "apps/web/src/wasm-formats");
    const parties = FORMATS_BUILD_COMMAND.split(" && ");
    expect(parties).toHaveLength(2);
    for (const partie of parties) expect(verifier).toContain(partie);
    expect(FORMATS_BUILD_COMMAND).not.toContain("wasm-opt");
  });

  it("le module présent sert le lecteur de paperboard", () => {
    expect(typeof realFormats.FlipchartReader.open).toBe("function");
  });
});
