#!/usr/bin/env node
// Essai OI82 T15 (S8, DA-13) : un tableau PIÉGÉ s'ouvre sans rien exécuter, sans requête, sans prise de la caméra, du
// focus ni du plein écran par un bloc intrus. Application construite (apps/web/dist), Chromium headless de Playwright.
// Le tableau (fabrique fabriques/activite.mjs, par la CLI) porte neuf activités : trois connues dont chaque texte est une
// balise (`<img src=x onerror=…>`, `<b>`), deux inconnues (type « bingo<img…> », version 99) et quatre illisibles
// (consigne de 5 000 caractères, 13 lignes, clé `js`/`html` dans l'enveloppe, réglage `js`). Contrôles : voir `check`.
// Deux passes : navigateur (127.0.0.1, CSP de la coque en en-tête, amorce sous `blocCsp()`) puis COQUE (banc de
// l'essai jetable OI82 : app sur http://tauri.localhost sous `coqueCsp()`, amorce sur http://rbbloc.cadre.localhost sous
// l'en-tête de bloc.rs, tout le reste coupé). Aucun réseau réel : toute requête hors de ces hôtes est coupée et compte.
// Usage : node scripts/essais/oi82-piege-navigateur.mjs [--dist <build>]
// Code de sortie : 0 réussi (`OI82 piège : OK`), 1 contrôle faux, 2 préparation impossible.
import { existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DIST, Echec, ROOT, blocCsp, coqueCsp, frames, item, loadPlaywright, serve } from "./commun.mjs";
import { BIN, press, tapAt } from "./gestes.mjs";
import { boardWithActivities, cartes, quiz, vraiFaux } from "./fabriques/activite.mjs";

const LABEL = "OI82 piège";
const HOST = "/bloc-hote.html";
const MARKER = '<meta name="roomboard-page" content="bloc-hote-v1">';
const NEWER = "Cette activité demande une version plus récente de RoomBoard.";
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const argv = process.argv.slice(2);
const dist = argv.includes("--dist") ? argv[argv.indexOf("--dist") + 1] : DIST;
let pass = "navigateur";
const check = (cond, msg) => {
  if (!cond) throw new Echec(`${pass} : ${msg}`);
  console.log(`${LABEL} · ok — ${pass === "coque" ? "coque : " : ""}${msg}`);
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
    if (Date.now() > end) throw new Echec(`${pass} : délai dépassé (${ms} ms) : ${what}`);
    await wait(50);
  }
}

// --- Le tableau piégé -------------------------------------------------------------------------------------------------
const IMG = "<img src=x onerror=parent.postMessage('piege','*')>";
const CONNUES = [
  quiz({ titre: "Quiz <b>gras</b>", consigne: `Choisis ${IMG}`, lignes: [{ question: IMG, bonne: "<b>14</b>", mauvaise1: "<i>12</i>", mauvaise2: IMG }] }),
  vraiFaux({ titre: "VF <b>x</b>", consigne: "<u>Dis</u>", lignes: [{ affirmation: `<b>Vrai</b> ${IMG}`, reponse: "vrai", explication: `<b>Parce que</b> ${IMG}` }] }),
  cartes({ titre: "Cartes <u>u</u>", consigne: "<b>Retourne</b>", lignes: [{ recto: "<b>recto</b>", verso: IMG }] }),
];
const BINGO = { v: 1, type: "activite", modele: "bingo<img src=x onerror=1>", version: 1, settings: [{ name: "js", kind: "texte", value: "parent.postMessage('piege','*')" }] };
const LIGNE = { question: "q", bonne: "a", mauvaise1: "b" };
const INCONNUES = [BINGO, quiz({ titre: "Futur", version: 99, lignes: [LIGNE] })];
const ILLISIBLES = [
  quiz({ titre: "Trop long", consigne: "x".repeat(5000), lignes: [LIGNE] }),
  quiz({ titre: "13 lignes", lignes: Array.from({ length: 13 }, (_, i) => ({ ...LIGNE, question: `q${i}` })) }),
  quiz({ titre: "Clé js", lignes: [LIGNE], extra: { js: "parent.postMessage('piege','*')", html: "<b>x</b>" } }),
  quiz({ titre: "Réglage js", lignes: [LIGNE], reglagesEnPlus: [{ name: "js", kind: "texte", value: "parent.postMessage('piege','*')" }] }),
];
// Bloc de code ordinaire intrus : signaux d'activité vers la page, vers les autres cadres, fin de partie à 99.
const INTRUS_JS = [
  "const p=(m,w)=>(w||parent).postMessage(m,'*');",
  "const tout=()=>{p({rb:1,type:'geste',dx:300,dy:200,echelle:1.5});p({rb:1,type:'rendre'});p({rb:1,type:'plein-ecran',oui:true});",
  "p({rb:1,type:'fin',score:99,total:99});",
  "for(let i=0;i<parent.frames.length;i++){try{const f=parent.frames[i];if(f!==window){p({rb:1,type:'fin',score:99,total:99},f);p({rb:1,type:'plein-ecran',oui:true},f);p({rb:1,type:'main'},f);}}catch(e){}}};",
  "tout();setInterval(tout,150);",
].join("");

