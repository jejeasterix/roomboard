// Chargeur unique du vrai module Wasm principal pour les tests (OI81-L1) : chargé une fois par fichier de test, en Node,
// par `initSync` sur les octets. Un `.wasm` absent fait échouer le fichier avec la commande qui le construit,
// au lieu de sauter des tests sans bruit. `apps/web` n'a pas `@types/node` : `node:fs` par import dynamique typé localement.
import type { CoreFactory } from "../core/api";
import { createWasmCore } from "../core/wasm-core";

// Le build des tests se passe de `wasm-opt` (que `scripts/verifier.sh` ajoute pour la taille) ; à lancer à la racine du dépôt.
export const BUILD_COMMAND =
  "cargo build -p roomboard-wasm --target wasm32-unknown-unknown --release && wasm-bindgen --target web --remove-name-section --out-dir apps/web/src/wasm target/wasm32-unknown-unknown/release/roomboard_wasm.wasm";

// Import par URL calculée (`@vite-ignore`) : un import littéral d'un fichier absent casserait la collecte avant le
// message clair. Le type vient de `typeof import(...)`, effacé à l'exécution.
export type RealWasm = typeof import("../wasm/roomboard_wasm");
interface NodeFs { existsSync(p: URL): boolean; readFileSync(p: URL): Uint8Array }

// Sous happy-dom (`workspace.test.ts`), le `URL` global mélange les `file:` : toute résolution passe par le `URL` de Node.
export async function loadRealWasm(dir?: URL): Promise<RealWasm> {
  const fs = (await import(/* @vite-ignore */ `node:${"fs"}`)) as NodeFs;
  const { URL: NodeUrl } = (await import(/* @vite-ignore */ `node:${"url"}`)) as { URL: typeof URL };
  const base = dir ?? new NodeUrl("../wasm/", import.meta.url);
  const wasmFile = new NodeUrl("roomboard_wasm_bg.wasm", base);
  const glue = new NodeUrl("roomboard_wasm.js", base);
  for (const f of [wasmFile, glue]) {
    if (!fs.existsSync(f)) throw new Error(`module Wasm absent (${f.pathname}) ; à la racine du dépôt, construis le module : ${BUILD_COMMAND}`);
  }
  const mod = (await import(/* @vite-ignore */ glue.href)) as RealWasm;
  mod.initSync({ module: fs.readFileSync(wasmFile) });
  return mod;
}

export const realWasm: RealWasm = await loadRealWasm();
export const realCore: CoreFactory = createWasmCore(realWasm);
