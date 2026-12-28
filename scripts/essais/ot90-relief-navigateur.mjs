#!/usr/bin/env node
// OT90 : relief de la base dix et des fractions (cadrage docs/plans/ot90-relief-page-cadrage.md, S1 à S3). Application
// construite servie en local, Chromium sans tête, au doigt : pixels de l'écran, fichier enregistré, PDF exporté.
// Usage : node scripts/essais/ot90-relief-navigateur.mjs [--dist <build>] [--captures <dossier>]
// Code de sortie : 0 réussi, 1 échec, 2 outil absent.
import { spawnSync } from "node:child_process";
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DIST, Echec, ROOT, clickItem, dropFile, frames, item, loadPlaywright, serve } from "./commun.mjs";
import { BIN, attr, newPage, opt, saved, tapAt, waitAttr } from "./gestes.mjs";
import { readLibs, readPdf } from "./fabriques/pdf.mjs";

const argv = process.argv.slice(2);
const flag = (name, d) => { const i = argv.indexOf(name); return i < 0 ? d : argv[i + 1]; };
const captures = flag("--captures");
const pw = await loadPlaywright();
if (!pw) { console.error("Playwright absent (cache npx)"); process.exit(2); }
if (captures) mkdirSync(captures, { recursive: true });
const tmp = mkdtempSync(join(tmpdir(), "ot90-"));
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
/** Images et motifs d'un PDF, formes imbriquées comprises. */
async function pdfObjects(bytes, libs) {
  const { PDFDocument, PDFName } = libs;
  const doc = await PDFDocument.load(bytes);
  return doc.context.enumerateIndirectObjects().filter(([, o]) => o.dict?.get?.(PDFName.of("Subtype")) === PDFName.of("Image")).length;
}

async function blocs(tag, size) {
  await scenario(`Blocs ${tag}`, size, async ({ page }) => {
    await pickTool(page, "base-ten");
    await tapSel(page, opt("baseTen", "hundred")); await tapWorld(page, [900, 520]);
    await tapSel(page, opt("baseTen", "ten")); await tapWorld(page, [1300, 520]);
    await tapSel(page, opt("baseTen", "unit")); await tapWorld(page, [1500, 400]);
    let els = shapes(await elements(page));
    check(els.length === 111 && els.every((e) => e.look?.relief === "block"), `Blocs ${tag} : centaine, dizaine et unité posées, 111 carrés en relief (${els.length})`);
    const unit = els.find((e) => !e.group?.[0]);
    const [x, y] = [unit.transform[4], unit.transform[5]];
    const [face, side, front, shade, away] = await colors(page, [[x + 24, y + 24], [x + 53, y + 30], [x + 28, y + 54], [x + 40, y + 62], [x + 110, y + 24]]);
    check(same(face, hex("#ffd43b")), `Blocs ${tag} : dessus de l'unité au jaune exact (${face})`);
    check(sum(side) < sum(face) - 60 && sum(front) < sum(side), `Blocs ${tag} : flanc droit sombre (${side}), flanc bas plus sombre (${front})`);
    check(sum(shade) < sum(WHITE) - 40 && same(away, WHITE), `Blocs ${tag} : ombre sous le bloc (${shade}), page blanche plus loin (${away})`);
    await shot(page, `blocs-poses-${tag}`);
    await tapSel(page, item("select"));
    const ten = els.filter((e) => e.group?.length === 1);
    await tapWorld(page, [ten[0].transform[4] + 24, ten[0].transform[5] + 24]);
    await waitAttr(page, "data-selection", "10");
    await tapSel(page, '[data-object-bar] [data-selection-action="break-blocks"]');
    els = shapes(await elements(page));
    const free = els.filter((e) => !e.group?.[0]);
    check(free.length === 11 && free.every((e) => e.look?.relief === "block" && e.shape.fill === "#ffd43b"), `Blocs ${tag} : « Casser » : onze unités libres, jaunes, en relief`);
    await shot(page, `blocs-casses-${tag}`);
    await page.keyboard.press("ControlOrMeta+z");
    await frames(page);
    check(shapes(await elements(page)).filter((e) => !e.group?.[0]).length === 1, `Blocs ${tag} : annuler : une étape`);
  });
}

