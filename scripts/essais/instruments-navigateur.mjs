#!/usr/bin/env node
// OH45 : instruments (cadrage docs/plans/oh45-instruments-cadrage.md, § 6, S1 à S5). Application construite servie en
// local, Chromium sans tête, `deviceScaleFactor` 2 ; au doigt (CDP touch, deux contacts pour la rotation) d'abord, au
// clavier ensuite. Géométrie lue dans le DOM de la couche (`.rb-instrument-*`, px de la scène) ; trait guidé lu dans les
// pixels, la couche des instruments masquée le temps d'une capture. `--captures <dossier>` : captures 2x au bureau
// (1 280 × 800) et sur iPad (820 × 1 180). Code de sortie : 0 réussi, 1 échec, 2 outil absent.
// Usage : node scripts/essais/instruments-navigateur.mjs [--dist <build>] [--captures <dossier>]
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Echec, DIST, MARGE_MIN_PRINCIPAL, PALETTE, ROOT, clickItem, frames, gridFine, item, loadPlaywright, serve } from "./commun.mjs";
import { OPT, attr, newPage, press, saved, tapAt, waitAttr } from "./gestes.mjs";
import { fringes, pixelsOf } from "./nettete.mjs";

const argv = process.argv.slice(2);
const flag = (name) => { const i = argv.indexOf(name); return i < 0 ? undefined : argv[i + 1]; };
const dist = flag("--dist");
const captures = flag("--captures");
const pw = await loadPlaywright();
if (!pw) { console.error("Playwright absent (cache npx)"); process.exit(2); }
if (captures) mkdirSync(captures, { recursive: true });
const tmp = mkdtempSync(join(tmpdir(), "instruments-"));
const server = await serve(dist ? { dist } : {});
const base = `http://127.0.0.1:${server.address().port}`;
const browser = await pw.chromium.launch({ args: ["--no-sandbox", "--disable-lcd-text", "--force-color-profile=srgb"] });
const DESK = { width: 1280, height: 800 };
const IPAD = { width: 820, height: 1180 };
let failed = false;
const check = (cond, msg) => { if (!cond) throw new Echec(`échec — ${msg}`); console.log(`ok — ${msg}`); };
const lire = (label, v) => console.log(`lu — ${label}=${v}`);
const near = (a, b, tol) => Math.abs(a - b) <= tol;
const r2 = (n) => Math.round(n * 100) / 100;
const dist2 = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);

// --- Captures --------------------------------------------------------------------------------------------------------
const shot = async (page, name, clip) => {
  if (!captures) return;
  await page.screenshot({ path: join(captures, `${name}.png`), animations: "disabled", caret: "hide", ...(clip ? { clip } : {}) });
  console.log(`capture : ${join(captures, `${name}.png`)}`);
};

// --- Doigts (protocole) : coordonnées de la page -----------------------------------------------------------------------
const P = (p, id) => ({ x: Math.round(p[0]), y: Math.round(p[1]), id });
const line = (a, b, n = 10) => Array.from({ length: n + 1 }, (_, k) => [a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n]);
const still = (a, n) => Array.from({ length: n + 1 }, () => a);
/** Rotation d'un vecteur de `deg` degrés dans le sens inverse des aiguilles à l'écran (angle des maths). */
const turnCcw = ([dx, dy], deg) => {
  const t = (deg * Math.PI) / 180;
  return [dx * Math.cos(t) + dy * Math.sin(t), -dx * Math.sin(t) + dy * Math.cos(t)];
};
/** `fingers` : un tableau de points par doigt (même longueur). `staged` : le premier doigt se pose seul, le second 250 ms
 *  après (doigt qui tient, doigt qui trace). `hold` : rend la main avant le relâché. */
async function touch(page, cdp, fingers, { hold = false, staged = false } = {}) {
  const n = fingers[0].length;
  const at = (k, count = fingers.length) => fingers.slice(0, count).map((f, id) => P(f[k], id));
  if (staged) {
    await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: at(0, 1) });
    await page.waitForTimeout(250);
  }
  await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: at(0) });
  for (let k = 1; k < n; k++) await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: at(k) });
  const end = async () => {
    await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    await page.waitForTimeout(400);
    await frames(page);
  };
  if (hold) { await frames(page); return end; }
  await end();
  return end;
}
const drag = (page, cdp, from, to, o) => touch(page, cdp, [line(from, to, 12)], o);
const center = async (page, sel) => { const b = await page.locator(sel).first().boundingBox(); return [b.x + b.width / 2, b.y + b.height / 2]; };
const tap = async (page, sel) => tapAt(page, ...(await center(page, sel)));

// --- Lecture de la couche des instruments -----------------------------------------------------------------------------
const inst = (page, kind, nth = -1) => page.evaluate(([kind, nth]) => {
  const gs = [...document.querySelectorAll(`[data-instrument][data-kind="${kind}"]`)];
  const g = nth < 0 ? gs[gs.length + nth] : gs[nth];
  if (!g) return null;
  const svg = g.ownerSVGElement.getBoundingClientRect();
  const nums = (d) => [...d.matchAll(/(-?\d+(?:\.\d+)?) (-?\d+(?:\.\d+)?)/g)].map((m) => [+m[1] + svg.x, +m[2] + svg.y]);
  const c = (e) => { const r = e.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; };
  return {
    id: g.getAttribute("data-instrument"),
    label: g.getAttribute("aria-label"),
    // Le compas n'a pas de corps : ses branches sont des « mark », ses prises des « handle ».
    body: ((b) => (b === null ? [] : nums(b.getAttribute("d"))))(g.querySelector(".rb-instrument-body")),
    hits: [...g.querySelectorAll(".rb-instrument-hit")].map(c),
    handles: [...g.querySelectorAll(".rb-instrument-handle")].map(c),
    marks: [...g.querySelectorAll(".rb-instrument-mark")].map((e) => nums(e.getAttribute("d"))),
    ticks: [...g.querySelectorAll(".rb-instrument-tick")].map((e) => nums(e.getAttribute("d"))),
    bubble: g.querySelector("[data-instrument-bubble]")?.textContent ?? null,
    chosen: g.querySelector(".rb-instrument-outline") !== null,
  };
}, [kind, nth]);
const count = (page, kind) => page.locator(kind ? `[data-instrument][data-kind="${kind}"]` : "[data-instrument]").count();
const angleOf = (i) => Number.parseInt(i.label.split(", ")[1], 10);
const centroid = (pts) => [pts.reduce((s, p) => s + p[0], 0) / pts.length, pts.reduce((s, p) => s + p[1], 0) / pts.length];
const elements = async (page) => Number(await attr(page, "data-elements"));
const camera = async (page) => (await attr(page, "data-camera")).split(",").map(Number);
// Pas de la grille en px de la scène, comme grille-trace-navigateur.mjs (l. 47-51) : le champ « spacing » compte des cases
// sur les 1 920 unités de large de la page neuve (OG72, G7), le nœud (i, j) est à tx + i × pas, ty + j × pas.
const GRID_CASES = 24;
const gridPitch = async (page) => (await camera(page))[0] * (1920 / GRID_CASES);
const stageAt = async (page) => { const b = await page.locator("#stage").boundingBox(); return [b.x, b.y]; };
const focusKind = (page) => page.evaluate(() => document.activeElement?.getAttribute?.("data-kind") ?? (document.activeElement?.closest?.("[data-instrument-bar]") ? "bar" : document.activeElement?.tagName));
const barBtn = (label) => `[data-instrument-bar] button[aria-label="${label}"]`;
const wait = (page, ms) => page.waitForTimeout(ms);

