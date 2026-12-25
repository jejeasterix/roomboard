#!/usr/bin/env node
// Essai OI61 au navigateur (docs/plans/oi61-barres-flottantes-cadrage.md, § 6 ; S1 à S5) : barres flottantes déplaçables
// partout (outils, Pages, menu, historique, barre de droite, panneau d'options) : doigt, souris, clavier, fenêtre
// redimensionnée, profil simple, remise à leur place, rien dans le fichier ni dans le profil.
// Fenêtre 1280 × 800, `?fichiers=repli`. Chromium de Playwright. Le doigt passe par le protocole d'entrée tactile (CDP),
// qui produit de vrais `PointerEvent` `pointerType: "touch"` ; jamais de glisser HTML5.
// Code de sortie : 0 réussi, 1 échec, 2 outil absent. Joué par scripts/verifier.sh --e2e.
// Usage : node scripts/essais/oi61-barres-navigateur.mjs [--seulement S3]
import { existsSync } from "node:fs";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { clickItem, DIST, Echec, frames, gitSha, item, loadPlaywright, serve, sha256, zipEntries } from "./commun.mjs";

const LABEL = "OI61";
const VP = { width: 1280, height: 800 };
const ARGS = ["--no-sandbox", "--disable-lcd-text", "--force-color-profile=srgb"];
const BARS = ["outils", "pages", "menu", "historique", "panneaux", "options"];
const ISLAND = (id) => (id === "options" ? ".rb-options" : `.rb-island[data-island="${id}"]`);
const GRIP = (id) => `${ISLAND(id)} [data-island-grip]`;
const COLLAPSE = (id) => `${ISLAND(id)} [data-island-collapse]`;
const KEY = (id) => `roomboard.ilot.defaut.${id}`;
const TOGGLE = '[data-toolbar="menu"] [data-menu-toggle]';
const LIST = '[data-toolbar="menu"] [data-menu-list]';
const EDGE = 16;
const arg = (name) => {
  const i = process.argv.indexOf(name);
  return i >= 0 ? process.argv[i + 1] : undefined;
};
const check = (cond, msg) => {
  if (!cond) throw new Echec(msg);
  console.log(`ok — ${msg}`);
};

function watch(page) {
  const w = { errors: [] };
  page.on("pageerror", (e) => w.errors.push(String(e)));
  page.on("console", (m) => {
    if (m.type() === "error") w.errors.push(m.text());
  });
  page.on("dialog", (d) => void d.accept());
  return w;
}
const noErrors = (w, label) => check(w.errors.length === 0, `${label} : aucune erreur dans la page${w.errors.length ? ` : ${w.errors.join(" | ")}` : ""}`);
async function ready(page) {
  await page.waitForSelector('#stage[data-ready="1"]', { timeout: 30000 });
  await frames(page);
}
async function open(browser, base, opts = {}) {
  const ctx = await browser.newContext({ viewport: VP, deviceScaleFactor: 1, acceptDownloads: true, ...opts });
  const page = await ctx.newPage();
  const w = watch(page);
  await page.goto(`${base}/?fichiers=repli`);
  await ready(page);
  return { ctx, page, w };
}
/** Stylo choisi : le panneau d'options s'affiche. */
async function pen(page) {
  await page.click(item("pen"));
  await page.waitForSelector(ISLAND("options"), { state: "visible", timeout: 15000 });
  await frames(page);
}
async function box(page, sel) {
  const b = await page.locator(sel).first().boundingBox();
  if (!b) throw new Echec(`boîte absente : ${sel}`);
  return b;
}
const inside = (b, vp = VP) => b.x >= -0.5 && b.y >= -0.5 && b.x + b.width <= vp.width + 0.5 && b.y + b.height <= vp.height + 0.5;
const whole = (b) => Number.isInteger(b.x) && Number.isInteger(b.y);
const fmt = (b) => `${b.x},${b.y} ${b.width}×${b.height}`;
async function center(page, sel) {
  const g = await box(page, sel);
  return [Math.round(g.x + g.width / 2), Math.round(g.y + g.height / 2)];
}
/** Glisser à la souris de la poignée `id` de (dx, dy) ; `cancel` : Échap avant le lâcher. */
async function mouseDrag(page, id, dx, dy, { cancel = false } = {}) {
  await page.mouse.move(...(await center(page, ISLAND(id)))); // OT35 (§ 6) : la poignée se montre au survol de la barre
  const [x, y] = await center(page, GRIP(id));
  await page.mouse.move(x, y);
  await page.mouse.down();
  for (let i = 1; i <= 10; i++) await page.mouse.move(x + (dx * i) / 10, y + (dy * i) / 10);
  if (cancel) await page.keyboard.press("Escape");
  await page.mouse.up();
  await frames(page);
}
/** OT35 (§ 6) : hors barre d'outils, la poignée est cachée ; un appui long du doigt sur la barre la montre. */
async function showGrip(page, cdp, id) {
  if (id === "outils") return;
  const p = await page.$eval(ISLAND(id), (e) => {
    const r = ([...e.querySelectorAll("button:not([data-island-grip])")].find((b) => b.getBoundingClientRect().width > 0) ?? e).getBoundingClientRect();
    return { x: Math.round(r.x + r.width / 2), y: Math.round(r.y + r.height / 2) };
  });
  await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [p] });
  await page.waitForTimeout(700);
  await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  await page.waitForFunction((s) => { const g = document.querySelector(s); return g !== null && Number(getComputedStyle(g).opacity) === 1 && getComputedStyle(g).visibility === "visible"; }, GRIP(id), { timeout: 5000 });
  await frames(page);
}
/** Glisser au doigt (événements tactiles du protocole : `pointerType: "touch"`). */
async function touchDrag(page, cdp, id, dx, dy) {
  await showGrip(page, cdp, id);
  const [x, y] = await center(page, GRIP(id));
  await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x, y }] });
  for (let i = 1; i <= 10; i++) {
    await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x: Math.round(x + (dx * i) / 10), y: Math.round(y + (dy * i) / 10) }] });
  }
  await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  await frames(page);
}
const stored = (page, id) => page.evaluate((k) => window.localStorage.getItem(k), KEY(id));
const deviceKeys = (page) => page.evaluate(() => Object.keys(window.localStorage).filter((k) => k.startsWith("roomboard.ilot.defaut.")).sort());
async function boxes(page, ids = BARS) {
  const out = {};
  for (const id of ids) out[id] = await box(page, ISLAND(id));
  return out;
}
async function focusGrip(page, id) {
  await page.focus(GRIP(id));
}
async function openMenu(page) {
  if (await page.locator(LIST).isVisible()) return;
  await page.click(TOGGLE);
  await page.waitForSelector(LIST, { state: "visible", timeout: 15000 });
}
async function chooseProfile(page, id) {
  await clickItem(page, "profiles");
  await page.waitForSelector("[data-profiles]", { timeout: 15000 });
  await page.click(`[data-profile="${id}"]`);
  await frames(page);
}

