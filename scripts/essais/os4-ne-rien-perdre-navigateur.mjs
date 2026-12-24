#!/usr/bin/env node
// Essai OS4 : aucun geste ordinaire ne perd du travail sans avis. Application construite, Chromium, fichiers relus par la CLI.
// S2 (coque simulée) : texte tapé, Ctrl+S sur un fichier déjà connu, sans quitter la zone : le fichier porte le texte, la
// zone reste ouverte et la suite de la frappe y va. S4 : titre « enregistrement en cours » tant que l'écriture dure.
// S4 bis (navigateur) : fermeture pendant une saisie jamais validée : la page est retenue. S5 : une erreur non rattrapée montre
// un avis ; une panique du module Wasm, une boîte, une seule fois. S6 (OS12, coque simulée) : gros document par morceaux ;
// écriture sans réponse, la question de fermeture paraît seule. Code : 0 réussi, 1 échec, 2 outil absent.
import { execFileSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { crc32, deflateSync } from "node:zlib";
import { installerCoqueSimulee } from "./coque-simulee.mjs";
import { DIST, Echec, foldOptions, frames, item, loadPlaywright, ROOT, serve, stageBox, VIEWPORT } from "./commun.mjs";

const { unzipSync } = createRequire(join(ROOT, "apps", "web", "package.json"))("fflate");
const LABEL = "OS4 ne rien perdre";
const CLI = join(ROOT, "apps", "cli", "dist", "roomboard.mjs");
const ZONE = "#texte-edition";

const check = (cond, msg) => {
  if (!cond) throw new Echec(msg);
  console.log(`ok — ${msg}`);
};
const jusqua = async (lire, msg, secondes = 5) => {
  for (let i = 0; i < secondes * 20; i++) {
    if (await lire()) return check(true, msg);
    await new Promise((r) => setTimeout(r, 50));
  }
  check(false, msg);
};
const contenu = (path) => execFileSync("node", [CLI, "state", path], { encoding: "utf8" });

async function ouvrir(page, url) {
  await foldOptions(page);
  await page.goto(url);
  await page.waitForSelector('#stage[data-ready="1"]', { timeout: 60000 });
  await frames(page);
}
async function taper(page, texte) {
  await page.click(item("text"));
  const b = await stageBox(page);
  await page.mouse.click(b.x + 400, b.y + 400);
  await page.waitForSelector(`${ZONE}:visible`);
  await page.keyboard.type(texte);
}

async function saisie(browser, base, tmp) {
  const context = await browser.newContext({ viewport: VIEWPORT });
  const page = await context.newPage();
  let attente = null;
  const coque = await installerCoqueSimulee(context, page, { convert: async () => Promise.reject("failed"), originals: [], octets: [], dir: tmp, avantEcriture: () => attente });
  const titre = () => coque.titres.at(-1) ?? "";
  await ouvrir(page, base);
  await page.keyboard.press("Control+s"); // premier enregistrement : la boîte choisit le fichier
  await jusqua(() => coque.ecrits.length === 1, "premier enregistrement : le fichier est écrit par la coque");
  const fichier = coque.ecrits[0];
  await taper(page, "bonjour");
  let finir;
  attente = new Promise((r) => {
    finir = r;
  });
  await page.keyboard.press("Control+s");
  await jusqua(() => titre().includes("enregistrement en cours"), "S4 : le titre dit « enregistrement en cours »");
  finir();
  await jusqua(() => coque.ecrits.length === 2, "S2 : second enregistrement, sans boîte");
  check(contenu(fichier).includes("bonjour"), "S2 : le fichier porte le texte en cours de saisie");
  await jusqua(() => !/enregistrement en cours|•/.test(titre()), "S4 : titre rendu, plus de marque « modifié »");
  check((await page.evaluate(() => document.activeElement?.id)) === ZONE.slice(1), "S2 : la zone de saisie garde le focus");
  await page.keyboard.type(" à tous");
  attente = null;
  await page.keyboard.press("Control+s");
  await jusqua(() => coque.ecrits.length === 3, "S2 : troisième enregistrement");
  const lu = contenu(fichier);
  check(lu.includes("bonjour à tous"), "S2 : la suite de la frappe est dans le même texte");
  check((lu.match(/"kind":\s*"text"/g) ?? []).length === 1, "S2 : un seul texte dans le fichier");
  await page.keyboard.press("Escape");
  await frames(page);
  check(!titre().startsWith("•"), "S2 : validation sans changement : toujours « enregistré »");
  await context.close();
}

/** PNG de bruit, plus lourd que deux morceaux de la coque (8 Mio) : rien ne s'y compresse. */
function bruitPng(w, h) {
  const bloc = (type, data) => {
    const b = Buffer.alloc(12 + data.length);
    b.writeUInt32BE(data.length, 0);
    b.write(type, 4, "latin1");
    data.copy(b, 8);
    b.writeUInt32BE(crc32(b.subarray(4, 8 + data.length)), 8 + data.length);
    return b;
  };
  const tete = Buffer.from([0, 0, 0, 0, 0, 0, 0, 0, 8, 2, 0, 0, 0]);
  tete.writeUInt32BE(w, 0);
  tete.writeUInt32BE(h, 4);
  const lignes = randomBytes((1 + w * 3) * h);
  for (let y = 0; y < h; y++) lignes[y * (1 + w * 3)] = 0;
  return Buffer.concat([Buffer.from("\x89PNG\r\n\x1a\n", "latin1"), bloc("IHDR", tete), bloc("IDAT", deflateSync(lignes, { level: 0 })), bloc("IEND", Buffer.alloc(0))]);
}

/** OS12 (H16) : un gros document part par morceaux ; un morceau sans réponse ne retient pas la fermeture. */
async function grosDocument(browser, base, tmp) {
  const context = await browser.newContext({ viewport: VIEWPORT });
  const page = await context.newPage();
  let muet = false;
  const coque = await installerCoqueSimulee(context, page, {
    convert: async () => Promise.reject("failed"),
    originals: [],
    octets: [],
    dir: tmp,
    avantMorceau: (n) => (muet && n === 1 ? new Promise(() => undefined) : null),
  });
  await ouvrir(page, base);
  const photo = join(tmp, "bruit.png");
  const octets = bruitPng(2800, 2400);
  writeFileSync(photo, octets);
  await coque.deposer([photo]);
  await jusqua(() => (coque.titres.at(-1) ?? "").startsWith("•"), "S6 : la grande photo est posée", 30);
  await page.keyboard.press("Control+s");
  await jusqua(() => coque.ecrits.length === 1, "S6 : le gros document est écrit", 30);
  check(coque.commandes.has("save_piece") && !coque.commandes.has("save_document"), "S6 : il est parti par morceaux, jamais en un seul appel");
  const image = Object.entries(unzipSync(readFileSync(coque.ecrits[0]))).find(([nom]) => nom.startsWith("assets/"));
  check(image !== undefined && Buffer.from(image[1]).equals(octets), "S6 : la photo est dans le fichier, à l'octet près");
  check(contenu(coque.ecrits[0]).includes('"image"'), "S6 : la CLI relit le document");
  muet = true;
  await taper(page, "suite");
  await page.keyboard.press("Control+s");
  await jusqua(() => (coque.titres.at(-1) ?? "").includes("enregistrement en cours"), "S6 : un morceau reste sans réponse, l'écriture dure");
  const question = () => coque.messages.some((m) => m.includes("Fermer quand même"));
  const debut = Date.now();
  await page.evaluate(() => window.__coqueEmettre("tauri://close-requested", null));
  check(!question(), "S6 : la fermeture attend d'abord l'écriture");
  await page.waitForTimeout(9000);
  await jusqua(question, `S6 : « Fermer quand même ? » paraît sans second geste (${Date.now() - debut} ms)`);
  await jusqua(() => coque.commandes.has("plugin:window|destroy"), "S6 : réponse Oui : la fenêtre se ferme");
  check(contenu(coque.ecrits[0]).includes('"image"') && !contenu(coque.ecrits[0]).includes("suite"), "S6 : le fichier d'avant est intact");
  await context.close();
}

async function fermeture(browser, base) {
  const context = await browser.newContext({ viewport: VIEWPORT });
  const page = await context.newPage();
  await ouvrir(page, `${base}?fichiers=repli`);
  await taper(page, "jamais validé");
  const retenue = page.waitForEvent("dialog", { timeout: 10000 }).catch(() => null);
  await page.close({ runBeforeUnload: true });
  const d = await retenue;
  check(d?.type() === "beforeunload", "S4 : fermeture pendant une saisie : la page est retenue");
  await d.dismiss();
  await context.close();
}

async function filet(browser, base) {
  const context = await browser.newContext({ viewport: VIEWPORT });
  const page = await context.newPage();
  await ouvrir(page, `${base}?fichiers=repli`);
  const boites = [];
  page.on("dialog", (d) => {
    boites.push(d.message());
    void d.accept();
  });
  const lever = (code) => page.evaluate((c) => void setTimeout(new Function(c), 0), code);
  await lever('throw new TypeError("essai")');
  await page.getByText("Une erreur inattendue est survenue").first().waitFor({ timeout: 10000 });
  check(boites.length === 0, "S5 : une erreur ordinaire montre un avis, sans boîte");
  await lever('throw new WebAssembly.RuntimeError("unreachable")');
  await lever('throw new WebAssembly.RuntimeError("unreachable")');
  await jusqua(() => boites.length > 0, "S5 : une panique du cœur montre une boîte");
  await frames(page);
  check(boites.length === 1 && boites[0].includes("Enregistrer sous"), "S5 : une seule boîte, qui conseille « Enregistrer sous »");
  await context.close();
}

async function main() {
  if (!existsSync(join(DIST, "index.html")) || !existsSync(CLI)) {
    console.error(`${LABEL} : ÉCHEC — apps/web/dist ou apps/cli/dist absent : lancer d'abord scripts/verifier.sh`);
    return 1;
  }
  const pw = await loadPlaywright();
  if (!pw) {
    console.error(`${LABEL} : outil absent — Playwright introuvable (PLAYWRIGHT_MODULE=…)`);
    return 2;
  }
  const server = await serve({ dist: DIST });
  const tmp = await mkdtemp(join(tmpdir(), "roomboard-os4-"));
  let browser = null;
  try {
    browser = await pw.chromium.launch({ args: ["--no-sandbox"] });
    const base = `http://127.0.0.1:${server.address().port}/`;
    await saisie(browser, base, tmp);
    await grosDocument(browser, base, tmp);
    await fermeture(browser, base);
    await filet(browser, base);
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
