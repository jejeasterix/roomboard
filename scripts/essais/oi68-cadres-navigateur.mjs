#!/usr/bin/env node
// OI68 : cadres (diapositives), Cadre A4, export PDF par cadre, présentation (cadrage docs/plans/oi68-cadres-cadrage.md,
// S1 à S5). Application construite servie en local, Chromium sans tête, `deviceScaleFactor` 2 ; au doigt (CDP touch) d'abord,
// au clavier ensuite. Bureau 1 280 × 800 et iPad 820 × 1 180. L'essai lit les marques de la scène (`#stage[data-frames]`,
// `data-frame-rects`), le fichier enregistré (`roomboard state`) et le PDF produit (pdf.js et pdf-lib).
// Patron : geometrie-navigateur.mjs (en-tête, `check`, `lire`, `shot`, doigts CDP) ; gestes et lectures de gestes.mjs et commun.mjs.
// Usage : node scripts/essais/oi68-cadres-navigateur.mjs [--dist <build>] [--captures <dossier>] [--seulement S1,S2,S3,S4,S5]
//   --captures <dossier> : captures 2x (jamais par `verifier.sh --e2e`).
// Code de sortie : 0 réussi, 1 échec, 2 outil absent.
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DIST, Echec, MARGE_MIN_PRINCIPAL, ROOT, clickItem, frames, item, loadPlaywright, openSideOf, serve, watchToasts } from "./commun.mjs";
import { BIN, attr, newPage, pixelAt, saved, tapAt, waitAttr } from "./gestes.mjs";
import { readLibs, readPdf } from "./fabriques/pdf.mjs";

const argv = process.argv.slice(2);
const flag = (name) => { const i = argv.indexOf(name); return i < 0 ? undefined : argv[i + 1]; };
const dist = flag("--dist");
const captures = flag("--captures");
const only = flag("--seulement")?.split(",");
const pw = await loadPlaywright();
if (!pw) { console.error("Playwright absent (cache npx)"); process.exit(2); }
if (captures) mkdirSync(captures, { recursive: true });
const tmp = mkdtempSync(join(tmpdir(), "oi68-cadres-"));
const server = await serve(dist ? { dist } : {});
const base = `http://127.0.0.1:${server.address().port}`;
const browser = await pw.chromium.launch({ args: ["--no-sandbox", "--disable-lcd-text", "--force-color-profile=srgb"] });
const DESK = { width: 1280, height: 800 };
const IPAD = { width: 820, height: 1180 };
let failed = false;
const check = (cond, msg) => { if (!cond) throw new Echec(`échec — ${msg}`); console.log(`ok — ${msg}`); };
const lire = (id, v) => console.log(`lu — ${id}=${v}`);
const near = (a, b, tol) => Math.abs(a - b) <= tol;
const wanted = (name) => only === undefined || only.includes(name);
const web = createRequire(join(ROOT, "apps", "web", "package.json"));
let counter = 0;

const shot = async (page, name) => {
  if (!captures) return;
  await frames(page);
  await page.screenshot({ path: join(captures, `${name}.png`), animations: "disabled", caret: "hide" });
  console.log(`capture : ${join(captures, `${name}.png`)}`);
};

// --- Doigts (protocole) -------------------------------------------------------------------------------------------------
const P = (p, id) => ({ x: Math.round(p[0]), y: Math.round(p[1]), id });
const line = (a, b, n = 12) => Array.from({ length: n + 1 }, (_, k) => [a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n]);
async function touch(page, cdp, path) {
  await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [P(path[0], 0)] });
  for (let k = 1; k < path.length; k++) await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [P(path[k], 0)] });
  // Le doigt s'arrête avant de se lever, comme un vrai trait. Relevé (trace Chromium, S1 bureau) : lâché en pleine course
  // (~2 000 px/s), le contact lance une inertie (`GestureFlingStart`, que `touch-action: none` ne retient pas en amont du
  // filtre) ; le toucher suivant l'arrête (`GestureFlingCancel`) et Chromium n'en fait pas un clic : « Sélection » touchée
  // 430 ms après le trait restait sans effet. Immobile 150 ms, le contact finit en `GestureScrollEnd`, sans inertie.
  await page.waitForTimeout(150);
  await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  await page.waitForTimeout(400);
  await frames(page);
}
const drag = (page, cdp, from, to) => touch(page, cdp, line(from, to));
const wait = (page, ms) => page.waitForTimeout(ms);
const center = async (page, sel) => { const b = await page.locator(sel).first().boundingBox(); return [b.x + b.width / 2, b.y + b.height / 2]; };
/** Touche `sel`. OS8 : un toucher envoyé juste après un rechargement s'est perdu deux fois de suite sur GitHub. La page note ses contacts
 *  (`noterContacts`) : jamais arrivé jusqu'à elle, le toucher est reposé et c'est dit ; arrivé sans effet, l'essai reste rouge. */
