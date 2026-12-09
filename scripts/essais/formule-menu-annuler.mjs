#!/usr/bin/env node
// OK80 : « Annuler » et « Rétablir » du menu Édition de la coque macOS (main.rs, `EDIT_EVENT` « roomboard://edit »)
// agissent dans l'éditeur de formule ouvert, comme ⌘Z et ⇧⌘Z. Application construite servie sous la CSP de la coque,
// coque simulée (`__coqueEmettre` rejoue l'événement que Rust émet à l'article de menu), bureau 1 280 × 800.
// Ordre vu au Mac (OK79) : le menu s'ouvre, la fenêtre perd le focus clavier, puis l'article envoie Annuler. Deux états
// de page : (a) le champ garde `document.activeElement` (MathLive reçoit son `blur`, le document garde son élément actif ; `math-field` reste
// `isContentEditable`) ; (b) le focus quitte le champ (`activeElement` = body). Rouge avant OK80 en (a) : la page prenait
// le champ pour un champ de saisie et appelait `execCommand("undo")`, sans effet sur MathLive.
// Code de sortie : 0 réussi, 1 échec, 2 outil ou navigateur absent.
// Usage : node scripts/essais/formule-menu-annuler.mjs [--dist <build>] [--navigateur chromium|webkit]
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Echec, coqueCsp, loadPlaywright, serve } from "./commun.mjs";
import { installerCoqueSimulee } from "./coque-simulee.mjs";
import { waitAttr } from "./gestes.mjs";

const argv = process.argv.slice(2);
const flag = (name) => { const i = argv.indexOf(name); return i < 0 ? undefined : argv[i + 1]; };
const dist = flag("--dist");
const engine = flag("--navigateur") ?? "chromium";
if (!["chromium", "webkit"].includes(engine)) { console.error(`navigateur inconnu : ${engine}`); process.exit(2); }
const pw = await loadPlaywright();
if (!pw) { console.error("Playwright absent (cache npx)"); process.exit(2); }
const tmp = mkdtempSync(join(tmpdir(), "formule-menu-"));
const server = await serve({ headers: { "content-security-policy": coqueCsp() }, ...(dist ? { dist } : {}) });
const base = `http://127.0.0.1:${server.address().port}`;
const browser = await pw[engine].launch(engine === "chromium" ? { args: ["--no-sandbox", "--disable-lcd-text"] } : {}).catch((e) => {
  console.error(`navigateur ${engine} absent : ${String(e).split("\n")[0]}`);
  process.exit(2);
});
let failed = false;
const check = (cond, msg) => { if (!cond) throw new Echec(`échec — ${msg}`); console.log(`ok — ${msg}`); };
const fieldValue = (page) => page.evaluate(() => document.querySelector("[data-formula] math-field")?.getValue("latex") ?? null);
const menu = (page, id) => page.evaluate((i) => window.__coqueEmettre("roomboard://edit", i), id);

async function openEditor(page) {
  await page.keyboard.press("Control+Shift+O");
  await page.locator("[data-class-tools]").waitFor({ state: "visible", timeout: 15000 });
  await page.locator('[data-class-tab="maths"]').focus();
  await page.keyboard.press("Enter");
  await page.locator('[data-class-tool="formula"]').focus();
  await page.keyboard.press("Enter");
  await waitAttr(page, "data-tool", "formula");
  await page.locator("#stage").focus().catch(() => undefined);
  await page.keyboard.press("Enter");
  await page.locator('[data-formula][data-ready="1"]').waitFor({ state: "visible", timeout: 30000 });
  await page.waitForFunction(() => document.activeElement?.tagName === "MATH-FIELD", null, { timeout: 15000 });
}

/** Le menu s'ouvre : la fenêtre perd le focus clavier, MathLive reçoit son `blur`. `garde` : le champ garde `activeElement` ; sinon il le perd. */
const ouvrirMenu = (page, garde) => page.evaluate((gardeLeFocus) => {
  const sink = document.querySelector("[data-formula] math-field").shadowRoot.querySelector(".ML__keyboard-sink");
  // Au Mac, la zone de saisie de MathLive reçoit un vrai `blur` (MathLive se débranche) sans que `activeElement` change.
  if (gardeLeFocus) sink.dispatchEvent(new FocusEvent("blur"));
  else sink.blur();
  window.dispatchEvent(new Event("blur"));
  return document.activeElement?.tagName;
}, garde);

try {
  for (const champ of [true, false]) {
    const etat = champ ? "le champ garde le focus du document" : "le champ a perdu le focus";
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    const page = await ctx.newPage();
    const errors = [];
    page.on("pageerror", (e) => errors.push(String(e)));
    try {
      await installerCoqueSimulee(ctx, page, { convert: async () => "", originals: [], dir: tmp });
      await page.goto(`${base}/`);
      await page.waitForSelector('#stage[data-ready="1"]', { timeout: 30000 });
      await openEditor(page);
      await page.keyboard.type("x+1");
      const plein = await fieldValue(page);
      check(plein === "x+1", `${etat} : « x+1 » tapé (${plein})`);
      const actif = await ouvrirMenu(page, champ);
      check(champ ? actif === "MATH-FIELD" : actif === "BODY", `${etat} : élément actif ${actif}`);
      check((await menu(page, "undo")) === 1, `${etat} : la page écoute l'événement du menu`);
      await page.waitForTimeout(100);
      const apres = await fieldValue(page);
      check(apres === "x+", `${etat} : Annuler du menu retire « 1 » (${apres})`);
      await menu(page, "redo");
      await page.waitForTimeout(100);
      const revenu = await fieldValue(page);
      check(revenu === "x+1", `${etat} : Rétablir du menu rend « 1 » (${revenu})`);
      check((await page.locator("[data-formula]").count()) === 1, `${etat} : l'éditeur reste ouvert`);
      check(errors.length === 0, `${etat} : aucune erreur de page (${errors.join(" | ")})`);
    } finally {
      await ctx.close();
    }
  }
} catch (e) {
  failed = true;
  console.error(e instanceof Echec ? e.message : e);
} finally {
  await browser.close();
  server.close();
  rmSync(tmp, { recursive: true, force: true });
}
console.log(failed ? "formule-menu-annuler : ÉCHEC" : "formule-menu-annuler : OK");
process.exit(failed ? 1 : 0);
