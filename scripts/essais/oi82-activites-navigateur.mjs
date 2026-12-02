#!/usr/bin/env node
// Essai OI82 T16a (cadrage docs/plans/oi82-activites-socle-cadrage.md, § 6, S1, S2, S3, S6, S7, S9) : le socle des
// activités et le Quiz, au navigateur. Application construite (apps/web/dist) servie par le banc sous la CSP de la coque,
// Chromium headless de Playwright, contextes 2x (bureau 1280 × 900, iPad 820 × 1180 tactile). Évènements réels seulement
// (touchscreen.tap, souris, clavier, évènements tactiles du protocole) : aucun `dispatchEvent` ne simule un geste de
// l'utilisateur. Aucun réseau réel : toute requête hors du banc est coupée et fait échouer l'essai.
// S1 : un quiz de 5 questions par l'éditeur, chronomètre simulé (toucher 1 s, frappe 4 caractères par seconde, aperçu 5 s).
// S2 : jouer au doigt (juste, faux, score, Recommencer, Solution, plein écran et sa sortie, deux doigts).
// S3 : jouer au clavier (Entrée donne la main, chiffres, Ctrl+Z du jeu, Échap rend la main au tableau).
// S6 : enregistrer, rouvrir (réglages identiques, jeu reparti de zéro) ; activité inconnue intacte ; fichier d'avant le lot.
// S7 : export PDF de l'application, vue imprimable sans réponse marquée. S9 : iPad, cibles, poignée et bande hors du jeu.
// Coque : S2 rejoué sous le banc de la coque (http://tauri.localhost, `coqueCsp()`, amorce de bloc.rs).
// Les captures 2x vont dans un dossier temporaire, ou dans docs/design/captures/activites/ (préfixe quiz-) avec --captures (OJ11).
// Usage : node scripts/essais/oi82-activites-navigateur.mjs [--dist <build>] [--captures]
// Code de sortie : 0 réussi (`OI82 activités : OK`), 1 contrôle faux, 2 préparation impossible.
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DIST, Echec, ROOT, blocCsp, clickItem, coqueCsp, dossierCaptures, frames, item, loadPlaywright, serve, solidPng } from "./commun.mjs";
import { BIN, press, tapAt } from "./gestes.mjs";
import { activitePng, boardWithActivities, quiz, vraiFaux } from "./fabriques/activite.mjs";

const LABEL = "OI82 activités";
const HOST = "/bloc-hote.html";
const MARKER = '<meta name="roomboard-page" content="bloc-hote-v1">';
const NEWER = "Cette activité demande une version plus récente de RoomBoard.";
const SHOTS = dossierCaptures("docs", "design", "captures", "activites");
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const argv = process.argv.slice(2);
const dist = argv.includes("--dist") ? argv[argv.indexOf("--dist") + 1] : DIST;
let verifs = 0;
const check = (tag, cond, msg) => {
  if (!cond) throw new Echec(`${tag} : ${msg}`);
  verifs++;
  console.log(`${LABEL} · ok — ${tag} ${msg}`);
};
class Prepa extends Error {}

async function until(fn, ms, what) {
  const end = Date.now() + ms;
  for (;;) {
    let v = null;
    try {
      v = await fn();
    } catch (e) {
      if (!/detached|destroyed|Target closed|Execution context|not attached/.test(String(e))) throw e;
    }
    if (v) return v;
    if (Date.now() > end) throw new Echec(`délai dépassé (${ms} ms) : ${what}`);
    await wait(50);
  }
}

// --- Le quiz d'essai ---------------------------------------------------------------------------------------------------
const TITRE = "Les saisons et les animaux";
const ROWS = [
  { question: "Quelle couleur a le ciel ?", bonne: "Bleu", m1: "Vert", m2: "Rouge" },
  { question: "Combien de pattes a un chat ?", bonne: "Quatre", m1: "Deux", m2: "Six" },
  { question: "Quel animal miaule ?", bonne: "Le chat", m1: "Le chien", m2: "La vache" },
  { question: "Quel fruit est jaune ?", bonne: "Le citron", m1: "La fraise", m2: "La cerise" },
  { question: "Quelle saison suit l'hiver ?", bonne: "Le printemps", m1: "L'été", m2: "L'automne" },
];
const rowOf = (q) => ROWS.find((r) => r.question === q);
const fabriqueQuiz = (titre = TITRE) => quiz({ titre, consigne: "Choisis la bonne réponse.", lignes: ROWS.map((r) => ({ question: r.question, bonne: r.bonne, mauvaise1: r.m1, mauvaise2: r.m2 })) });

/** Tableau d'une activité à la taille de pose de l'application (960 × 600), centrée dans la vue de départ. */
function boardCentre(dir, nom, contenu, { w = 960, h = 600 } = {}) {
  const board = join(dir, nom);
  const png = join(dir, "centre", "activite.png");
  mkdirSync(join(dir, "centre"), { recursive: true });
  writeFileSync(png, activitePng(contenu, { w, h }));
  for (const args of [["new", board], ["import", board, png, "--at", "1010,560"]]) {
    const r = spawnSync("node", [BIN, ...args], { encoding: "utf8" });
    if (r.status !== 0) throw new Prepa(`roomboard ${args[0]} : code ${r.status} ${r.stdout}${r.stderr}`);
  }
  return board;
}

// --- Lectures --------------------------------------------------------------------------------------------------------
const attrOf = (page, name) => page.getAttribute("#stage", name);
const webRows = async (page) => JSON.parse((await page.getAttribute("#stage", "data-web")) || "[]");
const camera = async (page) => (await attrOf(page, "data-camera")).split(",").map(Number);
const focusApp = (page) =>
  page.evaluate(() => {
    const st = document.querySelector("#stage");
    if (!st.hasAttribute("tabindex")) st.setAttribute("tabindex", "-1");
    st.focus();
  });
