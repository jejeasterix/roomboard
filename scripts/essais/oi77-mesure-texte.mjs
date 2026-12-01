#!/usr/bin/env node
// OI77 (D13) : mesure des mots justes de la lecture du texte (tesseract.js sous node, cœur résolu depuis tesseract.js,
// données de langue de apps/web/reconnaissance-langues). Sort en 1 si la page propre française est sous 95 %.
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import { ROOT } from "./commun.mjs";
import { motsJustes } from "./oi77-comptage.mjs";

const SEUIL = 0.95;
const fix = join(ROOT, "apps", "web", "src", "fixtures");
const requireWeb = createRequire(join(ROOT, "apps", "web", "package.json"));
const { createWorker } = requireWeb("tesseract.js");

const pages = [
  { nom: "française propre", png: "oi77-page-scannee-fr.png", txt: "oi77-page-scannee-fr.txt", langue: "fra", seuil: SEUIL },
  { nom: "française dégradée", png: "oi77-page-scannee-fr-degradee.png", txt: "oi77-page-scannee-fr.txt", langue: "fra", seuil: null },
  { nom: "anglaise", png: "oi77-page-en.png", txt: "oi77-page-en.txt", langue: "eng", seuil: null },
];

let echec = false;
for (const p of pages) {
  const worker = await createWorker(p.langue, 1, { langPath: join(ROOT, "apps", "web", "reconnaissance-langues"), gzip: true, cacheMethod: "none" });
  try {
    const t0 = Date.now();
    const { data } = await worker.recognize(readFileSync(join(fix, p.png)));
    const r = motsJustes(readFileSync(join(fix, p.txt), "utf8"), data.text);
    console.log(`page ${p.nom} : ${r.justes}/${r.attendus} mots justes (${(r.taux * 100).toFixed(1)} %), ${r.lus} lus, ${Date.now() - t0} ms`);
    if (p.seuil !== null && r.taux < p.seuil) {
      console.error(`ÉCHEC : page ${p.nom} sous ${p.seuil * 100} %`);
      echec = true;
    }
  } finally {
    await worker.terminate();
  }
}
process.exit(echec ? 1 : 0);
