#!/usr/bin/env node
// OH49 : solides (cadrage docs/plans/oh49-espace-cadrage.md, S1 à S5 ; plan docs/plans/oh49-espace-PLAN.md, T5).
// Application construite servie en local, Chromium sans tête (SwiftShader), `deviceScaleFactor` 2 ; au doigt (CDP touch,
// pointeur « touch ») d'abord, au clavier ensuite. Lu dans le DOM (`#stage[data-*]`, panneau « Solide ») et dans le fichier
// enregistré (`roomboard state`). Les gestes sur un solide (S2 : un doigt tourne, deux doigts agrandissent, « Déplacer » ;
// S3 : flèches, + et −, 0) dépendent de T4 : ils tournent par défaut, `--sans-t4` les saute.
// Usage : node scripts/essais/solides-navigateur.mjs [--dist <build>] [--captures <dossier>] [--sans-t4] [--seulement S1,S4]
// M14 : parties P1 à P4 (Patron : doigt, réglette, clavier, page à imprimer) ; `--seulement P1,P2,P3,P4` finit par « PATRON : OK ».
// OT89 : partie O1 (matière et ombre des dés, boîte inchangée, fichier d'avant `fixtures/solide-avant-ot89.roomboard`).
// Code de sortie : 0 réussi (ligne « Solides : OK »), 1 échec, 2 outil absent.
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Echec, clickItem, dropFile, frames, item, loadPlaywright, serve, zipEntries } from "./commun.mjs";
import { BIN, newPage, pixelAt, saved, tapAt, touchDrag } from "./gestes.mjs";

const argv = process.argv.slice(2);
const flag = (name) => { const i = argv.indexOf(name); return i < 0 ? undefined : argv[i + 1]; };
const dist = flag("--dist");
const captures = flag("--captures");
const t4 = !argv.includes("--sans-t4");
const only = flag("--seulement")?.split(",");
const wanted = (n) => only === undefined || only.includes(n);
const LAZY = /\/assets\/three-[^/]*\.js/;
const DESK = { width: 1280, height: 800 };
const IPAD = { width: 820, height: 1180 };
const KINDS = ["cube", "cuboid", "prism", "pyramid", "cylinder", "cone", "sphere"];
const COUNTS = { cube: "6 faces · 12 arêtes · 8 sommets", pyramid: "5 faces · 8 arêtes · 5 sommets", prism: "5 faces · 9 arêtes · 6 sommets" };
const DEG15 = Math.PI / 12;

const pw = await loadPlaywright();
if (!pw) { console.error("Playwright absent (cache npx)"); process.exit(2); }
if (captures) mkdirSync(captures, { recursive: true });
const tmp = mkdtempSync(join(tmpdir(), "solides-"));
const server = await serve(dist ? { dist } : {});
const base = `http://127.0.0.1:${server.address().port}`;
const browser = await pw.chromium.launch({ args: ["--no-sandbox", "--enable-unsafe-swiftshader", "--use-angle=swiftshader", "--disable-lcd-text", "--force-color-profile=srgb"] });
const check = (cond, msg) => { if (!cond) throw new Echec(`échec — ${msg}`); console.log(`ok — ${msg}`); };
const near = (a, b, tol) => Math.abs(a - b) <= tol;
let counter = 0;

/** Page neuve à 2x, avec la liste de ses requêtes. */
async function fresh(size, init) {
  const s = await newPage(browser, base, { scale: 2, size, init });
  const requests = [];
  s.page.on("request", (r) => requests.push(r.url()));
  return { ...s, requests };
}
const threeSeen = (s) => s.requests.some((u) => LAZY.test(u));
const wait = (page, ms) => page.waitForTimeout(ms);
const tap = async (page, sel) => {
  const loc = page.locator(sel).first();
  await loc.waitFor({ state: "visible", timeout: 15000 });
  await loc.scrollIntoViewIfNeeded();
  const b = await loc.boundingBox();
  await tapAt(page, b.x + b.width / 2, b.y + b.height / 2);
  await wait(page, 250);
};
const key = async (page, k) => { await page.evaluate(() => document.activeElement instanceof HTMLElement && document.activeElement.blur()); await page.keyboard.press(k); await frames(page); await wait(page, 200); };
const undo = (page) => key(page, "ControlOrMeta+z");
/** Après Ctrl+Z la sélection est vidée (comportement du moteur, vu à la sonde) : on rechoisit le solide en le touchant. */
async function reselect(page, at) {
  await tapAt(page, at[0], at[1]);
  await page.waitForSelector("[data-solid-bar]", { timeout: 20000 });
  await wait(page, 300);
}
const elements = async (page) => Number(await page.getAttribute("#stage", "data-elements"));
const untilElements = async (page, n, msg) => {
  const end = Date.now() + 30000;
  while ((await elements(page)) !== n) { if (Date.now() > end) throw new Echec(`échec — ${msg} (data-elements ${await elements(page)}, attendu ${n})`); await frames(page); }
  console.log(`ok — ${msg}`);
};

// --- Boîte « Outils de classe » : onglet Maths, outil Solides, vignettes ------------------------------------------------------
async function openBox(page) {
  if ((await page.locator("[data-class-tools]").count()) === 0) await tap(page, item("class-tools"));
  await page.waitForSelector("[data-class-tools]", { timeout: 15000 });
  await tap(page, '[data-class-tab="maths"]');
  await frames(page);
}
async function chooseKind(page, kind) {
  await openBox(page);
  await tap(page, '[data-class-tool="solids"]');
  await page.waitForSelector(`[data-solid-kind="${kind}"]`, { timeout: 15000 });
  await tap(page, `[data-solid-kind="${kind}"]`);
  check((await page.locator(`[data-solid-kind="${kind}"]`).first().getAttribute("aria-pressed")) === "true", `vignette ${kind} choisie`);
}
/** Choisit la sorte puis touche la page en `at` : un solide posé et choisi. */
async function pose(page, kind, at) {
  const n = await elements(page);
  await chooseKind(page, kind);
  await tapAt(page, at[0], at[1]);
  await untilElements(page, n + 1, `${kind} posé au toucher (${n + 1} élément${n ? "s" : ""})`);
  await page.waitForSelector("[data-solid-bar]", { timeout: 20000 });
  await wait(page, 500);
  await frames(page);
}
const pressedOf = async (page, id) => (await page.locator(`[data-solid="${id}"]`).first().getAttribute("aria-pressed")) === "true";
/** L'écriture du réglage est asynchrone (le solide est refait, son image reprise) : on attend l'état, 15 s au plus. */
async function untilPressed(page, id, value, msg) {
  const end = Date.now() + 15000;
  while ((await pressedOf(page, id)) !== value) { if (Date.now() > end) throw new Echec(`échec — ${msg} (délai)`); await wait(page, 150); }
  console.log(`ok — ${msg}`);
}
const countText = async (page) => ((await page.locator('[data-solid="count"]').count()) === 0 ? null : (await page.locator('[data-solid="count"]').first().textContent()).trim());
const model3dOf = (els) => els.filter((e) => e.kind === "model3d").map((e) => e.model3d);
const snap = (page, name) => saved(page, tmp, `${name}-${counter++}.roomboard`);
const lastModel = async (page, name) => { const m = model3dOf((await snap(page, name)).elements); return m[m.length - 1]; };
const shot = async (page, name, suffix) => {
  if (!captures) return;
  // Ni infobulle ni anneau de focus parasite : pointeur loin des boutons, focus rendu à la page.
  await page.evaluate(() => document.activeElement instanceof HTMLElement && document.activeElement.blur());
  await page.mouse.move(5, 5);
  await wait(page, 400);
  await frames(page);
  const f = join(captures, `${name}-${suffix}.png`);
  await page.screenshot({ path: f, animations: "disabled", caret: "hide" });
  console.log(`capture : ${f}`);
};
/** Cibles tactiles du panneau « Solide » : au moins 48 px de haut (lu, jamais supposé). */
async function targets(page) {
  for (const id of ["hidden", "colored", "front"]) {
    const b = await page.locator(`[data-solid="${id}"]`).first().boundingBox();
    check(b.height >= 48 - 0.5 && b.width >= 48, `cible « ${id} » ${Math.round(b.width)} × ${Math.round(b.height)} px (>= 48)`);
  }
}

