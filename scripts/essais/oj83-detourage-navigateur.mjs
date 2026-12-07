#!/usr/bin/env node
// Essai OJ83 « retirer le fond d'une photo » au navigateur (S1 à S5 du cadrage docs/plans/oj83-detourage-cadrage.md).
// Application construite (apps/web/dist) servie avec la CSP de la coque, Chromium headless de Playwright, mode repli,
// heure figée ; vrai moteur et vrai modèle (fichiers livrés), aucune requête hors de 127.0.0.1. Photo fabriquée ici
// (fond gris bruité, grand disque orange ombré au centre), jamais téléchargée. Oracles : couleurs lues dans `#scene`
// (`inkIn`, page bleue derrière l'image : un coin transparent se lit bleu), `#stage[data-detourage]`, requêtes vues.
// Lancé par scripts/verifier.sh --e2e. Code de sortie : 0 réussi, 1 échec, 2 outil absent.
// Usage : node scripts/essais/oj83-detourage-navigateur.mjs [--captures]
// (--captures : docs/design/captures/detourage/*.png, en 2x : section au repos, attente, pinceau, tableau après détourage).
import { existsSync, mkdirSync } from "node:fs";
import { join } from "node:path";
import { DIST, Echec, ROOT, VIEWPORT, coqueCsp, dropFile, frames, gitSha, inkIn, item, loadPlaywright, rgbPng, serve, stageMouse } from "./commun.mjs";

const LABEL = "OJ83 retirer le fond";
const FIXED = new Date("2026-12-07T08:00:00.000Z");
const W = 320;
const H = 240;
const ORANGE = [235, 120, 30];
const BLUE = [29, 78, 216];
const DROP = [520, 380];
/** Points de l'image en pixels source : coin du fond, centre du disque, bord intérieur du disque (pinceau). */
const COIN = [14, 14];
const CENTRE = [160, 120];
const DISQUE = [120, 120];

/** Fond gris moyen bruité (déterministe) ; disque orange de rayon 80, ombré vers le bas à droite. */
const photo = () =>
  rgbPng(W, H, (x, y) => {
    const d = Math.hypot(x + 0.5 - 160, y + 0.5 - 120);
    if (d <= 80) {
      const k = 1 - 0.25 * ((x - 80 + (y - 40)) / 320);
      return ORANGE.map((c) => Math.round(c * k));
    }
    const n = ((x * 73 + y * 151) % 17) - 8;
    return [128 + n, 132 + n, 126 + n];
  });

