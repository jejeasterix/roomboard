#!/usr/bin/env node
// OT75 : l'Aide illustrée, dans l'application construite. Ouvre chaque section, cherche des mots, vérifie qu'aucun dessin ne
// manque, qu'aucun n'est vide, que rien ne déborde aux trois tailles et dans une fenêtre de 400 px, et que la barre d'outils reste libre.
// Code de sortie : 0 réussi, 1 échec, 2 outil absent.
// Usage : node scripts/essais/ot75-aide-illustree-navigateur.mjs [--dist <build>] [--vues <dossier>] [--taille 1280x800]
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { Echec, item, loadPlaywright, serve } from "./commun.mjs";
import { newPage, tapAt } from "./gestes.mjs";

const argv = process.argv.slice(2);
const flag = (name) => { const i = argv.indexOf(name); return i < 0 ? undefined : argv[i + 1]; };
const vues = flag("--vues");
if (vues) mkdirSync(vues, { recursive: true });
const pw = await loadPlaywright();
if (!pw) { console.error("Playwright absent (cache npx)"); process.exit(2); }
const server = await serve(flag("--dist") ? { dist: flag("--dist") } : {});
const base = `http://127.0.0.1:${server.address().port}`;
const browser = await pw.chromium.launch({ args: ["--no-sandbox"] });
let failed = false;
const check = (cond, msg) => { if (!cond) throw new Echec(`échec — ${msg}`); console.log(`ok — ${msg}`); };
const POP = ".rb-popover.rb-help";
const SECTION = "details.rb-help-group";
const tap = async (page, sel) => { const b = await page.locator(sel).first().boundingBox(); await tapAt(page, b.x + b.width / 2, b.y + b.height / 2); };
const openHelp = async (page) => { await page.keyboard.press("?"); await page.waitForSelector("[data-help-search]"); };
const file = (t) => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-");

async function scenario(name, size, run) {
  const s = await newPage(browser, base, { size });
  try {
    await run(s.page);
    check(s.errors.length === 0, `${name} : aucune erreur dans la page${s.errors.length ? ` (${s.errors.join(" | ")})` : ""}`);
  } catch (e) {
    failed = true;
    console.error(e instanceof Echec ? e.message : `${name} : ${e.message.split("\n")[0]}`);
  } finally {
    await s.ctx.close();
  }
}

/** Ce qui manque ou déborde dans les sections ouvertes. */
const faults = (page) => page.evaluate(([pop, section]) => {
  const out = [];
  const edge = document.querySelector(pop).getBoundingClientRect();
  for (const d of document.querySelectorAll(`${section}[open]`)) {
    const name = d.querySelector("h3").textContent;
    if ((d.querySelector("summary svg")?.getBBox().width ?? 0) === 0) out.push(`${name} : icône de section absente`);
    for (const li of d.querySelectorAll("li[data-gesture-id]")) {
      const pic = li.querySelector(".rb-help-pic");
      const id = `${name}, ${li.dataset.gestureId}`;
      if (pic === null) { if (li.querySelector(".rb-help-touch").textContent.trim() === "") out.push(`${id} : ligne vide`); continue; }
      const r = pic.getBoundingClientRect();
      const b = pic.getBBox();
      if (r.width < 150 || r.height < 85) out.push(`${id} : dessin de ${Math.round(r.width)} × ${Math.round(r.height)}`);
      if (b.width < 40 || b.height < 25) out.push(`${id} : dessin vide`);
      if (r.right > edge.right || r.left < edge.left) out.push(`${id} : dessin hors du panneau`);
      if (r.right > li.querySelector(".rb-help-name").getBoundingClientRect().left && r.bottom > li.querySelector(".rb-help-name").getBoundingClientRect().top) out.push(`${id} : dessin sur le texte`);
    }
  }
  return out;
}, [POP, SECTION]);

