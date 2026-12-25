#!/usr/bin/env node
// Essai OG72 « Créateur de grille, lot 3 : le Créateur pour l'école » (G6 à G10) au navigateur, au doigt (événements
// tactiles du protocole) et au clavier, sur l'application construite (apps/web/dist) servie en local avec la CSP de la
// coque, Chromium headless, mode repli, heure figée. Aucune requête hors de 127.0.0.1. Lancé par scripts/verifier.sh --e2e.
// Usage : node scripts/essais/grille-ecole-navigateur.mjs [--captures]
//   --captures : captures 2x dans docs/design/captures/grille-ecole/ (desktop 1280 × 900 et iPad 820 × 1180).
// Code de sortie : 0 réussi, 1 échec, 2 outil absent.
import { mkdirSync, existsSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import { attendreNouvelOnglet, gainDImport, choosePdf, clickItem, coqueCsp, DIST, dropFile, Echec, frames, gitSha, inkIn, item, loadPlaywright, pageTo, ROOT, serve, stageBox } from "./commun.mjs";

const LABEL = "grille école (OG72)";
const FIXED = new Date("2026-11-28T08:00:00.000Z");
const PANEL = "#grille";
const field = (k) => `${PANEL} [data-grille="${k}"]`;
const tile = (id) => `${field("gallery")} [data-choice="${id}"]`;
const OUT = join(ROOT, "docs", "design", "captures", "grille-ecole");
const DESKTOP = { width: 1280, height: 900 };
const IPAD = { width: 820, height: 1180 };
const web = createRequire(join(ROOT, "apps", "web", "package.json"));
const { PDFDocument } = web("pdf-lib");
const captures = process.argv.slice(2).includes("--captures");

async function open(browser, base, size, scale) {
  const context = await browser.newContext({ viewport: size, deviceScaleFactor: scale, hasTouch: true });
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
  return { context, page, cdp, errors, external };
}

const settle = async (page) => {
  await frames(page);
  await frames(page);
};
const version = async (page) => Number(await page.getAttribute("#stage", "data-version"));
const look = (page) => page.getAttribute("#stage", "data-look");
const box = async (page, sel) => {
  const b = await page.locator(sel).first().boundingBox();
  if (!b) throw new Echec(`absent : ${sel}`);
  return b;
};
/** Toucher, ou appui tenu `holdMs`, par les événements tactiles du protocole (pointerType « touch »). */
async function touch(page, cdp, sel, holdMs = 0) {
  // Le panneau défile (réglages fins dépliés) : la cible est d'abord amenée à l'écran, comme le ferait le doigt.
  // `scrollIntoView` respecte `scroll-padding` (la barre d'Appliquer, collée en bas, ne couvre pas la cible).
  await page.locator(sel).first().evaluate((e) => e.scrollIntoView({ block: "center" }));
  const b = await box(page, sel);
  const pt = [{ x: b.x + b.width / 2, y: b.y + b.height / 2, id: 1 }];
  await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: pt });
  if (holdMs > 0) await page.waitForTimeout(holdMs);
  await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  await settle(page);
}
async function shot(page, name, clip) {
  mkdirSync(OUT, { recursive: true });
  const path = join(OUT, name);
  await page.screenshot({ path, ...(clip ? { clip } : {}) });
  console.log(`capture : ${path}`);
}
const checker = (cond, msg) => {
  if (!cond) throw new Echec(msg);
  console.log(`ok — ${msg}`);
};
/** Créateur ouvert par l'appui long sur le bouton Grille (G4), au doigt. */
async function openByTouch(page, cdp) {
  await touch(page, cdp, item("grid-toggle"), 800);
  await page.waitForSelector(PANEL, { state: "visible", timeout: 15000 });
  await settle(page);
}
const openFine = async (page, cdp) => {
  if ((await page.getAttribute(field("fine"), "aria-expanded")) !== "true") await touch(page, cdp, field("fine"));
  await page.waitForSelector(field("kind"), { state: "visible", timeout: 15000 });
};
const checked = (page, k) => page.getAttribute(`${field(k)} [aria-checked="true"]`, "data-choice");

