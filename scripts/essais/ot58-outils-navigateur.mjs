#!/usr/bin/env node
// OT58 : chercher un outil, Aide, fichier inconnu (revue OS90 : S2, C14, C19). Application construite servie en local,
// Chromium sans tête ; ce que happy-dom ne voit pas : la place à l'écran et les barres de défilement.
// Code de sortie : 0 réussi, 1 échec, 2 outil absent.
// Usage : node scripts/essais/ot58-outils-navigateur.mjs [--dist <build>]
import { dropFile, Echec, item, loadPlaywright, serve } from "./commun.mjs";
import { newPage, tapAt } from "./gestes.mjs";

const argv = process.argv.slice(2);
const flag = (name) => { const i = argv.indexOf(name); return i < 0 ? undefined : argv[i + 1]; };
const dist = flag("--dist");
const pw = await loadPlaywright();
if (!pw) { console.error("Playwright absent (cache npx)"); process.exit(2); }
const server = await serve(dist ? { dist } : {});
const base = `http://127.0.0.1:${server.address().port}`;
const browser = await pw.chromium.launch({ args: ["--no-sandbox"] });
let failed = false;
const check = (cond, msg) => { if (!cond) throw new Echec(`échec — ${msg}`); console.log(`ok — ${msg}`); };
const tap = async (page, sel) => { const b = await page.locator(sel).first().boundingBox(); await tapAt(page, b.x + b.width / 2, b.y + b.height / 2); };
const sizeOf = (page, sel) => page.locator(sel).first().evaluate((e) => ({ sw: e.scrollWidth, cw: e.clientWidth, sh: e.scrollHeight, ch: e.clientHeight }));

async function scenario(name, size, run) {
  const s = await newPage(browser, base, { size });
  try {
    await run(s.page, s);
    check(s.errors.length === 0, `${name} : aucune erreur dans la page${s.errors.length ? ` (${s.errors.join(" | ")})` : ""}`);
  } catch (e) {
    failed = true;
    console.error(e instanceof Echec ? e.message : `${name} : ${e.message.split("\n")[0]}`);
  } finally {
    await s.ctx.close();
  }
}

