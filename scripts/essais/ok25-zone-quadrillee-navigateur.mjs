#!/usr/bin/env node
// Essai OK25 · C8 « Zone quadrillée » (cadrage docs/plans/ok25-zone-quadrillee-cadrage.md, § 6), au navigateur. Application
// construite (apps/web/dist) sous la CSP de la coque, Chromium headless de Playwright, contextes 2x tactiles : bureau
// 1600 × 1000 puis iPad 820 × 1180, puis une passe au clavier seul. Évènements réels seulement (toucher, protocole tactile,
// clavier).
// S1 : au doigt, Outils de classe, onglet Maths, « Zone quadrillée », glisser un rectangle : une zone « Grands carreaux » ;
//      un rectangle tracé dedans a ses coins sur des nœuds de la zone ; tracé dehors (page sans grille) : coins bruts.
// S2 : « Quadrillage » du panneau d'options : « Pointé » ; Ctrl+Z revient aux grands carreaux.
// S3 : glisser la zone, l'agrandir par sa poignée : cases de même taille ; l'aimant suit la zone.
// S4 : grille de page « Petits carreaux » : dehors, ses nœuds ; dedans, ceux de la zone.
// S5 : enregistrer, rouvrir : zone identique ; export PDF : les lignes de la zone sont dans la page.
// iPad : la zone posée depuis la boîte de la grille (« Zone quadrillée »), cibles de 48 px.
// Clavier : Ctrl+Maj+O, Maths, « Zone quadrillée », Entrée : zone de 8 × 5 cases au centre ; flèche puis Entrée dans « Quadrillage » :
//      Seyès ; Ctrl+Z, puis Ctrl+Z encore : la zone disparaît.
// Oracle : l'état du fichier enregistré (`roomboard state`) : image qui porte `zone`, formes `rect`.
// Captures 2x dans un dossier temporaire, ou dans docs/design/captures/zone-quadrillee/ avec --captures.
// Usage : node scripts/essais/ok25-zone-quadrillee-navigateur.mjs [--dist <build>] [--captures]
// Code de sortie : 0 réussi (`OK25 zone quadrillée : OK`), 1 contrôle faux, 2 préparation impossible.
import { spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DIST, Echec, clickItem, coqueCsp, dossierCaptures, frames, gridFine, item, loadPlaywright, serve, stageBox } from "./commun.mjs";
import { BIN, attr, newPage, press, readState, tapAt, touchDrag, useTool } from "./gestes.mjs";

const LABEL = "OK25 zone quadrillée";
const SHOTS = dossierCaptures("docs", "design", "captures", "zone-quadrillee");
const argv = process.argv.slice(2);
const dist = argv.includes("--dist") ? argv[argv.indexOf("--dist") + 1] : DIST;
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const ZONE_COLOR = [0x94, 0xa3, 0xb8];
let verifs = 0;
const check = (tag, cond, msg) => {
  if (!cond) throw new Echec(`${tag} : ${msg}`);
  verifs++;
  console.log(`${LABEL} · ok — ${tag} ${msg}`);
};
async function until(fn, ms, what) {
  const end = Date.now() + ms;
  for (;;) {
    const v = await fn().catch(() => null);
    if (v) return v;
    if (Date.now() > end) throw new Echec(`délai dépassé (${ms} ms) : ${what}`);
    await wait(50);
  }
}
async function saveAs(page, tmp, name) {
  const dl = page.waitForEvent("download");
  await page.keyboard.press("ControlOrMeta+s");
  const file = join(tmp, name);
  await (await dl).saveAs(file);
  return file;
}
const focusStage = (page) =>
  page.evaluate(() => {
    const st = document.querySelector("#stage");
    if (!st.hasAttribute("tabindex")) st.setAttribute("tabindex", "-1");
    st.focus();
  });
const tapSel = async (page, sel) => {
  const loc = page.locator(sel).first();
  await loc.waitFor({ state: "visible", timeout: 15000 });
  await loc.scrollIntoViewIfNeeded();
  const b = await loc.boundingBox();
  await tapAt(page, b.x + b.width / 2, b.y + b.height / 2);
  await frames(page);
  return b;
};

