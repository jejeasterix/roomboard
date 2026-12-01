#!/usr/bin/env node
// OI77 : temps de démarrage de l'application construite (« prête » = #stage visible et son attribut data-page posé,
// donc le cœur Wasm chargé et un premier document ouvert). 7 chargements à froid, CSP de la coque, médiane affichée.
// Usage : node scripts/essais/oi77-demarrage.mjs [--dist <dossier>] [--n 7]
import { coqueCsp, DIST, loadPlaywright, serve, VIEWPORT } from "./commun.mjs";
import { resolve } from "node:path";

const arg = (k, d) => (process.argv.includes(k) ? process.argv[process.argv.indexOf(k) + 1] : d);
const dist = resolve(arg("--dist", DIST));
const n = Number(arg("--n", "7"));
const pw = await loadPlaywright();
if (!pw) {
  console.error("playwright introuvable (PLAYWRIGHT_MODULE)");
  process.exit(2);
}
const server = await serve({ headers: { "content-security-policy": coqueCsp() }, dist });
const url = `http://127.0.0.1:${server.address().port}/`;
const browser = await pw.chromium.launch();
const temps = [];
try {
  for (let i = 0; i < n; i++) {
    const ctx = await browser.newContext({ viewport: VIEWPORT });
    const page = await ctx.newPage();
    const t0 = Date.now();
    await page.goto(url, { waitUntil: "commit" });
    await page.waitForFunction(() => {
      const s = document.querySelector("#stage");
      return s !== null && s.getAttribute("data-page") && s.getBoundingClientRect().width > 0;
    }, null, { timeout: 60000 });
    temps.push(Date.now() - t0);
    await ctx.close();
  }
} finally {
  await browser.close();
  server.close();
}
const tri = [...temps].sort((a, b) => a - b);
console.log(`démarrage ${dist} : ${temps.join(" ")} ms ; médiane ${tri[Math.floor(tri.length / 2)]} ms`);