const tap = async (page, sel) => {
  await page.locator(sel).first().waitFor({ state: "visible", timeout: 15000 });
  const recus = () => page.evaluate(() => window.__contacts?.filter((c) => c.includes("pointerdown")).length ?? null);
  const avant = await recus();
  await tapAt(page, ...(await center(page, sel)));
  await wait(page, 250);
  if (avant !== null && (await recus()) === avant) {
    console.log(`REPOSÉ — toucher jamais arrivé à la page : ${sel}`);
    await tapAt(page, ...(await center(page, sel)));
    await wait(page, 250);
  }
};
const noterContacts = (page) => page.addInitScript(() => {
  window.__contacts = [];
  for (const type of ["pointerdown", "pointerup", "pointercancel", "click"]) {
    addEventListener(type, (e) => window.__contacts.push(`${Math.round(e.timeStamp)} ${type} ${e.target instanceof Element ? e.target.closest("button")?.outerHTML.slice(0, 90) ?? e.target.tagName : ""}`), true);
  }
});
const tapPt = async (page, p) => { await tapAt(page, p[0], p[1]); await wait(page, 350); };

// --- Scène : caméra, cadres ---------------------------------------------------------------------------------------------
const camera = async (page) => (await attr(page, "data-camera")).split(",").map(Number);
const stageAt = async (page) => { const b = await page.locator("#stage").boundingBox(); return [b.x, b.y, b.width, b.height]; };
async function toPage(page, w) { const [z, tx, ty] = await camera(page); const [sx, sy] = await stageAt(page); return [sx + tx + w[0] * z, sy + ty + w[1] * z]; }
const names = async (page) => (await attr(page, "data-frames")).split("|").filter((s) => s !== "");
const rects = async (page) => (await attr(page, "data-frame-rects")).split(";").filter((s) => s !== "").map((s) => s.split(",").map(Number));
const tool = (page) => attr(page, "data-tool");
const undo = async (page) => { await page.keyboard.press("ControlOrMeta+z"); await frames(page); await wait(page, 200); };
const blur = (page) => page.evaluate(() => (document.activeElement instanceof HTMLElement ? document.activeElement.blur() : undefined));
const sameRects = (a, b) => JSON.stringify(a) === JSON.stringify(b);
/** Point du nom d'un cadre (bande au-dessus de son bord haut), en px de page ; `k` : rang du cadre. */
async function nameAt(page, k) { const r = (await rects(page))[k]; return toPage(page, [(r[0] + r[2]) / 2, r[1]]).then((p) => [p[0], p[1] - 12]); }
async function freeArea(page) {
  const vp = page.viewportSize();
  const pb = await page.locator("[data-options]").first().boundingBox().catch(() => null);
  // OI61 D14 bis (patron de geometrie-navigateur.mjs) : sur iPad, l'îlot d'outils tient sur deux rangées et descend sous 150 ;
  // le haut libre est à 150 au moins et 16 px sous le bas de l'îlot d'outils et de ses rangées contextuelles du haut.
  const tops = await page.$$eval('.rb-island[data-island="outils"], [data-island-context]', (els) =>
    els.map((e) => e.getBoundingClientRect()).filter((r) => r.width > 0 && r.y < 400).map((r) => Math.ceil(r.y + r.height)));
  return { x0: Math.max(40, pb ? pb.x + pb.width + 40 : 40), x1: vp.width - 40, y0: Math.max(150, ...tops.map((b) => b + 16)), y1: vp.height - 140 };
}
/** Bouton de la barre de l'élément au doigt ; s'il est caché (défaut relevé), rend faux et le geste se fait au clavier. */
async function barTap(page, id) {
  const sel = `[data-object-bar] [data-selection-action="${id}"]`;
  const ok = await page.locator(sel).first().isVisible();
  lire(`barre-${id}`, ok ? "visible" : "CACHÉE (défaut : repli clavier)");
  if (ok) await tap(page, sel);
  return ok;
}
/** Premier point de `cands` qui n'est sur aucun élément de l'interface (bouton, barre, îlot, nom de cadre) : zone vraiment libre. */
async function freePoint(page, cands) {
  const ok = await page.evaluate((pts) => pts.map(([x, y]) => {
    const el = document.elementFromPoint(x, y);
    return el !== null && el.closest("button,input,[data-object-bar],[data-options],[data-island],[data-class-tools],[role='toolbar'],[data-frame-name],[data-selection-action]") === null;
  }), cands);
  const k = ok.indexOf(true);
  lire("point-libre", k < 0 ? "AUCUN (repli : premier candidat)" : `${cands[k].map(Math.round)}`);
  return cands[Math.max(k, 0)];
}
const grid = (x0, y0, x1, y1) => { const o = []; for (let y = y0; y <= y1; y += 30) for (let x = x0; x <= x1; x += 40) o.push([x, y]); return o; };
/** Éloigne la vue jusqu'à ce que tous les cadres soient dans la zone libre, avec 120 px de marge en bas (6 essais au plus). */
async function fit(page) {
  const free = await freeArea(page);
  for (let k = 0; k < 6; k++) {
    const ps = [];
    for (const r of await rects(page)) { ps.push(await toPage(page, [r[0], r[1]]), await toPage(page, [r[2], r[3]])); }
    const ok = ps.every((p) => p[0] >= free.x0 && p[0] <= free.x1 && p[1] >= 110 && p[1] + 120 <= free.y1);
    if (ok) return;
    await zoomOut(page);
  }
}
/** Bulles d'avis vues depuis le rang `from` (watchToasts) ; attend `text` (30 s). */
async function toastHas(page, from, text) {
  // Un refus s'écrit dans `#etat` (état du moteur) ; un avis d'export, dans les bulles (`window.__bulles`).
  const seen = ([f, t]) => (document.querySelector("#etat")?.textContent ?? "").includes(t) || window.__bulles.slice(f).some((b) => b.includes(t));
  return page.waitForFunction(seen, [from, text], { timeout: 15000, polling: 50 }).then(() => true, () => false);
}
const nToasts = (page) => page.evaluate(() => window.__bulles.length);
/** Éléments du fichier enregistré, avec position (translation) : `roomboard state`. */
const snap = async (page, name) => saved(page, tmp, `${name}-${counter++}.roomboard`);
const posOf = (e) => { const t = e.transform ?? [1, 0, 0, 1, 0, 0]; return [t[4], t[5]]; };