/** S1 : chaque barre au doigt. */
async function s1(browser, base) {
  const { ctx, page, w } = await open(browser, base, { hasTouch: true });
  const cdp = await ctx.newCDPSession(page);
  await pen(page);
  const start = await boxes(page);
  console.log(`départ : ${BARS.map((id) => `${id} ${fmt(start[id])}`).join(" ; ")}`);
  for (const id of BARS) {
    const g = await box(page, GRIP(id));
    check(g.width >= 44 && g.height >= 44, `S1 ${id} : poignée de ${g.width} × ${g.height} px (≥ 44 × 44 au doigt, charte)`);
  }
  // Fond blanc opaque, sans flou, ombre (G5).
  for (const id of BARS) {
    const st = await page.$eval(ISLAND(id), (e) => {
      const c = getComputedStyle(e);
      return { bg: c.backgroundColor, bf: c.backdropFilter, sh: c.boxShadow };
    });
    check(st.bg === "rgb(255, 255, 255)" && st.bf === "none" && st.sh !== "none" && st.sh !== "", `S1 ${id} : fond ${st.bg}, backdrop-filter ${st.bf}, ombre ${st.sh === "none" ? "absente" : "présente"}`);
  }
  // Glisser tactile de (+150, +200), ordre choisi pour qu'aucune poignée n'en recouvre une autre.
  const DX = 150;
  const DY = 200;
  for (const id of ["options", "panneaux", "historique", "menu", "pages", "outils"]) {
    const b0 = await box(page, ISLAND(id));
    const o0 = await page.getAttribute(ISLAND(id), "data-orient");
    await touchDrag(page, cdp, id, DX, DY);
    const b1 = await box(page, ISLAND(id));
    const o1 = await page.getAttribute(ISLAND(id), "data-orient");
    const wantX = Math.min(Math.max(b0.x + DX, EDGE), VP.width - EDGE - b0.width);
    // Le panneau d'options garde sa place et rétrécit (max-block-size) au lieu de remonter.
    const wantY = id === "options" ? b0.y + DY : Math.min(Math.max(b0.y + DY, EDGE), VP.height - EDGE - b0.height);
    // Déposée sur un bord, une barre de boutons change d'orientation (D12) : sa taille change, sa place suit son bord.
    const turned = o0 !== o1;
    check((turned || (Math.abs(b1.x - wantX) <= 24 && Math.abs(b1.y - wantY) <= 24)) && (b1.x !== b0.x || b1.y !== b0.y), `S1 ${id} : au doigt de (${b0.x}, ${b0.y}) à (${b1.x}, ${b1.y}) ; attendu (${wantX}, ${wantY}) à 24 px près (aimantation)${turned ? ` ; orientation ${o0} → ${o1}` : ""}`);
    check(inside(b1), `S1 ${id} : entier dans la fenêtre (${fmt(b1)})`);
  }
  // Replis.
  const iconOf = (sel) => page.$eval(sel, (b) => b.querySelector("svg.rb-icon")?.getAttribute("data-icon") ?? null);
  const penIcon = await iconOf(`${ISLAND("outils")} ${item("pen")}`);
  const undoIcon = await iconOf(`${ISLAND("historique")} ${item("undo")}`);
  for (const [id, want] of [["outils", penIcon], ["historique", undoIcon]]) {
    await page.click(COLLAPSE(id));
    await frames(page);
    const shown = await page.$$eval(`${ISLAND(id)} button`, (bs) => bs.filter((b) => b.getBoundingClientRect().width > 0).map((b) => (b.hasAttribute("data-island-grip") ? "grip" : b.hasAttribute("data-island-collapse") ? "collapse" : "autre")));
    const icon = await iconOf(COLLAPSE(id));
    check(shown.length === 2 && shown.includes("grip") && shown.includes("collapse") && icon === want, `S1 ${id} replié : seuls ${shown.join(" + ")} visibles ; icône de réouverture ${icon} (attendue ${want})`);
  }
  // Pages part repliée dans le profil par défaut : on la déplie puis on la replie, au doigt, pour écrire son repli.
  if ((await page.getAttribute(ISLAND("pages"), "data-collapsed")) === "1") {
    await page.click(COLLAPSE("pages"));
    await frames(page);
  }
  await page.click(COLLAPSE("pages"));
  await frames(page);
  const tabs = await page.$$eval(`${ISLAND("pages")} [role="tab"]`, (ts) => ts.filter((t) => t.getBoundingClientRect().width > 0).length);
  const list = await page.locator(`${ISLAND("pages")} .rb-pages-list`).isVisible();
  const pc = await page.getAttribute(ISLAND("pages"), "data-collapsed");
  check(pc === "1" && tabs >= 1 && !list, `S1 pages replié : data-collapsed ${pc}, ${tabs} onglet(s) visible(s), liste des pages ${list ? "visible" : "cachée"}`);
  // OT35 (C4) : le panneau d'options part replié, comme Pages : on le déplie puis on le replie, pour écrire son repli.
  for (let i = (await page.getAttribute(ISLAND("options"), "data-collapsed")) !== null ? 0 : 1; i < 2; i++) {
    await page.click(`${ISLAND("options")} [data-options-toggle]`);
    await frames(page);
  }
  const optIcon = await iconOf(`${ISLAND("options")} [data-options-toggle]`);
  check(optIcon === "sliders-horizontal" && (await page.locator(`${ISLAND("options")} .rb-options-sec`).count()) === 0, `S1 options replié : bouton ${optIcon}, aucune section`);
  check((await page.locator(COLLAPSE("menu")).count()) === 0 && (await page.locator(COLLAPSE("panneaux")).count()) === 0, "S1 menu ☰ et barre de droite : pas de chevron (D14)");
  // Rechargement : mêmes places, mêmes replis, six clés.
  const before = await boxes(page);
  const keys = await deviceKeys(page);
  const want = BARS.map(KEY).sort();
  check(JSON.stringify(keys) === JSON.stringify(want), `S1 : clés d'appareil ${keys.join(", ")}`);
  await page.reload();
  await ready(page);
  // La barre d'outils est repliée : le Stylo se choisit au clavier (touche P).
  await page.keyboard.press("p");
  await page.waitForSelector(ISLAND("options"), { state: "visible", timeout: 15000 });
  await frames(page);
  const after = await boxes(page);
  const diff = BARS.filter((id) => fmt(before[id]) !== fmt(after[id]));
  check(diff.length === 0, `S1 après rechargement : mêmes places${diff.length ? ` (différent : ${diff.map((id) => `${id} ${fmt(before[id])} → ${fmt(after[id])}`).join(" ; ")})` : ""}`);
  const folded = await page.$$eval(".rb-island[data-collapsed]", (es) => es.map((e) => e.getAttribute("data-island") ?? "options").sort());
  check(JSON.stringify(folded) === JSON.stringify(["historique", "options", "outils", "pages"]), `S1 après rechargement : repliés ${folded.join(", ")} (outils, pages, historique, options)`);
  noErrors(w, "S1");
  await ctx.close();
}

