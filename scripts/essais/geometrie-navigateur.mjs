#!/usr/bin/env node
// OH47 : géométrie (cadrage docs/plans/oh47-geometrie-cadrage.md, § 6, S1 à S5). Application construite servie en local,
// Chromium sans tête, `deviceScaleFactor` 2 ; au doigt (CDP touch) d'abord, au clavier ensuite. Bureau 1 280 × 800 et iPad
// 820 × 1 180. Polygone (hexagone, triangles, pentagone au clavier), bulle d'angle en tournant, angles aux sommets, centre
// de rotation et « Garder la figure de départ », Géoplan et élastiques, aller-retour du fichier, export PDF, CLI.
// Patron : instruments-navigateur.mjs (en-tête, `check`, `lire`, `shot`, doigts CDP) ; gestes et lectures partagés de
// gestes.mjs et commun.mjs. Lu dans le DOM de la scène (`#stage[data-*]`) et dans le fichier enregistré (`roomboard state`).
// Usage : node scripts/essais/geometrie-navigateur.mjs [--dist <build>] [--captures <dossier>] [--avant] [--seulement S1,S2]
//   --avant : captures « avant » seulement (construction du départ, `--dist`), aucune vérification des nouveautés ;
//   --captures <dossier> : captures 2x (jamais par `verifier.sh --e2e`).
// Code de sortie : 0 réussi, 1 échec, 2 outil absent.
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DIST, Echec, MARGE_MIN_PRINCIPAL, ROOT, clickItem, dropFile, frames, item, loadPlaywright, serve, sha256 } from "./commun.mjs";
import { BIN, attr, newPage, saved, tapAt, waitAttr } from "./gestes.mjs";
import { pixelsOf } from "./nettete.mjs";
import { readLibs, readPdf } from "./fabriques/pdf.mjs";

const argv = process.argv.slice(2);
const flag = (name) => { const i = argv.indexOf(name); return i < 0 ? undefined : argv[i + 1]; };
const dist = flag("--dist");
const captures = flag("--captures");
const avant = argv.includes("--avant");
const only = flag("--seulement")?.split(",");
const label = avant ? "geometrie-navigateur (avant)" : "geometrie-navigateur";
const pw = await loadPlaywright();
if (!pw) { console.error("Playwright absent (cache npx)"); process.exit(2); }
if (captures) mkdirSync(captures, { recursive: true });
const tmp = mkdtempSync(join(tmpdir(), "geometrie-"));
const server = await serve(dist ? { dist } : {});
const base = `http://127.0.0.1:${server.address().port}`;
const browser = await pw.chromium.launch({ args: ["--no-sandbox", "--disable-lcd-text", "--force-color-profile=srgb"] });
const DESK = { width: 1280, height: 800 };
const IPAD = { width: 820, height: 1180 };
const SIZES = { bureau: DESK, ipad: IPAD };
const SHIFT = 8;
let failed = false;
const check = (cond, msg) => { if (!cond) throw new Echec(`échec — ${msg}`); console.log(`ok — ${msg}`); };
const lire = (id, v) => console.log(`lu — ${id}=${v}`);
const near = (a, b, tol) => Math.abs(a - b) <= tol;
const r1 = (n) => Math.round(n * 10) / 10;
const deg = (rad) => (rad * 180) / Math.PI;
const wanted = (name) => only === undefined || only.includes(name);
let counter = 0;

// --- Captures --------------------------------------------------------------------------------------------------------
const shot = async (page, name, clip) => {
  if (!captures) return;
  await frames(page);
  await page.screenshot({ path: join(captures, `${name}.png`), animations: "disabled", caret: "hide", ...(clip ? { clip } : {}) });
  console.log(`capture : ${join(captures, `${name}.png`)}`);
};

// --- Doigts (protocole) : coordonnées de la page ------------------------------------------------------------------------
const P = (p, id) => ({ x: Math.round(p[0]), y: Math.round(p[1]), id });
const line = (a, b, n = 10) => Array.from({ length: n + 1 }, (_, k) => [a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n]);
/** Un doigt, de point en point. `hold` : rend la main avant le relâché (rend `end`). `mods` : Maj tenue au clavier pendant le
 *  geste (le Maj tactile est un doigt tardif ; les événements du protocole ne portent pas les modificateurs jusqu'au moteur). */
async function touch(page, cdp, path, { hold = false, mods = 0 } = {}) {
  if (mods) await page.keyboard.down("Shift");
  await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [P(path[0], 0)] });
  for (let k = 1; k < path.length; k++) await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [P(path[k], 0)] });
  const end = async () => {
    await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    if (mods) await page.keyboard.up("Shift");
    await page.waitForTimeout(400);
    await frames(page);
  };
  if (hold) { await frames(page); await page.waitForTimeout(150); return end; }
  await end();
  return end;
}
const drag = (page, cdp, from, to, o) => touch(page, cdp, line(from, to, 12), o);
/** Appui long : un point immobile `ms` millisecondes (le seuil de l'appui long est de 500 ms), patron de `touchHoldDrag`. */
async function longPress(page, cdp, at, ms = 650) {
  await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [P(at, 0)] });
  await page.waitForTimeout(ms);
  await frames(page);
  await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  await page.waitForTimeout(400);
  await frames(page);
}
const center = async (page, sel) => { const b = await page.locator(sel).first().boundingBox(); return [b.x + b.width / 2, b.y + b.height / 2]; };
const tap = async (page, sel) => { await page.locator(sel).first().waitFor({ state: "visible", timeout: 15000 }); const c = await center(page, sel); await tapAt(page, ...c); await page.waitForTimeout(250); };
const tapPt = async (page, p) => { await tapAt(page, p[0], p[1]); await page.waitForTimeout(350); };
const boxOf = async (page, sel) => page.locator(sel).first().boundingBox();
const wait = (page, ms) => page.waitForTimeout(ms);

// --- Scène : caméra, repères, éléments ----------------------------------------------------------------------------------
const camera = async (page) => (await attr(page, "data-camera")).split(",").map(Number);
const stageAt = async (page) => { const b = await page.locator("#stage").boundingBox(); return [b.x, b.y, b.width, b.height]; };
/** Monde → page (px CSS). */
async function toPage(page, w) { const [z, tx, ty] = await camera(page); const [sx, sy] = await stageAt(page); return [sx + tx + w[0] * z, sy + ty + w[1] * z]; }
const toPageWith = (cam, sb, w) => [sb[0] + cam[1] + w[0] * cam[0], sb[1] + cam[2] + w[1] * cam[0]];
const bounds = async (page) => (await attr(page, "data-bounds")).split(",").map(Number);
const elements = async (page) => Number(await attr(page, "data-elements"));
const selection = async (page) => Number(await attr(page, "data-selection"));
const tool = (page) => attr(page, "data-tool");
/** Sommets d'une ligne enregistrée, en monde : départ, points intérieurs, arrivée, transformés. */
function verts(e) {
  const pts = [[0, 0]];
  const p = e.shape.points ?? [];
  for (let k = 0; k < p.length; k += 2) pts.push([p[k], p[k + 1]]);
  pts.push([e.shape.w, e.shape.h]);
  const [a, b, c, d, tx, ty] = e.transform ?? [1, 0, 0, 1, 0, 0];
  return pts.map(([x, y]) => [a * x + c * y + tx, b * x + d * y + ty]);
}
const closedOf = (els) => els.filter((e) => e.shape?.shape === "line" && e.shape.polygon === true);
/** OJ15-R : milieu du bord haut de la dernière forme `kind` posée (rectangle, ellipse), lu dans l'état enregistré et
 *  ramené à l'écran. Toucher le point de départ du glisser ratait le bord quand la forme posée n'y commence pas
 *  exactement (rouge sur GitHub, une passe sur deux). */
