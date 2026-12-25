#!/usr/bin/env node
// Essai OS12 : longues séances. Application construite, Chromium.
// S1 (E3-5) : le processus graphique est tué pour de vrai (`Browser.crashGpuProcess`) : la page et l'encre reviennent sans geste.
// S2 (E3-6, coque simulée) : la vidéo du tableau part au fil de l'eau dans la coque, se range au chemin choisi et se relit.
// S3 (U3-4) : un réglage qui recharge la page demande d'abord, tant qu'une vidéo est en cours.
// Code : 0 réussi, 1 échec, 2 outil absent.
import { existsSync, readFileSync } from "node:fs";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { installerCoqueSimulee } from "./coque-simulee.mjs";
import { clickItem, DIST, Echec, foldOptions, frames, loadPlaywright, serve, stageBox, VIEWPORT } from "./commun.mjs";
import { touchDrag } from "./gestes.mjs";

const LABEL = "OS12 longues séances";
const check = (cond, msg) => {
  if (!cond) throw new Echec(msg);
  console.log(`ok — ${msg}`);
};
const jusqua = async (lire, msg, secondes = 15) => {
  for (let i = 0; i < secondes * 20; i++) {
    if (await lire()) return check(true, msg);
    await new Promise((r) => setTimeout(r, 50));
  }
  check(false, msg);
};
/** Points de la scène ni transparents ni blancs, lus sur une copie (la toile elle-même n'est jamais lue). */
const encre = (page) =>
  page.evaluate(() => {
    const s = document.getElementById("scene");
    const k = document.createElement("canvas");
    k.width = s.width;
    k.height = s.height;
    const g = k.getContext("2d", { willReadFrequently: true });
    g.drawImage(s, 0, 0);
    const d = g.getImageData(0, 0, k.width, k.height).data;
    let page = 0;
    let noir = 0;
    for (let i = 0; i < d.length; i += 4) {
      if (d[i + 3] > 200) page++;
      if (d[i + 3] > 200 && d[i] + d[i + 1] + d[i + 2] < 200) noir++;
    }
    return { page, noir };
  });

async function ouvrir(context, url, avant = async () => undefined) {
  const page = await context.newPage();
  await avant(page);
  await foldOptions(page);
  await page.goto(url);
  await page.waitForSelector('#stage[data-ready="1"]', { timeout: 60000 });
  await frames(page);
  return page;
}
async function trait(context, page, dy) {
  const cdp = await context.newCDPSession(page);
  const st = await stageBox(page);
  await page.keyboard.press("7");
  await touchDrag(page, cdp, [420, st.height / 2 + dy], [700, st.height / 2 + 60 + dy]);
  await frames(page);
}
const contexte = (browser) => browser.newContext({ viewport: VIEWPORT, hasTouch: true });

async function toilePerdue(browser, base) {
  const context = await contexte(browser);
  const page = await ouvrir(context, `${base}?fichiers=repli`);
  await trait(context, page, 0);
  const avant = await encre(page);
  check(avant.noir > 0, `S1 : un trait est écrit (${avant.noir} points)`);
  await page.evaluate(() => {
    window.__rendue = 0;
    document.getElementById("scene").addEventListener("contextrestored", () => window.__rendue++);
  });
  const cdp = await browser.newBrowserCDPSession();
  await cdp.send("Browser.crashGpuProcess").catch(() => undefined); // la réponse meurt avec le processus
  await jusqua(() => page.evaluate(() => window.__rendue > 0), "S1 : processus graphique tué, la toile de scène est rendue vide");
  await frames(page);
  await jusqua(async () => (await encre(page)).noir === avant.noir, "S1 : la page et le trait sont repeints sans geste", 3);
  check((await encre(page)).page === avant.page, "S1 : la page est entière");
  await context.close();
}

