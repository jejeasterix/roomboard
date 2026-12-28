#!/usr/bin/env node
// OT57 : les outils de maths se manient à deux doigts (cadrage docs/plans/ot57-deux-doigts-cadrage.md, S1 à S6). Application
// construite servie en local, Chromium sans tête ; deux vrais appuis tactiles (protocole CDP), le second 30 ms après le
// premier. Position, angle et taille lus dans le fichier enregistré (`roomboard state`) ; page immobile lue dans
// `#stage[data-camera]`. Les parties tournent trois par trois, chacune dans sa page.
// `--captures <dossier>` : images pendant et après le geste, à 1 280 × 800, 1 920 × 1 080 et 820 × 1 180. `--avant` : la
// construction donnée par --dist n'a pas le geste ; les mêmes appuis sont joués, rien n'est vérifié.
// Usage : node scripts/essais/ot57-deux-doigts-navigateur.mjs [--dist <build>] [--captures <dossier>] [--avant] [--seulement fractions,…]
// Code de sortie : 0 réussi (« Deux doigts : OK »), 1 échec, 2 outil absent.
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Echec, dropFile, frames, item, loadPlaywright, serve } from "./commun.mjs";
import { BIN, attr, newPage, opt, saved, tapAt, useTool } from "./gestes.mjs";

const argv = process.argv.slice(2);
const flag = (name) => { const i = argv.indexOf(name); return i < 0 ? undefined : argv[i + 1]; };
const dist = flag("--dist");
const captures = flag("--captures");
const avant = argv.includes("--avant");
const only = flag("--seulement")?.split(",");
const pw = await loadPlaywright();
if (!pw) { console.error("Playwright absent (cache npx)"); process.exit(2); }
if (captures) mkdirSync(captures, { recursive: true });
const tmp = mkdtempSync(join(tmpdir(), "deux-doigts-"));
const server = await serve(dist ? { dist } : {});
const base = `http://127.0.0.1:${server.address().port}`;
const browser = await pw.chromium.launch({ args: ["--no-sandbox", "--enable-unsafe-swiftshader", "--use-angle=swiftshader", "--disable-lcd-text", "--force-color-profile=srgb"] });
const SIZES = { "1280x800": { width: 1280, height: 800 }, "1920x1080": { width: 1920, height: 1080 }, "820x1180": { width: 820, height: 1180 } };
const check = (cond, msg) => { if (avant) return; if (!cond) throw new Echec(`échec — ${msg}`); console.log(`ok — ${msg}`); };
const near = (a, b, tol) => Math.abs(a - b) <= tol;
let counter = 0;

const wait = (page, ms) => page.waitForTimeout(ms);
const tap = async (page, sel) => {
  const loc = page.locator(sel).first();
  await loc.waitFor({ state: "visible", timeout: 15000 });
  await loc.scrollIntoViewIfNeeded();
  const b = await loc.boundingBox();
  await tapAt(page, b.x + b.width / 2, b.y + b.height / 2);
  await wait(page, 200);
};
async function pickTool(page, id) {
  if ((await page.locator("[data-class-tools]").count()) === 0) await tap(page, item("class-tools"));
  await tap(page, '[data-class-tab="maths"]');
  await tap(page, `[data-class-tool="${id}"]`);
  await frames(page);
}
const camera = async (page) => (await attr(page, "data-camera")).split(",").map(Number);
const elements = async (page) => Number(await attr(page, "data-elements"));
async function untilElements(page, more, msg) {
  await page.waitForFunction((n) => Number(document.querySelector("#stage")?.getAttribute("data-elements")) >= n, more, { timeout: 30000 }).catch(() => { throw new Echec(`échec — ${msg}`); });
  await frames(page);
}
const state = async (page) => (await saved(page, tmp, `s${counter++}.roomboard`)).elements;
const undo = async (page) => { await page.keyboard.press("ControlOrMeta+z"); await frames(page); };
/** Page → écran (px de la fenêtre). */
async function toScreen(page, [x, y]) {
  const [z, tx, ty] = await camera(page);
  const b = await page.locator("#stage").boundingBox();
  return [b.x + x * z + tx, b.y + y * z + ty];
}
const angleOf = (e) => (Math.atan2(e.transform[1], e.transform[0]) * 180) / Math.PI;
const scaleOf = (e) => Math.hypot(e.transform[0], e.transform[1]);