const tabCount = (page) => page.locator('[role="tab"][data-tab]').count();
async function readyForShortcut(page) {
  await Promise.all(page.frames().map((f) => f.waitForLoadState("load", { timeout: 15000 }))).catch(() => undefined);
  await until(async () => {
    await focusApp(page);
    return page.evaluate(() => document.activeElement?.id === "stage" && document.querySelector("[data-web-sheet],[data-code-sheet],[data-panel],[data-activity-editor]") === null);
  }, 10000, "application prête");
}
/** Ouvre un fichier par Ctrl+O (sélecteur de fichiers) : un onglet de plus. */
async function openFile(page, file) {
  await readyForShortcut(page);
  const n = await tabCount(page);
  const chooser = page.waitForEvent("filechooser");
  await page.keyboard.press("ControlOrMeta+o");
  await (await chooser).setFiles(file);
  await until(async () => (await tabCount(page)) === n + 1, 15000, "fichier ouvert dans un onglet");
  await frames(page);
}
/** Cadre de jeu de la scène (le premier, ou celui dont le titre commence par `titre`). */
async function jeuFrame(page, titre = null) {
  const sel = titre === null ? "#stage .rb-web-host iframe" : `#stage .rb-web-host iframe[title^="${titre}"]`;
  const h = await page.waitForSelector(sel, { timeout: 20000 });
  return h.contentFrame();
}
const frameBox = (page) => page.evaluate(() => { const r = document.querySelector("#stage .rb-web-host iframe")?.getBoundingClientRect(); return r ? { x: r.x, y: r.y, width: r.width, height: r.height } : null; });
/** Attend que le Quiz soit dessiné (une question et ses réponses) et rend le cadre. */
async function jeuPret(page, titre = null) {
  const f = await jeuFrame(page, titre);
  await until(async () => (await f.locator(".rb-quiz-reponse").count()) === 3, 20000, "Quiz dessiné");
  return f;
}
const question = (f) => f.locator(".rb-quiz-question").textContent();
const rep = (f, texte) => f.locator(".rb-quiz-reponse").filter({ has: f.locator(".rb-quiz-texte", { hasText: new RegExp(`^${texte.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`) }) });
const textes = (f) => f.locator(".rb-quiz-texte").allTextContents();
/** Toucher réel au centre d'un élément (même mis à l'échelle par la caméra : boîte en px de page). */
async function tapIn(page, loc) {
  await loc.waitFor({ state: "visible", timeout: 15000 });
  const b = await loc.boundingBox();
  if (process.env.OI82_DEBUG) console.log("  tap", JSON.stringify(b), await page.evaluate(([x, y]) => { const e = document.elementFromPoint(x, y); return e ? `${e.tagName}.${e.className}` : "rien"; }, [b.x + b.width / 2, b.y + b.height / 2]), page.viewportSize(), await attrOf(page, "data-camera"), JSON.stringify(await frameBox(page)));
  await tapAt(page, b.x + b.width / 2, b.y + b.height / 2);
}
async function clickIn(page, loc) {
  const b = await loc.boundingBox();
  await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2);
  await frames(page);
}
const classes = (loc) => loc.evaluateAll((els) => els.map((e) => e.className));
const retour = async (f) => (await f.locator(".rb-act-retour").textContent()) ?? "";
const shot = (page, ctx, name) => page.screenshot({ path: join(SHOTS, `quiz-${ctx}-${name}.png`) });
const apart = (a, b) => a.x + a.width <= b.x + 0.5 || b.x + b.width <= a.x + 0.5 || a.y + a.height <= b.y + 0.5 || b.y + b.height <= a.y + 0.5;
const cliState = (file) => {
  const r = spawnSync("node", [BIN, "state", file], { encoding: "utf8" });
  if (r.status !== 0) throw new Echec(`roomboard state : code ${r.status} ${r.stderr}`);
  return JSON.parse(r.stdout);
};
/** Ce qui compte pour « à l'identique » : par élément, boîte, image (empreinte du PNG, donc son bloc `iTXt`) et activité. */
const identite = (st) => JSON.stringify(st.pages.map((p) => p.elements.map((e) => ({ kind: e.kind, transform: e.transform, image: e.image, activity: e.activity ?? null }))));
async function enregistre(page, tmp, nom) {
  const dl = page.waitForEvent("download");
  await page.keyboard.press("ControlOrMeta+s");
  const file = join(tmp, nom);
  await (await dl).saveAs(file);
  return file;
}

// --- Contexte et page ------------------------------------------------------------------------------------------------
function blocEnteteCoque() {
  const rs = readFileSync(join(ROOT, "crates", "roomboard-shell", "src", "bloc.rs"), "utf8");
  const fa = /BLOC_FRAME_ANCESTORS: &str = "([^"]+)"/.exec(rs)?.[1];
  const csp = /BLOC_CSP: &str = "([^"]+)"/.exec(rs)?.[1];
  if (!fa || !csp) throw new Prepa("bloc.rs : constantes introuvables");
  return `sandbox allow-scripts; frame-ancestors ${fa}; ${csp}`;
}
/** Page neuve. `coque` : banc de la coque (app sur http://tauri.localhost, amorce sur http://rbbloc.localhost). */
async function nouvellePage(browser, { base, nom, viewport, mobile, coque }) {
  const ctx = await browser.newContext({ viewport, deviceScaleFactor: 2, hasTouch: true, isMobile: mobile, acceptDownloads: true });
  const externes = [];
  const permis = coque ? ["tauri.localhost", "rbbloc.localhost"] : ["127.0.0.1"];
  await ctx.route("**/*", (r) => {
    const u = new URL(r.request().url());
    if (!permis.includes(u.hostname)) {
      externes.push(u.href);
      return r.abort();
    }
    if (!coque) return r.continue();
    if (u.origin === "http://tauri.localhost") {
      const f = join(dist, u.pathname === "/" ? "index.html" : u.pathname.slice(1));
      if (!f.startsWith(dist) || !existsSync(f) || f.endsWith("/")) return r.fulfill({ status: 404, body: "" });
      const ext = f.slice(f.lastIndexOf("."));
      const types = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css", ".wasm": "application/wasm", ".json": "application/json", ".svg": "image/svg+xml", ".png": "image/png" };
      return r.fulfill({ status: 200, headers: { "content-type": types[ext] ?? "application/octet-stream", "content-security-policy": coqueCsp() }, body: readFileSync(f) });
    }
    const body = readFileSync(join(dist, "bloc-hote.html"));
    if (u.pathname !== HOST || !body.includes(MARKER)) return r.fulfill({ status: 404, contentType: "text/plain", body: "" });
    return r.fulfill({ status: 200, headers: { "content-type": "text/html; charset=utf-8", "content-security-policy": blocEnteteCoque() }, body });
  });
  if (coque) await ctx.addInitScript(() => (window.__TAURI_INTERNALS__ = { convertFileSrc: (p, proto = "asset") => `http://${proto}.localhost/${encodeURIComponent(p)}` }));
  const page = await ctx.newPage();
  const erreurs = [];
  const dialogs = [];
  page.on("pageerror", (e) => erreurs.push(String(e)));
  page.on("console", (m) => {
    if (m.type() === "error" && !/Failed to load resource|ERR_/.test(m.text())) erreurs.push(m.text());
  });
  page.on("dialog", (d) => {
    // L'application annonce la fin d'un PDF par une alerte (« PDF exporté (1 page) ») : attendue, les autres comptent.
    if (!/^PDF exporté/.test(d.message())) dialogs.push(d.message());
    void d.dismiss();
  });
  // Le panneau d'options à gauche recouvre une partie de la scène (à 820 px, une partie du jeu posé au centre) : replié
  // d'avance, comme le fait l'enseignant qui veut jouer ; sinon un vrai toucher tombe sur le panneau, pas sur le jeu.
  await page.addInitScript(() => {
    if (window.top !== window) return; // les cadres de jeu sont isolés : pas de stockage
    for (const id of ["defaut", "simple"]) window.localStorage.setItem(`roomboard.ilot.${id}.options`, JSON.stringify({ collapsed: true }));
  });
  await page.goto(`${base}/?fichiers=repli`);
  await page.waitForSelector('#stage[data-ready="1"]', { timeout: 30000 });
  await frames(page);
  return { ctx, page, cdp: await ctx.newCDPSession(page), externes, erreurs, dialogs, nom };
}