/** Zones de l'état : boîte en unités de page, pas de tête, genre. */
function zonesOf(els) {
  return els.filter((e) => e.kind === "image" && e.zone).map((e) => {
    const [a, , , d, x, y] = e.transform;
    const l = e.zone.levels[0];
    return { id: e.id, x0: x, y0: y, x1: x + a * e.image.w, y1: y + d * e.image.h, sx: l.spacingX, sy: l.spacingY, kind: l.kind, zone: e.zone };
  });
}
/** Coins d'un rectangle de l'état (forme sans rotation). */
function cornersOf(e) {
  const [a, , , d, x, y] = e.transform;
  return [[x, y], [x + a * e.shape.w, y + d * e.shape.h]];
}
const onStep = (v, o, s) => Math.abs((v - o) / s - Math.round((v - o) / s)) < 1e-6;
/** Écran (px de la scène) ↔ page, par `data-camera` (« zoom,tx,ty »). */
async function camera(page) {
  const [zoom, tx, ty] = ((await attr(page, "data-camera")) ?? "").split(",").map(Number);
  return { toScreen: (x, y) => [x * zoom + tx, y * zoom + ty], zoom };
}
async function rectAt(env, from, to) {
  const { page, cdp } = env;
  await useTool(page, "doigt", "rect");
  await touchDrag(page, cdp, from, to, { steps: 8 });
}
const rects = (els) => els.filter((e) => e.kind === "shape" && e.shape.shape === "rect");

async function openZoneTool(page, mode) {
  if (mode === "doigt") {
    await press(page, "doigt", item("class-tools"));
    await page.locator("[data-class-tools]").waitFor({ state: "visible", timeout: 15000 });
    await tapSel(page, '[data-class-tab="maths"]');
    await tapSel(page, '[data-class-tool="grid-zone"]');
  } else {
    await focusStage(page);
    await page.keyboard.press("ControlOrMeta+Shift+O");
    await page.locator("[data-class-tools]").waitFor({ state: "visible", timeout: 15000 });
    await page.locator('[data-class-tab="maths"]').focus();
    await page.keyboard.press("Enter");
    await page.locator('[data-class-tool="grid-zone"]').focus();
    await page.keyboard.press("Enter");
  }
  await until(async () => (await attr(page, "data-tool")) === "grid-zone", 10000, "outil Zone quadrillée");
}

/** S1 : zone au doigt, rectangle dedans aimanté, dehors brut. */
async function s1(env, tag) {
  const { page, cdp, tmp } = env;
  await openZoneTool(page, "doigt");
  // À droite du panneau d'options (ouvert à gauche avec l'outil).
  await touchDrag(page, cdp, [640, 200], [1140, 520], { steps: 10 });
  await until(async () => (await attr(page, "data-tool")) === "select", 10000, "la Sélection reprend la main");
  let els = readState(await saveAs(page, tmp, `${env.nom}-s1.roomboard`));
  const [z] = zonesOf(els);
  check(tag, zonesOf(els).length === 1 && z.kind === "squares", `une zone posée, « Grands carreaux » (pas ${z?.sx.toFixed(2)})`);
  await page.screenshot({ path: join(SHOTS, `${env.nom}-1-zone.png`) });
  const cam = await camera(page);
  // Dedans : départ et arrivée à un tiers de case d'un nœud.
  const near = (i, j) => cam.toScreen(z.x0 + (i + 0.3) * z.sx, z.y0 + (j + 0.3) * z.sy);
  await rectAt(env, near(1, 1), near(4, 3));
  // Dehors : à droite de la zone, page sans grille.
  const [ox, oy] = cam.toScreen(z.x1 + 2.37 * z.sx, z.y0 + 0.41 * z.sy);
  await rectAt(env, [ox, oy], [ox + 1.7 * z.sx * cam.zoom, oy + 1.3 * z.sx * cam.zoom]);
  els = readState(await saveAs(page, tmp, `${env.nom}-s1-traits.roomboard`));
  const inside = rects(els).find((r) => cornersOf(r)[0][0] < z.x1);
  const outside = rects(els).find((r) => cornersOf(r)[0][0] > z.x1);
  const onNodes = (r) => cornersOf(r).every(([x, y]) => onStep(x, z.x0, z.sx) && onStep(y, z.y0, z.sy));
  check(tag, inside !== undefined && onNodes(inside), `rectangle dedans : coins sur les nœuds de la zone (${JSON.stringify(cornersOf(inside ?? { transform: [1, 0, 0, 1, 0, 0], shape: { w: 0, h: 0 } }).map((p) => p.map((v) => v.toFixed(1))))})`);
  check(tag, outside !== undefined && !onNodes(outside), "rectangle dehors (page sans grille) : coins bruts");
  await page.screenshot({ path: join(SHOTS, `${env.nom}-2-trace-dedans-dehors.png`) });
  return z;
}

