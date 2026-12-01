#!/usr/bin/env node
// Essai OI82 T16b : types du lot 1 (Vrai ou faux, Cartes, « Changer de type »), Bibliothèque « Activités prêtes » et
// « Voir et modifier le code » (S4, S5, S10), au doigt puis au clavier, à 1280 × 900 et à 820 × 1180 tactile (S4, S5).
// Application construite (apps/web/dist) servie avec la CSP de la coque, Chromium de Playwright, scale 2. Vrais évènements
// seulement (`touchscreen.tap`, protocole tactile, `keyboard`) : jamais `dispatchEvent` pour un geste d'utilisateur.
// Chaque bloc est indépendant (contexte neuf) ; un bloc rouge n'arrête pas les autres, le code de sortie est 1 s'il y en a un.
// Usage : node scripts/essais/oi82-types-navigateur.mjs [--sans-captures]
// Code de sortie : 0 réussi (`OI82 types : OK`), 1 contrôle faux, 2 outil absent. Captures : docs/design/captures/activites/types-*.png
import { existsSync, mkdirSync } from "node:fs";
import { join } from "node:path";
import { DIST, Echec, ROOT, blocCsp, coqueCsp, foldOptions, frames, item, loadPlaywright, serve } from "./commun.mjs";
import { tapAt } from "./gestes.mjs";

const LABEL = "OI82 types";
const CAP = join(ROOT, "docs", "design", "captures", "activites");
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const captures = !process.argv.includes("--sans-captures");
const TAILLES = {
  bureau: { viewport: { width: 1280, height: 900 } },
  ipad: { viewport: { width: 820, height: 1180 }, isMobile: true },
};
let oks = 0;
let ctxNom = "";
let modeNom = "";
const softs = [];
// Une ligne par vérification : « S<n> <contexte> <mode> <texte> ».
const ok = (s, cond, texte) => {
  if (!cond) throw new Echec(`${s} ${ctxNom} ${modeNom} ${texte}`);
  oks++;
  console.log(`${LABEL} · ok — ${s} ${ctxNom} ${modeNom} ${texte}`);
};
/** Contrôle faux sans arrêt du bloc (le reste du bloc continue) : consigné, rend l'essai rouge à la fin. */
const soft = (s, cond, texte) => {
  if (cond) return ok(s, true, texte);
  const m = `${s} ${ctxNom} ${modeNom} ${texte}`;
  softs.push(m);
  console.log(`${LABEL} · KO — ${m}`);
};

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
    if (Date.now() > end) throw new Echec(`${ctxNom} ${modeNom} : délai dépassé (${ms} ms) : ${what}`);
    await wait(50);
  }
}

async function ouvrir(browser, base, taille) {
  const ctx = await browser.newContext({ ...TAILLES[taille], deviceScaleFactor: 2, hasTouch: true, acceptDownloads: true });
  const page = await ctx.newPage();
  const erreurs = [];
  // `foldOptions` écrit dans localStorage aussi dans les cadres isolés (sans `allow-same-origin`) : cette erreur-là vient de l'essai.
  page.on("pageerror", (e) => void (/localStorage.*sandboxed/.test(String(e)) || erreurs.push(String(e))));
  page.on("dialog", (d) => void d.dismiss());
  await foldOptions(page); // le panneau d'options replié : il ne recouvre pas l'activité posée au centre
  await page.goto(`${base}/?fichiers=repli`);
  await page.waitForSelector('#stage[data-ready="1"]', { timeout: 30000 });
  await frames(page);
  return { ctx, page, cdp: await ctx.newCDPSession(page), erreurs };
}

/** Tout le jeu tient dans le cadre posé, sans défilement : plateau, retour, boutons de la barre et de la carte (T21). */
async function toutDedans(f, tag, texte) {
  const mesure = await f.locator("html").evaluate(() => {
    const cibles = [...document.querySelectorAll(".rb-act-plateau button, .rb-act-barre button, .rb-act-retour:not(:empty), .rb-vf-explication:not([hidden])")].filter((e) => e.getClientRects().length > 0);
    const dehors = cibles.filter((e) => { const r = e.getBoundingClientRect(); return r.top < -0.5 || r.bottom > innerHeight + 0.5 || r.left < -0.5 || r.right > innerWidth + 0.5; });
    return { n: cibles.length, dehors: dehors.map((e) => e.className || e.tagName), h: innerHeight, w: innerWidth, defile: document.documentElement.scrollHeight > innerHeight + 1 };
  });
  ok(tag, mesure.n > 0 && mesure.dehors.length === 0 && !mesure.defile, `${texte} : ${mesure.n} cibles dans le cadre de ${Math.round(mesure.w)} × ${Math.round(mesure.h)} px, sans défilement${mesure.dehors.length ? ` (dehors : ${mesure.dehors.join(", ")})` : ""}`);
}
async function capture(page, nom) {
  if (!captures) return;
  mkdirSync(CAP, { recursive: true });
  await frames(page);
  await page.screenshot({ path: join(CAP, `types-${nom}.png`) });
}

