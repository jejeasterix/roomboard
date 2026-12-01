#!/usr/bin/env node
// Essai OG99 au navigateur (cadrage og99-pdf-modifiable, S1 à S5, D26 à D31) : la boîte « Comment importer ce PDF ? » au
// dépôt et à « Importer », les deux modes, les formes séparées, le titre réécrit, la photo glissée, l'enregistrement et la
// réouverture, l'avis des polices, le PDF scanné, la page dense (tâches longues pendant l'extraction, sélection entière
// glissée en 20 pas). PDF fabriqués ici (fabriques/pdf.mjs, D27) ; application construite servie avec la CSP de la coque,
// Chromium headless, repli (`?fichiers=repli`), écran tactile (`hasTouch`). Code : 0 réussi, 1 échec, 2 outil absent.
// Options : --captures (captures 2x dans docs/design/captures/imports-pdf/), --rapport (mesures dans
// docs/essais/og99-pdf-modifiable.md), --corpus-og58 (diapos et polices d'OG58 par og58-corpus.py et LibreOffice : critère
// de fin, jamais par verifier.sh). Geste d'édition : outil Texte puis clic (D29).
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { loadavg, tmpdir } from "node:os";
import { join } from "node:path";
import { choosePdf, clickItem, toastsSince, waitToast, watchToasts, coqueCsp, DIST, dropFile, Echec, foldOptions, frames, gitSha, item, loadPlaywright, pageTo, pdfMeasures, ROOT, serve, solidPng, stageBox, stageMouse, TAB, VIEWPORT } from "./commun.mjs";
import { CODE_NON_CONCLUANT, NonConcluant, mesurerSousCharge } from "./mesure-charge.mjs";
import { DIAPOS, pdfDense, pdfDiapos, pdfPolices, pdfScan } from "./fabriques/pdf.mjs";

const LABEL = "OG99 PDF modifiable";

const web = createRequire(join(ROOT, "apps", "web", "package.json"));
const lib = web("pdf-lib");
const CLI = join(ROOT, "apps", "cli", "dist", "roomboard.mjs");
const CAPTURES = join(ROOT, "docs", "design", "captures", "imports-pdf");
const RAPPORT = join(ROOT, "docs", "essais", "og99-pdf-modifiable.md");
const DIALOG = '[data-panel="pdf-import"]';
const LABELS = ["Pouvoir modifier le texte et les images", "Garder la page telle quelle"];
const SCAN_MESSAGE = "Ce PDF est une image scannée. Il est importé tel quel : le bouton « Reconnaître le texte » peut lire son texte.";
const OFFER = '[data-panel="text-offer"]';
const OFFER_TITLE = "Ce document semble scanné. Reconnaître le texte ?";
const S = 1920 / DIAPOS.w;
const CM = 72 / 2.54;
const args = process.argv.slice(2);
const opts = { captures: args.includes("--captures"), rapport: args.includes("--rapport"), corpus: args.includes("--corpus-og58") };

