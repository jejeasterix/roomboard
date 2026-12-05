#!/usr/bin/env node
// OH16 : écrire plus vite (cadrage docs/plans/oh16-ecrire-plus-vite-cadrage.md, § 6, S1 à S5). Application construite servie en
// local, Chromium sans tête, 1 280 × 900, `deviceScaleFactor` 2 ; au doigt (CDP touch) d'abord, au clavier ensuite. Les traits
// rejoués sont ceux de `apps/web/src/engine/straighten-traits.ts` (mêmes points à chaque essai), chargés par esbuild (vite).
// Fichiers lus par la CLI construite (`gestes.mjs`, `BIN`). Lectures d'abord (`lu — …`), captures ensuite.
// `--captures <dossier>` : captures 2x ; `--phase avant|apres` : `avant` ne fait que les captures (sur `--dist`, build de main).
// Code de sortie : 0 réussi, 1 échec, 2 outil absent.
// Usage : node scripts/essais/oh16-ecrire-plus-vite-navigateur.mjs [--dist <build>] [--captures <dossier>] [--seul <motif>] [--phase avant|apres]
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { Echec, frames, item, loadPlaywright, ROOT, serve, stageBox } from "./commun.mjs";
import { marquee, newPage, saved, tapAt, touchDrag } from "./gestes.mjs";
import { edgeRow, fringes, pixelsOf } from "./nettete.mjs";

const argv = process.argv.slice(2);
const flag = (name) => { const i = argv.indexOf(name); return i < 0 ? undefined : argv[i + 1]; };
const dist = flag("--dist");
const captures = flag("--captures");
const phase = flag("--phase") ?? "apres";
const seul = flag("--seul");
const pw = await loadPlaywright();
if (!pw) { console.error("Playwright absent (cache npx)"); process.exit(2); }
if (captures) mkdirSync(captures, { recursive: true });
const tmp = mkdtempSync(join(tmpdir(), "oh16-"));

// Les traits d'essai : le fichier TypeScript du moteur, transpilé puis importé.
const vite = await import(pathToFileURL(join(ROOT, "apps/web/node_modules/vite/dist/node/index.js")).href);
const src = await (await import("node:fs/promises")).readFile(join(ROOT, "apps/web/src/engine/straighten-traits.ts"), "utf8");
const out = await vite.transformWithEsbuild(src, "straighten-traits.ts", { loader: "ts" });
writeFileSync(join(tmp, "traits.mjs"), out.code);
const { TRAITS } = await import(pathToFileURL(join(tmp, "traits.mjs")).href);
const trait = (id) => TRAITS.find((t) => t.id === id);

const server = await serve(dist ? { dist } : {});
const base = `http://127.0.0.1:${server.address().port}`;
const browser = await pw.chromium.launch({ args: ["--no-sandbox", "--disable-lcd-text", "--force-color-profile=srgb"] });
let failed = false;
const check = (cond, msg) => { if (!cond) throw new Echec(`échec — ${msg}`); console.log(`ok — ${msg}`); };
const lire = (label, v) => console.log(`lu — ${label}=${v}`);
const center = async (page, sel) => { const b = await page.locator(sel).first().boundingBox(); return [b.x + b.width / 2, b.y + b.height / 2]; };
const tap = async (page, sel) => { await tapAt(page, ...(await center(page, sel))); await frames(page); };
const tapOn = async (page, x, y) => { const b = await stageBox(page); await tapAt(page, b.x + x, b.y + y); };
const elementCount = async (page) => Number(await page.getAttribute("#stage", "data-elements"));
const view = async (page, name) => {
  if (!captures) return;
  await page.screenshot({ path: join(captures, `${phase}-${name}.png`), animations: "disabled", caret: "hide" });
  console.log(`capture : ${join(captures, `${phase}-${name}.png`)}`);
};
const shotOf = async (page, sel, name) => {
  if (!captures) return;
  await page.locator(sel).first().screenshot({ path: join(captures, `${phase}-${name}.png`), animations: "disabled", caret: "hide" });
  console.log(`capture : ${join(captures, `${phase}-${name}.png`)}`);
};
const watchToasts = () => {
  window.__bulles = [];
  new MutationObserver(() => {
    const t = document.querySelector(".rb-toasts[role=status] .rb-toast-text")?.innerText;
    if (t && window.__bulles.at(-1) !== t) window.__bulles.push(t);
  }).observe(document, { childList: true, subtree: true, characterData: true });
};

