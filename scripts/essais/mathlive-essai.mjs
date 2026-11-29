#!/usr/bin/env node
// OH46 M4-T0 (cadrage DA-6, #30 à #32) : essai de MathLive AVANT tout code de l'application. Page d'essai
// (`mathlive-essai/`) construite par vite avec la dépendance du paquet web (`mathlive@0.111.4`, posée par pnpm), servie
// en local sous la CSP de la coque (`coqueCsp()`), Chromium sans tête, `deviceScaleFactor` 2, pointeur touch (CDP).
// Prouve : aucune requête hors de l'origine (route qui refuse tout le reste), rien de MathLive avant « Ouvrir », polices
// locales, clavier de maths à l'écran (touches ≥ 64 px), fraction, racine, exposant, cases au doigt puis au clavier,
// rendu figé SVG foreignObject `blob:` → PNG ×4 non vide, réseau coupé (`setOffline`) après le chargement.
// Code de sortie : 0 réussi, 1 échec, 2 outil absent.
// Usage : node scripts/essais/mathlive-essai.mjs [--captures <dossier>]
import { cpSync, mkdirSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { Echec, ROOT, coqueCsp, loadPlaywright, serve } from "./commun.mjs";

const argv = process.argv.slice(2);
const captures = argv.includes("--captures") ? argv[argv.indexOf("--captures") + 1] : undefined;
const pw = await loadPlaywright();
if (!pw) { console.error("Playwright absent (cache npx)"); process.exit(2); }
const web = createRequire(join(ROOT, "apps", "web", "package.json"));
const ML = join(ROOT, "apps", "web", "node_modules", "mathlive");
const vite = await import(pathToFileURL(web.resolve("vite")).href);
const out = mkdtempSync(join(tmpdir(), "mathlive-essai-"));
let failed = false;
const errorsSeen = [];
const check = (cond, msg) => { if (!cond) throw new Echec(`échec — ${msg}`); console.log(`ok — ${msg}`); };
const lire = (k, v) => console.log(`lu — ${k}=${v}`);

await vite.build({
  root: join(ROOT, "scripts", "essais", "mathlive-essai"),
  base: "./",
  logLevel: "warn",
  configFile: false,
  resolve: { alias: { mathlive: join(ML, "mathlive.min.mjs") } },
  build: { outDir: out, emptyOutDir: true },
});
mkdirSync(join(out, "mathlive"), { recursive: true });
cpSync(join(ML, "fonts"), join(out, "mathlive", "fonts"), { recursive: true });
cpSync(join(ML, "mathlive-static.css"), join(out, "mathlive", "mathlive-static.css"));
cpSync(join(ML, "mathlive-fonts.css"), join(out, "mathlive", "mathlive-fonts.css"));
const chunks = readdirSync(join(out, "assets"));
lire("morceaux", chunks.join(","));

const csp = coqueCsp();
const server = await serve({ dist: out, headers: { "content-security-policy": csp } });
const base = `http://127.0.0.1:${server.address().port}`;
const browser = await pw.chromium.launch({ args: ["--no-sandbox", "--disable-lcd-text", "--force-color-profile=srgb"] });
try {
  const ctx = await browser.newContext({ viewport: { width: 820, height: 1180 }, deviceScaleFactor: 2, hasTouch: true });
  const outside = [];
  const seen = [];
  await ctx.route("**/*", (route) => {
    const u = route.request().url();
    if (u.startsWith(base) || u.startsWith("blob:") || u.startsWith("data:")) return route.continue();
    outside.push(u);
    return route.abort();
  });
  const page = await ctx.newPage();
  const errors = errorsSeen;
  page.on("pageerror", (e) => errors.push(String(e)));
  page.on("console", (m) => { if (m.type() === "error" || m.type() === "warning") errors.push(`${m.type()}: ${m.text()}`); });
  page.on("request", (r) => seen.push(r.url()));
  const cdp = await ctx.newCDPSession(page);
  const tap = async (x, y) => {
    await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x: Math.round(x), y: Math.round(y) }] });
    await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    await page.waitForTimeout(250);
  };
  const tapSel = async (sel) => {
    const b = await page.locator(sel).first().boundingBox();
    if (b === null) throw new Echec(`introuvable : ${sel}`);
    await tap(b.x + b.width / 2, b.y + b.height / 2);
  };
  /** Touche du calque visible dont le texte vaut `t` (le libellé est une formule rendue : texte lu, pas de sélecteur). */
  const tapKey = async (t) => {
    const c = await page.evaluate((t) => {
      const k = [...document.querySelectorAll(".MLK__layer.is-visible .MLK__keycap")].find((e) => e.textContent.replace(/\s+/g, "") === t);
      if (!k) return null;
      const r = k.getBoundingClientRect();
      return [r.x + r.width / 2, r.y + r.height / 2];
    }, t);
    if (c === null) throw new Echec(`touche introuvable : ${t} (${await page.evaluate(() => [...document.querySelectorAll(".MLK__layer.is-visible .MLK__keycap")].map((e) => e.textContent.replace(/\s+/g, "")).join(" "))})`);
    await tap(...c);
  };
  const latex = () => page.evaluate(() => window.essai.mf.getValue("latex"));
  const shot = async (name, opts = {}) => {
    if (!captures) return;
    mkdirSync(captures, { recursive: true });
    await page.screenshot({ path: join(captures, `${name}.png`), animations: "disabled", ...opts });
    console.log(`capture : ${join(captures, `${name}.png`)}`);
  };

  await page.goto(`${base}/index.html`);
  await page.waitForLoadState("networkidle");
  const before = seen.filter((u) => /mathlive|KaTeX|\.woff2/.test(u));
  check(before.length === 0, `page ouverte sans rien de MathLive (${seen.length} requêtes : ${seen.map((u) => u.replace(base, "")).join(" ")})`);

  await tapSel("#ouvrir");
  await page.waitForFunction(() => document.body.dataset.ready === "1", null, { timeout: 30000 });
  lire("chargement_ms", await page.evaluate(() => document.body.dataset.loadMs));
  lire("version", await page.evaluate(() => document.body.dataset.version));
  await page.waitForFunction(() => document.fonts.check("40px KaTeX_Main") && [...document.fonts].some((f) => f.family.includes("KaTeX_Main") && f.status === "loaded"), null, { timeout: 15000 }).catch(() => undefined);
  const fonts = await page.evaluate(() => [...document.fonts].filter((f) => f.status === "loaded").map((f) => f.family));
  const fontReqs = seen.filter((u) => u.endsWith(".woff2"));
  check(fontReqs.length > 0 && fontReqs.every((u) => u.startsWith(`${base}/mathlive/fonts/`)), `polices servies par l'application (${fontReqs.length} : ${[...new Set(fontReqs.map((u) => u.split("/").pop()))].join(", ")})`);
  lire("polices_chargées", [...new Set(fonts)].join(","));
  check(!seen.some((u) => u.endsWith(".wav")), "aucun son demandé (soundsDirectory = null)");

  // Réseau coupé : tout ce qui suit se fait hors ligne.
  await ctx.setOffline(true);
  const offlineProbe = await page.evaluate(async () => { try { await fetch("/index.html", { cache: "no-store" }); return "joint"; } catch { return "coupé"; } });
  lire("origine_locale_hors_ligne", offlineProbe);
  // L'échec voulu de cette sonde s'écrit dans la console : il ne compte pas comme une erreur de MathLive.
  await page.waitForTimeout(100);
  for (let i = errorsSeen.length - 1; i >= 0; i--) if (errorsSeen[i].includes("ERR_INTERNET_DISCONNECTED")) errorsSeen.splice(i, 1);

  await page.locator(".ML__keyboard").waitFor({ state: "visible", timeout: 15000 });
  const tabs = await page.evaluate(() => [...document.querySelectorAll(".MLK__toolbar [data-layer]")].map((e) => e.textContent.trim()));
  lire("onglets", tabs.join(" | "));
  check(["Nombres", "Fractions et racines", "Symboles"].every((t) => tabs.includes(t)), "clavier de maths à l'écran, trois onglets");
  const sizes = await page.evaluate(() => [...document.querySelectorAll(".MLK__layer.is-visible .MLK__keycap")].map((k) => { const r = k.getBoundingClientRect(); return [Math.round(r.width), Math.round(r.height)]; }));
  lire("touches_visibles", sizes.map((s) => s.join("×")).join(" "));
  check(sizes.length > 0 && sizes.every(([w, h]) => w >= 64 && h >= 64), "chaque touche visible ≥ 64 × 64 px");
  const kbBox = await page.locator(".ML__keyboard .MLK__plate").first().boundingBox();
  const fieldBox = await page.locator("#champ").boundingBox();
  lire("clavier", `${Math.round(kbBox.y)}-${Math.round(kbBox.y + kbBox.height)}`);
  check(fieldBox.y + fieldBox.height <= kbBox.y, "le clavier de maths ne masque pas le cadre");
  await shot("essai-mathlive-clavier");

  // Au doigt : onglet « Fractions et racines », a/b, 1 dans la case du haut, toucher la case du bas, 2.
  await tapSel('.MLK__toolbar [data-layer]:has-text("Fractions et racines")');
  await tapSel('.MLK__layer.is-visible .MLK__keycap:has-text("a/b")');
  await tapSel('.MLK__toolbar [data-layer]:has-text("Nombres")');
  await tapKey("1");
  lire("après_1", await latex());
  // Toucher la case vide du bas (le dénominateur) dans le champ.
  const ph = await page.evaluate(() => {
    const line = window.essai.mf.shadowRoot.querySelector(".ML__frac-line");
    if (!line) return null;
    const r = line.getBoundingClientRect();
    return [r.x + r.width / 2, r.y + r.height + 18];
  });
  lire("case_du_bas", JSON.stringify(ph));
  if (ph !== null) await tap(...ph);
  await tapKey("2");
  const frac = await latex();
  lire("fraction_au_doigt", frac);
  check(/\\frac(\{1\}\{2\}|12)/.test(frac), "fraction 1/2 au doigt : case du bas touchée puis remplie");
  // Sortir de la fraction (flèche du clavier de maths), racine et exposant au doigt.
  await tapKey("›").catch(async () => { await page.keyboard.press("ArrowRight"); });
  await tapSel('.MLK__toolbar [data-layer]:has-text("Fractions et racines")');
  await tapSel('.MLK__layer.is-visible .MLK__keycap:has-text("√")');
  await tapSel('.MLK__toolbar [data-layer]:has-text("Nombres")');
  await tapKey("9");
  lire("racine_au_doigt", await latex());
  check(/\\sqrt(\{9\}|9)/.test(await latex()), "racine au doigt");
  await shot("essai-mathlive-doigt");

  // Au clavier : nouvelle formule, « 1 / 2 → ^ 3 ».
  await page.evaluate(() => { window.essai.mf.value = ""; window.essai.mf.focus(); });
  await page.keyboard.type("1");
  await page.keyboard.press("/");
  await page.keyboard.type("2");
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("^");
  await page.keyboard.type("3");
  const kbd = await latex();
  lire("au_clavier", kbd);
  check(/\\frac(\{1\}\{2\}|12)\^\{?3\}?/.test(kbd), "au clavier : / fraction, → sort de la case, ^ exposant");
  await page.keyboard.press("ArrowLeft");
  await page.keyboard.press("ArrowLeft");
  await page.keyboard.press("ArrowLeft");
  lire("flèches_position", await page.evaluate(() => window.essai.mf.position));
  const menuShown = await page.evaluate(() => getComputedStyle(window.essai.mf.shadowRoot.querySelector('[part="menu-toggle"]') ?? document.body).display);
  lire("bouton_menu", menuShown);

  // Rendu figé ×4 (DA-3).
  const viaBlob = await page.evaluate((l) => window.essai.render(l, 4, "blob"), "x=\\frac{-b+\\sqrt{b^2-4ac}}{2a}");
  lire("rendu_blob", JSON.stringify(viaBlob));
  const r = viaBlob.tainted ? await page.evaluate((l) => window.essai.render(l, 4, "data"), "x=\\frac{-b+\\sqrt{b^2-4ac}}{2a}") : viaBlob;
  lire("rendu", JSON.stringify(r));
  check(!r.tainted, "toile lisible après le dessin du SVG foreignObject (non salie)");
  check(r.ink > 1000 && r.pw === r.w * 4, `image ×4 non vide (${r.pw} × ${r.ph}, ${r.ink} pixels d'encre)`);
  await shot("essai-mathlive-rendu", { clip: await page.locator("#rendu").boundingBox() });
  if (captures) {
    const png = await page.evaluate(async () => { const b = await (await fetch(document.querySelector("#rendu").src)).arrayBuffer(); return [...new Uint8Array(b)]; });
    writeFileSync(join(captures, "essai-mathlive-png-x4.png"), Buffer.from(png));
  }
  const viol = await page.evaluate(() => window.essai.violations);
  check(viol.length === 0, `aucune violation de la CSP de la coque${viol.length ? ` (${viol.join(" | ")})` : ""}`);
  check(outside.length === 0, `aucune requête hors de l'origine${outside.length ? ` (${outside.join(" ")})` : ""}`);
  check(errors.length === 0, `aucune erreur ni avertissement dans la page${errors.length ? ` (${errors.join(" | ")})` : ""}`);
} catch (e) {
  failed = true;
  console.error(e instanceof Echec ? e.message : e);
  console.error(`erreurs de la page : ${errorsSeen.join(" | ") || "aucune"}`);
} finally {
  await browser.close();
  server.close();
  rmSync(out, { recursive: true, force: true });
}
console.log(failed ? "mathlive-essai : ÉCHEC" : "mathlive-essai : OK");
process.exit(failed ? 1 : 0);
