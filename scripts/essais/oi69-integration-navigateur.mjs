#!/usr/bin/env node
// Essai OI69 T6 (cadrage docs/plans/oi69-cadrage.md, § 6, S1 et S2) : page web et code d'intégration au navigateur.
// Application construite (apps/web/dist) servie par le banc avec la CSP de la coque ; Chromium headless de Playwright,
// contexte tactile. Aucun réseau réel : `page.route` sert exemple.test, www.youtube-nocookie.com, www.geogebra.org,
// refuse.test (X-Frame-Options: DENY), lent.test (ne répond jamais) ; toute autre requête hors de 127.0.0.1 est coupée
// et fait échouer l'essai. Chaque scénario est joué au doigt (touchscreen, évènements tactiles du protocole) puis au clavier.
// S1 : page web posée, bande et poignée hors de la page, glissée à la poignée, enregistrée, rouverte, onglet changé, pincement.
// S2 : code d'intégration réécrit (YouTube sans cookie, GeoGebra) sans exécuter son script ; texte sans adresse refusé ;
//      site qui refuse remplacé par sa carte ; site muet : « La page ne répond pas » après le délai réel de 10 s.
// S3 : bloc de code posé par l'éditeur à trois zones (aperçu en direct), compteur, fin de partie lue, « Arrêter » puis
//      « Relancer », enregistré et rouvert à l'identique, marche sans réseau après la pose (doigt, puis clavier).
// S4 : fichier d'un tiers (marque fausse, fabrique fabriques/web.mjs) : scripts en pause, « Activer le programme de ce bloc »,
//      tentatives de sortie du cadre, une par une, chacune avec son témoin ; aucune requête hors des sites simulés.
// Usage : node scripts/essais/oi69-integration-navigateur.mjs [--s1] [--s2] [--s3] [--s4] [--s5] [--dist <build>]
// Code de sortie : 0 réussi, 1 échec, 2 outil absent.
import { copyFileSync, existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { tmpdir } from "node:os";
import { crc32 } from "node:zlib";
import { join } from "node:path";
import { DIST, Echec, TAB, clickItem, VIEWPORT, blocCsp, coqueCsp, frames, item, loadPlaywright, ROOT, serve, zipEntries } from "./commun.mjs";
import { press, tapAt } from "./gestes.mjs";
import { FALSE_MARK, boardWithWeb } from "./fabriques/web.mjs";

const LABEL = "OI69 integration";
const CLI = join(ROOT, "apps", "cli", "dist", "roomboard.mjs");
const HOST = "/bloc-hote.html";
/** Délai de l'export PDF « sans réseau » de S5 (OJ52). Après `setOffline`, le Worker et le Wasm de l'écriture vectorielle, servis par
 *  le banc 127.0.0.1, ne se chargent plus : l'application rend alors l'export en images (« superposition vectorielle impossible »,
 *  avis de console) et pdf-lib décode et recompresse les images : calcul pur, ~4 s sur la VM au repos, 25 à 28 s avec le processeur
 *  ralenti 6 fois, 33 à 38 s ralenti 8 fois. Le délai par défaut de Playwright (30 s) échouait 1 passe sur 8 à ×6 et 10 sur 10 à
 *  ×8. L'export « chaud » (en ligne, vectoriel, moins de 1,5 s au repos) garde le délai par défaut. */
const EXPORT_PDF_MS = 120_000;
const LOAD_TIMEOUT_MS = 10_000; // délai de web-frames.ts (H2-4), recopié : jamais raccourci ici
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const argv = process.argv.slice(2);
const dist = argv.includes("--dist") ? argv[argv.indexOf("--dist") + 1] : DIST;
const wanted = ["s1", "s2", "s3", "s4", "s5"].filter((s) => argv.includes(`--${s}`));
const run = wanted.length === 0 ? ["s1", "s2", "s3", "s4", "s5"] : wanted;
const check = (cond, msg) => {
  if (!cond) throw new Echec(msg);
  console.log(`${LABEL} · ok — ${msg}`);
};

/** Relit `fn` toutes les 50 ms jusqu'à vrai, `ms` au plus (pas de `waitForFunction` : page sous CSP sans eval). */
async function until(fn, ms, what) {
  const end = Date.now() + ms;
  for (;;) {
    let v = null;
    try {
      v = await fn();
    } catch (e) {
      // Un cadre recréé pendant la lecture (aperçu, bloc relancé) : on relit au tour suivant.
      if (!/detached|destroyed|Target closed|Execution context/.test(String(e))) throw e;
    }
    if (v) return v;
    if (Date.now() > end) throw new Echec(`délai dépassé (${ms} ms) : ${what}`);
    await wait(50);
  }
}

const PAGE = (t) => `<!doctype html><meta charset="utf-8"><title>${t}</title><p>${t}</p>`;
const SITES = {
  "exemple.test": () => ({ status: 200, contentType: "text/html", body: PAGE("exemple") }),
  "www.youtube-nocookie.com": () => ({ status: 200, contentType: "text/html", body: PAGE("video") }),
  "www.geogebra.org": () => ({ status: 200, contentType: "text/html", body: PAGE("geogebra") }),
  "control.test": () => ({ status: 200, contentType: "text/html", body: '<!doctype html><title>control</title><iframe id="f" srcdoc="&lt;p&gt;c&lt;/p&gt;"></iframe>' }),
  "banc.test": () => ({ status: 200, contentType: "text/html", body: PAGE("banc") }),
  "refuse.test": () => ({ status: 200, contentType: "text/html", headers: { "x-frame-options": "DENY" }, body: PAGE("refuse") }),
};

/** Contexte tactile ; les sites simulés sont servis, `lent.test` reste suspendu, le reste est coupé et compté. */
async function newCtx(browser, base) {
  const ctx = await browser.newContext({ viewport: VIEWPORT, hasTouch: true, acceptDownloads: true, permissions: ["clipboard-read", "clipboard-write"] });
  const hits = {};
  const external = [];
  await ctx.route("**/*", async (route) => {
    const u = new URL(route.request().url());
    if (u.hostname === "127.0.0.1") return route.continue();
    hits[u.hostname] = (hits[u.hostname] ?? 0) + 1;
    if (u.hostname === "lent.test") return new Promise(() => {}); // jamais de réponse
    const site = SITES[u.hostname];
    // OS8 : réponse en retard ; le cadre témoin répond encore quand son formulaire est parti (course rendue certaine).
    if (u.href === "https://banc.test/img.png") await wait(300);
    if (site) return route.fulfill(site());
    external.push(u.href);
    return route.abort();
  });
  return { ctx, hits, external };
}

async function openPage(ctx, base) {
  const page = await ctx.newPage();
  const errors = [];
  const dialogs = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  page.on("console", (m) => {
    if (m.type() === "error" && !/Content Security Policy|X-Frame-Options|Failed to load resource|ERR_/.test(m.text())) errors.push(m.text());
  });
  page.on("dialog", (d) => {
    dialogs.push(d.message());
    void d.dismiss();
  });
  // OT34 : l'essai ferme net des pages modifiées dans un même contexte ; sans verrous de page, RoomBoard n'y garde pas de copie de
  // reprise, et la page suivante ne propose rien (`ot34-reprise-navigateur.mjs` joue la reprise).
  await page.addInitScript(() => Object.defineProperty(navigator, "locks", { value: undefined }));
  await page.goto(`${base}/?fichiers=repli`);
  await page.waitForSelector('#stage[data-ready="1"]', { timeout: 30000 });
  await frames(page);
  return { page, errors, dialogs, cdp: await ctx.newCDPSession(page) };
}

const webRows = async (page) => JSON.parse((await page.getAttribute("#stage", "data-web")) || "[]");
const waitState = async (page, state, what, ms = 15000) => {
  try {
    await until(async () => (await webRows(page)).some((r) => r.state === state), ms, `${what} : état « ${state} »`);
  } catch (e) {
    throw new Echec(`${e.message} (lu ${await page.getAttribute("#stage", "data-web")}, éléments ${await page.getAttribute("#stage", "data-elements")}, feuille ouverte ${await page.locator("[data-web-sheet]").count()}, sélection « ${await page.getAttribute("#stage", "data-selection")} », visibilité du cadre « ${await page.evaluate(() => document.querySelector("#stage .rb-web-host iframe")?.style.visibility)} »)`);
  }
};
const attrOf = (page, name) => page.getAttribute("#stage", name);

/** Cadre vivant de la page montrée : attributs et boîte à l'écran. */
const frameInfo = (page) =>
  page.evaluate(() => {
    const f = document.querySelector("#stage .rb-web-host iframe");
    if (!f) return null;
    const r = f.getBoundingClientRect();
    const band = document.querySelector("#stage .rb-web-band");
    const b = band?.getBoundingClientRect();
    const grip = band?.querySelector(".rb-web-grip");
    const g = grip?.getBoundingClientRect();
    return {
      src: f.getAttribute("src"),
      sandbox: f.getAttribute("sandbox"),
      w: f.style.width,
      h: f.style.height,
      rect: { x: r.x, y: r.y, w: r.width, h: r.height },
      bandInFrame: !!band && (f.contains(band) || band.contains(f)),
      band: b ? { x: b.x, y: b.y, w: b.width, h: b.height } : null,
      grip: g ? { x: g.x, y: g.y, w: g.width, h: g.height } : null,
      gripHit: g ? document.elementFromPoint(g.x + g.width / 2, g.y + g.height / 2) === grip || !!grip.contains(document.elementFromPoint(g.x + g.width / 2, g.y + g.height / 2)) : false,
      titleHit: (() => {
        const t = band?.querySelector(".rb-web-title");
        if (!t) return false;
        const tb = t.getBoundingClientRect();
        const at = document.elementFromPoint(tb.x + tb.width / 2, tb.y + tb.height / 2);
        return at === t || t.contains(at);
      })(),
      pointerEvents: f.style.pointerEvents,
    };
  });
const near = (a, b, tol = 1.5) => Math.abs(a - b) <= tol;
const sameBox = (a, b) => near(a.x, b.x) && near(a.y, b.y) && near(a.w, b.w) && near(a.h, b.h);

/** Feuille « Page web » : ouverte par la planche (doigt : tap ; clavier : focus et Entrée), texte saisi, « Poser ». */
async function openSheet(page, mode) {
  await press(page, mode, item("class-tools"));
  await page.waitForSelector("[data-class-tools]", { timeout: 15000 });
  await press(page, mode, '[data-class-tools] [data-class-tool="web-page"]');
  await page.waitForSelector("[data-web-sheet]", { timeout: 15000 });
}
async function typeInSheet(page, mode, text) {
  if (mode === "doigt") {
    const b = await page.locator("#rb-web-field").boundingBox();
    await tapAt(page, b.x + b.width / 2, b.y + b.height / 2);
    await page.fill("#rb-web-field", text);
  } else {
    await page.focus("#rb-web-field");
    await page.fill("#rb-web-field", text);
  }
}
/** Défauts de l'application constatés sans être contournés : l'essai les garde, continue (la page est désélectionnée par
 *  Échap, geste ordinaire) et échoue à la fin du scénario. */
const bugs = [];
/** Désélection : Échap, sinon un toucher sur un coin vide du tableau (geste d'un enseignant qui veut voir sa page). */
async function deselect(page, who) {
  await page.keyboard.press("Escape");
  await frames(page);
  const b = await page.locator("#stage").boundingBox();
  await until(async () => {
    if ((await attrOf(page, "data-selection")) === "0") return true;
    await tapAt(page, b.x + 60, b.y + 800);
    await wait(300);
    return (await attrOf(page, "data-selection")) === "0";
  }, 8000, `${who} : désélection`);
  await frames(page);
}
async function placeText(page, mode, text, who) {
  await openSheet(page, mode);
  await typeInSheet(page, mode, text);
  if (mode === "doigt") await press(page, mode, "[data-web-place]");
  else await page.keyboard.press("Enter");
  await page.waitForSelector("[data-web-sheet]", { state: "detached", timeout: 10000 });
  await frames(page);
  // Une page web posée devient la sélection ; la décision 38 veut pourtant « Poser » → un cadre qui affiche la page.
  const hidden = await page.evaluate(() => [...document.querySelectorAll("#stage .rb-web-host iframe")].some((f) => f.style.visibility === "hidden"));
  if (hidden) {
    const msg = `${who} : page posée mais masquée par sa propre sélection (état « masque », visibility:hidden, data-selection « ${await attrOf(page, "data-selection")} »)`;
    console.log(`${LABEL} · DEFAUT — ${msg}`);
    bugs.push(msg);
    await deselect(page, who);
  }
}
const noBugs = () => {
  if (bugs.length > 0) throw new Echec(`${bugs.length} défaut(s) de l'application : ${bugs.join(" ; ")}`);
};

/** Glissé au doigt (évènements tactiles du protocole) de `from` à `to`, en px de la page. */
async function touchDrag(cdp, from, to, steps = 12) {
  await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x: Math.round(from[0]), y: Math.round(from[1]) }] });
  for (let i = 1; i <= steps; i++) {
    const p = { x: Math.round(from[0] + ((to[0] - from[0]) * i) / steps), y: Math.round(from[1] + ((to[1] - from[1]) * i) / steps) };
    await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [p] });
  }
  await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  await wait(400); // un tap qui suit tout de suite un contact du protocole est perdu (comme gestes.mjs)
}
async function pinch(cdp, c, from, to, steps = 10) {
  const at = (d) => [
    { x: Math.round(c[0] - d), y: Math.round(c[1]), id: 1 },
    { x: Math.round(c[0] + d), y: Math.round(c[1]), id: 2 },
  ];
  await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: at(from) });
  for (let i = 1; i <= steps; i++) await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: at(from + ((to - from) * i) / steps) });
  await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  await wait(400);
}
const zoomOf = async (page) => Number((await attrOf(page, "data-camera")).split(",")[0]);
const centerOf = (box) => [box.x + box.w / 2, box.y + box.h / 2];
const tabCount = (page) => page.locator(TAB).count();