/** Doigt : un tracé de bout en bout (touchStart, un point sur deux, touchEnd, 400 ms), points en px de la scène. */
async function touchPath(page, cdp, pts) {
  const box = await stageBox(page);
  const at = ([x, y]) => ({ x: Math.round(box.x + x), y: Math.round(box.y + y) });
  await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [at(pts[0])] });
  for (let i = 1; i < pts.length; i += 2) await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [at(pts[i])] });
  await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  await page.waitForTimeout(400);
  await frames(page);
}
/** Les points d'un trait du jeu, ramenés pour que son coin haut gauche tombe en (ox, oy) de la scène. */
function screenPts(id, ox, oy) {
  const p = trait(id).points;
  const xs = [], ys = [];
  for (let i = 0; i < p.length; i += 3) { xs.push(p[i]); ys.push(p[i + 1]); }
  const [mx, my] = [Math.min(...xs), Math.min(...ys)];
  return xs.map((x, i) => [(x - mx) * Z + ox, (ys[i] - my) * Z + oy]);
}
/** Zoom de la scène (unités de la page → px) : les traits du jeu sont en unités de la page, rejoués à cette échelle. */
let Z = 1;
// Hors du panneau d'options (x < 370) : la page commence en (32, 212).
const SLOT = [[420, 240], [720, 240], [1000, 240], [420, 520], [720, 520], [1000, 520]];
const drawTrait = async (page, cdp, id, slot) => touchPath(page, cdp, screenPts(id, ...SLOT[slot]));

const sig = (e) => {
  if (e.kind === "stroke") return "stroke";
  if (e.kind !== "shape") return e.kind;
  return e.shape.shape === "line" && e.shape.polygon === true ? "line+polygon" : e.shape.shape;
};
const sigOf = { "ellipse-ronde": "ellipse", ellipse: "ellipse", "rectangle-carre": "rect", rectangle: "rect", triangle: "line+polygon", fleche: "arrow", trait: "stroke" };
const elements = async (page, name) => (await saved(page, tmp, `${name}.roomboard`)).elements;
const sizeOf = (e) => [e.shape.w * Math.hypot(e.transform[0], e.transform[1]), e.shape.h * Math.hypot(e.transform[2], e.transform[3])];
const fontSize = (page) => page.$eval("#texte-edition", (el) => parseFloat(getComputedStyle(el).fontSize));

async function sharp(page, sel, label) {
  const loc = page.locator(`${sel} svg.rb-icon`).first();
  const b = await loc.boundingBox();
  const x = Math.floor(b.x), y = Math.floor(b.y);
  const px = await pixelsOf(page, { x, y, width: Math.ceil(b.x + b.width) - x, height: Math.ceil(b.y + b.height) - y });
  const ink = await loc.evaluate((e) => getComputedStyle(e).color.match(/\d+/g).slice(0, 3).map(Number));
  const bg = [px.data[0], px.data[1], px.data[2]];
  const r = edgeRow(px, Math.floor(px.height * 0.5), 0, px.width, bg, ink, 2);
  const fr = fringes(px, bg, ink);
  lire(`netteté ${label}`, `${r.intermediate} intermédiaires, ${r.runs.length} traits ; franges colorées ${fr}`);
  check(fr === 0, `S1 : icône ${label} nette (§ 10, 0 frange colorée)`);
}
async function openNoteTool(page) {
  await tap(page, item("class-tools"));
  await page.waitForSelector("[data-class-tools]");
  await tap(page, '[data-class-tool="sticky-note"]');
}
async function penWithStraighten(page) {
  await tap(page, item("pen"));
  const box = page.locator('[data-options] [data-option-value="straighten"]').first();
  await box.waitFor({ state: "visible", timeout: 15000 });
  if (!(await box.isChecked())) await tap(page, '[data-options] [data-option-value="straighten"]');
  check(await box.isChecked(), "case « Redresser les formes » cochée au doigt");
}
async function scenario(name, run, opts = {}) {
  if (seul !== undefined && !name.includes(seul)) return;
  const s = await newPage(browser, base, { scale: 2, init: watchToasts, ...opts });
  try {
    Z = Number(((await s.page.getAttribute("#stage", "data-camera")) ?? "1").split(",")[0]);
    lire(`${name}.zoom`, Z);
    await run(s);
    check(s.errors.length === 0, `${name} : aucune erreur dans la page${s.errors.length ? ` (${s.errors.join(" | ")})` : ""}`);
  } finally {
    await s.ctx.close();
  }
}

