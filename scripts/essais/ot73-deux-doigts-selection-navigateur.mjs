#!/usr/bin/env node
// OT73 : deux doigts en Sélection sur tout objet, Main et Gomme temporaires, page fixe dans l'annotation du bureau (cadrage
// docs/plans/ot73-deux-doigts-selection-cadrage.md, S1 à S5). Application construite servie en local, Chromium sans tête, vrais
// appuis tactiles (protocole CDP). Position, angle et taille lus dans le fichier enregistré ; bouton allumé lu dans la barre.
// L'annotation est la vraie page `?fenetre=annotation`, avec une coque réduite à ses événements.
// `--captures <dossier>` : images avant, pendant et après, à 1 280 × 800, 1 920 × 1 080 et 820 × 1 180. `--avant` : construction
// d'avant OT73 : les mêmes appuis sont joués, chaque contrôle est dit sans arrêter l'essai.
// Usage : node scripts/essais/ot73-deux-doigts-selection-navigateur.mjs [--dist <build>] [--captures <dossier>] [--avant] [--seulement objets,…]
// Code de sortie : 0 réussi (« Sélection à deux doigts : OK »), 1 échec, 2 outil absent.
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Echec, dropFile, frames, item, loadPlaywright, serve, solidPng } from "./commun.mjs";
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
const tmp = mkdtempSync(join(tmpdir(), "ot73-"));
const server = await serve(dist ? { dist } : {});
const base = `http://127.0.0.1:${server.address().port}`;
const browser = await pw.chromium.launch({ args: ["--no-sandbox", "--enable-unsafe-swiftshader", "--use-angle=swiftshader", "--disable-lcd-text", "--force-color-profile=srgb"] });
const SIZES = { "1280x800": { width: 1280, height: 800 }, "1920x1080": { width: 1920, height: 1080 }, "820x1180": { width: 820, height: 1180 } };
const check = (cond, msg) => {
  if (!cond && !avant) throw new Echec(`échec — ${msg}`);
  console.log(`${cond ? "ok" : "NON (avant)"} — ${msg}`);
};
const near = (a, b, tol) => Math.abs(a - b) <= tol;

// --- document fictif, fait par la CLI
const STYLE = { color: "#1f2937", width: 4 };
const AT = { rect: [630, 260], image: [900, 260], text: [1230, 250], stroke: [1620, 250], group: [620, 680], pair: [1070, 690], empty: [1620, 700] };
const DOC = join(tmp, "objets.roomboard");
{
  const png = join(tmp, "photo.png");
  writeFileSync(png, solidPng(200, 140, [80, 150, 220]));
  const shape = (kind, x0, y0, x1, y1, fill) => ({ type: "AddShape", page: "$page:0", shape: kind, x0, y0, x1, y1, style: STYLE, fill });
  const text = (x, y, content, boxWidth) => ({ type: "SetText", page: "$page:0", id: null, x, y, content, size: 56, color: "#1f2937", boxWidth, boxHeight: 76 });
  const ops = [
    shape("rect", 520, 180, 740, 340, "#fde68a"),
    { op: "import", files: [png], page: "$page:0", at: AT.image },
    text(1080, 212, "Bonjour", 300),
    { type: "CommitStroke", page: "$page:0", points: [1480, 200, 0.5, 1620, 250, 0.5, 1760, 300, 0.5], style: { color: "#dc2626", width: 24 } },
    shape("ellipse", 520, 600, 720, 760, "#bbf7d0"),
    text(740, 642, "Lune", 160),
    { type: "Group", ids: ["$5", "$6"] },
    shape("diamond", 1000, 620, 1140, 760, "#fbcfe8"),
    shape("diamond", 1200, 620, 1340, 760, "#c7d2fe"),
  ];
  const made = spawnSync("node", [BIN, "run", "--new", "--out", DOC, "--ops", "-"], { encoding: "utf8", input: ops.map((o) => JSON.stringify(o)).join("\n") + "\n" });
  if (made.status !== 0) throw new Echec(`échec — document : ${made.stderr}${made.stdout}`);
}

