#!/usr/bin/env node
// Essai OT34 : ne plus rien perdre. Application construite, vrai Chromium lancé comme un programme, tué par SIGKILL, relancé sur le
// même profil ; les documents enregistrés sont relus par la CLI.
//   S1 dessiner, tuer, relancer : reprise proposée, dessin rendu, onglet « modifié » ; tué encore avant tout geste : proposé encore ;
//      enregistré : « Enregistré », plus rien au lancement suivant. Tué au hasard pendant l'écriture : la copie se lit toujours.
//   S3 fermer un onglet modifié : trois choix. Page quittée après la question du navigateur : rien n'est proposé.
//   S6 seconde page ouverte : elle ne propose pas la copie de la première, vivante.
//   S2 et S5 (coque simulée) : fichier changé entre-temps, derniers fichiers, fichier disparu.
// `--dist <dossier>` : autre construction (celle d'avant échoue au premier contrôle). `--captures <dossier>` : images aux trois tailles.
// Code : 0 réussi, 1 échec, 2 outil absent.
import { execFileSync, spawn } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DIST, Echec, foldOptions, frames, item, loadPlaywright, ROOT, serve, stageBox, TAB, VIEWPORT } from "./commun.mjs";
import { installerCoqueSimulee } from "./coque-simulee.mjs";

const LABEL = "OT34 reprise";
const CLI = join(ROOT, "apps", "cli", "dist", "roomboard.mjs");
const option = (nom) => (process.argv.includes(nom) ? process.argv[process.argv.indexOf(nom) + 1] : null);
const CAPTURES = option("--captures");
const TAILLES = [[1280, 800], [1920, 1080], [820, 1180]];
const REPRISE = '[data-panel="recovery"]';
const FERMER = '[data-panel="unsaved"]';

const check = (cond, msg) => {
  if (!cond) throw new Echec(msg);
  console.log(`ok — ${msg}`);
};
const pause = (ms) => new Promise((r) => setTimeout(r, ms));
const jusqua = async (lire, msg, secondes = 10) => {
  for (let i = 0; i < secondes * 20; i++) {
    if (await lire()) return check(true, msg);
    await pause(50);
  }
  check(false, msg);
};
const traits = (path) => (execFileSync("node", [CLI, "state", path], { encoding: "utf8" }).match(/"kind":\s*"stroke"/g) ?? []).length;

async function capturer(page, nom) {
  if (CAPTURES === null) return;
  mkdirSync(CAPTURES, { recursive: true });
  for (const [width, height] of TAILLES) {
    await page.setViewportSize({ width, height });
    await frames(page);
    await pause(250);
    await page.screenshot({ path: join(CAPTURES, `${nom}-${width}x${height}.png`) });
  }
  await page.setViewportSize(VIEWPORT);
  await frames(page);
}