async function scenario(page, url, { tmp, report }) {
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
  const check = (cond, msg) => {
    if (!cond) throw new Echec(msg);
    console.log(`ok — ${msg}`);
  };
  const attr = (name) => page.getAttribute("#stage", name);
  const waitAttr = (name, v) =>
    page.waitForFunction(([n, v]) => document.querySelector("#stage")?.getAttribute(n) === v, [name, v], { timeout: 60000 }).catch(async () => {
      throw new Echec(`${name} attendu « ${v} », lu « ${await attr(name)} »`);
    });
  const tabs = () => page.locator(TAB).count();
  const waitTabs = (n) =>
    page.waitForFunction((n) => document.querySelectorAll('[role="tab"][data-tab]').length === n, n, { timeout: 60000 }).catch(async () => {
      throw new Echec(`onglets attendus ${n}, lus ${await tabs()}`);
    });
  const shot = async (name) => {
    if (!opts.captures) return;
    mkdirSync(CAPTURES, { recursive: true });
    const path = join(CAPTURES, name);
    await frames(page);
    await page.screenshot({ path });
    console.log(`capture : ${path}`);
  };
  const mouse = stageMouse(page);
  const camera = async () => {
    const [zoom, tx, ty] = ((await attr("data-camera")) ?? "").split(",").map(Number);
    return { zoom, tx, ty };
  };
  const fit = async () => {
    await clickItem(page, "fit-page").catch(() => undefined);
    await frames(page);
  };
  const toStage = async (x, y) => {
    const c = await camera();
    return [x * c.zoom + c.tx, y * c.zoom + c.ty];
  };
  const download = async (press, name) => {
    const dl = page.waitForEvent("download");
    await press();
    const file = join(tmp, name);
    await (await dl).saveAs(file);
    return file;
  };
  /** Attend les `n` poses relevées (la pose des pages suit louverture de longlet, D26). */
  const waitPoses = (n) =>
    page.waitForFunction((n) => performance.getEntriesByType("measure").filter((m) => /^pdf-pose p\d+$/.test(m.name)).length >= n, n, { timeout: 60000 }).catch(() => {
      throw new Echec(`poses attendues ${n}`);
    });
  const state = (file) => {
    const r = spawnSync("node", [CLI, "state", file], { encoding: "utf8" });
    if (r.status !== 0) throw new Echec(`state ${file} : code ${r.status} ; ${r.stderr}`);
    return JSON.parse(r.stdout.split("\n")[0]);
  };
  const editorText = () => page.$eval("#texte-edition", (z) => ("value" in z ? z.value : z.textContent) ?? "");
  /** Outil Texte puis clic au point monde (x, y) ; « MODIFIE » écrit en fin de texte ; Échap. Rend le texte avant. */
  const rewrite = async (x, y) => {
    await page.click(item("text"));
    const [sx, sy] = await toStage(x, y);
    await mouse.click(sx, sy);
    await page.waitForSelector("#texte-edition", { state: "visible", timeout: 5000 });
    const before = await editorText();
    await page.keyboard.press("Control+End");
    await page.keyboard.type(" MODIFIE");
    await page.keyboard.press("Escape");
    await frames(page);
    await page.click(item("select"));
    return before;
  };
  /** Clic sur l'élément au point monde (x, y), puis glisser de 200 px en 20 pas : déplacement monde et durée. */
  const drag = async (x, y) => {
    await page.click(item("select"));
    const [sx, sy] = await toStage(x, y);
    await mouse.click(sx, sy);
    await frames(page);
    const b0 = ((await attr("data-bounds")) ?? "").split(",").map(Number);
    const c = await camera();
    const t0 = Date.now();
    await mouse.move(sx, sy);
    await mouse.down();
    await mouse.move(sx + 200, sy, { steps: 20 });
    await mouse.up();
    await frames(page);
    const ms = Date.now() - t0;
    const b1 = ((await attr("data-bounds")) ?? "").split(",").map(Number);
    return { moved: b1[0] - b0[0], expected: 200 / c.zoom, ms, selection: await attr("data-selection") };
  };

  await watchToasts(page);
  await page.addInitScript(() => {
    window.__longues = [];
    try {
      new PerformanceObserver((l) => {
        for (const e of l.getEntries()) window.__longues.push({ start: e.startTime, ms: e.duration });
      }).observe({ type: "longtask", buffered: true });
    } catch {
      // longtask absent : aucune tâche relevée, le contrôle S5 le dit
    }
  });
  await foldOptions(page);
  await page.goto(url);
  await page.waitForSelector("#stage");
  await frames(page);

  // ---- S1 : dépôt, boîte, choix 1 touché au doigt, formes séparées, titre réécrit, photo glissée, enregistré, rouvert ----
  const diapos = await pdfDiapos(lib, solidPng(200, 150, [40, 120, 200]));
  const n0 = await tabs();
  await dropFile(page, "#stage", "diapos.pdf", diapos, "application/pdf");
  await page.waitForSelector(DIALOG, { state: "visible", timeout: 30000 });
  check((await page.textContent(`${DIALOG} h2`)) === "Comment importer ce PDF ?", "S1 : la boîte « Comment importer ce PDF ? » s'ouvre au dépôt");
  check((await page.getAttribute(`${DIALOG} [data-choice="editable"]`, "aria-checked")) === "true", "S1 : « Pouvoir modifier le texte et les images » choisi à l'ouverture");
  const labels = await page.$$eval(`${DIALOG} .rb-radio-label`, (els) => els.map((e) => e.textContent));
  check(JSON.stringify(labels) === JSON.stringify(LABELS), `S1 : libellés mot pour mot (${labels.join(" | ")})`);
  const heights = await page.$$eval(`${DIALOG} button`, (els) => els.map((e) => Math.round(e.getBoundingClientRect().height)));
  check(heights.every((h) => h >= 48), `S1 : cibles de 48 px au moins (${heights.join(", ")})`);
  await shot("boite-clair.png");
  await page.keyboard.press("Tab");
  await shot("boite-focus-clavier.png");
  await page.keyboard.press("Shift+Tab");
  await page.tap(`${DIALOG} [data-pdf-action="import"]`);
  await page.waitForSelector(DIALOG, { state: "detached", timeout: 30000 });
  await waitTabs(n0 + 1);
  await waitAttr("data-page", "1/4");
  await waitPoses(4);
  const m1 = await pdfMeasures(page);
  check(m1.filter((m) => m.name.startsWith("pdf-extraction")).length === 4 && m1.filter((m) => m.name.startsWith("pdf-pose")).length === 4, `S1 : extraction et pose relevées pour les 4 pages (${m1.map((m) => `${m.name} ${m.ms}`).join(", ")})`);
  report.diapos = m1;
  await pageTo(page, 2);
  await fit();
  const els2 = Number(await attr("data-elements"));
  check(els2 >= 6, `S1 : page 2 : ${els2} éléments (titre, rectangle, ellipse, flèche, étoile, textes)`);
  await shot("diapos-modifiable.png");
  await page.click(item("select"));
  const { rect, ellipse, arrow, star, title, photo } = DIAPOS;
  for (const [nom, x, y] of [["rectangle", rect.x + 8, rect.top + 8], ["ellipse", ellipse.cx + ellipse.rx - 12, ellipse.cy], ["flèche", (arrow.x0 + arrow.x1) / 2, arrow.y], ["étoile", star.cx, star.cy + 12]]) {
    await page.keyboard.press("Escape");
    const [sx, sy] = await toStage(x * S, y * S);
    await mouse.click(sx, sy);
    await frames(page);
    check((await attr("data-selection")) === "1", `S1 : ${nom} sélectionnable seul (data-selection="1")`);
  }
  await page.keyboard.press("Escape");
  const before = await rewrite((title.x + 40) * S, (title.top + title.size / 2) * S);
  check(before.startsWith("Schéma du cycle"), `S1 : outil Texte puis clic : le titre s'ouvre (« ${before} »)`);
  await shot("texte-reecrit.png");
  await pageTo(page, 3);
  await fit();
  const g = await drag((photo.x + photo.w / 2) * S, (photo.top + photo.h / 2) * S);
  check(g.selection === "1" && Math.abs(g.moved - g.expected) < 2, `S1 : la photo suit le pointeur (${g.moved.toFixed(1)} pour ${g.expected.toFixed(1)} attendus, ${g.ms} ms en 20 pas)`);
  report.photo = g;
  const saved = await download(() => page.keyboard.press("Control+s"), "diapos.roomboard");
  const st = state(saved);
  const kinds = st.pages[1].elements.map((e) => (e.kind === "shape" ? (e.shape.polygon === true ? "polygone" : e.shape.shape) : e.kind));
  check(["text", "rect", "ellipse", "arrow", "polygone"].every((k) => kinds.includes(k)), `S1 : enregistré : page 2 ${kinds.join(", ")}`);
  check(st.pages[1].elements.some((e) => e.kind === "text" && String(e.text.content).includes("MODIFIE")), "S1 : enregistré : le titre garde « MODIFIE »");
  const n1 = await tabs();
  await dropFile(page, "#stage", "diapos.roomboard", await readFile(saved), "application/x-roomboard");
  await waitTabs(n1 + 1);
  await waitAttr("data-page", "1/4");
  const again = state(await download(() => page.keyboard.press("Control+s"), "diapos-rouvert.roomboard"));
  const img0 = st.pages[2].elements.find((e) => e.kind === "image");
  const img1 = again.pages[2].elements.find((e) => e.kind === "image");
  check(again.pages[1].elements.some((e) => e.kind === "text" && String(e.text.content).includes("MODIFIE")) && img1 !== undefined && Math.abs(img1.transform[4] - img0.transform[4]) < 0.5 && Math.abs(img0.transform[4] - (photo.x * S + g.moved)) < 2, "S1 : rouvert : le mot et la photo déplacée sont là");

  // ---- S3 : flèche bas, Entrée : « Garder la page telle quelle » ; Échap : aucun onglet ----
  const n3 = await tabs();
  await dropFile(page, "#stage", "diapos.pdf", diapos, "application/pdf");
  await page.waitForSelector(DIALOG, { state: "visible", timeout: 30000 });
  await page.keyboard.press("ArrowDown");
  check((await page.getAttribute(`${DIALOG} [data-choice="page"]`, "aria-checked")) === "true", "S3 : flèche bas : « Garder la page telle quelle » choisie");
  await page.keyboard.press("Enter");
  await waitTabs(n3 + 1);
  await waitAttr("data-page", "1/4");
  await waitAttr("data-fond", "pret");
  check((await attr("data-elements")) === "0", 'S3 : Entrée : la page en fond, aucun élément (data-elements="0")');
  await pageTo(page, 2);
  await waitAttr("data-fond", "pret");
  await fit();
  await shot("diapos-page.png");
  const n4 = await tabs();
  await dropFile(page, "#stage", "diapos.pdf", diapos, "application/pdf");
  await page.waitForSelector(DIALOG, { state: "visible", timeout: 30000 });
  await page.keyboard.press("Escape");
  await page.waitForSelector(DIALOG, { state: "detached", timeout: 30000 });
  await page.waitForTimeout(1000);
  check((await tabs()) === n4, "S3 : Échap : aucun onglet ne s'ouvre");

  // ---- S2 : « Importer » (boîte du système au clic), boîte du PDF au clavier seul ; polices gardées ou remplacées ----
  const polices = join(tmp, "polices.pdf");
  await writeFile(polices, await pdfPolices(lib));
  const n5 = await tabs();
  const d0 = dialogs.length;
  const b0 = (await toastsSince(page)).length;
  const chooser = page.waitForEvent("filechooser");
  await clickItem(page, "file-import");
  await (await chooser).setFiles(polices);
  await page.waitForSelector(DIALOG, { state: "visible", timeout: 30000 });
  await page.keyboard.press("Enter");
  await waitTabs(n5 + 1);
  const avis = (await waitToast(page, b0, "Police Calibri absente : remplacée par ")).join("\n");
  check(avis.includes("Police Calibri absente : remplacée par "), `S2 : avis des polices en bulle (${avis.replace(/\n/g, " | ")})`);
  check(dialogs.length === d0, "OH73 : aucune boîte du navigateur à la fin de l'import");
  report.avisPolices = avis;
  const spans = state(await download(() => page.keyboard.press("Control+s"), "polices.roomboard")).pages[0].elements.filter((e) => e.kind === "text").flatMap((e) => e.text.spans);
  check(spans.some((s) => s.attrs.bold === true) && spans.some((s) => s.attrs.italic === true), "S2 : gras et italique gardés");
  check(new Set(spans.map((s) => s.attrs.size)).size === 6, "S2 : six tailles gardées");
  check(["#1f4e79", "#2e7d32", "#c00000"].every((c) => spans.some((s) => s.attrs.color === c)), "S2 : couleurs gardées");
  report.polices = [...new Set(spans.map((s) => s.attrs.font ?? "(police par défaut)"))];

  // ---- S4 : PDF scanné, choix 1 gardé, avis, la page en fond ----
  const n6 = await tabs();
  const d1 = dialogs.length;
  const b1 = (await toastsSince(page)).length;
  await dropFile(page, "#stage", "scan.pdf", await pdfScan(lib, solidPng(300, 400, [200, 200, 190])), "application/pdf");
  await page.waitForSelector(DIALOG, { state: "visible", timeout: 30000 });
  await page.tap(`${DIALOG} [data-pdf-action="import"]`);
  await waitTabs(n6 + 1);
  await waitAttr("data-fond", "pret");
  // OI77 (D12) : la proposition remplace la bulle d'avis ; « Non » la ferme, rien n'est lu.
  await page.waitForSelector(OFFER, { state: "visible", timeout: 30000 });
  const offerText = await page.locator(OFFER).innerText();
  const offerButtons = await page.locator(`${OFFER} button`).allInnerTexts();
  check(offerText.includes(OFFER_TITLE) && offerButtons.join("|") === "Oui|Non|Ne plus demander" && dialogs.length === d1, `S4 : proposition « ${OFFER_TITLE} » (${offerButtons.join(" | ")}), aucune boîte du navigateur`);
  const elementsAvant = await page.locator("#stage").getAttribute("data-elements");
  const scan = await toastsSince(page, b1);
  check(!scan.some((b) => b.includes(SCAN_MESSAGE)), `S4 : la proposition remplace l'avis en bulle (${scan.join(" | ")})`);
  await page.tap(`${OFFER} [data-offer-action="no"]`);
  await page.waitForSelector(OFFER, { state: "detached", timeout: 30000 });
  check((await page.locator("#stage").getAttribute("data-elements")) === elementsAvant && (await page.locator(OFFER).count()) === 0, "S4 : « Non » touché : proposition fermée, rien n'est lu");
  await waitAttr("data-fond", "pret");
  report.avisScan = { proposition: offerText, boutons: offerButtons };
  // « Ne plus demander » coupe le réglage (le réglage est lu au démarrage : on le coupe par la boîte) ; la bulle d'avis revient.
  const importerScan = async (nom) => {
    const nT = await tabs();
    const b = (await toastsSince(page)).length;
    await dropFile(page, "#stage", nom, await pdfScan(lib, solidPng(300, 400, [200, 200, 190])), "application/pdf");
    await page.waitForSelector(DIALOG, { state: "visible", timeout: 30000 });
    await page.tap(`${DIALOG} [data-pdf-action="import"]`);
    await waitTabs(nT + 1);
    await waitAttr("data-fond", "pret");
    return b;
  };
  await importerScan("scan2.pdf");
  await page.waitForSelector(OFFER, { state: "visible", timeout: 30000 });
  await page.tap(`${OFFER} [data-offer-action="never"]`);
  await page.waitForSelector(OFFER, { state: "detached", timeout: 30000 });
  const b1b = await importerScan("scan3.pdf");
  const bulle = await waitToast(page, b1b, SCAN_MESSAGE);
  check(bulle.some((b) => b.includes(SCAN_MESSAGE)) && (await page.locator(OFFER).count()) === 0, `S4 : réglage coupé : avis en bulle (${bulle.join(" | ")}), aucune proposition`);
  check((await page.evaluate(() => localStorage.getItem("roomboard.texte.proposer"))) === "non", "S4 : « Ne plus demander » : réglage coupé gardé");

  // ---- S5 : page dense : aucune tâche longue de plus de 200 ms pendant l'extraction ; sélection entière en 20 pas ----
  // La mesure (import de la page dense, tâches longues pendant l'extraction) est rejouée une fois si la charge était haute (mesure-charge.mjs) :
  // elle rouvre le fichier dans un nouvel onglet, comme la première.
  const mesurerS5 = async () => {
    await page.evaluate(() => {
      window.__longues = [];
      performance.clearMeasures();
    });
    const n7 = await tabs();
    await dropFile(page, "#stage", "dense.pdf", await pdfDense(lib), "application/pdf");
    await page.waitForSelector(DIALOG, { state: "visible", timeout: 30000 });
    const a0 = await page.evaluate(() => performance.now());
    await page.tap(`${DIALOG} [data-pdf-action="import"]`);
    await waitTabs(n7 + 1);
    await waitPoses(1);
    report.dense = await pdfMeasures(page);
    const poseStart = await page.evaluate(() => performance.getEntriesByName("pdf-pose p1")[0]?.startTime ?? null);
    const longues = await page.evaluate(() => window.__longues);
    const pendant = longues.filter((l) => l.start >= a0 && (poseStart === null || l.start < poseStart) && l.ms > 200);
    return { longues, pendant };
  };
  const s5 = await mesurerSousCharge({ mesurer: mesurerS5, juger: (m) => m.pendant.length === 0 });
  const { longues, pendant } = s5.mesure;
  check(s5.ok, `S5 : aucune tâche longue de plus de 200 ms pendant l'extraction (${longues.length} tâches longues relevées en tout${s5.rejouee ? `, mesure rejouée une fois, charge ${s5.charge}` : ""})`);
  report.longues = { pendantExtraction: pendant.length, total: longues.length, plusLongueMs: Math.round(Math.max(0, ...longues.map((l) => l.ms))) };
  await fit();
  await shot("dense-modifiable.png");
  await page.click(item("select"));
  await mouse.move(600, 450);
  await page.keyboard.down("Control");
  await mouse.wheel(0, 400);
  await page.keyboard.up("Control"); // la page dense dépasse la hauteur de la scène : on recule pour la voir en entier
  await frames(page);
  await page.waitForTimeout(500);
  let c5 = await camera();
  // OI61 D14 bis : l'îlot d'outils peut descendre d'une voie ; la page ajustée se pose alors plus bas et, à 0,4, son bas
  // dépassait la scène (146 éléments pris au lieu de 150). Avant : recul jusqu'à 0,4. Après : recul jusqu'à 0,4 et
  // jusqu'à voir la page en entier (son intention), six crans au plus.
  const pageBottom = (c) => c.ty + 1920 * (792 / 612) * c.zoom;
  const sceneH = (await stageBox(page, 300)).height;
  for (let i = 0; i < 6 && (c5.zoom > 0.4 || pageBottom(c5) > sceneH - 12); i++) {
    await page.keyboard.down("Control");
    await mouse.wheel(0, 400);
    await page.keyboard.up("Control");
    await page.waitForTimeout(500);
    c5 = await camera();
  }
  const bb = await stageBox(page, 300);
  const pageH = 1920 * (792 / 612);
  await mouse.move(Math.max(2, c5.tx - 15), Math.max(2, c5.ty - 15));
  await mouse.down();
  await mouse.move(Math.min(bb.width - 2, c5.tx + 1920 * c5.zoom + 10), Math.min(bb.height - 2, c5.ty + pageH * c5.zoom + 10), { steps: 10 });
  await mouse.up();
  await frames(page);
  const sel = Number(await attr("data-selection"));
  check(sel >= 150, `S5 : page dense sélectionnée en entier (${sel} éléments)`);
  const [gx, gy] = await toStage(42.5 * (1920 / 612), (792 - 752.5) * (1920 / 612)); // premier carré bleu, en haut à gauche
  const t0 = Date.now();
  await mouse.move(gx, gy);
  await mouse.down();
  await mouse.move(gx + 100, gy - 60, { steps: 20 });
  await mouse.up();
  await frames(page);
  const ms = Date.now() - t0;
  report.glisser = { elements: sel, ms, msParPas: Math.round((ms / 20) * 10) / 10 };
  check(true, `S5 : sélection entière glissée en 20 pas : ${ms} ms (${report.glisser.msParPas} ms par pas)`);

  if (opts.corpus) await corpus(page, { tmp, report, check, dialogs, tabs, waitTabs, waitAttr, attr, fit, rewrite, drag });
  check(errors.length === 0, `aucune erreur dans la page${errors.length > 0 ? ` : ${errors.join(" | ")}` : ""}`);
}