// --- S1 : doigt, pose, comptage, annulation ---------------------------------------------------------------------------------------
async function s1() {
  const s = await fresh(DESK);
  const { page } = s;
  check(!threeSeen(s), "S1 : aucun morceau three- au départ");
  await openBox(page);
  await tap(page, '[data-class-tool="solids"]');
  check((await page.locator("[data-solid-kind]").count()) === 7, "S1 : sept vignettes");
  const names = await page.$$eval("[data-solid-kind]", (els) => els.map((e) => e.getAttribute("aria-label")));
  check(names.join(",") === "Cube,Pavé,Prisme,Pyramide,Cylindre,Cône,Sphère", `S1 : noms lus à l'écran (${names.join(", ")})`);
  const tb = await page.locator("[data-solid-kind]").first().boundingBox();
  console.log(`lu — vignette ${tb.width.toFixed(1)} × ${tb.height.toFixed(1)} px`);
  check(tb.width >= 47 && tb.height >= 47, `S1 : vignette tactile de ${tb.width.toFixed(1)} × ${tb.height.toFixed(1)} px (>= 47)`);
  await tapAt(page, 700, 400); // vignette Cube choisie par défaut
  await untilElements(page, 1, "S1 : un toucher pose un solide");
  await page.waitForSelector("[data-solid-bar]", { timeout: 20000 });
  check((await countText(page)) === COUNTS.cube, `S1 : « ${await countText(page)} »`);
  check(threeSeen(s), "S1 : three chargé à la première pose seulement");
  const m = await lastModel(page, "s1");
  check(m !== undefined && m.format === "glb", "S1 : un objet model3d enregistré");
  await undo(page);
  await untilElements(page, 0, "S1 : Ctrl+Z retire le solide (une étape)");
  await s.ctx.close();
}

// --- S4 : trois boutons, une étape chacun, cylindre et sphère sans chiffres -----------------------------------------------------
async function s4() {
  const s = await fresh(DESK);
  const { page } = s;
  const AT = [700, 420];
  await pose(page, "cube", AT);
  await targets(page);
  const base0 = await lastModel(page, "s4a");
  for (const [id, label] of [["hidden", "Arêtes cachées"], ["colored", "Couleur des faces"]]) {
    const before = await pressedOf(page, id);
    await tap(page, `[data-solid="${id}"]`);
    await untilPressed(page, id, !before, `S4 : « ${label} » bascule au doigt`);
    await undo(page);
    await reselect(page, AT);
    await untilPressed(page, id, before, `S4 : « ${label} » : Ctrl+Z, une étape, rend l'état`);
    await tap(page, `[data-solid="${id}"]`);
    await untilPressed(page, id, !before, `S4 : « ${label} » rebascule`);
    await tap(page, `[data-solid="${id}"]`);
    await untilPressed(page, id, before, `S4 : « ${label} » : deux appuis rendent l'état`);
  }
  // Au clavier : focus puis Entrée.
  await page.locator('[data-solid="colored"]').first().focus();
  await page.keyboard.press("Enter"); await frames(page);
  await untilPressed(page, "colored", true, "S4 : « Couleur des faces » au clavier (focus, Entrée)");
  await wait(page, 800);
  check((await page.evaluate(() => document.activeElement?.getAttribute("data-solid") ?? null)) === "colored", "S4 : le focus reste sur « Couleur des faces » après le redessin");
  await undo(page);
  await reselect(page, AT);
  // « Revenir de face » : le fichier garde la vue de face, Ctrl+Z rend la vue de départ.
  await tap(page, '[data-solid="front"]');
  let front;
  for (let k = 0; k < 30; k++) { await wait(page, 300); front = await lastModel(page, "s4b"); if (near(front.yaw, 0, 1e-6)) break; }
  check(near(front.yaw, 0, 1e-6) && near(front.pitch, 0, 1e-6), `S4 : « Revenir de face » yaw ${front.yaw} pitch ${front.pitch}`);
  await undo(page);
  await reselect(page, AT);
  const back = await lastModel(page, "s4c");
  check(near(back.yaw, base0.yaw, 1e-6) && near(back.pitch, base0.pitch, 1e-6), "S4 : Ctrl+Z rend la vue de départ (une étape)");
  for (const kind of ["cylinder", "sphere"]) {
    await pose(page, kind, [kind === "cylinder" ? 560 : 900, 600]);
    check((await countText(page)) === null, `S4 : ${kind} : aucune ligne chiffrée`);
  }
  await s.ctx.close();
}

// --- S5 : sept solides, fichier, PDF, rouvrir ---------------------------------------------------------------------------------
async function s5() {
  const a = await fresh(DESK);
  const { page } = a;
  const spots = [[520, 330], [830, 330], [1140, 330], [520, 620], [830, 620], [1140, 620], [680, 480]];
  const order = ["cube", "cuboid", "prism", "pyramid", "cylinder", "cone", "sphere"];
  for (let k = 0; k < order.length; k++) {
    await pose(page, order[k], spots[k]);
    if (k === 0) { // le cube : arêtes visibles, faces en couleur (réglages à retrouver)
      await tap(page, '[data-solid="hidden"]');
      await tap(page, '[data-solid="colored"]');
    }
    if (k < order.length - 1) await page.keyboard.press("Escape");
  }
  const first = await snap(page, "s5");
  const mods = model3dOf(first.elements);
  check(mods.length === 7, `S5 : sept solides enregistrés (${mods.length})`);
  // Export PDF.
  const dl = page.waitForEvent("download");
  await clickItem(page, "export-pdf");
  const pdf = join(tmp, "solides.pdf");
  await (await dl).saveAs(pdf);
  const bytes = readFileSync(pdf);
  const images = (bytes.toString("latin1").match(/\/Subtype\s*\/Image/g) ?? []).length;
  check(bytes.subarray(0, 4).toString() === "%PDF" && bytes.length > 20000, `S5 : PDF non vide (${bytes.length} octets)`);
  check(images >= 1, `S5 : le PDF contient ${images} image(s)`);
  // Rouvrir dans une page neuve : three absent tant qu'on ne tourne pas.
  const b = await fresh(DESK);
  await dropFile(b.page, "#stage", "solides.roomboard", readFileSync(first.file), "application/x-roomboard");
  await untilElements(b.page, 7, "S5 : fichier rouvert, 7 éléments");
  await tap(b.page, item("select"));
  await tapAt(b.page, 520, 330);
  await b.page.waitForSelector("[data-solid-bar]", { timeout: 20000 });
  check((await pressedOf(b.page, "hidden")) === false && (await pressedOf(b.page, "colored")) === true, "S5 : mêmes réglages au panneau (arêtes visibles, faces en couleur)");
  check((await countText(b.page)) === COUNTS.cube, "S5 : le cube rouvert garde son comptage");
  const again = model3dOf((await snap(b.page, "s5b")).elements);
  check(JSON.stringify(again.map((m) => [m.yaw, m.pitch, m.asset])) === JSON.stringify(mods.map((m) => [m.yaw, m.pitch, m.asset])), "S5 : même orientation et mêmes solides après rouvrir et enregistrer");
  check(!threeSeen(b), "S5 : rouvert et choisi sans charger three (avant la première rotation)");
  await a.ctx.close();
  await b.ctx.close();
}

