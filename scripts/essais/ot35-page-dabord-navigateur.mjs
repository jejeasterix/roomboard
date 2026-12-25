#!/usr/bin/env node
// OT35 : la page d'abord (revue OS90 : C4, C5, C7, C8, C12, C15, S3, S4, poignées). Application construite, Chromium sans tête.
// Les places sont lues dans la page (pixels du cadre blanc, rectangles des îlots), le document par la CLI et le PDF par poppler.
// `--dist <build>` : autre construction (celle de main échoue). `--dist-ancien <build>` : relit le fichier surligné avec elle.
// `--captures <dossier>` : images. Code : 0 réussi, 1 échec, 2 outil absent.
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Echec, frames, item, loadPlaywright, openMenuOf, serve, TAB } from "./commun.mjs";
import { attr, BIN, newPage, touchDrag, waitAttr } from "./gestes.mjs";

const option = (nom) => (process.argv.includes(nom) ? process.argv[process.argv.indexOf(nom) + 1] : undefined);
const captures = option("--captures");
if (captures !== undefined) mkdirSync(captures, { recursive: true });
const pw = await loadPlaywright();
if (!pw) { console.error("Playwright absent (cache npx)"); process.exit(2); }
const dist = option("--dist");
const server = await serve(dist === undefined ? {} : { dist });
const ancien = option("--dist-ancien");
const vieux = ancien === undefined ? null : await serve({ dist: ancien });
const base = `http://127.0.0.1:${server.address().port}`;
const tmp = mkdtempSync(join(tmpdir(), "roomboard-ot35-"));
const browser = await pw.chromium.launch({ args: ["--no-sandbox"], ignoreDefaultArgs: ["--hide-scrollbars"] });
let failed = false;
const ok = (cond, msg) => { if (!cond) throw new Echec(`échec — ${msg}`); console.log(`ok — ${msg}`); };

async function scenario(name, size, run) {
  const s = await newPage(browser, base, { size, fresh: true });
  s.photo = async (nom) => { if (captures !== undefined) await s.page.screenshot({ path: join(captures, `${nom}.png`) }); };
  try {
    await s.page.waitForTimeout(400); // îlots mesurés et posés
    await run(s);
    ok(s.errors.length === 0, `${name} : aucune erreur dans la page${s.errors.length ? ` (${s.errors.join(" | ")})` : ""}`);
  } catch (e) {
    failed = true;
    console.error(e instanceof Echec ? e.message : `${name} : ${e.message.split("\n")[0]}`);
  } finally {
    await s.ctx.close();
  }
}