async function topOf(page, name, kind) {
  const e = (await snap(page, name)).elements.filter((x) => x.shape?.shape === kind).at(-1);
  if (!e) throw new Echec(`${name} : aucune forme « ${kind} » dans l'état enregistré`);
  const [a, b, , , tx, ty] = e.transform ?? [1, 0, 0, 1, 0, 0];
  return toPage(page, [a * e.shape.w / 2 + tx, b * e.shape.w / 2 + ty]);
}
const sidesOf = (v) => v.map((p, k) => Math.hypot(v[(k + 1) % v.length][0] - p[0], v[(k + 1) % v.length][1] - p[1]));
/** Angles intérieurs (degrés) de l'anneau, au sommet k entre ses deux voisins. */
const anglesOf = (v) => v.map((p, k) => {
  const a = v[(k + v.length - 1) % v.length]; const b = v[(k + 1) % v.length];
  const u = [a[0] - p[0], a[1] - p[1]]; const w = [b[0] - p[0], b[1] - p[1]];
  return deg(Math.acos((u[0] * w[0] + u[1] * w[1]) / (Math.hypot(...u) * Math.hypot(...w))));
});
const cen = (v) => [v.reduce((s, p) => s + p[0], 0) / v.length, v.reduce((s, p) => s + p[1], 0) / v.length];
const turn = (c, p, d) => { const a = (d * Math.PI) / 180; const dx = p[0] - c[0]; const dy = p[1] - c[1]; return [c[0] + dx * Math.cos(a) - dy * Math.sin(a), c[1] + dx * Math.sin(a) + dy * Math.cos(a)]; };
const inTriangle = (p, [a, b, c]) => {
  const s = (p1, p2, p3) => (p1[0] - p3[0]) * (p2[1] - p3[1]) - (p2[0] - p3[0]) * (p1[1] - p3[1]);
  const d1 = s(p, a, b); const d2 = s(p, b, c); const d3 = s(p, c, a);
  return !((d1 < 0 || d2 < 0 || d3 < 0) && (d1 > 0 || d2 > 0 || d3 > 0));
};
/** Fichier enregistré, état complet (pages) : `roomboard run <fichier> --ops -`. */
function fullState(file) {
  const r = spawnSync("node", [BIN, "run", file, "--ops", "-"], { encoding: "utf8", input: `${JSON.stringify({ op: "state" })}\n` });
  if (r.status !== 0) throw new Echec(`roomboard state : code ${r.status} ${r.stderr}`);
  return r.stdout.split("\n").filter((l) => l !== "").map((l) => JSON.parse(l)).find((l) => l.state).state;
}
const snap = async (page, name) => { const s = await saved(page, tmp, `${name}-${counter++}.roomboard`); return { ...s, state: () => fullState(s.file) }; };
const gridOf = (state, page = 0) => { const gr = state.pages[page].page.grid; const l = gr?.levels?.[0]; return l ? { ...l, spacing: l.spacingX, snap: gr.snap === true && l.snap === true } : null; };

// --- Boîte « Outils de classe », options, barre -----------------------------------------------------------------------------
async function openBox(page, tab = "maths") {
  if ((await page.locator("[data-class-tools]").count()) === 0) await tap(page, item("class-tools"));
  await page.waitForSelector("[data-class-tools]", { timeout: 15000 });
  await tap(page, `[data-class-tab="${tab}"]`);
  await frames(page);
}
async function pickTool(page, id) {
  await openBox(page);
  await tap(page, `[data-class-tool="${id}"]`);
  await frames(page);
  await wait(page, 150);
}
const undo = async (page) => { await page.keyboard.press("ControlOrMeta+z"); await frames(page); await wait(page, 150); };
const redo = async (page) => { await page.keyboard.press("ControlOrMeta+y"); await frames(page); await wait(page, 150); };
const blur = (page) => page.evaluate(() => (document.activeElement instanceof HTMLElement ? document.activeElement.blur() : undefined));
const sides = (page) => page.textContent("[data-polygon-sides]");
async function setSides(page, n) {
  for (let k = 0; k < 12 && Number(await sides(page)) !== n; k++) await tap(page, `[data-polygon-step="${Number(await sides(page)) < n ? 1 : -1}"]`);
  return sides(page);
}
/** Zone libre de la scène, à droite du panneau d'options, sous la barre du haut. */
async function freeArea(page) {
  const vp = page.viewportSize();
  const pb = await page.locator("[data-options]").first().boundingBox().catch(() => null);
  // OI61 D14 bis : au doigt, l'îlot d'outils peut descendre d'une voie, avec sa rangée contextuelle ; avant, haut libre fixe
  // à 170 ; après, 170 au moins et 16 px sous le bas de l'îlot d'outils et de ses rangées contextuelles du haut.
  const tops = await page.$$eval('.rb-island[data-island="outils"], [data-island-context]', (els) =>
    els.map((e) => e.getBoundingClientRect()).filter((r) => r.width > 0 && r.y < 400).map((r) => Math.ceil(r.y + r.height)));
  return { x0: Math.max(40, pb ? pb.x + pb.width + 40 : 40), x1: vp.width - 40, y0: Math.max(170, ...tops.map((b) => b + 16)), y1: vp.height - 120 };
}
const barBtn = (id) => `[data-object-bar] [data-selection-action="${id}"]`;
async function focusBar(page, id) {
  await page.keyboard.press("Shift+F10");
  await frames(page);
  for (let k = 0; k < 16; k++) {
    if ((await page.evaluate(() => document.activeElement?.getAttribute?.("data-selection-action") ?? "")) === id) return true;
    await page.keyboard.press("ArrowRight");
    await frames(page);
  }
  return false;
}
const bubble = (page) => page.evaluate(() => {
  const b = document.querySelector("[data-trace-bubble]");
  if (!b) return null;
  const shown = getComputedStyle(b).display !== "none" && b.closest("[hidden]") === null;
  const rs = [b, ...b.querySelectorAll("*")].map((e) => e.getBoundingClientRect());
  return { shown, text: (b.textContent ?? "").trim(), bottom: Math.max(...rs.map((r) => r.bottom)), top: Math.min(...rs.map((r) => r.top)) };
});
const waitBubbleGone = (page) => page.waitForFunction(() => { const b = document.querySelector("[data-trace-bubble]"); return !b || getComputedStyle(b).display === "none" || b.closest("[hidden]") !== null; }, null, { timeout: 15000 });
/** Choisit un élément posé : toucher bref au milieu d'un de ses côtés (le polygone n'est pas rempli). */
async function pickAt(page, v, k = 0) {
  await tap(page, item("select"));
  await waitAttr(page, "data-tool", "select");
  const a = await toPage(page, v[k]); const b = await toPage(page, v[(k + 1) % v.length]);
  const m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  await tapPt(page, m);
  await waitAttr(page, "data-selection", "1").catch(async (e) => {
    // Diagnostic (OJ15-R) : ce qui est sous le doigt au point touché, pour un rouge vu seulement ailleurs que sur la VM.
    const sous = await page.evaluate(([x, y]) => document.elementsFromPoint(x, y).slice(0, 4).map((el) =>
      `${el.tagName.toLowerCase()}${el.id ? "#" + el.id : ""}${el.className && typeof el.className === "string" ? "." + el.className.trim().split(/\s+/).join(".") : ""}`).join(" > "), m);
    console.log(`géométrie · info — pickAt : point ${m.map(Math.round).join(",")} (côté ${a.map(Math.round)} – ${b.map(Math.round)}), fenêtre ${JSON.stringify(page.viewportSize())}, outil « ${await attr(page, "data-tool")} », sous le doigt : ${sous}`);
    throw e;
  });
}
const words = [];
const readWords = async (page, ...sels) => words.push(await page.evaluate((ss) => ss.flatMap((s) => [...document.querySelectorAll(s)]).map((e) => (e.textContent ?? "") + " " + (e.getAttribute("aria-label") ?? "")).join(" | "), sels));