// --- Clavier : Entrée pose au centre (S3, sans T4) -----------------------------------------------------------------------------
async function s3clavier() {
  const s = await fresh(DESK);
  const { page } = s;
  await page.locator(item("class-tools")).first().focus();
  await page.keyboard.press("Enter"); await frames(page);
  await page.waitForSelector("[data-class-tools]");
  await page.locator('[data-class-tab="maths"]').first().focus();
  await page.keyboard.press("Enter"); await frames(page);
  await page.locator('[data-class-tool="solids"]').first().focus();
  await page.keyboard.press("Enter"); await frames(page);
  await page.waitForSelector('[data-solid-kind="pyramid"]');
  await page.locator('[data-solid-kind="pyramid"]').first().focus();
  await page.keyboard.press("Enter"); await frames(page);
  check((await page.locator('[data-solid-kind="pyramid"]').first().getAttribute("aria-pressed")) === "true", "S3 : Pyramide choisie au clavier");
  await key(page, "Enter");
  await untilElements(page, 1, "S3 : Entrée pose au centre");
  await page.waitForSelector("[data-solid-bar]", { timeout: 20000 });
  check((await countText(page)) === COUNTS.pyramid, `S3 : « ${await countText(page)} »`);
  await s.ctx.close();
}

// --- S2 et S3 avec T4 : gestes et clavier sur le solide (à lancer avec --t4) ---------------------------------------------------
async function centerOf(page) {
  const [x0, y0, x1, y1] = (await page.getAttribute("#stage", "data-bounds")).split(",").map(Number);
  const [z, tx, ty] = (await page.getAttribute("#stage", "data-camera")).split(",").map(Number);
  const sb = await page.locator("#stage").boundingBox();
  return { c: [sb.x + ((x0 + x1) / 2) * z + tx, sb.y + ((y0 + y1) / 2) * z + ty], w: (x1 - x0) * z, top: sb.y + y0 * z + ty };
}
async function pinch(page, cdp, [cx, cy], from, to) {
  const P = (d, id, s) => ({ x: Math.round(cx + s * d), y: Math.round(cy), id });
  await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [P(from, 0, -1), P(from, 1, 1)] });
  for (let k = 1; k <= 10; k++) { const d = from + ((to - from) * k) / 10; await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [P(d, 0, -1), P(d, 1, 1)] }); }
  await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  await wait(page, 400); await frames(page);
}
async function s2t4() {
  const s = await fresh(DESK);
  const { page, cdp } = s;
  const AT = [700, 420];
  await pose(page, "cube", AT);
  const m0 = await lastModel(page, "s2a");
  let { c, w } = await centerOf(page);
  await touchDrag(page, cdp, c, [c[0] + 100, c[1]]);
  await wait(page, 600);
  const m1 = await lastModel(page, "s2b");
  check(!near(m1.yaw, m0.yaw, 1e-3), `S2 : un doigt tourne le solide (yaw ${m0.yaw} -> ${m1.yaw})`);
  await undo(page);
  await reselect(page, AT);
  const m2 = await lastModel(page, "s2c");
  check(near(m2.yaw, m0.yaw, 1e-6), "S2 : Ctrl+Z rend la vue (une étape)");
  ({ c, w } = await centerOf(page));
  await pinch(page, cdp, c, 40, 120);
  const w1 = (await centerOf(page)).w;
  check(w1 > w * 1.3, `S2 : deux doigts écartés sur le solide agrandissent la boîte (${Math.round(w)} -> ${Math.round(w1)} px)`);
  await undo(page);
  await reselect(page, AT);
  check(near((await centerOf(page)).w, w, 1), "S2 : Ctrl+Z rend la taille (une étape)");
  const t0 = (await snap(page, "s2d")).elements.find((e) => e.kind === "model3d").transform.join(",");
  // Poignée « Déplacer » dessinée sur la scène : milieu du bord haut, 28 px au-dessus (handles.ts).
  const here = await centerOf(page);
  const hp = [here.c[0], here.top - 28];
  await touchDrag(page, cdp, hp, [hp[0] + 80, hp[1] + 40]);
  const t1 = (await snap(page, "s2e")).elements.find((e) => e.kind === "model3d").transform.join(",");
  check(t0 !== t1, "S2 : la poignée « Déplacer » déplace le solide");
  const z0 = Number((await page.getAttribute("#stage", "data-camera")).split(",")[0]);
  await pinch(page, cdp, [1000, 700], 40, 120);
  check(Number((await page.getAttribute("#stage", "data-camera")).split(",")[0]) > z0, "S2 : deux doigts hors du solide zooment la page");
  await s.ctx.close();
}
async function s3t4() {
  const s = await fresh(DESK);
  const { page } = s;
  await chooseKind(page, "pyramid");
  await key(page, "Enter");
  await untilElements(page, 1, "S3 : pyramide posée au centre");
  await wait(page, 500);
  const m0 = await lastModel(page, "s3a");
  await key(page, "ArrowRight"); await key(page, "ArrowRight");
  const m1 = await lastModel(page, "s3b");
  check(near(m1.yaw - m0.yaw, 2 * DEG15, 0.02), `S3 : → ×2 : yaw +30° (${((m1.yaw - m0.yaw) * 180 / Math.PI).toFixed(1)}°)`);
  await key(page, "ArrowUp");
  const m2 = await lastModel(page, "s3c");
  check(near(m2.pitch - m1.pitch, -DEG15, 0.02), `S3 : ↑ : pitch -15° (${((m2.pitch - m1.pitch) * 180 / Math.PI).toFixed(1)}°)`);
  const w0 = (await centerOf(page)).w;
  await key(page, "+");
  check((await centerOf(page)).w > w0, "S3 : + agrandit");
  await key(page, "0");
  const m3 = await lastModel(page, "s3d");
  check(near(m3.yaw, 0, 1e-6) && near(m3.pitch, 0, 1e-6), "S3 : 0 revient de face");
  const t0 = (await snap(page, "s3e")).elements.find((e) => e.kind === "model3d").transform.join(",");
  await key(page, "Shift+ArrowRight");
  const t1 = (await snap(page, "s3f")).elements.find((e) => e.kind === "model3d").transform.join(",");
  check(t0 !== t1, "S3 : Maj+→ déplace");
  await key(page, "Delete");
  await untilElements(page, 0, "S3 : solide retiré");
  await key(page, "0");
  check((await page.getAttribute("#stage", "data-tool")) === "eraser", "S3 : sans solide, 0 choisit la Gomme");
  await s.ctx.close();
}