// --- lecture
let counter = 0;
const camera = async (page) => (await attr(page, "data-camera")).split(",").map(Number);
async function toScreen(page, [x, y]) {
  const [z, tx, ty] = await camera(page);
  const b = await page.locator("#stage").boundingBox();
  return [b.x + x * z + tx, b.y + y * z + ty];
}
const add = ([x, y], dx, dy) => [x + dx, y + dy];
const angleOf = (e) => (Math.atan2(e.transform[1], e.transform[0]) * 180) / Math.PI;
const scaleOf = (e) => Math.hypot(e.transform[0], e.transform[1]);
const state = async (page) => {
  const els = (await saved(page, tmp, `s${counter++}.roomboard`)).elements;
  const shape = (kind) => els.filter((e) => e.shape?.shape === kind);
  const texts = els.filter((e) => e.kind === "text");
  return { els, rect: shape("rect")[0], image: els.find((e) => e.kind === "image"), text: texts.find((e) => e.text.content === "Bonjour"), stroke: els.find((e) => e.kind === "stroke"), oval: shape("ellipse")[0], label: texts.find((e) => e.text.content === "Lune"), pair: shape("diamond") };
};
const same = (a, b) => JSON.stringify(a.els.map((e) => e.transform)) === JSON.stringify(b.els.map((e) => e.transform)) && a.els.length === b.els.length;
/** Nombre d'objets choisis. */
const selected = async (page) => Number(await attr(page, "data-selection"));
/** Boutons d'outil allumés de la barre, parmi ceux-ci. */
const lit = (page) => page.evaluate(() => ["pen", "highlighter", "eraser", "select", "hand"].filter((id) => document.querySelector(`button[data-item="${id}"]`)?.getAttribute("aria-pressed") === "true").join());
async function untilLit(page, want, msg) {
  const until = Date.now() + 4000;
  let now = await lit(page);
  while (now !== want && Date.now() < until) { await page.waitForTimeout(30); now = await lit(page); }
  check(now === want, `${msg} : bouton allumé « ${now} »`);
}

// --- doigts
const P = ([x, y], id, r = 8) => ({ x: Math.round(x), y: Math.round(y), id, radiusX: r, radiusY: r });
const mix = (p, q, t) => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t];
/** Suite d'appuis datés : les 150 ms du routeur se comptent sur ces heures, jamais sur la charge de la machine. */
function hands(cdp) {
  const t0 = Date.now() / 1000;
  let at = 0;
  return (type, touchPoints, after = 0.03) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints, timestamp: t0 + (at += after) });
}
async function two(page, cdp, [a0, b0], [a1, b1], { during, stay } = {}) {
  const send = hands(cdp);
  // OU32 : sans attendre la page entre deux appuis, comme de vrais doigts (ot57) : un premier doigt traité tard devenait un appui long.
  const sent = [send("touchStart", [P(a0, 0)]), send("touchStart", [P(a0, 0), P(b0, 1)])];
  for (let i = 1; i <= 8; i++) sent.push(send("touchMove", [P(mix(a0, a1, i / 8), 0), P(mix(b0, b1, i / 8), 1)]));
  await Promise.all(sent);
  await frames(page);
  if (during) await during();
  await send("touchEnd", [P(b1, 1)]); // un doigt se lève ; l'autre bouge encore : rien ne doit suivre
  await send("touchMove", [P(add(a1, 60, 60), 0)]);
  await frames(page);
  if (stay) await stay();
  await send("touchEnd", []);
  await page.waitForTimeout(350);
  await frames(page);
}
/** Doigts à `gap` px du point `at`, écartés de `k`, tournés de `turn`, déplacés de `d`. */
const spread = (at, { gap = 30, k = 1.6, turn = 30, d = [30, 40] } = {}) => {
  const [c, s] = [Math.cos((turn * Math.PI) / 180) * gap * k, Math.sin((turn * Math.PI) / 180) * gap * k];
  return [[add(at, -gap, 0), add(at, gap, 0)], [add(at, d[0] - c, d[1] - s), add(at, d[0] + c, d[1] + s)]];
};
const undo = async (page) => { await page.keyboard.press("ControlOrMeta+z"); await frames(page); };
async function open(size = SIZES["1280x800"], extra = {}) {
  const s = await newPage(browser, base, { size, ...extra });
  await dropFile(s.page, "#stage", "objets.roomboard", readFileSync(DOC), "application/octet-stream");
  await s.page.waitForFunction(() => Number(document.querySelector("#stage")?.getAttribute("data-elements")) === 8, null, { timeout: 15000 });
  await frames(s.page);
  await useTool(s.page, "doigt", "select");
  return s;
}
async function shot(page, name) {
  if (!captures) return;
  await page.screenshot({ path: join(captures, `${avant ? "avant-ot73-" : ""}${name}.png`), animations: "disabled", caret: "hide" });
}