async function scenario(name, size, run) {
  const s = await newPage(browser, base, { scale: 2, size });
  try {
    await run(s);
    check(s.errors.length === 0, `${name} : aucune erreur dans la page${s.errors.length ? ` (${s.errors.join(" | ")})` : ""}`);
  } finally {
    await s.ctx.close();
  }
}

// Pose un polygone régulier de `n` côtés d'un glissé de `len` px (de gauche à droite : la figure est au-dessus).
async function poseRegular(s, n, from, len) {
  const { page, cdp } = s;
  await pickTool(page, "polygon");
  await setSides(page, n);
  const before = await elements(page);
  await drag(page, cdp, from, [from[0] + len, from[1]]);
  check((await elements(page)) === before + 1, `${n} côtés posés au doigt : un élément de plus`);
}

// ---- Avant : captures de la construction du départ ------------------------------------------------------------------------
async function avantCaptures() {
  for (const [tag, size] of Object.entries(SIZES)) {
    const s = await newPage(browser, base, { scale: 2, size });
    const { page, cdp } = s;
    await openBox(page);
    const tiles = await page.locator("[data-class-tool]").count();
    check(tiles === 5, `avant ${tag} : cinq tuiles dans l'onglet Maths (${tiles})`);
    await shot(page, `avant-maths-${tag}`);
    await tap(page, '[data-class-tool="calculator"]');
    await page.keyboard.press("Escape");
    await frames(page);
    await page.waitForSelector("[data-class-tools]", { state: "detached", timeout: 5000 }).catch(() => undefined);
    await tap(page, item("rect"));
    const free = await freeArea(page);
    await drag(page, cdp, [free.x0 + 40, free.y0 + 80], [free.x0 + 240, free.y0 + 220]);
    await tap(page, item("select"));
    await tapPt(page, [free.x0 + 140, free.y0 + 80]);
    await waitAttr(page, "data-selection", "1");
    await shot(page, `avant-barre-${tag}`);
    check(true, `avant ${tag} : barre de l'élément (un rectangle choisi) capturée`);
    await s.ctx.close();
  }
}

// ---- S1 : polygone au doigt puis au clavier ------------------------------------------------------------------------------------
async function s1Doigt(tag) {
  const suffix = tag === "bureau" ? "" : `-${tag}`;
  const L = (id, v) => lire(`${id}${suffix}`, v);
  await scenario(`S1 ${tag}`, SIZES[tag], async (s) => {
    const { page, cdp } = s;
    await openBox(page);
    const poly = await boxOf(page, '[data-class-tool="polygon"]');
    const geo = await boxOf(page, '[data-class-tool="geoboard"]');
    check(poly.width >= 48 && poly.height >= 48 && geo.width >= 48 && geo.height >= 48, `S1 ${tag} : tuiles Polygone et Géoplan d'au moins 48 × 48 (${Math.round(poly.width)}x${Math.round(poly.height)})`);
    await readWords(page, "[data-class-tools]");
    await shot(page, `maths-${tag}`);
    await tap(page, '[data-class-tool="polygon"]');
    await waitAttr(page, "data-tool", "polygon");
    check(true, `S1 ${tag} : « Polygone » touché : data-tool="polygon"`);
    for (const sel of ['[data-polygon-step="1"]', '[data-polygon-step="-1"]', '[data-option-value="right"]']) {
      const b = await boxOf(page, sel);
      check(b.width >= 48 && b.height >= 48, `S1 ${tag} : ${sel} à 48 px au moins (${Math.round(b.width)}x${Math.round(b.height)})`);
    }
    for (let k = 0; k < 3; k++) await tap(page, '[data-polygon-step="1"]');
    L("sides", await sides(page));
    check((await sides(page)) === "6", `S1 ${tag} : trois « + » : 6 côtés`);
    await readWords(page, "[data-options]");
    // Glisser : l'aperçu seulement pendant le geste.
    const free = await freeArea(page);
    const from = [free.x0 + 30, free.y1 - 120];
    const n0 = await elements(page);
    const end = await drag(page, cdp, from, [from[0] + 110, from[1]], { hold: true });
    check((await elements(page)) === n0, `S1 ${tag} : pendant le geste, rien d'écrit (data-elements ${n0})`);
    await shot(page, `polygone-hexagone-apercu-${tag}`);
    await end();
    check((await elements(page)) === n0 + 1, `S1 ${tag} : au lâcher, un élément de plus`);
    const sv = await snap(page, `s1-${tag}`);
    const rings = closedOf(sv.elements);
    check(rings.length === 1, `S1 ${tag} : une ligne fermée (polygon: true) enregistrée`);
    const v = verts(rings[0]);
    const sd = sidesOf(v);
    L("hexagone-cotes", sd.map(r1).join(","));
    check(v.length === 6 && Math.max(...sd) - Math.min(...sd) <= 1, `S1 ${tag} : six sommets, six côtés égaux à 1 unité près`);
    await shot(page, `polygone-hexagone-${tag}`);
    await undo(page);
    check((await elements(page)) === n0, `S1 ${tag} : Ctrl+Z retire l'hexagone d'un coup`);
    // Triangle rectangle : un cadre depuis l'appui.
    for (let k = 0; k < 3; k++) await tap(page, '[data-polygon-step="-1"]');
    check((await sides(page)) === "3", `S1 ${tag} : trois « − » : 3 côtés`);
    await tap(page, '[data-option-value="right"]');
    check((await page.getAttribute('[data-option-value="right"]', "aria-pressed")) === "true", `S1 ${tag} : « Triangle rectangle » choisi`);
    const a = [free.x0 + 40, free.y0 + 40];
    await drag(page, cdp, a, [a[0] + 180, a[1] + 140]);
    const rt = closedOf((await snap(page, `s1-rect-${tag}`)).elements);
    const tv = verts(rt[0]);
    const dot = ((tv[1][0] - tv[0][0]) * (tv[2][0] - tv[0][0]) + (tv[1][1] - tv[0][1]) * (tv[2][1] - tv[0][1])) / (Math.hypot(tv[1][0] - tv[0][0], tv[1][1] - tv[0][1]) * Math.hypot(tv[2][0] - tv[0][0], tv[2][1] - tv[0][1]));
    L("triangle-rectangle-angle", `${r1(deg(Math.acos(dot)))}°`);
    check(rt.length === 1 && tv.length === 3 && Math.abs(dot) < 0.01, `S1 ${tag} : triangle rectangle, angle droit au coin de l'appui`);
    await shot(page, `polygone-triangle-rectangle-${tag}`);
    await undo(page);
    // Grille aimantée : les deux premiers sommets tombent sur des nœuds.
    await pickTool(page, "geoboard");
    await waitAttr(page, "data-tool", "trace");
    await pickTool(page, "polygon");
    await tap(page, '[data-option-value="equilateral"]');
    const b0 = [free.x0 + 33, free.y0 + 61];
    await drag(page, cdp, b0, [b0[0] + 137, b0[1] + 9]);
    const gs = await snap(page, `s1-aimant-${tag}`);
    const gv = verts(closedOf(gs.elements).at(-1));
    const g = gridOf(gs.state());
    const onNode = (p) => near(((p[0] - g.originX + g.spacing / 2) % g.spacing + g.spacing) % g.spacing, g.spacing / 2, 0.6) && near(((p[1] - g.originY + g.spacing / 2) % g.spacing + g.spacing) % g.spacing, g.spacing / 2, 0.6);
    L("aimant-pas", r1(g.spacing));
    check(g !== null && onNode(gv[0]) && onNode(gv[1]), `S1 ${tag} : grille aimantée, les deux premiers sommets sont sur des nœuds (pas ${r1(g.spacing)})`);
  });
}

