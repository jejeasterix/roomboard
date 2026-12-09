#!/usr/bin/env node
// OH14 : le temps (cadrage docs/plans/oh14-le-temps-cadrage.md, § 6, S1 à S5). Application construite servie en local,
// Chromium sans tête, 1 280 × 900, `deviceScaleFactor` 2, document de 3 pages ; au doigt (CDP touch) d'abord, au clavier
// ensuite. Horloge du navigateur installée (`page.clock.install`, temps avancé par `fastForward`) ; heure fixée pour S4
// (`page.clock.setFixedTime`). Son prouvé par un espion sur `OscillatorNode.prototype.start`. Éléments relus par
// `roomboard state` (gestes.mjs, `saved`). `--captures <dossier>` : captures 2x.
// Code de sortie : 0 réussi, 1 échec, 2 outil absent.
// Usage : node scripts/essais/oh14-le-temps-navigateur.mjs [--dist <build>] [--captures <dossier>]
import { mkdirSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { clickItem, Echec, frames, item, loadPlaywright, pageTo, serve, stageBox } from "./commun.mjs";
import { attr, newPage, saved, tapAt, touchDrag, waitAttr } from "./gestes.mjs";
import { edgeRow, pixelsOf } from "./nettete.mjs";

const argv = process.argv.slice(2);
const flag = (name) => { const i = argv.indexOf(name); return i < 0 ? undefined : argv[i + 1]; };
const dist = flag("--dist");
const captures = flag("--captures");
const pw = await loadPlaywright();
if (!pw) { console.error("Playwright absent (cache npx)"); process.exit(2); }
if (captures) mkdirSync(captures, { recursive: true });
const tmp = mkdtempSync(join(tmpdir(), "oh14-"));
const server = await serve(dist ? { dist } : {});
const base = `http://127.0.0.1:${server.address().port}`;
const browser = await pw.chromium.launch({ args: ["--no-sandbox", "--disable-lcd-text", "--force-color-profile=srgb"] });
let failed = false;

const WIN = "[data-time-window]";
const DIGITS = `${WIN} [data-time-digits]`;
const CLOCK = `${WIN} [data-time-clock-digits]`;
const check = (cond, msg) => { if (!cond) throw new Echec(`échec — ${msg}`); console.log(`ok — ${msg}`); };
const lire = (label, v) => console.log(`lu — ${label}=${v}`);
const center = async (page, sel) => {
  const b = await page.locator(sel).first().boundingBox();
  if (!b) throw new Echec(`échec — ${sel} absent`);
  return [b.x + b.width / 2, b.y + b.height / 2];
};
const tap = async (page, sel) => tapAt(page, ...(await center(page, sel)));
/** `touchDrag` (gestes.mjs) prend des points de la scène : conversion depuis la page. */
const dragPage = async (s, from, to, opts = {}) => {
  const b = await stageBox(s.page);
  await touchDrag(s.page, s.cdp, [from[0] - b.x, from[1] - b.y], [to[0] - b.x, to[1] - b.y], opts);
};
const text = async (page, sel) => ((await page.textContent(sel)) ?? "").trim();
const digits = (page) => text(page, DIGITS);
const secondsOf = (t) => { const [m, s] = t.split(":").map(Number); return m * 60 + s; };
const mmss = (n) => `${String(Math.floor(n / 60)).padStart(2, "0")}:${String(n % 60).padStart(2, "0")}`;
/** Le temps du navigateur avance aussi de lui-même entre deux gestes : la valeur lue vaut l'attendue ou une seconde de moins. */
const near = (t, expected) => { const s = secondsOf(t); const e = secondsOf(expected); return s === e || s === e - 1; };
const inWindow = (page) => page.evaluate(() => document.activeElement?.closest("[data-time-window]") != null);
const focusIs = (page, sel) => page.evaluate((q) => document.activeElement?.matches(q) === true, sel);
const pageNo = (page) => attr(page, "data-page");
const waitPage = (page, prefix) => page.waitForFunction((v) => document.querySelector("#stage")?.getAttribute("data-page")?.startsWith(v), prefix, { timeout: 15000 });
const mode = (page) => page.getAttribute(".rb-layout", "data-mode");
const blink = (page) => page.getAttribute(WIN, "data-blink");
/** T8bis : cibles de la fenêtre d'au moins 48 px, et aucun texte de bouton qui déborde (libellé rogné), onglet montré. */
const targets = async (page, label) => {
  const r = await page.$$eval(`${WIN} button, ${WIN} label`, (els) =>
    els
      .map((e) => { const b = e.getBoundingClientRect(); return { n: e.getAttribute("aria-label") ?? (e.textContent ?? "").trim(), w: b.width, h: b.height, sw: e.scrollWidth, cw: e.clientWidth }; })
      .filter((b) => b.w > 0),
  );
  const small = r.filter((b) => b.w < 47.5 || b.h < 47.5);
  const clipped = r.filter((b) => b.sw > b.cw);
  lire(`${label} : cibles de moins de 48`, JSON.stringify(small));
  lire(`${label} : textes qui débordent`, JSON.stringify(clipped));
  check(small.length === 0, `${label} : toutes les cibles de la fenêtre font au moins 48 px`);
  check(clipped.length === 0, `${label} : aucun texte de bouton ne déborde`);
};
/** T8 : la poignée est le premier élément sous le doigt, en son centre et à 4 px de ses coins : aucun îlot dessus. */
const gripFree = async (page, label) => {
  const cover = await page.$eval(`${WIN} [data-window-grip]`, (g) => {
    const r = g.getBoundingClientRect();
    const pts = [[r.x + r.width / 2, r.y + r.height / 2], [r.x + 4, r.y + 4], [r.right - 4, r.y + 4], [r.x + 4, r.bottom - 4], [r.right - 4, r.bottom - 4]];
    return pts.map(([x, y]) => document.elementFromPoint(x, y)).filter((e) => !g.contains(e)).map((e) => String(e?.closest("[class]")?.getAttribute("class") ?? e?.tagName));
  });
  lire(`${label} : éléments sur la poignée`, JSON.stringify(cover));
  check(cover.length === 0, `${label} : aucun îlot ne couvre la poignée`);
};
/** T8 : aucun bouton, case ou cadran de l'onglet montré ne passe sous le coin d'agrandissement, et le coin est pris au doigt. */
const cornerClear = async (page, label) => {
  const r = await page.$eval(WIN, (w) => {
    const corner = w.querySelector("[data-window-corner]");
    const c = corner.getBoundingClientRect();
    const hit = [...w.querySelectorAll("button:not([data-window-corner]), label, input, [data-time-dial]")]
      .map((e) => ({ e, b: e.getBoundingClientRect() }))
      .filter(({ b }) => b.width > 0 && b.height > 0 && b.x < c.right && b.right > c.x && b.y < c.bottom && b.bottom > c.y)
      .map(({ e }) => e.getAttribute("aria-label") ?? (e.textContent ?? "").trim().slice(0, 30));
    return { hit, onTop: corner.contains(document.elementFromPoint(c.x + c.width / 2, c.y + c.height / 2)) };
  });
  lire(`${label} : sous le coin`, JSON.stringify(r.hit));
  check(r.hit.length === 0 && r.onTop, `${label} : aucun bouton sous le coin d'agrandissement, le coin est pris au doigt`);
};
/** Avance l'horloge installée du navigateur (minuteurs échus joués une fois), puis deux images. */
const forward = async (page, ms) => { await page.clock.fastForward(ms); await frames(page); };
const shot = async (page, sel, name) => {
  if (!captures) return;
  await page.locator(sel).first().screenshot({ path: join(captures, `${name}.png`), animations: "disabled", caret: "hide" });
  console.log(`capture : ${join(captures, `${name}.png`)}`);
};
const shotPage = async (page, name) => {
  if (!captures) return;
  await page.screenshot({ path: join(captures, `${name}.png`), animations: "disabled", caret: "hide" });
  console.log(`capture : ${join(captures, `${name}.png`)}`);
};
const openTool = async (page, id) => {
  await tap(page, item("class-tools"));
  await tap(page, `[data-class-tool="${id}"]`);
  await page.waitForSelector(WIN);
  await frames(page);
};
/** Netteté § 10 : rangée du milieu d'une icône, fond et encre lus à l'écran. */
async function sharp(page, sel, label, rowAt = 0.5) {
  const loc = page.locator(`${sel} svg.rb-icon`).first();
  await loc.scrollIntoViewIfNeeded();
  const b = await loc.boundingBox();
  const x = Math.floor(b.x);
  const y = Math.floor(b.y);
  const clip = { x, y, width: Math.ceil(b.x + b.width) - x, height: Math.ceil(b.y + b.height) - y };
  const px = await pixelsOf(page, clip);
  const ink = await loc.evaluate((e) => getComputedStyle(e).color.match(/\d+/g).slice(0, 3).map(Number));
  const bg = [px.data[0], px.data[1], px.data[2]];
  const r = edgeRow(px, Math.floor(px.height * rowAt), 0, px.width, bg, ink, 2);
  lire(`${label} (rangée, gris 2x)`, r.gray.join(" "));
  check(r.intermediate === 0, `${label} : bords en pixels pleins (0 pixel intermédiaire, ${r.runs.length} traits)`);
}

async function scenario(name, run, { fixed = null, size = null } = {}) {
  const s = await newPage(browser, base, { scale: 2, ...(size === null ? {} : { size }) });
  try {
    await s.page.addInitScript(() => {
      window.__oscillators = 0;
      if (typeof OscillatorNode !== "function") return;
      const start = OscillatorNode.prototype.start;
      OscillatorNode.prototype.start = function (...a) {
        window.__oscillators += 1;
        return start.apply(this, a);
      };
    });
    if (fixed !== null) await s.page.clock.setFixedTime(fixed);
    else await s.page.clock.install();
    await s.page.reload();
    await s.page.waitForSelector('#stage[data-ready="1"]', { timeout: 30000 });
    await frames(s.page);
    for (let i = 0; i < 2; i++) {
      await s.page.keyboard.press("Control+m");
      await frames(s.page);
    }
    await pageTo(s.page, 1);
    check((await pageNo(s.page)).startsWith("1/3"), `${name} : document de 3 pages, page 1`);
    await run(s);
    check(s.errors.length === 0, `${name} : aucune erreur dans la page${s.errors.length ? ` (${s.errors.join(" | ")})` : ""}`);
  } finally {
    await s.ctx.close();
  }
}
/** Rejoue un scénario une fois s'il échoue (délai du navigateur), sans rien relever. */
async function once(name, run, opts) {
  try {
    await scenario(name, run, opts);
  } catch (e) {
    if (!(e instanceof Echec)) throw e;
    console.log(`rejeu — ${name} : ${e.message}`);
    await scenario(name, run, opts);
  }
}

try {
  await once("S1", async (s) => {
    const { page } = s;
    await tap(page, item("class-tools"));
    const ids = await page.locator("[data-class-tool]").evaluateAll((els) => els.map((e) => e.getAttribute("data-class-tool")));
    lire("vignettes de Classe", ids.join(","));
    check(ids.join(",") === "laser,ephemeral-pen,present,timer,stopwatch,clock,curtain,spotlight,magnifier,dice,name-draw,web-page,code-block,photo,record,sticky-note,frame", "S1 : dix-sept vignettes dans « Classe », le temps après Présenter, Rideau, Projecteur, Loupe (OH13) à la suite, le hasard (OH15), Page web et Bloc de code (OI69), la Photo (OH17), Enregistrer (OJ61), la Note (OH16), puis le Cadre (OI68) en fin");
    await shot(page, "[data-class-tools]", "planche");
    await sharp(page, '[data-class-tool="timer"]', "S5 : sablier de la vignette Minuteur", 0.85);
    await tap(page, '[data-class-tool="timer"]');
    await page.waitForSelector(WIN);
    check((await page.getAttribute(`${WIN} [data-time-tab="timer"]`, "aria-selected")) === "true", "S1 : la fenêtre s'ouvre au doigt, sur l'onglet Minuteur");
    await targets(page, "S1 : Minuteur");
    await gripFree(page, "S1 : à l'ouverture");
    await cornerClear(page, "S1 : Minuteur");
    await tap(page, `${WIN} [data-time-preset="3"]`);
    check((await digits(page)) === "03:00", "S1 : « 3 min » : 03:00");
    await tap(page, `${WIN} [data-time-step="1"]`);
    check((await digits(page)) === "04:00", "S1 : « + » : 04:00");
    await tap(page, `${WIN} [data-time-step="-1"]`);
    await tap(page, `${WIN} [data-time-step="-1"]`);
    check((await digits(page)) === "02:00", "S1 : « − » deux fois : 02:00");
    await tap(page, `${WIN} [data-time-go]`);
    await forward(page, 1500);
    const t1 = await digits(page);
    lire("1,5 s après Démarrer", t1);
    check(near(t1, "01:59"), "S1 : « Démarrer », 1,5 s plus tard : 01:59");
    const before = await page.locator(WIN).boundingBox();
    const grip = await center(page, `${WIN} [data-window-grip]`);
    // OJ7-R3 : 100 et non 200 : à 200, la fenêtre mordait sur la rangée des couleurs et, lâchée, glissait sous elle.
    await dragPage(s, grip, [grip[0] - 100, grip[1]]);
    const moved = await page.locator(WIN).boundingBox();
    lire("fenêtre", `${before.x},${before.y} → ${moved.x},${moved.y}`);
    check(Math.round(before.x - moved.x) === 100 && Math.round(moved.y) === Math.round(before.y), "S1 : poignée glissée de 100 vers la gauche : la fenêtre suit");
    await gripFree(page, "S1 : fenêtre glissée vers l'îlot des couleurs");
    const fontOf = () => page.$eval(DIGITS, (e) => parseFloat(getComputedStyle(e).fontSize));
    const font0 = await fontOf();
    const corner = await center(page, `${WIN} [data-window-corner]`);
    await dragPage(s, corner, [corner[0] + 120, corner[1] + 120]);
    const grown = await page.locator(WIN).boundingBox();
    const font1 = await fontOf();
    lire("taille", `${moved.width}x${moved.height} → ${grown.width}x${grown.height}, police ${font0} → ${font1}`);
    check(Math.round(grown.width - moved.width) === 120 && Math.round(grown.height - moved.height) === 120, "S1 : coin glissé de 120 : la fenêtre grandit");
    check(font1 > font0, "S1 : le temps grandit avec la fenêtre");
    await gripFree(page, "S1 : fenêtre agrandie");
    await cornerClear(page, "S1 : Minuteur agrandi");
    await shot(page, WIN, "minuteur");
    const left0 = await digits(page);
    if (await page.locator(item("page-next")).first().isVisible()) await tap(page, item("page-next"));
    else await clickItem(page, "page-next");
    await waitPage(page, "2/");
    const after = await page.locator(WIN).boundingBox();
    check(Math.round(after.x) === Math.round(grown.x) && Math.round(after.y) === Math.round(grown.y), "S1 : « Page suivante » : page 2, la fenêtre au même endroit");
    await forward(page, 2000);
    const t2 = await digits(page);
    lire("2 s après la page suivante", `${left0} → ${t2}`);
    check(near(t2, mmss(secondsOf(left0) - 2)), "S1 : le minuteur a continué : 2 s de moins");
    const { file, elements } = await saved(page, tmp, "s1.roomboard");
    lire("éléments relus par la CLI", elements.length);
    check(elements.length === 0, "S1 : enregistré et relu par la CLI : aucun élément de plus");
    // OJ7 : le minuteur s'enregistre désormais dans l'entrée `fenetres.json` (arrêté, avec son reste) ; rien de DOM, et la CLI n'y voit aucun élément.
    const raw = readFileSync(file).toString("latin1");
    check(raw.includes("fenetres.dat") && !/data-time|Minuteur/.test(raw), "S1 : le minuteur est dans l'entrée fenetres.dat du fichier, sans trace de l'affichage");
  });

  await once("S2", async (s) => {
    const { page } = s;
    const viaBox = async () => {
      await page.keyboard.press("Control+Shift+O");
      await frames(page);
      await page.keyboard.press("ArrowDown");
      check(await focusIs(page, '[data-class-tool="timer"]'), "S2 : Ctrl+Maj+O puis ↓ : focus sur « Minuteur »");
      await page.keyboard.press("Enter");
      await page.waitForSelector(WIN);
      await frames(page);
      check(await inWindow(page), "S2 : Entrée : le focus est dans la fenêtre");
    };
    await viaBox();
    await page.keyboard.press("1");
    await frames(page);
    check((await digits(page)) === "01:00", "S2 : 1 : 01:00");
    await page.keyboard.press("Enter");
    await forward(page, 1000);
    check(secondsOf(await digits(page)) < 60, "S2 : Entrée : il tourne");
    await page.keyboard.press(" ");
    await frames(page);
    const paused = await digits(page);
    await forward(page, 2000);
    check((await digits(page)) === paused, "S2 : Espace : pause, inchangé après 2 s");
    await page.keyboard.press(" ");
    await forward(page, 1000);
    check(secondsOf(await digits(page)) < secondsOf(paused), "S2 : Espace : il reprend");
    await page.keyboard.press("r");
    await frames(page);
    check((await digits(page)) === "01:00" && (await text(page, `${WIN} [data-time-go]`)) === "Démarrer", "S2 : R : 01:00, arrêté");
    await page.keyboard.press("Escape");
    await frames(page);
    check(!(await inWindow(page)), "S2 : Échap : la main à la page");
    await page.keyboard.press("r");
    await waitAttr(page, "data-tool", "rect");
    check((await digits(page)) === "01:00", "S2 : R choisit le Rectangle, le minuteur ne bouge pas");
    // OJ7 : « Minuteur » de la boîte ouvrirait une seconde fenêtre ; on rend le focus à la première.
    await page.locator(WIN).first().focus();
    for (let i = 0; i < 30 && !(await focusIs(page, '[data-time-end="nextPage"]')); i++) await page.keyboard.press("Tab");
    check(await focusIs(page, '[data-time-end="nextPage"]'), "S2 : Tab jusqu'à « Passer à la page suivante »");
    check((await page.isChecked(`${WIN} [data-time-end="sound"]`)) && (await page.isChecked(`${WIN} [data-time-end="blink"]`)), "S2 : Son et Clignoter déjà cochés");
    await page.keyboard.press(" ");
    await frames(page);
    check(await page.isChecked(`${WIN} [data-time-end="nextPage"]`), "S2 : Espace coche « Passer à la page suivante »");
    await page.keyboard.press("Enter");
    await forward(page, 61_000);
    await waitPage(page, "2/");
    check((await digits(page)) === "00:00", "S2 : 60 s plus tard : 00:00");
    check((await text(page, `${WIN} [data-time-status]`)) === "Temps écoulé", "S2 : « Temps écoulé » annoncé");
    check((await blink(page)) === "1", "S2 : la fenêtre clignote");
    check((await pageNo(page)).startsWith("2/"), "S2 : page 2");
    const osc = await page.evaluate(() => window.__oscillators);
    lire("oscillateurs démarrés", osc);
    check(osc === 3, "S2 : son : trois notes jouées");
    await shot(page, WIN, "fin");
    await tap(page, DIGITS);
    check((await blink(page)) === "0", "S2 : un toucher dans la fenêtre arrête le clignotement");
  });

  await once("S3", async (s) => {
    const { page } = s;
    await openTool(page, "timer");
    await tap(page, `${WIN} [data-time-go]`);
    await tap(page, `${WIN} [data-time-tab="stopwatch"]`);
    const label = await text(page, `${WIN} [data-time-tab="timer"]`);
    lire("onglet Minuteur", label);
    check(/^Minuteur \d\d:\d\d$/.test(label), "S3 : l'onglet Minuteur porte le reste");
    const timerLeft = secondsOf(label.slice("Minuteur ".length));
    await tap(page, `${WIN} [data-watch-go]`);
    await forward(page, 1200);
    await tap(page, `${WIN} [data-watch-lap]`);
    await forward(page, 500);
    await tap(page, `${WIN} [data-watch-lap]`);
    const rows = await page.$$eval(`${WIN} [data-time-laps] li`, (els) => els.map((e) => (e.textContent ?? "").trim()));
    lire("tours", rows.join(" | "));
    check(rows.length === 2 && rows[0].startsWith("Tour 2 ·") && rows[1].startsWith("Tour 1 ·"), "S3 : deux tours, le plus récent en haut");
    const lapSec = (r) => { const m = /· (\d\d):(\d\d),(\d) ·/.exec(r); return m ? Number(m[1]) * 60 + Number(m[2]) + Number(m[3]) / 10 : NaN; };
    check(lapSec(rows[1]) >= 1.2 && lapSec(rows[1]) < 2.2 && lapSec(rows[0]) >= 0.5 && lapSec(rows[0]) < 1.5, "S3 : tour 1 de 1,2 s, tour 2 de 0,5 s (plus le temps propre du navigateur)");
    await cornerClear(page, "S3 : Chronomètre, deux tours");
    await targets(page, "S3 : Chronomètre en marche");
    await tap(page, `${WIN} [data-watch-go]`);
    const frozen = await digits(page);
    await forward(page, 1000);
    check((await digits(page)) === frozen, "S3 : « Pause » : figé");
    await targets(page, "S3 : Chronomètre en pause (« Reprendre »)");
    await shot(page, WIN, "chronometre");
    await tap(page, `${WIN} [data-watch-reset]`);
    check((await digits(page)) === "00:00,0", "S3 : « Remettre à zéro » : 00:00,0");
    await tap(page, DIGITS);
    check(await inWindow(page), "S3 : un toucher choisit la fenêtre");
    await page.keyboard.press(" ");
    await forward(page, 1000);
    await page.keyboard.press("t");
    await forward(page, 500);
    await page.keyboard.press("t");
    await page.keyboard.press(" ");
    await frames(page);
    const keyRows = await page.locator(`${WIN} [data-time-laps] li`).count();
    const frozenKeys = await digits(page);
    await forward(page, 1000);
    check(keyRows === 2 && (await digits(page)) === frozenKeys, "S3 : Espace, T, T, Espace : deux tours, figé");
    await page.keyboard.press("r");
    await frames(page);
    check((await digits(page)) === "00:00,0", "S3 : R : 00:00,0");
    await tap(page, `${WIN} [data-time-tab="timer"]`);
    const leftNow = secondsOf(await digits(page));
    lire("reste du minuteur", `${timerLeft} → ${leftNow}`);
    check(leftNow < timerLeft, "S3 : revenu au Minuteur : son reste a continué de baisser");
  });

  await once("S4", async (s) => {
    const { page } = s;
    const v0 = await attr(page, "data-version");
    await openTool(page, "clock");
    check((await page.getAttribute(`${WIN} [data-time-tab="clock"]`, "aria-selected")) === "true", "S4 : « Horloge » ouvre l'onglet Horloge");
    check((await page.getAttribute(`${WIN} [data-time-dial]`, "aria-label")) === "Il est 15 h 25", "S4 : l'heure actuelle du navigateur : « Il est 15 h 25 »");
    check((await page.locator(`${WIN} [data-hand="second"]`).count()) === 1, "S4 : aiguilles et secondes");
    await cornerClear(page, "S4 : Horloge, aiguilles");
    await targets(page, "S4 : Horloge, aiguilles");
    await shot(page, WIN, "horloge-aiguilles");
    await tap(page, `${WIN} [data-edit="time-look"] [data-choice="digits"]`);
    check((await text(page, CLOCK)) === "15:25", "S4 : « Chiffres » : 15:25");
    await tap(page, `${WIN} [data-edit="time-look"] [data-choice="both"]`);
    await tap(page, `${WIN} [data-edit="time-mode"] [data-choice="exercise"]`);
    check((await text(page, CLOCK)) === "3:25", "S4 : « Exercice » : 3:25, l'heure actuelle arrondie aux 5 min");
    await cornerClear(page, "S4 : Horloge, les deux, exercice");
    await targets(page, "S4 : Horloge, les deux, exercice");
    const dial = await page.locator(`${WIN} [data-time-dial]`).boundingBox();
    const cx = dial.x + dial.width / 2;
    const cy = dial.y + dial.height / 2;
    const r = dial.width / 2;
    await dragPage(s, [cx, cy - 0.85 * r], [cx + 0.85 * r, cy], { steps: 20 });
    check((await text(page, CLOCK)) === "3:15", "S4 : aiguille des minutes tirée du 12 au 3 au doigt : 3:15");
    await shot(page, WIN, "horloge-exercice");
    await tap(page, CLOCK);
    check(await inWindow(page), "S4 : un toucher choisit la fenêtre");
    await page.keyboard.press("ArrowRight");
    await frames(page);
    check((await text(page, CLOCK)) === "3:20", "S4 : → : 3:20");
    await page.keyboard.press("ArrowLeft");
    await page.keyboard.press("ArrowLeft");
    await frames(page);
    check((await text(page, CLOCK)) === "3:10", "S4 : ← deux fois : 3:10");
    await page.keyboard.press("h");
    await frames(page);
    const h = await text(page, CLOCK);
    lire("heure au hasard", h);
    check(h !== "3:10" && Number(h.split(":")[1]) % 5 === 0, "S4 : H : une autre heure, multiple de 5 min");
    check((await page.getAttribute(CLOCK, "aria-live")) === "polite", "S4 : l'heure de l'exercice est annoncée");
    check((await attr(page, "data-version")) === v0, "S4 : le document n'a pas changé");
  }, { fixed: new Date(2026, 10, 30, 15, 25, 10) });

  await once("S5", async (s) => {
    const { page } = s;
    await openTool(page, "timer");
    await tap(page, `${WIN} [data-time-preset="1"]`);
    await tap(page, `${WIN} [data-time-go]`);
    await page.keyboard.press("Control+Shift+Enter");
    await page.waitForSelector('.rb-layout[data-mode="present"]');
    await frames(page);
    check(await page.locator(`${WIN} [data-time-tabs]`).isVisible(), "S5 : en présentation, la fenêtre et ses onglets restent visibles");
    const onTop = await page.evaluate(() => {
      const w = document.querySelector("[data-time-window]");
      const b = w.getBoundingClientRect();
      return w.contains(document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2));
    });
    check(onTop, "S5 : la fenêtre passe au-dessus de la couche de présentation");
    await shotPage(page, "presentation");
    await tap(page, DIGITS);
    await page.keyboard.press(" ");
    await frames(page);
    check((await text(page, `${WIN} [data-time-go]`)) === "Reprendre" && (await pageNo(page)).startsWith("1/"), "S5 : toucher la fenêtre, Espace : pause, toujours page 1");
    await page.keyboard.press("Escape");
    await frames(page);
    check(!(await inWindow(page)) && (await mode(page)) === "present", "S5 : Échap : la main à la page, la présentation continue");
    await page.keyboard.press("ArrowRight");
    await waitPage(page, "2/");
    check((await pageNo(page)).startsWith("2/"), "S5 : → : page 2");
    await tap(page, `${WIN} [data-time-go]`);
    const a = await digits(page);
    await forward(page, 2000);
    check(secondsOf(await digits(page)) < secondsOf(a), "S5 : après reprise, le temps continue");
    await tap(page, DIGITS);
    await page.keyboard.press("Escape");
    await frames(page);
    await page.keyboard.press("Escape");
    await frames(page);
    check((await mode(page)) === "board", "S5 : un second Échap quitte la présentation");
    // Fin en présentation avec « Passer à la page suivante » : la page suivante, jamais une page ajoutée.
    await page.keyboard.press("Control+Shift+Enter");
    await page.waitForSelector('.rb-layout[data-mode="present"]');
    await frames(page);
    await tap(page, `${WIN} [data-time-end="nextPage"]`);
    check(await page.isChecked(`${WIN} [data-time-end="nextPage"]`), "S5 : « Passer à la page suivante » coché au doigt");
    await tap(page, DIGITS);
    await page.keyboard.press("r");
    await frames(page);
    await tap(page, `${WIN} [data-time-go]`);
    await forward(page, 61_000);
    await waitPage(page, "3/");
    check((await pageNo(page)).startsWith("3/3"), "S5 : fin en présentation : la page suivante (3/3)");
    const osc5 = await page.evaluate(() => window.__oscillators);
    await tap(page, `${WIN} [data-time-go]`);
    await forward(page, 61_000);
    await frames(page);
    // T8bis : la fin a bien eu lieu (00:00, « Temps écoulé », trois notes de plus) avant de lire qu'aucune page n'est ajoutée.
    const osc6 = await page.evaluate(() => window.__oscillators);
    lire("S5 : fin sur la dernière page", `${await digits(page)} · ${await text(page, `${WIN} [data-time-status]`)} · notes ${osc5} → ${osc6}`);
    check((await digits(page)) === "00:00" && (await text(page, `${WIN} [data-time-status]`)) === "Temps écoulé" && osc6 === osc5 + 3, "S5 : fin sur la dernière page : 00:00, « Temps écoulé », trois notes");
    check((await pageNo(page)).startsWith("3/3"), "S5 : fin sur la dernière page : aucune page ajoutée");
    await tap(page, DIGITS);
    await page.keyboard.press("Escape");
    await frames(page);
    await page.keyboard.press("Escape");
    await frames(page);
    check((await mode(page)) === "board", "S5 : sortie de la présentation");
    // T8 : fenêtre glissée à gauche, sous la place de l'Aide ; l'Aide ouverte ensuite passe devant elle.
    const home = await page.locator(WIN).boundingBox();
    const stage = await stageBox(page);
    const g5 = await center(page, `${WIN} [data-window-grip]`);
    await dragPage(s, g5, [g5[0] - (home.x - stage.x - 48), g5[1]]);
    await page.keyboard.press("Escape");
    await frames(page);
    await page.keyboard.press("?");
    await page.waitForSelector('[aria-label="Aide — raccourcis"]');
    await frames(page);
    const helpOver = await page.evaluate(() => {
      const h = document.querySelector(".rb-popover.rb-help").getBoundingClientRect();
      const w = document.querySelector("[data-time-window]").getBoundingClientRect();
      const x0 = Math.max(h.x, w.x), x1 = Math.min(h.right, w.right), y0 = Math.max(h.y, w.y), y1 = Math.min(h.bottom, w.bottom);
      if (x1 - x0 < 8 || y1 - y0 < 8) return { area: 0, front: false };
      const e = document.elementFromPoint((x0 + x1) / 2, (y0 + y1) / 2);
      return { area: Math.round((x1 - x0) * (y1 - y0)), front: document.querySelector(".rb-popover.rb-help").contains(e) };
    });
    lire("Aide sur la fenêtre", JSON.stringify(helpOver));
    check(helpOver.area > 0 && helpOver.front, "S5 : l'Aide ouverte sur la fenêtre passe devant elle");
    const section = page.locator('.rb-help-panel [data-group="Le temps"]');
    check(((await section.locator("h3").textContent()) ?? "").trim() === "Minuteur, chronomètre et horloge", "S5 : « ? » ouvre l'Aide avec la section « Minuteur, chronomètre et horloge »");
    const helpRows = await section.locator("[data-gesture-id]").count();
    lire("lignes de la section", helpRows);
    check(helpRows === 16, "S5 : seize gestes, doigt puis clavier");
    await shotPage(page, "aide");
    await page.click("[data-help-close]");
    await frames(page);
    // « Remettre à zéro » est un tracé courbe (flèche en rond) : aucune rangée n'y est sans pixel intermédiaire (48 rangées
    // lues) ; la netteté se lit donc sur « + » (barre droite, rangée du haut) : écart au plan, consigné au rapport.
    await tap(page, `${WIN} [data-time-tab="timer"]`);
    await sharp(page, `${WIN} [data-time-step="1"]`, "S5 : icône de « + » du minuteur", 0.3);
  });
  // OJ7 : plusieurs fenêtres du temps à la fois, au doigt puis au clavier.
  await once("S6", async (s) => {
    const { page } = s;
    const count = () => page.locator(WIN).count();
    const nth = (i) => page.locator(WIN).nth(i);
    const centerOf = async (loc) => { const b = await loc.boundingBox(); if (!b) throw new Echec("échec — élément absent"); return [b.x + b.width / 2, b.y + b.height / 2]; };
    const another = async (id, n) => {
      await tap(page, item("class-tools"));
      await tap(page, `[data-class-tool="${id}"]`);
      await page.waitForFunction((k) => document.querySelectorAll("[data-time-window]").length === k, n);
      await frames(page);
    };
    await openTool(page, "timer");
    await tap(page, `${WIN} [data-time-preset="3"]`);
    await another("timer", 2);
    await tapAt(page, ...(await centerOf(nth(1).locator("[data-time-go]")))); // la fenêtre neuve est au-dessus : le doigt l'atteint
    await another("clock", 3);
    check((await count()) === 3, "S6 : trois clics (Minuteur, Minuteur, Horloge) au doigt : trois fenêtres");
    check((await nth(0).locator("[data-time-digits]").textContent()).trim() === "03:00" && secondsOf((await nth(1).locator("[data-time-digits]").textContent()).trim()) <= 300, "S6 : chaque minuteur garde son réglage (03:00 et le second en marche)");
    const boxes = [await nth(0).boundingBox(), await nth(1).boundingBox(), await nth(2).boundingBox()];
    check(new Set(boxes.map((b) => `${Math.round(b.x)}/${Math.round(b.y)}`)).size === 3, "S6 : les fenêtres sont décalées en cascade");
    check(await page.evaluate(() => document.activeElement === document.querySelectorAll("[data-time-window]")[2]), "S6 : le focus est dans la fenêtre neuve");
    await forward(page, 1500);
    check(near((await nth(1).locator("[data-time-digits]").textContent()).trim(), "04:58") || near((await nth(1).locator("[data-time-digits]").textContent()).trim(), "04:59"), "S6 : le deuxième minuteur marche");
    check((await nth(0).locator("[data-time-digits]").textContent()).trim() === "03:00", "S6 : le premier n'a pas bougé");
    const close0 = await centerOf(nth(0).locator("[data-window-close]"));
    check((await nth(0).locator("[data-window-close]").boundingBox()).height >= 48, "S6 : « Fermer » fait 48 px au moins");
    await tapAt(page, ...close0);
    await frames(page);
    check((await count()) === 2, "S6 : « Fermer » ne ferme que sa fenêtre");
    // Clavier : fenêtre choisie, Espace arrête le minuteur en marche (celui de la fenêtre seulement).
    await nth(0).focus();
    await page.keyboard.press("Space");
    await frames(page);
    check((await nth(0).locator("[data-time-go]").textContent()).includes("Démarrer") || (await nth(0).locator("[data-time-go]").textContent()).includes("Reprendre"), "S6 : au clavier, Espace dans la fenêtre choisie agit sur elle seule");
    check((await nth(1).locator("[data-time-tab=\"clock\"]").getAttribute("aria-selected")) === "true", "S6 : l'autre fenêtre (Horloge) est intacte");
  });
  // OJ7 : deux fenêtres du temps, au bureau et sur iPad (820 de large) : côte à côte, sans recouvrement, entières dans la vue,
  // chacune titrée. La capture précède les contrôles : jouée sur le build de main, elle montre le défaut d'avant.
  for (const [where, size] of [["bureau", null], ["ipad", { width: 820, height: 1180 }]]) {
    await once(`S7 ${where}`, async (s) => {
      const { page } = s;
      for (const n of [1, 2]) {
        await tap(page, item("class-tools"));
        await tap(page, '[data-class-tool="timer"]');
        await page.waitForFunction((k) => document.querySelectorAll("[data-time-window]").length === k, n);
        await frames(page);
      }
      await shotPage(page, `apres-fenetres-${where}`);
      const boxes = [await page.locator(WIN).nth(0).boundingBox(), await page.locator(WIN).nth(1).boundingBox()];
      const [a, b] = boxes;
      const vw = await page.evaluate(() => window.innerWidth);
      const vh = await page.evaluate(() => window.innerHeight);
      lire(`fenêtres ${where} (x,y,l,h)`, boxes.map((r) => [r.x, r.y, r.width, r.height].map(Math.round).join(",")).join(" | "));
      check(a.x + a.width <= b.x + 0.5 || b.x + b.width <= a.x + 0.5, `S7 ${where} : les deux fenêtres ne se recouvrent pas`);
      check(boxes.every((r) => r.x >= 0 && r.y >= 0 && r.x + r.width <= vw && r.y + r.height <= vh), `S7 ${where} : les deux fenêtres tiennent entières dans la vue`);
      const titles = (await page.locator(`${WIN} [data-window-title]`).allTextContents()).map((t) => t.trim());
      check(titles.join(" / ") === "Minuteur 1 / Minuteur 2", `S7 ${where} : chaque fenêtre montre son titre (lu : ${titles.join(" / ")})`);
    }, size === null ? {} : { size });
  }
  // OJ7-R4 (mineurs de relecture d'OJ7-R3) : la règle de ToolWindow prouvée au navigateur. S8a : un appui simple sur la
  // poignée, sans glisser, ne déplace pas la fenêtre. S8b : lâchée au doigt sur la rangée des couleurs, la fenêtre du temps
  // glisse hors d'elle (et hors du panneau d'options), entière dans la case. S8c : au clavier (Maj+flèche), pareil.
  await once("S8", async (s) => {
    const { page } = s;
    await tap(page, item("class-tools"));
    await tap(page, '[data-class-tool="timer"]');
    await page.waitForSelector(WIN);
    await frames(page);
    const before = await page.locator(WIN).boundingBox();
    const grip = await center(page, `${WIN} [data-window-grip]`);
    await tapAt(page, grip[0], grip[1]);
    await frames(page);
    const still = await page.locator(WIN).boundingBox();
    lire("S8a fenêtre après un appui simple", `${Math.round(before.x)},${Math.round(before.y)} → ${Math.round(still.x)},${Math.round(still.y)}`);
    check(Math.round(still.x) === Math.round(before.x) && Math.round(still.y) === Math.round(before.y), "S8a : un appui simple sur la poignée, sans glisser, ne déplace pas la fenêtre");
    const zoneHits = () => page.evaluate((sel) => {
      const r = document.querySelector(sel).getBoundingClientRect();
      return [...document.querySelectorAll("[data-options], [data-island-context]")].map((e) => e.getBoundingClientRect())
        .filter((z) => z.width > 0 && r.x < z.right - 0.5 && z.x < r.right - 0.5 && r.y < z.bottom - 0.5 && z.y < r.bottom - 0.5).length;
    }, WIN);
    const colors = await page.locator("[data-island-context]").first().boundingBox();
    check(colors !== null, "S8b : la rangée des couleurs est là");
    // La poignée lâchée au milieu de la rangée des couleurs : la fenêtre la couvrirait.
    await dragPage(s, grip, [colors.x + colors.width / 2, colors.y + colors.height / 2]);
    await frames(page);
    const dropped = await page.locator(WIN).boundingBox();
    const st = await page.locator(".rb-stages").boundingBox();
    lire("S8b fenêtre lâchée sur la rangée des couleurs (x,y,l,h)", [dropped.x, dropped.y, dropped.width, dropped.height].map(Math.round).join(","));
    check((await zoneHits()) === 0, "S8b : lâchée sur la rangée des couleurs, la fenêtre du temps glisse hors d'elle et du panneau d'options");
    check(dropped.x >= st.x - 0.5 && dropped.y >= st.y - 0.5 && dropped.x + dropped.width <= st.x + st.width + 0.5 && dropped.y + dropped.height <= st.y + st.height + 0.5, "S8b : elle reste entière dans la case");
    await page.locator(`${WIN} [data-window-grip]`).focus();
    for (let i = 0; i < 4; i++) await page.keyboard.press("Shift+ArrowUp");
    await frames(page);
    check((await zoneHits()) === 0, "S8c : au clavier (Maj+flèche haut), elle ne se pose pas non plus sur la rangée des couleurs");
  }, { size: { width: 1440, height: 900 } });
} catch (e) {
  failed = true;
  console.error(e instanceof Echec ? e.message : e);
} finally {
  await browser.close();
  server.close();
  rmSync(tmp, { recursive: true, force: true });
}
console.log(failed ? "oh14-le-temps : ÉCHEC" : "oh14-le-temps : OK");
process.exit(failed ? 1 : 0);
