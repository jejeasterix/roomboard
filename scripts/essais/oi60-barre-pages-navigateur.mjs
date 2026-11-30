#!/usr/bin/env node
// Essai OI60 au navigateur : barre latérale « Pages » étroite (modes et tailles en icônes seules) et largeur réglable
// (poignée `[role="separator"][aria-label="Largeur de la barre"]`, 196 à 480, défaut 216, gardée dans le réglage de
// l'appareil `roomboard.laterale`). Souris, doigt (CDP `Input.dispatchTouchEvent`), clavier. Rien de téléchargé.
// Chromium de Playwright, --disable-lcd-text, --force-color-profile=srgb.
// Largeur de la barre Pages sur `main` avant OI60 (relevée le 30/11 par bounding box de `.rb-side`, premier lancement, 1280 px) :
// 316,77 px de contenu ; 216 px après OI60. Captures « avant » : docs/design/captures/barre-pages/avant-*.png.
// Code de sortie : 0 réussi, 1 échec, 2 outil absent. Joué par scripts/verifier.sh --e2e, jamais avec --captures.
// Usage : node scripts/essais/oi60-barre-pages-navigateur.mjs [--captures]
//   --captures : docs/design/captures/barre-pages/apres-{1280,1920,ipad-820}.png (2x), barre Pages ouverte, 3 pages.
import { existsSync } from "node:fs";
import { mkdir } from "node:fs/promises";
import { join } from "node:path";
import { DIST, Echec, ROOT, clickItem, foldOptions, frames, gitSha, loadPlaywright, serve } from "./commun.mjs";

const LABEL = "oi60-barre-pages";
const ARGS = ["--no-sandbox", "--disable-lcd-text", "--force-color-profile=srgb"];
const SIDE = '[data-island="pages"]';
const COLLAPSE = `${SIDE} [data-island-collapse]`;
const BAR = `${SIDE} .rb-side`;
const GRIP = '[role="separator"][aria-label="Largeur de la barre"]';
const MODES = [
  ["landscape", "Paysage"],
  ["portrait", "Portrait"],
  ["four-three", "Écran 4:3"],
  ["infinite", "Infini"],
];
const mode = (v) => `[data-side-mode] [data-choice="${v}"]`;
const thumbSize = (v) => `[data-edit="page-thumb"] [data-choice="${v}"]`;
const STORE = "roomboard.laterale";
const CAPTURES = join(ROOT, "docs", "design", "captures", "barre-pages");
const SHOTS = [
  ["1280", { width: 1280, height: 800 }, false],
  ["1920", { width: 1920, height: 1080 }, false],
  ["ipad-820", { width: 820, height: 1180 }, true],
];

let current = "";
const counts = new Map();
const check = (cond, msg) => {
  if (!cond) throw new Echec(`${current} : ${msg}`);
  counts.set(current, (counts.get(current) ?? 0) + 1);
  console.log(`ok — ${current} ${msg}`);
};

function watch(page) {
  const w = { errors: [] };
  page.on("pageerror", (e) => w.errors.push(String(e)));
  page.on("console", (m) => {
    if (m.type() === "error") w.errors.push(m.text());
  });
  page.on("dialog", (d) => void d.accept());
  return w;
}
async function settle(page, ms = 0) {
  if (ms > 0) await page.waitForTimeout(ms);
  await frames(page);
  await frames(page);
}
async function box(page, sel) {
  const b = await page.locator(sel).first().boundingBox();
  if (!b) throw new Echec(`boîte absente : ${sel}`);
  return b;
}
const centerOf = (b) => [Math.round(b.x + b.width / 2), Math.round(b.y + b.height / 2)];
const width = async (page) => (await box(page, BAR)).width;
const valueNow = (page) => page.getAttribute(GRIP, "aria-valuenow").then(Number);
const stored = (page) => page.evaluate((k) => JSON.parse(window.localStorage.getItem(k) ?? "null"), STORE);
const tipText = (page) => page.$$eval('[role="tooltip"]', (els) => els.map((e) => e.textContent));

// Doigt : événements tactiles de CDP, un point.
const touch = (cdp, type, x, y) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints: type === "touchEnd" ? [] : [{ x: Math.round(x), y: Math.round(y), id: 0 }] });
async function touchDrag(page, cdp, from, dx, steps = 12) {
  await touch(cdp, "touchStart", from[0], from[1]);
  for (let i = 1; i <= steps; i++) await touch(cdp, "touchMove", from[0] + (dx * i) / steps, from[1]);
  await touch(cdp, "touchEnd", 0, 0);
  await settle(page);
}
async function tapAt(page, cdp, x, y) {
  await touch(cdp, "touchStart", x, y);
  await touch(cdp, "touchEnd", 0, 0);
}
const gripCenter = async (page) => centerOf(await box(page, GRIP));
async function mouseDrag(page, from, dx) {
  await page.mouse.move(from[0], from[1]);
  await page.mouse.down();
  for (let i = 1; i <= 10; i++) await page.mouse.move(from[0] + (dx * i) / 10, from[1]);
  await page.mouse.up();
  await settle(page);
}