/** S2 : quadrillage « Pointé » par le panneau, Ctrl+Z. */
async function s2(env, tag, z) {
  const { page, cdp, tmp } = env;
  await useTool(page, "doigt", "select");
  const cam = await camera(page);
  const [cx, cy] = cam.toScreen(z.x0 + 0.5 * z.sx, z.y1 - 0.5 * z.sy);
  const box = await stageBox(page);
  await tapAt(page, box.x + cx, box.y + cy);
  await until(async () => (await page.locator('[data-section="zone-grid"]').count()) > 0, 10000, "section « Quadrillage » montrée");
  const tiles = await page.$$eval('[data-section="zone-grid"] [role="radio"]', (els) => els.map((e) => e.getBoundingClientRect().height));
  check(tag, tiles.length === 9 && tiles.every((h) => h >= 48), `« Quadrillage » : 9 modèles, cibles de 48 px au moins (${tiles.map((h) => Math.round(h)).join(", ")})`);
  await tapSel(page, '[data-section="zone-grid"] [data-choice="pointe"]');
  await until(async () => zonesOf(readState(await saveAs(page, tmp, `${env.nom}-s2-w.roomboard`)))[0]?.kind === "dots", 10000, "zone en « Pointé »");
  const els = readState(await saveAs(page, tmp, `${env.nom}-s2.roomboard`));
  const [p] = zonesOf(els);
  check(tag, p.kind === "dots" && Math.abs(p.x0 - z.x0) < 1e-6 && Math.abs(p.x1 - z.x1) < 1e-6, "« Pointé » : même boîte, quadrillage changé");
  await page.screenshot({ path: join(SHOTS, `${env.nom}-3-pointe.png`) });
  await focusStage(page);
  await page.keyboard.press("ControlOrMeta+z");
  await frames(page);
  const back = zonesOf(readState(await saveAs(page, tmp, `${env.nom}-s2-z.roomboard`)));
  check(tag, back.length === 1 && back[0].kind === "squares", "Ctrl+Z : de nouveau « Grands carreaux », une seule zone");
  void cdp;
  return back[0];
}

