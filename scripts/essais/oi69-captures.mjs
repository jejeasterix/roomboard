#!/usr/bin/env node
// Captures OI69 (chapitre 9, « Intégration HTML ») : dix vues, deux tailles, deviceScaleFactor 2, pour la critique du rendu.
// Application construite (apps/web/dist) servie avec la CSP de la coque ; sites simulés par `page.route`, rien ne sort.
// Usage : node scripts/essais/oi69-captures.mjs [--dist <build>] [--out <dossier>] [--only bureau|ipad]
// Écrit docs/design/captures/integration-html/{bureau,ipad}-NN-….png. Code de sortie : 0, 1 échec, 2 outil absent.
import { spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { addCodeButton, DIST, ROOT, blocCsp, clickItem, coqueCsp, frames, item, loadPlaywright, serve } from "./commun.mjs";
import { press, tapAt } from "./gestes.mjs";
import { FALSE_MARK, boardWithWeb } from "./fabriques/web.mjs";

const argv = process.argv.slice(2);
const arg = (n, d) => (argv.includes(n) ? argv[argv.indexOf(n) + 1] : d);
const dist = arg("--dist", DIST);
const OUT = arg("--out", join(ROOT, "docs", "design", "captures", "integration-html"));
const only = arg("--only", null);
const vues = arg("--vues", null); // « oi69 » : seulement S5 (tableau + PDF) et l'Aide, dans docs/design/captures/oi69
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const SIZES = [
  ["bureau", { width: 1440, height: 900 }],
  ["ipad", { width: 820, height: 1180 }],
].filter(([n]) => !only || n === only);

const COURS = `<!doctype html><meta charset="utf-8"><title>Les fractions</title>
<body style="font:20px/1.5 Georgia,serif;margin:0;background:#fffdf7;color:#222"><header style="background:#2f5d8a;color:#fff;padding:18px 28px"><h1 style="margin:0;font-size:30px">Les fractions en quatrième</h1></header>
<main style="padding:20px 28px"><h2>1. Additionner deux fractions</h2><p>Pour additionner deux fractions, on les met d'abord au même dénominateur, puis on additionne les numérateurs.</p>
<p style="background:#e8f0fa;padding:12px;border-left:6px solid #2f5d8a">Exemple : 1/2 + 1/3 = 3/6 + 2/6 = 5/6</p><h2>2. Simplifier</h2><p>On divise le numérateur et le dénominateur par le même nombre entier non nul.</p></main>`;
const VIDEO = `<!doctype html><meta charset="utf-8"><title>Vidéo</title><body style="margin:0;background:#111;color:#fff;font:18px sans-serif;display:grid;place-items:center;height:100vh"><div style="text-align:center"><div style="width:96px;height:96px;border-radius:50%;background:#e62117;display:grid;place-items:center;margin:auto"><div style="border-left:36px solid #fff;border-top:22px solid transparent;border-bottom:22px solid transparent;margin-left:10px"></div></div><p>Le théorème de Pythagore en 3 minutes</p></div>`;
const SITES = {
  "exemple.test": () => ({ status: 200, contentType: "text/html", body: COURS }),
  "www.youtube-nocookie.com": () => ({ status: 200, contentType: "text/html", body: VIDEO }),
};
const YT_CODE = '<iframe width="640" height="360" src="https://www.youtube.com/embed/abc123?start=5"></iframe>';
const CODE_HTML = '<h1>Compteur</h1><p>Touche le bouton : un point à chaque fois.</p><button id="b" type="button">0</button>';
const CODE_CSS = "body{font-family:sans-serif;text-align:center;background:#f4f1ff}button{color:#fff;background:#6044eb;border:0;border-radius:16px;font-size:36px;min-width:120px;min-height:72px}";
const CODE_JS = 'let n=0;const b=document.getElementById("b");b.addEventListener("click",()=>{n+=1;b.textContent=String(n)})';
const BAND = "#stage .rb-web-band";

async function newCtx(browser, base, viewport) {
  const ctx = await browser.newContext({ viewport, deviceScaleFactor: 2, hasTouch: true, acceptDownloads: true, locale: "fr-FR" });
  await ctx.route("**/*", (route) => {
    const u = new URL(route.request().url());
    if (u.hostname === "127.0.0.1") return route.continue();
    const s = SITES[u.hostname];
    return s ? route.fulfill(s()) : route.abort();
  });
  return ctx;
}
async function fresh(ctx, base) {
  const page = await ctx.newPage();
  page.on("dialog", (d) => void d.dismiss());
  await page.goto(`${base}/?fichiers=repli`);
  await page.waitForSelector('#stage[data-ready="1"]', { timeout: 30000 });
  await frames(page);
  return page;
}
const rows = async (page) => JSON.parse((await page.getAttribute("#stage", "data-web")) || "[]");
async function until(fn, ms, what) {
  const end = Date.now() + ms;
  for (;;) {
    let v = null;
    try { v = await fn(); } catch { /* cadre recréé : on relit */ }
    if (v) return v;
    if (Date.now() > end) throw new Error(`délai : ${what}`);
    await wait(100);
  }
}
const stateIs = (page, s) => until(async () => (await rows(page)).some((r) => r.state === s), 15000, `état ${s}`);
async function pressItem(page, id) {
  const sel = item(id);
  const list = page.locator(`[data-menu-list]:has(${sel})`);
  if ((await list.count()) > 0 && !(await list.first().isVisible())) {
    await page.click(`[data-toolbar]:has(${sel}) [data-menu-toggle]`);
    await list.first().waitFor({ state: "visible", timeout: 15000 });
  }
  await press(page, "doigt", sel);
}
async function openTool(page, tool, sheet) {
  await pressItem(page, "class-tools");
  await page.waitForSelector("[data-class-tools]", { timeout: 15000 });
  await press(page, "doigt", `[data-class-tools] [data-class-tool="${tool}"]`);
  await page.waitForSelector(sheet, { timeout: 15000 });
}
async function fillTap(page, sel, text) {
  const b = await page.locator(sel).boundingBox();
  await tapAt(page, b.x + b.width / 2, b.y + b.height / 2);
  await page.fill(sel, text);
}
async function placePage(page, text) {
  await openTool(page, "web-page", "[data-web-sheet]");
  await fillTap(page, "#rb-web-field", text);
  await press(page, "doigt", "[data-web-place]");
  await page.waitForSelector("[data-web-sheet]", { state: "detached", timeout: 10000 });
  await frames(page);
}
async function deselect(page) {
  await page.keyboard.press("Escape");
  const b = await page.locator("#stage").boundingBox();
  for (let i = 0; i < 6 && (await page.getAttribute("#stage", "data-selection")) !== "0"; i++) {
    await tapAt(page, b.x + 40, b.y + b.height - 60);
    await wait(300);
  }
  await pressItem(page, "select"); // l'outil Sélection : le panneau « Trait » du stylo ne cache plus la page
  await frames(page);
}
const shot = async (page, size, name) => {
  await wait(700);
  await page.screenshot({ path: join(OUT, `${size}-${name}.png`) });
  console.log(`OI69 captures · ${size}-${name}.png`);
};
async function focusApp(page) {
  await page.evaluate(() => { const s = document.querySelector("#stage"); if (!s.hasAttribute("tabindex")) s.setAttribute("tabindex", "-1"); s.focus(); });
}
async function saveBoard(page, file) {
  await focusApp(page);
  const dl = page.waitForEvent("download");
  await page.keyboard.press("ControlOrMeta+s");
  await (await dl).saveAs(file);
  return readFileSync(file);
}
async function openFile(page, dir, name, bytes) {
  const file = join(dir, name);
  writeFileSync(file, bytes);
  await focusApp(page);
  const chooser = page.waitForEvent("filechooser");
  await page.keyboard.press("ControlOrMeta+o");
  await (await chooser).setFiles(file);
  await until(async () => (await rows(page)).length === 1, 15000, `${name} ouvert`);
  await frames(page);
}
async function writeBlock(page) {
  await addCodeButton(page);
  await press(page, "doigt", item("code-block"));
  await page.waitForSelector("[data-code-sheet]", { timeout: 15000 });
  await fillTap(page, "#rb-code-html", CODE_HTML);
  await fillTap(page, "#rb-code-css", CODE_CSS);
  await fillTap(page, "#rb-code-js", CODE_JS);
  await until(async () => { const h = await page.$("[data-code-sheet] .rb-code-frame"); const f = h && (await h.contentFrame()); return f && (await f.locator("#b").count()) === 1; }, 10000, "aperçu");
}
async function step(label, fn) {
  try { await fn(); } catch (e) { console.log(`OI69 captures · ECHEC ${label} : ${e instanceof Error ? e.message : e}`); failed.push(label); }
}
const failed = [];

async function runSize(browser, base, size, viewport) {
  const ctx = await newCtx(browser, base, viewport);
  const dir = mkdtempSync(join(tmpdir(), "oi69-capt-"));
  let codeBoard = null;
  let pageBoard = null;
  let p;
  // 1, 2 : feuille puis page posée
  await step(`${size} 1-2`, async () => {
    p = await fresh(ctx, base);
    await openTool(p, "web-page", "[data-web-sheet]");
    await fillTap(p, "#rb-web-field", "https://exemple.test/cours/fractions");
    await shot(p, size, "01-feuille-page-web");
    await press(p, "doigt", "[data-web-place]");
    await p.waitForSelector("[data-web-sheet]", { state: "detached", timeout: 10000 });
    await stateIs(p, "cadre");
    await deselect(p);
    await shot(p, size, "02-page-posee");
    pageBoard = await saveBoard(p, join(dir, "base-page.roomboard"));
    await p.close();
  });
  // 3 : site qui refuse (hôte connu : carte dès la pose)
  await step(`${size} 3`, async () => {
    p = await fresh(ctx, base);
    await placePage(p, "https://github.com/");
    await stateIs(p, "carte");
    await deselect(p);
    await shot(p, size, "03-site-refuse-carte");
    await p.close();
  });
  // 5 : code d'intégration YouTube
  await step(`${size} 5`, async () => {
    p = await fresh(ctx, base);
    await placePage(p, YT_CODE);
    await stateIs(p, "cadre");
    await deselect(p);
    await shot(p, size, "05-code-integration-youtube");
    await p.close();
  });
  // 6, 7 : éditeur puis bloc posé
  await step(`${size} 6-7`, async () => {
    p = await fresh(ctx, base);
    await writeBlock(p);
    await shot(p, size, "06-editeur-bloc-de-code");
    await press(p, "doigt", "[data-code-submit]");
    await p.waitForSelector("[data-code-sheet]", { state: "detached", timeout: 10000 });
    await stateIs(p, "actif");
    await deselect(p);
    if (!(await rows(p)).some((r) => r.active)) await press(p, "doigt", `${BAND} [aria-label="Utiliser le bloc"]`);
    await until(async () => (await rows(p)).some((r) => r.active), 8000, "bloc actif");
    await shot(p, size, "07-bloc-pose-actif");
    codeBoard = await saveBoard(p, join(dir, "base-code.roomboard"));
    await p.close();
  });
  // 8 : bloc reçu en pause
  await step(`${size} 8`, async () => {
    p = await fresh(ctx, base);
    await openFile(p, dir, "recu-bloc.roomboard", boardWithWeb(codeBoard, [{ content: { v: 1, type: "code", html: CODE_HTML, css: CODE_CSS, js: CODE_JS, settings: [], mark: FALSE_MARK } }]));
    await until(async () => (await p.locator("#stage .rb-web-note").allTextContents()).some((t) => /pause/.test(t)), 10000, "note pause");
    await deselect(p);
    await shot(p, size, "08-bloc-recu-en-pause");
    await p.close();
  });
  // 4 : page reçue
  await step(`${size} 4`, async () => {
    p = await fresh(ctx, base);
    await openFile(p, dir, "recu-page.roomboard", boardWithWeb(pageBoard, [{ content: { v: 1, type: "page", url: "https://exemple.test/cours/fractions", title: "Les fractions en quatrième", mark: FALSE_MARK } }]));
    await stateIs(p, "carte");
    await deselect(p);
    await shot(p, size, "04-page-recue-carte");
    await press(p, "doigt", `${BAND} [aria-label="Afficher la page reçue"]`);
    await shot(p, size, "04b-page-recue-avertissement");
    await p.close();
  });
  // 9 : aide
  await step(`${size} 9`, async () => {
    p = await fresh(ctx, base);
    await focusApp(p);
    await p.keyboard.press("?");
    await p.waitForSelector("[data-group='Pages web et blocs de code']", { timeout: 10000 });
    await p.locator("[data-group='Pages web et blocs de code']").scrollIntoViewIfNeeded();
    await shot(p, size, "09-aide-pages-web-et-blocs");
    await p.close();
  });
  // 10 : encre sur page au repos
  await step(`${size} 10`, async () => {
    p = await fresh(ctx, base);
    await placePage(p, "https://exemple.test/cours/fractions");
    await stateIs(p, "cadre");
    await deselect(p);
    if ((await rows(p))[0].active) await press(p, "doigt", `${BAND} [aria-label="Revenir au tableau"]`);
    await until(async () => !(await rows(p))[0].active, 5000, "page au repos");
    await pressItem(p, "pen");
    const r = await p.locator("#stage .rb-web-host iframe").boundingBox();
    const cdp = await ctx.newCDPSession(p);
    const pts = [];
    for (let i = 0; i <= 40; i++) pts.push({ x: Math.round(r.x + r.width * (0.12 + 0.7 * (i / 40))), y: Math.round(r.y + r.height * (0.62 + 0.05 * Math.sin(i / 3))) });
    await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [pts[0]] });
    for (const q of pts.slice(1)) await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [q] });
    await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    await wait(400);
    await frames(p);
    await shot(p, size, "10-encre-sur-page-au-repos");
    await p.close();
  });
  await ctx.close();
}

