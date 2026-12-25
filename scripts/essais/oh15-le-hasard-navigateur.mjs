#!/usr/bin/env node
// OH15 : le hasard (cadrage docs/plans/oh15-le-hasard-cadrage.md, § 6, S1 à S5). Application construite servie en local,
// Chromium sans tête, 1 280 × 900, `deviceScaleFactor` 2 ; au doigt (CDP touch) d'abord, au clavier ensuite. Le hasard
// n'est pas fixé : l'essai lit des bornes et des comptes. Fichiers lus par la CLI construite (`gestes.mjs`, `BIN`).
// `--captures <dossier>` : captures 2x. Code de sortie : 0 réussi, 1 échec, 2 outil absent.
// Usage : node scripts/essais/oh15-le-hasard-navigateur.mjs [--dist <build>] [--captures <dossier>] [--seul <motif>] [--phase avant|apres]
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readdirSync, rmSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DIST, Echec, frames, item, keysText, loadPlaywright, serve, TAB } from "./commun.mjs";
import { BIN, newPage, saved, tapAt, touchDrag } from "./gestes.mjs";
import { edgeRow, fringes, pixelsOf } from "./nettete.mjs";

const argv = process.argv.slice(2);
const flag = (name) => { const i = argv.indexOf(name); return i < 0 ? undefined : argv[i + 1]; };
const dist = flag("--dist");
const captures = flag("--captures");
// `--seul <motif>` : ne joue que les scénarios dont le nom contient le motif (ex. « S7 ipad »).
const seul = flag("--seul");
const pw = await loadPlaywright();
if (!pw) { console.error("Playwright absent (cache npx)"); process.exit(2); }
if (captures) mkdirSync(captures, { recursive: true });
const tmp = mkdtempSync(join(tmpdir(), "oh15-"));
const server = await serve(dist ? { dist } : {});
const base = `http://127.0.0.1:${server.address().port}`;
const browser = await pw.chromium.launch({ args: ["--no-sandbox", "--disable-lcd-text", "--force-color-profile=srgb"] });
const NAMES = ["Alice", "Bruno", "Chloé", "David"];
let failed = false;
const check = (cond, msg) => { if (!cond) throw new Echec(`échec — ${msg}`); console.log(`ok — ${msg}`); };
const lire = (label, v) => console.log(`lu — ${label}=${v}`);
const center = async (page, sel) => { const b = await page.locator(sel).first().boundingBox(); return [b.x + b.width / 2, b.y + b.height / 2]; };
const tap = async (page, sel) => { await tapAt(page, ...(await center(page, sel))); await frames(page); };
const shot = async (page, sel, name) => {
  if (!captures) return;
  await page.locator(sel).first().screenshot({ path: join(captures, `${name}.png`), animations: "disabled", caret: "hide" });
  console.log(`capture : ${join(captures, `${name}.png`)}`);
};
const text = (page, sel) => page.locator(sel).first().textContent();
const faces = (page) => page.$$eval("[data-dice-faces] [data-die]", (ds) => ds.map((d) => Number(d.getAttribute("data-die"))));
const activeIn = (page, kind) => page.evaluate((k) => document.activeElement?.closest(`[data-class-window="${k}"]`) != null, kind);
const elementCount = async (page) => Number(await page.getAttribute("#stage", "data-elements"));
const state = (file, names = false) => {
  const r = spawnSync("node", [BIN, "state", file, ...(names ? ["--names"] : [])], { encoding: "utf8" });
  if (r.status !== 0) throw new Echec(`roomboard state : code ${r.status}`);
  return JSON.parse(r.stdout.trim().split("\n")[0]);
};
async function sharp(page, sel, label, rowAt = 0.5, strict = false) {
  const loc = page.locator(`${sel} svg.rb-icon`).first();
  const b = await loc.boundingBox();
  const x = Math.floor(b.x), y = Math.floor(b.y);
  const px = await pixelsOf(page, { x, y, width: Math.ceil(b.x + b.width) - x, height: Math.ceil(b.y + b.height) - y });
  const ink = await loc.evaluate((e) => getComputedStyle(e).color.match(/\d+/g).slice(0, 3).map(Number));
  const r = edgeRow(px, Math.floor(px.height * rowAt), 0, px.width, [px.data[0], px.data[1], px.data[2]], ink, 2);
  const bg = [px.data[0], px.data[1], px.data[2]];
  const fr = fringes(px, bg, ink);
  lire(`netteté ${label}`, `rangée ${rowAt}: ${r.intermediate} intermédiaires, ${r.runs.length} traits ; franges colorées ${fr}`);
  // Icônes Lucide faites de courbes et de diagonales : le bord net d'une rangée ne vaut que sur un trait droit (rangée choisie
  // pour les Dés) ; pour les deux, aucune frange colorée (gris seuls, § 10).
  if (strict) check(r.intermediate === 0, `S1 : icône ${label} : bords nets sur la rangée des traits droits (0 pixel intermédiaire)`);
  check(fr === 0, `S1 : icône ${label} nette (§ 10, 0 frange colorée)`);
}
async function openTile(page, id) {
  await tap(page, item("class-tools"));
  await page.waitForSelector("[data-class-tools]");
  await tap(page, `[data-class-tool="${id}"]`);
}
async function openTileByKeys(page, id) {
  await page.keyboard.press("Control+Shift+O");
  await page.waitForSelector("[data-class-tools]");
  for (let i = 0; i < 10; i++) {
    if ((await page.evaluate(() => document.activeElement?.getAttribute("data-class-tool"))) === id) break;
    await page.keyboard.press("ArrowRight");
  }
  await page.keyboard.press("Enter");
  await frames(page);
}
async function scenario(name, run, opts = {}) {
  if (seul !== undefined && !name.includes(seul)) return;
  const s = await newPage(browser, base, { scale: 2, ...opts });
  const logs = [];
  s.page.on("console", (m) => logs.push(m.text()));
  try {
    await run(s);
    check(s.errors.length === 0, `${name} : aucune erreur dans la page${s.errors.length ? ` (${s.errors.join(" | ")})` : ""}`);
    check(!logs.some((l) => NAMES.some((n) => l.includes(n))), `${name} : aucun nom d'élève dans la console`);
  } finally {
    await s.ctx.close();
  }
}

