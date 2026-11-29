#!/usr/bin/env node
// OH51 (H18) : la gomme atteint une image posée sous un cadre sans fond. Application construite servie en local, Chromium
// sans tête, `deviceScaleFactor` 2. Image déposée, rectangle sans fond tracé autour (au-dessus d'elle) ; la gomme au doigt
// (protocole CDP) passe au milieu : l'image s'efface, le cadre reste ; puis elle frotte le contour : le cadre s'efface.
// Genres lus par `roomboard state` (gestes.mjs, `saved`). `--captures <dossier>` : captures 2x (avant/, apres/).
// Code de sortie : 0 réussi, 1 échec, 2 outil absent.
// Usage : node scripts/essais/gomme-h18-navigateur.mjs [--dist <build>] [--captures <dossier>]
import { mkdirSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Echec, clickItem, dropFile, frames, loadPlaywright, serve, solidPng, stageMouse } from "./commun.mjs";
import { newPage, saved, touchDrag } from "./gestes.mjs";

const argv = process.argv.slice(2);
const opt = (name) => {
  const i = argv.indexOf(name);
  return i < 0 ? undefined : argv[i + 1];
};
const dist = opt("--dist");
const captures = opt("--captures");

const pw = await loadPlaywright();
if (!pw) {
  console.error("Playwright absent (cache npx)");
  process.exit(2);
}
if (captures) for (const d of ["avant", "apres"]) mkdirSync(join(captures, d), { recursive: true });
const tmp = mkdtempSync(join(tmpdir(), "oh51-h18-"));
const server = await serve(dist ? { dist } : {});
const base = `http://127.0.0.1:${server.address().port}`;
const browser = await pw.chromium.launch({ args: ["--no-sandbox", "--disable-lcd-text", "--force-color-profile=srgb"] });
let failed = false;
const check = (cond, msg) => {
  if (!cond) throw new Echec(`échec — ${msg}`);
  console.log(`ok — ${msg}`);
};

try {
  const { ctx, page, cdp, errors } = await newPage(browser, base, { scale: 2, fold: true });
  try {
    const kinds = async (name) => {
      const { elements } = await saved(page, tmp, `${name}.roomboard`);
      const k = elements.map((e) => e.kind).sort();
      console.log(`lu — ${name} genres=${k.join(",")}`);
      return k;
    };
    const shot = async (name) => {
      if (!captures) return;
      const path = join(captures, name);
      await page.screenshot({ path, animations: "disabled", caret: "hide", scale: "device" });
      console.log(`capture : ${path}`);
    };
    await dropFile(page, "#stage", "bleu.png", solidPng(200, 120, [29, 78, 216]), "image/png", [600, 400]);
    await frames(page);
    await clickItem(page, "rect");
    const m = stageMouse(page);
    await m.move(420, 280);
    await m.down();
    await m.move(780, 520, { steps: 8 });
    await m.up();
    await frames(page);
    const { elements } = await saved(page, tmp, "depart.roomboard");
    const [under, frame] = elements;
    console.log(`lu — depart ${JSON.stringify(elements.map((e) => ({ kind: e.kind, fill: e.shape?.fill })))}`);
    check(elements.length === 2 && under.kind === "image" && frame.kind === "shape" && frame.shape?.fill === null, "départ : une image sous un cadre sans fond");
    await shot("avant/h18-image-sous-cadre.png");
    await clickItem(page, "eraser");
    // Au milieu du cadre, à plus de 100 px de son contour : sur l'image.
    await touchDrag(page, cdp, [560, 400], [640, 400], { steps: 10 });
    const b = await kinds("milieu");
    check(b.join(",") === "shape", "la gomme passe au milieu : l'image s'efface, le cadre reste");
    await shot("apres/h18-image-effacee-cadre-garde.png");
    await page.keyboard.press("Control+z");
    check((await kinds("annule")).join(",") === "image,shape", "un seul Ctrl+Z rend l'image (une étape)");
    await page.keyboard.press("Control+y");
    check((await kinds("retabli")).join(",") === "shape", "Ctrl+Y : le cadre seul");
    await shot("avant/h18-cadre-seul.png");
    // Le long du contour gauche du cadre (x 420).
    await touchDrag(page, cdp, [420, 340], [420, 460], { steps: 12 });
    const c = await kinds("contour");
    check(c.length === 0, "la gomme frotte le contour : le cadre s'efface");
    await shot("apres/h18-cadre-efface.png");
    check(errors.length === 0, `aucune erreur dans la page${errors.length ? ` (${errors.join(" | ")})` : ""}`);
  } finally {
    await ctx.close();
  }
} catch (e) {
  failed = true;
  console.error(e instanceof Echec ? e.message : e);
} finally {
  await browser.close();
  server.close();
  rmSync(tmp, { recursive: true, force: true });
}
console.log(failed ? "gomme-h18 : ÉCHEC" : "gomme-h18 : OK");
process.exit(failed ? 1 : 0);