// --- S1 : créer un quiz de cinq questions -----------------------------------------------------------------------------
async function s1(env) {
  const { page, nom } = env;
  const tag = `S1 ${nom} doigt`;
  let secondes = 0;
  const toucher = () => (secondes += 1);
  const taper = (t) => (secondes += t.length / 4);
  await press(page, "doigt", item("library"));
  toucher();
  await page.waitForSelector('[data-panel="library"]', { timeout: 15000 });
  await press(page, "doigt", '[data-lib="create-activity"]');
  toucher();
  await page.waitForSelector("[data-activity-editor]", { timeout: 15000 });
  check(tag, (await page.locator("[data-activity-type]").count()) >= 1, "« Créer une activité » ouvre l'éditeur sur « Choisir »");
  await shot(page, nom, "1-choisir");
  await press(page, "doigt", '[data-activity-type="quiz"]');
  toucher();
  await page.waitForSelector('[data-act="titre"]', { timeout: 15000 });
  // Remplir au clavier : un toucher pour entrer dans le titre, un autre dans la première case, puis Entrée de case en case.
  await tapIn(page, page.locator('[data-act="titre"]'));
  toucher();
  await page.keyboard.type(TITRE);
  taper(TITRE);
  await tapIn(page, page.locator('[data-act-cell="question"]').first());
  toucher();
  for (let i = 0; i < ROWS.length; i++) {
    const r = ROWS[i];
    for (const t of [r.question, r.bonne, r.m1, r.m2]) {
      await page.keyboard.type(t);
      taper(t);
      await page.keyboard.press("Enter");
      secondes += 0.25;
    }
    if (i < ROWS.length - 1) {
      await page.keyboard.press("Enter"); // case « autre mauvaise réponse » vide : on passe à la ligne suivante
      secondes += 0.25;
    }
  }
  check(tag, (await page.locator("tr[data-act-row]").count()) >= ROWS.length, `cinq lignes remplies au clavier (${ROWS.length} questions)`);
  // Aperçu : joué dans le cadre de l'éditeur, mis à jour 400 ms après la dernière frappe ; lecture de l'aperçu : 5 s.
  const prev = await until(async () => {
    const h = await page.$("[data-activity-editor] iframe.rb-activity-preview");
    const f = h ? await h.contentFrame() : null;
    return f !== null && (await f.locator(".rb-quiz-reponse").count()) === 3 ? f : null;
  }, 15000, "aperçu du Quiz dessiné");
  secondes += 5;
  const qApercu = await question(prev);
  check(tag, ROWS.some((r) => r.question === qApercu), `l'aperçu joue le quiz : « ${qApercu} »`);
  check(tag, (await prev.locator(".rb-act-titre").textContent()) === TITRE, "l'aperçu montre le titre saisi");
  // Jugement 2 : l'aperçu est vu en entier (cadre dans la fenêtre, jeu sans défilement ni rognage dans le cadre).
  await page.locator("[data-activity-editor] iframe.rb-activity-preview").scrollIntoViewIfNeeded(); // iPad : l'aperçu est sous la liste
  const cadreApercu = await page.evaluate(() => { const r = document.querySelector("[data-activity-editor] iframe.rb-activity-preview").getBoundingClientRect(); return { top: r.top, bottom: r.bottom, vh: innerHeight }; });
  const dansApercu = await prev.evaluate(() => {
    const cibles = [...document.querySelectorAll(".rb-act-titre, .rb-quiz-reponse, .rb-act-barre button")].filter((e) => e.getClientRects().length > 0);
    const dehors = cibles.filter((e) => { const b = e.getBoundingClientRect(); return b.top < -0.5 || b.bottom > innerHeight + 0.5; });
    return { scroll: document.scrollingElement.scrollTop, defile: document.scrollingElement.scrollHeight > innerHeight + 1, dehors: dehors.length, n: cibles.length, h: innerHeight };
  });
  const apercu = { ...cadreApercu, ...dansApercu };
  check(tag, apercu.top >= -0.5 && apercu.bottom <= apercu.vh + 0.5 && apercu.scroll === 0 && !apercu.defile && apercu.dehors === 0 && apercu.n >= 6, `aperçu entier : cadre ${Math.round(apercu.top)}–${Math.round(apercu.bottom)} sur ${apercu.vh} px, ${apercu.n} cibles du jeu dedans, sans défilement (${JSON.stringify(apercu)})`);
  await shot(page, nom, "2-editeur");
  await press(page, "doigt", '[data-act="place"]');
  toucher();
  await page.waitForSelector("[data-activity-editor]", { state: "detached", timeout: 15000 });
  await frames(page);
  const f = await jeuPret(page);
  const n = Math.round(secondes);
  console.log(`S1 chrono : ${n} s${nom === "bureau" ? "" : ` (${nom})`}`);
  check(tag, n < 120, `chronomètre simulé ${n} s < 120 s (${ROWS.length} questions, frappe à 4 caractères par seconde)`);
  const rows = await webRows(page);
  check(tag, rows.length === 1 && rows[0].activity === true && rows[0].known === true && rows[0].play === true && rows[0].state === "actif", `activité posée, connue, en jeu (${JSON.stringify(rows[0])})`);
  check(tag, (await attrOf(page, "data-elements")) === "1", "un seul élément posé dans le tableau");
  const b = await frameBox(page);
  const st = await page.locator("#stage").boundingBox();
  check(tag, Math.abs(b.x + b.width / 2 - (st.x + st.width / 2)) < 120 && Math.abs(b.y + b.height / 2 - (st.y + st.height / 2)) < 120, `l'activité est au centre de la vue (écart ${Math.round(b.x + b.width / 2 - (st.x + st.width / 2))}, ${Math.round(b.y + b.height / 2 - (st.y + st.height / 2))} px)`);
  check(tag, (await f.locator(".rb-act-titre").textContent()) === TITRE, "le jeu du tableau porte le titre saisi");
  // Ctrl+Z retire la pose en une étape (focus rendu au tableau), puis Ctrl+Maj+Z la rend.
  await focusApp(page);
  await page.keyboard.press("ControlOrMeta+z");
  await until(async () => (await attrOf(page, "data-elements")) === "0", 5000, "Ctrl+Z retire l'activité");
  check(tag, (await page.locator("#stage .rb-web-host iframe").count()) === 0, "Ctrl+Z retire la pose en une étape (plus aucun cadre)");
  await page.keyboard.press("ControlOrMeta+Shift+z");
  await until(async () => (await attrOf(page, "data-elements")) === "1", 5000, "Ctrl+Maj+Z rend l'activité");
  await jeuPret(page);
  check(tag, true, "Ctrl+Maj+Z rend l'activité, jouable");
  return rows[0].id;
}