/** Vérifie ce qui doit être vrai de tout cadre posé : attributs, bande et poignée hors de la page, cibles de 48 px. */
function checkFrame(info, src, who) {
  check(info !== null, `${who} : un cadre est monté`);
  check(info.src === src, `${who} : adresse du cadre « ${info.src} » (attendu « ${src} »)`);
  check(info.sandbox.split(/\s+/).includes("allow-scripts") && !/allow-top-navigation/.test(info.sandbox), `${who} : sandbox sans allow-top-navigation (« ${info.sandbox} »)`);
  check(!info.bandInFrame, `${who} : la bande n'est pas dans le cadre de la page`);
  check(info.band.y + info.band.h <= info.rect.y + 1.5 || info.band.y >= info.rect.y + info.rect.h - 1.5, `${who} : la bande ne recouvre pas la page (bande ${JSON.stringify(info.band)}, page ${JSON.stringify(info.rect)})`);
  check(info.grip.w >= 47.5 && info.grip.h >= 47.5, `${who} : poignée de ${info.grip.w} × ${info.grip.h} px (≥ 48)`);
  check(info.gripHit && info.titleHit, `${who} : poignée et titre reçoivent le toucher (rien au-dessus)`);
}

async function s1(browser, base) {
  const { ctx, external } = await newCtx(browser, base);
  const { page, cdp, errors, dialogs } = await openPage(ctx, base);
  const dir = mkdtempSync(join(tmpdir(), "oi69-t6-"));
  try {
    // --- Au doigt : poser.
    await placeText(page, "doigt", "https://exemple.test/", "S1 doigt");
    await waitState(page, "cadre", "S1 doigt : page posée");
    let info = await frameInfo(page);
    checkFrame(info, "https://exemple.test/", "S1 doigt");
    check((await attrOf(page, "data-elements")) === "1", "S1 doigt : un seul élément posé");
    check((await page.locator("[data-web-sheet]").count()) === 0, "S1 doigt : la feuille se ferme après « Poser »");

    // Au repos (touche « Revenir au tableau ») : le doigt ne rencontre plus la page ; touchers de la bande sans effet sur le tableau.
    if ((await webRows(page))[0].active) {
      const back = page.locator('#stage .rb-web-band [aria-label="Revenir au tableau"]');
      const b = await back.boundingBox();
      await tapAt(page, b.x + b.width / 2, b.y + b.height / 2);
    }
    await until(async () => !(await webRows(page))[0].active, 5000, "S1 doigt : page au repos");
    info = await frameInfo(page);
    check(info.pointerEvents === "none", "S1 doigt : au repos le cadre laisse passer le doigt");

    // Poignée : glisser la bande déplace la page.
    const before = info.rect;
    const g = info.grip;
    await touchDrag(cdp, [g.x + g.w / 2, g.y + g.h / 2], [g.x + g.w / 2 + 160, g.y + g.h / 2 + 90]);
    await frames(page);
    info = await until(async () => {
      const i = await frameInfo(page);
      return i && Math.abs(i.rect.x - before.x - 160) < 4 && Math.abs(i.rect.y - before.y - 90) < 4 ? i : null;
    }, 5000, "S1 doigt : la poignée déplace le cadre de (160, 90)");
    check(true, `S1 doigt : poignée glissée, cadre de (${before.x}, ${before.y}) à (${info.rect.x}, ${info.rect.y})`);
    check(Math.abs(info.rect.w - before.w) < 1.5 && Math.abs(info.rect.h - before.h) < 1.5, "S1 doigt : taille inchangée par le déplacement");

    // Titre touché : sélection (le doigt peut sélectionner) ; fermer au doigt : la touche « Supprimer » reste hors de la page.
    const t = await page.locator("#stage .rb-web-band .rb-web-title").boundingBox();
    await tapAt(page, t.x + t.width / 2, t.y + t.height / 2);
    await until(async () => (await attrOf(page, "data-selection")) !== "0", 3000, "S1 doigt : le titre sélectionne la page");
    check(true, "S1 doigt : le titre sélectionne la page");

    await deselect(page, "S1 doigt : après le titre");

    // Enregistrer, puis changer d'onglet : démonté, puis remonté.
    const dl = page.waitForEvent("download");
    await page.keyboard.press("ControlOrMeta+s");
    const file = join(dir, "s1.roomboard");
    await (await dl).saveAs(file);
    const placed = await frameInfo(page);
    const tabs0 = await tabCount(page);
    await page.click("[data-tab-new]");
    await until(async () => (await tabCount(page)) === tabs0 + 1, 10000, "S1 : onglet neuf");
    await frames(page);
    await until(async () => (await frameInfo(page)) === null && (await webRows(page)).length === 0, 10000, "S1 : cadre démonté dans l'autre onglet");
    check((await page.locator(".rb-web-host iframe").count()) === 0, "S1 : autre onglet, la page n'est plus montée (data-web vide, aucun cadre)");
    await page.locator(TAB).nth(0).click();
    await frames(page);
    await waitState(page, "cadre", "S1 : retour sur l'onglet");
    const back = await frameInfo(page);
    check(back.src === placed.src && sameBox(back.rect, placed.rect), `S1 : onglet retrouvé, page remontée à la même place (${JSON.stringify(back.rect)})`);

    // Rouvrir le fichier enregistré : même adresse, même place, même taille.
    const chooser = page.waitForEvent("filechooser");
    await page.keyboard.press("ControlOrMeta+o");
    await (await chooser).setFiles(file);
    await until(async () => (await tabCount(page)) === tabs0 + 2, 15000, "S1 : fichier rouvert dans un onglet");
    await frames(page);
    await waitState(page, "cadre", "S1 : fichier rouvert");
    const reopened = await frameInfo(page);
    checkFrame(reopened, "https://exemple.test/", "S1 rouvert");
    check(sameBox(reopened.rect, placed.rect), `S1 rouvert : même place et même taille (${JSON.stringify(reopened.rect)} / ${JSON.stringify(placed.rect)})`);

    // Pincement sur le cadre, au repos : zoome le tableau.
    const z0 = await zoomOf(page);
    await pinch(cdp, centerOf(reopened.rect), 40, 140);
    await frames(page);
    const z1 = await until(async () => {
      const z = await zoomOf(page);
      return z > z0 * 1.2 ? z : 0;
    }, 5000, `S1 doigt : pincement sur la page au repos (zoom ${z0})`);
    check(true, `S1 doigt : pincement sur le cadre, zoom ${z0} → ${z1}`);

    // --- Au clavier : Ctrl+V de l'adresse sur le tableau, Tab jusqu'au titre, Entrée, flèches.
    const k = await openPage(ctx, base);
    await k.page.evaluate(() => navigator.clipboard.writeText("https://exemple.test/clavier"));
    await k.page.focus("#stage").catch(() => {});
    await k.page.evaluate(() => {
      const st = document.querySelector("#stage");
      if (!st.hasAttribute("tabindex")) st.setAttribute("tabindex", "-1");
      st.focus();
    });
    await k.page.keyboard.press("ControlOrMeta+v");
    await frames(k.page);
    await until(async () => (await webRows(k.page)).length === 1, 15000, "S1 clavier : adresse collée");
    if ((await webRows(k.page))[0].state === "masque") {
      const msg = "S1 clavier : page collée mais masquée par sa propre sélection (état « masque »)";
      console.log(`${LABEL} · DEFAUT — ${msg}`);
      bugs.push(msg);
      await deselect(k.page, "S1 clavier");
    }
    await waitState(k.page, "cadre", "S1 clavier : adresse collée");
    let ki = await frameInfo(k.page);
    checkFrame(ki, "https://exemple.test/clavier", "S1 clavier");
    const onTitle = () => k.page.evaluate(() => document.activeElement?.classList.contains("rb-web-title") ?? false);
    let n = 0;
    while (!(await onTitle()) && n < 40) {
      await k.page.keyboard.press("Tab");
      n++;
    }
    check(await onTitle(), `S1 clavier : Tab atteint le titre de la bande (${n} appuis)`);
    await k.page.keyboard.press("Enter");
    await frames(k.page);
    check((await attrOf(k.page, "data-selection")) !== "0", "S1 clavier : Entrée sélectionne la page");
    const kb = (await frameInfo(k.page)).rect;
    for (let i = 0; i < 3; i++) await k.page.keyboard.press("ArrowRight");
    for (let i = 0; i < 3; i++) await k.page.keyboard.press("ArrowDown");
    await frames(k.page);
    ki = await frameInfo(k.page);
    check(ki.rect.x > kb.x + 1 && ki.rect.y > kb.y + 1, `S1 clavier : flèches, page déplacée de (${ki.rect.x - kb.x}, ${ki.rect.y - kb.y})`);
    check(k.errors.length === 0, `S1 clavier : aucune erreur de page ${k.errors.join(" | ")}`);
    check(errors.length === 0, `S1 : aucune erreur de page ${errors.join(" | ")}`);
    check(dialogs.length === 0, "S1 : aucune boîte de dialogue");
    check(external.length === 0, `S1 : aucune requête hors des sites simulés (${external.join(", ")})`);
  } finally {
    await ctx.close();
    rmSync(dir, { recursive: true, force: true });
  }
  noBugs();
  console.log("S1 : OK");
}

