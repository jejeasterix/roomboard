#!/usr/bin/env node
// Essai OH69 (cadrage oh69-imports-word, S1 à S4, D25 à D30, D32, D33) : un document Word dans la coque simulée
// (coque-simulee.mjs, DA6) — faux `__TAURI_INTERNALS__`, hôte `tauri` choisi par la page, dépôt émis comme la coque
// (`roomboard://dropped`). Application construite servie avec la CSP de la coque, Chromium headless, `hasTouch`.
// Par défaut (verifier.sh --e2e, aucune option) : `convert_office` rend un PDF fabriqué (fabriques/pdf.mjs), aucun
// LibreOffice — S1 boîte « Comment importer ce document ? », titre réécrit, photo glissée, enregistré, rouvert ; S3 page
// modifiable sans original, « Garder la page telle quelle » puis « Modifier dans l'application d'origine », Échap ; S4
// document fait d'images, .pptx avec la boîte « document » et lu en éléments modifiables (OI75), PDF nommé x.docx.
// --libreoffice : word.fodt (og58-corpus.py) converti en .docx, .doc, .odt, .rtf (OK17) dans ~/.cache/tmp/oh69-corpus/, puis par le vrai
// roomboard-office ; S1 sur word.docx ; S2 : SSIM de chaque page en modifiable contre la même page en « Garder la page
// telle quelle » (même caméra « Ajuster la page », îlots masqués, prise 2x réduite à 960 de large, D26), éléments par
// page, temps (D29) ; moyenne ≥ 0,76 par fichier du corpus (D27). --avant : voie d'aujourd'hui (le PDF converti déposé,
// boîte « Comment importer ce PDF ? » ; `state` de la CLI du Word sans --pdf), sans seuil. --rapport : section de
// docs/essais/oh69-imports-word.md. --captures : captures 2x dans docs/design/captures/imports-word/ (D33). --dist :
// application servie (défaut apps/web/dist). Fichiers en argument : mesurés sans seuil, jamais copiés.
// Code : 0 réussi, 1 échec, 2 outil absent.
import { spawnSync } from "node:child_process";
import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { mkdtemp, rm } from "node:fs/promises";
import { createRequire } from "node:module";
import { homedir, loadavg, tmpdir } from "node:os";
import { basename, extname, join, resolve } from "node:path";
import { installerCoqueSimulee, K8_NOTICE } from "./coque-simulee.mjs";
import { attendreNouvelOnglet, gainDImport, clickItem, toastsSince, waitToast, watchToasts, coqueCsp, DIST, Echec, foldOptions, frames, gitSha, item, loadPlaywright, pageTo, pdfMeasures, ROOT, serve, sha256, solidPng, ssimOf, stageMouse, TAB } from "./commun.mjs";
import { DIAPOS, pdfDiapos, pdfScan } from "./fabriques/pdf.mjs";

const LABEL = "OH69 imports Word";
const lib = createRequire(join(ROOT, "apps", "web", "package.json"))("pdf-lib");
const CLI = join(ROOT, "apps", "cli", "dist", "roomboard.mjs");
const OFFICE = process.env.ROOMBOARD_OFFICE || join(ROOT, "target", "debug", "roomboard-office");
const FIX = join(ROOT, "crates", "roomboard-shell", "tests", "fixtures");
const CORPUS = join(homedir(), ".cache", "tmp", "oh69-corpus");
const CAPTURES = join(ROOT, "docs", "design", "captures", "imports-word");
const RAPPORT = join(ROOT, "docs", "essais", "oh69-imports-word.md");
const DIALOG = '[data-panel="pdf-import"]';
const WORD_TITLE = "Comment importer ce document ?";
const PDF_TITLE = "Comment importer ce PDF ?";
const NOT_LINKED = "cette page n'est pas liée à un fichier Word, Excel ou PowerPoint";
const WORD_SCAN = "Ce document est fait d'images. Il est importé tel quel.";
const OFFER = '[data-panel="text-offer"]';
const LECTURE = ".rb-lecture-texte";
const SEUIL = 0.76;
const VIEWPORT = { width: 1400, height: 1500 };
const CM = 72 / 2.54;
const SW = 1920 / (21 * CM);
const SD = 1920 / DIAPOS.w;
/** S1 par défaut : PDF fabriqué de 4 pages (DIAPOS) ; titre de la page 2, photo de la page 3. */
const S1_DEFAUT = {
  onglet: "cours.roomboard",
  pages: 4,
  titre: { page: 2, x: (DIAPOS.title.x + 40) * SD, y: (DIAPOS.title.top + DIAPOS.title.size / 2) * SD, debut: "Schéma du cycle" },
  image: { page: 3, x: (DIAPOS.photo.x + DIAPOS.photo.w / 2) * SD, y: (DIAPOS.photo.top + DIAPOS.photo.h / 2) * SD, x0: DIAPOS.photo.x * SD, w: DIAPOS.photo.w * SD },
};
/** S1 avec LibreOffice : repères de word.fodt (og58-corpus.py, D25) — titre en haut de page 1, image 1 à 11 × 5 cm. */
const S1_WORD = {
  onglet: "word.roomboard",
  pages: 2,
  titre: { page: 1, x: (2 * CM + 40) * SW, y: (2 * CM + 13) * SW, debut: "La cellule" },
  image: { page: 1, x: 15 * CM * SW, y: 8 * CM * SW, x0: 11 * CM * SW, w: 8 * CM * SW },
};
const ENTETE = `# OH69 — Documents Word modifiables dans la coque : mesures

Relevés par \`node scripts/essais/oh69-imports-word-navigateur.mjs --libreoffice [--avant] --rapport\`, joués par coque simulée (\`scripts/essais/coque-simulee.mjs\`, D30) : Chromium headless, CSP de la coque, conversion par le vrai \`roomboard-office\`. SSIM : la page en « Pouvoir modifier le texte et les images » contre la même page en « Garder la page telle quelle » (PDF de LibreOffice dessiné par pdf.js), même caméra « Ajuster la page », îlots masqués, prise 2x réduite à 960 de large (D26). Seuil : moyenne ≥ 0,76 par fichier du corpus (D27). Les sections « Tailles Wasm » et « Coque » sont écrites à la main (D31).

<!-- avant -->
<!-- /avant -->

<!-- apres -->
<!-- /apres -->

<!-- wasm -->
<!-- /wasm -->

<!-- coque -->
<!-- /coque -->
`;

