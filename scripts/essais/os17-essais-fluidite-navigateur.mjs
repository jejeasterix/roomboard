#!/usr/bin/env node
// OS17 : essais de fluidité (groupe B d'OR90, aperçus d'OS11), dans le navigateur. Les mêmes gestes sont joués sans essai puis
// avec chacun (OU33 : l'image gardée des gestes, allumée par défaut, est éteinte dans le témoin) : la scène doit avoir les mêmes pixels (« reduite » : toile plus petite, à part) et la toile vive doit être
// vide après chaque geste (B1 : aucun reste de trait). Effet propre vérifié : toile opaque, opacité peinte, surface réduite,
// plein écran ; que la copie des « gestes » serve est prouvé par `canvas2d-geste.test.ts`. Aucune durée n'est jugée.
// Code de sortie : 0 réussi, 1 échec, 2 outil absent.
import { Echec, clickItem, empreinteScene, frames, item, loadPlaywright, openOptionSections, serve, stageBox } from "./commun.mjs";

const pw = await loadPlaywright();
if (!pw) {
  console.error("Playwright absent (cache npx)");
  process.exit(2);
}
const argv = process.argv.slice(2);
const dist = argv.indexOf("--dist") >= 0 ? argv[argv.indexOf("--dist") + 1] : undefined;
const server = await serve(dist ? { dist } : {});
const base = `http://127.0.0.1:${server.address().port}/?fichiers=repli`;
const browser = await pw.chromium.launch({ args: ["--no-sandbox"] });
let failed = false;
const check = (cond, msg) => {
  if (!cond) throw new Echec(`échec — ${msg}`);
  console.log(`ok — ${msg}`);
};

/** Ouvre l'application avec `essais`, joue écrire, surligner, choisir par une bande, glisser la sélection et zoomer ; rend les empreintes et l'état. */
async function jouer(essais, { viewport = { width: 1280, height: 900 }, deviceScaleFactor = 1 } = {}) {
  const ctx = await browser.newContext({ viewport, deviceScaleFactor, hasTouch: true });
  const page = await ctx.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  await openOptionSections(page);
  await page.goto(essais === "" ? base : `${base}&essais=${essais}`);
  await page.waitForSelector('#stage[data-ready="1"]', { timeout: 60000 });
  await frames(page);
  const box = await stageBox(page, 500);
  const [cx, cy] = [box.x + box.width / 2, box.y + box.height / 2];
  const vues = [];
  const noter = async () => {
    await frames(page);
    await frames(page);
    vues.push(await page.evaluate(empreinteScene));
  };
  let restes = 0;
  const viveVide = async () => {
    await frames(page);
    restes += await page.evaluate(() => {
      const c = document.querySelector("#interaction");
      return c.getContext("2d").getImageData(0, 0, c.width, c.height).data.reduce((n, v, i) => (i % 4 === 3 && v > 0 ? n + 1 : n), 0);
    });
  };
  const tracer = async (x0, y0, x1, y1) => {
    await page.mouse.move(x0, y0);
    await page.mouse.down();
    await page.mouse.move(x1, y1, { steps: 10 });
    await page.mouse.up();
    await frames(page);
  };
  await page.click(item("pen"));
  for (let i = 0; i < 3; i++) await tracer(cx - 180 + i * 90, cy, cx - 120 + i * 90, cy + 40);
  await noter();
  await viveVide();
  await page.locator('[data-option="opacity"] input[type="range"]').first().fill("40");
  await page.mouse.move(cx - 150, cy + 80);
  await page.mouse.down();
  await page.mouse.move(cx + 100, cy + 90, { steps: 10 });
  await frames(page);
  const vive = await page.evaluate(() => {
    const c = document.querySelector("#interaction");
    return { css: c.style.opacity, plein: c.getContext("2d").getImageData(0, 0, c.width, c.height).data.reduce((m, v, i) => (i % 4 === 3 && v > m ? v : m), 0) };
  });
  await page.mouse.up();
  await noter();
  await viveVide();
  await page.click(item("select"));
  await page.mouse.move(cx - 260, cy - 80);
  await page.mouse.down();
  for (const dx of [80, 160, 240, 320, 420]) {
    await page.mouse.move(cx - 260 + dx, cy + 110, { steps: 2 });
    await noter(); // bande de sélection, pendant le geste
  }
  await page.mouse.up();
  await noter();
  // La sélection est glissée : l'aperçu est peint à chaque pas.
  await page.mouse.move(cx - 150, cy + 20);
  await page.mouse.down();
  for (const d of [20, 50, 90, 130]) {
    await page.mouse.move(cx - 150 + d, cy + 20 + d, { steps: 2 });
    await noter();
  }
  await page.mouse.up();
  await noter();
  await page.keyboard.press("Escape");
  await page.mouse.move(cx, cy);
  await page.keyboard.down("Control");
  for (let i = 0; i < 3; i++) await page.mouse.wheel(0, -100);
  await page.keyboard.up("Control");
  await noter();
  const etat = await page.evaluate(() => {
    const s = document.querySelector("#scene");
    return { alpha: s.getContext("2d").getContextAttributes().alpha, surface: [s.width, s.height], toiles: document.querySelectorAll("#stage canvas#scene").length };
  });
  return { page, ctx, vues, vive, etat, errors, restes };
}

