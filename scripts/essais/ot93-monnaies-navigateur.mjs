#!/usr/bin/env node
// OT93 : sept monnaies (cadrage docs/plans/ot93-six-monnaies-cadrage.md, S1 à S4). Application construite servie en local,
// Chromium sans tête, au doigt : choix de la monnaie, objets posés, pixels de l'écran, PDF, monnaie inconnue.
// Usage : node scripts/essais/ot93-monnaies-navigateur.mjs [--dist <build>] [--captures <dossier>]
// Code de sortie : 0 réussi, 1 échec, 2 outil absent.
import { spawnSync } from "node:child_process";
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DIST, Echec, ROOT, clickItem, dropFile, loadPlaywright, serve } from "./commun.mjs";
import { BIN, newPage, saved, waitAttr } from "./gestes.mjs";
import { colors, hex, pickTool, same, tapSel, tapWorld } from "./monnaie.mjs";

const argv = process.argv.slice(2);
const flag = (name, d) => { const i = argv.indexOf(name); return i < 0 ? d : argv[i + 1]; };
const captures = flag("--captures");
const pw = await loadPlaywright();
if (!pw) { console.error("Playwright absent (cache npx)"); process.exit(2); }
if (captures) mkdirSync(captures, { recursive: true });
const tmp = mkdtempSync(join(tmpdir(), "ot93-"));
const server = await serve({ dist: flag("--dist", DIST) });
const base = `http://127.0.0.1:${server.address().port}`;
const browser = await pw.chromium.launch({ args: ["--no-sandbox", "--force-color-profile=srgb"] });
const check = (cond, msg) => { if (!cond) throw new Echec(`échec — ${msg}`); console.log(`ok — ${msg}`); };
const shot = async (page, name) => { if (captures) await page.screenshot({ path: join(captures, `${name}.png`), animations: "disabled" }); };
const FULL = { width: 1920, height: 1080 };

/** Monnaie, nombre de pièces, nombre de billets. */
const MONEY = [["GBP", 8, 4], ["USD", 4, 6], ["CNY", 3, 6], ["INR", 5, 6], ["RUB", 4, 7], ["JPY", 6, 3], ["EUR", 8, 5]];
const VALUE = '[data-maths-value="money"]';
const CURRENCY = "select[data-money-currency]";
const coinAt = (i) => [560 + 165 * i, 290];
const noteAt = (i) => [[720, 1200, 1680][i % 3], 490 + 225 * Math.floor(i / 3)];

async function scenario(name, size, run) {
  const s = await newPage(browser, base, { size });
  try {
    await run(s);
    check(s.errors.length === 0, `${name} : aucune erreur dans la page ${s.errors.join(" | ")}`);
  } finally {
    await s.ctx.close();
  }
}
const step = (page, d) => page.locator(`[data-maths-step="money:${d}"]`).click();
/** Pose toutes les valeurs de `code`, de la plus petite pièce au plus grand billet ; rend les formes du fichier enregistré. */
async function poseAll(page, code, coins, notes, tag) {
  await pickTool(page, "money");
  await page.locator(CURRENCY).selectOption(code);
  while (await page.locator('[data-maths-step="money:-1"]').isEnabled()) await step(page, -1);
  for (let i = 0; i < coins + notes; i++) {
    if (i > 0) await step(page, 1);
    await tapWorld(page, i < coins ? coinAt(i) : noteAt(i - coins));
  }
  check(!(await page.locator('[data-maths-step="money:1"]').isEnabled()), `${code} ${tag} : ${coins} pièces et ${notes} billets, puis « + » s'arrête`);
  await page.waitForTimeout(400);
  return (await saved(page, tmp, `${code}-${tag}.roomboard`)).elements.filter((e) => e.kind === "shape");
}
async function exportPdf(page, name) {
  const download = page.waitForEvent("download");
  await clickItem(page, "export-pdf");
  const file = join(tmp, name);
  await (await download).saveAs(file);
  await page.waitForTimeout(500);
  if (captures) copyFileSync(file, join(captures, name));
  return readFileSync(file);
}
const pound = (v) => readFileSync(join(ROOT, `apps/web/src/engine/render/notes/gbp-${v}.jpg`));