/** S2 : souris, aimantation, orientation, Échap, profil simple. */
async function s2(browser, base) {
  const { ctx, page, w } = await open(browser, base);
  const h = await box(page, ISLAND("historique"));
  const [gx] = await center(page, GRIP("historique"));
  // Bord gauche à 30 px de la fenêtre.
  const toX = 30 - h.x;
  await mouseDrag(page, "historique", toX, 200);
  const h1 = await box(page, ISLAND("historique"));
  check(h1.x === 16, `S2 historique amené à left = 30 : au lâcher left = ${h1.x} (attendu 16) (poignée partie de x ${gx})`);
  // Barre de droite : bord gauche à y = 300.
  const p = await box(page, ISLAND("panneaux"));
  await mouseDrag(page, "panneaux", 20 - p.x, 300 - p.y);
  const p1 = await box(page, ISLAND("panneaux"));
  const o1 = await page.getAttribute(ISLAND("panneaux"), "data-orient");
  check(p1.x === 16 && o1 === "v" && p1.height > p1.width && whole(p1) && inside(p1), `S2 barre de droite au bord gauche : x ${p1.x} (16), data-orient ${o1} (v), ${p1.width} × ${p1.height}, y ${p1.y}`);
  // Au bord bas, x = 600.
  await mouseDrag(page, "panneaux", 600 - p1.x, VP.height - EDGE + 6 - (p1.y + p1.height));
  const p2 = await box(page, ISLAND("panneaux"));
  const o2 = await page.getAttribute(ISLAND("panneaux"), "data-orient");
  // D10 × D12 : couchée par le lâcher, la barre est re-aimantée au bord bas avec sa nouvelle taille.
  check(o2 === "h" && p2.y + p2.height === VP.height - EDGE && inside(p2) && whole(p2), `S2 barre de droite au bord bas : data-orient ${o2} (h), bas à ${p2.y + p2.height} (${VP.height - EDGE}), ${fmt(p2)}`);
  // Échap en cours de glisser.
  const k0 = await stored(page, "panneaux");
  const q0 = await box(page, ISLAND("panneaux"));
  await mouseDrag(page, "panneaux", 100, -100, { cancel: true });
  const q1 = await box(page, ISLAND("panneaux"));
  const k1 = await stored(page, "panneaux");
  check(fmt(q0) === fmt(q1) && k0 === k1 && k0 !== null, `S2 Échap en cours de glisser : retour au départ (${fmt(q0)} → ${fmt(q1)}), clé identique (${k0})`);
  // Profil simple (OT37) : neuf boutons, menu compris ; la barre d'outils en une colonne, rien ne défile.
  await chooseProfile(page, "simple");
  await page.waitForSelector('[data-island="outils"][data-anchor="side-start"]', { timeout: 15000 });
  await frames(page);
  const t = await box(page, ISLAND("outils"));
  const cols = await page.$$eval(`${ISLAND("outils")} button[data-item]`, (bs) => new Set(bs.filter((b) => b.getBoundingClientRect().width > 0).map((b) => Math.round(b.getBoundingClientRect().x))).size);
  const clip = await page.$eval('[data-toolbar="outils"]', (e) => [e.scrollHeight, e.clientHeight]);
  check(cols === 1 && clip[0] === clip[1] && inside(t), `S2 profil simple : barre d'outils sur ${cols} colonne, scrollHeight ${clip[0]} = clientHeight ${clip[1]}, ${fmt(t)}`);
  const rb = async (id) => {
    const b = page.locator(`button[data-item="${id}"]`).first();
    return (await b.count()) > 0 ? b.boundingBox() : null;
  };
  await openMenu(page); // OT37 : Profil et Réglages sont au menu du profil Simple
  const prof = await rb("profiles");
  check(prof !== null && inside(prof), `S2 profil simple : « Profil » visible et touchable (${prof ? fmt(prof) : "absent"})`);
  const reg = await rb("settings");
  check(reg !== null && inside(reg), `S2 profil simple : « Réglages » visible et touchable (${reg ? fmt(reg) : "absent"})`);
  noErrors(w, "S2");
  await ctx.close();
}