async function scenario(page, url, { captures }) {
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });
  const requested = [];
  page.on("request", (r) => requested.push(new URL(r.url()).pathname));
  const fromDetourage = () => requested.filter((p) => /u2netp|ort-wasm|ort\.wasm/.test(p));
  const check = (cond, msg) => {
    if (!cond) throw new Echec(msg);
    console.log(`ok — ${msg}`);
  };
  const fr = () => frames(page);
  const mouse = stageMouse(page);
  const attr = (name) => page.getAttribute("#stage", name);
  const press = async (k) => {
    await page.keyboard.press(k);
    await fr();
  };
  const waitAttr = (name, v, timeout = 15000) =>
    page.waitForFunction(([n, w]) => document.querySelector("#stage")?.getAttribute(n) === w, [name, v], { timeout }).catch(async () => {
      throw new Echec(`${name} attendu « ${v} », lu « ${await attr(name)} »`);
    });
  const until = async (probe, msg, ms = 15000) => {
    const end = Date.now() + ms;
    for (;;) {
      if (await probe()) {
        console.log(`ok — ${msg}`);
        return;
      }
      if (Date.now() > end) throw new Echec(msg);
      await fr();
    }
  };
  const camera = async () => {
    const [zoom, tx, ty] = ((await attr("data-camera")) ?? "").split(",").map(Number);
    return { zoom, tx, ty };
  };
  const box = async () => {
    const [x0, y0, x1, y1] = ((await attr("data-bounds")) ?? "").split(",").map(Number);
    return { x0, y0, s: (x1 - x0) / W };
  };
  /** Point d'écran (px de la scène) d'un pixel source de l'image (sans retournement ni rognage). */
  const screenOf = async ([px, py]) => {
    const b = await box();
    const c = await camera();
    return [(b.x0 + px * b.s) * c.zoom + c.tx, (b.y0 + py * b.s) * c.zoom + c.ty];
  };
  const near = async (p, rgb, tol = 30, r = 3) => {
    const [x, y] = await screenOf(p);
    return inkIn(page, [x - r, y - r, x + r, y + r], { rgb, tol });
  };
  const act = async (id) => {
    await page.click(`[data-image-action="${id}"]`);
    await fr();
  };
  /** Capture du panneau (ou de toute la fenêtre : `page`). */
  const shot = async (name, whole = false) => {
    if (!captures) return;
    const dir = join(ROOT, "docs", "design", "captures", "detourage");
    mkdirSync(dir, { recursive: true });
    await fr();
    const panel = whole ? null : await page.$("#image-retouche");
    const path = join(dir, name);
    await (panel ?? page).screenshot({ path });
    console.log(`capture : ${path}`);
  };

  await page.goto(url);
  await page.waitForSelector('#stage[data-ready="1"]', { timeout: 30000 });
  await fr();
  // S5 : au démarrage, aucun fichier du détourage n'est demandé.
  check(fromDetourage().length === 0, "S5 : premier écran : aucun fichier du détourage chargé");

  // Page bleue (Pot, Bleu, clic dans le vide) : un pixel transparent de l'image se lit bleu.
  await page.click(item("fill"));
  await page.click('button[data-preset="bleu"]');
  await fr();
  await mouse.click(1100, 760);
  await fr();
  await dropFile(page, "#stage", "photo.png", photo(), "image/png", DROP);
  await waitAttr("data-elements", "1");
  await page.click(item("select"));
  await fr();
  await mouse.click(DROP[0], DROP[1]);
  await waitAttr("data-image", `${W}x${H}`);
  await page.click('button[data-selection-action="image"]');
  await page.waitForSelector("#image-retouche", { timeout: 5000 });
  await fr();
  check((await near(COIN, BLUE, 40)) === 0 && (await near(CENTRE, ORANGE, 40)) > 20, "avant : coin gris, centre orange");
  const fond = page.locator('section[aria-label="Fond"]');
  check((await fond.count()) === 1, "S1 : section « Fond » dans le panneau de retouche");
  const first = await page.$eval("#image-retouche section", (s) => s.getAttribute("aria-label"));
  check(first === "Fond", "S1 : la section « Fond » vient en tête");
  const size = await page.$eval('[data-image-action="remove-background"]', (b) => [b.getBoundingClientRect().width, b.getBoundingClientRect().height]);
  check(size[1] >= 48, `S1 : « Retirer le fond » mesure ${Math.round(size[1])} px de haut (>= 48)`);
  await shot("01-repos.png");

  // S4 (début) : Entrée sur « Retirer le fond » lance ; Échap arrête ; rien n'est écrit.
  const version0 = await attr("data-version");
  await page.focus('[data-image-action="remove-background"]');
  await page.keyboard.press("Enter");
  await page.waitForSelector('[data-image-action="remove-background-stop"]', { timeout: 5000 });
  const focused = await page.evaluate(() => document.activeElement?.getAttribute("data-image-action"));
  check(focused === "remove-background-stop", "S4 : pendant le calcul, « Arrêter » a le focus");
  const status = await page.textContent('#image-retouche [role="status"]');
  check(/Je prépare l'outil…|Je retire le fond…/.test(status ?? ""), `S1 : attente visible : « ${status} »`);
  await shot("02-attente.png");
  await page.keyboard.press("Escape");
  await waitAttr("data-detourage", "arret");
  check((await attr("data-version")) === version0, "S4 : Échap arrête le calcul : aucune écriture (data-version inchangé)");
  check((await near(COIN, BLUE, 40)) === 0, "S4 : après l'arrêt, la photo est intacte");

  // S1 : toucher « Retirer le fond » : le tableau reste utilisable pendant le calcul, puis le fond disparaît.
  const t0 = Date.now();
  await act("remove-background");
  await page.waitForFunction(() => ["chargement", "calcul"].includes(document.querySelector("#stage")?.getAttribute("data-detourage") ?? ""), null, { timeout: 5000 });
  const tick0 = await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame((t) => r(t)))));
  check(typeof tick0 === "number", "S1 : pendant le calcul, la page dessine encore (deux images d'animation)");
  await waitAttr("data-detourage", "pret", 120000);
  const ms = Date.now() - t0;
  check(fromDetourage().some((p) => p.includes("u2netp")) && fromDetourage().some((p) => p.includes("ort-wasm")), `S5 : moteur et modèle chargés au premier « Retirer le fond », depuis 127.0.0.1 (${fromDetourage().length} fichiers)`);
  await until(async () => (await near(COIN, BLUE, 40)) > 20 && (await near(CENTRE, ORANGE, 40)) > 20, `S1 : fond retiré en ${ms} ms : coin transparent (page bleue), disque gardé`, 15000);
  await shot("04-tableau.png", true);
  const msg = await page.textContent('#image-retouche [role="status"]');
  check(msg === "Fond retiré. Corrige au pinceau si besoin.", `S1 : message « ${msg} »`);
  const shown = await page.textContent("#image-retouche");
  check(!/modèle|ONNX|masque|segmentation|Wasm/i.test(shown ?? ""), "D15 : aucun terme technique dans le panneau");

  // S2 : Ctrl+Z rend la photo d'origine ; Ctrl+Y le fond retiré. (Focus hors du panneau : la scène.)
  await page.evaluate(() => (document.activeElement instanceof HTMLElement ? document.activeElement.blur() : undefined));
  await press("Control+z");
  await until(async () => (await near(COIN, BLUE, 40)) === 0, "S2 : Ctrl+Z : la photo d'origine revient (coin gris)");
  await press("Control+y");
  await until(async () => (await near(COIN, BLUE, 40)) > 20, "S2 : Ctrl+Y : le fond retiré revient");

  // S3 : pinceau « Retirer » au pointeur sur le disque, puis « Garder » au même endroit.
  await act("brush-remove");
  await page
    .waitForFunction(() => document.querySelector('[data-image-action="brush-remove"]')?.getAttribute("aria-pressed") === "true", null, { timeout: 5000 })
    .catch(async () => {
      throw new Echec(`S3 : « Retirer » armé (aria-pressed « ${await page.getAttribute('[data-image-action="brush-remove"]', "aria-pressed")} »)`);
    });
  console.log("ok — S3 : « Retirer » armé");
  const v1 = Number(await attr("data-version"));
  const [ax, ay] = await screenOf(DISQUE);
  const [bx, by] = await screenOf([DISQUE[0] + 30, DISQUE[1]]);
  await mouse.move(ax, ay);
  await mouse.down();
  await mouse.move(bx, by, { steps: 6 });
  await mouse.up();
  await waitAttr("data-version", String(v1 + 1), 30000);
  await until(async () => (await near(DISQUE, BLUE, 40)) > 20 && (await near([CENTRE[0] + 40, CENTRE[1]], ORANGE, 40)) > 20, "S3 : « Retirer » : la zone peinte du disque disparaît, une étape, le reste gardé");
  await shot("03-pinceau.png");
  await act("brush-keep");
  await mouse.move(ax, ay);
  await mouse.down();
  await mouse.move(bx, by, { steps: 6 });
  await mouse.up();
  await waitAttr("data-version", String(v1 + 2), 30000);
  await until(async () => (await near(DISQUE, ORANGE, 40)) > 20, "S3 : « Garder » : la zone revient, une étape");
  await press("Control+z");
  await until(async () => (await near(DISQUE, BLUE, 40)) > 20, "S3 : Ctrl+Z annule le dernier trait");

  // S4 : au clavier, dans le panneau : R arme « Retirer » ; flèches, P, flèches, P : un trait.
  await page.focus('[data-image-action="brush-keep"]');
  await page.keyboard.press("r");
  await page.waitForFunction(() => document.querySelector('[data-image-action="brush-remove"]')?.getAttribute("aria-pressed") === "true");
  console.log("ok — S4 : R (focus dans le panneau) arme « Retirer »");
  check((await attr("data-tool")) === "select", "D13 : R dans le panneau n'a pas choisi l'outil Rectangle");
  const v2 = Number(await attr("data-version"));
  await page.keyboard.press("p");
  for (let i = 0; i < 4; i++) await page.keyboard.press("ArrowRight");
  await page.keyboard.press("p");
  await waitAttr("data-version", String(v2 + 1), 30000);
  await until(async () => (await near([CENTRE[0] + 20, CENTRE[1]], BLUE, 40)) > 20, "S4 : P, flèches, P : un trait retiré au clavier, une étape");
  await page.keyboard.press("g");
  await page.waitForFunction(() => document.querySelector('[data-image-action="brush-keep"]')?.getAttribute("aria-pressed") === "true");
  console.log("ok — S4 : G arme « Garder »");
  check(errors.length === 0, `aucune erreur dans la page${errors.length > 0 ? ` : ${errors.join(" | ")}` : ""}`);
}