try {
  for (const size of [{ width: 1280, height: 800 }, { width: 1920, height: 1080 }, { width: 820, height: 1180 }]) {
    const tag = `${size.width}×${size.height}`;
    await scenario(`boîte ${tag}`, size, async (page) => {
      await tap(page, item("class-tools"));
      for (const tab of ["classe", "maths"]) {
        await tap(page, `[data-class-tab="${tab}"]`);
        const box = await page.locator("[data-class-tools]").boundingBox();
        const s = await sizeOf(page, "[data-class-tools]");
        check(box.x >= 0 && box.y >= 0 && box.x + box.width <= size.width && box.y + box.height <= size.height, `${tag} ${tab} : la boîte tient dans la fenêtre`);
        check(s.sh <= s.ch && s.sw <= s.cw, `${tag} ${tab} : toutes les vignettes sont montrées, sans défilement (${s.sh} ≤ ${s.ch})`);
      }
    });
  }

  await scenario("fenêtre basse", { width: 960, height: 540 }, async (page) => {
    await tap(page, item("class-tools"));
    const s = await sizeOf(page, "[data-class-tools]");
    check(s.sh > s.ch && s.sw <= s.cw, `960×540 : la boîte défile, sans barre horizontale (${s.sh} > ${s.ch})`);
    const ombre = await page.locator("[data-class-tools]").evaluate((e) => getComputedStyle(e).backgroundImage.split("linear-gradient").length - 1);
    check(ombre === 4, "960×540 : les ombres qui disent la suite sont posées");
    const last = page.locator("[data-class-tool]").last();
    await last.scrollIntoViewIfNeeded();
    const b = await last.boundingBox();
    check(b.y >= 0 && b.y + b.height <= 540, "960×540 : la dernière vignette s'atteint en faisant défiler");
  });

  await scenario("recherche", { width: 1280, height: 800 }, async (page) => {
    await tap(page, item("class-tools"));
    await page.locator("[data-class-search]").fill("loupe");
    await page.locator("[data-class-search]").press("Escape");
    check((await page.locator("[data-class-search]").inputValue()) === "", "Échap vide la recherche de la boîte, qui reste ouverte");
    await page.locator("[data-class-search]").fill("e");
    const large = await page.locator("[data-class-tools]").boundingBox();
    check(large.y >= 0 && large.y + large.height <= 800, `beaucoup de résultats : la boîte reste dans la fenêtre (bas ${Math.round(large.y + large.height)})`);
    await page.locator("[data-class-search]").fill("compte à rebours");
    check((await page.locator("[data-class-tool]").count()) === 1, "« compte à rebours » : un seul outil");
    check((await page.locator("[data-class-search]").boundingBox()).height >= 44, "le champ fait au moins 44 px");
    await page.locator("[data-class-search]").press("Enter");
    await page.waitForSelector("[data-time-window]");
    check((await page.locator("[data-class-tools]").count()) === 0, "Entrée ouvre le minuteur et ferme la boîte");
  });

  for (const size of [{ width: 1280, height: 800 }, { width: 820, height: 1180 }]) {
    const tag = `${size.width}×${size.height}`;
    await scenario(`Aide ${tag}`, size, async (page) => {
      await page.keyboard.press("?");
      await page.waitForSelector("[data-help-search]");
      const pop = ".rb-popover.rb-help";
      let s = await sizeOf(page, pop);
      check(s.sw <= s.cw, `${tag} Aide repliée : aucune barre horizontale (${s.sw} ≤ ${s.cw})`);
      const maths = "details[data-group='Maths']";
      await page.locator(`${maths} summary`).scrollIntoViewIfNeeded();
      check((await page.locator(`${maths} summary`).boundingBox()).height >= 44, `${tag} : un titre de section fait au moins 44 px`);
      await tap(page, `${maths} summary`);
      await page.waitForTimeout(400);
      check(await page.locator(maths).evaluate((d) => d.open), `${tag} : toucher un titre déplie la section`);
      await page.locator("details.rb-help-group").evaluateAll((l) => l.forEach((d) => { d.open = true; }));
      s = await sizeOf(page, pop);
      check(s.sw <= s.cw, `${tag} Aide dépliée : aucune barre horizontale (${s.sw} ≤ ${s.cw})`);
      const field = page.locator("[data-help-search]");
      await field.fill("dupliquer");
      check((await page.locator('[data-shortcut-id="duplicate"]').isVisible()), `${tag} : chercher montre la ligne « Dupliquer »`);
      await field.press("Escape");
      check((await field.inputValue()) === "" && (await page.locator(pop).count()) === 1, `${tag} : Échap vide le champ, l'Aide reste`);
      await field.press("Escape");
      await page.waitForSelector(pop, { state: "detached", timeout: 5000 });
      check(true, `${tag} : un second Échap ferme l'Aide`);
    });
  }

  await scenario("fichier inconnu", { width: 1280, height: 800 }, async (page, s) => {
    await dropFile(page, "#stage", "notes.xyz", new Uint8Array([1, 2, 3, 4]));
    for (let i = 0; i < 100 && s.dialogs.length === 0; i++) await page.waitForTimeout(100);
    const said = s.dialogs[0] ?? (await page.locator("body").innerText());
    console.log(`message : ${said.split("\n").find((l) => l.includes("notes.xyz"))}`);
    check(said.includes("Formats acceptés : images, PDF, vidéos et sons"), "le message nomme des familles");
    check(!/docx|Word|PowerPoint/.test(said), "sur le web, aucun format Office n'est annoncé");
  });
} finally {
  await browser.close();
  server.close();
}
process.exit(failed ? 1 : 0);
