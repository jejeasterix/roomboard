#!/usr/bin/env node
// OH46 M4 : outil « Formule » (cadrage docs/plans/oh46-maths-cadrage.md, S7 et S8, #26 à #35, DA-3, DA-6). Application
// construite servie en local sous la CSP de la coque (`coqueCsp()`), Chromium sans tête, `deviceScaleFactor` 2, iPad
// 820 × 1 180 au doigt (CDP touch) puis bureau 1 280 × 800 au clavier. Toute requête hors de l'origine est refusée et
// relevée ; le réseau est coupé (`setOffline`) dès que l'éditeur est chargé. Prouve : rien de MathLive à l'ouverture de
// RoomBoard ni d'une page avec formule ; clavier de maths à trois onglets, touches ≥ 64 px ; polices servies par
// l'application ; formule posée en image qui porte sa source (relue par `roomboard state`) ; double toucher et Entrée la
// rouvrent ; une seule étape d'annulation ; export PDF : une image dans la page.
// `--captures <dossier>` : captures 2x (préfixe formule-). Code de sortie : 0 réussi, 1 échec, 2 outil absent.
// Usage : node scripts/essais/formule-navigateur.mjs [--dist <build>] [--captures <dossier>]
import { mkdirSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Echec, ROOT, clickItem, coqueCsp, dropFile, frames, inkIn, item, loadPlaywright, serve, stageBox } from "./commun.mjs";
import { doubleTouch, newPage, press, readState, saved, tapAt, waitAttr } from "./gestes.mjs";
import { readLibs, readPdf } from "./fabriques/pdf.mjs";

const argv = process.argv.slice(2);
const flag = (name) => { const i = argv.indexOf(name); return i < 0 ? undefined : argv[i + 1]; };
const dist = flag("--dist");
const captures = flag("--captures");
const pw = await loadPlaywright();
if (!pw) { console.error("Playwright absent (cache npx)"); process.exit(2); }
if (captures) mkdirSync(captures, { recursive: true });
const tmp = mkdtempSync(join(tmpdir(), "formule-"));
const server = await serve({ headers: { "content-security-policy": coqueCsp() }, ...(dist ? { dist } : {}) });
const base = `http://127.0.0.1:${server.address().port}`;
const browser = await pw.chromium.launch({ args: ["--no-sandbox", "--disable-lcd-text", "--force-color-profile=srgb"] });
const web = createRequire(join(ROOT, "apps", "web", "package.json"));
const DESK = { width: 1280, height: 800 };
const IPAD = { width: 820, height: 1180 };
const TABS = ["Nombres", "Fractions et racines", "Symboles"];
let failed = false;
const check = (cond, msg) => { if (!cond) throw new Echec(`échec — ${msg}`); console.log(`ok — ${msg}`); };
const lire = (label, v) => console.log(`lu — ${label}=${v}`);

const shot = async (page, name, clip) => {
  if (!captures) return;
  await page.screenshot({ path: join(captures, `${name}.png`), animations: "disabled", caret: "hide", ...(clip ? { clip } : {}) });
  console.log(`capture : ${join(captures, `${name}.png`)}`);
};