function options(argv) {
  const o = { libreoffice: false, avant: false, rapport: false, captures: false, dist: DIST, fichiers: [] };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--libreoffice") o.libreoffice = true;
    else if (a === "--avant") o.avant = true;
    else if (a === "--rapport") o.rapport = true;
    else if (a === "--captures") o.captures = true;
    else if (a === "--dist") o.dist = resolve(argv[++i]);
    else o.fichiers.push(resolve(a));
  }
  return o;
}

const attendre = async (cond, ms, quoi) => {
  for (const t0 = Date.now(); Date.now() - t0 < ms; ) {
    if (await cond()) return;
    await new Promise((r) => setTimeout(r, 100));
  }
  throw new Echec(`${quoi} : rien après ${ms} ms`);
};

function etat(file, env = process.env) {
  const r = spawnSync("node", [CLI, "state", file], { encoding: "utf8", env });
  if (r.status !== 0) throw new Echec(`state ${basename(file)} : code ${r.status} ; ${r.stderr}`);
  return JSON.parse(r.stdout.split("\n")[0]);
}

/** D28 (a) : le Word dans la coque d'aujourd'hui, par `state` de la CLI sans --pdf. */
function etatWord(fichier) {
  const st = etat(fichier, { ...process.env, ROOMBOARD_OFFICE: OFFICE });
  return { elements: st.pages.reduce((n, p) => n + p.elements.length, 0), fonds: [...new Set(st.pages.map((p) => p.page.backdrop?.kind ?? "aucun"))].join(", ") };
}

/**
 * GC13 : tue par PID les processus lancés avec un profil LibreOffice sous `dossier` (`-env:UserInstallation=file://…`,
 * office.rs:257-260), et eux seuls ; sans /proc (macOS), rien. roomboard-office lance soffice dans son propre groupe
 * (office.rs:531) : tuer roomboard-office au délai ne l'atteint pas.
 */
function tuerProfil(dossier) {
  if (!existsSync("/proc")) return;
  for (const pid of readdirSync("/proc").filter((d) => /^\d+$/.test(d))) {
    let args;
    try {
      args = readFileSync(join("/proc", pid, "cmdline"), "utf8").split("\0");
    } catch {
      continue;
    }
    if (!args.some((a) => a.startsWith("-env:UserInstallation=file://") && a.includes(dossier))) continue;
    try {
      process.kill(Number(pid), "SIGKILL");
    } catch {
      // déjà fini
    }
  }
}

/** Conversion par le vrai roomboard-office (même `convert_granted` que la coque), chronométrée (D29). */
function convertir(fichier, dossier) {
  mkdirSync(dossier, { recursive: true });
  const out = join(dossier, `${basename(fichier)}.pdf`);
  // TMPDIR propre : roomboard-office travaille sous temp_dir() (roomboard-office.rs:9), son profil naît donc sous `travail`.
  const travail = join(dossier, "tmp");
  mkdirSync(travail, { recursive: true });
  const t0 = Date.now();
  const r = spawnSync("nice", ["-n", "19", OFFICE, fichier, out], { encoding: "utf8", timeout: 600_000, env: { ...process.env, TMPDIR: travail } });
  if (r.error || r.signal) tuerProfil(travail);
  if (r.status !== 0 || !existsSync(out)) throw new Echec(`roomboard-office ${basename(fichier)} : code ${r.status} ; ${r.stderr}`);
  return { pdf: out, ms: Date.now() - t0 };
}

/** D25 : corpus recréé à chaque passe dans ~/.cache/tmp/oh69-corpus/ (hors dépôt). */
function fabriquerCorpus(tmp) {
  rmSync(CORPUS, { recursive: true, force: true });
  mkdirSync(CORPUS, { recursive: true });
  const png = join(tmp, "photo.png");
  writeFileSync(png, solidPng(400, 300, [40, 120, 200]));
  const py = spawnSync("python3", ["-I", join(ROOT, "scripts", "essais", "fabriques", "og58-corpus.py"), CORPUS, png], { encoding: "utf8" });
  if (py.status !== 0) throw new Echec(`og58-corpus.py : code ${py.status} ; ${py.stderr}`);
  for (const fmt of ["docx", "doc", "odt", "rtf"]) {
    const lo = spawnSync("nice", ["-n", "19", "soffice", `-env:UserInstallation=file://${join(tmp, "lo")}`, "--headless", "--convert-to", fmt, "--outdir", CORPUS, join(CORPUS, "word.fodt")], { encoding: "utf8", timeout: 1_200_000 });
    if (lo.error || lo.signal) tuerProfil(join(tmp, "lo"));
    if (lo.status !== 0 || !existsSync(join(CORPUS, `word.${fmt}`))) throw new Echec(`LibreOffice (${fmt}) : code ${lo.status} ; ${lo.stderr}`);
  }
  return ["docx", "doc", "odt", "rtf"].map((e) => join(CORPUS, `word.${e}`));
}