// --- Gestes : un vrai doigt (touchscreen.tap) ou le clavier --------------------------------------------------------
/** Boîte d'un élément visible, en px de la page (même à l'intérieur d'un cadre mis à l'échelle). */
async function boite(loc) {
  await loc.first().waitFor({ state: "visible", timeout: 15000 });
  const b = await loc.first().boundingBox();
  if (!b) throw new Echec("élément sans boîte");
  return b;
}
/** Active `loc` : doigt = tap au centre (le point touché doit appartenir à l'élément ou à son cadre), clavier = focus puis Entrée. */
async function actionner(page, mode, loc, { touche = "Enter" } = {}) {
  if (mode === "doigt") {
    await loc.first().scrollIntoViewIfNeeded().catch(() => undefined);
    const b = await boite(loc);
    await tapAt(page, b.x + b.width / 2, b.y + b.height / 2);
  } else {
    await loc.first().waitFor({ state: "visible", timeout: 15000 });
    await loc.first().focus();
    await page.keyboard.press(touche);
    await frames(page);
  }
}
/** Saisit `texte` : doigt = tap dans le champ puis frappe ; clavier = focus puis frappe. */
async function saisir(page, mode, loc, texte) {
  if (mode === "doigt") await actionner(page, "doigt", loc);
  else await loc.first().focus();
  await page.keyboard.press("ControlOrMeta+a");
  await page.keyboard.type(texte);
}
/** Glisser d'un doigt dans la page, par le protocole tactile. */
async function glisser(page, cdp, de, vers, steps = 8) {
  await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x: Math.round(de[0]), y: Math.round(de[1]) }] });
  for (let i = 1; i <= steps; i++) {
    await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x: Math.round(de[0] + ((vers[0] - de[0]) * i) / steps), y: Math.round(de[1] + ((vers[1] - de[1]) * i) / steps) }] });
  }
  await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  await wait(400);
  await frames(page);
}

// --- Éditeur et tableau ---------------------------------------------------------------------------------------------
const ED = "[data-activity-editor]";
const act = (k) => `${ED} [data-act="${k}"]`;
async function ouvrirBibliotheque(page, mode) {
  if (!(await page.isVisible("#bibliotheque"))) await actionner(page, mode, page.locator(item("library")));
  await page.waitForSelector("#bibliotheque", { timeout: 15000 });
}
async function ouvrirEditeur(page, mode) {
  await ouvrirBibliotheque(page, mode);
  await actionner(page, mode, page.locator('#bibliotheque [data-lib="create-activity"]'));
  await page.waitForSelector(ED, { timeout: 15000 });
  await frames(page);
}
async function choisirType(page, mode, id) {
  await actionner(page, mode, page.locator(`${ED} [data-activity-type="${id}"]`));
  await page.waitForSelector(act("titre"), { timeout: 15000 });
  await frames(page);
}
const cellule = (page, i, nom) => page.locator(`${ED} tr[data-act-row]`).nth(i).locator(`[data-act-cell="${nom}"]`);
async function remplirLigne(page, mode, i, valeurs) {
  for (const [nom, v] of Object.entries(valeurs)) {
    if (nom === "reponse") await actionner(page, mode, page.locator(`${ED} tr[data-act-row]`).nth(i).locator(`[data-act-choice="${v}"]`));
    else await saisir(page, mode, cellule(page, i, nom), v);
  }
}
async function ajouterLigne(page, mode) {
  const n = await page.locator(`${ED} tr[data-act-row]`).count();
  await actionner(page, mode, page.locator(act("add-row")));
  await until(async () => (await page.locator(`${ED} tr[data-act-row]`).count()) === n + 1, 5000, "ligne ajoutée");
}
async function poserEtFermer(page, mode) {
  await actionner(page, mode, page.locator(act("place")));
  await page.waitForSelector(ED, { state: "detached", timeout: 15000 });
  await page.waitForSelector("#stage .rb-web-host iframe", { timeout: 20000 });
  await frames(page);
  await wait(600);
}
/** Cadre de l'activité numéro `n` (0 = la première posée), chargé et dessiné (`pret` : sélecteur attendu dedans). */
async function cadre(page, n, pret) {
  const h = await until(async () => (await page.locator("#stage .rb-web-host iframe").nth(n).elementHandle()) ?? null, 15000, "cadre de l'activité");
  const f = await until(() => h.contentFrame(), 15000, "contenu du cadre");
  await f.waitForSelector(pret, { timeout: 20000 });
  return f;
}
const rows = async (page) => JSON.parse((await page.getAttribute("#stage", "data-web")) || "[]");
/** Cherche pourquoi un toucher n'a pas atteint le jeu : élément réellement sous le doigt. */
const sousLeDoigt = (page, b) =>
  page.evaluate(([x, y]) => { const e = document.elementFromPoint(x, y); return e ? `${e.tagName}.${(e.className || "").toString().slice(0, 40)} dans ${e.closest("main,#stage") ? (e.closest("main,#stage").tagName) : "?"}` : "rien"; }, [b.x + b.width / 2, b.y + b.height / 2]);
