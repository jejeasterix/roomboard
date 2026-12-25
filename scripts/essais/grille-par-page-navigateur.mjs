#!/usr/bin/env node
// Essai OH62 « grille à l'échelle de chaque page » au navigateur, au doigt (événements tactiles du protocole), sur
// l'application construite (apps/web/dist) servie en local avec la CSP de la coque, Chromium headless, mode repli, heure
// figée. Aucune requête hors de 127.0.0.1. Lancé par scripts/verifier.sh --e2e.
// Une fiche PDF A4 et deux pages blanches ; 8 mm posés sur « Toutes les pages » depuis la fiche : la fiche dit 8 mm, les
// pages blanches 297 / 8 = 37,13 cases en largeur (8 mm à l'export, 297 mm de large) ; une seule annulation rend tout.
// Usage : node scripts/essais/grille-par-page-navigateur.mjs [--captures]
//   --captures : captures 2x dans docs/design/captures/grille-par-page/ (desktop 1280 × 900).
// Code de sortie : 0 réussi, 1 échec, 2 outil absent.
import { mkdirSync, existsSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import { attendreNouvelOnglet, gainDImport, choosePdf, clickItem, coqueCsp, DIST, dropFile, Echec, frames, gitSha, item, loadPlaywright, pageTo, ROOT, serve, TAB, VIEWPORT } from "./commun.mjs";

const LABEL = "grille par page (OH62)";
const FIXED = new Date("2026-11-29T08:00:00.000Z");
const PANEL = "#grille";
const field = (k) => `${PANEL} [data-grille="${k}"]`;
const OUT = join(ROOT, "docs", "design", "captures", "grille-par-page");
const web = createRequire(join(ROOT, "apps", "web", "package.json"));
const { PDFDocument } = web("pdf-lib");
const captures = process.argv.slice(2).includes("--captures");

const check = (cond, msg) => {
  if (!cond) throw new Echec(msg);
  console.log(`ok — ${msg}`);
};
const settle = async (page) => {
  await frames(page);
  await frames(page);
};
const version = async (page) => Number(await page.getAttribute("#stage", "data-version"));
const look = (page) => page.getAttribute("#stage", "data-look");

/** Toucher, ou appui tenu `holdMs`, par les événements tactiles du protocole (pointerType « touch »). */
async function touch(page, cdp, sel, holdMs = 0) {
  await page.locator(sel).first().evaluate((e) => e.scrollIntoView({ block: "center" }));
  const b = await page.locator(sel).first().boundingBox();
  if (!b) throw new Echec(`absent : ${sel}`);
  const pt = [{ x: b.x + b.width / 2, y: b.y + b.height / 2, id: 1 }];
  await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: pt });
  if (holdMs > 0) await page.waitForTimeout(holdMs);
  await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  await settle(page);
}
async function shot(page, name) {
  if (!captures) return;
  mkdirSync(OUT, { recursive: true });
  const path = join(OUT, name);
  await page.screenshot({ path });
  console.log(`capture : ${path}`);
}
/** Créateur ouvert par l'appui long sur le bouton Grille (G4), « Réglages fins » déplié. Ouvert une seconde fois au doigt,
 *  le panneau garde « Réglages fins » déplié, et sa barre (« Fermer sans appliquer ») arrive au-dessus du bouton : au
 *  relâcher, l'ajustement tactile de Chromium y envoie le clic. Les relectures (`shownStep`) l'ouvrent donc au clavier
 *  (Ctrl+Maj+', `keys`), comme l'essai d'OG72. */
async function openPanel(page, cdp, keys = false) {
  if (keys) {
    await page.evaluate(() => (document.activeElement instanceof HTMLElement ? document.activeElement.blur() : undefined));
    await page.keyboard.press("Control+Shift+Quote");
  } else {
    await touch(page, cdp, item("grid-toggle"), 800);
  }
  await page.waitForSelector(PANEL, { state: "visible", timeout: 15000 });
  if ((await page.getAttribute(field("fine"), "aria-expanded")) !== "true") await touch(page, cdp, field("fine"));
  await page.waitForSelector(field("spacing"), { state: "visible", timeout: 15000 });
}
/** Pas montré par le Créateur sur la page `n` : [valeur, libellé de la rangée] ; panneau refermé sans écrire. */
async function shownStep(page, cdp, n) {
  await pageTo(page, n);
  await settle(page);
  await openPanel(page, cdp, true);
  const v = Number(await page.inputValue(field("spacing")));
  const row = (await page.textContent(field("spacing-row"))) ?? "";
  await touch(page, cdp, field("cancel"));
  await page.waitForSelector(PANEL, { state: "detached", timeout: 15000 });
  return [v, row];
}

/** PDF d'une page A4 portrait (595,28 × 841,89 pt) : le pas de la fiche est en millimètres. */
async function a4Pdf() {
  const d = await PDFDocument.create();
  d.addPage([595.28, 841.89]);
  return d.save();
}

