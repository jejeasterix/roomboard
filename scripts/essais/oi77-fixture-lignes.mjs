#!/usr/bin/env node
// OI77 (D6) : enregistre une VRAIE sortie de recognize(img, {}, { blocks: true }) de la page de test propre, aplatie en
// lignes { texte, x, y, w, h, confiance } (pixels de l'image lue), pour le test de conversion de poser.ts.
// Usage : node scripts/essais/oi77-fixture-lignes.mjs   (écrit apps/web/src/reconnaissance/fixtures/lignes-page-fr.json)
import { readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import { ROOT } from "./commun.mjs";

const { createWorker } = createRequire(join(ROOT, "apps", "web", "package.json"))("tesseract.js");
const png = readFileSync(join(ROOT, "apps", "web", "src", "fixtures", "oi77-page-scannee-fr.png"));
const worker = await createWorker("fra", 1, { langPath: join(ROOT, "apps", "web", "reconnaissance-langues"), gzip: true, cacheMethod: "none" });
try {
  const { data } = await worker.recognize(png, {}, { blocks: true });
  const lignes = (data.blocks ?? [])
    .flatMap((b) => b.paragraphs)
    .flatMap((p) => p.lines)
    .map((l) => ({ texte: l.text.replace(/\s+$/, ""), x: l.bbox.x0, y: l.bbox.y0, w: l.bbox.x1 - l.bbox.x0, h: l.bbox.y1 - l.bbox.y0, confiance: l.confidence }));
  const sortie = join(ROOT, "apps", "web", "src", "reconnaissance", "fixtures", "lignes-page-fr.json");
  writeFileSync(sortie, JSON.stringify({ largeurLue: 1240, hauteurLue: 1754, lignes }, null, 2) + "\n");
  console.log(lignes.length, "lignes écrites");
} finally {
  await worker.terminate();
}
