#!/usr/bin/env node
// OT87 : chronomètre de coach, séance par intervalles, cadran et sablier (docs/plans/ot87-temps-relief-cadrage.md, S1 à S5).
// Au doigt (CDP), horloge du navigateur installée. `--ancien <build>` : un RoomBoard plus ancien ouvre le fichier enregistré.
// Code de sortie : 0 réussi, 1 échec, 2 outil absent.
// Usage : node scripts/essais/ot87-coach-navigateur.mjs [--dist <build>] [--ancien <build de la 0.1.4>] [--police "DejaVu Sans"]
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Echec, frames, item, loadPlaywright, serve, stageBox } from "./commun.mjs";
import { newPage, saved, tapAt, touchDrag } from "./gestes.mjs";

const argv = process.argv.slice(2);
const flag = (name) => { const i = argv.indexOf(name); return i < 0 ? undefined : argv[i + 1]; };
const dist = flag("--dist");
const old = flag("--ancien");
const font = flag("--police");
const pw = await loadPlaywright();
if (!pw) { console.error("Playwright absent (cache npx)"); process.exit(2); }
const tmp = mkdtempSync(join(tmpdir(), "ot87-"));
const server = await serve(dist ? { dist } : {});
const browser = await pw.chromium.launch({ args: ["--no-sandbox"] });
const url = (s) => `http://127.0.0.1:${s.address().port}`;
let failed = false;

const W = "[data-time-window]";
const check = (ok, label) => { console.log(`${ok ? "OK   " : "ÉCHEC"} ${label}`); if (!ok) throw new Echec(label); };
const text = async (page, sel) => ((await page.textContent(`${W} ${sel}`)) ?? "").trim();
const tap = async (page, sel) => {
  const loc = page.locator(sel).first();
  await loc.scrollIntoViewIfNeeded();
  const b = await loc.boundingBox();
  await tapAt(page, b.x + b.width / 2, b.y + b.height / 2);
};
const touch = (page, sel) => tap(page, `${W} ${sel}`);
const forward = async (page, ms) => { await page.clock.fastForward(ms); await frames(page); };
const centis = (t) => { const [m, s] = t.split(":"); return Number(m) * 6000 + Math.round(Number(s.replace(",", ".")) * 100); };
/** Notes jouées depuis la dernière lecture. */
const notes = (page) => page.evaluate(() => window.__notes.splice(0));
const three = (requests) => requests.filter((u) => /three|dice-3d|dice-three/.test(u));

async function scenario(name, run, { size = { width: 1280, height: 900 }, motion = "no-preference", from = server } = {}) {
  const s = await newPage(browser, url(from), { size });
  const requests = [];
  s.page.on("request", (r) => requests.push(r.url()));
  try {
    await s.page.emulateMedia({ reducedMotion: motion });
    await s.page.addInitScript(() => {
      window.__notes = [];
      const set = AudioParam.prototype.setValueAtTime;
      AudioParam.prototype.setValueAtTime = function (v, t) { if (v > 20) window.__notes.push(Math.round(v)); return set.call(this, v, t); };
    });
    // Police de la page remplacée : une police large (celle de la CI) doit tenir aussi.
    if (font !== undefined) await s.page.addInitScript((f) => document.addEventListener("DOMContentLoaded", () => { const st = document.createElement("style"); st.textContent = `* { font-family: "${f}" !important; }`; document.head.append(st); }), font);
    await s.page.clock.install();
    await s.page.reload();
    await s.page.waitForSelector('#stage[data-ready="1"]', { timeout: 30000 });
    await frames(s.page);
    await run(s, requests);
    check(s.errors.length === 0, `${name} : aucune erreur dans la page${s.errors.length ? ` (${s.errors.join(" | ")})` : ""}`);
  } finally {
    await s.ctx.close();
  }
}
const open = async (page, id) => {
  await tap(page, item("class-tools"));
  await tap(page, `[data-class-tool="${id}"]`);
  await page.waitForSelector(W);
  await frames(page);
};
/** Rien de l'écran du boîtier ne sort de son cadre, et chaque cible fait 44 px au moins, sans texte coupé. */
const tidy = async (page, label) => {
  const bad = await page.$eval(W, (w) => {
    const out = [];
    for (const screen of w.querySelectorAll(".rb-screen")) {
      const s = screen.getBoundingClientRect();
      for (const e of screen.querySelectorAll("p, span, svg")) {
        const b = e.getBoundingClientRect();
        // Un <span> porte la boîte de sa police, plus haute que sa ligne : sa hauteur se lit sur son paragraphe.
        const tall = e.tagName !== "SPAN" && (b.top < s.top - 1 || b.bottom > s.bottom + 1);
        if (b.width > 0 && (tall || b.left < s.left - 1 || b.right > s.right + 1)) out.push(`écran : ${e.textContent || e.tagName}`);
      }
    }
    for (const e of w.querySelectorAll(".rb-laps, .rb-coach-pane")) if (e.scrollWidth > e.clientWidth) out.push(`déborde en largeur : ${e.className}`);
    for (const e of w.querySelectorAll("button, label")) {
      const b = e.getBoundingClientRect();
      if (b.width > 0 && (b.width < 44 || b.height < 44 || e.scrollWidth > e.clientWidth)) out.push(`cible : ${e.textContent} ${Math.round(b.width)}x${Math.round(b.height)}`);
    }
    return out;
  });
  check(bad.length === 0, `${label} : rien ne sort de l'écran du boîtier, cibles de 44 px au moins${bad.length ? ` (${bad.join(" ; ")})` : ""}`);
};