// --- S2 : jouer au doigt ----------------------------------------------------------------------------------------------
async function s2(env, { souris = false, captures = true } = {}) {
  const { page, cdp, nom } = env;
  const tag = `S2 ${nom} doigt`;
  const f = await jeuPret(page);
  const maj = (id) => `${id}`;
  void maj;
  if (captures) await shot(page, nom, "3-jeu");
  const resultat = [];
  // Cinq questions : juste, faux, juste, juste, faux : « 3 sur 5 ».
  const plan = [true, false, true, true, false];
  for (let k = 0; k < plan.length; k++) {
    const q = await question(f);
    const r = rowOf(q);
    check(tag, r !== undefined, `question ${k + 1} : « ${q} »`);
    const voulue = plan[k] ? r.bonne : r.m1;
    const loc = rep(f, voulue);
    if (souris && k === 0) await clickIn(page, loc);
    else await tapIn(page, loc);
    await until(async () => (await loc.evaluate((e) => /rb-act-(juste|faux)/.test(e.className))), 5000, "réponse fixée");
    const cl = (await classes(loc))[0];
    if (plan[k]) {
      check(tag, /rb-act-juste/.test(cl) && (await loc.locator(".rb-act-marque path").first().getAttribute("d")) === "M20 6 9 17l-5-5" && (await retour(f)) === "Juste", `${souris && k === 0 ? "clic de souris : " : ""}bonne réponse « ${r.bonne} » : coche verte, « Juste »`);
      if (captures && k === 0) await shot(page, nom, "4-juste");
    } else {
      const bonne = rep(f, r.bonne);
      check(tag, /rb-act-faux/.test(cl) && (await loc.locator(".rb-act-marque path").first().getAttribute("d")) === "M18 6 6 18" && /rb-act-solution/.test((await classes(bonne))[0]) && (await retour(f)) === "Faux", `mauvaise réponse « ${r.m1} » : croix, la bonne « ${r.bonne} » s'allume, « Faux »`);
      if (captures && k === 1) await shot(page, nom, "5-faux");
    }
    // Réponse fixée : un second toucher sur une autre réponse ne change rien.
    const autre = rep(f, plan[k] ? r.m2 : r.m2);
    if (k < plan.length - 1) {
      await tapIn(page, autre);
      check(tag, !/rb-act-(juste|faux)/.test((await classes(autre))[0]), "réponse fixée : un autre toucher ne la change pas");
      await tapIn(page, f.locator('[data-act="suivant"]'));
      await until(async () => (await question(f)) !== q, 5000, "question suivante");
    }
    resultat.push(plan[k]);
  }
  await until(async () => (await f.locator(".rb-act-score").textContent()) === "3 sur 5", 5000, "score final");
  check(tag, (await f.locator(".rb-act-score").textContent()) === "3 sur 5", "fin de partie : le jeu dit « 3 sur 5 »");
  await until(async () => (await page.locator("#stage .rb-web-score").first().textContent()) === "Score : 3 / 5", 5000, "bande du tableau");
  check(tag, (await page.locator("#stage .rb-web-score").first().textContent()) === "Score : 3 / 5", "la bande du tableau dit « Score : 3 / 5 »");
  if (captures) await shot(page, nom, "6-score");
  // Recommencer : la partie repart de zéro.
  await tapIn(page, f.locator('[data-act="recommencer"]'));
  await until(async () => (await f.locator(".rb-act-score").textContent()) === "", 5000, "partie recommencée");
  check(tag, (await retour(f)) === "" && (await f.locator(".rb-quiz-reponse").count()) === 3 && !(await f.evaluate(() => document.querySelector("main").classList.contains("rb-act-fini"))), "« Recommencer » repart de zéro (score effacé, question neuve)");
  // Solution.
  await tapIn(page, f.locator('[data-act="solution"]'));
  const q0 = rowOf(await question(f));
  await until(async () => (await f.locator(".rb-act-solution").count()) === 1, 5000, "solution montrée");
  check(tag, /rb-act-solution/.test((await classes(rep(f, q0.bonne)))[0]) && (await f.locator('[data-act="solution"]').textContent()) === "Cacher la solution", "« Montrer la solution » allume la bonne réponse et propose « Cacher la solution »");
  if (captures) await shot(page, nom, "7-solution");
  await tapIn(page, f.locator('[data-act="solution"]'));
  await until(async () => (await f.locator(".rb-act-solution").count()) === 0, 5000, "solution cachée");
  check(tag, (await f.locator('[data-act="solution"]').textContent()) === "Montrer la solution", "« Cacher la solution » l'éteint");
  // Plein écran : le bouton du jeu l'ouvre et le ferme ; le bouton du tableau, hors du cadre, le ferme aussi.
  await tapIn(page, f.locator('[data-act="plein-ecran"]'));
  await until(async () => (await webRows(page))[0].full === true, 5000, "plein écran");
  const vp = page.viewportSize();
  const fb = await frameBox(page);
  check(tag, Math.abs(fb.width - vp.width) < 2 && Math.abs(fb.height - vp.height) < 2, `plein écran : le jeu couvre la scène (${Math.round(fb.width)} × ${Math.round(fb.height)} px)`);
  if (captures) await shot(page, nom, "8-plein-ecran");
  // En plein écran, la sortie est le bouton du tableau (hors du cadre) : le bouton du jeu s'efface, sans doublon.
  check(tag, await f.locator('[data-act="plein-ecran"]').evaluate((b) => b.hidden === true), "en plein écran, le bouton du jeu s'efface (la sortie est celle du tableau)");
  await tapIn(page, page.locator("button.rb-act-quit:not([hidden])"));
  await until(async () => (await webRows(page))[0].full === false, 5000, "sortie par le bouton du tableau");
  check(tag, true, "le bouton du tableau, hors du cadre, rend aussi le plein écran");
  // Deux doigts sur une réponse : la caméra bouge, aucun coup n'est joué.
  const cam0 = await camera(page);
  const c = await (await f.locator(".rb-quiz-reponse").nth(1)).boundingBox();
  const p1 = { x: Math.round(c.x + c.width * 0.3), y: Math.round(c.y + c.height / 2) };
  const p2 = { x: Math.round(c.x + c.width * 0.7), y: Math.round(c.y + c.height / 2) };
  await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ ...p1, id: 1 }] });
  await wait(120);
  await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ ...p1, id: 1 }, { ...p2, id: 2 }] });
  for (let i = 1; i <= 10; i++) {
    await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x: p1.x - i * 4, y: p1.y + i * 6, id: 1 }, { x: p2.x + i * 4, y: p2.y + i * 6, id: 2 }] });
  }
  await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  await wait(400);
  await frames(page);
  const cam1 = await camera(page);
  check(tag, Math.abs(cam1[1] - cam0[1]) > 5 || Math.abs(cam1[2] - cam0[2]) > 5 || Math.abs(cam1[0] - cam0[0]) > 0.01, `deux doigts sur une réponse : la caméra bouge (${cam0.join(",")} vers ${cam1.join(",")})`);
  check(tag, (await f.locator(".rb-act-juste, .rb-act-faux").count()) === 0 && (await retour(f)) === "", "deux doigts : aucun coup joué par le jeu");
  void resultat;
}

// --- S3 : jouer au clavier ---------------------------------------------------------------------------------------------
async function s3(env) {
  const { page, nom } = env;
  const tag = `S3 ${nom} clavier`;
  const f = await jeuPret(page);
  // Choisir l'activité par le clavier : focus sur le titre de la bande, Entrée.
  await press(page, "clavier", "#stage .rb-web-band .rb-web-title");
  await until(async () => (await attrOf(page, "data-selection")) === "1", 5000, "activité choisie");
  check(tag, (await webRows(page))[0].play === true, "activité choisie au clavier (titre de la bande, Entrée), toujours en jeu");
  await focusApp(page);
  const tool0 = await attrOf(page, "data-tool");
  const focusJeu = () => f.evaluate(() => document.activeElement?.className ?? "");
  await page.keyboard.press("Enter");
  await until(async () => /rb-quiz-reponse/.test(await focusJeu()), 8000, "le jeu a la main");
  check(tag, /rb-quiz-reponse/.test(await focusJeu()), "Entrée sur l'activité choisie : le jeu a la main (focus sur la première réponse)");
  const premier = await f.evaluate(() => [...document.querySelectorAll(".rb-quiz-reponse")].indexOf(document.activeElement));
  await page.keyboard.press("ArrowDown");
  check(tag, (await f.evaluate(() => [...document.querySelectorAll(".rb-quiz-reponse")].indexOf(document.activeElement))) === premier + 1, "la flèche bas passe à la réponse suivante");
  await page.keyboard.press("t");
  check(tag, (await attrOf(page, "data-tool")) === tool0, `la touche T ne choisit pas l'outil Texte pendant le jeu (outil « ${tool0} »)`);
  // Un chiffre répond : la bonne (Q1), Entrée passe ; une mauvaise (Q2), Ctrl+Z du jeu l'annule, puis la bonne.
  const chiffre = async (texte) => String((await textes(f)).indexOf(texte) + 1);
  let q = await question(f);
  let r = rowOf(q);
  await page.keyboard.press(await chiffre(r.bonne));
  await until(async () => (await retour(f)) === "Juste", 5000, "juste au clavier");
  check(tag, /rb-act-juste/.test((await classes(rep(f, r.bonne)))[0]), `le chiffre de « ${r.bonne} » répond juste`);
  await page.keyboard.press("Enter");
  await until(async () => (await question(f)) !== q, 5000, "Entrée passe à la suivante");
  check(tag, true, "Entrée passe à la question suivante");
  q = await question(f);
  r = rowOf(q);
  await page.keyboard.press(await chiffre(r.m1));
  await until(async () => (await retour(f)) === "Faux", 5000, "faux au clavier");
  check(tag, /rb-act-faux/.test((await classes(rep(f, r.m1)))[0]), `le chiffre de « ${r.m1} » répond faux`);
  const hist0 = await attrOf(page, "data-elements");
  await page.keyboard.press("ControlOrMeta+z");
  await until(async () => (await retour(f)) === "", 5000, "coup annulé");
  check(tag, (await f.locator(".rb-act-juste, .rb-act-faux").count()) === 0 && (await attrOf(page, "data-elements")) === hist0, "Ctrl+Z du jeu annule le dernier coup, le tableau ne bouge pas");
  await page.keyboard.press(await chiffre(r.bonne));
  await until(async () => (await retour(f)) === "Juste", 5000, "juste après l'annulation");
  await page.keyboard.press("Enter");
  await until(async () => (await question(f)) !== q, 5000, "question 3");
  // R puis « Oui » : on recommence.
  await page.keyboard.press("r");
  await until(async () => (await f.locator('[data-act="confirmer"]').count()) === 1 && (await f.locator('[data-act="confirmer"]').isVisible()), 5000, "confirmation");
  check(tag, (await f.locator(".rb-act-confirmer-texte").textContent()) === "Tout recommencer ?", "R demande « Tout recommencer ? »");
  await page.keyboard.press("Enter");
  await until(async () => (await f.locator('[data-act="confirmer"]').count()) === 0 && (await f.locator(".rb-act-confirmer").isHidden()), 5000, "recommencé");
  check(tag, (await retour(f)) === "" && /rb-quiz-reponse/.test(await focusJeu()), "Entrée sur « Oui, recommencer » repart de zéro, le focus sur la première réponse");
  // Échap rend la main : l'activité reste choisie et en jeu, le raccourci du tableau repart ; Entrée la reprend.
  await page.keyboard.press("Escape");
  await until(async () => (await page.evaluate(() => document.activeElement?.id)) === "stage", 5000, "main rendue au tableau");
  check(tag, (await attrOf(page, "data-selection")) === "1" && (await webRows(page))[0].play === true, "Échap rend la main au tableau : l'activité reste choisie et en jeu");
  await page.keyboard.press("Enter");
  await until(async () => /rb-quiz-reponse/.test(await focusJeu()), 8000, "main reprise");
  check(tag, true, "Entrée reprend la main sur l'activité choisie");
  await page.keyboard.press("Escape");
  await until(async () => (await page.evaluate(() => document.activeElement?.id)) === "stage", 5000, "main rendue de nouveau");
  await page.keyboard.press("t");
  await until(async () => (await attrOf(page, "data-tool")) !== tool0, 5000, "raccourci du tableau");
  check(tag, (await attrOf(page, "data-tool")) === "text", `la main rendue, T choisit l'outil Texte (« ${await attrOf(page, "data-tool")} »)`);
  await page.keyboard.press("v");
  // Le jeu n'a créé aucune étape : un seul Ctrl+Z du tableau retire l'activité posée.
  await page.keyboard.press("ControlOrMeta+z");
  await until(async () => (await attrOf(page, "data-elements")) === "0", 5000, "Ctrl+Z du tableau");
  check(tag, true, "le jeu n'a créé aucune étape du tableau : un Ctrl+Z retire l'activité");
  await page.keyboard.press("ControlOrMeta+Shift+z");
  await until(async () => (await attrOf(page, "data-elements")) === "1", 5000, "activité rendue");
  await jeuPret(page);
}

