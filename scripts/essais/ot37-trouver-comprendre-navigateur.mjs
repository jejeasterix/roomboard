#!/usr/bin/env node
// OT37 : trouver et comprendre (revue OS90 : C9, C13, C17, C18, § 6, et l'aimant). Application construite, Chromium sans tête.
// S1 profil « Simple », S2 aimant, S3 menu, S4 texte et symboles, S5 réglages, S6 tableau, S7 petits écrans, S8 un mot par chose et « Bloc de code ».
// `--dist <build>` : autre construction (celle de main échoue). `--captures <dossier>` : images. `--seul S2` : un scénario.
// Code : 0 réussi, 1 échec, 2 outil absent.
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { addCodeButton, clashes, Echec, frames, islandBoxes, item, loadPlaywright, openMenuOf, serve } from "./commun.mjs";
import { BIN, newPage } from "./gestes.mjs";

const option = (nom) => (process.argv.includes(nom) ? process.argv[process.argv.indexOf(nom) + 1] : undefined);
const captures = option("--captures");
const seul = option("--seul");
if (captures !== undefined) mkdirSync(captures, { recursive: true });
const pw = await loadPlaywright();
if (!pw) { console.error("Playwright absent (cache npx)"); process.exit(2); }
const dist = option("--dist");
const server = await serve(dist === undefined ? {} : { dist });
const base = `http://127.0.0.1:${server.address().port}`;
const tmp = mkdtempSync(join(tmpdir(), "roomboard-ot37-"));
const browser = await pw.chromium.launch({ args: ["--no-sandbox"] });
let failed = false;
const ok = (cond, msg) => { if (!cond) throw new Echec(`échec — ${msg}`); console.log(`ok — ${msg}`); };
const suite = [];
const scenario = (name, size, run) => suite.push({ name, size, run });
async function jouer({ name, size, run }) {
  const s = await newPage(browser, base, { size, fresh: true });
  s.photo = async (nom) => { if (captures !== undefined) await s.page.screenshot({ path: join(captures, `${nom}.png`) }); };
  try {
    await s.page.waitForTimeout(400); // îlots mesurés et posés
    await run(s);
    ok(s.errors.length === 0, `${name} : aucune erreur dans la page${s.errors.length ? ` (${s.errors.join(" | ")})` : ""}`);
  } catch (e) {
    failed = true;
    console.error(`${name} : ${e instanceof Echec ? e.message : e.message.split("\n").slice(0, 2).join(" ")}`);
    await s.photo(`echec-${name.replace(/[^\w]+/g, "-")}`);
  } finally {
    await s.ctx.close();
  }
}
const W = 1280, H = 800;
const clic = async (page, sel) => { await page.click(sel); await frames(page); await page.waitForTimeout(150); };
const trace = async (page, a, b) => { await page.mouse.move(...a); await page.mouse.down(); await page.mouse.move(...b, { steps: 8 }); await page.mouse.up(); await frames(page); };
const boite = (page, sel) => page.evaluate((s) => { const r = document.querySelector(s).getBoundingClientRect(); return { x: r.left, y: r.top, r: r.right, b: r.bottom, w: r.width, h: r.height }; }, sel);
const enfonces = (page, dans) => page.$$eval(`${dans} [aria-pressed="true"]`, (l) => l.map((b) => b.getAttribute("aria-label")));
const etat = async (page, nom) => {
  const d = page.waitForEvent("download");
  await page.keyboard.press("Control+s");
  const f = join(tmp, `${nom}.roomboard`);
  await (await d).saveAs(f);
  return JSON.parse(execFileSync("node", [BIN, "state", f], { encoding: "utf8" }));
};
const profilSimple = async (page) => {
  await clic(page, item("profiles"));
  await clic(page, '[data-profile="simple"]');
  await page.waitForTimeout(300);
};
/** Boutons visibles des barres (hors rangée du trait, onglets et panneau d'options). */
const boutons = (page) => page.$$eval("[data-toolbar] button", (l) => l.filter((b) => b.closest("[data-island-context], [data-menu-list]") === null && b.getBoundingClientRect().width > 0).map((b) => b.getAttribute("aria-label")));