// --- Patron (M14) : P1 doigt, P2 réglette, P3 clavier, P4 page à imprimer ------------------------------------------------------
/** Réglage `unfold` du solide enregistré : lu dans le GLB du fichier (`asset.extras.roomboardSolid`), `undefined` s'il est replié. */
function unfoldOf(file) {
  let found;
  for (const [, data] of zipEntries(readFileSync(file))) {
    if (data.length < 20 || data.toString("latin1", 0, 4) !== "glTF") continue;
    const len = data.readUInt32LE(12);
    const spec = JSON.parse(data.toString("utf8", 20, 20 + len))?.asset?.extras?.roomboardSolid;
    if (spec) found = spec.unfold;
  }
  return found;
}
/** Pages du fichier enregistré, avec leurs éléments (`roomboard state`). */
function pagesOf(file) {
  const r = spawnSync("node", [BIN, "run", file, "--ops", "-"], { encoding: "utf8", input: `${JSON.stringify({ op: "state" })}\n` });
  if (r.status !== 0) throw new Echec(`roomboard state : code ${r.status} ${r.stderr}`);
  return r.stdout.split("\n").filter((l) => l !== "").map((l) => JSON.parse(l)).find((l) => l.state).state.pages;
}
const saveNow = async (page, name) => { await page.evaluate(() => document.activeElement instanceof HTMLElement && document.activeElement.blur()); return snap(page, name); };
const RANGE = '[data-solid="unfold-range"]';
const rangeValue = async (page) => Number(await page.locator(RANGE).first().inputValue());
async function untilRange(page, v, msg) {
  const end = Date.now() + 20000;
  while (true) {
    if ((await page.locator(RANGE).count()) > 0 && (await rangeValue(page)) === v) break;
    if (Date.now() > end) throw new Echec(`échec — ${msg} (réglette ${(await page.locator(RANGE).count()) ? await rangeValue(page) : "absente"}, attendu ${v})`);
    await wait(page, 150);
  }
  console.log(`ok — ${msg}`);
}
async function untilLabel(page, id, text, msg) {
  const end = Date.now() + 20000;
  while ((await page.locator(`[data-solid="${id}"]`).first().textContent())?.trim() !== text) { if (Date.now() > end) throw new Echec(`échec — ${msg} (délai)`); await wait(page, 150); }
  console.log(`ok — ${msg}`);
}
const keyKeep = async (page, k) => { await page.keyboard.press(k); await frames(page); await wait(page, 300); };
const atOf = (size) => [Math.round(size.width * 0.62), Math.round(size.height * 0.45)];

async function p1() {
  const s = await fresh(DESK);
  const { page } = s;
  const AT = atOf(DESK);
  await pose(page, "cube", AT);
  check((await page.locator('[data-solid="unfold"]').first().textContent()).trim() === "Déplier", "P1 : le cube posé offre « Déplier »");
  await tap(page, '[data-solid="unfold"]');
  await untilLabel(page, "unfold", "Replier", "P1 : Déplier touché, le bouton lit « Replier »");
  await untilRange(page, 100, "P1 : réglette à 100");
  const a = await saveNow(page, "p1a");
  check(unfoldOf(a.file) === 1, `P1 : fichier enregistré : unfold ${unfoldOf(a.file)}`);
  await undo(page);
  await reselect(page, AT);
  await untilRange(page, 0, "P1 : Ctrl+Z, une étape, rend le cube replié");
  const b = await saveNow(page, "p1b");
  check(unfoldOf(b.file) === undefined, "P1 : Ctrl+Z : `unfold` absent du fichier");
  await s.ctx.close();
}

async function p2(size, suffix) {
  const s = await fresh(size);
  const { page, cdp } = s;
  const AT = atOf(size);
  await pose(page, "cube", AT);
  const bx = await page.locator(RANGE).first().boundingBox();
  check(bx.height >= 48 - 0.5, `P2 : réglette de ${Math.round(bx.height)} px de haut (>= 48)`);
  await touchDrag(page, cdp, [bx.x + 8, bx.y + bx.height / 2], [bx.x + bx.width / 2, bx.y + bx.height / 2]);
  await wait(page, 800);
  let u;
  for (let k = 0; k < 30; k++) { u = unfoldOf((await saveNow(page, "p2a")).file); if (u !== undefined) break; await wait(page, 300); }
  check(u !== undefined && near(u, 0.5, 0.1), `P2 : réglette glissée à la moitié et relâchée : fichier relu unfold ${u}`);
  await untilRange(page, Math.round(u * 100), "P2 : la réglette garde sa valeur après l'écriture");
  await shot(page, "patron-a-moitie", suffix);
  const keep = await saveNow(page, "p2b");
  await undo(page);
  await reselect(page, AT);
  check(unfoldOf((await saveNow(page, "p2c")).file) === undefined, "P2 : Ctrl+Z : une seule étape rend le cube replié");
  const b = await fresh(size);
  await dropFile(b.page, "#stage", "patron.roomboard", readFileSync(keep.file), "application/x-roomboard");
  await untilElements(b.page, 1, "P2 : fichier rouvert, 1 élément");
  await tap(b.page, item("select"));
  await tapAt(b.page, AT[0], AT[1]);
  await b.page.waitForSelector("[data-solid-bar]", { timeout: 20000 });
  await untilRange(b.page, Math.round(u * 100), `P2 : rouvert : réglette à ${Math.round(u * 100)}`);
  await s.ctx.close();
  await b.ctx.close();
}

async function p3() {
  const s = await fresh(DESK);
  const { page } = s;
  const AT = atOf(DESK);
  await pose(page, "cube", AT);
  await page.locator('[data-solid="hidden"]').first().focus(); // « Tab jusqu'au panneau » : le focus est dans le panneau
  await keyKeep(page, "d");
  await untilRange(page, 100, "P3 : D déplie (100)");
  await keyKeep(page, "d");
  await untilRange(page, 0, "P3 : D replie (0)");
  await keyKeep(page, "ArrowRight");
  await untilRange(page, 25, "P3 : → : 25");
  await keyKeep(page, "ArrowRight");
  await untilRange(page, 50, "P3 : → → : 50");
  await keyKeep(page, "ArrowLeft");
  await untilRange(page, 25, "P3 : ← : 25");
  const u = unfoldOf((await saveNow(page, "p3a")).file);
  check(u !== undefined && near(u, 0.25, 1e-6), `P3 : fichier enregistré : unfold ${u}`);
  const before = await lastModel(page, "p3b");
  await key(page, "ArrowRight"); // focus rendu à la page : la flèche tourne le solide
  const after = await lastModel(page, "p3c");
  check(near(Math.abs(after.yaw - before.yaw), DEG15, 0.02), `P3 : hors du panneau, → tourne le solide de ${((after.yaw - before.yaw) * 180 / Math.PI).toFixed(1)}°`);
  await untilRange(page, 25, "P3 : le dépliage est resté à 25");
  await s.ctx.close();
}