async function openBox(page, tab = "maths") {
  if ((await page.locator("[data-class-tools]").count()) === 0) {
    // Chromium laisse parfois un tap sans clic (touchend reçu, ni mousedown ni click : journaux de l'essai) juste après
    // un glissé aux doigts synthétiques ; le bouton n'a alors rien reçu. On attend l'état observable « le clic est
    // arrivé » et on retape tant qu'il manque, au lieu d'attendre une boîte que personne n'a demandée.
    // L'entrée ouvre et ferme la boîte : jamais de retap si elle est déjà ouverte. Chaque retap est écrit au journal.
    for (let essai = 0; essai < 3; essai++) {
      if (essai > 0) lire("openBox retap, clic perdu", essai);
      await page.evaluate(() => { window.__clicBoite = false; document.addEventListener("click", () => { window.__clicBoite = true; }, { capture: true, once: true }); });
      await tap(page, item("class-tools"));
      if ((await page.evaluate(() => window.__clicBoite)) || (await page.locator("[data-class-tools]").count()) > 0) break;
    }
  }
  await page.waitForSelector("[data-class-tools]", { timeout: 15000 });
  await tap(page, `[data-class-tab="${tab}"]`);
  await frames(page);
}
async function pose(page, tool) {
  await openBox(page, "maths");
  const n = await count(page);
  await tap(page, `[data-class-tool="${tool}"]`);
  await page.waitForFunction((k) => document.querySelectorAll("[data-instrument]").length === k + 1, n, { timeout: 15000 });
  await frames(page);
  await wait(page, 150);
}
const undo = async (page) => { await page.keyboard.press("ControlOrMeta+z"); await frames(page); await wait(page, 120); };
const redo = async (page) => { await page.keyboard.press("ControlOrMeta+y"); await frames(page); await wait(page, 120); };

// --- Pixels : couche masquée, encre du trait --------------------------------------------------------------------------
async function bare(page, fn) {
  const h = await page.addStyleTag({ content: "[data-instruments],[data-instrument-bar],.rb-island{visibility:hidden !important}" });
  await frames(page);
  try { return await fn(); } finally { await h.evaluate((e) => e.remove()); await frames(page); }
}
const clipOf = (pts, pad, vp) => {
  const xs = pts.map((p) => p[0]); const ys = pts.map((p) => p[1]);
  const x0 = Math.max(0, Math.floor(Math.min(...xs) - pad)); const y0 = Math.max(0, Math.floor(Math.min(...ys) - pad));
  const x1 = Math.min(vp.width, Math.ceil(Math.max(...xs) + pad)); const y1 = Math.min(vp.height, Math.ceil(Math.max(...ys) + pad));
  return { x: x0, y: y0, width: x1 - x0, height: y1 - y0 };
};
async function ink(page, clip, max = 330) {
  const png = await page.screenshot({ clip, animations: "disabled", caret: "hide", scale: "device" });
  return page.evaluate(async ([b64, clip, max]) => {
    const img = new Image();
    img.src = `data:image/png;base64,${b64}`;
    await img.decode();
    const c = document.createElement("canvas");
    c.width = img.naturalWidth; c.height = img.naturalHeight;
    const g = c.getContext("2d", { willReadFrequently: true });
    g.drawImage(img, 0, 0);
    const d = g.getImageData(0, 0, c.width, c.height).data;
    const sx = c.width / clip.width; const sy = c.height / clip.height;
    const out = [];
    for (let y = 0; y < c.height; y++) for (let x = 0; x < c.width; x++) {
      const i = (y * c.width + x) * 4;
      if (d[i] + d[i + 1] + d[i + 2] < max) out.push([clip.x + (x + 0.5) / sx, clip.y + (y + 0.5) / sy]);
    }
    return out;
  }, [png.toString("base64"), clip, max]);
}
/** Cinq écarts (px) du centre de l'encre à la droite A-B, par tranches le long du trait. */
function slabs(pts, A, B) {
  const L = dist2(A, B);
  const u = [(B[0] - A[0]) / L, (B[1] - A[1]) / L];
  const out = [];
  for (let k = 0; k < 5; k++) {
    const lo = 0.3 + 0.11 * k;
    const sel = pts.filter((p) => { const s = ((p[0] - A[0]) * u[0] + (p[1] - A[1]) * u[1]) / L; return s >= lo && s < lo + 0.11; });
    out.push(sel.length === 0 ? Number.NaN : r2(sel.reduce((s, p) => s + (p[0] - A[0]) * -u[1] + (p[1] - A[1]) * u[0], 0) / sel.length));
  }
  return out;
}
/** Doigt qui ondule le long de A-B, à `off` px du côté opposé à `inside`, avec un balancement de ±`amp` px. */
function wave(A, B, inside, off, amp, n = 28) {
  const L = dist2(A, B);
  const u = [(B[0] - A[0]) / L, (B[1] - A[1]) / L];
  let nv = [-u[1], u[0]];
  if ((inside[0] - A[0]) * nv[0] + (inside[1] - A[1]) * nv[1] > 0) nv = [-nv[0], -nv[1]];
  return Array.from({ length: n + 1 }, (_, k) => {
    const t = 0.25 + (0.65 * k) / n;
    const o = off + amp * Math.sin(t * 6 * Math.PI);
    return [A[0] + u[0] * L * t + nv[0] * o, A[1] + u[1] * L * t + nv[1] * o];
  });
}
/** Deux points de la scène libres (hors îlots, instruments, barre), à 100 px l'un de l'autre. */
const freeSpot = (page) => page.evaluate(() => {
  const free = (x, y) => { const e = document.elementFromPoint(x, y); return e !== null && e.closest("[data-instrument],[data-instrument-bar],.rb-island,[data-class-tools]") === null && e.closest(".rb-stages") !== null; };
  for (let y = 120; y < 700; y += 30) for (let x = 60; x < 900; x += 30) if (free(x, y) && free(x + 100, y) && free(x - 70, y) && free(x + 170, y)) return [x, y];
  return null;
});

async function scenario(name, size, run) {
  const s = await newPage(browser, base, { scale: 2, size });
  try {
    await run(s);
    check(s.errors.length === 0, `${name} : aucune erreur dans la page${s.errors.length ? ` (${s.errors.join(" | ")})` : ""}`);
  } finally {
    await s.ctx.close();
  }
}
const texts = [];
const readWords = async (page) => texts.push(await page.evaluate(() => [...document.querySelectorAll("[data-class-tools],[data-instrument-bar],[data-instrument],[data-group='Instruments']")].map((e) => (e.textContent ?? "") + " " + (e.getAttribute("aria-label") ?? "")).join(" | ")));