async function shot(page, name) {
  mkdirSync(CAPTURES, { recursive: true });
  const path = join(CAPTURES, name);
  await frames(page);
  await page.screenshot({ path });
  console.log(`capture : ${path}`);
}

function outils(page, coque, attente) {
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });
  const check = (cond, msg) => {
    if (!cond) throw new Echec(msg);
    console.log(`ok — ${msg}`);
  };
  const attr = (n) => page.getAttribute("#stage", n);
  const waitAttr = (n, v) =>
    page.waitForFunction(([n, v]) => document.querySelector("#stage")?.getAttribute(n) === v, [n, v], { timeout: attente }).catch(async () => {
      throw new Echec(`${n} attendu « ${v} », lu « ${await attr(n)} »`);
    });
  const tabs = () => page.locator(TAB).count();
  const waitTabs = (n) =>
    page.waitForFunction(([sel, n]) => document.querySelectorAll(sel).length === n, [TAB, n], { timeout: attente }).catch(async () => {
      throw new Echec(`onglets attendus ${n}, lus ${await tabs()} ; avis : ${coque.messages.join(" | ")} ; erreurs : ${errors.join(" | ")}`);
    });
  const waitPoses = (n) =>
    page.waitForFunction((n) => performance.getEntriesByType("measure").filter((m) => /^pdf-pose p\d+$/.test(m.name)).length >= n, n, { timeout: attente }).catch(() => {
      throw new Echec(`poses attendues ${n}`);
    });
  const camera = async () => {
    const [zoom, tx, ty] = ((await attr("data-camera")) ?? "").split(",").map(Number);
    return { zoom, tx, ty };
  };
  const fit = async () => {
    await clickItem(page, "fit-page");
    await frames(page);
  };
  const toStage = async (x, y) => {
    const c = await camera();
    return [x * c.zoom + c.tx, y * c.zoom + c.ty];
  };
  const mouse = stageMouse(page);
  const editorText = () => page.$eval("#texte-edition", (z) => ("value" in z ? z.value : z.textContent) ?? "");
  /** Outil Texte puis clic au point monde (x, y) ; « MODIFIE » écrit en fin de texte ; Échap. Rend le texte d'avant. */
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
  /** Clic sur l'élément au point monde (x, y), puis glisser de 200 px en 20 pas. */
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
  /** Attend la boîte de choix et contrôle son titre mot pour mot. */
  const dialogue = async (titre) => {
    await page.waitForSelector(DIALOG, { state: "visible", timeout: attente }).catch(() => {
      throw new Echec(`boîte « ${titre} » attendue ; aucune boîte ; avis : ${coque.messages.join(" | ")}`);
    });
    const h = await page.textContent(`${DIALOG} h2`);
    check(h === titre, `boîte « ${titre} » (lue « ${h} »)`);
  };
  /** Ctrl+S : la coque simulée écrit le fichier ; rend son chemin. */
  const enregistrer = async () => {
    const n = coque.ecrits.length;
    await page.keyboard.press("Control+s");
    await attendre(async () => coque.ecrits.length > n, 30000, "enregistrement");
    return coque.ecrits[coque.ecrits.length - 1];
  };
  return { page, errors, check, attr, waitAttr, tabs, waitTabs, waitPoses, camera, fit, toStage, rewrite, drag, dialogue, enregistrer };
}