// --- S9 : iPad -------------------------------------------------------------------------------------------------------
async function s9(env) {
  const { page } = env;
  const tag = "S9 ipad doigt";
  const f = await jeuPret(page);
  const cam = (await camera(page))[0];
  const hauteurs = await f.locator(".rb-quiz-reponse").evaluateAll((els) => els.map((e) => e.getBoundingClientRect().height));
  check(tag, hauteurs.length === 3 && hauteurs.every((h) => h >= 64), `réponses du jeu de 64 px au moins (${hauteurs.map((h) => Math.round(h)).join(", ")} px dans le jeu, zoom du tableau ${cam.toFixed(2)})`);
  const boutons = await f.locator(".rb-act-barre button:visible").evaluateAll((els) => els.map((e) => e.getBoundingClientRect().height));
  check(tag, boutons.length >= 3 && boutons.every((h) => h >= 48), `boutons du jeu de 48 px au moins (${boutons.map((h) => Math.round(h)).join(", ")})`);
  const fb = await frameBox(page);
  // Bloquant du jugement 2 : tout le jeu et ses boutons tiennent dans le cadre posé (656 × 410 px), sans défilement.
  const dedans = await f.locator(".rb-quiz-reponse, .rb-act-barre button:visible").evaluateAll((els) => els.map((e) => { const r = e.getBoundingClientRect(); return [r.top, r.bottom, r.left, r.right]; }));
  const vh = await f.locator("html").evaluate(() => [innerHeight, innerWidth]);
  check(tag, dedans.length >= 6 && dedans.every(([t, b, l, r]) => t >= -0.5 && b <= vh[0] + 0.5 && l >= -0.5 && r <= vh[1] + 0.5), `toutes les réponses et les boutons du jeu sont dans le cadre de ${Math.round(vh[1])} × ${Math.round(vh[0])} px (${dedans.length} cibles : ${JSON.stringify(dedans.map((d) => d.map(Math.round)))})`);
  const band = await page.locator("#stage .rb-web-band").first().boundingBox();
  const grip = await page.locator("#stage .rb-web-band .rb-web-grip").first().boundingBox();
  check(tag, apart(band, fb) && apart(grip, fb), `la bande et la poignée sont hors du cadre de jeu (bande ${Math.round(band.y)}–${Math.round(band.y + band.height)}, jeu ${Math.round(fb.y)}–${Math.round(fb.y + fb.height)})`);
  check(tag, grip.width >= 44 && grip.height >= 44, `la poignée est une cible de ${Math.round(grip.width)} × ${Math.round(grip.height)} px`);
}

/** L'éditeur à 820 px : l'aperçu passe sous la liste, chaque cible mesure 48 px au moins. Ouvre puis ferme l'éditeur. */
async function s9Editeur(env) {
  const { page, nom } = env;
  const tag = "S9 ipad doigt";
  await press(page, "doigt", item("library"));
  await page.waitForSelector('[data-panel="library"]', { timeout: 15000 });
  await press(page, "doigt", '[data-lib="create-activity"]');
  await page.waitForSelector("[data-activity-editor]", { timeout: 15000 });
  const petites = await page.locator("[data-activity-editor]").evaluate((root) =>
    [...root.querySelectorAll("button, input, summary")]
      .map((e) => ({ e, r: e.getBoundingClientRect() }))
      .filter(({ r }) => r.width > 0 && r.height > 0)
      .filter(({ r }) => r.height < 48 || r.width < 48)
      .map(({ e, r }) => `${e.tagName}.${e.className || e.getAttribute("data-act") || ""} ${Math.round(r.width)}×${Math.round(r.height)}`));
  check(tag, petites.length === 0, `éditeur, étape « Choisir » : chaque cible mesure 48 px au moins (${petites.join(" ; ") || "aucune trop petite"})`);
  await press(page, "doigt", '[data-activity-type="quiz"]');
  await page.waitForSelector('[data-act="titre"]', { timeout: 15000 });
  await tapIn(page, page.locator('[data-act-cell="question"]').first());
  await page.keyboard.type("Une question ?");
  await page.keyboard.press("Enter");
  await page.keyboard.type("Oui");
  await page.keyboard.press("Enter");
  await page.keyboard.type("Non");
  await until(async () => (await page.locator("[data-activity-editor] iframe.rb-activity-preview").count()) === 1, 10000, "aperçu");
  const tab = await page.locator('[data-act="table"]').boundingBox();
  const prev = await page.locator(".rb-activity-try").boundingBox();
  const vp = page.viewportSize();
  check(tag, prev.y >= tab.y + tab.height - 0.5 && prev.x + prev.width <= vp.width + 0.5, `éditeur à ${vp.width} px : l'aperçu passe sous la liste (liste jusqu'à ${Math.round(tab.y + tab.height)}, aperçu dès ${Math.round(prev.y)})`);
  const trop = await page.locator("[data-activity-editor]").evaluate((root) =>
    [...root.querySelectorAll("button, input, summary")]
      .map((e) => ({ e, r: e.getBoundingClientRect() }))
      .filter(({ r }) => r.width > 0 && r.height > 0)
      .filter(({ r }) => r.height < 48 || r.width < 48)
      .map(({ e, r }) => `${e.tagName}.${e.className || ""} ${Math.round(r.width)}×${Math.round(r.height)}`));
  check(tag, trop.length === 0, `éditeur, étape « Remplir » : chaque cible mesure 48 px au moins (${trop.join(" ; ") || "aucune trop petite"})`);
  await shot(page, nom, "2-editeur-ipad-ligne");
  await press(page, "doigt", '[data-act="cancel"]');
  await page.waitForSelector("[data-act=\"leave\"]", { timeout: 5000 });
  await press(page, "doigt", '[data-act="leave"]');
  await page.waitForSelector("[data-activity-editor]", { state: "detached", timeout: 10000 });
  await frames(page);
}