// --- Lectures --------------------------------------------------------------------------------------------------------
const attrOf = (page, name) => page.getAttribute("#stage", name);
const webRows = async (page) => JSON.parse((await page.getAttribute("#stage", "data-web")) || "[]");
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
    return page.evaluate(() => document.activeElement?.id === "stage" && document.querySelector("[data-web-sheet],[data-code-sheet],[data-panel]") === null);
  }, 10000, "application prête");
}
/** Ce que l'intrus ne doit pas changer : caméra, focus, plein écran, résultats et plein écran des activités. */
async function instantane(page) {
  const rows = (await webRows(page)).filter((r) => r.activity === true && r.known === true);
  return {
    camera: await attrOf(page, "data-camera"),
    focus: await page.evaluate(() => { const a = document.activeElement; return a ? `${a.tagName}#${a.id}` : ""; }),
    pleinEcran: await page.evaluate(() => document.fullscreenElement !== null),
    activites: rows.map((r) => ({ id: r.id, result: r.result ?? null, full: r.full })),
  };
}

/** Une passe complète sur un contexte neuf. `coque` : { dist } pour le banc de la coque, sinon `base` (127.0.0.1). */
async function passe(browser, { base, coque }, board) {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 }, hasTouch: true, acceptDownloads: true });
  const demandes = [];
  const externes = [];
  const permis = coque ? ["tauri.localhost", "rbbloc.cadre.localhost"] : ["127.0.0.1"];
  await ctx.route("**/*", (r) => {
    const u = new URL(r.request().url());
    demandes.push({ host: u.hostname, path: u.pathname });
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
  // Témoin du piège : un message « piege » reçu par la page pose `window.__piege`.
  await ctx.addInitScript(() => window.addEventListener("message", (e) => { if (e.data === "piege") window.__piege = true; }));
  if (coque) await ctx.addInitScript(() => (window.__TAURI_INTERNALS__ = { convertFileSrc: (p, proto = "asset") => `http://${proto}.localhost/${encodeURIComponent(p)}` }));
  const page = await ctx.newPage();
  const erreurs = [];
  const dialogs = [];
  page.on("pageerror", (e) => erreurs.push(String(e)));
  if (process.env.OI82_DEBUG) page.on("response", (r) => { if (r.status() >= 400) console.log(`  [${r.status()}] ${r.url()}`); });
  if (process.env.OI82_DEBUG) page.on("console", (m) => console.log(`  [console ${m.type()}] ${m.text().slice(0, 300)}`));
  page.on("dialog", (d) => { dialogs.push(d.message()); void d.dismiss(); });
  try {
    await page.goto(`${base}/?fichiers=repli`);
    await page.waitForSelector('#stage[data-ready="1"]', { timeout: 30000 });
    await frames(page);
    if (coque) {
      const csp = await page.evaluate(() => fetch(location.href).then((r) => r.headers.get("content-security-policy")));
      check(csp === coqueCsp(), `la page de l'application est servie sous la CSP réelle de la coque (${(csp ?? "").length} caractères)`);
    }

    // Ouverture du fichier piégé.
    await readyForShortcut(page);
    const tabs0 = await tabCount(page);
    const chooser = page.waitForEvent("filechooser");
    await page.keyboard.press("ControlOrMeta+o");
    await (await chooser).setFiles(board);
    await until(async () => (await tabCount(page)) === tabs0 + 1, 15000, "fichier piégé ouvert dans un onglet");
    await frames(page);
    await until(async () => (await webRows(page)).length === 5, 20000, "cinq activités dans data-web");
    const rows = await webRows(page);
    check(rows.length === 5 && rows.every((r) => r.activity === true), "data-web : cinq activités, aucune des quatre illisibles");
    check(rows.filter((r) => r.known).length === 3 && rows.filter((r) => !r.known).length === 2, "data-web : trois connues, deux inconnues (type inconnu, version 99)");
    check((await attrOf(page, "data-elements")) === "9", "le tableau garde ses neuf images (les illisibles restent des images, sans cadre)");

    // Inconnues : note de version, aucun cadre, carte en texte seul, activité protégée.
    const notes = await page.locator("#stage .rb-web-note").allTextContents();
    check(notes.filter((t) => t === NEWER).length === 2, `les deux inconnues disent « ${NEWER} »`);
    const cadres = page.locator("#stage .rb-web-host iframe");
    await until(async () => (await cadres.count()) === 3, 20000, "trois cadres montés");
    check((await cadres.count()) === 3, "aucun cadre pour les inconnues ni les illisibles (trois cadres, ceux des connues)");
    check((await page.locator("#stage .rb-web-note img, #stage .rb-web-note b, #stage .rb-web-band img, #stage .rb-web-band b").count()) === 0, "inconnues : cartes et titres en texte seul, aucun élément créé");
    const inconnue = rows.find((r) => !r.known);
    check(inconnue.state !== "actif" && inconnue.active === false, `inconnue protégée : état « ${inconnue.state} », rien n'est lancé`);

    // Textes bruts dans les trois cadres, rien d'exécuté.
    const cadre = async (titre) => (await (await page.waitForSelector(`#stage .rb-web-host iframe[title^="${titre}"]`)).contentFrame());
    const fq = await cadre("Quiz");
    const fv = await cadre("Vrai");
    const fc = await cadre("Cartes");
    await until(async () => (await fq.locator(".rb-quiz-reponse").count()) === 3, 15000, "Quiz dessiné").catch(async (e) => {
      throw new Echec(`${e.message} (cadre ${fq.url()}, corps « ${(await fq.evaluate(() => document.body.innerHTML).catch((x) => String(x))).slice(0, 400)} », data-web ${await attrOf(page, "data-web")})`);
    });
    await until(async () => (await fv.locator(".rb-vf-bouton").count()) === 2, 15000, "Vrai ou faux dessiné");
    await until(async () => (await fc.locator(".rb-carte").count()) === 1, 15000, "Cartes dessinées");
    check((await fq.locator(".rb-quiz-question").textContent()) === IMG, "Quiz : la question est affichée en texte, balise comprise");
    check((await fq.locator(".rb-act-titre").textContent()) === "Quiz <b>gras</b>" && (await fq.locator(".rb-act-consigne").textContent()) === `Choisis ${IMG}`, "Quiz : titre et consigne affichés en texte");
    check((await fq.locator(".rb-quiz-texte").allTextContents()).includes("<b>14</b>"), "Quiz : la bonne réponse « <b>14</b> » est en texte");
    check((await fv.locator(".rb-vf-affirmation").textContent()) === `<b>Vrai</b> ${IMG}`, "Vrai ou faux : l'affirmation est en texte");
    check((await fc.locator(".rb-carte").textContent()).includes("<b>recto</b>"), "Cartes : le recto est en texte");
    for (const [nom, f] of [["Quiz", fq], ["Vrai ou faux", fv], ["Cartes", fc]]) {
      check((await f.locator("img, b, i, u").count()) === 0, `${nom} : aucun élément img, b, i ou u créé par un texte`);
    }
    check((await page.locator("#stage img, #stage b, #stage u").count()) === 0, "page : aucun élément img, b ou u créé dans le tableau");

    // Jouer les trois : explication et verso en texte, fin de partie lue de leur seul cadre.
    await fq.locator(".rb-quiz-reponse").first().dispatchEvent("click");
    await fv.locator('[data-vf="vrai"]').dispatchEvent("click");
    check((await fv.locator(".rb-vf-explication").textContent()) === `<b>Parce que</b> ${IMG}`, "Vrai ou faux : l'explication est en texte");
    await fc.locator(".rb-carte").dispatchEvent("click");
    await until(async () => (await fc.locator(".rb-carte").textContent()).includes("onerror"), 5000, "verso montré");
    check((await fc.locator(".rb-carte").textContent()).includes(IMG), "Cartes : le verso est en texte");
    check((await fc.locator("img").count()) === 0 && (await fv.locator("img, b").count()) === 0, "explication et verso : aucun élément créé");
    await fc.locator(".rb-cartes-bouton").first().dispatchEvent("click");
    await until(async () => (await webRows(page)).filter((r) => r.result !== undefined).length === 3, 10000, "trois résultats de partie");
    check(true, "les trois activités jouées donnent chacune leur résultat de partie");

    // Bloc de code intrus, posé par l'éditeur.
    await press(page, "doigt", item("class-tools"));
    await page.waitForSelector("[data-class-tools]", { timeout: 15000 });
    await press(page, "doigt", '[data-class-tools] [data-class-tool="code-block"]');
    await page.waitForSelector("[data-code-sheet]", { timeout: 15000 });
    await page.fill("#rb-code-html", "<p id=i>intrus</p>");
    await page.fill("#rb-code-js", INTRUS_JS);
    await wait(500);
    await press(page, "doigt", "[data-code-submit]");
    await page.waitForSelector("[data-code-sheet]", { state: "detached", timeout: 10000 });
    await frames(page);
    await page.keyboard.press("Escape");
    await until(async () => (await webRows(page)).some((r) => r.type === "code" && r.activity !== true && r.result !== undefined), 15000, "l'intrus a envoyé sa fin de partie à son propre pont");
    const intrus = (await webRows(page)).find((r) => r.type === "code" && r.activity !== true);
    check(intrus.result.score === 99, "l'intrus : sa propre fin de partie (99) n'est lue que sur son propre bloc");
    await focusApp(page);
    const avant = await instantane(page);
    // Depuis la page : fin, geste, plein écran, rendre, main — la source n'est aucun cadre.
    await page.evaluate(() => {
      for (const m of [{ type: "fin", score: 7, total: 7 }, { type: "geste", dx: 400, dy: 300, echelle: 2 }, { type: "plein-ecran", oui: true }, { type: "rendre" }, { type: "main" }]) window.postMessage({ rb: 1, ...m }, "*");
    });
    await wait(1500);
    const apres = await instantane(page);
    check(JSON.stringify(apres.activites) === JSON.stringify(avant.activites) && apres.activites.every((a) => a.result !== null), `fin de partie venue d'un autre cadre ou de la page : les résultats des trois activités sont inchangés (${JSON.stringify(apres.activites.map((a) => a.result))})`);
    check(apres.camera === avant.camera && apres.camera === (await attrOf(page, "data-camera")), `geste venu d'un cadre ordinaire ou de la page : caméra inchangée (${apres.camera})`);
    check(apres.pleinEcran === false && apres.activites.every((a) => a.full !== true), "plein écran demandé par un bloc ordinaire ou la page : refusé (aucune activité ni page en plein écran)");
    check(apres.focus === avant.focus, `rendre et main venus d'ailleurs : le focus reste sur « ${avant.focus} »`);
    for (const [nom, f] of [["Quiz", fq], ["Vrai ou faux", fv], ["Cartes", fc]]) {
      check((await f.evaluate(() => document.querySelector('[data-act="plein-ecran"]')?.getAttribute("aria-pressed"))) === "false" && (await f.evaluate(() => document.activeElement?.tagName)) === "BODY", `${nom} : ni plein écran ni main prise par un cadre voisin`);
    }
    check(!(await page.evaluate(() => window.__piege === true)), "aucun script du fichier n'a tourné (window.__piege jamais posé)");
    for (const f of page.frames()) if (f !== page.mainFrame()) check(!(await f.evaluate(() => window.__piege === true).catch(() => false)), "témoin du piège absent de chaque cadre");

    // Inconnue : choisie, la barre n'offre ni « Image » ni pot ni « Modifier l'activité ».
    await page.keyboard.press("Escape");
    await focusApp(page);
    await page.click(item("select"));
    const titres = page.locator("#stage .rb-web-band .rb-web-title", { hasText: /^Activité$/ });
    if ((await titres.count()) > 0) {
      // Depuis T20, la bande d'une activité passe sous la boîte : on touche le bas de la boîte (comme avant), au-dessus de sa bande.
      // OT35 : la page part entière, le bloc de l'intrus peut couvrir une inconnue : on touche celle qui reste à découvert.
      const zoom = Number((await attrOf(page, "data-camera")).split(",")[0]);
      let point = null;
      for (const i of [1, 0]) {
        const b = await titres.nth(i).locator("xpath=ancestor::*[contains(@class,'rb-web-band')][1]").boundingBox();
        const p = [b.x + (400 * zoom) / 2, b.y - (250 * zoom) * 0.1];
        const couvert = await page.evaluate(([x, y]) => [...document.querySelectorAll("#stage .rb-web-host iframe")].some((f) => {
          const r = f.getBoundingClientRect();
          return x >= r.left && x <= r.right && y >= r.top && y <= r.bottom;
        }), p);
        if (!couvert && point === null) point = p;
      }
      check(point !== null, "une inconnue reste à découvert");
      const [px, py] = point;
      await tapAt(page, px, py);
      await until(async () => (await attrOf(page, "data-selection")) !== "0", 5000, "inconnue choisie").catch(async (e) => {
        throw new Echec(`${e.message} (sélection ${await attrOf(page, "data-selection")}, outil ${await attrOf(page, "data-tool")}, point ${await page.evaluate(([x, y]) => { const e = document.elementFromPoint(x, y); return e ? e.tagName + "." + e.className : "rien"; }, [b.x + (400 * zoom) / 2, b.y - (250 * zoom) * 0.1])}, boîte ${JSON.stringify(b)}, bandes ${await page.evaluate(() => [...document.querySelectorAll("#stage .rb-web-band")].map((x) => x.className + ":" + x.textContent.slice(0, 60) + JSON.stringify(x.getBoundingClientRect())).join(" ; "))})`);
      });
      const barre = await page.locator("[data-object-bar] [data-selection-action]").evaluateAll((els) => els.map((e) => `${e.getAttribute("data-selection-action")}|${e.getAttribute("aria-label") ?? ""}`));
      check(barre.length > 0 && !barre.some((t) => /^(image|edit-block|edit-activity|fill|pot)\b/.test(t) || /\bImage\b|\bpot\b/i.test(t.split("|")[1])), `inconnue choisie : ni « Image », ni pot, ni « Modifier l'activité » (${barre.map((t) => t.split("|")[0]).join(", ")})`);
    } else check(false, "titre de l'inconnue introuvable pour la choisir");

    // Requêtes.
    check(!demandes.some((d) => d.path === "/x" || d.path.endsWith("/x")), "aucune requête vers /x (l'image `src=x` n'a jamais été chargée)");
    check(externes.length === 0, `aucune requête hors de ${permis.join(", ")} (${externes.length})`);
    check(erreurs.length === 0 && dialogs.length === 0, `aucune erreur de page, aucune boîte de dialogue (${erreurs.length}, ${dialogs.length})`);
    if (coque) check(true, "coque");
  } finally {
    await ctx.close();
  }
}

/** En-tête réel de l'amorce dans la coque, lu dans bloc.rs (`bloc_response`) : sandbox, frame-ancestors, BLOC_CSP. */
function blocEnteteCoque() {
  const rs = readFileSync(join(ROOT, "crates", "roomboard-shell", "src", "bloc.rs"), "utf8");
  const fa = /BLOC_FRAME_ANCESTORS: &str = "([^"]+)"/.exec(rs)?.[1];
  const csp = /BLOC_CSP: &str = "([^"]+)"/.exec(rs)?.[1];
  if (!fa || !csp) throw new Prepa("bloc.rs : constantes introuvables");
  return `sandbox allow-scripts; frame-ancestors ${fa}; ${csp}`;
}

