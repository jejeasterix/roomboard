#!/usr/bin/env node
// OT91 : pièces et billets en euros au vrai dessin (cadrage docs/plans/ot91-monnaie-reelle-cadrage.md, S1 à S4). Application
// construite servie en local, Chromium sans tête, au doigt : pixels de l'écran, fichier enregistré, PDF exporté.
// Usage : node scripts/essais/ot91-monnaie-navigateur.mjs [--dist <build>] [--captures <dossier>]
// Code de sortie : 0 réussi, 1 échec, 2 outil absent.
import { spawnSync } from "node:child_process";
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DIST, Echec, ROOT, clickItem, dropFile, frames, item, loadPlaywright, serve } from "./commun.mjs";
import { BIN, attr, newPage, saved, tapAt, waitAttr } from "./gestes.mjs";

const argv = process.argv.slice(2);
const flag = (name, d) => { const i = argv.indexOf(name); return i < 0 ? d : argv[i + 1]; };
const captures = flag("--captures");
const pw = await loadPlaywright();
if (!pw) { console.error("Playwright absent (cache npx)"); process.exit(2); }
if (captures) mkdirSync(captures, { recursive: true });
const tmp = mkdtempSync(join(tmpdir(), "ot91-"));
const server = await serve({ dist: flag("--dist", DIST) });
const base = `http://127.0.0.1:${server.address().port}`;
const browser = await pw.chromium.launch({ args: ["--no-sandbox", "--force-color-profile=srgb"] });
const check = (cond, msg) => { if (!cond) throw new Echec(`échec — ${msg}`); console.log(`ok — ${msg}`); };
let shots = 0;

/** Monde → page (px CSS). */
async function toPage(page, [x, y]) {
  const [z, tx, ty] = (await attr(page, "data-camera")).split(",").map(Number);
  const b = await page.locator("#stage").boundingBox();
  return [b.x + tx + x * z, b.y + ty + y * z];
}
/** Couleurs de l'écran aux points `pts` (monde), lues sur une capture. */
async function colors(page, pts) {
  await frames(page);
  const png = (await page.screenshot({ animations: "disabled" })).toString("base64");
  const at = await Promise.all(pts.map((p) => toPage(page, p)));
  return page.evaluate(async ([src, list]) => {
    const img = new Image();
    img.src = `data:image/png;base64,${src}`;
    await img.decode();
    const c = document.createElement("canvas");
    c.width = img.width;
    c.height = img.height;
    const g = c.getContext("2d");
    g.drawImage(img, 0, 0);
    return list.map(([x, y]) => [...g.getImageData(Math.round(x), Math.round(y), 1, 1).data].slice(0, 3));
  }, [png, at]);
}
const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const same = (a, b, tol = 2) => a.every((v, i) => Math.abs(v - b[i]) <= tol);
const sum = (c) => c[0] + c[1] + c[2];
const WHITE = [255, 255, 255];
const tapSel = async (page, sel) => {
  await page.locator(sel).first().waitFor({ state: "visible", timeout: 15000 });
  const b = await page.locator(sel).first().boundingBox();
  await tapAt(page, b.x + b.width / 2, b.y + b.height / 2);
  await page.waitForTimeout(250);
};
const tapWorld = async (page, p) => { await tapAt(page, ...(await toPage(page, p))); await page.waitForTimeout(300); };
async function pickTool(page, id) {
  if ((await page.locator("[data-class-tools]").count()) === 0) await tapSel(page, item("class-tools"));
  await tapSel(page, '[data-class-tab="maths"]');
  await tapSel(page, `[data-class-tool="${id}"]`);
}
const elements = async (page) => (await saved(page, tmp, `s${shots++}.roomboard`)).elements;
const shapes = (els) => els.filter((e) => e.kind === "shape");
const shot = async (page, name) => { if (captures) await page.screenshot({ path: join(captures, `${name}.png`), animations: "disabled" }); };
async function scenario(name, size, run) {
  const s = await newPage(browser, base, { size });
  try {
    await run(s);
    check(s.errors.length === 0, `${name} : aucune erreur dans la page ${s.errors.join(" | ")}`);
  } finally {
    await s.ctx.close();
  }
}
/** `−` ou `+` du panneau jusqu'à la valeur `want`. */
async function stepTo(page, want) {
  const sel = '[data-maths-value="money.cents"]';
  const order = ["1 c", "2 c", "5 c", "10 c", "20 c", "50 c", "1 €", "2 €", "5 €", "10 €", "20 €", "50 €", "100 €"];
  for (let i = 0; i < 20; i++) {
    const now = (await page.locator(sel).innerText()).trim();
    if (now === want) return;
    const b = page.locator(sel).locator(order.indexOf(now) < order.indexOf(want) ? "xpath=following-sibling::button[1]" : "xpath=preceding-sibling::button[1]");
    await b.click();
  }
  throw new Echec(`échec — valeur ${want} introuvable`);
}
const near = (c, h, tol) => same(c, hex(h), tol);

