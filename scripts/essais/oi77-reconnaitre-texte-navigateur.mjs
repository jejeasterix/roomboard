#!/usr/bin/env node
// Essai OI77 (lecture du texte d'une image ou d'une page) au navigateur. Application construite (apps/web/dist, ou
// `--dist <dossier>`) servie avec la CSP de la coque, Chromium headless de Playwright, écran tactile, deviceScaleFactor 2,
// repli `?fichiers=repli`. RÉSEAU COUPÉ : toute requête hors de 127.0.0.1 est abandonnée et comptée (le Worker de la
// lecture compris : une sonde le prouve) ; il en faut zéro, et aucune erreur de CSP en console.
// Pages de test : apps/web/src/fixtures/oi77-*.png (fabriquées par oi77-page-test.mjs).
// Au doigt (pointeur touch) :
//  S1 : image déposée, touchée, menu « … », « Reconnaître le texte » : îlot, blocs posés (Besançon, Hélène), image gardée,
//       Ctrl+Z retire tous les blocs ; S2 : « Annuler » pendant la lecture : rien posé, le tableau répond pendant la lecture ;
//  S3 : PDF scanné (une page faite de la PNG) gardé « tel quel », rien de sélectionné, menu ☰ : blocs posés sur la page ;
//  S4 : Réglages, « Langue du texte » Anglais, texte anglais juste, réglage tenu après rechargement ;
//  S8 : image sans texte : « Aucun texte trouvé. ».
// Au clavier : image sélectionnée, Alt+Maj+L ; Échap annule ; Tab jusqu'à « Annuler » et Entrée.
// S6 : enregistrer, rouvrir (les blocs sont là), export PDF (le texte d'un bloc est dans le PDF).
// `--captures <dossier>` : captures 2x, bureau (VIEWPORT) et iPad (820 px) ; `--constat` : écarts notés sans arrêt.
// Lancé par verifier.sh --e2e, sans option. Code de sortie : 0 réussi, 1 échec, 2 outil absent.
import { readFileSync } from "node:fs";
import { createServer } from "node:http";
import { mkdir, mkdtemp, readFile, rm } from "node:fs/promises";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { DIST, Echec, ROOT, TAB, VIEWPORT, choosePdf, clickItem, coqueCsp, dropFile, foldOptions, frames, item, loadPlaywright, serve, solidPng, watchToasts, zipEntries } from "./commun.mjs";

const LABEL = "OI77 reconnaître le texte";
const FIXED = new Date("2026-11-30T18:00:00.000Z");
const FIXTURES = join(ROOT, "apps", "web", "src", "fixtures");
const IPAD = { width: 820, height: 1180 };
const arg = (name) => {
  const i = process.argv.indexOf(name);
  return i >= 0 ? process.argv[i + 1] : undefined;
};
const norm = (s) => s.normalize("NFC");
/** Délai d'une lecture de page : large (machine chargée, premier chargement des fichiers de lecture) ; mesuré et écrit. */
const LECTURE_MS = 240000;

/** PDF « scanné » : une page A4 faite de la PNG de test (pdf-lib). */
async function scannedPdf(png) {
  const { PDFDocument } = createRequire(join(ROOT, "apps", "web", "package.json"))("pdf-lib");
  const d = await PDFDocument.create();
  const p = d.addPage([595, 842]);
  p.drawImage(await d.embedPng(png), { x: 0, y: 0, width: 595, height: 842 });
  return Buffer.from(await d.save());
}

/** Texte d'un PDF, page 1, lu par pdf.js (côté Node). */
async function pdfText(bytes) {
  const pdfjs = await createRequire(join(ROOT, "apps", "web", "package.json"))("pdfjs-dist/legacy/build/pdf.mjs");
  const doc = await pdfjs.getDocument({ data: new Uint8Array(bytes), useSystemFonts: false, verbosity: 0 }).promise;
  let out = "";
  for (let n = 1; n <= doc.numPages; n++) out += (await (await doc.getPage(n)).getTextContent()).items.map((i) => i.str).join(" ") + "\n";
  return out;
}

