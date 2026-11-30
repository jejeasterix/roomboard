#!/usr/bin/env node
// Essai OI69 T12 (P4a, décision 35a, DA-8) : « Écrire dessus ». Une page web posée puis laissée au repos est montée sous
// les canvas de scène, dont la boîte est percée : la page se voit à travers le trou et le trait tracé au doigt dessus
// reste visible par-dessus la page. Application construite (apps/web/dist) servie avec la CSP de la coque ; Chromium
// headless de Playwright, contexte tactile ; aucun réseau réel (exemple.test est simulé par `page.route`).
// Usage : node scripts/essais/oi69-ecrire-dessus-navigateur.mjs [--dist <build>]
// Code de sortie : 0 réussi, 1 échec, 2 outil absent.
import { existsSync } from "node:fs";
import { join } from "node:path";
import { DIST, Echec, VIEWPORT, blocCsp, coqueCsp, frames, item, loadPlaywright, serve } from "./commun.mjs";
import { press, tapAt } from "./gestes.mjs";

const LABEL = "OI69 écrire dessus";
const HOST = "/bloc-hote.html";
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const argv = process.argv.slice(2);
const dist = argv.includes("--dist") ? argv[argv.indexOf("--dist") + 1] : DIST;
const check = (cond, msg) => {
  if (!cond) throw new Echec(msg);
  console.log(`${LABEL} · ok — ${msg}`);
};
async function until(fn, ms, what) {
  const end = Date.now() + ms;
  for (;;) {
    let v = null;
    try {
      v = await fn();
    } catch (e) {
      if (!/detached|destroyed|Target closed|Execution context/.test(String(e))) throw e;
    }
    if (v) return v;
    if (Date.now() > end) throw new Echec(`délai dépassé (${ms} ms) : ${what}`);
    await wait(50);
  }
}
const attrOf = (page, name) => page.getAttribute("#stage", name);
const webRows = async (page) => JSON.parse((await attrOf(page, "data-web")) || "[]");

/** Glissé au doigt (évènements tactiles du protocole) de `from` à `to`. */
async function touchDrag(cdp, from, to, steps = 14) {
  await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x: Math.round(from[0]), y: Math.round(from[1]) }] });
  for (let i = 1; i <= steps; i++) {
    const p = { x: Math.round(from[0] + ((to[0] - from[0]) * i) / steps), y: Math.round(from[1] + ((to[1] - from[1]) * i) / steps) };
    await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [p] });
  }
  await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  await wait(400);
}

/** Capture d'écran de `clip` (px de la page), décodée : nombre de pixels sombres et couleur du plus sombre. */
async function darkIn(page, clip) {
  const png = await page.screenshot({ clip, animations: "disabled", caret: "hide" });
  return page.evaluate(async (b64) => {
    const bytes = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
    const bmp = await createImageBitmap(new Blob([bytes], { type: "image/png" }));
    const c = document.createElement("canvas");
    c.width = bmp.width;
    c.height = bmp.height;
    const g = c.getContext("2d");
    g.drawImage(bmp, 0, 0);
    const d = g.getImageData(0, 0, c.width, c.height).data;
    let n = 0;
    let best = [255, 255, 255];
    for (let i = 0; i < d.length; i += 4) {
      if (d[i] + d[i + 1] + d[i + 2] < 300) {
        n++;
        if (d[i] + d[i + 1] + d[i + 2] < best[0] + best[1] + best[2]) best = [d[i], d[i + 1], d[i + 2]];
      }
    }
    return { n, best };
  }, png.toString("base64"));
}

