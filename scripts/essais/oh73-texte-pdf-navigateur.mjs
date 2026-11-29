#!/usr/bin/env node
// Essai OH73 au navigateur (restes d'OG99 et d'OH75) : un PDF importé en mode modifiable, son titre (une ligne) réécrit
// plus long au clavier reste sur une ligne pendant la frappe et après ; il ne descend pas sur le rectangle du dessous ;
// l'avis de fin d'import (police remplacée) s'affiche dans la bulle de l'app (`role="status"`), sans boîte du navigateur.
// PDF fabriqués ici (fabriques/pdf.mjs) ; application construite servie avec la CSP de la coque, Chromium headless, repli
// (`?fichiers=repli`), écran tactile. Code : 0 réussi, 1 échec, 2 outil absent.
// Options : --captures <nom> (captures 2x `titre-<nom>.png`, `frappe-<nom>.png`, `avis-<nom>.png` dans
// docs/design/captures/imports-pdf-texte/ ; `avant` sur main, `apres` sur la branche).
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync } from "node:fs";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { clickItem, coqueCsp, DIST, dropFile, Echec, foldOptions, frames, gitSha, item, loadPlaywright, pageTo, ROOT, serve, solidPng, stageMouse, TAB, VIEWPORT } from "./commun.mjs";
import { DIAPOS, pdfDiapos, pdfPolices } from "./fabriques/pdf.mjs";

const LABEL = "OH73 texte PDF";
const web = createRequire(join(ROOT, "apps", "web", "package.json"));
const lib = web("pdf-lib");
const CLI = join(ROOT, "apps", "cli", "dist", "roomboard.mjs");
const CAPTURES = join(ROOT, "docs", "design", "captures", "imports-pdf-texte");
const DIALOG = '[data-panel="pdf-import"]';
const S = 1920 / DIAPOS.w;
const ADDED = " et sa suite réécrite";
const args = process.argv.slice(2);
const at = args.indexOf("--captures");
const shotName = at >= 0 ? (args[at + 1] ?? "apres") : null;