/** S1 : dépôt, boîte du document, choix 1 touché au doigt, titre réécrit, image glissée, enregistré, rouvert. */
async function s1(page, coque, t, { fichier, onglet, pages, titre, image, captures, originals }) {
  const n0 = (await t.tabs()) - 1 + (await gainDImport(t.page));
  await page.evaluate(() => performance.clearMeasures());
  await coque.deposer([fichier]);
  await t.dialogue(WORD_TITLE);
  t.check((await page.textContent(`${DIALOG} .rb-pdf-name`)) === basename(fichier), `S1 : « ${basename(fichier)} » sous le titre`);
  t.check((await page.getAttribute(`${DIALOG} [data-choice="editable"]`, "aria-checked")) === "true", "S1 : « Pouvoir modifier le texte et les images » choisi à l'ouverture");
  const heights = await page.$$eval(`${DIALOG} button`, (els) => els.map((e) => Math.round(e.getBoundingClientRect().height)));
  t.check(heights.every((h) => h >= 48), `S1 : cibles de 48 px au moins (${heights.join(", ")})`);
  if (captures) await shot(page, "boite-document.png");
  await page.tap(`${DIALOG} [data-pdf-action="import"]`);
  await page.waitForSelector(DIALOG, { state: "detached", timeout: 30000 });
  await t.waitTabs(n0 + 1);
  await attendreNouvelOnglet(t.page);
  await t.waitAttr("data-fichier", onglet);
  await t.waitPoses(pages);
  await pageTo(page, titre.page);
  await t.fit();
  const els = Number(await t.attr("data-elements"));
  t.check(els > 0, `S1 : onglet ${onglet}, page ${titre.page} : ${els} éléments`);
  const m0 = coque.messages.length;
  const o0 = originals.length;
  await clickItem(page, "edit-original");
  await attendre(async () => coque.messages.length > m0, 10000, "avis de « Modifier dans l'application d'origine »");
  t.check(coque.messages.slice(m0).some((m) => m.includes(NOT_LINKED)) && originals.length === o0, `S1 : onglet modifiable importé : « ${NOT_LINKED} », rien envoyé`);
  if (captures) await shot(page, "docx-modifiable.png");
  const before = await t.rewrite(titre.x, titre.y);
  t.check(before.startsWith(titre.debut), `S1 : outil Texte puis clic : le titre s'ouvre (« ${before.slice(0, 40)} »)`);
  if (captures) await shot(page, "texte-reecrit.png");
  await pageTo(page, image.page);
  await t.fit();
  const g = await t.drag(image.x, image.y);
  t.check(g.selection === "1" && Math.abs(g.moved - g.expected) < 2, `S1 : l'image suit le pointeur seule (${g.moved.toFixed(1)} pour ${g.expected.toFixed(1)} attendus, ${g.ms} ms en 20 pas)`);
  const saved = await t.enregistrer();
  const st = etat(saved);
  t.check(st.pages.every((p) => p.page.backdrop === null), "S1 : enregistré : aucun fond pdf-page");
  t.check(st.pages[titre.page - 1].elements.some((e) => e.kind === "text" && String(e.text.content).includes("MODIFIE")), "S1 : enregistré : le titre garde « MODIFIE »");
  // Comme og99-pdf-modifiable-navigateur.mjs:202-204 : la photo est à son origine plus le glissé, avec sa largeur (boîte
  // (0, 0)-(image.w, image.h) placée par sa transformation), pas celle de la page.
  const cible = image.x0 + g.moved;
  const imageDe = (doc) => doc.pages[image.page - 1].elements.filter((e) => e.kind === "image").sort((a, b) => Math.abs(a.transform[4] - cible) - Math.abs(b.transform[4] - cible))[0];
  const largeur = (e) => Math.hypot(e.transform[0], e.transform[1]) * e.image.w;
  const img0 = imageDe(st);
  t.check(img0 !== undefined && Math.abs(img0.transform[4] - cible) < 2, `S1 : enregistré : l'image est à sa nouvelle place (x ${img0?.transform[4].toFixed(1)} pour ${cible.toFixed(1)} attendus)`);
  t.check(Math.abs(largeur(img0) - image.w) < 0.05 * image.w, `S1 : enregistré : l'image a la largeur de la photo (${largeur(img0).toFixed(1)} pour ${image.w.toFixed(1)}), pas celle de la page`);
  t.check(!st.assets.some((a) => a.name === basename(fichier)), "S1 : enregistré : aucun original du document en mode modifiable (D9)");
  const n1 = (await t.tabs()) - 1 + (await gainDImport(t.page));
  await coque.deposer([saved]);
  await t.waitTabs(n1 + 1);
  await attendreNouvelOnglet(t.page);
  const img1 = imageDe(etat(await t.enregistrer()));
  t.check(img1 !== undefined && Math.abs(img1.transform[4] - img0.transform[4]) < 0.5 && Math.abs(largeur(img1) - largeur(img0)) < 0.5, `S1 : rouvert : l'image déplacée est à sa nouvelle place (x ${img1?.transform[4].toFixed(1)}), même largeur`);
  await pageTo(page, titre.page);
  await t.fit();
  const again = await t.rewrite(titre.x, titre.y);
  t.check(again.includes("MODIFIE"), `S1 : rouvert : le titre réécrit est là (« ${again.slice(0, 40)} »)`);
  await pageTo(page, image.page);
  await t.fit();
  const moved = await t.drag(image.x + g.moved, image.y);
  t.check(moved.selection === "1", "S1 : rouvert : l'image déplacée se saisit à sa nouvelle place");
  return g;
}