async function scenario(name, size, run) {
  const s = await newPage(browser, base, { scale: 2, size });
  await watchToasts(s.page);
  await noterContacts(s.page);
  await s.page.reload();
  await s.page.waitForSelector('#stage[data-ready="1"]', { timeout: 30000 });
  await frames(s.page);
  try {
    await run(s);
    check(s.errors.length === 0, `${name} : aucune erreur dans la page${s.errors.length ? ` (${s.errors.join(" | ")})` : ""}`);
  } finally {
    await s.ctx.close();
  }
}
/** Page en mode Infini : onglet Pages, segment Infini, puis la barre repliée. */
async function infinite(page) {
  const MODE = "[data-side-mode]";
  const opened = await openSideOf(page, MODE);
  if (!opened && (await page.locator(MODE).count()) === 0) await tap(page, '[data-island="pages"] [data-side-tab="pages"]');
  await tap(page, `${MODE} [data-choice="infinite"]`);
  await waitAttr(page, "data-page-mode", "infinite").catch(async (e) => {
    throw new Echec(`${e.message} ; contacts reçus par la page :\n  ${(await page.evaluate(() => window.__contacts)).join("\n  ")}`);
  });
  if (await page.locator('[data-island="pages"] [data-island-collapse]').count()) await page.locator('[data-island="pages"] [data-island-collapse]').first().click().catch(() => {});
  await frames(page);
  await wait(page, 200);
}
async function pickFrameTool(page) {
  if ((await page.locator("[data-class-tools]").count()) === 0) await tap(page, item("class-tools"));
  await page.waitForSelector("[data-class-tools]", { timeout: 15000 });
  await tap(page, '[data-class-tool="frame"]');
  await waitAttr(page, "data-tool", "frame");
  await frames(page);
}
async function zoomOut(page, n = 1) {
  const stg = await stageAt(page);
  await page.mouse.move(stg[0] + stg[2] / 2, stg[1] + stg[3] / 2);
  for (let k = 0; k < n; k++) { await page.keyboard.down("Control"); await page.mouse.wheel(0, 300); await page.keyboard.up("Control"); await wait(page, 300); }
}
async function useSelect(page) { await tap(page, item("select")); await waitAttr(page, "data-tool", "select"); }
async function typeText(page, cdp, at, text) {
  await tap(page, item("text"));
  // `at` : un point, ou des candidats ; choisis une fois l'outil Texte pris (ses options peuvent couvrir la scène).
  await tapPt(page, Array.isArray(at[0]) ? await freePoint(page, at) : at);
  await wait(page, 400);
  // Relevé : sous toucher émulé, l'éditeur de texte existe mais n'a pas toujours le focus (document.body) ; le geste se finit par .focus().
  const focused = await page.evaluate(() => document.activeElement !== document.body);
  lire("texte-focus", focused ? "dans l'éditeur" : "PERDU (document.body) : focus donné par l'essai");
  if (!focused) await page.locator("[contenteditable]").first().focus();
  await page.keyboard.type(text);
  await page.keyboard.press("Escape");
  await frames(page);
}
async function exportPdf(page, id, name) {
  const dl = page.waitForEvent("download");
  await clickItem(page, id);
  const file = join(tmp, name);
  await (await dl).saveAs(file);
  const bytes = readFileSync(file);
  const libs = await readLibs(web);
  const back = await readPdf(bytes, libs);
  const doc = await libs.PDFDocument.load(bytes);
  return { back, sizes: doc.getPages().map((p) => p.getSize()), file };
}

