#!/usr/bin/env node
// Essai OG71 « Tracé sur grille » au navigateur (cadrage § 6, S1, S2, S4, S5, S7) : un L et un escalier au doigt (événements
// tactiles du protocole : touchStart, touchMove, touchEnd), une forme fermée remplie dont l'étiquette dit l'aire et le
// périmètre, un tracé au clavier (touche 9, flèches, Espace, Entrée), une annulation en une étape, un sommet ajouté (« + »)
// puis retiré (appui long) dans « Modifier les points », le double toucher, et l'îlot d'outils qui reste sur la ligne du haut
// avec la rangée « Lignes ». Application construite (apps/web/dist) servie en local avec la CSP de la coque, Chromium
// headless, mode repli. Joué deux fois : desktop 1 280 × 900, iPad portrait 820 × 1 180.
// L'anneau, la pastille témoin, le halo et la place du HUD se jugent sur capture, jamais par une assertion de pixels.
// Lancé par scripts/verifier.sh --e2e, sans option de capture.
// Usage : node scripts/essais/grille-trace-navigateur.mjs [--captures]
//   --captures : captures 2x dans docs/design/captures/grille-trace/ (desktop et ipad-820) ;
//   --avant <dist> : capture 2x « avant » (barre sans le Tracé) d'une autre construction, sans vérification.
// Code de sortie : 0 réussi, 1 échec, 2 outil absent.
import { existsSync, mkdirSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { coqueCsp, DIST, Echec, frames, gitSha, gridFine, item, loadPlaywright, ROOT, serve, stageBox } from "./commun.mjs";
import { attr, choose, doubleTouch, newPage, saved, tapAt, useTool, waitAttr } from "./gestes.mjs";

const LABEL = "grille Tracé (OG71)";
const OUT = join(ROOT, "docs", "design", "captures", "grille-trace");
const SIZES = [
  ["desktop", { width: 1280, height: 900 }],
  ["ipad-820", { width: 820, height: 1180 }],
];
const SPACING = 80;
const FILL = "#bbf7d0";
const CLOSED_TEXT = "Aire : 6 cases · Périmètre : 12 cases";

const args = process.argv.slice(2);
const captures = args.includes("--captures");
const avantAt = args.indexOf("--avant");
const avant = avantAt === -1 ? null : resolve(args[avantAt + 1] ?? "");

const check = (cond, msg) => {
  if (!cond) throw new Echec(msg);
  console.log(`ok — ${msg}`);
};
const lire = (k, v) => console.log(`Lire : ${k}=${v}`);

const lines = (els) => els.filter((e) => e.shape?.shape === "line");
const closed = (els) => lines(els).filter((e) => e.shape.polygon === true);
const open = (els) => lines(els).filter((e) => e.shape.polygon !== true);
/** Sommets d'une ligne : départ, points intérieurs, arrivée. */
const vertices = (e) => 2 + (e.shape.points?.length ?? 0) / 2;

/** Nœud (i, j) de la grille en px de la scène, d'après `#stage[data-camera]` (zoom, tx, ty) : monde = nœud × pas. */
async function grid(page) {
  const [zoom, tx, ty] = (await attr(page, "data-camera")).split(",").map(Number);
  const pitch = zoom * SPACING;
  const node = ([i, j]) => [Math.round(tx + i * pitch), Math.round(ty + j * pitch)];
  return { pitch, node };
}
const label = async (page) => ((await page.locator("[data-trace-label]").first().textContent()) ?? "").trim();

/** Doigt posé en `pts[0]`, glissé de point en point (touchMove interpolés), tenu (`hold`) ou levé. */
async function path(page, cdp, pts, { hold = false, steps = 6 } = {}) {
  const box = await stageBox(page);
  const at = ([x, y]) => ({ x: Math.round(box.x + x), y: Math.round(box.y + y) });
  await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [at(pts[0])] });
  for (let k = 1; k < pts.length; k++) {
    for (let s = 1; s <= steps; s++) {
      const p = [pts[k - 1][0] + ((pts[k][0] - pts[k - 1][0]) * s) / steps, pts[k - 1][1] + ((pts[k][1] - pts[k - 1][1]) * s) / steps];
      await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [at(p)] });
    }
  }
  await frames(page);
  await page.waitForTimeout(150);
  const end = async () => {
    await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    await page.waitForTimeout(400); // un tap qui suit tout de suite un contact du protocole est perdu
    await frames(page);
  };
  if (!hold) await end();
  return end;
}
const tapStage = async (page, [x, y]) => {
  const b = await stageBox(page);
  await tapAt(page, b.x + x, b.y + y);
  await page.waitForTimeout(350);
};
const tapButton = async (page, sel) => {
  const b = await page.locator(sel).first().boundingBox();
  if (!b) throw new Echec(`absent : ${sel}`);
  await tapAt(page, b.x + b.width / 2, b.y + b.height / 2);
  await page.waitForTimeout(350);
};
const blur = (page) => page.evaluate(() => (document.activeElement instanceof HTMLElement ? document.activeElement.blur() : undefined));