async function desktop(browser, base) {
  const check = checker;
  const { context, page, cdp, errors, external } = await open(browser, base, DESKTOP, captures ? 2 : 1);
  const stage = await stageBox(page);
  const zone = [stage.width * 0.55, stage.height * 0.55, stage.width * 0.8, stage.height * 0.85];
  const painted = () => inkIn(page, zone, { max: 750 });
  const v0 = await version(page);

  // G6 — galerie : neuf vignettes de 88 px (OG73 : Repère en dernier), trois rangées ; « Réglages fins » replié.
  await openByTouch(page, cdp);
  const ids = await page.$$eval(`${field("gallery")} [role="radio"]`, (els) => els.map((e) => e.getAttribute("data-choice")));
  check(ids.join(",") === "petits-carreaux,grands-carreaux,seyes,pointe,isometrique,millimetre,portee,lignes-cp,repere,geoplan", `G6 : dix modèles, Géoplan d'OH47 compris (${ids.join(", ")})`);
  const arts = await page.$$eval(`${field("gallery")} svg.rb-grid-art`, (els) => els.map((e) => { const r = e.getBoundingClientRect(); return [r.x, r.y, r.width, r.height]; }));
  check(arts.every(([, , w, h]) => w === 88 && h === 88), "G6 : vignettes de 88 × 88 px");
  check(arts[0][1] === arts[3][1] && arts[4][1] > arts[0][1] + 88 && arts[4][1] === arts[7][1] && arts[8][1] > arts[4][1] + 88 && arts[8][0] === arts[0][0], "G6 : trois rangées (quatre, quatre, une)");
  check((await page.getAttribute(field("fine"), "aria-expanded")) === "false" && (await page.locator(field("kind")).count()) === 0, "G6 : « Réglages fins » replié");
  const fb = await box(page, field("fine"));
  check(fb.height >= 48, `G6 : « Réglages fins » haut de ${fb.height} px (≥ 48)`);
  check(await page.evaluate(() => document.activeElement?.closest('[data-grille="gallery"]') !== null), "G6 : focus dans la galerie à l'ouverture");
  if (captures) await shot(page, "apres-galerie-desktop.png");

  // G6 — toucher = aperçu, rien d'écrit.
  await touch(page, cdp, tile("seyes"));
  check((await painted()) > 0 && (await version(page)) === v0, "G6 : toucher Seyès : aperçu, rien d'écrit");
  check((await page.getAttribute(tile("seyes"), "aria-checked")) === "true", "G6 : Seyès choisi");
  // G6 — au clavier : flèche bas = rangée suivante, flèche droite = voisin, Entrée applique.
  await page.focus(tile("seyes"));
  await page.keyboard.press("ArrowDown");
  await settle(page);
  check((await checked(page, "gallery")) === "portee", "G6 : flèche bas depuis Seyès : Portée");
  await page.keyboard.press("ArrowRight");
  await settle(page);
  check((await checked(page, "gallery")) === "lignes-cp", "G6 : flèche droite : Lignes d'écriture CP");
  await page.keyboard.press("ArrowLeft");
  await page.keyboard.press("ArrowUp");
  await page.keyboard.press("ArrowLeft");
  await settle(page);
  check((await checked(page, "gallery")) === "grands-carreaux", "G6 : gauche, haut, gauche : Grands carreaux 1 cm");
  await page.keyboard.press("Enter");
  await settle(page);
  check((await page.locator(PANEL).count()) === 0 && (await version(page)) === v0 + 1 && (await look(page))?.includes("|squares|"), "G6 : Entrée applique Grands carreaux (une étape)");

  // G7 — page sans fond A4 : pas en cases ; − et + de 48 px ; flèches dans le champ, Maj = 5 ; verrou carré.
  await openByTouch(page, cdp);
  check((await checked(page, "gallery")) === "grands-carreaux", "G6 : rouvert, la galerie dit Grands carreaux");
  await openFine(page, cdp);
  const row = (await page.textContent(field("spacing-row"))) ?? "";
  check(row.includes("Cases en largeur") && row.includes("cases"), "G7 : page 1920 sans fond A4 : pas en cases sur la largeur");
  const cases = Number(await page.inputValue(field("spacing")));
  check(Math.abs(cases - 29.7) < 0.01, `G7 : 1 cm sur 297 mm de largeur : ${cases} cases`);
  for (const k of ["spacing-minus", "spacing-plus"]) {
    const b = await box(page, field(k));
    check(b.width >= 48 && b.height >= 48, `G7 : bouton ${k} de ${b.width} × ${b.height} px (≥ 48)`);
  }
  await touch(page, cdp, field("spacing-plus"));
  check(Number(await page.inputValue(field("spacing"))) === 30, "G7 : + au doigt : 30 cases");
  await touch(page, cdp, field("spacing-minus"));
  await touch(page, cdp, field("spacing-minus"));
  check(Number(await page.inputValue(field("spacing"))) === 28, "G7 : − deux fois : 28 cases");
  await page.focus(field("spacing"));
  await page.keyboard.press("Shift+ArrowUp");
  check(Number(await page.inputValue(field("spacing"))) === 30, "G7 : Maj+flèche haut : 30 (de 5 en 5)");
  await page.keyboard.press("ArrowDown");
  check(Number(await page.inputValue(field("spacing"))) === 29, "G7 : flèche bas : 29");
  check((await page.getAttribute(field("square"), "aria-checked")) === "true" && (await page.locator(field("spacing-y")).count()) === 0, "G7 : verrou carré fermé, un seul pas");
  await touch(page, cdp, field("square"));
  check((await page.locator(field("spacing-y")).count()) === 1, "G7 : verrou ouvert au doigt : champ « Cases en hauteur »");
  const y0 = Number(await page.inputValue(field("spacing-y")));
  await touch(page, cdp, field("spacing-y-plus"));
  const y1 = Number(await page.inputValue(field("spacing-y")));
  const x1 = Number(await page.inputValue(field("spacing")));
  check(y1 === Math.floor(y0) + 1 && x1 === 29, `G7 : + sur Y ne touche pas X (D8) : Y ${y0} → ${y1}, X ${x1}`);
  await page.focus(field("square"));
  await page.keyboard.press(" ");
  await settle(page);
  check((await page.locator(field("spacing-y")).count()) === 0, "G7 : Espace ferme le verrou : Y reprend X");
  if (captures) await shot(page, "apres-pas-cases-desktop.png");

  // G8 — sous-division : pastilles aucune, 2, 5, 10 ; niveau fin aimanté ; Seyès grisé.
  const subs = await page.$$eval(`${field("sub")} [role="radio"]`, (els) => els.map((e) => e.getAttribute("data-choice")));
  check(subs.join(",") === "1,2,5,10", "G8 : pastilles aucune, 2, 5, 10");
  const before = await painted();
  await touch(page, cdp, `${field("sub")} [data-choice="2"]`);
  const after = await painted();
  check(after > before && (await checked(page, "sub")) === "2", `G8 : sous-division 2 au doigt : plus de traits (${before} → ${after} pixels)`);
  await page.focus(`${field("sub")} [data-choice="2"]`);
  await page.keyboard.press("ArrowRight");
  await settle(page);
  check((await checked(page, "sub")) === "5", "G8 : flèche droite : 5");
  if (captures) await shot(page, "apres-sous-division-desktop.png");
  await touch(page, cdp, `${field("kind")} [data-choice="seyes"]`);
  check(await page.$eval(field("sub"), (f) => f.disabled), "G8 : Seyès : sous-division grisée");
  await touch(page, cdp, tile("millimetre"));
  check((await checked(page, "sub")) === "10" && (await checked(page, "kind")) === "squares", "G6, G8 : Millimétré = carreaux 1 cm, sous-division 10");

  // G9 — « Afficher la grille » coupé : rien de peint, l'aimant reste ; « Grille par-dessus les dessins et les images ».
  await touch(page, cdp, tile("grands-carreaux"));
  check((await page.getAttribute(field("snap"), "aria-checked")) === "false", "OT70 : un modèle choisi n'allume pas l'aimant");
  await touch(page, cdp, field("snap"));
  for (const k of ["above", "visible"]) {
    const b = await box(page, field(k));
    check(b.height >= 48, `G9 : interrupteur ${k} haut de ${b.height} px (≥ 48)`);
  }
  await touch(page, cdp, field("above"));
  check((await page.getAttribute(field("above"), "aria-checked")) === "true", "G9 : « Grille par-dessus les dessins et les images » au doigt");
  await page.focus(field("above"));
  await page.keyboard.press(" ");
  await settle(page);
  check((await page.getAttribute(field("above"), "aria-checked")) === "false", "G9 : Espace le recoupe");
  await touch(page, cdp, field("visible"));
  check((await painted()) === 0, "G9 : « Afficher la grille » coupé : rien de peint");
  check((await page.locator(field("hidden-snap")).count()) === 1 && (await page.getAttribute(field("snap"), "aria-checked")) === "true", "G9 : grille cachée, aimant gardé (indice affiché)");
  const v2 = await version(page);
  await touch(page, cdp, field("apply"));
  check((await version(page)) === v2 + 1 && (await painted()) === 0, "G9 : appliquée cachée (une étape)");
  // Un rectangle tracé hors nœud, à droite du panneau d'options, tombe sur les nœuds de la grille cachée (pas de 1 cm = 1920 / 29,7 unités).
  await touch(page, cdp, item("rect"));
  const [zoom, tx, ty] = ((await page.getAttribute("#stage", "data-camera")) ?? "").split(",").map(Number);
  const s = 1920 / 29.7;
  const sx = Math.round(stage.x + tx + (18 * s + 13) * zoom);
  const sy = Math.round(stage.y + ty + (8 * s + 17) * zoom);
  await page.waitForTimeout(400); // un contact du protocole qui suit tout de suite un toucher est perdu
  await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x: sx, y: sy }] });
  for (let i = 1; i <= 10; i++) await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x: Math.round(sx + i * 0.25 * s * zoom), y: Math.round(sy + i * 0.2 * s * zoom) }] });
  const vr = await version(page);
  await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  await settle(page);
  await page.waitForTimeout(400);
  await settle(page);
  check((await version(page)) === vr + 1, "G9 : rectangle tracé au doigt (une étape)");
  // Clavier et souris : V (Sélection), puis un cadre de sélection autour du rectangle.
  await page.keyboard.press("v");
  await page.mouse.move(sx - 40, sy - 40);
  await page.mouse.down();
  await page.mouse.move(sx + 3.5 * s * zoom + 40, sy + 3 * s * zoom + 40, { steps: 8 });
  await page.mouse.up();
  await settle(page);
  const bounds = ((await page.getAttribute("#stage", "data-bounds")) ?? "").split(",").map(Number);
  // Boîte de la sélection, trait compris (demi-épaisseur ≈ 2 unités) : un coin aimanté tombe à 0,05 case d'un nœud ;
  // le doigt est parti à 13 et 17 unités (0,2 et 0,26 case) d'un nœud.
  const onNode = (v) => Math.abs(v / s - Math.round(v / s)) <= 0.05;
  check(bounds.length === 4 && bounds.every(onNode), `G9 : rectangle tracé hors nœud sur grille cachée : coins aimantés (${bounds.map((v) => (v / s).toFixed(2)).join(", ")} cases)`);
  await page.keyboard.press("Escape");
  await settle(page);

  // G10 — « Appliquer à » : toutes les pages, une étape ; les nouvelles : la page ajoutée reçoit la grille.
  await clickItem(page, "page-add");
  await clickItem(page, "page-add");
  await settle(page);
  check((await page.getAttribute("#stage", "data-page")) === "3/3", "G10 : trois pages");
  await openByTouch(page, cdp);
  const targets = await page.$$eval(`${field("target")} [role="radio"]`, (els) => els.map((e) => e.getAttribute("data-choice")));
  check(targets.join(",") === "page,all,new", "G10 : trois pastilles « Appliquer à »");
  // OI61 D14 bis : au doigt, la voie des outils descend ; le panneau, borné sous elle (--rb-pop-top), défile et son pied
  // « Appliquer » reste collé en bas. Avant : mesure en place. Après : la rangée est amenée à l'écran d'abord (comme au
  // doigt), puis elle doit être au-dessus d'Appliquer, sans recouvrement.
  await page.locator(field("target")).first().evaluate((e) => e.scrollIntoView({ block: "nearest" }));
  await settle(page);
  const tg = await box(page, field("target"));
  const ap = await box(page, field("apply"));
  check(tg.y + tg.height <= ap.y, "G10 : au-dessus d'Appliquer");
  check((await checked(page, "target")) === "page", "G10 : « Cette page » d'office");
  await touch(page, cdp, tile("seyes"));
  await touch(page, cdp, `${field("target")} [data-choice="all"]`);
  check(((await page.textContent(field("target-hint"))) ?? "").includes("Chaque page"), "G10 : indice de « Toutes les pages »");
  if (captures) await shot(page, "apres-appliquer-a-desktop.png");
  const v3 = await version(page);
  await touch(page, cdp, field("apply"));
  check((await version(page)) === v3 + 1, "G10 : « Toutes les pages » : une seule étape");
  const looks = async () => {
    const out = [];
    for (const n of [1, 2, 3]) {
      await pageTo(page, n);
      await settle(page);
      out.push(await look(page));
    }
    return out;
  };
  const all = await looks();
  check(all.every((l) => l?.includes("|seyes|")), `G10 : les trois pages en Seyès (${all.join(" ; ")})`);
  await clickItem(page, "undo");
  await settle(page);
  const none = await looks();
  check(none.every((l) => !l?.includes("seyes")), `G10 : une seule annulation retire le Seyès des trois pages (${none.join(" ; ")})`);
  // « Nouvelles pages », au clavier : Ctrl+Maj+' ouvre, Tab jusqu'aux pastilles, flèches, Entrée.
  await page.evaluate(() => (document.activeElement instanceof HTMLElement ? document.activeElement.blur() : undefined));
  await page.keyboard.press("Control+Shift+Quote");
  await page.waitForSelector(PANEL, { state: "visible", timeout: 15000 });
  await page.keyboard.press("ArrowRight"); // galerie : Petits carreaux → Grands carreaux
  await page.focus(`${field("target")} [aria-checked="true"]`);
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowRight");
  await settle(page);
  check((await checked(page, "target")) === "new" && ((await page.textContent(field("target-hint"))) ?? "").includes("ajoutée ensuite"), "G10 : flèches : « Nouvelles pages »");
  const v4 = await version(page);
  await page.keyboard.press("Enter");
  await settle(page);
  check((await page.locator(PANEL).count()) === 0 && (await version(page)) === v4 + 1 && (await look(page))?.includes("|squares|"), "G10 : Entrée applique à cette page, une étape");
  await clickItem(page, "page-add");
  await settle(page);
  check((await look(page))?.includes("|squares|"), `G10 : la page ajoutée reçoit les grands carreaux (${await look(page)})`);
  check(errors.length === 0, `aucune erreur dans la page${errors.length > 0 ? ` : ${errors.join(" | ")}` : ""}`);
  check(external.length === 0, "aucune requête hors de 127.0.0.1");
  await context.close();
}