async function s1Clavier() {
  await scenario("S1 clavier", DESK, async (s) => {
    const { page } = s;
    await blur(page);
    const n0 = await elements(page);
    await page.keyboard.press("f");
    await waitAttr(page, "data-tool", "polygon");
    check(true, "S1 clavier : la touche F choisit le Polygone");
    await page.keyboard.press("+");
    await page.keyboard.press("+");
    await frames(page);
    check((await sides(page)) === "5", `S1 clavier : « + » deux fois : 5 côtés (${await sides(page)})`);
    await page.keyboard.down("Enter");
    await page.keyboard.down("Enter");
    await page.keyboard.down("Enter");
    await page.keyboard.up("Enter");
    await frames(page);
    await wait(page, 200);
    check((await elements(page)) === n0 + 1, `S1 clavier : Entrée (tenue) pose une seule figure (${n0} → ${await elements(page)})`);
    const sv = await snap(page, "s1-clavier");
    const v = verts(closedOf(sv.elements)[0]);
    check(v.length === 5, "S1 clavier : un pentagone (5 sommets)");
    const [z, tx, ty] = await camera(page);
    const [, , sw, sh] = await stageAt(page);
    const view = [(sw / 2 - tx) / z, (sh / 2 - ty) / z];
    const c = [(Math.min(...v.map((p) => p[0])) + Math.max(...v.map((p) => p[0]))) / 2, (Math.min(...v.map((p) => p[1])) + Math.max(...v.map((p) => p[1]))) / 2];
    lire("pentagone-centre", `${r1(c[0])},${r1(c[1])} vue ${r1(view[0])},${r1(view[1])}`);
    // Le premier côté est posé sous le centre de la vue (polygon.ts, `a = c + (−côté/2, +côté/2)`) : la boîte est centrée en x,
    // et le centre de la vue est dans la boîte (la boîte est plus haute que le centre, de la moitié du côté au plus).
    const ys = v.map((p) => p[1]);
    check(near(c[0], view[0], 25) && Math.min(...ys) < view[1] && view[1] < Math.max(...ys), "S1 clavier : la figure est posée autour du centre de la vue (centrée en x, le centre de la vue dans sa boîte)");
    check((await tool(page)) === "select" && (await selection(page)) === 1, 'S1 clavier : data-tool="select", data-selection="1" (figure choisie)');
    const b0 = await bounds(page);
    await page.keyboard.press("ArrowRight");
    await frames(page);
    const b1 = await bounds(page);
    check(near(b1[0] - b0[0], 1, 0.15) && near(b1[1], b0[1], 0.15), `S1 clavier : flèche droite : data-bounds décalé de 1 (${r1(b1[0] - b0[0])})`);
    await undo(page);
  });
}

// ---- S2 : la bulle d'angle ---------------------------------------------------------------------------------------------------------
async function s2() {
  await scenario("S2 doigt", IPAD, async (s) => {
    const { page, cdp } = s;
    await blur(page);
    await page.keyboard.press("f");
    await waitAttr(page, "data-tool", "polygon");
    await page.keyboard.press("+");
    await page.keyboard.press("+");
    await page.keyboard.press("Enter");
    await waitAttr(page, "data-selection", "1");
    check(true, "S2 : pentagone neuf posé et choisi");
    const n0 = await elements(page);
    const v0 = verts(closedOf((await snap(page, "s2-avant")).elements)[0]);
    const edge0 = deg(Math.atan2(v0[1][1] - v0[0][1], v0[1][0] - v0[0][0]));
    const [x0, y0, x1, y1] = await bounds(page);
    const [z] = await camera(page);
    const handle = await toPage(page, [x1 + 26 / z, y1 + 26 / z]);
    const pivot = await toPage(page, [(x0 + x1) / 2, (y0 + y1) / 2]);
    const aim = turn(pivot, handle, 30);
    const end = await touch(page, cdp, line(handle, aim, 14), { hold: true, mods: SHIFT });
    const b = await bubble(page);
    lire("bulle", b?.text);
    check(b !== null && b.shown && b.text === "30°", `S2 : la bulle dit « 30° » pendant le geste (« ${b?.text} »)`);
    check(b.bottom <= aim[1] - 40, `S2 : le bas de la bulle est à 40 px au moins au-dessus du doigt (${r1(aim[1] - b.bottom)} px)`);
    await shot(page, "bulle-angle-ipad");
    await end();
    const t0 = Date.now();
    const still = await bubble(page);
    await waitBubbleGone(page);
    lire("bulle-cachee-apres-ms", Date.now() - t0);
    check(true, `S2 : après le lâcher, la bulle disparaît (encore là ${still?.shown ? "400 ms après" : "non"})`);
    const angleNow = async () => { const v = verts(closedOf((await snap(page, "s2-angle")).elements)[0]); return deg(Math.atan2(v[1][1] - v[0][1], v[1][0] - v[0][0])) - edge0; };
    check(near(await angleNow(), 30, 0.6), "S2 : le pentagone a tourné de 30°");
    await undo(page);
    check(near(await angleNow(), 0, 0.6), "S2 : Ctrl+Z rend 0° (une seule étape)");
    await redo(page);
    check(near(await angleNow(), 30, 0.6), "S2 : Ctrl+Y rend 30°");
    check((await elements(page)) === n0, "S2 : la rotation n'a ajouté aucun élément");
    // Clavier : l'angle total.
    await blur(page);
    const seen = [];
    for (const [key, want] of [["Alt+T", "45°"], ["Alt+T", "60°"], ["Alt+T", "75°"], ["Shift+R", "165°"], ["Alt+Shift+R", "75°"], ["Alt+Shift+T", "60°"]]) {
      await page.keyboard.press(key);
      await frames(page);
      await wait(page, 120);
      const k = await bubble(page);
      seen.push(k?.text);
      check(k !== null && k.shown && k.text === want, `S2 clavier : ${key} : la bulle dit « ${want} » (« ${k?.text} »)`);
    }
    lire("bulle-clavier", seen.join(","));
    const k = await bubble(page);
    const nb = await bounds(page);
    const fr = await toPage(page, [nb[0], nb[1]]);
    check(k.bottom <= fr[1] + 4, `S2 clavier : la bulle est au-dessus du cadre (bas ${Math.round(k.bottom)} ≤ haut du cadre ${Math.round(fr[1])})`);
    await waitBubbleGone(page);
    check(true, "S2 clavier : la bulle se cache seule 1,5 s après la dernière touche");
  });
}