/** OT35 : groupes de Chromium encore vivants ; tués quelle que soit la fin de l'essai (échec, exception, arrêt demandé). */
const vivants = new Set();
process.on("exit", () => {
  for (const pid of vivants) {
    try {
      process.kill(-pid, "SIGKILL");
    } catch {
      // déjà mort
    }
  }
});
for (const signal of ["SIGINT", "SIGTERM", "SIGHUP"]) process.once(signal, () => process.exit(1));
/** Chromium lancé hors de Playwright : son groupe de processus entier peut être tué net. */
async function lancer(pw, profil) {
  rmSync(join(profil, "DevToolsActivePort"), { force: true });
  const p = spawn(pw.chromium.executablePath(), ["--headless", "--no-sandbox", "--remote-debugging-port=0", `--user-data-dir=${profil}`, "--no-first-run", "about:blank"], { detached: true, stdio: "ignore" });
  vivants.add(p.pid);
  const mort = new Promise((r) => p.once("exit", r)).then(() => vivants.delete(p.pid));
  const port = join(profil, "DevToolsActivePort");
  for (let i = 0; i < 400 && !(existsSync(port) && readFileSync(port, "utf8").includes("\n")); i++) await pause(50);
  const browser = await pw.chromium.connectOverCDP(`http://127.0.0.1:${readFileSync(port, "utf8").split("\n")[0]}`);
  return {
    contexte: browser.contexts()[0],
    async tuer() {
      process.kill(-p.pid, "SIGKILL");
      await mort;
    },
  };
}
async function ouvrir(contexte, url) {
  const page = await contexte.newPage();
  await page.setViewportSize(VIEWPORT);
  await foldOptions(page);
  await page.goto(url);
  await page.waitForSelector('#stage[data-ready="1"]', { timeout: 60000 });
  await frames(page);
  return page;
}
async function trait(page, y) {
  const b = await stageBox(page);
  await page.mouse.move(b.x + 450, b.y + y);
  await page.mouse.down();
  for (let i = 1; i <= 8; i++) await page.mouse.move(b.x + 450 + i * 30, b.y + y + (i % 2) * 40);
  await page.mouse.up();
}
/** Copies présentes dans la base du navigateur. */
const copies = (page) =>
  page.evaluate(async () => {
    if (!(await indexedDB.databases()).some((d) => d.name === "roomboard-reprise")) return 0;
    const db = await new Promise((ok, ko) => {
      const r = indexedDB.open("roomboard-reprise");
      r.onsuccess = () => ok(r.result);
      r.onerror = () => ko(r.error);
    });
    const n = await new Promise((ok) => (db.transaction("documents").objectStore("documents").count().onsuccess = (e) => ok(e.target.result)));
    db.close();
    return n;
  });
async function enregistrer(page, dir, nom) {
  const attente = page.waitForEvent("download");
  await page.keyboard.press("Control+s");
  const path = join(dir, nom);
  await (await attente).saveAs(path);
  return path;
}
const modifie = (page) => page.evaluate(() => document.querySelector("#stage").dataset.modifie);