async function p4a(browser, base) {
  const ctx = await browser.newContext({ viewport: VIEWPORT, hasTouch: true });
  const external = [];
  await ctx.route("**/*", (route) => {
    const u = new URL(route.request().url());
    if (u.hostname === "127.0.0.1") return route.continue();
    if (u.hostname === "exemple.test") return route.fulfill({ status: 200, contentType: "text/html", body: '<!doctype html><meta charset="utf-8"><title>exemple</title><p style="margin:0;font:24px sans-serif">exemple</p>' });
    external.push(u.href);
    return route.abort();
  });
  const page = await ctx.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  const cdp = await ctx.newCDPSession(page);
  try {
    await page.goto(`${base}/?fichiers=repli`);
    await page.waitForSelector('#stage[data-ready="1"]', { timeout: 30000 });
    await frames(page);
    // Poser la page : feuille « Page web » de la planche, texte, « Poser ».
    await press(page, "doigt", item("class-tools"));
    await page.waitForSelector("[data-class-tools]", { timeout: 15000 });
    await press(page, "doigt", '[data-class-tools] [data-class-tool="web-page"]');
    await page.waitForSelector("[data-web-sheet]", { timeout: 15000 });
    const field = await page.locator("#rb-web-field").boundingBox();
    await tapAt(page, field.x + field.width / 2, field.y + field.height / 2);
    await page.fill("#rb-web-field", "https://exemple.test/");
    await press(page, "doigt", "[data-web-place]");
    await page.waitForSelector("[data-web-sheet]", { state: "detached", timeout: 10000 });
    await frames(page);
    await until(async () => (await webRows(page)).some((r) => r.state === "cadre"), 15000, "page posée, état « cadre »");
    // Au repos : « Revenir au tableau » si la page s'est ouverte active, puis désélection.
    if ((await webRows(page))[0].active) {
      const b = await page.locator('#stage .rb-web-band [aria-label="Revenir au tableau"]').boundingBox();
      await tapAt(page, b.x + b.width / 2, b.y + b.height / 2);
    }
    await page.keyboard.press("Escape");
    await frames(page);
    const sb = await page.locator("#stage").boundingBox();
    for (let i = 0; i < 5 && (await attrOf(page, "data-selection")) !== "0"; i++) {
      await tapAt(page, sb.x + 60, sb.y + 800);
      await wait(300);
    }
    check((await attrOf(page, "data-selection")) === "0", "P4a : page désélectionnée");
    await until(async () => !(await webRows(page))[0].active, 5000, "page au repos");

    const info = await page.evaluate(() => {
      const f = document.querySelector("#stage .rb-web-host iframe");
      const r = f.getBoundingClientRect();
      const grip = document.querySelector("#stage .rb-web-band .rb-web-grip");
      const g = grip.getBoundingClientRect();
      const at = document.elementFromPoint(g.x + g.width / 2, g.y + g.height / 2);
      return { z: f.style.zIndex, pe: f.style.pointerEvents, rect: { x: r.x, y: r.y, w: r.width, h: r.height }, gripHit: at === grip || grip.contains(at) };
    });
    check(info.z === "-1" && info.pe === "none", `P4a : cadre au repos sous les canvas (z-index « ${info.z} », évènements « ${info.pe} »)`);
    check(info.gripHit, "P4a : la poignée de la bande reste atteignable (hors de la page)");

    // La page se voit à travers le trou : le texte noir « exemple » en haut à gauche du cadre.
    const px = Math.max(info.rect.x, 0);
    const py = Math.max(info.rect.y, 0);
    const text = await darkIn(page, { x: px + 2, y: py + 2, width: 120, height: 34 });
    check(text.n > 20, `P4a : la page se voit à travers le trou de la scène (${text.n} pixels sombres du texte)`);

    // Trait au doigt sur le cadre au repos (outil Stylo), à 60 % de sa hauteur, loin du texte.
    await press(page, "doigt", item("pen"));
    const y = info.rect.y + info.rect.h * 0.6;
    const x0 = info.rect.x + info.rect.w * 0.25;
    const x1 = info.rect.x + info.rect.w * 0.75;
    const row = { x: x0, y: y - 6, width: x1 - x0, height: 12 };
    const before = await darkIn(page, row);
    check(before.n === 0, `P4a : aucune encre avant le trait (${before.n})`);
    await touchDrag(cdp, [x0, y], [x1, y]);
    await frames(page);
    const after = await until(async () => {
      const a = await darkIn(page, row);
      return a.n > 100 ? a : null;
    }, 5000, "trait visible par-dessus la page");
    check(true, `P4a : trait posé sur le cadre au repos, visible par-dessus la page (${after.n} pixels, couleur relevée rgb(${after.best.join(",")}))`);
    check((await attrOf(page, "data-elements")) === "2", "P4a : le trait est un élément du tableau (page + trait)");
    check(!(await webRows(page))[0].active, "P4a : la page est restée au repos");
    check(errors.length === 0 && external.length === 0, `P4a : aucune erreur (${errors.join(" | ")}) ni requête hors des sites simulés (${external.join(", ")})`);
  } finally {
    await ctx.close();
  }
  console.log("P4a : OK");
}

async function main() {
  if (!existsSync(join(dist, "index.html")) || !existsSync(join(dist, "bloc-hote.html"))) {
    console.error(`${LABEL} : ECHEC — ${dist} sans index.html ou bloc-hote.html (pnpm --filter @roomboard/web build)`);
    return 1;
  }
  const pw = await loadPlaywright();
  if (!pw) {
    console.error(`${LABEL} : outil absent — Playwright introuvable (cache npx ou PLAYWRIGHT_MODULE)`);
    return 2;
  }
  const server = await serve({
    dist,
    headers: { "content-security-policy": coqueCsp() },
    headersFor: (p) => (p === HOST ? { "content-security-policy": blocCsp(), "content-type": "text/html; charset=utf-8" } : null),
  });
  let browser = null;
  try {
    const base = `http://127.0.0.1:${server.address().port}`;
    try {
      browser = await pw.chromium.launch({ args: ["--no-sandbox"] });
    } catch (e) {
      console.error(`${LABEL} : outil absent — Chromium de Playwright : ${e instanceof Error ? e.message.split("\n")[0] : e}`);
      return 2;
    }
    await p4a(browser, base);
    return 0;
  } catch (e) {
    console.error(`${LABEL} : ECHEC — ${e instanceof Echec ? e.message : e instanceof Error ? e.stack : e}`);
    return 1;
  } finally {
    await browser?.close();
    server.close();
  }
}

process.exitCode = await main();
