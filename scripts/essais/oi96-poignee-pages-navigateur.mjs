#!/usr/bin/env node
// Essai OI96 au navigateur : poignée de largeur de l'îlot Pages (OI60) quand l'îlot est déplacé à la main (OI61) sur le
// bord droit de l'écran. La poignée passe sur le bord intérieur (à gauche de l'îlot), reste sous le pointeur, et l'îlot
// garde son bord droit pendant que sa largeur change (196 à 480). Côté gauche : rien ne change (bord gauche fixe).
// Doigt (CDP `Input.dispatchTouchEvent`, vrais `PointerEvent` `pointerType: "touch"`), souris, clavier. Fenêtre 1280 × 800.
// Chromium de Playwright, --disable-lcd-text, --force-color-profile=srgb.
// Code de sortie : 0 réussi, 1 échec, 2 outil absent. Joué par scripts/verifier.sh --e2e, jamais avec --captures.
// Usage : node scripts/essais/oi96-poignee-pages-navigateur.mjs [--captures avant|apres]
//   --captures : docs/design/captures/oi96/<avant|apres>-{gauche,droite}.png (2x), poignée tirée de 120 px au doigt.
import { existsSync } from "node:fs";
import { mkdir } from "node:fs/promises";
import { join } from "node:path";
import { DIST, Echec, ROOT, foldOptions, frames, gitSha, loadPlaywright, serve } from "./commun.mjs";

const LABEL = "oi96-poignee-pages";
const ARGS = ["--no-sandbox", "--disable-lcd-text", "--force-color-profile=srgb"];
const VP = { width: 1280, height: 800 };
const SIDE = '[data-island="pages"]';
const COLLAPSE = `${SIDE} [data-island-collapse]`;
const MOVE = `${SIDE} [data-island-grip]`;
const GRIP = '[role="separator"][aria-label="Largeur de la barre"]';
const BAR = `${SIDE} .rb-side`;
const EDGE = 16;
const CAPTURES = join(ROOT, "docs", "design", "captures", "oi96");

let current = "";
const counts = new Map();
const check = (cond, msg) => {
  if (!cond) throw new Echec(`${current} : ${msg}`);
  counts.set(current, (counts.get(current) ?? 0) + 1);
  console.log(`ok — ${current} ${msg}`);
};
const near = (a, b, tol = 2) => Math.abs(a - b) <= tol;

function watch(page) {
  const w = { errors: [] };
  page.on("pageerror", (e) => w.errors.push(String(e)));
  page.on("console", (m) => {
    if (m.type() === "error") w.errors.push(m.text());
  });
  page.on("dialog", (d) => void d.accept());
  return w;
}
async function settle(page) {
  await frames(page);
  await frames(page);
}
async function box(page, sel) {
  const b = await page.locator(sel).first().boundingBox();
  if (!b) throw new Echec(`boîte absente : ${sel}`);
  return b;
}
const centerOf = (b) => [Math.round(b.x + b.width / 2), Math.round(b.y + b.height / 2)];
const width = async (page) => Math.round((await box(page, BAR)).width);
const valueNow = (page) => page.getAttribute(GRIP, "aria-valuenow").then(Number);
/** Bords de l'îlot Pages, px de la fenêtre. */
async function edges(page) {
  const b = await box(page, SIDE);
  return { left: Math.round(b.x), right: Math.round(b.x + b.width) };
}

const touch = (cdp, type, x, y) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints: type === "touchEnd" ? [] : [{ x: Math.round(x), y: Math.round(y), id: 0 }] });
async function touchDrag(page, cdp, from, dx, dy = 0, steps = 12) {
  await touch(cdp, "touchStart", from[0], from[1]);
  for (let i = 1; i <= steps; i++) await touch(cdp, "touchMove", from[0] + (dx * i) / steps, from[1] + (dy * i) / steps);
  await touch(cdp, "touchEnd", 0, 0);
  await settle(page);
}
async function mouseDrag(page, from, dx) {
  await page.mouse.move(from[0], from[1]);
  await page.mouse.down();
  for (let i = 1; i <= 10; i++) await page.mouse.move(from[0] + (dx * i) / 10, from[1]);
  await page.mouse.up();
  await settle(page);
}
const gripCenter = async (page) => centerOf(await box(page, GRIP));

