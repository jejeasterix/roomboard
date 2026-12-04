#!/usr/bin/env node
// Essai OJ7-R4 (reste d'OJ15-R) au navigateur : toucher perdu. Chrome ne donne pas de `click` à un toucher qui commence moins
// de 400 ms environ après la fin d'un autre contact : sur une machine lente (GitHub), le toucher sur « Outils de classe » qui
// suit un trait au Crayon, panneau d'options ouvert, ne faisait rien (`oh13`, `geometrie`). Ici le toucher suit le trait
// sans attente, pour rendre le cas sûr sur toute machine ; puis le même ralenti (processeur divisé par 4).
// S1 : le menu s'ouvre au premier toucher, une seule fois (il est encore ouvert 1 s après : pas de second basculement).
// S2 : un second toucher, ordinaire, le referme (une seule action par toucher).
// S3 : clavier : focus sur le bouton, Entrée, le menu s'ouvre.
// Code de sortie : 0 réussi, 1 échec, 2 outil absent. Joué par scripts/verifier.sh --e2e.
// Usage : node scripts/essais/oj7r4-toucher-apres-trait-navigateur.mjs [--dist <dossier>]
import { Echec, item, loadPlaywright, serve, stageBox } from "./commun.mjs";
import { newPage, tapAt } from "./gestes.mjs";

const arg = (name) => {
  const i = process.argv.indexOf(name);
  return i >= 0 ? process.argv[i + 1] : undefined;
};
const dist = arg("--dist");
const check = (cond, msg) => {
  if (!cond) throw new Echec(`échec — ${msg}`);
  console.log(`ok — ${msg}`);
};
const pw = await loadPlaywright();
if (!pw) {
  console.error("Playwright absent (cache npx)");
  process.exit(2);
}
const server = await serve(dist ? { dist } : {});
const base = `http://127.0.0.1:${server.address().port}`;
const browser = await pw.chromium.launch({ args: ["--no-sandbox"] });
const MENU = "[data-class-tools]";
const menuOpen = async (page) => (await page.locator(MENU).count()) > 0;
const waitMenu = (page, ms = 4000) => page.locator(MENU).first().waitFor({ state: "visible", timeout: ms }).then(() => true, () => false);

/** Trait au doigt au bas de la scène, puis toucher sur « Outils de classe » sans aucune attente après le relâché. */
async function strokeThenTap(page, cdp) {
  const st = await stageBox(page);
  const at = ([x, y]) => ({ x: Math.round(st.x + x), y: Math.round(st.y + y) });
  await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [at([400, st.height - 200])] });
  for (let i = 1; i <= 10; i++) await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [at([400 + 22 * i, st.height - 200 + i])] });
  await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  const b = await page.locator(item("class-tools")).first().boundingBox();
  await tapAt(page, b.x + b.width / 2, b.y + b.height / 2);
}

let failed = false;
try {
  for (const rate of [1, 4]) {
    const s = await newPage(browser, base, { scale: 2 });
    const { page, cdp } = s;
    try {
      await cdp.send("Emulation.setCPUThrottlingRate", { rate });
      await page.keyboard.press("7"); // Crayon : son panneau d'options s'ouvre
      check((await page.locator("[data-options]:not([data-collapsed])").count()) === 1, `processeur ÷${rate} : panneau d'options du Crayon ouvert`);
      await strokeThenTap(page, cdp);
      check(await waitMenu(page), `S1 processeur ÷${rate} : le premier toucher, juste après le trait, ouvre « Outils de classe »`);
      await page.waitForTimeout(1000);
      check(await menuOpen(page), `S1 processeur ÷${rate} : une seule action (le menu est encore ouvert 1 s après)`);
      const b = await page.locator(item("class-tools")).first().boundingBox();
      await page.waitForTimeout(600);
      await tapAt(page, b.x + b.width / 2, b.y + b.height / 2);
      await page.waitForTimeout(1000);
      check(!(await menuOpen(page)), `S2 processeur ÷${rate} : un second toucher referme le menu`);
      check(s.errors.length === 0, `processeur ÷${rate} : aucune erreur dans la page${s.errors.length ? ` (${s.errors.join(" | ")})` : ""}`);
    } finally {
      await s.ctx.close();
    }
  }
  {
    const s = await newPage(browser, base, { scale: 2 });
    const { page } = s;
    try {
      await page.locator(item("class-tools")).first().focus();
      await page.keyboard.press("Enter");
      check(await waitMenu(page), "S3 : au clavier (focus, Entrée), le menu s'ouvre");
    } finally {
      await s.ctx.close();
    }
  }
} catch (e) {
  failed = true;
  console.error(e instanceof Echec ? e.message : e);
} finally {
  await browser.close();
  server.close();
}
console.log(failed ? "OJ7-R4 toucher après un trait : ÉCHEC" : "OJ7-R4 toucher après un trait : OK");
process.exit(failed ? 1 : 0);