// --- S6 : enregistrer, rouvrir -----------------------------------------------------------------------------------------
async function s6(env, tmp) {
  const { page, nom } = env;
  const tag = `S6 ${nom} doigt`;
  // Jouer à moitié : deux réponses, enregistrer.
  let f = await jeuPret(page);
  for (let k = 0; k < 2; k++) {
    const q = await question(f);
    await tapIn(page, rep(f, rowOf(q).bonne));
    await until(async () => (await retour(f)) === "Juste", 5000, "juste");
    if (k === 0) {
      await tapIn(page, f.locator('[data-act="suivant"]'));
      await until(async () => (await question(f)) !== q, 5000, "suivante");
    }
  }
  check(tag, (await f.locator(".rb-act-juste").count()) === 1, "partie jouée à moitié (une question faite, la deuxième répondue)");
  await focusApp(page);
  const avant = await enregistre(page, tmp, `s6-${nom}-avant.roomboard`);
  const stA = cliState(avant);
  check(tag, stA.pages[0].elements.length === 1 && stA.pages[0].elements[0].activity?.model === "quiz" && stA.pages[0].elements[0].activity.rows === ROWS.length, `fichier enregistré : activité Quiz de ${ROWS.length} lignes (${JSON.stringify(stA.pages[0].elements[0].activity)})`);
  check(tag, !/juste|faux|score/i.test(JSON.stringify(stA.pages[0].elements[0].activity)), "aucun état de jeu dans l'activité enregistrée (ni coup, ni score)");
  // Rouvrir : nouvel onglet, jeu de zéro, mêmes réglages, mêmes octets.
  await openFile(page, avant);
  f = await jeuPret(page);
  check(tag, (await retour(f)) === "" && (await f.locator(".rb-act-juste, .rb-act-faux").count()) === 0 && (await f.locator(".rb-act-score").textContent()) === "", "fichier rouvert : le jeu repart de zéro (aucun coup, aucun score)");
  check(tag, (await f.locator(".rb-act-titre").textContent()) === TITRE && (await f.locator(".rb-act-consigne").textContent()) === "Choisis la bonne réponse.", "fichier rouvert : titre et consigne identiques");
  await focusApp(page);
  const apres = await enregistre(page, tmp, `s6-${nom}-apres.roomboard`);
  check(tag, identite(cliState(apres)) === identite(stA), "réglages identiques : `state` de la CLI égal avant et après la réouverture (empreinte du PNG comprise)");
  const onglets = await tabCount(page);
  void onglets;
}

/** Activités inconnues et fichier d'avant le lot, par la fabrique. */
async function s6Inconnues(env, tmp) {
  const { page, nom } = env;
  const tag = `S6 ${nom} doigt`;
  const BINGO = { v: 1, type: "activite", modele: "bingo", version: 1, settings: [{ name: "titre", kind: "texte", value: "Le loto" }] };
  const LIGNE = { question: "q", bonne: "a", mauvaise1: "b" };
  const board = boardWithActivities(tmp, `inconnues-${nom}.roomboard`, [BINGO, quiz({ titre: "Futur", version: 99, lignes: [LIGNE] })]);
  const stA = cliState(board);
  await openFile(page, board);
  await until(async () => (await webRows(page)).length === 2, 20000, "deux activités inconnues dans data-web");
  const notes = await page.locator("#stage .rb-web-note").allTextContents();
  check(tag, notes.filter((t) => t === NEWER).length === 2, `type inconnu et version 99 : chacun dit « ${NEWER} »`);
  check(tag, (await page.locator("#stage .rb-web-host iframe").count()) === 0, "inconnues : aucun cadre, rien n'est lancé");
  // Choisir l'une par sa bande, comme l'enseignant : ni « Image », ni pot, ni « Modifier l'activité ».
  const titre = page.locator("#stage .rb-web-band").last().locator(".rb-web-title");
  await tapIn(page, titre);
  await until(async () => (await attrOf(page, "data-selection")) !== "0", 5000, "inconnue choisie").catch(async (e) => {
    const b = await titre.boundingBox();
    throw new Echec(`${e.message} (titre ${JSON.stringify(b)}, au point ${await page.evaluate(([x, y]) => { const el = document.elementFromPoint(x, y); return el ? `${el.tagName}.${el.className}` : "rien"; }, [b.x + b.width / 2, b.y + b.height / 2])}, bandes ${await page.evaluate(() => [...document.querySelectorAll("#stage .rb-web-band")].map((x) => JSON.stringify(x.getBoundingClientRect()) + x.hidden).join(" ; "))})`);
  });
  const barre = await page.locator("[data-object-bar] [data-selection-action]").evaluateAll((els) => els.map((e) => `${e.getAttribute("data-selection-action")}|${e.getAttribute("aria-label") ?? ""}`));
  check(tag, barre.length > 0 && !barre.some((t) => /^(image|edit-block|edit-activity|fill|pot)\b/.test(t) || /\bImage\b|\bpot\b/i.test(t.split("|")[1])), `inconnue choisie : ni « Image », ni pot, ni « Modifier l'activité » (${barre.map((t) => t.split("|")[0]).join(", ")})`);
  await focusApp(page);
  const saved = await enregistre(page, tmp, `inconnues-${nom}-apres.roomboard`);
  check(tag, identite(cliState(saved)) === identite(stA), "enregistré puis relu : le bloc `roomboard-activite` des deux inconnues est intact (même empreinte, même `state`)");
  // Fichier d'avant le lot : une image ordinaire, ni bloc ni cadre, identique après un aller-retour.
  const ancien = join(tmp, `ancien-${nom}.roomboard`);
  const png = join(tmp, "image.png");
  writeFileSync(png, solidPng(300, 200, [200, 80, 40]));
  for (const args of [["new", ancien], ["import", ancien, png, "--at", "400,300"]]) {
    const r = spawnSync("node", [BIN, ...args], { encoding: "utf8" });
    if (r.status !== 0) throw new Echec(`roomboard ${args[0]} : code ${r.status} ${r.stderr}`);
  }
  const stO = cliState(ancien);
  await openFile(page, ancien);
  await until(async () => (await attrOf(page, "data-elements")) === "1", 15000, "image ordinaire ouverte");
  check(tag, (await page.locator("#stage .rb-web-host iframe").count()) === 0 && (await attrOf(page, "data-web")) === "[]", "fichier d'avant le lot : image ordinaire, ni cadre ni bande d'activité");
  await focusApp(page);
  const rendu = await enregistre(page, tmp, `ancien-${nom}-apres.roomboard`);
  check(tag, identite(cliState(rendu)) === identite(stO), "fichier d'avant le lot : `state` identique après l'aller-retour");
}