async function start(browser, base, dsf = 1) {
  const ctx = await browser.newContext({ viewport: VP, deviceScaleFactor: dsf, hasTouch: true });
  const page = await ctx.newPage();
  const w = watch(page);
  const cdp = await ctx.newCDPSession(page);
  await foldOptions(page);
  await page.goto(`${base}/?fichiers=repli`);
  await page.waitForSelector('#stage[data-ready="1"]', { timeout: 30000 });
  await frames(page);
  if ((await page.getAttribute(SIDE, "data-collapsed")) === "1") {
    await page.click(COLLAPSE);
    await page.waitForFunction((s) => document.querySelector(s)?.getAttribute("data-collapsed") !== "1", SIDE, { timeout: 15000 });
  }
  await page.waitForSelector(GRIP);
  await settle(page);
  return { ctx, page, cdp, w };
}
/** Îlot Pages déplacé au doigt par sa poignée de déplacement : son bord droit va en `right` (aimanté à 16 px du bord). */
async function moveRight(page, cdp, right) {
  const from = centerOf(await box(page, MOVE));
  const e = await edges(page);
  await touchDrag(page, cdp, from, right - e.right, 40);
  await settle(page);
}

/** Côté droit, îlot aimanté au bord : doigt, souris, bornes, clavier, rechargement. */
async function s1(browser, base) {
  current = "S1";
  const { ctx, page, cdp, w } = await start(browser, base);
  await moveRight(page, cdp, VP.width - EDGE);
  const e0 = await edges(page);
  check(e0.right === VP.width - EDGE, `îlot posé au bord droit : bord droit ${e0.right} (${VP.width - EDGE})`);
  const g0 = await box(page, GRIP);
  check(g0.x + g0.width / 2 < e0.left + 8, `poignée sur le bord intérieur, à gauche de l'îlot (centre ${Math.round(g0.x + g0.width / 2)}, îlot ${e0.left})`);
  check(g0.x >= 0 && g0.x + g0.width <= VP.width, "poignée entière dans la fenêtre");
  check(g0.width >= 28 && g0.height >= 48, `cible de ${Math.round(g0.width)} × ${Math.round(g0.height)} (≥ 28 de large, ≥ 48 de haut)`);
  const w0 = await width(page);

  let from = await gripCenter(page);
  await touchDrag(page, cdp, from, -80);
  check((await width(page)) === w0 + 80, `doigt : 80 vers la gauche → ${await width(page)} (${w0 + 80})`);
  check((await edges(page)).right === e0.right, `doigt : bord droit gardé (${(await edges(page)).right})`);
  check(near((await gripCenter(page))[0], from[0] - 80), `doigt : la poignée suit le doigt (${(await gripCenter(page))[0]}, ${from[0] - 80})`);
  from = await gripCenter(page);
  await touchDrag(page, cdp, from, 80);
  check((await width(page)) === w0, `doigt : 80 vers la droite → ${await width(page)} (${w0})`);
  check(near((await gripCenter(page))[0], from[0] + 80), `doigt : la poignée suit le doigt au retour (${(await gripCenter(page))[0]}, ${from[0] + 80})`);
  from = await gripCenter(page);
  await mouseDrag(page, from, -120);
  check((await width(page)) === w0 + 120, `souris : 120 vers la gauche → ${await width(page)} (${w0 + 120})`);
  check(near((await gripCenter(page))[0], from[0] - 120), "souris : la poignée suit le pointeur");
  check((await edges(page)).right === e0.right, "souris : bord droit gardé");
  await touchDrag(page, cdp, await gripCenter(page), -700);
  check((await width(page)) === 480 && (await valueNow(page)) === 480, `doigt : borné à ${await width(page)} (480)`);
  await touchDrag(page, cdp, await gripCenter(page), 700);
  check((await width(page)) === 196 && (await valueNow(page)) === 196, `doigt : borné à ${await width(page)} (196)`);
  check((await edges(page)).right === e0.right, "bornes : bord droit gardé");

  // Clavier : la flèche gauche élargit vers la gauche, la flèche droite rétrécit (le sens du bord intérieur).
  await page.focus(GRIP);
  await page.keyboard.press("ArrowLeft");
  await settle(page);
  check((await width(page)) === 212, `clavier : flèche gauche → ${await width(page)} (212)`);
  await page.keyboard.press("Shift+ArrowLeft");
  await settle(page);
  check((await width(page)) === 276, `clavier : Maj + flèche gauche → ${await width(page)} (276)`);
  await page.keyboard.press("ArrowRight");
  await settle(page);
  check((await width(page)) === 260 && (await edges(page)).right === e0.right, `clavier : flèche droite → ${await width(page)} (260), bord droit gardé`);

  // Rechargement : largeur et bord droit gardés sur l'appareil.
  await page.reload();
  await page.waitForSelector('#stage[data-ready="1"]', { timeout: 30000 });
  await page.waitForSelector(GRIP);
  await settle(page);
  check((await width(page)) === 260 && (await edges(page)).right === e0.right, `rechargé : ${await width(page)} (260), bord droit ${(await edges(page)).right}`);
  check(w.errors.length === 0, `aucune erreur dans la page${w.errors.length ? ` : ${w.errors.join(" | ")}` : ""}`);
  await ctx.close();
}