async function p4(size, suffix) {
  const AT = atOf(size);
  for (const [tabs, lines] of [[true, 26], [false, 19]]) {
    const s = await fresh(size);
    const { page } = s;
    await pose(page, "cube", AT);
    const n = pagesOf((await saveNow(page, "p4a")).file).length;
    if (!tabs) {
      await tap(page, '[data-solid="tabs"]');
      check((await pressedOf(page, "tabs")) === false, "P4 : Languettes éteintes");
    }
    await tap(page, '[data-solid="net"]');
    let pages;
    for (let k = 0; k < 40; k++) { await wait(page, 300); pages = pagesOf((await saveNow(page, "p4b")).file); if (pages.length > n) break; }
    check(pages.length === n + 1, `P4 : « Patron à imprimer » : une page de plus (${n} → ${pages.length})`);
    const fresher = pages[pages.length - 1];
    check((await page.getAttribute("#stage", "data-page")) === `${pages.length}/${pages.length}`, "P4 : la page courante est la neuve (" + (await page.getAttribute("#stage", "data-page")) + ")");
    const made = fresher.elements.filter((e) => e.kind !== "text");
    check(made.length === lines, `P4 : ${tabs ? "avec" : "sans"} languettes : ${made.length} lignes (attendu ${lines}) ; sortes ${[...new Set(made.map((e) => e.kind))].join(",")}`);
    if (tabs) {
      // Le toast d'avis recouvre le bas de la page : on attend qu'il parte avant la capture.
      for (let k = 0; k < 60 && (await page.locator(".rb-toast").count()) > 0; k++) await wait(page, 500);
      check((await page.locator(".rb-toast").count()) === 0, "P4 : avis parti avant la capture");
      const stage = await page.locator("#stage").boundingBox();
      const cam = (await page.getAttribute("#stage", "data-camera")).split(",").map(Number);
      check(cam[0] > 0 && cam[0] <= 1.5, `P4 : vue ajustée à la page (zoom ${cam[0]})`);
      await shot(page, "patron-a-imprimer", suffix);
      void stage;
    }
    await s.ctx.close();
  }
}

// --- Captures 2x -----------------------------------------------------------------------------------------------------------------
async function shots(size, suffix) {
  const s = await fresh(size);
  const { page, cdp } = s;
  await openBox(page);
  await tap(page, '[data-class-tool="solids"]');
  await openBox(page); // la boîte se referme au choix : rouverte, onglet Maths, vignettes dans le panneau
  await shot(page, "boite-maths-solides", suffix);
  await page.keyboard.press("Escape");
  await frames(page);
  if ((await page.locator("[data-class-tools]").count()) > 0) await tap(page, item("class-tools"));
  await page.waitForSelector('[data-solid-kind="sphere"]', { timeout: 15000 });
  await shot(page, "planche-sept-solides", suffix);
  const cx = Math.round(size.width * 0.62);
  await page.keyboard.press("Escape");
  await pose(page, "cube", [cx, Math.round(size.height * 0.45)]);
  await shot(page, "cube-aretes-cachees", suffix);
  if (t4) {
    const { c } = await centerOf(page);
    await touchDrag(page, cdp, c, [c[0] + 90, c[1] - 40]);
    await wait(page, 600);
    await shot(page, "solide-tourne", suffix);
    // OJ8 : le bouton de lien de « Actions » montre un libellé (jamais une icône seule).
    const link = await page.evaluate(() => {
      const b = document.querySelector('[data-option="actions"] [data-option-value="link"]');
      if (!b) return { present: false, text: "" };
      const label = b.querySelector(".rb-opt-wide-label");
      const r = label?.getBoundingClientRect();
      return { present: true, text: label?.textContent ?? "", visible: r !== undefined && r.width > 0 && r.height > 0 };
    });
    if (argv.includes("--constat")) console.log(`constat (sans échec) : libellé du bouton de lien « ${link.text} »`);
    else check(!link.present || (link.text.length > 0 && link.visible), `OJ8 : bouton de lien d'Actions avec libellé visible (« ${link.text} »)`);
  }
  await s.ctx.close();
}