/** Jeu : touche (doigt) un bouton du cadre et attend l'effet ; sinon, échec nommé (le doigt n'atteint pas le jeu). */
async function toucherJeu(page, f, loc, effet, quoi) {
  const b = await boite(loc);
  await tapAt(page, b.x + b.width / 2, b.y + b.height / 2);
  try {
    await until(effet, 4000, quoi);
  } catch (e) {
    if (process.env.OI82_DEBUG) await page.screenshot({ path: `/tmp/defaut-${ctxNom}-${modeNom}.png` });
    throw new Echec(`DÉFAUT PRODUIT : le doigt n'atteint pas le jeu (${quoi}) ; sous le doigt : ${await sousLeDoigt(page, b)} ; caméra ${await page.getAttribute("#stage", "data-camera")}`);
  }
}
/** Rend la main au jeu au clavier : choisir l'activité (outil Choisir, toucher la bande) puis Entrée. */
async function mainAuJeu(page, f, pret) {
  await page.keyboard.press("Escape");
  await page.evaluate(() => { const st = document.querySelector("#stage"); st.setAttribute("tabindex", "-1"); st.focus(); });
  await page.keyboard.press("v"); // outil Choisir
  const b = await boite(page.locator("#stage .rb-web-band .rb-web-title"));
  await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2);
  await frames(page);
  await page.keyboard.press("Enter");
  await until(async () => f.evaluate((s) => document.activeElement?.matches?.(s) ?? false, pret), 5000, "focus dans le jeu").catch(() => undefined);
}

/** Ouvre « Plus de réglages » (doigt : un toucher ; clavier : focus puis Entrée). Rend vrai si le premier essai a suffi. */
async function ouvrirPlus(page, mode, s) {
  const plus = page.locator(`${ED} summary`);
  const ouvert = () => page.locator(`${ED} details[data-act="more"]`).evaluate((d) => d.open);
  let premier = true;
  for (let i = 0; i < 3 && !(await ouvert()); i++) {
    if (i === 0) await actionner(page, mode, plus);
    else await plus.click(); // rattrapage à la souris : la touche n'a pas suffi, consigné par l'appelant
    await wait(250);
    if (process.env.OI82_DEBUG) console.log("  focus:", await page.evaluate(() => { const a = document.activeElement; return `${a?.tagName}.${a?.className} ${a?.closest("[data-activity-editor]") ? "dans l'éditeur" : "hors éditeur"}`; }));
    if (i === 0 && !(await ouvert())) premier = false;
  }
  await until(ouvert, 3000, "« Plus de réglages » ouvert");
  return premier;
}