async function shot(page, tag, name, around) {
  if (!captures) return;
  mkdirSync(OUT, { recursive: true });
  const vp = page.viewportSize();
  const box = await stageBox(page);
  // Marges : le HUD se pose en haut à droite du dernier sommet (boutons de 48 px), la pastille témoin 72 px au-dessus du doigt.
  const xs = around.map((p) => p[0] + box.x);
  const ys = around.map((p) => p[1] + box.y);
  const x = Math.max(0, Math.floor(Math.min(...xs) - 110));
  const y = Math.max(0, Math.floor(Math.min(...ys) - 150));
  const clip = { x, y, width: Math.min(vp.width - x, Math.ceil(Math.max(...xs) + 240 - x)), height: Math.min(vp.height - y, Math.ceil(Math.max(...ys) + 110 - y)) };
  const file = join(OUT, `${tag}-${name}.png`);
  await page.screenshot({ path: file, clip });
  console.log(`capture : ${file}`);
}

/** Créateur de grille : carreaux, pas de 80 (nœuds à 50 px à l'écran sur 1 280 px), aimant allumé. */
async function setGrid(page) {
  await page.keyboard.press("Control+Shift+Quote");
  await page.waitForSelector("#grille", { state: "visible", timeout: 15000 });
  await gridFine(page); // OG72 (G6) : Type et pas sous « Réglages fins »
  await page.click('#grille [data-grille="kind"] [data-choice="squares"]');
  await page.click('#grille [data-grille="snap"]'); // OT70 : un type choisi n'allume plus l'aimant
  // OG72 (G7) : page sans fond A4, pas en cases sur la largeur de 1 920 unités (pas de SPACING unités).
  await page.fill('#grille [data-grille="spacing"]', String(1920 / SPACING));
  await frames(page);
  await page.focus('#grille [data-grille="kind"] [aria-checked="true"]');
  await page.keyboard.press("Enter");
  await frames(page);
  await frames(page);
}