// --- Vue éclatée (X1) : 820 px, doigt, réglette, flèches, pièce prise et glissée, remise en place, Ctrl+Z, réouverture ----------------
/** Réglages du solide enregistré (`explode`, `pieces`), lus dans le GLB du fichier. */
function specOf(file) {
  let found;
  for (const [, data] of zipEntries(readFileSync(file))) {
    if (data.length < 20 || data.toString("latin1", 0, 4) !== "glTF") continue;
    const len = data.readUInt32LE(12);
    const spec = JSON.parse(data.toString("utf8", 20, 20 + len))?.asset?.extras?.roomboardSolid;
    if (spec) found = spec;
  }
  return found;
}
async function untilSpec(page, pred, msg) {
  const end = Date.now() + 25000;
  let spec;
  while (true) {
    spec = specOf((await saveNow(page, "x")).file);
    if (spec !== undefined && pred(spec)) break;
    if (Date.now() > end) throw new Echec(`échec — ${msg} (délai ; fichier : ${JSON.stringify(spec)})`);
    await wait(page, 300);
  }
  console.log(`ok — ${msg}`);
  return spec;
}
const XRANGE = '[data-solid="explode-range"]';
const xValue = async (page) => Number(await page.locator(XRANGE).first().inputValue());
async function untilX(page, v, msg) {
  const end = Date.now() + 20000;
  while (!((await page.locator(XRANGE).count()) > 0 && Math.abs((await xValue(page)) - v) < 0.5)) {
    if (Date.now() > end) throw new Echec(`échec — ${msg} (délai)`);
    await wait(page, 150);
  }
  console.log(`ok — ${msg}`);
}
async function x1() {
  const s = await fresh(IPAD);
  const { page, cdp } = s;
  const AT = atOf(IPAD);
  await pose(page, "cube", AT);
  await tap(page, '[data-solid="explode"]');
  await untilPressed(page, "explode", true, "X1 : « Vue éclatée » au doigt, la bascule est allumée");
  await untilX(page, 50, "X1 : réglette « Écartement » à 50 %");
  const bx = await page.locator(XRANGE).first().boundingBox();
  check(bx.height >= 48 - 0.5, `X1 : réglette de ${Math.round(bx.height)} px de haut (>= 48)`);
  for (const id of ["explode", "piece-move", "piece-turn", "piece-next", "pieces-reset"]) {
    const b = await page.locator(`[data-solid="${id}"]`).first().boundingBox();
    check(b.height >= 48 - 0.5, `X1 : cible « ${id} » ${Math.round(b.height)} px (>= 48)`);
  }
  await untilSpec(page, (sp) => sp.explode === 0.5, "X1 : fichier enregistré : explode 0,5");
  await shot(page, "vue-eclatee", "ipad");
  // flèches sur la réglette : un pas de 5 %
  await page.locator(XRANGE).first().focus();
  await keyKeep(page, "ArrowRight");
  await untilSpec(page, (sp) => near(sp.explode, 0.55, 1e-6), "X1 : → sur la réglette : explode 0,55 (un pas de 5 %)");
  // une pièce prise au doigt et glissée
  const { c } = await centerOf(page);
  await touchDrag(page, cdp, c, [c[0] + 70, c[1] - 30]);
  const moved = await untilSpec(page, (sp) => (sp.pieces ?? []).length === 1, "X1 : une pièce glissée au doigt : une entrée `pieces`");
  check(moved.pieces[0].move.some((v) => Math.abs(v) > 0.01), `X1 : la pièce ${moved.pieces[0].i} s'est déplacée (${moved.pieces[0].move.map((v) => v.toFixed(2))})`);
  check(near(moved.explode, 0.55, 1e-6), "X1 : l'écartement n'a pas bougé pendant le glissé");
  // le doigt hors de toute pièce fait tourner le solide, pas la pièce
  const view0 = await lastModel(page, "x1v0");
  const { w: boxW } = await centerOf(page);
  const corner = [c[0] + boxW / 2 - 8, c[1] - boxW / 2 + 8];
  await touchDrag(page, cdp, corner, [corner[0] - 70, corner[1] + 10]);
  await wait(page, 600);
  const view1 = await lastModel(page, "x1v1");
  check(!near(view1.yaw, view0.yaw, 1e-3), `X1 : un doigt hors de toute pièce fait tourner le solide (yaw ${view0.yaw.toFixed(3)} -> ${view1.yaw.toFixed(3)})`);
  const still = await untilSpec(page, (sp) => (sp.pieces ?? []).length === 1, "X1 : le solide a tourné, la pièce glissée est restée");
  check(JSON.stringify(still.pieces) === JSON.stringify(moved.pieces), "X1 : aucune pièce n'a bougé pendant la rotation du solide");
  await undo(page);
  await reselect(page, c);
  const view2 = await lastModel(page, "x1v2");
  check(near(view2.yaw, view0.yaw, 1e-6), "X1 : Ctrl+Z rend la vue d'avant la rotation (une étape)");
  await shot(page, "piece-deplacee", "ipad");
  // « Remettre en place », puis Ctrl+Z la rend
  await tap(page, '[data-solid="pieces-reset"]');
  await untilSpec(page, (sp) => sp.pieces === undefined && near(sp.explode, 0.55, 1e-6), "X1 : « Remettre en place » : plus de `pieces`");
  await undo(page);
  await reselect(page, c);
  const back = await untilSpec(page, (sp) => (sp.pieces ?? []).length === 1, "X1 : Ctrl+Z rend la pièce déplacée (une étape)");
  // Tourner une pièce
  await tap(page, '[data-solid="pieces-reset"]');
  await untilSpec(page, (sp) => sp.pieces === undefined, "X1 : remise en place avant « Tourner »");
  await tap(page, '[data-solid="piece-turn"]');
  await touchDrag(page, cdp, c, [c[0] + 60, c[1]]);
  const turned = await untilSpec(page, (sp) => (sp.pieces ?? []).length === 1, "X1 : « Tourner » : la pièce pivote au doigt");
  check(Math.abs(turned.pieces[0].turn[3]) < 0.999 && turned.pieces[0].move.every((v) => Math.abs(v) < 1e-9), "X1 : la pièce a tourné sur elle-même, sans se déplacer");
  // « Pièce suivante » au clavier et flèche
  await tap(page, '[data-solid="piece-move"]');
  await tap(page, '[data-solid="piece-next"]');
  check(/Pièce choisie/.test((await page.locator('[data-solid="piece-name"]').first().textContent()) ?? ""), "X1 : « Pièce suivante » annonce la pièce choisie");
  // dans le panneau : P choisit une pièce et annonce son nom ; Échap la relâche ; P la rechoisit ; la flèche sur la page la déplace ; Ctrl+Z annule
  const nameOf = async () => (await page.locator('[data-solid="piece-name"]').first().textContent()) ?? "";
  await page.locator('[data-solid="front"]').first().focus();
  await keyKeep(page, "Escape");
  check(/Aucune pièce choisie/.test(await nameOf()), "X1 : Échap dans le panneau relâche la pièce choisie");
  await keyKeep(page, "p");
  check(/Pièce choisie : \S/.test(await nameOf()), `X1 : P dans le panneau choisit une pièce et annonce son nom (${await nameOf()})`);
  const beforeKey = specOf((await saveNow(page, "x1pk0")).file);
  await key(page, "ArrowRight"); // focus rendu à la page : la flèche déplace la pièce choisie
  await untilSpec(page, (sp) => JSON.stringify(sp.pieces) !== JSON.stringify(beforeKey.pieces), "X1 : la flèche sur la page déplace la pièce choisie (une entrée de plus)");
  await undo(page);
  await reselect(page, c);
  await untilSpec(page, (sp) => JSON.stringify(sp.pieces) === JSON.stringify(beforeKey.pieces), "X1 : Ctrl+Z annule le déplacement de la pièce par la flèche");
  // enregistrement puis réouverture : même état
  const keep = await saveNow(page, "x1keep");
  const kept = specOf(keep.file);
  const b = await fresh(IPAD);
  await dropFile(b.page, "#stage", "eclate.roomboard", readFileSync(keep.file), "application/x-roomboard");
  await untilElements(b.page, 1, "X1 : fichier rouvert, 1 élément");
  await tap(b.page, item("select"));
  await tapAt(b.page, AT[0], AT[1]);
  await b.page.waitForSelector("[data-solid-bar]", { timeout: 20000 });
  await untilPressed(b.page, "explode", true, "X1 : rouvert, « Vue éclatée » est allumée");
  await untilX(b.page, Math.round(kept.explode * 100), "X1 : rouvert, la réglette rend l'écartement");
  check(JSON.stringify(specOf((await saveNow(b.page, "x1again")).file)) === JSON.stringify(kept), "X1 : rouvert puis réenregistré, le même état (réglages identiques)");
  await b.ctx.close();
  // réglette au doigt jusqu'au bout, puis la bascule éteint
  const rb = await page.locator(XRANGE).first().boundingBox();
  await touchDrag(page, cdp, [rb.x + rb.width / 2, rb.y + rb.height / 2], [rb.x + rb.width - 4, rb.y + rb.height / 2]);
  await untilSpec(page, (sp) => sp.explode >= 0.95, "X1 : réglette glissée à fond : explode ~1");
  await tap(page, '[data-solid="explode"]');
  await untilPressed(page, "explode", false, "X1 : « Vue éclatée » éteinte");
  await untilSpec(page, (sp) => sp.explode === undefined && sp.pieces === undefined, "X1 : éteinte : ni `explode` ni `pieces` dans le fichier");
  await s.ctx.close();
}

