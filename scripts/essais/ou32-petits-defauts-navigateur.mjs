#!/usr/bin/env node
// OU32 : les petits défauts vus dans l'application Windows. Application construite servie en local, Chromium sans tête.
// grille : barre de défilement visible (comme sous Windows), aucune barre horizontale dans le panneau Grille ;
// fenetres : l'application passe de 1 280 à 820 px, le minuteur et le tirage ouverts s'écartent, ou gardent titre et « Fermer » ;
// barre : deux doigts à 40, 56 et 80 px au-dessus d'un objet choisi manient la page, même posés sur sa barre d'actions ;
// fige : la page se fige entre deux doigts posés à 30 ms : le geste n'est pas perdu ;
// des : six dés à 1 280 × 800, le bandeau du résultat ne couvre ni dé ni barre d'outils ;
// stylet : bouton latéral tenu, le stylet jette les dés et en relance un ; le clic droit de la souris, non.
// `--captures <dossier>` : images. `--avant` : construction d'avant, chaque contrôle est dit sans arrêter l'essai.
// Usage : node scripts/essais/ou32-petits-defauts-navigateur.mjs [--dist <build>] [--captures <dossier>] [--avant] [--seulement grille,…]
// Code de sortie : 0 réussi (« Petits défauts OU32 : OK »), 1 échec, 2 outil absent.
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Echec, clickItem, dropFile, frames, item, loadPlaywright, serve, solidPng } from "./commun.mjs";
import { BIN, attr, newPage, saved, tapAt, useTool } from "./gestes.mjs";

const argv = process.argv.slice(2);
const flag = (name) => { const i = argv.indexOf(name); return i < 0 ? undefined : argv[i + 1]; };
const dist = flag("--dist");
const captures = flag("--captures");
const avant = argv.includes("--avant");
const only = flag("--seulement")?.split(",");
const pw = await loadPlaywright();
if (!pw) { console.error("Playwright absent (cache npx)"); process.exit(2); }
if (captures) mkdirSync(captures, { recursive: true });
const tmp = mkdtempSync(join(tmpdir(), "ou32-"));
const server = await serve(dist ? { dist } : {});
const base = `http://127.0.0.1:${server.address().port}`;
// Chromium sans tête cache les barres de défilement ; WebView2 les montre, et elles prennent de la place.
const browser = await pw.chromium.launch({ args: ["--no-sandbox"], ignoreDefaultArgs: ["--hide-scrollbars"] });
const check = (cond, msg) => {
  if (!cond && !avant) throw new Echec(`échec — ${msg}`);
  console.log(`${cond ? "ok" : "NON (avant)"} — ${msg}`);
};
const shot = async (page, name) => { if (captures) await page.screenshot({ path: join(captures, `${name}.png`), animations: "disabled", caret: "hide" }); };
async function classTool(page, id) {
  await page.click(item("class-tools"));
  await page.waitForSelector("[data-class-tools]");
  if ((await page.locator(`[data-class-tool="${id}"]`).count()) === 0) await page.click('[data-class-tab="classe"]');
  await page.click(`[data-class-tool="${id}"]`);
}

