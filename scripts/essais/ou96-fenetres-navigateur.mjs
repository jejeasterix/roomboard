#!/usr/bin/env node
// OU96 : sur un petit écran, une fenêtre d'outil ne cache ni une autre fenêtre ni une barre. Application construite servie en
// local, Chromium sans tête. `--captures <dossier>` : images. `--avant` : chaque contrôle est dit sans arrêter l'essai.
// Usage : node scripts/essais/ou96-fenetres-navigateur.mjs [--dist <build>] [--captures <dossier>] [--avant]
// Code de sortie : 0 réussi (« Fenêtres OU96 : OK »), 1 échec, 2 outil absent.
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { Echec, frames, item, loadPlaywright, serve } from "./commun.mjs";
import { newPage } from "./gestes.mjs";

const argv = process.argv.slice(2);
const flag = (name) => { const i = argv.indexOf(name); return i < 0 ? undefined : argv[i + 1]; };
const dist = flag("--dist");
const captures = flag("--captures");
const avant = argv.includes("--avant");
const pw = await loadPlaywright();
if (!pw) { console.error("Playwright absent (cache npx)"); process.exit(2); }
if (captures) mkdirSync(captures, { recursive: true });
const server = await serve(dist ? { dist } : {});
const base = `http://127.0.0.1:${server.address().port}`;
const browser = await pw.chromium.launch({ args: ["--no-sandbox"], ignoreDefaultArgs: ["--hide-scrollbars"] });
const check = (cond, msg) => {
  if (!cond && !avant) throw new Echec(`échec — ${msg}`);
  console.log(`${cond ? "ok" : "NON (avant)"} — ${msg}`);
};
async function open(page, id) {
  await page.click(item("class-tools"));
  await page.waitForSelector("[data-class-tools]");
  if ((await page.locator(`[data-class-tool="${id}"]`).count()) === 0) await page.click(`[data-class-tab="${id === "calculator" ? "maths" : "classe"}"]`);
  await page.click(`[data-class-tool="${id}"]`);
  await page.waitForTimeout(350);
  await frames(page);
}
/** Paires de fenêtres qui se recouvrent, « Fermer » cachés, boutons de la rangée des couleurs cachés. */
const read = (page) => page.evaluate(() => {
  const all = "[data-time-window], [data-class-window], [data-calculator]";
  const wins = [...document.querySelectorAll(all)];
  const name = (w) => w.dataset.classWindow ?? (w.hasAttribute("data-calculator") ? "calculatrice" : "temps");
  const covered = (e) => { const r = e.getBoundingClientRect(); return document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)?.closest(all) ?? null; };
  const over = wins.flatMap((w, i) => wins.slice(i + 1).flatMap((v) => {
    const [a, b] = [w.getBoundingClientRect(), v.getBoundingClientRect()];
    return a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom ? [`${name(w)}/${name(v)}`] : [];
  }));
  const close = wins.filter((w) => covered([...w.querySelectorAll("button")].find((b) => /^Fermer/.test(b.getAttribute("aria-label") ?? ""))) !== w).map(name);
  const colors = [...document.querySelectorAll("[data-island-context] button")].filter((b) => covered(b) !== null).map((b) => b.getAttribute("aria-label"));
  return { over, close, colors, inside: wins.every((w) => { const r = w.getBoundingClientRect(); return r.left >= 0 && r.top >= 0 && r.right <= innerWidth && r.bottom <= innerHeight; }) };
});
async function scene(name, width, height, tools, then) {
  const { page, ctx } = await newPage(browser, base, { size: { width, height } });
  try {
    for (const t of tools) await open(page, t);
    await then(page, async (w) => { await page.setViewportSize({ width: w, height }); await frames(page); await page.waitForTimeout(200); });
    if (captures) await page.screenshot({ path: join(captures, `${name}-${width}x${height}.png`), animations: "disabled", caret: "hide" });
  } finally {
    await ctx.close();
  }
}