// --- Captures de la vue éclatée (OJ8) : `--captures <dossier> --seulement AV` (build de main : bouton absent), `--seulement E1,E2` ---
const FULL = { width: 1280, height: 1000 };
/** Avant : le panneau d'un cube choisi, sans « Vue éclatée » (à lancer avec `--dist` du build de main). */
async function eclateeAvant() {
  const s = await fresh(IPAD);
  await pose(s.page, "cube", atOf(IPAD));
  check((await s.page.locator('[data-solid="explode"]').count()) === 0, "AV : aucun bouton « Vue éclatée » sur main");
  await shot(s.page, "eclatee-avant", "ipad");
  await s.ctx.close();
}
/** Cube éclaté à 50 %, panneau visible (iPad et bureau) ; sur l'iPad, une pièce déplacée puis tournée. */
async function eclateeCube(size, suffix) {
  const s = await fresh(size);
  const { page, cdp } = s;
  await pose(page, "cube", atOf(size));
  await tap(page, '[data-solid="explode"]');
  await untilPressed(page, "explode", true, `E1 : vue éclatée allumée (${suffix})`);
  await untilX(page, 50, `E1 : réglette à 50 % (${suffix})`);
  await untilSpec(page, (sp) => sp.explode === 0.5, `E1 : fichier : explode 0,5 (${suffix})`);
  await tap(page, '[data-solid="piece-next"]');
  await shot(page, "eclatee-cube", suffix);
  if (suffix === "ipad") {
    const { c } = await centerOf(page);
    await touchDrag(page, cdp, c, [c[0] + 80, c[1] - 40]);
    await untilSpec(page, (sp) => (sp.pieces ?? []).length === 1, "E1 : une pièce déplacée");
    await tap(page, '[data-solid="piece-turn"]');
    await touchDrag(page, cdp, [c[0] + 80, c[1] - 40], [c[0] + 140, c[1] - 40]);
    const sp = await untilSpec(page, (x) => (x.pieces ?? []).some((q) => Math.abs(q.turn[3]) < 0.999), "E1 : la même pièce tournée");
    console.log(`lu — pièces : ${JSON.stringify(sp.pieces)}`);
    await shot(page, "eclatee-piece-deplacee", "ipad");
  }
  await s.ctx.close();
}
/** Les sept solides éclatés sur une même page (bureau). */
async function eclateeSept() {
  const s = await fresh(FULL);
  const { page } = s;
  const spots = { cube: [400, 340], cuboid: [650, 340], prism: [890, 340], pyramid: [1110, 340], cylinder: [500, 760], cone: [830, 760], sphere: [1100, 760] };
  for (const kind of KINDS) {
    await pose(page, kind, spots[kind]);
    await tap(page, '[data-solid="explode"]');
    await untilPressed(page, "explode", true, `E2 : ${kind} éclaté`);
    await wait(page, 600);
  }
  await page.keyboard.press("Escape");
  await frames(page);
  await shot(page, "eclatee-sept-solides", "bureau");
  await s.ctx.close();
}