/** Page sous garde : toute requête hors de l'origine refusée et relevée ; requêtes de MathLive comptées. */
async function scenario(name, size, run) {
  const s = await newPage(browser, base, { scale: 2, size });
  const outside = [];
  const seen = [];
  await s.ctx.route("**/*", (route) => {
    const u = route.request().url();
    if (u.startsWith(base) || u.startsWith("blob:") || u.startsWith("data:")) return route.continue();
    outside.push(u);
    return route.abort();
  });
  s.page.on("request", (r) => seen.push(r.url()));
  s.outside = outside;
  s.mathlive = () => seen.filter((u) => /\/assets\/mathlive-[^/]*\.js$|\/mathlive\//.test(u));
  s.seen = seen;
  try {
    await run(s);
    // Une requête refusée hors ligne (réseau coupé exprès) s'écrit dans la console : seules les autres comptent.
    const errors = s.errors.filter((e) => !e.includes("ERR_INTERNET_DISCONNECTED"));
    check(errors.length === 0, `${name} : aucune erreur dans la page${errors.length ? ` (${errors.join(" | ")})` : ""}`);
    check(outside.length === 0, `${name} : aucune requête hors de l'origine${outside.length ? ` (${outside.join(" ")})` : ""}`);
  } finally {
    await s.ctx.close();
  }
}

// --- Lectures et gestes ----------------------------------------------------------------------------------------------
const centerOf = async (page, sel) => { const b = await page.locator(sel).first().boundingBox(); return [b.x + b.width / 2, b.y + b.height / 2]; };
const tapSel = async (page, sel) => { await page.locator(sel).first().waitFor({ state: "visible", timeout: 15000 }); await tapAt(page, ...(await centerOf(page, sel))); };
const elementsCount = async (page) => Number((await page.getAttribute("#stage", "data-elements")) ?? "0");
const openMathsTab = async (page) => {
  await press(page, "doigt", item("class-tools"));
  await page.locator("[data-class-tools]").waitFor({ state: "visible", timeout: 15000 });
  await tapSel(page, '[data-class-tab="maths"]');
  await page.locator('[data-class-tab="maths"][aria-selected="true"]').waitFor({ timeout: 15000 });
  await frames(page);
};
const editorReady = async (page) => {
  await page.locator('[data-formula][data-ready="1"]').waitFor({ state: "visible", timeout: 30000 });
  await page.waitForFunction(() => document.activeElement?.tagName === "MATH-FIELD", null, { timeout: 15000 }).catch(() => {
    throw new Echec("le champ de la formule n'a pas le focus");
  });
};
const editorGone = async (page) => {
  await page.locator("[data-formula]").waitFor({ state: "detached", timeout: 30000 }).catch(async () => {
    const toasts = await page.evaluate(() => [...document.querySelectorAll("[role='status'], [data-toast], .rb-toast")].map((e) => e.textContent).join(" | "));
    throw new Echec(`l'éditeur de formule ne se ferme pas (avis : ${toasts || "aucun"})`);
  });
};
const fieldValue = (page) => page.evaluate(() => document.querySelector("[data-formula] math-field")?.getValue("latex") ?? null);
/** Touche du calque visible du clavier de maths dont le texte vaut `t` (libellé rendu en formule : texte lu). */
const keyCenter = (page, t) => page.evaluate((t) => {
  const k = [...document.querySelectorAll(".MLK__layer.is-visible .MLK__keycap")].find((e) => e.textContent.replace(/\s+/g, "") === t);
  if (!k) return null;
  const r = k.getBoundingClientRect();
  return [r.x + r.width / 2, r.y + r.height / 2];
}, t);
const tapKey = async (page, t) => {
  const c = await keyCenter(page, t);
  if (c === null) throw new Echec(`touche du clavier de maths introuvable : ${t}`);
  await tapAt(page, ...c);
};
const tapTab = async (page, label) => {
  // Une barre d'onglets par disposition : la première boîte visible au libellé exact.
  const tabs = page.locator(".MLK__toolbar .left > div", { hasText: label });
  for (let i = 0; i < (await tabs.count()); i++) {
    const b = await tabs.nth(i).boundingBox();
    if (b !== null && b.width > 0 && b.height > 0 && (await tabs.nth(i).textContent()).trim() === label) {
      await tapAt(page, b.x + b.width / 2, b.y + b.height / 2);
      return;
    }
  }
  const seen = await page.evaluate(() => [...document.querySelectorAll(".MLK__toolbar .left > div")].map((e) => { const r = e.getBoundingClientRect(); return `${JSON.stringify(e.textContent)}@${Math.round(r.x)},${Math.round(r.y)},${Math.round(r.width)}x${Math.round(r.height)} ${e.className}`; }).join(" | "));
  throw new Echec(`onglet du clavier de maths introuvable : ${label} (${seen})`);
};
/** Onglets de la barre visible du clavier de maths (l'onglet montré compris). */
const visibleTabs = (page) => page.evaluate(() => [...document.querySelectorAll(".MLK__toolbar .left > div")].filter((e) => e.getBoundingClientRect().width > 0).map((e) => e.textContent.trim()));
const keySizes = (page) => page.evaluate(() => [...document.querySelectorAll(".MLK__layer.is-visible .MLK__keycap")].map((k) => { const r = k.getBoundingClientRect(); return [Math.round(r.width), Math.round(r.height)]; }));
const formulaOf = (els) => els.filter((e) => e.kind === "image" && typeof e.formula === "string");
/** Encre dans la boîte (px de la scène) de l'élément choisi, lue sur la toile. */
const inkAround = async (page, at, half = [90, 50]) => inkIn(page, [at[0] - half[0], at[1] - half[1], at[0] + half[0], at[1] + half[1]], { max: 450 });
/** Encre noire (couleur de la formule) sur toute la scène : la page est vide hors de la formule ; les poignées du choix
 *  (bleu marine) n'en sont pas. Le trait de fraction seul en donne peu : les chiffres manquants se voient (polices de
 *  l'image chargées après `decode()`, relevé à la fusion d'OH46 lot 2). */
const glyphInk = async (page) => { const b = await stageBox(page, 0); return inkIn(page, [0, 0, b.width, b.height], { rgb: [0, 0, 0], tol: 40 }); };

try {
  // --- S7 · Formule au doigt, iPad 820, réseau coupé ---------------------------------------------------------------
  let savedFile = null;
  await scenario("S7 iPad", IPAD, async ({ page, ctx, cdp, mathlive, seen }) => {
    check(mathlive().length === 0, `S7 : RoomBoard ouvert sans rien de MathLive (${seen.length} requêtes)`);
    await openMathsTab(page);
    const tile = await page.locator('[data-class-tool="formula"]').boundingBox();
    check(tile !== null && tile.width >= 48 && tile.height >= 48, `S7 : vignette « Formule » dans l'onglet Maths (${Math.round(tile?.width ?? 0)} × ${Math.round(tile?.height ?? 0)} px)`);
    await shot(page, "formule-ipad-onglet-maths");
    await tapSel(page, '[data-class-tool="formula"]');
    await waitAttr(page, "data-tool", "formula");
    check(mathlive().length === 0, "S7 : outil Formule choisi, MathLive pas encore chargé");
    const box = await stageBox(page, 0);
    const at = [box.width / 2, 260];
    await tapAt(page, box.x + at[0], box.y + at[1]);
    await editorReady(page);
    const ml = mathlive();
    lire("requêtes_mathlive", ml.map((u) => u.replace(base, "")).join(" "));
    check(ml.some((u) => /\/assets\/mathlive-[^/]*\.js$/.test(u)), "S7 : toucher la page charge le morceau MathLive (à la demande)");
    const fonts = seen.filter((u) => u.endsWith(".woff2"));
    check(fonts.length > 0 && fonts.every((u) => u.startsWith(`${base}/mathlive/fonts/`)), `S7 : polices servies par l'application (${fonts.length})`);
    check(!seen.some((u) => u.endsWith(".wav")), "S7 : aucun son demandé");
    await ctx.setOffline(true);
    lire("réseau", "coupé (setOffline)");
    await page.locator(".ML__keyboard").waitFor({ state: "visible", timeout: 15000 });
    const tabs = await visibleTabs(page);
    check(TABS.every((t) => tabs.includes(t)) && tabs.length === 3, `S7 : clavier de maths, onglets ${tabs.join(" · ")}`);
    for (const t of TABS) {
      await tapTab(page, t);
      const sizes = await keySizes(page);
      check(sizes.length > 0 && sizes.every(([w, h]) => w >= 64 && h >= 64), `S7 : onglet « ${t} » : ${sizes.length} touches ≥ 64 × 64 px (plus petite ${Math.min(...sizes.map((s) => s[0]))} × ${Math.min(...sizes.map((s) => s[1]))})`);
    }
    const frame = await page.locator("[data-formula]").boundingBox();
    const kb = await page.locator(".ML__keyboard .MLK__plate").first().boundingBox();
    check(frame.y + frame.height <= kb.y, `S7 : le clavier de maths ne masque pas le cadre (cadre ${Math.round(frame.y)}-${Math.round(frame.y + frame.height)}, clavier dès ${Math.round(kb.y)})`);
    const done = await page.locator("[data-formula-done]").boundingBox();
    check(done.width >= 48 && done.height >= 48, `S7 : « Terminé » ${Math.round(done.width)} × ${Math.round(done.height)} px`);
    // a/b, 1 dans la case du haut, toucher la case du bas, 2.
    await tapTab(page, "Fractions et racines");
    await tapKey(page, "a/b");
    await tapTab(page, "Nombres");
    await tapKey(page, "1");
    const low = await page.evaluate(() => {
      const line = document.querySelector("[data-formula] math-field").shadowRoot.querySelector(".ML__frac-line");
      const r = line.getBoundingClientRect();
      return [r.x + r.width / 2, r.y + r.height + 18];
    });
    await tapAt(page, ...low);
    await tapKey(page, "2");
    const v = await fieldValue(page);
    lire("source", v);
    check(/\\frac(?:\{1\}\{2\}|12)/.test(v), "S7 : fraction 1/2 au doigt (case du bas touchée puis remplie)");
    await shot(page, "formule-ipad-cadre-clavier");
    const n0 = await elementsCount(page);
    await tapSel(page, "[data-formula-done]");
    await editorGone(page);
    await waitAttr(page, "data-elements", String(n0 + 1));
    await waitAttr(page, "data-selection", "1");
    check(true, "S7 : « Terminé » : la formule est posée sur la page et choisie");
    const ink = await inkAround(page, at);
    check(ink > 50, `S7 : la formule se voit sur la page (${ink} pixels d'encre)`);
    const g7 = await glyphInk(page);
    check(g7 > 80, `S7 : les chiffres de la formule sont dessinés, pas seulement le trait de fraction (${g7} pixels noirs ; trait seul : 24)`);
    await shot(page, "formule-ipad-posee");
    lire("focus_avant_enregistrer", await page.evaluate(() => `${document.activeElement?.tagName}.${document.activeElement?.className}#${document.activeElement?.id}`));
    // Hors ligne, Chromium coupe aussi l'origine locale (essai M4-T0) : l'enregistrement charge à la demande un morceau
    // de l'application (module des formats). Le réseau revient pour lui ; la route refuse toujours tout hors de l'origine.
    await ctx.setOffline(false);
    const s1 = await saved(page, tmp, "formule-s7.roomboard");
    const f1 = formulaOf(s1.elements);
    check(f1.length === 1 && /\\frac(?:\{1\}\{2\}|12)/.test(f1[0].formula), `S7 : enregistré, roomboard state lit la source (${f1[0]?.formula})`);
    savedFile = s1.file;
    // Double toucher : elle se rouvre avec sa source ; on la change (+3), « Terminé » : une seule étape.
    // La formule posée est choisie et l'outil est Sélection : double toucher dessus (deux contacts à 120 ms).
    await waitAttr(page, "data-tool", "select");
    await doubleTouch(page, cdp, at);
    await editorReady(page);
    const again = await fieldValue(page);
    check(/\\frac(?:\{1\}\{2\}|12)/.test(again ?? ""), `S7 : double toucher : la formule se rouvre avec « ${again} »`);
    await tapKey(page, "+");
    await tapKey(page, "3");
    await tapSel(page, "[data-formula-done]");
    await editorGone(page);
    await waitAttr(page, "data-elements", String(n0 + 1));
    await page.keyboard.press("ControlOrMeta+z");
    await frames(page);
    check((await elementsCount(page)) === n0 + 1, "S7 : Ctrl+Z après la modification : la formule d'avant revient (une étape)");
    const s2 = await saved(page, tmp, "formule-s7-annule.roomboard");
    const f2 = formulaOf(s2.elements);
    check(f2.length === 1 && f2[0].formula === f1[0].formula, `S7 : après Ctrl+Z, la source est celle d'avant (${f2[0]?.formula})`);
    await page.keyboard.press("ControlOrMeta+z");
    await frames(page);
    check((await elementsCount(page)) === n0, "S7 : second Ctrl+Z : la pose est défaite (une étape)");
  });

  // --- S7 (suite) · page avec formule rouverte : affichée sans MathLive -----------------------------------------------
  await scenario("S7 rouvrir", IPAD, async ({ page, mathlive }) => {
    const n0 = await elementsCount(page);
    await dropFile(page, "#stage", "formule-s7.roomboard", readFileSync(savedFile), "application/x-roomboard");
    await page.waitForFunction(() => document.querySelectorAll('[role="tab"][data-tab]').length >= 2, null, { timeout: 30000 }).catch(() => undefined);
    await waitAttr(page, "data-elements", String(n0 + 1)).catch(() => undefined);
    await page.waitForTimeout(500);
    await frames(page);
    const count = await elementsCount(page);
    check(count >= 1, `S7 : fichier rouvert, ${count} élément`);
    check(mathlive().length === 0, "S7 : une page avec formule s'affiche sans aucune requête vers MathLive");
    await shot(page, "formule-ipad-rouverte");
  });

  // --- S8 · Formule au clavier, bureau 1 280 ------------------------------------------------------------------------
  await scenario("S8 bureau", DESK, async ({ page, ctx, mathlive }) => {
    await page.keyboard.press("Control+Shift+O");
    await page.locator("[data-class-tools]").waitFor({ state: "visible", timeout: 15000 });
    await page.locator('[data-class-tab="maths"]').focus();
    await page.keyboard.press("Enter");
    await page.locator('[data-class-tab="maths"][aria-selected="true"]').waitFor({ timeout: 15000 });
    await page.locator('[data-class-tool="formula"]').focus();
    await page.keyboard.press("Enter");
    await waitAttr(page, "data-tool", "formula");
    check(mathlive().length === 0, "S8 : outil Formule au clavier (Ctrl+Maj+O, onglet Maths, Entrée), MathLive pas encore chargé");
    await page.locator("#stage").focus().catch(() => undefined);
    await page.keyboard.press("Enter");
    await editorReady(page);
    await ctx.setOffline(true);
    check(true, "S8 : Entrée ouvre l'éditeur au centre de la vue ; réseau coupé ensuite");
    lire("focus_éditeur", await page.evaluate(() => document.activeElement?.tagName));
    for (const k of ["1", "/", "2", "ArrowRight", "^", "3"]) await page.keyboard.press(k);
    const v = await fieldValue(page);
    lire("source_clavier", v);
    check(/\\frac(?:\{1\}\{2\}|12)\^\{?3\}?/.test(v ?? ""), "S8 : 1 / 2 → ^ 3 : fraction puis exposant au clavier");
    await shot(page, "formule-bureau-cadre-clavier");
    const n0 = await elementsCount(page);
    await page.keyboard.press("Escape");
    await editorGone(page);
    await waitAttr(page, "data-elements", String(n0 + 1));
    await waitAttr(page, "data-selection", "1");
    check(true, "S8 : Échap : formule posée et choisie");
    const g8 = await glyphInk(page);
    check(g8 > 80, `S8 : les chiffres de la formule sont dessinés, pas seulement le trait de fraction (${g8} pixels noirs ; trait seul : 22)`);
    await shot(page, "formule-bureau-posee");
    await page.keyboard.press("Enter");
    await editorReady(page);
    const again = await fieldValue(page);
    check(again === v, `S8 : Entrée sur la formule choisie : elle se rouvre avec sa source (${again})`);
    await page.keyboard.press("Escape");
    await editorGone(page);
    check((await elementsCount(page)) === n0 + 1, "S8 : Échap sans changement : rien n'est réécrit");
    await ctx.setOffline(false); // export : morceaux de l'application chargés à la demande (voir S7)
    const dl = page.waitForEvent("download");
    await clickItem(page, "export-pdf");
    const file = join(tmp, "formule-s8.pdf");
    await (await dl).saveAs(file);
    const back = await readPdf(readFileSync(file), await readLibs(web));
    lire("pdf_xobjects", JSON.stringify(back.overlays));
    check(back.pages >= 1 && back.overlays.flat().some((t) => t === "/Image" || t === "/Form"), "S8 : export PDF : la page porte une image (formule)");
    const st = readState((await saved(page, tmp, "formule-s8.roomboard")).file);
    check(formulaOf(st).length === 1, "S8 : roomboard state lit la formule enregistrée");
  });
} catch (e) {
  failed = true;
  console.error(e instanceof Echec ? e.message : e);
} finally {
  await browser.close();
  server.close();
  rmSync(tmp, { recursive: true, force: true });
}
console.log(failed ? "formule-navigateur : ÉCHEC" : "formule-navigateur : OK");
process.exit(failed ? 1 : 0);