try {
  let file;
  await scenario("S1", async ({ page, cdp }, requests) => {
    await tap(page, item("class-tools"));
    for (const word of ["coach", "sport", "chronomètre", "intervalles", "effort", "repos"]) {
      await page.fill("[data-class-search], [data-class-tools] input", word);
      await frames(page);
      check(await page.locator('[data-class-tool="stopwatch"]').isVisible(), `S1 : la recherche « ${word} » montre le Chronomètre`);
    }
    await tap(page, '[data-class-tool="stopwatch"]');
    await page.waitForSelector(W);
    await tidy(page, "S1 : à zéro");
    // Le bouton s'enfonce sous le doigt, la cible ne bouge pas.
    const go = await page.locator(`${W} [data-watch-go]`).boundingBox();
    const cap = () => page.locator(`${W} [data-watch-go] .rb-coach-cap`).boundingBox();
    const up = await cap();
    await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x: go.x + go.width / 2, y: go.y + 4 }] });
    // Lu d'ici : l'horloge installée arrête les attentes de la page.
    let down = up.y;
    for (let i = 0; i < 40 && down < up.y + 7; i++) { await new Promise((r) => setTimeout(r, 50)); down = (await cap()).y; }
    check(down >= up.y + 7, `S1 : touché, le bouton du haut s'enfonce (${Math.round(down - up.y)} px)`);
    check((await page.locator(`${W} [data-watch-go]`).boundingBox()).y === go.y, "S1 : sa cible ne bouge pas");
    await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    await frames(page);
    check((await text(page, "[data-watch-go]")) === "Pause", "S1 : touché tout en haut, il démarre");
    const side0 = await page.locator(`${W} [data-watch-side]`).boundingBox();
    for (const ms of [31000, 29000, 33000]) { await forward(page, ms); await touch(page, "[data-watch-side]"); }
    const side1 = await page.locator(`${W} [data-watch-side]`).boundingBox();
    check(side0.x === side1.x && side0.y === side1.y, "S1 : « Tour » ne bouge pas quand la liste se remplit");
    const rows = await page.$$eval(`${W} [data-lap]`, (els) => els.map((e) => [...e.children].map((c) => c.textContent.trim())));
    console.log(`lu : ${rows.map((r) => r.join(" · ")).join(" | ")}`);
    check(rows.length === 3 && rows[0][3].endsWith("Le plus lent") && rows[1][3].endsWith("Le plus rapide") && rows[2][3] === "", "S1 : trois tours, le plus rapide et le plus lent signalés en toutes lettres");
    check(centis(rows[0][1]) + centis(rows[1][1]) + centis(rows[2][1]) - centis(rows[0][2]) <= 0 && centis(rows[0][2]) - centis(rows[0][1]) - centis(rows[1][1]) - centis(rows[2][1]) <= 2, "S1 : les tours font le total, au centième d'arrondi près");
    await touch(page, "[data-watch-go]");
    const frozen = await text(page, "[data-time-digits]");
    await forward(page, 5000);
    check(/^\d\d:\d\d,\d\d$/.test(frozen) && (await text(page, "[data-time-digits]")) === frozen, "S1 : arrêté, le temps est figé au centième");
    await tidy(page, "S1 : trois tours");
    file = (await saved(page, tmp, "tours.roomboard")).file;
    await touch(page, "[data-watch-side]");
    check((await text(page, "[data-time-digits]")) === "00:00,00", "S1 : à l'arrêt, le bouton de côté remet à zéro");
    check(three(requests).length === 0, "S1 : rien de la 3D n'est chargé");
  });

  await scenario("S2", async ({ page }) => {
    await open(page, "stopwatch");
    await touch(page, '[data-choice="intervals"]');
    await touch(page, '[data-interval-model="20-10"]');
    await tidy(page, "S2 : réglages");
    check((await text(page, "[data-interval-total]")) === "4:00", "S2 : durée totale montrée avant de partir");
    await touch(page, "[data-watch-go]");
    await notes(page);
    const heard = {};
    const seen = [];
    for (let i = 0; i < 82; i++) {
      await forward(page, 500);
      const now = await text(page, "[data-phase-name]");
      const n = await notes(page);
      if (seen.at(-1) !== now) { seen.push(now); heard[now] = n.join(","); }
    }
    console.log(`lu : ${seen.join(" → ")} ; ${JSON.stringify(heard)}`);
    check(seen.join() === "Prépare-toi,Effort,Repos,Effort", "S2 : les phases dans l'ordre, en toutes lettres");
    check(heard.Effort.length > 0 && heard.Repos.length > 0 && heard.Effort !== heard.Repos, "S2 : l'effort et le repos ne sonnent pas pareil");
    check((await text(page, "[data-phase-rep]")) === "Répétition 2 sur 8" && (await text(page, "[data-phase-next]")) === "Ensuite : Repos, 10 s", "S2 : répétition et phase suivante écrites");
    await tidy(page, "S2 : effort");
    await touch(page, "[data-watch-side]");
    check((await text(page, "[data-phase-name]")) === "Repos", "S2 : « Phase suivante »");
    await touch(page, "[data-watch-go]");
    const left = await text(page, "[data-time-digits]");
    await forward(page, 8000);
    check((await text(page, "[data-time-digits]")) === left, "S2 : « Pause »");
    await touch(page, "[data-watch-go]");
    // S3 : la page dort 40 s (aucun minuteur joué entre-temps), puis se réveille.
    await notes(page);
    await forward(page, 42_000);
    const late = await notes(page);
    console.log(`lu : après 42 s, ${await text(page, "[data-phase-name]")} ${await text(page, "[data-time-digits]")}, notes ${late.length}`);
    const at = Number(await text(page, "[data-time-digits]"));
    check((await text(page, "[data-phase-name]")) === "Effort" && (await text(page, "[data-phase-rep]")) === "Répétition 4 sur 8" && at >= 16 && at <= 18, "S3 : au réveil, la bonne phase et le bon reste (42 s plus loin)");
    check(late.length <= 2, "S3 : au réveil, un signal au plus (deux notes)");
    file = [file, (await saved(page, tmp, "seance.roomboard")).file];
    await forward(page, 300_000);
    check((await text(page, "[data-phase-name]")) === "Terminé", "S2 : « Terminé »");
    await tidy(page, "S2 : terminé");
    await touch(page, "[data-watch-side]");
    await touch(page, "[data-interval-sound]");
    await touch(page, "[data-watch-go]");
    await notes(page);
    for (let i = 0; i < 24; i++) await forward(page, 500);
    check((await notes(page)).length === 0, "S2 : son coupé, aucun signal");
  });

  const reopen = async (page, path) => {
    const chooser = page.waitForEvent("filechooser");
    await page.keyboard.press("Control+o");
    await (await chooser).setFiles(path);
    await page.waitForSelector(W);
    await frames(page);
  };
  await scenario("S4", async ({ page }) => {
    await reopen(page, file[0]);
    check((await page.locator(`${W} [data-lap]`).count()) === 3 && (await text(page, "[data-watch-go]")) === "Reprendre", "S4 : fichier rouvert : trois tours, à l'arrêt");
  });
  await scenario("S4b", async ({ page }) => {
    await reopen(page, file[1]);
    check((await text(page, "[data-watch-go]")) === "Reprendre" && (await page.locator(`${W} [data-phase-name]`).count()) === 1, "S4 : séance rouverte à sa place, à l'arrêt");
  });
  if (old !== undefined) {
    const before = await serve({ dist: old });
    try {
      for (const path of file) {
        await scenario("S4 ancien", async ({ page }) => {
          await reopen(page, path);
          console.log(`lu : ancien RoomBoard, ${await text(page, "[data-time-digits]")}, ${await page.locator(`${W} [data-time-laps] li`).count()} tours`);
          check(/^\d\d:\d\d,\d$/.test(await text(page, "[data-time-digits]")), "S4 : un RoomBoard plus ancien ouvre le fichier et montre son chronomètre");
        }, { from: before });
      }
    } finally {
      before.close();
    }
  }

  await scenario("S5", async ({ page }, requests) => {
    await open(page, "clock");
    const gaps = await page.$eval(`${W} [data-time-dial]`, (svg) => {
      const c = svg.getBoundingClientRect();
      const canvas = document.createElement("canvas").getContext("2d");
      const inner = Math.min(...[...svg.querySelectorAll(".rb-dial-tick-hour")].map((l) => Math.hypot(+l.getAttribute("x1"), +l.getAttribute("y1"))));
      return [...svg.querySelectorAll(".rb-time-dial-num")].map((t) => {
        const f = getComputedStyle(t);
        canvas.font = `${f.fontWeight} 100px ${f.fontFamily}`;
        const m = canvas.measureText(t.textContent.trim());
        const k = +t.getAttribute("font-size") / 100;
        const x0 = +t.getAttribute("x") - (m.width / 2) * k;
        const y0 = +t.getAttribute("y");
        const xs = [x0 - m.actualBoundingBoxLeft * k, x0 + m.actualBoundingBoxRight * k];
        const ys = [y0 - m.actualBoundingBoxAscent * k, y0 + m.actualBoundingBoxDescent * k];
        return { n: t.textContent.trim(), gap: Math.round((inner - Math.max(...xs.flatMap((x) => ys.map((y) => Math.hypot(x, y))))) * 10) / 10, c: c.width };
      });
    });
    console.log(`lu : écart chiffre-graduation (sur 100) ${gaps.map((g) => `${g.n}:${g.gap}`).join(" ")}`);
    check(gaps.length === 12 && gaps.every((g) => g.gap >= 1.5), "S5 : aucun chiffre ne touche une graduation, avec la police de cette machine");
    await tap(page, `${W} [data-time-tab="timer"]`);
    check((await page.locator(`${W} [data-hourglass]`).count()) === 0, "S5 : sablier éteint au départ");
    await touch(page, "[data-time-hourglass]");
    await touch(page, "[data-time-go]");
    await forward(page, 150_000);
    const sand = Number(await page.getAttribute(`${W} [data-hourglass]`, "data-hourglass"));
    console.log(`lu : sable ${sand} %, reste ${await text(page, "[data-time-digits]")}`);
    check(sand > 48 && sand <= 50, "S5 : à la moitié du temps, la moitié du sable ; les chiffres restent");
    await tidy(page, "S5 : minuteur avec sablier");
    const moving = await page.$eval(W, (w) => w.getAnimations({ subtree: true }).length + [...w.querySelectorAll(".rb-coach-cap")].filter((e) => getComputedStyle(e).transitionDuration !== "0s").length);
    check(moving === 0, "S5 : mouvement réduit demandé : aucune animation");
    check(three(requests).length === 0, "S5 : rien de la 3D n'est chargé");
  }, { motion: "reduce" });
  for (const size of [{ width: 1280, height: 800 }, { width: 1920, height: 1080 }]) {
    await scenario(`S1 ${size.width}`, async ({ page }) => {
      await open(page, "stopwatch");
      await touch(page, '[data-choice="intervals"]');
      await touch(page, '[data-interval-model="45-15"]');
      await tidy(page, `${size.width} × ${size.height} : réglages`);
      await touch(page, "[data-watch-go]");
      await forward(page, 60_000);
      await tidy(page, `${size.width} × ${size.height} : repos, deux séries`);
    }, { size });
  }
  await scenario("S1 petite", async (s) => {
    const { page } = s;
    await open(page, "stopwatch");
    const c = await page.locator(`${W} [data-window-corner]`).boundingBox();
    const b = await stageBox(page);
    const from = [c.x + c.width / 2 - b.x, c.y + c.height / 2 - b.y];
    await touchDrag(page, s.cdp, from, [from[0] - 300, from[1] - 300]);
    const size = await page.locator(W).boundingBox();
    check(size.width === 384 && size.height === 520, "S1 : la plus petite fenêtre, 384 × 520");
    await touch(page, "[data-watch-go]");
    for (const ms of [31000, 29000, 33000]) { await forward(page, ms); await touch(page, "[data-watch-side]"); }
    await tidy(page, "S1 : plus petite fenêtre, trois tours");
    await forward(page, 3_600_000);
    await tidy(page, "S1 : plus petite fenêtre, plus d'une heure");
    await touch(page, '[data-choice="intervals"]');
    check(await page.locator(`${W} [data-interval-sound]`).isVisible(), "S2 : la case du son est à l'écran");
    await tidy(page, "S2 : plus petite fenêtre, réglages");
    await touch(page, '[data-interval-model="45-15"]');
    await touch(page, "[data-watch-go]");
    await forward(page, 360_000);
    await tidy(page, "S2 : plus petite fenêtre, repos entre les séries");
  });
} catch (e) {
  failed = true;
  console.error(e instanceof Echec ? `ÉCHEC : ${e.message}` : e);
} finally {
  await browser.close();
  server.close();
  rmSync(tmp, { recursive: true, force: true });
}
console.log(failed ? "OT87 : ÉCHEC" : "OT87 : OK");
process.exit(failed ? 1 : 0);