try {
  // S1 — les dés au doigt.
  await scenario("S1", async ({ page, cdp }) => {
    await tap(page, item("class-tools"));
    await page.waitForSelector("[data-class-tools]");
    const tiles = await page.locator("[data-class-tool]").count();
    lire("vignettes", tiles);
    check(tiles === 16, "S1 : seize vignettes dans « Classe » (OH17 : Photo avant la Note ; OJ61 : Filmer le tableau après la Photo ; OH14 : le temps ; OH13 : Rideau, Projecteur, Loupe ; OH15 : Dés, Tirage au sort ; OI69 : Page web ; OH16 : Note avant le Cadre ; OI68 : Cadre en fin)");
    await shot(page, "[data-class-tools]", "planche");
    await sharp(page, '[data-class-tool="dice"]', "dices", 0.67, true);
    await sharp(page, '[data-class-tool="name-draw"]', "shuffle");
    await tap(page, '[data-class-tool="dice"]');
    await page.waitForSelector('[data-class-window="dice"]');
    lire("des", (await faces(page)).length);
    check((await faces(page)).length === 2, "S1 : fenêtre « Dés », 2 dés");
    for (let i = 0; i < 3; i++) await tap(page, '[data-dice-more="d6"]');
    check((await faces(page)).length === 5, "S1 : « + » trois fois : 5 dés");
    for (let i = 0; i < 2; i++) await tap(page, '[data-dice-more="d6"]');
    check((await faces(page)).length === 6 && (await page.locator('[data-dice-more="d6"]').isDisabled()), "S1 : 6 dés, « + » grisé");
    await tap(page, "[data-dice-roll]");
    await page.waitForFunction(() => document.querySelector("[data-dice-faces]")?.getAttribute("data-rolling") === "0", null, { timeout: 60000 }); // OT76 : jet en 3D, lent sans carte graphique
    const f = await faces(page);
    const total = Number(await text(page, "[data-dice-total]"));
    lire("total", total);
    check(total >= 6 && total <= 36 && total === f.reduce((a, b) => a + b, 0), "S1 : total de 6 à 36, somme des faces lues");
    await shot(page, '[data-class-window="dice"]', "des");
    const n0 = await elementCount(page);
    await tap(page, "[data-dice-tidy]"); // OT76 : les dés posés prennent les touchers du tableau
    await tap(page, "[data-dice-place]");
    check((await elementCount(page)) === n0 + 1, "S1 : « Poser sur la page » : un texte de plus");
    const { elements } = await saved(page, tmp, "s1.roomboard");
    check(elements.some((e) => e.kind === "text" && e.text?.content === String(total)), "S1 : le texte posé porte le total");
    await page.keyboard.press("ControlOrMeta+z");
    await frames(page);
    check((await elementCount(page)) === n0, "S1 : Annuler retire le texte posé");
    await page.keyboard.press("Control+m");
    await frames(page);
    check((await page.locator('[data-class-window="dice"]').count()) === 1, "S1 : changer de page : la fenêtre reste");
    const bar = await center(page, '[data-class-window="dice"] [data-class-window-bar]');
    const before = await page.locator('[data-class-window="dice"]').boundingBox();
    await touchDrag(page, cdp, bar, [bar[0] - 300, bar[1] + 200]);
    const after = await page.locator('[data-class-window="dice"]').boundingBox();
    const stages = await page.locator(".rb-stages").boundingBox();
    check(after.x < before.x && after.y > before.y, "S1 : glisser la barre : la fenêtre suit");
    check(after.x >= stages.x && after.x + after.width <= stages.x + stages.width + 1, "S1 : la fenêtre reste dans le conteneur");
  });

  // S2 — les dés au clavier, mouvement réduit.
  await scenario("S2", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await openTileByKeys(page, "dice");
    check(await activeIn(page, "dice"), "S2 : Entrée sur la vignette : focus dans la fenêtre");
    for (let i = 0; i < 5; i++) await page.keyboard.press("-");
    check((await faces(page)).length === 1, "S2 : − cinq fois : 1 dé");
    await page.keyboard.press(" ");
    const t1 = Number(await text(page, "[data-dice-total]"));
    await page.keyboard.press("Enter");
    const t2 = Number(await text(page, "[data-dice-total]"));
    check([t1, t2].every((t) => t >= 1 && t <= 6), "S2 : Espace puis Entrée : deux jets de 1 à 6, total aussitôt (mouvement réduit)");
    check((await page.locator("[data-dice-faces]").getAttribute("data-rolling")) === "0", "S2 : aucun roulement sous mouvement réduit");
    await page.keyboard.press("p");
    await frames(page);
    check((await page.getAttribute("#stage", "data-tool")) === "pen", "S2 : P avec la fenêtre focalisée : Stylo choisi (touche non volée)");
    await page.keyboard.press("Escape");
    await frames(page);
    check((await page.locator('[data-class-window="dice"]').count()) === 0, "S2 : Échap ferme la fenêtre");
  });

  // S3 — tirage au doigt, liste retrouvée après enregistrement et réouverture.
  let file = "";
  await scenario("S3", async ({ page, cdp }) => {
    await openTile(page, "name-draw");
    await page.waitForSelector('[data-class-window="draw"]');
    await tap(page, "[data-draw-names]");
    await page.keyboard.type(NAMES.join("\n"));
    await tap(page, "[data-draw-unique]");
    await tap(page, "[data-draw-unique]"); // décochée puis recochée au doigt : cochée
    const seen = new Set();
    for (let i = 0; i < 4; i++) { await tap(page, "[data-draw-go]"); seen.add(await text(page, "[data-draw-result]")); }
    check(seen.size === 4 && [...seen].every((n) => NAMES.includes(n)), "S3 : quatre tirages, quatre noms différents");
    check((await text(page, "[data-draw-done]")) === "Tous les noms sont sortis", "S3 : « Tous les noms sont sortis »");
    await tap(page, "[data-draw-again]");
    check(!(await page.locator("[data-draw-go]").isDisabled()), "S3 : « Recommencer » rend « Tirer »");
    await shot(page, '[data-class-window="draw"]', "tirage");
    await tap(page, "[data-draw-view]");
    const w = await center(page, "[data-wheel]");
    await touchDrag(page, cdp, [w[0] - 60, w[1]], [w[0] + 80, w[1] + 40], { steps: 4 });
    await page.waitForFunction(() => document.querySelector("[data-wheel]")?.getAttribute("data-turning") === "0", null, { timeout: 6000 });
    check(NAMES.includes(await text(page, "[data-draw-result]")), "S3 : balayer la roue : un des quatre noms");
    await shot(page, '[data-class-window="draw"]', "roue");
    ({ file } = await saved(page, tmp, "s3.roomboard"));
    const st = state(file);
    check(JSON.stringify(st.nameLists) === JSON.stringify([{ id: st.nameLists[0]?.id, title: "Classe", count: 4 }]), "S3 : roomboard state : nameLists[0].count = 4");
    check(!JSON.stringify(st).includes("Alice"), "S3 : state sans --names : aucun nom");
    check(JSON.stringify(state(file, true).nameLists[0].names) === JSON.stringify(NAMES), "S3 : state --names : les quatre noms");
    const before = await page.locator(TAB).count();
    const chooser = page.waitForEvent("filechooser");
    await page.keyboard.press("Control+o");
    await (await chooser).setFiles(file);
    await page.waitForFunction((n) => document.querySelectorAll('[role="tab"][data-tab]').length === n, before + 1, { timeout: 15000 });
    await frames(page);
    if ((await page.locator('[data-class-window="draw"]').count()) === 0) await openTile(page, "name-draw");
    await page.waitForSelector('[data-class-window="draw"]');
    if ((await text(page, "[data-draw-view]")) === "Liste") await tap(page, "[data-draw-view]");
    const back = await page.locator("[data-draw-names]").inputValue();
    check(back === NAMES.join("\n"), "S3 : rouvert dans un nouvel onglet : les quatre noms");
    check((await text(page, "[data-draw-count]")) === "4", "S3 : aucun nom marqué tiré après réouverture");
  });

  // S4 — tirage au clavier.
  await scenario("S4", async ({ page }) => {
    await openTileByKeys(page, "name-draw");
    for (let i = 0; i < 8 && !(await page.evaluate(() => document.activeElement?.hasAttribute("data-draw-names"))); i++) await page.keyboard.press("Tab");
    check(await page.evaluate(() => document.activeElement?.hasAttribute("data-draw-names")), "S4 : Tab atteint la zone des noms");
    await page.keyboard.type("Alice");
    await page.keyboard.press("Escape");
    check(await activeIn(page, "draw") && (await page.evaluate(() => document.activeElement?.matches("[data-class-window]"))), "S4 : Échap dans la zone : focus sur la fenêtre, liste gardée");
    const n0 = await elementCount(page);
    await page.evaluate(async (t) => { try { await navigator.clipboard.writeText(t); } catch { /* repli ci-dessous */ } }, "Bruno\nChloé\nDavid");
    await page.evaluate((t) => {
      const e = new ClipboardEvent("paste", { bubbles: true, cancelable: true, clipboardData: new DataTransfer() });
      e.clipboardData.setData("text/plain", t);
      document.activeElement.dispatchEvent(e);
    }, "Bruno\nChloé\nDavid");
    await frames(page);
    check((await page.locator("[data-draw-names]").inputValue()) === NAMES.join("\n"), "S4 : collage hors zone : 3 noms de plus à la fin");
    check((await elementCount(page)) === n0, "S4 : rien n'est collé sur la page");
    await page.keyboard.press("Enter");
    check(NAMES.includes(await text(page, "[data-draw-result]")), "S4 : Entrée : un nom en grand");
    for (let i = 0; i < 12 && !(await page.evaluate(() => document.activeElement?.hasAttribute("data-draw-view"))); i++) await page.keyboard.press("Tab");
    await page.keyboard.press("Enter");
    await page.locator("[data-wheel]").focus();
    await page.keyboard.press("Enter");
    await page.waitForFunction(() => document.querySelector("[data-wheel]")?.getAttribute("data-turning") === "0", null, { timeout: 6000 });
    check(NAMES.includes(await text(page, "[data-draw-result]")), "S4 : la roue tourne et s'arrête sur un nom de la liste");
    // Espace sur un contrôle natif de la fenêtre : l'action du contrôle, pas « espace + glisser » de la table.
    const onUnique = () => page.evaluate(() => document.activeElement?.hasAttribute("data-draw-unique"));
    for (let i = 0; i < 12 && !(await onUnique()); i++) await page.keyboard.press("Tab");
    check(await onUnique(), "S4 : Tab atteint la case « Ne pas tirer deux fois le même »");
    const was = await page.locator("[data-draw-unique]").isChecked();
    await page.keyboard.press(" ");
    await frames(page);
    check((await page.locator("[data-draw-unique]").isChecked()) === !was, "S4 : Espace sur la case : la case change");
    await page.keyboard.press(" ");
    await frames(page);
    check((await page.locator("[data-draw-unique]").isChecked()) === was, "S4 : Espace encore : la case revient");
  });

  // S5 — présentation, Aide, tailles.
  await scenario("S5", async ({ page }) => {
    await openTile(page, "dice");
    await page.locator('[data-class-window="dice"]').focus();
    await page.keyboard.press("Control+Shift+Enter");
    await frames(page);
    const p0 = await page.getAttribute("#stage", "data-page");
    await page.keyboard.press(" ");
    await frames(page);
    await page.waitForFunction(() => document.querySelector("[data-dice-total]")?.textContent !== "", null, { timeout: 60000 }); // OT76 : total à l'arrêt des dés
    check((await page.getAttribute("#stage", "data-page")) === p0 && (await text(page, "[data-dice-total]")) !== "", "S5 : en présentation, Espace jette les dés, la page ne tourne pas");
    await page.keyboard.press("Escape"); // ferme la fenêtre (gardée par la fenêtre)
    await page.keyboard.press("Escape"); // quitte la présentation
    await page.keyboard.press("?");
    await page.waitForSelector("[data-group='Le hasard']");
    const help = (await text(page, "[data-group='Le hasard']")) ?? "";
    for (const t of ["Jeter les dés", "Tirer un nom", "Lancer la roue", "Déplacer la fenêtre", keysText("Ctrl+Entrée")]) check(help.includes(t), `S5 : l'Aide dit « ${t} »`);
    await shot(page, "[data-group='Le hasard']", "aide");
    const wasm = readdirSync(join(dist ?? DIST, "assets"), { recursive: true }).filter((f) => String(f).endsWith(".wasm")).sort();
    for (const f of wasm) lire(`wasm ${f}`, statSync(join(dist ?? DIST, "assets", String(f))).size);
  });
  // OJ7-R2 : calculatrices et fenêtres du hasard ouvertes l'une après l'autre : aucune ne recouvre une autre, toutes entières
  // dans la vue, chacune titrée dès que deux de la même sorte sont ouvertes. Au bureau (1 280 × 800 et 1 440 × 900) et sur
  // iPad (820 × 1 180). `--phase avant` nomme les captures « avant-… » (build de main), sinon « apres-… ».
  const WINS = "[data-calculator], [data-class-window]";
  const phase = flag("--phase") ?? "apres";
  const rectsOf = (page) => page.$$eval(WINS, (els) => els.map((e) => { const r = e.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height, name: e.getAttribute("aria-label") ?? "" }; }));
  const overlap = (a, b) => a.x < b.x + b.w - 0.5 && b.x < a.x + a.w - 0.5 && a.y < b.y + b.h - 0.5 && b.y < a.y + a.h - 0.5;
  const shotView = async (page, name) => {
    if (!captures) return;
    await page.screenshot({ path: join(captures, `${phase}-${name}.png`), animations: "disabled", caret: "hide" });
    console.log(`capture : ${join(captures, `${phase}-${name}.png`)}`);
  };
  async function openMaths(page, id) {
    await tap(page, item("class-tools"));
    await page.waitForSelector("[data-class-tools]");
    await tap(page, '[data-class-tab="maths"]');
    await tap(page, `[data-class-tool="${id}"]`);
  }
  async function noOverlap(page, where, n, names) {
    const rs = await rectsOf(page);
    const vw = await page.evaluate(() => window.innerWidth);
    const vh = await page.evaluate(() => window.innerHeight);
    lire(`fenêtres ${where} (x,y,l,h)`, rs.map((r) => [r.x, r.y, r.w, r.h].map(Math.round).join(",")).join(" | "));
    check(rs.length === n, `${where} : ${n} fenêtres ouvertes (lu : ${rs.length})`);
    let bad = 0;
    for (let i = 0; i < rs.length; i++) for (let j = i + 1; j < rs.length; j++) if (overlap(rs[i], rs[j])) bad++;
    check(bad === 0, `${where} : aucune paire de fenêtres ne se recouvre (${bad} paire(s) en recouvrement)`);
    check(rs.every((r) => r.x >= 0 && r.y >= 0 && r.x + r.w <= vw + 0.5 && r.y + r.h <= vh + 0.5), `${where} : toutes tiennent entières dans la vue`);
    check(rs.map((r) => r.name).join(" / ") === names.join(" / "), `${where} : titres lus « ${names.join(" / ")} » (lu : ${rs.map((r) => r.name).join(" / ")})`);
  }
  for (const [where, size, short] of [["bureau", { width: 1280, height: 800 }, "bureau"], ["bureau large", { width: 1440, height: 900 }, null], ["ipad", { width: 820, height: 1180 }, "ipad"]]) {
    await scenario(`S6 ${where}`, async ({ page }) => {
      await openMaths(page, "calculator");
      await page.waitForSelector("[data-calculator]");
      await openMaths(page, "calculator");
      await page.waitForFunction(() => document.querySelectorAll("[data-calculator]").length === 2);
      await frames(page);
      if (short) await shotView(page, `calc-${short}`);
      await noOverlap(page, `S6 deux calculatrices, ${where}`, 2, ["Calculatrice 1", "Calculatrice 2"]);
      const heads = (await page.locator("[data-calculator] [data-calc-grip] span").allTextContents()).map((t) => t.trim());
      check(heads.join(" / ") === "Calculatrice 1 / Calculatrice 2", `S6 ${where} : chaque calculatrice montre son titre (lu : ${heads.join(" / ")})`);
      // OJ7-R3 : au bureau large, la place existe : aucune calculatrice sur le panneau d'options ni sur la rangée des couleurs.
      // À 1 280 × 800, elle n'existe pas (sous la rangée des couleurs, la calculatrice sortirait de la case) : le repli joue.
      if (size.width >= 1440) {
        const zones = await page.$$eval("[data-options], [data-island-context]", (els) => els.map((e) => { const r = e.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height }; }).filter((r) => r.w > 0 && r.h > 0));
        const rs = await rectsOf(page);
        lire(`S6 zones, ${where} (x,y,l,h)`, zones.map((r) => [r.x, r.y, r.w, r.h].map(Math.round).join(",")).join(" | "));
        check(zones.length === 2, `S6 ${where} : panneau d'options et rangée des couleurs affichés (lu : ${zones.length})`);
        const hits = rs.flatMap((r) => zones.filter((z) => overlap(r, z)).map(() => r.name));
        check(hits.length === 0, `S6 ${where} : aucune calculatrice sur le panneau d'options ni sur la rangée des couleurs (${hits.join(", ") || "aucune"})`);
      }
    }, { size });
    await scenario(`S7 ${where}`, async ({ page }) => {
      await openTile(page, "dice");
      await page.waitForSelector('[data-class-window="dice"]');
      await openTile(page, "name-draw");
      await openTile(page, "dice");
      await page.waitForFunction(() => document.querySelectorAll("[data-class-window]").length === 3);
      await frames(page);
      if (short) await shotView(page, `hasard-${short}`);
      await noOverlap(page, `S7 Dés, Tirage au sort, Dés, ${where}`, 3, ["Dés 1", "Tirage au sort", "Dés 2"]);
    }, { size });
    // OJ7-R3 : la place manque (trois calculatrices et plus à 820) : décalage visible, chaque « Fermer » reste touchable.
    if (short === "ipad") await scenario(`S9 ${where}`, async ({ page }) => {
      for (let i = 1; i <= 3; i++) {
        await openMaths(page, "calculator");
        await page.waitForFunction((n) => document.querySelectorAll("[data-calculator]").length === n, i);
      }
      await frames(page);
      await shotView(page, `trois-calc-${short}`);
      const rs = await rectsOf(page);
      lire(`S9 trois calculatrices, ${where} (x,y,l,h)`, rs.map((r) => [r.x, r.y, r.w, r.h].map(Math.round).join(",")).join(" | "));
      check(rs.every((r) => r.w >= 280), `S9 ${where} : aucune calculatrice rétrécie`);
      const reach = await page.$$eval("[data-calculator]", (els) => els.map((e) => {
        const b = e.querySelector("[data-calc-close]").getBoundingClientRect();
        const top = document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2);
        return { name: e.getAttribute("aria-label"), ok: top !== null && e.contains(top), w: b.width, h: b.height };
      }));
      lire(`S9 « Fermer » touchable, ${where}`, reach.map((r) => `${r.name} ${r.ok ? "oui" : "non"} ${Math.round(r.w)}×${Math.round(r.h)}`).join(" | "));
      check(reach.every((r) => r.ok && r.w >= 48 && r.h >= 48), `S9 ${where} : le « Fermer » de chaque calculatrice est visible et touchable (48 px au moins)`);
      // OJ7-R4 : la 3e ne cache pas l'afficheur de la 2e : le bout droit de chaque afficheur (les chiffres, alignés à droite) est à elle.
      const shown = await page.$$eval("[data-calculator]", (els) => els.map((e) => {
        const d = e.querySelector("[data-calc-display]").getBoundingClientRect();
        const top = document.elementFromPoint(d.right - 24, d.y + d.height / 2);
        return { name: e.getAttribute("aria-label"), ok: top !== null && e.contains(top) };
      }));
      lire(`S9 fin de l'afficheur visible, ${where}`, shown.map((r) => `${r.name} ${r.ok ? "oui" : "non"}`).join(" | "));
      check(shown.every((r) => r.ok), `S9 ${where} : la fin de l'afficheur de chaque calculatrice reste visible`);
    }, { size });
    // OJ7-R3 : calculatrice lâchée au doigt sur le panneau d'options : elle glisse à côté ; au clavier (Maj+flèche gauche),
    // elle ne s'y pose pas non plus.
    // À 1 280 × 800, aucune place ne l'évite (elle sortirait de la case) : elle reste où on la lâche ; essayé au bureau large.
    if (short === "ipad" || where === "bureau large") await scenario(`S10 ${where}`, async ({ page, cdp }) => {
      await openMaths(page, "calculator");
      await page.waitForSelector("[data-calculator]");
      await frames(page);
      const st = await page.locator(".rb-stages").boundingBox();
      const g = await page.locator("[data-calculator] [data-calc-grip]").boundingBox();
      const panel = await page.locator("[data-options]").boundingBox();
      const from = [g.x + g.width / 2 - st.x, g.y + g.height / 2 - st.y];
      await touchDrag(page, cdp, from, [panel.x + panel.width / 2 - st.x, from[1] + 40]);
      await frames(page);
      const zoneHits = () => page.$$eval("[data-calculator]", (els) => {
        const zs = [...document.querySelectorAll("[data-options], [data-island-context]")].map((e) => e.getBoundingClientRect());
        return els.flatMap((e) => { const r = e.getBoundingClientRect(); return zs.filter((z) => r.x < z.right - 0.5 && z.x < r.right - 0.5 && r.y < z.bottom - 0.5 && z.y < r.bottom - 0.5).map(() => 1); }).length;
      });
      await shotView(page, `lacher-${short ?? "bureau-large"}`);
      const r = await page.locator("[data-calculator]").boundingBox();
      lire(`S10 lâchée sur le panneau, ${where} (x,y,l,h)`, [r.x, r.y, r.width, r.height].map(Math.round).join(","));
      check((await zoneHits()) === 0, `S10 ${where} : lâchée sur le panneau, la calculatrice glisse hors du panneau et de la rangée des couleurs`);
      check(r.x + r.width <= st.x + st.width + 0.5 && r.y + r.height <= st.y + st.height + 0.5, `S10 ${where} : elle reste entière dans la case`);
      await page.locator("[data-calculator] [data-calc-grip]").focus();
      for (let i = 0; i < 3; i++) await page.keyboard.press("Shift+ArrowLeft");
      await frames(page);
      check((await zoneHits()) === 0, `S10 ${where} : au clavier (Maj+flèche gauche), elle ne se pose pas sur le panneau`);
    }, { size });
    // OJ7-R2 (relecture) : une fenêtre du temps ouverte après une calculatrice l'évite aussi.
    await scenario(`S8 ${where}`, async ({ page }) => {
      await openMaths(page, "calculator");
      await page.waitForSelector("[data-calculator]");
      await tap(page, item("class-tools"));
      await page.waitForSelector("[data-class-tools]");
      await tap(page, '[data-class-tab="classe"]');
      await tap(page, '[data-class-tool="timer"]');
      await page.waitForSelector("[data-time-window]");
      await frames(page);
      const rs = await page.$$eval("[data-calculator], [data-time-window]", (els) => els.map((e) => { const r = e.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height }; }));
      const vw = await page.evaluate(() => window.innerWidth);
      const vh = await page.evaluate(() => window.innerHeight);
      lire(`S8 calculatrice puis minuteur, ${where} (x,y,l,h)`, rs.map((r) => [r.x, r.y, r.w, r.h].map(Math.round).join(",")).join(" | "));
      check(rs.length === 2, `S8 ${where} : une calculatrice et une fenêtre du temps (lu : ${rs.length})`);
      check(rs.length === 2 && !overlap(rs[0], rs[1]), `S8 ${where} : la fenêtre du temps ne recouvre pas la calculatrice`);
      check(rs.every((r) => r.x >= 0 && r.y >= 0 && r.x + r.w <= vw + 0.5 && r.y + r.h <= vh + 0.5), `S8 ${where} : toutes tiennent entières dans la vue`);
    }, { size });
    // OJ7-R4 : la place manque (1 280 × 800, 820) : la fenêtre neuve ne couvre jamais le panneau d'options déplié ; faute de
    // place hors de lui, il se replie, et ses deux boutons restent libres. Le panneau se rouvre d'un toucher, ou au clavier.
    if (short) await scenario(`S11 ${where}`, async ({ page }) => {
      const hits = () => page.evaluate(() => {
        const o = document.querySelector("[data-options]");
        const z = o?.getBoundingClientRect();
        if (!z) return { folded: null, n: 0 };
        const n = [...document.querySelectorAll("[data-calculator], [data-time-window], [data-class-window]")].filter((e) => {
          const r = e.getBoundingClientRect();
          return r.x < z.right - 0.5 && z.x < r.right - 0.5 && r.y < z.bottom - 0.5 && z.y < r.bottom - 0.5;
        }).length;
        return { folded: o.hasAttribute("data-collapsed"), n };
      });
      const seq = [["maths", "calculator", "[data-calculator]"], ["classe", "timer", "[data-time-window]"], ["classe", "dice", "[data-class-window]"]];
      let folds = 0;
      for (const [tab, id, sel] of seq) {
        await tap(page, item("class-tools"));
        await page.waitForSelector("[data-class-tools]");
        await tap(page, `[data-class-tab="${tab}"]`);
        await tap(page, `[data-class-tool="${id}"]`);
        await page.waitForSelector(sel);
        await frames(page);
        const h = await hits();
        lire(`S11 ${where} après ${id}`, `panneau ${h.folded ? "replié" : "déplié"}, fenêtres dessus ${h.n}`);
        check(h.n === 0, `S11 ${where} : après ${id}, aucune fenêtre ne couvre le panneau d'options (${h.folded ? "replié" : "déplié"})`);
        if (h.folded) folds++;
      }
      await shotView(page, `panneau-${short}`);
      check(folds > 0, `S11 ${where} : la place manque, le panneau s'est replié`);
      const free = await page.$$eval("[data-options-toggle]", (els) => els.every((e) => {
        const b = e.getBoundingClientRect();
        const top = document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2);
        return top !== null && e.contains(top);
      }));
      check(free, `S11 ${where} : le bouton « Options de l'outil » du panneau replié est libre au doigt`);
      await tap(page, "[data-options-toggle]");
      await frames(page);
      check((await page.locator("[data-options]:not([data-collapsed])").count()) === 1, `S11 ${where} : un toucher sur « Options de l'outil » rouvre le panneau`);
      await tap(page, "[data-options-toggle]");
      await page.locator("[data-options-toggle]").focus();
      await page.keyboard.press("Enter");
      await frames(page);
      check((await page.locator("[data-options]:not([data-collapsed])").count()) === 1, `S11 ${where} : au clavier (focus, Entrée), le panneau se rouvre aussi`);
    }, { size });
  }
} catch (e) {
  failed = true;
  console.error(e instanceof Echec ? e.message : e);
} finally {
  await browser.close();
  server.close();
  rmSync(tmp, { recursive: true, force: true });
}
console.log(failed ? "oh15-le-hasard : ÉCHEC" : "oh15-le-hasard : OK");
process.exit(failed ? 1 : 0);
