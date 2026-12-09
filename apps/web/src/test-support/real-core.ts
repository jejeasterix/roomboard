// Chargeur unique du vrai module Wasm principal pour les tests (OI81-L1) : chargé une fois par fichier de test, en Node,
// par `initSync` sur les octets. Un `.wasm` absent fait échouer le fichier avec la commande qui le construit,
// au lieu de sauter des tests sans bruit. `node:fs` et `node:url` par imports statiques (`apps/web` a `@types/node`).
import { existsSync, readFileSync } from "node:fs";
import { URL as NodeURL, fileURLToPath } from "node:url";
import type { CoreFactory } from "../core/api";
import { createWasmCore } from "../core/wasm-core";

// Le build des tests se passe de `wasm-opt` (que `scripts/verifier.sh` ajoute pour la taille) ; à lancer à la racine du dépôt.
export const BUILD_COMMAND =
  // vocabulaire : outillage d'essai, jamais montré à l'utilisateur
  "cargo build -p roomboard-wasm --target wasm32-unknown-unknown --release && wasm-bindgen --target web --remove-name-section --out-dir apps/web/src/wasm target/wasm32-unknown-unknown/release/roomboard_wasm.wasm";

// Import par URL calculée (`@vite-ignore`) : un import littéral d'un fichier absent casserait la collecte avant le
// message clair. Le type vient de `typeof import(...)`, effacé à l'exécution.
export type RealWasm = typeof import("../wasm/roomboard_wasm");

// Sous happy-dom (`workspace.test.ts`), le `URL` global mélange les `file:` : toute résolution passe par le `URL` de Node.
export async function loadRealWasm(dir?: URL): Promise<RealWasm> {
  // vocabulaire : outillage d'essai, jamais montré à l'utilisateur
  const base = dir ?? new NodeURL("../wasm/", import.meta.url);
  // vocabulaire : outillage d'essai, jamais montré à l'utilisateur
  const wasmFile = new NodeURL("roomboard_wasm_bg.wasm", base);
  const glue = new NodeURL("roomboard_wasm.js", base);
  for (const f of [wasmFile, glue]) {
    // vocabulaire : outillage d'essai, jamais montré à l'utilisateur
    if (!existsSync(f)) throw new Error(`module Wasm absent (${fileURLToPath(f)}) ; à la racine du dépôt, construis le module : ${BUILD_COMMAND}`);
  }
  const mod = (await import(/* @vite-ignore */ glue.href)) as RealWasm;
  mod.initSync({ module: readFileSync(wasmFile) });
  return mod;
}

export const realWasm: RealWasm = await loadRealWasm();
export const realCore: CoreFactory = createWasmCore(realWasm);