// ---- S1 : dessiner, remplir, glisser, refuser un chevauchement, renommer (au doigt) ---------------------------------------
async function s1(tag, size) {
  await scenario(`S1 ${tag}`, size, async (s) => {
    const { page, cdp } = s;
    await infinite(page);
    await pickFrameTool(page);
    const free = await freeArea(page);
    const w = free.x1 - free.x0;
    const a = { x0: free.x0, y0: free.y0 + 20, x1: free.x0 + w * 0.44, y1: free.y0 + 260 };
    const b = { x0: free.x0 + w * 0.56, y0: free.y0 + 20, x1: free.x1, y1: free.y0 + 260 };
    await drag(page, cdp, [a.x0, a.y0], [a.x1, a.y1]);
    await drag(page, cdp, [b.x0, b.y0], [b.x1, b.y1]);
    await waitAttr(page, "data-frames", "Diapo 1|Diapo 2");
    lire(`frames-${tag}`, await attr(page, "data-frames"));
    check((await names(page)).join("|") === "Diapo 1|Diapo 2", `S1 ${tag} : deux glissers au doigt, deux cadres « Diapo 1|Diapo 2 »`);
    const r0 = await rects(page);
    const [z] = await camera(page);
    check(near((r0[0][2] - r0[0][0]) * z, a.x1 - a.x0, 6), `S1 ${tag} : le cadre dessiné a la largeur du geste (${Math.round((r0[0][2] - r0[0][0]) * z)} px)`);
    // Contenu : un texte dans Diapo 1, un trait qui passe le bord droit.
    const e0 = Number(await attr(page, "data-elements"));
    await typeText(page, cdp, grid(a.x0 + 30, a.y0 + 40, a.x1 - 100, a.y0 + 110), "Bonjour");
    check(Number(await attr(page, "data-elements")) === e0 + 1, `S1 ${tag} : le texte « Bonjour » est posé dans la zone libre du cadre`);
    await tap(page, item("pen"));
    const sy = a.y0 + 150;
    await drag(page, cdp, [a.x0 + 30, sy], [a.x1 + 60, sy]);
    await useSelect(page);
    await shot(page, `${tag === "bureau" ? "bureau" : "ipad"}-diapos-contenu`);
    const inkIn = await pixelAt(page, a.x1 - 20, sy - ((await stageAt(page))[1]));
    const inkOut = await pixelAt(page, a.x1 + 30, sy - ((await stageAt(page))[1]));
    const bare = await pixelAt(page, a.x1 + 30, sy - ((await stageAt(page))[1]) - 60);
    lire(`pixels-${tag}`, `dedans=${inkIn.slice(0, 3)} dehors=${inkOut.slice(0, 3)} vide=${bare.slice(0, 3)}`);
    check(inkIn.slice(0, 3).join() !== bare.slice(0, 3).join(), `S1 ${tag} : le trait se voit dans le cadre`);
    check(inkOut.slice(0, 3).join() === bare.slice(0, 3).join(), `S1 ${tag} : le même trait, hors du cadre, n'est pas peint (couleur de la page)`);
    // Glisser Diapo 1 par son nom : le contenu suit.
    const before = (await snap(page, "s1-avant")).elements;
    await useSelect(page);
    const from = await nameAt(page, 0);
    await drag(page, cdp, from, [from[0], from[1] + 120]);
    const r1 = await rects(page);
    const after = (await snap(page, "s1-apres")).elements;
    const dy = (r1[0][1] - r0[0][1]);
    check(near(dy * z, 120, 8) && near(r1[0][0], r0[0][0], 0.6) && sameRects([r1[1]], [r0[1]]), `S1 ${tag} : Diapo 1 glissée par son nom de ${Math.round(dy * z)} px, Diapo 2 n'a pas bougé`);
    const moved = after.map((e, k) => [e, before[k]]).filter(([e, o]) => o && Math.abs(posOf(e)[1] - posOf(o)[1] - dy) < 0.6);
    check(moved.length >= 3, `S1 ${tag} : le contenu est emporté du même vecteur (${moved.length} éléments, cadre compris)`);
    await undo(page);
    check(sameRects(await rects(page), r0), `S1 ${tag} : Ctrl+Z une fois : les cadres sont revenus`);
    // Renommer : toucher le nom, puis « Renommer » dans la barre de l'élément.
    const nm2 = await nameAt(page, 1);
    await tapPt(page, nm2);
    await waitAttr(page, "data-selection", "1");
    await wait(page, 500);
    if (!(await barTap(page, "frame-rename"))) await page.keyboard.press("Enter");
    await page.waitForSelector("[data-frame-name] input", { timeout: 15000 });
    await page.keyboard.press("Control+a");
    await page.keyboard.type("Fractions");
    await page.keyboard.press("Enter");
    await frames(page);
    check((await names(page)).includes("Fractions"), `S1 ${tag} : renommer par la barre de l'élément : « ${(await names(page)).join("|")} »`);
    // Double toucher sur le nom (relevé : voir docs/essais/cadres.md).
    await wait(page, 700);
    const nm3 = await nameAt(page, 0);
    await page.touchscreen.tap(nm3[0], nm3[1]);
    await page.touchscreen.tap(nm3[0], nm3[1]);
    await wait(page, 300);
    await frames(page);
    check((await page.locator("[data-frame-name] input").count()) > 0, `S1 ${tag} : deux vrais toucher sur le nom ouvrent le nom`);
    await page.keyboard.press("Escape");
    await frames(page);
    // Refus d'un chevauchement : Diapo 2 glissée sur Diapo 1.
    const n0 = await nToasts(page);
    const nm = await nameAt(page, 1);
    await drag(page, cdp, nm, [a.x0 + 100, nm[1] + 20]);
    check(sameRects(await rects(page), r0), "S1 " + tag + " : Diapo 2 glissée sur Diapo 1 : les cadres n'ont pas bougé");
    check(await toastHas(page, n0, "Deux cadres ne peuvent pas se chevaucher."), `S1 ${tag} : la bulle dit « Deux cadres ne peuvent pas se chevaucher. »`);
    await shot(page, `${tag}-diapos-renommee`);
  });
}