for (const [w, h] of [[W, H], [1920, 1080], [820, 1180]]) {
  scenario(`S1 ${w} × ${h}`, { width: w, height: h }, async ({ page, photo }) => {
    await photo(`defaut-${w}x${h}`);
    await profilSimple(page);
    await photo(`simple-${w}x${h}`);
    const b = await boutons(page);
    ok(b.length === 9, `S1 ${w} × ${h} : neuf boutons (${b.join(", ")})`);
    const o = await boite(page, '[data-island="outils"]');
    ok(o.w < 100 && o.y >= 0 && o.b <= h, `S1 ${w} × ${h} : une seule colonne, entière (${Math.round(o.w)} × ${Math.round(o.h)} px)`);
    const croises = clashes(await islandBoxes(page));
    ok(croises.length === 0, `S1 ${w} × ${h} : aucune barre sur une autre${croises.length ? ` (${croises.join(", ")})` : ""}`);
    await clic(page, item("colors"));
    const c = await boite(page, "[data-island-context]");
    ok(c.x >= o.r - 1 && c.r <= w && c.y >= 0 && c.b <= h, `S1 ${w} × ${h} : « Couleurs » ouvre la rangée à côté, entière`);
    await clic(page, '[data-preset="rouge"]');
    await photo(`simple-couleurs-${w}x${h}`);
    ok((await enfonces(page, "[data-island-context]")).includes("Rouge") && (await page.locator("[data-highlighter], [data-row-width]").count()) === 4, `S1 ${w} × ${h} : rouge choisi ; épaisseurs et surligneur à un toucher`);
    await clic(page, item("colors"));
    ok((await page.locator("[data-row-colors]").count()) === 0, `S1 ${w} × ${h} : un second toucher referme`);
    await trace(page, [w / 2, h / 2], [w / 2 + 120, h / 2 + 60]);
    ok(/"#dc2626"/.test(JSON.stringify(await etat(page, `s1-${w}`))), `S1 ${w} × ${h} : le trait écrit en rouge est dans le fichier`);
    await clic(page, "[data-menu-toggle]");
    await photo(`simple-menu-${w}x${h}`);
    ok(await page.isVisible(item("file-save")) && await page.isVisible(item("profiles")), `S1 ${w} × ${h} : Enregistrer et Profil sont au menu`);
  });
}

scenario("S2", { width: W, height: H }, async ({ page, photo }) => {
  const pressed = (id) => page.getAttribute(item(id), "aria-pressed");
  const grille = async (nom) => { const s = await etat(page, nom); return s.pages[0].page.grid; };
  ok((await pressed("magnet")) === "false" && await page.isVisible(item("magnet")), "S2 : « Aimant » visible avec le Stylo, éteint");
  await clic(page, item("magnet"));
  ok((await pressed("magnet")) === "true" && (await pressed("grid-toggle")) === "false", "S2 : un toucher l'allume ; la grille reste cachée");
  await photo("aimant-allume-1280x800");
  let g = await grille("s2-a");
  ok(g !== null && g.visible === false && g.snap === true, "S2 : fichier : grille cachée, aimant allumé");
  await clic(page, item("rect"));
  ok((await page.locator("[data-magnet]").count()) === 0, "S2 : plus de second « Aimant » dans la rangée des formes");
  await trace(page, [403, 307], [597, 451]);
  const s = await etat(page, "s2-b");
  const forme = s.pages[0].elements.find((e) => e.kind === "shape");
  const pose = [...forme.transform.slice(4), forme.shape.w, forme.shape.h].map((v) => Math.round(v * 1000) / 1000);
  ok(pose.length === 4 && pose.every((v) => v % 40 === 0), `S2 : le rectangle est calé sur les carreaux de 40 cachés (${pose.join(", ")})`);
  await photo("aimant-rectangle-1280x800");
  await clic(page, item("grid-toggle"));
  ok((await pressed("grid-toggle")) === "true" && (await pressed("magnet")) === "true", "S2 : montrer la grille ne touche pas à l'aimant");
  await photo("aimant-grille-montree-1280x800");
  await clic(page, item("magnet"));
  ok((await pressed("grid-toggle")) === "true" && (await pressed("magnet")) === "false", "S2 : éteindre l'aimant laisse la grille montrée");
  await clic(page, item("grid-toggle"));
  g = await grille("s2-c");
  ok(g.visible === false && g.snap === false && (await pressed("grid-toggle")) === "false", "S2 : tout éteint : aucune grille visible");
});

