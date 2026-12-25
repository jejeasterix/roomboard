#!/usr/bin/env node
// OT76 : jet de dés en 3D (cadrage docs/plans/ot76-des-3d-cadrage.md, S1 à S5). Application construite servie en local,
// Chromium sans tête, au doigt (CDP touch). Sans carte graphique, WebGL est calculé par le processeur : l'essai ne juge aucune
// fluidité, il l'affiche (« lu — »). Le hasard n'est pas fixé : l'essai lit des bornes et des sommes.
// `--captures <dossier>` : suites d'images d'un jet (départ, vol, rebond, arrêt), par taille d'écran, dés et page, et une vidéo.
// Usage : node scripts/essais/ot76-des-3d-navigateur.mjs [--dist <build>] [--captures <dossier>] [--seul <motif>]
import { mkdirSync, mkdtempSync, readdirSync, renameSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Echec, frames, item, loadPlaywright, serve } from "./commun.mjs";
import { newPage, saved, tapAt, touchDrag } from "./gestes.mjs";

const argv = process.argv.slice(2);
const flag = (name) => { const i = argv.indexOf(name); return i < 0 ? undefined : argv[i + 1]; };
const dist = flag("--dist");
const captures = flag("--captures");
const seul = flag("--seul");
const pw = await loadPlaywright();
if (!pw) { console.error("Playwright absent (cache npx)"); process.exit(2); }
if (captures) mkdirSync(captures, { recursive: true });
const tmp = mkdtempSync(join(tmpdir(), "ot76-"));
const server = await serve(dist ? { dist } : {});
const base = `http://127.0.0.1:${server.address().port}`;
const browser = await pw.chromium.launch({ args: ["--no-sandbox", "--disable-lcd-text", "--force-color-profile=srgb"] });
let failed = false;
const check = (cond, msg) => { if (!cond) throw new Echec(`échec — ${msg}`); console.log(`ok — ${msg}`); };
const lire = (label, v) => console.log(`lu — ${label}=${v}`);
const DICE = '[data-class-window="dice"]';
const TABLE = "[data-dice-table]";
const center = async (page, sel) => { const b = await page.locator(sel).first().boundingBox(); return [b.x + b.width / 2, b.y + b.height / 2]; };
const tap = async (page, sel) => { await tapAt(page, ...(await center(page, sel))); await frames(page); };
const text = (page, sel) => page.locator(sel).first().textContent();
const faces = (page) => page.$$eval(`${DICE} [data-dice-faces] [data-die]`, (ds) => ds.map((d) => Number(d.getAttribute("data-die"))));
const phase = (page) => page.evaluate((s) => document.querySelector(s)?.getAttribute("data-phase") ?? null, TABLE);
const until = (page, wanted) => page.waitForFunction(([s, w]) => (document.querySelector(s)?.getAttribute("data-phase") ?? null) === w, [TABLE, wanted], { timeout: 60000 });
const spots = (page) => page.evaluate((s) => {
  const t = document.querySelector(s);
  const o = t.getBoundingClientRect();
  return t.dataset.diceAt.split(" ").map((p) => p.split(",").map(Number)).map(([x, y]) => [x + o.left, y + o.top]);
}, TABLE);
const elementCount = async (page) => Number(await page.getAttribute("#stage", "data-elements"));
/** Point du tableau loin de tout dé, de la fenêtre et des barres. */
const emptySpot = (page) => page.evaluate(([s, d]) => {
  const t = document.querySelector(s);
  const o = t.getBoundingClientRect();
  const dice = t.dataset.diceAt.split(" ").map((p) => p.split(",").map(Number)).map(([x, y]) => [x + o.left, y + o.top]);
  for (let y = o.top + 40; y < o.bottom - 40; y += 30)
    for (let x = o.left + 40; x < o.right - 40; x += 30)
      if (document.elementFromPoint(x, y)?.closest(s) === t && dice.every(([a, b]) => Math.hypot(a - x, b - y) > 170) && document.querySelector(d).getBoundingClientRect().bottom + 20 < y) return [x, y];
  return null;
}, [TABLE, DICE]);
async function openDice(page) {
  await tap(page, item("class-tools"));
  await page.waitForSelector("[data-class-tools]");
  if ((await page.locator('[data-class-tool="dice"]').count()) === 0) await tap(page, '[data-class-tab="classe"]'); // l'onglet d'avant est gardé
  await tap(page, '[data-class-tool="dice"]');
  await page.waitForSelector(DICE);
}
async function scenario(name, run, opts = {}) {
  if (seul !== undefined && !name.includes(seul)) return;
  const s = await newPage(browser, base, { scale: 1, ...opts });
  try {
    await run(s);
    check(s.errors.length === 0, `${name} : aucune erreur dans la page${s.errors.length ? ` (${s.errors.join(" | ")})` : ""}`);
  } finally {
    await s.ctx.close();
  }
}

