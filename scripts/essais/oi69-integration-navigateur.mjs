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
// S4 : fichier d'un tiers (marque fausse, fabrique fabriques/web.mjs) : scripts en pause, « Activer les scripts de ce bloc »,
//      tentatives de sortie du cadre, une par une, chacune avec son témoin ; aucune requête hors des sites simulés.
// Usage : node scripts/essais/oi69-integration-navigateur.mjs [--s1] [--s2] [--s3] [--s4] [--dist <build>]
// Code de sortie : 0 réussi, 1 échec, 2 outil absent.
import { existsSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DIST, Echec, TAB, VIEWPORT, blocCsp, coqueCsp, frames, item, loadPlaywright, serve } from "./commun.mjs";
import { press, tapAt } from "./gestes.mjs";

const LABEL = "OI69 integration";
const HOST = "/bloc-hote.html";
const LOAD_TIMEOUT_MS = 10_000; // délai de web-frames.ts (H2-4), recopié : jamais raccourci ici
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const argv = process.argv.slice(2);
const dist = argv.includes("--dist") ? argv[argv.indexOf("--dist") + 1] : DIST;
const wanted = ["s1", "s2", "s3", "s4"].filter((s) => argv.includes(`--${s}`));
const run = wanted.length === 0 ? ["s1", "s2", "s3", "s4"] : wanted;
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
  "refuse.test": () => ({ status: 200, contentType: "text/html", headers: { "x-frame-options": "DENY" }, body: PAGE("refuse") }),
};

/** Contexte tactile ; les sites simulés sont servis, `lent.test` reste suspendu, le reste est coupé et compté. */
async function newCtx(browser, base) {
  const ctx = await browser.newContext({ viewport: VIEWPORT, hasTouch: true, acceptDownloads: true, permissions: ["clipboard-read", "clipboard-write"] });
  const hits = {};
  const external = [];
  await ctx.route("**/*", (route) => {
    const u = new URL(route.request().url());
    if (u.hostname === "127.0.0.1") return route.continue();
    hits[u.hostname] = (hits[u.hostname] ?? 0) + 1;
    if (u.hostname === "lent.test") return new Promise(() => {}); // jamais de réponse
    const site = SITES[u.hostname];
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
      const rows = JSON.stringify(await webRows(page));
      await openSheet(page, mode);
      await typeInSheet(page, mode, "<div>bonjour</div>");
      if (mode === "doigt") await press(page, mode, "[data-web-place]");
      else await page.keyboard.press("Enter");
      const msg = page.locator("[data-web-sheet] .rb-web-message");
      await msg.waitFor({ state: "visible", timeout: 5000 });
      const text = await msg.textContent();
      check(text === "Collez une adresse de page (https://…) ou le code « Intégrer » d'un site.", `S2 ${mode} : message « ${text} »`);
      check((await attrOf(page, "data-elements")) === elements && JSON.stringify(await webRows(page)) === rows, `S2 ${mode} : rien de posé`);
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
      await until(async () => (await page.locator('#stage .rb-web-host iframe[src="https://refuse.test/"]').count()) === 0, 10000, `S2 ${mode} : refuse.test remplacé par sa carte`);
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
/** Rend le bloc utilisable (« Utiliser le bloc ») s'il ne l'est pas déjà. Un bloc sélectionné a sa bande recouverte par la
 *  barre de l'élément : geste ordinaire, on le désélectionne d'abord ; le constat est gardé en défaut si `placed`. */
async function useBlock(page, mode, who, placed = false) {
  if (!(await webRows(page)).some((r) => r.active)) {
    if (placed && mode === "doigt") {
      const msg = `${who} : bloc posé, mais ni actif (data-web active:false) ni utilisable : la barre de l'élément (sélection ${await attrOf(page, "data-selection")}) recouvre « Utiliser le bloc » de la bande`;
      console.log(`${LABEL} · DEFAUT — ${msg}`);
      bugs.push(msg);
    }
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
  await until(async () => (await page.locator(`${BAND} >> text=Score : 3 / 5`).count()) > 0, 5000, `${who} : bande « Score : 3 / 5 »`);
  const row = (await webRows(page))[0];
  check(row.result && row.result.score === 3 && row.result.total === 5, `${who} : data-web porte result ${JSON.stringify(row.result)}`);

  // « Arrêter » puis « Relancer ».
  await bandPress(page, mode, "Arrêter");
  await until(async () => (await webRows(page)).some((r) => r.state === "arrete"), 5000, `${who} : état « arrete »`);
  check((await page.locator("#stage .rb-web-note", { hasText: "Scripts arrêtés" }).count()) > 0, `${who} : note « Scripts arrêtés »`);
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
  if (process.env.OI69_KEEP) (await import("node:fs")).copyFileSync(file, process.env.OI69_KEEP);
  const tabs0 = await tabCount(page);
  await focusApp(page);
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
  // Même code : l'éditeur rouvert (double toucher de la bande) montre les trois zones saisies.
  const tb = await page.locator(`${BAND} .rb-web-title`).boundingBox();
  const mid = [tb.x + tb.width / 2, tb.y + tb.height / 2];
  const hitAt = () => page.evaluate(([x, y]) => { const e = document.elementFromPoint(x, y); return e === null ? "" : `${e.tagName.toLowerCase()}.${e.className}[${e.getAttribute("aria-label") ?? ""}]`; }, mid);
  await page.touchscreen.tap(mid[0], mid[1]);
  await frames(page);
  const over = await hitAt();
  if (mode === "doigt" && !over.includes("rb-web-title")) {
    const msg = `${who} : « Double toucher sur la bande » inatteignable : après le premier toucher du titre, la barre de l'élément (${over}, sélection ${await attrOf(page, "data-selection")}) recouvre le titre ; le second toucher n'atteint plus le titre`;
    console.log(`${LABEL} · DEFAUT — ${msg}`);
    bugs.push(msg);
  }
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

async function s4() { throw new Echec("S4 à écrire"); }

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
    return 0;
  } catch (e) {
    console.error(`${LABEL} : ECHEC — ${e instanceof Echec ? e.message : e instanceof Error ? e.stack : e}`);
    return 1;
  } finally {
    await browser?.close();
    server.close();
  }
}

process.exitCode = await main();