async function openSide(page) {
  if ((await page.getAttribute(SIDE, "data-collapsed")) === "1") {
    await page.click(COLLAPSE);
    await page.waitForFunction(() => document.querySelector('[data-island="pages"]')?.getAttribute("data-collapsed") !== "1", null, { timeout: 15000 });
    await frames(page);
  }
}
async function start(browser, base, { viewport, dsf = 1 }) {
  const ctx = await browser.newContext({ viewport, deviceScaleFactor: dsf, hasTouch: true });
  const page = await ctx.newPage();
  const w = watch(page);
  const cdp = await ctx.newCDPSession(page);
  await foldOptions(page);
  await page.goto(`${base}/?fichiers=repli`);
  await page.waitForSelector('#stage[data-ready="1"]', { timeout: 30000 });
  await frames(page);
  await openSide(page);
  await page.waitForSelector(GRIP);
  await settle(page);
  return { ctx, page, cdp, w };
}

/** Premier lancement : largeur, icônes seules, infobulles. */
async function s1(browser, base) {
  current = "S1";
  const { ctx, page, cdp, w } = await start(browser, base, { viewport: { width: 1280, height: 800 } });
  check((await stored(page)) === null, "stockage de l'appareil vide au départ");
  check((await width(page)) === 216, `barre Pages : 216 px de contenu (${await width(page)})`);
  check((await valueNow(page)) === 216, "poignée : aria-valuenow = 216");
  check((await page.getAttribute(GRIP, "aria-valuemin")) === "196" && (await page.getAttribute(GRIP, "aria-valuemax")) === "480", "poignée : bornes 196 et 480 annoncées");
  // Les quatre modes sur une rangée, cibles de 44 px au moins, libellé lu mais non visible.
  const boxes = [];
  for (const [v, label] of MODES) {
    const b = await box(page, mode(v));
    boxes.push(b);
    check(b.width >= 44 && b.height >= 44, `mode ${label} : ${Math.round(b.width)} × ${Math.round(b.height)} px, au moins 44`);
    const name = await page.$eval(mode(v), (e) => ({ label: e.getAttribute("aria-label"), text: e.textContent.trim(), sr: !!e.querySelector(".rb-sr") }));
    check(name.text === label || name.label === label, `mode ${label} : nom accessible « ${name.label ?? name.text} »`);
    const shown = await page.$eval(mode(v), (e) => [...e.querySelectorAll(".rb-radio-label, .rb-sr")].filter((n) => { const r = n.getBoundingClientRect(); return r.width > 1 && r.height > 1 && getComputedStyle(n).clip === "auto"; }).length);
    check(shown === 0 && name.sr, `mode ${label} : aucun libellé visible (libellé en .rb-sr)`);
  }
  const tops = new Set(boxes.map((b) => Math.round(b.y)));
  check(tops.size === 1, "les 4 modes tiennent sur une seule rangée");
  const barBox = await box(page, BAR);
  check(boxes.every((b) => b.x >= barBox.x - 0.5 && b.x + b.width <= barBox.x + barBox.width + 0.5), "les 4 modes tiennent dans la largeur de la barre");
  for (const v of ["s", "m", "l"]) {
    const b = await box(page, thumbSize(v));
    check(b.width >= 44 && b.height >= 44, `taille ${v} : ${Math.round(b.width)} × ${Math.round(b.height)} px, au moins 44`);
  }
  // Infobulle à la souris.
  await page.mouse.move(...centerOf(await box(page, mode("portrait"))));
  await page.waitForSelector('[role="tooltip"]', { timeout: 5000 });
  check((await tipText(page)).includes("Portrait"), "survol à la souris de Portrait : infobulle « Portrait »");
  await page.mouse.move(640, 700);
  await page.waitForFunction(() => document.querySelectorAll('[role="tooltip"]').length === 0, null, { timeout: 5000 });
  // Infobulle à l'appui long au doigt.
  const [x, y] = centerOf(await box(page, mode("four-three")));
  await touch(cdp, "touchStart", x, y);
  await page.waitForTimeout(900);
  const tips = await tipText(page);
  await touch(cdp, "touchEnd", 0, 0);
  check(tips.includes("Écran 4:3"), `appui long au doigt sur Écran 4:3 : infobulle « ${tips.join(" | ")} »`);
  await settle(page, 200);
  check(w.errors.length === 0, `aucune erreur dans la page${w.errors.length ? ` : ${w.errors.join(" | ")}` : ""}`);
  await ctx.close();
}