// --- Réalité augmentée (R1, OJ10) : bouton « Voir en réalité augmentée », absent sur Chromium, simulé Safari sur l'iPad ------------
/** Simule Safari : `relList.supports("ar")` vrai pour un `<a>` (les autres jetons gardent la réponse d'origine) ; le clic d'un lien `rel="ar"` est noté dans `window.__ar` sans navigation, le Blob lu tout de suite. */
function simulerSafariAr() {
  const anchorLists = new WeakSet();
  const relGet = Object.getOwnPropertyDescriptor(HTMLAnchorElement.prototype, "relList").get;
  Object.defineProperty(HTMLAnchorElement.prototype, "relList", { configurable: true, get() { const l = relGet.call(this); anchorLists.add(l); return l; } });
  const supports = DOMTokenList.prototype.supports;
  DOMTokenList.prototype.supports = function (token) { return token === "ar" && anchorLists.has(this) ? true : supports.call(this, token); };
  window.__ar = [];
  window.__arData = [];
  const click = HTMLAnchorElement.prototype.click;
  HTMLAnchorElement.prototype.click = function () {
    if (this.getAttribute("rel") !== "ar") return click.call(this);
    const href = this.href;
    window.__ar.push({ rel: this.getAttribute("rel"), href, download: this.download, enfants: Array.from(this.children).map((c) => c.tagName) });
    window.__arData.push(fetch(href).then((r) => r.arrayBuffer()));
  };
}
const AR = '[data-solid="ar"]';
async function untilAr(page, n, msg) {
  const end = Date.now() + 15000;
  while ((await page.evaluate(() => window.__ar.length)) < n) { if (Date.now() > end) throw new Echec(`échec — ${msg} (délai)`); await wait(page, 150); }
  console.log(`ok — ${msg}`);
}
async function r1() {
  const d = await fresh(DESK);
  await pose(d.page, "cube", atOf(DESK));
  check((await d.page.locator(AR).count()) === 0, "R1 : bureau (Chromium ne gère pas rel=\"ar\") : aucun bouton « Voir en réalité augmentée »");
  await shot(d.page, "realite-augmentee-absente", "bureau");
  await d.ctx.close();

  const s = await fresh(IPAD, simulerSafariAr);
  const { page } = s;
  await pose(page, "cube", atOf(IPAD));
  await tap(page, '[data-solid="colored"]');
  await untilPressed(page, "colored", true, "R1 : « Couleur des faces » allumée");
  await tap(page, '[data-solid="explode"]');
  await untilPressed(page, "explode", true, "R1 : « Vue éclatée » allumée");
  await untilX(page, 50, "R1 : réglette « Écartement » à 50 %");
  check((await page.locator(AR).count()) === 1, "R1 : iPad simulé : le bouton « Voir en réalité augmentée » est là");
  const label = ((await page.locator(AR).first().textContent()) ?? "").trim();
  check(label === "Voir en réalité augmentée", `R1 : libellé exact « ${label} »`);
  const bx = await page.locator(AR).first().boundingBox();
  check(bx.height >= 48 - 0.5, `R1 : bouton de ${bx.height.toFixed(1)} px de haut (>= 48)`);
  // au doigt
  await tap(page, AR);
  await untilAr(page, 1, "R1 : au doigt : un lien rel=ar cliqué");
  const first = await page.evaluate(() => window.__ar[0]);
  check(first.rel === "ar", `R1 : rel = « ${first.rel} »`);
  check(first.href.startsWith("blob:"), `R1 : href est un blob (${first.href.slice(0, 40)})`);
  check(first.download === "solide.usdz", `R1 : download = « ${first.download} »`);
  check(JSON.stringify(first.enfants) === '["IMG"]', `R1 : un seul enfant ${JSON.stringify(first.enfants)}`);
  const usdz = await page.evaluate(async () => {
    const buf = new Uint8Array(await window.__arData[0]);
    const nameLen = buf[26] | (buf[27] << 8);
    return {
      size: buf.length,
      head: Array.from(buf.slice(0, 4)),
      name: new TextDecoder().decode(buf.slice(30, 30 + nameLen)),
      nameLen,
      text: new TextDecoder("latin1").decode(buf),
    };
  });
  check(JSON.stringify(usdz.head) === "[80,75,3,4]", `R1 : octets 0..3 = PK\\x03\\x04 (${usdz.size} octets)`);
  check(usdz.name === "solide.usda" && usdz.nameLen === 11, `R1 : premier fichier du zip « ${usdz.name} » (longueur ${usdz.nameLen} lue à l'octet 26)`);
  check(usdz.text.includes('defaultPrim = "Solide"'), "R1 : la scène contient defaultPrim = \"Solide\"");
  const materials = (usdz.text.match(/def Material/g) ?? []).length;
  check(materials > 1, `R1 : ${materials} « def Material » (couleurs allumées)`);
  // au clavier
  const btn = page.locator(AR).first();
  await btn.focus();
  await page.keyboard.press("Enter");
  await untilAr(page, 2, "R1 : Entrée sur le bouton : un second lien");
  // OJ7-R2 : un appui bref sur Espace active le bouton au relâchement, comme un bouton natif.
  await btn.focus();
  await page.keyboard.press("Space");
  await untilAr(page, 3, "R1 : Espace sur le bouton : un troisième lien");
  check(await page.evaluate(() => window.__ar.length) === 3, "R1 : exactement trois liens après Espace (pas de double activation)");
  const all = await page.evaluate(() => window.__ar);
  check(all.every((a) => a.rel === "ar" && a.download === "solide.usdz" && a.href.startsWith("blob:")), "R1 : les trois liens sont des rel=ar vers un blob solide.usdz");
  await btn.scrollIntoViewIfNeeded();
  await shot(page, "realite-augmentee", "ipad");
  await s.ctx.close();
}
// --- OT89 : l'ombre déborde de la boîte, qui ne change pas ; l'image de la page est celle du geste ------------------------------
/** Boîte du solide en px d'écran, et couleur d'un point donné en parts de la boîte. */
async function framed(page) {
  const { c, w } = await centerOf(page);
  const sb = await page.locator("#stage").boundingBox();
  return { w, at: (fx, fy) => pixelAt(page, c[0] - sb.x + (fx - 0.5) * w, c[1] - sb.y + (fy - 0.5) * w) };
}
const same = (a, b, tol) => a.every((v, i) => Math.abs(v - b[i]) <= tol);
const isWhite = (p) => same(p, [255, 255, 255, 255], 1);
const isViolet = (p) => p[2] > p[0] + 40 && p[0] > p[1] + 10;
const isShadow = (p) => p[0] < 215 && p[0] > 140 && Math.max(...p.slice(0, 3)) - Math.min(...p.slice(0, 3)) < 25;
async function untilPixel(page, f, [x, y], ok, msg) {
  const end = Date.now() + 20000;
  let p;
  while (!ok((p = await f.at(x, y)))) { if (Date.now() > end) throw new Echec(`échec — ${msg} (pixel ${p})`); await wait(page, 200); }
  console.log(`ok — ${msg} (${p.slice(0, 3)})`);
}
/** Dans la boîte (une face), puis hors de la boîte, en bas (l'ombre). */
const FACE = [0.4, 0.55];
const BELOW = [0.72, 1.03];
async function o1() {
  const s = await fresh(DESK);
  const { page, cdp } = s;
  const AT = [700, 420];
  await pose(page, "cube", AT);
  const f = await framed(page);
  await page.keyboard.press("Escape");
  await untilPixel(page, f, FACE, isViolet, "O1 : la face du cube posé est violette");
  await untilPixel(page, f, BELOW, isShadow, "O1 : l'ombre se voit sous la boîte de sélection");
  check(isWhite(await f.at(0.5, -0.06)) && isWhite(await f.at(-0.06, 0.5)), "O1 : rien au-dessus ni à gauche de la boîte");
  // Tourné : l'image du geste (séance ouverte) et celle de la page (séance fermée) sont la même, à la même place.
  await reselect(page, AT);
  await touchDrag(page, cdp, AT, [AT[0] + 60, AT[1] + 20]);
  await wait(page, 1500);
  const spots = [];
  for (let x = 0.15; x < 1.25; x += 0.22) for (let y = 0.26; y < 1.25; y += 0.2) spots.push([x, y]);
  const read = async () => { const out = []; for (const [x, y] of spots) out.push(await f.at(x, y)); return out; };
  // La sélection reste tant que la séance est ouverte : ses traits et poignées sont hors des points lus.
  const live = await read();
  await page.keyboard.press("Escape");
  await wait(page, 1500);
  const rest = await read();
  const off = spots.filter((_, i) => !same(live[i], rest[i], 24));
  check(off.length <= 2, `O1 : image du geste et image de la page identiques sur ${spots.length - off.length} points sur ${spots.length}`);
  check(rest.filter(isViolet).length >= 5, "O1 : les points lus portent bien le cube");
  await s.ctx.close();
  // Fichier d'avant : même boîte, ancienne image (lavande, sans ombre) ; tourné, il prend la nouvelle, même boîte.
  const b = await fresh(DESK);
  await dropFile(b.page, "#stage", "avant.roomboard", readFileSync(new URL("./fixtures/solide-avant-ot89.roomboard", import.meta.url)), "application/x-roomboard");
  await untilElements(b.page, 1, "O1 : fichier d'avant ouvert");
  await tap(b.page, item("select"));
  await tapAt(b.page, AT[0], AT[1]);
  await b.page.waitForSelector("[data-solid-bar]", { timeout: 20000 });
  const g = await framed(b.page);
  check(near(g.w, f.w, 0.5), `O1 : fichier d'avant : même taille (${g.w} px)`);
  await b.page.keyboard.press("Escape");
  await untilPixel(b.page, g, FACE, (p) => Math.min(...p.slice(0, 3)) > 180 && !isWhite(p), "O1 : fichier d'avant : il garde son image");
  check(isWhite(await g.at(...BELOW)), "O1 : fichier d'avant : pas d'ombre");
  await reselect(b.page, AT);
  await touchDrag(b.page, b.cdp, AT, [AT[0] + 12, AT[1]]);
  await wait(b.page, 1500);
  await b.page.keyboard.press("Escape");
  await untilPixel(b.page, g, FACE, isViolet, "O1 : fichier d'avant tourné : il prend la nouvelle matière");
  await untilPixel(b.page, g, BELOW, isShadow, "O1 : fichier d'avant tourné : son ombre se voit");
  await reselect(b.page, AT);
  check(near((await framed(b.page)).w, f.w, 0.5), "O1 : fichier d'avant tourné : même taille");
  await b.ctx.close();
}
let failed = false;
const run = async (name, fn) => {
  if (!wanted(name)) return;
  try { await fn(); } catch (e) { failed = true; console.error(e instanceof Echec ? e.message : e); }
};
// AV ne vaut que sur un build de main : jouée seulement si `--seulement AV` la nomme (jamais dans verifier.sh --e2e).
if (only?.includes("AV")) await run("AV", eclateeAvant);
await run("E1", async () => { await eclateeCube(IPAD, "ipad"); await eclateeCube(FULL, "bureau"); });
await run("E2", eclateeSept);
await run("O1", o1);
await run("S1", s1);
await run("S4", s4);
await run("S5", s5);
await run("S3", s3clavier);
if (t4) { await run("S2", s2t4); await run("S3T4", s3t4); }
await run("X1", x1);
await run("R1", r1);
await run("P1", p1);
await run("P2", async () => { await p2(DESK, "bureau"); if (captures) await p2(IPAD, "ipad"); });
await run("P3", p3);
await run("P4", async () => { await p4({ width: 1280, height: 1000 }, "bureau"); if (captures) await p4(IPAD, "ipad"); });
await run("captures", async () => { if (captures) { await shots(DESK, "bureau"); await shots(IPAD, "ipad"); } });
await browser.close();
server.close();
rmSync(tmp, { recursive: true, force: true });
if (failed) { console.error("Solides : ÉCHEC"); process.exit(1); }
console.log(only !== undefined && only.every((n) => /^P\d$/.test(n)) ? "PATRON : OK" : `Solides : OK${t4 ? "" : " (sans les gestes de T4 : S2, S3 flèches)"}`);