/** Mode par défaut : S1, S3, S4 avec un PDF fabriqué (aucun LibreOffice). */
async function parDefaut(page, coque, t, { tmp, originals, octets }) {
  const cours = join(FIX, "cours.docx");
  await s1(page, coque, t, { fichier: cours, ...S1_DEFAUT, captures: false, originals });
  // S3 : sur la page modifiable (onglet rouvert de S1), « Modifier dans l'application d'origine » dit l'avis de D10.
  const m0 = coque.messages.length;
  await clickItem(page, "edit-original");
  await attendre(async () => coque.messages.length > m0, 10000, "avis de « Modifier dans l'application d'origine »");
  t.check(coque.messages.slice(m0).some((m) => m.includes(NOT_LINKED)) && originals.length === 0, `S3 : page modifiable : « ${NOT_LINKED} », rien envoyé`);
  // S3 : « Garder la page telle quelle » au clavier, puis « Modifier dans l'application d'origine ».
  let n = (await t.tabs()) - 1 + (await gainDImport(t.page));
  await coque.deposer([cours]);
  await t.dialogue(WORD_TITLE);
  await page.keyboard.press("ArrowDown");
  t.check((await page.getAttribute(`${DIALOG} [data-choice="page"]`, "aria-checked")) === "true", "S3 : flèche bas : « Garder la page telle quelle » choisie");
  await page.keyboard.press("Enter");
  await t.waitTabs(n + 1);
  await attendreNouvelOnglet(t.page);
  await t.waitAttr("data-fond", "pret");
  t.check((await t.attr("data-elements")) === "0", 'S3 : Entrée : chaque page en fond figé, aucun élément (data-elements="0")');
  await clickItem(page, "edit-original");
  await attendre(async () => originals.length === 1, 10000, "open_original de cours.docx");
  t.check(originals[0] === "cours.docx" && sha256(octets[0]) === sha256(readFileSync(cours)), "S3 : « Modifier dans l'application d'origine » envoie cours.docx et ses octets à la coque");
  // S3 : Échap : aucun onglet, aucun message.
  n = await t.tabs();
  const m1 = coque.messages.length;
  await coque.deposer([cours]);
  await t.dialogue(WORD_TITLE);
  await page.keyboard.press("Escape");
  await page.waitForSelector(DIALOG, { state: "detached", timeout: 30000 });
  await page.waitForTimeout(1000);
  t.check((await t.tabs()) === n && coque.messages.length === m1, "S3 : Échap : aucun onglet, aucun message");
  // S3 : « Annuler » touché au doigt : aucun onglet, aucun message.
  n = await t.tabs();
  const mA = coque.messages.length;
  await coque.deposer([cours]);
  await t.dialogue(WORD_TITLE);
  await page.tap(`${DIALOG} [data-pdf-action="cancel"]`);
  await page.waitForSelector(DIALOG, { state: "detached", timeout: 30000 });
  await page.waitForTimeout(1000);
  t.check((await t.tabs()) === n && coque.messages.length === mA, "S3 : « Annuler » touché : aucun onglet, aucun message");
  // S4 : document fait d'images : avis de D15, fond figé, original gardé.
  const images = join(tmp, "images.docx");
  copyFileSync(cours, images);
  n = (await t.tabs()) - 1 + (await gainDImport(t.page));
  const m2 = coque.messages.length;
  const b2 = (await toastsSince(page)).length;
  await coque.deposer([images]);
  await t.dialogue(WORD_TITLE);
  await page.tap(`${DIALOG} [data-pdf-action="import"]`);
  await t.waitTabs(n + 1);
  await attendreNouvelOnglet(t.page);
  await t.waitAttr("data-fond", "pret");
  // OI77 (D12 révisé) : la carte « modifiable » lit la page d'elle-même (îlot), sans deuxième question ; la lecture remplace la bulle D15.
  await page.waitForFunction((sel) => document.querySelector(sel) !== null || document.body.innerText.includes("Aucun texte trouvé"), LECTURE, { timeout: 30000 });
  await page.waitForSelector(LECTURE, { state: "detached", timeout: 240000 });
  const bulles = await toastsSince(page, b2);
  t.check(coque.messages.length === m2 && (await page.locator(OFFER).count()) === 0 && !bulles.some((x) => x.includes(WORD_SCAN)), `S4 : document fait d'images : lecture lancée par la carte, aucune deuxième question, bulle « ${WORD_SCAN} » remplacée, aucun message de la coque (${bulles.join(" | ")})`);
  await clickItem(page, "edit-original");
  await attendre(async () => originals.length === 2, 10000, "open_original de images.docx");
  t.check(originals[1] === "images.docx", "S4 : original gardé : « Modifier dans l'application d'origine » envoie images.docx");
  // S4, OI75 (D2 levée) : un .pptx converti a la même boîte « document » ; « Pouvoir modifier » : des éléments, aucun fond.
  n = (await t.tabs()) - 1 + (await gainDImport(t.page));
  await coque.deposer([join(FIX, "diapos.pptx")]);
  await t.dialogue(WORD_TITLE);
  await page.tap(`${DIALOG} [data-pdf-action="import"]`);
  await page.waitForSelector(DIALOG, { state: "detached", timeout: 30000 });
  await t.waitTabs(n + 1);
  await attendreNouvelOnglet(t.page);
  await page.waitForFunction(() => Number(document.querySelector("#stage")?.getAttribute("data-elements")) > 0, null, { timeout: 30000 }).catch(() => undefined);
  const diapoElements = Number(await t.attr("data-elements"));
  t.check(diapoElements > 0 && (await t.attr("data-fond")) === "", `OI75 : diapos.pptx : boîte « Comment importer ce document ? », « Importer » : ${diapoElements} éléments modifiables, aucun fond figé`);
  // S4 : un PDF nommé x.docx garde le titre du PDF.
  const x = join(tmp, "x.docx");
  writeFileSync(x, await pdfDiapos(lib, solidPng(200, 150, [40, 120, 200])));
  n = await t.tabs();
  await coque.deposer([x]);
  await t.dialogue(PDF_TITLE);
  await page.keyboard.press("Escape");
  await page.waitForSelector(DIALOG, { state: "detached", timeout: 30000 });
  t.check((await t.tabs()) === n, "S4 : PDF nommé x.docx : boîte « Comment importer ce PDF ? », Échap : aucun onglet");
}

/** SSIM d'une page (D26) : les deux prises réduites à 960 de large dans le navigateur, SSIM calculé dans Node. */
async function ssimPage(page, a, b) {
  const px = await page.evaluate(
    async ({ a, b, W }) => {
      const img = (s) => createImageBitmap(new Blob([Uint8Array.from(atob(s), (c) => c.charCodeAt(0))]));
      const [x, y] = await Promise.all([img(a), img(b)]);
      const H = Math.round((x.height * W) / x.width);
      const raw = (bmp) => {
        const c = new OffscreenCanvas(W, H);
        const g = c.getContext("2d");
        g.imageSmoothingEnabled = true;
        g.imageSmoothingQuality = "high";
        g.fillStyle = "#ffffff";
        g.fillRect(0, 0, W, H);
        g.drawImage(bmp, 0, 0, W, H);
        const d = g.getImageData(0, 0, W, H).data;
        let s = "";
        for (let i = 0; i < d.length; i += 0x8000) s += String.fromCharCode(...d.subarray(i, i + 0x8000));
        return btoa(s);
      };
      return { a: raw(x), b: raw(y), w: W, h: H };
    },
    { a: a.toString("base64"), b: b.toString("base64"), W: 960 },
  );
  return ssimOf({ a: Buffer.from(px.a, "base64"), b: Buffer.from(px.b, "base64"), w: px.w, h: px.h });
}

/**
 * S2 : une passe de mesure d'un fichier, la même avant et après (D26, D28, D29). Après : le document déposé (boîte du
 * document) ; avant : le PDF converti déposé (boîte du PDF, voie d'OG99). Référence : le même dépôt en « Garder la page
 * telle quelle ». `dims` : [largeur, hauteur] monde de chaque page (state du PDF converti).
 */
