#!/usr/bin/env node
// Essai OJ1 au navigateur (restes d'OG79, outil Tableau) : (1) un texte logé édité sur trois lignes fait grandir sa ligne,
// un Ctrl+Z rend texte et hauteur ; (2) deux étiquettes d'un clic (boîte de 600) logées d'un coup au doigt : la boîte de
// la sélection les entoure, la colonne ne grandit pas. Application construite (apps/web/dist), CSP de la coque, Chromium
// headless de Playwright, vrai toucher (CDP), heure figée. Oracles : #stage[data-…], lus avant toute capture. Lancé par
// scripts/verifier.sh --e2e. Sortie : 0 réussi, 1 échec, 2 outil absent.
// Usage : node scripts/essais/oj1-tableau-navigateur.mjs [--captures] [--avant]
// --avant : sur une construction de `main` d'avant OJ1, prend les captures « -avant » et vérifie que les défauts existent.
import { existsSync, mkdirSync } from "node:fs";
import { join } from "node:path";
import { DIST, Echec, ROOT, VIEWPORT, coqueCsp, frames, gitSha, item, loadPlaywright, serve, stageBox, stageMouse } from "./commun.mjs";

const LABEL = "oj1 tableau";
const FIXED = new Date("2026-12-01T08:00:00.000Z");
// À droite de l'îlot d'options, juste sous la rangée contextuelle de l'outil Tableau au doigt (comme personnalisation-3 suite).
const CLICK = [440, 262];
const COL = 240;
const ROW = 64;
const CAPTURES = join(ROOT, "docs", "design", "captures", "oj1");