/** S3 : clavier seul. */
async function s3(browser, base) {
  const { ctx, page, w } = await open(browser, base);
  const b0 = await box(page, ISLAND("panneaux"));
  const x0 = b0.x;
  check(b0.y === EDGE, `S3 barre de droite à sa place de départ (${fmt(b0)})`);
  // Tab jusqu'à sa poignée.
  await page.focus("#stage").catch(() => {});
  await page.evaluate(() => document.activeElement instanceof HTMLElement && document.activeElement.blur());
  let reached = false;
  for (let i = 0; i < 80 && !reached; i++) {
    await page.keyboard.press("Tab");
    reached = await page.evaluate(() => document.activeElement?.closest('[data-island="panneaux"]') !== null && document.activeElement?.hasAttribute("data-island-grip") === true);
  }
  check(reached, "S3 : Tab mène à la poignée de la barre de droite");
  const label = await page.evaluate(() => document.activeElement?.getAttribute("aria-label"));
  check(label?.includes("Début : remettre à sa place") === true, `S3 : libellé de la poignée « ${label} »`);
  for (let i = 0; i < 3; i++) await page.keyboard.press("ArrowLeft");
  await frames(page);
  const b1 = await box(page, ISLAND("panneaux"));
  check(b1.x === x0 - 48 && b1.y === 16, `S3 ← ×3 : (${b1.x}, ${b1.y}) ; attendu (${x0 - 48}, 16)`);
  await page.keyboard.press("Shift+ArrowDown");
  await frames(page);
  const b2 = await box(page, ISLAND("panneaux"));
  check(b2.y === 80 && b2.x === x0 - 48, `S3 Maj+↓ : y = ${b2.y} (attendu 80)`);
  await page.reload();
  await ready(page);
  const b3 = await box(page, ISLAND("panneaux"));
  check(b3.x === x0 - 48 && b3.y === 80, `S3 rechargé : (${b3.x}, ${b3.y}) ; attendu (${x0 - 48}, 80)`);
  // Entrée : focus à la scène, P = Stylo.
  await page.click(item("select"));
  const tool0 = await page.getAttribute("#stage", "data-tool");
  await focusGrip(page, "panneaux");
  await page.keyboard.press("Enter");
  await frames(page);
  const away = await page.evaluate(() => document.activeElement?.hasAttribute("data-island-grip") !== true);
  const focus = await page.evaluate(() => `${document.activeElement?.tagName}.${document.activeElement?.className}`);
  await page.keyboard.press("p");
  await frames(page);
  const tool = await page.getAttribute("#stage", "data-tool");
  check(away && tool0 !== "pen" && tool === "pen", `S3 Entrée : focus hors poignée (${away}, ${focus}), touche P : outil ${tool0} → ${tool} (pen)`);
  // Échap sur la poignée : même fin, focus rendu à la scène.
  await focusGrip(page, "panneaux");
  await page.keyboard.press("Escape");
  await frames(page);
  const awayEsc = await page.evaluate(() => document.activeElement?.hasAttribute("data-island-grip") !== true);
  check(awayEsc, `S3 Échap sur la poignée : focus hors poignée (${awayEsc})`);
  // Chevron de l'historique : Espace replie, Entrée sur la réouverture déplie.
  await page.focus(COLLAPSE("historique"));
  await page.keyboard.press("Space");
  await frames(page);
  const folded = (await page.getAttribute(ISLAND("historique"), "data-collapsed")) === "1";
  await page.focus(COLLAPSE("historique"));
  await page.keyboard.press("Enter");
  await frames(page);
  const unfolded = (await page.getAttribute(ISLAND("historique"), "data-collapsed")) === null;
  check(folded && unfolded, `S3 historique : replié par Espace (${folded}), déplié par Entrée sur la réouverture (${unfolded})`);
  // Début.
  await focusGrip(page, "panneaux");
  await page.keyboard.press("Home");
  await frames(page);
  const b4 = await box(page, ISLAND("panneaux"));
  check(b4.x === x0 && b4.y === 16, `S3 Début : (${b4.x}, ${b4.y}) ; attendu (${x0}, 16)`);
  // Aide : section « Barres ».
  await page.keyboard.press("Escape");
  await page.evaluate(() => document.activeElement instanceof HTMLElement && document.activeElement.blur());
  await page.keyboard.press("?");
  await page.waitForSelector("#aide, [data-panel='aide'], [data-help]", { timeout: 15000 }).catch(() => {});
  const barres = await page.evaluate(() => [...document.querySelectorAll("h2, h3, summary, [role=heading]")].some((e) => e.textContent?.trim() === "Barres"));
  check(barres, "S3 : « ? » montre la section « Barres »");
  noErrors(w, "S3");
  await ctx.close();
}

