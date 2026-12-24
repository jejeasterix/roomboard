// OS10 : `document.ybin` abîmé, dans le vrai module Wasm. Les adresses y ont 32 bits : une longueur de 0xFFFFFFFF y
// débordait la somme du curseur de yrs et arrêtait le module, donc tous les onglets. Les tests natifs (64 bits,
// `crates/roomboard-core/tests/mutations.rs`) ne le voient pas.
import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { describeWasm, WEB_SRC } from "./testing";
import { loadCore } from "./wasm-node";

describeWasm("fichier abîmé dans le vrai module (OS10)", () => {
  it("longueur annoncée démesurée, à chaque place du fichier : refus ou lecture, jamais un arrêt", async () => {
    const core = await loadCore(WEB_SRC);
    const file = new URL("../../../crates/roomboard-core/tests/fixtures/tableau-4x3.roomboard", import.meta.url);
    const source = core.load(new Uint8Array(readFileSync(file)));
    const [manifest, ybin] = source.saveParts("2026-12-24T00:00:00Z", "0.1.3");
    source.free();
    let refused = 0;
    for (let at = 0; at < ybin.length; at++) {
      const bad = Uint8Array.from([...ybin.subarray(0, at), 0xff, 0xff, 0xff, 0xff, 0x0f, ...ybin.subarray(at + 1)]);
      try {
        core.loadParts(manifest, bad).free();
      } catch (e) {
        expect(e, `octet ${at}`).not.toBeInstanceOf(WebAssembly.RuntimeError);
        refused++;
      }
    }
    expect(refused).toBeGreaterThan(0);
    core.loadParts(manifest, ybin).free();
  });
});
