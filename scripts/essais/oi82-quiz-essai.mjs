#!/usr/bin/env node
// Essai JETABLE OI82 (chapitre 16, priorité 1, décision 2) : un Quiz posé comme bloc de code cloisonné du chapitre 9.
// Le fichier du tableau ne garde que { modele, version, reglages } (jamais de code) ; le code du modèle est un fichier
// livré avec l'app (apps/web/public/activites/quiz/1/), lu PAR ADRESSE par le tableau (connect-src 'self'), puis remis à
// l'amorce `bloc-hote.html` par le message `code` du chapitre 9 (`createBlocBridge`, bloc-bridge.ts:90). Banc : page
// `scripts/essais/oi82/tableau.html` servie sous la CSP RÉELLE de la coque (`coqueCsp()`, tauri.conf.json), l'amorce sous
// `blocCsp()`, comme l'essai OI69 (oi69-bloc-hote-navigateur.mjs:360-363). Aucun réseau réel, aucun `tauri build`.
// Patron écarté (contrôle P1) : le même code du modèle écrit dans un cadre `srcdoc` hérite de la CSP de la coque et ne
// tourne pas ; et un `CodeBlock` ordinaire porterait le code dans le fichier.
//   node scripts/essais/oi82-quiz-essai.mjs → 0 réussi, 1 échec, 2 outil absent. Captures : ~/.cache/tmp/oi82-essai-captures
import { execFileSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { mkdtemp, rm } from "node:fs/promises";
import { createRequire } from "node:module";
import { homedir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { Echec, ROOT, blocCsp, coqueCsp, loadPlaywright, serve } from "./commun.mjs";

const LABEL = "OI82 quiz";
const ICI = join(ROOT, "scripts", "essais", "oi82");
const PUBLIC = join(ROOT, "apps", "web", "public");
const CAPTURES = join(homedir(), ".cache", "tmp", "oi82-essai-captures");
const HOST = "/bloc-hote.html";
const MODELE_JS = "/activites/quiz/1/quiz.js";
const MARKER = '<meta name="roomboard-page" content="bloc-hote-v1">';
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const ok = (c, msg) => {
  if (!c) throw new Echec(msg);
};
const preuve = (k, s) => console.log(`  [${k}] ${s}`);
async function until(fn, ms) {
  const end = Date.now() + ms;
  for (;;) {
    if (await fn()) return true;
    if (Date.now() > end) return false;
    await wait(50);
  }
}

const COLONNES = ["question", "juste", "faux1", "faux2", "faux3"].map((name) => ({ name, kind: "texte" }));
const quiz = (rows) => ({
  v: 1,
  type: "activite",
  modele: "quiz",
  version: 1,
  reglages: [
    { name: "titre", kind: "texte", value: "Les doubles" },
    { name: "consigne", kind: "texte", value: "Touche la bonne réponse." },
    { name: "questions", kind: "lignes", columns: COLONNES, value: rows },
  ],
});
const QUIZ = quiz([{ question: "Quel est le double de 7 ?", juste: "14", faux1: "12", faux2: "16", faux3: "7" }]);

function esbuild() {
  const pnpm = join(ROOT, "node_modules", ".pnpm");
  const d = readdirSync(pnpm).find((n) => n.startsWith("esbuild@"));
  ok(d, "esbuild introuvable sous node_modules/.pnpm");
  return createRequire(import.meta.url)(join(pnpm, d, "node_modules", "esbuild"));
}
/** Banc servi : page du tableau (TS du dépôt, regroupé), amorce et modèle copiés tels quels depuis apps/web/public. */
async function construire(dist) {
  const eb = esbuild();
  await eb.build({ entryPoints: [join(ICI, "tableau.ts")], bundle: true, format: "esm", target: "es2022", outfile: join(dist, "tableau.js"), logLevel: "silent" });
  await eb.build({ entryPoints: [join(ICI, "imprimable.ts")], bundle: true, format: "esm", platform: "node", target: "node20", outfile: join(dist, "imprimable.mjs"), logLevel: "silent" });
  for (const f of ["tableau.html", "tableau.css"]) cpSync(join(ICI, f), join(dist, f));
  cpSync(join(PUBLIC, "bloc-hote.html"), join(dist, "bloc-hote.html"));
  cpSync(join(PUBLIC, "activites"), join(dist, "activites"), { recursive: true });
}

/** Point 4 : vue imprimable dessinée depuis les réglages, en Node, sans navigateur ni cadre (comme la CLI). */
async function pointPdf(dist) {
  const m = await import(pathToFileURL(join(dist, "imprimable.mjs")).href);
  const act = m.lireActivite(JSON.stringify(QUIZ));
  ok(act !== null, "PDF : le fichier du Quiz n'est pas relu");
  const PDFLib = createRequire(join(ROOT, "apps", "web", "package.json"))("pdf-lib");
  const out = join(CAPTURES, "4-quiz-imprimable.pdf");
  writeFileSync(out, await m.pdfDe(m.vueImprimable(act), PDFLib));
  const texte = execFileSync("pdftotext", ["-layout", out, "-"], { encoding: "utf8" });
  for (const t of ["Les doubles", "Touche la bonne réponse.", "Quel est le double de 7 ?", "14", "12", "16", "7"]) ok(texte.includes(t), `PDF : « ${t} » absent`);
  execFileSync("pdftoppm", ["-r", "144", "-png", "-singlefile", out, join(CAPTURES, "4-quiz-imprimable")]);
  preuve("4 PDF", `${out} (texte : ${texte.trim().split(/\s*\n\s*/).slice(0, 4).join(" | ")}), capture 4-quiz-imprimable.png ; aucun navigateur lancé`);
}

/** Les points 1, 2, 3 (et 7, sécurité, P1 au premier passage) sur un contexte donné. */
/** En-tête réel de l'amorce dans la coque, lu dans bloc.rs (`bloc_response`, :41) : sandbox, frame-ancestors, BLOC_CSP. */
function blocEnteteCoque() {
  const rs = readFileSync(join(ROOT, "crates", "roomboard-shell", "src", "bloc.rs"), "utf8");
  const fa = /BLOC_FRAME_ANCESTORS: &str = "([^"]+)"/.exec(rs)?.[1];
  const csp = /BLOC_CSP: &str = "([^"]+)"/.exec(rs)?.[1];
  ok(fa && csp, "bloc.rs : constantes introuvables");
  return `sandbox allow-scripts; frame-ancestors ${fa}; ${csp}`;
}
const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css" };
/** Coque (forme Windows de Tauri 2) : l'app sur http://tauri.localhost sous coqueCsp(), l'amorce sur
 *  http://rbbloc.localhost comme main.rs:622-633 (un seul chemin, marque exigée, sinon 404) ; tout le reste coupé. */
