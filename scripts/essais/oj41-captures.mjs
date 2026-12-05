#!/usr/bin/env node
// Captures OJ41 : Réglages « Pages web » (liste de sites autorisés) et page hors liste en carte ; mesure de la boucle sans fin.
// Application construite (apps/web/dist) servie avec la CSP de la coque ; sites simulés par `page.route`, rien ne sort.
// Usage : node scripts/essais/oj41-captures.mjs --prefix avant|apres [--dist <build>] [--out <dossier>]
// Écrit docs/design/captures/pages-web/<prefix>-….png. Code de sortie : 0, 1 échec, 2 outil absent.
import { existsSync } from "node:fs";
import { join } from "node:path";
import { DIST, ROOT, blocCsp, clickItem, coqueCsp, frames, item, loadPlaywright, serve } from "./commun.mjs";
import { press, tapAt } from "./gestes.mjs";

const argv = process.argv.slice(2);
const arg = (n, d) => (argv.includes(n) ? argv[argv.indexOf(n) + 1] : d);
const dist = arg("--dist", DIST);
const OUT = arg("--out", join(ROOT, "docs", "design", "captures", "pages-web"));
const prefix = arg("--prefix", "apres");
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const COURS = '<!doctype html><meta charset="utf-8"><title>Les fractions</title><body style="font:22px Georgia,serif;margin:0;background:#fffdf7"><h1 style="background:#2f5d8a;color:#fff;margin:0;padding:18px 28px">Les fractions en quatrième</h1><p style="padding:20px 28px">1/2 + 1/3 = 5/6</p>';

async function until(fn, ms, what) {
  const end = Date.now() + ms;
  for (;;) {
    let v = null;
    try { v = await fn(); } catch { /* cadre recréé : on relit */ }
    if (v) return v;
    if (Date.now() > end) throw new Error(`délai : ${what}`);
    await wait(100);
  }
}
async function pressItem(page, id) {
  const sel = item(id);
  const list = page.locator(`[data-menu-list]:has(${sel})`);
  if ((await list.count()) > 0 && !(await list.first().isVisible())) {
    await page.click(`[data-toolbar]:has(${sel}) [data-menu-toggle]`);
    await list.first().waitFor({ state: "visible", timeout: 15000 });
  }
  await press(page, "doigt", sel);
}
async function placePage(page, text) {
  await pressItem(page, "class-tools");
  await page.waitForSelector("[data-class-tools]", { timeout: 15000 });
  await press(page, "doigt", '[data-class-tools] [data-class-tool="web-page"]');
  await page.waitForSelector("[data-web-sheet]", { timeout: 15000 });
  const b = await page.locator("#rb-web-field").boundingBox();
  await tapAt(page, b.x + b.width / 2, b.y + b.height / 2);
  await page.fill("#rb-web-field", text);
  await press(page, "doigt", "[data-web-place]");
  await page.waitForSelector("[data-web-sheet]", { state: "detached", timeout: 10000 });
  await frames(page);
}
const rows = async (page) => JSON.parse((await page.getAttribute("#stage", "data-web")) || "[]");

async function main() {
  if (!existsSync(join(dist, "bloc-hote.html"))) { console.error("OJ41 captures : build absent"); return 1; }
  const pw = await loadPlaywright();
  if (!pw) { console.error("OJ41 captures : Playwright introuvable"); return 2; }
  const server = await serve({
    dist,
    headers: { "content-security-policy": coqueCsp() },
    headersFor: (p) => (p === "/bloc-hote.html" ? { "content-security-policy": blocCsp(), "content-type": "text/html; charset=utf-8" } : null),
  });
  let browser = null;
  try {
    const base = `http://127.0.0.1:${server.address().port}`;
    browser = await pw.chromium.launch({ args: ["--no-sandbox"] });
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2, hasTouch: true, locale: "fr-FR" });
    await ctx.route("**/*", (route) => {
      const u = new URL(route.request().url());
      if (u.hostname === "127.0.0.1") return route.continue();
      return u.hostname === "exemple.test" ? route.fulfill({ status: 200, contentType: "text/html", body: COURS }) : route.abort();
    });
    const page = await ctx.newPage();
    page.on("dialog", (d) => void d.dismiss());
    await page.goto(`${base}/?fichiers=repli`);
    await page.waitForSelector('#stage[data-ready="1"]', { timeout: 30000 });
    await frames(page);
    const shot = async (name) => {
      await wait(700);
      await page.screenshot({ path: join(OUT, `${prefix}-${name}.png`) });
      console.log(`OJ41 captures · ${prefix}-${name}.png`);
    };
    // 1 : Réglages (avant : sans la section ; après : « Pages web », liste vide).
    await clickItem(page, "settings");
    await page.waitForSelector("#reglages", { timeout: 15000 });
    await shot("reglages");
    if (prefix === "apres") {
      // 2 : deux sites ajoutés (au doigt sur le champ, puis « Ajouter »).
      const field = page.locator('input[data-reglage="site-nouveau"]');
      for (const site of ["wordwall.net", "https://learningapps.org/watch?v=1"]) {
        const b = await field.boundingBox();
        await tapAt(page, b.x + b.width / 2, b.y + b.height / 2);
        await field.fill(site);
        await press(page, "doigt", 'button[data-reglage="site-ajouter"]');
      }
      await until(async () => (await page.locator('[data-reglage="site-retirer"]').count()) === 2, 5000, "deux sites listés");
      await shot("reglages-sites");
      // 3 : une adresse qui n'est pas celle d'un site : le message le dit.
      const b = await field.boundingBox();
      await tapAt(page, b.x + b.width / 2, b.y + b.height / 2);
      await field.fill("pas une adresse");
      await press(page, "doigt", 'button[data-reglage="site-ajouter"]');
      await shot("reglages-adresse-refusee");
      await field.fill("");
      await clickItem(page, "settings").catch(() => undefined);
      await page.keyboard.press("Escape");
      // 4 : une page hors liste reste en carte, sans requête.
      await placePage(page, "https://exemple.test/cours/fractions");
      await until(async () => (await rows(page)).some((r) => r.state === "carte"), 15000, "page hors liste en carte");
      await page.keyboard.press("Escape");
      await shot("page-hors-liste-carte");
    }
    await ctx.close();
    return 0;
  } finally {
    await Promise.race([browser?.close(), wait(8000)]).catch(() => undefined);
    server.close();
  }
}
process.exitCode = await main();
process.exit(process.exitCode);