try {
  for (const [w, h] of (flag("--taille") ? [flag("--taille").split("x").map(Number)] : [[1280, 800], [1920, 1080], [820, 1180], [400, 800]])) {
    const tag = `${w}×${h}`;
    await scenario(`Aide ${tag}`, { width: w, height: h }, async (page) => {
      const t0 = Date.now();
      await openHelp(page);
      console.log(`Aide ouverte en ${Date.now() - t0} ms`);
      check((await page.locator(".rb-help-pic").count()) === 0, `${tag} : l'Aide repliée ne dessine rien d'avance`);
      const over = await page.evaluate((pop) => {
        const a = document.querySelector(pop).getBoundingClientRect();
        const b = document.querySelector('[data-island="outils"]').getBoundingClientRect();
        return a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
      }, POP);
      check(!over, `${tag} : l'Aide laisse la barre d'outils libre`);
      const titles = await page.$$eval(`${SECTION} h3`, (l) => l.map((e) => e.textContent));
      if (vues) await page.screenshot({ path: join(vues, `${w}x${h}-00-aide.png`) });
      let drawings = 0;
      for (const [i, title] of titles.entries()) {
        const at = page.locator(SECTION).nth(i);
        await at.locator("summary").scrollIntoViewIfNeeded();
        // Sous l'en-tête collant, un titre ne se touche pas : le ramener plus bas.
        await page.evaluate(([pop, sec, n]) => { const p = document.querySelector(pop); p.scrollTop += document.querySelectorAll(sec)[n].getBoundingClientRect().top - p.getBoundingClientRect().top - 130; }, [POP, SECTION, i]);
        const b = await at.locator("summary").boundingBox();
        await tapAt(page, b.x + b.width / 2, b.y + b.height / 2);
        await page.waitForFunction(([sec, n]) => document.querySelectorAll(sec)[n].open, [SECTION, i], { timeout: 5000 });
        const bad = await faults(page);
        if (bad.length > 0) throw new Echec(`échec — ${tag}, ${title} : ${bad.join(" ; ")}`);
        const s = await page.locator(POP).evaluate((e) => ({ sw: e.scrollWidth, cw: e.clientWidth }));
        if (s.sw > s.cw) throw new Echec(`échec — ${tag}, ${title} : barre horizontale (${s.sw} > ${s.cw})`);
        drawings += await at.locator(".rb-help-pic").count();
        if (vues) {
          // Une vue par écran, jusqu'à la dernière ligne de la section.
          for (let k = 1, more = true; more && k < 40; k++) {
            await page.locator(POP).screenshot({ path: join(vues, `${w}x${h}-${String(i + 1).padStart(2, "0")}-${file(title)}-${k}.png`) });
            more = await page.evaluate(([pop, sec, n]) => {
              const p = document.querySelector(pop);
              const rest = document.querySelectorAll(sec)[n].getBoundingClientRect().bottom - p.getBoundingClientRect().bottom;
              p.scrollTop += p.clientHeight - 150;
              return rest > 1;
            }, [POP, SECTION, i]);
          }
        }
        await at.evaluate((d) => { d.open = false; });
      }
      check(drawings > 130, `${tag} : ${titles.length} sections ouvertes, ${drawings} dessins, aucun vide, aucun hors du panneau, aucune barre horizontale`);
      const field = page.locator("[data-help-search]");
      for (const [mot, id] of [["paume", "first-palm"], ["rideau", "curtain-edge"], ["colorier une part", "fractions-color"], ["appui long", "drag-copy"]]) {
        await field.fill(mot);
        check(await page.locator(`[data-gesture-id="${id}"] .rb-help-pic`).isVisible(), `${tag} : chercher « ${mot} » montre le dessin de « ${id} »`);
      }
      if (vues) await page.screenshot({ path: join(vues, `${w}x${h}-99-recherche.png`) });
      await field.fill("crayon");
      check(await page.locator('[data-gesture-id="first-ink"] .rb-help-pic').isVisible(), `${tag} : « crayon » trouve le Stylo et son dessin`);
    });
  }
  await scenario("barre en bas", { width: 1280, height: 800 }, async (page) => {
    await tap(page, item("bar-low"));
    await page.waitForFunction(() => document.querySelector('[data-island="outils"]').getBoundingClientRect().top > 400);
    await openHelp(page);
    await page.locator(SECTION).first().evaluate((d) => { d.open = true; });
    await page.waitForSelector(".rb-help-pic");
    const [a, b] = await page.evaluate((pop) => [document.querySelector(pop).getBoundingClientRect().bottom, document.querySelector('[data-island="outils"]').getBoundingClientRect().top], POP);
    if (vues) await page.screenshot({ path: join(vues, "1280x800-98-barre-en-bas.png") });
    check(a <= b, `barre d'outils en bas : l'Aide s'arrête au-dessus d'elle (${Math.round(a)} ≤ ${Math.round(b)})`);
  });
} finally {
  await browser.close();
  server.close();
}
process.exit(failed ? 1 : 0);