async function fractions(tag, size) {
  await scenario(`Fractions ${tag}`, size, async ({ page }) => {
    await pickTool(page, "fractions");
    await tapSel(page, opt("fractions", "disc"));
    await tapSel(page, opt("fractions", "write"));
    const [cx, cy] = [1150, 480];
    await tapWorld(page, [cx, cy]);
    for (const [dx, dy] of [[70, -70], [70, 70]]) await tapWorld(page, [cx + dx, cy + dy]);
    const els = await elements(page);
    const parts = shapes(els);
    check(parts.length === 4 && parts.every((e) => e.look?.relief === "slab"), `Fractions ${tag} : disque de quatre parts épaisses`);
    check(els.some((e) => e.kind === "text" && e.text.content === "2/4") && parts.filter((e) => e.shape.fill === "#4dabf7").length === 2, `Fractions ${tag} : deux parts prises, « 2/4 »`);
    const [taken, left, shade] = await colors(page, [[cx + 70, cy - 70], [cx - 70, cy - 70], [cx + 111, cy + 116]]);
    check(same(taken, hex("#4dabf7")) && same(left, WHITE), `Fractions ${tag} : part prise au bleu exact (${taken}), part libre blanche (${left})`);
    check(sum(shade) < sum(WHITE) - 40, `Fractions ${tag} : ombre au bord du disque (${shade})`);
    // Parts égales à l'œil : chaque joint est au milieu, à un pixel près.
    const across = await colors(page, Array.from({ length: 41 }, (_, i) => [cx - 20 + i, cy + 70]));
    const dark = across.flatMap((c, i) => (sum(c) < 200 ? [i - 20] : []));
    check(dark.length > 0 && Math.abs(dark.reduce((a, v) => a + v, 0) / dark.length) <= 1.5, `Fractions ${tag} : joint au milieu du disque (${dark})`);
    await shot(page, `fractions-posees-${tag}`);
    if (tag !== "1920") return;
    const download = page.waitForEvent("download");
    await clickItem(page, "export-pdf");
    const file = join(tmp, "relief.pdf");
    await (await download).saveAs(file);
    if (captures) copyFileSync(file, join(captures, "fractions.pdf"));
    const libs = await readLibs(createRequire(join(ROOT, "apps", "web", "package.json")));
    const pdf = await readPdf(readFileSync(file), libs);
    check(pdf.pages === 1 && (await pdfObjects(readFileSync(file), libs)) === 0, "PDF : une page, dessin vectoriel, aucune image");
  });
}

/** Un fichier d'avant OT90 : rectangles sans aspect, fraction de quatre parts dont deux prises, « 2/4 ». */
async function ancien() {
  const page0 = "$page:0";
  const ops = [0, 1, 2, 3].map((i) => ({ type: "AddShape", page: page0, shape: "rect", x0: 660 + 150 * i, y0: 400, x1: 810 + 150 * i, y1: 480, style: { color: "#1e1e1e", width: 3 }, fill: i < 2 ? "#4dabf7" : "#ffffff" }));
  ops.push({ type: "SetText", page: page0, id: null, x: 920, y: 496, content: "2/4", color: "#1e1e1e", size: 32, boxWidth: 80, boxHeight: 40 });
  ops.push({ type: "Group", ids: ["$1", "$2", "$3", "$4", "$5"] });
  const file = join(tmp, "ancien.roomboard");
  const made = spawnSync("node", [BIN, "run", "--new", "--ops", "-", "--out", file], { encoding: "utf8", input: ops.map((o) => JSON.stringify(o)).join("\n") + "\n" });
  check(made.status === 0, `Ancien fichier fabriqué ${made.stderr}`);
  await scenario("Ancien fichier", { width: 1280, height: 800 }, async ({ page }) => {
    await dropFile(page, "#stage", "ancien.roomboard", readFileSync(file));
    await waitAttr(page, "data-elements", "5");
    const [under] = await colors(page, [[1200, 488]]);
    check(same(under, WHITE), `Ancien fichier : fraction plate, sans ombre (${under})`);
    await pickTool(page, "fractions");
    await tapWorld(page, [1035, 440]);
    const els = await elements(page);
    check(els.length === 5 && els.some((e) => e.kind === "text" && e.text.content === "3/4"), "Ancien fichier : reconnu, une part de plus, « 3/4 »");
    check(shapes(els).every((e) => e.look === undefined), "Ancien fichier : toujours plat");
  });
}

let code = 0;
try {
  for (const [tag, size] of [["1920", { width: 1920, height: 1080 }], ["1280", { width: 1280, height: 800 }]]) {
    await blocs(tag, size);
    await fractions(tag, size);
  }
  await ancien();
  console.log("OT90 : OK");
} catch (e) {
  console.error(e instanceof Echec ? e.message : e);
  code = 1;
} finally {
  await browser.close();
  server.close();
  rmSync(tmp, { recursive: true, force: true });
}
process.exit(code);