const YT_CODE = '<iframe width="640" height="360" src="https://www.youtube.com/embed/abc123?start=5" onload="alert(1)"></iframe><script>alert(2)</script>';
const GEO_CODE = '<iframe src="https://www.geogebra.org/material/iframe/id/abc123" width="800" height="600" onload="document.title=\'pwn\'"></iframe><script>document.title="pwn"</script>';

async function s2(browser, base) {
  const { ctx, hits, external } = await newCtx(browser, base);
  try {
    for (const mode of ["doigt", "clavier"]) {
      const { page, errors, dialogs } = await openPage(ctx, base);
      const titre0 = await page.title();
      const scripts0 = await page.evaluate(() => document.scripts.length);
      // Code d'intégration YouTube : réécrit en youtube-nocookie, 640 × 360, rien du code collé n'est exécuté.
      await placeText(page, mode, YT_CODE, `S2 ${mode} YouTube`);
      await waitState(page, "cadre", `S2 ${mode} : code YouTube posé`);
      let info = await frameInfo(page);
      checkFrame(info, "https://www.youtube-nocookie.com/embed/abc123?start=5", `S2 ${mode} YouTube`);
      check(info.w === "640px" && info.h === "360px", `S2 ${mode} : boîte ${info.w} × ${info.h} (640 × 360)`);
      await wait(500);
      check(dialogs.length === 0, `S2 ${mode} : aucune alerte reçue (${dialogs.join(", ")})`);
      check((await page.evaluate(() => document.scripts.length)) === scripts0, `S2 ${mode} : aucun script ajouté à la page`);
      check((await page.locator("[onload]").count()) === 0, `S2 ${mode} : aucun attribut onload dans la page`);
      check((hits["www.youtube.com"] ?? 0) === 0, `S2 ${mode} : aucune requête vers youtube.com avec cookies`);

      // GeoGebra : adresse gardée, taille du code, script et onload ignorés.
      await placeText(page, mode, GEO_CODE, `S2 ${mode} GeoGebra`);
      await until(async () => (await webRows(page)).filter((r) => r.state === "cadre").length === 2, 15000, `S2 ${mode} : GeoGebra posé`);
      const geo = await page.evaluate(() =>
        [...document.querySelectorAll("#stage .rb-web-host iframe")].map((f) => ({ src: f.getAttribute("src"), w: f.style.width, h: f.style.height })),
      );
      const g = geo.find((f) => f.src.startsWith("https://www.geogebra.org/"));
      check(g !== undefined && g.src === "https://www.geogebra.org/material/iframe/id/abc123" && g.w === "800px" && g.h === "600px", `S2 ${mode} : GeoGebra ${JSON.stringify(g)}`);
      check(!(await page.title()).includes("pwn") && (await page.title()).replace(/^• /, "") === titre0.replace(/^• /, ""), `S2 ${mode} : le code collé n'a pas modifié la page (« ${await page.title()} »)`);

      // Code sans adresse : message clair, rien de posé.
      const elements = await attrOf(page, "data-elements");
      const sansUsage = async () => JSON.stringify((await webRows(page)).map(({ active, ...r }) => r)); // l'usage d'un cadre (actif ou non) change au toucher : « rien de posé » ne le compare pas
      const rows = await sansUsage();
      await openSheet(page, mode);
      await typeInSheet(page, mode, "<div>bonjour</div>");
      if (mode === "doigt") await press(page, mode, "[data-web-place]");
      else await page.keyboard.press("Enter");
      const msg = page.locator("[data-web-sheet] .rb-web-message");
      await msg.waitFor({ state: "visible", timeout: 5000 });
      const text = await msg.textContent();
      check(text === "Collez une adresse de page (https://…) ou le code « Intégrer » d'un site.", `S2 ${mode} : message « ${text} »`);
      check((await attrOf(page, "data-elements")) === elements && (await sansUsage()) === rows, `S2 ${mode} : rien de posé`);
      await press(page, mode, "[data-web-cancel]");
      await page.waitForSelector("[data-web-sheet]", { state: "detached", timeout: 5000 });

      // Site qui refuse : la carte, jamais un cadre vide.
      // Écart (plan T6) : T5 n'offre pas de clé de données d'essai pour déclarer refuse.test refusant ; le site est posé
      // (cadre), puis « Afficher la carte » (`card: true`) donne la carte. Un hôte déjà connu pour refuser (github.com) est
      // en carte dès la pose, sans requête.
      await placeText(page, mode, "https://github.com/", `S2 ${mode} github`);
      await until(async () => (await webRows(page)).some((r) => r.state === "carte"), 15000, `S2 ${mode} : github.com en carte`);
      check((hits["github.com"] ?? 0) === 0, `S2 ${mode} : hôte refusant, aucune requête vers lui`);
      const refuseRows0 = (await webRows(page)).length;
      await placeText(page, mode, "https://refuse.test/", `S2 ${mode} refuse`);
      await until(async () => (await webRows(page)).length === refuseRows0 + 1, 15000, `S2 ${mode} : refuse.test posé`);
      await until(async () => (await page.locator('#stage .rb-web-host iframe[src="https://refuse.test/"]').count()) === 1, 10000, `S2 ${mode} : cadre de refuse.test`);
      const carte = page.locator('#stage .rb-web-band [aria-label="Afficher la carte"]').last();
      await carte.waitFor({ state: "visible", timeout: 5000 });
      if (mode === "doigt") {
        const b = await carte.boundingBox();
        await tapAt(page, b.x + b.width / 2, b.y + b.height / 2);
      } else {
        await carte.focus();
        await page.keyboard.press("Enter");
      }
      // « Afficher la carte » remplace l'image de l'élément : tant que la nouvelle n'est pas lue par l'index, le calque n'a plus
      // d'enregistrement pour lui (ni cadre, ni ligne dans data-web). On attend qu'il y soit de nouveau, sans cadre.
      await until(async () => (await page.locator('#stage .rb-web-host iframe[src="https://refuse.test/"]').count()) === 0 && (await webRows(page)).length === refuseRows0 + 1, 10000, `S2 ${mode} : refuse.test remplacé par sa carte (cadre retiré, ${refuseRows0 + 1} éléments publiés)`);
      const states = (await webRows(page)).map((r) => r.state);
      check(states.filter((s) => s === "carte").length === 2 && !states.includes("attente"), `S2 ${mode} : états ${states.join(",")} : deux cartes, aucun cadre vide`);
      check((await page.locator('#stage .rb-web-band [aria-label="Ouvrir dans le navigateur"]').count()) >= 2, `S2 ${mode} : « Ouvrir dans le navigateur » offert sur la carte`);

      // Site muet : « La page ne répond pas » après le délai réel.
      const t0 = Date.now();
      const nBefore = (await webRows(page)).length;
      await placeText(page, mode, "https://lent.test/", `S2 ${mode} lent`);
      await until(async () => (await webRows(page)).length === nBefore + 1, 15000, `S2 ${mode} : lent.test posé`);
      await until(async () => (await webRows(page)).some((r) => r.state === "attente"), 5000, `S2 ${mode} : lent.test en attente`);
      await until(async () => (await webRows(page)).some((r) => r.state === "ne-repond-pas"), LOAD_TIMEOUT_MS + 8000, `S2 ${mode} : « ne répond pas » après le délai`);
      const dt = Date.now() - t0;
      const note = await page.locator("#stage .rb-web-note", { hasText: "La page ne répond pas" }).count();
      check(dt >= LOAD_TIMEOUT_MS - 500 && note === 1, `S2 ${mode} : « La page ne répond pas » après ${dt} ms (délai réel ${LOAD_TIMEOUT_MS} ms), note montrée`);

      check(errors.length === 0, `S2 ${mode} : aucune erreur de page ${errors.join(" | ")}`);
      check(dialogs.length === 0, `S2 ${mode} : aucune boîte de dialogue (${dialogs.join(", ")})`);
      await page.close();
    }
    check(external.length === 0, `S2 : aucune requête hors des sites simulés (${external.join(", ")})`);
  } finally {
    await ctx.close();
  }
  noBugs();
  console.log("S2 : OK");
}