async function routerCoque(r, u, dist) {
  if (u.origin === "http://tauri.localhost") {
    const f = join(dist, u.pathname === "/" ? "index.html" : u.pathname.slice(1));
    if (!f.startsWith(dist) || !existsSync(f)) return r.fulfill({ status: 404, body: "" });
    const ext = f.slice(f.lastIndexOf("."));
    return r.fulfill({ status: 200, headers: { "content-type": TYPES[ext] ?? "application/octet-stream", "content-security-policy": coqueCsp() }, body: readFileSync(f) });
  }
  if (u.origin === "http://rbbloc.localhost") {
    const body = readFileSync(join(dist, "bloc-hote.html"));
    if (u.pathname !== HOST || !body.includes(MARKER)) return r.fulfill({ status: 404, contentType: "text/plain", body: "" });
    return r.fulfill({ status: 200, headers: { "content-type": "text/html; charset=utf-8", "content-security-policy": blocEnteteCoque() }, body });
  }
  return r.abort();
}

async function jouer(browser, base, nom, opts, complet, dist = null) {
  const context = await browser.newContext({ hasTouch: true, ...opts });
  const demandes = [];
  const hotes = new Set();
  await context.route("**/*", (r) => {
    const u = new URL(r.request().url());
    demandes.push(u.pathname);
    hotes.add(u.origin);
    if (dist !== null) return routerCoque(r, u, dist);
    return u.hostname === "127.0.0.1" ? r.continue() : r.abort();
  });
  // Coque : `convertFileSrc` de Tauri 2 sous Windows (`http://<protocole>.localhost/…`), seul morceau de la coque lu ici.
  if (dist !== null) await context.addInitScript(() => (window.__TAURI_INTERNALS__ = { convertFileSrc: (p, proto = "asset") => `http://${proto}.localhost/${encodeURIComponent(p)}` }));
  const page = await context.newPage();
  const erreurs = [];
  const refus = [];
  page.on("pageerror", (e) => erreurs.push(String(e)));
  page.on("console", (m) => {
    if (/Content Security Policy/i.test(m.text())) refus.push(m.text());
  });
  const shot = (k) => page.screenshot({ path: join(CAPTURES, `${nom}-${k}.png`) });
  try {
    const resp = await page.goto(`${base}/tableau.html`);
    // Point 5 : la CSP réelle de la coque est l'en-tête de la page ; l'amorce a le sien.
    ok(resp.headers()["content-security-policy"] === coqueCsp(), `CSP de la page : ${resp.headers()["content-security-policy"]}`);
    ok(await until(() => page.evaluate(() => typeof window.__tableau === "object"), 5000), "page du tableau non montée");
    const etat = () => page.evaluate(() => window.__tableau.etat());
    await page.evaluate((t) => window.__tableau.poser("quiz", t), JSON.stringify(QUIZ));
    const frame = await (await page.waitForSelector("#el-quiz iframe")).contentFrame();
    const n = () => frame.locator(".reponse").count();
    ok(await until(async () => (await n()) === 4, 8000), `${nom} : le Quiz ne s'est pas dessiné (${await n()} réponses)`);
    ok(demandes.includes(MODELE_JS), `${nom} : le code du modèle n'a pas été lu à son adresse ${MODELE_JS}`);
    const sandbox = await page.getAttribute("#el-quiz iframe", "sandbox");
    ok(sandbox === "allow-scripts", `cadre : sandbox « ${sandbox} »`);
    if (dist !== null) {
      ok(frame.url() === "http://rbbloc.localhost/bloc-hote.html", `coque : amorce chargée depuis ${frame.url()}`);
      ok(await frame.evaluate(() => self.origin === "null"), "coque : origine du cadre non opaque");
      preuve("5 coque", `app sur http://tauri.localhost sous coqueCsp() (${coqueCsp().slice(0, 50)}…), amorce sur ${frame.url()} sous l'en-tête de bloc.rs (« ${blocEnteteCoque().slice(0, 70)}… »), origine du cadre "null", code lu par GET http://tauri.localhost${MODELE_JS}, 4 réponses ; hôtes vus : ${[...hotes].join(", ")}`);
    } else if (complet) preuve(`5 navigateur ${nom}`, `page sous coqueCsp(), amorce sous blocCsp() (même origine, comme OI69), code lu par GET ${MODELE_JS}`);

    // Point 1 : doigt (pointeur touch), cibles ≥ 48 px.
    for (let k = 0; k < 4; k++) {
      const b = await frame.locator(".reponse").nth(k).boundingBox();
      ok(b.width >= 48 && b.height >= 48, `${nom} : réponse ${k + 1} de ${b.width}×${b.height} px`);
    }
    const tailles = await Promise.all([0, 1, 2, 3].map(async (k) => (await frame.locator(".reponse").nth(k).boundingBox()).height));
    const bj = await frame.locator('.reponse[data-juste="1"]').boundingBox();
    await page.touchscreen.tap(bj.x + bj.width / 2, bj.y + bj.height / 2);
    ok(await until(async () => (await frame.locator(".retour").textContent()).startsWith("Juste"), 3000), `${nom} : toucher la bonne réponse ne dit pas « Juste »`);
    const pointeur = await frame.evaluate(() => document.body.dataset.pointeur);
    ok(pointeur === "touch", `${nom} : pointeur « ${pointeur} »`);
    ok(await until(async () => (await etat()).resultats.quiz?.score === 1, 3000), `${nom} : fin de partie non reçue après le toucher`);
    await shot("1-doigt");
    preuve(`1 doigt ${nom}`, `pointerType=${pointeur}, hauteurs des réponses ${tailles.map(Math.round).join("/")} px, retour « ${await frame.locator(".retour").textContent()} », fin reçue ${JSON.stringify((await etat()).resultats.quiz)}`);

    // Point 2 : deux doigts sur le cadre → caméra du tableau, jamais un coup du jeu.
    const br = await frame.locator(".recommencer").boundingBox();
    await page.touchscreen.tap(br.x + br.width / 2, br.y + br.height / 2);
    ok(await until(async () => (await frame.locator(".retour").textContent()) === "", 2000), `${nom} : Recommencer au doigt sans effet`);
    const cam0 = (await etat()).cam;
    const vv0 = await page.evaluate(() => window.visualViewport.scale);
    const g = await frame.locator(".grille").boundingBox();
    const [cx, cy] = [g.x + g.width / 2, g.y + g.height / 2];
    const cdp = await context.newCDPSession(page);
    const pts = (d, dx = 0) => [
      { x: cx - d + dx, y: cy, id: 0 },
      { x: cx + d + dx, y: cy, id: 1 },
    ];
    await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: pts(30) });
    for (let d = 40; d <= 120; d += 10) await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: pts(d) });
    for (let dx = 10; dx <= 60; dx += 10) await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: pts(120, dx) });
    await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    await wait(300);
    const cam1 = (await etat()).cam;
    const vv1 = await page.evaluate(() => window.visualViewport.scale);
    const coups = await frame.locator(".reponse.juste, .reponse.faux").count();
    ok(cam1.s > cam0.s * 1.5, `${nom} : pincement sans zoom du tableau (${cam0.s} → ${cam1.s})`);
    ok(cam1.x !== cam0.x, `${nom} : glisser à deux doigts sans défilement du tableau`);
    ok(coups === 0 && (await frame.locator(".retour").textContent()) === "", `${nom} : le geste à deux doigts a joué un coup`);
    ok(vv1 === vv0, `${nom} : le navigateur a zoomé la page (${vv0} → ${vv1})`);
    await shot("2-deux-doigts");
    preuve(`2 deux doigts ${nom}`, `caméra ${JSON.stringify(cam0)} → ${JSON.stringify(cam1)}, coups joués ${coups}, visualViewport ${vv0} → ${vv1}`);
    await page.evaluate(() => window.__tableau.camera(0, 0, 1));

    // Point 3 : clavier. Poignée (hors du jeu) → sélection ; Entrée donne la main ; Échap la rend.
    await page.locator("#el-quiz .poignee").click();
    ok((await etat()).selection === "quiz", `${nom} : poignée sans sélection`);
    await page.keyboard.press("t");
    ok((await etat()).raccourcis.length === 1, `${nom} : raccourci du tableau absent main au tableau`);
    await page.keyboard.press("Enter");
    ok((await etat()).main === "jeu", `${nom} : Entrée ne donne pas la main au jeu`);
    ok(await until(() => frame.evaluate(() => document.activeElement?.classList.contains("reponse") === true), 2000), `${nom} : aucune réponse n'a le focus dans le jeu`);
    await page.keyboard.press("ArrowRight");
    const rang = await frame.evaluate(() => [...document.querySelectorAll(".reponse")].indexOf(document.activeElement));
    ok(rang === 1, `${nom} : flèche droite ne passe pas à la 2e réponse (${rang})`);
    await page.keyboard.press("t");
    ok((await etat()).raccourcis.length === 1, `${nom} : un raccourci du tableau est parti pendant le jeu`);
    const kFaux = await frame.evaluate(() => [...document.querySelectorAll(".reponse")].findIndex((b) => b.dataset.juste === "0") + 1);
    await wait(1100); // FIN_GAP_MS (bloc-bridge.ts:54) : une fin par seconde
    await page.keyboard.press(String(kFaux));
    ok(await until(async () => (await frame.locator(".retour").textContent()).startsWith("Faux"), 2000), `${nom} : la touche ${kFaux} ne joue pas`);
    ok((await frame.locator(".reponse.solution").count()) === 1, `${nom} : la bonne réponse ne s'allume pas`);
    ok(await until(async () => (await etat()).resultats.quiz?.score === 0, 3000), `${nom} : fin de partie au clavier non reçue`);
    await shot("3-clavier-jeu");
    await page.keyboard.press("Escape");
    ok(await until(async () => (await etat()).main === "tableau", 2000), `${nom} : Échap ne rend pas la main`);
    ok((await page.evaluate(() => document.activeElement?.id)) === "stage", `${nom} : le focus n'est pas revenu au tableau`);
    await page.keyboard.press("t");
    ok((await etat()).raccourcis.length === 2, `${nom} : raccourci du tableau absent après Échap`);
    preuve(`3 clavier ${nom}`, `t (tableau) compté, Entrée → main=jeu et focus sur une réponse, → rang 1, t ignoré en jeu, touche ${kFaux} → « ${await frame.locator(".retour").textContent()} », Échap → focus #stage, t compté (raccourcis ${(await etat()).raccourcis.length})`);
    if (!complet) return { erreurs, refus };

    // Point 7 : fin de partie acceptée seulement de son propre cadre, bornée (readFin).
    const avant = (await etat()).resultats.quiz;
    const camA = (await etat()).cam;
    await page.evaluate(() => window.__tableau.poserIntrus());
    ok(await until(async () => (await etat()).resultats.intrus?.score === 99, 5000), "intrus : son propre pont n'a rien reçu (essai mal monté)");
    await wait(1100);
    await frame.evaluate(() => parent.postMessage({ rb: 1, type: "fin", score: 5, total: 1, html: "<b>x</b>" }, "*"));
    await page.evaluate(() => window.postMessage({ rb: 1, type: "fin", score: 7, total: 7 }, "*"));
    await wait(400);
    const apres = (await etat()).resultats.quiz;
    ok(JSON.stringify(apres) === JSON.stringify(avant), `fin de partie venue d'ailleurs acceptée : ${JSON.stringify(avant)} → ${JSON.stringify(apres)}`);
    ok(JSON.stringify((await etat()).cam) === JSON.stringify(camA) && (await etat()).main === "tableau", "geste ou main venus d'un autre cadre acceptés");
    preuve("7 fin", `quiz ${JSON.stringify(apres)} inchangé malgré fin 99 (autre cadre, reçue par SON pont : ${JSON.stringify((await etat()).resultats.intrus)}), fin à clé en trop, fin postée par la page ; geste et rendre de l'intrus ignorés`);

    // Sécurité : fichier piégé.
    await page.evaluate(([a, b, c, d]) => {
      window.__tableau.poser("inconnu", a);
      window.__tableau.poser("long", b);
      window.__tableau.poser("code", c);
      window.__tableau.poser("balise", d);
    }, [
      JSON.stringify({ ...QUIZ, modele: "inconnu<img src=x>" }),
      JSON.stringify(quiz(Array.from({ length: 13 }, (_, i) => ({ question: `q${i}`, juste: "a", faux1: "b" })))),
      JSON.stringify({ ...QUIZ, js: "parent.postMessage('piege','*')" }),
      JSON.stringify(quiz([{ question: "<img src=x onerror=parent.postMessage('piege','*')>", juste: "<b>oui</b>", faux1: "non" }])),
    ]);
    const carte = (id) => page.locator(`#el-${id} .carte`).textContent();
    ok((await page.locator("#el-inconnu iframe, #el-long iframe, #el-code iframe").count()) === 0, "fichier piégé : un cadre a été monté");
    ok((await carte("inconnu")) === "Activité : inconnu<img src=x>" && (await page.locator("#el-inconnu img").count()) === 0, `modèle inconnu : carte « ${await carte("inconnu")} »`);
    ok((await carte("long")) === "Activité illisible" && (await carte("code")) === "Activité illisible", "13 lignes ou clé de code : non refusés");
    ok(!demandes.some((p) => p.includes("inconnu")), "modèle inconnu : une adresse a été demandée");
    const fb = await (await page.waitForSelector("#el-balise iframe")).contentFrame();
    ok(await until(async () => (await fb.locator(".reponse").count()) === 2, 5000), "balise : Quiz non dessiné");
    const q = await fb.locator(".question").textContent();
    ok(q === "<img src=x onerror=parent.postMessage('piege','*')>" && (await fb.locator("img, b").count()) === 0, `balise : texte « ${q} » ou élément créé`);
    ok(!(await page.evaluate(() => window.__tableau.etat().messagesInconnus.includes("piege"))), "balise : le piège a posté");
    preuve("sécurité", `modèle inconnu → carte en texte seul, aucune demande ; 13 lignes et clé « js » → « Activité illisible » ; balises affichées en texte`);

    // Le fichier : nom du modèle, version, réglages, jamais de code. Sous le patron écarté (CodeBlock), le code y serait.
    const fichier = await page.evaluate(() => window.__tableau.fichier("quiz"));
    const code = readFileSync(join(PUBLIC, "activites", "quiz", "1", "quiz.js"), "utf8");
    ok(JSON.stringify(Object.keys(JSON.parse(fichier))) === '["v","type","modele","version","reglages"]', `fichier : clés ${fichier.slice(0, 80)}`);
    ok(!fichier.includes("roomboard-modele") && !fichier.includes("addEventListener") && code.includes("roomboard-modele"), "fichier : du code du modèle y est écrit");
    const ecarte = JSON.stringify({ v: 1, type: "code", html: "", css: "", js: code, settings: QUIZ.reglages });
    preuve("fichier", `${fichier.length} o, clés v/type/modele/version/reglages, aucun code ; le patron CodeBlock en porterait ${ecarte.length} o dont ${code.length} o de code`);

    // Contrôle P1 (patron écarté) : le même code dans un cadre srcdoc, sous la CSP de la coque, ne tourne pas.
    const css = readFileSync(join(PUBLIC, "activites", "quiz", "1", "quiz.css"), "utf8");
    const r0 = refus.length;
    await page.evaluate(([j, c]) => window.__tableau.essaiSrcdoc(j, c), [code, css]);
    const fs = await (await page.waitForSelector("#el-srcdoc iframe")).contentFrame();
    await wait(1500);
    const rendu = await fs.locator(".reponse").count();
    const vu = await page.evaluate(() => window.__tableau.etat().messagesInconnus.includes("srcdoc-vu"));
    ok(rendu === 0 && !vu, `contrôle srcdoc : le code a tourné (${rendu} réponses) — la CSP de la coque n'est pas appliquée`);
    ok(refus.slice(r0).some((r) => /script-src/.test(r)) && r0 === 0, `contrôle srcdoc : refus CSP avant ${r0}, après ${refus.length - r0}`);
    await shot("5-coque");
    preuve("P1 srcdoc", `même code en srcdoc : 0 réponse, aucun message ; refus CSP : « ${refus.find((r) => /script-src/.test(r)).slice(0, 110)}… »`);
    return { erreurs, refus };
  } finally {
    await context.close();
  }
}