/** PDF d'une page A4 portrait (595,28 × 841,89 pt) : le pas passe en millimètres. */
async function a4Pdf() {
  const d = await PDFDocument.create();
  d.addPage([595.28, 841.89]);
  return d.save();
}

async function millimetres(browser, base, size, tag) {
  const check = checker;
  const { context, page, cdp, errors } = await open(browser, base, size, captures ? 2 : 1);
  const tabs = (await page.locator('[role="tab"][data-tab]').count()) - 1 + (await gainDImport(page));
  await dropFile(page, "#stage", "fiche-a4.pdf", await a4Pdf(), "application/pdf");
  await choosePdf(page, "page"); // OG99 : le dépôt d'un PDF demande le mode ; ici, la page telle quelle
  await page.waitForFunction((n) => document.querySelectorAll('[role="tab"][data-tab]').length === n, tabs + 1, { timeout: 30000 });
  await attendreNouvelOnglet(page);
  await page.waitForSelector('#stage[data-fond="pret"]', { timeout: 30000 });
  await settle(page);
  await openByTouch(page, cdp);
  await touch(page, cdp, tile("petits-carreaux"));
  await openFine(page, cdp);
  const row = (await page.textContent(field("spacing-row"))) ?? "";
  check(row.includes("Pas") && row.includes("mm"), `G7 (${tag}) : page à fond PDF A4 : pas en mm`);
  check(Number(await page.inputValue(field("spacing"))) === 5, `G7 (${tag}) : Petits carreaux : 5 mm`);
  await touch(page, cdp, field("spacing-plus"));
  check(Number(await page.inputValue(field("spacing"))) === 6, `G7 (${tag}) : + : 6 mm`);
  await touch(page, cdp, field("spacing-minus"));
  await touch(page, cdp, `${field("target")} [data-choice="new"]`);
  // OH62 : la grille va convertie à l'échelle de chaque page ; plus de note d'échelle (grille-par-page-navigateur.mjs).
  check((await page.locator(field("other-scales")).count()) === 0, `G10 (${tag}) : fiche A4, pages neuves blanches : aucune note d'échelle`);
  await touch(page, cdp, `${field("target")} [data-choice="page"]`);
  if (captures) {
    await page.locator(field("spacing-row")).evaluate((e) => e.scrollIntoView({ block: "nearest" }));
    await shot(page, `apres-pas-mm-${tag}.png`);
  }
  check(errors.length === 0, `aucune erreur dans la page (${tag})${errors.length > 0 ? ` : ${errors.join(" | ")}` : ""}`);
  await context.close();
}

async function ipadCaptures(browser, base) {
  const { context, page, cdp } = await open(browser, base, IPAD, 2);
  await openByTouch(page, cdp);
  await shot(page, "apres-galerie-ipad-820.png");
  await touch(page, cdp, tile("grands-carreaux"));
  await openFine(page, cdp);
  await touch(page, cdp, `${field("sub")} [data-choice="5"]`);
  await page.locator(field("sub")).evaluate((e) => e.scrollIntoView({ block: "nearest" }));
  await shot(page, "apres-sous-division-ipad-820.png");
  await page.locator(field("target")).evaluate((e) => e.scrollIntoView({ block: "nearest" }));
  await touch(page, cdp, `${field("target")} [data-choice="new"]`);
  await shot(page, "apres-appliquer-a-ipad-820.png");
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
    await desktop(browser, base);
    await millimetres(browser, base, DESKTOP, "desktop");
    if (captures) {
      await millimetres(browser, base, IPAD, "ipad-820");
      await ipadCaptures(browser, base);
    }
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