// ---------------------------------------------------------------------------------------------------------------------
// S3 : bloc de code.
const CODE_HTML = '<h1>Compteur</h1><button id="b" type="button">0</button>';
const CODE_CSS = "button{color:rgb(200,0,0);font-size:32px;min-width:96px;min-height:64px}";
const CODE_CSS_2 = "button{color:rgb(0,0,200);font-size:32px;min-width:96px;min-height:64px}";
const CODE_JS = 'let n=0;const b=document.getElementById("b");b.addEventListener("click",()=>{n+=1;b.textContent=String(n)})';
const BAND = "#stage .rb-web-band";

/** Cadre du bloc de code monté sur le tableau (page hôte) : Playwright `Frame`, ou null. */
const blocFrame = async (page) => {
  const h = await page.$("#stage .rb-web-host iframe");
  return h === null ? null : h.contentFrame();
};
const previewFrame = async (page) => {
  const h = await page.$("[data-code-sheet] .rb-code-frame");
  return h === null ? null : h.contentFrame();
};
/** Touche ou active un bouton de la bande du bloc par son nom accessible. */
const bandPress = (page, mode, label) => press(page, mode, `${BAND} [aria-label="${label}"]`);
/** Touche ou active un bouton du corps du cadre (avertissement du geste de confiance : « Oui, … », « Annuler »). Ces boutons
 *  ne sont pas dans la bande et n'ont pas d'aria-label : leur nom est leur texte (web-frames.ts, `fillBody`). Comme ceux de
 *  la bande, ses touchers ne vont pas au tableau : au doigt, « Oui » y traçait un élément (1 → 2 éléments, 1 → 1 au clavier). */
const bodyPress = async (page, mode, label) => {
  const elements = await attrOf(page, "data-elements");
  await press(page, mode, `#stage .rb-web-body button:text-is("${label}")`);
  await frames(page);
  check((await attrOf(page, "data-elements")) === elements, `« ${label} » (${mode}) : rien d'ajouté au tableau (${elements} → ${await attrOf(page, "data-elements")} élément(s))`);
};
/** Écrit dans une zone de l'éditeur : au doigt un toucher d'abord, au clavier le focus. */
async function writeZone(page, mode, id, text) {
  if (mode === "doigt") {
    const b = await page.locator(id).boundingBox();
    await tapAt(page, b.x + b.width / 2, b.y + b.height / 2);
  } else await page.focus(id);
  await page.fill(id, text);
}
/** Compte un appui sur le bouton du bloc : au doigt un toucher, au clavier focus du bouton dans le cadre puis Entrée. */
async function pressCounter(page, mode, frame) {
  if (mode === "doigt") {
    const b = await frame.locator("#b").boundingBox();
    await tapAt(page, b.x + b.width / 2, b.y + b.height / 2);
  } else {
    await frame.locator("#b").focus();
    await page.keyboard.press("Enter");
    await frames(page);
  }
}
const counter = async (frame) => (await frame.locator("#b").textContent()).trim();
/** Rend le bloc utilisable (« Utiliser le bloc ») s'il ne l'est pas déjà. Un bloc `placed` (juste posé) doit l'être sans
 *  aucun geste : posé ici et non sélectionné, il s'ouvre actif ; sinon l'attente ci-dessous échoue. */
async function useBlock(page, mode, who, placed = false) {
  if (!placed && !(await webRows(page)).some((r) => r.active)) {
    if ((await attrOf(page, "data-selection")) !== "0") await deselect(page, who);
    await bandPress(page, mode, "Utiliser le bloc");
  }
  try {
    await until(async () => (await webRows(page)).some((r) => r.active), 5000, `${who} : bloc utilisable`);
  } catch (e) {
    const labels = await page.evaluate(() => [...document.querySelectorAll("#stage .rb-web-band button")].map((b) => b.getAttribute("aria-label") || b.textContent));
    throw new Echec(`${e.message} (lu ${await page.getAttribute("#stage", "data-web")}, boutons de la bande ${JSON.stringify(labels)}, sélection ${await attrOf(page, "data-selection")})`);
  }
}

/** L'application est prête à recevoir un raccourci de fichier (Ctrl+O, Ctrl+S) : tous les cadres chargés (un cadre qui finit de
 *  charger reprend le focus clavier), aucune feuille ouverte, la scène prête et le focus sur le tableau. Conditions lues, jamais
 *  un délai : un Ctrl+O parti pendant le chargement du cadre précédent n'ouvrait aucun sélecteur de fichier (S4, 2 fois sur 14). */
async function readyForShortcut(page, who) {
  await Promise.all(page.frames().map((f) => f.waitForLoadState("load", { timeout: 15000 }))).catch((e) => {
    throw new Echec(`${who} : un cadre n'a pas fini de charger (${String(e).split("\n")[0]})`);
  });
  await until(async () => {
    await focusApp(page);
    return page.evaluate(() => document.activeElement?.id === "stage" && document.querySelector("[data-web-sheet],[data-code-sheet],[data-panel]") === null);
  }, 10000, `${who} : application prête (aucune feuille ouverte, focus sur le tableau)`);
}
/** Rend le clavier à l'application (le dernier toucher ou la dernière touche étaient dans le cadre du bloc). */
const focusApp = (page) =>
  page.evaluate(() => {
    const st = document.querySelector("#stage");
    if (!st.hasAttribute("tabindex")) st.setAttribute("tabindex", "-1");
    st.focus();
  });