// --- S4 : Vrai ou faux ------------------------------------------------------------------------------------------------
async function s4VraiFaux(browser, base, taille, mode) {
  ctxNom = taille; modeNom = mode;
  const { ctx, page, erreurs } = await ouvrir(browser, base, taille);
  try {
    await ouvrirEditeur(page, mode);
    await choisirType(page, mode, "vrai-faux");
    await saisir(page, mode, page.locator(act("titre")), "Les astres");
    await remplirLigne(page, mode, 0, { affirmation: "Le Soleil est une étoile.", reponse: "vrai", explication: "Oui : c'est l'étoile la plus proche." });
    await ajouterLigne(page, mode);
    await remplirLigne(page, mode, 1, { affirmation: "La Lune brille par elle-même.", reponse: "faux", explication: "Non : elle reflète la lumière du Soleil." });
    await capture(page, `vrai-faux-editeur-${taille}-${mode}`);
    await poserEtFermer(page, mode);
    ok("S4", (await rows(page)).filter((r) => r.activity && r.known).length === 1, "Vrai ou faux créé par l'éditeur et posé dans la page");
    const f = await cadre(page, 0, ".rb-vf-bouton");
    // Les affirmations peuvent être mélangées : on joue « Vrai » partout et on attend le résultat de la phrase montrée.
    const AFF = { "Le Soleil est une étoile.": { juste: true, expl: "Oui : c'est l'étoile la plus proche." }, "La Lune brille par elle-même.": { juste: false, expl: "Non : elle reflète la lumière du Soleil." } };
    const montree = () => f.locator(".rb-vf-affirmation").textContent();
    if (mode === "clavier") await mainAuJeu(page, f, ".rb-vf-bouton");
    for (const rang of [0, 1]) {
      const q = await montree();
      const att = AFF[q];
      ok("S4", att !== undefined, `affirmation ${rang + 1} montrée : « ${q} »`);
      const classe = att.juste ? ".rb-act-juste" : ".rb-act-faux";
      const fait = async () => (await f.locator(classe).count()) === 1;
      if (mode === "doigt") await toucherJeu(page, f, f.locator('[data-vf="vrai"]'), fait, `Vrai répondu à « ${q} »`);
      else {
        await page.keyboard.press("v");
        await until(fait, 4000, `touche V à « ${q} »`);
      }
      ok("S4", (await f.locator(classe).getAttribute("data-vf")) === "vrai", att.juste ? "Vrai sur une affirmation vraie : le bouton Vrai est juste" : "Vrai sur une affirmation fausse : le bouton Vrai est faux");
      if (!att.juste) ok("S4", (await f.locator(".rb-act-solution").getAttribute("data-vf")) === "faux", "la bonne réponse (Faux) est montrée");
      ok("S4", (await f.locator(".rb-vf-explication").textContent()) === att.expl, "l'explication paraît après la réponse");
      await toutDedans(f, "S4", `Vrai ou faux répondu (${att.juste ? "juste" : "faux"})`);
      await capture(page, `vrai-faux-${att.juste ? "juste" : "faux"}-${taille}-${mode}`);
      if (rang === 0) {
        if (mode === "doigt") await toucherJeu(page, f, f.locator('[data-act="suivant"]'), async () => (await montree()) !== q, "affirmation suivante");
        else {
          await page.keyboard.press("Enter");
          await until(async () => (await montree()) !== q, 4000, "Entrée passe à l'affirmation suivante");
        }
      }
    }
    await until(async () => (await f.locator(".rb-act-score").textContent()) !== "", 5000, "score");
    ok("S4", (await f.locator(".rb-act-score").textContent()) === "1 sur 2", "score final « 1 sur 2 »");
    await capture(page, `vrai-faux-score-${taille}-${mode}`);
    ok("S4", erreurs.length === 0, `aucune erreur de page (${erreurs.length}${erreurs.length ? ` : ${erreurs[0].slice(0, 160)}` : ""})`);
  } finally {
    await ctx.close();
  }
}