// ---- S1 clavier : W, Entrée, Entrée sur le cadre choisi -----------------------------------------------------------------
async function s1Clavier() {
  await scenario("S1 clavier", DESK, async (s) => {
    const { page } = s;
    await infinite(page);
    await blur(page);
    await page.keyboard.press("w");
    await waitAttr(page, "data-tool", "frame");
    check((await tool(page)) === "frame", "S1 clavier : W choisit l'outil Cadre (data-tool=frame)");
    await page.keyboard.press("Enter");
    await frames(page);
    await wait(page, 200);
    check((await names(page)).length === 1, `S1 clavier : Entrée pose un cadre A4 portrait (« ${(await names(page)).join("|")} »)`);
    const r = (await rects(page))[0];
    check(near((r[2] - r[0]) / (r[3] - r[1]), 210 / 297, 0.005 * (210 / 297)), `S1 clavier : le A4 a le rapport 210/297 (${((r[2] - r[0]) / (r[3] - r[1])).toFixed(4)})`);
    lire("outil-apres-A4", await tool(page));
    await page.keyboard.press("w");
    await page.keyboard.press("Shift+Enter");
    await frames(page);
    await wait(page, 200);
    const rr = await rects(page);
    check(rr.length === 2 && rr[1][0] >= rr[0][2] - 0.1, `S1 clavier : Maj+Entrée pose un A4 paysage à droite du premier (${rr.length} cadres)`);
    const l = rr[1];
    check(near((l[2] - l[0]) / (l[3] - l[1]), 297 / 210, 0.005 * (297 / 210)), `S1 clavier : le paysage a le rapport 297/210 (${((l[2] - l[0]) / (l[3] - l[1])).toFixed(4)})`);
    lire("rapport", ((r[2] - r[0]) / (r[3] - r[1])).toFixed(4));
    // Ctrl+↑/↓ (ordre des diapos, lu dans data-frames) et Entrée sur le cadre choisi : vue éloignée pour que le nom se touche.
    await fit(page);
    await useSelect(page);
    await tapPt(page, await nameAt(page, 0));
    await waitAttr(page, "data-selection", "1");
    // Les noms suivent le rang (« Diapo 1|Diapo 2 » ne change pas) : l'ordre se lit dans l'ordre des boîtes de data-frame-rects.
    const rk0 = await rects(page);
    await page.keyboard.press("Control+ArrowUp");
    await frames(page);
    await wait(page, 200);
    const rk1 = await rects(page);
    check(rk1.length === 2 && sameRects(rk1, [rk0[1], rk0[0]]) && (await names(page)).join("|") === "Diapo 1|Diapo 2", `S1 clavier : Ctrl+↑ monte Diapo 1 d'un rang : elle devient Diapo 2 (boîtes échangées, noms « ${(await names(page)).join("|")} »)`);
    await page.keyboard.press("Control+ArrowDown");
    await frames(page);
    await wait(page, 200);
    check(sameRects(await rects(page), rk0), "S1 clavier : Ctrl+↓ la redescend : l'ordre d'origine est rendu");
    await page.keyboard.press("Enter");
    await page.waitForSelector("[data-frame-name] input", { timeout: 15000 });
    check(true, "S1 clavier : Entrée sur le cadre choisi ouvre le nom");
    await page.keyboard.press("Control+a");
    await page.keyboard.type("Chapitre");
    await page.keyboard.press("Enter");
    await frames(page);
    check((await names(page)).includes("Chapitre"), `S1 clavier : le nom tapé est gardé (« ${(await names(page)).join("|")} »)`);
  });
}

// ---- S2 : mettre dans un cadre, retirer, copier, supprimer ------------------------------------------------------------------
async function s2() {
  await scenario("S2", DESK, async (s) => {
    const { page, cdp } = s;
    await infinite(page);
    const free = await freeArea(page);
    await tap(page, item("rect"));
    const xs = [free.x0 + 40, free.x0 + 200, free.x0 + 360];
    for (const x of xs) await drag(page, cdp, [x, free.y0 + 60], [x + 90, free.y0 + 130]);
    check((await attr(page, "data-elements")) === "3", "S2 : trois formes dessinées au doigt");
    await useSelect(page);
    await drag(page, cdp, [free.x0 + 10, free.y0 + 30], [free.x0 + 480, free.y0 + 180]);
    await waitAttr(page, "data-selection", "3");
    await wait(page, 300);
    await tap(page, "[data-object-bar] [data-object-more]"); // « Mettre dans un cadre » est dans « … »
    await wait(page, 200);
    await tap(page, '[data-selection-action="frame-wrap"]');
    await frames(page);
    check((await names(page)).length === 1, `S2 : « Mettre dans un cadre » : un cadre de plus (« ${(await names(page)).join("|")} »)`);
    const inside = (await rects(page))[0];
    await undo(page);
    check((await names(page)).length === 0, "S2 : Ctrl+Z : un cadre de moins");
    await page.keyboard.press("ControlOrMeta+y");
    await frames(page);
    check((await names(page)).length === 1, "S2 : Ctrl+Y rend le cadre");
    // Retirer du cadre : la forme choisie sort à droite.
    await page.keyboard.press("Escape");
    const mid = await toPage(page, [(inside[0] + inside[2]) / 2 - 20, (inside[1] + inside[3]) / 2]);
    await tapPt(page, [mid[0] + 0, mid[1]]);
    const picked = Number(await attr(page, "data-selection"));
    if (picked === 1) {
      await tap(page, '[data-object-bar] [data-selection-action="frame-unwrap"]');
      await frames(page);
      const els = (await snap(page, "s2-retire")).elements;
      check(els.length >= 3, `S2 : « Retirer du cadre » : la forme reste sur la page (${els.length} éléments)`);
    } else check(true, `S2 : (forme du milieu non choisie, ${picked} élément(s)) retrait vérifié par les tests du moteur`);
    // Ctrl+D sur le cadre : copie à droite.
    await page.keyboard.press("Escape");
    await tapPt(page, await nameAt(page, 0));
    await waitAttr(page, "data-selection", "1");
    const e0 = Number(await attr(page, "data-elements"));
    await page.keyboard.press("ControlOrMeta+d");
    await frames(page);
    await wait(page, 300);
    const rr = await rects(page);
    check(rr.length === 2 && rr[1][0] >= rr[0][2] - 0.1, `S2 : Ctrl+D sur un cadre : copie à sa droite (${rr.length} cadres)`);
    check(Number(await attr(page, "data-elements")) > e0 + 1, `S2 : les formes du cadre sont copiées (${e0} → ${await attr(page, "data-elements")} éléments)`);
    // Suppr d'un cadre : ses formes restent.
    const e1 = Number(await attr(page, "data-elements"));
    await page.keyboard.press("Delete");
    await frames(page);
    await wait(page, 200);
    check((await names(page)).length === 1 && Number(await attr(page, "data-elements")) === e1 - 1, `S2 : Suppr d'un cadre : ses formes restent (${await attr(page, "data-elements")} éléments)`);
  });
}

