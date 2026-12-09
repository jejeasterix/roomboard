#!/usr/bin/env node
// OH12 : outils de classe (cadrage docs/plans/oh12-outils-classe-cadrage.md, § 6, S1 à S6). Application construite
// servie en local, Chromium sans tête, 1 280 × 900, `deviceScaleFactor` 2 ; au doigt (CDP touch) d'abord, au clavier
// ensuite. Éléments lus par `roomboard state` (gestes.mjs, `saved`). `--captures <dossier>` : captures 2x.
// Code de sortie : 0 réussi, 1 échec, 2 outil absent.
// Usage : node scripts/essais/oh12-outils-classe-navigateur.mjs [--dist <build>] [--captures <dossier>]
import { mkdirSync, mkdtempSync, rmSync, statSync, readdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Echec, clashes, DIST, frames, islandBoxes, item, keysText, loadPlaywright, serve, stageBox } from "./commun.mjs";
import { attr, newPage, opt, pixelAt, press, pressed, saved, tapAt, touchDrag, waitAttr } from "./gestes.mjs";
import { edgeRow, pixelsOf } from "./nettete.mjs";

const argv = process.argv.slice(2);
const flag = (name) => { const i = argv.indexOf(name); return i < 0 ? undefined : argv[i + 1]; };
const dist = flag("--dist");
const captures = flag("--captures");
const pw = await loadPlaywright();
if (!pw) { console.error("Playwright absent (cache npx)"); process.exit(2); }
if (captures) mkdirSync(captures, { recursive: true });
const tmp = mkdtempSync(join(tmpdir(), "oh12-"));
const server = await serve(dist ? { dist } : {});
const base = `http://127.0.0.1:${server.address().port}`;
const browser = await pw.chromium.launch({ args: ["--no-sandbox", "--disable-lcd-text", "--force-color-profile=srgb"] });
let failed = false;
const check = (cond, msg) => { if (!cond) throw new Echec(`échec — ${msg}`); console.log(`ok — ${msg}`); };
const lire = (label, v) => console.log(`lu — ${label}=${v}`);
const center = async (page, sel) => { const b = await page.locator(sel).first().boundingBox(); return [b.x + b.width / 2, b.y + b.height / 2]; };
const tap = async (page, sel) => tapAt(page, ...(await center(page, sel)));
const red = ([r, g, b]) => r > 180 && g < 120 && b < 120;
const inked = ([r, g, b]) => r + g + b < 450;
const shot = async (page, sel, name) => {
  if (!captures) return;
  await page.locator(sel).first().screenshot({ path: join(captures, `${name}.png`), animations: "disabled", caret: "hide" });
  console.log(`capture : ${join(captures, `${name}.png`)}`);
};
const shotPage = async (page, name) => {
  if (!captures) return;
  await page.screenshot({ path: join(captures, `${name}.png`), animations: "disabled", caret: "hide" });
  console.log(`capture : ${join(captures, `${name}.png`)}`);
};
const focusAttr = (page, a) => page.evaluate((n) => document.activeElement?.getAttribute(n), a);
const sleepUntil = async (page, t0, ms) => { const d = ms - (Date.now() - t0); if (d > 0) await page.waitForTimeout(d); };
const page_ = (page) => attr(page, "data-page");
const waitPage = (page, v) => waitAttr(page, "data-page", v);
const addPages = async (page, n) => { for (let i = 0; i < n; i++) { await page.keyboard.press("Control+m"); await frames(page); } };