const parts = {
  /** S1 : chaque objet, sans le choisir avant. */
  async objets() {
    const s = await open();
    const { page, cdp } = s;
    const start = await state(page);
    const cam = await attr(page, "data-camera");
    for (const [key, turns] of [["rect", true], ["image", true], ["stroke", true], ["text", false], ["oval", true]]) {
      const c = await toScreen(page, key === "oval" ? AT.group : AT[key]);
      await two(page, cdp, ...spread(c));
      const now = await state(page);
      const [e, f] = [start[key], now[key]];
      check(near(angleOf(f) - angleOf(e), turns ? 30 : 0, 0.1) && near(scaleOf(f) / scaleOf(e), 1.6 / 1.05, 0.05), `${key} : tourné de ${(angleOf(f) - angleOf(e)).toFixed(1)}°, taille × ${(scaleOf(f) / scaleOf(e)).toFixed(2)}`);
      if (key === "oval") check(near(scaleOf(now.label) / scaleOf(start.label), 1.6 / 1.05, 0.05) && near(angleOf(now.label), 0, 0.01), "groupe : son texte grandit avec lui et reste droit");
      check(now.els.filter((x, i) => JSON.stringify(x.transform) !== JSON.stringify(start.els[i].transform)).length === (key === "oval" ? 2 : 1), `${key} : rien d'autre n'a bougé`);
      check((await selected(page)) === (key === "oval" ? 2 : 1), `${key} : choisi après le geste`);
      check((await attr(page, "data-camera")) === cam, `${key} : la page ne bouge pas`);
      await undo(page);
      check(same(await state(page), start), `${key} : un seul Ctrl+Z rend tout`);
    }
    await s.ctx.close();
  },
  /** S1 : une sélection de deux objets. */
  async selection() {
    const s = await open();
    const { page, cdp } = s;
    const start = await state(page);
    const [a, b] = [await toScreen(page, [975, 590]), await toScreen(page, [1365, 790])];
    await page.mouse.move(...a);
    await page.mouse.down();
    await page.mouse.move(...b, { steps: 6 });
    await page.mouse.up();
    await frames(page);
    check((await selected(page)) === 2, "sélection : deux losanges choisis");
    await two(page, cdp, ...spread(await toScreen(page, AT.pair), { gap: 18, turn: 0, k: 1, d: [40, -50] }));
    const now = await state(page);
    const by = now.pair.map((e, i) => [e.transform[4] - start.pair[i].transform[4], e.transform[5] - start.pair[i].transform[5]].map(Math.round));
    check(by[0][0] !== 0 && JSON.stringify(by[0]) === JSON.stringify(by[1]) && now.els.filter((e, i) => JSON.stringify(e.transform) !== JSON.stringify(start.els[i].transform)).length === 2, `sélection : les deux suivent ensemble (${JSON.stringify(by)})`);
    check((await selected(page)) === 2, "sélection : toujours choisie");
    await s.ctx.close();
  },
  /** S2, S4 : la page à deux doigts, et le bouton allumé. */
  async page() {
    const s = await open();
    const { page, cdp } = s;
    for (const [tool, off] of [["select", 0], ["pen", 1]]) {
      await useTool(page, "doigt", tool);
      const start = await state(page);
      const cam = await camera(page);
      const c = await toScreen(page, AT.empty);
      await untilLit(page, tool, `${tool}, avant`);
      let mid = null;
      await two(page, cdp, ...spread(c, { gap: 50, k: 1.3, turn: 0, d: [-40, 20] }), {
        during: async () => { await untilLit(page, "hand", `${tool}, deux doigts à côté`); mid = await attr(page, "data-camera"); },
        stay: async () => { await untilLit(page, tool, `${tool}, un doigt encore posé`); check((await attr(page, "data-camera")) === mid, `${tool} : le doigt resté posé ne fait rien`); },
      });
      check((await camera(page))[0] > cam[0] * 1.2, `${tool} : la page a suivi les deux doigts (zoom ${cam[0].toFixed(2)} → ${(await camera(page))[0].toFixed(2)})`);
      check(same(await state(page), start), `${tool} : aucun objet changé, aucun trait`);
      const send = hands(cdp);
      const from = await toScreen(page, [1450, 780]);
      await send("touchStart", [P(from, 0)]);
      for (let i = 1; i <= 6; i++) await send("touchMove", [P(add(from, i * 12, 0), 0)]);
      await send("touchEnd", []);
      await frames(page);
      check((await state(page)).els.length === start.els.length + off, `${tool} : le doigt suivant travaille avec l'outil revenu`);
      if (off) await undo(page);
      await page.reload();
      await page.waitForSelector('#stage[data-ready="1"]', { timeout: 30000 });
      await dropFile(page, "#stage", "objets.roomboard", readFileSync(DOC), "application/octet-stream");
      await page.waitForFunction(() => Number(document.querySelector("#stage")?.getAttribute("data-elements")) === 8, null, { timeout: 15000 });
    }
    // Toucher bref à deux doigts : la barre ne change jamais.
    await useTool(page, "doigt", "pen");
    await page.evaluate(() => {
      window.__allumes = 0;
      new MutationObserver((l) => { window.__allumes += l.length; }).observe(document.querySelector('button[data-item="hand"]'), { attributes: true, attributeFilter: ["aria-pressed"] });
    });
    const c = await toScreen(page, AT.empty);
    await Promise.all([cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [P(c, 0), P(add(c, 80, 0), 1)] }), cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] })]);
    await page.waitForTimeout(400);
    check((await page.evaluate(() => window.__allumes)) === 0, "toucher bref à deux doigts : la barre ne clignote pas");
    await s.ctx.close();
  },
  /** S3 : second doigt tardif. */
  async tardif() {
    const s = await open();
    const { page, cdp } = s;
    const start = await state(page);
    const z = (await camera(page))[0];
    const c = await toScreen(page, AT.rect);
    const send = hands(cdp);
    // OU32 : sans attendre la page entre deux appuis (comme `two`) : le premier doigt immobile trop longtemps armerait la copie.
    const sent = [send("touchStart", [P(c, 0)])];
    for (let i = 1; i <= 5; i++) sent.push(send("touchMove", [P(add(c, i * 8, i * 4), 0)]));
    await Promise.all([...sent, send("touchStart", [P(add(c, 40, 20), 0), P(add(c, 90, 20), 1)], 0.6)]);
    await frames(page);
    for (let i = 1; i <= 5; i++) await send("touchMove", [P(add(c, 40 + i * 4, 20 + i * 4), 0), P(add(c, 90 + i * 4, 20 + i * 4), 1)]);
    await send("touchEnd", []);
    await page.waitForTimeout(350);
    const now = await state(page);
    const by = [now.rect.transform[4] - start.rect.transform[4], now.rect.transform[5] - start.rect.transform[5]].map((v) => v * z);
    check(near(by[0], 60, 2.5) && near(by[1], 40, 2.5) && near(scaleOf(now.rect), scaleOf(start.rect), 0.001), `second doigt tardif sur l'objet tenu : suit sans saut (${by.map((v) => v.toFixed(0)).join(", ")} px)`);
    await undo(page);
    check(same(await state(page), start), "second doigt tardif : une seule étape d'annulation");
    // Cadre de sélection commencé : abandonné, Main prend la suite.
    const e = await toScreen(page, [1450, 480]);
    const cam = await camera(page);
    const more = hands(cdp);
    const began = [more("touchStart", [P(e, 0)])];
    for (let i = 1; i <= 5; i++) began.push(more("touchMove", [P(add(e, i * 10, i * 6), 0)]));
    await Promise.all([...began, more("touchStart", [P(add(e, 50, 30), 0), P(add(e, 170, 30), 1)], 0.6)]);
    await frames(page);
    check(JSON.stringify(await camera(page)) === JSON.stringify(cam), "cadre commencé, second doigt : la page ne saute pas");
    for (let i = 1; i <= 5; i++) await more("touchMove", [P(add(e, 50 - i * 6, 30), 0), P(add(e, 170 - i * 6, 30), 1)]);
    await untilLit(page, "hand", "cadre commencé, second doigt");
    await more("touchEnd", []);
    await page.waitForTimeout(350);
    check(near((await camera(page))[1] - cam[1], -30, 1.5) && (await selected(page)) === 1, `cadre commencé : la page suit (${((await camera(page))[1] - cam[1]).toFixed(0)} px), la sélection d'avant reste`);
    check(same(await state(page), start), "cadre commencé : rien d'écrit");
    await s.ctx.close();
  },
  /** S4 : la paume. */
  async paume() {
    const s = await open();
    const { page, cdp } = s;
    await useTool(page, "doigt", "pen");
    const c = await toScreen(page, AT.empty);
    const palm = async (label, want) => {
      const send = hands(cdp);
      await send("touchStart", [P(c, 0, 60)]);
      for (let i = 1; i <= 4; i++) await send("touchMove", [P(add(c, i * 6, 0), 0, 60)]);
      await untilLit(page, "eraser", `${label}, paume posée`);
      await send("touchEnd", []);
      await page.waitForTimeout(350);
      await untilLit(page, want, `${label}, paume levée`);
      return attr(page, "data-tool");
    };
    check((await palm("stylo", "pen")) === "pen", "paume : l'outil choisi n'a pas changé");
    await page.locator('[data-highlighter], [data-option-value="highlighter"], button[aria-label="Surligneur"]').first().click();
    check((await palm("surligneur", "pen")) === "highlighter", "paume au surligneur : il revient, montré par le bouton Stylo");
    await s.ctx.close();
  },
  /** S5 : la vraie page de l'annotation du bureau. */
  async annotation() {
    const init = () => {
      const [cbs, ls] = [new Map(), new Map()];
      let n = 1;
      window.__emis = [];
      window.__TAURI_INTERNALS__ = {
        metadata: { currentWindow: { label: "annotate" }, currentWebview: { windowLabel: "annotate", label: "annotate" } },
        transformCallback: (cb) => { cbs.set(n, cb); return n++; },
        unregisterCallback: (id) => cbs.delete(id),
        async invoke(cmd, args = {}) {
          if (cmd === "plugin:event|listen") { ls.set(args.event, args.handler); return n++; }
          if (cmd === "plugin:event|emit_to") window.__emis.push([args.event, args.payload]);
          return null;
        },
      };
      window.__TAURI_EVENT_PLUGIN_INTERNALS__ = { unregisterListener: () => undefined };
      window.__recevoir = (event, payload) => cbs.get(ls.get(event))?.({ event, id: 0, payload });
    };
    for (const opaque of [false, true]) {
      const label = opaque ? "bureau figé" : "annotation";
      const ctx = await browser.newContext({ viewport: SIZES["1280x800"], hasTouch: true });
      await ctx.addInitScript(init);
      const page = await ctx.newPage();
      const cdp = await ctx.newCDPSession(page);
      await page.goto(`${base}/?fenetre=annotation`);
      await page.waitForFunction(() => window.__emis.some(([e]) => e === "roomboard://annotation-ready"), null, { timeout: 30000 });
      await page.evaluate(([b, o]) => window.__recevoir("roomboard://annotation-document", { base64: b, opaque: o }), [readFileSync(DOC).toString("base64"), opaque]);
      await page.waitForSelector("#stage[data-camera]", { timeout: 30000 });
      await page.waitForFunction(() => document.querySelector("#stage")?.getAttribute("data-elements") === "8", null, { timeout: 30000 });
      await frames(page);
      const lastView = () => page.evaluate(() => window.__emis.filter(([e]) => e === "roomboard://annotation-view").at(-1)[1]);
      const count = async () => Number(await attr(page, "data-elements"));
      const pen = (type, x, y) => cdp.send("Input.dispatchMouseEvent", { type, x, y, button: "left", buttons: type === "mouseReleased" ? 0 : 1, clickCount: 1, pointerType: "pen", force: 0.5 });
      await pen("mousePressed", 700, 600);
      for (let i = 1; i <= 6; i++) await pen("mouseMoved", 700 + i * 15, 600);
      await pen("mouseReleased", 790, 600);
      await frames(page);
      check((await count()) === 9, `${label} : un trait au stylet`);
      const cam = await attr(page, "data-camera");
      const finger = async () => {
        const send = hands(cdp);
        await send("touchStart", [P([700, 650], 0)]);
        for (let i = 1; i <= 8; i++) await send("touchMove", [P([700 + i * 10, 650 + i * 6], 0)]);
        await send("touchEnd", []);
        await page.waitForTimeout(200);
      };
      await finger();
      check((await attr(page, "data-camera")) === cam && (await count()) === 9, `${label} : un doigt après le stylet : l'encre reste en place, rien n'est tracé`);
      const notice = page.locator(".rb-annot-notice");
      check((await notice.innerText()).includes("Écrire au doigt"), `${label} : avis « ${(await notice.innerText()).replace(/\s+/g, " ")} »`);
      if (!avant) check((await notice.locator("button").boundingBox()).height >= 48, `${label} : le bouton de l'avis fait 48 px`);
      await shot(page, `annotation-${opaque ? "figee" : "vivante"}-avis`);
      await two(page, cdp, [[700, 650], [800, 650]], [[640, 620], [900, 620]]);
      check((await attr(page, "data-camera")) === cam && (await lastView()).acting == null, `${label} : deux doigts : l'encre reste en place, Main ne s'allume pas`);
      await page.mouse.move(700, 600);
      await page.mouse.wheel(0, 120);
      await frames(page);
      check(((await attr(page, "data-camera")) === cam) === !opaque, `${label} : la molette ${opaque ? "défile, le fond avec l'encre" : "ne décale pas l'encre"}`);
      if (!opaque && !avant) {
        await tapAt(page, ...(await notice.locator("button").boundingBox().then((b) => [b.x + b.width / 2, b.y + b.height / 2])));
        await finger();
        check((await count()) === 10 && (await notice.innerText()) === "", "annotation : « Écrire au doigt » : le doigt trace, l'avis ne revient pas");
        const send = hands(cdp);
        await send("touchStart", [P([900, 650], 0, 60)]);
        await page.waitForTimeout(300);
        check((await lastView()).acting === "eraser", "annotation : la paume est dite à la barre");
        await send("touchEnd", []);
        await page.waitForTimeout(100);
        check((await lastView()).acting === null, "annotation : la paume levée aussi");
      }
      await ctx.close();
    }
  },
  async captures() {
    if (!captures) return;
    await Promise.all(Object.entries(SIZES).map(async ([tag, size]) => {
      const s = await open(size);
      const { page, cdp } = s;
      await shot(page, `${tag}-1-avant`);
      const cam = await camera(page);
      await two(page, cdp, ...spread(await toScreen(page, AT.image), { gap: 60 * cam[0], d: [20, 40] }), { during: () => shot(page, `${tag}-2-objet-pendant`) });
      await shot(page, `${tag}-3-objet-apres`);
      await two(page, cdp, ...spread(await toScreen(page, AT.empty), { gap: 40, k: 1.3, turn: 0, d: [-30, 0] }), { during: async () => { await page.waitForTimeout(250); await shot(page, `${tag}-4-main-pendant`); } });
      await shot(page, `${tag}-5-main-apres`);
      await useTool(page, "doigt", "pen");
      const send = hands(cdp);
      const c = await toScreen(page, AT.empty);
      await send("touchStart", [P(c, 0, 60)]);
      await page.waitForTimeout(300);
      await shot(page, `${tag}-6-paume-pendant`);
      await send("touchEnd", []);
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
console.log(failed ? "Sélection à deux doigts : ÉCHEC" : "Sélection à deux doigts : OK");
process.exit(failed ? 1 : 0);
