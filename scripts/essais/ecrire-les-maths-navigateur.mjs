#!/usr/bin/env node
// OH46 : écrire les maths (cadrage docs/plans/oh46-maths-cadrage.md, S1 à S6). Application construite servie en local,
// Chromium sans tête, `deviceScaleFactor` 2, bureau 1 280 × 800 et iPad 820 × 1 180 ; au doigt (CDP touch, pointeur
// « touch ») d'abord, au clavier ensuite. Exposant et indice lus dans les pixels (colonnes d'encre) puis dans le fichier
// enregistré (`roomboard state`) et dans le PDF exporté ; rangée de symboles et calculatrice mesurées (touches ≥ 48 px,
// ≥ 64 px pour la calculatrice). `--captures <dossier>` : captures 2x ; `--avant` (avec `--dist` sur la construction de
// départ) : captures « avant » seules, sans aucune vérification des nouveautés.
// Code de sortie : 0 réussi, 1 échec, 2 outil absent.
// Usage : node scripts/essais/ecrire-les-maths-navigateur.mjs [--dist <build>] [--captures <dossier>] [--avant]
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawnSync } from "node:child_process";
import { deepStrictEqual } from "node:assert";
import { Echec, DIST, MARGE_MIN_PRINCIPAL, ROOT, dropFile, frames, item, loadPlaywright, serve, stageBox, stageMouse } from "./commun.mjs";
import { BIN, newPage, press, readState, saved, tapAt, touchDrag, waitAttr } from "./gestes.mjs";
import { readLibs, readPdf } from "./fabriques/pdf.mjs";

const argv = process.argv.slice(2);
const flag = (name) => { const i = argv.indexOf(name); return i < 0 ? undefined : argv[i + 1]; };
const dist = flag("--dist");
const captures = flag("--captures");
const avant = argv.includes("--avant");
const pw = await loadPlaywright();
if (!pw) { console.error("Playwright absent (cache npx)"); process.exit(2); }
if (captures) mkdirSync(captures, { recursive: true });
const tmp = mkdtempSync(join(tmpdir(), "ecrire-les-maths-"));
const server = await serve(dist ? { dist } : {});
const base = `http://127.0.0.1:${server.address().port}`;
const browser = await pw.chromium.launch({ args: ["--no-sandbox", "--disable-lcd-text", "--force-color-profile=srgb"] });
const web = createRequire(join(ROOT, "apps", "web", "package.json"));
const DESK = { width: 1280, height: 800 };
const IPAD = { width: 820, height: 1180 };
const TEXT_AT_DESK = [640, 300];
const TEXT_AT_IPAD = [400, 420];
const NNBSP = " ";
let failed = false;
const check = (cond, msg) => { if (!cond) throw new Echec(`échec — ${msg}`); console.log(`ok — ${msg}`); };
const lire = (label, v) => console.log(`lu — ${label}=${v}`);
const near = (a, b, tol) => Math.abs(a - b) <= tol;
const r2 = (n) => Math.round(n * 100) / 100;

const shot = async (page, name, clip) => {
  if (!captures) return;
  await page.screenshot({ path: join(captures, `${name}.png`), animations: "disabled", caret: "hide", ...(clip ? { clip } : {}) });
  console.log(`capture : ${join(captures, `${name}.png`)}`);
};
async function scenario(name, size, run, opts = {}) {
  // OT37 (C18) : les symboles attendent « √ » ; ces scénarios jugent la rangée ouverte (choix gardé sur l'appareil).
  const s = await newPage(browser, base, { scale: 2, size, ...opts, init: () => window.localStorage.setItem("roomboard.symboles-maths", "oui") });
  try {
    await run(s);
    check(s.errors.length === 0, `${name} : aucune erreur dans la page${s.errors.length ? ` (${s.errors.join(" | ")})` : ""}`);
  } finally {
    await s.ctx.close();
  }
}