async function scenario(page, cdp, url, { captures, tmp, shots, full, tag, ctl }) {
  const errors = [];
  const gaps = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });
  page.on("dialog", (d) => d.accept());
  const constat = process.argv.includes("--constat");
  const check = (cond, msg) => {
    if (!cond && !constat) throw new Echec(msg);
    if (!cond) gaps.push(msg);
    console.log(`${cond ? "ok" : "ÉCART"} — ${msg}`);
  };
  const settle = async (n = 4) => {
    for (let i = 0; i < n; i++) await frames(page);
  };
  const until = async (probe, msg, ms = 30000) => {
    const end = Date.now() + ms;
    for (;;) {
      if (await probe()) return check(true, msg);
      if (Date.now() > end) return check(false, msg);
      await frames(page);
    }
  };
  const attr = (name) => page.getAttribute("#stage", name);
  const elements = async () => Number(await attr("data-elements"));
  const touch = (type, list) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints: type === "touchEnd" ? [] : list.map(([x, y], id) => ({ x: Math.round(x), y: Math.round(y), id })) });
  const tapAt = async (x, y) => {
    await touch("touchStart", [[x, y]]);
    await touch("touchEnd", []);
    await page.waitForTimeout(400);
    await settle();
  };
  const dragAt = async (from, to, steps = 14) => {
    await touch("touchStart", [from]);
    for (let i = 1; i <= steps; i++) await touch("touchMove", [[from[0] + ((to[0] - from[0]) * i) / steps, from[1] + ((to[1] - from[1]) * i) / steps]]);
    await touch("touchEnd", []);
    await page.waitForTimeout(400);
    await settle();
  };
  const tapSel = async (sel) => {
    const b = await page.locator(sel).first().boundingBox();
    if (b === null) throw new Echec(`introuvable : ${sel}`);
    await tapAt(b.x + b.width / 2, b.y + b.height / 2);
  };
  /** Menu ☰ ouvert au doigt, puis l'élément `id` touché ; rend faux si le menu n'a pas de ligne `id`. */
  const tapMenuItem = async (id) => {
    const list = page.locator('[data-toolbar="menu"] [data-menu-list]');
    if (!(await list.first().isVisible())) await tapSel('[data-toolbar="menu"] [data-menu-toggle]');
    await list.first().waitFor({ state: "visible", timeout: 15000 });
    await tapSel(item(id));
  };
  const langSel = 'select[data-reglage="langue-texte"]';
  const openSettings = async () => {
    if (!(await page.locator(langSel).isVisible())) await tapMenuItem("settings");
    await page.waitForSelector(langSel, { state: "visible", timeout: 15000 });
  };
  const closeSettings = async () => {
    if (await page.locator(langSel).isVisible()) await tapMenuItem("settings");
    await page.waitForSelector(langSel, { state: "hidden", timeout: 15000 });
    await settle();
  };
  const camera = async () => {
    const [zoom, tx, ty] = ((await attr("data-camera")) ?? "").split(",").map(Number);
    return { zoom, tx, ty };
  };
  const screen = async (wx, wy) => {
    const c = await camera();
    return [wx * c.zoom + c.tx, wy * c.zoom + c.ty];
  };
  /** Choisit l'outil de sélection et touche la scène au point (x, y) de sa boîte : l'image posée là est choisie. */
  const selectAt = async (x, y) => {
    await tapSel(item("select"));
    const b = await page.locator("#stage").boundingBox();
    await tapAt(b.x + x, b.y + y);
  };
  const island = () => page.locator(".rb-lecture-texte");
  const shot = async (name) => {
    if (captures === undefined || !shots) return;
    await settle(6);
    const path = join(captures, `${tag}-${name}`);
    await page.screenshot({ path });
    console.log(`capture : ${path}`);
  };
  /** Attend la fin d'une lecture commencée : l'îlot a paru puis disparu ; rend la durée en ms depuis `t0`. */
  const lectureFinie = async (t0, msg) => {
    await island().waitFor({ state: "detached", timeout: LECTURE_MS });
    const ms = Date.now() - t0;
    check(true, `${msg} (${Math.round(ms / 100) / 10} s)`);
    await settle();
    return ms;
  };
  /** Document enregistré (Ctrl+S) : octets du .roomboard. */
  const saveDoc = async (name) => {
    const dl = page.waitForEvent("download");
    await page.keyboard.press("ControlOrMeta+s");
    const file = join(tmp, name);
    await (await dl).saveAs(file);
    return readFile(file).then((b) => ({ file, bytes: b }));
  };
  const textsOf = (bytes) => {
    const all = [];
    for (const [n, data] of zipEntries(bytes)) if (/\.(json|ybin)$/i.test(n)) all.push(data.toString("utf8"));
    return norm(all.join("\n"));
  };
  const png = readFileSync(join(FIXTURES, "oi77-page-scannee-fr.png"));
  const pngEn = readFileSync(join(FIXTURES, "oi77-page-en.png"));

  await watchToasts(page);
  await foldOptions(page);
  await page.goto(url);
  await page.waitForSelector('#stage[data-ready="1"]', { timeout: 30000 });
  await settle();

  // --- S1 : image au doigt.
  await dropFile(page, "#stage", "scan-fr.png", png, "image/png", [640, 450]);
  await page.waitForFunction(() => Number(document.querySelector("#stage")?.getAttribute("data-elements")) === 1, null, { timeout: 30000 });
  await settle(8);
  await page.keyboard.press("Escape"); // rien de sélectionné
  await settle();
  await tapSel(item("select"));
  // Le dépôt a posé l'image autour du point de dépôt : on la touche là.
  const sb = await page.locator("#stage").boundingBox();
  const [ix, iy] = [sb.x + 640, sb.y + 450];
  await tapAt(ix, iy);
  await until(async () => (await attr("data-selection")) === "1", "S1 : au doigt, toucher l'image la sélectionne");
  await shot("menu-objet.png");
  await tapSel("[data-object-more]");
  await page.waitForSelector('button[data-selection-action="recognize-text"]', { state: "visible", timeout: 15000 });
  check(true, "S1 : le menu « … » de la barre d'objet porte « Reconnaître le texte »");
  await shot("menu-action.png");
  let t0 = Date.now();
  await tapSel('button[data-selection-action="recognize-text"]');
  await island().waitFor({ state: "visible", timeout: 15000 });
  check((await island().innerText()).includes("Lecture du texte en cours…"), "S1 : l'îlot « Lecture du texte en cours… » paraît");
  await until(async () => /[1-9]\d* %/.test(await island().innerText().catch(() => "")), "S1 : l'îlot montre un avancement", LECTURE_MS);
  await shot("ilot-avancement.png");
  const ms1 = await lectureFinie(t0, "S1 : lecture d'une image-page finie");
  const n1 = await elements();
  check(n1 > 9, `S1 : ${n1 - 2} blocs de texte posés, l'image et son cache restent (${n1} éléments)`);
  // OI77 (D16) : l'image d'origine est cachée sous le texte ; « Montrer » puis « Cacher » au doigt, une étape chacun.
  const coverBtn = 'button[data-selection-action="source-cover"]';
  const coverLabel = async () => {
    if (!(await page.locator(coverBtn).first().isVisible())) await tapSel("[data-object-more]");
    return (await page.locator(coverBtn).first().getAttribute("aria-label")) ?? (await page.locator(coverBtn).first().innerText());
  };
  check((await coverLabel()).includes("Montrer l'image d'origine"), "S1 : l'image d'origine est cachée ; le menu « … » propose « Montrer l'image d'origine »");
  const box1 = await page.locator(coverBtn).first().boundingBox();
  check(box1 !== null && box1.width >= 48 && box1.height >= 48, "S1 : le bouton du cache fait 48 px au moins au doigt");
  await tapSel(coverBtn);
  await settle(6);
  check((await coverLabel()).includes("Cacher l'image d'origine"), "S1 : image d'origine montrée ; le menu propose « Cacher l'image d'origine »");
  await tapSel(coverBtn);
  await settle(6);
  check((await coverLabel()).includes("Montrer l'image d'origine"), "S1 : image d'origine de nouveau cachée");
  await shot("blocs-poses.png");
  const saved1 = await saveDoc("s1.roomboard");
  const txt1 = textsOf(saved1.bytes);
  check(txt1.includes("Besançon") && txt1.includes("Hélène"), "S1 : les blocs contiennent « Besançon » et « Hélène »");
  check(txt1.includes("Zola") || txt1.includes("Émile"), "S1 : et « Émile Zola »");
  // Les deux bascules du cache sont deux étapes : on les défait d'abord ; la lecture, cache compris, tient en une seule.
  for (let i = 0; i < 2; i++) {
    await page.keyboard.press("ControlOrMeta+z");
    await settle(6);
  }
  check((await elements()) === n1, "S1 : Ctrl+Z défait chaque bascule du cache, sans toucher à la lecture");
  await page.keyboard.press("ControlOrMeta+z");
  await settle(6);
  check((await elements()) === 1, "S1 : un seul Ctrl+Z retire tous les blocs (il reste l'image)");
  if (!full) {
    check(errors.length === 0, `aucune erreur de page${errors.length > 0 ? ` : ${errors.join(" | ")}` : ""}`);
    if (gaps.length > 0) throw new Echec(`${gaps.length} écart(s) : ${gaps.join(" ; ")}`);
    return { ms1 };
  }

  // --- S2 : Annuler pendant la lecture au doigt ; le tableau répond pendant la lecture.
  // La page dégradée (bruit, inclinaison) se lit plus longtemps : le temps d'un geste et d'un « Annuler ».
  await tapSel(item("select"));
  await dropFile(page, "#stage", "scan-degrade.png", readFileSync(join(FIXTURES, "oi77-page-scannee-fr-degradee.png")), "image/png", [300, 700]);
  await page.waitForFunction(() => Number(document.querySelector("#stage")?.getAttribute("data-elements")) === 2, null, { timeout: 30000 });
  await settle(8);
  await page.keyboard.press("Escape");
  await tapAt(sb.x + 300, sb.y + 700);
  await until(async () => (await attr("data-selection")) === "1", "S2 : image dégradée touchée");
  await tapSel("[data-object-more]");
  // La lecture est ralentie de 8 s (les fichiers de lecture arrivent tard) : le temps d'un geste et d'un « Annuler ».
  ctl.slow = true;
  await tapSel('button[data-selection-action="recognize-text"]');
  await island().waitFor({ state: "visible", timeout: 15000 });
  // Un geste sur le tableau pendant la lecture : le crayon pose un trait.
  await tapSel(item("pen"));
  const before = await elements();
  const [px, py] = await screen(300, 300);
  await dragAt([px, py], [px + 160, py + 40]);
  check((await island().count()) === 1, "S2 : la lecture tourne encore pendant le geste");
  await until(async () => (await elements()) === before + 1, "S2 : pendant la lecture, un geste sur le tableau répond (un trait posé)");
  await tapSel(`${".rb-lecture-texte"} button`);
  await island().waitFor({ state: "detached", timeout: 30000 });
  ctl.slow = false;
  await settle(6);
  check((await elements()) === before + 1, "S2 : « Annuler » : aucun bloc posé (le trait seul s'est ajouté)");
  check(!(await toastTexts(page)).some((t) => /n'a pas abouti/.test(t)), "S2 : l'annulation ne dit pas d'échec");
  await page.keyboard.press("ControlOrMeta+z");
  await settle(4);

  // --- S3 : PDF scanné, gardé « tel quel », rien de sélectionné, menu ☰.
  const tabs = await page.locator(TAB).count();
  await dropFile(page, "#stage", "scan.pdf", await scannedPdf(png), "application/pdf", [640, 450]);
  await choosePdf(page, "page");
  await page.waitForFunction((n) => document.querySelectorAll('[role="tab"][data-tab]').length === n, tabs + 1, { timeout: 30000 });
  await settle(10);
  await page.keyboard.press("Escape");
  check((await attr("data-selection")) === "0", "S3 : rien de sélectionné");
  const nPdf0 = await elements();
  t0 = Date.now();
  await tapMenuItem("recognize-text");
  await island().waitFor({ state: "visible", timeout: 15000 });
  await shot("ilot-page-pdf.png");
  const ms3 = await lectureFinie(t0, "S3 : lecture de la page du PDF scanné finie");
  const n3 = await elements();
  check(n3 > nPdf0 + 8, `S3 : ${n3 - nPdf0} blocs posés sur la page du PDF`);
  const saved3 = await saveDoc("s3.roomboard");
  check(/Besan[cç]on/.test(textsOf(saved3.bytes)), "S3 : la page du PDF a donné « Besançon »");
  await page.keyboard.press("ControlOrMeta+z");
  await settle(6);
  check((await elements()) === nPdf0, "S3 : un Ctrl+Z retire les blocs de la page");

  // --- S4 : Réglages, Langue du texte.
  await openSettings();
  const opts = await page.locator('select[data-reglage="langue-texte"] option').allInnerTexts();
  check(opts.join("|") === "Français|Anglais", `S4 : « Langue du texte » propose ${opts.join(", ")}`);
  await page.selectOption('select[data-reglage="langue-texte"]', "eng");
  await settle(6);
  await shot("reglages-langue.png");
  await closeSettings();
  await page.reload();
  await page.waitForSelector('#stage[data-ready="1"]', { timeout: 30000 });
  await settle();
  await openSettings();
  check((await page.inputValue('select[data-reglage="langue-texte"]')) === "eng", "S4 : après rechargement, la langue Anglais tient");
  await closeSettings();
  // L'onglet d'avant n'est plus là (rechargement) : une image anglaise neuve.
  await dropFile(page, "#stage", "scan-en.png", pngEn, "image/png", [640, 450]);
  await page.waitForFunction(() => Number(document.querySelector("#stage")?.getAttribute("data-elements")) >= 1, null, { timeout: 30000 });
  await settle(8);
  const nEn0 = await elements();
  t0 = Date.now();
  await page.keyboard.press("Alt+Shift+KeyL");
  await island().waitFor({ state: "visible", timeout: 15000 });
  await lectureFinie(t0, "S4 : page anglaise lue en anglais");
  const savedEn = await saveDoc("s4.roomboard");
  const txtEn = textsOf(savedEn.bytes);
  check(txtEn.includes("quick brown fox") && txtEn.includes("lazy dog"), "S4 : texte anglais juste (« quick brown fox », « lazy dog »)");
  check((await elements()) > nEn0 + 1, `S4 : ${(await elements()) - nEn0} blocs posés`);
  await page.keyboard.press("ControlOrMeta+z");
  await settle(6);

  // --- S8 : image sans texte (rechargement : l'anglais reste, sans effet ici).
  const nUni = await elements();
  const from = (await toastTexts(page)).length;
  await dropFile(page, "#stage", "unie.png", solidPng(600, 400, [250, 250, 250]), "image/png", [300, 300]);
  await page.waitForFunction((n) => Number(document.querySelector("#stage")?.getAttribute("data-elements")) === n, nUni + 1, { timeout: 30000 });
  await settle(8);
  await selectAt(350, 340);
  await page.keyboard.press("Alt+Shift+KeyL");
  await page.waitForFunction((f) => window.__bulles.slice(f).some((b) => b.includes("Aucun texte trouvé.")), from, { timeout: LECTURE_MS });
  check(true, "S8 : image sans texte : « Aucun texte trouvé. »");
  await settle(6);
  check((await elements()) === nUni + 1, "S8 : rien posé");
  await shot("aucun-texte.png");
  await page.keyboard.press("ControlOrMeta+z");
  await settle(6);
  await page.keyboard.press("ControlOrMeta+z");
  await settle(6);

  // --- Clavier : image (français) sélectionnée, Alt+Maj+L ; Échap annule ; Tab jusqu'à « Annuler » et Entrée.
  await openSettings();
  await page.selectOption('select[data-reglage="langue-texte"]', "fra");
  await closeSettings();
  const nK0 = await elements();
  // L'image entière dans la page : l'export PDF ne garde que la page. Le point de dépôt se déduit de la caméra (`data-camera`) :
  // le centre de la page (1920 x 1080 en monde), pas une ordonnée en dur qui dépend de la place des barres.
  const cam = await camera();
  const yPage = Math.round(cam.ty + (1080 / 2) * cam.zoom);
  await dropFile(page, "#stage", "scan-fr.png", png, "image/png", [640, yPage]);
  await page.waitForFunction((n) => Number(document.querySelector("#stage")?.getAttribute("data-elements")) === n + 1, nK0, { timeout: 30000 });
  await settle(8);
  await selectAt(640, yPage);
  check((await attr("data-selection")) === "1", "Clavier : l'image est sélectionnée (un toucher, puis le clavier)");
  await page.evaluate(() => document.activeElement instanceof HTMLElement && document.activeElement.blur());
  await page.keyboard.press("Alt+Shift+KeyL");
  await island().waitFor({ state: "visible", timeout: 15000 });
  check(true, "Clavier : Alt+Maj+L lance la lecture de l'image");
  await page.keyboard.press("Escape");
  await island().waitFor({ state: "detached", timeout: 30000 });
  await settle(6);
  check((await elements()) === nK0 + 1, "Clavier : Échap pendant la lecture l'annule, rien posé");
  await page.keyboard.press("Alt+Shift+KeyL");
  await island().waitFor({ state: "visible", timeout: 15000 });
  let reached = false;
  for (let i = 0; i < 120 && !reached; i++) {
    await page.keyboard.press("Tab");
    reached = await page.evaluate(() => document.activeElement?.closest(".rb-lecture-texte") !== null && document.activeElement?.tagName === "BUTTON");
  }
  check(reached, "Clavier : Tab atteint « Annuler » dans l'îlot");
  await page.keyboard.press("Enter");
  await island().waitFor({ state: "detached", timeout: 30000 });
  await settle(6);
  check((await elements()) === nK0 + 1, "Clavier : Entrée sur « Annuler » annule, rien posé");

  // --- S6 : lecture finie, enregistrer, rouvrir ; export PDF.
  await page.evaluate(() => document.activeElement instanceof HTMLElement && document.activeElement.blur());
  t0 = Date.now();
  await page.keyboard.press("Alt+Shift+KeyL");
  await island().waitFor({ state: "visible", timeout: 15000 });
  await lectureFinie(t0, "S6 : lecture finie au clavier");
  const nS6 = await elements();
  check(nS6 > nK0 + 9, `S6 : ${nS6 - nK0 - 1} blocs posés`);
  const saved6 = await saveDoc("s6.roomboard");
  const tabs6 = await page.locator(TAB).count();
  const chooser = page.waitForEvent("filechooser");
  await page.keyboard.press("ControlOrMeta+o");
  await (await chooser).setFiles(saved6.file);
  await page.waitForFunction((n) => document.querySelectorAll('[role="tab"][data-tab]').length === n, tabs6 + 1, { timeout: 30000 });
  await settle(10);
  check((await elements()) === nS6, `S6 : document rouvert : les ${nS6} éléments sont là, blocs compris`);
  const dl = page.waitForEvent("download");
  await clickItem(page, "export-pdf");
  const pdfFile = join(tmp, "export.pdf");
  await (await dl).saveAs(pdfFile);
  const text = norm(await pdfText(await readFile(pdfFile)));
  check(/Besan[cç]on/.test(text) && text.includes("Zola"), `S6 : export PDF : le texte des blocs est dans le PDF (Besançon, Zola)${/Besan[cç]on/.test(text) && text.includes("Zola") ? "" : ` ; lu : « ${text.slice(0, 300)} » (${text.length} caractères)`}`);

  check(errors.length === 0, `aucune erreur de page${errors.length > 0 ? ` : ${errors.join(" | ")}` : ""}`);
  check(!errors.some((e) => /Content Security Policy|CSP/i.test(e)), "S5 : aucune erreur de CSP en console");
  if (gaps.length > 0) throw new Echec(`${gaps.length} écart(s) : ${gaps.join(" ; ")}`);
  return { ms1, ms3 };
}

const toastTexts = (page) => page.evaluate(() => window.__bulles.slice());

async function run(pw, browser, viewport, opts, dist, server) {
  const context = await browser.newContext({ viewport, deviceScaleFactor: 2, hasTouch: true, acceptDownloads: true, permissions: ["clipboard-read", "clipboard-write"] });
  const external = [];
  const ctl = { slow: false };
  await context.route("**/*", async (route) => {
    const u = new URL(route.request().url());
    if (u.hostname === "127.0.0.1") {
      if (ctl.slow && u.pathname.includes("/reconnaissance/")) await new Promise((r) => setTimeout(r, 8000));
      return route.continue().catch(() => {});
    }
    external.push(u.href);
    return route.abort();
  });
  // Sonde : un Worker (page sans CSP, sur un autre port de 127.0.0.1) demande une adresse externe ; la route du contexte
  // doit la voir. Sous la CSP de la coque un Worker en blob: est refusé : la sonde vit donc sur un petit serveur à part.
  const sonde = createServer((req, res) => {
    res.setHeader("content-type", req.url === "/w.js" ? "text/javascript" : "text/html");
    res.end(req.url === "/w.js" ? 'fetch("https://sonde-worker.invalid/w").catch(() => {}).finally(() => postMessage(1));' : '<script>window.fini = new Promise((r) => { const w = new Worker("/w.js"); w.onmessage = () => r(1); });</script>');
  });
  await new Promise((r) => sonde.listen(0, "127.0.0.1", r));
  const probePage = await context.newPage();
  await probePage.goto(`http://127.0.0.1:${sonde.address().port}/`);
  await probePage.evaluate(() => window.fini);
  await probePage.close();
  sonde.close();
  const page = await context.newPage();
  const cdp = await context.newCDPSession(page);
  await page.clock.setFixedTime(FIXED);
  const r = await scenario(page, cdp, `http://127.0.0.1:${server.address().port}/?fichiers=repli`, { ...opts, ctl });
  await context.close();
  return { r, external };
}

async function main() {
  const pw = await loadPlaywright();
  if (!pw) {
    console.error(`${LABEL} : outil absent — Playwright introuvable`);
    return 2;
  }
  const dist = arg("--dist") === undefined ? DIST : resolve(arg("--dist"));
  const capturesArg = arg("--captures");
  const captures = capturesArg === undefined ? undefined : resolve(capturesArg);
  if (captures !== undefined) await mkdir(captures, { recursive: true });
  const server = await serve({ headers: { "Content-Security-Policy": coqueCsp() }, dist });
  const tmp = await mkdtemp(join(tmpdir(), "roomboard-oi77-"));
  let browser = null;
  try {
    try {
      browser = await pw.chromium.launch({ args: ["--no-sandbox", "--force-color-profile=srgb"] });
    } catch (e) {
      console.error(`${LABEL} : outil absent — Chromium de Playwright : ${e instanceof Error ? e.message.split("\n")[0] : e}`);
      return 2;
    }
    const all = [];
    const bureau = await run(pw, browser, VIEWPORT, { captures, tmp, shots: true, full: true, tag: "bureau" }, dist, server);
    all.push(...bureau.external);
    if (captures !== undefined) {
      const ipad = await run(pw, browser, IPAD, { captures, tmp, shots: true, full: false, tag: "ipad" }, dist, server);
      all.push(...ipad.external);
    }
    const dehors = all.filter((u) => !u.startsWith("https://sonde-worker.invalid/"));
    check0(all.some((u) => u.startsWith("https://sonde-worker.invalid/")), "S5 : la route du contexte a vu (et coupé) la requête du Worker de sonde");
    if (dehors.length > 0) throw new Echec(`requêtes hors de 127.0.0.1 : ${dehors.join(", ")}`);
    console.log(`S5 : requêtes externes (hors sonde) : ${dehors.length}`);
    console.log(`${LABEL} : OK (lecture d'une page : ${bureau.r.ms1} ms)`);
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

function check0(cond, msg) {
  if (!cond) throw new Echec(msg);
  console.log(`ok — ${msg}`);
}

process.exitCode = await main();