async function scenario(page, url, tmp) {
  const errors = [];
  const dialogs = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });
  page.on("dialog", (d) => {
    dialogs.push(d.message());
    return d.accept();
  });
  // `--captures avant` (sur main) : constat sans arrêt, toutes les captures prises, échec rendu à la fin.
  const missed = [];
  const check = (cond, msg) => {
    if (!cond && shotName === "avant") {
      missed.push(msg);
      console.log(`ÉCART — ${msg}`);
      return;
    }
    if (!cond) throw new Echec(msg);
    console.log(`ok — ${msg}`);
  };
  const shot = async (name) => {
    if (shotName === null) return;
    mkdirSync(CAPTURES, { recursive: true });
    const path = join(CAPTURES, `${name}-${shotName}.png`);
    await frames(page);
    await page.screenshot({ path });
    console.log(`capture : ${path}`);
  };
  const attr = (name) => page.getAttribute("#stage", name);
  const tabs = () => page.locator(TAB).count();
  const waitTabs = (n) =>
    page.waitForFunction((n) => document.querySelectorAll('[role="tab"][data-tab]').length === n, n, { timeout: 60000 }).catch(async () => {
      throw new Echec(`onglets attendus ${n}, lus ${await tabs()}`);
    });
  const mouse = stageMouse(page);
  const toStage = async (x, y) => {
    const [zoom, tx, ty] = ((await attr("data-camera")) ?? "").split(",").map(Number);
    return [x * zoom + tx, y * zoom + ty];
  };
  const download = async (name) => {
    const dl = page.waitForEvent("download");
    await page.keyboard.press("Control+s");
    const file = join(tmp, name);
    await (await dl).saveAs(file);
    return file;
  };
  const state = (file) => {
    const r = spawnSync("node", [CLI, "state", file], { encoding: "utf8" });
    if (r.status !== 0) throw new Echec(`state ${file} : code ${r.status} ; ${r.stderr}`);
    return JSON.parse(r.stdout.split("\n")[0]);
  };
  /** Titre et rectangle de la page 2 enregistrée : bas du titre, haut du rectangle (monde). */
  const layout = async (name) => {
    const els = state(await download(name)).pages[1].elements;
    const title = els.find((e) => e.kind === "text" && String(e.text.content).startsWith("Schéma du cycle"));
    const rect = els.find((e) => e.kind === "shape" && e.shape.shape === "rect");
    if (title === undefined || rect === undefined) throw new Echec(`page 2 : titre ou rectangle absent (${els.map((e) => e.kind).join(", ")})`);
    const ty = title.transform[5];
    const rectTop = rect.transform[5] + Math.min(0, rect.transform[3] * rect.shape.h);
    return { content: String(title.text.content), right: title.transform[4] + title.text.boxWidth, w: title.text.boxWidth, h: title.text.boxHeight, size: title.text.size, bottom: ty + title.text.boxHeight, rectTop };
  };
  await page.addInitScript(() => {
    window.__bulles = [];
    new MutationObserver(() => {
      const t = document.querySelector(".rb-toasts[role=status] [data-toast-text]")?.textContent;
      if (t && window.__bulles.at(-1) !== t) window.__bulles.push(t);
    }).observe(document, { childList: true, subtree: true, characterData: true });
  });
  await foldOptions(page);
  await page.goto(url);
  await page.waitForSelector("#stage");
  await frames(page);

  // ---- Titre d'une ligne réécrit plus long : une ligne pendant la frappe et après, rien sur le rectangle du dessous ----
  const n0 = await tabs();
  await dropFile(page, "#stage", "diapos.pdf", await pdfDiapos(lib, solidPng(200, 150, [40, 120, 200])), "application/pdf");
  await page.waitForSelector(DIALOG, { state: "visible", timeout: 30000 });
  await page.tap(`${DIALOG} [data-pdf-action="import"]`);
  await page.waitForSelector(DIALOG, { state: "detached", timeout: 30000 });
  await waitTabs(n0 + 1);
  await pageTo(page, 2);
  await clickItem(page, "fit-page").catch(() => undefined);
  await frames(page);
  const l0 = await layout("avant.roomboard");
  check(l0.bottom <= l0.rectTop, `titre importé sur une ligne (${l0.w} × ${l0.h}), au-dessus du rectangle (bas ${l0.bottom.toFixed(1)}, rectangle ${l0.rectTop.toFixed(1)})`);
  await page.click(item("text"));
  const { title } = DIAPOS;
  const [sx, sy] = await toStage((title.x + 40) * S, (title.top + title.size / 2) * S);
  await mouse.click(sx, sy);
  await page.waitForSelector("#texte-edition", { state: "visible", timeout: 5000 });
  const z0 = await page.$eval("#texte-edition", (z) => z.getBoundingClientRect().height);
  await page.keyboard.press("Control+End");
  await page.keyboard.type(ADDED);
  await frames(page);
  await shot("frappe");
  const z1 = await page.$eval("#texte-edition", (z) => z.getBoundingClientRect().height);
  check(Math.abs(z1 - z0) < 1, `pendant la frappe, la zone reste sur une ligne (${z0.toFixed(1)} → ${z1.toFixed(1)} px de haut)`);
  await page.keyboard.press("Escape");
  await frames(page);
  await page.click(item("select"));
  await page.keyboard.press("Escape");
  await shot("titre");
  const l1 = await layout("apres.roomboard");
  check(l1.content.endsWith(ADDED), `titre réécrit (« ${l1.content} »)`);
  check(Math.abs(l1.h - l0.h) < 0.5 && l1.w > l0.w, `titre réécrit sur une ligne : boîte élargie ${l0.w} → ${l1.w}, hauteur gardée ${l1.h}`);
  check(l1.right <= 1920, `le titre s'arrête avant le bord droit de la page (${l1.right.toFixed(1)} ≤ 1920)`);
  check(l1.bottom <= l1.rectTop, `le titre ne chevauche pas le rectangle du dessous (bas ${l1.bottom.toFixed(1)}, rectangle ${l1.rectTop.toFixed(1)})`);

  // ---- Avis de fin d'import en bulle : même phrase, lue au lecteur d'écran, aucune boîte du navigateur ----
  const polices = join(tmp, "polices.pdf");
  await writeFile(polices, await pdfPolices(lib));
  const n1 = await tabs();
  const d0 = dialogs.length;
  const b0 = await page.evaluate(() => window.__bulles.length);
  const chooser = page.waitForEvent("filechooser");
  await clickItem(page, "file-import");
  await (await chooser).setFiles(polices);
  await page.waitForSelector(DIALOG, { state: "visible", timeout: 30000 });
  await page.keyboard.press("Enter");
  await waitTabs(n1 + 1);
  await page
    .waitForFunction((f) => window.__bulles.slice(f).some((b) => b.includes("Police Calibri absente : remplacée par ")), b0, { timeout: 30000 })
    .catch(async () => {
      if (shotName === "avant") return;
      throw new Echec(`bulle attendue ; vues : ${(await page.evaluate((f) => window.__bulles.slice(f), b0)).join(" | ")} ; boîtes : ${dialogs.slice(d0).join(" | ")}`);
    });
  const avis = (await page.evaluate((f) => window.__bulles.slice(f), b0)).join("\n");
  check(/^polices\.pdf : ouvert avec \d+ avertissements? :\n- Police Calibri absente : remplacée par /.test(avis), `avis en bulle, phrase d'OG99 (${avis.replace(/\n/g, " ⏎ ")})`);
  const live = await page.$$eval(".rb-toast", (ts) => ts.some((t) => t.closest("[role=status]") !== null));
  check(live, "la bulle est dans la zone role=status (lue au lecteur d'écran)");
  check(dialogs.length === d0, `aucune boîte du navigateur (${dialogs.slice(d0).length})`);
  await shot("avis");
  check(errors.length === 0, `aucune erreur dans la page${errors.length ? ` (${errors.join(" | ")})` : ""}`);
  if (missed.length > 0) throw new Echec(`${missed.length} écart(s) : ${missed.join(" ; ")}`);
}