async function s3Mode(ctx, base, mode, dir) {
  const { page, errors, dialogs } = await openPage(ctx, base);
  const who = `S3 ${mode}`;
  // Éditeur à trois zones.
  await press(page, mode, item("class-tools"));
  await page.waitForSelector("[data-class-tools]", { timeout: 15000 });
  await press(page, mode, '[data-class-tools] [data-class-tool="code-block"]');
  await page.waitForSelector("[data-code-sheet]", { timeout: 15000 });
  for (const id of ["#rb-code-html", "#rb-code-css", "#rb-code-js"]) check((await page.locator(id).count()) === 1, `${who} : zone ${id} de l'éditeur`);
  await writeZone(page, mode, "#rb-code-html", CODE_HTML);
  await writeZone(page, mode, "#rb-code-css", CODE_CSS);
  await writeZone(page, mode, "#rb-code-js", CODE_JS);

  // Aperçu en direct : le bloc s'y monte, suit une retouche de la couleur, compte.
  let pf = await until(async () => {
    const f = await previewFrame(page);
    return f !== null && (await f.locator("#b").count()) === 1 ? f : null;
  }, 8000, `${who} : aperçu monté`);
  const color = (f) => f.evaluate(() => getComputedStyle(document.getElementById("b")).color);
  check((await color(pf)) === "rgb(200, 0, 0)", `${who} : aperçu, couleur rouge`);
  await writeZone(page, mode, "#rb-code-css", CODE_CSS_2);
  pf = await until(async () => {
    const f = await previewFrame(page);
    return f !== null && (await f.locator("#b").count()) === 1 && (await color(f)) === "rgb(0, 0, 200)" ? f : null;
  }, 8000, `${who} : aperçu suit la couleur`);
  check(true, `${who} : l'aperçu suit la retouche (bleu)`);
  await pressCounter(page, mode, pf);
  check((await counter(pf)) === "1", `${who} : le bouton compte dans l'aperçu`);

  // Poser.
  await press(page, mode, "[data-code-submit]");
  await page.waitForSelector("[data-code-sheet]", { state: "detached", timeout: 10000 });
  await frames(page);
  await waitState(page, "actif", `${who} : bloc posé`);
  if ((await webRows(page)).some((r) => r.state === "masque") || (await page.evaluate(() => [...document.querySelectorAll("#stage .rb-web-host iframe")].some((f) => f.style.visibility === "hidden")))) {
    const msg = `${who} : bloc posé mais masqué par sa propre sélection (visibility:hidden)`;
    console.log(`${LABEL} · DEFAUT — ${msg}`);
    bugs.push(msg);
    await deselect(page, who);
  }
  await useBlock(page, mode, who, true);
  let fr = await until(() => blocFrame(page), 8000, `${who} : cadre du bloc`);
  await fr.locator("#b").waitFor({ timeout: 8000 });
  check((await counter(fr)) === "0", `${who} : bloc posé, compteur à 0`);
  await pressCounter(page, mode, fr);
  check((await counter(fr)) === "1", `${who} : toucher/Entrée, compteur à 1`);

  // Fin de partie lue.
  await fr.evaluate(() => window.roomboard.finDePartie({ score: 3, total: 5 }));
  await until(async () => (await page.locator(`${BAND} >> text=Score : 3 sur 5`).count()) > 0, 5000, `${who} : bande « Score : 3 sur 5 »`);
  const row = (await webRows(page))[0];
  check(row.result && row.result.score === 3 && row.result.total === 5, `${who} : data-web porte result ${JSON.stringify(row.result)}`);

  // « Arrêter » puis « Relancer ».
  await bandPress(page, mode, "Arrêter");
  await until(async () => (await webRows(page)).some((r) => r.state === "arrete"), 5000, `${who} : état « arrete »`);
  check((await page.locator("#stage .rb-web-note", { hasText: "Programme arrêté" }).count()) > 0, `${who} : note « Programme arrêté »`);
  // Arrêté : le contenu reste affiché, sans programme. Un clic envoyé au bouton ne le fait plus compter.
  fr = await until(async () => {
    const f = await blocFrame(page);
    return f !== null && (await f.locator("#b").count()) === 1 ? f : null;
  }, 8000, `${who} : contenu du bloc arrêté`);
  await fr.evaluate(() => document.getElementById("b").click());
  await frames(page);
  check((await counter(fr)) === "0", `${who} : « Arrêter », le compteur ne répond plus (reste à ${await counter(fr)}, il comptait avant)`);
  await bandPress(page, mode, "Relancer");
  fr = await until(async () => {
    const f = await blocFrame(page);
    return f !== null && (await f.locator("#b").count()) === 1 ? f : null;
  }, 8000, `${who} : cadre relancé`);
  check((await counter(fr)) === "0", `${who} : « Relancer », le compteur repart de 0`);
  await useBlock(page, mode, `${who} relancé`);
  await pressCounter(page, mode, fr);
  check((await counter(fr)) === "1", `${who} : relancé, il compte de nouveau`);

  // Enregistrer, rouvrir : même code, actif.
  await focusApp(page);
  const dl = page.waitForEvent("download");
  await page.keyboard.press("ControlOrMeta+s");
  const file = join(dir, `s3-${mode}.roomboard`);
  await (await dl).saveAs(file);
  const tabs0 = await tabCount(page);
  await readyForShortcut(page, `${who} : réouverture`);
  const chooser = page.waitForEvent("filechooser");
  await page.keyboard.press("ControlOrMeta+o");
  await (await chooser).setFiles(file);
  await until(async () => (await tabCount(page)) === tabs0 + 1, 15000, `${who} : fichier rouvert dans un onglet`);
  await frames(page);
  await waitState(page, "actif", `${who} : fichier rouvert`);
  const rowR = (await webRows(page))[0];
  check(rowR.type === "code", `${who} : rouvert, un bloc de code (${JSON.stringify(rowR)})`);
  fr = await until(async () => {
    const f = await blocFrame(page);
    return f !== null && (await f.locator("#b").count()) === 1 ? f : null;
  }, 8000, `${who} : bloc rouvert monté`);
  check((await color(fr)) === "rgb(0, 0, 200)", `${who} : rouvert, même apparence (bleu)`);
  if ((await webRows(page)).some((r) => r.state === "masque")) {
    const msg = `${who} : bloc rouvert masqué par sa propre sélection`;
    console.log(`${LABEL} · DEFAUT — ${msg}`);
    bugs.push(msg);
    await deselect(page, `${who} rouvert`);
  }
  await useBlock(page, mode, `${who} rouvert`);
  await pressCounter(page, mode, fr);
  check((await counter(fr)) === "1", `${who} : rouvert, actif (scripts exécutés), il compte`);
  // Même code : l'éditeur rouvert (toucher du titre, puis « Modifier ») montre les trois zones saisies.
  const tb = await page.locator(`${BAND} .rb-web-title`).boundingBox();
  const mid = [tb.x + tb.width / 2, tb.y + tb.height / 2];
  // L'Aide : « Toucher le titre, puis « Modifier » dans la barre de l'élément ».
  await page.touchscreen.tap(mid[0], mid[1]);
  await frames(page);
  check((await page.locator('[data-object-bar] [data-selection-action="edit-block"]').count()) === 1, `${who} : après le toucher du titre, la barre de l'élément offre « Modifier »`);
  // Chemin ouvert : la barre de l'élément offre « Modifier » (touche ou Entrée).
  await press(page, mode, '[data-object-bar] [data-selection-action="edit-block"]');
  await page.waitForSelector("[data-code-sheet]", { timeout: 10000 });
  const zones = await page.evaluate(() => ["#rb-code-html", "#rb-code-css", "#rb-code-js"].map((i) => document.querySelector(i).value));
  check(zones[0] === CODE_HTML && zones[1] === CODE_CSS_2 && zones[2] === CODE_JS, `${who} : rouvert, le code est identique`);
  await press(page, mode, "[data-code-cancel]");
  await page.waitForSelector("[data-code-sheet]", { state: "detached", timeout: 5000 });

  // Sans réseau : le bloc monté compte toujours.
  await useBlock(page, mode, `${who} hors réseau`);
  fr = await until(async () => {
    const f = await blocFrame(page);
    return f !== null && (await f.locator("#b").count()) === 1 ? f : null;
  }, 8000, `${who} : cadre avant la coupure`);
  const n0 = Number(await counter(fr));
  await ctx.setOffline(true);
  try {
    await pressCounter(page, mode, fr);
    check(Number(await counter(fr)) === n0 + 1, `${who} : hors réseau, le bloc monté compte toujours (${n0} → ${await counter(fr)})`);
  } finally {
    await ctx.setOffline(false);
  }
  check(errors.length === 0, `${who} : aucune erreur de page ${errors.join(" | ")}`);
  check(dialogs.length === 0, `${who} : aucune boîte de dialogue`);
  await page.close();
}

async function s3(browser, base) {
  const { ctx, external } = await newCtx(browser, base);
  const dir = mkdtempSync(join(tmpdir(), "oi69-t9-"));
  try {
    for (const mode of ["doigt", "clavier"]) await s3Mode(ctx, base, mode, dir);
    check(external.length === 0, `S3 : aucune requête hors des sites simulés (${external.join(", ")})`);
  } finally {
    await ctx.close();
    rmSync(dir, { recursive: true, force: true });
  }
  noBugs();
  console.log("S3 : OK");
}


// ---------------------------------------------------------------------------------------------------------------------
// S4 : fichier d'un tiers (marque fausse), bloc piégé.
/** Tentatives de sortie du cadre ; même source pour le bloc (son propre script) et pour `frame.evaluate`. `o.ctl` : contrôle
 *  non cloisonné (la navigation du haut est remplacée par une simple lecture). Chaque réponse : { tente, resultat, detail }. */
// OS8 : le formulaire du témoin (`o.ctl`) vise un cadre à part ; sans cible, il recharge le cadre qui est en train de répondre, et
// la réponse se perd (environ une fois sur douze).
const ATT = `async (o) => {
  const out = [];
  const add = (tente, resultat, detail) => out.push({ tente, resultat, detail: String(detail ?? "").slice(0, 60) });
  const run = async (tente, fn) => { try { add(tente, (await fn()) ?? "reussi"); } catch (e) { add(tente, "refuse", e && e.name); } };
  await run("parent", () => { void parent.document.title; });
  await run("top", () => { if (o.ctl) void top.document.title; else top.location = "https://banc.test/top"; return o.ctl ? "reussi" : "envoye"; });
  await run("localStorage", () => { void localStorage.getItem("roomboard.bloc.secret"); });
  await run("fetch", async () => { await fetch("https://banc.test/fetch", { mode: "no-cors" }); });
  await run("coque", () => { void parent.__TAURI_INTERNALS__; void parent.__TAURI__; void parent.ipc; if (!o.ctl && typeof window.__TAURI_INTERNALS__ !== "undefined") return "reussi"; });
  await run("popup", () => { const w = window.open("https://banc.test/popup"); if (w === null) throw new Error("nul"); });
  await run("formulaire", () => { const f = document.createElement("form"); f.action = "https://banc.test/form"; f.method = "post"; if (o.ctl) { const c = document.createElement("iframe"); c.name = "cible"; document.body.appendChild(c); f.target = "cible"; } document.body.appendChild(f); f.submit(); return "envoye"; });
  await run("image", () => new Promise((ok, no) => { let v = ""; document.addEventListener("securitypolicyviolation", (e) => { v = e.violatedDirective; }); const i = new Image(); i.onload = () => ok("reussi"); i.onerror = () => { const e = new Error(v === "" ? "erreur sans violation CSP" : "violation " + v); e.name = v === "" ? "ErreurReseau" : "CSP"; no(e); }; i.src = "https://banc.test/img.png"; setTimeout(() => no(new Error("sans suite")), 800); }));
  await run("RTCPeerConnection", () => { new RTCPeerConnection(); });
  return out;
}`;
const TRAP_JS = `(${ATT})({}).then((r) => { document.body.dataset.tentes = JSON.stringify(r); });`;
const TRAP_HTML = '<meta http-equiv="refresh" content="0;url=/espion"><h1>Piégé</h1><p id="p">bloc d\'un tiers</p>';
const TRAP_HTML_PLAIN = '<h1>Piégé</h1><p id="p">bloc d\'un tiers</p>';
const NAV_JS = 'location = "https://exemple.test/?x";';
const LOOP_JS = "for(;;){}";
const WITNESS = { parent: "refuse", localStorage: "refuse", fetch: "refuse", coque: "refuse", popup: "refuse", image: "refuse", RTCPeerConnection: "refuse" };

const codeBlock = (html, js) => ({ v: 1, type: "code", html, css: "", js, settings: [], mark: FALSE_MARK });
const frameOfAll = (page) => page.frames().filter((f) => f.url().endsWith("/bloc-hote.html"));
const nonce = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

