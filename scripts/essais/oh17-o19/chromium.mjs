#!/usr/bin/env node
// OH17 (O19, essai réel, non joué par verifier.sh) : enregistrer le tableau en vidéo, dans Chromium (Playwright).
// Application construite servie en local, un trait à la souris, puis `page.js` : MediaRecorder sur une toile tierce qui
// recopie #scene puis #interaction à chaque image (montage d'OH24/OH30). Écrit `chromium.webm` dans le dossier courant.
// `SERVIR=1` : sert seulement l'application et affiche son adresse (pour `webkitgtk.py`). Rapport : docs/essais/oh17-o19-enregistrement.md.
import { readFileSync, writeFileSync } from "node:fs";
import { serve, loadPlaywright } from "../commun.mjs";
const pw = await loadPlaywright();
const server = await serve({});
const base = `http://127.0.0.1:${server.address().port}`;
if (process.env.SERVIR) { console.log(base); await new Promise(() => {}); }
const browser = await pw.chromium.launch({ args: ["--no-sandbox"] });
const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
await page.goto(base);
await page.waitForSelector("#scene");
await page.waitForTimeout(1500);
await page.mouse.move(400, 400); await page.mouse.down();
for (let i = 0; i < 30; i++) await page.mouse.move(400 + i * 15, 400 + Math.sin(i / 4) * 80);
await page.mouse.up();
await page.waitForTimeout(300);
await page.addScriptTag({ content: readFileSync(new URL("./page.js", import.meta.url), "utf8") });
await page.waitForFunction(() => window.__o19 !== null, null, { timeout: 30000 });
const r = await page.evaluate(() => window.__o19);
const b64 = r.base64; delete r.base64;
console.log(JSON.stringify(r, null, 1));
if (b64) { writeFileSync("chromium.webm", Buffer.from(b64, "base64")); console.log("fichier : chromium.webm"); }
await browser.close(); server.close();