// --- S7 : exporter en PDF -----------------------------------------------------------------------------------------------
/** Pixels (RVB) de la page `n` du PDF à `ppp` points par pouce : { w, h, data }. */
function rasterPdf(pdf, n, ppp, dir) {
  const root = join(dir, `s7-${n}-${ppp}`);
  const r = spawnSync("pdftoppm", ["-r", String(ppp), "-f", String(n), "-l", String(n), "-singlefile", pdf, root], { encoding: "utf8" });
  if (r.status !== 0) throw new Echec(`pdftoppm page ${n} : ${r.stderr.slice(0, 200)}`);
  const buf = readFileSync(`${root}.ppm`);
  const m = /^P6\s+(\d+)\s+(\d+)\s+255\s/.exec(buf.subarray(0, 40).toString("latin1"));
  return { w: Number(m[1]), h: Number(m[2]), data: buf.subarray(m[0].length) };
}
/** Le PDF de l'application porte, à la place de l'activité, sa vue imprimable : texte noir sur blanc, jamais la couleur
 *  « juste » (#27AE60) ni « faux » (#C0392B), jamais le vert plein de la carte vide. Le PDF de l'application est une page
 *  d'images : la vue se lit donc aux pixels de la boîte de l'élément. */
async function s7(env, tmp) {
  const { page, nom } = env;
  const tag = `S7 ${nom} doigt`;
  await focusApp(page);
  const fichier = await enregistre(page, tmp, `s7-${nom}.roomboard`);
  const st = cliState(fichier);
  const el = st.pages[0].elements[0];
  check(tag, st.pages[0].elements.length === 1 && el.activity?.model === "quiz", "la page à exporter porte le Quiz posé par l'éditeur");
  await frames(page);
  const dl = page.waitForEvent("download");
  await clickItem(page, "export-pdf");
  const pdf = join(tmp, `activites-${nom}.pdf`);
  await (await dl).saveAs(pdf);
  const info = spawnSync("pdfinfo", [pdf], { encoding: "utf8" }).stdout;
  check(tag, /Pages:\s+1/.test(info), "PDF de l'application : un PDF d'une page");
  const r = rasterPdf(pdf, 1, 72, tmp);
  const k = r.w / st.pages[0].page.width;
  const x0 = Math.round(el.transform[4] * k);
  const y0 = Math.round(el.transform[5] * k);
  const x1 = Math.min(r.w, Math.round((el.transform[4] + el.image.w) * k));
  const y1 = Math.min(r.h, Math.round((el.transform[5] + el.image.h) * k));
  let total = 0;
  let encre = 0;
  let sombre = 0;
  let juste = 0;
  let faux = 0;
  let vert = 0;
  const near = (v, c) => Math.abs(v[0] - c[0]) < 40 && Math.abs(v[1] - c[1]) < 40 && Math.abs(v[2] - c[2]) < 40;
  for (let y = y0; y < y1; y++) {
    for (let x = x0; x < x1; x++) {
      const o = 3 * (y * r.w + x);
      const v = [r.data[o], r.data[o + 1], r.data[o + 2]];
      total++;
      if (v[0] < 245 || v[1] < 245 || v[2] < 245) encre++;
      if (v[0] < 110 && v[1] < 110 && v[2] < 110) sombre++;
      if (near(v, [0x27, 0xae, 0x60])) juste++;
      if (near(v, [0xc0, 0x39, 0x2b])) faux++;
      if (near(v, [30, 160, 90])) vert++;
    }
  }
  check(tag, total > 10000 && encre / total > 0.01 && encre / total < 0.5, `la boîte de l'activité porte une vue imprimable (${((100 * encre) / total).toFixed(1)} % de pixels non blancs, pas un aplat)`);
  check(tag, sombre / total > 0.003, `texte noir dans la boîte (${((100 * sombre) / total).toFixed(2)} % de pixels sombres)`);
  check(tag, juste === 0 && faux === 0 && vert === 0, `aucune réponse marquée : ni vert « juste », ni rouge « faux » dans la vue (${juste}, ${faux}, ${vert} pixels)`);
}


// --- S11 : le contenu maximal du catalogue tient dans le cadre (T22) ----------------------------------------------------
// Question de 200 caractères, quatre réponses de 80, image ; Vrai ou faux avec image et explication de 300 : la ligne
// d'état (« Vérifier », « Suivant ») et la barre (Solution, Recommencer, Plein écran, Son) restent entièrement dans le
// cadre, cibles de 48 px au moins, au cadre de pose (960 × 600), au cadre bas de l'iPad (656 × 410) et au plancher (480 × 300), titre et consigne au plafond du catalogue.
// Plafonds du catalogue (apps/web/src/activities/catalog.ts).
const TITLE_MAX = 120;
const CONSIGNE_MAX = 200;
const mots = (n, graine) => {
  const base = `${graine} lorem ipsum dolor sit amet consectetur adipiscing elit sed do eiusmod tempor incididunt ut labore et dolore magna aliqua `;
  return base.repeat(8).slice(0, n).trim();
};
const IMAGE = `data:image/png;base64,${solidPng(600, 420, [96, 68, 235]).toString("base64")}`;
async function dansLeCadre(f, tag, quoi) {
  const boites = await f.locator(".rb-act-etat button:visible, .rb-act-barre button:visible").evaluateAll((els) => els.map((e) => { const r = e.getBoundingClientRect(); return { n: e.dataset.act, t: r.top, b: r.bottom, l: r.left, r: r.right, w: r.width, h: r.height }; }));
  const [H, W] = await f.locator("html").evaluate(() => [innerHeight, innerWidth]);
  const mal = boites.filter((x) => x.t < -0.5 || x.b > H + 0.5 || x.l < -0.5 || x.r > W + 0.5 || x.h < 47.5 || x.w < 47.5);
  check(tag, boites.length >= 4 && mal.length === 0, `${quoi} : ${boites.length} boutons (${boites.map((x) => `${x.n} ${Math.round(x.t)}–${Math.round(x.b)}`).join(", ")}) entièrement dans le cadre de ${Math.round(W)} × ${Math.round(H)} px, cibles de 48 px au moins${mal.length ? ` ; hors cadre : ${JSON.stringify(mal)}` : ""}`);
}
async function s11(env, tmp, { w, h }) {
  const { page, cdp, nom } = env;
  const tag = `S11 ${nom} ${w}x${h}`;
  const quizMax = quiz({
    titre: mots(TITLE_MAX, "Titre"),
    consigne: mots(CONSIGNE_MAX, "Consigne"),
    verifier: "au-bouton",
    lignes: [{ question: mots(200, "Question"), bonne: mots(80, "Bonne"), mauvaise1: mots(80, "Mauvaise une"), mauvaise2: mots(80, "Mauvaise deux"), mauvaise3: mots(80, "Mauvaise trois"), image: IMAGE }, { question: "Deuxième ?", bonne: "Oui", mauvaise1: "Non" }],
  });
  await openFile(page, boardCentre(tmp, `max-quiz-${nom}-${w}.roomboard`, quizMax, { w, h }));
  let f = await jeuFrame(page);
  await until(async () => (await f.locator(".rb-quiz-reponse").count()) === 4, 20000, "Quiz maximal dessiné");
  await until(async () => f.locator(".rb-quiz-image").evaluate((im) => im.complete && im.naturalWidth > 0), 10000, "image du quiz chargée");
  await dansLeCadre(f, tag, "quiz, avant réponse");
  const p0 = f.locator(".rb-act-plateau");
  const defile = await p0.evaluate((e) => ({ trop: e.scrollHeight > e.clientHeight + 1, oy: getComputedStyle(e).overflowY }));
  if (!defile.trop) check(tag, true, "le plateau du quiz tient sans défilement");
  else {
    // Il défile : un vrai doigt qui glisse vers le haut le fait monter, et n'active aucune réponse.
    const bx = await p0.boundingBox();
    const x = Math.round(bx.x + bx.width / 2);
    const y0 = Math.round(bx.y + bx.height - 6);
    const avant = await p0.evaluate((e) => e.scrollTop);
    await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x, y: y0, id: 1 }] });
    for (let i = 1; i <= 8; i++) await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x, y: y0 - i * 3, id: 1 }] });
    await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    await page.waitForTimeout(300);
    const apres = await p0.evaluate((e) => e.scrollTop);
    const choisies = await f.locator(".rb-act-juste, .rb-act-faux, .rb-act-choisi").count();
    check(tag, defile.oy === "auto" && apres > avant + 5 && choisies === 0, `le plateau du quiz défile au doigt (scrollTop ${Math.round(avant)} → ${Math.round(apres)}), aucune réponse touchée`);
    await p0.evaluate((e) => { e.scrollTop = 0; });
  }
  await shot(page, nom, `maximal-quiz-${w}`);
  const premiere = f.locator(".rb-quiz-reponse").first();
  await premiere.scrollIntoViewIfNeeded();
  await tapIn(page, premiere);
  await until(async () => f.locator(".rb-act-bouton[data-act=verifier]:visible:enabled").count(), 5000, "« Vérifier » actif");
  await dansLeCadre(f, tag, "quiz, « Vérifier » affiché");
  await tapIn(page, f.locator(".rb-act-bouton[data-act=verifier]"));
  await until(async () => f.locator(".rb-act-bouton[data-act=suivant]:visible").count(), 5000, "« Suivant » affiché");
  await dansLeCadre(f, tag, "quiz, « Suivant » affiché");
  const vfMax = vraiFaux({
    titre: mots(TITLE_MAX, "Titre"),
    consigne: mots(CONSIGNE_MAX, "Consigne"),
    lignes: [{ affirmation: mots(200, "Affirmation"), reponse: "vrai", explication: mots(300, "Explication"), image: IMAGE }, { affirmation: "Deux ?", reponse: "faux", explication: "" }],
  });
  await openFile(page, boardCentre(tmp, `max-vf-${nom}-${w}.roomboard`, vfMax, { w, h }));
  f = await jeuFrame(page);
  await until(async () => (await f.locator(".rb-vf-bouton").count()) === 2, 20000, "Vrai ou faux maximal dessiné");
  await until(async () => f.locator(".rb-vf-image").evaluate((im) => im.complete && im.naturalWidth > 0), 10000, "image du Vrai ou faux chargée");
  await dansLeCadre(f, tag, "vrai ou faux, avant réponse");
  const vrai = f.locator('.rb-vf-bouton[data-vf="vrai"]');
  await vrai.scrollIntoViewIfNeeded();
  await tapIn(page, vrai);
  await until(async () => f.locator(".rb-act-bouton[data-act=suivant]:visible").count(), 5000, "« Suivant » affiché");
  await dansLeCadre(f, tag, "vrai ou faux, explication et « Suivant » affichés");
  await shot(page, nom, `maximal-vf-${w}`);
}