/** S4 : fenêtre redimensionnée, profil simple, remise. */
async function s4(browser, base) {
  const { ctx, page, w } = await open(browser, base);
  const t0 = await box(page, ISLAND("outils"));
  await mouseDrag(page, "outils", VP.width - 16 - (t0.x + t0.width) + 4, VP.height - 16 - (t0.y + t0.height) + 4);
  const t1 = await box(page, ISLAND("outils"));
  const kept = await stored(page, "outils");
  check(t1.x > t0.x && t1.y > t0.y && inside(t1), `S4 outils en bas à droite : ${fmt(t0)} → ${fmt(t1)}`);
  await page.setViewportSize({ width: 800, height: 600 });
  await frames(page);
  await page.waitForTimeout(500);
  await frames(page);
  const t2 = await box(page, ISLAND("outils"));
  // D11, D12 bis : passée sur deux rangées, la barre est bornée avec sa hauteur réelle.
  check(inside(t2, { width: 800, height: 600 }), `S4 800 × 600 : outils entier (${fmt(t2)})`);
  await page.setViewportSize(VP);
  await frames(page);
  // OJ15-R : sur une machine lente (GitHub), la barre se repose quelques images après le redimensionnement ; on attend
  // jusqu'à 5 s qu'elle soit revenue, puis on vérifie la place exacte comme avant.
  let t3 = await box(page, ISLAND("outils"));
  for (const fin = Date.now() + 5000; fmt(t3) !== fmt(t1) && Date.now() < fin; t3 = await box(page, ISLAND("outils"))) await frames(page);
  check(fmt(t3) === fmt(t1) && (await stored(page, "outils")) === kept, `S4 retour à 1280 × 800 : place gardée ${fmt(t3)} (avant ${fmt(t1)}), clé non réécrite`);
  // Profil simple.
  await chooseProfile(page, "simple");
  await page.waitForSelector('[data-island="outils"][data-anchor="side-start"]', { timeout: 15000 });
  await frames(page);
  const anchor = await page.getAttribute(ISLAND("outils"), "data-anchor");
  const slots = await page.locator(".rb-slot").count();
  const s = await box(page, ISLAND("outils"));
  const pg = await box(page, ISLAND("menu")); // OT37 : plus de barre des pages dans « Simple »
  const apart = pg.x + pg.width <= s.x + 0.5 || s.x + s.width <= pg.x + 0.5 || pg.y + pg.height <= s.y + 0.5 || s.y + s.height <= pg.y + 0.5;
  check(anchor === "side-start" && slots === 0 && apart, `S4 profil simple : data-anchor ${anchor} (side-start), ${slots} .rb-slot, Menu ${fmt(pg)} sans recouvrir ${fmt(s)}`);
  await mouseDrag(page, "outils", 120, 40);
  const s2 = await box(page, ISLAND("outils"));
  check(s2.x !== s.x || s2.y !== s.y, `S4 profil simple : la barre se déplace (${fmt(s)} → ${fmt(s2)})`);
  await chooseProfile(page, "defaut");
  const t4 = await box(page, ISLAND("outils"));
  check(fmt(t4) === fmt(t1), `S4 retour au profil par défaut : place gardée ${fmt(t4)} (${fmt(t1)})`);
  // Remise par le menu ☰, puis par Réglages.
  await mouseDrag(page, "historique", -60, 150);
  const plain = await open(browser, base);
  const home = await boxes(plain.page, ["outils", "pages", "menu", "historique", "panneaux"]);
  // OT35 (C4) : le panneau d'options, replié lui aussi, est caché tant que Réglages est ouvert : hors de cette comparaison.
  const homeFolded = await plain.page.$$eval(".rb-island[data-island][data-collapsed]", (es) => es.map((e) => e.getAttribute("data-island")));
  await plain.ctx.close();
  for (const way of ["menu", "reglages"]) {
    await mouseDrag(page, "historique", -60, 150);
    await page.click(COLLAPSE("outils")).catch(() => {});
    if (way === "menu") {
      await openMenu(page);
      await page.click(item("bars-reset"));
    } else {
      await openMenu(page);
      await page.click(item("settings"));
      await page.waitForSelector('[data-reglage="barres-reset"]', { state: "visible", timeout: 15000 });
      await page.click('[data-reglage="barres-reset"]');
    }
    await frames(page);
    const now = await boxes(page, ["outils", "pages", "menu", "historique", "panneaux"]);
    const bad = Object.keys(home).filter((id) => fmt(home[id]) !== fmt(now[id]));
    const keys = await deviceKeys(page);
    const folded = await page.$$eval(".rb-island[data-island][data-collapsed]", (es) => es.map((e) => e.getAttribute("data-island")));
    check(bad.length === 0 && keys.length === 0, `S4 remise par ${way === "menu" ? "le menu ☰" : "Réglages"} : places du profil${bad.length ? ` (différent : ${bad.map((id) => `${id} ${fmt(home[id])} → ${fmt(now[id])}`).join(" ; ")})` : ""}, clés restantes : ${keys.join(", ") || "aucune"}, repliés : ${folded.join(", ") || "aucun"}`);
    check(JSON.stringify(folded) === JSON.stringify(homeFolded), `S4 remise par ${way === "menu" ? "le menu ☰" : "Réglages"} : repliées selon le profil (${folded.join(", ") || "aucune"} ; profil : ${homeFolded.join(", ") || "aucune"})`);
    if (way === "reglages") await openMenu(page).catch(() => {});
  }
  noErrors(w, "S4");
  await ctx.close();
}