async function monnaie(tag, size) {
  await scenario(`Monnaie ${tag}`, size, async ({ page, dialogs }) => {
    await pickTool(page, "money");
    const coins = [["1 c", 520], ["2 c", 630], ["5 c", 750], ["10 c", 870], ["20 c", 990], ["50 c", 1120], ["1 €", 1250], ["2 €", 1390]];
    for (const [v, x] of coins) { await stepTo(page, v); await tapWorld(page, [x, 330]); }
    const notes = [["5 €", 740, 520], ["10 €", 1150, 520], ["20 €", 740, 740], ["50 €", 1180, 750]];
    for (const [v, x, y] of notes) { await stepTo(page, v); await tapWorld(page, [x, y]); }
    await page.waitForTimeout(500);
    const els = shapes(await elements(page));
    check(els.length === 12 && els.every((e) => /^EUR\/(coin|note)\/\d+$/.test(e.look?.money ?? "")), `Monnaie ${tag} : douze formes marquées, une par objet (${els.length})`);
    check(els.map((e) => e.shape.label.split("\n")[0]).join() === [...coins, ...notes].map(([v]) => v).join(), `Monnaie ${tag} : la valeur de chacune reste écrite`);
    // Champ libre de chaque pièce : cuivre, or, argent.
    const spot = (v, dx, dy) => { const [, x] = coins.find(([n]) => n === v); return [x + dx, 330 + dy]; };
    const [one, fifty, core2, ring2, paper, away] = await colors(page, [spot("1 c", -32, 0), spot("50 c", 30, -42), spot("2 €", 0, 36), spot("2 €", -54, 0), [580, 520], [500, 200]]);
    check(near(one, "#d4906f", 12), `Monnaie ${tag} : 1 c cuivre (${one})`);
    check(near(fifty, "#dfc15c", 12), `Monnaie ${tag} : 50 c or (${fifty})`);
    check(near(core2, "#dfc15c", 12) && near(ring2, "#cdd0d2", 12), `Monnaie ${tag} : 2 € cœur or (${core2}), anneau argent (${ring2})`);
    check(!near(paper, "#e9ecef", 3) && sum(paper) < sum(WHITE) - 6, `Monnaie ${tag} : billet de 5 € peint par son image (${paper})`);
    check(same(away, WHITE), `Monnaie ${tag} : page blanche à côté`);
    await shot(page, `monnaie-${tag}`);
    if (tag !== "1920") return;
    // S2 : PDF ordinaire, billets à 46 % : vrai dessin, fichiers de la BCE intacts, aucun avis.
    const bytes = await exportPdf(page, "monnaie.pdf");
    for (const v of [5, 10, 20, 50]) check(bytes.includes(readFileSync(join(ROOT, `apps/web/src/engine/render/notes/eur-${v}.jpg`))), `PDF : billet de ${v} €, fichier de la BCE octet pour octet`);
    check(!dialogs.some((m) => m.includes("taille réelle")), "PDF ordinaire : aucun avis sur les billets");
    // S3 : le billet de 5 € doublé tombe à 93 % : dessin simple, et l'avis le dit.
    const five = els.find((e) => e.look.money === "EUR/note/500");
    const file = join(tmp, "grand.roomboard");
    const src = join(tmp, "source.roomboard");
    await saved(page, tmp, "source.roomboard");
    const run = spawnSync("node", [BIN, "run", src, "--ops", "-", "--out", file], { encoding: "utf8", input: JSON.stringify({ type: "Transform", ids: [five.id], matrix: [2, 0, 0, 2, -five.transform[4], -five.transform[5]] }) + "\n" });
    check(run.status === 0, `Billet agrandi ${run.stderr}`);
    await dropFile(page, "#stage", "grand.roomboard", readFileSync(file));
    await page.waitForTimeout(1500);
    await shot(page, "billet-agrandi");
    const big = await exportPdf(page, "grand.pdf");
    check(!big.includes(readFileSync(join(ROOT, "apps/web/src/engine/render/notes/eur-5.jpg"))) && big.includes(readFileSync(join(ROOT, "apps/web/src/engine/render/notes/eur-10.jpg"))), "PDF : le billet de 5 € proche de sa taille réelle perd son image, celui de 10 € la garde");
    check(dialogs.some((m) => m.includes("taille réelle")), "PDF : l'avis dit pourquoi");
  });
}
async function exportPdf(page, name) {
  const download = page.waitForEvent("download");
  await clickItem(page, "export-pdf");
  const file = join(tmp, name);
  await (await download).saveAs(file);
  await page.waitForTimeout(600);
  if (captures) copyFileSync(file, join(captures, name));
  return readFileSync(file);
}