// --- Lectures et gestes ----------------------------------------------------------------------------------------------
/** Glisse la rangée au doigt (pas de 120 px) jusqu'à voir la touche `char` entière. */
async function showSymbol(page, cdp, char) {
  const off = () => page.evaluate((c) => { const r = document.querySelector("[data-math-symbols]").getBoundingClientRect(); const e = document.querySelector(`[data-math-symbol="${c}"]`).getBoundingClientRect(); return e.left < r.left - 0.5 ? -1 : e.right > r.right + 0.5 ? 1 : 0; }, char);
  for (let k = 0; k < 12 && (await off()) !== 0; k++) {
    const dir = await off();
    const r = await rect(page, "[data-math-symbols]");
    const y = r.y + r.height / 2; const cx = r.x + r.width / 2;
    await touchDrag(page, cdp, await toStage(page, [cx + dir * 60, y]), await toStage(page, [cx - dir * 60, y]));
  }
  check((await off()) === 0, `S3 ipad : glissée au doigt, la rangée amène « ${char} » dans sa vue`);
}
/** La rangée de symboles ne recouvre pas le panneau d'options déplié (iPad : panneau à gauche, texte à droite). */
async function noPanelCover(page, label) {
  const r = await rect(page, "[data-math-symbols]");
  const o = (await page.locator("[data-options]").count()) > 0 ? await rect(page, "[data-options]") : null;
  const clear = o === null || o.width === 0 || r.x >= o.x + o.width - 0.5 || r.x + r.width <= o.x + 0.5 || r.y >= o.y + o.height - 0.5 || r.y + r.height <= o.y + 0.5;
  check(clear, `${label} : la rangée ne couvre pas le panneau d'options${o ? ` (rangée ${r2(r.x)}..${r2(r.x + r.width)}, panneau ${r2(o.x)}..${r2(o.x + o.width)})` : ""}`);
}
const rect = (page, sel) => page.locator(sel).first().boundingBox();
const centerOf = async (page, sel) => { const b = await rect(page, sel); return [b.x + b.width / 2, b.y + b.height / 2]; };
const tapSel = async (page, sel) => { await page.locator(sel).first().waitFor({ state: "visible", timeout: 15000 }); await tapAt(page, ...(await centerOf(page, sel))); };
const stageTap = async (page, at) => { const b = await stageBox(page, 0); await tapAt(page, b.x + at[0], b.y + at[1]); };
const toStage = async (page, p) => { const b = await stageBox(page, 0); return [p[0] - b.x, p[1] - b.y]; };
const zoneOpen = (page) => page.$eval("#texte-edition", (a) => !a.hidden && document.activeElement === a);
const zoneText = (page) => page.$eval("#texte-edition", (a) => a.textContent ?? "");
const elementsCount = async (page) => Number((await page.getAttribute("#stage", "data-elements")) ?? "0");
const cameraOf = async (page) => (await page.getAttribute("#stage", "data-camera")).split(",").map(Number);
const wait = (page, ms) => page.waitForTimeout(ms);
const texts = [];
const readWords = async (page, sels) => texts.push(await page.evaluate((s) => [...document.querySelectorAll(s)].map((e) => `${e.textContent ?? ""} ${e.getAttribute("aria-label") ?? ""} ${[...e.querySelectorAll("[aria-label]")].map((x) => x.getAttribute("aria-label")).join(" ")}`).join(" | "), sels));
/** Ouvre la boîte « Outils de classe », onglet Maths. */
const openMathsTab = async (page) => {
  await press(page, "doigt", item("class-tools"));
  await page.locator("[data-class-tools]").waitFor({ state: "visible", timeout: 15000 });
  await tapSel(page, '[data-class-tab="maths"]');
  await page.locator('[data-class-tab="maths"][aria-selected="true"]').waitFor({ timeout: 15000 });
  await frames(page);
};
/** Outil Texte au doigt, saisie ouverte en `at` (px de la scène). */
const openZone = async (page, at) => {
  await press(page, "doigt", item("text"));
  await stageTap(page, at);
  await page.waitForFunction(() => { const a = document.querySelector("#texte-edition"); return a && !a.hidden && document.activeElement === a; }, null, { timeout: 15000 });
  await frames(page);
};
/** Groupes de colonnes d'encre (gris foncé, peu saturé) d'une capture : [{x0, x1, top, bottom}] en pixels de l'appareil. */
const inkGroups = async (page, clip) => {
  const png = await page.screenshot({ clip, animations: "disabled", caret: "hide", scale: "device" });
  return page.evaluate(async (b64) => {
    const img = new Image();
    img.src = `data:image/png;base64,${b64}`;
    await img.decode();
    const c = document.createElement("canvas");
    c.width = img.naturalWidth; c.height = img.naturalHeight;
    const g = c.getContext("2d", { willReadFrequently: true });
    g.drawImage(img, 0, 0);
    const { data, width, height } = g.getImageData(0, 0, c.width, c.height);
    const ink = (x, y) => { const i = (y * width + x) * 4; const r = data[i], gg = data[i + 1], b = data[i + 2]; return r < 128 && gg < 128 && b < 128 && Math.max(r, gg, b) - Math.min(r, gg, b) < 40; };
    const cols = [];
    for (let x = 0; x < width; x++) { let top = -1, bottom = -1; for (let y = 0; y < height; y++) if (ink(x, y)) { if (top < 0) top = y; bottom = y; } cols.push(top < 0 ? null : [top, bottom]); }
    const groups = [];
    for (let x = 0; x < width; x++) {
      if (cols[x] === null) continue;
      const last = groups[groups.length - 1];
      if (last && last.x1 === x - 1) { last.x1 = x; last.top = Math.min(last.top, cols[x][0]); last.bottom = Math.max(last.bottom, cols[x][1]); }
      else groups.push({ x0: x, x1: x, top: cols[x][0], bottom: cols[x][1] });
    }
    return groups;
  }, png.toString("base64"));
};
const spansOf = (els) => els.filter((e) => e.kind === "text").flatMap((e) => e.text.spans.map((s) => [s.text, s.attrs?.script ?? null]));