/** Glisser (souris, doigt), bornes, double-clic, double appui. */
async function s2(browser, base) {
  current = "S2";
  const { ctx, page, cdp, w } = await start(browser, base, { viewport: { width: 1280, height: 800 } });
  await mouseDrag(page, await gripCenter(page), 80);
  check((await width(page)) === 296 && (await valueNow(page)) === 296, `souris : +80 → ${await width(page)} (296)`);
  check((await stored(page))?.width === 296, "la largeur 296 est gardée dans roomboard.laterale");
  await page.dblclick(GRIP);
  await settle(page);
  check((await width(page)) === 216, `double-clic sur la poignée → ${await width(page)} (216)`);
  check((await stored(page))?.width === undefined, "à 216, aucune largeur n'est gardée (défaut)");
  await touchDrag(page, cdp, await gripCenter(page), 80);
  check((await width(page)) === 296, `doigt : +80 → ${await width(page)} (296)`);
  await touchDrag(page, cdp, await gripCenter(page), 600);
  check((await width(page)) === 480 && (await valueNow(page)) === 480, `doigt : borné à ${await width(page)} (480)`);
  await touchDrag(page, cdp, await gripCenter(page), -700);
  check((await width(page)) === 196 && (await valueNow(page)) === 196, `doigt : borné à ${await width(page)} (196)`);
  await mouseDrag(page, await gripCenter(page), 900);
  check((await width(page)) === 480, `souris : borné à ${await width(page)} (480)`);
  await mouseDrag(page, await gripCenter(page), -900);
  check((await width(page)) === 196, `souris : borné à ${await width(page)} (196)`);
  // Double appui au doigt.
  const [gx, gy] = await gripCenter(page);
  await tapAt(page, cdp, gx, gy);
  await page.waitForTimeout(60);
  await tapAt(page, cdp, gx, gy);
  await settle(page);
  check((await width(page)) === 216, `double appui au doigt → ${await width(page)} (216)`);
  check(w.errors.length === 0, `aucune erreur dans la page${w.errors.length ? ` : ${w.errors.join(" | ")}` : ""}`);
  await ctx.close();
}

/** Clavier : Tab jusqu'à la poignée, flèches, Maj, Origine. */
async function s3(browser, base) {
  current = "S3";
  const { ctx, page, w } = await start(browser, base, { viewport: { width: 1280, height: 800 } });
  await page.focus(COLLAPSE);
  let reached = false;
  for (let i = 0; i < 60 && !reached; i++) {
    await page.keyboard.press("Tab");
    reached = await page.evaluate((s) => document.activeElement?.matches(s) === true, GRIP);
  }
  check(reached, "Tab atteint la poignée");
  await page.keyboard.press("ArrowRight");
  check((await width(page)) === 232 && (await valueNow(page)) === 232, `flèche droite → ${await width(page)} (232)`);
  await page.keyboard.press("Shift+ArrowRight");
  check((await width(page)) === 296, `Maj+flèche droite → ${await width(page)} (296, +64)`);
  await page.keyboard.press("ArrowLeft");
  check((await width(page)) === 280, `flèche gauche → ${await width(page)} (280)`);
  await page.keyboard.press("Home");
  check((await width(page)) === 216 && (await stored(page))?.width === undefined, `Origine → ${await width(page)} (216), défaut non gardé`);
  for (let i = 0; i < 3; i++) await page.keyboard.press("ArrowLeft");
  check((await width(page)) === 196, `flèches gauche bornées à ${await width(page)} (196)`);
  check(w.errors.length === 0, `aucune erreur dans la page${w.errors.length ? ` : ${w.errors.join(" | ")}` : ""}`);
  await ctx.close();
}