async function scenario(browser, base, tag, size, tmp) {
  const { ctx, page, cdp, errors } = await newPage(browser, base, { scale: captures ? 2 : 1, size });
  const key = (k) => `${k.replace(/^(S\d)\./, `$1.${tag}.`)}`;
  await setGrid(page);
  const { pitch, node } = await grid(page);
  lire(key("S0.pitch"), pitch.toFixed(1));
  check(pitch >= 20, `${tag} : pas de grille de ${pitch.toFixed(1)} px à l'écran (≥ 20)`);
  // Plan de la page : le panneau d'options couvre la gauche de la scène (820 px) ; les tracés s'ordonnent à sa droite, en
  // bandes de lignes de la grille (L et double toucher, escalier, clavier), sans rien recouvrir.
  const [x0] = node([0, 0]);
  const panelBox = await page.locator("[data-options]").first().boundingBox().catch(() => null);
  const panelRight = panelBox === null ? 0 : panelBox.x + panelBox.width;
  const left = Math.max(1, Math.ceil((panelRight + 30 - x0) / pitch));
  const home = (di, j) => [left + di, j];
  const at = ([i, j], di, dj) => node([i + di, j + dj]);

  // Rangée « Formes », famille « Lignes » (D20 a) : l'îlot d'outils reste sur la ligne du haut ; le Tracé s'y prend au doigt (ou par la touche 9).
  await useTool(page, "doigt", "line");
  await waitAttr(page, "data-tool", "line");
  await page.waitForSelector('[data-shape-choice="trace"]', { state: "visible", timeout: 15000 });
  const tools = await page.locator('[data-toolbar="outils"]').boundingBox();
  // À 820 px la barre passe sur deux lignes par construction (OG19) : la contrainte ne vaut qu'à 1 280 px.
  // OI61 D14 bis : au doigt (hasTouch), les poignées de 48 px élargissent la rangée des coins ; à 1 280 px l'îlot d'outils
  // passe dans la voie suivante (y 80 + 4). Avant : y < 40. Après : ligne du haut ou voie suivante, sur une seule ligne.
  check(tools !== null && (size.width < 1280 || (tools.y < 40 + 64 && tools.height <= 56)), `${tag} : l'îlot d'outils ${size.width < 1280 ? "reste visible" : "tient sur une ligne, en haut ou dans la voie suivante"} avec la rangée « Lignes » (y = ${tools?.y}, hauteur ${tools?.height})`);
  // OG73 (D32) : le Point du Repère rejoint la rangée « Lignes ».
  const row = await page.$$eval("[data-shape-choice]", (els) => els.map((e) => e.getAttribute("data-shape-choice")).join(","));
  check(row === "line,trace,point", `${tag} : rangée « Lignes » : Ligne, Tracé sur grille et Point (${row})`);
  await tapButton(page, '[data-shape-choice="trace"]');
  await waitAttr(page, "data-tool", "trace");
  await choose(page, "doigt", "background", FILL);

  // S1 — un L au doigt : 3 cases à droite, 2 cases en bas.
  const a = home(0, 2);
  const l0 = at(a, 0, 0), l1 = at(a, 3, 0), l2 = at(a, 3, 2);
  const endL = await path(page, cdp, [[l0[0] + 2, l0[1] + 2], l1], { hold: true });
  const lab1 = await label(page);
  lire(key("S1.label"), lab1);
  check(lab1 === "3 cases", `S1 : l'étiquette dit « ${lab1} » après 3 cases à droite`);
  await shot(page, tag, "trace-en-cours", [l0, l1]);
  await frames(page);
  await endL();
  // Le doigt levé, le tracé continue : on repose le doigt au dernier sommet et on descend de 2 cases.
  await path(page, cdp, [l1, l2]);
  await shot(page, tag, "boutons", [l1, l2]);
  await tapButton(page, '[data-trace-action="finish"]');
  let s = await saved(page, tmp, `${tag}-s1.roomboard`);
  lire(key("S1.vertices"), open(s.elements).length === 1 ? vertices(open(s.elements)[0]) : "absent");
  check(open(s.elements).length === 1 && vertices(open(s.elements)[0]) === 3, "S1 : un L de 3 sommets posé par « Terminer »");
  await page.keyboard.press("Control+z");
  await frames(page);
  s = await saved(page, tmp, `${tag}-s1-annule.roomboard`);
  check(lines(s.elements).length === 0, "S1 : Ctrl+Z retire le L d'un coup");
  await page.keyboard.press("Control+y");
  await frames(page);
  s = await saved(page, tmp, `${tag}-s1-refait.roomboard`);
  check(open(s.elements).length === 1, "S1 : Ctrl+Y rend le L");

  // S2 — un escalier fermé et rempli : 1 case à droite, 1 en bas, trois fois, puis retour le long du bord.
  const b = home(0, 6);
  const st = [[0, 0], [1, 0], [1, 1], [2, 1], [2, 2], [3, 2], [3, 3], [0, 3], [0, 0]].map(([i, j]) => at(b, i, j));
  const endS = await path(page, cdp, st, { hold: true });
  await shot(page, tag, "halo", [st[0], st[6]]);
  await endS();
  const closing = await label(page);
  lire(key("S2.label"), closing);
  check(closing === CLOSED_TEXT, `S2 : l'étiquette de la forme fermée dit « ${closing} »`);
  await shot(page, tag, "forme-fermee", [st[0], st[6]]);
  s = await saved(page, tmp, `${tag}-s2.roomboard`);
  const poly = closed(s.elements);
  lire(key("S2.vertices"), poly.length === 1 ? vertices(poly[0]) : "absent");
  check(poly.length === 1 && vertices(poly[0]) === 8, "S2 : une ligne fermée de 8 sommets (un sommet par coin)");
  check(poly[0].shape.fill === FILL, `S2 : remplie de la couleur courante (${poly[0].shape.fill})`);

  // S5 — retoucher : double toucher, « + » au milieu du côté gauche (3 cases), puis appui long sur le sommet.
  await useTool(page, "doigt", "select");
  await waitAttr(page, "data-tool", "select");
  const inside = at(b, 0.5, 2.5);
  await tapStage(page, inside);
  await waitAttr(page, "data-selection", "1");
  await doubleTouch(page, cdp, inside);
  await page.waitForFunction(() => (document.querySelector("#stage")?.getAttribute("data-line-edit") ?? "") !== "", null, { timeout: 15000 });
  check(true, "S5 : double toucher sur la forme, « Modifier les points » s'ouvre");
  const mid = at(b, 0, 1.5);
  await tapStage(page, mid);
  s = await saved(page, tmp, `${tag}-s5-plus.roomboard`);
  const plus = closed(s.elements).length === 1 ? vertices(closed(s.elements)[0]) : "absent";
  lire(key("S5.plus"), plus);
  check(plus === 9, "S5 : le « + » ajoute un sommet (9)");
  // Le côté fait 3 cases : le milieu (1,5) est aimanté au nœud de 2 cases, où le nouveau sommet se retire par appui long.
  const v = await stageBox(page);
  const added5 = at(b, 0, 2);
  await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x: Math.round(v.x + added5[0]), y: Math.round(v.y + added5[1]) }] });
  await page.waitForTimeout(800);
  await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  await page.waitForTimeout(400);
  await frames(page);
  s = await saved(page, tmp, `${tag}-s5-retire.roomboard`);
  const hold = closed(s.elements).length === 1 ? vertices(closed(s.elements)[0]) : "absent";
  lire(key("S5.hold"), hold);
  check(hold === 8, "S5 : l'appui long retire le sommet (8)");
  await page.keyboard.press("Escape");
  await waitAttr(page, "data-line-edit", "");

  // S4 — au clavier : touche 9, flèches (Maj : 5 cases), Espace, Entrée ; une seule étape d'annulation.
  await blur(page);
  const before = closed((await saved(page, tmp, `${tag}-s4-avant.roomboard`)).elements).length;
  await page.keyboard.press("9");
  await waitAttr(page, "data-tool", "trace");
  await page.keyboard.press("Escape"); // le curseur de départ est celui de l'écran : on le reprend au nœud visé, par le survol
  const k = at(home(0, 10), 0, 0);
  const sb = await stageBox(page);
  await page.mouse.move(sb.x + k[0] + 3, sb.y + k[1] + 3, { steps: 4 });
  await frames(page);
  await page.keyboard.press("9");
  await frames(page);
  await page.keyboard.press("Space");
  await page.keyboard.press("Shift+ArrowRight");
  await page.keyboard.press("Space");
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Space");
  await page.keyboard.press("Shift+ArrowLeft");
  await page.keyboard.press("Space");
  await page.keyboard.press("ArrowUp");
  await page.keyboard.press("ArrowUp");
  await frames(page);
  await page.keyboard.press("Enter");
  await frames(page);
  s = await saved(page, tmp, `${tag}-s4.roomboard`);
  const added = closed(s.elements).filter((e) => e.id !== poly[0].id);
  lire(key("S4.vertices"), added.length === 1 ? vertices(added[0]) : "absent");
  check(closed(s.elements).length === before + 1 && added.length === 1 && vertices(added[0]) === 4, "S4 : au clavier, une forme fermée de 4 sommets");
  await page.keyboard.press("Control+z");
  await frames(page);
  s = await saved(page, tmp, `${tag}-s4-annule.roomboard`);
  check(closed(s.elements).length === before, "S4 : Ctrl+Z retire toute la forme, en une étape");
  await page.keyboard.press("Escape");
  await frames(page);

  // S7 — trois sommets au toucher, puis double toucher sur le dernier : la forme est posée ouverte.
  await useTool(page, "doigt", "select");
  await waitAttr(page, "data-tool", "select");
  await page.keyboard.press("9");
  await waitAttr(page, "data-tool", "trace");
  const c = home(7, 2);
  const t = [at(c, 0, 0), at(c, 3, 0), at(c, 3, 2)];
  const openBefore = open((await saved(page, tmp, `${tag}-s7-avant.roomboard`)).elements).length;
  for (const p of t) await tapStage(page, p);
  await doubleTouch(page, cdp, t[2]);
  s = await saved(page, tmp, `${tag}-s7.roomboard`);
  const added7 = open(s.elements);
  lire(key("S7.vertices"), added7.length === openBefore + 1 ? vertices(added7[added7.length - 1]) : "absent");
  check(added7.length === openBefore + 1 && vertices(added7[added7.length - 1]) === 3, "S7 : trois toucher puis double toucher : une ligne ouverte de 3 sommets");

  check(errors.length === 0, `${tag} : aucune erreur dans la page${errors.length > 0 ? ` : ${errors.join(" | ")}` : ""}`);
  await ctx.close();
}