/** D16 : îlots non déplacés, à leur place de départ, deux à deux sans recouvrement (Pages repliée selon le profil, puis
 *  dépliée) ; poignée de l'îlot d'outils dégagée (le point en son centre est elle), d'au moins 48 × 48 et utilisable au
 *  doigt ; poignée de largeur de Pages (OI60, `.rb-side-grip`) et poignées de déplacement sans recouvrement. */
async function startPlaces(browser, base, vp, touch) {
  const label = `${vp.width} × ${vp.height}${touch ? " au doigt" : ""}`;
  const { ctx, page, w } = await open(browser, base, { viewport: vp, ...(touch ? { hasTouch: true } : {}) });
  const clashes = (sel) =>
    page.$$eval(sel, (es) => {
      const rs = es
        .filter((e) => e.getClientRects().length > 0 && getComputedStyle(e).opacity !== "0") // OT35 (§ 6) : poignée cachée hors survol
        .map((e) => {
          const r = e.getBoundingClientRect();
          const id = e.getAttribute("data-island") ?? e.closest("[data-island]")?.getAttribute("data-island") ?? e.className;
          return { id: `${id}${e.hasAttribute("data-island-grip") ? " (poignée)" : e.classList.contains("rb-side-grip") ? " (largeur)" : ""}`, x: r.x, y: r.y, w: r.width, h: r.height };
        })
        .filter((r) => r.w > 0 && r.h > 0);
      const f = (r) => `${r.id} ${Math.round(r.x)},${Math.round(r.y)} ${Math.round(r.w)}×${Math.round(r.h)}`;
      const out = [];
      for (let i = 0; i < rs.length; i++)
        for (let k = i + 1; k < rs.length; k++) {
          const [a, b] = [rs[i], rs[k]];
          if (!(a.x + a.w <= b.x + 0.5 || b.x + b.w <= a.x + 0.5 || a.y + a.h <= b.y + 0.5 || b.y + b.h <= a.y + 0.5)) out.push(`${f(a)} / ${f(b)}`);
        }
      return { n: rs.length, out, ids: rs.map((r) => r.id) };
    });
  const gripFree = () =>
    page.$eval(GRIP("outils"), (g) => {
      const r = g.getBoundingClientRect();
      const hit = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
      return hit !== null && g.contains(hit);
    });
  for (const state of ["profil", "Pages dépliée"]) {
    if (state === "Pages dépliée" && (await page.getAttribute(ISLAND("pages"), "data-collapsed")) === "1") {
      await page.click(COLLAPSE("pages"));
      await frames(page);
    }
    const c = await clashes(".rb-island");
    check(c.out.length === 0, `S5 départ ${label}, ${state} : ${c.n} îlots (${c.ids.join(", ")}), ${c.out.length} recouvrement(s)${c.out.length ? ` : ${c.out.join(" ; ")}` : ""}`);
    const g = await box(page, GRIP("outils"));
    check((await gripFree()) && (!touch || (g.width >= 44 && g.height >= 44)), `S5 départ ${label}, ${state} : poignée de l'îlot d'outils dégagée, ${g.width} × ${g.height} px${touch ? " (≥ 44 × 44 au doigt)" : ""}`);
    const k = await clashes(".rb-side-grip, [data-island-grip]");
    const side = k.ids.filter((id) => id.endsWith("(largeur)")).length;
    check(k.out.length === 0 && (state === "profil" || side === 1), `S5 départ ${label}, ${state} : ${k.n} poignées (dont ${side} de largeur de Pages), ${k.out.length} recouvrement(s)${k.out.length ? ` : ${k.out.join(" ; ")}` : ""}`);
  }
  if (touch) {
    const cdp = await ctx.newCDPSession(page);
    const t0 = await box(page, ISLAND("outils"));
    await touchDrag(page, cdp, "outils", 40, 160);
    const t1 = await box(page, ISLAND("outils"));
    check(t1.x !== t0.x || t1.y !== t0.y, `S5 ${label} : l'îlot d'outils se déplace au doigt par sa poignée (${fmt(t0)} → ${fmt(t1)})`);
  }
  noErrors(w, `S5 départ ${label}`);
  await ctx.close();
}