scenario("S3", { width: W, height: H }, async ({ page, photo }) => {
  await clic(page, "[data-menu-toggle]");
  await photo("menu-1280x800");
  const m = await boite(page, "[data-menu-list]");
  const bouton = await boite(page, "[data-menu-toggle]");
  const defile = await page.$eval("[data-menu-list]", (e) => e.scrollHeight > e.clientHeight + 1);
  ok(m.y >= bouton.b && m.b <= H && !defile, `S3 : menu entier sous son bouton (${Math.round(m.h)} px, bas à ${Math.round(m.b)})`);
  const petites = await page.$$eval("[data-menu-list] button", (l) => l.filter((b) => b.getBoundingClientRect().height < 44).length);
  ok(petites === 0, "S3 : lignes de 44 px au moins");
  // Coque : deux lignes de plus (« Derniers fichiers », « Modifier dans l'application d'origine »).
  ok(m.b + 2 * 44 <= H, "S3 : la place reste pour les deux lignes de la coque");
  ok((await page.locator('[data-menu-list] [data-item="menu-profiles"], [data-menu-list] [data-item="profiles"]').count()) === 0, "S3 : « Profil » n'est plus au menu");
  await clic(page, item("export"));
  await photo("menu-exporter-1280x800");
  const lignes = await page.$$eval("[data-menu-list] button", (l) => l.map((b) => b.dataset.item));
  ok(lignes.join() === "export-back,export-pdf,export-pdf-pages,export-iwb,export-ubz", `S3 : « Exporter » : ${lignes.join(", ")}`);
  const d = page.waitForEvent("download");
  await page.click(item("export-ubz"));
  ok((await d).suggestedFilename().endsWith(".ubz"), "S3 : la copie .ubz part");
});

scenario("S4", { width: W, height: H }, async ({ page, photo }) => {
  await clic(page, item("text"));
  await photo("texte-avant-frappe-1280x800");
  const r = await boite(page, "[data-island-context]");
  ok(r.x >= 0 && r.r <= W && r.h < 70, `S4 : la rangée du texte tient sur une ligne (${Math.round(r.w)} × ${Math.round(r.h)} px)`);
  await clic(page, '[data-format-size="72"]');
  await clic(page, '[data-format-color="bleu"]');
  const deplie = page.locator("[data-options-toggle][aria-expanded=false]");
  if ((await deplie.count()) > 0) await deplie.click();
  ok((await page.locator('[data-option="strokeColor"], [data-option="font"], [data-option="fontSize"]').count()) === 0, "S4 : le panneau ne répète ni couleur, ni police, ni taille");
  await photo("texte-panneau-1280x800");
  await page.mouse.click(640, 330);
  await page.keyboard.type("Bonjour");
  await frames(page);
  const dit = await enfonces(page, "[data-island-context]");
  ok(dit.join() === "Taille 72,Bleu", `S4 : pendant la frappe, la rangée dit la vraie taille et la vraie couleur (${dit.join(", ")})`);
  ok(!(await page.isVisible("[data-math-symbols]")), "S4 : aucun symbole de maths pour « Bonjour »");
  await photo("texte-frappe-1280x800");
  await clic(page, "[data-format-symbols]");
  ok(await page.isVisible("[data-math-symbols]"), "S4 : « √ » les montre, la saisie reste ouverte");
  await page.click('[data-math-symbol="π"]');
  await photo("texte-symboles-1280x800");
  await page.keyboard.press("Escape");
  const s = JSON.stringify(await etat(page, "s4"));
  ok(s.includes("Bonjourπ") && s.includes("#1d4ed8") && /"size":72/.test(s), "S4 : le texte du fichier est bleu, en 72, avec π");
  await page.reload();
  await page.waitForSelector('#stage[data-ready="1"]', { timeout: 30000 });
  await clic(page, item("text"));
  ok((await page.getAttribute("[data-format-symbols]", "aria-pressed")) === "true", "S4 : le choix des symboles tient au redémarrage");
});

