// Chargeur unique du vrai module `formats` pour les tests (OI81-R4, même règle que `real-core.ts`) : chargé une fois par
// fichier de test, en Node, par `initSync` sur les octets. Un `.wasm` absent fait échouer le fichier avec la commande qui
// le construit, au lieu de sauter des tests sans bruit.
import { existsSync, readFileSync } from "node:fs";
import { URL as NodeURL, fileURLToPath } from "node:url";

// Le build des tests se passe de `wasm-opt` (que `scripts/verifier.sh` ajoute pour la taille) ; à lancer à la racine du dépôt.
export const FORMATS_BUILD_COMMAND =
  // vocabulaire : outillage d'essai, jamais montré à l'utilisateur
  "cargo build -p roomboard-formats-wasm --target wasm32-unknown-unknown --release && wasm-bindgen --target web --remove-name-section --out-dir apps/web/src/wasm-formats target/wasm32-unknown-unknown/release/roomboard_formats_wasm.wasm";

// Import par URL calculée (`@vite-ignore`), comme `real-core.ts` : un import littéral d'un fichier absent casserait la
// collecte avant le message clair. Le type vient de `typeof import(...)`, effacé à l'exécution.
export type RealFormats = typeof import("../wasm-formats/roomboard_formats_wasm");

// Sous happy-dom (`workspace.test.ts`), le `URL` global mélange les `file:` : toute résolution passe par le `URL` de Node.
export async function loadRealFormats(dir?: URL): Promise<RealFormats> {
  // vocabulaire : outillage d'essai, jamais montré à l'utilisateur
  const base = dir ?? new NodeURL("../wasm-formats/", import.meta.url);
  // vocabulaire : outillage d'essai, jamais montré à l'utilisateur
  const wasmFile = new NodeURL("roomboard_formats_wasm_bg.wasm", base);
  const glue = new NodeURL("roomboard_formats_wasm.js", base);
  for (const f of [wasmFile, glue]) {
    // vocabulaire : outillage d'essai, jamais montré à l'utilisateur
    if (!existsSync(f)) throw new Error(`module formats absent (${fileURLToPath(f)}) ; à la racine du dépôt, construis le module : ${FORMATS_BUILD_COMMAND}`);
  }
  const mod = (await import(/* @vite-ignore */ glue.href)) as RealFormats;
  mod.initSync({ module: readFileSync(wasmFile) });
  return mod;
}

export const realFormats: RealFormats = await loadRealFormats();
