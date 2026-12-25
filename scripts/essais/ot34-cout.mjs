#!/usr/bin/env node
// OT34 : ce que coûte la copie de reprise pendant qu'on écrit (Chromium sans carte graphique, souris). Pour chaque document : durée de
// l'encodage (seul moment où la page est occupée), durée de la copie entière, plus longue tâche de la page pendant la copie. Hors de
// `verifier.sh` : des durées, aucun seuil. `node scripts/essais/ot34-cout.mjs [vide|normal|charge|lourd]`.
import { execFileSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { existsSync, mkdtempSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { foldOptions, frames, loadPlaywright, ROOT, serve, stageBox, VIEWPORT } from "./commun.mjs";
import { operationsTraits } from "./fabriques/traits.mjs";
import { webmAnime } from "./fabriques/webm.mjs";

const CLI = join(ROOT, "apps", "cli", "dist", "roomboard.mjs");
const tmp = mkdtempSync(join(tmpdir(), "roomboard-cout-"));
const pw = await loadPlaywright();
const server = await serve();
const voulus = process.argv.slice(2).filter((a) => !a.startsWith("--"));
/** `--garder=<fichier>` : document lourd gardé là, ou repris s'il y est déjà (le fabriquer prend deux minutes). */
const garder = process.argv.find((a) => a.startsWith("--garder="))?.slice(9) ?? null;
const traits = (n) => {
  const path = join(tmp, `t${n}.roomboard`);
  execFileSync("node", [CLI, "run", "--new", "--out", path, "--ops", "-"], { input: operationsTraits(n), maxBuffer: 1e9 });
  return path;
};
const DOCS = {
  vide: async () => null,
  normal: async () => traits(1500),
  charge: async () => traits(10000),
  // 9 vidéos de 50 Mo, chacune différente.
  lourd: async (context) => {
    if (garder !== null && existsSync(garder)) return garder;
    const film = Buffer.from(await webmAnime(context, 1));
    const videos = Array.from({ length: 9 }, (_, i) => {
      const p = join(tmp, `v${i}.webm`);
      writeFileSync(p, Buffer.concat([film, randomBytes(50e6 - film.length)]));
      return p;
    });
    const path = garder ?? join(tmp, "lourd.roomboard");
    execFileSync("node", [CLI, "new", path]);
    for (const v of videos) execFileSync("node", ["--max-old-space-size=6000", CLI, "import", path, v]);
    return path;
  },
};
try {
  for (const [nom, faire] of Object.entries(DOCS)) {
    if (voulus.length > 0 && !voulus.includes(nom)) continue;
    // Vrai profil sur le disque : un contexte ordinaire de Playwright garde IndexedDB en mémoire, et ses durées ne valent rien.
    const context = await pw.chromium.launchPersistentContext(join(tmp, `profil-${nom}`), { viewport: VIEWPORT });
    const path = await faire(context);
    const page = await context.newPage();
    await foldOptions(page);
    await page.goto(`http://127.0.0.1:${server.address().port}/?fichiers=repli`);
    await page.waitForSelector('#stage[data-ready="1"]');
    if (path !== null) {
      const choix = page.waitForEvent("filechooser");
      await page.keyboard.press("Control+o");
      await (await choix).setFiles(path);
      await page.waitForFunction(() => document.querySelector("#stage").dataset.fichier !== "Sans titre.roomboard", null, { timeout: 120000 });
    }
    await frames(page);
    await page.waitForTimeout(1500);
    await page.evaluate(() => {
      window.__longues = [];
      new PerformanceObserver((l) => window.__longues.push(...l.getEntries().map((e) => [e.startTime, e.duration]))).observe({ type: "longtask" });
    });
    const b = await stageBox(page);
    const lire = () =>
      page.evaluate(() => {
        const de = (n) => performance.getEntriesByName(`roomboard-reprise-${n}`);
        const copies = de("copie");
        const c = copies.at(-1);
        const pendant = c === undefined ? [] : window.__longues.filter(([s, d]) => s + d > c.startTime && s < c.startTime + c.duration);
        return { copies: copies.length, encodage: de("encodage").at(-1)?.duration ?? 0, copie: c?.duration ?? 0, longue: Math.max(0, ...pendant.map(([, d]) => d)) };
      });
    const res = [];
    for (let k = 0; k < 3; k++) {
      await page.mouse.move(b.x + 400, b.y + 300 + k * 40);
      await page.mouse.down();
      for (let i = 0; i < 20; i++) await page.mouse.move(b.x + 400 + i * 10, b.y + 300 + k * 40 + (i % 3) * 5);
      await page.mouse.up();
      const fin = Date.now() + 60000;
      let r = await lire();
      while (r.copies <= k && Date.now() < fin) {
        await page.waitForTimeout(100);
        r = await lire();
      }
      if (r.copies <= k) throw new Error(`${nom} : aucune copie en 60 s`);
      res.push(r);
    }
    const f = (x) => `${x.toFixed(x < 10 ? 1 : 0)} ms`;
    const dire = (r) => `encodage ${f(r.encodage)}, copie ${f(r.copie)}, plus longue tâche ${f(r.longue)}`;
    console.log(`${nom}${path === null ? "" : ` (${(statSync(path).size / 1e6).toFixed(1)} Mo)`}\n  première copie : ${dire(res[0])}\n  suivantes      : ${dire(res[1])} ; ${dire(res[2])}`);
    await context.close();
  }
} finally {
  server.close();
  rmSync(tmp, { recursive: true, force: true });
}