/** Critère de fin (D27, DA6) : diapos.fodp et polices.fodt d'OG58 (og58-corpus.py), convertis par LibreOffice, importés
 *  en mode modifiable ; un texte réécrit dans chacun, la photo de diapos glissée. */
async function corpus(page, { tmp, report, check, tabs, waitTabs, attr, fit, rewrite, drag }) {
  const png = join(tmp, "photo.png");
  await writeFile(png, solidPng(400, 300, [40, 120, 200]));
  const py = spawnSync("python3", ["-I", join(ROOT, "scripts", "essais", "fabriques", "og58-corpus.py"), tmp, png], { encoding: "utf8" });
  if (py.status !== 0) throw new Echec(`og58-corpus.py : code ${py.status} ; ${py.stderr}`);
  const lo = spawnSync("nice", ["-n", "19", "soffice", `-env:UserInstallation=file://${join(tmp, "lo")}`, "--headless", "--convert-to", "pdf", "--outdir", tmp, join(tmp, "diapos.fodp"), join(tmp, "polices.fodt")], { encoding: "utf8", timeout: 1_200_000 });
  if (lo.status !== 0 || !existsSync(join(tmp, "diapos.pdf")) || !existsSync(join(tmp, "polices.pdf"))) throw new Echec(`LibreOffice : code ${lo.status} ; ${lo.stderr}`);
  const out = {};
  for (const name of ["diapos.pdf", "polices.pdf"]) {
    const n = await tabs();
    const t0 = Date.now();
    await dropFile(page, "#stage", name, await readFile(join(tmp, name)), "application/pdf");
    await choosePdf(page, "editable");
    await waitTabs(n + 1);
    await fit();
    const els = Number(await attr("data-elements"));
    // Titre de la diapositive 1 (tb 1,5 cm × 1 cm, 40 pt) ; première ligne de polices.fodt (marges de 2 cm).
    const [x, y] = name === "diapos.pdf" ? [(1.5 * CM + 40) * S, (1 * CM + 24) * S] : [(2 * CM + 40) * (1920 / 595.3), (2 * CM + 10) * (1920 / 595.3)];
    const before = await rewrite(x, y);
    out[name] = { ms: Date.now() - t0, elementsPage1: els, texteAvant: before.slice(0, 60) };
    check(els > 0 && before.length > 0, `corpus OG58 : ${name} modifiable (${els} éléments en page 1), texte réécrit (« ${before.slice(0, 40)} »)`);
    if (name === "diapos.pdf") {
      await pageTo(page, 3);
      await fit();
      const g = await drag((1.5 * CM + 6 * CM) * S, (3.5 * CM + 4.5 * CM) * S);
      out[name].photo = g;
      check(g.selection === "1" && Math.abs(g.moved - g.expected) < 2, `corpus OG58 : photo de diapos glissée (${g.moved.toFixed(1)} pour ${g.expected.toFixed(1)})`);
    }
  }
  report.corpus = out;
}