let failed = false;
try {
  // Point 1 : case basse (fenêtre Windows de 1 280 × 800, barre de titre comprise, et moins).
  for (const [width, height] of [[1280, 760], [1280, 700], [1000, 640], [860, 760]]) {
    for (const order of [["timer", "name-draw"], ["name-draw", "timer"]]) {
      await scene(order[0], width, height, order, async (page) => {
        const r = await read(page);
        check(r.over.length === 0 && r.inside, `${order.join(" puis ")} à ${width} × ${height} : aucun recouvrement (${r.over})`);
      });
    }
  }
  // Point 1, élargie : le tirage passe de 362 à 404 px au-delà de 900 px de large.
  await scene("elargie", 820, 1180, ["timer", "name-draw"], async (page, resize) => {
    await resize(1000);
    const r = await read(page);
    check(r.over.length === 0, `minuteur et tirage, de 820 à 1 000 px de large : aucun recouvrement (${r.over})`);
  });
  // Point 2 : trois fenêtres. Elles tiennent à 1 280 et 1 920 ; à 820, chacune garde « Fermer » à découvert.
  for (const [width, height, room] of [[820, 1180, false], [1280, 800, true], [1920, 1080, true]]) {
    await scene("trois", width, height, ["timer", "name-draw", "dice"], async (page) => {
      const r = await read(page);
      check(r.close.length === 0 && r.inside && (!room || r.over.length === 0), `trois fenêtres à ${width} × ${height} : « Fermer » de chacune à découvert (cachés : ${r.close} ; recouvrements : ${r.over})`);
    });
  }
  // La calculatrice ouverte en dernier, sous le minuteur faute de place, passe devant. Pas couvert : le minuteur ouvert après
  // les dés cache encore leur « Fermer », comme avant OU96.
  for (const order of [["timer", "name-draw", "calculator"]]) {
    await scene(order.at(-1), 820, 1180, order, async (page) => {
      const r = await read(page);
      check(r.close.length === 0 && r.inside, `${order.join(" puis ")} à 820 × 1180 : « Fermer » de chacune à découvert (cachés : ${r.close})`);
    });
  }
  // Après une fenêtre descendue sous les couleurs, la suivante tient à côté.
  for (const [width, height, order] of [[1280, 800, ["dice", "stopwatch"]], [1280, 800, ["timer", "stopwatch"]], [1280, 700, ["dice", "timer"]], [1280, 760, ["dice", "stopwatch"]], [1024, 768, ["stopwatch", "stopwatch"]], [860, 800, ["timer", "stopwatch"]]]) {
    await scene(`suite-${order[0]}`, width, height, order, async (page) => {
      const r = await read(page);
      check(r.over.length === 0 && r.inside, `${order.join(" puis ")} à ${width} × ${height} : aucun recouvrement (${r.over})`);
    });
  }
  // Point 3 : une fenêtre seule ne couvre pas la rangée des couleurs quand la case le permet.
  for (const tool of ["stopwatch", "timer"]) {
    for (const [width, height] of [[820, 1180], [1280, 800], [1920, 1080]]) {
      // À 820, le chronomètre (512 px) reste à droite : sous la rangée, il y tient aussi.
      await scene(tool, width, height, [tool], async (page) => {
        const r = await read(page);
        check(r.colors.length === 0 && r.inside, `${tool} seul à ${width} × ${height} : couleurs et épaisseurs à découvert (cachés : ${r.colors})`);
      });
    }
  }
  // 960 × 540 : la place manque, la fenêtre reste entière et fermable.
  await scene("manque", 960, 540, ["stopwatch"], async (page) => {
    const r = await read(page);
    check(r.close.length === 0 && r.inside, "chronomètre à 960 × 540 : dans l'écran, « Fermer » à découvert");
  });
} catch (e) {
  failed = true;
  console.error(e instanceof Echec ? e.message : (e.stack ?? e));
}
await browser.close();
server.close();
console.log(failed ? "Fenêtres OU96 : ÉCHEC" : "Fenêtres OU96 : OK");
process.exit(failed ? 1 : 0);
