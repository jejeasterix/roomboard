#!/usr/bin/env node
// Essai OK61 : sous une boîte modale, le fond sort de l'arbre d'accessibilité et ne prend plus le focus.
// Application construite servie sous la CSP de la coque, coque simulée (dépôt du .pptx, conversion fabriquée), Chromium,
// contexte tactile à 2x. S1 : diapos.pptx déposé, boîte « Comment importer ce document ? » : un seul bouton « Importer »
// dans l'arbre d'accessibilité de Chromium (CDP) comme par `getByRole`, cliqué par son rôle et son nom, contenu importé.
// S2 : même contrôle sur la boîte « Fonds » (fond inerte, Tab piégé, focus rendu au bouton « Fonds » à la fermeture).
// `--captures` : capture 2x de la boîte d'import dans docs/essais/ok61-modale-import.png. Code : 0 réussi, 1 échec, 2 outil absent.
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { mkdtemp, rm } from "node:fs/promises";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { installerCoqueSimulee, K8_NOTICE } from "./coque-simulee.mjs";
import { attendreNouvelOnglet, gainDImport, coqueCsp, DIST, Echec, foldOptions, frames, item, loadPlaywright, openMenuOf, ROOT, serve, solidPng, TAB } from "./commun.mjs";
import { pdfDiapos } from "./fabriques/pdf.mjs";

const LABEL = "OK61 fond inerte";
const lib = createRequire(join(ROOT, "apps", "web", "package.json"))("pdf-lib");
const FIX = join(ROOT, "crates", "roomboard-shell", "tests", "fixtures");
const IMPORT_DIALOG = '[data-panel="pdf-import"]';
const FONDS_DIALOG = '[role="dialog"][data-panel="backgrounds"]';
const WORD_TITLE = "Comment importer ce document ?";
const CAPTURE = join(ROOT, "docs", "essais", "ok61-modale-import.png");

const check = (cond, msg) => {
  if (!cond) throw new Echec(msg);
  console.log(`ok — ${msg}`);
};

/** Contrôles de l'arbre d'accessibilité de Chromium (CDP) qui portent ce nom, quel que soit leur rôle (bouton, entrée de
 *  menu) : ce que lit un outil de gestes ; un élément `inert` n'y figure plus. */
async function controlesAx(session, name) {
  const { nodes } = await session.send("Accessibility.getFullAXTree");
  return nodes.filter((n) => !n.ignored && ["button", "menuitem"].includes(n.role?.value) && n.name?.value === name).length;
}