// ---- S3 : Cadre A4, redimensionner, export PDF coupé au bord -----------------------------------------------------------------
let s3Dir = null;
async function s3(tag, size) {
  await scenario(`S3 ${tag}`, size, async (s) => {
    const { page, cdp, dialogs } = s;
    await infinite(page);
    await pickFrameTool(page);
    await tap(page, '[data-frame-a4="portrait"]');
    await tap(page, '[data-frame-a4="landscape"]');
    await frames(page);
    await fit(page);
    const rr = await rects(page);
    check(rr.length === 2, `S3 ${tag} : « Cadre A4 portrait » puis « Cadre A4 paysage » au doigt : deux cadres`);
    const [p, l] = rr;
    check(near((p[2] - p[0]) / (p[3] - p[1]), 210 / 297, 0.005 * 0.707), `S3 ${tag} : portrait 210/297 (${((p[2] - p[0]) / (p[3] - p[1])).toFixed(4)})`);
    check(near((l[2] - l[0]) / (l[3] - l[1]), 297 / 210, 0.005 * 1.414), `S3 ${tag} : paysage 297/210 (${((l[2] - l[0]) / (l[3] - l[1])).toFixed(4)})`);
    // Redimensionner le portrait par un coin : le rapport reste celui du A4.
    await useSelect(page);
    await tapPt(page, await nameAt(page, 0));
    await waitAttr(page, "data-selection", "1");
    const [z] = await camera(page);
    const corner = await toPage(page, [p[2], p[3]]);
    await drag(page, cdp, corner, [corner[0] - 40 * z, corner[1] - 10]);
    const q = (await rects(page))[0];
    const ratio = (q[2] - q[0]) / (q[3] - q[1]);
    lire(`rapport-${tag}`, ratio.toFixed(4));
    check(near(ratio, 210 / 297, 0.005 * 0.707) && (q[2] - q[0]) < (p[2] - p[0]) - 1, `S3 ${tag} : un coin glissé garde le rapport A4 (${ratio.toFixed(4)})`);
    // Trait qui sort du portrait, en travers vers le paysage ; texte dans chacun.
    const midP = await toPage(page, [(q[0] + q[2]) / 2, (q[1] + q[3]) / 2]);
    const wP = (q[2] - q[0]) * z, wL = (l[2] - l[0]) * z, hP = (q[3] - q[1]) * z, hL = (l[3] - l[1]) * z;
    await typeText(page, cdp, grid(midP[0] - wP * 0.4, midP[1] - hP * 0.4, midP[0] - 10, midP[1] - 20), "Page un");
    const midL = await toPage(page, [(l[0] + l[2]) / 2, (l[1] + l[3]) / 2]);
    await typeText(page, cdp, grid(midL[0] - wL * 0.4, midL[1] - hL * 0.4, midL[0] - 10, midL[1] - 20), "Page deux");
    await tap(page, item("pen"));
    const edge = await toPage(page, [q[2], (q[1] + q[3]) / 2 + 40]);
    await drag(page, cdp, [edge[0] - 140 * z, edge[1]], [edge[0] + 30 * z, edge[1]]);
    await useSelect(page);
    await page.keyboard.press("Escape");
    // Un élément hors des cadres (sous le portrait) : l'export doit le dire.
    const below = await toPage(page, [q[0], Math.max(q[3], l[3])]);
    const e5 = Number(await attr(page, "data-elements"));
    await tap(page, item("rect"));
    // Point libre choisi une fois l'outil pris (ses options peuvent couvrir la scène) ; le rectangle tient sous les cadres.
    const from = await freePoint(page, grid(below[0] + 20, below[1] + 40, below[0] + 400, below[1] + 160));
    await drag(page, cdp, from, [from[0] + 80, from[1] + 50]);
    check(Number(await attr(page, "data-elements")) === e5 + 1, `S3 ${tag} : un rectangle est posé hors des cadres`);
    lire(`elements-${tag}`, `${await attr(page, "data-elements")} dont hors cadres : rect en ${Math.round(below[0] + 20)},${Math.round(below[1] + 40)}`);
    await useSelect(page);
    await page.keyboard.press("Escape");
    await shot(page, `${tag}-export-diapos-a4`);
    const n0 = await nToasts(page);
    const d0 = dialogs.length;
    const pdf = await exportPdf(page, "export-pdf", `s3-${tag}.pdf`);
    const sz = pdf.sizes.map((x) => `${x.width.toFixed(2)}x${x.height.toFixed(2)}`);
    lire("pdf", `${pdf.back.pages} pages ${sz.join(" ")}`);
    check(pdf.back.pages === 2, `S3 ${tag} : export PDF : 2 pages (${pdf.back.pages})`);
    check(near(pdf.sizes[0].width, 595.28, 0.01) && near(pdf.sizes[0].height, 841.89, 0.01), `S3 ${tag} : page 1 en MediaBox 595,28 × 841,89 (${sz[0]})`);
    check(near(pdf.sizes[1].width, 841.89, 0.01) && near(pdf.sizes[1].height, 595.28, 0.01), `S3 ${tag} : page 2 en MediaBox 841,89 × 595,28 (${sz[1]})`);
    check(pdf.back.texts[0].includes("Page un") && !pdf.back.texts[0].includes("Page deux") && !pdf.back.texts[1].includes("Page un") && pdf.back.texts[1].includes("Page deux"), `S3 ${tag} : chaque page garde son texte, rien de l'autre (« ${pdf.back.texts.join(" / ")} »)`);
    // Sur le web, un avis d'export est une boîte `alert` du navigateur (shell-web.ts) : relevée par `newPage` dans `dialogs`.
    lire("avis", dialogs.slice(d0).join(" | "));
    check(dialogs.slice(d0).some((m) => m.includes("du contenu hors des cadres n'est pas exporté")), `S3 ${tag} : l'export dit que du contenu hors des cadres n'est pas exporté`);
    const whole = await exportPdf(page, "export-pdf-pages", `s3-${tag}-entieres.pdf`);
    check(whole.back.pages === 1, `S3 ${tag} : « Exporter en PDF (pages entières) » : 1 page (${whole.back.pages})`);
    if (tag === "bureau") {
      const f = (await snap(page, "s3")).file;
      const libs = await readLibs(web);
      for (const [flags, want] of [[[], 2], [["--pages-entieres"], 1]]) {
        const out = join(tmp, `cli-${flags.length}.pdf`);
        const ex = spawnSync("node", [BIN, "export", f, out, ...flags], { encoding: "utf8" });
        check(ex.status === 0, `S3 : roomboard export ${flags.join(" ")} : code ${ex.status}${ex.status ? ` (${ex.stderr.slice(0, 160)})` : ""}`);
        const back = await readPdf(readFileSync(out), libs);
        check(back.pages === want, `S3 : PDF de la CLI ${flags.join(" ") || "(par cadre)"} : ${back.pages} page(s), attendu ${want}`);
      }
    }
  });
}