try {
  if (phase === "avant") {
    // Captures « avant » sur le build de main : planche, panneau du Stylo, barre d'un trait choisi.
    const s = await newPage(browser, base, { scale: 2, init: watchToasts });
    try {
      Z = Number(((await s.page.getAttribute("#stage", "data-camera")) ?? "1").split(",")[0]);
      await tap(s.page, item("class-tools"));
      await s.page.waitForSelector("[data-class-tools]");
      await shotOf(s.page, "[data-class-tools]", "planche");
      await tap(s.page, item("class-tools"));
      await tap(s.page, item("pen"));
      await s.page.waitForSelector("[data-options]");
      await view(s.page, "panneau-stylo");
      await drawTrait(s.page, s.cdp, "T06", 0);
      await tap(s.page, item("select"));
      const b = await stageBox(s.page);
      const [first] = screenPts("T06", ...SLOT[0]);
      await s.page.mouse.click(b.x + first[0], b.y + first[1]);
      await frames(s.page);
      await s.page.waitForSelector("[data-object-bar]");
      await view(s.page, "barre-element");
    } finally { await s.ctx.close(); }
  } else {
    // S1 — la Note au doigt.
    await scenario("S1", async ({ page, cdp }) => {
      await tap(page, item("class-tools"));
      await page.waitForSelector("[data-class-tools]");
      const tiles = await page.locator("[data-class-tool]").count();
      lire("vignettes", tiles);
      check(tiles === 15, "S1 : quinze vignettes dans « Classe » (Note juste avant le Cadre)");
      const ids = await page.$$eval("[data-class-tool]", (els) => els.map((e) => e.getAttribute("data-class-tool")));
      const at = ids.indexOf("sticky-note");
      check(at >= 0 && ids[at + 1] === "frame", `S1 : « Note » juste avant « Cadre » (${ids.slice(Math.max(0, at - 1), at + 2).join(", ")})`);
      await sharp(page, '[data-class-tool="sticky-note"]', "sticky-note");
      await shotOf(page, "[data-class-tools]", "planche");
      await tap(page, '[data-class-tool="sticky-note"]');
      await tapOn(page, 450, 300);
      await page.waitForSelector("#texte-edition", { state: "visible", timeout: 15000 });
      check(true, "S1 : un toucher sur la page : la zone d'écriture s'ouvre sur la note");
      await page.keyboard.type("Exercice 3 : en binôme");
      await frames(page);
      await tapOn(page, 900, 700);
      await frames(page);
      await view(page, "note-jaune");
      await tap(page, item("select"));
      let els = await elements(page, "s1a");
      const note = els.find((e) => e.kind === "shape" && e.shape.shape === "rect");
      lire("S1.note", `rect,${note?.shape.fill},"${note?.shape.label}"`);
      check(note !== undefined && note.shape.fill?.toLowerCase() === "#fef08a" && note.shape.label === "Exercice 3 : en binôme", "S1 : la note jaune porte le texte « Exercice 3 : en binôme »");
      const n = els.length;
      await touchDrag(page, cdp, [450, 300], [650, 420]);
      els = await elements(page, "s1b");
      const moved = els.find((e) => e.id === note.id);
      check(els.length === n && moved !== undefined && moved.shape.label === "Exercice 3 : en binôme" && Math.hypot(moved.transform[4] - note.transform[4], moved.transform[5] - note.transform[5]) > 50, "S1 : glisser la note : le texte suit (même élément, même label)");
      await openNoteTool(page);
      await page.waitForSelector('[data-options] [data-option-value="rose"]', { state: "visible" });
      const pastilles = await page.$$eval('[data-options] [data-option="noteColor"] [data-option-value]', (els) => els.map((e) => e.textContent.trim()));
      lire("S1.panneauNote", pastilles.join(","));
      check(pastilles.join(",") === "Jaune,Rose,Vert,Bleu", "S1 : l'outil Note montre les quatre pastilles Jaune, Rose, Vert, Bleu");
      await view(page, "outil-note-panneau");
      await tap(page, '[data-options] [data-option-value="rose"]');
      await touchDrag(page, cdp, [450, 520], [750, 640]);
      await page.waitForSelector("#texte-edition", { state: "visible", timeout: 15000 });
      await page.keyboard.type("À rendre lundi");
      await page.keyboard.press("Escape");
      await frames(page);
      await view(page, "note-rose");
      els = await elements(page, "s1c");
      const rose = els.find((e) => e.kind === "shape" && e.shape.fill?.toLowerCase() === "#fecdd3");
      const [w, h] = rose ? sizeOf(rose).map(Math.round) : [0, 0];
      lire("S1.rose", `${rose?.shape.fill},${w}x${h}`);
      check(rose !== undefined && Math.abs(w - 300 / Z) <= 40 && Math.abs(h - 120 / Z) <= 40, `S1 : « Rose » puis un cadre glissé de 300 × 120 px (zoom ${Z}) : une note rose de ${Math.round(300 / Z)} × ${Math.round(120 / Z)}`);
    });

    // S2 — la Note au clavier.
    await scenario("S2", async ({ page }) => {
      const n0 = await elementCount(page);
      await page.keyboard.press("Shift+N");
      await frames(page);
      await page.keyboard.press("Enter");
      await page.waitForSelector("#texte-edition", { state: "visible", timeout: 15000 });
      check((await elementCount(page)) === n0 + 1, "S2 : Maj+N, Entrée : une note au centre de la vue");
      for (let i = 1; i <= 12; i++) { await page.keyboard.type(`Ligne ${i} du devoir`); if (i < 12) await page.keyboard.press("Enter"); }
      await frames(page);
      const small = await fontSize(page);
      lire("S2.fontSize", small);
      await page.keyboard.press("Escape");
      await frames(page);
      await view(page, "note-texte-reduit");
      const n1 = await elementCount(page);
      check(!(await page.locator("#texte-edition").isVisible()) && n1 === n0 + 1, "S2 : Échap termine l'écriture, la note reste posée");
      check((await page.locator("[data-object-bar]").count()) > 0, "S2 : après Échap, la note est choisie (barre de l'élément)");
      await page.keyboard.press("Control+z");
      await frames(page);
      const u1 = await elementCount(page);
      await page.keyboard.press("Control+z");
      await frames(page);
      const u2 = await elementCount(page);
      lire("S2.annuler", `${n1} -> ${u1} -> ${u2} (départ ${n0})`);
      check(n1 - n0 === 1 && u1 - n0 === 1 && u2 - n0 === 0, `S2 : Ctrl+Z deux fois (texte, puis note) : 1 → 1 → 0 (${n1 - n0} → ${u1 - n0} → ${u2 - n0})`);
      // Rectangle ordinaire au même texte : la zone s'ouvre à 24.
      await page.keyboard.press("r");
      await frames(page);
      const b = await stageBox(page);
      await page.mouse.move(b.x + 400, b.y + 250);
      await page.mouse.down();
      await page.mouse.move(b.x + 650, b.y + 400, { steps: 6 });
      await page.mouse.up();
      await frames(page);
      await page.keyboard.press("v");
      await page.mouse.click(b.x + 400, b.y + 325);
      await frames(page);
      await page.keyboard.press("Enter");
      await page.waitForSelector("#texte-edition", { state: "visible", timeout: 15000 });
      await page.keyboard.type("Ligne 1 du devoir");
      const big = await fontSize(page);
      lire("S2.rectangle", big);
      check(small < 24 && small >= 12, `S2 : le texte réduit reste lisible, de 12 à moins de 24 (${small})`);
      check(small < big, `S2 : le texte d'une note qui déborde est réduit (${small}) ; un rectangle ordinaire reste plus grand (${big})`);
      await page.keyboard.press("Escape");
    });

    // S3 — Redresser les formes au doigt.
    await scenario("S3", async ({ page, cdp }) => {
      await penWithStraighten(page);
      await view(page, "panneau-stylo");
      await drawTrait(page, cdp, "T01", 0);
      await drawTrait(page, cdp, "T06", 1);
      let els = await elements(page, "s3a");
      check(sig(els.at(-1)) === "rect", "S3 : T06 tracé au doigt : un rectangle");
      await page.keyboard.press("Control+z");
      await frames(page);
      els = await elements(page, "s3b");
      check(sig(els.at(-1)) === "stroke", "S3 : Ctrl+Z : le rectangle redevient un trait");
      await page.keyboard.press("Control+y");
      await frames(page);
      els = await elements(page, "s3c");
      check(sig(els.at(-1)) === "rect", "S3 : Ctrl+Y : le rectangle revient");
      await drawTrait(page, cdp, "T09", 2);
      await drawTrait(page, cdp, "T12", 3);
      await drawTrait(page, cdp, "T16", 4);
      els = await elements(page, "s3d");
      const formes = els.map(sig).join(",");
      lire("S3.formes", formes);
      check(formes === "ellipse,rect,line+polygon,arrow,stroke", "S3 : cercle, rectangle, triangle, flèche redressés ; le zigzag reste un trait");
      await view(page, "trait-et-forme");
    });

    // S4 — au clavier : la case, la conversion, le refus, le lot en une étape.
    await scenario("S4", async ({ page, cdp }) => {
      const msg = "Aucune forme reconnue : le trait reste un trait.";
      await page.keyboard.press("p");
      await frames(page);
      let seen = false;
      for (let i = 0; i < 60 && !seen; i++) {
        await page.keyboard.press("Tab");
        seen = await page.evaluate(() => document.activeElement?.getAttribute("data-option-value") === "straighten");
      }
      check(seen, "S4 : Tab jusqu'à la case « Redresser les formes »");
      await page.keyboard.press(" ");
      const on = await page.evaluate(() => document.activeElement.checked);
      await page.keyboard.press(" ");
      const off = await page.evaluate(() => document.activeElement.checked);
      lire("S4.case", `Espace : ${on}, Espace : ${off}`);
      check(on === true && off === false, "S4 : Espace coche, Espace décoche");
      await page.evaluate(() => document.activeElement.blur());
      // Carré tracé, case décochée : un trait ; puis un autre trait par-dessus.
      await touchPath(page, cdp, screenPts("T06", ...SLOT[0]));
      await touchPath(page, cdp, screenPts("T15", ...SLOT[3]));
      let els = await elements(page, "s4a");
      check(els.map(sig).join(",") === "stroke,stroke", "S4 : case décochée : le rectangle tracé reste un trait");
      await page.keyboard.press("v");
      await frames(page);
      const b = await stageBox(page);
      const [p0] = screenPts("T06", ...SLOT[0]);
      await page.mouse.click(b.x + p0[0], b.y + p0[1]);
      await frames(page);
      await page.keyboard.press("Alt+Shift+F");
      await frames(page);
      els = await elements(page, "s4b");
      check(els.map(sig).join(",") === "rect,stroke", "S4 : v, clic, Alt+Maj+F : un rectangle, au même rang (sous le trait)");
      // Spirale : refus, bouton absent.
      await page.keyboard.press("p");
      await touchPath(page, cdp, screenPts("T17", ...SLOT[2]));
      await page.keyboard.press("v");
      await frames(page);
      const [s0] = screenPts("T17", ...SLOT[2]);
      await page.mouse.click(b.x + s0[0], b.y + s0[1]);
      await frames(page);
      await page.keyboard.press("Alt+Shift+F");
      await frames(page);
      const said = (await page.textContent("#etat")) ?? "";
      lire("S4.message", JSON.stringify(said));
      check(said.includes(msg), `S4 : la spirale : « ${msg} »`);
      const sel = await page.locator("[data-object-bar]").isVisible() ? 1 : 0;
      const btn = await page.locator('[data-selection-action="to-shape"]').count();
      check(sel === 1 && btn === 0, "S4 : la barre de la spirale n'offre pas « Convertir en forme »");
      // Rond + texte + triangle choisis ; « Convertir en forme » au doigt ; un Ctrl+Z rend les deux traits.
      await page.keyboard.press("v");
      await marquee(page, [385, 225], [1240, 880]);
      await page.keyboard.press("Delete");
      await frames(page);
      check((await elementCount(page)) === 0, "S4 : page vidée avant l'essai du lot");
      await page.keyboard.press("p");
      await drawTrait(page, cdp, "T01", 0);
      await page.keyboard.press("t");
      await tapOn(page, 450, 780);
      await page.waitForSelector("#texte-edition", { state: "visible", timeout: 15000 });
      await page.keyboard.type("texte");
      await page.keyboard.press("Escape");
      await page.keyboard.press("p");
      await drawTrait(page, cdp, "T09", 2);
      await page.keyboard.press("v");
      await frames(page);
      const before = (await elements(page, "s4c")).map(sig).join(",");
      lire("S4.pile", before);
      const [c0] = screenPts("T01", ...SLOT[0]);
      const [t0] = screenPts("T09", ...SLOT[2]);
      await page.mouse.click(b.x + c0[0], b.y + c0[1]);
      await page.keyboard.down("Shift");
      await page.mouse.click(b.x + t0[0], b.y + t0[1]);
      await page.keyboard.up("Shift");
      await frames(page);
      await page.waitForSelector("[data-object-bar]");
      if ((await page.locator('[data-object-bar] [data-selection-action="to-shape"]').count()) === 0) await tap(page, "[data-object-bar] [data-object-more]");
      await view(page, "barre-element");
      await tap(page, '[data-selection-action="to-shape"]');
      const after = (await elements(page, "s4d")).map(sig).join(",");
      lire("S4.lot", `${before} -> ${after}`);
      check(after === "ellipse,text,line+polygon", "S4 : « Convertir en forme » : le rond et le triangle deviennent des formes, le texte reste entre eux");
      await page.keyboard.press("Control+z");
      await frames(page);
      const back = (await elements(page, "s4e")).map(sig).join(",");
      check(back === before, "S4 : un seul Ctrl+Z rend les deux traits");
    });

    // S5 — six traits, case cochée au doigt.
    await scenario("S5", async ({ page, cdp }) => {
      await penWithStraighten(page);
      const ids = ["T01", "T06", "T09", "T12", "T16", "T25"];
      for (let i = 0; i < ids.length; i++) await drawTrait(page, cdp, ids[i], i);
      const els = await elements(page, "s5");
      check(els.length === ids.length, `S5 : six éléments (${els.length})`);
      ids.forEach((id, i) => {
        const want = sigOf[trait(id).auto];
        const got = sig(els[i]);
        check(got === want, `S5 ${id} : ${trait(id).label} → ${want}`);
        if (trait(id).auto === "ellipse-ronde") {
          const [w, h] = sizeOf(els[i]);
          check(Math.abs(w - h) / Math.max(w, h) < 0.06, `S5 ${id} : cercle rond (${Math.round(w)} × ${Math.round(h)})`);
        }
      });
      await view(page, "cinq-formes");
    });
  }
} catch (e) {
  failed = true;
  console.error(e instanceof Echec ? e.message : e);
} finally {
  await browser.close();
  server.close();
  rmSync(tmp, { recursive: true, force: true });
}
console.log(failed ? "oh16-ecrire-plus-vite : ÉCHEC" : "oh16-ecrire-plus-vite : OK");
process.exit(failed ? 1 : 0);