function sizeOf(pattern) {
  const dir = join(DIST, "assets");
  if (!existsSync(dir)) return null;
  return readdirSync(dir).filter((f) => pattern.test(f)).reduce((n, f) => n + statSync(join(dir, f)).size, 0);
}

function writeReport(r) {
  const rows = (ms) => (ms ?? []).map((m) => `| ${m.name} | ${m.ms} |`).join("\n");
  const corpusText = r.corpus === undefined ? "Non joué dans ce relevé (option `--corpus-og58`)." : Object.entries(r.corpus).map(([k, v]) => `- ${k} : ${v.elementsPage1} éléments en page 1, ${v.ms} ms du dépôt au texte réécrit${v.photo ? ` ; photo glissée de ${v.photo.moved.toFixed(1)} (attendu ${v.photo.expected.toFixed(1)}), ${v.photo.ms} ms en 20 pas` : ""}`).join("\n");
  const md = `# OG99 — PDF modifiable : mesures

Relevé par \`node scripts/essais/og99-pdf-modifiable-navigateur.mjs --rapport\` (sha ${r.sha}, ${r.date}), Chromium headless sur la VM, charge sur 5 min ${r.charge}. Temps en millisecondes ; extraction : Worker, pose : page. Aucun chiffre n'est montré dans l'application (D26).

## diapos.pdf (4 pages, fabriqué)

| mesure | ms |
|---|---|
${rows(r.diapos)}

Photo de la page 3 glissée de 200 px en 20 pas : ${r.photo?.ms} ms (déplacement ${r.photo?.moved.toFixed(1)}, attendu ${r.photo?.expected.toFixed(1)}).

## dense.pdf (1 page, 200 éléments, fabriqué)

| mesure | ms |
|---|---|
${rows(r.dense)}

- Tâches longues de plus de 200 ms pendant l'extraction : ${r.longues?.pendantExtraction} (seuil H2-13) ; tâches longues relevées en tout : ${r.longues?.total}, la plus longue ${r.longues?.plusLongueMs} ms.
- Sélection entière (${r.glisser?.elements} éléments) glissée en 20 pas : ${r.glisser?.ms} ms, soit ${r.glisser?.msParPas} ms par pas (sans seuil, H2-13).
- tracemonkey p. 1 : non mesuré (fichier hors dépôt, D26 ; page dense fabriquée à la place, H2-12).

## Avis

- Polices (polices.pdf) : ${String(r.avisPolices ?? "").replace(/\n/g, " ⏎ ")}
- Polices posées : ${(r.polices ?? []).join(", ")}
- Scan (scan.pdf) : ${(r.avisScan ?? []).join(" ⏎ ")}

Les avis sont des bulles de l'app (OH73), relevées à leur apparition : leur texte est recopié ici.

## Tailles

- Worker d'extraction et pdf.js qu'il embarque (\`assets/pdf-objects-worker*\`) : ${r.worker ?? "dist absente"} o.
- Module Wasm principal : ${r.wasm ?? "dist absente"} o (avant OG99 : 1 451 919 o ; plafond 1 572 864 o).
- Module formats : ${r.formats ?? "dist absente"} o (avant OG99 : 2 795 715 o ; plafond 3 145 728 o).

## Corpus d'OG58 (LibreOffice)

${corpusText}
`;
  writeFileSync(RAPPORT, md);
  console.log(`rapport : ${RAPPORT}`);
}

