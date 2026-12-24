#!/usr/bin/env node
// OS6 (second tour) : formule longue ou haute dans l'éditeur. Application construite servie sous la CSP de la coque, sans
// tête, aux tailles d'un iPad : 820 × 1 180, 1 180 × 820, 768 × 1 024, 1 024 × 768 ; clavier de maths ouvert puis fermé.
// Prouve : pendant la frappe, « Terminé » reste entier dans la fenêtre et rien ne le couvre ; après un échec de pose,
// « Abandonner » aussi ; la formule défile dans son champ (le point d'insertion se voit) ; tourner la fenêtre replace le cadre ;
// « Terminé » pose enfin la formule.
// `--captures <dossier>` : une capture par taille. Code de sortie : 0 réussi, 1 échec, 2 outil absent.
// Usage : node scripts/essais/formule-longue-navigateur.mjs [--dist <build>] [--captures <dossier>] [--navigateur chromium|webkit]
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { Echec, coqueCsp, frames, loadPlaywright, serve } from "./commun.mjs";
import { newPage, waitAttr } from "./gestes.mjs";

const argv = process.argv.slice(2);
const flag = (name) => { const i = argv.indexOf(name); return i < 0 ? undefined : argv[i + 1]; };
const dist = flag("--dist");
const captures = flag("--captures");
const engine = flag("--navigateur") ?? "chromium";
if (!["chromium", "webkit"].includes(engine)) { console.error(`navigateur inconnu : ${engine}`); process.exit(2); }
const pw = await loadPlaywright();
if (!pw) { console.error("Playwright absent (cache npx)"); process.exit(2); }
if (captures) mkdirSync(captures, { recursive: true });
const server = await serve({ headers: { "content-security-policy": coqueCsp() }, ...(dist ? { dist } : {}) });
const base = `http://127.0.0.1:${server.address().port}`;
const browser = await pw[engine].launch(engine === "chromium" ? { args: ["--no-sandbox"] } : {});
let failed = false;
const check = (cond, msg) => { if (cond) console.log(`ok — ${msg}`); else { failed = true; console.error(`échec — ${msg}`); } };

const DONE = "[data-formula-done]";
const EXIT = "[data-formula-abandon]";
const LONG = "a+b+c+d+x+y+z=1234567890+a+b+c+d+x+y+z+1234567890+x";
/** Haute : fractions emboîtées. */
const TALL = "\\frac{1}{1+\\frac{1}{1+\\frac{1}{1+\\frac{1}{1+\\frac{1}{1+\\frac{1}{1+\\frac{1}{x}}}}}}}";
/** Bouton entier dans la fenêtre, et rien au-dessus de ses quatre coins ni de son centre. */
const reach = (page, sel) => page.evaluate((s) => {
  const e = document.querySelector(s);
  if (!e) return { ok: false, box: "absent" };
  const r = e.getBoundingClientRect();
  const points = [[0.5, 0.5], [0.1, 0.2], [0.9, 0.2], [0.1, 0.8], [0.9, 0.8]].map(([x, y]) => [r.x + r.width * x, r.y + r.height * y]);
  const ok = r.left >= 0 && r.top >= 0 && r.right <= innerWidth && r.bottom <= innerHeight && points.every(([x, y]) => e.contains(document.elementFromPoint(x, y)));
  return { ok, box: `${Math.round(r.left)}-${Math.round(r.right)} × ${Math.round(r.top)}-${Math.round(r.bottom)}` };
}, sel);
/** Point d'insertion de MathLive dans les bords visibles du champ ; la formule déborde-t-elle ? */
const caret = (page) => page.evaluate(() => {
  const root = document.querySelector("[data-formula] math-field").shadowRoot;
  const content = root.querySelector("[part=content]");
  const c = root.querySelector(".ML__caret, .ML__text-caret, .ML__latex-caret")?.getBoundingClientRect();
  const f = content.getBoundingClientRect();
  return { seen: c !== undefined && c.left >= f.left - 2 && c.right <= f.right + 2, scrolls: content.scrollWidth > content.clientWidth };
});
const keyboard = async (page, shown) => {
  await page.evaluate((s) => window.mathVirtualKeyboard[s ? "show" : "hide"]({ animate: false }), shown);
  await page.waitForTimeout(250);
  await frames(page);
};