/** OI69 : S5 (une page web, une page venue d'ailleurs en carte, un bloc de code ; puis le PDF exporté) et l'Aide. */
async function runOi69(browser, base, size, viewport) {
  const ctx = await newCtx(browser, base, viewport);
  const dir = mkdtempSync(join(tmpdir(), "oi69-s5-"));
  let p;
  await step(`${size} s5`, async () => {
    p = await fresh(ctx, base);
    const addPage = async (n) => {
      await clickItem(p, "page-add");
      await until(async () => (await p.getAttribute("#stage", "data-page")) === `${n}/${n}`, 8000, `page ${n}`);
      await frames(p);
    };
    await placePage(p, "https://exemple.test/cours/fractions");
    await stateIs(p, "cadre");
    await deselect(p);
    await shot(p, size, "s5-1-page-web");
    await addPage(2);
    await placePage(p, "https://github.com/");
    await stateIs(p, "carte");
    await deselect(p);
    await shot(p, size, "s5-2-carte-page-d-ailleurs");
    await addPage(3);
    await writeBlock(p);
    await press(p, "doigt", "[data-code-submit]");
    await p.waitForSelector("[data-code-sheet]", { state: "detached", timeout: 10000 });
    await stateIs(p, "actif");
    await deselect(p);
    await shot(p, size, "s5-3-bloc-de-code");
    await focusApp(p);
    const dl = p.waitForEvent("download");
    await clickItem(p, "export-pdf");
    const pdf = join(dir, "s5.pdf");
    await (await dl).saveAs(pdf);
    for (const n of [1, 2, 3]) {
      const root = join(dir, `pdf-${n}`);
      const r = spawnSync("pdftoppm", ["-r", "110", "-f", String(n), "-l", String(n), "-png", "-singlefile", pdf, root], { encoding: "utf8" });
      if (r.status !== 0) throw new Error(`pdftoppm : ${r.stderr.slice(0, 200)}`);
      renameSync(`${root}.png`, join(OUT, `${size}-s5-pdf-page-${n}.png`));
      console.log(`OI69 captures · ${size}-s5-pdf-page-${n}.png`);
    }
    await p.close();
  });
  await step(`${size} aide`, async () => {
    p = await fresh(ctx, base);
    await focusApp(p);
    await p.keyboard.press("?");
    await p.waitForSelector("[data-group='Pages web et blocs de code']", { timeout: 10000 });
    await shot(p, size, "aide-ouverte");
    await p.locator("[data-group='Pages web et blocs de code']").scrollIntoViewIfNeeded();
    await wait(300);
    await p.evaluate(() => { const g = document.querySelector("[data-group='Pages web et blocs de code']"); g.scrollIntoView({ block: "start" }); });
    await shot(p, size, "aide-pages-web-et-blocs");
    await p.close();
  });
  await ctx.close();
}

async function main() {
  if (!existsSync(join(dist, "bloc-hote.html"))) { console.error("OI69 captures : build absent"); return 1; }
  const pw = await loadPlaywright();
  if (!pw) { console.error("OI69 captures : Playwright introuvable"); return 2; }
  const server = await serve({
    dist,
    headers: { "content-security-policy": coqueCsp() },
    headersFor: (p) => (p === "/bloc-hote.html" ? { "content-security-policy": blocCsp(), "content-type": "text/html; charset=utf-8" } : null),
  });
  let browser = null;
  try {
    const base = `http://127.0.0.1:${server.address().port}`;
    browser = await pw.chromium.launch({ args: ["--no-sandbox"] });
    for (const [size, vp] of SIZES) await (vues === "oi69" ? runOi69 : runSize)(browser, base, size, vp);
    return failed.length ? 1 : 0;
  } finally {
    await Promise.race([browser?.close(), wait(8000)]).catch(() => undefined);
    server.close();
  }
}
process.exitCode = await main();
process.exit(process.exitCode);