/** S3 : déplacer, agrandir ; cases de même taille ; aimant qui suit. */
async function s3(env, tag, z) {
  const { page, cdp, tmp } = env;
  await useTool(page, "doigt", "select");
  let cam = await camera(page);
  const from = cam.toScreen(z.x0 + 0.5 * z.sx, z.y0 + 4.5 * z.sy);
  await touchDrag(page, cdp, from, [from[0] + 60, from[1] + 40], { steps: 10 });
  let [m] = zonesOf(readState(await saveAs(page, tmp, `${env.nom}-s3-move.roomboard`)));
  check(tag, Math.abs(m.x0 - z.x0) > 10 && Math.abs(m.x1 - m.x0 - (z.x1 - z.x0)) < 1e-6, `zone déplacée (${(m.x0 - z.x0).toFixed(1)}, ${(m.y0 - z.y0).toFixed(1)}), même taille`);
  // Poignée du coin bas droit : la zone est choisie (elle vient d'être glissée).
  cam = await camera(page);
  const corner = cam.toScreen(m.x1, m.y1);
  await touchDrag(page, cdp, corner, [corner[0] + 2 * m.sx * cam.zoom, corner[1] + 1 * m.sy * cam.zoom], { steps: 10 });
  const els = readState(await saveAs(page, tmp, `${env.nom}-s3-resize.roomboard`));
  const [r] = zonesOf(els);
  check(tag, r.x1 - r.x0 > m.x1 - m.x0 + m.sx && Math.abs(r.sx - m.sx) < 1e-9, `zone agrandie (${(r.x1 - r.x0).toFixed(0)} × ${(r.y1 - r.y0).toFixed(0)}), cases de même taille (${r.sx.toFixed(2)})`);
  await page.screenshot({ path: join(SHOTS, `${env.nom}-4-agrandie.png`) });
  // Dans la part ajoutée : l'aimant suit la zone (nœuds comptés depuis son nouveau coin).
  cam = await camera(page);
  const n = Math.floor((r.x1 - r.x0) / r.sx);
  const a = cam.toScreen(r.x0 + (n - 2 + 0.3) * r.sx, r.y0 + 1.3 * r.sy);
  const b = cam.toScreen(r.x0 + (n - 1 + 0.3) * r.sx, r.y0 + 2.3 * r.sy);
  const before = rects(els).length;
  await rectAt(env, a, b);
  const after = readState(await saveAs(page, tmp, `${env.nom}-s3-trace.roomboard`));
  const last = rects(after).find((x) => !rects(els).some((y) => y.id === x.id));
  check(tag, rects(after).length === before + 1 && cornersOf(last).every(([x, y]) => onStep(x, r.x0, r.sx) && onStep(y, r.y0, r.sy)), "rectangle dans la part ajoutée : coins sur les nœuds de la zone déplacée");
  return r;
}

/** S4 : grille de page dehors, zone dedans. */
async function s4(env, tag, z) {
  const { page, tmp } = env;
  await clickItem(page, "grid");
  await page.locator('[data-grille="gallery"]').first().waitFor({ state: "visible", timeout: 15000 });
  await tapSel(page, '#grille [data-choice="petits-carreaux"]');
  await gridFine(page);
  await page.click('#grille [data-grille="snap"]'); // OT70 : un modèle choisi n'allume plus l'aimant
  await tapSel(page, '[data-grille="apply"]');
  await page.locator("#grille").waitFor({ state: "detached", timeout: 15000 });
  const file = await saveAs(page, tmp, `${env.nom}-s4-grille.roomboard`);
  const r = spawnSync("node", [BIN, "state", file], { encoding: "utf8" });
  const grid = JSON.parse(r.stdout.split("\n").find((l) => l !== "")).pages[0].page.grid;
  const ps = grid.levels[0].spacingX;
  const cam = await camera(page);
  // Dehors, sous la zone.
  const a = cam.toScreen(z.x0 + 0.3 * ps, z.y1 + 3.3 * ps);
  const b = cam.toScreen(z.x0 + 6.4 * ps, z.y1 + 5.2 * ps);
  const before = rects(readState(file)).map((x) => x.id);
  await rectAt(env, a, b);
  const els = readState(await saveAs(page, tmp, `${env.nom}-s4.roomboard`));
  const added = rects(els).find((x) => !before.includes(x.id));
  check(tag, added !== undefined && cornersOf(added).every(([x, y]) => onStep(x, 0, ps) && onStep(y, 0, ps)), `dehors : coins sur la grille de page « Petits carreaux » (pas ${ps.toFixed(2)})`);
  const inZone = rects(els).filter((x) => cornersOf(x)[0][0] > z.x0 && cornersOf(x)[0][0] < z.x1 && cornersOf(x)[0][1] < z.y1 && cornersOf(x)[0][1] > z.y0);
  check(tag, inZone.length >= 1 && inZone.every((x) => cornersOf(x).every(([X, Y]) => onStep(X, z.x0, z.sx) && onStep(Y, z.y0, z.sy))), "dedans : les rectangles gardent les nœuds de la zone");
  await page.screenshot({ path: join(SHOTS, `${env.nom}-5-grille-de-page.png`) });
  return file;
}