async function mesurer(page, coque, t, { fichier, pdf, dims, avant, captures }) {
  const depot = avant ? pdf : fichier;
  const titre = avant ? PDF_TITLE : WORD_TITLE;
  const importer = async (mode) => {
    const n0 = (await t.tabs()) - 1 + (await gainDImport(t.page));
    await page.evaluate(() => performance.clearMeasures());
    const t0 = Date.now();
    await coque.deposer([depot]);
    await t.dialogue(titre);
    const boiteMs = Date.now() - t0;
    await page.click(`${DIALOG} [data-choice="${mode}"]`);
    const t1 = Date.now();
    await page.click(`${DIALOG} [data-pdf-action="import"]`);
    await t.waitTabs(n0 + 1);
    await attendreNouvelOnglet(t.page);
    if (mode === "editable") await t.waitPoses(dims.length);
    const fin = Date.now();
    // D29 : dépôt → onglet prêt (conversion et boîte comprises), puis ses deux parts.
    return { totalMs: fin - t0, boiteMs, importMs: fin - t1, mesures: await pdfMeasures(page) };
  };
  const prises = async (mode) => {
    const out = [];
    for (let p = 1; p <= dims.length; p++) {
      await pageTo(page, p);
      await t.fit();
      if (mode === "page") await t.waitAttr("data-fond", "pret");
      if (mode === "editable") {
        const fond = (await t.attr("data-fond")) ?? "";
        if (fond !== "") throw new Echec(`S2 : ${basename(depot)} page ${p} en modifiable : data-fond « ${fond} », vide attendu`);
      }
      await page.waitForTimeout(1000);
      const voile = await page.addStyleTag({ content: ".rb-island { visibility: hidden !important; }" });
      await frames(page);
      await frames(page);
      const c = await t.camera();
      const st = await page.locator("#stage").boundingBox();
      const clip = { x: st.x + c.tx, y: st.y + c.ty, width: dims[p - 1][0] * c.zoom, height: dims[p - 1][1] * c.zoom };
      const png = await page.screenshot({ clip, animations: "disabled", caret: "hide" });
      await voile.evaluate((e) => e.remove());
      // Patron écarté (OG93, `height: (w * 3) / 4`) : la prise a le rapport de sa page, lu par `state` ; une prise d'un
      // autre rapport, ou rognée par la fenêtre, échoue ici avant tout SSIM.
      const [pw, ph] = [png.readUInt32BE(16), png.readUInt32BE(20)];
      if (Math.abs((ph * dims[p - 1][0]) / (pw * dims[p - 1][1]) - 1) > 0.01) throw new Echec(`S2 : ${basename(depot)} page ${p} (${mode}) : prise ${pw} × ${ph} px, page ${dims[p - 1][0]} × ${dims[p - 1][1]} : rapport différent`);
      out.push({ png, elements: Number(await t.attr("data-elements")) });
    }
    await pageTo(page, 1);
    await t.fit();
    return out;
  };
  const ext = extname(fichier).slice(1).toLowerCase();
  await importer("page");
  const refs = await prises("page");
  if (captures && ext === "docx") await shot(page, "docx-page.png");
  const mod = await importer("editable");
  const mods = await prises("editable");
  // Aucune page comparée à elle-même : la référence est la page figée (aucun élément), la prise mesurée a ses éléments.
  if (refs.some((r) => r.elements !== 0)) throw new Echec(`S2 : ${basename(fichier)} : référence à éléments (${refs.map((r) => r.elements).join(", ")}) : « Garder la page telle quelle » attendu`);
  if (!mods.some((m) => m.elements > 0)) throw new Echec(`S2 : ${basename(fichier)} : aucun élément modifiable (${mods.map((m) => m.elements).join(", ")}) : la page figée serait comparée à elle-même`);
  // Le document modifiable a au moins un texte et une image (avant comme après), lus dans le fichier enregistré.
  const sorte = etat(await t.enregistrer()).pages.flatMap((pg) => pg.elements.map((e) => e.kind));
  const textes = sorte.filter((k) => k === "text").length;
  const images = sorte.filter((k) => k === "image").length;
  if (textes === 0 || images === 0) throw new Echec(`S2 : ${basename(fichier)} : un texte et une image attendus dans le document modifiable ; lus ${textes} texte(s), ${images} image(s)`);
  if (captures && ext !== "docx") await shot(page, `${ext}-modifiable.png`);
  const ssim = [];
  for (let i = 0; i < dims.length; i++) ssim.push(await ssimPage(page, refs[i].png, mods[i].png));
  const moyenne = ssim.reduce((a, b) => a + b, 0) / ssim.length;
  return { fichier: basename(fichier), pages: dims.length, ssim, moyenne, plusBasse: Math.min(...ssim), elements: mods.map((m) => m.elements), textes, images, totalMs: mod.totalMs, boiteMs: mod.boiteMs, importMs: mod.importMs, mesures: mod.mesures };
}