/** S4 : fichier d'avant OT91 : 2 € en deux disques groupés, 50 c, billet « pour jouer ». */
async function ancien() {
  const page0 = "$page:0";
  const style = { color: "#1e1e1e", width: 2 };
  const add = (shape, x0, y0, w, h, fill) => ({ type: "AddShape", page: page0, shape, x0, y0, x1: x0 + w, y1: y0 + h, style, fill });
  const ops = [
    add("ellipse", 700, 300, 103, 103, "#ced4da"), add("ellipse", 715, 315, 73, 73, "#fab005"), { type: "SetShapeLabel", id: "$2", label: "2 €" }, { type: "Group", ids: ["$1", "$2"] },
    add("ellipse", 900, 300, 97, 97, "#fab005"), { type: "SetShapeLabel", id: "$5", label: "50 c" },
    add("rect", 1050, 300, 240, 124, "#e9ecef"), { type: "SetShapeLabel", id: "$7", label: "5 €\npour jouer" },
  ];
  const file = join(tmp, "ancien.roomboard");
  const made = spawnSync("node", [BIN, "run", "--new", "--ops", "-", "--out", file], { encoding: "utf8", input: ops.map((o) => JSON.stringify(o)).join("\n") + "\n" });
  check(made.status === 0, `Ancien fichier fabriqué ${made.stderr}`);
  await scenario("Ancien fichier", { width: 1280, height: 800 }, async ({ page }) => {
    await dropFile(page, "#stage", "ancien.roomboard", readFileSync(file));
    await waitAttr(page, "data-elements", "4");
    const [half, bill] = await colors(page, [[948, 315], [1080, 320]]);
    check(near(half, "#fab005", 2) && near(bill, "#e9ecef", 2), `Ancien fichier : dessin simple gardé (${half} ; ${bill})`);
    await shot(page, "ancien-fichier");
  });
}

let code = 0;
try {
  for (const [tag, size] of [["1920", { width: 1920, height: 1080 }], ["1280", { width: 1280, height: 800 }]]) await monnaie(tag, size);
  await ancien();
  console.log("OT91 : OK");
} catch (e) {
  console.error(e instanceof Echec ? e.message : e);
  code = 1;
} finally {
  await browser.close();
  server.close();
  rmSync(tmp, { recursive: true, force: true });
}
process.exit(code);