async function main() {
  console.log(`sha ${gitSha()}`);
  if (!existsSync(join(DIST, "index.html")) || !existsSync(CLI)) {
    console.error(`${LABEL} : ÉCHEC — apps/web/dist ou apps/cli/dist absent : lancer d'abord scripts/verifier.sh`);
    return 1;
  }
  const pw = await loadPlaywright();
  if (!pw) {
    console.error(`${LABEL} : outil absent — Playwright introuvable (npx -y playwright@1.65.1 --version, ou PLAYWRIGHT_MODULE=…)`);
    return 2;
  }
  const server = await serve({ headers: { "Content-Security-Policy": coqueCsp() } });
  const tmp = await mkdtemp(join(tmpdir(), "roomboard-oh73-"));
  let browser = null;
  try {
    try {
      browser = await pw.chromium.launch({ args: ["--no-sandbox"] });
    } catch (e) {
      console.error(`${LABEL} : outil absent — Chromium de Playwright : ${e instanceof Error ? e.message.split("\n")[0] : e}`);
      return 2;
    }
    const context = await browser.newContext({ viewport: VIEWPORT, deviceScaleFactor: shotName === null ? 1 : 2, hasTouch: true, acceptDownloads: true });
    const external = [];
    await context.route("**/*", (route) => {
      const u = new URL(route.request().url());
      if (u.hostname === "127.0.0.1") return route.continue();
      external.push(u.href);
      return route.abort();
    });
    await scenario(await context.newPage(), `http://127.0.0.1:${server.address().port}/?fichiers=repli`, tmp);
    if (external.length > 0) throw new Echec(`requêtes hors de 127.0.0.1 : ${external.join(", ")}`);
    console.log(`${LABEL} : OK`);
    return 0;
  } catch (e) {
    console.error(`${LABEL} : ÉCHEC — ${e instanceof Echec ? e.message : e instanceof Error ? e.stack : e}`);
    return 1;
  } finally {
    await browser?.close();
    server.close();
    await rm(tmp, { recursive: true, force: true });
  }
}

process.exitCode = await main();