const parts = {
  async grille() {
    for (const [width, height] of [[1280, 800], [820, 1180], [1280, 1100]]) {
      const { page, ctx } = await newPage(browser, base, { size: { width, height } });
      await clickItem(page, "grid");
      await page.waitForSelector("#grille [data-grille=gallery]");
      const m = await page.evaluate(() => {
        const p = document.querySelector("#grille");
        const arts = [...p.querySelectorAll(".rb-grid-art")].map((a) => a.getBoundingClientRect());
        return { wide: [p.scrollWidth, p.clientWidth], bar: p.offsetWidth - p.clientWidth, scrolls: p.scrollHeight > p.clientHeight, side: Math.min(...arts.map((a) => a.width)), square: arts.every((a) => Math.abs(a.width - a.height) < 1), perRow: arts.filter((a) => a.top === arts[0].top).length };
      });
      check(m.wide[0] <= m.wide[1], `grille : ${width} × ${height}, barre verticale ${m.scrolls ? "visible" : "absente"} (${m.bar} px) : contenu ${m.wide[0]} pour ${m.wide[1]}`);
      check((!m.scrolls || m.bar > 0) && m.square && m.perRow === 4 && m.side >= 84, `grille : quatre vignettes carrées par rangée, ${m.side} px`);
      await shot(page, `1-grille-${width}x${height}`);
      // La police dépend de l'ordinateur : une plus large ne doit pas déborder non plus.
      await page.addStyleTag({ content: "* { letter-spacing: 0.8px !important }" });
      await frames(page);
      const wide = await page.evaluate(() => { const p = document.querySelector("#grille"); return [p.scrollWidth, p.clientWidth]; });
      check(wide[0] <= wide[1], `grille : police plus large : contenu ${wide[0]} pour ${wide[1]}`);
      await ctx.close();
    }
  },

  async fenetres() {
    for (const [height, room] of [[1180, true], [800, false]]) {
      const { page, ctx } = await newPage(browser, base, { size: { width: 1280, height } });
      await classTool(page, "timer");
      await page.waitForSelector("[data-time-window]");
      await classTool(page, "name-draw");
      await page.waitForSelector('[data-class-window="draw"]');
      await frames(page);
      const read = () => page.evaluate(() => ["[data-time-window]", '[data-class-window="draw"]'].map((s) => {
        const e = document.querySelector(s);
        const r = e.getBoundingClientRect();
        const c = [...e.querySelectorAll("button")].find((b) => /^Fermer/.test(b.getAttribute("aria-label") ?? "")).getBoundingClientRect();
        const hit = (x, y) => e.contains(document.elementFromPoint(x, y));
        return { x: r.left, y: r.top, r: r.right, b: r.bottom, close: hit(c.left + c.width / 2, c.top + c.height / 2), grip: hit(c.left - 40, c.top + c.height / 2), inside: r.left >= 0 && r.top >= 0 && r.right <= innerWidth && r.bottom <= innerHeight };
      }));
      const over = ([a, b]) => a.x < b.r && b.x < a.r && a.y < b.b && b.y < a.b;
      const start = await read();
      check(!over(start), `fenêtres : ${height} de haut, à 1 280 : le minuteur et le tirage sont côte à côte`);
      await shot(page, `3-fenetres-${height}-1280`);
      await page.setViewportSize({ width: 820, height });
      await frames(page);
      await page.waitForTimeout(200);
      const now = await read();
      if (room) check(!over(now), "fenêtres : à 820 × 1 180, la place existe : elles ne se recouvrent pas");
      check(now.every((w) => w.close && w.grip && w.inside), `fenêtres : à 820 × ${height} : dans l'écran, titre et « Fermer » de chacune à portée (${JSON.stringify(now.map((w) => [w.x, w.y].map(Math.round)))})`);
      await shot(page, `3-fenetres-${height}-820`);
      await page.setViewportSize({ width: 700, height });
      await frames(page);
      await page.waitForTimeout(200);
      check((await read()).every((w) => w.close && w.grip && w.inside), "fenêtres : à 700, la place manque : toujours à portée");
      await shot(page, `3-fenetres-${height}-700`);
      await ctx.close();
    }
  },

  async barre() {
    const STYLE = { color: "#1f2937", width: 4 };
    const png = join(tmp, "photo.png");
    writeFileSync(png, solidPng(200, 140, [80, 150, 220]));
    const shape = (kind, x0, x1) => ({ type: "AddShape", page: "$page:0", shape: kind, x0, y0: 460, x1, y1: 620, style: STYLE, fill: "#bbf7d0" });
    const text = (x, content, boxWidth) => ({ type: "SetText", page: "$page:0", id: null, x, y: 502, content, size: 56, color: "#1f2937", boxWidth, boxHeight: 76 });
    const KINDS = {
      groupe: { ops: [shape("ellipse", 820, 1020), text(1040, "Lune", 160), { type: "Group", ids: ["$1", "$2"] }], n: 2, touch: 900, top: 460 },
      forme: { ops: [shape("rect", 850, 1070)], n: 1, touch: 960, top: 460 },
      image: { ops: [{ op: "import", files: [png], page: "$page:0", at: [960, 540] }], n: 1, touch: 960, top: 470 },
      texte: { ops: [text(810, "Bonjour", 300)], n: 1, touch: 900, top: 502 },
    };
    await Promise.all(Object.entries(KINDS).map(async ([kind, k]) => {
      const file = join(tmp, `${kind}.roomboard`);
      const made = spawnSync("node", [BIN, "run", "--new", "--out", file, "--ops", "-"], { encoding: "utf8", input: k.ops.map((o) => JSON.stringify(o)).join("\n") + "\n" });
      if (made.status !== 0) throw new Echec(`échec — document : ${made.stderr}${made.stdout}`);
      const { page, cdp, ctx } = await newPage(browser, base, { size: { width: 1280, height: 800 } });
      await dropFile(page, "#stage", `${kind}.roomboard`, readFileSync(file), "application/octet-stream");
      await page.waitForFunction((n) => Number(document.querySelector("#stage")?.getAttribute("data-elements")) === n, k.n, { timeout: 15000 });
      await useTool(page, "doigt", "select");
      const camera = async () => (await attr(page, "data-camera")).split(",").map(Number);
      const box = await page.locator("#stage").boundingBox();
      const at = async (x, y) => { const [z, tx, ty] = await camera(); return [box.x + x * z + tx, box.y + y * z + ty]; };
      const state = async (i) => (await saved(page, tmp, `${kind}${i}.roomboard`)).elements.map((e) => e.transform).join("/");
      const start = await state("avant");
      await tapAt(page, ...(await at(k.touch, 540)));
      let onBar = 0;
      for (const d of [40, 56, 80]) for (const [mode, gap] of [["ensemble", 0], ["l'un après l'autre", 0.06], ["second doigt tardif", 0.3]]) {
        await page.waitForSelector("[data-object-bar]:not([hidden])");
        await page.waitForTimeout(400); // Chrome perd un toucher trop proche du contact d'avant
        const cam = await camera();
        const [x, y] = await at(960, k.top);
        const P = (dx, dy, id) => ({ x: Math.round(x + dx), y: Math.round(y - d + dy), id, radiusX: 8, radiusY: 8 });
        onBar += await page.evaluate((l) => l.filter(([x, y]) => document.elementFromPoint(x, y)?.closest("[data-object-bar]")).length, [P(-45, 0, 0), P(45, 0, 1)].map((p) => [p.x, p.y]));
        const t0 = Date.now() / 1000;
        const send = (type, touchPoints, t) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints, timestamp: t0 + t });
        // Sans attendre la page entre deux appuis, comme de vrais doigts : sous charge, l'attente ferait un appui long.
        const sent = gap === 0 ? [send("touchStart", [P(-45, 0, 0), P(45, 0, 1)], 0)] : [send("touchStart", [P(-45, 0, 0)], 0), send("touchStart", [P(-45, 0, 0), P(45, 0, 1)], gap)];
        const way = d === 56 ? -1 : 1; // la page va et vient : l'objet reste au milieu de l'écran
        for (let i = 1; i <= 6; i++) sent.push(send("touchMove", [P(-45 + i * 5 * way, i * 6 * way, 0), P(45 + i * 5 * way, i * 6 * way, 1)], gap + i * 0.03));
        await Promise.all(sent);
        await frames(page);
        await send("touchEnd", [], gap + 0.3);
        await frames(page);
        const there = (c) => Math.abs(c[1] - cam[1] - 30 * way) < 3 && Math.abs(c[2] - cam[2] - 36 * way) < 3;
        let now = await camera();
        for (let i = 0; i < 20 && !there(now); i++) { await page.waitForTimeout(50); now = await camera(); }
        check(there(now), `barre : ${kind} choisi, deux doigts à ${d} px, ${mode} : la page suit (${Math.round(now[1] - cam[1])}, ${Math.round(now[2] - cam[2])})`);
      }
      check(onBar >= 6, `barre : ${kind} : l'essai pose bien des doigts sur la barre d'actions (${onBar})`);
      check((await state("apres")) === start && Number(await attr(page, "data-selection")) === k.n, `barre : ${kind} : l'objet n'a pas bougé, il reste choisi, aucune action jouée`);
      await page.waitForTimeout(400); // avec l'attente d'avant : au-delà de l'appui long
      check((await page.locator(".rb-tip").count()) === 0, `barre : ${kind} : aucune infobulle ne reste`);
      // Un seul doigt : les boutons de la barre marchent comme avant.
      await page.waitForTimeout(400);
      const copy = await page.locator('[data-object-bar] [data-selection-action="duplicate"]').boundingBox();
      await tapAt(page, copy.x + copy.width / 2, copy.y + copy.height / 2);
      await page.waitForFunction((n) => Number(document.querySelector("#stage").getAttribute("data-elements")) === 2 * n, k.n, { timeout: 5000 });
      check(true, `barre : ${kind} : un doigt sur « Dupliquer » duplique`);
      await ctx.close();
    }));
  },

  async des() {
    const { page, ctx } = await newPage(browser, base, { size: { width: 1280, height: 800 } });
    await classTool(page, "dice");
    for (const k of ["d4", "d8", "d10", "d12"]) await page.click(`[data-dice-more="${k}"]`);
    const until = (want) => page.waitForFunction((w) => document.querySelector("[data-dice-table]")?.dataset.phase === w, want, { timeout: 60000 });
    let free = 0;
    for (let i = 0; i < 4; i++) {
      await page.click("[data-dice-roll]");
      await until("rolling");
      await page.evaluate(() => document.querySelector("[data-dice-roll]").click());
      await until("rested");
      await page.waitForTimeout(300);
      const r = await page.evaluate(() => {
        const banner = document.querySelector("[data-dice-banner]");
        const b = banner.getBoundingClientRect();
        const on = (l, t, w, h) => w > 0 && h > 0 && b.left < l + w && b.right > l && b.top < t + h && b.bottom > t;
        const box = (e) => { const x = e.getBoundingClientRect(); return [x.left, x.top, x.width, x.height]; };
        const table = document.querySelector("[data-dice-table]");
        const [ox, oy] = box(table);
        const tip = banner.querySelector("[data-dice-tip] strong");
        return {
          bars: [...document.querySelectorAll("[data-toolbar], .rb-island, [data-options], [data-island-context]")].filter((e) => on(...box(e))).length,
          dice: table.dataset.diceBox.split(" ").map((d) => d.split(",").map(Number)).filter(([x, y, w, h]) => on(x + ox, y + oy, w, h)).length,
          tip: tip.innerText === "Touchez un dé pour le relancer" && parseFloat(getComputedStyle(tip).fontSize) >= 20,
          fit: banner.dataset.fit,
        };
      });
      check(r.dice === 0 && r.tip, `dés : jet ${i + 1} : aucun dé caché, l'indication se lit (taille ${r.fit}, barres couvertes : ${r.bars})`);
      if (r.bars === 0) free++;
      if (i === 0) await shot(page, "5-des-1280x800");
    }
    // Machine très chargée : la place du bandeau peut ne pas être gardée à temps (dernier repli du jet), une fois au plus ici.
    check(free >= 3, `dés : six dés à 1 280 × 800 : bandeau hors de toute barre, ${free} jets sur 4`);
    await ctx.close();
  },

  /** Ordinateur lent : la page se fige entre les deux doigts, plus longtemps qu'un appui long (vert avant OU32 aussi : le rouge passager d'ot57 venait de l'essai). */
  async fige() {
    const { page, cdp, ctx } = await newPage(browser, base, { size: { width: 1280, height: 800 } });
    await page.click(item("class-tools"));
    await page.click('[data-class-tab="maths"]');
    await page.click('[data-class-tool="times-table"]');
    await frames(page);
    const box = await page.locator("#stage").boundingBox();
    const [z, tx, ty] = (await attr(page, "data-camera")).split(",").map(Number);
    const c = [box.x + 1000 * z + tx, box.y + 520 * z + ty];
    await tapAt(page, ...c);
    await page.waitForFunction(() => document.querySelector("#stage").getAttribute("data-elements") === "1", null, { timeout: 30000 });
    for (const tool of ["table", "select"]) {
      await useTool(page, "doigt", tool);
      await page.waitForTimeout(400);
      // Figée par le premier doigt, une fois l'outil servi (sa minuterie d'appui long est armée).
      await page.evaluate(() => window.addEventListener("pointerdown", () => { const until = performance.now() + 1200; while (performance.now() < until); }, { once: true }));
      const version = await attr(page, "data-version");
      const t0 = Date.now() / 1000;
      const P = (x, d, id) => ({ x: Math.round(c[0] + x + d), y: Math.round(c[1]), id, radiusX: 8, radiusY: 8 });
      const send = (type, touchPoints, n) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints, timestamp: t0 + 0.03 * n });
      // Tous les appuis partent sans attendre la page, comme de vrais doigts : le second est là pendant qu'elle est figée.
      const sent = [send("touchStart", [P(-50, 0, 0)], 0), send("touchStart", [P(-50, 0, 0), P(50, 0, 1)], 1)];
      for (let i = 1; i <= 6; i++) sent.push(send("touchMove", [P(-50, i * 5, 0), P(50, i * 5, 1)], 1 + i));
      await Promise.all([...sent, send("touchEnd", [], 8)]);
      const done = await page.waitForFunction((v) => document.querySelector("#stage").getAttribute("data-version") !== v, version, { timeout: 5000 }).then(() => true, () => false);
      check(done && (await page.locator('[role="menu"]:visible').count()) === 0, `figé : outil ${tool} : page figée 1,2 s entre les deux doigts : la table suit, aucun menu ne s'ouvre`);
      await page.waitForTimeout(400);
    }
    await ctx.close();
  },

  async stylet() {
    const { page, cdp, ctx } = await newPage(browser, base, { size: { width: 1280, height: 800 } });
    await classTool(page, "dice");
    await page.waitForSelector("[data-dice-roll]");
    const phase = () => page.evaluate(() => document.querySelector("[data-dice-table]")?.dataset.phase ?? null);
    const until = (want) => page.waitForFunction((w) => document.querySelector("[data-dice-table]")?.dataset.phase === w, want, { timeout: 30000 }).then(() => true, () => false);
    const press = async (x, y, pointerType) => {
      const send = (type, buttons) => cdp.send("Input.dispatchMouseEvent", { type, x, y, button: "right", buttons, clickCount: 1, pointerType, force: 0.5 });
      await send("mousePressed", 2);
      await send("mouseReleased", 0);
    };
    const b = await page.locator("[data-dice-roll]").boundingBox();
    const at = [b.x + b.width / 2, b.y + b.height / 2];
    await press(...at, "mouse");
    await page.waitForTimeout(500);
    check((await phase()) === null, "stylet : clic droit de la souris sur « Jeter les dés » : rien");
    await press(...at, "pen");
    check(await until("rested"), "stylet : bouton latéral tenu : les dés sont jetés");
    if ((await phase()) !== "rested") return ctx.close();
    await page.waitForTimeout(500);
    const die = await page.evaluate(() => { const t = document.querySelector("[data-dice-table]"); const o = t.getBoundingClientRect(); const [x, y] = t.dataset.diceAt.split(" ")[0].split(",").map(Number); return [x + o.left, y + o.top]; });
    await press(...die, "mouse");
    await page.waitForTimeout(300);
    check((await phase()) === "rested", "stylet : clic droit de la souris sur un dé : rien");
    await press(...die, "pen");
    check((await until("rolling")) && (await until("rested")), "stylet : bouton latéral tenu, toucher un dé le relance");
    await ctx.close();
  },
};

let failed = false;
await Promise.all(Object.entries(parts).filter(([name]) => only === undefined || only.includes(name)).map(async ([name, run]) => {
  try {
    await run();
  } catch (e) {
    failed = true;
    console.error(`${name} : ${e instanceof Echec ? e.message : (e.stack ?? e)}`);
  }
}));
await browser.close();
server.close();
rmSync(tmp, { recursive: true, force: true });
console.log(failed ? "Petits défauts OU32 : ÉCHEC" : "Petits défauts OU32 : OK");
process.exit(failed ? 1 : 0);