/** Largeur gardée après rechargement, onglet Calques, taille Grandes. */
async function s4(browser, base) {
  current = "S4";
  const { ctx, page, w } = await start(browser, base, { viewport: { width: 1280, height: 800 } });
  await page.focus(COLLAPSE);
  for (let i = 0, ok = false; i < 60 && !ok; i++) {
    await page.keyboard.press("Tab");
    ok = await page.evaluate((s) => document.activeElement?.matches(s) === true, GRIP);
  }
  for (let i = 0; i < 5; i++) await page.keyboard.press("ArrowRight");
  check((await width(page)) === 296, `largeur réglée à ${await width(page)} (296)`);
  await page.reload();
  await page.waitForSelector('#stage[data-ready="1"]', { timeout: 30000 });
  await frames(page);
  await openSide(page);
  await page.waitForSelector(GRIP);
  await settle(page);
  check((await width(page)) === 296 && (await valueNow(page)) === 296, `après rechargement : ${await width(page)} (296 gardés)`);
  await page.click('[data-side-tab="calques"]');
  await settle(page);
  check((await page.getAttribute('[data-side-tab="calques"]', "aria-selected")) === "true", "onglet Calques sélectionné");
  check((await width(page)) === 296, `onglet Calques : même largeur, ${await width(page)} (296)`);
  check((await page.isVisible('[data-pane="calques"]')) && !(await page.isVisible('[data-pane="pages"]')), "onglet Calques : le volet Calques est montré, pas celui des pages");
  await page.click('[data-side-tab="pages"]');
  await settle(page);
  check((await width(page)) === 296, "retour à l'onglet Pages : même largeur");
  // Grandes dans une barre étroite : elle s'élargit à 280 ; au défaut.
  await page.dblclick(GRIP);
  await settle(page);
  check((await width(page)) === 216, "largeur remise au défaut (216)");
  const img = async () => (await box(page, `${SIDE} .rb-page-img`)).width;
  const m = await img();
  await page.click(thumbSize("l"));
  await settle(page, 200);
  check((await width(page)) === 280 && (await valueNow(page)) === 280, `Grandes élargit la barre à ${await width(page)} (280)`);
  const l = await img();
  check(l > m, `la vignette Grandes (${Math.round(l)} px) est plus large que Moyennes (${Math.round(m)} px)`);
  check((await stored(page))?.width === 280 && (await stored(page))?.thumb === "l", "280 et Grandes sont gardés dans roomboard.laterale");
  await page.click(thumbSize("m"));
  await settle(page, 200);
  check((await width(page)) === 280, `Moyennes ne rétrécit pas la barre (${await width(page)})`);
  check(w.errors.length === 0, `aucune erreur dans la page${w.errors.length ? ` : ${w.errors.join(" | ")}` : ""}`);
  await ctx.close();
}

/** Captures 2x, barre Pages ouverte, trois pages. */
async function captureSet(browser, base) {
  await mkdir(CAPTURES, { recursive: true });
  for (const [nom, viewport, ipad] of SHOTS) {
    const { ctx, page } = await start(browser, base, { viewport, dsf: 2 });
    if (ipad) await openSide(page);
    await clickItem(page, "page-add");
    await clickItem(page, "page-add");
    await openSide(page);
    await page.click(`.rb-pages-list [data-page="2"]`);
    await page.mouse.move(viewport.width / 2, viewport.height - 100);
    await settle(page, 400);
    const file = join(CAPTURES, `apres-${nom}.png`);
    await page.screenshot({ path: file });
    console.log(`capture : ${file}`);
    await ctx.close();
  }
}

async function main() {
  console.log(`sha ${gitSha()}`);
  if (!existsSync(join(DIST, "index.html"))) {
    console.error(`${LABEL} : ÉCHEC — ${DIST}/index.html absent : construire d'abord l'application (scripts/verifier.sh)`);
    return 1;
  }
  const pw = await loadPlaywright();
  if (!pw) {
    console.error(`${LABEL} : outil absent — Playwright introuvable (npx -y playwright@1.65.1 --version, ou PLAYWRIGHT_MODULE=…)`);
    return 2;
  }
  const server = await serve();
  const base = `http://127.0.0.1:${server.address().port}`;
  let browser = null;
  try {
    try {
      browser = await pw.chromium.launch({ args: ARGS });
    } catch (e) {
      console.error(`${LABEL} : outil absent — Chromium de Playwright : ${e instanceof Error ? e.message.split("\n")[0] : e}`);
      return 2;
    }
    if (process.argv.includes("--captures")) {
      await captureSet(browser, base);
      return 0;
    }
    for (const run of [s1, s2, s3, s4]) await run(browser, base);
    console.log(`${[...counts].map(([k, v]) => `${k} : ${v} ok`).join(" ; ")}`);
    console.log(`${LABEL} : OK`);
    return 0;
  } catch (e) {
    console.error(`${LABEL} : ÉCHEC — ${e instanceof Echec ? e.message : e instanceof Error ? e.stack : e}`);
    return 1;
  } finally {
    await browser?.close();
    server.close();
  }
}

process.exitCode = await main();