/** Côté droit sans aimantation (îlot posé à 200 px du bord) : bord droit gardé, poignée sous le doigt. */
async function s2(browser, base) {
  current = "S2";
  const { ctx, page, cdp, w } = await start(browser, base);
  await moveRight(page, cdp, VP.width - 200);
  const e0 = await edges(page);
  check(e0.right > VP.width / 2 + 100 && e0.right < VP.width - EDGE - 40, `îlot posé dans la moitié droite, hors aimantation (bord droit ${e0.right})`);
  const w0 = await width(page);
  const from = await gripCenter(page);
  await touchDrag(page, cdp, from, -100);
  check((await width(page)) === w0 + 100, `doigt : 100 vers la gauche → ${await width(page)} (${w0 + 100})`);
  check((await edges(page)).right === e0.right, `bord droit gardé (${(await edges(page)).right}, ${e0.right})`);
  check(near((await gripCenter(page))[0], from[0] - 100), "la poignée suit le doigt");
  check(w.errors.length === 0, `aucune erreur dans la page${w.errors.length ? ` : ${w.errors.join(" | ")}` : ""}`);
  await ctx.close();
}

/** Côté gauche (place de départ, puis déplacé dans la moitié gauche) : bord gauche fixe, poignée à droite, sous le doigt. */
async function s3(browser, base) {
  current = "S3";
  const { ctx, page, cdp, w } = await start(browser, base);
  for (const moved of [false, true]) {
    if (moved) await moveRight(page, cdp, 520);
    const e0 = await edges(page);
    const g = await box(page, GRIP);
    check(g.x + g.width / 2 > e0.right - 8, `${moved ? "déplacé" : "départ"} : poignée sur le bord droit de l'îlot`);
    const w0 = await width(page);
    const from = await gripCenter(page);
    await touchDrag(page, cdp, from, 80);
    check((await width(page)) === w0 + 80, `${moved ? "déplacé" : "départ"} : doigt 80 vers la droite → ${await width(page)} (${w0 + 80})`);
    check((await edges(page)).left === e0.left, `${moved ? "déplacé" : "départ"} : bord gauche gardé`);
    check(near((await gripCenter(page))[0], from[0] + 80), `${moved ? "déplacé" : "départ"} : la poignée suit le doigt`);
    await touchDrag(page, cdp, await gripCenter(page), -80);
    check((await width(page)) === w0, `${moved ? "déplacé" : "départ"} : retour à ${w0}`);
  }
  check(w.errors.length === 0, `aucune erreur dans la page${w.errors.length ? ` : ${w.errors.join(" | ")}` : ""}`);
  await ctx.close();
}

/** Captures 2x : poignée tirée de 120 px vers l'intérieur au doigt, à gauche (départ) et à droite (aimanté au bord). */
async function captures(browser, base, tag) {
  await mkdir(CAPTURES, { recursive: true });
  for (const side of ["gauche", "droite"]) {
    const { ctx, page, cdp } = await start(browser, base, 2);
    if (side === "droite") await moveRight(page, cdp, VP.width - EDGE);
    const from = await gripCenter(page);
    await touchDrag(page, cdp, from, side === "droite" ? -120 : 120);
    await page.mouse.move(side === "droite" ? from[0] - 120 : from[0] + 120, from[1]);
    await settle(page);
    const file = join(CAPTURES, `${tag}-${side}.png`);
    await page.screenshot({ path: file });
    console.log(`capture ${file}`);
    await ctx.close();
  }
}

async function main() {
  console.log(`sha ${gitSha()}`);
  if (!existsSync(join(DIST, "index.html"))) {
    console.error(`${LABEL} : ÉCHEC — ${DIST}/index.html absent : construire d'abord l'application (scripts/verifier.sh)`);
    return 1;
  }
  const pw = await loadPlaywright();
  if (!pw) {
    console.error(`${LABEL} : outil absent — Playwright introuvable (npx -y playwright@1.65.1 --version, ou PLAYWRIGHT_MODULE=…)`);
    return 2;
  }
  const server = await serve();
  const base = `http://127.0.0.1:${server.address().port}`;
  let browser = null;
  try {
    try {
      browser = await pw.chromium.launch({ args: ARGS });
    } catch (e) {
      console.error(`${LABEL} : outil absent — Chromium de Playwright : ${e instanceof Error ? e.message.split("\n")[0] : e}`);
      return 2;
    }
    const i = process.argv.indexOf("--captures");
    if (i >= 0) {
      await captures(browser, base, process.argv[i + 1] ?? "apres");
      return 0;
    }
    for (const run of [s1, s2, s3]) await run(browser, base);
    console.log(`${[...counts].map(([k, v]) => `${k} : ${v} ok`).join(" ; ")}`);
    console.log(`${LABEL} : OK`);
    return 0;
  } catch (e) {
    console.error(`${LABEL} : ÉCHEC — ${e instanceof Echec ? e.message : e instanceof Error ? e.stack : e}`);
    return 1;
  } finally {
    await browser?.close();
    server.close();
  }
}

process.exitCode = await main();