/** Capture « avant » : la barre d'une construction sans le Tracé (commit cde5ae45), ligne choisie. */
async function before(browser, base) {
  mkdirSync(OUT, { recursive: true });
  for (const [tag, size] of SIZES) {
    const { ctx, page } = await newPage(browser, base, { scale: 2, size });
    await useTool(page, "doigt", "line");
    await frames(page);
    const bar = await page.locator('[data-toolbar="outils"]').boundingBox();
    const file = join(OUT, `avant-barre-${tag}.png`);
    await page.screenshot({ path: file, clip: { x: Math.max(0, Math.floor(bar.x - 16)), y: 0, width: Math.min(size.width, Math.ceil(bar.width + 32)), height: Math.ceil(bar.y + bar.height + 100) } });
    console.log(`capture : ${file}`);
    await ctx.close();
  }
}

async function main() {
  console.log(`sha ${gitSha()}`);
  const dist = avant ?? DIST;
  if (!existsSync(join(dist, "index.html"))) {
    console.error(`${LABEL} : ÉCHEC — ${dist}/index.html absent : lancer d'abord scripts/verifier.sh`);
    return 1;
  }
  const pw = await loadPlaywright();
  if (!pw) {
    console.error(`${LABEL} : outil absent — Playwright introuvable`);
    return 2;
  }
  const server = await serve({ headers: { "Content-Security-Policy": coqueCsp() }, dist });
  const base = `http://127.0.0.1:${server.address().port}`;
  const tmp = mkdtempSync(join(tmpdir(), "og71-trace-"));
  let browser = null;
  try {
    try {
      browser = await pw.chromium.launch({ args: ["--no-sandbox"] });
    } catch (e) {
      console.error(`${LABEL} : outil absent — Chromium : ${e instanceof Error ? e.message.split("\n")[0] : e}`);
      return 2;
    }
    if (avant !== null) await before(browser, base);
    else for (const [tag, size] of SIZES) await scenario(browser, base, tag, size, tmp);
    console.log(`${LABEL} : OK`);
    return 0;
  } catch (e) {
    console.error(`${LABEL} : ÉCHEC — ${e instanceof Echec ? e.message : e instanceof Error ? e.stack : e}`);
    return 1;
  } finally {
    await browser?.close();
    server.close();
    rmSync(tmp, { recursive: true, force: true });
  }
}

process.exitCode = await main();