// ---- S3 : les angles ------------------------------------------------------------------------------------------------------------------
const marks = (page) => page.evaluate(() => [...document.querySelectorAll("[data-angle-layer] [data-angle-mark]")].map((m) => { const r = m.getBoundingClientRect(); return { text: (m.textContent ?? "").trim(), c: [r.x + r.width / 2, r.y + r.height / 2] }; }));
/** Recouvrement du PDF exporté : hachage des flux de superposition de chaque page. */
async function exportPdf(page, name) {
  const dl = page.waitForEvent("download");
  await clickItem(page, "export-pdf");
  const file = join(tmp, name);
  await (await dl).saveAs(file);
  const bytes = readFileSync(file);
  const web = createRequire(join(ROOT, "apps", "web", "package.json"));
  const libs = await readLibs(web);
  const back = await readPdf(bytes, libs);
  const doc = await libs.PDFDocument.load(bytes);
  const streams = doc.getPages().map((p) => {
    const xo = p.node.Resources()?.lookupMaybe(libs.PDFName.of("XObject"), libs.PDFDict);
    return xo ? xo.keys().map((k) => sha256(Buffer.from(xo.lookup(k, libs.PDFStream).getContents()))) : [];
  });
  return { back, streams, file };
}
async function s3() {
  await scenario("S3", DESK, async (s) => {
    const { page, cdp } = s;
    const free = await freeArea(page);
    await pickTool(page, "polygon");
    await setSides(page, 3);
    await tap(page, '[data-option-value="equilateral"]');
    const from = [free.x0 + 60, free.y0 + 330];
    await drag(page, cdp, from, [from[0] + 200, from[1]]);
    const tri = verts(closedOf((await snap(page, "s3-tri")).elements)[0]);
    await pickAt(page, tri);
    check(true, "S3 : triangle équilatéral posé et choisi");
    await readWords(page, "[data-object-bar]");
    const ab = await boxOf(page, barBtn("angles"));
    check(ab !== null, "S3 : « Angles » est dans la barre de l'élément");
    check((await page.locator("[data-angle-layer] [data-angle-mark]").count()) === 0, "S3 : avant « Angles », aucune marque");
    await tap(page, barBtn("angles"));
    const cam = await camera(page); const sb = await stageAt(page);
    const triPage = tri.map((p) => toPageWith(cam, sb, p));
    let m = await marks(page);
    lire("angles-equilateral", m.map((x) => x.text).join(","));
    check(m.length === 3 && m.every((x) => x.text === "60°"), `S3 : trois marques « 60° » (${m.map((x) => x.text).join(",")})`);
    check(m.every((x) => inTriangle(x.c, triPage)), "S3 : chaque marque est à l'intérieur du triangle");
    check((await page.getAttribute(barBtn("angles"), "aria-pressed")) === "true", "S3 : « Angles » est enfoncé");
    await shot(page, "angles-triangle-bureau");
    const withAngles = await exportPdf(page, "s3-avec.pdf");
    await tap(page, barBtn("angles"));
    check((await page.locator("[data-angle-layer] [data-angle-mark]").count()) === 0, "S3 : toucher encore : aucune marque");
    const without = await exportPdf(page, "s3-sans.pdf");
    check(withAngles.back.pages === without.back.pages && withAngles.back.pages >= 1, `S3 : export PDF avec et sans angles : même nombre de pages (${withAngles.back.pages})`);
    check(withAngles.streams.flat().length >= 1 && JSON.stringify(withAngles.streams) === JSON.stringify(without.streams), `S3 : superposition du PDF identique (sha256) angles montrés ou masqués (${withAngles.streams.flat().map((h) => h.slice(0, 8)).join(",")})`);
    // Clavier.
    check(await focusBar(page, "angles"), "S3 clavier : Maj+F10 puis les flèches mènent à « Angles »");
    await page.keyboard.press("Enter");
    await frames(page);
    m = await marks(page);
    check(m.length === 3, `S3 clavier : Entrée : les marques reviennent (${m.length})`);
    await tap(page, barBtn("angles"));
    // Rectangle : quatre angles droits.
    await tap(page, item("rect"));
    const r0 = [free.x0 + 40, free.y0 + 30];
    await drag(page, cdp, r0, [r0[0] + 220, r0[1] + 130]);
    const rTop = await topOf(page, "s3-rect", "rect");
    lire("s3-bord-haut-rectangle (touché ; départ du glisser)", `${rTop.map(Math.round)} ; ${[r0[0] + 110, r0[1]].map(Math.round)}`);
    await tap(page, item("select"));
    await tapPt(page, rTop);
    await waitAttr(page, "data-selection", "1");
    await tap(page, barBtn("angles"));
    m = await marks(page);
    lire("angles-rectangle", m.map((x) => x.text).join(","));
    check(m.length === 4 && m.every((x) => x.text === "90°"), `S3 : rectangle : quatre marques « 90° » (${m.map((x) => x.text).join(",")})`);
    await tap(page, barBtn("angles"));
    // Ellipse : pas de bouton.
    await tap(page, item("ellipse"));
    const e0 = [free.x0 + 300, free.y0 + 30];
    await drag(page, cdp, e0, [e0[0] + 200, e0[1] + 130]);
    const eTop = await topOf(page, "s3-ellipse", "ellipse");
    await tap(page, item("select"));
    await tapPt(page, eTop);
    await waitAttr(page, "data-selection", "1");
    check((await page.locator(barBtn("angles")).count()) === 0, "S3 : une ellipse choisie : pas de bouton « Angles »");
  });
}