/** Sons joués, comptés à la source (une source de bruit par choc). */
const countSounds = () => {
  window.__chocs = 0;
  const p = AudioBufferSourceNode.prototype;
  const start = p.start;
  p.start = function (...a) { window.__chocs++; return start.apply(this, a); };
};

try {
  await scenario("S1", async ({ page }) => {
    await openDice(page);
    await tap(page, "[data-dice-roll]");
    await until(page, "rolling");
    check((await text(page, "[data-dice-total]")) === "" && (await text(page, "[data-dice-said]")) === "", "S1 : pendant le jet, ni total ni annonce");
    await until(page, "rested");
    const f = await faces(page);
    const total = Number(await text(page, "[data-dice-total]"));
    lire("jet", `${f.join(" + ")} = ${total}`);
    check(f.length === 2 && f.every((v) => v >= 1 && v <= 6) && total === f[0] + f[1], "S1 : à l'arrêt, deux valeurs de 1 à 6 et leur somme");
    check((await text(page, "[data-dice-banner]")).includes(`= ${total}`), "S1 : le bandeau montre le total");
    const cut = await page.evaluate((s) => {
      const o = document.querySelector(s).getBoundingClientRect();
      const w = document.querySelector('[data-class-window="dice"]').getBoundingClientRect();
      return document.querySelector(s).dataset.diceAt.split(" ").map((p) => p.split(",").map(Number)).some(([x, y]) => x < 0 || y < 0 || x > o.width || y > o.height || (x + o.left > w.left && x + o.left < w.right && y + o.top > w.top && y + o.top < w.bottom));
    }, TABLE);
    check(!cut, "S1 : dés dans l'écran, hors de leur fenêtre");
    // Au repos, aucune image de plus : le compteur d'images du navigateur ne voit plus de demande.
    const asked = await page.evaluate(async () => {
      let n = 0;
      const raf = window.requestAnimationFrame;
      window.requestAnimationFrame = (cb) => { n++; return raf(cb); };
      await new Promise((r) => setTimeout(r, 500));
      window.requestAnimationFrame = raf;
      return n;
    });
    lire("images demandées en 0,5 s, dés posés", asked);
    check(asked === 0, "S1 : dés posés, rien n'est redessiné");
  });

  await scenario("S2", async ({ page, cdp }) => {
    await openDice(page);
    const [x, y] = await center(page, "[data-dice-roll]");
    await page.waitForTimeout(500); // 3D chargée à l'ouverture de la fenêtre
    const send = (type, px, py) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints: type === "touchEnd" ? [] : [{ x: px, y: py }] });
    await send("touchStart", x, y);
    for (let i = 1; i <= 6; i++) { await send("touchMove", x - i * 30, y + i * 10); await page.waitForTimeout(16); }
    check((await phase(page)) === "held", "S2 : glisser depuis « Jeter les dés » : les dés sont dans la main");
    await send("touchEnd");
    await until(page, "rolling");
    await until(page, "rested");
    check((await faces(page)).every((v) => v >= 1), "S2 : lâchés, ils roulent et donnent leur résultat");
    // À la souris : le clic qui suit le lâcher ne finit pas le jet (toute la trajectoire est jouée).
    await tap(page, "[data-dice-tidy]");
    await page.waitForTimeout(400);
    await page.evaluate(() => { window.__clics = 0; document.addEventListener("click", () => { window.__clics++; }, true); });
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x - 120, y + 60, { steps: 6 });
    check((await phase(page)) === "held", "S2 : à la souris aussi, les dés sont dans la main");
    await page.mouse.up();
    await until(page, "rolling");
    await page.waitForTimeout(150);
    check((await phase(page)) === "rolling" && (await page.evaluate(() => window.__clics)) === 1, "S2 : le clic du lâcher ne finit pas le jet");
    await until(page, "rested");
  });

  await scenario("S3", async ({ page }) => {
    await openDice(page);
    await tap(page, '[data-dice-more="d20"]');
    await tap(page, "[data-dice-roll]");
    await until(page, "rested");
    const before = await faces(page);
    const at = await spots(page);
    check(before.length === 3 && before[2] >= 1 && before[2] <= 20, "S3 : deux dés à six faces et un à vingt");
    check((await text(page, "[data-dice-banner]")).includes("20 faces"), "S3 : dés mélangés : le bandeau dit de quel dé vient chaque valeur");
    await tapAt(page, ...at[2]);
    await until(page, "rolling");
    await until(page, "rested");
    const after = await faces(page);
    check(after[0] === before[0] && after[1] === before[1], "S3 : toucher le dé à vingt faces ne relance que lui");
    const now = await spots(page);
    check(now.slice(0, 2).join() === at.slice(0, 2).join(), "S3 : les deux autres n'ont pas bougé");
  });

  await scenario("S4", async ({ page }) => {
    await page.keyboard.press("p");
    const n0 = await elementCount(page);
    await openDice(page);
    await tap(page, "[data-dice-roll]");
    await until(page, "rolling");
    // En un seul aller-retour : le jet dure deux secondes environ.
    const sky = await page.evaluate(([t, d]) => {
      const layer = document.querySelector(t);
      layer.addEventListener("pointerdown", () => { window.__avant = layer.dataset.phase; }, { once: true, capture: true });
      const o = layer.getBoundingClientRect();
      for (let y = o.bottom - 40; y > o.top; y -= 30) for (let x = o.left + 40; x < o.right - 40; x += 30) if (document.elementFromPoint(x, y)?.closest(t) !== null && document.elementFromPoint(x, y)?.closest(d) === null) return [x, y];
      return null;
    }, [TABLE, DICE]);
    await tapAt(page, ...sky);
    check((await page.evaluate(() => window.__avant)) === "rolling" && (await phase(page)) === "rested", "S4 : toucher le tableau pendant le jet le termine tout de suite");
    const heard = await page.evaluate(() => window.__chocs);
    await page.waitForTimeout(500); // plus que le délai où un toucher est encore ignoré
    check((await page.evaluate(() => window.__chocs)) === heard, "S4 : plus aucun choc ne sonne ensuite");
    const spot = await emptySpot(page);
    await tapAt(page, ...spot);
    await page.waitForTimeout(400);
    check((await phase(page)) === null, "S4 : toucher à côté range les dés");
    check((await elementCount(page)) === n0, "S4 : la page n'a reçu aucun trait");
    check((await text(page, "[data-dice-total]")) !== "", "S4 : le total reste dans la fenêtre");
    const total = await text(page, "[data-dice-total]");
    await tap(page, "[data-dice-place]");
    const { elements } = await saved(page, tmp, "s4.roomboard");
    check(elements.some((e) => e.kind === "text" && e.text?.content === total), "S4 : « Poser sur la page » écrit le total");
    await tap(page, `${DICE} [data-class-window-close]`);
    check((await page.locator(DICE).count()) === 0, "S4 : la fenêtre se ferme");
  }, { init: countSounds });

  await scenario("S5", async ({ page, cdp }) => {
    await page.keyboard.press("Control+Shift+O");
    await page.waitForSelector("[data-class-tools]");
    if ((await page.locator('[data-class-tool="solids"]').count()) === 0) await tap(page, '[data-class-tab="maths"]');
    await tap(page, '[data-class-tool="solids"]');
    await page.waitForSelector('[data-solid-kind="cube"]');
    await tap(page, '[data-solid-kind="cube"]');
    const s = await page.locator("#stage").boundingBox();
    await tapAt(page, s.x + s.width * 0.3, s.y + s.height * 0.6);
    await page.waitForSelector("[data-solid-bar]", { timeout: 20000 });
    await page.waitForTimeout(1500);
    const clip = { x: Math.round(s.x + s.width * 0.3 - 130), y: Math.round(s.y + s.height * 0.6 - 130), width: 260, height: 260 };
    const shot = async () => (await page.screenshot({ clip, animations: "disabled", caret: "hide" })).toString("base64");
    /** Tourné d'un doigt : le solide est redessiné par le rendu partagé, puis le tour est annulé. */
    const turned = async () => {
      await tapAt(page, s.x + s.width * 0.3, s.y + s.height * 0.6);
      await page.waitForSelector("[data-solid-bar]", { timeout: 20000 });
      await touchDrag(page, cdp, [s.width * 0.3, s.height * 0.6], [s.width * 0.3 + 80, s.height * 0.6 + 30]);
      await page.waitForTimeout(1200);
      const image = await shot();
      await page.keyboard.press("ControlOrMeta+z");
      await page.waitForTimeout(800);
      return image;
    };
    const turnedBefore = await turned();
    const before = await shot();
    await openDice(page);
    await tap(page, "[data-dice-sound]");
    check((await page.getAttribute("[data-dice-sound]", "aria-pressed")) === "false", "S5 : « Son » coupé");
    await tap(page, "[data-dice-roll]");
    await until(page, "rested");
    check((await page.evaluate(() => window.__chocs)) === 0, "S5 : son coupé, le jet est muet");
    await tap(page, "[data-dice-tidy]");
    await page.waitForTimeout(400);
    await tap(page, `${DICE} [data-class-window-close]`);
    await page.waitForTimeout(300);
    check((await shot()) === before, "S5 : le solide de la page n'a pas changé d'un pixel après le jet");
    check(turnedBefore !== before && (await turned()) === turnedBefore, "S5 : tourné après le jet, il est redessiné au pixel près comme avant");
    await openDice(page);
    check((await page.getAttribute("[data-dice-sound]", "aria-pressed")) === "false", "S5 : fenêtre rouverte : le son est toujours coupé");
    await tap(page, "[data-dice-sound]");
    await tap(page, "[data-dice-roll]");
    await until(page, "rested");
    const n = await page.evaluate(() => window.__chocs);
    lire("chocs entendus", n);
    check(n >= 3, "S5 : son remis : les chocs sonnent");
  }, { init: countSounds });

  if (captures) {
    const SETS = { "1": ["d6"], "2": ["d6", "d6"], "6": ["d6", "d6", "d6", "d6", "d6", "d6"], d4: ["d4"], d8: ["d8"], d10: ["d10"], d12: ["d12"], d20: ["d20"], melange: ["d4", "d6", "d8", "d10", "d12", "d20"] };
    const compose = async (page, kinds) => {
      for (const k of kinds.filter((k, i) => !(k === "d6" && kinds.slice(0, i).filter((x) => x === "d6").length < 2))) await tap(page, `[data-dice-more="${k}"]`);
      for (let i = kinds.filter((k) => k === "d6").length; i < 2; i++) await tap(page, '[data-dice-less="d6"]');
    };
    const paint = async (page, kind) => {
      if (kind === "blanche") return;
      await page.evaluate((k) => {
        const c = document.createElement("div");
        c.style.cssText = `position:absolute;inset:0;z-index:0;pointer-events:none;${k === "foncee" ? "background:#101820" : "background:repeating-linear-gradient(0deg,#dbeafe 0 2px,transparent 2px 36px),#fff;font:22px/36px sans-serif;color:#1d4ed8;padding:60px;overflow:hidden"}`;
        if (k === "chargee") c.textContent = "Exercice : calcule la somme des deux dés, puis écris l'opération. ".repeat(60);
        document.querySelector(".rb-stages").append(c);
      }, kind);
    };
    const JOBS = [];
    for (const size of [[1280, 800], [1920, 1080], [820, 1180]]) for (const n of Object.keys(SETS)) JOBS.push({ size, n, ground: n === "2" ? "foncee" : n === "6" ? "chargee" : "blanche" });
    for (const g of ["blanche", "foncee", "chargee"]) JOBS.push({ size: [1280, 800], n: "melange", ground: g });
    const one = async ({ size: [width, height], n, ground }) => {
      const s = await newPage(browser, base, { scale: 1, size: { width, height } });
      try {
        await paint(s.page, ground);
        await openDice(s.page);
        await compose(s.page, SETS[n]);
        await tap(s.page, "[data-dice-roll]");
        const name = join(captures, `${width}x${height}-${n}-${ground}`);
        for (const step of ["1-depart", "2-vol", "3-rebond"]) if ((await phase(s.page)) === "rolling") await s.page.screenshot({ path: `${name}-${step}.png` });
        await until(s.page, "rested");
        await s.page.waitForTimeout(300);
        await s.page.screenshot({ path: `${name}-4-arret.png` });
      } finally {
        await s.ctx.close();
      }
    };
    const wanted = JOBS.filter((j) => flag("--images") === undefined || new RegExp(flag("--images")).test(`${j.size.join("x")}-${j.n}-${j.ground}`));
    await Promise.all([0, 1, 2].map(async (w) => { for (let i = w; i < wanted.length; i += 3) await one(wanted[i]); }));
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, hasTouch: true, recordVideo: { dir: join(captures, "video"), size: { width: 1280, height: 800 } } });
    const page = await ctx.newPage();
    await page.goto(base);
    await page.waitForSelector('#stage[data-ready="1"]');
    await openDice(page);
    await tap(page, '[data-dice-more="d20"]');
    await tap(page, "[data-dice-roll]");
    await until(page, "rested");
    await page.waitForTimeout(1200);
    await ctx.close();
    const [video] = readdirSync(join(captures, "video"));
    renameSync(join(captures, "video", video), join(captures, "jet.webm"));
    rmSync(join(captures, "video"), { recursive: true });
  }
} catch (e) {
  failed = true;
  console.error(e instanceof Echec ? e.message : e);
} finally {
  await browser.close();
  server.close();
  rmSync(tmp, { recursive: true, force: true });
}
console.log(failed ? "ot76-des-3d : ÉCHEC" : "ot76-des-3d : OK");
process.exit(failed ? 1 : 0);