// --- S4 : Cartes ------------------------------------------------------------------------------------------------------
async function s4Cartes(browser, base, taille, mode) {
  ctxNom = taille; modeNom = mode;
  const { ctx, page, cdp, erreurs } = await ouvrir(browser, base, taille);
  try {
    await ouvrirEditeur(page, mode);
    await choisirType(page, mode, "cartes");
    await saisir(page, mode, page.locator(act("titre")), "Capitales");
    const paires = [["France", "Paris"], ["Italie", "Rome"], ["Espagne", "Madrid"]];
    for (const [i, [r, v]] of paires.entries()) {
      if (i > 0) await ajouterLigne(page, mode);
      await remplirLigne(page, mode, i, { recto: r, verso: v });
    }
    await poserEtFermer(page, mode);
    const f = await cadre(page, 0, ".rb-carte");
    const compteur = () => f.locator(".rb-cartes-compteur").textContent();
    const recto = () => f.locator(".rb-carte-face").textContent().catch(() => "");
    const VERSO = { France: "Paris", Italie: "Rome", Espagne: "Madrid" };
    const r1 = await recto();
    ok("S4", (await compteur()) === "1 / 3" && VERSO[r1] !== undefined, `Cartes : « 1 / 3 », recto « ${r1} »`);
    if (mode === "clavier") await mainAuJeu(page, f, ".rb-carte");
    const retournee = async () => (await f.locator(".rb-carte").getAttribute("aria-pressed")) === "true";
    const geste = async (sens) => {
      const b = await boite(f.locator(".rb-carte"));
      const y = b.y + b.height / 2;
      const [x0, x1] = sens === "gauche" ? [b.x + b.width * 0.85, b.x + b.width * 0.15] : [b.x + b.width * 0.15, b.x + b.width * 0.85];
      await glisser(page, cdp, [x0, y], [x1, y]);
    };
    // 1. retourner
    if (mode === "doigt") await toucherJeu(page, f, f.locator(".rb-carte"), retournee, "carte retournée au toucher");
    else { await page.keyboard.press(" "); await until(retournee, 4000, "carte retournée à Espace"); }
    ok("S4", (await f.locator(".rb-carte-verso").textContent()) === VERSO[r1], `la carte retournée montre le verso « ${VERSO[r1]} »`);
    await toutDedans(f, "S4", "Cartes retournée");
    await capture(page, `cartes-verso-${taille}-${mode}`);
    // 2. « Je savais »
    if (mode === "doigt") await toucherJeu(page, f, f.locator('[data-cartes="savais"]'), async () => (await compteur()) === "2 / 3", "« Je savais » passe à la carte suivante");
    else { await page.keyboard.press("1"); await until(async () => (await compteur()) === "2 / 3", 4000, "touche 1 : Je savais"); }
    ok("S4", (await compteur()) === "2 / 3" && (await recto()) !== r1, `« Je savais » : carte 2 / 3 « ${await recto()} »`);
    // 3. balayer / flèches : avancer, reculer, avancer (balayer : contrôle consigné sans arrêt du bloc)
    const pas = async (sens, attendu, quoi) => {
      if (mode === "doigt") await geste(sens);
      else await page.keyboard.press(sens === "gauche" ? "ArrowRight" : "ArrowLeft");
      const atteint = await until(async () => (await compteur()) === attendu, 2500, quoi).then(() => true, () => false);
      soft("S4", atteint, `${mode === "doigt" ? `balayer vers la ${sens}` : sens === "gauche" ? "flèche droite" : "flèche gauche"} : ${quoi} (${attendu})`);
      return atteint;
    };
    const avance = await pas("gauche", "3 / 3", "carte suivante");
    if (avance) await pas("droite", "2 / 3", "carte précédente");
    else soft("S4", false, "carte précédente non vérifiable : le premier balayage n'a pas avancé");
    ok("S4", !(await retournee()), "balayer ou flécher ne retourne pas la carte");
    await pas("gauche", "3 / 3", "carte suivante");
    // Si un balayage n'a pas marché, on rejoint la dernière carte au doigt (retourner, « Je savais ») pour finir la partie.
    while ((await compteur()) !== "3 / 3") {
      await toucherJeu(page, f, f.locator(".rb-carte"), retournee, "carte retournée (rattrapage)");
      await toucherJeu(page, f, f.locator('[data-cartes="savais"]'), async () => (await compteur()) !== "2 / 3", "« Je savais » (rattrapage)");
    }
    // 4. dernière carte : « À revoir » la remet en fin de paquet (4 / 4), puis « Je savais » finit la partie
    const retourner = async () => {
      if (mode === "doigt") await toucherJeu(page, f, f.locator(".rb-carte"), retournee, "carte retournée");
      else { await page.keyboard.press(" "); await until(retournee, 4000, "carte retournée à Espace"); }
    };
    const ranger = async (v, effet, quoi) => {
      if (mode === "doigt") await toucherJeu(page, f, f.locator(`[data-cartes="${v}"]`), effet, quoi);
      else { await page.keyboard.press(v === "savais" ? "1" : "2"); await until(effet, 4000, quoi); }
    };
    const dernierRecto = await recto();
    await retourner();
    await ranger("revoir", async () => (await compteur()) === "4 / 4", "« À revoir » remet la carte en fin de paquet");
    ok("S4", (await recto()) === dernierRecto && !(await retournee()), `« À revoir » : « ${dernierRecto} » revient en dernière place (4 / 4), face recto`);
    await retourner();
    await ranger("savais", async () => (await f.locator(".rb-act-score").textContent()) !== "", "« Je savais » sur la dernière carte finit la partie");
    const score = await f.locator(".rb-act-score").textContent();
    ok("S4", /^\d sur 3$/.test(score ?? ""), `fin de partie : score « ${score} » (la carte revue ne compte pas)`);
    await capture(page, `cartes-fin-${taille}-${mode}`);
    ok("S4", erreurs.length === 0, `aucune erreur de page (${erreurs.length}${erreurs.length ? ` : ${erreurs[0].slice(0, 160)}` : ""})`);
  } finally {
    await ctx.close();
  }
}