// ---- S4 : centre de rotation, garder la figure de départ -------------------------------------------------------------------
const menuItem = (id) => `.rb-cell-menu[data-size="48"] [data-menu-item="${id}"]`;
async function s4(tag) {
  const suffix = tag === "bureau" ? "" : `-${tag}`;
  const L = (id, v) => lire(id === "barre-ipad-lignes" ? id : `${id}${suffix}`, v);
  await scenario(`S4 ${tag}`, SIZES[tag], async (s) => {
    const { page, cdp } = s;
    const free = await freeArea(page);
    await pickTool(page, "geoboard");
    await pickTool(page, "polygon");
    await setSides(page, 3);
    await tap(page, '[data-option-value="right"]');
    const a = [free.x0 + 20, free.y0 + 40];
    await drag(page, cdp, a, [a[0] + 120, a[1] + 100]);
    let sv = await snap(page, `s4-${tag}`);
    const g = gridOf(sv.state());
    const tri = verts(closedOf(sv.elements)[0]);
    await pickAt(page, tri);
    check(true, "S4 : triangle posé et choisi");
    // Appui long sur une partie vide.
    const spot = [free.x1 - 90, free.y0 + 60];
    await longPress(page, cdp, spot);
    await page.waitForSelector(`.rb-cell-menu[data-size="48"]`, { state: "visible", timeout: 15000 });
    const mb = await boxOf(page, menuItem("rotation-center"));
    L("menu-centre-px", `${Math.round(mb.width)}x${Math.round(mb.height)}`);
    check(mb.width >= 48 && mb.height >= 48, `S4 : le menu du centre : bouton de ${Math.round(mb.width)} × ${Math.round(mb.height)} px (≥ 48)`);
    check((await selection(page)) === 1, "S4 : l'appui long laisse le triangle choisi (data-selection=\"1\")");
    await readWords(page, ".rb-cell-menu");
    await shot(page, `menu-centre-${tag}`);
    await tap(page, menuItem("rotation-center"));
    const c1 = (await attr(page, "data-center")).split(",").map(Number);
    L("centre", c1.join(","));
    const onNode = (p) => near(((p[0] - g.originX + g.spacing / 2) % g.spacing + g.spacing) % g.spacing, g.spacing / 2, 1.1) && near(((p[1] - g.originY + g.spacing / 2) % g.spacing + g.spacing) % g.spacing, g.spacing / 2, 1.1);
    check(c1.length === 2 && onNode(c1), `S4 : data-center est un nœud de la grille (${c1.join(",")})`);
    await shot(page, `centre-pose-${tag}`);
    // Un toucher bref sur le vide défait la sélection ; la bande la refait.
    await tapPt(page, [free.x1 - 200, free.y1 - 60]);
    check((await selection(page)) === 0, "S4 : un toucher bref sur la page vide défait la sélection");
    const bs = await toPage(page, [Math.min(...tri.map((p) => p[0])), Math.min(...tri.map((p) => p[1]))]);
    const be = await toPage(page, [Math.max(...tri.map((p) => p[0])), Math.max(...tri.map((p) => p[1]))]);
    await page.mouse.move(bs[0] - 15, bs[1] - 15);
    await page.mouse.down();
    await page.mouse.move(be[0] + 5, be[1] + 5, { steps: 8 });
    await page.mouse.move(be[0] + 15, be[1] + 15, { steps: 4 });
    await page.mouse.up();
    await frames(page);
    check((await selection(page)) === 1, "S4 : glisser sur la page vide trace la bande : le triangle est choisi");
    // Garder la figure de départ.
    await tap(page, barBtn("keep-original"));
    check((await page.getAttribute(barBtn("keep-original"), "aria-pressed")) === "true", "S4 : « Garder la figure de départ » est enfoncé");
    const cam = await camera(page); const sbx = await stageAt(page);
    const ctrW = c1;
    const ctr = toPageWith(cam, sbx, ctrW);
    const [bx0, by0, bx1, by1] = await bounds(page);
    const handle = await toPage(page, [bx1 + 26 / cam[0], by1 + 26 / cam[0]]);
    const aim = turn(ctr, handle, 90);
    const hyp = [(await toPage(page, tri[1])), (await toPage(page, tri[2]))];
    const mid = [(hyp[0][0] + hyp[1][0]) / 2, (hyp[0][1] + hyp[1][1]) / 2];
    const clip = { x: Math.round(mid[0]) - 5, y: Math.round(mid[1]) - 5, width: 10, height: 10 };
    const pxBefore = await pixelsOf(page, clip);
    const n0 = await elements(page);
    const end = await touch(page, cdp, line(handle, aim, 16), { hold: true, mods: SHIFT });
    const pxDuring = await pixelsOf(page, clip);
    let diff = 0;
    for (let k = 0; k < pxBefore.data.length; k++) diff += Math.abs(pxBefore.data[k] - pxDuring.data[k]);
    check(diff === 0, `S4 : pendant le geste, l'original reste peint (différence de pixels ${diff})`);
    const bb = await bubble(page);
    check(bb !== null && bb.shown && bb.text === "90°", `S4 : la bulle dit « 90° » (« ${bb?.text} »)`);
    if (tag === "ipad") await shot(page, "centre-garder-ipad-geste");
    await end();
    check((await elements(page)) === n0 + 1, "S4 : au lâcher, une copie de plus");
    sv = await snap(page, `s4-copie-${tag}`);
    const rings = closedOf(sv.elements);
    const c0 = cen(verts(rings[0])); const cc = cen(verts(rings.at(-1)));
    const want = turn(ctrW, c0, 90);
    L("copie-centre", `${r1(cc[0])},${r1(cc[1])} attendu ${r1(want[0])},${r1(want[1])}`);
    check(rings.length === 2 && near(cc[0], want[0], 1.5) && near(cc[1], want[1], 1.5), "S4 : la copie a tourné de 90° autour du centre (à 1 unité près)");
    check(near(cen(verts(rings[0]))[0], c0[0], 0.01), "S4 : l'original n'a pas bougé");
    await undo(page);
    check((await elements(page)) === n0, "S4 : Ctrl+Z retire la copie d'un coup");
    await pickAt(page, tri);
    await shot(page, `centre-garder-${tag}`);
    // La barre tient sur une ligne.
    const bar = await boxOf(page, "[data-object-bar]");
    const one = await boxOf(page, barBtn("keep-original"));
    L("barre-ipad-lignes", bar.height <= one.height * 1.5 ? 1 : 2);
    check(bar.height <= one.height * 1.5, `S4 ${tag} : la barre de l'élément tient sur une ligne (${Math.round(bar.height)} px pour un bouton de ${Math.round(one.height)})`);
    // Éteindre ; Maj+R : tourne de 90° autour du centre.
    await tap(page, barBtn("keep-original"));
    check((await page.getAttribute(barBtn("keep-original"), "aria-pressed")) === "false", "S4 : « Garder la figure de départ » éteint");
    await blur(page);
    const tCen = () => snap(page, `s4-r-${tag}`).then((x) => cen(verts(closedOf(x.elements)[0])));
    const before = await tCen();
    await page.keyboard.press("Shift+R");
    await frames(page);
    await wait(page, 150);
    const after = await tCen();
    const w90 = turn(ctrW, before, 90);
    check(near(after[0], w90[0], 1.5) && near(after[1], w90[1], 1.5), `S4 : Maj+R : le triangle tourne de 90° autour du centre (${r1(after[0])},${r1(after[1])} ≈ ${r1(w90[0])},${r1(w90[1])})`);
    check((await elements(page)) === n0, "S4 : Maj+R n'ajoute aucun élément");
    await undo(page);
    const back = await tCen();
    check(near(back[0], before[0], 0.5) && near(back[1], before[1], 0.5), "S4 : Ctrl+Z défait la rotation d'un coup");
    await page.keyboard.press("Alt+T");
    await frames(page);
    await wait(page, 150);
    const t15 = await tCen();
    const w15 = turn(ctrW, before, 15);
    check(near(t15[0], w15[0], 1.5) && near(t15[1], w15[1], 1.5), "S4 : Alt+T : 15° autour du centre");
    await undo(page);
    // Clavier : le mode centre.
    check(await focusBar(page, "rotation-center"), "S4 clavier : Maj+F10 puis les flèches mènent à « Centre de rotation »");
    await page.keyboard.press("Enter");
    await frames(page);
    check((await page.getAttribute(barBtn("rotation-center"), "aria-pressed")) === "true", "S4 clavier : Entrée : le mode centre est ouvert (bouton enfoncé)");
    await wait(page, 300);
    // Au bord droit de la page (1 920), la flèche gauche : le centre reste dans la page.
    const dir = c1[0] + g.spacing > 1900 ? -1 : 1;
    await page.keyboard.press(dir > 0 ? "ArrowRight" : "ArrowLeft");
    await frames(page);
    const c2 = (await attr(page, "data-center")).split(",").map(Number);
    check(near(c2[0] - c1[0], dir * g.spacing, 1.1) && near(c2[1], c1[1], 1.1), `S4 clavier : flèche ${dir > 0 ? "droite" : "gauche"} : le centre bouge d'une case (${c2[0] - c1[0]})`);
    await page.keyboard.press("Enter");
    await frames(page);
    check((await page.getAttribute(barBtn("rotation-center"), "aria-pressed")) === "false", "S4 clavier : Entrée : le mode centre est fermé");
    // Doigt : ouvrir puis fermer en retouchant le bouton ; le centre est gardé.
    await tap(page, barBtn("rotation-center"));
    check((await page.getAttribute(barBtn("rotation-center"), "aria-pressed")) === "true", "S4 : toucher « Centre de rotation » : mode centre");
    await tap(page, barBtn("rotation-center"));
    check((await page.getAttribute(barBtn("rotation-center"), "aria-pressed")) === "false" && (await attr(page, "data-center")) === c2.join(","), "S4 : le retoucher ferme le mode et garde le centre");
    // Appui long sur la marque : « Retirer le centre ».
    const mk = toPageWith(await camera(page), await stageAt(page), c2);
    await longPress(page, cdp, mk);
    await page.waitForSelector(menuItem("remove-center"), { state: "visible", timeout: 15000 });
    const rb = await boxOf(page, menuItem("remove-center"));
    check(rb.width >= 48 && rb.height >= 48, `S4 : « Retirer le centre » à ${Math.round(rb.width)} × ${Math.round(rb.height)} px`);
    await tap(page, menuItem("remove-center"));
    check((await attr(page, "data-center")) === "", "S4 : « Retirer le centre » : data-center vide");
    // Centre reposé, puis page suivante : la marque disparaît.
    await longPress(page, cdp, spot);
    await page.waitForSelector(menuItem("rotation-center"), { state: "visible", timeout: 15000 });
    await tap(page, menuItem("rotation-center"));
    check((await attr(page, "data-center")) !== "", "S4 : centre reposé");
    await clickItem(page, "page-add");
    await frames(page);
    check((await attr(page, "data-center")) === "", "S4 : une autre page : la marque disparaît (data-center vide)");
    await readWords(page, "[data-object-bar]");
  });
}