try {
  const temoin = await jouer("sans-gestes"); // OU33 : l'image gardée pendant les gestes est le défaut
  check(temoin.etat.alpha === true && temoin.vive.css === "0.4", `sans essai : toile à alpha, opacité CSS ${temoin.vive.css}`);
  await temoin.ctx.close();
  for (const essais of ["", "effacement,sans-gestes", "opaque,sans-gestes", "surligneur,sans-gestes", "effacement,opaque,surligneur"]) {
    const r = await jouer(essais);
    const nom = essais || "défaut";
    const ecarts = r.vues.flatMap((v, i) => (v === temoin.vues[i] ? [] : [i]));
    check(r.vues.length === temoin.vues.length && ecarts.length === 0, `${nom} : ${r.vues.length} vues aux mêmes pixels${ecarts.length ? ` (écarts : ${ecarts.join(", ")})` : ""}`);
    check(r.restes === 0, `${nom} : toile vive vide après chaque geste (${r.restes} pixels restés)`);
    check(r.etat.alpha === !essais.includes("opaque") && r.etat.toiles === 1, `${nom} : toile de scène ${r.etat.alpha ? "à alpha" : "opaque"}`);
    if (essais.includes("surligneur")) check(r.vive.css === "" && r.vive.plein > 90 && r.vive.plein < 115, `${nom} : opacité peinte (alpha ${r.vive.plein}), aucune en CSS`);
    else check(r.vive.css === "0.4", `${nom} : opacité CSS inchangée`);
    check(r.errors.length === 0, `${nom} : aucune erreur de page ${r.errors.join(" ; ")}`);
    await r.ctx.close();
  }
  const grand = { viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 2 };
  const reduite = await jouer("reduite", grand);
  const [w, h] = reduite.etat.surface;
  check(w * h <= 2560 * 1440 * 1.01 && w > 1900, `reduite : toile de ${w} × ${h} au lieu de 3840 × 2160 environ`);

  // À chaud, par le panneau : l'essai s'éteint, la toile reprend sa taille ; le plein écran entre et sort.
  const p = reduite.page;
  await clickItem(p, "settings");
  await p.click("[data-diagnostic]"); // OT37
  await p.click('button[data-reglage="boundedSurface"]');
  await frames(p);
  const apres = await p.evaluate(() => document.querySelector("#scene").width);
  check(apres > w, `reduite éteint à chaud : largeur ${w} → ${apres}`);
  await p.click('button[data-reglage="fullscreen"]');
  await p.waitForFunction(() => document.fullscreenElement !== null, null, { timeout: 10000 });
  await p.click('button[data-reglage="fullscreen"]');
  await p.waitForFunction(() => document.fullscreenElement === null, null, { timeout: 10000 });
  console.log("ok — plein écran : entré puis quitté au toucher");
  check(reduite.errors.length === 0, `aucune erreur de page ${reduite.errors.join(" ; ")}`);
  await reduite.ctx.close();
  console.log("OS17 essais de fluidité : OK");
} catch (e) {
  failed = true;
  console.error(e instanceof Echec ? e.message : e);
} finally {
  await browser.close();
  server.close();
}
process.exit(failed ? 1 : 0);