// --- S4 : Changer de type, Quiz -> Cartes -> Quiz ----------------------------------------------------------------------
async function s4Changer(browser, base, taille, mode) {
  ctxNom = taille; modeNom = mode;
  const { ctx, page, erreurs } = await ouvrir(browser, base, taille);
  try {
    await ouvrirEditeur(page, mode);
    await choisirType(page, mode, "quiz");
    await saisir(page, mode, page.locator(act("titre")), "Calcul");
    await remplirLigne(page, mode, 0, { question: "3 + 4 ?", bonne: "7", mauvaise1: "6", mauvaise2: "8", mauvaise3: "9" });
    const lire = () => page.locator(`${ED} [data-act-cell]`).evaluateAll((els) => els.map((e) => `${e.getAttribute("data-act-cell")}=${e.value}`).join("|"));
    const avant = await lire();
    await ouvrirPlus(page, mode);
    const versCartes = page.locator(act("change-type") + '[data-to="cartes"]');
    await versCartes.first().waitFor({ state: "visible", timeout: 10000 });
    await capture(page, `changer-quiz-${taille}-${mode}`);
    await actionner(page, mode, versCartes);
    await until(async () => (await page.locator(`${ED} [data-act-cell="recto"]`).count()) === 1, 5000, "colonnes des Cartes");
    const cartes = await lire();
    ok("S4", /recto=3 \+ 4 \?/.test(cartes) && /verso=7/.test(cartes), `Quiz -> Cartes : recto « 3 + 4 ? », verso « 7 » sans rien ressaisir (${cartes})`);
    await capture(page, `changer-cartes-${taille}-${mode}`);
    const versQuiz = page.locator(act("change-type") + '[data-to="quiz"]');
    await versQuiz.first().waitFor({ state: "visible", timeout: 10000 });
    await actionner(page, mode, versQuiz);
    await until(async () => (await page.locator(`${ED} [data-act-cell="question"]`).count()) === 1, 5000, "colonnes du Quiz");
    const apres = await lire();
    ok("S4", apres === avant, `Cartes -> Quiz : colonnes inutilisées gardées, contenu identique (${apres})`);
    ok("S4", erreurs.length === 0, `aucune erreur de page (${erreurs.length}${erreurs.length ? ` : ${erreurs[0].slice(0, 160)}` : ""})`);
  } finally {
    await ctx.close();
  }
}