async function main() {
  const captures = process.argv.includes("--captures");
  if (!existsSync(join(DIST, "index.html"))) {
    console.error(`${LABEL} : ÉCHEC — ${DIST}/index.html absent : lancer d'abord scripts/verifier.sh`);
    return 1;
  }
  const pw = await loadPlaywright();
  if (!pw) {
    console.error(`${LABEL} : outil absent — Playwright introuvable (PLAYWRIGHT_MODULE=…)`);
    return 2;
  }
  const server = await serve({ headers: { "Content-Security-Policy": coqueCsp() }, dist: DIST });
  const tmp = await mkdtemp(join(tmpdir(), "roomboard-ok61-"));
  let browser = null;
  try {
    try {
      browser = await pw.chromium.launch({ args: ["--no-sandbox", "--disable-lcd-text", "--force-color-profile=srgb"] });
    } catch (e) {
      console.error(`${LABEL} : outil absent — Chromium de Playwright : ${e instanceof Error ? e.message.split("\n")[0] : e}`);
      return 2;
    }
    const context = await browser.newContext({ viewport: { width: 1400, height: 1000 }, deviceScaleFactor: 2, hasTouch: true });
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
    const convert = async () => {
      const out = join(tmp, "conv.pdf");
      writeFileSync(out, await pdfDiapos(lib, solidPng(200, 150, [40, 120, 200])));
      return out;
    };
    const coque = await installerCoqueSimulee(context, page, { convert, originals: [], octets: [], dir: tmp });
    await foldOptions(page);
    await page.goto(`http://127.0.0.1:${server.address().port}/`);
    await page.waitForSelector("#stage");
    await frames(page);
    const session = await context.newCDPSession(page);
    await session.send("Accessibility.enable");
    const importer = page.getByRole("button", { name: "Importer", exact: true });
    const attendre = async (cond, ms, what) => {
      for (let i = 0; i < ms / 100; i++) {
        if (await cond()) return;
        await page.waitForTimeout(100);
      }
      throw new Echec(`attendu : ${what}`);
    };
    await attendre(async () => coque.messages.filter((m) => m.startsWith(K8_NOTICE)).length >= 2, 10000, "avis K8 du démarrage");

    // S1 : boîte d'import d'un .pptx.
    await openMenuOf(page, "file-import"); // le menu « Fichier » ouvert, comme au PC : son bouton « Importer » est dans l'arbre
    check((await controlesAx(session, "Importer")) === 1, "S1 : menu « Fichier » ouvert : une entrée « Importer » dans l'arbre d'accessibilité");
    const onglets = (await page.locator(TAB).count()) - 1 + (await gainDImport(page));
    await coque.deposer([join(FIX, "diapos.pptx")]);
    await page.waitForSelector(IMPORT_DIALOG, { state: "visible", timeout: 30000 });
    check((await page.locator(`${IMPORT_DIALOG} h2`).textContent()) === WORD_TITLE, `S1 : boîte « ${WORD_TITLE} » ouverte pour diapos.pptx`);
    await page.waitForTimeout(300);
    check((await importer.count()) === 1, "S1 : getByRole('button', { name: 'Importer', exact: true }) ne trouve qu'un seul bouton (Playwright ignore `inert` : ce compte est vrai aussi sans le correctif)");
    check((await controlesAx(session, "Importer")) === 1, "S1 : boîte ouverte : l'arbre d'accessibilité de Chromium ne porte qu'un seul contrôle « Importer » (bouton ou entrée de menu)");
    check((await importer.getAttribute("data-pdf-action")) === "import", "S1 : ce bouton est celui de la boîte");
    check(await page.evaluate((sel) => document.querySelector("#app")?.querySelector(sel)?.closest("[inert]") === null, IMPORT_DIALOG), "S1 : la boîte n'est pas elle-même inerte");
    check((await page.locator(`${TAB}:not([inert] *)`).count()) === 0, "S1 : les onglets sont sous un parent inerte");
    check(await page.locator('[data-menu-list]:not([hidden])').evaluateAll((l) => l.every((e) => e.closest("[inert]") !== null)), "S1 : le menu « Fichier », s'il est resté ouvert, est inerte");
    // Tab reste dans la boîte.
    for (let i = 0; i < 8; i++) {
      await page.keyboard.press("Tab");
      check(await page.evaluate((sel) => document.activeElement?.closest(sel) != null, IMPORT_DIALOG), `S1 : Tab ${i + 1} : le focus reste dans la boîte`);
    }
    if (captures) {
      mkdirSync(join(ROOT, "docs", "essais"), { recursive: true });
      await page.screenshot({ path: CAPTURE, scale: "device", animations: "disabled", caret: "hide" });
      console.log(`capture : ${CAPTURE}`);
    }
    await importer.click();
    await page.waitForSelector(IMPORT_DIALOG, { state: "detached", timeout: 30000 });
    await page.waitForFunction(([sel, n]) => document.querySelectorAll(sel).length === n, [TAB, onglets + 1], { timeout: 30000 });
    await attendreNouvelOnglet(page);
    await page.waitForFunction(() => Number(document.querySelector("#stage")?.getAttribute("data-elements")) > 0, null, { timeout: 30000 });
    const elements = Number(await page.getAttribute("#stage", "data-elements"));
    check(elements > 0, `S1 : « Importer » cliqué par son rôle : onglet ajouté, ${elements} éléments modifiables`);
    check((await page.locator("[inert]").count()) === 0, "S1 : boîte fermée : plus aucun élément inerte");

    // S2 : boîte « Fonds ».
    const tabsAvant = await controlesAx(session, "Fonds");
    check(tabsAvant === 1, "S2 : avant la boîte Fonds : un bouton « Fonds » dans l'arbre d'accessibilité");
    await page.tap(item("backgrounds"));
    await page.waitForSelector(FONDS_DIALOG, { state: "visible", timeout: 15000 });
    await page.waitForTimeout(300);
    check((await controlesAx(session, "Fonds")) === 0, "S2 : boîte Fonds ouverte : le bouton « Fonds » de la barre n'est plus dans l'arbre d'accessibilité");
    // `getByRole` de Playwright calcule son propre arbre et ignore `inert` : seul l'arbre de Chromium (CDP) prouve la sortie.
    check(await page.evaluate((sel) => document.querySelector(sel)?.closest("[inert]") === null, FONDS_DIALOG), "S2 : la boîte Fonds n'est pas inerte");
    for (let i = 0; i < 12; i++) {
      await page.keyboard.press("Tab");
      check(await page.evaluate((sel) => document.activeElement?.closest(sel) != null, FONDS_DIALOG), `S2 : Tab ${i + 1} : le focus reste dans la boîte`);
    }
    await page.keyboard.press("Escape");
    await page.waitForSelector(FONDS_DIALOG, { state: "detached", timeout: 15000 });
    check((await page.locator("[inert]").count()) === 0, "S2 : boîte fermée : plus aucun élément inerte");
    check((await page.evaluate(() => document.activeElement?.getAttribute("data-item"))) === "backgrounds", "S2 : focus rendu au bouton « Fonds »");

    check(coque.inconnues.length === 0, `aucune commande inconnue de la coque simulée${coque.inconnues.length > 0 ? ` : ${coque.inconnues.join(", ")}` : ""}`);
    check(errors.length === 0, `aucune erreur dans la page${errors.length > 0 ? ` : ${errors.join(" | ")}` : ""}`);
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