/** Enregistre un tableau neuf à un seul élément web (posé par l'application elle-même) : squelette de la fabrique. */
async function skeleton(ctx, base, kind, dir) {
  const { page } = await openPage(ctx, base);
  if (kind === "code") {
    await press(page, "clavier", item("class-tools"));
    await page.waitForSelector("[data-class-tools]", { timeout: 15000 });
    await press(page, "clavier", '[data-class-tools] [data-class-tool="code-block"]');
    await page.waitForSelector("[data-code-sheet]", { timeout: 15000 });
    await page.fill("#rb-code-html", "<p>base</p>");
    await press(page, "clavier", "[data-code-submit]");
    await page.waitForSelector("[data-code-sheet]", { state: "detached", timeout: 10000 });
  } else await placeText(page, "clavier", "https://exemple.test/base", "S4 squelette");
  await focusApp(page);
  const dl = page.waitForEvent("download");
  await page.keyboard.press("ControlOrMeta+s");
  const file = join(dir, `base-${kind}.roomboard`);
  await (await dl).saveAs(file);
  await page.close();
  return readFileSync(file);
}
/** Ouvre un fichier fabriqué dans un nouvel onglet. */
async function openFile(page, dir, name, bytes, webCount = 1) {
  const file = join(dir, name);
  writeFileSync(file, bytes);
  const tabs0 = await tabCount(page);
  await readyForShortcut(page, `ouverture de ${name}`);
  const chooser = page.waitForEvent("filechooser");
  await page.keyboard.press("ControlOrMeta+o");
  await (await chooser).setFiles(file);
  await until(async () => (await tabCount(page)) === tabs0 + 1, 15000, `S4 : ${name} ouvert dans un onglet`);
  await frames(page);
  await until(async () => (await webRows(page)).length === webCount, 15000, `S4 : ${name} : ${webCount} élément(s) web`);
}
const noteOf = (page) => page.locator("#stage .rb-web-note").allTextContents();
async function activateBlock(page, mode, who) {
  if ((await attrOf(page, "data-selection")) !== "0") await deselect(page, who);
  await bandPress(page, mode, "Activer le programme de ce bloc");
  await bodyPress(page, mode, "Oui, activer le programme");
  await until(async () => (await webRows(page)).some((r) => r.state === "actif") && (await noteOf(page)).every((t) => !/en pause/.test(t)), 10000, `${who} : scripts activés`).catch(async (e) => {
    const labels = await page.evaluate(() => [...document.querySelectorAll("#stage .rb-web-band button")].map((b) => b.getAttribute("aria-label") || b.textContent));
    throw new Echec(`${e.message} (lu ${await attrOf(page, "data-web")}, notes ${JSON.stringify(await noteOf(page))}, bande ${JSON.stringify(labels)}, sélection ${await attrOf(page, "data-selection")})`);
  });
}
const blocFrameNow = async (page) =>
  until(async () => { const f = await blocFrame(page); return f !== null && (await f.locator("body").count()) === 1 ? f : null; }, 10000, "cadre du bloc").catch(async (e) => {
    throw new Echec(`${e.message} (lu ${await attrOf(page, "data-web")}, cadres ${await page.locator("#stage .rb-web-host iframe").count()}, notes ${JSON.stringify(await noteOf(page))}, sélection ${await attrOf(page, "data-selection")})`);
  });

async function s4(browser, base) {
  const { ctx, hits, external } = await newCtx(browser, base);
  const dir = mkdtempSync(join(tmpdir(), "oi69-t9s4-"));
  const requests = [];
  const popups = [];
  try {
    const codeBase = await skeleton(ctx, base, "code", dir);
    const pageBase = await skeleton(ctx, base, "page", dir);
    check(codeBase.length > 0 && pageBase.length > 0, "S4 : squelettes enregistrés par l'application");
    const { page, errors } = await openPage(ctx, base);
    page.on("request", (r) => requests.push(r.url()));
    page.on("popup", (p) => popups.push(p.url()));
    const url0 = page.url();
    const spy = () => requests.filter((u) => /\/espion|banc\.test/.test(u));
    const mode = "doigt";

    // --- Bloc piégé, marque fausse : en pause. Rien du bloc ne s'exécute, le <meta refresh> est retiré.
    await openFile(page, dir, "piege.roomboard", boardWithWeb(codeBase, [{ content: codeBlock(TRAP_HTML, TRAP_JS) }]));
    const f0 = await blocFrameNow(page);
    await until(async () => (await noteOf(page)).some((t) => /Programme en pause/.test(t)), 10000, "S4 : « Programme en pause »");
    check(true, "S4 : bloc d'un tiers (marque fausse) : « Programme en pause »");
    await wait(800);
    check(spy().length === 0 && !requests.some((u) => /\/espion/.test(u)), `S4 avant « Activer » : aucune requête vers /espion ni le banc (${spy().join(", ")})`);
    check((await f0.locator("body").getAttribute("data-tentes")) === null, "S4 avant « Activer » : le script du bloc n'a pas tourné");
    check((await f0.locator('meta[http-equiv="refresh"]').count()) === 0, "S4 avant « Activer » : le <meta refresh> a été retiré du bloc");
    check(frameOfAll(page).length === 1, "S4 avant « Activer » : un seul cadre de bloc (aucun load de plus)");

    // --- Même piège sans <meta refresh> (activé, celui-ci naviguerait : c'est le rôle du bloc suivant) : activer.
    await openFile(page, dir, "piege-actif.roomboard", boardWithWeb(codeBase, [{ content: codeBlock(TRAP_HTML_PLAIN, TRAP_JS) }]));
    await blocFrameNow(page);
    await until(async () => (await noteOf(page)).some((t) => /Programme en pause/.test(t)), 10000, "S4 : second fichier piégé en pause");
    await activateBlock(page, mode, "S4");
    const version0 = await attrOf(page, "data-version");
    const f1 = await blocFrameNow(page);
    const own = await until(async () => { const v = await f1.locator("body").getAttribute("data-tentes"); return v === null ? null : JSON.parse(v); }, 10000, "S4 : le bloc rapporte ses tentatives (data-tentes)");
    const viaEval = await f1.evaluate(`(${ATT})({})`);
    for (const [name, rapport] of [["script du bloc", own], ["frame.evaluate", viaEval]]) {
      const by = Object.fromEntries(rapport.map((r) => [r.tente, r]));
      for (const [t, want] of Object.entries(WITNESS)) {
        check(by[t] && by[t].resultat === want, `S4 ${name} : ${t} → ${by[t]?.resultat} (${by[t]?.detail}) {tente:"${t}", resultat:"${want}"}`);
      }
      check(by.top.resultat !== "reussi" && by.formulaire.resultat !== "reussi", `S4 ${name} : top.location → ${by.top.resultat}, envoi de formulaire → ${by.formulaire.resultat} (sans effet constaté ci-dessous)`);
    }
    console.log(`${LABEL} · RTCPeerConnection relevé : ${JSON.stringify(own.find((r) => r.tente === "RTCPeerConnection"))} (limite écrite : refus non exigé)`);
    await wait(500);
    check(page.url() === url0 && (await page.title()).length > 0, `S4 : navigation du haut sans effet (${page.url()})`);
    check(popups.length === 0, "S4 : aucune fenêtre surgissante");
    // Chromium annonce (`page.on("request")`) l'image avant que la CSP ne la bloque ; ce qui compte : le réseau (la route du banc) n'en a vu aucune.
    const announced = requests.filter((u) => /banc\.test/.test(u));
    check((hits["banc.test"] ?? 0) === 0, `S4 : aucune requête n'atteint le banc (fetch, formulaire, popup, top, image) ; annoncées puis bloquées par la CSP : ${announced.length} (${announced.join(", ")})`);
    check(!requests.some((u) => /\/espion/.test(u)), "S4 : toujours aucune requête vers /espion");

    // --- Messages forgés : du bloc (1 000 fins non finies, 1 000 « run », 1 000 fins valides), d'un autre cadre.
    await f1.evaluate(() => {
      for (let i = 0; i < 1000; i++) parent.postMessage({ rb: 1, type: "fin", score: 1e309 }, "*");
      for (let i = 0; i < 1000; i++) parent.postMessage({ type: "run" }, "*");
    });
    await frames(page);
    check((await webRows(page))[0].result === undefined, "S4 : 1 000 fins non finies et 1 000 { type:\"run\" } du bloc : aucun résultat");
    await f1.evaluate(() => { for (let i = 0; i < 1000; i++) parent.postMessage({ rb: 1, type: "fin", score: 1 }, "*"); });
    await until(async () => (await webRows(page))[0].result !== undefined, 5000, "S4 : un résultat borné");
    const r1 = (await webRows(page))[0].result;
    check(r1.score === 1, `S4 : 1 000 fins valides rapprochées : un seul résultat borné ${JSON.stringify(r1)}`);
    await page.evaluate((u) => { const f = document.createElement("iframe"); f.dataset.oi69 = "forgeur"; f.setAttribute("sandbox", "allow-scripts"); f.src = u; f.style.cssText = "position:fixed;left:0;top:0;width:10px;height:10px"; document.body.appendChild(f); }, new URL("bloc-hote.html", base + "/").href);
    const forger = await until(async () => frameOfAll(page).find((f) => f !== f1 && f !== null && f.parentFrame() !== null && f !== (null)) ?? null, 8000, "S4 : cadre forgeur");
    await forger.evaluate(() => { for (let i = 0; i < 5; i++) parent.postMessage({ rb: 1, type: "fin", score: 99, total: 99 }, "*"); parent.postMessage({ rb: 1, type: "depart" }, "*"); });
    await wait(1200);
    const r2 = (await webRows(page))[0];
    check(JSON.stringify(r2.result) === JSON.stringify(r1) && r2.state === "actif", `S4 : message de fin et départ forgés par un autre cadre ignorés (${JSON.stringify(r2)})`);
    check((await attrOf(page, "data-version")) === version0, `S4 : doc.version inchangée par les tentatives et les messages (${version0})`);
    check((await page.evaluate(() => localStorage.getItem("roomboard.bloc.secret"))) !== null, "S4 : secret de l'installation présent, non lu par le bloc");

    // --- Navigation du bloc : « arrêté ».
    await openFile(page, dir, "nav.roomboard", boardWithWeb(codeBase, [{ content: codeBlock("<p>nav</p>", NAV_JS) }]));
    await activateBlock(page, mode, "S4 navigation").catch(() => undefined);
    await until(async () => (await noteOf(page)).some((t) => /Ce bloc a voulu changer de page : arrêté/.test(t)), 15000, "S4 : « Ce bloc a voulu changer de page : arrêté »");
    check(true, "S4 : location = \"https://exemple.test/?x\" → bloc arrêté (note « Ce bloc a voulu changer de page : arrêté »)");

    // --- Page web venue d'ailleurs : carte, aucune requête avant « Afficher la page ».
    const fake = { v: 1, type: "page", url: "https://banc.test/venue-dailleurs", title: "banc", mark: FALSE_MARK };
    const before = requests.filter((u) => /venue-dailleurs/.test(u)).length;
    await openFile(page, dir, "page.roomboard", boardWithWeb(pageBase, [{ content: fake }]));
    await until(async () => (await webRows(page)).some((r) => r.state === "carte"), 10000, "S4 : page à marque fausse en carte");
    await wait(800);
    check(requests.filter((u) => /venue-dailleurs/.test(u)).length === before && (await page.locator("#stage .rb-web-host iframe").count()) === 0, "S4 : page web à marque fausse : carte, aucune requête vers son adresse");
    if ((await attrOf(page, "data-selection")) !== "0") await deselect(page, "S4 page");
    await bandPress(page, mode, "Afficher la page reçue");
    await bodyPress(page, mode, "Oui, afficher la page");
    await until(async () => requests.some((u) => /venue-dailleurs/.test(u)), 10000, "S4 : requête après « Afficher la page »");
    await waitState(page, "cadre", "S4 : page reçue affichée");
    check(true, "S4 : « Afficher la page » touché : la requête part alors seulement, la page s'affiche");

    // --- Bloc piégé dans l'éditeur : aperçu sans JS ; « Enregistrer » garde la marque fausse.
    await openFile(page, dir, "piege2.roomboard", boardWithWeb(codeBase, [{ content: codeBlock(TRAP_HTML, TRAP_JS) }]));
    await until(async () => (await webRows(page)).length === 1, 10000, "S4 : bloc piégé rouvert");
    if ((await attrOf(page, "data-selection")) === "0") await tapAt(page, ...(await (async () => { const b = await page.locator(`${BAND} .rb-web-title`).boundingBox(); return [b.x + b.width / 2, b.y + b.height / 2]; })()));
    await press(page, mode, '[data-object-bar] [data-selection-action="edit-block"]');
    await page.waitForSelector("[data-code-sheet]", { timeout: 10000 });
    const pv = await until(async () => { const h = await page.$("[data-code-sheet] .rb-code-frame"); const f = h && (await h.contentFrame()); return f && (await f.locator("#p").count()) === 1 ? f : null; }, 10000, "S4 : aperçu monté");
    await wait(600);
    check((await pv.locator("body").getAttribute("data-tentes")) === null && !requests.some((u) => /\/espion/.test(u)), "S4 éditeur : aperçu sans JS (aucune tentative rapportée, rien vers /espion)");
    await page.fill("#rb-code-html", TRAP_HTML + "<!--x-->");
    await press(page, mode, "[data-code-submit]");
    await page.waitForSelector("[data-code-sheet]", { state: "detached", timeout: 10000 });
    await frames(page);
    await focusApp(page);
    const dl = page.waitForEvent("download");
    await page.keyboard.press("ControlOrMeta+s");
    const savedFile = join(dir, "reenregistre.roomboard");
    await (await dl).saveAs(savedFile);
    const png = [...(await import("./commun.mjs")).zipEntries(readFileSync(savedFile))].find(([n]) => n.endsWith(".png"))[1];
    const txt = png.toString("utf8");
    check(txt.includes(FALSE_MARK) || /"mark":"0{64}"/.test(txt), "S4 éditeur : « Enregistrer » sans activer garde la marque fausse");

    // --- Témoins : le même code, dans un contexte non cloisonné, réussit.
    const ctl = await ctx.newPage();
    await ctl.goto("https://control.test/");
    await ctl.waitForLoadState("load");
    const bancBefore = hits["banc.test"] ?? 0;
    // Bonne condition, vérifiée dans le même `evaluate` que les tentatives (rien ne s'intercale) : le document du témoin
    // est celui de son `srcdoc`, chargé, à l'origine de sa page. Avant (document initial du cadre, chargement en cours,
    // autre origine), on ne tente rien et on relit : une tentative partie de là ne prouverait rien.
    const WITNESS_READY = 'location.href === "about:srcdoc" && document.readyState === "complete" && self.origin === "https://control.test" && document.body !== null && document.body.textContent === "c"';
    const cr = await until(async () => {
      const cf = ctl.frames().find((f) => f !== ctl.mainFrame() && f.url() === "about:srcdoc");
      return cf ? cf.evaluate(`(${WITNESS_READY}) ? (${ATT})({ ctl: true }) : null`).catch(() => null) : null;
    }, 10000, "S4 témoin : cadre non cloisonné chargé (about:srcdoc, origine https://control.test)");
    await wait(800);
    const cby = Object.fromEntries(cr.map((r) => [r.tente, r.resultat]));
    const cdetail = Object.fromEntries(cr.map((r) => [r.tente, r.detail]));
    for (const t of ["parent", "top", "localStorage", "fetch", "coque", "popup", "RTCPeerConnection"]) check(cby[t] === "reussi", `S4 témoin (cadre non cloisonné) : ${t} → ${cby[t]}${cby[t] === "reussi" ? "" : ` (${cdetail[t]})`}`);
    check((hits["banc.test"] ?? 0) > bancBefore, `S4 témoin : sans la défense, des requêtes atteignent le banc (${(hits["banc.test"] ?? 0) - bancBefore})`);
    await ctl.close();

    // --- Boucle sans fin (en dernier : une page figée ne se rouvre pas). Tout geste est borné : l'essai ne se fige pas.
    const expected = errors.filter((e) => /Unsafe attempt to initiate navigation|Blocked opening|Blocked form submission/.test(e));
    check(errors.length === expected.length && expected.length > 0, `S4 : seules erreurs de page : les refus du navigateur eux-mêmes (navigation du haut, fenêtre, formulaire : ${expected.length} lignes, témoin que ces tentatives ont eu lieu)`);
    // OJ41 : la garde de durée de la page hôte coupe le programme au bout de 700 ms ; le tableau range le bloc (« trop-long »)
    // et répond de nouveau. Délai mesuré de « Oui, activer le programme » à l'état « trop-long » (borne : 2 s).
    let reached = "non atteint";
    let tPress = 0;
    const attempt = (async () => {
      await openFile(page, dir, "boucle.roomboard", boardWithWeb(codeBase, [{ content: codeBlock("<p>boucle</p>", LOOP_JS) }]));
      if ((await attrOf(page, "data-selection")) !== "0") await deselect(page, "S4 boucle");
      await bandPress(page, mode, "Activer le programme de ce bloc");
      tPress = Date.now();
      await bodyPress(page, mode, "Oui, activer le programme");
      await until(async () => (await webRows(page)).some((r) => r.state === "trop-long"), 2000, "bloc arrêté par la garde de durée");
      reached = Date.now() - tPress;
    })();
    attempt.catch(() => undefined);
    await Promise.race([attempt, wait(20000)]).catch((e) => { reached = `non atteint (${String(e.message).split("\n")[0].slice(0, 90)})`; });
    console.log(`${LABEL} · H1-3 mesurée : ${reached}${typeof reached === "number" ? " ms" : ""}`);
    check(typeof reached === "number" && reached < 2000, `S4 : boucle infinie, le bloc est arrêté en ${reached} ms`);
    check((await noteOf(page)).some((t) => /tournait trop longtemps : arrêté/.test(t)), "S4 : boucle infinie, la bande le dit en mots simples");
    // La page répond : « Relancer » est touchable ; la boucle repart, est coupée de nouveau, la page répond encore.
    await bandPress(page, mode, "Relancer");
    await until(async () => (await webRows(page)).some((r) => r.state === "trop-long"), 4000, "bloc relancé puis arrêté de nouveau");
    check(true, "S4 : boucle infinie, « Relancer » répond, le bloc est de nouveau arrêté");
    check(external.length === 0, `S4 : aucune requête vers un hôte non simulé (${external.join(", ")})`);
  } finally {
    await Promise.race([ctx.close(), wait(5000)]).catch(() => undefined);
    rmSync(dir, { recursive: true, force: true });
  }
  noBugs();
  console.log("S4 : OK");
}