// --- S5 : Bibliothèque, « Activités prêtes » ---------------------------------------------------------------------------
const PRETE = "Quiz : les doubles et les moitiés";
async function selectionner(page, mode) {
  // La bande de l'activité : l'outil Choisir, puis un toucher (ou un clic) sur la bande.
  await page.keyboard.press("Escape").catch(() => undefined);
  await actionner(page, mode === "doigt" ? "doigt" : "clavier", page.locator(item("select")));
  const b = await boite(page.locator("#stage .rb-web-band .rb-web-title"));
  if (mode === "doigt") await tapAt(page, b.x + b.width / 2, b.y + b.height / 2);
  else await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2);
  await until(async () => (await page.getAttribute("#stage", "data-selection")) !== "0", 5000, "activité choisie");
}
async function s5(browser, base, taille, mode) {
  ctxNom = taille; modeNom = mode;
  const { ctx, page, erreurs } = await ouvrir(browser, base, taille);
  try {
    await ouvrirBibliotheque(page, mode);
    // « Créer une activité » en tête du panneau, avant les onglets et les dossiers.
    const bC = await boite(page.locator('#bibliotheque [data-lib="create-activity"]'));
    const bT = await boite(page.locator("#bibliotheque [data-lib-tab]"));
    ok("S5", bC.y < bT.y, "« Créer une activité » est en tête du panneau, au-dessus des onglets");
    soft("S5", bC.height >= 48 && bT.height >= 48, `cibles du panneau d'au moins 48 px (${Math.round(bC.height)} et ${Math.round(bT.height)})`);
    await actionner(page, mode, page.locator('#bibliotheque [data-lib-tab="ready"]'));
    await until(async () => (await page.getAttribute('#bibliotheque [data-lib-tab="ready"]', "aria-selected")) === "true", 5000, "onglet Activités prêtes");
    const niveaux = await page.locator("#bibliotheque [data-folder]").evaluateAll((e) => e.map((x) => x.getAttribute("data-folder")));
    ok("S5", niveaux.length === 5 && niveaux.includes("Cycle 2") && niveaux.includes("Maternelle"), `rangement par niveau : ${niveaux.join(", ")}`);
    await capture(page, `bibliotheque-prete-${taille}-${mode}`);
    await actionner(page, mode, page.locator('#bibliotheque [data-folder="Cycle 2"]'));
    const matieres = await page.locator("#bibliotheque [data-folder]").evaluateAll((e) => e.map((x) => x.getAttribute("data-folder")));
    ok("S5", matieres.includes("Cycle 2/Mathématiques"), `puis par matière : ${matieres.join(", ")}`);
    await actionner(page, mode, page.locator('#bibliotheque [data-folder="Cycle 2/Mathématiques"]'));
    const carte = page.locator('#bibliotheque .rb-resource[data-resource$="quiz-doubles-moities.rbactivite"]');
    await carte.first().waitFor({ state: "visible", timeout: 10000 });
    ok("S5", (await carte.first().textContent()).includes(PRETE), `la carte « ${PRETE} » est dans Cycle 2 / Mathématiques`);
    await capture(page, `bibliotheque-matiere-${taille}-${mode}`);
    // Poser : un toucher (doigt) ou Entrée sur la carte (clavier).
    await actionner(page, mode, carte);
    await page.waitForSelector("#stage .rb-web-host iframe", { timeout: 20000 });
    const f = await cadre(page, 0, ".rb-quiz-reponse");
    ok("S5", (await f.locator(".rb-act-titre").textContent()) === PRETE, `« ${PRETE} » posée par ${mode === "doigt" ? "un toucher" : "Entrée"} : elle s'affiche`);
    ok("S5", (await f.locator(".rb-quiz-reponse").count()) === 4, "quatre réponses à jouer");
    // Une seconde activité prête, à l'autre geste : « Maternelle / Explorer le monde » (Vrai ou faux).
    await actionner(page, mode, page.locator("#bibliotheque [data-folder]").first().or(page.locator('[data-lib="up"]')));
    await actionner(page, mode, page.locator('#bibliotheque [data-lib="up"]')).catch(() => undefined);
    const mat = page.locator('#bibliotheque [data-folder="Maternelle"]');
    if ((await mat.count()) === 0) await actionner(page, mode, page.locator('#bibliotheque [data-lib="up"]')).catch(() => undefined);
    await actionner(page, mode, mat);
    await actionner(page, mode, page.locator('#bibliotheque [data-folder="Maternelle/Explorer le monde"]'));
    const carte2 = page.locator('#bibliotheque .rb-resource[data-resource$=".rbactivite"]');
    await carte2.first().waitFor({ state: "visible", timeout: 10000 });
    const nom2 = (await carte2.first().locator(".rb-resource-name").textContent()) ?? "";
    await actionner(page, mode, carte2);
    await until(async () => (await page.locator("#stage .rb-web-host iframe").count()) === 2, 20000, "deuxième activité posée");
    ok("S5", nom2 !== "" && nom2 !== PRETE, `deuxième activité prête (« ${nom2} ») posée à côté de la première`);
    await capture(page, `bibliotheque-deux-posees-${taille}-${mode}`);
    // « Modifier l'activité » depuis la barre de l'activité choisie.
    await actionner(page, mode, page.locator('#bibliotheque [data-lib="close"]'));
    await selectionner(page, mode);
    const edit = page.locator('[data-object-bar] [data-selection-action="edit-activity"]');
    await edit.first().waitFor({ state: "visible", timeout: 10000 });
    ok("S5", (await edit.first().getAttribute("aria-label")) === "Modifier l'activité" || (await edit.first().textContent()).includes("Modifier l'activité"), "la barre de l'activité choisie offre « Modifier l'activité »");
    await capture(page, `barre-activite-${taille}-${mode}`);
    await actionner(page, mode, edit);
    await page.waitForSelector(ED, { timeout: 15000 });
    const titre = await page.locator(act("titre")).inputValue();
    ok("S5", titre !== "" && (await page.locator(`${ED} tr[data-act-row]`).count()) >= 1, `« Modifier l'activité » ouvre l'éditeur rempli (« ${titre} »)`);
    await capture(page, `modifier-activite-${taille}-${mode}`);
    await actionner(page, mode, page.locator(act("cancel")));
    ok("S5", erreurs.length === 0, `aucune erreur de page (${erreurs.length}${erreurs.length ? ` : ${erreurs[0].slice(0, 160)}` : ""})`);
  } finally {
    await ctx.close();
  }
}