async function monnaie([code, coins, notes], tag, size) {
  await scenario(`${code} ${tag}`, size, async ({ page, dialogs }) => {
    const els = await poseAll(page, code, coins, notes, tag);
    check(els.length === coins + notes && els.every((e, i) => e.look?.money?.startsWith(`${code}/${i < coins ? "coin" : "note"}/`)), `${code} ${tag} : une forme par objet, marquée ${code}`);
    await shot(page, `${code.toLowerCase()}-${tag}`);
    if (tag !== "1920") return;
    if (code === "GBP") {
      const bytes = await exportPdf(page, "livres.pdf");
      for (const v of [5, 10, 20, 50]) check(bytes.includes(pound(v)), `PDF : billet de ${v} livres, fichier de la Banque d'Angleterre octet pour octet`);
      check(!dialogs.some((m) => m.includes("taille réelle")), "PDF ordinaire : aucun avis sur les billets");
      await agrandi(page, els.find((e) => e.look.money === "GBP/note/500"), "GBP");
      const big = await exportPdf(page, "livres-agrandi.pdf");
      check(!big.includes(pound(5)) && big.includes(pound(10)) && dialogs.some((m) => m.includes("taille réelle")), "PDF : le billet de 5 livres proche de sa taille réelle passe au dessin simple, et l'avis le dit");
    }
    if (code === "USD") {
      await agrandi(page, els.find((e) => e.look.money === "USD/note/2000"), "USD");
      const bytes = await exportPdf(page, "dollars.pdf");
      check(!bytes.includes("/DCTDecode") && !dialogs.some((m) => m.includes("taille réelle")), "PDF en dollars, un billet à 93 % : aucune image, aucun avis");
    }
    if (code === "JPY") {
      const [ring, hole, note] = await colors(page, [[coinAt(1)[0] - 40, coinAt(1)[1]], coinAt(1), [noteAt(0)[0] + 180, noteAt(0)[1] - 95]]);
      check(same(ring, hex("#dfc15c"), 14) && same(hole, [255, 255, 255], 4), `5 yens : laiton (${ring}), la page se voit par le trou (${hole})`);
      check(same(note, hex("#a5d8ff"), 14), `1 000 yens : papier bleu (${note})`);
    }
  });
}
/** Double la taille du billet `el` dans le tableau enregistré, puis l'ouvre. */
async function agrandi(page, el, code) {
  const file = join(tmp, `${code}-grand.roomboard`);
  const [, , , , e, f] = el.transform;
  const run = spawnSync("node", [BIN, "run", join(tmp, `${code}-1920.roomboard`), "--ops", "-", "--out", file], { encoding: "utf8", input: JSON.stringify({ type: "Transform", ids: [el.id], matrix: [2, 0, 0, 2, -e, -f] }) + "\n" });
  check(run.status === 0, `Billet agrandi ${run.stderr}`);
  await dropFile(page, "#stage", `${code}-grand.roomboard`, readFileSync(file));
  await page.waitForTimeout(1200);
}

/** S1 : la monnaie choisie est gardée sur l'appareil ; les valeurs repartent de l'unité. */
async function memoire() {
  await scenario("Mémoire", { width: 1280, height: 800 }, async ({ page, ctx }) => {
    await pickTool(page, "money");
    check((await page.locator(CURRENCY).inputValue()) === "EUR" && (await page.locator(VALUE).innerText()) === "1 €", "Première fois : l'euro, 1 €");
    const box = await page.locator(CURRENCY).boundingBox();
    check(box.height >= 48, `Liste des monnaies : ${Math.round(box.height)} px de haut, au doigt`);
    await page.locator(CURRENCY).focus();
    for (let i = 0; i < 3; i++) await page.keyboard.press("ArrowDown");
    check((await page.locator(CURRENCY).inputValue()) === "CNY", "Au clavier : trois flèches, trois monnaies plus loin");
    await tapSel(page, "[data-money-drawing]");
    await page.locator(CURRENCY).selectOption("INR");
    await page.keyboard.press("+");
    check((await page.locator(VALUE).innerText()) === "2 roupies", "Après le choix, « + » du clavier change la valeur, pas la monnaie");
    await page.close({ runBeforeUnload: false });
    const again = await ctx.newPage();
    await again.goto(base);
    await waitAttr(again, "data-elements", "0");
    await pickTool(again, "money");
    check((await again.locator(CURRENCY).inputValue()) === "INR" && (await again.locator(VALUE).innerText()) === "1 roupie", "Application rouverte : la roupie est gardée");
  });
}

/** S4 : une monnaie que cette version ne connaît pas. */
async function inconnue() {
  const style = { color: "#1e1e1e", width: 2 };
  const ops = [
    { type: "AddShape", page: "$page:0", shape: "ellipse", x0: 700, y0: 300, x1: 830, y1: 430, style, fill: "#cdd0d2" }, { type: "SetShapeLabel", id: "$1", label: "2 €" },
    { type: "SetStyle", ids: ["$1"], patch: { relief: "slab", money: "XYZ/coin/200" } },
  ];
  const file = join(tmp, "inconnue.roomboard");
  const made = spawnSync("node", [BIN, "run", "--new", "--ops", "-", "--out", file], { encoding: "utf8", input: ops.map((o) => JSON.stringify(o)).join("\n") + "\n" });
  check(made.status === 0, `Fichier à monnaie inconnue fabriqué ${made.stderr}`);
  await scenario("Monnaie inconnue", { width: 1280, height: 800 }, async ({ page }) => {
    await dropFile(page, "#stage", "inconnue.roomboard", readFileSync(file));
    await waitAttr(page, "data-elements", "1");
    const [fill] = await colors(page, [[765, 325]]);
    check(same(fill, hex("#cdd0d2"), 3), `Monnaie inconnue : la forme et son texte (${fill})`);
    await shot(page, "monnaie-inconnue");
  });
}

let code = 0;
try {
  // Scénarios sans lien entre eux : trois à la fois.
  const jobs = [["1920", FULL], ["1280", { width: 1280, height: 800 }]].flatMap(([tag, size]) => MONEY.map((m) => () => monnaie(m, tag, size)));
  jobs.push(memoire, inconnue);
  await Promise.all([1, 2, 3].map(async () => { for (let job; (job = jobs.shift()) !== undefined; ) await job(); }));
  console.log("OT93 : OK");
} catch (e) {
  console.error(e instanceof Echec ? e.message : e);
  code = 1;
} finally {
  await browser.close();
  server.close();
  rmSync(tmp, { recursive: true, force: true });
}
process.exit(code);