/** --libreoffice : corpus converti, S1 sur word.docx (après), S2 sur le corpus et les fichiers en argument. */
async function avecLibreOffice(page, coque, t, o, { tmp, conv, report, originals }) {
  const corpus = fabriquerCorpus(tmp);
  if (!o.avant) report.s1 = await s1(page, coque, t, { fichier: corpus[0], ...S1_WORD, captures: o.captures, originals });
  report.fichiers = [];
  for (const f of [...corpus, ...o.fichiers]) {
    const { pdf, ms } = convertir(f, join(tmp, "pdf"));
    const dims = etat(pdf).pages.map((p) => [p.page.width, p.page.height]);
    const ligne = await mesurer(page, coque, t, { fichier: f, pdf, dims, avant: o.avant, captures: o.captures && corpus.includes(f) });
    ligne.conversionMs = o.avant ? ms : (conv.get(basename(f)) ?? ms);
    // Avant, le dépôt est celui du PDF déjà converti : « dépôt → onglet prêt » ne contient pas la conversion ; après, si.
    ligne.bout = o.avant ? ligne.conversionMs + ligne.totalMs : ligne.totalMs;
    ligne.corpus = corpus.includes(f);
    if (o.avant && ligne.corpus) ligne.cli = etatWord(f);
    report.fichiers.push(ligne);
    console.log(`ok — S2 : ${ligne.fichier} : SSIM ${ligne.ssim.map((s) => s.toFixed(3)).join(", ")} (moyenne ${ligne.moyenne.toFixed(3)}), éléments ${ligne.elements.join(", ")} (textes ${ligne.textes}, images ${ligne.images}), conversion ${ligne.conversionMs} ms, dépôt → onglet prêt ${ligne.totalMs} ms (dépôt → boîte ${ligne.boiteMs}, Importer → prêt ${ligne.importMs}), conversion + dépôt → prêt ${ligne.bout} ms`);
  }
  if (!o.avant) for (const l of report.fichiers.filter((l) => l.corpus)) t.check(l.moyenne >= SEUIL, `S2 : ${l.fichier} : moyenne ${l.moyenne.toFixed(3)} ≥ ${SEUIL}`);
}

function sizeOf(dist, pattern) {
  const dir = join(dist, "assets");
  if (!existsSync(dir)) return null;
  return readdirSync(dir).filter((f) => pattern.test(f)).reduce((n, f) => n + statSync(join(dir, f)).size, 0);
}

function section(r, o) {
  const fr = (x) => x.toFixed(3).replace(".", ",");
  const tete = "| fichier | pages | SSIM par page | moyenne | plus basse | éléments par page | conversion (ms) | dépôt → onglet prêt (ms) | dépôt → boîte (ms) | Importer → prêt (ms) | conversion + dépôt → prêt (ms) |\n|---|---|---|---|---|---|---|---|---|---|---|";
  const ligne = (l) => `| ${l.fichier} | ${l.pages} | ${l.ssim.map(fr).join(" ; ")} | ${fr(l.moyenne)} | ${fr(l.plusBasse)} | ${l.elements.join(" ; ")} | ${l.conversionMs} | ${l.totalMs} | ${l.boiteMs} | ${l.importMs} | ${l.bout} |`;
  const corpus = r.fichiers.filter((l) => l.corpus);
  const autres = r.fichiers.filter((l) => !l.corpus);
  return [
    `## ${o.avant ? "Mesure avant" : "Mesure après"} (sha ${r.sha}, ${r.date}, charge sur 5 min ${r.charge}, dist \`${o.dist}\`)`,
    "",
    `Joué par coque simulée. ${o.avant ? "Avant : le PDF converti par roomboard-office est déposé (voie du PDF modifiable d'OG99, boîte « Comment importer ce PDF ? »)." : "Après : le document Word est déposé (boîte « Comment importer ce document ? »)."}`,
    "",
    o.avant
      ? "Avant, « dépôt → onglet prêt » ne contient pas la conversion (le PDF déposé est déjà converti) ; « conversion + dépôt → prêt » l'y ajoute, comparable à l'après."
      : "Après, « dépôt → onglet prêt » contient la conversion (faite au dépôt) ; « conversion + dépôt → prêt » lui est égal, comparable à l'avant.",
    "",
    `Corpus : ${corpus.map((l) => `${l.fichier} ${fr(l.moyenne)} ${l.moyenne >= SEUIL ? "≥" : "<"} 0,76 (page la plus basse ${fr(l.plusBasse)})`).join(" ; ")}.`,
    "",
    "### Corpus (word.fodt converti par LibreOffice)",
    "",
    tete,
    ...corpus.map(ligne),
    ...(o.avant ? ["", `Le Word dans la coque aujourd'hui (\`state\` de la CLI, sans \`--pdf\`) : ${corpus.map((l) => `${l.fichier} : ${l.cli.elements} élément modifiable, fonds ${l.cli.fonds}`).join(" ; ")} (SSIM contre sa propre référence : 1 par construction, non écrit).`] : []),
    ...(r.s1 ? ["", `S1 sur word.docx : titre réécrit, image glissée de ${r.s1.moved.toFixed(1)} (attendu ${r.s1.expected.toFixed(1)}) en ${r.s1.ms} ms, enregistré puis rouvert.`] : []),
    "",
    "### Fichiers en argument (sans seuil)",
    "",
    autres.length === 0 ? "Aucun." : [tete, ...autres.map(ligne)].join("\n"),
    "",
    "### Mesures pdf-extraction et pdf-pose (ms)",
    "",
    ...r.fichiers.map((l) => `- ${l.fichier} : ${l.mesures.map((m) => `${m.name} ${m.ms}`).join(", ")}`),
    "",
    "### Tailles",
    "",
    `- Module Wasm principal : ${r.wasm ?? "dist absente"} o.`,
    `- Module formats : ${r.formats ?? "dist absente"} o.`,
  ].join("\n");
}

function ecrireSection(nom, texte) {
  const debut = `<!-- ${nom} -->`;
  const fin = `<!-- /${nom} -->`;
  let md = existsSync(RAPPORT) ? readFileSync(RAPPORT, "utf8") : ENTETE;
  if (!md.includes(debut)) md += `\n${debut}\n${fin}\n`;
  const i = md.indexOf(debut);
  const j = md.indexOf(fin, i);
  writeFileSync(RAPPORT, `${md.slice(0, i + debut.length)}\n${texte}\n${md.slice(j)}`);
  console.log(`rapport : ${RAPPORT} (section ${nom})`);
}