/** Cadre blanc de la page, px de la fenêtre : lu sur les pixels de la toile de scène (ligne et colonne du milieu du cadre). */
const cadre = (page) => page.evaluate(() => {
  const c = [...document.querySelectorAll("#scene")].find((x) => x.getBoundingClientRect().width > 0);
  const r = c.getBoundingClientRect();
  const k = c.width / r.width;
  const ctx = c.getContext("2d");
  const blanc = (d, i) => d[i * 4] === 255 && d[i * 4 + 1] === 255 && d[i * 4 + 2] === 255;
  const bornes = (d, n) => { let a = -1, b = -1; for (let i = 0; i < n; i++) if (blanc(d, i)) { if (a < 0) a = i; b = i + 1; } return [a, b]; };
  const mx = Math.round(c.width / 2);
  const [y0, y1] = bornes(ctx.getImageData(mx, 0, 1, c.height).data, c.height);
  const my = Math.round((y0 + y1) / 2);
  const [x0, x1] = bornes(ctx.getImageData(0, my, c.width, 1).data, c.width);
  return { x0: r.left + x0 / k, y0: r.top + y0 / k, x1: r.left + x1 / k, y1: r.top + y1 / k };
});
/** Barres et rangées visibles qui recouvrent la boîte. */
const couvrent = (page, b) => page.evaluate((q) => [...document.querySelectorAll(".rb-island, [data-island-context]")].flatMap((e) => {
  const r = e.getBoundingClientRect();
  return r.width > 0 && r.height > 0 && r.left < q.x1 - 1 && r.right > q.x0 + 1 && r.top < q.y1 - 1 && r.bottom > q.y0 + 1 ? [e.dataset.island ?? e.className] : [];
}), b);
const entiere = async (page, w, h, quoi) => {
  const c = await cadre(page);
  ok(Math.abs((c.x1 - c.x0) / (c.y1 - c.y0) - 16 / 9) < 0.02 && c.x0 >= 0 && c.x1 <= w && c.y1 <= h, `${quoi} : la page est entière (${Math.round(c.x1 - c.x0)} × ${Math.round(c.y1 - c.y0)} px)`);
  const sur = await couvrent(page, c);
  ok(sur.length === 0, `${quoi} : aucune barre sur la page${sur.length ? ` (${sur.join(", ")})` : ""}`);
  return c;
};
const clic = async (page, sel) => { await page.click(sel); await page.mouse.move(640, 420); await frames(page); await page.waitForTimeout(250); };
const enfonces = (page) => page.$$eval('[data-island-context] [aria-pressed="true"]', (l) => l.map((b) => b.getAttribute("aria-label")));
const telecharge = async (page, nom, geste) => { const d = page.waitForEvent("download"); await geste(); const p = join(tmp, nom); await (await d).saveAs(p); return p; };
const trace = async (page, a, b) => { await page.mouse.move(...a); await page.mouse.down(); await page.mouse.move(...b, { steps: 8 }); await page.mouse.up(); await frames(page); };
const stylet = async (page, cdp, a, b) => {
  const e = (type, [x, y], buttons) => cdp.send("Input.dispatchMouseEvent", { type, x, y, button: "left", buttons, clickCount: 1, pointerType: "pen", force: 0.6 });
  await e("mousePressed", a, 1);
  await e("mouseMoved", [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], 1);
  await e("mouseMoved", b, 1);
  await e("mouseReleased", b, 0);
  await frames(page);
};

