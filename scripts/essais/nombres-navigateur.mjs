#!/usr/bin/env node
// OH48 : nombres (cadrage docs/plans/oh48-nombres-cadrage.md, § 6, S1 à S5). Application construite servie en local,
// Chromium sans tête, deviceScaleFactor 2 ; au doigt (CDP touch) d'abord, au clavier ensuite ; bureau 1 280 × 800 et iPad
// 820 × 1 180. Patron : geometrie-navigateur.mjs (aides recopiées). Lu dans le DOM (#stage[data-*]) et dans le fichier
// enregistré (`roomboard run … --ops -`, état complet).
// Usage : node scripts/essais/nombres-navigateur.mjs [--dist <build>] [--captures <dossier>] [--avant] [--seulement Boite,S1,S2,S3,S4,S5,Aide]
// Code de sortie : 0 réussi, 1 échec, 2 outil absent.
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DIST, Echec, MARGE_MIN_PRINCIPAL, ROOT, clickItem, dropFile, frames, item, loadPlaywright, serve } from "./commun.mjs";
import { BIN, attr, marquee, newPage, opt, saved, tapAt, waitAttr } from "./gestes.mjs";
import { readLibs, readPdf } from "./fabriques/pdf.mjs";

const argv = process.argv.slice(2);
const flag = (name) => { const i = argv.indexOf(name); return i < 0 ? undefined : argv[i + 1]; };
const dist = flag("--dist");
const captures = flag("--captures");
const avant = argv.includes("--avant");
const only = flag("--seulement")?.split(",");
const label = avant ? "nombres-navigateur (avant)" : "nombres-navigateur";
const pw = await loadPlaywright();
if (!pw) { console.error("Playwright absent (cache npx)"); process.exit(2); }
if (captures) mkdirSync(captures, { recursive: true });
const tmp = mkdtempSync(join(tmpdir(), "nombres-"));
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
const center = async (page, sel) => { const b = await page.locator(sel).first().boundingBox(); return [b.x + b.width / 2, b.y + b.height / 2]; };
const tap = async (page, sel) => { await page.locator(sel).first().waitFor({ state: "visible", timeout: 15000 }); const c = await center(page, sel); await tapAt(page, ...c); await page.waitForTimeout(250); };
const tapPt = async (page, p) => { await tapAt(page, p[0], p[1]); await page.waitForTimeout(350); };
const boxOf = async (page, sel) => page.locator(sel).first().boundingBox();
const wait = (page, ms) => page.waitForTimeout(ms);
const camera = async (page) => (await attr(page, "data-camera")).split(",").map(Number);
const stageAt = async (page) => { const b = await page.locator("#stage").boundingBox(); return [b.x, b.y, b.width, b.height]; };
/** Monde → page (px CSS). */
async function toPage(page, w) { const [z, tx, ty] = await camera(page); const [sx, sy] = await stageAt(page); return [sx + tx + w[0] * z, sy + ty + w[1] * z]; }
function verts(e) {
  const pts = [[0, 0]];
  const p = e.shape.points ?? [];
  for (let k = 0; k < p.length; k += 2) pts.push([p[k], p[k + 1]]);
  pts.push([e.shape.w, e.shape.h]);
  const [a, b, c, d, tx, ty] = e.transform ?? [1, 0, 0, 1, 0, 0];
  return pts.map(([x, y]) => [a * x + c * y + tx, b * x + d * y + ty]);
}
const closedOf = (els) => els.filter((e) => e.shape?.shape === "line" && e.shape.polygon === true);
function fullState(file) {
  const r = spawnSync("node", [BIN, "run", file, "--ops", "-"], { encoding: "utf8", input: `${JSON.stringify({ op: "state" })}\n` });
  if (r.status !== 0) throw new Echec(`roomboard state : code ${r.status} ${r.stderr}`);
  return r.stdout.split("\n").filter((l) => l !== "").map((l) => JSON.parse(l)).find((l) => l.state).state;
}
const snap = async (page, name) => { const s = await saved(page, tmp, `${name}-${counter++}.roomboard`); return { ...s, state: () => fullState(s.file) }; };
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
async function freeArea(page) {
  const vp = page.viewportSize();
  const pb = await page.locator("[data-options]").first().boundingBox().catch(() => null);
  return { x0: Math.max(40, pb ? pb.x + pb.width + 40 : 40), x1: vp.width - 40, y0: 170, y1: vp.height - 120 };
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


const pdfLibs = async () => readLibs(createRequire(join(ROOT, "apps", "web", "package.json")));
async function exportPdf(page, name) {
  const dl = page.waitForEvent("download");
  await clickItem(page, "export-pdf");
  const file = join(tmp, name);
  await (await dl).saveAs(file);
  return readPdf(readFileSync(file), await pdfLibs());
}
const sameEls = (a, b) => JSON.stringify(a.map((e) => ({ ...e, id: 0 }))) === JSON.stringify(b.map((e) => ({ ...e, id: 0 })));
async function reopen(file, size, then) {
  const s = await newPage(browser, base, { scale: 2, size });
  try {
    await dropFile(s.page, "#stage", "nombres.roomboard", readFileSync(file), "application/octet-stream");
    await s.page.waitForFunction(() => Number(document.querySelector("#stage")?.getAttribute("data-elements")) >= 1, null, { timeout: 30000 });
    await frames(s.page);
    return await then(s);
  } finally { await s.ctx.close(); }
}
const tables = (els) => els.filter((e) => e.kind === "table");
const cellAt = (t, r, c) => t.table.cells.find((x) => x.row === t.table.rows[r].id && x.col === t.table.cols[c].id);
const opened = (t) => t.table.cells.filter((c) => c.shade != null && c.open === true).length;
const closed = (t) => t.table.cells.filter((c) => c.shade != null && c.open !== true).length;
function cellCenter(t, r, c) {
  let x = t.transform[4]; for (let k = 0; k < c; k++) x += t.table.cols[k].width;
  let y = t.transform[5]; for (let k = 0; k < r; k++) y += t.table.rows[k].height;
  return [x + t.table.cols[c].width / 2, y + t.table.rows[r].height / 2];
}
const named = (els, s) => els.filter((e) => e.kind === "text" && e.text.content === s);
const rectsOf = (els) => els.filter((e) => e.shape?.shape === "rect");
const groupsOf = (els) => Object.values(Object.groupBy(els.filter((e) => e.group?.[0]), (e) => e.group[0]));
const labelOf = (e) => e.shape?.label ?? "";
/** Grandes graduations d'une droite posée : sommets hauts des dents de ±14 (flèche à plus de trois points). */
function majorsOf(els) {
  const a = els.find((e) => e.shape?.shape === "arrow" && (e.shape.points?.length ?? 0) > 6);
  if (!a) return null;
  const v = verts(a); const y = v[0][1]; const xs = [];
  for (let i = 0; i + 1 < v.length; i++) if (Math.abs(v[i][0] - v[i + 1][0]) < 0.5 && Math.abs(v[i][1] - (y - 14)) < 0.5 && Math.abs(v[i + 1][1] - (y + 14)) < 0.5) xs.push(v[i][0]);
  return { y, xs };
}
const step = (name, d) => `[data-maths-step="${name}:${d}"]`;
const valueOf = async (page, name) => ((await page.textContent(`[data-maths-value="${name}"]`)) ?? "").trim();
async function stepTo(page, name, want, d = 1) { for (let k = 0; k < 30 && (await valueOf(page, name)) !== want; k++) await tap(page, step(name, d)); return valueOf(page, name); }
const keys = async (page, list) => { for (const k of list) { await page.keyboard.press(k); await frames(page); } };
const at = (free, fx, fy) => [free.x0 + (free.x1 - free.x0) * fx, free.y0 + (free.y1 - free.y0) * fy];
const sfx = (tag) => (tag === "bureau" ? "" : "-ipad");
const inStage = async (page, p) => { const [sx, sy] = await stageAt(page); return [p[0] - sx, p[1] - sy]; };
/** Centre (monde) d'un élément à plat sans rotation. */
const centerOf = (e) => [e.transform[4] + (e.shape?.w ?? 0) / 2, e.transform[5] + (e.shape?.h ?? 0) / 2];

// ---- Boîte et captures « avant » ---------------------------------------------------------------------------------------------
async function avantCaptures() {
  for (const [tag, size] of Object.entries(SIZES)) {
    const s = await newPage(browser, base, { scale: 2, size });
    try { await openBox(s.page); const n = await s.page.locator("[data-class-tool]").count(); lire(`tuiles-maths-avant-${tag}`, n); check(n === 7, `avant ${tag} : sept tuiles dans l'onglet Maths (${n})`); await shot(s.page, `boite-maths-avant-${tag}`); }
    finally { await s.ctx.close(); }
  }
}
async function boite(tag) {
  await scenario(`Boîte ${tag}`, SIZES[tag], async ({ page }) => {
    await openBox(page);
    const ids = await page.locator("[data-class-tool]").evaluateAll((ts) => ts.map((t) => t.dataset.classTool));
    lire(`tuiles-maths${sfx(tag)}`, ids.length);
    check(ids.slice(-9).join(",") === "times-table,number-line,fractions,base-ten,money,solids,curve,grid-zone,formula", `Boîte ${tag} : les cinq outils des nombres à la suite dans l'onglet Maths, puis Solides (OH49), Courbe (OK16) et Zone quadrillée (OK25), Formule (OH46 M4)`);
    await page.locator('[data-class-tool="money"]').scrollIntoViewIfNeeded();
    const b = await boxOf(page, '[data-class-tool="money"]');
    check(b.width >= 48 && b.height >= 48, `Boîte ${tag} : « Monnaie » visible, ${Math.round(b.width)} × ${Math.round(b.height)} px`);
    for (const id of ids.slice(-5)) { const t = await boxOf(page, `[data-class-tool="${id}"]`); check(t.width >= 48 && t.height >= 48, `Boîte ${tag} : tuile « ${id} » de 48 px au moins (${Math.round(t.width)} × ${Math.round(t.height)})`); }
    await readWords(page, "[data-class-tools]");
    await shot(page, `boite-maths-${tag}`);
  });
}

// ---- S1 : Table de multiplication ----------------------------------------------------------------------------------------------
async function s1Doigt(tag) {
  await scenario(`S1 ${tag}`, SIZES[tag], async ({ page }) => {
    await pickTool(page, "times-table");
    const free = await freeArea(page);
    await tapPt(page, at(free, 0.5, 0.5));
    await waitAttr(page, "data-tool", "select");
    let t = tables((await snap(page, `s1-${tag}`)).elements)[0];
    lire(`table-cases${sfx(tag)}`, t.table.rows.length * t.table.cols.length);
    check(opened(t) === 100, `S1 ${tag} : table 10 × 10 posée et choisie, 100 produits montrés`);
    await shot(page, `table-multiplication-${tag}`);
    await tapPt(page, await toPage(page, cellCenter(t, 7, 8)));
    t = tables((await snap(page, `s1-78-${tag}`)).elements)[0];
    check(cellAt(t, 7, 8).open !== true, `S1 ${tag} : toucher 7 × 8 : caché`);
    await tap(page, barBtn("hide-cells"));
    t = tables((await snap(page, `s1-tout-${tag}`)).elements)[0];
    check(closed(t) === 100, `S1 ${tag} : « Tout cacher » : 100 cases cachées`);
    await tapPt(page, await toPage(page, cellCenter(t, 6, 9)));
    t = tables((await snap(page, `s1-69-${tag}`)).elements)[0];
    check(cellAt(t, 6, 9).open === true, `S1 ${tag} : toucher 6 × 9 : « 54 » réapparaît`);
    await shot(page, `table-cachee-${tag}`);
    await undo(page);
    t = tables((await snap(page, `s1-z-${tag}`)).elements)[0];
    check(closed(t) === 100, `S1 ${tag} : Ctrl+Z : caché de nouveau (une étape)`);
    const bar = await boxOf(page, "[data-object-bar]");
    check(bar !== null && bar.x >= 0 && bar.x + bar.width <= SIZES[tag].width, `S1 ${tag} : la barre de l'élément tient dans la largeur`);
    await readWords(page, "[data-object-bar]", "[data-options]");
  });
}
async function s1Clavier() {
  await scenario("S1 clavier", DESK, async ({ page }) => {
    await blur(page);
    await keys(page, ["x"]);
    await waitAttr(page, "data-tool", "times-table");
    await keys(page, Array(7).fill("+"));
    check((await valueOf(page, "timesTable.n")) === "7", "S1 clavier : X, + sept fois : « Table de 7 »");
    await keys(page, ["Enter"]);
    await waitAttr(page, "data-tool", "select");
    let sv = await snap(page, "s1k");
    const x0 = tables(sv.elements)[0].transform[4];
    check(cellAt(tables(sv.elements)[0], 2, 0).text === "7 × 3", "S1 clavier : Entrée : la table de 7 posée au centre et choisie");
    await keys(page, ["ArrowLeft"]);
    check(tables((await snap(page, "s1k-g")).elements)[0].transform[4] < x0, "S1 clavier : ← la déplace");
    await keys(page, ["Enter"]);
    await waitAttr(page, "data-tool", "table");
    await keys(page, ["ArrowDown", "ArrowDown", "Space"]);
    sv = await snap(page, "s1k-21");
    const t = tables(sv.elements)[0];
    check(cellAt(t, 2, 1).open !== true && opened(t) === 9, "S1 clavier : Entrée (outil Tableau), ↓ ↓ Espace : « 21 » caché");
    check(await reopen(sv.file, DESK, async (s2) => sameEls((await snap(s2.page, "s1k-retour")).elements, sv.elements)), "S1 : enregistré puis rouvert : mêmes cases cachées");
    const pdf = await exportPdf(page, "s1.pdf");
    check(pdf.pages >= 1, `S1 : export PDF de l'application (${pdf.pages} page)`);
  });
}

// ---- S2 : Droite graduée ---------------------------------------------------------------------------------------------------------
async function s2() {
  await scenario("S2 droite graduée", DESK, async ({ page, cdp }) => {
    await pickTool(page, "number-line");
    check((await stepTo(page, "numberLine.end", "20")) === "20", "S2 : Fin « 20 »");
    check((await stepTo(page, "numberLine.step", "2")) === "2", "S2 : Pas « 2 »");
    check((await valueOf(page, "numberLine.start")) === "0", "S2 : Début « 0 »");
    await tap(page, opt("numberLine", "minor"));
    check((await page.getAttribute(opt("numberLine", "minor"), "aria-pressed")) === "true", "S2 : « Petites graduations » enfoncé");
    await tap(page, opt("numberLine", "hidden"));
    const free = await freeArea(page);
    await tapPt(page, at(free, 0.5, 0.3));
    await frames(page);
    let els = (await snap(page, "s2")).elements;
    const m = majorsOf(els);
    check(m !== null, "S2 : la droite est posée");
    lire("droite-graduations", m.xs.length);
    check(m.xs.length === 11, `S2 : 11 grandes graduations (${m.xs.length})`);
    const hid = els.filter((e) => e.kind === "text" && e.look?.opacity === 0);
    check(hid.length === 11, `S2 : 11 nombres masqués (${hid.length})`);
    await shot(page, "droite-graduee-bureau");
    const { y, xs } = m;
    await tapPt(page, await toPage(page, [xs[2], y + 40]));
    els = (await snap(page, "s2-4")).elements;
    check(named(els, "4").length >= 1 && named(els, "4")[0].look?.opacity === undefined, "S2 : toucher sous « 4 » : le nombre se montre");
    await tapPt(page, await toPage(page, [xs[2] + 4, y - 16]));
    els = (await snap(page, "s2-A")).elements;
    check(named(els, "A").length === 1, "S2 : toucher au-dessus de 4 : le point « A »");
    await drag(page, cdp, await toPage(page, [xs[2], y]), await toPage(page, [xs[5], y]));
    const sv = await snap(page, "s2-bond");
    check(named(sv.elements, "+6").length === 1, "S2 : glisser de 4 à 10 : le bond « +6 »");
    await shot(page, "droite-graduee-bond-bureau");
    const m2 = majorsOf(sv.elements);
    await reopen(sv.file, DESK, async (s2) => {
      await pickTool(s2.page, "number-line");
      await drag(s2.page, s2.cdp, await toPage(s2.page, [m2.xs[5], m2.y]), await toPage(s2.page, [m2.xs[2], m2.y]));
      check(named((await snap(s2.page, "s2-retour")).elements, "−6").length === 1, "S2 : fichier rouvert : glisser de 10 à 4 : « −6 »");
    });
    await blur(page);
    await keys(page, ["ArrowRight", "ArrowRight", "ArrowRight", "Enter"]);
    check(named((await snap(page, "s2-B")).elements, "B").length === 1, "S2 clavier : → → → Entrée : le point « B »");
    await keys(page, ["b", "ArrowRight", "ArrowRight", "ArrowRight", "b"]);
    check(named((await snap(page, "s2-b")).elements, "+6").length === 2, "S2 clavier : B, → → →, B : un second bond « +6 »");
    await readWords(page, "[data-options]");
  });
}

// ---- S3 : Fractions -------------------------------------------------------------------------------------------------------------
async function s3() {
  await scenario("S3 fractions", DESK, async ({ page }) => {
    await pickTool(page, "fractions");
    check((await valueOf(page, "fractions.parts")) === "4", "S3 : quatre parts au départ");
    await tap(page, opt("fractions", "write"));
    const free = await freeArea(page);
    await tapPt(page, at(free, 0.45, 0.15));
    let els = (await snap(page, "s3")).elements;
    const bar = rectsOf(els).sort((a, b) => a.transform[4] - b.transform[4]);
    check(bar.length === 4 && named(els, "0/4").length === 1, `S3 : barre de 4 parts et « 0/4 » (${bar.length} rectangles)`);
    await tapPt(page, await toPage(page, centerOf(bar[0])));
    await tapPt(page, await toPage(page, centerOf(bar[1])));
    await tapPt(page, await toPage(page, centerOf(bar[2])));
    els = (await snap(page, "s3-3")).elements;
    check(named(els, "3/4").length === 1 && rectsOf(els).filter((e) => e.look?.fill === "#4dabf7" || e.shape?.fill === "#4dabf7" || e.fill === "#4dabf7").length === 3, "S3 : trois parts coloriées, « 3/4 »");
    await tapPt(page, await toPage(page, centerOf(bar[0])));
    els = (await snap(page, "s3-2")).elements;
    lire("fraction-texte", named(els, "2/4").length === 1 ? "2/4" : "absent");
    check(named(els, "2/4").length === 1, "S3 : retoucher la première : « 2/4 »");
    await shot(page, "fractions-bureau");
    await blur(page);
    await keys(page, ["-", "Enter"]);
    els = (await snap(page, "s3-clav")).elements;
    const rs = rectsOf(els).filter((e) => !bar.some((b) => b.id === e.id));
    check(rs.length === 3 && rs.every((e) => Math.abs(e.shape.w - 200) < 1) && rs.every((e) => centerOf(e)[1] > centerOf(bar[0])[1]), `S3 clavier : −, Entrée : trois parts de 200, plus bas (${rs.length})`);
    await pickTool(page, "fractions");
    await tap(page, opt("fractions", "disc"));
    await stepTo(page, "fractions.parts", "8");
    const free2 = await freeArea(page);
    await tapPt(page, at(free2, 0.8, 0.7));
    els = (await snap(page, "s3-disque")).elements;
    check(closedOf(els).length === 8, `S3 : disque de 8 parts (${closedOf(els).length})`);
    await blur(page);
    await keys(page, ["ArrowRight", "ArrowRight", "Space"]);
    els = (await snap(page, "s3-disque-b")).elements;
    check(closedOf(els).filter((e) => JSON.stringify(e).includes("#4dabf7")).length === 1, "S3 clavier : → → Espace : une part du disque bleue");
    await shot(page, "fractions-disque-bureau");
    const pdf = await exportPdf(page, "s3.pdf");
    check(pdf.pages >= 1, `S3 : export PDF (${pdf.pages} page)`);
  });
}

// ---- S4 : Blocs de base dix ----------------------------------------------------------------------------------------------------
async function s4(tag) {
  await scenario(`S4 ${tag}`, SIZES[tag], async ({ page, cdp }) => {
    await pickTool(page, "base-ten");
    const free = await freeArea(page);
    await tap(page, opt("baseTen", "hundred")); await tapPt(page, at(free, 0.25, 0.45));
    await tap(page, opt("baseTen", "ten")); await tapPt(page, at(free, 0.6, 0.45));
    await tap(page, opt("baseTen", "unit"));
    for (const fx of [0.75, 0.82, 0.89]) await tapPt(page, at(free, fx, 0.15));
    let els = (await snap(page, `s4-${tag}`)).elements;
    check(rectsOf(els).length === 113, `S4 ${tag} : une centaine, une dizaine, trois unités : 113 rectangles (${rectsOf(els).length})`);
    await shot(page, `blocs-${tag}`);
    await tap(page, item("select"));
    await waitAttr(page, "data-tool", "select");
    const ten = groupsOf(rectsOf(els)).find((g) => g.length === 10);
    await tapPt(page, await toPage(page, centerOf(ten[0])));
    await waitAttr(page, "data-selection", "10");
    await tap(page, barBtn("break-blocks"));
    els = (await snap(page, `s4-casse-${tag}`)).elements;
    const free10 = rectsOf(els).filter((e) => !e.group?.[0]);
    lire("blocs-casses", free10.length - 3);
    check(free10.length === 13, `S4 ${tag} : « Casser » la dizaine : 13 rectangles libres (${free10.length})`);
    await undo(page);
    els = (await snap(page, `s4-z-${tag}`)).elements;
    const three = rectsOf(els).filter((e) => !e.group?.[0]).map(centerOf);
    check(three.length === 3, `S4 ${tag} : Ctrl+Z : de nouveau 3 libres (une étape)`);
    await redo(page);
    els = (await snap(page, `s4-r-${tag}`)).elements;
    const col = rectsOf(els).filter((e) => !e.group?.[0]).filter((e) => !three.some((c) => Math.abs(c[0] - centerOf(e)[0]) < 1 && Math.abs(c[1] - centerOf(e)[1]) < 1));
    check(col.length >= 10, `S4 ${tag} : les dix unités libres de la colonne (${col.length})`);
    const [z] = await camera(page);
    const xs = col.map((e) => e.transform[4]); const ys = col.map((e) => e.transform[5]);
    const x1 = Math.max(...col.map((e) => e.transform[4] + e.shape.w)); const y1 = Math.max(...col.map((e) => e.transform[5] + e.shape.h));
    const a = await inStage(page, await toPage(page, [Math.min(...xs) - 6 / z, Math.min(...ys) - 6 / z]));
    const b = await inStage(page, await toPage(page, [x1 + 6 / z, y1 + 6 / z]));
    await page.keyboard.press("Escape");
    await waitAttr(page, "data-selection", "0");
    await marquee(page, a, b);
    await waitAttr(page, "data-selection", "10");
    const g = await page.locator(barBtn("group-blocks")).first();
    const gl = ((await g.getAttribute("aria-label")) ?? "") + " " + ((await g.textContent()) ?? "");
    check(/Faire une dizaine/.test(gl), `S4 ${tag} : le bouton dit « Faire une dizaine »`);
    await tap(page, barBtn("group-blocks"));
    els = (await snap(page, `s4-faire-${tag}`)).elements;
    check(rectsOf(els).filter((e) => !e.group?.[0]).length === 3, `S4 ${tag} : « Faire une dizaine » : de nouveau 3 libres`);
    const hund = groupsOf(rectsOf(els)).find((q) => q.length === 100) ?? groupsOf(rectsOf(els)).sort((p, q) => q.length - p.length)[0];
    await tapPt(page, await toPage(page, centerOf(hund[0])));
    await waitAttr(page, "data-selection", String(hund.length));
    await tap(page, barBtn("break-blocks"));
    els = (await snap(page, `s4-centaine-${tag}`)).elements;
    const tens = groupsOf(rectsOf(els)).filter((q) => q.length === 10);
    check(tens.length >= 11, `S4 ${tag} : « Casser » la centaine : ${tens.length} groupes de 10`);
    await shot(page, `blocs-casser-${tag}`);
    const bar = await boxOf(page, "[data-object-bar]");
    check(bar !== null && bar.x >= 0 && bar.x + bar.width <= SIZES[tag].width, `S4 ${tag} : la barre de l'élément tient dans la largeur`);
    await readWords(page, "[data-object-bar]", "[data-options]");
  });
}
async function s4Clavier() {
  await scenario("S4 clavier", DESK, async ({ page }) => {
    await pickTool(page, "base-ten");
    await blur(page);
    await keys(page, ["+"]);
    check((await page.getAttribute(opt("baseTen", "ten"), "aria-checked")) === "true", "S4 clavier : + : « Dizaine » choisie");
    await keys(page, ["Enter"]);
    await waitAttr(page, "data-selection", "10");
    check(await focusBar(page, "break-blocks"), "S4 clavier : Maj+F10 : la barre de l'élément, « Casser » atteint");
    await keys(page, ["Enter"]);
    const els = (await snap(page, "s4k")).elements;
    check(rectsOf(els).filter((e) => !e.group?.[0]).length === 10, "S4 clavier : Entrée : dix unités libres");
  });
}

// ---- S5 : Monnaie ------------------------------------------------------------------------------------------------------------------
async function s5(tag) {
  await scenario(`S5 ${tag}`, SIZES[tag], async ({ page, cdp }) => {
    await pickTool(page, "money");
    const free = await freeArea(page);
    await stepTo(page, "money.cents", "2 €");
    await tapPt(page, at(free, 0.2, 0.3)); await tapPt(page, at(free, 0.35, 0.3));
    await stepTo(page, "money.cents", "50 c", -1);
    await tapPt(page, at(free, 0.5, 0.3));
    await stepTo(page, "money.cents", "5 €");
    await tapPt(page, at(free, 0.75, 0.3));
    let els = (await snap(page, `s5-${tag}`)).elements;
    const rs = rectsOf(els);
    const note = rs.find((e) => labelOf(e).startsWith("5 €"));
    check(els.filter((e) => labelOf(e) === "2 €").length === 2 && els.filter((e) => labelOf(e) === "50 c").length === 1, `S5 ${tag} : deux pièces de 2 € et une de 50 c`);
    check(note !== undefined && labelOf(note).includes("pour jouer"), `S5 ${tag} : le billet de 5 € dit « pour jouer »`);
    lire("billet", labelOf(note).replace(/\n/g, " "));
    await shot(page, `monnaie-${tag}`);
    await tap(page, item("select"));
    await waitAttr(page, "data-tool", "select");
    const c50 = els.find((e) => labelOf(e) === "50 c");
    const p0 = await toPage(page, centerOf(c50));
    await drag(page, cdp, p0, [p0[0], p0[1] + 80]);
    els = (await snap(page, `s5-glisse-${tag}`)).elements;
    const moved = els.find((e) => labelOf(e) === "50 c");
    check(moved.transform[5] > c50.transform[5] + 20, `S5 ${tag} : la pièce de 50 c glissée plus bas`);
    const c2 = els.find((e) => labelOf(e) === "2 €");
    const q0 = await toPage(page, centerOf(c2));
    await tapPt(page, q0);
    await frames(page);
    await wait(page, 400);
    await page.locator('[data-options] [data-option-value="drag-copy"]').scrollIntoViewIfNeeded();
    await tap(page, '[data-options] [data-option-value="drag-copy"]');
    await drag(page, cdp, q0, [q0[0], q0[1] + 120]);
    const sv = await snap(page, `s5-copie-${tag}`);
    check(sv.elements.filter((e) => labelOf(e) === "2 €").length === 3, `S5 ${tag} : « Glisser une copie » : trois pièces de 2 € (${sv.elements.filter((e) => labelOf(e) === "2 €").length}, ${sv.elements.length} éléments)`);
    check(await reopen(sv.file, SIZES[tag], async (s2) => sameEls((await snap(s2.page, `s5-retour-${tag}`)).elements, sv.elements)), `S5 ${tag} : enregistré puis rouvert : mêmes éléments`);
    const pdf = await exportPdf(page, `s5-${tag}.pdf`);
    check(pdf.pages >= 1, `S5 ${tag} : export PDF de l'application (${pdf.pages} page)`);
    if (tag === "bureau") await cinqObjets(page, sv);
  });
}
/** Au bureau : une deuxième page avec les cinq objets, puis la CLI (export PDF) et un fichier d'avant le lot. */
async function cinqObjets(page) {
  await clickItem(page, "page-add");
  await frames(page);
  const free = await freeArea(page);
  await pickTool(page, "times-table"); await tap(page, opt("timesTable", "one")); await stepTo(page, "timesTable.n", "7"); await tapPt(page, at(free, 0.1, 0.5));
  await pickTool(page, "number-line"); await tapPt(page, at(free, 0.62, 0.12));
  await pickTool(page, "fractions"); await tapPt(page, at(free, 0.62, 0.45));
  await pickTool(page, "base-ten"); await tap(page, opt("baseTen", "ten")); await tapPt(page, at(free, 0.95, 0.75));
  await pickTool(page, "money"); await stepTo(page, "money.cents", "5 €"); await tapPt(page, at(free, 0.62, 0.8));
  const keep = await snap(page, "s5-cinq");
  const out = join(tmp, "cli-nombres.pdf");
  const ex = spawnSync("node", [BIN, "export", keep.file, out], { encoding: "utf8" });
  check(ex.status === 0, `CLI : roomboard export : code ${ex.status}${ex.status ? ` (${ex.stderr.slice(0, 160)})` : ""}`);
  const cli = await readPdf(readFileSync(out), await pdfLibs());
  lire("cli-pdf-pages", cli.pages);
  check(cli.pages >= 1 && cli.overlays.flat().length >= 1, `CLI : PDF du fichier des cinq objets : ${cli.pages} page(s), ${cli.overlays.flat().length} superposition(s)`);
  const fx = join(ROOT, "crates", "roomboard-core", "tests", "fixtures", "socle-v1.roomboard");
  const fxBytes = readFileSync(fx);
  const s3 = await newPage(browser, base, { scale: 2, size: DESK });
  try {
    await dropFile(s3.page, "#stage", "socle-v1.roomboard", fxBytes, "application/octet-stream");
    await s3.page.waitForFunction(() => Number(document.querySelector("#stage")?.getAttribute("data-elements")) >= 1, null, { timeout: 30000 });
    await frames(s3.page);
    const re = await snap(s3.page, "s5-socle");
    const orig = fullState(fx).pages.flatMap((p) => p.elements);
    check(sameEls(re.elements, orig), `Fichier d'avant le lot : socle-v1.roomboard ouvert puis enregistré : ${orig.length} élément(s) à l'identique`);
  } finally { await s3.ctx.close(); }
}

// ---- iPad : droite et fractions -------------------------------------------------------------------------------------------------------
async function ipadCaptures() {
  await scenario("iPad droite et fractions", IPAD, async ({ page }) => {
    await pickTool(page, "number-line");
    const free = await freeArea(page);
    await tapPt(page, at(free, 0.5, 0.3));
    await shot(page, "droite-graduee-ipad");
    const o = await boxOf(page, "[data-options]");
    check(o !== null && o.x >= 0 && o.x + o.width <= IPAD.width, "iPad : le panneau d'options tient dans 820 px");
    await readWords(page, "[data-options]");
    await pickTool(page, "fractions");
    await tapPt(page, at(free, 0.5, 0.7));
    await shot(page, "fractions-ipad");
    const o2 = await boxOf(page, "[data-options]");
    check(o2 !== null && o2.x >= 0 && o2.x + o2.width <= IPAD.width, "iPad : le panneau des fractions tient dans 820 px");
    for (const sel of ["[data-maths-step]"]) for (const b of await page.locator(sel).all()) { const bb = await b.boundingBox(); if (bb) check(bb.width >= 48 && bb.height >= 48, `iPad : − et + de 48 px (${Math.round(bb.width)} × ${Math.round(bb.height)})`); }
  });
}

// ---- Aide ----------------------------------------------------------------------------------------------------------------------------------
async function aide() {
  await scenario("Aide", DESK, async (s) => {
    const { page } = s;
    await blur(page);
    await page.keyboard.press("Shift+?");
    await page.waitForSelector('[data-group="Maths"]', { timeout: 15000 });
    const t = (await page.locator('[data-group="Maths"]').first().textContent()) ?? "";
    check(["Table de multiplication", "Droite graduée", "Fractions", "Blocs de base dix", "Monnaie", "Glisser une copie"].every((w) => t.includes(w)), "Aide : le groupe Maths dit les cinq outils et la réserve à copier");
    await readWords(page, '[data-group="Maths"]');
    await page.locator('[data-group="Maths"]').first().scrollIntoViewIfNeeded();
    await shot(page, "aide-maths-bureau");
  });
}

try {
  if (avant) {
    await avantCaptures();
  } else {
    if (wanted("Boite")) { await boite("bureau"); await boite("ipad"); }
    if (wanted("S1")) { await s1Doigt("bureau"); await s1Doigt("ipad"); await s1Clavier(); }
    if (wanted("S2")) await s2();
    if (wanted("S3")) await s3();
    if (wanted("S4")) { await s4("bureau"); await s4("ipad"); await s4Clavier(); }
    if (wanted("S5")) { await s5("bureau"); await s5("ipad"); await ipadCaptures(); }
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