/** Deux doigts de `a0`, `b0` à `a1`, `b1` (px de la fenêtre), le second 30 ms après le premier ; `during` : avant le relâché.
 *  Les heures sont données au protocole (patron `doubleTouch`) : sous charge, une pause réelle dépasserait les 150 ms. OU32 : les
 *  appuis partent sans attendre que la page ait traité le précédent, comme de vrais doigts ; attendu, un premier doigt traité en
 *  plus de 500 ms devenait un appui long (menu de la case ouvert sous le second). */
async function two(page, cdp, a0, b0, a1, b1, { during, steps = 8 } = {}) {
  const P = ([x, y], id) => ({ x: Math.round(x), y: Math.round(y), id, radiusX: 8, radiusY: 8 });
  const mix = (p, q, t) => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t];
  const t0 = Date.now() / 1000;
  let n = 0;
  const send = (type, touchPoints) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints, timestamp: t0 + 0.03 * n++ });
  const sent = [send("touchStart", [P(a0, 0)]), send("touchStart", [P(a0, 0), P(b0, 1)])];
  for (let i = 1; i <= steps; i++) sent.push(send("touchMove", [P(mix(a0, a1, i / steps), 0), P(mix(b0, b1, i / steps), 1)]));
  await Promise.all(sent);
  await frames(page);
  if (during) await during();
  // Un doigt se lève avant l'autre ; celui qui reste bouge encore : l'objet ne doit pas sauter.
  // Protocole (sondé) : `touchEnd` lève les points de sa liste, les autres restent posés ; liste vide : tous.
  await send("touchEnd", [P(b1, 1)]);
  await send("touchMove", [P([a1[0] + 60, a1[1] + 60], 0)]);
  await send("touchEnd", []);
  await page.waitForTimeout(350);
  await frames(page);
}
const add = ([x, y], dx, dy) => [x + dx, y + dy];
async function shot(page, name) {
  if (!captures) return;
  await page.screenshot({ path: join(captures, `${name}.png`), animations: "disabled", caret: "hide" });
  console.log(`capture : ${join(captures, `${name}.png`)}`);
}
const open = (size = SIZES["1280x800"]) => newPage(browser, base, { size });
/** Pose par l'outil `id` au point de page `at`, puis reprend le Stylo : rien n'est choisi. */
async function pose(page, id, at, before) {
  const n = await elements(page);
  await pickTool(page, id);
  if (before) await before();
  await tapAt(page, ...(await toScreen(page, at)));
  await untilElements(page, n + 1, `${id} posé`);
  if (id === "solids") await page.waitForSelector("[data-solid-bar]", { timeout: 20000 });
}
/** « + » : la valeur suivante de l'outil choisi (billet, dizaine…). */
async function more(page, times) { for (let i = 0; i < times; i++) await page.keyboard.press("+"); await frames(page); }

/** Joue le geste sur l'objet centré en `at` : 100 px d'écart, tourné de `turn`, écarté de `k`, déplacé de `d` ; contrôle la page
 *  immobile, l'écriture unique et l'annulation. Rend l'état avant et après. */
async function handle(s, label, at, { k = 1, turn = 0, d = [60, 40], gap = 50, tools = ["pen"] }) {
  const { page, cdp } = s;
  let out;
  for (const tool of tools) {
    if (["pen", "select", "table"].includes(tool)) await useTool(page, "doigt", tool);
    const c = await toScreen(page, at);
    const [cos, sin] = [Math.cos((turn * Math.PI) / 180) * gap * k, Math.sin((turn * Math.PI) / 180) * gap * k];
    const before = await state(page);
    const [cam, n] = [await attr(page, "data-camera"), await elements(page)];
    await two(page, cdp, add(c, -gap, 0), add(c, gap, 0), add(c, d[0] - cos, d[1] - sin), add(c, d[0] + cos, d[1] + sin));
    const after = await state(page);
    check((await attr(page, "data-camera")) === cam, `${label} (${tool}) : la page ne bouge pas`);
    check((await elements(page)) === n, `${label} (${tool}) : aucun objet neuf, aucun trait`);
    check(JSON.stringify(after.map((e) => e.transform)) !== JSON.stringify(before.map((e) => e.transform)), `${label} (${tool}) : l'objet a suivi`);
    check(JSON.stringify(after.map((e) => e.shape?.fill)) === JSON.stringify(before.map((e) => e.shape?.fill)), `${label} (${tool}) : aucune couleur changée`);
    out = { before, after, zoom: Number(cam.split(",")[0]) };
    await undo(page);
    const back = await state(page);
    check(JSON.stringify(back.map((e) => e.transform)) === JSON.stringify(before.map((e) => e.transform)), `${label} (${tool}) : un seul Ctrl+Z rend tout`);
  }
  return out;
}
const moved = (e, f, z) => [(f.transform[4] - e.transform[4]) * z, (f.transform[5] - e.transform[5]) * z];
const AT = [1000, 520];