// --- S10 : Voir et modifier le code ------------------------------------------------------------------------------------
async function s10(browser, base, taille, mode) {
  ctxNom = taille; modeNom = mode;
  const { ctx, page, erreurs } = await ouvrir(browser, base, taille);
  try {
    await ouvrirEditeur(page, mode);
    await choisirType(page, mode, "quiz");
    await saisir(page, mode, page.locator(act("titre")), "Copie");
    await remplirLigne(page, mode, 0, { question: "2 + 2 ?", bonne: "4", mauvaise1: "3", mauvaise2: "5" });
    await poserEtFermer(page, mode);
    await cadre(page, 0, ".rb-quiz-reponse");
    const avant = (await rows(page)).filter((r) => r.activity === true);
    ok("S10", avant.length === 1 && avant[0].known === true, "une activité Quiz posée");
    await selectionner(page, mode);
    await actionner(page, mode, page.locator('[data-object-bar] [data-selection-action="edit-activity"]'));
    await page.waitForSelector(ED, { timeout: 15000 });
    if (process.env.OI82_DEBUG) for (const t of [0, 300, 1000]) { await wait(t); console.log("  focus à", t, await page.evaluate(() => { const a = document.activeElement; return `${a?.tagName}.${a?.className} ${a?.getAttribute?.("title")} ${a?.closest("[data-activity-editor]") ? "dans l'éditeur" : "hors éditeur"}`; })); }
    const premier = await ouvrirPlus(page, mode);
    soft("S10", premier, "Entrée sur « Plus de réglages » l'ouvre (au lieu de rendre la main au jeu caché derrière l'éditeur)");
    const copie = page.locator(act("copy-code"));
    if (process.env.OI82_DEBUG) await page.screenshot({ path: "/tmp/s10-debug.png" });
    await copie.first().waitFor({ state: "visible", timeout: 10000 });
    ok("S10", (await copie.first().textContent()).trim() === "Voir et modifier le code", "« Voir et modifier le code » est dans « Plus de réglages »");
    await actionner(page, mode, copie);
    await until(async () => (await rows(page)).length === 2, 20000, "la copie en bloc de code paraît");
    const apres = await rows(page);
    const original = apres.find((r) => r.activity === true);
    const bloc = apres.find((r) => r.type === "code" && r.activity !== true);
    ok("S10", bloc !== undefined, "une copie en bloc de code ordinaire (ni activité) apparaît");
    ok("S10", original !== undefined && JSON.stringify({ ...original, active: 0 }) === JSON.stringify({ ...avant[0], active: 0 }), `l'original reste intact (mêmes réglages, même état)`);
    // « Voir et modifier le code » ferme l'éditeur et choisit la copie (pas l'original : plus de bouton « Modifier l'activité »)
    await page.waitForSelector(ED, { state: "detached", timeout: 10000 });
    await frames(page);
    ok("S10", (await page.locator('[data-object-bar] [data-selection-action="edit-activity"]').count()) === 0, "la copie est choisie, pas l'original (éditeur fermé)");
    await capture(page, `voir-le-code-${taille}-${mode}`);
    ok("S10", erreurs.length === 0, `aucune erreur de page (${erreurs.length}${erreurs.length ? ` : ${erreurs[0].slice(0, 160)}` : ""})`);
  } finally {
    await ctx.close();
  }
}

// --- Main -----------------------------------------------------------------------------------------------------------------
async function main() {
  const pw = await loadPlaywright();
  if (!pw) {
    console.error(`${LABEL} : outil absent — Playwright introuvable`);
    return 2;
  }
  if (!existsSync(join(DIST, "index.html"))) {
    console.error(`${LABEL} : construire le web d'abord (apps/web/dist)`);
    return 2;
  }
  const server = await serve({
    headers: { "content-security-policy": coqueCsp() },
    headersFor: (p) => (p === "/bloc-hote.html" ? { "content-security-policy": blocCsp(), "content-type": "text/html; charset=utf-8" } : null),
  });
  const base = `http://127.0.0.1:${server.address().port}`;
  let browser = null;
  const rouges = [];
  try {
    try {
      browser = await pw.chromium.launch({ args: ["--no-sandbox"] });
    } catch (e) {
      console.error(`${LABEL} : outil absent — Chromium : ${e instanceof Error ? e.message.split("\n")[0] : e}`);
      return 2;
    }
    const blocs = [];
    for (const taille of ["bureau", "ipad"]) {
      for (const mode of ["doigt", "clavier"]) {
        blocs.push([`S4 Vrai ou faux ${taille} ${mode}`, () => s4VraiFaux(browser, base, taille, mode)]);
        blocs.push([`S4 Cartes ${taille} ${mode}`, () => s4Cartes(browser, base, taille, mode)]);
        blocs.push([`S4 Changer de type ${taille} ${mode}`, () => s4Changer(browser, base, taille, mode)]);
        blocs.push([`S5 ${taille} ${mode}`, () => s5(browser, base, taille, mode)]);
      }
    }
    for (const mode of ["doigt", "clavier"]) blocs.push([`S10 bureau ${mode}`, () => s10(browser, base, "bureau", mode)]);
    for (const [nom, run] of blocs) {
      if (process.env.OI82_BLOC && !new RegExp(process.env.OI82_BLOC).test(nom)) continue; // mise au point : OI82_BLOC='S10|ipad doigt'
      try {
        await run();
      } catch (e) {
        const m = e instanceof Echec ? e.message : e instanceof Error ? e.stack : String(e);
        rouges.push(`${nom} : ${m}`);
        console.log(`${LABEL} · KO — ${nom} : ${m}`);
      }
    }
    rouges.push(...softs);
    if (rouges.length > 0) {
      console.error(`${LABEL} : ${rouges.length} contrôle(s) rouge(s) (${blocs.length} blocs) ; ${oks} vérifications vertes`);
      return 1;
    }
    console.log(`${LABEL} : OK`);
    return 0;
  } finally {
    await Promise.race([browser?.close(), wait(8000)]).catch(() => undefined);
    server.close();
  }
}

process.exitCode = await main();
process.exit(process.exitCode);