async function essai() {
  const pw = await loadPlaywright();
  if (!pw) {
    console.error(`${LABEL} : outil absent — Playwright introuvable`);
    return 2;
  }
  mkdirSync(CAPTURES, { recursive: true });
  const dist = await mkdtemp(join(homedir(), ".cache", "tmp", "oi82-essai-dist-"));
  let server = null;
  let browser = null;
  try {
    await construire(dist);
    await pointPdf(dist);
    server = await serve({
      dist,
      headers: { "content-security-policy": coqueCsp() },
      headersFor: (p) => (p === HOST ? { "content-security-policy": blocCsp(), "content-type": "text/html; charset=utf-8" } : null),
    });
    const base = `http://127.0.0.1:${server.address().port}`;
    browser = await pw.chromium.launch();
    const pc = await jouer(browser, base, "pc", { viewport: { width: 1280, height: 900 } }, true);
    const coque = await jouer(browser, "http://tauri.localhost", "coque", { viewport: { width: 1280, height: 900 } }, true, dist);
    const ipad = await jouer(browser, base, "ipad", { viewport: { width: 820, height: 1180 }, deviceScaleFactor: 2, isMobile: true }, false);
    preuve("6 iPad", "points 1, 2 et 3 rejoués à 820 × 1180, tactile, isMobile, captures 2x ipad-*.png");
    const erreurs = [...pc.erreurs, ...coque.erreurs, ...ipad.erreurs];
    ok(erreurs.length === 0, `erreurs de page : ${erreurs.join(" | ")}`);
    console.log(`${LABEL} : OK (captures : ${CAPTURES})`);
    return 0;
  } catch (e) {
    console.error(`${LABEL} : ÉCHEC — ${e instanceof Error ? e.message : e}`);
    return 1;
  } finally {
    await browser?.close();
    server?.close();
    if (existsSync(dist)) await rm(dist, { recursive: true, force: true });
  }
}

process.exitCode = await essai();