/** S5 : rouvrir, export PDF. */
async function s5(env, tag, file) {
  const { page, tmp } = env;
  const z0 = zonesOf(readState(file));
  const n = await page.locator('[role="tab"][data-tab]').count();
  const chooser = page.waitForEvent("filechooser");
  await focusStage(page);
  await page.keyboard.press("ControlOrMeta+o");
  await (await chooser).setFiles(file);
  await until(async () => (await page.locator('[role="tab"][data-tab]').count()) === n + 1, 15000, "fichier rouvert");
  await frames(page);
  const z1 = zonesOf(readState(await saveAs(page, tmp, `${env.nom}-s5-rouvert.roomboard`)));
  check(tag, JSON.stringify(z1.map((z) => z.zone)) === JSON.stringify(z0.map((z) => z.zone)) && z1.length === 1 && Math.abs(z1[0].x1 - z0[0].x1) < 1e-6, "rouvert : la zone, sa boîte et son quadrillage à l'identique");
  const dl = page.waitForEvent("download");
  await clickItem(page, "export-pdf");
  const pdf = join(tmp, `${env.nom}.pdf`);
  await (await dl).saveAs(pdf);
  const root = join(tmp, `${env.nom}-pdf`);
  const r = spawnSync("pdftoppm", ["-r", "144", "-f", "1", "-l", "1", "-singlefile", pdf, root], { encoding: "utf8" });
  if (r.status !== 0) throw new Echec(`${tag} : pdftoppm ${r.stderr.slice(0, 200)}`);
  const buf = readFileSync(`${root}.ppm`);
  const m = /^P6\s+(\d+)\s+(\d+)\s+255\s/.exec(buf.subarray(0, 40).toString("latin1"));
  const [w, h] = [Number(m[1]), Number(m[2])];
  const data = buf.subarray(m[0].length);
  // Page de 1920 unités sur `w` pixels : la boîte de la zone dans l'image du PDF.
  const k = w / 1920;
  const z = z0[0];
  let inZone = 0;
  let outZone = 0;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = (y * w + x) * 3;
    if (Math.abs(data[i] - ZONE_COLOR[0]) >= 24 || Math.abs(data[i + 1] - ZONE_COLOR[1]) >= 24 || Math.abs(data[i + 2] - ZONE_COLOR[2]) >= 24) continue;
    if (x >= z.x0 * k - 1 && x <= z.x1 * k + 1 && y >= z.y0 * k - 1 && y <= z.y1 * k + 1) inZone++;
    else outZone++;
  }
  check(tag, inZone > 200, `export PDF : les lignes de la zone sont dans la page (${inZone} points de sa couleur dans sa boîte ; ${outZone} dehors, grille de page)`);
}

async function passe(browser, base, nom, size, tmp) {
  const env = { ...(await newPage(browser, base, { scale: 2, size })), nom, tmp };
  const tag = `S1-S5 ${nom}`;
  try {
    const z = await s1(env, tag);
    const back = await s2(env, tag, z);
    const r = await s3(env, tag, back);
    const file = await s4(env, tag, r);
    await s5(env, tag, file);
    const etat = (await env.page.locator("#etat").textContent()) ?? "";
    check(nom, etat === "", `aucun refus du moteur affiché (« ${etat} »)`);
    env.dialogs = env.dialogs.filter((d) => !/^PDF exporté/.test(d));
    check(nom, env.errors.length === 0 && env.dialogs.length === 0, `aucune erreur de page, aucune boîte de dialogue ${env.errors.concat(env.dialogs).slice(0, 3).join(" ; ")}`);
  } finally {
    await env.ctx.close();
  }
}

/** iPad : la zone depuis la boîte de la grille, au doigt. */
async function passeIpad(browser, base, tmp) {
  const env = { ...(await newPage(browser, base, { scale: 2, size: { width: 820, height: 1180 } })), nom: "ipad", tmp };
  const tag = "iPad";
  try {
    const { page, cdp } = env;
    await clickItem(page, "grid");
    await page.locator('[data-grille="zone"]').waitFor({ state: "visible", timeout: 15000 });
    const zb = await page.locator('[data-grille="zone"]').boundingBox();
    check(tag, zb.height >= 48, `bouton « Zone quadrillée » de la boîte de la grille : ${Math.round(zb.height)} px de haut`);
    await tapSel(page, '#grille [data-choice="seyes"]');
    await tapSel(page, '[data-grille="zone"]');
    await until(async () => (await attr(page, "data-tool")) === "grid-zone", 10000, "outil Zone quadrillée depuis la boîte de la grille");
    const box = await stageBox(page);
    await touchDrag(page, cdp, [box.width - 380, 640], [box.width - 40, 900], { steps: 10 });
    await until(async () => (await attr(page, "data-tool")) === "select", 10000, "la Sélection reprend la main");
    const els = readState(await saveAs(page, tmp, "ipad.roomboard"));
    const [z] = zonesOf(els);
    check(tag, z?.kind === "seyes", "zone posée au doigt avec le modèle montré dans la boîte (Seyès)");
    await page.screenshot({ path: join(SHOTS, "ipad-1-zone-seyes.png") });
    check(tag, env.errors.length === 0, `aucune erreur de page ${env.errors.slice(0, 2).join(" ; ")}`);
  } finally {
    await env.ctx.close();
  }
}

