// OS10 : `document.ybin` abîmé, dans le vrai module Wasm. Les adresses y ont 32 bits : une longueur de 0xFFFFFFFF y
// débordait la somme du curseur de yrs et arrêtait le module, donc tous les onglets. Les tests natifs (64 bits,
// `crates/roomboard-core/tests/mutations.rs`) ne le voient pas.
import { readFileSync } from "node:fs";
import { beforeAll, expect, it } from "vitest";
import { describeWasm, WEB_SRC } from "./testing";
import { loadCore } from "./wasm-node";

// Le balayage est coupé en tranches : d'un bloc, il dépassait le délai d'un essai quand le processus manque de CPU.
const SLICES = 4;

describeWasm("fichier abîmé dans le vrai module (OS10)", () => {
  let core: Awaited<ReturnType<typeof loadCore>>;
  let manifest: Uint8Array;
  let ybin: Uint8Array;
  beforeAll(async () => {
    core = await loadCore(WEB_SRC);
    const file = new URL("../../../crates/roomboard-core/tests/fixtures/tableau-4x3.roomboard", import.meta.url);
    const source = core.load(new Uint8Array(readFileSync(file)));
    [manifest, ybin] = source.saveParts("2026-12-24T00:00:00Z", "0.1.3");
    source.free();
  });

  it.each(Array.from({ length: SLICES }, (_, k) => k))("longueur annoncée démesurée, à chaque place du fichier (tranche %i) : refus ou lecture, jamais un arrêt", (k) => {
    let refused = 0;
    const bad = new Uint8Array(ybin.length + 4);
    for (let at = k; at < ybin.length; at += SLICES) {
      bad.set(ybin.subarray(0, at));
      bad.set([0xff, 0xff, 0xff, 0xff, 0x0f], at);
      bad.set(ybin.subarray(at + 1), at + 5);
      try {
        core.loadParts(manifest, bad).free();
      } catch (e) {
        expect(e, `octet ${at}`).not.toBeInstanceOf(WebAssembly.RuntimeError);
        refused++;
      }
    }
    expect(refused).toBeGreaterThan(0);
  });

  it("le fichier intact se lit encore après le balayage", () => {
    core.loadParts(manifest, ybin).free();
  });
});