async function navigateur(pw, base, tmp) {
  const url = `${base}?fichiers=repli`;
  const profil = join(tmp, "profil");
  let n = await lancer(pw, profil);
  let page = await ouvrir(n.contexte, url);
  await trait(page, 300);
  await trait(page, 420);
  await jusqua(async () => (await copies(page)) === 1, "S1 : une copie est écrite après deux traits");
  const seconde = await ouvrir(n.contexte, url);
  await pause(500);
  check((await seconde.locator(REPRISE).count()) === 0, "S6 : une seconde page ne propose pas la copie de la première, vivante");
  await seconde.close();
  await n.tuer();

  n = await lancer(pw, profil);
  page = await ouvrir(n.contexte, url);
  await page.waitForSelector(REPRISE, { timeout: 10000 });
  check(/Sans titre/.test(await page.locator(REPRISE).innerText()), "S1 : navigateur tué, relancé : la reprise est proposée");
  check((await page.locator(`${REPRISE} img`).count()) === 1, "S1 : la vignette de la page est montrée");
  await capturer(page, "reprise");
  for (const b of await page.locator(`${REPRISE} button`).all()) {
    const r = await b.boundingBox();
    check(r.height >= 44 && r.width >= 44, `cible de ${Math.round(r.width)} × ${Math.round(r.height)} px : ${await b.innerText()}`);
  }
  await page.click('[data-recovery="restore"]');
  await jusqua(async () => (await page.locator(REPRISE).count()) === 0, "S1 : « Reprendre » ferme la boîte");
  check((await page.locator(TAB).count()) === 1 && (await modifie(page)) === "1", "S1 : un seul onglet, « modifié »");
  await capturer(page, "repris");
  await n.tuer();

  n = await lancer(pw, profil);
  page = await ouvrir(n.contexte, url);
  await page.waitForSelector(REPRISE, { timeout: 10000 });
  check(true, "S1 : tué de nouveau sans rien toucher : la copie est toujours là");
  await page.click('[data-recovery="restore"]');
  await jusqua(async () => (await modifie(page)) === "1", "S1 : reprise de nouveau");
  const fichier = await enregistrer(page, tmp, "repris.roomboard");
  check(traits(fichier) === 2, "S1 : les deux traits sont dans le fichier enregistré");
  await page.waitForSelector(".rb-toast", { timeout: 3000 });
  check((await page.locator("[data-toast-text]").innerText()) === "Enregistré", "S4 : « Enregistré » est dit");
  await capturer(page, "enregistre");
  await jusqua(async () => (await copies(page)) === 0, "S4 : la copie a disparu après l'enregistrement");

  // Fermer un onglet modifié : trois choix.
  await trait(page, 520);
  await page.click("[data-tab-close]");
  await page.waitForSelector(FERMER);
  await capturer(page, "fermer");
  await page.click('[data-unsaved="cancel"]');
  check((await page.locator(FERMER).count()) === 0 && (await modifie(page)) === "1", "S3 : « Annuler » : l'onglet reste, « modifié »");
  await page.click("[data-tab-close]");
  const attente = page.waitForEvent("download");
  await page.click('[data-unsaved="save"]');
  await (await attente).saveAs(join(tmp, "ferme.roomboard"));
  check(traits(join(tmp, "ferme.roomboard")) === 3, "S3 : « Enregistrer » : le fichier porte le dernier trait");
  await jusqua(async () => (await modifie(page)) === "0", "S3 : puis l'onglet se ferme");
  await trait(page, 300);
  await jusqua(async () => (await copies(page)) === 1, "S3 : nouveau dessin, nouvelle copie");
  await page.click("[data-tab-close]");
  await page.click('[data-unsaved="discard"]');
  await jusqua(async () => (await copies(page)) === 0, "S3 : « Ne pas enregistrer » : la copie disparaît");

  // Quitter la page en acceptant la question du navigateur.
  await trait(page, 300);
  await jusqua(async () => (await copies(page)) === 1, "S3 : dessin avant de quitter la page");
  page.once("dialog", (d) => void d.accept());
  await page.close({ runBeforeUnload: true });
  await pause(500);
  page = await ouvrir(n.contexte, url);
  await pause(500);
  check((await page.locator(REPRISE).count()) === 0 && (await copies(page)) === 0, "S3 : page quittée en acceptant : rien n'est proposé, rien ne reste");

  // Tué en dessinant sans pause : pendant la première copie (8 s au plus tard), puis pendant une suivante.
  for (const [ms, sure] of [[8050, false], [12000, true]]) {
    let y = 260;
    const fin = Date.now() + ms;
    while (Date.now() < fin) await trait(page, (y = y > 560 ? 260 : y + 24));
    await n.tuer();
    n = await lancer(pw, profil);
    page = await ouvrir(n.contexte, url);
    await pause(400);
    check(await page.evaluate(() => document.querySelector("#stage").dataset.ready === "1"), `S1 : tué après ${ms} ms de dessin sans pause : RoomBoard démarre`);
    const proposee = (await page.locator(REPRISE).count()) === 1;
    if (sure) check(proposee, "S1 : une copie existe même sans aucune pause");
    if (proposee) {
      page.once("dialog", (d) => void d.accept());
      await page.click('[data-recovery="remove"]');
      await jusqua(async () => (await copies(page)) === 0, "S1 : copie lisible ; « Supprimer » la retire");
    }
  }
  await n.tuer();
}