async function scenario(page, url, { captures, avant }) {
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });
  const check = (cond, msg) => {
    if (!cond) throw new Echec(msg);
    console.log(`ok — ${msg}`);
  };
  const fr = () => frames(page);
  const mouse = stageMouse(page);
  const attr = (name) => page.getAttribute("#stage", name);
  const camera = async () => {
    const [zoom, tx, ty] = ((await attr("data-camera")) ?? "").split(",").map(Number);
    return { zoom, tx, ty };
  };
  const screen = (c, wx, wy) => [wx * c.zoom + c.tx, wy * c.zoom + c.ty];
  const boundsOf = async () => ((await attr("data-bounds")) ?? "").split(",").map(Number);
  const cdp = await page.context().newCDPSession(page);
  const touchDrag = async (a, b, steps = 8) => {
    const box = await stageBox(page);
    const pt = (p) => ({ x: box.x + p[0], y: box.y + p[1], id: 1, radiusX: 4, radiusY: 4, force: 0.5 });
    await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [pt(a)] });
    for (let i = 1; i <= steps; i++) {
      const p = [a[0] + ((b[0] - a[0]) * i) / steps, a[1] + ((b[1] - a[1]) * i) / steps];
      await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [pt(p)] });
      await page.waitForTimeout(16);
    }
    await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    await fr();
  };
  const capture = async (nom) => {
    if (!captures) return;
    mkdirSync(CAPTURES, { recursive: true });
    const path = join(CAPTURES, `${nom}-${avant ? "avant" : "apres"}.png`);
    await page.screenshot({ path });
    console.log(`capture : ${path}`);
  };

  await page.goto(url);
  await page.waitForSelector("#stage");
  await fr();
  const c = await camera();
  const origin = [(CLICK[0] - c.tx) / c.zoom, (CLICK[1] - c.ty) / c.zoom];
  const newTable = async (dx, dy, cols, rows) => {
    await page.click(item("table"));
    await fr();
    await mouse.click(...screen(c, origin[0] + dx, origin[1] + dy));
    await page.waitForSelector(".rb-table-picker:not([hidden])", { timeout: 5000 });
    await page.click(`button[aria-label="${cols} colonnes, ${rows} lignes"]`);
    await page.keyboard.press("Escape");
    await fr();
    return (row, col) => screen(c, origin[0] + dx + COL * col + COL / 2, origin[1] + dy + ROW * row + ROW / 2);
  };
  const label = async (text, wx, wy) => {
    await page.click(item("text"));
    await fr();
    await mouse.click(...screen(c, wx, wy));
    await page.keyboard.type(text);
    await page.keyboard.press("Escape");
    await fr();
  };
  /** Boîte du tableau 2 × 2 posé en (dx, dy) : Sélection près de son bord droit (case (0, 1), loin des étiquettes
   *  logées en colonne 0), data-bounds, Échap. */
  const tableBox = async (dx, dy) => {
    await page.click(item("select"));
    await fr();
    await mouse.click(...screen(c, origin[0] + dx + 2 * COL - 4, origin[1] + dy + ROW / 2));
    await fr();
    const b = await boundsOf();
    await page.keyboard.press("Escape");
    await fr();
    return b;
  };

  // (1) Texte logé qui change de taille : 2 × 2, « chat » logé au doigt en (0, 0), puis édité sur trois lignes.
  const t1 = await newTable(0, 0, 2, 2);
  const spot1 = [origin[0] + 560, origin[1] + 20];
  await label("chat", spot1[0], spot1[1]);
  await page.click(item("select"));
  await fr();
  // OT35 : page entière, donc zoom plus petit : la prise reste à plus de 24 px de la poignée du coin.
  const chat1 = screen(c, spot1[0] + 100, spot1[1] + 20);
  await mouse.click(...chat1);
  await fr();
  await touchDrag(chat1, t1(0, 0));
  await page.keyboard.press("Escape");
  await fr();
  const [, y0a, , y1a] = await tableBox(0, 0);
  check(Math.abs(y1a - y0a - 2 * ROW) <= 0.5, `(1) tableau de ${Math.round(y1a - y0a)} de haut avant l'édition (${2 * ROW} attendu)`);
  const v1 = await attr("data-version");
  await page.click(item("text"));
  await fr();
  await mouse.click(...screen(c, origin[0] + 20, origin[1] + 20));
  await fr();
  await page.keyboard.press("End");
  await page.keyboard.press("Enter");
  await page.keyboard.type("noir");
  await page.keyboard.press("Enter");
  await page.keyboard.type("blanc");
  await page.keyboard.press("Escape");
  await fr();
  await capture("texte-loge");
  const [, y0b, , y1b] = await tableBox(0, 0);
  // La boîte d'un tableau sélectionné comprend ses objets logés (D6) : avant OJ1, le texte déborde de 15 sous le tableau.
  if (avant) check(y1b - y0b < 2 * ROW + 40, `(1) avant OJ1 : trois lignes, la ligne ne grandit pas, le texte déborde (${Math.round(y1b - y0b)} de haut)`);
  else check(y1b - y0b > 2 * ROW + 2 * 40, `(1) trois lignes : la ligne 0 grandit (tableau de ${Math.round(y1b - y0b)} de haut)`);
  if (!avant) {
    await page.keyboard.press("Control+z");
    await fr();
    const [, y0c, , y1c] = await tableBox(0, 0);
    check((await attr("data-version")) !== v1 && Math.abs(y1c - y0c - 2 * ROW) <= 0.5, `(1) un Ctrl+Z rend la hauteur de ${2 * ROW} (lu ${Math.round(y1c - y0c)})`);
  }

  // (2) Deux étiquettes d'un clic logées d'un coup, au doigt, en (0, 1) d'un 2 × 2.
  const t2 = await newTable(0, 330, 2, 2);
  const spotA = [origin[0] + 560, origin[1] + 330];
  const spotB = [origin[0] + 560, origin[1] + 400];
  await label("chat", spotA[0], spotA[1]);
  await label("chien", spotB[0], spotB[1]);
  await page.click(item("select"));
  await fr();
  const a2 = screen(c, spotA[0] + 100, spotA[1] + 20);
  await mouse.click(...a2);
  await page.keyboard.down("Shift");
  await mouse.click(...screen(c, spotB[0] + 20, spotB[1] + 20));
  await page.keyboard.up("Shift");
  await fr();
  check((await attr("data-selection")) === "2", "(2) deux étiquettes sélectionnées");
  const [sx0, , sx1] = await boundsOf();
  check(sx1 - sx0 >= 590, `(2) avant la pose : boîte de ${Math.round(sx1 - sx0)} (boîte d'un clic, 600)`);
  await touchDrag(a2, t2(0, 1));
  await capture("selection-logee");
  const [px0, , px1] = await boundsOf();
  if (avant) check(px1 - px0 >= 590, `(2) avant OJ1 : logées d'un coup, la boîte reste de ${Math.round(px1 - px0)}`);
  else check(px1 - px0 > 0 && px1 - px0 < COL - 16, `(2) logées d'un coup : la boîte entoure les deux textes (${Math.round(px1 - px0)} < ${COL - 16})`);
  await page.keyboard.press("Escape");
  await fr();
  const [qx0, , qx1] = await tableBox(0, 330);
  if (!avant) check(Math.abs(qx1 - qx0 - 2 * COL) <= 0.5, `(2) la colonne ne grandit pas (tableau de ${Math.round(qx1 - qx0)} de large)`);
  else console.log(`(2) avant OJ1 : tableau de ${Math.round(qx1 - qx0)} de large`);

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
  const captures = process.argv.includes("--captures");
  const avant = process.argv.includes("--avant");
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
    const context = await browser.newContext({ viewport: VIEWPORT, deviceScaleFactor: captures ? 2 : 1, hasTouch: true });
    const external = [];
    await context.route("**/*", (route) => {
      const u = new URL(route.request().url());
      if (u.hostname === "127.0.0.1") return route.continue();
      external.push(u.href);
      return route.abort();
    });
    const page = await context.newPage();
    await page.clock.setFixedTime(FIXED);
    await scenario(page, `http://127.0.0.1:${port}/?fichiers=repli`, { captures, avant });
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
