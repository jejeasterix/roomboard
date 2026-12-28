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
  // Une fenêtre peut couvrir le bouton (chronomètre à 1 180 × 820, déjà le cas avant OU96) : l'essai l'actionne alors sans pointeur.
  await page.click(item("class-tools"), { timeout: 3000 }).catch(() => page.locator(item("class-tools")).dispatchEvent("click"));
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
/** La fenêtre de devant (`front`, son outil) montre son « Fermer » ; chaque autre a un bord visible qui, touché, la ramène. */
async function reachable(page, where, front) {
  if (front !== undefined) {
    const kind = { timer: "temps", stopwatch: "temps", "name-draw": "draw", dice: "dice", calculator: "calculatrice" }[front];
    const { close } = await read(page);
    // Deux fenêtres du temps portent le même nom : au plus l'une des deux est cachée.
    check(close.filter((n) => n === kind).length < (kind === "temps" ? 2 : 1), `${where} : la dernière ouverte montre son « Fermer » (cachés : ${close})`);
  }
  const all = "[data-time-window], [data-class-window], [data-calculator]";
  const count = await page.locator(all).count();
  for (let i = 0; i < count; i++) {
    const point = await page.evaluate(([sel, i]) => {
      const w = document.querySelectorAll(sel)[i];
      w.dataset.ou96 = "1";
      const r = w.getBoundingClientRect();
      for (let y = r.top + 4; y < r.bottom; y += 6) for (let x = r.left + 4; x < r.right; x += 6) {
        const e = document.elementFromPoint(x, y);
        if (e !== null && w.contains(e) && e.closest("button, input, textarea, select, label, canvas") === null) return [x, y];
      }
      return null;
    }, [all, i]);
    let shown = false;
    if (point !== null) {
      await page.mouse.click(...point);
      await frames(page);
      shown = await page.evaluate((sel) => {
        const w = document.querySelector("[data-ou96]");
        const b = [...w.querySelectorAll("button")].find((x) => /^Fermer/.test(x.getAttribute("aria-label") ?? "")).getBoundingClientRect();
        return document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2)?.closest(sel) === w;
      }, all);
    }
    await page.evaluate(() => document.querySelector("[data-ou96]")?.removeAttribute("data-ou96"));
    check(shown, `${where} : fenêtre ${i + 1} sur ${count} ramenée par un appui, « Fermer » à découvert`);
  }
}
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
  // Un seul ordre : la dernière ouverte ou touchée passe devant, quelle que soit sa famille. Son « Fermer » est à découvert,
  // et un appui sur le bord visible d'une autre la ramène.
  for (const [width, height, order] of [
    [820, 1180, ["name-draw", "dice", "timer"]], [820, 1180, ["dice", "timer"]], [820, 1180, ["timer", "name-draw", "calculator"]],
    [820, 1180, ["timer", "dice", "stopwatch"]], [1180, 820, ["dice", "stopwatch", "timer"]], [1280, 800, ["timer", "name-draw", "stopwatch"]],
  ]) {
    await scene("ordre", width, height, order, async (page) => {
      const where = `${order.join(" puis ")} à ${width} × ${height}`;
      await reachable(page, where, order.at(-1));
      await page.click("[data-tab-new]");
      await page.click('[data-tabs] [role="tab"] >> nth=0');
      await frames(page);
      await page.waitForTimeout(350);
      await reachable(page, `${where}, après un aller-retour d'onglet`);
    });
  }
  // Passer une fenêtre devant déplace les autres sans les retirer du document : défilement, roue qui tourne et saisie gardés.
  await scene("garde", 1280, 800, ["dice", "name-draw"], async (page) => {
    const body = page.locator('[data-class-window="draw"] .rb-cw-body');
    const set = await body.evaluate((b) => { b.style.maxHeight = "200px"; b.scrollTop = 80; return b.scrollTop; });
    await page.locator('[data-class-window="dice"] [data-class-window-bar]').click({ position: { x: 20, y: 20 } });
    await frames(page);
    const kept = await body.evaluate((b) => b.scrollTop);
    check(set > 0 && kept === set, `dés ramenés devant : le tirage garde son défilement (${set} puis ${kept})`);
  });
  // Une fenêtre posée par l'enseignant ne bouge pas seule : minuteur glissé sur le tirage, puis la case s'élargit.
  await scene("posee", 820, 1180, ["name-draw", "timer"], async (page, resize) => {
    const at = () => page.locator("[data-time-window]").boundingBox();
    const grip = await page.locator("[data-time-window] [data-window-grip]").boundingBox();
    const [x, y] = [grip.x + grip.width / 2, grip.y + grip.height / 2];
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x - 200, y + 200, { steps: 8 });
    await page.mouse.up();
    await frames(page);
    const before = await at();
    await resize(1000);
    const after = await at();
    check(before.x === after.x && before.y === after.y, `minuteur posé sur le tirage : la case élargie ne le déplace pas (${[before.x, before.y, after.x, after.y].map(Math.round)})`);
  });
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