// --- Passe de l'essai ------------------------------------------------------------------------------------------------
async function terminer(env) {
  check(env.nom, env.externes.length === 0, `aucune requête hors du banc (${env.externes.length})`);
  check(env.nom, env.erreurs.length === 0 && env.dialogs.length === 0, `aucune erreur de page, aucune boîte de dialogue (${env.erreurs.length}, ${env.dialogs.length}) ${env.erreurs.concat(env.dialogs).slice(0, 2).join(" ; ")}`);
}

async function passeNormale(browser, base, nom, viewport, mobile, tmp) {
  const env = await nouvellePage(browser, { base, nom, viewport, mobile, coque: false });
  try {
    if (nom === "ipad") await s9Editeur(env);
    await s1(env);
    if (nom === "ipad") await s9(env);
    await s2(env, { souris: nom === "bureau" });
    await s3(env);
    await s7(env, tmp);
    await s6(env, tmp);
    await s6Inconnues(env, tmp);
    await s11(env, tmp, nom === "ipad" ? { w: 656, h: 410 } : { w: 960, h: 600 });
    await s11(env, tmp, { w: 480, h: 300 });
    await terminer(env);
  } finally {
    await env.ctx.close();
  }
}

async function passeCoque(browser, tmp) {
  const env = await nouvellePage(browser, { base: "http://tauri.localhost", nom: "coque", viewport: { width: 1280, height: 900 }, mobile: false, coque: true });
  try {
    const csp = await env.page.evaluate(() => fetch(location.href).then((r) => r.headers.get("content-security-policy")));
    check("coque", csp === coqueCsp(), `la page de l'application est servie sous la CSP réelle de la coque (${(csp ?? "").length} caractères)`);
    const board = boardCentre(tmp, "coque.roomboard", fabriqueQuiz());
    await openFile(env.page, board);
    await until(async () => (await webRows(env.page)).length === 1, 20000, "quiz dans data-web");
    const f = await jeuPret(env.page);
    const src = await (await env.page.waitForSelector("#stage .rb-web-host iframe")).getAttribute("src");
    check("coque", /^http:\/\/rbbloc\.localhost\//.test(src ?? ""), `le jeu est dans l'amorce de la coque (${src})`);
    check("coque", (await f.locator(".rb-act-titre").textContent()) === TITRE, "le jeu s'affiche sous la CSP de la coque");
    await s2(env, { captures: false });
    verifs++;
    console.log(`${LABEL} · ok — coque`);
    await terminer(env);
  } finally {
    await env.ctx.close();
  }
}

async function main() {
  const pw = await loadPlaywright();
  if (!pw) {
    console.error(`${LABEL} : outil absent — Playwright introuvable`);
    return 2;
  }
  if (!existsSync(join(dist, "index.html")) || !existsSync(join(dist, HOST.slice(1))) || !existsSync(BIN)) {
    console.error(`${LABEL} : préparation impossible — construire le web (${dist}) et la CLI (${BIN})`);
    return 2;
  }
  for (const outil of ["pdftotext", "pdftoppm", "pdfinfo"]) {
    if (spawnSync(outil, ["-v"], { encoding: "utf8" }).error) {
      console.error(`${LABEL} : outil absent — ${outil}`);
      return 2;
    }
  }
  mkdirSync(SHOTS, { recursive: true });
  const tmp = mkdtempSync(join(tmpdir(), "oi82-activites-"));
  const server = await serve({
    dist,
    headers: { "content-security-policy": coqueCsp() },
    headersFor: (p) => (p === HOST ? { "content-security-policy": blocCsp(), "content-type": "text/html; charset=utf-8" } : null),
  });
  let browser = null;
  try {
    try {
      browser = await pw.chromium.launch({ args: ["--no-sandbox"] });
    } catch (e) {
      console.error(`${LABEL} : outil absent — Chromium de Playwright : ${e instanceof Error ? e.message.split("\n")[0] : e}`);
      return 2;
    }
    const base = `http://127.0.0.1:${server.address().port}`;
    await passeNormale(browser, base, "bureau", { width: 1280, height: 900 }, false, tmp);
    await passeNormale(browser, base, "ipad", { width: 820, height: 1180 }, true, tmp);
    await passeCoque(browser, tmp);
    console.log(`${LABEL} : ${verifs} vérifications`);
    console.log(`${LABEL} : OK`);
    return 0;
  } catch (e) {
    console.error(`${LABEL} · KO — ${e instanceof Echec ? e.message : e instanceof Error ? e.stack : e}`);
    return e instanceof Prepa ? 2 : 1;
  } finally {
    await Promise.race([browser?.close(), wait(8000)]).catch(() => undefined);
    server.close();
    rmSync(tmp, { recursive: true, force: true });
  }
}

process.exitCode = await main();
process.exit(process.exitCode);