const parts = {
  async fractions() {
    const s = await open();
    const { page } = s;
    await pose(page, "fractions", AT, () => tap(page, opt("fractions", "write")));
    const r = await handle(s, "fraction", AT, { k: 1.4, turn: 30, tools: ["fractions", "pen", "select"] });
    const [e, f] = [r.before.find((x) => x.shape), r.after.find((x) => x.shape)];
    check(near(angleOf(f), 30, 0.01) && near(scaleOf(f), 1.4 / 1.05, 0.03), `fraction : tournée de ${angleOf(f).toFixed(1)}°, taille × ${scaleOf(f).toFixed(2)}`);
    check(r.after.filter((x) => x.shape).every((x) => near(angleOf(x), 30, 0.01)) && e !== undefined, "fraction : toutes ses parts tournent ensemble");
    await s.ctx.close();
  },
  async monnaie() {
    const s = await open();
    const { page } = s;
    await pose(page, "money", AT);
    const coin = await handle(s, "pièce de 1 €", AT, { k: 2, turn: 45, gap: 22, tools: ["money", "pen"] });
    const f = coin.after.filter((x) => x.shape);
    check(f.length === 1 && f.every((x) => near(angleOf(x), 45, 3.1) && near(scaleOf(x), 2 / 1.05, 0.12)), `pièce de deux couleurs : ${angleOf(f[0]).toFixed(1)}°, × ${scaleOf(f[0]).toFixed(2)}`);
    await undo(page);
    await pose(page, "money", AT, () => more(page, 3));
    const note = await handle(s, "billet", AT, { k: 1.5, turn: -20 });
    const n = note.after.find((x) => x.shape?.shape === "rect");
    check(n !== undefined && near(angleOf(n), -20, 1) && near(scaleOf(n), 1.5 / 1.05, 0.03), "billet : tourné et agrandi");
    await s.ctx.close();
  },
  async solides() {
    const s = await open();
    const { page, cdp } = s;
    await pose(page, "solids", AT);
    const r = await handle(s, "solide jamais choisi", AT, { k: 1.4, turn: 40, tools: ["pen", "select"] });
    const m = r.after.find((x) => x.kind === "model3d");
    check(near(angleOf(m), 0, 1e-6) && near(scaleOf(m) / scaleOf(r.before[0]), 1.4 / 1.05, 0.03), `solide : agrandi (× ${scaleOf(m).toFixed(2)}), jamais tourné à plat`);
    await useTool(page, "doigt", "select");
    const c = await toScreen(page, AT);
    const P = (x) => [{ x: Math.round(c[0] + x), y: Math.round(c[1]), id: 0 }];
    // Rien n'attend la page entre l'appui et le glisser : traité en plus de 500 ms, l'appui devenait un appui long (copie). Le
    // relâché attend l'orbite : un glisser relâché avant son ouverture n'écrit rien (OH49).
    const send = (type, touchPoints) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints });
    const sent = [send("touchStart", P(0))];
    for (let i = 1; i <= 10; i++) sent.push(send("touchMove", P(8 * i)));
    await Promise.all(sent);
    await page.waitForFunction(() => document.querySelector("#stage")?.getAttribute("data-model3d")?.split(";")[1] === "orbite", null, { timeout: 20000 }).catch(() => { throw new Echec("échec — solide : le glisser n'ouvre pas la rotation"); });
    await send("touchEnd", []);
    const a = r.before[0].model3d;
    let b = (await state(page))[0];
    // La vue est écrite après un rendu : 20 s au plus.
    for (const until = Date.now() + 20000; b.model3d.yaw === a.yaw && Date.now() < until; b = (await state(page))[0]) await wait(page, 300);
    console.log(`lu — solide : yaw ${a.yaw} → ${b.model3d.yaw}, x ${r.before[0].transform[4]} → ${b.transform[4]}`);
    check(b.model3d.yaw !== a.yaw && near(b.transform[4], r.before[0].transform[4], 1e-6), "solide : un doigt le tourne toujours, sans le déplacer");
    await s.ctx.close();
  },
  async famillesFixes() {
    const s = await open();
    const { page } = s;
    await pose(page, "base-ten", AT, () => more(page, 1));
    const block = await handle(s, "bloc de base dix", AT, { k: 1.6, turn: 40, gap: 15 });
    check(block.after.every((x) => near(angleOf(x), 0, 1e-6) && near(scaleOf(x), 1, 1e-6)), "bloc de base dix : déplacé seulement");
    const d = moved(block.before[0], block.after[0], block.zoom);
    check(near(d[0], 60, 2) && near(d[1], 40, 2), `bloc de base dix : suit les doigts (${d.map((v) => v.toFixed(0)).join(", ")} px)`);
    await undo(page);
    await pose(page, "number-line", AT);
    const line = await handle(s, "droite graduée", AT, { k: 0.7, turn: 35, gap: 80 });
    const axis = line.after.find((x) => x.shape?.shape === "arrow");
    check(near(angleOf(axis), 0, 1e-6) && near(scaleOf(axis), 0.7 * 1.05, 0.03), `droite graduée : taille × ${scaleOf(axis).toFixed(2)}, sans tourner`);
    await undo(page);
    await pose(page, "times-table", AT);
    const table = await handle(s, "table de multiplication", AT, { k: 0.75, turn: 35, gap: 80, tools: ["pen", "table"] });
    const t = table.after.find((x) => x.kind === "table");
    check(near(angleOf(t), 0, 1e-6) && near(scaleOf(t), 0.75 * 1.05, 0.03), `table : taille × ${scaleOf(t).toFixed(2)}, sans tourner`);
    await s.ctx.close();
  },
  /** S4 : la page garde son zoom. */
  async page() {
    const s = await open();
    const { page, cdp } = s;
    await pose(page, "money", AT, () => more(page, 3));
    await useTool(page, "doigt", "pen");
    const same = async (before) => JSON.stringify((await state(page)).map((e) => e.transform)) === JSON.stringify(before.map((e) => e.transform));
    for (const [label, off] of [["deux doigts hors de tout objet", [[-420, 220], [-320, 220]]], ["un doigt sur l'objet, l'autre nettement ailleurs", [[0, 0], [-260, 0]]]]) {
      const before = await state(page);
      const z0 = (await camera(page))[0];
      const c = await toScreen(page, AT);
      const [a, b] = off.map((o) => add(c, ...o));
      await two(page, cdp, a, b, add(a, a[0] < b[0] ? -40 : 40, 0), add(b, a[0] < b[0] ? 40 : -40, 0));
      check((await camera(page))[0] > z0 * 1.1, `${label} : la page zoome (${z0} → ${(await camera(page))[0]})`);
      check(await same(before), `${label} : l'objet ne change pas`);
      await page.reload();
      await page.waitForSelector('#stage[data-ready="1"]', { timeout: 30000 });
      await pose(page, "money", AT, () => more(page, 3));
      await useTool(page, "doigt", "pen");
    }
    // Objet qui couvre la vue : zoom à la molette sur lui, puis deux doigts dessus.
    await s.ctx.close();
    const t = await open();
    await pose(t.page, "fractions", AT, () => tap(t.page, opt("fractions", "disc")));
    await useTool(t.page, "doigt", "pen");
    const c = await toScreen(t.page, AT);
    await t.page.mouse.move(...c);
    await t.page.keyboard.down("Control");
    for (let i = 0; i < 12; i++) { await t.page.mouse.wheel(0, -120); await frames(t.page); }
    await t.page.keyboard.up("Control");
    const before = await state(t.page);
    const z0 = (await camera(t.page))[0];
    const at = await toScreen(t.page, AT);
    const mid = [Math.min(1100, Math.max(200, at[0])), Math.min(650, Math.max(200, at[1]))];
    await two(t.page, t.cdp, add(mid, -100, 0), add(mid, 100, 0), add(mid, -50, 0), add(mid, 50, 0));
    check((await camera(t.page))[0] < z0 * 0.7, `objet qui couvre la vue : la page dézoome (${z0} → ${(await camera(t.page))[0]})`);
    check(JSON.stringify((await state(t.page)).map((e) => e.transform)) === JSON.stringify(before.map((e) => e.transform)), "objet qui couvre la vue : il ne change pas");
    await t.ctx.close();
  },
  /** S5 : instruments, second doigt à côté. */
  async instruments() {
    const s = await open();
    const { page, cdp } = s;
    for (const kind of ["ruler", "set-square", "protractor", "compass"]) {
      await pickTool(page, kind);
      await page.waitForSelector(`[data-kind="${kind}"]`, { timeout: 15000 });
      const read = () => page.evaluate((k) => {
        const g = document.querySelector(`[data-kind="${k}"]`);
        const hits = [...g.querySelectorAll(".rb-instrument-hit")].map((e) => e.getBoundingClientRect());
        const big = hits.reduce((a, b) => (b.width * b.height > a.width * a.height ? b : a));
        const all = { x0: Math.min(...hits.map((r) => r.left)), y0: Math.min(...hits.map((r) => r.top)), x1: Math.max(...hits.map((r) => r.right)), y1: Math.max(...hits.map((r) => r.bottom)) };
        return { label: g.getAttribute("aria-label"), all, big: [big.left, big.top, big.width, big.height], under: null };
      }, kind);
      const r0 = await read();
      // Premier doigt : un point du corps qui répond ; second : 30 px sous l'instrument.
      const on = await page.evaluate(([k, a]) => {
        for (let y = a.y1 - 4; y > a.y0; y -= 6) for (let x = a.x0 + 40; x < a.x1; x += 12) {
          const el = document.elementFromPoint(x, y);
          if (el?.closest(`[data-kind="${k}"]`)) return [x, y];
        }
        return null;
      }, [kind, r0.all]);
      const off = add(on, 0, 34); // `on` est à 6 px au plus du bas de la prise
      const [cam, n] = [await attr(page, "data-camera"), await elements(page)];
      // Lu pendant le geste : au premier doigt levé, l'autre continue de déplacer l'instrument (OH45).
      let r1 = r0;
      await two(page, cdp, on, off, add(on, -60, -60), add(off, -60, -60), { during: async () => { r1 = await read(); if (kind === "ruler") await shot(page, "instrument-second-doigt-a-cote"); } });
      console.log(`lu — ${kind} : doigts ${on.map(Math.round)} et ${off.map(Math.round)}, prise ${JSON.stringify(r0.all)} → ${JSON.stringify(r1.all)}`);
      check((await attr(page, "data-camera")) === cam && (await elements(page)) === n, `${kind} : second doigt à 30 px du bord, ni zoom ni trait`);
      check(r1.all.x0 !== r0.all.x0 || r1.all.y0 !== r0.all.y0, `${kind} : il a suivi les deux doigts`);
      check(near(r1.big[2] * r1.big[3], r0.big[2] * r0.big[3], 0.02 * r0.big[2] * r0.big[3]) || r1.label !== r0.label, `${kind} : taille inchangée`);
      await page.keyboard.press("Delete");
      await wait(page, 100);
    }
    await s.ctx.close();
  },
  /** S6 : aimant de la grille, à la pose et au déplacement à deux doigts. La grille vient d'un document fait par la CLI. */
  async aimant() {
    const file = join(tmp, "grille.roomboard");
    const level = { kind: "squares", spacingX: 90, spacingY: 90, originX: 0, originY: 0, color: "#cbd5e1", line: "solid", lineWidth: 1, visible: true, snap: true };
    const ops = `${JSON.stringify({ type: "SetGrid", page: "$page:0", grid: { visible: true, snap: true, above: false, levels: [level] } })}\n`;
    const made = spawnSync("node", [BIN, "run", "--new", "--out", file, "--ops", "-"], { encoding: "utf8", input: ops });
    if (made.status !== 0) throw new Echec(`échec — document quadrillé : ${made.stderr}${made.stdout}`);
    const s = await open();
    const { page, cdp } = s;
    await dropFile(page, "#stage", "grille.roomboard", readFileSync(file), "application/octet-stream");
    await page.waitForFunction(() => /squares|90/.test(document.querySelector("#stage")?.getAttribute("data-look") ?? "") || document.querySelectorAll('[role="tab"][data-tab]').length > 1, null, { timeout: 30000 });
    await frames(page);
    const off = (v) => Math.abs(v - 90 * Math.round(v / 90));
    /** Un coin ou le centre de l'unité posée est sur un nœud. */
    const onNode = (els) => {
      const pts = els.filter((e) => e.shape).flatMap((e) => [[0, 0], [e.shape.w, 0], [0, e.shape.h], [e.shape.w, e.shape.h]].map(([x, y]) => [e.transform[0] * x + e.transform[2] * y + e.transform[4], e.transform[1] * x + e.transform[3] * y + e.transform[5]]));
      const [xs, ys] = [pts.map((p) => p[0]), pts.map((p) => p[1])];
      const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
      return [[x0, y0], [x1, y0], [x0, y1], [x1, y1], [(x0 + x1) / 2, (y0 + y1) / 2]].some(([x, y]) => off(x) < 0.01 && off(y) < 0.01);
    };
    const at = [623, 317]; // loin du milieu de la page, repère d'OT70 qui passe avant la grille ; OT91 : en 713, un bord du billet de 10 € (381 unités) y tombait
    await pose(page, "money", at, () => more(page, 3));
    check(onNode(await state(page)), "aimant : le billet posé au doigt est sur la grille");
    await useTool(page, "doigt", "pen");
    const c = await toScreen(page, at);
    const before = await state(page);
    await two(page, cdp, add(c, -40, 0), add(c, 40, 0), add(c, -7, 31), add(c, 73, 31));
    const after = await state(page);
    console.log(`lu — aimant : ${JSON.stringify(before.map((e) => e.transform))} → ${JSON.stringify(after.map((e) => e.transform))}`);
    check(onNode(after) && JSON.stringify(after[0].transform) !== JSON.stringify(before[0].transform), "aimant : déplacé à deux doigts, il retombe sur la grille");
    await s.ctx.close();
  },
  async captures() {
    if (!captures) return;
    await Promise.all(Object.entries(SIZES).map(async ([tag, size]) => {
      const s = await open(size);
      const { page, cdp } = s;
      const place = { "1280x800": [[1150, 330], [1150, 760]], "1920x1080": [[1150, 330], [1150, 760]], "820x1180": [[1200, 300], [1200, 760]] }[tag];
      await pose(page, "fractions", place[0]);
      await pose(page, "money", place[1], () => more(page, 3));
      await useTool(page, "doigt", "pen");
      await shot(page, `${avant ? "avant" : "apres"}-${tag}-1-pose`);
      const c = await toScreen(page, place[0]);
      await two(page, cdp, add(c, -60, 0), add(c, 60, 0), add(c, -70, -60), add(c, 90, 40), { during: () => shot(page, `${avant ? "avant" : "apres"}-${tag}-2-pendant`) });
      await shot(page, `${avant ? "avant" : "apres"}-${tag}-3-relache`);
      await s.ctx.close();
    }));
  },
};

let failed = false;
const queue = Object.entries(parts).filter(([name]) => only === undefined || only.includes(name));
await Promise.all([0, 1, 2].map(async () => {
  for (let next = queue.shift(); next !== undefined; next = queue.shift()) {
    const [name, run] = next;
    try {
      await run();
    } catch (e) {
      failed = true;
      console.error(`${name} : ${e instanceof Echec ? e.message : (e.stack ?? e)}`);
    }
  }
}));
await browser.close();
server.close();
rmSync(tmp, { recursive: true, force: true });
console.log(failed ? "Deux doigts : ÉCHEC" : "Deux doigts : OK");
process.exit(failed ? 1 : 0);
