// Configuration des essais de la CLI (OH38). Séparée de vite.config.ts : celui-ci pose `ssr.noExternal: true` pour que le
// build embarque tout dans un seul fichier ; lu par vitest, il faisait inliner node_modules, donc transformer par vite
// pdf.js (pdf.worker.mjs 2,4 Mo, pdf.mjs 1,1 Mo) et three.js (3.module + core, 2,3 Mo) à chaque passe : ~10 s de CPU, qui
// passent à plus de 10 s de mur (délai d'un hook) sous une charge de 16. Ici node_modules reste externe : Node les charge
// tel quel. Le build garde vite.config.ts ; scripts/tests/vitest-cli-externe.test.mjs tient la séparation.
import { defineConfig } from "vitest/config";

// unstubEnvs : les essais de la CLI posent TMPDIR par vi.stubEnv (OH39) ; vitest le rend après chaque essai.
export default defineConfig({ test: { environment: "node", unstubEnvs: true } });
