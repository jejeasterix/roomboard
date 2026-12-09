#!/usr/bin/env node
// Corpus d'OH68 (T1, D29) par l'impression de Chromium : quatre PDF (diapo-fond-degrade, forme-motif, image-cercle,
// logo-detourage) écrits par `page.pdf()` de Playwright. Lu par oh67-pdf-ssim.mjs / oh68-ops.mjs, jamais par verifier.sh.
// Aucun fichier n'est écrit dans le dépôt. Usage : node oh68-chrome.mjs <dossier_sortie>
import { mkdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { loadPlaywright, solidPng } from "../commun.mjs";

const out = resolve(process.argv[2] ?? "");
if (!process.argv[2]) {
  console.error("usage : node oh68-chrome.mjs <dossier_sortie>");
  process.exit(1);
}
const pw = await loadPlaywright();
if (!pw) {
  console.error("oh68-chrome.mjs : outil absent — Playwright introuvable (PLAYWRIGHT_MODULE=…)");
  process.exit(2);
}
mkdirSync(out, { recursive: true });
const uri = `data:image/png;base64,${Buffer.from(solidPng(64, 64, [200, 80, 40])).toString("base64")}`;
const page = (css, body) => `<!doctype html><meta charset="utf-8"><style>@page{size:612px 792px;margin:0}html,body{margin:0;padding:0;width:612px;height:792px}${css}</style><body>${body}</body>`;
// Un titre en texte visible par page : sans lui, le PDF ne porte qu'une image et l'import modifiable le classe « scan »
// (D18 d'OG99) : mode page, ni `pdf-extraction` ni `pdf-pose`.
const TITLE_CSS = "h1{position:absolute;left:40px;top:30px;margin:0;font:36px sans-serif;color:#000}";
const PAGES = {
  "diapo-fond-degrade": page(
    "body{background:linear-gradient(180deg,#1f3864,#9dc3e6)}h1{position:absolute;left:40px;top:30px;margin:0;font:36px sans-serif;color:#fff}" +
      ".r{position:absolute;left:72px;top:150px;width:300px;height:150px;background:linear-gradient(90deg,#ff0000,#0000ff)}" +
      ".c{position:absolute;left:330px;top:450px;width:180px;height:180px;border-radius:50%;background:radial-gradient(circle,#ffffff,#008000)}",
    '<h1>Dégradés</h1><div class="r"></div><div class="c"></div>',
  ),
  "forme-motif": page(`${TITLE_CSS}.m{position:absolute;left:72px;top:150px;width:300px;height:150px;background:url(${uri}) repeat;background-size:20px 20px}`, '<h1>Forme à motif</h1><div class="m"></div>'),
  "image-cercle": page(`${TITLE_CSS}img{position:absolute;left:100px;top:292px;width:200px;height:200px;clip-path:circle(50%)}`, `<h1>Image en cercle</h1><img src="${uri}">`),
  "logo-detourage": page(
    `${TITLE_CSS}img{position:absolute;left:320px;top:292px;width:200px;height:200px;clip-path:path(evenodd,'M0 0 H200 V200 H0 Z M60 60 V140 H140 V60 Z')}`,
    `<h1>Logo détouré</h1><img src="${uri}">`,
  ),
};
let browser = null;
try {
  browser = await pw.chromium.launch({ args: ["--no-sandbox"] });
  const tab = await browser.newPage();
  for (const [name, html] of Object.entries(PAGES)) {
    await tab.setContent(html);
    writeFileSync(resolve(out, `${name}.pdf`), await tab.pdf({ width: "612px", height: "792px", printBackground: true }));
  }
} finally {
  await browser?.close();
}
console.log(`oh68-chrome.mjs : ${Object.keys(PAGES).length} PDF dans ${out}`);