async function run(browser, base) {
  const context = await browser.newContext({ viewport: VIEWPORT, deviceScaleFactor: captures ? 2 : 1, hasTouch: true });
  const external = [];
  await context.route("**/*", (route) => {
    const u = new URL(route.request().url());
    if (u.hostname === "127.0.0.1") return route.continue();
    external.push(u.href);
    return route.abort();
  });
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });
  await page.clock.setFixedTime(FIXED);
  await page.goto(`${base}/?fichiers=repli`);
  await page.waitForSelector('#stage[data-ready="1"]', { timeout: 30000 });
  await frames(page);
  const cdp = await context.newCDPSession(page);

  // Fiche PDF A4, puis deux pages blanches.
  const tabs = (await page.locator(TAB).count()) - 1 + (await gainDImport(page));
  await dropFile(page, "#stage", "fiche-a4.pdf", await a4Pdf(), "application/pdf");
  await choosePdf(page, "page");
  await page.waitForFunction((o) => document.querySelectorAll(o.sel).length === o.n, { sel: TAB, n: tabs + 1 }, { timeout: 30000 });
  await attendreNouvelOnglet(page);
  await page.waitForSelector('#stage[data-fond="pret"]', { timeout: 30000 });
  await clickItem(page, "page-add");
  await clickItem(page, "page-add");
  await settle(page);
  check((await page.getAttribute("#stage", "data-page"))?.endsWith("/3"), "fiche A4 et deux pages blanches : trois pages");
  const before = [];
  for (const n of [1, 2, 3]) {
    await pageTo(page, n);
    await settle(page);
    before.push(await look(page));
  }
  check(before.every((l) => l?.split("|")[1] === "-"), `avant : aucune grille (${before.join(" ; ")})`);
  await shot(page, "avant-page-blanche-desktop.png");
  await pageTo(page, 1);
  await settle(page);
  await shot(page, "avant-fiche-a4-desktop.png");

  // 8 mm sur la fiche (Petits carreaux 5 mm, + trois fois), « Toutes les pages », au doigt.
  await openPanel(page, cdp);
  await touch(page, cdp, `${field("gallery")} [data-choice="petits-carreaux"]`);
  for (let i = 0; i < 3; i++) await touch(page, cdp, field("spacing-plus"));
  check(Number(await page.inputValue(field("spacing"))) === 8 && ((await page.textContent(field("spacing-row"))) ?? "").includes("mm"), "fiche A4 : pas de 8 mm");
  await touch(page, cdp, `${field("target")} [data-choice="all"]`);
  check((await page.locator(field("other-scales")).count()) === 0, "« Toutes les pages » : plus de note d'échelle");
  await page.locator(field("target")).evaluate((e) => e.scrollIntoView({ block: "nearest" }));
  await shot(page, "apres-panneau-toutes-les-pages-desktop.png");
  const v0 = await version(page);
  await touch(page, cdp, field("apply"));
  check((await page.locator(PANEL).count()) === 0 && (await version(page)) === v0 + 1, "Appliquer : une seule étape");

  // Taille réelle sur chaque page : 8 mm sur la fiche ; 297 / 8 cases en largeur sur les pages blanches (8 mm).
  const [a4, a4Row] = await shownStep(page, cdp, 1);
  check(a4 === 8 && a4Row.includes("mm"), `page 1 (fiche A4) : ${a4} mm`);
  await shot(page, "apres-fiche-a4-desktop.png");
  for (const n of [2, 3]) {
    const [cases, row] = await shownStep(page, cdp, n);
    check(Math.abs(cases - 297 / 8) <= 0.01 && row.includes("Cases en largeur"), `page ${n} (blanche) : ${cases} cases en largeur, soit ${(297 / cases).toFixed(2)} mm`);
    check((await look(page))?.split("|")[1] === "squares", `page ${n} : grille de carreaux`);
  }
  await shot(page, "apres-page-blanche-desktop.png");

  // Une page ajoutée prend la grille convertie à son échelle (« Toutes les pages » vaut pour les pages neuves).
  await clickItem(page, "page-add");
  await settle(page);
  const [fresh] = await shownStep(page, cdp, 4);
  check(Math.abs(fresh - 297 / 8) <= 0.01, `page ajoutée : ${fresh} cases en largeur (8 mm)`);
  await clickItem(page, "undo");
  await settle(page);

  // Une seule annulation rend les trois pages sans grille.
  await clickItem(page, "undo");
  await settle(page);
  const after = [];
  for (const n of [1, 2, 3]) {
    await pageTo(page, n);
    await settle(page);
    after.push(await look(page));
  }
  check(after.join(";") === before.join(";"), `une annulation : tout revient (${after.join(" ; ")})`);
  check(errors.length === 0, `aucune erreur dans la page${errors.length > 0 ? ` : ${errors.join(" | ")}` : ""}`);
  check(external.length === 0, "aucune requête hors de 127.0.0.1");
  await context.close();
}

async function main() {
  console.log(`sha ${gitSha()}`);
  if (!existsSync(join(DIST, "index.html"))) {
    console.error(`${LABEL} : ÉCHEC — ${DIST}/index.html absent : lancer d'abord scripts/verifier.sh`);
    return 1;
  }
  const pw = await loadPlaywright();
  if (!pw) {
    console.error(`${LABEL} : outil absent — Playwright introuvable`);
    return 2;
  }
  const server = await serve({ headers: { "Content-Security-Policy": coqueCsp() } });
  const base = `http://127.0.0.1:${server.address().port}`;
  let browser = null;
  try {
    try {
      browser = await pw.chromium.launch({ args: ["--no-sandbox"] });
    } catch (e) {
      console.error(`${LABEL} : outil absent — Chromium : ${e instanceof Error ? e.message.split("\n")[0] : e}`);
      return 2;
    }
    await run(browser, base);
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