async function run([width, height]) {
  const name = `${width} × ${height}`;
  const { page, ctx, errors } = await newPage(browser, base, { size: { width, height } });
  try {
    page.setDefaultTimeout(15000);
    await page.keyboard.press("Control+Shift+O");
    await page.locator('[data-class-tab="maths"]').focus();
    await page.keyboard.press("Enter");
    await page.locator('[data-class-tool="formula"]').focus();
    await page.keyboard.press("Enter");
    await waitAttr(page, "data-tool", "formula");
    await page.keyboard.press("Enter");
    await page.locator('[data-formula][data-ready="1"]').waitFor({ state: "visible", timeout: 30000 });
    await page.waitForFunction(() => document.activeElement?.tagName === "MATH-FIELD");
    // Cadre vide, puis court : sa taille d'avant, « Terminé » à côté du champ (et non dessous), sans saut à la frappe.
    const layout = () => page.evaluate(() => {
      const r = (s) => document.querySelector(s).getBoundingClientRect();
      const [f, d, w] = [r("[data-formula-field]"), r("[data-formula-done]"), r("[data-formula]")];
      return { beside: d.left >= f.right && d.top < f.bottom && d.bottom > f.top, field: Math.round(f.width), top: Math.round(w.top), h: Math.round(w.height) };
    });
    const empty = await layout();
    await page.keyboard.type("x+1");
    await frames(page);
    const short = await layout();
    check(empty.beside && short.beside && empty.field >= 240 && empty.top === short.top && empty.h === short.h, `${name} : cadre vide puis « x+1 » : « Terminé » à côté du champ, rien ne saute (${JSON.stringify(empty)} puis ${JSON.stringify(short)})`);
    await page.evaluate(() => document.querySelector("[data-formula] math-field").setValue(""));
    const lost = [];
    for (let i = 0; i < LONG.length; i += 8) {
      await page.keyboard.type(LONG.slice(i, i + 8));
      await frames(page);
      const r = await reach(page, DONE);
      if (!r.ok) lost.push(`${Math.min(i + 8, LONG.length)} signes : ${r.box}`);
    }
    check(lost.length === 0, `${name} : « Terminé » atteignable pendant toute la frappe${lost.length ? ` (${lost.join(" ; ")})` : ""}`);
    const frame = await page.locator("[data-formula]").boundingBox();
    check(frame.x >= 15 && frame.x + frame.width <= width - 15, `${name} : le cadre garde sa marge (${Math.round(frame.x)}-${Math.round(frame.x + frame.width)})`);
    if (captures) await page.screenshot({ path: join(captures, `formule-longue-${engine}-${width}.png`) });
    const c = await caret(page);
    check(c.seen && (c.scrolls || width > 1000), `${name} : le point d'insertion se voit au bout de la formule (défile : ${c.scrolls})`);
    // Échec de pose : l'avis et « Abandonner » s'ajoutent au cadre.
    await page.evaluate(() => { window.__digest = SubtleCrypto.prototype.digest; SubtleCrypto.prototype.digest = () => Promise.reject(new TypeError("essai")); });
    await page.keyboard.press("Escape");
    await page.locator(EXIT).waitFor();
    for (const shown of [true, false]) {
      await keyboard(page, shown);
      const [d, e] = [await reach(page, DONE), await reach(page, EXIT)];
      check(d.ok && e.ok, `${name} : clavier ${shown ? "ouvert" : "fermé"}, « Terminé » (${d.box}) et « Abandonner » (${e.box}) atteignables`);
    }
    if (captures) await page.screenshot({ path: join(captures, `formule-longue-echec-${engine}-${width}.png`) });
    // Formule haute, clavier ouvert.
    await page.evaluate((s) => { const f = document.querySelector("[data-formula] math-field"); f.setValue(s); f.focus(); }, TALL);
    await keyboard(page, true);
    const tall = [await reach(page, DONE), await reach(page, EXIT)];
    check(tall.every((r) => r.ok), `${name} : formule haute, « Terminé » (${tall[0].box}) et « Abandonner » (${tall[1].box}) atteignables`);
    if (captures) await page.screenshot({ path: join(captures, `formule-haute-${engine}-${width}.png`) });
    // iPad tourné, formule longue de nouveau.
    await page.evaluate((s) => document.querySelector("[data-formula] math-field").setValue(s), LONG);
    await page.setViewportSize({ width: height, height: width });
    await page.waitForTimeout(400);
    const turned = await reach(page, DONE);
    check(turned.ok, `${name} tourné : « Terminé » (${turned.box}) atteignable`);
    await page.evaluate(() => { SubtleCrypto.prototype.digest = window.__digest; });
    const posed = await page.locator(DONE).click({ timeout: 5000 }).then(() => page.locator("[data-formula]").waitFor({ state: "detached" })).then(() => true, () => false);
    check(posed, `${name} : « Terminé » pose la formule`);
    check(errors.length === 0, `${name} : aucune erreur dans la page${errors.length ? ` (${errors.join(" | ")})` : ""}`);
  } finally {
    await ctx.close();
  }
}

try {
  for (const size of [[820, 1180], [1180, 820], [768, 1024], [1024, 768]]) await run(size);
} catch (e) {
  failed = true;
  console.error(e instanceof Echec ? e.message : e);
} finally {
  await browser.close();
  server.close();
}
console.log(`formule-longue (${engine}) : ${failed ? "ÉCHEC" : "OK"}`);
process.exit(failed ? 1 : 0);