/** S5 : rien dans le fichier, rien dans le profil, Pages intacte, annotation en bande, places de départ (D16). */
async function s5(browser, base, tmp) {
  const { ctx, page, w } = await open(browser, base, { hasTouch: true });
  const cdp = await ctx.newCDPSession(page);
  const save = async () => {
    await openMenu(page);
    const dl = page.waitForEvent("download");
    await page.click(item("file-save"));
    const f = join(tmp, `s5-${Math.random().toString(36).slice(2)}.roomboard`);
    await (await dl).saveAs(f);
    const entries = zipEntries(await readFile(f));
    return new Map([...entries].map(([n, b]) => [n, sha256(b)]));
  };
  const same = (a, b) => [...new Set([...a.keys(), ...b.keys()])].filter((n) => a.get(n) !== b.get(n));
  const exportProfile = async () => {
    await clickItem(page, "profiles");
    await page.waitForSelector("[data-profiles]", { timeout: 15000 });
    const dl = page.waitForEvent("download");
    await page.click('[data-profile-cmd="export"]');
    const f = join(tmp, `s5-${Math.random().toString(36).slice(2)}.rbprofile`);
    await (await dl).saveAs(f);
    await page.keyboard.press("Escape");
    return readFile(f, "utf8");
  };
  const h0 = await save();
  const h0b = await save();
  const volatile = same(h0, h0b);
  console.log(`S5 : entrées qui varient d'un enregistrement à l'autre sans geste : ${volatile.join(", ") || "aucune"}`);
  const p0 = await exportProfile();
  await pen(page);
  for (const id of ["options", "panneaux", "historique", "pages"]) await touchDrag(page, cdp, id, 100, 120);
  await page.click(COLLAPSE("historique"));
  await frames(page);
  const h1 = await save();
  const p1 = await exportProfile();
  const diffs = same(h0, h1).filter((n) => !volatile.includes(n));
  check(diffs.length === 0, `S5 : .roomboard identique avant/après les gestes, entrée par entrée (${h0.size} entrées, SHA-256 de chacune ; entrées horodatées exclues : ${volatile.join(", ") || "aucune"}) ; différentes : ${diffs.join(", ") || "aucune"}`);
  const j = JSON.parse(p1);
  const keysDeep = (v) => (Array.isArray(v) ? v.flatMap(keysDeep) : v !== null && typeof v === "object" ? Object.entries(v).flatMap(([k, x]) => [k, ...keysDeep(x)]) : []);
  const bad = keysDeep(j).filter((k) => ["orient", "at", "x", "y", "position", "left", "top"].includes(k));
  check(bad.length === 0 && p0 === p1, `S5 : .rbprofile exporté sans orient ni position, identique à celui d'avant (${p0 === p1 ? "identique" : "différent"})`);
  // Pages répond.
  const pagesBox = await box(page, ISLAND("pages"));
  await page.click(`${ISLAND("pages")} [role="tab"]`).catch(() => {});
  const grips = await page.$$eval(".rb-side-grip, [data-island-grip]", (es) => es.filter((e) => e.getBoundingClientRect().width > 0).map((e) => { const r = e.getBoundingClientRect(); return [r.x, r.y, r.width, r.height]; }));
  let clash = 0;
  for (let i = 0; i < grips.length; i++) for (let k = i + 1; k < grips.length; k++) {
    const [a, b] = [grips[i], grips[k]];
    if (!(a[0] + a[2] <= b[0] + 0.5 || b[0] + b[2] <= a[0] + 0.5 || a[1] + a[3] <= b[1] + 0.5 || b[1] + b[3] <= a[1] + 0.5)) clash++;
  }
  check(pagesBox.width > 0 && clash === 0, `S5 : Pages répond (${fmt(pagesBox)}), ${grips.length} poignées visibles, ${clash} recouvrement(s)`);
  noErrors(w, "S5");
  await ctx.close();
  // Annotation : la barre d'annotation reste en bande (faux hôte).
  const ann = await browser.newContext({ viewport: VP, deviceScaleFactor: 1 });
  const ap = await ann.newPage();
  const aw = watch(ap);
  await ap.goto(`${base}/?fichiers=repli&annotation=faux`);
  await ap.waitForSelector('#stage[data-ready="1"]', { timeout: 30000 });
  await ap.click(item("desktop-annotation"));
  await ap.waitForSelector('.rb-layout[data-mode="annotation"]', { timeout: 15000 });
  await ap.waitForFunction(() => document.body.dataset.annotation === "1", null, { timeout: 15000 });
  await frames(ap);
  const visibleIslands = await ap.$$eval(".rb-island", (els) => els.filter((e) => e.getClientRects().length > 0).length);
  const slot = await ap.locator('.rb-slot [data-toolbar="annotation"], .rb-slot:has([data-toolbar="annotation"])').count();
  const grip = await ap.locator('[data-toolbar="annotation"] [data-island-grip]').count();
  check(slot >= 1 && grip === 0 && visibleIslands === 0, `S5 annotation : ${slot} .rb-slot portant la barre d'annotation, ${grip} poignée d'îlot, ${visibleIslands} îlot visible`);
  noErrors(aw, "S5 annotation");
  await ann.close();
  await startPlaces(browser, base, VP, false);
  await startPlaces(browser, base, { width: 820, height: 1180 }, true);
}

