#!/usr/bin/env node
// OS6 (revue OR90, F1-1, F1-6, F1-7, F1-9, F1-10) : ce que l'éditeur de formule ne doit plus perdre. Application construite servie
// sous la CSP de la coque, sans tête, 1 280 × 800. Prouve : une pose qui échoue laisse le cadre et la saisie, avec un avis,
// et « Terminé » réessaie ; la touche « < » d'un clavier AZERTY de PC (`IntlBackslash`) et « \ » n'ouvrent pas la saisie de la
// source ; l'image a la même taille, clavier de maths affiché ou fermé ; une formule rouge modifiée reste rouge.
// Code de sortie : 0 réussi, 1 échec, 2 outil absent.
// Usage : node scripts/essais/os6-formule-robuste.mjs [--dist <build>] [--navigateur chromium|webkit]
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Echec, clickItem, coqueCsp, frames, inkIn, loadPlaywright, serve, stageBox } from "./commun.mjs";
import { newPage, saved, waitAttr } from "./gestes.mjs";

const argv = process.argv.slice(2);
const flag = (name) => { const i = argv.indexOf(name); return i < 0 ? undefined : argv[i + 1]; };
const dist = flag("--dist");
const engine = flag("--navigateur") ?? "chromium";
if (!["chromium", "webkit"].includes(engine)) { console.error(`navigateur inconnu : ${engine}`); process.exit(2); }
const pw = await loadPlaywright();
if (!pw) { console.error("Playwright absent (cache npx)"); process.exit(2); }
const tmp = mkdtempSync(join(tmpdir(), "os6-formule-"));
const server = await serve({ headers: { "content-security-policy": coqueCsp() }, ...(dist ? { dist } : {}) });
const base = `http://127.0.0.1:${server.address().port}`;
const browser = await pw[engine].launch(engine === "chromium" ? { args: ["--no-sandbox", "--disable-lcd-text", "--force-color-profile=srgb"] } : {});
let failed = false;
const check = (cond, msg) => { if (cond) console.log(`ok — ${msg}`); else { failed = true; console.error(`échec — ${msg}`); } };

const editor = (page) => page.locator("[data-formula]");
const value = (page) => page.evaluate(() => document.querySelector("[data-formula] math-field")?.getValue("latex") ?? null);
const setValue = (page, v) => page.evaluate((v) => document.querySelector("[data-formula] math-field").setValue(v), v);
const ready = async (page) => {
  await page.locator('[data-formula][data-ready="1"]').waitFor({ state: "visible", timeout: 30000 });
  await page.waitForFunction(() => document.activeElement?.tagName === "MATH-FIELD", null, { timeout: 15000 });
};
const gone = (page, timeout = 30000) => editor(page).waitFor({ state: "detached", timeout });
/** Outil Formule par la planche. */
async function choose(page) {
  await page.keyboard.press("Control+Shift+O");
  await page.locator("[data-class-tools]").waitFor({ state: "visible", timeout: 15000 });
  await page.locator('[data-class-tab="maths"]').focus();
  await page.keyboard.press("Enter");
  await page.locator('[data-class-tool="formula"]').focus();
  await page.keyboard.press("Enter");
  await waitAttr(page, "data-tool", "formula");
}
/** Puis Entrée : l'éditeur s'ouvre au centre de la vue. */
async function open(page) {
  await choose(page);
  await page.keyboard.press("Enter");
  await ready(page);
}