async function coque(pw, base, tmp) {
  const browser = await pw.chromium.launch();
  const disque = { vivants: new Set(), copies: new Map(), recents: [], lancements: 0 };
  const demarrer = async () => {
    const contexte = await browser.newContext({ viewport: VIEWPORT });
    const page = await contexte.newPage();
    const c = await installerCoqueSimulee(contexte, page, { convert: async () => Promise.reject("failed"), originals: [], dir: tmp, disque });
    await foldOptions(page);
    await page.goto(base);
    await page.waitForSelector('#stage[data-ready="1"]', { timeout: 60000 });
    await frames(page);
    return { page, c, tuer: async () => (c.mourir(), await contexte.close()) };
  };
  const complete = () => [...disque.copies.values()].some((c) => c.has("document"));
  try {
    let r = await demarrer();
    await trait(r.page, 300);
    await r.page.keyboard.press("Control+s");
    await jusqua(() => r.c.ecrits.length === 1, "S2 : document enregistré par la coque");
    const fichier = r.c.ecrits[0];
    await jusqua(() => disque.recents[0] === fichier, "S5 : il entre dans les derniers fichiers");
    await trait(r.page, 420);
    await jusqua(complete, "S2 : copie de reprise écrite par la coque");
    await r.tuer();
    r = await demarrer();
    await r.page.click('[data-recovery="restore"]');
    await jusqua(async () => (await modifie(r.page)) === "1", "S2 : repris");
    await r.page.keyboard.press("Control+s");
    await jusqua(() => r.c.ecrits.length === 1 && r.c.ecrits[0] === fichier, "S2 : fichier inchangé : Ctrl+S le réécrit sans boîte");
    check(!r.c.commandes.has("plugin:dialog|save") && traits(fichier) === 2, "S2 : les deux traits y sont");
    await jusqua(() => disque.copies.size === 0, "S4 : aucune copie ne reste");

    await trait(r.page, 520);
    await jusqua(complete, "S2 : nouvelle copie");
    await r.tuer();
    writeFileSync(fichier, readFileSync(fichier).subarray(0, 100)); // réécrit par un autre programme
    r = await demarrer();
    await r.page.click('[data-recovery="restore"]');
    await jusqua(() => r.c.messages.some((m) => m.includes("a changé")), "S2 : fichier changé entre-temps : dit");
    check(readFileSync(fichier).length === 100, "S2 : le fichier de l'enseignant n'est pas touché");

    // Fermeture de la fenêtre : la boîte de la page, pas la boîte native.
    await r.page.evaluate(() => window.__coqueEmettre("tauri://close-requested", null));
    await r.page.waitForSelector(FERMER);
    await r.page.click('[data-unsaved="cancel"]');
    await pause(200);
    check(!r.c.commandes.has("plugin:window|destroy"), "S3 : « Annuler » : la fenêtre reste ouverte");
    await r.page.evaluate(() => window.__coqueEmettre("tauri://close-requested", null));
    await r.page.click('[data-unsaved="discard"]');
    await jusqua(() => r.c.commandes.has("plugin:window|destroy"), "S3 : « Ne pas enregistrer » : la fenêtre se ferme");
    check(disque.copies.size === 0, "S3 : la copie a disparu avant la fermeture");
    await r.tuer();

    rmSync(fichier);
    r = await demarrer();
    await r.page.click("[data-menu-toggle]");
    await capturer(r.page, "menu");
    await r.page.click('[data-item="recents"]');
    await r.page.waitForSelector("[data-recent]");
    await capturer(r.page, "derniers-fichiers");
    await r.page.click("[data-recent]");
    await jusqua(() => r.c.messages.some((m) => m.includes("n'existe plus")), "S5 : fichier disparu : dit");
    check(disque.recents.length === 0, "S5 : et retiré de la liste");
    check(r.c.inconnues.length === 0, `aucune commande inconnue de la coque (${r.c.inconnues.join(", ")})`);
  } finally {
    await browser.close();
  }
}

const pw = await loadPlaywright();
if (pw === null) {
  console.error(`${LABEL} : Playwright absent`);
  process.exit(2);
}
const dist = option("--dist") ?? DIST;
const server = await serve({ dist });
const tmp = await mkdtemp(join(tmpdir(), "roomboard-ot34-"));
let code = 0;
try {
  const base = `http://127.0.0.1:${server.address().port}/`;
  for (const r of await Promise.allSettled([navigateur(pw, base, tmp), coque(pw, base, tmp)])) {
    if (r.status === "fulfilled") continue;
    console.error(`${LABEL} : ÉCHEC — ${r.reason instanceof Echec ? r.reason.message : (r.reason?.stack ?? r.reason)}`);
    code = 1;
  }
  if (code === 0) console.log(`${LABEL} : OK`);
} finally {
  server.close();
  await rm(tmp, { recursive: true, force: true, maxRetries: 5 }).catch(() => undefined);
}
process.exit(code);