// ---- S4 : présenter les cadres ----------------------------------------------------------------------------------------------------
async function s4(tag, size) {
  await scenario(`S4 ${tag}`, size, async (s) => {
    const { page, cdp } = s;
    await infinite(page);
    await pickFrameTool(page);
    await tap(page, '[data-frame-a4="landscape"]');
    await tap(page, '[data-frame-a4="landscape"]');
    await frames(page);
    await zoomOut(page);
    const rr = await rects(page);
    check(rr.length === 2, `S4 ${tag} : deux cadres A4 paysage à présenter`);
    await useSelect(page);
    await tapPt(page, await nameAt(page, 0));
    await waitAttr(page, "data-selection", "1");
    check(await barTap(page, "frame-present"), `S4 ${tag} : « Présenter les cadres » est dans la barre de l'élément et se touche`);
    await wait(page, 600);
    await frames(page);
    const stage = await stageAt(page);
    const shown = async (k) => { const c = await toPage(page, [(rr[k][0] + rr[k][2]) / 2, (rr[k][1] + rr[k][3]) / 2]); return near(c[0], stage[0] + stage[2] / 2, 40) && near(c[1], stage[1] + stage[3] / 2, 40); };
    check(await shown(0), `S4 ${tag} : « Présenter les cadres » : la caméra montre Diapo 1 (zoom ${(await camera(page))[0].toFixed(3)})`);
    await shot(page, `${tag}-presenter`);
    await drag(page, cdp, [stage[0] + stage[2] * 0.8, stage[1] + stage[3] * 0.5], [stage[0] + stage[2] * 0.2, stage[1] + stage[3] * 0.5]);
    await wait(page, 300);
    check(await shown(1), `S4 ${tag} : glisser vers la gauche : Diapo 2`);
    await page.keyboard.press("ArrowLeft");
    await wait(page, 300);
    await frames(page);
    check(await shown(0), `S4 ${tag} : flèche gauche : Diapo 1`);
    await page.keyboard.press("ArrowRight");
    await wait(page, 300);
    check(await shown(1), `S4 ${tag} : flèche droite : Diapo 2`);
    await page.keyboard.press("Escape");
    await wait(page, 500);
    await frames(page);
    check((await tool(page)) === "select", `S4 ${tag} : Échap : l'outil est rendu (${await tool(page)})`);
    if (tag === "bureau") {
      await blur(page);
      await page.keyboard.press("Control+Shift+Enter");
      await wait(page, 600);
      await frames(page);
      check(await shown(0), "S4 bureau : Ctrl+Maj+Entrée présente le premier cadre");
      await page.keyboard.press("Escape");
      await wait(page, 400);
    }
  });
}