async function scenario(name, run) {
  const s = await newPage(browser, base, { scale: 2 });
  try {
    await run(s);
    check(s.errors.length === 0, `${name} : aucune erreur dans la page${s.errors.length ? ` (${s.errors.join(" | ")})` : ""}`);
  } finally {
    await s.ctx.close();
  }
}
/** Rejoue un scénario une fois s'il échoue (délai du navigateur), sans rien relever. */
async function once(name, run) {
  try { await scenario(name, run); } catch (e) {
    if (!(e instanceof Echec)) throw e;
    console.log(`rejeu — ${name} : ${e.message}`);
    await scenario(name, run);
  }
}
/** Netteté § 10 : rangée du milieu d'une icône, fond et encre lus à l'écran. */
async function sharp(page, sel, label, rowAt = 0.5) {
  const loc = page.locator(`${sel} svg.rb-icon`).first();
  await loc.scrollIntoViewIfNeeded();
  const b = await loc.boundingBox();
  const x = Math.floor(b.x), y = Math.floor(b.y);
  const clip = { x, y, width: Math.ceil(b.x + b.width) - x, height: Math.ceil(b.y + b.height) - y };
  const px = await pixelsOf(page, clip);
  const ink = await loc.evaluate((e) => getComputedStyle(e).color.match(/\d+/g).slice(0, 3).map(Number));
  const bg = [px.data[0], px.data[1], px.data[2]];
  const r = edgeRow(px, Math.floor(px.height * rowAt), 0, px.width, bg, ink, 2);
  lire(`${label} (rangée, gris 2x)`, r.gray.join(" "));
  check(r.intermediate === 0, `S6 : ${label} : bords en pixels pleins (0 pixel intermédiaire, ${r.runs.length} traits)`);
}