try {
  const { page, ctx, cdp, errors } = await newPage(browser, base, { scale: 2, size: { width: 1280, height: 800 } });
  // F1-10 : MathLive retenu : Échap ferme l'éditeur, qui se rouvre ensuite normalement.
  let release = () => undefined;
  const held = new Promise((ok) => { release = ok; });
  const late = /\/assets\/mathlive-[^/]*\.js$/;
  await page.route(late, async (route) => { await held; await route.continue(); });
  await choose(page);
  await page.keyboard.press("Enter");
  await editor(page).waitFor({ state: "visible", timeout: 15000 });
  await page.keyboard.press("Escape");
  check(await gone(page, 1500).then(() => true, () => false), "F1-10 : Échap pendant le chargement ferme l'éditeur");
  release();
  await page.unroute(late, { behavior: "wait" });
  await open(page);

  // F1-6 : « < » de l'AZERTY et « \ » (touche posée sur la zone de saisie cachée de MathLive).
  const modes = await page.evaluate(() => {
    const mf = document.querySelector("[data-formula] math-field");
    const sink = mf.shadowRoot.querySelector(".ML__keyboard-sink");
    return [["IntlBackslash", "<"], ["Backslash", "\\"]].map(([code, key]) => {
      sink.dispatchEvent(new KeyboardEvent("keydown", { code, key, bubbles: true, cancelable: true, composed: true }));
      const mode = mf.mode;
      mf.mode = "math";
      mf.setValue("");
      return `${key}:${mode}`;
    });
  });
  check(modes.every((m) => m.endsWith(":math")), `F1-6 : aucune touche n'ouvre la source (${modes.join(" ")})`);
  await page.keyboard.type("3<5>2");
  const typed = await value(page);
  check(/^3\s*(<|\\lt)\s*5\s*(>|\\gt)\s*2$/.test(typed ?? ""), `F1-6 : « 3<5>2 » tapé donne ${typed}`);
  if (engine === "chromium" && cdp) {
    await setValue(page, "");
    for (const type of ["keyDown", "keyUp"]) await cdp.send("Input.dispatchKeyEvent", { type, code: "IntlBackslash", key: "<", ...(type === "keyDown" ? { text: "<" } : {}) });
    const v = await value(page);
    check(/^(<|\\lt)$/.test((v ?? "").trim()), `F1-6 : touche physique IntlBackslash d'un AZERTY : ${v}`);
  }
  await page.locator(".ML__keyboard").getByRole("tab", { name: "Symboles", exact: true }).click();
  await setValue(page, "");
  for (const name of ["inférieur à", "supérieur à"]) await page.locator(".ML__keyboard").getByRole("button", { name, exact: true }).click();
  const keyed = await value(page);
  check(/^(<|\\lt)\s*(>|\\gt)$/.test((keyed ?? "").trim()), `F1-6 : « < » et « > » au clavier de maths : ${keyed}`);

  // Page touchée à côté du cadre : le champ perd le focus ; une touche du clavier de maths le lui rend et s'écrit une fois.
  await page.locator(".ML__keyboard").getByRole("tab", { name: "Nombres", exact: true }).click();
  await setValue(page, "");
  await page.touchscreen.tap(640, 150);
  await page.waitForFunction(() => document.activeElement?.tagName !== "MATH-FIELD");
  for (const name of ["sept", "huit"]) {
    const k = await page.locator(".ML__keyboard").getByRole("button", { name, exact: true }).boundingBox();
    await page.touchscreen.tap(k.x + k.width / 2, k.y + k.height / 2);
  }
  await page.waitForTimeout(300);
  const back = await value(page);
  check(back === "78", `page touchée à côté du cadre, puis 7 et 8 au clavier de maths : ${back}`);

  // F1-1, F1-5 : le magasin d'images refuse (page hors contexte sûr) : la saisie reste, puis « Terminé » réessaie.
  const SRC = "\\frac{1}{2}+\\sqrt{9}<x^2";
  await setValue(page, SRC);
  const kept = await value(page);
  await page.evaluate(() => { window.__digest = SubtleCrypto.prototype.digest; SubtleCrypto.prototype.digest = () => Promise.reject(new TypeError("essai : pas de contexte sûr")); });
  await page.keyboard.press("Escape");
  const said = await page.getByText("La formule n'a pas pu être posée.").first().waitFor({ state: "visible", timeout: 15000 }).then(() => true, () => false);
  const alert = editor(page).getByRole("alert");
  const bare = said && (await alert.evaluate((e) => { const r = e.getBoundingClientRect(); return e.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)); }).catch(() => false));
  check(bare, "F1-1 : pose échouée : le cadre dit pourquoi, rien ne couvre l'avis (clavier de maths affiché)");
  check((await editor(page).count()) === 1 && (await value(page)) === kept, "F1-1 : le cadre reste ouvert avec la formule tapée");
  check((await page.locator("[data-formula-abandon]").count()) === 1, "F1-1 : « Abandonner » permet d'en sortir");
  await page.evaluate(() => { SubtleCrypto.prototype.digest = window.__digest; });
  if ((await editor(page).count()) === 0) { await open(page); await setValue(page, SRC); }
  await page.locator("[data-formula-done]").click();
  await gone(page);
  await waitAttr(page, "data-selection", "1");
  check(true, "F1-1 : « Terminé » de nouveau : la formule est posée");

  // F1-9 : même formule, clavier de maths fermé : même taille d'image.
  await open(page);
  await setValue(page, SRC);
  await page.evaluate(() => window.mathVirtualKeyboard.hide({ animate: false }));
  await page.waitForTimeout(300);
  await page.keyboard.press("Escape");
  await gone(page);
  const s1 = (await saved(page, tmp, "os6-taille.roomboard")).elements.filter((e) => typeof e.formula === "string");
  const sizes = s1.map((e) => `${e.image.w}×${e.image.h}`);
  check(sizes.length === 2 && sizes[0] === sizes[1], `F1-9 : taille de l'image, clavier affiché puis fermé : ${sizes.join(" et ")}`);

  // F1-7 : formule posée dans une couleur vive, rouverte sous une couleur courante sombre, modifiée : elle garde la sienne.
  // Rien de choisi : sinon le panneau montre les réglages de l'image, pas les couleurs.
  const pen = async () => {
    await page.locator("#stage").focus();
    await page.keyboard.press("Escape");
    await waitAttr(page, "data-selection", "0");
    await clickItem(page, "pen");
    await waitAttr(page, "data-tool", "pen");
  };
  // Pastilles rapides de la Plume : la couleur vive (écart des composantes le plus grand) et la plus sombre.
  await pen();
  await page.locator('button.rb-pick[data-option-value^="#"]').first().waitFor({ state: "visible", timeout: 15000 });
  const colors = await page.evaluate(() => [...document.querySelectorAll('button.rb-pick[data-option-value^="#"]')].map((e) => e.dataset.optionValue));
  const parts = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
  const red = [...colors].sort((x, y) => Math.max(...parts(y)) - Math.min(...parts(y)) - Math.max(...parts(x)) + Math.min(...parts(x)))[0];
  const dark = [...colors].sort((x, y) => Math.max(...parts(x)) - Math.max(...parts(y)))[0];
  const swatch = (c) => page.locator(`button.rb-pick[data-option-value="${c}"]`).first();
  await swatch(red).click();
  const rgb = parts(red);
  // Encre de la scène seule, au centre : les pastilles des panneaux n'y sont pas.
  const ink = async () => { await frames(page); const b = await stageBox(page, 0); return inkIn(page, [b.width / 2 - 200, b.height / 2 - 100, b.width / 2 + 200, b.height / 2 + 100], { rgb, tol: 40 }); };
  check((await ink()) === 0, `F1-7 : aucune encre ${red} au départ`);
  await open(page);
  await setValue(page, SRC);
  await page.locator("[data-formula-done]").click();
  await gone(page);
  const before = await ink();
  check(before > 80, `F1-7 : formule posée en ${red} (${before} pixels)`);
  await pen();
  await swatch(dark).click();
  await clickItem(page, "select");
  await waitAttr(page, "data-tool", "select");
  const box = await stageBox(page, 0);
  await page.mouse.dblclick(box.x + box.width / 2, box.y + box.height / 2);
  await ready(page);
  await page.keyboard.type("+1");
  await page.locator("[data-formula-done]").click();
  await gone(page);
  const after = await ink();
  check(after > before, `F1-7 : modifiée sous une couleur courante ${dark}, elle reste ${red} (${before} puis ${after} pixels)`);
  check(errors.length === 0, `aucune erreur dans la page${errors.length ? ` (${errors.join(" | ")})` : ""}`);
  await ctx.close();
} catch (e) {
  failed = true;
  console.error(e instanceof Echec ? e.message : e);
} finally {
  await browser.close();
  server.close();
  rmSync(tmp, { recursive: true, force: true });
}
console.log(`os6-formule-robuste (${engine}) : ${failed ? "ÉCHEC" : "OK"}`);
process.exit(failed ? 1 : 0);