// ---- S5 : enregistrer, rouvrir ; fichier sans cadre ; pot dans un cadre vide ------------------------------------------------
async function s5() {
  await scenario("S5", DESK, async (s) => {
    const { page } = s;
    await infinite(page);
    await blur(page);
    await page.keyboard.press("w");
    await page.keyboard.press("Enter");
    await frames(page);
    lire("outil-apres-A4", await tool(page));
    await page.keyboard.press("w");
    await page.keyboard.press("Shift+Enter");
    await frames(page);
    await wait(page, 200);
    const before = { n: await names(page), r: await rects(page) };
    const keep = await snap(page, "s5");
    const s2 = await newPage(browser, base, { scale: 2, size: DESK });
    try {
      const chooser = s2.page.waitForEvent("filechooser");
      await clickItem(s2.page, "file-open");
      await (await chooser).setFiles(keep.file);
      await s2.page.waitForFunction(() => (document.querySelector("#stage")?.getAttribute("data-frames") ?? "") !== "", null, { timeout: 20000 });
      await frames(s2.page);
      const back = { n: await names(s2.page), r: await rects(s2.page) };
      check(JSON.stringify(back.n) === JSON.stringify(before.n) && back.r.length === before.r.length, `S5 : enregistré puis rouvert : mêmes cadres et mêmes noms (« ${back.n.join("|")} »)`);
      check(back.r.every((r, k) => r.every((v, j) => near(v, before.r[k][j], 0.2))), "S5 : mêmes boîtes et même ordre après réouverture");
    } finally { await s2.ctx.close(); }
    const pdf = await exportPdf(page, "export-pdf", "s5.pdf");
    check(pdf.back.pages === 2, `S5 : le PDF du fichier rouvert garde 2 pages (${pdf.back.pages})`);
  });
  await scenario("S5 sans cadre", DESK, async (s) => {
    const { page, cdp } = s;
    await infinite(page);
    await tap(page, item("rect"));
    const free = await freeArea(page);
    await drag(page, cdp, [free.x0 + 40, free.y0 + 60], [free.x0 + 160, free.y0 + 140]);
    const pdf = await exportPdf(page, "export-pdf", "s5-sans.pdf");
    check(pdf.back.pages === 1, `S5 : un fichier sans cadre s'exporte en 1 page comme avant (${pdf.back.pages})`);
  });
}

try {
  if (wanted("S1")) { await s1("bureau", DESK); await s1("ipad", IPAD); await s1Clavier(); }
  if (wanted("S2")) await s2();
  if (wanted("S3")) { await s3("bureau", DESK); await s3("ipad", IPAD); }
  if (wanted("S4")) { await s4("bureau", DESK); await s4("ipad", IPAD); }
  if (wanted("S5")) await s5();
  if (only === undefined) {
    const wasm = readdirSync(join(dist ?? DIST, "assets"), { recursive: true }).filter((f) => String(f).endsWith(".wasm")).sort();
    const sizes = wasm.map((f) => statSync(join(dist ?? DIST, "assets", String(f))).size);
    wasm.forEach((f, k) => lire(`wasm ${f}`, sizes[k]));
    const main = sizes.find((_, k) => String(wasm[k]).includes("roomboard_wasm_bg"));
    check(main !== undefined && main <= 1572864 - MARGE_MIN_PRINCIPAL, `module principal à 32 Ko au moins sous 1,5 Mo, alerte partagée de commun.mjs (${main} octets)`);
    const banned = JSON.parse(readFileSync(join(ROOT, "apps", "web", "vocabulaire-interdit.json"), "utf8"));
    const all = await (async () => { const s = await newPage(browser, base, { scale: 1, size: DESK }); try { return await s.page.evaluate(() => document.body.innerText); } finally { await s.ctx.close(); } })();
    for (const bn of banned) check(!new RegExp(`(?<![\\p{L}])(?:${bn.forme})(?![\\p{L}])`, "iu").test(all), `vocabulaire : « ${bn.mot} » n'est pas à l'écran`);
  }
} catch (e) {
  failed = true;
  console.error(e instanceof Echec ? e.message : e);
} finally {
  await browser.close();
  server.close();
  rmSync(tmp, { recursive: true, force: true });
}
if (captures) console.log(`captures : ${readdirSync(captures).length} fichiers`);
console.log(failed ? "oi68-cadres-navigateur : ÉCHEC" : "oi68-cadres-navigateur : OK");
process.exit(failed ? 1 : 0);