try {
  for (const [w, h] of [[1280, 800], [1920, 1080], [820, 1180]]) {
    await scenario(`S1 ${w} × ${h}`, { width: w, height: h }, async ({ page, photo }) => {
      await entiere(page, w, h, `S1 ${w} × ${h}`);
      ok(await page.evaluate(() => document.querySelector("[data-options]").hasAttribute("data-collapsed")), `S1 ${w} × ${h} : panneau d'options replié`);
      await photo(`depart-${w}x${h}`);
      await clic(page, item("bar-low"));
      await entiere(page, w, h, `S4 ${w} × ${h}, barre en bas`);
      const r = await page.evaluate(() => ["[data-island-context]", '[data-island="outils"]'].map((s) => document.querySelector(s).getBoundingClientRect().top));
      ok(r[1] > h / 2 && r[0] < r[1], `S4 ${w} × ${h} : la rangée s'ouvre au-dessus de la barre`);
      await photo(`barre-en-bas-${w}x${h}`);
    });
  }

  await scenario("S1 second appui et portrait", { width: 1280, height: 800 }, async ({ page, photo }) => {
    const avant = await cadre(page);
    await trace(page, [400, 300], [600, 400]);
    await clic(page, item("fit-page"));
    const large = await cadre(page);
    ok(large.x1 - large.x0 > 1200 && large.x1 - large.x0 > avant.x1 - avant.x0, "S1 : second appui : pleine largeur");
    ok(await page.isVisible('#stage [data-scrollbar="page"]'), "S1 : pleine largeur : l'ascenseur de la page est là");
    await photo("pleine-largeur-1280x800");
    await clic(page, item("fit-page"));
    const retour = await cadre(page);
    ok(JSON.stringify(retour) === JSON.stringify(avant), "S1 : troisième appui : page entière, à la même place");
    const f = await telecharge(page, "s1.roomboard", () => page.keyboard.press("Control+s"));
    const xs = JSON.parse(execFileSync("node", [BIN, "state", f], { encoding: "utf8" }));
    const trait = JSON.stringify(xs).match(/"kind":"stroke"/g) ?? [];
    ok(trait.length === 1, "S1 : le trait est dans le document");
    await page.click(item("page-number"));
    await page.waitForTimeout(300);
    await page.locator('[data-page-layout="portrait"], [data-choice="portrait"], [data-value="portrait"]').first().click();
    await page.waitForTimeout(400);
    const p = await cadre(page);
    ok(p.x1 - p.x0 > 1200 && await page.isVisible('#stage [data-scrollbar="page"]'), "S1 : portrait inchangé : pleine largeur et ascenseur");
  });

  await scenario("S2", { width: 1280, height: 800 }, async ({ page, photo }) => {
    ok((await page.locator("[data-row-colors] [data-preset]").count()) === 4 && (await page.locator("[data-row-width]").count()) === 3, "S2 : quatre couleurs et trois épaisseurs près de la barre");
    const petits = await page.$$eval("[data-island-context] button", (l) => l.filter((b) => { const r = b.getBoundingClientRect(); return r.width < 44 || r.height < 44; }).length);
    ok(petits === 0, "S2 : chaque bouton de la rangée fait au moins 44 px");
    await clic(page, '[data-row-width="8"]');
    await clic(page, '[data-preset="rouge"]');
    await clic(page, '[data-preset="bleu"]');
    ok(JSON.stringify(await enfonces(page)) === JSON.stringify(["Bleu", "Épais"]), "S2 : la couleur active est entourée, l'épaisseur est restée");
    await clic(page, "[data-row-palette]");
    const pal = await page.locator(".rb-color-pop").boundingBox();
    const rangee = await page.locator("[data-island-context]").boundingBox();
    ok(pal.y >= rangee.y + rangee.height && pal.y + pal.height <= 800, "S2 : la palette s'ouvre sous la rangée, dans la fenêtre");
    await photo("palette-1280x800");
    await page.locator("[data-color-picker] [role=gridcell]").nth(12).click();
    ok((await page.locator("[data-color-picker]").count()) === 0 && !(await enfonces(page)).includes("Bleu"), "S2 : couleur de la palette choisie");
    await clic(page, item("bar-low"));
    await clic(page, "[data-row-palette]");
    const haut = await page.locator(".rb-color-pop").boundingBox();
    const basse = await page.locator("[data-island-context]").boundingBox();
    ok(haut.y >= 0 && haut.y + haut.height <= basse.y, "S4 : barre en bas, la palette s'ouvre vers le haut");
    await photo("palette-barre-en-bas-1280x800");
    await page.keyboard.press("Escape");
    await clic(page, "[data-options-toggle]");
    await photo("panneau-ouvert-1280x800");
    const sections = await page.$$eval("[data-options] [data-option]", (l) => l.map((e) => e.dataset.option));
    ok(!sections.includes("strokeColor") && !sections.includes("strokeWidth"), "S2 : plus de couleur ni d'épaisseur en double dans le panneau");
    await page.evaluate(() => { window.onbeforeunload = null; });
    await page.reload();
    await page.waitForSelector('#stage[data-ready="1"]');
    await page.waitForTimeout(400);
    ok(!(await page.evaluate(() => document.querySelector("[data-options]").hasAttribute("data-collapsed"))), "S2 : panneau ouvert par l'enseignant, retrouvé ouvert");
    ok(await page.evaluate(() => document.querySelector('[data-island="outils"]').getBoundingClientRect().top > 400), "S4 : la barre est restée en bas après rechargement");
  });

  await scenario("S3", { width: 1280, height: 800 }, async ({ page, photo }) => {
    await clic(page, item("text"));
    await page.mouse.click(420, 320);
    await page.keyboard.type("Les fractions se lisent");
    await page.keyboard.press("Escape");
    await clic(page, item("pen"));
    await clic(page, "[data-highlighter]");
    await waitAttr(page, "data-tool", "highlighter");
    await trace(page, [400, 332], [640, 332]);
    await photo("surligneur-1280x800");
    const f = await telecharge(page, "surligne.roomboard", () => page.keyboard.press("Control+s"));
    const lire = (p) => { const t = execFileSync("node", [BIN, "state", p], { encoding: "utf8" }); return { trait: /"kind":\s*"stroke"/.test(t), opacite: /"opacity":\s*40/.test(t) }; };
    ok(lire(f).trait && lire(f).opacite, "S3 : enregistré : un trait ordinaire, opacité 40");
    const pdf = await telecharge(page, "surligne.pdf", async () => { await openMenuOf(page, "export-pdf"); await page.click(item("export-pdf")); });
    const ppm = execFileSync("pdftoppm", ["-r", "96", "-singlefile", pdf], { maxBuffer: 1 << 28 });
    const debut = /^P6\s+(\d+)\s+(\d+)\s+255\s/.exec(ppm.subarray(0, 40).toString("latin1"));
    let jaune = 0, sombre = 0;
    for (let i = debut[0].length; i + 2 < ppm.length; i += 3) {
      const [r, g, b] = [ppm[i], ppm[i + 1], ppm[i + 2]];
      if (r > 245 && g > 220 && g < 245 && b > 140 && b < 185) jaune++;
      if (r < 125 && g < 105 && b < 40 && r > b + 40) sombre++;
    }
    ok(jaune > 500, `S3 : PDF : le jaune transparent y est (${jaune} points)`);
    ok(sombre > 20, `S3 : PDF : le texte se lit sous le surligneur (${sombre} points)`);
    // Rouvert ici, puis dans une version plus ancienne si elle est donnée.
    for (const [nom, port] of [["cette version", server.address().port], ...(vieux === null ? [] : [["version ancienne", vieux.address().port]])]) {
      const s = await newPage(browser, `http://127.0.0.1:${port}`, { size: { width: 1280, height: 800 } });
      const choix = s.page.waitForEvent("filechooser");
      await s.page.keyboard.press("Control+o");
      await (await choix).setFiles(f);
      await waitAttr(s.page, "data-elements", "2");
      await s.page.waitForTimeout(400);
      if (captures !== undefined) await s.page.screenshot({ path: join(captures, `surligneur-relu-${nom.replace(" ", "-")}.png`) });
      const teinte = await s.page.evaluate(() => { const c = [...document.querySelectorAll("#scene")].find((x) => x.getBoundingClientRect().width > 0); const d = c.getContext("2d").getImageData(0, 0, c.width, c.height).data; let n = 0; for (let i = 0; i < d.length; i += 4) if (d[i] > 245 && d[i + 1] > 220 && d[i + 1] < 245 && d[i + 2] > 140 && d[i + 2] < 185) n++; return n; });
      ok(teinte > 500 && s.errors.length === 0, `S3 : ouvert par ${nom} : le surligneur s'y voit, transparent (${teinte} points)`);
      await s.ctx.close();
    }
  });

  await scenario("S5", { width: 1280, height: 800 }, async ({ page, cdp, photo }) => {
    await stylet(page, cdp, [400, 300], [560, 340]);
    await waitAttr(page, "data-elements", "1");
    const avant = await cadre(page);
    await touchDrag(page, cdp, [600, 400], [700, 460]);
    const texte = () => page.locator("[data-toast-text]").allInnerTexts();
    ok((await texte())[0] === "Le doigt déplace la page", "S5 : premier glisser du doigt : l'avis est montré");
    ok(JSON.stringify(await cadre(page)) !== JSON.stringify(avant) && (await attr(page, "data-elements")) === "1", "S5 : le geste n'est pas gêné : la page a bougé");
    const b = await page.locator("[data-toast-action]").boundingBox();
    ok(b.height >= 44, `S5 : « Écrire au doigt » : cible de ${Math.round(b.height)} px`);
    await photo("doigt-1280x800");
    await page.touchscreen.tap(b.x + b.width / 2, b.y + b.height / 2);
    await page.waitForTimeout(400);
    await touchDrag(page, cdp, [500, 420], [650, 480]);
    await waitAttr(page, "data-elements", "2");
    ok((await texte()).length === 0, "S5 : le doigt écrit ; l'avis ne revient pas");
  });

  for (const [w, h] of [[1280, 800], [1440, 900]]) {
    await scenario(`S6 ${w} × ${h}`, { width: w, height: h }, async ({ page, photo }) => {
      for (let i = 0; i < 3; i++) await clic(page, "[data-tab-new]");
      ok(!(await page.locator("[data-tabs]").innerText()).includes(".roomboard"), `S6 ${w} : noms sans « .roomboard »`);
      /** Largeur touchable d'un élément : points de sa ligne du milieu qui lui appartiennent. */
      const touchable = (sel) => page.evaluate((q) => { const e = document.querySelector(q); const r = e.getBoundingClientRect(); let n = 0; for (let x = Math.ceil(r.left); x < r.right; x++) { const t = document.elementFromPoint(x, r.top + r.height / 2); if (t !== null && (t === e || e.contains(t))) n++; } return n; }, sel);
      const montre = async (quoi) => {
        const l = [await touchable('[data-tab][aria-selected="true"]'), await touchable('[data-tab][aria-selected="true"] [data-tab-close]'), await touchable("[data-tab-new]")];
        ok(l[0] >= 90 && l[1] >= 44 && l[2] >= 44, `S6 ${w} : ${quoi} : l'onglet actif, sa croix et « + » se touchent (${l.join(", ")} px)`);
      };
      await montre("quatre onglets, le dernier montré");
      await photo(`onglets-${w}x${h}`);
      const ids = await page.$$eval(TAB, (l) => l.map((e) => e.dataset.tab));
      const boite = await page.locator("[data-tabs]").boundingBox();
      for (const id of [ids[0], ids[2], ids[1]]) {
        const onglet = `${TAB}[data-tab="${id}"]`;
        // Chaque onglet s'atteint à la molette, puis d'un clic sur son titre.
        await page.mouse.move(boite.x + 60, boite.y + 24);
        await page.mouse.wheel(0, -2000);
        await page.waitForFunction(() => document.querySelector("[data-tabs]").scrollLeft === 0, null, { timeout: 5000 });
        for (let k = 0; k < 40 && (await touchable(onglet)) < 60; k++) { await page.mouse.wheel(0, 24); await page.waitForTimeout(60); }
        const px = await touchable(onglet);
        ok(px >= 60, `S6 ${w} : un autre onglet s'atteint en faisant défiler (${px} px)`);
        const r = await page.evaluate((q) => { const e = document.querySelector(q); const b = e.getBoundingClientRect(); for (let x = Math.ceil(b.left) + 8; x < b.right; x++) { const t = document.elementFromPoint(x, b.top + 24); if (t !== null && e.contains(t) && t.closest("[data-tab-close]") === null) return [x, b.top + 24]; } return null; }, onglet);
        await page.mouse.click(...r);
        await page.waitForTimeout(150);
        ok((await page.getAttribute(onglet, "aria-selected")) === "true", `S6 ${w} : un clic le montre`);
        await montre("onglet choisi");
      }
      const barres = await page.evaluate(() => { const t = document.querySelector("[data-tabs]"); return { h: t.offsetHeight - t.clientHeight, pages: document.querySelector('[data-island="pages"]').getBoundingClientRect().top }; });
      ok(barres.h === 0 && barres.pages === 80, `S6 ${w} : aucune barre de défilement sous les onglets ; la barre de gauche à sa place`);
    });
  }

  await scenario("Barres sur le côté", { width: 1280, height: 800 }, async ({ page, photo }) => {
    await page.focus('[data-island="outils"] > [data-island-grip]');
    const g = await page.locator('[data-island="outils"] > [data-island-grip]').boundingBox();
    await page.mouse.move(g.x + 10, g.y + 24);
    await page.mouse.down();
    await page.mouse.move(300, 300, { steps: 5 });
    await page.mouse.move(1290, 200, { steps: 8 });
    await page.mouse.up();
    await page.waitForTimeout(400);
    const [barre, rangee] = await page.evaluate(() => ['[data-island="outils"]', "[data-island-context]"].map((q) => { const r = document.querySelector(q).getBoundingClientRect(); return { l: r.left, r: r.right, t: r.top, b: r.bottom }; }));
    ok(barre.l > 900 && rangee.r <= barre.l && rangee.r - rangee.l < 130 && rangee.t >= 0 && rangee.b <= 800, `barre contre le bord droit : sa rangée est une colonne à côté d'elle (${Math.round(rangee.r - rangee.l)} px de large)`);
    await photo("barre-verticale-1280x800");
    await entiere(page, 1280, 800, "barre contre le bord droit");
    await openMenuOf(page, "bars-reset");
    await page.click(item("bars-reset"));
    await page.waitForTimeout(400);
    await page.keyboard.press("Escape");
    await clic(page, item("profiles"));
    await page.click('[data-profile="simple"]');
    await page.waitForTimeout(500);
    const simple = await page.evaluate(() => document.querySelector('[data-island="outils"]').getBoundingClientRect().width);
    ok(simple <= 170, `profil Simple : la barre garde sa largeur (${Math.round(simple)} px)`);
    await entiere(page, 1280, 800, "profil Simple");
    await photo("simple-1280x800");
  });

  await scenario("Défilement et poignées", { width: 1280, height: 800 }, async ({ page, cdp, photo }) => {
    const opacite = (id) => page.locator(`[data-island="${id}"] > [data-island-grip]`).evaluate((e) => Number(getComputedStyle(e).opacity));
    ok((await opacite("outils")) === 1 && (await opacite("menu")) === 0 && (await opacite("historique")) === 0, "poignées : seule celle de la barre d'outils se voit");
    await page.hover('[data-island="historique"] [data-item="undo"]', { force: true });
    ok((await opacite("historique")) === 1, "poignées : survol de l'îlot : la sienne se montre");
    await photo("poignee-survol-1280x800");
    await page.mouse.move(640, 420);
    const b = await page.locator('[data-island="panneaux"]').boundingBox();
    const doigt = { x: Math.round(b.x + 20), y: Math.round(b.y + 28) };
    await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [doigt] });
    await page.waitForTimeout(650);
    await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    await page.waitForTimeout(400);
    ok((await opacite("panneaux")) === 1 && (await page.locator('[data-panel="library"]').count()) === 0, "poignées : appui long : la poignée se montre, le bouton tenu n'agit pas");
    const g = await page.locator('[data-island="panneaux"] > [data-island-grip]').boundingBox();
    ok(g.width >= 44 && g.height >= 44, `poignées : cible de ${g.width} × ${g.height} px au doigt`);
    await touchDrag(page, cdp, [g.x + g.width / 2, g.y + g.height / 2], [g.x - 300, g.y + 300]);
    const apres = await page.locator('[data-island="panneaux"]').boundingBox();
    ok(apres.y > b.y + 200, "poignées : l'îlot se déplace au doigt par sa poignée");
    await page.keyboard.press("Shift+?");
    await page.waitForSelector(".rb-help", { timeout: 5000 });
    const fine = await page.locator(".rb-help").evaluate((e) => e.offsetWidth - e.clientWidth);
    ok(fine > 0 && fine <= 10, `défilement : barre de ${fine} px dans l'aide`);
  });
} finally {
  await browser.close();
  server.close();
  vieux?.close();
  rmSync(tmp, { recursive: true, force: true });
}
console.log(failed ? "OT35 : ÉCHEC" : "OT35 : OK");
process.exit(failed ? 1 : 0);