async function main() {
  const sha = gitSha();
  console.log(`sha ${sha}`);
  if (!existsSync(join(DIST, "index.html"))) {
    console.error(`${LABEL} : ÉCHEC — apps/web/dist absent : lancer d'abord scripts/verifier.sh (Wasm et application)`);
    return 1;
  }
  if (!existsSync(CLI)) {
    console.error(`${LABEL} : ÉCHEC — apps/cli/dist absent : lancer d'abord scripts/verifier.sh (CLI construite)`);
    return 1;
  }
  const pw = await loadPlaywright();
  if (!pw) {
    console.error(`${LABEL} : outil absent — Playwright introuvable (npx -y playwright@1.65.1 --version, ou PLAYWRIGHT_MODULE=…)`);
    return 2;
  }
  const server = await serve({ headers: { "Content-Security-Policy": coqueCsp() } });
  const port = server.address().port;
  const tmp = await mkdtemp(join(tmpdir(), "roomboard-og99-"));
  const report = { sha, date: new Date().toISOString().slice(0, 10), charge: loadavg()[1].toFixed(1) };
  let browser = null;
  try {
    try {
      browser = await pw.chromium.launch({ args: ["--no-sandbox"] });
    } catch (e) {
      console.error(`${LABEL} : outil absent — Chromium de Playwright : ${e instanceof Error ? e.message.split("\n")[0] : e}`);
      return 2;
    }
    const context = await browser.newContext({ viewport: VIEWPORT, deviceScaleFactor: opts.captures ? 2 : 1, hasTouch: true, acceptDownloads: true });
    const external = [];
    await context.route("**/*", (route) => {
      const u = new URL(route.request().url());
      if (u.hostname === "127.0.0.1") return route.continue();
      external.push(u.href);
      return route.abort();
    });
    const page = await context.newPage();
    // pas de page.clock.setFixedTime : il vide la chronologie de performance (mesures D26 perdues)
    await scenario(page, `http://127.0.0.1:${port}/?fichiers=repli`, { tmp, report });
    if (external.length > 0) throw new Echec(`requêtes hors de 127.0.0.1 : ${external.join(", ")}`);
    report.worker = sizeOf(/^pdf-objects-worker.*\.js$/);
    report.wasm = sizeOf(/^roomboard_wasm_bg.*\.wasm$/);
    report.formats = sizeOf(/^roomboard_formats_wasm_bg.*\.wasm$/);
    if (opts.rapport) writeReport(report);
    console.log(`mesures ${JSON.stringify({ diapos: report.diapos, dense: report.dense, longues: report.longues, glisser: report.glisser })}`);
    console.log(`${LABEL} : OK`);
    return 0;
  } catch (e) {
    if (e instanceof NonConcluant) {
      console.error(`${LABEL} : ${e.message}`);
      return CODE_NON_CONCLUANT;
    }
    console.error(`${LABEL} : ÉCHEC — ${e instanceof Echec ? e.message : e instanceof Error ? e.stack : e}`);
    return 1;
  } finally {
    await browser?.close();
    server.close();
    await rm(tmp, { recursive: true, force: true });
  }
}

process.exitCode = await main();