scenario("S5", { width: W, height: H }, async ({ page, photo }) => {
  await openMenuOf(page, "settings");
  await clic(page, item("settings"));
  await photo("reglages-1280x800");
  ok((await page.locator('[data-reglage="finger"]').textContent()) === "Le doigt : déplace la page", "S5 : « Le doigt : déplace la page »");
  await clic(page, '[data-reglage="finger"]');
  ok((await page.locator('[data-reglage="finger"]').textContent()) === "Le doigt : écrit", "S5 : un toucher : « Le doigt : écrit »");
  ok(!(await page.isVisible('[data-reglage="prediction"]')) && !(await page.isVisible("#webgl-diagnostic")), "S5 : aucun essai technique à l'ouverture");
  await clic(page, "[data-diagnostic]");
  await page.locator('[data-reglage="fullscreen"]').scrollIntoViewIfNeeded();
  ok(await page.isVisible('[data-reglage="fullscreen"]') && await page.isVisible('[data-section="releve-touchers"]'), "S5 : « Diagnostic » les montre");
  await photo("reglages-diagnostic-1280x800");
  await page.locator("[data-reglages-close]").scrollIntoViewIfNeeded();
  await clic(page, "[data-reglages-close]");
  ok((await page.locator("#reglages").count()) === 0, "S5 : « Fermer » ferme");
});

scenario("S6", { width: W, height: H }, async ({ page, photo }) => {
  await clic(page, item("table"));
  await photo("tableau-avant-1280x800");
  ok((await page.locator("[data-table-action], [data-format]").count()) === 0, "S6 : aucune commande avant un tableau");
  await page.mouse.click(500, 600);
  const bas = await boite(page, ".rb-table-picker");
  ok(bas.y >= 0 && bas.b <= H, `S6 : ouvert au bas de la page, le choix de taille reste entier (bas à ${Math.round(bas.b)})`);
  await page.keyboard.press("Escape");
  await page.mouse.click(500, 250);
  await page.fill('.rb-table-picker input[aria-label="Colonnes"]', "5");
  await page.fill('.rb-table-picker input[aria-label="Lignes"]', "4");
  ok((await page.textContent("[data-picker-label]")) === "5 × 4", "S6 : la taille affichée suit les nombres saisis");
  await photo("tableau-choix-1280x800");
  const p = await boite(page, ".rb-table-picker");
  ok(p.y >= 0 && p.b <= H, `S6 : le choix de taille est entier (${Math.round(p.w)} × ${Math.round(p.h)} px)`);
  await clic(page, ".rb-table-picker-create");
  await page.mouse.click(540, 290);
  await frames(page);
  await photo("tableau-pose-1280x800");
  ok((await page.locator("[data-table-action]").count()) === 10, "S6 : les commandes viennent avec le tableau");
});