async function main() {
  const o = options(process.argv.slice(2));
  const usage = "usage : node scripts/essais/oh69-imports-word-navigateur.mjs [--libreoffice [--avant] [--rapport] [--captures] [--dist <dossier>] [fichier…]]";
  if (!o.libreoffice && (o.avant || o.rapport || o.captures || o.fichiers.length > 0)) {
    console.error(`${LABEL} : ÉCHEC — ${usage}`);
    return 1;
  }
  if (o.avant && o.captures) {
    console.error(`${LABEL} : ÉCHEC — les captures sont celles d'après (D33) : --captures sans --avant`);
    return 1;
  }
  const absents = o.fichiers.filter((f) => !existsSync(f));
  if (absents.length > 0) {
    console.error(`${LABEL} : ÉCHEC — fichiers absents : ${absents.join(", ")}`);
    return 1;
  }
  if (!existsSync(join(o.dist, "index.html"))) {
    console.error(`${LABEL} : ÉCHEC — ${o.dist}/index.html absent : lancer d'abord scripts/verifier.sh`);
    return 1;
  }
  if (!existsSync(CLI)) {
    console.error(`${LABEL} : ÉCHEC — apps/cli/dist absent : lancer d'abord scripts/verifier.sh (CLI construite)`);
    return 1;
  }
  if (o.libreoffice && !existsSync(OFFICE)) {
    console.error(`${LABEL} : outil absent — ${OFFICE} (cargo build -p roomboard-shell --bin roomboard-office, ou ROOMBOARD_OFFICE=…)`);
    return 2;
  }
  const pw = await loadPlaywright();
  if (!pw) {
    console.error(`${LABEL} : outil absent — Playwright introuvable (PLAYWRIGHT_MODULE=…)`);
    return 2;
  }
  const server = await serve({ headers: { "Content-Security-Policy": coqueCsp() }, dist: o.dist });
  const tmp = await mkdtemp(join(tmpdir(), "roomboard-oh69-"));
  const report = { sha: gitSha(), date: new Date().toISOString().slice(0, 10), charge: loadavg()[1].toFixed(1) };
  console.log(`sha ${report.sha} ; dist ${o.dist}`);
  let browser = null;
  try {
    try {
      browser = await pw.chromium.launch({ args: ["--no-sandbox"] });
    } catch (e) {
      console.error(`${LABEL} : outil absent — Chromium de Playwright : ${e instanceof Error ? e.message.split("\n")[0] : e}`);
      return 2;
    }
    const context = await browser.newContext({ viewport: VIEWPORT, deviceScaleFactor: o.libreoffice ? 2 : 1, hasTouch: true });
    const external = [];
    await context.route("**/*", (route) => {
      const u = new URL(route.request().url());
      if (u.hostname === "127.0.0.1") return route.continue();
      external.push(u.href);
      return route.abort();
    });
    const page = await context.newPage();
    const originals = [];
    const octets = [];
    const conv = new Map();
    let k = 0;
    const convert = o.libreoffice
      ? async (path) => {
          const r = convertir(path, join(tmp, `conv-${++k}`));
          conv.set(basename(path), r.ms);
          return r.pdf;
        }
      : async (path) => {
          const out = join(tmp, `conv-${++k}.pdf`);
          writeFileSync(out, basename(path) === "images.docx" ? await pdfScan(lib, solidPng(300, 400, [200, 200, 190])) : await pdfDiapos(lib, solidPng(200, 150, [40, 120, 200])));
          return out;
        };
    const coque = await installerCoqueSimulee(context, page, { convert, originals, octets, dir: tmp });
    const t = outils(page, coque, o.libreoffice ? 180000 : 30000);
    // Comme OG99 (og99-pdf-modifiable-navigateur.mjs:141) : panneau d'options replié avant le chargement.
    await foldOptions(page);
    await watchToasts(page); // OH73 : l'avis de fin d'import (document fait d'images) s'affiche dans la bulle
    await page.goto(`http://127.0.0.1:${server.address().port}/`);
    await page.waitForSelector("#stage");
    await frames(page);
    t.check((await t.attr("data-fichiers")) === "tauri", 'coque simulée : hôte tauri choisi (data-fichiers="tauri")');
    // K8 : les deux avis du dossier Documents refusé arrivent au démarrage ; attendus ici pour que les comptes d'avis des
    // scénarios (Échap : aucun message) ne les voient pas arriver en retard.
    await attendre(async () => coque.messages.filter((m) => m.startsWith(K8_NOTICE)).length >= 2, 10000, "avis K8 du démarrage");
    t.check(coque.messages.every((m) => m.startsWith(K8_NOTICE)), `démarrage : seuls les avis K8 (${coque.messages.length})`);
    if (o.libreoffice) await avecLibreOffice(page, coque, t, o, { tmp, conv, report, originals });
    else await parDefaut(page, coque, t, { tmp, originals, octets });
    t.check(coque.inconnues.length === 0, `aucune commande inconnue de la coque simulée${coque.inconnues.length > 0 ? ` : ${coque.inconnues.join(", ")}` : ""}`);
    t.check(t.errors.length === 0, `aucune erreur dans la page${t.errors.length > 0 ? ` : ${t.errors.join(" | ")}` : ""}`);
    if (external.length > 0) throw new Echec(`requêtes hors de 127.0.0.1 : ${external.join(", ")}`);
    report.wasm = sizeOf(o.dist, /^roomboard_wasm_bg.*\.wasm$/);
    report.formats = sizeOf(o.dist, /^roomboard_formats_wasm_bg.*\.wasm$/);
    if (o.rapport) ecrireSection(o.avant ? "avant" : "apres", section(report, o));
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