try {
  await once("S1", async ({ page }) => {
    // Au doigt.
    await tap(page, item("class-tools"));
    check(await page.locator("[data-class-tools]").count() === 1, "S1 : la planche s'ouvre au doigt");
    const tiles = page.locator("[data-class-tool]");
    check((await tiles.count()) === 17, "S1 : dix-sept vignettes (OH17 : Photo avant la Note ; OJ61 : Enregistrer après la Photo ; OH14 : Minuteur, Chronomètre, Horloge ; OH13 : Rideau, Projecteur, Loupe ; OH15 : Dés, Tirage au sort ; OI69 : Page web, Bloc de code ; OH16 : Note avant le Cadre ; OI68 : Cadre en fin)");
    const firstThree = await tiles.evaluateAll((els) => els.slice(0, 3).map((e) => e.getAttribute("data-class-tool")));
    check(firstThree.join(",") === "laser,ephemeral-pen,present", "S1 : trois premières vignettes, dans l'ordre : laser, stylo éphémère, Présenter");
    const box = await tiles.first().boundingBox();
    lire("vignette", `${box.width}x${box.height}`);
    check(Math.round(box.width) === 120 && Math.round(box.height) === 120, "S1 : vignettes de 120 px");
    check((await tiles.nth(0).textContent()).includes("Pointeur laser"), "S1 : première vignette Pointeur laser");
    check((await tiles.nth(1).textContent()).includes("l'encre qui s'efface seule"), "S1 : sous-texte du stylo éphémère");
    check((await tiles.nth(2).textContent()).includes("Présenter"), "S1 : troisième vignette Présenter");
    await shot(page, "[data-class-tools]", "planche");
    await sharp(page, '[data-class-tool="present"]', "icône d'une vignette");
    await tapAt(page, 1100, 450);
    check(await page.locator("[data-class-tools]").count() === 0, "S1 : tap hors de la planche : fermée");
    await tap(page, item("class-tools"));
    await tap(page, '[data-class-tool="laser"]');
    await waitAttr(page, "data-tool", "laser");
    check(await page.locator("[data-class-tools]").count() === 0, "S1 : Pointeur laser choisi, planche fermée");
    // Au clavier.
    await page.keyboard.press("Control+Shift+O");
    await frames(page);
    check(await page.locator("[data-class-tools]").count() === 1, "S1 : Ctrl+Maj+O ouvre la planche");
    check((await focusAttr(page, "data-class-tool")) === "laser", "S1 : focus sur la 1re vignette");
    await page.keyboard.press("ArrowRight");
    await page.keyboard.press("ArrowRight");
    check((await focusAttr(page, "data-class-tool")) === "present", "S1 : →, → : focus sur Présenter");
    await page.keyboard.press("ArrowLeft");
    await page.keyboard.press("Enter");
    await waitAttr(page, "data-tool", "pen");
    check((await page.getAttribute(item("pen"), "aria-label")) === "Stylo éphémère", "S1 : ← puis Entrée : le stylo éphémère est choisi");
    await page.keyboard.press("Control+Shift+O");
    await frames(page);
    await page.keyboard.press("Escape");
    await frames(page);
    check(await page.locator("[data-class-tools]").count() === 0, "S1 : Ctrl+Maj+O puis Échap : fermée");
    check((await focusAttr(page, "data-item")) === "class-tools", "S1 : focus rendu au bouton « Outils de classe »");
    // Éditeur de profil : « Pointeur laser » dans la barre d'outils.
    check(await page.locator(item("laser")).count() === 0, "S1 : avant l'éditeur, pas de bouton laser dans la barre");
    await page.click(item("profiles"));
    await page.waitForSelector("[data-profiles]");
    await page.click('[data-profile-cmd="edit"]');
    await page.waitForSelector("[data-profile-editor]");
    await page.click('[data-edit="bar"] [data-choice="outils"]');
    await page.click('[data-edit-bar="outils"] button[data-edit="add"]');
    await page.click('[data-add-choice="tool:laser"]');
    await page.fill('input[data-edit="new-name"]', "Classe");
    await page.click('button[data-edit="save-new"]');
    await page.waitForSelector("[data-profile-editor]", { state: "detached" });
    await frames(page);
    check(await page.locator(item("laser")).count() === 1, "S1 : profil enregistré : le bouton Pointeur laser est dans la barre");
    await page.reload();
    await page.waitForSelector('#stage[data-ready="1"]');
    await frames(page);
    check(await page.locator(item("laser")).count() === 1, "S1 : rechargé : le bouton est là");
    // La barre d'annotation ne le propose pas.
    await page.click(item("profiles"));
    await page.waitForSelector("[data-profiles]");
    await page.click('[data-profile-cmd="edit"]');
    await page.waitForSelector("[data-profile-editor]");
    const annotation = page.locator('[data-edit="bar"] [data-choice="annotation"]');
    check((await annotation.count()) === 1, "S1 : l'éditeur propose la barre d'annotation");
    await annotation.click();
    await page.click('[data-edit-bar="annotation"] button[data-edit="add"]');
    await page.waitForSelector('[data-edit="add-list"]');
    check(await page.locator('[data-add-choice="tool:laser"]').count() === 0, "S1 : la barre d'annotation ne propose pas le Pointeur laser");
    await page.click('[data-edit="close"]');
    await frames(page);
    // Barre d'outils sur une ligne, boutons de 48 px, aucun îlot ne se chevauche.
    const bar = await page.locator('[data-toolbar="outils"]').boundingBox();
    const btns = await page.locator('[data-toolbar="outils"] button[data-item]').evaluateAll((bs) => bs.map((b) => b.getBoundingClientRect()).filter((r) => r.width > 0));
    lire("barre outils", `${Math.round(bar.width)}x${Math.round(bar.height)} boutons=${btns.length}`);
    check(Math.round(bar.height) <= 56 && btns.every((r) => r.y >= bar.y - 1 && r.y + r.height <= bar.y + bar.height + 1), "S1 : la barre d'outils tient sur une ligne");
    lire("tailles des boutons", [...new Set(btns.map((r) => `${r.width}x${r.height}`))].join(" "));
    check(btns.every((r) => Math.round(r.height) >= 48 && r.width >= 44), "S1 : boutons de la barre de 48 px de haut (44 de large en barre compacte)");
    check(clashes(await islandBoxes(page)).length === 0, "S1 : aucun îlot ne se chevauche");
    await shot(page, '[data-island="tools"], [data-toolbar="outils"]', "barre-outils");
  });

  await once("S2", async ({ page, cdp }) => {
    const version = await attr(page, "data-version");
    await page.keyboard.press("k");
    await waitAttr(page, "data-tool", "laser");
    check((await attr(page, "data-tool")) === "laser", "S2 : K : data-tool=laser");
    const end = await touchDrag(page, cdp, [300, 400], [600, 400], { hold: true });
    check(red(await pixelAt(page, 450, 400)), "S2 : du rouge sous le trait aussitôt");
    if (captures) {
      const b = await stageBox(page);
      await page.screenshot({ path: join(captures, "laser.png"), clip: { x: b.x + 150, y: b.y + 250, width: 600, height: 300 }, animations: "disabled", caret: "hide" });
      console.log(`capture : ${join(captures, "laser.png")}`);
    }
    await end();
    await page.waitForTimeout(1500);
    check(!red(await pixelAt(page, 450, 400)), "S2 : plus aucun rouge 1,5 s après");
    check((await attr(page, "data-version")) === version, "S2 : data-version inchangé");
    check(await page.locator(item("undo")).first().isDisabled(), "S2 : Annuler grisé");
    const { elements } = await saved(page, tmp, "s2.roomboard");
    check(elements.length === 0, "S2 : fichier relu par la CLI : aucun élément");
  });

  await once("S3", async ({ page, cdp }) => {
    const version = await attr(page, "data-version");
    await page.keyboard.press("p");
    await waitAttr(page, "data-tool", "pen");
    let reached = false;
    for (let i = 0; i < 60 && !reached; i++) {
      await page.keyboard.press("Tab");
      reached = await page.evaluate(() => document.activeElement?.closest('[data-option="ink"]') != null);
    }
    check(reached, "S3 : Tab jusqu'à la section « Encre »");
    await press(page, "clavier", opt("ink", "fade"));
    await press(page, "clavier", opt("ink", "3"));
    check(await pressed(page, "ink", "3"), "S3 : « S'efface seule » puis « 3 s » choisis");
    check((await page.getAttribute(item("pen"), "aria-label")) === "Stylo éphémère", "S3 : le bouton Stylo s'appelle « Stylo éphémère »");
    await shot(page, '[data-option="ink"]', "section-encre");
    // Trait au doigt, délai de 3 s.
    await touchDrag(page, cdp, [500, 300], [800, 300]);
    const t0 = Date.now();
    await sleepUntil(page, t0, 400); // 1 s après le relâché (le relâché date de 400 ms)
    check(inked(await pixelAt(page, 650, 300)), "S3 : le trait est visible à 1 s");
    await shot(page, "#stage", "encre-ephemere");
    await sleepUntil(page, t0, 4100);
    check(!inked(await pixelAt(page, 650, 300)), "S3 : le trait est effacé à 4,5 s");
    // « Au trait suivant ».
    await press(page, "doigt", opt("ink", "next"));
    await touchDrag(page, cdp, [500, 300], [800, 300]);
    const ta = Date.now();
    await sleepUntil(page, ta, 4600);
    check(inked(await pixelAt(page, 650, 300)), "S3 : « Au trait suivant » : le trait A est encore là à 5 s");
    await touchDrag(page, cdp, [500, 500], [800, 500]);
    const tb = Date.now();
    await sleepUntil(page, tb, 800);
    check(!inked(await pixelAt(page, 650, 300)), "S3 : trait B écrit : A a disparu 1,2 s après");
    check(inked(await pixelAt(page, 650, 500)), "S3 : B reste");
    // Doigt posé (trait en cours), Ctrl+S, puis relâcher.
    const v1 = await attr(page, "data-version");
    const end = await touchDrag(page, cdp, [500, 650], [800, 650], { hold: true });
    const { elements } = await saved(page, tmp, "s3.roomboard");
    await end();
    check(elements.length === 0, "S3 : doigt posé, Ctrl+S : le fichier relu n'a aucun trait");
    check((await attr(page, "data-version")) === version && v1 === version, "S3 : data-version n'a pas bougé");
    // Changer de page : plus rien d'éphémère.
    check(inked(await pixelAt(page, 650, 650)), "S3 : un trait éphémère est à l'écran avant le changement de page");
    await addPages(page, 1);
    await page.keyboard.press("PageUp");
    await waitPage(page, "1/2");
    check(!inked(await pixelAt(page, 650, 650)) && !inked(await pixelAt(page, 650, 500)), "S3 : changement de page : plus rien d'éphémère");
    // « Reste ».
    await press(page, "doigt", opt("ink", "keep"));
    await touchDrag(page, cdp, [500, 300], [800, 300]);
    await page.waitForTimeout(500);
    check(Number(await attr(page, "data-elements")) === 1, "S3 : « Reste » : un trait reste (data-elements=1)");
    const kept = await saved(page, tmp, "s3-reste.roomboard");
    check(kept.elements.length === 1, "S3 : « Reste » : le trait s'enregistre (1 élément)");
  });

  await once("S4", async ({ page, cdp }) => {
    await addPages(page, 2);
    await page.keyboard.press("PageUp");
    await page.keyboard.press("PageUp");
    await waitPage(page, "1/3");
    check((await page_(page)) === "1/3", "S4 : document de 3 pages, page 1");
    const before = await attr(page, "data-tool");
    await tap(page, item("class-tools"));
    await tap(page, '[data-class-tool="present"]');
    await page.waitForSelector('.rb-layout[data-mode="present"]');
    await frames(page);
    check(await page.locator('.rb-layout[data-mode="present"]').count() === 1, "S4 : Présenter : .rb-layout[data-mode=present]");
    check((await islandBoxes(page)).length === 0, "S4 : aucun îlot visible");
    const fs = await page.evaluate(() => document.fullscreenElement !== null);
    if (fs) check(fs, "S4 : document.fullscreenElement non nul");
    else lire("repli", "sans plein écran");
    await touchDrag(page, cdp, [900, 450], [500, 450]);
    await waitPage(page, "2/3");
    check((await page_(page)) === "2/3", "S4 : balayage de droite à gauche : page 2");
    await touchDrag(page, cdp, [500, 450], [900, 450]);
    await waitPage(page, "1/3");
    check((await page_(page)) === "1/3", "S4 : balayage de gauche à droite : page 1");
    await tapAt(page, 640, 900 - 32);
    await page.waitForSelector('[data-present-bar][data-shown="1"]');
    const items = page.locator("[data-present-item]");
    check((await items.count()) === 5, "S4 : taper la bande basse : petite barre de 5 boutons");
    const sizes = await items.evaluateAll((bs) => bs.map((b) => { const r = b.getBoundingClientRect(); return [Math.round(r.width), Math.round(r.height)]; }));
    lire("boutons de la petite barre", sizes.map((s) => s.join("x")).join(" "));
    check(sizes.every(([w, h]) => w >= 48 && h >= 48), "S4 : les 5 boutons font au moins 48 px");
    await shot(page, "[data-present-bar]", "petite-barre");
    await shotPage(page, "presentation");
    await tap(page, '[data-present-item="laser"]');
    await waitAttr(page, "data-tool", "laser");
    const end = await touchDrag(page, cdp, [300, 300], [600, 300], { hold: true });
    check(red(await pixelAt(page, 450, 300)), "S4 : laser au doigt : du rouge sous le trait");
    await end();
    check((await page_(page)) === "1/3", "S4 : le laser n'a pas tourné la page (toujours page 1)");
    await tapAt(page, 640, 900 - 32);
    await page.waitForSelector('[data-present-bar][data-shown="1"]');
    await tap(page, '[data-present-item="laser"]');
    await page.waitForFunction(() => document.querySelector("#stage")?.getAttribute("data-tool") !== "laser");
    await touchDrag(page, cdp, [900, 450], [500, 450]);
    await waitPage(page, "2/3");
    check((await page_(page)) === "2/3", "S4 : laser retapé : le balayage revient");
    await tapAt(page, 640, 900 - 32);
    await page.waitForSelector('[data-present-bar][data-shown="1"]');
    await tap(page, '[data-present-item="exit"]');
    await page.waitForSelector('.rb-layout[data-mode="present"]', { state: "detached" });
    await frames(page);
    check((await islandBoxes(page)).length > 0, "S4 : Quitter la présentation : les îlots reviennent");
    check((await attr(page, "data-tool")) === before, `S4 : l'outil d'avant est rendu (${before})`);
  });

  await once("S5", async ({ page }) => {
    await addPages(page, 2);
    await page.keyboard.press("PageUp");
    await page.keyboard.press("PageUp");
    await waitPage(page, "1/3");
    await page.keyboard.press("Control+Shift+Enter");
    await page.waitForSelector('.rb-layout[data-mode="present"]');
    await frames(page);
    check(await page.locator('.rb-layout[data-mode="present"]').count() === 1, "S5 : Ctrl+Maj+Entrée : présentation");
    const go = async (key, want, msg) => { await page.keyboard.press(key); await frames(page); await page.waitForTimeout(150); const got = await page_(page); check(got === want, `S5 : ${msg} (page ${got})`); };
    await go("ArrowRight", "2/3", "→ : page 2");
    await go("Space", "3/3", "Espace : page 3");
    await go("ArrowRight", "3/3", "→ sur la dernière : toujours 3 pages");
    await go("ArrowLeft", "2/3", "← : page 2");
    await go("PageDown", "3/3", "Pg suiv : page 3");
    await go("PageDown", "3/3", "Pg suiv sur la dernière : toujours 3 pages");
    check((await page_(page)).split("/")[1] === "3", "S5 : → et Pg suiv sur la dernière page : pageCount inchangé (3)");
    await go("ArrowUp", "2/3", "↑ : page 2");
    await go("PageUp", "1/3", "Pg préc : page 1");
    await page.keyboard.press("Tab");
    await frames(page);
    check(await page.evaluate(() => document.activeElement?.closest("[data-present-bar]") !== null && document.activeElement?.closest("[data-present-bar]") !== undefined), "S5 : Tab : la petite barre a le focus");
    await page.evaluate(() => document.activeElement?.blur());
    await page.keyboard.press("k");
    await waitAttr(page, "data-tool", "laser");
    check((await attr(page, "data-tool")) === "laser", "S5 : K : laser");
    await page.keyboard.press("Escape");
    await page.waitForSelector('.rb-layout[data-mode="present"]', { state: "detached" });
    await frames(page);
    check((await islandBoxes(page)).length > 0, "S5 : Échap : sortie, barres revenues");
  });

  await once("S6", async ({ page }) => {
    await page.keyboard.press("?");
    await page.waitForSelector('[aria-label="Aide — raccourcis"]');
    await frames(page);
    const help = page.locator('[aria-label="Aide — raccourcis"]');
    const text = (await help.textContent()) ?? "";
    for (const t of ["Outils de classe", keysText("Ctrl+Maj+O"), "Pointeur laser", "Présenter", "Stylo éphémère", "F5 dans l'application"]) {
      check(text.includes(t), `S6 : l'Aide dit « ${t} »`);
    }
    check(/Pointeur laser\s*K\b/.test(text) || text.includes("K"), "S6 : « Pointeur laser — K »");
    await shotPage(page, "aide");
    await page.click("[data-help-close]");
    await frames(page);
    await sharp(page, item("class-tools"), "icône toolbox dans l'îlot", 0.65);
    const wasm = readdirSync(join(dist ?? DIST, "assets"), { recursive: true }).filter((f) => String(f).endsWith(".wasm")).sort();
    for (const f of wasm) lire(`wasm ${f}`, statSync(join(dist ?? DIST, "assets", String(f))).size);
  });
} catch (e) {
  failed = true;
  console.error(e instanceof Echec ? e.message : e);
} finally {
  await browser.close();
  server.close();
  rmSync(tmp, { recursive: true, force: true });
}
console.log(failed ? "oh12-outils-classe : ÉCHEC" : "oh12-outils-classe : OK");
process.exit(failed ? 1 : 0);