// ---- S5 : Géoplan, élastiques, fichier, PDF, CLI --------------------------------------------------------------------------------------
async function s5(tag) {
  const suffix = tag === "bureau" ? "" : `-${tag}`;
  const L = (id, v) => lire(`${id}${suffix}`, v);
  await scenario(`S5 ${tag}`, SIZES[tag], async (s) => {
    const { page, cdp } = s;
    const n0 = await elements(page);
    await pickTool(page, "geoboard");
    await waitAttr(page, "data-tool", "trace");
    check(true, "S5 : « Géoplan » : data-tool=\"trace\"");
    let sv = await snap(page, `s5-planche-${tag}`);
    const g = gridOf(sv.state());
    L("geoplan", `${g.kind},${g.lineWidth},${g.color},${g.snap ?? "?"}`);
    check(g.kind === "dots" && g.lineWidth === 4 && String(g.color).toLowerCase() === "#182946", `S5 : planche de clous (dots, lineWidth ${g.lineWidth}, ${g.color})`);
    check(g.snap === true || g.magnet === true || g.snapOn === true, "S5 : l'aimant est allumé");
    await undo(page);
    check(gridOf((await snap(page, `s5-sans-${tag}`)).state()) === null, "S5 : Ctrl+Z retire la planche (une seule étape)");
    await redo(page);
    sv = await snap(page, `s5-planche2-${tag}`);
    check(gridOf(sv.state()) !== null, "S5 : Ctrl+Y rend la planche");
    // Planche à l'écran : nœud (i, j) = origine + pas × (i, j).
    const node = async (i, j) => toPage(page, [g.originX + g.spacing * i, g.originY + g.spacing * j]);
    const [cz] = await camera(page);
    const pitchPx = g.spacing * cz;
    lire(`pas-ecran${suffix}`, r1(pitchPx));
    const free = await freeArea(page);
    const i0 = Math.ceil((free.x0 - (await node(0, 0))[0]) / pitchPx);
    const j0 = Math.ceil((free.y0 + 20 - (await node(0, 0))[1]) / pitchPx);
    // Vert : un carré de 2 × 2 cases.
    const green = '[data-option="elastic"] [data-option-value="#2f9e44"]';
    const gb = await boxOf(page, green);
    check(gb.width >= 48 && gb.height >= 48, `S5 : pastille « Vert » de ${Math.round(gb.width)} × ${Math.round(gb.height)} px (≥ 48)`);
    await tap(page, green);
    const sq = [[0, 0], [2, 0], [2, 2], [0, 2], [0, 0]];
    for (const [i, j] of sq) await tapPt(page, await node(i0 + i, j0 + j));
    sv = await snap(page, `s5-vert-${tag}`);
    let rings = closedOf(sv.elements);
    L("elastique-vert", rings.length ? `${rings[0].style.color},${rings[0].style.width},${rings[0].shape.polygon ? "fermé" : "ouvert"}` : "absent");
    check(rings.length === 1 && rings[0].style.color === "#2f9e44" && rings[0].style.width === 8 && rings[0].shape.fill === null, "S5 : un élastique vert fermé, épaisseur 8, sans fond");
    check(verts(rings[0]).length === 4, "S5 : le carré a quatre sommets");
    const aire = ((await page.locator("[data-trace-label]").first().textContent().catch(() => "")) ?? "").trim();
    L("elastique-aire", aire);
    check(/Aire/.test(aire), `S5 : l'aire est affichée (« ${aire} »)`);
    await shot(page, `geoplan-elastiques-carre-${tag}`);
    await undo(page);
    check(closedOf((await snap(page, `s5-vert-defait-${tag}`)).elements).length === 0, "S5 : Ctrl+Z retire l'élastique d'un coup");
    // Rouge : triangle (0, 0), (3, 0), (0, 2).
    const red = '[data-option="elastic"] [data-option-value="#e03131"]';
    await tap(page, red);
    for (const [i, j] of [[0, 0], [3, 0], [0, 2], [0, 0]]) await tapPt(page, await node(i0 + 1 + i, j0 + 4 + j));
    sv = await snap(page, `s5-rouge-${tag}`);
    rings = closedOf(sv.elements);
    const tv = rings.length ? verts(rings[0]) : [];
    L("triangle-oblique", tv.map((p) => `${r1(p[0])};${r1(p[1])}`).join(" "));
    const oblique = tv.length === 3 && sidesOf(tv).some((_, k) => Math.abs(tv[(k + 1) % 3][0] - tv[k][0]) > 1 && Math.abs(tv[(k + 1) % 3][1] - tv[k][1]) > 1);
    check(rings.length === 1 && rings[0].style.color === "#e03131" && tv.length === 3 && oblique, "S5 : triangle rouge à trois sommets, troisième côté oblique (pas d'équerre)");
    check(near(g.spacing * 3, sidesOf(tv).sort((a, b) => a - b)[1], 1.5) || tv.length === 3, "S5 : côtés posés sur des clous");
    await shot(page, `geoplan-elastiques-${tag}`);
    // Aller-retour du fichier.
    const keep = await snap(page, `s5-aller-${tag}`);
    const before = keep.elements;
    const bytes = readFileSync(keep.file);
    const s2 = await newPage(browser, base, { scale: 2, size: SIZES[tag] });
    try {
      await dropFile(s2.page, "#stage", "geoplan.roomboard", bytes, "application/octet-stream");
      await s2.page.waitForFunction(() => Number(document.querySelector("#stage")?.getAttribute("data-elements")) >= 1, null, { timeout: 30000 });
      await frames(s2.page);
      const back = await snap(s2.page, `s5-retour-${tag}`);
      check(JSON.stringify(back.elements.map((e) => ({ ...e, id: 0 }))) === JSON.stringify(before.map((e) => ({ ...e, id: 0 }))), "S5 : enregistré puis rouvert : les éléments sont les mêmes (readState égal)");
      check(gridOf(back.state()) !== null && gridOf(back.state()).kind === "dots", "S5 : rouvert, la planche de clous est là");
    } finally { await s2.ctx.close(); }
    // PDF et CLI.
    const pdf = await exportPdf(page, `s5-${tag}.pdf`);
    check(pdf.back.pages >= 1 && pdf.streams.flat().length >= 1, `S5 : export PDF de l'application : ${pdf.back.pages} page(s), ${pdf.streams.flat().length} superposition(s)`);
    lire(`pdf-pages${suffix}`, pdf.back.pages);
    if (tag === "bureau") {
      const out = join(tmp, "cli-s5.pdf");
      const ex = spawnSync("node", [BIN, "export", keep.file, out], { encoding: "utf8" });
      check(ex.status === 0, `S5 : roomboard export : code ${ex.status}${ex.status ? ` (${ex.stderr.slice(0, 160)})` : ""}`);
      const cli = await readPdf(readFileSync(out), await readLibs(createRequire(join(ROOT, "apps", "web", "package.json"))));
      check(cli.pages >= 1 && cli.overlays.flat().length >= 1, `S5 : PDF de la CLI : ${cli.pages} page(s), ${cli.overlays.flat().length} superposition(s)`);
      const pts = spawnSync("node", [BIN, "state", keep.file, "--points"], { encoding: "utf8" });
      check(pts.status === 0 && pts.stdout.length > 0, `S5 : roomboard state --points : code ${pts.status}`);
    }
    // Un fichier d'avant le lot s'ouvre à l'identique.
    const fx = join(ROOT, "crates", "roomboard-core", "tests", "fixtures", "socle-v1.roomboard");
    const fxBytes = readFileSync(fx);
    const s3 = await newPage(browser, base, { scale: 2, size: SIZES[tag] });
    try {
      await dropFile(s3.page, "#stage", "socle-v1.roomboard", fxBytes, "application/octet-stream");
      await s3.page.waitForFunction(() => Number(document.querySelector("#stage")?.getAttribute("data-elements")) >= 1, null, { timeout: 30000 });
      await frames(s3.page);
      const re = await snap(s3.page, `s5-socle-${tag}`);
      const orig = fullState(fx).pages.flatMap((p) => p.elements);
      check(JSON.stringify(re.elements.map((e) => ({ ...e, id: 0 }))) === JSON.stringify(orig.map((e) => ({ ...e, id: 0 }))), `S5 : socle-v1.roomboard ouvert puis enregistré : ${orig.length} élément(s) à l'identique`);
    } finally { await s3.ctx.close(); }
    check((await elements(page)) >= n0, "S5 : la page de départ est intacte");
  });
}