/** Clavier seul. */
async function passeClavier(browser, base, tmp) {
  const env = { ...(await newPage(browser, base, { scale: 2, size: { width: 1600, height: 1000 } })), nom: "clavier", tmp };
  const tag = "clavier";
  try {
    const { page } = env;
    await openZoneTool(page, "clavier");
    await focusStage(page);
    await page.keyboard.press("Enter");
    await until(async () => (await attr(page, "data-tool")) === "select", 10000, "Entrée pose la zone, la Sélection reprend la main");
    let [z] = zonesOf(readState(await saveAs(page, tmp, "clavier-1.roomboard")));
    check(tag, z !== undefined && Math.abs((z.x1 - z.x0) / z.sx - 8) < 1e-6 && Math.abs((z.y1 - z.y0) / z.sy - 5) < 1e-6, "Entrée : une zone de 8 × 5 cases");
    const radio = page.locator('[data-section="zone-grid"] [role="radio"][tabindex="0"]');
    await radio.waitFor({ state: "visible", timeout: 10000 });
    await radio.focus();
    await page.keyboard.press("ArrowRight");
    await page.keyboard.press("Enter");
    await until(async () => zonesOf(readState(await saveAs(page, tmp, "clavier-w.roomboard")))[0]?.kind === "seyes", 10000, "flèche : Seyès");
    const focus = await until(() => page.evaluate(() => document.activeElement?.getAttribute("data-choice") ?? null), 5000, "focus rendu à la galerie");
    check(tag, focus === "seyes", "flèche → puis Entrée dans « Quadrillage » : Seyès, le focus reste sur le modèle choisi");
    await page.screenshot({ path: join(SHOTS, "clavier-1-seyes.png") });
    await focusStage(page);
    await page.keyboard.press("ControlOrMeta+z");
    await frames(page);
    [z] = zonesOf(readState(await saveAs(page, tmp, "clavier-2.roomboard")));
    check(tag, z?.kind === "squares", "Ctrl+Z : de nouveau « Grands carreaux »");
    await page.keyboard.press("ControlOrMeta+z");
    await frames(page);
    check(tag, zonesOf(readState(await saveAs(page, tmp, "clavier-3.roomboard"))).length === 0, "Ctrl+Z encore : la zone disparaît");
    check(tag, env.errors.length === 0, `aucune erreur de page ${env.errors.slice(0, 2).join(" ; ")}`);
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
  if (!existsSync(join(dist, "index.html")) || !existsSync(BIN)) {
    console.error(`${LABEL} : préparation impossible — construire le web (${dist}) et la CLI (${BIN})`);
    return 2;
  }
  if (spawnSync("pdftoppm", ["-v"], { encoding: "utf8" }).error) {
    console.error(`${LABEL} : outil absent — pdftoppm`);
    return 2;
  }
  const tmp = mkdtempSync(join(tmpdir(), "ok25-zone-"));
  const server = await serve({ dist, headers: { "content-security-policy": coqueCsp() } });
  let browser = null;
  try {
    browser = await pw.chromium.launch({ args: ["--no-sandbox"] });
    const base = `http://127.0.0.1:${server.address().port}`;
    await passe(browser, base, "bureau", { width: 1600, height: 1000 }, tmp);
    await passeClavier(browser, base, tmp);
    await passeIpad(browser, base, tmp);
    console.log(`${LABEL} : ${verifs} vérifications`);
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