async function main() {
  console.log(`sha ${gitSha()}`);
  if (!existsSync(join(DIST, "index.html"))) {
    console.error(`${LABEL} : ÉCHEC — apps/web/dist absent : lancer d'abord scripts/verifier.sh (Wasm et application)`);
    return 1;
  }
  const pw = await loadPlaywright();
  if (!pw) {
    console.error(`${LABEL} : outil absent — Playwright introuvable (npx -y playwright@1.65.1 --version, ou PLAYWRIGHT_MODULE=…)`);
    return 2;
  }
  const server = await serve({ headers: { "Content-Security-Policy": coqueCsp() } });
  const port = server.address().port;
  let browser = null;
  try {
    try {
      browser = await pw.chromium.launch({ args: ["--no-sandbox"] });
    } catch (e) {
      console.error(`${LABEL} : outil absent — Chromium de Playwright : ${e instanceof Error ? e.message.split("\n")[0] : e}`);
      return 2;
    }
    const captures = process.argv.includes("--captures");
    const context = await browser.newContext({ viewport: VIEWPORT, deviceScaleFactor: captures ? 2 : 1 });
    const external = [];
    await context.route("**/*", (route) => {
      const u = new URL(route.request().url());
      if (u.hostname === "127.0.0.1") return route.continue();
      external.push(u.href);
      return route.abort();
    });
    const page = await context.newPage();
    await page.clock.setFixedTime(FIXED);
    await scenario(page, `http://127.0.0.1:${port}/?fichiers=repli`, { captures });
    if (external.length > 0) throw new Echec(`requêtes hors de 127.0.0.1 : ${external.join(", ")}`);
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