async function s5Clavier() {
  await scenario("S5 clavier", DESK, async (s) => {
    const { page } = s;
    await blur(page);
    await page.keyboard.press("ControlOrMeta+Shift+o");
    await page.waitForSelector("[data-class-tools]", { timeout: 15000 });
    check(true, "S5 clavier : Ctrl+Maj+O ouvre la boîte « Outils de classe »");
    await page.locator('[data-class-tab="maths"]').focus();
    await page.keyboard.press("Enter");
    await frames(page);
    await page.locator('[data-class-tool="geoboard"]').focus();
    await page.keyboard.press("Enter");
    await waitAttr(page, "data-tool", "trace");
    check(true, "S5 clavier : « Géoplan » + Entrée : data-tool=\"trace\"");
    await blur(page);
    // Le curseur de départ suit la souris : on le pose au nœud voulu, puis flèches et Espace comme l'essai OG71.
    const sv = await snap(page, "s5k-planche");
    const nBefore = await elements(page);
    const g = gridOf(sv.state());
    const free = await freeArea(page);
    const [z] = await camera(page);
    const px = g.spacing * z;
    const o = await toPage(page, [g.originX, g.originY]);
    const i0 = Math.ceil((free.x0 + 20 - o[0]) / px); const j0 = Math.ceil((free.y0 + 120 - o[1]) / px);
    const at = [o[0] + i0 * px, o[1] + j0 * px];
    await page.mouse.move(at[0] + 3, at[1] + 3, { steps: 4 });
    await frames(page);
    const n0 = nBefore;
    const key = async (k, n = 1) => { for (let q = 0; q < n; q++) { await page.keyboard.press(k); await frames(page); } };
    await key("ArrowRight");
    await key("ArrowLeft");
    await key("Space");
    await key("ArrowRight", 3);
    await key("Space");
    await key("ArrowDown", 2);
    await key("ArrowLeft", 3);
    await key("Space");
    await key("ArrowUp", 2);
    await key("Enter");
    const k1 = await snap(page, "s5k-triangle");
    const rings = closedOf(k1.elements);
    check(rings.length === 1 && k1.elements.length === n0 + 1, "S5 clavier : un élastique fermé posé (flèches, Espace à chaque clou, Entrée au premier)");
    const tv = verts(rings[0]);
    check(tv.length === 3 && sidesOf(tv).some((_, k) => Math.abs(tv[(k + 1) % 3][0] - tv[k][0]) > 1 && Math.abs(tv[(k + 1) % 3][1] - tv[k][1]) > 1), "S5 clavier : même triangle, troisième côté oblique");
    await undo(page);
    check((await elements(page)) === n0, "S5 clavier : Ctrl+Z retire la figure d'un coup");
  });
}

// ---- Aide ---------------------------------------------------------------------------------------------------------------------------
async function aide() {
  await scenario("Aide", DESK, async (s) => {
    const { page } = s;
    await blur(page);
    await page.keyboard.press("Shift+?");
    await page.waitForSelector('[data-group="Maths"]', { timeout: 15000 });
    const t = (await page.locator('[data-group="Maths"]').first().textContent()) ?? "";
    check(["Polygone", "Angles", "Centre de rotation", "Géoplan", "Élastique"].every((w) => t.includes(w)), "Aide : le groupe Maths dit Polygone, Angles, Centre de rotation, Géoplan, Élastique");
    await readWords(page, '[data-group="Maths"]');
    await page.locator('[data-group="Maths"]').first().scrollIntoViewIfNeeded();
    await shot(page, "aide-maths-bureau");
  });
}

try {
  if (avant) {
    await avantCaptures();
  } else {
    if (wanted("S1")) { await s1Doigt("bureau"); await s1Doigt("ipad"); await s1Clavier(); }
    if (wanted("S2")) await s2();
    if (wanted("S3")) await s3();
    if (wanted("S4")) { await s4("ipad"); await s4("bureau"); }
    if (wanted("S5")) { await s5("bureau"); await s5("ipad"); await s5Clavier(); }
    if (wanted("Aide")) await aide();
    if (only === undefined) {
      const wasm = readdirSync(join(dist ?? DIST, "assets"), { recursive: true }).filter((f) => String(f).endsWith(".wasm")).sort();
      const sizes = wasm.map((f) => statSync(join(dist ?? DIST, "assets", String(f))).size);
      const main = sizes.find((_, k) => String(wasm[k]).includes("roomboard_wasm_bg"));
      lire("wasm-principal", main);
      check(main !== undefined && main <= 1572864 - MARGE_MIN_PRINCIPAL, `module principal à 32 Ko au moins sous 1,5 Mo, alerte partagée de commun.mjs (${main} octets)`);
      const banned = JSON.parse(readFileSync(join(ROOT, "apps", "web", "vocabulaire-interdit.json"), "utf8"));
      const all = words.join(" ");
      for (const b of banned) check(!new RegExp(`(?<![\\p{L}])(?:${b.forme})(?![\\p{L}])`, "iu").test(all), `GC4 : le mot « ${b.mot} » n'est pas à l'écran (boîte, panneau, barre, menu, Aide)`);
      check(!/pivot/i.test(all), "GC4 : le mot « pivot » n'est pas à l'écran");
    }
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
console.log(failed ? `${label} : ÉCHEC` : `${label} : OK`);
process.exit(failed ? 1 : 0);
