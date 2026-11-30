#!/usr/bin/env node
// Captures 2x des barres flottantes (OI61) : node scripts/essais/oi61-captures.mjs <prefixe: apres|avant> [--dist <dossier>] [--sortie <dossier>]
// 1280 × 800, 1920 × 1080, iPad 820 × 1180 tactile ; pour « apres » : barres déplacées (une repliée) et profil simple.
import { mkdirSync } from "node:fs";
import { join, resolve } from "node:path";
import { DIST, ROOT, frames, item, loadPlaywright, serve } from "./commun.mjs";
const arg = (n) => { const i = process.argv.indexOf(n); return i >= 0 ? process.argv[i + 1] : undefined; };
const nom = process.argv[2] ?? "apres";
const dist = resolve(arg("--dist") ?? DIST);
const out = resolve(arg("--sortie") ?? join(ROOT, "docs", "design", "captures", "barres-flottantes"));
mkdirSync(out, { recursive: true });
const pw = await loadPlaywright();
const server = await serve({ dist });
const base = `http://127.0.0.1:${server.address().port}`;
const browser = await pw.chromium.launch({ args: ["--no-sandbox", "--disable-lcd-text", "--force-color-profile=srgb"] });
const shots = [["1280", { width: 1280, height: 800 }, {}], ["1920", { width: 1920, height: 1080 }, {}], ["ipad-820", { width: 820, height: 1180 }, { hasTouch: true, isMobile: false }]];
try {
  for (const [label, viewport, extra] of shots) {
    const ctx = await browser.newContext({ viewport, deviceScaleFactor: 2, ...extra });
    const page = await ctx.newPage();
    await page.goto(`${base}/?fichiers=repli`);
    await page.waitForSelector('#stage[data-ready="1"]', { timeout: 30000 });
    await frames(page);
    await page.screenshot({ path: join(out, `${nom}-${label}.png`) });
    if (nom === "apres" && label === "1280") {
      const drag = async (sel, dx, dy) => {
        const g = await page.locator(sel).first().boundingBox();
        const x = g.x + g.width / 2, y = g.y + g.height / 2;
        await page.mouse.move(x, y); await page.mouse.down();
        for (let i = 1; i <= 10; i++) await page.mouse.move(x + (dx * i) / 10, y + (dy * i) / 10);
        await page.mouse.up(); await frames(page);
      };
      await drag('.rb-island[data-island="historique"] [data-island-grip]', 300, -250);
      await drag('.rb-island[data-island="panneaux"] [data-island-grip]', -500, 250);
      await page.click('.rb-island[data-island="outils"] [data-island-collapse]'); await frames(page);
      await page.screenshot({ path: join(out, "apres-1280-deplacees.png") });
      await ctx.close();
      const c2 = await browser.newContext({ viewport, deviceScaleFactor: 2 });
      const p2 = await c2.newPage();
      await p2.goto(`${base}/?fichiers=repli`);
      await p2.waitForSelector('#stage[data-ready="1"]', { timeout: 30000 });
      await p2.click(item("profiles")); await p2.waitForSelector("[data-profiles]");
      await p2.click('[data-profile="simple"]'); await frames(p2);
      await p2.screenshot({ path: join(out, "apres-1280-simple.png") });
      await c2.close();
      continue;
    }
    await ctx.close();
  }
} finally { await browser.close(); server.close(); }