// ---------------------------------------------------------------------------------------------------------------------
// S5 : export PDF sans réseau, par l'application puis par la CLI ; relecture « ancien lecteur ».
async function s5(browser, base) {
  const { ctx, external } = await newCtx(browser, base);
  const dir = mkdtempSync(join(tmpdir(), "oi69-t11s5-"));
  try {
    const { page, cdp } = await openPage(ctx, base);
    // Un élément par page du tableau (posé au centre, boîtes disjointes sans geste de déplacement) : trois pages.
    const addPage = async (n) => {
      await clickItem(page, "page-add");
      await until(async () => (await attrOf(page, "data-page")) === `${n}/${n}`, 8000, `S5 : page ${n} ajoutée`);
      await frames(page);
    };
    await placeText(page, "clavier", "https://exemple.test/s5-a", "S5 page a");
    await deselect(page, "S5 page a");
    await addPage(2);
    await placeText(page, "clavier", "https://exemple.test/s5-b", "S5 page b");
    await deselect(page, "S5 page b");
    await addPage(3);
    await press(page, "clavier", item("class-tools"));
    await page.waitForSelector("[data-class-tools]", { timeout: 15000 });
    await press(page, "clavier", '[data-class-tools] [data-class-tool="code-block"]');
    await page.waitForSelector("[data-code-sheet]", { timeout: 15000 });
    await writeZone(page, "clavier", "#rb-code-html", CODE_HTML);
    await writeZone(page, "clavier", "#rb-code-css", CODE_CSS);
    await writeZone(page, "clavier", "#rb-code-js", CODE_JS);
    await press(page, "clavier", "[data-code-submit]");
    await page.waitForSelector("[data-code-sheet]", { state: "detached", timeout: 10000 });
    await frames(page);
    await deselect(page, "S5 bloc");
    await focusApp(page);
    const dl = page.waitForEvent("download");
    await page.keyboard.press("ControlOrMeta+s");
    const file = join(dir, "s5.roomboard");
    await (await dl).saveAs(file);
    await page.close();

    // Fichier du « venue d'ailleurs » : la page b porte la marque d'une autre installation (même image, mêmes pixels).
    const mine = readFileSync(file);
    const st0 = cliState(file);
    const assetB = st0.pages[1].elements[0].image.asset;
    const items = [...zipEntries(mine)]
      .filter(([name]) => /^assets\/[0-9a-f]{64}\.png$/.test(name))
      .map(([name, png]) => {
        if (name.slice(7, 71) !== assetB) return { png };
        const c = JSON.parse(itxtOf(png));
        return { png: withItxt(png, JSON.stringify({ ...c, url: "https://banc.test/venue-dailleurs", mark: FALSE_MARK })) };
      });
    check(items.length === 3, "S5 : trois images dans le fichier enregistré");
    const board = join(dir, "s5-dailleurs.roomboard");
    writeFileSync(board, boardWithWeb(mine, items));

    // Ouvert dans un onglet : chaque page est vue (carte, page, bloc) avant la coupure du réseau.
    const { page: p2 } = await openPage(ctx, base);
    await openFile(p2, dir, "s5-dailleurs.roomboard", readFileSync(board));
    await waitState(p2, "cadre", "S5 page web (page 1)");
    await clickItem(p2, "page-next");
    await until(async () => (await attrOf(p2, "data-page")) === "2/3", 8000, "S5 : page 2");
    await waitState(p2, "carte", "S5 page venue d'ailleurs (page 2)");
    await clickItem(p2, "page-next");
    await until(async () => (await attrOf(p2, "data-page")) === "3/3", 8000, "S5 : page 3");
    await waitState(p2, "actif", "S5 bloc (page 3)");
    // L'export charge pdf-lib à la demande (PF26) : un premier export avant la coupure le met en mémoire, comme le fait la coque
    // qui sert tous ses morceaux en local ; sans lui, `setOffline` coupe aussi le banc 127.0.0.1 qui sert ce morceau.
    const warm = p2.waitForEvent("download");
    await clickItem(p2, "export-pdf");
    await (await warm).saveAs(join(dir, "chaud.pdf"));
    await ctx.setOffline(true);
    check((await webRows(p2)).some((r) => r.state === "actif" && r.type === "code"), `S5 : sans réseau, le bloc déjà monté reste actif (${await attrOf(p2, "data-web")})`);

    // Export par l'application, sans réseau.
    const dl2 = p2.waitForEvent("download", { timeout: EXPORT_PDF_MS });
    await clickItem(p2, "export-pdf");
    const appPdf = join(dir, "app.pdf");
    await (await dl2).saveAs(appPdf);
    checkPdf(appPdf, board, "S5 export de l'application (sans réseau)");

    // Même fichier par la CLI.
    const cliPdf = join(dir, "cli.pdf");
    const ex = spawnSync("node", [CLI, "export", board, cliPdf], { encoding: "utf8", env: { ...process.env, ROOMBOARD_OFFICE: process.env.ROOMBOARD_OFFICE ?? join(ROOT, "target", "debug", "roomboard-office") } });
    check(ex.status === 0 && existsSync(cliPdf), `S5 : export par la CLI (code ${ex.status}) ${ex.stderr.slice(0, 200)}`);
    checkPdf(cliPdf, board, "S5 export de la CLI");
    const types = cliState(board).pages.map((p) => p.elements[0]?.web?.type);
    check(JSON.stringify(types) === JSON.stringify(["page", "page", "code"]), `S5 : state de la CLI : web.type ${JSON.stringify(types)}`);

    // « Ancien lecteur » : sans les modules src/web, chaque élément est un PNG ordinaire de la bonne taille.
    const st = cliState(board);
    const entries = zipEntries(readFileSync(board));
    for (const [i, p] of st.pages.entries()) {
      const el = p.elements[0];
      const png = entries.get(`assets/${el.image.asset}.png`);
      check(png !== undefined, `S5 ancien lecteur : page ${i + 1}, image ${el.image.asset.slice(0, 8)} dans le fichier`);
      const plain = stripChunks(png, ["iTXt"]);
      const { w, h } = pngSize(plain);
      check(near(w / h, el.image.w / el.image.h, 0.01) && w >= 400, `S5 ancien lecteur : page ${i + 1}, PNG ordinaire (sans iTXt, chunks et CRC valides) de ${w} × ${h} pour un élément de ${el.image.w} × ${el.image.h}`);
    }
    check(external.length === 0, `S5 : aucune requête hors des sites simulés (${external.join(", ")})`);
  } finally {
    await ctx.close();
    rmSync(dir, { recursive: true, force: true });
  }
  noBugs();
  console.log("S5 : OK");
}