async function video(browser, base, tmp) {
  const context = await contexte(browser);
  let coque;
  const page = await ouvrir(context, base, async (p) => {
    coque = await installerCoqueSimulee(context, p, { convert: async () => Promise.reject("failed"), originals: [], octets: [], dir: tmp });
  });
  await trait(context, page, 0);
  await page.keyboard.press("Alt+Shift+E");
  await page.waitForSelector('[data-record][data-phase="recording"]', { timeout: 10000 });
  await jusqua(() => (coque.enAttente()[0] ?? 0) >= 2, "S2 : la vidéo part dans la coque pendant l'enregistrement");
  check(coque.ecrits.length === 0, "S2 : rien n'est encore rangé");
  await trait(context, page, 120);
  await page.keyboard.press("Alt+Shift+E");
  await jusqua(() => coque.ecrits.length === 1, "S2 : « Arrêter » range la vidéo au chemin choisi");
  check(!coque.commandes.has("save_document"), "S2 : elle n'est jamais envoyée en un seul bloc");
  const octets = readFileSync(coque.ecrits[0]);
  check(octets.subarray(0, 4).toString("hex") === "1a45dfa3", `S2 : le fichier est un WebM (${octets.length} octets)`);
  const lu = await page.evaluate(async (b64) => {
    const v = document.createElement("video");
    v.muted = true;
    v.src = URL.createObjectURL(new Blob([Uint8Array.from(atob(b64), (c) => c.charCodeAt(0))], { type: "video/webm" }));
    await new Promise((ok, ko) => {
      v.onloadeddata = ok;
      v.onerror = () => ko(new Error("vidéo illisible"));
    });
    return { w: v.videoWidth, h: v.videoHeight };
  }, octets.toString("base64"));
  check(lu.w > 0 && lu.h > 0, `S2 : la vidéo se lit (${lu.w} × ${lu.h})`);
  check(coque.inconnues.length === 0, "S2 : aucune commande inconnue de la coque");
  await context.close();
}

async function rechargement(browser, base) {
  const context = await contexte(browser);
  const page = await ouvrir(context, `${base}?fichiers=repli`);
  const dits = [];
  page.on("dialog", (d) => {
    dits.push(d.message());
    void d.dismiss();
  });
  await page.keyboard.press("Alt+Shift+E");
  const enCours = '[data-record][data-phase="recording"]';
  await page.waitForSelector(enCours, { timeout: 10000 });
  await clickItem(page, "settings");
  await page.click("[data-diagnostic]"); // OT37
  await page.click('[data-reglage="webgl"]');
  await jusqua(() => dits.some((m) => m.includes("vidéo du tableau")), "S3 : un réglage qui recharge la page demande d'abord : la vidéo serait perdue");
  await frames(page);
  check((await page.locator(enCours).count()) === 1, "S3 : réponse Non : la vidéo continue");
  await context.close();
}

async function main() {
  if (!existsSync(join(DIST, "index.html"))) {
    console.error(`${LABEL} : ÉCHEC — apps/web/dist absent : lancer d'abord scripts/verifier.sh`);
    return 1;
  }
  const pw = await loadPlaywright();
  if (!pw) {
    console.error(`${LABEL} : outil absent — Playwright introuvable (PLAYWRIGHT_MODULE=…)`);
    return 2;
  }
  const server = await serve({ dist: process.env.ROOMBOARD_DIST ?? DIST });
  const tmp = await mkdtemp(join(tmpdir(), "roomboard-os12-"));
  let browser = null;
  try {
    browser = await pw.chromium.launch({ args: ["--no-sandbox"] });
    const base = `http://127.0.0.1:${server.address().port}/`;
    await video(browser, base, tmp);
    await rechargement(browser, base);
    await toilePerdue(browser, base);
    console.log(`${LABEL} : OK`);
    return 0;
  } catch (e) {
    console.error(`${LABEL} : ÉCHEC — ${e instanceof Error ? e.message : e}`);
    return 1;
  } finally {
    await browser?.close();
    server.close();
    await rm(tmp, { recursive: true, force: true });
  }
}
process.exitCode = await main();