scenario("S7 960 × 540", { width: 960, height: 540 }, async ({ page, photo }) => {
  await photo("zoom200-960x540");
  const y = await page.$$eval('[data-island="outils"] > [data-toolbar] > button', (l) => [...new Set(l.filter((b) => b.getBoundingClientRect().width > 0).map((b) => Math.round(b.getBoundingClientRect().top)))]);
  ok(y.length === 1, `S7 : barre d'outils sur une ligne (${y.length})`);
  const croises = clashes(await islandBoxes(page));
  ok(croises.length === 0, `S7 : aucune barre sur une autre${croises.length ? ` (${croises.join(", ")})` : ""}`);
});

scenario("S7 820 × 1180, éditeur ouvert", { width: 820, height: 1180 }, async ({ page, photo }) => {
  await clic(page, item("profiles"));
  await clic(page, '[data-profile-cmd="edit"]');
  await page.waitForTimeout(400);
  await photo("editeur-820x1180");
  const p = await boite(page, '[data-panel="profils"]');
  const sous = await page.$$eval("[data-island-context] button", (l, x) => l.filter((b) => b.getBoundingClientRect().right > x + 1).map((b) => b.getAttribute("aria-label")), p.x);
  const couverts = await page.evaluate(() => {
    const c = document.querySelector("[data-island-context]");
    if (c === null || getComputedStyle(c).visibility === "hidden") return [];
    const r = c.getBoundingClientRect();
    return [...document.querySelectorAll('[data-island="outils"] > [data-toolbar] > button')].filter((b) => { const x = b.getBoundingClientRect(); return x.width > 0 && x.left < r.right && x.right > r.left && x.top < r.bottom && x.bottom > r.top; }).map((b) => b.getAttribute("aria-label"));
  });
  ok(couverts.length === 0, `S7 : la rangée ne couvre aucun outil${couverts.length ? ` (${couverts.join(", ")})` : ""}`);
  await clic(page, '[data-panel="profils"] button[aria-label^="Fermer"]');
  await page.waitForTimeout(300);
  ok(await page.isVisible('[data-island-context] [data-row-width]'), "S7 : l'éditeur fermé, la rangée est là");
  ok(sous.length === 0, `S7 : aucun bouton de la rangée sous le panneau${sous.length ? ` (${sous.join(", ")})` : ""}`);
});

scenario("S8", { width: W, height: H }, async ({ page, photo }) => {
  await clic(page, item("class-tools"));
  const boite8 = await page.textContent("[data-class-tools]");
  ok(!boite8.includes("Bloc de code") && boite8.includes("Filmer le tableau"), "S8 : la boîte dit « Filmer le tableau » et ne montre plus « Bloc de code »");
  await photo("outils-de-classe-1280x800");
  await page.keyboard.press("Escape");
  await page.keyboard.press("?");
  await page.waitForSelector("[data-help-search]");
  await page.fill("[data-help-search]", "crayon");
  ok((await page.textContent('[data-shortcut-id="tool-pen"]')).includes("Stylo"), "S8 : l'Aide dit « Stylo », et « crayon » le trouve");
  await page.fill("[data-help-search]", "");
  const aide = await page.textContent(".rb-popover.rb-help");
  const vieux = ["Crayon", "crayon", "en vidéo", "Effacer le fond", "Largeur du contour", "Magnétisme"].filter((m) => aide.includes(m));
  ok(vieux.length === 0, `S8 : aucun ancien mot dans l'Aide${vieux.length ? ` (${vieux.join(", ")})` : ""}`);
  await page.keyboard.press("Escape");
  await addCodeButton(page);
  await clic(page, item("code-block"));
  ok(await page.isVisible("[data-code-sheet]"), "S8 : « Bloc de code », ajouté à la barre depuis le profil, ouvre l'éditeur");
});

try {
  for (const s of suite) if (seul === undefined || s.name.startsWith(seul)) await jouer(s);
} finally {
  await browser.close();
  server.close();
  rmSync(tmp, { recursive: true, force: true });
}
console.log(failed ? "OT37 : ÉCHEC" : "OT37 : OK");
process.exit(failed ? 1 : 0);