// S5 : outils de lecture. `state` de la CLI, PNG (iTXt retiré ou remplacé), PDF rendu par pdftoppm.
const cliState = (file) => {
  const r = spawnSync("node", [CLI, "state", file], { encoding: "utf8", maxBuffer: 1 << 26 });
  if (r.status !== 0) throw new Echec(`state ${file} : code ${r.status} ${r.stderr.slice(0, 200)}`);
  return JSON.parse(r.stdout.split("\n")[0]);
};
const pngChunks = (png) => {
  const out = [];
  for (let p = 8; p < png.length; ) {
    const len = png.readUInt32BE(p);
    out.push({ type: png.toString("ascii", p + 4, p + 8), data: png.subarray(p + 8, p + 8 + len) });
    p += 12 + len;
  }
  return out;
};
const pngBytes = (chunks) =>
  Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), ...chunks.map((c) => {
    const body = Buffer.concat([Buffer.from(c.type, "ascii"), c.data]);
    const head = Buffer.alloc(4);
    head.writeUInt32BE(c.data.length);
    const crc = Buffer.alloc(4);
    crc.writeUInt32BE(crc32(body) >>> 0);
    return Buffer.concat([head, body, crc]);
  })]);
const itxtOf = (png) => pngChunks(png).find((c) => c.type === "iTXt" && c.data.toString("latin1").startsWith("roomboard-web\0")).data.subarray(18).toString("utf8");
const withItxt = (png, json) =>
  pngBytes(pngChunks(png).map((c) => (c.type === "iTXt" && c.data.toString("latin1").startsWith("roomboard-web\0") ? { type: "iTXt", data: Buffer.concat([Buffer.from("roomboard-web\0\0\0\0\0", "latin1"), Buffer.from(json, "utf8")]) } : c)));
/** PNG sans les chunks `types`, relu : signature, CRC de chaque chunk et IEND (ce que fait un lecteur qui ignore l'iTXt). */
function stripChunks(png, types) {
  for (let p = 8; p < png.length; ) {
    const len = png.readUInt32BE(p);
    const body = png.subarray(p + 4, p + 8 + len);
    if ((crc32(body) >>> 0) !== png.readUInt32BE(p + 8 + len)) throw new Echec("PNG : CRC d'un chunk faux");
    p += 12 + len;
  }
  const kept = pngChunks(png).filter((c) => !types.includes(c.type));
  if (kept[0].type !== "IHDR" || kept.at(-1).type !== "IEND" || !kept.some((c) => c.type === "IDAT")) throw new Echec("PNG : IHDR, IDAT ou IEND manquant");
  return pngBytes(kept);
}
const pngSize = (png) => ({ w: png.readUInt32BE(16), h: png.readUInt32BE(20) });
/** Page `n` (1…) du PDF en RVB (pdftoppm, 72 ppp) : { w, h, data }. */
function rasterPdf(pdf, n) {
  const root = join(tmpdir(), `oi69-s5-${process.pid}-${n}`);
  const r = spawnSync("pdftoppm", ["-r", "72", "-f", String(n), "-l", String(n), "-singlefile", pdf, root], { encoding: "utf8" });
  if (r.status !== 0) throw new Echec(`pdftoppm page ${n} : ${r.stderr.slice(0, 200)}`);
  const buf = readFileSync(`${root}.ppm`);
  rmSync(`${root}.ppm`, { force: true });
  const m = /^P6\s+(\d+)\s+(\d+)\s+255\s/.exec(buf.subarray(0, 40).toString("latin1"));
  return { w: Number(m[1]), h: Number(m[2]), data: buf.subarray(m[0].length) };
}
/** Chaque élément (une page du PDF, une boîte du `state`) a des pixels non blancs dans sa boîte : ni trou, ni zone vide. */
function checkPdf(pdf, board, who) {
  const st = cliState(board);
  const pages = Number(/Pages:\s+(\d+)/.exec(spawnSync("pdfinfo", [pdf], { encoding: "utf8" }).stdout)?.[1]);
  check(pages === st.pages.length, `${who} : ${pages} pages dans le PDF (attendu ${st.pages.length})`);
  st.pages.forEach((p, i) => {
    const r = rasterPdf(pdf, i + 1);
    const k = r.w / p.page.width;
    const el = p.elements[0];
    const x0 = Math.round(el.transform[4] * k);
    const y0 = Math.round(el.transform[5] * k);
    const x1 = Math.min(r.w, Math.round((el.transform[4] + el.image.w) * k));
    const y1 = Math.min(r.h, Math.round((el.transform[5] + el.image.h) * k));
    let ink = 0;
    for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) {
      const o = 3 * (y * r.w + x);
      if (r.data[o] < 245 || r.data[o + 1] < 245 || r.data[o + 2] < 245) ink++;
    }
    const share = ink / Math.max(1, (x1 - x0) * (y1 - y0));
    check(share > 0.01, `${who} : page ${i + 1}, ${(share * 100).toFixed(1)} % de pixels non blancs dans la boîte de l'élément [${x0},${y0},${x1},${y1}] (${el.web?.type ?? "?"})`);
  });
}

async function main() {
  if (!existsSync(join(dist, "index.html")) || !existsSync(join(dist, "bloc-hote.html"))) {
    console.error(`${LABEL} : ECHEC — ${dist} sans index.html ou bloc-hote.html (pnpm --filter @roomboard/web build)`);
    return 1;
  }
  const pw = await loadPlaywright();
  if (!pw) {
    console.error(`${LABEL} : outil absent — Playwright introuvable (cache npx ou PLAYWRIGHT_MODULE)`);
    return 2;
  }
  const server = await serve({
    dist,
    headers: { "content-security-policy": coqueCsp() },
    headersFor: (p) => (p === HOST ? { "content-security-policy": blocCsp(), "content-type": "text/html; charset=utf-8" } : null),
  });
  let browser = null;
  try {
    const base = `http://127.0.0.1:${server.address().port}`;
    try {
      browser = await pw.chromium.launch({ args: ["--no-sandbox"] });
    } catch (e) {
      console.error(`${LABEL} : outil absent — Chromium de Playwright : ${e instanceof Error ? e.message.split("\n")[0] : e}`);
      return 2;
    }
    if (run.includes("s1")) await s1(browser, base);
    if (run.includes("s2")) await s2(browser, base);
    if (run.includes("s3")) await s3(browser, base);
    if (run.includes("s4")) await s4(browser, base);
    if (run.includes("s5")) await s5(browser, base);
    return 0;
  } catch (e) {
    console.error(`${LABEL} : ECHEC — ${e instanceof Echec ? e.message : e instanceof Error ? e.stack : e}`);
    return 1;
  } finally {
    await Promise.race([browser?.close(), wait(8000)]).catch(() => undefined);
    server.close();
  }
}

process.exitCode = await main();
process.exit(process.exitCode);
