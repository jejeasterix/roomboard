// OH38 : la configuration que vitest lit dans apps/cli ne doit pas inliner node_modules. `ssr.noExternal: true` sert au
// build de la CLI (un seul fichier) ; lue par vitest, elle fait transformer pdf.js (3,5 Mo) et three.js (2,3 Mo) par vite
// à chaque passe : ~10 s de CPU, au-delà du délai d'un hook sous charge. Joué par scripts/verifier.sh (aucun navigateur).
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const CLI = fileURLToPath(new URL("../../apps/cli/", import.meta.url));
const { loadConfigFromFile } = await import(createRequire(CLI + "package.json").resolve("vite"));
const load = async (file) => (await loadConfigFromFile({ command: "serve", mode: "test" }, CLI + file, CLI)).config;

test("vitest lit apps/cli/vitest.config.ts, qui laisse node_modules externe", async () => {
  assert.ok(existsSync(CLI + "vitest.config.ts"), "apps/cli/vitest.config.ts absent : vitest lirait vite.config.ts (noExternal: true)");
  const c = await load("vitest.config.ts");
  assert.notEqual(c.ssr?.noExternal, true);
  assert.equal(c.test?.environment, "node");
});
test("le build de la CLI garde ssr.noExternal: true (fichier unique)", async () => {
  assert.equal((await load("vite.config.ts")).ssr?.noExternal, true);
});
test("le script « test » de la CLI ne force pas une autre configuration", () => {
  const { scripts } = JSON.parse(readFileSync(CLI + "package.json", "utf8"));
  assert.doesNotMatch(scripts.test, /--config|-c /);
});