async function main() {
  console.log(`sha ${gitSha()}`);
  if (!existsSync(join(DIST, "index.html"))) {
    console.error(`${LABEL} : ÉCHEC — ${DIST}/index.html absent : construire d'abord l'application (scripts/verifier.sh)`);
    return 1;
  }
  const pw = await loadPlaywright();
  if (!pw) {
    console.error(`${LABEL} : outil absent — Playwright introuvable (npx -y playwright@1.65.1 --version, ou PLAYWRIGHT_MODULE=…)`);
    return 2;
  }
  const server = await serve();
  const base = `http://127.0.0.1:${server.address().port}`;
  const tmp = await mkdtemp(join(tmpdir(), "roomboard-oi61-"));
  const only = arg("--seulement");
  let browser = null;
  try {
    try {
      browser = await pw.chromium.launch({ args: ARGS });
    } catch (e) {
      console.error(`${LABEL} : outil absent — Chromium de Playwright : ${e instanceof Error ? e.message.split("\n")[0] : e}`);
      return 2;
    }
    const all = { S1: () => s1(browser, base), S2: () => s2(browser, base), S3: () => s3(browser, base), S4: () => s4(browser, base), S5: () => s5(browser, base, tmp) };
    for (const [name, run] of Object.entries(all)) {
      if (only !== undefined && only !== name) continue;
      await run();
      console.log(`${name} : OK`);
    }
    console.log(`${LABEL} : OK`);
    return 0;
  } catch (e) {
    console.error(`${LABEL} : ÉCHEC — ${e instanceof Echec ? e.message : e instanceof Error ? e.stack : e}`);
    return 1;
  } finally {
    await browser?.close();
    server.close();
    await rm(tmp, { recursive: true, force: true });
  }
}

process.exitCode = await main();