try {
  if (avant) {
    // --- Captures « avant » : construction de départ, aucune nouveauté vérifiée ---
    for (const [label, size, at] of [["bureau", DESK, TEXT_AT_DESK], ["ipad", IPAD, TEXT_AT_IPAD]]) {
      await scenario(`avant-${label}`, size, async ({ page }) => {
        await openZone(page, at);
        await page.keyboard.type("x2");
        await frames(page);
        await shot(page, `avant-texte-${label}`);
        await page.keyboard.press("Escape");
        await page.keyboard.press("Escape");
        await openMathsTab(page);
        await shot(page, `avant-maths-${label}`);
      });
    }
  } else {
    // --- S1 : exposant au doigt (bureau) ---
    await scenario("S1", DESK, async ({ page }) => {
      const at = TEXT_AT_DESK;
      await openZone(page, at);
      check(true, "S1 : outil Texte, saisie ouverte au doigt");
      const sup = 'button[data-format="super"]';
      const sub = 'button[data-format="sub"]';
      const b1 = await rect(page, sup); const b2 = await rect(page, sub);
      lire("S1 x² (px)", `${r2(b1.width)}x${r2(b1.height)}`); lire("S1 x₂ (px)", `${r2(b2.width)}x${r2(b2.height)}`);
      check(b1.width >= 48 && b1.height >= 48 && b2.width >= 48 && b2.height >= 48, "S1 : x² et x₂ font au moins 48 × 48 px");
      await readWords(page, "[data-format]");
      await page.keyboard.type("x");
      await tapSel(page, sup);
      check((await page.getAttribute(sup, "aria-pressed")) === "true", "S1 : x² enfoncé après le toucher");
      await page.keyboard.type("2");
      await tapSel(page, sup);
      check((await page.getAttribute(sup, "aria-pressed")) !== "true", "S1 : x² relâché au second toucher");
      await page.keyboard.type("+ 1");
      await frames(page);
      check(await zoneOpen(page), "S1 : la zone garde le focus pendant les touchers de la rangée");
      await stageTap(page, [900, 600]);
      if (await page.$eval("#texte-edition", (a) => !a.hidden)) await page.keyboard.press("Escape");
      await waitAttr(page, "data-elements", "1");
      await wait(page, 300);
      const g = await inkGroups(page, { x: (await stageBox(page, 0)).x + at[0] - 6, y: (await stageBox(page, 0)).y + at[1] - 8, width: 220, height: 80 });
      lire("S1 groupes d'encre", JSON.stringify(g.map((q) => [q.x0, q.x1, q.top, q.bottom])));
      check(g.length === 4, `S1 : 4 groupes de colonnes d'encre (x, 2, +, 1) : ${g.length}`);
      const [gx, g2, , g1] = g;
      check(g2.top < gx.top, `S1 : le haut du 2 (${g2.top}) est au-dessus du haut du x (${gx.top})`);
      check(g2.bottom < gx.bottom - 4, `S1 : le bas du 2 (${g2.bottom}) est plus de 4 points de l'appareil au-dessus du bas du x (${gx.bottom})`);
      const h2 = g2.bottom - g2.top + 1; const h1 = g1.bottom - g1.top + 1;
      check(h2 < 0.8 * h1, `S1 : le 2 est plus petit que le 1 (${h2} < 0,8 × ${h1})`);
      await shot(page, "exposant-bureau", { x: (await stageBox(page, 0)).x + at[0] - 40, y: (await stageBox(page, 0)).y + at[1] - 40, width: 360, height: 150 });
      const s = await saved(page, tmp, "s1.roomboard");
      const spans = spansOf(s.elements);
      lire("S1 segments", JSON.stringify(spans));
      check(spans.some(([t, sc]) => t === "2" && sc === "super"), "S1 : le segment « 2 » porte script « super » dans le fichier enregistré");
      const pdf = join(tmp, "s1.pdf");
      const ex = spawnSync("node", [BIN, "export", s.file, pdf], { encoding: "utf8" });
      check(ex.status === 0, `S1 : export PDF : code ${ex.status}`);
      const back = await readPdf(readFileSync(pdf), await readLibs(web));
      const flat = (back.texts[0] ?? "").replace(/\s/g, "");
      lire("S1 texte du PDF", JSON.stringify(flat));
      check(flat.includes("x2+1"), "S1 : le texte du PDF, sans blancs, contient « x2+1 »");
    });

    // --- S2 : exposant et indice au clavier (bureau) ---
    await scenario("S2", DESK, async ({ page }) => {
      await page.evaluate(() => { window.__keys = []; window.addEventListener("keydown", (e) => window.__keys.push([e.key, e.ctrlKey, e.defaultPrevented])); });
      const mouse = stageMouse(page);
      await page.keyboard.press("t");
      await waitAttr(page, "data-tool", "text");
      await mouse.click(...TEXT_AT_DESK);
      await page.waitForFunction(() => { const a = document.querySelector("#texte-edition"); return a && !a.hidden && document.activeElement === a; }, null, { timeout: 15000 });
      for (const k of ["H", "Control+Equal", "2", "Control+Equal", "O", "Enter", "1", "0", "3", "Shift+ArrowLeft", "Control+Shift+Equal"]) { await page.keyboard.press(k); await frames(page); }
      check((await zoneText(page)) === "H2O\n103" || (await zoneText(page)).replace(/\s/g, "") === "H2O103", `S2 : texte de la zone « H2O / 103 » (${JSON.stringify(await zoneText(page))})`);
      await page.keyboard.press("Escape");
      await waitAttr(page, "data-elements", "1");
      const s = await saved(page, tmp, "s2.roomboard");
      const spans = spansOf(s.elements);
      lire("S2 segments", JSON.stringify(spans));
      const scripted = spans.filter(([, sc]) => sc !== null);
      check(JSON.stringify(scripted) === JSON.stringify([["2", "sub"], ["3", "super"]]), `S2 : « 2 » en indice et « 3 » en exposant, rien d'autre : ${JSON.stringify(scripted)}`);
      check(spans.map(([t]) => t).join("").replace(/\s/g, "") === "H2O103", "S2 : texte complet H2O103");
      const keys = await page.evaluate(() => window.__keys.filter(([k, ctrl]) => ctrl && (k === "=" || k === "+")));
      lire("S2 touches Ctrl+=", JSON.stringify(keys));
      check(keys.length === 3 && keys.every(([, , dp]) => dp === true), "S2 : les trois Ctrl+= et Ctrl+Maj+= de la saisie sont pris par la zone (defaultPrevented vrai)");
      await page.evaluate(() => { window.__keys.length = 0; (document.querySelector("#scene") ?? document.querySelector("#stage")).focus?.(); });
      check(!(await page.$eval("#texte-edition", (a) => !a.hidden)), "S2 : la zone de saisie est fermée");
      await page.keyboard.press("Control+Equal");
      const out = await page.evaluate(() => window.__keys.filter(([k, ctrl]) => ctrl && k === "="));
      check(out.length === 1 && out[0][2] === false, `S2 : hors saisie, Ctrl+= n'est pas pris par la page (zoom du navigateur intact) : ${JSON.stringify(out)}`);
    });

    // --- S3 : rangée de symboles, bureau puis iPad, doigt puis clavier ---
    for (const [label, size, at] of [["bureau", DESK, TEXT_AT_DESK], ["ipad", IPAD, TEXT_AT_IPAD]]) {
      await scenario(`S3-${label}`, size, async ({ page, cdp }) => {
        await openZone(page, at);
        const row = "[data-math-symbols]";
        await page.locator(row).waitFor({ state: "visible", timeout: 15000 });
        await wait(page, 200);
        await readWords(page, `${row},[data-format]`);
        const rr = await rect(page, row); const zr = await rect(page, "#texte-edition");
        lire(`S3 ${label} rangée`, `${r2(rr.x)},${r2(rr.y)} ${r2(rr.width)}x${r2(rr.height)} ; zone ${r2(zr.x)},${r2(zr.y)} ${r2(zr.width)}x${r2(zr.height)}`);
        check(rr.y + rr.height <= zr.y + 0.5 || rr.y >= zr.y + zr.height - 0.5, `S3 ${label} : la rangée ne couvre pas la zone de saisie (rangée ${r2(rr.y)}..${r2(rr.y + rr.height)}, zone ${r2(zr.y)}..${r2(zr.y + zr.height)})`);
        await noPanelCover(page, `S3 ${label}`);
        const sizes = await page.$$eval("[data-math-symbol]", (bs) => bs.map((b) => { const r = b.getBoundingClientRect(); return [r.width, r.height]; }));
        check(sizes.length === 16, `S3 ${label} : 16 symboles (${sizes.length})`);
        check(sizes.every(([w, h]) => w >= 48 && h >= 48), `S3 ${label} : chaque touche fait au moins 48 × 48 px (min ${r2(Math.min(...sizes.flat()))})`);
        await shot(page, `symboles-${label}`);
        if (label === "bureau") await shot(page, "texte-bureau");
        if (label === "ipad") {
          const over = await page.$eval(row, (r) => [r.scrollWidth, r.clientWidth]);
          check(over[0] > over[1], `S3 ipad : la rangée défile (scrollWidth ${over[0]} > clientWidth ${over[1]})`);
          const inside = async () => page.evaluate(() => { const r = document.querySelector("[data-math-symbols]").getBoundingClientRect(); const e = document.querySelector('[data-math-symbol="€"]').getBoundingClientRect(); return e.left >= r.left - 0.5 && e.right <= r.right + 0.5; });
          for (let k = 0; k < 6 && !(await inside()); k++) {
            const r = await rect(page, row);
            const y = r.y + r.height / 2;
            await touchDrag(page, cdp, await toStage(page, [r.x + r.width - 30, y]), await toStage(page, [r.x + 30, y]));
          }
          check(await inside(), "S3 ipad : glissée au doigt, la rangée amène « € » dans sa vue");
        }
        // Rangée raccourcie (iPad, panneau déplié) : chaque touche est amenée dans sa vue au doigt avant d'être touchée.
        if (label === "ipad") await showSymbol(page, cdp, "π");
        await tapSel(page, '[data-math-symbol="π"]');
        if (label === "ipad") await showSymbol(page, cdp, "≤");
        await tapSel(page, '[data-math-symbol="≤"]');
        check((await zoneText(page)).endsWith("π≤"), `S3 ${label} : toucher π puis ≤ : la zone finit par « π≤ » (${JSON.stringify(await zoneText(page))})`);
        check(await zoneOpen(page), `S3 ${label} : le focus reste dans la zone`);
        // Clavier : Ctrl+. arme, flèches, Entrée, Échap
        await page.keyboard.press("Control+Period");
        await frames(page);
        check((await page.getAttribute(row, "data-armed")) === "1", `S3 ${label} : Ctrl+. arme la rangée`);
        await page.keyboard.press("ArrowRight"); await page.keyboard.press("ArrowRight");
        await frames(page);
        check((await page.getAttribute("#texte-edition", "aria-activedescendant")) === "rb-math-symbol-1", `S3 ${label} : deux flèches droite désignent la touche 1 (aria-activedescendant)`);
        await page.keyboard.press("Enter");
        await frames(page);
        check((await zoneText(page)).endsWith("π≤÷"), `S3 ${label} : Entrée insère « ÷ » (${JSON.stringify(await zoneText(page))})`);
        check((await page.getAttribute(row, "data-armed")) === null, `S3 ${label} : Entrée désarme la rangée (le curseur retrouve flèches et Entrée)`);
        await page.keyboard.press("Control+Period");
        await frames(page);
        check((await page.getAttribute(row, "data-armed")) === "1", `S3 ${label} : Ctrl+. réarme la rangée`);
        await page.keyboard.press("Escape");
        await frames(page);
        check((await page.getAttribute(row, "data-armed")) === null && (await page.getAttribute("#texte-edition", "aria-activedescendant")) === null, `S3 ${label} : un premier Échap désarme la rangée`);
        check(await zoneOpen(page), `S3 ${label} : la zone est toujours ouverte après le premier Échap (rien n'est validé)`);
        await page.keyboard.press("Escape");
        await frames(page);
        check(!(await page.$eval("#texte-edition", (a) => !a.hidden)) || (await page.$eval("[data-math-symbols]", (r) => r.hidden)), `S3 ${label} : un second Échap ferme la zone et la rangée`);
      });
    }
    // Capture de l'iPad dans l'état d'ouverture (panneau d'options déplié), comme « avant ».
    await scenario("S3-ipad-defaut", IPAD, async ({ page }) => {
      await openZone(page, TEXT_AT_IPAD);
      await page.locator("[data-math-symbols]").waitFor({ state: "visible", timeout: 15000 });
      await wait(page, 300);
      const rr = await rect(page, "[data-math-symbols]"); const zr = await rect(page, "#texte-edition");
      lire("S3 ipad panneau déplié : rangée / zone", `${r2(rr.y)}..${r2(rr.y + rr.height)} / ${r2(zr.y)}..${r2(zr.y + zr.height)}`);
      check(rr.y + rr.height <= zr.y + 0.5 || rr.y >= zr.y + zr.height - 0.5, "S3 ipad panneau déplié : la rangée ne couvre pas la zone de saisie");
      await shot(page, "texte-ipad");
    });
    // Clavier du système simulé : faux visualViewport, la rangée reste dans la partie visible (iPad)
    await scenario("S3-clavier", IPAD, async ({ page, ctx }) => {
      await ctx.addInitScript(() => {
        const vv = new EventTarget();
        Object.assign(vv, { width: window.innerWidth, height: window.innerHeight, offsetTop: 0, offsetLeft: 0, scale: 1, pageTop: 0, pageLeft: 0 });
        vv.__setHeight = (h) => { vv.height = h; vv.dispatchEvent(new Event("resize")); };
        Object.defineProperty(window, "visualViewport", { value: vv, configurable: true });
        window.__vv = vv;
      });
      await page.reload();
      await page.waitForSelector('#stage[data-ready="1"]', { timeout: 30000 });
      await frames(page);
      await openZone(page, [400, 700]);
      await page.locator("[data-math-symbols]").waitFor({ state: "visible", timeout: 15000 });
      const H = await page.evaluate(() => window.innerHeight);
      await page.evaluate((h) => window.__vv.__setHeight(h), H - 360);
      await wait(page, 300); await frames(page);
      const rr = await rect(page, "[data-math-symbols]"); const zr = await rect(page, "#texte-edition");
      lire("S3 clavier simulé", `rangée ${r2(rr.y)}..${r2(rr.y + rr.height)} ; limite ${H - 360} ; zone ${r2(zr.y)}..${r2(zr.y + zr.height)}`);
      check(rr.y >= 0 && rr.y + rr.height <= H - 360 + 0.5, `S3 clavier : la rangée reste entière au-dessus de ${H - 360} px (bas ${r2(rr.y + rr.height)})`);
      check(rr.y + rr.height <= zr.y + 0.5 || rr.y >= zr.y + zr.height - 0.5, "S3 clavier : la rangée ne coupe pas la zone de saisie");
      await noPanelCover(page, "S3 clavier");
      await shot(page, "symboles-ipad-clavier");
    });

    // --- S4 : calculatrice au doigt, bureau puis iPad ---
    for (const [label, size] of [["bureau", DESK], ["ipad", IPAD]]) {
      await scenario(`S4-${label}`, size, async ({ page, cdp }) => {
        await openMathsTab(page);
        await shot(page, `maths-${label}`);
        await readWords(page, "[data-class-tools]");
        await tapSel(page, '[data-class-tool="calculator"]');
        await page.locator("[data-calculator]").waitFor({ state: "visible", timeout: 15000 });
        await wait(page, 300);
        const keySizes = await page.$$eval("[data-calc-key]", (bs) => bs.map((b) => { const r = b.getBoundingClientRect(); return [r.width, r.height]; }));
        check(keySizes.length >= 20 && keySizes.every(([w, h]) => w >= 64 && h >= 64), `S4 ${label} : ${keySizes.length} touches de la calculatrice, chacune ≥ 64 × 64 px (min ${r2(Math.min(...keySizes.flat()))})`);
        await readWords(page, "[data-calculator]");
        for (const k of ["1", "2", "×", "7", "="]) await tapSel(page, `[data-calc-key="${k}"]`);
        check((await page.textContent("[data-calc-result]")) === "84", `S4 ${label} : 1 2 × 7 = donne « 84 » (${await page.textContent("[data-calc-result]")})`);
        await shot(page, `calculatrice-${label}`);
        // Glisser la barre
        const g0 = await rect(page, "[data-calculator]");
        const gc = await centerOf(page, "[data-calc-grip]");
        const gripSel = "[data-calc-grip]";
        // OJ7-R2 : la calculatrice seule s'ouvre au bord droit : le glisser va vers la gauche. OJ7-R3, OT35 : vers le bas :
        // lâchée sur la rangée du trait (vers le haut), elle glisserait à côté de la rangée.
        const dy = 80;
        const to = [gc[0] - 100, gc[1] + dy];
        void gripSel;
        await touchDrag(page, cdp, await toStage(page, gc), await toStage(page, to));
        const g1 = await rect(page, "[data-calculator]");
        lire(`S4 ${label} déplacement`, `${r2(g1.x - g0.x)},${r2(g1.y - g0.y)}`);
        check(near(g1.x - g0.x, -100, 2) && near(g1.y - g0.y, dy, 2), `S4 ${label} : glisser la barre de (-100, ${dy}) déplace la calculatrice à ±2 px`);
        // Glisser le calcul affiché sur la scène
        const n0 = await elementsCount(page);
        const P = size === DESK ? [600, 400] : [740, 1000];
        const dc = await centerOf(page, "[data-calc-display]");
        await touchDrag(page, cdp, await toStage(page, dc), P);
        await waitAttr(page, "data-elements", String(n0 + 1));
        check(true, `S4 ${label} : glisser le calcul sur la page ajoute un texte (${n0} → ${n0 + 1})`);
        const s = await saved(page, tmp, `s4-${label}.roomboard`);
        const t = s.elements.find((e) => e.kind === "text");
        lire(`S4 ${label} texte posé`, JSON.stringify(t?.text?.content));
        check(t?.text?.content === "12 × 7 = 84", `S4 ${label} : le texte posé dit « 12 × 7 = 84 »`);
        const [z, tx, ty] = await cameraOf(page);
        const cx = t.transform[4] + (t.text.boxWidth ?? 0) / 2; const cy = t.transform[5] + (t.text.boxHeight ?? 0) / 2;
        const wx = (P[0] - tx) / z; const wy = (P[1] - ty) / z;
        lire(`S4 ${label} centre du texte / point visé`, `${r2(cx)},${r2(cy)} / ${r2(wx)},${r2(wy)}`);
        check(near(cx, wx, 2) && near(cy, wy, 2), `S4 ${label} : le texte est centré sur le point visé à 2 unités près`);
        // Poser sur la page, puis annuler
        await tapSel(page, "[data-calc-place]");
        await waitAttr(page, "data-elements", String(n0 + 2));
        check((await attrSel(page)) !== "", `S4 ${label} : « Poser sur la page » ajoute un texte et le sélectionne (${await attrSel(page)})`);
        await page.keyboard.press("Control+z");
        await waitAttr(page, "data-elements", String(n0 + 1));
        check(true, `S4 ${label} : Ctrl+Z retire le texte posé`);
        // Erreur et décimaux
        await tapSel(page, '[data-calc-key="C"]');
        for (const k of ["1", "÷", "0", "="]) await tapSel(page, `[data-calc-key="${k}"]`);
        const msg = await page.textContent("[data-calc-result]");
        check(msg === "On ne peut pas diviser par zéro.", `S4 ${label} : 1 ÷ 0 = dit « On ne peut pas diviser par zéro. » (${msg})`);
        check(await page.$eval("[data-calc-place]", (b) => b.disabled), `S4 ${label} : « Poser sur la page » est désactivé sur une erreur`);
        await tapSel(page, '[data-calc-key="C"]');
        for (const k of ["0", ",", "1", "+", "0", ",", "2", "="]) await tapSel(page, `[data-calc-key="${k}"]`);
        const dec = await page.textContent("[data-calc-result]");
        check(dec === "0,3", `S4 ${label} : 0,1 + 0,2 = « 0,3 » (${dec})`);
      });
    }

    // --- S5 : calculatrice et Aide au clavier (bureau) ---
    await scenario("S5", DESK, async ({ page }) => {
      const result = () => page.textContent("[data-calc-result]");
      await page.keyboard.press("n");
      await page.locator("[data-calculator]").waitFor({ state: "visible", timeout: 15000 });
      check(await page.evaluate(() => document.querySelector("[data-calculator]").contains(document.activeElement)), "S5 : la touche N ouvre la calculatrice et lui donne le focus");
      await page.keyboard.type("(2+3)*4"); await page.keyboard.press("Enter"); await frames(page);
      check((await result()) === "20", `S5 : (2+3)*4 Entrée donne « 20 » (${await result()})`);
      await page.keyboard.press("Delete");
      await page.keyboard.type("r16"); await page.keyboard.press("Enter"); await frames(page);
      check((await result()) === "4", `S5 : r16 Entrée donne « 4 » (${await result()})`);
      await page.keyboard.press("Delete");
      await page.keyboard.type("2+"); await page.keyboard.press("Enter"); await frames(page);
      check((await result()) === "Le calcul n'est pas fini : il manque un nombre.", `S5 : 2+ Entrée dit que le calcul n'est pas fini (${await result()})`);
      await page.keyboard.press("Delete");
      await page.keyboard.type("2^10"); await page.keyboard.press("Enter"); await frames(page);
      check((await result()) === `1${NNBSP}024`, `S5 : 2^10 Entrée donne « 1 024 » (${JSON.stringify(await result())})`);
      const n0 = await elementsCount(page);
      await page.keyboard.press("Control+Enter");
      await waitAttr(page, "data-elements", String(n0 + 1));
      const s = await saved(page, tmp, "s5.roomboard");
      const t = s.elements.find((e) => e.kind === "text");
      lire("S5 texte posé", JSON.stringify(t?.text?.content));
      check(t?.text?.content === `2^10 = 1${NNBSP}024`, "S5 : Ctrl+Entrée pose « 2^10 = 1 024 » (espace insécable fine)");
      const b = await stageBox(page, 0);
      const [z, tx, ty] = await cameraOf(page);
      const cx = t.transform[4] + (t.text.boxWidth ?? 0) / 2; const cy = t.transform[5] + (t.text.boxHeight ?? 0) / 2;
      const wx = (b.width / 2 - tx) / z; const wy = (b.height / 2 - ty) / z;
      lire("S5 centre du texte / centre de la vue", `${r2(cx)},${r2(cy)} / ${r2(wx)},${r2(wy)}`);
      check(near(cx, wx, 2) && near(cy, wy, 2), "S5 : le texte posé est centré sur la vue à 2 unités près");
      // Tab jusqu'à la barre, flèches
      let tabs = 0;
      await page.locator("[data-calculator]").focus();
      while (tabs < 10 && !(await page.evaluate(() => document.activeElement?.hasAttribute("data-calc-grip")))) { await page.keyboard.press("Tab"); tabs++; }
      check(tabs <= 10 && (await page.evaluate(() => document.activeElement?.hasAttribute("data-calc-grip"))), `S5 : Tab atteint la barre de la calculatrice (${tabs} appuis)`);
      // OJ7-R2 : la calculatrice s'ouvre au bord droit : les flèches vont vers la gauche.
      const left0 = (await rect(page, "[data-calculator]")).x;
      for (let k = 0; k < 3; k++) await page.keyboard.press("ArrowLeft");
      await frames(page);
      const left1 = (await rect(page, "[data-calculator]")).x;
      check(near(left0 - left1, 48, 1), `S5 : trois flèches gauche déplacent la calculatrice de 48 px (${r2(left0 - left1)})`);
      await page.keyboard.press("Home");
      await frames(page);
      check(near((await rect(page, "[data-calculator]")).x, left0, 1), "S5 : Début remet la calculatrice à sa place");
      await page.keyboard.press("Escape");
      await frames(page);
      check((await page.locator("[data-calculator]").count()) === 0, "S5 : Échap ferme la calculatrice");
      check(await page.evaluate(() => !document.querySelector("[data-calculator]")?.contains(document.activeElement)), "S5 : le focus n'est plus dans la calculatrice");
      // Aide
      await page.evaluate(() => (document.activeElement instanceof HTMLElement ? document.activeElement.blur() : null));
      await page.keyboard.press("Shift+?");
      await page.locator('[data-group="Maths"]').waitFor({ state: "attached", timeout: 15000 });
      await page.locator('[data-group="Maths"]').scrollIntoViewIfNeeded();
      await frames(page);
      const help = await page.textContent('[data-group="Maths"]');
      for (const w of ["Exposant", "Indice", "Symbole", "Calculatrice"]) check(help.includes(w), `S5 : l'Aide, groupe Maths, dit « ${w} »`);
      await readWords(page, '[data-group="Maths"]');
      await shot(page, "aide-maths-bureau");
    });

    // --- S6 : un fichier d'avant, relu et réenregistré à l'identique ---
    await scenario("S6", DESK, async ({ page }) => {
      const fixture = join(ROOT, "crates", "roomboard-core", "tests", "fixtures", "socle-v1.roomboard");
      const bytes = readFileSync(fixture);
      await dropFile(page, "#stage", "socle-v1.roomboard", bytes, "application/x-roomboard");
      await page.waitForFunction(() => Number(document.querySelector("#stage")?.getAttribute("data-elements") ?? "0") > 0, null, { timeout: 20000 });
      await wait(page, 500);
      const s = await saved(page, tmp, "s6.roomboard");
      const before = readState(fixture);
      deepStrictEqual(s.elements, before);
      check(s.elements.length > 0, `S6 : le fichier d'avant, rouvert puis enregistré, donne le même état (${s.elements.length} éléments)`);
      check(!JSON.stringify(s.elements).includes('"script"'), "S6 : aucun segment ne porte « script »");
    });

    // --- Fin : taille du Wasm et vocabulaire ---
    const wasm = readdirSync(join(dist ?? DIST, "assets"), { recursive: true }).filter((f) => String(f).endsWith(".wasm")).sort();
    const sizes = wasm.map((f) => statSync(join(dist ?? DIST, "assets", String(f))).size);
    wasm.forEach((f, k) => lire(`wasm ${f}`, sizes[k]));
    const main = sizes.find((_, k) => String(wasm[k]).includes("roomboard_wasm_bg"));
    check(main !== undefined && main <= 1572864 - MARGE_MIN_PRINCIPAL, `module principal à 32 Ko au moins sous 1,5 Mo (${main} octets)`);
    const banned = JSON.parse(readFileSync(join(ROOT, "apps", "web", "vocabulaire-interdit.json"), "utf8"));
    const all = texts.join(" ");
    for (const b of banned) check(!new RegExp(`(?<![\\p{L}])(?:${b.forme})(?![\\p{L}])`, "iu").test(all), `vocabulaire : « ${b.mot} » n'est pas dans la rangée, la calculatrice, la boîte ni l'Aide`);
    check(!/latex|mathml/i.test(all), "vocabulaire : ni « LaTeX » ni « MathML » à l'écran");
  }
} catch (e) {
  failed = true;
  console.error(e instanceof Echec ? e.message : e);
} finally {
  await browser.close();
  server.close();
  rmSync(tmp, { recursive: true, force: true });
}
if (captures) console.log(`captures : ${readdirSync(captures).length} fichiers`);
console.log(failed ? "ecrire-les-maths-navigateur : ÉCHEC" : avant ? "ecrire-les-maths-navigateur (avant) : OK" : "ecrire-les-maths-navigateur : OK");
process.exit(failed ? 1 : 0);

async function attrSel(page) { return (await page.getAttribute("#stage", "data-selection")) ?? ""; }