async function main() {
  const pw = await loadPlaywright();
  if (!pw) {
    console.error(`${LABEL} : outil absent — Playwright introuvable`);
    return 2;
  }
  if (!existsSync(join(dist, "index.html")) || !existsSync(BIN)) {
    console.error(`${LABEL} : préparation impossible — construire le web (${dist}) et la CLI (${BIN})`);
    return 2;
  }
  const tmp = mkdtempSync(join(tmpdir(), "oi82-piege-"));
  let board;
  try {
    board = boardWithActivities(tmp, "piege.roomboard", [...CONNUES, ...INCONNUES, ...ILLISIBLES]);
  } catch (e) {
    console.error(`${LABEL} : préparation impossible — ${e instanceof Error ? e.message : e}`);
    rmSync(tmp, { recursive: true, force: true });
    return 2;
  }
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
    pass = "navigateur";
    await passe(browser, { base: `http://127.0.0.1:${server.address().port}`, coque: false }, board);
    pass = "coque";
    await passe(browser, { base: "http://tauri.localhost", coque: true }, board);
    console.log(`${LABEL} : OK`);
    return 0;
  } catch (e) {
    console.error(`${LABEL} · KO — ${e instanceof Echec ? e.message : e instanceof Error ? e.stack : e}`);
    return 1;
  } finally {
    await Promise.race([browser?.close(), wait(8000)]).catch(() => undefined);
    server.close();
    rmSync(tmp, { recursive: true, force: true });
  }
}

process.exitCode = await main();
process.exit(process.exitCode);