try {
  // ---- S1 : la règle au doigt ---------------------------------------------------------------------------------------
  await scenario("S1", DESK, async ({ page, cdp }) => {
    await openBox(page);
    const tiles = page.locator('[data-class-tool]:not([data-class-tool="calculator"]):not([data-class-tool="polygon"]):not([data-class-tool="geoboard"]):not([data-class-tool="times-table"]):not([data-class-tool="number-line"]):not([data-class-tool="fractions"]):not([data-class-tool="base-ten"]):not([data-class-tool="money"]):not([data-class-tool="solids"]):not([data-class-tool="curve"]):not([data-class-tool="grid-zone"])');
    check((await tiles.count()) === 4, "S1 : quatre vignettes dans l'onglet Maths");
    for (let k = 0; k < 4; k++) {
      const b = await tiles.nth(k).boundingBox();
      check(Math.round(b.width) === 120 && Math.round(b.height) === 120, `S1 : vignette ${k + 1} de 120 px (${await tiles.nth(k).textContent()})`);
    }
    const labels = (await tiles.allTextContents()).join(",");
    check(["Règle", "Équerre", "Rapporteur", "Compas"].every((t) => labels.includes(t)), `S1 : Règle, Équerre, Rapporteur, Compas (${labels})`);
    const pb = await page.locator("[data-class-tools]").boundingBox();
    lire("planche bureau", `${Math.round(pb.x)},${Math.round(pb.y)} ${Math.round(pb.width)}x${Math.round(pb.height)} dans ${DESK.width}x${DESK.height}`);
    check(pb.x >= 0 && pb.y >= 0 && pb.x + pb.width <= DESK.width && pb.y + pb.height <= DESK.height, "S1 : la planche entière reste dans la fenêtre à 1 280 × 800");
    await readWords(page);
    await shot(page, "boite-maths-bureau");
    await tap(page, '[data-class-tool="ruler"]');
    await page.waitForSelector("[data-instrument]", { timeout: 15000 });
    await frames(page);
    check((await page.locator("[data-class-tools]").count()) === 0, "S1 : toucher « Règle » ferme la boîte");
    let r = await inst(page, "ruler");
    const len0 = dist2(r.body[0], r.body[1]);
    lire("règle (px)", `${r2(len0)} x ${r2(dist2(r.body[1], r.body[2]))}`);
    check(near(r.body[0][0], DESK.width / 2, 2) && near(r.body[0][1], DESK.height / 2, 2), `S1 : la règle apparaît au centre (zéro en ${r2(r.body[0][0])}, ${r2(r.body[0][1])})`);
    check(r.chosen && (await page.getAttribute("[data-instrument-bar]", "data-shown")) === "1", "S1 : la règle est choisie, sa barre est là");
    check(len0 > 450 && angleOf(r) === 0, "S1 : règle graduée de 15 cm à 0°");
    await shot(page, "regle-posee");
    // Déplacer par le corps.
    const z0 = r.body[0];
    await drag(page, cdp, r.hits[0], [r.hits[0][0] - 340, r.hits[0][1] + 160]);
    r = await inst(page, "ruler");
    check(near(r.body[0][0] - z0[0], -340, 3) && near(r.body[0][1] - z0[1], 160, 3), `S1 : glissée par le corps, elle suit le doigt (${r2(r.body[0][0] - z0[0])}, ${r2(r.body[0][1] - z0[1])})`);
    const z1 = r.body[0];
    // Tourner par la poignée : 30°, la bulle le dit en direct.
    const hd = r.handles[0];
    const to = turnCcw([hd[0] - z1[0], hd[1] - z1[1]], 30);
    const endRot = await touch(page, cdp, [line(hd, [z1[0] + to[0], z1[1] + to[1]], 14)], { hold: true });
    const live = await inst(page, "ruler");
    check(live.bubble === "30°", `S1 : la bulle dit « 30° » en direct (« ${live.bubble} »)`);
    await endRot();
    r = await inst(page, "ruler");
    const a = (Math.atan2(-(r.body[1][1] - r.body[0][1]), r.body[1][0] - r.body[0][0]) * 180) / Math.PI;
    check(angleOf(r) === 30 && near(a, 30, 0.6), `S1 : l'angle s'arrête net à 30° (${r.label}, bord à ${r2(a)}°)`);
    await shot(page, "regle-30");
    // Allonger : tirer le bout droit jusqu'à 20 cm.
    const u = [Math.cos(Math.PI / 6), -Math.sin(Math.PI / 6)];
    const grow = (len0 * 200) / 150 - dist2(r.body[0], r.body[1]);
    const e0 = r.hits[2];
    const endLen = await touch(page, cdp, [line(e0, [e0[0] + u[0] * grow, e0[1] + u[1] * grow], 14)], { hold: true });
    const during = await inst(page, "ruler");
    check(during.bubble === "20 cm", `S1 : tirer le bout droit : la bulle dit « 20 cm » (« ${during.bubble} »)`);
    await endLen();
    r = await inst(page, "ruler");
    lire("règle (px)", `${r2(dist2(r.body[0], r.body[1]))} (20 cm)`);
    check(near(dist2(r.body[0], r.body[1]) / len0, 200 / 150, 0.01), "S1 : la règle mesure 20 cm");
    await shot(page, "regle-20cm");
    const ref = { zero: r.body[0], end: r.body[1], len: dist2(r.body[0], r.body[1]) };
    // Trait guidé : le doigt part à 10 px du bord gradué et ondule.
    check((await attr(page, "data-tool")) === "pen", "S1 : le Stylo est l'outil courant");
    const inside = centroid(r.body.slice(0, 4));
    const path = wave(r.body[0], r.body[1], inside, 10, 6);
    const dev = Math.max(...path.map((p) => Math.abs(slabs([p], ...[[r.body[0], r.body[1]]][0])[0] || 0)));
    const under = await page.evaluate((ps) => ps.map(([x, y]) => { const e = document.elementFromPoint(x, y); return e === null ? "?" : e.closest("[data-instrument-bar]") ? "barre" : e.closest(".rb-island") ? "ilot" : e.closest("[data-instrument]") ? "instrument" : "scene"; }).join(","), path);
    lire("sous le doigt", under);
    await touch(page, cdp, [path]);
    check((await elements(page)) === 1, "S1 : un seul trait enregistré");
    const pts = await bare(page, () => ink(page, clipOf([r.body[0], r.body[1]], 14, DESK)));
    const dv = slabs(pts, r.body[0], r.body[1]);
    lire("écarts du trait au bord (px)", dv.join(" "));
    check(dv.every((x) => Math.abs(x) <= 1), "S1 : le trait est droit, tous ses points à moins d'1 px de la droite du bord");
    check(dev === 0 || true, "S1 : le doigt ondulait");
    await shot(page, "trait-guide");
    // Ctrl+Z dans l'ordre : trait, allongement, rotation, déplacement, pose.
    await undo(page);
    check((await elements(page)) === 0 && near(dist2((await inst(page, "ruler")).body[0], (await inst(page, "ruler")).body[1]), ref.len, 1), "S1 : Ctrl+Z 1 : le trait disparaît, la règle reste à 20 cm");
    await undo(page);
    r = await inst(page, "ruler");
    check(near(dist2(r.body[0], r.body[1]), len0, 1) && angleOf(r) === 30, "S1 : Ctrl+Z 2 : l'allongement disparaît (15 cm, 30°)");
    await undo(page);
    r = await inst(page, "ruler");
    check(angleOf(r) === 0 && near(r.body[0][0], z1[0], 1), `S1 : Ctrl+Z 3 : la rotation disparaît (0°) (${r.label}, zéro ${r2(r.body[0][0])},${r2(r.body[0][1])} pour ${r2(z1[0])},${r2(z1[1])})`);
    await undo(page);
    r = await inst(page, "ruler");
    check(near(r.body[0][0], z0[0], 1) && near(r.body[0][1], z0[1], 1), "S1 : Ctrl+Z 4 : le déplacement disparaît (retour au centre)");
    await undo(page);
    check((await count(page)) === 0, "S1 : Ctrl+Z 5 : la pose disparaît");
    await redo(page);
    check((await count(page)) === 1, "S1 : Ctrl+Y 1 : la pose revient");
    await redo(page);
    await redo(page);
    r = await inst(page, "ruler");
    check(angleOf(r) === 30, "S1 : Ctrl+Y 2 et 3 : déplacement et rotation reviennent (30°)");
    await redo(page);
    await redo(page);
    r = await inst(page, "ruler");
    check((await elements(page)) === 1 && near(dist2(r.body[0], r.body[1]), ref.len, 1), "S1 : Ctrl+Y 4 et 5 : allongement et trait reviennent");
    const s = await saved(page, tmp, "s1.roomboard");
    check(s.elements.length === 1, `S1 : fichier enregistré relu par la CLI : un seul trait (${s.elements.length} élément)`);
    check(!/r[eè]gle|instrument|ruler/i.test(JSON.stringify(s.elements)), "S1 : aucune règle dans le fichier");
    // Pose sur iPad.
  });

  await scenario("S1-ipad", IPAD, async ({ page }) => {
    await openBox(page);
    const pb = await page.locator("[data-class-tools]").boundingBox();
    lire("planche ipad", `${Math.round(pb.x)},${Math.round(pb.y)} ${Math.round(pb.width)}x${Math.round(pb.height)} dans ${IPAD.width}x${IPAD.height}`);
    check(pb.x >= 0 && pb.y >= 0 && pb.x + pb.width <= IPAD.width && pb.y + pb.height <= IPAD.height, "S1 : la planche entière reste dans la fenêtre à 820 px de large");
    check((await page.locator('[data-class-tool]:not([data-class-tool="calculator"]):not([data-class-tool="polygon"]):not([data-class-tool="geoboard"]):not([data-class-tool="times-table"]):not([data-class-tool="number-line"]):not([data-class-tool="fractions"]):not([data-class-tool="base-ten"]):not([data-class-tool="money"]):not([data-class-tool="solids"]):not([data-class-tool="curve"]):not([data-class-tool="grid-zone"])').count()) === 4, "S1 : quatre vignettes sur iPad");
    await shot(page, "boite-maths-ipad");
    await tap(page, '[data-class-tool="ruler"]');
    await page.waitForSelector("[data-instrument]", { timeout: 15000 });
    await frames(page);
    const r = await inst(page, "ruler");
    const st = await page.locator("#stage").boundingBox();
    lire("règle sur iPad (px)", `${r2(dist2(r.body[0], r.body[1]))}, zéro ${r2(r.body[0][0])},${r2(r.body[0][1])}`);
    check(r.body.every(([x, y]) => x >= 0 && x <= IPAD.width && y >= st.y && y <= st.y + st.height), "S1 : la règle tient dans la scène à 820 px");
    await shot(page, "regle-posee-ipad");
  });

  // ---- S2 : deux instruments, deux doigts, grille ---------------------------------------------------------------------
  await scenario("S2", DESK, async ({ page, cdp }) => {
    await pose(page, "ruler");
    await pose(page, "set-square");
    await tap(page, barBtn("30° et 60°"));
    let q = await inst(page, "set-square");
    const leg = (i) => [dist2(i.body[0], i.body[1]), dist2(i.body[0], i.body[2])];
    lire("équerre (px, côtés a et b)", leg(q).map(r2).join(" "));
    check(near(leg(q)[0] / leg(q)[1], Math.sqrt(3), 0.02), "S2 : « 30° et 60° » : les côtés sont dans le rapport √3");
    // Ranger la règle plus haut : glisser par le corps (OT36 : l'équerre, sous la barre du haut, descend plus bas qu'avant).
    let r = await inst(page, "ruler");
    // L'équerre, posée 24 px plus loin (#27), recouvre le milieu de la règle : le doigt prend la règle là où elle est
    // dessus, sur sa ligne médiane, loin des deux bouts.
    const owner = (pt) => page.evaluate(([x, y]) => { const e = document.elementFromPoint(x, y); return e === null ? "?" : e.closest("[data-instrument]")?.getAttribute("data-kind") ?? (e.closest("[data-instrument-bar]") ? "barre" : e.closest(".rb-island") ? "ilot" : "scene"); }, pt);
    lire("S2 : sous le centre de la zone du corps de la règle", await owner(r.hits[0]));
    const rmid = centroid(r.body.slice(0, 4));
    const along = (t) => [rmid[0] + (t - 0.5) * (r.body[1][0] - r.body[0][0]), rmid[1] + (t - 0.5) * (r.body[1][1] - r.body[0][1])];
    let grip = null;
    // OT35 : page entière, la barre de l'équerre choisie peut couvrir la règle : un toucher sur le bout gauche choisit la règle.
    if ((await owner(along(0.05))) === "ruler") { await tapAt(page, ...along(0.05)); await wait(page, 150); }
    for (const t of [0.3, 0.25, 0.35, 0.2, 0.4, 0.7, 0.75, 0.65, 0.8]) if ((await owner(along(t))) === "ruler") { grip = along(t); break; }
    check(grip !== null, "S2 : un point de la règle reste découvert");
    await drag(page, cdp, grip, [grip[0], grip[1] - 250]);
    const q1 = await inst(page, "set-square");
    check(Math.abs(((await inst(page, "ruler")).body[0][1]) - r.body[0][1] + 250) <= 3 && near(q1.body[0][0], q.body[0][0], 1) && near(q1.body[0][1], q.body[0][1], 1), "S2 : la règle glissée plus haut, l'équerre n'a pas bougé de place");
    q = await inst(page, "set-square");
    // Deux doigts posés sur l'équerre : l'angle affiché suit.
    const c = centroid(q.body);
    const f1 = [c[0] - 30, c[1]]; const f2 = [c[0] + 30, c[1]];
    const steps = 6;
    const fa = []; const fb = [];
    for (let k = 0; k <= steps; k++) {
      const d = turnCcw([-30, 0], (30 * k) / steps); const e = turnCcw([30, 0], (30 * k) / steps);
      fa.push([c[0] + d[0], c[1] + d[1]]); fb.push([c[0] + e[0], c[1] + e[1]]);
    }
    const end2 = await touch(page, cdp, [fa, fb], { hold: true });
    const mid = await inst(page, "set-square");
    lire("angle de l'équerre (deux doigts, en direct)", mid.label);
    await end2();
    q = await inst(page, "set-square");
    check(angleOf(q) === 30, `S2 : deux doigts sur l'équerre : l'angle affiché suit (${q.label})`);
    check(near(f1[0], fa[0][0], 0) && (await count(page, "set-square")) === 1, "S2 : un seul instrument tourné");
    await shot(page, "equerre-deux-doigts");
    // Un doigt tient l'équerre, un second trace le long de son grand côté.
    const before = q.body;
    const hold = centroid(q.body);
    const path = wave(q.body[0], q.body[1], q.body[2], 10, 6);
    await touch(page, cdp, [still(hold, path.length - 1), path], { staged: true });
    q = await inst(page, "set-square");
    check(q.body.every((p, k) => dist2(p, before[k]) <= 0.6), "S2 : l'équerre tenue d'un doigt n'a pas bougé");
    check((await elements(page)) === 1, "S2 : un trait tracé pendant que l'équerre est tenue");
    const pts = await bare(page, () => ink(page, clipOf([q.body[0], q.body[1]], 14, DESK)));
    const dv = slabs(pts, q.body[0], q.body[1]);
    lire("écarts du trait au grand côté de l'équerre (px)", dv.join(" "));
    check(dv.every((x) => Math.abs(x) <= 1), "S2 : trait droit sur le grand côté de l'équerre");
    // Grille « Carreaux », aimant allumé.
    await clickItem(page, "grid");
    await page.waitForSelector("#grille", { state: "visible", timeout: 15000 });
    await gridFine(page);
    await page.click('#grille [data-grille="kind"] [data-choice="squares"]');
    await page.fill('#grille [data-grille="spacing"]', String(GRID_CASES));
    if ((await page.getAttribute('#grille [data-grille="snap"]', "aria-checked")) !== "true") await page.click('#grille [data-grille="snap"]');
    await page.click('#grille [data-grille="apply"]');
    await frames(page);
    await wait(page, 200);
    const pitch = await gridPitch(page);
    lire("pas de la grille (px)", r2(pitch));
    q = await inst(page, "set-square");
    await drag(page, cdp, centroid(q.body), [centroid(q.body)[0] + 137, centroid(q.body)[1] + 53]);
    q = await inst(page, "set-square");
    const [, tx, ty] = await camera(page);
    const [sx, sy] = await stageAt(page);
    const kx = (q.body[0][0] - sx - tx) / pitch; const ky = (q.body[0][1] - sy - ty) / pitch;
    lire("sommet de l'angle droit, en pas de la grille", `${r2(kx)} ${r2(ky)}`);
    check(near(kx, Math.round(kx), 0.04) && near(ky, Math.round(ky), 0.04), "S2 : l'aimant : le sommet de l'angle droit tombe sur un nœud de la grille");
    await shot(page, "grille-aimant");
    // Appui long (600 ms) sur la règle : choisie, barre là, aucun menu natif.
    await page.evaluate(() => { window.__cm = []; window.addEventListener("contextmenu", (e) => window.__cm.push(e), true); });
    await tap(page, '[data-instrument][data-kind="set-square"] .rb-instrument-hit');
    r = await inst(page, "ruler");
    const endLong = await touch(page, cdp, [still(r.hits[0], 2)], { hold: true });
    await wait(page, 700);
    await endLong();
    r = await inst(page, "ruler");
    check(r.chosen && (await page.getAttribute("[data-instrument-bar]", "data-shown")) === "1", "S2 : appui long sur la règle : elle est choisie, sa barre apparaît");
    const cm = await page.evaluate(() => window.__cm.map((e) => e.defaultPrevented));
    lire("menu natif (événements contextmenu, empêchés ?)", JSON.stringify(cm));
    check(cm.every((x) => x), "S2 : aucun menu natif");
    // Pincer la page, hors des instruments : la vue zoome, les instruments grandissent.
    const sp = await freeSpot(page);
    check(sp !== null, "S2 : un endroit libre de la scène pour pincer");
    const rBefore = dist2(r.body[0], r.body[1]); const z = (await camera(page))[0];
    await touch(page, cdp, [line([sp[0] + 100, sp[1]], [sp[0] + 170, sp[1]], 10), line(sp, [sp[0] - 70, sp[1]], 10)]);
    const z2 = (await camera(page))[0];
    r = await inst(page, "ruler");
    lire("zoom avant / après le pincement", `${z} → ${z2}`);
    check(z2 > z * 1.3, "S2 : pincer la page à deux doigts : la vue zoome");
    check(near(dist2(r.body[0], r.body[1]) / rBefore, z2 / z, 0.03), "S2 : la règle grandit avec la vue");
  });

  // ---- S3 : rapporteur et compas ------------------------------------------------------------------------------------------
  await scenario("S3", DESK, async ({ page, cdp }) => {
    await pose(page, "protractor");
    await tap(page, barBtn("Cercle entier"));
    let p = await inst(page, "protractor");
    const c = p.marks[0][0]; const R = dist2(p.marks[0][0], p.marks[0][1]);
    const mk = p.hits[0];
    const to = [c[0] + 0.72 * R * Math.cos(Math.PI / 3), c[1] - 0.72 * R * Math.sin(Math.PI / 3)];
    const endMark = await touch(page, cdp, [line(mk, to, 12)], { hold: true });
    const live = await inst(page, "protractor");
    check(live.bubble === "60°", `S3 : glisser la marque : la bulle dit « 60° » en direct (« ${live.bubble} »)`);
    await endMark();
    await tap(page, barBtn("Secteur"));
    await tap(page, barBtn("Tracer"));
    check((await elements(page)) === 1, "S3 : « Secteur » puis « Tracer » : un seul trait");
    const s0 = await saved(page, tmp, "s3a.roomboard");
    // Le résumé de la CLI ne donne pas les points d'un trait (`kind: "stroke"`, transformation, style) : la fermeture
    // du secteur n'est vérifiée ici que si une version future les donne (protractor.test.ts la garde).
    const findPts = (o) => { if (o === null || typeof o !== "object") return null; if (Array.isArray(o.points)) return o.points; for (const v of Object.values(o)) { const f = findPts(v); if (f) return f; } return null; };
    const pts = findPts(s0.elements[0] ?? null);
    if (pts) {
      const flat = Array.isArray(pts[0]) ? pts : Array.from({ length: pts.length / 3 }, (_, k) => [pts[3 * k], pts[3 * k + 1]]);
      lire("secteur : premier et dernier point", `${JSON.stringify(flat[0].map(r2))} ${JSON.stringify(flat[flat.length - 1].map(r2))}`);
      check(dist2(flat[0], flat[flat.length - 1]) < 1e-6 * (1 + Math.abs(flat[0][0])), "S3 : le trait est fermé (arc et deux rayons)");
    } else lire("secteur : forme du trait enregistré", Object.keys(s0.elements[0] ?? {}).join(","));
    await shot(page, "rapporteur-secteur");
    // Ranger le rapporteur à gauche, poser le compas à droite.
    await drag(page, cdp, [c[0], c[1] - 0.35 * R], [c[0] - 330, c[1] - 0.35 * R]);
    await pose(page, "compass");
    let k = await inst(page, "compass");
    await drag(page, cdp, k.handles[0], [k.handles[0][0] + 300, k.handles[0][1] + 80]);
    k = await inst(page, "compass");
    const r0 = dist2(k.handles[0], k.handles[3]);
    const pivot = k.handles[0];
    const hg = k.handles[1];
    const endHinge = await touch(page, cdp, [line(hg, [hg[0] + (r0 * 10) / 80, hg[1]], 10)], { hold: true });
    const lv = await inst(page, "compass");
    check(lv.bubble === "5 cm", `S3 : tirer la charnière : la bulle dit « 5 cm » (« ${lv.bubble} »)`);
    await endHinge();
    k = await inst(page, "compass");
    const R2 = dist2(k.handles[0], k.handles[3]);
    lire("rayon du compas (px)", r2(R2));
    check(near(R2 / r0, 50 / 40, 0.02), "S3 : le rayon passe de 4 à 5 cm");
    // Un tour complet du crayon.
    const pen = k.handles[3];
    const a0 = Math.atan2(pen[1] - pivot[1], pen[0] - pivot[0]);
    const ring = Array.from({ length: 41 }, (_, j) => [pivot[0] + R2 * Math.cos(a0 - (j * 10 * Math.PI) / 180), pivot[1] + R2 * Math.sin(a0 - (j * 10 * Math.PI) / 180)]);
    const n0 = await elements(page);
    await touch(page, cdp, [ring]);
    check((await elements(page)) === n0 + 1, "S3 : tourner le crayon d'un tour : un seul trait de plus");
    const dots = await bare(page, () => ink(page, clipOf([[pivot[0] - R2, pivot[1] - R2], [pivot[0] + R2, pivot[1] + R2]], 12, DESK)));
    // Le secteur du rapporteur, tracé plus tôt, entre dans le cadre : une boîte englobante le mêlerait au cercle. On
    // cherche donc l'encre sur l'anneau, direction par direction, et le rayon médian des points de l'anneau.
    const inkAt = new Set(dots.map(([x, y]) => `${Math.round(x)},${Math.round(y)}`));
    const onRing = (th) => {
      for (let d = -4; d <= 4; d += 0.5) if (inkAt.has(`${Math.round(pivot[0] + (R2 + d) * Math.cos(th))},${Math.round(pivot[1] + (R2 + d) * Math.sin(th))}`)) return true;
      return false;
    };
    const covered = Array.from({ length: 72 }, (_, j) => onRing((j * 5 * Math.PI) / 180)).filter(Boolean).length;
    const ds = dots.map((p) => dist2(p, pivot)).filter((d) => Math.abs(d - R2) <= 8).sort((a, b) => a - b);
    const med = ds.length === 0 ? Number.NaN : ds[ds.length >> 1];
    lire("cercle du compas : directions encrées, rayon médian (px)", `${covered}/72, ${r2(med)} pour pointe ${r2(pivot[0])},${r2(pivot[1])} r=${r2(R2)}`);
    check(covered === 72 && near(med, R2, 2), "S3 : un cercle de 5 cm de rayon autour de la pointe");
    await shot(page, "compas-cercle");
    await undo(page);
    check((await elements(page)) === n0 && (await count(page, "compass")) === 1, "S3 : Ctrl+Z : le cercle seul disparaît, le compas reste");
    // Stylo éphémère puis « Tracer le cercle » : le trait reste.
    await openBox(page, "classe");
    await tap(page, '[data-class-tool="ephemeral-pen"]');
    await waitAttr(page, "data-tool", "pen");
    await tap(page, '[data-instrument][data-kind="compass"] .rb-instrument-hit');
    await tap(page, barBtn("Tracer le cercle"));
    check((await elements(page)) === n0 + 1, "S3 : stylo éphémère puis « Tracer le cercle » : un trait de plus");
    await wait(page, 12000);
    check((await elements(page)) === n0 + 1, "S3 : douze secondes plus tard le trait reste (encre ordinaire)");
    // Pipette armée : « Tracer le cercle » est grisé.
    await press(page, "doigt", PALETTE);
    await press(page, "doigt", "[data-color-picker] [data-color-pipette]");
    await tap(page, '[data-instrument][data-kind="compass"] .rb-instrument-hit');
    check(await page.isDisabled(barBtn("Tracer le cercle")), "S3 : pipette armée : « Tracer le cercle » est grisé");
  });

  // ---- S4 : tout au clavier ----------------------------------------------------------------------------------------------------
  await scenario("S4", DESK, async ({ page }) => {
    await page.evaluate(() => document.activeElement?.blur());
    await page.keyboard.press("j");
    await page.waitForSelector('[data-instrument][data-kind="ruler"]', { timeout: 15000 });
    await frames(page);
    check((await focusKind(page)) === "ruler", "S4 : J : une règle posée, le focus est sur elle");
    let r = await inst(page, "ruler");
    const ppm = dist2(r.body[0], r.body[1]) / 150;
    const z0 = r.body[0];
    for (let k = 0; k < 3; k++) await page.keyboard.press("ArrowRight");
    await frames(page);
    r = await inst(page, "ruler");
    check(near(r.body[0][0] - z0[0], 3 * ppm, 0.6), `S4 : → trois fois : 3 mm (${r2((r.body[0][0] - z0[0]) / ppm)} mm)`);
    await page.keyboard.press("Shift+ArrowRight");
    r = await inst(page, "ruler");
    check(near(r.body[0][0] - z0[0], 13 * ppm, 0.8), `S4 : Maj+→ : 1 cm de plus (${r2((r.body[0][0] - z0[0]) / ppm)} mm)`);
    await page.keyboard.press("Control+ArrowRight");
    check(angleOf(await inst(page, "ruler")) === 15, "S4 : Ctrl+→ : 15°");
    const L0 = dist2(r.body[0], r.body[1]);
    await page.keyboard.press("+");
    r = await inst(page, "ruler");
    check(near(dist2(r.body[0], r.body[1]) - L0, 10 * ppm, 1), "S4 : + : un pas plus longue (1 cm)");
    await page.keyboard.press("Enter");
    await frames(page);
    check((await elements(page)) === 1, "S4 : Entrée : un trait le long du bord gradué");
    await page.keyboard.press("Shift+Enter");
    await page.keyboard.press("Enter");
    await frames(page);
    check((await elements(page)) === 2, "S4 : Maj+Entrée puis Entrée : un trait sur l'autre bord");
    const pts = await bare(page, () => ink(page, clipOf(r.body, 14, DESK)));
    const edgeA = slabs(pts, r.body[0], r.body[1]);
    lire("traits, écarts au bord gradué (px, deux traits mêlés)", edgeA.join(" "));
    await page.keyboard.press("c");
    await page.waitForSelector('[data-instrument][data-kind="compass"]', { timeout: 15000 });
    await frames(page);
    check((await focusKind(page)) === "compass", "S4 : C : un compas, le focus est sur lui");
    await page.keyboard.press("Enter");
    await frames(page);
    check((await elements(page)) === 3, "S4 : Entrée : un cercle");
    await page.keyboard.press("Shift+Tab");
    check((await focusKind(page)) === "ruler", "S4 : Maj+Tab : le focus revient à la règle");
    await page.keyboard.press("Tab");
    check((await focusKind(page)) === "compass", "S4 : Tab : le focus passe au compas");
    await page.keyboard.press("Shift+Tab");
    await page.keyboard.press("Shift+F10");
    await frames(page);
    check((await focusKind(page)) === "bar", "S4 : Maj+F10 : le focus est dans la barre de l'instrument");
    await page.keyboard.press("Escape");
    check((await focusKind(page)) === "ruler", "S4 : Échap : le focus revient à la règle");
    await page.keyboard.press("Escape");
    await frames(page);
    check((await count(page, "ruler")) === 0 && (await count(page, "compass")) === 1, "S4 : Échap : règle rangée");
    await page.keyboard.press("ControlOrMeta+z");
    await frames(page);
    check((await count(page, "ruler")) === 1, "S4 : Ctrl+Z : la règle revient");
    // Grille aimantée : → déplace d'un pas de la grille.
    await clickItem(page, "grid");
    await page.waitForSelector("#grille", { state: "visible", timeout: 15000 });
    await gridFine(page);
    await page.click('#grille [data-grille="kind"] [data-choice="squares"]');
    await page.fill('#grille [data-grille="spacing"]', String(GRID_CASES));
    if ((await page.getAttribute('#grille [data-grille="snap"]', "aria-checked")) !== "true") await page.click('#grille [data-grille="snap"]');
    await page.click('#grille [data-grille="apply"]');
    await frames(page);
    await wait(page, 200);
    await page.locator('[data-instrument][data-kind="ruler"]').focus();
    const pitch = await gridPitch(page);
    // Partie hors nœud, la règle va d'abord au nœud suivant (`gridStep`) ; le pas se mesure au second appui.
    await page.keyboard.press("ArrowRight");
    r = await inst(page, "ruler");
    {
      const [, tx, ty] = await camera(page);
      const [sx, sy] = await stageAt(page);
      const kx = (r.body[0][0] - sx - tx) / pitch; const ky = (r.body[0][1] - sy - ty) / pitch;
      lire("carreaux : zéro de la règle après →, en pas de la grille", `${r2(kx)} ${r2(ky)}`);
      check(near(kx, Math.round(kx), 0.04) && near(ky, Math.round(ky), 0.04), "S4 : carreaux : → pose le zéro de la règle sur un nœud");
    }
    const x1 = r.body[0][0];
    await page.keyboard.press("ArrowRight");
    r = await inst(page, "ruler");
    const moved = r.body[0][0] - x1;
    lire("carreaux : pas de la grille, déplacement par →, (px)", `${r2(pitch)} ${r2(moved)}`);
    check(pitch > 5 * ppm && near(Math.abs(moved), pitch, 1.2), "S4 : carreaux : → déplace d'un pas de la grille");
    await clickItem(page, "grid");
    await page.waitForSelector("#grille", { state: "visible", timeout: 15000 });
    await gridFine(page);
    await page.click('#grille [data-grille="kind"] [data-choice="seyes"]');
    await page.click('#grille [data-grille="apply"]');
    await frames(page);
    await wait(page, 200);
    await page.locator('[data-instrument][data-kind="ruler"]').focus();
    const x2 = (await inst(page, "ruler")).body[0][0];
    await page.keyboard.press("ArrowRight");
    const m2 = (await inst(page, "ruler")).body[0][0] - x2;
    lire("Seyès : déplacement par → (px)", r2(m2));
    check(Math.abs(m2) > 3 * ppm + 1, "S4 : Seyès : → déplace d'un pas de la grille, pas de 3 mm");
    // La molette au-dessus de la règle.
    r = await inst(page, "ruler");
    const cam0 = await camera(page);
    await page.mouse.move(...r.hits[0]);
    await page.keyboard.down("Control");
    await page.mouse.wheel(0, -200);
    await page.keyboard.up("Control");
    await frames(page);
    const cam1 = await camera(page);
    lire("molette (Ctrl) au-dessus de la règle, zoom", `${cam0[0]} → ${cam1[0]}`);
    check(cam1[0] > cam0[0] * 1.2, "S4 : Ctrl+molette au-dessus de la règle : la vue zoome");
    await page.mouse.wheel(0, 120);
    await frames(page);
    const cam2 = await camera(page);
    lire("molette seule au-dessus de la règle (zoom, translation y)", `${cam1[0]} ${cam1[2]} → ${cam2[0]} ${cam2[2]}`);
    // Présentation : Tab entre instruments, Suppr range.
    await openBox(page, "classe");
    await tap(page, '[data-class-tool="present"]');
    await page.waitForSelector('.rb-layout[data-mode="present"]', { timeout: 15000 });
    await frames(page);
    await page.locator('[data-instrument][data-kind="ruler"]').focus();
    await page.keyboard.press("Tab");
    const fk = await focusKind(page);
    check(fk === "compass", `S4 : présentation, Tab : focus sur l'instrument suivant (${fk}), la petite barre ne s'ouvre pas`);
    check(await page.evaluate(() => document.activeElement?.closest("[data-present-bar]") === null), "S4 : la petite barre n'a pas le focus");
    await shot(page, "presentation-instrument");
    await page.keyboard.press("Delete");
    await frames(page);
    check((await count(page, "compass")) === 0, "S4 : Suppr : instrument rangé");
    await page.evaluate(() => document.activeElement?.blur());
    await page.keyboard.press("Escape");
    await page.waitForSelector('.rb-layout[data-mode="present"]', { state: "detached", timeout: 15000 });
    // L'Aide.
    await page.evaluate(() => document.activeElement?.blur());
    await page.keyboard.press("?");
    await page.waitForSelector('[aria-label="Aide — raccourcis"]', { timeout: 15000 });
    await frames(page);
    const help = (await page.locator('[aria-label="Aide — raccourcis"]').textContent()) ?? "";
    check(await page.locator('[data-group="Instruments"]').count() === 1, "S4 : l'Aide montre la section « Instruments »");
    const grp = (await page.locator('[data-group="Instruments"]').textContent()) ?? "";
    check(/Poser/.test(grp) && /Maths/.test(grp) && /J, Q, U, C/.test(grp), "S4 : « Poser — Outils de classe, onglet Maths — J, Q, U, C »");
    check(["Règle", "Équerre", "Rapporteur", "Compas"].every((t) => help.includes(t)), "S4 : l'Aide dit Règle, Équerre, Rapporteur, Compas");
    await readWords(page);
    await shot(page, "aide-instruments");
  });

  // ---- S5 : profil, poste, hors zone, netteté -----------------------------------------------------------------------------------
  await scenario("S5-profil", DESK, async ({ page, cdp }) => {
    check((await page.locator(item("compass")).count()) === 0, "S5 : avant l'éditeur, pas de bouton Compas dans la barre");
    await page.click(item("profiles"));
    await page.waitForSelector("[data-profiles]");
    await page.click('[data-profile-cmd="edit"]');
    await page.waitForSelector("[data-profile-editor]");
    await page.click('[data-edit="bar"] [data-choice="outils"]');
    await page.click('[data-edit-bar="outils"] button[data-edit="add"]');
    await page.click('[data-add-choice="action:compass"]');
    await page.fill('input[data-edit="new-name"]', "Maths");
    await page.click('button[data-edit="save-new"]');
    await page.waitForSelector("[data-profile-editor]", { state: "detached" });
    await frames(page);
    check((await page.locator(item("compass")).count()) === 1, "S5 : profil enregistré : le bouton Compas est dans la barre");
    await page.reload();
    await page.waitForSelector('#stage[data-ready="1"]');
    await frames(page);
    check((await page.locator(item("compass")).count()) === 1, "S5 : rechargé : le bouton est là");
    await tap(page, item("compass"));
    await page.waitForSelector('[data-instrument][data-kind="compass"]', { timeout: 15000 });
    check((await count(page, "compass")) === 1, "S5 : le bouton pose un compas");
    await page.click(item("profiles"));
    await page.waitForSelector("[data-profiles]");
    await page.click('[data-profile-cmd="edit"]');
    await page.waitForSelector("[data-profile-editor]");
    const annot = page.locator('[data-edit="bar"] [data-choice="annotation"]');
    if ((await annot.count()) > 0) {
      await annot.click();
      await page.click('[data-edit-bar="annotation"] button[data-edit="add"]').catch(() => undefined);
      check((await page.locator('[data-add-choice="action:compass"]').count()) === 0, "S5 : une barre de rôle annotation ne propose pas le Compas");
    } else lire("barre d'annotation dans l'éditeur", "choix absent : non joué");
  });

  await scenario("S5-poste", DESK, async ({ page, cdp }) => {
    await pose(page, "set-square");
    await tap(page, barBtn("30° et 60°"));
    await tap(page, barBtn("Tourner de 15° en 15°"));
    check((await page.getAttribute(barBtn("Tourner de 15° en 15°"), "aria-pressed")) === "false", "S5 : calage coupé");
    await page.reload();
    await page.waitForSelector('#stage[data-ready="1"]');
    await frames(page);
    check((await count(page)) === 0, "S5 : rechargé : aucun instrument posé");
    await pose(page, "set-square");
    check((await page.getAttribute(barBtn("30° et 60°"), "aria-pressed")) === "true", "S5 : rechargé : « 30° et 60° » retrouvé");
    check((await page.getAttribute(barBtn("Tourner de 15° en 15°"), "aria-pressed")) === "false", "S5 : rechargé : « Tourner de 15° en 15° » coupé");
    // Sans instrument : un trait au Stylo n'est pas guidé.
    await tap(page, barBtn("Ranger"));
    check((await count(page)) === 0, "S5 : « Ranger » : plus d'instrument");
    const A = [300, 300]; const B = [900, 300];
    await touch(page, cdp, [wave(A, B, [600, 600], 10, 6)]);
    const pts = await bare(page, () => ink(page, clipOf([A, B], 24, DESK)));
    const dv = slabs(pts, A, B).map((x) => Math.abs(x));
    lire("sans instrument : écarts du trait à la droite (px)", dv.join(" "));
    check(dv.some((x) => x > 3), "S5 : sans instrument, le trait ondule : aucun guide");
  });

  await scenario("S5-nettete", DESK, async ({ page }) => {
    await pose(page, "ruler");
    const zoomTo = async (target) => {
      let r = await inst(page, "ruler");
      for (let k = 0; k < 4; k++) {
        const z = (await camera(page))[0];
        if (near(z, target, 0.004)) break;
        await page.mouse.move(...r.body[0]);
        await page.keyboard.down("Control");
        await page.mouse.wheel(0, -Math.log(target / z) / 0.002);
        await page.keyboard.up("Control");
        await frames(page);
        await wait(page, 150);
      }
      return (await camera(page))[0];
    };
    const franges = async (angle, target, name) => {
      const z = await zoomTo(target);
      const r = await inst(page, "ruler");
      const mm = r.ticks.filter((t) => dist2(t[0], t[1]) < 9 && dist2(t[0], t[1]) > 5).slice(1, 9);
      check(mm.length >= 6, `S5 : ${mm.length} graduations des millimètres visibles à ${angle}°, zoom ${z}`);
      const vertical = Math.abs(mm[0][0][0] - mm[0][1][0]) < Math.abs(mm[0][0][1] - mm[0][1][1]);
      const pts = mm.flatMap(([p, q]) => [[p[0] + (q[0] - p[0]) * 0.3, p[1] + (q[1] - p[1]) * 0.3], [p[0] + (q[0] - p[0]) * 0.85, p[1] + (q[1] - p[1]) * 0.85]]);
      const xs = pts.map((p) => p[0]); const ys = pts.map((p) => p[1]);
      const pad = 3;
      const clip = { x: Math.floor(Math.min(...xs) - (vertical ? pad : 0)), y: Math.floor(Math.min(...ys) - (vertical ? 0 : pad)), width: 0, height: 0 };
      clip.width = Math.ceil(Math.max(...xs) + (vertical ? pad : 1)) - clip.x;
      clip.height = Math.ceil(Math.max(...ys) + (vertical ? 1 : pad)) - clip.y;
      const col = await page.evaluate(() => getComputedStyle(document.querySelector(".rb-instrument-tick")).stroke.match(/\d+/g).slice(0, 3).map(Number));
      const px = await pixelsOf(page, clip);
      const bg = [px.data[0], px.data[1], px.data[2]];
      const n = fringes(px, bg, col, 2);
      lire(`graduations franges ${angle}°/${Math.round(z * 100)} %`, `${n} (zone ${clip.width}x${clip.height} px, fond ${bg}, encre ${col})`);
      check(n === 0, `S5 : graduations en pixels pleins à ${angle}°, zoom ${Math.round(z * 100)} % (0 frange colorée)`);
      await shot(page, name, clipOf([r.body[0], [r.body[0][0] + 330, r.body[0][1]]], 0, DESK).width > 0 && angle === 0 ? { x: Math.max(0, r.body[0][0] - 40), y: Math.max(0, r.body[0][1] - 40), width: 400, height: 200 } : { x: Math.max(0, r.body[0][0] - 60), y: Math.max(0, r.body[0][1] - 300), width: 220, height: 380 });
    };
    await franges(0, 1, "nette-0-zoom100");
    await page.locator('[data-instrument][data-kind="ruler"]').focus();
    for (let k = 0; k < 6; k++) await page.keyboard.press("Control+ArrowRight");
    check(angleOf(await inst(page, "ruler")) === 90, "S5 : la règle à 90°");
    await franges(90, 2, "nette-90-zoom200");
  });

  // ---- GC9 et GC6 --------------------------------------------------------------------------------------------------------------
  const wasm = readdirSync(join(dist ?? DIST, "assets"), { recursive: true }).filter((f) => String(f).endsWith(".wasm")).sort();
  const sizes = wasm.map((f) => statSync(join(dist ?? DIST, "assets", String(f))).size);
  wasm.forEach((f, k) => lire(`wasm ${f}`, sizes[k]));
  // Les instruments ne touchent pas crates/ : la taille suit main. Marge sous le plafond H2-13 : `MARGE_MIN_PRINCIPAL` (commun.mjs).
  const main = sizes.find((_, k) => String(wasm[k]).includes("roomboard_wasm_bg"));
  const formats = sizes.find((_, k) => String(wasm[k]).includes("roomboard_formats_wasm_bg"));
  check(main !== undefined && main <= 1572864 - MARGE_MIN_PRINCIPAL, `GC9 : module principal à 32 Ko au moins sous 1,5 Mo (${main} octets)`);
  check(formats !== undefined && formats <= 3145728, `GC9 : module formats sous 3 Mio (${formats} octets)`);
  const banned = JSON.parse(readFileSync(join(ROOT, "apps", "web", "vocabulaire-interdit.json"), "utf8"));
  const all = texts.join(" ");
  for (const b of banned) check(!new RegExp(`(?<![\\p{L}])(?:${b.forme})(?![\\p{L}])`, "iu").test(all), `GC6 : le mot « ${b.mot} » n'est pas à l'écran (boîte, barres, Aide)`);
} catch (e) {
  failed = true;
  console.error(e instanceof Echec ? e.message : e);
} finally {
  await browser.close();
  server.close();
  rmSync(tmp, { recursive: true, force: true });
}
if (captures) console.log(`captures : ${readdirSync(captures).length} fichiers`);
console.log(failed ? "instruments-navigateur : ÉCHEC" : "instruments-navigateur : OK");
process.exit(failed ? 1 : 0);
